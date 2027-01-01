/* みんなの口コミ・豆の投稿（Firebase Firestore） */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app-check.js';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-ai.js';
import { getFirestore, collection, addDoc, getDocs, getDoc, setDoc, doc as fdoc, documentId, query, where, orderBy, limit, serverTimestamp, getCountFromServer } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

const cfg = (window.FB || {});
if (!cfg.projectId) throw new Error('Firebaseの設定がありません');
const app = initializeApp(cfg);
let appCheck = null;
try { if (window.RECAPTCHA_KEY) appCheck = initializeAppCheck(app, { provider: new ReCaptchaEnterpriseProvider(window.RECAPTCHA_KEY), isTokenAutoRefreshEnabled: true }); } catch (e) {}
const timeout = (p, ms, label) => Promise.race([p, new Promise((_, ng) => setTimeout(() => ng(new Error(label + 'が時間切れになりました')), ms))]);
const db = getFirestore(app);
let ai = null;
try { ai = getAI(app, { backend: new GoogleAIBackend() }); } catch (e) { ai = null; }
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-4-hydrogen', 'gemini-2.5-flash'];
const PROMPT = `これらの写真は、同じ1つのコーヒー豆の袋の表・裏・ラベル・値札などです。すべての写真の文字を合わせて読み取り、、次のキーを持つJSONだけを返してください。
{"coffee": コーヒー豆の写真なら true、違えば false,
 "shop": お店・メーカー・ブランド名（文字列、わからなければ ""）,
 "name": 商品名・豆の名前（文字列）,
 "roast": 焙煎度 1=浅煎り(Light) 2=中煎り(Medium・ハイ) 3=中深煎り(Medium Dark・シティ) 4=深煎り(Dark・フルシティ) 5=極深煎り(French・Italian)（整数。袋に書いてなければ 0）,
 "origin": 産地（例 "ブラジル・コロンビア"、わからなければ ""）,
 "flavor": 味や香りの説明を40文字以内で（袋の説明をもとに自分の言葉で要約）,
 "yen": 税込の値段（円の整数。値札などに写っていなければ 0。推測しない）,
 "gram": 内容量（gの整数。写っていなければ 0）,
 "A": 酸味 1〜5, "B": 苦味 1〜5, "K": コク 1〜5（袋に味の目安やチャートがはっきり書いてあるときだけ整数で。書いてなければ 0）,
 "cover": 商品パッケージ（袋や箱）の正面＝商品名やデザインが見える面がはっきり写っている写真の番号（1枚目を0とする整数）。パッケージの正面が写った写真がなければ -1}
写っていない情報を作り話で埋めないでください。`;
async function readBag(urls, step, extra) {
  if (!ai) throw new Error('no-ai');
  if (appCheck) { step && step('いたずら防止を確認しています…'); try { await timeout(getToken(appCheck), 20000, 'いたずら防止の確認'); } catch (e) { throw new Error('いたずら防止の確認に失敗：' + ((e && e.message) || e)); } }
  const small = await Promise.all(urls.map(u => new Promise(ok => { const i = new Image(); i.onload = () => { const r = Math.min(1, 640 / Math.max(i.naturalWidth, i.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * r); c.height = Math.round(i.naturalHeight * r); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.7)); }; i.onerror = () => ok(u); i.src = u; })));
  const parts = small.map(u => ({ inlineData: { data: u.split(',')[1], mimeType: 'image/jpeg' } }));
  const errs = [];
  for (const m of MODELS) {
    const t0 = Date.now();
    const tick = setInterval(() => step && step(`写真から豆の情報を読み取っています…（${Math.round((Date.now() - t0) / 1000)}秒）`), 1000);
    try {
      const model = getGenerativeModel(ai, { model: m, generationConfig: { responseMimeType: 'application/json', temperature: 0.2 } });
      const r = await timeout(model.generateContent([PROMPT + (extra || ''), ...parts]), 25000, 'AIの読み取り');
      clearInterval(tick);
      const t = r.response.text().replace(/^```json|```$/g, '').trim();
      return JSON.parse(t);
    } catch (e) {
      clearInterval(tick);
      const msg = String((e && e.message) || e).replace(/^FirebaseError:\s*/, '');
      errs.push(m + '：' + (msg.match(/\[\d{3}[^\]]*\][^(]*/) || [msg])[0].slice(0, 90));
      if (/40[13]|API key|PERMISSION|disabled|has not been used|appCheck/i.test(msg)) break;
    }
  }
  throw new Error(errs.join(' ／ '));
}

const NG = ['死ね', '殺す', 'しね', 'ころす', 'セックス', 'エロ', '出会い', '副業で月', '稼げる', 'LINE追加', 'ライン追加'];
const GW = { 1: '浅煎り', 2: '中煎り', 3: '中深煎り', 4: '深煎り', 5: '極深煎り' };
/* 保存先の焙煎度は1〜3の3段階。中深煎りと極深煎りは3で保存し、味の説明の先頭に【中深煎り】のように書いて見分ける */
const RT = /^【(中深煎り|極深煎り)】/;
const packRoast = (n, fl) => n === 3 || n === 5 ? [3, `【${GW[n]}】` + fl] : [n === 4 ? 3 : n, fl.replace(RT, '')];
const roastOf = c => { const m = RT.exec(c.flavor || ''); return m ? m[1] : ({ 1: GW[1], 2: GW[2], 3: GW[4] })[c.roast] || ''; };
const flavorOf = c => (c.flavor || '').replace(RT, '');
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
/* 10点満点。保存先の stars は1〜5なので、正確な点数は本文の先頭に書く。前の星5つの評価は2倍にして扱う */
const scoreOf = r => { const m = /^(?:【|（10点中)(10|[1-9])点/.exec(r.text || ''); return m ? +m[1] : r.stars * 2; };
const starsFor = n => Math.ceil(n / 2);
const SW = n => n ? ['', '好みではなかった', 'いまひとつ', 'ふつう', 'おいしい', 'とてもおいしい'][Math.ceil(n / 2)] : '';
const onlyPt = n => `（10点中${n}点の評価です）`;
const hasText = r => r.text !== '（星だけの評価です）' && !/^（10点中\d+点の評価です）$/.test(r.text || '') && !/^p-/.test(r.bean || '');
const textOf = r => String(r.text || '').replace(/^【(10|[1-9])点】/, '');
/* 同じ人が同じ豆を評価しなおしたら、新しいほうだけ数える（新しい順に並んだ配列を渡す） */
const latestOnly = R => { const S = new Set(); return R.filter(r => { if (!r.uid) return true; const k = (r.bean || '') + r.uid; if (S.has(k)) return false; S.add(k); return true; }); };
/* 値段：「150g 933円」「1,690円／200g」などの文字から、金額・容量・100gあたりを出す */
const priceOf = s => { const t = String(s || '').normalize('NFKC').replace(/,/g, ''), y = /(\d{2,6})\s*円/.exec(t) || /[¥\\]\s*(\d{2,6})/.exec(t), g = /(\d+(?:\.\d+)?)\s*(kg|g|グラム)/i.exec(t); const yen = y ? +y[1] : 0, gram = g ? Math.round(+g[1] * (/kg/i.test(g[2]) ? 1000 : 1)) : 0; return { yen, gram, per: yen && gram >= 10 ? Math.round(yen / gram * 100) : 0 }; };
const priceText = s => { const p = priceOf(s); return p.per ? `${p.yen.toLocaleString()}円／${p.gram}g（100gあたり${p.per.toLocaleString()}円）` : p.yen ? p.yen.toLocaleString() + '円' : p.gram ? p.gram + 'g' : String(s || ''); };
const digits = s => +String(s || '').normalize('NFKC').replace(/[^\d]/g, '') || 0;
/* 金額と容量の入力をたしかめる。問題があれば文、なければ '' */
const priceErr = (y, g) => y && (y < 50 || y > 100000) ? '金額を確認してください（50〜100,000円）。' : g && (g < 10 || g > 5000) ? '容量を確認してください（10〜5,000g）。' : '';
const when = t => { try { const d = t.toDate(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; } catch (e) { return ''; } };
const okPhoto = p => typeof p === 'string' && p.startsWith('data:image/jpeg;base64,');
const bad = s => /https?:\/\/|www\./i.test(s) || NG.some(w => s.includes(w));
const wait = () => { try { const t = +localStorage.getItem('ugcAt') || 0; return Date.now() - t < 30000; } catch (e) { return false; } };
const mark = () => { try { localStorage.setItem('ugcAt', Date.now()); } catch (e) {} };
const errMsg = e => (e && e.code === 'name-taken') ? e.message : (e && e.code === 'permission-denied') ? '送信できませんでした。内容（文字数や写真の大きさ）を確認してください。' : '送信できませんでした。時間をおいてもう一度お試しください。';

/* 写真を小さくする（最大800px・約200KB以下のJPEG） */
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = url; });
    let w = img.naturalWidth, h = img.naturalHeight, m = 720;
    if (w > m || h > m) { const r = Math.min(m / w, m / h); w = Math.round(w * r); h = Math.round(h * r); }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    for (const q of [0.72, 0.58, 0.45, 0.32]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 150000) return d; }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

/* 写真を右に90度まわす */
async function rotate(d) {
  const img = await new Promise((ok, ng) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ng; i.src = d; });
  const c = document.createElement('canvas'), w = c.width = img.naturalHeight, h = c.height = img.naturalWidth, x = c.getContext('2d');
  x.translate(w, 0); x.rotate(Math.PI / 2); x.drawImage(img, 0, 0);
  for (const q of [0.82, 0.72, 0.58, 0.45, 0.32]) { const o = c.toDataURL('image/jpeg', q); if (o.length < 150000) return o; }
  return d;
}
const TURN = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 12a7 7 0 1 1-2.2-5.1L20 10M20 4v6h-6"/></svg>回転';
/* 何度まわしても画質が落ちないよう、選んだときの写真からまわし直す */
const turner = src => { let n = 0; return async () => { n = (n + 1) % 4; let d = src; for (let i = 0; i < n; i++) d = await rotate(d); return d; }; };
const turnBtn = (label, fn) => { const b = el('button', 'pvr'); b.type = 'button'; b.innerHTML = TURN; b.setAttribute('aria-label', label); b.onclick = async () => { b.disabled = true; try { await fn(); } catch (e) {} b.disabled = false; }; return b; };
function photoField(form, onReady) {
  const inp = $('input[type=file]', form), pv = $('.pv', form);
  const key = 'ugcPhotos:' + location.pathname + ':' + (form.closest('[id]') || form).id;
  let list = []; const turns = new Map();
  const save = () => { try { list.length ? sessionStorage.setItem(key, JSON.stringify(list)) : sessionStorage.removeItem(key); } catch (e) {} };
  try { const old = JSON.parse(sessionStorage.getItem(key) || '[]'); if (Array.isArray(old)) list = old.filter(okPhoto).slice(0, 5); } catch (e) {}
  const draw = note => {
    pv.replaceChildren();
    list.forEach((d, i) => {
      const w = el('div', 'pvi'); const im = el('img'); im.src = d; im.alt = `投稿する写真${i + 1}`;
      const x = el('button', 'pvx', '×'); x.type = 'button'; x.setAttribute('aria-label', `写真${i + 1}を外す`);
      x.onclick = () => { list.splice(i, 1); save(); draw(); };
      const r = turnBtn(`写真${i + 1}を右に回転`, async () => {
        const cur = list[i], t = turns.get(cur) || turner(cur), next = await t(), at = list.indexOf(cur);
        if (at < 0) return; list[at] = next; turns.set(next, t); im.src = next; save();
      });
      w.append(im, x, r); pv.append(w);
    });
    if (list.length && list.length < 5) pv.append(el('p', 'note', `${list.length}/5枚。もう一度「ファイル選択」を押すと写真を追加できます。`));
    if (note) pv.append(el('p', 'note', note));
  };
  inp.addEventListener('change', async () => {
    const files = [...(inp.files || [])];
    inp.value = '';
    if (!files.length) return;
    const room = 5 - list.length;
    if (room <= 0) return draw('写真は5枚までです。外したい写真の×を押してください。');
    pv.append(el('p', 'note', '写真を準備しています…'));
    let skip = 0;
    for (const f of files.slice(0, room)) { try { const d = await shrink(f); if (d) list.push(d); else skip++; } catch (e) { skip++; } }
    save();
    draw([files.length > room ? '写真は5枚までです。' : '', skip ? `${skip}枚の写真は読み込めませんでした。` : ''].join(''));
    if (list.length && onReady) onReady(list);
  });
  if (list.length) { draw('前に選んだ写真を残しています。'); if (onReady) setTimeout(() => onReady(list), 0); }
  return { get: () => list, reset: () => { list = []; save(); inp.value = ''; pv.replaceChildren(); } };
}

