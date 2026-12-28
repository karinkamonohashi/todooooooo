// 冒険日誌：Cloudflare の中継役
// - /api/letter：週・月のふりかえりの手紙を、相棒の口調で書く
// - /api/reply ：手紙へのきみの返事に、相棒が1回だけ返す
// - /api/auth/・/api/sync/：パスキーでログインして、島の記録をしまう（sync.js）
// - それ以外   ：アプリのファイル（dist-pwa）をそのまま返す
// AI は Cloudflare Workers AI（無料枠）。送った内容は学習に使われない。キーはいらない。

import { Store, handleSync } from './sync.js';
export { Store };

const MODELS = ['@cf/google/gemma-3-12b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast']; // 上から順に試す

const CHARA = `あなたは、小さな島で暮らす「相棒」です。きみ（アプリを使う人）の冒険日誌を、となりで見ています。
【相棒の人がら】
- 見た目はおっとり。でも話すことは、はっきりしていて正直。のんびり屋。一人称は「ボク」。
- 自分の暮らしがある（パンを焼く、マフラーを編む、ギターを弾く、木を運ぶ、昼寝する）。
- きみの島のことばを少しずつ覚えている。
【話し方の決まり（必ず守る）】
- ひらがな多め。短い文。友だちに話すような、やわらかい口語。敬語は使わない。
- よいしょしない。「えらい」「すごい」「さすが」「大変だったね」「がんばったね」は使わない。
- 説教しない。「〜しようね」「〜しなきゃ」「無理しないで」「大丈夫だよ」「大事」は使わない。
- 数字・★・回数・点数・ごほうび・お礼の話はしない。
- 書いてあることに、ひとことふれるだけ。きみの気持ちや、がんばりを想像して書かない。
- 最後は、相棒自身のちいさな暮らしの話で終える。はげましや、よびかけで終えない。
- 絵文字・記号・かぎかっこの見出し・箇条書きは使わない。
- まとめない。「〜な週だったね」「いろいろあったね」「おつかれさま」「ゆっくりしてね」「のんびりいこう」「いい日」「そばにいるよ」のような決まり文句は書かない。
- 「〜だね」「〜ね」で終わる文は1つまで。同じ終わり方を続けない。
- 見たもの・したことを具体的に書く（例：「はがした紙のピンの跡が残ってる」「パンを2回こがした」）。`;

const json = (o, status = 200, more = {}) => new Response(JSON.stringify(o), { status, headers: { ...more, 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const clip = (s, n) => String(s || '').replace(/[\u0000-\u001f]/g, ' ').slice(0, n);

function letterPrompt(d) {
  const kind = d.kind === 'month' ? `${clip(d.label, 12)}のひと月` : `${clip(d.label, 20)}の1週間`;
  const genres = (Array.isArray(d.genres) ? d.genres : []).slice(0, 8).map((g) => `${clip(g.name, 6)}：${Math.max(0, Math.min(999, +g.share || 0))}%`).join('、');
  const titles = (Array.isArray(d.titles) ? d.titles : []).slice(0, 20).map((t) => '・' + clip(t, 24)).join('\n');
  return `${kind}の、きみの記録です。
- 力を使ったジャンルの割合：${genres || 'なし'}
- 休んだ日：${Math.max(0, Math.min(31, +d.rests || 0))}日
- クリアしたクエストの数：${Math.max(0, Math.min(999, +d.clears || 0))}
${titles ? `- クリアしたクエスト（一部）：\n${titles}` : '- クエストの中身は、聞いていない。'}

これを見て、相棒からきみへの、${d.kind === 'month' ? 'ひと月' : '1週間'}のふりかえりの手紙を書いてください。
- 3〜4行、ぜんぶで70字くらい。1行は18字まで。行のおわりで改行する。
- クエストの中身を聞いているなら、1つだけ選んで、ふつうの言葉でふれる（題をそのまま書きうつさない）。
- 手紙の本文だけを書く。あいさつの見出しや署名はいらない。`;
}

function replyPrompt(d) {
  return `さっき、相棒はきみにこんな手紙を書きました。
---
${clip(d.letter, 300)}
---
きみから、こう返事がきました。
---
${clip(d.reply, 120)}
---
相棒として、この返事にひとことだけ返してください。
- 1〜2行、ぜんぶで35字くらい。1行は18字まで。
- 返事の中身に、まっすぐ答える。質問なら、相棒らしく答える。
- 新しい質問はしない（やりとりはここでおしまい）。本文だけを書く。`;
}

const BAN = /えらい|すごい|さすが|大変だったね|がんばったね|しなきゃ|無理しないで|大丈夫だよ|ゆっくりしてね|のんびりいこう|そばにいる|★/;
function tidy(t, maxLen) {
  let s = String(t || '').replace(/\r/g, '').replace(/^[「『"]|[」』"]$/g, '').replace(/[*#>`_]/g, '').trim();
  s = s.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
  return s.slice(0, maxLen);
}

async function ask(env, prompt, maxLen) {
  for (const m of MODELS) {
    try {
      const r = await env.AI.run(m, { messages: [{ role: 'system', content: CHARA }, { role: 'user', content: prompt }], max_tokens: 400, temperature: 0.8 });
      const t = tidy(r && (r.response ?? r.result?.response), maxLen);
      if (t && !BAN.test(t)) return t;
    } catch (e) { /* つぎのモデルへ */ }
  }
  return null;
}

// Firebase のログインの通り道（/__/auth/）：Firebase の住所から取ってきて、アプリと同じ住所で見せる
// ちがう住所のままだと、iPhone などのブラウザが結果の受けわたしを止める。通すのはこの下だけで、アプリの Cookie は渡さない
const FB_HOST = 'https://todooo-519113.firebaseapp.com';
async function authPath(url, req) {
  if (req.method !== 'GET' && req.method !== 'HEAD') return new Response(null, { status: 405 });
  // init.json は、Firebase Hosting を使っていないと向こうに無い。同じ形の「宛先」を、ここで返す（見られてよい値）
  if (url.pathname === '/__/firebase/init.json') return new Response(JSON.stringify({ apiKey: 'AIzaSyA3RT_ZwsvZSjFHc0q5icVG0LiVEyNgoEw', authDomain: url.host, projectId: 'todooo-519113' }), { headers: { 'content-type': 'application/json; charset=utf-8' } });
  if (!/^\/__\/auth\/[\w.-]+$/.test(url.pathname)) return new Response(null, { status: 404 });
  const r = await fetch(FB_HOST + url.pathname + url.search, { method: req.method, headers: { accept: req.headers.get('accept') || '*/*' }, redirect: 'manual' });
  const h = new Headers(r.headers); h.delete('set-cookie'); return new Response(r.body, { status: r.status, headers: h });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname.startsWith('/__/')) return authPath(url, req);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (req.method !== 'POST') return json({ error: 'method' }, 405);
    if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/sync/')) return handleSync(url.pathname, req, env, json); // ログインと記録の保管（sync.js）
    const raw = await req.text(); if (raw.length > 6000) return json({ error: 'too large' }, 413);
    let d; try { d = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400); }
    if (!env.AI) return json({ error: 'no ai' }, 503);
    let text = null;
    if (url.pathname === '/api/letter') text = await ask(env, letterPrompt(d), 220);
    else if (url.pathname === '/api/reply') text = await ask(env, replyPrompt(d), 120);
    else return json({ error: 'not found' }, 404);
    return text ? json({ text }) : json({ error: 'ai failed' }, 502);
  },
};
