"""Demo data: three businesses with a month of history and the coming week booked.

Run:  python -m app.seed_demo          (resets only the demo businesses; real data untouched)

Safe to run again at any time, e.g. nightly, to undo whatever demo visitors changed.
"""

import logging
import random
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, time, timedelta
from decimal import Decimal
from zoneinfo import ZoneInfo

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.auth.security import hash_password
from app.database import SessionLocal
from app.models import Appointment, Business, Customer, Service, User, WorkingHours

logger = logging.getLogger(__name__)

DEMO_PASSWORD = "demo1234"
HISTORY_DAYS = 30
FUTURE_DAYS = 7
GRID_MIN = 15


@dataclass
class DemoBusiness:
    slug: str
    name: str
    phone: str
    email: str
    theme: dict
    services: list[tuple[str, int, str]]  # name, minutes, price
    # weekday -> sessions; missing weekday = closed
    hours: dict[int, list[tuple[str, str]]]
    fill: float  # chance a free 15-min mark gets a booking
    busy_days: dict[int, float] = field(default_factory=dict)  # weekday -> extra fill


SALON_DAY = [("10:00", "14:00"), ("15:00", "20:00")]
CLINIC_DAY = [("09:00", "13:00"), ("14:00", "17:00"), ("18:00", "21:00")]
PHYSIO_DAY = [("08:00", "12:00"), ("16:00", "20:00")]

DEMOS = [
    DemoBusiness(
        slug="glow-salon",
        name="Glow Salon",
        phone="+919876543210",
        email="demo@slotease.app",
        theme={"primary": "#B8336A", "accent": "#C9822B", "font": "playfair", "style": "salon"},
        services=[
            ("Haircut", 30, "300"),
            ("Beard Trim", 15, "150"),
            ("Haircut + Beard", 45, "400"),
            ("Hair Spa", 60, "800"),
            ("Facial", 45, "900"),
            ("Threading", 15, "80"),
        ],
        hours={d: SALON_DAY for d in range(1, 7)},  # Tue-Sun, closed Monday
        fill=0.45,
        busy_days={5: 0.25, 6: 0.2},  # Saturday, Sunday
    ),
    DemoBusiness(
        slug="dr-mehta-clinic",
        name="Dr. Mehta Clinic",
        phone="+919812345678",
        email="clinic.demo@slotease.app",
        theme={"primary": "#1F5FA8", "accent": "#2A8C82", "font": "inter", "style": "clinic"},
        services=[
            ("General Consultation", 15, "400"),
            ("Follow-up Visit", 10, "200"),
            ("Child Consultation", 15, "450"),
            ("Health Check-up", 30, "900"),
        ],
        hours={**{d: CLINIC_DAY for d in range(0, 6)}, 6: [("10:00", "13:00")]},
        fill=0.55,
        busy_days={0: 0.2},  # Monday rush
    ),
    DemoBusiness(
        slug="flexphysio",
        name="FlexPhysio",
        phone="+919845098450",
        email="physio.demo@slotease.app",
        theme={"primary": "#2F7D5B", "accent": "#C2622D", "font": "manrope", "style": "wellness"},
        services=[
            ("Assessment", 60, "800"),
            ("Physio Session", 45, "600"),
            ("Sports Massage", 30, "700"),
            ("Back Pain Therapy", 45, "650"),
        ],
        hours={d: PHYSIO_DAY for d in range(0, 6)},  # Mon-Sat
        fill=0.4,
        busy_days={5: 0.2},
    ),
]

FIRST = (
    "Priya Arun Karthik Divya Lakshmi Rahul Sneha Vijay Meena Suresh Anitha Ravi Kavya "
    "Ganesh Deepa Manoj Swathi Prakash Nithya Harish Revathi Ashwin Pooja Senthil Janani"
).split()
LAST = "R K S M P V N T G B".split()
NOTES = ["First visit", "Back pain since a week", "Please call before", "Kid is 6 years", None]


def _t(hhmm: str) -> time:
    h, m = hhmm.split(":")
    return time(int(h), int(m))


