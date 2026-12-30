"""Builds the back of the cabins, which you see from the driver's seat in reverse. The Fiat gets a rear bench, side panels,
a shelf, a lined roof and window frames; the pickup a panel round its rear window.
python tools/cabins.py   (adds the part "cabin" to the models, or renews it; run it again after tools/cars.mjs or tools/truck.py)

The lining of the Fiat is a skin just inside the bodywork. It is worked out in directions seen from a point in the
middle of the cabin: how far the metal is in each direction, with holes where the windows are.
Units are metres, y up, the car faces -z with its front axle at z = 0. Places below are written with "z" behind that axle.
"""

import base64, json, struct
import numpy as np
from scipy.interpolate import RegularGridInterpolator
from scipy.ndimage import gaussian_filter, minimum_filter
from scipy.spatial import ConvexHull, Delaunay
import truck
from sculpt import tube

AXLE = 1.0672  # z of the centre of gravity, which is 0 in the places of the game
SEE = np.array([0, 0.8, AXLE + 0.12])  # from here the lining is worked out
PILLAR = AXLE + 0.172  # the lining begins at the back edge of the doors
FLOOR = 0.47
BELT = 0.815  # height of the seam between vinyl and cloth
CLEAR = 0.012  # between metal and lining
SEAL = 0.0075  # thickness of the rubber round the windows
WHEEL = {"z": AXLE + 0.7728, "radius": 0.33, "inner": 0.475}

CLOTH = "#85786a"
VINYL = "#80503a"
LEATHER = "#8c573e"  # the front seats look like this in the sun
PIPING = "#c2ab8a"
RUBBER = "#191817"
BOARD = "#574a3d"
CARPET = "#40372f"
HARDBOARD = "#8a7a66"


def read(path):
    data = base64.b64decode(json.load(open(path))["base64"])
    size = struct.unpack("<I", data[:4])[0]
    return json.loads(data[4 : 4 + size]), data[4 + size :]


def shape(header, body, part):  # the triangles of the detailed one, (n, 3, 3)
    e = header["parts"][part][0]
    P = np.frombuffer(body, "<i2", e["vertices"] * 3, e["p"]).reshape(-1, 3) / 8000
    I = np.frombuffer(body, "<u4" if e["vertices"] > 65535 else "<u2", e["indices"], e["i"])
    return P[I.astype(int)].reshape(-1, 3, 3)


# ---- directions: a flat map of everything behind SEE, straight back is (0, 0) and the length is the angle


def to_map(P):
    d = P - SEE
    d = d / np.linalg.norm(d, axis=-1, keepdims=True)
    flat = np.hypot(d[..., 0], d[..., 1])
    return d[..., :2] / np.maximum(flat, 1e-9)[..., None] * np.arctan2(flat, d[..., 2])[..., None]


def from_map(q):
    angle = np.linalg.norm(q, axis=-1)
    k = np.sinc(angle / np.pi)
    return np.stack([q[..., 0] * k, q[..., 1] * k, np.cos(angle)], -1)


def distance(D, T):  # along each direction to the nearest triangle
    a, u, v = T[:, 0] - SEE, T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]
    near = np.full(len(D), np.inf)
    s = -a
    q = np.cross(s, u)
    along = np.einsum("ij,ij->i", v, q)
    for i, d in enumerate(D):
        h = np.cross(d, v)
        det = np.einsum("ij,ij->i", u, h)
        det = np.where(np.abs(det) < 1e-12, 1e-12, det)
        x = np.einsum("ij,ij->i", s, h) / det
        y = q @ d / det
        t = along / det
        hit = (x > -1e-4) & (y > -1e-4) & (x + y < 1.0001) & (t > 0.05)
        if hit.any():
            near[i] = t[hit].min()
    return near


def skin(T):  # smooth distance from SEE to the lining, as a function of places on the map
    axis = np.linspace(-1.9, 1.9, 153)
    q = np.stack(np.meshgrid(axis, axis, indexing="ij"), -1).reshape(-1, 2)
    D = from_map(q)
    r = distance(D, T)
    # the floor, and the boxes of the wheels
    with np.errstate(divide="ignore", invalid="ignore"):
        r = np.minimum(r, np.where(D[:, 1] < 0, (FLOOR - 0.02 - SEE[1]) / D[:, 1], np.inf))
        for t in np.linspace(0.3, 1.2, 181):
            p = SEE + D * t
            inside = (np.abs(p[:, 0]) > WHEEL["inner"]) & (
                np.hypot(p[:, 1] - 0.28, p[:, 2] - WHEEL["z"]) < WHEEL["radius"]
            )
            r = np.where(inside, np.minimum(r, t), r)
    r = np.where(np.isfinite(r), r, 1.4).reshape(153, 153)
    r = gaussian_filter(minimum_filter(r, 3), 1.1)
    f = RegularGridInterpolator((axis, axis), r - CLEAR, bounds_error=False, fill_value=None)
    return lambda q: SEE + from_map(q) * f(q)[:, None]


