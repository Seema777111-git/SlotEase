"""Owner dashboard: appointment lists, status changes, monthly stats."""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, field_serializer


def money(v: Decimal) -> str:
    return str(Decimal(v).quantize(Decimal("0.01")))


class StatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["booked", "completed", "cancelled", "no_show"]


class ServiceBrief(BaseModel):
    id: int
    name: str
    price: Decimal

    @field_serializer("price")
    def _money(self, v: Decimal) -> str:
        return money(v)


class CustomerBrief(BaseModel):
    id: int
    name: str
    phone: str


class AppointmentOut(BaseModel):
    id: int
    booking_id: str
    start_time: datetime
    end_time: datetime
    status: str
    note: str | None
    service: ServiceBrief
    customer: CustomerBrief
    whatsapp_url: str  # owner taps to send the customer a confirmation


class DaySummary(BaseModel):
    bookings: int  # not cancelled
    no_shows: int
    estimated_revenue: Decimal  # completed + booked

    @field_serializer("estimated_revenue")
    def _money(self, v: Decimal) -> str:
        return money(v)


class AppointmentList(BaseModel):
    timezone: str
    date_from: date
    date_to: date
    summary: DaySummary
    appointments: list[AppointmentOut]


class WeekdayCount(BaseModel):
    weekday: int
    name: str
    bookings: int


class DayCount(BaseModel):
    date: date
    bookings: int


class MonthStats(BaseModel):
    month: str  # YYYY-MM
    timezone: str
    bookings: int  # not cancelled
    completed: int
    no_shows: int
    cancelled: int
    no_show_rate: float  # % of finished appointments: no_show / (completed + no_show)
    estimated_revenue: Decimal  # completed + booked
    busiest_day: str | None
    by_weekday: list[WeekdayCount]
    by_day: list[DayCount]

    @field_serializer("estimated_revenue")
    def _money(self, v: Decimal) -> str:
        return money(v)
