"""Catálogos, geocodificación (Nominatim), aviso de lluvia (Open-Meteo) y salud del servicio."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, text
from sqlalchemy.orm import Session

from app.constants import ESTADOS_BACHE, ESTADOS_ENC, NIVELES_AGUA
from app.database import get_db
from app.errors import ApiError
from app.models import Colonia, MotivoRechazo, Sector, TipoDano
from app.services import clima, geo

router = APIRouter(prefix="/api", tags=["Público"])


@router.get("/salud", summary="Estado del servicio")
def salud(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"estado": "ok"}


@router.get("/catalogos", summary="Catálogos para formularios y filtros")
def catalogos(db: Session = Depends(get_db)):
    tipos = db.scalars(select(TipoDano).where(TipoDano.activo.is_(True)).order_by(TipoDano.id)).all()
    motivos = db.scalars(select(MotivoRechazo).where(MotivoRechazo.activo.is_(True)).order_by(MotivoRechazo.id)).all()
    sectores = db.scalars(select(Sector).where(Sector.activo.is_(True)).order_by(Sector.nombre)).all()
    colonias = db.scalars(
        select(Colonia).join(Sector).where(Colonia.activo.is_(True), Sector.activo.is_(True)).order_by(Colonia.nombre)
    ).all()
    return {
        "tipos_dano": [{"clave": t.clave, "nombre": t.nombre} for t in tipos],
        "motivos_rechazo": [
            {"id": m.id, "nombre": m.nombre, "requiere_explicacion": m.requiere_explicacion} for m in motivos
        ],
        "sectores": [{"id": s.id, "nombre": s.nombre} for s in sectores],
        "colonias": [{"id": c.id, "nombre": c.nombre, "sector_id": c.sector_id} for c in colonias],
        "niveles_agua": list(NIVELES_AGUA),
        "estados_bache": list(ESTADOS_BACHE),
        "estados_encharcamiento": list(ESTADOS_ENC),
    }


@router.get("/geo/buscar", summary="Buscar una dirección en Ciudad Juárez (API externa)")
def buscar_direccion(q: str = Query(min_length=3, max_length=200), db: Session = Depends(get_db)):
    try:
        resultados = geo.buscar(q)
    except geo.GeoError:
        raise ApiError(502, "El servicio de mapas no está disponible. Puedes capturar la ubicación a mano.")
    salida = []
    for r in resultados:
        if geo.en_juarez(r["lat"], r["lng"]):
            r["colonia_id"] = geo.colonia_id_por_nombre(db, r["colonia_texto"])
            salida.append(r)
    return {"resultados": salida}


@router.get("/geo/inversa", summary="Obtener calle y colonia desde coordenadas (API externa)")
def direccion_inversa(
    lat: float = Query(ge=-90, le=90), lng: float = Query(ge=-180, le=180), db: Session = Depends(get_db)
):
    if not geo.en_juarez(lat, lng):
        raise ApiError(422, "La ubicación queda fuera del municipio de Juárez.")
    try:
        r = geo.inversa(lat, lng)
    except geo.GeoError:
        raise ApiError(502, "El servicio de mapas no está disponible. Puedes capturar la ubicación a mano.")
    if r is None:
        raise ApiError(404, "No encontramos una dirección para ese punto.")
    r["colonia_id"] = geo.colonia_id_por_nombre(db, r["colonia_texto"])
    return r


@router.get("/clima", summary="Aviso de lluvia para las próximas 12 horas (HU-08.1)")
def aviso_lluvia():
    return clima.obtener()
