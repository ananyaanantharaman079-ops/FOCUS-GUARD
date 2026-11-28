import json
from pathlib import Path


ROOT = Path(__file__).resolve().parent.parent


def test_blocked_page_exposes_emergency_options() -> None:
    html = (ROOT / "extension" / "blocked" / "blocked.html").read_text(
        encoding="utf-8"
    )
    assert "data-minutes=\"2\"" in html
    assert "data-minutes=\"5\"" in html
    assert "Return to focus" in html


def test_service_worker_tracks_session_override_limit_and_restore() -> None:
    source = (
        ROOT / "extension" / "background" / "service-worker.js"
    ).read_text(encoding="utf-8")

    assert "START_SESSION" in source
    assert "END_SESSION" in source
    assert "emergency_override_limit" in source
    assert "chrome.alarms.create" in source
    assert "removeRuleIds" in source


def test_extension_manifest_is_valid_json() -> None:
    json.loads(
        (ROOT / "extension" / "manifest.json").read_text(encoding="utf-8")
    )
