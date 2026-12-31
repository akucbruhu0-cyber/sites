"use strict";
const { scenes, n0, n1 } = GRAPH, { pizza, bread, eggs, burden, cross, bisect } = MODEL;
const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

// {P1} in the text becomes an isolated left to right symbol with a small number.
const fmt = (s) => s.replace(/\{([^{}]+)\}/g, (_, x) => `<bdi class="v" dir="ltr">${x.replace(/\b([PqS])([012sd])\b/g, "$1<sub>$2</sub>")}</bdi>`);
const money = (n) => `${n0(n)} ש״ח`;

/* Memory: which chapter, and which questions were right on the first try. */
const KEY = "micro-lesson-1";
let mem = { ch: 0, seen: [], first: {} };
try { mem = { ...mem, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch {} };
const record = (id, ok) => { if (!(id in mem.first)) { mem.first[id] = ok; save(); } };

/* Exercises. "why" explains each answer, including the wrong ones. */
const ROWS = {
  surplus: { q: "מה יקרה למחיר?", opts: ["יעלה", "לא ישתנה", "ירד"], rows: [
    ["מציעים 50 טון עגבניות, ורוצים 30.", 2, "יש עודף היצע. כדי להיפטר מהסחורה, המוכרים מורידים מחיר."],
    ["60 מחשבונים בחנות, ו-100 סטודנטים שרוצים אחד.", 0, "יש עודף ביקוש. כולם רוצים ואין מספיק, ולכן המחיר עולה."],
    ["מציעים 80 פיצות, ורוצים 80.", 1, "זה שיווי משקל. אין לאף אחד סיבה לשנות את המחיר."]] },
  shift: { q: "מה זז בשוק הפיצות?", opts: ["הביקוש", "ההיצע", "רק לאורך העקומות"], rows: [
    ["הקמח התייקר.", 1, "קמח הוא חומר גלם. העלות ליצרן עלתה, וההיצע זז שמאלה."],
    ["הממשלה הטילה מס על כל פיצה.", 1, "מס על המוצר הוא עוד עלות ליצרן. ההיצע זז שמאלה."],
    ["הממשלה העלתה את מס ההכנסה.", 0, "נשאר לאנשים פחות כסף. ההכנסה היא מהדברים שמזיזים את הביקוש, והוא זז שמאלה."],
    ["המחיר של הפיצה עלה, ושום דבר אחר לא השתנה.", 2, "רק המחיר השתנה, ולכן זזים לאורך העקומות הקיימות."]] },
  spending: { q: "מה יקרה להוצאות הצרכנים?", opts: ["יעלו", "לא ישתנו", "ירדו"], rows: [
    ["אינסולין, ביקוש קשיח. המחיר עולה.", 0, "קונים כמעט אותה כמות, במחיר גבוה יותר."],
    ["יוגורט עם הרבה תחליפים, ביקוש גמיש. המחיר עולה.", 2, "הכמות יורדת באחוזים יותר ממה שהמחיר עולה."],
    ["סרטים בתקציב קבוע, גמישות יחידתית. המחיר עולה.", 1, "300 ש״ח נשארים 300 ש״ח. פשוט רואים פחות סרטים."],
    ["לחם שחור, ביקוש גמיש. המחיר יורד.", 0, "כשהמחיר יורד הכול מתהפך: הכמות עולה חזק, וההוצאות עולות."]] },
  taxTable: { q: "אחרי המס, השורה הזאת…", opts: ["עולה", "יורדת", "תלוי בגמישות"], rows: [
    ["המחיר לצרכן|{P0} ← {P1}", 0, "הצרכן משלם 40 במקום 30."],
    ["המחיר ליצרן|{P0} ← {P2}", 1, "ליצרן נשארים 20 במקום 30."],
    ["הכמות|{q0} ← {q1}", 1, "60 פיצות במקום 80."],
    ["הוצאות הצרכנים|{P0 · q0} ← {P1 · q1}", 2, "המחיר עלה והכמות ירדה. בפיצה הגמישות היא 1, ולכן ההוצאות נשארו 2,400. בביקוש קשיח הן היו עולות, ובגמיש יורדות."],
    ["פדיון היצרנים|{P0 · q0} ← {P2 · q1}", 1, "גם המחיר ליצרן ירד וגם הכמות. מ-2,400 ל-1,200."],
    ["הכנסות הממשלה|אין ← {(P1 − P2) · q1}", 0, "לפני המס לא היו הכנסות. עכשיו יש 20 כפול 60, כלומר 1,200."]] },
  breadTable: { q: "אחרי הסובסידיה, השורה הזאת…", opts: ["עולה", "יורדת", "תלוי בגמישות"], rows: [
    ["המחיר לצרכן|{P0} ← {P1}", 1, "8 במקום 10. זה מחיר המקסימום."],
    ["המחיר ליצרן|{P0} ← {P2}", 0, "14 במקום 10: 8 מהצרכן ועוד 6 מהממשלה."],
    ["הכמות|{q0} ← {q1}", 0, "140 כיכרות במקום 100."],
    ["הוצאות הצרכנים|{P0 · q0} ← {P1 · q1}", 2, "המחיר ירד והכמות עלתה. בלחם השחור הביקוש גמיש, ולכן ההוצאות עלו מ-1,000 ל-1,120."],
    ["פדיון היצרנים|{P0 · q0} ← {P2 · q1}", 0, "גם המחיר ליצרן עלה וגם הכמות. מ-1,000 ל-1,960."],
    ["הוצאות הממשלה|אין ← {(P2 − P1) · q1}", 0, "6 כפול 140, כלומר 840."]] },
};

const CHOICE = {
  profit: ["עלות הייצור של כל הפיצות היא 1,500 ש״ח. מה הרווח?", [
    ["2,400 ש״ח", 0, "זה הפדיון, כל הכסף שנכנס. כדי להגיע לרווח צריך להוריד ממנו את ההוצאות."],
    ["900 ש״ח", 1, "2,400 פחות 1,500."],
    ["3,900 ש״ח", 0, "הוצאות מורידים מהפדיון, לא מוסיפים לו."]]],
  uselessCap: ["מחיר שיווי המשקל של לחם הוא 10 ש״ח. הממשלה קובעת מחיר מקסימום של 12. מה יקרה?", [
    ["ייווצר עודף ביקוש", 0, "עודף ביקוש נוצר רק כשהמקסימום מתחת לשיווי המשקל. כאן הוא מעליו."],
    ["שום דבר", 1, "השוק ממילא מוכר ב-10, וזה מותר. מקסימום משפיע רק כשהוא מתחת לשיווי המשקל."],
    ["המחיר יעלה ל-12", 0, "מקסימום הוא תקרה, לא הוראה למכור במחיר הזה."]]],
  wage: ["שכר המינימום נקבע מעל שיווי המשקל. את מי זה משאיר בחוץ?", [
    ["מעסיקים שלא מוצאים עובדים", 0, "זה היה קורה בשכר נמוך מדי. בשכר גבוה יותר אנשים רוצים לעבוד יותר, והמעסיקים רוצים פחות עובדים."],
    ["עובדים שלא מוצאים עבודה", 1, "יותר אנשים רוצים לעבוד מאשר יש משרות. עודף ההיצע הזה הוא אבטלה."],
    ["אף אחד", 0, "כל מחיר שקבוע מחוץ לשיווי המשקל יוצר עודף. כאן זה עודף של עובדים."]]],
  insulin: ["מטילים מס על אינסולין. מי יישא ברוב המס?", [
    ["הצרכנים", 1, "אין להם תחליף, והם יקנו כמעט אותה כמות. לכן היצרן יכול לגלגל עליהם כמעט את כל המס."],
    ["היצרנים", 0, "זה קורה כשהביקוש גמיש. שם הצרכן בורח למוצר אחר, והיצרן נאלץ לספוג."],
    ["חצי חצי", 0, "זה המצב בגמישות יחידתית. לאינסולין הביקוש קשיח."]]],
  breadRevenue: ["איזה שטח הוא פדיון היצרנים?", [
    ["רק הכחול", 0, "זה מה שהצרכנים שילמו. היצרן מקבל גם את התוספת מהממשלה."],
    ["רק האדום", 0, "זו רק הסובסידיה. היצרן מקבל גם את מה שהצרכנים משלמים."],
    ["הכחול והאדום ביחד", 1, "{P2} כפול {q1}: 14 כפול 140, כלומר 1,960. מתוכם 1,120 מהצרכנים ו-840 מהממשלה."]]],
  x1: ["הוטל מס על מוצר שהביקוש אליו קשיח. מה יקרה להוצאות הצרכנים?", [
    ["יעלו", 1, "המחיר עלה הרבה, והכמות ירדה רק מעט."],
    ["ירדו", 0, "זה בביקוש גמיש, כשהכמות יורדת יותר ממה שהמחיר עולה."],
    ["לא ישתנו", 0, "זה בגמישות יחידתית בלבד."]], 4],
  x2: ["מה סדר המחירים אחרי מס?", [
    ["{P2 > P0 > P1}", 0, "זה הסדר בסובסידיה. שם היצרן מקבל יותר והצרכן משלם פחות."],
    ["{P1 > P0 > P2}", 1, "הצרכן משלם יותר מקודם, והיצרן מקבל פחות מקודם."],
    ["{P0 > P1 > P2}", 0, "אחרי מס הצרכן משלם יותר מקודם, ולכן {P1} חייב להיות מעל {P0}."]], 4],
  x3: ["בסובסידיה, איפה קוראים את המחיר שהיצרן מקבל?", [
    ["במפגש של הביקוש עם ההיצע החדש", 0, "שם קוראים את המחיר לצרכן."],
    ["במפגש של הביקוש עם ההיצע הישן", 0, "שם המחיר שהיה לפני ההתערבות, {P0}."],
    ["על ההיצע הישן, בדיוק מעל המפגש החדש", 1, "זה הצעד השני: קו ישר מהמפגש החדש אל ההיצע הישן."]], 6],
  x4: ["מחיר מינימום שנקבע מעל שיווי המשקל יוצר…", [
    ["עודף היצע", 1, "המחיר גבוה, ולכן מציעים הרבה ורוצים מעט."],
    ["עודף ביקוש", 0, "זה קורה במחיר מקסימום, מתחת לשיווי המשקל."],
    ["הזזה של ההיצע", 0, "כשהממשלה קובעת מחיר, העקומות לא זזות. רק הכמויות לאורכן משתנות."]], 3],
  x5: ["מדינה אחת מייצרת יותר מחברתה גם חיטה וגם בדים. האם כדאי לה לסחור?", [
    ["לא, יש לה יתרון מוחלט בשניהם", 0, "יתרון מוחלט לא קובע אם כדאי לסחור."],
    ["כן, לפי היתרון היחסי", 1, "כל מדינה מתמחה במה שהעלות האלטרנטיבית שלה בו נמוכה יותר, ושתיהן מרוויחות."],
    ["רק אם המחירים שווים", 0, "דווקא ההבדל בעלויות האלטרנטיביות הוא מה שהופך את הסחר לכדאי."]], 7],
  x6: ["פדיון היצרנים עלה. האם גם הרווח שלהם עלה?", [
    ["כן, תמיד", 0, "אם גם ההוצאות עלו, הרווח יכול להישאר אותו דבר ואפילו לרדת."],
    ["לא, אף פעם", 0, "אם ההוצאות עלו פחות מהפדיון, הרווח דווקא עלה."],
    ["אי אפשר לדעת", 1, "רווח הוא פדיון פחות הוצאות. בלי ההוצאות אין תשובה."]], 2],
};

const NUMBER = {
  revenue: ["80 פיצות נמכרו ב-30 ש״ח כל אחת. מה פדיון היצרנים?", 2400, "80 כפול 30.", { 110: "זה חיבור. שטח של מלבן הוא כפל: 80 כפול 30." }, "כופלים את המחיר בכמות."],
  surplusBuy: ["מחיר המינימום לתבנית ביצים הוא 24 ש״ח. היצרנים מציעים 60, והצרכנים רוצים 40. כמה תשלם הממשלה על העודף?", 480, "העודף הוא 20 תבניות, והממשלה קונה אותן במחיר המינימום: 20 כפול 24.",
    { 1440: "זה התשלום על כל 60 התבניות. הממשלה קונה רק את מה שנשאר.", 960: "זה מה שהצרכנים משלמים על 40 התבניות שלהם.", 20: "זה מספר התבניות בעודף. עכשיו צריך לכפול אותו במחיר.", 80: "הממשלה משלמת את כל המחיר, 24, ולא רק את ההפרש משיווי המשקל." }, "קודם מוצאים כמה תבניות נשארו, ואז כופלים במחיר המינימום."],
  producerShare: ["לפני המס המחיר היה 30. אחרי המס הצרכן משלם 35, והיצרן מקבל 15. כמה שקלים מהמס נופלים על היצרן בכל יחידה?", 15, "30 פחות 15. על הצרכן נופלים רק 5, ולכן הביקוש כאן גמיש.",
    { 5: "זה החלק של הצרכן: 35 פחות 30.", 20: "זה המס כולו: 35 פחות 15.", 35: "זה המחיר שהצרכן משלם." }, "משווים את מה שהיצרן קיבל לפני המס למה שהוא מקבל אחריו."],
};

const TAP = {
  tapTax: { draw: (o) => scenes.tax({ id: "tt", ...o }), steps: [
    ["points", "איפה קוראים את המחיר לצרכן?", "new", "נכון. המפגש החדש נותן את {P1}, המחיר לצרכן.", { old: "זה המפגש שהיה לפני המס. שם קוראים את {P0}.", down: "כאן קוראים את המחיר ליצרן. הצרכן נמצא תמיד על עקומת הביקוש." }],
    ["points", "איפה קוראים את המחיר ליצרן?", "down", "נכון. קו ישר מהמפגש החדש אל ההיצע הישן נותן את {P2}.", { old: "זה המחיר הישן, {P0}. עכשיו מוכרים פחות פיצות.", new: "זה מה שהצרכן משלם. מתוכו היצרן מעביר 20 ש״ח לממשלה." }],
    ["areas", "איזה מלבן הוא הכנסות הממשלה מהמס?", "gov", "נכון. מ-{P2} עד {P1}, כפול {q1}.", { rev: "המלבן הזה מתחיל מאפס ומגיע עד המחיר ליצרן. זה הכסף של היצרנים." }],
    ["areas", "ואיזה מלבן הוא פדיון היצרנים?", "rev", "נכון. מאפס עד {P2}, כפול {q1}.", { gov: "זה ההפרש בין שני המחירים. הוא הולך לממשלה." }]] },
  tapBread: { draw: (o) => scenes.bread({ id: "tb", ...o }), steps: [
    ["points", "איפה קוראים את המחיר לצרכן?", "new", "נכון. המפגש החדש נמצא בדיוק על מחיר המקסימום, {P1}.", { old: "זה המפגש שהיה לפני ההתערבות, {P0}.", up: "זה המחיר ליצרן. הצרכן נמצא תמיד על עקומת הביקוש." }],
    ["points", "איפה קוראים את המחיר ליצרן?", "up", "נכון. הפעם עולים אל ההיצע הישן, כי הממשלה מוסיפה.", { old: "זה המחיר הישן, {P0}.", new: "זה מה שהצרכן משלם. היצרן מקבל עליו גם תוספת." }],
    ["areas", "איזה מלבן הוא מה שהממשלה משלמת?", "gov", "נכון. מ-{P1} עד {P2}, כפול {q1}.", { cons: "זה מאפס עד המחיר לצרכן, כלומר מה שהצרכנים משלמים." }]] },
};

const CARDS = [
  ["ייצור", [["מחסור", "המשאבים מוגבלים והרצונות לא. לכן כל בחירה היא ויתור על משהו אחר."], ["גורמי ייצור", "הון, קרקע ועבודה."], ["סך הכול, ממוצע, שולי", "סך הכול: הכמות כולה. ממוצע: סך הכול חלקי מספר היחידות. שולי: התוספת של היחידה האחרונה."], ["עקומת תמורה", "כל הצירופים של שני מוצרים שאפשר לייצר כשמנצלים את כל המשאבים."], ["תפוקה שולית", "כמה יחידות הוסיף העובד האחרון."], ["ערך תפוקה שולית", "התפוקה השולית כפול מחיר המוצר. מוסיפים עובדים עד שהוא שווה לשכר."], ["הקצאה יעילה", "מעבירים עובדים למקום שבו התפוקה השולית גבוהה יותר, עד שהיא שווה בכל המקומות."]]],
  ["עלויות והיצע", [["{TC}", "סך כל ההוצאות."], ["{AVC}", "ההוצאה המשתנה הממוצעת ליחידה. כשהמחיר נמוך מהמינימום שלה, עדיף לסגור."], ["{MC}", "ההוצאה השולית: כמה עולה לייצר עוד יחידה אחת."], ["עקומת ההיצע, {S}", "היצרן מייצר עד שהמחיר שווה להוצאה השולית. לכן ההיצע הוא עקומת {MC}, מעל המינימום של {AVC}."]]],
  ["המשק והעולם", [["תמ״ג", "ערך כל המוצרים והשירותים הסופיים שיוצרו בתוך המדינה, בידי מי שלא יהיה."], ["תל״ג", "ערך מה שייצרו גורמי הייצור של תושבי המדינה, גם מחוץ לה."], ["יתרון מוחלט", "היכולת לייצר כמות גדולה יותר."], ["יתרון יחסי", "היכולת לייצר בעלות אלטרנטיבית נמוכה יותר. הוא קובע מי מתמחה במה."], ["סחר בינלאומי ריאלי", "מחליפים סחורה בסחורה. כל מדינה מתמחה לפי היתרון היחסי שלה, ושתיהן מרוויחות."]]],
  ["שוק", [["הנחות המודל", "מוצר אחיד, מידע מלא וסימטרי, רציונליות, מוביליות, כניסה ויציאה חופשיות, בלי התארגנויות ובלי התערבות ממשלתית."], ["שינוי על, שינוי של", "על העקומה: רק המחיר השתנה. של העקומה: משהו אחר השתנה, והיא זזה כולה."], ["גמישות הביקוש, {η}", "אחוז השינוי בכמות חלקי אחוז השינוי במחיר. קטן מ-1: קשיח. גדול מ-1: גמיש."]]],
];

/* Exercise types. */
// An answer arrives like a message. New markup each time, so the entrance plays again.
const fb = (el, ok, why) => { el.className = `fb ${ok ? "good" : ""}`; el.innerHTML = `<span class="bub"><i>${ok ? ICON.ok : ICON.no}</i><span><b>${ok ? "נכון." : "עוד לא."}</b> ${fmt(why)}</span>${ok ? ICON.spark : ""}</span>`; };
const fbBox = '<p class="fb" aria-live="polite"></p>';

for (const el of $$("[data-choice]")) {
  const id = el.dataset.choice, [q, opts] = CHOICE[id];
  el.className = "q stack";
  el.innerHTML = `<p>${fmt(q)}</p><div class="opts">${opts.map(([t]) => `<button type="button">${fmt(t)}</button>`).join("")}</div>${fbBox}`;
  const bs = $$("button", el);
  bs.forEach((b, i) => (b.onclick = () => {
    const [, ok, why] = opts[i];
    record(id, !!ok); fb($(".fb", el), ok, why); b.classList.add(ok ? "ok" : "no");
    if (ok) bs.forEach((x) => (x.disabled = true));
    summary();
  }));
}
for (const el of $$("[data-rows]")) {
  const id = el.dataset.rows, { q, opts, rows } = ROWS[id];
  el.className = "q rows";
  el.innerHTML = `<p>${fmt(q)}</p>` + rows.map(([t], r) => {
    const [a, b] = t.split("|");
    return `<div class="row" role="group" aria-label="${a}"><p>${fmt(a)}${b ? `<small>${fmt(b)}</small>` : ""}</p><div class="opts">${opts.map((o, i) => `<button type="button" data-r="${r}" data-i="${i}">${o}</button>`).join("")}</div>${fbBox}</div>`;
  }).join("");
  el.onclick = (e) => {
    const b = e.target.closest("[data-r]"); if (!b) return;
    const [, ans, why] = rows[b.dataset.r], ok = +b.dataset.i === ans, row = b.closest(".row");
    record(`${id}-${b.dataset.r}`, ok); b.classList.add(ok ? "ok" : "no");
    if (ok) $$("button", row).forEach((x) => (x.disabled = true));
    fb($(".fb", row), ok, ok ? why : "נסו אפשרות אחרת.");
    summary();
  };
}
for (const el of $$("[data-number]")) {
  const id = el.dataset.number, [q, ans, why, wrong, hint] = NUMBER[id];
  el.className = "q";
  el.innerHTML = `<p id="n-${id}">${fmt(q)}</p><form class="num"><input type="text" inputmode="decimal" autocomplete="off" aria-labelledby="n-${id}"><button class="btn">לבדוק</button></form>${fbBox}`;
  $("form", el).onsubmit = (e) => {
    e.preventDefault();
    const raw = $("input", el).value.replace(/[,\s₪]/g, "");
    if (raw === "" || isNaN(raw)) { const f = $(".fb", el); f.className = "fb"; f.innerHTML = '<span class="bub"><span>כתבו מספר, למשל 100.</span></span>'; return; }
    const ok = +raw === ans; record(id, ok); fb($(".fb", el), ok, ok ? why : wrong[+raw] || hint); summary();
  };
}
for (const el of $$("[data-tap]")) {
  const id = el.dataset.tap, { draw, steps } = TAP[id], board = $(`[data-board=${id}]`);
  let n = 0, done = false;
  // Until a price is found, its label stays hidden, so the graph does not give the answer away.
  const paint = () => {
    const areas = n >= steps.length || steps[n][0] === "areas";
    board.innerHTML = draw({ hits: n < steps.length ? steps[n][0] : "", blank: n < 2, lp1: n > 0 ? 1 : 0, lp2: n > 1 ? 1 : 0, p1: n > 0 || id === "tapBread" ? 1 : 0, p2: n > 1 ? 1 : 0, up: n > 1 ? 1 : 0, areas: areas ? 1 : 0, size: 0, money: n >= steps.length });
  };
  const ask = () => {
    el.innerHTML = n < steps.length ? `<p class="source">שאלה ${n + 1} מתוך ${steps.length}</p><p class="say" style="min-height:0"><strong>${fmt(steps[n][1])}</strong> לחצו על ${steps[n][0] === "points" ? "הנקודה" : "המלבן"} בגרף.</p>${fbBox}`
      : `<p class="say">זהו. עכשיו הגרף מלא, עם שני המחירים ועם הסכומים.</p><button class="btn" type="button">מההתחלה</button>`;
    const b = $(".btn", el); if (b) b.onclick = () => { n = 0; paint(); ask(); };
  };
  const hit = (key) => {
    if (done) return;
    const [, , ans, good, bad] = steps[n], ok = key === ans;
    record(`${id}-${n}`, ok); fb($(".fb", el), ok, ok ? good : bad[key]); summary();
    if (!ok) return;
    done = true; n++; paint();
    const b = document.createElement("button"); b.className = "btn"; b.type = "button"; b.textContent = n < steps.length ? "לשאלה הבאה" : "לסיום";
    b.onclick = () => { done = false; ask(); }; el.append(b); b.focus({ preventScroll: true });
  };
  board.onclick = (e) => { const t = e.target.closest("[data-hit]"); if (t) hit(t.dataset.hit); };
  board.onkeydown = (e) => { const t = e.target.closest("[data-hit]"); if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); hit(t.dataset.hit); } };
  paint(); ask();
}

