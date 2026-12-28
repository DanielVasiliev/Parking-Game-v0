"""Sculpts smooth bodies from distance formulas and packs them for the game.

A shape is a function of points (n, 3) that is negative inside. blend() and carve() join shapes with a soft edge.
Units are metres, y up, the car faces -z with its front axle at z = 0, and x is the car's right side.
"""

import json, struct
import numpy as np, fast_simplification
from skimage.measure import marching_cubes


def blend(a, b, k):  # soft union
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def both(a, b, k):  # soft intersection
    return -blend(-a, -b, k)


def carve(a, b, k):
    return both(a, -b, k)


def ball(p, c, r):  # ellipsoid
    q = (p - np.array(c)) / np.array(r)
    l = np.linalg.norm(q, axis=1)
    g = np.linalg.norm(q / np.array(r), axis=1) + 1e-9
    return l * (l - 1) / g


def rod(p, a, b, ra, rb=None):  # round cone between two points
    rb = ra if rb is None else rb
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    t = np.clip(((p - a) @ d) / (d @ d), 0, 1)
    return np.linalg.norm(p - a - t[:, None] * d, axis=1) - (ra + (rb - ra) * t)


def block(p, c, half, r=0.02):  # box with round edges
    q = np.abs(p - np.array(c)) - np.array(half) + r
    return np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r


def drum(p, c, r, half, axis=0, edge=0.01):
    q = p - np.array(c)
    o = [i for i in range(3) if i != axis]
    a = np.linalg.norm(q[:, o], axis=1) - r + edge
    b = np.abs(q[:, axis]) - half + edge
    return np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)) - edge


def ring(p, c, R, r, axis=0):
    q = p - np.array(c)
    o = [i for i in range(3) if i != axis]
    return np.hypot(np.linalg.norm(q[:, o], axis=1) - R, q[:, axis]) - r


def curve(points):  # smooth line through (z, value) points
    from scipy.interpolate import PchipInterpolator

    z, v = np.array(points, float).T
    f = PchipInterpolator(z, v)
    return lambda t: f(np.clip(t, z[0], z[-1]))


def outline(q, pts):  # signed distance to a closed polygon in 2D
    pts = np.array(pts, float)
    d = np.full(len(q), 1e9)
    s = np.ones(len(q))
    n = len(pts)
    for i in range(n):
        a, b = pts[i], pts[i - 1]
        e = b - a
        w = q - a
        t = np.clip((w @ e) / (e @ e), 0, 1)
        d = np.minimum(d, ((w - t[:, None] * e) ** 2).sum(1))
        c = np.array([q[:, 1] >= a[1], q[:, 1] < b[1], e[0] * w[:, 1] > e[1] * w[:, 0]])
        s = np.where(c.all(0) | (~c).all(0), -s, s)
    return s * np.sqrt(d)


def gradient(f, p, e=1e-3):
    return np.stack([(f(p + d) - f(p - d)) / (2 * e) for d in np.eye(3) * e], 1)


def surface(f, low, high, step, mirror=True, goal=None, keep=None, skin=None):
    """Mesh of f = 0 inside a box. mirror: only x >= 0 is made and copied over. keep(points) drops triangles."""
    low, high = np.array(low, float), np.array(high, float)
    if mirror:
        low[0] = -step * 2
    n = np.ceil((high - low) / step).astype(int) + 1
    ax = [low[i] + np.arange(n[i]) * step for i in range(3)]
    v = np.empty(n, np.float32)
    for i, x in enumerate(ax[0]):
        g = np.stack(np.meshgrid(ax[1], ax[2], indexing="ij"), -1).reshape(-1, 2)
        v[i] = f(np.column_stack([np.full(len(g), x), g])).reshape(n[1], n[2])
    P, F, _, _ = marching_cubes(v, 0)
    P = P * step + low
    if mirror:  # cut at the middle plane
        F = F[(P[F][:, :, 0] > -step * 0.5).all(1)]
        P[:, 0] = np.maximum(P[:, 0], 0)
    for _ in range(
        3
    ):  # settle onto the exact surface; the middle line only slides within its plane
        d = f(P)
        g = gradient(f, P)
        m = np.clip(d / ((g**2).sum(1) + 1e-6), -step, step)[:, None] * g
        if mirror:
            m[P[:, 0] < 1e-6, 0] = 0
        P = P - m
    if goal and len(F) > goal:
        P, F = fast_simplification.simplify(
            P.astype(np.float32), F.astype(np.int32), target_count=goal, agg=7
        )
        P = P.astype(float)
    if mirror:  # whatever is left of the cut goes back onto the middle plane, so both halves meet
        e = np.sort(np.vstack([F[:, [0, 1]], F[:, [1, 2]], F[:, [2, 0]]]), 1)
        u, c = np.unique(e, axis=0, return_counts=True)
        b = np.unique(u[c == 1])
        b = b[P[b, 0] < step * 1.5]
        P[b, 0] = 0
        P[P[:, 0] < 1e-3, 0] = 0
    if keep is not None:
        F = F[keep(P[F].mean(1))]
    area = np.linalg.norm(np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]), axis=1)
    F = F[area > 1e-9]
    return corners(f, P, F, mirror, skin)


