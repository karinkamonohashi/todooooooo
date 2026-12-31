#!/usr/bin/env python3
"""交流（人）と休み（相棒の寝顔）の絵から、うしろの青い旗をとって ts/gfaces.png を作る（160四方×2、絵は枠のまんなか）。

使い方：python3 tools/gfaces.py
"""
import pathlib
from PIL import Image
TS = pathlib.Path(__file__).resolve().parent.parent / 'ts'
INK = (0x16, 0x1c, 0x2e)
SRC = [('ui-atlas2', 1602, 297, '41919d 425062 487e8f 5cb3a3'), ('faces', 2870, 39, '688091 3e4052 5c6679 7fa4af')]
S, R = 160, 3  # R：体のふちの線の太さ

def cut(name, ox, oy, flag):
    im = Image.open(TS / f'{name}.png').convert('RGBA').crop((ox, oy, ox + S, oy + S)); p = im.load()
    flag = [tuple(int(h[i:i + 2], 16) for i in (0, 2, 4)) for h in flag.split()]
    near = lambda c, L: any(sum(abs(a - b) for a, b in zip(c, f)) < 14 for f in L)
    body = {(x, y) for x in range(S) for y in range(S) if p[x, y][3] > 0 and not near(p[x, y][:3], flag) and not near(p[x, y][:3], [INK])}
    comp = lambda pts, d8: _comp(pts, d8)
    body = max(comp(body | {(x, y) for x in range(S) for y in range(S) if p[x, y][3] > 0 and near(p[x, y][:3], [INK]) and _d(x, y, body, 1)}, 0), key=len)
    core = {q for q in body if not near(p[q][:3], [INK])}
    keep = {(x, y) for x in range(S) for y in range(S) if p[x, y][3] > 0 and not near(p[x, y][:3], flag) and ((x, y) in core or _d(x, y, core, R))}
    # 旗のふちの切れはし（線だけの細い出っぱり）を落とす：まわり8つのうち3つ以下しか残っていない線は消す
    for _ in range(3):
        keep -= {q for q in keep if q not in core and sum((q[0] + i, q[1] + j) in keep for i in (-1, 0, 1) for j in (-1, 0, 1)) - 1 <= 3}
    keep = max(comp(keep, 1), key=len)
    # 中の穴（線のかたまり）は元のまま残す
    out = Image.new('RGBA', (S, S)); o = out.load()
    x0, x1 = min(q[0] for q in keep), max(q[0] for q in keep); y0, y1 = min(q[1] for q in keep), max(q[1] for q in keep)
    dx, dy = (S - (x0 + x1 + 1)) // 2, (S - (y0 + y1 + 1)) // 2
    solid = keep | _holes(keep)
    for x, y in solid:
        c = p[x, y]; o[x + dx, y + dy] = c if c[3] and not near(c[:3], flag) else INK + (255,)
    print(name, x1 - x0 + 1, y1 - y0 + 1)
    return out

def _d(x, y, pts, r):
    return any((x + i, y + j) in pts for i in range(-r, r + 1) for j in range(-r, r + 1) if i * i + j * j <= r * r + 1)

def _comp(pts, d8):
    left, out = set(pts), []
    st = [(1, 0), (-1, 0), (0, 1), (0, -1)] + ([(1, 1), (1, -1), (-1, 1), (-1, -1)] if d8 else [])
    while left:
        q = [left.pop()]; c = set(q)
        while q:
            x, y = q.pop()
            for i, j in st:
                n = (x + i, y + j)
                if n in left: left.remove(n); c.add(n); q.append(n)
        out.append(c)
    return out

def _holes(keep):
    air = {(x, y) for x in range(-1, S + 1) for y in range(-1, S + 1)} - keep
    return set().union(*[c for c in _comp(air, 0) if (-1, -1) not in c] or [set()])

sheet = Image.new('RGBA', (S * 2, S))
for i, a in enumerate(SRC): sheet.paste(cut(*a), (i * S, 0))
sheet.save(TS / 'gfaces.png', optimize=True)
