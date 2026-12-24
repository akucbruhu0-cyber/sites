(function () {
  const STORAGE_KEY = "biblical_aramaic_practice_v1";

  const NIQQUD_MARKS = [
    { char: "\u05B8", preview: "בָּ", label: "קמץ" },
    { char: "\u05B7", preview: "בַּ", label: "פתח" },
    { char: "\u05B5", preview: "בֵּ", label: "צירי" },
    { char: "\u05B6", preview: "בֶּ", label: "סגול" },
    { char: "\u05B4", preview: "בִּ", label: "חיריק" },
    { char: "\u05B9", preview: "בֹ", label: "חולם" },
    { char: "\u05BB", preview: "בֻּ", label: "קובוץ" },
    { char: "\u05B0", preview: "בְּ", label: "שווא" },
    { char: "\u05B2", preview: "אֲ", label: "ח.פתח" },
    { char: "\u05B3", preview: "אֳ", label: "ח.קמץ" },
    { char: "\u05B1", preview: "אֱ", label: "ח.סגול" },
    { char: "\u05BC", preview: "בּ", label: "דגש/וּ" },
    { char: "\u05C1", preview: "שׁ", label: "שׁ" },
    { char: "\u05C2", preview: "שׂ", label: "שׂ" }
  ];

  const COMBINING_RE = /[\u0591-\u05C7]/;
  const ZOOM_MIN = 0.5;
  const ZOOM_MAX = 2.5;
  const ZOOM_STEP = 0.1;

  let state = loadState();
  const urlDoc = new URLSearchParams(window.location.search).get("doc");
  let currentDoc = (urlDoc === "hw6" || urlDoc === "quiz3") ? urlDoc : (state.activeDoc || "hw6");
  let currentZoom = clampZoom(state.zoom || 1);
  let isRevealed = false;
  let lastFocusedInput = null;

  const zoomViewportEl = document.getElementById("zoom-viewport");
  const containerEl = document.getElementById("worksheet-container");
  const scoreEl = document.getElementById("score-summary");
  const btnReveal = document.getElementById("btn-reveal");
  const btnCheck = document.getElementById("btn-check");
  const btnClear = document.getElementById("btn-clear");
  const btnExportTop = document.getElementById("btn-export-top");
  const btnExportBottom = document.getElementById("btn-export-bottom");
  const btnZoomOut = document.getElementById("btn-zoom-out");
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomReset = document.getElementById("btn-zoom-reset");
  const tabButtons = document.querySelectorAll(".doc-tab");

  function clampZoom(z) {
    return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Number(z) || 1));
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          activeDoc: parsed.activeDoc || "hw6",
          zoom: parsed.zoom || 1,
          values: parsed.values || {}
        };
      }
    } catch (_) {
      // ignore storage errors
    }
    return { activeDoc: "hw6", zoom: 1, values: {} };
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          activeDoc: currentDoc,
          zoom: currentZoom,
          values: state.values
        })
      );
    } catch (_) {
      // ignore storage errors
    }
  }

  function getValue(id) {
    return state.values[id] || "";
  }

  function setValue(id, val) {
    state.values[id] = val;
    saveState();
  }

  /* ---------- Niqqud Dock ---------- */

  function renderNiqqudDock() {
    const keysHost = document.getElementById("niqqud-keys");
    keysHost.innerHTML = "";
    NIQQUD_MARKS.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "niqqud-key";
      btn.title = item.label;
      btn.innerHTML = `<span>${item.preview}</span><small>${item.label}</small>`;
      btn.addEventListener("mousedown", (e) => e.preventDefault());
      btn.addEventListener("click", () => insertAtCursor(item.char));
      keysHost.appendChild(btn);
    });

    const stripBtn = document.getElementById("btn-strip-last-mark");
    stripBtn.addEventListener("mousedown", (e) => e.preventDefault());
    stripBtn.addEventListener("click", stripLastCombiningMark);
  }

  function insertAtCursor(mark) {
    const el = lastFocusedInput;
    if (!el || !document.body.contains(el)) return;
    el.focus();
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const before = el.value.slice(0, start);
    const after = el.value.slice(end);
    el.value = before + mark + after;
    const newPos = start + mark.length;
    el.setSelectionRange(newPos, newPos);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }

  function stripLastCombiningMark() {
    const el = lastFocusedInput;
    if (!el || !document.body.contains(el)) return;
    el.focus();
    const pos = el.selectionStart ?? el.value.length;
    if (pos === 0) return;
    const before = el.value.slice(0, pos);
    const after = el.value.slice(pos);
    if (COMBINING_RE.test(before[before.length - 1])) {
      el.value = before.slice(0, -1) + after;
      el.setSelectionRange(pos - 1, pos - 1);
      el.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  /* ---------- Render Helpers ---------- */

  function createFieldInput(id, options = {}) {
    const wrap = document.createElement("div");
    wrap.className = "field-wrap";

    const input = document.createElement("input");
    input.type = "text";
    input.className = options.className || "cell-input";
    input.id = id;
    input.dataset.fieldId = id;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.dir = "auto";
    input.value = getValue(id);

    if (options.ariaLabel) {
      input.setAttribute("aria-label", options.ariaLabel);
    }

    input.addEventListener("focus", () => {
      lastFocusedInput = input;
    });

    input.addEventListener("input", () => {
      setValue(id, input.value);
      clearFieldCheckState(input);
    });

    wrap.appendChild(input);

    if (options.includeRevealBadge !== false) {
      const badge = document.createElement("span");
      badge.className = "reveal-badge" + (options.sansReveal ? " is-sans" : "");
      badge.dataset.revealFor = id;
      badge.hidden = true;
      wrap.appendChild(badge);
    }

    return wrap;
  }

  function renderVerbTable(verbs) {
    const table = document.createElement("table");
    table.className = "hw-table verb-table";
    table.innerHTML = `
      <colgroup>
        <col class="col-word">
        <col class="col-root">
        <col class="col-binyan">
        <col class="col-tense">
        <col class="col-person">
        <col class="col-trans">
      </colgroup>
      <thead>
        <tr>
          <th></th>
          <th>שורש</th>
          <th>בניין</th>
          <th>זמן</th>
          <th>גוף</th>
          <th>תרגום</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;
    const tbody = table.querySelector("tbody");

    verbs.forEach((v) => {
      const tr = document.createElement("tr");

      const wordTd = document.createElement("td");
      wordTd.className = "word-cell";
      wordTd.textContent = v.word;
      tr.appendChild(wordTd);

      const cols = [
        { suffix: "root", label: `${v.word} - שורש` },
        { suffix: "binyan", label: `${v.word} - בניין` },
        { suffix: "tense", label: `${v.word} - זמן` },
        { suffix: "person", label: `${v.word} - גוף` },
        { suffix: "trans", label: `${v.word} - תרגום` }
      ];

      cols.forEach((col) => {
        const td = document.createElement("td");
        td.appendChild(
          createFieldInput(`${v.id}_${col.suffix}`, {
            ariaLabel: col.label,
            sansReveal: true
          })
        );
        tr.appendChild(td);
      });

      tbody.appendChild(tr);
    });

    return table;
  }

  function renderNounTable(nounGroups) {
    const table = document.createElement("table");
    table.className = "hw-table noun-table";
    table.innerHTML = `
      <colgroup>
        <col><col><col><col>
      </colgroup>
      <tbody></tbody>
    `;
    const tbody = table.querySelector("tbody");

    nounGroups.forEach((group) => {
      if (group.showHeader) {
        const headRow = document.createElement("tr");
        headRow.innerHTML = `
          <th class="${group.nounClass}">${group.noun}</th>
          <th>נפרד</th>
          <th>נסמך</th>
          <th>מיודע</th>
        `;
        tbody.appendChild(headRow);
      }

      group.rows.forEach((row) => {
        const tr = document.createElement("tr");

        const labelTd = document.createElement("td");
        labelTd.className = "row-label";
        labelTd.textContent = row.label;
        tr.appendChild(labelTd);

        // נפרד
        const nifradTd = document.createElement("td");
        if (row.prefillNifrad) {
          nifradTd.className = "prefilled-cell";
          nifradTd.textContent = row.prefillNifrad;
        } else {
          nifradTd.appendChild(
            createFieldInput(`${row.idPrefix}_nifrad`, {
              ariaLabel: `${group.noun} ${row.label} נפרד`
            })
          );
        }
        tr.appendChild(nifradTd);

        // נסמך
        const nismachTd = document.createElement("td");
        nismachTd.appendChild(
          createFieldInput(`${row.idPrefix}_nismach`, {
            ariaLabel: `${group.noun} ${row.label} נסמך`
          })
        );
        tr.appendChild(nismachTd);

        // מיודע
        const meyudaTd = document.createElement("td");
        meyudaTd.appendChild(
          createFieldInput(`${row.idPrefix}_meyuda`, {
            ariaLabel: `${group.noun} ${row.label} מיודע`
          })
        );
        tr.appendChild(meyudaTd);

        tbody.appendChild(tr);
      });
    });

    return table;
  }

  function renderQuestionBlock(block) {
    const section = document.createElement("section");
    section.className = "question-block";

    const verse = document.createElement("p");
    verse.className = "verse-line";
    verse.innerHTML = `<span class="verse-num">${block.num}</span> ${block.verseHtml}`;
    section.appendChild(verse);

    const transWrap = document.createElement("div");
    transWrap.className = "translation-lines field-wrap";

    const textarea = document.createElement("textarea");
    textarea.className = "translation-textarea";
    textarea.id = block.translationId;
    textarea.dataset.fieldId = block.translationId;
    textarea.rows = 2;
    textarea.dir = "auto";
    textarea.spellcheck = false;
    textarea.setAttribute("aria-label", `תרגום פסוק ${block.num}`);
    textarea.value = getValue(block.translationId);

    const mirror = document.createElement("div");
    mirror.className = "translation-print-mirror";
    mirror.textContent = textarea.value;

    textarea.addEventListener("focus", () => {
      lastFocusedInput = textarea;
    });

    textarea.addEventListener("input", () => {
      setValue(block.translationId, textarea.value);
      mirror.textContent = textarea.value;
      clearFieldCheckState(textarea);
      autoResizeTextarea(textarea);
    });

    transWrap.appendChild(textarea);
    transWrap.appendChild(mirror);

    const rule1 = document.createElement("span");
    rule1.className = "trans-rule trans-rule-1";
    rule1.setAttribute("aria-hidden", "true");
    const rule2 = document.createElement("span");
    rule2.className = "trans-rule trans-rule-2";
    rule2.setAttribute("aria-hidden", "true");
    transWrap.appendChild(rule1);
    transWrap.appendChild(rule2);

    const transBadge = document.createElement("span");
    transBadge.className = "reveal-badge is-sans";
    transBadge.dataset.revealFor = block.translationId;
    transBadge.hidden = true;
    transWrap.appendChild(transBadge);

    const feedback = document.createElement("div");
    feedback.className = "verse-feedback";
    feedback.dataset.feedbackFor = block.translationId;
    feedback.hidden = true;
    transWrap.appendChild(feedback);

    section.appendChild(transWrap);
    section.appendChild(renderVerbTable(block.verbs));
    if (block.nounGroups && block.nounGroups.length > 0) {
      section.appendChild(renderNounTable(block.nounGroups));
    }

    return section;
  }

  function autoResizeTextarea(ta) {
    ta.style.height = "auto";
    ta.style.height = Math.max(58, ta.scrollHeight) + "px";
  }

  function renderHW6() {
    const doc = window.WORKSHEET_DATA.hw6;
    containerEl.innerHTML = "";

    doc.pages.forEach((pageData) => {
      const pageEl = document.createElement("article");
      pageEl.className = "sheet-page";

      const bodyEl = document.createElement("div");
      bodyEl.className = "page-body";

      if (pageData.hasHeader) {
        const header = document.createElement("header");
        header.className = "doc-header";
        header.innerHTML = `
          <p class="doc-title-main">ארמית מקראית (תשפ"ז)</p>
          <p class="doc-subtitle">החוג ללשון העברית, אונ' בר-אילן</p>
          <p class="doc-subtitle">ד"ר אוהד אבודרהם</p>
          <p class="doc-subtitle">22.12.2026</p>
          <p class="doc-assignment-title">נטיית הפועל: תרגול בית ו</p>
        `;
        bodyEl.appendChild(header);

        const instr = document.createElement("p");
        instr.className = "doc-instruction";
        instr.textContent = "תרגמו לעברית והשלימו את המשבצות החסרות בטבלאות המצורפות:";
        bodyEl.appendChild(instr);
      }

      pageData.blocks.forEach((block) => {
        if (block.type === "nounContinuation") {
          bodyEl.appendChild(renderNounTable(block.nounGroups));
        } else if (block.type === "question") {
          bodyEl.appendChild(renderQuestionBlock(block));
        }
      });

      if (pageData.hasClosingWish) {
        const wish = document.createElement("p");
        wish.className = "closing-wish";
        wish.textContent = "בהצלחה!";
        bodyEl.appendChild(wish);
      }

      pageEl.appendChild(bodyEl);

      const footerEl = document.createElement("footer");
      footerEl.className = "page-footer";

      if (pageData.footnote) {
        const sep = document.createElement("div");
        sep.className = "footnote-sep";
        footerEl.appendChild(sep);

        const fn = document.createElement("p");
        fn.className = "footnote-text";
        fn.innerHTML = `<sup>${pageData.footnote.num}</sup> ${pageData.footnote.html}`;
        footerEl.appendChild(fn);
      }

      const pgNum = document.createElement("div");
      pgNum.className = "page-number";
      pgNum.textContent = String(pageData.pageNumber);
      footerEl.appendChild(pgNum);

      pageEl.appendChild(footerEl);
      containerEl.appendChild(pageEl);
    });

    containerEl.querySelectorAll(".translation-textarea").forEach(autoResizeTextarea);
  }

  function renderQuiz3() {
    const doc = window.WORKSHEET_DATA.quiz3;
    containerEl.innerHTML = "";

    const pageEl = document.createElement("article");
    pageEl.className = "sheet-page quiz-page";

    const bodyEl = document.createElement("div");
    bodyEl.className = "page-body";

    bodyEl.innerHTML = `
      <header class="quiz-header">
        <p class="quiz-course">ארמית מקראית (תשפ"ז)</p>
        <p class="quiz-title">בוחן ג (<span class="red-word">דוגמה</span>)</p>
      </header>
      <div class="quiz-name-row">
        <span>שם פרטי ושם משפחה:</span>
        <span class="quiz-name-field">
          <input type="text" id="quiz3_student_name" class="quiz-name-input" autocomplete="name" dir="auto" aria-label="שם פרטי ושם משפחה">
          <span>.</span>
        </span>
      </div>
      <p class="quiz-topic">בניין קל, גזרת השלמים</p>
      <p class="quiz-instruction">תרגמו לארמית ונקדו בהתאם:</p>
    `;

    const nameInput = bodyEl.querySelector("#quiz3_student_name");
    nameInput.value = getValue("quiz3_student_name");
    nameInput.addEventListener("focus", () => {
      lastFocusedInput = nameInput;
    });
    nameInput.addEventListener("input", () => {
      setValue("quiz3_student_name", nameInput.value);
    });

    const listEl = document.createElement("div");
    listEl.className = "quiz-list";

    doc.items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "quiz-item";

      const promptEl = document.createElement("span");
      promptEl.className = "quiz-prompt";
      promptEl.textContent = `${item.num} ${item.prompt}`;

      const eqEl = document.createElement("span");
      eqEl.className = "quiz-eq";
      eqEl.textContent = "=";

      const ansWrap = document.createElement("div");
      ansWrap.className = "quiz-answer-wrap";

      const input = document.createElement("input");
      input.type = "text";
      input.className = "quiz-input";
      input.id = item.id;
      input.dataset.fieldId = item.id;
      input.autocomplete = "off";
      input.spellcheck = false;
      input.dir = "auto";
      input.setAttribute("aria-label", `${item.num} ${item.prompt}`);
      input.value = getValue(item.id);

      input.addEventListener("focus", () => {
        lastFocusedInput = input;
      });
      input.addEventListener("input", () => {
        setValue(item.id, input.value);
        clearFieldCheckState(input);
      });

      const dot = document.createElement("span");
      dot.className = "quiz-dot";
      dot.textContent = ".";

      ansWrap.appendChild(input);
      ansWrap.appendChild(dot);

      const revealInline = document.createElement("span");
      revealInline.className = "quiz-reveal-inline";
      revealInline.dataset.revealFor = item.id;
      revealInline.hidden = true;

      row.appendChild(promptEl);
      row.appendChild(eqEl);
      row.appendChild(ansWrap);
      row.appendChild(revealInline);
      listEl.appendChild(row);
    });

    bodyEl.appendChild(listEl);

    const wish = document.createElement("p");
    wish.className = "closing-wish";
    wish.textContent = "בהצלחה!";
    bodyEl.appendChild(wish);

    pageEl.appendChild(bodyEl);
    containerEl.appendChild(pageEl);
  }

  /* ---------- Checking & Revealing ---------- */

  function clearFieldCheckState(el) {
    el.classList.remove("is-correct", "is-wrong", "is-empty");
    const feedback = containerEl.querySelector(`[data-feedback-for="${el.dataset.fieldId}"]`);
    if (feedback) {
      feedback.hidden = true;
      feedback.replaceChildren();
    }
  }

  // מציג את התרגום שנכתב, ומסמן בו רק את המילים הבעייתיות.
  // התיקון עצמו (.vw-fix) נחשף רק עם "חשוף תשובות נכונות".
  function renderVerseFeedback(id, parts) {
    const host = containerEl.querySelector(`[data-feedback-for="${id}"]`);
    if (!host || !parts) return;

    const LABELS = { wrong: "תרגום שגוי", extra: "מילה מיותרת", missing: "חסרה מילה" };
    const line = document.createElement("p");
    line.className = "vw-line";

    // מילים חסרות רצופות מוצגות כסימן אחד
    const items = [];
    parts.forEach((p) => {
      const last = items[items.length - 1];
      if (p.kind === "missing" && last && last.kind === "missing") {
        last.expected += " " + p.expected;
        last.count++;
      } else {
        items.push({ ...p, count: 1 });
      }
    });

    items.forEach((p) => {
      const word = document.createElement(p.kind === "ok" ? "span" : "mark");
      word.className = `vw vw-${p.kind}`;
      word.textContent = p.kind === "missing" ? (p.count > 1 ? `חסרות ${p.count} מילים` : "חסרה מילה") : p.text;
      if (p.kind !== "ok") {
        word.title = LABELS[p.kind];
        if (p.kind !== "missing") word.setAttribute("aria-label", `${p.text}: ${LABELS[p.kind]}`);
        if (p.expected) {
          const fix = document.createElement("span");
          fix.className = "vw-fix";
          fix.textContent = p.expected;
          fix.hidden = !isRevealed;
          word.appendChild(fix);
        }
      }
      line.append(word, " ");
    });

    const count = (kind) => parts.filter((p) => p.kind === kind).length;
    const summary = document.createElement("p");
    summary.className = "vw-summary";
    summary.textContent = [
      [count("wrong"), "לתיקון"],
      [count("extra"), "מיותרות"],
      [count("missing"), "חסרות"]
    ]
      .filter(([n]) => n)
      .map(([n, label]) => `${label}: ${n}`)
      .join(" · ");

    host.replaceChildren(line, summary);
    host.hidden = false;
  }

  function clearAllCheckStates() {
    containerEl.querySelectorAll("[data-field-id]").forEach(clearFieldCheckState);
    scoreEl.hidden = true;
    scoreEl.classList.remove("all-good");
  }

  function checkCurrentDoc() {
    const fields = containerEl.querySelectorAll("[data-field-id]");
    let correctCount = 0;
    let totalCount = 0;

    fields.forEach((el) => {
      const id = el.dataset.fieldId;
      const result = window.AramaicChecker.checkField(id, el.value);
      clearFieldCheckState(el);

      if (result.status === "skip" || result.status === "none") {
        return;
      }

      totalCount++;
      if (result.status === "correct") {
        correctCount++;
        el.classList.add("is-correct");
      } else if (result.status === "empty") {
        el.classList.add("is-empty");
      } else {
        el.classList.add("is-wrong");
        renderVerseFeedback(id, result.parts);
      }
    });

    scoreEl.hidden = false;
    scoreEl.textContent = `תוצאה: ${correctCount} מתוך ${totalCount} נכונות`;
    scoreEl.classList.toggle("all-good", totalCount > 0 && correctCount === totalCount);
  }

  function applyRevealState() {
    btnReveal.setAttribute("aria-pressed", String(isRevealed));
    btnReveal.textContent = isRevealed ? "הסתר תשובות נכונות" : "חשוף תשובות נכונות";

    containerEl.querySelectorAll(".vw-fix").forEach((fix) => {
      fix.hidden = !isRevealed;
    });

    const badges = containerEl.querySelectorAll("[data-reveal-for]");
    badges.forEach((badge) => {
      const id = badge.dataset.revealFor;
      const spec = window.ANSWER_KEY[id];
      if (!spec || !isRevealed) {
        badge.hidden = true;
        badge.textContent = "";
      } else {
        badge.textContent = spec.canonical;
        badge.hidden = false;
      }
    });
  }

  /* ---------- Navigation & Events ---------- */

  function renderCurrentDoc() {
    isRevealed = false;
    lastFocusedInput = null;
    clearAllCheckStates();

    tabButtons.forEach((tab) => {
      const active = tab.dataset.doc === currentDoc;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });

    if (currentDoc === "hw6") {
      renderHW6();
    } else {
      renderQuiz3();
    }
    applyRevealState();
  }

  tabButtons.forEach((tab) => {
    tab.addEventListener("click", () => {
      const targetDoc = tab.dataset.doc;
      if (targetDoc && targetDoc !== currentDoc) {
        currentDoc = targetDoc;
        saveState();
        renderCurrentDoc();
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    });
  });

  btnCheck.addEventListener("click", checkCurrentDoc);

  btnReveal.addEventListener("click", () => {
    isRevealed = !isRevealed;
    applyRevealState();
  });

  btnClear.addEventListener("click", () => {
    const prefix = currentDoc === "hw6" ? "hw6_" : "quiz3_";
    Object.keys(state.values).forEach((k) => {
      if (k.startsWith(prefix)) {
        delete state.values[k];
      }
    });
    saveState();
    renderCurrentDoc();
  });

  function handleExportPDF() {
    window.print();
  }

  btnExportTop.addEventListener("click", handleExportPDF);
  btnExportBottom.addEventListener("click", handleExportPDF);

  /* ---------- Zoom & Trackpad / Touch Pinch ---------- */

  function applyZoom(nextZoom, anchorClientY) {
    const prevZoom = currentZoom;
    const clamped = Math.round(clampZoom(nextZoom) * 1000) / 1000;
    currentZoom = clamped;
    containerEl.style.zoom = String(currentZoom);

    const pct = Math.round(currentZoom * 100);
    btnZoomReset.textContent = `${pct}%`;
    btnZoomOut.disabled = currentZoom <= ZOOM_MIN + 0.001;
    btnZoomIn.disabled = currentZoom >= ZOOM_MAX - 0.001;

    if (prevZoom !== currentZoom && typeof anchorClientY === "number") {
      const ratio = currentZoom / prevZoom;
      const targetScrollY = (window.scrollY + anchorClientY) * ratio - anchorClientY;
      window.scrollTo({ top: Math.max(0, targetScrollY), behavior: "instant" });
    }
    saveState();
  }

  btnZoomIn.addEventListener("click", () => {
    applyZoom(Math.round((currentZoom + ZOOM_STEP) * 10) / 10, window.innerHeight * 0.4);
  });

  btnZoomOut.addEventListener("click", () => {
    applyZoom(Math.round((currentZoom - ZOOM_STEP) * 10) / 10, window.innerHeight * 0.4);
  });

  btnZoomReset.addEventListener("click", () => {
    applyZoom(1, window.innerHeight * 0.4);
  });

  // Trackpad pinch-to-zoom (Chrome / Firefox / Edge / Safari emit wheel with ctrlKey)
  let safariGestureActive = false;
  let safariGestureStartZoom = 1;

  window.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      if (safariGestureActive) return;
      const factor = Math.exp(-e.deltaY * 0.01);
      applyZoom(currentZoom * factor, e.clientY);
    },
    { passive: false }
  );

  // Safari macOS trackpad gesture events
  window.addEventListener("gesturestart", (e) => {
    e.preventDefault();
    safariGestureActive = true;
    safariGestureStartZoom = currentZoom;
  });

  window.addEventListener("gesturechange", (e) => {
    e.preventDefault();
    if (!safariGestureActive) return;
    applyZoom(safariGestureStartZoom * e.scale, e.clientY);
  });

  window.addEventListener("gestureend", (e) => {
    e.preventDefault();
    safariGestureActive = false;
  });

  // Touchscreen two-finger pinch inside worksheet viewport
  let touchStartDist = 0;
  let touchStartZoom = 1;

  function getTouchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.hypot(dx, dy);
  }

  zoomViewportEl.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 2) {
        touchStartDist = getTouchDistance(e.touches);
        touchStartZoom = currentZoom;
      }
    },
    { passive: true }
  );

  zoomViewportEl.addEventListener(
    "touchmove",
    (e) => {
      if (e.touches.length === 2 && touchStartDist > 0) {
        e.preventDefault();
        const dist = getTouchDistance(e.touches);
        const midY = (e.touches[0].clientY + e.touches[1].clientY) / 2;
        applyZoom(touchStartZoom * (dist / touchStartDist), midY);
      }
    },
    { passive: false }
  );

  // Init
  renderNiqqudDock();
  renderCurrentDoc();
  applyZoom(currentZoom);
})();
