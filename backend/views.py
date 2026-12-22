"""Read side of the API: the rows the frontend gets for lists, detail pages and timelines (spec 3.3).

Every record and timeline entry carries `added_by`: the display name of the person who added it, or null (spec 2.1).
The name comes from a join on `people`, so a list still takes one query.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import Connection, func, select

from backend.tables import activities, contacts, deals, organizations, people

_main_contact = contacts.alias("main_contact")


def _adder():
    return people.alias("added_by")


def _contact_count_for_org():
    return select(func.count(contacts.c.id)).where(contacts.c.organization_id == organizations.c.id).scalar_subquery()


def _deal_count_for_org():
    return select(func.count(deals.c.id)).where(deals.c.organization_id == organizations.c.id).scalar_subquery()


def _deal_count_for_contact():
    return select(func.count(deals.c.id)).where(deals.c.main_contact_id == contacts.c.id).scalar_subquery()


def _activity_count_for_contact():
    return select(func.count(activities.c.id)).where(activities.c.contact_id == contacts.c.id).scalar_subquery()


def _activity_count_for_deal():
    return select(func.count(activities.c.id)).where(activities.c.deal_id == deals.c.id).scalar_subquery()


def organization_rows(conn: Connection, where=None) -> list[dict[str, Any]]:
    adder = _adder()
    stmt = (
        select(
            organizations,
            adder.c.display_name.label("added_by"),
            _contact_count_for_org().label("contact_count"),
            _deal_count_for_org().label("deal_count"),
        )
        .select_from(organizations.outerjoin(adder, organizations.c.created_by == adder.c.id))
        .order_by(organizations.c.id)
    )
    if where is not None:
        stmt = stmt.where(where)
    return [organization_out(row) for row in conn.execute(stmt).mappings()]


def contact_rows(conn: Connection, where=None) -> list[dict[str, Any]]:
    adder = _adder()
    stmt = (
        select(
            contacts,
            organizations.c.name.label("organization_name"),
            adder.c.display_name.label("added_by"),
            _deal_count_for_contact().label("deal_count"),
            _activity_count_for_contact().label("activity_count"),
        )
        .select_from(
            contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id).outerjoin(
                adder, contacts.c.created_by == adder.c.id
            )
        )
        .order_by(contacts.c.id)
    )
    if where is not None:
        stmt = stmt.where(where)
    return [contact_out(row) for row in conn.execute(stmt).mappings()]


def deal_rows(conn: Connection, where=None) -> list[dict[str, Any]]:
    adder = _adder()
    stmt = (
        select(
            deals,
            organizations.c.name.label("organization_name"),
            _main_contact.c.name.label("main_contact_name"),
            adder.c.display_name.label("added_by"),
            _activity_count_for_deal().label("activity_count"),
        )
        .select_from(
            deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id)
            .outerjoin(_main_contact, deals.c.main_contact_id == _main_contact.c.id)
            .outerjoin(adder, deals.c.created_by == adder.c.id)
        )
        .order_by(deals.c.id)
    )
    if where is not None:
        stmt = stmt.where(where)
    return [deal_out(row) for row in conn.execute(stmt).mappings()]


def activity_rows(conn: Connection, where=None) -> list[dict[str, Any]]:
    adder = _adder()
    stmt = (
        select(activities, adder.c.display_name.label("added_by"))
        .select_from(activities.outerjoin(adder, activities.c.created_by == adder.c.id))
        .order_by(activities.c.id)
    )
    if where is not None:
        stmt = stmt.where(where)
    return [activity_out(row) for row in conn.execute(stmt).mappings()]


def organization_out(row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "website": row["website"],
        "industry": row["industry"],
        "notes": row["notes"],
        "contact_count": row["contact_count"],
        "deal_count": row["deal_count"],
        "added_by": row["added_by"],
    }


def _link(row_id, name) -> dict[str, Any] | None:
    return None if row_id is None else {"id": row_id, "name": name}


def contact_out(row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "email": row["email"],
        "phone": row["phone"],
        "job_title": row["job_title"],
        "status": row["status"],
        "organization": _link(row["organization_id"], row["organization_name"]),
        "deal_count": row["deal_count"],
        "activity_count": row["activity_count"],
        "added_by": row["added_by"],
    }


def deal_out(row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "name": row["name"],
        "stage": row["stage"],
        "value": row["value"],
        "probability": row["probability"],
        "close_date": row["close_date"],
        "position": row["position"],
        "organization": _link(row["organization_id"], row["organization_name"]),
        "main_contact": _link(row["main_contact_id"], row["main_contact_name"]),
        "activity_count": row["activity_count"],
        "added_by": row["added_by"],
    }


def timeline_out(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [
        {
            "id": row["id"],
            "kind": row["kind"],
            "description": row["description"],
            "occurred_at": row["occurred_at"],
            "follow_up_date": row["follow_up_date"],
            "done": row["done"],
            "contact_id": row["contact_id"],
            "deal_id": row["deal_id"],
            "deal_name": row["deal_name"],
            "added_by": row["added_by"],
        }
        for row in rows
    ]


def activity_out(row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "kind": row["kind"],
        "description": row["description"],
        "occurred_at": row["occurred_at"],
        "follow_up_date": row["follow_up_date"],
        "done": row["done"],
        "contact_id": row["contact_id"],
        "deal_id": row["deal_id"],
        "added_by": row["added_by"],
    }


def one(rows: list[dict[str, Any]]) -> dict[str, Any] | None:
    return rows[0] if rows else None


def exists(conn: Connection, table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None
