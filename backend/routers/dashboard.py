from fastapi import APIRouter

from backend import clock
from backend.db import get_engine
from backend.rules import dashboard

router = APIRouter(prefix="/api", tags=["dashboard"])


@router.get("/dashboard")
def get_dashboard() -> dict:
    with get_engine().connect() as conn:
        return dashboard(conn, clock.now())
