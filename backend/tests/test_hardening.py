"""Rate limits and security headers (Step 13)."""

from collections.abc import Generator

import pytest
from fastapi.testclient import TestClient

from app import rate_limit
from app.config import settings

API = "/api/v1"


@pytest.fixture
def limits_on() -> Generator[None, None, None]:
    rate_limit.reset()
    settings.RATE_LIMIT_ENABLED = True
    yield
    settings.RATE_LIMIT_ENABLED = False
    rate_limit.reset()


def test_login_is_rate_limited(client: TestClient, limits_on: None) -> None:
    body = {"email": "nobody@x.in", "password": "wrong-pass"}
    codes = [
        client.post(f"{API}/auth/login", json=body).status_code
        for _ in range(rate_limit.LOGIN.limit + 1)
    ]
    assert codes[:-1] == [401] * rate_limit.LOGIN.limit
    assert codes[-1] == 429
    res = client.post(f"{API}/auth/login", json=body)
    assert res.json()["error"] == "RATE_LIMITED"
    assert int(res.headers["Retry-After"]) > 0


def test_register_is_rate_limited(client: TestClient, limits_on: None) -> None:
    codes = []
    for i in range(rate_limit.REGISTER.limit + 1):
        res = client.post(
            f"{API}/auth/register",
            json={
                "business_name": f"Spam {i}",
                "phone": "9876543210",
                "email": f"s{i}@x.in",
                "password": "pass-1234",
            },
        )
        codes.append(res.status_code)
    assert codes[-1] == 429
    assert codes.count(201) == rate_limit.REGISTER.limit


def test_booking_is_rate_limited(client: TestClient, salon: dict, limits_on: None) -> None:
    payload = {
        "service_id": salon["haircut"],
        "start_time": "2020-01-01T10:00:00+05:30",
        "name": "Bot",
        "phone": "9000000000",
    }
    codes = [
        client.post(f"{API}/public/glow-salon/bookings", json=payload).status_code
        for _ in range(rate_limit.BOOKING.limit + 1)
    ]
    assert codes[-1] == 429
    assert set(codes[:-1]) == {422}  # the old date is refused, but every try still counts


def test_reading_public_pages_is_not_limited(
    client: TestClient, salon: dict, limits_on: None
) -> None:
    for _ in range(40):
        assert client.get(f"{API}/public/glow-salon/services").status_code == 200


def test_security_headers(client: TestClient) -> None:
    res = client.get("/health")
    assert res.headers["X-Content-Type-Options"] == "nosniff"
    assert res.headers["X-Frame-Options"] == "DENY"
    assert res.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
    assert res.headers["Cache-Control"] == "no-store"


def test_cors_only_allows_the_frontend(client: TestClient) -> None:
    ok = client.options(
        f"{API}/auth/login",
        headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"},
    )
    bad = client.options(
        f"{API}/auth/login",
        headers={"Origin": "https://evil.example", "Access-Control-Request-Method": "POST"},
    )
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert "access-control-allow-origin" not in bad.headers
