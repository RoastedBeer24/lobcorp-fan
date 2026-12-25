#!/usr/bin/env python3
"""Bring Gemini-made art into the game (1x images, as asked by tools/gemini-prompt.mjs).

  python3 tools/import-gemini.py --sprite fairy_festival --idle path/asset1.png [--frames 8] \
      --portrait path/asset2.png --weapon wingbeat path/asset3.png --gift wingbeat path/asset5.png \
      --suit path/asset4.png

- Cleans every image: magenta (#FF00FF) or near-transparent pixels become fully transparent, the rest fully opaque.
- --idle: still sprite, or a strip of --frames frames (then set data.anim in src/data/abnos.js).
- --gift: finds the item icon on the left of the image and centres it in 9×9.
- --suit: prints the 6 body rows + palette for src/game/sprites.js BODY (first 13×15 variant, head checked against the
  employee: only rows 10–15 may differ).
Writes into public/assets (weapons as w_<id>.png, gifts as gift_<id>.png, portrait as <sprite>_portrait.png).
"""
import argparse, os, sys
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); ASSETS = os.path.join(HERE, "..", "public", "assets")
OUT, SKIN = "#1e1c28", None

def clean(path):
    im = Image.open(path).convert("RGBA"); px = im.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a < 128 or (r > 240 and g < 20 and b > 240): px[x, y] = (0, 0, 0, 0)
            else: px[x, y] = (r, g, b, 255)
    return im

def trim(im):
    bb = im.getbbox(); return im.crop(bb) if bb else im

def save(im, name):
    p = os.path.join(ASSETS, name); im.save(p); print("wrote", os.path.relpath(p, os.path.join(HERE, "..")), im.size)

def suit_rows(im):
    # first variant: the leftmost 13-wide block with content, 15 rows from its first opaque row
    cols = [x for x in range(im.width) if any(im.getpixel((x, y))[3] for y in range(im.height))]
    x0 = max(0, cols[0] - 1) if cols else 0
    rows = [y for y in range(im.height) if any(im.getpixel((x, y))[3] for x in range(x0, min(im.width, x0 + 13)))]
    y0 = rows[0] if rows else 0   # the employee starts at its first opaque row (hair)
    pal, letters, out = {}, iter("ABCDEFGHJKLMNPQRTUVWXYZ"), []
    for y in range(y0 + 9, y0 + 15):
        r = ""
        for x in range(x0, x0 + 13):
            p = im.getpixel((x, y))
            if not p[3]: r += "."; continue
            h = "#%02x%02x%02x" % p[:3]
            if h == OUT: r += "O"; continue
            if h in ("#f2ccb0", "#e8b896", "#d09a74", "#a8724e", "#7a5038", "#f4dccc"): r += "S"; continue
            if h not in pal: pal[h] = next(letters)
            r += pal[h]
        out.append(r)
    print("BODY rows:", out); print("pal:", {v: k for k, v in pal.items()})

ap = argparse.ArgumentParser()
ap.add_argument("--sprite"); ap.add_argument("--idle"); ap.add_argument("--frames", type=int, default=1)
ap.add_argument("--portrait"); ap.add_argument("--weapon", nargs=2, metavar=("ID", "PNG")); ap.add_argument("--gift", nargs=2, metavar=("ID", "PNG"))
ap.add_argument("--suit")
a = ap.parse_args()
if a.idle:
    im = clean(a.idle)
    save(im if a.frames > 1 else trim(im), f"{a.sprite}.png")
if a.portrait: save(trim(clean(a.portrait)), f"{a.sprite}_portrait.png")
if a.weapon: save(trim(clean(a.weapon[1])), f"w_{a.weapon[0]}.png")
if a.gift:   # the icon sits somewhere in the left part (the employee copy is on the right): crop it and centre it in 9×9
    g = clean(a.gift[1]); icon = trim(g.crop((0, 0, min(g.width, 11), g.height))); box = Image.new("RGBA", (9, 9), (0, 0, 0, 0))
    box.paste(icon, ((9 - icon.width) // 2, (9 - icon.height) // 2), icon); save(box, f"gift_{a.gift[0]}.png")
if a.suit: suit_rows(clean(a.suit))
if not any([a.idle, a.portrait, a.weapon, a.gift, a.suit]): ap.print_help(); sys.exit(1)
