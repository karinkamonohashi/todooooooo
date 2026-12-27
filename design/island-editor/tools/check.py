#!/usr/bin/env python3
"""島のチェックリストの空の箱（ts/check.png）を作る。
済みの箱は青いちびボタン（ui-tbtn-square-blue）に白い ✓。空の箱は、その同じ形を紙の色に塗りかえたもの（形がそろう）。
使い方：python3 tools/check.py"""
import json, pathlib
from PIL import Image
TS = pathlib.Path(__file__).resolve().parent.parent / 'ts'
hx = lambda s: tuple(int(s[i:i + 2], 16) for i in (0, 2, 4)) + (255,)
MAP = {'161c2e': '4a3527', '485884': '6b523d',   # 外の線・内の線：字と同じこげ茶
       'b6f5bf': 'f5ead0', '7dd5bc': 'd3bf9a',   # ふち：明るい所・かげ
       '41919d': 'dfcda8', '47829d': 'e6d7b5'}   # 中：紙より少しだけ暗く、へこんで見える
c = next(x for x in json.loads((TS / 'catalog.json').read_text(encoding='utf-8')) if x['id'] == 'ui-tbtn-square-blue')
a = c['anims']['idle']
im = Image.open(TS / (a['src'] + '.png')).convert('RGBA').crop((a['ox'], a['oy'], a['ox'] + 64, a['oy'] + 64)); p = im.load()
M = {hx(k): hx(v) for k, v in MAP.items()}
for y in range(64):
    for x in range(64):
        if p[x, y][3]: p[x, y] = M[p[x, y]]
im.save(TS / 'check.png', optimize=True)
