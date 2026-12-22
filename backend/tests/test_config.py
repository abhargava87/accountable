"""Settings (spec 2.6): .env is read, the environment wins, and a missing or wrong setting is named at startup."""

from datetime import datetime, timezone

import pytest

from backend import config
from backend.config import SettingsError
from backend.db import get_engine
from backend.tests.conftest import REAL_CLOCK_NOW


def _planted_env(tmp_path, text: str):
    path = tmp_path / "planted.env"
    path.write_text(text, encoding="utf-8")
    return path


def test_values_are_read_from_the_env_file_when_the_environment_has_none(tmp_path, monkeypatch):
    monkeypatch.setattr(
        config,
        "ENV_FILE",
        _planted_env(
            tmp_path, "# a comment\nSUPABASE_URL='https://team.example.test/'\nexport SUPABASE_PUBLISHABLE_KEY=sb_key\n"
        ),
    )
    monkeypatch.delenv("SUPABASE_URL")
    monkeypatch.delenv("SUPABASE_PUBLISHABLE_KEY")
    assert config.supabase_url() == "https://team.example.test"
    assert config.supabase_publishable_key() == "sb_key"


def test_an_environment_variable_wins_over_the_env_file(tmp_path, monkeypatch):
    monkeypatch.setattr(config, "ENV_FILE", _planted_env(tmp_path, "SUPABASE_URL=https://file.example.test\n"))
    monkeypatch.setenv("SUPABASE_URL", "https://environment.example.test")
    assert config.supabase_url() == "https://environment.example.test"


def test_a_planted_env_file_with_a_supabase_address_does_not_change_the_database_the_suite_uses(tmp_path, monkeypatch):
    # The suite sets DATABASE_URL itself (conftest), so a .env with the team's Postgres can't send a test there.
    monkeypatch.setattr(
        config,
        "ENV_FILE",
        _planted_env(tmp_path, "DATABASE_URL=postgresql+psycopg://team:secret@db.supabase.example:5432/postgres\n"),
    )
    assert get_engine().dialect.name == "sqlite"


def test_a_missing_database_url_is_named_in_the_error(monkeypatch):
    monkeypatch.delenv("DATABASE_URL")
    with pytest.raises(SettingsError, match="DATABASE_URL isn't set"):
        config.database_url()


def test_a_time_zone_that_doesnt_exist_is_refused_with_an_example(monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TIME_ZONE", "Mars/Olympus")
    with pytest.raises(SettingsError, match="Europe/London"):
        config.time_zone()


def test_the_render_host_name_is_allowed_when_render_sets_it(monkeypatch):
    assert config.allowed_hosts() == ("localhost", "127.0.0.1")
    monkeypatch.setenv("RENDER_EXTERNAL_HOSTNAME", "accountable-team.onrender.com")
    assert config.allowed_hosts() == ("localhost", "127.0.0.1", "accountable-team.onrender.com")


def test_the_team_zone_decides_today_not_the_computers_zone():
    # 20:00 UTC on 21 December is already 22 December in Auckland (UTC+13 in December).
    from backend import clock

    instant = datetime(2026, 12, 21, 20, 0, tzinfo=timezone.utc)
    assert clock.team_time(instant) == datetime(2026, 12, 22, 9, 0)


def test_now_is_the_current_time_in_the_team_zone():
    from zoneinfo import ZoneInfo

    expected = datetime.now(ZoneInfo("Pacific/Auckland")).replace(tzinfo=None)
    assert abs(REAL_CLOCK_NOW() - expected).total_seconds() < 5
