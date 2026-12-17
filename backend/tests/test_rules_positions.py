"""Positions within a column (decision 2): drops renumber the column, and positions run 0 to n-1 with no gaps."""

from sqlalchemy import select

from backend.rules import move_deal
from backend.tables import deals
from backend.tests.factories import NOW, make_contact, make_deal, make_organization


def _column(conn, stage):
    rows = conn.execute(
        select(deals.c.id, deals.c.position).where(deals.c.stage == stage).order_by(deals.c.position)
    ).all()
    assert [row.position for row in rows] == list(range(len(rows)))  # no gaps
    return [row.id for row in rows]


def _four_new_deals(conn):
    org = make_organization(conn)
    contact = make_contact(conn)
    return [make_deal(conn, f"Deal {n}", org, contact, stage="new", now=NOW) for n in range(4)]


def test_a_new_deal_goes_to_the_bottom_of_its_column(engine):
    with engine.begin() as conn:
        ids = _four_new_deals(conn)
    with engine.connect() as conn:
        assert _column(conn, "new") == ids


def test_moving_to_the_top_of_a_column(engine):
    with engine.begin() as conn:
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, d, "new", 0, NOW)
        assert _column(conn, "new") == [d, a, b, c]


def test_moving_to_the_middle_of_a_column(engine):
    with engine.begin() as conn:
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, a, "new", 2, NOW)
        assert _column(conn, "new") == [b, c, a, d]


def test_moving_to_the_bottom_of_a_column(engine):
    with engine.begin() as conn:
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, a, "new", None, NOW)
        assert _column(conn, "new") == [b, c, d, a]


def test_moving_within_a_column_keeps_the_order_for_the_rest(engine):
    with engine.begin() as conn:
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, c, "new", 0, NOW)
        assert _column(conn, "new") == [c, a, b, d]


def test_moving_to_an_empty_column_puts_the_deal_first(engine):
    with engine.begin() as conn:
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, b, "qualified", None, NOW)
        assert _column(conn, "qualified") == [b]
        assert _column(conn, "new") == [a, c, d]


def test_moving_between_columns_renumbers_both_and_keeps_the_drop_position(engine):
    with engine.begin() as conn:
        org = make_organization(conn)
        contact = make_contact(conn)
        x = make_deal(conn, "X", org, contact, stage="qualified", now=NOW)
        y = make_deal(conn, "Y", org, contact, stage="qualified", now=NOW)
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, b, "qualified", 1, NOW)
        assert _column(conn, "qualified") == [x, b, y]
        assert _column(conn, "new") == [a, c, d]


def test_a_position_past_the_end_lands_at_the_bottom(engine):
    with engine.begin() as conn:
        a, b, c, d = _four_new_deals(conn)
        move_deal(conn, a, "new", 99, NOW)
        assert _column(conn, "new") == [b, c, d, a]


def test_a_drop_to_another_column_uses_the_stage_probability(engine):
    with engine.begin() as conn:
        a, *_rest = _four_new_deals(conn)
        move_deal(conn, a, "proposal", 0, NOW)
        probability = conn.execute(select(deals.c.probability).where(deals.c.id == a)).scalar_one()
    assert probability == 50  # the stage's usual probability (R1)
