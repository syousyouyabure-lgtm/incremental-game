#!/usr/bin/env python3
"""Slice generated magenta-background sprite sheets into crisp transparent PNGs."""

from __future__ import annotations

import os
from collections import deque
from pathlib import Path
from typing import List, Tuple

from PIL import Image, ImageDraw, ImageFont

ARTIFACT_DIR = Path(
    "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/0ce6fc3b-9af1-4cf0-8903-523f1a8c4e1b"
)
REPO_DIR = Path("/home/antigravity/syousyouyabure-lgtm/incremental-game")
OUT_DIR = REPO_DIR / "public" / "sprites"
CONTACT_OUT = ARTIFACT_DIR / "sprite_contact_sheet.png"

SHEETS = [
    {
        "file": ARTIFACT_DIR / "sprites_buildings_1_1798509944768.jpg",
        "cols": 3,
        "rows": 2,
        "size": 64,
        "align": "bottom",
        "pad": 2,
        "names": ["tree", "cabin", "farm", "warehouse", "clocktower", "mine"],
    },
    {
        "file": ARTIFACT_DIR / "sprites_buildings_2_1798509945307.jpg",
        "cols": 3,
        "rows": 2,
        "size": 64,
        "align": "bottom",
        "pad": 2,
        "names": ["inn", "weapon_shop", "armor_shop", "guild", "arcane_lab", "dungeon_gate"],
    },
    {
        "file": ARTIFACT_DIR / "sprites_characters_1798509943511.jpg",
        "cols": 4,
        "rows": 2,
        "size": 32,
        "align": "bottom",
        "pad": 1,
        "names": [
            "woodcutter",
            "warrior",
            "swordsman",
            "cleric",
            "rogue",
            "mage",
            "enemy_goblin",
            "enemy_boss",
        ],
    },
    {
        "file": ARTIFACT_DIR / "sprites_icons_1798509945611.jpg",
        "cols": 3,
        "rows": 2,
        "size": 24,
        "align": "center",
        "pad": 1,
        "names": [
            "icon_wood",
            "icon_food",
            "icon_stone",
            "icon_iron",
            "icon_crystal",
            "icon_treasure",
        ],
    },
    {
        "file": ARTIFACT_DIR / "sprites_townsfolk_1798534749482.jpg",
        "cols": 3,
        "rows": 2,
        "size": 32,
        "align": "bottom",
        "pad": 1,
        "names": [
            "farmer",
            "miner",
            "innkeeper",
            "blacksmith",
            "receptionist",
            "alchemist",
        ],
    },
]


def is_magenta_bg(r: int, g: int, b: int, bg: Tuple[int, int, int]) -> bool:
    """Detect chroma-key magenta (generous tolerance for JPEG compression)."""
    dr = r - bg[0]
    dg = g - bg[1]
    db = b - bg[2]
    dist_sq = dr * dr + dg * dg + db * db
    if dist_sq < 95 * 95:
        return True
    # High red and blue with clearly depressed green => magenta/fuchsia
    if r >= 150 and b >= 145 and g <= min(r, b) - 48:
        return True
    if r >= 195 and b >= 185 and g <= 135:
        return True
    return False


def is_strict_magenta(r: int, g: int, b: int) -> bool:
    """Strict interior magenta detector for enclosed gaps (arms/staffs/etc.)."""
    return r >= 190 and b >= 185 and g <= 95 and ((r + b) * 0.5 - g) >= 120


def find_split_lines(img: Image.Image, cols: int, rows: int) -> Tuple[List[int], List[int]]:
    """Find column/row split boundaries along highest magenta density near nominal grid lines."""
    rgb = img.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    bg = px[4, 4]

    def col_score(x: int) -> int:
        return sum(1 for y in range(0, h, 2) if is_magenta_bg(*px[x, y], bg))

    def row_score(y: int) -> int:
        return sum(1 for x in range(0, w, 2) if is_magenta_bg(*px[x, y], bg))

    xs = [0]
    for c in range(1, cols):
        nom = int(w * c / cols)
        lo = max(1, nom - int(w * 0.08))
        hi = min(w - 2, nom + int(w * 0.08))
        best_x = max(range(lo, hi + 1), key=col_score)
        xs.append(best_x)
    xs.append(w)

    ys = [0]
    for r in range(1, rows):
        nom = int(h * r / rows)
        lo = max(1, nom - int(h * 0.08))
        hi = min(h - 2, nom + int(h * 0.08))
        best_y = max(range(lo, hi + 1), key=row_score)
        ys.append(best_y)
    ys.append(h)
    return xs, ys