const photosOf = r => (Array.isArray(r.photos) ? r.photos : (r.photo ? [r.photo] : [])).filter(okPhoto).slice(0, 5);
function gallery(r, alt) { const g = el('div', 'gal'); photosOf(r).forEach((p, i) => { const im = el('img'); im.src = p; im.alt = `${alt}の写真${i + 1}`; im.loading = 'lazy'; g.append(im); }); return g; }

function reviewItem(r, withBean) {
  const li = el('li', 'rvi');
  const top = el('div', 'rvh');
  top.append(el('span', 'st', `${scoreOf(r)}/10`), el('strong', null, r.name || '名無しさん'), slot(r.uid), el('span', 'dt', when(r.at)));
  li.append(top);
  if (withBean && r.beanName) { const a = el('a', 'rvb', r.beanName); a.href = `beans/${r.bean}.html`; li.append(a); }
  li.append(el('p', null, textOf(r)));
  if (photosOf(r).length) li.append(gallery(r, r.beanName || '口コミ'));
  return li;
}


/* ===== 焙煎ランク（投稿レベル） ===== */
const RANKS = [
  { p: 0, n: '生豆', c: '#8db86b', d: 'まだ焙煎前。ここからスタート！' },
  { p: 3, n: 'シナモンロースト', c: '#d4a373', d: 'ほんのり色づいてきました' },
  { p: 8, n: 'ミディアムロースト', c: '#b8743c', d: '香りが立ってきた、頼れる常連' },
  { p: 18, n: 'シティロースト', c: '#8a4a24', d: 'みんなが参考にする味の案内人' },
  { p: 35, n: 'フレンチロースト', c: '#5a3220', d: '深いコクの、図鑑の柱' },
  { p: 60, n: 'イタリアンロースト', c: '#2b1a10', d: '一目置かれるコーヒー通' },
  { p: 100, n: 'マスターロースター', c: '#c9a227', cls: 'gold', d: '図鑑を育てる名人' },
  { p: 200, n: 'レジェンドバリスタ', c: '#c9a227', cls: 'legend', d: '伝説のコーヒー人' },
];
const rankOf = pt => RANKS.reduce((r, x, i) => pt >= x.p ? i : r, 0);
const when2 = a => { try { return a.at.toDate(); } catch (e) { return null; } };
const BADGES = [
  { n: 'はじめの一杯', d: 'はじめて投稿した', t: A => A.length >= 1 },
  { n: 'パイオニア', d: 'まだ口コミのない豆に、最初の口コミを書いた', t: A => A.some(a => a.pioneer) },
  { n: '写真家', d: '写真付きで5回投稿した', t: A => A.filter(a => a.photo).length >= 5 },
  { n: '開拓者', d: '図鑑にない豆を3つ登録した', t: A => A.filter(a => a.kind === 'bean').length >= 3 },
  { n: '図鑑の顔', d: '自分の写真が豆のサムネイルになった', t: A => A.some(a => a.cover) },
  { n: 'お店めぐり', d: '5つのお店の豆を投稿した', t: A => new Set(A.map(a => a.shop).filter(Boolean)).size >= 5 },
  { n: '常連さん', d: '7つの日に投稿した', t: A => new Set(A.map(a => { const d = when2(a); return d ? d.toDateString() : ''; }).filter(Boolean)).size >= 7 },
  { n: '口コミ10杯', d: '口コミを10回書いた', t: A => A.filter(a => a.kind === 'review').length >= 10 },
];
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
const UIDOK = u => typeof u === 'string' && /^[A-Za-z0-9]{16,32}$/.test(u);
let ME = store.get('czUid');
if (!UIDOK(ME)) { const a = new Uint8Array(20); crypto.getRandomValues(a); ME = Array.from(a, b => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[b % 56]).join(''); store.set('czUid', ME); }
const myName = () => store.get('czName') || '';
let RANK_OFF = false;

/* 点数 */
function calcPt(o) {
  const L = [o.star ? ['点数の評価', 1] : [o.kind === 'review' ? '口コミ' : '豆の登録', o.kind === 'review' ? 2 : 3]];
  if (o.photo) L.push(['写真つき', 1]);
  if (o.pioneer) L.push(['パイオニア（最初の口コミ）', 3]);
  if (o.cover) L.push(['図鑑のサムネイルに採用', 2]);
  if (o.first) L.push(['ようこそボーナス', 2]);
  return { pt: L.reduce((s, x) => s + x[1], 0), lines: L };
}

/* 投稿の記録を読む */
const PTS = new Map();
async function actsOf(uid) {
  const s = await getDocs(query(collection(db, 'acts'), where('uid', '==', uid), limit(500)));
  return s.docs.map(d => d.data());
}
async function ptsFor(uids) {
  const need = [...new Set(uids.filter(u => UIDOK(u) && !PTS.has(u)))];
  for (let i = 0; i < need.length; i += 30) {
    const ch = need.slice(i, i + 30); ch.forEach(u => PTS.set(u, 0));
    try { const s = await getDocs(query(collection(db, 'acts'), where('uid', 'in', ch))); s.docs.forEach(d => { const a = d.data(); PTS.set(a.uid, (PTS.get(a.uid) || 0) + (+a.pt || 0)); }); } catch (e) {}
  }
  return PTS;
}
function rankChip(pt, big) {
  const r = RANKS[rankOf(pt)];
  const s = el('span', 'rk' + (r.cls ? ' ' + r.cls : '') + (big ? ' big' : ''));
  s.style.setProperty('--c', r.c); s.title = `${r.n}（${pt}pt）`;
  s.append(el('i', null, '★'), el('b', null, r.n));
  return s;
}
async function fillChips(root) {
  const slots = [...root.querySelectorAll('.rkslot[data-uid]')];
  if (!slots.length) return;
  const P = await ptsFor(slots.map(s => s.dataset.uid));
  slots.forEach(s => { const pt = P.get(s.dataset.uid); if (pt) s.replaceChildren(rankChip(pt)); });
}
const slot = uid => { const s = el('span', 'rkslot'); if (UIDOK(uid)) s.dataset.uid = uid; return s; };

/* ニックネームは最初に使った人だけのもの。全角半角・大文字小文字・空白のちがいは同じ名前とみなす */
const OWNER = 'naqbUhvqT5w5ZGdWeDbp';
const normName = s => String(s || '').normalize('NFKC').replace(/[\s\u200b-\u200f\ufeff]/g, '').toLowerCase().replace(/さん$/, '');
const NAMEOK = new Map();
async function nameFree(name) {
  const k = normName(name); if (!k || k === '名無し') return true;
  if (/管理人|管理者|運営|コーヒー豆人|^豆人$|公式|admin/.test(k)) return ME === OWNER;   /* 運営のふりを防ぐ */
  if (NAMEOK.has(k)) return NAMEOK.get(k);
  const raw = String(name).trim(), nf = raw.normalize('NFKC');
  const V = [...new Set([raw, nf, k, k.toUpperCase(), k[0].toUpperCase() + k.slice(1), k + 'さん', nf.replace(/\s/g, '')])].map(x => x.slice(0, 20));
  try {
    const s = await timeout(getDocs(query(collection(db, 'acts'), where('name', 'in', V), limit(300))), 8000, '名前の確認');
    const A = s.docs.map(d => d.data()).filter(a => UIDOK(a.uid)).sort((a, b) => ((a.at && a.at.seconds) || 0) - ((b.at && b.at.seconds) || 0));
    const ok = !A.length || A[0].uid === ME; NAMEOK.set(k, ok); return ok;
  } catch (e) { return true; }   /* 確認できないときは投稿を止めない */
}
const takenMsg = n => `「${n}」は、ほかの人が使っている名前です。別の名前にしてください。（前に自分で使った名前なら、ランキングのページで引き継ぎコードを入れると使えます）`;

/* 投稿（ランク対応のルールが未設定でも投稿できるようにする） */
async function postDoc(coll, d) {
  const den = e => e && e.code === 'permission-denied';
  const who = coll === 'beans' ? d.by : coll === 'reviews' ? d.name : '';
  if (who && !(await nameFree(who))) { if (normName(myName()) === normName(who)) store.set('czName', ''); const e = new Error(takenMsg(who)); e.code = 'name-taken'; throw e; }
  const tries = [];
  if (!RANK_OFF) tries.push({ ...d, uid: ME });
  if ('area' in d) { const x = { ...d }; delete x.area; if (!RANK_OFF) tries.push({ ...x, uid: ME }); tries.push(x); } else tries.push(d);
  let last;
  for (const t of tries) {
    try { const r = await addDoc(collection(db, coll), t); if (!('uid' in t)) RANK_OFF = true; return r; }
    catch (e) { if (!den(e)) throw e; last = e; }
  }
  throw last;
}
async function award(ref, o) {
  if (RANK_OFF) return null;
  let A = []; try { A = await actsOf(ME); } catch (e) {}
  const before = A.reduce((s, a) => s + (+a.pt || 0), 0);
  const c = calcPt({ ...o, first: A.length === 0 });
  const act = { uid: ME, name: (o.name || '名無し').slice(0, 20), kind: o.kind, pt: c.pt, shop: (o.shop || '').slice(0, 40), bean: (o.bean || '').slice(0, 20), photo: !!o.photo, pioneer: !!o.pioneer, cover: !!o.cover, at: serverTimestamp() };
  try { await setDoc(fdoc(db, 'acts', ref.id), act); } catch (e) { return null; }
  const A2 = A.concat([{ ...act, at: { toDate: () => new Date() } }]);
  PTS.set(ME, before + c.pt); fillChips(document.body);
  const newB = BADGES.filter(b => b.t(A2) && !b.t(A));
  celebrate(before, before + c.pt, c.lines, newB);
  document.querySelectorAll('.mycard').forEach(m => myCard(m));
  return c;
}

