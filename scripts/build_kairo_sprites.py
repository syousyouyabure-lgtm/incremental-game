#!/usr/bin/env python3
"""Generate crisp 16x16 Kairosoft-style 5-frame character sprite sheets.

Each of the 12 town & adventurer characters gets:
  - public/sprites/{id}_sheet.png  (80x16 RGBA, 5 frames: idle, walk1, walk2, windup, strike)
  - public/sprites/{id}.png        (16x16 RGBA, frame 0 idle)
And a 6x zoomed preview sheet is saved to the artifact directory for visual review.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageDraw

REPO_DIR = Path("/home/antigravity/syousyouyabure-lgtm/incremental-game")
OUT_DIR = REPO_DIR / "public" / "sprites"
ARTIFACT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0ce6fc3b-9af1-4cf0-8903-523f1a8c4e1b"
)
PREVIEW_OUT = ARTIFACT_DIR / "kairo_characters_sheet.png"

RGBA = Tuple[int, int, int, int]
OUTLINE: RGBA = (43, 26, 16, 255)  # Warm dark umber outline matching buildings


def hx(s: str, a: int = 255) -> RGBA:
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16), a)


SKIN = hx("#f6caa0")
SKIN_SH = hx("#dfab7f")
CHEEK = hx("#e88c7d")
EYE = hx("#2b1a10")
WHITE = hx("#fffdf5")
CREAM = hx("#f0e2c3")
WOOD = hx("#8f5c31")
WOOD_D = hx("#693f1f")
STEEL = hx("#cfd9e3")
STEEL_M = hx("#95a6b8")
STEEL_D = hx("#5d6d7e")
GOLD = hx("#f2c442")
GOLD_D = hx("#be8c1e")
FX_WHITE = hx("#fffef0")
FX_GOLD = hx("#ffe27a")
FX_CYAN = hx("#7df7f2")
FX_BLUE = hx("#a8d8ff")


class Canvas16:
    def __init__(self) -> None:
        self.base: List[List[Optional[RGBA]]] = [[None] * 16 for _ in range(16)]
        self.fx: List[List[Optional[RGBA]]] = [[None] * 16 for _ in range(16)]

    def px(self, x: int, y: int, c: RGBA) -> None:
        if 0 <= x < 16 and 0 <= y < 16:
            self.base[y][x] = c

    def rect(self, x0: int, y0: int, x1: int, y1: int, c: RGBA) -> None:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def fx_px(self, x: int, y: int, c: RGBA) -> None:
        if 0 <= x < 16 and 0 <= y < 16:
            self.fx[y][x] = c

    def to_image(self) -> Image.Image:
        img = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
        pix = img.load()
        # 1. Auto 4-neighbor outline around base silhouette
        for y in range(16):
            for x in range(16):
                if self.base[y][x] is not None:
                    continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nx, ny = x + dx, y + dy
                    if 0 <= nx < 16 and 0 <= ny < 16 and self.base[ny][nx] is not None:
                        pix[x, y] = OUTLINE
                        break
        # 2. Fill solid base pixels
        for y in range(16):
            for x in range(16):
                if self.base[y][x] is not None:
                    pix[x, y] = self.base[y][x]
        # 3. Overlay crisp FX motion arcs without dark outlines
        for y in range(16):
            for x in range(16):
                if self.fx[y][x] is not None:
                    pix[x, y] = self.fx[y][x]
        return img


def draw_legs(
    cv: Canvas16,
    frame: int,
    pants: RGBA,
    boot: RGBA,
    robe: bool = False,
    skirt: Optional[RGBA] = None,
) -> None:
    if robe:
        if frame == 1:
            cv.rect(3, 12, 8, 13, pants)
            cv.rect(3, 14, 4, 14, boot)
            cv.rect(8, 13, 9, 13, boot)
        elif frame == 2:
            cv.rect(3, 12, 8, 13, pants)
            cv.rect(3, 13, 4, 13, boot)
            cv.rect(7, 14, 8, 14, boot)
        else:
            cv.rect(3, 12, 8, 13, pants)
            cv.rect(4, 14, 5, 14, boot)
            cv.rect(7, 14, 8, 14, boot)
        return

    if skirt is not None:
        cv.rect(3, 11, 8, 12, skirt)
    if frame == 1:
        # Wide stride: back foot planted low, front foot lifted forward
        cv.rect(3, 12, 4, 13, pants)
        cv.rect(2, 14, 4, 14, boot)
        cv.rect(7, 12, 8, 12, pants)
        cv.rect(7, 13, 9, 13, boot)
    elif frame == 2:
        # Opposite stride: front foot planted low, back foot lifted
        cv.rect(3, 12, 4, 12, pants)
        cv.rect(2, 13, 4, 13, boot)
        cv.rect(7, 12, 8, 13, pants)
        cv.rect(7, 14, 9, 14, boot)
    elif frame == 3:
        # Windup brace stance
        cv.rect(4, 12, 5, 13, pants)
        cv.rect(3, 14, 5, 14, boot)
        cv.rect(7, 12, 8, 13, pants)
        cv.rect(7, 14, 9, 14, boot)
    elif frame == 4:
        # Strike lunge forward
        cv.rect(3, 12, 4, 13, pants)
        cv.rect(2, 14, 4, 14, boot)
        cv.rect(8, 12, 9, 13, pants)
        cv.rect(8, 14, 10, 14, boot)
    else:
        cv.rect(4, 12, 5, 13, pants)
        cv.rect(4, 14, 5, 14, boot)
        cv.rect(7, 12, 8, 13, pants)
        cv.rect(7, 14, 8, 14, boot)


def draw_head_and_face(cv: Canvas16, dy: int = 0) -> None:
    cv.rect(3, 4 + dy, 8, 8 + dy, SKIN)
    cv.rect(3, 8 + dy, 8, 8 + dy, SKIN_SH)
    # Eyes (facing slightly right, classic Kairosoft wide-set eyes)
    cv.px(5, 6 + dy, EYE)
    cv.px(8, 6 + dy, EYE)
    # Rosy cheek on left
    cv.px(4, 7 + dy, CHEEK)


def draw_tool(cv: Canvas16, kind: str, frame: int) -> None:
    # Motion position offsets
    if kind == "axe":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else (1 if frame == 2 else 0)
            cv.px(9, 10 + (1 if frame == 2 else 0), SKIN)
            cv.px(10, 9 + off, WOOD)
            cv.px(11, 8 + off, WOOD)
            cv.px(12, 7 + off, WOOD)
            cv.rect(12, 5 + off, 14, 7 + off, STEEL)
            cv.px(13, 8 + off, STEEL_M)
        elif frame == 3:  # windup high above/beside head
            cv.px(9, 8, SKIN)
            cv.px(10, 7, WOOD)
            cv.px(11, 6, WOOD)
            cv.px(11, 5, WOOD)
            cv.rect(11, 2, 13, 4, STEEL)
            cv.px(14, 2, STEEL_M)
            cv.fx_px(10, 1, FX_WHITE)
        else:  # strike down-forward with crisp slash arc
            cv.px(10, 10, SKIN)
            cv.px(11, 10, WOOD)
            cv.px(12, 11, WOOD)
            cv.rect(12, 11, 14, 13, STEEL)
            cv.px(14, 10, STEEL_M)
            cv.fx_px(13, 5, FX_WHITE)
            cv.fx_px(14, 6, FX_WHITE)
            cv.fx_px(15, 8, FX_GOLD)
            cv.fx_px(15, 10, FX_WHITE)

    elif kind == "hoe":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.px(10, 9 + off, WOOD)
            cv.px(11, 8 + off, WOOD)
            cv.px(12, 7 + off, WOOD)
            cv.rect(12, 5 + off, 13, 6 + off, STEEL_M)
            cv.px(14, 6 + off, STEEL)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.px(10, 7, WOOD)
            cv.px(10, 6, WOOD)
            cv.px(11, 5, WOOD)
            cv.px(11, 4, WOOD)
            cv.rect(11, 2, 13, 3, STEEL_M)
            cv.px(13, 4, STEEL)
        else:
            cv.px(10, 10, SKIN)
            cv.px(11, 11, WOOD)
            cv.px(12, 12, WOOD)
            cv.rect(13, 12, 14, 13, STEEL)
            cv.fx_px(14, 8, FX_WHITE)
            cv.fx_px(15, 10, FX_GOLD)

    elif kind == "pickaxe":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.px(10, 9 + off, WOOD)
            cv.px(11, 8 + off, WOOD)
            cv.px(12, 7 + off, WOOD)
            cv.rect(11, 5 + off, 14, 5 + off, STEEL)
            cv.px(10, 6 + off, STEEL_M)
            cv.px(14, 6 + off, STEEL_M)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.px(10, 6, WOOD)
            cv.px(11, 5, WOOD)
            cv.rect(10, 2, 13, 2, STEEL)
            cv.px(9, 3, STEEL_M)
            cv.px(14, 3, STEEL_M)
        else:
            cv.px(10, 10, SKIN)
            cv.px(11, 11, WOOD)
            cv.px(12, 11, WOOD)
            cv.rect(13, 9, 13, 13, STEEL)
            cv.px(14, 13, STEEL_M)
            cv.fx_px(15, 11, FX_GOLD)
            cv.fx_px(15, 13, FX_WHITE)
            cv.fx_px(14, 14, FX_GOLD)

    elif kind == "mug":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.rect(10, 9 + off, 12, 11 + off, WOOD)
            cv.rect(10, 8 + off, 12, 8 + off, WHITE)
            cv.px(13, 10 + off, WOOD_D)
        elif frame == 3:  # raised mug toast!
            cv.px(9, 8, SKIN)
            cv.rect(10, 6, 12, 8, WOOD)
            cv.rect(10, 5, 12, 5, WHITE)
            cv.px(13, 7, WOOD_D)
            cv.fx_px(11, 3, FX_GOLD)
        else:  # cheerful thrust forward
            cv.px(10, 9, SKIN)
            cv.rect(11, 8, 13, 10, WOOD)
            cv.rect(11, 7, 13, 7, WHITE)
            cv.px(14, 9, WOOD_D)
            cv.fx_px(12, 5, FX_WHITE)
            cv.fx_px(14, 6, FX_WHITE)

    elif kind == "hammer":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.px(10, 9 + off, WOOD)
            cv.px(11, 8 + off, WOOD)
            cv.rect(11, 5 + off, 14, 7 + off, STEEL_M)
            cv.rect(12, 5 + off, 13, 6 + off, STEEL)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.px(10, 6, WOOD)
            cv.px(11, 5, WOOD)
            cv.rect(10, 1, 13, 4, STEEL_M)
            cv.rect(11, 1, 12, 3, STEEL)
        else:
            cv.px(10, 10, SKIN)
            cv.px(11, 10, WOOD)
            cv.rect(12, 10, 14, 13, STEEL_M)
            cv.rect(12, 10, 14, 11, STEEL)
            cv.fx_px(15, 12, FX_GOLD)
            cv.fx_px(14, 14, FX_GOLD)
            cv.fx_px(13, 7, FX_WHITE)

    elif kind == "clipboard":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.rect(10, 8 + off, 12, 11 + off, WOOD)
            cv.rect(10, 9 + off, 12, 11 + off, CREAM)
            cv.px(11, 8 + off, GOLD)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.rect(10, 5, 12, 8, WOOD)
            cv.rect(10, 6, 12, 8, CREAM)
            cv.px(11, 5, GOLD)
            cv.fx_px(13, 4, FX_GOLD)
        else:
            cv.px(10, 9, SKIN)
            cv.rect(11, 7, 13, 10, WOOD)
            cv.rect(11, 8, 13, 10, CREAM)
            cv.px(12, 7, GOLD)
            cv.fx_px(14, 7, FX_WHITE)
            cv.fx_px(13, 5, FX_GOLD)

    elif kind == "flask":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.px(11, 8 + off, CREAM)
            cv.rect(10, 9 + off, 12, 11 + off, hx("#22c9c2"))
            cv.px(11, 9 + off, FX_CYAN)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.px(11, 5, CREAM)
            cv.rect(10, 6, 12, 8, hx("#22c9c2"))
            cv.px(11, 6, FX_CYAN)
            cv.fx_px(11, 3, FX_CYAN)
            cv.fx_px(13, 4, FX_WHITE)
        else:
            cv.px(10, 9, SKIN)
            cv.px(12, 7, CREAM)
            cv.rect(11, 8, 13, 10, hx("#22c9c2"))
            cv.px(12, 8, FX_CYAN)
            cv.fx_px(14, 6, FX_CYAN)
            cv.fx_px(15, 8, FX_WHITE)
            cv.fx_px(13, 5, FX_CYAN)

    elif kind == "sword":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.rect(10, 9 + off, 11, 9 + off, GOLD)
            cv.px(11, 8 + off, STEEL)
            cv.px(12, 7 + off, STEEL)
            cv.px(13, 6 + off, STEEL)
            cv.px(13, 5 + off, WHITE)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.rect(9, 7, 11, 7, GOLD)
            cv.px(10, 6, STEEL)
            cv.px(10, 5, STEEL)
            cv.px(10, 4, STEEL)
            cv.px(10, 3, WHITE)
            cv.fx_px(11, 2, FX_WHITE)
        else:
            cv.px(10, 10, SKIN)
            cv.px(10, 9, GOLD)
            cv.px(11, 10, STEEL)
            cv.px(12, 10, STEEL)
            cv.px(13, 10, STEEL)
            cv.px(14, 10, WHITE)
            cv.fx_px(13, 6, FX_WHITE)
            cv.fx_px(15, 8, FX_BLUE)
            cv.fx_px(15, 11, FX_WHITE)

    elif kind == "cross_staff":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.rect(11, 6 + off, 11, 12 + off, WOOD)
            cv.rect(10, 5 + off, 12, 5 + off, GOLD)
            cv.rect(11, 4 + off, 11, 6 + off, GOLD)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.rect(11, 4, 11, 10, WOOD)
            cv.rect(10, 3, 12, 3, GOLD)
            cv.rect(11, 2, 11, 4, GOLD)
            cv.fx_px(11, 1, FX_GOLD)
        else:
            cv.px(10, 9, SKIN)
            cv.rect(12, 5, 12, 11, WOOD)
            cv.rect(11, 4, 13, 4, GOLD)
            cv.rect(12, 3, 12, 5, GOLD)
            cv.fx_px(14, 3, FX_GOLD)
            cv.fx_px(15, 5, FX_WHITE)
            cv.fx_px(10, 2, FX_GOLD)

    elif kind == "dagger":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.px(10, 9 + off, WOOD)
            cv.px(11, 9 + off, STEEL)
            cv.px(12, 8 + off, STEEL)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.px(10, 7, WOOD)
            cv.px(11, 6, STEEL)
            cv.px(11, 5, WHITE)
        else:
            cv.px(10, 10, SKIN)
            cv.px(11, 10, WOOD)
            cv.px(12, 10, STEEL)
            cv.px(13, 10, WHITE)
            cv.fx_px(14, 8, FX_WHITE)
            cv.fx_px(15, 10, FX_CYAN)

    elif kind == "star_staff":
        if frame in (0, 1, 2):
            off = -1 if frame == 1 else 0
            cv.px(9, 10, SKIN)
            cv.rect(11, 6 + off, 11, 12 + off, WOOD)
            cv.rect(10, 4 + off, 12, 5 + off, GOLD)
            cv.px(11, 4 + off, FX_GOLD)
        elif frame == 3:
            cv.px(9, 8, SKIN)
            cv.rect(11, 4, 11, 10, WOOD)
            cv.rect(10, 2, 12, 3, GOLD)
            cv.px(11, 2, FX_WHITE)
            cv.fx_px(13, 1, FX_GOLD)
        else:
            cv.px(10, 9, SKIN)
            cv.rect(12, 5, 12, 11, WOOD)
            cv.rect(11, 3, 13, 4, GOLD)
            cv.px(12, 3, FX_WHITE)
            cv.fx_px(14, 2, FX_GOLD)
            cv.fx_px(15, 4, FX_BLUE)
            cv.fx_px(14, 6, FX_WHITE)


def build_character_frames(char_id: str) -> List[Image.Image]:
    frames: List[Image.Image] = []
    for f in range(5):
        cv = Canvas16()
        dy = -1 if f == 3 else 0

        if char_id == "woodcutter":
            draw_legs(cv, f, hx("#546885"), hx("#6e4321"))
            cv.rect(3, 9, 8, 11, hx("#b84c35"))
            cv.rect(5, 9, 6, 11, hx("#e5c4a1"))  # shirt front
            cv.rect(3, 11, 8, 11, hx("#5c361c"))  # belt
            cv.px(2, 10, SKIN)
            draw_head_and_face(cv, dy)
            # Spiky chestnut hair
            cv.rect(3, 2 + dy, 8, 4 + dy, hx("#7c4827"))
            cv.rect(2, 4 + dy, 3, 6 + dy, hx("#7c4827"))
            cv.px(4, 1 + dy, hx("#9c5e35"))
            cv.px(7, 1 + dy, hx("#9c5e35"))
            draw_tool(cv, "axe", f)

        elif char_id == "farmer":
            draw_legs(cv, f, hx("#5d7d40"), hx("#7a4b26"))
            cv.rect(3, 9, 8, 11, hx("#e8dec3"))
            cv.rect(4, 9, 7, 11, hx("#5d7d40"))  # overalls
            cv.px(4, 9, hx("#f2c442"))
            cv.px(7, 9, hx("#f2c442"))
            cv.px(2, 10, SKIN)
            draw_head_and_face(cv, dy)
            # Wide straw hat with red band
            cv.rect(1, 4 + dy, 10, 4 + dy, hx("#e8c14d"))
            cv.rect(3, 3 + dy, 8, 3 + dy, hx("#c9463e"))
            cv.rect(3, 1 + dy, 8, 2 + dy, hx("#f0cf65"))
            cv.rect(4, 1 + dy, 7, 1 + dy, hx("#fae182"))
            draw_tool(cv, "hoe", f)

        elif char_id == "miner":
            draw_legs(cv, f, hx("#5a402e"), hx("#422d20"))
            cv.rect(3, 9, 8, 11, hx("#7a5136"))
            cv.rect(3, 11, 8, 11, hx("#403025"))
            cv.px(6, 11, STEEL_M)  # belt buckle
            cv.px(2, 10, hx("#5a402e"))
            draw_head_and_face(cv, dy)
            # Yellow hard-hat with bright glowing lamp
            cv.rect(2, 4 + dy, 9, 4 + dy, hx("#d69a1f"))
            cv.rect(3, 1 + dy, 8, 3 + dy, hx("#f2be32"))
            cv.rect(6, 2 + dy, 7, 3 + dy, FX_WHITE)
            cv.px(5, 2 + dy, hx("#695232"))
            draw_tool(cv, "pickaxe", f)

        elif char_id == "innkeeper":
            draw_legs(cv, f, hx("#6b4a33"), hx("#4a2e1a"))
            cv.rect(3, 9, 8, 11, hx("#7a4a2b"))
            cv.rect(4, 9, 7, 11, CREAM)  # cream apron
            cv.px(2, 10, SKIN)
            draw_head_and_face(cv, dy)
            # Warm friendly brown hair
            cv.rect(3, 2 + dy, 8, 4 + dy, hx("#80502f"))
            cv.rect(2, 3 + dy, 3, 5 + dy, hx("#80502f"))
            cv.px(5, 2 + dy, hx("#a36b42"))
            draw_tool(cv, "mug", f)

        elif char_id == "blacksmith":
            draw_legs(cv, f, hx("#423632"), hx("#36251a"))
            cv.rect(3, 9, 8, 11, hx("#664430"))
            cv.rect(4, 9, 7, 11, hx("#473024"))  # dark leather apron
            cv.px(2, 10, SKIN)
            draw_head_and_face(cv, dy)
            # Charcoal spiky hair + red headband
            cv.rect(3, 2 + dy, 8, 3 + dy, hx("#423b38"))
            cv.rect(3, 4 + dy, 8, 4 + dy, hx("#c9463e"))
            cv.px(2, 4 + dy, hx("#c9463e"))  # headband tail
            cv.px(4, 1 + dy, hx("#544b47"))
            cv.px(7, 1 + dy, hx("#544b47"))
            draw_tool(cv, "hammer", f)

        elif char_id == "receptionist":
            draw_legs(cv, f, SKIN, hx("#593a25"), skirt=hx("#39639c"))
            cv.rect(3, 9, 8, 10, hx("#3f73b5"))
            cv.rect(5, 9, 6, 10, WHITE)
            cv.px(5, 9, GOLD)  # ribbon
            cv.px(2, 10, SKIN)
            draw_head_and_face(cv, dy)
            # Caramel bob hair + gold clip
            cv.rect(2, 3 + dy, 9, 4 + dy, hx("#a86d3e"))
            cv.rect(2, 5 + dy, 2, 8 + dy, hx("#a86d3e"))
            cv.rect(3, 2 + dy, 8, 3 + dy, hx("#bd7e4b"))
            cv.px(4, 4 + dy, GOLD)
            draw_tool(cv, "clipboard", f)

        elif char_id == "alchemist":
            draw_legs(cv, f, hx("#1e7d75"), hx("#5c3a21"), robe=True)
            cv.rect(3, 9, 8, 11, hx("#279c92"))
            cv.rect(5, 9, 6, 11, hx("#42cfc3"))
            cv.px(2, 10, hx("#1e7d75"))
            draw_head_and_face(cv, dy)
            # Emerald-teal pointed wizard hat
            cv.rect(1, 4 + dy, 10, 4 + dy, hx("#1e7d75"))
            cv.rect(3, 3 + dy, 8, 3 + dy, hx("#2ca89e"))
            cv.rect(4, 2 + dy, 7, 2 + dy, hx("#2ca89e"))
            cv.rect(5, 1 + dy, 6, 1 + dy, hx("#48d4c8"))
            cv.px(4, 1 + dy, hx("#2ca89e"))
            draw_tool(cv, "flask", f)

        elif char_id == "warrior":
            draw_legs(cv, f, hx("#546982"), STEEL_D)
            cv.rect(3, 9, 8, 11, STEEL_M)
            cv.rect(4, 9, 7, 10, STEEL)
            # Round shield on left side
            cv.rect(1, 9, 3, 12, hx("#4c7cb0"))
            cv.px(2, 10, GOLD)
            cv.px(2, 11, hx("#6fa3db"))
            draw_head_and_face(cv, dy)
            # Steel helmet with visor & red plume
            cv.rect(2, 3 + dy, 9, 4 + dy, STEEL_M)
            cv.rect(3, 2 + dy, 8, 3 + dy, STEEL)
            cv.px(5, 1 + dy, hx("#d94c42"))
            cv.px(6, 1 + dy, hx("#f06b5e"))
            cv.rect(2, 5 + dy, 3, 7 + dy, STEEL_M)
            draw_tool(cv, "sword", f)

        elif char_id == "swordsman":
            draw_legs(cv, f, hx("#4b5a70"), hx("#5c3a21"))
            cv.rect(3, 9, 8, 11, hx("#5a6e8a"))
            cv.rect(3, 9, 8, 9, hx("#c9463e"))  # crimson scarf
            cv.px(2, 10, hx("#c9463e"))
            cv.px(2, 11, hx("#a1332c"))
            draw_head_and_face(cv, dy)
            # Hero spiky brown hair
            cv.rect(3, 2 + dy, 8, 4 + dy, hx("#804b2a"))
            cv.rect(2, 4 + dy, 3, 6 + dy, hx("#804b2a"))
            cv.px(3, 1 + dy, hx("#9c5e35"))
            cv.px(6, 1 + dy, hx("#9c5e35"))
            cv.px(8, 2 + dy, hx("#9c5e35"))
            draw_tool(cv, "sword", f)

        elif char_id == "cleric":
            draw_legs(cv, f, CREAM, hx("#7a5230"), robe=True)
            cv.rect(3, 9, 8, 11, WHITE)
            cv.rect(5, 9, 6, 11, GOLD)
            cv.px(2, 10, WHITE)
            draw_head_and_face(cv, dy)
            # White hood with gold trim
            cv.rect(2, 2 + dy, 9, 4 + dy, WHITE)
            cv.rect(2, 4 + dy, 3, 8 + dy, CREAM)
            cv.rect(3, 4 + dy, 8, 4 + dy, GOLD)
            draw_tool(cv, "cross_staff", f)

        elif char_id == "rogue":
            draw_legs(cv, f, hx("#364538"), hx("#422d20"))
            cv.rect(3, 9, 8, 11, hx("#357a41"))
            cv.rect(3, 11, 8, 11, hx("#543a24"))
            cv.px(2, 10, hx("#275930"))
            draw_head_and_face(cv, dy)
            # Forest-green hood & scarf
            cv.rect(2, 2 + dy, 9, 4 + dy, hx("#357a41"))
            cv.rect(2, 4 + dy, 3, 8 + dy, hx("#275930"))
            cv.px(3, 8 + dy, hx("#439952"))
            cv.px(4, 1 + dy, hx("#439952"))
            draw_tool(cv, "dagger", f)

        elif char_id == "mage":
            draw_legs(cv, f, hx("#2d529e"), hx("#4d3320"), robe=True)
            cv.rect(3, 9, 8, 11, hx("#3a69c4"))
            cv.rect(5, 9, 6, 11, GOLD)
            cv.px(2, 10, hx("#2d529e"))
            draw_head_and_face(cv, dy)
            # Royal-blue pointed wizard hat
            cv.rect(1, 4 + dy, 10, 4 + dy, hx("#2d529e"))
            cv.rect(3, 3 + dy, 8, 3 + dy, hx("#3f76db"))
            cv.rect(4, 2 + dy, 7, 2 + dy, hx("#3f76db"))
            cv.rect(5, 1 + dy, 6, 1 + dy, hx("#6197f5"))
            cv.px(4, 1 + dy, hx("#3f76db"))
            cv.px(6, 3 + dy, GOLD)  # tiny star band
            draw_tool(cv, "star_staff", f)

        frames.append(cv.to_image())

    return frames


CHARACTER_IDS = [
    "woodcutter",
    "farmer",
    "miner",
    "innkeeper",
    "blacksmith",
    "receptionist",
    "alchemist",
    "warrior",
    "swordsman",
    "cleric",
    "rogue",
    "mage",
]

FRAME_LABELS = ["idle", "walk1", "walk2", "windup", "strike"]


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    scale = 4
    cell_w = 16 * scale + 12
    cell_h = 16 * scale + 10
    header_h = 24
    label_w = 104
    sheet_w = label_w + len(FRAME_LABELS) * cell_w + 10
    sheet_h = header_h + len(CHARACTER_IDS) * cell_h + 10

    preview = Image.new("RGBA", (sheet_w, sheet_h), (42, 34, 30, 255))
    draw = ImageDraw.Draw(preview)

    for col, lbl in enumerate(FRAME_LABELS):
        draw.text((label_w + col * cell_w + 18, 6), lbl, fill=(255, 228, 153, 255))

    for row, cid in enumerate(CHARACTER_IDS):
        frames = build_character_frames(cid)
        assert len(frames) == 5
        strip = Image.new("RGBA", (80, 16), (0, 0, 0, 0))
        for idx, img in enumerate(frames):
            assert img.size == (16, 16)
            strip.paste(img, (idx * 16, 0))

        sheet_path = OUT_DIR / f"{cid}_sheet.png"
        idle_path = OUT_DIR / f"{cid}.png"
        strip.save(sheet_path)
        frames[0].save(idle_path)
        print(f"Saved {cid}.png (16x16) and {cid}_sheet.png (80x16)")

        ry = header_h + row * cell_h
        draw.text((8, ry + 26), cid, fill=(255, 245, 225, 255))
        for col, img in enumerate(frames):
            cx = label_w + col * cell_w
            # Subtle checkerboard tile behind sprite
            sq = 8
            for py in range(0, 16 * scale, sq):
                for px in range(0, 16 * scale, sq):
                    c = (210, 210, 210, 255) if ((px // sq + py // sq) % 2 == 0) else (175, 175, 175, 255)
                    draw.rectangle([cx + px, ry + py, cx + px + sq - 1, ry + py + sq - 1], fill=c)
            big = img.resize((16 * scale, 16 * scale), Image.Resampling.NEAREST)
            preview.alpha_composite(big, (cx, ry))

    preview.save(PREVIEW_OUT)
    print(f"Saved preview contact sheet to {PREVIEW_OUT}")


if __name__ == "__main__":
    main()
