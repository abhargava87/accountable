"""Schema migrations, run when the app starts (spec 2.6, 3.2).

Each step is a function that takes a connection and changes the schema, written in SQLAlchemy Core. A step runs once,
in its own transaction, and is recorded in `schema_migrations`. A step that fails is rolled back, and the steps before
it stay applied. To change the schema, append a step; never edit one that has run.
"""

from __future__ import annotations

from collections.abc import Callable, Sequence

from sqlalchemy import Column, Connection, DateTime, Engine, Integer, Table, insert, select
from sqlalchemy.schema import CreateSchema

from backend import clock
from backend.db import SCHEMA
from backend.tables import metadata

Step = Callable[[Connection], None]

schema_migrations = Table(
    "schema_migrations",
    metadata,
    Column("version", Integer, primary_key=True),
    Column("applied_at", DateTime, nullable=False),
)


def _create_tables(conn: Connection) -> None:
    metadata.create_all(conn)


# The steps in order. Step 1 creates every table the app uses.
STEPS: tuple[Step, ...] = (_create_tables,)
FIRST_STEP = 1


def _ensure_schema(conn: Connection) -> None:
    if conn.dialect.name == "postgresql":
        conn.execute(CreateSchema(SCHEMA, if_not_exists=True))


def migrate(engine: Engine, steps: Sequence[Step] = STEPS) -> list[int]:
    """Apply the steps that haven't run yet. Returns the numbers of the steps applied by this call."""
    with engine.begin() as conn:
        _ensure_schema(conn)
        schema_migrations.create(conn, checkfirst=True)
    with engine.connect() as conn:
        done = set(conn.execute(select(schema_migrations.c.version)).scalars())
    applied: list[int] = []
    for number, step in enumerate(steps, start=1):
        if number in done:
            continue
        with engine.begin() as conn:
            step(conn)
            conn.execute(insert(schema_migrations).values(version=number, applied_at=clock.now()))
        applied.append(number)
    return applied
