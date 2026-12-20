import pytest

from backend.tests.factories import TODAY

pytestmark = pytest.mark.api


def test_the_stages_endpoint_lists_the_six_stages_and_their_probabilities(client):
    stages = client.get("/api/stages").json()
    assert [(s["key"], s["label"], s["open"], s["probability"]) for s in stages] == [
        ("new", "New", True, 10),
        ("qualified", "Qualified", True, 25),
        ("proposal", "Proposal", True, 50),
        ("negotiation", "Negotiation", True, 75),
        ("won", "Won", False, 100),
        ("lost", "Lost", False, 0),
    ]


def test_the_dashboard_has_every_section(client):
    figures = client.get("/api/dashboard").json()
    assert set(figures) == {
        "today",
        "open_pipeline",
        "expected_revenue",
        "stage_strip",
        "won_last_12_months",
        "won_this_month",
        "follow_ups",
        "monthly",
        "funnel",
        "recent_activity",
    }
    assert figures["today"] == TODAY.isoformat()
    assert len(figures["monthly"]) == 12 and len(figures["funnel"]) == 5 and len(figures["stage_strip"]) == 4


def test_a_deal_marked_won_changes_the_tiles(client):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = client.post("/api/contacts", json={"name": "Jane", "organization_id": org["id"]}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Line",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "value": 48000,
            "close_date": "2027-03-01",
            "stage": "negotiation",
        },
    ).json()
    before = client.get("/api/dashboard").json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "won"})
    after = client.get("/api/dashboard").json()
    assert before["won_last_12_months"] == {"count": 0, "value": 0}
    assert after["won_last_12_months"] == {"count": 1, "value": 48000}
    assert after["won_this_month"] == {"value": 48000}
    assert after["monthly"][-1]["revenue_won"] == 48000
    assert after["open_pipeline"] == {"count": 0, "value": 0}
    assert after["recent_activity"][0]["description"] == "Moved from Negotiation to Won"


def test_a_new_follow_up_raises_the_count_and_a_done_one_removes_it(client):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = client.post("/api/contacts", json={"name": "Jane", "organization_id": org["id"]}).json()
    assert client.get("/api/dashboard").json()["follow_ups"]["count"] == 0
    logged = client.post(
        "/api/activities",
        json={"kind": "call", "contact_id": contact["id"], "description": "Chase", "follow_up_date": "2026-12-18"},
    ).json()
    figures = client.get("/api/dashboard").json()["follow_ups"]
    assert figures["count"] == 1 and figures["overdue_count"] == 0
    assert figures["items"][0]["record_name"] == "Jane"
    client.patch(f"/api/activities/{logged['id']}", json={"done": True})
    assert client.get("/api/dashboard").json()["follow_ups"]["count"] == 0


@pytest.mark.parametrize("close,expected_overdue", [("2026-12-10", 1), ("2026-12-16", 0)])
def test_an_overdue_follow_up_is_flagged(client, close, expected_overdue):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = client.post("/api/contacts", json={"name": "Jane", "organization_id": org["id"]}).json()
    client.post(
        "/api/activities",
        json={"kind": "call", "contact_id": contact["id"], "description": "Chase", "follow_up_date": close},
    )
    assert client.get("/api/dashboard").json()["follow_ups"]["overdue_count"] == expected_overdue
