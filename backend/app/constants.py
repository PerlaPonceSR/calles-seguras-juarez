"""Constantes de negocio: roles, estados y ciclo de vida (RN-05, RN-06)."""

ROLES = ("ciudadano", "moderador", "coordinador", "enlace")

CAT_BACHE = "bache"
CAT_ENC = "encharcamiento"
PREFIJO = {CAT_BACHE: "BCH", CAT_ENC: "ENC"}

ESTADOS_BACHE = ("Recibido", "Validado", "Programado", "En reparación", "Reparado", "Rechazado")
ESTADOS_ENC = ("Activo", "Histórico", "Rechazado")
BACHE_ABIERTOS = ("Recibido", "Validado", "Programado", "En reparación")

# estado actual -> {estado nuevo: roles que pueden hacer el cambio}
TRANSICIONES_BACHE: dict[str, dict[str, set[str]]] = {
    "Recibido": {"Validado": {"moderador"}, "Rechazado": {"moderador"}},
    "Validado": {
        "Programado": {"moderador", "coordinador"},
        "En reparación": {"moderador", "coordinador"},
    },
    "Programado": {"En reparación": {"moderador", "coordinador", "enlace"}},
    "En reparación": {"Reparado": {"moderador", "coordinador", "enlace"}},
}
# RN-06: un moderador puede rechazar un encharcamiento en cualquier momento
TRANSICIONES_ENC: dict[str, dict[str, set[str]]] = {
    "Activo": {"Rechazado": {"moderador"}},
    "Histórico": {"Rechazado": {"moderador"}},
}

TIPOS_TAMANO = ("chico", "mediano", "grande")
TIPOS_PROFUNDIDAD = ("superficial", "moderada", "profunda")
TIPOS_CARRIL = ("derecho", "izquierdo", "central", "acotamiento")
NIVELES_AGUA = ("a_un_lado", "cubre_carril", "media_llanta", "intransitable")
SEVERIDADES = ("Baja", "Media", "Alta")
