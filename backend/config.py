"""Settings from environment variables, with defaults for a local run."""

import os
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DATABASE = "data/accountable.db"
DEFAULT_BACKEND_PORT = 8000


def database_path() -> Path:
    """The SQLite file. A relative path is taken from the repo root."""
    value = os.environ.get("ACCOUNTABLE_DB_PATH", DEFAULT_DATABASE)
    path = Path(value)
    return path if path.is_absolute() else REPO_ROOT / path


def backend_port() -> int:
    return int(os.environ.get("ACCOUNTABLE_BACKEND_PORT", DEFAULT_BACKEND_PORT))
