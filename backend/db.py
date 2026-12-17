"""The engine for the SQLite file, and checks on whether the database is new."""

from sqlalchemy import Engine, create_engine, inspect
from sqlalchemy.engine import URL

from backend.config import database_path

_engines: dict[str, Engine] = {}


def get_engine() -> Engine:
    """One engine per database file, so tests can point the app at their own file."""
    path = database_path()
    key = str(path)
    if key not in _engines:
        path.parent.mkdir(parents=True, exist_ok=True)
        url = URL.create("sqlite", database=str(path))
        _engines[key] = create_engine(url, connect_args={"check_same_thread": False, "timeout": 30})
    return _engines[key]


def dispose_engines() -> None:
    for engine in _engines.values():
        engine.dispose()
    _engines.clear()


def is_new_database(engine: Engine) -> bool:
    """A database is new when the file has no tables yet (no file, or an empty one)."""
    return not inspect(engine).get_table_names()
