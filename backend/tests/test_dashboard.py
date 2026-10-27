"""Owner dashboard: appointments, status changes, stats (A7, A8, A11, B7, ST, AT3, AT7, AT8)."""

from datetime import datetime
from decimal import Decimal
from urllib.parse import unquote

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Business, Customer, Service
from app.services import dashboard_service
from tests.factories import IST, make_appointment

API = "/api/v1"


def ist(month: int, day: int, h: int, m: int = 0) -> datetime:
    return datetime(2026, month, day, h, m, tzinfo=IST)


def setup_business(db: Session, slug: str, phone: str = "+919811111111"):
    business = db.scalar(select(Business).where(Business.slug == slug))
    haircut = Service(
        business_id=business.id, name="Haircut", duration_min=30, price=Decimal("300")
    )
    beard = Service(
        business_id=business.id, name="Beard Trim", duration_min=15, price=Decimal("150")
    )
    customer = Customer(business_id=business.id, name="Priya R", phone=phone)
    db.add_all([haircut, beard, customer])
    db.flush()
    return business, haircut, beard, customer


@pytest.fixture
def september(client: TestClient, db: Session, owner_a: dict, owner_b: dict) -> dict:
    """Glow Salon's September, plus noise from FlexPhysio that must never be counted."""
    b, haircut, beard, c = setup_business(db, "glow-salon")
    appts = {
        "sat_done": make_appointment(db, b, haircut, c, ist(9, 5, 10), status="completed"),
        "sat_noshow": make_appointment(db, b, beard, c, ist(9, 5, 11), status="no_show"),
        "mon_cancel": make_appointment(db, b, haircut, c, ist(9, 7, 10), status="cancelled"),
        "tue_done": make_appointment(db, b, beard, c, ist(9, 8, 10), status="completed"),
        "sat_booked": make_appointment(db, b, haircut, c, ist(9, 12, 10)),
        # 23:30 IST on 30 Sep is September; 00:15 IST on 1 Oct is October (UTC is still 30 Sep).
        "late_sep": make_appointment(db, b, haircut, c, ist(9, 30, 23, 30), status="completed"),
        "early_oct": make_appointment(db, b, haircut, c, ist(10, 1, 0, 15)),
    }
    other, o_service, _, o_customer = setup_business(db, "flex-physio")
    for day in (5, 12, 19):
        make_appointment(db, other, o_service, o_customer, ist(9, day, 10), status="no_show")
    db.commit()
    return {k: v.id for k, v in appts.items()}


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch):
    def set_now(dt: datetime) -> None:
        monkeypatch.setattr(dashboard_service, "now", lambda: dt)

    return set_now


# --- appointment lists ------------------------------------------------------------------


def test_day_list_with_summary(client: TestClient, owner_a: dict, september: dict) -> None:
    res = client.get(f"{API}/appointments", params={"date": "2026-09-05"}, headers=owner_a)
    assert res.status_code == 200
    body = res.json()
    assert body["summary"] == {"bookings": 2, "no_shows": 1, "estimated_revenue": "300.00"}
    first = body["appointments"][0]
    assert first["start_time"] == "2026-09-05T10:00:00+05:30"
    assert first["service"] == {"id": first["service"]["id"], "name": "Haircut", "price": "300.00"}
    assert first["customer"]["name"] == "Priya R"
    assert first["whatsapp_url"].startswith("https://wa.me/919811111111?text=")
    assert first["booking_id"] in unquote(first["whatsapp_url"])


def test_week_range_is_sorted(client: TestClient, owner_a: dict, september: dict) -> None:
    res = client.get(
        f"{API}/appointments", params={"from": "2026-09-05", "to": "2026-09-11"}, headers=owner_a
    )
    times = [a["start_time"][:16] for a in res.json()["appointments"]]
    assert times == ["2026-09-05T10:00", "2026-09-05T11:00", "2026-09-07T10:00", "2026-09-08T10:00"]


