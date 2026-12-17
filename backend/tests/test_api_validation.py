"""The 2.7 messages on every create route, and the shape of a 422 (FastAPI's standard detail list)."""

import pytest

from backend.tests.conftest import messages

pytestmark = pytest.mark.api


def test_a_422_has_FastAPIs_standard_detail_list(client):
    response = client.post("/api/organizations", json={"name": ""})
    assert response.status_code == 422
    error = response.json()["detail"][0]
    assert error["loc"] == ["body", "name"]
    assert error["msg"] == "Enter a name."
    assert "type" in error


def test_a_non_json_body_is_still_a_422(client):
    response = client.post("/api/contacts", content=b"not json", headers={"content-type": "application/json"})
    assert response.status_code == 422


@pytest.mark.parametrize(
    "path,body,field,message",
    [
        ("/api/contacts", {"name": "A", "email": "a@b"}, "email", "Enter a valid email address."),
        ("/api/contacts", {"name": ""}, "name", "Enter a name."),
        ("/api/organizations", {"name": "Acme", "website": "not checked"}, None, None),
    ],
)
def test_the_messages_match_the_spec(client, path, body, field, message):
    response = client.post(path, json=body)
    if field is None:
        assert response.status_code == 201
    else:
        assert messages(response) == {field: message}


def test_an_empty_email_on_an_edit_is_cleared_not_refused(client):
    contact = client.post("/api/contacts", json={"name": "Jane", "email": "jane@acme.example"}).json()
    response = client.patch(f"/api/contacts/{contact['id']}", json={"email": ""})
    assert response.status_code == 200
    assert response.json()["email"] is None
