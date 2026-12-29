from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from pipeline.paths import STATE, TOPICS

SKIP_DAYS = 45
CATEGORY_ORDER = ["pocket", "home", "sky", "move", "nature", "tech", "body"]


def load_topics() -> dict[str, Any]:
    return json.loads(TOPICS.read_text())


def load_state() -> dict[str, Any]:
    if STATE.is_file():
        return json.loads(STATE.read_text())
    return {"history": []}


def save_state(state: dict[str, Any]) -> None:
    STATE.write_text(json.dumps(state, indent=2) + "\n")


def _recent_ids(state: dict[str, Any], now: datetime) -> set[str]:
    cutoff = now.timestamp() - SKIP_DAYS * 86400
    recent = set()
    for row in state.get("history", []):
        try:
            ts = datetime.fromisoformat(row["at"]).timestamp()
        except (KeyError, ValueError):
            continue
        if ts >= cutoff:
            recent.add(row["id"])
    return recent


def pick_topic(
    *,
    topic_id: str | None = None,
    avoid_category: str | None = None,
    now: datetime | None = None,
) -> dict[str, Any]:
    data = load_topics()
    topics: list[dict[str, Any]] = data["topics"]
    if topic_id:
        for topic in topics:
            if topic["id"] == topic_id:
                return topic
        raise SystemExit(f"unknown topic: {topic_id}")

    now = now or datetime.now(timezone.utc)
    state = load_state()
    recent = _recent_ids(state, now)
    last_cat = (state.get("history") or [{}])[-1].get("category") if state.get("history") else None
    blocked_cat = avoid_category or last_cat

    by_cat: dict[str, list[dict[str, Any]]] = {}
    for topic in topics:
        by_cat.setdefault(topic["category"], []).append(topic)

    for cat in CATEGORY_ORDER:
        if cat == blocked_cat:
            continue
        for topic in by_cat.get(cat, []):
            if topic["id"] not in recent:
                return topic
    for topic in topics:
        if topic["id"] not in recent:
            return topic
    return topics[0]


def mark_used(topic: dict[str, Any], path: Path | None = None) -> None:
    state = load_state()
    state.setdefault("history", []).append(
        {
            "id": topic["id"],
            "category": topic["category"],
            "title": topic["title"],
            "at": datetime.now(timezone.utc).isoformat(),
            "file": str(path.name) if path else "",
        }
    )
    save_state(state)
