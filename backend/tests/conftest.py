from collections.abc import Generator
from datetime import date, datetime, timedelta
from pathlib import Path

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import create_engine, text
from sqlalchemy.orm import Session, sessionmaker

from alembic import command
from app.auth import security
from app.config import settings
from app.database import get_db
from app.main import app
from tests.factories import IST

if not settings.TEST_DATABASE_URL:
    raise RuntimeError("TEST_DATABASE_URL is not set")

TEST_URL = settings.TEST_DATABASE_URL
security.BCRYPT_ROUNDS = 4  # production uses 12; tests only need valid hashes
settings.RATE_LIMIT_ENABLED = False  # turned on only by the rate-limit tests
test_engine = create_engine(TEST_URL, pool_pre_ping=True)
TestSession = sessionmaker(bind=test_engine, autoflush=False, expire_on_commit=False)

TABLES = "appointments, customers, working_hours, services, users, businesses"


def _alembic_config() -> Config:
    cfg = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    cfg.attributes["url"] = TEST_URL
    cfg.attributes["configure_logger"] = False
    return cfg


@pytest.fixture(scope="session", autouse=True)
def migrated_db() -> None:
    """Build the test schema through the real migrations (also proves downgrade works)."""
    cfg = _alembic_config()
    command.downgrade(cfg, "base")
    command.upgrade(cfg, "head")


@pytest.fixture(autouse=True)
def clean_tables() -> Generator[None, None, None]:
    yield
    with test_engine.begin() as conn:
        conn.execute(text(f"TRUNCATE {TABLES} RESTART IDENTITY CASCADE"))


@pytest.fixture
def db() -> Generator[Session, None, None]:
    session = TestSession()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client(db: Session) -> Generator[TestClient, None, None]:
    app.dependency_overrides[get_db] = lambda: db
    with TestClient(app) as c:
        yield c
    app.dependency_overrides.clear()


def _register_owner(client: TestClient, name: str, email: str) -> dict[str, str]:
    res = client.post(
        "/api/v1/auth/register",
        json={
            "business_name": name,
            "phone": "9876543210",
            "email": email,
            "password": "pass-1234",
        },
    )
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def owner_a(client: TestClient) -> dict[str, str]:
    """Auth headers for Glow Salon's owner."""
    return _register_owner(client, "Glow Salon", "a@glow.in")


@pytest.fixture
def owner_b(client: TestClient) -> dict[str, str]:
    """Auth headers for FlexPhysio's owner (the 'other tenant')."""
    return _register_owner(client, "Flex Physio", "b@flex.in")


def next_weekday(weekday: int) -> date:
    today = datetime.now(IST).date()
    return today + timedelta(days=(weekday - today.weekday()) % 7 or 7)


@pytest.fixture
def salon(client: TestClient, owner_a: dict) -> dict:
    """Glow Salon: open Tue with a lunch break; one 30-min Haircut and one 45-min combo."""
    client.put(
        "/api/v1/working-hours",
        json={"days": [{"weekday": 1, "sessions": [
            {"open_time": "10:00", "close_time": "11:00"},
            {"open_time": "15:00", "close_time": "16:00"},
        ]}]},
        headers=owner_a,
    )  # fmt: skip
    haircut = client.post(
        "/api/v1/services",
        json={"name": "Haircut", "duration_min": 30, "price": "300"},
        headers=owner_a,
    ).json()
    combo = client.post(
        "/api/v1/services",
        json={"name": "Haircut + Beard", "duration_min": 45, "price": "400"},
        headers=owner_a,
    ).json()
    return {"haircut": haircut["id"], "combo": combo["id"], "tuesday": next_weekday(1)}
