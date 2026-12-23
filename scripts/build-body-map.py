"""Builds the layered body map from the exercises' own muscle maps.

Each muscle map shows the same figure, front and back, with that exercise's muscles lit up. This lifts one
body part from the clearest map of it, lines it up with a plain figure, and saves it as a transparent layer.
The app stacks layers to show any mix of muscles. Rerun it only if those source maps change.

    pip install numpy pillow opencv-python-headless
    python3 scripts/build-body-map.py [preview.png]
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
MEDIA, OUT = ROOT / "assets/media", ROOT / "assets/body"
H, W = 640, 400  # working canvas for one figure
CROP = slice(50, 350)

# part: (source exercise, areas to keep as (top, bottom, left, right), how strong the colour must be)
FRONT = {
    "chest": ("push-up", [(100, 205, 138, 262)], 0.5),
    "shoulders": ("lateral-raise", [(95, 215, 0, 145), (95, 215, 255, 400)], 0.3),
    "biceps": ("dumbbell-curl", [(130, 330, 0, 400)], 0.15),
    "quads": ("goblet-squat", [(290, 480, 90, 310)], 0.4),
    "core": ("dead-bug", [(170, 330, 130, 270)], 0.2),
}
BACK = {
    "back": ("one-arm-row", [(85, 272, 143, 257)], 0.2),
    "shoulders": ("lateral-raise", [(95, 215, 0, 140), (95, 215, 260, 400)], 0.35),
    "triceps": ("bench-dip", [(120, 260, 0, 400)], 0.3),
    "glutes": ("romanian-deadlift", [(280, 480, 100, 300)], 0.3),
    "calves": ("calf-raise", [(430, 600, 80, 320)], 0.3),
}
BASE = "romanian-deadlift"
# Same colour shifts as sync-media.mjs: (hue turn in degrees, saturation).
THEMES = {"ember": (0, 1), "ice": (180, 1), "green": (145, 0.75), "forest": None, "gold": None, "blue": None}
# The rest mix the channels, with the same weights as sync-media.mjs: rows are red, green and blue out.
MIX = {
    "forest": [[-0.37, 0, 1.37], [0.24, 0.76, 0], [0.155, 0, 0.845]],
    "gold": [[1, 0, 0], [0.59, 0.41, 0], [0, 0, 1]],
    "blue": [[0.1, 0, 0.9], [0.22, 0.78, 0], [1, 0, 0]],
}


def figures(path):
    """The front and back figures of one map, each cropped to its outline."""
    im = np.array(Image.open(path).convert("RGB"))
    lit = im.max(2) > 38
    filled = lit.sum(0) > 2
    width = len(filled)
    gap, start = (0, 0), None
    for x in range(width):
        if not filled[x]:
            start = x if start is None else start
        elif start is not None:
            if start > width * 0.25 and x < width * 0.75 and x - start > gap[1] - gap[0]:
                gap = (start, x)
            start = None
    middle = sum(gap) // 2
    result = []
    for a, b in ((0, middle), (middle, width)):
        ys, xs = np.where(lit[:, a:b].sum(1) > 2)[0], np.where(lit[:, a:b].sum(0) > 2)[0]
        result.append(im[ys[0] : ys[-1] + 1, a + xs[0] : a + xs[-1] + 1])
    return result


def load(exercise, body, view):
    """One figure, scaled to a standard height and centred on its neck and shoulders."""
    fig = figures(MEDIA / exercise / f"{body}-ember-map.jpg")[view]
    fig = cv2.resize(fig, (round(fig.shape[1] * 600 / fig.shape[0]), 600), interpolation=cv2.INTER_AREA)
    rows = [np.where(r)[0] for r in (fig.max(2) > 38)[20:70]]
    centre = int(np.median([(r[0] + r[-1]) / 2 for r in rows if len(r)]))
    out = np.zeros((H, W, 3), np.uint8)
    left = W // 2 - centre
    a, b = max(0, left), min(W, left + fig.shape[1])
    out[20:620, a:b] = fig[:, a - left : b - left]
    return out


def line_up(src, dst):
    """Where each pixel of dst sits in src: outlines first, then muscle detail."""
    flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    flow.setFinestScale(1)
    flow.setVariationalRefinementIterations(10)
    outline = lambda im: cv2.GaussianBlur(((im.max(2) > 30) * 255).astype(np.uint8), (0, 0), 3)
    detail = lambda im: cv2.createCLAHE(3, (8, 8)).apply((im.max(2) * 0.6 + im.min(2) * 0.4).astype(np.uint8))
    f = cv2.GaussianBlur(flow.calc(outline(dst), outline(src), None), (0, 0), 4)
    f = cv2.GaussianBlur(flow.calc(detail(dst), detail(src), f), (0, 0), 2.5)
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return xx + f[..., 0], yy + f[..., 1]


def soft(mask, sigma):
    return cv2.GaussianBlur(mask.astype(np.float32), (0, 0), sigma)


def layer(part, spec, body, view, base):
    exercise, areas, strength = spec
    src = load(exercise, body, view)
    f = src.astype(np.float32)
    colour = np.clip((f[..., 0] - np.minimum(f[..., 1], f[..., 2]) - 28) / 70, 0, 1)
    gate = np.zeros((H, W), np.float32)
    for top, bottom, left, right in areas:
        gate[top:bottom, left:right] = 1
    alpha = np.clip(colour / (strength * 0.6) - 1, 0, 1) * gate
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_OPEN, np.ones((3, 3)))
    alpha = cv2.morphologyEx(alpha, cv2.MORPH_CLOSE, np.ones((7, 7)))
    if exercise != BASE:
        mx, my = line_up(src, base)
        src = cv2.remap(src, mx, my, cv2.INTER_LINEAR)
        alpha = cv2.remap(alpha, mx, my, cv2.INTER_LINEAR)
        alpha[max(a[1] for a in areas) + 8 :] = 0
    alpha = soft(alpha, 1.2) * soft(base.max(2) > 26, 1)
    if part in ("back", "chest"):  # keep off the clothing
        alpha *= soft(base.max(2) > 62, 1.5)
    return src, np.clip(alpha, 0, 1)


def recolour(rgb, theme):
    if theme in MIX:
        return (rgb.astype(np.float32) @ np.array(MIX[theme], np.float32).T).clip(0, 255).astype(np.uint8)
    turn, saturation = THEMES[theme]
    hsv = cv2.cvtColor(rgb.astype(np.float32) / 255, cv2.COLOR_RGB2HSV)
    hsv[..., 0] = (hsv[..., 0] + turn) % 360
    hsv[..., 1] *= saturation
    return (cv2.cvtColor(hsv, cv2.COLOR_HSV2RGB) * 255).clip(0, 255).astype(np.uint8)


def main():
    OUT.mkdir(exist_ok=True)
    preview = []
    for body in ("male", "female"):
        bases = [load(BASE, body, view) for view in (0, 1)]
        parts = {}
        for view, specs in enumerate((FRONT, BACK)):
            for part, spec in specs.items():
                parts.setdefault(part, [None, None])[view] = layer(part, spec, body, view, bases[view])
        plain = []
        for view, base in enumerate(bases):
            grey = base.astype(np.float32) @ np.array([0.3, 0.5, 0.2], np.float32)
            if view == 1:  # The deadlift figure has no shorts at the back, so shade them in.
                shorts = parts["glutes"][1][1].copy()
                shorts[358:] = 0
                shorts = cv2.morphologyEx(shorts, cv2.MORPH_CLOSE, np.ones((41, 41)))
                grey *= 1 - 0.8 * soft(shorts, 1)
            plain.append(np.repeat(grey[..., None], 3, 2).clip(0, 255).astype(np.uint8)[:, CROP])
        figure = np.hstack(plain)
        Image.fromarray(figure).save(OUT / f"{body}-base.webp", quality=82, method=6)
        for part, views in parts.items():
            blank = (np.zeros((H, W, 3), np.uint8), np.zeros((H, W), np.float32))
            rgb, alpha = (np.hstack([(v or blank)[i][:, CROP] for v in views]) for i in (0, 1))
            for theme in THEMES:
                rgba = np.dstack([recolour(rgb, theme), (alpha * 255).astype(np.uint8)])
                Image.fromarray(rgba).save(OUT / f"{body}-{theme}-{part}.webp", quality=78, method=6)
        tile = [figure.astype(np.float32) for _ in THEMES]
        for i, theme in enumerate(THEMES):
            for part in parts:
                over = np.array(Image.open(OUT / f"{body}-{theme}-{part}.webp").convert("RGBA")).astype(np.float32)
                a = over[..., 3:] / 255 * (0.45 if part in ("core", "shoulders") else 1)
                tile[i] = tile[i] * (1 - a) + over[..., :3] * a
        preview.append(np.hstack([figure, *tile]))
    lines = [f"  {b}: {{\n    base: require('../../assets/body/{b}-base.webp'),\n" + "".join(
        f"    {t}: {{\n" + "".join(f"      {p}: require('../../assets/body/{b}-{t}-{p}.webp'),\n" for p in sorted({**FRONT, **BACK})) + "    },\n"
        for t in THEMES) + "  },\n" for b in ("male", "female")]
    (ROOT / "src/data/body.generated.ts").write_text("// Written by scripts/build-body-map.py. Do not edit.\nexport const BODY_LAYERS = {\n" + "".join(lines) + "};\n")
    if len(sys.argv) > 1:
        Image.fromarray(np.vstack(preview).astype(np.uint8)).save(sys.argv[1])


main()
