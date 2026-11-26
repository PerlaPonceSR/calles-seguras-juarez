# Calles Seguras Juárez

Plataforma ciudadana para **reportar y consultar baches y encharcamientos** en Ciudad Juárez.
Proyecto final de Programación Web (AEB-1055).

| Capa | Tecnología |
|---|---|
| Frontend | React 18 + TypeScript + Vite + Tailwind CSS + React Router |
| Backend | Python 3.12 + FastAPI + SQLAlchemy 2 + Alembic |
| Base de datos | **PostgreSQL 16** (nace **vacía**, sin cuentas ni reportes) |
| Servicios externos | Nominatim/OpenStreetMap (direcciones) y Open-Meteo (aviso de lluvia), ambos sin llave |
| Contenedores | Docker Compose |

> **Estado de la verificación:** el código se escribió sin poder ejecutarlo en el entorno de generación (sin red ni PostgreSQL).
> Se comprobó la sintaxis de Python y TypeScript, pero **la primera corrida puede mostrar errores pequeños**: si pasa,
> copia el mensaje de `docker compose logs backend` (o de la consola del navegador) y se corrige rápido.

## 1. Arranque (3 pasos)

Requisitos: Docker Desktop (o Docker + Compose v2).

```bash
docker compose up --build        # 1) construye y levanta base de datos, API y sitio
```

- Sitio: <http://localhost:8080>
- Documentación interactiva de la API (Swagger): <http://localhost:8000/docs>
- PostgreSQL expuesto en `localhost:5432` (usuario `calles`, contraseña `calles_dev`, base `calles_seguras`)

Funciona sin configurar nada. Para cambiar contraseñas o la clave del token, copia `.env.example` a `.env`.

## 2. Crear las cuentas (la base de datos está vacía)

Como el registro público crea solo ciudadanos, la **primera cuenta de coordinador** se crea desde la terminal:

```bash
docker compose exec backend python -m app.cli crear-usuario \
    --nombre "Ana Coordinadora" --correo coordinador@ejemplo.com --rol coordinador
```

Te pide la contraseña (mínimo 8 caracteres, con letras y números). También puedes añadir `--password`.
Las demás cuentas puedes crearlas igual con el CLI (`--rol moderador`, `--rol ciudadano`, `--rol enlace`) **o desde la pantalla**:

1. Entra a <http://localhost:8080/acceso> con el coordinador → **Usuarios** → «Crear cuenta con rol» (moderador, enlace…).
2. Una cuenta ciudadana se crea sola desde **Crear cuenta** (con aviso de privacidad y todas las validaciones).

## 3. Recorrido sugerido para la demo

1. **Coordinador → Colonias**: crea un sector (p. ej. «Centro») y algunas colonias.
2. **Coordinador → Cuadrillas** (opcional): crea una cuadrilla para poder «Programar» baches.
3. **Ciudadano → Reportar bache / encharcamiento**: busca una dirección o usa coordenadas dentro de Juárez
   (ejemplo: latitud `31.6904`, longitud `-106.4245`). Reporta algunos, y prueba el aviso de duplicado repitiendo el punto.
4. **Visitante o ciudadano → ¿Cómo está mi zona? / Consultar reportes**: filtros, paginación y detalle con historia.
5. **Moderador → Bandeja**: valida o rechaza (el rechazo pide motivo; «Otro» exige explicación de 30+ caracteres).
6. **Moderador/Coordinador → Gestionar estado** (desde el detalle): Programado → En reparación → Reparado.
7. **Coordinador → Tablero**: indicadores, gráfica semanal y exportación CSV.
8. **Verifica en la base de datos** que todo quedó guardado:

```bash
docker compose exec db psql -U calles -d calles_seguras \
  -c "select folio, estado, calle, creado_en from reportes order by id;"
docker compose exec db psql -U calles -d calles_seguras -c "select * from historial_estados;"
```

(O conéctate con DBeaver / pgAdmin a `localhost:5432`.)

## 4. ¿Qué incluye la base de datos inicial?

La migración `0001` crea el esquema y solo **catálogos mínimos** que los formularios necesitan:
tipos de daño (bache, hundimiento, grieta, alcantarilla) y motivos de rechazo.
**No** hay usuarios, sectores, colonias ni reportes: los ingresas tú.

## 5. Funcionalidad implementada

