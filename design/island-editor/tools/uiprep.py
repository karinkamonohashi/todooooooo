"""Tiny Swords の UI 部品を ts/ui/ に入れ、catalog.json に足す。
使い方: python3 uiprep.py <FreePack の 'Tiny Swords (Free Pack)' フォルダ> <'Tiny Swords (Update 010)' フォルダ> <ts フォルダ>"""
import sys, os, json, shutil
from PIL import Image
FP, UP, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
F = os.path.join(FP, 'UI Elements', 'UI Elements')
S = os.path.join(FP, 'UI Elements', 'UI Banners from the store page')
U = os.path.join(UP, 'UI')
os.makedirs(os.path.join(OUT, 'ui'), exist_ok=True)
cat = [c for c in json.load(open(os.path.join(OUT, 'catalog.json'))) if c.get('kind') != 'ui']
COL = ['blue', 'red', 'yellow', 'purple', 'black']
JP = {'blue': '青', 'red': '赤', 'yellow': '黄', 'purple': '紫', 'black': '黒'}
used = set()

def copy(src, name):
    shutil.copy(src, os.path.join(OUT, 'ui', name + '.png')); used.add(src); return 'ui/' + name

def cells(xs):
    return [list(x) for x in xs]

def nine(im, cx, cy, W, H, stretch=False):
    """3x3（または3x1）のピースを、W×H に組み立てた見本画像を作る（真ん中は並べる）"""
    out = Image.new('RGBA', (W, H))
    xs = [(0, cx[0][1]), (cx[0][1], W - cx[0][1] - cx[2][1]), (W - cx[2][1], cx[2][1])]
    ys = [(0, cy[0][1]), (cy[0][1], H - cy[0][1] - cy[-1][1]), (H - cy[-1][1], cy[-1][1])] if len(cy) == 3 else [(0, H)]
    for j, (dy, dh) in enumerate(ys):
        for i, (dx, dw) in enumerate(xs):
            sx, sw = cx[i]; sy, sh = cy[j]
            piece = im.crop((sx, sy, sx + sw, sy + sh))
            if dw <= 0 or dh <= 0: continue
            if stretch and (i == 1 or j == 1 or len(cy) == 1):
                p = piece.resize((dw if i == 1 else sw, dh if (j == 1 or len(cy) == 1) else sh), Image.NEAREST)
                p = p.crop((0, 0, dw, dh)); out.paste(p, (dx, dy), p); continue
            for ty in range(dy, dy + dh, sh):
                for tx in range(dx, dx + dw, sw):
                    p = piece.crop((0, 0, min(sw, dx + dw - tx), min(sh, dy + dh - ty)))
                    out.paste(p, (tx, ty), p)
    return out

def add(id, g, label, src, **kw):
    im = Image.open(src).convert('RGBA')
    e = {'id': id, 'g': g, 'label': label, 'kind': 'ui', 'layer': 'sky', 'def': 'idle', 'pause': 0}
    if 'slice' in kw:
        cx, cy, W, H = kw.pop('slice')
        sheet = copy(src, id + '-sheet') if not kw.get('share') else kw.pop('share')
        pv = nine(im, cx, cy, W, H, id in ('ui-paper', 'ui-paper-sp', 'ui-slots') or id.startswith(('ui2-carved', 'ui2-btn'))); pv.save(os.path.join(OUT, 'ui', id + '.png'))
        e.update(fw=W, fh=H, slice={'src': sheet, 'cx': cells(cx), 'cy': cells(cy)}, anims={'idle': {'src': 'ui/' + id, 'n': 1, 'fps': 8, 'row': 0}})
    else:
        e.update(fw=im.width, fh=im.height, anims={'idle': {'src': copy(src, id), 'n': 1, 'fps': 8, 'row': 0}})
    kw.pop('share', None); e.update(kw); e['foot'] = e['fh']; e['top'] = 0
    cat.append(e); return e

