from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import requests


class FacebookNotConfigured(RuntimeError):
    pass


def upload_page_video(meta: dict[str, Any]) -> dict[str, Any]:
    page_id = os.environ.get("FACEBOOK_PAGE_ID", "").strip()
    token = os.environ.get("FACEBOOK_PAGE_TOKEN", "").strip()
    if not page_id or not token:
        raise FacebookNotConfigured("Facebook Page is not configured.")
    video = Path(meta["video"])
    desc = f"{meta['title']}\n\n{meta.get('description', '')}"[:8000]
    with video.open("rb") as handle:
        res = requests.post(
            f"https://graph-video.facebook.com/v21.0/{page_id}/videos",
            data={"description": desc, "title": meta["title"][:255], "access_token": token},
            files={"source": (video.name, handle, "video/mp4")},
            timeout=300,
        )
    if res.status_code >= 400:
        raise RuntimeError("Facebook Page upload failed.")
    body = res.json()
    return {"platform": "facebook", "id": body.get("id", "")}