def remove_background_and_despill(cell: Image.Image) -> Image.Image:
    rgba = cell.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    # Sample cell corner colors to adapt to slight shading drift.
    corners = [px[1, 1][:3], px[w - 2, 1][:3], px[1, h - 2][:3], px[w - 2, h - 2][:3]]
    bg = (
        sum(c[0] for c in corners) // 4,
        sum(c[1] for c in corners) // 4,
        sum(c[2] for c in corners) // 4,
    )

    visited = [[False] * w for _ in range(h)]
    q: deque[Tuple[int, int]] = deque()

    def push_if_bg(x: int, y: int) -> None:
        if 0 <= x < w and 0 <= y < h and not visited[y][x]:
            r, g, b, _ = px[x, y]
            if is_magenta_bg(r, g, b, bg):
                visited[y][x] = True
                q.append((x, y))

    for x in range(w):
        push_if_bg(x, 0)
        push_if_bg(x, h - 1)
    for y in range(h):
        push_if_bg(0, y)
        push_if_bg(w - 1, y)

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        push_if_bg(cx + 1, cy)
        push_if_bg(cx - 1, cy)
        push_if_bg(cx, cy + 1)
        push_if_bg(cx, cy - 1)

    # Clear strict interior magenta holes (e.g., gaps between arm and axe/staff).
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and is_strict_magenta(r, g, b):
                px[x, y] = (0, 0, 0, 0)

    # One-pass fringe cleanup: remove JPEG-mixed pink edge pixels & despill residual tint.
    for _ in range(2):
        to_clear = []
        to_despill = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                adj_trans = False
                for dy in (-1, 0, 1):
                    for dx in (-1, 0, 1):
                        if dx == 0 and dy == 0:
                            continue
                        nx, ny = x + dx, y + dy
                        if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                            adj_trans = True
                            break
                    if adj_trans:
                        break
                if not adj_trans:
                    continue
                mag_excess = (r + b) * 0.5 - g
                if r > g + 35 and b > g + 30 and mag_excess > 60:
                    to_clear.append((x, y))
                elif mag_excess > 22 and b > g + 15 and r > g + 15:
                    # Clamp magenta cast down to neutral dark outline tone.
                    cap = min(r, b, g + 16)
                    to_despill.append((x, y, int(cap), int(g), int(cap), 255))
        for x, y in to_clear:
            px[x, y] = (0, 0, 0, 0)
        for x, y, r, g, b, a in to_despill:
            px[x, y] = (r, g, b, a)

    return rgba


def filter_edge_noise(img: Image.Image, min_component: int = 8) -> Image.Image:
    """Drop tiny disconnected speckles (e.g., stray compression pixels) while keeping real sparks."""
    w, h = img.size
    px = img.load()
    seen = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if px[x, y][3] > 0 and not seen[y][x]:
                comp = []
                q = deque([(x, y)])
                seen[y][x] = True
                while q:
                    cx, cy = q.popleft()
                    comp.append((cx, cy))
                    for dy in (-1, 0, 1):
                        for dx in (-1, 0, 1):
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and px[nx, ny][3] > 0:
                                seen[ny][nx] = True
                                q.append((nx, ny))
                comps.append(comp)
    if not comps:
        return img
    max_len = max(len(c) for c in comps)
    for comp in comps:
        if len(comp) < min_component and len(comp) < max_len * 0.02:
            # Keep sparkles near top center (e.g., crystal/smoke), drop edge leaks only.
            xs = [p[0] for p in comp]
            ys = [p[1] for p in comp]
            near_edge = min(xs) <= 6 or max(xs) >= w - 7 or min(ys) <= 6 or max(ys) >= h - 7
            if near_edge or len(comp) <= 4:
                for x, y in comp:
                    px[x, y] = (0, 0, 0, 0)
    return img


