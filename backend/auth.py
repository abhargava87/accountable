"""Sign-in (spec 2.9).

The browser signs in with Supabase Auth and sends the person's sign-in token with each request. The backend asks
Supabase who the token belongs to and takes the person from that answer, never from the request. A verified token is
remembered for CACHE_SECONDS, so a busy page doesn't ask Supabase on every call (plan, Risk 4).
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from time import monotonic
from typing import Annotated

import httpx
from fastapi import Header, HTTPException

from backend import config
from backend.db import get_engine
from backend.people import remember

CACHE_SECONDS = 60
TIMEOUT_SECONDS = 5.0
SIGN_IN_REQUIRED = "Sign in to use Accountable."
CANT_REACH = "Accountable can't reach sign-in. Check the internet connection, then try again."
BEARER = {"WWW-Authenticate": "Bearer"}


@dataclass(frozen=True)
class Person:
    id: str
    name: str


# Tests replace this transport, so no request leaves the computer. None means the real network.
_transport: httpx.BaseTransport | None = None
_cache: dict[str, tuple[float, Person]] = {}


def display_name(user: dict) -> str:
    """The name set on the Supabase user (`full_name`). Without one, the part of the email before the @ (spec 2.9)."""
    metadata = user.get("user_metadata") or {}
    full_name = metadata.get("full_name")
    if isinstance(full_name, str) and full_name.strip():
        return full_name.strip()
    email = user.get("email") or ""
    return email.split("@", 1)[0] or str(user["id"])


def _ask_supabase(token: str) -> dict:
    base = config.supabase_url()
    if not base:
        raise HTTPException(status_code=503, detail=CANT_REACH)
    headers = {"apikey": config.supabase_publishable_key(), "Authorization": f"Bearer {token}"}
    try:
        with httpx.Client(transport=_transport, timeout=TIMEOUT_SECONDS) as client:
            response = client.get(f"{base}/auth/v1/user", headers=headers)
    except httpx.HTTPError as error:
        raise HTTPException(status_code=503, detail=CANT_REACH) from error
    if response.status_code in (401, 403):
        raise HTTPException(status_code=401, detail=SIGN_IN_REQUIRED, headers=BEARER)
    if response.status_code != 200:
        raise HTTPException(status_code=503, detail=CANT_REACH)
    return response.json()


def _forget_expired(now: float) -> None:
    for key, (stamp, _person) in list(_cache.items()):
        if now - stamp >= CACHE_SECONDS:
            del _cache[key]


def verify(token: str) -> Person:
    """The person the token belongs to. Refused tokens raise 401; an unreachable Supabase raises 503."""
    key = hashlib.sha256(token.encode()).hexdigest()
    now = monotonic()
    remembered = _cache.get(key)
    if remembered is not None and now - remembered[0] < CACHE_SECONDS:
        return remembered[1]
    user = _ask_supabase(token)
    person = Person(id=str(user["id"]), name=display_name(user))
    _forget_expired(now)
    _cache[key] = (now, person)
    return person


def clear_cache() -> None:
    _cache.clear()


def _bearer_token(authorization: str | None) -> str | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token.strip():
        return None
    return token.strip()


def current_person(authorization: Annotated[str | None, Header()] = None) -> Person:
    """The FastAPI dependency behind every API route except /api/health (spec 3.3)."""
    token = _bearer_token(authorization)
    if token is None:
        raise HTTPException(status_code=401, detail=SIGN_IN_REQUIRED, headers=BEARER)
    person = verify(token)
    with get_engine().begin() as conn:
        remember(conn, person.id, person.name)
    return person
