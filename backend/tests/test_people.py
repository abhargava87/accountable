"""The people table (spec 2.9): one row per person, with the name refreshed only when it changes."""

from datetime import timedelta

from sqlalchemy import select

from backend import clock
from backend.people import remember
from backend.tables import people
from backend.tests.factories import NOW


def test_a_new_person_is_stored_with_the_current_time(engine):
    with engine.begin() as conn:
        remember(conn, "user-jane", "Jane Smith")
    with engine.connect() as conn:
        rows = conn.execute(select(people.c.id, people.c.display_name, people.c.updated_at)).all()
    assert rows == [("user-jane", "Jane Smith", NOW)]


def test_an_unchanged_name_is_not_written_again(engine, monkeypatch):
    with engine.begin() as conn:
        remember(conn, "user-jane", "Jane Smith")
    monkeypatch.setattr(clock, "now", lambda: NOW + timedelta(days=1))
    with engine.begin() as conn:
        remember(conn, "user-jane", "Jane Smith")
    with engine.connect() as conn:
        assert conn.execute(select(people.c.updated_at)).scalar_one() == NOW


def test_a_changed_name_is_written_and_the_time_moves_on(engine, monkeypatch):
    with engine.begin() as conn:
        remember(conn, "user-jane", "Jane Smith")
    later = NOW + timedelta(days=1)
    monkeypatch.setattr(clock, "now", lambda: later)
    with engine.begin() as conn:
        remember(conn, "user-jane", "Jane Jones")
    with engine.connect() as conn:
        row = conn.execute(select(people.c.display_name, people.c.updated_at)).one()
    assert (row.display_name, row.updated_at) == ("Jane Jones", later)
