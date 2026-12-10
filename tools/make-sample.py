#!/usr/bin/env python3
"""Draws public/sample.png: a flat, perfectly clean render.

Every tone in it comes out of arithmetic, so the gradients are mathematically
smooth and every edge is exact. That is precisely what a camera never produces,
which makes it a fair thing to try the finish on. Standard library only.
"""

import math
import struct
import zlib
from pathlib import Path

WIDTH, HEIGHT = 1600, 1000
OUT = Path(__file__).resolve().parent.parent / "public" / "sample.png"


def mix(a, b, t):
    t = 0.0 if t < 0 else 1.0 if t > 1 else t
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def ridge(x, seed, base, amp):
    """A smooth, repeatable hill line."""
    u = x / WIDTH
    return base - amp * (
        0.55 * math.sin(u * 6.0 + seed)
        + 0.30 * math.sin(u * 13.0 + seed * 2.1)
        + 0.15 * math.sin(u * 25.0 + seed * 3.7)
    )


SKY_TOP = (26, 24, 64)
SKY_MID = (108, 74, 142)
SKY_LOW = (244, 150, 104)
SUN = (255, 226, 170)
SUN_X, SUN_Y, SUN_R = 1130.0, 330.0, 86.0
HORIZON = 620.0

HILLS = [
    (0.0, 640.0, 70.0, (92, 68, 120), (70, 52, 96)),
    (1.9, 720.0, 54.0, (58, 44, 86), (42, 32, 66)),
    (3.4, 790.0, 38.0, (32, 26, 52), (22, 18, 38)),
]

WATER_TOP = (196, 124, 110)
WATER_LOW = (34, 28, 54)


def pixel(x, y):
    if y < HORIZON:
        t = y / HORIZON
        colour = mix(SKY_TOP, SKY_MID, t * 1.6) if t < 0.62 else mix(SKY_MID, SKY_LOW, (t - 0.62) / 0.38)
        d = math.hypot(x - SUN_X, y - SUN_Y)
        if d < SUN_R:
            colour = SUN
        elif d < SUN_R * 4.0:
            colour = mix(colour, SUN, (1.0 - (d - SUN_R) / (SUN_R * 3.0)) ** 2 * 0.75)
    else:
        t = (y - HORIZON) / (HEIGHT - HORIZON)
        colour = mix(WATER_TOP, WATER_LOW, t ** 0.75)
        glow = max(0.0, 1.0 - abs(x - SUN_X) / 150.0) * (1.0 - t) ** 1.6
        ripple = 0.45 + 0.55 * (math.sin((y - HORIZON) * 0.35) * 0.5 + 0.5)
        colour = mix(colour, SUN, glow * ripple * 0.6)

    for seed, base, amp, near, far in HILLS:
        top = ridge(x, seed, base, amp)
        if y >= top:
            depth = min(1.0, (y - top) / 240.0)
            colour = mix(near, far, depth)

    return colour


def main():
    rows = bytearray()
    for y in range(HEIGHT):
        rows.append(0)  # filter: none
        for x in range(WIDTH):
            rows.extend(pixel(x + 0.5, y + 0.5))

    def chunk(tag, body):
        return (
            struct.pack(">I", len(body))
            + tag
            + body
            + struct.pack(">I", zlib.crc32(tag + body) & 0xFFFFFFFF)
        )

    png = b"\x89PNG\r\n\x1a\n"
    png += chunk(b"IHDR", struct.pack(">IIBBBBB", WIDTH, HEIGHT, 8, 2, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(bytes(rows), 9))
    png += chunk(b"IEND", b"")

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(png)
    print(f"{OUT} {len(png) / 1024:.0f} KB")


if __name__ == "__main__":
    main()
