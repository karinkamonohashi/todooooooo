#!/usr/bin/env python3
"""iPhone のホーム画面に置ける「アプリ版」を dist-pwa/ に作る。

- index.html：app.html に、ホーム画面用の設定（全画面・アイコン・オフライン）を足したもの
- いまはデモ版（設定にお試し用のボタンあり）。本番にするときは PROD = True に
- アイコンは相棒の顔（faces.png の smile）を海の色の上に

使い方：python3 tools/build-pwa.py  → ../../dist-pwa/ ができる
"""
import json, re, subprocess, sys, shutil, hashlib, pathlib
try:
    from PIL import Image  # アイコンを作りなおすときだけ使う（Cloudflare の組み立てでは、しまってある pwa/ のアイコンを使う）
except ImportError:
    Image = None

SRC = pathlib.Path(__file__).resolve().parent.parent
OUT = SRC.parent.parent / 'dist-pwa'
NAME, SHORT, BG = '冒険日誌 Todooo', '冒険日誌', '#241a14'  # BG は起動画面・島のまわりと同じ色
PROD = True  # 本番（/）。お試し用のボタンとデモの時計は出さない。テスト版は /test/ に別に作る（下の 6）

# 0) 同じ名前の関数が2つあると、JavaScript は何も言わずに後ろのほうだけを使う（クリアが動かなくなったことがある）。見つけたら、作らずに止める
subprocess.run(['node', str(SRC / 'tools/build-talks.cjs')], check=True)  # セリフの原稿から talks.js を作る
for f in ['app.js', 'editor.js']:
    names = re.findall(r'^(?:async\s+)?(?:function\*?|const|let|var|class)\s+([\w$]+)', (SRC / f).read_text(), re.M)
    twice = sorted({n for n in names if names.count(n) > 1})
    if twice:
        sys.exit(f'{f}：同じ名前が2つあります → ' + ', '.join(twice))

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()

# 1) ファイルをそのまま写す
for f in ['pages.js', 'app-pages.js', 'talks.js', 'app.js', 'editor.js', 'fb.js']:
    shutil.copy(SRC / f, OUT / f)
for d in ['ts', 'fonts', 'music', 'sfx']:
    shutil.copytree(SRC / d, OUT / d)

# 1b) 絵は、中身のしるしを入れた名前でも置く（例 gicons.1a2b3c4d.png）。絵を変えると名前も変わるので、しまってある前の絵が出ない。
#      もとの名前の絵は、更新のとちゅうで見つからなかった時のために残す（しまっておくのは、しるし入りだけ）
ART = {}
for p in sorted((OUT / 'ts').glob('*.png')):
    ART[p.stem] = hashlib.sha1(p.read_bytes()).hexdigest()[:8]
    shutil.copy(p, p.with_name(f'{p.stem}.{ART[p.stem]}.png'))