C64 = [(0, 64), (128, 64), (256, 64)]
C128 = [(0, 128), (192, 64), (320, 128)]
C3 = [(0, 64), (64, 64), (128, 64)]
# 紙と板
add('ui-paper', 'UI・紙と板', '紙', f'{F}/Papers/RegularPaper.png', slice=(C64, C64, 320, 192), text=1)
add('ui-paper-sp', 'UI・紙と板', '紙（特別・黒）', f'{F}/Papers/SpecialPaper.png', slice=(C64, C64, 320, 192), text=1, tc='#f3e7c4')
add('ui-wood', 'UI・紙と板', '木の板', f'{F}/Wood Table/WoodTable.png', slice=(C128, C128, 384, 320), text=1, tc='#fff4dc')
add('ui-wood-slot', 'UI・紙と板', '木の板のマス', f'{F}/Wood Table/WoodTable_Slots.png')
add('ui-banner', 'UI・紙と板', '巻物', f'{F}/Banners/Banner.png', slice=(C128, C128, 384, 320), text=1)
add('ui-banner-slot', 'UI・紙と板', '巻物のマス', f'{F}/Banners/Banner_Slots.png')
add('ui-slots', 'UI・紙と板', '枠（店の見本）', f'{S}/Banner/Slots.png', slice=(C64, C64, 256, 192), text=1)
# 店の見本の大きな巻物シート → のびる巻物（下が巻いてある）＋つなぎの部品にバラす
_sb = Image.open(f'{S}/Banner/Banner.png').convert('RGBA'); used.add(f'{S}/Banner/Banner.png')
def _crop(im, x, y, w, h): return im.crop((x, y, x + w, y + h))
def store_scroll(top_mid):
    out = Image.new('RGBA', (448, 226)); P = lambda im, x, y: out.paste(im, (x, y), im)
    tile_t, tile_m = _crop(_sb, top_mid, 0, 64, 64), _crop(_sb, 320, 128, 64, 64)
    P(_crop(_sb, 0, 0, 64, 64), 0, 0); P(tile_t, 64, 0); P(tile_t, 128, 0)
    P(_crop(_sb, 0, 128, 64, 64), 0, 64); P(tile_m, 64, 64); P(tile_m, 128, 64)
    P(_crop(_sb, 0, 256, 192, 98), 0, 128)
    P(tile_t, 192, 0); P(tile_m, 192, 64); P(_crop(_sb, 256, 256, 64, 98), 192, 128)
    P(tile_t, 256, 0); P(tile_t, 320, 0); P(_crop(_sb, 640, 0, 64, 64), 384, 0)
    P(tile_m, 256, 64); P(tile_m, 320, 64); P(_crop(_sb, 640, 128, 64, 64), 384, 64)
    P(_crop(_sb, 512, 256, 192, 98), 256, 128)
    return out
def addimg(id, g, label, im, **kw):
    path = os.path.join(OUT, 'ui', id + '-src.png'); im.save(path)
    e = add(id, g, label, path, **kw); used.discard(path); os.remove(path) if 'slice' not in e else None; return e
for vid, tm, t in [('ui-scroll', 256, '巻物（下が巻いてある）'), ('ui-scroll2', 384, '巻物（上に切れこみ）')]:
    addimg(vid, 'UI・紙と板', t, store_scroll(tm), slice=([(0, 192), (192, 64), (256, 192)], [(0, 64), (64, 64), (128, 98)], 448, 290), text=1)
for i, x in enumerate([0, 128, 256, 384]):
    addimg(f'ui-scroll-part{i+1}', 'UI・紙と板', f'巻物のつなぎ{i+1}', _crop(_sb, x, 384, 64, 128))
add('ui2-carved', 'UI・紙と板', '彫った板', f'{U}/Banners/Carved_9Slides.png', slice=(C3, C3, 256, 192), text=1, tc='#fff4dc')
add('ui2-carved3', 'UI・紙と板', '彫った板（横長）', f'{U}/Banners/Carved_3Slides.png', slice=(C3, [(0, 64)], 256, 64), text=1, tc='#fff4dc')
add('ui2-carved1', 'UI・紙と板', '彫った板（小）', f'{U}/Banners/Carved_Regular.png')
for k, t in [('Horizontal', '巻物（横）'), ('Vertical', '巻物（縦）')]:
    add('ui2-banner-' + k.lower(), 'UI・紙と板', t, f'{U}/Banners/Banner_{k}.png', slice=(C3, C3, 256, 192), text=1)
for k, t in [('Up', '上'), ('Down', '下'), ('Left', '左'), ('Right', '右')]:
    add('ui2-banner-con-' + k.lower(), 'UI・紙と板', f'巻物のつなぎ（{t}）', f'{U}/Banners/Banner_Connection_{k}.png')
