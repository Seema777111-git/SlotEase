"""Creating a booking: the product's core promise (no double bookings, ever).

Defence in depth:
1. The requested start must be one of the currently free slots (hours, breaks, grid, past).
2. A per-business-per-day advisory lock serialises reference numbering.
3. The database constraints (unique start + no-overlap EXCLUDE) are the final guard
   against races; a violation becomes 409 SLOT_TAKEN.
"""

import logging
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from urllib.parse import quote
from zoneinfo import ZoneInfo

from sqlalchemy import func, select, text
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import AppError
from app.models import Appointment, AppointmentStatus, Business, Customer, NotifyStatus, Service
from app.schemas.public import BookingRequest
from app.services import slots

logger = logging.getLogger(__name__)

SLOT_CONSTRAINTS = ("ex_appointments_no_overlap", "uq_appointments_business_start_active")
SLOT_TAKEN = AppError(409, "SLOT_TAKEN", "This slot was just booked. Please pick another time.")


@dataclass
class BookingResult:
    appointment: Appointment
    business: Business
    service: Service
    customer: Customer


def friendly_time(dt: datetime) -> str:
    """'Sat 10 Oct, 5:30 PM' — no leading zero on the hour, on every OS."""
    hour = dt.strftime("%I").lstrip("0")
    return f"{dt.strftime('%a')} {dt.day} {dt.strftime('%b')}, {hour}:{dt.strftime('%M %p')}"


def whatsapp_link(phone: str, message: str) -> str:
    return f"https://wa.me/{phone.lstrip('+')}?text={quote(message)}"


def _next_reference(db: Session, business_id: int, local_start: datetime) -> str:
    day_key = int(local_start.strftime("%Y%m%d"))
    # Held until commit/rollback: two bookings for the same business+day number in turn.
    db.execute(text("SELECT pg_advisory_xact_lock(:b, :d)"), {"b": business_id, "d": day_key})
    prefix = f"APT-{day_key}-"
    last = db.scalar(
        select(func.max(Appointment.reference)).where(
            Appointment.business_id == business_id, Appointment.reference.like(f"{prefix}%")
        )
    )
    n = int(last.rsplit("-", 1)[1]) + 1 if last else 1
    return f"{prefix}{n:04d}"


def _upsert_customer(db: Session, business_id: int, name: str, phone: str) -> Customer:
    """Same phone at the same business = same customer; keep the latest name."""
    stmt = (
        insert(Customer)
        .values(business_id=business_id, name=name, phone=phone)
        .on_conflict_do_update(constraint="uq_customers_business_phone", set_={"name": name})
        .returning(Customer.id)
    )
    customer_id = db.execute(stmt).scalar_one()
    customer = db.get(Customer, customer_id, populate_existing=True)
    assert customer is not None
    return customer


def _overlaps_active(db: Session, business_id: int, start: datetime, end: datetime) -> bool:
    return (
        db.scalar(
            select(func.count(Appointment.id)).where(
                Appointment.business_id == business_id,
                Appointment.status != AppointmentStatus.CANCELLED.value,
                Appointment.start_time < end,
                Appointment.end_time > start,
            )
        )
        > 0
    )


def create_booking(
    db: Session,
    business: Business,
    service: Service,
    data: BookingRequest,
    now: datetime | None = None,
) -> BookingResult:
    tz = ZoneInfo(business.timezone)
    start = data.start_time.astimezone(tz)
    end = start + timedelta(minutes=service.duration_min)  # server decides the end, not the client
    now = now or datetime.now(UTC)

    if not slots.is_bookable_date(start.date(), tz, now):
        raise AppError(
            422,
            "INVALID_DATE",
            f"Please pick a date from today up to {slots.BOOKING_WINDOW_DAYS} days ahead.",
        )

    free = slots.free_slots(db, business, start.date(), service.duration_min, now)
    if not any(s.start == start for s in free):
        if _overlaps_active(db, business.id, start, end):
            raise SLOT_TAKEN
        raise AppError(422, "SLOT_UNAVAILABLE", "This time is not available. Please pick a slot.")

    try:
        customer = _upsert_customer(db, business.id, data.name, data.phone)
        appointment = Appointment(
            business_id=business.id,
            service_id=service.id,
            customer_id=customer.id,
            reference=_next_reference(db, business.id, start),
            start_time=start,
            end_time=end,
            status=AppointmentStatus.BOOKED.value,
            note=data.note,
            # No automatic sender exists yet; we never claim a message was sent.
            notify_status=NotifyStatus.NOT_CONFIGURED.value,
        )
        db.add(appointment)
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if any(name in str(exc.orig) for name in SLOT_CONSTRAINTS):
            logger.info("Booking race lost for business %s at %s", business.id, start)
            raise SLOT_TAKEN from exc
        raise

    logger.info("Booked %s for business %s", appointment.reference, business.id)
    return BookingResult(appointment, business, service, customer)
