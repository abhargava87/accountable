"""Signed out, every API route refuses (spec 2.9). The routes are read from the app's own schema, so a new route is covered too."""

import pytest

from backend.main import app

pytestmark = pytest.mark.api

PLACEHOLDERS = {
    "organization_id": "1",
    "contact_id": "1",
    "deal_id": "1",
    "activity_id": "1",
}
METHODS = {"get", "post", "put", "patch", "delete"}


def _api_routes() -> list[tuple[str, str]]:
    routes = []
    for path, operations in app.openapi()["paths"].items():
        if not path.startswith("/api/") or path == "/api/health":
            continue
        concrete = path
        for name, value in PLACEHOLDERS.items():
            concrete = concrete.replace("{" + name + "}", value)
        for method in operations:
            if method in METHODS:
                routes.append((method.upper(), concrete))
    return sorted(routes)


ROUTES = _api_routes()


def test_the_app_has_api_routes_to_check():
    # 22 today: the record routes for organizations, contacts, deals and activities, plus the rest. A drop means a
    # route went missing from this list.
    assert len(ROUTES) >= 20


@pytest.mark.parametrize(("method", "path"), ROUTES)
def test_a_signed_out_request_is_refused(anonymous_client, method, path):
    response = anonymous_client.request(method, path, json={})
    assert response.status_code == 401, f"{method} {path} answered {response.status_code} without a sign-in"


def test_the_health_check_answers_without_a_sign_in(anonymous_client):
    assert anonymous_client.get("/api/health").status_code == 200
