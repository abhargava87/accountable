"""The app's notion of "now", in one place so tests can fix it.

It is the time in the team's time zone (ACCOUNTABLE_TIME_ZONE, spec 2.6), without the zone, which is how the times
are stored. "Today" and every date the app shows come from here, never from the computer's or the browser's clock.
"""

from datetime import datetime, timezone

from backend.config import time_zone


def team_time(instant: datetime) -> datetime:
    """An aware instant, shown in the team's zone and without the zone."""
    return instant.astimezone(time_zone()).replace(tzinfo=None, microsecond=0)


def now() -> datetime:
    return team_time(datetime.now(timezone.utc))
