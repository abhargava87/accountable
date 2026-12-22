"""Migrations (spec 2.6, 3.2): each step runs once, a failed step is rolled back, and later steps can be added."""

import pytest
from sqlalchemy import Column, Integer, MetaData, Table, func, inspect, select

from backend.db import get_engine
from backend.migrations import STEPS, migrate, schema_migrations
from backend.tables import organizations

SCRATCH = MetaData()
first_scratch = Table("first_scratch", SCRATCH, Column("id", Integer, primary_key=True))
second_scratch = Table("second_scratch", SCRATCH, Column("id", Integer, primary_key=True))


def _create_first(conn) -> None:
    first_scratch.create(conn)


def _create_second_then_fail(conn) -> None:
    second_scratch.create(conn)
    raise RuntimeError("the step failed part way")


def test_a_new_database_gets_every_table_once(database_file):
    engine = get_engine()
    assert migrate(engine) == [1]
    with engine.connect() as conn:
        assert conn.execute(select(func.count(organizations.c.id))).scalar_one() == 0
        assert conn.execute(select(schema_migrations.c.version)).scalars().all() == [1]


def test_a_second_run_applies_nothing(database_file):
    engine = get_engine()
    migrate(engine)
    assert migrate(engine) == []


def test_a_failed_step_is_rolled_back_and_the_steps_before_it_stay(database_file):
    engine = get_engine()
    with pytest.raises(RuntimeError, match="part way"):
        migrate(engine, steps=(_create_first, _create_second_then_fail))
    tables = inspect(engine)
    assert tables.has_table("first_scratch") is True
    assert tables.has_table("second_scratch") is False
    with engine.connect() as conn:
        assert conn.execute(select(schema_migrations.c.version)).scalars().all() == [1]


def test_a_step_that_fails_before_it_records_itself_is_not_recorded(database_file):
    engine = get_engine()
    with pytest.raises(RuntimeError):
        migrate(engine, steps=(_create_second_then_fail,))
    assert inspect(engine).has_table("second_scratch") is False
    with engine.connect() as conn:
        assert conn.execute(select(schema_migrations.c.version)).scalars().all() == []


def test_a_step_added_later_runs_on_an_existing_database(database_file):
    engine = get_engine()
    assert migrate(engine) == [1]

    def add_nothing(conn) -> None:
        conn.execute(select(schema_migrations.c.version).limit(1))

    assert migrate(engine, steps=(*STEPS, add_nothing)) == [2]
