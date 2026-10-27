import enum
from datetime import datetime

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    ForeignKeyConstraint,
    Index,
    String,
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base
from app.models.base import CreatedAtMixin


class AppointmentStatus(enum.StrEnum):
    BOOKED = "booked"
    COMPLETED = "completed"
    CANCELLED = "cancelled"
    NO_SHOW = "no_show"


class NotifyStatus(enum.StrEnum):
    NOT_CONFIGURED = "not_configured"
    SENT = "sent"
    FAILED = "failed"


# Cancelled appointments free their slot; every other status keeps it.
ACTIVE = text("status <> 'cancelled'")


class Appointment(CreatedAtMixin, Base):
    __tablename__ = "appointments"
    __table_args__ = (
        CheckConstraint(
            "status IN ('booked', 'completed', 'cancelled', 'no_show')",
            name="ck_appointments_status",
        ),
        CheckConstraint(
            "notify_status IN ('not_configured', 'sent', 'failed')",
            name="ck_appointments_notify_status",
        ),
        CheckConstraint("end_time > start_time", name="ck_appointments_time_order"),
        # Same-tenant references: a booking can't point at another business's service/customer.
        ForeignKeyConstraint(
            ["business_id", "service_id"],
            ["services.business_id", "services.id"],
            name="fk_appointments_service_same_business",
            ondelete="RESTRICT",
        ),
        ForeignKeyConstraint(
            ["business_id", "customer_id"],
            ["customers.business_id", "customers.id"],
            name="fk_appointments_customer_same_business",
            ondelete="RESTRICT",
        ),
        UniqueConstraint("business_id", "reference", name="uq_appointments_business_reference"),
        # Use case rule: one booking per start time per business.
        Index(
            "uq_appointments_business_start_active",
            "business_id",
            "start_time",
            unique=True,
            postgresql_where=ACTIVE,
        ),
        # Stronger rule: no two active bookings may overlap in time.
        ExcludeConstraint(
            ("business_id", "="),
            (func.tstzrange(text("start_time"), text("end_time"), "[)"), "&&"),
            name="ex_appointments_no_overlap",
            using="gist",
            where=ACTIVE,
        ),
        Index("ix_appointments_business_start", "business_id", "start_time"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    business_id: Mapped[int] = mapped_column(ForeignKey("businesses.id", ondelete="CASCADE"))
    service_id: Mapped[int]
    customer_id: Mapped[int]
    reference: Mapped[str] = mapped_column(String(24))
    start_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    end_time: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(12), server_default=AppointmentStatus.BOOKED.value)
    note: Mapped[str | None] = mapped_column(String(300))  # optional, from the customer
    notify_status: Mapped[str] = mapped_column(
        String(16), server_default=NotifyStatus.NOT_CONFIGURED.value
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
