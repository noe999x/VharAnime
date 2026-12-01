#!/usr/bin/env python3
"""Generate launcher icons for VharAnime from Hero's active avatar.

Adapted from ~/workspace/muse-webview/tools/generate_icons.py (same avatar,
same head/shoulders crop). Only the output paths differ.

Source: ~/workspace/avatars/avatar-1794889286456880567-0.webp (1600x1600,
option 2, chosen by the user on 2026-11-17).

Outputs (under app/src/main/res/):
- mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher.png (square crop)
- mipmap-{mdpi,hdpi,xhdpi,xxhdpi,xxxhdpi}/ic_launcher_round.png (circle crop)
- drawable/ic_launcher_foreground.png (432x432 adaptive foreground: circular
  avatar, 264px diameter = 66dp safe zone, on transparency; background layer
  is @color/ic_launcher_background = black #050505, VharAnime brand)

Crop: head/shoulders box (0.22, 0.09)-(0.94, 0.81) of the source — includes
the red bow, face and shoulders plus the leaf tip; drops the empty white
margins so the face stays legible at small sizes.
"""
import os
from PIL import Image, ImageDraw

SRC = os.path.expanduser("~/workspace/avatars/avatar-1794889286456880567-0.webp")
RES = os.path.expanduser("~/workspace/anime-app/app/src/main/res")

DENSITIES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}

CROP = (0.22, 0.09, 0.94, 0.81)  # left, top, right, bottom (fractions)


def circle_crop(im, size):
    """Resize to size x size and apply a circular alpha mask."""
    im = im.resize((size, size), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (size, size), 0)
    ImageDraw.Draw(mask).ellipse((0, 0, size, size), fill=255)
    im.putalpha(mask)
    return im


def main():
    src = Image.open(SRC).convert("RGB")
    w, h = src.size
    box = (int(CROP[0] * w), int(CROP[1] * h), int(CROP[2] * w), int(CROP[3] * h))
    head = src.crop(box)
    print("source:", src.size, "crop box:", box, "->", head.size)

    for name, size in DENSITIES.items():
        d = os.path.join(RES, "mipmap-" + name)
        os.makedirs(d, exist_ok=True)
        head.resize((size, size), Image.LANCZOS).save(
            os.path.join(d, "ic_launcher.png"), optimize=True)
        circle_crop(head, size).save(
            os.path.join(d, "ic_launcher_round.png"), optimize=True)
        print(f"  {name}: {size}px square + round")

    # Adaptive foreground: 432x432 (108dp @ xxxhdpi), artwork in the 66dp
    # (264px) safe zone as a circle, transparent elsewhere.
    fg = Image.new("RGBA", (432, 432), (0, 0, 0, 0))
    art = circle_crop(head, 264)
    fg.paste(art, ((432 - 264) // 2, (432 - 264) // 2), art)
    fg.save(os.path.join(RES, "drawable", "ic_launcher_foreground.png"),
            optimize=True)
    print("  drawable/ic_launcher_foreground.png: 432x432")

    # Preview: adaptive icon as the launcher would show it (circle mask on
    # the black VharAnime background) + the round xxxhdpi icon, side by side.
    bg = Image.new("RGB", (432, 432), (0x05, 0x05, 0x05))
    bg.paste(fg, (0, 0), fg)
    preview = Image.new("RGB", (432 + 16 + 192, 432), (255, 255, 255))
    preview.paste(bg, (0, 0))
    preview.paste(circle_crop(head, 192), (432 + 16, (432 - 192) // 2),
                  circle_crop(head, 192))
    preview.save(os.path.expanduser(
        "~/workspace/anime-app/tools/icon_preview.png"))
    print("  tools/icon_preview.png written")


if __name__ == "__main__":
    main()
