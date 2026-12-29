# ログイン・記録・AI

[README](../README.md) の「しくみ」の続き。サーバーのコードは [worker/](../worker/)。

## ログインと記録の保管

| 場面 | どうなるか |
|---|---|
| ログインしない | 記録は端末の中だけ（`localStorage`）。アプリの記録を消すと、もどせない |
| ログインする | 設定の「ログイン」から、パスキー（Face ID など）で入る。パスワードはいらない |
| ログイン中 | 記録を変えるたびに、少し待ってからサーバーにもしまう。開いた時・閉じる時にもそろえる |
| 機種変更 | 新しい端末で、同じ鍵でログインすると、記録がもどる |
| 2台でべつべつに進んだ | どちらを残すか聞く（勝手に上書きしない）。使わないほうも、端末に控えを3つまで残す |

パスキーの確認は、外部のライブラリを使わず、Worker の中で書いている（ES256・RS256。暗号の計算は Web Crypto）。

### テスト版（/test/）

Google でログインして、記録は Firebase（Firestore）にしまう。本番とは別の場所なので、まざらない。くわしくは [firebase/README.md](../firebase/README.md)。

## AI の手紙

- **使う場面**：週と月のふりかえりの手紙と、手紙への返事へのひとことだけ。
- **使う AI**：Cloudflare Workers AI の `@cf/google/gemma-3-12b-it`。だめなら `@cf/meta/llama-3.3-70b-instruct-fp8-fast`。
- **決まりに合わない文は使わない**：ほめすぎ（えらい・すごい など）、説教（しなきゃ・無理しないで など）が入っていたら捨てる。
- **送る物**：ジャンルの割合、休んだ日数、クリアの数、クエストの題名。設定の「手紙に題名を使う」を切ると、題名は送らない。手紙に返事を書いた時は、手紙の本文と返事の文を送る。
- 頼み方の考え方は [design/AI-PROMPT.md](../design/AI-PROMPT.md)。

## API

| 道 | すること |
|---|---|
| `POST /api/letter` | 週・月のふりかえりの手紙を書く |
| `POST /api/reply` | 手紙への返事に、相棒がひとこと返す |
| `POST /api/auth/reg-start`・`reg-finish` | パスキーを作る |
| `POST /api/auth/login-start`・`login-finish` | パスキーでログインする |
| `POST /api/auth/logout` | ログアウト |
| `POST /api/sync/get`・`put` | 記録を取り出す・しまう（ログインが必要。古い記録での上書きは 409 で止める） |
| `GET /__/auth/*`・`/__/firebase/init.json` | テスト版の Google ログインを、Firebase に中継する |
