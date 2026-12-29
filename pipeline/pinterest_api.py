from __future__ import annotations

import base64
import os
import time
from pathlib import Path
from typing import Any

import requests


class PinterestNotConfigured(RuntimeError):
    pass


def _token() -> str:
    access = os.environ.get("PINTEREST_ACCESS_TOKEN", "").strip()
    if access:
        return access
    refresh = os.environ.get("PINTEREST_REFRESH_TOKEN", "").strip()
    app_id = os.environ.get("PINTEREST_APP_ID", "").strip()
    app_secret = os.environ.get("PINTEREST_APP_SECRET", "").strip()
    if not (refresh and app_id and app_secret):
        raise PinterestNotConfigured("Pinterest is not configured.")
    basic = base64.b64encode(f"{app_id}:{app_secret}".encode()).decode()
    res = requests.post(
        "https://api.pinterest.com/v5/oauth/token",
        headers={
            "Authorization": f"Basic {basic}",
            "Content-Type": "application/x-www-form-urlencoded",
        },
        data={"grant_type": "refresh_token", "refresh_token": refresh},
        timeout=60,
    )
    if res.status_code >= 400:
        raise PinterestNotConfigured("Pinterest token refresh failed.")
    return res.json().get("access_token") or ""


def upload_pin(meta: dict[str, Any]) -> dict[str, Any]:
    token = _token()
    board_id = os.environ.get("PINTEREST_BOARD_ID", "").strip()
    if not token or not board_id:
        raise PinterestNotConfigured("Pinterest is not configured.")
    video = Path(meta["video"])
    headers = {"Authorization": f"Bearer {token}"}
    media = requests.post(
        "https://api.pinterest.com/v5/media",
        headers=headers,
        json={"media_type": "video"},
        timeout=60,
    )
    if media.status_code >= 400:
        raise RuntimeError("Pinterest could not start a video upload.")
    info = media.json()
    media_id = info.get("media_id")
    upload_url = info.get("upload_url")
    upload_params = info.get("upload_parameters") or {}
    if not media_id or not upload_url:
        raise RuntimeError("Pinterest did not return an upload URL.")
    with video.open("rb") as handle:
        files = {"file": (video.name, handle, "video/mp4")}
        put = requests.post(upload_url, data=upload_params, files=files, timeout=300)
    if put.status_code >= 400:
        raise RuntimeError("Pinterest video bytes were rejected.")
    for _ in range(30):
        st = requests.get(f"https://api.pinterest.com/v5/media/{media_id}", headers=headers, timeout=30)
        status = (st.json() or {}).get("status")
        if status == "succeeded":
            break
        if status == "failed":
            raise RuntimeError("Pinterest media processing failed.")
        time.sleep(2)
    source: dict[str, Any] = {"source_type": "video_id", "media_id": media_id}
    thumb = Path(meta.get("thumbnail") or "")
    if thumb.is_file():
        source["cover_image_content_type"] = "image/jpeg"
        source["cover_image_data"] = base64.b64encode(thumb.read_bytes()).decode()
    pin = requests.post(
        "https://api.pinterest.com/v5/pins",
        headers=headers,
        json={
            "board_id": board_id,
            "title": meta["title"][:100],
            "description": (meta.get("description") or meta["title"])[:800],
            "media_source": source,
        },
        timeout=120,
    )
    if pin.status_code >= 400:
        raise RuntimeError("Pinterest pin create failed.")
    return {"platform": "pinterest", "id": pin.json().get("id", "")}
