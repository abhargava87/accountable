"""The business rules (spec 2.2 and 2.3): stages, R1 to R8, deletes, timelines and dashboard figures.

The pure functions take the values they need. The functions that touch the database take a
connection and the time of the change, so tests can call them without the HTTP layer.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta

from sqlalchemy import Connection, delete, func, insert, or_, select, update

from backend.tables import activities, contacts, deals, organizations, people

# --- Stages (2.2) -----------------------------------------------------------------------


@dataclass(frozen=True)
class Stage:
    key: str
    label: str
    open: bool
    probability: int


STAGES: tuple[Stage, ...] = (
    Stage("new", "New", True, 10),
    Stage("qualified", "Qualified", True, 25),
    Stage("proposal", "Proposal", True, 50),
    Stage("negotiation", "Negotiation", True, 75),
    Stage("won", "Won", False, 100),
    Stage("lost", "Lost", False, 0),
)
STAGE_BY_KEY: dict[str, Stage] = {stage.key: stage for stage in STAGES}
OPEN_STAGES: tuple[str, ...] = tuple(stage.key for stage in STAGES if stage.open)
FUNNEL_STAGES: tuple[str, ...] = (*OPEN_STAGES, "won")
CONTACT_STATUSES: tuple[str, ...] = ("lead", "qualified", "customer")
ACTIVITY_KINDS: tuple[str, ...] = ("note", "call", "email")
STAGE_CHANGE = "stage_change"
REOPEN_DAYS = 30
NEW_DEAL_CLOSE_DAYS = 30  # an open deal added without a close date (spec 2.1); the form prefills the same date
FOLLOW_UP_WINDOW_DAYS = 7
RECENT_ACTIVITY_LIMIT = 10


def stage_label(key: str) -> str:
    return STAGE_BY_KEY[key].label


def usual_probability(key: str) -> int:
    return STAGE_BY_KEY[key].probability


def is_open(key: str) -> bool:
    return STAGE_BY_KEY[key].open


def stage_change_text(old: str, new: str) -> str:
    return f"Moved from {stage_label(old)} to {stage_label(new)}"


# --- Money and late deals (R7, R8) --------------------------------------------------------


def is_late(stage: str, close_date: date, today: date) -> bool:
    """R7: an open deal whose close date is before today."""
    return is_open(stage) and close_date < today


def expected_revenue_hundredths(value: int, probability: int) -> int:
    """R8: value times probability, kept in hundredths of a dollar so sums stay exact."""
    return value * probability


def dollars_from_hundredths(hundredths: int) -> int:
    """Round a total to whole dollars, halves up. Matches frontend/src/lib/deals.ts."""
    return (hundredths + 50) // 100


# --- Stage changes (R1 to R5) ----------------------------------------------------------------


@dataclass(frozen=True)
class DealState:
    stage: str
    probability: int
    close_date: date


def next_deal_state(
    current: DealState,
    *,
    today: date,
    stage: str | None = None,
    probability: int | None = None,
    close_date: date | None = None,
) -> DealState:
    """The stage, probability and close date after a save.

    R1: a stage change takes the new stage's usual probability, unless the same save sets one.
    R2: a probability set by hand stays until the stage changes.
    R3: moving into Won or Lost sets the close date to today.
    R4: moving out of Won or Lost sets it to 30 days from today, unless the save gives a date.
    """
    if stage is None or stage == current.stage:
        return DealState(
            stage=current.stage,
            probability=current.probability if probability is None else probability,
            close_date=current.close_date if close_date is None else close_date,
        )

    new_probability = usual_probability(stage) if probability is None else probability
    if not is_open(stage):
        new_close = today
    elif not is_open(current.stage):
        new_close = today + timedelta(days=REOPEN_DAYS) if close_date is None else close_date
    else:
        new_close = current.close_date if close_date is None else close_date
    return DealState(stage=stage, probability=new_probability, close_date=new_close)


def becomes_customer(new_stage: str, old_stage: str | None, contact_status: str) -> bool:
    """R5: a move into Won makes the main contact a customer, if they are a lead or qualified."""
    return new_stage == "won" and old_stage != "won" and contact_status in ("lead", "qualified")


# --- Positions (decision 2) -----------------------------------------------------------------


def _column_ids(conn: Connection, stage: str, exclude_id: int | None = None) -> list[int]:
    stmt = select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    if exclude_id is not None:
        stmt = stmt.where(deals.c.id != exclude_id)
    return [row.id for row in conn.execute(stmt)]


def _renumber(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(update(deals).where(deals.c.id == deal_id).values(position=position))


def place_deal(conn: Connection, deal_id: int, stage: str, index: int | None) -> None:
    """Put a deal in a stage at a position (0 is the top; None is the bottom), then renumber both columns."""
    old_stage = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one()
    column = _column_ids(conn, stage, exclude_id=deal_id)
    slot = len(column) if index is None else max(0, min(index, len(column)))
    column.insert(slot, deal_id)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(stage=stage))
    _renumber(conn, column)
    if old_stage != stage:
        _renumber(conn, _column_ids(conn, old_stage))


# --- Activities and timelines (2.4) -------------------------------------------------------


def _stage_change_entry(conn: Connection, deal_id: int, old: str, new: str, now: datetime, by: str | None) -> None:
    """R6: each change of stage adds an entry to the deal's timeline. The entry is added by the person who moved it."""
    conn.execute(
        insert(activities).values(
            kind=STAGE_CHANGE,
            deal_id=deal_id,
            contact_id=None,
            description=stage_change_text(old, new),
            occurred_at=now,
            follow_up_date=None,
            done=False,
            created_by=by,
            updated_by=by,
            created_at=now,
        )
    )


