"""The sample data (spec 2.5): its counts, its variety, its dates, and the reset."""

from datetime import datetime, timedelta

from sqlalchemy import func, select

from backend.rules import STAGE_CHANGE, dashboard, is_late, usual_probability
from backend.seed import reset
from backend.tables import activities, contacts, deals, organizations
from backend.tests.factories import NOW, TODAY


def _counts(conn):
    return {
        "organizations": conn.execute(select(func.count(organizations.c.id))).scalar_one(),
        "contacts": conn.execute(select(func.count(contacts.c.id))).scalar_one(),
        "deals": conn.execute(select(func.count(deals.c.id))).scalar_one(),
    }


def test_the_reset_creates_about_8_organizations_20_contacts_and_25_deals(engine):
    counts = reset(engine, now=NOW)
    with engine.connect() as conn:
        assert _counts(conn) == {"organizations": 8, "contacts": 20, "deals": 25}
    assert counts["organizations"] == 8


def test_the_sample_covers_every_stage_status_and_industry_spread(engine):
    reset(engine, now=NOW)
    with engine.connect() as conn:
        stages = set(conn.execute(select(deals.c.stage)).scalars())
        statuses = set(conn.execute(select(contacts.c.status)).scalars())
        industries = set(conn.execute(select(organizations.c.industry)).scalars())
    assert stages == {"new", "qualified", "proposal", "negotiation", "won", "lost"}
    assert statuses == {"lead", "qualified", "customer"}
    assert len(industries) >= 5


def test_the_sample_has_won_and_lost_deals_in_the_last_12_months_with_stage_changes(engine):
    reset(engine, now=NOW)
    with engine.connect() as conn:
        won = conn.execute(select(deals).where(deals.c.stage == "won")).mappings().all()
        lost = conn.execute(select(deals).where(deals.c.stage == "lost")).mappings().all()
        assert 9 <= len(won) <= 11
        assert len(lost) == 3
        assert all(TODAY - timedelta(days=330) <= deal["close_date"] <= TODAY for deal in won + lost)
        for deal in won + lost:
            entries = conn.execute(
                select(func.count(activities.c.id)).where(
                    activities.c.deal_id == deal["id"], activities.c.kind == STAGE_CHANGE
                )
            ).scalar_one()
            assert entries >= 1


def test_the_sample_has_open_deals_closing_soon_and_three_late_deals(engine):
    reset(engine, now=NOW)
    with engine.connect() as conn:
        open_deals = (
            conn.execute(select(deals).where(deals.c.stage.in_(["new", "qualified", "proposal", "negotiation"])))
            .mappings()
            .all()
        )
    closing_soon = [d for d in open_deals if TODAY <= d["close_date"] <= TODAY + timedelta(days=90)]
    late = [d for d in open_deals if is_late(d["stage"], d["close_date"], TODAY)]
    assert len(closing_soon) >= 6
    assert len(late) == 3


def test_the_sample_has_follow_ups_due_overdue_and_done(engine):
    reset(engine, now=NOW)
    with engine.connect() as conn:
        open_follow_ups = (
            conn.execute(
                select(activities.c.follow_up_date).where(
                    activities.c.follow_up_date.is_not(None), activities.c.done.is_(False)
                )
            )
            .scalars()
            .all()
        )
        done = conn.execute(select(func.count(activities.c.id)).where(activities.c.done.is_(True))).scalar_one()
    due_soon = [d for d in open_follow_ups if TODAY <= d <= TODAY + timedelta(days=7)]
    overdue = [d for d in open_follow_ups if d < TODAY]
    assert len(due_soon) == 4
    assert len(overdue) == 2
    assert done >= 3


def test_the_dates_follow_the_day_the_reset_runs(engine):
    reset(engine, now=NOW)
    later = NOW + timedelta(days=60)
    reset(engine, now=later)
    with engine.connect() as conn:
        figures = dashboard(conn, later)
    assert figures["today"] == later.date()
    assert figures["follow_ups"]["count"] >= 1


def test_every_deal_has_its_stages_usual_probability_r1(engine):
    reset(engine, now=NOW)
    with engine.connect() as conn:
        rows = conn.execute(select(deals.c.stage, deals.c.probability)).all()
    assert all(probability == usual_probability(stage) for stage, probability in rows)


def test_every_won_deals_contact_is_a_customer_r5(engine):
    reset(engine, now=NOW)
    with engine.connect() as conn:
        statuses = (
            conn.execute(
                select(contacts.c.status)
                .join(deals, deals.c.main_contact_id == contacts.c.id)
                .where(deals.c.stage == "won")
            )
            .scalars()
            .all()
        )
    assert statuses and all(status == "customer" for status in statuses)


def test_the_reset_works_while_a_connection_is_held_open(engine):
    reset(engine, now=NOW)
    with engine.connect() as held:
        assert held.execute(select(func.count(deals.c.id))).scalar_one() == 25
        # The read is finished, as the app finishes each request, so the connection holds no lock on SQLite.
        held.commit()
        reset(engine, now=NOW)
        assert _counts(held) == {"organizations": 8, "contacts": 20, "deals": 25}


def test_the_reset_empties_records_added_since_the_last_reset(engine):
    reset(engine, now=NOW)
    from sqlalchemy import insert

    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Extra", created_at=datetime(2026, 1, 1)))
    reset(engine, now=NOW)
    with engine.connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert "Extra" not in names and len(names) == 8


def test_no_entry_is_dated_after_the_reset_time_even_early_in_the_day(engine):
    # A reset at 10:30 must not date a stage change at 14:00 (the seed's usual hour for moves).
    early = datetime(2026, 12, 16, 10, 30)
    reset(engine, now=early)
    with engine.connect() as conn:
        latest = conn.execute(select(func.max(activities.c.occurred_at))).scalar_one()
        stage_changes = conn.execute(
            select(func.count(activities.c.id)).where(activities.c.occurred_at > early)
        ).scalar_one()
    assert latest <= early
    assert stage_changes == 0
