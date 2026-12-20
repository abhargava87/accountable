from collections.abc import AsyncGenerator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from backend.config import ALLOWED_HOSTS
from backend.db import get_engine, is_new_database
from backend.routers import activities, contacts, dashboard, deals, organizations, stages
from backend.seed import reset


def start_database() -> bool:
    """Create and fill a new database with the sample data. An existing database is left alone (2.6)."""
    engine = get_engine()
    if not is_new_database(engine):
        return False
    reset(engine)
    return True


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    start_database()
    yield


app = FastAPI(title="Accountable", lifespan=lifespan)
app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(ALLOWED_HOSTS))
app.include_router(stages.router)
app.include_router(dashboard.router)
app.include_router(organizations.router)
app.include_router(contacts.router)
app.include_router(deals.router)
app.include_router(activities.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
