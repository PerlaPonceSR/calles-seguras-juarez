from datetime import timedelta

from app.models import Reporte
from app.timeutil import ahora, hoy_local
from tests.conftest import BACHE, ENCHARCAMIENTO


def crear_bache(client, headers, **cambios):
    return client.post("/api/reportes/baches", headers=headers, json={**BACHE, **cambios})


def test_crear_bache_asigna_folio_fecha_y_estado(client, ciudadano):
    r = crear_bache(client, ciudadano)
    assert r.status_code == 201
    cuerpo = r.json()
    assert cuerpo["folio"].startswith("BCH-") and cuerpo["folio"].endswith("-000001")
    assert cuerpo["estado"] == "Recibido" and cuerpo["sin_validar"] is True
    assert cuerpo["creado_en"] and cuerpo["severidad"] == "Media"


def test_ubicacion_fuera_de_juarez_se_rechaza(client, ciudadano):
    r = crear_bache(client, ciudadano, lat=19.43, lng=-99.13)
    assert r.status_code == 422 and "ubicacion" in r.json()["errores"]


def test_campos_obligatorios_segun_el_tipo_se_validan_en_servidor(client, ciudadano):
    r = crear_bache(client, ciudadano, tamano=None)
    assert r.status_code == 422 and "tamano" in r.json()["errores"]
    r = crear_bache(client, ciudadano, descripcion="x" * 501)
    assert r.status_code == 422 and "descripcion" in r.json()["errores"]
    alc = crear_bache(client, ciudadano, tipo_dano="alcantarilla", tamano=None, profundidad=None, carril=None)
    assert alc.status_code == 422 and "senalizado" in alc.json()["errores"]
    ok = crear_bache(
        client, ciudadano, tipo_dano="alcantarilla", tamano=None, profundidad=None, carril=None, senalizado=False
    )
    assert ok.status_code == 201 and ok.json()["severidad"] == "Alta"


def test_duplicado_cercano_ofrece_confirmar_y_se_puede_forzar(client, ciudadano, ciudadano2):
    assert crear_bache(client, ciudadano).status_code == 201
    r = crear_bache(client, ciudadano2, lat=31.69005)  # a unos 5 m
    assert r.status_code == 409 and len(r.json()["duplicados"]) == 1
    forzado = crear_bache(client, ciudadano2, lat=31.69005, forzar_nuevo=True)
    assert forzado.status_code == 201 and forzado.json()["folio"].endswith("-000002")


def test_confirmacion_cuenta_una_sola_vez_y_el_autor_no_puede(client, ciudadano, ciudadano2):
    folio = crear_bache(client, ciudadano).json()["folio"]
    assert client.post(f"/api/reportes/{folio}/confirmaciones", headers=ciudadano, json={}).status_code == 403
    uno = client.post(f"/api/reportes/{folio}/confirmaciones", headers=ciudadano2, json={})
    assert uno.status_code == 200 and uno.json()["confirmaciones"] == 1
    dos = client.post(f"/api/reportes/{folio}/confirmaciones", headers=ciudadano2, json={})
    assert dos.status_code == 409
    assert client.get(f"/api/reportes/{folio}").json()["confirmaciones"] == 1


def test_consulta_publica_no_expone_datos_personales_ni_rechazados(client, ciudadano, moderador):
    visible = crear_bache(client, ciudadano).json()["folio"]
    oculto = crear_bache(client, ciudadano, lat=31.6905, forzar_nuevo=True).json()["folio"]
    rechazo = client.post(
        f"/api/reportes/{oculto}/estado",
        headers=moderador,
        json={"estado_nuevo": "Rechazado", "motivo_rechazo_id": 1},
    )
    assert rechazo.status_code == 200
    lista = client.get("/api/reportes")
    assert lista.status_code == 200
    folios = [i["folio"] for i in lista.json()["items"]]
    assert visible in folios and oculto not in folios
    texto = lista.text.lower()
    assert "ciudadano@prueba.mx" not in texto and "autor" not in texto and "correo" not in texto
    assert client.get(f"/api/reportes/{oculto}").status_code == 404
    # el autor sí ve el motivo del rechazo
    assert client.get(f"/api/reportes/{oculto}", headers=ciudadano).json()["motivo_rechazo"] == "Duplicado"


