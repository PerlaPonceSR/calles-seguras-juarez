"""Administración (solo coordinador): colonias, sectores, usuarios, cuadrillas, tablero y exportación."""
import csv
import io
from collections import defaultdict
from datetime import date, timedelta
from typing import Optional

from fastapi import APIRouter, Depends, Query, Response
from fastapi.responses import StreamingResponse
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.constants import BACHE_ABIERTOS, CAT_BACHE, CAT_ENC
from app.database import get_db
from app.deps import requiere_roles
from app.errors import ApiError
from app.models import Colonia, Cuadrilla, HistorialEstado, Reporte, Sector, Usuario
from app.schemas import (
    ColoniaIn,
    ColoniaUpdate,
    CuadrillaIn,
    SectorIn,
    UsuarioAdminIn,
    UsuarioAdminUpdate,
    UsuarioOut,
)
from app.security import hash_password
from app.services import reportes as svc
from app.timeutil import a_local, ahora, hoy_local

router = APIRouter(prefix="/api/admin", tags=["Administración"], dependencies=[Depends(requiere_roles("coordinador"))])

TAM_ADMIN = 10


def _pagina(total: int, pagina: int, items: list) -> dict:
    return {"items": items, "total": total, "pagina": pagina, "tam": TAM_ADMIN}


# ------------------------------------------------------------------ sectores
@router.get("/sectores", summary="Listar sectores")
def listar_sectores(db: Session = Depends(get_db)):
    filas = db.scalars(select(Sector).order_by(Sector.nombre)).all()
    return [{"id": s.id, "nombre": s.nombre, "activo": s.activo} for s in filas]


@router.post("/sectores", status_code=201, summary="Crear un sector")
def crear_sector(datos: SectorIn, db: Session = Depends(get_db)):
    if db.scalar(select(Sector).where(func.lower(Sector.nombre) == datos.nombre.lower())):
        raise ApiError(409, "Ya existe un sector con ese nombre.", errores={"nombre": "Ya existe un sector con ese nombre."})
    s = Sector(nombre=datos.nombre, activo=datos.activo)
    db.add(s)
    db.commit()
    return {"id": s.id, "nombre": s.nombre, "activo": s.activo}


@router.put("/sectores/{sector_id}", summary="Editar o desactivar un sector")
def editar_sector(sector_id: int, datos: SectorIn, db: Session = Depends(get_db)):
    s = db.get(Sector, sector_id)
    if s is None:
        raise ApiError(404, "No existe ese sector.")
    otro = db.scalar(select(Sector).where(func.lower(Sector.nombre) == datos.nombre.lower(), Sector.id != s.id))
    if otro:
        raise ApiError(409, "Ya existe un sector con ese nombre.", errores={"nombre": "Ya existe un sector con ese nombre."})
    s.nombre, s.activo = datos.nombre, datos.activo
    db.commit()
    return {"id": s.id, "nombre": s.nombre, "activo": s.activo}


# ------------------------------------------------------------------ colonias
def _colonia_dict(db: Session, c: Colonia) -> dict:
    total = db.scalar(select(func.count()).select_from(Reporte).where(Reporte.colonia_id == c.id)) or 0
    abiertos = (
        db.scalar(
            select(func.count())
            .select_from(Reporte)
            .where(
                Reporte.colonia_id == c.id,
                or_(
                    (Reporte.categoria == CAT_BACHE) & Reporte.estado.in_(BACHE_ABIERTOS),
                    (Reporte.categoria == CAT_ENC) & (Reporte.estado == "Activo"),
                ),
            )
        )
        or 0
    )
    return {
        "id": c.id,
        "nombre": c.nombre,
        "sector_id": c.sector_id,
        "sector": c.sector.nombre,
        "activo": c.activo,
        "total_reportes": total,
        "reportes_activos": abiertos,
    }


def _colonia_duplicada(db: Session, nombre: str, sector_id: int, excluir: int | None = None) -> bool:
    stmt = select(Colonia).where(func.lower(Colonia.nombre) == nombre.lower(), Colonia.sector_id == sector_id)
    if excluir:
        stmt = stmt.where(Colonia.id != excluir)
    return db.scalar(stmt) is not None


@router.get("/colonias", summary="Listar colonias con búsqueda y paginación (HU-06.1)")
def listar_colonias(
    q: Optional[str] = Query(None, max_length=100),
    sector_id: Optional[int] = None,
    pagina: int = Query(1, ge=1),
    db: Session = Depends(get_db),
):
    base = select(Colonia)
    if q:
        base = base.where(Colonia.nombre.ilike(f"%{q.strip()}%"))
    if sector_id:
        base = base.where(Colonia.sector_id == sector_id)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(base.order_by(Colonia.nombre).offset((pagina - 1) * TAM_ADMIN).limit(TAM_ADMIN)).all()
    return _pagina(total, pagina, [_colonia_dict(db, c) for c in filas])


