from app.services import clima


def _reiniciar():
    clima._cache["momento"], clima._cache["datos"] = None, None


def test_aviso_de_lluvia_se_muestra_si_hay_probabilidad(client, monkeypatch):
    _reiniciar()
    monkeypatch.setattr(clima, "_consultar", lambda: {"probabilidad": 70})
    r = client.get("/api/clima").json()
    assert r["disponible"] is True and r["mostrar"] is True and r["probabilidad"] == 70


def test_sin_lluvia_no_hay_aviso(client, monkeypatch):
    _reiniciar()
    monkeypatch.setattr(clima, "_consultar", lambda: {"probabilidad": 5})
    assert client.get("/api/clima").json()["mostrar"] is False


def test_si_el_pronostico_falla_la_plataforma_sigue(client, monkeypatch):
    _reiniciar()
    monkeypatch.setattr(clima, "_consultar", lambda: None)
    r = client.get("/api/clima")
    assert r.status_code == 200 and r.json()["disponible"] is False


def test_catalogos_publicos(client):
    r = client.get("/api/catalogos").json()
    assert {t["clave"] for t in r["tipos_dano"]} == {"bache", "hundimiento", "grieta", "alcantarilla"}
    assert any(m["requiere_explicacion"] for m in r["motivos_rechazo"])