# リボン・剣
for i, c in enumerate(COL):
    add(f'ui-ribbon-{c}', 'UI・リボンと剣', f'リボン大（{JP[c]}）', f'{F}/Ribbons/BigRibbons.png', slice=(C128, [(i * 128, 128)], 384, 128), text=1, tc='#fff', color=c, base='ui-ribbon', share='ui/ui-ribbons-big' if i else None)
    if i == 0: shutil.copy(f'{F}/Ribbons/BigRibbons.png', os.path.join(OUT, 'ui', 'ui-ribbons-big.png')); cat[-1]['slice']['src'] = 'ui/ui-ribbons-big'; os.remove(os.path.join(OUT, 'ui', 'ui-ribbon-blue-sheet.png'))
    for d, dj in [(0, '左右とがり'), (1, '左右まる')]:
        add(f'ui-sribbon{d+1}-{c}', 'UI・リボンと剣', f'リボン小・{dj}（{JP[c]}）', f'{F}/Ribbons/SmallRibbons.png', slice=(C64, [((i * 2 + d) * 64, 64)], 256, 64), text=1, tc='#fff', color=c, base=f'ui-sribbon{d+1}', share='ui/ui-ribbons-small')
    add(f'ui-sword-{c}', 'UI・リボンと剣', f'剣の見出し（{JP[c]}）', f'{F}/Swords/Swords.png', slice=(C128, [(i * 128, 128)], 384, 128), text=1, color=c, base='ui-sword', share='ui/ui-swords')
shutil.copy(f'{F}/Ribbons/SmallRibbons.png', os.path.join(OUT, 'ui', 'ui-ribbons-small.png'))
shutil.copy(f'{F}/Swords/Swords.png', os.path.join(OUT, 'ui', 'ui-swords.png'))
used.update([f'{F}/Ribbons/BigRibbons.png', f'{F}/Ribbons/SmallRibbons.png', f'{F}/Swords/Swords.png'])
# 店の見本のリボンシート → リボンの板・しっぽ・紙とリボンの組み合わせにバラす（横にのびる）
for c in COL:
    src = f'{S}/Ribbons/Ribbon_{c.capitalize()}.png'; used.add(src); im = Image.open(src).convert('RGBA')
    for k, (y, t) in enumerate([(128, 'リボンの上かざり'), (320, 'リボンの下かざり')]):
        addimg(f'ui-rdeco{k+1}-{c}', 'UI・リボンと剣', f'{t}（{JP[c]}）', _crop(im, 0, y, 400, 128), slice=([(48, 144), (188, 4), (256, 144)], [(0, 128)], 384, 128), text=1, tc='#fff', color=c, base=f'ui-rdeco{k+1}')
    addimg(f'ui-rtail-{c}', 'UI・リボンと剣', f'リボンのしっぽ（{JP[c]}）', _crop(im, 48, 448, 96, 112), color=c, base='ui-rtail')
    for k, (y, h, t) in enumerate([(0, 176, '紙＋リボンのしっぽ'), (192, 176, '紙の下にリボン'), (400, 176, 'リボンの下に紙')]):
        comb = Image.new('RGBA', (372, h)); comb.paste(_crop(im, 512, y, 196, h), (0, 0)); comb.paste(_crop(im, 768, y, 176, h), (196, 0))
        addimg(f'ui-rcombo{k+1}-{c}', 'UI・リボンと剣', f'{t}（{JP[c]}）', comb, slice=([(0, 192), (188, 4), (196, 176)], [(0, h)], 368, h), text=1, color=c, base=f'ui-rcombo{k+1}')
for c, cj in [('Blue', 'blue'), ('Red', 'red'), ('Yellow', 'yellow')]:
    add(f'ui2-ribbon-{cj}', 'UI・リボンと剣', f'リボン2（{JP[cj]}）', f'{U}/Ribbons/Ribbon_{c}_3Slides.png', slice=(C3, [(0, 64)], 256, 64), text=1, tc='#fff', color=cj, base='ui2-ribbon')
    for k, t in [('Up', '上'), ('Down', '下'), ('Left', '左'), ('Right', '右')]:
        for pr in ['', '_Pressed']:
            add(f'ui2-ribbon-con-{k.lower()}{pr.lower().replace("_", "-")}-{cj}', 'UI・リボンと剣', f'リボンのつなぎ（{t}{"・押した" if pr else ""}・{JP[cj]}）', f'{U}/Ribbons/Ribbon_{c}_Connection_{k}{pr}.png', color=cj, base=f'ui2-ribbon-con-{k.lower()}{pr.lower()}')
