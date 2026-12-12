"""Props: the supply crate (an army footlocker, stencilled, latched), the same shape as the vault's strongbox (its own
palette), the hauler (a six-wheeled tanker or ore cart, its cab lamp lit), a relay room's mast with its dish, and the
old frame: a dead rig on its back, the cords tying it."""
from sculpt import Canvas, check

BOX, LID = ('h', 'G', 'g', 'D'), ('h', 'h', 'G', 'g')


def crate(open_=False):
    c = Canvas(24, 20)
    c.box(1.5, 6.5, 22.5, 18.5, BOX, bevel=1.4, round_=1.5)              # the body
    if not open_:
        c.box(1, 3, 23, 8, LID, bevel=1.2, round_=1.5)                    # the lid
    else:
        c.box(2, 0.5, 22, 3.5, LID, round_=1)                             # the lid, thrown back
        c.box(3, 6, 21, 9, ('d', 'd', 'd', 'd'))                          # the dark inside
    c.ink()
    for x in (5, 18): c.stamp(x, 7 if not open_ else 9, ['m', 'm', 'm', 'm', 'm', 'm', 'm', 'm', 'm'][:10 if open_ else 11])   # the metal straps
    if not open_:
        c.stamp(10, 6, ['kmmmk', 'kmyyk', 'kmmmk'])                        # the latch, its light
    c.stamp(8, 12, ['y.y.yy.y'])                                          # the stencil
    c.stamp(8, 14, ['.yy.y.yy'])
    return check('crate', c.rows())


def hauler():
    c = Canvas(38, 20)
    for x in (6, 15, 30):                                                  # far wheels
        c.ellipsoid(x + 1, 15.5, 3, 3, ('o', 'm', 'm', 'm'))
    c.capsule(6, 8.5, 21, 8.5, 5.6, ('h', 't', 'T', 'D'))                  # the tank / the ore bin, a drum on its side
    c.box(25, 5, 36, 14, ('W', 'w', 'o', 'm'), bevel=1.3, round_=2)        # the cab
    c.box(2, 13, 35, 15.5, ('o', 'm', 'm', 'm'))                           # the chassis
    for x in (5, 14, 29):                                                  # near wheels
        c.ellipsoid(x, 16.5, 3.2, 3.2, ('w', 'o', 'm', 'm'))
    c.ink()
    c.stamp(27, 7, ['kkkkkk', 'kDDhDk', 'kkkkkk'])                        # the cab window
    c.stamp(35, 10, ['W'])                                                 # headlamp
    for x in (5, 14, 29): c.put(x, 16, 'W')                                # hubs
    for x in (8, 14, 20): c.stamp(x, 4, ['k'] * 10)                        # the drum's hoops
    return check('hauler', c.rows())


def relay():
    c = Canvas(16, 24)
    c.capsule(8, 6, 8, 21, 1.4, ('h', 'A', 'D', 'm'))                     # the mast
    for x1 in (3, 13): c.capsule(8, 15, x1, 22, 0.9, ('A', 'D', 'm', 'm'))   # its stays
    c.box(4, 20, 12, 23, ('A', 'D', 'm', 'm'), round_=1)                   # the footing
    c.ellipsoid(8, 5, 6, 3, ('h', 'A', 'D', 'm'), squash=0.5)             # the dish
    c.ink()
    c.stamp(7, 1, ['kWk', '.a.'])                                          # the beacon
    c.stamp(6, 4, ['aaaa'])                                                # the dish's lit rim
    return check('relay', c.rows())


def frame():
    c = Canvas(28, 14)
    c.capsule(4, 9, 1, 12, 1.5, ('a', 'A', 'm', 'm')); c.capsule(6, 10, 4, 13, 1.5, ('a', 'A', 'm', 'm'))   # legs in the air
    c.ellipsoid(13, 8, 8, 4.4, ('h', 'a', 'A', 'm'))                       # the torso on its back
    c.box(20, 4, 27, 11, ('h', 'a', 'A', 'm'), round_=2)                   # the helmet
    c.capsule(12, 4, 15, 1, 1.3, ('a', 'A', 'm', 'm'))                     # an arm up
    c.ink()
    c.stamp(22, 6, ['kkkk', 'kmmk'])                                       # the dead visor
    c.stamp(9, 6, ['1...1', '.1.1.', '..2..', '.2.2.', '2...2'])           # the cords across it
    return check('frame', c.rows())


ALL = {'CRATE': lambda: crate(False), 'CRATE_OPEN': lambda: crate(True), 'HAUL': hauler, 'relay': relay, 'FRAME': frame}

if __name__ == '__main__':
    import sys
    from preview import sheet
    pal = {'k': '#1a120c', 'h': '#b0b46a', 'G': '#6e7a44', 'g': '#4c5a40', 'D': '#2a3038', 'y': '#ffc840', 'd': '#140f0a', 'm': '#2a2620',
           't': '#7fc8ff', 'T': '#3a6a8a', 'w': '#8a8070', 'W': '#d8ccb0', 'o': '#5a5870', 'a': '#a89e88', 'A': '#6e6656', '1': '#d8a0ff', '2': '#d8a0ff'}
    sheet([f() for f in ALL.values()], pal, sys.argv[1])
