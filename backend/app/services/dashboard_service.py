"""Owner dashboard queries. Every query filters on the owner's business_id."""

import calendar
from collections import Counter
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import AppError
from app.models import Appointment, AppointmentStatus, Business, Customer, Service, User
from app.schemas.dashboard import (
    AppointmentList,
    AppointmentOut,
    CustomerBrief,
    DayCount,
    DaySummary,
    MonthStats,
    ServiceBrief,
    WeekdayCount,
)
from app.services.booking_service import SLOT_CONSTRAINTS, SLOT_TAKEN, friendly_time, whatsapp_link

MAX_RANGE_DAYS = 31
BOOKED = AppointmentStatus.BOOKED.value
COMPLETED = AppointmentStatus.COMPLETED.value
CANCELLED = AppointmentStatus.CANCELLED.value
NO_SHOW = AppointmentStatus.NO_SHOW.value


def now() -> datetime:
    """Single clock for this module (tests replace it)."""
    return datetime.now(UTC)


def _business(db: Session, owner: User) -> tuple[Business, ZoneInfo]:
    business = db.get(Business, owner.business_id)
    assert business is not None
    return business, ZoneInfo(business.timezone)


def _day_bounds(start: date, end: date, tz: ZoneInfo) -> tuple[datetime, datetime]:
    return (
        datetime.combine(start, time.min, tzinfo=tz),
        datetime.combine(end + timedelta(days=1), time.min, tzinfo=tz),
    )


def _rows(db: Session, business_id: int, lo: datetime, hi: datetime):
    return db.execute(
        select(Appointment, Service, Customer)
        .join(Service, Service.id == Appointment.service_id)
        .join(Customer, Customer.id == Appointment.customer_id)
        .where(
            Appointment.business_id == business_id,
            Appointment.start_time >= lo,
            Appointment.start_time < hi,
        )
        .order_by(Appointment.start_time)
    ).all()


def _revenue(pairs) -> Decimal:
    return sum((s.price for a, s in pairs if a.status in (BOOKED, COMPLETED)), Decimal("0"))


def _to_out(
    a: Appointment, s: Service, c: Customer, business: Business, tz: ZoneInfo
) -> AppointmentOut:
    start = a.start_time.astimezone(tz)
    msg = (
        f"Hi {c.name}, your {s.name} at {business.name} is confirmed for "
        f"{friendly_time(start)}. Booking ID: {a.reference}"
    )
    return AppointmentOut(
        id=a.id,
        booking_id=a.reference,
        start_time=start,
        end_time=a.end_time.astimezone(tz),
        status=a.status,
        note=a.note,
        service=ServiceBrief(id=s.id, name=s.name, price=s.price),
        customer=CustomerBrief(id=c.id, name=c.name, phone=c.phone),
        whatsapp_url=whatsapp_link(c.phone, msg),
    )


def list_appointments(db: Session, owner: User, date_from: date, date_to: date) -> AppointmentList:
    if date_to < date_from:
        raise AppError(422, "INVALID_RANGE", "End date must be on or after start date.")
    if (date_to - date_from).days >= MAX_RANGE_DAYS:
        raise AppError(422, "INVALID_RANGE", f"Pick at most {MAX_RANGE_DAYS} days.")
    business, tz = _business(db, owner)
    rows = _rows(db, business.id, *_day_bounds(date_from, date_to, tz))
    pairs = [(a, s) for a, s, _ in rows]
    return AppointmentList(
        timezone=business.timezone,
        date_from=date_from,
        date_to=date_to,
        summary=DaySummary(
            bookings=sum(1 for a, _ in pairs if a.status != CANCELLED),
            no_shows=sum(1 for a, _ in pairs if a.status == NO_SHOW),
            estimated_revenue=_revenue(pairs),
        ),
        appointments=[_to_out(a, s, c, business, tz) for a, s, c in rows],
    )


def update_status(db: Session, owner: User, appointment_id: int, new: str) -> AppointmentOut:
    """Rules:
    - booked -> cancelled: any time.
    - booked -> completed / no_show: only once the appointment has started.
    - Correcting a final status (undo, or completed <-> no_show): only on the appointment's
      own day in the business's timezone. Un-cancelling fails with 409 if the slot was retaken.
    """
    business, tz = _business(db, owner)
    appt = db.scalar(
        select(Appointment).where(
            Appointment.id == appointment_id, Appointment.business_id == business.id
        )
    )
    if appt is None:
        raise AppError(404, "NOT_FOUND", "Not found.")

    current = appt.status
    if new != current:
        moment = now()
        if current == BOOKED:
            if new in (COMPLETED, NO_SHOW) and appt.start_time > moment:
                raise AppError(
                    422,
                    "INVALID_STATUS_CHANGE",
                    "You can mark this only after the appointment time has started.",
                )
        elif appt.start_time.astimezone(tz).date() != moment.astimezone(tz).date():
            raise AppError(
                422,
                "INVALID_STATUS_CHANGE",
                "This appointment is closed. Changes are allowed only on the appointment day.",
            )
        elif new in (COMPLETED, NO_SHOW) and appt.start_time > moment:
            raise AppError(
                422,
                "INVALID_STATUS_CHANGE",
                "You can mark this only after the appointment time has started.",
            )

        appt.status = new
        try:
            db.commit()
        except IntegrityError as exc:
            db.rollback()
            if any(name in str(exc.orig) for name in SLOT_CONSTRAINTS):
                raise SLOT_TAKEN from exc
            raise

    service = db.get(Service, appt.service_id)
    customer = db.get(Customer, appt.customer_id)
    assert service is not None and customer is not None
    return _to_out(appt, service, customer, business, tz)


def month_stats(db: Session, owner: User, year: int, month: int) -> MonthStats:
    business, tz = _business(db, owner)
    days_in_month = calendar.monthrange(year, month)[1]
    first, last = date(year, month, 1), date(year, month, days_in_month)
    rows = _rows(db, business.id, *_day_bounds(first, last, tz))
    pairs = [(a, s) for a, s, _ in rows]

    active = [a for a, _ in pairs if a.status != CANCELLED]
    completed = sum(1 for a in active if a.status == COMPLETED)
    no_shows = sum(1 for a in active if a.status == NO_SHOW)
    finished = completed + no_shows

    weekday_counts = Counter(a.start_time.astimezone(tz).weekday() for a in active)
    day_counts = Counter(a.start_time.astimezone(tz).date() for a in active)
    # Ties go to the earlier weekday (Monday first) so the answer is stable.
    busiest = max(range(7), key=lambda d: (weekday_counts[d], -d)) if active else None

    return MonthStats(
        month=f"{year:04d}-{month:02d}",
        timezone=business.timezone,
        bookings=len(active),
        completed=completed,
        no_shows=no_shows,
        cancelled=len(pairs) - len(active),
        no_show_rate=round(100 * no_shows / finished, 1) if finished else 0.0,
        estimated_revenue=_revenue(pairs),
        busiest_day=calendar.day_name[busiest] if busiest is not None else None,
        by_weekday=[
            WeekdayCount(weekday=d, name=calendar.day_name[d], bookings=weekday_counts[d])
            for d in range(7)
        ],
        by_day=[
            DayCount(date=first + timedelta(days=i), bookings=day_counts[first + timedelta(days=i)])
            for i in range(days_in_month)
        ],
    )
