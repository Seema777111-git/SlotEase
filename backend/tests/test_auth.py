"""Auth + tenant identity (SPEC T1–T6, AT4, AT11)."""

from datetime import UTC, datetime, timedelta

import jwt
import pytest
from fastapi import APIRouter, Depends
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.dependencies import require_owner
from app.auth.security import create_token
from app.config import settings
from app.main import app
from app.models import Business, User
from app.routers.auth import REFRESH_COOKIE

CSRF = {"X-Requested-With": "SlotEase"}

SIGNUP = {
    "business_name": "Glow Salon",
    "phone": "98765 43210",
    "email": "Owner@Glow.in",
    "password": "s3cret-pass",
}


def register(client: TestClient, **overrides: object):
    return client.post("/api/v1/auth/register", json={**SIGNUP, **overrides})


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def raw_token(**claims: object) -> str:
    now = datetime.now(UTC)
    payload = {"sub": "1", "bid": 1, "ver": 0, "type": "access", "exp": now + timedelta(minutes=5)}
    payload.update(claims)
    return jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")


# --- register -------------------------------------------------------------------------------


def test_register_creates_business_and_owner(client: TestClient, db: Session) -> None:
    res = register(client)
    assert res.status_code == 201
    body = res.json()
    assert body["business"]["slug"] == "glow-salon"
    assert body["business"]["phone"] == "+919876543210"
    assert body["business"]["timezone"] == "Asia/Kolkata"
    assert body["user"] == {"id": body["user"]["id"], "email": "owner@glow.in", "role": "owner"}
    assert body["access_token"]
    assert REFRESH_COOKIE in res.cookies

    user = db.scalar(select(User))
    assert user.password_hash.startswith("$2b$")
    assert "s3cret-pass" not in user.password_hash


@pytest.mark.parametrize("field", ["role", "business_id", "plan", "is_admin"])
def test_register_rejects_client_chosen_privileges(client: TestClient, field: str) -> None:
    res = register(client, **{field: "owner" if field == "role" else 99})
    assert res.status_code == 422
    assert res.json()["error"] == "VALIDATION_ERROR"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("password", "short"),
        ("password", "x" * 73),
        ("email", "not-an-email"),
        ("phone", "123"),
        ("business_name", "A"),
        ("slug", "Bad Slug"),
        ("slug", "dashboard"),
        ("timezone", "Mars/Olympus"),
    ],
)
def test_register_validation(client: TestClient, field: str, value: str) -> None:
    assert register(client, **{field: value}).status_code == 422


def test_register_duplicate_email(client: TestClient) -> None:
    register(client)
    res = register(client, business_name="Other", email="OWNER@glow.in")
    assert res.status_code == 409
    assert res.json()["error"] == "EMAIL_TAKEN"


def test_register_duplicate_chosen_slug(client: TestClient) -> None:
    register(client, slug="glow")
    res = register(client, email="b@x.in", slug="glow")
    assert res.status_code == 409
    assert res.json()["error"] == "SLUG_TAKEN"


def test_register_auto_slug_is_made_unique(client: TestClient) -> None:
    register(client)
    res = register(client, email="second@glow.in")
    assert res.json()["business"]["slug"] == "glow-salon-2"


def test_register_custom_timezone(client: TestClient) -> None:
    res = register(client, timezone="Asia/Dubai")
    assert res.json()["business"]["timezone"] == "Asia/Dubai"


# --- login ----------------------------------------------------------------------------------


def test_login_success_case_insensitive_email(client: TestClient) -> None:
    register(client)
    res = client.post(
        "/api/v1/auth/login", json={"email": "OWNER@glow.in", "password": "s3cret-pass"}
    )
    assert res.status_code == 200
    assert res.json()["business"]["slug"] == "glow-salon"


@pytest.mark.parametrize(
    "creds",
    [
        {"email": "owner@glow.in", "password": "wrong-pass"},
        {"email": "nobody@glow.in", "password": "s3cret-pass"},
    ],
)
def test_login_failure_is_generic(client: TestClient, creds: dict[str, str]) -> None:
    register(client)
    res = client.post("/api/v1/auth/login", json=creds)
    assert res.status_code == 401
    assert res.json()["error"] == "INVALID_CREDENTIALS"


# --- /me and token checks ---------------------------------------------------------------


def test_me_with_valid_token(client: TestClient) -> None:
    token = register(client).json()["access_token"]
    res = client.get("/api/v1/auth/me", headers=bearer(token))
    assert res.status_code == 200
    assert res.json()["business"]["slug"] == "glow-salon"


@pytest.mark.parametrize(
    ("headers", "code"),
    [
        ({}, "NOT_AUTHENTICATED"),
        ({"Authorization": "Bearer"}, "NOT_AUTHENTICATED"),
        ({"Authorization": "Basic abc"}, "NOT_AUTHENTICATED"),
        ({"Authorization": "Bearer not.a.jwt"}, "INVALID_TOKEN"),
    ],
)
def test_me_rejects_missing_or_malformed(client: TestClient, headers: dict, code: str) -> None:
    res = client.get("/api/v1/auth/me", headers=headers)
    assert res.status_code == 401
    assert res.json()["error"] == code


