from datetime import time

from sqlalchemy import CheckConstraint, ForeignKey, Index, SmallInteger, Time, text
from sqlalchemy.dialects.postgresql import ExcludeConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base

# Times have no range type, so anchor them to a fixed date to compare as ranges.
_SESSION_RANGE = text("tsrange('2000-01-01'::date + open_time, '2000-01-01'::date + close_time)")


class WorkingHours(Base):
    """One row per open session. A day can have several sessions (breaks in between),
    e.g. a clinic: 09:00-13:00, 14:00-17:00, 18:00-21:00.
    weekday follows Python: 0 = Monday ... 6 = Sunday. A weekday with no rows is closed."""

    __tablename__ = "working_hours"
    __table_args__ = (
        CheckConstraint("weekday BETWEEN 0 AND 6", name="ck_working_hours_weekday"),
        CheckConstraint("open_time < close_time", name="ck_working_hours_order"),
        ExcludeConstraint(
            ("business_id", "="),
            ("weekday", "="),
            (_SESSION_RANGE, "&&"),
            name="ex_working_hours_no_overlap",
            using="gist",
        ),
        Index("ix_working_hours_business_weekday", "business_id", "weekday"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), index=True
    )
    weekday: Mapped[int] = mapped_column(SmallInteger)
    open_time: Mapped[time] = mapped_column(Time)
    close_time: Mapped[time] = mapped_column(Time)
