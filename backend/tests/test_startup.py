"""Startup (spec 2.6): migrations run, a first start loads the sample data, and an existing database is left alone."""

import pytest
from sqlalchemy import delete, func, insert, select

from backend import auth
from backend.db import dispose_engines, get_engine
from backend.main import start_database
from backend.migrations import migrate
from backend.tables import activities, contacts, deals, organizations
from backend.tests.conftest import TEST_PERSON
from backend.tests.factories import NOW


def test_a_new_database_is_migrated_and_seeded(database_file):
    assert start_database() is True
    with get_engine().connect() as conn:
        assert conn.execute(select(func.count(organizations.c.id))).scalar_one() == 8


def test_an_existing_database_is_left_alone(database_file):
    start_database()
    engine = get_engine()
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept", created_at=NOW))
    assert start_database() is False
    with engine.connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert "Kept" in names and len(names) == 9


def test_a_later_start_does_not_seed_even_when_the_tables_are_empty(database_file):
    # The sample data loads on the first start only (spec 2.6). Emptying the tables later doesn't bring it back.
    start_database()
    with get_engine().begin() as conn:
        for table in (activities, deals, contacts, organizations):
            conn.execute(delete(table))
    dispose_engines()
    assert start_database() is False
    with get_engine().connect() as conn:
        assert conn.execute(select(func.count(organizations.c.id))).scalar_one() == 0


def test_data_written_by_one_app_instance_is_read_by_the_next_on_the_same_file(database_file):
    start_database()
    with get_engine().begin() as conn:
        conn.execute(insert(organizations).values(name="Written before restart", created_at=NOW))
    dispose_engines()  # a restart: the first instance's connections are gone
    start_database()
    with get_engine().connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert "Written before restart" in names


def test_a_record_saved_through_the_api_is_there_after_a_restart(database_file):
    from fastapi.testclient import TestClient

    from backend.main import app

    app.dependency_overrides[auth.current_person] = lambda: TEST_PERSON
    try:
        with TestClient(app, base_url="http://localhost") as first:
            org = first.post("/api/organizations", json={"name": "Saved before restart"}).json()
        dispose_engines()
        with TestClient(app, base_url="http://localhost") as second:  # a new instance on the same file
            names = [o["name"] for o in second.get("/api/organizations").json()]
            assert org["name"] in names
            assert len(names) == 9  # the sample data plus the new one, and no second seeding
    finally:
        app.dependency_overrides.pop(auth.current_person, None)


def test_migrations_are_recorded_and_not_run_twice(database_file):
    engine = get_engine()
    assert migrate(engine) == [1]
    assert migrate(engine) == []


@pytest.mark.parametrize("missing", ["DATABASE_URL", "ACCOUNTABLE_TIME_ZONE"])
def test_startup_stops_with_a_message_that_names_a_missing_setting(database_file, monkeypatch, missing):
    from backend.config import SettingsError

    monkeypatch.delenv(missing)
    with pytest.raises(SettingsError, match=missing):
        start_database()
