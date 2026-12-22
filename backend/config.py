"""Settings from the repo's .env file and from environment variables (spec 2.6).

A variable set in the environment wins over .env. The tests and the end-to-end run set every setting they use, so
they never depend on the .env on this computer (spec 2.8).
"""

from __future__ import annotations

import os
from functools import lru_cache
from pathlib import Path
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

REPO_ROOT = Path(__file__).resolve().parent.parent
ENV_FILE = REPO_ROOT / ".env"
DEFAULT_BACKEND_PORT = 8000
LOCAL_HOSTS = ("localhost", "127.0.0.1")


class SettingsError(RuntimeError):
    """A setting is missing or wrong. The app stops at startup with this message."""


def _parse_env_file(path: Path) -> dict[str, str]:
    values: dict[str, str] = {}
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        key = key.removeprefix("export ").strip()
        value = value.strip()
        if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
            value = value[1:-1]
        values[key] = value
    return values


@lru_cache(maxsize=4)
def _file_values(path: str, modified: int) -> dict[str, str]:
    # The modification time is part of the key, so an edited .env is read again.
    return _parse_env_file(Path(path))


def _dotenv() -> dict[str, str]:
    try:
        modified = ENV_FILE.stat().st_mtime_ns
    except FileNotFoundError:
        return {}
    return _file_values(str(ENV_FILE), modified)


def value(name: str) -> str | None:
    """The setting's value: the environment first, then .env. An empty string counts as set."""
    found = os.environ.get(name)
    if found is not None:
        return found
    return _dotenv().get(name)


def require(name: str) -> str:
    found = value(name)
    if not found:
        raise SettingsError(f"{name} isn't set. Add it to .env (see .env.example).")
    return found


def database_url() -> str:
    return require("DATABASE_URL")


def supabase_url() -> str:
    return (value("SUPABASE_URL") or "").rstrip("/")


def supabase_publishable_key() -> str:
    return value("SUPABASE_PUBLISHABLE_KEY") or ""


def time_zone() -> ZoneInfo:
    """The team's time zone (spec 2.6). Every date and time the app shows uses it."""
    name = require("ACCOUNTABLE_TIME_ZONE")
    try:
        return ZoneInfo(name)
    except (ZoneInfoNotFoundError, ValueError) as error:
        raise SettingsError(f"ACCOUNTABLE_TIME_ZONE '{name}' isn't a time zone name, such as Europe/London.") from error


def allowed_hosts() -> tuple[str, ...]:
    """The host names the API answers (spec 2.6, 2.8). Render's own host name is added when Render sets it."""
    hosts = list(LOCAL_HOSTS)
    render_host = value("RENDER_EXTERNAL_HOSTNAME")
    if render_host:
        hosts.append(render_host)
    return tuple(hosts)


def backend_port() -> int:
    return int(value("ACCOUNTABLE_BACKEND_PORT") or DEFAULT_BACKEND_PORT)


def validate() -> None:
    """Check the settings the app can't start without. Called at startup, so a mistake shows at once."""
    database_url()
    time_zone()