def spaced(loop, step):  # evenly along a closed line
    loop = np.vstack([loop, loop[:1]])
    at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(loop, axis=0), axis=1))]
    s = np.arange(max(8, round(at[-1] / step))) * at[-1] / max(8, round(at[-1] / step))
    return np.stack([np.interp(s, at, loop[:, i]) for i in range(2)], 1)


def windows(glass):
    middle = glass.mean(1)
    left = (middle[:, 0] < -0.48) & (glass[:, :, 2].min(1) > AXLE + 0.2)
    back = (np.abs(middle[:, 0]) < 0.33) & (middle[:, 2] > AXLE + 0.6)
    loops = []
    for part, share in ((left, 0.965), (back, 0.98)):  # a little smaller than the glass
        q = to_map(glass[part].reshape(-1, 3))
        q = q[ConvexHull(q).vertices]
        centre = q.mean(0)
        loops.append(spaced(centre + (q - centre) * share, 0.028))
    right = loops[0][::-1] * [-1, 1]
    return [loops[0], loops[1], right]


def inside(q, loop):
    a, b = loop, np.roll(loop, -1, 0)
    cross = (b - a)[None, :, 0] * (q[:, None, 1] - a[:, 1]) - (b - a)[None, :, 1] * (
        q[:, None, 0] - a[:, 0]
    )
    return (cross > -1e-9).all(1) | (cross < 1e-9).all(1)


def front_edge(place):  # the line on the map where the lining meets the pillars, by angle
    edge = []
    for turn in np.radians(np.arange(-52, 233, 4)):
        way = np.array([np.cos(turn), np.sin(turn)])
        angles = np.linspace(1.0, 1.75, 300)
        z = place(angles[:, None] * way)[:, 2]
        edge.append(way * angles[np.argmin(np.abs(z - PILLAR))])
    return np.array(edge)


class Parts:
    def __init__(self, eye):
        self.eye = np.array(eye)  # the head of the driver, which every sheet faces
        self.P, self.C, self.F, self.count = [], [], [], 0

    def add(
        self, mesh, color, dark=1
    ):  # (points, triangles) or, from sculpt.py, (points, normals, triangles)
        # "dark" is less than 1 in folds
        P, F = np.asarray(mesh[0], float), np.asarray(mesh[-1], int).reshape(-1, 3)
        if len(mesh) == 2:
            F = facing_in(P, F, self.eye)
        rgb = np.array([int(color[i : i + 2], 16) for i in (1, 3, 5)], float)
        # a little darker towards the floor, where less light gets to
        shade = np.clip(0.62 + (P[:, 1] - FLOOR) * 0.95, 0.62, 1)
        self.P.append(P)
        self.C.append(rgb * (shade * dark)[:, None])
        self.F.append(F + self.count)
        self.count += len(P)


def sheet(rows):  # a skin through lines that all have the same number of points
    P = np.asarray(rows)
    n, m = P.shape[:2]
    a = (np.arange(n - 1)[:, None] * m + np.arange(m - 1)).ravel()
    return P.reshape(-1, 3), np.vstack([np.c_[a, a + 1, a + m], np.c_[a + 1, a + m + 1, a + m]])


def cut_level(
    P, F, height
):  # cuts triangles in two at a height, so that a seam there is a clean line
    P, faces, cuts = list(P), [], {}

    def on_seam(a, b):
        key = (min(a, b), max(a, b))
        if key not in cuts:
            t = (height - P[a][1]) / (P[b][1] - P[a][1])
            cuts[key] = len(P)
            P.append(P[a] + (P[b] - P[a]) * t)
        return cuts[key]

    for f in F:
        above = [P[i][1] > height for i in f]
        if all(above) or not any(above):
            faces.append(f)
            continue
        lone = above.index(sum(above) == 1)  # the corner that is alone on its side
        a, b, c = np.roll(f, -lone)
        ab, ac = on_seam(a, b), on_seam(a, c)
        faces += [[a, ab, ac], [ab, b, c], [ab, c, ac]]
    return np.array(P), np.array(faces)


