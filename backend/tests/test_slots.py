"""Slot engine (S1, S2, AT5) — pure-function rules first, then the public API."""

from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Business, Customer, Service
from app.services.slots import BOOKING_WINDOW_DAYS, compute_slots
from tests.factories import make_appointment

IST = ZoneInfo("Asia/Kolkata")
DAY = date(2026, 11, 10)  # a Tuesday
LONG_AGO = datetime(2020, 1, 1, tzinfo=UTC)
API = "/api/v1"


def labels(slots) -> list[str]:
    return [s.start.strftime("%H:%M") for s in slots]


def ist(h: int, m: int = 0, day: date = DAY) -> datetime:
    return datetime.combine(day, time(h, m), tzinfo=IST)


# --- pure rules -----------------------------------------------------------------------------


def test_service_must_fit_before_close() -> None:
    slots = compute_slots(DAY, IST, [(time(10), time(11))], 45, [], LONG_AGO)
    assert labels(slots) == ["10:00", "10:15"]  # 10:30 + 45 min would end 11:15


def test_breaks_split_the_day() -> None:
    clinic = [(time(9), time(10)), (time(14), time(15)), (time(18), time(19))]
    slots = compute_slots(DAY, IST, clinic, 30, [], LONG_AGO)
    assert labels(slots) == [
        "09:00", "09:15", "09:30",
        "14:00", "14:15", "14:30",
        "18:00", "18:15", "18:30",
    ]  # fmt: skip


def test_service_never_spans_a_break() -> None:
    slots = compute_slots(DAY, IST, [(time(9), time(13)), (time(14), time(17))], 60, [], LONG_AGO)
    assert "12:30" not in labels(slots)  # would run 12:30-13:30 into lunch
    assert "12:00" in labels(slots) and "14:00" in labels(slots)


def test_existing_bookings_block_overlaps_only() -> None:
    busy = [(ist(10, 30), ist(11, 15))]  # a 45-min booking
    slots = compute_slots(DAY, IST, [(time(10), time(12))], 30, busy, LONG_AGO)
    # 10:00-10:30 ends exactly when the booking starts: OK. 11:15 starts when it ends: OK.
    assert labels(slots) == ["10:00", "11:15", "11:30"]


def test_past_slots_hidden_today() -> None:
    now = ist(11, 5)
    slots = compute_slots(DAY, IST, [(time(10), time(13))], 30, [], now)
    assert labels(slots)[0] == "11:15"


def test_slot_exactly_now_is_hidden() -> None:
    slots = compute_slots(DAY, IST, [(time(10), time(11))], 30, [], ist(10, 0))
    assert labels(slots) == ["10:15", "10:30"]


def test_closed_day_has_no_slots() -> None:
    assert compute_slots(DAY, IST, [], 30, [], LONG_AGO) == []


def test_slots_carry_business_timezone_offset() -> None:
    slot = compute_slots(DAY, IST, [(time(17, 30), time(18, 15))], 45, [], LONG_AGO)[0]
    assert slot.start.isoformat() == "2026-11-10T17:30:00+05:30"
    assert slot.end.isoformat() == "2026-11-10T18:15:00+05:30"


def test_other_timezone_business() -> None:
    dubai = ZoneInfo("Asia/Dubai")
    slot = compute_slots(DAY, dubai, [(time(9), time(10))], 30, [], LONG_AGO)[0]
    assert slot.start.isoformat() == "2026-11-10T09:00:00+04:00"


def test_dst_change_day_uses_real_elapsed_time() -> None:
    """London clocks go back 01:00 on 25 Oct 2026 (02:00 BST → 01:00 GMT)."""
    london = ZoneInfo("Europe/London")
    slots = compute_slots(date(2026, 10, 25), london, [(time(0), time(3))], 60, [], LONG_AGO)
    durations = {s.end.astimezone(UTC) - s.start.astimezone(UTC) for s in slots}
    assert durations == {timedelta(minutes=60)}


# --- public API -----------------------------------------------------------------------------


def next_weekday(weekday: int) -> date:
    today = datetime.now(IST).date()
    return today + timedelta(days=(weekday - today.weekday()) % 7 or 7)


@pytest.fixture
def salon(client: TestClient, owner_a: dict) -> dict:
    """Glow Salon: open Tue with a lunch break; one 30-min Haircut and one 45-min combo."""
    client.put(
        f"{API}/working-hours",
        json={"days": [{"weekday": 1, "sessions": [
            {"open_time": "10:00", "close_time": "11:00"},
            {"open_time": "15:00", "close_time": "16:00"},
        ]}]},
        headers=owner_a,
    )  # fmt: skip
    haircut = client.post(
        f"{API}/services",
        json={"name": "Haircut", "duration_min": 30, "price": "300"},
        headers=owner_a,
    ).json()
    combo = client.post(
        f"{API}/services",
        json={"name": "Haircut + Beard", "duration_min": 45, "price": "400"},
        headers=owner_a,
    ).json()
    return {"haircut": haircut["id"], "combo": combo["id"], "tuesday": next_weekday(1)}


