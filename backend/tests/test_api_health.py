import pytest
from fastapi.testclient import TestClient

from backend.main import app

pytestmark = pytest.mark.api


def test_health_reports_ok():
    response = TestClient(app, base_url="http://localhost").get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
