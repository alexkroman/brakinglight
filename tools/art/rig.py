"""The human war rig: a leftover combat frame in faded khaki, patched and stencilled, its team's pennant on a whip
antenna and the brake lamp on its pack (the game's name: a red light that says a rig is linked and working).
Facing right; flipped in the game for the left. 30 x 38 fine px; frames 0 (standing) and 1-4 (walking); back: seen
from behind (walking away), the pack and its lamp toward you."""
import math
from sculpt import Canvas, check

W, H = 30, 38
METAL, FAR, TEAM, TEAMFAR, PACK = ('h', 'a', 'A', 'D'), ('a', 'A', 'D', 'm'), ('u', 't', 's', 'S'), ('t', 's', 'S', 'S'), ('a', 'A', 'D', 'm')

# where the feet are in each frame: (near dx, near lift, far dx, far lift)
STRIDE = [(0, 0, 0, 0), (4, 0, -3, 1), (1, 3, -1, 0), (-3, 1, 4, 0), (-1, 0, 1, 3)]


def leg(c, hx, hy, dx, lift, ramp, near):
    fx, fy = hx + dx, 35 - lift
    kx, ky = (hx + fx) / 2 + 1.2 + lift * 0.6, (hy + fy) / 2 - lift * 0.5
    c.capsule(hx, hy, kx, ky, 2.3, ramp, r1=2.0)       # thigh
    c.capsule(kx, ky, fx, fy - 1, 2.0, ramp, r1=1.6)   # shin
    c.ellipsoid(kx + 0.3, ky, 1.6, 1.4, ramp if near else ramp, cut=(0.7, 0.4, 0.1))   # knee pad
    c.box(fx - 2.2, fy - 1.5, fx + 3.0, fy + 1.4, ramp, round_=1.2)   # boot


def pennant(c, frame):
    # a flag off the antenna at x 7, streaming back (left) and narrowing to its tail, a wave travelling down it
    ph = frame * 1.25
    for i in range(8):
        x = 6 - i
        k = i / 7
        mid = 4.2 + math.sin(ph - i * 0.85) * 1.1 * k + k * 0.8
        half = 2.3 * (1 - k * 0.55)
        slope = math.cos(ph - i * 0.85)              # facing the light or turned away from it
        for y in range(int(mid - half + 0.5), int(mid + half + 0.5)):
            v = (y + 0.5 - (mid - half)) / (2 * half)
            ch = 'u' if v < 0.25 else 't' if v < 0.6 else 's' if v < 0.9 else 'S'
            if slope < -0.35: ch = {'u': 't', 't': 's', 's': 'S', 'S': 'S'}[ch]
            c.put(x, y, ch, 1)
    c.n = 1


def human(frame, back=False):
    c = Canvas(W, H); c.noseam = {1}
    pennant(c, frame)
    for y in range(2, 14): c.put(7, y, 'm')                        # the whip antenna
    nd, nl, fd, fl = STRIDE[frame]
    leg(c, 13.5, 27.5, fd, fl, FAR, False)                          # far leg
    c.capsule(10.5, 18, 9.5, 24, 1.7, FAR, r1=1.5)                   # far arm
    if not back:
        c.box(3.5, 13, 10.5, 23.5, PACK, round_=1.5)                 # the pack, on the rig's back
        c.box(4.5, 11.5, 9.5, 13.5, ('A', 'D', 'm', 'm'))            # its lid
    c.ellipsoid(11, 16, 3.6, 3.0, TEAMFAR)                           # far pauldron
    c.box(11, 24.5, 19.5, 28, ('A', 'D', 'm', 'm'), round_=1)        # hips
    leg(c, 17.0, 27.5, nd, nl, METAL, True)                          # near leg
    c.ellipsoid(15.5, 21, 5.6, 4.6, FAR)                             # abdomen
    c.box(10.5, 14.5, 20.5, 21.5, METAL, bevel=1.5, round_=2)        # chest plate
    c.box(11.5, 23.5, 19.5, 25.5, ('m', 'm', 'm', 'm'))              # belt
    if back:
        c.box(10.5, 13.5, 19.5, 24, PACK, round_=1.5)                # the pack, toward you
        c.box(11.5, 12, 18.5, 14, ('A', 'D', 'm', 'm'))
    c.box(11.5, 4.5, 22.5, 13.5, METAL, bevel=1.6, round_=3)         # helmet
    c.box(12.5, 3.5, 19.5, 5, ('h', 'a', 'A', 'D'), round_=1)        # its crest
    c.ellipsoid(21, 16.5, 4.8, 3.4, TEAM)                            # near pauldron, two plates
    c.ellipsoid(21.5, 15, 4.2, 2.8, TEAM)
    c.capsule(21.5, 18, 22.5, 24, 1.9, METAL, r1=1.7)                # near arm
    c.ellipsoid(22.6, 25, 1.9, 1.7, ('a', 'A', 'D', 'm'))            # fist
    c.ink()
    # hand-placed detail
    if not back:
        c.stamp(15, 7, ['kkkkkkkkk', 'eeeeEEWWk', 'eeeeeEEek', 'kkkkkkkkk'])   # the visor slit, its glow and catchlight
        c.stamp(14, 17, ['kkkk', 'kcCk', 'kcck', 'kkkk'])                       # link core in its socket
        c.stamp(3, 14, ['k', 'R', 'r', 'r', 'R', 'k'])                      # the brake-light bar down the pack's back edge
        c.stamp(19, 15, ['nnn'])                                           # stencil stripe on the pauldron
        c.stamp(12, 15, ['x']); c.stamp(19, 20, ['xx']); c.stamp(13, 11, ['x'])                    # chipped paint, rust
        c.stamp(6, 20, ['n.n'])                                             # rivets on the pack
    else:
        c.stamp(11, 15, ['kkkkkkkk', 'RRrrrrRR', 'kkkkkkkk'])               # the brake-light bar across the pack
        c.stamp(13, 19, ['nnnn'])                                           # pack stencil
        c.stamp(14, 21, ['x'])
        c.stamp(12, 8, ['..x'])
    c.put(7, 1, 'R'); c.put(7, 0, 'k'); c.put(6, 1, 'k'); c.put(8, 1, 'k')   # the antenna's tip light
    return check('human', c.rows())


if __name__ == '__main__':
    import sys; sys.path.insert(0, '.')
    from preview import sheet
    pal = {'k': '#1a120c', 'h': '#f0e6c8', 'a': '#b8ae8a', 'A': '#7e7658', 'D': '#4a4434', 'm': '#2a2620',
           'u': '#ffc0b0', 't': '#ff8a7a', 's': '#ff5c5c', 'S': '#8a2a2a', 'e': '#3a1a14', 'E': '#ffb070', 'W': '#fff0d0',
           'c': '#ff7a5a', 'C': '#ffd0a0', 'R': '#ff2a1a', 'r': '#ffd0b0', 'n': '#e8e0c8', 'x': '#9a5a30'}
    sheet([human(f) for f in range(5)] + [human(f, True) for f in range(5)], pal, sys.argv[1] if len(sys.argv) > 1 else 'rig.png')
