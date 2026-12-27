// 冒険日誌：ログイン（Google・パスキー）と、記録の保管
// - Google：サーバーが Google に直接たしかめる（認可コード＋PKCE）。もらうのは「だれか」を表す番号だけで、名前もメールも受け取らない
// - パスキー：iPhone の顔認証などでログイン。パスワードもメールもいらない
// - 保管場所：Cloudflare の Durable Objects（このアプリ専用の小さな倉庫）。管理画面での準備はいらない
//   ・"auth" という倉庫：パスキーの鍵（公開鍵）・ログイン中のしるし・使い捨ての合図（challenge）
//   ・"u:<id>" という倉庫：その人の島の記録（まるごと1つ）。テスト版（/test/）の記録は "ut:<id>" に分ける
// 外部のサービスは使わない。島の記録は、この Cloudflare の中だけに置く。

import { DurableObject } from 'cloudflare:workers';

// ── 倉庫 ──
export class Store extends DurableObject {
  async get(k) { return (await this.ctx.storage.get(k)) ?? null; }
  async put(k, v) { await this.ctx.storage.put(k, v); }
  async del(k) { await this.ctx.storage.delete(k); }
  async take(k) { const v = (await this.ctx.storage.get(k)) ?? null; if (v !== null) await this.ctx.storage.delete(k); return v; }
  // すぐ要らなくなる物（合図など。exp つき）：しまっておき、期限が切れたらまとめて捨てる
  async putTmp(k, v) { await this.ctx.storage.put(k, v); if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + SWEEP); }
  async alarm() {
    let left = false;
    for (const prefix of ['ch:', 'g:', 'gp:']) {
      const m = await this.ctx.storage.list({ prefix, limit: 1000 }), old = [...m].filter(([, v]) => !(v && v.exp > Date.now())).map(([k]) => k);
      for (let i = 0; i < old.length; i += 128) await this.ctx.storage.delete(old.slice(i, i + 128));
      if (m.size > old.length || m.size === 1000) left = true;
    }
    if (left) await this.ctx.storage.setAlarm(Date.now() + SWEEP);
  }
  // Google の番号 → この人（uid）。はじめてなら uid をひもづける。もう別の人のものなら、そのまま返す（上書きしない）
  async claim(k, uid) { const cur = await this.ctx.storage.get(k); if (cur) return cur.uid; await this.ctx.storage.put(k, { uid, at: Date.now() }); return uid; }
}
const SWEEP = 10 * 60e3;
const box = (env, name) => env.STORE.get(env.STORE.idFromName(name));

// ── 小さな道具 ──
const enc = new TextEncoder();
const b64u = (buf) => { const b = new Uint8Array(buf); let s = ''; for (const x of b) s += String.fromCharCode(x); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = (s) => { s = String(s || '').replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const t = atob(s), b = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) b[i] = t.charCodeAt(i); return b; };
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));
const sha = async (b) => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const cat = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };

// CBOR（パスキーの中身の書き方）の読み取り。必要なぶんだけ
function cbor(buf) {
  let p = 0;
  const len = (ai) => { if (ai < 24) return ai; if (ai === 24) return buf[p++]; if (ai === 25) { const v = (buf[p] << 8) | buf[p + 1]; p += 2; return v; } if (ai === 26) { const v = ((buf[p] << 24) >>> 0) + (buf[p + 1] << 16) + (buf[p + 2] << 8) + buf[p + 3]; p += 4; return v; } throw new Error('cbor len'); };
  const item = () => {
    const b = buf[p++], mt = b >> 5, ai = b & 31;
    if (mt === 0) return len(ai);
    if (mt === 1) return -1 - len(ai);
    if (mt === 2) { const n = len(ai), v = buf.slice(p, p + n); p += n; return v; }
    if (mt === 3) { const n = len(ai), v = new TextDecoder().decode(buf.slice(p, p + n)); p += n; return v; }
    if (mt === 4) { const n = len(ai), a = []; for (let i = 0; i < n; i++) a.push(item()); return a; }
    if (mt === 5) { const n = len(ai), m = new Map(); for (let i = 0; i < n; i++) { const k = item(); m.set(k, item()); } return m; }
    if (mt === 7) { if (ai === 20) return false; if (ai === 21) return true; if (ai === 22) return null; }
    throw new Error('cbor type');
  };
  const v = item(); return { v, end: p };
}

