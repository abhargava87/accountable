"""Deletes (spec 2.3): what happens to linked records, and the counts the confirmation shows."""

from sqlalchemy import select

from backend.rules import (
    delete_contact,
    delete_counts,
    delete_deal,
    delete_organization,
    move_deal,
)
from backend.tables import activities, contacts, deals, organizations
from backend.tests.factories import NOW, make_activity, make_contact, make_deal, make_organization


def _scenario(conn):
    acme = make_organization(conn, "Acme Corp")
    other = make_organization(conn, "Other Ltd")
    jane = make_contact(conn, "Jane Smith", organization_id=acme)
    sam = make_contact(conn, "Sam Lee", organization_id=acme)
    kim = make_contact(conn, "Kim Park", organization_id=other)
    deal_a = make_deal(conn, "Line upgrade", acme, jane, stage="proposal")
    deal_b = make_deal(conn, "Spare parts", acme, sam, stage="new")
    deal_c = make_deal(conn, "Other deal", other, kim, stage="new")
    make_activity(conn, contact_id=jane, description="Call with Jane")
    make_activity(conn, contact_id=sam, description="Email to Sam")
    make_activity(conn, deal_id=deal_a, description="Deal note")
    move_deal(conn, deal_a, "negotiation", None, NOW)  # adds a stage change entry on deal_a
    return dict(acme=acme, other=other, jane=jane, sam=sam, kim=kim, deal_a=deal_a, deal_b=deal_b, deal_c=deal_c)


def test_deleting_an_organization_keeps_its_contacts_and_deals_without_it(engine):
    with engine.begin() as conn:
        ids = _scenario(conn)
        assert delete_counts(conn, "organization", ids["acme"]) == {"contacts": 2, "deals": 2}
        delete_organization(conn, ids["acme"])
        assert conn.execute(select(organizations.c.id)).scalars().all() == [ids["other"]]
        assert conn.execute(select(contacts.c.organization_id).where(contacts.c.id == ids["jane"])).scalar_one() is None
        assert conn.execute(select(deals.c.organization_id).where(deals.c.id == ids["deal_a"])).scalar_one() is None
        assert (
            conn.execute(select(contacts.c.organization_id).where(contacts.c.id == ids["kim"])).scalar_one()
            == ids["other"]
        )


def test_deleting_a_contact_keeps_its_deals_and_deletes_its_own_activities_only(engine):
    with engine.begin() as conn:
        ids = _scenario(conn)
        assert delete_counts(conn, "contact", ids["jane"]) == {"deals": 1, "activities": 1}
        delete_contact(conn, ids["jane"])
        assert conn.execute(select(deals.c.main_contact_id).where(deals.c.id == ids["deal_a"])).scalar_one() is None
        assert conn.execute(select(deals.c.name).where(deals.c.id == ids["deal_a"])).scalar_one() == "Line upgrade"
        remaining = conn.execute(select(activities.c.description)).scalars().all()
    assert "Call with Jane" not in remaining
    assert "Deal note" in remaining  # the activity on Jane's deal stays
    assert "Moved from Proposal to Negotiation" in remaining  # and so does the stage change


def test_deleting_a_deal_deletes_its_activities_and_stage_changes(engine):
    with engine.begin() as conn:
        ids = _scenario(conn)
        assert delete_counts(conn, "deal", ids["deal_a"]) == {"activities": 2}
        delete_deal(conn, ids["deal_a"])
        descriptions = conn.execute(select(activities.c.description)).scalars().all()
    assert "Deal note" not in descriptions
    assert "Moved from Proposal to Negotiation" not in descriptions
    assert "Call with Jane" in descriptions


def test_deleting_a_deal_closes_the_gap_in_its_column(engine):
    with engine.begin() as conn:
        ids = _scenario(conn)
        extra = make_deal(conn, "Extra", ids["acme"], ids["jane"], stage="new")
        delete_deal(conn, ids["deal_b"])
        positions = conn.execute(
            select(deals.c.id, deals.c.position).where(deals.c.stage == "new").order_by(deals.c.position)
        ).all()
    assert [row.id for row in positions] == [ids["deal_c"], extra]
    assert [row.position for row in positions] == [0, 1]


def test_counts_for_a_contact_with_no_deals_or_activities(engine):
    with engine.begin() as conn:
        lonely = make_contact(conn, "Lonely")
        assert delete_counts(conn, "contact", lonely) == {"deals": 0, "activities": 0}
        assert delete_counts(conn, "organization", make_organization(conn, "Empty")) == {"contacts": 0, "deals": 0}
