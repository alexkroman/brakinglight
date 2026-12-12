"""A tiny toon sculptor for the game's sprites (Dead Cells' trick, done at pixel scale: simple 3D forms lit by a hard-
banded toon shader, no anti-aliasing, then details placed by hand).

A Canvas is a grid of palette letters ('.' clear). Forms are drawn back to front; each form shades its own pixels
from a surface normal it knows (an ellipsoid's dome, a capsule's cylinder, a box's bevel) against one key light from
the upper left and toward the viewer, banded into its ramp's tones. Then ink goes round the silhouette and along the
seams where a nearer form overlaps a farther one, and hand-drawn detail is stamped on top (stamp: rows of letters,
'.' leaves what's under it)."""
import math

L = (-0.5, -0.62, 0.6)
_n = math.sqrt(sum(v * v for v in L)); L = tuple(v / _n for v in L)


def band(n, ramp, cut=(0.82, 0.52, 0.22)):
    i = n[0] * L[0] + n[1] * L[1] + n[2] * L[2]
    for k, c in enumerate(cut):
        if i > c: return ramp[min(k, len(ramp) - 1)]
    return ramp[-1]


class Canvas:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.px = [['.'] * w for _ in range(h)]
        self.part = [[0] * w for _ in range(h)]   # which form each pixel belongs to (for seams)
        self.n = 0

    def put(self, x, y, ch, part=None):
        x, y = int(round(x)), int(round(y))
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[y][x] = ch
            if part is not None: self.part[y][x] = part

    def get(self, x, y):
        return self.px[y][x] if 0 <= x < self.w and 0 <= y < self.h else '.'

    def _form(self, test, ramp, cut, flat):
        self.n += 1
        for y in range(self.h):
            for x in range(self.w):
                n = test(x + 0.5, y + 0.5)
                if n is None: continue
                self.put(x, y, flat if flat else band(n, ramp, cut), self.n)
        return self.n

    def ellipsoid(self, cx, cy, rx, ry, ramp, cut=(0.82, 0.52, 0.22), flat=None, squash=1.0):
        def t(x, y):
            nx, ny = (x - cx) / rx, (y - cy) / ry
            d = nx * nx + ny * ny
            if d > 1: return None
            return (nx, ny, math.sqrt(max(0, 1 - d)) * squash)
        return self._form(t, ramp, cut, flat)

    def capsule(self, x0, y0, x1, y1, r, ramp, cut=(0.82, 0.52, 0.22), flat=None, r1=None):
        r1 = r if r1 is None else r1
        dx, dy = x1 - x0, y1 - y0; ll = dx * dx + dy * dy or 1
        def t(x, y):
            u = max(0, min(1, ((x - x0) * dx + (y - y0) * dy) / ll))
            px, py = x0 + dx * u, y0 + dy * u; rr = r + (r1 - r) * u
            ex, ey = (x - px) / rr, (y - py) / rr
            d = ex * ex + ey * ey
            if d > 1: return None
            return (ex, ey, math.sqrt(max(0, 1 - d)))
        return self._form(t, ramp, cut, flat)

    def box(self, x0, y0, x1, y1, ramp, bevel=1.0, cut=(0.82, 0.52, 0.22), flat=None, round_=0):
        def t(x, y):
            if not (x0 <= x <= x1 and y0 <= y <= y1): return None
            if round_:   # clip the corners
                for cx, cy in ((x0, y0), (x1, y0), (x0, y1), (x1, y1)):
                    if abs(x - cx) + abs(y - cy) < round_: return None
            nx = -0.7 if x - x0 < bevel else 0.7 if x1 - x < bevel else 0
            ny = -0.7 if y - y0 < bevel else 0.7 if y1 - y < bevel else 0
            nz = math.sqrt(max(0.05, 1 - nx * nx * 0.5 - ny * ny * 0.5))
            m = math.sqrt(nx * nx + ny * ny + nz * nz)
            return (nx / m, ny / m, nz / m)
        return self._form(t, ramp, cut, flat)

    def poly(self, pts, ramp, normal=(0, 0, 1), cut=(0.82, 0.52, 0.22), flat=None):
        def inside(x, y):
            c = False
            for i in range(len(pts)):
                (ax, ay), (bx, by) = pts[i], pts[i - 1]
                if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: c = not c
            return c
        return self._form(lambda x, y: normal if inside(x, y) else None, ramp, cut, flat)

    def stamp(self, x, y, rows, part=None):
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != '.': self.put(x + i, y + j, ch, part)

    def ink(self, seams=True, keep=''):
        """ink round the silhouette, and (seams) along the edge of a nearer form where it lies over a farther one"""
        src = [r[:] for r in self.px]; part = [r[:] for r in self.part]
        for y in range(self.h):
            for x in range(self.w):
                if src[y][x] != '.': continue
                for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    X, Y = x + dx, y + dy
                    if 0 <= X < self.w and 0 <= Y < self.h and src[Y][X] != '.' and src[Y][X] not in keep:
                        self.px[y][x] = 'k'; break
        if seams:
            for y in range(self.h):
                for x in range(self.w):
                    if src[y][x] in '.k' + keep: continue
                    p = part[y][x]
                    # a pixel of a farther form right beside a nearer one: the seam
                    for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        X, Y = x + dx, y + dy
                        if 0 <= X < self.w and 0 <= Y < self.h and part[Y][X] > p and src[Y][X] not in '.k' + keep and part[Y][X] not in self.noseam and p not in self.noseam:
                            self.px[y][x] = 'k'; break
        return self

    noseam = set()

    def rows(self):
        return [''.join(r) for r in self.px]


def check(name, rows):
    w = len(rows[0])
    assert all(len(r) == w for r in rows), (name, [len(r) for r in rows])
    assert w % 2 == 0 and len(rows) % 2 == 0, (name, w, len(rows))
    return rows
