'use strict';
/* המאגר המשותף בתוך אתר התמלול. פועל רק בכתובת שמסתיימת ב־?shared ועם קישור אישי. בלי זה האתר עובד כרגיל, והשיחות הפרטיות של הדפדפן לא מעורבות כאן */
window.SH = new URLSearchParams(location.search).has('shared') && (() => {
  const { toConv, fromConv, ids, merge, call, sync, file, mem } = CORPUS, J = JSON.stringify, at = {}; // לכל דוגמה: x הקובץ שבדרייב, b השיחה כפי שנטענה ממנו
  const n = c => c.id.slice(2), conv = k => S.convs.find(c => c.id === 'ex' + k), drafts = {}, seen = JSON.parse(mem('corpusSeen') || '{}');
  let me = '', busy = false, again = false, timer = 0, ready = false, shown = '';
  const say = (t, bad) => { const e = $('#sync'); e.textContent = t; e.className = bad ? 'bad' : ''; };
  const when = t => new Date(t).toLocaleString('he-IL', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' });
  /* אותו ניקוי של קובץ גיבוי. האתר משלים שם תאריך או שעה חסרים, וכאן חסר נשאר חסר */
  function render(x) { const s = toConv(x), c = clean({ convs: [s] }).convs[0]; c.me = s.me; c.date = s.date; c.msgs.forEach((m, i) => { m.date = s.msgs[i].date; m.time = s.msgs[i].time; }); return c; }
  /* שורה חדשה שעוד לא נכתב בה כלום לא נשמרת */
  const solid = (c, b) => ({ ...c, msgs: c.msgs.filter(m => !blank(m) || b.msgs.some(o => o.id === m.id)) });
  const dirty = () => S.convs.filter(c => J(solid(c, at[n(c)].b)) !== J(at[n(c)].b));

  function gate(h, p, link) { const d = $('#gate') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'gate' })); d.hidden = !h; d.innerHTML = `<h1>${esc(h)}</h1><p>${esc(p)}</p>${link ? '<a href="./">לאתר התמלול הרגיל</a>' : ''}`; }
  const deny = () => gate('המאגר נפתח רק עם קישור אישי', 'פותחים את הקישור שקיבלת מבעל המאגר. אם פתחת אותו וזה מה שמופיע, צריך לבקש קישור חדש.', true);

  async function load() {
    document.documentElement.dataset.shared = ''; gate('טוען את הדוגמאות…', 'בכניסה ראשונה זה לוקח כמה שניות.'); $('.ttl').insertAdjacentHTML('afterend', '<span id="sync" role="status"></span>');
    const j = await sync().catch(e => ({ error: 'אין חיבור' })); if (j.status !== 200) { j.status === 401 ? deny() : gate('המאגר לא נטען', `כדאי לרענן את הדף. ${j.error || ''}`, true); return new Promise(() => {}); }
    me = j.me; for (const x of j.all) at[x.n] = { x, b: render(x) };
    if (!mem('corpusSeen')) { for (const x of j.all) seen[x.n] = news(x); mem('corpusSeen', J(seen)); }
    let fmt = {}; try { fmt = JSON.parse(mem('corpusFmt') || '{}'); } catch { /* עיצוב ברירת מחדל */ }
    Object.assign(A, { say: post, unsay: b => remove(b.dataset.i), shot: b => zoom(b) });
    const cur = new URLSearchParams(location.search).get('shared'); gate(''); say('נשמר'); document.title = `מאגר ההקלטות (${me})`; ready = true; setInterval(poll, 30000); document.addEventListener('visibilitychange', poll);
    return { convs: j.all.map(x => structuredClone(at[x.n].b)), cur: 'ex' + (at[cur] ? cur : j.all[0].n), fmt: clean({ convs: [{}], fmt }).fmt };
  }

  /* ---------- שמירה ---------- */
  async function push() {
    clearTimeout(timer); timer = 0; mem('corpusFmt', J(S.fmt)); if (busy) { again = true; return; } busy = true;
    try {
      for (const c of dirty()) {
        const k = n(c), o = at[k], sent = structuredClone(solid(c, o.b)); say('שומר…');
        const d = fromConv(o.x, o.b, sent), j = await call('save', { n: k, d: { ...d, rev: o.x.rev } }).catch(() => ({ error: 'אין חיבור, מנסה שוב' }));
        if (j.status === 409 && j.d) { take({ ...j.d, dir: o.x.dir }); again = true; continue; }
        if (j.status !== 200) throw Error(j.status === 401 ? 'הקישור כבר לא תקף' : j.error || '');
        at[k] = { x: { ...d, rev: j.rev, log: j.log, sig: j.sig, comments: o.x.comments }, b: sent }; if (conv(k) === cur()) notes();
      }
      say(dirty().length ? 'שומר…' : 'נשמר'); if (dirty().length) again = true;
    } catch (e) { say('לא נשמר! ' + e.message, true); timer = setTimeout(push, 4000); } finally { busy = false; if (again && !timer) { again = false; timer = setTimeout(push, 300); } }
  }
  addEventListener('beforeunload', e => { if (ready && (busy || dirty().length)) e.preventDefault(); });

  /* ---------- עדכון מהשרת, בלי לאבד את מה שנערך כאן ---------- */
  function take(x) {
    const k = x.n, o = at[k], t = render(x), c = conv(k), clash = [], g = merge(o.b, c, t, clash), i = S.convs.indexOf(c), here = c === cur(); at[k] = { x, b: t };
    if (J(g) !== J(c)) {
      const y = structuredClone(g); S.convs[i] = y; for (const s of [...H.u, ...H.r, H.now]) { const z = s?.convs.findIndex(q => q.id === y.id); if (z >= 0) s.convs[z] = structuredClone(y); } // ביטול לא מחזיר לאחור עריכה של מישהו אחר
      if (here) still(() => { if (!msg(sel)) sel = null; draw(); });
    } else if (here) still(notes);
    if (clash.length) { const F = { title: 'כותרת', context: 'הקשר', people: 'משתתפים', msgs: 'הודעה', text: 'תוכן', note: 'הערה', desc: 'תיאור', name: 'שם', info: 'פרטים', time: 'שעה', from: 'דובר', date: 'תאריך' }; const w = p => p.map((s, q) => p[q - 1] === 'msgs' ? t.msgs.findIndex(m => m.id === s) + 1 : p[q - 1] === 'people' ? t.people.find(m => m.id === s)?.name : F[s] || s).join(' ');
      comment(k, 'שני עורכים שינו את אותו מקום. נשארה הגרסה שנשמרה ראשונה, וזה הנוסח השני:\n' + clash.map(([p, v]) => `${w(p)}: ${typeof v === 'string' ? v : J(v)}`).join('\n')); }
  }
  async function poll() {
    if (!ready || busy || document.hidden) return; const j = await sync(Object.fromEntries(Object.values(at).map(o => [o.x.n, o.x.sig]))).catch(() => 0);
    if (j.status === 401) { ready = false; return deny(); } if (j.status !== 200 || busy) return;
    for (const x of j.all) if (at[x.n] && x.rev >= at[x.n].x.rev) take(x); if (j.all.length) { drawBar(); if (dirty().length && !timer) timer = setTimeout(push, 0); }
  }
  /* ציור מחדש בלי להזיז את הסמן ואת הגלילה */
  function still(f) {
    const a = document.activeElement, row = rowOf(a), pick = a.id ? '#' + a.id : a.dataset?.f && (row ? `#grid tr[data-id="${row}"] ` : '#details ') + ['s', 'f', 'p', 'i'].filter(k => a.dataset[k] != null).map(k => `[data-${k}="${a.dataset[k]}"]`).join(''), box = ['.paper', '#panel'].map(s => [$(s), $(s).scrollTop]); let r = null; try { r = [a.selectionStart, a.selectionEnd]; } catch { /* שדה בלי סמן */ }
    f(); const e = pick && $(pick); if (e && e !== document.activeElement) { e.focus({ preventScroll: true }); try { if (r?.[0] != null) e.setSelectionRange(...r); } catch { /* שדה בלי סמן */ } } for (const [b, y] of box) b.scrollTop = y;
  }

  /* ---------- תגובות, היסטוריה, צילום מקורי והקלטות ---------- */
  const news = x => [...(x.log || []), ...(x.comments || [])].filter(e => e.by !== me).map(e => e.at).sort().at(-1) || '', fresh = x => news(x) > (seen[x.n] || '');
  async function act(k, op, args) {
    const j = await call(op, { n: k, ...args }).catch(() => ({ error: 'אין חיבור' })); if (j.status !== 200) { toast('התגובה לא נשמרה. ' + (j.error || '')); return false; }
    Object.assign(at[k].x, { comments: j.comments, sig: j.sig }); if (k === n(cur())) still(notes); return true;
  }
  const comment = (k, text) => act(k, 'comment', { text });
  async function post(b) { const k = n(cur()), t = drafts[k]?.trim(); if (!t) return $('#say').focus(); b.disabled = true; if (await comment(k, t)) { delete drafts[k]; if (k === n(cur())) notes(); } else b.disabled = false; }
  const remove = id => act(n(cur()), 'uncomment', { id });
  document.addEventListener('input', e => { if (e.target.id === 'say') drafts[n(cur())] = e.target.value; });
  function notes() {
    const x = at[n(cur())].x, c = x.comments || [], l = x.log || [];
    if (!$('#notes')) $('#details').insertAdjacentHTML('beforeend', '<div id="notes"></div>');
    $('#notes').innerHTML = `<h2>תגובות${c.length ? ` (${c.length})` : ''}</h2><div class="card">${c.map(q => `<div class="say"><small><b>${esc(q.by)}</b> ${when(q.at)}${q.by === me ? `<button class="link" data-act="unsay" data-i="${esc(q.id)}">מחיקה</button>` : ''}</small><p dir="auto">${esc(q.text)}</p></div>`).join('')}<div class="say"><textarea id="say" rows="2" dir="auto" aria-label="תגובה חדשה" placeholder="תגובה שכל העורכים יראו">${esc(drafts[x.n])}</textarea><button data-act="say">שליחה</button></div></div>
      ${l.length ? `<p class="hint">עריכה אחרונה: ${esc(l.at(-1).by)}, ${when(l.at(-1).at)}</p>` : ''}`;
    if (fresh(x) && document.hasFocus()) { seen[x.n] = news(x); mem('corpusSeen', J(seen)); }
  }
  /* אחרי כל ציור של הפרטים, של הרשימה ושל הטבלה */
  function panel() {
    const x = at[n(cur())].x;
    $('#details').insertAdjacentHTML('afterbegin', x.images.length ? `<h2>הצילום המקורי</h2><div class="card shots">${x.images.map((i, k) => `<button data-act="shot" aria-label="הגדלת הצילום"><img data-file="${esc(i.file)}" alt="צילום מסך ${k + 1}"></button>`).join('')}</div>` : ''); notes(); media();
  }
  function list() { for (const b of document.querySelectorAll('#convs [data-c]')) b.classList.toggle('new', fresh(at[b.dataset.c.slice(2)].x)); if (shown !== S.cur) { shown = S.cur; $('#convs [aria-current=true]').scrollIntoView({ block: 'nearest' }); } }
  function grid() {
    const { x } = at[n(cur())], id = ids(x);
    x.msgs.forEach((m, i) => { const f = m.type === 'voice' && x.recs[m.rec]?.file, t = f && $(`#grid tr[data-id="${id[i]}"] .ln`); if (t && !t.parentElement.querySelector('audio')) t.insertAdjacentHTML('beforebegin', `<audio controls preload="metadata" data-file="${esc(f)}" aria-label="ההקלטה המקורית"></audio>`); }); media();
  }
  function media() {
    const k = n(cur());
    setTimeout(() => { if (n(cur()) !== k) return; for (const e of document.querySelectorAll('[data-file]:not([src]):not([data-wait])')) { e.dataset.wait = ''; file(k, e.dataset.file).then(u => e.src = u, () => { delete e.dataset.wait; e.title = 'הקובץ לא נטען. מעבר לשיחה אחרת וחזרה ינסה שוב.'; }); } }, 250); // מעבר מהיר בין שיחות לא מוריד הכול
  }
  function zoom(b) { const s = b.querySelector('img').src; if (!s) return; let d = $('#zoom'); if (!d) { d = document.body.appendChild(Object.assign(document.createElement('dialog'), { id: 'zoom' })); d.setAttribute('aria-label', 'הצילום המקורי'); d.onclick = () => d.close(); } d.innerHTML = '<img alt="הצילום המקורי">'; d.firstChild.src = s; d.showModal(); }
  return { load, push, panel, list, grid, at, poll };
})();
/* מי שכבר נכנס פעם עם קישור אישי מגיע למאגר גם מהכתובת הרגילה */
document.querySelector('#convs').insertAdjacentHTML('beforebegin', SH ? '<a class="link goto" href="./">לשיחות הפרטיות שלי באתר הרגיל</a>' : CORPUS.mem('corpusLink') ? '<a class="link goto" href="?shared">פתיחת מאגר ההקלטות המשותף</a>' : '');
