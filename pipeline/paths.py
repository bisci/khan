from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CONTENT = ROOT / "content"
STILLS = CONTENT / "stills"
TOPICS = CONTENT / "topics.json"
STATE = CONTENT / "state.json"
OUTPUT = ROOT / "output"
FONT_REGULAR = Path("/usr/share/fonts/truetype/macos/Inter-Regular.ttf")
FONT_BOLD = Path("/usr/share/fonts/truetype/macos/Inter-Bold.ttf")
FONT_SEMI = Path("/usr/share/fonts/truetype/macos/Inter-SemiBold.ttf")

WIDTH = 1080
HEIGHT = 1920
FPS = 30