@router.post("/colonias", status_code=201, summary="Crear una colonia")
def crear_colonia(datos: ColoniaIn, db: Session = Depends(get_db)):
    if db.get(Sector, datos.sector_id) is None:
        raise ApiError(422, "Hay datos que corregir.", errores={"sector_id": "Elige un sector."})
    if _colonia_duplicada(db, datos.nombre, datos.sector_id):
        msg = "Ya existe una colonia con ese nombre en el mismo sector."
        raise ApiError(409, msg, errores={"nombre": msg})
    c = Colonia(nombre=datos.nombre, sector_id=datos.sector_id, activo=True)
    db.add(c)
    db.commit()
    db.refresh(c)
    return _colonia_dict(db, c)


@router.put("/colonias/{colonia_id}", summary="Editar o desactivar una colonia")
def editar_colonia(colonia_id: int, datos: ColoniaUpdate, db: Session = Depends(get_db)):
    c = db.get(Colonia, colonia_id)
    if c is None:
        raise ApiError(404, "No existe esa colonia.")
    nombre = " ".join(datos.nombre.split()) if datos.nombre is not None else c.nombre
    sector_id = datos.sector_id if datos.sector_id is not None else c.sector_id
    if not nombre or len(nombre) > 150:
        raise ApiError(422, "Hay datos que corregir.", errores={"nombre": "Escribe un nombre de hasta 150 caracteres."})
    if db.get(Sector, sector_id) is None:
        raise ApiError(422, "Hay datos que corregir.", errores={"sector_id": "Elige un sector."})
    if _colonia_duplicada(db, nombre, sector_id, excluir=c.id):
        msg = "Ya existe una colonia con ese nombre en el mismo sector."
        raise ApiError(409, msg, errores={"nombre": msg})
    c.nombre, c.sector_id = nombre, sector_id
    if datos.activo is not None:
        c.activo = datos.activo
    db.commit()
    db.refresh(c)
    return _colonia_dict(db, c)


@router.delete("/colonias/{colonia_id}", status_code=204, summary="Eliminar una colonia sin reportes (HU-06.1 CA2)")
def eliminar_colonia(colonia_id: int, db: Session = Depends(get_db)):
    c = db.get(Colonia, colonia_id)
    if c is None:
        raise ApiError(404, "No existe esa colonia.")
    if db.scalar(select(func.count()).select_from(Reporte).where(Reporte.colonia_id == c.id)):
        raise ApiError(409, "La colonia tiene reportes; solo puedes desactivarla.")
    db.delete(c)
    db.commit()
    return Response(status_code=204)


# ------------------------------------------------------------------ usuarios
def _coordinadores_activos(db: Session) -> int:
    return db.scalar(
        select(func.count()).select_from(Usuario).where(Usuario.rol == "coordinador", Usuario.activo.is_(True))
    ) or 0


@router.get("/usuarios", summary="Listar usuarios (HU-06.2)")
def listar_usuarios(
    q: Optional[str] = Query(None, max_length=100),
    rol: Optional[str] = Query(None, pattern="^(ciudadano|moderador|coordinador|enlace)$"),
    pagina: int = Query(1, ge=1),
    db: Session = Depends(get_db),
):
    base = select(Usuario)
    if q:
        t = f"%{q.strip()}%"
        base = base.where(or_(Usuario.nombre.ilike(t), Usuario.correo.ilike(t)))
    if rol:
        base = base.where(Usuario.rol == rol)
    total = db.scalar(select(func.count()).select_from(base.subquery())) or 0
    filas = db.scalars(base.order_by(Usuario.nombre).offset((pagina - 1) * TAM_ADMIN).limit(TAM_ADMIN)).all()
    return _pagina(total, pagina, [UsuarioOut.model_validate(u).model_dump(mode="json") for u in filas])


@router.post("/usuarios", status_code=201, response_model=UsuarioOut, summary="Crear una cuenta con rol")
def crear_usuario(datos: UsuarioAdminIn, db: Session = Depends(get_db)):
    if db.scalar(select(Usuario).where(Usuario.correo == datos.correo)):
        msg = "Ese correo ya está registrado."
        raise ApiError(409, msg, errores={"correo": msg})
    u = Usuario(
        nombre=datos.nombre, correo=datos.correo, password_hash=hash_password(datos.password), rol=datos.rol
    )
    db.add(u)
    db.commit()
    db.refresh(u)
    return u


