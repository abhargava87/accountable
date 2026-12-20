import pytest

from backend.tests.conftest import messages

pytestmark = pytest.mark.api


def _create(client, **fields):
    response = client.post("/api/organizations", json={"name": "Acme Corp", "industry": "Manufacturing", **fields})
    assert response.status_code == 201
    return response.json()


def test_create_then_list_and_read(client):
    created = _create(client, website="https://acme.example", notes="  Two plants  ")
    assert created["name"] == "Acme Corp"
    assert created["website"] == "https://acme.example"
    assert created["notes"] == "Two plants"
    assert created["contact_count"] == 0 and created["deal_count"] == 0
    assert client.get("/api/organizations").json() == [created]
    assert client.get(f"/api/organizations/{created['id']}").json()["contacts"] == []


def test_the_detail_lists_its_contacts_and_deals(client):
    org = _create(client)
    contact = client.post("/api/contacts", json={"name": "Jane", "organization_id": org["id"]}).json()
    client.post(
        "/api/deals",
        json={
            "name": "Line upgrade",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "value": 5000,
            "close_date": "2027-03-01",
        },
    )
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["name"] for c in detail["contacts"]] == ["Jane"]
    assert [d["name"] for d in detail["deals"]] == ["Line upgrade"]
    assert detail["contact_count"] == 1 and detail["deal_count"] == 1


def test_patch_changes_only_what_is_sent_and_a_blank_website_clears_it(client):
    org = _create(client, website="https://acme.example")
    updated = client.patch(f"/api/organizations/{org['id']}", json={"website": "", "industry": "Retail"}).json()
    assert updated["website"] is None
    assert updated["industry"] == "Retail"
    assert updated["name"] == "Acme Corp"


def test_delete_keeps_the_contacts_and_deals_without_the_organization(client):
    org = _create(client)
    contact = client.post("/api/contacts", json={"name": "Jane", "organization_id": org["id"]}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "value": 1,
            "close_date": "2027-03-01",
        },
    ).json()
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact['id']}").json()["organization"] is None
    assert client.get(f"/api/deals/{deal['id']}").json()["organization"] is None
    assert client.get("/api/organizations").json() == []


@pytest.mark.parametrize(
    "method,path",
    [("get", "/api/organizations/999"), ("patch", "/api/organizations/999"), ("delete", "/api/organizations/999")],
)
def test_a_missing_organization_is_404(client, method, path):
    kwargs = {"json": {"name": "Ghost"}} if method == "patch" else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Organization not found."}


@pytest.mark.parametrize("name", ["", "   ", None])
def test_a_name_is_required(client, name):
    response = client.post("/api/organizations", json={"name": name})
    assert response.status_code == 422
    assert messages(response) == {"name": "Enter a name."}


def test_a_missing_name_is_also_required(client):
    response = client.post("/api/organizations", json={})
    assert messages(response) == {"name": "Enter a name."}
