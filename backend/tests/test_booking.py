"""Booking API (B3–B6, A6, AT1, AT2, AT6, AT7)."""

import threading
from collections.abc import Generator
from datetime import date, datetime, time, timedelta
from urllib.parse import unquote

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.database import get_db
from app.main import app
from app.models import Appointment, Customer
from tests.conftest import TestSession, next_weekday
from tests.factories import IST

API = "/api/v1"
BOOK = f"{API}/public/glow-salon/bookings"


def at_ist(day: date, h: int, m: int = 0) -> str:
    return datetime.combine(day, time(h, m), tzinfo=IST).isoformat()


def booking(service_id: int, day: date, h: int, m: int = 0, **extra: object) -> dict:
    return {
        "service_id": service_id,
        "start_time": at_ist(day, h, m),
        "name": "Karthik S",
        "phone": "98400 12345",
        **extra,
    }


# --- success --------------------------------------------------------------------------------


def test_booking_success(client: TestClient, db: Session, salon: dict) -> None:
    day = salon["tuesday"]
    res = client.post(BOOK, json=booking(salon["combo"], day, 10, note="First visit"))
    assert res.status_code == 201, res.text
    body = res.json()

    assert body["booking_id"] == f"APT-{day:%Y%m%d}-0001"
    assert body["service"] == "Haircut + Beard"
    assert body["start_time"] == at_ist(day, 10)
    assert body["end_time"] == at_ist(day, 10, 45)
    assert body["status"] == "booked"
    assert (
        body["message"] == f"Booking confirmed at Glow Salon, {day:%a} {day.day} {day:%b}, 10:00 AM"
    )

    note = body["notification"]
    assert note["sent"] is False  # never claim a message was delivered
    assert note["channel"] == "whatsapp_link"
    assert note["whatsapp_url"].startswith("https://wa.me/919876543210?text=")
    assert body["booking_id"] in unquote(note["whatsapp_url"])

    appt = db.scalar(select(Appointment))
    assert appt.note == "First visit"
    assert appt.notify_status == "not_configured"
    assert db.scalar(select(Customer)).phone == "+919840012345"


def test_references_count_per_business_per_day(
    client: TestClient, owner_b: dict, salon: dict
) -> None:
    day = salon["tuesday"]
    first = client.post(BOOK, json=booking(salon["haircut"], day, 10)).json()["booking_id"]
    second = client.post(BOOK, json=booking(salon["haircut"], day, 15)).json()["booking_id"]
    next_week = client.post(BOOK, json=booking(salon["haircut"], day + timedelta(7), 10)).json()
    assert first.endswith("-0001") and second.endswith("-0002")
    assert next_week["booking_id"] == f"APT-{day + timedelta(7):%Y%m%d}-0001"


def test_start_time_in_other_offset_is_same_instant(client: TestClient, salon: dict) -> None:
    utc = datetime.combine(salon["tuesday"], time(10), tzinfo=IST).astimezone().isoformat()
    payload = booking(salon["haircut"], salon["tuesday"], 10) | {"start_time": utc}
    res = client.post(BOOK, json=payload)
    assert res.status_code == 201
    assert res.json()["start_time"] == at_ist(salon["tuesday"], 10)


def test_booked_slot_disappears_from_slots(client: TestClient, salon: dict) -> None:
    day = salon["tuesday"]
    client.post(BOOK, json=booking(salon["haircut"], day, 10))
    res = client.get(
        f"{API}/public/glow-salon/slots", params={"service_id": salon["haircut"], "date": str(day)}
    )
    assert "10:00" not in [s["label"] for s in res.json()["slots"]]


def test_returning_customer_is_reused(client: TestClient, db: Session, salon: dict) -> None:
    day = salon["tuesday"]
    client.post(BOOK, json=booking(salon["haircut"], day, 10))
    client.post(BOOK, json=booking(salon["haircut"], day, 15, name="Karthik Subramanian"))
    customers = db.scalars(select(Customer)).all()
    assert len(customers) == 1
    assert customers[0].name == "Karthik Subramanian"


def test_cancelled_slot_can_be_booked_again(client: TestClient, db: Session, salon: dict) -> None:
    day = salon["tuesday"]
    client.post(BOOK, json=booking(salon["haircut"], day, 10))
    db.scalar(select(Appointment)).status = "cancelled"
    db.commit()
    assert client.post(BOOK, json=booking(salon["haircut"], day, 10)).status_code == 201


# --- conflicts (409) ------------------------------------------------------------------------


def test_same_slot_twice_is_409(client: TestClient, salon: dict) -> None:
    day = salon["tuesday"]
    assert client.post(BOOK, json=booking(salon["haircut"], day, 10)).status_code == 201
    res = client.post(BOOK, json=booking(salon["haircut"], day, 10, phone="9000000001"))
    assert res.status_code == 409
    assert res.json() == {
        "error": "SLOT_TAKEN",
        "message": "This slot was just booked. Please pick another time.",
    }


def test_overlapping_different_start_is_409(client: TestClient, salon: dict) -> None:
    day = salon["tuesday"]
    client.post(BOOK, json=booking(salon["combo"], day, 10))  # 10:00-10:45
    res = client.post(BOOK, json=booking(salon["haircut"], day, 10, 30))  # 10:30-11:00
    assert res.status_code == 409
    assert res.json()["error"] == "SLOT_TAKEN"


