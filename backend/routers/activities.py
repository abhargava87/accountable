from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import select

from backend import clock
from backend.auth import Person, current_person
from backend.db import get_engine
from backend.rules import create_activity, delete_activity, update_activity
from backend.schemas import ActivityIn, ActivityPatch, field_error
from backend.tables import activities, contacts, deals
from backend.views import activity_rows, one

router = APIRouter(prefix="/api/activities", tags=["activities"])
STAGE_CHANGE_LOCKED = "Stage changes can't be edited or deleted."
SignedIn = Annotated[Person, Depends(current_person)]


def _get(conn, activity_id: int) -> dict:
    record = one(activity_rows(conn, activities.c.id == activity_id))
    if record is None:
        raise HTTPException(status_code=404, detail="Activity not found.")
    return record


@router.post("", status_code=201)
def create_activity_route(body: ActivityIn, person: SignedIn) -> dict:
    values = body.model_dump()
    with get_engine().begin() as conn:
        if (
            values["contact_id"] is not None
            and conn.execute(select(contacts.c.id).where(contacts.c.id == values["contact_id"])).first() is None
        ):
            raise field_error("contact_id", "Choose a contact.")
        if (
            values["deal_id"] is not None
            and conn.execute(select(deals.c.id).where(deals.c.id == values["deal_id"])).first() is None
        ):
            raise field_error("deal_id", "Choose a deal.")
        new_id = create_activity(conn, values, clock.now(), by=person.id)
        return _get(conn, new_id)


@router.patch("/{activity_id}")
def update_activity_route(activity_id: int, body: ActivityPatch, person: SignedIn) -> dict:
    changes = body.model_dump(exclude_unset=True)
    with get_engine().begin() as conn:
        row = _get(conn, activity_id)
        if row["kind"] == "stage_change":
            raise HTTPException(status_code=400, detail=STAGE_CHANGE_LOCKED)
        if changes:
            update_activity(conn, activity_id, changes, by=person.id)
        return _get(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity_route(activity_id: int) -> Response:
    with get_engine().begin() as conn:
        row = _get(conn, activity_id)
        if row["kind"] == "stage_change":
            raise HTTPException(status_code=400, detail=STAGE_CHANGE_LOCKED)
        delete_activity(conn, activity_id)
    return Response(status_code=204)
