import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import MotivoRechazo, Sector, TipoDano, Usuario
from app.security import hash_password

PASSWORD = "Clave1234"

BACHE = {
    "tipo_dano": "bache",
    "lat": 31.69,
    "lng": -106.42,
    "calle": "Av. Tecnológico 1000",
    "tamano": "mediano",
    "profundidad": "moderada",
    "carril": "derecho",
    "descripcion": "Hueco frente a la gasolinera",
}
ENCHARCAMIENTO = {
    "lat": 31.70,
    "lng": -106.40,
    "calle": "Blvd. Zaragoza",
    "nivel_agua": "cubre_carril",
}


@pytest.fixture()
def engine():
    eng = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(eng)
    with sessionmaker(bind=eng, expire_on_commit=False)() as sembrar:
        sembrar.add_all(
            [
                TipoDano(clave="bache", nombre="Bache"),
                TipoDano(clave="hundimiento", nombre="Hundimiento"),
                TipoDano(clave="grieta", nombre="Grieta"),
                TipoDano(clave="alcantarilla", nombre="Alcantarilla sin tapa"),
                MotivoRechazo(nombre="Duplicado", requiere_explicacion=False),
                MotivoRechazo(nombre="Otro (con explicación)", requiere_explicacion=True),
                Sector(nombre="Centro"),
            ]
        )
        sembrar.commit()
    yield eng
    eng.dispose()


@pytest.fixture()
def db(engine):
    """Sesión para preparar o inspeccionar datos desde las pruebas."""
    with sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)() as sesion:
        yield sesion


@pytest.fixture()
def client(engine):
    fabrica = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

    def _get_db():  # una sesión nueva por petición, igual que en producción
        with fabrica() as s:
            yield s

    app.dependency_overrides[get_db] = _get_db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def crear_usuario(db, correo: str, rol: str = "ciudadano", activo: bool = True) -> Usuario:
    u = Usuario(nombre=correo.split("@")[0], correo=correo, password_hash=hash_password(PASSWORD), rol=rol, activo=activo)
    db.add(u)
    db.commit()
    return u


def sesion(client, correo: str) -> dict:
    r = client.post("/api/auth/login", json={"correo": correo, "password": PASSWORD})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


@pytest.fixture()
def ciudadano(db, client):
    crear_usuario(db, "ciudadano@prueba.mx")
    return sesion(client, "ciudadano@prueba.mx")


@pytest.fixture()
def ciudadano2(db, client):
    crear_usuario(db, "otro@prueba.mx")
    return sesion(client, "otro@prueba.mx")


@pytest.fixture()
def moderador(db, client):
    crear_usuario(db, "moderador@prueba.mx", "moderador")
    return sesion(client, "moderador@prueba.mx")


@pytest.fixture()
def coordinador(db, client):
    crear_usuario(db, "coordinador@prueba.mx", "coordinador")
    return sesion(client, "coordinador@prueba.mx")
