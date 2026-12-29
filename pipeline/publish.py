from __future__ import annotations

from typing import Any

from pipeline.facebook_api import FacebookNotConfigured, upload_page_video
from pipeline.instagram_api import InstagramNotConfigured, upload_reel
from pipeline.pinterest_api import PinterestNotConfigured, upload_pin
from pipeline.tiktok_api import TikTokNotConfigured, upload_video as tiktok_upload
from pipeline.youtube_api import YouTubeNotConfigured, add_to_playlist, bootstrap_channel, client, upload_short


def publish_all(meta: dict[str, Any], *, publish_at=None) -> dict[str, Any]:
    results: dict[str, Any] = {"ok": [], "skipped": [], "failed": []}
    try:
        yt = client()
        from pipeline.pick import load_topics

        playlists = bootstrap_channel(yt, load_topics().get("playlists") or [])
        posted = upload_short(yt, meta, publish_at=publish_at)
        add_to_playlist(yt, playlists.get(meta["playlist"], list(playlists.values())[0]), posted["video_id"])
        results["ok"].append({"platform": "youtube", **posted})
    except YouTubeNotConfigured as exc:
        results["skipped"].append({"platform": "youtube", "reason": str(exc)})
    except Exception as exc:  # noqa: BLE001 — fan-out must not stop other apps
        results["failed"].append({"platform": "youtube", "reason": type(exc).__name__})

    try:
        results["ok"].append(upload_page_video(meta))
    except FacebookNotConfigured as exc:
        results["skipped"].append({"platform": "facebook", "reason": str(exc)})
    except Exception:
        results["failed"].append({"platform": "facebook", "reason": "upload_failed"})

    try:
        results["ok"].append(upload_reel(meta))
    except InstagramNotConfigured as exc:
        results["skipped"].append({"platform": "instagram", "reason": str(exc)})
    except Exception:
        results["failed"].append({"platform": "instagram", "reason": "upload_failed"})

    try:
        results["ok"].append(tiktok_upload(meta))
    except TikTokNotConfigured as exc:
        results["skipped"].append({"platform": "tiktok", "reason": str(exc)})
    except Exception:
        results["failed"].append({"platform": "tiktok", "reason": "upload_failed"})

    try:
        results["ok"].append(upload_pin(meta))
    except PinterestNotConfigured as exc:
        results["skipped"].append({"platform": "pinterest", "reason": str(exc)})
    except Exception:
        results["failed"].append({"platform": "pinterest", "reason": "upload_failed"})
    return results
