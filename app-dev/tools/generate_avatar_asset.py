#!/usr/bin/env python3
"""Generate the in-app header logo asset for VharAnime from Hero's avatar.

Same source and head/shoulders crop as generate_icons.py (launcher icons),
but a plain square PNG for the web UI header (the CSS rounds the corners).

Source: ~/workspace/avatars/avatar-1794889286456880567-0.webp (1600x1600,
option 2, chosen by the user on 2026-11-17).

Output: app/src/main/assets/app/avatar.png (96x96, ~15-25 KB).
"""
import os
from PIL import Image

SRC = os.path.expanduser("~/workspace/avatars/avatar-1794889286456880567-0.webp")
OUT = os.path.expanduser("~/workspace/anime-app/app/src/main/assets/app/avatar.png")
CROP = (0.22, 0.09, 0.94, 0.81)  # left, top, right, bottom (fractions)
SIZE = 96


def main():
    src = Image.open(SRC).convert("RGB")
    w, h = src.size
    box = (int(CROP[0] * w), int(CROP[1] * h), int(CROP[2] * w), int(CROP[3] * h))
    head = src.crop(box).resize((SIZE, SIZE), Image.LANCZOS)
    head.save(OUT, optimize=True)
    print("source:", src.size, "crop box:", box)
    print("wrote:", OUT, os.path.getsize(OUT), "bytes")


if __name__ == "__main__":
    main()