def test_ciclo_de_vida_del_bache_y_bitacora(client, ciudadano, moderador, coordinador):
    folio = crear_bache(client, ciudadano).json()["folio"]
    # un salto no permitido se rechaza
    salto = client.post(f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "Reparado"})
    assert salto.status_code == 409
    # el coordinador no valida reportes nuevos (RN-05: lo hace el moderador)
    assert client.post(f"/api/reportes/{folio}/estado", headers=coordinador, json={"estado_nuevo": "Validado"}).status_code == 403
    ok = client.post(
        f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "Validado", "comentario": "Verificado"}
    )
    assert ok.status_code == 200 and ok.json()["estado"] == "Validado"
    assert client.post(f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "En reparación"}).status_code == 200
    sin_fecha = client.post(f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "Reparado"})
    assert sin_fecha.status_code == 422 and "fecha_reparacion" in sin_fecha.json()["errores"]
    futura = client.post(
        f"/api/reportes/{folio}/estado",
        headers=moderador,
        json={"estado_nuevo": "Reparado", "fecha_reparacion": str(hoy_local() + timedelta(days=2))},
    )
    assert futura.status_code == 422
    fin = client.post(
        f"/api/reportes/{folio}/estado",
        headers=moderador,
        json={"estado_nuevo": "Reparado", "fecha_reparacion": str(hoy_local())},
    )
    assert fin.status_code == 200 and fin.json()["estado"] == "Reparado"
    historial = client.get(f"/api/reportes/{folio}").json()["historial"]
    assert [h["estado_nuevo"] for h in historial] == ["Reparado", "En reparación", "Validado"]
    # estado final: no se puede volver a cambiar
    assert client.post(f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "Validado"}).status_code == 409


def test_rechazar_pide_motivo_y_explicacion_cuando_es_otro(client, ciudadano, moderador):
    folio = crear_bache(client, ciudadano).json()["folio"]
    sin = client.post(f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "Rechazado"})
    assert sin.status_code == 422 and "motivo_rechazo_id" in sin.json()["errores"]
    corto = client.post(
        f"/api/reportes/{folio}/estado",
        headers=moderador,
        json={"estado_nuevo": "Rechazado", "motivo_rechazo_id": 2, "explicacion": "no"},
    )
    assert corto.status_code == 422 and "explicacion" in corto.json()["errores"]


def test_autor_edita_solo_mientras_esta_recibido(client, ciudadano, ciudadano2, moderador):
    folio = crear_bache(client, ciudadano).json()["folio"]
    assert client.put(f"/api/reportes/{folio}", headers=ciudadano2, json={"calle": "Otra"}).status_code == 403
    ok = client.put(f"/api/reportes/{folio}", headers=ciudadano, json={"calle": "Av. Juárez 500", "tamano": "grande"})
    assert ok.status_code == 200 and ok.json()["calle"] == "Av. Juárez 500" and ok.json()["severidad"] == "Alta"
    client.post(f"/api/reportes/{folio}/estado", headers=moderador, json={"estado_nuevo": "Validado"})
    assert client.put(f"/api/reportes/{folio}", headers=ciudadano, json={"calle": "X"}).status_code == 409
    assert client.delete(f"/api/reportes/{folio}", headers=ciudadano).status_code == 409


def test_autor_elimina_reporte_recibido_y_mis_reportes_pagina(client, ciudadano):
    folio = crear_bache(client, ciudadano).json()["folio"]
    assert client.get("/api/mis-reportes", headers=ciudadano).json()["total"] == 1
    assert client.delete(f"/api/reportes/{folio}", headers=ciudadano).status_code == 204
    assert client.get("/api/mis-reportes", headers=ciudadano).json()["total"] == 0


