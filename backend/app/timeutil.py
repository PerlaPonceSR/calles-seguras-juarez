"""RN-02: todas las fechas se muestran en hora local de Ciudad Juárez."""
from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from app.config import get_settings


def tz() -> ZoneInfo:
    return ZoneInfo(get_settings().zona_horaria)


def ahora() -> datetime:
    return datetime.now(timezone.utc)


def a_local(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(tz())


def hoy_local() -> date:
    return ahora().astimezone(tz()).date()


def inicio_dia_utc(d: date) -> datetime:
    """Medianoche local de la fecha d, expresada en UTC."""
    return datetime.combine(d, time.min, tzinfo=tz()).astimezone(timezone.utc)


def fin_dia_utc(d: date) -> datetime:
    """Inicio del día siguiente (límite exclusivo)."""
    return inicio_dia_utc(d + timedelta(days=1))
