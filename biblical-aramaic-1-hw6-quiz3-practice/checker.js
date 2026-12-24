(function (global) {
  const HEBREW_NIQQUD_RE = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/g;
  const STRIP_CANTILLATION_RE = /[\u0591-\u05AF\u05BD\u05BF\u05C0\u05C3-\u05C6]/g;
  const COMBINING_MARK_RE = /[\u05B0-\u05BC\u05C1\u05C2\u05C7]/;

  function normalizeAramaic(raw) {
    if (!raw) return "";
    let s = String(raw).trim();
    // Strip cantillation, meteg, rafe, sof pasuq, punctuation
    s = s.replace(STRIP_CANTILLATION_RE, "");
    s = s.replace(/[!?.״׳"'־\-–—]/g, "");
    // Normalize qamatz qatan (\u05C7) to standard qamatz (\u05B8)
    s = s.replace(/\u05C7/g, "\u05B8");
    // Normalize final whitespace
    s = s.replace(/\s+/g, " ").trim();

    // Canonicalize combining mark order per base character
    let out = "";
    let i = 0;
    while (i < s.length) {
      const base = s[i];
      i++;
      const marks = [];
      while (i < s.length && COMBINING_MARK_RE.test(s[i])) {
        marks.push(s[i]);
        i++;
      }
      marks.sort((a, b) => a.charCodeAt(0) - b.charCodeAt(0));
      out += base + marks.join("");
    }
    return out;
  }

  function stripNiqqud(raw) {
    if (!raw) return "";
    return String(raw)
      .replace(STRIP_CANTILLATION_RE, "")
      .replace(HEBREW_NIQQUD_RE, "")
      .replace(/["'״׳,\.\-־–—!?:;()]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function normalizeRoot(raw) {
    return stripNiqqud(raw).replace(/\s+/g, "");
  }

  function normalizePlainTerm(raw) {
    return stripNiqqud(raw).replace(/\s+/g, " ").trim();
  }

  function tokenizeVerse(raw) {
    if (!raw) return [];
    const cleaned = String(raw)
      .replace(STRIP_CANTILLATION_RE, "")
      .replace(HEBREW_NIQQUD_RE, "")
      .replace(/["'״׳,\.\-־–—!?:;()\/\\]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return cleaned ? cleaned.split(" ") : [];
  }

  function matchVerseGroups(tokens, requiredGroups, forbiddenTokens) {
    if (tokens.length === 0) return false;

    if (forbiddenTokens && forbiddenTokens.some((bad) => tokens.includes(bad))) {
      return false;
    }

    const used = new Array(tokens.length).fill(false);

    // Build candidate token-index spans for each group
    const candidatesPerGroup = requiredGroups.map((group) => {
      const spans = [];
      for (const option of group) {
        const parts = option.split(" ");
        if (parts.length === 1) {
          for (let i = 0; i < tokens.length; i++) {
            if (tokens[i] === parts[0]) {
              spans.push([i]);
            }
          }
        } else {
          for (let i = 0; i <= tokens.length - parts.length; i++) {
            let match = true;
            for (let j = 0; j < parts.length; j++) {
              if (tokens[i + j] !== parts[j]) {
                match = false;
                break;
              }
            }
            if (match) {
              const span = [];
              for (let j = 0; j < parts.length; j++) span.push(i + j);
              spans.push(span);
            }
          }
        }
      }
      return spans;
    });

    // Fail fast if any group has zero candidate matches, and match most constrained groups first
    if (candidatesPerGroup.some((spans) => spans.length === 0)) {
      return false;
    }
    candidatesPerGroup.sort((a, b) => a.length - b.length);

    function backtrack(idx) {
      if (idx === candidatesPerGroup.length) return true;
      for (const span of candidatesPerGroup[idx]) {
        if (span.some((pos) => used[pos])) continue;
        for (const pos of span) used[pos] = true;
        if (backtrack(idx + 1)) return true;
        for (const pos of span) used[pos] = false;
      }
      return false;
    }

    return backtrack(0);
  }

  function checkField(fieldId, rawValue) {
    const spec = global.ANSWER_KEY[fieldId];
    if (!spec) {
      return { status: "none" };
    }

    const trimmed = (rawValue || "").trim();

    if (spec.optionalEmpty) {
      if (trimmed === "") {
        return { status: "skip" };
      }
      const norm = normalizePlainTerm(trimmed);
      const okSet = spec.accepted.map((a) => normalizePlainTerm(a));
      if (okSet.includes(norm) || trimmed === "-" || trimmed === "—") {
        return { status: "correct" };
      }
      return { status: "wrong" };
    }

    if (trimmed === "") {
      return { status: "empty" };
    }

    if (spec.type === "aramaic" || spec.type === "aramaicStrict") {
      const normUser = normalizeAramaic(trimmed);
      const isOk = spec.accepted.some((ans) => normalizeAramaic(ans) === normUser);
      return { status: isOk ? "correct" : "wrong" };
    }

    if (spec.type === "root") {
      const normUser = normalizeRoot(trimmed);
      const isOk = spec.accepted.some((ans) => normalizeRoot(ans) === normUser);
      return { status: isOk ? "correct" : "wrong" };
    }

    if (spec.type === "binyan" || spec.type === "tense" || spec.type === "person") {
      const normUser = normalizePlainTerm(trimmed);
      const isOk = spec.accepted.some((ans) => normalizePlainTerm(ans) === normUser);
      return { status: isOk ? "correct" : "wrong" };
    }

    if (spec.type === "verbTrans") {
      const parts = trimmed
        .split(/[\/,;]/)
        .map((p) => normalizePlainTerm(p))
        .filter(Boolean);
      const acceptedNorms = spec.accepted.map((a) => normalizePlainTerm(a));
      const isOk = parts.some((p) =>
        acceptedNorms.some(
          (acc) =>
            p === acc ||
            p.startsWith(acc + " ") ||
            p.includes(" " + acc)
        )
      );
      return { status: isOk ? "correct" : "wrong" };
    }

    if (spec.type === "verse") {
      const tokens = tokenizeVerse(trimmed);
      const isOk = matchVerseGroups(tokens, spec.requiredGroups, spec.forbiddenTokens);
      return { status: isOk ? "correct" : "wrong" };
    }

    return { status: "wrong" };
  }

  global.AramaicChecker = {
    checkField,
    normalizeAramaic
  };
})(window);
