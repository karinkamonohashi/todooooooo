#!/usr/bin/env python3
"""もらった相棒の顔（白い背景に横ならび）を、アプリの顔と同じドットにそろえて取りこむ。
使い方: python3 tools/faces-import.py <もとの絵> <出力フォルダ> <名前,名前,…>
髪・輪郭・背景の布は ts/faces.png の1枚目をそのまま使い、はだの中（目・口・ほっぺ・あせ）だけを写す。
"""
import sys
from collections import Counter, deque
from pathlib import Path
from PIL import Image
SRC = Path(__file__).resolve().parent.parent; OUT = Path(sys.argv[2]); OUT.mkdir(parents=True, exist_ok=True); NAMES = sys.argv[3].split(',')
INK, SKIN, SHADE = (22, 28, 46), (239, 225, 171), (200, 168, 118)
PAL = [INK, SKIN, SHADE, (255, 252, 231), (120, 44, 52), (226, 112, 104), (236, 162, 134)]
TEAR, MARK = (150, 196, 208), (196, 44, 62)  # なみだの青と、おこった印の赤（使う顔だけ）
base = Image.open(SRC / 'ts/faces.png').convert('RGBA').crop((0, 0, 256, 256)); bb = base.getbbox(); p = base.load()
for x0, y0, x1, y1 in ((134, 138, 147, 162), (166, 132, 185, 149), (152, 143, 170, 156)):  # もとの目・口と、目の下の影を消す
    for y in range(y0, y1):
        for x in range(x0, x1):
            if p[x, y][:3] in (INK, SHADE): p[x, y] = SKIN + (255,)
seen, q = {(160, 140)}, deque([(160, 140)])  # はだの中だけ
while q:
    x, y = q.popleft()
    for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
        if n not in seen and p[n][:3] in (SKIN, SHADE): seen.add(n); q.append(n)