| Historia | Descripción |
|---|---|
| HU-01.1 | Crear cuenta: nombre, correo único, contraseña ≥ 8 con letras y números, aviso de privacidad obligatorio |
| HU-01.2 | Inicio/cierre de sesión (JWT), mensaje de error genérico, cuenta suspendida bloqueada, expiración por 30 min de inactividad, cierre invalida el token |
| HU-01.3 | Roles Ciudadano / Moderador / Coordinador / Enlace, permisos verificados **en el servidor** (403) y en la interfaz |
| HU-02.1–02.3, 02.5 | Reportar bache (ubicación por dirección o GPS, datos según tipo de daño, severidad automática, duplicados a 30 m, confirmar «sigue ahí»), mis reportes con edición/borrado mientras esté «Recibido» |
| HU-03.1–03.3 | Reportar encharcamiento (publicación inmediata, vigencia de 6 h, confirmar / «ya no hay agua», 3 desmentidos → Histórico) |
| HU-04.1–04.4 | Consulta con filtros combinables y paginación, «¿Cómo está mi zona?» (1 km, intransitables primero), detalle con historia; sin datos personales |
| HU-05.1, 05.2, 05.4, 05.5 | Bandeja de moderación, ciclo de vida con roles (RN-05/06), bitácora inmutable, cuadrillas y vista del enlace |
| HU-06.1, 06.2 | Catálogo de colonias/sectores y gestión de usuarios y roles (siempre queda un coordinador activo) |
| HU-07.1, 07.3 | Tablero de indicadores y exportación CSV (sin datos personales) |
| HU-08.1, 08.3 | Aviso de lluvia (Open-Meteo, se actualiza cada hora; si falla, «Pronóstico no disponible») y actualización automática de la consulta cada 30 s |

**No implementado** (historias deseables): fotos (HU-02.4), mapa interactivo (HU-04.5), fusión de duplicados (HU-05.3),
colonias de interés (HU-01.4), puntos recurrentes (HU-03.4), resumen por colonia (HU-07.2), catálogos configurables (HU-06.3),
notificaciones (HU-08.2), exportación XML y PWA. El modelo ya soporta varias (p. ej. la tabla `usuario_colonia`).

## 6. Reglas de negocio y decisiones

- **RN-01** territorio: caja geográfica configurable (`LAT_MIN/LAT_MAX/LNG_MIN/LNG_MAX`) **aproximada**; ajústala o cámbiala por un polígono si lo necesitas.
- **RN-03** folios `BCH-AAAA-NNNNNN` / `ENC-AAAA-NNNNNN` por contador bloqueado; nunca se reutilizan.
- **RN-05/06** ciclo de vida en `backend/app/constants.py`. Validar/rechazar un bache «Recibido» lo hace el **moderador** (tal cual la tabla del cliente).
- **RN-07** la bitácora (`historial_estados`) solo recibe inserciones; un trigger de PostgreSQL rechaza `UPDATE`/`DELETE`.
- **RN-08** máximo 10 reportes por hora por persona (429).
- **RN-10** el folio y la fecha de creación no se pueden modificar (también protegidos por trigger).
- Severidad del bache: automática (grande o profundo → Alta; mediano o moderado → Media; si no, Baja); alcantarilla sin tapa → Alta.
- Una persona responde **una sola vez** por reporte (confirmación o «ya no hay agua») y no puede confirmar el suyo.
- Cualquier cuenta autenticada (menos «Enlace») puede reportar, para facilitar la demo.

## 7. Desarrollo sin Docker

```bash
# Base de datos: crea una base «calles_seguras» en tu PostgreSQL y exporta DATABASE_URL
export DATABASE_URL=postgresql+psycopg2://calles:calles_dev@localhost:5432/calles_seguras

# Backend
cd backend && python -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
PYTHONPATH=. alembic -c ../db/alembic.ini upgrade head
uvicorn app.main:app --reload            # http://localhost:8000/docs

# Frontend (otra terminal)
cd frontend && npm install && npm run dev   # http://localhost:5173 (reenvía /api al puerto 8000)
```

## 8. Pruebas y calidad

```bash
cd backend && pytest -q          # 33 pruebas (usan SQLite en memoria, no necesitan PostgreSQL)
cd backend && ruff check app tests
cd frontend && npm run typecheck && npm run build
```

La integración continua (`.github/workflows/ci.yml`) ejecuta lint, pruebas, tipos y build en cada `push`.

## 9. Estructura

```
backend/     API FastAPI (routers/, services/, models.py, schemas.py, tests/)
frontend/    Aplicación React + TypeScript
db/          Alembic (migraciones y triggers)
infra/       Guía de despliegue (DEPLOY.md)
docs/        Arquitectura y diagramas
AI_USAGE.md  Registro del uso de herramientas de IA (complétalo)
```

## 10. Seguridad

Contraseñas con bcrypt; JWT firmado con `SECRET_KEY`; consultas parametrizadas (SQLAlchemy); validación en cliente **y** servidor;
React escapa el texto por defecto; respuestas públicas sin datos personales; los roles se leen de la base en cada petición
(un cambio de rol o una suspensión aplica en la siguiente acción). Cambia `SECRET_KEY` y las contraseñas antes de publicar en internet.
