# Despliegue en servicios gratuitos (guía)

La aplicación son tres piezas: PostgreSQL, API (FastAPI) y sitio estático (React).
Opciones con plan gratuito: **Neon / Supabase** (PostgreSQL), **Render / Railway** (API en Docker), **Vercel / Netlify** (frontend).

1. **Base de datos**: crea una instancia PostgreSQL y copia su cadena de conexión.
   Cámbiala al formato `postgresql+psycopg2://usuario:clave@host:5432/base`.
2. **API**: crea un servicio web a partir de `backend/Dockerfile` (contexto: la raíz del repositorio) con estas variables:
   `DATABASE_URL`, `SECRET_KEY` (aleatoria y larga), `ENTORNO=produccion`, `CORS_ORIGINS=https://tu-frontend`.
   El contenedor aplica las migraciones al arrancar (`alembic upgrade head`).
3. **Primer coordinador**: abre una terminal del servicio y ejecuta
   `python -m app.cli crear-usuario --nombre "..." --correo ... --rol coordinador`.
4. **Frontend**: en `frontend/` ejecuta `npm install && npm run build` con la variable
   `VITE_API_URL=https://tu-api.onrender.com/api` y publica la carpeta `dist/`
   (en Vercel/Netlify agrega una regla para que cualquier ruta devuelva `index.html`).
5. Verifica `https://tu-api/api/salud` y entra desde el frontend.

> Nota: los planes gratuitos suelen «dormir» el servicio tras un rato sin tráfico; la primera petición puede tardar.
