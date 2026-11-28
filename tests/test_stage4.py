import json
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parent.parent
EXTENSION_ROOT = PROJECT_ROOT / "extension"


def test_extension_manifest_has_blocking_permissions() -> None:
    manifest = json.loads(
        (EXTENSION_ROOT / "manifest.json").read_text(encoding="utf-8")
    )

    assert "declarativeNetRequest" in manifest["permissions"]
    assert "declarativeNetRequestWithHostAccess" in manifest["permissions"]
    assert "blocked/blocked.html" in manifest["web_accessible_resources"][0]["resources"]


def test_restriction_page_files_exist() -> None:
    assert (EXTENSION_ROOT / "blocked" / "blocked.html").is_file()
    assert (EXTENSION_ROOT / "blocked" / "blocked.css").is_file()
    assert (EXTENSION_ROOT / "blocked" / "blocked.js").is_file()


def test_service_worker_contains_profile_restriction_logic() -> None:
    source = (
        EXTENSION_ROOT / "background" / "service-worker.js"
    ).read_text(encoding="utf-8")

    assert "applyProfileRestrictions" in source
    assert "EMERGENCY_ACCESS" in source
    assert "declarativeNetRequest.updateDynamicRules" in source


def test_blocked_page_receives_original_domain_for_emergency_access() -> None:
    worker = (
        EXTENSION_ROOT / "background" / "service-worker.js"
    ).read_text(encoding="utf-8")
    blocked_page = (
        EXTENSION_ROOT / "blocked" / "blocked.js"
    ).read_text(encoding="utf-8")

    assert "redirectAction(domain)" in worker
    assert "?domain=${encodeURIComponent(domain)}" in worker
    assert 'searchParams.get("domain")' in blocked_page


def test_extension_registers_dashboard_bridge_for_deployed_site() -> None:
    manifest = json.loads(
        (EXTENSION_ROOT / "manifest.json").read_text(encoding="utf-8")
    )

    bridge = next(
        item
        for item in manifest["content_scripts"]
        if "content/dashboard-bridge.js" in item["js"]
    )
    assert "https://focus-guard-01xq.onrender.com/*" in bridge["matches"]
    assert (EXTENSION_ROOT / "content" / "dashboard-bridge.js").is_file()
