"""Who added each record (spec 2.1): every record and activity shows who added it, and each change records who made it.

"Added by" shows the display name. Sample records have no one who added them, so they show none (spec 2.5).
"""

import pytest
from sqlalchemy import select

from backend.db import get_engine
from backend.people import remember
from backend.rules import move_deal
from backend.tables import activities, contacts, organizations
from backend.tests.conftest import TEST_PERSON
from backend.tests.factories import NOW, make_activity, make_contact, make_deal, make_organization

pytestmark = pytest.mark.api


def _remember(user_id: str, name: str) -> None:
    with get_engine().begin() as conn:
        remember(conn, user_id, name)


def _stored(table, record_id: int) -> dict:
    with get_engine().connect() as conn:
        return dict(conn.execute(select(table).where(table.c.id == record_id)).mappings().one())


@pytest.fixture
def org_and_contact(client):
    org = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    contact = client.post("/api/contacts", json={"name": "Jane Smith", "organization_id": org["id"]}).json()
    return org["id"], contact["id"]


def test_an_organization_shows_who_added_it_and_who_last_changed_it(client):
    created = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    assert created["added_by"] == TEST_PERSON.name
    client.patch(f"/api/organizations/{created['id']}", json={"industry": "Retail"})
    stored = _stored(organizations, created["id"])
    assert stored["created_by"] == TEST_PERSON.id
    assert stored["updated_by"] == TEST_PERSON.id


def test_a_contact_shows_who_added_it(client):
    created = client.post("/api/contacts", json={"name": "Jane Smith"}).json()
    assert created["added_by"] == TEST_PERSON.name
    assert _stored(contacts, created["id"])["created_by"] == TEST_PERSON.id


def test_a_contact_page_shows_the_added_by_name_on_its_timeline_entries(client, org_and_contact):
    _, contact_id = org_and_contact
    logged = client.post(
        "/api/activities", json={"kind": "call", "contact_id": contact_id, "description": "Rang back"}
    ).json()
    page = client.get(f"/api/contacts/{contact_id}").json()
    assert logged["added_by"] == TEST_PERSON.name
    assert [entry["added_by"] for entry in page["timeline"]] == [TEST_PERSON.name]


def test_a_deal_shows_who_added_it_on_its_page(client, org_and_contact):
    org_id, contact_id = org_and_contact
    created = client.post(
        "/api/deals",
        json={
            "name": "Line upgrade",
            "organization_id": org_id,
            "main_contact_id": contact_id,
            "value": 48000,
            "close_date": "2027-03-01",
        },
    ).json()
    assert created["added_by"] == TEST_PERSON.name
    assert client.get(f"/api/deals/{created['id']}").json()["added_by"] == TEST_PERSON.name


def test_a_move_records_the_person_who_moved_the_deal_on_the_stage_change_entry(client, org_and_contact):
    org_id, contact_id = org_and_contact
    deal = client.post(
        "/api/deals",
        json={
            "name": "Line upgrade",
            "organization_id": org_id,
            "main_contact_id": contact_id,
            "value": 48000,
            "close_date": "2027-03-01",
        },
    ).json()
    _remember("user-jane", "Jane Smith")
    with get_engine().begin() as conn:
        move_deal(conn, deal["id"], "qualified", None, NOW, by="user-jane")
    detail = client.get(f"/api/deals/{deal['id']}").json()
    stage_entry = next(entry for entry in detail["timeline"] if entry["kind"] == "stage_change")
    assert stage_entry["added_by"] == "Jane Smith"
    assert detail["added_by"] == TEST_PERSON.name


def test_an_activity_shows_who_added_it(client, org_and_contact):
    _, contact_id = org_and_contact
    logged = client.post(
        "/api/activities", json={"kind": "note", "contact_id": contact_id, "description": "Keen on it"}
    ).json()
    assert logged["added_by"] == TEST_PERSON.name
    assert _stored(activities, logged["id"])["created_by"] == TEST_PERSON.id


def test_an_edit_by_someone_else_changes_the_last_editor_and_not_the_adder(engine, client):
    created = client.post("/api/organizations", json={"name": "Acme Corp"}).json()
    with engine.begin() as conn:
        conn.execute(organizations.update().where(organizations.c.id == created["id"]).values(updated_by="user-jane"))
    response = client.get(f"/api/organizations/{created['id']}").json()
    assert response["added_by"] == TEST_PERSON.name
    assert _stored(organizations, created["id"])["updated_by"] == "user-jane"


def test_a_sample_record_with_no_adder_shows_none(client, engine):
    with engine.begin() as conn:
        org_id = make_organization(conn)
        contact_id = make_contact(conn, organization_id=org_id)
        deal_id = make_deal(conn, "Old deal", org_id, contact_id)
        activity_id = make_activity(conn, contact_id=contact_id)
    assert client.get(f"/api/organizations/{org_id}").json()["added_by"] is None
    assert client.get(f"/api/contacts/{contact_id}").json()["added_by"] is None
    assert client.get(f"/api/deals/{deal_id}").json()["added_by"] is None
    timeline = client.get(f"/api/contacts/{contact_id}").json()["timeline"]
    assert [entry["added_by"] for entry in timeline if entry["id"] == activity_id] == [None]


def test_another_persons_name_shows_on_their_record(client, engine):
    _remember("user-jane", "Jane Smith")
    with engine.begin() as conn:
        conn.execute(
            organizations.insert().values(
                name="Jane's Co", created_by="user-jane", updated_by="user-jane", created_at=NOW
            )
        )
    rows = client.get("/api/organizations").json()
    assert [row["added_by"] for row in rows] == ["Jane Smith"]
