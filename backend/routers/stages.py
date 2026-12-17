from fastapi import APIRouter

from backend.rules import STAGES

router = APIRouter(prefix="/api", tags=["stages"])


@router.get("/stages")
def list_stages() -> list[dict]:
    return [
        {"key": stage.key, "label": stage.label, "open": stage.open, "probability": stage.probability}
        for stage in STAGES
    ]
