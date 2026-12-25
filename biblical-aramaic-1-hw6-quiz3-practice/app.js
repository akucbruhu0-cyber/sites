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
  const DOCS = window.WORKSHEET_DATA;
  const urlDoc = new URLSearchParams(window.location.search).get("doc");
  let currentDoc = [urlDoc, state.activeDoc, "hw6"].find((id) => id && Object.hasOwn(DOCS, id));
  let currentZoom = clampZoom(state.zoom || 1);
  let isRevealed = false;
  let lastFocusedInput = null;

  const zoomViewportEl = document.getElementById("zoom-viewport");
  const containerEl = document.getElementById("worksheet-container");
  const scoreEl = document.getElementById("score-summary");
  const btnReveal = document.getElementById("btn-reveal");
  const btnCheck = document.getElementById("btn-check");
  const btnClear = document.getElementById("btn-clear");
  const btnExport = document.getElementById("btn-export");
  const btnExportChecked = document.getElementById("btn-export-checked");
  const btnZoomOut = document.getElementById("btn-zoom-out");
  const btnZoomIn = document.getElementById("btn-zoom-in");
  const btnZoomReset = document.getElementById("btn-zoom-reset");
  const docSelect = document.getElementById("doc-select");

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

  // לשונית אחרת של האתר שמרה תשובות: מתעדכנים, כדי שהשמירה הבאה מכאן לא תדרוס אותן
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY) state = loadState();
  });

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

  function trackField(el, id) {
    el.id = id;
    el.dataset.fieldId = id;
    el.spellcheck = false;
    el.dir = "auto";
    el.value = getValue(id);
    el.addEventListener("focus", () => {
      lastFocusedInput = el;
    });
    el.addEventListener("input", () => {
      setValue(id, el.value);
      clearFieldCheckState(el);
      if (el.tagName === "TEXTAREA") autoResizeTextarea(el);
    });
  }

  function createBadge(id, sans) {
    const badge = document.createElement("span");
    badge.className = "reveal-badge" + (sans ? " is-sans" : "");
    badge.dataset.revealFor = id;
    badge.hidden = true;
    return badge;
  }

  // בהדפסה השדה מוחלף בטקסט רגיל, כדי שתשובה ארוכה תישבר לשורות ולא תיחתך
  function createMirror(className) {
    const mirror = document.createElement("span");
    mirror.className = `print-mirror ${className}`;
    mirror.dir = "auto";
    return mirror;
  }

  function createFieldInput(id, { className = "cell-input", ariaLabel, sansReveal } = {}) {
    const wrap = document.createElement("div");
    wrap.className = "field-wrap";
    const input = document.createElement("input");
    input.type = "text";
    input.className = className;
    input.autocomplete = "off";
    if (ariaLabel) input.setAttribute("aria-label", ariaLabel);
    trackField(input, id);
    wrap.append(input, createMirror(className), createBadge(id, sansReveal));
    return wrap;
  }

  // תיבת טקסט על שורות, כמו בדף המקורי
  function createLinesField(id, { ariaLabel, rows = 2 }) {
    const wrap = document.createElement("div");
    wrap.className = "translation-lines field-wrap";
    const textarea = document.createElement("textarea");
    textarea.className = "translation-textarea";
    textarea.rows = rows;
    textarea.style.minHeight = `${rows * 29}px`;
    textarea.setAttribute("aria-label", ariaLabel);
    trackField(textarea, id);
    const mirror = createMirror("translation-print-mirror");
    mirror.style.minHeight = `${rows * 29}px`;
    // קו נפרד לכל שורה: repeating-gradient דק נעלם או נמרח בייצוא ל־PDF. ponytail: עד 40 שורות
    const lines = Array.from({ length: 40 }, (_, i) => `0 ${28 + 29 * i}px`);
    mirror.style.backgroundImage = lines.map(() => "linear-gradient(#000, #000)").join(", ");
    mirror.style.backgroundPosition = lines.join(", ");
    const feedback = document.createElement("div");
    feedback.className = "verse-feedback";
    feedback.dataset.feedbackFor = id;
    feedback.hidden = true;
    wrap.append(textarea, mirror, createBadge(id, true), feedback);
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
        if (col.suffix === "binyan" && v.givenBinyan) {
          td.className = "given-cell";
          td.textContent = v.givenBinyan;
          tr.appendChild(td);
          return;
        }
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

        [["nifrad", "נפרד"], ["nismach", "נסמך"], ["meyuda", "מיודע"]].forEach(([cell, cellLabel]) => {
          const td = document.createElement("td");
          if (row.blank?.[cell]) {
            td.className = "blank-cell";
          } else if (row.prefill?.[cell]) {
            td.className = "prefilled-cell";
            td.textContent = row.prefill[cell];
          } else {
            td.appendChild(createFieldInput(`${row.idPrefix}_${cell}`, { ariaLabel: `${group.noun} ${row.label} ${cellLabel}` }));
          }
          tr.appendChild(td);
        });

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

    if (block.niqqud) {
      const row = document.createElement("div");
      row.className = "niqqud-row";
      block.niqqud.forEach(({ word, id }) => {
        const label = document.createElement("span");
        label.className = "niqqud-word";
        label.textContent = `${word}:`;
        row.append(label, createFieldInput(id, { className: "cell-input niqqud-input", ariaLabel: `ניקוד המילה ${word}` }));
      });
      section.appendChild(row);
    }

    section.appendChild(createLinesField(block.translationId, { ariaLabel: `תרגום פסוק ${block.num}`, rows: block.lines }));
    if (block.verbs) section.appendChild(renderVerbTable(block.verbs));
    if (block.nounGroups?.length) section.appendChild(renderNounTable(block.nounGroups));
    return section;
  }

  function autoResizeTextarea(ta) {
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + "px";
  }

  function renderConjTable(block) {
    const table = document.createElement("table");
    table.className = "hw-table noun-table conj-table";
    table.innerHTML = `<colgroup><col class="col-person"><col></colgroup><tbody><tr><th class="noun-head-black">${block.label}</th><th class="conj-root">${block.root}</th></tr></tbody>`;
    block.rows.forEach(({ person, id }) => {
      const tr = table.tBodies[0].insertRow();
      const labelTd = tr.insertCell();
      labelTd.className = "row-label";
      labelTd.textContent = person;
      tr.insertCell().appendChild(createFieldInput(id, { ariaLabel: `${block.root} ${person}` }));
    });
    return table;
  }

  function renderWordList(items, compact) {
    const listEl = document.createElement("div");
    listEl.className = "quiz-list" + (compact ? " is-compact" : "");
    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "quiz-item";
      row.innerHTML = `<span class="quiz-prompt">${item.num} ${item.prompt}</span><span class="quiz-eq">=</span>`;
      if (item.given) {
        const given = document.createElement("span");
        given.className = "quiz-given";
        given.textContent = item.given;
        row.appendChild(given);
      } else {
        const wrap = createFieldInput(item.id, { className: "quiz-input", ariaLabel: `${item.num} ${item.prompt}` });
        row.append(wrap, wrap.querySelector(".reveal-badge"));
      }
      listEl.appendChild(row);
    });
    return listEl;
  }

  function renderOpenQuestion(block) {
    const section = document.createElement("section");
    section.className = "question-block";
    const prompt = document.createElement("p");
    prompt.className = "doc-instruction";
    prompt.innerHTML = `<b>${block.num}</b> ${block.prompt}`;
    section.append(prompt, createLinesField(block.id, { ariaLabel: `תשובה לשאלה ${block.num}`, rows: block.lines }));
    return section;
  }

  function renderOpenTable(block) {
    const table = document.createElement("table");
    table.className = "hw-table open-table";
    const headRow = table.createTHead().insertRow();
    block.head.forEach((text) => {
      const th = document.createElement("th");
      th.textContent = text;
      headRow.appendChild(th);
    });
    const tbody = table.createTBody();
    block.rows.forEach((ids, i) => {
      const tr = tbody.insertRow();
      ids.forEach((id, j) => tr.insertCell().appendChild(createLinesField(id, { ariaLabel: `${block.head[j]}, שורה ${i + 1}` })));
    });
    return table;
  }

  const RENDERERS = {
    question: renderQuestionBlock,
    nounContinuation: (b) => renderNounTable(b.nounGroups),
    nouns: (b) => renderNounTable(b.nounGroups),
    words: (b) => renderWordList(b.items, true),
    conj: renderConjTable,
    verbs: (b) => renderVerbTable(b.verbs),
    open: renderOpenQuestion,
    openTable: renderOpenTable,
    heading: (b) => {
      const p = document.createElement("p");
      p.className = "doc-instruction part-heading";
      p.innerHTML = b.html;
      return p;
    }
  };

  function element(tag, className, html) {
    const el = document.createElement(tag);
    el.className = className;
    el.innerHTML = html;
    return el;
  }

  function renderSourceNote(doc) {
    return element("p", "source-note no-print", `<b>שיעור ${doc.lesson} · ${doc.short}.</b> ${doc.source}`);
  }

  function renderWorksheet(doc) {
    doc.pages.forEach((pageData, i) => {
      const pageEl = document.createElement("article");
      pageEl.className = "sheet-page";
      const bodyEl = document.createElement("div");
      bodyEl.className = "page-body";

      if (i === 0) {
        bodyEl.append(
          renderSourceNote(doc),
          element("header", "doc-header", `
            <p class="doc-title-main">ארמית מקראית (תשפ"ז)</p>
            <p class="doc-subtitle">החוג ללשון העברית, אונ' בר-אילן</p>
            <p class="doc-subtitle">ד"ר אוהד אבודרהם</p>
            <p class="doc-subtitle">${doc.date}</p>
            <p class="doc-assignment-title">${doc.title}</p>`),
          element("p", "doc-instruction", doc.instruction)
        );
      }

      pageData.blocks.forEach((block) => bodyEl.appendChild(RENDERERS[block.type](block)));
      if (pageData.closingWish) bodyEl.appendChild(element("p", "closing-wish", "בהצלחה!"));

      const footerEl = document.createElement("footer");
      footerEl.className = "page-footer";
      if (pageData.footnotes) {
        footerEl.appendChild(element("div", "footnote-sep", ""));
        pageData.footnotes.forEach(([num, html]) => footerEl.appendChild(element("p", "footnote-text", `<sup>${num}</sup> ${html}`)));
      }
      footerEl.appendChild(element("div", "page-number", String(i + 1)));

      pageEl.append(bodyEl, footerEl);
      containerEl.appendChild(pageEl);
    });
  }

  function renderQuiz(doc) {
    const pageEl = element("article", "sheet-page quiz-page", "");
    const bodyEl = element("div", "page-body", `
      <header class="quiz-header">
        <p class="quiz-course">ארמית מקראית (תשפ"ז)</p>
        <p class="quiz-title">בוחן ג (<span class="red-word">דוגמה</span>)</p>
      </header>
      <div class="quiz-name-row">
        <span>שם פרטי ושם משפחה:</span>
        <span class="quiz-name-field">
          <input type="text" id="${doc.id}_student_name" class="quiz-name-input" autocomplete="name" dir="auto" aria-label="שם פרטי ושם משפחה">
          <span>.</span>
        </span>
      </div>
      <p class="quiz-topic">בניין קל, גזרת השלמים</p>
      <p class="quiz-instruction">תרגמו לארמית ונקדו בהתאם:</p>`);
    const nameInput = bodyEl.querySelector("input");
    nameInput.value = getValue(nameInput.id);
    nameInput.addEventListener("focus", () => {
      lastFocusedInput = nameInput;
    });
    nameInput.addEventListener("input", () => setValue(nameInput.id, nameInput.value));

    bodyEl.prepend(renderSourceNote(doc));
    bodyEl.append(renderWordList(doc.items), element("p", "closing-wish", "בהצלחה!"));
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

    scoreEl.hidden = totalCount === 0;
    scoreEl.textContent = `תוצאה: ${correctCount} מתוך ${totalCount} נכונות`;
    scoreEl.classList.toggle("all-good", totalCount > 0 && correctCount === totalCount);
  }

  // onlyMistakes: בייצוא עם בדיקה התשובה הנכונה מופיעה רק ליד מה ששגוי, חסר או פתוח
  function fillBadges(show, onlyMistakes) {
    containerEl.querySelectorAll("[data-reveal-for]").forEach((badge) => {
      const spec = window.ANSWER_KEY[badge.dataset.revealFor];
      const field = document.getElementById(badge.dataset.revealFor);
      const visible = show && spec && !(onlyMistakes && spec.type !== "open" && !field.matches(".is-wrong, .is-empty"));
      badge.hidden = !visible;
      badge.textContent = visible ? (spec.type === "open" ? "תשובה לדוגמה: " : "") + spec.canonical : "";
    });
  }

  function applyRevealState() {
    btnReveal.setAttribute("aria-pressed", String(isRevealed));
    btnReveal.textContent = isRevealed ? "הסתר תשובות נכונות" : "חשוף תשובות נכונות";

    containerEl.querySelectorAll(".vw-fix").forEach((fix) => {
      fix.hidden = !isRevealed;
    });

    fillBadges(isRevealed);
  }

  /* ---------- Navigation & Events ---------- */

  // כותרת הדף היא גם שם הקובץ שהדפדפן מציע בשמירה כ־PDF
  function docTitle(doc) {
    return `ארמית מקראית, שיעור ${doc.lesson}, ${doc.short}`;
  }

  function renderDocSelect() {
    const groups = {};
    Object.values(DOCS).forEach((doc) => {
      if (!groups[doc.lesson]) {
        groups[doc.lesson] = document.createElement("optgroup");
        groups[doc.lesson].label = `שיעור ${doc.lesson} (${doc.date})`;
        docSelect.appendChild(groups[doc.lesson]);
      }
      groups[doc.lesson].appendChild(new Option(`${doc.short}: ${doc.name}`, doc.id));
    });
  }

  function renderCurrentDoc() {
    isRevealed = false;
    lastFocusedInput = null;
    clearAllCheckStates();

    const doc = DOCS[currentDoc];
    docSelect.value = currentDoc;
    document.title = docTitle(doc);
    containerEl.replaceChildren();
    if (doc.pages) renderWorksheet(doc);
    else renderQuiz(doc);
    containerEl.querySelectorAll("textarea").forEach(autoResizeTextarea);
    applyRevealState();
  }

  docSelect.addEventListener("change", () => {
    currentDoc = docSelect.value;
    saveState();
    renderCurrentDoc();
    window.scrollTo({ top: 0 });
  });

  btnCheck.addEventListener("click", checkCurrentDoc);

  btnReveal.addEventListener("click", () => {
    isRevealed = !isRevealed;
    applyRevealState();
  });

  btnClear.addEventListener("click", () => {
    if (!confirm(`למחוק את כל התשובות ב"${DOCS[currentDoc].short}"? אי אפשר לשחזר אותן.`)) return;
    Object.keys(state.values).forEach((k) => {
      if (k.startsWith(currentDoc + "_")) delete state.values[k];
    });
    saveState();
    renderCurrentDoc();
  });

  window.addEventListener("beforeprint", () => {
    containerEl.querySelectorAll("[data-field-id]").forEach((el) => {
      el.nextElementSibling.textContent = el.value;
    });
  });

  // ייצוא עם בדיקה: אותו דף, עם הציון, סימון ליד כל תשובה, והתשובה הנכונה ליד מה שצריך תיקון
  function exportChecked() {
    checkCurrentDoc();
    const report = element("p", "check-report", scoreEl.hidden ? "שאלות פתוחות: ליד כל תשובה מופיעה תשובה לדוגמה" : scoreEl.textContent);
    containerEl.querySelector(".page-body").prepend(report);
    document.body.classList.add("print-checked");
    document.title = `${docTitle(DOCS[currentDoc])}, עם בדיקה`;
    fillBadges(true, true);
    containerEl.querySelectorAll(".vw-fix").forEach((fix) => {
      fix.hidden = false;
    });
    window.addEventListener(
      "afterprint",
      () => {
        report.remove();
        document.body.classList.remove("print-checked");
        document.title = docTitle(DOCS[currentDoc]);
        applyRevealState();
      },
      { once: true }
    );
    window.print();
  }

  btnExport.addEventListener("click", () => window.print());
  btnExportChecked.addEventListener("click", exportChecked);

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
  navigator.storage?.persist?.(); // מבקש מהדפדפן לא לפנות את התשובות השמורות כשחסר מקום
  renderNiqqudDock();
  renderDocSelect();
  renderCurrentDoc();
  applyZoom(currentZoom);
})();