/* お祝い画面 */
function celebrate(b, a, lines, newB) {
  const r0 = rankOf(b), r1 = rankOf(a), up = r1 > r0, R = RANKS[r1], nx = RANKS[r1 + 1];
  const ov = el('div', 'cel'); ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-modal', 'true');
  const bx = el('div', 'celbox' + (up ? ' up' : ''));
  const st = el('div', 'celstar' + (R.cls ? ' ' + R.cls : ''), '★'); st.style.setProperty('--c', R.c);
  bx.append(st, el('p', 'celpt', `+${a - b}pt`));
  if (up) bx.append(el('h2', null, 'ランクアップ！'), el('p', 'celrk', `${RANKS[r0].n} → ${R.n}`), el('p', 'celd', R.d));
  else bx.append(el('h2', null, '投稿ありがとう！'), el('p', 'celrk', `いまのランク：${R.n}`));
  const ul = el('ul', 'cell'); lines.forEach(x => ul.append(el('li', null, `${x[0]}　+${x[1]}`))); bx.append(ul);
  if (nx) { const pr = el('div', 'prog'); const i = el('i'); i.style.width = Math.min(100, (a - R.p) / (nx.p - R.p) * 100) + '%'; pr.append(i); bx.append(pr, el('p', 'celd', `あと${nx.p - a}ptで「${nx.n}」`)); }
  newB.forEach(x => bx.append(el('p', 'celb', `バッジ獲得：${x.n}`)));
  const row = el('div', 'celrow'); const ok = el('button', 'btn', '閉じる'); ok.type = 'button'; const lk = el('a', 'btn ghost', 'ランキングを見る'); lk.href = ROOT + 'ranking.html';
  ok.onclick = () => ov.remove(); ov.onclick = e => { if (e.target === ov) ov.remove(); };
  row.append(ok, lk); bx.append(row);
  if (up || newB.length) { const tw = el('a', 'btn share', 'Xでシェアする'); const t = up ? `コーヒー豆図鑑で焙煎ランクが「${R.n}」に上がりました` : `コーヒー豆図鑑でバッジ「${newB[0].n}」をゲット🏅`; tw.href = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(t + ' #コーヒー豆図鑑') + '&url=' + encodeURIComponent('https://coffeelibraryjapan.github.io/ranking.html'); tw.target = '_blank'; tw.rel = 'noopener'; bx.append(tw); } ov.append(bx); document.body.append(ov);
  const bits = el('div', 'beans'); for (let i = 0; i < 18; i++) { const s = el('span'); s.style.left = Math.random() * 100 + '%'; s.style.animationDelay = Math.random() * .6 + 's'; s.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); bits.append(s); } ov.append(bits);
  ok.focus();
}

/* 自分のカード */
async function myCard(box) {
  let A = []; try { A = await actsOf(ME); } catch (e) { RANK_OFF = true; }
  const pt = A.reduce((s, a) => s + (+a.pt || 0), 0), ri = rankOf(pt), R = RANKS[ri], nx = RANKS[ri + 1];
  box.replaceChildren();
  const hd = el('div', 'mch'); const st = el('div', 'mcstar' + (R.cls ? ' ' + R.cls : ''), '★'); st.style.setProperty('--c', R.c);
  const tx = el('div'); tx.append(el('small', null, 'あなたの焙煎ランク'), el('strong', null, R.n), el('span', null, `${pt}pt・投稿${A.length}回`));
  hd.append(st, tx); box.append(hd);
  if (nx) { const pr = el('div', 'prog'); const i = el('i'); i.style.width = Math.min(100, (pt - R.p) / (nx.p - R.p) * 100) + '%'; pr.append(i); box.append(pr, el('p', 'mcn', `あと${nx.p - pt}ptで「${nx.n}」に焙煎アップ`)); }
  else box.append(el('p', 'mcn', '最高ランクに到達！あなたは伝説です。'));
  if (box.classList.contains('mini')) { const a = el('a', 'mclink', 'バッジ・ランキングを見る'); a.href = ROOT + 'ranking.html'; box.append(a); if (RANK_OFF) box.hidden = true; return; }
  const nm = el('label', 'mcname'), nmMsg = el('p', 'mcn'); nmMsg.setAttribute('role', 'status'); const inp = el('input'); inp.maxLength = 20; inp.value = inp.defaultValue = myName(); inp.placeholder = 'ニックネーム'; inp.onchange = async () => { const nv = inp.value.trim().slice(0, 20); if (nv && !(await nameFree(nv))) { inp.value = myName(); nmMsg.textContent = takenMsg(nv); return; } nmMsg.textContent = nv ? 'この名前を使えます。' : ''; store.set('czName', inp.value.trim().slice(0, 20)); document.querySelectorAll('input[name=nm],input[name=by]').forEach(x => { if (!x.value) x.value = inp.value.trim(); }); };
  nm.append(el('span', null, 'ニックネーム'), inp); box.append(nm, nmMsg);
  const bg = el('div', 'badges'); BADGES.forEach(b => { const on = b.t(A); const x = el('span', 'bdg' + (on ? ' on' : ''), (on ? '' : '') + b.n); x.title = b.d; bg.append(x); }); box.append(bg);
  const dt = el('details', 'hand'); dt.append(el('summary', null, '別のスマホ・パソコンでも続ける（引き継ぎコード）'));
  dt.append(el('p', 'note', 'このコードを別の端末で入力すると、同じランクで続けられます。人に教えないでください。'));
  const code = el('code', null, ME); dt.append(code);
  const ri2 = el('input'); ri2.placeholder = '引き継ぎコードを入力'; ri2.maxLength = 32; const go = el('button', 'btn', 'このコードで続ける'); go.type = 'button';
  go.onclick = () => { const v = ri2.value.trim(); if (UIDOK(v)) { store.set('czUid', v); location.reload(); } else ri2.value = ''; };
  dt.append(ri2, go); box.append(dt);
  if (RANK_OFF) box.append(el('p', 'note', 'ランク機能は準備中です。もうすぐ使えるようになります。'));
}
document.querySelectorAll('.mycard').forEach(m => myCard(m));

/* ランキング */
async function board(box, n, month) {
  try {
    const s = await getDocs(query(collection(db, 'acts'), orderBy('at', 'desc'), limit(2000)));
    const now = new Date(), m0 = new Date(now.getFullYear(), now.getMonth(), 1);
    const T = new Map();
    s.docs.forEach(d => { const a = d.data(); if (!UIDOK(a.uid)) return; const t = T.get(a.uid) || { all: 0, mon: 0, name: a.name, cnt: 0 }; t.all += +a.pt || 0; t.cnt++; const dt = when2(a); if (dt && dt >= m0) t.mon += +a.pt || 0; if (!t.name || t.name === '名無し') t.name = a.name; T.set(a.uid, t); });
    const L = [...T.entries()].map(([u, t]) => ({ u, ...t })).filter(x => month ? x.mon > 0 : x.all > 0).sort((a, b) => (month ? b.mon - a.mon : b.all - a.all)).slice(0, n);
    if (!L.length) return box.replaceChildren(el('p', 'note', month ? '今月はまだ誰もいません。いま投稿すれば1位になれます！' : 'まだランキングはありません。最初の1人になりませんか？'));
    const ol = el('ol', 'board');
    L.forEach((x, i) => { const li = el('li', (x.u === ME ? 'me ' : '') + (i < 3 ? 'top' + (i + 1) : '')); const who = el('div', 'who'); who.append(el('strong', null, (x.name || '名無し') + (x.u === ME ? '（あなた）' : '')), rankChip(x.all)); li.append(el('span', 'no', String(i + 1)), who, el('span', 'pt', `${month ? x.mon : x.all}pt`)); ol.append(li); });
    box.replaceChildren(ol);
  } catch (e) { box.replaceChildren(el('p', 'note', 'ランキングは準備中です。')); }
}
document.querySelectorAll('[data-board]').forEach(b => board(b, +b.dataset.n || 10, b.dataset.board === 'month'));
const rt = $('#rankTable');
if (rt) { const ul = el('ol', 'rtab'); RANKS.forEach(r => { const li = el('li'); const s = rankChip(r.p, false); li.append(s, el('span', 'pt', `${r.p}pt〜`), el('span', null, r.d)); ul.append(li); }); rt.replaceChildren(ul); }
const bt = $('#badgeTable');
if (bt) { const ul = el('ul', 'btab'); BADGES.forEach(b => { const li = el('li'); li.append(el('strong', null, '' + b.n), el('span', null, b.d)); ul.append(li); }); bt.replaceChildren(ul); }

/* 投稿フォームの点数予告 */
function ptPreview(form, kind, extra) {
  const p = el('p', 'ptprev'); const btn = $('button[type=submit]', form); btn.before(p);
  const up = () => { if (RANK_OFF) { p.hidden = true; return; } const ph = form.querySelectorAll('.pv img').length > 0; const c = calcPt({ kind, photo: ph, pioneer: extra && extra.pioneer && extra.pioneer() }); p.replaceChildren(el('span', null, 'この投稿で '), el('b', null, `+${c.pt}pt`), el('span', null, ph ? '' : '（写真を付けると +1pt）')); };
  form.addEventListener('input', up); new MutationObserver(up).observe($('.pv', form), { childList: true, subtree: true }); up(); setTimeout(up, 3000);
  return up;
}