def _promote_contact(
    conn: Connection, contact_id: int | None, new_stage: str, old_stage: str | None, by: str | None
) -> None:
    """R5: the deal's main contact becomes a customer when the deal is won."""
    if contact_id is None:
        return
    status = conn.execute(select(contacts.c.status).where(contacts.c.id == contact_id)).scalar_one_or_none()
    if status is not None and becomes_customer(new_stage, old_stage, status):
        conn.execute(update(contacts).where(contacts.c.id == contact_id).values(status="customer", updated_by=by))


def move_deal(
    conn: Connection, deal_id: int, stage: str, position: int | None, now: datetime, *, by: str | None = None
) -> None:
    """Drag and drop: change stage and/or place the deal, applying R1 to R6. `by` is the person who moved it."""
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().one()
    if stage == row["stage"]:
        conn.execute(update(deals).where(deals.c.id == deal_id).values(updated_by=by))
        place_deal(conn, deal_id, stage, position)
        return
    state = next_deal_state(
        DealState(row["stage"], row["probability"], row["close_date"]), today=now.date(), stage=stage
    )
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            probability=state.probability,
            close_date=state.close_date,
            updated_at=now,
            updated_by=by,
        )
    )
    place_deal(conn, deal_id, stage, position)
    _stage_change_entry(conn, deal_id, row["stage"], stage, now, by)
    _promote_contact(conn, row["main_contact_id"], stage, row["stage"], by)


