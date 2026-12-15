#!/usr/bin/env python3
"""冒険日誌 Todooo を「ホーム画面から開くアプリ」（PWA）の形にまとめる。

使い方: python3 tools/build-app.py <出力フォルダ>

出力フォルダには、うめぼしフォント・Tiny Swords・音楽がそのまま入る。
公開してはいけない素材なので、出力はコミットしない。置き場所は「鍵つき」（自分だけログインできる）にすること。
"""
import json, shutil, sys, time
from pathlib import Path
from PIL import Image

SRC = Path(__file__).resolve().parent.parent
OUT = Path(sys.argv[1]).resolve()
VER = time.strftime('%Y%m%d%H%M%S')

if OUT.exists():
    shutil.rmtree(OUT)
OUT.mkdir(parents=True)

# 中身：ページ・スクリプト・素材
for f in ['pages.js', 'app-pages.js', 'app.js', 'editor.js']:
    shutil.copy(SRC / f, OUT / f)
for d in ['fonts', 'music', 'sfx', 'ts']:
    shutil.copytree(SRC / d, OUT / d)

# アイコン：相棒のにっこり顔を、海の色の上に（ドット絵なので、ぼかさずに拡大）
face = Image.open(SRC / 'ts/faces.png').crop((256, 0, 512, 256))
face = face.crop(face.getbbox())
(OUT / 'icons').mkdir()
for n, fill in [(180, 0.72), (192, 0.72), (512, 0.72), (512, 0.56)]:
    img = Image.new('RGBA', (n, n), (70, 163, 166, 255))
    s = n * fill / max(face.size)
    g = face.resize((round(face.size[0] * s), round(face.size[1] * s)), Image.NEAREST)
    img.alpha_composite(g, ((n - g.size[0]) // 2, (n - g.size[1]) // 2 + n // 40))
    name = f'icon-{n}.png' if fill > 0.6 else 'icon-maskable.png'
    img.convert('RGB').save(OUT / 'icons' / name)

(OUT / 'manifest.json').write_text(json.dumps({
    'name': '冒険日誌 Todooo', 'short_name': '冒険日誌', 'lang': 'ja',
    'start_url': './', 'scope': './', 'display': 'standalone', 'orientation': 'portrait',
    'background_color': '#2b2118', 'theme_color': '#2b2118',
    'icons': [
        {'src': 'icons/icon-192.png', 'sizes': '192x192', 'type': 'image/png'},
        {'src': 'icons/icon-512.png', 'sizes': '512x512', 'type': 'image/png'},
        {'src': 'icons/icon-maskable.png', 'sizes': '512x512', 'type': 'image/png', 'purpose': 'maskable'},
    ],
}, ensure_ascii=False, indent=1))

# オフラインでも開けるように：開いたものを手元にためておく。ページとスクリプトは、つながる時は新しい方を使う
(OUT / 'sw.js').write_text(f"""const C = 'todooo-{VER}';
self.addEventListener('install', (e) => {{ self.skipWaiting(); e.waitUntil(caches.open(C).then((c) => c.addAll(['./', 'pages.js', 'app-pages.js', 'app.js', 'editor.js', 'fonts/umeboshi_zatumemo.ttf']))); }});
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== C).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {{
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const fresh = r.mode === 'navigate' || /\\.(js|json)$/.test(new URL(r.url).pathname);
  const net = () => fetch(r).then((res) => {{ if (res.ok && res.type === 'basic') {{ const cp = res.clone(); caches.open(C).then((c) => c.put(r, cp)); }} return res; }});
  e.respondWith(fresh ? net().catch(() => caches.match(r)) : caches.match(r).then((hit) => hit || net()));
}});
""")

# ページ：アプリとして開くための印を頭に足す
head = """<!doctype html>
<html lang="ja"><head>
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no">
<meta name="theme-color" content="#2b2118">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black">
<meta name="apple-mobile-web-app-title" content="冒険日誌">
<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="icons/icon-180.png">
"""
tail = """<script>if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));</script>
</body></html>
"""
page = (SRC / 'app.html').read_text()
(OUT / 'index.html').write_text(head + page + '\n' + tail)
print('built', OUT, VER)
