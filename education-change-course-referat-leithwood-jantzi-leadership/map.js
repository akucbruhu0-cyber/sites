/* map.js — the one map (see map-model.md).
   Data first, then a small builder that turns it into DOM inside #world.
   Region-local coordinates: every region is a 1920×1080 frame, so zoom 1 = what the projector shows. */
(function () {
  'use strict';

  // ---------- regions (world origins) ----------
  const REG = {
    R1: { x: 2400, y: 0,    n: 1, title: 'מבוא ושאלת מחקר' },
    R2: { x: 2400, y: 1700, n: 2, title: 'שיטה' },
    R3: { x: 0,    y: 1700, n: 3, title: 'תוצאות' },
    R4: { x: 0,    y: 0,    n: 4, title: 'דיון וביקורת' },
  };
  const CENTER = { x: 2160, y: 1390 };
  const BALL = { x: 2160, y: 1135 };
  const WORLD = { w: 4320, h: 2780 };

  // ---------- nodes ----------
  // kind: box = מכיל, con = מושג, dep = משתנה תלוי, data = מדד, find = ממצא, int = פרשנות, ghost = עותק רפאים
  // vis: 'b' = part of the region's base diagram (shows when region opens), 'v' = stepped on by steps.js
  // c: concept id — one identity, many appearances (lit together)
  const N = [];
  const n = (id, r, k, x, y, w, h, t, o) => N.push(Object.assign({ id, r, k, x, y, w, h, t, vis: 'b' }, o));

  // R1 — מבוא ושאלת מחקר
  n('r1.school', 'R1', 'box', 1600, 550, 280, 110, 'בית ספר');
  n('r1.lead',  'R1', 'con', 1060, 370, 360, 80, 'סוג מנהיגות', { c: 'lead' });
  n('r1.teach', 'R1', 'con', 1060, 490, 360, 80, 'איכות הוראה', { c: 'teach' });
  n('r1.sc',    'R1', 'con', 1060, 610, 360, 80, 'תנאי בית ספר', { c: 'school' });
  n('r1.cc',    'R1', 'con', 1060, 730, 360, 80, 'תנאי כיתה', { c: 'class' });
  n('r1.fam',   'R1', 'con', 1060, 890, 440, 80, 'תרבות חינוכית משפחתית', { c: 'fam' });
  n('r1.eng',   'R1', 'dep', 360, 625, 400, 140, 'מעורבות תלמידים', { c: 'eng' });
  n('q.lead', 'R1', 'con', 1430, 200, 380, 84, 'מנהיגות מעצבת', { c: 'lead', vis: 'v', d: 450 });
  n('q.org',  'R1', 'con', 930,  200, 320, 84, 'שינוי ארגוני', { c: 'org', vis: 'v', d: 650 });
  n('q.eng',  'R1', 'dep', 430,  200, 380, 84, 'מעורבות תלמידים', { c: 'eng', vis: 'v', d: 850 });

  // R2 — שיטה
  n('m.root',     'R2', 'box', 1620, 540, 280, 120, 'השיטה', { big: 1 });
  n('m.quant',    'R2', 'data', 1180, 250, 260, 84, 'כמותי');
  n('m.district', 'R2', 'box', 1180, 520, 320, 84, 'מחוז בתי ספר אחד');
  n('m.survey',   'R2', 'box', 1180, 780, 220, 84, 'סקר', { vis: 'v' });
  n('m.teachers', 'R2', 'data', 800, 740, 460, 120, 'מורים: תנאי בית ספר, תנאי כיתה וסוג מנהיגות', { vis: 'v', d: 350 });
  n('m.students', 'R2', 'data', 800, 900, 460, 120, 'תלמידים: מעורבות (השתתפות והזדהות) ותרבות חינוכית משפחתית', { vis: 'v', d: 500 });
  n('m.popline',  'R2', 'data', 540, 330, 880, 70, '', { vis: 'v', d: 250, html:
    '<span class="eyebrow">אוכלוסיית המחקר</span><span class="num">123</span> בתי ספר · <span class="num">2,465</span> מורים · <span class="num">44,920</span> תלמידים' });
  // ghosts: copies of the intro map's concepts, for the cross-check in step 7
  n('g.head',  'R2', 'label', 290, 520, 320, 40, 'ממפת המבוא', { vis: 'v', d: 0 });
  n('g.lead',  'R2', 'ghost', 290, 580, 320, 56, 'סוג מנהיגות', { c: 'lead', vis: 'v', d: 60 });
  n('g.sc',    'R2', 'ghost', 290, 648, 320, 56, 'תנאי בית ספר', { c: 'school', vis: 'v', d: 120 });
  n('g.cc',    'R2', 'ghost', 290, 716, 320, 56, 'תנאי כיתה', { c: 'class', vis: 'v', d: 180 });
  n('g.teach', 'R2', 'ghost', 290, 784, 320, 56, 'איכות הוראה', { c: 'teach', vis: 'v', d: 240 });
  n('g.eng',   'R2', 'ghost', 290, 876, 320, 56, 'מעורבות תלמידים', { c: 'eng', vis: 'v', d: 300 });
  n('g.fam',   'R2', 'ghost', 290, 944, 320, 56, 'תרבות חינוכית משפחתית', { c: 'fam', vis: 'v', d: 360 });

  // R3 — תוצאות
  n('x.lead',  'R3', 'con', 960, 165, 360, 90, 'סוג מנהיגות', { c: 'lead' });
  n('x.org',   'R3', 'con', 960, 400, 420, 100, 'תנאים ארגוניים', { c: 'org' });
  n('x.ident', 'R3', 'dep', 600, 660, 340, 100, 'הזדהות', { c: 'ident' });
  n('x.part',  'R3', 'dep', 1320, 660, 340, 100, 'השתתפות', { c: 'part' });
  n('x.fam',   'R3', 'con', 960, 900, 480, 100, 'תרבות חינוכית משפחתית', { c: 'fam' });

  // R4 — דיון וביקורת
  n('d.root',    'R4', 'box', 1650, 540, 240, 110, 'דיון', { big: 1 });
  n('d.nolink',  'R4', 'find', 1100, 300, 600, 130, 'היעדר קשר חזק בין מנהיגות מעצבת למעורבות תלמידים');
  n('d.romance', 'R4', 'int', 430, 200, 560, 96, 'מות הרומנטיקה של המנהיגות', { vis: 'v', d: 250 });
  n('d.manage',  'R4', 'int', 430, 410, 560, 96, 'תפקיד המנהל: לנהל!', { vis: 'v', d: 400 });
  n('d.crit',    'R4', 'box', 1100, 790, 260, 96, 'ביקורת', { vis: 'v' });

  // ---------- edges ----------
  // k: div = חלוקה, q = שאלה, hyp = השערה, s1/s2/s3 = השפעה בעוצמה 1/2/3, x = הצלבה, inf = מסקנה
  const E = [];
  const e = (id, r, from, to, k, o) => E.push(Object.assign({ id, r, from, to, k, vis: 'b' }, o));
  ['lead', 'teach', 'sc', 'cc'].forEach((f, i) => e('e1.s' + i, 'R1', 'r1.school', 'r1.' + f, 'div', { axis: 'h' }));
  ['lead', 'teach', 'sc', 'cc', 'fam'].forEach((f, i) => e('e1.q' + i, 'R1', 'r1.' + f, 'r1.eng', 'q', { axis: 'h', chip: i }));
  e('eq1', 'R1', 'q.lead', 'q.org', 'hyp', { vis: 'v', d: 600 });
  e('eq2', 'R1', 'q.org', 'q.eng', 'hyp', { vis: 'v', d: 800 });

  e('em.q', 'R2', 'm.root', 'm.quant', 'div', { axis: 'h' });
  e('em.d', 'R2', 'm.root', 'm.district', 'div', { axis: 'h' });
  e('em.pop', 'R2', 'm.district', '@940,510', 'div', { vis: 'v', axis: 'h' });
  e('em.line', 'R2', 'm.district', 'm.popline', 'div', { vis: 'v', axis: 'h', d: 250 });
  e('em.s', 'R2', 'm.root', 'm.survey', 'div', { vis: 'v', axis: 'h' });
  e('em.t', 'R2', 'm.survey', 'm.teachers', 'div', { vis: 'v', axis: 'h', d: 250 });
  e('em.st', 'R2', 'm.survey', 'm.students', 'div', { vis: 'v', axis: 'h', d: 400 });
  [['m.teachers', 'g.lead'], ['m.teachers', 'g.sc'], ['m.teachers', 'g.cc'], ['m.students', 'g.eng'], ['m.students', 'g.fam']]
    .forEach(([a, b], i) => e('ex' + i, 'R2', a, b, 'x', { vis: 'v', axis: 'h', d: 450 + i * 120 }));

  // coefficients: correlations r from Table IV (p. 123)
  // 8.1 draws the leadership chain top-down (lead → org → outcomes), 8.2 the family arrows
  e('ex.lo', 'R3', 'x.lead', 'x.org',  's3', { vis: 'v', axis: 'v', label: 'חזק ומובהק', coef: '0.68' });
  e('ex.oi', 'R3', 'x.org', 'x.ident', 's1', { vis: 'v', axis: 'v', label: 'מובהק חלש', coef: '0.43', d: 500 });
  e('ex.op', 'R3', 'x.org', 'x.part',  's1', { vis: 'v', axis: 'v', label: 'מובהק חלש', coef: '0.40', d: 650 });
  e('ex.fi', 'R3', 'x.fam', 'x.ident', 's3', { vis: 'v', axis: 'v', label: 'חזק ומובהק', coef: '0.87' });
  e('ex.fp', 'R3', 'x.fam', 'x.part',  's3', { vis: 'v', axis: 'v', label: 'חזק ומובהק', coef: '0.88', d: 150 });

  e('ed.n', 'R4', 'd.root', 'd.nolink', 'inf', { axis: 'h' });
  e('ed.r', 'R4', 'd.nolink', 'd.romance', 'inf', { vis: 'v', axis: 'h' });
  e('ed.m', 'R4', 'd.nolink', 'd.manage', 'inf', { vis: 'v', axis: 'h', d: 150 });
  e('ed.c', 'R4', 'd.root', 'd.crit', 'div', { vis: 'v', axis: 'h' });
  const SLOTS = [[470, 700], [470, 880]]; // landed flags, R4-local
  SLOTS.forEach(([x, y], i) => e('ed.f' + i, 'R4', 'd.crit', '@' + (x + 390) + ',' + y, 'div', { vis: 'v', axis: 'h' }));

  // ---------- cards (a node grows into one) ----------
  const src = (p) => `<span class="src">עמ' <span class="num">${p}</span></span>`; // .num keeps "113–114" from flipping in RTL
  const CARDS = [
    { id: 'c.lead', r: 'R1', node: 'r1.lead', x: 620, y: 600, w: 900, h: 660, art: 'lead', html:
      `<h3>סוג מנהיגות: מנהיגות מעצבת</h3>
       <p class="j">גישה ששואפת לפתח יכולות ומחויבות אישית גבוהה יותר למטרות הארגון אצל העמיתים. ההנחה: יכולת ומחויבות גבוהות מביאות למאמץ נוסף ולפרודוקטיביות.</p>
       <p class="lbl">שישה ממדים</p>
       <p class="chips"><i>חזון ומטרות</i><i>גירוי אינטלקטואלי</i><i>תמיכה פרטנית</i><i>סימול ערכים מקצועיים</i><i>ציפיות גבוהות</i><i>קבלת החלטות משותפת</i></p>${src('113–114')}` },
    { id: 'c.eng', r: 'R1', node: 'r1.eng', x: 900, y: 620, w: 960, h: 470, art: 'eng', html:
      `<h3>מעורבות תלמידים</h3>
       <div class="two"><div><b>השתתפות</b><span class="lbl">מרכיב התנהגותי</span><p>השתתפות בפעילויות בית הספר, בכיתה ומחוצה לה</p></div>
       <div><b>הזדהות</b><span class="lbl">מרכיב רגשי</span><p>תחושת שייכות לבית הספר, והערכה של הצלחה במטרות שלו</p></div></div>${src('117–118')}` },
    { id: 'c.fam', r: 'R1', node: 'r1.fam', x: 620, y: 600, w: 900, h: 560, html:
      `<h3>תרבות חינוכית משפחתית</h3>
       <p class="j">ההנחות, הנורמות, הערכים והאמונות של המשפחה לגבי עבודה אינטלקטואלית ועבודת בית ספר. נמדדה במקום מעמד חברתי-כלכלי (SES), שהוא מדד גס מדי.</p>
       <p class="lbl">למשל</p>
       <p class="chips"><i>הרגלי עבודה</i><i>הכוונה ותמיכה</i><i>שאיפות וציפיות ההורים</i><i>בריאות ותזונה</i><i>מקום ללמידה בבית</i></p>${src('119–120')}` },
    { id: 'c.cond', r: 'R1', node: 'r1.sc', x: 620, y: 610, w: 900, h: 520, html:
      `<h3>תנאי בית ספר ותנאי כיתה</h3>
       <p class="j">הערוץ שדרכו המנהיגות אמורה להשפיע: משתנים מתווכים בין המנהיגות לבין התלמידים.</p>
       <div class="two"><div><b>תנאי בית ספר</b>${src('115–116')}<p class="chips"><i>תכליות ומטרות</i><i>תכנון</i><i>תרבות ארגונית</i><i>מבנה וארגון</i><i>איסוף מידע וקבלת החלטות</i></p></div>
       <div><b>תנאי כיתה</b>${src('116–117')}<p class="chips"><i>שירותי הוראה</i><i>מדיניות ונהלים</i></p></div></div>` },
    { id: 'c.rom', r: 'R4', node: 'd.romance', x: 700, y: 610, w: 1000, h: 560, html:
      `<h3>מות הרומנטיקה של המנהיגות</h3>
       <p class="j">פרשנות ראשונה: המנהיגות תורמת תרומה מאכזבת למעורבות. לפי מיינדל, המנהיגות היא הבניה חברתית נוחה, שמסתירה צרור מורכב של השפעות שמגיעות ממקורות רבים.</p>
       <p class="j">ומכאן: מחקר על השפעות מנהיגות צריך לשים את משתני המשפחה במרכז.</p>${src('125–126')}` },
    { id: 'c.man', r: 'R4', node: 'd.manage', x: 760, y: 620, w: 1240, h: 640, html:
      `<h3>תפקיד המנהל: לנהל</h3>
       <p class="j">פרשנות שנייה: המנהיגות מסבירה חלק גדול מהשונות בתנאים הארגוניים. לתנאים האלה יש למנהיגים גישה ישירה, ודרכם בית הספר משפיע. ${src('125')}</p>
       <div class="chain">
         <span class="pill con">מנהל</span>
         <span class="ka s3"><small>חזק ומובהק</small><svg viewBox="0 0 220 40"><path d="M216 20 H30"/><path class="hd" d="M38 6 L6 20 L38 34 Z"/></svg><small class="num">0.68</small></span>
         <span class="pill con">תנאי בית ספר</span>
         <span class="ka s1"><small>מובהק חלש</small><svg viewBox="0 0 220 40"><path d="M216 20 H22"/><path class="hd" d="M24 13 L8 20 L24 27 Z"/></svg><small class="num">0.40–0.43</small></span>
         <span class="pill dep">תלמידים</span>
       </div>
       <p class="msg v" id="msg1">המנהיגות שלך משנה את התנאים להצלחה ולא את המוטיבציה להצלחה</p>
       <p class="msg v" id="msg2">כדי שתלמיד יצליח צריך הורים רתומים, יותר מבית ספר טוב</p>` },
  ];

  // ---------- critique flags (world layer: they fly between regions) ----------
  const FLAGS = [
    { id: 'f1', r: 'R1', at: [1420, 292], slot: 0, n: 1, short: 'רק מעצבת?', full: 'האם מנהיגות משרתת או אותנטית הייתה משפיעה ישירות על המעורבות? המחקר לא בדק ולא נטרל סוגים אחרים.' },
    { id: 'f2', r: 'R2', at: [880, 650], slot: 1, n: 2, short: 'ומה התלמידים חושבים?', full: 'איך התלמידים עצמם תופסים את המנהיגות, והאם זה מנבא מעורבות? רק המורים נשאלו עליה.' },
  ];

  // ---------- illustrations (geometric, drawn here) ----------
  const ART = Object.assign({
    // a leader (larger) lifting three colleagues: capacity and commitment rise
    lead: `<svg viewBox="0 0 260 220" aria-hidden="true"><circle cx="130" cy="58" r="30" class="a-f"/><rect x="100" y="94" width="60" height="70" rx="30" class="a-f"/>
      <g class="a-m"><circle cx="40" cy="150" r="16"/><rect x="24" y="170" width="32" height="40" rx="16"/><circle cx="220" cy="150" r="16"/><rect x="204" y="170" width="32" height="40" rx="16"/></g>
      <path class="a-up" d="M40 128 V96 M30 106 L40 96 L50 106 M220 128 V96 M210 106 L220 96 L230 106"/></svg>`,
    // participation (a raised hand) and identification (a figure inside the school's shape)
    eng: `<svg viewBox="0 0 300 200" aria-hidden="true"><circle cx="80" cy="80" r="22" class="a-f"/><rect x="58" y="108" width="44" height="66" rx="22" class="a-f"/><path class="a-arm" d="M98 118 L128 66"/>
      <path class="a-house" d="M170 100 L230 52 L290 100 V182 H170 Z"/><circle cx="230" cy="118" r="16" class="a-d"/><rect x="214" y="138" width="32" height="42" rx="16" class="a-d"/></svg>`,
  }, window.THEME_ART); // a brand theme (themes/*/theme.js) may redraw the illustrations

  // ---------- build ----------
  const world = document.getElementById('world');
  const wsvg = document.getElementById('wsvg');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const el = (tag, cls, parent, html) => { const x = document.createElement(tag); if (cls) x.className = cls; if (html != null) x.innerHTML = html; if (parent) parent.appendChild(x); return x; };
  const sv = (tag, attrs, parent) => { const x = document.createElementNS(SVGNS, tag); for (const k in attrs) x.setAttribute(k, attrs[k]); parent.appendChild(x); return x; };
  const place = (x, o) => Object.assign(x.style, { left: o.x - o.w / 2 + 'px', top: o.y - o.h / 2 + 'px', width: o.w + 'px', height: o.h + 'px' });
  const delay = (x, d) => { if (d) x.style.setProperty('--d', d + 'ms'); };
  const byId = Object.fromEntries(N.map((x) => [x.id, x]));
  const regionEl = {};

  wsvg.setAttribute('viewBox', `0 0 ${WORLD.w} ${WORLD.h}`);
  Object.assign(wsvg.style, { width: WORLD.w + 'px', height: WORLD.h + 'px' });
  defs(wsvg);

  // spokes: the article divides into four regions
  Object.entries(REG).forEach(([id, r], i) => {
    const g = sv('g', { id: 'sp' + (i + 1), class: 'edge v k-spoke' }, wsvg);
    g.style.setProperty('--d', i * 400 + 'ms'); g.style.setProperty('--dur', '400ms');
    drawPath(g, `M${CENTER.x} ${CENTER.y} L${r.x + 960} ${r.y + 540}`, 'k-spoke', 'sp' + i);
  });

  Object.entries(REG).forEach(([id, r]) => {
    const R = el('section', 'region', world); R.id = id; R.dataset.s = 'closed';
    Object.assign(R.style, { left: r.x + 'px', top: r.y + 'px' });
    el('div', 'panel grain', R);
    el('div', 'bubble-t', R, `<span class="num">${r.n}</span>${r.title}`);
    el('div', 'region-h b', R, `<span class="num">${r.n}</span>${r.title}`);
    const s = sv('svg', { class: 'esvg', viewBox: '0 0 1920 1080' }, R); defs(s);
    regionEl[id] = { R, svg: s };
  });

  // center + ball
  const art = el('div', 'node k-box k-article v', world, '<span>המאמר</span>'); art.id = 'article';
  place(art, { x: CENTER.x, y: CENTER.y, w: 640, h: 170 });
  const ball = el('div', 'ball v', world, '<i></i><b></b><i></i><b></b><span>שני המפקדים</span>'); ball.id = 'ball';
  Object.assign(ball.style, { left: BALL.x + 'px', top: BALL.y + 'px' }); delay(ball, 420);

  // nodes
  N.forEach((o) => {
    const host = regionEl[o.r].R;
    const x = el('div', `node k-${o.k} ${o.vis}${o.big ? ' big' : ''}`, host, o.html || `<span>${o.t}</span>`);
    x.id = o.id; if (o.c) x.dataset.c = o.c; place(x, o); delay(x, o.d);
  });

  // "?" chips on the question edges; they get sucked into the research-question chain in step 5
  const QT = [1430, 1180, 930, 680, 430];

  // edges
  E.forEach((o) => {
    const host = regionEl[o.r];
    const A = rect(o.from), B = rect(o.to);
    const { d, mid, at } = curve(A, B, o.axis, { s3: 40, s1: 26, s2: 26, hyp: 26, inf: 26, q: 26 }[o.k]);
    const g = sv('g', { id: o.id, class: `edge ${o.vis} k-${o.k}` }, host.svg);
    if (o.k === 'q') g.dataset.s = 'on'; // step 5 dims the question lines
    delay(g, o.d);
    drawPath(g, d, 'k-' + o.k, o.id);
    if (o.label) {
      const L = el('div', `elabel k-${o.k} ${o.vis}`, host.R, `<b>${o.label}</b><span class="num">${o.coef}</span>`);
      L.id = o.id + '.l'; Object.assign(L.style, { left: mid[0] + 'px', top: mid[1] + 'px' }); delay(L, (o.d || 0) + 450);
    }
    if (o.chip != null) {
      const q = el('div', 'qchip b', host.R, '?'); q.id = 'qc' + o.chip; q.dataset.s = 'on';
      const [cx, cy] = at(0.35);
      Object.assign(q.style, { left: cx + 'px', top: cy + 'px' });
      q.style.setProperty('--tx', QT[o.chip] - cx + 'px'); q.style.setProperty('--ty', 200 - cy + 'px');
      q.style.setProperty('--qd', o.chip * 60 + 'ms');
    }
  });

  // population tiles (step 6): big tiles that count up, then fold into one line
  const pop = el('div', 'pop', regionEl.R2.R); pop.id = 'm.pop'; pop.dataset.s = 'off';
  place(pop, { x: 540, y: 510, w: 840, h: 400 });
  pop.innerHTML = `<p class="eyebrow">אוכלוסיית המחקר</p>` + [
    ['123', 'בתי ספר יסודיים וחטיבות ביניים'], ['2465', 'מורים'], ['44920', 'תלמידים'], [null, 'עיר, פרבר וכפר'],
  ].map(([v, t], i) => `<div class="tile" style="--i:${i}">${v ? `<b class="num" data-count="${v}">0</b>` : ''}<span>${t}</span></div>`).join('');

  // cards
  CARDS.forEach((o) => {
    const host = regionEl[o.r].R, nd = byId[o.node];
    const c = el('div', 'card' + (o.art ? ' has-art' : ''), host, `<div class="c-body">${o.html}</div>` + (o.art ? `<div class="c-art">${ART[o.art]}</div>` : ''));
    c.id = o.id; place(c, o);
    // closed = sitting on top of its node, at the node's scale
    const s = Math.max(nd.w / o.w, nd.h / o.h);
    c.style.setProperty('--from', `translate(${nd.x - o.x}px, ${nd.y - o.y}px) scale(${s.toFixed(3)})`);
  });

  // flags
  FLAGS.forEach((f, i) => {
    const r = REG[f.r], [sx, sy] = SLOTS[f.slot];
    const x = el('div', 'flag', world, `<span class="fn num">${f.n}</span><span class="fs">${f.short}</span><span class="ff">${f.full}</span>`);
    x.id = f.id; x.dataset.s = 'off';
    // planted: a 300×56 pennant centered on f.at. landed: a 780×120 card centered on its R4 slot
    const px = r.x + f.at[0] - 150, py = r.y + f.at[1] - 28;
    Object.assign(x.style, { left: px - 480 + 'px', top: py - 32 + 'px' });
    x.style.setProperty('--lx', REG.R4.x + sx - 390 - (px - 480) + 'px');
    x.style.setProperty('--ly', REG.R4.y + sy - 60 - (py - 32) + 'px');
  });

  // ---------- geometry helpers ----------
  function rect(ref) {
    if (ref[0] === '@') { const [x, y] = ref.slice(1).split(',').map(Number); return { x, y, w: 0, h: 0 }; }
    return byId[ref];
  }
  function curve(A, B, axis, tail) {
    axis = axis || (Math.abs(B.x - A.x) > Math.abs(B.y - A.y) ? 'h' : 'v');
    let p, q, c1, c2;
    if (axis === 'h') {
      const dir = B.x < A.x ? -1 : 1;
      p = [A.x + dir * A.w / 2, A.y]; q = [B.x - dir * B.w / 2, B.y];
      const k = (q[0] - p[0]) * 0.5;
      c1 = [p[0] + k, p[1]]; c2 = [q[0] - k, q[1]];
    } else {
      const dir = B.y < A.y ? -1 : 1;
      p = [A.x, A.y + dir * A.h / 2]; q = [B.x, B.y - dir * B.h / 2];
      const k = (q[1] - p[1]) * 0.5;
      c1 = [p[0], p[1] + k]; c2 = [q[0], q[1] - k];
    }
    // a straight run-in before the head, so the arrowhead sits square on the line instead of at the bend's end
    let end = q;
    if (tail) {
      const j = axis === 'h' ? 0 : 1, len = Math.abs(q[j] - p[j]);
      if (len > tail * 2) { end = q.slice(); end[j] -= (axis === 'h' ? (B.x < A.x ? -1 : 1) : (B.y < A.y ? -1 : 1)) * tail; c2 = c2.slice(); c2[j] = c2[j] - (q[j] - end[j]); }
    }
    const at = (t) => [0, 1].map((i) => (1 - t) ** 3 * p[i] + 3 * (1 - t) ** 2 * t * c1[i] + 3 * (1 - t) * t * t * c2[i] + t ** 3 * q[i]);
    return { d: end === q ? `M${p} C${c1} ${c2} ${q}` : `M${p} C${c1} ${c2} ${end} L${q}`, mid: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], at };
  }
  // Solid edges draw in with stroke-dashoffset on pathLength=1; dashed ones (weak/hypothetical) only fade.
  // The arrowhead is a separate stroke-less copy carrying the marker, so it appears when the line arrives.
  // (No masks: a mask per edge made every zoom re-rasterize huge areas, which showed as white flashes.)
  function drawPath(g, d, cls, id) {
    const k = cls.slice(2);
    const dashed = k === 'q' || k === 's1' || k === 's2';
    if (!dashed) g.classList.add('solid');
    const a = { d, class: 'line' };
    if (!dashed) a.pathLength = 1;
    sv('path', a, g);
    const marker = { q: 'a-ink', hyp: 'a-ink', inf: 'a-ink', s1: 'a-ink', s2: 'a-ink', s3: 'a-forest' }[k];
    if (marker) sv('path', { d, class: 'head', 'marker-end': `url(#${marker})` }, g);
  }
  function defs(svg) {
    const d = sv('defs', {}, svg);
    [['a-ink', 16, 'var(--ink)'], ['a-forest', 30, 'var(--forest)']].forEach(([id, s, c]) => {
      const m = sv('marker', { id, viewBox: '0 0 10 10', refX: 9, refY: 5, markerWidth: s, markerHeight: s, markerUnits: 'userSpaceOnUse', orient: 'auto-start-reverse' }, d);
      sv('path', { d: 'M0 0 L10 5 L0 10 Z', fill: c }, m);
    });
  }

  // ---------- camera presets ----------
  const zo = Math.min(1920 / (WORLD.w + 200), 1080 / (WORLD.h + 200));
  const CAMS = {
    overview: { x: WORLD.w / 2, y: WORLD.h / 2, z: zo },
    recede: { x: WORLD.w / 2, y: WORLD.h / 2, z: zo * 0.86 },
    shrink: { x: BALL.x, y: BALL.y, z: 0.03 },
  };
  Object.entries(REG).forEach(([id, r]) => (CAMS[id] = { x: r.x + 960, y: r.y + 540, z: 1 }));

  window.MAP = { CAMS, BALL, REG };
})();
