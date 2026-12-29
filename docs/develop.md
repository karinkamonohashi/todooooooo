# 組み立て・公開・フォルダ

[README](../README.md) の「動かし方」の続き。

## 環境

| 環境 | 説明 |
|---|---|
| 本番 | https://todooo.sakaida0226.workers.dev/ 。ログインはパスキー |
| テスト版 | https://todooo.sakaida0226.workers.dev/test/ 。設定に、お試し用のボタン（時間をうごかす、見本の記録を入れる など）がある。ログインは Google |
| ローカル（本番と同じ形） | `build-pwa.py` のあとに `npx wrangler dev` |
| ローカル（画面だけ） | `design/island-editor` で `python3 -m http.server 8000` → http://localhost:8000/app.html 。エディタは `index.html` |

- `build-pwa.py` を1回動かすと、本番とテスト版の両方ができる。
- `wrangler dev` で AI を使うには、Cloudflare へのログインが必要。
- パスキーは、アドレスが `localhost` の時に使える（`127.0.0.1` では使えない）。

## 公開

`main` に入ると、Cloudflare Workers Builds が `build-pwa.py` を動かして公開する。Durable Objects は `wrangler.jsonc` の `migrations` で作られる。

公開された版は、ページの中の `TODO_VER` で確かめられる。アプリは、開いた時に新しい版を取りにいく。

## 画面の決まり

変えたら、スマホ（390×844）とパソコン（1440×900）で全部の画面を開き、文字のはみ出しとエラーがないかを見る。

- 文字は 11px 以上
- ボタンの文字は、ボタンの幅の7割まで
- 絵は Tiny Swords を土台にする。自分たちで足すのは、相棒の表情とアイコンだけ

## フォルダの中身

```text
todooooooo
├── design/
│   ├── island-editor/                - アプリ本体
│   │   ├── app.html                  - 画面の入口（起動画面つき）
│   │   ├── app.js                    - アプリの中身（画面・クエスト・相棒・手紙・ログインと同期）
│   │   ├── editor.js                 - 描画のしくみ（島・物・UI 部品・雲）。エディタと共用
│   │   ├── talks.js                  - セリフ（自動で作る。直すのは design/lines/talks.json）
│   │   ├── fb.js                     - Firebase の部品（自動で作る。元は firebase/fb-src.js）
│   │   ├── app-pages.js              - 各画面のレイアウト（エディタで作ったもの）
│   │   ├── index.html                - 島づくりエディタ
│   │   ├── ts/                       - 絵と、その設定（catalog.json）
│   │   ├── fonts/ music/ sfx/        - 文字・BGM・効果音
│   │   ├── pwa/                      - ホーム画面用のアイコンと起動画面の絵
│   │   └── tools/                    - 組み立てと、絵の準備の道具
│   ├── lines/                        - セリフの原稿と、一覧で見て直すページ
│   ├── DESIGN.md / CHARACTER.md / WORLD.md / AI-PROMPT.md / FACE-PROMPTS.md
│   └── mock-*/                       - 見た目の見本（試作）
├── worker/
│   ├── index.js                      - 入口。AI の手紙と、道の振り分け
│   └── sync.js                       - パスキーでのログインと、記録の保管
├── firebase/                         - テスト版のログインと記録（ルール、部品の元）
├── tests/                            - テスト3本
├── docs/                             - くわしい説明。readme/ は画像、readme/src/ は構成図を作るスクリプト
├── assets-src/                       - 素材のダウンロードしたままのファイル
└── wrangler.jsonc                    - Cloudflare の設定
```

ほかの資料：[島づくりエディタの使い方](../design/island-editor/README.md)、[素材の一覧](../design/island-editor/INVENTORY.md)、[島の世界（たたき台）](../design/WORLD.md)、[相棒の顔の絵の頼み方](../design/FACE-PROMPTS.md)

## 素材とライセンス

**このリポジトリは非公開のまま使う。** 再配布できない素材が入っている。ファイルを消しても履歴に残るので、公開する時は、素材を外した新しいリポジトリを作る。

| 素材 | 使っている所 | 条件 |
|---|---|---|
| Tiny Swords（Pixel Frog） | 島・人・UI の絵（`design/island-editor/ts/`） | 商用・改造 OK、再配布・再販 NG（配布ページの条件） |
| 梅干雑メモ | 起動画面の題や、記号、予備の文字（`fonts/umeboshi_zatumemo.ttf`） | 無断での再配布禁止 |
| Kaisei Decol ほか | 画面の文字（Google Fonts から読む） | 配布元（Google Fonts）の条件にしたがう |
| Springin' Sound Stock | BGM（`music/`） | 配布元の条件にしたがう |
| `assets-src/` | 素材の元ファイル | [assets-src/README.md](../assets-src/README.md) |
| Lucide、Simple Icons | 構成図のアイコン | ISC、CC0（ロゴは各社の商標） |

コードのライセンスは、まだ決めていない。
