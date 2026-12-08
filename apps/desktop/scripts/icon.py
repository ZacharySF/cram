#!/usr/bin/env python3
"""Draws the CRAM app mark: a pixel "C" with the Dusk memory-band dither (coral to apricot to evening sky) on an
ink-blue tile. Writes apps/desktop/icon.png (1024 px); `cargo tauri icon icon.png` in apps/desktop makes every size.

Standard library only. Palette values are web/src/lib/dx/theme.svelte.ts (Dusk)."""

import math
import pathlib
import struct
import zlib

SIZE = 1024
GRID = 32  # the tile and glyph live on a 32x32 grid of 32 px cells
CELL = SIZE // GRID
DOT = 8  # dither dots: 4x4 per cell


def oklch(l, c, h):
    a, b = c * math.cos(math.radians(h)), c * math.sin(math.radians(h))
    l_, m_, s_ = l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.2914855480 * b
    lin = (
        4.0767416621 * l_**3 - 3.3077115913 * m_**3 + 0.2309699292 * s_**3,
        -1.2684380046 * l_**3 + 2.6097574011 * m_**3 - 0.3413193965 * s_**3,
        -0.0041960863 * l_**3 - 0.7034186147 * m_**3 + 1.7076147010 * s_**3,
    )

    def gamma(x):
        x = min(1.0, max(0.0, x))
        return 12.92 * x if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055

    return tuple(round(gamma(x) * 255) for x in lin)


PANE = oklch(0.12, 0.014, 255)
EDGE = oklch(0.24, 0.02, 255)
A1, A2, A3 = oklch(0.72, 0.15, 32), oklch(0.83, 0.11, 68), oklch(0.78, 0.09, 228)

# The glyph, 10x12, stroke 2; each mark is 2x2 cells.
C = [
    "..######..",
    ".########.",
    "###....###",
    "##......##",
    "##........",
    "##........",
    "##........",
    "##........",
    "##......##",
    "###....###",
    ".########.",
    "..######..",
]
GLYPH_X, GLYPH_Y = 6, 4

BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]


def in_tile(cx, cy):
    """A 28-cell tile with stepped (pixel-rounded) corners."""
    lo, hi = 2, 29
    if not (lo <= cx <= hi and lo <= cy <= hi):
        return False
    dx = min(cx - lo, hi - cx)
    dy = min(cy - lo, hi - cy)
    return dx + dy >= 2


def on_edge(cx, cy):
    return in_tile(cx, cy) and not all(in_tile(cx + x, cy + y) for x, y in ((1, 0), (-1, 0), (0, 1), (0, -1)))


def in_glyph(cx, cy):
    gx, gy = (cx - GLYPH_X) // 2, (cy - GLYPH_Y) // 2
    return 0 <= gy < len(C) and 0 <= gx < len(C[0]) and cx >= GLYPH_X and cy >= GLYPH_Y and C[gy][gx] == "#"


def band(t):
    """Coral to apricot to sky, quantised to the two neighbouring stops and dithered like the memory band."""
    return (A1, A2, t * 2) if t < 0.5 else (A2, A3, t * 2 - 1)


def pixel(x, y):
    cx, cy = x // CELL, y // CELL
    if not in_tile(cx, cy):
        return (0, 0, 0, 0)
    if in_glyph(cx, cy):
        # diagonal gradient across the glyph, ordered dither at DOT resolution
        t = ((cx - GLYPH_X) + (cy - GLYPH_Y)) / (len(C[0]) * 2 + len(C) * 2 - 2)
        lo, hi, f = band(min(1.0, max(0.0, t)))
        threshold = (BAYER[(y // DOT) % 4][(x // DOT) % 4] + 0.5) / 16
        return (*(hi if f > threshold else lo), 255)
    if on_edge(cx, cy):
        return (*EDGE, 255)
    # a faint dot field on the tile, like the app's backdrop
    if cx % 3 == 1 and cy % 3 == 1 and (x // DOT) % 4 == 1 and (y // DOT) % 4 == 1:
        return (*EDGE, 255)
    return (*PANE, 255)


def png(path, rows):
    raw = b"".join(b"\x00" + bytes(v for px in row for v in px) for row in rows)

    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data) & 0xFFFFFFFF)

    head = struct.pack(">IIBBBBB", SIZE, SIZE, 8, 6, 0, 0, 0)
    path.write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", head) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    out = pathlib.Path(__file__).resolve().parent.parent / "icon.png"
    png(out, [[pixel(x, y) for x in range(SIZE)] for y in range(SIZE)])
    print(out)
