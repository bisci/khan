from __future__ import annotations

import os
from pathlib import Path
from typing import Any

import requests


class TikTokNotConfigured(RuntimeError):
    pass


def _refresh() -> str:
    access = os.environ.get("TIKTOK_ACCESS_TOKEN", "").strip()
    refresh = os.environ.get("TIKTOK_REFRESH_TOKEN", "").strip()
    key = os.environ.get("TIKTOK_CLIENT_KEY", "").strip()
    secret = os.environ.get("TIKTOK_CLIENT_SECRET", "").strip()
    if access:
        return access
    if not (refresh and key and secret):
        raise TikTokNotConfigured("TikTok is not configured.")
    res = requests.post(
        "https://open.tiktokapis.com/v2/oauth/token/",
        data={
            "client_key": key,
            "client_secret": secret,
            "grant_type": "refresh_token",
            "refresh_token": refresh,
        },
        timeout=60,
    )
    if res.status_code >= 400:
        raise TikTokNotConfigured("TikTok token refresh failed.")
    return res.json().get("access_token") or ""


def upload_video(meta: dict[str, Any]) -> dict[str, Any]:
    token = _refresh()
    if not token:
        raise TikTokNotConfigured("TikTok is not configured.")
    video = Path(meta["video"])
    size = video.stat().st_size
    title = meta["title"][:150]
    init = requests.post(
        "https://open.tiktokapis.com/v2/post/publish/video/init/",
        headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json; charset=UTF-8"},
        json={
            "post_info": {
                "title": title,
                "privacy_level": "PUBLIC_TO_EVERYONE",
                "disable_duet": False,
                "disable_comment": False,
                "disable_stitch": False,
            },
            "source_info": {
                "source": "FILE_UPLOAD",
                "video_size": size,
                "chunk_size": size,
                "total_chunk_count": 1,
            },
        },
        timeout=60,
    )
    if init.status_code >= 400:
        raise RuntimeError("TikTok init failed.")
    data = init.json().get("data") or {}
    upload_url = data.get("upload_url")
    publish_id = data.get("publish_id")
    if not upload_url:
        raise RuntimeError("TikTok did not return an upload URL.")
    with video.open("rb") as handle:
        put = requests.put(
            upload_url,
            data=handle,
            headers={
                "Content-Type": "video/mp4",
                "Content-Length": str(size),
                "Content-Range": f"bytes 0-{size - 1}/{size}",
            },
            timeout=300,
        )
    if put.status_code >= 400:
        raise RuntimeError("TikTok file upload failed.")
    return {"platform": "tiktok", "id": publish_id or ""}
