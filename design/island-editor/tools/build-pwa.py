#!/usr/bin/env python3
"""iPhone のホーム画面に置ける「アプリ版」を dist-pwa/ に作る。

- index.html：app.html に、ホーム画面用の設定（全画面・アイコン・オフライン）を足したもの
- いまはデモ版（設定にお試し用のボタンあり）。本番にするときは PROD = True に
- アイコンは相棒の顔（faces.png の smile）を海の色の上に

使い方：python3 tools/build-pwa.py  → ../../dist-pwa/ ができる
"""
import json, shutil, hashlib, pathlib
try:
    from PIL import Image  # アイコンを作りなおすときだけ使う（Cloudflare の組み立てでは、しまってある pwa/ のアイコンを使う）
except ImportError:
    Image = None

SRC = pathlib.Path(__file__).resolve().parent.parent
OUT = SRC.parent.parent / 'dist-pwa'
NAME, SHORT, BG = '冒険日誌 Todooo', '冒険日誌', '#2a201a'
PROD = False  # True にすると、お試し用のボタンとデモの時計が消える

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir()

# 1) ファイルをそのまま写す
for f in ['pages.js', 'app-pages.js', 'app.js', 'editor.js']:
    shutil.copy(SRC / f, OUT / f)
for d in ['ts', 'fonts', 'music', 'sfx']:
    shutil.copytree(SRC / d, OUT / d)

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

# 3) マニフェスト
(OUT / 'manifest.webmanifest').write_text(json.dumps({
    'name': NAME, 'short_name': SHORT, 'lang': 'ja', 'start_url': './', 'scope': './',
    'display': 'standalone', 'orientation': 'portrait', 'background_color': BG, 'theme_color': BG,
    'icons': [{'src': f'icon-{s}.png', 'sizes': f'{s}x{s}', 'type': 'image/png'} for s in (192, 512)],
}, ensure_ascii=False, indent=1), encoding='utf-8')

# 4) オフライン：一度開いたら、電波がなくても開ける（版が変わったら全部取りなおす）
files = sorted(str(p.relative_to(OUT)) for p in OUT.rglob('*') if p.is_file())
ver = hashlib.sha1(b''.join(hashlib.sha1((OUT / f).read_bytes()).digest() for f in files) + (SRC / 'app.html').read_bytes()).hexdigest()[:10]
core = ['./', 'index.html', 'manifest.webmanifest'] + [f for f in files if not f.startswith('music/')]
(OUT / 'sw.js').write_text(f"""const V = 'todooo-{ver}', CORE = {json.dumps(core, ensure_ascii=False)};
self.addEventListener('install', (e) => {{ e.waitUntil(caches.open(V).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); }});
self.addEventListener('activate', (e) => {{ e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); }});
self.addEventListener('fetch', (e) => {{
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (e.request.headers.has('range')) return; // 音楽は、そのまま流す
  e.respondWith(caches.match(e.request, {{ ignoreSearch: true }}).then((hit) => hit || fetch(e.request).then((r) => {{ if (r.ok && !u.pathname.includes('/music/')) {{ const c = r.clone(); caches.open(V).then((ca) => ca.put(e.request, c)); }} return r; }})));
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
<script>window.TODO_PROD = {1 if PROD else 0};</script>
<style>html, body {{ background: {BG}; overscroll-behavior: none; }} canvas {{ -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; }}</style>
</head>
<body>
"""
tail = """
<script>// 新しい版が置かれていたら、開いたときにすぐ入れかえる（記録はそのまま）
if ('serviceWorker' in navigator) addEventListener('load', () => {
  const had = !!navigator.serviceWorker.controller; let done = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !done) { done = true; location.reload(); } });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => { document.addEventListener('visibilitychange', () => { if (!document.hidden) r.update().catch(() => {}); }); }).catch(() => {});
});</script>
</body>
</html>
"""
body = body.replace('<meta charset="utf-8">', '', 1)
(OUT / 'index.html').write_text(head + body + tail, encoding='utf-8')
print('built', OUT, len(files) + 2, 'files, version', ver)
