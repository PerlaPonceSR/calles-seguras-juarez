"""Modelos SQLAlchemy. Solo tipos portables (PostgreSQL en producción, SQLite en pruebas)."""
from datetime import date, datetime, timezone

from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Table,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.types import TypeDecorator

from app.database import Base


class UTCDateTime(TypeDecorator):
    """Guarda y devuelve siempre datetimes con zona (UTC), también en SQLite."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)

    def process_result_value(self, value, dialect):
        if value is None:
            return None
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


def _ahora() -> datetime:
    return datetime.now(timezone.utc)


usuario_colonia = Table(
    "usuario_colonia",
    Base.metadata,
    Column("usuario_id", ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True),
    Column("colonia_id", ForeignKey("colonias.id", ondelete="CASCADE"), primary_key=True),
)


class Usuario(Base):
    __tablename__ = "usuarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(120))
    correo: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    rol: Mapped[str] = mapped_column(String(20), default="ciudadano")
    activo: Mapped[bool] = mapped_column(Boolean, default=True)
    creado_en: Mapped[datetime] = mapped_column(UTCDateTime(timezone=True), default=_ahora)
    ultima_actividad: Mapped[datetime | None] = mapped_column(UTCDateTime(timezone=True), nullable=True)
    token_version: Mapped[int] = mapped_column(Integer, default=0)

    colonias_interes: Mapped[list["Colonia"]] = relationship(secondary=usuario_colonia)


class Sector(Base):
    __tablename__ = "sectores"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), unique=True)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)

    colonias: Mapped[list["Colonia"]] = relationship(back_populates="sector")


class Colonia(Base):
    __tablename__ = "colonias"
    __table_args__ = (UniqueConstraint("nombre", "sector_id", name="uq_colonia_nombre_sector"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(150), index=True)
    sector_id: Mapped[int] = mapped_column(ForeignKey("sectores.id"))
    activo: Mapped[bool] = mapped_column(Boolean, default=True)

    sector: Mapped[Sector] = relationship(back_populates="colonias")


class TipoDano(Base):
    __tablename__ = "tipos_dano"

    id: Mapped[int] = mapped_column(primary_key=True)
    clave: Mapped[str] = mapped_column(String(30), unique=True)
    nombre: Mapped[str] = mapped_column(String(80))
    activo: Mapped[bool] = mapped_column(Boolean, default=True)


class MotivoRechazo(Base):
    __tablename__ = "motivos_rechazo"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(150), unique=True)
    requiere_explicacion: Mapped[bool] = mapped_column(Boolean, default=False)
    activo: Mapped[bool] = mapped_column(Boolean, default=True)


class Cuadrilla(Base):
    __tablename__ = "cuadrillas"

    id: Mapped[int] = mapped_column(primary_key=True)
    nombre: Mapped[str] = mapped_column(String(100), unique=True)
    activa: Mapped[bool] = mapped_column(Boolean, default=True)
    enlace_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"), nullable=True)

    enlace: Mapped[Usuario | None] = relationship()


class FolioContador(Base):
    """Consecutivo por prefijo y año; el folio nunca se reutiliza (RN-03)."""

    __tablename__ = "folio_contadores"

    prefijo: Mapped[str] = mapped_column(String(3), primary_key=True)
    anio: Mapped[int] = mapped_column(Integer, primary_key=True)
    ultimo: Mapped[int] = mapped_column(Integer, default=0)


class Reporte(Base):
    __tablename__ = "reportes"
    __table_args__ = (
        Index("ix_reportes_categoria_estado", "categoria", "estado"),
        Index("ix_reportes_lat_lng", "lat", "lng"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    folio: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    categoria: Mapped[str] = mapped_column(String(20))  # bache | encharcamiento
    tipo_dano_id: Mapped[int | None] = mapped_column(ForeignKey("tipos_dano.id"), nullable=True)
    estado: Mapped[str] = mapped_column(String(20))
    autor_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"))

    lat: Mapped[float] = mapped_column(Float)
    lng: Mapped[float] = mapped_column(Float)
    calle: Mapped[str] = mapped_column(String(200))
    colonia_id: Mapped[int | None] = mapped_column(ForeignKey("colonias.id"), nullable=True)
    colonia_texto: Mapped[str | None] = mapped_column(String(150), nullable=True)
    descripcion: Mapped[str | None] = mapped_column(Text, nullable=True)

    # Datos del bache
    severidad: Mapped[str | None] = mapped_column(String(10), nullable=True)
    tamano: Mapped[str | None] = mapped_column(String(15), nullable=True)
    profundidad: Mapped[str | None] = mapped_column(String(15), nullable=True)
    carril: Mapped[str | None] = mapped_column(String(15), nullable=True)
    senalizado: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    # Datos del encharcamiento
    nivel_agua: Mapped[str | None] = mapped_column(String(20), nullable=True)
    riesgo_personas: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    vigente_hasta: Mapped[datetime | None] = mapped_column(UTCDateTime(timezone=True), nullable=True)

    confirmaciones: Mapped[int] = mapped_column(Integer, default=0)
    desmentidos: Mapped[int] = mapped_column(Integer, default=0)
    ultima_actividad: Mapped[datetime | None] = mapped_column(UTCDateTime(timezone=True), nullable=True)

    motivo_rechazo_id: Mapped[int | None] = mapped_column(ForeignKey("motivos_rechazo.id"), nullable=True)
    explicacion_rechazo: Mapped[str | None] = mapped_column(Text, nullable=True)
    fecha_reparacion: Mapped[date | None] = mapped_column(Date, nullable=True)
    cuadrilla_id: Mapped[int | None] = mapped_column(ForeignKey("cuadrillas.id"), nullable=True)
    fecha_programada: Mapped[date | None] = mapped_column(Date, nullable=True)

    # RN-10: la asigna el servidor y nadie la modifica
    creado_en: Mapped[datetime] = mapped_column(UTCDateTime(timezone=True), default=_ahora, index=True)
    actualizado_en: Mapped[datetime] = mapped_column(UTCDateTime(timezone=True), default=_ahora)

    tipo_dano: Mapped[TipoDano | None] = relationship()
    colonia: Mapped[Colonia | None] = relationship()
    motivo_rechazo: Mapped[MotivoRechazo | None] = relationship()
    cuadrilla: Mapped[Cuadrilla | None] = relationship()
    historial: Mapped[list["HistorialEstado"]] = relationship(
        back_populates="reporte", order_by="HistorialEstado.id.desc()"
    )


class Confirmacion(Base):
    __tablename__ = "confirmaciones"
    __table_args__ = (UniqueConstraint("reporte_id", "usuario_id", name="uq_confirmacion_usuario"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    reporte_id: Mapped[int] = mapped_column(ForeignKey("reportes.id", ondelete="CASCADE"), index=True)
    usuario_id: Mapped[int] = mapped_column(ForeignKey("usuarios.id"))
    tipo: Mapped[str] = mapped_column(String(12))  # sigue | desmentido
    creado_en: Mapped[datetime] = mapped_column(UTCDateTime(timezone=True), default=_ahora)


class HistorialEstado(Base):
    """Bitácora permanente: solo se inserta (RN-07, HU-05.2 CA4)."""

    __tablename__ = "historial_estados"

    id: Mapped[int] = mapped_column(primary_key=True)
    reporte_id: Mapped[int] = mapped_column(ForeignKey("reportes.id"), index=True)
    usuario_id: Mapped[int | None] = mapped_column(ForeignKey("usuarios.id"), nullable=True)
    estado_anterior: Mapped[str | None] = mapped_column(String(20), nullable=True)
    estado_nuevo: Mapped[str] = mapped_column(String(20))
    comentario: Mapped[str | None] = mapped_column(Text, nullable=True)
    creado_en: Mapped[datetime] = mapped_column(UTCDateTime(timezone=True), default=_ahora)

    reporte: Mapped[Reporte] = relationship(back_populates="historial")
    usuario: Mapped[Usuario | None] = relationship()
