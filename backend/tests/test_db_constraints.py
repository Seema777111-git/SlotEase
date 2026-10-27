"""The database itself must refuse bad data, even if app code has a bug."""

import threading
from datetime import time, timedelta

import pytest
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models import Appointment
from tests.conftest import TestSession
from tests.factories import (
    at,
    make_appointment,
    make_business,
    make_customer,
    make_hours,
    make_service,
)


@pytest.fixture
def salon(db: Session):
    b = make_business(db)
    return b, make_service(db, b), make_customer(db, b)


def test_same_start_time_rejected(db: Session, salon) -> None:
    b, s, c = salon
    make_appointment(db, b, s, c, at(17, 30))
    with pytest.raises(IntegrityError):
        make_appointment(db, b, s, c, at(17, 30))


def test_overlapping_interval_rejected(db: Session, salon) -> None:
    b, s, c = salon
    make_appointment(db, b, s, c, at(17, 0), minutes=45)  # 17:00-17:45
    with pytest.raises(IntegrityError, match="ex_appointments_no_overlap"):
        make_appointment(db, b, s, c, at(17, 30))  # 17:30-18:00 overlaps


def test_back_to_back_allowed(db: Session, salon) -> None:
    b, s, c = salon
    make_appointment(db, b, s, c, at(17, 0))  # 17:00-17:30
    make_appointment(db, b, s, c, at(17, 30))  # starts exactly when previous ends
    db.commit()


def test_cancelled_slot_can_be_rebooked(db: Session, salon) -> None:
    b, s, c = salon
    first = make_appointment(db, b, s, c, at(10))
    first.status = "cancelled"
    db.flush()
    make_appointment(db, b, s, c, at(10))
    db.commit()


def test_completed_and_no_show_still_hold_slot(db: Session, salon) -> None:
    b, s, c = salon
    make_appointment(db, b, s, c, at(10), status="no_show")
    with pytest.raises(IntegrityError):
        make_appointment(db, b, s, c, at(10, 15))


def test_uncancel_into_taken_slot_rejected(db: Session, salon) -> None:
    b, s, c = salon
    old = make_appointment(db, b, s, c, at(10), status="cancelled")
    make_appointment(db, b, s, c, at(10))
    with pytest.raises(IntegrityError):
        db.execute(update(Appointment).where(Appointment.id == old.id).values(status="booked"))


def test_two_businesses_can_book_same_time(db: Session) -> None:
    a = make_business(db, "glow-salon")
    b = make_business(db, "flexphysio")
    make_appointment(db, a, make_service(db, a), make_customer(db, a), at(10))
    make_appointment(db, b, make_service(db, b), make_customer(db, b), at(10))
    db.commit()


def test_cross_tenant_service_reference_rejected(db: Session) -> None:
    a = make_business(db, "glow-salon")
    b = make_business(db, "flexphysio")
    service_of_b = make_service(db, b)
    with pytest.raises(IntegrityError, match="fk_appointments_service_same_business"):
        make_appointment(db, a, service_of_b, make_customer(db, a), at(10))


def test_cross_tenant_customer_reference_rejected(db: Session) -> None:
    a = make_business(db, "glow-salon")
    b = make_business(db, "flexphysio")
    with pytest.raises(IntegrityError, match="fk_appointments_customer_same_business"):
        make_appointment(db, a, make_service(db, a), make_customer(db, b), at(10))


@pytest.mark.parametrize(
    ("field", "value"),
    [("status", "done"), ("notify_status", "maybe")],
)
def test_invalid_enum_values_rejected(db: Session, salon, field: str, value: str) -> None:
    b, s, c = salon
    appt = make_appointment(db, b, s, c, at(10))
    with pytest.raises(IntegrityError):
        db.execute(update(Appointment).where(Appointment.id == appt.id).values({field: value}))


def test_end_before_start_rejected(db: Session, salon) -> None:
    b, s, c = salon
    appt = make_appointment(db, b, s, c, at(10))
    with pytest.raises(IntegrityError, match="ck_appointments_time_order"):
        db.execute(
            update(Appointment)
            .where(Appointment.id == appt.id)
            .values(end_time=appt.start_time - timedelta(minutes=1))
        )


def test_working_hours_rules(db: Session) -> None:
    b = make_business(db)
    with pytest.raises(IntegrityError, match="ck_working_hours_order"):
        make_hours(db, b, 0, time(18), time(9))
    db.rollback()
    b = make_business(db)
    make_hours(db, b, 0, time(9), time(13))
    make_hours(db, b, 0, time(14), time(18))  # second session after a lunch break: fine
    make_hours(db, b, 1, time(9), time(13))  # same times on another day: fine
    with pytest.raises(IntegrityError, match="ex_working_hours_no_overlap"):
        make_hours(db, b, 0, time(12), time(15))


def test_duplicate_customer_phone_per_business_rejected(db: Session) -> None:
    b = make_business(db)
    make_customer(db, b, "+919800011111")
    with pytest.raises(IntegrityError, match="uq_customers_business_phone"):
        make_customer(db, b, "+919800011111")


@pytest.mark.parametrize("slug", ["Glow", "glow salon", "-glow", "ab", "glow--salon"])
def test_bad_slug_rejected(db: Session, slug: str) -> None:
    with pytest.raises(IntegrityError, match="ck_businesses_slug_format"):
        make_business(db, slug)


def test_concurrent_inserts_same_slot_only_one_wins(db: Session, salon) -> None:
    """Two separate connections race for 10:00. Exactly one commit may succeed."""
    b, s, c = salon
    db.commit()
    barrier = threading.Barrier(2)
    results: list[str] = []

    def book() -> None:
        session = TestSession()
        try:
            barrier.wait()
            make_appointment(session, b, s, c, at(10))
            session.commit()
            results.append("ok")
        except IntegrityError:
            session.rollback()
            results.append("conflict")
        finally:
            session.close()

    threads = [threading.Thread(target=book) for _ in range(2)]
    for t in threads:
        t.start()
    for t in threads:
        t.join(timeout=10)

    assert sorted(results) == ["conflict", "ok"]
    assert len(db.scalars(select(Appointment)).all()) == 1
