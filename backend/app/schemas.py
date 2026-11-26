"""Esquemas Pydantic de entrada y salida. Los de salida nunca incluyen datos personales (RN-04)."""
import re
from datetime import date, datetime
from typing import Literal, Optional

from pydantic import BaseModel, ConfigDict, field_validator

CORREO_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
Rol = Literal["ciudadano", "moderador", "coordinador", "enlace"]


def _validar_password(v: str) -> str:
    if len(v) < 8:
        raise ValueError("La contraseña debe tener al menos 8 caracteres.")
    if len(v.encode("utf-8")) > 72:
        raise ValueError("La contraseña es demasiado larga (máximo 72 caracteres).")
    if not re.search(r"[A-Za-z]", v) or not re.search(r"\d", v):
        raise ValueError("La contraseña debe combinar letras y números.")
    return v


def _validar_correo(v: str) -> str:
    v = v.strip().lower()
    if not CORREO_RE.match(v) or len(v) > 255:
        raise ValueError("Escribe un correo válido, por ejemplo nombre@correo.com.")
    return v


def _validar_nombre(v: str) -> str:
    v = " ".join(v.split())
    if len(v) < 2:
        raise ValueError("Escribe tu nombre completo.")
    if len(v) > 120:
        raise ValueError("El nombre no puede pasar de 120 caracteres.")
    return v


# ---------- Autenticación ----------
class RegistroIn(BaseModel):
    nombre: str
    correo: str
    password: str
    acepta_privacidad: bool

    _n = field_validator("nombre")(_validar_nombre)
    _c = field_validator("correo")(_validar_correo)
    _p = field_validator("password")(_validar_password)

    @field_validator("acepta_privacidad")
    @classmethod
    def _acepta(cls, v: bool) -> bool:
        if not v:
            raise ValueError("Debes aceptar el aviso de privacidad para crear tu cuenta.")
        return v


class LoginIn(BaseModel):
    correo: str
    password: str


class UsuarioOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    nombre: str
    correo: str
    rol: str
    activo: bool
    creado_en: datetime


class SesionOut(BaseModel):
    token: str
    usuario: UsuarioOut


