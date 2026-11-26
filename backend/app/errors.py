"""Errores de API con formato JSON consistente: {"detail": "...", "errores": {...}}."""
from fastapi import FastAPI, Request
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException


class ApiError(Exception):
    def __init__(self, status: int, detail: str, **extra):
        self.status = status
        self.detail = detail
        self.extra = extra


_TRADUCCIONES = {
    "missing": "Este campo es obligatorio.",
    "string_too_short": "El texto es demasiado corto.",
    "string_too_long": "El texto es demasiado largo.",
    "int_parsing": "Debe ser un número entero.",
    "float_parsing": "Debe ser un número.",
    "bool_parsing": "Debe ser verdadero o falso.",
    "date_from_datetime_parsing": "Fecha no válida.",
    "date_parsing": "Fecha no válida.",
    "literal_error": "Valor no permitido.",
    "greater_than_equal": "El valor es demasiado pequeño.",
    "less_than_equal": "El valor es demasiado grande.",
}


def _mensaje(err: dict) -> str:
    msg = str(err.get("msg", ""))
    if msg.startswith("Value error, "):
        return msg[len("Value error, "):]
    return _TRADUCCIONES.get(err.get("type", ""), msg or "Dato no válido.")


def instalar_manejadores(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(_: Request, exc: ApiError):
        return JSONResponse(
            status_code=exc.status, content=jsonable_encoder({"detail": exc.detail, **exc.extra})
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException):
        return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail}, headers=exc.headers)

    @app.exception_handler(RequestValidationError)
    async def _validacion(_: Request, exc: RequestValidationError):
        errores: dict[str, str] = {}
        for err in exc.errors():
            loc = [str(x) for x in err.get("loc", []) if x not in ("body", "query", "path")]
            campo = ".".join(loc) if loc else "general"
            errores.setdefault(campo, _mensaje(err))
        return JSONResponse(
            status_code=422, content={"detail": "Hay datos que corregir.", "errores": errores}
        )