/* Live graphs. */
const board = (n) => $(`[data-board=${n}]`), panel = (n) => $(`[data-live=${n}]`);
const range = (label, min, max, step, val) => `<label class="range">${label} <output></output><input type="range" min="${min}" max="${max}" step="${step}" value="${val}"></label>`;
const facts = (o) => `<dl class="facts">${Object.entries(o).map(([k, v]) => `<dt>${fmt(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const tween = (ms, f, end) => {
  if (calm) { f(1); end && end(); return () => {}; }
  let id, t0; const tick = (t) => { t0 ??= t; const k = Math.min(1, (t - t0) / ms); f(k < 0.5 ? 8 * k ** 4 : 1 - (-2 * k + 2) ** 4 / 2); k < 1 ? (id = requestAnimationFrame(tick)) : end && end(); };
  id = requestAnimationFrame(tick); return () => cancelAnimationFrame(id);
};
const pick = (el, set) => { el.addEventListener("click", (e) => { const b = e.target.closest("[data-v]"); if (!b) return; $$("[data-v]", el).forEach((x) => x.setAttribute("aria-pressed", x === b)); set(b.dataset.v); }); };
const btns = (list, on) => list.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === on}">${t}</button>`).join("");

{ // Opening: four tools, and what the buyer and the maker say about each one.
  const el = panel("map"), chat = $(".chat"), say = {
    max: ["מחיר מקסימום: אסור למכור ביותר ממנו. חסר לחם.", "זול, אבל נגמר הלחם", "ב-8 לא משתלם לי לאפות יותר"],
    min: ["מחיר מינימום: אסור למכור בפחות ממנו. נשארות ביצים.", "ב-24 אקנה פחות ביצים", "נשארו לי 20 תבניות"],
    tax: ["מס: ההיצע זז שמאלה ולמעלה. קונים פחות, והצרכן משלם יותר.", "הפיצה עולה לי 40", "ולי נשארים רק 20"],
    sub: ["סובסידיה: ההיצע זז ימינה ולמטה. קונים יותר, והצרכן משלם פחות.", "הלחם עולה לי רק 8", "ואצלי נכנסים 14"],
  };
  el.innerHTML = `<div class="tools"><div><b>לקבוע מחיר</b><div class="opts">${btns([["max", "מחיר מקסימום"], ["min", "מחיר מינימום"]], "tax")}</div></div><div><b>להזיז את ההיצע</b><div class="opts">${btns([["tax", "מס"], ["sub", "סובסידיה"]], "tax")}</div></div></div><p class="say" aria-live="polite"></p>`;
  let stop = () => {};
  const quiet = { size: 0, areas: 0, blank: 1, id: "map" };
  const set = (v) => {
    stop(); const [line, buyer, maker] = say[v]; $(".say", el).textContent = line;
    chat.innerHTML = [["buyer", "הצרכן", buyer], ["maker", "היצרן", maker]].map(([k, who, t]) => `<p class="bub ${k}"><i>${ICON[k]}</i><span><b>${who}:</b> ${t}</span></p>`).join("");
    if (v === "max" || v === "min") board("map").innerHTML = scenes.fixed({ kind: v, price: v === "max" ? 8 : 24 });
    else stop = tween(900, (k) => { const late = Math.max(0, k * 4 - 3), o = { ...quiet, shift: k, e1: late, e2: late, p1: late, p2: late, q1: late, lp1: late, lp2: late, lq1: late, qs: 0, up: late, down: late }; board("map").innerHTML = v === "tax" ? scenes.tax(o) : scenes.bread(o); });
  };
  pick(el, set); set("tax");
}
{ // Any price, and the market pulls it back.
  const el = panel("market");
  el.innerHTML = range("מחיר הפיצה:", 18, 48, 1, 42) + `<p class="say" aria-live="polite"></p><button class="btn" type="button">לתת לשוק לעבוד</button>`;
  const inp = $("input", el); let stop = () => {};
  const paint = (p) => {
    const s = pizza.S(p), d = pizza.D(p), g = s - d;
    board("market").innerHTML = scenes.market({ price: p, sub: Math.abs(p - 30) < 0.5 ? "0" : "" }); $("output", el).textContent = money(p);
    $(".say", el).innerHTML = Math.abs(p - 30) < 0.5 ? "<strong>שיווי משקל.</strong> 80 פיצות מוצעות, ו-80 נקנות. אף אחד לא רוצה לשנות את המחיר."
      : g > 0 ? `<strong>עודף היצע.</strong> היצרנים מציעים ${n0(s)}, והקונים רוצים ${n0(d)}. נשארות ${n0(s) - n0(d)} פיצות, ולכן המחיר יירד.`
      : `<strong>עודף ביקוש.</strong> הקונים רוצים ${n0(d)}, והיצרנים מציעים ${n0(s)}. חסרות ${n0(d) - n0(s)} פיצות, ולכן המחיר יעלה.`;
  };
  inp.oninput = () => { stop(); paint(+inp.value); };
  $(".btn", el).onclick = () => { stop(); const a = +inp.value; stop = tween(1400, (k) => { const p = a + (30 - a) * k; inp.value = p; paint(p); }); };
  paint(42);
}
{ // Spending when the price changes.
  const el = panel("spend"); let eta = 0.4;
  el.innerHTML = `<div class="opts" role="group" aria-label="סוג הביקוש">${btns([["0.4", "קשיח"], ["1", "יחידתי"], ["2", "גמיש"]], "0.4")}</div><br>` + range("המחיר משתנה מ-30 ל:", 23, 45, 1, 40) + '<div class="out"></div><p class="say" aria-live="polite"></p>';
  const inp = $("input", el);
  const paint = () => {
    const p = +inp.value, q = 80 * (30 / p) ** eta, x = p * q, d = Math.round(x) - 2400;
    board("spend").innerHTML = scenes.spend({ price: p, eta }); $("output", el).textContent = money(p);
    $(".out", el).innerHTML = facts({ "ההוצאות לפני": money(2400), "ההוצאות עכשיו": money(x) });
    const same = p === 30 || eta === 1;
    $(".say", el).innerHTML = p === 30 ? "הזיזו את המחיר, והשוו את המלבן הכחול למסגרת האפורה." : same ? "<strong>ההוצאות לא השתנו.</strong> המחיר והכמות השתנו באותו אחוז, בכיוונים הפוכים."
      : `<strong>ההוצאות ${d > 0 ? "עלו" : "ירדו"}.</strong> ${eta < 1 ? "הכמות כמעט לא זזה, ולכן המחיר הוא שקובע." : "הכמות השתנתה יותר מהמחיר, ולכן היא שקובעת."}`;
  };
  inp.oninput = paint; let stop = () => {};
  pick(el, (v) => { stop(); const a = eta; stop = tween(380, (k) => { eta = k === 1 ? +v : a + (v - a) * k; paint(); }); }); paint();
}
{ // The government fixes a price.
  const el = panel("fixed"); let kind = "max";
  const K = { max: [7.5, 12, 0.5, 8], min: [16, 27, 1, 24], wage: [16, 27, 1, 24] };
  el.innerHTML = `<div class="opts" role="group" aria-label="סוג ההתערבות">${btns([["max", "מחיר מקסימום"], ["min", "מחיר מינימום"], ["wage", "שכר מינימום"]], "max")}</div><br>` + range("המחיר שהממשלה קובעת:", 7.5, 12, 0.5, 8) + '<p class="say" aria-live="polite"></p>';
  const inp = $("input", el);
  const paint = () => {
    const p = +inp.value, m = kind === "max" ? bread : eggs, s = Math.round(m.S(p)), d = Math.round(m.D(p));
    board("fixed").innerHTML = scenes.fixed({ kind, price: p }); $("output", el).textContent = `${n1(p)} ש״ח`;
    $(".say", el).innerHTML = kind === "max"
      ? (p >= 10 ? "<strong>אין השפעה.</strong> השוק ממילא מוכר ב-10. מקסימום משפיע רק מתחת לשיווי המשקל." : `<strong>עודף ביקוש.</strong> רוצים ${d} כיכרות, ומציעים ${s}. חסרות ${d - s}.`)
      : p <= 20 ? "<strong>אין השפעה.</strong> השוק ממילא נמצא ב-20. מינימום משפיע רק מעל שיווי המשקל."
      : kind === "min" ? `<strong>עודף היצע.</strong> מציעים ${s} תבניות, ורוצים ${d}. הממשלה קונה את ${s - d} הנותרות, ומשלמת ${money(p * (s - d))}. זה השטח האדום.`
      : `<strong>אבטלה.</strong> ${s} אנשים רוצים לעבוד, והמעסיקים רוצים ${d}. ${s - d} לא מוצאים עבודה.`;
  };
  inp.oninput = paint; pick(el, (v) => { kind = v; const [a, b, st, x] = K[v]; Object.assign(inp, { min: a, max: b, step: st }); inp.value = x; paint(); }); paint();
}
{ // The size of the tax.
  const el = panel("taxSize");
  el.innerHTML = range("המס על כל פיצה:", 9, 30, 1, 20) + '<div class="out"></div>';
  const inp = $("input", el);
  const paint = () => {
    const t = +inp.value, e = t ? cross(pizza.D, (p) => pizza.S(p - t), 8 + t, 58) : { p: 30, q: 80 };
    board("taxSize").innerHTML = scenes.tax({ id: "ts", tax: t }); $("output", el).textContent = money(t);
    $(".out", el).innerHTML = facts({ "הצרכן משלם, {P1}": `${n1(e.p)} ש״ח`, "היצרן מקבל, {P2}": `${n1(e.p - t)} ש״ח`, "הכמות, {q1}": n0(e.q), "הכנסות הממשלה": money(t * e.q), "פדיון היצרנים": money((e.p - t) * e.q) }) + "<p>שימו לב: המס מתחלק בין הצרכן ליצרן. המחיר לצרכן עולה, אבל בפחות מגובה המס.</p>";
  };
  inp.oninput = paint; paint();
}
{ // Who carries the tax.
  const el = panel("burden"), mini = panel("burdenPick"), T = [["0.33333", "ביקוש קשיח"], ["3", "ביקוש גמיש"], ["1", "גמישות יחידתית"]];
  mini.className = "minis";
  // Right to left on the page gives the same order as on the board: 1 on the right, inelastic on the left.
  mini.innerHTML = [T[2], T[1], T[0]].map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === "0.33333"}">${scenes.burden({ eta: v === "0.33333" ? 1 / 3 : +v, mini: 1, id: "m" + t.length + v[0] })}${t}</button>`).join("");
  el.innerHTML = range("גמישות הביקוש:", -1.4, 1.4, 0.05, -1.1) + '<div class="out"></div><p class="say" aria-live="polite"></p>';
  const inp = $("input", el); let stop = () => {};
  const paint = (l) => {
    const eta = Math.exp(l), b = burden(0.5 / eta), c = b.P1 - 30, r = 30 - b.P2;
    board("burden").innerHTML = scenes.burden({ eta }); $("output", el).textContent = n1(eta);
    $(".out", el).innerHTML = facts({ "על הצרכן, ליחידה": `${n1(c)} ש״ח`, "על היצרן, ליחידה": `${n1(r)} ש״ח`, "הכנסות הממשלה": money(20 * b.q1) });
    $(".say", el).innerHTML = Math.abs(l) < 0.06 ? "<strong>חצי חצי.</strong>" : l < 0 ? "<strong>רוב המס על הצרכן.</strong> הוא לא מוותר על המוצר, ולכן היצרן מעלה לו את המחיר." : "<strong>רוב המס על היצרן.</strong> אם יעלה מחיר, הצרכן יעבור לתחליף.";
  };
  inp.oninput = () => { stop(); $$("button", mini).forEach((b) => b.setAttribute("aria-pressed", false)); paint(+inp.value); };
  pick(mini, (v) => { stop(); const a = +inp.value, z = Math.log(+v); stop = tween(500, (k) => { const l = a + (z - a) * k; inp.value = l; paint(l); }); });
  paint(Math.log(1 / 3));
}
{ // How much subsidy a maximum price needs.
  const el = panel("cap");
  el.innerHTML = range("מחיר המקסימום:", 8, 9.2, 0.1, 9) + '<div class="out"></div>';
  const inp = $("input", el);
  const paint = () => {
    const c = +inp.value, q = bread.D(c), P2 = bisect((p) => bread.S(p) - q, 3, 20);
    board("cap").innerHTML = scenes.bread({ id: "cp", cap: c, qs: 0 }); $("output", el).textContent = `${n1(c)} ש״ח`;
    $(".out", el).innerHTML = facts({ "הסובסידיה לכל כיכר": `${n1(P2 - c)} ש״ח`, "הכמות, {q1}": n0(q), "הוצאות הממשלה": money((P2 - c) * q), "הוצאות הצרכנים": money(c * q), "פדיון היצרנים": money(P2 * q) }) + "<p>הורידו את המחיר ל-8 והשוו לסרטון. ככל שהמחיר לצרכן נמוך יותר, הסובסידיה גדולה יותר. היא גם משולמת על יותר כיכרות, ולכן ההוצאה של הממשלה גדלה מהר.</p>";
  };
  inp.oninput = paint; paint();
}
board("vat").innerHTML = scenes.vat();
panel("cards").innerHTML = CARDS.map(([g, c]) => `<h3>${g}</h3><div class="deck">${c.map(([t, d]) => `<details><summary>${fmt(t)}</summary><p>${fmt(d)}</p></details>`).join("")}</div>`).join("");

