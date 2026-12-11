#!/usr/bin/env python3
"""顔を描く道具（tools/face-draw.tpl.html）に、目と口を消した顔の絵を入れて1つのHTMLにする。

使い方: python3 tools/face-draw-build.py <出力ファイル.html>
絵（Tiny Swords）はリポジトリに入れないので、ここで ts/faces.png から作って埋めこむ。
"""
import sys, base64, io
from pathlib import Path
from PIL import Image

SRC = Path(__file__).resolve().parent.parent
INK, SKIN, SHADE = (22, 28, 46, 255), (239, 225, 171, 255), (200, 168, 118, 255)


def b64(im):
    f = io.BytesIO(); im.save(f, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(f.getvalue()).decode()


o = Image.open(SRC / 'ts/faces.png').convert('RGBA').crop((0, 0, 256, 256))
base = o.copy(); p = base.load()
for (x0, y0, x1, y1) in [(135, 140, 146, 154), (168, 134, 179, 145), (152, 143, 169, 156)]:
    for y in range(y0, y1):
        for x in range(x0, x1):
            if p[x, y] == INK:
                p[x, y] = SKIN
for im in (base, o):  # 目の下の影（クマに見える）を消す
    q = im.load()
    for (x0, y0, x1, y1) in ((136, 146, 150, 161), (170, 139, 184, 148)):
        for y in range(y0, y1):
            for x in range(x0, x1):
                if q[x, y] == SHADE:
                    q[x, y] = SKIN
s = (SRC / 'tools/face-draw.tpl.html').read_text()
Path(sys.argv[1]).write_text(s.replace('%%BASE%%', b64(base)).replace('%%GHOST%%', b64(o)))
print('ok')