/* ===== 地域からお店を選ぶ（OpenStreetMap） ===== */
const PREFS = '北海道,青森県,岩手県,宮城県,秋田県,山形県,福島県,茨城県,栃木県,群馬県,埼玉県,千葉県,東京都,神奈川県,新潟県,富山県,石川県,福井県,山梨県,長野県,岐阜県,静岡県,愛知県,三重県,滋賀県,京都府,大阪府,兵庫県,奈良県,和歌山県,鳥取県,島根県,岡山県,広島県,山口県,徳島県,香川県,愛媛県,高知県,福岡県,佐賀県,長崎県,熊本県,大分県,宮崎県,鹿児島県,沖縄県'.split(',');
const OVP = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
async function overpass(q, ms = 30000) {
  let last;
  for (const u of OVP) {
    try { const r = await timeout(fetch(u, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }), ms, '地図データの読み込み');
      if (!r.ok) { last = new Error('HTTP ' + r.status); continue; } return (await r.json()).elements || []; }
    catch (e) { last = e; }
  }
  throw last || new Error('overpass');
}
const ss = { get: k => { try { return JSON.parse(sessionStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
async function stationsOf(pi) {
  const k = 'st' + pi; const c = ss.get(k); if (c) return c;
  const iso = 'JP-' + String(pi + 1).padStart(2, '0');
  const E = await overpass(`[out:json][timeout:60];area["ISO3166-2"="${iso}"]->.a;node(area.a)[railway=station][name];out body qt;`, 65000);
  const M = new Map();
  E.forEach(n => { const nm = (n.tags.name || '').replace(/駅$/, ''); if (!nm) return; const m = M.get(nm) || { n: nm, la: 0, lo: 0, c: 0, op: new Set() }; m.la += n.lat; m.lo += n.lon; m.c++; if (n.tags.operator) m.op.add(n.tags.operator); M.set(nm, m); });
  const L = [...M.values()].map(m => ({ n: m.n, la: +(m.la / m.c).toFixed(5), lo: +(m.lo / m.c).toFixed(5), op: [...m.op].slice(0, 2).join('・') })).sort((a, b) => a.n.localeCompare(b.n, 'ja'));
  ss.set(k, L); return L;
}
const NMRE = /珈琲|コーヒー|カフェ|喫茶|焙煎|ロースター|coffee|caf[eé]|roast|espresso|barista|kissa/i;
const FOOD_SHOP = new Set(['coffee', 'tea', 'bakery', 'pastry', 'confectionery', 'deli', 'beverages', 'chocolate', 'food']);
function coffeeLike(t) {
  if (!t) return false;
  const nm = [t.name, t['name:ja'], t['name:en'], t.brand, t['brand:ja']].filter(Boolean).join(' ');
  if (t.amenity === 'cafe' || t.shop === 'coffee' || t.craft === 'coffee_roaster') return true;
  if (/coffee|cafe/.test(t.cuisine || '')) return !!(t.amenity || t.shop);
  if (t.shop === 'tea') return true;
  if (['restaurant', 'fast_food', 'bar', 'ice_cream', 'pub'].includes(t.amenity) || FOOD_SHOP.has(t.shop)) return NMRE.test(nm);
  return false;
}
const kmOf = (a, b, c, d) => { const r = Math.PI / 180, x = (d - b) * r * Math.cos((a + c) / 2 * r), y = (c - a) * r; return Math.sqrt(x * x + y * y) * 6371; };
async function cafesNear(la, lo, rad) {
  const k = `cf${la},${lo},${rad}`; const c = ss.get(k); if (c) return c;
  const A = `around:${rad},${la},${lo}`, NM = '珈琲|コーヒー|カフェ|喫茶|焙煎|ロースター|[Cc][Oo][Ff][Ff][Ee][Ee]|[Cc][Aa][Ff][EeÉé]|[Rr][Oo][Aa][Ss][Tt]|[Ee]spresso|[Bb]arista';
  const E = await overpass(`[out:json][timeout:40];(nwr(${A})[amenity=cafe];nwr(${A})[shop=coffee];nwr(${A})[shop=tea];nwr(${A})[craft=coffee_roaster];nwr(${A})[cuisine~"coffee"];nwr(${A})[name~"${NM}"][shop];nwr(${A})[name~"${NM}"][amenity];);out center tags;`, 45000);
  const L = E.filter(x => coffeeLike(x.tags)).map(x => { const t = x.tags || {}, y = x.lat ?? (x.center && x.center.lat), z = x.lon ?? (x.center && x.center.lon); const nm = t['name:ja'] || t.name || t['brand:ja'] || t.brand || ''; const br = t['branch:ja'] || t.branch || ''; return { n: nm + (br && !nm.includes(br) ? ' ' + br : ''), b: t['brand:ja'] || t.brand || '', k: t.shop === 'coffee' || t.craft === 'coffee_roaster' ? '豆の販売店' : t.amenity === 'cafe' ? 'カフェ' : t.shop === 'tea' ? 'お茶・コーヒー' : '喫茶・その他', d: y ? kmOf(la, lo, y, z) : 9 }; })
    .filter(x => x.n).sort((a, b) => a.d - b.d);
  const seen = new Set(); const U = L.filter(x => seen.has(x.n) ? false : (seen.add(x.n), true)).slice(0, 150);
  ss.set(k, U); return U;
}
function shopPicker(form) {
  const shop = form.shop; if (!shop) return;
  const box = el('details', 'shoppick'); box.append(el('summary', null, '地域からお店を選ぶ（都道府県 → 駅・店名）'));
  const row = el('div', 'sprow');
  const ps = el('select'); ps.setAttribute('aria-label', '都道府県'); ps.append(new Option('都道府県を選ぶ', '')); PREFS.forEach((p, i) => ps.append(new Option(p, i)));
  const si = el('input'); si.type = 'search'; si.placeholder = '駅名（例：渋谷）'; si.disabled = true; si.setAttribute('aria-label', '駅名'); si.setAttribute('autocomplete', 'off');
  row.append(ps, si); box.append(row);
  const nrow = el('div', 'sprow nrow'); const ni = el('input'); ni.type = 'search'; ni.placeholder = '店名で探す（例：丸山珈琲）'; ni.disabled = true; ni.setAttribute('aria-label', '店名で探す'); const nb = el('button', 'chip', '探す'); nb.type = 'button'; nb.disabled = true; nrow.append(ni, nb); box.append(nrow);
  const sl = el('div', 'stlist'), st = el('p', 'note'), res = el('div', 'cflist');
  box.append(st, sl, res, Object.assign(el('p', 'osm'), { innerHTML: '地図データ © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>（載っていないお店は下の欄に手入力してください）' }));
  shop.closest('label').before(box);
  let S = [];
  ps.onchange = async () => {
    [...ps.options].forEach(o => o.defaultSelected = o.selected);
    si.value = ''; sl.replaceChildren(); res.replaceChildren(); S = []; form.dataset.area = '';
    ni.disabled = nb.disabled = ps.value === '';
    if (ps.value === '') { si.disabled = true; return; }
    si.disabled = true; st.textContent = '駅の一覧を読み込み中…（10秒ほどかかることがあります）';
    try { S = await stationsOf(+ps.value); st.textContent = `${S.length}駅。駅名を入れてください。`; si.disabled = false; si.focus(); }
    catch (e) { st.textContent = '駅の一覧を読み込めませんでした。少し時間をおいて、もう一度選んでください。'; }
  };
  si.oninput = () => {
    const q = si.value.trim().replace(/駅$/, ''); sl.replaceChildren(); if (!q) return;
    const H = S.filter(s => s.n.includes(q)).sort((a, b) => (a.n.startsWith(q) ? 0 : 1) - (b.n.startsWith(q) ? 0 : 1) || a.n.length - b.n.length).slice(0, 12);
    if (!H.length) { sl.append(el('p', 'note', '見つかりません。別の書き方で試してください。')); return; }
    H.forEach(s => { const b = el('button', 'chip', s.n + '駅'); b.type = 'button'; if (s.op) b.title = s.op; b.onclick = () => pickSt(s); sl.append(b); });
  };
  const byName = async () => {
    const q = ni.value.trim(); if (q.length < 2 || ps.value === '') return;
    const qq = q.replace(/[\\^$.|?*+()\[\]{}"]/g, '');
    res.replaceChildren(el('p', 'note', `「${q}」を${PREFS[+ps.value]}で探しています…`)); form.dataset.area = PREFS[+ps.value];
    try {
      const iso = 'JP-' + String(+ps.value + 1).padStart(2, '0');
      const E = await overpass(`[out:json][timeout:40];area["ISO3166-2"="${iso}"]->.a;(nwr(area.a)[name~"${qq}",i][amenity];nwr(area.a)[name~"${qq}",i][shop];nwr(area.a)[brand~"${qq}",i][amenity];);out center tags 60;`, 45000);
      const seen = new Set(); const L = E.filter(x => coffeeLike(x.tags)).map(x => { const t = x.tags || {}; const nm = (t['name:ja'] || t.name || t.brand || ''); const br = t['branch:ja'] || t.branch || ''; return { n: nm + (br && !nm.includes(br) ? ' ' + br : ''), k: [t['addr:city'], t['addr:quarter'] || t['addr:suburb']].filter(Boolean).join('') || (t.amenity === 'cafe' ? 'カフェ' : 'お店'), d: -1 }; }).filter(x => x.n && !seen.has(x.n) && seen.add(x.n));
      res.replaceChildren(el('p', 'sub', `「${q}」の検索結果（${L.length}件）`));
      if (!L.length) res.append(el('p', 'note', '見つかりませんでした。下の欄に手入力してください。'));
      L.forEach(x => res.append(cfBtn(x)));
    } catch (e) { res.replaceChildren(el('p', 'note', '検索できませんでした。時間をおいてもう一度お試しください。')); }
  };
  nb.onclick = byName; ni.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); byName(); } });
  async function pickSt(s) {
    si.defaultValue = s.n; const cur = el('button', 'chip on', s.n + '駅 ↻'); cur.type = 'button'; cur.title = 'もう一度探す'; cur.onclick = () => pickSt(s); sl.replaceChildren(cur); res.replaceChildren(el('p', 'note', `${s.n}駅の近くのお店を探しています…`));
    const area = (PREFS[+ps.value] + ' ' + s.n + '駅').slice(0, 40); form.dataset.area = area;
    let U = [], mine = [];
    try { const q = await getDocs(query(collection(db, 'beans'), where('area', '==', area), limit(100))); const seen = new Set(); q.docs.forEach(d => { const x = d.data(); if (x.shop && !seen.has(x.shop)) { seen.add(x.shop); mine.push(x.shop); } }); } catch (e) {}
    try { U = await cafesNear(s.la, s.lo, 1000); if (U.length < 12) U = await cafesNear(s.la, s.lo, 2000); } catch (e) { res.replaceChildren(el('p', 'note', 'お店を読み込めませんでした。時間をおいてもう一度押すか、下の欄に手入力してください。')); return; }
    res.replaceChildren();
    if (mine.length) { res.append(el('p', 'sub', 'みんなが登録したお店')); mine.forEach(n => res.append(cfBtn({ n, k: '登録済み', d: -1 }))); }
    res.append(el('p', 'sub', `${s.n}駅の近く（${U.length}件・近い順）`));
    if (!U.length) res.append(el('p', 'note', '近くにお店が見つかりませんでした。下の欄に手入力してください。'));
    U.filter(x => !mine.includes(x.n)).forEach(x => res.append(cfBtn(x)));
  }
  function cfBtn(x) {
    const b = el('button', 'cf'); b.type = 'button';
    b.append(el('strong', null, x.n), el('span', null, [x.k, x.d >= 0 ? (x.d < 1 ? Math.round(x.d * 1000) + 'm' : x.d.toFixed(1) + 'km') : ''].filter(Boolean).join('・')));
    b.onclick = () => { shop.value = x.n.slice(0, 40); res.querySelectorAll('.cf.on').forEach(y => y.classList.remove('on')); b.classList.add('on'); shop.dispatchEvent(new Event('input', { bubbles: true })); form.name.focus(); };
    return b;
  }
}

/* ---- 豆のページ ---- */
/* ---- 星の評価 ---- */
const SLUG = /^[a-z]+-\d{3}$/;
const Rate = {
  key: 'czRate2',
  async load(fresh) {
    if (!fresh) try { const o = JSON.parse(sessionStorage.getItem(this.key)); if (o && Date.now() - o.t < 300000) { window.czPrice = o.p || {}; return window.czRate = o.r; } } catch (e) {}
    const h = {}; if (appCheck) try { h['X-Firebase-AppCheck'] = (await timeout(getToken(appCheck), 8000, '確認')).token; } catch (e) {}
    const q = { structuredQuery: { from: [{ collectionId: 'reviews' }], select: { fields: [{ fieldPath: 'bean' }, { fieldPath: 'stars' }, { fieldPath: 'text' }, { fieldPath: 'uid' }, { fieldPath: 'at' }] }, orderBy: [{ field: { fieldPath: 'at' }, direction: 'DESCENDING' }], limit: 2000 } };
    const res = await fetch(`https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/(default)/documents:runQuery?key=${encodeURIComponent(cfg.apiKey || '')}`, { method: 'POST', headers: h, body: JSON.stringify(q) });
    if (!res.ok) throw new Error('rate ' + res.status);
    const r = {};
    const sv = f => f ? f.stringValue || '' : '', P = {};
    const A = (await res.json()).filter(x => x.document && x.document.fields).map(x => { const f = x.document.fields; return { bean: sv(f.bean), text: sv(f.text), uid: sv(f.uid), stars: f.stars ? +f.stars.integerValue : 0, at: f.at ? f.at.timestampValue : '' }; }).filter(x => x.bean && x.stars >= 1 && x.stars <= 5);
    A.filter(x => /^p-/.test(x.bean)).forEach(x => { const p = x.text.replace(/^【値段】/, ''); if (priceOf(p).yen) (P[x.bean.slice(2)] = P[x.bean.slice(2)] || []).push({ p, at: x.at }); });
    latestOnly(A.filter(x => !/^p-/.test(x.bean))).forEach(x => { const o = r[x.bean] || (r[x.bean] = { n: 0, s: 0 }); o.n++; o.s += scoreOf(x); });
    window.czPrice = P;
    for (const k in r) r[k].w = (r[k].s + 3 * 7) / (r[k].n + 3);   /* 件数が少ない豆が上に来すぎないようにならす */
    try { sessionStorage.setItem(this.key, JSON.stringify({ t: Date.now(), r, p: P })); } catch (e) {}
    return window.czRate = r;
  }
};
const avg = o => (o.s / o.n).toFixed(1);
const paintRates = () => { const Z = window.czRate; if (!Z) return; document.querySelectorAll('.card[href*="beans/"]:not([data-rt])').forEach(a => { a.dataset.rt = 1; const m = /([a-z]+-\d{3})\.html/.exec(a.getAttribute('href')), o = m && Z[m[1]]; if (!o) return; const sp = el('span', 'crt'); sp.append(el('b', null, `★${avg(o)}`), el('span', null, `/10（${o.n}件）`)); const cb = $('.cb', a) || a, t = $('strong', cb); t ? t.after(sp) : cb.prepend(sp); }); };
(async () => {
  try { await Rate.load(); } catch (e) { return; }
  const Z = window.czRate, K = Object.keys(Z); if (!K.length) return;
  const fo = $('#fo'); if (fo && !$('option[value=r]', fo)) { const o = el('option', null, '評価が高い順'); o.value = 'r'; fo.append(o); }
  const top = $('[data-top]'), best = K.filter(k => SLUG.test(k) && Z[k].s / Z[k].n >= 8).sort((a, b) => Z[b].w - Z[a].w).slice(0, 8);
  if (top && best.length >= 2) {
    const L = await catalog(), g = $('.grid', top);
    best.forEach(k => { const c = L.find(x => x.s === k); if (!c) return; const a = el('a', 'card'); a.href = ROOT + 'beans/' + c.s + '.html'; const im = el('img', 'pic'); im.src = ROOT + 'assets/pic/' + c.v + '.webp'; im.width = im.height = 560; im.alt = ''; im.loading = 'lazy'; const cb = el('span', 'cb'); cb.append(el('strong', null, c.n), el('span', 'sh', c.b), el('span', 'mt', GW[c.w] || '')); a.append(im, cb); g.append(a); });
    top.hidden = !g.children.length; decorateCards(top);
  }
  paintRates(); let q = 0; new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; paintRates(); }); }).observe(document.body, { childList: true, subtree: true });
})();
/* みんなが登録した豆のカードにつける点数 */
function cardStars(id, name, shop) {
  const bean = 'u-' + id, w = el('div', 'cst'), sum = el('p', 'csum'), op = el('button', 'cop'), row = el('div', 'crow'), m = el('p', 'cmsg'), go = el('button', 'btn cgo', 'この点数を送る'); let n = 0;
  m.setAttribute('role', 'status'); op.type = go.type = 'button'; go.hidden = row.hidden = true; row.setAttribute('role', 'group'); row.setAttribute('aria-label', `${name}の点数`);
  const draw = k => row.querySelectorAll('button').forEach(b => { b.classList.toggle('on', +b.dataset.n === k); b.setAttribute('aria-pressed', +b.dataset.n === k); });
  const show = () => { const o = (window.czRate || {})[bean], mine = myStars()[bean]; sum.replaceChildren(...(o ? [el('b', null, `★${avg(o)}`), el('span', null, `/10（${o.n}件）`)] : [])); op.textContent = mine ? '点数を変える' : '点数をつける'; m.textContent = mine ? `あなたの評価：${mine}点` : ''; };
  op.onclick = () => { row.hidden = false; op.hidden = true; draw(myStars()[bean] || 0); };
  for (let i = 1; i <= 10; i++) { const b = el('button', null, String(i)); b.type = 'button'; b.dataset.n = i; b.setAttribute('aria-label', i + '点'); b.onclick = () => { n = i; draw(i); m.textContent = `${i}点：${SW(i)}`; go.hidden = false; }; row.append(b); }
  go.onclick = async () => {
    go.disabled = true; m.textContent = '送信中…'; const first = !myStars()[bean];
    try { const ref = await postDoc('reviews', { bean, beanName: name.slice(0, 80), name: myName() || '名無しさん', stars: starsFor(n), text: onlyPt(n), at: serverTimestamp() }); setMyStar(bean, n); await Rate.load(true).catch(() => {}); row.hidden = go.hidden = true; op.hidden = false; show(); if (first) award(ref, { kind: 'review', star: true, name: myName() || '名無しさん', shop }); }
    catch (e) { m.textContent = errMsg(e); }
    go.disabled = false;
  };
  w.append(sum, op, row, m, go); show(); if (!window.czRate) Rate.load().then(show).catch(() => {});
  return w;
}
/* 買った値段を足す（reviews に「p-豆の番号」で保存。点数には数えない） */
function priceAdd(key, name, done) {
  const w = el('div', 'pa'), op = el('button', 'cop', '買った値段を足す'), f = el('form', 'paf'), m = el('p', 'cmsg'); op.type = 'button'; f.hidden = true; m.setAttribute('role', 'status');
  const inp = (t, ph, mx) => { const l = el('label', null, t), i = el('input'); i.type = 'text'; i.inputMode = 'numeric'; i.maxLength = mx; i.placeholder = ph; i.autocomplete = 'off'; l.append(i); f.append(l); return i; };
  const y = inp('金額（円・税込）', '例：890', 7), g = inp('容量（g）', '例：200', 5), go = el('button', 'btn cgo', '値段を送る'); f.append(go);
  op.onclick = () => { f.hidden = false; op.hidden = true; y.focus(); };
  f.onsubmit = async ev => { ev.preventDefault(); const a = digits(y.value), b = digits(g.value), er = !a || !b ? '金額と容量を両方入れてください。' : priceErr(a, b); if (er) return m.textContent = er;
    go.disabled = true; m.textContent = '送信中…';
    try { await postDoc('reviews', { bean: 'p-' + key, beanName: name.slice(0, 80), name: myName() || '名無しさん', stars: 3, text: `【値段】${a}円 ${b}g`, at: serverTimestamp() }); await Rate.load(true).catch(() => {}); f.hidden = true; op.hidden = false; f.reset(); m.textContent = '値段を足しました。ありがとうございます！'; done(); } catch (e) { m.textContent = errMsg(e); }
    go.disabled = false; };
  w.append(op, f, m); return w;
}
const upr = $('.upr[data-price]');
if (upr) (async () => {
  const k = upr.dataset.price, nm = ($('.vd') || { dataset: {} }).dataset.name || '', ul = el('ul'), h = el('h3', null, 'みんなが買った値段'); let M = [];
  const show = () => { const A = [...((window.czPrice || {})[k] || []).map(x => ({ p: x.p, t: Date.parse(x.at) || 0 })), ...M].sort((a, b) => b.t - a.t).slice(0, 5); h.hidden = ul.hidden = !A.length; ul.replaceChildren(...A.map(x => { const li = el('li', null, priceText(x.p)); if (x.t) li.append(el('span', null, new Date(x.t).toLocaleDateString('ja-JP'))); return li; })); };
  upr.append(h, ul, priceAdd(k, nm, show)); show();
  await Promise.allSettled([Rate.load(), getDocs(query(collection(db, 'beans'), where('match', '==', k), limit(30))).then(s => { M = s.docs.map(d => d.data()).filter(c => priceOf(c.price).yen).map(c => ({ p: c.price, t: ((c.at && c.at.seconds) || 0) * 1000 })); })]); show();
})();
const vd = $('.vd[data-rate]');
/* 自分がつけた点数。前の星5つの記録は2倍にして引き継ぐ */
const myStars = () => { const g = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }; const o = g('czStar'), r = {}; for (const k in o) r[k] = Math.min(10, o[k] * 2); return Object.assign(r, g('czPoint')); };
if (appCheck) window.czTok = () => timeout(getToken(appCheck), 15000, '確認').then(r => r.token);
const setMyStar = (b, n) => { if (SLUG.test(b) && window.czStamp) window.czStamp(b); const o = myStars(); o[b] = n; try { localStorage.setItem('czPoint', JSON.stringify(o)); } catch (e) {} };
const drawVerdict = R => {
  if (!vd) return; const p = $('.vds', vd), b = vd.dataset.rate;
  if (!R) p.textContent = '評価を読み込めませんでした。';
  else if (!R.length) p.replaceChildren(el('b', 'non', '評価はまだありません'));
  else { const Q = latestOnly(R), a = Q.reduce((s, r) => s + scoreOf(r), 0) / Q.length; p.replaceChildren(el('b', null, a.toFixed(1)), el('span', null, '/ 10点'), el('span', null, `${Q.length}人が評価`)); if (Q.length >= 3 && a >= 8) p.append(el('em', null, '飲んだ人のおすすめ')); }
  const mine = myStars()[b]; if (mine) { $('.vdq', vd).textContent = 'あなたの評価（押すと変えられます）'; vd.querySelectorAll('.vdb button').forEach(x => x.classList.toggle('on', +x.dataset.n === mine)); $('.vdgo', vd).hidden = true; $('.vdm', vd).textContent = `${mine}点：${SW(mine)}`; }
};
const box = $('#reviews');
if (box) {
  const bean = box.dataset.bean, beanName = box.dataset.name;
  const list = $('.rvlist', box), sum = $('.rvsum', box), form = $('form', box), msg = $('.msg', box);
  const ph = photoField(form);
  if (myName() && form.nm) form.nm.value = myName();
  let noRv = false;
  const pio = el('p', 'pio'); pio.hidden = true; pio.append(el('b', null, 'この豆の口コミはまだありません。'), el('span', null, '最初に書くと「パイオニア」ボーナス +3pt！'));
  $('h3', form).after(pio);
  const mini = el('div', 'mycard mini'); form.prepend(mini); myCard(mini);
  const prev = ptPreview(form, 'review', { pioneer: () => noRv });
  const mp = el('div', 'mphotos'); sum.after(mp);
  getDocs(query(collection(db, 'beans'), where('match', '==', bean), limit(30))).then(snap => {
    const P = snap.docs.map(d => d.data());
    const n = P.reduce((s, c) => s + photosOf(c).length, 0);
    if (!n) return;
    mp.append(el('h3', null, `みんなが撮った写真（${n}枚）`));
    P.forEach(c => mp.append(gallery(c, beanName)));
    const info = P.filter(flavorOf).slice(0, 3);
    if (info.length) { const ul = el('ul', 'minfo'); info.forEach(c => ul.append(el('li', null, `${c.by || '名無し'}さん：${flavorOf(c)}`))); mp.append(ul); }
  }).catch(() => {});
  async function load() {
    list.replaceChildren(el('li', 'note', '読み込み中…'));
    try {
      const snap = await getDocs(query(collection(db, 'reviews'), where('bean', '==', bean), limit(100)));
      const R = snap.docs.map(d => d.data()).filter(r => r.at).sort((a, b) => b.at.seconds - a.at.seconds);
      drawVerdict(R); const T = R.filter(hasText);
      list.replaceChildren(...(T.length ? T.map(r => reviewItem(r)) : [el('li', 'note', 'まだ口コミはありません。最初の口コミを書いてみませんか？')]));
      noRv = !T.length; pio.hidden = !noRv || RANK_OFF; prev(); fillChips(list);
      if (R.length) { const Q = latestOnly(R), av = Q.reduce((s, r) => s + scoreOf(r), 0) / Q.length; sum.textContent = `${av.toFixed(1)} / 10点（評価${Q.length}件・口コミ${T.length}件）`; } else sum.textContent = '';
    } catch (e) { drawVerdict(null); list.replaceChildren(el('li', 'note', '口コミを読み込めませんでした。')); }
  }
  if (vd) {
    let n = 0; const go = $('.vdgo', vd), vm = $('.vdm', vd);
    vd.querySelectorAll('.vdb button').forEach(b => b.onclick = () => { n = +b.dataset.n; vd.querySelectorAll('.vdb button').forEach(x => { x.classList.toggle('on', +x.dataset.n === n); x.setAttribute('aria-pressed', +x.dataset.n === n); }); vm.textContent = `${n}点：${SW(n)}`; go.hidden = false; });
    go.onclick = async () => {
      if (!n) return;
      go.disabled = true; vm.textContent = '送信中…'; const first = !myStars()[bean];
      try {
        const ref = await postDoc('reviews', { bean, beanName, name: myName() || '名無しさん', stars: starsFor(n), text: onlyPt(n), at: serverTimestamp() }); mark(); setMyStar(bean, n); go.hidden = true;
        await load(); Rate.load(true).catch(() => {});
        let shop = ''; try { const h = (await catalog()).find(c => c.s === bean); if (h) shop = h.b; } catch (e) {}
        if (first) award(ref, { kind: 'review', star: true, name: myName() || '名無しさん', shop, bean });
      } catch (e) { vm.textContent = errMsg(e); }
      go.disabled = false;
    };
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const name = form.nm.value.trim().slice(0, 20), text = form.tx.value.trim(), st = +form.st.value;
    if (!st) return msg.textContent = '点数を選んでください。';
    if (text.length < 5) return msg.textContent = '口コミは5文字以上で書いてください。';
    if (text.length > 490) return msg.textContent = '口コミは490文字以内で書いてください。';
    if (bad(text) || bad(name)) return msg.textContent = 'URLや一部の言葉は書き込めません。';
    if (wait()) return msg.textContent = '続けての投稿は30秒ほど待ってからお願いします。';
    const doc = { bean, beanName, name: name || '名無しさん', stars: starsFor(st), text: `【${st}点】${text}`, at: serverTimestamp() };
    const p = ph.get(); if (p.length) doc.photos = p;
    if (name) store.set('czName', name);
    const btn = $('button[type=submit]', form); btn.disabled = true; msg.textContent = '送信中…';
    try { const ref = await postDoc('reviews', doc); mark(); setMyStar(bean, st); Rate.load(true).catch(() => {}); const wasNew = noRv;
      let shop = ''; try { const L = await catalog(); const h = L.find(c => c.s === bean); if (h) shop = h.b; } catch (e) {}
      form.reset(); ph.reset(); if (myName()) form.nm.value = myName(); msg.textContent = '投稿しました。ありがとうございます！'; load();
      award(ref, { kind: 'review', name: doc.name, shop, bean, photo: !!p.length, pioneer: wasNew }); }
    catch (e) { msg.textContent = errMsg(e); }
    btn.disabled = false;
  });
  load();
}

