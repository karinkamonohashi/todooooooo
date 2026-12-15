#!/usr/bin/env python3
"""相棒の表情を作る（ドット絵）。

使い方: python3 tools/faces-gen.py <出力フォルダ>
  faces-new.png … 表情を横に並べた絵（1つ256×256。ts/faces.png と同じ形）
  sheet.png     … 見比べ用の一覧（名前つき）

もとの絵（ts/faces.png の6つ）の描き方にそろえる：
- 目は光なしのまっ黒な丸（5×6）。手前の目は左下、奥の目は右上で、これで右ななめを向いて見える
- もとの絵の目の右下の影（クマに見える）は消す
- 線は1ドット、口はもとの笑い口と同じく太め
- まゆは手前の目だけ（奥のまゆは髪にかくれる）
- ほっぺはサーモン色の平たい四角
もとの6つの顔はそのまま使い、足りない表情を同じ部品・同じ場所で足す。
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

ORIG = Image.open(SRC / 'ts/faces.png').convert('RGBA')
BLUSH0 = (228, 150, 130, 255)  # もとの絵のほっぺ
C.update({'p': BLUSH0})
BOXES = [(135, 140, 146, 154), (168, 134, 179, 145), (152, 143, 169, 156)]  # 手前の目・奥の目・口（線だけ消す）


def orig(k):
    return ORIG.crop((256 * k, 0, 256 * k + 256, 256))


base = orig(0)
px = base.load()
for (x0, y0, x1, y1) in BOXES:
    for y in range(y0, y1):
        for x in range(x0, x1):
            if px[x, y] == INK:
                px[x, y] = SKIN

NE, FE, MO = (140, 149), (173, 140), (160, 149)  # 手前の目・奥の目・口の中心（もとの絵と同じ）


def stamp(img, art, cx, cy):
    rows = art.strip('\n').split('\n')
    h, w = len(rows), max(len(r) for r in rows)
    p = img.load()
    for j, row in enumerate(rows):
        for i, ch in enumerate(row):
            if ch in C:
                p[cx - w // 2 + i, cy - h // 2 + j] = C[ch]


def mirror(art):
    rows = art.strip('\n').split('\n'); w = max(len(r) for r in rows)
    return '\n'.join(r.ljust(w, '.')[::-1] for r in rows)


E = {  # もとの絵の目
 'dot': """
.###.
#####
#####
#####
#####
.###.""",
 'big': """
.###.
#####
#######
#####
#####
.###.""",
 'happy': """
..#..
.###.
##.##
#...#""",
 'closed': """
#...#
.###.
.###.""",
 'small': """
.##.
####
####
.##.""",
 'line': """
#####""",
 'half': """
#####
#####
.###.""",
 'heart': """
##.##
#####
#####
.###.
..#..""",
 'star': """
..#..
.###.
#####
.###.
.#.#.""",
 'cry': """
#....
.##..
...##
.##..
#....""",
}
E['big'] = """
..###..
.#####.
#######
.#####.
.#####.
..###.."""


def eyes(img, k, k2=None, dy=0):
    a = E[k]; b = E[k2 or k]
    stamp(img, a, NE[0], NE[1] + dy)
    stamp(img, b if k != 'cry' else mirror(b), FE[0], FE[1] + dy)


def recolor(art, ch):
    return art.replace('#', ch)


BROW = {  # 手前の目だけ。もとの「こまった」と同じ2段の線
 'worry': """
..##
##..""",
 'angry': """
##..
..##""",
}


def brow(img, k):
    stamp(img, BROW[k], NE[0] - 1, NE[1] - 6)


M = {
 'smile': None,  # もとの絵の口をそのまま使う
 'open': """
#########
#rrrrrrr#
.#rrrrr#.
..#####..""",
 'big': """
###########
#rrrrrrrrr#
#rrrtttrrr#
.#rrtttrr#.
..#######..""",
 'o': """
.##.
#..#
#..#
.##.""",
 'u': """
#...#
.###.""",
 'n': """
.###.
#...#""",
 'tiny': """
.##.
#..#""",
 'wail': """
.#####.
#rrrrr#
#rrttr#
.#####.""",
 'flat': """
####""",
 'smirk': """
.....#
#...#.
.###..""",
 'cat': """
#.#.#
.#.#.""",
 'wavy': """
.#...#.
#.#.#.#""",
 'dot': """
##
##""",
}