# ---------- Reportes ----------
class _UbicacionIn(BaseModel):
    lat: float
    lng: float
    calle: str
    colonia_id: Optional[int] = None
    colonia_texto: Optional[str] = None
    descripcion: Optional[str] = None
    forzar_nuevo: bool = False

    @field_validator("calle")
    @classmethod
    def _calle(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Indica la calle o una referencia del lugar.")
        if len(v) > 200:
            raise ValueError("La calle no puede pasar de 200 caracteres.")
        return v

    @field_validator("descripcion")
    @classmethod
    def _desc(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        v = v.strip()
        if len(v) > 500:
            raise ValueError("La descripción no puede pasar de 500 caracteres.")
        return v or None

    @field_validator("lat")
    @classmethod
    def _lat(cls, v: float) -> float:
        if not -90 <= v <= 90:
            raise ValueError("Latitud no válida.")
        return v

    @field_validator("lng")
    @classmethod
    def _lng(cls, v: float) -> float:
        if not -180 <= v <= 180:
            raise ValueError("Longitud no válida.")
        return v


class BacheIn(_UbicacionIn):
    tipo_dano: Literal["bache", "hundimiento", "grieta", "alcantarilla"]
    tamano: Optional[Literal["chico", "mediano", "grande"]] = None
    profundidad: Optional[Literal["superficial", "moderada", "profunda"]] = None
    carril: Optional[Literal["derecho", "izquierdo", "central", "acotamiento"]] = None
    senalizado: Optional[bool] = None


class EncharcamientoIn(_UbicacionIn):
    nivel_agua: Literal["a_un_lado", "cubre_carril", "media_llanta", "intransitable"]
    riesgo_personas: Optional[bool] = None


class ReporteEdit(BaseModel):
    calle: Optional[str] = None
    descripcion: Optional[str] = None
    tamano: Optional[Literal["chico", "mediano", "grande"]] = None
    profundidad: Optional[Literal["superficial", "moderada", "profunda"]] = None
    carril: Optional[Literal["derecho", "izquierdo", "central", "acotamiento"]] = None
    senalizado: Optional[bool] = None
    nivel_agua: Optional[Literal["a_un_lado", "cubre_carril", "media_llanta", "intransitable"]] = None
    riesgo_personas: Optional[bool] = None

    @field_validator("descripcion")
    @classmethod
    def _desc(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and len(v.strip()) > 500:
            raise ValueError("La descripción no puede pasar de 500 caracteres.")
        return v

    @field_validator("calle")
    @classmethod
    def _calle(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = " ".join(v.split())
        if not v:
            raise ValueError("Indica la calle o una referencia del lugar.")
        if len(v) > 200:
            raise ValueError("La calle no puede pasar de 200 caracteres.")
        return v


class ConfirmarIn(BaseModel):
    tipo: Literal["sigue", "desmentido"] = "sigue"


class EstadoIn(BaseModel):
    estado_nuevo: str
    comentario: Optional[str] = None
    motivo_rechazo_id: Optional[int] = None
    explicacion: Optional[str] = None
    fecha_reparacion: Optional[date] = None
    cuadrilla_id: Optional[int] = None
    fecha_programada: Optional[date] = None

    @field_validator("comentario")
    @classmethod
    def _com(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return None
        v = v.strip()
        if len(v) > 500:
            raise ValueError("El comentario no puede pasar de 500 caracteres.")
        return v or None


class HistorialOut(BaseModel):
    estado_anterior: Optional[str]
    estado_nuevo: str
    comentario: Optional[str]
    creado_en: datetime


class ReporteOut(BaseModel):
    folio: str
    categoria: str
    tipo_dano: Optional[str] = None
    tipo_dano_nombre: Optional[str] = None
    estado: str
    sin_validar: bool = False
    lat: float
    lng: float
    calle: str
    colonia_id: Optional[int] = None
    colonia: Optional[str] = None
    severidad: Optional[str] = None
    nivel_agua: Optional[str] = None
    tamano: Optional[str] = None
    profundidad: Optional[str] = None
    carril: Optional[str] = None
    senalizado: Optional[bool] = None
    riesgo_personas: Optional[bool] = None
    descripcion: Optional[str] = None
    confirmaciones: int = 0
    desmentidos: int = 0
    creado_en: datetime
    actualizado_en: datetime
    vigente_hasta: Optional[datetime] = None
    longevidad_dias: Optional[int] = None
    fecha_reparacion: Optional[date] = None
    ultima_actividad: Optional[datetime] = None
    distancia_m: Optional[float] = None
    # solo para el autor o personal autorizado
    motivo_rechazo: Optional[str] = None
    explicacion_rechazo: Optional[str] = None


class ReporteDetalle(ReporteOut):
    historial: list[HistorialOut] = []
    es_mio: bool = False
    ya_respondi: bool = False
    puede_confirmar: bool = False
    transiciones_permitidas: list[str] = []
    cuadrilla: Optional[str] = None
    fecha_programada: Optional[date] = None


class PaginaReportes(BaseModel):
    items: list[ReporteOut]
    total: int
    pagina: int
    tam: int


# ---------- Administración ----------
class SectorIn(BaseModel):
    nombre: str
    activo: bool = True

    @field_validator("nombre")
    @classmethod
    def _n(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v or len(v) > 100:
            raise ValueError("Escribe un nombre de hasta 100 caracteres.")
        return v


class ColoniaIn(BaseModel):
    nombre: str
    sector_id: int

    @field_validator("nombre")
    @classmethod
    def _n(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v or len(v) > 150:
            raise ValueError("Escribe un nombre de hasta 150 caracteres.")
        return v


class ColoniaUpdate(BaseModel):
    nombre: Optional[str] = None
    sector_id: Optional[int] = None
    activo: Optional[bool] = None


class UsuarioAdminIn(BaseModel):
    nombre: str
    correo: str
    password: str
    rol: Rol = "ciudadano"

    _n = field_validator("nombre")(_validar_nombre)
    _c = field_validator("correo")(_validar_correo)
    _p = field_validator("password")(_validar_password)


class UsuarioAdminUpdate(BaseModel):
    rol: Optional[Rol] = None
    activo: Optional[bool] = None


class CuadrillaIn(BaseModel):
    nombre: str
    enlace_id: Optional[int] = None

    @field_validator("nombre")
    @classmethod
    def _n(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v or len(v) > 100:
            raise ValueError("Escribe un nombre de hasta 100 caracteres.")
        return v
