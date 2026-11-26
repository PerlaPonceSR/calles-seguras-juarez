from tests.conftest import PASSWORD, crear_usuario

REGISTRO = {"nombre": "Ana López", "correo": "ana@correo.com", "password": PASSWORD, "acepta_privacidad": True}


def test_salud(client):
    r = client.get("/api/salud")
    assert r.status_code == 200 and r.json()["estado"] == "ok"


def test_registro_crea_ciudadano_y_abre_sesion(client):
    r = client.post("/api/auth/registro", json=REGISTRO)
    assert r.status_code == 201
    cuerpo = r.json()
    assert cuerpo["usuario"]["rol"] == "ciudadano" and cuerpo["token"]
    assert "password" not in str(cuerpo)


def test_registro_correo_duplicado_se_rechaza(client):
    assert client.post("/api/auth/registro", json=REGISTRO).status_code == 201
    r = client.post("/api/auth/registro", json={**REGISTRO, "nombre": "Otra Ana"})
    assert r.status_code == 409 and "correo" in r.json()["errores"]


def test_registro_valida_contrasena_y_aviso(client):
    corta = client.post("/api/auth/registro", json={**REGISTRO, "password": "abc1"})
    assert corta.status_code == 422 and "password" in corta.json()["errores"]
    sin_numeros = client.post("/api/auth/registro", json={**REGISTRO, "password": "sololetrasaqui"})
    assert sin_numeros.status_code == 422
    sin_aviso = client.post("/api/auth/registro", json={**REGISTRO, "acepta_privacidad": False})
    assert sin_aviso.status_code == 422 and "acepta_privacidad" in sin_aviso.json()["errores"]
    assert client.post("/api/auth/login", json={"correo": "ana@correo.com", "password": PASSWORD}).status_code == 401


def test_login_error_no_revela_cual_dato_fallo(db, client):
    crear_usuario(db, "ana@correo.com")
    mala = client.post("/api/auth/login", json={"correo": "ana@correo.com", "password": "Equivocada1"})
    inexistente = client.post("/api/auth/login", json={"correo": "nadie@correo.com", "password": PASSWORD})
    assert mala.status_code == inexistente.status_code == 401
    assert mala.json()["detail"] == inexistente.json()["detail"]


def test_cuenta_suspendida_no_entra(db, client):
    crear_usuario(db, "susp@correo.com", activo=False)
    r = client.post("/api/auth/login", json={"correo": "susp@correo.com", "password": PASSWORD})
    assert r.status_code == 403


def test_ruta_protegida_pide_sesion_y_logout_invalida_token(client, ciudadano):
    assert client.get("/api/auth/me").status_code == 401
    assert client.get("/api/auth/me", headers=ciudadano).status_code == 200
    assert client.post("/api/auth/logout", headers=ciudadano).status_code == 204
    assert client.get("/api/auth/me", headers=ciudadano).status_code == 401