def test_encharcamiento_intransitable_exige_dato_de_riesgo(client, ciudadano):
    r = client.post("/api/reportes/encharcamientos", headers=ciudadano, json={**ENCHARCAMIENTO, "nivel_agua": "intransitable"})
    assert r.status_code == 422 and "riesgo_personas" in r.json()["errores"]
    ok = client.post(
        "/api/reportes/encharcamientos",
        headers=ciudadano,
        json={**ENCHARCAMIENTO, "nivel_agua": "intransitable", "riesgo_personas": True},
    )
    assert ok.status_code == 201 and ok.json()["estado"] == "Activo" and ok.json()["folio"].startswith("ENC-")


def test_encharcamiento_pasa_a_historico_al_vencer_la_vigencia(client, db, ciudadano):
    folio = client.post("/api/reportes/encharcamientos", headers=ciudadano, json=ENCHARCAMIENTO).json()["folio"]
    r = db.query(Reporte).filter_by(folio=folio).one()
    r.vigente_hasta = ahora() - timedelta(minutes=1)
    db.commit()
    assert client.get(f"/api/reportes/{folio}").json()["estado"] == "Histórico"
    activos = client.get("/api/reportes?solo_activos=true").json()
    assert activos["total"] == 0


def test_tres_desmentidos_pasan_el_encharcamiento_a_historico(client, db, ciudadano):
    from tests.conftest import crear_usuario, sesion

    folio = client.post("/api/reportes/encharcamientos", headers=ciudadano, json=ENCHARCAMIENTO).json()["folio"]
    for i in range(3):
        correo = f"vecino{i}@prueba.mx"
        crear_usuario(db, correo)
        cab = sesion(client, correo)
        r = client.post(f"/api/reportes/{folio}/confirmaciones", headers=cab, json={"tipo": "desmentido"})
        assert r.status_code == 200
    assert client.get(f"/api/reportes/{folio}").json()["estado"] == "Histórico"


def test_zona_ordena_por_cercania_y_resalta_intransitable(client, ciudadano):
    client.post("/api/reportes/encharcamientos", headers=ciudadano, json={**ENCHARCAMIENTO, "lat": 31.6905, "lng": -106.4205})
    crear_bache(client, ciudadano, lat=31.6902, lng=-106.4202)
    client.post(
        "/api/reportes/encharcamientos",
        headers=ciudadano,
        json={**ENCHARCAMIENTO, "lat": 31.6960, "lng": -106.4260, "nivel_agua": "intransitable", "riesgo_personas": False},
    )
    r = client.get("/api/reportes/cercanos?lat=31.69&lng=-106.42")
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) == 3 and items[0]["nivel_agua"] == "intransitable"
    resto = [i["distancia_m"] for i in items[1:]]
    assert resto == sorted(resto)


def test_limite_de_reportes_por_hora(client, ciudadano):
    for i in range(10):
        assert crear_bache(client, ciudadano, lat=31.60 + i * 0.001, forzar_nuevo=True).status_code == 201
    r = crear_bache(client, ciudadano, lat=31.65, forzar_nuevo=True)
    assert r.status_code == 429


def test_filtros_y_paginacion_de_la_consulta(client, ciudadano):
    for i in range(10):
        crear_bache(client, ciudadano, lat=31.55 + i * 0.002, calle=f"Calle {i}", forzar_nuevo=True)
    r = client.get("/api/reportes?tam=5&pagina=2")
    assert r.status_code == 200 and r.json()["total"] == 10 and len(r.json()["items"]) == 5
    assert client.get("/api/reportes?q=Calle 3").json()["total"] == 1
    assert client.get("/api/reportes?categoria=encharcamiento").json()["total"] == 0
