'use strict';
/* ---------- מוסכמות התמלול (כאן משנים את הסימון) ---------- */
const TYPES = { text: 'טקסט', image: 'תמונה', gif: 'גיף', sticker: 'מדבקה', voice: 'הודעה קולית', video: 'סרטון', file: 'קובץ', deleted: 'הודעה שנמחקה', system: 'הודעת מערכת' };
const MEDIA = ['image', 'gif', 'sticker', 'video'];
const COLS = [['n', "מס'", 6], ['time', 'שעה', 8], ['who', 'דובר', 13], ['content', 'תוכן ההודעה', 46], ['type', 'סוג', 13], ['reply', 'בתגובה ל־', 11], ['react', "תגובות אימוג'י", 18], ['note', 'הערות', 24]];
const META = [['kind', 'מסגרת'], ['date', 'תאריך'], ['people', 'משתתפים'], ['context', 'הקשר ורקע']];

function content(m) {
  const t = m.text || '', label = TYPES[m.type];
  if (m.type === 'text' || m.type === 'system') return t;
  if (m.type === 'deleted') return `[${label}]`;
  if (m.type === 'file') return `[${label}${m.desc ? ': ' + m.desc : ''}] ${t}`.trim();
  const dur = (m.type === 'voice' || m.type === 'video') && m.dur ? ', ' + m.dur : '';
  const desc = m.type !== 'voice' && m.desc ? ': ' + m.desc : '';
  return `[${label}${dur}${desc}] ${t}`.trim();
}
/* שורה שעוד לא נכתב בה כלום לא נספרת ולא מיוצאת */
const blank = m => m.type === 'text' && !m.text.trim();
function numbers(c) { let i = 0; const o = {}; for (const m of c.msgs) if (m.type !== 'system' && !blank(m)) o[m.id] = String(++i).padStart(2, '0'); return o; }
function rows(c) {
  const nums = numbers(c);
  /* שורת תאריך נכנסת רק כשהשיחה נמשכת יותר מיום. ביום אחד התאריך כתוב בפרטים שמעל הטבלה */
  let day = '';
  return c.msgs.filter(m => !blank(m)).flatMap(m => { const d = m.date && m.date !== day && `[${passed(day, m.date)}: ${dmy(m.date)}]`; day = m.date || day; return d ? [{ sys: d }, m] : [m]; }).map(m => m.sys ? m : m.type === 'system' ? { m, sys: `[${m.text || ''}]` } : {
    m, n: nums[m.id], time: m.time, who: nameOf(c, m.from) + ':', content: content(m), type: TYPES[m.type],
    reply: nums[m.reply] || '', react: m.rx.map(r => `${r.e} ${nameOf(c, r.by)}`).join(', '),
    note: [m.fwd && 'הועברה', m.edited && 'נערכה', m.note].filter(Boolean).join('; ')
  });
}
const dmy = d => { const [y, m, x] = d.split('-').map(Number); return `${x}.${m}.${y}`; };
/* מה קרה בין שתי הודעות: תחילת השיחה, מעבר יום או כמה ימים */
const passed = (a, b) => { const n = a && Math.round((Date.parse(b) - Date.parse(a)) / 864e5); return !a ? 'תאריך' : n < 0 ? 'תאריך מוקדם יותר' : n === 1 ? 'עבר יום' : n === 2 ? 'עברו יומיים' : `עברו ${n} ימים`; };
function dayRange(c) { const d = c.msgs.filter(m => m.date && !blank(m)).map(m => m.date).sort(); return !d.length ? '' : d[0] === d.at(-1) ? dmy(d[0]) : `${d[0].slice(0, 4) === d.at(-1).slice(0, 4) ? dmy(d[0]).slice(0, -5) : dmy(d[0])}–${dmy(d.at(-1))}`; }
function meta(c) {
  const v = { kind: c.group ? 'קבוצה' : 'שיחה פרטית', date: c.date || dayRange(c), context: c.context, people: c.people.map(p => p.info ? `${p.name} (${p.info})` : p.name).join('; ') };
  return META.map(([k, l]) => [l, v[k]]).filter(x => x[1]);
}
/* ---------- מצב ---------- */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const today = () => new Date().toLocaleDateString('sv-SE'); // YYYY-MM-DD לפי השעון המקומי
const now = () => new Date().toTimeString().slice(0, 5);
const COLORS = ['#a0652a', '#1f7aad', '#c2347a', '#5b56c9', '#1d8161', '#b8492b', '#7a6a00', '#8a3fa8'];
const DEF = { font: 'David', size: 12, look: 'grid', head: '#38761d', meta: true, thumbs: false, table: true, phone: true, hide: [] };
const FONTS = ['David', 'Noto Sans Hebrew', 'Arial', 'Times New Roman', 'Frank Ruehl CLM', 'Calibri'];
let S, sel = null, filePick = null, speaker = null, replyTo = null;
const cur = () => S.convs.find(c => c.id === S.cur) || S.convs[0];
const person = (c, id) => c.people.find(p => p.id === id);
const nameOf = (c, id) => person(c, id)?.name || 'ללא שם';
const msg = id => cur().msgs.find(m => m.id === id);
const mkMsg = o => ({ id: uid(), type: 'text', date: '', time: now(), from: '', text: '', desc: '', dur: '', media: '', reply: '', rx: [], note: '', fwd: false, edited: false, tick: 'read', ...o });
const mkPerson = (name, i) => ({ id: uid(), name, color: COLORS[i % COLORS.length], ava: '', info: '' });
function mkConv(title) {
  const people = [mkPerson('אני', 0), mkPerson('דובר ב', 1)];
  return { id: uid(), title, group: false, date: '', context: '', sub: '', ava: '', wall: '', ui: 'he', dark: false, stat: true, me: people[0].id, people, msgs: [] };
}
function example() {
  const c = mkConv('שיחה לדוגמה');
  const [a, b, r, s] = c.people = ['שלו', 'דני', 'רונן', 'שי'].map(mkPerson);
  Object.assign(c, { group: true, me: a.id });
  const pic = (e, bg, w = 320, h = 240) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="${bg}"/><text x="50%" y="55%" font-size="120" text-anchor="middle" dominant-baseline="middle">${e}</text></svg>`);
  const M = (time, p, text, o) => { const m = mkMsg({ date: '2026-06-23', time, from: p.id, text, ...o }); c.msgs.push(m); return m; };
  const m1 = M('21:00', a, 'בוקר טוב מה שלומך');
  M('21:00', b, 'מצוין מה איתך?'); M('21:10', b, 'הכל טוב?'); M('21:10', a, 'כן כן מצוין');
  M('22:04', b, 'אז למה שאלת מה שלומי?', { reply: m1.id });
  const m6 = M('22:04', a, 'סתם התעניינתי', { rx: [{ e: '😂', by: b.id }] });
  M('22:05', r, '', { type: 'sticker', desc: 'אדם מושך בכתפיים', reply: m6.id, media: pic('🤷', 'none', 200, 200) });
  const m8 = M('22:06', s, 'זה מה שחסר לכם', { type: 'image', desc: 'כוס קפה', media: pic('☕️', '#c9a27e'), rx: [{ e: '😮', by: r.id }, { e: '❤️', by: a.id }] });
  M('22:06', b, '', { type: 'gif', desc: 'מחיאות כפיים', reply: m8.id, media: pic('👏', '#f2d06b') });
  M('22:07', a, '', { type: 'voice', dur: '0:19' });
  return c;
}
/* קובץ גיבוי הוא קלט חיצוני: בונים אותו מחדש שדה אחר שדה */
function clean(d) {
  const str = v => typeof v === 'string' ? v : '', img = v => /^data:image\/[\w.+-]+[;,][^'"()\\\s]*$/.test(str(v)) ? v : '';
  const col = (v, f) => /^#[0-9a-f]{6}$/i.test(str(v)) ? v : f, id = v => str(v).replace(/\W/g, ''), tm = v => /^\d\d:\d\d$/.test(str(v)) ? v : '00:00';
  if (!Array.isArray(d?.convs) || !d.convs.length) throw Error('bad file');
  const convs = d.convs.map(c => {
    const people = (Array.isArray(c.people) ? c.people : []).map((p, i) => ({ id: id(p.id) || uid(), name: str(p.name), info: str(p.info), ava: img(p.ava), color: col(p.color, COLORS[i % 8]) }));
    if (!people.length) people.push(mkPerson('אני', 0));
    return {
      id: id(c.id) || uid(), title: str(c.title), date: str(c.date), context: str(c.context), sub: str(c.sub), group: !!c.group, dark: !!c.dark, stat: c.stat !== false,
      ui: c.ui === 'en' ? 'en' : 'he', ava: img(c.ava), wall: img(c.wall), people, me: people.some(p => p.id === c.me) ? c.me : people[0].id,
      msgs: (Array.isArray(c.msgs) ? c.msgs : []).map(m => ({
        id: id(m.id) || uid(), type: Object.hasOwn(TYPES, m.type) ? m.type : 'text', time: tm(m.time), date: /^\d{4}-\d\d-\d\d$/.test(str(m.date)) ? m.date : '', from: id(m.from), text: str(m.text), desc: str(m.desc), dur: str(m.dur), media: img(m.media),
        reply: id(m.reply), note: str(m.note), fwd: !!m.fwd, edited: !!m.edited, tick: ['read', 'got', 'sent'].includes(m.tick) ? m.tick : 'read',
        rx: (Array.isArray(m.rx) ? m.rx : []).map(r => ({ e: str(r.e), by: id(r.by) }))
      }))
    };
  });
  /* שיחות מגרסה קודמת: התאריך היה רק בפרטי השיחה */
  for (const c of convs) { const x = /^(\d{1,2})[./](\d{1,2})[./](20\d\d)$/.exec(c.date.trim()); if (x && c.msgs.length && c.msgs.every(m => !m.date)) { for (const m of c.msgs) m.date = `${x[3]}-${x[2].padStart(2, '0')}-${x[1].padStart(2, '0')}`; c.date = ''; } }
  for (const c of convs) for (const l of [c.msgs, [...c.msgs].reverse()]) { let d = ''; for (const m of l) d = m.date ||= d; } // הודעה בלי תאריך מקבלת את של השכנה
  const f = d.fmt || {};
  return { convs, cur: id(d.cur), fmt: { ...DEF, font: FONTS.includes(f.font) ? f.font : DEF.font, size: Math.min(20, Math.max(8, +f.size || 12)), look: f.look === 'lines' ? 'lines' : 'grid', head: col(f.head, DEF.head),
    ...Object.fromEntries(['meta', 'thumbs', 'table', 'phone'].map(k => [k, typeof f[k] === 'boolean' ? f[k] : DEF[k]])), hide: COLS.map(x => x[0]).filter(k => Array.isArray(f.hide) && f.hide.includes(k)) } };
}
/* שמירה אוטומטית בדפדפן */
const db = new Promise((ok, no) => { const r = indexedDB.open('wa-transcript', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function store(val) {
  const d = await db;
  return new Promise((ok, no) => { const t = d.transaction('kv', val ? 'readwrite' : 'readonly'), o = t.objectStore('kv'), r = val ? o.put(val, 'state') : o.get('state'); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); });
}
let saveT = 0;
const flush = () => { clearTimeout(saveT); saveT = 0; if (window.SH) return SH.push(); return store(S).catch(() => toast('השמירה האוטומטית נכשלה. כדאי ללחוץ על "שמירת גיבוי".')); };
/* ponytail: כל השיחות נשמרות יחד. אם זה יכביד עם מאות תמונות, לשמור כל שיחה במפתח משלה */
function keep() { clearTimeout(saveT); saveT = setTimeout(flush, window.SH ? 1500 : 400); }
document.addEventListener('visibilitychange', () => { if (document.hidden && saveT) flush(); });

/* ---------- אייקונים ---------- */
const svg = (d, x = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}>${d}</svg>`;
const I = {
  back: svg('<path d="M20 12H4m7-7-7 7 7 7"/>', 'class="flip"'), video: svg('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 11 6-4v10l-6-4"/>'),
  phone: svg('<path d="M6.5 3H4a1 1 0 0 0-1 1c0 9.4 7.6 17 17 17a1 1 0 0 0 1-1v-3.500l-5-1.500-2 2.500A14 14 0 0 1 7 10.500L9 8.500z"/>'), dots: svg('<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="3.500"/>'),
  smile: svg('<circle cx="12" cy="12" r="9"/><path d="M8.500 14a4 4 0 0 0 7 0M9 9.500v.01M15 9.500v.01"/>'), clip: svg('<path d="M17 7v9a5 5 0 0 1-10 0V6a3.500 3.500 0 0 1 7 0v9.500a1.500 1.500 0 0 1-3 0V8"/>'),
  cam: svg('<path d="M4 7h3l2-3h6l2 3h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z"/><circle cx="12" cy="13" r="3.500"/>'),
  mic: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  send: '<svg viewBox="0 0 24 24" fill="currentColor" class="flip" aria-hidden="true"><path d="M3 20.500 21.500 12 3 3.500 3 10l12 2-12 2z"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M6 4v16l14-8z"/></svg>', man: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4.500"/><path d="M3 22a9 8 0 0 1 18 0z"/></svg>',
  side: svg('<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M15 4v16"/>'), undo: svg('<path d="m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-3"/>', 'class="flip"'), redo: svg('<path d="m15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3"/>', 'class="flip"'),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.8.450-1.200.9-1.200 1.800M12 16.800v.01"/>'), close: svg('<path d="M6 6l12 12M18 6 6 18"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), more: svg('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>'), reply: svg('<path d="M10 5 3 12l7 7M21 19v-2a5 5 0 0 0-5-5H4"/>', 'class="flip"'),
  fwd: svg('<path d="m14 5 7 7-7 7M3 19v-2a5 5 0 0 1 5-5h12"/>', 'class="flip"'),
  tick: (k) => `<svg viewBox="0 0 18 12" class="${k}" fill="none" stroke="currentColor" stroke-width="1.500" aria-hidden="true"><path d="m1.500 6.500 3.500 3.500 7-8.500"/>${k === 'sent' ? '' : '<path d="m8.500 9.500.6.500 7-8.500"/>'}</svg>`
};
const DOODLE = (() => {
  const s = ['<circle cx="14" cy="14" r="11"/><path d="M9 17a6 6 0 0 0 10 0M10 10v1M18 10v1"/>', '<rect x="2" y="5" width="26" height="18" rx="4"/><circle cx="15" cy="14" r="5"/>', '<path d="M14 25C-4 12 8-1 14 8c6-9 18 4 0 17z"/>', '<path d="M4 26 14 2l10 24M8 17h12"/>',
    '<path d="M3 8h18v10a8 8 0 0 1-16 0zM21 10h3a3 3 0 0 1 0 7h-3M8 1v3M13 1v3"/>', '<path d="m14 2 3.500 8 8.500.500-6.500 5.500 2 8.500-7.500-4.500L6.500 24.500l2-8.500L2 10.500 10.500 10z"/>', '<path d="M4 5h20v14H13l-6 6v-6H4z"/>', '<path d="M9 22V4l14-3v18"/><circle cx="6" cy="22" r="3"/><circle cx="20" cy="19" r="3"/>', '<path d="M3 14 25 3l-6 22-5-9z"/>'];
  let g = ''; for (let i = 0; i < 36; i++) { const x = (i % 6) * 50 + (Math.floor(i / 6) % 2) * 22 + 4, y = Math.floor(i / 6) * 50 + (i * 7) % 13; g += `<g transform="translate(${x} ${y}) rotate(${(i * 47) % 50 - 25} 14 14) scale(.9)">${s[(i * 5 + Math.floor(i / 6)) % 9]}</g>`; }
  return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 330 300" fill="none" stroke="#fff" stroke-width="1.600" stroke-linejoin="round">${g}</svg>`).replace(/'/g, '%27');
})();

/* ---------- תצוגת הטלפון ---------- */
const UI = { he: { msg: 'הודעה', del: 'הודעה זו נמחקה', fwd: 'הועברה', ed: 'נערכה', you: 'את/ה' }, en: { msg: 'Message', del: 'This message was deleted', fwd: 'Forwarded', ed: 'Edited', you: 'You' } };
const strongDir = t => { const m = /[\u0590-\u08ff]|[A-Za-z\u00c0-\u024f\u0400-\u04ff]/.exec(t); return m ? (/[\u0590-\u08ff]/.test(m[0]) ? 'rtl' : 'ltr') : ''; };
const ava = (src, color) => `<span class="ava" ${src ? '' : `style="background:${color || '#a9b5af'}"`}>${src ? `<img src="${esc(src)}" alt="">` : I.man}</span>`;
const rich = t => esc(t).replace(/(^|[\s(])\*([^\s*](?:[^*\n]*[^\s*])?)\*(?=$|[\s.,!?)])/g, '$1<strong>$2</strong>').replace(/(^|[\s(])_([^\s_](?:[^_\n]*[^\s_])?)_(?=$|[\s.,!?)])/g, '$1<em>$2</em>').replace(/(^|[\s(])~([^\s~](?:[^~\n]*[^\s~])?)~(?=$|[\s.,!?)])/g, '$1<s>$2</s>');
const other = c => c.people.find(p => p.id !== c.me);
const header = c => c.group ? c.title : other(c)?.name || c.title;

function quote(c, m) {
  const p = person(c, m.from), mine = m.from === c.me, L = UI[c.ui];
  return `<div class="q" style="--qc:${mine ? '#1a9b63' : esc(p?.color || '#666')}"><div><b dir="auto">${mine ? L.you : esc(p?.name)}</b><span dir="auto">${esc(m.type === 'text' ? m.text : m.type === 'deleted' ? L.del : m.text || (TYPES[m.type] + (m.dur ? ' ' + m.dur : '')))}</span></div>${MEDIA.includes(m.type) && m.media ? `<img src="${esc(m.media)}" alt="">` : ''}</div>`;
}
function bubble(c, m, first, live) {
  const L = UI[c.ui], pdir = c.ui === 'he' ? 'rtl' : 'ltr', p = person(c, m.from), mine = m.from === c.me;
  const attr = live ? `data-id="${m.id}" tabindex="0" aria-current="${sel === m.id}"` : '';
  if (m.type === 'system') return `<div class="sys" dir="auto" ${attr}>${esc(m.text) || '&nbsp;'}</div>`;
  const src = m.reply && c.msgs.find(x => x.id === m.reply && !blank(x));
  const mt = `<span class="mt">${m.edited ? L.ed + ' ' : ''}<bdi>${esc(m.time.replace(/^0/, ''))}</bdi>${mine && m.type !== 'deleted' ? I.tick(m.tick) : ''}</span>`;
  const none = k => `<div class="${k} none" dir="auto">${esc(TYPES[m.type])}${m.desc ? ':<br>' + esc(m.desc) : ''}</div>`;
  let body = '', text = m.text;
  if (m.type === 'sticker') body = m.media ? `<div class="stk"><img src="${esc(m.media)}" alt="${esc(m.desc)}"></div>` : none('stk');
  else if (MEDIA.includes(m.type)) body = !m.media ? none('pic') : `<div class="pic"><img src="${esc(m.media)}" alt="${esc(m.desc)}">${m.type === 'gif' ? '<span class="tag">GIF</span>' : m.type === 'video' ? `<span class="tag">${I.play}</span><span class="du">${esc(m.dur)}</span>` : ''}</div>`;
  else if (m.type === 'voice') {
    const w = Array.from({ length: 34 }, (_, i) => `<i style="height:${18 + Math.abs(Math.sin(i * 1.7 + m.id.charCodeAt(0)) * Math.cos(i * .6)) * 82 | 0}%"></i>`).join('');
    const a = ava(p?.ava, p?.color); body = `<div class="vo">${mine ? a : ''}${I.play}<span class="wave">${w}</span>${mine ? '' : a}</div>`; text = '';
  } else if (m.type === 'file') body = `<div class="fi"><em>${esc((/\.(\w{1,4})$/.exec(m.desc) || [, 'doc'])[1])}</em><span dir="auto">${esc(m.desc || TYPES.file)}</span></div>`;
  else if (m.type === 'deleted') text = L.del;
  const big = m.type === 'text' && /^(?:\p{Extended_Pictographic}[\ufe0f\u{1f3fb}-\u{1f3ff}]*(?:\u200d\p{Extended_Pictographic}\ufe0f?)*){1,3}$/u.test(text);
  const d = strongDir(text) || pdir, inl = text && !big && d === pdir;
  const mw = 38 + (mine && m.type !== 'deleted' ? 20 : 0) + (m.edited ? 40 : 0);
  const bd = m.type === 'sticker' ? mt : `<div class="bd ${inl ? 'inl' : ''}" style="--mw:${mw}px">${m.type === 'voice' ? `<span class="du2">${esc(m.dur)}</span>` : ''}${text ? `<div class="tx ${big ? 'big' : ''} ${m.type === 'deleted' ? 'del' : ''}" dir="${d}">${rich(text)}</div>` : ''}${mt}</div>`;
  const rx = m.rx.filter(r => r.e), set = [...new Set(rx.map(r => r.e))];
  return `<div class="m ${mine ? 'out' : 'in'} ${first ? 'first' : ''} ${rx.length ? 're' : ''}" ${attr}>${c.group && !mine && first ? ava(p?.ava, p?.color) : ''}
<div class="b ${m.type === 'sticker' ? 'bare' : 'tail'}">${c.group && !mine && first ? `<span class="nm" style="color:${esc(p?.color)}"><bdi>${esc(p?.name)}</bdi></span>` : ''}${m.fwd ? `<span class="fw">${I.fwd}${L.fwd}</span>` : ''}${src ? quote(c, src) : ''}${body}${bd}${rx.length ? `<span class="rx">${set.map(esc).join('')}${rx.length > 1 ? `<small>${rx.length}</small>` : ''}</span>` : ''}</div></div>`;
}
const longDate = (c, d) => new Date(d + 'T12:00').toLocaleDateString(c.ui === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
function chatHTML(c, live) {
  return c.msgs.filter(m => !blank(m)).map((m, i, a) => {
    const p = a[i - 1], day = m.date && m.date !== p?.date, t = day ? esc(longDate(c, m.date)) : '';
    let k = day && live ? c.msgs.indexOf(m) : 0; while (k && c.msgs[k - 1].date === m.date) k--; const first = c.msgs[k].id; // כמו בטבלה, גם אם היום נפתח בשורה ריקה
    return (!day ? '' : live ? `<button class="sys day" data-act="day" data-day="${first}" title="עריכת התאריך">${t}</button>` : `<div class="sys">${t}</div>`) + bubble(c, m, !p || day || p.type === 'system' || p.from !== m.from, live);
  }).join('');
}
const wall = c => `<div class="wall ${c.wall ? 'photo' : ''}" style="background-image:url('${esc(c.wall || DOODLE)}')"></div>`;
function topHTML(c) {
  const last = c.msgs.findLast(m => m.type !== 'system')?.time || now(), o = other(c);
  const sub = c.sub || (c.group ? c.people.filter(p => p.id !== c.me).map(p => p.name).join(', ') : '');
  return `${c.stat ? `<div class="stat"><span>${esc(last)}</span><span>5G <b><i>84</i></b></span></div>` : ''}<div class="head">${I.back}${ava(c.ava || (!c.group && o?.ava), c.group ? '' : o?.color)}<div class="t"><span><bdi>${esc(header(c))}</bdi></span>${sub ? `<span><bdi>${esc(sub)}</bdi></span>` : ''}</div>${I.video}${c.group ? '' : I.phone}${I.dots}</div>`;
}
const cls = c => `phone ${c.dark ? 'dark' : ''} ${c.group ? 'grp' : ''}`;
const footHTML = c => `<div class="pill">${I.smile}<span class="ph">${UI[c.ui].msg}</span>${I.clip}${I.cam}</div><span class="mic">${I.mic}</span>`;
const phoneHTML = (c, k) => `<div class="${cls(c)} ${k}" dir="${c.ui === 'he' ? 'rtl' : 'ltr'}">${wall(c)}${topHTML(c)}<div class="chat">${chatHTML(c)}</div>${k === 'view' ? `<div class="foot">${footHTML(c)}</div>` : ''}</div>`;

/* ---------- הטבלה: אותו HTML לתצוגה, ל-PDF ול-Word ---------- */
function tableHTML(c) {
  const f = S.fmt, cols = COLS.filter(x => !f.hide.includes(x[0])), grid = f.look === 'grid', font = `font-family:'${f.font}',David,'Noto Sans Hebrew',Arial,sans-serif;font-size:${f.size}pt;line-height:1.4`;
  const total = cols.reduce((s, x) => s + x[2], 0), line = grid ? 'border:1px solid #b5bdb8;' : 'border:0;';
  const th = `style="${line}${grid ? `background:${f.head};color:#fff;` : 'border-top:1.500pt solid #000;border-bottom:1pt solid #000;'}padding:5px 7px;text-align:center;font-weight:bold"`;
  const mid = ['n', 'time', 'type', 'reply'], all = rows(c);
  const body = all.map((r, i) => {
    const end = !grid && i === all.length - 1 ? 'border-bottom:1.500pt solid #000;' : '';
    if (r.sys) return `<tr><td dir="rtl" colspan="${cols.length}" style="${line}${end}padding:4px 7px;text-align:center;color:#555">${esc(r.sys)}</td></tr>`;
    return `<tr>` + cols.map(([k]) => {
      let v = esc(r[k]).replace(/\n/g, '<br>');
      if (k === 'content' && f.thumbs && r.m.media && MEDIA.includes(r.m.type)) v += `<br><img src="${esc(r.m.media)}" alt="" width="110" style="width:110px;height:auto">`;
      return `<td dir="${k === 'content' ? strongDir(r[k]) || 'rtl' : 'rtl'}" style="${line}${end}padding:4px 7px;vertical-align:top;text-align:${mid.includes(k) ? 'center' : k === 'content' && strongDir(r[k]) === 'ltr' ? 'left' : 'right'};${k === 'who' ? 'font-weight:bold;' : ''}${k === 'content' ? 'overflow-wrap:anywhere' : ''}">${v}</td>`;
    }).join('') + '</tr>';
  }).join('');
  return `<div dir="rtl" style="${font};color:#000;text-align:right"><p dir="rtl" style="margin:0 0 6px;font-size:${f.size + 2}pt"><b>${esc(c.title)}</b></p>` +
    (f.meta ? meta(c).map(([l, v]) => `<p dir="rtl" style="margin:0 0 2px"><b>${l}:</b> ${esc(v)}</p>`).join('') : '') +
    `<table dir="rtl" style="border-collapse:collapse;width:100%;margin-top:10px;${font}"><colgroup>${cols.map(x => `<col style="width:${(x[2] / total * 100).toFixed(1)}%">`).join('')}</colgroup><thead><tr>${cols.map(x => `<th ${th}>${x[1]}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table></div>`;
}

/* ---------- ציור המסך ---------- */
const opts = (list, v) => list.map(([k, l]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('');
const inp = (l, s, f, v, x = '') => `<label class="r"><span>${l}</span><input data-s="${s}" data-f="${f}" value="${esc(v)}" dir="auto" ${x}></label>`;
const pickr = (l, s, f, list, v) => `<label class="r"><span>${l}</span><select data-s="${s}" data-f="${f}">${opts(list, v)}</select></label>`;
const chk = (l, s, f, v, x = '') => `<label class="r"><span>${l}</span><input type="checkbox" data-s="${s}" data-f="${f}" ${v ? 'checked' : ''} ${x}></label>`;
/* הרשימה המלאה נבנית רק כשנכנסים לשדה. אחרת בשיחה ארוכה כל תא מחזיק את כל ההודעות וההקלדה נתקעת */
const replyOpts = (c, m, nums, all) => '<option value="">–</option>' + opts(c.msgs.filter(x => nums[x.id] && x !== m && (all || x.id === m.reply)).map(x => [x.id, x.id === m.reply ? nums[x.id] : `${nums[x.id]} ${nameOf(c, x.from)}: ${content(x).slice(0, 30)}`]), m.reply);
const fillReply = e => { const el = e.target; if (el.matches?.('#grid .rep') && el.options.length < 3) el.innerHTML = replyOpts(cur(), msg(rowOf(el)), numbers(cur()), true); };
const count = n => n === 1 ? 'הודעה אחת' : `${n} הודעות`;

/* הודעת המערכת שמעל ההודעה הראשונה של כל יום */
function dayRow(c, i) {
  const m = c.msgs[i], p = c.msgs[i - 1]; if (p && p.date === m.date) return '';
  return `<tr class="day"><td colspan="9"><label>${m.date ? passed(p?.date, m.date) : 'חסר תאריך. קביעת תאריך לשיחה'} <input type="date" required data-s="day" data-day="${m.id}" value="${m.date}" aria-label="תאריך ההודעות שמתחת"></label></td></tr>`;
}
/* הטבלה היא מקום העריכה. כל תא כותב ישירות להודעה */
function drawGrid() {
  const c = cur(), nums = numbers(c), who = c.people.map(p => [p.id, p.name || 'ללא שם']);
  $('#grid').innerHTML = `<table><thead><tr><th>מס'</th><th>שעה ותאריך</th><th>דובר</th><th>תוכן ההודעה</th><th>סוג</th><th>בתגובה</th><th>אימוג'י</th><th>הערות</th><th><span class="sr">פעולות</span></th></tr></thead><tbody>${c.msgs.map((m, i) => {
    const sys = m.type === 'system', pic = MEDIA.includes(m.type), F = (f, l, x = '') => `data-s="m" data-f="${f}" aria-label="${l}" ${x}`;
    const day = dayRow(c, i), date = `<input type="date" required data-s="date" value="${m.date}" aria-label="תאריך ההודעה">`;
    const acts = '<td class="do"><button class="quiet" data-act="ins" title="שורה חדשה מתחת" aria-label="שורה חדשה מתחת">' + I.plus + '</button><button class="quiet" data-act="more" title="עוד פעולות" aria-label="עוד פעולות">' + I.more + '</button></td>';
    const plus = `<button class="quiet plus" data-act="emo" title="הוספת תגובת אימוג'י" aria-label="הוספת תגובת אימוג'י">${I.smile}</button>`;
    if (sys) return `${day}<tr data-id="${m.id}" aria-current="${sel === m.id}"><td class="n"></td><td class="tm">${date}</td><td colspan="2" class="sysc"><textarea rows="1" dir="auto" placeholder="הצטרפות, שינוי שם וכד׳" ${F('text', 'הודעת מערכת')}>${esc(m.text)}</textarea></td><td><select class="ty" ${F('type', 'סוג')}>${opts(Object.entries(TYPES), m.type)}</select></td><td colspan="3"></td>${acts}</tr>`;
    return `${day}<tr data-id="${m.id}" aria-current="${sel === m.id}"><td class="n">${nums[m.id] || ''}</td>
      <td class="tm"><input type="time" required value="${esc(m.time)}" ${F('time', 'שעה')}>${date}</td>
      <td><div class="wh"><i style="background:${esc(person(c, m.from)?.color || '#999')}"></i><select class="spk" ${F('from', 'דובר')}>${opts(who, m.from)}</select></div></td>
      <td>${pic ? `<div class="med">${m.media ? `<button class="th" data-act="media" title="החלפת הקובץ" aria-label="החלפת הקובץ"><img src="${esc(m.media)}" alt="${esc(m.desc)}"></button>` : '<button class="up" data-act="media">העלאת קובץ</button>'}<textarea rows="1" dir="auto" placeholder="תיאור" ${F('desc', 'תיאור')}>${esc(m.desc)}</textarea></div>` : ''}
        ${m.type === 'file' ? `<input value="${esc(m.desc)}" dir="auto" placeholder="שם הקובץ" ${F('desc', 'שם הקובץ')}>` : ''}
        ${m.type === 'voice' || m.type === 'video' ? `<input class="dur" value="${esc(m.dur)}" dir="ltr" placeholder="0:19" ${F('dur', 'אורך')}>` : ''}
        ${m.type === 'deleted' ? '<span class="gone">[הודעה שנמחקה]</span>' : `<div class="ln"><textarea rows="1" dir="auto" placeholder="${m.type === 'voice' ? 'תמלול ההקלטה' : pic || m.type === 'file' ? 'כיתוב' : 'תוכן ההודעה'}" ${F('text', 'תוכן ההודעה')}>${esc(m.text)}</textarea><button class="quiet" data-act="media" title="צירוף תמונה, גיף, מדבקה, סרטון, הקלטה או קובץ" aria-label="צירוף קובץ">${I.clip}</button></div>`}</td>
      <td><select class="ty" ${F('type', 'סוג')}>${opts(Object.entries(TYPES), m.type)}</select></td>
      <td><select class="rep ${m.reply ? '' : 'quiet'}" ${F('reply', 'בתגובה להודעה')}>${replyOpts(c, m, nums)}</select></td>
      <td>${m.rx.map((r, i) => `<div class="rxr"><button data-act="emo" data-i="${i}" aria-label="החלפת האימוג'י ${esc(r.e)}">${esc(r.e)}</button><select data-s="rx" data-i="${i}" data-f="by" aria-label="מי הגיב">${opts(who, r.by)}</select>${i === m.rx.length - 1 ? plus : ''}</div>`).join('') || plus}</td>
      <td><textarea rows="1" dir="auto" ${F('note', 'הערת חוקר')}>${esc(m.note)}</textarea></td>${acts}</tr>`;
  }).join('')}</tbody></table>`;
  document.querySelectorAll('#grid textarea').forEach(grow);
  if (window.SH) SH.grid();
}
/* דפדפנים בלי field-sizing: מתאימים את גובה התא ידנית */
const grow = t => { if (!CSS.supports('field-sizing', 'content')) { t.style.height = 0; t.style.height = t.scrollHeight + 'px'; } };
/* בזמן הקלדה לא בונים את הטבלה מחדש, רק מעדכנים מספרים, צבעים ורשימות */
function syncGrid() {
  const c = cur(), nums = numbers(c), at = new Map(c.msgs.map((m, i) => [m.id, i]));
  for (const tr of $('#grid').querySelectorAll('tr[data-id]')) {
    const m = c.msgs[at.get(tr.dataset.id)], r = tr.querySelector('.rep'), dot = tr.querySelector('.wh i'); if (!m) continue;
    tr.setAttribute('aria-current', sel === m.id); tr.querySelector('.n').textContent = nums[m.id] || '';
    if (dot) dot.style.background = person(c, m.from)?.color;
    const d = tr.querySelector('[data-s=date]'), old = tr.previousElementSibling?.matches('.day') ? tr.previousElementSibling : null, day = dayRow(c, at.get(m.id));
    if (d !== document.activeElement && d.value !== m.date) d.value = m.date;
    if ((old || day) && !old?.contains(document.activeElement)) { old?.remove(); if (day) tr.insertAdjacentHTML('beforebegin', day); }
    if (r) { r.classList.toggle('quiet', !m.reply); if (r !== document.activeElement) r.innerHTML = replyOpts(c, m, nums); }
  }
}
let clock = '';
function drawOut(grid = true) {
  const c = cur(), ph = $('#phone'), chat = $('#chat'), y = chat.scrollTop;
  ph.className = cls(c); ph.dir = c.ui === 'he' ? 'rtl' : 'ltr';
  $('#top').innerHTML = topHTML(c); ph.querySelector('.wall')?.remove(); ph.insertAdjacentHTML('afterbegin', wall(c));
  chat.innerHTML = chatHTML(c, true); chat.scrollTop = y; showSel();
  /* ההודעה הבאה ממשיכה מהשעה והתאריך של האחרונה, אלא אם שינו אותם ביד */
  const l = c.msgs.findLast(m => m.type !== 'system'), k = c.id + (l ? l.time + l.date : ''); if (k !== clock) { clock = k; $('#time').value = l?.time || now(); $('#date').value = l ? l.date : today(); }
  drawFoot(); if (grid) drawGrid(); else syncGrid();
  drawPreview();
}
/* שורת ההקלדה בטלפון. תיבת הטקסט עצמה לא נבנית מחדש, כדי לא לאבד מה שהוקלד */
function drawFoot() {
  const c = cur(), r = replyTo && msg(replyTo); if (!person(c, speaker)) speaker = c.me; if (!r) replyTo = null;
  $('#chips').innerHTML = c.people.map((p, i) => `<button data-act="speak" data-p="${p.id}" aria-pressed="${p.id === speaker}" ${i < 9 ? `title="Alt+${i + 1}"` : ''}><i style="background:${esc(p.color)}"></i><bdi>${esc(p.name || 'ללא שם')}</bdi></button>`).join('');
  $('#text').placeholder = UI[c.ui].msg; $('#replybar').hidden = !r;
  $('#replybar').innerHTML = r ? quote(c, r) + `<button data-act="noReply" aria-label="ביטול התגובה">${I.close}</button>` : '';
  $('#send').innerHTML = $('#text').value.trim() ? I.send : I.mic;
}
/* שליחה מהטלפון: ממלאת שורה ריקה בסוף הטבלה אם יש, אחרת מוסיפה שורה */
function send(file) {
  const t = $('#text'), a = cur().msgs, text = t.value.trim(); if (!text && !file) return t.focus();
  let m = a.at(-1); if (!m || !blank(m) || m.media || m.rx.length || m.note) a.push(m = mkMsg({}));
  Object.assign(m, { from: speaker, time: $('#time').value || now(), date: realDate($('#date').value) ? $('#date').value : a.findLast(x => x !== m && x.date)?.date || today(), text, reply: replyTo || '' });
  t.value = ''; replyTo = null; sel = m.id; if (file) attachTo(m, file, true); else changed(); t.focus({ preventScroll: true });
}
function drawPreview() { if ($('#out').open) $('#preview').innerHTML = scope().map(tableHTML).join('<br><br>'); }
async function showSel() {
  const chat = $('#chat'); await Promise.all([...chat.querySelectorAll('img')].map(i => i.decode().catch(() => 0)));
  const el = chat.querySelector('[aria-current=true]'); if (!el) return;
  if (el.offsetTop < chat.scrollTop || el.offsetTop + el.offsetHeight > chat.scrollTop + chat.clientHeight) chat.scrollTop = el.offsetTop - Math.max(20, (chat.clientHeight - el.offsetHeight) / 2);
}
const noDesc = c => c.msgs.filter(m => (MEDIA.includes(m.type) || m.type === 'file') && !m.desc.trim());
function drawBar() {
  const c = cur(), n = c => Object.keys(numbers(c)).length, miss = noDesc(c).length, dt = c => c.date || dayRange(c);
  $('#title').textContent = c.title || 'ללא כותרת'; $('#sub').textContent = [count(n(c)), dt(c)].filter(Boolean).join(' · ');
  $('#todo').hidden = !miss; $('#todo').textContent = miss === 1 ? 'קובץ אחד בלי תיאור' : `${miss} קבצים בלי תיאור`;
  $('#undo').disabled = !H.u.length; $('#redo').disabled = !H.r.length;
  $('#convs').innerHTML = S.convs.map(x => `<button data-act="open" data-c="${x.id}" aria-current="${x === c}"><b>${esc(x.title || 'ללא כותרת')}</b><span>${esc([x.group ? 'קבוצה' : 'פרטית', count(n(x)), dt(x)].filter(Boolean).join(' · '))}</span></button>`).join('');
  if (window.SH) SH.list();
}
function drawPanel() {
  const c = cur();
  $('#details').innerHTML = `<h2>פרטי השיחה</h2><div class="card">
    ${inp('כותרת', 'c', 'title', c.title)}
    ${pickr('מסגרת', 'c', 'group', [['', 'שיחה פרטית'], ['1', 'קבוצה']], c.group ? '1' : '')}
    ${inp('תאריך', 'c', 'date', c.date, `placeholder="${dayRange(c) || 'לפי ההודעות'}"`)}
    <label class="r col"><span>הקשר ורקע</span><textarea data-s="c" data-f="context" dir="auto" rows="1" placeholder="מי הדוברים, מתי ולמה דיברו">${esc(c.context)}</textarea></label></div>
  <h2>משתתפים</h2><div class="card">${c.people.map(p => `<div class="part">
      <button class="ava" data-act="ava" data-p="${p.id}" aria-label="תמונה של ${esc(p.name)}" title="תמונת פרופיל" style="background:${p.color}">${p.ava ? `<img src="${esc(p.ava)}" alt="">` : I.man}</button>
      <input data-s="p" data-p="${p.id}" data-f="name" value="${esc(p.name)}" dir="auto" aria-label="שם">
      <input type="color" data-s="p" data-p="${p.id}" data-f="color" value="${p.color}" aria-label="צבע השם של ${esc(p.name)}">
      <button class="x" data-act="rmP" data-p="${p.id}" aria-label="הסרת ${esc(p.name)}">✕</button>
      <input data-s="p" data-p="${p.id}" data-f="info" value="${esc(p.info)}" dir="auto" placeholder="גיל, קשר לדוברים" aria-label="פרטים על ${esc(p.name)}">
      <label class="me"><input type="radio" name="me" data-s="c" data-f="me" value="${p.id}" ${c.me === p.id ? 'checked' : ''}> הטלפון שלו/ה</label></div>`).join('')}
    <div class="r"><button class="link" data-act="addP">הוספת משתתף</button></div></div>
  <h2>מראה הטלפון</h2><div class="card">
    ${pickr('שפה', 'c', 'ui', [['he', 'עברית'], ['en', 'אנגלית']], c.ui)}${pickr('צבעים', 'c', 'dark', [['', 'בהיר'], ['1', 'כהה']], c.dark ? '1' : '')}
    ${inp('מתחת לשם', 'c', 'sub', c.sub, 'placeholder="נראה לאחרונה ב-20:28"')}
    ${chk('שעון וסוללה', 'c', 'stat', c.stat)}
    <div class="r">${c.group ? '<button class="link" data-act="cava">תמונת קבוצה</button>' : ''}<button class="link" data-act="wall">תמונת רקע</button>${c.wall ? '<button class="link" data-act="noWall">הסרה</button>' : ''}</div></div>`;
  if (window.SH) SH.panel();
}
function drawFmt() {
  const f = S.fmt;
  $('#fmt').innerHTML = `<h3>עיצוב</h3><div class="card">${pickr('גופן', 'f', 'font', FONTS.map(x => [x, x]), f.font)}<label class="r"><span>גודל</span><input type="number" min="8" max="20" data-s="f" data-f="size" value="${f.size}"></label>
    ${pickr('קווים', 'f', 'look', [['grid', 'טבלה מלאה'], ['lines', 'קווי רוחב בלבד']], f.look)}${f.look === 'grid' ? `<label class="r"><span class="grow">צבע הכותרת</span><input type="color" data-s="f" data-f="head" value="${f.head}"></label>` : ''}</div>
    <h3>מה מופיע בטבלה</h3><div class="card">${chk('פרטי השיחה', 'f', 'meta', f.meta)}${chk('תמונות מוקטנות', 'f', 'thumbs', f.thumbs)}</div>
    <h3>עמודות</h3><div class="card">${COLS.map(([k, l]) => chk(l, 'col', k, !f.hide.includes(k), k === 'content' ? 'disabled' : '')).join('')}</div>
    <h3>מה נכנס ל-PDF</h3><div class="card">${chk('הטבלה', 'f', 'table', f.table)}${chk('תצוגת הטלפון', 'f', 'phone', f.phone)}</div>`;
}
function draw() { drawBar(); drawPanel(); drawOut(); }
function changed(key) { save(key); draw(); }
function openConv(id) { S.cur = id; sel = replyTo = null; speaker = cur().me; $('#text').value = ''; clock = ''; menu(); endEdit(); draw(); save('', true); }
let toastT;
function toast(t, back) {
  const el = $('#toast'); el.textContent = t; clearTimeout(toastT);
  if (back) { const b = document.createElement('button'); b.textContent = 'ביטול'; b.onclick = A.undo; el.append(b); }
  if (el.matches(':popover-open')) el.hidePopover(); el.showPopover(); // פתיחה מחדש מעלה אותו מעל חלון פתוח
  const bye = () => document.hidden ? toastT = setTimeout(bye, 1500) : el.hidePopover(); toastT = setTimeout(bye, back ? 8000 : 4500);
}
function focusRow(id, f = 'text') { const tr = $(`#grid tr[data-id="${id}"]`), el = tr?.querySelector(`[data-f="${f}"]`) || tr?.querySelector('select'); el?.focus(); }

/* ---------- ביטול וביצוע חוזר ---------- */
const H = { u: [], r: [], now: null, key: '', t: 0 };
/* המחרוזות (כולל התמונות) משותפות בין העותקים, ולכן כל צעד זול */
const copy = () => ({ cur: S.cur, convs: S.convs.map(c => ({ ...c, people: c.people.map(p => ({ ...p })), msgs: c.msgs.map(m => ({ ...m, rx: m.rx.map(r => ({ ...r })) })) })) });
/* key: הקלדה רצופה באותו שדה היא צעד אחד. quiet: מעבר שיחה או עיצוב, בלי צעד */
function save(key = '', quiet) {
  if (!quiet) {
    if (!(key && key === H.key && Date.now() - H.t < 1500)) { H.u.push(H.now); if (H.u.length > 100) H.u.shift(); if ($('#toast button')) $('#toast').hidePopover(); }
    H.r = []; H.key = key; H.t = Date.now();
  }
  H.now = copy(); keep();
}
function step(from, to) {
  if (!H[from].length) return; const a = document.activeElement, id = rowOf(a), f = a.dataset?.f;
  H[to].push(H.now); const s = H[from].pop(); S.convs = s.convs; S.cur = s.cur; H.now = copy(); H.key = '';
  if (!msg(sel)) sel = null; menu(); endEdit(); $('#toast').hidePopover(); draw(); keep(); if (id && msg(id)) focusRow(id, f);
}

/* ---------- עריכה מתוך הטלפון: חלון ליד ההודעה ---------- */
const editing = () => !$('#edit').hidden;
function drawEdit() {
  const c = cur(), m = msg(sel), sys = m.type === 'system', F = f => `data-s="m" data-f="${f}"`, bare = sys || m.type === 'deleted';
  $('#edit').innerHTML = `<div class="two">${sys ? '' : `<label class="f">שולח<select ${F('from')}>${opts(c.people.map(p => [p.id, p.name || 'ללא שם']), m.from)}</select></label>`}<label class="f">סוג<select ${F('type')}>${opts(Object.entries(TYPES), m.type)}</select></label></div>
    ${m.type === 'deleted' ? '' : `<label class="f">${m.type === 'voice' ? 'תמלול ההקלטה (מופיע בטבלה)' : MEDIA.includes(m.type) || m.type === 'file' ? 'כיתוב' : 'טקסט'}<textarea rows="1" dir="auto" ${F('text')}>${esc(m.text)}</textarea></label>`}
    <div class="two">${sys ? '' : `<label class="f">שעה<input type="time" required value="${esc(m.time)}" ${F('time')}></label>`}<label class="f">תאריך<input type="date" required data-s="date" value="${m.date}"></label></div>
    <p class="hint" id="dayNote" hidden></p>
    <div class="acts">${bare ? '' : `<button class="icon" data-act="media" title="${m.media ? 'החלפת הקובץ' : 'צירוף קובץ'}" aria-label="${m.media ? 'החלפת הקובץ' : 'צירוף קובץ'}">${I.clip}</button><button class="icon" data-act="emo" title="תגובת אימוג'י" aria-label="הוספת תגובת אימוג'י">${I.smile}</button><button class="icon" data-act="answer" title="תגובה להודעה" aria-label="תגובה להודעה">${I.reply}</button>`}<button class="icon" data-act="more" title="עוד פעולות" aria-label="עוד פעולות">${I.more}</button><span class="grow"></span><button data-act="endEdit" class="main">סיום</button></div>`;
}
async function openEdit(id) {
  sel = id; menu(); drawOut(false); await showSel(); if (sel !== id) return;
  const el = $('#edit'), b = $('#chat [aria-current=true]'); if (!b) return; drawEdit(); el.hidden = false;
  const r = (b.querySelector('.b') || b).getBoundingClientRect(), p = $('#phone').getBoundingClientRect(), w = el.offsetWidth, h = el.offsetHeight, side = p.right + w + 22 < innerWidth;
  const below = r.bottom + h + 14 < innerHeight, mid = (r.top + r.bottom) / 2, x = side ? p.right + 14 : Math.max(8, Math.min(p.left + (p.width - w) / 2, innerWidth - w - 8)), y = Math.max(8, Math.min(side ? mid - h / 2 : below ? r.bottom + 8 : r.top - h - 8, innerHeight - h - 8));
  el.style.left = x + 'px'; el.style.top = y + 'px'; el.style.transformOrigin = side ? `0 ${mid - y}px` : `50% ${below ? 0 : 100}%`;
  const t = el.querySelector('textarea') || el.querySelector('select'); t.focus({ preventScroll: true }); if (t.select) { t.setSelectionRange(t.value.length, t.value.length); grow(t); }
}
function endEdit(back) { if (!editing()) return; $('#edit').hidden = true; if (back) $('#chat [aria-current=true]')?.focus({ preventScroll: true }); }

/* ---------- תאריכים ---------- */
const realDate = v => /^\d{4}-\d\d-\d\d$/.test(v) && v >= '2009'; // תוך כדי הקלדת שנה הדפדפן שולח 0002, 0020
let dayBase = null;
/* תמיד מחשבים מהמצב שהיה כשנכנסו לשדה, כדי שערכי ביניים בהקלדה לא יזיזו הודעות אחרות */
function setDate(el) {
  const v = el.value; if (!realDate(v)) return false; // לכל הודעה יש תאריך, לכן אי אפשר לרוקן את השדה
  const a = cur().msgs; if (dayBase) for (const m of a) if (dayBase.has(m.id)) m.date = dayBase.get(m.id);
  let i = a.findIndex(m => m.id === (el.dataset.day || rowOf(el) || sel)), n = 0; const old = a[i].date; if (old === v) return '';
  /* הודעה אחת שזזה קדימה מושכת את ההמשך של אותו יום, ואחורה את מה שלפניה: כך הסדר נשאר כרונולוגי */
  const d = !el.dataset.day && v < old ? -1 : 1;
  if (!old) i = a.findIndex(m => !m.date); // שיחה ישנה בלי תאריכים: קביעה אחת ממלאת את כולה
  for (; a[i]?.date === old; i += d) { a[i].date = v; n++; }
  const note = $('#dayNote'), said = `התאריך עודכן גם ב${n === 2 ? 'הודעה' : `-${n - 1} ההודעות`} ש${d > 0 ? 'אחריה' : 'לפניה'} באותו יום.`;
  if (note) { note.hidden = n < 2; note.textContent = said; }
  return n > 1 ? said : '';
}

/* ---------- שורות, תפריטים ותגובות ---------- */
function newRow(after) {
  const c = cur(), a = c.msgs, i = after ? a.findIndex(m => m.id === after) : a.length - 1, prev = a.slice(0, i + 1).findLast(m => m.type !== 'system');
  const from = !prev ? c.me : c.group ? prev.from : (c.people.find(p => p.id !== prev.from) || c.people[0]).id; // בשיחה פרטית התור עובר לצד השני
  const m = mkMsg({ from, time: prev?.time || now(), date: a[i] ? a[i].date : today() }); a.splice(i + 1, 0, m); sel = m.id; changed(); focusRow(m.id);
}
let emoAt = null;
function pop(btn, html) {
  const el = $('#menu'), r = btn.getBoundingClientRect(); el.innerHTML = html; el.hidden = false;
  const x = Math.max(8, Math.min(r.left + r.width / 2 - el.offsetWidth / 2, innerWidth - el.offsetWidth - 8)), up = r.bottom + el.offsetHeight + 12 > innerHeight;
  el.style.left = x + 'px'; el.style.top = Math.max(8, up ? r.top - el.offsetHeight - 6 : r.bottom + 6) + 'px'; el.style.transformOrigin = `${r.left + r.width / 2 - x}px ${up ? 100 : 0}%`;
  el.querySelector('button').focus({ preventScroll: true });
}
/* בחירת אימוג'י. בלי כפתור: סגירה */
function menu(btn) {
  if (!btn) { $('#menu').hidden = true; emoAt = null; return; }
  emoAt = btn.dataset.act === 'emoText' ? 'text' : btn.dataset.i === undefined ? -1 : +btn.dataset.i;
  pop(btn, '👍 ❤️ 😂 😮 😢 🙏 🔥 👏 😍 🤣 😡 💯'.split(' ').map(e => `<button class="e" data-act="putRx" data-e="${e}">${e}</button>`).join('') + '<input id="anyE" placeholder="אימוג\'י אחר, ואז Enter" aria-label="אימוג\'י אחר, Enter לאישור">' + (emoAt >= 0 ? '<button class="mi bad" data-act="rmRx">הסרת התגובה</button>' : ''));
}
function rowMenu(btn) {
  const m = msg(sel), c = cur(), i = c.msgs.indexOf(m), item = (act, l, on, x = '') => `<button class="mi" data-act="${act}" ${x}><span>${l}</span><span>${on === true ? '✓' : on || ''}</span></button>`;
  pop(btn, (m.type === 'system' ? '' : item('flag', 'הועברה', m.fwd, `data-f="fwd" aria-pressed="${m.fwd}"`) + item('flag', 'נערכה', m.edited, `data-f="edited" aria-pressed="${m.edited}"`) + '<hr>' +
    (m.from === c.me ? [['read', 'נקראה, וי כחול'], ['got', 'התקבלה, שני וי'], ['sent', 'נשלחה, וי אחד']].map(([k, l]) => item('tick', l, m.tick === k, `data-k="${k}" aria-pressed="${m.tick === k}"`)).join('') + '<hr>' : '')) +
    item('up', 'הזזה למעלה', 'Alt ↑', i ? '' : 'disabled') + item('down', 'הזזה למטה', 'Alt ↓', i < c.msgs.length - 1 ? '' : 'disabled') + '<hr><button class="mi bad" data-act="delMsg">מחיקת השורה</button>');
}
function react(e) {
  if (e && emoAt === 'text') { const t = $('#text'); t.setRangeText(e, t.selectionStart, t.selectionEnd, 'end'); menu(); drawFoot(); return t.focus(); }
  const m = msg(sel), c = cur(); if (!e || !m) return;
  if (emoAt >= 0) m.rx[emoAt].e = e; else m.rx.push({ e, by: (c.people.find(p => p.id !== m.from && !m.rx.some(r => r.by === p.id)) || c.people[0]).id });
  menu(); changed(); if (!editing()) $(`#grid tr[data-id="${m.id}"] .plus`)?.focus();
}

/* ---------- ייבוא מוואטסאפ: "ייצוא צ'אט" (txt או zip), או הודעות שהועתקו ---------- */
const HEAD = [/^\[?(\d{1,2})[./](\d{1,2})[./](\d{2,4}),?\s+(\d{1,2}):(\d\d)(?::\d\d)?(?:\s*([ap])\.?m\.?)?\]?(?:\s+-)?\s+(.*)$/i, /^\[(\d{1,2}):(\d\d)(?::\d\d)?(?:\s*([ap])\.?m\.?)?,\s*(\d{1,2})[./](\d{1,2})[./](\d{2,4})\]\s*(.*)$/i];
const KIND = { jpg: 'image', jpeg: 'image', png: 'image', heic: 'image', webp: 'sticker', gif: 'gif', mp4: 'video', mov: 'video', '3gp': 'video', opus: 'voice', m4a: 'voice', ogg: 'voice', mp3: 'voice', aac: 'voice' };
const MIME = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', mov: 'video/quicktime', opus: 'audio/ogg', ogg: 'audio/ogg', m4a: 'audio/mp4', mp3: 'audio/mpeg', aac: 'audio/aac' };
const ext = n => /\.(\w+)$/.exec(n)?.[1].toLowerCase() || '', pad = n => String(n).padStart(2, '0');
function parseChat(txt) {
  const out = [], bidi = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
  for (const raw of txt.split(/\r?\n/)) {
    const line = raw.replace(bidi, '').replace(/[\u202f\u00a0]/g, ' '); let x = HEAD[0].exec(line), q = x && x.slice(1);
    if (!x && (x = HEAD[1].exec(line))) q = [x[4], x[5], x[6], x[1], x[2], x[3], x[7]];
    if (q) out.push({ a: +q[0], b: +q[1], y: q[2].length === 2 ? '20' + q[2] : q[2], h: q[5] ? +q[3] % 12 + (/p/i.test(q[5]) ? 12 : 0) : +q[3], mi: q[4], ap: !!q[5], body: q[6] }); else if (out.length) out.at(-1).body += '\n' + line;
  }
  const us = out.some(m => m.b > 12) || (out.every(m => m.a <= 12) && out.some(m => m.ap)); // חודש לפני יום, רק כשאין ברירה
  return out.map(m => {
    const who = /^([^:\n]{1,60}): ?([\s\S]*)$/.exec(m.body), o = { date: `${m.y}-${pad(us ? m.a : m.b)}-${pad(us ? m.b : m.a)}`, time: `${pad(m.h)}:${m.mi}`, who: who?.[1].trim() || '', type: who ? 'text' : 'system', text: (who ? who[2] : m.body).trim() }; if (!who) return o;
    if (/<[^<>]*(?:edited|נערכ)[^<>]*>$/.test(o.text)) { o.edited = true; o.text = o.text.replace(/\s*<[^<>]*>$/, ''); }
    const at = /<[^<>:\/]{2,20}:\s*([^<>\/]+\.\w{2,5})>/.exec(o.text), an = /^(\S[^\n()\/]*\.\w{2,5}) \([^()\n]+\)(?:\n([\s\S]*))?$/.exec(o.text);
    if (at || an) { o.file = (at || an)[1]; o.text = (at ? o.text.replace(at[0], '') : an[2] || '').trim(); o.type = /gif/i.test(o.file) ? 'gif' : KIND[ext(o.file)] || 'file'; if (o.type === 'file') o.desc = o.file; }
    else if (o.text.length < 40 && /omitted>?$|הושמט|לא נכלל/.test(o.text)) { o.type = (/gif/i.test(o.text) && 'gif') || (/sticker|מדבק/.test(o.text) && 'sticker') || (/audio|voice|שמע|אודיו|קול/.test(o.text) && 'voice') || (/video|סרטון|וידאו/.test(o.text) && 'video') || (/document|מסמך/.test(o.text) && 'file') || 'image'; o.text = ''; }
    else if (/^(?:This message was deleted|You deleted this message|הודעה זו נמחקה|ההודעה נמחקה|מחקת (?:את ה)?הודעה(?: זו| הזו)?)\.?$/.test(o.text)) { o.type = 'deleted'; o.text = ''; }
    return o;
  }).filter(o => realDate(o.date) && +o.date.slice(5, 7) <= 12 && (o.text || o.type !== 'text'));
}
/* קריאת zip בלי ספרייה: תוכן העניינים שבסוף הקובץ, וחילוץ בדפדפן עצמו */
async function unzip(f) {
  const buf = await f.arrayBuffer(), d = new DataView(buf), files = {}; let e = d.byteLength - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw Error('zip');
  for (let n = d.getUint16(e + 10, true), p = d.getUint32(e + 16, true); n--;) {
    const way = d.getUint16(p + 10, true), size = d.getUint32(p + 20, true), nl = d.getUint16(p + 28, true), off = d.getUint32(p + 42, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)).split('/').pop();
    if (name) files[name] = async () => { const at = off + 30 + d.getUint16(off + 26, true) + d.getUint16(off + 28, true), b = new Blob([buf.slice(at, at + size)]); return new File([way ? await new Response(b.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob() : b], name, { type: MIME[ext(name)] || '' }); };
    p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  }
  return files;
}
/* מכניס הודעות שנקראו לשיחה, ומחבר כל שם למשתתף */
async function addParsed(c, list, at, files = {}) {
  if (!c.msgs.some(m => !blank(m))) { c.people = []; c.msgs = []; at = 0; }
  const by = n => { let p = c.people.find(p => p.name === n); if (!p) c.people.push(p = mkPerson(n, c.people.length)); return p.id; };
  const ms = list.map(o => mkMsg({ type: o.type, text: o.text, desc: o.desc || '', edited: !!o.edited, date: o.date, time: o.time, from: o.who ? by(o.who) : '' })); if (!c.people.length) c.people.push(mkPerson('אני', 0));
  if (!person(c, c.me)) c.me = c.people[0].id; if (c.people.length > 2) c.group = true;
  for (const [i, o] of list.entries()) if (o.file && files[o.file]) try { await fill(ms[i], await files[o.file]()); } catch { /* קובץ שלא נפתח נשאר בלי תמונה */ }
  c.msgs.splice(at, 0, ...ms); return ms;
}
let imp = null;
async function importFile(f) {
  if (window.SH) return toast('ייבוא שיחה אפשרי רק באתר הרגיל, לא במאגר המשותף.');
  try {
    const files = /\.zip$/i.test(f.name) ? await unzip(f) : {}, key = Object.keys(files).find(k => /^_chat\.txt$/i.test(k)) || Object.keys(files).find(k => /\.txt$/i.test(k)), t = key ? await files[key]() : f, list = parseChat(await t.text());
    if (!list.length) throw 0;
    const names = [...new Set(list.map(o => o.who).filter(Boolean))], from = list.length > 300 ? list.at(-300).date : list[0].date; imp = { list, files, names };
    $('#impBody').innerHTML = `<header><h2 id="impT">ייבוא שיחה</h2></header><p>נמצאו ${count(list.length)} של ${names.length === 1 ? 'משתתף אחד' : names.length + ' משתתפים'}.</p>
      <div class="card">${inp('כותרת', 'i', 'title', f.name.replace(/\.\w+$/, '').replace(/^(?:WhatsApp Chat (?:with|-)|צ[׳'’]אט WhatsApp עם) /, ''))}<label class="r"><span>מתאריך</span><input type="date" id="iFrom" value="${from}" min="${list[0].date}" max="${list.at(-1).date}"></label><label class="r"><span>עד תאריך</span><input type="date" id="iTo" value="${list.at(-1).date}" min="${list[0].date}" max="${list.at(-1).date}"></label>
      <label class="r"><span>הטלפון של</span><select id="iMe">${opts(names.map(n => [n, n]), names[0])}</select></label><label class="r"><span>להחליף שמות ב"דובר 1, 2"</span><input type="checkbox" id="iAnon"></label></div>
      <p class="hint">בקובץ של וואטסאפ אין תגובות אימוג'י ואין סימון למה הגיבו. את אלה מוסיפים בטבלה. החלפת השמות לא נוגעת בשמות שכתובים בתוך ההודעות.</p>
      <footer><span class="grow"></span><button data-act="closeImp">ביטול</button><button class="main" data-act="doImp" id="iGo"></button></footer>`;
    impCount(); $('#imp').showModal();
  } catch { toast('לא נמצאו הודעות בקובץ. צריך קובץ txt או zip מ"ייצוא צ\'אט" בוואטסאפ.'); }
}
const impList = () => imp.list.filter(o => o.date >= $('#iFrom').value && (!$('#iTo').value || o.date <= $('#iTo').value));
function impCount() { const n = impList().length; $('#iGo').disabled = !n; $('#iGo').textContent = n ? `הכנסת ${count(n)}` : 'אין הודעות בטווח'; }

/* ---------- קבצים ---------- */
const readURL = f => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(f); });
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
function shrink(el, w, h, max, type) { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, w * k | 0); c.height = Math.max(1, h * k | 0); c.getContext('2d').drawImage(el, 0, 0, c.width, c.height); return { url: c.toDataURL(type, .88), w: c.width, h: c.height }; }
const mmss = s => `${s / 60 | 0}:${String(Math.round(s % 60)).padStart(2, '0')}`;
async function readMedia(f) {
  if (f.type.startsWith('video/')) {
    const v = document.createElement('video'), u = URL.createObjectURL(f); v.muted = true; v.preload = 'auto';
    try {
      await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; v.src = u; });
      await new Promise((ok, no) => { v.onseeked = ok; v.onerror = no; v.currentTime = Math.min(.1, v.duration / 2); });
      return { url: shrink(v, v.videoWidth, v.videoHeight, 1000, 'image/jpeg').url, dur: mmss(v.duration) };
    } finally { URL.revokeObjectURL(u); }
  }
  const url = await readURL(f), i = await loadImg(url);
  if (/gif|webp|svg/.test(f.type)) return { url }; // שומר אנימציה ושקיפות
  return { url: shrink(i, i.naturalWidth, i.naturalHeight, 1200, f.type === 'image/png' ? 'image/png' : 'image/jpeg').url };
}
function pick(accept, fn) { filePick = fn; const i = $('#file'); i.accept = accept; i.value = ''; i.click(); }
const media = (accept, fn) => pick(accept, async f => { try { fn(await readMedia(f)); } catch { toast('הדפדפן לא הצליח לפתוח את הקובץ. נסו JPG, PNG, GIF, WebP או MP4.'); } });
$('#file').onchange = e => { const f = e.target.files[0]; if (f && filePick) filePick(f); };
const audioDur = f => new Promise(ok => { const a = new Audio(), u = URL.createObjectURL(f), end = d => { clearTimeout(t); URL.revokeObjectURL(u); ok(Number.isFinite(d) ? mmss(d) : ''); }, t = setTimeout(end, 4000); a.onloadedmetadata = () => end(a.duration); a.onerror = () => end(); a.src = u; });
/* סוג השורה נקבע לפי הקובץ. אם כבר בחרו סוג של תמונה, הוא נשמר */
async function fill(m, f) {
  if (/^(image|video)\//.test(f.type)) {
    const r = await readMedia(f), vid = f.type.startsWith('video/');
    if (!MEDIA.includes(m.type)) m.type = vid ? 'video' : f.type === 'image/gif' ? 'gif' : f.type === 'image/webp' ? 'sticker' : 'image';
    m.media = r.url; if (vid) m.dur = r.dur;
  } else if (f.type.startsWith('audio/') || /\.opus$/i.test(f.name)) { m.type = 'voice'; m.dur = await audioDur(f) || m.dur; }
  else { m.type = 'file'; m.desc = f.name; }
}
async function attachTo(m, f, fromPhone) {
  try { await fill(m, f); } catch { changed(); return toast('הדפדפן לא הצליח לפתוח את הקובץ. נסו JPG, PNG, GIF, WebP או MP4.'); }
  sel = m.id; changed(); if (editing()) drawEdit(); else if (!fromPhone) focusRow(m.id, m.type === 'voice' ? 'text' : 'desc');
}
function download(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); }
const fname = s => (s || 'שיחה').replace(/[\\/:*?"<>|]/g, ' ').trim().slice(0, 80) || 'שיחה';
const scope = () => $('#scope').value === 'all' ? S.convs : [cur()];
const outName = () => scope().length > 1 ? 'תמלול שיחות וואטסאפ' : fname(cur().title);

/* ---------- ייצוא ---------- */
async function pdf() {
  const f = S.fmt; if (!f.table && !f.phone) return toast('בחרו לפחות דבר אחד ל-PDF: הטבלה או תצוגת הטלפון.');
  $('#print').innerHTML = scope().map(c => `<article>${f.table ? tableHTML(c) : ''}${f.phone ? `<figure class="${f.table ? '' : 'solo'}">${phoneHTML(c, 'full')}</figure>` : ''}</article>`).join('');
  await Promise.all([...$('#print').querySelectorAll('img')].map(i => i.decode().catch(() => 0)));
  const t = document.title; document.title = outName(); window.print(); document.title = t;
}
async function buildXlsx(convs) {
  const wb = new ExcelJS.Workbook(), f = S.fmt, cols = COLS.filter(x => !f.hide.includes(x[0])), N = cols.length, used = new Set();
  const font = { name: f.font, size: f.size }, edge = c => ({ style: 'thin', color: { argb: c } }), box = { top: edge('FFB5BDB8'), bottom: edge('FFB5BDB8'), left: edge('FFB5BDB8'), right: edge('FFB5BDB8') };
  const rule = s => ({ style: s, color: { argb: 'FF000000' } }), grid = f.look === 'grid';
  for (const c of convs) {
    const base = c.title.replace(/[\\/:*?[\]]/g, ' ').replace(/^'+|'+$/g, '').trim().slice(0, 27) || 'שיחה'; let nm = base, i = 2; while (used.has(nm.toLowerCase())) nm = `${base} ${i++}`; used.add(nm.toLowerCase());
    const ws = wb.addWorksheet(nm, { views: [{ rightToLeft: true, showGridLines: false }], pageSetup: { paperSize: 9, orientation: N > 5 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
    cols.forEach((x, j) => ws.getColumn(j + 1).width = x[2]);
    const wide = (v, o) => { const r = ws.addRow([v]); if (N > 1) ws.mergeCells(r.number, 1, r.number, N); r.getCell(1).font = { ...font, ...o }; r.getCell(1).alignment = { horizontal: 'right', vertical: 'middle', readingOrder: 'rtl', wrapText: true }; return r; };
    wide(c.title, { bold: true, size: f.size + 2 }).height = f.size * 2;
    const chars = cols.reduce((s, x) => s + x[2], 0);
    if (f.meta) for (const [l, v] of meta(c)) wide({ richText: [{ text: l + ': ', font: { ...font, bold: true } }, { text: v, font }] }, {}).height = Math.ceil((l.length + v.length + 2) / (chars * .8)) * f.size * 1.6;
    ws.addRow([]);
    const h = ws.addRow(cols.map(x => x[1])), all = rows(c);
    h.eachCell(x => { x.font = { ...font, bold: true, color: { argb: grid ? 'FFFFFFFF' : 'FF000000' } }; if (grid) x.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF' + f.head.slice(1).toUpperCase() } }; x.border = grid ? box : { top: rule('medium'), bottom: rule('thin') }; x.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true, readingOrder: 'rtl' }; });
    ws.views[0].state = 'frozen'; ws.views[0].ySplit = h.number; ws.pageSetup.printTitlesRow = `${h.number}:${h.number}`;
    for (const [ri, r] of all.entries()) {
      const border = grid ? box : ri === all.length - 1 ? { bottom: rule('medium') } : {};
      if (r.sys) { const w = wide(r.sys, { color: { argb: 'FF555555' } }); w.getCell(1).alignment.horizontal = 'center'; w.eachCell({ includeEmpty: true }, x => x.border = border); continue; }
      const [hh, mm] = r.time.split(':').map(Number), row = ws.addRow(cols.map(([k]) => k === 'time' ? (hh * 60 + mm) / 1440 : r[k]));
      cols.forEach(([k], j) => {
        const x = row.getCell(j + 1), ltr = k === 'content' && strongDir(r[k]) === 'ltr'; x.font = { ...font, bold: k === 'who' }; x.border = border; if (k === 'time') x.numFmt = 'hh:mm'; if (k === 'n' || k === 'reply') x.numFmt = '@';
        x.alignment = { vertical: 'top', wrapText: true, readingOrder: ltr ? 'ltr' : 'rtl', horizontal: ['n', 'time', 'type', 'reply'].includes(k) ? 'center' : ltr ? 'left' : 'right' };
      });
      const lines = Math.max(...cols.map(([k, , w]) => k === 'time' ? 1 : r[k].split('\n').reduce((s, l) => s + Math.max(1, Math.ceil(l.length * f.size / 11 / w)), 0)));
      row.height = Math.min(400, lines * f.size * 1.5 + 4);
      if (f.thumbs && r.m.media && MEDIA.includes(r.m.type)) try {
        const im = await loadImg(r.m.media), s = shrink(im, im.naturalWidth || 200, im.naturalHeight || 200, 220, 'image/png'), top = row.height;
        row.height = Math.min(400, top + s.h * .375 + 6); // 0.75 נקודה לפיקסל, בחצי גודל
        ws.addImage(wb.addImage({ base64: s.url, extension: 'png' }), { tl: { col: cols.findIndex(x => x[0] === 'content') + .05, row: row.number - 1 + top / row.height }, ext: { width: s.w / 2, height: s.h / 2 }, editAs: 'oneCell' });
      } catch { /* תמונה שלא נטענת לא עוצרת את הייצוא */ }
    }
  }
  return wb.xlsx.writeBuffer();
}
function copyTable() {
  const html = scope().map(c => tableHTML(c)).join('<br>'), cols = COLS.filter(x => !S.fmt.hide.includes(x[0]));
  const text = scope().map(c => rows(c).map(r => r.sys || cols.map(x => r[x[0]].replace(/[\t\n]/g, ' ')).join('\t')).join('\n')).join('\n\n');
  let ok = false; const h = e => { e.preventDefault(); e.clipboardData.setData('text/html', html); e.clipboardData.setData('text/plain', text); ok = true; };
  document.addEventListener('copy', h); document.execCommand('copy'); document.removeEventListener('copy', h);
  toast(ok ? 'הטבלה הועתקה. עכשיו מדביקים ב-Word או ב-Google Docs.' : 'ההעתקה נחסמה בדפדפן.');
}
async function png(view) {
  const c = cur(), box = $('#shot'), live = $('#phone'); box.innerHTML = phoneHTML(c, view ? 'view' : 'full'); const el = box.firstElementChild;
  try {
    if (view) { el.style.blockSize = live.offsetHeight + 'px'; el.style.inlineSize = live.offsetWidth + 'px'; const first = el.querySelector('.chat').firstElementChild; if (first) first.style.marginBlockStart = parseFloat(getComputedStyle(first).marginBlockStart) - $('#chat').scrollTop + 'px'; }
    await Promise.all([...el.querySelectorAll('img')].map(i => i.decode().catch(() => 0)));
    const ratio = Math.min(3, 15000 / el.offsetHeight); // מגבלת הגובה של canvas
    const b = await htmlToImage.toBlob(el, { pixelRatio: ratio, skipFonts: true }); if (!b) throw 0;
    download(b, fname(c.title) + (view ? ' - מסך' : '') + '.png'); toast('התמונה נשמרה בתיקיית ההורדות.');
  } catch { toast('יצירת התמונה נכשלה. אפשר לייצא PDF עם תצוגת הטלפון במקום.'); } finally { box.innerHTML = ''; }
}

/* ---------- מדריך: מופיע פעם אחת, ונפתח שוב מסימן השאלה ---------- */
/* דף מוקטן של התמלול. החלק הצבוע מראה לאן נכנס מה שממלאים */
const mini = part => `<svg class="mini ${part}" viewBox="0 0 96 112" aria-hidden="true"><rect class="pg" x="1" y="1" width="94" height="110" rx="7"/><g class="hd"><path d="M84 16H46M84 26H30M84 35H40"/></g><g class="bd"><rect x="12" y="46" width="72" height="54" rx="3"/><path d="M12 59h72M12 73h72M12 86h72M70 46v54M34 46v54"/></g></svg>`;
const chatPic = '<svg class="mini" viewBox="0 0 64 112" aria-hidden="true"><rect class="pg" x="1" y="1" width="62" height="110" rx="11"/><rect class="bin" x="22" y="18" width="34" height="16" rx="5"/><rect class="bme" x="8" y="42" width="38" height="16" rx="5"/><rect class="bin" x="28" y="66" width="28" height="16" rx="5"/><rect class="bme" x="8" y="90" width="26" height="12" rx="5"/></svg>';
const TOUR = [
  { title: 'משיחת וואטסאפ לתמלול למחקר', body: () => `<div class="flow">${chatPic}${I.back}${mini('body')}${I.back}<span class="ext"><b>PDF</b><b>Excel</b><b>Word</b></span></div>
    <p>כאן הופכים שיחות וואטסאפ לתמלול אחיד ומסודר. ממלאים כל שיחה פעם אחת, ומקבלים ממנה גם טבלה למאמר וגם תצוגה שנראית כמו מסך הטלפון.</p>` },
  { title: 'פרטים על השיחה', at: () => [...document.querySelectorAll('#details > :nth-child(-n+4)')], side: true, body: () => `<div class="lead">${mini('head')}<p>מי דיבר, מתי ובאיזה הקשר. הפרטים האלה מופיעים מעל הטבלה.</p></div>`,
    pins: [[() => $('#details [data-f=title]').closest('.r'), 'כותרת, מסגרת ותאריך'], [() => $('#details [data-f=context]').closest('.r'), 'הקשר ורקע: למה דיברו ומה חשוב לדעת'], [() => $('#details .part'), 'משתתפים: שם, גיל וקשר לדוברים']] },
  { title: 'פרטים של השיחה', at: () => [$('#grid')], body: () => `<div class="lead">${mini('body')}<p>מה נכתב בפועל. כל הודעה היא שורה, ואת כל התאים עורכים במקום.</p></div>`,
    pins: [[() => $('#grid th:nth-child(2)'), 'שעה ותאריך. כשמתחלף יום נוספת הודעת מערכת עם התאריך החדש'], [() => $('#grid th:nth-child(3)'), 'מי כתב'], [() => $('#grid th:nth-child(4)'), 'תוכן ההודעה. האטב שבשורה מצרף תמונה, גיף או מדבקה'], [() => $('#grid th:nth-child(6)'), 'לאיזו הודעה הגיבו, ולידה תגובות האימוג\'י']],
    tip: 'השיחה כבר קיימת בוואטסאפ? "ייבוא מוואטסאפ" בסרגל הצד ממלא את הטבלה מקובץ.' },
  { title: 'אותה שיחה, גם מהטלפון', at: () => [$('#phone'), $('.who')], end: true, body: () => '<p>הטבלה והטלפון מתעדכנים יחד. אפשר לעבוד באיזה מהם שנוח.</p>',
    pins: [[() => { const c = $('#chat').getBoundingClientRect(); return [...document.querySelectorAll('#chat .m .b')].find(b => { const r = b.getBoundingClientRect(); const k = $('#tourCard'), y = parseFloat(k.style.top) + k.offsetHeight, x = parseFloat(k.style.left); return r.top >= c.top + 12 && r.bottom <= c.bottom && (r.top > y + 12 || x > r.right || x + k.offsetWidth < r.left); }) || $('#chat'); }, 'לחיצה על הודעה פותחת עריכה: טקסט, שולח, סוג, שעה ותאריך'], [() => $('.foot'), 'כאן כותבים הודעה חדשה'], [() => $('#chips'), 'כאן בוחרים מי שולח אותה']] },
  { title: 'ייצוא לקובץ למחקר', at: () => [$('.bar [data-act=out]')], below: true, body: () => `<p>"ייצוא" פותח תצוגה מקדימה. שם בוחרים גופן, עמודות וקווים, ואז את הקובץ:</p>
    <dl><dt>Word</dt><dd>מעתיק את הטבלה. מדביקים במאמר וממשיכים לעצב</dd><dt>PDF</dt><dd>נספח מוכן: הטבלה ותצוגת הטלפון</dd><dt>Excel</dt><dd>למיון, לסינון ולספירה</dd><dt>תמונה</dt><dd>צילום השיחה, לשילוב כאיור</dd></dl>`,
    tip: 'השיחות נשמרות רק בדפדפן הזה. "שמירת גיבוי" בתחתית סרגל הצד שומרת אותן גם בקובץ.' }
];
let tourAt = 0, tourSide = '';
function startTour() { menu(); endEdit(); tourSide = $('#app').dataset.side; $('#tour').showModal(); tourStep(0); }
async function tourStep(i) {
  tourAt = i; const s = TOUR[i], last = i === TOUR.length - 1, box = $('#tour'), card = $('#tourCard');
  $('#tourBody').innerHTML = `<h2 id="tourT">${s.title}</h2>${s.body()}${s.pins ? `<ol>${s.pins.map(p => `<li>${p[1]}</li>`).join('')}</ol>` : ''}${s.tip ? `<p class="tip">${s.tip}</p>` : ''}`;
  $('#tourN').textContent = `${i + 1} מתוך ${TOUR.length}`; $('#tourBack').hidden = !i; $('#tourSkip').hidden = last; $('#tourNext').textContent = last ? 'סיום' : i ? 'הבא' : 'לסיור קצר';
  card.classList.toggle('wide', !s.at); $('#tourNext').focus({ preventScroll: true });
  /* סרגל הצד נפתח לצעד שלו, ובמסך צר נסגר אחריו כדי לא להסתיר את הטבלה */
  const want = s.side ? 'open' : drawer() ? 'closed' : tourSide; if ($('#app').dataset.side !== want) setSide(want === 'open', true);
  $('#pins').innerHTML = ''; await Promise.all($('#panel').getAnimations().map(a => a.finished.catch(() => 0))); if (tourAt !== i || !box.open) return;
  const els = s.at?.() || [], W = innerWidth, H2 = innerHeight; s.end ? els.at(-1).scrollIntoView({ block: 'end' }) : els[0]?.scrollIntoView({ block: els[0].offsetHeight > H2 * .6 ? 'start' : 'center' }); if (s.at && !s.side) $('.paper').scrollTop = 0;
  const spot = $('#spot'), rs = els.map(e => e.getBoundingClientRect()), g = 7; let r = { l: W / 2, t: H2 / 2, r: W / 2, b: H2 / 2 };
  if (rs.length) r = { l: Math.max(4, Math.min(...rs.map(x => x.left)) - g), t: Math.max(4, Math.min(...rs.map(x => x.top)) - g), r: Math.min(W - 4, Math.max(...rs.map(x => x.right)) + g), b: Math.min(H2 - 4, Math.max(...rs.map(x => x.bottom)) + g) };
  Object.assign(spot.style, { left: r.l + 'px', top: r.t + 'px', width: r.r - r.l + 'px', height: r.b - r.t + 'px' }); spot.classList.toggle('on', !!rs.length);
  const w = card.offsetWidth, h = card.offsetHeight, m = 12, fit = (v, max) => Math.max(m, Math.min(v, max - m)), midY = fit((r.t + r.b - h) / 2, H2 - h), midX = fit((r.l + r.r - w) / 2, W - w);
  const spots = { left: r.l - w - 14 >= m && [r.l - w - 14, midY], right: r.r + w + 14 <= W - m && [r.r + 14, midY], down: r.b + h + 14 <= H2 - m && [midX, r.b + 14], up: r.t - h - 14 >= m && [midX, r.t - h - 14] };
  const [x, y] = !rs.length ? [(W - w) / 2, (H2 - h) / 2] : (s.below ? spots.down : spots.left || spots.right) || spots.down || spots.up || [(W - w) / 2, s.end ? m : H2 - h - m];
  card.style.left = x + 'px'; card.style.top = Math.max(m, y) + 'px';
  $('#pins').innerHTML = (s.pins || []).map(([f], n) => { const e = f()?.getBoundingClientRect(); return !e || e.right < 12 || e.right > W || e.top < 0 || e.top > H2 ? '' : `<i style="left:${Math.min(e.right, W - 14)}px;top:${Math.max(e.top, 14)}px">${n + 1}</i>`; }).join('');
}
$('#tour').addEventListener('close', () => { $('#pins').innerHTML = ''; setSide(drawer() ? false : tourSide === 'open', true); try { localStorage.tour = '1'; } catch { /* מצב פרטי */ } $('#help').focus({ preventScroll: true }); });
$('#tour').addEventListener('keydown', e => { const d = { ArrowLeft: 1, ArrowRight: -1 }[e.key]; if (d && TOUR[tourAt + d]) { e.preventDefault(); tourStep(tourAt + d); } });

/* ---------- פעולות ---------- */
const move = d => { const a = cur().msgs, i = a.findIndex(m => m.id === sel), j = i + d; if (i < 0 || j < 0 || j >= a.length) return; a[i].date = a[j].date; [a[i], a[j]] = [a[j], a[i]]; changed('move' + sel); focusRow(sel); };
const drawer = () => innerWidth < 1360;
/* temp: פתיחה זמנית בזמן המדריך, בלי לשנות את הבחירה השמורה */
function setSide(open, temp) { $('#app').dataset.side = open ? 'open' : 'closed'; $('#side').setAttribute('aria-expanded', open); if (!drawer() && !temp) try { localStorage.side = open ? '1' : '0'; } catch { /* מצב פרטי */ } }
const A = {
  side() { setSide($('#app').dataset.side !== 'open'); }, open(b) { openConv(b.dataset.c); if (drawer()) setSide(false); },
  todo() { const m = noDesc(cur())[0]; focusRow(m.id, 'desc'); $(`#grid tr[data-id="${m.id}"]`).scrollIntoView({ block: 'center' }); },
  help() { startTour(); }, tourEnd() { $('#tour').close(); }, tourBack() { tourStep(tourAt - 1); }, tourNext() { TOUR[tourAt + 1] ? tourStep(tourAt + 1) : $('#tour').close(); },
  undo() { step('u', 'r'); }, redo() { step('r', 'u'); },
  out() { drawFmt(); $('#out').showModal(); drawPreview(); }, closeOut() { $('#out').close(); },
  newConv() { const c = mkConv('שיחה ' + (S.convs.length + 1)); S.convs.push(c); S.cur = c.id; save(); openConv(c.id); if (drawer()) setSide(false); newRow(); },
  delConv() { const c = cur(), i = S.convs.indexOf(c); S.convs.splice(i, 1); if (!S.convs.length) S.convs.push(mkConv('שיחה 1')); S.cur = S.convs[Math.max(0, i - 1)].id; sel = null; changed(); toast(`"${c.title}" נמחקה`, true); },
  backup() { download(new Blob([JSON.stringify(S)], { type: 'application/json' }), `גיבוי שיחות ${new Date().toLocaleDateString('sv')}.json`); },
  restore() { pick('.json,application/json', async f => { try { S = clean(JSON.parse(await f.text())); sel = null; clock = ''; changed(); toast('הגיבוי נטען במקום השיחות הקודמות', true); } catch { toast('זה לא קובץ גיבוי תקין. השיחות הקיימות לא השתנו.'); } }); },
  imp() { pick('.txt,.zip,text/plain,application/zip', importFile); }, closeImp() { $('#imp').close(); },
  async doImp(b) {
    let list = impList(); const anon = $('#iAnon').checked, me = $('#iMe').value, nm = n => anon && n ? 'דובר ' + (imp.names.indexOf(n) + 1) : n, c = mkConv(anon ? 'שיחה ' + (S.convs.length + 1) : $('#impBody [data-f=title]').value);
    b.disabled = true; b.textContent = 'מכניס…'; list = list.map(o => ({ ...o, who: nm(o.who) }));
    await addParsed(c, list, 0, imp.files); c.me = c.people.find(p => p.name === nm(me))?.id || c.people[0].id; S.convs.push(c); S.cur = c.id; sel = null; clock = ''; speaker = c.me; imp = null; changed(); $('#imp').close(); if (drawer()) setSide(false); toast(`נכנסו ${count(list.length)}`, true);
  },
  speak(b) { speaker = b.dataset.p; drawFoot(); $('#text').focus(); }, send() { send(); }, sendFile() { pick('', send); }, emoText(b) { menu(b); },
  answer() { replyTo = sel; endEdit(); drawFoot(); $('#text').focus(); }, noReply() { replyTo = null; drawFoot(); $('#text').focus(); },
  day(b) { const el = $(`#grid [data-day="${b.dataset.day}"]`); el.scrollIntoView({ block: 'center' }); el.focus(); },
  endEdit() { endEdit(true); }, addRow() { newRow(); }, ins() { newRow(sel); }, more(b) { rowMenu(b); },
  flag(b) { const m = msg(sel); m[b.dataset.f] = !m[b.dataset.f]; menu(); changed(); }, tick(b) { msg(sel).tick = b.dataset.k; menu(); changed(); },
  media() { const m = msg(sel); pick('', f => attachTo(m, f)); },
  emo(b) { menu(b); }, putRx(b) { react(b.dataset.e); }, rmRx() { msg(sel).rx.splice(emoAt, 1); menu(); changed(); },
  up() { menu(); endEdit(); move(-1); }, down() { menu(); endEdit(); move(1); },
  delMsg() { const c = cur(); menu(); endEdit(); c.msgs = c.msgs.filter(m => m.id !== sel); for (const m of c.msgs) if (m.reply === sel) m.reply = ''; sel = null; changed(); toast('השורה נמחקה', true); },
  ava(b) { const id = b.dataset.p; media('image/*', r => { person(cur(), id).ava = r.url; changed(); }); },
  cava() { media('image/*', r => { cur().ava = r.url; changed(); }); }, wall() { media('image/*', r => { cur().wall = r.url; changed(); }); }, noWall() { cur().wall = ''; changed(); },
  addP() { const c = cur(); c.people.push(mkPerson('דובר ' + (c.people.length + 1), c.people.length)); if (c.people.length > 2) c.group = true; changed(); const i = [...document.querySelectorAll('#details [data-f=name]')].at(-1); i.focus(); i.select(); },
  rmP(b) { const c = cur(), id = b.dataset.p; if (c.people.length < 2) return toast('בשיחה צריך להיות לפחות משתתף אחד.'); if (c.msgs.some(m => m.type !== 'system' && m.from === id || m.rx.some(r => r.by === id))) return toast('למשתתף הזה יש הודעות או תגובות. קודם מעבירים אותן לדובר אחר או מוחקים.'); c.people = c.people.filter(p => p.id !== id); if (c.me === id) c.me = c.people[0].id; changed(); },
  pdf, copy: copyTable, pngAll: () => png(false), pngView: () => png(true),
  async xlsx() { try { download(new Blob([await buildXlsx(scope())], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), outName() + '.xlsx'); toast('קובץ האקסל נשמר בתיקיית ההורדות.'); } catch (e) { console.error(e); toast('יצירת קובץ האקסל נכשלה.'); } }
};
const rowOf = el => el?.closest?.('#grid tr[data-id]')?.dataset.id;
document.addEventListener('pointerdown', () => delete document.documentElement.dataset.kbd, true);
document.addEventListener('keydown', () => document.documentElement.dataset.kbd = '', true);
document.addEventListener('click', e => {
  if (e.target.id === 'file') return; // הלחיצה הפנימית שפותחת את בורר הקבצים
  if (e.target.matches('dialog:not(#tour)')) return e.target.close(); // לחיצה על הרקע
  const b = e.target.closest('[data-act]');
  if (b) { const id = rowOf(b); if (id) sel = id; if (!b.closest('#edit,#menu')) endEdit(); if (!b.closest('#menu') && !/^(emo|emoText|more)$/.test(b.dataset.act)) menu(); return A[b.dataset.act](b); } // ב-Safari לחיצה על כפתור לא מעבירה אליו פוקוס
  const r = e.target.closest('#chat [data-id]'); if (r) return openEdit(r.dataset.id);
  if (!e.target.closest('#menu')) { menu(); if (!e.target.closest('#edit')) endEdit(); }
});
for (const t of ['pointerdown', 'focusin']) document.addEventListener(t, fillReply, true);
document.addEventListener('focusin', e => {
  if (e.target.type === 'date') dayBase = new Map(cur().msgs.map(m => [m.id, m.date]));
  const id = rowOf(e.target); if (id) endEdit(); if (id && id !== sel) { sel = id; drawOut(false); }
});
document.addEventListener('focusout', e => {
  const t = e.target, { s, day } = t.dataset || {}, m = (s === 'day' || s === 'date') && msg(day || rowOf(t) || sel); if (m) t.value = m.date; // תאריך שנמחק או לא הושלם חוזר לקודם
  if (e.target.dataset?.s === 'day' && !e.relatedTarget?.closest('#grid')) drawGrid(); });
document.addEventListener('input', e => {
  const el = e.target, { s, f } = el.dataset; if (el.id === 'text') { grow(el); return drawFoot(); } if (el.id === 'scope') return drawPreview(); if (el.closest('#imp')) return impCount(); if (!s) return;
  const c = cur(), inGrid = rowOf(el), id = inGrid || sel; let v = el.type === 'checkbox' ? el.checked : el.value;
  if (el.type === 'time' && !v) return;
  if (s === 'f' || s === 'col') {
    if (f === 'size') { v = +v; if (!(v >= 8 && v <= 20)) return; }
    if (s === 'f') S.fmt[f] = v; else S.fmt.hide = v ? S.fmt.hide.filter(x => x !== f) : [...S.fmt.hide, f];
    if (f === 'look') { drawFmt(); $('#fmt [data-f=look]').focus(); }
    drawPreview(); return save('', true);
  }
  const moved = s === 'day' || s === 'date' ? setDate(el) : ''; if (moved === false) return;
  if (s === 'c') c[f] = f === 'group' || f === 'dark' ? !!v : v;
  if (s === 'p') person(c, el.dataset.p)[f] = v;
  if (s === 'm') msg(id)[f] = v;
  if (s === 'rx') msg(id).rx[+el.dataset.i][f] = v;
  save([s, f, id, el.dataset.p, el.dataset.day].join());
  if (s === 'date' && inGrid) { if (moved) toast(moved, true); else $('#toast').hidePopover(); } // אחרי השמירה, שסוגרת הודעות קודמות
  if (el.closest('#edit')) {
    drawOut(); if (f === 'type') { drawEdit(); $('#edit [data-f=type]').focus(); } else if (el.matches('textarea')) grow(el);
  } else if (inGrid || s === 'day') {
    if (el.matches('textarea')) grow(el);
    const again = f === 'type' || f === 'reply'; drawOut(again); if (again) focusRow(id, f);
  } else {
    if (el.matches('select,[type=radio]')) { drawPanel(); $(`#details [data-s="${s}"][data-f="${f}"]${el.type === 'radio' ? `[value="${el.value}"]` : ''}`)?.focus(); }
    drawOut();
  }
  drawBar(); if (s === 'day' || s === 'date') drawPanel();
});
document.addEventListener('keydown', e => {
  if (e.isComposing) return;
  const cmd = e.metaKey || e.ctrlKey, inText = e.target.id === 'text';
  if (cmd && !e.altKey && /^Key[ZY]$/.test(e.code) && !$('dialog[open]') && !(inText && e.target.value)) { e.preventDefault(); return e.shiftKey || e.code === 'KeyY' ? A.redo() : A.undo(); }
  if (inText) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
    if (e.key === 'Escape' && replyTo && $('#menu').hidden) A.noReply();
  }
  const d = /^Digit([1-9])$/.exec(e.code), p = d && e.altKey && !cmd && cur().people[d[1] - 1]; if (p) { e.preventDefault(); speaker = p.id; drawFoot(); }
  const id = rowOf(e.target);
  if (id && e.altKey && !cmd && /^Arrow(Up|Down)$/.test(e.key)) { e.preventDefault(); return move(e.key === 'ArrowUp' ? -1 : 1); }
  if (e.key === 'Enter' && !e.shiftKey && id && e.target.dataset.f === 'text') { e.preventDefault(); if (!blank(msg(id))) newRow(id); }
  if (e.key === 'Enter' && id && e.target.dataset.f === 'desc') { e.preventDefault(); focusRow(id); }
  if (e.key === 'Enter' && e.target.id === 'anyE') react(e.target.value.trim());
  if (e.key === 'Enter' && e.target.matches('#chat [data-id]')) { e.preventDefault(); openEdit(e.target.dataset.id); }
  if (e.key === 'Enter' && !e.shiftKey && e.target.matches('#edit textarea')) { e.preventDefault(); endEdit(true); }
  if (e.key === 'Escape') { if (!$('#menu').hidden) { menu(); if (!editing() && sel) focusRow(sel); } else if (editing()) endEdit(true); else if (drawer() && !$('dialog[open]')) setSide(false); }
});
document.addEventListener('paste', async e => {
  const id = rowOf(e.target) || (e.target.closest?.('#edit') && sel), f = e.clipboardData.files[0], inText = e.target.id === 'text';
  if (f && inText) { e.preventDefault(); return send(f); } if (f && id) { e.preventDefault(); return attachTo(msg(id), f); }
  if (!id && !inText || e.target.closest('#edit')) return;
  /* כמה הודעות שהועתקו מוואטסאפ נכנסות כל אחת לשורה שלה */
  const list = parseChat(e.clipboardData.getData('text/plain')); if (list.length < 2) return; e.preventDefault();
  const c = cur(), i = id ? c.msgs.findIndex(m => m.id === id) : c.msgs.length - 1, ms = await addParsed(c, list, i + 1); if (id && c.msgs[i]?.id === id && blank(c.msgs[i])) c.msgs.splice(i, 1);
  sel = ms.at(-1).id; changed(); focusRow(sel); toast(`נכנסו ${count(ms.length)}`, true);
});
/* גרירת קובץ לשורה מצרפת אליה, לכל מקום אחר מוסיפה שורה. קובץ של ייצוא צ'אט נפתח כייבוא */
const over = id => document.querySelectorAll('#grid tr[data-id]').forEach(t => t.classList.toggle('drop', t.dataset.id === id));
document.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); over(rowOf(e.target)); } });
document.addEventListener('dragleave', e => { if (!e.relatedTarget) over(); });
document.addEventListener('drop', e => { const f = e.dataTransfer.files[0]; if (!f) return; e.preventDefault(); over(); const id = rowOf(e.target); if (!id && /\.(txt|zip)$/i.test(f.name)) return importFile(f); if (!id) newRow(); attachTo(msg(id || sel), f); });

for (const [q, i] of [['#side', 'side'], ['#undo', 'undo'], ['#redo', 'redo'], ['#help', 'help'], ['[data-act=closeOut]', 'close'], ['[data-act=emoText]', 'smile'], ['[data-act=sendFile]', 'clip']]) $(q).innerHTML = I[i];
(async () => {
  if (window.SH) S = await SH.load(); else try { S = clean(await store()); } catch { S = null; }
  S ||= { convs: [example()], cur: '', fmt: { ...DEF } };
  let open = !drawer(); try { if (open) open = localStorage.side !== '0'; } catch { /* מצב פרטי */ }
  setSide(open); addEventListener('resize', () => { if (drawer()) $('#app').dataset.side === 'open' && !$('#panel').contains(document.activeElement) && setSide(false); if ($('#tour').open) tourStep(tourAt); });
  openConv(cur().id);
  let seen = true; try { seen = localStorage.tour; } catch { /* מצב פרטי */ } if (!seen) startTour();
})();