# 2) アイコン：相棒の笑顔を、海の色の正方形に（ドット絵なので拡大は最近傍）。作ったものは pwa/ にしまっておく
ICON = SRC / 'pwa'
if Image:
    ICON.mkdir(exist_ok=True)
    face = Image.open(SRC / 'ts/faces.png').convert('RGBA').crop((256 + 56, 47, 256 + 212, 191))
    for size in (180, 192, 512):
        im = Image.new('RGBA', (size, size), '#47aba9')
        k = max(1, int(size * 0.78 / face.width))
        f2 = face.resize((face.width * k, face.height * k), Image.NEAREST)
        im.alpha_composite(f2, ((size - f2.width) // 2, (size - f2.height) // 2 + size // 40))
        im.convert('RGB').save(ICON / f'icon-{size}.png')
for size in (180, 192, 512):
    shutil.copy(ICON / f'icon-{size}.png', OUT / f'icon-{size}.png')

# 2b) 起動画面：アイコンを押した瞬間に iPhone が出す絵（機種ごとの大きさ）と、ページの起動画面（#splash）を同じ見た目に
#     顔 104×96・題 28px・あいだ 18、まとまりの中心は画面の高さの45%（app.html の #splash と同じ数字）
DEV = [(320, 568, 2), (375, 667, 2), (375, 812, 3), (414, 896, 2), (414, 896, 3), (390, 844, 3), (428, 926, 3), (393, 852, 3), (430, 932, 3), (402, 874, 3), (420, 912, 3), (440, 956, 3)]
SB = {(320, 568): 20, (375, 667): 20, (375, 812): 44, (414, 896): 44, (390, 844): 47, (428, 926): 47, (393, 852): 54, (430, 932): 54, (402, 874): 62, (420, 912): 62, (440, 956): 62}
if Image:
    from PIL import ImageFont, ImageDraw
    face = Image.open(SRC / 'ts/faces.png').convert('RGBA').crop((256 + 56, 47, 256 + 212, 191))
    def title(k):
        f = ImageFont.truetype(str(SRC / 'fonts/umeboshi_zatumemo.ttf'), 28 * k)
        x0, y0, x1, y1 = f.getbbox(SHORT); im = Image.new('RGBA', (x1 - x0 + 4 * k, 40 * k), (0, 0, 0, 0))
        ImageDraw.Draw(im).text((2 * k - x0, (40 * k - (y1 - y0)) // 2 - y0), SHORT, font=f, fill='#e9dcc0'); return im
    title(2).save(ICON / 'title.png')
    for w, h, d in DEV:
        im = Image.new('RGBA', (w * d, h * d), BG); fw, fh = 104 * d, 96 * d; t = title(d)
        sb = SB.get((w, h), 47)  # 時計の黒い帯：ページはその下から始まるので、#splash（ページの45%）と同じ位置になるよう帯の分ずらす
        tot = fh + 18 * d + t.height; top = int((sb + (h - sb) * 0.45) * d - tot / 2)
        im.alpha_composite(face.resize((fw, fh), Image.NEAREST), ((w * d - fw) // 2, top))
        im.alpha_composite(t, ((w * d - t.width) // 2, top + fh + 18 * d))
        im.convert('RGB').save(ICON / f'launch-{w}x{h}@{d}.png', optimize=True)
shutil.copytree(ICON, OUT / 'pwa')
LAUNCH = '\n'.join(f'<link rel="apple-touch-startup-image" media="(device-width: {w}px) and (device-height: {h}px) and (-webkit-device-pixel-ratio: {d}) and (orientation: portrait)" href="pwa/launch-{w}x{h}@{d}.png">' for w, h, d in DEV)

# 3) マニフェスト
(OUT / 'manifest.webmanifest').write_text(json.dumps({
    'name': NAME, 'short_name': SHORT, 'lang': 'ja', 'start_url': './', 'scope': './',
    'display': 'standalone', 'orientation': 'portrait', 'background_color': BG, 'theme_color': BG,
    'icons': [{'src': f'icon-{s}.png', 'sizes': f'{s}x{s}', 'type': 'image/png'} for s in (192, 512)],
}, ensure_ascii=False, indent=1), encoding='utf-8')

# 4) オフライン：一度開いたら、電波がなくても開ける（版が変わったら全部取りなおす）
files = sorted(str(p.relative_to(OUT)) for p in OUT.rglob('*') if p.is_file())
ver = hashlib.sha1(b''.join(hashlib.sha1((OUT / f).read_bytes()).digest() for f in files) + (SRC / 'app.html').read_bytes() + pathlib.Path(__file__).read_bytes()).hexdigest()[:10]
core = list(dict.fromkeys(['./', 'index.html', 'manifest.webmanifest'] + [f for f in files if f != 'fb.js' and not f.startswith('music/') and not (f.startswith('ts/') and f[3:-4] in ART)]))  # 同じ物が2回あると、しまう処理ぜんぶが失敗する
(OUT / 'sw.js').write_text(f"""const V = 'todooo-{ver}', CORE = {json.dumps(core, ensure_ascii=False)};
self.addEventListener('install', (e) => {{ e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', (e) => {{ e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', (e) => {{
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (/^\\/(api|__)\\//.test(u.pathname)) return; // ログインの行き帰りは、そのまま通す
  if (e.request.headers.has('range')) return; // 音楽は、そのまま流す
  const keep = (r) => {{ if (r.ok && !u.pathname.includes('/music/')) {{ const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); }} return r; }};
  // 画面のしくみ（ページ・プログラム）は、つながっていれば毎回いちばん新しいものを取りにいく。つながらない・遅い時だけ、しまっておいた物
  const code = e.request.mode === 'navigate' || /\\.(html|js|json|webmanifest)$/.test(u.pathname) || u.pathname.endsWith('/');
  if (code) {{
    const net = fetch(e.request, {{ cache: 'no-cache' }}).then(keep);
    const late = new Promise((ok) => setTimeout(ok, 4000)).then(() => caches.match(e.request, {{ ignoreSearch: true }}));
    e.respondWith(Promise.race([net.catch(() => caches.match(e.request, {{ ignoreSearch: true }})), late.then((h) => h || net)]).then((r) => r || net));
    return;
  }}
  // 絵・字・音は、しまっておいた物を使う（はやい・通信へらす）
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((hit) => hit || fetch(e.request).then(keep)));
}});
""", encoding='utf-8')

# 5) index.html
body = (SRC / 'app.html').read_text(encoding='utf-8')
head = f"""<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="{SHORT}">
<meta name="theme-color" content="{BG}">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="icon-180.png">
{LAUNCH}
<script>window.TODO_PROD = {1 if PROD else 0}; window.TODO_VER = '{ver[:6]}'; window.TODO_ART = {json.dumps(ART)};</script>
<style>html, body {{ background: {BG}; overscroll-behavior: none; }} canvas {{ -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }}</style>
</head>
<body>
"""
tail = """
<script>// 新しい版が届いたら、アプリを閉じている（ほかのアプリにいる）あいだに入れかえる。使っている途中や起動画面で、急に開きなおさない（記録はそのまま）
if ('serviceWorker' in navigator) addEventListener('load', () => {
  const had = !!navigator.serviceWorker.controller; let ready = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) ready = true; if (ready && document.hidden) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { document.addEventListener('visibilitychange', () => { if (document.hidden) { if (ready) location.reload(); } else r.update().catch(() => {}); }); }).catch(() => {});
});</script>
</body>
</html>
"""
body = body.replace('<meta charset="utf-8">', '', 1)
(OUT / 'index.html').write_text(head + body + tail, encoding='utf-8')

# 6) テスト版（/test/）：直したり試したりする用。お試しのボタンとデモの時計あり。ログインと記録の保管は Firebase（firebase/）。本番はまだ Cloudflare（worker/sync.js）。
#    絵やプログラムは本番と同じ物を使い（<base href="../">）、記録は「test:」をつけた別の場所にしまう（本番の記録とまざらない）
T = OUT / 'test'; T.mkdir()
(OUT / 'manifest-test.webmanifest').write_text(json.dumps({
    'name': NAME + '（テスト）', 'short_name': 'テスト', 'lang': 'ja', 'start_url': 'test/', 'scope': 'test/',
    'display': 'standalone', 'orientation': 'portrait', 'background_color': BG, 'theme_color': BG,
    'icons': [{'src': f'icon-{s}.png', 'sizes': f'{s}x{s}', 'type': 'image/png'} for s in (192, 512)],
}, ensure_ascii=False, indent=1), encoding='utf-8')
thead = (head.replace('<head>\n', '<head>\n<base href="../">\n', 1)
    .replace('href="manifest.webmanifest"', 'href="manifest-test.webmanifest"')
    .replace(f'content="{SHORT}"', 'content="テスト"')
    .replace(f"window.TODO_PROD = {1 if PROD else 0};", "window.TODO_PROD = 0; window.TODO_TEST = 1; window.TODO_FBJS = 'fb.js?' + window.TODO_VER; (() => { const P = 'test:', S = Storage.prototype, g = S.getItem, s = S.setItem, r = S.removeItem; S.getItem = function (k) { return g.call(this, P + k); }; S.setItem = function (k, v) { return s.call(this, P + k, v); }; S.removeItem = function (k) { return r.call(this, P + k); }; })();"))
assert 'TODO_TEST' in thead and '<base href' in thead
mark = "<script>(() => { const d = document.createElement('div'); d.textContent = 'テスト版'; d.style.cssText = 'position:fixed;left:50%;top:max(4px,env(safe-area-inset-top));transform:translateX(-50%);z-index:90;padding:1px 10px;border-radius:99px;background:rgba(36,26,20,.7);color:#f3e7c4;font:700 11px/1.6 sans-serif;pointer-events:none'; document.documentElement.appendChild(d); })();</script>"  # body の中の物はアプリの画面がかくすので、html の直下に出す
(T / 'index.html').write_text(thead + body + mark + '\n</body>\n</html>\n', encoding='utf-8')
print('built', OUT, len(files) + 2, 'files, version', ver)
