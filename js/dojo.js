/* Dojo UI: #/dojo (tracks and today's reviews), #/dojo/<track>, #/dojo/k/<id> (one kata), #/dojo/exam/<track>.
   The editor and the engines are js/editor.js; grading is js/dojo-check.js. */
(function () {
  "use strict";
  const I = window.INFRA, D = I.dojoCheck;
  const TRACKS = [
    { id: "go", icon: "🐹", name: "Go", engine: "go", mb: 25, tool: { en: "the Go 1.27 compiler, go test and go vet", he: "הקומפיילר של Go 1.27, עם go test ו-go vet" } },
    { id: "csharp", icon: "🔷", name: "C#", engine: "cs", mb: 10, tool: { en: "Roslyn, the C# compiler, on .NET 10", he: "Roslyn, הקומפיילר של C#, על .NET 10" } },
    { id: "python", icon: "🐍", name: "Python", engine: "py", mb: 11, tool: { en: "CPython 3.14 and pytest", he: "CPython 3.14 עם pytest" } },
    { id: "js", icon: "🟨", name: "JavaScript & TypeScript", engine: "js", mb: 1.5, tool: { en: "the TypeScript 6 compiler; your browser runs the code", he: "הקומפיילר של TypeScript 6, והדפדפן שלך מריץ את הקוד" } },
    { id: "postgres", icon: "🐘", name: "PostgreSQL", engine: "sql", mb: 7, tool: { en: "the real PostgreSQL 19 server, compiled to WebAssembly", he: "השרת האמיתי של PostgreSQL 19, מקומפל ל-WebAssembly" } },
    { id: "sqlserver", icon: "🗄", name: "SQL Server (T-SQL)", engine: "sql", mb: 15, tool: { en: "Microsoft's own T-SQL parser. The queries run on PostgreSQL through a translator, so there are no execution plans or locks here", he: "ה-parser של Microsoft ל-T-SQL. השאילתות רצות על PostgreSQL דרך שכבת תרגום, ולכן אין כאן execution plans או נעילות" } },
    { id: "mongodb", icon: "🍃", name: "MongoDB", engine: "mongo", mb: 0.3, tool: { en: "a mongosh look-alike on mingo, an open-source implementation of the MongoDB query language (not the real server)", he: "סביבה דמוית mongosh על גבי mingo, מימוש קוד פתוח של שפת השאילתות של MongoDB (לא השרת האמיתי)" } },
    { id: "k8s", icon: "☸", name: "Kubernetes", engine: "kube", mb: 20, tool: { en: "the API server's own validation code (1.37)", he: "קוד ה-validation של ה-API server עצמו (1.37)" } },
    { id: "helm", icon: "⎈", name: "Helm", engine: "kube", mb: 20, tool: { en: "the Helm 4 template engine and lint", he: "מנוע ה-templates של Helm 4, עם lint" } },
    { id: "argo", icon: "🐙", name: "Argo CD & Rollouts", engine: "kube", mb: 20, tool: { en: "the Argo CRD schemas, kustomize and Helm", he: "סכמות ה-CRD של Argo, עם kustomize ו-Helm" } },
    { id: "terraform", icon: "🏗", name: "Terraform", engine: "tofu", mb: 20, tool: { en: "the OpenTofu core (Terraform's open-source fork) and an in-memory cloud", he: "הליבה של OpenTofu (ה-fork הפתוח של Terraform) מול ענן שחי בזיכרון" } },
    { id: "bicep", icon: "💪", name: "Bicep", engine: "bicep", mb: 20, tool: { en: "the Bicep compiler and the ARM template engine", he: "הקומפיילר של Bicep ומנוע ה-templates של ARM" } }
  ];
  const LEVELS = [null, ["Basics", "יסודות"], ["Daily work", "עבודה יומיומית"], ["Senior", "Senior"], ["Expert", "Expert"]];
  const KIND = { write: ["✍ Write", "✍ כתיבה"], fix: ["🔧 Fix", "🔧 תיקון"], refactor: ["♻ Refactor", "♻ Refactor"] };
  const GAPS = [1, 3, 7, 21, 60]; // days until the next review, by number of clean solves in a row
  const MASTER = 3, EXAM_MIN = 45, EXAM_LEVELS = [2, 3, 4];
  let C;
  const L = (o) => C.L(o), esc = (s) => C.esc(String(s == null ? "" : s));
  const tx = (en, he) => C.S.lang === "he" ? he : en;
  const track = (id) => TRACKS.find(t => t.id === id);
  const st = () => { const s = C.S; if (!s.dojo || typeof s.dojo !== "object") s.dojo = {}; if (!s.dojo.k) s.dojo.k = {}; if (!s.dojo.pass) s.dojo.pass = {}; return s.dojo; };
  const rec = (id) => st().k[id] || {};
  const day = (add) => { const d = new Date(); d.setDate(d.getDate() + (add || 0)); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const all = (t) => I.katas.map((k, i) => [k, i]).filter(([k]) => !t || k.track === t).sort((a, b) => a[0].level - b[0].level || a[1] - b[1]).map(([k]) => k);
  const state = (k) => { const r = rec(k.id); return r.box >= MASTER ? "master" : r.solved ? "solved" : "new"; };
  const isDue = (k) => { const r = rec(k.id); return !!r.due && r.due <= day(); };
  const due = (t) => all(t).filter(isDue).sort((a, b) => rec(a.id).due < rec(b.id).due ? -1 : 1);
  const nextNew = (t) => all(t).find(k => !rec(k.id).solved);

  // ---------- progress ----------
  function rank(t) {
    const ks = all(t), n = (f) => ks.filter(f).length, done = (max) => ks.every(k => k.level > max || rec(k.id).solved), mastered = n(k => state(k) === "master");
    if (ks.length && mastered >= ks.length * .8 && done(4) && st().pass[t]) return ["Expert", "Expert"];
    if (done(4)) return ["Senior: now master them and pass the exam", "Senior: נשאר להגיע לשליטה ולעבור את המבחן"];
    if (done(3)) return ["Strong", "חזק"]; if (done(2)) return ["Working level", "רמת עבודה"]; if (done(1)) return ["Knows the basics", "יודע את היסודות"];
    return n(k => rec(k.id).solved) ? ["Started", "בדרך"] : ["Not started", "עוד לא התחלת"];
  }
  function solved(k, clean) {
    const s = st(), r = s.k[k.id] = Object.assign({ box: 0 }, s.k[k.id]), first = !r.solved, early = r.due && r.due > day();
    r.solved = r.solved || Date.now(); r.last = Date.now();
    if (!clean) { r.box = 0; r.due = day(1); }
    else if (!early || !r.box) { r.box = Math.min(GAPS.length, (r.box || 0) + 1); r.due = day(GAPS[r.box - 1]); }
    C.save();
    if (first) { C.addXP(15 + k.level * 10, `+${15 + k.level * 10} XP 🥋`); C.confetti(); } else if (clean && !early) C.addXP(10, "+10 XP 🥋");
    return r;
  }

  const E = I.editor, call = E.call, hl = E.hl; // the editor and the engines: js/editor.js

  // ---------- pages ----------
  const chip = (k) => { const s = state(k); return s === "master" ? `<span class="dj-st m">★ ${tx("mastered", "שליטה")}</span>` : s === "solved" ? `<span class="dj-st s">✓ ${isDue(k) ? tx("review now", "לחזור עכשיו") : tx("solved", "נפתר")}</span>` : `<span class="dj-st">${k.minutes || 15} ${tx("min", "דק'")}</span>`; };
  const meter = (t) => { const ks = all(t); return `<div class="dj-meter" role="img" aria-label="${ks.filter(k => rec(k.id).solved).length}/${ks.length}">${ks.map(k => `<i class="${state(k)}"></i>`).join("")}</div>`; };

  function home(app) {
    const d = due(), exams = st().exam, tot = all().length, sol = all().filter(k => rec(k.id).solved).length, ms = all().filter(k => state(k) === "master").length;
    const last = TRACKS.map(t => [t, Math.max(0, ...all(t.id).map(k => rec(k.id).last || 0))]).sort((a, b) => b[1] - a[1])[0];
    const nx = nextNew(last[1] ? last[0].id : "go") || nextNew();
    app.innerHTML = `<h1>🥋 Dojo</h1>
      <p>${tx("Write real code and config, and let the real tools judge it. Nothing here is simulated text: the Go compiler, Roslyn, CPython, Helm, the Kubernetes API validation, the OpenTofu core, the Bicep compiler and PostgreSQL all run inside your browser. SQL Server and MongoDB can't run there, so those two tracks use stand-ins, and each says what it can't do.",
        "כאן כותבים קוד ו-config אמיתיים, והכלים האמיתיים בודקים אותם. אין פה טקסט מדומה: הקומפיילר של Go, הקומפיילר Roslyn, מפרש CPython, מנוע Helm, ה-validation של Kubernetes, הליבה של OpenTofu, הקומפיילר של Bicep והשרת של PostgreSQL רצים אצלך בדפדפן. השרתים של SQL Server ו-MongoDB לא יכולים לרוץ שם, ולכן בשני המסלולים האלה יש תחליפים, ובכל אחד כתוב מה הוא לא יודע לעשות.")}</p>
      <div class="card dj-today"><h2>${tx("Today", "היום")}</h2>
        ${d.length ? `<p>${tx(`${d.length} to repeat from an empty file. Repeating at growing gaps is what turns "I solved it once" into "I know it".`, `${d.length} תרגילים לחזרה, מקובץ ריק. חזרה במרווחים גדלים היא מה שהופך "פתרתי פעם" ל"אני יודע".`)}</p><ul class="dj-list">${d.slice(0, 5).map(row).join("")}</ul>` : `<p class="muted">${tx("No reviews are due.", "אין חזרות להיום.")}</p>`}
        ${nx ? `<div class="row"><a class="btn primary" href="#/dojo/k/${nx.id}">${sol ? tx("Next new kata", "התרגיל הבא") : tx("Start here", "התחל כאן")}: ${esc(L(nx.title))}</a></div>` : ""}</div>
      ${exams ? `<p><a href="#/dojo/exam/${exams.track}">⏱ ${tx("An exam is running", "יש מבחן פתוח")}: ${esc(track(exams.track).name)}</a></p>` : ""}
      <div class="dj-tracks">${TRACKS.filter(t => all(t.id).length).map(t => `<a class="dj-track" href="#/dojo/${t.id}"><span class="dj-ic">${t.icon}</span><span><b><bdi dir="ltr">${esc(t.name)}</bdi></b><span class="muted small">${esc(tx(...rank(t.id)))}</span>${meter(t.id)}</span></a>`).join("")}</div>
      <p class="muted small">${tx(`${sol} of ${tot} solved, ${ms} mastered.`, `נפתרו ${sol} מתוך ${tot}, בשליטה ${ms}.`)}</p>
      <h2>${tx("How you become an expert here", "איך נהיים כאן מומחה")}</h2>
      <ol><li>${tx("Solve a kata. Read the errors: they are what you will see at work.", "פתור תרגיל. קרא את השגיאות: אלה בדיוק השגיאות שתראה בעבודה.")}</li>
      <li>${tx("It comes back after 1, 3, 7, 21 and 60 days, from an empty file. A hint or a look at the solution sends it back to tomorrow.", "הוא חוזר אחרי 1, 3, 7, 21 ו-60 ימים, מקובץ ריק. רמז או הצצה בפתרון מחזירים אותו למחר.")}</li>
      <li>${tx("Three clean solves on different days count as mastered (★).", "שלושה פתרונות נקיים בימים שונים נחשבים שליטה (★).")}</li>
      <li>${tx(`Finish with the exam: three katas you can't choose, ${EXAM_MIN} minutes, no hints.`, `לסיום יש מבחן: שלושה תרגילים שלא אתה בוחר, ${EXAM_MIN} דקות, בלי רמזים.`)}</li></ol>
      <p class="muted">${tx(`What this can't teach: judgement from running systems for years. For the operations side (outages, drains, rollbacks in a live cluster) use the <a href="#/labs">labs</a>, and then do the same things on a real cluster.`, `מה אי אפשר ללמוד כאן: שיקול דעת שבא משנים של הפעלת מערכות. לצד התפעולי (תקלות, drain ו-rollback ב-cluster חי) יש את <a href="#/labs">המעבדות</a>, ואחריהן כדאי לעשות את אותם דברים על cluster אמיתי.`)}</p>`;
  }
  const row = (k) => `<li><a href="#/dojo/k/${k.id}"><span class="dj-ic">${track(k.track).icon}</span><span class="dj-t">${esc(L(k.title))}</span></a>${chip(k)}</li>`;
  function trackPage(app, t) {
    const ks = all(t.id), nx = due(t.id)[0] || nextNew(t.id);
    app.innerHTML = `<div class="crumbs"><a href="#/dojo">Dojo</a></div><h1>${t.icon} <bdi dir="ltr">${esc(t.name)}</bdi></h1>
      <p class="muted">${tx("Checked by", "נבדק על ידי")} ${esc(L(t.tool))}.</p>${meter(t.id)}
      <p><b>${tx("Your level", "הרמה שלך")}:</b> ${esc(tx(...rank(t.id)))}${st().pass[t.id] ? ` · ${tx("exam passed", "המבחן עבר")} ${esc(st().pass[t.id])}` : ""}</p>
      <div class="row">${nx ? `<a class="btn primary" href="#/dojo/k/${nx.id}">${isDue(nx) ? tx("Review", "חזרה") : tx("Next", "הבא")}: ${esc(L(nx.title))}</a>` : ""}<a class="btn" href="#/dojo/exam/${t.id}">⏱ ${tx("Exam", "מבחן")}</a></div>
      ${[1, 2, 3, 4].map(n => { const l = ks.filter(k => k.level === n); return l.length ? `<h2>${tx("Level", "רמה")} ${n}: <bdi>${esc(tx(...LEVELS[n]))}</bdi></h2><ul class="dj-list">${l.map(row).join("")}</ul>` : ""; }).join("")}`;
  }
  const examLeft = () => { const x = st().exam; return x ? Math.max(0, x.start + EXAM_MIN * 60000 - Date.now()) : 0; };
  const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
  function examPage(app, t) {
    const s = st(); let x = s.exam;
    if (x && x.track !== t.id) { app.innerHTML = `<h1>⏱ <bdi dir="ltr">${esc(t.name)}</bdi></h1><p>${tx("Another exam is still running", "יש מבחן אחר שעדיין פתוח")}: <a href="#/dojo/exam/${x.track}">${esc(track(x.track).name)}</a></p>`; return null; }
    if (x) {
      const ok = x.ids.every(i => x.done[i]), over = !examLeft();
      if (ok || over) {
        delete s.exam; if (ok) { s.pass[t.id] = day(); C.addXP(150, "+150 XP 🏆"); C.confetti(); } C.save();
        app.innerHTML = `<div class="crumbs"><a href="#/dojo/${t.id}"><bdi dir="ltr">${esc(t.name)}</bdi></a></div><h1>${ok ? "🏆 " + tx("Passed", "עברת") : tx("Time is up", "הזמן נגמר")}</h1><p>${ok ? tx("Three katas you didn't choose, without hints. That is the bar.", "שלושה תרגילים שלא בחרת, בלי רמזים. זה הרף.") : tx(`${Object.keys(x.done).length} of 3 solved. Practise these, then try again:`, `פתרת ${Object.keys(x.done).length} מתוך 3. תרגל את אלה ונסה שוב:`)}</p><ul class="dj-list">${x.ids.filter(i => ok || !x.done[i]).map(i => row(I.katas.find(k => k.id === i))).join("")}</ul>`;
        return null;
      }
      app.innerHTML = `<div class="crumbs"><a href="#/dojo/${t.id}"><bdi dir="ltr">${esc(t.name)}</bdi></a></div><h1>⏱ ${tx("Exam", "מבחן")}: <bdi dir="ltr">${esc(t.name)}</bdi></h1><p class="dj-clock" dir="ltr">${mmss(examLeft())}</p>
        <ul class="dj-list">${x.ids.map(i => { const k = I.katas.find(y => y.id === i); return `<li><a href="#/dojo/k/${i}"><span class="dj-t">${esc(L(k.title))}</span></a><span class="dj-st${x.done[i] ? " s" : ""}">${x.done[i] ? "✓" : tx("open", "פתוח")}</span></li>`; }).join("")}</ul>
        <button class="btn" data-quit>${tx("Give up", "לוותר")}</button>`;
      app.querySelector("[data-quit]").onclick = () => { x.start = 0; C.save(); C.render(); };
      const tm = setInterval(() => { const c = app.querySelector(".dj-clock"); if (!c) return; c.textContent = mmss(examLeft()); if (!examLeft()) { clearInterval(tm); C.render(); } }, 1000);
      return () => clearInterval(tm);
    }
    app.innerHTML = `<div class="crumbs"><a href="#/dojo/${t.id}"><bdi dir="ltr">${esc(t.name)}</bdi></a></div><h1>⏱ ${tx("Exam", "מבחן")}: <bdi dir="ltr">${esc(t.name)}</bdi></h1>
      <p>${tx(`Three katas, one of each level from "Daily work" to "Expert". ${EXAM_MIN} minutes for all of them, no lesson text and no hints. You pass by solving all three.`, `שלושה תרגילים, אחד מכל רמה מ"עבודה יומיומית" עד Expert. יש ${EXAM_MIN} דקות לכולם, בלי טקסט הלימוד ובלי רמזים. עוברים רק אם פותרים את שלושתם.`)}</p>
      <button class="btn primary" data-go>${tx("Start the clock", "הפעל את השעון")}</button>`;
    app.querySelector("[data-go]").onclick = () => { const ids = EXAM_LEVELS.map(n => { const l = all(t.id).filter(k => k.level === n); return l[Math.floor(Math.random() * l.length)]; }).filter(Boolean).map(k => k.id); s.exam = { track: t.id, ids, start: Date.now(), done: {} }; ids.forEach(i => { try { localStorage.removeItem("dojo-draft:" + i); } catch (e) { /* private mode */ } }); C.save(); C.render(); };
    return null;
  }

  // ---------- one kata ----------
  function kataPage(app, k) {
    const t = track(k.track), x = st().exam, exam = !!(x && x.ids.includes(k.id) && examLeft() && !x.done[k.id]), again = !!rec(k.id).solved;
    const dkey = "dojo-draft:" + k.id; let files = Object.assign({}, k.files), clean = true, hint = 0, busy = false, gone = false, credited = false;
    try { const d = JSON.parse(localStorage.getItem(dkey)); if (d) { files = Object.assign(files, d.files); clean = d.clean !== false; hint = exam ? 0 : d.hint || 0; } } catch (e) { /* no draft */ }
    const ro = Object.assign({}, k.setup ? { [k.track === "mongodb" ? "setup.js" : "setup.sql"]: k.setup } : null, k.tests, k.given), list = all(k.track), nx = list[list.indexOf(k) + 1];
    const saveDraft = () => { try { localStorage.setItem(dkey, JSON.stringify({ files, clean, hint })); } catch (e) { /* full or private */ } };
    app.innerHTML = `<div class="crumbs"><a href="#/dojo">Dojo</a> › <a href="#/dojo/${exam ? "exam/" : ""}${t.id}"><bdi dir="ltr">${esc(t.name)}</bdi>${exam ? " ⏱" : ""}</a></div>
      <h1>${esc(L(k.title))}</h1>
      <div class="row"><span class="tag">${tx("Level", "רמה")} ${k.level}: <bdi>${esc(tx(...LEVELS[k.level]))}</bdi></span><span class="tag">${esc(tx(...KIND[k.kind]))}</span>${chip(k)}${exam ? `<span class="tag dj-clock" dir="ltr">${mmss(examLeft())}</span>` : (k.lessons || []).filter(i => C.byId[i]).map(i => `<a class="tag" href="#/lesson/${i}">📚 ${esc(L(C.byId[i].title))}</a>`).join("")}</div>
      <div class="dj-main"><section class="dj-text">
        ${exam ? "" : `<p class="dj-why">${L(k.why)}</p><details class="dj-learn"${again ? "" : " open"}><summary>${tx("What you need to know", "מה צריך לדעת")}</summary><div class="section-body">${L(k.learn)}</div></details>`}
        <h2>🎯 ${tx("Your task", "המשימה")}</h2><div class="section-body">${L(k.task)}</div>
        ${exam ? "" : `<div class="dj-hints"></div><div class="row"><button class="btn small" data-hint>💡 ${tx("Hint", "רמז")}</button><button class="btn small" data-sol>👀 ${tx("Show the solution", "הצג פתרון")}</button></div>`}
        <div class="dj-after"></div></section>
      <section class="dj-work"><div class="dj-edit"></div>
        <div class="row dj-bar"><button class="btn primary" data-check>▶ ${tx("Check", "בדוק")}</button>${D.isCode(k) ? "" : `<button class="btn" data-prev>${tx("Preview output", "הצג פלט")}</button>`}${k.track === "go" || k.track === "terraform" ? `<button class="btn" data-fmt>${k.track === "go" ? "gofmt" : "terraform fmt"}</button>` : ""}<button class="btn" data-reset>↺ ${tx("Start over", "מהתחלה")}</button><span class="muted small dj-status" aria-live="polite"></span></div>
        <div class="dj-res" aria-live="polite"></div></section></div>`;
    const $ = (s) => app.querySelector(s), out = $(".dj-res");
    const ed = E.mount($(".dj-edit"), { files, ro, cur: k.open, names: k.track === "mongodb" ? "mongo" : null, onChange: saveDraft, onRun: () => check() });
    function drawHints() { const h = $(".dj-hints"); if (!h) return; h.innerHTML = (k.hints || []).slice(0, hint).map((q, i) => `<div class="dj-hint"><b>${tx("Hint", "רמז")} ${i + 1}.</b> ${L(q)}</div>`).join(""); if ($("[data-hint]")) $("[data-hint]").disabled = hint >= (k.hints || []).length; }
    const spoil = () => { if (clean && !credited) { clean = false; saveDraft(); } };
    if ($("[data-hint]")) $("[data-hint]").onclick = () => { hint++; spoil(); saveDraft(); drawHints(); };
    if ($("[data-sol]")) $("[data-sol]").onclick = () => { spoil(); after(true); };
    function after(sol) {
      $(".dj-after").innerHTML = `${credited ? `<h2>🧠 ${tx("What an expert adds", "מה מומחה מוסיף")}</h2><div class="section-body">${L(k.after)}</div>` : ""}
        ${sol || credited ? `<details${sol ? " open" : ""}><summary>${tx("Reference solution", "פתרון לדוגמה")}</summary>${Object.entries(k.solution).map(([f, s]) => `<p class="mono small" dir="ltr">${esc(f)}</p><pre dir="ltr" class="dj-sol">${hl(s, f)}</pre>`).join("")}</details>` : ""}
        ${credited ? `<div class="row">${exam ? `<a class="btn primary" href="#/dojo/exam/${t.id}">${tx("Back to the exam", "חזרה למבחן")}</a>` : nx ? `<a class="btn primary" href="#/dojo/k/${nx.id}">${tx("Next", "הבא")}: ${esc(L(nx.title))}</a>` : ""}<button class="btn" data-ai>🤖 ${tx("Copy a code-review prompt", "העתק prompt ל-code review")}</button></div>` : ""}`;
      const ai = $("[data-ai]"); if (ai) ai.onclick = () => C.copy(`Review my solution like a strict staff engineer. Task: ${C.strip(k.task.en)}\nAll checks pass. Tell me what you would still change before production, and ask me two follow-up questions, one at a time.${C.S.lang === "he" ? " Answer in Hebrew, technical terms in English." : ""}\n\n` + Object.keys(k.solution).map(f => `--- ${f}\n${files[f] || ""}`).join("\n"));
    }
    const work = (label, fn) => E.work({ kind: t.engine, mb: t.mb, label, status: $(".dj-status"), out, buttons: () => app.querySelectorAll(".dj-bar button"), gone: () => gone }, async () => { busy = true; try { await fn(); } finally { busy = false; } });
    function check() {
      return work(tx("Checking…", "בודק…"), async () => {
        const r = await D.grade(k, files, call); if (gone) return;
        ed.marks(r.diags);
        const bad = r.checks.filter(c => !c.ok).length;
        out.innerHTML = `<p class="dj-sum ${r.ok ? "ok" : "bad"}">${r.ok ? "✓ " + tx("All checks pass", "כל הבדיקות עוברות") : tx(`${r.checks.length - bad} of ${r.checks.length} checks pass`, `עוברות ${r.checks.length - bad} מתוך ${r.checks.length} בדיקות`)}</p>` +
          r.checks.map(c => `<div class="dj-check ${c.ok ? "good" : "bad"}"><b>${c.ok ? "✓" : "✗"} ${typeof c.t === "object" ? L(c.t) : `<code>${esc(c.t)}</code>`}</b>${c.ok ? "" : `<pre dir="ltr">${esc(c.msg)}</pre>`}</div>`).join("") +
          (r.out && D.isCode(k) && !(r.checks.length === 1 && !r.ok) ? `<details><summary>${tx("Full output", "הפלט המלא")}</summary><pre dir="ltr">${esc(r.out)}</pre></details>` : "");
        if (r.ok && !credited) {
          credited = true; const q = solved(k, clean);
          if (exam) { x.done[k.id] = 1; C.save(); }
          try { localStorage.removeItem(dkey); } catch (e) { /* private mode */ }
          out.insertAdjacentHTML("beforeend", `<p>${clean ? tx(`Solved without help. Next review: ${q.due}.`, `נפתר בלי עזרה. החזרה הבאה: ${q.due}.`) : tx("Solved with help. It comes back tomorrow, from an empty file.", "נפתר עם עזרה. הוא חוזר מחר, מקובץ ריק.")}</p>`);
          after(false);
        }
      });
    }
    $("[data-check]").onclick = check;
    if ($("[data-prev]")) $("[data-prev]").onclick = () => work(tx("Running…", "מריץ…"), async () => { const p = await D.preview(k, files, call); if (!gone) out.innerHTML = `<pre dir="ltr" class="dj-out"><b>$ ${esc(p.cmd)}</b>\n${esc(p.out)}</pre>`; });
    if ($("[data-fmt]")) $("[data-fmt]").onclick = () => work("fmt…", async () => {
      const only = Object.fromEntries(Object.entries(files).filter(([f]) => /\.(go|tf|tfvars)$/.test(f)));
      const r = k.track === "go" ? await call("go", { files: only, fmt: true }) : await call("tofu", { op: "fmt", files: only, }); if (gone) return;
      if (!r.ok) { out.innerHTML = `<pre dir="ltr" class="dj-out">${esc(r.out || r.text)}</pre>`; return; }
      Object.assign(files, r.files || {}); saveDraft(); ed.open(); C.toast("✓ fmt");
    });
    $("[data-reset]").onclick = () => { ed.set(k.files); saveDraft(); out.innerHTML = ""; };
    drawHints();
    const clock = exam && setInterval(() => { const c = $(".dj-clock"); if (c) c.textContent = mmss(examLeft()); if (!examLeft()) { clearInterval(clock); location.hash = "#/dojo/exam/" + t.id; } }, 1000);
    return () => { gone = true; if (clock) clearInterval(clock); if (busy) E.kill("stopped"); };
  }

  I.dojoView = {
    init(ctx) { C = ctx; },
    render(app, a) {
      app.classList.toggle("dj-wide", a[0] === "k");
      let end = null;
      if (a[0] === "k") { const k = I.katas.find(x => x.id === a[1]); if (k) end = kataPage(app, k); else home(app); }
      else if (a[0] === "exam" && track(a[1])) end = examPage(app, track(a[1]));
      else if (track(a[0])) trackPage(app, track(a[0])); else home(app);
      return () => { app.classList.remove("dj-wide"); if (end) end(); };
    },
    due: () => due().length, forLesson: (id) => I.katas.filter(k => (k.lessons || []).includes(id)), TRACKS
  };
})();
