"""Hash de contraseñas (bcrypt) y tokens JWT."""
from datetime import timedelta

import bcrypt
import jwt

from app.config import get_settings
from app.models import Usuario
from app.timeutil import ahora


def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verificar_password(password: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(password.encode("utf-8"), hashed.encode("utf-8"))
    except ValueError:
        return False


# Hash de relleno para que el tiempo de respuesta no revele si el correo existe
HASH_FALSO = hash_password("relleno-no-valido-123")


def crear_token(usuario: Usuario) -> str:
    s = get_settings()
    payload = {
        "sub": str(usuario.id),
        "tv": usuario.token_version,
        "exp": ahora() + timedelta(hours=s.token_horas),
    }
    return jwt.encode(payload, s.secret_key, algorithm=s.jwt_algoritmo)


def decodificar_token(token: str) -> dict | None:
    s = get_settings()
    try:
        return jwt.decode(token, s.secret_key, algorithms=[s.jwt_algoritmo])
    except jwt.PyJWTError:
        return None
