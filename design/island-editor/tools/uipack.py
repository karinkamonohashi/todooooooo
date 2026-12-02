"""ts/ui/*.png を数枚のまとめ画像（ts/ui-atlasN.png）にして、catalog.json の参照を座標つきに書きかえる。
（claude.ai のページは1つに入れられるファイル数に上限があるため）
使い方: python3 uipack.py <ts フォルダ>   ※ uiprep.py のあとに実行"""
import sys, os, json, shutil
from PIL import Image
TS = sys.argv[1]; UI = os.path.join(TS, 'ui'); P = 2; MAXW = 2048; MAXH = 2048
cat = json.load(open(os.path.join(TS, 'catalog.json')))
srcs = set()
for c in cat:
    if c.get('kind') != 'ui': continue
    for a in c['anims'].values(): srcs.add(a['src'])
    if 'slice' in c: srcs.add(c['slice']['src'])
    if 'bar' in c: srcs.add(c['bar']['src'])
ims = {s: Image.open(os.path.join(TS, s + '.png')).convert('RGBA') for s in srcs}
order = sorted(srcs, key=lambda s: (-ims[s].height, -ims[s].width))
atlases, pos = [], {}
cur = None
def new():
    global cur; cur = {'img': Image.new('RGBA', (MAXW, MAXH)), 'x': 0, 'y': 0, 'rh': 0, 'h': 0}; atlases.append(cur)
new()
for s in order:
    im = ims[s]; w, h = im.width + P, im.height + P
    if cur['x'] + w > MAXW: cur['x'] = 0; cur['y'] += cur['rh']; cur['rh'] = 0
    if cur['y'] + h > MAXH: new()
    cur['img'].paste(im, (cur['x'], cur['y'])); pos[s] = (len(atlases), cur['x'], cur['y'])
    cur['x'] += w; cur['rh'] = max(cur['rh'], h); cur['h'] = max(cur['h'], cur['y'] + h)
for i, a in enumerate(atlases, 1):
    a['img'].crop((0, 0, MAXW, a['h'])).save(os.path.join(TS, f'ui-atlas{i}.png'), optimize=True)
def ref(s): n, x, y = pos[s]; return f'ui-atlas{n}', x, y
for c in cat:
    if c.get('kind') != 'ui': continue
    for a in c['anims'].values(): a['src'], a['ox'], a['oy'] = ref(a['src'])
    if 'slice' in c:
        sl = c['slice']; sl['src'], ox, oy = ref(sl['src'])
        sl['cx'] = [[x + ox, w] for x, w in sl['cx']]; sl['cy'] = [[y + oy, h] for y, h in sl['cy']]
    if 'bar' in c: b = c['bar']; b['src'], b['ox'], b['oy'] = ref(b['src'])
json.dump(cat, open(os.path.join(TS, 'catalog.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
shutil.rmtree(UI)
print('atlases', len(atlases), [a['h'] for a in atlases], 'images', len(srcs))
