"""Public booking-page API. The tenant comes only from the validated slug in the URL."""

from datetime import date
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Path, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.errors import AppError
from app.models import Business, Service
from app.rate_limit import BOOKING, limit
from app.schemas.owner import Theme
from app.schemas.public import (
    BookingRequest,
    BookingResponse,
    NotificationOut,
    PublicBusiness,
    PublicService,
    SlotOut,
    SlotsResponse,
)
from app.services import booking_service, owner_service, slots

router = APIRouter(prefix="/public", tags=["public"])

Slug = Annotated[str, Path(min_length=3, max_length=50, pattern=r"^[a-z0-9]+(-[a-z0-9]+)*$")]


def get_business_by_slug(slug: Slug, db: Session = Depends(get_db)) -> Business:
    business = db.scalar(select(Business).where(Business.slug == slug))
    if business is None:
        raise AppError(404, "BUSINESS_NOT_FOUND", "We couldn't find this business.")
    return business


def get_active_service(db: Session, business: Business, service_id: int) -> Service:
    service = db.scalar(
        select(Service).where(
            Service.id == service_id,
            Service.business_id == business.id,
            Service.is_active.is_(True),
        )
    )
    if service is None:
        raise AppError(404, "SERVICE_NOT_FOUND", "This service is not available.")
    return service


@router.get("/{slug}")
def business_page(
    business: Business = Depends(get_business_by_slug), db: Session = Depends(get_db)
) -> PublicBusiness:
    return PublicBusiness(
        name=business.name,
        slug=business.slug,
        phone=business.phone,
        timezone=business.timezone,
        theme=Theme(**(business.theme or {})),
        hours=owner_service.week_for_business(db, business.id),
        booking_window_days=slots.BOOKING_WINDOW_DAYS,
        slot_step_min=slots.SLOT_STEP_MIN,
    )


@router.get("/{slug}/services")
def public_services(
    business: Business = Depends(get_business_by_slug), db: Session = Depends(get_db)
) -> list[PublicService]:
    rows = db.scalars(
        select(Service)
        .where(Service.business_id == business.id, Service.is_active.is_(True))
        .order_by(Service.name)
    )
    return [PublicService.model_validate(s) for s in rows]


@router.get("/{slug}/slots")
def public_slots(
    service_id: Annotated[int, Query(gt=0)],
    date: Annotated[date, Query(description="YYYY-MM-DD in the business's timezone")],
    business: Business = Depends(get_business_by_slug),
    db: Session = Depends(get_db),
) -> SlotsResponse:
    service = get_active_service(db, business, service_id)
    tz = ZoneInfo(business.timezone)
    if not slots.is_bookable_date(date, tz):
        raise AppError(
            422,
            "INVALID_DATE",
            f"Please pick a date from today up to {slots.BOOKING_WINDOW_DAYS} days ahead.",
        )
    is_open = bool(slots.sessions_for(db, business.id, date))
    found = slots.free_slots(db, business, date, service.duration_min) if is_open else []
    return SlotsResponse(
        date=date,
        timezone=business.timezone,
        service_id=service.id,
        duration_min=service.duration_min,
        is_open=is_open,
        slots=[
            SlotOut(start_time=s.start, end_time=s.end, label=s.start.strftime("%H:%M"))
            for s in found
        ],
    )


@router.post(
    "/{slug}/bookings", status_code=status.HTTP_201_CREATED, dependencies=[Depends(limit(BOOKING))]
)
def create_booking(
    data: BookingRequest,
    business: Business = Depends(get_business_by_slug),
    db: Session = Depends(get_db),
) -> BookingResponse:
    service = get_active_service(db, business, data.service_id)
    result = booking_service.create_booking(db, business, service, data)
    appt = result.appointment
    tz = ZoneInfo(business.timezone)
    when = booking_service.friendly_time(appt.start_time.astimezone(tz))
    wa_text = (
        f"Hi {business.name}, I booked {service.name} on {when}.\n"
        f"Booking ID: {appt.reference}\n"
        f"Name: {result.customer.name}"
    )
    return BookingResponse(
        booking_id=appt.reference,
        service=service.name,
        start_time=appt.start_time.astimezone(tz),
        end_time=appt.end_time.astimezone(tz),
        status=appt.status,
        message=f"Booking confirmed at {business.name}, {when}",
        business=business.name,
        customer=result.customer.name,
        notification=NotificationOut(
            sent=False,
            channel="whatsapp_link",
            whatsapp_url=booking_service.whatsapp_link(business.phone, wa_text),
        ),
    )
