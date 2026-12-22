from typing import Annotated

from fastapi import APIRouter, Depends

from backend import clock
from backend.auth import Person, current_person

router = APIRouter(prefix="/api", tags=["me"])


@router.get("/me")
def get_me(person: Annotated[Person, Depends(current_person)]) -> dict[str, str]:
    """The signed-in person's name, and the team's today and now (spec 2.6). The browser takes its dates from here."""
    now = clock.now()
    return {"name": person.name, "today": now.date().isoformat(), "now": now.isoformat(timespec="minutes")}