/* ---- トップ：新着の口コミ ---- */
const latest = $('#latest');
if (latest) {
  getDocs(query(collection(db, 'reviews'), orderBy('at', 'desc'), limit(20))).then(snap => {
    const R = snap.docs.map(d => d.data()).filter(hasText).slice(0, 6);
    latest.replaceChildren(...(R.length ? R.map(r => reviewItem(r, true)) : [el('li', 'note', 'まだ口コミはありません。気になる豆のページから、最初の口コミを書いてみてください。')]));
    fillChips(latest);
  }).catch(() => latest.replaceChildren(el('li', 'note', '口コミを読み込めませんでした。')));
}

/* ---- 図鑑の豆リスト（照合用） ---- */
const ROOT = (() => { const l = document.querySelector('link[href*="assets/style.css"]'); return l ? l.getAttribute('href').replace(/assets\/style\.css.*$/, '') : ''; })();
let CAT = null;
const catalog = async () => { if (CAT) return CAT; try { CAT = await (await fetch(ROOT + 'assets/beans.json')).json(); } catch (e) { CAT = []; } return CAT; };
const catPrompt = L => `

【図鑑リスト】（ID｜お店｜豆の名前）
${L.map(c => c.s + '｜' + c.b + '｜' + c.n).join('\n')}

上の図鑑リストの中に、写真と同じ商品があれば、そのIDを "match" キーに入れてください（同じお店で、名前が同じ意味のもの。英語とカタカナ、「ブレンド」の有無などの表記ゆれは同じとみなす）。確信がなければ "match": "" にしてください。`;

