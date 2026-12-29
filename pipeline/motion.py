"""Moving cutaway scenes: parts assemble, spin, and travel — not a still photo."""

from __future__ import annotations

import math
from PIL import Image, ImageDraw, ImageFilter, ImageFont

from pipeline.paths import FONT_BOLD, FONT_REGULAR, FONT_SEMI, HEIGHT, WIDTH
from pipeline.scenes import _font, _wrap, brand_frame

PALETTE = [
    (196, 92, 62),
    (232, 201, 120),
    (88, 140, 168),
    (120, 160, 110),
    (170, 120, 160),
    (90, 110, 150),
]


def _ease(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return 1 - (1 - t) ** 3


def _lerp(a: float, b: float, t: float) -> float:
    return a + (b - a) * t


def _bg() -> Image.Image:
    im = Image.new("RGB", (WIDTH, HEIGHT), (10, 13, 22))
    d = ImageDraw.Draw(im)
    for i in range(22):
        shade = 16 + i
        d.ellipse(
            (80 - i * 12, 380 - i * 14, 1000 + i * 12, 1500 + i * 14),
            outline=(shade, shade + 5, shade + 14),
        )
    return im


def _rotate_about(im: Image.Image, angle: float, cx: int, cy: int) -> Image.Image:
    # Expand, rotate, crop back so motion stays centered.
    pad = 80
    canvas = Image.new("RGB", (im.width + pad * 2, im.height + pad * 2), (10, 13, 22))
    canvas.paste(im, (pad, pad))
    rot = canvas.rotate(angle, resample=Image.Resampling.BICUBIC, center=(cx + pad, cy + pad))
    return rot.crop((pad, pad, pad + im.width, pad + im.height))


def _draw_gear(d: ImageDraw.ImageDraw, cx: int, cy: int, r: int, teeth: int, phase: float, color: tuple[int, int, int]) -> None:
    d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=color, width=8)
    d.ellipse((cx - r // 3, cy - r // 3, cx + r // 3, cy + r // 3), fill=color)
    for i in range(teeth):
        ang = phase + i * (2 * math.pi / teeth)
        x1 = cx + int(math.cos(ang) * (r - 6))
        y1 = cy + int(math.sin(ang) * (r - 6))
        x2 = cx + int(math.cos(ang) * (r + 22))
        y2 = cy + int(math.sin(ang) * (r + 22))
        d.line((x1, y1, x2, y2), fill=color, width=10)


def draw_motion_frame(topic: dict, caption: str, parts: list[str], scene: int, t: float) -> Image.Image:
    """t is 0..1 inside this scene. scene is 0-based beat index."""
    im = _bg()
    d = ImageDraw.Draw(im)
    topic_id = topic.get("id") or ""
    e = _ease(t)
    cx, cy = WIDTH // 2, 820
    labels = parts[:6] or [topic["title"]]

    # Camera drift (every scene moves).
    cam_x = int(math.sin((scene + t) * 1.2) * 28)
    cam_y = int(math.cos((scene + t) * 0.9) * 18)

    if topic_id in {"bicycle-gears", "motorcycle"}:
        _draw_gear(d, cx - 160 + cam_x, cy + cam_y, 150, 12, t * 4.2, PALETTE[1])
        _draw_gear(d, cx + 170 + cam_x, cy + 40 + cam_y, 110, 10, -t * 5.6, PALETTE[2])
        d.arc((cx - 40, cy - 20, cx + 40, cy + 80), 200, 340, fill=PALETTE[0], width=14)
    elif topic_id in {"airplane", "jet-engine", "helicopter"}:
        wing_y = cy + int(math.sin(t * 6) * 24)
        d.polygon(
            [
                (180 + cam_x, wing_y + 40),
                (WIDTH - 180 + cam_x, wing_y),
                (WIDTH - 220 + cam_x, wing_y + 70),
                (220 + cam_x, wing_y + 110),
            ],
            fill=PALETTE[2],
        )
        d.ellipse((cx - 50, wing_y - 30, cx + 50, wing_y + 90), fill=PALETTE[1])
        for i in range(5):
            ay = wing_y - 80 - i * 40 - int((t * 80) % 40)
            d.line((cx, wing_y, cx + i * 12 - 24, ay), fill=(120, 180, 220), width=4)
    elif topic_id == "popcorn":
        r = int(_lerp(40, 220, e))
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=PALETTE[1])
        d.ellipse((cx - r // 2, cy - r // 2, cx + r // 2, cy + r // 2), fill=(250, 247, 240))
        if e > 0.55:
            for i in range(8):
                ang = i * (math.pi / 4) + t
                px = cx + int(math.cos(ang) * r * 1.35)
                py = cy + int(math.sin(ang) * r * 1.35)
                d.ellipse((px - 18, py - 18, px + 18, py + 18), fill=PALETTE[0])
    elif topic_id == "lock":
        d.rounded_rectangle((cx - 160, cy - 40, cx + 160, cy + 280), radius=40, fill=PALETTE[2])
        d.arc((cx - 90, cy - 200, cx + 90, cy + 20), 180, 0, fill=PALETTE[1], width=22)
        for i in range(4):
            lift = int(_lerp(0, -70, e) if i <= scene else 0)
            x = cx - 90 + i * 60
            d.rectangle((x, cy + 40 + lift, x + 36, cy + 160 + lift), fill=PALETTE[1])
    elif topic_id == "zipper":
        gap = int(_lerp(90, 8, e))
        for i in range(10):
            y = 520 + i * 70
            d.rounded_rectangle((cx - 200 - gap, y, cx - 40 - gap, y + 48), radius=8, fill=PALETTE[1])
            d.rounded_rectangle((cx + 40 + gap, y, cx + 200 + gap, y + 48), radius=8, fill=PALETTE[2])
        slider_y = int(_lerp(520, 1100, e))
        d.rounded_rectangle((cx - 70, slider_y, cx + 70, slider_y + 90), radius=16, fill=PALETTE[0])
    elif topic_id == "velcro":
        for i in range(9):
            x = 220 + i * 70
            hook_h = int(_lerp(0, 50, e))
            d.arc((x, cy - hook_h, x + 40, cy + 30), 180, 0, fill=PALETTE[0], width=8)
            d.ellipse((x + 8, cy + 80, x + 32, cy + 140), outline=PALETTE[2], width=6)
    elif topic_id == "ballpoint-pen":
        d.rounded_rectangle((cx - 40, 480, cx + 40, 1400), radius=20, fill=PALETTE[2])
        ball_y = int(_lerp(520, 1320, (math.sin(t * math.pi * 2) + 1) / 2))
        d.ellipse((cx - 36, ball_y, cx + 36, ball_y + 72), fill=PALETTE[1])
        d.polygon([(cx - 8, 1400), (cx + 8, 1400), (cx, 1500)], fill=PALETTE[0])
    else:
        n = max(len(labels), 1)
        for i, part in enumerate(labels):
            color = PALETTE[i % len(PALETTE)]
            start_x = -400 if i % 2 == 0 else WIDTH + 200
            x = int(_lerp(start_x, 180, e))
            y = 520 + i * 120 + int(math.sin(t * 4 + i) * 10) + cam_y
            d.rounded_rectangle((x + cam_x, y, x + 720 + cam_x, y + 96), radius=24, fill=color)
            lab = _font("semi", 36)
            tw = d.textlength(part[:28], font=lab)
            d.text((x + cam_x + (720 - tw) / 2, y + 28), part[:28], font=lab, fill=(14, 18, 28))

    # Energy sweep so no frame is identical.
    sweep = int(_lerp(-200, HEIGHT + 200, t))
    d.rectangle((0, sweep, WIDTH, sweep + 18), fill=(232, 201, 120))

    titled = brand_frame(im, topic["title"], caption)
    # Tiny rotation for camera roll.
    angle = math.sin((scene + 1) * t * 2.2) * 1.4
    return _rotate_about(titled, angle, WIDTH // 2, HEIGHT // 2)


def write_scene_pngs(topic: dict, caption: str, parts: list[str], scene: int, n_frames: int, dest_dir) -> list:
    dest_dir.mkdir(parents=True, exist_ok=True)
    paths = []
    for i in range(n_frames):
        t = i / max(n_frames - 1, 1)
        frame = draw_motion_frame(topic, caption, parts, scene, t)
        path = dest_dir / f"{scene:02d}_{i:03d}.png"
        frame.save(path, "PNG", optimize=True)
        paths.append(path)
    return paths
