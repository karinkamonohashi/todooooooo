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
        if a and (r + g + b < 200 or (r, g, b) == SHADE[:3] and (y > 145 or x > 168)):
            px[x, y] = SKIN

LE, RE, MO = (141, 151), (165, 147), (154, 158)  # 左目（手前）・右目（奥）・口。顔の明るいところの中
K = 0.17  # 顔のかたむき：右へ行くほど上がる（右目が左目より4上）。口やまゆもこの角度にそろえる


def stamp(img, art, cx, cy, flip=False, tilt=True):
    rows = art.strip('\n').split('\n')
    h, w = len(rows), max(len(r) for r in rows)
    p = img.load()
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in C:
                ii = (w - 1 - i) if flip else i
                x = cx - w // 2 + ii
                y = cy - h // 2 + j - (round(K * (ii - w // 2)) if tilt else 0)
                p[x, y] = C[ch]


# 目：手前（左）は少し大きく、奥（右）は少しせまく。光（白）は両目とも左上で、同じ方を見る
EYES = {
 'dot': ("""
.###.
#oo##
#oo##
#####
#####
.###.""", """
.##.
#o##
#o##
####
####
.##."""),
 'big': ("""
.####.
#oo###
#oo###
######
######
######
.####.""", """
.###.
#o###
#o###
#####
#####
#####
.###."""),
 'happy': ("""
..###..
.##.##.
##...##
#.....#""", """
.###.
##.##
#...#
#...#"""),
 'calm': ("""
#.....#
##...##
.##.##.
..###..""", """
#...#
#...#
##.##
.###."""),
 'line': ("""
######
######""", """
#####
#####"""),
 'half': ("""
#######
.#####.
..###..""", """
######
.####.
..##.."""),
 'gt': ("""
##....
.###..
...###
.###..
##....""", """
....##
..###.
###...
..###.
....##"""),
 'star': ("""
...#...
..#y#..
##yyy##
#yyyyy#
.#yyy#.
#y#.#y#
##...##""", """
..#..
.#y#.
#yyy#
.#y#.
#y.y#
#...#"""),
 'heart': ("""
.##.##.
#RR#RR#
#RRRRR#
.#RRR#.
..#R#..
...#...""", """
.#.#.
#R#R#
#RRR#
.#R#.
..#.."""),
 'white': ("""
.####.
#oooo#
#o##o#
#o##o#
#oooo#
.####.""", """
.###.
#ooo#
#o#o#
#o#o#
#ooo#
.###."""),
}


def eyes(img, k, dy=0):
    n, f = EYES[k]
    stamp(img, n, LE[0], LE[1] + dy, tilt=False)
    stamp(img, f, RE[0], RE[1] + dy, tilt=False)


def brows(img, art):  # 手前のまゆを art、奥は左右反対
    stamp(img, art, LE[0], LE[1] - 8)
    stamp(img, art[:], RE[0] + 1, RE[1] - 8, flip=True)


BROW_WORRY = """
.....###
..###...
###....."""  # 内がわ（鼻の方）が上がる
BROW_ANGRY = """
###.....
..###...
.....###"""

M = {
 'smile': """
##.....##
.##...##.
..#####..""",
 'open': """
#########
#rrrrrrr#
.#rrrrr#.
..#ttt#..
...###...""",
 'big': """
###########
#rrrrrrrrr#
#rrrrrrrrr#
.#rrtttrr#.
..#ttttt#..
...#####...""",
 'o': """
.###.
#rrr#
#rrr#
#rrr#
.###.""",
 'smallo': """
.##.
#rr#
.##.""",
 'frown': """
...###...
.##...##.
##.....##""",
 'wail': """
...#####...
..#rrrrr#..
.#rrrrrrr#.
#rrrtttrrr#
###########""",
 'wavy': """
.#...#...#.
#.#.#.#.#.#
...#...#...""",
 'pout': """
.####.
##..##""",
 'flat': """
######
######""",
 'cat': """
#...#...#
##.###.##
.###.###.""",
 'smirk': """
.......##
##....##.
.######..""",
}