// 公開鍵（COSE）→ ブラウザの鍵の形（JWK）
function coseToJwk(m) {
  const kty = m.get(1), alg = m.get(3);
  if (kty === 2 && alg === -7 && m.get(-1) === 1) return { alg: -7, jwk: { kty: 'EC', crv: 'P-256', x: b64u(m.get(-2)), y: b64u(m.get(-3)), ext: true } };
  if (kty === 3 && alg === -257) return { alg: -257, jwk: { kty: 'RSA', alg: 'RS256', n: b64u(m.get(-1)), e: b64u(m.get(-2)), ext: true } };
  throw new Error('key type');
}
// ES256 の署名（DER）→ WebCrypto の形（r||s）
function derToRaw(d) {
  let p = 2; if (d[1] & 0x80) p += d[1] & 0x7f;
  const int = () => { if (d[p++] !== 2) throw new Error('der'); const n = d[p++]; let v = d.slice(p, p + n); p += n; while (v.length > 32 && v[0] === 0) v = v.slice(1); const o = new Uint8Array(32); o.set(v, 32 - v.length); return o; };
  return cat(int(), int());
}
async function verifySig(key, data, sig) {
  if (key.alg === -7) { const k = await crypto.subtle.importKey('jwk', key.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']); return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, derToRaw(sig), data); }
  const k = await crypto.subtle.importKey('jwk', key.jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']); return crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, sig, data);
}

// clientDataJSON を確かめる（種類・合図・どのページからか）
async function checkClient(env, cdj, type, origin) {
  const c = JSON.parse(new TextDecoder().decode(cdj));
  if (c.type !== type) throw new Error('type');
  if (c.origin !== origin) throw new Error('origin');
  const ok = await box(env, 'auth').take('ch:' + c.challenge); // 使い捨て
  if (!ok || ok.exp < Date.now() || ok.type !== type) throw new Error('challenge');
  return ok;
}
// authenticatorData のはじめ：rpIdHash(32) flags(1) count(4)
async function checkAuthData(ad, host) {
  if (!same(ad.slice(0, 32), await sha(enc.encode(host)))) throw new Error('rp');
  if (!(ad[32] & 1)) throw new Error('presence');
  return { flags: ad[32], count: ((ad[33] << 24) >>> 0) + (ad[34] << 16) + (ad[35] << 8) + ad[36] };
}

// test：テスト版でログインしたしるし。どちらの倉庫を使うかは、ここで決まる（あとから送られてきた値では変えられない）
async function newSession(env, uid, test) {
  const tok = b64u(rand(32));
  await box(env, 'auth').put('s:' + b64u(await sha(enc.encode(tok))), { uid, at: Date.now(), ...(test ? { test: true } : {}) });
  return tok;
}
// ログイン中の人の、記録の倉庫（ログインしていなければ null）
async function myBox(env, req) { const s = await mySession(env, req); return s ? box(env, (s.test ? 'ut:' : 'u:') + s.uid) : null; }
async function mySession(env, req) {
  const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!tok || tok.length > 100) return null;
  const s = await box(env, 'auth').get('s:' + b64u(await sha(enc.encode(tok))));
  return s;
}

// ── Google でログイン ──
// ① g-start：Google に行く先を作る。合言葉を3つ用意する
//    state（行きと帰りをつなぐ）・cookie（始めたブラウザだけが終えられる。人に送りつけて横取りするのを防ぐ）・poll（結果を受け取るのは始めたアプリだけ）
// ② Google から g-callback に戻る：Google に直接たしかめて、結果を poll の場所に置き、アプリに戻す
// ③ g-finish：アプリが poll を見せて、ログインのしるしを受け取る（1回だけ）
const G_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth', G_TOKEN = 'https://oauth2.googleapis.com/token', G_COOKIE = '__Host-g';
const gOn = (env) => !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.STORE);
const hash = async (s) => b64u(await sha(enc.encode(s)));
const gCookie = (v, age) => `${G_COOKIE}=${v}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=${age}`;

async function googleStart(env, req, d, origin) {
  if (!gOn(env)) return [{ error: 'google off' }, 503];
  if (req.headers.get('origin') !== origin) return [{ error: 'origin' }, 403];
  let link = null; if (d.link === true) { const s = await mySession(env, req); if (!s) return [{ error: 'login' }, 401]; link = s.uid; }
  const state = b64u(rand(32)), ck = b64u(rand(32)), poll = b64u(rand(32)), nonce = b64u(rand(16)), ver = b64u(rand(32)), ph = await hash(poll);
  await box(env, 'auth').putTmp('g:' + (await hash(state)), { ck: await hash(ck), ph, nonce, ver, link, test: d.test === true, exp: Date.now() + 10 * 60e3 });
  const q = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: origin + '/api/auth/g-callback', response_type: 'code', scope: 'openid', state, nonce, code_challenge: await hash(ver), code_challenge_method: 'S256', prompt: 'select_account' });
  return [{ url: G_AUTH + '?' + q, poll }, 200, { 'set-cookie': gCookie(ck, 600) }];
}
const gPage = (t, home) => new Response(`<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>冒険日誌</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;text-align:center;background:#3b2a20;color:#f3e7c4;font:18px/1.8 sans-serif"><p style="margin:0">${t}</p><a href="${home}" style="color:#7dd5bc">もどる</a></body></html>`,
  { status: 400, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'set-cookie': gCookie('', 0) } });

