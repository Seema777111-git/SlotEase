"""Business profile, services, working hours (A9, A10, A12) + tenant isolation (AT3, AT6)."""

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.models import Business, Service
from tests.factories import at, make_appointment, make_customer

API = "/api/v1"
HAIRCUT = {"name": "Haircut", "duration_min": 30, "price": "300"}


def add_service(client: TestClient, headers: dict, **overrides: object) -> dict:
    res = client.post(f"{API}/services", json={**HAIRCUT, **overrides}, headers=headers)
    assert res.status_code == 201, res.text
    return res.json()


# --- business profile -------------------------------------------------------------------


def test_get_business_profile_has_default_theme(client: TestClient, owner_a: dict) -> None:
    res = client.get(f"{API}/business", headers=owner_a)
    assert res.status_code == 200
    body = res.json()
    assert body["slug"] == "glow-salon"
    assert body["theme"]["primary"] == "#0F766E"


def test_update_business_profile_and_theme(client: TestClient, owner_a: dict) -> None:
    res = client.patch(
        f"{API}/business",
        json={
            "name": "Glow Salon & Spa",
            "timezone": "Asia/Dubai",
            "theme": {"primary": "#be123c", "font": "playfair", "style": "salon"},
        },
        headers=owner_a,
    )
    assert res.status_code == 200
    body = res.json()
    assert body["name"] == "Glow Salon & Spa"
    assert body["timezone"] == "Asia/Dubai"
    assert body["theme"]["primary"] == "#BE123C"
    assert body["theme"]["font"] == "playfair"


@pytest.mark.parametrize(
    "payload",
    [
        {"theme": {"primary": "red"}},
        {"theme": {"logo_url": "http://insecure.example/logo.png"}},
        {"theme": {"font": "comic-sans"}},
        {"timezone": "Nowhere/City"},
        {"plan": "enterprise"},  # clients can't upgrade their own plan
        {"id": 2},
    ],
)
def test_update_business_validation(client: TestClient, owner_a: dict, payload: dict) -> None:
    assert client.patch(f"{API}/business", json=payload, headers=owner_a).status_code == 422


def test_change_slug_to_taken_one(client: TestClient, owner_a: dict, owner_b: dict) -> None:
    res = client.patch(f"{API}/business", json={"slug": "flex-physio"}, headers=owner_a)
    assert res.status_code == 409
    assert res.json()["error"] == "SLUG_TAKEN"


def test_owner_routes_require_login(client: TestClient) -> None:
    for method, path in [
        ("get", "/business"),
        ("get", "/services"),
        ("post", "/services"),
        ("get", "/working-hours"),
        ("put", "/working-hours"),
    ]:
        assert getattr(client, method)(f"{API}{path}").status_code == 401, path


# --- services -------------------------------------------------------------------------------


def test_service_crud(client: TestClient, owner_a: dict) -> None:
    created = add_service(client, owner_a)
    assert created == {
        "id": created["id"], "name": "Haircut", "duration_min": 30,
        "price": "300.00", "is_active": True,
    }  # fmt: skip
    sid = created["id"]

    res = client.patch(f"{API}/services/{sid}", json={"price": "350.50"}, headers=owner_a)
    assert res.json()["price"] == "350.50"
    assert client.get(f"{API}/services/{sid}", headers=owner_a).json()["price"] == "350.50"
    assert len(client.get(f"{API}/services", headers=owner_a).json()) == 1

    assert client.delete(f"{API}/services/{sid}", headers=owner_a).status_code == 204
    assert client.get(f"{API}/services/{sid}", headers=owner_a).status_code == 404


@pytest.mark.parametrize(
    "payload",
    [
        {**HAIRCUT, "duration_min": 3},
        {**HAIRCUT, "duration_min": 500},
        {**HAIRCUT, "duration_min": 32},  # must be a multiple of 5
        {**HAIRCUT, "price": "-1"},
        {**HAIRCUT, "price": "10.999"},
        {**HAIRCUT, "name": ""},
        {**HAIRCUT, "business_id": 2},
        {"name": "Haircut"},
    ],
)
def test_service_validation(client: TestClient, owner_a: dict, payload: dict) -> None:
    assert client.post(f"{API}/services", json=payload, headers=owner_a).status_code == 422


