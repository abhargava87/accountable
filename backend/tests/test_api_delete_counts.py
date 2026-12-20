"""The delete dialogs count what a delete removes or unlinks (spec 2.3). The tables show counts from the list rows, so on the
sample data those counts must match what the rules report for each record."""

import pytest

from backend.rules import delete_counts
from backend.seed import reset

pytestmark = pytest.mark.api


def test_the_list_counts_match_what_a_delete_reports_on_the_sample_data(client, engine):
    reset(engine)
    organizations = client.get("/api/organizations").json()
    contacts = client.get("/api/contacts").json()
    deals = client.get("/api/deals").json()
    assert (len(organizations), len(contacts), len(deals)) == (8, 20, 25)

    with engine.connect() as conn:
        for org in organizations:
            listed = {"contacts": org["contact_count"], "deals": org["deal_count"]}
            assert listed == delete_counts(conn, "organization", org["id"]), org["name"]
        for contact in contacts:
            listed = {"deals": contact["deal_count"], "activities": contact["activity_count"]}
            assert listed == delete_counts(conn, "contact", contact["id"]), contact["name"]
        for deal in deals:
            assert {"activities": deal["activity_count"]} == delete_counts(conn, "deal", deal["id"]), deal["name"]
