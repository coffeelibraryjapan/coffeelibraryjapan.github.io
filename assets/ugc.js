/* みんなの口コミ・豆の投稿（Firebase Firestore） */
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getFirestore, collection, addDoc, getDocs, query, where, orderBy, limit, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const cfg = (window.FB || {});
if (!cfg.projectId) throw new Error('Firebaseの設定がありません');
const db = getFirestore(initializeApp(cfg));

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
    let w = img.naturalWidth, h = img.naturalHeight, m = 800;
    if (w > m || h > m) { const r = Math.min(m / w, m / h); w = Math.round(w * r); h = Math.round(h * r); }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    for (const q of [0.75, 0.6, 0.45, 0.3]) { const d = c.toDataURL('image/jpeg', q); if (d.length < 200000) return d; }
    return null;
  } finally { URL.revokeObjectURL(url); }
}

function photoField(form) {
  const inp = $('input[type=file]', form), pv = $('.pv', form);
  let data = null;
  inp.addEventListener('change', async () => {
    data = null; pv.replaceChildren();
    const f = inp.files && inp.files[0]; if (!f) return;
    pv.textContent = '写真を準備しています…';
    try { data = await shrink(f); } catch (e) { data = null; }
    pv.replaceChildren();
    if (data) { const i = el('img'); i.src = data; i.alt = '投稿する写真'; pv.append(i); } else pv.textContent = 'この写真は使えませんでした。別の写真を選んでください。';
  });
  return { get: () => data, reset: () => { data = null; inp.value = ''; pv.replaceChildren(); } };
}

function reviewItem(r, withBean) {
  const li = el('li', 'rvi');
  const top = el('div', 'rvh');
  top.append(el('span', 'st', stars(r.stars)), el('strong', null, r.name || '名無しさん'), el('span', 'dt', when(r.at)));
  li.append(top);
  if (withBean && r.beanName) { const a = el('a', 'rvb', r.beanName); a.href = `beans/${r.bean}.html`; li.append(a); }
  li.append(el('p', null, r.text));
  if (okPhoto(r.photo)) { const i = el('img', 'rvp'); i.src = r.photo; i.alt = (r.beanName || '') + 'の写真'; i.loading = 'lazy'; li.append(i); }
  return li;
}

/* ---- 豆のページ ---- */
const box = $('#reviews');
if (box) {
  const bean = box.dataset.bean, beanName = box.dataset.name;
  const list = $('.rvlist', box), sum = $('.rvsum', box), form = $('form', box), msg = $('.msg', box);
  const ph = photoField(form);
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
    const p = ph.get(); if (p) doc.photo = p;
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

/* ---- みんなが追加した豆 ---- */
const cb = $('#community');
if (cb) {
  const list = $('.cblist', cb), form = $('form', cb), msg = $('.msg', cb);
  const ph = photoField(form);
  const bar = (l, v) => { const d = el('div', 'bar'); const i = el('i'); const b = el('b'); b.style.width = (v * 20) + '%'; i.append(b); d.append(el('span', null, l), i, el('em', null, ['とても控えめ', '控えめ', 'ほどよい', 'しっかり', 'とても強い'][v - 1])); return d; };
  async function load() {
    list.replaceChildren(el('p', 'note', '読み込み中…'));
    try {
      const snap = await getDocs(query(collection(db, 'beans'), orderBy('at', 'desc'), limit(200)));
      const L = snap.docs.map(d => d.data());
      if (!L.length) return list.replaceChildren(el('p', 'note', 'まだ投稿はありません。図鑑にない豆を、最初に追加してみませんか？'));
      list.replaceChildren(...L.map(c => {
        const a = el('div', 'card');
        if (okPhoto(c.photo)) { const i = el('img', 'cbp'); i.src = c.photo; i.alt = c.name + 'の写真'; i.loading = 'lazy'; a.append(i); }
        a.append(el('span', 'sh', c.shop), el('strong', null, c.name));
        const tg = el('span', 'tg'); tg.append(el('span', null, GW[c.roast] || '焙煎度不明')); if (c.origin) tg.append(el('span', null, c.origin)); a.append(tg);
        const bs = el('div', 'bars'); bs.append(bar('酸味', c.A), bar('苦味', c.B), bar('コク', c.K)); a.append(bs);
        if (c.flavor) a.append(el('p', 'mt', c.flavor));
        a.append(el('span', 'mt', [c.price, when(c.at) && when(c.at) + '投稿', c.by && c.by + 'さん'].filter(Boolean).join('・')));
        return a;
      }));
    } catch (e) { list.replaceChildren(el('p', 'note', '読み込めませんでした。')); }
  }
  form.addEventListener('submit', async ev => {
    ev.preventDefault();
    const v = k => form[k].value.trim();
    const d = { shop: v('shop').slice(0, 40), name: v('name').slice(0, 60), roast: +v('roast'), origin: v('origin').slice(0, 60), flavor: v('flavor').slice(0, 200), price: v('price').slice(0, 30), A: +v('A'), B: +v('B'), K: +v('K'), by: (v('by') || '名無し').slice(0, 20), at: serverTimestamp() };
    if (!d.shop || !d.name) return msg.textContent = 'お店と豆の名前を入れてください。';
    if ([d.shop, d.name, d.origin, d.flavor, d.price, d.by].some(bad)) return msg.textContent = 'URLや一部の言葉は書き込めません。';
    if (wait()) return msg.textContent = '続けての投稿は30秒ほど待ってからお願いします。';
    const p = ph.get(); if (p) d.photo = p;
    const btn = $('button', form); btn.disabled = true; msg.textContent = '送信中…';
    try { await addDoc(collection(db, 'beans'), d); mark(); form.reset(); ph.reset(); msg.textContent = '追加しました。ありがとうございます！'; load(); }
    catch (e) { msg.textContent = errMsg(e); }
    btn.disabled = false;
  });
  load();
}
