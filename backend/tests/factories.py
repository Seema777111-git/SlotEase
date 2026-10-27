"""Tiny helpers to create rows in tests."""

import itertools
from datetime import datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy.orm import Session

from app.models import Appointment, Business, Customer, Service, WorkingHours

IST = ZoneInfo("Asia/Kolkata")


def make_business(db: Session, slug: str = "glow-salon", **kw: object) -> Business:
    b = Business(name=kw.pop("name", slug.title()), slug=slug, phone="+919800000000", **kw)
    db.add(b)
    db.flush()
    return b


def make_service(
    db: Session, business: Business, name: str = "Haircut", duration_min: int = 30
) -> Service:
    s = Service(business_id=business.id, name=name, duration_min=duration_min, price=Decimal("300"))
    db.add(s)
    db.flush()
    return s


def make_customer(db: Session, business: Business, phone: str = "+919811111111") -> Customer:
    c = Customer(business_id=business.id, name="Priya R", phone=phone)
    db.add(c)
    db.flush()
    return c


def make_hours(
    db: Session, business: Business, weekday: int, open_: time, close: time
) -> WorkingHours:
    wh = WorkingHours(business_id=business.id, weekday=weekday, open_time=open_, close_time=close)
    db.add(wh)
    db.flush()
    return wh


def at(hour: int, minute: int = 0, day: int = 10) -> datetime:
    return datetime(2026, 11, day, hour, minute, tzinfo=IST)


_refs = itertools.count(1)  # next() is thread-safe; used by the concurrency test


def make_appointment(
    db: Session,
    business: Business,
    service: Service,
    customer: Customer,
    start: datetime,
    minutes: int | None = None,
    status: str = "booked",
) -> Appointment:
    a = Appointment(
        business_id=business.id,
        service_id=service.id,
        customer_id=customer.id,
        reference=f"APT-TEST-{next(_refs):04d}",
        start_time=start,
        end_time=start + timedelta(minutes=minutes or service.duration_min),
        status=status,
    )
    db.add(a)
    db.flush()
    return a
