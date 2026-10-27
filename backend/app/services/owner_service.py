"""Business setup for a logged-in owner. Every query is scoped to the owner's business_id."""

from sqlalchemy import delete, exists, select
from sqlalchemy.orm import Session

from app.errors import AppError
from app.models import Appointment, Business, Service, User, WorkingHours
from app.schemas.owner import (
    BusinessUpdate,
    DayHoursOut,
    ServiceCreate,
    ServiceUpdate,
    SessionOut,
    WeekHours,
)

NOT_FOUND = AppError(404, "NOT_FOUND", "Not found.")


# --- business -------------------------------------------------------------------------------


def get_business(db: Session, owner: User) -> Business:
    business = db.get(Business, owner.business_id)
    assert business is not None  # FK guarantees it
    return business


def update_business(db: Session, owner: User, data: BusinessUpdate) -> Business:
    business = get_business(db, owner)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if "slug" in changes and changes["slug"] != business.slug:
        taken = db.scalar(select(exists().where(Business.slug == changes["slug"])))
        if taken:
            raise AppError(409, "SLUG_TAKEN", "This booking link is already taken.")
    for field, value in changes.items():
        setattr(business, field, value)
    db.commit()
    return business


# --- services -------------------------------------------------------------------------------


def list_services(db: Session, owner: User) -> list[Service]:
    q = (
        select(Service)
        .where(Service.business_id == owner.business_id)
        .order_by(Service.is_active.desc(), Service.name)
    )
    return list(db.scalars(q))


def get_service(db: Session, owner: User, service_id: int) -> Service:
    service = db.scalar(
        select(Service).where(Service.id == service_id, Service.business_id == owner.business_id)
    )
    if service is None:
        raise NOT_FOUND  # also for other tenants' ids: never reveal they exist
    return service


def create_service(db: Session, owner: User, data: ServiceCreate) -> Service:
    service = Service(business_id=owner.business_id, **data.model_dump())
    db.add(service)
    db.commit()
    return service


def update_service(db: Session, owner: User, service_id: int, data: ServiceUpdate) -> Service:
    service = get_service(db, owner, service_id)
    for field, value in data.model_dump(exclude_unset=True, exclude_none=True).items():
        setattr(service, field, value)
    db.commit()
    return service


def delete_service(db: Session, owner: User, service_id: int) -> None:
    """Services with booking history are archived (hidden from customers, kept for stats);
    unused services are removed."""
    service = get_service(db, owner, service_id)
    used = db.scalar(select(exists().where(Appointment.service_id == service.id)))
    if used:
        service.is_active = False
    else:
        db.delete(service)
    db.commit()


# --- working hours ----------------------------------------------------------------------


def get_week(db: Session, owner: User) -> list[DayHoursOut]:
    return week_for_business(db, owner.business_id)


def week_for_business(db: Session, business_id: int) -> list[DayHoursOut]:
    rows = db.scalars(
        select(WorkingHours)
        .where(WorkingHours.business_id == business_id)
        .order_by(WorkingHours.weekday, WorkingHours.open_time)
    )
    sessions: dict[int, list[SessionOut]] = {d: [] for d in range(7)}
    for wh in rows:
        sessions[wh.weekday].append(SessionOut(open_time=wh.open_time, close_time=wh.close_time))
    return [DayHoursOut(weekday=d, is_open=bool(s), sessions=s) for d, s in sessions.items()]


def replace_week(db: Session, owner: User, data: WeekHours) -> list[DayHoursOut]:
    db.execute(delete(WorkingHours).where(WorkingHours.business_id == owner.business_id))
    db.add_all(
        WorkingHours(
            business_id=owner.business_id,
            weekday=day.weekday,
            open_time=s.open_time,
            close_time=s.close_time,
        )
        for day in data.days
        for s in day.sessions
    )
    db.commit()
    return get_week(db, owner)
