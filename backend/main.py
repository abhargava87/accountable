"""The FastAPI app (spec 2.6, 2.8, 3.3).

At startup the migrations run, and a first start loads the sample data. Every API route except /api/health needs a
signed-in person (spec 2.9). When the frontend has been built, this app serves it too, as it does on Render.
"""

from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend import config
from backend.auth import current_person
from backend.db import get_engine
from backend.migrations import FIRST_STEP, migrate
from backend.routers import activities, contacts, dashboard, deals, me, organizations, search, stages
from backend.seed import is_empty, reset

FRONTEND_DIST = config.REPO_ROOT / "frontend" / "dist"


def start_database() -> bool:
    """Apply the pending migrations. On the first start, when the tables are empty, load the sample data (spec 2.6)."""
    config.validate()
    engine = get_engine()
    applied = migrate(engine)
    if FIRST_STEP in applied and is_empty(engine):
        reset(engine)
        return True
    return False


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    start_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(config.allowed_hosts()))


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


for router in (
    me.router,
    stages.router,
    dashboard.router,
    organizations.router,
    contacts.router,
    deals.router,
    activities.router,
    search.router,
):
    app.include_router(router, dependencies=[Depends(current_person)])


def _file_in_dist(path: str) -> Path | None:
    root = FRONTEND_DIST.resolve()
    candidate = (root / path).resolve()
    if candidate.is_file() and candidate.is_relative_to(root):
        return candidate
    return None


@app.get("/{path:path}", include_in_schema=False)
def frontend(path: str) -> FileResponse:
    """The built app: a file from dist, or index.html, so a page reloaded at /deals/12 still opens (spec 2.8).

    It is registered last, so every API route is matched first. An unknown API path gets a 404, not the app.
    """
    if path == "api" or path.startswith("api/"):
        raise HTTPException(status_code=404, detail="Not found.")
    file = _file_in_dist(path) or _file_in_dist("index.html")
    if file is None:
        raise HTTPException(status_code=404, detail="Not found.")
    return FileResponse(file)
