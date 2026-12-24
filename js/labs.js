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
    ["gitops", "🔁", "GitOps & Argo", "GitOps ו-Argo"], ["karpenter", "🪂", "Karpenter & capacity", "Karpenter וקיבולת"], ["cilium", "🐝", "Cilium & eBPF", "Cilium ו-eBPF"],
    ["cluster", "🧠", "Control plane & etcd", "Control plane ו-etcd"], ["terraform", "🏗", "Terraform", "Terraform"], ["bicep", "💪", "Bicep & ARM", "Bicep ו-ARM"],
    ["python", "🐍", "Python", "Python"], ["go", "🐹", "Go", "Go"], ["sre", "🚨", "Senior SRE gauntlet", "מסלול SRE בכיר"]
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
      ${I.dojoView ? `<p>🥋 ${tx("Want to write the code and the YAML yourself, checked by the real tools?", "רוצה לכתוב את הקוד ואת ה-YAML בעצמך, מול הכלים האמיתיים?")} <a href="#/dojo">Dojo</a></p>` : ""}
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
          <div class="lab-hint muted small" aria-live="polite"></div>
          ${(lab.tips || []).length ? `<details class="lab-tips" open><summary>💡 ${tx("Pro tips for this lab", "טיפים מקצועיים למעבדה")}</summary><ul>${lab.tips.map(x => `<li>${L(x)}</li>`).join("")}</ul></details>` : ""}
          <details class="lab-keys"><summary>⌨ ${tx("Shortcuts and shell tricks", "קיצורים וטריקים של ה-shell")}</summary>${keysHelp()}</details></section>
        <section class="lab-work">
          <div class="lab-tabs" role="tablist"><button role="tab" class="on" data-tab="term">⌨ ${tx("Terminal", "טרמינל")}</button><button role="tab" data-tab="edit">📝 ${tx("Editor", "עורך")}</button><button class="lab-splitbtn" data-act="split" aria-pressed="false" title="${tx("Terminal and editor side by side", "טרמינל ועורך זה לצד זה")}">⇆ ${tx("Side by side", "זה לצד זה")}</button></div>
          <div class="lab-pane" data-pane="term"><div class="term lab-term" aria-live="polite"></div>
            <div class="term-input"><span class="lab-prompt"></span><input class="lab-in" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="${tx("Command", "פקודה")}" placeholder="help"></div>
            <div class="row lab-quick">${(lab.commands || []).slice(0, 6).map(c => `<button class="btn small mono" data-c="${esc(c.replace(/\s*[\[<].*$/, "").trim())}">${esc(c.replace(/\s*[\[<].*$/, "").trim())}</button>`).join("")}</div></div>
          <div class="lab-pane" data-pane="edit" hidden><div class="lab-files"></div><div class="lab-edwrap"><div class="lab-gutter mono" aria-hidden="true">1</div><textarea class="lab-ed mono" spellcheck="false" wrap="off" aria-label="${tx("File content", "תוכן הקובץ")}"></textarea></div>
            <div class="lab-edbar mono small"><span class="lab-pos">Ln 1, Col 1</span><span class="lab-ftype"></span><span class="muted">Ctrl+S save · Ctrl+/ comment · Esc ${tx("terminal", "טרמינל")}</span></div>
            <div class="row"><button class="btn small primary" data-act="save">💾 Save</button><span class="muted small lab-edmsg"></span></div></div>
        </section>
      </div>
      <section class="lab-viz"><h2>👁 ${tx("Live view", "תצוגה חיה")}</h2><p class="muted small">${tx("Updates every second from the simulated world. Green = running and ready, amber = on its way, red = failing, dashed = being created or removed.", "מתעדכן כל שנייה מהעולם המדומה. ירוק = רץ ומוכן, כתום = בדרך, אדום = נכשל, מקווקו = נוצר או נמחק.")}</p><div class="lab-diagram"></div></section>
      <section class="lab-end"></section>`;
    const $ = (s) => app.querySelector(s), $$ = (s) => Array.from(app.querySelectorAll(s));
    const out = $(".lab-term"), inp = $(".lab-in");
    const print = (text, cls) => { const d = document.createElement("div"); d.className = "tl" + (cls ? " tl-" + cls : ""); d.textContent = text; if (/[\u0590-\u05FF]/.test(text)) { d.dir = "rtl"; d.classList.add("tl-he"); } out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const note = (html) => { const d = document.createElement("div"); d.className = "tl lab-note"; d.dir = he() ? "rtl" : "ltr"; d.innerHTML = "🧑‍🏫 " + html; out.appendChild(d); out.scrollTop = out.scrollHeight; };
    const prompt = () => { const h = E.host(S.W); const cwd = h.cwd.startsWith(h.home) ? "~" + h.cwd.slice(h.home.length) : h.cwd; return `${h.promptPrefix || ""}${h.user}@${h.name}:${cwd}${h.user === "root" ? "#" : "$"}`; };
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
    // ---- terminal keys: bash/readline shortcuts ----
    let rs = null, tabAt = 0; // rs = reverse-i-search state
    const setCaret = (n) => { inp.setSelectionRange(n, n); };
    const rsFind = (from) => { for (let i = Math.min(from, hist.length - 1); i >= 0; i--) if (rs.q && hist[i].includes(rs.q)) return i; return -1; };
    const rsDraw = () => { $(".lab-prompt").textContent = `(reverse-i-search)'${rs.q}':`; inp.value = rs.i >= 0 ? hist[rs.i] : ""; };
    const rsEnd = (keep) => { const v = keep && rs.i >= 0 ? hist[rs.i] : keep ? inp.value : ""; rs = null; $(".lab-prompt").textContent = prompt(); inp.value = v; setCaret(v.length); };
    const submit = () => { const v = inp.value; if (v.trim()) { hist.push(v); hi = hist.length; } inp.value = ""; run(v); };
    inp.onkeydown = (e) => {
      const k = e.key, ctrl = e.ctrlKey || e.metaKey;
      if (rs) {
        if (ctrl && k === "r") { e.preventDefault(); const i = rsFind(rs.i - 1); if (i >= 0) rs.i = i; rsDraw(); return; }
        if (k === "Enter") { e.preventDefault(); rsEnd(true); submit(); return; }
        if (k === "Escape" || k.startsWith("Arrow") || k === "Tab") { e.preventDefault(); rsEnd(true); return; }
        if (ctrl && (k === "c" || k === "g")) { e.preventDefault(); rsEnd(false); return; }
        if (k === "Backspace") { e.preventDefault(); rs.q = rs.q.slice(0, -1); rs.i = rsFind(hist.length - 1); rsDraw(); return; }
        if (k.length === 1 && !ctrl && !e.altKey) { e.preventDefault(); rs.q += k; rs.i = rsFind(hist.length - 1); rsDraw(); return; }
        return;
      }
      if (k === "Enter") submit();
      else if (k === "ArrowUp") { hi = Math.max(0, hi - 1); inp.value = hist[hi] || ""; e.preventDefault(); }
      else if (k === "ArrowDown") { hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ""; e.preventDefault(); }
      else if (k === "Tab") { e.preventDefault(); const now = Date.now(); complete(now - tabAt < 700); tabAt = now; }
      else if (ctrl && k === "l") { e.preventDefault(); out.innerHTML = ""; }
      else if (ctrl && k === "r") { e.preventDefault(); rs = { q: "", i: -1 }; rsDraw(); }
      else if (ctrl && k === "a") { e.preventDefault(); setCaret(0); }
      else if (ctrl && k === "e") { e.preventDefault(); setCaret(inp.value.length); }
      else if (ctrl && k === "u") { e.preventDefault(); const c = inp.selectionStart; inp.value = inp.value.slice(c); setCaret(0); }
      else if (ctrl && k === "k") { e.preventDefault(); const c = inp.selectionStart; inp.value = inp.value.slice(0, c); setCaret(c); }
      else if (ctrl && k === "c" && inp.selectionStart === inp.selectionEnd) { e.preventDefault(); print(prompt() + " " + inp.value + "^C", "dim"); inp.value = ""; hi = hist.length; }
      else if (e.altKey && (k === "." || e.code === "Period")) {
        e.preventDefault(); const last = hist[hist.length - 1]; if (!last) return;
        let w = ""; try { const ws = E.tokenize(last).filter(x => typeof x === "string"); w = ws[ws.length - 1] || ""; } catch (er) { w = last.split(/\s+/).pop(); }
        const c = inp.selectionStart; inp.value = inp.value.slice(0, c) + w + inp.value.slice(c); setCaret(c + w.length);
      }
      else if (ctrl && (k === "`" || e.code === "Backquote")) { e.preventDefault(); if (editorPath) openEditor(editorPath); else tab("edit"); }
    };
    // ---- Tab completion: commands, aliases, kubectl verbs/types/names, namespaces, flags, subcommands, files ----
    const KVERBS = "get describe logs exec apply create delete edit run expose scale set rollout patch label annotate top cordon uncordon drain taint port-forward explain wait events diff autoscale auth config api-resources cluster-info debug version".split(" ");
    const KTYPES = "pods deployments services nodes namespaces configmaps secrets replicasets statefulsets daemonsets jobs cronjobs ingresses networkpolicies persistentvolumeclaims persistentvolumes events serviceaccounts roles rolebindings clusterroles clusterrolebindings hpa pdb endpoints resourcequotas limitranges storageclasses nodepools nodeclaims rollouts applications po deploy svc no ns cm rs sts ds ing netpol pvc pv sa ep".split(" ");
    const KFLAGS = "--namespace= --all-namespaces --output= --selector= --show-labels --watch --dry-run=client --filename= --sort-by= --previous --container= --context= --as= --image= --replicas= --port= --force --grace-period=0 --field-selector= --recursive --to-revision= --overwrite --ignore-daemonsets --delete-emptydir-data --tail= --since= --timestamps".split(" ");
    const SUBS = {
      helm: "install upgrade uninstall list status history rollback template lint get show repo dependency package pull create diff test search",
      terraform: "init plan apply destroy fmt validate output show state import workspace console force-unlock providers version", tf: "init plan apply destroy fmt validate output show state import workspace console force-unlock",
      argocd: "app login context cluster repo proj account appset version", git: "status add commit push pull log diff checkout switch branch revert reset restore show clone fetch merge rebase stash",
      docker: "ps images run build exec logs inspect stop start rm rmi pull push network volume compose tag login", etcdctl: "member endpoint get put del snapshot version", etcdutl: "snapshot",
      go: "build run test vet mod fmt tool env version get", az: "group deployment bicep resource account storage keyvault lock vm network aks login config", kubeadm: "certs upgrade token init join version",
      crictl: "ps pods logs inspect images stop", systemctl: "status start stop restart enable disable daemon-reload", uv: "venv add sync run lock pip tool python", pip: "install list freeze show uninstall"
    };
    const SUBS2 = { "argocd app": "list get sync diff history rollback set create delete wait manifests", "helm repo": "add update list", "helm get": "values manifest all hooks notes", "helm dependency": "update build list", "terraform state": "list show mv rm pull", "tf state": "list show mv rm pull", "terraform workspace": "new select list show delete", "tf workspace": "new select list show delete", "kubectl rollout": "status history undo restart pause resume", "kubectl config": "get-contexts use-context set-context current-context view", "kubectl auth": "can-i whoami", "kubectl set": "image env resources", "az deployment": "group sub", "az deployment group": "create validate what-if list show delete", "etcdctl snapshot": "save status", "etcdctl endpoint": "health status", "etcdctl member": "list", "kubeadm certs": "check-expiration renew", "go mod": "init tidy download" };
    function lcp(arr) { let p = arr[0] || ""; arr.forEach(w => { while (!w.startsWith(p)) p = p.slice(0, -1); }); return p; }
    function candidates(before, part) {
      const W = S.W, out = new Set(), add = (xs) => xs.forEach(x => { if (x) out.add(x); });
      let words = []; try { words = E.tokenize(E.expandAliases(before, W.aliases)).filter(x => typeof x === "string"); } catch (er) { words = before.trim().split(/\s+/).filter(Boolean); }
      const prev = words[words.length - 1] || "", cmd = words[0] || "";
      const objs = [].concat(...Object.values(W.clusters || {}).map(c => c.objs || []));
      const nsList = objs.filter(o => o.kind === "Namespace").map(o => o.metadata.name);
      const dir = part.includes("/") ? part.replace(/[^/]*$/, "") : "";
      const files = () => { try { return E.ls(W, dir || ".").map(x => dir + x.name + (x.dir ? "/" : "")); } catch (er) { return []; } };
      if (!words.length) { add(Object.keys(E.cmds)); add(Object.keys(W.aliases || {})); add(["tips", "hint", "tasks"]); return [...out]; }
      if (/^(-n|--namespace)$/.test(prev)) return nsList;
      if (prev === "--context" || (cmd === "kubectx" && words.length === 1)) return ((W.kube || {}).contexts || []).map(x => x.name);
      if (cmd === "kubens" && words.length === 1) return nsList;
      if (/^(-f|--filename|--file|-p|--parameters|-var-file|--template-file)$/.test(prev)) return files();
      const isK = cmd === "kubectl" || cmd === "k";
      if (part.startsWith("-")) { if (isK) add(KFLAGS); add(["--help"]); return [...out]; }
      const rest = words.slice(1), pos = rest.filter((w, i) => !w.startsWith("-") && !/^(-n|--namespace|-o|--output|-l|--selector|-c|--container|--context|-f|--filename)$/.test(rest[i - 1] || ""));
      if (isK) {
        if (!pos.length) return KVERBS;
        const k2 = "kubectl " + pos[0];
        if (SUBS2[k2] && pos.length === 1) return SUBS2[k2].split(" ");
        const ni = words.findIndex(w => w === "-n" || w === "--namespace"), nsFlag = ni >= 0 ? words[ni + 1] : null;
        const typed = part.includes("/") ? part.split("/")[0] : pos.length >= 2 ? pos[pos.length - 1] : null;
        const d = typed && E.kindOf ? E.kindOf(typed) : null;
        if (d) {
          const names = objs.filter(o => o.kind === d.kind && (!d.nsd || !nsFlag || o.metadata.namespace === nsFlag)).map(o => o.metadata.name);
          return part.includes("/") ? names.map(n => typed + "/" + n) : names;
        }
        if (pos.length === 1) {
          if (/^(logs|exec|port-forward|attach)$/.test(pos[0])) return objs.filter(o => o.kind === "Pod" && (!nsFlag || o.metadata.namespace === nsFlag)).map(o => o.metadata.name).concat(["deploy/", "svc/"]);
          if (/^(cordon|uncordon|drain)$/.test(pos[0])) return objs.filter(o => o.kind === "Node").map(o => o.metadata.name);
          if (/^(get|describe|delete|edit|label|annotate|patch|scale|explain|wait|top|expose|create|taint)$/.test(pos[0])) return KTYPES;
        }
        return files();
      }
      const k3 = cmd + " " + (pos[0] || "") + " " + (pos[1] || ""), k2 = cmd + " " + (pos[0] || "");
      if (pos.length === 2 && SUBS2[k3]) return SUBS2[k3].split(" ");
      if (pos.length === 1 && SUBS2[k2]) return SUBS2[k2].split(" ");
      if (!pos.length && SUBS[cmd]) return SUBS[cmd].split(" ");
      add(files()); objs.forEach(o => add([o.metadata.name])); ((W.docker || {}).containers || []).forEach(x => add([x.name]));
      return [...out];
    }
    function complete(twice) {
      const c = inp.selectionStart, v = inp.value.slice(0, c), tail = inp.value.slice(c);
      const seg = v.split(/\|\||&&|[|;]/).pop(), part = (seg.match(/(\S*)$/) || ["", ""])[1], before = seg.slice(0, seg.length - part.length);
      const hits = [...new Set(candidates(before, part))].filter(w => w.startsWith(part)).sort();
      if (!hits.length) return;
      const p = lcp(hits), head = v.slice(0, v.length - part.length);
      if (hits.length === 1) { const ins = hits[0] + (/[/=]$/.test(hits[0]) ? "" : " "); inp.value = head + ins + tail; setCaret(head.length + ins.length); }
      else if (p.length > part.length) { inp.value = head + p + tail; setCaret(head.length + p.length); }
      else if (twice) print(hits.slice(0, 60).join("  ") + (hits.length > 60 ? `  … (+${hits.length - 60})` : ""), "dim");
    }
    $$("[data-c]").forEach(b => b.onclick = () => { inp.value = b.dataset.c + (/ $|[a-z]$/.test(b.dataset.c) && /<|\[/.test(b.dataset.c) ? " " : ""); inp.focus(); });
    $("[data-act=hint]").onclick = () => { const h = S.hint(); $(".lab-hint").innerHTML = h; print(C.strip(h), "note"); };
    $("[data-act=reset]").onclick = () => { if (timer) clearInterval(timer); P[id] = { done: [] }; C.save(); C.render(); };
    $("[data-act=teach]").onchange = (e) => { S.teach = e.target.checked; };
    $$("[data-tab]").forEach(b => b.onclick = () => tab(b.dataset.tab));
    function tab(name) { $$("[data-tab]").forEach(b => b.classList.toggle("on", b.dataset.tab === name)); $$("[data-pane]").forEach(p => p.hidden = !split && p.dataset.pane !== name); if (name === "edit" || split) drawFiles(); if (name !== "edit") inp.focus(); }
    let split = !!C.S.labSplit;
    const applySplit = () => { $(".lab-main").classList.toggle("split", split); const b = $("[data-act=split]"); b.setAttribute("aria-pressed", String(split)); b.classList.toggle("on", split); if (split) { $$("[data-pane]").forEach(p => { p.hidden = false; }); drawFiles(); } else tab($("[data-tab].on") ? $("[data-tab].on").dataset.tab : "term"); };
    $("[data-act=split]").onclick = () => { split = !split; C.S.labSplit = split; C.save(); applySplit(); };
    function drawFiles() {
      const fs = S.files(); const h = E.host(S.W);
      $(".lab-files").innerHTML = fs.length ? fs.map(p => `<button class="btn small mono${p === editorPath ? " on" : ""}" data-f="${esc(p)}">${esc(p.startsWith(h.cwd + "/") ? p.slice(h.cwd.length + 1) : p)}</button>`).join("") : `<span class="muted small">${tx("No files here yet. Create one with nano <name> or echo ... > <name>.", "אין כאן קבצים עדיין. צור קובץ עם nano <name> או echo ... > <name>.")}</span>`;
      $$("[data-f]").forEach(b => b.onclick = () => openEditor(b.dataset.f));
    }
    function openEditor(path) { editorPath = path; tab("edit"); const ed = $(".lab-ed"); ed.value = S.read(path) || ""; ed.setSelectionRange(0, 0); ed.scrollTop = 0; $(".lab-edmsg").textContent = path; $(".lab-ftype").textContent = ftype(path).name; drawFiles(); gutter(); pos(); ed.focus(); }
    // the file type decides the comment prefix and the indent unit
    function ftype(p) {
      const f = String(p || "").toLowerCase();
      if (/\.ya?ml$|kubectl-edit/.test(f)) return { name: "YAML", c: "#", ind: "  " };
      if (/\.py$/.test(f)) return { name: "Python", c: "#", ind: "    " };
      if (/\.go$/.test(f)) return { name: "Go", c: "//", ind: "\t" };
      if (/\.(tf|tfvars|hcl)$/.test(f)) return { name: "HCL", c: "#", ind: "  " };
      if (/\.bicep(param)?$/.test(f)) return { name: "Bicep", c: "//", ind: "  " };
      if (/\.json$/.test(f)) return { name: "JSON", c: "", ind: "  " };
      if (/\.(js|ts)$/.test(f)) return { name: "JS", c: "//", ind: "  " };
      if (/dockerfile/.test(f)) return { name: "Dockerfile", c: "#", ind: "  " };
      if (/\.(sh|conf|cfg|toml|ini|env|service)$|bashrc$|profile$/.test(f)) return { name: "Shell/config", c: "#", ind: "  " };
      return { name: "Text", c: "#", ind: "  " };
    }
    function gutter() { const ed = $(".lab-ed"), n = ed.value.split("\n").length, g = $(".lab-gutter"); let t = ""; for (let i = 1; i <= n; i++) t += i + "\n"; g.textContent = t; g.scrollTop = ed.scrollTop; }
    function pos() { const ed = $(".lab-ed"), b = ed.value.slice(0, ed.selectionStart).split("\n"); $(".lab-pos").textContent = `Ln ${b.length}, Col ${b[b.length - 1].length + 1}`; }
    // replace a range and keep the browser's undo stack, so Ctrl+Z still works
    function edReplace(ed, a, b, text, selA, selB) {
      ed.focus(); ed.setSelectionRange(a, b);
      let ok = false; try { ok = text ? document.execCommand("insertText", false, text) : document.execCommand("delete"); } catch (er) { ok = false; }
      if (!ok) ed.setRangeText(text, a, b, "end");
      if (selA != null) ed.setSelectionRange(selA, selB == null ? selA : selB);
      gutter(); pos();
    }
    // the whole lines a selection touches: [start, end) without the final newline
    function lineSpan(v, a, b) { const s0 = v.lastIndexOf("\n", a - 1) + 1; const bb = b > a && v[b - 1] === "\n" ? b - 1 : b; let e0 = v.indexOf("\n", bb); if (e0 < 0) e0 = v.length; return [s0, e0]; }
    function saveEditor() {
      if (!editorPath) { $(".lab-edmsg").textContent = tx("Pick a file first.", "בחר קובץ קודם."); return; }
      const content = $(".lab-ed").value, ft = ftype(editorPath).name;
      let warn = "";
      if (ft === "YAML") { try { E.yaml.parseAll(content); } catch (er) { warn = "⚠ YAML: " + (er && er.message ? er.message : er); } if (!warn && /^\t/m.test(content)) warn = "⚠ YAML: " + tx("tab characters for indentation are not allowed; use spaces", "אסור להזיח עם תווי tab; השתמש ברווחים"); }
      if (ft === "JSON") { try { JSON.parse(content); } catch (er) { warn = "⚠ JSON: " + er.message; } }
      const m = S.write(editorPath, content);
      $(".lab-edmsg").textContent = (warn ? warn + " · " : "") + (m ? m.out : tx("Saved ", "נשמר ") + editorPath);
      if (warn) print(warn, "err");
      print(`(${tx("saved", "נשמר")} ${editorPath})` + (m ? "\n" + m.out : ""), m && m.err ? "err" : "dim");
      after();
    }
    $("[data-act=save]").onclick = saveEditor;
    const ed0 = $(".lab-ed");
    ed0.addEventListener("input", () => { gutter(); pos(); });
    ed0.addEventListener("scroll", () => { $(".lab-gutter").scrollTop = ed0.scrollTop; });
    ["click", "keyup"].forEach(ev => ed0.addEventListener(ev, pos));
    // editor keys, like VS Code
    ed0.onkeydown = (e) => {
      const ed = e.target, v = ed.value, a = ed.selectionStart, b = ed.selectionEnd, ctrl = e.ctrlKey || e.metaKey, ft = ftype(editorPath), k = e.key;
      if (ctrl && (k === "s" || k === "S")) { e.preventDefault(); saveEditor(); return; }
      if (k === "Escape" || (ctrl && (k === "`" || e.code === "Backquote"))) { e.preventDefault(); tab("term"); return; }
      if (k === "Tab") {
        e.preventDefault();
        if (a === b && !e.shiftKey) { edReplace(ed, a, b, ft.ind, a + ft.ind.length); return; }
        const [s0, e0] = lineSpan(v, a, b), lines = v.slice(s0, e0).split("\n");
        const strip = (l) => l.startsWith("\t") ? l.slice(1) : l.replace(new RegExp("^ {1," + (ft.ind === "\t" ? 4 : ft.ind.length) + "}"), "");
        const nl = lines.map(l => e.shiftKey ? strip(l) : ft.ind + l).join("\n");
        if (a === b) { const d = nl.length - (e0 - s0); edReplace(ed, s0, e0, nl, Math.max(s0, a + d)); }
        else edReplace(ed, s0, e0, nl, s0, s0 + nl.length);
        return;
      }
      if (k === "Enter" && !ctrl && !e.shiftKey) {
        e.preventDefault();
        const ls = v.lastIndexOf("\n", a - 1) + 1, line = v.slice(ls, a), lead = (line.match(/^[ \t]*/) || [""])[0];
        const more = /[:{([]\s*$/.test(line) && !/^\s*#/.test(line) ? ft.ind : "";
        edReplace(ed, a, b, "\n" + lead + more, a + 1 + lead.length + more.length); return;
      }
      if (ctrl && (k === "/" || e.code === "Slash") && ft.c) {
        e.preventDefault();
        const [s0, e0] = lineSpan(v, a, b), lines = v.slice(s0, e0).split("\n"), c = ft.c;
        const allC = lines.filter(l => l.trim()).every(l => l.trimStart().startsWith(c));
        const nl = lines.map(l => {
          if (!l.trim()) return l;
          const lead = l.match(/^\s*/)[0], body = l.slice(lead.length);
          return allC ? lead + body.slice(c.length).replace(/^ /, "") : lead + c + " " + body;
        }).join("\n");
        edReplace(ed, s0, e0, nl, s0, s0 + nl.length); return;
      }
      if (ctrl && (k === "d" || k === "D")) {
        e.preventDefault(); const [s0, e0] = lineSpan(v, a, b), chunk = v.slice(s0, e0);
        edReplace(ed, e0, e0, "\n" + chunk, a + chunk.length + 1, b + chunk.length + 1); return;
      }
      if (e.altKey && (k === "ArrowUp" || k === "ArrowDown")) {
        e.preventDefault(); const [s0, e0] = lineSpan(v, a, b), chunk = v.slice(s0, e0);
        if (k === "ArrowUp" && s0 > 0) { const ps = v.lastIndexOf("\n", s0 - 2) + 1, prevL = v.slice(ps, s0 - 1); edReplace(ed, ps, e0, chunk + "\n" + prevL, a - prevL.length - 1, b - prevL.length - 1); }
        if (k === "ArrowDown" && e0 < v.length) { let ne = v.indexOf("\n", e0 + 1); if (ne < 0) ne = v.length; const nextL = v.slice(e0 + 1, ne); edReplace(ed, s0, ne, nextL + "\n" + chunk, a + nextL.length + 1, b + nextL.length + 1); }
      }
    };

    // ---------------- the live diagram ----------------
    function drawDiagram() {
      const views = lab.view || ["k8s"]; const html = views.map(v => (DIAG[v] || (() => ""))(S.W, seen)).join("");
      if (html === lastSig) return; lastSig = html;
      $(".lab-diagram").innerHTML = html;
      // remember what exists so only new things animate in
      $$(".lab-diagram [data-uid]").forEach(el => seen.add(el.dataset.uid));
    }
    drawTasks(); drawEnd(); after(); if (split) applySplit();
    // the world keeps moving: one simulated second per real second while the tab is visible
    timer = setInterval(() => { if (document.hidden) return; S.tick(1); drawDiagram(); if (S.current() !== curTask) { curTask = S.current(); drawTasks(); } }, 1000);
    let curTask = S.current();
    S.listeners.push(() => { drawTasks(); });
    setTimeout(() => inp.focus(), 50);
    return () => clearInterval(timer);
  }

  // ---------------- shortcuts panel ----------------
  function keysHelp() {
    const row = (k, en, h) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${tx(en, h)}</td></tr>`;
    return `<div class="lab-keytab"><b>${tx("Terminal", "טרמינל")}</b><table>
      ${row("Tab", "complete commands, kubectl verbs, resource types, names, namespaces, flags and files (twice = list them)", "השלמה של פקודות, פעלים של kubectl, סוגי משאבים, שמות, דגלים וקבצים (לחיצה כפולה מציגה רשימה)")}
      ${row("↑ / ↓", "previous / next command", "הפקודה הקודמת / הבאה")}
      ${row("Ctrl+R", "search history as you type (Ctrl+R again = older, Enter = run, Esc = edit)", "חיפוש בהיסטוריה תוך כדי הקלדה (שוב Ctrl+R = ישן יותר, Enter = הרצה, Esc = עריכה)")}
      ${row("Ctrl+A / Ctrl+E", "jump to the start / end of the line", "קפיצה לתחילת השורה / לסוף השורה")}
      ${row("Ctrl+U / Ctrl+K", "delete to the start / end of the line", "מחיקה עד תחילת השורה / עד סוף השורה")}
      ${row("Ctrl+Backspace", "delete the previous word", "מחיקת המילה הקודמת")}
      ${row("Alt+.", "insert the last argument of the previous command", "הכנסת הארגומנט האחרון של הפקודה הקודמת")}
      ${row("Ctrl+C / Ctrl+L", "cancel the line / clear the screen", "ביטול השורה / ניקוי המסך")}
      ${row("Ctrl+`", "switch to the editor", "מעבר לעורך")}
      ${row("!! / !$", "repeat the last command (<code>sudo !!</code>) / its last argument", "חזרה על הפקודה האחרונה (<code>sudo !!</code>) / על הארגומנט האחרון שלה")}
    </table><b>Shell</b><table>
      ${row("alias k=kubectl", "your own short commands; <code>alias</code> lists them", "קיצורים משלך; <code>alias</code> מציג אותם")}
      ${row('export do="--dry-run=client -o yaml"', "then <code>k run web --image=nginx $do &gt; pod.yaml</code>", "ואז <code>k run web --image=nginx $do &gt; pod.yaml</code>")}
      ${row("source ~/.bashrc", "load the aliases and exports you saved in a file", "טעינה של הקיצורים והמשתנים ששמרת בקובץ")}
      ${row("kubens / kubectx", "switch namespace / context (<code>kubectx -</code> goes back)", "מעבר ל-namespace אחר או ל-context אחר (הפקודה <code>kubectx -</code> חוזרת אחורה)")}
      ${row("tips · hint · tasks", "this lab's tips, a hint, the checklist", "הטיפים של המעבדה, רמז, ורשימת המשימות")}
    </table><b>${tx("Editor", "עורך")}</b><table>
      ${row("Ctrl+S", "save (after <code>kubectl edit</code>: apply)", "שמירה (אחרי <code>kubectl edit</code>: החלה)")}
      ${row("Tab / Shift+Tab", "indent / outdent the line or the selection", "הזחה / ביטול הזחה של השורה או של הבחירה")}
      ${row("Enter", "a new line keeps the indentation (one level more after <code>:</code>)", "שורה חדשה שומרת על ההזחה (רמה נוספת אחרי <code>:</code>)")}
      ${row("Ctrl+/", "comment or uncomment the lines", "הוספה או הסרה של הערה בשורות")}
      ${row("Ctrl+D", "duplicate the line", "שכפול השורה")}
      ${row("Alt+↑ / Alt+↓", "move the line up / down", "הזזת השורה למעלה / למטה")}
      ${row("Ctrl+Z / Ctrl+F", "undo / find (the browser's own)", "ביטול / חיפוש (של הדפדפן)")}
      ${row("Esc", "back to the terminal", "חזרה לטרמינל")}
    </table></div>`;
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