def test_rejects_bad_signature(client: TestClient) -> None:
    register(client)
    forged = jwt.encode(
        {"sub": "1", "bid": 1, "ver": 0, "type": "access",
         "exp": datetime.now(UTC) + timedelta(minutes=5)},
        "attacker-secret",
        algorithm="HS256",
    )  # fmt: skip
    assert client.get("/api/v1/auth/me", headers=bearer(forged)).status_code == 401


def test_rejects_alg_none(client: TestClient) -> None:
    register(client)
    unsigned = jwt.encode(
        {"sub": "1", "bid": 1, "ver": 0, "type": "access",
         "exp": datetime.now(UTC) + timedelta(minutes=5)},
        key=None,
        algorithm="none",
    )  # fmt: skip
    assert client.get("/api/v1/auth/me", headers=bearer(unsigned)).status_code == 401


def test_rejects_expired(client: TestClient) -> None:
    register(client)
    expired = raw_token(exp=datetime.now(UTC) - timedelta(seconds=1))
    res = client.get("/api/v1/auth/me", headers=bearer(expired))
    assert res.status_code == 401
    assert res.json()["error"] == "TOKEN_EXPIRED"


def test_rejects_refresh_token_as_access(client: TestClient) -> None:
    register(client)
    assert (
        client.get("/api/v1/auth/me", headers=bearer(raw_token(type="refresh"))).status_code == 401
    )


@pytest.mark.parametrize("claim", ["bid", "ver", "sub", "type", "exp"])
def test_rejects_missing_claim(client: TestClient, claim: str) -> None:
    register(client)
    now = datetime.now(UTC)
    payload = {"sub": "1", "bid": 1, "ver": 0, "type": "access", "exp": now + timedelta(minutes=5)}
    del payload[claim]
    token = jwt.encode(payload, settings.SECRET_KEY, algorithm="HS256")
    assert client.get("/api/v1/auth/me", headers=bearer(token)).status_code == 401


def test_rejects_token_claiming_other_business(client: TestClient, db: Session) -> None:
    """Even a correctly signed token must match the user's real tenant in the DB."""
    register(client)
    register(client, business_name="Flex Physio", email="b@flex.in")
    owner_a = db.scalar(select(User).where(User.email == "owner@glow.in"))
    business_b = db.scalar(select(Business).where(Business.slug == "flex-physio"))
    token = create_token("access", owner_a.id, business_b.id, 0)
    assert client.get("/api/v1/auth/me", headers=bearer(token)).status_code == 401


def test_rejects_unknown_user(client: TestClient) -> None:
    assert client.get("/api/v1/auth/me", headers=bearer(raw_token(sub="999"))).status_code == 401


# --- refresh / logout -------------------------------------------------------------------


def test_refresh_issues_new_access_token(client: TestClient) -> None:
    register(client)
    res = client.post("/api/v1/auth/refresh", headers=CSRF)
    assert res.status_code == 200
    token = res.json()["access_token"]
    assert client.get("/api/v1/auth/me", headers=bearer(token)).status_code == 200


def test_refresh_requires_csrf_header(client: TestClient) -> None:
    register(client)
    res = client.post("/api/v1/auth/refresh")
    assert res.status_code == 403
    assert res.json()["error"] == "CSRF_CHECK_FAILED"


def test_refresh_without_cookie(client: TestClient) -> None:
    assert client.post("/api/v1/auth/refresh", headers=CSRF).status_code == 401


def test_access_token_cannot_be_used_as_refresh(client: TestClient) -> None:
    token = register(client).json()["access_token"]
    client.cookies.set(REFRESH_COOKIE, token)
    assert client.post("/api/v1/auth/refresh", headers=CSRF).status_code == 401


def test_logout_revokes_all_sessions(client: TestClient) -> None:
    access = register(client).json()["access_token"]
    old_refresh = client.cookies.get(REFRESH_COOKIE)

    assert client.post("/api/v1/auth/logout", headers=CSRF).status_code == 204
    # Old access token and old refresh token both stop working.
    assert client.get("/api/v1/auth/me", headers=bearer(access)).status_code == 401
    client.cookies.set(REFRESH_COOKIE, old_refresh)
    assert client.post("/api/v1/auth/refresh", headers=CSRF).status_code == 401


def test_refresh_cookie_flags(client: TestClient) -> None:
    res = register(client)
    cookie = res.headers["set-cookie"].lower()
    assert "httponly" in cookie
    assert "samesite=lax" in cookie
    assert "path=/api/v1/auth" in cookie


# --- roles ----------------------------------------------------------------------------------

_owner_only = APIRouter()


@_owner_only.get("/_test/owner-only")
def _owner_only_route(user: User = Depends(require_owner)) -> dict[str, int]:
    return {"business_id": user.business_id}


app.include_router(_owner_only)


def test_staff_cannot_use_owner_routes(client: TestClient, db: Session) -> None:
    token = register(client).json()["access_token"]
    assert client.get("/_test/owner-only", headers=bearer(token)).status_code == 200

    user = db.scalar(select(User))
    user.role = "staff"
    db.commit()
    res = client.get("/_test/owner-only", headers=bearer(token))
    assert res.status_code == 403
    assert res.json()["error"] == "FORBIDDEN"
