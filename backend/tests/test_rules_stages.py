"""R1 to R6 and the stage table (spec 2.2). Pure rules are tested directly; the database ones use a connection."""

from datetime import timedelta

import pytest
from sqlalchemy import select

from backend.rules import (
    STAGE_CHANGE,
    STAGES,
    DealState,
    becomes_customer,
    dollars_from_hundredths,
    expected_revenue_hundredths,
    is_late,
    move_deal,
    next_deal_state,
    update_deal,
    usual_probability,
)
from backend.tables import activities, contacts
from backend.tests.factories import NOW, TODAY, make_contact, make_deal, make_organization


def test_the_stage_table_has_the_usual_probabilities():
    assert [(s.key, s.open, s.probability) for s in STAGES] == [
        ("new", True, 10),
        ("qualified", True, 25),
        ("proposal", True, 50),
        ("negotiation", True, 75),
        ("won", False, 100),
        ("lost", False, 0),
    ]
    assert usual_probability("proposal") == 50


def test_r1_a_stage_change_sets_the_stages_usual_probability():
    state = next_deal_state(DealState("new", 10, TODAY + timedelta(days=30)), today=TODAY, stage="proposal")
    assert state.probability == 50


def test_r1_a_probability_set_in_the_same_save_wins():
    state = next_deal_state(
        DealState("new", 10, TODAY + timedelta(days=30)), today=TODAY, stage="proposal", probability=65
    )
    assert state.probability == 65


def test_r2_a_probability_set_by_hand_stays_without_a_stage_change():
    state = next_deal_state(DealState("proposal", 65, TODAY), today=TODAY, probability=65)
    assert state == DealState("proposal", 65, TODAY)
    state = next_deal_state(DealState("proposal", 65, TODAY), today=TODAY, close_date=TODAY + timedelta(days=5))
    assert state.probability == 65


@pytest.mark.parametrize("closed_stage", ["won", "lost"])
def test_r3_closing_sets_the_close_date_to_today_whatever_came_with_the_move(closed_stage):
    state = next_deal_state(
        DealState("negotiation", 75, TODAY + timedelta(days=40)),
        today=TODAY,
        stage=closed_stage,
        close_date=TODAY + timedelta(days=90),
    )
    assert state.close_date == TODAY


def test_r4_reopening_sets_the_close_date_to_30_days_out():
    state = next_deal_state(DealState("won", 100, TODAY), today=TODAY, stage="proposal")
    assert state.close_date == TODAY + timedelta(days=30)
    assert state.probability == 50


def test_r4_reopening_keeps_a_close_date_given_in_the_same_save():
    given = TODAY + timedelta(days=12)
    state = next_deal_state(DealState("lost", 0, TODAY), today=TODAY, stage="new", close_date=given)
    assert state.close_date == given


def test_moving_between_open_stages_keeps_the_expected_close_date():
    expected = TODAY + timedelta(days=40)
    state = next_deal_state(DealState("new", 10, expected), today=TODAY, stage="qualified")
    assert state.close_date == expected


def test_r5_a_win_turns_a_lead_or_qualified_contact_into_a_customer_only():
    assert becomes_customer("won", "negotiation", "lead")
    assert becomes_customer("won", "proposal", "qualified")
    assert becomes_customer("won", None, "lead")  # created straight into Won
    assert not becomes_customer("won", "won", "lead")  # already won
    assert not becomes_customer("won", "lost", "customer")  # never turns a customer back
    assert not becomes_customer("lost", "negotiation", "lead")
    assert not becomes_customer("proposal", "new", "lead")


def test_r5_applies_to_a_deal_moved_into_won_in_the_database(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn, "Acme")
        contact = make_contact(conn, "Jane", status="lead", organization_id=org)
        deal = make_deal(conn, "Line upgrade", org, contact, stage="negotiation", now=now)
        move_deal(conn, deal, "won", None, now)
        status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact)).scalar_one()
    assert status == "customer"


def test_r5_applies_to_a_deal_created_in_won(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn, "Acme")
        contact = make_contact(conn, "Jane", status="qualified")
        make_deal(conn, "Quick win", org, contact, stage="won", now=now)
        status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact)).scalar_one()
    assert status == "customer"


def test_r5_leaves_a_customer_alone_when_a_deal_is_lost(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn, "Acme")
        contact = make_contact(conn, "Jane", status="customer")
        deal = make_deal(conn, "Renewal", org, contact, stage="negotiation", now=now)
        move_deal(conn, deal, "lost", None, now)
        status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact)).scalar_one()
    assert status == "customer"


def test_r6_each_stage_change_adds_one_entry_and_a_plain_save_adds_none(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn, "Acme")
        contact = make_contact(conn, "Jane")
        deal = make_deal(conn, "Upgrade", org, contact, stage="new", now=now)
        assert _entries(conn, deal) == []  # creating adds none
        update_deal(conn, deal, {"value": 9000}, now)
        assert _entries(conn, deal) == []  # a save without a stage change adds none
        move_deal(conn, deal, "qualified", None, now)
        update_deal(conn, deal, {"stage": "proposal"}, now)
        assert _entries(conn, deal) == [
            "Moved from New to Qualified",
            "Moved from Qualified to Proposal",
        ]
        rows = conn.execute(select(activities).where(activities.c.deal_id == deal)).mappings().all()
    assert all(row["kind"] == STAGE_CHANGE for row in rows)
    assert all(row["occurred_at"] == NOW for row in rows)


def test_r6_creating_a_deal_in_won_adds_no_entry(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn, "Acme")
        contact = make_contact(conn, "Jane")
        deal = make_deal(conn, "Quick win", org, contact, stage="won", now=now)
        assert _entries(conn, deal) == []


def test_r7_a_deal_is_late_only_when_open_and_before_today():
    assert is_late("new", TODAY - timedelta(days=1), TODAY)
    assert not is_late("new", TODAY, TODAY)  # due today is not late
    assert not is_late("won", TODAY - timedelta(days=30), TODAY)
    assert not is_late("lost", TODAY - timedelta(days=30), TODAY)


def test_r8_expected_revenue_adds_up_unrounded_then_rounds_the_total():
    # 1,000 at 10% is 100; 2,000 at 25% is 500; 333 at 50% is 166.5. The total is 766.5, which rounds to 767.
    total = (
        expected_revenue_hundredths(1000, 10)
        + expected_revenue_hundredths(2000, 25)
        + expected_revenue_hundredths(333, 50)
    )
    assert dollars_from_hundredths(total) == 767
    assert dollars_from_hundredths(expected_revenue_hundredths(1, 49)) == 0  # 0.49 rounds down
    assert dollars_from_hundredths(expected_revenue_hundredths(1, 50)) == 1  # 0.50 rounds up


def _entries(conn, deal_id):
    rows = conn.execute(
        select(activities.c.description)
        .where(activities.c.deal_id == deal_id, activities.c.kind == STAGE_CHANGE)
        .order_by(activities.c.id)
    )
    return [row.description for row in rows]
