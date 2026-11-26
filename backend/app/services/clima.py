"""HU-08.1: aviso de lluvia con Open-Meteo (API pública). Si falla, la plataforma sigue funcionando."""
from datetime import datetime, timedelta, timezone

import httpx

from app.config import get_settings

_cache: dict = {"momento": None, "datos": None}


def _consultar() -> dict | None:
    s = get_settings()
    try:
        r = httpx.get(
            s.open_meteo_url,
            params={
                "latitude": s.clima_lat,
                "longitude": s.clima_lng,
                "hourly": "precipitation_probability",
                "forecast_hours": 12,
                "timezone": "auto",
            },
            timeout=6.0,
        )
        r.raise_for_status()
        valores = [v for v in r.json()["hourly"]["precipitation_probability"] if v is not None]
        if not valores:
            return None
        return {"probabilidad": int(max(valores))}
    except (httpx.HTTPError, ValueError, KeyError):
        return None


def obtener() -> dict:
    s = get_settings()
    ahora = datetime.now(timezone.utc)
    momento = _cache["momento"]
    # CA3: si el dato tiene más de 1 hora, se actualiza
    if momento is None or ahora - momento > timedelta(minutes=s.clima_cache_minutos):
        datos = _consultar()
        if datos is not None:
            _cache["momento"], _cache["datos"] = ahora, datos
        else:
            _cache["momento"], _cache["datos"] = None, None
            return {"disponible": False, "mostrar": False, "probabilidad": None, "actualizado_en": None}
    prob = _cache["datos"]["probabilidad"]
    return {
        "disponible": True,
        "probabilidad": prob,
        "mostrar": prob >= s.umbral_lluvia,
        "actualizado_en": _cache["momento"],
    }
