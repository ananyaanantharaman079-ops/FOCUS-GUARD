from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import ActivityEvent, FocusProfile, FocusSession
from backend.schemas import EventCreate, EventResponse


router = APIRouter(prefix="/api/events", tags=["events"])


@router.post("", response_model=EventResponse, status_code=201)
def create_event(payload: EventCreate, db: Session = Depends(get_db)):
    if db.get(FocusProfile, payload.profile_id) is None:
        raise HTTPException(status_code=404, detail="Focus profile not found")
    if payload.session_id is not None and db.get(FocusSession, payload.session_id) is None:
        raise HTTPException(status_code=404, detail="Focus session not found")

    event = ActivityEvent(**payload.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


@router.get("", response_model=list[EventResponse])
def list_events(db: Session = Depends(get_db)):
    return db.query(ActivityEvent).order_by(ActivityEvent.timestamp.desc()).all()
