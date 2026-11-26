from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.constants import CAT_BACHE
from app.database import get_db
from app.deps import requiere_roles, usuario_actual, usuario_opcional
from app.errors import ApiError
from app.models import Cuadrilla, Reporte, Usuario
from app.schemas import (
    BacheIn,
    ConfirmarIn,
    EncharcamientoIn,
    EstadoIn,
    PaginaReportes,
    ReporteDetalle,
    ReporteEdit,
    ReporteOut,
)
from app.services import reportes as svc

router = APIRouter(prefix="/api", tags=["Reportes"])


@router.get("/reportes", response_model=PaginaReportes, summary="Buscar y filtrar reportes (HU-04.1, HU-04.2)")
def listar_reportes(
    categoria: Optional[str] = Query(None, pattern="^(bache|encharcamiento)$"),
    tipo_dano: Optional[str] = None,
    estado: Optional[str] = None,
    colonia_id: Optional[int] = None,
    sector_id: Optional[int] = None,
    severidad: Optional[str] = Query(None, pattern="^(Baja|Media|Alta)$"),
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    q: Optional[str] = Query(None, max_length=100),
    solo_activos: bool = False,
    incluir_rechazados: bool = False,
    pagina: int = Query(1, ge=1),
    tam: Optional[int] = Query(None, ge=1, le=50),
    db: Session = Depends(get_db),
    usuario: Optional[Usuario] = Depends(usuario_opcional),
):
    """Público: nunca devuelve datos personales ni reportes rechazados (salvo personal autorizado)."""
    svc.expirar_encharcamientos(db)
    tam = tam or get_settings().tam_pagina_consulta
    personal = bool(usuario and usuario.rol in svc.ROLES_PERSONAL)
    f = svc.Filtros(
        categoria=categoria,
        tipo_dano=tipo_dano,
        estado=estado,
        colonia_id=colonia_id,
        sector_id=sector_id,
        severidad=severidad,
        desde=desde,
        hasta=hasta,
        texto=q,
        solo_activos=solo_activos,
        incluir_rechazados=incluir_rechazados and personal,
    )
    items, total = svc.listar(db, f, pagina, tam, usuario)
    return PaginaReportes(items=items, total=total, pagina=pagina, tam=tam)


@router.get("/reportes/cercanos", summary="¿Cómo está mi zona? (HU-04.3)")
def cercanos(
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    db: Session = Depends(get_db),
):
    svc.expirar_encharcamientos(db)
    s = get_settings()
    pares = svc.buscar_cercanos(db, lat, lng, s.radio_zona_km * 1000)
    # Los encharcamientos intransitables van primero y resaltados; luego por distancia
    pares.sort(key=lambda p: (0 if p[0].nivel_agua == "intransitable" else 1, p[1]))
    return {
        "radio_km": s.radio_zona_km,
        "items": [svc.serializar(r, distancia=d).model_dump(mode="json") for r, d in pares],
    }


@router.get("/reportes/duplicados", summary="Reportes activos muy cercanos a un punto (HU-02.3, HU-03.1)")
def duplicados(
    categoria: str = Query(pattern="^(bache|encharcamiento)$"),
    lat: float = Query(ge=-90, le=90),
    lng: float = Query(ge=-180, le=180),
    db: Session = Depends(get_db),
):
    svc.expirar_encharcamientos(db)
    s = get_settings()
    radio = s.radio_duplicado_bache_m if categoria == CAT_BACHE else s.radio_duplicado_enc_m
    pares = svc.buscar_cercanos(db, lat, lng, radio, categoria)
    return {"radio_m": radio, "items": [svc.serializar(r, distancia=d).model_dump(mode="json") for r, d in pares]}


@router.get("/reportes/{folio}", response_model=ReporteDetalle, summary="Detalle e historia de un reporte (HU-04.4)")
def detalle(folio: str, db: Session = Depends(get_db), usuario: Optional[Usuario] = Depends(usuario_opcional)):
    svc.expirar_encharcamientos(db)
    r = svc.obtener_por_folio(db, folio)
    if r.estado == "Rechazado":
        autorizado = usuario is not None and (usuario.id == r.autor_id or usuario.rol in svc.ROLES_PERSONAL)
        if not autorizado:
            raise ApiError(404, "No encontramos un reporte con ese folio.")
    return svc.serializar_detalle(db, r, usuario)


@router.post("/reportes/baches", response_model=ReporteOut, status_code=201, summary="Reportar un bache (HU-02.1)")
def crear_bache(datos: BacheIn, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_actual)):
    r = svc.crear_bache(db, usuario, datos)
    return svc.serializar(r, usuario=usuario)


@router.post(
    "/reportes/encharcamientos", response_model=ReporteOut, status_code=201, summary="Reportar un encharcamiento (HU-03.1)"
)
def crear_encharcamiento(
    datos: EncharcamientoIn, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_actual)
):
    r = svc.crear_encharcamiento(db, usuario, datos)
    return svc.serializar(r, usuario=usuario)


