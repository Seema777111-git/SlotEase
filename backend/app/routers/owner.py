from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.auth.dependencies import require_owner
from app.database import get_db
from app.models import User
from app.schemas.owner import (
    BusinessProfile,
    BusinessUpdate,
    DayHoursOut,
    ServiceCreate,
    ServiceOut,
    ServiceUpdate,
    WeekHours,
)
from app.services import owner_service

router = APIRouter(tags=["owner"])


@router.get("/business")
def get_business(
    owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> BusinessProfile:
    return BusinessProfile.model_validate(owner_service.get_business(db, owner))


@router.patch("/business")
def update_business(
    data: BusinessUpdate, owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> BusinessProfile:
    return BusinessProfile.model_validate(owner_service.update_business(db, owner, data))


@router.get("/services")
def list_services(
    owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> list[ServiceOut]:
    return [ServiceOut.model_validate(s) for s in owner_service.list_services(db, owner)]


@router.post("/services", status_code=status.HTTP_201_CREATED)
def create_service(
    data: ServiceCreate, owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> ServiceOut:
    return ServiceOut.model_validate(owner_service.create_service(db, owner, data))


@router.get("/services/{service_id}")
def get_service(
    service_id: int, owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> ServiceOut:
    return ServiceOut.model_validate(owner_service.get_service(db, owner, service_id))


@router.patch("/services/{service_id}")
def update_service(
    service_id: int,
    data: ServiceUpdate,
    owner: User = Depends(require_owner),
    db: Session = Depends(get_db),
) -> ServiceOut:
    return ServiceOut.model_validate(owner_service.update_service(db, owner, service_id, data))


@router.delete("/services/{service_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_service(
    service_id: int, owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> Response:
    owner_service.delete_service(db, owner, service_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/working-hours")
def get_working_hours(
    owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> list[DayHoursOut]:
    return owner_service.get_week(db, owner)


@router.put("/working-hours")
def put_working_hours(
    data: WeekHours, owner: User = Depends(require_owner), db: Session = Depends(get_db)
) -> list[DayHoursOut]:
    return owner_service.replace_week(db, owner, data)