# --- invalid requests -----------------------------------------------------------------------


@pytest.mark.parametrize(
    ("h", "m", "why"),
    [
        (10, 5, "off the 15-minute grid"),
        (12, 0, "during the lunch break"),
        (10, 45, "would run past 11:00 into the break"),
        (8, 0, "before opening"),
        (16, 0, "at closing time"),
    ],
)
def test_unavailable_times_are_422(
    client: TestClient, salon: dict, h: int, m: int, why: str
) -> None:
    res = client.post(BOOK, json=booking(salon["haircut"], salon["tuesday"], h, m))
    assert res.status_code == 422, why
    assert res.json()["error"] == "SLOT_UNAVAILABLE"


def test_closed_day_is_422(client: TestClient, salon: dict) -> None:
    res = client.post(BOOK, json=booking(salon["haircut"], next_weekday(0), 10))
    assert res.json()["error"] == "SLOT_UNAVAILABLE"


@pytest.mark.parametrize("days", [-14, 70])  # always in the past / beyond 60 days
def test_outside_booking_window(client: TestClient, salon: dict, days: int) -> None:
    res = client.post(BOOK, json=booking(salon["haircut"], salon["tuesday"] + timedelta(days), 10))
    assert res.status_code == 422
    assert res.json()["error"] == "INVALID_DATE"


@pytest.mark.parametrize(
    "change",
    [
        {"start_time": "2026-11-10T10:00:00"},  # no timezone offset
        {"start_time": "tomorrow"},
        {"name": "K"},
        {"name": ""},
        {"phone": "12"},
        {"note": "x" * 301},
        {"service_id": 0},
        {"end_time": "2026-11-10T12:00:00+05:30"},  # client can't choose the end
        {"status": "completed"},
        {"business_id": 2},
    ],
)
def test_invalid_booking_input(client: TestClient, salon: dict, change: dict) -> None:
    payload = booking(salon["haircut"], salon["tuesday"], 10) | change
    res = client.post(BOOK, json=payload)
    assert res.status_code == 422
    assert res.json()["error"] == "VALIDATION_ERROR"


def test_other_business_service_is_404(client: TestClient, owner_b: dict, salon: dict) -> None:
    b_service = client.post(
        f"{API}/services",
        json={"name": "Physio Session", "duration_min": 45, "price": "600"},
        headers=owner_b,
    ).json()
    res = client.post(BOOK, json=booking(b_service["id"], salon["tuesday"], 10))
    assert res.status_code == 404
    assert res.json()["error"] == "SERVICE_NOT_FOUND"


def test_unknown_business_is_404(client: TestClient, salon: dict) -> None:
    res = client.post(
        f"{API}/public/nowhere-salon/bookings", json=booking(salon["haircut"], salon["tuesday"], 10)
    )
    assert res.status_code == 404


def test_failed_booking_leaves_no_rows(client: TestClient, db: Session, salon: dict) -> None:
    client.post(BOOK, json=booking(salon["haircut"], salon["tuesday"], 12))  # break → 422
    assert db.scalar(select(func.count(Appointment.id))) == 0
    assert db.scalar(select(func.count(Customer.id))) == 0


# --- real concurrency (AT1, AT2) ------------------------------------------------------------


@pytest.fixture
def live_client() -> Generator[None, None, None]:
    """Each request gets its own DB session/connection, like production."""

    def real_db() -> Generator[Session, None, None]:
        session = TestSession()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = real_db
    yield
    app.dependency_overrides.clear()


def race(payloads: list[dict]) -> list[int]:
    barrier = threading.Barrier(len(payloads))
    codes: list[int] = []

    def go(payload: dict) -> None:
        with TestClient(app) as c:
            barrier.wait()
            codes.append(c.post(BOOK, json=payload).status_code)

    threads = [threading.Thread(target=go, args=(p,)) for p in payloads]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=30)
    return sorted(codes)


def test_two_phones_same_slot_at_once(
    client: TestClient, db: Session, salon: dict, live_client
) -> None:
    db.commit()
    day = salon["tuesday"]
    codes = race(
        [
            booking(salon["haircut"], day, 10, phone="9000000001"),
            booking(salon["haircut"], day, 10, phone="9000000002"),
        ]
    )
    assert codes == [201, 409]
    assert db.scalar(select(func.count(Appointment.id))) == 1


def test_overlapping_bookings_at_once(
    client: TestClient, db: Session, salon: dict, live_client
) -> None:
    db.commit()
    day = salon["tuesday"]
    codes = race(
        [
            booking(salon["combo"], day, 10, phone="9000000001"),  # 10:00-10:45
            booking(salon["haircut"], day, 10, 30, phone="9000000002"),  # 10:30-11:00
        ]
    )
    assert codes == [201, 409]


def test_many_phones_one_slot(client: TestClient, db: Session, salon: dict, live_client) -> None:
    db.commit()
    day = salon["tuesday"]
    codes = race([booking(salon["haircut"], day, 15, phone=f"90000000{i:02d}") for i in range(8)])
    assert codes.count(201) == 1
    assert codes.count(409) == 7