/* Videos: captions are inside the picture, and the transcript jumps to each sentence. */
// In the single file build the media sit inside the page. A blob address keeps jumping inside the video working.
const film = (n, ext) => {
  const b = globalThis.MEDIA && MEDIA[`${n}.${ext}`];
  return b ? URL.createObjectURL(new Blob([Uint8Array.from(atob(b), (c) => c.charCodeAt(0))], { type: ext === "mp4" ? "video/mp4" : "image/jpeg" })) : `media/${n}.${ext}`;
};
for (const el of $$("[data-video]")) {
  const n = el.dataset.video, lines = CUES[n].lines; el.className = "film";
  el.innerHTML = `<video controls playsinline preload="metadata" poster="${film(n, "jpg")}" src="${film(n, "mp4")}" aria-label="${el.dataset.label}"></video><details${matchMedia("(min-width: 60rem)").matches ? " open" : ""}><summary>הטקסט של הסרטון</summary><ol>${lines.map(([t, s]) => `<li><button type="button" data-t="${t}">${fmt(s.replace(/\|(\w+)\|/g, "{$1}"))}</button></li>`).join("")}</ol></details>`;
  const v = $("video", el), ol = $("ol", el), bs = $$("[data-t]", el); let now = -1;
  el.onclick = (e) => { const b = e.target.closest("[data-t]"); if (b) { v.currentTime = +b.dataset.t; v.play(); } };
  v.ontimeupdate = () => { // The sentence being said is marked, and stays in view.
    const i = lines.findLastIndex(([t]) => t <= v.currentTime + 0.05); if (i === now) return;
    now = i; bs.forEach((b, k) => b.toggleAttribute("aria-current", k === i));
    if (bs[i]) ol.scrollTo({ top: bs[i].offsetTop - ol.clientHeight / 3, behavior: calm ? "auto" : "smooth" });
  };
}