def create_deal(conn: Connection, values: dict, now: datetime, *, by: str | None = None) -> int:
    """A new deal goes to the bottom of its column. Creating in Won applies R5, and no stage change entry is written.

    An open deal with no close date gets one 30 days out. A closed deal closes today (R3). `by` is who added it.
    """
    stage = values["stage"]
    probability = values.get("probability")
    if probability is None:
        probability = usual_probability(stage)
    if not is_open(stage):
        close_date = now.date()
    elif values["close_date"] is None:
        close_date = now.date() + timedelta(days=NEW_DEAL_CLOSE_DAYS)
    else:
        close_date = values["close_date"]
    position = len(_column_ids(conn, stage))
    deal_id = conn.execute(
        insert(deals)
        .values(
            name=values["name"],
            organization_id=values["organization_id"],
            main_contact_id=values["main_contact_id"],
            stage=stage,
            value=values["value"],
            probability=probability,
            close_date=close_date,
            position=position,
            created_by=by,
            updated_by=by,
            created_at=now,
            updated_at=now,
        )
        .returning(deals.c.id)
    ).scalar_one()
    _promote_contact(conn, values["main_contact_id"], stage, None, by)
    return deal_id


def update_deal(conn: Connection, deal_id: int, changes: dict, now: datetime, *, by: str | None = None) -> None:
    """Edit a deal. A stage change applies R1 to R6. The fields in `changes` are the only ones written."""
    row = conn.execute(select(deals).where(deals.c.id == deal_id)).mappings().one()
    new_stage = changes.get("stage", row["stage"])
    state = next_deal_state(
        DealState(row["stage"], row["probability"], row["close_date"]),
        today=now.date(),
        stage=new_stage,
        probability=changes.get("probability"),
        close_date=changes.get("close_date"),
    )
    values = {k: changes[k] for k in ("name", "organization_id", "main_contact_id", "value") if k in changes}
    values.update(probability=state.probability, close_date=state.close_date, updated_at=now, updated_by=by)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    main_contact = changes.get("main_contact_id", row["main_contact_id"])
    if new_stage != row["stage"]:
        place_deal(conn, deal_id, new_stage, None)
        _stage_change_entry(conn, deal_id, row["stage"], new_stage, now, by)
    _promote_contact(conn, main_contact, new_stage, row["stage"], by)


def create_activity(conn: Connection, values: dict, now: datetime, *, by: str | None = None) -> int:
    return conn.execute(
        insert(activities)
        .values(
            kind=values["kind"],
            contact_id=values.get("contact_id"),
            deal_id=values.get("deal_id"),
            description=values["description"],
            occurred_at=values.get("occurred_at") or now,
            follow_up_date=values.get("follow_up_date"),
            done=values.get("done", False),
            created_by=by,
            updated_by=by,
            created_at=now,
        )
        .returning(activities.c.id)
    ).scalar_one()


def is_stage_change(conn: Connection, activity_id: int) -> bool:
    kind = conn.execute(select(activities.c.kind).where(activities.c.id == activity_id)).scalar_one_or_none()
    return kind == STAGE_CHANGE


def update_activity(conn: Connection, activity_id: int, changes: dict, *, by: str | None = None) -> None:
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**changes, updated_by=by))


def delete_activity(conn: Connection, activity_id: int) -> None:
    conn.execute(delete(activities).where(activities.c.id == activity_id))


def _timeline_rows(conn: Connection, where) -> list[dict]:
    adder = people.alias("added_by")
    stmt = (
        select(activities, deals.c.name.label("deal_name"), adder.c.display_name.label("added_by"))
        .select_from(
            activities.outerjoin(deals, activities.c.deal_id == deals.c.id).outerjoin(
                adder, activities.c.created_by == adder.c.id
            )
        )
        .where(where)
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
    )
    return [dict(row) for row in conn.execute(stmt).mappings()]


def deal_timeline(conn: Connection, deal_id: int) -> list[dict]:
    """A deal's entries, newest first: its activities and its stage changes."""
    return _timeline_rows(conn, activities.c.deal_id == deal_id)


def contact_timeline(conn: Connection, contact_id: int) -> list[dict]:
    """A contact's entries, newest first, including those of the deals where it is the main contact."""
    return _timeline_rows(
        conn,
        or_(activities.c.contact_id == contact_id, deals.c.main_contact_id == contact_id),
    )


# --- Delete rules (2.3) ---------------------------------------------------------------------