/* ---- パッケージ写真（サムネイル） ---- */
const thumbOf = src => new Promise((ok, ng) => { const i = new Image(); i.onload = () => { const r = Math.min(1, 320 / Math.max(i.naturalWidth, i.naturalHeight)); const c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * r); c.height = Math.round(i.naturalHeight * r); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.7)); }; i.onerror = ng; i.src = src; });
const COVERS = {}, CVP = {};
async function loadCovers(slugs) {
  const need = [...new Set(slugs)].filter(s => !(s in COVERS));
  for (let i = 0; i < need.length; i += 30) {
    const part = need.slice(i, i + 30); let done; const wait1 = new Promise(ok => done = ok); part.forEach(s => { COVERS[s] = null; CVP[s] = wait1; });
    try { const snap = await getDocs(query(collection(db, 'covers'), where(documentId(), 'in', part))); snap.forEach(d => { const t = d.data().thumb; if (okPhoto(t)) COVERS[d.id] = t; }); } catch (e) { part.forEach(s => delete COVERS[s]); }
    done();
  }
  await Promise.all(slugs.map(s => CVP[s]));   /* ほかで読み込み中の分も待つ */
}
const slugOf = a => ((a.getAttribute('href') || '').match(/beans\/([a-z]+-\d{3})\.html/) || [])[1];
async function decorateCards(root) {
  const cards = [...(root || document).querySelectorAll('a.card[href*="beans/"]')].filter(a => !a.querySelector('.th'));
  if (!cards.length) return;
  await loadCovers(cards.map(slugOf).filter(Boolean));
  cards.forEach(a => { const t = COVERS[slugOf(a)]; if (t && !a.querySelector('.th')) { const im = el('img', 'th'); im.src = t; im.alt = a.querySelector('strong') ? a.querySelector('strong').textContent + 'のパッケージ写真' : ''; im.loading = 'lazy'; const bg = a.querySelector('.pic'); if (bg) bg.replaceWith(im); else a.prepend(im); } });
}
decorateCards();
const frBox = $('#fr'); if (frBox) new MutationObserver(() => decorateCards(frBox)).observe(frBox, { childList: true });
const art = $('article.bean');
if (art) { const m = location.pathname.match(/beans\/([a-z]+-\d{3})\.html/); if (m) getDoc(fdoc(db, 'covers', m[1])).then(d => { const t = d.exists() && d.data().thumb; if (okPhoto(t)) { const im = $('.bhead .pic', art), fg = im && im.parentNode; if (!im) return; im.src = t; im.alt = (($('h1', art) || {}).textContent || '') + 'のパッケージ写真'; im.classList.add('real'); $('figcaption', fg).textContent = 'みんなが撮ったパッケージ写真です'; const ad = $('.addpk', fg); if (ad) ad.remove(); } }).catch(() => {}); }

/* ---- お店の写真（covers に「お店-900〜905」として最大6枚） ---- */
const SLOT = [900, 901, 902, 903, 904, 905];
async function shopShots(ids) {
  const out = {};
  for (let i = 0; i < ids.length; i += 30) { try { const s = await getDocs(query(collection(db, 'covers'), where(documentId(), 'in', ids.slice(i, i + 30)))); s.forEach(d => { const t = d.data().thumb; if (okPhoto(t)) out[d.id] = t; }); } catch (e) {} }
  return out;
}
/* 60,000文字までに収める */
const fitShot = src => new Promise((ok, ng) => { const i = new Image(); i.onerror = ng; i.onload = () => { for (const m of [720, 640, 560, 480, 400]) for (const q of [0.74, 0.62, 0.5, 0.4]) { const r = Math.min(1, m / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(i.naturalWidth * r); c.height = Math.round(i.naturalHeight * r); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); const d = c.toDataURL('image/jpeg', q); if (d.length < 59000) return ok(d); } ng(new Error('big')); }; i.src = src; });
const sh = $('.shead');
if (sh) {
  const S = sh.dataset.shop, N = sh.dataset.name, ids = SLOT.map(n => `${S}-${n}`), box = $('.sph', sh), form = $('.phform', sh), open = $('[data-addph]', sh), msg = $('.msg:not(.aist)', form), pv = $('.pv', form), inp = $('input[type=file]', form);
  let have = {}, pick = null;
  const draw = () => {
    const L = ids.filter(i => have[i]); if (!L.length) return;
    const w = el('div', 'spg' + (L.length > 1 ? ' many' : '')); L.forEach((i, n) => { const im = el('img'); im.src = have[i]; im.alt = `${N}の写真${n + 1}（投稿）`; w.append(im); });
    box.replaceChildren(w, el('p', 'spc', L.length > 1 ? `みんなが撮った写真（${L.length}枚・横に動かせます）` : 'みんなが撮った写真')); box.classList.add('has');
    if (L.length >= SLOT.length) open.hidden = true;
  };
  shopShots(ids).then(r => { have = r; draw(); });
  open.onclick = () => { form.hidden = !form.hidden; if (!form.hidden) form.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  inp.onchange = async () => {
    const f = inp.files[0]; pick = null; pv.replaceChildren(); msg.textContent = ''; if (!f) return;
    try { const src = await shrink(f), t = turner(src); pick = await fitShot(src); const im = el('img'); im.src = pick; im.alt = '投稿する写真'; pv.append(im, turnBtn('写真を右に回転', async () => { pick = await fitShot(await t()); im.src = pick; })); }
    catch (e) { msg.textContent = 'この写真は使えませんでした。別の写真を選んでください。'; }
  };
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    if (!pick) return msg.textContent = '写真を選んでください。';
    if (!form.ok.checked) return msg.textContent = 'チェックを入れてください。';
    if (wait()) return msg.textContent = '続けての投稿は30秒ほど待ってからお願いします。';
    const b = $('button[type=submit]', form); b.disabled = true; msg.textContent = '写真を確認しています…';
    let v = null;
    try { v = await timeout(aiJSON([`この写真を「${N}」というコーヒーのお店のページに載せてよいか判定し、JSONだけを返してください。{"ok": お店の外観・店内・看板・メニュー・商品・飲み物・食べ物のどれかが写っていて、わいせつ・暴力・差別・個人情報（車のナンバー、住所、連絡先など）がなければ true、それ以外は false, "face": 本人だと分かるほど大きくはっきり写った人の顔があれば true, "why": falseの理由を20文字以内で}`, { inlineData: { data: pick.split(',')[1], mimeType: 'image/jpeg' } }], () => {}), 45000, '確認'); } catch (e) {}
    if (v && (v.ok === false || v.face === true)) { b.disabled = false; return msg.textContent = v.face === true ? '人の顔がはっきり写っているようです。別の写真を選んでください。' : 'お店の写真ではないようです。別の写真を選んでください。'; }
    msg.textContent = '送信中…';
    let done = '', err = null;
    have = { ...have, ...(await shopShots(ids)) };
    for (const i of ids) { if (have[i]) continue; try { await setDoc(fdoc(db, 'covers', i), { thumb: pick, at: serverTimestamp() }); done = i; break; } catch (e) { err = e; if (!e || e.code !== 'permission-denied') break; } }
    b.disabled = false;
    if (!done) return msg.textContent = ids.every(i => have[i]) ? 'このお店の写真はいっぱいになりました（6枚まで）。' : errMsg(err);
    mark(); have[done] = pick; draw(); form.reset(); pv.replaceChildren(); pick = null; form.hidden = true; box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    const p = el('p', 'spok', '投稿しました。ありがとうございます！'); p.setAttribute('role', 'status'); box.after(p);
  });
}
const sc = [...document.querySelectorAll('.shopc[data-shop]')];
if (sc.length) shopShots(sc.map(a => a.dataset.shop + '-900')).then(r => sc.forEach(a => { const t = r[a.dataset.shop + '-900'], im = $('.pic', a); if (t && im) { im.src = t; im.alt = a.querySelector('strong').textContent + 'の写真（投稿）'; } }));

