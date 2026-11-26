"""Lógica de negocio de reportes: creación, duplicados, confirmaciones, edición y ciclo de vida."""
from dataclasses import dataclass
from datetime import date, timedelta

from sqlalchemy import and_, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.constants import (
    BACHE_ABIERTOS,
    CAT_BACHE,
    CAT_ENC,
    TRANSICIONES_BACHE,
    TRANSICIONES_ENC,
)
from app.errors import ApiError
from app.models import (
    Colonia,
    Confirmacion,
    Cuadrilla,
    HistorialEstado,
    MotivoRechazo,
    Reporte,
    TipoDano,
    Usuario,
)
from app.schemas import (
    BacheIn,
    EncharcamientoIn,
    EstadoIn,
    HistorialOut,
    ReporteDetalle,
    ReporteEdit,
    ReporteOut,
)
from app.services import geo
from app.services.folios import siguiente_folio
from app.timeutil import a_local, ahora, fin_dia_utc, hoy_local, inicio_dia_utc

ROLES_PERSONAL = ("moderador", "coordinador")


# ---------------------------------------------------------------- vigencia
def expirar_encharcamientos(db: Session) -> int:
    """HU-03.2: un encharcamiento sin confirmaciones por 6 h pasa a Histórico."""
    vencidos = db.scalars(
        select(Reporte).where(
            Reporte.categoria == CAT_ENC,
            Reporte.estado == "Activo",
            Reporte.vigente_hasta < ahora(),
        )
    ).all()
    for r in vencidos:
        r.estado = "Histórico"
        r.actualizado_en = ahora()
        db.add(
            HistorialEstado(
                reporte_id=r.id,
                usuario_id=None,
                estado_anterior="Activo",
                estado_nuevo="Histórico",
                comentario="Venció la vigencia sin nuevas confirmaciones.",
            )
        )
    if vencidos:
        db.commit()
    return len(vencidos)


# ------------------------------------------------------------ serialización
def _longevidad(r: Reporte) -> int | None:
    if r.categoria != CAT_BACHE:
        return None
    fin = r.fecha_reparacion or hoy_local()
    return max((fin - a_local(r.creado_en).date()).days, 0)


def transiciones_permitidas(r: Reporte, usuario: Usuario | None) -> list[str]:
    if usuario is None:
        return []
    tabla = TRANSICIONES_BACHE if r.categoria == CAT_BACHE else TRANSICIONES_ENC
    destinos = []
    for nuevo, roles in tabla.get(r.estado, {}).items():
        if usuario.rol not in roles:
            continue
        if usuario.rol == "enlace" and not (r.cuadrilla and r.cuadrilla.enlace_id == usuario.id):
            continue
        destinos.append(nuevo)
    return destinos


def serializar(r: Reporte, *, distancia: float | None = None, usuario: Usuario | None = None) -> ReporteOut:
    ve_interno = usuario is not None and (usuario.id == r.autor_id or usuario.rol in ROLES_PERSONAL)
    return ReporteOut(
        folio=r.folio,
        categoria=r.categoria,
        tipo_dano=r.tipo_dano.clave if r.tipo_dano else None,
        tipo_dano_nombre=r.tipo_dano.nombre if r.tipo_dano else None,
        estado=r.estado,
        sin_validar=(r.categoria == CAT_BACHE and r.estado == "Recibido"),
        lat=r.lat,
        lng=r.lng,
        calle=r.calle,
        colonia_id=r.colonia_id,
        colonia=r.colonia.nombre if r.colonia else r.colonia_texto,
        severidad=r.severidad,
        nivel_agua=r.nivel_agua,
        tamano=r.tamano,
        profundidad=r.profundidad,
        carril=r.carril,
        senalizado=r.senalizado,
        riesgo_personas=r.riesgo_personas,
        descripcion=r.descripcion,
        confirmaciones=r.confirmaciones,
        desmentidos=r.desmentidos,
        creado_en=r.creado_en,
        actualizado_en=r.actualizado_en,
        vigente_hasta=r.vigente_hasta,
        longevidad_dias=_longevidad(r),
        fecha_reparacion=r.fecha_reparacion,
        ultima_actividad=r.ultima_actividad,
        distancia_m=round(distancia, 1) if distancia is not None else None,
        motivo_rechazo=r.motivo_rechazo.nombre if (ve_interno and r.motivo_rechazo) else None,
        explicacion_rechazo=r.explicacion_rechazo if ve_interno else None,
    )


