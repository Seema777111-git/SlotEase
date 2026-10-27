from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import get_db
from app.main import app


def test_health_ok(client: TestClient) -> None:
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json() == {"status": "ok", "database": "ok"}


def test_health_reports_database_down() -> None:
    dead = create_engine(
        "postgresql+psycopg://x:x@127.0.0.1:1/x", connect_args={"connect_timeout": 1}
    )
    session = sessionmaker(bind=dead)()
    app.dependency_overrides[get_db] = lambda: session
    try:
        res = TestClient(app).get("/health")
    finally:
        app.dependency_overrides.clear()
        session.close()
    assert res.status_code == 503
    assert res.json()["database"] == "down"


def test_unknown_route_uses_error_shape(client: TestClient) -> None:
    res = client.get("/nope")
    assert res.status_code == 404
    assert res.json()["error"] == "NOT_FOUND"
