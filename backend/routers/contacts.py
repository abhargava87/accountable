from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import insert, update

from backend import clock
from backend.auth import Person, current_person
from backend.db import get_engine
from backend.rules import contact_timeline, delete_contact
from backend.schemas import ContactIn, ContactPatch, field_error
from backend.tables import contacts, deals, organizations
from backend.views import contact_rows, deal_rows, one, timeline_out

router = APIRouter(prefix="/api/contacts", tags=["contacts"])
SignedIn = Annotated[Person, Depends(current_person)]


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Contact not found.")


def _check_organization(conn, organization_id: int | None) -> None:
    if organization_id is None:
        return
    if conn.execute(organizations.select().where(organizations.c.id == organization_id)).first() is None:
        raise field_error("organization_id", "Choose an organization.")


@router.get("")
def list_contacts() -> list[dict]:
    with get_engine().connect() as conn:
        return contact_rows(conn)


@router.post("", status_code=201)
def create_contact(body: ContactIn, person: SignedIn) -> dict:
    values = body.model_dump()
    with get_engine().begin() as conn:
        _check_organization(conn, values["organization_id"])
        new_id = conn.execute(
            insert(contacts)
            .values(**values, created_by=person.id, updated_by=person.id, created_at=clock.now())
            .returning(contacts.c.id)
        ).scalar_one()
        return contact_rows(conn, contacts.c.id == new_id)[0]


@router.get("/{contact_id}")
def get_contact(contact_id: int) -> dict:
    with get_engine().connect() as conn:
        record = one(contact_rows(conn, contacts.c.id == contact_id))
        if record is None:
            raise _not_found()
        record["deals"] = deal_rows(conn, deals.c.main_contact_id == contact_id)
        record["timeline"] = timeline_out(contact_timeline(conn, contact_id))
        return record


@router.patch("/{contact_id}")
def update_contact(contact_id: int, body: ContactPatch, person: SignedIn) -> dict:
    changes = body.model_dump(exclude_unset=True)
    with get_engine().begin() as conn:
        if one(contact_rows(conn, contacts.c.id == contact_id)) is None:
            raise _not_found()
        _check_organization(conn, changes.get("organization_id"))
        if changes:
            conn.execute(update(contacts).where(contacts.c.id == contact_id).values(**changes, updated_by=person.id))
        return contact_rows(conn, contacts.c.id == contact_id)[0]


@router.delete("/{contact_id}", status_code=204)
def remove_contact(contact_id: int) -> Response:
    with get_engine().begin() as conn:
        if one(contact_rows(conn, contacts.c.id == contact_id)) is None:
            raise _not_found()
        delete_contact(conn, contact_id)
    return Response(status_code=204)
