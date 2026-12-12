"""Writes src/client/render/art.js: the sculpted sprites (rig.py, visitor.py, seal.py, props.py) over the hand-drawn
ones already in it (loot, remnants, decor), which are kept as they are. Run from this folder: python3 gen.py"""
import re, os
import rig, visitor, seal, props

OUT = os.path.join(os.path.dirname(__file__), '../../src/client/render/art.js')
src = open(OUT).read()
head = src[:src.index('export const ART = {')]
art = {m.group(1): re.findall(r"'([^']*)'", m.group(2)) for m in re.finditer(r"\n  (\w+): \[\n(.*?)\n  \],", src, re.S)}
for k in ('VISITOR', 'VTAIL', 'RAIDER'): art.pop(k, None)
new = {}
for f in range(5):
    new[f'RIG{f}'] = rig.human(f); new[f'RIGB{f}'] = rig.human(f, True)
    new[f'VIS{f}'] = visitor.visitor(f); new[f'VISB{f}'] = visitor.visitor(f, True)
for k, fn in {**seal.ALL, **props.ALL}.items(): new[k] = fn()
art = {**new, **{k: v for k, v in art.items() if k not in new}}
body = ''.join(f"  {k}: [\n" + ''.join(f"    '{r}',\n" for r in rows) + "  ],\n" for k, rows in art.items())
open(OUT, 'w').write(head + 'export const ART = {\n' + body + '};\n')
print(len(art), 'sprites')
