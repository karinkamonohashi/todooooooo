#!/usr/bin/env python3
"""ジャンルの絵（ts/gicons.png）を作る：本（勉強）・ハート（健康）・ひつじ（その他）。64四方が3つ横に並ぶ。
本とハートは、ほかのアイコンと同じ色（Tiny Swords から拾った色）と、同じ太さの紺のふちで描く。
ひつじは島の羊（ts/sheep.png）の1枚目を、大きさはそのままで、足もとの影だけ消す。"""
import math, os
from PIL import Image
D = os.path.dirname(os.path.abspath(__file__)); TS = os.path.join(D, '..', 'ts')
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (255,)
INK, SHADOW = hx('#161c2e'), (7, 9, 14, 25)
WHITE, CREAM, TAN, BROWN = map(hx, ('#ffffff', '#efe1ab', '#c8a876', '#9b7d6f'))
RED, PINK, PEACH, PLUM, GRAPE = map(hx, ('#ef515c', '#f9856c', '#ffbc88', '#b45076', '#904e7c'))
BLUE, NAVY = map(hx, ('#4697ac', '#4a6982'))

def outline(px, r=2.3):
    """塗った所のまわりを、太さ2の紺でふちどる"""
    R = range(-3, 4); add = [(x + i, y + j) for (x, y) in px for i in R for j in R if i * i + j * j <= r * r]
    for p in add: px.setdefault(p, INK)
    return px

def paste(px, dy=0):
    im = Image.new('RGBA', (64, 64))
    for (x, y), c in px.items():
        if 0 <= x < 64 and 0 <= y + dy < 64: im.putpixel((x, y + dy), c)
    return im

def heart():
    px = {}
    inside = lambda x, y: (x * x + y * y - 1) ** 3 - x * x * y ** 3 <= 0
    for Y in range(64):
        for X in range(64):
            f = lambda dx=0, dy=0: inside((X + dx - 31.5) / 21.5, -(Y + dy - 34) / 21.5)
            if not f(): continue
            c = RED
            if not f(4, 5): c = PLUM            # 右下のかげ
            if not f(1.5, 2.5): c = GRAPE
            if not f(-3, -3.5) and c == RED: c = PINK  # 左上の光
            px[X, Y] = c
    for Y in range(64):  # つや：左の山に、ななめの光
        for X in range(64):
            u, v = X - 20, Y - 21; a, b = (u - v) / 1.414, (u + v) / 1.414
            if (a / 6.2) ** 2 + (b / 3.1) ** 2 <= 1 and (X, Y) in px: px[X, Y] = PEACH
            if ((a - .5) / 3.6) ** 2 + ((b + .2) / 1.6) ** 2 <= 1 and (X, Y) in px: px[X, Y] = WHITE
    return paste(outline(px))

def book():
    px = {}
    top = lambda t: 14 - 5.5 * math.sin(math.pi * min(1, t * 1.15) ** .8) + 3 * (1 - t)  # t=0 まんなか、1 外がわ
    for X in range(6, 58):
        t = abs(X - 31.5) / 25.5; y0 = round(top(t)); y1 = y0 + 32
        for Y in range(y0 + 5, y1 + 7): px[X, Y] = BLUE if X < 32 else NAVY   # 表紙
    for X in range(9, 55):
        t = abs(X - 31.5) / 25.5; y0 = round(top(t)); y1 = y0 + 32; left = X < 32
        for Y in range(y0, y1 + 1):
            c = CREAM
            if left and Y < y0 + 3: c = WHITE
            if left and X < 12: c = WHITE
            if not left and X > 51: c = TAN
            if t < .20: c = TAN                        # とじ目に向かって暗く
            if Y > y1 - 3: c = TAN if Y < y1 else BROWN  # 紙の厚み
            k = Y - y0
            if k in (9, 10, 16, 17, 23, 24) and .27 < t < (.78 if k < 20 else .6): c = BROWN  # 字の行
            px[X, Y] = c
        px[X, y0 - 1] = INK; px[X, y1 + 1] = INK; px[X, y1 + 2] = INK
    for X in (31, 32):
        for Y in range(round(top(0)) - 1, round(top(0)) + 40): px[X, Y] = INK
    for X in (7, 8, 55, 56):
        for Y in range(round(top(1)), round(top(1)) + 34):
            if X in (8, 55): px[X, Y] = INK
    return paste(outline(px))

def sheep():
    m = Image.open(os.path.join(TS, 'sheep.png')).convert('RGBA').crop((0, 0, 128, 128)); m.putalpha(m.getchannel('A').point(lambda a: 255 if a == 255 else 0)) # 影は半透明
    m = m.crop(m.getbbox()); im = Image.new('RGBA', (64, 64)); im.paste(m, ((64 - m.width) // 2, (64 - m.height) // 2)); return im

if __name__ == '__main__':
    out = Image.new('RGBA', (192, 64))
    for i, im in enumerate((book(), heart(), sheep())): out.paste(im, (i * 64, 0))
    out.save(os.path.join(TS, 'gicons.png'), optimize=True)