def corners(f, P, F, mirror, skin=None):
    """Normals from the formula, but split where a face and the formula disagree, so creases stay sharp.
    skin: the shape before anything was cut out of it. Faces on it take its normals, so reflections run smoothly up to an opening.
    """
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])
    fn /= np.linalg.norm(fn, axis=1, keepdims=True) + 1e-12
    mid = P[F].mean(1)
    V, N, I, seen = [], [], [], {}
    inward = P[F] * 0.93 + mid[:, None] * 0.07
    G = gradient(f, inward.reshape(-1, 3), 2e-3).reshape(-1, 3, 3)
    G /= np.linalg.norm(G, axis=2, keepdims=True) + 1e-12
    if skin is not None:
        S = gradient(skin, P[F].reshape(-1, 3), 2e-3).reshape(-1, 3, 3)
        S /= np.linalg.norm(S, axis=2, keepdims=True) + 1e-12
        on = (np.abs(skin(P[F].reshape(-1, 3))).reshape(-1, 3) < 0.009).all(1) & (
            (S * fn[:, None]).sum(2) > 0.6
        ).all(1)
        G[on] = S[on]
    for t in range(len(F)):
        for c in range(3):
            n = G[t, c] if G[t, c] @ fn[t] > 0.55 else fn[t]
            k = (int(F[t, c]), *np.round(n * 7).astype(int))
            if k not in seen:
                seen[k] = len(V)
                V.append(P[F[t, c]])
                N.append(n)
            I.append(seen[k])
    V, N, I = np.array(V), np.array(N), np.array(I)
    if mirror:
        N[V[:, 0] < 1e-4, 0] = 0
        o = len(V)
        V = np.vstack([V, V * [-1, 1, 1]])
        N = np.vstack([N, N * [-1, 1, 1]])
        I = np.concatenate([I, I.reshape(-1, 3)[:, ::-1].ravel() + o])
    return V, N / (np.linalg.norm(N, axis=1, keepdims=True) + 1e-9), I


def crate(c, half):  # plain box
    V, N, I = [], [], []
    for a in range(3):
        for s in (1, -1):
            n = np.zeros(3)
            n[a] = s
            u = np.roll(np.abs(n), 1)
            v = np.cross(n, u)
            o = len(V)
            for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                V.append(np.array(c) + (n + u * i + v * j) * half)
                N.append(n)
            I += [o, o + 1, o + 2, o, o + 2, o + 3]
    return np.array(V), np.array(N), np.array(I)


def tube(path, r, seg=6, closed=False, flat=1.0):
    """A round (or flattened) bar along points."""
    P = np.array(path, float)
    n = len(P)
    T = np.roll(P, -1, 0) - np.roll(P, 1, 0) if closed else np.gradient(P, axis=0)
    T /= np.linalg.norm(T, axis=1, keepdims=True)
    up = np.array([0, 1, 0.0]) if np.abs(T[:, 1]).max() < 0.95 else np.array([0.3, 0.2, 0.9])
    X = np.cross(up, T)
    X /= np.linalg.norm(X, axis=1, keepdims=True) + 1e-9
    Y = np.cross(T, X)
    a = np.arange(seg) / seg * 2 * np.pi
    V, N, I = [], [], []
    rr = np.broadcast_to(r, n)
    for i in range(n):
        for q in a:
            d = X[i] * np.cos(q) + Y[i] * np.sin(q) * flat
            m = X[i] * np.cos(q) * flat + Y[i] * np.sin(q)
            V.append(P[i] + d * rr[i])
            N.append(m / np.linalg.norm(m))
    for i in range(n if closed else n - 1):
        for j in range(seg):
            A, B = i * seg + j, i * seg + (j + 1) % seg
            C, D = ((i + 1) % n) * seg + j, ((i + 1) % n) * seg + (j + 1) % seg
            I += [A, C, B, B, C, D]
    I = np.array(I)
    V = np.array(V)
    f = V[I[:3]]
    if np.cross(f[1] - f[0], f[2] - f[0]) @ np.array(N)[I[0]] < 0:
        I = I.reshape(-1, 3)[:, ::-1].ravel()
    if not closed:  # caps
        for e, s in ((0, -1), (n - 1, 1)):
            o = len(V)
            V = np.vstack([V, V[e * seg : e * seg + seg]])
            N += [T[e] * s] * seg
            tri = np.array([[o, o + k, o + k + 1] for k in range(1, seg - 1)])
            g = V[tri[0]]
            if np.cross(g[1] - g[0], g[2] - g[0]) @ (T[e] * s) < 0:
                tri = tri[:, ::-1]
            I = np.concatenate([I, tri.ravel()])
    return V, np.array(N), I


