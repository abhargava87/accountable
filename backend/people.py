"""The names of the people who have signed in (spec 2.9).

Records store only a Supabase user id in `created_by` and `updated_by`. This table gives each id its display name, so
a record can say "Added by Jane Smith". The name is refreshed on each signed-in request, so a change made in Supabase
shows on the person's next request.
"""

from __future__ import annotations

from sqlalchemy import Connection, insert, select, update

from backend import clock
from backend.tables import people


def remember(conn: Connection, user_id: str, name: str) -> None:
    """Store the person's name, or update it if it has changed. Writes nothing when the name is already current."""
    current = conn.execute(select(people.c.display_name).where(people.c.id == user_id)).scalar_one_or_none()
    if current == name:
        return
    if current is None:
        conn.execute(insert(people).values(id=user_id, display_name=name, updated_at=clock.now()))
    else:
        conn.execute(update(people).where(people.c.id == user_id).values(display_name=name, updated_at=clock.now()))