def serializar_detalle(db: Session, r: Reporte, usuario: Usuario | None) -> ReporteDetalle:
    base = serializar(r, usuario=usuario).model_dump()
    ya = False
    if usuario is not None:
        ya = (
            db.scalar(
                select(func.count())
                .select_from(Confirmacion)
                .where(Confirmacion.reporte_id == r.id, Confirmacion.usuario_id == usuario.id)
            )
            or 0
        ) > 0
    confirmable = (r.categoria == CAT_BACHE and r.estado in BACHE_ABIERTOS) or (
        r.categoria == CAT_ENC and r.estado == "Activo"
    )
    puede = bool(usuario and usuario.id != r.autor_id and confirmable and not ya)
    historial = [
        HistorialOut(
            estado_anterior=h.estado_anterior,
            estado_nuevo=h.estado_nuevo,
            comentario=h.comentario,
            creado_en=h.creado_en,
        )
        for h in r.historial
    ]
    return ReporteDetalle(
        **base,
        historial=historial,
        es_mio=bool(usuario and usuario.id == r.autor_id),
        ya_respondi=ya,
        puede_confirmar=puede,
        transiciones_permitidas=transiciones_permitidas(r, usuario),
        cuadrilla=r.cuadrilla.nombre if r.cuadrilla else None,
        fecha_programada=r.fecha_programada,
    )


# ------------------------------------------------------------------ filtros
@dataclass
class Filtros:
    categoria: str | None = None
    tipo_dano: str | None = None
    estado: str | None = None
    colonia_id: int | None = None
    sector_id: int | None = None
    severidad: str | None = None
    desde: date | None = None
    hasta: date | None = None
    texto: str | None = None
    solo_activos: bool = False
    incluir_rechazados: bool = False


def aplicar_filtros(stmt, f: Filtros):
    """Mismos filtros para la consulta (HU-04.2) y el tablero (HU-07.1 CA5)."""
    if not f.incluir_rechazados:
        stmt = stmt.where(Reporte.estado != "Rechazado")
    if f.categoria:
        stmt = stmt.where(Reporte.categoria == f.categoria)
    if f.tipo_dano:
        stmt = stmt.where(Reporte.tipo_dano_id.in_(select(TipoDano.id).where(TipoDano.clave == f.tipo_dano)))
    if f.estado:
        stmt = stmt.where(Reporte.estado == f.estado)
    if f.colonia_id:
        stmt = stmt.where(Reporte.colonia_id == f.colonia_id)
    if f.sector_id:
        stmt = stmt.where(Reporte.colonia_id.in_(select(Colonia.id).where(Colonia.sector_id == f.sector_id)))
    if f.severidad:
        stmt = stmt.where(Reporte.severidad == f.severidad)
    if f.desde:
        stmt = stmt.where(Reporte.creado_en >= inicio_dia_utc(f.desde))
    if f.hasta:
        stmt = stmt.where(Reporte.creado_en < fin_dia_utc(f.hasta))
    if f.texto:
        t = f"%{f.texto.strip()}%"
        stmt = stmt.where(or_(Reporte.calle.ilike(t), Reporte.folio.ilike(t)))
    if f.solo_activos:
        stmt = stmt.where(
            or_(
                and_(Reporte.categoria == CAT_BACHE, Reporte.estado.in_(BACHE_ABIERTOS)),
                and_(Reporte.categoria == CAT_ENC, Reporte.estado == "Activo"),
            )
        )
    return stmt


def listar(db: Session, f: Filtros, pagina: int, tam: int, usuario: Usuario | None = None):
    base = aplicar_filtros(select(Reporte), f)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(
        base.order_by(Reporte.creado_en.desc(), Reporte.id.desc()).offset((pagina - 1) * tam).limit(tam)
    ).all()
    return [serializar(r, usuario=usuario) for r in filas], total


# ---------------------------------------------------------------- cercanía
def buscar_cercanos(
    db: Session, lat: float, lng: float, metros: float, categoria: str | None = None
) -> list[tuple[Reporte, float]]:
    """Baches abiertos y encharcamientos activos dentro del radio, del más cercano al más lejano."""
    la1, la2, lo1, lo2 = geo.caja(lat, lng, metros)
    stmt = select(Reporte).where(
        Reporte.lat.between(la1, la2),
        Reporte.lng.between(lo1, lo2),
        or_(
            and_(Reporte.categoria == CAT_BACHE, Reporte.estado.in_(BACHE_ABIERTOS)),
            and_(Reporte.categoria == CAT_ENC, Reporte.estado == "Activo"),
        ),
    )
    if categoria:
        stmt = stmt.where(Reporte.categoria == categoria)
    res = []
    for r in db.scalars(stmt):
        d = geo.haversine_m(lat, lng, r.lat, r.lng)
        if d <= metros:
            res.append((r, d))
    res.sort(key=lambda x: x[1])
    return res


