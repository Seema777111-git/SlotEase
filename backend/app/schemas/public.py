"""What customers (no login) can see on a business's booking page."""

from datetime import date, datetime
from decimal import Decimal
from typing import Annotated

from pydantic import (
    AfterValidator,
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    field_serializer,
    field_validator,
)

from app.schemas.common import normalize_phone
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


class BookingRequest(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)

    service_id: int = Field(gt=0)
    start_time: AwareDatetime  # must include an offset, e.g. 2026-10-10T17:30:00+05:30
    name: str = Field(min_length=2, max_length=80)
    phone: Annotated[str, AfterValidator(normalize_phone)]
    note: str | None = Field(None, max_length=300)

    @field_validator("note")
    @classmethod
    def _blank_to_none(cls, v: str | None) -> str | None:
        return v or None


class NotificationOut(BaseModel):
    sent: bool  # True only if a message was really delivered by us (never, for now)
    channel: str
    whatsapp_url: str  # customer taps it; WhatsApp opens with the message ready


class BookingResponse(BaseModel):
    booking_id: str
    service: str
    start_time: datetime
    end_time: datetime
    status: str
    message: str
    business: str
    customer: str
    notification: NotificationOut