def mouth(img, k, dy=0):
    stamp(img, M[k], MO[0], MO[1] + dy)


BLUSH_N = """
.qqqqq.
qpppppq
.qqqqq."""
BLUSH_F = """
.qqq.
qpppq
.qqq."""


def blush(img):
    stamp(img, BLUSH_N, LE[0] - 3, LE[1] + 8)
    stamp(img, BLUSH_F, RE[0] + 4, RE[1] + 8)


def tears(img, n=7):
    for (x, y) in ((LE[0] - 1, LE[1] + 4), (RE[0] + 1, RE[1] + 4)):
        stamp(img, "\n".join(["bb"] * n + ["BB"]), x, y + n // 2, tilt=False)


# まわりの記号は、顔を切り出した窓（104～212, 100～200）の中に入る場所に
def sweat(img):
    stamp(img, """
...#...
..#b#..
.#bbb#.
#bbbob#
#bbbbb#
.#####.""", 196, 132, tilt=False)


def anger(img):
    stamp(img, """
.RR..RR.
RRR..RRR
........
........
RRR..RRR
.RR..RR.""", 196, 116, tilt=False)


def sparkles(img):
    for (x, y) in ((118, 116), (198, 118), (204, 168)):
        stamp(img, """
..y..
..y..
yyyyy
..y..
..y..""", x, y, tilt=False)


def zzz(img):
    stamp(img, """
######.......
....#........
..##.........
.#.....####..
######...#...
........#....
.......####..""", 194, 118, tilt=False)


def gloom(img):
    p = img.load()
    for x in range(134, 174, 4):
        for y in range(139, 146):
            y2 = y - round(K * (x - 160))
            if p[x, y2][:3] == SKIN[:3]:
                p[x, y2] = GLOOM


FACES = [
    ('normal', 'ふつう', lambda im: (eyes(im, 'dot'), mouth(im, 'smile'))),
    ('smile', 'にっこり', lambda im: (eyes(im, 'happy'), mouth(im, 'open'))),
    ('joy', '大よろこび', lambda im: (eyes(im, 'happy'), mouth(im, 'big', 1), blush(im), sparkles(im))),
    ('shy', 'てれ', lambda im: (eyes(im, 'happy'), mouth(im, 'wavy'), blush(im))),
    ('love', 'だいすき', lambda im: (eyes(im, 'heart'), mouth(im, 'open'), blush(im))),
    ('sparkle', 'キラキラ', lambda im: (eyes(im, 'star'), mouth(im, 'open'), sparkles(im))),
    ('wow', 'びっくり', lambda im: (eyes(im, 'big'), mouth(im, 'o', 1))),
    ('shock', 'ガーン', lambda im: (gloom(im), eyes(im, 'white'), mouth(im, 'wavy', 1))),
    ('worry', 'こまった', lambda im: (brows(im, BROW_WORRY), eyes(im, 'dot'), mouth(im, 'wavy'), sweat(im))),
    ('sad', 'かなしい', lambda im: (brows(im, BROW_WORRY), eyes(im, 'dot'), mouth(im, 'frown'))),
    ('cry', 'なき', lambda im: (eyes(im, 'gt'), mouth(im, 'wail', 1), tears(im))),
    ('angry', 'ぷんすか', lambda im: (brows(im, BROW_ANGRY), eyes(im, 'dot'), mouth(im, 'pout'), anger(im))),
    ('smug', 'ふふん', lambda im: (eyes(im, 'half'), mouth(im, 'smirk'))),
    ('wink', 'ウインク', lambda im: (stamp(im, EYES['happy'][0], *LE, tilt=False), stamp(im, EYES['dot'][1], *RE, tilt=False), mouth(im, 'cat'))),
    ('calm', 'ほっこり', lambda im: (eyes(im, 'calm'), mouth(im, 'smile'), blush(im))),
    ('sleepy', 'ねむい', lambda im: (eyes(im, 'line'), mouth(im, 'smallo'), zzz(im))),
    ('blank', 'ぽかん', lambda im: (eyes(im, 'dot'), mouth(im, 'flat'))),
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
