from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from zoneinfo import ZoneInfo

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

SCOPES = [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube",
    "https://www.googleapis.com/auth/youtube.force-ssl",
]
NY = ZoneInfo("America/New_York")
SLOTS_HOUR = (8, 20)


class YouTubeNotConfigured(RuntimeError):
    pass


def _creds() -> Credentials:
    client_id = os.environ.get("YOUTUBE_CLIENT_ID", "").strip()
    client_secret = os.environ.get("YOUTUBE_CLIENT_SECRET", "").strip()
    refresh = os.environ.get("YOUTUBE_REFRESH_TOKEN", "").strip()
    if not client_id or not client_secret or not refresh:
        raise YouTubeNotConfigured(
            "YouTube OAuth is not configured. Connect @AiAutomation-r2v in the studio dashboard "
            "and set YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, and YOUTUBE_REFRESH_TOKEN."
        )
    creds = Credentials(
        token=None,
        refresh_token=refresh,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=client_id,
        client_secret=client_secret,
        scopes=SCOPES,
    )
    creds.refresh(Request())
    return creds


def client():
    return build("youtube", "v3", credentials=_creds(), cache_discovery=False)


def next_slot(now: datetime | None = None) -> datetime:
    now = now or datetime.now(NY)
    if now.tzinfo is None:
        now = now.replace(tzinfo=NY)
    now = now.astimezone(NY)
    for hour in SLOTS_HOUR:
        candidate = now.replace(hour=hour, minute=0, second=0, microsecond=0)
        if candidate > now + timedelta(minutes=2):
            return candidate
    tomorrow = (now + timedelta(days=1)).replace(hour=SLOTS_HOUR[0], minute=0, second=0, microsecond=0)
    return tomorrow


def upload_short(
    yt,
    meta: dict[str, Any],
    *,
    publish_at: datetime | None,
) -> dict[str, Any]:
    video_path = Path(meta["video"])
    thumb_path = Path(meta["thumbnail"])
    body: dict[str, Any] = {
        "snippet": {
            "title": meta["title"][:100],
            "description": meta["description"][:4900],
            "tags": meta.get("tags") or [],
            "categoryId": "27",
        },
        "status": {
            "selfDeclaredMadeForKids": False,
            "containsSyntheticMedia": True,
        },
    }
    if publish_at is None:
        body["status"]["privacyStatus"] = "public"
    else:
        if publish_at.tzinfo is None:
            publish_at = publish_at.replace(tzinfo=timezone.utc)
        body["status"]["privacyStatus"] = "private"
        body["status"]["publishAt"] = publish_at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    media = MediaFileUpload(str(video_path), mimetype="video/mp4", resumable=True, chunksize=1024 * 1024)
    request = yt.videos().insert(part="snippet,status", body=body, media_body=media)
    response = None
    while response is None:
        _, response = request.next_chunk()
    video_id = response["id"]
    if thumb_path.is_file():
        yt.thumbnails().set(
            videoId=video_id,
            media_body=MediaFileUpload(str(thumb_path), mimetype="image/jpeg"),
        ).execute()
    return {"video_id": video_id, "title": meta["title"], "publish_at": body["status"].get("publishAt", "now")}


def ensure_playlist(yt, title: str) -> str:
    found = yt.playlists().list(part="snippet", mine=True, maxResults=50).execute()
    for item in found.get("items", []):
        if item["snippet"]["title"] == title:
            return item["id"]
    created = yt.playlists().insert(
        part="snippet,status",
        body={
            "snippet": {
                "title": title,
                "description": f"{title} explainers from Ai Automation.",
            },
            "status": {"privacyStatus": "public"},
        },
    ).execute()
    return created["id"]


def add_to_playlist(yt, playlist_id: str, video_id: str) -> None:
    yt.playlistItems().insert(
        part="snippet",
        body={
            "snippet": {
                "playlistId": playlist_id,
                "resourceId": {"kind": "youtube#video", "videoId": video_id},
            }
        },
    ).execute()


def bootstrap_channel(yt, playlists: list[str]) -> dict[str, str]:
    ids = {name: ensure_playlist(yt, name) for name in playlists}
    return ids