def test_delete_service_with_history_archives_it(
    client: TestClient, owner_a: dict, db: Session
) -> None:
    sid = add_service(client, owner_a)["id"]
    service = db.get(Service, sid)
    business = db.get(Business, service.business_id)
    make_appointment(db, business, service, make_customer(db, business), at(10))
    db.commit()

    assert client.delete(f"{API}/services/{sid}", headers=owner_a).status_code == 204
    archived = client.get(f"{API}/services/{sid}", headers=owner_a).json()
    assert archived["is_active"] is False


def test_unknown_service_404(client: TestClient, owner_a: dict) -> None:
    assert client.get(f"{API}/services/999999", headers=owner_a).status_code == 404


# --- tenant isolation (AT3) -------------------------------------------------------------


def test_business_a_cannot_touch_business_b_services(
    client: TestClient, owner_a: dict, owner_b: dict
) -> None:
    b_service = add_service(client, owner_b, name="Physio Session", duration_min=45)
    sid = b_service["id"]

    # A can't see it in the list...
    assert client.get(f"{API}/services", headers=owner_a).json() == []
    # ...can't read, update or delete it (404, as if it doesn't exist)...
    assert client.get(f"{API}/services/{sid}", headers=owner_a).status_code == 404
    patch = client.patch(f"{API}/services/{sid}", json={"price": "1"}, headers=owner_a)
    assert patch.status_code == 404
    assert client.delete(f"{API}/services/{sid}", headers=owner_a).status_code == 404

    # ...and B's service is unchanged.
    assert client.get(f"{API}/services/{sid}", headers=owner_b).json() == b_service


def test_business_a_cannot_touch_business_b_profile_or_hours(
    client: TestClient, owner_a: dict, owner_b: dict
) -> None:
    week = {"days": [{"weekday": 0, "open_time": "09:00", "close_time": "18:00"}]}
    client.put(f"{API}/working-hours", json=week, headers=owner_b)

    client.patch(f"{API}/business", json={"name": "Hacked"}, headers=owner_a)
    client.put(f"{API}/working-hours", json={"days": []}, headers=owner_a)

    assert client.get(f"{API}/business", headers=owner_b).json()["name"] == "Flex Physio"
    b_hours = client.get(f"{API}/working-hours", headers=owner_b).json()
    assert b_hours[0]["is_open"] is True


# --- working hours ----------------------------------------------------------------------


def test_new_business_is_closed_all_week(client: TestClient, owner_a: dict) -> None:
    week = client.get(f"{API}/working-hours", headers=owner_a).json()
    assert [d["weekday"] for d in week] == list(range(7))
    assert all(d["is_open"] is False for d in week)


def test_put_working_hours_replaces_week(client: TestClient, owner_a: dict) -> None:
    first = {
        "days": [{"weekday": d, "open_time": "10:00", "close_time": "20:00"} for d in range(1, 7)]
    }
    res = client.put(f"{API}/working-hours", json=first, headers=owner_a)
    assert res.status_code == 200
    week = res.json()
    assert week[0] == {"weekday": 0, "is_open": False, "open_time": None, "close_time": None}
    assert week[6] == {
        "weekday": 6, "is_open": True, "open_time": "10:00:00", "close_time": "20:00:00",
    }  # fmt: skip

    second = {"days": [{"weekday": 0, "open_time": "09:00", "close_time": "13:00"}]}
    week = client.put(f"{API}/working-hours", json=second, headers=owner_a).json()
    assert [d["is_open"] for d in week] == [True, False, False, False, False, False, False]


@pytest.mark.parametrize(
    "days",
    [
        [{"weekday": 7, "open_time": "09:00", "close_time": "18:00"}],
        [{"weekday": 0, "open_time": "18:00", "close_time": "09:00"}],
        [{"weekday": 0, "open_time": "09:00", "close_time": "09:00"}],
        [{"weekday": 0, "open_time": "09:07", "close_time": "18:00"}],
        [
            {"weekday": 0, "open_time": "09:00", "close_time": "12:00"},
            {"weekday": 0, "open_time": "13:00", "close_time": "18:00"},
        ],
        [{"weekday": 0, "open_time": "nine", "close_time": "18:00"}],
    ],
)
def test_working_hours_validation(client: TestClient, owner_a: dict, days: list) -> None:
    res = client.put(f"{API}/working-hours", json={"days": days}, headers=owner_a)
    assert res.status_code == 422
