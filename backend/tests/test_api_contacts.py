import pytest

from backend.tests.conftest import messages

pytestmark = pytest.mark.api


def _create(client, **fields):
    response = client.post("/api/contacts", json={"name": "Jane Smith", **fields})
    assert response.status_code == 201
    return response.json()


def test_a_new_contact_starts_as_a_lead(client):
    contact = _create(client)
    assert contact["status"] == "lead"
    assert contact["organization"] is None
    assert contact["deal_count"] == 0 and contact["activity_count"] == 0


def test_a_contact_links_to_its_organization(client):
    org = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    contact = _create(client, organization_id=org["id"], email="jane@acme.example", job_title="COO")
    assert contact["organization"] == {"id": org["id"], "name": "Acme Corp"}
    assert contact["email"] == "jane@acme.example"


@pytest.mark.parametrize("email", ["jane", "jane@", "@acme.example", "jane@acme", "jane @acme.example"])
def test_an_email_must_look_like_an_address(client, email):
    response = client.post("/api/contacts", json={"name": "Jane", "email": email})
    assert response.status_code == 422
    assert messages(response) == {"email": "Enter a valid email address."}


def test_a_blank_email_is_allowed(client):
    assert _create(client, email="   ")["email"] is None


def test_an_organization_that_does_not_exist_is_refused(client):
    response = client.post("/api/contacts", json={"name": "Jane", "organization_id": 999})
    assert response.status_code == 422
    assert messages(response) == {"organization_id": "Choose an organization."}


def test_a_status_must_be_lead_qualified_or_customer(client):
    response = client.post("/api/contacts", json={"name": "Jane", "status": "prospect"})
    assert messages(response) == {"status": "Choose a status."}


def test_the_detail_has_the_organization_the_deals_and_the_timeline(client):
    org = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    contact = _create(client, organization_id=org["id"])
    deal = client.post(
        "/api/deals",
        json={
            "name": "Line upgrade",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "value": 5000,
            "close_date": "2027-03-01",
        },
    ).json()
    client.post(
        "/api/activities",
        json={
            "kind": "call",
            "contact_id": contact["id"],
            "description": "Intro call",
            "occurred_at": "2026-12-10T09:00",
        },
    )
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["organization"]["name"] == "Acme Corp"
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]
    assert [e["description"] for e in detail["timeline"]] == ["Intro call"]


def test_the_timeline_includes_the_deals_entries_with_the_deal_name(client):
    contact = _create(client)
    deal = client.post(
        "/api/deals",
        json={
            "name": "Line upgrade",
            "organization_id": client.post("/api/organizations", json={"name": "Acme"}).json()["id"],
            "main_contact_id": contact["id"],
            "value": 1,
            "close_date": "2027-03-01",
        },
    ).json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    timeline = client.get(f"/api/contacts/{contact['id']}").json()["timeline"]
    assert timeline[0]["description"] == "Moved from New to Qualified"
    assert timeline[0]["deal_name"] == "Line upgrade"


def test_patch_updates_the_status_and_clears_the_organization(client):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = _create(client, organization_id=org["id"])
    updated = client.patch(
        f"/api/contacts/{contact['id']}", json={"status": "qualified", "organization_id": None}
    ).json()
    assert updated["status"] == "qualified"
    assert updated["organization"] is None


def test_delete_removes_the_contacts_own_activities_only(client):
    contact = _create(client)
    other = _create(client, name="Sam Lee")
    client.post("/api/activities", json={"kind": "note", "contact_id": contact["id"], "description": "Mine"})
    client.post("/api/activities", json={"kind": "note", "contact_id": other["id"], "description": "Sam's"})
    assert client.delete(f"/api/contacts/{contact['id']}").status_code == 204
    assert [c["name"] for c in client.get("/api/contacts").json()] == ["Sam Lee"]
    assert [e["description"] for e in client.get(f"/api/contacts/{other['id']}").json()["timeline"]] == ["Sam's"]


@pytest.mark.parametrize(
    "method,path", [("get", "/api/contacts/999"), ("patch", "/api/contacts/999"), ("delete", "/api/contacts/999")]
)
def test_a_missing_contact_is_404(client, method, path):
    kwargs = {"json": {"name": "Ghost"}} if method == "patch" else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Contact not found."}
