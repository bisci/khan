#!/usr/bin/env python3
"""Ai Automation factory CLI.

  python -m pipeline.run render --topic ballpoint-pen --slot morning
  python -m pipeline.run today
  python -m pipeline.run daily --slot morning
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import timedelta
from pathlib import Path

from pipeline.paths import OUTPUT, ROOT
from pipeline.pick import load_topics, mark_used, pick_topic
from pipeline.render import compose, quality_gate
from pipeline.youtube_api import (
    YouTubeNotConfigured,
    add_to_playlist,
    bootstrap_channel,
    client,
    next_slot,
    upload_short,
)


def _print(msg: str) -> None:
    print(msg, flush=True)


def cmd_render(topic_id: str | None, slot: str, avoid_category: str | None = None) -> dict:
    topic = pick_topic(topic_id=topic_id, avoid_category=avoid_category)
    _print(f"rendering {topic['id']} ({slot})")
    meta = compose(topic, slot=slot)
    quality_gate(meta)
    mark_used(topic, Path(meta["video"]))
    _print(json.dumps({"ok": True, **{k: meta[k] for k in ("id", "title", "video", "duration")}}, indent=2))
    return meta


def cmd_today() -> None:
    """Render both of today's Shorts. Upload pen now and zipper +12h when YouTube is connected."""
    pen = cmd_render("ballpoint-pen", "morning")
    zipper = cmd_render("zipper", "evening")
    try:
        yt = client()
    except YouTubeNotConfigured as exc:
        _print(f"rendered, not uploaded: {exc}")
        _print(f"pen: {pen['video']}")
        _print(f"zipper: {zipper['video']}")
        return
    data = load_topics()
    playlists = bootstrap_channel(yt, data.get("playlists") or [])
    first = upload_short(yt, pen, publish_at=None)
    add_to_playlist(yt, playlists.get(pen["playlist"], list(playlists.values())[0]), first["video_id"])
    from datetime import datetime
    from zoneinfo import ZoneInfo

    second_time = datetime.now(ZoneInfo("America/New_York")) + timedelta(hours=12)
    second = upload_short(yt, zipper, publish_at=second_time)
    add_to_playlist(yt, playlists.get(zipper["playlist"], list(playlists.values())[0]), second["video_id"])
    _print(json.dumps({"uploaded": [first, second]}, indent=2))


def cmd_daily(slot: str) -> None:
    avoid = None
    from pipeline.pick import load_state

    hist = load_state().get("history") or []
    if hist:
        avoid = hist[-1].get("category")
    meta = cmd_render(None, slot, avoid_category=avoid)
    try:
        yt = client()
    except YouTubeNotConfigured as exc:
        _print(f"rendered, not uploaded: {exc}")
        return
    data = load_topics()
    playlists = bootstrap_channel(yt, data.get("playlists") or [])
    result = upload_short(yt, meta, publish_at=None)
    add_to_playlist(yt, playlists.get(meta["playlist"], list(playlists.values())[0]), result["video_id"])
    _print(json.dumps({"uploaded": result}, indent=2))


def main() -> None:
    sys.path.insert(0, str(ROOT))
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("render")
    r.add_argument("--topic")
    r.add_argument("--slot", default="morning")
    t = sub.add_parser("today")
    d = sub.add_parser("daily")
    d.add_argument("--slot", required=True, choices=["morning", "evening"])
    args = parser.parse_args()
    OUTPUT.mkdir(parents=True, exist_ok=True)
    if args.cmd == "render":
        cmd_render(args.topic, args.slot)
    elif args.cmd == "today":
        cmd_today()
    elif args.cmd == "daily":
        cmd_daily(args.slot)


if __name__ == "__main__":
    main()
