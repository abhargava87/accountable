"""The engine for the database named by DATABASE_URL: Postgres on Supabase, or a SQLite file for the tests (spec 2.6, 3.2).

On Postgres the tables live in the `accountable` schema. Supabase's Data API serves only the public schema, so the
tables are not reachable through it with the publishable key that the browser holds (plan, Risk 1).
"""

from __future__ import annotations

from pathlib import Path

from sqlalchemy import Engine, create_engine, event
from sqlalchemy.engine import make_url

from backend.config import REPO_ROOT, database_url

SCHEMA = "accountable"
_engines: dict[str, Engine] = {}


def get_engine() -> Engine:
    """One engine per DATABASE_URL, so tests can point the app at their own database."""
    url_text = database_url()
    if url_text not in _engines:
        _engines[url_text] = _create_engine(url_text)
    return _engines[url_text]


def _create_engine(url_text: str) -> Engine:
    url = make_url(url_text)
    if url.get_backend_name() == "sqlite":
        return _sqlite_engine(url)
    engine = create_engine(
        url,
        pool_pre_ping=True,
        execution_options={"schema_translate_map": {None: SCHEMA}},
    )
    # Supabase's transaction pooler can't reuse server-side prepared statements, so psycopg keeps none.
    event.listen(engine, "connect", _no_prepared_statements)
    return engine


def _sqlite_engine(url) -> Engine:
    database = url.database or ""
    if database and database != ":memory:":
        path = Path(database)
        if not path.is_absolute():
            path = REPO_ROOT / path
        path.parent.mkdir(parents=True, exist_ok=True)
        url = url.set(database=str(path))
    engine = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})
    # Python's sqlite3 commits a table change as soon as it runs, so a failed migration step couldn't be rolled back.
    # With autocommit off, every change waits for the commit, as it does on Postgres (spec 3.2).
    event.listen(engine, "connect", _sqlite_transactions)
    return engine


def _sqlite_transactions(dbapi_connection, _record) -> None:
    dbapi_connection.autocommit = False


def _no_prepared_statements(dbapi_connection, _record) -> None:
    dbapi_connection.prepare_threshold = None


def dispose_engines() -> None:
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()
