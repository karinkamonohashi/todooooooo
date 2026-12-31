# Firebase（ログインと、島の記録の保管）

| ファイル | 中身 |
|---|---|
| `fb-src.js` | つなぎのプログラム。直したら、下の手順で組み立てる |
| `firestore.rules` | だれが記録を読み書きできるか。Firebase の画面の「Firestore Database」→「ルール」に貼って「公開」 |

本番もテスト版（/test/）も Firebase を使う。記録の場所は、本番が `users`、テスト版が `test`。前の保存先（`worker/sync.js`）は、パスキーからの移行のために残している。

組み立て（`design/island-editor/fb.js` ができる）：

```
npm i --no-save --prefix /tmp/fb firebase@13.5.1 esbuild
NODE_PATH=/tmp/fb/node_modules /tmp/fb/node_modules/.bin/esbuild firebase/fb-src.js --bundle --minify --format=iife --target=safari15 --define:EMU=false --legal-comments=none --outfile=design/island-editor/fb.js
```