def get_slots(client: TestClient, service_id: int, day: date, slug: str = "glow-salon"):
    return client.get(
        f"{API}/public/{slug}/slots", params={"service_id": service_id, "date": str(day)}
    )


def test_public_business_page(client: TestClient, salon: dict) -> None:
    res = client.get(f"{API}/public/glow-salon")
    assert res.status_code == 200
    body = res.json()
    assert body["name"] == "Glow Salon"
    assert body["timezone"] == "Asia/Kolkata"
    assert len(body["hours"][1]["sessions"]) == 2
    assert body["booking_window_days"] == BOOKING_WINDOW_DAYS
    assert "email" not in str(body).lower()


def test_public_services_hide_archived(client: TestClient, owner_a: dict, salon: dict) -> None:
    client.patch(f"{API}/services/{salon['combo']}", json={"is_active": False}, headers=owner_a)
    names = [s["name"] for s in client.get(f"{API}/public/glow-salon/services").json()]
    assert names == ["Haircut"]


def test_public_slots(client: TestClient, salon: dict) -> None:
    res = get_slots(client, salon["combo"], salon["tuesday"])
    assert res.status_code == 200
    body = res.json()
    assert body["is_open"] is True
    assert body["duration_min"] == 45
    assert [s["label"] for s in body["slots"]] == ["10:00", "10:15", "15:00", "15:15"]
    assert body["slots"][0]["start_time"].endswith("+05:30")


def test_public_slots_respect_bookings(client: TestClient, db: Session, salon: dict) -> None:
    business = db.scalar(select(Business))
    service = db.get(Service, salon["haircut"])
    customer = Customer(business_id=business.id, name="Arun K", phone="+919811111111")
    db.add(customer)
    db.flush()
    day = salon["tuesday"]
    make_appointment(db, business, service, customer, ist(10, 15, day))
    cancelled = make_appointment(db, business, service, customer, ist(15, 0, day))
    cancelled.status = "cancelled"
    db.commit()

    got = [s["label"] for s in get_slots(client, salon["haircut"], day).json()["slots"]]
    assert got == ["15:00", "15:15", "15:30"]  # 10:00-10:30 clashes; cancelled 15:00 is free


def test_closed_day_reports_closed(client: TestClient, salon: dict) -> None:
    body = get_slots(client, salon["haircut"], next_weekday(0)).json()  # Monday: closed
    assert body["is_open"] is False
    assert body["slots"] == []


@pytest.mark.parametrize(
    ("days_from_today", "ok"),
    [(-1, False), (0, True), (BOOKING_WINDOW_DAYS, True), (BOOKING_WINDOW_DAYS + 1, False)],
)
def test_booking_window(client: TestClient, salon: dict, days_from_today: int, ok: bool) -> None:
    day = datetime.now(IST).date() + timedelta(days=days_from_today)
    res = get_slots(client, salon["haircut"], day)
    assert (res.status_code == 200) is ok
    if not ok:
        assert res.json()["error"] == "INVALID_DATE"


def test_unknown_business(client: TestClient) -> None:
    res = client.get(f"{API}/public/no-such-place/services")
    assert res.status_code == 404
    assert res.json()["error"] == "BUSINESS_NOT_FOUND"


@pytest.mark.parametrize("slug", ["Glow", "a", "glow_salon", "x" * 60])
def test_invalid_slug_format(client: TestClient, slug: str) -> None:
    assert client.get(f"{API}/public/{slug}/services").status_code in (404, 422)


def test_other_business_service_not_usable(client: TestClient, owner_b: dict, salon: dict) -> None:
    b_service = client.post(
        f"{API}/services",
        json={"name": "Physio Session", "duration_min": 45, "price": "600"},
        headers=owner_b,
    ).json()
    res = get_slots(client, b_service["id"], salon["tuesday"])  # on Glow Salon's page
    assert res.status_code == 404
    assert res.json()["error"] == "SERVICE_NOT_FOUND"


def test_archived_service_not_usable(client: TestClient, owner_a: dict, salon: dict) -> None:
    client.patch(f"{API}/services/{salon['combo']}", json={"is_active": False}, headers=owner_a)
    assert get_slots(client, salon["combo"], salon["tuesday"]).status_code == 404


@pytest.mark.parametrize(
    "params",
    [{"service_id": "abc", "date": "2026-11-10"}, {"service_id": 1, "date": "10-11-2026"}, {}],
)
def test_bad_query_params(client: TestClient, salon: dict, params: dict) -> None:
    res = client.get(f"{API}/public/glow-salon/slots", params=params)
    assert res.status_code == 422
