"""Sculpts the delivery van: a small forward-control van of the early 1960s, engine in the back. python tools/van.py models/van.bin"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *
R, BASE, NOSE, TAIL, BELT = .285, 2.0, -.74, 2.80, .985
def sides(y, z): # half the width
    w = .742-.028*np.clip((.52-y)/.26, 0, 1.2)**2-.012*np.clip((y-.62)/.36, 0, 1)**2-.150*np.clip((y-BELT)/.62, 0, 1.2)**1.25; return w-.035*np.clip((.1-z)/.8, 0, 1.1)**2-.030*np.clip((z-2.05)/.75, 0, 1.1)**2
def front(x, y): return NOSE+.175*np.abs(x/.72)**2.7+.43*np.clip(y-BELT-.02, 0, 1)**1.06+.07*np.clip((.62-y)/.36, 0, 1.2)**2+.012*np.clip((y-.62)/.36, 0, 1)**2
def back(x, y): return TAIL-.13*np.abs(x/.72)**3-.20*np.clip(y-BELT, 0, 1)**1.25-.05*np.clip((.55-y)/.3, 0, 1.2)**2
def hull(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; roof = y-(1.665-.055*(x/.6)**2-.05*np.clip((.25-z)/.75, 0, 1.2)**2-.03*np.clip((z-1.9)/.8, 0, 1.2)**2)
    d = both(x-sides(y, z), roof, .15); d = both(d, (front(x, y)-z)*.93, .12); d = both(d, z-back(x, y), .11); return both(d, .25-y, .06)
outer = hull
SIDE = [(-.455, 1.045), (.385, 1.045), (.385, 1.40), (.35, 1.435), (-.235, 1.435), (-.275, 1.41)]
def screen(x, y, half, low, high, lean, r=.08):
    q = np.column_stack([np.abs(x)-(half-lean*(y-low))+r, np.abs(y-(low+high)/2)-(high-low)/2+r]); return np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0)-r
WIND, REAR = (.605, 1.055, 1.47, .20), (.40, 1.10, 1.41, .10)
def openings(p, grow=0):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; s = np.maximum(outline(p[:, [2, 1]], SIDE)-.012-grow, .45-x)
    return np.minimum(s, np.minimum(np.maximum(screen(p[:, 0], y, *WIND)-grow, z+.12), np.maximum(screen(p[:, 0], y, *REAR, .05)-grow, 2.2-z)))
def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]]); d = outer(p)
    for z in (0, BASE): d = carve(d, drum(q, (.80, R, z), .340, .36, 0, .02), .012)
    d = carve(d, np.maximum(hull(p)+.030, .50-p[:, 1]), .006); return carve(d, openings(p), .008)
def onto(f, pts):
    P = np.array(pts, float)
    for _ in range(12): g = gradient(f, P); P = P-(f(P)/((g**2).sum(1)+1e-9))[:, None]*g*.8
    return P
def line(pts, n=24):
    pts = np.array(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.column_stack([np.interp(t, s, pts[:, i]) for i in range(3)])
def along(pts, n=26, out=0.): P = onto(outer, line(pts, n)); g = gradient(outer, P); return P+g/np.linalg.norm(g, axis=1, keepdims=True)*out

CHROME, DARK, STEEL, RUBBER, IVORY = '#d9d7cf', '#12110f', '#b9b8b2', '#171614', '#d9d1bb'
def make(level):
    fine = level == 0; sg = 24 if fine else 12; few = lambda a, b: a if fine else b
    paint = [(surface(body, (0, .2, -.86), (.86, 1.75, 2.92), few(.0110, .02), goal=few(9000, 2300)), '#ffffff')]
    # the crease under the windows and the lips over the wheels are laid on, so the sheet metal between them stays smooth
    for s in (1, -1):
        paint.append((tube(along([(0, BELT, -.70), (s*.30, BELT, -.70), (s*.58, BELT, -.62), (s*.70, BELT, -.40), (s*.72, BELT, 1.2), (s*.70, BELT, 2.45), (s*.60, BELT, 2.70), (s*.50, BELT, 2.78)], few(70, 24), -.003), .0095, few(8, 5)), '#ffffff'))
        for z in (0, BASE): t = np.linspace(-.14, np.pi+.14, few(30, 13)); P = np.column_stack([np.full(len(t), s*.72), R+np.sin(t)*.350, z+np.cos(t)*.350]); P[:, 0] = s*(sides(P[:, 1], P[:, 2])-.004); paint.append((tube(P, .0145, few(8, 5)), '#ffffff'))
    glass = [(surface(lambda p: hull(p)+.010, (0, .98, -.8), (.8, 1.52, 2.9), few(.02, .035), goal=few(700, 260), keep=lambda m: openings(m, .012) < 0), '#ffffff')]
    chrome, trim, head, tail = [], [], [], []; seam = lambda pts, n=22, r=.0032: trim.append((tube(along(pts, few(n, 8)), r, 5), DARK))
    for z0, y, s, f in ((NOSE, .40, -1, front), (TAIL, .42, 1, back)): # bumpers: a plain painted blade with two rubber blocks
        X = np.linspace(-.70, .70, few(25, 11)); Z = f(np.abs(X), np.full(len(X), .5))+s*.055; path = np.column_stack([X, np.full(len(X), y), Z]); trim.append((tube(path, .050, few(8, 5)), IVORY)); trim.append((tube(path+[0, .052, s*.006], .008, 4), STEEL))
        for q in (-.30, .30): trim.append((crate((q, y, z0+s*.112), (.028, .065, .022)), RUBBER))
    # the face: a round badge with a chrome whisker to either side, lamps low in the corners
    c = along([(0, .80, NOSE), (0, .801, NOSE)], 2)[0]; chrome.append((lathe([(0, .024), (.036, .020), (.052, .008), (.055, -.01)], c, (0, 0, -1), few(24, 12)), CHROME)); trim.append((lathe([(0, .028), (.034, .024)], c, (0, 0, -1), few(20, 10)), '#7d2f28'))
    for s in (1, -1):
        chrome.append((tube(along([(s*.075, .80, NOSE), (s*.28, .795, NOSE), (s*.46, .80, NOSE), (s*.61, .845, -.6)], few(18, 7), .004), .0085, few(6, 4)), CHROME))
        c = np.array((s*.50, .665, front(.50, .665)+.012)); d = np.array((s*.10, .0, -1.)); chrome.append((lathe([(.104, -.05), (.110, .0), (.104, .020), (.088, .026), (.084, .016)], c, d, sg), CHROME)); head.append((lathe([(0, .036), (.035, .034), (.062, .027), (.086, .012)], c, d, sg), '#ffffff'))
        c = np.array((s*.555, .51, front(.555, .51)+.006)); d = np.array((s*.35, 0, -1.)); chrome.append((lathe([(.036, -.03), (.037, .010), (.029, .013)], c, d, few(14, 8)), CHROME)); trim.append((lathe([(0, .026), (.018, .023), (.030, .011)], c, d, few(14, 8)), '#d98a3a'))
        d = np.array((s*.18, 0, 1.)); c = np.array((s*.60, .70, back(.60, .70)-.004)); chrome.append((lathe([(.050, -.04), (.052, .0), (.044, .010)], c, d, few(18, 10)), CHROME)); tail.append((lathe([(0, .034), (.026, .030), (.044, .008)], c, d, few(18, 10)), '#ffffff'))
        c = np.array((s*.60, .588, back(.60, .588)-.004)); chrome.append((lathe([(.040, -.04), (.042, 0), (.034, .008)], c, d, few(14, 8)), CHROME)); trim.append((lathe([(0, .026), (.02, .022), (.034, .006)], c, d, few(14, 8)), '#d98a3a'))
        # cab door: hinged at the back, its front edge runs round the wheel
        x = s*.75; seam([(x, 1.50, .455), (x, 1.0, .465), (x, .46, .465)]); seam([(x, 1.0, -.505), (x, .66, -.515), (x, .56, -.44)]); seam([(x, .34, .455), (x, .46, .465)], 5)
        P = along([(x, .905, -.40), (x, .905, -.29)], 2); o = np.array([s*.03, 0, 0]); chrome.append((tube([P[0], P[0]+o, P[1]+o, P[1]+o*.4], .0085, few(6, 4)), CHROME))
        for v in (.55, .92): 
            c = along([(x, v, .472), (x, v+.001, .472)], 2)[0]; trim.append((tube([c+[0, -.035, 0], c+[0, .035, 0]], .011, few(6, 4)), STEEL))
        q = np.array(SIDE+SIDE[:1]); P = onto(outer, line(np.column_stack([np.full(len(q), s*.68), q[:, 1], q[:, 0]]), few(36, 16))[:-1]); trim.append((tube(P, .0105, few(5, 4), True), DARK)); trim.append((tube(along([(s*.70, 1.05, -.20), (s*.66, 1.43, -.17)], few(8, 3), -.004), .009, few(5, 4)), STEEL)) # the little window in front turns on a post
        seam([(s*.44, 1.56, -.36), (s*.60, 1.575, .1), (s*.60, 1.585, 1.2), (s*.585, 1.56, 2.35)], 30, .006) # rain gutter
        # the air for the engine: slits high up in the rear corners
        for k in range(few(7, 7)): v = 1.09+k*.042; trim.append((tube(along([(s*.7, v, 2.28), (s*.68, v, 2.52)], few(6, 3), .001), .0085, few(5, 4)), DARK))
        for v in (.62, .78): trim.append((tube(along([(x, v, .62 if s < 0 else 1.80), (x, v, 1.60 if s < 0 else 1.82)], few(12, 4), .001), .004, 4), '#6f6a5c')) if s < 0 else None # pressed ribs in the closed side
    x = .75; seam([(x, .36, .58), (x, 1.0, .58), (x, 1.49, .575)]); seam([(x, .36, 1.09), (x, 1.0, 1.09), (x, 1.49, 1.085)]); seam([(x, 1.0, 1.60), (x, 1.49, 1.59)]); seam([(x, 1.0, 1.60), (x, .66, 1.60), (x, .36, 1.52)]); seam([(x, .36, .58), (x, .36, 1.52)]); # two doors to the load on the side of the kerb
    P = along([(x, .93, 1.15), (x, .93, 1.25)], 2); o = np.array([.028, 0, 0]); chrome.append((tube([P[0], P[0]+o, P[1]+o, P[1]+o*.4], .0085, few(6, 4)), CHROME))
    # the back: a flap with a window above, the engine lid with slits below
    zb = 2.9; seam([(-.50, .80, zb), (-.50, 1.0, zb), (-.44, 1.47, zb), (.44, 1.47, zb), (.50, 1.0, zb), (.50, .80, zb), (-.50, .80, zb)], 60); seam([(-.46, .765, zb), (-.46, .50, zb), (.46, .50, zb), (.46, .765, zb), (-.46, .765, zb)], 50)
    for k in range(5): v = .555+k*.030; trim.append((tube(along([(-.36, v, zb), (.36, v, zb)], few(10, 3), .001), .007, few(5, 4)), DARK))
    P = along([(-.05, .885, zb), (.05, .885, zb)], 2); chrome.append((tube([P[0], P[0]+[0, 0, .03], P[1]+[0, 0, .03], P[1]], .009, few(6, 4)), CHROME))
    for (w, lo, hi, lean), z0, z1 in ((WIND, -.80, -.12), (REAR, 2.9, 2.2)): # rubber round the glass in front and behind
        n, r, P = few(7, 3), .08 if z0 < 0 else .05, []
        for cx, cy, a in ((1, 1, 0), (-1, 1, .5*np.pi), (-1, -1, np.pi), (1, -1, 1.5*np.pi)):
            for t in np.linspace(a, a+.5*np.pi, n): y = (lo+hi)/2+cy*((hi-lo)/2-r)+r*np.sin(t); P.append([cx*(w-lean*(y-lo)-r)+r*np.cos(t), y])
        P = np.array(P); P = np.concatenate([np.linspace(P[k], P[(k+1)%len(P)], 9 if (k+1)%n == 0 else 2)[:-1] for k in range(len(P))]); Z = np.linspace(z0, z1, 300); D = np.stack([outer(np.column_stack([P, np.full(len(P), q)])) for q in Z]); P = np.column_stack([P, Z[(D < 0).argmax(0)]]); trim.append((tube(P, .0125, few(6, 4), True), RUBBER))
    P = along([(-.62, .93, -.70), (-.62, .931, -.70)], 2)[0]; m = np.array((-.80, 1.12, -.52)); trim.append((tube([P+[0, .03, .08], P+[-.08, .09, .10], m], .007, few(6, 4)), STEEL)); trim.append((lathe([(0, .012), (.045, .012), (.056, 0), (.04, -.022), (0, -.028)], m, (0, .05, 1.), few(20, 10)), STEEL)) # round mirror on a stalk
    trim.append((crate((0, .40, NOSE-.108), (.15, .04, .006)), '#141414')); trim.append((crate((0, .885, 2.812), (.165, .05, .006)), '#141414')) if False else None
    q = few(36, 18); t = [(.178, .060), (.195, .069), (.235, .072), (.266, .062), (.280, .042), (.285, .015), (.285, -.015), (.280, -.042), (.266, -.062), (.235, -.072), (.182, -.060)]; wheel = [(lathe(t[::-1], (0, 0, 0), (-1, 0, 0), q), RUBBER)]
    wheel.append((lathe([(.182, .062), (.174, .064), (.166, .038), (.144, .026), (.112, .040), (.092, .044)], (0, 0, 0), (-1, 0, 0), q), IVORY)); wheel.append((lathe([(.096, .040), (.092, .056), (.074, .068), (.045, .076), (0, .080)], (0, 0, 0), (-1, 0, 0), q), CHROME)); wheel.append((lathe([(.185, -.05), (0, -.05)], (0, 0, 0), (-1, 0, 0), 12), DARK))
    if fine:
        for k in range(12): b = k/12*2*np.pi; wheel.append((lathe([(0, .002), (.012, .002)], (-.0325, np.cos(b)*.148, np.sin(b)*.148), (-1, 0, 0), 8), DARK))
    return dict(paint=paint, glass=glass, chrome=chrome, trim=trim, head=head, tail=tail, wheel=wheel)
if __name__ == '__main__':
    a, b = make(0), make(1); pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, 'tools/van.py')
