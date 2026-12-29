<div align="center">

<img src="design/island-editor/pwa/icon-512.png" width="88" alt="冒険日誌 Todooo のアイコン">

# 冒険日誌 Todooo

**やり残しても責めない、島で暮らす ToDo アプリ**

やることを「クエスト」として掲示板に貼り、終わったら日誌に残します。<br>
何日か休んでも、集めた物は減りません。

**[アプリを開く](https://todooo.sakaida0226.workers.dev/)**（ログインなしで使えます）<br>
[お試し版](https://todooo.sakaida0226.workers.dev/test/)（設定から、見本の記録を入れられます）

[役割分担](#役割分担) ・ [できること](#できること) ・ [工夫したこと](#工夫したこと) ・ [しくみ](#しくみ) ・ [動かし方](#動かし方)

</div>

<table>
  <tr>
    <td align="center" width="33%">
      <img src="docs/readme/home.png" width="240" alt="ホーム画面。島の家のそばに相棒がいて、「ひつじを数えてたら、一匹動いちゃった。」と話している">
      <br><sub><b>島</b><br>相棒が暮らしている</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/readme/board.png" width="240" alt="掲示板。皿洗い、レポート、ストレッチ、友だちに連絡の4枚の紙が貼ってある">
      <br><sub><b>掲示板</b><br>やることを紙に書いて貼る</sub>
    </td>
    <td align="center" width="33%">
      <img src="docs/readme/journal.png" width="240" alt="冒険日誌。12月のカレンダーに、その日終えたことの絵が並んでいる">
      <br><sub><b>冒険日誌</b><br>終わったことが絵で残る</sub>
    </td>
  </tr>
</table>

<sub>画面は見本の記録です。絵の素材は Tiny Swords（Pixel Frog）。</sub>

## どんなアプリ？

毎日は、何かに追われる日々ではなく、ひとつの冒険。

やり残しが赤くなったり、連続記録が途切れたりする ToDo アプリがあります。それを見て、アプリを開くのがいやになる人のために作っています。

足す機能より先に、**やらないこと**を決めました。

| 決まり | どうしているか |
|---|---|
| 責めない | 期限を過ぎても、しかる言葉を出さない |
| 減らない | 休んでも、集めた資源や、相棒とのなかよし度は下がらない |
| 連続記録を作らない | 何日あいても、何も途切れない |
| 休むのも冒険 | 「今日は休む」を押した日も、日誌に1日として残る |

機能を足す時は、この決まりに合うかを先に見ます。全部の決まりは[設計書](design/DESIGN.md)にあります。

## 役割分担

個人制作です。コードは、おもに Claude Code に書いてもらっています。

| だれが | したこと |
|---|---|
| 私 | 何を作るか・やめるかを決める。画面を触って、変な所を言葉にして直してもらう。最後に出すかどうかを決める |
| Claude Code | プログラムとテストを書く。調べものをする。直し方の案を出す |

AI の案をそのまま使わなかった例：

- **相棒のセリフ**: うそっぽく感じたので、作り直しを頼んだ。一覧で読める画面を作ってもらい、読んで意味が分からないセリフを伝えて、直してもらった
- **おやすみ券**: 「今日は休む」ボタンがあれば足りるので、外した

## できること

- **クエスト**: 今日中・日にち・しめきり・くり返し・いつか、から選んで貼る
- **島の相棒**: 時間によって、していることが変わる。話しかけると、自分の暮らしの話をする
- **冒険日誌**: 終わったことが、カレンダーに絵で残る。休んだ日も残る
- **ふりかえりの手紙**: 週と月に1通、AI が相棒の言葉で手紙を書く
- **ごほうび**: 集めた資源を、自分で決めたごほうび（ケーキ、ゲーム1時間など）と交換する
- **オフライン**: 一度開けば、電波がなくても使える。スマホのホーム画面にも置ける

パソコンでは、画面の広さに合わせて並べ方が変わります。日誌は見開きの本になります。

<img src="docs/readme/pc-journal.png" width="720" alt="パソコンで開いた冒険日誌。左のページにカレンダー、右のページにその日の記録とジャンルごとの棒グラフ">

くわしい動きは [docs/features.md](docs/features.md) にまとめています。

## 工夫したこと

### 1. クリアしたのに、クエストが消えない

- **問題**: クエストをクリアしても、紙が消えず、記録も残らなくなった
- **原因**: 同じ名前の関数 `settle` が2つあった。JavaScript はエラーを出さず、後ろの1つだけを使う。同期を直した時に足した関数が、クリアの関数を上書きしていた
- **直し方**: 名前を分けた。さらに、同じ名前の関数が2つあると[ビルド](design/island-editor/tools/build-pwa.py)が止まるようにした
- **確かめ方**: 掲示板とホームからクリアし、記録が残るかを、スマホとパソコンの大きさで[テスト](tests/clear.test.cjs)する

### 2. 2台で使うと、古い記録が新しい記録を消してしまう

- **問題**: スマホで進めたあと、古いままのパソコンが保存すると、スマホの分が消える
- **直し方**: 保存する時に「最後にそろえた時刻」も送る。[サーバー](worker/sync.js)の時刻と違えば、保存を止めて 409（食いちがい）を返す。両方で進んでいた時は、どちらを残すかを本人に聞く
- **確かめ方**: 圏外や、返事が途中で届かない場合も入れて、アプリ側の動きを35項目[テスト](tests/sync.test.cjs)する（サーバーはにせ物を使う）

### 3. 293本のセリフを、手では確かめられない

- **問題**: セリフは、曜日・時間・季節・前に話した日で出し分ける。全部を見るには1年かかる
- **直し方**: [原稿](design/lines/talks.json)に条件を日本語で書き、[変換の道具](design/island-editor/tools/build-talks.cjs)でデータにする。読めない条件や、長すぎる行があれば止まる
- **確かめ方**: [テスト](tests/talks.test.cjs)で時計を1年分進めながら話しかけ、寝ている時や休みの日に合わない話をしないか、同じ話を14日以内にくり返さないか、一度も出ない話がないかを調べる（日誌と手紙用のセリフは除く）

### 4. AI の手紙が、ほめたり説教したりする

<img src="docs/readme/letter.png" width="300" align="right" alt="週の手紙。「本を読む」の紙、終わったんだね。はしごを借りた。裏に戻してある。">

- **問題**: 「えらい」「無理しないで」などを使わないように頼んでも、AI は必ず守るとは限らない
- **直し方**: [サーバー](worker/index.js)で文を調べ、使わない言葉が入っていたら捨てて、別の AI に頼む。それもだめなら、用意してある手紙を出す（画像は、用意してある手紙）
- **残っている課題**: 言葉の一覧で調べるので、言い方を変えた説教は通ることがある

<br clear="right">

## しくみ

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/readme/architecture-dark.png">
  <img src="docs/readme/architecture.png" alt="システム構成図。ブラウザで動く app.js と editor.js、Cloudflare Workers、Workers AI、Durable Objects、GitHub の main からの自動公開">
</picture>

<sub>本番の構成です。テスト版（/test/）のログインと記録には Firebase を使っています。</sub>

| 使ったもの | 何のために使ったか |
|---|---|
| JavaScript、Canvas 2D | 島と画面を描く。フレームワークは使っていない |
| Cloudflare Workers | 画面を配る。`/api/` でログイン・記録・手紙を受け持つ |
| Durable Objects（SQLite） | 人ごとの記録を、1か所で順番に保存する |
| Workers AI（Gemma 3、Llama 3.3） | ふりかえりの手紙を書く。Llama は予備 |
| パスキー（WebAuthn） | パスワードなしのログイン。鍵のうち、サーバーに置くのは公開鍵だけ |
| Python、Node.js | アプリの組み立てとテスト |

画面の並びは、このアプリのために作った「[島づくりエディタ](design/island-editor/README.md)」で作り、データとして書き出しています。

## 動かし方

Python 3 と Node.js が必要です。

```bash
python3 design/island-editor/tools/build-pwa.py   # 組み立てる（dist-pwa/ ができる）
npx wrangler dev                                  # http://localhost:8787/ で開く
```

テストは手で動かします。`talks` と `clear` は、組み立てたあとに動かします（Playwright が必要）。

```bash
node tests/sync.test.cjs    # 2台で使った時に、記録が消えないか
node tests/talks.test.cjs   # 1年分話しかけて、おかしなセリフが出ないか
node tests/clear.test.cjs   # クリアしたら、記録が残るか
```

公開のしかたや、くわしい手順は [docs/develop.md](docs/develop.md) にあります。

## フォルダ

```text
todooooooo
├── design/
│   ├── island-editor/   - アプリ本体（app.js、editor.js）と島づくりエディタ
│   ├── lines/           - セリフの原稿
│   └── DESIGN.md        - 設計書
├── worker/              - サーバー（手紙、ログイン、記録）
├── firebase/            - テスト版のログインと記録
├── tests/               - テスト
└── docs/                - くわしい説明と、README の画像
```

## これから

- 本番でも Google でログインできるように、ログインと記録を Firebase に移す
- AI の使いすぎを防ぐために、手紙の回数に上限をつける
- セリフのほかに、島も少しずつ育つようにする

## 資料

| ファイル | 内容 |
|---|---|
| [design/DESIGN.md](design/DESIGN.md) | 設計書。考え方、やらないこと、画面 |
| [design/CHARACTER.md](design/CHARACTER.md) | 相棒とお客さんの性格、セリフの決まり |
| [docs/features.md](docs/features.md) | 機能のくわしい動き |
| [docs/server.md](docs/server.md) | ログイン、記録の保管、AI、API |
| [docs/develop.md](docs/develop.md) | 組み立て、公開、フォルダの中身 |

## 素材とライセンス

配ってはいけない素材（Tiny Swords、梅干雑メモなど）が入っているため、このリポジトリは非公開です。素材ごとの作者と条件は [docs/develop.md](docs/develop.md#素材とライセンス) にあります。
