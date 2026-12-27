"""Sculpts the family saloon: a rounded four-door of the late 1950s. python tools/saloon.py models/saloon.bin"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *
R, BASE = .30, 2.42
top = curve([(-.80, .50), (-.76, .66), (-.68, .79), (-.5, .875), (-.15, .93), (.3, .975), (.6, .985), (2.3, .985), (2.65, .955), (2.95, .885), (3.15, .79), (3.26, .66), (3.32, .5)])
wide = curve([(-.80, .47), (-.70, .585), (-.5, .66), (-.1, .715), (.5, .755), (1.2, .775), (2.0, .765), (2.6, .725), (3.0, .665), (3.2, .595), (3.32, .48)])
def lower(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; w = wide(z)-.055*np.clip((y-.62)/.36, 0, 1.3)**2-.05*np.clip((.55-y)/.3, 0, 1.2)**2
    d = both(x-w, y-top(z)+.075*np.clip(x/w, 0, 1.2)**2.4, .11); d = both(d, .235-y, .05); nose = -.765+.10*((y-.56)/.3)**2+.10*(x/.55)**2.5; tail = 3.28-.10*((y-.58)/.34)**2-.09*(x/.55)**2.5
    d = both(d, nose-z, .09); d = both(d, z-tail, .10)
    pod = blend(rod(p*[1, 1, 1] if False else np.column_stack([x, y, z]), (.505, .715, -.60), (.60, .80, .15), .118, .10), rod(np.column_stack([x, y, z]), (.60, .80, .15), (.655, .83, 1.0), .10, .035), .05); d = blend(d, pod, .10)
    fin = rod(np.column_stack([x, y, z]), (.655, .82, 1.75), (.545, .845, 3.02), .035, .085); d = blend(d, fin, .10)
    q = np.column_stack([x, y, z]); hip = ball(q, (.60, .52, BASE), (.175, .42, .60)); return blend(d, hip, .10)
def cabin(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; side = (x-(.70-.36*np.clip(y-.98, -.2, 1)-.09*np.clip((z-1.9)/.6, 0, 1)**2-.05*np.clip((.95-z)/.5, 0, 1)**2))*.94
    roof = y-(1.445-.055*((z-1.38)/.62)**2-.045*(x/.5)**2); a = np.array([.40, .56]); a /= np.linalg.norm(a); f = -(z-.40-.10*(x/.6)**2)*a[0]+(y-.965)*a[1]; b = np.array([.40, .50]); b /= np.linalg.norm(b); r = (z-2.50+.12*(x/.6)**2)*b[0]+(y-.965)*b[1]
    d = both(roof, f, .10); d = both(d, r, .16); d = both(d, side, .085); return both(d, .7-y, .02)
FRONT = [(.735, 1.03), (1.265, 1.03), (1.265, 1.345), (1.045, 1.33), (.98, 1.295)]; BACK = [(1.345, 1.03), (2.065, 1.03), (2.03, 1.12), (1.93, 1.24), (1.80, 1.325), (1.70, 1.345), (1.345, 1.345)]
def slot(q, pts, r): return outline(q, pts)+r-r*2 if False else outline(q, pts)
def screen(x, y, half, low, high, lean, r=.07): # rounded window outline seen from the front
    q = np.column_stack([np.abs(x)-(half-lean*(y-low))+r, np.abs(y-(low+high)/2)-(high-low)/2+r]); return np.linalg.norm(np.maximum(q, 0), axis=1)+np.minimum(q.max(1), 0)-r
def openings(p, grow=0):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; s = np.minimum(outline(p[:, [2, 1]], FRONT), outline(p[:, [2, 1]], BACK))-grow; s = np.maximum(s, .40-x)
    f = np.maximum(screen(p[:, 0], y, .585, 1.03, 1.335, .28)-grow, z-1.12); b = np.maximum(screen(p[:, 0], y, .53, 1.045, 1.31, .32)-grow, 1.86-z); return np.minimum(s, np.minimum(f, b))
def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]]); d = blend(lower(p), cabin(p), .035)
    for z in (0, BASE): d = carve(d, drum(q, (.80, R+.01, z), .352, .36, 0, .02), .012); d = blend(d, np.maximum(np.maximum(ring(q, (wide(np.array([z]))[0]-.012+(.014 if z else -.008), R+.01, z), .362, .016), .24-p[:, 1]), -1), .016)
    inside = np.minimum(np.maximum(cabin(p)+.032, 1.0-p[:, 1]), block(p, (0, .72, 1.45), (.63, .32, .92), .06)); d = carve(d, inside, .006); d = carve(d, openings(p), .008)
    d = carve(d, block(p, (0, .625, -.80), (.33, .085, .10), .05), .02) # the mouth for the grille
    return d
def outer(p): return blend(lower(p), cabin(p), .035)
def onto(f, pts, n=None): # drops points onto a surface
    P = np.array(pts, float)
    for _ in range(12): g = gradient(f, P); P = P-(f(P)/((g**2).sum(1)+1e-9))[:, None]*g*.8
    return P
def line(pts, n=24): # evenly spaced along a broken line
    pts = np.array(pts, float); s = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]; t = np.linspace(0, s[-1], n); return np.column_stack([np.interp(t, s, pts[:, i]) for i in range(3)])
def seam(pts, r=.0032, n=26, f=outer, out=.0): P = onto(f, line(pts, n)); g = gradient(f, P); g /= np.linalg.norm(g, axis=1, keepdims=True); return tube(P+g*out, r, 5)

CHROME, DARK, STEEL, RUBBER = '#d9d7cf', '#12110f', '#b9b8b2', '#171614'
def make(level):
    fine = level == 0; sg = 24 if fine else 12; paint = [(surface(body, (0, .2, -.86), (.86, 1.5, 3.36), .0115 if fine else .02, goal=9000 if fine else 2300), '#ffffff')]
    glass = [(surface(lambda p: cabin(p)+.012, (0, .98, .3), (.8, 1.42, 2.6), .02 if fine else .035, goal=700 if fine else 260, keep=lambda m: openings(m, .012) < 0), '#ffffff')]
    chrome, trim, head, tail = [], [], [], []
    # bumpers: a blade that wraps around, with two overriders
    for z0, y, s, w, wrap in ((-.80, .43, 1, .70, .34), (3.33, .45, -1, .70, .34)):
        n = 25 if fine else 11; X = np.linspace(-1, 1, n)*(w+.02); z = z0+s*(.10*(np.abs(X)/w)**3+wrap*np.clip((np.abs(X)-w*.86)/(w*.16), 0, 1)**2); X = np.sign(X)*np.minimum(np.abs(X), w)
        path = np.column_stack([X, np.full(n, y), z]); chrome.append((tube(path, .062 if fine else .06, 8 if fine else 5, flat=1.), CHROME)); m = chrome[-1][0]; v, nn, i = m; v[:, 2] = z0+(v[:, 2]-z0)*1.; 
        for q in (-.27, .27): chrome.append((tube([(q, y-.085, z0+s*.0), (q, y-.03, z0-s*.055), (q, y+.05, z0-s*.055), (q, y+.115, z0-s*.005)], [.018, .028, .028, .016], 8 if fine else 5), CHROME))
        trim.append((crate((0, y+.02, z0+s*.12), (w*.8, .03, .06)), DARK))
    # grille: oval mouth with a frame, bars and a round badge
    a = np.linspace(0, 2*np.pi, 33 if fine else 17)[:-1]; oval = lambda s, z: np.column_stack([np.sign(np.cos(a))*np.abs(np.cos(a))**.6*.335*s, .625+np.sign(np.sin(a))*np.abs(np.sin(a))**.75*.09*s, np.full(len(a), z)+.05*(np.abs(np.cos(a))**2)]); chrome.append((tube(oval(1, -.775), .013, 6 if fine else 4, True), CHROME)); 
    trim.append((lathe([(0, 0), (.09, 0)], (0, .625, -.725), (0, 0, -1), 16), DARK)); v, n, i = trim[-1][0]; v[:, 0] *= 3.6
    for k in range(-2, 3): chrome.append((tube([(-.318+abs(k)*.012, .625+k*.031, -.735), (-.16, .625+k*.031, -.772), (.16, .625+k*.031, -.772), (.318-abs(k)*.012, .625+k*.031, -.735)], .0062, 5 if fine else 4), CHROME))
    if fine: chrome.append((lathe([(0, .02), (.03, .016), (.042, .006), (.045, 0)], (0, .625, -.782), (0, 0, -1), 20), CHROME)); chrome.append((lathe([(0, .024), (.027, .021)], (0, .625, -.782), (0, 0, -1), 16), '#7d2f28'))
    for s in (1, -1): # lamps
        c = np.array((s*.505, .715, -.70)); d = np.array((s*.05, -.02, -1.)); chrome.append((lathe([(.112, -.05), (.116, .0), (.108, .022), (.092, .026), (.088, .016)], c, d, sg), CHROME)); head.append((lathe([(0, .036), (.035, .034), (.065, .027), (.09, .012)], c, d, sg), '#ffffff'))
        chrome.append((lathe([(.036, -.03), (.036, .012), (.028, .014)], (s*.535, .535, -.725), d, 14 if fine else 8), CHROME)); trim.append((lathe([(0, .026), (.018, .023), (.029, .012)], (s*.535, .535, -.725), d, 14 if fine else 8), '#d98a3a'))
        e = np.array((s*.10, .05, 1.)); c = np.array((s*.548, .80, 3.105)); chrome.append((lathe([(.06, -.05), (.063, .0), (.052, .01)], c, e, 18 if fine else 10), CHROME)); tail.append((lathe([(0, .036), (.028, .032), (.052, .008)], c, e, 18 if fine else 10), '#ffffff')); c = np.array((s*.56, .675, 3.165)); chrome.append((lathe([(.042, -.05), (.044, 0), (.035, .008)], c, e, 14 if fine else 8), CHROME)); trim.append((lathe([(0, .026), (.02, .022), (.035, .006)], c, e, 14 if fine else 8), '#d98a3a'))
        # chrome line along the side, door handles, sill strip, mirror
        P = onto(outer, line([(s*.8, .745, .42), (s*.8, .735, 1.2), (s*.8, .74, 2.2), (s*.7, .745, 2.98)], 22 if fine else 9)); chrome.append((tube(P, .0085, 5 if fine else 4), CHROME))
        for z in (1.17, 1.92):
            P = onto(outer, [(s*.8, .855, z-.055), (s*.8, .855, z+.055)]); o = np.array([s*.03, 0, 0]); chrome.append((tube([P[0], P[0]+o, P[1]+o, P[1]+o*.4], .0085, 6 if fine else 4), CHROME))
        # chrome frames of the side windows
        for w in (FRONT, BACK): q = np.array(w); q = np.vstack([q, q[:1]]); P = onto(outer, line(np.column_stack([np.full(len(q), s*.62), q[:, 1], q[:, 0]]), 34 if fine else 15)[:-1]); chrome.append((tube(P, .0085, 5 if fine else 4, True), CHROME))
        if fine:
            P = onto(outer, [(s*.7, 1.03, .925), (s*.6, 1.32, .985)]); chrome.append((tube(P, .007, 5), CHROME)); P = onto(outer, [(s*.7, 1.03, 1.86), (s*.6, 1.28, 1.86)]); chrome.append((tube(P, .006, 5), CHROME))
        for path in ([(s*.8, .28, .56), (s*.8, .6, .55), (s*.76, 1.0, .555)], [(s*.8, .28, 1.305), (s*.8, .7, 1.305), (s*.66, 1.03, 1.305)], [(s*.8, .70, 2.12), (s*.8, .85, 2.17), (s*.7, 1.0, 2.13)], [(s*.8, .285, .56), (s*.8, .285, 1.9)], [(s*.8, .285, 1.9), (s*.8, .42, 1.985), (s*.8, .60, 2.07), (s*.8, .70, 2.12)]): trim.append((seam(path, n=22 if fine else 8), DARK))
        trim.append((seam([(s*.40, .8, -.60), (s*.46, .9, -.2), (s*.51, 1., .33)], n=24 if fine else 8), DARK)); trim.append((seam([(s*.47, 1.0, 2.62), (s*.45, .9, 2.95), (s*.40, .7, 3.24), (s*.36, .56, 3.27)], n=24 if fine else 8), DARK))
        # wheel wells
    for w, z, half, lo, hi in ((.585, 0, .8, 1.03, 1.335), (.53, 1, .8, 1.045, 1.31)): # rubber and chrome around the front and rear glass
        n, r, lean = 7 if fine else 3, .07, .28 if z == 0 else .32; P = []
        for cx, cy, a in ((1, 1, 0), (-1, 1, .5*np.pi), (-1, -1, np.pi), (1, -1, 1.5*np.pi)): # the same rounded outline that "screen" cut out
            for t in np.linspace(a, a+.5*np.pi, n): y = (lo+hi)/2+cy*((hi-lo)/2-r)+r*np.sin(t); P.append([cx*(w-lean*(y-lo)-r)+r*np.cos(t), y])
        P = np.array(P); P = np.concatenate([np.linspace(P[k], P[(k+1)%len(P)], 7 if (k+1)%n == 0 else 2)[:-1] for k in range(len(P))]) # the long sides follow the bend of the body
        Z = np.linspace(.1, 1.12, 300) if z == 0 else np.linspace(2.75, 1.86, 300); D = np.stack([outer(np.column_stack([P, np.full(len(P), q)])) for q in Z]); P = np.column_stack([P, Z[(D < 0).argmax(0)]]); chrome.append((tube(P, .010, 5 if fine else 4, True), CHROME)); g = P*1.; trim.append((tube(g*[.985, 1, 1]+[0, 0, 0], .013, 5 if fine else 4, True), DARK))
    trim.append((seam([(-.51, 1., .33), (0, 1., .30), (.51, 1., .33)], n=16 if fine else 6), DARK)); trim.append((seam([(-.40, .8, -.60), (0, .84, -.66), (.40, .8, -.60)], n=16 if fine else 6), DARK)); trim.append((seam([(-.47, 1.0, 2.62), (0, 1., 2.60), (.47, 1.0, 2.62)], n=16 if fine else 6), DARK)); trim.append((seam([(-.36, .56, 3.27), (0, .55, 3.3), (.36, .56, 3.27)], n=16 if fine else 6), DARK))
    P = onto(outer, line([(0, .86, -.62), (0, .95, 0), (0, 1., .26)], 16 if fine else 6)); chrome.append((tube(P, [.011]*(len(P)-1)+[.005], 5 if fine else 4), CHROME)) # strip on the bonnet
    v = onto(outer, [(0, .80, 3.2)])[0]; chrome.append((tube([v+[-.09, 0, .01], v+[-.05, .004, .03], v+[.05, .004, .03], v+[.09, 0, .01]], .011, 6 if fine else 4), CHROME))
    trim.append((crate((0, .63, 3.312), (.165, .055, .007)), '#141414')); trim.append((crate((0, .40, -.872), (.15, .04, .006)), '#141414'))
    # wheel, hub facing -x: tyre, painted rim, slots and a chrome cap
    q = 36 if fine else 18; t = [(.185, .062), (.20, .070), (.245, .073), (.278, .064), (.294, .042), (.30, .015), (.30, -.015), (.294, -.042), (.278, -.064), (.245, -.073), (.19, -.062)]; wheel = [(lathe(t[::-1], (0, 0, 0), (-1, 0, 0), q), RUBBER)]
    wheel.append((lathe([(.188, .064), (.180, .066), (.172, .040), (.150, .030), (.118, .046), (.098, .052)], (0, 0, 0), (-1, 0, 0), q), '#d6d0bd')); wheel.append((lathe([(.103, .048), (.100, .064), (.082, .078), (.05, .088), (.02, .092), (0, .092)], (0, 0, 0), (-1, 0, 0), q), CHROME)); wheel.append((lathe([(.19, -.05), (0, -.05)], (0, 0, 0), (-1, 0, 0), 12), DARK))
    if fine:
        for k in range(10): b = k/10*2*np.pi; wheel.append((lathe([(0, .002), (.013, .002)], (-.0365, np.cos(b)*.152, np.sin(b)*.152), (-1, 0, 0), 8), DARK))
    return dict(paint=paint, glass=glass, chrome=chrome, trim=trim, head=head, tail=tail, wheel=wheel)
if __name__ == '__main__':
    a, b = make(0), make(1); pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, 'tools/saloon.py')