def delete_organization(conn: Connection, organization_id: int) -> None:
    conn.execute(update(contacts).where(contacts.c.organization_id == organization_id).values(organization_id=None))
    conn.execute(update(deals).where(deals.c.organization_id == organization_id).values(organization_id=None))
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))


def delete_contact(conn: Connection, contact_id: int) -> None:
    conn.execute(update(deals).where(deals.c.main_contact_id == contact_id).values(main_contact_id=None))
    conn.execute(delete(activities).where(activities.c.contact_id == contact_id))
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))


def delete_deal(conn: Connection, deal_id: int) -> None:
    stage = conn.execute(select(deals.c.stage).where(deals.c.id == deal_id)).scalar_one()
    conn.execute(delete(activities).where(activities.c.deal_id == deal_id))
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    _renumber(conn, _column_ids(conn, stage))


# --- Dashboard figures (2.4) ----------------------------------------------------------------


def _month_start(year: int, month: int) -> date:
    return date(year, month, 1)


def _twelve_months(today: date) -> list[date]:
    """The first day of each of the last 12 calendar months, this month included, oldest first."""
    months = []
    for back in range(11, -1, -1):
        index = today.year * 12 + (today.month - 1) - back
        months.append(_month_start(index // 12, index % 12 + 1))
    return months


def _next_month(start: date) -> date:
    return _month_start(start.year + (start.month // 12), start.month % 12 + 1)


def dashboard(conn: Connection, now: datetime) -> dict:
    today = now.date()
    open_rows = conn.execute(
        select(
            func.count(deals.c.id).label("count"),
            func.coalesce(func.sum(deals.c.value), 0).label("value"),
            func.coalesce(func.sum(deals.c.value * deals.c.probability), 0).label("weighted"),
        ).where(deals.c.stage.in_(OPEN_STAGES))
    ).one()

    strip = []
    for key in OPEN_STAGES:
        row = conn.execute(
            select(
                func.count(deals.c.id).label("count"), func.coalesce(func.sum(deals.c.value), 0).label("value")
            ).where(deals.c.stage == key)
        ).one()
        strip.append({"stage": key, "label": stage_label(key), "count": row.count, "value": row.value})

    twelve = _twelve_months(today)
    window_start, window_end = twelve[0], _next_month(twelve[-1])
    won_window = conn.execute(
        select(func.count(deals.c.id).label("count"), func.coalesce(func.sum(deals.c.value), 0).label("value")).where(
            deals.c.stage == "won", deals.c.close_date >= window_start, deals.c.close_date < window_end
        )
    ).one()
    month_start = _month_start(today.year, today.month)
    won_this_month = conn.execute(
        select(func.coalesce(func.sum(deals.c.value), 0).label("value")).where(
            deals.c.stage == "won", deals.c.close_date >= month_start, deals.c.close_date < _next_month(month_start)
        )
    ).one()

    # Grouped here, not in SQL with a database-specific date function, so the same code runs on SQLite and Postgres.
    monthly_totals: dict[str, tuple[int, int]] = {}
    for close_date, value in conn.execute(
        select(deals.c.close_date, deals.c.value).where(
            deals.c.stage == "won", deals.c.close_date >= window_start, deals.c.close_date < window_end
        )
    ):
        key = close_date.strftime("%Y-%m")
        count, total = monthly_totals.get(key, (0, 0))
        monthly_totals[key] = (count + 1, total + (value or 0))
    monthly = []
    for start in twelve:
        key = start.strftime("%Y-%m")
        count, total = monthly_totals.get(key, (0, 0))
        monthly.append(
            {
                "month": key,
                "label": start.strftime("%b"),
                "revenue_won": total,
                "deals_won": count,
            }
        )

    # Each column counts Won deals and open deals at that stage or later. Lost deals are left out (decision 5).
    funnel_values = {}
    for key in FUNNEL_STAGES:
        included = list(OPEN_STAGES[OPEN_STAGES.index(key) :]) if is_open(key) else []
        included.append("won")
        row = conn.execute(
            select(
                func.count(deals.c.id).label("count"), func.coalesce(func.sum(deals.c.value), 0).label("value")
            ).where(deals.c.stage.in_(included))
        ).one()
        funnel_values[key] = (row.count, row.value)
    new_value = funnel_values["new"][1]
    funnel = []
    for key in FUNNEL_STAGES:
        count, value = funnel_values[key]
        share = round(value * 100 / new_value) if new_value else 0
        funnel.append({"stage": key, "label": stage_label(key), "count": count, "value": value, "share": share})

    follow_up_rows = conn.execute(
        select(
            activities.c.id,
            activities.c.kind,
            activities.c.description,
            activities.c.follow_up_date,
            activities.c.contact_id,
            activities.c.deal_id,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .where(
            activities.c.follow_up_date.is_not(None),
            activities.c.done.is_(False),
            activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_WINDOW_DAYS),
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    ).mappings()
    follow_ups = [_record_entry(row, today) for row in follow_up_rows]

    recent = conn.execute(
        select(
            activities.c.id,
            activities.c.kind,
            activities.c.description,
            activities.c.occurred_at,
            activities.c.contact_id,
            activities.c.deal_id,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .order_by(activities.c.occurred_at.desc(), activities.c.id.desc())
        .limit(RECENT_ACTIVITY_LIMIT)
    ).mappings()

    return {
        "today": today,
        "open_pipeline": {"count": open_rows.count, "value": open_rows.value},
        "expected_revenue": dollars_from_hundredths(open_rows.weighted),
        "stage_strip": strip,
        "won_last_12_months": {"count": won_window.count, "value": won_window.value},
        "won_this_month": {"value": won_this_month.value},
        "follow_ups": {
            "count": len(follow_ups),
            "overdue_count": sum(1 for item in follow_ups if item["overdue"]),
            "items": follow_ups,
        },
        "monthly": monthly,
        "funnel": funnel,
        "recent_activity": [_record_entry(row, today) for row in recent],
    }


def _record_entry(row, today: date) -> dict:
    """A dashboard row for an activity: which record it belongs to, and where it links."""
    on_deal = row["deal_id"] is not None
    entry = {
        "id": row["id"],
        "kind": row["kind"],
        "description": row["description"],
        "record_type": "deal" if on_deal else "contact",
        "record_id": row["deal_id"] if on_deal else row["contact_id"],
        "record_name": row["deal_name"] if on_deal else row["contact_name"],
    }
    if "follow_up_date" in row and row["follow_up_date"] is not None:
        entry["follow_up_date"] = row["follow_up_date"]
        entry["overdue"] = row["follow_up_date"] < today
    if "occurred_at" in row:
        entry["occurred_at"] = row["occurred_at"]
    return entry


# --- Link counts for the delete confirmation (2.3) ------------------------------------------


def _count(conn: Connection, stmt) -> int:
    return conn.execute(stmt).scalar_one()


def delete_counts(conn: Connection, kind: str, record_id: int) -> dict:
    """What deleting a record affects: the linked records that stay, and the ones that are deleted with it."""
    if kind == "organization":
        return {
            "contacts": _count(conn, select(func.count(contacts.c.id)).where(contacts.c.organization_id == record_id)),
            "deals": _count(conn, select(func.count(deals.c.id)).where(deals.c.organization_id == record_id)),
        }
    if kind == "contact":
        return {
            "deals": _count(conn, select(func.count(deals.c.id)).where(deals.c.main_contact_id == record_id)),
            "activities": _count(conn, select(func.count(activities.c.id)).where(activities.c.contact_id == record_id)),
        }
    if kind == "deal":
        return {
            "activities": _count(conn, select(func.count(activities.c.id)).where(activities.c.deal_id == record_id))
        }
    return {}
