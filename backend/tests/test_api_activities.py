import pytest

from backend.tests.conftest import messages

pytestmark = pytest.mark.api


@pytest.fixture
def contact_and_deal(client):
    org = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    contact = client.post("/api/contacts", json={"name": "Jane Smith", "organization_id": org["id"]}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Line upgrade",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "value": 1000,
            "close_date": "2027-03-01",
        },
    ).json()
    return contact["id"], deal["id"]


def test_log_a_note_call_or_email_on_a_contact(client, contact_and_deal):
    contact, _deal = contact_and_deal
    for kind in ("note", "call", "email"):
        response = client.post(
            "/api/activities", json={"kind": kind, "contact_id": contact, "description": f"A {kind}"}
        )
        assert response.status_code == 201
        assert response.json()["kind"] == kind
        assert response.json()["done"] is False


def test_occurred_at_defaults_to_now_and_can_be_given(client, contact_and_deal):
    contact, _deal = contact_and_deal
    defaulted = client.post(
        "/api/activities", json={"kind": "note", "contact_id": contact, "description": "Now"}
    ).json()
    assert defaulted["occurred_at"] == "2026-12-16T10:30:00"
    given = client.post(
        "/api/activities",
        json={"kind": "call", "deal_id": _deal, "description": "Earlier", "occurred_at": "2026-12-01T14:05"},
    ).json()
    assert given["occurred_at"] == "2026-12-01T14:05:00"


def test_a_follow_up_date_is_kept(client, contact_and_deal):
    contact, _deal = contact_and_deal
    logged = client.post(
        "/api/activities",
        json={"kind": "call", "contact_id": contact, "description": "Chase", "follow_up_date": "2026-12-20"},
    ).json()
    assert logged["follow_up_date"] == "2026-12-20"


def test_an_activity_needs_exactly_one_parent(client, contact_and_deal):
    contact, deal = contact_and_deal
    none = client.post("/api/activities", json={"kind": "note", "description": "Loose"})
    assert messages(none) == {"deal_id": "Choose a contact or a deal."}
    both = client.post(
        "/api/activities", json={"kind": "note", "contact_id": contact, "deal_id": deal, "description": "Both"}
    )
    assert messages(both) == {"deal_id": "Choose a contact or a deal, not both."}


def test_an_activity_needs_a_description_and_a_known_type(client, contact_and_deal):
    contact, _deal = contact_and_deal
    response = client.post("/api/activities", json={"kind": "fax", "contact_id": contact, "description": "   "})
    assert messages(response) == {"description": "Enter a description.", "kind": "Choose a type."}


def test_an_unknown_parent_is_refused(client):
    response = client.post("/api/activities", json={"kind": "note", "contact_id": 999, "description": "Ghost"})
    assert messages(response) == {"contact_id": "Choose a contact."}


def test_edit_and_mark_done(client, contact_and_deal):
    contact, _deal = contact_and_deal
    logged = client.post(
        "/api/activities",
        json={"kind": "note", "contact_id": contact, "description": "Draft", "follow_up_date": "2026-12-20"},
    ).json()
    edited = client.patch(
        f"/api/activities/{logged['id']}", json={"description": "Final", "kind": "call", "done": True}
    ).json()
    assert (edited["description"], edited["kind"], edited["done"]) == ("Final", "call", True)
    assert edited["follow_up_date"] == "2026-12-20"  # not sent, so kept
    cleared = client.patch(f"/api/activities/{logged['id']}", json={"follow_up_date": None}).json()
    assert cleared["follow_up_date"] is None


def test_an_edit_needs_a_description(client, contact_and_deal):
    contact, _deal = contact_and_deal
    logged = client.post("/api/activities", json={"kind": "note", "contact_id": contact, "description": "Keep"}).json()
    response = client.patch(f"/api/activities/{logged['id']}", json={"description": ""})
    assert messages(response) == {"description": "Enter a description."}


def test_delete_an_activity(client, contact_and_deal):
    contact, _deal = contact_and_deal
    logged = client.post("/api/activities", json={"kind": "note", "contact_id": contact, "description": "Bin"}).json()
    assert client.delete(f"/api/activities/{logged['id']}").status_code == 204
    assert client.get(f"/api/contacts/{contact}").json()["timeline"] == []


def test_stage_change_entries_cannot_be_edited_or_deleted(client, contact_and_deal):
    _contact, deal = contact_and_deal
    client.patch(f"/api/deals/{deal}", json={"stage": "qualified"})
    entry = client.get(f"/api/deals/{deal}").json()["timeline"][0]
    assert entry["description"] == "Moved from New to Qualified"
    edit = client.patch(f"/api/activities/{entry['id']}", json={"description": "Changed"})
    assert edit.status_code == 400
    assert edit.json() == {"detail": "Stage changes can't be edited or deleted."}
    removal = client.delete(f"/api/activities/{entry['id']}")
    assert removal.status_code == 400
    assert client.get(f"/api/deals/{deal}").json()["timeline"][0]["id"] == entry["id"]


@pytest.mark.parametrize("method", ["patch", "delete"])
def test_a_missing_activity_is_404(client, method):
    kwargs = {"json": {"description": "Ghost"}} if method == "patch" else {}
    response = getattr(client, method)("/api/activities/999", **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Activity not found."}


def test_a_deal_timeline_is_newest_first(client, contact_and_deal):
    _contact, deal = contact_and_deal
    client.post(
        "/api/activities",
        json={"kind": "note", "deal_id": deal, "description": "Old", "occurred_at": "2026-11-01T09:00"},
    )
    client.post(
        "/api/activities",
        json={"kind": "note", "deal_id": deal, "description": "New", "occurred_at": "2026-12-10T09:00"},
    )
    timeline = client.get(f"/api/deals/{deal}").json()["timeline"]
    assert [entry["description"] for entry in timeline] == ["New", "Old"]
