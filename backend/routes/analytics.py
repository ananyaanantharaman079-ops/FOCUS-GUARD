from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.services.analytics_service import AnalyticsService


router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/weekly")
def weekly_analytics(
    as_of: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).weekly(as_of or date.today())


@router.get("/monthly")
def monthly_analytics(
    as_of: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return AnalyticsService(db).monthly(as_of or date.today())