def fit_to_pixel_canvas(sprite: Image.Image, size: int, align: str, pad: int) -> Image.Image:
    bbox = sprite.getbbox()
    if bbox is None:
        return Image.new("RGBA", (size, size), (0, 0, 0, 0))
    cropped = sprite.crop(bbox)
    cw, ch = cropped.size
    avail = size - pad * 2
    scale = min(avail / cw, avail / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    # Downscale with BOX (clean pixel averaging) then harden alpha so edges stay razor-sharp.
    small = cropped.resize((nw, nh), Image.Resampling.BOX)
    spx = small.load()
    for y in range(nh):
        for x in range(nw):
            r, g, b, a = spx[x, y]
            if a < 115:
                spx[x, y] = (0, 0, 0, 0)
            else:
                spx[x, y] = (r, g, b, 255)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    ox = (size - nw) // 2
    if align == "bottom":
        oy = size - pad - nh
    else:
        oy = (size - nh) // 2
    canvas.paste(small, (ox, oy), small)
    return canvas


def draw_checkerboard(w: int, h: int, tile: int = 8) -> Image.Image:
    img = Image.new("RGBA", (w, h), (225, 225, 225, 255))
    draw = ImageDraw.Draw(img)
    for y in range(0, h, tile):
        for x in range(0, w, tile):
            if ((x // tile) + (y // tile)) % 2 == 1:
                draw.rectangle([x, y, x + tile - 1, y + tile - 1], fill=(195, 195, 195, 255))
    return img


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    results: List[Tuple[str, Image.Image, int]] = []

    for sheet in SHEETS:
        src = sheet["file"]
        img = Image.open(src).convert("RGB")
        cols, rows = sheet["cols"], sheet["rows"]
        xs, ys = find_split_lines(img, cols, rows)
        print(f"Sheet {src.name}: size={img.size}, xs={xs}, ys={ys}")

        idx = 0
        for r in range(rows):
            for c in range(cols):
                name = sheet["names"][idx]
                idx += 1
                cell = img.crop((xs[c], ys[r], xs[c + 1], ys[r + 1]))
                clean = remove_background_and_despill(cell)
                clean = filter_edge_noise(clean)
                final = fit_to_pixel_canvas(clean, sheet["size"], sheet["align"], sheet["pad"])
                out_path = OUT_DIR / f"{name}.png"
                final.save(out_path)
                results.append((name, final, sheet["size"]))
                print(f"  -> saved {out_path.name} ({sheet['size']}x{sheet['size']})")

    # Build a crisp contact sheet on checkerboard for visual verification.
    grid_cols = 6
    grid_rows = (len(results) + grid_cols - 1) // grid_cols
    cell_w, cell_h = 160, 170
    board = Image.new("RGBA", (grid_cols * cell_w, grid_rows * cell_h), (48, 42, 38, 255))
    draw = ImageDraw.Draw(board)
    font = ImageFont.load_default()

    for i, (name, spr, native_sz) in enumerate(results):
        gx = (i % grid_cols) * cell_w
        gy = (i // grid_cols) * cell_h
        chk = draw_checkerboard(136, 136, 8)
        board.paste(chk, (gx + 12, gy + 8))
        display_sz = 128 if native_sz == 64 else (96 if native_sz == 32 else 72)
        up = spr.resize((display_sz, display_sz), Image.Resampling.NEAREST)
        ux = gx + 12 + (136 - display_sz) // 2
        uy = gy + 8 + (136 - display_sz) // 2
        board.paste(up, (ux, uy), up)
        draw.text((gx + 12, gy + 148), f"{name} ({native_sz})", fill=(250, 240, 220, 255), font=font)

    board.convert("RGB").save(CONTACT_OUT)
    print(f"Contact sheet saved to {CONTACT_OUT}")


if __name__ == "__main__":
    main()
