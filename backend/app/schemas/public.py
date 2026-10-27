"""What customers (no login) can see on a business's booking page."""

from datetime import date, datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, field_serializer

from app.schemas.owner import DayHoursOut, Theme


class PublicBusiness(BaseModel):
    name: str
    slug: str
    phone: str
    timezone: str
    theme: Theme
    hours: list[DayHoursOut]
    booking_window_days: int
    slot_step_min: int


class PublicService(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    duration_min: int
    price: Decimal

    @field_serializer("price")
    def _money(self, v: Decimal) -> str:
        return str(v.quantize(Decimal("0.01")))


class SlotOut(BaseModel):
    start_time: datetime
    end_time: datetime
    label: str  # "17:30" in the business's local time


class SlotsResponse(BaseModel):
    date: date
    timezone: str
    service_id: int
    duration_min: int
    is_open: bool  # False = closed that day (vs. open but fully booked)
    slots: list[SlotOut]
