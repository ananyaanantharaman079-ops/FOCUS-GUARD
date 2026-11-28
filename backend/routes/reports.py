from datetime import date

from fastapi import APIRouter, Depends, Query
from fastapi.responses import PlainTextResponse
from sqlalchemy.orm import Session

from backend.database import get_db
from backend.services.report_service import ReportService


router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/weekly")
def weekly_report(
    as_of: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return ReportService(db).weekly(as_of or date.today())


@router.get("/monthly")
def monthly_report(
    as_of: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    return ReportService(db).monthly(as_of or date.today())


@router.get("/export/csv")
def csv_report(
    period: str = Query(default="weekly", pattern="^(weekly|monthly)$"),
    as_of: date | None = Query(default=None),
    db: Session = Depends(get_db),
):
    content = ReportService(db).csv(as_of or date.today(), period)
    filename = f"focusguard-{period}-{as_of or date.today()}.csv"
    return PlainTextResponse(
        content,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
        },
        media_type="text/csv",
    )