@router.put("/usuarios/{usuario_id}", response_model=UsuarioOut, summary="Cambiar rol o suspender una cuenta")
def actualizar_usuario(usuario_id: int, datos: UsuarioAdminUpdate, db: Session = Depends(get_db)):
    u = db.get(Usuario, usuario_id)
    if u is None:
        raise ApiError(404, "No existe ese usuario.")
    nuevo_rol = datos.rol if datos.rol is not None else u.rol
    nuevo_activo = datos.activo if datos.activo is not None else u.activo
    deja_de_ser_coord = u.rol == "coordinador" and u.activo and (nuevo_rol != "coordinador" or not nuevo_activo)
    if deja_de_ser_coord and _coordinadores_activos(db) <= 1:
        raise ApiError(409, "Debe quedar al menos un coordinador activo; no puedes quitar ese rol ni suspender esa cuenta.")
    if not nuevo_activo and u.activo:
        u.token_version += 1  # cierra sus sesiones abiertas
    u.rol, u.activo = nuevo_rol, nuevo_activo
    db.commit()
    db.refresh(u)
    return u


# ----------------------------------------------------------------- cuadrillas
def _cuadrilla_dict(db: Session, c: Cuadrilla) -> dict:
    pendientes = db.scalar(
        select(func.count())
        .select_from(Reporte)
        .where(Reporte.cuadrilla_id == c.id, Reporte.estado.in_(("Programado", "En reparación")))
    ) or 0
    return {
        "id": c.id,
        "nombre": c.nombre,
        "activa": c.activa,
        "enlace_id": c.enlace_id,
        "enlace": c.enlace.nombre if c.enlace else None,
        "pendientes": pendientes,
    }


@router.get("/cuadrillas", summary="Listar cuadrillas (HU-05.4)")
def listar_cuadrillas(db: Session = Depends(get_db)):
    return [_cuadrilla_dict(db, c) for c in db.scalars(select(Cuadrilla).order_by(Cuadrilla.nombre))]


@router.post("/cuadrillas", status_code=201, summary="Crear una cuadrilla")
def crear_cuadrilla(datos: CuadrillaIn, db: Session = Depends(get_db)):
    if db.scalar(select(Cuadrilla).where(func.lower(Cuadrilla.nombre) == datos.nombre.lower())):
        msg = "Ya existe una cuadrilla con ese nombre."
        raise ApiError(409, msg, errores={"nombre": msg})
    if datos.enlace_id is not None:
        enlace = db.get(Usuario, datos.enlace_id)
        if enlace is None or enlace.rol != "enlace":
            raise ApiError(422, "Hay datos que corregir.", errores={"enlace_id": "Elige una persona con rol Enlace municipal."})
    c = Cuadrilla(nombre=datos.nombre, enlace_id=datos.enlace_id, activa=True)
    db.add(c)
    db.commit()
    db.refresh(c)
    return _cuadrilla_dict(db, c)


@router.delete("/cuadrillas/{cuadrilla_id}", summary="Eliminar una cuadrilla (HU-05.4 CA3)")
def eliminar_cuadrilla(cuadrilla_id: int, db: Session = Depends(get_db)):
    c = db.get(Cuadrilla, cuadrilla_id)
    if c is None:
        raise ApiError(404, "No existe esa cuadrilla.")
    if _cuadrilla_dict(db, c)["pendientes"] > 0:
        raise ApiError(409, "La cuadrilla tiene baches asignados sin terminar; no se puede eliminar.")
    if db.scalar(select(func.count()).select_from(Reporte).where(Reporte.cuadrilla_id == c.id)):
        c.activa = False  # se conserva por la historia de los reportes terminados
        db.commit()
        return {"mensaje": "La cuadrilla tiene historial de reparaciones, así que se desactivó en lugar de eliminarse."}
    db.delete(c)
    db.commit()
    return {"mensaje": "Cuadrilla eliminada."}


# ------------------------------------------------------------------- tablero
def _filtros(desde: Optional[date], hasta: Optional[date], sector_id: Optional[int]) -> svc.Filtros:
    return svc.Filtros(desde=desde, hasta=hasta, sector_id=sector_id, incluir_rechazados=True)


