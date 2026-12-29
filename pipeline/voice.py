from __future__ import annotations

import asyncio
from pathlib import Path


async def _synthesize(text: str, dest: Path, voice: str) -> None:
    import edge_tts

    dest.parent.mkdir(parents=True, exist_ok=True)
    communicate = edge_tts.Communicate(text, voice=voice, rate="-5%", pitch="-2Hz")
    await communicate.save(str(dest))


def speak(text: str, dest: Path, voice: str = "en-US-AndrewNeural") -> Path:
    """Write a wav/mp3 of natural American English. Rate slightly slow to avoid flutter."""
    asyncio.run(_synthesize(text, dest, voice))
    return dest
