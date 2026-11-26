# Arquitectura

## Componentes

```mermaid
flowchart LR
    U[Navegador<br/>React + TypeScript] -->|HTTPS · JSON · JWT| N[Nginx<br/>sirve el sitio y reenvía /api]
    N --> A[API FastAPI<br/>routers → servicios → modelos]
    A -->|SQLAlchemy| D[(PostgreSQL)]
    A -.->|búsqueda de direcciones| G[Nominatim · OpenStreetMap]
    A -.->|probabilidad de lluvia| M[Open-Meteo]
```

El navegador **nunca** habla con la base de datos ni con los servicios externos: todo pasa por la API.

## Capas del backend

| Capa | Carpeta | Responsabilidad |
|---|---|---|
| Rutas (HTTP) | `backend/app/routers/` | Validan la petición, aplican permisos por rol y devuelven JSON. |
| Servicios (negocio) | `backend/app/services/` | Reglas RN-01…RN-10: duplicados, vigencia, ciclo de vida, folios, clima, geografía. |
| Modelos | `backend/app/models.py` | Tablas SQLAlchemy; fechas siempre en UTC. |
| Esquemas | `backend/app/schemas.py` | Contratos de entrada/salida (Pydantic). Los de salida nunca incluyen datos personales. |
| Seguridad | `security.py`, `deps.py` | bcrypt, JWT, expiración por inactividad, roles verificados en el servidor. |
| Migraciones | `db/migrations/` | Alembic; incluye triggers que protegen la bitácora y el folio. |

## Modelo de datos

```mermaid
erDiagram
    USUARIOS ||--o{ REPORTES : "crea"
    USUARIOS ||--o{ CONFIRMACIONES : "responde"
    USUARIOS }o--o{ COLONIAS : "interés (usuario_colonia)"
    SECTORES ||--o{ COLONIAS : "agrupa"
    COLONIAS ||--o{ REPORTES : "ubica"
    TIPOS_DANO ||--o{ REPORTES : "clasifica"
    MOTIVOS_RECHAZO ||--o{ REPORTES : "justifica"
    CUADRILLAS ||--o{ REPORTES : "repara"
    USUARIOS ||--o{ CUADRILLAS : "enlace"
    REPORTES ||--o{ CONFIRMACIONES : "recibe"
    REPORTES ||--o{ HISTORIAL_ESTADOS : "bitácora"
    FOLIO_CONTADORES {
        string prefijo PK
        int anio PK
        int ultimo
    }
```

## Decisiones

- **Un solo origen**: Nginx sirve el sitio y reenvía `/api` a FastAPI, así no se necesita configurar CORS en producción local.
- **Una tabla de reportes** con `categoria` (bache | encharcamiento): comparten ubicación, folio, historial y confirmaciones; cada categoría usa sus columnas propias.
- **Folios** con contador por prefijo y año bloqueado (`SELECT … FOR UPDATE`): únicos, consecutivos y nunca reutilizados.
- **Vigencia de encharcamientos** evaluada al consultar (sin tareas en segundo plano): al vencer se registra el cambio en la bitácora.
- **Bitácora inmutable**: además de no exponer ningún endpoint de edición, un trigger de PostgreSQL rechaza `UPDATE`/`DELETE`.
- **Hora de Juárez**: la base guarda UTC; el servidor y el cliente convierten a `America/Ciudad_Juarez`.
