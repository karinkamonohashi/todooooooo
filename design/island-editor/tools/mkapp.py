# index.html（エディタ）から app.html（動くアプリ）を作る。エディタの描画をそのまま使い、道具の画面はかくす
import os, re
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
s = open(os.path.join(d, 'index.html'), encoding='utf-8').read()
s = s.replace('<title>島づくりエディタ</title>', '<title>冒険日誌 Todooo</title>', 1)
css = '''
/* ---- アプリとして動かすとき：島と画面だけを、ブラウザいっぱいに ---- */
html, body { margin: 0; height: 100%; overflow: hidden; background: #241a14; overscroll-behavior: none; }
body > .app > *:not(main), body > *:not(.app):not(script):not(#appInput):not(style) { display: none !important; }
body > .app { display: block !important; height: 100%; }
main.stage { position: fixed !important; inset: 0; display: flex !important; align-items: center; justify-content: center; overflow: hidden !important; padding: 0 !important; background: #241a14 !important; }
main.stage .hint { display: none !important; }
#cv { touch-action: none; box-shadow: none !important; border-radius: 0 !important; image-rendering: pixelated; }
#appInput { position: fixed; z-index: 10; border: 0; outline: 2px dashed rgba(74,53,39,.5); background: rgba(255,250,236,.92); color: #4a3527; font-family: 'umeboshi', 'M PLUS Rounded 1c', sans-serif; padding: 0 .4em; border-radius: 4px; }
'''
s = s.replace('</style>', css + '</style>', 1)
s = s.replace('<script src="pages.js"></script>\n<script src="editor.js"></script>',
              '<input id="appInput" hidden maxlength="40" enterkeyhint="done">\n<script src="pages.js"></script>\n<script src="app-pages.js"></script>\n<script src="app.js"></script>\n<script src="editor.js"></script>')
assert 'app.js' in s
open(os.path.join(d, 'app.html'), 'w', encoding='utf-8').write(s)
print('ok', len(s))
