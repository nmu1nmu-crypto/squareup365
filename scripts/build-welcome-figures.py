"""Cuts the two front figures out of their black background for the welcome screen.

Rerun it after scripts/build-body-map.py changes the figures.

    pip install pillow
    python3 scripts/build-welcome-figures.py
"""
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "assets/welcome"
OUT.mkdir(exist_ok=True)

for body in ("male", "female"):
    front = Image.open(ROOT / f"assets/body/{body}-base.webp").convert("RGB").crop((0, 0, 300, 640))
    # The shorts are nearly black too, so only black that touches the outside or the gap between the legs is removed.
    dark = ImageChops.invert(front.convert("L").point(lambda v: 255 if v > 9 else 0).filter(ImageFilter.MaxFilter(3)))
    for spot in ((0, 0), (299, 0), (0, 639), (299, 639), (150, 630), (150, 560)):
        if dark.getpixel(spot) == 255:
            ImageDraw.floodfill(dark, spot, 128)
    alpha = dark.point(lambda v: 0 if v == 128 else 255).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1))
    front.putalpha(alpha)
    front.save(OUT / f"{body}.webp", quality=88, method=6)
