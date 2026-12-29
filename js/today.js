/* Getting going and keeping it: the "start here" card (first visit), the daily goal card, and the review page (#/review).
   Review = quiz questions of lessons you learned, brought back with growing gaps; the ones you got wrong come first.
   State (this browser only): S.goal minutes a day, S.review { "lesson:question": { box, due } }, S.act { date: answers given that day }. */
(function () {
  "use strict";
  const I = window.INFRA, START = "first-week", GOALS = [5, 10, 20, 40], ROUND = 5, GAP = [0, 1, 2, 4, 9, 21];
  let C = null; // ctx from app.js
  const T = (en, he) => C.S.lang === "he" ? he : en;
  const L = (o) => C.L(o), esc = (s) => C.esc(s);
  const plus = (iso, n) => { const d = new Date(iso + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

  // ---------- what to review ----------
  function pool() { // every question of a learned lesson, plus every question answered wrong, with the day it is due
    const S = C.S, now = C.today(), out = [];
    for (const l of C.lessons) {
      (l.quiz || []).forEach((q, i) => {
        const key = l.id + ":" + i, r = S.review[key], a = S.quiz[key], bad = !!a && !a.ok;
        if (!r && !bad && !S.done[l.id]) return;
        // first time: a miss is due now, the rest the day after the lesson
        const due = r ? r.due : bad ? now : plus(String(S.done[l.id]).slice(0, 10), 1);
        out.push({ key, l, q, due, bad: r ? r.box === 1 : bad });
      });
    }
    return out;
  }
  const dueNow = () => { const now = C.today(); return pool().filter(x => x.due <= now); };
  function pick(n) { // misses first, then the longest overdue, not two from the same lesson when it can be avoided
    const xs = dueNow().map(x => ({ x, r: Math.random() })).sort((a, b) => (b.x.bad - a.x.bad) || (a.x.due < b.x.due ? -1 : a.x.due > b.x.due ? 1 : a.r - b.r)).map(o => o.x);
    const out = [], seen = new Set();
    xs.forEach(x => { if (out.length < n && !seen.has(x.l.id)) { seen.add(x.l.id); out.push(x); } });
    xs.forEach(x => { if (out.length < n && !out.includes(x)) out.push(x); });
    return out;
  }
  function grade(x, ok) {
    const S = C.S, old = S.review[x.key], box = ok ? Math.min(5, (old ? old.box : 1) + 1) : 1, now = C.today();
    S.review[x.key] = { box, due: plus(now, GAP[box]) };
    S.act = { [now]: ((S.act || {})[now] || 0) + 1 }; // only today matters
    C.addXP(ok ? 5 : 1);
  }

  function render(app) {
    const items = pick(ROUND); let at = 0, right = 0; const missed = [];
    const head = `<h1>🔁 ${T("Review", "חזרה")}</h1><p class="muted">${T("Questions from lessons you learned, just before you forget them. The ones you got wrong come back first.", "שאלות משיעורים שלמדת, רגע לפני שהן נשכחות. אלה שטעית בהן חוזרות ראשונות.")}</p>`;
    if (!items.length) {
      const next = pool().map(x => x.due).sort()[0];
      app.innerHTML = head + `<div class="card rv-end">${next
        ? `<h2>✓ ${T("Nothing to review today", "אין מה לחזור עליו היום")}</h2><p>${T("The next questions come back on", "השאלות הבאות יחזרו ב-")}${T(" ", "")}${day(next)}.</p><a class="btn primary big" href="#/">${T("Learn something new", "ללמוד משהו חדש")}</a>`
        : `<h2>${T("Your review list is still empty", "רשימת החזרה שלך עדיין ריקה")}</h2><p>${T("Finish a lesson, and its questions will come back here the next day.", "סיים שיעור, והשאלות שלו יחזרו לכאן למחרת.")}</p><a class="btn primary big" href="#/paths/${START}">${T("Start the 7-day week", "להתחיל את השבוע הראשון")}</a>`}</div>`;
      return;
    }
    const end = () => {
      const more = dueNow().length;
      app.innerHTML = head + `<div class="card rv-end" role="status"><h2>${right} ${T("of", "מתוך")} ${items.length} ${T("right", "נכונות")}</h2>
        <p>${missed.length ? T("Read these again. Their questions come back tomorrow:", "שווה לקרוא שוב את אלה. השאלות שלהם יחזרו מחר:") : T("All correct. You'll see these questions again in a few days, with a longer gap each time.", "הכול נכון. השאלות האלה יחזרו בעוד כמה ימים, ובכל פעם אחרי הפסקה ארוכה יותר.")}</p>
        ${missed.length ? `<div class="chips">${[...new Set(missed)].map(l => `<a class="chip" href="#/lesson/${l.id}">${l.icon || "📄"} ${esc(L(l.title))}</a>`).join("")}</div>` : ""}
        <div class="row">${more ? `<button type="button" class="btn primary big" id="rvMore">${T("Another round", "עוד סיבוב")} (${more})</button>` : ""}<a class="btn big" href="#/">${T("Back home", "לעמוד הבית")}</a></div></div>`;
      const m = app.querySelector("#rvMore"); if (m) m.onclick = () => render(app);
      window.scrollTo(0, 0);
    };
    const draw = () => {
      const x = items[at], q = x.q;
      app.innerHTML = head + `<div class="rv-top"><span>${T("Question", "שאלה")} ${at + 1} ${T("of", "מתוך")} ${items.length}</span><a href="#/lesson/${x.l.id}">${x.l.icon || "📄"} ${esc(L(x.l.title))}</a></div>
        <div class="pb-bar"><div style="width:${at / items.length * 100}%"></div></div>
        <div class="quiz-q rv-q"><b>${C.rich(L(q.q))}</b><div class="opts">${q.options.map((o, i) => `<button type="button" class="opt" data-i="${i}">${C.rich(L(o))}</button>`).join("")}</div><div class="explain" role="status" hidden></div></div>
        <div class="row"><button type="button" class="btn primary big" id="rvNext" hidden>${at === items.length - 1 ? T("See the result", "לתוצאה") : T("Next question", "לשאלה הבאה")}</button></div>`;
      const opts = [...app.querySelectorAll(".opt")], nx = app.querySelector("#rvNext");
      opts.forEach(b => { b.onclick = () => {
        const i = +b.dataset.i, ok = i === q.answer;
        opts.forEach(o => { o.disabled = true; if (+o.dataset.i === q.answer) o.classList.add("correct"); else if (o === b) o.classList.add("wrong"); });
        if (ok) right++; else missed.push(x.l);
        grade(x, ok);
        const ex = app.querySelector(".explain"); ex.hidden = false; ex.innerHTML = `<b>${ok ? "✅ " + C.t("correct") : "❌ " + C.t("wrong")}</b> ${C.rich(L(q.explain))}`;
        nx.hidden = false; nx.focus({ preventScroll: true });
      }; });
      nx.onclick = () => { at++; if (at < items.length) draw(); else end(); };
    };
    draw();
  }
  const day = (iso) => new Date(iso + "T00:00:00Z").toLocaleDateString(C.S.lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long", timeZone: "UTC" });

  // ---------- home page ----------
  const starter = () => (I.paths || []).find(p => p.id === START);
  const fresh = () => { const S = C.S; return !S.path && !S.plan && !S.last && !Object.keys(S.done).length; };
  function startCard() { // first visit: one clear first step instead of a wall of topics
    const p = starter(); if (!p) return "";
    const first = p.stages[0].steps[0].lesson, l = C.byId[first]; if (!l) return "";
    return `<section class="start-card"><div><h2>${T("Not sure where to begin? Start here.", "לא יודע מאיפה להתחיל? מתחילים כאן.")}</h2><p>${esc(L(p.blurb))}</p>
      <div class="row"><a class="btn primary big" id="startWeek" href="#/lesson/${first}">${T("Start day 1", "להתחיל את יום 1")} · ${l.minutes || 5} ${C.t("min")}</a><a class="start-more" href="#/paths/${START}">${T("See the whole week", "לראות את כל השבוע")}</a></div></div>
      <ol>${p.stages.map(s => `<li>${esc(L(s.title).split("·").pop().trim())}</li>`).join("")}</ol></section>`;
  }
  function minutesToday() {
    const S = C.S, now = C.today();
    const read = Object.keys(S.done).reduce((a, id) => a + (S.done[id] === now && C.byId[id] ? C.byId[id].minutes || 5 : 0), 0);
    return read + Math.ceil(((S.act || {})[now] || 0) / 2); // about half a minute a question
  }
  function todayCard() { // returning reader: today's goal, the last seven days, and what is waiting for review
    const S = C.S, goal = GOALS.includes(S.goal) ? S.goal : 10, m = minutesToday(), n = dueNow().length, now = C.today(), days = new Set(S.days || []);
    const week = [6, 5, 4, 3, 2, 1, 0].map(k => { const d = plus(now, -k), on = days.has(d), name = new Date(d + "T00:00:00Z").toLocaleDateString(C.S.lang === "he" ? "he-IL" : "en-GB", { weekday: C.S.lang === "he" ? "narrow" : "short", timeZone: "UTC" });
      return `<li class="${on ? "on" : ""} ${k ? "" : "now"}"><span>${name}</span><b aria-label="${on ? T("learned", "למדת") : T("no activity", "בלי פעילות")}">${on ? "✓" : ""}</b></li>`; }).join("");
    return `<section class="card today" aria-label="${T("Today", "היום")}">
      <div class="td-goal"><div class="td-h"><h2>${m >= goal ? `✓ ${T("Today's goal is done", "היעד של היום הושג")}` : T("Today", "היום")}</h2><span><b>${m}</b> ${T("of", "מתוך")} <label class="sr-only" for="tdGoal">${T("Daily goal in minutes", "יעד יומי בדקות")}</label><select class="pl-sel" id="tdGoal">${GOALS.map(g => `<option value="${g}" ${g === goal ? "selected" : ""}>${g}</option>`).join("")}</select> ${C.t("min")}</span></div>
        <div class="pb-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${goal}" aria-valuenow="${Math.min(m, goal)}" aria-label="${T("Daily goal", "יעד יומי")}"><div style="width:${Math.min(100, m / goal * 100)}%"></div></div></div>
      <ol class="td-week">${week}</ol>
      ${n ? `<a class="btn" href="#/review">🔁 ${T("Review", "חזרה על")} ${Math.min(n, ROUND)} ${T(n === 1 ? "question" : "questions", n === 1 ? "שאלה" : "שאלות")}</a>` : `<span class="muted td-none">${T("Nothing to review today", "אין מה לחזור עליו היום")}</span>`}</section>`;
  }

  I.today = {
    init(ctx) { C = ctx; const S = C.S; ["review", "act"].forEach(k => { if (!S[k] || typeof S[k] !== "object") S[k] = {}; }); },
    render, fresh,
    homeCard: () => fresh() ? startCard() : todayCard(),
    mount(app) {
      const b = app.querySelector("#startWeek"); if (b) b.addEventListener("click", () => { C.S.path = START; C.save(); });
      const g = app.querySelector("#tdGoal"); if (g) g.onchange = () => { C.S.goal = +g.value; C.save(); C.render(); };
    }
  };
})();