@router.get("/tablero", summary="Tablero de indicadores (HU-07.1)")
def tablero(
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    sector_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    svc.expirar_encharcamientos(db)
    filas = db.scalars(svc.aplicar_filtros(select(Reporte), _filtros(desde, hasta, sector_id))).all()

    por_tipo: dict[str, int] = defaultdict(int)
    por_estado: dict[str, int] = defaultdict(int)
    for r in filas:
        nombre = r.tipo_dano.nombre if r.tipo_dano else "Encharcamiento"
        por_tipo[nombre] += 1
        por_estado[f"{'Bache' if r.categoria == CAT_BACHE else 'Encharcamiento'}: {r.estado}"] += 1

    abiertos = [r for r in filas if r.categoria == CAT_BACHE and r.estado in BACHE_ABIERTOS]
    por_colonia: dict[str, list[int]] = defaultdict(list)
    for r in abiertos:
        por_colonia[(r.colonia.nombre if r.colonia else (r.colonia_texto or "Sin colonia"))].append(
            svc._longevidad(r) or 0
        )
    top_colonias = sorted(
        ({"colonia": k, "baches_abiertos": len(v)} for k, v in por_colonia.items()),
        key=lambda x: (-x["baches_abiertos"], x["colonia"]),
    )[:10]
    longevidad_colonias = sorted(
        (
            {"colonia": k, "abiertos": len(v), "promedio_dias": round(sum(v) / len(v), 1)}
            for k, v in por_colonia.items()
        ),
        key=lambda x: -x["promedio_dias"],
    )
    top_longevos = sorted(abiertos, key=lambda r: -(svc._longevidad(r) or 0))[:10]

    # Tiempo promedio de reparación: de Validado a Reparado (días)
    reparados = [r for r in filas if r.categoria == CAT_BACHE and r.estado == "Reparado" and r.fecha_reparacion]
    duraciones = []
    if reparados:
        validados = dict(
            db.execute(
                select(HistorialEstado.reporte_id, func.min(HistorialEstado.creado_en))
                .where(HistorialEstado.estado_nuevo == "Validado", HistorialEstado.reporte_id.in_([r.id for r in reparados]))
                .group_by(HistorialEstado.reporte_id)
            ).all()
        )
        for r in reparados:
            v = validados.get(r.id)
            if v:
                duraciones.append(max((r.fecha_reparacion - a_local(v).date()).days, 0))
    promedio = round(sum(duraciones) / len(duraciones), 1) if duraciones else None

    # Reportes recibidos por semana en las últimas 12 semanas
    hoy = hoy_local()
    lunes_actual = hoy - timedelta(days=hoy.weekday())
    semanas = {lunes_actual - timedelta(weeks=i): 0 for i in range(11, -1, -1)}
    for r in filas:
        d = a_local(r.creado_en).date()
        lunes = d - timedelta(days=d.weekday())
        if lunes in semanas:
            semanas[lunes] += 1

    return {
        "total": len(filas),
        "por_tipo": [{"nombre": k, "total": v} for k, v in sorted(por_tipo.items())],
        "por_estado": [{"nombre": k, "total": v} for k, v in sorted(por_estado.items())],
        "top_colonias_baches_abiertos": top_colonias,
        "tiempo_promedio_reparacion_dias": promedio,
        "reportes_por_semana": [{"semana": k.isoformat(), "total": v} for k, v in semanas.items()],
        "baches_mas_longevos": [
            {
                "folio": r.folio,
                "calle": r.calle,
                "colonia": r.colonia.nombre if r.colonia else r.colonia_texto,
                "longevidad_dias": svc._longevidad(r),
            }
            for r in top_longevos
        ],
        "longevidad_por_colonia": longevidad_colonias,
        "generado_en": ahora(),
    }


@router.get("/exportar.csv", summary="Exportar reportes filtrados sin datos personales (HU-07.3)")
def exportar_csv(
    desde: Optional[date] = None,
    hasta: Optional[date] = None,
    sector_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    filas = db.scalars(
        svc.aplicar_filtros(select(Reporte), _filtros(desde, hasta, sector_id)).order_by(Reporte.creado_en)
    ).all()
    buffer = io.StringIO()
    buffer.write("\ufeff")
    w = csv.writer(buffer)
    w.writerow(
        ["folio", "categoria", "tipo", "estado", "calle", "colonia", "latitud", "longitud",
         "severidad_o_nivel_agua", "confirmaciones", "creado_en_hora_juarez", "fecha_reparacion"]
    )
    for r in filas:
        w.writerow(
            [
                r.folio,
                r.categoria,
                r.tipo_dano.nombre if r.tipo_dano else "Encharcamiento",
                r.estado,
                r.calle,
                r.colonia.nombre if r.colonia else (r.colonia_texto or ""),
                r.lat,
                r.lng,
                r.severidad or r.nivel_agua or "",
                r.confirmaciones,
                a_local(r.creado_en).strftime("%Y-%m-%d %H:%M"),
                r.fecha_reparacion.isoformat() if r.fecha_reparacion else "",
            ]
        )
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="reportes_calles_seguras.csv"'},
    )
