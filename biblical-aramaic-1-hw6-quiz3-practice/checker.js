(function (global) {
  const CANTILLATION_RE = /[\u0591-\u05AF\u05BD\u05BF\u05C0\u05C3-\u05C6]/g;
  const NIQQUD_RE = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/g;
  const INVISIBLE_RE = /[\u034F\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;
  const FINALS = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };

  // NFD מפרק תווים מורכבים מראש (למשל שׁ כתו אחד) לאות + סימנים
  function base(raw) {
    return String(raw || "").normalize("NFD").replace(INVISIBLE_RE, "").replace(CANTILLATION_RE, "");
  }

  function stripNiqqud(raw) {
    return base(raw)
      .replace(NIQQUD_RE, "")
      .replace(/["'״׳]/g, "")
      .replace(/[^\u05D0-\u05EA0-9]+/g, " ")
      .trim();
  }

  /* ---------- ארמית מנוקדת ---------- */

  function splitLetters(raw) {
    const s = base(raw).replace(/\u05C7/g, "\u05B8").replace(/[^\u05B0-\u05BC\u05C1\u05C2\u05D0-\u05EA ]/g, "");
    return (s.trim().replace(/\s+/g, " ").match(/[\u05D0-\u05EA ][\u05B0-\u05C2]*/g) || []).map((chunk) => ({
      letter: chunk[0],
      marks: [...new Set(chunk.slice(1))].sort()
    }));
  }

  function normalizeAramaic(raw) {
    return splitLetters(raw)
      .map(({ letter, marks }, i) => {
        let m = marks;
        // ש בלי נקודה נחשבת שׁ; דגש קל בראש מילה הוא רשות (תלוי במילה הקודמת)
        if (letter === "ש" && !m.includes("\u05C1") && !m.includes("\u05C2")) m = [...m, "\u05C1"].sort();
        if (i === 0 && "בגדכפת".includes(letter)) m = m.filter((c) => c !== "\u05BC");
        return letter + m.join("");
      })
      .join("");
  }

  // שם בניין: ניקוד שנכתב חייב להתאים, ניקוד שהושמט לא נפסל
  function binyanMatches(user, accepted) {
    const u = splitLetters(user);
    const a = splitLetters(accepted);
    const vowels = (x) => x.marks.filter((c) => c !== "\u05BC").join("");
    return (
      u.length === a.length &&
      u.every((x, i) => x.letter === a[i].letter && (!vowels(x) || !vowels(a[i]) || vowels(x) === vowels(a[i])))
    );
  }

  /* ---------- גוף, מין ומספר ---------- */

  const PERSON_TERMS = {
    נסתר: "3sm", נסתרת: "3sf", נסתרים: "3pm", נסתרות: "3pf",
    נוכח: "2sm", נוכחת: "2sf", נוכחים: "2pm", נוכחות: "2pf",
    מדבר: "1s_", מדברים: "1p_", אני: "1s_", אנחנו: "1p_", אנו: "1p_",
    הוא: "3sm", היא: "3sf", הם: "3pm", הן: "3pf", אתה: "2sm", את: "2sf", אתם: "2pm", אתן: "2pf",
    יחיד: "_s_", יחידה: "_sf", רבים: "_p_", רבות: "_pf", זכר: "__m", נקבה: "__f",
    ראשון: "1__", שני: "2__", שלישי: "3__", 1: "1__", 2: "2__", 3: "3__", גוף: "___"
  };

  function parsePerson(raw) {
    const out = ["_", "_", "_"];
    for (const word of stripNiqqud(raw).split(" ")) {
      const code = PERSON_TERMS[word];
      if (!code) return null;
      for (let i = 0; i < 3; i++) {
        if (code[i] === "_") continue;
        if (out[i] !== "_" && out[i] !== code[i]) return null;
        out[i] = code[i];
      }
    }
    return out;
  }

  function personMatches(user, canonical) {
    const u = parsePerson(user);
    const c = parsePerson(canonical);
    if (!u || u[1] === "_") return false;
    if ("12".includes(c[0]) && u[0] === "_") return false;
    if (c[2] === "f" && u[2] === "_") return false; // "רבים" אינו תשובה ל"רבות"
    if (c[0] === "_") c[0] = "3"; // בינוני: "נסתר" מתקבל כמו "יחיד"
    if (c[2] === "_") c[2] = "m";
    return u.every((v, i) => v === "_" || v === c[i]);
  }

  /* ---------- תרגום פסוק: יישור מילה-מילה מול כל הניסוחים האפשריים ----------
   * תבנית (ראו data.js):
   *   "מילה מילה"   רצף מילים.  א|ב = נרדפות.  (ו)א = אות רשות.  [ו]א = רשות שמופיעה בתשובה המוצגת.
   *   [ ... ]        אחת מהחלופות.   { seq: [...] } רצף.   { any: [...] } כל סדר שהוא.
   * התבנית נבנית כגרף, ומחפשים בו את המסלול הזול ביותר מול מה שנכתב. כך כל אי-התאמה
   * משויכת למילה מסוימת ולא למשפט כולו.
   */

  const squash = (s) => s.replace(/יי/g, "י").replace(/וו/g, "ו"); // כתיב מלא/חסר: שמיים/שמים, שוורים/שורים

  function compileWord(src) {
    const body = squash(src).replace(/[([]/g, "(?:").replace(/[)\]]/g, ")?");
    const forms = src.split("|").map((s) => s.replace(/\([^)]*\)/g, "").replace(/[[\]]/g, ""));
    return { re: new RegExp(`^(?:${body})$`), expected: forms[0], forms: forms.map(squash) };
  }

  function compilePattern(pattern) {
    const edges = []; // edges[node] = [{ to, word|null, cost }]
    const newNode = () => edges.push([]) - 1;
    const link = (from, to, word, cost) => edges[from].push({ to, word, cost: cost || 0 });

    function build(item, from) {
      if (typeof item === "string") {
        return item.split(" ").filter(Boolean).reduce((at, w) => {
          const to = newNode();
          link(at, to, compileWord(w));
          return to;
        }, from);
      }
      if (Array.isArray(item)) {
        const ends = item.map((option, i) => {
          const start = newNode();
          link(from, start, null, i * 0.001); // בתיקו מעדיפים את הניסוח הראשון
          return build(option, start);
        });
        const end = newNode();
        ends.forEach((e) => link(e, end, null));
        return end;
      }
      if (item.seq) return item.seq.reduce((at, part) => build(part, at), from);

      const parts = item.any;
      const full = (1 << parts.length) - 1;
      const at = [from];
      for (let mask = 1; mask <= full; mask++) at[mask] = newNode();
      for (let mask = 0; mask < full; mask++) {
        let skipped = 0;
        parts.forEach((part, i) => {
          if (mask & (1 << i)) return;
          link(build(part, at[mask]), at[mask | (1 << i)], null, skipped++ * 0.002);
        });
      }
      return at[full];
    }

    const start = newNode();
    const end = build(pattern, start);

    const order = [];
    const seen = new Set();
    (function visit(n) {
      seen.add(n);
      edges[n].forEach((e) => seen.has(e.to) || visit(e.to));
      order.unshift(n);
    })(start);
    return { edges, order, start, end };
  }

  function distance(a, b) {
    let row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) {
        next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      row = next;
    }
    return row[b.length];
  }

  // "לבדוק/לחפש" הוא אסימון אחד, וכל חלק בו צריך להיות נכון
  function tokenize(raw) {
    return (base(raw).replace(/\s*[\/\\]\s*/g, "/").match(/[^\s,.;:!?()\[\]\u05BE–—-]+/g) || [])
      .map((text) => ({ text, options: text.split("/").map((p) => squash(stripNiqqud(p))).filter(Boolean) }))
      .filter((t) => t.options.length);
  }

  function substitutionCost(token, word) {
    const close = token.options.some((o) =>
      word.forms.some((f) => distance(o, f) <= Math.max(o.length, f.length) * 0.4)
    );
    return close ? 1 : 1.5;
  }

  const graphs = new Map();

  function alignVerse(raw, pattern) {
    if (!graphs.has(pattern)) graphs.set(pattern, compilePattern(pattern));
    const { edges, order, start, end } = graphs.get(pattern);
    const tokens = tokenize(raw);
    const best = tokens.concat(null).map(() => new Array(edges.length).fill(null));
    best[0][start] = { cost: 0 };

    const relax = (i, n, cost, prev, part) => {
      if (!best[i][n] || cost < best[i][n].cost - 1e-9) best[i][n] = { cost, prev, part };
    };

    for (let i = 0; i <= tokens.length; i++) {
      const token = tokens[i];
      for (const n of order) {
        const cur = best[i][n];
        if (!cur) continue;
        if (token) {
          const isObjectMarker = token.options[0] === "את"; // מילת היחס "את" היא רשות בכל מקום
          relax(i + 1, n, cur.cost + (isObjectMarker ? 0 : 1), cur, {
            kind: isObjectMarker ? "ok" : "extra",
            text: token.text
          });
        }
        for (const { to, word, cost } of edges[n]) {
          if (!word) {
            relax(i, to, cur.cost + cost, cur, null);
            continue;
          }
          relax(i, to, cur.cost + 1, cur, { kind: "missing", expected: word.expected });
          if (!token) continue;
          if (token.options.every((o) => word.re.test(o))) {
            relax(i + 1, to, cur.cost, cur, { kind: "ok", text: token.text });
          } else {
            relax(i + 1, to, cur.cost + substitutionCost(token, word), cur, {
              kind: "wrong",
              text: token.text,
              expected: word.expected
            });
          }
        }
      }
    }

    const parts = [];
    for (let s = best[tokens.length][end]; s; s = s.prev) if (s.part) parts.unshift(s.part);
    return parts;
  }

  /* ---------- בדיקת שדה ---------- */

  const RULES = {
    aramaic: (v, spec) => spec.accepted.some((a) => normalizeAramaic(a) === normalizeAramaic(v)),
    root: (v, spec) => {
      const norm = (s) => stripNiqqud(s).replace(/ /g, "").replace(/[ךםןףץ]/g, (c) => FINALS[c]);
      return spec.accepted.some((a) => norm(a) === norm(v));
    },
    binyan: (v, spec) => {
      const name = base(v).replace(/^\s*ב[\u05B0-\u05BC]*נ[\u05B0-\u05BC]*י[\u05B0-\u05BC]*י?[\u05B0-\u05BC]*ן\s+/, "");
      return spec.accepted.some((a) => binyanMatches(name, a));
    },
    tense: (v, spec) => spec.accepted.some((a) => stripNiqqud(a) === stripNiqqud(v)),
    person: (v, spec) => personMatches(v, spec.canonical),
    verbTrans: (v, spec) => {
      const accepted = spec.accepted.map((a) => squash(stripNiqqud(a)));
      const parts = v
        .replace(/\([^)]*\)/g, " ")
        .split(/[\/\\,;]/)
        .map((p) => squash(stripNiqqud(p)).replace(/^(הוא|הם|אתה) /, ""))
        .filter(Boolean);
      return parts.length > 0 && parts.every((p) => accepted.includes(p) || accepted.includes(p.replace(/^ו/, "")));
    }
  };
  RULES.aramaicStrict = RULES.aramaic;

  function checkField(fieldId, rawValue) {
    const spec = global.ANSWER_KEY[fieldId];
    if (!spec || spec.type === "open") return { status: "none" };

    const value = (rawValue || "").trim();

    if (spec.optionalEmpty) {
      if (!value) return { status: "skip" };
      const ok = /^[-–—]+$/.test(value) || spec.accepted.some((a) => a && stripNiqqud(a) === stripNiqqud(value) && stripNiqqud(value));
      return { status: ok ? "correct" : "wrong" };
    }

    if (!value) return { status: "empty" };

    if (spec.type === "verse") {
      const parts = alignVerse(value, spec.pattern);
      return { status: parts.every((p) => p.kind === "ok") ? "correct" : "wrong", parts };
    }

    return { status: RULES[spec.type](value, spec) ? "correct" : "wrong" };
  }

  global.AramaicChecker = { checkField, normalizeAramaic };
})(window);
