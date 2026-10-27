"""Demo data must be valid, realistic, repeatable and never touch real businesses."""

from datetime import UTC, datetime

from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Appointment, Business
from app.seed_demo import DEMO_PASSWORD, DEMOS, reset_demo

NOW = datetime(2026, 10, 27, 6, 30, tzinfo=UTC)  # 12:00 IST
API = "/api/v1"


def test_seed_creates_three_demo_businesses(db: Session) -> None:
    result = reset_demo(db, NOW)
    assert set(result) == {"glow-salon", "dr-mehta-clinic", "flexphysio"}
    assert all(n > 100 for n in result.values())  # a month of real-looking activity


def test_seed_is_repeatable_and_keeps_real_data(client: TestClient, db: Session) -> None:
    client.post(
        f"{API}/auth/register",
        json={"business_name": "Real Customer Salon", "phone": "9876543210",
              "email": "real@salon.in", "password": "pass-1234"},
    )  # fmt: skip
    first = reset_demo(db, NOW)
    second = reset_demo(db, NOW)
    assert first == second
    assert db.scalar(select(func.count(Business.id))) == 4
    assert db.scalar(select(Business).where(Business.slug == "real-customer-salon")) is not None


def test_demo_has_every_status_and_future_bookings(db: Session) -> None:
    reset_demo(db, NOW)
    statuses = set(db.scalars(select(Appointment.status).distinct()))
    assert statuses == {"booked", "completed", "cancelled", "no_show"}
    future = db.scalar(select(func.count(Appointment.id)).where(Appointment.start_time > NOW))
    assert future > 0
    past_booked = db.scalar(
        select(func.count(Appointment.id)).where(
            Appointment.end_time <= NOW, Appointment.status == "booked"
        )
    )
    assert past_booked == 0  # history is already marked


def test_demo_logins_and_dashboard(client: TestClient, db: Session) -> None:
    reset_demo(db, NOW)
    for demo in DEMOS:
        res = client.post(
            f"{API}/auth/login", json={"email": demo.email, "password": DEMO_PASSWORD}
        )
        assert res.status_code == 200, demo.email
        headers = {"Authorization": f"Bearer {res.json()['access_token']}"}
        stats = client.get(f"{API}/stats", params={"month": "2026-10"}, headers=headers).json()
        assert stats["bookings"] > 0
        assert stats["busiest_day"] is not None


def test_demo_booking_pages_work(client: TestClient, db: Session) -> None:
    reset_demo(db, NOW)
    clinic = client.get(f"{API}/public/dr-mehta-clinic").json()
    assert clinic["theme"]["style"] == "clinic"
    monday = clinic["hours"][0]["sessions"]
    assert len(monday) == 3  # lunch + evening break
    salon = client.get(f"{API}/public/glow-salon").json()
    assert salon["hours"][0]["is_open"] is False  # closed Monday
    assert len(salon["hours"][1]["sessions"]) == 2  # lunch break