/* ---- AIに相談して探す ---- */
async function aiJSON(prompt, step) {
  if (!ai) throw new Error('AIが使えません');
  if (appCheck) { try { await timeout(getToken(appCheck), 20000, 'いたずら防止の確認'); } catch (e) { throw new Error('いたずら防止の確認に失敗：' + ((e && e.message) || e)); } }
  const errs = [];
  for (const m of MODELS) {
    const t0 = Date.now();
    const tick = setInterval(() => step && step(`AIが豆を選んでいます…（${Math.round((Date.now() - t0) / 1000)}秒）`), 1000);
    try {
      const model = getGenerativeModel(ai, { model: m, generationConfig: { responseMimeType: 'application/json', temperature: 0.4 } });
      const r = await timeout(model.generateContent(prompt), 30000, 'AIの検索');
      clearInterval(tick);
      return JSON.parse(r.response.text().replace(/^```json|```$/g, '').trim());
    } catch (e) {
      clearInterval(tick);
      const msg = String((e && e.message) || e);
      errs.push(m + '：' + msg.slice(0, 80));
      if (/40[13]|API key|PERMISSION|appCheck/i.test(msg)) break;
    }
  }
  throw new Error(errs.join(' ／ '));
}
const GWN = { 1: '浅煎り', 2: '中煎り', 3: '深煎り' };
const aiBox = $('#aisearch');
if (aiBox) {
  const form = $('form', aiBox), msg = $('.msg', aiBox), out = $('.airesults', aiBox), cm = $('.aicomment', aiBox);
  aiBox.querySelectorAll('.chips button').forEach(b => b.onclick = () => { form.q.value = b.dataset.q; form.requestSubmit(); });
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const q = form.q.value.trim().slice(0, 300);
    if (q.length < 3) return msg.textContent = '好みをもう少し詳しく書いてください。';
    if (bad(q)) return msg.textContent = 'URLや一部の言葉は使えません。';
    const btn = $('button[type=submit]', form); btn.disabled = true; out.replaceChildren(); cm.textContent = '';
    msg.textContent = 'AIが豆を選んでいます…';
    try {
      const L = await catalog();
      const list = L.map(c => [c.s, c.b, c.n, GWN[c.g], `酸${c.A}苦${c.B}コ${c.K}`, c.d ? 'デカフェ' : '', (c.y || ''), (c.f || '').slice(0, 30)].join('｜')).join('\n');
      const prompt = `あなたはコーヒー豆選びの相談員です。次のお客さんの希望に合うコーヒー豆を、下の図鑑リストの中から3〜6個選んでください。リストにない豆は絶対に選ばないでください。
お客さんの希望：「${q}」

【図鑑リスト】（ID｜お店｜名前｜焙煎｜酸味・苦味・コク(1〜5)｜デカフェ｜価格｜味の説明）
${list}

次の形のJSONだけを返してください。
{"comment": "希望をどう受け取って選んだかを、やさしい日本語で60文字以内",
 "picks": [{"id": "図鑑リストのID", "why": "この豆を選んだ理由を40文字以内"}]}`;
      const r = await aiJSON(prompt, t => msg.textContent = t);
      const map = Object.fromEntries(L.map(c => [c.s, c]));
      const picks = (Array.isArray(r.picks) ? r.picks : []).filter(p => map[p.id]).slice(0, 6);
      if (!picks.length) { msg.textContent = '合う豆が見つかりませんでした。書き方を変えて、もう一度お試しください。'; btn.disabled = false; return; }
      cm.textContent = typeof r.comment === 'string' ? r.comment.slice(0, 120) : '';
      out.replaceChildren(...picks.map(p => {
        const c = map[p.id]; const a = el('a', 'card'); a.href = ROOT + 'beans/' + c.s + '.html';
        a.append(el('span', 'sh', c.b), el('strong', null, c.n));
        const tg = el('span', 'tg'); tg.append(el('span', null, GWN[c.g])); if (c.d) tg.append(el('span', null, 'デカフェ')); a.append(tg);
        const bs = el('div', 'bars'); bs.append(barEl('酸味', c.A), barEl('苦味', c.B), barEl('コク', c.K)); a.append(bs);
        if (typeof p.why === 'string') a.append(el('p', 'why', '💡 ' + p.why.slice(0, 80)));
        if (c.y) a.append(el('span', 'mt', c.y));
        return a;
      }));
      msg.textContent = '';
      decorateCards(out);
    } catch (e) { msg.textContent = 'AIの検索が使えませんでした。（理由：' + String((e && e.message) || e).slice(0, 160) + '）'; }
    btn.disabled = false;
  });
}

