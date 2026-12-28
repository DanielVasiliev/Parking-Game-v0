"""Sculpts the scooter: pressed-steel body with a leg shield, round cowls and a long seat. python tools/scooter.py models/scooter.bin"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *

F, B, R = -0.60, 0.55, 0.20


def shield(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    mid = (
        -0.365
        - 0.115 * np.clip((y - 0.28) / 0.62, 0, 1)
        - 0.05 * np.clip((0.42 - y) / 0.16, 0, 1) ** 2 * -1
        + 0.55 * x**2
    )
    half = np.interp(y, [0.26, 0.40, 0.62, 0.82, 0.90], [0.20, 0.285, 0.275, 0.235, 0.17])
    d = np.maximum(np.abs(z - mid) - 0.009, x - half)
    d = np.maximum(d, np.maximum(0.25 - y, y - 0.885))
    return np.minimum(d * 0.85, 1)


def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]])
    d = ball(q, (0, 0.50, 0.50), (0.165, 0.20, 0.43))
    d = blend(d, ball(q, (0.155, 0.435, 0.50), (0.125, 0.185, 0.315)), 0.035)
    d = blend(d, block(q, (0, 0.60, 0.36), (0.10, 0.075, 0.24), 0.06), 0.06)
    d = blend(d, rod(q, (0, 0.29, 0.02), (0, 0.50, 0.22), 0.10, 0.11), 0.08)
    d = blend(d, block(q, (0, 0.275, -0.13), (0.205, 0.014, 0.27), 0.012), 0.05)
    d = blend(d, shield(p), 0.035)
    d = blend(d, rod(q, (0, 0.93, -0.475), (0, 0.36, -0.575), 0.042, 0.036), 0.03)
    d = carve(d, drum(q, (0, R, B), 0.235, 0.075, 0, 0.02), 0.012)
    fender = ball(q, (0, 0.285, F + 0.015), (0.088, 0.185, 0.265))
    fender = carve(fender, ball(q, (0, 0.27, F + 0.015), (0.074, 0.172, 0.252)), 0.004)
    fender = carve(fender, 0.235 - q[:, 1] - 0.12 * np.clip(q[:, 2] - F, 0, 1), 0.006)
    d = blend(d, fender, 0.008)
    return blend(d, ball(q, (0, 0.965, -0.465), (0.082, 0.062, 0.105)), 0.03)


def make(level):
    fine = level == 0
    paint = [
        (
            surface(
                body,
                (0, 0.1, -0.95),
                (0.36, 1.06, 1.0),
                0.0085 if fine else 0.013,
                goal=3600 if fine else 1000,
            ),
            "#ffffff",
        )
    ]
    rest = []
    g = 16 if fine else 10
    k = 7 if fine else 4
    CH, DK, GR = "#cbc8be", "#1a1917", "#8f8d86"
    seat = lambda p: block(p, (0, 0.725, 0.40), (0.135, 0.045, 0.33), 0.043) - 0.012 * np.cos(
        (p[:, 2] - 0.40) * 9.5
    )
    rest.append(
        (
            surface(
                seat,
                (0, 0.62, 0),
                (0.2, 0.82, 0.8),
                0.012 if fine else 0.022,
                goal=420 if fine else 160,
            ),
            "#4a2f22",
        )
    )
    rest.append(
        (
            tube(
                [
                    (0, 0.672, 0.07),
                    (0.125, 0.675, 0.09),
                    (0.128, 0.678, 0.40),
                    (0.12, 0.675, 0.71),
                    (0, 0.672, 0.735),
                    (-0.12, 0.675, 0.71),
                    (-0.128, 0.678, 0.40),
                    (-0.125, 0.675, 0.09),
                ],
                0.008,
                k,
                True,
            ),
            CH,
        )
    )
    for z, w in ((F, 0.042), (B, 0.045)):
        t = [
            (0.105, -w * 0.8),
            (0.135, -w),
            (0.175, -w * 0.92),
            (0.195, -w * 0.5),
            (0.20, 0),
            (0.195, w * 0.5),
            (0.175, w * 0.92),
            (0.135, w),
            (0.105, w * 0.8),
        ]
        rest.append((lathe(t, (0, R, z), (1, 0, 0), 26 if fine else 14), DK))
        for s in (1, -1):
            rest.append(
                (
                    lathe(
                        [
                            (0.108, w * 0.75),
                            (0.10, w * 0.55),
                            (0.06, w * 0.7),
                            (0.05, w * 1.15),
                            (0, w * 1.15),
                        ],
                        (0, R, z),
                        (s, 0, 0),
                        g,
                    ),
                    "#c8c4b6",
                )
            )
    for s in (1, -1):
        rest.append(
            (
                tube(
                    [(s * 0.06, 0.985, -0.455), (s * 0.20, 1.0, -0.43), (s * 0.27, 1.0, -0.40)],
                    0.013,
                    k,
                ),
                CH,
            )
        )
        rest.append((tube([(s * 0.25, 1.0, -0.41), (s * 0.355, 0.997, -0.36)], 0.0185, k + 1), DK))
        rest.append(
            (
                tube(
                    [
                        (s * 0.21, 1.0, -0.452),
                        (s * 0.27, 0.995, -0.462),
                        (s * 0.335, 0.985, -0.425),
                    ],
                    0.006,
                    5 if fine else 4,
                ),
                CH,
            )
        )
        rest.append((tube([(s * 0.085, 0.292, 0.10), (s * 0.085, 0.292, -0.34)], 0.007, 4), GR))
        rest.append((tube([(s * 0.16, 0.292, 0.08), (s * 0.16, 0.292, -0.34)], 0.007, 4), GR))
        rest.append(
            (
                tube(
                    [(s * 0.27, 0.55, 0.27), (s * 0.288, 0.47, 0.5), (s * 0.262, 0.42, 0.75)],
                    0.006,
                    4,
                ),
                CH,
            )
        )
    y = np.linspace(0.27, 0.88, 14 if fine else 7)
    half = np.interp(y, [0.26, 0.40, 0.62, 0.82, 0.90], [0.20, 0.285, 0.275, 0.235, 0.17])
    mid = (
        -0.365
        - 0.115 * np.clip((y - 0.28) / 0.62, 0, 1)
        + 0.05 * np.clip((0.42 - y) / 0.16, 0, 1) ** 2
        + 0.55 * half**2
    )
    L = np.column_stack([half, y, mid])
    rest.append((tube(np.vstack([L, L[::-1] * [-1, 1, 1]]), 0.0095, k), CH))
    d = (0, -0.03, -1.0)
    rest.append((lathe([(0.064, -0.04), (0.067, 0), (0.060, 0.012)], (0, 0.972, -0.55), d, g), CH))
    rest.append(
        (lathe([(0, 0.028), (0.03, 0.024), (0.058, 0.008)], (0, 0.972, -0.55), d, g), "#f3ecd4")
    )
    rest.append(
        (
            surface(
                lambda p: ball(p, (0, 0.70, -0.462), (0.05, 0.085, 0.035)),
                (0, 0.6, -0.52),
                (0.08, 0.8, -0.41),
                0.012,
                goal=110 if fine else 40,
            ),
            "#ffffff",
        )
    )
    rest.append((crate((0, 0.70, -0.4985), (0.02, 0.045, 0.004)), GR))
    rest.append(
        (lathe([(0.032, -0.03), (0.034, 0), (0.027, 0.006)], (0, 0.545, 0.915), (0, 0.1, 1), g), CH)
    )
    rest.append(
        (
            lathe([(0, 0.02), (0.02, 0.016), (0.027, 0.004)], (0, 0.545, 0.915), (0, 0.1, 1), g),
            "#a32a1f",
        )
    )
    rest.append(
        (
            tube(
                [(-0.10, 0.20, 0.42), (-0.115, 0.165, 0.62), (-0.12, 0.17, 0.82)],
                [0.022, 0.034, 0.026],
                k + 1,
            ),
            GR,
        )
    )
    rest.append((tube([(0.11, 0.27, 0.12), (0.13, 0.14, 0.16), (0.18, 0.03, 0.20)], 0.010, 5), GR))
    if fine:
        rest.append(
            (tube([(0, 0.80, -0.52), (0.0, 0.80, -0.52 + 0.001), (0, 0.52, -0.585)], 0.006, 4), CH)
        )
        [
            rest.append((crate((s * 0.279, 0.455, 0.50 + i * 0.045), (0.003, 0.035, 0.006)), DK))
            for s in (1, -1)
            for i in range(-3, 4)
        ]
    return dict(paint=paint, rest=rest)


if __name__ == "__main__":
    a, b = make(0), make(1)
    pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, "tools/scooter.py")
