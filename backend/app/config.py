"""Configuración de la plataforma. Todo se lee de variables de entorno (12-factor)."""
from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict

SECRET_POR_DEFECTO = "cambia-esta-clave-en-produccion"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    entorno: str = "desarrollo"
    database_url: str = "postgresql+psycopg2://calles:calles@localhost:5432/calles_seguras"
    secret_key: str = SECRET_POR_DEFECTO
    jwt_algoritmo: str = "HS256"
    token_horas: int = 8
    # HU-01.2 CA4: minutos de inactividad antes de pedir sesión de nuevo
    inactividad_minutos: int = 30
    cors_origins: str = "http://localhost:5173,http://localhost:8080"
    zona_horaria: str = "America/Ciudad_Juarez"

    # RN-01: caja geográfica aproximada del municipio de Juárez (ajustable)
    lat_min: float = 31.45
    lat_max: float = 31.78
    lng_min: float = -106.70
    lng_max: float = -106.15

    # Valores sugeridos por el cliente (documentados en el README)
    reportes_por_hora: int = 10
    radio_duplicado_bache_m: int = 30
    radio_duplicado_enc_m: int = 50
    vigencia_enc_horas: int = 6
    desmentidos_para_historico: int = 3
    radio_zona_km: float = 1.0
    tam_pagina_consulta: int = 20
    tam_pagina_mis_reportes: int = 10
    umbral_lluvia: int = 30

    # Servicios externos (API pública, sin llave)
    nominatim_url: str = "https://nominatim.openstreetmap.org"
    nominatim_user_agent: str = "CallesSegurasJuarez/1.0 (proyecto academico ITCJ)"
    open_meteo_url: str = "https://api.open-meteo.com/v1/forecast"
    clima_lat: float = 31.69
    clima_lng: float = -106.42
    clima_cache_minutos: int = 60

    @property
    def cors_lista(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
