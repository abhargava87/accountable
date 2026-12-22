"""The built frontend, served by the backend as it is on Render (spec 2.8)."""

import pytest
from fastapi.testclient import TestClient

from backend import main

pytestmark = pytest.mark.api


@pytest.fixture
def built_app(tmp_path, monkeypatch):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>Accountable</title>", encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.log('app')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("not for the web", encoding="utf-8")
    monkeypatch.setattr(main, "FRONTEND_DIST", dist)
    return TestClient(main.app, base_url="http://localhost")


def test_the_home_page_and_a_reloaded_page_both_get_the_app(built_app):
    assert "Accountable" in built_app.get("/").text
    response = built_app.get("/deals/12")
    assert response.status_code == 200
    assert "Accountable" in response.text


def test_a_built_asset_is_served_as_it_is(built_app):
    response = built_app.get("/assets/app.js")
    assert response.status_code == 200
    assert "console.log" in response.text


def test_an_unknown_api_path_gets_a_json_404_not_the_app(built_app):
    response = built_app.get("/api/unknown")
    assert response.status_code == 404
    assert response.json() == {"detail": "Not found."}


def test_a_file_outside_the_build_is_never_served(built_app):
    assert main._file_in_dist("../secret.txt") is None
    assert built_app.get("/..%2Fsecret.txt").text.find("not for the web") == -1


def test_nothing_is_served_when_the_frontend_has_not_been_built(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "FRONTEND_DIST", tmp_path / "missing")
    response = TestClient(main.app, base_url="http://localhost").get("/")
    assert response.status_code == 404