def add_lining(out, metal, glass):
    place = skin(metal)
    holes = windows(glass)
    edge = front_edge(place)
    axis = np.arange(-1.75, 1.76, 0.085)
    grid = np.stack(np.meshgrid(axis, axis), -1).reshape(-1, 2)
    # close to the outlines their own points are enough
    lines = np.vstack([*holes, edge])
    grid = grid[np.linalg.norm(grid[:, None] - lines[None], axis=2).min(1) > 0.035]
    reach = np.hypot(*edge.T)
    turn = np.unwrap(np.arctan2(edge[:, 1], edge[:, 0]))
    at = np.arctan2(grid[:, 1], grid[:, 0])
    at = np.where(at < turn[0], at + 2 * np.pi, at)
    grid = grid[np.hypot(*grid.T) < np.interp(at, turn, reach, right=1.2)]
    q = np.vstack([lines, grid])
    F = Delaunay(q).simplices
    middle = q[F].mean(1)
    for hole in holes:
        F = F[~inside(middle, hole)]
        middle = q[F].mean(1)
    at = np.arctan2(middle[:, 1], middle[:, 0])
    at = np.where(at < turn[0], at + 2 * np.pi, at)
    F = F[np.hypot(*middle.T) < np.interp(at, turn, reach, right=1.2) + 0.004]

    P = place(q)
    P, F = cut_level(P, F, BELT)
    low = P[F].mean(1)[:, 1] < BELT
    for part, color in ((low, VINYL), (~low, CLOTH)):
        used, F2 = np.unique(F[part], return_inverse=True)
        out.add((P[used], F2.reshape(-1, 3)), color)

    # from the front edge out to the metal of the pillar
    rim = place(edge)
    wide = rim - SEE
    out.add(sheet([rim, rim + wide / np.linalg.norm(wide, axis=1)[:, None] * 0.03]), CLOTH)
    for hole in holes:
        out.add(tube(place(spaced(hole, 0.028)), SEAL, 6, True), RUBBER)
    return place


def round_corners(points, radius, steps=4):  # a broken line with arcs at its corners
    points = np.array(points, float)
    line = [points[0]]
    for a, b, c in zip(points, points[1:], points[2:]):
        cut = min(radius, np.linalg.norm(a - b) * 0.45, np.linalg.norm(c - b) * 0.45)
        p, r = b + (a - b) / np.linalg.norm(a - b) * cut, b + (c - b) / np.linalg.norm(c - b) * cut
        for t in np.linspace(0, 1, steps + 1):
            line.append((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * r)
    return np.array([*line, points[-1]])


def add_bench(out, place):
    x = np.linspace(-0.57, 0.57, 77)
    # upright pleats in the two places, plain in the middle and at the sides
    start, end, wide = 0.06, 0.42, 0.06  # a point falls in each fold
    pleated = (np.abs(x) > start) & (np.abs(x) < end)
    pleats = np.where(pleated, np.abs(np.sin((np.abs(x) - start) * np.pi / wide)) ** 0.5, 1)

    def width(y, z):  # up to the side panel, and a little into it
        P = np.stack([np.linspace(0.3, 0.58, 57), np.full(57, y), np.full(57, AXLE + z)], 1)
        free = np.linalg.norm(P - SEE, axis=1) < np.linalg.norm(place(to_map(P)) - SEE, axis=1)
        return P[free][-1][0] + 0.012 if free.any() else 0.3

    def cover(outline, start, end):
        line = round_corners(outline, 0.035)
        step = np.gradient(line, axis=0)
        up = np.stack([-step[:, 1], step[:, 0]], 1) / np.linalg.norm(step, axis=1)[:, None]
        at = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        # more lines in between, so that the pleats begin and end softly
        s = np.unique(
            np.r_[at, np.linspace(start, start + 0.04, 4), np.linspace(end - 0.04, end, 4)]
        )
        line = np.stack([np.interp(s, at, line[:, i]) for i in range(2)], 1)
        up = np.stack([np.interp(s, at, up[:, i]) for i in range(2)], 1)
        much = np.clip(np.minimum(s - start, end - s) / 0.04, 0, 1)
        rows, dark = [], []
        for (z, y), (oz, oy), m, s_ in zip(line, up, much, s):
            lift = 0.014 * m * (pleats - 1)
            across = np.clip(x, -width(y, z), width(y, z))
            rows.append(np.stack([across, y + oy * lift, AXLE + z + oz * lift], 1))
            dark.append(1 - 0.5 * m * (1 - pleats) ** 1.5 - 0.35 * (s_ > end + 0.045))
        out.add(sheet(rows), LEATHER, np.concatenate(dark))

    cover([(0.44, FLOOR - 0.01), (0.425, 0.63), (0.72, 0.6)], 0.2, 0.45)
    cover([(0.69, 0.57), (0.77, 0.905), (0.84, 0.9)], 0.03, 0.31)
    for z, y in (
        (0.428, 0.622),
        (0.778, 0.9),
    ):  # piping along the front of the seat and over the back
        half = width(y, z)
        out.add(tube([(x, y, AXLE + z) for x in np.linspace(-half, half, 24)], 0.005, 5), PIPING)


def add_shelf_and_floor(out):
    flat = lambda z0, z1, y, half: sheet(
        [[(x, y, AXLE + z) for x in np.linspace(-half, half, 13)] for z in np.linspace(z0, z1, 3)][
            ::-1
        ]
    )
    out.add(flat(0.8, 0.905, 0.893, 0.5), BOARD)
    out.add(flat(0.2, 0.46, FLOOR, 0.56), CARPET)


def normals(P, F):  # smooth, but not over points that only lie in the same place
    N = np.zeros_like(P)
    face = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    for i in range(3):
        np.add.at(N, F[:, i], face)
    N /= np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]
    # the roof keeps the sky out: light comes in through the windows, from the side
    N[:, 1] = np.where(N[:, 1] > 0, N[:, 1] * 0.3, N[:, 1])
    return N / np.maximum(np.linalg.norm(N, axis=1), 1e-12)[:, None]


