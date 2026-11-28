from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)
TEST_PROFILE_NAME = "Pytest Focus Profile"


def cleanup_test_profile() -> None:
    response = client.get("/api/profiles")
    for profile in response.json():
        if profile["name"].startswith(TEST_PROFILE_NAME):
            client.delete(f"/api/profiles/{profile['id']}")


def test_default_profiles_are_seeded() -> None:
    with client:
        response = client.get("/api/profiles")

    assert response.status_code == 200
    names = {profile["name"] for profile in response.json()}
    assert {
        "Study Mode",
        "Creative Mode",
        "Coding Mode",
        "Deep Work Mode",
    }.issubset(names)


def test_profile_crud_and_domain_validation() -> None:
    cleanup_test_profile()
    payload = {
        "name": TEST_PROFILE_NAME,
        "blocked_websites": ["https://Instagram.com/path", "reddit.com", "instagram.com"],
        "allowed_websites": ["https://GitHub.com/docs"],
        "allowed_youtube_channels": ["@FocusChannel"],
        "youtube_filter_enabled": True,
        "hide_shorts": True,
        "timer_duration": 45,
        "strict_mode": False,
        "emergency_override_minutes": 5,
        "emergency_override_limit": 2,
    }

    with client:
        create_response = client.post("/api/profiles", json=payload)

    assert create_response.status_code == 201
    created = create_response.json()
    assert created["blocked_websites"] == ["instagram.com", "reddit.com"]
    assert created["allowed_websites"] == ["github.com"]

    profile_id = created["id"]
    updated_payload = {**payload, "name": f"{TEST_PROFILE_NAME} Updated", "timer_duration": 75}
    with client:
        update_response = client.put(f"/api/profiles/{profile_id}", json=updated_payload)
        delete_response = client.delete(f"/api/profiles/{profile_id}")

    assert update_response.status_code == 200
    assert update_response.json()["timer_duration"] == 75
    assert delete_response.status_code == 204


def test_invalid_profile_input_is_rejected() -> None:
    response = client.post(
        "/api/profiles",
        json={
            "name": " ",
            "timer_duration": 0,
        },
    )

    assert response.status_code == 422
