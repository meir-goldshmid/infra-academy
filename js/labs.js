/* Labs UI: #/labs (the level ladder) and #/labs/<id> (mission, terminal, editor, live diagram, interview follow-ups).
   The engine (js/labs-core.js + plugins) owns the world; this file only draws it and passes commands in. */
(function () {
  "use strict";
  const I = window.INFRA; const E = I.labEngine;
  const LEVELS = [
    { n: 1, en: "Junior", he: "Junior", den: "Run it, read it, fix the obvious.", dhe: "להריץ, לקרוא את הפלט, לתקן את המובן מאליו." },
    { n: 2, en: "Mid", he: "Mid", den: "Debug alone: find the cause, not only the symptom.", dhe: "לדבג לבד: למצוא את הסיבה, לא רק את הסימפטום." },
    { n: 3, en: "Senior", he: "Senior", den: "Fix it safely in production and explain the trade-offs.", dhe: "לתקן בבטחה ב-production ולהסביר את ה-trade-offs." },
    { n: 4, en: "Staff / Principal", he: "Staff / Principal", den: "Design so it can't happen again, for many teams.", dhe: "לתכנן כך שזה לא יקרה שוב, עבור הרבה צוותים." }
  ];
  const TOPICS = [
    ["setup", "🧰", "Setup & access", "Setup וגישה"], ["docker", "🐳", "Docker", "Docker"], ["k8s", "☸", "Kubernetes & pods", "Kubernetes ו-Pod-ים"],
    ["config", "🗝", "Config & secrets", "Config ו-Secrets"], ["net", "🌐", "Networking", "רשתות"], ["helm", "⎈", "Helm", "Helm"],
    ["gitops", "🔁", "GitOps & Argo CD", "GitOps ו-Argo CD"], ["karpenter", "🪂", "Karpenter & capacity", "Karpenter וקיבולת"]
  ];
  let C; // app context: L, t, esc, addXP, toast, copy, confetti, S, save
  const L = (o) => C.L(o), esc = (s) => C.esc(s);
  const he = () => C.S.lang === "he";
  const tx = (en, h) => he() ? h : en;
  const prog = () => { if (!C.S.labs || typeof C.S.labs !== "object") C.S.labs = {}; return C.S.labs; };
  const labs = () => (I.labs || []).slice().sort((a, b) => a.level - b.level || TOPICS.findIndex(x => x[0] === a.topic) - TOPICS.findIndex(x => x[0] === b.topic));
  const lvl = (n) => LEVELS[n - 1] || LEVELS[0];
  const levelBadge = (n) => `<span class="lab-lvl lv${n}" title="${esc(tx(lvl(n).den, lvl(n).dhe))}">${"◆".repeat(n)}${"◇".repeat(4 - n)} ${esc(tx(lvl(n).en, lvl(n).he))}</span>`;
  const stateOf = (id) => { const p = prog()[id]; return p && p.finished ? "done" : p && (p.done || []).length ? "doing" : "new"; };

  // ---------------- #/labs ----------------
  function renderList(app) {
    const all = labs(), done = all.filter(l => stateOf(l.id) === "done").length;
    const doing = all.find(l => stateOf(l.id) === "doing");
    const next = doing || all.find(l => stateOf(l.id) === "new");
    app.innerHTML = `<h1>🧪 ${tx("Labs", "מעבדות")}</h1>
      <p class="muted">${tx("Real tasks in a simulated terminal: kubectl, docker, helm, git, argocd and Linux network tools, against a world that changes when you type. Every lab ends with the follow-up questions an interviewer would ask next, from junior to principal.", "משימות אמיתיות בטרמינל מדומה: kubectl, docker, helm, git, argocd וכלי רשת של Linux, מול עולם שמשתנה כשאתה מקליד. כל מעבדה נגמרת בשאלות ההמשך שמראיין היה שואל, מ-junior עד principal.")}</p>
      <div class="row">${next ? `<a class="btn primary" href="#/labs/${next.id}">${doing ? tx("Continue", "המשך") : tx("Start here", "התחל כאן")}: ${esc(L(next.title))}</a>` : ""}<span class="tag">${done}/${all.length} ${tx("done", "הושלמו")}</span></div>
      <div class="lab-levels">${LEVELS.map(x => `<div>${levelBadge(x.n)}<span class="muted small">${esc(tx(x.den, x.dhe))}</span></div>`).join("")}</div>
      <div class="lab-ladder" role="table">
        <div class="lab-row lab-head" role="row"><div role="columnheader"></div>${LEVELS.map(x => `<div role="columnheader">${esc(tx(x.en, x.he))}</div>`).join("")}</div>
        ${TOPICS.filter(tp => all.some(l => l.topic === tp[0])).map(tp => `<div class="lab-row" role="row"><div class="lab-topic" role="rowheader"><span>${tp[1]}</span>${esc(tx(tp[2], tp[3]))}</div>
          ${LEVELS.map(x => `<div class="lab-cell" role="cell">${all.filter(l => l.topic === tp[0] && l.level === x.n).map(card).join("") || `<span class="muted small">·</span>`}</div>`).join("")}</div>`).join("")}
      </div>`;
  }
  function card(l) {
    const st = stateOf(l.id);
    return `<a class="lab-card st-${st}" href="#/labs/${l.id}"><b>${l.icon || "🧪"} ${esc(L(l.title))}</b><span class="muted small">${st === "done" ? "✓ " + tx("done", "הושלם") : st === "doing" ? "▶ " + tx("in progress", "בתהליך") : "⏱ " + (l.minutes || 15) + " " + tx("min", "דק'")}</span></a>`;
  }

  // ---------------- #/labs/<id> ----------------
  function renderLab(app, id) {
    const lab = (I.labs || []).find(l => l.id === id);
    if (!lab) { renderList(app); return null; }
    const S = E.session(lab, C.S.lang);
    const P = prog(); P[id] = P[id] || { done: [] };
    let editorPath = null, timer = null, lastSig = "", seen = new Set(), hist = [], hi = 0, revealed = {};
    const topic = TOPICS.find(x => x[0] === lab.topic) || TOPICS[0];
    const all = labs(), idx = all.indexOf(lab), nextLab = all[idx + 1];
    app.innerHTML = `<div class="crumbs"><a href="#/labs">${tx("Labs", "מעבדות")}</a> › ${topic[1]} ${esc(tx(topic[2], topic[3]))}</div>
      <h1>${lab.icon || "🧪"} ${esc(L(lab.title))}</h1>
      <div class="row">${levelBadge(lab.level)}<span class="tag">⏱ ${lab.minutes || 15} ${tx("min", "דק'")}</span>${(lab.lessons || []).filter(x => C.byId[x]).map(x => `<a class="tag" href="#/lesson/${x}">📚 ${esc(L(C.byId[x].title))}</a>`).join("")}${(lab.oncall || []).map(x => (I.scenarios || []).find(s => s.id === x)).filter(Boolean).map(s => `<a class="tag" href="#/oncall/${s.id}">📟 ${esc(L(s.title))}</a>`).join("")}</div>
      <div class="card lab-brief"><div class="label">📟 ${tx("The situation", "המצב")}</div><p>${L(lab.brief)}</p></div>
      <div class="lab-main">
        <section class="lab-mission" aria-label="${tx("Mission", "משימה")}"><h2>🎯 ${tx("Mission", "משימה")}</h2><ol class="lab-tasks"></ol>
          <div class="row"><button class="btn small" data-act="hint">💡 ${tx("Hint", "רמז")}</button><button class="btn small" data-act="reset">↺ ${tx("Reset lab", "אפס מעבדה")}</button>
          <label class="small"><input type="checkbox" data-act="teach" checked> ${tx("Teacher's notes", "הערות המורה")}</label></div>
          <div class="lab-hint muted small" aria-live="polite"></div></section>
        <section class="lab-work">
          <div class="lab-tabs" role="tablist"><button role="tab" class="on" data-tab="term">⌨ ${tx("Terminal", "טרמינל")}</button><button role="tab" data-tab="edit">📝 ${tx("Editor", "עורך")}</button></div>
          <div class="lab-pane" data-pane="term"><div class="term lab-term" aria-live="polite"></div>
            <div class="term-input"><span class="lab-prompt"></span><input class="lab-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${tx("Command", "פקודה")}" placeholder="help"></div>
            <div class="row lab-quick">${(lab.commands || []).slice(0, 6).map(c => `<button class="btn small mono" data-c="${esc(c.replace(/\s*[\[<].*$/, "").trim())}">${esc(c.replace(/\s*[\[<].*$/, "").trim())}</button>`).join("")}</div></div>
          <div class="lab-pane" data-pane="edit" hidden><div class="lab-files"></div><textarea class="lab-ed mono" spellcheck="false" aria-label="${tx("File content", "תוכן הקובץ")}"></textarea>
            <div class="row"><button class="btn small primary" data-act="save">💾 Save</button><span class="muted small lab-edmsg"></span></div></div>
        </section>
      </div>
      <section class="lab-viz"><h2>👁 ${tx("Live view", "תצוגה חיה")}</h2><p class="muted small">${tx("Updates every second from the simulated world. Green = running and ready, amber = on its way, red = failing, dashed = being created or removed.", "מתעדכן כל שנייה מהעולם המדומה. ירוק = רץ ומוכן, כתום = בדרך, אדום = נכשל, מקווקו = נוצר או נמחק.")}</p><div class="lab-diagram"></div></section>
      <section class="lab-end"></section>`;
    const $ = (s) => app.querySelector(s), $$ = (s) => Array.from(app.querySelectorAll(s));
    const out = $(".lab-term"), inp = $(".lab-in");
    const print = (text, cls) => { const d = document.createElement("div"); d.className = "tl" + (cls ? " tl-" + cls : ""); d.textContent = text; if (/[\u0590-\u05FF]/.test(text)) { d.dir = "rtl"; d.classList.add("tl-he"); } out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const note = (html) => { const d = document.createElement("div"); d.className = "tl lab-note"; d.dir = he() ? "rtl" : "ltr"; d.innerHTML = "🧑‍🏫 " + html; out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const prompt = () => { const h = E.host(S.W); const cwd = h.cwd.startsWith(h.home) ? "~" + h.cwd.slice(h.home.length) : h.cwd; return `${h.user}@${h.name}:${cwd}${h.user === "root" ? "#" : "$"}`; };
    print(tx(`Lab "${L(lab.title)}". Type help for commands, hint when stuck, tasks for the checklist.`, `מעבדה "${L(lab.title)}". הקלד help לפקודות, hint כשנתקעת, tasks לרשימת המשימות.`), "dim");

    function drawTasks() {
      const cur = S.current();
      $(".lab-tasks").innerHTML = lab.tasks.map(tk => {
        const done = !!S.done[tk.id], on = cur === tk;
        let h = `<li class="${done ? "done" : on ? "on" : ""}"><div>${done ? "✓ " : ""}${L(tk.t)}</div>`;
        if (done && tk.why) h += `<div class="lab-why">${L(tk.why)}</div>`;
        if (tk.ask && on) h += `<div class="lab-ask"><b>${L(tk.ask.q)}</b>${tk.ask.options.map((o, i) => `<button class="opt" data-ans="${i}">${String.fromCharCode(65 + i)}. ${L(o)}</button>`).join("")}<div class="lab-askfb" aria-live="polite"></div></div>`;
        if (tk.ask && done) h += `<div class="lab-why">✅ ${L(tk.ask.explain)}</div>`;
        return h + "</li>";
      }).join("");
      $$("[data-ans]").forEach(b => b.onclick = () => {
        const tk = S.current(); const r = S.answer(tk.id, +b.dataset.ans);
        if (!r.ok) { b.classList.add("wrong"); $(".lab-askfb").innerHTML = "❌ " + (r.why ? L(r.why) : tx("Not this one. Think about what breaks first.", "לא זה. חשוב מה נשבר קודם.")); }
        after();
      });
    }
    function onDone(newly) {
      newly.forEach(tk => { P[id].done = Array.from(new Set((P[id].done || []).concat(tk.id))); C.toast("✓ " + C.strip(L(tk.t)).slice(0, 60)); });
      C.save();
      if (S.finished() && !P[id].finished) { P[id].finished = true; C.save(); C.confetti(); C.addXP(30 + lab.level * 20, `+${30 + lab.level * 20} XP 🧪`); drawEnd(); }
    }
    S.listeners.push(onDone);
    function drawEnd() {
      const fin = S.finished() || P[id].finished;
      $(".lab-end").innerHTML = `${fin ? `<div class="card lab-debrief"><h2>🏁 ${tx("What you just learned", "מה למדת עכשיו")}</h2><p>${L(lab.debrief)}</p>${nextLab ? `<a class="btn primary" href="#/labs/${nextLab.id}">${tx("Next lab", "המעבדה הבאה")}: ${esc(L(nextLab.title))}</a>` : ""}</div>` : ""}
        <h2>🎤 ${tx("Interview follow-ups", "שאלות המשך בראיון")}</h2>
        <p class="muted small">${tx("An interviewer who saw you solve this would ask these next, from junior to principal. Answer out loud first, then open the model answer.", "מראיין שראה אותך פותר את זה היה שואל את אלה אחר כך, מ-junior עד principal. ענה בקול קודם, ואז פתח את התשובה לדוגמה.")}</p>
        <div class="lab-fu">${(lab.followups || []).slice().sort((a, b) => (a.level || 1) - (b.level || 1)).map((q, i) => `<details${revealed[i] ? " open" : ""} data-fu="${i}"><summary>${levelBadge(q.level || lab.level)} ${L(q.q)}</summary><div class="lab-ans">${L(q.a)}</div></details>`).join("")}</div>
        <div class="row"><button class="btn small" data-act="mock">🤖 ${tx("Copy a mock-interview prompt", "העתק prompt לראיון דמה")}</button></div>`;
      $$("[data-fu]").forEach(d => d.ontoggle = () => { revealed[d.dataset.fu] = d.open; });
      const mock = $("[data-act=mock]"); if (mock) mock.onclick = () => C.copy(mockPrompt(lab));
    }
    function after(res) {
      if (res && res.open) openEditor(res.open);
      drawTasks(); drawDiagram(); $(".lab-prompt").textContent = prompt();
    }
    function run(line) {
      print(prompt() + " " + line, "cmd");
      const r = S.run(line);
      if (r.clear) out.innerHTML = "";
      r.lines.forEach(x => print(x.t, x.c === "err" ? "err" : x.c === "ok" ? "ok" : x.c === "note" ? "note" : ""));
      if (r.note) note(r.note);
      after(r);
    }
    inp.onkeydown = (e) => {
      if (e.key === "Enter") { const v = inp.value; if (v.trim()) { hist.push(v); hi = hist.length; } inp.value = ""; run(v); }
      else if (e.key === "ArrowUp") { hi = Math.max(0, hi - 1); inp.value = hist[hi] || ""; e.preventDefault(); }
      else if (e.key === "ArrowDown") { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ""; e.preventDefault(); }
      else if (e.key === "Tab") { e.preventDefault(); complete(); }
      else if (e.key === "l" && e.ctrlKey) { e.preventDefault(); out.innerHTML = ""; }
    };
    // Tab: complete file names and object names the way a shell with kubectl completion would
    function complete() {
      const v = inp.value, m = v.match(/(\S*)$/), part = m[1];
      const words = new Set();
      E.ls(S.W, ".").forEach(x => words.add(x.name + (x.dir ? "/" : "")));
      Object.values(S.W.clusters || {}).forEach(c => c.objs.forEach(o => words.add(o.metadata.name)));
      ((S.W.docker || {}).containers || []).forEach(x => words.add(x.name));
      const hits = [...words].filter(w => w.startsWith(part) && w !== part);
      if (hits.length === 1) inp.value = v.slice(0, v.length - part.length) + hits[0] + (hits[0].endsWith("/") ? "" : " ");
      else if (hits.length > 1) print(hits.slice(0, 30).join("  "), "dim");
    }
    $$("[data-c]").forEach(b => b.onclick = () => { inp.value = b.dataset.c + (/ $|[a-z]$/.test(b.dataset.c) && /<|\[/.test(b.dataset.c) ? " " : ""); inp.focus(); });
    $("[data-act=hint]").onclick = () => { const h = S.hint(); $(".lab-hint").innerHTML = h; print(C.strip(h), "note"); };
    $("[data-act=reset]").onclick = () => { if (timer) clearInterval(timer); P[id] = { done: [] }; C.save(); C.render(); };
    $("[data-act=teach]").onchange = (e) => { S.teach = e.target.checked; };
    $$("[data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));
    function tab(name) { $$("[data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === name)); $$("[data-pane]").forEach(p => p.hidden = p.dataset.pane !== name); if (name === "edit") drawFiles(); else inp.focus(); }
    function drawFiles() {
      const fs = S.files(); const h = E.host(S.W);
      $(".lab-files").innerHTML = fs.length ? fs.map(p => `<button class="btn small mono${p === editorPath ? " on" : ""}" data-f="${esc(p)}">${esc(p.startsWith(h.cwd + "/") ? p.slice(h.cwd.length + 1) : p)}</button>`).join("") : `<span class="muted small">${tx("No files here yet. Create one with nano <name> or echo ... > <name>.", "אין כאן קבצים עדיין. צור קובץ עם nano <name> או echo ... > <name>.")}</span>`;
      $$("[data-f]").forEach(b => b.onclick = () => openEditor(b.dataset.f));
    }
    function openEditor(path) { editorPath = path; tab("edit"); $(".lab-ed").value = S.read(path) || ""; $(".lab-edmsg").textContent = path; drawFiles(); $(".lab-ed").focus(); }
    function saveEditor() {
      if (!editorPath) { $(".lab-edmsg").textContent = tx("Pick a file first.", "בחר קובץ קודם."); return; }
      const m = S.write(editorPath, $(".lab-ed").value);
      $(".lab-edmsg").textContent = m ? m.out : tx("Saved ", "נשמר ") + editorPath;
      print(`(${tx("saved", "נשמר")} ${editorPath})` + (m ? "\n" + m.out : ""), m && m.err ? "err" : "dim");
      after();
    }
    $("[data-act=save]").onclick = saveEditor;
    $(".lab-ed").onkeydown = (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "s") { e.preventDefault(); saveEditor(); } if (e.key === "Tab") { e.preventDefault(); const t = e.target, s = t.selectionStart; t.value = t.value.slice(0, s) + "  " + t.value.slice(t.selectionEnd); t.selectionStart = t.selectionEnd = s + 2; } };

    // ---------------- the live diagram ----------------
    function drawDiagram() {
      const views = lab.view || ["k8s"]; const html = views.map(v => (DIAG[v] || (() => ""))(S.W, seen)).join("");
      if (html === lastSig) return; lastSig = html;
      $(".lab-diagram").innerHTML = html;
      // remember what exists so only new things animate in
      $$(".lab-diagram [data-uid]").forEach(el => seen.add(el.dataset.uid));
    }
    drawTasks(); drawEnd(); after();
    // the world keeps moving: one simulated second per real second while the tab is visible
    timer = setInterval(() => { if (document.hidden) return; S.tick(1); drawDiagram(); if (S.current() !== curTask) { curTask = S.current(); drawTasks(); } }, 1000);
    let curTask = S.current();
    S.listeners.push(() => { drawTasks(); });
    setTimeout(() => inp.focus(), 50);
    return () => clearInterval(timer);
  }

  // ---------------- diagram renderers ----------------
  const chip = (uid, label, cls, title, seen) => `<span class="lab-chip ${cls}${seen && !seen.has(uid) ? " lab-new" : ""}" data-uid="${esc(uid)}" title="${esc(title)}">${esc(label)}</span>`;
  const podCls = (p) => { const s = E.podStatus(p); if (p.metadata.deletionTimestamp) return "gone"; if (E.podReady(p)) return "ok"; if (/BackOff|Err|Error|OOM|Config/.test(s)) return "bad"; return "wait"; };
  const shortPod = (n) => { const p = n.split("-"); return p.length >= 3 && /^[a-z0-9]{5}$/.test(p[p.length - 1]) ? p.slice(0, -2).join("-") + "-…" + p[p.length - 1] : n; };
  const bar = (used, total, label) => { const pc = total ? Math.min(100, Math.round(100 * used / total)) : 0; return `<div class="lab-meter" title="${esc(label)}: ${pc}%"><em>${esc(label)} ${pc}%</em><div class="lab-bar"><span style="width:${pc}%" class="${pc > 90 ? "hot" : ""}"></span></div></div>`; };
  const DIAG = {
    k8s(W, seen) {
      const c = E.cluster(W) || Object.values(W.clusters || {})[0]; if (!c) return "";
      const userNs = (p) => p.metadata.namespace !== "kube-system";
      const pods = E.list(c, "Pod").filter(userNs);
      const label = (p) => (p.metadata.namespace !== "default" ? p.metadata.namespace + "/" : "") + shortPod(p.metadata.name);
      const tip = (p) => `${p.metadata.namespace}/${p.metadata.name}\n${E.podStatus(p)} ${E.podReadyStr(p)}${E.restarts(p) ? " restarts=" + E.restarts(p) : ""}`;
      const pending = pods.filter(p => !p.spec.nodeName);
      const ncs = E.list(c, "NodeClaim").filter(n => n._sim && n._sim.phase !== "ready");
      const ctxName = (E.ctx(W) || {}).name;
      let h = `<div class="lab-k8s"><div class="lab-cap">☸ ${tx("cluster", "cluster")} <b>${esc(c.name)}</b>${ctxName ? ` · context <code>${esc(ctxName)}</code>` : ""}${c.reachable === false ? ` · <span class="bad">${tx("unreachable", "לא זמין")}</span>` : ""}</div>`;
      h += `<div class="lab-pending"><span class="lab-lbl">⏳ ${tx("Pending (no node yet)", "Pending (עוד אין node)")}</span>${pending.length ? pending.map(p => chip(p.metadata.uid, label(p), "wait", tip(p) + (p._sim.unschedulable ? "\n" + p._sim.unschedulable : ""), seen)).join("") : `<span class="muted small">${tx("none", "אין")}</span>`}</div>`;
      h += `<div class="lab-nodes">`;
      E.list(c, "Node").forEach(n => {
        const u = E.nodeUsed(c, n), a = n.status.allocatable, lb = n.metadata.labels || {};
        const np = pods.filter(p => p.spec.nodeName === n.metadata.name);
        const dis = (n._sim || {}).disrupting;
        h += `<div class="lab-node${E.nodeReady(n) ? "" : " notready"}${n.spec.unschedulable ? " cordoned" : ""}${dis ? " leaving" : ""}${seen && !seen.has(n.metadata.uid) ? " lab-new" : ""}" data-uid="${esc(n.metadata.uid)}">
          <div class="lab-nh"><b>🖥 ${esc(n.metadata.name.replace(/\.eu-west-1\.compute\.internal$/, ""))}</b><span class="muted small">${esc(lb["node.kubernetes.io/instance-type"] || "")}${lb["karpenter.sh/capacity-type"] ? " · " + esc(lb["karpenter.sh/capacity-type"]) : ""}${lb["karpenter.sh/nodepool"] ? " · pool " + esc(lb["karpenter.sh/nodepool"]) : ""}</span></div>
          <div class="muted small">${E.nodeReady(n) ? "Ready" : "NotReady"}${n.spec.unschedulable ? " · SchedulingDisabled" : ""}${(n.spec.taints || []).filter(t => !/karpenter|not-ready/.test(t.key)).map(t => ` · taint ${esc(t.key)}${t.value != null ? "=" + esc(t.value) : ""}:${t.effect}`).join("")}${dis ? " · " + tx("disrupting", "מפונה") + ": " + esc(dis) : ""}</div>
          ${bar(u.cpu, E.cpu(a.cpu), tx("CPU requested", "CPU מבוקש"))}${bar(u.mem, E.mem(a.memory), tx("memory requested", "זיכרון מבוקש"))}
          <div class="lab-pods">${np.map(p => chip(p.metadata.uid, label(p), podCls(p), tip(p), seen)).join("") || `<span class="muted small">${tx("no pods", "אין Pod-ים")}</span>`}</div></div>`;
      });
      ncs.forEach(nc => { h += `<div class="lab-node launching${seen && !seen.has(nc.metadata.uid) ? " lab-new" : ""}" data-uid="${esc(nc.metadata.uid)}"><div class="lab-nh"><b>🪂 ${esc(nc.metadata.name)}</b><span class="muted small">${esc(nc._sim.type)} · ${esc(nc._sim.cap)}</span></div><div class="muted small">${tx("Karpenter is launching this node", "Karpenter מרים את ה-node הזה")}: ${esc(nc._sim.phase)}</div></div>`; });
      h += `</div>`;
      const deps = E.list(c, "Deployment").filter(userNs), svcs = E.list(c, "Service").filter(s => userNs(s) && !(s.metadata.name === "kubernetes"));
      if (deps.length || svcs.length) {
        h += `<div class="lab-objs">`;
        deps.forEach(d => { const s = d.status || {}; const rev = Math.max(0, ...E.owned(c, "ReplicaSet", d).map(r => +(r.metadata.annotations || {})["deployment.kubernetes.io/revision"] || 0)); h += `<span class="lab-obj ${s.readyReplicas === d.spec.replicas && s.updatedReplicas === d.spec.replicas ? "ok" : "wait"}">📦 deploy/${esc(d.metadata.name)} <b>${s.readyReplicas || 0}/${d.spec.replicas}</b>${rev ? " · rev " + rev : ""} · <code>${esc(d.spec.template.spec.containers[0].image)}</code></span>`; });
        svcs.forEach(s => { const eps = E.endpoints(W, c, s); h += `<span class="lab-obj ${eps.length ? "ok" : "bad"}">🔀 svc/${esc(s.metadata.name)} ${esc(s.spec.type)} → <b>${eps.length}</b> ${tx("endpoints", "endpoints")}</span>`; });
        E.list(c, "NodePool").forEach(np => { h += `<span class="lab-obj">🪂 nodepool/${esc(np.metadata.name)}${np.spec.limits && np.spec.limits.cpu ? " · limit cpu " + esc(np.spec.limits.cpu) : ""}</span>`; });
        h += `</div>`;
      }
      return h + `</div>`;
    },
    docker(W, seen) {
      const D = W.docker; if (!D) return "";
      const nets = {}; (D.containers || []).forEach(ct => (ct.networks && ct.networks.length ? ct.networks : ["none"]).forEach(n => (nets[n] = nets[n] || []).push(ct)));
      let h = `<div class="lab-docker"><div class="lab-cap">🐳 Docker ${tx("on", "על")} <b>${esc(W.at)}</b></div><div class="lab-nodes">`;
      Object.entries(nets).forEach(([n, cts]) => {
        h += `<div class="lab-node"><div class="lab-nh"><b>🔌 ${tx("network", "network")} ${esc(n)}</b><span class="muted small">${n === "bridge" ? tx("default bridge: no DNS by name", "bridge ברירת מחדל: אין DNS לפי שם") : n === "none" ? "" : tx("user network: containers find each other by name", "network של המשתמש: containers מוצאים זה את זה לפי שם")}</span></div><div class="lab-pods">${cts.map(ct => chip("ct-" + ct.id, ct.name + (ct.ports && ct.ports.length ? "  :" + ct.ports.map(p => p.host + "→" + p.container).join(",") : ""), ct.status === "running" ? "ok" : ct.status === "created" ? "wait" : "bad", `${ct.name}\n${ct.image}\n${ct.status}${ct.exitCode != null && ct.status !== "running" ? " (exit " + ct.exitCode + ")" : ""}`, seen)).join("")}</div></div>`;
      });
      h += `</div>`;
      if ((D.images || []).length) h += `<div class="lab-objs">${D.images.slice(-8).map(im => `<span class="lab-obj">🧱 ${esc(im.repo)}:${esc(im.tag)} · ${im.size >= 1000 ? (im.size / 1000).toFixed(1) + "GB" : Math.round(im.size) + "MB"}</span>`).join("")}</div>`;
      return h + `</div>`;
    },
    net(W, seen) {
      const hosts = Object.values(W.hosts).filter(h => h.net);
      if (!hosts.length) return "";
      let h = `<div class="lab-net"><div class="lab-cap">🌐 ${tx("hosts", "מכונות")} · ${tx("you are on", "אתה על")} <b>${esc(W.at)}</b></div><div class="lab-nodes">`;
      hosts.forEach(ho => {
        const n = ho.net, ip = ((n.ifaces || []).find(i => i.name !== "lo") || {}).ip || ho.ip || "";
        const ns = ((E.read(W, "/etc/resolv.conf", ho) || "").match(/nameserver\s+(\S+)/) || [])[1];
        h += `<div class="lab-node${ho.name === W.at ? " here" : ""}"><div class="lab-nh"><b>🖥 ${esc(ho.name)}</b><span class="muted small">${esc(ip)}</span></div>
          <div class="muted small">${(n.routes || []).some(r => r.dst === "default") ? "default via " + esc((n.routes.find(r => r.dst === "default") || {}).via || "") : `<span class="bad">${tx("no default route", "אין default route")}</span>`}${ns ? ` · DNS ${esc(ns)}${W.dnsServers && W.dnsServers[ns] && !W.dnsServers[ns].up ? " ✕" : ""}` : ""}</div>
          <div class="lab-pods">${(n.listen || []).map(l => chip(ho.name + ":" + l.port, `${l.proc || "?"} ${l.bind}:${l.port}`, l.up === false ? "bad" : l.bind === "127.0.0.1" ? "wait" : "ok", l.bind === "127.0.0.1" ? tx("listens on localhost only", "מאזין רק ל-localhost") : tx("listening", "מאזין"), seen)).join("")}${(n.fw || []).filter(r => r.action !== "ACCEPT").map(r => `<span class="lab-chip bad" title="iptables">🧱 ${esc(r.chain)} ${esc(r.proto || "")} ${r.dport ? "dport " + esc(r.dport) : ""} ${esc(r.action)}</span>`).join("")}</div></div>`;
      });
      return h + `</div></div>`;
    },
    git(W) {
      const repos = Object.entries((W.git || {}).repos || {}); if (!repos.length) return "";
      return `<div class="lab-git">${repos.map(([p, r]) => { const local = r.commits || [], remote = (r.remote || {}).commits || [], ahead = local.filter(x => !remote.some(y => y.sha === x.sha)).length, dirty = Object.keys(r.staged || {}).length; return `<div class="lab-node"><div class="lab-nh"><b>🌿 ${esc(p.split("/").pop())}</b><span class="muted small">${esc(r.branch || "main")}${ahead ? ` · <span class="wait">${ahead} ${tx("commit(s) not pushed", "commit-ים שלא נדחפו")}</span>` : ` · ${tx("in sync with origin", "מסונכרן עם origin")}`}${dirty ? ` · ${dirty} ${tx("staged", "ב-stage")}` : ""}</span></div><div class="lab-commits">${local.slice(-5).reverse().map(c => `<div><code>${esc(String(c.sha).slice(0, 7))}</code> ${esc(c.msg)}${r.remote && r.remote.head === c.sha ? ` <span class="lab-chip ok">origin/main</span>` : ""}</div>`).join("")}</div></div>`; }).join("")}</div>`;
    },
    argo(W) {
      const c = Object.values(W.clusters || {})[0]; if (!c) return "";
      const apps = E.list(c, "Application"); if (!apps.length) return `<div class="lab-objs"><span class="lab-obj">🐙 Argo CD: ${tx("no applications yet", "עוד אין applications")}</span></div>`;
      return `<div class="lab-objs">${apps.map(a => { const s = a._sim || {}; return `<span class="lab-obj ${s.sync === "Synced" && s.health === "Healthy" ? "ok" : s.health === "Degraded" || s.health === "Missing" ? "bad" : "wait"}">🐙 app/${esc(a.metadata.name)} · <b>${esc(s.sync || "Unknown")}</b> · ${esc(s.health || "Unknown")}${s.revision ? " · <code>" + esc(String(s.revision).slice(0, 7)) + "</code>" : ""}${E.get(a, "spec.syncPolicy.automated") ? " · auto" + (E.get(a, "spec.syncPolicy.automated.selfHeal") ? "+selfHeal" : "") + (E.get(a, "spec.syncPolicy.automated.prune") ? "+prune" : "") : " · manual"}</span>`; }).join("")}</div>`;
    }
  };
  function mockPrompt(lab) {
    return `I just finished the Infra Academy lab "${L(lab.title)}" (id: ${lab.id}, level ${lab.level}/4: ${lvl(lab.level).en}).
Act as a technical interviewer. Ask me these follow-up questions one at a time, wait for my answer, grade it (what was right, what was missing, what a principal engineer would add), then ask a deeper follow-up of your own before moving on:
${(lab.followups || []).map((q, i) => `${i + 1}. ${C.strip(q.q.en)}`).join("\n")}
Answer in ${C.S.lang === "he" ? "Hebrew (keep technical terms in English)" : "English"}.`;
  }

  I.labsView = {
    init(ctx) { C = ctx; },
    render(app, args) { const id = args[0]; if (id) return renderLab(app, id); renderList(app); return null; },
    // lesson pages link to the labs that practise them
    forLesson: (lessonId) => (I.labs || []).filter(l => (l.lessons || []).includes(lessonId)),
    levelBadge: (n) => levelBadge(n)
  };
})();
