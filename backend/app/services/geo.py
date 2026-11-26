"""Geografía: distancias, territorio (RN-01) y consumo de la API pública Nominatim (OpenStreetMap)."""
import math
import unicodedata

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import get_settings
from app.models import Colonia

RADIO_TIERRA_M = 6_371_000.0


class GeoError(Exception):
    """El servicio externo de mapas no respondió."""


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = p2 - p1, math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * RADIO_TIERRA_M * math.asin(math.sqrt(a))


def caja(lat: float, lng: float, metros: float) -> tuple[float, float, float, float]:
    """Caja aproximada alrededor de un punto, para prefiltrar en la base de datos."""
    dlat = metros / 111_320.0
    dlng = metros / (111_320.0 * max(math.cos(math.radians(lat)), 0.01))
    return lat - dlat, lat + dlat, lng - dlng, lng + dlng


def en_juarez(lat: float, lng: float) -> bool:
    s = get_settings()
    return s.lat_min <= lat <= s.lat_max and s.lng_min <= lng <= s.lng_max


def normalizar(texto: str) -> str:
    sin_acentos = unicodedata.normalize("NFD", texto or "")
    sin_acentos = "".join(c for c in sin_acentos if unicodedata.category(c) != "Mn")
    return " ".join(sin_acentos.lower().replace(".", " ").split())


def colonia_id_por_nombre(db: Session, texto: str | None) -> int | None:
    if not texto:
        return None
    objetivo = normalizar(texto)
    for c in db.scalars(select(Colonia).where(Colonia.activo.is_(True))):
        n = normalizar(c.nombre)
        if n == objetivo or n in objetivo or objetivo in n:
            return c.id
    return None


def _pedir(ruta: str, params: dict) -> dict | list:
    s = get_settings()
    try:
        r = httpx.get(
            f"{s.nominatim_url}{ruta}",
            params=params,
            headers={"User-Agent": s.nominatim_user_agent, "Accept-Language": "es"},
            timeout=6.0,
        )
        r.raise_for_status()
        return r.json()
    except (httpx.HTTPError, ValueError) as exc:
        raise GeoError(str(exc)) from exc


def _interpretar(item: dict) -> dict:
    d = item.get("address", {}) or {}
    calle = d.get("road") or d.get("pedestrian") or d.get("footway") or d.get("residential") or ""
    if calle and d.get("house_number"):
        calle = f"{calle} {d['house_number']}"
    colonia = d.get("suburb") or d.get("neighbourhood") or d.get("quarter") or d.get("city_district") or ""
    return {
        "lat": float(item["lat"]),
        "lng": float(item["lon"]),
        "calle": calle or (item.get("display_name", "").split(",")[0]),
        "colonia_texto": colonia,
        "direccion": item.get("display_name", ""),
    }


def buscar(q: str) -> list[dict]:
    s = get_settings()
    datos = _pedir(
        "/search",
        {
            "q": f"{q}, Ciudad Juárez, Chihuahua",
            "format": "jsonv2",
            "addressdetails": 1,
            "limit": 5,
            "countrycodes": "mx",
            "viewbox": f"{s.lng_min},{s.lat_max},{s.lng_max},{s.lat_min}",
            "bounded": 1,
        },
    )
    return [_interpretar(i) for i in datos]  # type: ignore[union-attr]


def inversa(lat: float, lng: float) -> dict | None:
    datos = _pedir("/reverse", {"lat": lat, "lon": lng, "format": "jsonv2", "addressdetails": 1, "zoom": 18})
    if not isinstance(datos, dict) or "lat" not in datos:
        return None
    return _interpretar(datos)
