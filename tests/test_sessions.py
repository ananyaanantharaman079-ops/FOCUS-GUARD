from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_session_lifecycle() -> None:
    with client:
        profiles = client.get("/api/profiles").json()
        profile_id = profiles[0]["id"]

        created = client.post(
            "/api/sessions",
            json={
                "profile_id": profile_id,
                "goal": "Complete test tasks",
                "planned_duration": 1,
            },
        )

    assert created.status_code == 201
    session = created.json()
    session_id = session["id"]
    assert session["status"] == "running"
    assert session["goal"] == "Complete test tasks"

    with client:
        paused = client.put(
            f"/api/sessions/{session_id}",
            json={"action": "pause"},
        )
        resumed = client.put(
            f"/api/sessions/{session_id}",
            json={"action": "resume"},
        )
        completed = client.put(
            f"/api/sessions/{session_id}",
            json={"action": "complete"},
        )

    assert paused.status_code == 200
    assert paused.json()["status"] == "paused"
    assert resumed.status_code == 200
    assert resumed.json()["status"] == "running"
    assert completed.status_code == 200
    assert completed.json()["status"] == "completed"
    assert completed.json()["end_time"] is not None


def test_activity_event_creation() -> None:
    with client:
        profile_id = client.get("/api/profiles").json()[0]["id"]
        response = client.post(
            "/api/events",
            json={
                "profile_id": profile_id,
                "event_type": "blocked_attempt",
                "website_domain": "Instagram.com",
            },
        )

    assert response.status_code == 201
    event = response.json()
    assert event["event_type"] == "blocked_attempt"
    assert event["website_domain"] == "instagram.com"
