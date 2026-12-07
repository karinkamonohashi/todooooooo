# 相棒（顔25）の表情ちがいを作る：目と口だけドットで描きかえる → ts/faces.png（256×256 を横に並べる）
from PIL import Image
import json, os
here = os.path.dirname(os.path.abspath(__file__)); ts = os.path.join(here, '..', 'ts')
base = Image.open(os.path.join(ts, 'ui-atlas2.png')).convert('RGBA').crop((774, 258, 1030, 514))
INK, SKIN, BLUSH = (22, 28, 46, 255), (239, 225, 171, 255), (228, 150, 130, 255)
def clean(im):
    for (x0, x1, y0, y1) in [(137, 143, 145, 152), (170, 178, 136, 143), (154, 166, 145, 153)]:
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if im.getpixel((x, y))[:3] == INK[:3]: im.putpixel((x, y), SKIN)
    return im
def px(im, pts, c=INK):
    for (x, y) in pts: im.putpixel((x, y), c)
def eye_dot(cx, cy):  # いつもの目（5×6のまる）
    return [(x, y) for y in range(cy - 2, cy + 4) for x in range(cx - 2, cx + 3) if not ((y in (cy - 2, cy + 3)) and x in (cx - 2, cx + 2))]
def arc_up(cx, cy):  # ^ にっこり
    return [(cx - 2, cy + 1), (cx - 2, cy + 2), (cx - 1, cy), (cx - 1, cy + 1), (cx, cy - 1), (cx, cy), (cx + 1, cy), (cx + 1, cy + 1), (cx + 2, cy + 1), (cx + 2, cy + 2)]
def arc_down(cx, cy):  # ‿ ねむい・おだやか
    return [(cx - 2, cy), (cx - 1, cy + 1), (cx, cy + 1), (cx + 1, cy + 1), (cx + 2, cy), (cx - 1, cy + 2), (cx, cy + 2), (cx + 1, cy + 2)]
L, R, M = (140, 148), (173, 139), (160, 149)
def mouth_open():  # もとの口
    return [(164, 146), (165, 146)] + [(x, 147) for x in (155, 156, 157, 163, 164, 165)] + [(x, 148) for x in (155, 156, 157, 158, 162, 163, 164)] + [(x, 149) for x in range(156, 165)] + [(x, 150) for x in range(157, 164)] + [(x, 151) for x in range(157, 164)] + [(x, 152) for x in range(158, 163)]
def mouth_small():
    return [(158, 149), (159, 150), (160, 150), (161, 150), (162, 149)]
def mouth_o():
    return [(159, 148), (160, 148), (158, 149), (161, 149), (158, 150), (161, 150), (159, 151), (160, 151)]
def mouth_flat():
    return [(157, 150), (158, 150), (159, 149), (160, 149), (161, 150), (162, 150)]
def blush(im):
    px(im, [(x, y) for y in (153, 154) for x in range(134, 140)], BLUSH)
    px(im, [(x, y) for y in (145, 146) for x in range(176, 181)], BLUSH)
faces = {}
def make(name, eyes, mouth, extra=None):
    im = clean(base.copy())
    if eyes == 'dot': px(im, eye_dot(*L) + eye_dot(*R))
    if eyes == 'up': px(im, arc_up(*L) + arc_up(*R))
    if eyes == 'down': px(im, arc_down(*L) + arc_down(*R))
    if eyes == 'big': px(im, eye_dot(*L) + eye_dot(*R) + [(L[0] - 3, L[1]), (L[0] + 3, L[1]), (R[0] - 3, R[1]), (R[0] + 3, R[1])])
    px(im, mouth)
    if extra: extra(im)
    faces[name] = im
make('normal', 'dot', mouth_open())
make('smile', 'up', mouth_open())
make('calm', 'down', mouth_small())
make('wow', 'big', mouth_o())
make('worry', 'dot', mouth_flat(), lambda im: px(im, [(136, 143), (137, 143), (138, 142), (139, 142), (176, 133), (177, 133), (174, 134), (175, 134)]))
make('shy', 'up', mouth_small(), blush)
names = list(faces)
sheet = Image.new('RGBA', (256 * len(names), 256))
for i, n in enumerate(names): sheet.paste(faces[n], (256 * i, 0))
sheet.save(os.path.join(ts, 'faces.png'))
print(json.dumps(names))
