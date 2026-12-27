/* みんなの口コミ・豆の投稿（Firebase Firestore） */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app.js';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, getToken } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-app-check.js';
import { getAI, getGenerativeModel, GoogleAIBackend } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-ai.js';
import { getFirestore, collection, addDoc, getDocs, getDoc, setDoc, doc as fdoc, documentId, query, where, orderBy, limit, serverTimestamp } from 'https://www.gstatic.com/firebasejs/12.19.0/firebase-firestore.js';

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
 "roast": 焙煎度 1=浅煎り 2=中煎り 3=深煎り（整数。袋に書いてなければ 0）,
 "origin": 産地（例 "ブラジル・コロンビア"、わからなければ ""）,
 "flavor": 味や香りの説明を40文字以内で（袋の説明をもとに自分の言葉で要約）,
 "price": 値段と容量（例 "200g 890円"、写っていなければ ""）,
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
const GW = { 1: '浅煎り', 2: '中煎り', 3: '深煎り' };
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, cls, text) => { const x = document.createElement(tag); if (cls) x.className = cls; if (text != null) x.textContent = text; return x; };
const stars = n => '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n);
const when = t => { try { const d = t.toDate(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; } catch (e) { return ''; } };
const okPhoto = p => typeof p === 'string' && p.startsWith('data:image/jpeg;base64,');
const bad = s => /https?:\/\/|www\./i.test(s) || NG.some(w => s.includes(w));
const wait = () => { try { const t = +localStorage.getItem('ugcAt') || 0; return Date.now() - t < 30000; } catch (e) { return false; } };
const mark = () => { try { localStorage.setItem('ugcAt', Date.now()); } catch (e) {} };
const errMsg = e => (e && e.code === 'permission-denied') ? '送信できませんでした。内容（文字数や写真の大きさ）を確認してください。' : '送信できませんでした。時間をおいてもう一度お試しください。';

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

function photoField(form, onReady) {
  const inp = $('input[type=file]', form), pv = $('.pv', form);
  const key = 'ugcPhotos:' + location.pathname + ':' + (form.closest('[id]') || form).id;
  let list = [];
  const save = () => { try { list.length ? sessionStorage.setItem(key, JSON.stringify(list)) : sessionStorage.removeItem(key); } catch (e) {} };
  try { const old = JSON.parse(sessionStorage.getItem(key) || '[]'); if (Array.isArray(old)) list = old.filter(okPhoto).slice(0, 5); } catch (e) {}
  const draw = note => {
    pv.replaceChildren();
    list.forEach((d, i) => {
      const w = el('div', 'pvi'); const im = el('img'); im.src = d; im.alt = `投稿する写真${i + 1}`;
      const x = el('button', 'pvx', '×'); x.type = 'button'; x.setAttribute('aria-label', `写真${i + 1}を外す`);
      x.onclick = () => { list.splice(i, 1); save(); draw(); };
      w.append(im, x); pv.append(w);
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
  top.append(el('span', 'st', stars(r.stars)), el('strong', null, r.name || '名無しさん'), el('span', 'dt', when(r.at)));
  li.append(top);
  if (withBean && r.beanName) { const a = el('a', 'rvb', r.beanName); a.href = `beans/${r.bean}.html`; li.append(a); }
  li.append(el('p', null, r.text));
  if (photosOf(r).length) li.append(gallery(r, r.beanName || '口コミ'));
  return li;
}

/* ---- 豆のページ ---- */
const box = $('#reviews');
if (box) {
  const bean = box.dataset.bean, beanName = box.dataset.name;
  const list = $('.rvlist', box), sum = $('.rvsum', box), form = $('form', box), msg = $('.msg', box);
  const ph = photoField(form);
  const mp = el('div', 'mphotos'); sum.after(mp);
  getDocs(query(collection(db, 'beans'), where('match', '==', bean), limit(30))).then(snap => {
    const P = snap.docs.map(d => d.data());
    const n = P.reduce((s, c) => s + photosOf(c).length, 0);
    if (!n) return;
    mp.append(el('h3', null, `みんなが撮った写真（${n}枚）`));
    P.forEach(c => mp.append(gallery(c, beanName)));
    const info = P.filter(c => c.flavor).slice(0, 3);
    if (info.length) { const ul = el('ul', 'minfo'); info.forEach(c => ul.append(el('li', null, `${c.by || '名無し'}さん：${c.flavor}`))); mp.append(ul); }
  }).catch(() => {});
  async function load() {
    list.replaceChildren(el('li', 'note', '読み込み中…'));
    try {
      const snap = await getDocs(query(collection(db, 'reviews'), where('bean', '==', bean), limit(100)));
      const R = snap.docs.map(d => d.data()).filter(r => r.at).sort((a, b) => b.at.seconds - a.at.seconds);
      list.replaceChildren(...(R.length ? R.map(r => reviewItem(r)) : [el('li', 'note', 'まだ口コミはありません。最初の口コミを書いてみませんか？')]));
      if (R.length) { const av = R.reduce((s, r) => s + r.stars, 0) / R.length; sum.textContent = `★${av.toFixed(1)}（${R.length}件の口コミ）`; } else sum.textContent = '';
    } catch (e) { list.replaceChildren(el('li', 'note', '口コミを読み込めませんでした。')); }
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const name = form.nm.value.trim().slice(0, 20), text = form.tx.value.trim(), st = +form.st.value;
    if (!st) return msg.textContent = '★の数を選んでください。';
    if (text.length < 5) return msg.textContent = '口コミは5文字以上で書いてください。';
    if (text.length > 500) return msg.textContent = '口コミは500文字以内で書いてください。';
    if (bad(text) || bad(name)) return msg.textContent = 'URLや一部の言葉は書き込めません。';
    if (wait()) return msg.textContent = '続けての投稿は30秒ほど待ってからお願いします。';
    const doc = { bean, beanName, name: name || '名無しさん', stars: st, text, at: serverTimestamp() };
    const p = ph.get(); if (p.length) doc.photos = p;
    const btn = $('button', form); btn.disabled = true; msg.textContent = '送信中…';
    try { await addDoc(collection(db, 'reviews'), doc); mark(); form.reset(); ph.reset(); msg.textContent = '投稿しました。ありがとうございます！'; load(); }
    catch (e) { msg.textContent = errMsg(e); }
    btn.disabled = false;
  });
  load();
}

/* ---- トップ：新着の口コミ ---- */
const latest = $('#latest');
if (latest) {
  getDocs(query(collection(db, 'reviews'), orderBy('at', 'desc'), limit(6))).then(snap => {
    const R = snap.docs.map(d => d.data());
    latest.replaceChildren(...(R.length ? R.map(r => reviewItem(r, true)) : [el('li', 'note', 'まだ口コミはありません。気になる豆のページから、最初の口コミを書いてみてください。')]));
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
const COVERS = {};
async function loadCovers(slugs) {
  const need = [...new Set(slugs)].filter(s => !(s in COVERS));
  for (let i = 0; i < need.length; i += 30) {
    const part = need.slice(i, i + 30); part.forEach(s => COVERS[s] = null);
    try { const snap = await getDocs(query(collection(db, 'covers'), where(documentId(), 'in', part))); snap.forEach(d => { const t = d.data().thumb; if (okPhoto(t)) COVERS[d.id] = t; }); } catch (e) {}
  }
}
const slugOf = a => ((a.getAttribute('href') || '').match(/beans\/([a-z]+-\d{3})\.html/) || [])[1];
async function decorateCards(root) {
  const cards = [...(root || document).querySelectorAll('a.card[href*="beans/"]')].filter(a => !a.querySelector('.th'));
  if (!cards.length) return;
  await loadCovers(cards.map(slugOf).filter(Boolean));
  cards.forEach(a => { const t = COVERS[slugOf(a)]; if (t && !a.querySelector('.th')) { const im = el('img', 'th'); im.src = t; im.alt = a.querySelector('strong') ? a.querySelector('strong').textContent + 'のパッケージ写真' : ''; im.loading = 'lazy'; a.prepend(im); } });
}
decorateCards();
const frBox = $('#fr'); if (frBox) new MutationObserver(() => decorateCards(frBox)).observe(frBox, { childList: true });
const art = $('article.bean');
if (art) { const m = location.pathname.match(/beans\/([a-z]+-\d{3})\.html/); if (m) getDoc(fdoc(db, 'covers', m[1])).then(d => { const t = d.exists() && d.data().thumb; if (okPhoto(t)) { const f = el('figure', 'cover'); const im = el('img'); im.src = t; im.alt = (($('h1', art) || {}).textContent || '') + 'のパッケージ写真'; f.append(im, el('figcaption', null, 'みんなが撮ったパッケージ写真')); $('h1', art).after(f); } }).catch(() => {}); }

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
function beanCard(c) {
  const a = el('div', 'card');
  if (photosOf(c).length) a.append(gallery(c, c.name));
  a.append(el('span', 'sh', c.shop), el('strong', null, c.name));
  if (c.match && /^[a-z]+-\d{3}$/.test(c.match)) { const l = el('a', 'mlink', '図鑑のページを見る →'); l.href = ROOT + 'beans/' + c.match + '.html'; a.append(l); }
  const tg = el('span', 'tg'); tg.append(el('span', null, GW[c.roast] || '焙煎度不明')); if (c.origin) tg.append(el('span', null, c.origin)); a.append(tg);
  const tv = [['酸味', c.A], ['苦味', c.B], ['コク', c.K]].filter(x => x[1] >= 1 && x[1] <= 5);
  if (tv.length) { const bs = el('div', 'bars'); tv.forEach(x => bs.append(barEl(x[0], x[1]))); a.append(bs); } else a.append(el('span', 'mt', '味の評価：不明'));
  if (c.flavor) a.append(el('p', 'mt', c.flavor));
  a.append(el('span', 'mt', [c.price, when(c.at) && when(c.at) + '登録', c.by && c.by + 'さん'].filter(Boolean).join('・')));
  return a;
}
const lb = $('#latestBeans');
if (lb) {
  getDocs(query(collection(db, 'beans'), orderBy('at', 'desc'), limit(40))).then(snap => {
    const L = snap.docs.map(d => d.data()).filter(c => !c.match).slice(0, 6);
    lb.replaceChildren(...(L.length ? L.map(beanCard) : [el('p', 'note', 'まだ登録はありません。最初の1つを登録してみませんか？')]));
    const cnt = $('#ugcCount'); if (cnt && L.length) cnt.textContent = '';
  }).catch(() => lb.replaceChildren(el('p', 'note', '読み込めませんでした。')));
}

/* ---- みんなが追加した豆 ---- */
const cb = $('#community');
if (cb) {
  const list = $('.cblist', cb), form = $('form', cb), msg = $('.msg', cb), ai_st = $('.aist', cb);
  const lv = n => { const v = Math.round(+n); return v >= 1 && v <= 5 ? v : 0; };
  const mbox = el('div', 'mbox'); mbox.hidden = true; ai_st.after(mbox);
  let matchSlug = '', coverIdx = -1;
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
      put('shop', r.shop, 40); put('name', r.name, 60); put('origin', r.origin, 60); put('flavor', r.flavor, 200); put('price', r.price, 30);
      form.roast.value = [1, 2, 3].includes(+r.roast) ? String(+r.roast) : '0';
      form.A.value = String(lv(r.A)); form.B.value = String(lv(r.B)); form.K.value = String(lv(r.K));
      coverIdx = Number.isInteger(+r.cover) && +r.cover >= 0 && +r.cover < data.length ? +r.cover : -1;
      const hit = L.find(c => c.s === r.match);
      setMatch(hit || null);
      ai_st.textContent = hit ? `読み取りました！図鑑の「${hit.b}／${hit.n}」と同じ豆のようです。写真はその豆のページに載ります。内容を確認して「登録する」を押してください。` : '読み取りました！内容を確認して、違うところは直してから「登録する」を押してください。';
    } catch (e) {
      ai_st.textContent = '自動の読み取りが使えませんでした。お手数ですが手で入力してください。（理由：' + String((e && e.message) || e).replace(/^FirebaseError:\s*/, '').slice(0, 220) + '）';
    }
  });
  const bar = (l, v) => { const d = el('div', 'bar'); const i = el('i'); const b = el('b'); b.style.width = (v * 20) + '%'; i.append(b); d.append(el('span', null, l), i, el('em', null, ['とても控えめ', '控えめ', 'ほどよい', 'しっかり', 'とても強い'][v - 1])); return d; };
  async function load() {
    list.replaceChildren(el('p', 'note', '読み込み中…'));
    try {
      const snap = await getDocs(query(collection(db, 'beans'), orderBy('at', 'desc'), limit(200)));
      const L = snap.docs.map(d => d.data()).filter(c => !c.match);
      if (!L.length) return list.replaceChildren(el('p', 'note', 'まだ登録はありません。図鑑にない豆を、最初に登録してみませんか？'));
      list.replaceChildren(...L.map(beanCard));
    } catch (e) { list.replaceChildren(el('p', 'note', '読み込めませんでした。')); }
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const v = k => form[k].value.trim();
    const d = { shop: v('shop').slice(0, 40), name: v('name').slice(0, 60), origin: v('origin').slice(0, 60), flavor: v('flavor').slice(0, 200), price: v('price').slice(0, 30), by: (v('by') || '名無し').slice(0, 20), at: serverTimestamp() };
    for (const k of ['roast', 'A', 'B', 'K']) { const n = +v(k); if (n) d[k] = n; }
    if (matchSlug) d.match = matchSlug;
    if (!d.shop || !d.name) return msg.textContent = 'お店と豆の名前を入れてください。';
    if ([d.shop, d.name, d.origin, d.flavor, d.price, d.by].some(bad)) return msg.textContent = 'URLや一部の言葉は書き込めません。';
    if (wait()) return msg.textContent = '続けての投稿は30秒ほど待ってからお願いします。';
    const p = ph.get(); if (p.length) d.photos = p;
    const btn = $('button', form); btn.disabled = true; msg.textContent = '送信中…';
    const coverSrc = matchSlug && coverIdx >= 0 ? (d.photos || [])[coverIdx] : null, coverFor = matchSlug;
    try { await addDoc(collection(db, 'beans'), d);
      if (coverSrc) { try { const t = await thumbOf(coverSrc); await setDoc(fdoc(db, 'covers', coverFor), { thumb: t, at: serverTimestamp() }); } catch (e) {} }
      mark(); form.reset(); ph.reset(); setMatch(null); coverIdx = -1; if (coverFor) { msg.replaceChildren(el('span', null, '登録しました。ありがとうございます！ '), Object.assign(el('a', null, 'その豆のページで見る →'), { href: ROOT + 'beans/' + coverFor + '.html' })); } else msg.textContent = '登録しました。ありがとうございます！'; load(); }
    catch (e) { msg.textContent = errMsg(e); }
    btn.disabled = false;
  });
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
