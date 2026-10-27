"""Free-slot calculation.

A slot is offered when the whole service (start + duration) fits inside one open session,
does not overlap any active appointment, and starts after "now". All maths is done on
timezone-aware datetimes in the business's own timezone, compared in UTC.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import UTC, date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Appointment, AppointmentStatus, Business, WorkingHours

SLOT_STEP_MIN = 15
BOOKING_WINDOW_DAYS = 60


@dataclass(frozen=True)
class Slot:
    start: datetime
    end: datetime


def _local(day: date, t: time, tz: ZoneInfo) -> datetime:
    return datetime.combine(day, t, tzinfo=tz)


def compute_slots(
    day: date,
    tz: ZoneInfo,
    sessions: Iterable[tuple[time, time]],
    duration_min: int,
    busy: Iterable[tuple[datetime, datetime]],
    now: datetime,
    step_min: int = SLOT_STEP_MIN,
) -> list[Slot]:
    """Pure function: no DB, no clock. Easy to test every rule."""
    duration = timedelta(minutes=duration_min)
    step = timedelta(minutes=step_min)
    busy_utc = [(s.astimezone(UTC), e.astimezone(UTC)) for s, e in busy]
    now_utc = now.astimezone(UTC)

    slots: list[Slot] = []
    for open_t, close_t in sorted(sessions):
        # Walk in UTC so a DST change mid-session can't create or skip real minutes.
        start = _local(day, open_t, tz).astimezone(UTC)
        session_end = _local(day, close_t, tz).astimezone(UTC)
        while start + duration <= session_end:
            end = start + duration
            free = all(end <= b_start or start >= b_end for b_start, b_end in busy_utc)
            if start > now_utc and free:
                slots.append(Slot(start.astimezone(tz), end.astimezone(tz)))
            start += step
    return slots


def local_today(tz: ZoneInfo, now: datetime | None = None) -> date:
    return (now or datetime.now(UTC)).astimezone(tz).date()


def is_bookable_date(day: date, tz: ZoneInfo, now: datetime | None = None) -> bool:
    today = local_today(tz, now)
    return today <= day <= today + timedelta(days=BOOKING_WINDOW_DAYS)


def sessions_for(db: Session, business_id: int, day: date) -> list[tuple[time, time]]:
    rows = db.execute(
        select(WorkingHours.open_time, WorkingHours.close_time).where(
            WorkingHours.business_id == business_id, WorkingHours.weekday == day.weekday()
        )
    )
    return [(o, c) for o, c in rows]


def busy_for(
    db: Session, business_id: int, day: date, tz: ZoneInfo
) -> list[tuple[datetime, datetime]]:
    day_start = _local(day, time.min, tz)
    day_end = _local(day + timedelta(days=1), time.min, tz)  # DST days can be 23h or 25h
    rows = db.execute(
        select(Appointment.start_time, Appointment.end_time).where(
            Appointment.business_id == business_id,
            Appointment.status != AppointmentStatus.CANCELLED.value,
            Appointment.start_time < day_end,
            Appointment.end_time > day_start,
        )
    )
    return [(s, e) for s, e in rows]


def free_slots(
    db: Session, business: Business, day: date, duration_min: int, now: datetime | None = None
) -> list[Slot]:
    tz = ZoneInfo(business.timezone)
    return compute_slots(
        day,
        tz,
        sessions_for(db, business.id, day),
        duration_min,
        busy_for(db, business.id, day, tz),
        now or datetime.now(UTC),
    )
