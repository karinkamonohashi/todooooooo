// Firebase とのつなぎ（ログインと、島の記録の保管）。design/island-editor/fb.js は、これを組み立てた物（作り方は firebase/README.md）
// app.js からは window.TODO_FB だけを使う。画面のことは、ここには書かない
import { initializeApp } from 'firebase/app';
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, signOut, connectAuthEmulator, signInWithCredential } from 'firebase/auth';
import { getFirestore, doc, getDoc, runTransaction, connectFirestoreEmulator } from 'firebase/firestore/lite';

// 「どの Firebase か」の宛先。見られてよい（守るのは firestore.rules と、承認済みドメイン）
const CONF = { apiKey: 'AIzaSyA3RT_ZwsvZSjFHc0q5icVG0LiVEyNgoEw', projectId: 'todooo-519113', messagingSenderId: '898672147442', appId: '1:898672147442:web:b81d86837df9547e22096b' };
const TEST = !!window.TODO_TEST, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// ログインの通り道（/__/auth/）を、アプリと同じ住所にする（worker/index.js が中継）。ちがう住所だと、iPhone などで結果を受け取れない
const app = initializeApp({ ...CONF, authDomain: local ? 'todooo-519113.firebaseapp.com' : location.host }, TEST ? 'test' : 'todooo'); // 名前を分けて、テスト版と本番のログインを別々にする
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence], popupRedirectResolver: browserPopupRedirectResolver });
auth.languageCode = 'ja';
const db = getFirestore(app);
if (EMU) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8089); }

const ref = (uid) => doc(db, TEST ? 'test' : 'users', uid);
const me = async () => { await auth.authStateReady(); return auth.currentUser ? auth.currentUser.uid : null; };
const google = () => { const p = new GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };
const code = (e) => { const c = String(e && e.code); return /permission-denied|unauthenticated/.test(c) ? 403 : /resource-exhausted/.test(c) ? 429 : 0; }; // 429：1日の無料枠を使いきった

window.TODO_FB = {
  me,
  // ホーム画面のアプリでは別の窓が開けないので、画面ごと Google に行って、もどってくる
  async login(redirect) { if (redirect) return signInWithRedirect(auth, google()); return (await signInWithPopup(auth, google())).user.uid; },
  async back() { const r = await getRedirectResult(auth); return r ? r.user.uid : null; },
  logout: () => signOut(auth),
  // 返事の形は、worker/sync.js の /api/sync/ と同じ（app.js の「そろえる」しくみを、そのまま使う）
  async get(uid) {
    if ((await me()) !== uid) return { ok: false, status: 401 };
    try { const s = await getDoc(ref(uid)); return s.exists() ? { ok: true, ts: s.data().ts, state: s.data().state } : { ok: true, ts: 0, state: null }; } catch (e) { return { ok: false, status: code(e) }; }
  },
  async put(uid, { ts, base, state, force }) {
    if ((await me()) !== uid) return { ok: false, status: 401 };
    try {
      return await runTransaction(db, async (t) => { // 見てからしまうまでを、ひとまとめに（2台が同時でも、どちらかはやりなおしになる）
        const s = await t.get(ref(uid)); if (s.exists() && s.data().ts !== base && !force) return { ok: false, status: 409, ts: s.data().ts };
        t.set(ref(uid), { ts, state }); return { ok: true, ts };
      });
    } catch (e) { return { ok: false, status: code(e) }; }
  },
  ...(EMU ? { fake: async (sub) => (await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub, email: sub + '@example.com', email_verified: true })))).user.uid } : {}),
};