def test_day_boundary_uses_business_timezone(
    client: TestClient, owner_a: dict, september: dict
) -> None:
    sep30 = client.get(f"{API}/appointments", params={"date": "2026-09-30"}, headers=owner_a)
    oct1 = client.get(f"{API}/appointments", params={"date": "2026-10-01"}, headers=owner_a)
    assert [a["id"] for a in sep30.json()["appointments"]] == [september["late_sep"]]
    assert [a["id"] for a in oct1.json()["appointments"]] == [september["early_oct"]]


@pytest.mark.parametrize(
    "params",
    [
        {},
        {"from": "2026-09-01"},
        {"from": "2026-09-10", "to": "2026-09-01"},
        {"from": "2026-09-01", "to": "2026-10-15"},
        {"date": "05-09-2026"},
    ],
)
def test_bad_ranges(client: TestClient, owner_a: dict, params: dict) -> None:
    assert client.get(f"{API}/appointments", params=params, headers=owner_a).status_code == 422


def test_other_business_appointments_invisible(
    client: TestClient, owner_b: dict, september: dict
) -> None:
    res = client.get(f"{API}/appointments", params={"date": "2026-09-05"}, headers=owner_b)
    body = res.json()
    assert all(a["service"]["name"] == "Haircut" for a in body["appointments"])
    assert len(body["appointments"]) == 1  # only FlexPhysio's own row
    assert body["appointments"][0]["id"] not in september.values()


# --- status changes -----------------------------------------------------------------------


def patch(client: TestClient, headers: dict, appt_id: int, status: str):
    return client.patch(f"{API}/appointments/{appt_id}", json={"status": status}, headers=headers)


def test_mark_completed_after_start(client, owner_a, september, clock) -> None:
    clock(ist(9, 12, 10, 5))
    res = patch(client, owner_a, september["sat_booked"], "completed")
    assert res.status_code == 200
    assert res.json()["status"] == "completed"


@pytest.mark.parametrize("status", ["completed", "no_show"])
def test_cannot_finish_before_start(client, owner_a, september, clock, status) -> None:
    clock(ist(9, 12, 9, 59))
    res = patch(client, owner_a, september["sat_booked"], status)
    assert res.status_code == 422
    assert res.json()["error"] == "INVALID_STATUS_CHANGE"


def test_cancel_any_time_before(client, owner_a, september, clock) -> None:
    clock(ist(9, 1, 9))
    assert patch(client, owner_a, september["sat_booked"], "cancelled").status_code == 200


def test_undo_allowed_same_day(client, owner_a, september, clock) -> None:
    clock(ist(9, 5, 18))
    assert patch(client, owner_a, september["sat_noshow"], "booked").json()["status"] == "booked"
    assert (
        patch(client, owner_a, september["sat_noshow"], "completed").json()["status"] == "completed"
    )


def test_completed_no_show_switch_same_day(client, owner_a, september, clock) -> None:
    clock(ist(9, 5, 18))
    assert patch(client, owner_a, september["sat_done"], "no_show").status_code == 200


def test_undo_blocked_next_day(client, owner_a, september, clock) -> None:
    clock(ist(9, 6, 9))
    res = patch(client, owner_a, september["sat_noshow"], "booked")
    assert res.status_code == 422
    assert res.json()["error"] == "INVALID_STATUS_CHANGE"


def test_uncancel_into_retaken_slot_is_409(client, db, owner_a, september, clock) -> None:
    clock(ist(9, 7, 8))
    b = db.scalar(select(Business).where(Business.slug == "glow-salon"))
    s = db.scalar(select(Service).where(Service.business_id == b.id, Service.name == "Haircut"))
    c = db.scalar(select(Customer).where(Customer.business_id == b.id))
    make_appointment(db, b, s, c, ist(9, 7, 10))  # someone took the cancelled slot
    db.commit()
    res = patch(client, owner_a, september["mon_cancel"], "booked")
    assert res.status_code == 409
    assert res.json()["error"] == "SLOT_TAKEN"


def test_same_status_is_noop(client, owner_a, september, clock) -> None:
    clock(ist(11, 1, 9))  # long after; no rule applies when nothing changes
    assert patch(client, owner_a, september["sat_done"], "completed").status_code == 200


