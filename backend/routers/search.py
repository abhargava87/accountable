"""Search from the top bar (spec 2.10): the organizations, contacts and deals whose own name contains the text.

Matching is done in Python with casefold(), so "école" finds "ÉCOLE" on SQLite and on Postgres alike. A team's records
are few, and the list routes already return every row, so every name is read. "%" and "_" are plain characters here.
Linked names don't count: a contact is found by its own name, not by its organization's.
"""

from fastapi import APIRouter, Query
from sqlalchemy import Connection, Table, select

from backend.db import get_engine
from backend.tables import contacts, deals, organizations

router = APIRouter(prefix="/api", tags=["search"])
GROUPS: tuple[tuple[str, Table], ...] = (("organizations", organizations), ("contacts", contacts), ("deals", deals))


def _matches(conn: Connection, table: Table, needle: str) -> list[dict[str, object]]:
    rows = conn.execute(select(table.c.id, table.c.name)).all()
    found = [{"id": row.id, "name": row.name} for row in rows if needle in row.name.casefold()]
    return sorted(found, key=lambda match: str(match["name"]).casefold())


@router.get("/search")
def search(q: str = Query(default="")) -> dict[str, list[dict[str, object]]]:
    """The matches for q, grouped as organizations, contacts and deals. A blank q finds nothing."""
    needle = q.strip().casefold()
    if not needle:
        return {name: [] for name, _ in GROUPS}
    with get_engine().connect() as conn:
        return {name: _matches(conn, table, needle) for name, table in GROUPS}
