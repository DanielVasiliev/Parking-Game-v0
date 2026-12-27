"""Sculpts the three-wheeled pickup of the early 1960s: a narrow cab over a single front wheel, handlebars, an open bed. python tools/truck.py models/truck.bin"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *
R, BASE, NOSE, REAR, TAIL = .225, 1.95, -.46, .90, 2.42 # wheel, wheelbase, the front of the cab, its back wall, the tailgate
def sides(y, z): # half the width of the cab: narrow in front, leaning in above the waist
    w = .605-.150*np.clip((.42-z)/.86, 0, 1.1)**1.7-.105*np.clip((y-.96)/.6, 0, 1.2)**1.25; return w-.10*np.clip((.60-y)/.26, 0, 1.2)**2*np.clip((.35-z)/.5, 0, 1)
def front(x, y): return NOSE+.26*np.abs(x/.5)**2.5+.30*np.clip(y-.99, 0, 1)**1.05+.10*np.clip((.62-y)/.28, 0, 1.2)**2+.02*np.clip((y-.66)/.34, 0, 1)**2
def hull(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; d = both(x-sides(y, z), y-(1.555-.05*(x/.5)**2-.045*np.clip((.3-z)/.5, 0, 1.2)**2-.012*np.clip((z-.5)/.4, 0, 1)**2), .13); d = both(d, (front(x, y)-z)*.93, .10); d = both(d, z-REAR, .09); return both(d, .345+.10*np.clip((.16-z)/.42, 0, 1)-y, .06)
SIDE = [(-.10, 1.035), (.60, 1.035), (.60, 1.375), (.56, 1.41), (.075, 1.41), (.045, 1.395)]
def window(x, y, half, low, high, lean, r): q = np.column_stack([np.abs(x)-(half-lean*(y-low))+r, np.abs(y-(low+high)/2)-(high-low)/2+r]); return np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0)-r
WIND, BACK = (.425, 1.045, 1.42, .12, .07), (.34, 1.09, 1.36, .06, .05)
def openings(p, grow=0):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; s = np.maximum(outline(p[:, [2, 1]], SIDE)-.01-grow, .40-x)
    return np.minimum(s, np.minimum(np.maximum(window(p[:, 0], y, *WIND)-grow, z-.02), np.maximum(window(p[:, 0], y, *BACK)-grow, .7-z)))
def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]]); d = hull(p)
    d = carve(d, drum(q, (0, R+.02, 0), .315, .125, 0, .02), .012) # room for the wheel, and a hump over it inside
    room = np.maximum(np.maximum(hull(p)+.026, .385+.10*np.clip((.16-p[:, 2])/.42, 0, 1)-p[:, 1]), -drum(q, (0, R+.02, 0), .345, .155, 0, .02)); return carve(carve(d, room, .006), openings(p), .007)
def onto(f, pts):
    P = np.array(pts, float)
    for _ in range(12): g = gradient(f, P); P = P-(f(P)/((g**2).sum(1)+1e-9))[:, None]*g*.8
    return P
def line(pts, n=24): pts = np.array(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.column_stack([np.interp(t, s, pts[:, i]) for i in range(3)])
def along(pts, n=26, out=0.): P = onto(hull, line(pts, n)); g = gradient(hull, P); return P+g/np.linalg.norm(g, axis=1, keepdims=True)*out
def beside(side, y, z): # the point of the cab's side at this height and place, straight out from the middle
    X = np.linspace(.2, .7, 400); D = np.stack([hull(np.column_stack([np.full(len(y), x), y, z])) for x in X]); k = np.maximum((D > 0).argmax(0), 1); c = np.arange(len(y)); a, b = D[k-1, c], D[k, c]; return np.column_stack([side*(X[k-1]+(X[k]-X[k-1])*a/(a-b)), y, z])
# the bed: floor, sides and tailgate, for the boxes in js/cargo.js
FLOOR, SIDES, HALF, HEAD = .545, .85, .615, .985

CHROME, DARK, STEEL, RUBBER, IVORY, WOOD, IRON = '#d9d7cf', '#12110f', '#b9b8b2', '#171614', '#d9d1bb', '#7d6348', '#2b2825'
def make(level):
    fine = level == 0; few = lambda a, b: a if fine else b; sg = few(26, 12); W = '#ffffff'; box = lambda lot, c, h, col: lot.append((crate(c, h), col))
    paint = [(surface(body, (0, .28, -.54), (.70, 1.64, .98), few(.0095, .018), goal=few(8000, 2000), skin=hull), W)]
    guard = lambda p: np.maximum(np.abs(drum(p, (0, R+.015, 0), .272, .082, 0, .05))-.006, .275+.35*np.clip(p[:, 2], -.3, .3)-p[:, 1]); paint.append((surface(guard, (0, .15, -.32), (.12, .54, .28), few(.0075, .014), goal=few(1500, 500)), W)) # the mudguard turns with nothing: it hangs from the cab
    chrome, trim, head, tail, seats = [], [], [], [], []; seam = lambda pts, n=22, r=.003: trim.append((tube(along(pts, few(n, 8)), r, 5), DARK))
    for s in (1, -1): paint.append((tube(along([(0, .985, NOSE), (s*.22, .985, NOSE), (s*.42, .985, -.25), (s*.52, .985, 0), (s*.60, .985, .5), (s*.60, .985, .86)], few(50, 18), -.002), .008, few(8, 5)), W)) # crease under the windows
    # ---- the bed: pressed steel with ribs, a rail on top, a wooden floor on a frame
    long = (TAIL-HEAD)/2; mid = (TAIL+HEAD)/2; high = (SIDES-FLOOR)/2; yc = (SIDES+FLOOR)/2
    for s in (1, -1):
        box(paint, (s*HALF, yc-.02, mid), (.009, high+.02, long), W); paint.append((tube([(s*HALF, SIDES, HEAD), (s*HALF, SIDES, TAIL)], .014, few(8, 5)), W))
        for k in range(6): z = HEAD+.09+k*(2*long-.18)/5; box(paint, (s*(HALF+.013), yc-.01, z), (.009, high-.01, .017), W)
        for z in (HEAD+.02, TAIL-.02): box(paint, (s*(HALF+.004), yc-.02, z), (.015, high+.03, .015), W)
        # mudguards of steel over the back wheels, a flap of rubber behind each
        t = np.linspace(.12, np.pi-.12, few(18, 8)); P = np.column_stack([np.full(len(t), s*.53), R+.03+np.sin(t)*.268, BASE+np.cos(t)*.30]); trim.append((tube(P, .075, few(10, 6), flat=.09), IRON))
        box(trim, (s*.53, .27, BASE+.315), (.075, .085, .004), RUBBER); box(trim, (s*.30, .40, 1.66), (.022, .030, .80), IRON) # and the two long beams of the frame
        c = (s*.50, .468, TAIL+.012); d = (0, 0, 1.); trim.append((lathe([(.044, -.03), (.046, 0), (.040, .008)], c, d, few(18, 10)), STEEL)); tail.append((lathe([(0, .026), (.022, .023), (.038, .006)], c, d, few(18, 10)), W))
        c = (s*.39, .468, TAIL+.012); trim.append((lathe([(.032, -.03), (.034, 0), (.029, .007)], c, d, few(14, 8)), STEEL)); trim.append((lathe([(0, .021), (.016, .018), (.028, .005)], c, d, few(14, 8)), '#d98a3a'))
        for y in (.62, .78): trim.append((tube([(s*(HALF+.02), y, TAIL-.05), (s*(HALF+.02), y, TAIL+.02), (s*(HALF-.05), y, TAIL+.024)], .007, few(6, 4)), STEEL)) # latches of the tailgate
    box(paint, (0, yc-.02, HEAD), (HALF, high+.02, .009), W); paint.append((tube([(-HALF, SIDES, HEAD), (HALF, SIDES, HEAD)], .014, few(8, 5)), W))
    box(paint, (0, yc-.005, TAIL), (HALF-.02, high-.005, .010), W); paint.append((tube([(-HALF+.02, SIDES, TAIL), (HALF-.02, SIDES, TAIL)], .014, few(8, 5)), W))
    for y in (.63, .75): paint.append((tube([(-HALF+.09, y, TAIL+.009), (HALF-.09, y, TAIL+.009)], .010, few(6, 4)), W))
    for k in range(9): x = -HALF+.068*(2*k+1); box(seats, (x, FLOOR-.012, mid), (.0655, .012, long-.004), [WOOD, '#86694c', '#75593f'][k*5 % 3])
    for z in (1.10, 1.50, 2.30): box(trim, (0, .485, z), (HALF-.03, .022, .022), IRON)
    box(trim, (0, .468, TAIL-.004), (.585, .030, .012), IRON) # the bar that carries the lamps and the plate
    # ---- below: engine under the bed, half shafts, silencer, fuel tank
    trim.append((lathe([(0, -.17), (.13, -.17), (.145, -.1), (.145, .1), (.12, .17), (0, .17)], (-.05, .30, BASE-.10), (1, 0, 0), few(18, 10)), '#4d4a45'));
    for k in range(few(6, 3)): box(trim, (.10, .35, BASE-.32+k*few(.022, .044)), (.075, .07, .005), '#6a6660')
    trim.append((tube([(-.50, R, BASE), (.50, R, BASE)], .024, few(8, 5)), IRON)); trim.append((tube([(.10, .28, BASE-.26), (.24, .25, BASE-.05), (.24, .25, BASE+.22)], [.02, .02, .045], few(10, 6)), '#4a4038')); trim.append((tube([(.24, .25, BASE+.2), (.24, .24, TAIL-.02)], .016, few(8, 5)), '#4a4038'))
    trim.append((lathe([(0, -.17), (.10, -.17), (.11, -.15), (.11, .15), (.10, .17), (0, .17)], (-.28, .36, 1.28), (0, 0, 1), few(16, 8)), IRON)); box(trim, (0, .40, .955), (.36, .045, .05), IRON)
    for z in (-.10, .0): trim.append((tube([(-.105, .22, z*.3), (-.112, .40, -.04+z)], .016, few(6, 4)), IRON)) # the arm that holds the front wheel
    # ---- the face: one big lamp in the middle, two small orange ones, a whisker of chrome, a badge
    c = np.array((0, .775, front(0, .775)+.012)); d = np.array((0, .02, -1.)); chrome.append((lathe([(.112, -.05), (.118, 0), (.112, .022), (.095, .030), (.090, .018)], c, d, sg), CHROME)); head.append((lathe([(0, .042), (.038, .040), (.068, .032), (.093, .014)], c, d, sg), W))
    for s in (1, -1):
        c = np.array((s*.345, .745, front(.345, .745)+.004)); d = np.array((s*.55, 0, -1.)); chrome.append((lathe([(.034, -.008), (.035, .010), (.027, .013)], c, d, few(14, 8)), CHROME)); trim.append((lathe([(0, .026), (.016, .023), (.028, .011)], c, d, few(14, 8)), '#d98a3a'))
        chrome.append((tube(along([(s*.10, .925, NOSE), (s*.25, .925, NOSE), (s*.36, .925, -.3)], few(12, 5), .003), .007, few(6, 4)), CHROME))
        x = s*.66; seam([(x, 1.44, .665), (x, 1.0, .672), (x, .46, .672), (x, .405, .60), (x, .405, .02), (x, .46, -.10), (x, .80, -.165), (x, 1.0, -.165)], 46) # the door: hinged at the back
        P = along([(x, .925, -.095), (x, .925, .005)], 2); o = np.array([s*.03, 0, 0]); chrome.append((tube([P[0], P[0]+o, P[1]+o, P[1]+o*.4], .008, few(6, 4)), CHROME))
        for v in (.54, .90): c = along([(x, v, .682), (x, v+.001, .682)], 2)[0]; trim.append((tube([c+[0, -.03, 0], c+[0, .03, 0]], .010, few(6, 4)), STEEL))
        q = np.array(SIDE+SIDE[:1]); P = line(np.column_stack([q[:, 1], q[:, 1], q[:, 0]]), few(56, 20))[:-1]; P = beside(s, P[:, 1], P[:, 2])-[s*.004, 0, 0]; trim.append((tube(P, .0125, few(5, 4), True), DARK))
        trim.append((tube(along([(s*.62, 1.035, .27), (s*.60, 1.41, .27)], few(8, 3), -.004), .0075, few(5, 4)), STEEL)) # sliding panes
        seam([(s*.52, 1.462, .0), (s*.52, 1.462, .86)], 24, .0055) # rain gutter
    c = along([(0, .925, NOSE), (0, .926, NOSE)], 2)[0]; chrome.append((lathe([(0, .012), (.026, .010), (.034, 0), (.036, -.008)], c, (0, 0, -1), few(20, 10)), CHROME)); trim.append((lathe([(0, .0145), (.022, .0125)], c, (0, 0, -1), few(16, 8)), '#7d2f28'))
    for (w, lo, hi, lean, r), z0, z1 in ((WIND, -.60, .20), (BACK, 1.0, .7)): # rubber round the glass
        n, P = few(7, 3), []
        for cx, cy, a in ((1, 1, 0), (-1, 1, .5*np.pi), (-1, -1, np.pi), (1, -1, 1.5*np.pi)):
            for t in np.linspace(a, a+.5*np.pi, n): y = (lo+hi)/2+cy*((hi-lo)/2-r)+r*np.sin(t); P.append([cx*(w-lean*(y-lo)-r)+r*np.cos(t), y])
        P = np.array(P); P = np.concatenate([np.linspace(P[k], P[(k+1) % len(P)], 9 if (k+1) % n == 0 else 2)[:-1] for k in range(len(P))]); Z = np.linspace(z0, z1, 300); D = np.stack([hull(np.column_stack([P, np.full(len(P), q)])) for q in Z]); k = np.maximum((D < 0).argmax(0), 1); c = np.arange(len(P)); a, b = D[k-1, c], D[k, c]; q = Z[k-1]+(Z[k]-Z[k-1])*a/(a-b+1e-9); q = sum(np.roll(q, j) for j in (-1, 0, 1))/3; P = np.column_stack([P, q]); trim.append((tube(P, .011, few(6, 4), True), RUBBER))
    glass = [(surface(lambda p: hull(p)+.009, (0, .98, -.5), (.62, 1.48, .95), few(.018, .03), goal=few(700, 260), keep=lambda m: openings(m, .012) < 0), W)]
    P = along([(-.44, 1.0, -.16), (-.44, 1.001, -.16)], 2)[0]; m = np.array((-.66, 1.16, -.08)); trim.append((tube([P, P+[-.08, .06, .01], m], .0065, few(6, 4)), STEEL)); trim.append((lathe([(0, .010), (.040, .010), (.050, 0), (.036, -.02), (0, -.026)], m, (0, .05, 1.), few(20, 10)), STEEL)) # mirror
    # ---- inside: a bench over the whole width, a board behind it, a rubber mat
    trim.append((surface(lambda p: block(p, (0, .50, .60), (.44, .075, .20), .04), (0, .40, .36), (.50, .60, .84), .03, goal=few(400, 200)), IRON)) if False else box(trim, (0, .445, .62), (.43, .055, .19), IRON)
    seats.append((surface(lambda p: block(p, (0, .555, .60), (.45, .055, .225), .045)+.004*np.cos(p[:, 0]*48)*(p[:, 1] > .57), (0, .48, .34), (.48, .64, .86), few(.012, .03), goal=few(1500, 300)), '#7a4b34'))
    seats.append((surface(lambda p: block(p-np.column_stack([np.zeros(len(p)), np.zeros(len(p)), (p[:, 1]-.62)*.16]), (0, .84, .79), (.43, .17, .035), .03)+.004*np.cos(p[:, 0]*48)*(p[:, 2] < .8), (0, .62, .70), (.46, 1.05, .90), few(.012, .03), goal=few(1500, 300)), '#7a4b34'))
    box(seats, (0, .392, .36), (.40, .004, .14), '#1c1a18')
    # ---- wheels: small and fat, with a painted rim and four nuts
    q = few(34, 16); t = [(.118, .046), (.135, .056), (.175, .060), (.205, .052), (.219, .034), (.225, .012), (.225, -.012), (.219, -.034), (.205, -.052), (.175, -.060), (.122, -.046)]; o = (0, 0, 0); a = (-1, 0, 0); wheel = [(lathe(t[::-1], o, a, q), RUBBER)]
    wheel.append((lathe([(.122, .048), (.114, .050), (.106, .024), (.070, .014), (.052, .030), (.045, .048)], o, a, q), IVORY)); wheel.append((lathe([(.046, .046), (.036, .058), (0, .062)], o, a, q), STEEL)); wheel.append((lathe([(.125, -.044), (.10, -.02), (0, -.02)], o, a, 14), DARK))
    if fine:
        for k in range(4): b = (k+.5)/4*2*np.pi; wheel.append((lathe([(.009, 0), (.009, .010), (0, .012)], (-.016, np.cos(b)*.082, np.sin(b)*.082), a, 6), STEEL))
    return dict(paint=paint, glass=glass, chrome=chrome, trim=trim, head=head, tail=tail, seats=seats, wheel=wheel)
if __name__ == '__main__':
    a, b = make(0), make(1); pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, 'tools/truck.py')
