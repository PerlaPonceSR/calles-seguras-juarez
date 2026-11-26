FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PYTHONPATH=/app
WORKDIR /app

COPY backend/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/app ./app
COPY . .

RUN useradd --create-home appuser && chown -R appuser /app
USER appuser

EXPOSE 8000

# Aplica las migraciones si existe db/alembic.ini y levanta la API en el puerto de Render
CMD ["sh", "-c", "if [ -f db/alembic.ini ]; then alembic -c db/alembic.ini upgrade head; fi && uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000}"]