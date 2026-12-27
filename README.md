<div align="center">

<img src="design/island-editor/pwa/icon-512.png" width="88" alt="冒険日誌 Todooo のアイコン">

# 冒険日誌 Todooo

**毎日は、何かに追われる日々ではなく、ひとつの冒険。**

小さな島で相棒と暮らしながら使う、責めない ToDo アプリ。

[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers/) [![Workers AI](https://img.shields.io/badge/Workers%20AI-Gemma%203%20%2F%20Llama%203.3-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/workers-ai/) [![Durable Objects](https://img.shields.io/badge/Durable%20Objects-SQLite-F38020?logo=cloudflare&logoColor=white)](https://developers.cloudflare.com/durable-objects/)<br>
[![JavaScript](https://img.shields.io/badge/JavaScript-Canvas%202D-F7DF1E?logo=javascript&logoColor=black)](https://developer.mozilla.org/docs/Web/API/Canvas_API) [![PWA](https://img.shields.io/badge/PWA-ホーム画面に追加-5A0FC8?logo=pwa&logoColor=white)](https://developer.mozilla.org/docs/Web/Progressive_web_apps) [![Passkey](https://img.shields.io/badge/Passkey-WebAuthn-3C3C3C?logo=webauthn&logoColor=white)](https://passkeys.dev/) [![Python](https://img.shields.io/badge/Python-ビルド-3776AB?logo=python&logoColor=white)](https://www.python.org/)

[アプリを開く](https://todooo.sakaida0226.workers.dev/) ・ [設計書](design/DESIGN.md) ・ [キャラクター](design/CHARACTER.md)

</div>

| 項目 | 内容 |
|---|---|
| **URL** | https://todooo.sakaida0226.workers.dev/ ／ Cloudflare Workers |
| **動作確認** | URL を開くだけ（ログイン不要）。iPhone は Safari の共有ボタンから「ホーム画面に追加」すると、アプリとして全画面で開く |
| **お試し** | 今はデモ版。設定の下の「デモ：時間をうごかす」「お試しの記録を入れる」「デモ：AIの手紙」「デモ：時間帯の色」で、日にちや手紙を試せる |
| **公開の方法** | `main` に入ると Cloudflare Workers Builds が自動で組み立てて公開する |

<table>
  <tr>
    <td align="center" width="25%">
      <img src="docs/readme/home.png" width="190" alt="ホーム。島に相棒とお客さんがいて、下にクエスト・日誌・ショップのボタン">
      <br><sub>ホーム（島）</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/readme/board.png" width="190" alt="掲示板。クエストの紙が2枚貼ってある">
      <br><sub>掲示板</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/readme/journal.png" width="190" alt="冒険日誌。月のカレンダーに、その日クリアしたジャンルの印">
      <br><sub>冒険日誌</sub>
    </td>
    <td align="center" width="25%">
      <img src="docs/readme/shop.png" width="190" alt="ショップ。自分で決めたごほうびと値段の一覧">
      <br><sub>ショップ</sub>
    </td>
  </tr>
</table>

<sub>スクリーンショットはデモ版（お試しの記録入り）。絵: Tiny Swords（Pixel Frog）。</sub>

## 目次

- [概要](#概要)
- [大事にしていること](#大事にしていること)
- [機能](#機能)
- [アーキテクチャ](#アーキテクチャ)
- [AI の利用](#ai-の利用)
- [ログインと記録の保管](#ログインと記録の保管)
- [デプロイ環境](#デプロイ環境)
- [開発状況](#開発状況)
- [ローカル開発](#ローカル開発)
- [ディレクトリ構成](#ディレクトリ構成)
- [ドキュメント](#ドキュメント)
- [素材とライセンス](#素材とライセンス)

## 概要

ふつうの ToDo アプリは、やり残しが赤く光り、連続記録が途切れ、「できなかった自分」を見せてくる。冒険日誌 Todooo は、その反対を目指したアプリ。

- やることは「クエスト」として掲示板に貼る。終わったら、島の資源（金・木・肉）が少し増える
- 島には相棒が暮らしていて、パンを焼いたり昼寝をしたり、自分の暮らしをしている。こちらを急かさない
- クリアしたことは冒険日誌のカレンダーに残り、週と月に1通、相棒からふりかえりの手紙が届く
- 休んだ日も「冒険の1日」として残る。休むのに資源はかからない

対象は、毎日のやることを抱えているけれど、ふつうの ToDo アプリだと追われる気持ちになる人。

## 大事にしていること

機能を足すときは、まずここに合っているかを確かめる（くわしくは [design/DESIGN.md](design/DESIGN.md)）。

| 決まり | どういうこと |
|---|---|
| 責めない・せかさない | 期限を過ぎても、とがめることばは出さない。相棒は説教しない |
| 減らない | サボって失うもの、枯れるもの、下がる数字は作らない |
| 連続記録を作らない | 1日あいても何も失わない |
| 休むのも冒険 | 休むのにお金（資源）はかからない |
| 数字で見せない | 相棒のことばに★・回数・点数は出さない。不足（「あと120」など）も見せない |
| 動きは控えめ | 1画面で動く物は少なく、ゆっくり |
| ガチャを作らない | お金を払ってくじを引く仕組みは作らない |

## 機能

| 機能 | 説明 |
|---|---|
| クエスト | 題名・ジャンル（仕事・勉強・暮らし・健康・交流・趣味・休み・その他）・いつ（今日中／予定／しめきり／毎日／毎週）を決めて掲示板に貼る。大変さは書く時には聞かず、クリアした時に「余裕／ふつう／がんばった／限界だった」から選ぶ |
| 掲示板 | 「受注中」（今日やる・日にちやしめきりが7日以内）／「予定」（今週の表つき）／「かばん」（とっておいた物）の3つのタブ。しめきりのあるクエストは、日が変わっても終わっていなければ「かばん」へ。その日だけの物はそっと消える |
| おやすみの日 | 「今日は休む」で、その日はクエストもおやすみ |
| 島と相棒 | 相棒は時間でしていることが変わる。さわると話す。なかよし度はクリアで少しずつ上がり、下がらない。日付は朝4時に変わる（夜ふかしした日も「今日」のまま） |
| お客さん | 曜日と時間で、釣り人さん・修道士さん・弓使いさん・行商人さん・花火師さん・ゴブリンくんが島に来る。話す時はその人の顔が出る |
| 冒険日誌 | 月のカレンダーに、その日クリアしたジャンルの印が残る。月ごとのジャンルの割合も見られる |
| ふりかえりの手紙 | 週と月に1通、AI が相棒の口調で書く。手紙には1回だけ返事を書ける |
| ショップ | 「ごほうび」：資源と、自分で決めたごほうび（ケーキ、ゲーム1時間…）を交換する。「島の飾り」：島に置く物を買う |
| メモ帳 | 期限もノルマもない、ただのメモ |
| 空と時間 | 時間帯（朝・夕方・夜）で島の色が変わる。雲がときどき、ゆっくり流れる |
| 音 | 時間帯で変わる BGM と、押した時の音。設定でそれぞれ切れる |
| ログイン | パスキー（Face ID など）でログインすると、記録がサーバーにも保管され、機種変更しても戻せる（任意） |
| オフライン | ホーム画面に追加すると、電波がなくても開ける |

## アーキテクチャ

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture-dark.png">
  <img src="docs/readme/architecture.png" alt="システム構成図。スマホのブラウザで動く app.js と editor.js、Cloudflare Workers（画面の配信と /api）、Workers AI（Gemma 3 と Llama 3.3）、Durable Objects（ログインと記録）、GitHub の main から Workers Builds での自動公開">
</picture>

<sub>システム構成図。<a href="docs/readme/architecture.png">ライト版</a> / <a href="docs/readme/architecture-dark.png">ダーク版</a>。アイコンは Lucide（ISC）と Simple Icons（CC0）。ロゴは各社の商標。図の作り方は <a href="docs/readme/src/gen.js">docs/readme/src/gen.js</a></sub>

| 領域 | 技術 |
|---|---|
| 画面 | 素の JavaScript と Canvas 2D。フレームワークは使っていない。画面のレイアウトは自作の「島づくりエディタ」で作り、`app-pages.js` に書き出す |
| 描画 | `editor.js`。地面（草・台地・崖・水）のつなぎ目の自動処理、人や動物の歩き回り、9分割でのびる UI 部品、時間帯の色、雲 |
| 絵 | Tiny Swords（Pixel Frog）。新しい絵は描き足さず、素材の組み合わせだけで作る |
| サーバー | Cloudflare Workers。絵や画面のファイルは Static Assets から返し、`/api/*` だけ Worker で動かす |
| AI | Cloudflare Workers AI（`@cf/google/gemma-3-12b-it`、だめなら `@cf/meta/llama-3.3-70b-instruct-fp8-fast`） |
| 保管 | Durable Objects（SQLite）。ログインの情報と、人ごとの記録 |
| ログイン | パスキー（WebAuthn）。外部のライブラリを使わず、Worker の中で署名を確かめる（ES256・RS256） |
| アプリ化 | PWA。`build-pwa.py` が、アイコン・起動画面・オフライン用の設定を足して `dist-pwa/` を作る |

## AI の利用

- **使う場面**：週と月のふりかえりの手紙と、手紙への返事へのひとことだけ。相棒のふだんのセリフは、人が書いたものを使う。
- **決まりに合わない文は使わない**：AI の文に、ほめすぎ（えらい・すごい・さすが・がんばったね）、説教（しなきゃ・無理しないで・大丈夫だよ）、★ が入っていたら捨てて、次のモデルで書きなおす。どれもだめなら、用意してある手紙を使う。
- **学習に使われない AI を選んだ**：Cloudflare Workers AI は、送った内容をモデルの学習に使わない。API キーもいらない。
- **クエスト名を送るかは選べる**：設定の「手紙にクエスト名を使う」を切ると、クエスト名は送らない。
- 頼み方の考え方は [design/AI-PROMPT.md](design/AI-PROMPT.md)、セリフの決まりは [design/CHARACTER.md](design/CHARACTER.md)。

## ログインと記録の保管

| 場面 | どうなるか |
|---|---|
| ログインしない | 記録はスマホの中だけ（`localStorage`）。アプリを消すと記録も消える |
| ログインする | 設定の「ログイン」から、Google かパスキーで入る。パスワードはいらない |
| Google | もらうのは「だれか」を表す番号だけ（`openid`）。名前・メール・連絡先は受け取らない |
| パスキーで入っている人 | 「ログイン中」の窓の「Googleとつなぐ」で、同じ記録に Google でも入れるようになる |
| ログイン中 | 記録を変えるたびに、少し待ってからサーバーにもしまう。開いた時・閉じる時にもそろえる |
| 機種変更 | 新しい端末で、同じ Google（か、同じパスキー）でログインすると、記録が戻る |
| 2台でべつべつに進んだ | どちらを残すか聞く（勝手に上書きしない） |
| テスト版（`/test/`） | 本番と同じ鍵でログインできる。記録は別の場所にしまうので、本番とまざらない |

Worker の道：

| 道 | すること |
|---|---|
| `POST /api/letter` | 週・月のふりかえりの手紙を書く |
| `POST /api/reply` | 手紙への返事に、相棒がひとこと返す |
| `POST /api/auth/g-start`・`g-finish`、`GET /api/auth/g-callback` | Google でログイン（認可コード＋PKCE） |
| `POST /api/auth/reg-start`・`reg-finish` | パスキーを作る |
| `POST /api/auth/login-start`・`login-finish` | パスキーでログインする |
| `POST /api/auth/logout` | ログアウト |
| `POST /api/sync/get`・`put` | 記録を取り出す・しまう（ログインが必要。古い記録での上書きは 409 で止める） |

## デプロイ環境

| 環境 | 説明 |
|---|---|
| Cloudflare Workers | 本番。https://todooo.sakaida0226.workers.dev/ 。`main` に入ると Workers Builds が `build-pwa.py` を動かして公開する。管理画面での準備はいらない（Durable Objects は `wrangler.jsonc` の `migrations` で作られる） |
| ローカル（画面だけ） | `python3 -m http.server` で `app.html` を開く。AI の手紙とログインは動かない |
| ローカル（本番と同じ形） | `build-pwa.py` のあとに `npx wrangler dev` |

- **デモ版と本番版**：`design/island-editor/tools/build-pwa.py` の `PROD` を `True` にすると、お試しのボタンとデモの時計が消える（今は `False`）。
- 公開された版は、ページの中の `TODO_VER` で確かめられる。アプリは開いた時に新しい版を取りにいく。

### Google でログインの準備（1回だけ）

1. Google Cloud の「Google Auth Platform」で、ウェブアプリのクライアントを作る。リダイレクト URI は `https://todooo.sakaida0226.workers.dev/api/auth/g-callback`
2. クライアント ID を `wrangler.jsonc` の `GOOGLE_CLIENT_ID` に書く（公開してよい番号。空のあいだは、Google のボタンを出さない）
3. クライアント シークレットは、Cloudflare の管理画面で `GOOGLE_CLIENT_SECRET` という名前の「シークレット」にする（コードには書かない）

## 開発状況

- **できていること**：クエスト（今日中・予定・しめきり・毎日・毎週）、掲示板の3つのタブ、かばん、おやすみの日、島と相棒の暮らし、お客さん、なかよし度、冒険日誌、週と月のふりかえりの手紙（AI）と返事、ショップ（ごほうび・島の飾り）、メモ帳、時間帯の色、雲、BGM と効果音、パスキーでのログインと記録の保管、PWA（オフライン）、デモ用のボタン
- **これから**：
  - 手紙の「返事の返事」（返事を書くと、次の日に相棒が1回だけ答える）
  - ショップで相棒の服の色・島の草の色を変える
  - 島の育つ速さ（はじめは早く、だんだんゆっくり）
  - ネイティブアプリ化（Capacitor）とホーム画面のウィジェット
  - 本番版への切りかえ（`PROD = True`）

## ローカル開発

必要な環境：Python 3、Node.js（`wrangler` を使う時だけ）。

| コマンド | 説明 |
|---|---|
| `cd design/island-editor && python3 -m http.server 8000` | 画面だけを動かす（http://localhost:8000/app.html）。島づくりエディタは http://localhost:8000/index.html |
| `python3 design/island-editor/tools/build-pwa.py` | アプリ版を組み立てる（`dist-pwa/` ができる。git には入れない） |
| `npx wrangler dev` | 組み立てたアプリとサーバーをまとめて動かす（http://localhost:8787/） |

- `wrangler dev` で AI を使うには Cloudflare へのログインが必要。
- パスキーはアドレスが `localhost` の時に使える（`127.0.0.1` では使えない）。
- 開発用：`?hour=21` で時間帯を変えて見られる。

### 確かめ方

変えたら、スマホの大きさ（390×844）で全部の画面を開き、文字のはみ出しとエラーがないかを見る。見た目の決まり：

- 文字は 11px 以上
- ボタンの文字は、ボタンの幅の7割まで
- 新しい絵は描き足さず、Tiny Swords の素材だけで作る

## ディレクトリ構成

<details>
<summary>ファイルツリーを表示</summary>

```text
todooooooo
├── design/
│   ├── island-editor/                - アプリ本体
│   │   ├── app.html                  - 画面の入口（起動画面つき）
│   │   ├── app.js                    - アプリの中身（画面づくり・クエスト・相棒・お客さん・手紙・ログインと同期）
│   │   ├── editor.js                 - 描画のしくみ（島・物・UI 部品・雲・時間帯の色）。エディタと共用
│   │   ├── app-pages.js              - 各画面のレイアウト（エディタで作ったもの）
│   │   ├── pages.js                  - エディタのお手本ページ
│   │   ├── index.html                - 島づくりエディタ（パソコン向けの配置ツール）
│   │   ├── ts/                       - Tiny Swords の絵と、その設定（catalog.json）
│   │   ├── fonts/                    - 文字（梅干雑メモなど）
│   │   ├── music/ sfx/               - BGM と効果音
│   │   ├── pwa/                      - ホーム画面用のアイコンと起動画面の絵
│   │   ├── tools/                    - 組み立てと絵の準備の道具
│   │   │   ├── build-pwa.py          - アプリ版（dist-pwa/）を組み立てる
│   │   │   ├── edprep2.py / uiprep.py / uipack.py - 素材を ts/ に整理する
│   │   │   └── ……
│   │   ├── README.md                 - 島づくりエディタの使い方とデータの形
│   │   └── INVENTORY.md              - Tiny Swords の素材の一覧
│   │
│   ├── DESIGN.md                     - 設計書
│   ├── CHARACTER.md                  - 相棒とお客さんの性格・セリフの決まり
│   ├── WORLD.md                      - 島の世界と物語（たたき台）
│   ├── AI-PROMPT.md                  - AI にセリフを書かせる時の頼み方
│   ├── FACE-PROMPTS.md               - 相棒の顔の絵の頼み方
│   └── mock-*/                       - 見た目の見本（試作）
│
├── worker/                           - サーバー（Cloudflare Workers）
│   ├── index.js                      - 入口。AI の手紙（/api/letter・/api/reply）と道の振り分け
│   └── sync.js                       - パスキーでのログインと記録の保管（/api/auth/*・/api/sync/*）
│
├── docs/readme/                      - README 用のスクリーンショットと構成図（src/ は図を作るスクリプト）
├── assets-src/                       - 素材のダウンロードしたままのファイル（再配布 NG を含む）
├── audio/ images/                    - 最初の試作で使った素材
├── index.html / script.js / style.css - 最初の試作（今のアプリとは別物）
│
├── wrangler.jsonc                    - Cloudflare の設定（Static Assets・Workers AI・Durable Objects）
├── .gitignore                        - dist-pwa/ などを除外
└── README.md
```

</details>

## ドキュメント

| ファイル | 内容 |
|---|---|
| [design/DESIGN.md](design/DESIGN.md) | 設計書。コンセプト、やらないこと、画面、まだ決まっていないこと |
| [design/CHARACTER.md](design/CHARACTER.md) | 相棒とお客さんの性格、セリフの決まり |
| [design/WORLD.md](design/WORLD.md) | 島の世界と物語（たたき台） |
| [design/AI-PROMPT.md](design/AI-PROMPT.md) | AI にセリフを書かせる時の頼み方 |
| [design/FACE-PROMPTS.md](design/FACE-PROMPTS.md) | 相棒の顔の絵の頼み方 |
| [design/island-editor/README.md](design/island-editor/README.md) | 島づくりエディタの使い方とデータの形 |
| [design/island-editor/INVENTORY.md](design/island-editor/INVENTORY.md) | Tiny Swords の素材の一覧 |
| [assets-src/README.md](assets-src/README.md) | 素材集の作者とライセンス |
| [audio/CREDITS.md](audio/CREDITS.md) | 最初の試作の音のクレジット |

## 素材とライセンス

**このリポジトリは非公開のまま使う。** 再配布できない素材が入っている。

| 素材 | 使っている所 | 条件 |
|---|---|---|
| Tiny Swords（Pixel Frog） | 島・人・UI の絵（`design/island-editor/ts/`） | 商用・改造 OK、再配布・再販 NG（配布ページの条件） |
| 梅干雑メモ | 手書きの文字（`fonts/umeboshi_zatumemo.ttf`） | 無断での再配布禁止 |
| Springin' Sound Stock | BGM（`music/`） | 配布元の条件にしたがう |
| `audio/` の音 | 最初の試作 | [audio/CREDITS.md](audio/CREDITS.md) |
| `assets-src/` | 素材の元ファイル | [assets-src/README.md](assets-src/README.md) |

コードのライセンスはまだ決めていない。公開する時は、素材それぞれの条件をもう一度確かめる。