/* Chapters. */
for (const el of $$("main h1,main h2,main p,main dt,main dd,main li,main td,main summary")) if (/\{[^{}]+\}/.test(el.innerHTML)) el.innerHTML = fmt(el.innerHTML);
const S = $$("main>section"), mins = S.map((s) => +s.dataset.min), steps = $(".steps"), title = (n) => S[n].dataset.title;
const card = (n, cls, text) => `<button type="button" class="${cls}" data-go="${n}" data-n="${n}">${ART[n]}<span>${text}</span><small>${mins[n]} דק׳</small></button>`;
steps.innerHTML = S.map((s, i) => `<button type="button" data-go="${i}" aria-label="${title(i)}" title="${title(i)}"></button>`).join("");
$(".toc").innerHTML = S.slice(1).map((s, i) => `<li>${card(i + 1, "tile", title(i + 1))}</li>`).join("");
S.slice(1).forEach((s, i) => {
  const n = i + 1, cover = document.createElement("header");
  cover.className = "cover"; cover.dataset.n = n; cover.innerHTML = `<div></div>${ART[n]}`;
  cover.firstChild.append($("h1", s), $(".lead", s)); s.prepend(cover);
  if (S[n + 1]) s.insertAdjacentHTML("beforeend", card(n + 1, "onward", `לפרק הבא: ${title(n + 1)}`));
});

