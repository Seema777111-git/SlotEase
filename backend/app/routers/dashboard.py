from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.auth.dependencies import require_owner
from app.database import get_db
from app.errors import AppError
from app.models import User
from app.schemas.dashboard import AppointmentList, AppointmentOut, MonthStats, StatusUpdate
from app.services import dashboard_service

router = APIRouter(tags=["dashboard"])


@router.get("/appointments")
def list_appointments(
    date: Annotated[date | None, Query(description="One day, YYYY-MM-DD")] = None,
    date_from: Annotated[date | None, Query(alias="from")] = None,
    date_to: Annotated[date | None, Query(alias="to")] = None,
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> AppointmentList:
    """Use ?date=YYYY-MM-DD for one day, or ?from=...&to=... for a week view."""
    if date is not None:
        date_from = date_to = date
    if date_from is None or date_to is None:
        raise AppError(422, "INVALID_RANGE", "Give ?date= or both ?from= and ?to=.")
    return dashboard_service.list_appointments(db, owner, date_from, date_to)


@router.patch("/appointments/{appointment_id}")
def update_appointment(
    appointment_id: int,
    data: StatusUpdate,
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> AppointmentOut:
    return dashboard_service.update_status(db, owner, appointment_id, data.status)


@router.get("/stats")
def stats(
    month: Annotated[str, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$", description="YYYY-MM")],
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> MonthStats:
    year, mon = (int(p) for p in month.split("-"))
    return dashboard_service.month_stats(db, owner, year, mon)
