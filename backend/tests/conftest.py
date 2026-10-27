from collections.abc import Generator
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

if not settings.TEST_DATABASE_URL:
    raise RuntimeError("TEST_DATABASE_URL is not set")

TEST_URL = settings.TEST_DATABASE_URL
security.BCRYPT_ROUNDS = 4  # production uses 12; tests only need valid hashes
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
