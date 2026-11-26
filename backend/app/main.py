"""Calles Seguras Juárez: API REST (FastAPI)."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import SECRET_POR_DEFECTO, get_settings
from app.errors import instalar_manejadores
from app.routers import admin, auth, publico, reportes


@asynccontextmanager
async def lifespan(_: FastAPI):
    s = get_settings()
    if s.entorno == "produccion" and s.secret_key == SECRET_POR_DEFECTO:
        raise RuntimeError("Define SECRET_KEY en las variables de entorno antes de usar producción.")
    yield


app = FastAPI(
    title="Calles Seguras Juárez · API",
    version="1.0.0",
    description=(
        "API de la plataforma ciudadana de reportes de baches y encharcamientos de Ciudad Juárez. "
        "Autenticación con JWT (`Authorization: Bearer <token>`), roles verificados en el servidor."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_lista,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT", "DELETE"],
    allow_headers=["Authorization", "Content-Type"],
)
instalar_manejadores(app)

for modulo in (auth, publico, reportes, admin):
    app.include_router(modulo.router)