function show(n, focus) {
  $$("video").forEach((v) => v.pause());
  if (focus && n > mem.ch && !mem.seen.includes(mem.ch)) mem.seen.push(mem.ch);
  mem.ch = n; save();
  S.forEach((s, i) => (s.hidden = i !== n));
  $$("[data-go]").forEach((b) => { if (b.closest(".steps,.toc")) b.classList.toggle("done", mem.seen.includes(+b.dataset.go)); });
  $$("button", steps).forEach((b, i) => (i === n ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  const left = mins.slice(n).reduce((a, b) => a + b, 0);
  $(".where").textContent = n ? `פרק ${n} מתוך ${S.length - 1}, נשארו כ-${left} דקות` : `כ-${left} דקות`;
  $(".home").hidden = !n;
  if (focus) { scrollTo(0, 0); $("h1", S[n]).focus({ preventScroll: true }); }
}
// The card that was pressed grows into the chapter's cover, and shrinks back on the way home. From the keyboard it is instant.
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go]"); if (!b) return;
  const n = +b.dataset.go, was = mem.ch;
  if (!document.startViewTransition || calm || n === was || !e.detail) return show(n, true);
  const old = $(".cover", S[was]), named = []; const name = (el, v) => { if (el) { el.style.viewTransitionName = v; named.push(el); } };
  if (b.dataset.n) { name(old, "none"); name(b, "cover"); }
  const t = document.startViewTransition(() => { show(n, true); if (b.dataset.n) b.style.viewTransitionName = "none"; if (!n) name($(`.tile[data-n="${was}"]`), "cover"); });
  t.ready.catch(() => {}); // a second click cuts the first one short
  t.finished.finally(() => named.forEach((el) => (el.style.viewTransitionName = "")));
});

function summary() {
  const el = panel("summary"), all = Object.entries(mem.first); if (!el || !all.length) return;
  const weak = new Set(all.filter(([, ok]) => !ok).map(([id]) => {
    if (CHOICE[id] && CHOICE[id][2]) return CHOICE[id][2];
    const base = id.replace(/-\d+$/, ""), q = $(`[data-choice=${base}],[data-rows=${base}],[data-number=${base}],[data-tap=${base}]`);
    return q ? S.indexOf(q.closest("section")) : -1;
  }).filter((i) => i > 0));
  const right = all.filter(([, ok]) => ok).length;
  el.innerHTML = `<p><strong>עד עכשיו: ${right} מתוך ${all.length} נכונות בניסיון הראשון.</strong> ${weak.size ? "כדאי לחזור אל:" : "אין פרק שצריך לחזור אליו."}</p><div class="opts">${[...weak].sort().map((i) => `<button type="button" data-go="${i}">${S[i].dataset.title}</button>`).join("")}</div>`;
}
summary(); show(Math.min(mem.ch, S.length - 1));
