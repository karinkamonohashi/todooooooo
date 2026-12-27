#!/usr/bin/env python3
"""島のチェックリストの箱（ts/check.png）を作る：空・済み。64四方が2つ横に並ぶ。
紙に描いた箱に見えるように、点の大きさ2・こげ茶の細い線・かどは丸く、線は少しだけゆらす。
済みは、まったく同じ箱の上に、筆で書いたような青緑の ✓ を重ねる。
使い方：python3 tools/check.py（絵を見比べる時は、catalog.json はそのままで ts/check.png だけ変わる）"""
import os
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__))
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
N = 32  # 32×32の点を、2倍にして64四方に
A, B = 3, 28  # 箱の線の通り道（26点＝表示で52）
# 線のゆらぎ：各辺で、1点だけ内がわへずれる所（はじめ, おわり）
WOB = {'top': (14, 20), 'bottom': (7, 12), 'left': (15, 21), 'right': (9, 14)}

def box(style):
    ink, soft, fill, dent = {'a': ('#4a3527', '#4a3527', '#e3d3b2', '#d3bf9a'),   # 少しへこんだ箱
                             'b': ('#4a3527', '#4a3527', '#e9dbbb', None),        # 線と、ほんのり色（これを使う）
                             'c': ('#6b4f3a', '#8a6d52', '#e6d7b7', None)}[style]  # うすい茶の二重の線
    g = {}
    w = lambda side, t: 1 if WOB[side][0] <= t <= WOB[side][1] else 0
    if fill:
        for y in range(A + 1, B):
            for x in range(A + 1, B): g[x, y] = hx(fill)
    if dent:  # 上と左の内がわに、うすいかげ
        for t in range(A + 1, B):
            for k in (1, 2): g[t, A + w('top', t) + k] = hx(dent)
            g[A + w('left', t) + 1, t] = hx(dent)
    for t in range(A + 2, B - 1):
        for side, p, q in (('top', (t, A + w('top', t)), (t, A)), ('bottom', (t, B - w('bottom', t)), (t, B)), ('left', (A + w('left', t), t), (A, t)), ('right', (B - w('right', t), t), (B, t))):
            if q != p: g.pop(q, None)
            g[p] = hx(ink)
    for x, y in ((A + 1, A + 1), (B - 1, A + 1), (A + 1, B - 1), (B - 1, B - 1)): g[x, y] = hx(ink)  # かどは1点けずる
    if style == 'c':
        for t in range(A + 3, B - 2): g[t, B - w('bottom', t) - 1] = hx(soft); g[B - w('right', t) - 1, t] = hx(soft)
    return g

def tick(g):
    """筆の ✓：書きはじめは細く、折れる所で太く、はらいで細くなる"""
    ink, dark = hx('#2f7c80'), hx('#245e66'); px = {}
    def stroke(p, q, r0, r1):
        n = 60
        for i in range(n + 1):
            t = i / n; bend = 1.1 * t * (1 - t) * 4 if q[0] > 20 else 0
            cx, cy, r = p[0] + (q[0] - p[0]) * t - bend * .6, p[1] + (q[1] - p[1]) * t - bend * .4 * -1, r0 + (r1 - r0) * t
            for y in range(N):
                for x in range(N):
                    if (x - cx) ** 2 + (y - cy) ** 2 <= r * r: px[x, y] = ink
    stroke((9, 15), (14, 22), 1.3, 2.1); stroke((14, 22), (28, 5), 2.1, .8)
    for (x, y) in list(px):  # 下がわのふちだけ、墨がたまったように少し濃く
        if (x, y + 1) not in px and x < 21: px[x, y] = dark
    g.update(px); return g

def draw(g):
    im = Image.new('RGBA', (N, N))
    for p, c in g.items(): im.putpixel(p, c)
    return im.resize((N * 2, N * 2), Image.NEAREST)

def sheet(style):
    out = Image.new('RGBA', (128, 64)); out.paste(draw(box(style)), (0, 0)); out.paste(draw(tick(box(style))), (64, 0)); return out

if __name__ == '__main__':
    sheet('b').save(os.path.join(D, '..', 'ts', 'check.png'), optimize=True)