def facing_in(P, F, eye):  # every face turned towards the driver's head
    face = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    away = np.einsum("ij,ij->i", face, eye - P[F].mean(1)) < 0
    F = F.copy()
    F[away] = F[away][:, ::-1]
    return F


def write(path, header, body, P, N, C, F):
    chunks, at = [body], len(body)

    def put(a):
        nonlocal at
        data = a.tobytes()
        data += bytes(-len(data) % 4)
        chunks.append(data)
        at += len(data)
        return at - len(data)

    four = lambda a, last, kind: np.c_[a, np.full(len(a), last)].round().astype(kind)
    header["parts"]["cabin"] = [
        {
            "vertices": len(P),
            "indices": F.size,
            "p": put((P * 8000).round().astype("<i2")),
            "n": put(four(N * 127, 0, "i1")),
            "c": put(four(C, 255, "u1")),
            "i": put(F.astype("<u2").ravel()),
        }
    ]
    head = json.dumps(header, separators=(",", ":")).encode()
    head += b" " * (-len(head) % 4)
    data = struct.pack("<I", len(head)) + head + b"".join(chunks)
    about = json.load(open(path))["about"]
    json.dump({"about": about, "base64": base64.b64encode(data).decode()}, open(path, "w"))


def renew(path, build):
    header, body = read(path)
    if "cabin" in header["parts"]:  # an older one, always at the end
        body = body[: header["parts"].pop("cabin")[0]["p"]]
    out = build(header, body)
    P, C, F = np.vstack(out.P), np.vstack(out.C), np.vstack(out.F)
    write(path, header, body, P, normals(P, F), C, F)
    print(path, len(F), "triangles,", len(P), "points")


def fiat(header, body):
    metal = np.vstack([shape(header, body, part) for part in ("paint", "glass", "trim")])
    out = Parts([0, 1.05, AXLE + 0.25])
    place = add_lining(out, metal, shape(header, body, "glass"))
    add_bench(out, place)
    add_shelf_and_floor(out)
    return out


def pickup(header, body):
    """A board on the back wall of the cab, from the rubber of the window out to the bent edge of the metal."""
    out = Parts([0, 1.2, 0.5])
    wall = truck.REAR - 0.05
    low, high = truck.BACK[1:3]
    turns = np.linspace(0, 2 * np.pi, 97)
    way = np.stack([np.cos(turns), np.sin(turns)], 1)
    reach = np.linspace(0.05, 1.3, 1251)

    def outline(f):  # how far from the middle of the window a shape goes in each direction
        first = lambda d: reach[np.argmax(f(d[0] * reach, (low + high) / 2 + d[1] * reach) > 0)]
        return np.array([first(d) for d in way])[:, None] * way + [0, (low + high) / 2]

    hole = outline(lambda x, y: truck.window(x, y, *truck.BACK) + 0.006)
    edge = outline(lambda x, y: truck.hull(np.stack([x, y, np.full(len(x), wall)], 1)) + 0.036)
    rows = [
        np.c_[hole + (edge - hole) * t, np.full(97, wall + deep)]
        for t, deep in ((0, 0.036), (0, 0), (0.33, 0), (0.67, 0), (1, 0), (1, 0.03))
    ]
    out.add(sheet(rows), HARDBOARD)
    return out


if __name__ == "__main__":
    renew("models/fiat500.json", fiat)
    renew("models/truck.json", pickup)
