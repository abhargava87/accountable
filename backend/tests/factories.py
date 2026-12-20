"""Helpers that create records through the rules, for tests. Times and dates come from conftest's fixed NOW."""

from datetime import datetime, timedelta

from sqlalchemy import Connection, insert

from backend.rules import create_activity, create_deal
from backend.tables import contacts, organizations

NOW = datetime(2026, 12, 16, 10, 30)
TODAY = NOW.date()


def make_organization(conn: Connection, name: str = "Acme Corp", industry: str | None = None) -> int:
    return conn.execute(
        insert(organizations).values(name=name, industry=industry, created_at=NOW).returning(organizations.c.id)
    ).scalar_one()


def make_contact(
    conn: Connection,
    name: str = "Jane Smith",
    status: str = "lead",
    organization_id: int | None = None,
    email: str | None = None,
) -> int:
    return conn.execute(
        insert(contacts)
        .values(name=name, status=status, organization_id=organization_id, email=email, created_at=NOW)
        .returning(contacts.c.id)
    ).scalar_one()


def make_deal(
    conn: Connection,
    name: str,
    organization_id: int,
    main_contact_id: int,
    *,
    stage: str = "new",
    value: int = 10000,
    probability: int | None = None,
    close_date=None,
    now: datetime = NOW,
) -> int:
    return create_deal(
        conn,
        {
            "name": name,
            "organization_id": organization_id,
            "main_contact_id": main_contact_id,
            "stage": stage,
            "value": value,
            "probability": probability,
            "close_date": close_date or (now.date() + timedelta(days=30)),
        },
        now,
    )


def make_activity(
    conn: Connection,
    *,
    kind: str = "note",
    contact_id: int | None = None,
    deal_id: int | None = None,
    description: str = "Note",
    occurred_at: datetime = NOW,
    follow_up_date=None,
    done: bool = False,
) -> int:
    return create_activity(
        conn,
        {
            "kind": kind,
            "contact_id": contact_id,
            "deal_id": deal_id,
            "description": description,
            "occurred_at": occurred_at,
            "follow_up_date": follow_up_date,
            "done": done,
        },
        NOW,
    )
