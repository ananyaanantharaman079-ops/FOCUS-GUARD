import json
from pathlib import Path


PROJECT_ROOT = Path(__file__).resolve().parent.parent
CONTENT_SCRIPT = PROJECT_ROOT / "extension" / "content" / "youtube-filter.js"
MANIFEST = PROJECT_ROOT / "extension" / "manifest.json"


def test_youtube_content_script_is_declared() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    content_scripts = manifest["content_scripts"]

    assert any(
        "extension/content/youtube-filter.js" in script["js"][0]
        or script["js"][0] == "content/youtube-filter.js"
        for script in content_scripts
    )


def test_youtube_script_has_fail_safe_and_spa_handling() -> None:
    source = CONTENT_SCRIPT.read_text(encoding="utf-8")

    assert "restrictWatchPage" in source
    assert "could not verify" in source
    assert "yt-navigate-finish" in source
    assert "MutationObserver" in source
    assert "applyShortsFilter" in source
    assert 'document.addEventListener("play"' in source
    assert "media.pause()" in source
    assert "requestAnimationFrame" in source


def test_youtube_filter_starts_before_page_media_can_play() -> None:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    youtube_script = next(
        script
        for script in manifest["content_scripts"]
        if "content/youtube-filter.js" in script["js"]
    )

    assert youtube_script["run_at"] == "document_start"
