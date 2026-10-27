"""Schemas for the owner's own business setup: profile, services, working hours."""

import re
from datetime import time
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    Field,
    field_serializer,
    field_validator,
    model_validator,
)

from app.schemas.common import normalize_phone, validate_slug, validate_timezone

HEX_RE = re.compile(r"^#[0-9a-fA-F]{6}$")
FONTS = Literal["inter", "manrope", "dm-sans", "playfair", "poppins"]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


# --- business -------------------------------------------------------------------------------


class Theme(Strict):
    """Per-business branding. Applied as CSS variables; no core logic depends on it."""

    primary: str = "#0F766E"
    accent: str = "#F59E0B"
    font: FONTS = "inter"
    logo_url: str | None = Field(None, max_length=500)
    style: Literal["clinic", "salon", "wellness"] = "salon"

    @field_validator("primary", "accent")
    @classmethod
    def _hex(cls, v: str) -> str:
        if not HEX_RE.match(v):
            raise ValueError("Use a colour like #0F766E")
        return v.upper()

    @field_validator("logo_url")
    @classmethod
    def _https(cls, v: str | None) -> str | None:
        if v and not v.startswith("https://"):
            raise ValueError("Logo must be an https:// link")
        return v


class BusinessUpdate(Strict):
    name: str | None = Field(None, min_length=2, max_length=120)
    slug: Annotated[str, AfterValidator(validate_slug)] | None = None
    phone: Annotated[str, AfterValidator(normalize_phone)] | None = None
    timezone: Annotated[str, AfterValidator(validate_timezone)] | None = None
    theme: Theme | None = None


class BusinessProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    slug: str
    phone: str
    plan: str
    timezone: str
    theme: Theme

    @field_validator("theme", mode="before")
    @classmethod
    def _fill_defaults(cls, v: dict | None) -> Theme:
        return Theme(**(v or {}))


# --- services -------------------------------------------------------------------------------

Duration = Annotated[int, Field(ge=5, le=480, multiple_of=5)]
Price = Annotated[Decimal, Field(ge=0, le=1_000_000, max_digits=9, decimal_places=2)]


class ServiceCreate(Strict):
    name: str = Field(min_length=2, max_length=120)
    duration_min: Duration
    price: Price
    is_active: bool = True


class ServiceUpdate(Strict):
    name: str | None = Field(None, min_length=2, max_length=120)
    duration_min: Duration | None = None
    price: Price | None = None
    is_active: bool | None = None


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    duration_min: int
    price: Decimal
    is_active: bool

    @field_serializer("price")
    def _money(self, v: Decimal) -> str:
        return str(v.quantize(Decimal("0.01")))  # always "300.00", whether fresh or reloaded


# --- working hours ----------------------------------------------------------------------


MAX_SESSIONS_PER_DAY = 3


class TimeRange(Strict):
    open_time: time
    close_time: time

    @model_validator(mode="after")
    def _check(self) -> "TimeRange":
        if self.open_time >= self.close_time:
            raise ValueError("Opening time must be before closing time")
        for t in (self.open_time, self.close_time):
            if t.second or t.microsecond or t.minute % 5:
                raise ValueError("Times must be on a 5-minute mark, e.g. 09:00 or 17:30")
        return self


class DayHours(Strict):
    """Open sessions for one weekday; the gaps between them are breaks."""

    weekday: int = Field(ge=0, le=6, description="0 = Monday ... 6 = Sunday")
    sessions: list[TimeRange] = Field(min_length=1, max_length=MAX_SESSIONS_PER_DAY)

    @field_validator("sessions")
    @classmethod
    def _no_overlap(cls, v: list[TimeRange]) -> list[TimeRange]:
        v = sorted(v, key=lambda s: s.open_time)
        for prev, nxt in zip(v, v[1:], strict=False):
            if nxt.open_time <= prev.close_time:
                raise ValueError("Sessions must not overlap and need a break between them")
        return v


class WeekHours(Strict):
    """The full week. Any weekday not listed is closed."""

    days: list[DayHours] = Field(max_length=7)

    @field_validator("days")
    @classmethod
    def _unique_days(cls, v: list[DayHours]) -> list[DayHours]:
        if len({d.weekday for d in v}) != len(v):
            raise ValueError("Each weekday can appear only once")
        return sorted(v, key=lambda d: d.weekday)


class SessionOut(BaseModel):
    open_time: time
    close_time: time


class DayHoursOut(BaseModel):
    weekday: int
    is_open: bool
    sessions: list[SessionOut] = []
