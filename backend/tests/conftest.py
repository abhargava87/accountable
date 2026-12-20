"""Shared test setup: a fresh database file for each test, and a fixed "now".

Every test gets its own SQLite file under pytest's tmp_path, so tests never touch data/.
"""

from collections.abc import Iterator
from datetime import date, datetime

import pytest
from sqlalchemy import Engine

from backend import clock
from backend.db import dispose_engines, get_engine
from backend.tables import metadata

# A fixed moment for every rule test. Dates in the tests are worked out from this.
NOW = datetime(2026, 12, 16, 10, 30)
TODAY: date = NOW.date()


@pytest.fixture(autouse=True)
def database_file(tmp_path, monkeypatch) -> Iterator[None]:
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(tmp_path / "accountable.db"))
    monkeypatch.setattr(clock, "now", lambda: NOW)  # the app's "now" is fixed for every test
    yield
    dispose_engines()


@pytest.fixture
def engine(database_file) -> Engine:
    """An empty database with the tables created, and no sample data."""
    engine = get_engine()
    metadata.create_all(engine)
    return engine


@pytest.fixture
def now() -> datetime:
    return NOW


@pytest.fixture
def today() -> date:
    return TODAY


@pytest.fixture
def client(engine):
    """The API on an empty database. Startup (which seeds a new database) is tested separately."""
    from fastapi.testclient import TestClient

    from backend.main import app

    # The host the app is reached at. The app answers only localhost and 127.0.0.1 (config.ALLOWED_HOSTS).
    return TestClient(app, base_url="http://localhost")


def messages(response) -> dict[str, str]:
    """Map each field in a 422 response to its message, in FastAPI's standard shape."""
    return {error["loc"][-1]: error["msg"] for error in response.json()["detail"]}