def lathe(profile, c, axis, seg=20):
    """Turns (radius, height) points around an axis through c. axis is a unit vector pointing up the height."""
    A = np.array(axis, float)
    A /= np.linalg.norm(A)
    h = np.array([0, 1, 0.0]) if abs(A[1]) < 0.9 else np.array([1, 0, 0.0])
    X = np.cross(h, A)
    X /= np.linalg.norm(X)
    Y = np.cross(A, X)
    Q = np.array(profile, float)
    Q = Q[::-1] if Q[0, 0] == 0 else Q
    V, N, I = [], [], []  # the outside is on the right when walking from the foot to the tip
    for k in range(len(Q) - 1):  # one band per step, with its own normals: crisp rings
        d = Q[k + 1] - Q[k]
        nr, nh = d[1], -d[0]
        l = np.hypot(nr, nh) + 1e-12
        o = len(V)
        for i in range(seg + 1):
            t = i / seg * 2 * np.pi
            D = X * np.cos(t) + Y * np.sin(t)
            for r, z in (Q[k], Q[k + 1]):
                V.append(np.array(c) + D * r + A * z)
                N.append((D * nr + A * nh) / l)
        for i in range(seg):
            a = o + i * 2
            I += [a, a + 2, a + 1, a + 1, a + 2, a + 3]
    V, N, I = np.array(V), np.array(N), np.array(I).reshape(-1, 3)
    f = np.cross(V[I[:, 1]] - V[I[:, 0]], V[I[:, 2]] - V[I[:, 0]])
    bad = (f * N[I[:, 0]]).sum(1) < 0
    I[bad] = I[bad][:, ::-1]
    return V, N, I.ravel()


def swap(m):
    V, N, I = m
    return V * [-1, 1, 1], N * [-1, 1, 1], I.reshape(-1, 3)[:, ::-1].ravel()


def pair(m):
    return [m, swap(m)]


def pack(path, parts, note):
    """parts: name -> [level0, level1], each a list of (mesh, '#colour')."""
    data, header = b"", {"parts": {}, "source": note}

    def put(a):
        nonlocal data
        o = len(data)
        data += a.tobytes()
        data += b"\0" * (-len(data) % 4)
        return o

    for name, levels in parts.items():
        for lot in levels:
            V, N, C, I, o = [], [], [], [], 0
            for (v, n, i), color in lot:
                V.append(v)
                N.append(n)
                C.append(
                    np.tile([int(color[k : k + 2], 16) for k in (1, 3, 5)] + [255], (len(v), 1))
                )
                I.append(np.asarray(i) + o)
                o += len(v)
            V, N, C, I = np.vstack(V), np.vstack(N), np.vstack(C), np.concatenate(I)
            print(f"{name:8} {len(V):6} points {len(I)//3:6} triangles")
            header["parts"].setdefault(name, []).append(
                dict(
                    vertices=len(V),
                    indices=len(I),
                    p=put(np.round(V * 8000).astype("<i2")),
                    n=put(np.column_stack([np.round(N * 127), np.zeros(len(N))]).astype("i1")),
                    c=put(C.astype("u1")),
                    i=put(I.astype("<u2" if len(V) < 65536 else "<u4")),
                )
            )
    h = json.dumps(header).encode()
    h += b" " * (-len(h) % 4)
    open(path, "wb").write(struct.pack("<I", len(h)) + h + data)
    print(path, (len(h) + len(data)) // 1024, "KB")
