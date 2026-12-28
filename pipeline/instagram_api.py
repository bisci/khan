from __future__ import annotations

import os
import time
from pathlib import Path
from typing import Any

import requests


class InstagramNotConfigured(RuntimeError):
    pass


def upload_reel(meta: dict[str, Any]) -> dict[str, Any]:
    ig_user = os.environ.get("INSTAGRAM_USER_ID", "").strip()
    token = os.environ.get("INSTAGRAM_ACCESS_TOKEN", "").strip()
    if not ig_user or not token:
        raise InstagramNotConfigured("Instagram is not configured.")
    public_url = os.environ.get("INSTAGRAM_VIDEO_URL", "").strip()
    caption = f"{meta['title']}\n\n{meta.get('description', '')}"[:2200]
    if public_url:
        created = requests.post(
            f"https://graph.facebook.com/v21.0/{ig_user}/media",
            data={
                "media_type": "REELS",
                "video_url": public_url,
                "caption": caption,
                "share_to_feed": "true",
                "access_token": token,
            },
            timeout=120,
        )
        if created.status_code >= 400:
            raise RuntimeError("Instagram container create failed.")
        container_id = created.json().get("id")
    else:
        video = Path(meta["video"])
        size = video.stat().st_size
        session = requests.post(
            f"https://graph.facebook.com/v21.0/{ig_user}/media",
            data={
                "media_type": "REELS",
                "upload_type": "resumable",
                "caption": caption,
                "access_token": token,
            },
            timeout=120,
        )
        if session.status_code >= 400:
            raise RuntimeError("Instagram could not start a resumable upload.")
        info = session.json()
        container_id = info.get("id")
        upload_uri = info.get("uri")
        if not container_id or not upload_uri:
            raise RuntimeError("Instagram resumable upload is unavailable.")
        with video.open("rb") as handle:
            put = requests.post(
                upload_uri,
                data=handle,
                headers={
                    "Authorization": f"OAuth {token}",
                    "offset": "0",
                    "file_size": str(size),
                    "Content-Type": "application/octet-stream",
                },
                timeout=300,
            )
        if put.status_code >= 400:
            raise RuntimeError("Instagram video bytes were rejected.")
    if not container_id:
        raise RuntimeError("Instagram returned no container.")
    for _ in range(20):
        status = requests.get(
            f"https://graph.facebook.com/v21.0/{container_id}",
            params={"fields": "status_code", "access_token": token},
            timeout=30,
        ).json()
        if status.get("status_code") == "FINISHED":
            break
        if status.get("status_code") == "ERROR":
            raise RuntimeError("Instagram processing failed.")
        time.sleep(3)
    pub = requests.post(
        f"https://graph.facebook.com/v21.0/{ig_user}/media_publish",
        data={"creation_id": container_id, "access_token": token},
        timeout=120,
    )
    if pub.status_code >= 400:
        raise RuntimeError("Instagram publish failed.")
    return {"platform": "instagram", "id": pub.json().get("id", "")}