@router.post("/reportes/{folio}/confirmaciones", response_model=ReporteDetalle, summary="Confirmar o desmentir (HU-02.3, HU-03.3)")
def confirmar(
    folio: str,
    datos: ConfirmarIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(usuario_actual),
):
    svc.expirar_encharcamientos(db)
    r = svc.obtener_por_folio(db, folio)
    svc.confirmar(db, r, usuario, datos.tipo)
    return svc.serializar_detalle(db, r, usuario)


@router.put("/reportes/{folio}", response_model=ReporteOut, summary="Corregir mi reporte (HU-02.5)")
def editar(
    folio: str, datos: ReporteEdit, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_actual)
):
    r = svc.obtener_por_folio(db, folio)
    svc.editar(db, r, usuario, datos)
    return svc.serializar(r, usuario=usuario)


@router.delete("/reportes/{folio}", status_code=204, summary="Eliminar mi reporte (HU-02.5)")
def eliminar(folio: str, db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_actual)):
    r = svc.obtener_por_folio(db, folio)
    svc.eliminar(db, r, usuario)
    return Response(status_code=204)


@router.get("/mis-reportes", response_model=PaginaReportes, summary="Mis reportes (HU-02.5)")
def mis_reportes(
    pagina: int = Query(1, ge=1), db: Session = Depends(get_db), usuario: Usuario = Depends(usuario_actual)
):
    svc.expirar_encharcamientos(db)
    tam = get_settings().tam_pagina_mis_reportes
    base = select(Reporte).where(Reporte.autor_id == usuario.id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(
        base.order_by(Reporte.creado_en.desc(), Reporte.id.desc()).offset((pagina - 1) * tam).limit(tam)
    ).all()
    return PaginaReportes(items=[svc.serializar(r, usuario=usuario) for r in filas], total=total, pagina=pagina, tam=tam)


@router.post(
    "/reportes/{folio}/estado",
    response_model=ReporteDetalle,
    summary="Cambiar el estado de un reporte (HU-05.1, HU-05.2)",
)
def cambiar_estado(
    folio: str,
    datos: EstadoIn,
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(requiere_roles("moderador", "coordinador", "enlace")),
):
    """Solo ciclos de vida permitidos (RN-05/RN-06). Cada cambio queda en la bitácora permanente."""
    svc.expirar_encharcamientos(db)
    r = svc.obtener_por_folio(db, folio)
    svc.cambiar_estado(db, r, usuario, datos)
    return svc.serializar_detalle(db, r, usuario)


@router.get("/moderacion/bandeja", response_model=PaginaReportes, summary="Bandeja de moderación (HU-05.1)")
def bandeja(
    categoria: str = Query(CAT_BACHE, pattern="^(bache|encharcamiento)$"),
    colonia_id: Optional[int] = None,
    tipo_dano: Optional[str] = None,
    pagina: int = Query(1, ge=1),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(requiere_roles("moderador", "coordinador")),
):
    """Baches en Recibido (o encharcamientos activos), del más antiguo al más reciente."""
    svc.expirar_encharcamientos(db)
    tam = get_settings().tam_pagina_consulta
    estado = "Recibido" if categoria == CAT_BACHE else "Activo"
    f = svc.Filtros(categoria=categoria, estado=estado, colonia_id=colonia_id, tipo_dano=tipo_dano)
    base = svc.aplicar_filtros(select(Reporte), f)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(base.order_by(Reporte.creado_en.asc(), Reporte.id.asc()).offset((pagina - 1) * tam).limit(tam)).all()
    return PaginaReportes(items=[svc.serializar(r, usuario=usuario) for r in filas], total=total, pagina=pagina, tam=tam)


@router.get("/gestion/asignados", response_model=PaginaReportes, summary="Baches de mis cuadrillas (HU-05.5)")
def asignados(
    pagina: int = Query(1, ge=1),
    db: Session = Depends(get_db),
    usuario: Usuario = Depends(requiere_roles("enlace")),
):
    tam = get_settings().tam_pagina_consulta
    base = select(Reporte).where(
        Reporte.categoria == CAT_BACHE,
        Reporte.cuadrilla_id.in_(select(Cuadrilla.id).where(Cuadrilla.enlace_id == usuario.id)),
    )
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(base.order_by(Reporte.creado_en.asc()).offset((pagina - 1) * tam).limit(tam)).all()
    return PaginaReportes(items=[svc.serializar(r, usuario=usuario) for r in filas], total=total, pagina=pagina, tam=tam)



@router.get("/cuadrillas", summary="Cuadrillas activas para programar baches (HU-05.4)")
def cuadrillas_activas(
    db: Session = Depends(get_db),
    _: Usuario = Depends(requiere_roles("moderador", "coordinador")),
):
    filas = db.scalars(select(Cuadrilla).where(Cuadrilla.activa.is_(True)).order_by(Cuadrilla.nombre)).all()
    return [{"id": c.id, "nombre": c.nombre} for c in filas]
