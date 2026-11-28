from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_profile_session_event_report_integration() -> None:
    with client:
        profiles = client.get("/api/profiles")
        assert profiles.status_code == 200
        profile_id = profiles.json()[0]["id"]

        session_response = client.post(
            "/api/sessions",
            json={
                "profile_id": profile_id,
                "goal": "Integration verification",
                "planned_duration": 25,
            },
        )
        assert session_response.status_code == 201
        session = session_response.json()

        event_response = client.post(
            "/api/events",
            json={
                "session_id": session["id"],
                "profile_id": profile_id,
                "event_type": "blocked_attempt",
                "website_domain": "instagram.com",
            },
        )
        assert event_response.status_code == 201

        completed = client.put(
            f"/api/sessions/{session['id']}",
            json={"action": "complete"},
        )
        assert completed.status_code == 200
        assert completed.json()["status"] == "completed"

        weekly = client.get("/api/analytics/weekly")
        csv_response = client.get("/api/reports/export/csv?period=weekly")

    assert weekly.status_code == 200
    assert weekly.json()["blocked_attempts"] >= 1
    assert csv_response.status_code == 200
    assert "text/csv" in csv_response.headers["content-type"]


def test_backend_restarts_preserve_profiles() -> None:
    with client:
        before = client.get("/api/profiles")
    with client:
        after = client.get("/api/profiles")

    assert before.status_code == 200
    assert after.status_code == 200
    assert before.json() == after.json()


def test_missing_profile_does_not_create_session() -> None:
    with client:
        response = client.post(
            "/api/sessions",
            json={
                "profile_id": 999999,
                "goal": "Should fail",
                "planned_duration": 25,
            },
        )

    assert response.status_code == 404