# ----------------------------------------------------------------- creación
def _validar_ubicacion(lat: float, lng: float) -> None:
    if not geo.en_juarez(lat, lng):
        raise ApiError(
            422,
            "La ubicación queda fuera del municipio de Juárez. Solo se aceptan reportes dentro del municipio.",
            errores={"ubicacion": "La ubicación está fuera del municipio de Juárez."},
        )


def _limite_por_hora(db: Session, usuario: Usuario) -> None:
    s = get_settings()
    desde = ahora() - timedelta(hours=1)
    n = db.scalar(
        select(func.count()).select_from(Reporte).where(Reporte.autor_id == usuario.id, Reporte.creado_en >= desde)
    )
    if (n or 0) >= s.reportes_por_hora:
        raise ApiError(
            429,
            f"Alcanzaste el límite de {s.reportes_por_hora} reportes por hora. Intenta de nuevo más tarde.",
        )


def _colonia_valida(db: Session, colonia_id: int | None) -> int | None:
    if colonia_id is None:
        return None
    c = db.get(Colonia, colonia_id)
    if c is None or not c.activo:
        raise ApiError(422, "Hay datos que corregir.", errores={"colonia_id": "La colonia elegida no existe."})
    return c.id


def _severidad_bache(tamano: str | None, profundidad: str | None) -> str:
    if tamano == "grande" or profundidad == "profunda":
        return "Alta"
    if tamano == "mediano" or profundidad == "moderada":
        return "Media"
    return "Baja"


def _validar_campos_bache(datos: BacheIn) -> None:
    """HU-02.2: los datos obligatorios dependen del tipo de daño (también en el servidor)."""
    req = {
        "bache": ("tamano", "profundidad", "carril"),
        "hundimiento": ("tamano", "profundidad", "carril"),
        "grieta": ("tamano", "carril"),
        "alcantarilla": ("senalizado",),
    }[datos.tipo_dano]
    errores = {c: "Este dato es obligatorio para el tipo de daño elegido." for c in req if getattr(datos, c) is None}
    if errores:
        raise ApiError(422, "Hay datos que corregir.", errores=errores)


def _respuesta_duplicados(cercanos: list[tuple[Reporte, float]], usuario: Usuario) -> ApiError:
    return ApiError(
        409,
        "Ya existe un reporte activo muy cerca de ese punto. ¿Quieres confirmarlo en lugar de crear uno nuevo?",
        duplicados=[serializar(r, distancia=d, usuario=usuario).model_dump(mode="json") for r, d in cercanos],
    )