# ボタン
for c, cj in [('Blue', 'blue'), ('Red', 'red')]:
    for pr in ['Regular', 'Pressed']:
        sfx = '' if pr == 'Regular' else '・押した'
        add(f'ui-bigbtn-{pr.lower()}-{cj}', 'UI・ボタン', f'大きいボタン{sfx}（{JP[cj]}）', f'{F}/Buttons/Big{c}Button_{pr}.png', slice=(C64, C64, 256, 128), text=1, tc='#fff', color=cj, base=f'ui-bigbtn-{pr.lower()}')
        for sh, shj in [('Round', '丸'), ('Square', '四角')]:
            add(f'ui-sbtn-{sh.lower()}-{pr.lower()}-{cj}', 'UI・ボタン', f'小さいボタン・{shj}{sfx}（{JP[cj]}）', f'{F}/Buttons/Small{c}{sh}Button_{pr}.png', color=cj, base=f'ui-sbtn-{sh.lower()}-{pr.lower()}')
    for sh, shj in [('Round', '丸'), ('Square', '四角')]:
        add(f'ui-tbtn-{sh.lower()}-{cj}', 'UI・ボタン', f'ちびボタン・{shj}（{JP[cj]}）', f'{F}/Buttons/Tiny{sh}{c}Button.png', color=cj, base=f'ui-tbtn-{sh.lower()}')
for c, cj in [('Blue', 'blue'), ('Red', 'red'), ('Hover', 'yellow'), ('Disable', 'black')]:
    for pr in [''] + (['_Pressed'] if c in ('Blue', 'Red') else []):
        sfx = '・押した' if pr else ''
        nm = {'yellow': '光る', 'black': '押せない'}.get(cj, JP[cj])
        add(f'ui2-btn{pr.lower().replace("_","-")}-{cj}', 'UI・ボタン', f'ボタン2{sfx}（{nm}）', f'{U}/Buttons/Button_{c}{pr}.png', color=cj, base=f'ui2-btn{pr.lower()}')
        add(f'ui2-btn3{pr.lower().replace("_","-")}-{cj}', 'UI・ボタン', f'ボタン2・横長{sfx}（{nm}）', f'{U}/Buttons/Button_{c}_3Slides{pr}.png', slice=(C3, [(0, 64)], 256, 64), text=1, tc='#fff', color=cj, base=f'ui2-btn3{pr.lower()}')
        add(f'ui2-btn9{pr.lower().replace("_","-")}-{cj}', 'UI・ボタン', f'ボタン2・大{sfx}（{nm}）', f'{U}/Buttons/Button_{c}_9Slides{pr}.png', slice=(C3, C3, 256, 128), text=1, tc='#fff', color=cj, base=f'ui2-btn9{pr.lower()}')
# バー
add('ui-bar-big', 'UI・バー', 'ゲージ（大）', f'{F}/Bars/BigBar_Base.png', slice=(C64, [(0, 64)], 320, 64), bar={'src': copy(f'{F}/Bars/BigBar_Fill.png', 'ui-bar-big-fill'), 'x0': 48, 'x1': 48, 'y': 20, 'h': 24})
add('ui-bar-small', 'UI・バー', 'ゲージ（小）', f'{F}/Bars/SmallBar_Base.png', slice=(C64, [(0, 64)], 320, 64), bar={'src': copy(f'{F}/Bars/SmallBar_Fill.png', 'ui-bar-small-fill'), 'x0': 56, 'x1': 56, 'y': 30, 'h': 3})
# アイコン・顔・カーソル
for i in range(1, 13): add(f'ui-icon{i:02d}', 'UI・アイコン', f'アイコン{i}', f'{F}/Icons/Icon_{i:02d}.png')
for i in range(1, 11):
    for k, t in [('Regular', ''), ('Pressed', '・押した'), ('Disable', '・押せない')]:
        add(f'ui2-icon{i:02d}-{k.lower()}', 'UI・アイコン', f'アイコン2-{i}{t}', f'{U}/Icons/{k}_{i:02d}.png')
for i in range(1, 26): add(f'ui-avatar{i:02d}', 'UI・顔', f'顔{i}', f'{F}/Human Avatars/Avatars_{i:02d}.png')
for i in range(1, 5): add(f'ui-cursor{i}', 'UI・カーソル', f'カーソル{i}', f'{F}/Cursors/Cursor_{i:02d}.png')
for i in range(1, 7): add(f'ui2-pointer{i}', 'UI・カーソル', f'ポインター{i}', f'{U}/Pointers/{i:02d}.png')
for e in cat:
    if e['id'] in ('ui-paper', 'ui-paper-sp', 'ui-slots') or e['id'].startswith(('ui2-carved', 'ui2-btn')): e['fill'] = 'stretch'
json.dump(cat, open(os.path.join(OUT, 'catalog.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
allui = [os.path.join(r, f) for base in (os.path.join(FP, 'UI Elements'), U) for r, d, fs in os.walk(base) for f in fs if f.endswith('.png')]
miss = [p for p in allui if p not in used]
print('ui items', sum(1 for c in cat if c['kind'] == 'ui'), 'ui png', len(allui), 'missing', miss)
