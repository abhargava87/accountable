from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response

from backend import clock
from backend.auth import Person, current_person
from backend.db import get_engine
from backend.rules import create_deal, delete_deal, deal_timeline, move_deal, update_deal
from backend.schemas import DealIn, DealPatch, MoveIn, field_error
from backend.tables import contacts, deals, organizations
from backend.views import deal_rows, one, timeline_out

router = APIRouter(prefix="/api/deals", tags=["deals"])
SignedIn = Annotated[Person, Depends(current_person)]


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Deal not found.")


def _check_links(conn, organization_id: int | None, main_contact_id: int | None) -> None:
    if (
        organization_id is not None
        and conn.execute(organizations.select().where(organizations.c.id == organization_id)).first() is None
    ):
        raise field_error("organization_id", "Choose an organization.")
    if (
        main_contact_id is not None
        and conn.execute(contacts.select().where(contacts.c.id == main_contact_id)).first() is None
    ):
        raise field_error("main_contact_id", "Choose a main contact.")


def _detail(conn, deal_id: int) -> dict:
    record = one(deal_rows(conn, deals.c.id == deal_id))
    if record is None:
        raise _not_found()
    record["timeline"] = timeline_out(deal_timeline(conn, deal_id))
    return record


@router.get("")
def list_deals() -> list[dict]:
    with get_engine().connect() as conn:
        return deal_rows(conn)


@router.post("", status_code=201)
def create_deal_route(body: DealIn, person: SignedIn) -> dict:
    values = body.model_dump()
    with get_engine().begin() as conn:
        _check_links(conn, values["organization_id"], values["main_contact_id"])
        new_id = create_deal(conn, values, clock.now(), by=person.id)
        return _detail(conn, new_id)


@router.get("/{deal_id}")
def get_deal(deal_id: int) -> dict:
    with get_engine().connect() as conn:
        return _detail(conn, deal_id)


@router.patch("/{deal_id}")
def update_deal_route(deal_id: int, body: DealPatch, person: SignedIn) -> dict:
    changes = body.model_dump(exclude_unset=True)
    with get_engine().begin() as conn:
        if one(deal_rows(conn, deals.c.id == deal_id)) is None:
            raise _not_found()
        _check_links(conn, changes.get("organization_id"), changes.get("main_contact_id"))
        if changes:
            update_deal(conn, deal_id, changes, clock.now(), by=person.id)
        return _detail(conn, deal_id)


@router.post("/{deal_id}/move")
def move_deal_route(deal_id: int, body: MoveIn, person: SignedIn) -> dict:
    with get_engine().begin() as conn:
        if one(deal_rows(conn, deals.c.id == deal_id)) is None:
            raise _not_found()
        move_deal(conn, deal_id, body.stage, body.position, clock.now(), by=person.id)
        return _detail(conn, deal_id)


@router.delete("/{deal_id}", status_code=204)
def remove_deal(deal_id: int) -> Response:
    with get_engine().begin() as conn:
        if one(deal_rows(conn, deals.c.id == deal_id)) is None:
            raise _not_found()
        delete_deal(conn, deal_id)
    return Response(status_code=204)
