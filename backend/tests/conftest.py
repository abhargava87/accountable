"""Shared test setup: a fresh database file for each test, a fixed "now", and no network.

Every test gets its own SQLite file under pytest's tmp_path, so tests never touch data/. The settings come from
the test, not from the .env on this computer: the .env file is pointed at a path that doesn't exist (spec 2.8).
No test may reach a host other than this computer (the socket guard below). Supabase is never called.
"""

from collections.abc import Iterator
from datetime import date, datetime
import socket

import pytest
from sqlalchemy import Engine

from backend import auth, clock, config
from backend.db import dispose_engines, get_engine
from backend.people import remember
from backend.tables import metadata

# A fixed moment for every rule test. Dates in the tests are worked out from this.
NOW = datetime(2026, 12, 16, 10, 30)
TODAY: date = NOW.date()
TEST_PERSON = auth.Person(id="test-user", name="Test User")
LOCAL_ADDRESSES = ("127.0.0.1", "::1", "localhost")
# The real clock, kept before the autouse fixture below replaces it, for the tests of the clock itself.
REAL_CLOCK_NOW = clock.now


@pytest.fixture(autouse=True)
def database_file(tmp_path, monkeypatch) -> Iterator[None]:
    monkeypatch.setattr(config, "ENV_FILE", tmp_path / "no-such.env")
    monkeypatch.setenv("DATABASE_URL", f"sqlite:///{tmp_path / 'accountable.db'}")
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", "")
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "Pacific/Auckland")
    monkeypatch.delenv("RENDER_EXTERNAL_HOSTNAME", raising=False)
    monkeypatch.setattr(clock, "now", lambda: NOW)  # the app's "now" is fixed for every test
    monkeypatch.setattr(auth, "_transport", None)
    auth.clear_cache()
    yield
    auth.clear_cache()
    dispose_engines()


@pytest.fixture(autouse=True)
def no_network(monkeypatch) -> None:
    """Fail any test that tries to connect to a host other than this computer."""
    real_connect = socket.socket.connect

    def guarded(self, address):
        host = address[0] if isinstance(address, tuple) else address
        if host not in LOCAL_ADDRESSES and not str(host).startswith("/"):
            raise AssertionError(f"A test tried to reach {host}. Tests never leave this computer (spec 2.8).")
        return real_connect(self, address)

    monkeypatch.setattr(socket.socket, "connect", guarded)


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
    """The API on an empty database, signed in as TEST_PERSON. Startup (which seeds a new database) is tested apart."""
    from fastapi.testclient import TestClient

    from backend.main import app

    def signed_in_as_test_person() -> auth.Person:
        with get_engine().begin() as conn:
            remember(conn, TEST_PERSON.id, TEST_PERSON.name)
        return TEST_PERSON

    app.dependency_overrides[auth.current_person] = signed_in_as_test_person
    try:
        # The host the app is reached at. The app answers only localhost and 127.0.0.1 (config.allowed_hosts).
        yield TestClient(app, base_url="http://localhost")
    finally:
        app.dependency_overrides.pop(auth.current_person, None)


@pytest.fixture
def anonymous_client(engine):
    """The API with no override, so every request must carry a valid sign-in (spec 2.9)."""
    from fastapi.testclient import TestClient

    from backend.main import app

    return TestClient(app, base_url="http://localhost")


def messages(response) -> dict[str, str]:
    """Map each field in a 422 response to its message, in FastAPI's standard shape."""
    return {error["loc"][-1]: error["msg"] for error in response.json()["detail"]}