/* ---- 豆カード ---- */
const barEl = (l, v) => { const d = el('div', 'bar'); const i = el('i'); const b = el('b'); b.style.width = (v * 20) + '%'; i.append(b); d.append(el('span', null, l), i, el('em', null, ['とても控えめ', '控えめ', 'ほどよい', 'しっかり', 'とても強い'][v - 1])); return d; };
/* ---- 写真のある豆を、おすすめとして上に出す ---- */
const recentBeans = (() => { let p; return () => p || (p = getDocs(query(collection(db, 'beans'), orderBy('at', 'desc'), limit(40))).then(s => s.docs.map(d => ({ ...d.data(), id: d.id }))).catch(e => { p = null; throw e; })); })();
const pw = $('[data-photo]');
if (pw) (async () => {
  if (window.czPhotoP && await window.czPhotoP) return;   /* photo.js が出せていれば何もしない */
  /* 前回の結果をすぐ出す → 届いた分から入れかえる → だめなら「もう一度」を出す。通信が遅くても欄ごと消えないようにする */
  const KEY = 'czPhoto2', grid = $('.grid', pw), secs = o => (o && o.at && o.at.seconds) || 0;
  let B = null, V = null, L = [], shown = '';
  const draw = G => {
    const sig = JSON.stringify(G.map(x => [x.k, x.a, x.c, x.img.length])); if (sig === shown) return; shown = sig;
    grid.replaceChildren(...G.map(x => {
      const a = el('a', 'card'); a.href = ROOT + x.u; a.dataset.rt = 1;
      const im = el('img', 'th'); im.src = x.img; im.alt = x.n + 'の写真'; const cb = el('span', 'cb'); cb.append(el('strong', null, x.n));
      if (x.c) { const s = el('span', 'crt'); s.append(el('b', null, `★${x.a}`), el('span', null, `/10（${x.c}件）`)); cb.append(s); }
      cb.append(el('span', 'sh', x.b)); if (x.r) cb.append(el('span', 'mt', x.r)); a.append(im, cb); return a;
    }));
  };
  const small = d => new Promise(ok => { const i = new Image(); i.onerror = () => ok(d); i.onload = () => { const k = Math.min(1, 360 / Math.min(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .7)); }; i.src = d; });
  const pickUp = () => {
    const Z = window.czRate || {}, I = [];
    (V || []).forEach(d => { const c = L.find(x => x.s === d.id); if (c && okPhoto(d.thumb)) I.push({ k: c.s, u: 'beans/' + c.s + '.html', img: d.thumb, n: c.n, b: c.b, r: GW[c.w] || '', t: secs(d) }); });
    (B || []).forEach(c => { const f = photosOf(c)[0]; if (f && !c.match && c.name) I.push({ k: 'u-' + c.id, u: 'community.html#b-' + c.id, img: f, n: c.name, b: c.shop, r: roastOf(c), t: secs(c) }); });
    /* 星の低い豆は出さない。星の高い順、同じなら新しい順 */
    return I.filter(x => !Z[x.k] || Z[x.k].s / Z[x.k].n >= 6).sort((a, b) => ((Z[b.k] || {}).w || 7) - ((Z[a.k] || {}).w || 7) || b.t - a.t).slice(0, 8).map(x => { const o = Z[x.k]; return { ...x, a: o ? avg(o) : '', c: o ? o.n : 0 }; });
  };
  let old = []; try { old = (JSON.parse(localStorage.getItem(KEY) || '[]') || []).filter(x => x && okPhoto(x.img) && /^(beans|community)[\w\/.#-]+$/.test(x.u)); } catch (e) {}
  if (old.length) draw(old);
  const fail = () => { if (grid.querySelector('.card')) return; const p = el('p', 'note', '写真を読み込めませんでした。通信の状態を確認してください。'), b = el('button', 'btn', 'もう一度読み込む'); b.type = 'button'; b.onclick = () => location.reload(); grid.replaceChildren(p, b); };
  const upd = () => { if (B && V) { const G = pickUp(); if (G.length) draw(G); } else if (!old.length) { const G = pickUp(); if (G.length) draw(G); } };
  const again = async f => { for (let i = 0; ; i++) try { return await timeout(f(), 20000, '読み込み'); } catch (e) { if (i >= 2) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } };
  Rate.load().then(upd).catch(() => {});
  const r = await Promise.allSettled([
    again(recentBeans).then(x => { B = x; upd(); }),
    again(async () => { if (!L.length) L = await catalog(); return getDocs(query(collection(db, 'covers'), orderBy('at', 'desc'), limit(24))); }).then(s => { V = s.docs.map(d => ({ ...d.data(), id: d.id })); upd(); })]);
  if (r.some(x => x.status === 'rejected')) return fail();
  const G = pickUp(); if (!G.length) { pw.hidden = true; return; }
  draw(G);
  setTimeout(async () => { try { const S = []; for (const x of pickUp()) S.push({ ...x, img: await small(x.img) }); localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 4000);
})();
function beanCard(c) {
  const a = el('div', 'card'); if (c.id) a.id = 'b-' + c.id;
  if (photosOf(c).length) a.append(gallery(c, c.name));
  a.append(el('span', 'sh', c.shop), el('strong', null, c.name));
  if (c.match && /^[a-z]+-\d{3}$/.test(c.match)) { const l = el('a', 'mlink', '図鑑のページを見る'); l.href = ROOT + 'beans/' + c.match + '.html'; a.append(l); }
  const tg = el('span', 'tg'); tg.append(el('span', null, roastOf(c) || '焙煎度不明')); if (c.origin) tg.append(el('span', null, c.origin)); a.append(tg);
  const tv = [['酸味', c.A], ['苦味', c.B], ['コク', c.K]].filter(x => x[1] >= 1 && x[1] <= 5);
  if (tv.length) { const bs = el('div', 'bars'); tv.forEach(x => bs.append(barEl(x[0], x[1]))); a.append(bs); } else a.append(el('span', 'mt', '味の評価：不明'));
  if (flavorOf(c)) a.append(el('p', 'mt', flavorOf(c)));
  if (c.id) a.append(cardStars(c.id, c.name, c.shop));
  const pr = el('p', 'cpr'), prs = () => { const q = c.id && ((window.czPrice || {})[c.id] || [])[0]; pr.textContent = q ? priceText(q.p) : c.price ? priceText(c.price) : ''; pr.hidden = !pr.textContent; }; prs(); a.append(pr);
  if (c.id && !priceOf(c.price).per) { const pa = priceAdd(c.id, c.name, prs); a.append(pa); const hide = () => { if (((window.czPrice || {})[c.id] || []).length) $('.cop', pa).textContent = '新しい値段を足す'; prs(); }; Rate.load().then(hide).catch(() => {}); }
  const mt = el('span', 'mt', [c.area && c.area, when(c.at) && when(c.at) + '登録', c.by && c.by + 'さん'].filter(Boolean).join('・')); mt.append(slot(c.uid)); a.append(mt);
  return a;
}
const lb = $('#latestBeans');
if (lb) {
  recentBeans().then(R0 => {
    const L = R0.filter(c => !c.match).slice(0, 6);
    lb.replaceChildren(...(L.length ? L.map(beanCard) : [el('p', 'note', 'まだ登録はありません。最初の1つを登録してみませんか？')]));
    fillChips(lb);
    const cnt = $('#ugcCount'); if (cnt && L.length) cnt.textContent = '';
  }).catch(() => lb.replaceChildren(el('p', 'note', '読み込めませんでした。')));
}

/* ---- みんなが追加した豆 ---- */
const cb = $('#community');
if (cb) {
  const list = $('.cblist', cb), form = $('form', cb), msg = $('.msg:not(.aist)', cb), ai_st = $('.aist', cb);
  const lv = n => { const v = Math.round(+n); return v >= 1 && v <= 5 ? v : 0; };
  const mbox = el('div', 'mbox'); mbox.hidden = true; ai_st.after(mbox);
  let matchSlug = '', coverIdx = -1, preset = null;
  if (myName() && form.by) form.by.value = myName();
  const mini = el('div', 'mycard mini'); form.prepend(mini); myCard(mini);
  ptPreview(form, 'bean');
  const ygm = $('.ygn', form), yg0 = ygm.textContent;
  const ygn = () => { const y = digits(form.yen.value), g = digits(form.gram.value); ygm.textContent = y && g >= 10 ? `100gあたり${Math.round(y / g * 100).toLocaleString()}円です。` : !y ? yg0 : '容量も入れると、100gあたりの値段が出ます。'; };
  form.yen.oninput = form.gram.oninput = ygn; form.addEventListener('reset', () => setTimeout(ygn));
  shopPicker(form);
  function setMatch(c) {
    mbox.replaceChildren(); matchSlug = '';
    if (!c) { mbox.hidden = true; return; }
    const lab = el('label', 'mchk'); const cb2 = el('input'); cb2.type = 'checkbox'; cb2.checked = true;
    cb2.onchange = () => matchSlug = cb2.checked ? c.s : '';
    const a = el('a', null, `${c.b}／${c.n}`); a.href = ROOT + 'beans/' + c.s + '.html'; a.target = '_blank';
    lab.append(cb2, el('span', null, '図鑑の '), a, el('span', null, ' と同じ豆なので、写真をその豆のページに載せる（みんなの登録一覧には出ません）'));
    mbox.append(lab); mbox.hidden = false; matchSlug = c.s;
  }
  const ph = photoField(form, async data => {
    if (!ai) return;
    ai_st.textContent = '写真から豆の情報を読み取っています…（10秒ほど）';
    try {
      const L = await catalog();
      const r = await readBag(data, t => ai_st.textContent = t, L.length ? catPrompt(L) : '');
      if (r.coffee === false) { ai_st.textContent = 'コーヒー豆の袋が見つかりませんでした。文字がはっきり写った写真を選ぶか、手で入力してください。'; return; }
      const put = (k, v, max) => { if (v != null && String(v).trim() && !bad(String(v))) form[k].value = String(v).trim().slice(0, max); };
      if (!preset) { put('shop', r.shop, 40); put('name', r.name, 60); } put('origin', r.origin, 60); put('flavor', r.flavor, 200); if (digits(r.yen)) form.yen.value = digits(r.yen); if (digits(r.gram)) form.gram.value = digits(r.gram); ygn();
      form.roast.value = GW[+r.roast] ? String(+r.roast) : '0';
      form.A.value = String(lv(r.A)); form.B.value = String(lv(r.B)); form.K.value = String(lv(r.K));
      coverIdx = Number.isInteger(+r.cover) && +r.cover >= 0 && +r.cover < data.length ? +r.cover : -1;
      const hit = L.find(c => c.s === r.match) || preset;
      if (hit && preset && hit !== preset) { form.shop.value = hit.b; form.name.value = hit.n; }
      setMatch(hit || null);
      ai_st.textContent = hit ? `読み取りました！図鑑の「${hit.b}／${hit.n}」と同じ豆のようです。${coverIdx >= 0 ? '仮の袋が、この写真に入れ替わります。' : '袋の正面が見つからなかったので、仮の袋のままになります。正面の写真も選ぶと入れ替わります。'}内容を確認して「登録する」を押してください。` : '読み取りました！内容を確認して、違うところは直してから「登録する」を押してください。';
    } catch (e) {
      if (preset) {
        ai_st.textContent = '写真の自動チェックが使えませんでした。袋の正面の写真なら、下にチェックを入れてください。';
        const lb = el('label', 'mchk'), k = el('input'); k.type = 'checkbox'; k.onchange = () => coverIdx = k.checked ? 0 : -1; coverIdx = -1;
        lb.append(k, el('span', null, '1枚目は、この豆の袋の正面です（仮の袋と入れ替える）')); const o = $('.fbk', mbox); if (o) o.remove(); lb.classList.add('fbk'); mbox.append(lb); return;
      }
      ai_st.textContent = '自動の読み取りが使えませんでした。お手数ですが手で入力してください。（理由：' + String((e && e.message) || e).replace(/^FirebaseError:\s*/, '').slice(0, 220) + '）';
    }
  });
  const bar = (l, v) => { const d = el('div', 'bar'); const i = el('i'); const b = el('b'); b.style.width = (v * 20) + '%'; i.append(b); d.append(el('span', null, l), i, el('em', null, ['とても控えめ', '控えめ', 'ほどよい', 'しっかり', 'とても強い'][v - 1])); return d; };
  async function load() {
    list.replaceChildren(el('p', 'note', '読み込み中…'));
    try {
      const snap = await getDocs(query(collection(db, 'beans'), orderBy('at', 'desc'), limit(200)));
      const L = snap.docs.map(d => ({ ...d.data(), id: d.id })).filter(c => !c.match);
      if (!L.length) return list.replaceChildren(el('p', 'note', 'まだ登録はありません。図鑑にない豆を、最初に登録してみませんか？'));
      list.replaceChildren(...L.map(beanCard)); fillChips(list);
      const h = /^#b-\w+$/.test(location.hash) && document.getElementById(location.hash.slice(1)); if (h) setTimeout(() => h.scrollIntoView({ block: 'center' }), 300);
    } catch (e) { list.replaceChildren(el('p', 'note', '読み込めませんでした。')); }
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const v = k => form[k].value.trim();
    const d = { shop: v('shop').slice(0, 40), name: v('name').slice(0, 60), origin: v('origin').slice(0, 60), flavor: v('flavor').slice(0, 200), price: [digits(v('yen')) ? digits(v('yen')) + '円' : '', digits(v('gram')) ? digits(v('gram')) + 'g' : ''].filter(Boolean).join(' '), by: (v('by') || '名無し').slice(0, 20), at: serverTimestamp() };
    for (const k of ['roast', 'A', 'B', 'K']) { const n = +v(k); if (n) d[k] = n; }
    if (d.roast) { const [a, b] = packRoast(d.roast, d.flavor.slice(0, 190)); d.roast = a; d.flavor = b; }
    if (matchSlug) d.match = matchSlug;
    if (!d.shop || !d.name) return msg.textContent = 'お店と豆の名前を入れてください。';
    if ([d.shop, d.name, d.origin, d.flavor, d.price, d.by].some(bad)) return msg.textContent = 'URLや一部の言葉は書き込めません。';
    const pe = priceErr(digits(v('yen')), digits(v('gram'))); if (pe) return msg.textContent = pe;
    if (wait()) return msg.textContent = '続けての投稿は30秒ほど待ってからお願いします。';
    const p = ph.get(); if (p.length) d.photos = p;
    if (form.dataset.area) d.area = form.dataset.area.slice(0, 40);
    if (v('by')) store.set('czName', v('by').slice(0, 20));
    const btn = $('button[type=submit]', form); btn.disabled = true; msg.textContent = '送信中…';
    const coverSrc = matchSlug && coverIdx >= 0 ? (d.photos || [])[coverIdx] : null, coverFor = matchSlug;
    const st = +form.st.value || 0;
    try { const ref = await postDoc('beans', d); let gotCover = false; if (matchSlug && window.czStamp) window.czStamp(matchSlug);
      if (st) { const rb = matchSlug || 'u-' + ref.id; try { await postDoc('reviews', { bean: rb, beanName: d.name, name: d.by === '名無し' ? '名無しさん' : d.by, stars: starsFor(st), text: onlyPt(st), at: serverTimestamp() }); setMyStar(rb, st); await Rate.load(true).catch(() => {}); } catch (e) {} }
      if (coverSrc) { try { const t = await thumbOf(coverSrc); await setDoc(fdoc(db, 'covers', coverFor), { thumb: t, at: serverTimestamp() }); gotCover = true; } catch (e) {} }
      award(ref, { kind: 'bean', name: d.by, shop: d.shop, bean: coverFor || '', photo: !!(d.photos && d.photos.length), cover: gotCover });
      mark(); form.reset(); ph.reset(); setMatch(null); coverIdx = -1; preset = null; if (myName()) form.by.value = myName(); if (coverFor) { msg.replaceChildren(el('span', null, '登録しました。ありがとうございます！ '), Object.assign(el('a', null, 'その豆のページで見る'), { href: ROOT + 'beans/' + coverFor + '.html' })); } else msg.textContent = '登録しました。ありがとうございます！'; load(); }
    catch (e) { msg.textContent = errMsg(e); }
    btn.disabled = false;
  });
  const want = new URLSearchParams(location.search).get('bean');
  if (want && /^[a-z]+-\d{3}$/.test(want)) catalog().then(L => { const c = L.find(x => x.s === want); if (!c) return; preset = c; form.shop.value = c.b; form.name.value = c.n; setMatch(c); ai_st.textContent = `「${c.b}／${c.n}」の袋の写真を選んでください。正面が写っていれば、仮の袋と入れ替わります。`; const h = $('#add') || form; h.scrollIntoView(); });
  load();
}

/* お問い合わせ（運営者だけが読める） */
(() => {
  const f = document.getElementById('contactf'); if (!f) return;
  const m = f.querySelector('.cmsg');
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const g = (k) => (f.elements[k].value || '').trim();
    const text = g('text');
    if (text.length < 5) { m.textContent = '内容を5文字以上で書いてください。'; return; }
    const b = f.querySelector('button'); b.disabled = true; m.textContent = '送信しています…';
    try {
      await addDoc(collection(db, 'contacts'), { kind: g('kind').slice(0, 30), name: g('name').slice(0, 30), mail: g('mail').slice(0, 100), text: text.slice(0, 2000), page: location.href.slice(0, 200), at: serverTimestamp() });
      f.reset(); m.textContent = '送信しました。ありがとうございます！';
    } catch (e) { m.textContent = '送信できませんでした。時間をおいてもう一度お試しください。（' + (e.code || e.message || e) + '）'; }
    b.disabled = false;
  });
})();


/* ---- トップ：数字・口コミ募集中・いまの動き ---- */
(async () => {
  const nRv = $('#nRv'), nBn = $('#nBn');
  const show = (b, n) => { if (n >= 10) b.textContent = n.toLocaleString(); else { b.textContent = '募集中'; b.classList.add('small'); b.nextElementSibling.textContent += '・一番乗りのチャンス'; } };
  if (nRv) { try { const c = await getCountFromServer(collection(db, 'reviews')); show(nRv, c.data().count); } catch (e) { show(nRv, 0); } }
  if (nBn) { try { const c = await getCountFromServer(collection(db, 'beans')); show(nBn, c.data().count); } catch (e) { show(nBn, 0); } }
  const B = [...document.querySelectorAll('.bcard[data-slug]')];
  if (B.length) {
    try {
      const s = await getDocs(query(collection(db, 'reviews'), where('bean', 'in', B.map(b => b.dataset.slug))));
      const N = {}; s.docs.forEach(d => { if (!hasText(d.data())) return; const b = d.data().bean; N[b] = (N[b] || 0) + 1; });
      B.forEach(b => { const n = N[b.dataset.slug]; if (n) { const t = $('.bst', b); t.textContent = `💬 口コミ${n}件・あなたの感想も`; t.classList.add('has'); } });
    } catch (e) {}
  }
  const feed = $('#feed');
  if (feed) {
    try {
      const s = await getDocs(query(collection(db, 'acts'), orderBy('at', 'desc'), limit(6)));
      const L = s.docs.map(d => d.data()).filter(a => UIDOK(a.uid));
      if (L.length) {
        const ul = $('ul', feed);
        L.forEach(a => { const li = el('li'); const w = when(a.at); li.append(el('strong', null, (a.name || '名無し') + 'さん'), el('span', null, a.kind === 'review' ? (a.pt === 1 ? 'が豆を評価しました' : 'が口コミを書きました') : 'が豆を登録しました'), rankChip(PTS.get(a.uid) || a.pt), el('span', 'dt', [w, '+' + a.pt + 'pt'].filter(Boolean).join('・'))); ul.append(li); });
        feed.hidden = false; ptsFor(L.map(a => a.uid)).then(() => { ul.querySelectorAll('li').forEach((li, i) => { const c = $('.rk', li); if (c) c.replaceWith(rankChip(PTS.get(L[i].uid) || L[i].pt)); }); });
      }
    } catch (e) {}
  }
})();
