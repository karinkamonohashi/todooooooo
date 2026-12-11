#!/usr/bin/env python3
"""相棒の表情を作る（ドット絵）。

使い方: python3 tools/faces-gen.py <出力フォルダ>
  faces-new.png … 表情を横に並べた絵（1つ256×256。ts/faces.png と同じ形）
  sheet.png     … 見比べ用の一覧（名前つき）

もとの顔（ts/faces.png の1つ目）の目と口を消して、
大きめの目・口・まゆ・ほっぺ・涙などを、Tiny Swords と同じ線の色と太さで描き足す。
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

SRC = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)

INK = (22, 28, 46, 255)        # 線（Tiny Swords の輪郭と同じ）
SKIN = (239, 225, 171, 255)    # はだ
SHADE = (200, 168, 118, 255)   # はだの影
WHITE = (255, 252, 231, 255)
MOUTH = (120, 44, 52, 255)     # 口の中
TONGUE = (226, 112, 104, 255)
BLUSH = (236, 150, 128, 255)
BLUSH2 = (244, 182, 150, 255)
TEAR = (126, 196, 236, 255)
TEAR2 = (74, 140, 204, 255)
RED = (214, 64, 58, 255)
GOLD = (250, 212, 84, 255)
GLOOM = (110, 120, 170, 255)

C = {'#': INK, 'o': WHITE, 'r': MOUTH, 't': TONGUE, 'p': BLUSH, 'q': BLUSH2, 'b': TEAR, 'B': TEAR2, 'R': RED, 'y': GOLD, 'g': GLOOM, 's': SHADE}

base = Image.open(SRC / 'ts/faces.png').convert('RGBA').crop((0, 0, 256, 256))
# 目と口を消す（顔の中の線の色だけ、はだの色に）
px = base.load()
for y in range(134, 158):
    for x in range(132, 180):
        r, g, b, a = px[x, y]
        if a and (r + g + b < 200 or (r, g, b) == SHADE[:3] and y > 145):
            px[x, y] = SKIN

LE, RE, MO = (139, 153), (175, 146), (158, 160)  # 左目・右目・口のまんなか（顔は少し右を向いている）
S = 2  # 1マス＝2×2。Tiny Swords の線の太さ（2～3）に合わせ、遠くからでも表情が読める大きさ


def stamp(img, art, cx, cy, flip=False):
    rows = [r for r in art.strip('\n').split('\n')]
    h, w = len(rows), max(len(r) for r in rows)
    p = img.load()
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in C:
                x = cx - (w * S) // 2 + ((w - 1 - i) if flip else i) * S
                y = cy - (h * S) // 2 + j * S
                for a in range(S):
                    for b in range(S):
                        p[x + a, y + b] = C[ch]


def eyes(img, art, dy=0, art_r=None, mirror=True):
    stamp(img, art, LE[0], LE[1] + dy)
    stamp(img, art_r or art, RE[0], RE[1] + dy, flip=mirror and art_r is None)


E_DOT = """
.###.
#o###
#####
#####
.###."""
E_BIG = """
.####.
#oo###
#oo###
######
######
.####."""
E_HAPPY = """
.###.
##.##
#...#"""
E_CALM = """
#...#
##.##
.###."""
E_LINE = """
#####
#####"""
E_HALF = """
#####
#####
.###."""
E_GT = """
##...
.###.
...##
.###.
##..."""
E_STAR = """
..#..
..y..
#yyy#
.yyy.
.y.y."""
E_HEART = """
.R.R.
RRRRR
RRRRR
.RRR.
..R.."""
E_WHITE = """
.###.
#ooo#
#o#o#
#ooo#
.###."""

BROW_WORRY = """
......##
....##..
..##....
##......"""  # 左目のまゆ：内がわ（右）が上がる
BROW_ANGRY = """
##......
..##....
....##..
......##"""  # 内がわが下がる

M_SMILE = """
#.....#
.#...#.
..###.."""
M_OPEN = """
#######
#rrrrr#
.#ttt#.
..###.."""
M_BIG = """
#########
#rrrrrrr#
#rrrrrrr#
.#rtttr#.
..#####.."""
M_O = """
.###.
#rrr#
#rrr#
.###."""
M_SMALLO = """
.#.
#r#
.#."""
M_FROWN = """
..###..
.#...#.
#.....#"""
M_WAIL = """
..#####..
.#rrrrr#.
#rrrrrrr#
#rrtttrr#
#########"""
M_WAVY = """
.#...#...
#.#.#.#.#
...#...#."""
M_POUT = """
.###.
#...#"""
M_FLAT = """
#####"""
M_CAT = """
#..#..#
.##.##."""
M_SMIRK = """
......#
#....#.
.####.."""

BLUSH_ART = """
.qpq.
pqpqp
.qpq."""


def blush(img):
    stamp(img, BLUSH_ART, LE[0] - 1, LE[1] + 11)
    stamp(img, BLUSH_ART, RE[0] + 4, RE[1] + 12)


def tears(img, n=4):
    for (x, y) in (LE, RE):
        stamp(img, "\n".join(["b"] * n + ["B"]), x, y + 6 + n)


