"""Sculpts the scooter: pressed-steel body with a leg shield, round cowls and a long seat. python tools/scooter.py models/scooter.bin"""
import sys; from pathlib import Path; sys.path.insert(0, str(Path(__file__).parent))
from sculpt import *
F, B, R = -.60, .55, .20
def shield(p):
    x, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]; mid = -.365-.115*np.clip((y-.28)/.62, 0, 1)-.05*np.clip((.42-y)/.16, 0, 1)**2*-1+.55*x**2; half = np.interp(y, [.26, .40, .62, .82, .90], [.20, .285, .275, .235, .17]); d = np.maximum(np.abs(z-mid)-.009, x-half); d = np.maximum(d, np.maximum(.25-y, y-.885)); return np.minimum(d*.85, 1)
def body(p):
    q = np.column_stack([np.abs(p[:, 0]), p[:, 1:]]); d = ball(q, (0, .50, .50), (.165, .20, .43)); d = blend(d, ball(q, (.155, .435, .50), (.125, .185, .315)), .035); d = blend(d, block(q, (0, .60, .36), (.10, .075, .24), .06), .06); d = blend(d, rod(q, (0, .29, .02), (0, .50, .22), .10, .11), .08)
    d = blend(d, block(q, (0, .275, -.13), (.205, .014, .27), .012), .05); d = blend(d, shield(p), .035); d = blend(d, rod(q, (0, .93, -.475), (0, .36, -.575), .042, .036), .03)
    d = carve(d, drum(q, (0, R, B), .235, .075, 0, .02), .012); fender = ball(q, (0, .285, F+.015), (.088, .185, .265)); fender = carve(fender, ball(q, (0, .27, F+.015), (.074, .172, .252)), .004); fender = carve(fender, .235-q[:, 1]-.12*np.clip(q[:, 2]-F, 0, 1), .006); d = blend(d, fender, .008)
    return blend(d, ball(q, (0, .965, -.465), (.082, .062, .105)), .03)
def make(level):
    fine = level == 0; paint = [(surface(body, (0, .1, -.95), (.36, 1.06, 1.0), .0085 if fine else .013, goal=3600 if fine else 1000), '#ffffff')]; rest = []; g = 16 if fine else 10; k = 7 if fine else 4; CH, DK, GR = '#cbc8be', '#1a1917', '#8f8d86'
    seat = lambda p: block(p, (0, .725, .40), (.135, .045, .33), .043)-.012*np.cos((p[:, 2]-.40)*9.5); rest.append((surface(seat, (0, .62, 0), (.2, .82, .8), .012 if fine else .022, goal=420 if fine else 160), '#4a2f22')); rest.append((tube([(0, .672, .07), (.125, .675, .09), (.128, .678, .40), (.12, .675, .71), (0, .672, .735), (-.12, .675, .71), (-.128, .678, .40), (-.125, .675, .09)], .008, k, True), CH))
    for z, w in ((F, .042), (B, .045)):
        t = [(.105, -w*.8), (.135, -w), (.175, -w*.92), (.195, -w*.5), (.20, 0), (.195, w*.5), (.175, w*.92), (.135, w), (.105, w*.8)]; rest.append((lathe(t, (0, R, z), (1, 0, 0), 26 if fine else 14), DK))
        for s in (1, -1): rest.append((lathe([(.108, w*.75), (.10, w*.55), (.06, w*.7), (.05, w*1.15), (0, w*1.15)], (0, R, z), (s, 0, 0), g), '#c8c4b6'))
    for s in (1, -1):
        rest.append((tube([(s*.06, .985, -.455), (s*.20, 1.0, -.43), (s*.27, 1.0, -.40)], .013, k), CH)); rest.append((tube([(s*.25, 1.0, -.41), (s*.355, .997, -.36)], .0185, k+1), DK)); rest.append((tube([(s*.21, 1.0, -.452), (s*.27, .995, -.462), (s*.335, .985, -.425)], .006, 5 if fine else 4), CH))
        rest.append((tube([(s*.085, .292, .10), (s*.085, .292, -.34)], .007, 4), GR)); rest.append((tube([(s*.16, .292, .08), (s*.16, .292, -.34)], .007, 4), GR)); rest.append((tube([(s*.27, .55, .27), (s*.288, .47, .5), (s*.262, .42, .75)], .006, 4), CH))
    y = np.linspace(.27, .88, 14 if fine else 7); half = np.interp(y, [.26, .40, .62, .82, .90], [.20, .285, .275, .235, .17]); mid = -.365-.115*np.clip((y-.28)/.62, 0, 1)+.05*np.clip((.42-y)/.16, 0, 1)**2+.55*half**2; L = np.column_stack([half, y, mid]); rest.append((tube(np.vstack([L, L[::-1]*[-1, 1, 1]]), .0095, k), CH))
    d = (0, -.03, -1.); rest.append((lathe([(.064, -.04), (.067, 0), (.060, .012)], (0, .972, -.55), d, g), CH)); rest.append((lathe([(0, .028), (.03, .024), (.058, .008)], (0, .972, -.55), d, g), '#f3ecd4'))
    rest.append((surface(lambda p: ball(p, (0, .70, -.462), (.05, .085, .035)), (0, .6, -.52), (.08, .8, -.41), .012, goal=110 if fine else 40), '#ffffff')); rest.append((crate((0, .70, -.4985), (.02, .045, .004)), GR))
    rest.append((lathe([(.032, -.03), (.034, 0), (.027, .006)], (0, .545, .915), (0, .1, 1), g), CH)); rest.append((lathe([(0, .02), (.02, .016), (.027, .004)], (0, .545, .915), (0, .1, 1), g), '#a32a1f')); rest.append((tube([(-.10, .20, .42), (-.115, .165, .62), (-.12, .17, .82)], [.022, .034, .026], k+1), GR)); rest.append((tube([(.11, .27, .12), (.13, .14, .16), (.18, .03, .20)], .010, 5), GR))
    if fine: rest.append((tube([(0, .80, -.52), (.0, .80, -.52+.001), (0, .52, -.585)], .006, 4), CH)); [rest.append((crate((s*.279, .455, .50+i*.045), (.003, .035, .006)), DK)) for s in (1, -1) for i in range(-3, 4)]
    return dict(paint=paint, rest=rest)
if __name__ == '__main__':
    a, b = make(0), make(1); pack(sys.argv[1], {k: [a[k], b[k]] for k in a}, 'tools/scooter.py')