def crear_bache(db: Session, usuario: Usuario, datos: BacheIn) -> Reporte:
    s = get_settings()
    _validar_ubicacion(datos.lat, datos.lng)
    _validar_campos_bache(datos)
    tipo = db.scalar(select(TipoDano).where(TipoDano.clave == datos.tipo_dano, TipoDano.activo.is_(True)))
    if tipo is None:
        raise ApiError(422, "Hay datos que corregir.", errores={"tipo_dano": "Ese tipo de daño no está disponible."})
    colonia_id = _colonia_valida(db, datos.colonia_id)
    _limite_por_hora(db, usuario)
    if not datos.forzar_nuevo:
        cercanos = buscar_cercanos(db, datos.lat, datos.lng, s.radio_duplicado_bache_m, CAT_BACHE)
        if cercanos:
            raise _respuesta_duplicados(cercanos, usuario)

    alcantarilla = datos.tipo_dano == "alcantarilla"
    ahora_ = ahora()
    r = Reporte(
        folio=siguiente_folio(db, CAT_BACHE),
        categoria=CAT_BACHE,
        tipo_dano_id=tipo.id,
        estado="Recibido",
        autor_id=usuario.id,
        lat=datos.lat,
        lng=datos.lng,
        calle=datos.calle,
        colonia_id=colonia_id,
        colonia_texto=datos.colonia_texto,
        descripcion=datos.descripcion,
        tamano=None if alcantarilla else datos.tamano,
        profundidad=None if alcantarilla else datos.profundidad,
        carril=None if alcantarilla else datos.carril,
        senalizado=datos.senalizado if alcantarilla else None,
        severidad="Alta" if alcantarilla else _severidad_bache(datos.tamano, datos.profundidad),
        creado_en=ahora_,
        actualizado_en=ahora_,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


def crear_encharcamiento(db: Session, usuario: Usuario, datos: EncharcamientoIn) -> Reporte:
    s = get_settings()
    _validar_ubicacion(datos.lat, datos.lng)
    if datos.nivel_agua == "intransitable" and datos.riesgo_personas is None:
        raise ApiError(
            422,
            "Hay datos que corregir.",
            errores={"riesgo_personas": "Indica si hay vehículos varados o personas en riesgo."},
        )
    colonia_id = _colonia_valida(db, datos.colonia_id)
    _limite_por_hora(db, usuario)
    if not datos.forzar_nuevo:
        cercanos = buscar_cercanos(db, datos.lat, datos.lng, s.radio_duplicado_enc_m, CAT_ENC)
        if cercanos:
            raise _respuesta_duplicados(cercanos, usuario)
    ahora_ = ahora()
    r = Reporte(
        folio=siguiente_folio(db, CAT_ENC),
        categoria=CAT_ENC,
        estado="Activo",  # RN-06: se publica sin esperar validación
        autor_id=usuario.id,
        lat=datos.lat,
        lng=datos.lng,
        calle=datos.calle,
        colonia_id=colonia_id,
        colonia_texto=datos.colonia_texto,
        descripcion=datos.descripcion,
        nivel_agua=datos.nivel_agua,
        riesgo_personas=datos.riesgo_personas if datos.nivel_agua == "intransitable" else None,
        vigente_hasta=ahora_ + timedelta(hours=s.vigencia_enc_horas),
        creado_en=ahora_,
        actualizado_en=ahora_,
    )
    db.add(r)
    db.commit()
    db.refresh(r)
    return r


# ------------------------------------------------------------ confirmaciones
def obtener_por_folio(db: Session, folio: str) -> Reporte:
    r = db.scalar(select(Reporte).where(Reporte.folio == folio.upper()))
    if r is None:
        raise ApiError(404, "No encontramos un reporte con ese folio.")
    return r


def confirmar(db: Session, r: Reporte, usuario: Usuario, tipo: str) -> Reporte:
    s = get_settings()
    if r.categoria == CAT_BACHE and tipo != "sigue":
        raise ApiError(422, "Los baches solo se pueden confirmar.")
    abierto = r.estado in BACHE_ABIERTOS if r.categoria == CAT_BACHE else r.estado == "Activo"
    if not abierto:
        raise ApiError(409, "Este reporte ya no admite confirmaciones.")
    if r.autor_id == usuario.id:
        raise ApiError(403, "No puedes confirmar tu propio reporte.")
    ya = db.scalar(
        select(func.count())
        .select_from(Confirmacion)
        .where(Confirmacion.reporte_id == r.id, Confirmacion.usuario_id == usuario.id)
    )
    if ya:
        raise ApiError(409, "Ya respondiste sobre este reporte; tu respuesta no se cuenta dos veces.")
    ahora_ = ahora()
    db.add(Confirmacion(reporte_id=r.id, usuario_id=usuario.id, tipo=tipo, creado_en=ahora_))
    if tipo == "sigue":
        r.confirmaciones += 1
        r.ultima_actividad = ahora_
        if r.categoria == CAT_ENC:
            r.vigente_hasta = ahora_ + timedelta(hours=s.vigencia_enc_horas)  # HU-03.2 CA2
    else:
        r.desmentidos += 1
        r.ultima_actividad = ahora_
        if r.desmentidos >= s.desmentidos_para_historico:  # HU-03.3 CA3
            r.estado = "Histórico"
            db.add(
                HistorialEstado(
                    reporte_id=r.id,
                    usuario_id=None,
                    estado_anterior="Activo",
                    estado_nuevo="Histórico",
                    comentario=f"{s.desmentidos_para_historico} personas indicaron que ya no hay agua.",
                )
            )
    r.actualizado_en = ahora_
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, "Ya respondiste sobre este reporte; tu respuesta no se cuenta dos veces.")
    db.refresh(r)
    return r


# -------------------------------------------------------------- edición
def _puede_modificar(db: Session, r: Reporte, usuario: Usuario) -> None:
    if r.autor_id != usuario.id:
        raise ApiError(403, "Solo la persona que creó el reporte puede modificarlo.")
    if r.categoria == CAT_BACHE:
        editable = r.estado == "Recibido"
    else:
        editable = r.estado == "Activo" and r.confirmaciones == 0 and r.desmentidos == 0
    if not editable:
        raise ApiError(409, "Este reporte ya fue revisado o tiene respuestas; ya no se puede editar ni eliminar.")


