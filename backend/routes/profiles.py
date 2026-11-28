from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.models import FocusProfile
from backend.schemas import ProfileCreate, ProfileResponse, ProfileUpdate


router = APIRouter(prefix="/api/profiles", tags=["profiles"])


@router.get("", response_model=list[ProfileResponse])
def list_profiles(db: Session = Depends(get_db)):
    return db.query(FocusProfile).order_by(FocusProfile.id.asc()).all()


@router.get("/{profile_id}", response_model=ProfileResponse)
def get_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.get(FocusProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Focus profile not found")
    return profile


@router.post("", response_model=ProfileResponse, status_code=status.HTTP_201_CREATED)
def create_profile(payload: ProfileCreate, db: Session = Depends(get_db)):
    existing = db.query(FocusProfile).filter(FocusProfile.name == payload.name).first()
    if existing:
        raise HTTPException(status_code=409, detail="A profile with this name already exists")

    profile = FocusProfile(**payload.model_dump())
    db.add(profile)
    db.commit()
    db.refresh(profile)
    return profile


@router.put("/{profile_id}", response_model=ProfileResponse)
def update_profile(profile_id: int, payload: ProfileUpdate, db: Session = Depends(get_db)):
    profile = db.get(FocusProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Focus profile not found")

    existing = (
        db.query(FocusProfile)
        .filter(FocusProfile.name == payload.name, FocusProfile.id != profile_id)
        .first()
    )
    if existing:
        raise HTTPException(status_code=409, detail="A profile with this name already exists")

    for field, value in payload.model_dump().items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


@router.delete("/{profile_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.get(FocusProfile, profile_id)
    if profile is None:
        raise HTTPException(status_code=404, detail="Focus profile not found")
    db.delete(profile)
    db.commit()