export async function googleCallback(req, env) {
  const url = new URL(req.url), origin = url.origin; if (!gOn(env)) return gPage('いまは使えない。', '/');
  const auth = box(env, 'auth'), state = url.searchParams.get('state') || '', g = state.length < 100 ? await auth.take('g:' + (await hash(state))) : null; // 使い捨て
  if (!g || g.exp < Date.now()) return gPage('時間が切れた。<br>もう一度ためしてね。', '/');
  const home = g.test ? '/test/' : '/', ck = ((req.headers.get('cookie') || '').match(/(?:^|;\s*)__Host-g=([\w-]+)/) || [])[1] || '';
  if (!ck || (await hash(ck)) !== g.ck) return gPage('ログインを始めた画面と、ちがう画面に戻った。<br>アプリにもどって、もう一度ためしてね。', home);
  const done = async (v) => { await auth.putTmp('gp:' + g.ph, { ...v, exp: Date.now() + 10 * 60e3 }); return new Response(null, { status: 302, headers: { location: home, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'set-cookie': gCookie('', 0) } }); };
  const code = url.searchParams.get('code'); if (!code) return done({ err: 'cancel' }); // Google の画面でやめた
  try {
    const r = await fetch(env.GOOGLE_TOKEN_URL || G_TOKEN, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: origin + '/api/auth/g-callback', grant_type: 'authorization_code', code_verifier: g.ver }) });
    const t = await r.json(); if (!r.ok || !t.id_token) { console.error('google token', r.status, t && t.error); return done({ err: 'google' }); }
    // この札は Google から https で直接もらったもの。中身が、このアプリあて・今回の分・期限内かを確かめる
    const c = JSON.parse(new TextDecoder().decode(unb64u(String(t.id_token).split('.')[1])));
    if (!['https://accounts.google.com', 'accounts.google.com'].includes(c.iss) || c.aud !== env.GOOGLE_CLIENT_ID || c.nonce !== g.nonce || !(c.exp * 1000 > Date.now()) || typeof c.sub !== 'string' || !c.sub) { console.error('google claims'); return done({ err: 'google' }); }
    const uid = await auth.claim('gid:' + (await hash('google:' + c.sub)), g.link || b64u(rand(16)));
    if (g.link && uid !== g.link) return done({ err: 'used' }); // この Google は、別の記録で使っている
    return done(g.link ? { linked: true } : { uid, test: g.test });
  } catch (e) { console.error('google', e && e.name); return done({ err: 'google' }); }
}
async function googleFinish(env, d) {
  const k = 'gp:' + (await hash(String(d.poll || '').slice(0, 100))), auth = box(env, 'auth'), v = await auth.take(k); // 1回だけ
  if (!v || v.exp < Date.now()) return [{ wait: true }, 200];
  if (v.err) return [{ err: v.err }, 200]; if (v.linked) return [{ linked: true }, 200];
  return [{ token: await newSession(env, v.uid, v.test) }, 200];
}

const MAX_STATE = 1_500_000; // 島の記録は 1.5MB まで（ふつうはずっと小さい）