@pytest.mark.parametrize("body", [{"status": "done"}, {"status": "booked", "start_time": "x"}, {}])
def test_status_validation(client: TestClient, owner_a: dict, september: dict, body: dict) -> None:
    res = client.patch(f"{API}/appointments/{september['sat_booked']}", json=body, headers=owner_a)
    assert res.status_code == 422


def test_cannot_change_other_business_appointment(
    client, owner_b, owner_a, september, clock
) -> None:
    clock(ist(9, 12, 11))
    res = patch(client, owner_b, september["sat_booked"], "cancelled")
    assert res.status_code == 404
    day = client.get(f"{API}/appointments", params={"date": "2026-09-12"}, headers=owner_a)
    assert day.json()["appointments"][0]["status"] == "booked"  # unchanged


# --- stats --------------------------------------------------------------------------------


def test_month_stats(client: TestClient, owner_a: dict, september: dict) -> None:
    res = client.get(f"{API}/stats", params={"month": "2026-09"}, headers=owner_a)
    assert res.status_code == 200
    s = res.json()
    assert s["bookings"] == 5  # 6 rows in Sept, minus 1 cancelled
    assert s["completed"] == 3
    assert s["no_shows"] == 1
    assert s["cancelled"] == 1
    assert s["no_show_rate"] == 25.0  # 1 / (3 + 1)
    assert s["estimated_revenue"] == "1050.00"  # 300 + 150 + 300 (booked) + 300
    assert s["busiest_day"] == "Saturday"  # 3 bookings on Saturdays
    assert s["by_weekday"][5] == {"weekday": 5, "name": "Saturday", "bookings": 3}
    assert len(s["by_day"]) == 30
    assert s["by_day"][4] == {"date": "2026-09-05", "bookings": 2}


def test_stats_are_tenant_scoped(client: TestClient, owner_b: dict, september: dict) -> None:
    s = client.get(f"{API}/stats", params={"month": "2026-09"}, headers=owner_b).json()
    assert s["bookings"] == 3
    assert s["no_shows"] == 3
    assert s["no_show_rate"] == 100.0


def test_empty_month(client: TestClient, owner_a: dict) -> None:
    s = client.get(f"{API}/stats", params={"month": "2026-02"}, headers=owner_a).json()
    assert s["bookings"] == 0
    assert s["no_show_rate"] == 0.0
    assert s["busiest_day"] is None
    assert len(s["by_day"]) == 28


def test_booking_matches_dashboard(client: TestClient, owner_a: dict, salon: dict) -> None:
    """AT7: what the customer is told equals what the owner sees."""
    day = salon["tuesday"]
    booked = client.post(
        f"{API}/public/glow-salon/bookings",
        json={
            "service_id": salon["combo"],
            "start_time": datetime(day.year, day.month, day.day, 10, tzinfo=IST).isoformat(),
            "name": "Karthik S",
            "phone": "9840012345",
        },
    ).json()
    listed = client.get(f"{API}/appointments", params={"date": str(day)}, headers=owner_a).json()
    row = listed["appointments"][0]
    assert row["booking_id"] == booked["booking_id"]
    assert row["start_time"] == booked["start_time"]
    assert row["end_time"] == booked["end_time"]
    assert row["service"]["name"] == booked["service"]
    assert row["customer"]["name"] == booked["customer"]
    assert row["status"] == "booked"


@pytest.mark.parametrize("month", ["2026-13", "2026-9", "Sept", ""])
def test_bad_month(client: TestClient, owner_a: dict, month: str) -> None:
    assert client.get(f"{API}/stats", params={"month": month}, headers=owner_a).status_code == 422


def test_dashboard_requires_owner_login(client: TestClient) -> None:
    assert client.get(f"{API}/appointments", params={"date": "2026-09-05"}).status_code == 401
    assert client.patch(f"{API}/appointments/1", json={"status": "booked"}).status_code == 401
    assert client.get(f"{API}/stats", params={"month": "2026-09"}).status_code == 401
