"""Settings from environment variables, with defaults for a local run."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATABASE = "data/accountable.db"
DEFAULT_BACKEND_PORT = 8000
# Only these host names reach the API (spec 2.6). Any other Host header gets a 400, so a web page under another
# host name can't read or change the data through this machine (DNS rebinding).
ALLOWED_HOSTS = ("localhost", "127.0.0.1")


def database_path() -> Path:
    """The SQLite file. A relative path is taken from the repo root."""
    value = os.environ.get("ACCOUNTABLE_DB_PATH", DEFAULT_DATABASE)
    path = Path(value)
    return path if path.is_absolute() else REPO_ROOT / path


def backend_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_BACKEND_PORT", DEFAULT_BACKEND_PORT))
