from __future__ import annotations

import json
import shutil
import subprocess
from pathlib import Path

from PIL import Image

from pipeline.paths import FPS, HEIGHT, OUTPUT, WIDTH
from pipeline.motion import write_scene_pngs
from pipeline.voice import speak


def _run(cmd: list[str]) -> None:
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr or proc.stdout or "ffmpeg failed")


def _duration(path: Path) -> float:
    proc = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=nk=1:nw=1",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    return float(proc.stdout.strip())


def _part_labels(topic: dict) -> list[str]:
    caps = topic.get("captions") or []
    if len(caps) >= 3:
        return caps[:5]
    return [topic["title"], "Parts inside", "How they move", "One job"]


def build_motion_clips(topic: dict, work: Path, seconds: float) -> list[Path]:
    captions: list[str] = topic.get("captions") or [topic["title"]]
    n = max(len(captions), 4)
    each = max(seconds / n, 2.2)
    parts = _part_labels(topic)
    clips: list[Path] = []
    for i in range(n):
        caption = captions[i] if i < len(captions) else captions[-1]
        scene_dir = work / "frames" / f"s{i:02d}"
        n_frames = max(int(each * 8), 16)
        write_scene_pngs(topic, caption, parts, i, n_frames, scene_dir)
        clip = work / f"clip{i:02d}.mp4"
        _run(
            [
                "ffmpeg",
                "-y",
                "-framerate",
                "8",
                "-i",
                str(scene_dir / f"{i:02d}_%03d.png"),
                "-vf",
                f"scale={WIDTH}:{HEIGHT},minterpolate=fps={FPS}:mi_mode=blend,format=yuv420p",
                "-t",
                f"{each:.3f}",
                "-r",
                str(FPS),
                "-vsync",
                "cfr",
                "-c:v",
                "libx264",
                "-preset",
                "medium",
                "-crf",
                "18",
                "-pix_fmt",
                "yuv420p",
                "-an",
                str(clip),
            ]
        )
        clips.append(clip)
    return clips


def compose(topic: dict, *, slot: str) -> dict:
    """Render a 9:16 Short. Returns metadata including output mp4 path."""
    OUTPUT.mkdir(parents=True, exist_ok=True)
    work = OUTPUT / f"{topic['id']}-{slot}"
    if work.exists():
        shutil.rmtree(work)
    work.mkdir(parents=True)

    audio = work / "voice.mp3"
    speak(topic["script"], audio, voice=topic.get("voice") or "en-US-AndrewNeural")
    seconds = _duration(audio)
    if seconds < 12 or seconds > 55:
        raise RuntimeError(f"voice duration {seconds:.1f}s is outside Short range")

    clips = build_motion_clips(topic, work, seconds)

    concat_list = work / "concat.txt"
    concat_list.write_text("".join(f"file '{p.resolve()}'\n" for p in clips))
    video_only = work / "video.mp4"
    _run(
        [
            "ffmpeg",
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
            "-r",
            str(FPS),
            "-vsync",
            "cfr",
            "-c:v",
            "libx264",
            "-preset",
            "medium",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-an",
            str(video_only),
        ]
    )

    out = OUTPUT / f"{topic['id']}-{slot}.mp4"
    _run(
        [
            "ffmpeg",
            "-y",
            "-i",
            str(video_only),
            "-i",
            str(audio),
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-crf",
            "16",
            "-pix_fmt",
            "yuv420p",
            "-r",
            str(FPS),
            "-vsync",
            "cfr",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-ar",
            "48000",
            "-ac",
            "2",
            "-shortest",
            "-movflags",
            "+faststart",
            str(out),
        ]
    )

    thumb = OUTPUT / f"{topic['id']}-{slot}-thumb.jpg"
    first_png = next((work / "frames").glob("s00/*.png"))
    Image.open(first_png).convert("RGB").save(thumb, "JPEG", quality=92)

    meta = {
        "id": topic["id"],
        "title": topic["title"],
        "description": _description(topic),
        "tags": topic.get("tags") or ["how it works"],
        "playlist": topic.get("playlist") or "Pocket & Desk",
        "category": topic.get("category"),
        "video": str(out),
        "thumbnail": str(thumb),
        "duration": _duration(out),
        "slot": slot,
    }
    (work / "meta.json").write_text(json.dumps(meta, indent=2) + "\n")
    (OUTPUT / f"{topic['id']}-{slot}.json").write_text(json.dumps(meta, indent=2) + "\n")
    return meta


def quality_gate(meta: dict) -> None:
    path = Path(meta["video"])
    if not path.is_file() or path.stat().st_size < 200_000:
        raise RuntimeError("video file missing or too small")
    dur = float(meta["duration"])
    if dur < 12 or dur > 59:
        raise RuntimeError(f"duration {dur:.1f}s is not a Short")
    probe = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_entries",
            "stream=avg_frame_rate,width,height",
            "-of",
            "json",
            str(path),
        ],
        capture_output=True,
        text=True,
        check=True,
    )
    stream = json.loads(probe.stdout)["streams"][0]
    if int(stream["width"]) != WIDTH or int(stream["height"]) != HEIGHT:
        raise RuntimeError("wrong frame size")


def _description(topic: dict) -> str:
    return (
        f"{topic['script']}\n\n"
        "Ai Automation (@AiAutomation-r2v) — original, calm English explainers of how everyday "
        "things work. General audience. Altered or synthetic media: AI-assisted pictures and "
        "narration. No copied clips and no copyrighted music.\n\n"
        "#Shorts #HowItWorks #Science #Explained #AiAutomation"
    )
