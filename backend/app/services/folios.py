"""RN-03: folios únicos que nunca cambian ni se reutilizan (BCH/ENC + año + consecutivo)."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.constants import PREFIJO
from app.models import FolioContador
from app.timeutil import ahora, tz


def siguiente_folio(db: Session, categoria: str) -> str:
    prefijo = PREFIJO[categoria]
    anio = ahora().astimezone(tz()).year
    fila = db.execute(
        select(FolioContador)
        .where(FolioContador.prefijo == prefijo, FolioContador.anio == anio)
        .with_for_update()
    ).scalar_one_or_none()
    if fila is None:
        fila = FolioContador(prefijo=prefijo, anio=anio, ultimo=0)
        db.add(fila)
        db.flush()
    fila.ultimo += 1
    db.flush()
    return f"{prefijo}-{anio}-{fila.ultimo:06d}"