im = Image.open(sys.argv[1]).convert('RGB'); s = im.load(); W, H = im.size
dark = lambda c: sum(c) < 330
n = len(NAMES)  # 同じ間かくで横に並んでいるとみて、切れ目のあたりで一番すいている列で分ける（顔どうしが触れていても分けられる）
cnt = [sum(dark(s[x, y]) for y in range(H)) for x in range(W)]
cut = [0] + [min(range(int(W * i / n) - 12, int(W * i / n) + 13), key=lambda x: cnt[x]) for i in range(1, n)] + [W]
runs = [(min(x for x in range(l, r) if cnt[x] > 2), max(x for x in range(l, r) if cnt[x] > 2) + 1) for l, r in zip(cut, cut[1:])]; print(runs)
near = lambda c: min(PAL, key=lambda k: sum((i - j) ** 2 for i, j in zip(c, k)))
for name, (x0, x1) in zip(NAMES, runs):
    ys = [y for y in range(H) if sum(dark(s[x, y]) for x in range(x0, x1)) > 2]; y0, y1 = ys[0], ys[-1] + 1
    fx, fy = (x1 - x0) / (bb[2] - bb[0]), (y1 - y0) / (bb[3] - bb[1]); out = base.copy(); o = out.load()
    if name == 'teary': PAL.append(TEAR)
    for (x, y) in seen:
        cx, cy = x0 + (x - bb[0] + .5) * fx, y0 + (y - bb[1] + .5) * fy
        k = Counter(near(s[min(W - 1, int(cx + i * fx / 3)), min(H - 1, int(cy + j * fy / 3))]) for i in (-1, 0, 1) for j in (-1, 0, 1))
        c = INK if k[INK] >= 4 else k.most_common(1)[0][0]
        edge = any((x + i, y + j) not in seen for i in (-2, -1, 0, 1, 2) for j in (-2, -1, 0, 1, 2))
        if edge or c == SHADE: continue  # 影はもとの絵のまま
        o[x, y] = (SKIN if c == SKIN and p[x, y][:3] == SKIN else p[x, y][:3] if c == SKIN else c) + (255,)
    if name == 'angry':  # 髪の上の、おこった印
        for x in range(150, 236):
            for y in range(60, 135):
                if (x, y) in seen or not p[x, y][3]: continue
                r, g, b = s[min(W - 1, int(x0 + (x - bb[0] + .5) * fx)), min(H - 1, int(y0 + (y - bb[1] + .5) * fy))]
                if r > 130 and r - g > 70 and r - b > 50: o[x, y] = MARK + (255,)
    if TEAR in PAL: PAL.remove(TEAR)
    BIG = PAL[3:]; col = {t for t in seen if o[t][:3] in BIG}  # 線のふちに出た、にじんだ赤や白：小さいかたまりは線かはだにもどす
    while col:
        g, st = [], [col.pop()]
        while st:
            x, y = st.pop(); g.append((x, y))
            for t in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if t in col and (o[t][:3] == PAL[4]) == (o[x, y][:3] == PAL[4]): col.remove(t); st.append(t)
        if len(g) < 7:
            for t in g:
                near8 = sum(o[t[0] + i, t[1] + j][:3] == INK for i in (-1, 0, 1) for j in (-1, 0, 1))
                o[t] = INK + (255,) if o[t][:3] == PAL[4] and near8 >= 2 else p[t]
    left = {t for t in seen if o[t][:3] == INK}  # 1〜2ドットだけのゴミは消す（もとの絵のぼやけ）
    while left:
        g, st = [], [left.pop()]
        while st:
            x, y = st.pop(); g.append((x, y))
            for i in (-1, 0, 1):
                for j in (-1, 0, 1):
                    if (x + i, y + j) in left: left.remove((x + i, y + j)); st.append((x + i, y + j))
        if len(g) < 3:
            for t in g: o[t] = p[t]
    lips = [t for t in seen if o[t][:3] == PAL[4]]  # 口をあけていない顔に残った、にじんだ赤は線にする
    if len(lips) < 12:
        for t in lips: o[t] = INK + (255,)
    for t in seen:  # ほっぺの色が、まゆより上に出ていたら消す
        if t[1] < 133 and o[t][:3] == PAL[6]: o[t] = p[t]
    if name == 'panic':  # 小さくあいた口は、中をぬる
        for y in range(146, 154):
            xs = [x for x in range(148, 172) if o[x, y][:3] == INK]
            for x in range(xs[0], xs[-1]) if xs else []:
                if o[x, y][:3] != INK: o[x, y] = PAL[5] + (255,)
    def put(x, y, rows):  # 小さい所だけ、手でドットを置く（k 線・t なみだ・w 光・s はだ）
        for j, r in enumerate(rows):
            for i, ch in enumerate(r):
                if ch != '.': o[x + i, y + j] = {'k': INK, 't': TEAR, 'w': PAL[3], 's': SKIN}[ch] + (255,)
    red2ink = lambda xs, ys: [o.__setitem__((x, y), INK + (255,)) for x in xs for y in ys if o[x, y][:3] == PAL[4]]
    if name == 'content':
        for x in range(178, 185):
            for y in range(135, 141):
                if (x, y) in seen: o[x, y] = p[x, y]
    if name == 'angry': red2ink(range(160, 182), range(138, 148))
    if name == 'uneasy':
        red2ink(range(150, 170), range(155, 170)); put(133, 158, ['..k..', '.kwk.', 'kwwwk', 'kwttk', '.kkk.'])
    if name == 'teary':
        put(133, 147, ['.tt.', 'twwt', 'twwt', '.tt.']); put(134, 157, ['.t.', 'twt', 'twt', '.t.'])
        put(173, 141, ['.tt.', 'twwt', 'twwt', '.tt.']); put(178, 150, ['.t.', 'twt', 'twt', '.t.'])
    out.save(OUT / f'{name}.png')
