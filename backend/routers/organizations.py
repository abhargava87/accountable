from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import insert, update

from backend import clock
from backend.auth import Person, current_person
from backend.db import get_engine
from backend.rules import delete_organization
from backend.schemas import OrganizationIn, OrganizationPatch
from backend.tables import contacts, deals, organizations
from backend.views import contact_rows, deal_rows, one, organization_rows

router = APIRouter(prefix="/api/organizations", tags=["organizations"])
SignedIn = Annotated[Person, Depends(current_person)]


def _not_found() -> HTTPException:
    return HTTPException(status_code=404, detail="Organization not found.")


@router.get("")
def list_organizations() -> list[dict]:
    with get_engine().connect() as conn:
        return organization_rows(conn)


@router.post("", status_code=201)
def create_organization(body: OrganizationIn, person: SignedIn) -> dict:
    with get_engine().begin() as conn:
        new_id = conn.execute(
            insert(organizations)
            .values(
                **body.model_dump(),
                created_by=person.id,
                updated_by=person.id,
                created_at=clock.now(),
            )
            .returning(organizations.c.id)
        ).scalar_one()
        return organization_rows(conn, organizations.c.id == new_id)[0]


@router.get("/{organization_id}")
def get_organization(organization_id: int) -> dict:
    with get_engine().connect() as conn:
        record = one(organization_rows(conn, organizations.c.id == organization_id))
        if record is None:
            raise _not_found()
        record["contacts"] = contact_rows(conn, contacts.c.organization_id == organization_id)
        record["deals"] = deal_rows(conn, deals.c.organization_id == organization_id)
        return record


@router.patch("/{organization_id}")
def update_organization(organization_id: int, body: OrganizationPatch, person: SignedIn) -> dict:
    with get_engine().begin() as conn:
        if one(organization_rows(conn, organizations.c.id == organization_id)) is None:
            raise _not_found()
        changes = body.model_dump(exclude_unset=True)
        if changes:
            conn.execute(
                update(organizations)
                .where(organizations.c.id == organization_id)
                .values(**changes, updated_by=person.id)
            )
        return organization_rows(conn, organizations.c.id == organization_id)[0]


@router.delete("/{organization_id}", status_code=204)
def remove_organization(organization_id: int) -> Response:
    with get_engine().begin() as conn:
        if one(organization_rows(conn, organizations.c.id == organization_id)) is None:
            raise _not_found()
        delete_organization(conn, organization_id)
    return Response(status_code=204)
