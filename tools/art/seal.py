"""The Seal: the dead city's own machines, still at their posts. Municipal civil-defence hardware in hazard paint (h y Y b,
a ramp from lit paint to its dark underside), black-and-paint warning bands, bare dark metal (m), and a red sweep lamp
(L its housing, E its glow, W the catchlight) on every one, the thing you learn to watch for. Each kind its own
silhouette: the watcher a searchlight on a tripod, the hound a low crawler, the lancer a stilt-walker with a rail, the
mortar a tracked tub with its tube, the Warden a gatehouse on legs."""
from sculpt import Canvas, check

PAINT, DARK, METAL = ('h', 'y', 'Y', 'b'), ('Y', 'b', 'm', 'm'), ('a', 'A', 'm', 'm')


def bands(c, x0, x1, y, h=2, step=3):
    """warning stripes, slanted, over whatever paint is there"""
    for yy in range(y, y + h):
        for x in range(x0, x1):
            if c.get(x, yy) in 'hyY' and ((x + yy) // step) % 2: c.put(x, yy, 'b')


def lens(c, cx, cy, r):
    c.ellipsoid(cx, cy, r + 1.2, r + 1.2, ('L', 'L', 'L', 'L'))
    c.ellipsoid(cx, cy, r, r, ('W', 'E', 'E', 'E'), cut=(0.93, 0.3, 0.0))


def watcher():
    c = Canvas(28, 32)
    for x1 in (5, 14, 23):                                          # tripod
        c.capsule(14, 18, x1, 30, 1.6, METAL, r1=1.2)
    c.box(11, 16, 17, 21, DARK, round_=1)                           # the mount
    c.box(4, 3, 24, 17, PAINT, bevel=2, round_=3)                   # the lamp housing
    c.box(6, 1.5, 22, 4, PAINT, round_=1.5)                         # its hood
    c.ink()
    bands(c, 5, 24, 14, 2)
    lens(c, 14, 9.5, 4.2)
    c.stamp(8, 7, ['WW', 'W'])
    c.stamp(5, 5, ['m', '.', 'm']); c.stamp(22, 5, ['m', '.', 'm'])  # bolts
    return check('watcher', c.rows())


def hound():
    c = Canvas(32, 22)
    for (x0, x1) in ((9, 5), (22, 26)):                               # far legs
        c.capsule(x0, 12, x1, 20, 1.5, METAL, r1=1.1)
    c.ellipsoid(15, 11, 11, 6, PAINT)                                 # the body
    c.box(5, 8, 25, 10, DARK, bevel=0)  if False else None
    for (x0, x1) in ((11, 8), (20, 24)):                              # near legs
        c.capsule(x0, 14, x1, 21, 1.7, METAL, r1=1.2)
    c.ellipsoid(25.5, 10, 5, 4.2, DARK)                               # the head
    c.ink()
    bands(c, 6, 21, 7, 3)
    lens(c, 27, 10, 2.1)
    c.stamp(8, 13, ['mmmm']); c.stamp(14, 4, ['h'])
    return check('hound', c.rows())


def lancer():
    c = Canvas(26, 42)
    c.capsule(10, 22, 7, 40, 1.6, METAL, r1=1.2)                       # stilts
    c.capsule(16, 22, 19, 40, 1.8, METAL, r1=1.3)
    c.box(7, 4, 19, 23, PAINT, bevel=1.6, round_=2)                    # the tall body
    c.capsule(18, 9, 25, 2, 1.3, METAL)                                 # the rail, up and forward
    c.box(20, 10, 23, 14, DARK, round_=1)                               # its coil
    c.ink()
    bands(c, 8, 19, 18, 2)
    bands(c, 8, 19, 6, 1, 2)
    lens(c, 13, 11, 2.6)
    c.stamp(24, 1, ['WE'])                                              # the rail's charged tip
    return check('lancer', c.rows())


def mortar():
    c = Canvas(32, 28)
    c.capsule(10, 13, 4, 2, 2.6, METAL, r1=2.2)                         # the tube, up and back
    c.box(2, 18, 30, 26, ('A', 'm', 'm', 'm'), round_=2)                # treads
    c.ellipsoid(16, 15, 11, 7, PAINT)                                   # the tub
    c.ink()
    for x in range(4, 30, 3): c.put(x, 24, 'a'); c.put(x, 21, 'a')      # tread plates
    bands(c, 6, 27, 16, 2)
    lens(c, 22, 12, 2.4)
    c.stamp(3, 1, ['.mm.', 'm..m'])                                     # the muzzle's mouth
    return check('mortar', c.rows())


def warden():
    c = Canvas(42, 40)
    c.capsule(14, 26, 11, 38, 3.0, METAL, r1=2.4)                       # legs
    c.capsule(28, 26, 31, 38, 3.0, METAL, r1=2.4)
    c.box(9, 36, 15, 39.5, DARK, round_=1); c.box(27, 36, 33, 39.5, DARK, round_=1)   # feet
    c.box(7, 8, 35, 28, PAINT, bevel=2.2, round_=4)                     # the gatehouse body
    c.box(11, 4, 31, 10, PAINT, round_=2)                               # its roof
    for sx in (5, 37):                                                   # shoulder lamp-pods
        c.ellipsoid(sx, 12, 5, 5, DARK)
    c.ink()
    bands(c, 8, 35, 23, 3)
    lens(c, 21, 15, 4.8)
    for sx in (5, 37): lens(c, sx, 12, 2.2)
    c.stamp(17, 11, ['WW', 'W'])
    c.stamp(10, 10, ['m.....................m'])
    c.stamp(13, 5, ['mmmmmmmmmmmmmmmm'])
    return check('warden', c.rows())


ALL = {'watcher': watcher, 'hound': hound, 'lancer': lancer, 'mortar': mortar, 'WARDEN': warden}

if __name__ == '__main__':
    import sys
    from preview import sheet
    pal = {'k': '#1a120c', 'h': '#fff0a0', 'y': '#e8b830', 'Y': '#a87a20', 'b': '#3a2a18', 'm': '#2a2620', 'a': '#8a8070', 'A': '#5a5448',
           'L': '#5a1a10', 'E': '#ff3a2a', 'W': '#ffd0c0'}
    sheet([f() for f in ALL.values()], pal, sys.argv[1])