def sweat(img):
    stamp(img, """
..#..
.#b#.
#bbo#
#bbb#
.###.""", 206, 120)


def anger(img):
    stamp(img, """
.R...R.
RR...RR
.......
.......
RR...RR
.R...R.""", 212, 100)


def sparkles(img):
    for (x, y) in ((214, 96), (92, 66), (222, 150)):
        stamp(img, """
..y..
..y..
yyyyy
..y..
..y..""", x, y)


def zzz(img):
    stamp(img, """
####...........
...#...........
..#............
.#...#####.....
####....#......
.......#.......
......#####.###
.............#.
............###""", 216, 96)


def gloom(img):
    p = img.load()
    for x in range(144, 176, 5):
        for y in range(134, 141):
            if p[x, y][:3] == SKIN[:3]:
                p[x, y] = GLOOM


def heart(img):
    stamp(img, """
.RR.RR.
RRRRRRR
RRRRRRR
.RRRRR.
..RRR..
...R...""", 206, 96)


FACES = [
    ('normal', 'ふつう', lambda im: (eyes(im, E_DOT), stamp(im, M_SMILE, *MO))),
    ('smile', 'にっこり', lambda im: (eyes(im, E_HAPPY), stamp(im, M_OPEN, *MO))),
    ('joy', '大よろこび', lambda im: (eyes(im, E_HAPPY), stamp(im, M_BIG, MO[0], MO[1] + 2), blush(im), sparkles(im))),
    ('shy', 'てれ', lambda im: (eyes(im, E_HAPPY), stamp(im, M_WAVY, *MO), blush(im))),
    ('love', 'だいすき', lambda im: (eyes(im, E_HEART), stamp(im, M_OPEN, *MO), blush(im))),
    ('sparkle', 'キラキラ', lambda im: (eyes(im, E_STAR), stamp(im, M_OPEN, *MO), sparkles(im))),
    ('wow', 'びっくり', lambda im: (eyes(im, E_BIG), stamp(im, M_O, MO[0], MO[1] + 1))),
    ('shock', 'ガーン', lambda im: (gloom(im), eyes(im, E_WHITE), stamp(im, M_WAVY, MO[0], MO[1] + 1))),
    ('worry', 'こまった', lambda im: (eyes(im, BROW_WORRY, -12), eyes(im, E_DOT), stamp(im, M_WAVY, *MO), sweat(im))),
    ('sad', 'かなしい', lambda im: (eyes(im, BROW_WORRY, -12), eyes(im, E_DOT), stamp(im, M_FROWN, *MO))),
    ('cry', 'なき', lambda im: (eyes(im, E_GT), stamp(im, M_WAIL, MO[0], MO[1] + 1), tears(im, 7))),
    ('angry', 'ぷんすか', lambda im: (eyes(im, BROW_ANGRY, -12), eyes(im, E_DOT), stamp(im, M_POUT, *MO), anger(im))),
    ('smug', 'ふふん', lambda im: (eyes(im, E_HALF), stamp(im, M_SMIRK, *MO))),
    ('wink', 'ウインク', lambda im: (stamp(im, E_HAPPY, *LE), stamp(im, E_DOT, *RE), stamp(im, M_CAT, *MO))),
    ('calm', 'ほっこり', lambda im: (eyes(im, E_CALM), stamp(im, M_SMILE, *MO), blush(im))),
    ('sleepy', 'ねむい', lambda im: (eyes(im, E_LINE), stamp(im, M_SMALLO, *MO), zzz(im))),
    ('blank', 'ぽかん', lambda im: (eyes(im, E_DOT), stamp(im, M_FLAT, *MO))),
]

strip = Image.new('RGBA', (256 * len(FACES), 256))
for i, (key, name, f) in enumerate(FACES):
    im = base.copy(); f(im); strip.alpha_composite(im, (256 * i, 0))
strip.save(OUT / 'faces-new.png')

# 見比べ用：顔のまわりを切って3倍に
font = ImageFont.truetype(str(SRC / 'fonts/umeboshi_zatumemo.ttf'), 30)
CW, CH, cols = 330, 330, 5
rows = (len(FACES) + 1 + cols - 1) // cols
sheet = Image.new('RGBA', (CW * cols, CH * rows), (243, 231, 196, 255))
d = ImageDraw.Draw(sheet)
cells = [('before', 'いまの顔', None)] + FACES
for i, (key, name, f) in enumerate(cells):
    im = Image.open(SRC / 'ts/faces.png').convert('RGBA').crop((0, 0, 256, 256)) if f is None else strip.crop((256 * (i - 1), 0, 256 * i, 256))
    crop = im.crop((60, 40, 240, 200)).resize((180 * 3 // 2, 160 * 3 // 2), Image.NEAREST)
    x, y = (i % cols) * CW, (i // cols) * CH
    sheet.alpha_composite(crop, (x + (CW - crop.width) // 2, y + 20))
    d.text((x + CW // 2, y + CH - 40), name, fill=(74, 53, 39), font=font, anchor='mm')
sheet.save(OUT / 'sheet.png')
print('ok', len(FACES))