// ── 受け口 ──
export async function handleSync(path, req, env, json) {
  if (!env.STORE) return json({ error: 'no store' }, 503);
  const url = new URL(req.url), host = url.hostname, origin = url.origin;
  const raw = await req.text(); if (raw.length > MAX_STATE + 10000) return json({ error: 'too large' }, 413);
  let d = {}; if (raw) { try { d = JSON.parse(raw); } catch (e) { return json({ error: 'bad json' }, 400); } }
  const auth = box(env, 'auth');
  try {
    if (path === '/api/auth/g-start') return json(...(await googleStart(env, req, d, origin)));
    if (path === '/api/auth/g-finish') return json(...(await googleFinish(env, d)));
    // パスキーを作る：合図を出す
    if (path === '/api/auth/reg-start') {
      const ch = b64u(rand(32)), uid = b64u(rand(16));
      await auth.putTmp('ch:' + ch, { type: 'webauthn.create', uid, exp: Date.now() + 5 * 60e3 });
      return json({ challenge: ch, uid, rpId: host });
    }
    // パスキーを作る：できた鍵をしまう
    if (path === '/api/auth/reg-finish') {
      const cdj = unb64u(d.clientDataJSON), ch = await checkClient(env, cdj, 'webauthn.create', origin);
      const att = cbor(unb64u(d.attestationObject)).v, ad = att.get('authData');
      const f = await checkAuthData(ad, host);
      if (!(f.flags & 0x40)) throw new Error('no cred');
      const idLen = (ad[53] << 8) | ad[54], credId = ad.slice(55, 55 + idLen), key = coseToJwk(cbor(ad.slice(55 + idLen)).v);
      const cid = b64u(credId);
      if (await auth.get('c:' + cid)) throw new Error('exists');
      await auth.put('c:' + cid, { uid: ch.uid, key, count: f.count, at: Date.now() });
      return json({ token: await newSession(env, ch.uid, d.test === true), uid: ch.uid });
    }
    // ログイン：合図を出す
    if (path === '/api/auth/login-start') {
      const ch = b64u(rand(32));
      await auth.putTmp('ch:' + ch, { type: 'webauthn.get', exp: Date.now() + 5 * 60e3 });
      return json({ challenge: ch, rpId: host });
    }
    // ログイン：署名を確かめる
    if (path === '/api/auth/login-finish') {
      const cdj = unb64u(d.clientDataJSON); await checkClient(env, cdj, 'webauthn.get', origin);
      const c = await auth.get('c:' + String(d.id || '').slice(0, 400)); if (!c) return json({ error: 'unknown' }, 401);
      const ad = unb64u(d.authenticatorData), f = await checkAuthData(ad, host);
      if (!(await verifySig(c.key, cat(ad, await sha(cdj)), unb64u(d.signature)))) return json({ error: 'sig' }, 401);
      if (f.count && c.count && f.count <= c.count) return json({ error: 'count' }, 401); // 鍵のコピーを防ぐ（iPhone はいつも 0）
      if (f.count) { c.count = f.count; await auth.put('c:' + d.id, c); }
      return json({ token: await newSession(env, c.uid, d.test === true), uid: c.uid });
    }
    if (path === '/api/auth/logout') {
      const tok = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
      if (tok) await auth.del('s:' + b64u(await sha(enc.encode(tok))));
      return json({ ok: true });
    }
    // 島の記録：とってくる
    if (path === '/api/sync/get') {
      const u = await myBox(env, req); if (!u) return json({ error: 'login' }, 401);
      const s = await u.get('state');
      return json(s ? { ts: s.ts, state: s.state } : { ts: 0, state: null });
    }
    // 島の記録：しまう（新しいほうだけ）
    if (path === '/api/sync/put') {
      const u = await myBox(env, req); if (!u) return json({ error: 'login' }, 401);
      const ts = +d.ts || 0, state = String(d.state || '');
      if (!state || state.length > MAX_STATE) return json({ error: 'size' }, 413);
      const cur = await u.get('state');
      if (cur && cur.ts !== (+d.base || 0) && !d.force) return json({ ok: false, ts: cur.ts }, 409); // この端末が知らないうちに、ほかの端末でしまわれていた
      await u.put('state', { ts, state });
      return json({ ok: true, ts });
    }
  } catch (e) { return json({ error: 'auth', why: String(e && e.message || e).slice(0, 40) }, 400); }
  return json({ error: 'not found' }, 404);
}
