"""Esquema inicial: usuarios, catálogos, reportes, confirmaciones y bitácora.

Revision ID: 0001
Revises:
"""
import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _ts(nombre: str, nulo: bool = False, defecto: bool = False) -> sa.Column:
    return sa.Column(
        nombre,
        sa.DateTime(timezone=True),
        nullable=nulo,
        server_default=sa.text("now()") if defecto else None,
    )


def upgrade() -> None:
    op.create_table(
        "usuarios",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("nombre", sa.String(120), nullable=False),
        sa.Column("correo", sa.String(255), nullable=False),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column("rol", sa.String(20), nullable=False, server_default="ciudadano"),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.true()),
        _ts("creado_en", defecto=True),
        _ts("ultima_actividad", nulo=True),
        sa.Column("token_version", sa.Integer, nullable=False, server_default="0"),
        sa.CheckConstraint("rol IN ('ciudadano','moderador','coordinador','enlace')", name="ck_usuarios_rol"),
    )
    op.create_index("ix_usuarios_correo", "usuarios", ["correo"], unique=True)

    op.create_table(
        "sectores",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("nombre", sa.String(100), nullable=False, unique=True),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.true()),
    )
    op.create_table(
        "colonias",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("nombre", sa.String(150), nullable=False),
        sa.Column("sector_id", sa.Integer, sa.ForeignKey("sectores.id"), nullable=False),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.UniqueConstraint("nombre", "sector_id", name="uq_colonia_nombre_sector"),
    )
    op.create_index("ix_colonias_nombre", "colonias", ["nombre"])
    op.create_table(
        "usuario_colonia",
        sa.Column("usuario_id", sa.Integer, sa.ForeignKey("usuarios.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("colonia_id", sa.Integer, sa.ForeignKey("colonias.id", ondelete="CASCADE"), primary_key=True),
    )
    op.create_table(
        "tipos_dano",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("clave", sa.String(30), nullable=False, unique=True),
        sa.Column("nombre", sa.String(80), nullable=False),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.true()),
    )
    op.create_table(
        "motivos_rechazo",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("nombre", sa.String(150), nullable=False, unique=True),
        sa.Column("requiere_explicacion", sa.Boolean, nullable=False, server_default=sa.false()),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.true()),
    )
    op.create_table(
        "cuadrillas",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("nombre", sa.String(100), nullable=False, unique=True),
        sa.Column("activa", sa.Boolean, nullable=False, server_default=sa.true()),
        sa.Column("enlace_id", sa.Integer, sa.ForeignKey("usuarios.id"), nullable=True),
    )
    op.create_table(
        "folio_contadores",
        sa.Column("prefijo", sa.String(3), primary_key=True),
        sa.Column("anio", sa.Integer, primary_key=True),
        sa.Column("ultimo", sa.Integer, nullable=False, server_default="0"),
    )
    op.create_table(
        "reportes",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("folio", sa.String(20), nullable=False),
        sa.Column("categoria", sa.String(20), nullable=False),
        sa.Column("tipo_dano_id", sa.Integer, sa.ForeignKey("tipos_dano.id"), nullable=True),
        sa.Column("estado", sa.String(20), nullable=False),
        sa.Column("autor_id", sa.Integer, sa.ForeignKey("usuarios.id"), nullable=False),
        sa.Column("lat", sa.Float, nullable=False),
        sa.Column("lng", sa.Float, nullable=False),
        sa.Column("calle", sa.String(200), nullable=False),
        sa.Column("colonia_id", sa.Integer, sa.ForeignKey("colonias.id"), nullable=True),
        sa.Column("colonia_texto", sa.String(150), nullable=True),
        sa.Column("descripcion", sa.Text, nullable=True),
        sa.Column("severidad", sa.String(10), nullable=True),
        sa.Column("tamano", sa.String(15), nullable=True),
        sa.Column("profundidad", sa.String(15), nullable=True),
        sa.Column("carril", sa.String(15), nullable=True),
        sa.Column("senalizado", sa.Boolean, nullable=True),
        sa.Column("nivel_agua", sa.String(20), nullable=True),
        sa.Column("riesgo_personas", sa.Boolean, nullable=True),
        _ts("vigente_hasta", nulo=True),
        sa.Column("confirmaciones", sa.Integer, nullable=False, server_default="0"),
        sa.Column("desmentidos", sa.Integer, nullable=False, server_default="0"),
        _ts("ultima_actividad", nulo=True),
        sa.Column("motivo_rechazo_id", sa.Integer, sa.ForeignKey("motivos_rechazo.id"), nullable=True),
        sa.Column("explicacion_rechazo", sa.Text, nullable=True),
        sa.Column("fecha_reparacion", sa.Date, nullable=True),
        sa.Column("cuadrilla_id", sa.Integer, sa.ForeignKey("cuadrillas.id"), nullable=True),
        sa.Column("fecha_programada", sa.Date, nullable=True),
        _ts("creado_en", defecto=True),
        _ts("actualizado_en", defecto=True),
        sa.CheckConstraint("categoria IN ('bache','encharcamiento')", name="ck_reportes_categoria"),
        sa.CheckConstraint("char_length(descripcion) <= 500", name="ck_reportes_descripcion_500"),
    )
    op.create_index("ix_reportes_folio", "reportes", ["folio"], unique=True)
    op.create_index("ix_reportes_creado_en", "reportes", ["creado_en"])
    op.create_index("ix_reportes_categoria_estado", "reportes", ["categoria", "estado"])
    op.create_index("ix_reportes_lat_lng", "reportes", ["lat", "lng"])

    op.create_table(
        "confirmaciones",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("reporte_id", sa.Integer, sa.ForeignKey("reportes.id", ondelete="CASCADE"), nullable=False),
        sa.Column("usuario_id", sa.Integer, sa.ForeignKey("usuarios.id"), nullable=False),
        sa.Column("tipo", sa.String(12), nullable=False),
        _ts("creado_en", defecto=True),
        sa.UniqueConstraint("reporte_id", "usuario_id", name="uq_confirmacion_usuario"),
    )
    op.create_index("ix_confirmaciones_reporte_id", "confirmaciones", ["reporte_id"])

    op.create_table(
        "historial_estados",
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("reporte_id", sa.Integer, sa.ForeignKey("reportes.id"), nullable=False),
        sa.Column("usuario_id", sa.Integer, sa.ForeignKey("usuarios.id"), nullable=True),
        sa.Column("estado_anterior", sa.String(20), nullable=True),
        sa.Column("estado_nuevo", sa.String(20), nullable=False),
        sa.Column("comentario", sa.Text, nullable=True),
        _ts("creado_en", defecto=True),
    )
    op.create_index("ix_historial_estados_reporte_id", "historial_estados", ["reporte_id"])

    # RN-07 / HU-05.2 CA4: la bitácora es permanente, ni siquiera por SQL directo se modifica
    op.execute(
        """
        CREATE FUNCTION historial_inmutable() RETURNS trigger AS $$
        BEGIN
            RAISE EXCEPTION 'La bitácora de estados es permanente: no se puede modificar ni borrar.';
        END;
        $$ LANGUAGE plpgsql;
        """
    )
    op.execute(
        "CREATE TRIGGER trg_historial_inmutable BEFORE UPDATE OR DELETE ON historial_estados "
        "FOR EACH ROW EXECUTE FUNCTION historial_inmutable();"
    )
    # RN-03 / RN-10: ni el folio ni la fecha original del reporte se pueden editar
    op.execute(
        """
        CREATE FUNCTION reporte_campos_fijos() RETURNS trigger AS $$
        BEGIN
            IF NEW.creado_en IS DISTINCT FROM OLD.creado_en OR NEW.folio IS DISTINCT FROM OLD.folio THEN
                RAISE EXCEPTION 'El folio y la fecha original del reporte no se pueden modificar.';
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )
    op.execute(
        "CREATE TRIGGER trg_reporte_campos_fijos BEFORE UPDATE ON reportes "
        "FOR EACH ROW EXECUTE FUNCTION reporte_campos_fijos();"
    )

    # Catálogos mínimos para que los formularios funcionen. Colonias, sectores, cuentas y reportes
    # NO se siembran: la base de datos nace vacía.
    op.execute(
        "INSERT INTO tipos_dano (clave, nombre) VALUES "
        "('bache','Bache'),('hundimiento','Hundimiento'),('grieta','Grieta'),"
        "('alcantarilla','Alcantarilla sin tapa')"
    )
    op.execute(
        "INSERT INTO motivos_rechazo (nombre, requiere_explicacion) VALUES "
        "('Duplicado', false),('Fuera del municipio', false),('No es vía pública', false),"
        "('Contenido inapropiado', false),('Otro (con explicación)', true)"
    )


def downgrade() -> None:
    op.execute("DROP TRIGGER IF EXISTS trg_reporte_campos_fijos ON reportes")
    op.execute("DROP TRIGGER IF EXISTS trg_historial_inmutable ON historial_estados")
    op.execute("DROP FUNCTION IF EXISTS reporte_campos_fijos()")
    op.execute("DROP FUNCTION IF EXISTS historial_inmutable()")
    for t in (
        "historial_estados", "confirmaciones", "reportes", "folio_contadores", "cuadrillas",
        "motivos_rechazo", "tipos_dano", "usuario_colonia", "colonias", "sectores", "usuarios",
    ):
        op.drop_table(t)
