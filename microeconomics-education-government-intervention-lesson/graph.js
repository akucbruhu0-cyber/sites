// Draws a supply and demand graph as an SVG string. The site and the videos both use it.
// The colors are the lecturer's markers: black, red, blue.
(function () {
  const INK = { ink: "#26262b", red: "#d92f46", blue: "#2a62cf", soft: "#6f6f7a", green: "#1d7f4e" };
  const f1 = (n) => Math.round(n * 10) / 10;
  const sym = (t, s, size) => `${t}${s ? `<tspan dy="${size * 0.24}" font-size="${size * 0.7}">${s}</tspan>` : ""}`;

  function graph(g) {
    const w = g.w || 600, h = g.h || 460, id = g.id || "g";
    const m = { l: 124, r: 40, t: 34, b: 66, ...g.m };
    const x = (q) => f1(m.l + (q / g.maxQ) * (w - m.l - m.r));
    const y = (p) => f1(h - m.b - (p / g.maxP) * (h - m.t - m.b));
    const c = (i) => INK[i.c || "ink"];
    const fs = g.fs || 23;
    const op = (i) => (i.o == null || i.o >= 1 ? "" : ` opacity="${f1(Math.max(0, i.o) * 100) / 100}"`);
    const line = (i, a, b, d, e) => `<path d="M${a} ${b}L${d} ${e}" stroke="${c(i)}" stroke-width="${i.w || 2.2}"${i.dash === 0 ? "" : ' stroke-dasharray="8 6"'} fill="none"${op(i)}/>`;
    const text = (X, Y, t, i, anchor, size, weight) =>
      `<text x="${f1(X)}" y="${f1(Y)}" fill="${c(i)}" text-anchor="${anchor}" font-size="${size || fs}" font-weight="${weight || 600}"${i.halo ? ' stroke="#fff" stroke-width="6" paint-order="stroke" stroke-linejoin="round"' : ""}${op(i)}>${t}</text>`;
    const defs = [];
    const draw = {
      area(i, n) {
        const k = `${id}-h${n}`, X = x(i.q[0]), W = (x(i.q[1]) - X) * (i.g == null ? 1 : i.g), Y = y(i.p[1]), H = y(i.p[0]) - Y;
        if (W <= 0 || H <= 0) return "";
        defs.push(`<pattern id="${k}" width="17" height="17" patternUnits="userSpaceOnUse" patternTransform="rotate(${i.dir < 0 ? -28 : 28})"><path d="M8 0V17" stroke="${c(i)}" stroke-width="2.6"/></pattern>`);
        return `<g${op(i)}${i.hit ? ` data-hit="${i.hit}" role="button" tabindex="0" aria-label="${i.aria}"` : ""}><rect x="${X}" y="${Y}" width="${f1(W)}" height="${f1(H)}" fill="${c(i)}" fill-opacity=".07"/><rect x="${X}" y="${Y}" width="${f1(W)}" height="${f1(H)}" fill="url(#${k})"/></g>`;
      },
      frame: (i) => `<rect x="${x(i.q[0])}" y="${y(i.p[1])}" width="${f1(x(i.q[1]) - x(i.q[0]))}" height="${f1(y(i.p[0]) - y(i.p[1]))}" rx="3" fill="none" stroke="${c(i)}" stroke-width="4"${op(i)}/>`,
      curve(i) {
        const pts = i.pts || Array.from({ length: 41 }, (_, n) => {
          const p = i.from + ((i.to - i.from) * n) / 40;
          return [i.f(p), p];
        });
        const d = i.d == null ? 1 : i.d;
        const end = pts[i.end === "start" ? 0 : pts.length - 1];
        const dash = d >= 1 ? "" : ` pathLength="1" stroke-dasharray="1 1" stroke-dashoffset="${1 - d}"`;
        return `<g${op(i)}><path d="M${pts.map(([q, p]) => `${x(q)} ${y(p)}`).join("L")}" fill="none" stroke="${c(i)}" stroke-width="3.4" stroke-linecap="round"${dash}/>` +
          (i.t ? text(x(end[0]) + (i.dx == null ? 10 : i.dx), y(end[1]) + (i.dy == null ? 4 : i.dy), sym(i.t, i.s, fs + 2), { c: i.c, o: Math.max(0, d * 5 - 4) }, "start", fs + 2) : "") + "</g>";
      },
      h: (i) => line(i, x(i.q[0]), y(i.p), f1(x(i.q[0]) + (x(i.q[1]) - x(i.q[0])) * (i.g == null ? 1 : i.g)), y(i.p)),
      v: (i) => line(i, x(i.q), y(i.p[0]), x(i.q), f1(y(i.p[0]) + (y(i.p[1]) - y(i.p[0])) * (i.g == null ? 1 : i.g))),
      dot(i) {
        const X = x(i.q), Y = y(i.p), r = i.r == null ? 7 : i.r;
        const ring = i.ring ? `<circle cx="${X}" cy="${Y}" r="${f1(r + i.ring * 20)}" fill="none" stroke="${c(i)}" stroke-width="3" opacity="${f1((1 - i.ring) * 10) / 10}"/>` : "";
        if (i.hit) return `<g data-hit="${i.hit}" role="button" tabindex="0" aria-label="${i.aria}"${op(i)}><circle cx="${X}" cy="${Y}" r="24" fill="${c(i)}" fill-opacity=".1"/><circle cx="${X}" cy="${Y}" r="9" fill="#fff" stroke="${c(i)}" stroke-width="4"/></g>`;
        return `<g${op(i)}>${ring}<circle cx="${X}" cy="${Y}" r="${f1(r)}" fill="${c(i)}"/></g>`;
      },
      // A price on the vertical axis: name on the left, then the number, then the symbol.
      P: (i) => `<g${op(i)}>` + text(m.l - 12, y(i.p) + 8, sym(i.t || "P", i.s, fs), { c: i.c }, "end") +
        (i.v == null ? "" : text(m.l - 50, y(i.p) + 8, i.v, { c: "soft" }, "end", fs - 4, 500)) +
        (i.n ? text(m.l - (i.v == null ? 48 : 80), y(i.p) + 7, i.n, { c: i.c }, "end", fs - 5, 500) : "") + "</g>",
      Q: (i) => `<g${op(i)}>` + text(x(i.q), h - m.b + 27, sym(i.t || "q", i.s, fs), { c: i.c }, "middle") +
        (i.v == null ? "" : text(x(i.q), h - m.b + 52, i.v, { c: "soft" }, "middle", fs - 4, 500)) + "</g>",
      text: (i) => text(x(i.q), y(i.p) + (i.dy || 0), i.t, { halo: 1, ...i }, i.a || "middle", i.size),
      gap: (i) => { // horizontal bracket
        const a = x(Math.min(...i.q)), b = x(Math.max(...i.q)), Y = y(i.p) + (i.up ? -16 : 16), k = i.up ? 7 : -7;
        return b - a < 4 ? "" : `<g${op(i)}><path d="M${a} ${Y + k}V${Y}H${b}V${Y + k}" fill="none" stroke="${c(i)}" stroke-width="3"/>` +
          text((a + b) / 2, Y + (i.up ? -10 : 25), i.t, { c: i.c, halo: 1 }, "middle", fs - 2) + "</g>";
      },
      vgap: (i) => { // vertical bracket, right of the new quantity
        const a = y(i.p[1]), b = y(i.p[0]), X = x(i.q) + 14;
        return b - a < 6 ? "" : `<g${op(i)}><path d="M${X - 7} ${a}H${X}V${b}H${X - 7}" fill="none" stroke="${c(i)}" stroke-width="3"/>` +
          text(X + 10, (a + b) / 2 + 8, i.t, { c: i.c, halo: 1 }, "start", fs - 2) + "</g>";
      },
    };
    const body = g.items.filter((i) => i && (i.o == null || i.o > 0.01)).map((i, n) => draw[i.k](i, n)).join("");
    const X0 = m.l, Y0 = h - m.b, [ay, ax] = g.axes || ["P", "Q"];
    return `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" direction="ltr" style="direction:ltr;display:block;width:100%;height:auto" ${g.hits ? 'role="group"' : 'role="img"'} aria-label="${g.alt || ""}"><defs>${defs.join("")}</defs>` +
      `<path d="M${X0} ${Y0}V14m-7 10l7-10 7 10M${X0} ${Y0}H${w - 14}m-10-7l10 7-10 7" fill="none" stroke="${INK.ink}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>` +
      text(X0 - 16, 30, ay, {}, "end") + text(w - 10, Y0 + 30, ax, {}, "end") + body + "</svg>";
  }

  const n0 = (n) => Math.round(n).toLocaleString("en-US");
  const n1 = (n) => (Math.round(n * 10) / 10).toLocaleString("en-US");
  const { pizza, bread, eggs, burden, cross, bisect } = MODEL;
  const one = (o, k) => (o[k] == null ? 1 : o[k]);
  const curves = (m, o, r) => [
    { k: "curve", f: m.D, from: r.d[1], to: r.d[0], c: "ink", t: "D", d: one(o, "D"), dy: 6 },
    { k: "curve", f: m.S, from: r.s[0], to: r.s[1], c: "ink", t: "S", s: r.plain ? "" : "0", d: one(o, "S") },
  ];
  const R = { pizza: { d: [18, 57], s: [5, 54] }, bread: { d: [6.8, 19], s: [3.6, 18.4] }, eggs: { d: [13, 37], s: [7, 36] } };

  const scenes = {
    // Any price on the pizza market: how much is offered and how much is wanted.
    market(o) {
      const m = pizza, p = o.price, qs = m.S(p), qd = m.D(p), over = qs - qd, big = Math.abs(over) > 1.5;
      return graph({
        id: o.id || "mk", maxQ: m.maxQ, maxP: m.maxP, alt: o.alt || "גרף ביקוש והיצע של פיצות",
        items: [...curves(m, o, { ...R.pizza, plain: 1 }),
          { k: "h", p, q: [0, Math.max(qs, qd)], o: one(o, "line") },
          { k: "v", q: qs, p: [p, 0], o: one(o, "qs") * (big ? 1 : 0) }, { k: "v", q: qd, p: [p, 0], o: one(o, "qd") },
          { k: "gap", p, q: [qs, qd], up: over > 0, t: over > 0 ? "עודף היצע" : "עודף ביקוש", o: one(o, "gap") * (big ? 1 : 0) },
          { k: "dot", q: qs, p, o: one(o, "qs") }, { k: "dot", q: qd, p, o: one(o, "qd"), r: o.r, ring: o.ring },
          { k: "P", p, s: o.sub, v: n0(p), o: one(o, "line") },
          { k: "Q", q: qs, s: "s", v: n0(qs), o: one(o, "qs") * (big ? 1 : 0) },
          { k: "Q", q: qd, s: big ? "d" : "0", v: n0(qd), o: one(o, "qd") }],
      });
    },
    // The lecturer's tax graph.
    tax(o) {
      const m = pizza, t = o.tax == null ? 20 : o.tax, k = one(o, "shift"), S1 = (p) => m.S(p - t * k);
      const e = t < 0.05 ? { p: 30, q: 80 } : cross(m.D, (p) => m.S(p - t), 8 + t, 58), P2 = e.p - t, near = t < 6;
      return graph({
        id: o.id || "tx", maxQ: m.maxQ, maxP: m.maxP, hits: o.hits, alt: o.alt || "גרף המס: היצע חדש באדום, הכנסות הממשלה בכחול ופדיון היצרנים בשחור",
        items: [
          { k: "area", p: [0, P2], q: [0, e.q], c: "ink", dir: -1, g: one(o, "rev"), o: one(o, "areas"), hit: o.hits === "areas" && "rev", aria: "המלבן התחתון, השחור" },
          { k: "area", p: [P2, e.p], q: [0, e.q], c: "blue", dir: 1, g: one(o, "gov"), o: one(o, "areas"), hit: o.hits === "areas" && "gov", aria: "המלבן העליון, הכחול" },
          ...curves(m, o, R.pizza),
          { k: "h", p: 30, q: [0, 80], dash: 0, w: 2, o: one(o, "p0") * (near ? 0 : 1) }, { k: "v", q: 80, p: [30, 0], dash: 0, w: 2, o: one(o, "q0") * (near ? 0 : 1) },
          { k: "curve", f: S1, from: 5 + t * k, to: Math.min(57, 54 + t * k), c: "red", t: "S", s: "1", o: one(o, "s1"), dx: 6, dy: -4 },
          { k: "h", p: e.p, q: [e.q, 0], g: one(o, "p1") }, { k: "v", q: e.q, p: [e.p, 0], g: one(o, "q1") }, o.strong && { k: "v", q: e.q, p: [e.p, P2], g: one(o, "down"), w: 5, dash: 0 },
          { k: "h", p: P2, q: [e.q, 0], g: one(o, "p2") },
          { k: "dot", q: 80, p: 30, o: one(o, "e0"), hit: o.hits === "points" && "old", aria: "המפגש הישן, בין הביקוש להיצע הישן" },
          { k: "dot", q: e.q, p: P2, o: one(o, "e2"), ring: o.ring2, hit: o.hits === "points" && "down", aria: "הנקודה על ההיצע הישן, מתחת למפגש החדש" },
          { k: "dot", q: e.q, p: e.p, o: one(o, "e1"), r: 8, ring: o.ring1, hit: o.hits === "points" && "new", aria: "המפגש החדש, בין הביקוש להיצע החדש" },
          { k: "vgap", q: e.q, p: [P2, e.p], t: n0(t), o: one(o, "size") * (80 - e.q < 18 ? 0 : 1) },
          { k: "frame", p: [0, e.p], q: [0, e.q], o: o.all || 0 },
          o.money && { k: "text", q: e.q / 2, p: (e.p + P2) / 2, dy: 8, t: n0(t * e.q), c: "blue", o: one(o, "tGov"), size: 28 },
          o.money && { k: "text", q: e.q / 2, p: P2 / 2, dy: 8, t: n0(P2 * e.q), c: "ink", o: one(o, "tRev"), size: 28 },
          { k: "P", p: 30, s: "0", v: 30, o: one(o, "p0") * (near ? 0 : 1) }, { k: "Q", q: 80, s: "0", v: 80, o: one(o, "q0") * (80 - e.q < 9 ? 0 : 1) },
          { k: "P", p: e.p, s: "1", v: n0(e.p), n: o.blank ? "" : "צרכן", o: one(o, "lp1") }, { k: "P", p: P2, s: "2", v: n0(P2), n: o.blank ? "" : "יצרן", o: one(o, "lp2") * (near ? 0 : 1) },
          { k: "Q", q: e.q, s: "1", v: n0(e.q), o: one(o, "lq1") }],
      });
    },
    // The lecturer's black bread graph: maximum price in blue, producer price in red.
    bread(o) {
      const m = bread, cap = o.cap == null ? 8 : o.cap, q1 = m.D(cap), P2 = bisect((p) => m.S(p) - q1, 3, 20), sub = P2 - cap, k = one(o, "shift"), qs = m.S(cap);
      return graph({
        id: o.id || "br", maxQ: m.maxQ, maxP: m.maxP, hits: o.hits, alt: o.alt || "גרף הלחם השחור: הוצאות הצרכנים בכחול, הוצאות הממשלה באדום",
        items: [
          { k: "area", p: [0, cap], q: [0, q1], c: "blue", dir: -1, g: one(o, "cons"), o: one(o, "areas"), hit: o.hits === "areas" && "cons", aria: "המלבן התחתון, הכחול" },
          { k: "area", p: [cap, P2], q: [0, q1], c: "red", dir: 1, g: one(o, "gov"), o: one(o, "areas"), hit: o.hits === "areas" && "gov", aria: "המלבן העליון, האדום" },
          ...curves(m, o, R.bread),
          { k: "h", p: 10, q: [0, 100], w: 2, o: one(o, "p0") }, { k: "v", q: 100, p: [10, 0], w: 2, o: one(o, "q0") },
          { k: "curve", f: (p) => m.S(p + sub * k), from: Math.max(0.3, 3.6 - sub * k), to: 18.4 - sub * k, c: "red", t: "S", s: "1", o: one(o, "s1"), dx: 4, dy: -6 },
          { k: "h", p: cap, q: [0, q1], c: "blue", w: 2.8, g: one(o, "p1") },
          { k: "v", q: qs, p: [cap, 0], c: "blue", o: one(o, "qs") }, { k: "v", q: q1, p: [cap, 0], c: "blue", o: one(o, "q1") },
          { k: "v", q: q1, p: [cap, P2], c: "red", g: one(o, "up"), w: o.strong ? 5 : 2.4, dash: o.strong ? 0 : 1 }, { k: "h", p: P2, q: [q1, 0], c: "red", g: one(o, "p2") },
          { k: "gap", p: cap, q: [qs, q1], t: "עודף ביקוש", c: "blue", o: o.gap || 0 },
          { k: "dot", q: 100, p: 10, o: one(o, "e0"), hit: o.hits === "points" && "old", aria: "המפגש הישן, בין הביקוש להיצע הישן" },
          { k: "dot", q: qs, p: cap, c: "blue", o: o.hits ? 0 : one(o, "qs"), r: 5 },
          { k: "dot", q: q1, p: P2, c: "red", o: one(o, "e2"), ring: o.ring2, hit: o.hits === "points" && "up", aria: "הנקודה על ההיצע הישן, מעל המפגש החדש" },
          { k: "dot", q: q1, p: cap, c: "blue", o: one(o, "e1"), r: 8, ring: o.ring1, hit: o.hits === "points" && "new", aria: "המפגש החדש, בין הביקוש להיצע החדש" },
          { k: "vgap", q: q1, p: [cap, P2], t: `${n1(sub)}`, c: "red", o: one(o, "size") },
          { k: "frame", p: [0, P2], q: [0, q1], o: o.all || 0 },
          o.money && { k: "text", q: q1 / 2, p: (cap + P2) / 2, dy: 8, t: n0(sub * q1), c: "red", o: one(o, "tGov"), size: 28 },
          o.money && { k: "text", q: q1 / 2, p: cap / 2, dy: 8, t: n0(cap * q1), c: "blue", o: one(o, "tCons"), size: 28 },
          { k: "P", p: 10, s: "0", v: 10, o: one(o, "p0") * (10 - cap < 1.3 ? 0 : 1) }, { k: "Q", q: 100, s: "0", v: 100, o: one(o, "q0") * (q1 - 100 < 16 ? 0 : 1) },
          { k: "P", p: cap, s: "1", c: "blue", v: n1(cap), n: o.blank ? "" : "צרכן", o: one(o, "lp1") }, { k: "P", p: P2, s: "2", c: "red", v: n0(P2), n: o.blank ? "" : "יצרן", o: one(o, "lp2") },
          { k: "Q", q: qs, s: "s", c: "blue", v: n0(qs), o: one(o, "qs") * (100 - qs < 16 ? 0 : 1) }, { k: "Q", q: q1, s: "1", c: "blue", v: n0(q1), o: one(o, "lq1") }],
      });
    },
    // A fixed price, without moving any curve: maximum, minimum, or minimum wage.
    fixed(o) {
      const max = o.kind === "max", work = o.kind === "wage", m = max ? bread : eggs, p = o.price, qs = m.S(p), qd = m.D(p);
      const on = max ? p < m.P0 - 0.05 : p > m.P0 + 0.05, L = work ? "L" : "q";
      return graph({
        id: "fx", maxQ: m.maxQ, maxP: m.maxP, axes: work ? ["W", "L"] : ["P", "Q"], alt: "גרף של מחיר שהממשלה קובעת",
        items: [o.kind === "min" && on && { k: "area", p: [0, p], q: [qd, qs], c: "red", dir: 1 },
          ...curves(m, {}, { ...(max ? R.bread : R.eggs), plain: 1 }),
          { k: "h", p: m.P0, q: [0, m.q0], w: 1.8, c: "soft" },
          { k: "h", p, q: [0, m.maxQ * 0.98], c: "blue", w: 3, dash: 0 },
          on && { k: "v", q: qs, p: [p, 0], c: "blue" }, on && { k: "v", q: qd, p: [p, 0], c: "blue" },
          on && { k: "gap", p, q: [qs, qd], up: !max, t: max ? "עודף ביקוש" : work ? "אבטלה" : "עודף היצע", c: "blue" },
          { k: "dot", q: m.q0, p: m.P0 }, on && { k: "dot", q: qs, p, c: "blue" }, on && { k: "dot", q: qd, p, c: "blue" },
          { k: "P", t: work ? "W" : "P", p: m.P0, s: "0", v: m.P0, o: Math.abs(p - m.P0) < m.maxP * 0.065 ? 0 : 1 },
          { k: "P", t: work ? "W" : "P", p, s: "1", c: "blue", v: n1(p), n: max ? "מקס׳" : "מינ׳" },
          on ? { k: "Q", t: L, q: qs, s: "s", c: "blue", v: n0(qs) } : { k: "Q", t: L, q: m.q0, s: "0", v: m.q0 }, on && { k: "Q", t: L, q: qd, s: "d", c: "blue", v: n0(qd) }],
      });
    },
    // Spending before and after a price change, with a demand of a given elasticity.
    spend(o) {
      const D = (p) => 80 * (30 / p) ** o.eta, q = D(o.price);
      return graph({
        id: "sp", maxQ: 160, maxP: 60, alt: "הוצאות הצרכנים לפני ואחרי שינוי מחיר",
        items: [{ k: "area", p: [0, o.price], q: [0, q], c: "blue", dir: -1 }, { k: "frame", p: [0, 30], q: [0, 80], c: "soft" },
          { k: "curve", pts: Array.from({ length: 60 }, (_, n) => 14 + n * 0.72).map((p) => [D(p), p]).filter(([a]) => a < 152), t: "D" },
          { k: "dot", q, p: o.price, c: "blue", r: 9 },
          { k: "P", p: 30, s: "0", v: 30, o: Math.abs(o.price - 30) < 4 ? 0 : 1 }, { k: "P", p: o.price, s: "1", c: "blue", v: n0(o.price) },
          { k: "Q", q: 80, s: "0", v: 80, o: Math.abs(q - 80) < 13 ? 0 : 1 }, { k: "Q", q, s: "1", c: "blue", v: n0(q) }],
      });
    },
    // Who carries the tax. The three small graphs from the board use mini.
    burden(o) {
      const b = burden(0.5 / o.eta), d = 0.5 / o.eta, mini = o.mini, s = mini && o.eta !== 1 ? "ink" : "red";
      const D = [[Math.max(8, 80 - 28 / d), Math.min(58, 30 + 72 * d)], [Math.min(132, 80 + 28 / d), Math.max(2, 30 - 52 * d)]];
      return graph({
        id: o.id || "bu", maxQ: 140, maxP: 60, ...(mini ? { w: 300, h: 260, fs: 24, m: { l: 44, r: 30, t: 24, b: 44 } } : {}),
        alt: `חלוקת המס כשגמישות הביקוש היא ${n1(o.eta)}`,
        items: [{ k: "area", p: [b.P2, b.P1], q: [0, b.q1], c: "blue", dir: 1 },
          { k: "curve", pts: D, t: "D", dy: 6, dx: 6 }, { k: "curve", pts: [[30, 5], [128, 54]], t: "S", s: "0", dx: 5, dy: 8 }, { k: "curve", pts: [[24, 22], [94, 57]], c: s, t: "S", s: "1", dx: 5 },
          { k: "h", p: 30, q: [0, 80], dash: 0, w: 2.6 }, { k: "h", p: b.P1, q: [0, b.q1] }, { k: "h", p: b.P2, q: [0, b.q1] }, { k: "v", q: b.q1, p: [b.P1, mini ? b.P2 : 0] },
          { k: "dot", q: 80, p: 30 }, { k: "dot", q: b.q1, p: b.P1 }, { k: "dot", q: b.q1, p: b.P2, r: 5 },
          ...(mini ? [] : [
            { k: "text", q: b.q1 / 2, p: (30 + b.P1) / 2, dy: 7, t: `הצרכן ${n1(b.P1 - 30)}`, c: "blue", o: b.P1 - 30 < 3.6 ? 0 : 1 },
            { k: "text", q: b.q1 / 2, p: (30 + b.P2) / 2, dy: 7, t: `היצרן ${n1(30 - b.P2)}`, c: "blue", o: 30 - b.P2 < 3.6 ? 0 : 1 }]),
          { k: "P", p: 30, s: mini ? "" : "0", v: mini ? null : 30, o: mini ? 0 : 1 }, { k: "P", p: b.P1, s: "1", v: mini ? null : n0(b.P1), n: mini ? "" : "צרכן", o: b.P1 - 30 < 3.6 ? 0 : 1 }, { k: "P", p: b.P2, s: "2", v: mini ? null : n0(b.P2), n: mini ? "" : "יצרן", o: 30 - b.P2 < 3.6 ? 0 : 1 },
          !mini && { k: "Q", q: b.q1, s: "1", v: n0(b.q1), o: 80 - b.q1 < 10 ? 0 : 1 }, !mini && { k: "Q", q: 80, s: "0", v: 80 }],
      });
    },
    vat: () => graph({
      id: "vt", maxQ: 140, maxP: 60, alt: "מעמ: עקומת ההיצע מסתובבת ולא זזה במקביל",
      items: [...curves(pizza, {}, R.pizza), { k: "curve", f: (p) => pizza.S(p / 1.45), from: 6, to: 57, c: "red", t: "S", s: "1", dx: 4, dy: -6 }],
    }),
  };
  globalThis.GRAPH = { graph, scenes, INK, n0, n1 };
})();
