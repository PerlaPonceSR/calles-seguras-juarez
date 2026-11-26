"""Dependencias de autenticación y autorización (siempre verificadas en el servidor)."""
from datetime import timedelta

from fastapi import Depends, Request
from sqlalchemy.orm import Session

from app.config import get_settings
from app.database import get_db
from app.errors import ApiError
from app.models import Usuario
from app.security import decodificar_token
from app.timeutil import ahora


def _token_de(request: Request) -> str | None:
    auth = request.headers.get("Authorization", "")
    if auth.lower().startswith("bearer "):
        return auth[7:].strip() or None
    return None


def _usuario_desde_token(token: str, db: Session) -> Usuario:
    datos = decodificar_token(token)
    if not datos:
        raise ApiError(401, "Tu sesión no es válida. Inicia sesión de nuevo.")
    usuario = db.get(Usuario, int(datos["sub"]))
    if usuario is None or datos.get("tv") != usuario.token_version:
        raise ApiError(401, "Tu sesión no es válida. Inicia sesión de nuevo.")
    if not usuario.activo:
        raise ApiError(401, "Tu cuenta está suspendida.")
    limite = timedelta(minutes=get_settings().inactividad_minutos)
    ahora_ = ahora()
    if usuario.ultima_actividad and ahora_ - usuario.ultima_actividad > limite:
        raise ApiError(401, "Tu sesión expiró por inactividad. Inicia sesión de nuevo.")
    usuario.ultima_actividad = ahora_
    db.commit()
    return usuario


def usuario_actual(request: Request, db: Session = Depends(get_db)) -> Usuario:
    token = _token_de(request)
    if not token:
        raise ApiError(401, "Necesitas iniciar sesión.")
    return _usuario_desde_token(token, db)


def usuario_opcional(request: Request, db: Session = Depends(get_db)) -> Usuario | None:
    token = _token_de(request)
    if not token:
        return None
    try:
        return _usuario_desde_token(token, db)
    except ApiError:
        return None


def requiere_roles(*roles: str):
    def _dep(usuario: Usuario = Depends(usuario_actual)) -> Usuario:
        if usuario.rol not in roles:
            raise ApiError(403, "No tienes permiso para realizar esta acción.")
        return usuario

    return _dep
