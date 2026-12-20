"""The API answers only localhost and 127.0.0.1 (spec 2.6), so a web page under another host name can't read the data."""

import pytest

pytestmark = pytest.mark.api


@pytest.mark.parametrize("host", ["localhost:8000", "127.0.0.1:8000", "localhost"])
def test_the_api_answers_localhost_and_127_0_0_1(client, host):
    response = client.get("/api/health", headers={"Host": host})
    assert response.status_code == 200


@pytest.mark.parametrize("host", ["evil.example", "evil.example:8000", "localhost.evil.example"])
def test_the_api_refuses_any_other_host_name_and_gives_no_data(client, host):
    client.post("/api/contacts", json={"name": "Private Person"})
    response = client.get("/api/contacts", headers={"Host": host})
    assert response.status_code == 400
    assert "Private Person" not in response.text
