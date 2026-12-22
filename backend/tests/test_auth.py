"""Sign-in on the backend (spec 2.9). Supabase is replaced by a mock transport, so no test calls it."""

import httpx
import pytest
from fastapi import HTTPException
from sqlalchemy import select

from backend import auth, config
from backend.db import get_engine
from backend.tables import people

SUPABASE = "https://team.example.test"
PUBLISHABLE_KEY = "sb_publishable_test"


def supabase(users: dict[str, dict], calls: list[httpx.Request]) -> httpx.MockTransport:
    """A stand-in for Supabase's /auth/v1/user: the user for a known token, 401 for any other."""

    def handler(request: httpx.Request) -> httpx.Response:
        calls.append(request)
        assert request.url.path == "/auth/v1/user"
        token = request.headers["authorization"].removeprefix("Bearer ")
        if token in users:
            return httpx.Response(200, json=users[token])
        return httpx.Response(401, json={"msg": "invalid JWT"})

    return httpx.MockTransport(handler)


JANE = {
    "id": "user-jane",
    "email": "jane.smith@example.test",
    "user_metadata": {"full_name": "Jane Smith"},
}
NO_NAME = {"id": "user-kim", "email": "kim.lee@example.test", "user_metadata": {}}


@pytest.fixture
def team(monkeypatch):
    """Point the backend at the stand-in Supabase. Returns the list of requests it receives."""
    monkeypatch.setenv("SUPABASE_URL", SUPABASE)
    monkeypatch.setenv("SUPABASE_PUBLISHABLE_KEY", PUBLISHABLE_KEY)
    calls: list[httpx.Request] = []
    users = {"good-jane": JANE, "good-kim": NO_NAME}
    monkeypatch.setattr(auth, "_transport", supabase(users, calls))
    return calls


def test_the_name_is_full_name_and_otherwise_the_part_of_the_email_before_the_at():
    assert auth.display_name(JANE) == "Jane Smith"
    assert auth.display_name(NO_NAME) == "kim.lee"
    assert auth.display_name({"id": "x", "email": "  ", "user_metadata": {"full_name": "  Ana  "}}) == "Ana"


def test_a_valid_token_gives_the_person_and_sends_the_publishable_key(team):
    person = auth.verify("good-jane")
    assert person == auth.Person(id="user-jane", name="Jane Smith")
    request = team[0]
    assert request.headers["apikey"] == PUBLISHABLE_KEY
    assert request.headers["authorization"] == "Bearer good-jane"


def test_a_refused_token_gives_401_with_a_bearer_challenge(team):
    with pytest.raises(HTTPException) as refused:
        auth.verify("expired-token")
    assert refused.value.status_code == 401
    assert refused.value.headers == {"WWW-Authenticate": "Bearer"}


def test_an_unreachable_supabase_gives_503_with_the_sign_in_message(monkeypatch, team):
    def unreachable(request: httpx.Request) -> httpx.Response:
        raise httpx.ConnectError("no route to host", request=request)

    monkeypatch.setattr(auth, "_transport", httpx.MockTransport(unreachable))
    with pytest.raises(HTTPException) as failed:
        auth.verify("good-jane")
    assert failed.value.status_code == 503
    assert failed.value.detail == "Accountable can't reach sign-in. Check the internet connection, then try again."


def test_a_missing_supabase_address_is_reported_as_unreachable(monkeypatch):
    monkeypatch.setenv("SUPABASE_URL", "")
    with pytest.raises(HTTPException) as failed:
        auth.verify("good-jane")
    assert failed.value.status_code == 503


def test_a_verified_token_is_remembered_for_sixty_seconds_then_asked_again(team, monkeypatch):
    clock_now = [1000.0]
    monkeypatch.setattr(auth, "monotonic", lambda: clock_now[0])
    auth.verify("good-jane")
    clock_now[0] += 59
    auth.verify("good-jane")
    assert len(team) == 1
    clock_now[0] += 2
    auth.verify("good-jane")
    assert len(team) == 2


def test_a_refused_token_is_not_remembered(team):
    for _ in range(2):
        with pytest.raises(HTTPException):
            auth.verify("expired-token")
    assert len(team) == 2


def test_no_sign_in_header_is_refused_without_calling_supabase(anonymous_client, team):
    response = anonymous_client.get("/api/stages")
    assert response.status_code == 401
    assert response.json() == {"detail": "Sign in to use Accountable."}
    assert team == []


@pytest.mark.parametrize("header", ["Basic good-jane", "Bearer", "Bearer    ", "good-jane"])
def test_a_malformed_sign_in_header_is_refused(anonymous_client, team, header):
    response = anonymous_client.get("/api/stages", headers={"Authorization": header})
    assert response.status_code == 401
    assert team == []


def test_a_valid_token_on_a_route_remembers_the_person_by_name(anonymous_client, team):
    response = anonymous_client.get("/api/stages", headers={"Authorization": "Bearer good-jane"})
    assert response.status_code == 200
    with get_engine().connect() as conn:
        row = conn.execute(select(people.c.id, people.c.display_name)).one()
    assert (row.id, row.display_name) == ("user-jane", "Jane Smith")


def test_a_name_changed_in_supabase_shows_on_the_next_request(anonymous_client, monkeypatch):
    calls: list[httpx.Request] = []
    renamed = {"id": "user-jane", "email": "jane.smith@example.test", "user_metadata": {"full_name": "Jane Jones"}}
    monkeypatch.setenv("SUPABASE_URL", SUPABASE)
    monkeypatch.setattr(auth, "_transport", supabase({"good-jane": JANE}, calls))
    anonymous_client.get("/api/stages", headers={"Authorization": "Bearer good-jane"})
    monkeypatch.setattr(auth, "_transport", supabase({"good-jane": renamed}, calls))
    auth.clear_cache()
    anonymous_client.get("/api/stages", headers={"Authorization": "Bearer good-jane"})
    with get_engine().connect() as conn:
        assert conn.execute(select(people.c.display_name)).scalar_one() == "Jane Jones"


def test_the_suite_cannot_reach_a_real_supabase(monkeypatch):
    # An address with no name, so no DNS lookup happens first. The test guard must stop the connection.
    monkeypatch.setenv("SUPABASE_URL", "https://203.0.113.10")
    with pytest.raises(AssertionError, match="tried to reach 203.0.113.10"):
        auth.verify("good-jane")


def test_settings_are_read_when_the_request_is_made(monkeypatch, team):
    monkeypatch.setenv("SUPABASE_URL", "https://other.example.test/")
    auth.clear_cache()
    auth.verify("good-jane")
    assert team[-1].url.host == "other.example.test"
    assert config.supabase_url() == "https://other.example.test"
