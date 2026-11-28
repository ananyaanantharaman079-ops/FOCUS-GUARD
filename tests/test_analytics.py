from datetime import date

from fastapi.testclient import TestClient

from backend.database import SessionLocal
from backend.main import app
from backend.services.analytics_service import AnalyticsService


client = TestClient(app)


def test_weekly_and_monthly_analytics_endpoints() -> None:
    with client:
        weekly = client.get("/api/analytics/weekly")
        monthly = client.get("/api/analytics/monthly")

    assert weekly.status_code == 200
    assert monthly.status_code == 200
    assert weekly.json()["report_type"] == "weekly"
    assert monthly.json()["report_type"] == "monthly"
    assert isinstance(weekly.json()["daily_trend"], list)
    assert len(monthly.json()["daily_trend"]) >= 28


def test_aggregate_has_real_metric_shape() -> None:
    db = SessionLocal()
    try:
        data = AnalyticsService(db).aggregate(date(2026, 11, 23), date(2026, 11, 29))
    finally:
        db.close()

    assert "total_focus_seconds" in data
    assert "completion_rate" in data
    assert "focus_consistency" in data
    assert "top_distractions" in data
    assert "recommendations" in data


def test_weekly_csv_export() -> None:
    with client:
        response = client.get("/api/reports/export/csv?period=weekly")

    assert response.status_code == 200
    assert "text/csv" in response.headers["content-type"]
    assert "date,focus_minutes" in response.text
