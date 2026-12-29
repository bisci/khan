#!/usr/bin/env python3
"""Ai Automation factory CLI."""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo

from pipeline.paths import OUTPUT, ROOT
from pipeline.pick import load_state, mark_used, pick_topic
from pipeline.publish import publish_all
from pipeline.render import compose, quality_gate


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
    pen = cmd_render("ballpoint-pen", "morning")
    zipper = cmd_render("zipper", "evening")
    first = publish_all(pen, publish_at=None)
    second_time = datetime.now(ZoneInfo("America/New_York")) + timedelta(hours=12)
    second = publish_all(zipper, publish_at=second_time)
    _print(json.dumps({"pen": first, "zipper": second}, indent=2))


def cmd_daily(slot: str) -> None:
    avoid = None
    hist = load_state().get("history") or []
    if hist:
        avoid = hist[-1].get("category")
    meta = cmd_render(None, slot, avoid_category=avoid)
    result = publish_all(meta, publish_at=None)
    _print(json.dumps(result, indent=2))


def main() -> None:
    sys.path.insert(0, str(ROOT))
    parser = argparse.ArgumentParser()
    sub = parser.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("render")
    r.add_argument("--topic")
    r.add_argument("--slot", default="morning")
    sub.add_parser("today")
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
