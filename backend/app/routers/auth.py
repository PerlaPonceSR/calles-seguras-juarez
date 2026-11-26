from fastapi import APIRouter, Depends, Response
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.deps import usuario_actual
from app.errors import ApiError
from app.models import Usuario
from app.schemas import LoginIn, RegistroIn, SesionOut, UsuarioOut
from app.security import HASH_FALSO, crear_token, hash_password, verificar_password
from app.timeutil import ahora

router = APIRouter(prefix="/api/auth", tags=["Autenticación"])

_CORREO_DUP = "Ese correo ya está registrado. Inicia sesión o usa otro correo."


@router.post("/registro", response_model=SesionOut, status_code=201, summary="Crear una cuenta (HU-01.1)")
def registro(datos: RegistroIn, db: Session = Depends(get_db)):
    """Crea una cuenta con rol Ciudadano y abre sesión."""
    if db.scalar(select(Usuario).where(Usuario.correo == datos.correo)):
        raise ApiError(409, _CORREO_DUP, errores={"correo": _CORREO_DUP})
    usuario = Usuario(
        nombre=datos.nombre,
        correo=datos.correo,
        password_hash=hash_password(datos.password),
        rol="ciudadano",
        ultima_actividad=ahora(),
    )
    db.add(usuario)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise ApiError(409, _CORREO_DUP, errores={"correo": _CORREO_DUP})
    db.refresh(usuario)
    return SesionOut(token=crear_token(usuario), usuario=UsuarioOut.model_validate(usuario))


@router.post("/login", response_model=SesionOut, summary="Iniciar sesión (HU-01.2)")
def login(datos: LoginIn, db: Session = Depends(get_db)):
    usuario = db.scalar(select(Usuario).where(Usuario.correo == datos.correo.strip().lower()))
    # Se verifica siempre un hash para no revelar si el correo existe (HU-01.2 CA2)
    correcto = verificar_password(datos.password, usuario.password_hash if usuario else HASH_FALSO)
    if usuario is None or not correcto:
        raise ApiError(401, "Correo o contraseña incorrectos.")
    if not usuario.activo:
        raise ApiError(403, "Tu cuenta está suspendida. Contacta a la asociación.")
    usuario.ultima_actividad = ahora()
    db.commit()
    return SesionOut(token=crear_token(usuario), usuario=UsuarioOut.model_validate(usuario))


@router.post("/logout", status_code=204, summary="Cerrar sesión")
def logout(usuario: Usuario = Depends(usuario_actual), db: Session = Depends(get_db)):
    """Invalida los tokens emitidos hasta ahora para esta cuenta."""
    usuario.token_version += 1
    db.commit()
    return Response(status_code=204)


@router.get("/me", response_model=UsuarioOut, summary="Datos de la sesión actual")
def me(usuario: Usuario = Depends(usuario_actual)):
    return usuario
