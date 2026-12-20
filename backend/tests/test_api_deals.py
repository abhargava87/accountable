from datetime import timedelta

import pytest

from backend.tests.conftest import messages
from backend.tests.factories import TODAY

pytestmark = pytest.mark.api


@pytest.fixture
def org_and_contact(client):
    org = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    contact = client.post("/api/contacts", json={"name": "Jane Smith", "organization_id": org["id"]}).json()
    return org["id"], contact["id"]


def _deal(client, org_id, contact_id, **fields):
    body = {
        "name": "Line upgrade",
        "organization_id": org_id,
        "main_contact_id": contact_id,
        "value": 48000,
        "close_date": "2027-03-01",
        **fields,
    }
    response = client.post("/api/deals", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_a_new_deal_takes_the_stage_probability_and_goes_to_the_bottom(client, org_and_contact):
    org, contact = org_and_contact
    first = _deal(client, org, contact)
    second = _deal(client, org, contact, name="Second")
    assert first["stage"] == "new" and first["probability"] == 10
    assert (first["position"], second["position"]) == (0, 1)
    assert first["organization"]["name"] == "Acme Corp"
    assert first["main_contact"]["name"] == "Jane Smith"
    assert first["timeline"] == []  # creating adds no stage change entry


def test_a_deal_can_be_added_straight_into_a_column(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact, stage="proposal")
    assert deal["stage"] == "proposal" and deal["probability"] == 50


def test_a_deal_added_into_won_closes_today_and_makes_its_contact_a_customer(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact, stage="won", close_date=None)
    assert deal["close_date"] == TODAY.isoformat()
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"


def test_an_open_deal_without_a_close_date_closes_30_days_out(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact, close_date=None, stage="new")
    assert deal["close_date"] == (TODAY + timedelta(days=30)).isoformat()


def test_a_deal_needs_an_organization_and_a_main_contact(client):
    response = client.post("/api/deals", json={"name": "Orphan", "value": 1, "close_date": "2027-03-01"})
    assert response.status_code == 422
    assert messages(response) == {
        "organization_id": "Choose an organization.",
        "main_contact_id": "Choose a main contact.",
    }


def test_a_deal_needs_only_a_name_and_its_links(client, org_and_contact):
    org, contact = org_and_contact
    response = client.post("/api/deals", json={"organization_id": org, "main_contact_id": contact})
    assert messages(response) == {"name": "Enter a name."}


def test_a_blank_value_is_saved_as_zero(client, org_and_contact):
    org, contact = org_and_contact
    assert _deal(client, org, contact, value=None)["value"] == 0
    assert _deal(client, org, contact, name="Blank", value="")["value"] == 0


def test_a_blank_value_on_edit_is_saved_as_zero(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact, value=5000)
    for blank in ("", None):
        response = client.patch(f"/api/deals/{deal['id']}", json={"value": blank})
        assert response.status_code == 200, response.text
        assert response.json()["value"] == 0
        client.patch(f"/api/deals/{deal['id']}", json={"value": 5000})


@pytest.mark.parametrize("value", ["12.5", -3, "abc"])
def test_a_value_is_whole_dollars_zero_or_more(client, org_and_contact, value):
    org, contact = org_and_contact
    response = client.post(
        "/api/deals",
        json={
            "name": "Bad value",
            "organization_id": org,
            "main_contact_id": contact,
            "value": value,
            "close_date": "2027-03-01",
        },
    )
    assert messages(response) == {"value": "Enter a whole dollar amount, zero or more."}


@pytest.mark.parametrize("probability", [-1, 101, "half"])
def test_a_probability_is_a_whole_number_from_0_to_100(client, org_and_contact, probability):
    org, contact = org_and_contact
    response = client.post(
        "/api/deals",
        json={
            "name": "Bad",
            "organization_id": org,
            "main_contact_id": contact,
            "value": 1,
            "close_date": "2027-03-01",
            "probability": probability,
        },
    )
    assert messages(response) == {"probability": "Enter a whole number from 0 to 100."}


def test_a_date_must_be_a_real_date(client, org_and_contact):
    org, contact = org_and_contact
    response = client.post(
        "/api/deals",
        json={
            "name": "Bad date",
            "organization_id": org,
            "main_contact_id": contact,
            "value": 1,
            "close_date": "2026-02-30",
        },
    )
    assert messages(response) == {"close_date": "Enter a valid date."}


def test_a_stage_change_applies_the_stage_probability_and_adds_an_entry(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    updated = client.patch(f"/api/deals/{deal['id']}", json={"stage": "negotiation"}).json()
    assert updated["probability"] == 75
    assert [e["description"] for e in updated["timeline"]] == ["Moved from New to Negotiation"]


def test_a_probability_sent_with_a_stage_change_is_kept(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    updated = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal", "probability": 65}).json()
    assert updated["probability"] == 65


def test_a_probability_set_by_hand_stays_without_a_stage_change(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    client.patch(f"/api/deals/{deal['id']}", json={"probability": 33})
    assert client.patch(f"/api/deals/{deal['id']}", json={"value": 50000}).json()["probability"] == 33


def test_winning_sets_today_and_reopening_sets_30_days_out(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    won = client.patch(f"/api/deals/{deal['id']}", json={"stage": "won", "close_date": "2027-09-09"}).json()
    assert won["close_date"] == TODAY.isoformat()
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"
    reopened = client.patch(f"/api/deals/{deal['id']}", json={"stage": "proposal"}).json()
    assert reopened["close_date"] == "2027-01-15"  # 30 days after 2026-12-16
    assert reopened["probability"] == 50
    assert client.get(f"/api/contacts/{contact}").json()["status"] == "customer"


def test_a_removed_organization_cannot_be_put_back_without_choosing_one(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    response = client.patch(f"/api/deals/{deal['id']}", json={"organization_id": None})
    assert messages(response) == {"organization_id": "Choose an organization."}


def test_a_main_contact_must_exist(client, org_and_contact):
    org, _contact = org_and_contact
    deal = _deal(client, org, _contact)
    response = client.patch(f"/api/deals/{deal['id']}", json={"main_contact_id": 999})
    assert messages(response) == {"main_contact_id": "Choose a main contact."}


def test_move_places_the_deal_in_its_new_column_at_the_drop_position(client, org_and_contact):
    org, contact = org_and_contact
    a = _deal(client, org, contact, name="A")
    _deal(client, org, contact, name="B")
    c = _deal(client, org, contact, name="C")
    moved = client.post(f"/api/deals/{c['id']}/move", json={"stage": "new", "position": 0}).json()
    assert moved["position"] == 0
    listing = client.get("/api/deals").json()
    column = sorted((d for d in listing if d["stage"] == "new"), key=lambda d: d["position"])
    assert [(d["name"], d["position"]) for d in column] == [("C", 0), ("A", 1), ("B", 2)]
    dropped = client.post(f"/api/deals/{a['id']}/move", json={"stage": "qualified", "position": None}).json()
    assert dropped["stage"] == "qualified" and dropped["probability"] == 25
    assert [entry["description"] for entry in dropped["timeline"]] == ["Moved from New to Qualified"]


def test_move_within_the_same_column_keeps_the_stage_and_adds_no_entry(client, org_and_contact):
    org, contact = org_and_contact
    a = _deal(client, org, contact, name="A")
    _deal(client, org, contact, name="B")
    moved = client.post(f"/api/deals/{a['id']}/move", json={"stage": "new", "position": 1}).json()
    assert moved["stage"] == "new" and moved["timeline"] == []


def test_move_rejects_an_unknown_stage(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    response = client.post(f"/api/deals/{deal['id']}/move", json={"stage": "closed", "position": 0})
    assert messages(response) == {"stage": "Choose a stage."}


@pytest.mark.parametrize(
    "method,path,body",
    [
        ("get", "/api/deals/999", None),
        ("patch", "/api/deals/999", {"name": "Ghost"}),
        ("post", "/api/deals/999/move", {"stage": "new", "position": 0}),
        ("delete", "/api/deals/999", None),
    ],
)
def test_a_missing_deal_is_404(client, method, path, body):
    kwargs = {"json": body} if body is not None else {}
    response = getattr(client, method)(path, **kwargs)
    assert response.status_code == 404
    assert response.json() == {"detail": "Deal not found."}


def test_delete_removes_the_deal_and_its_timeline(client, org_and_contact):
    org, contact = org_and_contact
    deal = _deal(client, org, contact)
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "qualified"})
    client.post("/api/activities", json={"kind": "note", "deal_id": deal["id"], "description": "Note"})
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    assert client.get("/api/deals").json() == []
    assert client.get(f"/api/contacts/{contact}").json()["timeline"] == []
