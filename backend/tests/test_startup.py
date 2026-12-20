"""Startup (spec 2.6): a new database is created and seeded, and an existing one is left alone."""

from sqlalchemy import func, insert, select

from backend.db import dispose_engines, get_engine, is_new_database
from backend.main import start_database
from backend.tables import organizations
from backend.tests.factories import NOW


def test_a_new_database_is_created_and_seeded(database_file):
    assert start_database() is True
    engine = get_engine()
    with engine.connect() as conn:
        assert conn.execute(select(func.count(organizations.c.id))).scalar_one() == 8


def test_an_existing_database_is_left_alone(database_file):
    start_database()
    engine = get_engine()
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept", created_at=NOW))
    assert is_new_database(engine) is False
    assert start_database() is False
    with engine.connect() as conn:
        names = conn.execute(select(organizations.c.name)).scalars().all()
    assert "Kept" in names and len(names) == 9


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

    with TestClient(app, base_url="http://localhost") as first:
        org = first.post("/api/organizations", json={"name": "Saved before restart"}).json()
    dispose_engines()
    with TestClient(app, base_url="http://localhost") as second:  # a new instance on the same file
        names = [o["name"] for o in second.get("/api/organizations").json()]
        assert org["name"] in names
        assert len(names) == 9  # the sample data plus the new one, and no second seeding
