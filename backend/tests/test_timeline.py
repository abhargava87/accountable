"""Timelines (spec 2.4): newest first, and a contact's page includes its deals' entries, labelled with the deal name."""

from datetime import datetime, timedelta

from backend.rules import contact_timeline, deal_timeline, move_deal
from backend.tests.factories import NOW, make_activity, make_contact, make_deal, make_organization


def test_a_deal_timeline_is_newest_first_and_has_its_stage_changes(engine):
    with engine.begin() as conn:
        org = make_organization(conn)
        contact = make_contact(conn)
        deal = make_deal(conn, "Upgrade", org, contact, stage="new", now=NOW)
        make_activity(conn, deal_id=deal, description="Old note", occurred_at=NOW - timedelta(days=3))
        make_activity(conn, deal_id=deal, description="New call", occurred_at=NOW - timedelta(days=1))
        move_deal(conn, deal, "qualified", None, NOW)
        entries = [row["description"] for row in deal_timeline(conn, deal)]
    assert entries == ["Moved from New to Qualified", "New call", "Old note"]


def test_a_contact_timeline_includes_its_deals_entries_with_the_deal_name(engine):
    with engine.begin() as conn:
        org = make_organization(conn)
        jane = make_contact(conn, "Jane Smith")
        sam = make_contact(conn, "Sam Lee")
        deal = make_deal(conn, "Line upgrade", org, jane, stage="new", now=NOW)
        make_activity(conn, contact_id=jane, description="Jane call", occurred_at=NOW - timedelta(days=2))
        make_activity(conn, contact_id=sam, description="Sam email", occurred_at=NOW - timedelta(days=1))
        make_activity(conn, deal_id=deal, description="Deal note", occurred_at=NOW - timedelta(days=4))
        move_deal(conn, deal, "qualified", None, NOW - timedelta(hours=1))
        rows = contact_timeline(conn, jane)
    assert [row["description"] for row in rows] == [
        "Moved from New to Qualified",
        "Jane call",
        "Deal note",
    ]
    assert [row["deal_name"] for row in rows] == ["Line upgrade", None, "Line upgrade"]


def test_a_contact_without_deals_only_sees_its_own_entries(engine):
    with engine.begin() as conn:
        org = make_organization(conn)
        jane = make_contact(conn, "Jane Smith")
        loner = make_contact(conn, "Loner")
        make_deal(conn, "Not hers", org, jane, stage="new", now=NOW)
        make_activity(conn, contact_id=loner, description="Loner note", occurred_at=datetime(2026, 12, 1, 9))
        assert [row["description"] for row in contact_timeline(conn, loner)] == ["Loner note"]
