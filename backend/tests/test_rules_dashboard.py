"""Dashboard figures (spec 2.4), worked out by hand from a small set of deals so the expected values are visible."""

from datetime import timedelta

from backend.rules import dashboard
from backend.tests.factories import NOW, TODAY, make_activity, make_contact, make_deal, make_organization


def _set_close_and_value(conn, deal_id, close_date, value=None):
    from sqlalchemy import update

    from backend.tables import deals

    values = {"close_date": close_date}
    if value is not None:
        values["value"] = value
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))


def _pipeline(conn):
    org = make_organization(conn)
    contact = make_contact(conn, status="customer")
    ids = {}
    ids["new"] = make_deal(
        conn, "New deal", org, contact, stage="new", value=1000, close_date=TODAY + timedelta(days=20)
    )
    ids["qualified"] = make_deal(
        conn, "Qualified", org, contact, stage="qualified", value=2000, close_date=TODAY + timedelta(days=40)
    )
    ids["proposal"] = make_deal(
        conn, "Proposal", org, contact, stage="proposal", value=3000, close_date=TODAY + timedelta(days=60)
    )
    ids["negotiation"] = make_deal(
        conn, "Negotiation", org, contact, stage="negotiation", value=4000, close_date=TODAY + timedelta(days=80)
    )
    ids["won_now"] = make_deal(conn, "Won this month", org, contact, stage="won", value=5000)
    ids["won_nov"] = make_deal(conn, "Won in November", org, contact, stage="won", value=3000)
    ids["won_old"] = make_deal(conn, "Won last year", org, contact, stage="won", value=9999)
    ids["lost"] = make_deal(conn, "Lost", org, contact, stage="lost", value=7000)
    _set_close_and_value(conn, ids["won_now"], TODAY - timedelta(days=10))
    _set_close_and_value(conn, ids["won_nov"], TODAY - timedelta(days=40))
    _set_close_and_value(conn, ids["won_old"], TODAY - timedelta(days=400))
    _set_close_and_value(conn, ids["lost"], TODAY - timedelta(days=5))
    return ids


def test_open_pipeline_and_expected_revenue_count_only_open_deals(engine, now):
    with engine.begin() as conn:
        _pipeline(conn)
        figures = dashboard(conn, now)
    assert figures["open_pipeline"] == {"count": 4, "value": 10000}
    # New 1,000 at 10% is 100; Qualified 2,000 at 25% is 500; Proposal 3,000 at 50% is 1,500; Negotiation 4,000 at 75% is 3,000.
    assert figures["expected_revenue"] == 5100
    assert [(item["stage"], item["value"], item["count"]) for item in figures["stage_strip"]] == [
        ("new", 1000, 1),
        ("qualified", 2000, 1),
        ("proposal", 3000, 1),
        ("negotiation", 4000, 1),
    ]


def test_won_figures_cover_the_last_12_calendar_months(engine, now):
    with engine.begin() as conn:
        _pipeline(conn)
        figures = dashboard(conn, now)
    assert figures["won_last_12_months"] == {"count": 2, "value": 8000}  # the deal from last year is outside the window
    assert figures["won_this_month"] == {"value": 5000}


def test_monthly_buckets_cover_12_months_with_zero_months(engine, now):
    with engine.begin() as conn:
        _pipeline(conn)
        months = dashboard(conn, now)["monthly"]
    assert len(months) == 12
    assert months[0]["month"] == "2026-01" and months[-1]["month"] == "2026-12"
    assert months[-1] == {"month": "2026-12", "label": "Dec", "revenue_won": 5000, "deals_won": 1}
    assert months[-2] == {"month": "2026-11", "label": "Nov", "revenue_won": 3000, "deals_won": 1}
    assert all(m["revenue_won"] == 0 and m["deals_won"] == 0 for m in months[:-2])


def test_the_window_starts_in_january_when_today_is_december(engine, now):
    with engine.begin() as conn:
        figures = dashboard(conn, now)
    assert [m["label"] for m in figures["monthly"]] == [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
    ]


def test_funnel_counts_won_and_open_deals_at_or_after_each_stage_and_leaves_lost_out(engine, now):
    with engine.begin() as conn:
        _pipeline(conn)
        funnel = dashboard(conn, now)["funnel"]
    by_stage = {item["stage"]: item for item in funnel}
    # All Won (5,000 + 3,000 + 9,999) plus the four open deals (10,000) make 27,999 for New.
    assert by_stage["new"]["value"] == 27999 and by_stage["new"]["count"] == 7
    assert by_stage["qualified"]["value"] == 26999 and by_stage["qualified"]["count"] == 6
    assert by_stage["proposal"]["value"] == 24999 and by_stage["proposal"]["count"] == 5
    assert by_stage["negotiation"]["value"] == 21999 and by_stage["negotiation"]["count"] == 4
    assert by_stage["won"]["value"] == 17999 and by_stage["won"]["count"] == 3
    assert by_stage["new"]["share"] == 100
    assert by_stage["won"]["share"] == round(17999 * 100 / 27999)


def test_follow_ups_are_open_and_due_within_7_days_or_overdue_oldest_first(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn)
        contact = make_contact(conn, "Jane Smith", organization_id=org)
        make_activity(conn, contact_id=contact, description="Overdue call", follow_up_date=TODAY - timedelta(days=2))
        make_activity(conn, contact_id=contact, description="Due in 7", follow_up_date=TODAY + timedelta(days=7))
        make_activity(conn, contact_id=contact, description="Due today", follow_up_date=TODAY)
        make_activity(conn, contact_id=contact, description="Due in 8", follow_up_date=TODAY + timedelta(days=8))
        make_activity(conn, contact_id=contact, description="Done already", follow_up_date=TODAY, done=True)
        make_activity(conn, contact_id=contact, description="No follow-up")
        follow_ups = dashboard(conn, now)["follow_ups"]
    assert [item["description"] for item in follow_ups["items"]] == ["Overdue call", "Due today", "Due in 7"]
    assert follow_ups["count"] == 3
    assert follow_ups["overdue_count"] == 1
    assert follow_ups["items"][0]["overdue"] is True
    assert follow_ups["items"][1]["overdue"] is False


def test_recent_activity_is_newest_first_and_limited_to_ten(engine, now):
    with engine.begin() as conn:
        org = make_organization(conn)
        contact = make_contact(conn, "Jane Smith", organization_id=org)
        for n in range(12):
            make_activity(conn, contact_id=contact, description=f"Entry {n}", occurred_at=now - timedelta(days=n))
        recent = dashboard(conn, now)["recent_activity"]
    assert len(recent) == 10
    assert [item["description"] for item in recent] == [f"Entry {n}" for n in range(10)]
    assert recent[0]["record_type"] == "contact" and recent[0]["record_name"] == "Jane Smith"


def test_recent_activity_includes_stage_changes_with_their_deal(engine, now):
    from backend.rules import move_deal

    with engine.begin() as conn:
        org = make_organization(conn)
        contact = make_contact(conn)
        deal = make_deal(conn, "Upgrade", org, contact, stage="proposal", now=NOW)
        move_deal(conn, deal, "negotiation", None, now)
        first = dashboard(conn, now)["recent_activity"][0]
    assert first["kind"] == "stage_change"
    assert first["description"] == "Moved from Proposal to Negotiation"
    assert (first["record_type"], first["record_name"]) == ("deal", "Upgrade")
