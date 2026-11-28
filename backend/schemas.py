from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


def normalize_domains(values: list[str]) -> list[str]:
    normalized = []
    for value in values:
        domain = value.strip().lower()
        if domain.startswith(("http://", "https://")):
            from urllib.parse import urlparse
            parsed = urlparse(domain)
            domain = parsed.netloc or parsed.path
        domain = domain.strip().rstrip(".").lstrip("*.")
        domain = domain.split("/")[0]
        if domain and domain not in normalized:
            normalized.append(domain)
    return normalized


def normalize_youtube_channels(values: list[str]) -> list[str]:
    normalized = []
    for value in values:
        channel = value.strip()
        if not channel:
            continue
        if channel.startswith(("http://", "https://")):
            from urllib.parse import urlparse
            parsed = urlparse(channel)
            path = parsed.path.strip("/")
            if path.startswith("channel/"):
                channel = "channel/" + path.split("/", 1)[1]
            elif path.startswith("@"):
                channel = path
            else:
                channel = path
        channel = channel.strip().rstrip("/")
        if channel and channel not in normalized:
            normalized.append(channel)
    return normalized


class ProfileBase(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    blocked_websites: list[str] = Field(default_factory=list)
    allowed_websites: list[str] = Field(default_factory=list)
    allowed_youtube_channels: list[str] = Field(default_factory=list)
    youtube_filter_enabled: bool = True
    hide_shorts: bool = True
    timer_duration: int = Field(default=50, ge=1, le=1440)
    strict_mode: bool = False
    emergency_override_minutes: int = Field(default=5, ge=1, le=60)
    emergency_override_limit: int = Field(default=2, ge=0, le=10)

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Profile name cannot be blank")
        return value

    @field_validator("blocked_websites", "allowed_websites")
    @classmethod
    def validate_domains(cls, values: list[str]) -> list[str]:
        return normalize_domains(values)

    @field_validator("allowed_youtube_channels")
    @classmethod
    def validate_channels(cls, values: list[str]) -> list[str]:
        return normalize_youtube_channels(values)


class ProfileCreate(ProfileBase):
    pass


class ProfileUpdate(ProfileBase):
    pass


class ProfileResponse(ProfileBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime
    updated_at: datetime


class SessionCreate(BaseModel):
    profile_id: int = Field(gt=0)
    goal: str = Field(default="", max_length=250)
    planned_duration: int | None = Field(default=None, ge=1, le=1440)

    @field_validator("goal")
    @classmethod
    def validate_goal(cls, value: str) -> str:
        return value.strip()


class SessionUpdate(BaseModel):
    action: str = Field(pattern="^(pause|resume|end|complete|interrupt)$")


class SessionResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    profile_id: int
    goal: str
    start_time: datetime
    end_time: datetime | None
    paused_at: datetime | None = None
    planned_duration: int
    actual_duration: float
    accumulated_seconds: float
    status: str


class EventCreate(BaseModel):
    session_id: int | None = None
    profile_id: int = Field(gt=0)
    event_type: str = Field(min_length=1, max_length=50)
    website_domain: str = Field(default="", max_length=253)

    @field_validator("event_type", "website_domain")
    @classmethod
    def strip_event_values(cls, value: str) -> str:
        return value.strip().lower()


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    session_id: int | None
    profile_id: int
    event_type: str
    website_domain: str
    timestamp: datetime