def editar(db: Session, r: Reporte, usuario: Usuario, datos: ReporteEdit) -> Reporte:
    _puede_modificar(db, r, usuario)
    cambios = datos.model_dump(exclude_unset=True)
    permitidos = (
        {"calle", "descripcion", "tamano", "profundidad", "carril", "senalizado"}
        if r.categoria == CAT_BACHE
        else {"calle", "descripcion", "nivel_agua", "riesgo_personas"}
    )
    for campo, valor in cambios.items():
        if campo in permitidos:
            setattr(r, campo, valor.strip() if isinstance(valor, str) else valor)
    if r.categoria == CAT_BACHE and r.tipo_dano and r.tipo_dano.clave != "alcantarilla":
        r.severidad = _severidad_bache(r.tamano, r.profundidad)
    if r.categoria == CAT_ENC:
        if r.nivel_agua == "intransitable" and r.riesgo_personas is None:
            raise ApiError(
                422,
                "Hay datos que corregir.",
                errores={"riesgo_personas": "Indica si hay vehículos varados o personas en riesgo."},
            )
        if r.nivel_agua != "intransitable":
            r.riesgo_personas = None
    if r.descripcion is not None and len(r.descripcion) > 500:
        raise ApiError(422, "Hay datos que corregir.", errores={"descripcion": "Máximo 500 caracteres."})
    r.actualizado_en = ahora()
    db.commit()
    db.refresh(r)
    return r


def eliminar(db: Session, r: Reporte, usuario: Usuario) -> None:
    _puede_modificar(db, r, usuario)
    db.delete(r)
    db.commit()


# ------------------------------------------------------- ciclo de vida
def cambiar_estado(db: Session, r: Reporte, usuario: Usuario, datos: EstadoIn) -> Reporte:
    tabla = TRANSICIONES_BACHE if r.categoria == CAT_BACHE else TRANSICIONES_ENC
    destinos = tabla.get(r.estado, {})
    nuevo = datos.estado_nuevo
    if nuevo not in destinos:
        raise ApiError(409, f"No se permite pasar de «{r.estado}» a «{nuevo}».")
    if usuario.rol not in destinos[nuevo]:
        raise ApiError(403, "Tu rol no puede realizar este cambio de estado.")
    if usuario.rol == "enlace" and not (r.cuadrilla and r.cuadrilla.enlace_id == usuario.id):
        raise ApiError(403, "Solo puedes actualizar baches asignados a tus cuadrillas.")

    errores: dict[str, str] = {}
    motivo = None
    if nuevo == "Rechazado":
        motivo = db.get(MotivoRechazo, datos.motivo_rechazo_id) if datos.motivo_rechazo_id else None
        if motivo is None or not motivo.activo:
            errores["motivo_rechazo_id"] = "Elige un motivo de rechazo."
        elif motivo.requiere_explicacion and len((datos.explicacion or "").strip()) < 30:
            errores["explicacion"] = "Escribe una explicación de al menos 30 caracteres."
    if nuevo == "Reparado":
        f = datos.fecha_reparacion
        if f is None:
            errores["fecha_reparacion"] = "Indica la fecha de reparación."
        elif f > hoy_local():
            errores["fecha_reparacion"] = "La fecha de reparación no puede ser futura."
        elif f < a_local(r.creado_en).date():
            errores["fecha_reparacion"] = "La fecha de reparación no puede ser anterior al reporte."
    cuadrilla = None
    if nuevo == "Programado":
        cuadrilla = db.get(Cuadrilla, datos.cuadrilla_id) if datos.cuadrilla_id else None
        if cuadrilla is None or not cuadrilla.activa:
            errores["cuadrilla_id"] = "Elige una cuadrilla."
        if datos.fecha_programada is None:
            errores["fecha_programada"] = "Indica la fecha programada."
        elif datos.fecha_programada < hoy_local():
            errores["fecha_programada"] = "La fecha programada no puede estar en el pasado."
    if errores:
        raise ApiError(422, "Hay datos que corregir.", errores=errores)

    anterior = r.estado
    r.estado = nuevo
    r.actualizado_en = ahora()
    if nuevo == "Rechazado":
        r.motivo_rechazo_id = motivo.id if motivo else None
        r.explicacion_rechazo = (datos.explicacion or "").strip() or None
    if nuevo == "Reparado":
        r.fecha_reparacion = datos.fecha_reparacion
    if nuevo == "Programado" and cuadrilla:
        r.cuadrilla_id = cuadrilla.id
        r.fecha_programada = datos.fecha_programada
    db.add(
        HistorialEstado(
            reporte_id=r.id,
            usuario_id=usuario.id,
            estado_anterior=anterior,
            estado_nuevo=nuevo,
            comentario=datos.comentario,
        )
    )
    db.commit()
    db.refresh(r)
    return r