def mouth(img, k, dy=0):
    if k == 'smile':
        copy(img, 0, BOXES[2], INK)
    else:
        stamp(img, M[k], MO[0], MO[1] + dy)


def copy(img, k, box, color):
    src = orig(k).load(); p = img.load()
    x0, y0, x1, y1 = box
    for y in range(y0, y1):
        for x in range(x0, x1):
            if src[x, y] == color:
                p[x, y] = color


def blush(img):  # もとの「てれ」のほっぺ
    copy(img, 5, (120, 130, 200, 170), BLUSH0)


def tears(img):
    for (x, y) in ((NE[0], NE[1] + 3), (FE[0], FE[1] + 3)):
        stamp(img, "b\nb\nb\nb\nb\nb\nB", x, y + 3)


def sweat(img):
    stamp(img, """
..#..
.#b#.
#bbb#
#bbb#
.###.""", 186, 146)


def anger(img):
    stamp(img, """
RR.RR
R...R
.....
R...R
RR.RR""", 190, 128)


def sparkles(img):
    for (x, y) in ((122, 132), (192, 128)):
        stamp(img, """
..y..
.yyy.
yyyyy
.yyy.
..y..""", x, y)


def zzz(img):
    stamp(img, """
oooo.....
..o......
.o.......
oooo.ooo.
......o..
.....ooo.""", 190, 128)


def gloom(img):
    p = img.load()
    for x in range(141, 170, 3):
        for y in range(130, 135):
            if p[x, y][:3] in (SKIN[:3], SHADE[:3]):
                p[x, y] = GLOOM


def noshade(im):  # 目の下の影（クマに見える）を消す
    p = im.load()
    for (x0, y0, x1, y1) in ((136, 146, 150, 161), (170, 139, 184, 148)):
        for y in range(y0, y1):
            for x in range(x0, x1):
                if p[x, y] == SHADE:
                    p[x, y] = SKIN


def keep(k):  # もとの顔をそのまま
    return lambda im: im.paste(orig(k), (0, 0))


FACES = [
    ('normal', 'ふつう', keep(0)),
    ('smile', 'にっこり', keep(1)),
    ('joy', '大よろこび', lambda im: (eyes(im, 'happy'), mouth(im, 'big'), blush(im))),
    ('shy', 'てれ', keep(5)),
    ('love', 'だいすき', lambda im: (eyes(im, 'heart'), recolor_eyes(im), mouth(im, 'open'), blush(im))),
    ('sparkle', 'キラキラ', lambda im: (eyes(im, 'big'), mouth(im, 'open'), sparkles(im))),
    ('wow', 'びっくり', keep(3)),
    ('shock', 'ガーン', lambda im: (gloom(im), eyes(im, 'small'), mouth(im, 'wavy', 1))),
    ('worry', 'こまった', keep(4)),
    ('sad', 'かなしい', lambda im: (brow(im, 'worry'), eyes(im, 'dot', dy=1), mouth(im, 'n', 1))),
    ('cry', 'なき', lambda im: (eyes(im, 'cry'), mouth(im, 'wail'), tears(im))),
    ('angry', 'ぷんすか', lambda im: (brow(im, 'angry'), eyes(im, 'dot', dy=1), mouth(im, 'n', 1), anger(im))),
    ('smug', 'ふふん', lambda im: (eyes(im, 'half', dy=1), mouth(im, 'smirk'))),
    ('wink', 'ウインク', lambda im: (stamp(im, E['happy'], *NE), stamp(im, E['dot'], *FE), mouth(im, 'smile'))),
    ('calm', 'ほっこり', keep(2)),
    ('sleepy', 'ねむい', lambda im: (eyes(im, 'line', dy=1), mouth(im, 'tiny'), zzz(im))),
    ('blank', 'ぽかん', lambda im: (eyes(im, 'small'), mouth(im, 'flat'))),
]


def recolor_eyes(im):  # ハートの目は赤
    p = im.load()
    for (cx, cy) in (NE, FE):
        for y in range(cy - 3, cy + 3):
            for x in range(cx - 3, cx + 4):
                if p[x, y] == INK:
                    p[x, y] = RED

strip = Image.new('RGBA', (256 * len(FACES), 256))
for i, (key, name, f) in enumerate(FACES):
    im = base.copy(); f(im); noshade(im); strip.alpha_composite(im, (256 * i, 0))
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
