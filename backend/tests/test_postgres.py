"""The Postgres path (spec 3.2): the tables in the `accountable` schema, the migrations, the seed and the people table.

These run only when ACCOUNTABLE_TEST_POSTGRES_URL names a throwaway Postgres database on this computer. They are
skipped otherwise, so CI and the ordinary run need no database server. The schema is dropped before and after.
Never point this at the team's Supabase database.
"""

import os

import pytest
from sqlalchemy import inspect, select
from sqlalchemy.schema import DropSchema

from backend.db import SCHEMA, dispose_engines, get_engine
from backend.main import start_database
from backend.migrations import migrate
from backend.people import remember
from backend.tables import organizations, people

POSTGRES_URL = os.environ.get("ACCOUNTABLE_TEST_POSTGRES_URL")

pytestmark = [
    pytest.mark.postgres,
    pytest.mark.skipif(not POSTGRES_URL, reason="Set ACCOUNTABLE_TEST_POSTGRES_URL to a throwaway Postgres database."),
]


@pytest.fixture
def postgres(monkeypatch):
    monkeypatch.setenv("DATABASE_URL", POSTGRES_URL or "")
    dispose_engines()
    engine = get_engine()
    _drop_schema(engine)
    yield engine
    _drop_schema(engine)
    dispose_engines()


def _drop_schema(engine) -> None:
    with engine.begin() as conn:
        conn.execute(DropSchema(SCHEMA, cascade=True, if_exists=True))


def test_the_tables_live_in_the_accountable_schema_and_not_in_public(postgres):
    migrate(postgres)
    tables = inspect(postgres)
    assert "organizations" in tables.get_table_names(schema=SCHEMA)
    assert "organizations" not in tables.get_table_names(schema="public")


def test_a_first_start_migrates_and_seeds_postgres(postgres):
    assert start_database() is True
    with postgres.connect() as conn:
        assert len(conn.execute(select(organizations.c.id)).all()) == 8


def test_the_people_table_is_written_and_read_on_postgres(postgres):
    migrate(postgres)
    with postgres.begin() as conn:
        remember(conn, "user-jane", "Jane Smith")
    with postgres.connect() as conn:
        assert (
            conn.execute(select(people.c.display_name).where(people.c.id == "user-jane")).scalar_one() == "Jane Smith"
        )


def test_the_connection_keeps_no_prepared_statements(postgres):
    migrate(postgres)
    with postgres.connect() as conn:
        assert conn.connection.dbapi_connection.prepare_threshold is None
