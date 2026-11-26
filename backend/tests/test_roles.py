from tests.conftest import BACHE


def test_ciudadano_no_usa_funciones_de_moderacion_ni_administracion(client, ciudadano):
    assert client.get("/api/moderacion/bandeja", headers=ciudadano).status_code == 403
    assert client.get("/api/admin/usuarios", headers=ciudadano).status_code == 403
    assert client.get("/api/admin/tablero", headers=ciudadano).status_code == 403
    r = client.post("/api/reportes/BCH-2026-000001/estado", headers=ciudadano, json={"estado_nuevo": "Validado"})
    assert r.status_code == 403


def test_visitante_no_puede_reportar(client):
    assert client.post("/api/reportes/baches", json=BACHE).status_code == 401


def test_solo_el_coordinador_ve_el_tablero(client, moderador, coordinador):
    assert client.get("/api/admin/tablero", headers=moderador).status_code == 403
    r = client.get("/api/admin/tablero", headers=coordinador)
    assert r.status_code == 200 and r.json()["total"] == 0 and len(r.json()["reportes_por_semana"]) == 12


def test_unico_coordinador_no_puede_quitarse_el_rol(client, db, coordinador):
    from app.models import Usuario

    u = db.query(Usuario).filter_by(correo="coordinador@prueba.mx").one()
    r = client.put(f"/api/admin/usuarios/{u.id}", headers=coordinador, json={"rol": "ciudadano"})
    assert r.status_code == 409
    r = client.put(f"/api/admin/usuarios/{u.id}", headers=coordinador, json={"activo": False})
    assert r.status_code == 409


def test_coordinador_crea_moderador_y_cambia_roles(client, coordinador):
    r = client.post(
        "/api/admin/usuarios",
        headers=coordinador,
        json={"nombre": "Mod Uno", "correo": "mod1@prueba.mx", "password": "Clave1234", "rol": "moderador"},
    )
    assert r.status_code == 201 and r.json()["rol"] == "moderador"
    lista = client.get("/api/admin/usuarios?rol=moderador", headers=coordinador).json()
    assert lista["total"] == 1


def test_colonias_duplicadas_y_eliminacion(client, db, coordinador):
    from app.models import Sector

    sector = db.query(Sector).first()
    r = client.post("/api/admin/colonias", headers=coordinador, json={"nombre": "Centro", "sector_id": sector.id})
    assert r.status_code == 201
    dup = client.post("/api/admin/colonias", headers=coordinador, json={"nombre": "centro", "sector_id": sector.id})
    assert dup.status_code == 409
    assert client.delete(f"/api/admin/colonias/{r.json()['id']}", headers=coordinador).status_code == 204
