"""Cinematic stills: branded overlays, or drawn cutaways when photos are missing."""

from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from pipeline.paths import FONT_BOLD, FONT_REGULAR, FONT_SEMI, HEIGHT, STILLS, WIDTH

_FONT_FALLBACKS = {
    "regular": [
        FONT_REGULAR,
        Path("/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
    ],
    "bold": [
        FONT_BOLD,
        Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ],
    "semi": [
        FONT_SEMI,
        FONT_BOLD,
        Path("/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"),
        Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
    ],
}


def _font(kind: str, size: int) -> ImageFont.FreeTypeFont:
    for path in _FONT_FALLBACKS[kind]:
        if path.is_file():
            return ImageFont.truetype(str(path), size)
    return ImageFont.load_default()


def _fit_cover(im: Image.Image, size: tuple[int, int]) -> Image.Image:
    tw, th = size
    scale = max(tw / im.width, th / im.height)
    nw, nh = int(im.width * scale), int(im.height * scale)
    im = im.resize((nw, nh), Image.Resampling.LANCZOS)
    left = (nw - tw) // 2
    top = (nh - th) // 2
    return im.crop((left, top, left + tw, top + th))


def _vignette(im: Image.Image) -> Image.Image:
    overlay = Image.new("L", im.size, 0)
    d = ImageDraw.Draw(overlay)
    d.ellipse((-200, -100, WIDTH + 200, HEIGHT + 100), fill=255)
    overlay = overlay.filter(ImageFilter.GaussianBlur(140))
    dark = Image.new("RGB", im.size, (8, 10, 16))
    return Image.composite(im, dark, overlay)


def _wrap(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words = text.split()
    lines: list[str] = []
    current = ""
    for word in words:
        trial = word if not current else f"{current} {word}"
        if draw.textlength(trial, font=font) <= max_width:
            current = trial
        else:
            if current:
                lines.append(current)
            current = word
    if current:
        lines.append(current)
    return lines or [text]


def brand_frame(base: Image.Image, title: str, caption: str, brand: str = "AI AUTOMATION") -> Image.Image:
    im = _fit_cover(base.convert("RGB"), (WIDTH, HEIGHT))
    im = _vignette(im)
    draw = ImageDraw.Draw(im, "RGBA")

    draw.rectangle((0, 0, WIDTH, 160), fill=(8, 10, 16, 170))
    draw.rectangle((0, HEIGHT - 420, WIDTH, HEIGHT), fill=(8, 10, 16, 200))

    brand_font = _font("semi", 36)
    title_font = _font("bold", 56)
    cap_font = _font("regular", 52)

    bw = draw.textlength(brand, font=brand_font)
    draw.text(((WIDTH - bw) / 2, 48), brand, font=brand_font, fill=(232, 201, 120))

    title_lines = _wrap(draw, title, title_font, WIDTH - 120)
    y = 170
    for line in title_lines[:2]:
        tw = draw.textlength(line, font=title_font)
        draw.text(((WIDTH - tw) / 2, y), line, font=title_font, fill=(250, 247, 240))
        y += 68

    cap_lines = _wrap(draw, caption, cap_font, WIDTH - 140)
    y = HEIGHT - 360
    for line in cap_lines[:4]:
        tw = draw.textlength(line, font=cap_font)
        draw.text(((WIDTH - tw) / 2, y), line, font=cap_font, fill=(250, 247, 240))
        y += 64

    return im.convert("RGB")


def drawn_cutaway(title: str, caption: str, parts: list[str], brand: str = "AI AUTOMATION") -> Image.Image:
    im = Image.new("RGB", (WIDTH, HEIGHT), (14, 18, 28))
    draw = ImageDraw.Draw(im)
    # atmosphere
    for i in range(18):
        shade = 18 + i
        draw.ellipse((140 - i * 8, 420 - i * 10, 940 + i * 8, 1280 + i * 10), outline=(shade, shade + 4, shade + 12))

    palette = [
        (196, 92, 62),
        (232, 201, 120),
        (88, 140, 168),
        (120, 160, 110),
        (170, 120, 160),
        (90, 110, 150),
    ]
    cx, cy = WIDTH // 2, 860
    n = max(len(parts), 1)
    for i, part in enumerate(parts[:6]):
        color = palette[i % len(palette)]
        y = cy - (n * 70) + i * 140
        box = (180, y, WIDTH - 180, y + 110)
        draw.rounded_rectangle(box, radius=28, fill=color)
        label_font = _font("semi", 40)
        tw = draw.textlength(part, font=label_font)
        draw.text(((WIDTH - tw) / 2, y + 32), part, font=label_font, fill=(14, 18, 28))

    # reuse overlay band
    overlay = Image.new("RGBA", im.size, (0, 0, 0, 0))
    branded = brand_frame(im, title, caption, brand)
    return branded


def stills_for_topic(topic_id: str) -> list[Path]:
    folder = STILLS / topic_id
    if not folder.is_dir():
        return []
    files = sorted(
        p
        for p in folder.iterdir()
        if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}
    )
    return files
