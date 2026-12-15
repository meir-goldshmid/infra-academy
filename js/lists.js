/* Reading lists: save lessons (or one step of a lesson), on-call scenarios, design cases and coding problems, then go through them one after another.
   A list is plain text, one item per line, so it can be typed, pasted or shared as a link:
     k8s-resources                     a lesson id (or a full link to it)
     k8s-hpa-deep#2 | the formula      only step 2 (the second section), with a note
     oncall/oom-crashloop              also: decide/<id>, interview/design/<id>, interview/code/<id>
   Lists live in the app state (localStorage); a share link carries the whole list after the "#", so it never reaches a server. */
(function () {
  "use strict";
  const I = window.INFRA;
  const KINDS = ["lesson", "oncall", "decide", "interview/design", "interview/code"];
  const MAX_ITEMS = 200;
  let C = null; // ctx from app.js
  const T = (en, he) => C.S.lang === "he" ? he : en;
  const esc = (s) => C.esc(s);
  const lists = () => { if (!Array.isArray(C.S.lists)) C.S.lists = []; return C.S.lists; };
  const byListId = (id) => lists().find(x => x.id === id);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---------- what an item points at ----------
  function target(it) {
    const [, kind, id] = String(it.r).match(/^(.*)\/([^/]+)$/) || [];
    if (kind === "lesson") { const l = C.byId[id]; return l && { icon: l.icon || "📄", title: C.L(l.title), min: l.minutes || 5, lesson: l }; }
    if (kind === "oncall" || kind === "decide") { const s = I.scenarios.find(x => x.id === id && (x.kind === "design") === (kind === "decide")); return s && { icon: s.icon || "📟", title: C.L(s.title), min: 8 }; }
    if (kind === "interview/design") { const d = (I.designs || []).find(x => x.id === id); return d && { icon: d.icon || "🏛️", title: C.L(d.title), min: 15 }; }
    if (kind === "interview/code") { const p = (I.problems || []).find(x => x.id === id); return p && { icon: p.icon || "🧩", title: C.L(p.title), min: 15 }; }
    return null;
  }
  const secTitle = (it) => { const x = target(it); const s = x && x.lesson && it.s && x.lesson.sections[it.s - 1]; return s ? C.strip(C.L(s.h)).trim() : ""; };
  const hrefOf = (it) => `#/${it.r}${it.s ? "/" + it.s : ""}`;
  const isDone = (it) => !!it.d || (!it.s && it.r.startsWith("lesson/") && !!C.S.done[it.r.slice(7)]);
  const minutesOf = (it) => { const x = target(it); return x ? (it.s ? 2 : x.min) : 0; };
  const firstOpen = (ls) => ls.items.findIndex(it => !isDone(it));

  // ---------- text format ----------
  const line = (it) => it.r.replace(/^lesson\//, "") + (it.s ? "#" + it.s : "") + (it.n ? " | " + it.n : "");
  const toText = (ls) => ls.items.map(line).join("\n");
  const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9א-ת]+/g, " ").trim();
  function resolve(raw) { // one line -> item, or null when nothing matches
    const bar = raw.indexOf("|");
    let ref = (bar < 0 ? raw : raw.slice(0, bar)).trim(); const n = bar < 0 ? "" : raw.slice(bar + 1).trim().slice(0, 600);
    ref = ref.replace(/^(\d+[.)]|[-*•])\s+/, "");                           // "1. id", "- id"
    const link = ref.match(/#\/(\S+)$/); if (link) ref = link[1];             // a pasted link
    let s = 0; const m = ref.match(/^(\S+?)(?:#|\/)(\d{1,2})$/); if (m) { ref = m[1]; s = +m[2]; }
    const tryRefs = KINDS.some(k => ref.startsWith(k + "/")) ? [ref] : KINDS.map(k => k + "/" + ref);
    for (const r of tryRefs) {
      const x = target({ r }); if (!x) continue;
      const it = { r }; if (s && x.lesson && s <= x.lesson.sections.length) it.s = s; if (n) it.n = n; return it;
    }
    const q = norm(ref); // last chance: the exact title, in either language
    const l = q && C.lessons.find(y => norm(y.title.en) === q || norm(y.title.he) === q);
    if (!l) return null;
    const it = { r: "lesson/" + l.id }; if (n) it.n = n; return it;
  }
  function parse(text) {
    const items = [], bad = [];
    String(text).split(/\r?\n/).map(x => x.trim()).filter(Boolean).slice(0, MAX_ITEMS).forEach(x => { const it = resolve(x); if (it) items.push(it); else bad.push(x); });
    return { items, bad };
  }
  const b64 = (s) => { let b = ""; new TextEncoder().encode(s).forEach(c => b += String.fromCharCode(c)); return btoa(b).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0)));
  const shareHash = (ls) => "#/lists/add/" + b64(ls.title + "\n" + toText(ls));

  // ---------- changes ----------
  const key = (it) => it.r + "#" + (it.s || 0);
  function create(title, items) { const ls = { id: uid(), title: (title || T("Reading list", "רשימת קריאה")).slice(0, 80), items: items || [], at: new Date().toISOString().slice(0, 10) }; lists().unshift(ls); C.save(); return ls; }
  function toggle(ls, it) { const i = ls.items.findIndex(x => key(x) === key(it)); if (i >= 0) ls.items.splice(i, 1); else ls.items.push(it); C.save(); return i < 0; }
  const savedAnywhere = (r) => lists().some(ls => ls.items.some(it => it.r === r));

  // ---------- current position: which item of the active list is on screen ----------
  function position(hash) {
    const ls = byListId(C.S.list); if (!ls) return null;
    const m = hash.match(/^(lesson|oncall|decide|interview\/design|interview\/code)\/([^/]+)(?:\/(\d+))?$/); if (!m) return null;
    const r = m[1] + "/" + m[2], s = +m[3] || 0;
    let i = ls.items.findIndex(it => it.r === r && (it.s || 0) === s);
    if (i < 0) i = ls.items.findIndex(it => it.r === r);
    return i < 0 ? null : { ls, i, it: ls.items[i], prev: ls.items[i - 1], next: ls.items[i + 1] };
  }
  function bar(hash) { // shown above whatever page the item opens
    const old = document.getElementById("listBar"); if (old) old.remove();
    const p = position(hash); if (!p) return;
    const el = document.createElement("div"); el.id = "listBar"; el.className = "listbar";
    const nx = p.next && target(p.next);
    el.innerHTML = `<div class="lb-main"><a href="#/lists/${p.ls.id}"><b>🔖 ${esc(p.ls.title)}</b></a><span class="tag">${p.i + 1}/${p.ls.items.length}</span>
        ${p.it.s ? `<span class="tag on">${T("only step", "רק צעד")} ${p.it.s}</span>` : ""}<span class="spacer"></span>
        ${p.prev ? `<a class="btn small" href="${hrefOf(p.prev)}">${T("Back", "הקודם")}</a>` : ""}
        <a class="btn small primary" id="lbNext" href="${p.next ? hrefOf(p.next) : "#/lists/" + p.ls.id}">${nx ? `${T("Next", "הבא")}: ${nx.icon} ${esc(nx.title)}` : T("Finish the list ✓", "סיום הרשימה ✓")}</a>
        <button type="button" class="btn small" id="lbStop" aria-label="${T("Stop following this list", "להפסיק לעקוב אחרי הרשימה")}">✕</button></div>
      ${p.it.n ? `<div class="lb-note">💡 ${esc(p.it.n)}</div>` : ""}`;
    const app = document.getElementById("app"); app.parentNode.insertBefore(el, app); app.insertAdjacentElement("afterbegin", el);
    el.querySelector("#lbNext").addEventListener("click", () => { p.it.d = 1; C.save(); });
    el.querySelector("#lbStop").onclick = () => { C.S.list = null; C.save(); el.remove(); };
  }

  // ---------- save button + panel on a lesson ----------
  const saveLabel = (r) => savedAnywhere(r) ? "🔖 " + T("Saved", "נשמר") : "🔖 " + T("Save", "שמירה");
  function mountSave(btn, l, curSection) { // curSection(): 1-based number of the section on screen, or 0
    const r = "lesson/" + l.id; btn.textContent = saveLabel(r);
    let panel = null;
    const draw = () => {
      const s = curSection(), title = s ? C.strip(C.L(l.sections[s - 1].h)).trim() : "";
      const row = (ls) => { const has = (n) => ls.items.some(it => it.r === r && (it.s || 0) === n);
        return `<div class="sv-row"><a href="#/lists/${ls.id}">${esc(ls.title)}</a><span class="muted small">${ls.items.length}</span><span class="spacer"></span>
          <button type="button" class="btn small ${has(0) ? "good" : ""}" aria-pressed="${has(0)}" data-l="${ls.id}" data-s="0">${has(0) ? "✓ " : "+ "}${T("Lesson", "שיעור")}</button>
          ${s ? `<button type="button" class="btn small ${has(s) ? "good" : ""}" aria-pressed="${has(s)}" data-l="${ls.id}" data-s="${s}">${has(s) ? "✓ " : "+ "}${T("This step", "הצעד הזה")}</button>` : ""}</div>`; };
      panel.innerHTML = `${s ? `<p class="muted small" style="margin:0 0 8px">${T("Step on screen", "הצעד שעל המסך")}: <b>${esc(title)}</b></p>` : ""}${lists().map(row).join("")}
        <form class="sv-new"><input type="text" class="ask-in" maxlength="80" aria-label="${T("New list name", "שם לרשימה חדשה")}" placeholder="${T("New list name", "שם לרשימה חדשה")}"><button class="btn small primary">${T("Create and save", "ליצור ולשמור")}</button></form>`;
      panel.querySelectorAll("[data-l]").forEach(b => b.onclick = () => {
        const it = { r }; if (+b.dataset.s) it.s = +b.dataset.s;
        const added = toggle(byListId(b.dataset.l), it); C.toast(added ? T("Saved ✓", "נשמר ✓") : T("Removed", "הוסר")); btn.textContent = saveLabel(r); draw();
      });
      panel.querySelector("form").onsubmit = (e) => { e.preventDefault(); create(panel.querySelector("input").value.trim(), [{ r }]); C.toast(T("Saved ✓", "נשמר ✓")); btn.textContent = saveLabel(r); draw(); };
    };
    btn.setAttribute("aria-expanded", "false");
    btn.onclick = () => {
      if (panel) { panel.remove(); panel = null; btn.setAttribute("aria-expanded", "false"); return; }
      panel = document.createElement("div"); panel.className = "card save-panel"; btn.closest(".lesson-meta").insertAdjacentElement("afterend", panel); btn.setAttribute("aria-expanded", "true"); draw();
    };
    return { refresh: () => { if (panel) draw(); } };
  }

  // ---------- pages ----------
  const stats = (ls) => { const d = ls.items.filter(isDone).length, left = ls.items.filter(it => !isDone(it)).reduce((a, it) => a + minutesOf(it), 0); return { d, left, pct: ls.items.length ? Math.round(d / ls.items.length * 100) : 0 }; };
  function card(ls) {
    const s = stats(ls);
    return `<a class="card path-card ${C.S.list === ls.id ? "active" : ""}" href="#/lists/${ls.id}"><div class="pc-head"><span class="ticon">🔖</span><h3>${esc(ls.title)}</h3></div>
      <div class="row"><span class="tag">${s.d}/${ls.items.length} ✓</span>${s.left ? `<span class="tag">⏱ ${s.left} ${C.t("min")}</span>` : ""}</div><div class="pb-bar"><div style="width:${s.pct}%"></div></div></a>`;
  }
  function start(ls) { const i = Math.max(0, firstOpen(ls)); if (!ls.items.length) return; C.S.list = ls.id; C.save(); location.hash = hrefOf(ls.items[i]); }
  const go = (h) => { if (location.hash === h) C.render(); else location.hash = h; };
  const FORMAT_HELP = () => `<p class="muted small">${T("One item per line: a lesson id, a link or an exact title.", "פריט אחד בכל שורה: מזהה שיעור, קישור או כותרת מדויקת.")}
    ${T("Add <code>#2</code> for only the second section, and <code>| note</code> for a note.", "הוספת <code>#2</code> שומרת רק את הסעיף השני, והוספת <code>| note</code> שומרת הערה.")}</p>`;
  const EXAMPLE = "k8s-resources\nk8s-hpa-deep#1 | the formula\noncall/oom-crashloop";
  const badBox = (bad) => bad.length ? `<div class="card" role="status" style="border-color:var(--warn)"><b>⚠️ ${T("Not found, so not added:", "לא נמצאו, ולכן לא נוספו:")}</b><ul>${bad.map(x => `<li><bdi>${esc(x)}</bdi></li>`).join("")}</ul></div>` : "";

  function viewAll(app) {
    app.innerHTML = `<h1>🔖 ${T("My reading lists", "רשימות הקריאה שלי")}</h1><p class="muted">${T("Save lessons or single steps, put them in order, and read them one after another. Saved only in this browser.", "שומרים שיעורים או צעדים בודדים, מסדרים אותם, וקוראים אחד אחרי השני. נשמר רק בדפדפן הזה.")}</p>
      ${lists().length ? `<div class="grid">${lists().map(card).join("")}</div>` : `<div class="card"><p style="margin:0">${T("No lists yet. Press 🔖 Save inside any lesson, or write one here.", "עוד אין רשימות. אפשר ללחוץ על 🔖 שמירה בתוך כל שיעור, או לכתוב רשימה כאן.")}</p></div>`}
      <h2>${T("New list", "רשימה חדשה")}</h2>
      <form class="card list-form" id="newList"><label>${T("Name", "שם")}<input type="text" class="ask-in" id="nlTitle" maxlength="80" placeholder="${T("For tomorrow", "למחר")}"></label>
        <label>${T("Items, one per line", "פריטים, אחד בכל שורה")}<textarea class="notes" id="nlText" dir="ltr" rows="6" placeholder="${EXAMPLE}"></textarea></label>${FORMAT_HELP()}
        <div class="row"><button class="btn primary">${T("Create list", "ליצור רשימה")}</button></div><div id="nlBad"></div></form>`;
    app.querySelector("#newList").onsubmit = (e) => {
      e.preventDefault(); const ta = app.querySelector("#nlText"), { items, bad } = parse(ta.value);
      if (bad.length) { app.querySelector("#nlBad").innerHTML = badBox(bad); if (!items.length) return; }
      const ls = create(app.querySelector("#nlTitle").value.trim(), items);
      if (bad.length) C.toast(T("Some lines were not found", "חלק מהשורות לא נמצאו")); pendingBad = bad; go("#/lists/" + ls.id);
    };
  }
  let pendingBad = [];

  function viewImport(app, code) {
    let title, res;
    try { const txt = unb64(code), k = txt.indexOf("\n"); title = (k < 0 ? txt : txt.slice(0, k)).slice(0, 80); res = parse(k < 0 ? "" : txt.slice(k + 1)); } catch (e) { res = null; }
    if (!res || !res.items.length) { app.innerHTML = `<h1>🔖 ${T("This list link is broken", "הקישור לרשימה לא תקין")}</h1><p>${T("It may have been cut when it was copied. Ask for it again, or build a list yourself.", "אולי הוא נחתך בהעתקה. בקש אותו שוב, או בנה רשימה בעצמך.")}</p><a class="btn" href="#/lists">${T("My lists", "הרשימות שלי")}</a>`; return; }
    const same = lists().find(x => x.title === title && toText(x) === toText({ items: res.items }));
    app.innerHTML = `<h1>🔖 ${esc(title)}</h1><p class="muted">${T("A shared list", "רשימה משותפת")}: ${res.items.length} ${T("items", "פריטים")} · ⏱ ${res.items.reduce((a, it) => a + minutesOf(it), 0)} ${C.t("min")}</p>
      <div class="row" style="margin:14px 0"><button class="btn primary big" id="impGo">${same ? T("Continue this list", "להמשיך ברשימה") : T("Save and start reading", "לשמור ולהתחיל לקרוא")}</button>${same ? "" : `<button class="btn big" id="impSave">${T("Only save", "רק לשמור")}</button>`}</div>
      ${badBox(res.bad)}<ol class="rl">${res.items.map((it, i) => row(it, i, false)).join("")}</ol>`;
    const keep = () => same || create(title, res.items);
    app.querySelector("#impGo").onclick = () => start(keep());
    const b = app.querySelector("#impSave"); if (b) b.onclick = () => go("#/lists/" + keep().id);
  }

  function row(it, i, edit) {
    const x = target(it), d = isDone(it);
    const body = x ? `<a class="rl-t" href="${hrefOf(it)}" data-open="${i}"><b>${x.icon} ${esc(x.title)}</b>${it.s ? `<span class="tag on">${T("step", "צעד")} ${it.s}: ${esc(secTitle(it))}</span>` : ""}${it.n ? `<span class="rl-n">${esc(it.n)}</span>` : ""}</a><span class="tag">⏱ ${minutesOf(it)} ${C.t("min")}</span>`
      : `<span class="rl-t muted">${esc(it.r)} (${T("no longer exists", "כבר לא קיים")})</span>`;
    return `<li class="card rl-item ${edit && d ? "done" : ""}">${edit ? `<button type="button" class="rl-c" data-tick="${i}" aria-pressed="${d}" aria-label="${T("Mark as read", "סימון כנקרא")}">${d ? "✓" : i + 1}</button>` : `<span class="rl-c">${i + 1}</span>`}${body}
      ${edit ? `<span class="rl-b"><button type="button" class="btn small" data-up="${i}" ${i ? "" : "disabled"} aria-label="${T("Move up", "להזיז למעלה")}">↑</button><button type="button" class="btn small" data-down="${i}" aria-label="${T("Move down", "להזיז למטה")}">↓</button><button type="button" class="btn small" data-rm="${i}" aria-label="${T("Remove from list", "להסיר מהרשימה")}">✕</button></span>` : ""}</li>`;
  }

  function viewOne(app, ls) {
    const s = stats(ls), i = firstOpen(ls), bad = pendingBad; pendingBad = [];
    app.innerHTML = `<div class="crumbs"><a href="#/lists">${T("My reading lists", "רשימות הקריאה שלי")}</a></div>
      <h1>🔖 ${esc(ls.title)}</h1>
      <div class="row"><span class="tag">${s.d}/${ls.items.length} ✓</span>${s.left ? `<span class="tag">⏱ ${T("left", "נשארו")} ${s.left} ${C.t("min")}</span>` : ""}</div>
      <div class="pb-bar" style="margin:10px 0"><div style="width:${s.pct}%"></div></div>
      <div class="row" style="margin:12px 0">${ls.items.length ? `<button class="btn primary big" id="lsGo">${s.d && i >= 0 ? T("Continue reading", "להמשיך לקרוא") : i < 0 ? T("Read again", "לקרוא שוב") : T("Start reading", "להתחיל לקרוא")}</button>` : ""}
        <button class="btn" id="lsShare">🔗 ${T("Copy link", "העתקת קישור")}</button><button class="btn" id="lsEdit" aria-expanded="false">✏️ ${T("Edit as text", "עריכה כטקסט")}</button><button class="btn" id="lsDel">🗑️ ${T("Delete list", "מחיקת הרשימה")}</button></div>
      <form class="card list-form" id="edForm" hidden><label>${T("Name", "שם")}<input type="text" class="ask-in" id="edTitle" maxlength="80"></label><label>${T("Items, one per line", "פריטים, אחד בכל שורה")}<textarea class="notes" id="edText" dir="ltr" rows="10"></textarea></label>${FORMAT_HELP()}<div class="row"><button class="btn primary">${T("Save changes", "לשמור שינויים")}</button></div></form>
      <div id="lsBad">${badBox(bad)}</div>
      ${ls.items.length ? `<ol class="rl">${ls.items.map((it, k) => row(it, k, true)).join("")}</ol>` : `<p class="muted">${T("This list is empty. Add a line below, or press 🔖 Save inside a lesson.", "הרשימה ריקה. אפשר להוסיף שורה למטה, או ללחוץ על 🔖 שמירה בתוך שיעור.")}</p>`}
      <form class="sv-new" id="addForm"><input type="text" class="ask-in" id="addIn" autocomplete="off" aria-label="${T("Add by id or title", "הוספה לפי מזהה או כותרת")}" placeholder="${T("Add by id or title", "הוספה לפי מזהה או כותרת")}"><button class="btn">${T("Add", "להוסיף")}</button></form><div id="addSug" class="chips"></div>`;
    const $ = (q) => app.querySelector(q), re = () => { C.save(); const y = window.scrollY; viewOne(app, ls); window.scrollTo(0, y); };
    if ($("#lsGo")) $("#lsGo").onclick = () => { if (i < 0) { C.S.list = ls.id; C.save(); location.hash = hrefOf(ls.items[0]); } else start(ls); };
    $("#lsShare").onclick = () => C.copy(location.href.split("#")[0] + shareHash(ls));
    $("#lsEdit").onclick = () => { const f = $("#edForm"); f.hidden = !f.hidden; $("#lsEdit").setAttribute("aria-expanded", String(!f.hidden)); $("#edTitle").value = ls.title; $("#edText").value = toText(ls); if (!f.hidden) $("#edText").focus(); };
    $("#edForm").onsubmit = (e) => { e.preventDefault(); const p = parse($("#edText").value), ticks = new Map(ls.items.map(it => [key(it), it.d])); p.items.forEach(it => { if (ticks.get(key(it))) it.d = 1; }); ls.title = $("#edTitle").value.trim().slice(0, 80) || ls.title; ls.items = p.items; pendingBad = p.bad; re(); };
    let armed = false;
    $("#lsDel").onclick = (e) => { if (!armed) { armed = true; e.target.textContent = T("Click again to delete", "לחץ שוב כדי למחוק"); return; } C.S.lists = lists().filter(x => x !== ls); if (C.S.list === ls.id) C.S.list = null; C.save(); go("#/lists"); };
    app.querySelectorAll("[data-open]").forEach(a => a.addEventListener("click", () => { C.S.list = ls.id; C.save(); }));
    app.querySelectorAll("[data-tick]").forEach(b => b.onclick = () => { const it = ls.items[+b.dataset.tick]; if (it.d) delete it.d; else if (isDone(it)) { C.toast(T("This lesson is already marked as learned", "השיעור הזה כבר מסומן כנלמד")); return; } else it.d = 1; re(); });
    const move = (a, b) => { if (b < 0 || b >= ls.items.length) return; const x = ls.items.splice(a, 1)[0]; ls.items.splice(b, 0, x); re(); };
    app.querySelectorAll("[data-up]").forEach(b => b.onclick = () => move(+b.dataset.up, +b.dataset.up - 1));
    app.querySelectorAll("[data-down]").forEach(b => b.onclick = () => move(+b.dataset.down, +b.dataset.down + 1));
    app.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { ls.items.splice(+b.dataset.rm, 1); re(); });
    const add = (txt) => { const it = resolve(txt); if (!it) return false; if (ls.items.some(x => key(x) === key(it))) { C.toast(T("Already in the list", "כבר ברשימה")); return true; } ls.items.push(it); re(); const n = app.querySelector("#addIn"); if (n) n.focus(); return true; };
    const suggest = () => {
      const q = norm($("#addIn").value.split("|")[0]).split(" ").filter(Boolean); const box = $("#addSug"); if (!q.length) { box.innerHTML = ""; return; }
      const hits = C.lessons.filter(l => { const h = norm(l.id + " " + l.title.en + " " + l.title.he); return q.every(w => h.includes(w)); }).slice(0, 8);
      box.innerHTML = hits.map(l => `<button type="button" class="chip" data-add="${l.id}">${l.icon || "📄"} ${esc(C.L(l.title))}</button>`).join("") || `<span class="muted small">${T("No lesson matches", "אין שיעור שמתאים")}</span>`;
      box.querySelectorAll("[data-add]").forEach(b => b.onclick = () => add(b.dataset.add));
    };
    $("#addIn").oninput = suggest;
    $("#addForm").onsubmit = (e) => { e.preventDefault(); if (!$("#addIn").value.trim()) return; if (!add($("#addIn").value)) { suggest(); C.toast(T("Pick a lesson from the suggestions", "בחר שיעור מההצעות")); } };
  }

  I.lists = {
    init(ctx) { C = ctx; },
    render(app, args) { if (args[0] === "add") return viewImport(app, args[1] || ""); const ls = args[0] && byListId(args[0]); if (ls) viewOne(app, ls); else viewAll(app); },
    bar, mountSave, position, hrefOf, parse, shareHash,
    homeCard() { const ls = byListId(C.S.list) || lists()[0]; return ls && firstOpen(ls) >= 0 ? `<div class="sec-h"><h2>🔖 ${T("My reading lists", "רשימות הקריאה שלי")}</h2><a href="#/lists">${T("All lists", "כל הרשימות")} ›</a></div><div class="grid">${card(ls)}</div>` : ""; }
  };
})();
