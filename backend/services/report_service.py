import csv
import io
from datetime import date

from sqlalchemy.orm import Session

from backend.services.analytics_service import AnalyticsService


class ReportService:
    def __init__(self, db: Session):
        self.analytics = AnalyticsService(db)

    def weekly(self, as_of: date) -> dict:
        return self.analytics.weekly(as_of)

    def monthly(self, as_of: date) -> dict:
        return self.analytics.monthly(as_of)

    def csv(self, as_of: date, period: str = "weekly") -> str:
        data = (
            self.analytics.weekly(as_of)
            if period == "weekly"
            else self.analytics.monthly(as_of)
        )
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(["date", "focus_minutes"])
        for day in data["daily_trend"]:
            writer.writerow([day["date"], day["minutes"]])
        writer.writerow([])
        writer.writerow(["metric", "value"])
        writer.writerow(["total_focus_hours", data["total_focus_hours"]])
        writer.writerow(["completed_sessions", data["completed_sessions"]])
        writer.writerow(["interrupted_sessions", data["interrupted_sessions"]])
        writer.writerow(["blocked_attempts", data["blocked_attempts"]])
        writer.writerow(["completion_rate", data["completion_rate"]])
        writer.writerow(["focus_consistency", data["focus_consistency"]])
        return output.getvalue()
