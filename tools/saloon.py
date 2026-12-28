"""Sculpts the family saloon: a rounded four-door of the late 1950s. python tools/saloon.py models/saloon.bin"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *

R, BASE = 0.30, 2.42
top = curve(
    [
        (-0.80, 0.50),
        (-0.76, 0.66),
        (-0.68, 0.79),
        (-0.5, 0.875),
        (-0.15, 0.93),
        (0.3, 0.975),
        (0.6, 0.985),
        (2.3, 0.985),
        (2.65, 0.955),
        (2.95, 0.885),
        (3.15, 0.79),
        (3.26, 0.66),
        (3.32, 0.5),
    ]
)
wide = curve(
    [
        (-0.80, 0.47),
        (-0.70, 0.585),
        (-0.5, 0.66),
        (-0.1, 0.715),
        (0.5, 0.755),
        (1.2, 0.775),
        (2.0, 0.765),
        (2.6, 0.725),
        (3.0, 0.665),
        (3.2, 0.595),
        (3.32, 0.48),
    ]
)


def lower(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    w = (
        wide(z)
        - 0.055 * np.clip((y - 0.62) / 0.36, 0, 1.3) ** 2
        - 0.05 * np.clip((0.55 - y) / 0.3, 0, 1.2) ** 2
    )
    d = both(x - w, y - top(z) + 0.075 * np.clip(x / w, 0, 1.2) ** 2.4, 0.11)
    d = both(d, 0.235 - y, 0.05)
    nose = -0.765 + 0.10 * ((y - 0.56) / 0.3) ** 2 + 0.10 * (x / 0.55) ** 2.5
    tail = 3.28 - 0.10 * ((y - 0.58) / 0.34) ** 2 - 0.09 * (x / 0.55) ** 2.5
    d = both(d, nose - z, 0.09)
    d = both(d, z - tail, 0.10)
    pod = blend(
        rod(
            p * [1, 1, 1] if False else np.column_stack([x, y, z]),
            (0.505, 0.715, -0.60),
            (0.60, 0.80, 0.15),
            0.118,
            0.10,
        ),
        rod(np.column_stack([x, y, z]), (0.60, 0.80, 0.15), (0.655, 0.83, 1.0), 0.10, 0.035),
        0.05,
    )
    d = blend(d, pod, 0.10)
    fin = rod(np.column_stack([x, y, z]), (0.655, 0.82, 1.75), (0.545, 0.845, 3.02), 0.035, 0.085)
    d = blend(d, fin, 0.10)
    q = np.column_stack([x, y, z])
    hip = ball(q, (0.60, 0.52, BASE), (0.175, 0.42, 0.60))
    return blend(d, hip, 0.10)


def cabin(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    side = (
        x
        - (
            0.70
            - 0.36 * np.clip(y - 0.98, -0.2, 1)
            - 0.09 * np.clip((z - 1.9) / 0.6, 0, 1) ** 2
            - 0.05 * np.clip((0.95 - z) / 0.5, 0, 1) ** 2
        )
    ) * 0.94
    roof = y - (1.445 - 0.055 * ((z - 1.38) / 0.62) ** 2 - 0.045 * (x / 0.5) ** 2)
    a = np.array([0.40, 0.56])
    a /= np.linalg.norm(a)
    f = -(z - 0.40 - 0.10 * (x / 0.6) ** 2) * a[0] + (y - 0.965) * a[1]
    b = np.array([0.40, 0.50])
    b /= np.linalg.norm(b)
    r = (z - 2.50 + 0.12 * (x / 0.6) ** 2) * b[0] + (y - 0.965) * b[1]
    d = both(roof, f, 0.10)
    d = both(d, r, 0.16)
    d = both(d, side, 0.085)
    return both(d, 0.7 - y, 0.02)


FRONT = [(0.735, 1.03), (1.265, 1.03), (1.265, 1.345), (1.045, 1.33), (0.98, 1.295)]
BACK = [
    (1.345, 1.03),
    (2.065, 1.03),
    (2.03, 1.12),
    (1.93, 1.24),
    (1.80, 1.325),
    (1.70, 1.345),
    (1.345, 1.345),
]


def slot(q, pts, r):
    return outline(q, pts) + r - r * 2 if False else outline(q, pts)


def screen(x, y, half, low, high, lean, r=0.07):  # rounded window outline seen from the front
    q = np.column_stack(
        [
            np.abs(x) - (half - lean * (y - low)) + r,
            np.abs(y - (low + high) / 2) - (high - low) / 2 + r,
        ]
    )
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def openings(p, grow=0):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    s = np.minimum(outline(p[:, [2, 1]], FRONT), outline(p[:, [2, 1]], BACK)) - grow
    s = np.maximum(s, 0.40 - x)
    f = np.maximum(screen(p[:, 0], y, 0.585, 1.03, 1.335, 0.28) - grow, z - 1.12)
    b = np.maximum(screen(p[:, 0], y, 0.53, 1.045, 1.31, 0.32) - grow, 1.86 - z)
    return np.minimum(s, np.minimum(f, b))


def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]])
    d = blend(lower(p), cabin(p), 0.035)
    for z in (0, BASE):
        d = carve(d, drum(q, (0.80, R + 0.01, z), 0.352, 0.36, 0, 0.02), 0.012)
        d = blend(
            d,
            np.maximum(
                np.maximum(
                    ring(
                        q,
                        (wide(np.array([z]))[0] - 0.012 + (0.014 if z else -0.008), R + 0.01, z),
                        0.362,
                        0.016,
                    ),
                    0.24 - p[:, 1],
                ),
                -1,
            ),
            0.016,
        )
    inside = np.minimum(
        np.maximum(cabin(p) + 0.032, 1.0 - p[:, 1]),
        block(p, (0, 0.72, 1.45), (0.63, 0.32, 0.92), 0.06),
    )
    d = carve(d, inside, 0.006)
    d = carve(d, openings(p), 0.008)
    d = carve(
        d, block(p, (0, 0.625, -0.80), (0.33, 0.085, 0.10), 0.05), 0.02
    )  # the mouth for the grille
    return d


def outer(p):
    return blend(lower(p), cabin(p), 0.035)


def onto(f, pts, n=None):  # drops points onto a surface
    P = np.array(pts, float)
    for _ in range(12):
        g = gradient(f, P)
        P = P - (f(P) / ((g**2).sum(1) + 1e-9))[:, None] * g * 0.8
    return P


def line(pts, n=24):  # evenly spaced along a broken line
    pts = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    t = np.linspace(0, s[-1], n)
    return np.column_stack([np.interp(t, s, pts[:, i]) for i in range(3)])


def seam(pts, r=0.0032, n=26, f=outer, out=0.0):
    P = onto(f, line(pts, n))
    g = gradient(f, P)
    g /= np.linalg.norm(g, axis=1, keepdims=True)
    return tube(P + g * out, r, 5)


CHROME, DARK, STEEL, RUBBER = "#d9d7cf", "#12110f", "#b9b8b2", "#171614"


def make(level):
    fine = level == 0
    sg = 24 if fine else 12
    paint = [
        (
            surface(
                body,
                (0, 0.2, -0.86),
                (0.86, 1.5, 3.36),
                0.0115 if fine else 0.02,
                goal=9000 if fine else 2300,
            ),
            "#ffffff",
        )
    ]
    glass = [
        (
            surface(
                lambda p: cabin(p) + 0.012,
                (0, 0.98, 0.3),
                (0.8, 1.42, 2.6),
                0.02 if fine else 0.035,
                goal=700 if fine else 260,
                keep=lambda m: openings(m, 0.012) < 0,
            ),
            "#ffffff",
        )
    ]
    chrome, trim, head, tail = [], [], [], []
    # bumpers: a blade that wraps around, with two overriders
    for z0, y, s, w, wrap in ((-0.80, 0.43, 1, 0.70, 0.34), (3.33, 0.45, -1, 0.70, 0.34)):
        n = 25 if fine else 11
        X = np.linspace(-1, 1, n) * (w + 0.02)
        z = z0 + s * (
            0.10 * (np.abs(X) / w) ** 3
            + wrap * np.clip((np.abs(X) - w * 0.86) / (w * 0.16), 0, 1) ** 2
        )
        X = np.sign(X) * np.minimum(np.abs(X), w)
        path = np.column_stack([X, np.full(n, y), z])
        chrome.append((tube(path, 0.062 if fine else 0.06, 8 if fine else 5, flat=1.0), CHROME))
        m = chrome[-1][0]
        v, nn, i = m
        v[:, 2] = z0 + (v[:, 2] - z0) * 1.0
        for q in (-0.27, 0.27):
            chrome.append(
                (
                    tube(
                        [
                            (q, y - 0.085, z0 + s * 0.0),
                            (q, y - 0.03, z0 - s * 0.055),
                            (q, y + 0.05, z0 - s * 0.055),
                            (q, y + 0.115, z0 - s * 0.005),
                        ],
                        [0.018, 0.028, 0.028, 0.016],
                        8 if fine else 5,
                    ),
                    CHROME,
                )
            )
        trim.append((crate((0, y + 0.02, z0 + s * 0.12), (w * 0.8, 0.03, 0.06)), DARK))
    # grille: oval mouth with a frame, bars and a round badge
    a = np.linspace(0, 2 * np.pi, 33 if fine else 17)[:-1]
    oval = lambda s, z: np.column_stack(
        [
            np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.6 * 0.335 * s,
            0.625 + np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.75 * 0.09 * s,
            np.full(len(a), z) + 0.05 * (np.abs(np.cos(a)) ** 2),
        ]
    )
    chrome.append((tube(oval(1, -0.775), 0.013, 6 if fine else 4, True), CHROME))
    trim.append((lathe([(0, 0), (0.09, 0)], (0, 0.625, -0.725), (0, 0, -1), 16), DARK))
    v, n, i = trim[-1][0]
    v[:, 0] *= 3.6
    for k in range(-2, 3):
        chrome.append(
            (
                tube(
                    [
                        (-0.318 + abs(k) * 0.012, 0.625 + k * 0.031, -0.735),
                        (-0.16, 0.625 + k * 0.031, -0.772),
                        (0.16, 0.625 + k * 0.031, -0.772),
                        (0.318 - abs(k) * 0.012, 0.625 + k * 0.031, -0.735),
                    ],
                    0.0062,
                    5 if fine else 4,
                ),
                CHROME,
            )
        )
    if fine:
        chrome.append(
            (
                lathe(
                    [(0, 0.02), (0.03, 0.016), (0.042, 0.006), (0.045, 0)],
                    (0, 0.625, -0.782),
                    (0, 0, -1),
                    20,
                ),
                CHROME,
            )
        )
        chrome.append(
            (lathe([(0, 0.024), (0.027, 0.021)], (0, 0.625, -0.782), (0, 0, -1), 16), "#7d2f28")
        )
    for s in (1, -1):  # lamps
        c = np.array((s * 0.505, 0.715, -0.70))
        d = np.array((s * 0.05, -0.02, -1.0))
        chrome.append(
            (
                lathe(
                    [(0.112, -0.05), (0.116, 0.0), (0.108, 0.022), (0.092, 0.026), (0.088, 0.016)],
                    c,
                    d,
                    sg,
                ),
                CHROME,
            )
        )
        head.append(
            (
                lathe([(0, 0.036), (0.035, 0.034), (0.065, 0.027), (0.09, 0.012)], c, d, sg),
                "#ffffff",
            )
        )
        chrome.append(
            (
                lathe(
                    [(0.036, -0.03), (0.036, 0.012), (0.028, 0.014)],
                    (s * 0.535, 0.535, -0.725),
                    d,
                    14 if fine else 8,
                ),
                CHROME,
            )
        )
        trim.append(
            (
                lathe(
                    [(0, 0.026), (0.018, 0.023), (0.029, 0.012)],
                    (s * 0.535, 0.535, -0.725),
                    d,
                    14 if fine else 8,
                ),
                "#d98a3a",
            )
        )
        e = np.array((s * 0.10, 0.05, 1.0))
        c = np.array((s * 0.548, 0.80, 3.105))
        chrome.append(
            (lathe([(0.06, -0.05), (0.063, 0.0), (0.052, 0.01)], c, e, 18 if fine else 10), CHROME)
        )
        tail.append(
            (
                lathe([(0, 0.036), (0.028, 0.032), (0.052, 0.008)], c, e, 18 if fine else 10),
                "#ffffff",
            )
        )
        c = np.array((s * 0.56, 0.675, 3.165))
        chrome.append(
            (lathe([(0.042, -0.05), (0.044, 0), (0.035, 0.008)], c, e, 14 if fine else 8), CHROME)
        )
        trim.append(
            (lathe([(0, 0.026), (0.02, 0.022), (0.035, 0.006)], c, e, 14 if fine else 8), "#d98a3a")
        )
        # chrome line along the side, door handles, sill strip, mirror
        P = onto(
            outer,
            line(
                [
                    (s * 0.8, 0.745, 0.42),
                    (s * 0.8, 0.735, 1.2),
                    (s * 0.8, 0.74, 2.2),
                    (s * 0.7, 0.745, 2.98),
                ],
                22 if fine else 9,
            ),
        )
        chrome.append((tube(P, 0.0085, 5 if fine else 4), CHROME))
        for z in (1.17, 1.92):
            P = onto(outer, [(s * 0.8, 0.855, z - 0.055), (s * 0.8, 0.855, z + 0.055)])
            o = np.array([s * 0.03, 0, 0])
            chrome.append(
                (tube([P[0], P[0] + o, P[1] + o, P[1] + o * 0.4], 0.0085, 6 if fine else 4), CHROME)
            )
        # chrome frames of the side windows
        for w in (FRONT, BACK):
            q = np.array(w)
            q = np.vstack([q, q[:1]])
            P = onto(
                outer,
                line(
                    np.column_stack([np.full(len(q), s * 0.62), q[:, 1], q[:, 0]]),
                    34 if fine else 15,
                )[:-1],
            )
            chrome.append((tube(P, 0.0085, 5 if fine else 4, True), CHROME))
        if fine:
            P = onto(outer, [(s * 0.7, 1.03, 0.925), (s * 0.6, 1.32, 0.985)])
            chrome.append((tube(P, 0.007, 5), CHROME))
            P = onto(outer, [(s * 0.7, 1.03, 1.86), (s * 0.6, 1.28, 1.86)])
            chrome.append((tube(P, 0.006, 5), CHROME))
        for path in (
            [(s * 0.8, 0.28, 0.56), (s * 0.8, 0.6, 0.55), (s * 0.76, 1.0, 0.555)],
            [(s * 0.8, 0.28, 1.305), (s * 0.8, 0.7, 1.305), (s * 0.66, 1.03, 1.305)],
            [(s * 0.8, 0.70, 2.12), (s * 0.8, 0.85, 2.17), (s * 0.7, 1.0, 2.13)],
            [(s * 0.8, 0.285, 0.56), (s * 0.8, 0.285, 1.9)],
            [
                (s * 0.8, 0.285, 1.9),
                (s * 0.8, 0.42, 1.985),
                (s * 0.8, 0.60, 2.07),
                (s * 0.8, 0.70, 2.12),
            ],
        ):
            trim.append((seam(path, n=22 if fine else 8), DARK))
        trim.append(
            (
                seam(
                    [(s * 0.40, 0.8, -0.60), (s * 0.46, 0.9, -0.2), (s * 0.51, 1.0, 0.33)],
                    n=24 if fine else 8,
                ),
                DARK,
            )
        )
        trim.append(
            (
                seam(
                    [
                        (s * 0.47, 1.0, 2.62),
                        (s * 0.45, 0.9, 2.95),
                        (s * 0.40, 0.7, 3.24),
                        (s * 0.36, 0.56, 3.27),
                    ],
                    n=24 if fine else 8,
                ),
                DARK,
            )
        )
        # wheel wells
    for w, z, half, lo, hi in (
        (0.585, 0, 0.8, 1.03, 1.335),
        (0.53, 1, 0.8, 1.045, 1.31),
    ):  # rubber and chrome around the front and rear glass
        n, r, lean = 7 if fine else 3, 0.07, 0.28 if z == 0 else 0.32
        P = []
        for cx, cy, a in (
            (1, 1, 0),
            (-1, 1, 0.5 * np.pi),
            (-1, -1, np.pi),
            (1, -1, 1.5 * np.pi),
        ):  # the same rounded outline that "screen" cut out
            for t in np.linspace(a, a + 0.5 * np.pi, n):
                y = (lo + hi) / 2 + cy * ((hi - lo) / 2 - r) + r * np.sin(t)
                P.append([cx * (w - lean * (y - lo) - r) + r * np.cos(t), y])
        P = np.array(P)
        P = np.concatenate(
            [
                np.linspace(P[k], P[(k + 1) % len(P)], 7 if (k + 1) % n == 0 else 2)[:-1]
                for k in range(len(P))
            ]
        )  # the long sides follow the bend of the body
        Z = np.linspace(0.1, 1.12, 300) if z == 0 else np.linspace(2.75, 1.86, 300)
        D = np.stack([outer(np.column_stack([P, np.full(len(P), q)])) for q in Z])
        P = np.column_stack([P, Z[(D < 0).argmax(0)]])
        chrome.append((tube(P, 0.010, 5 if fine else 4, True), CHROME))
        g = P * 1.0
        trim.append((tube(g * [0.985, 1, 1] + [0, 0, 0], 0.013, 5 if fine else 4, True), DARK))
    trim.append(
        (seam([(-0.51, 1.0, 0.33), (0, 1.0, 0.30), (0.51, 1.0, 0.33)], n=16 if fine else 6), DARK)
    )
    trim.append(
        (
            seam([(-0.40, 0.8, -0.60), (0, 0.84, -0.66), (0.40, 0.8, -0.60)], n=16 if fine else 6),
            DARK,
        )
    )
    trim.append(
        (seam([(-0.47, 1.0, 2.62), (0, 1.0, 2.60), (0.47, 1.0, 2.62)], n=16 if fine else 6), DARK)
    )
    trim.append(
        (seam([(-0.36, 0.56, 3.27), (0, 0.55, 3.3), (0.36, 0.56, 3.27)], n=16 if fine else 6), DARK)
    )
    P = onto(outer, line([(0, 0.86, -0.62), (0, 0.95, 0), (0, 1.0, 0.26)], 16 if fine else 6))
    chrome.append(
        (tube(P, [0.011] * (len(P) - 1) + [0.005], 5 if fine else 4), CHROME)
    )  # strip on the bonnet
    v = onto(outer, [(0, 0.80, 3.2)])[0]
    chrome.append(
        (
            tube(
                [
                    v + [-0.09, 0, 0.01],
                    v + [-0.05, 0.004, 0.03],
                    v + [0.05, 0.004, 0.03],
                    v + [0.09, 0, 0.01],
                ],
                0.011,
                6 if fine else 4,
            ),
            CHROME,
        )
    )
    trim.append((crate((0, 0.63, 3.312), (0.165, 0.055, 0.007)), "#141414"))
    trim.append((crate((0, 0.40, -0.872), (0.15, 0.04, 0.006)), "#141414"))
    # wheel, hub facing -x: tyre, painted rim, slots and a chrome cap
    q = 36 if fine else 18
    t = [
        (0.185, 0.062),
        (0.20, 0.070),
        (0.245, 0.073),
        (0.278, 0.064),
        (0.294, 0.042),
        (0.30, 0.015),
        (0.30, -0.015),
        (0.294, -0.042),
        (0.278, -0.064),
        (0.245, -0.073),
        (0.19, -0.062),
    ]
    wheel = [(lathe(t[::-1], (0, 0, 0), (-1, 0, 0), q), RUBBER)]
    wheel.append(
        (
            lathe(
                [
                    (0.188, 0.064),
                    (0.180, 0.066),
                    (0.172, 0.040),
                    (0.150, 0.030),
                    (0.118, 0.046),
                    (0.098, 0.052),
                ],
                (0, 0, 0),
                (-1, 0, 0),
                q,
            ),
            "#d6d0bd",
        )
    )
    wheel.append(
        (
            lathe(
                [
                    (0.103, 0.048),
                    (0.100, 0.064),
                    (0.082, 0.078),
                    (0.05, 0.088),
                    (0.02, 0.092),
                    (0, 0.092),
                ],
                (0, 0, 0),
                (-1, 0, 0),
                q,
            ),
            CHROME,
        )
    )
    wheel.append((lathe([(0.19, -0.05), (0, -0.05)], (0, 0, 0), (-1, 0, 0), 12), DARK))
    if fine:
        for k in range(10):
            b = k / 10 * 2 * np.pi
            wheel.append(
                (
                    lathe(
                        [(0, 0.002), (0.013, 0.002)],
                        (-0.0365, np.cos(b) * 0.152, np.sin(b) * 0.152),
                        (-1, 0, 0),
                        8,
                    ),
                    DARK,
                )
            )
    return dict(
        paint=paint, glass=glass, chrome=chrome, trim=trim, head=head, tail=tail, wheel=wheel
    )


if __name__ == "__main__":
    a, b = make(0), make(1)
    pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, "tools/saloon.py")
