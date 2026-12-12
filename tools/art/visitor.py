"""The Visitor rig: a hovering one-eyed colony worker from the ship, its shell pale ship ceramic (bone, not metal),
veined with the team's light, one great eye, four short work-fins, and a tendril hanging under it that sways as it
drifts. 30 x 40 fine px; frames 0-4 (the tendril's sway, the fins' flutter); back: the eye turned away."""
import math
from sculpt import Canvas, check

W, H = 30, 40
SHELL, UNDER, TEAM = ('h', 'a', 'A', 'D'), ('A', 'D', 'm', 'm'), ('u', 't', 's', 'S')


def visitor(frame, back=False):
    c = Canvas(W, H)
    sway = [0, 1, 0, -1, 0][frame]
    flut = [0, 1, 0, 1, 0][frame]
    # the tendril, back to front from its tip, swinging more toward the tip
    pts = [(15 + sway * (i / 6) ** 1.5 * 3.5, 22 + i * 2.6) for i in range(7)]
    for i in range(6, 0, -1):
        (x0, y0), (x1, y1) = pts[i - 1], pts[i]
        c.capsule(x0, y0, x1, y1, 1.9 - i * 0.18, UNDER if i > 1 else SHELL)
    tx, ty = pts[6]
    c.ellipsoid(tx, ty + 0.5, 1.6, 1.6, TEAM)                                  # the glowing tip
    # the work-fins, two each side, back pair first
    for sx in (-1, 1):
        c.capsule(15 + sx * 7, 18.5, 15 + sx * 12.5, 22 + flut, 2.0, ('t', 's', 'S', 'S'), r1=0.9)
    c.ellipsoid(15, 19, 9.5, 3.4, UNDER)                                        # the underside skirt
    c.ellipsoid(15, 12.5, 12.5, 10, SHELL)                                      # the shell
    c.box(4, 15, 26, 19.5, SHELL, bevel=0) if False else None
    for sx in (-1, 1):                                                           # front fins
        c.capsule(15 + sx * 4.5, 20.5, 15 + sx * 8.5, 25.5 - flut, 2.1, TEAM, r1=1.0)
    c.ink()
    if not back:
        c.ellipsoid(15, 12.5, 6, 5.4, ('m', 'm', 'm', 'm'))                     # the eye's socket
        c.ellipsoid(15, 12.5, 4.8, 4.3, ('W', 'E', 'e', 'e'), cut=(0.9, 0.55, 0.1))   # the eye, lit from inside
        c.stamp(11, 9, ['..WW', '.WWW', '..W'])                                  # its catchlight
        c.stamp(12, 12, ['....kk', '...kmmk', '...kmmk', '....kk'])             # the pupil-lens
        for x, y in ((5, 9), (4, 12), (6, 15), (24, 9), (25, 12), (23, 15)): c.put(x, y, 't')   # veins of light in the shell
        c.stamp(7, 5, ['t..', '.t.', '..t'])
        c.stamp(20, 5, ['..t', '.t.', 't..'])
    else:
        c.stamp(13, 6, ['.tt.', 't..t', 't..t', '.tt.'])                         # the ship's mark on its back
        for x, y in ((6, 10), (8, 14), (22, 10), (20, 14), (14, 15), (15, 15)): c.put(x, y, 't')
    return check('visitor', c.rows())


if __name__ == '__main__':
    import sys
    from preview import sheet
    pal = {'k': '#120e10', 'h': '#fff4e0', 'a': '#d8ccb4', 'A': '#9a8e78', 'D': '#5a5044', 'm': '#2a2422',
           'u': '#c0fff4', 't': '#3ddbd9', 's': '#1e9a9a', 'S': '#145a60', 'e': '#1a6a70', 'E': '#7ff0e8', 'W': '#ffffff'}
    sheet([visitor(f) for f in range(5)] + [visitor(f, True) for f in range(2)], pal, sys.argv[1])
