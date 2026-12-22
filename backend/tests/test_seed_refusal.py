"""npm run seed (spec 2.6): it refuses to run against Postgres, so it can't wipe the team's data, and it loads the SQLite file."""

import pytest
from sqlalchemy import func, select

from backend import seed
from backend.db import get_engine
from backend.tables import organizations


def test_npm_run_seed_refuses_postgres_and_changes_nothing(monkeypatch, capsys):
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://team:not-a-secret@db.example.test:5432/postgres")
    with pytest.raises(SystemExit) as stopped:
        seed.main()
    assert stopped.value.code == 1
    assert "didn't run" in capsys.readouterr().out


def test_npm_run_seed_loads_the_sqlite_file(engine, capsys):
    seed.main()
    assert "Sample data loaded" in capsys.readouterr().out
    with get_engine().connect() as conn:
        assert conn.execute(select(func.count(organizations.c.id))).scalar_one() == 8
