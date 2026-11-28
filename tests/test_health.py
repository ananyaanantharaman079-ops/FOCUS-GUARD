from fastapi.testclient import TestClient

from backend.main import app


client = TestClient(app)


def test_health_check() -> None:
    response = client.get("/api/health")

    assert response.status_code == 200
    assert response.json() == {
        "status": "ok",
        "service": "FocusGuard",
        "version": "0.1.0",
    }


def test_dashboard_serves_html() -> None:
    response = client.get("/dashboard")

    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "FocusGuard Dashboard" in response.text


def test_root_serves_dashboard() -> None:
    response = client.get("/")

    assert response.status_code == 200
    assert "text/html" in response.headers["content-type"]
    assert "FocusGuard Dashboard" in response.text


def test_dashboard_styles_are_available() -> None:
    response = client.get("/static/styles.css")
    css = response.text.replace("\r\n", "\n")

    assert response.status_code == 200
    assert "text/css" in response.headers["content-type"]
    assert "#start-session-placeholder" in css
    assert "background: var(--navy-800);\n  color: #fff;" in css


def test_dashboard_favicon_is_available() -> None:
    response = client.get("/static/focusguard-icon.png")

    assert response.status_code == 200
    assert "image/png" in response.headers["content-type"]
    assert response.content.startswith(b"\x89PNG\r\n\x1a\n")


def test_dashboard_brand_uses_focusguard_icon() -> None:
    response = client.get("/dashboard")

    assert response.status_code == 200
    assert '<img class="brand-mark" src="/static/focusguard-icon.png"' in response.text


def test_dashboard_does_not_show_settings_tab() -> None:
    response = client.get("/dashboard")

    assert response.status_code == 200
    assert 'data-page="settings"' not in response.text
    assert 'id="settings-page"' not in response.text
