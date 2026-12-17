"""The app's notion of "now", in one place so tests can fix it. Local time, as the spec requires."""

from datetime import datetime


def now() -> datetime:
    return datetime.now().replace(microsecond=0)
