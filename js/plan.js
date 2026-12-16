/* My plan: pick a role (or only topics), get an ordered list of lessons, follow it on a progress page.
   Content: content/roles.js. State: S.plan (this browser only). "Done" is the normal "learned" mark of a lesson (S.done), so it is shared with the rest of the app.
   While it is followed, the plan acts as a learning path with the id "my-plan" (asPath), so the lesson bar and "next up" work as for any path.
   Routes: #/plan (progress, or the builder when there is no plan), #/plan/edit, #/plan/role/<id>. */
(function () {
  "use strict";
  const I = window.INFRA, ROLES = I.planRoles || [], TOPICS = I.planTopics || [];
  const PATH_ID = "my-plan", HOURS = [1, 2, 4, 6, 10];
  let C = null; // ctx from app.js
  const T = (en, he) => C.S.lang === "he" ? he : en;
  const L = (o) => C.L(o), esc = (s) => C.esc(s);
  const topic = (id) => TOPICS.find(x => x.id === id), role = (id) => ROLES.find(x => x.id === id);
  const plan = () => C.S.plan;
  const go = (h) => { if (location.hash === h) C.render(); else location.hash = h; };
  const mins = (ids) => ids.reduce((a, id) => a + (C.byId[id].minutes || 5), 0);
  const hm = (m) => { const h = Math.round(m / 30) / 2; return m < 60 ? `${m} ${C.t("min")}` : h === 1 ? T("1 hour", "שעה") : `${h} ${T("hours", "שעות")}`; };
  const weeksTxt = (n) => n === 1 ? T("1 week", "שבוע") : `${n} ${T("weeks", "שבועות")}`;
  const day = (d) => new Date(d).toLocaleDateString(C.S.lang === "he" ? "he-IL" : "en-GB", { day: "numeric", month: "long", year: "numeric" });

  // ---------- building ----------
  const BASICS = ["computers", "linux", "networking"];
  const defaultTopics = (roleId, exp) => {
    const own = role(roleId) ? role(roleId).topics : [];
    return own.length && exp === "new" ? [...BASICS.filter(x => !own.includes(x)), ...own] : own.slice();
  };
  function order(ids, roleId) { // the role's own order; extra basics go first, other extras last
    const own = role(roleId) ? role(roleId).topics : [], extra = TOPICS.filter(x => ids.includes(x.id) && !own.includes(x.id));
    return [...extra.filter(x => x.group === "base").map(x => x.id), ...own.filter(x => ids.includes(x)), ...extra.filter(x => x.group !== "base").map(x => x.id)];
  }
  function build(o) { // -> [{ t: topicId, ls: [lesson ids] }], every lesson once
    const seen = new Set();
    return order(o.topics, o.role).map(id => {
      const x = topic(id), ls = [...x.core, ...(o.depth === "full" ? x.deep : [])]
        .filter(l => C.byId[l] && !seen.has(l) && !(o.exp === "senior" && (C.byId[l].level || 1) === 1));
      ls.forEach(l => seen.add(l)); return { t: id, ls };
    }).filter(s => s.ls.length);
  }

  // ---------- status of one lesson ----------
  const STATUS = [["todo", "To do", "לביצוע"], ["doing", "In progress", "בתהליך"], ["done", "Done", "הושלם"], ["skip", "Skip", "לדלג"]];
  function statusOf(id) {
    if (C.S.done[id]) return "done";
    const own = (plan().st || {})[id]; if (own) return own;
    return (C.S.stepAt || {})[id] > 0 ? "doing" : "todo"; // moved past the first step of the lesson
  }
  function setStatus(id, v) {
    const p = plan(); p.st = p.st || {};
    if (v === "done") { C.S.done[id] = C.today(); delete p.st[id]; } else { delete C.S.done[id]; p.st[id] = v; }
    C.save();
  }
  const stages = () => (plan().stages || []).map(s => ({ t: topic(s.t), ls: s.ls.filter(id => C.byId[id]) })).filter(s => s.t && s.ls.length);
  function stats() {
    const all = stages().flatMap(s => s.ls), active = all.filter(id => statusOf(id) !== "skip"), done = active.filter(id => statusOf(id) === "done"), left = active.filter(id => statusOf(id) !== "done");
    const since = new Date(Date.now() - 6 * 864e5).toISOString().slice(0, 10);
    return { all, active, done, left, leftMin: mins(left), pct: active.length ? Math.round(done.length / active.length * 100) : 0,
      weekMin: mins(done.filter(id => String(C.S.done[id]) >= since)), next: left.find(id => statusOf(id) === "doing") || left[0] || null };
  }
  const titleOf = (p) => role(p.role) ? role(p.role).title : { en: "My own topics", he: "הנושאים שבחרתי" };
  const iconOf = (p) => role(p.role) ? role(p.role).icon : "🧺";
  function asPath() {
    if (!C || !plan()) return undefined;
    return { id: PATH_ID, icon: iconOf(plan()), color: "var(--sign)", title: { en: "My plan", he: "התוכנית שלי" }, blurb: titleOf(plan()),
      stages: stages().map(s => ({ title: s.t.title, steps: s.ls.filter(id => statusOf(id) !== "skip").map(lesson => ({ lesson, why: s.t.why })) })) };
  }
  const follow = () => { C.S.path = PATH_ID; C.S.list = null; C.save(); };

  // ---------- builder ----------
  const EXP = [["new", "I'm new to this", "אני חדש בתחום", "Adds computers, Linux and networking", "מוסיף מחשבים, Linux ורשתות"],
    ["some", "I have some experience", "יש לי קצת ניסיון", "The regular plan", "התוכנית הרגילה"],
    ["senior", "I'm experienced", "אני מנוסה", "Leaves out beginner lessons", "בלי שיעורים למתחילים"]];
  const DEPTH = [["core", "The essentials", "העיקר", "The lessons worth doing first", "השיעורים שכדאי להתחיל בהם"], ["full", "The full plan", "התוכנית המלאה", "Also the deeper lessons", "גם שיעורי העומק"]];
  function viewBuild(app, preset) {
    const p = plan(), o = { role: "", topics: [], exp: "some", depth: "core", hours: 4 };
    if (p) ["role", "topics", "exp", "depth", "hours"].forEach(k => { o[k] = Array.isArray(p[k]) ? p[k].slice() : p[k]; });
    if (preset) { o.role = preset; o.topics = defaultTopics(preset, o.exp); }
    const groups = [...(I.trackGroups || []).map(g => ({ id: g.id === "aiarea" ? "ai" : g.id, title: g.title }))].filter(g => TOPICS.some(x => x.group === g.id));
    const pick = (name, type, v, on, body) => `<label class="pk"><input type="${type}" name="${name}" value="${v}" ${on ? "checked" : ""}><span class="pk-b">${body}</span></label>`;
    const opt = (name, cur) => ([v, en, he, dEn, dHe]) => pick(name, "radio", v, cur === v, `<b>${T(en, he)}</b><small>${T(dEn, dHe)}</small>`);
    app.innerHTML = `<h1>🗓 ${p ? T("Change my plan", "לשנות את התוכנית") : T("Build my learning plan", "לבנות תוכנית לימוד")}</h1>
      <p class="muted">${T("Choose a role, then change the topics as you like. You get an ordered list of lessons and a page that tracks your progress.", "בחר תפקיד, ואז שנה את הנושאים איך שנוח לך. תקבל רשימת שיעורים לפי סדר ועמוד שעוקב אחרי ההתקדמות.")}</p>
      <form id="planForm">
        <fieldset><legend><span class="stp-n">1</span>${T("What's your role, or the one you want?", "מה התפקיד שלך, או זה שאתה רוצה?")}</legend><div class="pk-grid">
          ${ROLES.map(r => pick("role", "radio", r.id, o.role === r.id, `<b>${r.icon} ${esc(L(r.title))}</b><small>${esc(L(r.blurb))}</small>`)).join("")}
          ${pick("role", "radio", "", !o.role, `<b>🧺 ${T("No role, only topics", "בלי תפקיד, רק נושאים")}</b><small>${T("Tick what you want to learn in step 3", "סמן בשלב 3 מה אתה רוצה ללמוד")}</small>`)}</div></fieldset>
        <fieldset><legend><span class="stp-n">2</span>${T("How much?", "כמה?")}</legend>
          <div class="pk-h" id="hExp">${T("Experience", "ניסיון")}</div><div class="pk-grid" role="radiogroup" aria-labelledby="hExp">${EXP.map(opt("exp", o.exp)).join("")}</div>
          <div class="pk-h" id="hDepth">${T("Depth", "עומק")}</div><div class="pk-grid" role="radiogroup" aria-labelledby="hDepth">${DEPTH.map(opt("depth", o.depth)).join("")}</div>
          <label class="pk-h" for="plHours">${T("Hours a week", "שעות בשבוע")}</label><select class="pl-sel" id="plHours" name="hours">${HOURS.map(h => `<option value="${h}" ${h === o.hours ? "selected" : ""}>${h}</option>`).join("")}</select></fieldset>
        <fieldset><legend><span class="stp-n">3</span>${T("Topics", "נושאים")}</legend><p class="muted small">${T("Your role's topics are ticked. Add or remove any.", "הנושאים של התפקיד כבר מסומנים. אפשר להוסיף ולהסיר.")}</p>
          ${groups.map(g => `<div class="pk-h">${esc(L(g.title))}</div><div class="pk-grid">${TOPICS.filter(x => x.group === g.id).map(x =>
            pick("topic", "checkbox", x.id, o.topics.includes(x.id), `<b>${x.icon} ${esc(L(x.title))}</b><small data-n="${x.id}"></small>`)).join("")}</div>`).join("")}</fieldset>
        <div class="plan-sum"><div id="plSum" role="status"></div><button class="btn primary big" id="plGo">${p ? T("Update my plan", "לעדכן את התוכנית") : T("Create my plan", "ליצור את התוכנית")}</button></div>
      </form>`;
    const f = app.querySelector("#planForm"), boxes = [...f.querySelectorAll("[name=topic]")];
    const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
    const draw = () => {
      const ids = build(o).flatMap(s => s.ls), m = mins(ids.filter(id => !C.S.done[id])), known = ids.filter(id => C.S.done[id]).length;
      boxes.forEach(b => { b.checked = o.topics.includes(b.value); });
      TOPICS.forEach(x => { const n = (build(Object.assign({}, o, { topics: [x.id] }))[0] || { ls: [] }).ls; f.querySelector(`[data-n="${x.id}"]`).textContent = n.length ? `${n.length} ${T("lessons", "שיעורים")} · ${hm(mins(n))}` : T("Only beginner lessons", "רק שיעורים למתחילים"); });
      f.querySelector("#plSum").innerHTML = ids.length ? `<b>${ids.length} ${T("lessons", "שיעורים")}</b> · ${hm(m)} · ${T("about", "בערך")} ${weeksTxt(Math.max(1, Math.ceil(m / (o.hours * 60))))}${known ? ` · ${T("already learned", "כבר למדת")}: ${known}` : ""}<br><small class="muted">${T("Reading time only. Practice takes longer.", "זמן קריאה בלבד. תרגול לוקח יותר.")}</small>`
        : T("Choose a role or at least one topic.", "בחר תפקיד או לפחות נושא אחד.");
      f.querySelector("#plGo").disabled = !ids.length;
    };
    f.onchange = (e) => {
      const n = e.target.name, v = e.target.value;
      if (n === "role") { o.role = v; if (v) o.topics = defaultTopics(v, o.exp); }
      else if (n === "exp") { const untouched = o.role && same(o.topics, defaultTopics(o.role, o.exp)); o.exp = v; if (untouched) o.topics = defaultTopics(o.role, v); }
      else if (n === "depth") o.depth = v;
      else if (n === "hours") o.hours = +v;
      else if (n === "topic") o.topics = e.target.checked ? [...o.topics, v] : o.topics.filter(x => x !== v);
      draw();
    };
    f.onsubmit = (e) => {
      e.preventDefault(); const st = build(o); if (!st.length) return;
      C.S.plan = Object.assign({}, o, { stages: st, st: (p && p.st) || {}, start: (p && p.start) || C.today() });
      follow(); C.toast(T("Your plan is ready ✓", "התוכנית מוכנה ✓")); go("#/plan");
    };
    draw();
  }

  // ---------- progress ----------
  let filter = "all"; const openStages = new Set();
  function viewPlan(app) {
    const p = plan(), s = stats(), r = role(p.role), goal = p.hours * 60, nx = s.next && C.byId[s.next], list = stages();
    const count = (k) => k === "all" ? s.all.length : s.all.filter(id => statusOf(id) === k).length;
    const cur = list.find(x => x.ls.includes(s.next));
    let acc = 0;
    const stageHtml = list.map((x, i) => {
      const act = x.ls.filter(id => statusOf(id) !== "skip"), m = mins(act), from = Math.floor(acc / goal) + 1; acc += m; const to = Math.max(from, Math.ceil(acc / goal));
      const d = act.filter(id => statusOf(id) === "done").length, rows = x.ls.filter(id => filter === "all" || statusOf(id) === filter);
      if (!rows.length) return "";
      return `<details class="card pl-stage" data-stage="${x.t.id}" ${filter !== "all" || x === cur || openStages.has(x.t.id) ? "open" : ""}>
        <summary><span class="pl-no">${i + 1}</span> <b>${x.t.icon} ${esc(L(x.t.title))}</b>${act.length && d === act.length ? ` <span class="tag on">✓ ${T("Done", "הושלם")}</span>` : ""}
          <span class="muted small pl-meta">${d}/${act.length} · ${hm(m)} · ${from === to ? `${T("week", "שבוע")} ${from}` : `${T("weeks", "שבועות")} ${from}-${to}`}</span></summary>
        <p class="muted small">${esc(L(x.t.why))}</p>
        <ul class="pl-rows">${rows.map(id => { const l = C.byId[id], v = statusOf(id); return `<li class="pl-row is-${v}"><a href="#/lesson/${id}" data-open><span class="pl-i">${l.icon || "📄"}</span><span><b>${esc(L(l.title))}</b><small class="muted">${l.minutes || 5} ${C.t("min")}${id === s.next ? ` · <mark>${T("next up", "הבא בתור")}</mark>` : ""}</small></span></a>
          <select class="pl-sel" data-id="${id}" aria-label="${esc(T("Status", "סטטוס") + ": " + L(l.title))}">${STATUS.map(([k, en, he]) => `<option value="${k}" ${k === v ? "selected" : ""}>${T(en, he)}</option>`).join("")}</select></li>`; }).join("")}</ul></details>`;
    }).join("");
    app.innerHTML = `<h1>🗓 ${T("My plan", "התוכנית שלי")}</h1><p class="pl-role">${iconOf(p)} <b>${esc(L(titleOf(p)))}</b> <span class="muted">· ${T("started", "התחלה")}: ${day(p.start)}</span></p>
      <div class="card pl-top">
        <div class="pl-num"><b>${s.pct}%</b><span>${s.done.length} ${T("of", "מתוך")} ${s.active.length} ${T("lessons", "שיעורים")}</span></div>
        <div class="pb-bar" role="progressbar" aria-valuenow="${s.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${T("Plan progress", "התקדמות בתוכנית")}"><div style="width:${s.pct}%"></div></div>
        <dl class="pl-facts"><div><dt>${T("Last 7 days", "7 הימים האחרונים")}</dt><dd>${s.weekMin} ${T("of", "מתוך")} ${goal} ${C.t("min")}</dd></div><div><dt>${T("Left", "נשאר")}</dt><dd>${s.left.length ? hm(s.leftMin) : "0"}</dd></div>
          <div><dt>${T(`Finish at ${p.hours} h a week`, `סיום בקצב של ${p.hours} שעות בשבוע`)}</dt><dd>${s.left.length ? day(Date.now() + s.leftMin / goal * 7 * 864e5) : T("Finished", "סיימת")}</dd></div></dl>
        ${nx ? `<a class="btn primary big" href="#/lesson/${nx.id}" data-open>${s.done.length || statusOf(nx.id) === "doing" ? T("Continue", "להמשיך") : T("Start", "להתחיל")}: ${nx.icon || "📄"} ${esc(L(nx.title))}</a>`
          : `<p style="margin:0"><b>🏁 ${T("You finished the plan.", "סיימת את התוכנית.")}</b> ${T("Pick a path below to go further, or change the plan.", "בחר מסלול למטה כדי להמשיך, או שנה את התוכנית.")}</p>`}
        ${nx && C.S.path !== PATH_ID ? `<button type="button" class="btn" id="plFollow">${T("Show this plan on the home page", "להציג את התוכנית בעמוד הבית")}</button>` : ""}</div>
      <div class="row pl-filters" role="group" aria-label="${T("Filter by status", "סינון לפי סטטוס")}">${[["all", "All", "הכול"], ...STATUS].map(([k, en, he]) => `<button type="button" class="btn small ${filter === k ? "primary" : ""}" aria-pressed="${filter === k}" data-f="${k}">${T(en, he)} (${count(k)})</button>`).join("")}</div>
      ${stageHtml || `<p class="muted">${T("No lessons with this status.", "אין שיעורים בסטטוס הזה.")}</p>`}
      <h2>${T("Practise along the way", "לתרגל בדרך")}</h2><div class="chips"><a class="chip" href="#/oncall">📟 ${C.t("navOncall")}</a><a class="chip" href="#/play">🎮 ${C.t("navPlay")}</a><a class="chip" href="#/decide">⚖ ${C.t("navDecide")}</a><a class="chip" href="#/interview">🎯 ${C.t("navInterview")}</a></div>
      ${r ? `<h2>${T("After the plan", "אחרי התוכנית")}</h2><div class="chips">${r.paths.map(id => (I.paths || []).find(x => x.id === id)).filter(Boolean).map(x => `<a class="chip path" href="#/paths/${x.id}">${x.icon} ${esc(L(x.title))}</a>`).join("")}</div>` : ""}
      <div class="row pl-tools"><a class="btn" href="#/plan/edit">✏ ${T("Change the plan", "לשנות את התוכנית")}</a><button type="button" class="btn" id="plShare">🔗 ${T("Copy link to share", "להעתיק קישור לשיתוף")}</button><button type="button" class="btn" id="plDel">🗑 ${T("Delete the plan", "למחוק את התוכנית")}</button></div>
      <p class="muted small">${T("The plan is saved only in this browser. To move it to another device, export your progress from the home page. Deleting the plan keeps the lessons you learned.", "התוכנית נשמרת רק בדפדפן הזה. כדי להעביר אותה למכשיר אחר, ייצא את ההתקדמות מעמוד הבית. מחיקת התוכנית לא מוחקת שיעורים שלמדת.")}</p>`;
    const re = (sel) => { const y = window.scrollY; viewPlan(app); window.scrollTo(0, y); const el = sel && app.querySelector(sel); if (el) el.focus({ preventScroll: true }); };
    app.querySelectorAll("[data-open]").forEach(a => a.addEventListener("click", follow));
    app.querySelectorAll("select[data-id]").forEach(x => { x.onchange = () => { openStages.add(x.closest("[data-stage]").dataset.stage); setStatus(x.dataset.id, x.value); re(`select[data-id="${x.dataset.id}"]`); }; });
    app.querySelectorAll("[data-f]").forEach(x => { x.onclick = () => { filter = x.dataset.f; re(`[data-f="${filter}"]`); }; });
    app.querySelectorAll("[data-stage] > summary").forEach(x => x.addEventListener("click", () => { const d = x.parentNode; openStages[d.open ? "delete" : "add"](d.dataset.stage); }));
    const fb = app.querySelector("#plFollow"); if (fb) fb.onclick = () => { follow(); re(); };
    app.querySelector("#plShare").onclick = () => C.copy(location.href.split("#")[0] + I.lists.shareHash({ title: L(titleOf(p)), items: s.active.map(id => ({ r: "lesson/" + id })) }));
    let armed = false;
    app.querySelector("#plDel").onclick = (e) => {
      if (!armed) { armed = true; e.target.textContent = T("Click again to delete", "לחץ שוב כדי למחוק"); return; }
      C.S.plan = null; if (C.S.path === PATH_ID) C.S.path = null; openStages.clear(); filter = "all"; C.save(); go("#/plan");
    };
  }

  I.plan = {
    PATH_ID,
    init(ctx, pathById) { C = ctx; Object.defineProperty(pathById, PATH_ID, { get: asPath, enumerable: false }); },
    render(app, args) { if (args[0] === "role" && role(args[1])) viewBuild(app, args[1]); else if (!plan() || args[0] === "edit") viewBuild(app); else viewPlan(app); },
    homeCard(first) { // top of the home page: the role picker on a first visit, one line for others, progress when there is a plan
      if (plan()) {
        const s = stats();
        return `<a class="card pl-home" href="#/plan"><b>🗓 ${T("My plan", "התוכנית שלי")}: ${esc(L(titleOf(plan())))}</b><span class="muted">${s.done.length}/${s.active.length} · ${s.left.length ? `${T("left", "נשאר")}: ${hm(s.leftMin)}` : T("Finished", "סיימת")}</span><span class="pb-bar"><div style="width:${s.pct}%"></div></span></a>`;
      }
      if (!first) return `<a class="card pl-home" href="#/plan"><b>🗓 ${T("Build a learning plan for your role", "לבנות תוכנית לימוד לפי התפקיד שלך")}</b><span class="muted">${T("Choose a role or topics, get an ordered list and track it.", "בוחרים תפקיד או נושאים, מקבלים רשימה מסודרת ועוקבים אחריה.")}</span></a>`;
      return `<section class="pl-pick"><h2>${T("What's your role, or the one you want?", "מה התפקיד שלך, או זה שאתה רוצה?")}</h2><p class="muted">${T("Choose one and get a learning plan you can change.", "בחר אחד ותקבל תוכנית לימוד שאפשר לשנות.")}</p>
        <div class="chips">${ROLES.map(r => `<a class="chip" href="#/plan/role/${r.id}">${r.icon} ${esc(L(r.title))}</a>`).join("")}<a class="chip path" href="#/plan">🧺 ${T("Only topics", "רק נושאים")}</a></div></section>`;
    }
  };
})();
