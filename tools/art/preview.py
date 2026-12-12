"""Quick look at sculpted rows: each letter its palette colour, scaled up, on a ground swatch (not the game's
lighting pass: that is sprites.js's light(); this is for checking shapes and tones while drawing)."""
from PIL import Image


def hx(h): h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def sheet(items, pal, path, z=8, bg='#3f3a34', pad=4):
    W = sum(len(r[0]) + pad for r in items) + pad
    H = max(len(r) for r in items) + 2 * pad
    im = Image.new('RGB', (W, H), hx(bg))
    x = pad
    for rows in items:
        p = pal if isinstance(pal, dict) else pal(rows)
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch in p and p[ch]: im.putpixel((x + i, pad + j), hx(p[ch]))
        x += len(rows[0]) + pad
    im.resize((W * z, H * z), Image.NEAREST).save(path)
