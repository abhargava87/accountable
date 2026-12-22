"""GET /api/me (spec 2.9, 2.6): the signed-in person's name, and the team's today and now."""

import pytest

from backend.tests.conftest import TEST_PERSON

pytestmark = pytest.mark.api


def test_me_gives_the_name_and_the_team_day_and_time(client):
    response = client.get("/api/me")
    assert response.status_code == 200
    assert response.json() == {"name": TEST_PERSON.name, "today": "2026-12-16", "now": "2026-12-16T10:30"}


def test_me_refuses_a_request_with_no_sign_in(anonymous_client):
    response = anonymous_client.get("/api/me")
    assert response.status_code == 401
