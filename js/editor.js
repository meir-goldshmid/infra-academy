/* The code editor and the engine worker behind it. Used by the Dojo (js/dojo.js), the free editor page (#/code, #/code/<language>)
   and the "Run" button on code samples in lessons (content/runnable.js lists the samples that really run).
   Code runs in js/dojo-worker.js. Examples of the editor page: content/code-examples.js. */
(function () {
  "use strict";
  const I = window.INFRA, D = I.dojoCheck; let C;
  const L = (o) => C.L(o), esc = (s) => C.esc(String(s == null ? "" : s)), tx = (en, he) => C.S.lang === "he" ? he : en;

  // mb: about how much is downloaded the first time
  const LANGS = [
    { id: "ts", icon: "🟨", name: "JavaScript / TypeScript", file: "main.ts", kind: "js", mb: 1.5, tool: { en: "The TypeScript 6 compiler checks the types, and your browser runs the code.", he: "הקומפיילר של TypeScript 6 בודק את הטיפוסים, והדפדפן שלך מריץ את הקוד." } },
    { id: "python", icon: "🐍", name: "Python", file: "main.py", kind: "py", mb: 11, tool: { en: "CPython 3.14.", he: "רץ על CPython 3.14." } },
    { id: "csharp", icon: "🔷", name: "C#", file: "Program.cs", kind: "cs", mb: 10, tool: { en: "Roslyn on .NET 10.", he: "הקומפיילר Roslyn על .NET 10." } },
    { id: "go", icon: "🐹", name: "Go", file: "main.go", kind: "go", mb: 25, tool: { en: "The Go 1.27 compiler.", he: "הקומפיילר של Go 1.27." } },
    { id: "postgres", icon: "🐘", name: "PostgreSQL", file: "query.sql", kind: "sql", dialect: "pg", mb: 7, tool: { en: "The real PostgreSQL 19 server, compiled to WebAssembly.", he: "השרת האמיתי של PostgreSQL 19, מקומפל ל-WebAssembly." } },
    { id: "sqlserver", icon: "🗄", name: "SQL Server (T-SQL)", file: "query.sql", kind: "sql", dialect: "mssql", mb: 15, tool: { en: "Microsoft's own T-SQL parser. The queries themselves run on PostgreSQL through a translator, so there are no execution plans, locks or sys views here.", he: "ה-parser של T-SQL הוא של Microsoft עצמה. השאילתות עצמן רצות על PostgreSQL דרך שכבת תרגום, ולכן אין כאן execution plans, נעילות או sys views." } },
    { id: "mongodb", icon: "🍃", name: "MongoDB", file: "query.js", kind: "mongo", mb: 0.3, tool: { en: "A mongosh look-alike on mingo, an open-source implementation of the MongoDB query language. It is not the real server.", he: "סביבה דמוית mongosh על גבי mingo, מימוש קוד פתוח של שפת השאילתות של MongoDB. זה לא השרת האמיתי." } },
    { id: "terraform", icon: "🏗", name: "Terraform", file: "main.tf", kind: "tofu", preview: "terraform", mb: 20, tool: { en: "The OpenTofu core with an in-memory cloud. Run shows the plan.", he: "הליבה של OpenTofu מול ענן שחי בזיכרון. ההרצה מציגה את ה-plan." } },
    { id: "bicep", icon: "💪", name: "Bicep", file: "main.bicep", kind: "bicep", preview: "bicep", mb: 20, tool: { en: "The Bicep compiler. Run shows the ARM template.", he: "הקומפיילר של Bicep. ההרצה מציגה את ה-ARM template." } },
    { id: "k8s", icon: "☸", name: "Kubernetes YAML", file: "app.yaml", kind: "kube", preview: "k8s", mb: 20, tool: { en: "The API server's own validation code (1.37), like a server-side dry run.", he: "קוד ה-validation של ה-API server עצמו (1.37), כמו dry run בצד השרת." } }
  ];
  const langOf = (id) => LANGS.find(l => l.id === id);

  // ---------- engines ----------
  let W = null, wKind = "", seq = 0, wait = new Map(), warm = false, onProg = null;
  function kill(why) { if (W) W.terminate(); W = null; warm = false; const p = [...wait.values()]; wait.clear(); p.forEach(x => { clearTimeout(x.timer); const e = new Error(why || "stopped"); e.fatal = true; x.no(e); }); }
  function call(kind, req) {
    if (W && wKind !== kind) kill("stopped");
    if (!W) {
      W = new Worker("js/dojo-worker.js", { type: "module" }); wKind = kind;
      W.onmessage = (e) => {
        const m = e.data;
        if (m.running) { warm = true; wait.forEach(arm); return; }
        if (m.progress) { wait.forEach(arm); if (onProg) onProg(m.progress); return; }
        const p = wait.get(m.id); if (!p) return; wait.delete(m.id); clearTimeout(p.timer); warm = true;
        if (m.error) { const er = new Error(m.error); er.fatal = !/engine crash/.test(m.error); if (/engine crash/.test(m.error)) kill(); p.no(er); } else p.ok(m.res);
      };
      W.onerror = (e) => { e.preventDefault(); kill(tx("the engine could not start: ", "המנוע לא עלה: ") + (e.message || "")); };
    }
    const id = ++seq;
    return new Promise((ok, no) => { const p = { ok, no }; wait.set(id, p); arm(p); W.postMessage({ id, kind, req }); });
  }
  // An endless loop blocks the worker, so the page stops it.
  function arm(p) { clearTimeout(p.timer); p.timer = setTimeout(() => kill(tx("Stopped after 30 seconds: an endless loop, or a deadlock.", "נעצר אחרי 30 שניות: לולאה אינסופית או deadlock.")), warm ? 30000 : 120000); }
  /* One job at a time. o: {kind, mb, label, status (element), out (element), buttons: () => elements, gone: () => bool} */
  let busy = false;
  async function work(o, fn) {
    if (busy) return; busy = true; const off = (v) => o.buttons().forEach(b => { b.disabled = v; }); off(true);
    o.status.textContent = warm && wKind === o.kind ? o.label : tx(`Starting the engine. The first time it downloads about ${o.mb} MB, once.`, `המנוע עולה. בפעם הראשונה הוא מוריד כ-${o.mb} MB, פעם אחת בלבד.`);
    onProg = (p) => { if (p.total) o.status.textContent = tx("Downloading", "מוריד") + ` ${(p.done / 1e6).toFixed(1)} MB`; };
    try { await fn(); if (!o.gone()) o.status.textContent = ""; }
    catch (e) { if (o.gone()) return; o.status.textContent = ""; o.out.innerHTML = `<div class="dj-check bad"><b>${location.protocol === "file:" ? tx("The engines need a web server. Run <code>python -m http.server</code> in this folder and open http://localhost:8000.", "המנועים צריכים web server. הרץ <code>python -m http.server</code> בתיקייה הזאת ופתח את http://localhost:8000.") : tx("Could not run", "לא הצליח לרוץ")}</b><pre dir="ltr">${esc(e.message.slice(0, 1500))}</pre></div>`; }
    finally { onProg = null; busy = false; if (!o.gone()) off(false); }
  }
  // runs files in a language of the editor page -> {ok, out, diags}
  async function run(id, files, before) {
    const l = langOf(id); if (l.preview) return { ok: true, out: (await D.preview({ track: l.preview, preview: null }, files, call)).out, diags: [] };
    const r = await call(l.kind, { files, dialect: l.dialect, before }), out = l.kind === "cs" && !r.compiled ? (r.diags || []).filter(d => d.severity === "error").map(d => `${d.file}(${d.line}): error ${d.id}: ${d.message}`).join("\n") : r.out || "";
    let diags = (r.diags || []).slice(); if (l.kind === "go" && r.stage === "build") diags = [...out.matchAll(/^(\S+?\.go):(\d+):(?:\d+:)? (.*)$/gm)].map(m => ({ file: m[1], line: +m[2], message: m[3] })); if (!r.ok && r.line) diags.push({ file: r.file, line: r.line, message: r.error || "" });
    const tests = (r.tests || []).map(t => `${t.ok ? "✓" : "✗"} ${t.name}${t.ok ? "" : "\n    " + String(t.error).replace(/\n/g, "\n    ")}`).join("\n");
    return { ok: r.ok !== false, out: [out.trimEnd(), l.kind === "go" ? "" : tests].filter(Boolean).join("\n\n") || tx("(no output)", "(אין פלט)"), diags };
  }

  // ---------- highlighting ----------
  const KW = {
    go: "break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var nil true false iota any error string int int64 bool byte float64 make new len cap append close panic recover",
    python: "and as assert async await break class continue def del elif else except False finally for from global if import in is lambda match case None nonlocal not or pass raise return self True try while with yield",
    csharp: "abstract as async await base bool break case catch class const continue decimal default delegate do double else enum event false finally fixed for foreach get if in init int interface internal is lock long namespace new null object out override params private protected public readonly record ref required return sealed get set static string struct switch this throw true try typeof using var virtual void when where while with yield",
    js: "abstract any as async await boolean break case catch class const constructor continue declare default delete do else enum export extends false finally for from function get if implements import in instanceof interface keyof let never new null number of private protected public readonly return satisfies set static string super switch this throw true try type typeof undefined unknown var void while yield",
    sql: "add all alter analyze and any apply array as asc authorization begin between bigint bigserial bit boolean break by cascade case cast catch char check cluster coalesce column commit concurrently conflict constraint continue convert create cross current cte cube database date datetime datetime2 decimal declare default delete desc distinct do drop each else end except exec execute exists explain false fetch filter first following for foreign from full function generated group grouping having identity if iif ilike in include index inner insert int integer intersect interval into is isolation join json jsonb key language last lateral left level like limit locked materialized matched merge money nchar next no nocount nolock not nothing null nulls numeric nvarchar of off offset on only or order out outer output over partition percent plan policy preceding primary print procedure range recursive references refresh release repeatable replace restrict return returning returns revoke right rollback row rows save savepoint schema select serial serializable set sets share skip smallint some table temp temporary text then throw ties time timestamp timestamptz tinyint to top tran transaction trigger true truncate try unbounded union unique update using uuid values varchar view when where while window with within work",
    hcl: "resource data variable output locals module provider terraform moved import removed check for in if true false null lifecycle dynamic content each self var local",
    bicep: "param var resource module output targetScope existing if for in true false null type import using func metadata extension string int bool object array",
    yaml: "true false null"
  };
  const lang = (f) => /\.go$/.test(f) ? "go" : /\.py$/.test(f) ? "python" : /\.cs$/.test(f) ? "csharp" : /\.(js|ts|mjs)$/.test(f) ? "js" : /\.sql$/.test(f) ? "sql" : /\.(tf|tfvars|hcl)$/.test(f) ? "hcl" : /\.bicep/.test(f) ? "bicep" : /\.(ya?ml|tpl)$/.test(f) ? "yaml" : "text";
  const kwRe = {};
  function hl(src, f) {
    const l = lang(f); if (l === "text") return esc(src);
    const kw = kwRe[l] || (kwRe[l] = new Set(KW[l].split(" "))), hash = /python|yaml|hcl/.test(l), sql = l === "sql";
    const re = l === "yaml" ? /(\{\{[\s\S]*?\}\})|(#[^\n]*)|("(?:[^"\\\n]|\\.)*"|'[^'\n]*')|(^[ \t-]*[\w./-]+(?=:(?:\s|$)))|(\b\d[\w.]*\b|\b(?:true|false|null)\b)/gm
      : new RegExp(`(\\$?@?"""[\\s\\S]*?"""|'''[\\s\\S]*?''')|(${hash ? "#[^\\n]*" : sql ? "--[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/" : "\\/\\/[^\\n]*|\\/\\*[\\s\\S]*?\\*\\/"})|(${l === "go" ? "`[^`]*`|" : l === "js" ? "`(?:[^`\\\\]|\\\\[\\s\\S])*`|" : ""}${sql ? "[NE]?'(?:[^']|'')*'" : `[$@fr]?"(?:[^"\\\\\\n]|\\\\.)*"|'(?:[^'\\\\\\n]|\\\\.)*'`})|(@@?\\w+|\\b[A-Za-z_]\\w*\\b)|(\\b\\d[\\w.]*\\b)`, "g");
    let out = "", at = 0, m;
    while ((m = re.exec(src))) {
      if (!m[0]) { re.lastIndex++; continue; }
      const c = l === "yaml" ? (m[1] ? "f" : m[2] ? "c" : m[3] ? "s" : m[4] ? "k" : "n") : m[1] || m[3] ? "s" : m[2] ? "c" : m[4] ? (kw.has(sql ? m[4].toLowerCase() : m[4]) ? "k" : m[4][0] === "@" ? "f" : src[re.lastIndex] === "(" ? "f" : "") : "n";
      out += esc(src.slice(at, m.index)) + (c ? `<i class="h-${c}">${esc(m[0])}</i>` : esc(m[0])); at = m.index + m[0].length;
    }
    return out + esc(src.slice(at));
  }

  // ---------- completion: keywords, common names of the language, and every word that is already in the files ----------
  const NAMES = {
    js: "console.log console.table JSON.stringify JSON.parse Object.entries Object.keys Object.values Object.fromEntries Array.from Promise.all Promise.allSettled Promise.race setTimeout addEventListener structuredClone AbortController filter forEach includes flatMap reduce toSorted Record Partial Readonly Pick Omit Awaited ReturnType",
    python: "print range enumerate isinstance dataclass dataclasses contextmanager functools itertools collections defaultdict Counter Protocol TypedDict asyncio gather TaskGroup append extend items values sorted reversed staticmethod classmethod property abstractmethod __init__ __repr__ __eq__",
    csharp: "Console.WriteLine Task.WhenAll Task.Delay CancellationToken IEnumerable IReadOnlyList Dictionary List Func Action ArgumentException InvalidOperationException StringBuilder Select Where OrderBy GroupBy ToList ToDictionary FirstOrDefault SingleOrDefault ConfigureAwait IAsyncEnumerable IDisposable",
    go: "fmt.Println fmt.Printf fmt.Errorf fmt.Sprintf errors.Is errors.As errors.Join context.Context context.WithTimeout context.WithCancel sync.WaitGroup sync.Mutex time.Duration time.Second strings.Builder strings.Split sort.Slice slices.Sort maps.Keys json.Marshal json.Unmarshal http.Handler",
    sql: "COUNT SUM AVG MIN MAX ROW_NUMBER RANK DENSE_RANK NTILE LAG LEAD FIRST_VALUE LAST_VALUE STRING_AGG COALESCE NULLIF CURRENT_TIMESTAMP date_trunc generate_series jsonb_build_object jsonb_agg array_agg GETDATE SYSUTCDATETIME DATEADD DATEDIFF ISNULL SCOPE_IDENTITY ERROR_MESSAGE ERROR_NUMBER",
    mongo: "find findOne insertOne insertMany updateOne updateMany deleteOne deleteMany replaceOne aggregate bulkWrite findOneAndUpdate countDocuments distinct createIndex getIndexes createCollection explain executionStats $match $group $sort $limit $skip $project $unwind $lookup $addFields $facet $bucket $setWindowFields $merge $set $unset $inc $push $pull $addToSet $elemMatch $exists $regex arrayFilters upsert returnDocument ObjectId ISODate",
    hcl: "for_each count depends_on create_before_destroy prevent_destroy ignore_changes required_providers sensitive description validation condition error_message precondition postcondition merge lookup toset tomap jsonencode cidrsubnet",
    bicep: "resourceGroup subscription uniqueString concat location dependsOn parent scope properties environment minLength maxLength allowed description secure",
    yaml: "apiVersion metadata namespace labels annotations selector matchLabels template containers imagePullPolicy containerPort resources requests limits livenessProbe readinessProbe startupProbe httpGet initialDelaySeconds periodSeconds securityContext runAsNonRoot readOnlyRootFilesystem volumeMounts configMapKeyRef secretKeyRef topologySpreadConstraints Deployment StatefulSet Service ConfigMap NetworkPolicy"
  };
  function words(files, f, extra) {
    const l = lang(f), s = new Set([...(KW[l] || "").split(" ").map(w => l === "sql" ? w.toUpperCase() : w), ...(NAMES[extra || l] || "").split(" ")]);
    for (const t of Object.values(files)) for (const m of String(t).replace(l === "sql" ? /--[^\n]*|'[^'\n]*'/g : /^\s*(\/\/|#)[^\n]*|\s\/\/ [^\n]*/gm, " ").matchAll(/[A-Za-z_$][\w$]{3,}/g)) s.add(m[0]); return s;
  }

  // ---------- the editor ----------
  /* mount(el, {files, ro, cur, names, tabs, onChange(files), onRun(), marks}) -> {files, open(name), marks(list), set(files), focus()}
     files are edited in place; ro are extra read-only tabs. */
  const PAIR = { "(": ")", "[": "]", "{": "}" };
  function mount(el, o) {
    const files = o.files, ro = o.ro || {}; let cur = o.cur && (o.cur in files || o.cur in ro) ? o.cur : Object.keys(files)[0], marks = {}, pop = null;
    el.innerHTML = `<div class="dj-tabs" role="tablist"></div><div class="dj-ed" dir="ltr"><div class="dj-gut" aria-hidden="true"></div><div class="dj-code"><pre aria-hidden="true"></pre><textarea spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="${tx("Code editor. Press Escape and then Tab to leave it.", "עורך קוד. לחץ Escape ואז Tab כדי לצאת ממנו.")}"></textarea><ul class="dj-pop" hidden></ul></div></div>`;
    const $ = (s) => el.querySelector(s), ta = $("textarea"), pre = $(".dj-code pre"), gut = $(".dj-gut"), box = $(".dj-ed"), list = $(".dj-pop"), bar = $(".dj-tabs");
    function tabs() {
      const all = [...Object.keys(files).map(f => [f, 0]), ...Object.keys(ro).map(f => [f, 1])]; bar.hidden = o.tabs === false && all.length < 2;
      bar.innerHTML = all.map(([f, r]) => `<button role="tab" aria-selected="${f === cur}" class="${f === cur ? "on" : ""}" data-f="${esc(f)}">${r ? "🔒 " : ""}${esc(f)}${(marks[f] || []).length ? " ●" : ""}</button>`).join("");
      bar.querySelectorAll("[data-f]").forEach(b => { b.onclick = () => open(b.dataset.f); });
    }
    function open(f) { if (f) cur = f; if (!(cur in files) && !(cur in ro)) cur = Object.keys(files)[0]; hide(); tabs(); ta.value = cur in files ? files[cur] : ro[cur]; ta.readOnly = !(cur in files); box.classList.toggle("ro", ta.readOnly); paint(); box.scrollTop = 0; box.scrollLeft = 0; }
    function paint() {
      const v = ta.value, m = marks[cur] || []; pre.innerHTML = hl(v, cur) + "\n ";
      gut.innerHTML = v.split("\n").map((_, i) => { const e = m.find(d => d.line === i + 1); return e ? `<b title="${esc(e.message)}">${i + 1}</b>` : i + 1; }).join("\n");
    }
    let cw = 0; const charW = () => { if (!cw) { const s = document.createElement("span"); s.textContent = "0".repeat(50); s.style.cssText = "position:absolute;visibility:hidden;white-space:pre"; pre.appendChild(s); cw = s.getBoundingClientRect().width / 50 || 8.2; s.remove(); } return cw; };
    function caret() { const a = ta.value.slice(0, ta.selectionStart), ln = a.split("\n"), last = ln[ln.length - 1].replace(/\t/g, "    "), lh = parseFloat(getComputedStyle(ta).lineHeight); return { y: (ln.length - 1) * lh + 10, x: last.length * charW(), lh }; }
    function see() { // keep the caret visible: the wrapper scrolls, not the textarea
      const { x, y, lh } = caret(); if (y < box.scrollTop) box.scrollTop = y - lh; else if (y + lh * 2 > box.scrollTop + box.clientHeight) box.scrollTop = y + lh * 2 - box.clientHeight;
      const view = box.clientWidth - gut.offsetWidth - 30; if (x < box.scrollLeft) box.scrollLeft = Math.max(0, x - 40); else if (x > box.scrollLeft + view) box.scrollLeft = x - view;
    }
    const ins = (a, b, s, sa, sb) => { ta.setSelectionRange(a, b); let ok = false; try { ok = s ? document.execCommand("insertText", false, s) : document.execCommand("delete"); } catch (e) { ok = false; } if (!ok) { ta.setRangeText(s, a, b, "end"); ta.dispatchEvent(new Event("input")); } if (sa != null) ta.setSelectionRange(sa, sb == null ? sa : sb); };
    // ----- completion popup: Tab accepts, the arrows choose, Escape closes. Enter always makes a new line.
    function hide() { pop = null; list.hidden = true; }
    function suggest(force) {
      const a = ta.selectionStart, before = ta.value.slice(0, a), m = before.match(/[$A-Za-z_][\w$.]*$/), line = before.slice(before.lastIndexOf("\n") + 1);
      if (ta.readOnly || !m || /[\w$]/.test(ta.value[a] || "") || (!force && m[0].length < 2) || /^\s*(\/\/|#|--)/.test(line)) return hide();
      const w = m[0], low = w.toLowerCase(), tail = w.includes(".") ? w.slice(w.lastIndexOf(".") + 1) : "", hits = [], sql = lang(cur) === "sql", all = words(Object.assign({}, ro, files, o.known), cur, o.names);
      for (const x of all) { const y = x.toLowerCase(); if (y.startsWith(low) && x !== w) hits.push([x, w.length]); else if (tail.length > 1 && !x.includes(".") && y.startsWith(tail.toLowerCase()) && x !== tail) hits.push([x, tail.length]); }
      if (!hits.length) return hide();
      hits.sort((p, q) => p[0].length - q[0].length || (p[0] < q[0] ? -1 : 1)); pop = { items: hits.slice(0, 7), i: 0 }; const isLow = sql && w === low; pop.items.forEach(h => { if (isLow && h[0] === h[0].toUpperCase()) h[0] = h[0].toLowerCase(); });
      draw(); const c = caret(); list.style.left = c.x + 8 + "px"; list.hidden = false; const h = list.offsetHeight, below = c.y + c.lh + 2; list.style.top = (below + h > box.scrollTop + box.clientHeight && c.y - h - 2 > box.scrollTop ? c.y - h - 2 : below) + "px";
    }
    function draw() { list.innerHTML = pop.items.map((h, i) => `<li class="${i === pop.i ? "on" : ""}" data-i="${i}">${esc(h[0])}</li>`).join("") + `<li class="hint">Tab</li>`; list.querySelectorAll("[data-i]").forEach(n => { n.onmousedown = (e) => { e.preventDefault(); pop.i = +n.dataset.i; accept(); }; }); }
    function accept() { const [w, n] = pop.items[pop.i], a = ta.selectionStart; hide(); quiet = true; ins(a - n, a, w); quiet = false; }
    let quiet = false, leave = false;
    ta.oninput = (e) => { if (ta.readOnly) return; files[cur] = ta.value; if (marks[cur]) { delete marks[cur]; tabs(); } if (o.onChange) o.onChange(files); paint(); see(); if (!quiet && e && e.inputType === "insertText") suggest(); else hide(); };
    ta.onclick = () => { hide(); see(); }; ta.onkeyup = (e) => { if (/^(Arrow|Home|End|Page)/.test(e.key)) see(); }; ta.onblur = hide;
    ta.onkeydown = (e) => {
      const v = ta.value, a = ta.selectionStart, b = ta.selectionEnd, ctrl = e.ctrlKey || e.metaKey, l = lang(cur), unit = l === "go" ? "\t" : /python|csharp/.test(l) ? "    " : "  ", cm = /go|csharp|bicep|js/.test(l) ? "//" : l === "sql" ? "--" : "#";
      if (ctrl && (e.key === "Enter" || e.key.toLowerCase() === "s")) { e.preventDefault(); hide(); if (o.onRun) o.onRun(); return; }
      if (ctrl && e.code === "Space") { e.preventDefault(); suggest(true); return; }
      if (pop) {
        if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); accept(); return; } if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); hide(); return; }
        if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); pop.i = (pop.i + (e.key === "ArrowDown" ? 1 : pop.items.length - 1)) % pop.items.length; draw(); return; } if (/^(Arrow|Enter|Home|End)/.test(e.key)) hide();
      }
      if (e.key === "Escape") { leave = true; return; } if (e.key !== "Tab") leave = false;
      if (ta.readOnly) return;
      const s0 = v.lastIndexOf("\n", a - 1) + 1; let e0 = v.indexOf("\n", b > a && v[b - 1] === "\n" ? b - 1 : b); if (e0 < 0) e0 = v.length;
      const lines = v.slice(s0, e0).split("\n"), put = (n) => { const j = n.join("\n"); ins(s0, e0, j, a === b ? Math.max(s0, a + j.length - (e0 - s0)) : s0, a === b ? undefined : s0 + j.length); };
      if (e.key === "Tab" && !leave) { e.preventDefault(); if (a === b && !e.shiftKey) ins(a, b, unit); else put(lines.map(x => e.shiftKey ? (x.startsWith(unit) ? x.slice(unit.length) : x.replace(/^\s{1,2}/, "")) : x && unit + x)); }
      else if (e.key === "Enter" && !ctrl) { e.preventDefault(); const line = v.slice(s0, a), ind = line.match(/^\s*/)[0], opn = /[{([]\s*$/.test(line) || (/python|yaml/.test(l) && /:\s*$/.test(line)); const close = opn && /^[})\]]/.test(v.slice(b)); ins(a, b, "\n" + ind + (opn ? unit : "") + (close ? "\n" + ind : ""), a + 1 + ind.length + (opn ? unit.length : 0)); }
      else if (ctrl && (e.key === "/" || e.code === "Slash")) { e.preventDefault(); const on = lines.filter(x => x.trim()).every(x => x.trim().startsWith(cm)); put(lines.map(x => !x.trim() ? x : on ? x.replace(cm + " ", "").replace(cm, "") : x.replace(/^(\s*)/, "$1" + cm + " "))); }
      else if (!ctrl && !e.altKey && PAIR[e.key] && (a !== b || /^(\s|[)\]};,]|$)/.test(v.slice(b, b + 1)))) { e.preventDefault(); ins(a, b, e.key + v.slice(a, b) + PAIR[e.key], a + 1, b + 1); hide(); }
      else if (/^[)\]}]$/.test(e.key) && a === b && v[a] === e.key) { e.preventDefault(); ta.setSelectionRange(a + 1, a + 1); }
      else if (e.key === "Backspace" && a === b && PAIR[v[a - 1]] && v[a] === PAIR[v[a - 1]]) { e.preventDefault(); ins(a - 1, a + 1, ""); }
    };
    open();
    return { files, open, focus: () => ta.focus(), current: () => cur, marks(diags) { marks = {}; (diags || []).forEach(d => { if (d.line) { const f = d.file in files || d.file in ro ? d.file : Object.keys(files)[0]; (marks[f] = marks[f] || []).push(d); } }); tabs(); paint(); }, set(n) { Object.keys(files).forEach(f => { delete files[f]; }); Object.assign(files, n); marks = {}; open(); } };
  }

  // ---------- #/code ----------
  const store = { get: (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or private */ } } };
  const outHtml = (r) => `<pre dir="ltr" class="dj-out${r.ok ? "" : " bad"}">${esc(r.out)}</pre>`;
  function page(app, id) {
    const l = langOf(id) || langOf(store.get("code-lang")) || LANGS[0]; store.set("code-lang", l.id); const X = (I.codeExamples || {})[l.id] || { list: [] }, key = "code-draft:" + l.id; let gone = false, mine = false;
    const first = X.list[0] ? { [l.file]: X.list[0].code } : { [l.file]: "" }, files = Object.assign({}, store.get(key) || first), ro = X.setup ? { [l.kind === "mongo" ? "setup.js" : "setup.sql"]: X.setup } : {};
    app.innerHTML = `<h1>⌨ ${tx("Code editor", "עורך קוד")}</h1>
      <div class="ce-langs">${LANGS.map(x => `<a class="${x.id === l.id ? "on" : ""}" href="#/code/${x.id}"${x.id === l.id ? ' aria-current="page"' : ""}>${x.icon} <span>${esc(x.name)}</span></a>`).join("")}</div>
      <p class="muted">${esc(L(l.tool))}${X.setup ? " " + tx("Sample data is ready: see the setup tab.", "נתונים לדוגמה כבר מוכנים: ראה בלשונית setup.") : ""}</p>
      ${X.list.length ? `<div class="ce-ex"><span class="muted small">${tx("Examples", "דוגמאות")}:</span>${X.list.map((x, i) => `<button class="chip" data-x="${i}">${esc(L(x.t))}</button>`).join("")}</div>` : ""}
      <div class="ce-main"><div class="ce-ed"></div><div class="row dj-bar"><button class="btn primary" data-run>▶ ${tx("Run", "הרץ")}</button><span class="muted small dj-status" aria-live="polite"></span><span class="spacer"></span><span class="muted small ce-keys">${tx("Ctrl+Enter runs, Tab completes", "הרצה עם Ctrl+Enter, השלמה עם Tab")}</span></div><div class="dj-res" aria-live="polite"></div></div>`;
    const $ = (s) => app.querySelector(s), out = $(".dj-res"), row = $(".ce-langs"), on = row.querySelector(".on"); if (row.scrollWidth > row.clientWidth) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - 20; // phones: the list is one scrolling row
    const go = () => work({ kind: l.kind, mb: l.mb, label: tx("Running…", "מריץ…"), status: $(".dj-status"), out, buttons: () => app.querySelectorAll("[data-run]"), gone: () => gone }, async () => { mine = true; try { const r = await run(l.id, files, X.setup); if (gone) return; ed.marks(r.diags); out.innerHTML = outHtml(r); } finally { mine = false; } });
    const ed = mount($(".ce-ed"), { files, ro, names: l.kind === "mongo" ? "mongo" : null, onChange: (f) => store.set(key, f), onRun: go });
    $("[data-run]").onclick = go;
    app.querySelectorAll("[data-x]").forEach(b => { b.onclick = () => { ed.set({ [l.file]: X.list[+b.dataset.x].code }); store.set(key, files); out.innerHTML = ""; go(); }; });
    return () => { gone = true; if (mine) kill("stopped"); };
  }

  // ---------- samples in lessons ----------
  const hash = (s) => { let h = 0x811c9dc5; for (const c of s.trim()) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  // the language of a sample that is known to run, or null
  const runnable = (text) => location.protocol === "file:" ? null : langOf((I.runnable || {})[hash(text)]) || null;
  function inline(box, text) { // turns a code box of a lesson into a small editor, and runs it
    const l = runnable(text), files = { [l.file]: text.replace(/\s+$/, "") }; box.innerHTML = `<div class="ce-ed"></div><div class="row dj-bar"><button class="btn primary small" data-run>▶ ${tx("Run", "הרץ")}</button><button class="btn small" data-back>↺ ${tx("Original", "המקור")}</button><a class="btn small" href="#/code/${l.id}" data-full>${tx("Open in the editor", "פתח בעורך")}</a><span class="muted small dj-status" aria-live="polite"></span></div><div class="dj-res" aria-live="polite"></div>`;
    box.className = "codebox live"; const $ = (s) => box.querySelector(s), out = $(".dj-res");
    const go = () => work({ kind: l.kind, mb: l.mb, label: tx("Running…", "מריץ…"), status: $(".dj-status"), out, buttons: () => box.querySelectorAll("[data-run]"), gone: () => !box.isConnected }, async () => { const r = await run(l.id, files); ed.marks(r.diags); out.innerHTML = outHtml(r); out.scrollIntoView({ block: "nearest", behavior: "smooth" }); });
    const ed = mount($(".ce-ed"), { files, tabs: false, names: l.kind === "mongo" ? "mongo" : null, onRun: go });
    $("[data-run]").onclick = go; $("[data-back]").onclick = () => { ed.set({ [l.file]: text.replace(/\s+$/, "") }); out.innerHTML = ""; }; $("[data-full]").onclick = () => store.set("code-draft:" + l.id, files); go();
  }

  I.editor = { init(ctx) { C = ctx; }, LANGS, call, kill, work, run, hl, lang, mount, render: (app, a) => { app.classList.add("dj-wide"); const end = page(app, a[0]); return () => { app.classList.remove("dj-wide"); end(); }; }, runnable, inline, hash };
})();