def _round_up(dt: datetime) -> datetime:
    extra = (-dt.minute) % GRID_MIN
    return dt + timedelta(minutes=extra)


def _status(rng: random.Random, start: datetime, end: datetime, now: datetime) -> str:
    roll = rng.random()
    if end <= now:
        return "completed" if roll < 0.85 else "no_show" if roll < 0.93 else "cancelled"
    if start > now:
        return "cancelled" if roll < 0.05 else "booked"
    return "booked"  # happening right now


def remove_demo_data(db: Session) -> None:
    ids = list(db.scalars(select(Business.id).where(Business.slug.in_([d.slug for d in DEMOS]))))
    if not ids:
        return
    # Appointments first: their FKs to services/customers are RESTRICT.
    db.execute(delete(Appointment).where(Appointment.business_id.in_(ids)))
    db.execute(delete(Business).where(Business.id.in_(ids)))  # cascades the rest
    db.execute(delete(User).where(User.email.in_([d.email for d in DEMOS])))


def seed_business(db: Session, demo: DemoBusiness, now: datetime, rng: random.Random) -> int:
    tz = ZoneInfo("Asia/Kolkata")
    business = Business(
        name=demo.name, slug=demo.slug, phone=demo.phone, timezone=str(tz), theme=demo.theme
    )
    db.add(business)
    db.flush()
    db.add(
        User(
            business_id=business.id,
            email=demo.email,
            password_hash=hash_password(DEMO_PASSWORD),
            role="owner",
        )
    )
    services = [
        Service(business_id=business.id, name=n, duration_min=m, price=Decimal(p))
        for n, m, p in demo.services
    ]
    db.add_all(services)
    db.add_all(
        WorkingHours(business_id=business.id, weekday=wd, open_time=_t(o), close_time=_t(c))
        for wd, sessions in demo.hours.items()
        for o, c in sessions
    )
    customers = [
        Customer(
            business_id=business.id,
            name=f"{rng.choice(FIRST)} {rng.choice(LAST)}",
            phone=f"+9198{rng.randrange(10**7, 10**8)}",
        )
        for _ in range(40)
    ]
    # Phones are random; drop the rare duplicate so the unique rule holds.
    customers = list({c.phone: c for c in customers}.values())
    db.add_all(customers)
    db.flush()

    today = now.astimezone(tz).date()
    count = 0
    for offset in range(-HISTORY_DAYS, FUTURE_DAYS + 1):
        day: date = today + timedelta(days=offset)
        fill = demo.fill + demo.busy_days.get(day.weekday(), 0)
        seq = 0
        for o, c in demo.hours.get(day.weekday(), []):
            t = datetime.combine(day, _t(o), tzinfo=tz)
            close = datetime.combine(day, _t(c), tzinfo=tz)
            while t < close:
                service = rng.choice(services)
                end = t + timedelta(minutes=service.duration_min)
                if end <= close and rng.random() < fill:
                    seq += 1
                    db.add(
                        Appointment(
                            business_id=business.id,
                            service_id=service.id,
                            customer_id=rng.choice(customers).id,
                            reference=f"APT-{day:%Y%m%d}-{seq:04d}",
                            start_time=t,
                            end_time=end,
                            status=_status(rng, t, end, now),
                            note=rng.choice(NOTES) if rng.random() < 0.15 else None,
                        )
                    )
                    count += 1
                    t = _round_up(end)
                else:
                    t += timedelta(minutes=GRID_MIN)
    return count


def reset_demo(db: Session, now: datetime | None = None, seed: int = 42) -> dict[str, int]:
    now = now or datetime.now(UTC)
    rng = random.Random(seed)
    remove_demo_data(db)
    db.flush()
    result = {demo.slug: seed_business(db, demo, now, rng) for demo in DEMOS}
    db.commit()
    return result


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(message)s")
    with SessionLocal() as db:
        result = reset_demo(db)
    for slug, n in result.items():
        logger.info("%-18s %4d appointments", slug, n)
    logger.info("Logins (password %s): %s", DEMO_PASSWORD, ", ".join(d.email for d in DEMOS))


if __name__ == "__main__":
    main()
