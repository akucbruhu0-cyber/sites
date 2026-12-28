'use strict';
/* מאגר ההקלטות: המרה בין דוגמה (הקובץ שבדרייב) לשיחה של אתר התמלול ובחזרה, מיזוג עריכות, והחיבור לסקריפט. אין כאן נתונים */
const CORPUS = (() => {
  const J = JSON.stringify, by = (l, id) => l.find(x => x.id === id);
  const COLORS = ['#a0652a', '#1f7aad', '#c2347a', '#5b56c9', '#1d8161', '#b8492b', '#7a6a00', '#8a3fa8'], VIEW = { sub: '', ava: '', wall: '', ui: 'he', dark: false, stat: true }, NONE = 'תוכן לא נמסר';
  const ISO = /^\d{4}-\d\d-\d\d$/;
  function readDate(t) { const m = /^(\d{1,2})[./-](\d{1,2})[./-](20\d\d)$/.exec(t = t.trim()), v = m && `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return v && !isNaN(Date.parse(v)) && new Date(v).getUTCDate() === +m[1] ? v : t; }

  /* ---------- הסתרה: מספרים תמיד, שמות רק בגרסה האנונימית ---------- */
  /* שמות שהם גם מילים רגילות ("הטלפון שלו"). אותם לא מחליפים לבד, רק דרך הרשימה שבדוגמה. ponytail: רשימה ידנית, להוסיף כשנתקלים בשם נוסף */
  const WORDS = new Set('שלו גיל אור חן גל טל שיר בר עדי רון שי שקד נועם רז ים אורי מור הדר נוי עומר אביב לי'.split(' '));
  const wordRe = a => new RegExp(`(?<![א-תA-Za-z])([ולבכמשה]{0,3})${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![א-תA-Za-z])`, 'g');
  function hide(x, t, anon) {
    const pairs = !anon ? [] : [...x.speakers.filter(s => s.name.trim() && !WORDS.has(s.name.trim())).map(s => [s.name.trim(), `[${s.label}]`]), ...x.mask.filter(m => m.from.trim()).map(m => [m.from.trim(), m.to])].sort((a, b) => b[0].length - a[0].length);
    let o = String(t ?? '');
    for (const [a, b] of pairs) o = o.replace(wordRe(a), (_, p) => p + b);
    return o.replace(/(?:\+972|\b0)[\d\s-]{8,12}\d|\d{7,}/g, '[מספר]');
  }

  /* ---------- דוגמה ← שיחה ---------- */
  /* מזהה קבוע לכל הודעה. להודעה שעוד אין לה הוא נקבע לפי המקום, ונשמר בעריכה הראשונה */
  function ids(x) { const used = new Set(x.msgs.map(m => m.id).filter(Boolean)); return x.msgs.map((m, i) => { let id = m.id; if (!id) { id = `m${x.n}x${i}`; while (used.has(id)) id += 'b'; used.add(id); } return id; }); }
  function toConv(x, anon) {
    const h = t => hide(x, t, anon), id = ids(x), day = ISO.test(x.date);
    return { id: 'ex' + x.n, title: h(`דוגמה ${x.n}: ${x.title}`), group: x.kind === 'קבוצה', date: day ? '' : x.date, context: h([x.relation && `יחסים: ${x.relation}.`, x.context].filter(Boolean).join(' ')), ...VIEW, ...x.view, me: x.me ?? x.speakers[0].id,
      people: x.speakers.map((s, i) => ({ id: s.id, name: s.label, color: s.color || COLORS[i % 8], ava: s.ava || '', info: h([!anon && s.name, s.age && `גיל ${s.age}`, s.info].filter(Boolean).join(', ')) })),
      msgs: x.msgs.map((m, i) => {
        const r = m.type === 'voice' && x.recs[m.rec], t = !r ? m.text : !r.file ? r.text || NONE : !r.attach ? `סיכום: ${r.summary}` : `תמלול: ${r.text}` + (parseInt(r.dur) ? `\nסיכום: ${r.summary}` : ''); // מדקה ומעלה גם סיכום
        return { id: id[i], type: m.type, time: m.time && m.time.padStart(5, '0'), date: m.date ?? (day ? x.date : ''), from: m.from, text: h(t), desc: h(m.desc), dur: r ? r.dur : m.dur || '', media: m.media || '', reply: m.reply == null ? '' : id[m.reply] || '', note: h(m.note), fwd: !!m.fwd, edited: !!m.edited, tick: m.tick || 'read', rx: m.rx || [] };
      }) };
  }

  /* ---------- שיחה ← דוגמה: b היא השיחה כפי שנטענה, c אחרי העריכה. רק מה ששונה נכתב, וכל שאר הדוגמה נשאר כמו שהיה ---------- */
  function fromConv(x, b, c) {
    const old = ids(x); x = structuredClone(x); const ch = k => J(c[k]) !== J(b[k]);
    if (ch('title')) x.title = c.title.replace(/^\s*דוגמה \d+\s*:?\s*/, '');
    if (ch('group')) x.kind = c.group ? 'קבוצה' : 'שיחה פרטית';
    if (ch('date')) x.date = readDate(c.date);
    if (ch('me')) x.me = c.me;
    if (ch('context')) { const p = `יחסים: ${x.relation}.`, m = x.relation && c.context.startsWith(p) ? [0, x.relation, c.context.slice(p.length)] : /^\s*יחסים: ?([^.\n]*)\.?([\s\S]*)$/.exec(c.context) || [0, '', c.context]; x.relation = m[1].trim(); x.context = m[2].trim(); }
    for (const k in VIEW) if (ch(k)) (x.view ||= {})[k] = c[k];
    x.speakers = c.people.map(p => {
      const s = by(x.speakers, p.id) || { id: p.id, label: '', name: '', age: '', info: '' }, q = by(b.people, p.id) || {};
      if (p.name !== q.name) s.label = p.name; if (p.color !== q.color) s.color = p.color; if (p.ava !== (q.ava || '')) s.ava = p.ava;
      if (p.info !== (q.info || '')) { // "שם, גיל 20, פרט נוסף"
        const l = p.info.split(',').map(t => t.trim()).filter(Boolean), a = l.findIndex(t => /^(?:בן|בת|גיל) \d/.test(t)), named = a > 0 || a < 0 && s.name && l[0] === s.name;
        s.age = a < 0 ? '' : l[a].replace(/^\S+ /, ''); s.name = named ? l.slice(0, Math.max(a, 1)).join(', ') : ''; s.info = l.slice(a < 0 ? +!!named : a + 1).join(', ');
      }
      return s;
    });
    const min = v => v.msgs.map(m => m.date).filter(Boolean).sort()[0] || '', d0 = min(b), d1 = min(c), moved = ISO.test(x.date) && !ch('date') && d1 && d0 !== d1 && x.date === d0; if (moved) x.date = d1; // התאריך של הדוגמה הולך עם היום הראשון
    x.msgs = c.msgs.map(m => {
      const i = old.indexOf(m.id), o = i < 0 ? { time: '', from: '', type: 'text', text: '' } : x.msgs[i], q = { ...by(b.msgs, m.id) }, dif = k => J(m[k]) !== J(q[k]); o.id = m.id;
      for (const k of ['time', 'from', 'date']) if (dif(k) || k === 'date' && moved) o[k] = m[k];
      for (const [k, z] of [['desc', ''], ['note', ''], ['media', ''], ['fwd', false], ['edited', false], ['tick', 'read']]) if (J(m[k]) !== J(q[k] ?? z)) o[k] = m[k];
      if (dif('rx') && (m.rx.length || o.rx)) o.rx = m.rx;
      let r = o.type === 'voice' && x.recs[o.rec];
      if (dif('type')) { if (m.type !== 'voice' && r) { delete o.rec; o.text = m.text; o.dur = m.dur; } o.type = m.type; }
      if (m.type === 'voice') {
        if (!r) { r = { file: '', orig: '', dur: '', from: '', time: '', attach: false, text: '', summary: '' }; o.rec = x.recs.push(r) - 1; delete o.text; delete o.dur; q.text = q.dur = q.from = q.time = undefined; }
        for (const k of ['dur', 'from', 'time']) if (dif(k)) r[k] = m[k];
        if (dif('text')) {
          if (!r.file) r.text = m.text === NONE ? '' : m.text;
          else if (!r.attach) r.summary = m.text.replace(/^\s*סיכום: ?/, '');
          else { const t = /^\s*(?:תמלול: ?)?([\s\S]*?)(?:\n\s*סיכום: ?([\s\S]*))?$/.exec(m.text); r.text = t[1]; if (t[2] != null) r.summary = t[2]; else if (/\nסיכום: /.test(q.text || '')) r.summary = ''; }
        }
      } else { if (dif('text')) o.text = m.text; if (dif('dur') && (m.dur || o.dur)) o.dur = m.dur; }
      const to = c.msgs.findIndex(t => t.id === m.reply); if (m.reply || o.reply != null) o.reply = to < 0 ? null : to;
      return o;
    });
    return x;
  }

  /* ---------- מיזוג של b (הבסיס), m (שלי) ו־t (מהשרת). רשימות מתמזגות לפי מזהה. במקום ששניהם שינו נשאר t, והנוסח שלי נרשם ב־clash ---------- */
  function merge(b, m, t, clash, path = []) {
    if (J(m) === J(b) || J(m) === J(t)) return t; if (J(t) === J(b)) return m;
    const obj = v => v && typeof v === 'object' && !Array.isArray(v), list = v => Array.isArray(v) && v.every(x => x?.id);
    if ([b, m, t].every(obj)) { const o = {}; for (const k of new Set([...Object.keys(t), ...Object.keys(m)])) { const v = merge(b[k], m[k], t[k], clash, [...path, k]); if (v !== undefined) o[k] = v; } return o; }
    if (path.length && [b, m, t].every(list)) {
      const common = l => J(l.map(x => x.id).filter(id => [b, m, t].every(v => by(v, id)))), [P, Q] = common(t) === common(b) ? [m, t] : [t, m], out = [];
      const one = x => { const B = by(b, x.id), M = by(m, x.id), T = by(t, x.id); return M && T ? merge(B, M, T, clash, [...path, x.id]) : B && J(B) === J(x) ? null : x; }; // שורה שצד אחד מחק נמחקת, אלא אם השני ערך אותה
      for (const x of P) { const v = one(x); if (v) out.push(v); }
      Q.forEach((x, i) => { if (by(P, x.id)) return; const v = one(x); if (!v) return; let j = i, at = -1; while (--j >= 0 && at < 0) at = out.findIndex(y => y.id === Q[j].id); out.splice(at + 1, 0, v); });
      return out;
    }
    clash.push([path, m]); return t;
  }

  /* ---------- הקישור האישי והסקריפט שבדרייב ---------- */
  const mem = (k, v) => { try { return v === undefined ? localStorage[k] : localStorage[k] = v; } catch { return ''; } };
  const k = /^#k=([\w-]+~\w+)$/.exec(globalThis.location?.hash || ''); if (k) { mem('corpusLink', k[1]); history.replaceState(0, '', location.pathname + '?shared'); } // הקוד לא נשאר בשורת הכתובת
  globalThis.addEventListener?.('hashchange', () => /^#k=/.test(location.hash) && location.reload()); // קישור שהודבק בלשונית שכבר פתוחה
  async function call(op, args) {
    const [id, code] = (mem('corpusLink') || '').split('~'); if (!code) return { status: 401 };
    const r = await fetch(`https://script.google.com/macros/s/${id}/exec`, { method: 'POST', credentials: 'omit', body: J({ code, op, ...args }) }); return r.json();
  }
  async function sync(known = {}) { // בכניסה ארבע בקשות במקביל, אחר כך אחת
    if (Object.keys(known).length) return call('sync', { known });
    const p = await Promise.all([0, 1, 2, 3].map(part => call('sync', { part }))), bad = p.find(j => j.status !== 200); return bad || { ...p[0], all: p.flatMap(j => j.all).sort((a, b) => a.n - b.n) };
  }
  const files = new Map();
  function file(n, name) { // כל קובץ יורד פעם אחת ונשאר בזיכרון של הדף בלבד
    const key = n + '/' + name; if (!files.has(key)) { const p = call('file', { n, name }).then(j => { if (j.status !== 200) throw Error(j.error); return URL.createObjectURL(new Blob([Uint8Array.from(atob(j.b64), c => c.charCodeAt(0))], { type: j.type })); }); p.catch(() => files.delete(key)); files.set(key, p); }
    return files.get(key);
  }
  return { ISO, readDate, hide, ids, toConv, fromConv, merge, mem, call, sync, file };
})();
if (typeof module === 'object') module.exports = CORPUS;
