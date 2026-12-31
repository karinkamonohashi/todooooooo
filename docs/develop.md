# 開発手順の詳細

[README](../README.md) の「実行方法」の詳細です。

## 目次

1. [環境](#環境)
2. [デプロイ](#デプロイ)
3. [画面の決まり](#画面の決まり)
4. [構造](#構造)
5. [素材とライセンス](#素材とライセンス)

## 環境

| 環境 | 説明 |
| :-- | :-- |
| 本番 | https://todooo.sakaida0226.workers.dev/ 。Google でログインする |
| テスト版 | https://todooo.sakaida0226.workers.dev/test/ 。Google でログインする。設定から、時刻の変更や見本の記録の追加ができる |
| ローカル | `build-pwa.py` でビルドし、`npx wrangler dev` で起動する。`http://localhost:8787/` |
| ローカル (画面のみ) | `design/island-editor` で `python3 -m http.server 8000` を実行する。アプリは `/app.html`、エディタは `/index.html` |

- `build-pwa.py` は、本番版とテスト版を一度にビルドする
- `wrangler dev` で手紙を生成するには、Cloudflare へのログインが必要
- ログインは `localhost` で試せる。本番の記録と混ざらないよう、`/test/` で確認する

## デプロイ

`main` に変更が入ると、Cloudflare Workers Builds が `build-pwa.py` を実行し、本番環境に反映します。Durable Objects は `wrangler.jsonc` の `migrations` で作成されます。

反映された版は、ページ内の `TODO_VER` で確認できます。アプリは起動時に新しい版を取得します。

## 画面の決まり

画面を変更したら、スマホ (390×844) と PC (1440×900) の両方で全画面を開き、文字のはみ出しとエラーがないことを確認します。

- 文字は 11px 以上
- ボタンの文字は、ボタンの幅の7割まで
- 画像は Tiny Swords を基にする。追加で作るのは、相棒の表情とアイコンだけ

## 構造

```text
todooooooo/
├── design/
│   ├── island-editor/                - アプリ本体
│   │   ├── app.html                  - 画面の入口 (起動画面を含む)
│   │   ├── app.js                    - 画面、クエスト、相棒、手紙、同期
│   │   ├── editor.js                 - Canvas の描画エンジン (エディタと共用)
│   │   ├── talks.js                  - セリフのデータ (design/lines/talks.json から生成)
│   │   ├── fb.js                     - Firebase の処理 (firebase/fb-src.js から生成)
│   │   ├── app-pages.js              - 各画面のレイアウト (エディタの出力)
│   │   ├── index.html                - 島づくりエディタ
│   │   ├── ts/                       - 画像素材と設定 (catalog.json)
│   │   ├── fonts/ music/ sfx/        - フォント、BGM、効果音
│   │   ├── pwa/                      - アイコンと起動画面の画像
│   │   └── tools/                    - ビルドと素材加工のスクリプト
│   ├── lines/                        - セリフの原稿と、一覧で確認するページ
│   ├── DESIGN.md / CHARACTER.md / WORLD.md / AI-PROMPT.md / FACE-PROMPTS.md
│   └── mock-*/                       - 画面の試作
├── worker/
│   ├── index.js                      - Worker の入口、手紙の生成
│   └── sync.js                       - 以前の保存先 (パスキー認証)
├── firebase/                         - ログインと記録の保存
├── tests/                            - 自動テスト
├── docs/                             - 詳細な説明 (readme/ は画像と、構成図の生成スクリプト)
├── assets-src/                       - 配布元から取得した素材
└── wrangler.jsonc                    - Cloudflare の設定
```

関連ドキュメント:

- [island-editor/README.md](../design/island-editor/README.md): 島づくりエディタの使い方とデータ形式
- [island-editor/INVENTORY.md](../design/island-editor/INVENTORY.md): Tiny Swords の素材一覧
- [WORLD.md](../design/WORLD.md): 島の世界設定 (草案)
- [FACE-PROMPTS.md](../design/FACE-PROMPTS.md): 相棒の表情を画像生成で作るときのプロンプト

## 素材とライセンス

再配布できない素材を含むため、このリポジトリは非公開です。ファイルを削除しても履歴に残るため、公開する場合は、素材を含まない新しいリポジトリを作成します。

| 素材 | 使用箇所 | 利用条件 |
| :-- | :-- | :-- |
| Tiny Swords (Pixel Frog) | 島、人物、UI の画像 (`design/island-editor/ts/`) | 商用利用と改変は可、再配布と再販は不可 |
| 梅干雑メモ | 起動画面の題名、記号、予備のフォント (`fonts/umeboshi_zatumemo.ttf`) | 無断での再配布は不可 |
| Kaisei Decol ほか | 画面の文字 (Google Fonts から読み込み) | Google Fonts の各フォントのライセンスに従う |
| Springin' Sound Stock | BGM (`music/`) | 配布元の利用条件に従う |
| `assets-src/` | 取得元のファイル | [assets-src/README.md](../assets-src/README.md) |
| Lucide、Simple Icons | 構成図のアイコン | ISC、CC0 (ロゴは各社の商標) |

コードのライセンスは未定です。
