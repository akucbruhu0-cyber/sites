/* engine.js — folds steps.js into a full state per click and applies it to the DOM.
   All motion is CSS transitions between states, so going back is the same move in reverse. */
(function () {
  'use strict';
  const { CAMS, BALL } = window.MAP;
  const STEPS = window.STEPS;
  const $ = (s) => document.querySelector(s);
  const stage = $('#stage'), world = $('#world');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // ---------- static text from META ----------
  const M = window.META;
  $('#t-title').textContent = M.title; $('#t-authors').textContent = M.authors; $('#t-journal').textContent = M.journal;
  $('#t-presenter').textContent = M.presenter; $('#t-course').textContent = M.course;
  if (!window.SHOW_TAG) $('#tag').remove();

  // ---------- flat list of beats ----------
  const FLAT = [];
  STEPS.forEach((st, si) => st.beats.forEach((b, bi) => FLAT.push({ si, bi, b })));

  const ids = [...document.querySelectorAll('[id]')].map((x) => x.id);
  const expand = (list) => list.flatMap((k) => (k.endsWith('*') ? ids.filter((i) => i.startsWith(k.slice(0, -1))) : [k]));
  const defaults = {};
  document.querySelectorAll('[data-s]').forEach((x) => (defaults[x.id] = x.dataset.s));

  function stateAt(idx) {
    const s = { cam: 'overview', on: new Set(), m: {}, card: null, glow: null, lit: [], tag: null };
    for (let k = 0; k <= idx; k++) {
      const { bi, b } = FLAT[k];
      if (bi === 0) { s.card = null; s.glow = null; }
      if (b.cam) s.cam = b.cam;
      if (b.on) expand(b.on).forEach((i) => s.on.add(i));
      if (b.off) expand(b.off).forEach((i) => s.on.delete(i));
      if (b.s) for (const k2 in b.s) expand([k2]).forEach((i) => (s.m[i] = b.s[k2]));
      ['card', 'glow', 'lit', 'tag'].forEach((key) => { if (key in b) s[key] = b[key]; });
    }
    return s;
  }

  // ---------- apply ----------
  let cur = -1, prevMode = {};
  function apply(idx) {
    const s = stateAt(idx), { si } = FLAT[idx];

    // camera
    const c = CAMS[s.cam];
    // same function list in every state, so the browser interpolates center and zoom separately: no swoop
    const tf = `translate(960px, 540px) scale(${c.z}) translate(${-c.x}px, ${-c.y}px)`;
    world.style.setProperty('--z', c.z); // the ambient drift is sized in screen pixels: bigger in world units when zoomed out
    if (world.style.transform !== tf) { world.classList.add('moving'); clearTimeout(apply.t); apply.t = setTimeout(() => world.classList.remove('moving'), 900); }
    world.style.transform = tf;
    // the commanders screen grows out of / shrinks into the ball, wherever the camera puts it
    stage.style.setProperty('--ox', 960 + (BALL.x - c.x) * c.z + 'px');
    stage.style.setProperty('--oy', 540 + (BALL.y - c.y) * c.z + 'px');

    document.querySelectorAll('.v').forEach((x) => x.classList.toggle('on', s.on.has(x.id)));
    for (const id in defaults) {
      const x = document.getElementById(id), mode = s.m[id] || defaults[id];
      if (id === 'm.pop' && mode === 'big' && prevMode[id] !== 'big') countUp(x);
      x.dataset.s = mode; prevMode[id] = mode;
    }
    document.querySelectorAll('.card').forEach((x) => x.classList.toggle('open', x.id === s.card));
    const gl = [].concat(s.glow || []), gIds = gl.map((g) => g.replace('!', ''));
    document.querySelectorAll('.glow').forEach((x) => { if (!gIds.includes(x.id)) x.classList.remove('glow', 'flash'); });
    gl.forEach((g, i) => { const x = document.getElementById(gIds[i]); x.classList.add('glow'); x.classList.toggle('flash', g.endsWith('!')); });
    document.querySelectorAll('[data-c]').forEach((x) => x.classList.toggle('lit', s.lit.includes(x.dataset.c)));

    const tag = $('#tag');
    if (tag) { if (s.tag) $('#tag-t').textContent = s.tag; tag.classList.toggle('on', !!s.tag); }
    document.querySelectorAll('#dots li').forEach((d, i) => { d.classList.toggle('now', i === si); d.classList.toggle('past', i < si); });
    panel(si, idx);
    // a beat with auto: N plays for N ms, then moves on by itself (forward only)
    clearTimeout(apply.auto);
    const fwd = idx > cur;
    cur = idx;
    if (fwd && FLAT[idx].b.auto) apply.auto = setTimeout(() => go(idx + 1), FLAT[idx].b.auto);
    try { history.replaceState(null, '', '?step=' + (si + 1) + (FLAT[idx].bi ? '.' + FLAT[idx].bi : '')); } catch (_) { /* some browsers block this on file:// */ }
  }

  function countUp(box) {
    box.querySelectorAll('[data-count]').forEach((b) => {
      const to = +b.dataset.count, fmt = (v) => Math.round(v).toLocaleString('en-US');
      if (reduce.matches) { b.textContent = fmt(to); return; }
      const t0 = performance.now();
      const tick = (t) => {
        const p = Math.min(1, (t - t0) / 800);
        b.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  function panel(si, idx) {
    const st = STEPS[si], beats = st.beats.length;
    $('#p-step').textContent = `שלב ${si + 1} מתוך ${STEPS.length} · ${st.title} · לחיצה ${FLAT[idx].bi + 1} מתוך ${beats}`;
    $('#p-say').textContent = st.say;
    // page ranges like 115–116 flip in RTL unless isolated as LTR
    $('#p-notes').innerHTML = st.notes.map((n) => `<li>${n.replace(/\d[\d.,]*\s*[–-]\s*\d[\d.,]*/g, (m) => `<span class="num">${m}</span>`)}</li>`).join('');
  }

  // ---------- navigation ----------
  const go = (i) => {
    if (i < cur && FLAT[i] && FLAT[i].b.auto) i--; // going back skips the automatic beat
    i = Math.max(0, Math.min(FLAT.length - 1, i)); if (i !== cur) apply(i);
  };
  const firstOf = (si) => FLAT.findIndex((f) => f.si === si);
  addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === ' ' || k === 'PageDown' || k === 'Enter') go(cur + 1);
    else if (k === 'ArrowRight' || k === 'PageUp' || k === 'Backspace') go(cur - 1);
    else if (k === 'Home') go(0);
    else if (k === 'End') go(FLAT.length - 1);
    else if (k === 'f' || k === 'F' || k === 'כ') toggleFs();
    else if (k === 'n' || k === 'N' || k === 'מ') { const p = $('#panel'); p.hidden = !p.hidden; }
    else return;
    e.preventDefault();
  });
  addEventListener('click', (e) => { if (!e.target.closest('#panel, #dots, #fs')) go(cur + 1); });
  // mouse wheel: down = next, up = back. One step per gesture: a trackpad or a free-spinning wheel
  // sends dozens of events, so after a step we wait until the wheel has been quiet for 250ms.
  let wheelLock = false, wheelQuiet = 0;
  addEventListener('wheel', (e) => {
    if ((e.target.closest && e.target.closest('#panel')) || Math.abs(e.deltaY) < 4) return; // the notes panel scrolls normally
    e.preventDefault();
    clearTimeout(wheelQuiet); wheelQuiet = setTimeout(() => (wheelLock = false), 250);
    if (wheelLock) return;
    wheelLock = true;
    go(cur + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  // fullscreen: the F key or the corner button; the label follows the real state (Esc included)
  function toggleFs() {
    const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    if (p) p.catch(() => {});
  }
  const fsBtn = $('#fs');
  fsBtn.addEventListener('click', () => { toggleFs(); fsBtn.blur(); });
  document.addEventListener('fullscreenchange', () => {
    const on = !!document.fullscreenElement, label = on ? 'יציאה ממסך מלא' : 'מסך מלא';
    fsBtn.classList.toggle('is-fs', on);
    fsBtn.querySelector('span').textContent = label;
    fsBtn.setAttribute('aria-label', label);
  });

  // progress dots (also clickable, to jump while rehearsing)
  const dots = $('#dots');
  STEPS.forEach((st, i) => {
    const li = document.createElement('li'); li.title = `${i + 1}. ${st.title}`;
    li.addEventListener('click', () => go(firstOf(i)));
    dots.appendChild(li);
  });

  // ---------- the map lies on the page like a sheet: the pointer presses it down where it sits ----------
  // The plane tips away from the viewer on the pointer's side, eased so it settles instead of snapping.
  const plane = $('#plane'), TILT = 4; // max degrees
  let tx = 0, ty = 0, px = 0, py = 0, raf = 0;
  const settle = () => {
    px += (tx - px) * 0.07; py += (ty - py) * 0.07;
    plane.style.setProperty('--rx', px.toFixed(3) + 'deg'); plane.style.setProperty('--ry', py.toFixed(3) + 'deg');
    raf = Math.abs(tx - px) + Math.abs(ty - py) > 0.01 ? requestAnimationFrame(settle) : 0;
  };
  const aim = (x, y) => { tx = x; ty = y; if (!raf) raf = requestAnimationFrame(settle); };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || reduce.matches) return;
    const r = stage.getBoundingClientRect(), k = (v) => Math.max(-1, Math.min(1, v * 2));
    aim(-k((e.clientY - r.top) / r.height - 0.5) * TILT, k((e.clientX - r.left) / r.width - 0.5) * TILT);
  });
  document.documentElement.addEventListener('mouseleave', () => aim(0, 0));

  // ---------- fit the 1920×1080 stage to any window ----------
  const fit = () => stage.style.setProperty('--s', Math.min(innerWidth / 1920, innerHeight / 1080));
  addEventListener('resize', fit); fit();

  // ---------- start: ?step=N (or N.beat) ----------
  const q = new URLSearchParams(location.search).get('step');
  let start = 0;
  if (q) {
    const [a, b] = q.split('.').map(Number);
    const f = firstOf(Math.max(0, Math.min(STEPS.length - 1, (a || 1) - 1)));
    start = Math.min(f + (b || 0), FLAT.length - 1);
    if (FLAT[start].si !== FLAT[f].si) start = f;
  }
  stage.classList.add('boot');
  apply(start);
  requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('boot')));

  window.DECK = { go, get index() { return cur; }, FLAT }; // for testing
})();
