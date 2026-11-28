from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.database import Base


class FocusProfile(Base):
    __tablename__ = "profiles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    name: Mapped[str] = mapped_column(String(100), nullable=False, unique=True)
    blocked_websites: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    allowed_websites: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    allowed_youtube_channels: Mapped[list] = mapped_column(JSON, nullable=False, default=list)
    youtube_filter_enabled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    hide_shorts: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    timer_duration: Mapped[int] = mapped_column(Integer, nullable=False, default=50)
    strict_mode: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    emergency_override_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=5)
    emergency_override_limit: Mapped[int] = mapped_column(Integer, nullable=False, default=2)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    sessions: Mapped[list["FocusSession"]] = relationship(back_populates="profile")


class FocusSession(Base):
    __tablename__ = "focus_sessions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("profiles.id"),
        nullable=False,
        index=True,
    )
    goal: Mapped[str] = mapped_column(String(250), nullable=False, default="")
    start_time: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    end_time: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    paused_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    planned_duration: Mapped[int] = mapped_column(Integer, nullable=False)
    actual_duration: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    accumulated_seconds: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="running")

    profile: Mapped[FocusProfile] = relationship(back_populates="sessions")


class ActivityEvent(Base):
    __tablename__ = "activity_events"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    session_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("focus_sessions.id"),
        nullable=True,
        index=True,
    )
    profile_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("profiles.id"),
        nullable=False,
        index=True,
    )
    event_type: Mapped[str] = mapped_column(String(50), nullable=False)
    website_domain: Mapped[str] = mapped_column(String(253), nullable=False, default="")
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
