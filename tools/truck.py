"""Sculpts the three-wheeled pickup of the early 1960s: a narrow cab over a single front wheel, handlebars, an open bed. python tools/truck.py models/truck.bin"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *

R, BASE, NOSE, REAR, TAIL = (
    0.225,
    1.95,
    -0.46,
    0.90,
    2.42,
)  # wheel, wheelbase, the front of the cab, its back wall, the tailgate


def sides(y, z):  # half the width of the cab: narrow in front, leaning in above the waist
    w = (
        0.605
        - 0.150 * np.clip((0.42 - z) / 0.86, 0, 1.1) ** 1.7
        - 0.105 * np.clip((y - 0.96) / 0.6, 0, 1.2) ** 1.25
    )
    return w - 0.10 * np.clip((0.60 - y) / 0.26, 0, 1.2) ** 2 * np.clip((0.35 - z) / 0.5, 0, 1)


def front(x, y):
    return (
        NOSE
        + 0.26 * np.abs(x / 0.5) ** 2.5
        + 0.30 * np.clip(y - 0.99, 0, 1) ** 1.05
        + 0.10 * np.clip((0.62 - y) / 0.28, 0, 1.2) ** 2
        + 0.02 * np.clip((y - 0.66) / 0.34, 0, 1) ** 2
    )


def hull(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    d = both(
        x - sides(y, z),
        y
        - (
            1.555
            - 0.05 * (x / 0.5) ** 2
            - 0.045 * np.clip((0.3 - z) / 0.5, 0, 1.2) ** 2
            - 0.012 * np.clip((z - 0.5) / 0.4, 0, 1) ** 2
        ),
        0.13,
    )
    d = both(d, (front(x, y) - z) * 0.93, 0.10)
    d = both(d, z - REAR, 0.09)
    return both(d, 0.345 + 0.10 * np.clip((0.16 - z) / 0.42, 0, 1) - y, 0.06)


SIDE = [(-0.10, 1.035), (0.60, 1.035), (0.60, 1.375), (0.56, 1.41), (0.075, 1.41), (0.045, 1.395)]


def window(x, y, half, low, high, lean, r):
    q = np.column_stack(
        [
            np.abs(x) - (half - lean * (y - low)) + r,
            np.abs(y - (low + high) / 2) - (high - low) / 2 + r,
        ]
    )
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


WIND, BACK = (0.425, 1.045, 1.42, 0.12, 0.07), (0.34, 1.09, 1.36, 0.06, 0.05)


def openings(p, grow=0):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    s = np.maximum(outline(p[:, [2, 1]], SIDE) - 0.01 - grow, 0.40 - x)
    return np.minimum(
        s,
        np.minimum(
            np.maximum(window(p[:, 0], y, *WIND) - grow, z - 0.02),
            np.maximum(window(p[:, 0], y, *BACK) - grow, 0.7 - z),
        ),
    )


def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]])
    d = hull(p)
    d = carve(
        d, drum(q, (0, R + 0.02, 0), 0.315, 0.125, 0, 0.02), 0.012
    )  # room for the wheel, and a hump over it inside
    room = np.maximum(
        np.maximum(
            hull(p) + 0.026, 0.385 + 0.10 * np.clip((0.16 - p[:, 2]) / 0.42, 0, 1) - p[:, 1]
        ),
        -drum(q, (0, R + 0.02, 0), 0.345, 0.155, 0, 0.02),
    )
    return carve(carve(d, room, 0.006), openings(p), 0.007)


def onto(f, pts):
    P = np.array(pts, float)
    for _ in range(12):
        g = gradient(f, P)
        P = P - (f(P) / ((g**2).sum(1) + 1e-9))[:, None] * g * 0.8
    return P


def line(pts, n=24):
    pts = np.array(pts, float)
    s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]
    t = np.linspace(0, s[-1], n)
    return np.column_stack([np.interp(t, s, pts[:, i]) for i in range(3)])


def along(pts, n=26, out=0.0):
    P = onto(hull, line(pts, n))
    g = gradient(hull, P)
    return P + g / np.linalg.norm(g, axis=1, keepdims=True) * out


def beside(
    side, y, z
):  # the point of the cab's side at this height and place, straight out from the middle
    X = np.linspace(0.2, 0.7, 400)
    D = np.stack([hull(np.column_stack([np.full(len(y), x), y, z])) for x in X])
    k = np.maximum((D > 0).argmax(0), 1)
    c = np.arange(len(y))
    a, b = D[k - 1, c], D[k, c]
    return np.column_stack([side * (X[k - 1] + (X[k] - X[k - 1]) * a / (a - b)), y, z])


# the bed: floor, sides and tailgate, for the boxes in js/driving/cargo.js
FLOOR, SIDES, HALF, HEAD = 0.545, 0.85, 0.615, 0.985

CHROME, DARK, STEEL, RUBBER, IVORY, WOOD, IRON = (
    "#d9d7cf",
    "#12110f",
    "#b9b8b2",
    "#171614",
    "#d9d1bb",
    "#7d6348",
    "#2b2825",
)


def make(level):
    fine = level == 0
    few = lambda a, b: a if fine else b
    sg = few(26, 12)
    W = "#ffffff"
    box = lambda lot, c, h, col: lot.append((crate(c, h), col))
    paint = [
        (
            surface(
                body,
                (0, 0.28, -0.54),
                (0.70, 1.64, 0.98),
                few(0.0095, 0.018),
                goal=few(8000, 2000),
                skin=hull,
            ),
            W,
        )
    ]
    guard = lambda p: np.maximum(
        np.abs(drum(p, (0, R + 0.015, 0), 0.272, 0.082, 0, 0.05)) - 0.006,
        0.275 + 0.35 * np.clip(p[:, 2], -0.3, 0.3) - p[:, 1],
    )
    paint.append(
        (
            surface(
                guard, (0, 0.15, -0.32), (0.12, 0.54, 0.28), few(0.0075, 0.014), goal=few(1500, 500)
            ),
            W,
        )
    )  # the mudguard turns with nothing: it hangs from the cab
    chrome, trim, head, tail, seats = [], [], [], [], []
    seam = lambda pts, n=22, r=0.003: trim.append((tube(along(pts, few(n, 8)), r, 5), DARK))
    for s in (1, -1):
        paint.append(
            (
                tube(
                    along(
                        [
                            (0, 0.985, NOSE),
                            (s * 0.22, 0.985, NOSE),
                            (s * 0.42, 0.985, -0.25),
                            (s * 0.52, 0.985, 0),
                            (s * 0.60, 0.985, 0.5),
                            (s * 0.60, 0.985, 0.86),
                        ],
                        few(50, 18),
                        -0.002,
                    ),
                    0.008,
                    few(8, 5),
                ),
                W,
            )
        )  # crease under the windows
    # ---- the bed: pressed steel with ribs, a rail on top, a wooden floor on a frame
    long = (TAIL - HEAD) / 2
    mid = (TAIL + HEAD) / 2
    high = (SIDES - FLOOR) / 2
    yc = (SIDES + FLOOR) / 2
    for s in (1, -1):
        box(paint, (s * HALF, yc - 0.02, mid), (0.009, high + 0.02, long), W)
        paint.append(
            (tube([(s * HALF, SIDES, HEAD), (s * HALF, SIDES, TAIL)], 0.014, few(8, 5)), W)
        )
        for k in range(6):
            z = HEAD + 0.09 + k * (2 * long - 0.18) / 5
            box(paint, (s * (HALF + 0.013), yc - 0.01, z), (0.009, high - 0.01, 0.017), W)
        for z in (HEAD + 0.02, TAIL - 0.02):
            box(paint, (s * (HALF + 0.004), yc - 0.02, z), (0.015, high + 0.03, 0.015), W)
        # mudguards of steel over the back wheels, a flap of rubber behind each
        t = np.linspace(0.12, np.pi - 0.12, few(18, 8))
        P = np.column_stack(
            [np.full(len(t), s * 0.53), R + 0.03 + np.sin(t) * 0.268, BASE + np.cos(t) * 0.30]
        )
        trim.append((tube(P, 0.075, few(10, 6), flat=0.09), IRON))
        box(trim, (s * 0.53, 0.27, BASE + 0.315), (0.075, 0.085, 0.004), RUBBER)
        box(
            trim, (s * 0.30, 0.40, 1.66), (0.022, 0.030, 0.80), IRON
        )  # and the two long beams of the frame
        c = (s * 0.50, 0.468, TAIL + 0.012)
        d = (0, 0, 1.0)
        trim.append((lathe([(0.044, -0.03), (0.046, 0), (0.040, 0.008)], c, d, few(18, 10)), STEEL))
        tail.append((lathe([(0, 0.026), (0.022, 0.023), (0.038, 0.006)], c, d, few(18, 10)), W))
        c = (s * 0.39, 0.468, TAIL + 0.012)
        trim.append((lathe([(0.032, -0.03), (0.034, 0), (0.029, 0.007)], c, d, few(14, 8)), STEEL))
        trim.append(
            (lathe([(0, 0.021), (0.016, 0.018), (0.028, 0.005)], c, d, few(14, 8)), "#d98a3a")
        )
        for y in (0.62, 0.78):
            trim.append(
                (
                    tube(
                        [
                            (s * (HALF + 0.02), y, TAIL - 0.05),
                            (s * (HALF + 0.02), y, TAIL + 0.02),
                            (s * (HALF - 0.05), y, TAIL + 0.024),
                        ],
                        0.007,
                        few(6, 4),
                    ),
                    STEEL,
                )
            )  # latches of the tailgate
    box(paint, (0, yc - 0.02, HEAD), (HALF, high + 0.02, 0.009), W)
    paint.append((tube([(-HALF, SIDES, HEAD), (HALF, SIDES, HEAD)], 0.014, few(8, 5)), W))
    box(paint, (0, yc - 0.005, TAIL), (HALF - 0.02, high - 0.005, 0.010), W)
    paint.append(
        (tube([(-HALF + 0.02, SIDES, TAIL), (HALF - 0.02, SIDES, TAIL)], 0.014, few(8, 5)), W)
    )
    for y in (0.63, 0.75):
        paint.append(
            (
                tube(
                    [(-HALF + 0.09, y, TAIL + 0.009), (HALF - 0.09, y, TAIL + 0.009)],
                    0.010,
                    few(6, 4),
                ),
                W,
            )
        )
    for k in range(9):
        x = -HALF + 0.068 * (2 * k + 1)
        box(
            seats,
            (x, FLOOR - 0.012, mid),
            (0.0655, 0.012, long - 0.004),
            [WOOD, "#86694c", "#75593f"][k * 5 % 3],
        )
    for z in (1.10, 1.50, 2.30):
        box(trim, (0, 0.485, z), (HALF - 0.03, 0.022, 0.022), IRON)
    box(
        trim, (0, 0.468, TAIL - 0.004), (0.585, 0.030, 0.012), IRON
    )  # the bar that carries the lamps and the plate
    # ---- below: engine under the bed, half shafts, silencer, fuel tank
    trim.append(
        (
            lathe(
                [(0, -0.17), (0.13, -0.17), (0.145, -0.1), (0.145, 0.1), (0.12, 0.17), (0, 0.17)],
                (-0.05, 0.30, BASE - 0.10),
                (1, 0, 0),
                few(18, 10),
            ),
            "#4d4a45",
        )
    )
    for k in range(few(6, 3)):
        box(
            trim, (0.10, 0.35, BASE - 0.32 + k * few(0.022, 0.044)), (0.075, 0.07, 0.005), "#6a6660"
        )
    trim.append((tube([(-0.50, R, BASE), (0.50, R, BASE)], 0.024, few(8, 5)), IRON))
    trim.append(
        (
            tube(
                [(0.10, 0.28, BASE - 0.26), (0.24, 0.25, BASE - 0.05), (0.24, 0.25, BASE + 0.22)],
                [0.02, 0.02, 0.045],
                few(10, 6),
            ),
            "#4a4038",
        )
    )
    trim.append(
        (tube([(0.24, 0.25, BASE + 0.2), (0.24, 0.24, TAIL - 0.02)], 0.016, few(8, 5)), "#4a4038")
    )
    trim.append(
        (
            lathe(
                [(0, -0.17), (0.10, -0.17), (0.11, -0.15), (0.11, 0.15), (0.10, 0.17), (0, 0.17)],
                (-0.28, 0.36, 1.28),
                (0, 0, 1),
                few(16, 8),
            ),
            IRON,
        )
    )
    box(trim, (0, 0.40, 0.955), (0.36, 0.045, 0.05), IRON)
    for z in (-0.10, 0.0):
        trim.append(
            (tube([(-0.105, 0.22, z * 0.3), (-0.112, 0.40, -0.04 + z)], 0.016, few(6, 4)), IRON)
        )  # the arm that holds the front wheel
    # ---- the face: one big lamp in the middle, two small orange ones, a whisker of chrome, a badge
    c = np.array((0, 0.775, front(0, 0.775) + 0.012))
    d = np.array((0, 0.02, -1.0))
    chrome.append(
        (
            lathe(
                [(0.112, -0.05), (0.118, 0), (0.112, 0.022), (0.095, 0.030), (0.090, 0.018)],
                c,
                d,
                sg,
            ),
            CHROME,
        )
    )
    head.append((lathe([(0, 0.042), (0.038, 0.040), (0.068, 0.032), (0.093, 0.014)], c, d, sg), W))
    for s in (1, -1):
        c = np.array((s * 0.345, 0.745, front(0.345, 0.745) + 0.004))
        d = np.array((s * 0.55, 0, -1.0))
        chrome.append(
            (lathe([(0.034, -0.008), (0.035, 0.010), (0.027, 0.013)], c, d, few(14, 8)), CHROME)
        )
        trim.append(
            (lathe([(0, 0.026), (0.016, 0.023), (0.028, 0.011)], c, d, few(14, 8)), "#d98a3a")
        )
        chrome.append(
            (
                tube(
                    along(
                        [(s * 0.10, 0.925, NOSE), (s * 0.25, 0.925, NOSE), (s * 0.36, 0.925, -0.3)],
                        few(12, 5),
                        0.003,
                    ),
                    0.007,
                    few(6, 4),
                ),
                CHROME,
            )
        )
        x = s * 0.66
        seam(
            [
                (x, 1.44, 0.665),
                (x, 1.0, 0.672),
                (x, 0.46, 0.672),
                (x, 0.405, 0.60),
                (x, 0.405, 0.02),
                (x, 0.46, -0.10),
                (x, 0.80, -0.165),
                (x, 1.0, -0.165),
            ],
            46,
        )  # the door: hinged at the back
        P = along([(x, 0.925, -0.095), (x, 0.925, 0.005)], 2)
        o = np.array([s * 0.03, 0, 0])
        chrome.append((tube([P[0], P[0] + o, P[1] + o, P[1] + o * 0.4], 0.008, few(6, 4)), CHROME))
        for v in (0.54, 0.90):
            c = along([(x, v, 0.682), (x, v + 0.001, 0.682)], 2)[0]
            trim.append((tube([c + [0, -0.03, 0], c + [0, 0.03, 0]], 0.010, few(6, 4)), STEEL))
        q = np.array(SIDE + SIDE[:1])
        P = line(np.column_stack([q[:, 1], q[:, 1], q[:, 0]]), few(56, 20))[:-1]
        P = beside(s, P[:, 1], P[:, 2]) - [s * 0.004, 0, 0]
        trim.append((tube(P, 0.0125, few(5, 4), True), DARK))
        trim.append(
            (
                tube(
                    along([(s * 0.62, 1.035, 0.27), (s * 0.60, 1.41, 0.27)], few(8, 3), -0.004),
                    0.0075,
                    few(5, 4),
                ),
                STEEL,
            )
        )  # sliding panes
        seam([(s * 0.52, 1.462, 0.0), (s * 0.52, 1.462, 0.86)], 24, 0.0055)  # rain gutter
    c = along([(0, 0.925, NOSE), (0, 0.926, NOSE)], 2)[0]
    chrome.append(
        (
            lathe(
                [(0, 0.012), (0.026, 0.010), (0.034, 0), (0.036, -0.008)],
                c,
                (0, 0, -1),
                few(20, 10),
            ),
            CHROME,
        )
    )
    trim.append((lathe([(0, 0.0145), (0.022, 0.0125)], c, (0, 0, -1), few(16, 8)), "#7d2f28"))
    for (w, lo, hi, lean, r), z0, z1 in (
        (WIND, -0.60, 0.20),
        (BACK, 1.0, 0.7),
    ):  # rubber round the glass
        n, P = few(7, 3), []
        for cx, cy, a in ((1, 1, 0), (-1, 1, 0.5 * np.pi), (-1, -1, np.pi), (1, -1, 1.5 * np.pi)):
            for t in np.linspace(a, a + 0.5 * np.pi, n):
                y = (lo + hi) / 2 + cy * ((hi - lo) / 2 - r) + r * np.sin(t)
                P.append([cx * (w - lean * (y - lo) - r) + r * np.cos(t), y])
        P = np.array(P)
        P = np.concatenate(
            [
                np.linspace(P[k], P[(k + 1) % len(P)], 9 if (k + 1) % n == 0 else 2)[:-1]
                for k in range(len(P))
            ]
        )
        Z = np.linspace(z0, z1, 300)
        D = np.stack([hull(np.column_stack([P, np.full(len(P), q)])) for q in Z])
        k = np.maximum((D < 0).argmax(0), 1)
        c = np.arange(len(P))
        a, b = D[k - 1, c], D[k, c]
        q = Z[k - 1] + (Z[k] - Z[k - 1]) * a / (a - b + 1e-9)
        q = sum(np.roll(q, j) for j in (-1, 0, 1)) / 3
        P = np.column_stack([P, q])
        trim.append((tube(P, 0.011, few(6, 4), True), RUBBER))
    glass = [
        (
            surface(
                lambda p: hull(p) + 0.009,
                (0, 0.98, -0.5),
                (0.62, 1.48, 0.95),
                few(0.018, 0.03),
                goal=few(700, 260),
                keep=lambda m: openings(m, 0.012) < 0,
            ),
            W,
        )
    ]
    P = along([(-0.44, 1.0, -0.16), (-0.44, 1.001, -0.16)], 2)[0]
    m = np.array((-0.66, 1.16, -0.08))
    trim.append((tube([P, P + [-0.08, 0.06, 0.01], m], 0.0065, few(6, 4)), STEEL))
    trim.append(
        (
            lathe(
                [(0, 0.010), (0.040, 0.010), (0.050, 0), (0.036, -0.02), (0, -0.026)],
                m,
                (0, 0.05, 1.0),
                few(20, 10),
            ),
            STEEL,
        )
    )  # mirror
    # ---- inside: a bench over the whole width, a board behind it, a rubber mat
    (
        trim.append(
            (
                surface(
                    lambda p: block(p, (0, 0.50, 0.60), (0.44, 0.075, 0.20), 0.04),
                    (0, 0.40, 0.36),
                    (0.50, 0.60, 0.84),
                    0.03,
                    goal=few(400, 200),
                ),
                IRON,
            )
        )
        if False
        else box(trim, (0, 0.445, 0.62), (0.43, 0.055, 0.19), IRON)
    )
    seats.append(
        (
            surface(
                lambda p: block(p, (0, 0.555, 0.60), (0.45, 0.055, 0.225), 0.045)
                + 0.004 * np.cos(p[:, 0] * 48) * (p[:, 1] > 0.57),
                (0, 0.48, 0.34),
                (0.48, 0.64, 0.86),
                few(0.012, 0.03),
                goal=few(1500, 300),
            ),
            "#7a4b34",
        )
    )
    seats.append(
        (
            surface(
                lambda p: block(
                    p
                    - np.column_stack(
                        [np.zeros(len(p)), np.zeros(len(p)), (p[:, 1] - 0.62) * 0.16]
                    ),
                    (0, 0.84, 0.79),
                    (0.43, 0.17, 0.035),
                    0.03,
                )
                + 0.004 * np.cos(p[:, 0] * 48) * (p[:, 2] < 0.8),
                (0, 0.62, 0.70),
                (0.46, 1.05, 0.90),
                few(0.012, 0.03),
                goal=few(1500, 300),
            ),
            "#7a4b34",
        )
    )
    box(seats, (0, 0.392, 0.36), (0.40, 0.004, 0.14), "#1c1a18")
    # ---- wheels: small and fat, with a painted rim and four nuts
    q = few(34, 16)
    t = [
        (0.118, 0.046),
        (0.135, 0.056),
        (0.175, 0.060),
        (0.205, 0.052),
        (0.219, 0.034),
        (0.225, 0.012),
        (0.225, -0.012),
        (0.219, -0.034),
        (0.205, -0.052),
        (0.175, -0.060),
        (0.122, -0.046),
    ]
    o = (0, 0, 0)
    a = (-1, 0, 0)
    wheel = [(lathe(t[::-1], o, a, q), RUBBER)]
    wheel.append(
        (
            lathe(
                [
                    (0.122, 0.048),
                    (0.114, 0.050),
                    (0.106, 0.024),
                    (0.070, 0.014),
                    (0.052, 0.030),
                    (0.045, 0.048),
                ],
                o,
                a,
                q,
            ),
            IVORY,
        )
    )
    wheel.append((lathe([(0.046, 0.046), (0.036, 0.058), (0, 0.062)], o, a, q), STEEL))
    wheel.append((lathe([(0.125, -0.044), (0.10, -0.02), (0, -0.02)], o, a, 14), DARK))
    if fine:
        for k in range(4):
            b = (k + 0.5) / 4 * 2 * np.pi
            wheel.append(
                (
                    lathe(
                        [(0.009, 0), (0.009, 0.010), (0, 0.012)],
                        (-0.016, np.cos(b) * 0.082, np.sin(b) * 0.082),
                        a,
                        6,
                    ),
                    STEEL,
                )
            )
    return dict(
        paint=paint,
        glass=glass,
        chrome=chrome,
        trim=trim,
        head=head,
        tail=tail,
        seats=seats,
        wheel=wheel,
    )


if __name__ == "__main__":
    a, b = make(0), make(1)
    pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, "tools/truck.py")
