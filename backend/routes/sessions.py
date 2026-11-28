from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import ActivityEvent, FocusProfile, FocusSession
from backend.schemas import SessionCreate, SessionResponse, SessionUpdate


router = APIRouter(prefix="/api/sessions", tags=["sessions"])


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime) -> datetime:
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value


@router.post("", response_model=SessionResponse, status_code=201)
def start_session(payload: SessionCreate, db: Session = Depends(get_db)):
    profile = db.get(FocusProfile, payload.profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Focus profile not found")

    running = db.query(FocusSession).filter(FocusSession.status.in_(["running", "paused"])).first()
    if running:
        raise HTTPException(status_code=409, detail="A focus session is already active")

    duration = payload.planned_duration or profile.timer_duration
    session = FocusSession(
        profile_id=profile.id,
        goal=payload.goal,
        planned_duration=duration,
        accumulated_seconds=0,
        actual_duration=0,
        status="running",
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("", response_model=list[SessionResponse])
def list_sessions(db: Session = Depends(get_db)):
    return db.query(FocusSession).order_by(FocusSession.start_time.desc()).all()


@router.put("/{session_id}", response_model=SessionResponse)
def update_session(session_id: int, payload: SessionUpdate, db: Session = Depends(get_db)):
    session = db.get(FocusSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Focus session not found")

    now = utc_now()
    action = payload.action

    if action == "pause":
        if session.status != "running":
            raise HTTPException(status_code=409, detail="Only a running session can be paused")
        elapsed = max(0.0, (as_utc(now) - as_utc(session.start_time)).total_seconds())
        session.accumulated_seconds = float(session.accumulated_seconds or 0) + elapsed
        session.actual_duration = float(session.accumulated_seconds)
        session.paused_at = now
        session.status = "paused"

    elif action == "resume":
        if session.status != "paused" or session.paused_at is None:
            raise HTTPException(status_code=409, detail="Only a paused session can be resumed")
        session.start_time = now
        session.paused_at = None
        session.status = "running"

    elif action in {"end", "complete", "interrupt"}:
        if session.status == "running":
            elapsed = max(0.0, (as_utc(now) - as_utc(session.start_time)).total_seconds())
            session.accumulated_seconds = float(session.accumulated_seconds or 0) + elapsed
        elif session.status == "paused":
            session.accumulated_seconds = float(session.accumulated_seconds or 0)
        if session.status in {"running", "paused"}:
            session.actual_duration = float(session.accumulated_seconds)
            session.end_time = now
            if action == "interrupt":
                session.status = "interrupted"
            else:
                session.status = "completed"

    db.commit()
    db.refresh(session)
    return session
