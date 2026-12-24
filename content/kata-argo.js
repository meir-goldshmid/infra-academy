/* Dojo katas: Argo CD and Argo Rollouts. Checked against the real CRD schemas; ApplicationSet generators are rendered. Format: CONTENT_SCHEMA.md, "Katas". */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.katas = INFRA.katas || [];
{ // the block keeps these helpers out of the page's global scope
// "5m", "1h30m", "300" or 300 -> seconds
const secs = (d) => d == null ? null : /^\d+$/.test(String(d)) ? +d : [...String(d).matchAll(/([\d.]+)(ms|h|m|s)/g)].reduce((a, m) => a + m[1] * { ms: 0.001, s: 1, m: 60, h: 3600 }[m[2]], 0);
// Argo CD glob: with sep, * stops at it and ** does not
const glob = (p, s, sep) => new RegExp("^" + String(p).replace(/[.+^$()|\\]/g, "\\$&").replace(/\{([^}]*)\}/g, (_, x) => "(?:" + x.split(",").join("|") + ")").replace(/\*\*|\*|\?/g, (x) => x === "?" ? "." : x === "*" && sep ? `[^${sep}]*` : ".*") + "$").test(s);
const repo = (u) => String(u).trim().toLowerCase().replace(/\/$/, "").replace(/\.git$/, "");
const src1 = (T, a) => { const l = a.spec.sources || (a.spec.source ? [a.spec.source] : []); if (l.length !== 1) T.fail(`${a.metadata.name}: expected one source, found ${l.length}`); return l[0]; };
const one = async (T, kind, name, file) => T.get(T.valid(await T.k8s(file ? { [file]: T.src(file) } : undefined)), kind, name);
// Would this AppProject allow it? The same rules as Argo CD.
const proj = {
  repo: (p, u) => { const l = p.spec.sourceRepos || [], hit = (x) => x === "*" || glob(repo(x), repo(u), "/"); return l.some(x => x[0] !== "!" && hit(x)) && !l.some(x => x[0] === "!" && hit(x.slice(1))); },
  dest: (p, server, ns, name) => {
    const l = p.spec.destinations || [], m = (x, v) => glob(x, v), cl = (d) => d.server ? m(d.server, server) : !!d.name && m(d.name, name || "in-cluster");
    if (l.some(d => (/^!/.test(d.server || "") && m(d.server.slice(1), server) && m(d.namespace || "", ns)) || (/^!/.test(d.namespace || "") && cl(d) && m(d.namespace.slice(1), ns)))) return false;
    return l.some(d => !/^!/.test((d.server || "") + (d.namespace || "")) && !/^!/.test(d.namespace || "") && cl(d) && m(d.namespace || "", ns));
  },
  kind: (p, group, kind, namespaced, name) => {
    const s = p.spec, hit = (l) => (l || []).some(x => glob(x.group, group) && glob(x.kind, kind) && (!x.name || name == null || glob(x.name, name)));
    return namespaced ? (s.namespaceResourceWhitelist == null || hit(s.namespaceResourceWhitelist)) && !hit(s.namespaceResourceBlacklist) : hit(s.clusterResourceWhitelist) && !hit(s.clusterResourceBlacklist);
  },
  can: (T, p, role, action, app) => {
    const r = (p.spec.roles || []).find(x => x.name === role); if (!r) T.fail(`no role named ${role} in the project (found: ${(p.spec.roles || []).map(x => x.name).join(", ") || "none"})`);
    let yes = false, no = false;
    for (const line of r.policies || []) {
      const f = line.split(",").map(x => x.trim()), sub = `proj:${p.metadata.name}:${role}`;
      if (f.length !== 6 || f[0] !== "p" || !/^(allow|deny)$/.test(f[5])) T.fail(`invalid policy ${JSON.stringify(line)}: the form is "p, proj:<project>:<role>, applications, <action>, <project>/<app>, allow"`);
      if (f[1] !== sub) T.fail(`invalid policy ${JSON.stringify(line)}: the subject must be ${sub}`);
      if (!f[4].startsWith(p.metadata.name + "/")) T.fail(`invalid policy ${JSON.stringify(line)}: the object must start with ${p.metadata.name}/`);
      if (glob(f[2], "applications") && glob(f[3], action) && glob(f[4], app)) f[5] === "allow" ? yes = true : no = true;
    }
    return yes && !no;
  }
};
const AN = "argocd.argoproj.io/", PHASES = ["PreSync", "Sync", "PostSync"], KINDS = ["Namespace", "ServiceAccount", "Secret", "ConfigMap", "Service", "Deployment", "Rollout", "Job"];
// where Argo CD puts a resource in a sync: [phase, wave, kind order]
const syncPos = (T, o) => {
  const a = o.metadata.annotations || {}, hook = a[AN + "hook"], w = a[AN + "sync-wave"] || "0", id = `${o.kind}/${o.metadata.name}`;
  if (hook && !PHASES.includes(hook)) T.fail(`${id}: hook ${JSON.stringify(hook)} does not run in a normal sync; expected PreSync, Sync or PostSync`);
  if (!/^[+-]?\d+$/.test(w)) T.fail(`${id}: sync-wave ${JSON.stringify(w)} is not a whole number, so Argo CD uses wave 0`);
  return { id, hook, phase: PHASES.indexOf(hook || "Sync"), wave: +w, kind: KINDS.indexOf(o.kind), text: `${hook || "Sync"} wave ${+w}` };
};
// jq path expressions and JSON pointers -> a copy of the object without the ignored fields
const cut = (T, obj, rule) => {
  const root = JSON.parse(JSON.stringify(obj)), dead = [];
  const kids = (v) => v && typeof v === "object" ? Object.keys(v).map(k => ({ v: v[k], p: v, k })) : [];
  const walk = (refs, s, q) => {
    s = s.trim(); if (s === ".") return refs;
    while (s) {
      let m;
      if ((m = s.match(/^\.?\[\s*\]\??/))) refs = refs.flatMap(r => kids(r.v));
      else if ((m = s.match(/^\.?\[\s*(\d+)\s*\]\??/)) || (m = s.match(/^\.?\[\s*"([^"]*)"\s*\]\??/)) || (m = s.match(/^\."([^"]*)"\??/)) || (m = s.match(/^\.([A-Za-z_][\w]*)\??/))) refs = refs.map(r => ({ v: r.v == null ? undefined : r.v[m[1]], p: r.v, k: m[1] }));
      else T.fail(`this checker can't read the jq path ${JSON.stringify(q)}; use names, [], [0] and select(.name == "x")`);
      s = s.slice(m[0].length).trim();
    }
    return refs;
  };
  for (const q of rule.jqPathExpressions || []) {
    let refs = [{ v: root }];
    for (const part of q.split("|").map(x => x.trim())) {
      const m = part.match(/^select\(\s*(\.[^=!]+?)\s*(==|!=)\s*"([^"]*)"\s*\)$/);
      refs = m ? refs.filter(r => ((walk([r], m[1], q)[0] || {}).v === m[3]) === (m[2] === "==")) : walk(refs, part, q);
    }
    dead.push(...refs);
  }
  for (const ptr of rule.jsonPointers || []) { if (ptr[0] !== "/") T.fail(`${JSON.stringify(ptr)} is not a JSON pointer; it must start with /`); let r = { v: root }; for (const k of ptr.slice(1).split("/").map(x => x.replace(/~1/g, "/").replace(/~0/g, "~"))) r = { v: r.v == null ? undefined : r.v[k], p: r.v, k }; dead.push(r); }
  for (const r of dead) if (r.p && typeof r.p === "object" && r.k in r.p) delete r.p[r.k];
  return root;
};
const ignored = (T, app, obj) => (app.spec.ignoreDifferences || []).reduce((o, r) => {
  const [g] = obj.apiVersion.includes("/") ? obj.apiVersion.split("/") : [""], m = obj.metadata;
  return glob(r.group || "", g) && glob(r.kind, obj.kind) && (!r.name || r.name === m.name) && (!r.namespace || r.namespace === m.namespace) ? cut(T, o, r) : o;
}, obj);
// The canary steps as [weight, seconds] pairs; Infinity waits for a person
const canary = (steps) => { const out = []; let w = 0; for (const s of steps || []) { if (s.setWeight != null) { w = s.setWeight; out.push([w, 0]); } if (s.pause) { if (!out.length) out.push([0, 0]); const d = secs(s.pause.duration); out[out.length - 1][1] += d ? d : Infinity; } } return out; };
const human = (l) => l.map(([w, s]) => `${w}% ${s === Infinity ? "until a person promotes" : "for " + s / 60 + "m"}`).join(", ") || "no steps";
// expr-lang, as far as analysis conditions need it. A bad index or a missing value is an error, like in Rollouts.
const expr = (src) => {
  const toks = [...src.matchAll(/\s+|(\d+\.?\d*(?:[eE][+-]?\d+)?|\.\d+)|("[^"]*"|'[^']*')|([A-Za-z_]\w*)|(\?\?|\|\||&&|[<>=!]=|[-+*/%<>!?:()[\]{},.#])|(.)/g)].filter(m => m[0].trim()); let i = 0;
  const bad = (m) => { throw new Error(m); }, pk = () => toks[i] && toks[i][0], eat = (...x) => x.includes(pk()) && !(toks[i][2]) ? toks[i++][0] : null, need = (x) => eat(x) || bad(`expected ${x} and found ${pk() || "the end"} in: ${src}`);
  const num = (v) => typeof v === "number" ? v : bad("not a number: " + JSON.stringify(v)), bool = (v) => typeof v === "boolean" ? v : bad("not a boolean: " + JSON.stringify(v)), arr = (v) => Array.isArray(v) ? v : bad("not a list: " + JSON.stringify(v));
  const bin = (next, ops) => () => { let a = next(), o; while ((o = eat(...Object.keys(ops)))) { const l = a, r = next(), f = ops[o]; a = (e) => f(l, r, e); } return a; };
  const list = (end) => { const l = []; while (!eat(end)) { l.push(tern()); if (pk() !== end) need(","); } return l; };
  const FN = { len: (v) => typeof v === "string" || Array.isArray(v) ? v.length : bad("len needs a list"), isNaN: (v) => Number.isNaN(num(v)), isInf: (v) => Math.abs(num(v)) === Infinity, isNil: (v) => v == null, asFloat: (v) => +v, asInt: (v) => Math.trunc(+v), default: (v, d) => v == null ? d : v, sum: (v) => arr(v).reduce((a, b) => a + b, 0), max: (v) => Math.max(...arr(v)), min: (v) => Math.min(...arr(v)), first: (v) => arr(v)[0], last: (v) => arr(v)[v.length - 1] };
  const PRED = { all: "every", any: "some", filter: "filter", none: (l, f) => !l.some(f), count: (l, f) => l.filter(f).length, one: (l, f) => l.filter(f).length === 1 };
  const prim = () => {
    const t = toks[i++]; if (!t) bad("the condition ends too early: " + src);
    if (t[1]) return () => +t[0]; if (t[2]) return () => t[0].slice(1, -1);
    if (t[0] === "(") { const e = tern(); need(")"); return e; }
    if (t[0] === "[") { const l = list("]"); return (e) => l.map(f => f(e)); }
    if (t[0] === "#") return (e) => e["#"];
    if (t[3]) {
      if (t[0] === "true" || t[0] === "false") return () => t[0] === "true"; if (t[0] === "nil") return () => null; if (t[0] === "result") return (e) => e.result;
      if (PRED[t[0]] && eat("(")) { const l = tern(), k = PRED[t[0]]; need(","); const br = eat("{"), f = tern(); if (br) need("}"); need(")"); return (e) => { const g = (x) => bool(f(Object.assign({}, e, { "#": x }))), a = arr(l(e)); return typeof k === "string" ? a[k](g) : k(a, g); }; }
      if (FN[t[0]] && eat("(")) { const l = list(")"); return (e) => FN[t[0]](...l.map(f => f(e))); }
    }
    return bad(`unknown name or symbol ${t[0]} in: ${src}`);
  };
  const post = () => { let a = prim(); while (eat("[")) { const l = a, x = tern(); need("]"); a = (e) => { const v = arr(l(e)), n = x(e), k = n < 0 ? v.length + n : n; return k in v ? v[k] : bad(`index out of range: ${n} (list length is ${v.length})`); }; } return a; };
  const un = () => { if (eat("!", "not")) { const f = un(); return (e) => !bool(f(e)); } if (eat("-")) { const f = un(); return (e) => -num(f(e)); } return post(); };
  const mul = bin(un, { "*": (a, b, e) => num(a(e)) * num(b(e)), "/": (a, b, e) => num(a(e)) / num(b(e)), "%": (a, b, e) => num(a(e)) % num(b(e)) });
  const add = bin(mul, { "+": (a, b, e) => num(a(e)) + num(b(e)), "-": (a, b, e) => num(a(e)) - num(b(e)) });
  const cmp = bin(add, { "<=": (a, b, e) => num(a(e)) <= num(b(e)), ">=": (a, b, e) => num(a(e)) >= num(b(e)), "<": (a, b, e) => num(a(e)) < num(b(e)), ">": (a, b, e) => num(a(e)) > num(b(e)), "==": (a, b, e) => a(e) === b(e), "!=": (a, b, e) => a(e) !== b(e) });
  const and = bin(cmp, { "&&": (a, b, e) => bool(a(e)) && bool(b(e)), "and": (a, b, e) => bool(a(e)) && bool(b(e)) }), or = bin(and, { "||": (a, b, e) => bool(a(e)) || bool(b(e)), "or": (a, b, e) => bool(a(e)) || bool(b(e)) }), co = bin(or, { "??": (a, b, e) => { const v = a(e); return v == null ? b(e) : v; } });
  function tern() { const c = co(); if (!eat("?")) return c; const a = tern(); need(":"); const b = tern(); return (e) => bool(c(e)) ? a(e) : b(e); }
  const f = tern(); if (toks[i]) bad(`unexpected ${pk()} in: ${src}`);
  return (result) => bool(f({ result }));
};
// one measurement, then a whole AnalysisRun metric, as the Rollouts controller decides them
const measure = (m, v) => {
  try {
    const s = m.successCondition ? expr(m.successCondition)(v) : null, f = m.failureCondition ? expr(m.failureCondition)(v) : null;
    if (s == null && f == null) return "Successful";
    return (f == null ? !s : f) ? "Failed" : (s == null ? !f : s) ? "Successful" : "Inconclusive";
  } catch (e) { return "Error: " + e.message; }
};
const analyse = (m, values) => {
  const lim = (k, d) => m[k] == null ? d : +m[k]; let failed = 0, inc = 0, err = 0, okRow = 0, n = 0;
  for (const v of values) {
    const p = measure(m, v); n++;
    if (p === "Failed") failed++; if (p === "Inconclusive") inc++; err = p.startsWith("Error") ? err + 1 : 0; okRow = p === "Successful" ? okRow + 1 : 0;
    let r = ""; const fl = lim("failureLimit", 0);
    if (fl >= 0 && failed > fl) r = "Failed"; if (inc > lim("inconclusiveLimit", 0)) r = "Inconclusive"; if (err > lim("consecutiveErrorLimit", 4)) r = "Error";
    if (!r && ((lim("consecutiveSuccessLimit", 0) > 0 && okRow >= lim("consecutiveSuccessLimit", 0)) || (lim("count", m.interval ? 0 : 1) > 0 && n >= lim("count", m.interval ? 0 : 1)))) r = "Successful";
    if (r) return { phase: r, after: n };
  }
  return { phase: "Running", after: n };
};
const metric = (T, t, name) => { const l = t.spec.metrics || [], m = l.find(x => x.name === name); if (!m || l.length !== 1) T.fail(`the template ${t.metadata.name} must have exactly one metric, named ${name} (found: ${l.map(x => x.name).join(", ") || "none"})`); return m; };
// {{args.x}} with the values the Rollout passes, then the defaults of the template
const fill = (T, t, analysis, text) => String(text).replace(/\{\{\s*args\.([\w-]+)\s*\}\}/g, (_, n) => {
  const d = (t.spec.args || []).find(a => a.name === n); if (!d) T.fail(`{{args.${n}}} is used but ${t.metadata.name} does not declare the argument ${n}`);
  const g = ((analysis && analysis.args) || []).find(a => a.name === n), v = g && g.value != null ? g.value : d.value; if (v == null) T.fail(`the argument ${n} of ${t.metadata.name} has no value: the Rollout must pass it`); return v;
});
// render the chart of app.yaml like Argo CD: valueFiles < valuesObject (or values) < parameters
const helmApp = async (T) => {
  const a = await one(T, "Application", "api-prod", "app.yaml"), s = src1(T, a), h = s.helm || {}, dir = String(s.path || "").replace(/^\.\/|\/$/g, ""), files = Object.assign({}, T.files), values = [];
  if (!files[dir + "/Chart.yaml"]) T.fail(`there is no chart in the folder ${dir || "(empty path)"}; the chart is in charts/api`);
  for (const f of h.valueFiles || []) { const p = f[0] === "/" ? f.slice(1) : `${dir}/${f.replace(/^\.\//, "")}`; if (files[p] != null) values.push(p); else if (!h.ignoreMissingValueFiles) T.fail(`helm template failed: open ${p}: no such file or directory`); }
  if (h.values && !h.valuesObject) { files["argo-values.yaml"] = h.values; values.push("argo-values.yaml"); }
  return T.helm({ dir, files, values, valuesObject: h.valuesObject, set: (h.parameters || []).map(p => `${p.name}=${p.value}`), release: h.releaseName || a.metadata.name, namespace: a.spec.destination.namespace });
};
// live objects for the drift kata
const dep = (name, replicas) => ({ apiVersion: "apps/v1", kind: "Deployment", metadata: { name, namespace: "web" }, spec: { replicas, selector: { matchLabels: { app: name } }, template: { metadata: { labels: { app: name } }, spec: { containers: [{ name, image: `registry.example.com/shop/${name}:2.4.1` }] } } } });
const hook = (name, n) => ({ apiVersion: "admissionregistration.k8s.io/v1", kind: "MutatingWebhookConfiguration", metadata: { name }, webhooks: Array.from({ length: n }, (_, i) => ({ name: `w${i}.injector.example.com`, failurePolicy: "Fail", clientConfig: { caBundle: "LS0tLS1CRUdJTi", service: { name: "injector", namespace: "web", path: "/w" + i } } })) });
const matrix = (T, o) => T.appset("appset.yaml", Object.assign({ clusters: JSON.parse(T.src("clusters.json")), dirs: JSON.parse(T.src("repo-dirs.json")) }, o));
const OLD_WEB = `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 25%, maxUnavailable: 0 }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.4.1
          ports:
            - { name: http, containerPort: 8080 }
          readinessProbe:
            httpGet: { path: /healthz, port: http }
          resources:
            requests: { cpu: 200m, memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  selector: { app: web }
  ports:
    - { name: http, port: 80, targetPort: http }
`; // what the canary kata starts from
const SEQ = [Array(12).fill([0.001]), [[0.001], [0.2], [0.001], [0.001]], [[0.001], [0.2], [0.001], [0.2]], Array(5).fill([NaN]), [[], [NaN], [], [NaN], [], []]];
const bg = (T, r) => { const b = (T.get(r, "Rollout", "web").spec.strategy || {}).blueGreen; if (!b) T.fail("the Rollout has no blueGreen strategy"); return b; };
const smokeJob = (T, r) => { const m = metric(T, T.get(r, "AnalysisTemplate", "smoke"), "smoke"); if (!m.provider.job) T.fail("the metric smoke no longer uses the job provider"); if ((m.count || 1) > 1) T.fail(`count is ${m.count}, so the smoke test runs more than once`); return m.provider.job.spec; };
// RollingSync: which Applications change together, and in what order
const rolling = (T, clusters) => T.appset("appset.yaml", { clusters: clusters || JSON.parse(T.src("clusters.json")) });
const stepsOf = (T, r) => { const s = T.get(r, "ApplicationSet").spec.strategy || {}; if (s.type !== "RollingSync") T.fail(`strategy.type is ${s.type || "not set"}; expected RollingSync`); return (s.rollingSync || {}).steps || []; };
const inStep = (s, a) => (s.matchExpressions || []).every(e => { const v = (a.metadata.labels || {})[e.key]; return e.operator === "In" ? (e.values || []).includes(v) : e.operator === "NotIn" && !(e.values || []).includes(v); });
const stray = (T, r) => T.all(r, "Application").filter(a => !stepsOf(T, r).some(s => inStep(s, a) && ![0, "0", "0%"].includes(s.maxUpdate))).map(a => a.metadata.name);
const waves = (T, r) => stepsOf(T, r).flatMap(s => { const l = T.all(r, "Application").filter(a => inStep(s, a)).map(a => a.metadata.name.replace(/^ingress-/, "")).sort(), m = s.maxUpdate, n = m == null ? l.length : /%$/.test(m) ? Math.max(1, Math.floor(l.length * parseInt(m) / 100)) : Math.max(0, +m), out = []; if (n) for (let i = 0; i < l.length; i += n) out.push(l.slice(i, i + n)); return out; });
INFRA.katas.push(
{
  id: "argo-first-app", track: "argo", level: 1, kind: "write", minutes: 10,
  title: { en: "Your first Application: from a git folder to a namespace", he: "ה-Application הראשון שלך: מתיקייה ב-git אל namespace" },
  why: { en: "An Application is the only link between git and the cluster. If one field is wrong, Argo CD deploys the wrong folder or puts it in the wrong place.", he: "ה-Application הוא החיבור היחיד בין git ל-cluster. מספיק ששדה אחד שגוי, ו-Argo CD פורס את התיקייה הלא נכונה או שם אותה במקום הלא נכון." },
  learn: {
    en: `<p>An Application answers two questions: <b>what</b> to deploy (<code>source</code>) and <b>where</b> (<code>destination</code>). It is itself a Kubernetes object, and it lives in the namespace of Argo CD, normally <code>argocd</code>.</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: billing
  namespace: argocd          # where the Application object lives
spec:
  project: finance
  source:
    repoURL: https://git.example.com/finance/config.git
    targetRevision: v1.4.0   # a branch, a tag or a commit
    path: envs/staging       # the folder inside the repository
  destination:
    server: https://eu.example.com   # the API server of the cluster
    namespace: billing       # where the pods will run</pre>
<p>The cluster that Argo CD itself runs in is always registered as <code>https://kubernetes.default.svc</code>, with the name <code>in-cluster</code>. Use <code>destination.server</code> or <code>destination.name</code>, not both.</p>`,
    he: `<p>ה-Application עונה על שתי שאלות: <b>מה</b> לפרוס (<code>source</code>) ו<b>איפה</b> (<code>destination</code>). הוא עצמו אובייקט של Kubernetes, והוא יושב ב-namespace של Argo CD, בדרך כלל <code>argocd</code>.</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: billing
  namespace: argocd          # where the Application object lives
spec:
  project: finance
  source:
    repoURL: https://git.example.com/finance/config.git
    targetRevision: v1.4.0   # a branch, a tag or a commit
    path: envs/staging       # the folder inside the repository
  destination:
    server: https://eu.example.com   # the API server of the cluster
    namespace: billing       # where the pods will run</pre>
<p>ה-cluster ש-Argo CD עצמו רץ בו תמיד רשום בכתובת <code>https://kubernetes.default.svc</code>, בשם <code>in-cluster</code>. משתמשים ב-<code>destination.server</code> או ב-<code>destination.name</code>, לא בשניהם.</p>`
  },
  task: {
    en: `<p>Finish <code>app.yaml</code>. The repository is described in <code>repo.txt</code>.</p><ul><li>the Application is called <code>web</code> and lives in the namespace <code>argocd</code>;</li><li>it belongs to the project <code>shop</code>;</li><li>it deploys the <b>dev</b> overlay of the repository, from the branch <code>main</code>;</li><li>it deploys to the cluster that Argo CD runs in, into the namespace <code>web</code>.</li></ul>`,
    he: `<p>השלם את <code>app.yaml</code>. ה-repository מתואר ב-<code>repo.txt</code>.</p><ul><li>ל-Application קוראים <code>web</code>, והוא יושב ב-namespace <code>argocd</code>.</li><li>הוא שייך לפרויקט <code>shop</code>.</li><li>הוא פורס את ה-overlay של <b>dev</b> מתוך ה-repository, מה-branch <code>main</code>.</li><li>הוא פורס ל-cluster ש-Argo CD רץ בו, לתוך ה-namespace <code>web</code>.</li></ul>`
  },
  files: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: web
spec:
  project: default
  source:
    repoURL: https://git.example.com/shop/web-config.git
    path: .
` },
  given: { "repo.txt": `https://git.example.com/shop/web-config.git   (branch: main)

base/
  deployment.yaml
  service.yaml
  kustomization.yaml
overlays/
  dev/kustomization.yaml
  prod/kustomization.yaml
` },
  checks: [
    { t: { en: "The API server accepts the Application", he: "ה-API server מקבל את ה-Application" }, run: async (T) => { await one(T, "Application", "web"); } },
    { t: { en: "It lives where Argo CD looks for it, in the project <code>shop</code>", he: "הוא יושב במקום ש-Argo CD מחפש בו, בפרויקט <code>shop</code>" }, run: async (T) => { const a = T.get(await T.k8s(), "Application", "web"); T.eq(a.metadata.namespace, "argocd", "metadata.namespace"); T.eq(a.spec.project, "shop", "spec.project"); } },
    { t: { en: "The source is the dev overlay on <code>main</code>", he: "ה-source הוא ה-overlay של dev ב-<code>main</code>" }, run: async (T) => { const s = src1(T, T.get(await T.k8s(), "Application", "web")); T.eq([repo(s.repoURL), String(s.path).replace(/^\.\/|\/$/g, ""), s.targetRevision], ["https://git.example.com/shop/web-config", "overlays/dev", "main"], "repoURL, path, targetRevision"); } },
    { t: { en: "The pods land in the namespace <code>web</code> of the local cluster", he: "ה-Pod-ים נוחתים ב-namespace <code>web</code> של ה-cluster המקומי" }, run: async (T) => { const d = T.get(await T.k8s(), "Application", "web").spec.destination || {}; T.ok(!(d.server && d.name), "destination has both server and name; Argo CD accepts only one of them"); T.ok(d.server === "https://kubernetes.default.svc" || d.name === "in-cluster", `the destination cluster is ${d.server || d.name || "missing"}; expected https://kubernetes.default.svc`); T.eq(d.namespace, "web", "destination.namespace"); } }
  ],
  solution: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/web-config.git
    targetRevision: main
    path: overlays/dev
  destination:
    server: https://kubernetes.default.svc
    namespace: web
` },
  hints: [
    { en: `There are two namespaces here. <code>metadata.namespace</code> is where the Application object lives, <code>destination.namespace</code> is where the pods go.`, he: `יש כאן שני namespace-ים שונים. ב-<code>metadata.namespace</code> יושב ה-Application עצמו, וב-<code>destination.namespace</code> רצים ה-Pod-ים.` },
    { en: `Set <code>path: overlays/dev</code> and <code>targetRevision: main</code>, then add <code>destination</code> with <code>server: https://kubernetes.default.svc</code> and <code>namespace: web</code>.`, he: `הגדר <code>path: overlays/dev</code> ו-<code>targetRevision: main</code>, והוסף <code>destination</code> עם <code>server: https://kubernetes.default.svc</code> ו-<code>namespace: web</code>.` }
  ],
  after: {
    en: `<ul><li>This Application has no <code>syncPolicy</code>, so Argo CD only reports <code>OutOfSync</code>. Nothing is deployed until someone presses Sync.</li><li>Without <code>targetRevision</code>, Argo CD follows <code>HEAD</code>, the default branch. For prod, many teams pin a tag or a commit.</li><li>The project <code>default</code> allows every repository, cluster and kind. Real teams get their own AppProject.</li><li>An Application in another namespace is ignored unless an admin turned on "applications in any namespace" for it.</li></ul>`,
    he: `<ul><li>ב-Application הזה אין <code>syncPolicy</code>, ולכן Argo CD רק מדווח <code>OutOfSync</code>. שום דבר לא נפרס עד שמישהו לוחץ Sync.</li><li>בלי <code>targetRevision</code>, הכלי עוקב אחרי <code>HEAD</code>, כלומר אחרי ה-branch הראשי. ב-prod הרבה צוותים נועלים tag או commit.</li><li>הפרויקט <code>default</code> מרשה כל repository, כל cluster וכל kind. צוות אמיתי מקבל AppProject משלו.</li><li>יש התעלמות מ-Application שנוצר ב-namespace אחר, אלא אם admin הפעיל עבורו את האפשרות "applications in any namespace".</li></ul>`
  },
  lessons: ["k8s-argocd"]
},
{
  id: "argo-app-autosync", track: "argo", level: 1, kind: "fix", minutes: 10,
  title: { en: "Fix automated sync: prune, self-heal and a namespace", he: "תקן סנכרון אוטומטי: prune, self-heal ו-namespace" },
  why: { en: "Automated sync alone is only half of GitOps. Deleted files stay in the cluster, and a manual <code>kubectl edit</code> stays too.", he: "סנכרון אוטומטי לבד הוא רק חצי GitOps. קבצים שנמחקו מ-git נשארים ב-cluster, וגם שינוי ידני עם <code>kubectl edit</code> נשאר." },
  learn: {
    en: `<p><code>syncPolicy</code> says what Argo CD may do by itself.</p>
<ul><li><code>automated</code> is a <b>map</b>. If it exists, Argo CD syncs when git changes. Inside it, <code>prune</code> deletes what was removed from git, and <code>selfHeal</code> reverts manual changes in the cluster. Both are booleans and both are off by default.</li><li><code>syncOptions</code> is a <b>list of strings</b>, each one <code>Name=value</code>. For example, <code>CreateNamespace=true</code> creates the destination namespace when it is missing.</li><li><code>retry.limit</code> is how many times a failed sync is tried again. After a failure on the same commit, automated sync does not try again by itself.</li></ul>
<pre>spec:
  syncPolicy:
    automated:
      allowEmpty: false
    syncOptions:
      - ServerSideApply=true
      - PruneLast=true
    retry:
      limit: 3
      backoff: { duration: 10s, factor: 2, maxDuration: 5m }</pre>
<p>What happens when the Application itself is deleted is decided in <code>metadata.finalizers</code>. With <code>resources-finalizer.argocd.argoproj.io</code> in that list, everything it deployed is deleted too. Without it, the resources stay.</p>`,
    he: `<p>השדה <code>syncPolicy</code> קובע מה Argo CD רשאי לעשות לבד.</p>
<ul><li>השדה <code>automated</code> הוא <b>map</b>. אם הוא קיים, מתבצע סנכרון בכל שינוי ב-git. בתוכו, <code>prune</code> מוחק מה שהוסר מ-git, ו-<code>selfHeal</code> מחזיר לאחור שינויים ידניים ב-cluster. שניהם בוליאניים, וכבויים כברירת מחדל.</li><li>השדה <code>syncOptions</code> הוא <b>רשימה של מחרוזות</b>, כל אחת בצורה <code>Name=value</code>. למשל, <code>CreateNamespace=true</code> יוצר את ה-namespace של היעד כשהוא חסר.</li><li>השדה <code>retry.limit</code> קובע כמה פעמים מנסים שוב סנכרון שנכשל. אחרי כישלון על אותו commit, הסנכרון האוטומטי לא מנסה שוב מעצמו.</li></ul>
<pre>spec:
  syncPolicy:
    automated:
      allowEmpty: false
    syncOptions:
      - ServerSideApply=true
      - PruneLast=true
    retry:
      limit: 3
      backoff: { duration: 10s, factor: 2, maxDuration: 5m }</pre>
<p>מה קורה כשמוחקים את ה-Application עצמו נקבע ב-<code>metadata.finalizers</code>. אם <code>resources-finalizer.argocd.argoproj.io</code> נמצא ברשימה, נמחק גם כל מה שהוא פרס. בלעדיו, ה-resources נשארים.</p>`
  },
  task: {
    en: `<p>The API server rejects <code>app.yaml</code>. Fix it, so that this Application:</p><ul><li>syncs by itself when git changes;</li><li>deletes from the cluster what was deleted from git;</li><li>reverts manual changes in the cluster;</li><li>creates the namespace <code>web</code> if it is missing;</li><li>tries a failed sync again, up to 5 times;</li><li>takes its resources with it when somebody deletes it.</li></ul><p>Don't change the source or the destination.</p>`,
    he: `<p>ה-API server דוחה את <code>app.yaml</code>. תקן אותו כך שה-Application הזה:</p><ul><li>מסתנכרן לבד כש-git משתנה.</li><li>מוחק מה-cluster את מה שנמחק מ-git.</li><li>מחזיר לאחור שינויים ידניים ב-cluster.</li><li>יוצר את ה-namespace <code>web</code> אם הוא חסר.</li><li>מנסה שוב סנכרון שנכשל, עד 5 פעמים.</li><li>לוקח איתו את ה-resources שלו כשמישהו מוחק אותו.</li></ul><p>אל תשנה את ה-source ואת ה-destination.</p>`
  },
  files: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/web-config.git
    targetRevision: main
    path: overlays/dev
  destination:
    server: https://kubernetes.default.svc
    namespace: web
  syncPolicy:
    automated: true
    prune: true
    syncOptions:
      CreateNamespace: true
    retry: 5
` },
  checks: [
    { t: { en: "The API server accepts it, and the source and destination are the same", he: "ה-API server מקבל אותו, וה-source וה-destination לא השתנו" }, run: async (T) => { const a = await one(T, "Application", "web"), s = src1(T, a); T.eq([s.repoURL, s.path, s.targetRevision, a.spec.destination], ["https://git.example.com/shop/web-config.git", "overlays/dev", "main", { server: "https://kubernetes.default.svc", namespace: "web" }], "source and destination"); } },
    { t: { en: "It syncs, prunes and heals without a person", he: "הוא מסתנכרן, מוחק ומתקן בלי מגע אדם" }, run: async (T) => { const p = T.get(await T.k8s(), "Application", "web").spec.syncPolicy || {}, a = p.automated; T.ok(a, "syncPolicy.automated is missing, so nothing syncs by itself"); T.ok(a.enabled !== false, "automated.enabled is false, so automated sync is off"); T.eq([a.prune, a.selfHeal], [true, true], "automated.prune, automated.selfHeal"); } },
    { t: { en: "A missing namespace is created", he: "namespace חסר נוצר" }, run: async (T) => { const o = [].concat((T.get(await T.k8s(), "Application", "web").spec.syncPolicy || {}).syncOptions || []); T.ok(o.includes("CreateNamespace=true"), `syncOptions is ${JSON.stringify(o)}; expected the string "CreateNamespace=true" in it`); } },
    { t: { en: "A failed sync is tried again, up to 5 times", he: "סנכרון שנכשל מנוסה שוב, עד 5 פעמים" }, run: async (T) => { T.eq(((T.get(await T.k8s(), "Application", "web").spec.syncPolicy || {}).retry || {}).limit, 5, "syncPolicy.retry.limit"); } },
    { t: { en: "Deleting the Application deletes what it deployed", he: "מחיקת ה-Application מוחקת את מה שהוא פרס" }, run: async (T) => { const f = T.get(await T.k8s(), "Application", "web").metadata.finalizers || []; T.ok(f.some(x => /^resources-finalizer\.argocd\.argoproj\.io(\/(background|foreground))?$/.test(x)), `metadata.finalizers is ${JSON.stringify(f)}; expected resources-finalizer.argocd.argoproj.io`); } }
  ],
  solution: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
  finalizers:
    - resources-finalizer.argocd.argoproj.io
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/web-config.git
    targetRevision: main
    path: overlays/dev
  destination:
    server: https://kubernetes.default.svc
    namespace: web
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - CreateNamespace=true
    retry:
      limit: 5
      backoff:
        duration: 10s
        factor: 2
        maxDuration: 3m
` },
  hints: [
    { en: `Read the errors one by one: each names a field and the type it expects. <code>prune</code> is in the wrong place.`, he: `קרא את השגיאות אחת אחת: כל אחת מציינת שדה ואת הסוג שהוא מצפה לו. השדה <code>prune</code> נמצא במקום הלא נכון.` },
    { en: `<code>automated</code> and <code>retry</code> are maps, <code>syncOptions</code> is a list of <code>Name=value</code> strings, and the finalizer goes under <code>metadata</code>.`, he: `השדות <code>automated</code> ו-<code>retry</code> הם map, השדה <code>syncOptions</code> הוא רשימת מחרוזות <code>Name=value</code>, וה-finalizer נכנס תחת <code>metadata</code>.` }
  ],
  after: {
    en: `<ul><li>If git suddenly gives <b>zero</b> resources, automated prune refuses to delete everything, unless <code>allowEmpty: true</code>. Leave it off.</li><li>With automated sync on, <code>argocd app rollback</code> is refused. Roll back with <code>git revert</code>.</li><li>Protect a resource that must never be pruned, such as a PVC, with the annotation <code>argocd.argoproj.io/sync-options: Prune=false</code>.</li><li>A namespace made by <code>CreateNamespace=true</code> is not deleted with the Application. For labels on it, such as Pod Security, use <code>managedNamespaceMetadata</code>.</li></ul>`,
    he: `<ul><li>אם git נותן פתאום <b>אפס</b> resources, ה-prune האוטומטי מסרב למחוק הכול, אלא אם הוגדר <code>allowEmpty: true</code>. השאר אותו כבוי.</li><li>כשהסנכרון האוטומטי פעיל, הפקודה <code>argocd app rollback</code> נדחית. חזור אחורה עם <code>git revert</code>.</li><li>על resource שאסור למחוק לעולם, כמו PVC, שים את ה-annotation <code>argocd.argoproj.io/sync-options: Prune=false</code>.</li><li>ה-namespace שנוצר בזכות <code>CreateNamespace=true</code> לא נמחק יחד עם ה-Application. כדי לשים עליו labels, למשל של Pod Security, השתמש ב-<code>managedNamespaceMetadata</code>.</li></ul>`
  },
  lessons: ["k8s-argocd"]
},
{
  id: "argo-app-helm-values", track: "argo", level: 1, kind: "write", minutes: 15,
  title: { en: "Deploy a Helm chart with prod values and three overrides", he: "פרוס Helm chart עם ערכי prod ושלוש דריסות" },
  why: { en: "Most Applications point to a Helm chart. Argo CD has several places to put values, and the order between them decides what really runs in prod.", he: "רוב ה-Applications מצביעים על Helm chart. ב-Argo CD יש כמה מקומות לשים בהם ערכים, והסדר ביניהם קובע מה באמת רץ ב-prod." },
  learn: {
    en: `<p>When the source folder has a <code>Chart.yaml</code>, Argo CD renders it with Helm. The settings are in <code>source.helm</code>:</p>
<pre>source:
  repoURL: https://git.example.com/finance/config.git
  targetRevision: main
  path: charts/billing
  helm:
    releaseName: billing-eu       # default: the name of the Application
    valueFiles:
      - values-staging.yaml       # relative to path, not to the repository root
    valuesObject:                 # normal YAML, checked by your editor
      currency: EUR
      database:
        pool: 20</pre>
<p>Later sources win over earlier ones, key by key:</p>
<pre>values.yaml of the chart &lt; valueFiles (last file wins) &lt; valuesObject &lt; parameters</pre>
<p>There is also <code>values</code>, the same thing as one text block. If <code>valuesObject</code> is set, <code>values</code> is ignored.</p>`,
    he: `<p>אם בתיקיית ה-source יש <code>Chart.yaml</code>, הרינדור נעשה עם Helm. ההגדרות נמצאות ב-<code>source.helm</code>:</p>
<pre>source:
  repoURL: https://git.example.com/finance/config.git
  targetRevision: main
  path: charts/billing
  helm:
    releaseName: billing-eu       # default: the name of the Application
    valueFiles:
      - values-staging.yaml       # relative to path, not to the repository root
    valuesObject:                 # normal YAML, checked by your editor
      currency: EUR
      database:
        pool: 20</pre>
<p>מקור מאוחר גובר על מקור מוקדם, מפתח אחרי מפתח:</p>
<pre>values.yaml of the chart &lt; valueFiles (last file wins) &lt; valuesObject &lt; parameters</pre>
<p>קיים גם <code>values</code>, אותו הדבר כבלוק טקסט אחד. אם <code>valuesObject</code> מוגדר, יש התעלמות מ-<code>values</code>.</p>`
  },
  task: {
    en: `<p>The chart is in the folder <code>charts/api</code> of the repository, and you can read it here. Finish <code>app.yaml</code>:</p><ul><li>the Helm release is called <code>api</code>, although the Application is called <code>api-prod</code>;</li><li>it uses the file <code>values-prod.yaml</code> of the chart;</li><li>on top of that file it sets, inside the Application: 6 replicas, image tag <code>2.4.1</code>, and the environment variable <code>LOG_LEVEL</code> = <code>warn</code>;</li><li>everything else keeps its value from <code>values-prod.yaml</code>.</li></ul>`,
    he: `<p>ה-chart נמצא בתיקייה <code>charts/api</code> של ה-repository, ואפשר לקרוא אותו כאן. השלם את <code>app.yaml</code>:</p><ul><li>ל-release של Helm קוראים <code>api</code>, למרות שה-Application נקרא <code>api-prod</code>.</li><li>הוא משתמש בקובץ <code>values-prod.yaml</code> של ה-chart.</li><li>מעל הקובץ הזה, בתוך ה-Application, הוא מגדיר 6 replicas, את ה-image tag <code>2.4.1</code>, ואת משתנה הסביבה <code>LOG_LEVEL</code> עם הערך <code>warn</code>.</li><li>כל השאר נשאר כמו ב-<code>values-prod.yaml</code>.</li></ul>`
  },
  files: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: api-prod
  namespace: argocd
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/api-config.git
    targetRevision: main
    path: charts/api
    helm:
      valueFiles:
        - charts/api/values-prod.yaml
  destination:
    server: https://kubernetes.default.svc
    namespace: api
` },
  given: {
    "charts/api/Chart.yaml": `apiVersion: v2
name: api
version: 1.8.0
`,
    "charts/api/values.yaml": `replicas: 1
image:
  repository: registry.example.com/shop/api
  tag: latest
env:
  LOG_LEVEL: debug
  CACHE_TTL: 10s
resources:
  requests: { cpu: 50m, memory: 64Mi }
`,
    "charts/api/values-prod.yaml": `replicas: 3
image:
  tag: 2.3.0
env:
  LOG_LEVEL: info
  CACHE_TTL: 5m
resources:
  requests: { cpu: 500m, memory: 512Mi }
`,
    "charts/api/templates/deployment.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ .Release.Name }}
spec:
  replicas: {{ .Values.replicas }}
  selector:
    matchLabels: { app: {{ .Release.Name }} }
  template:
    metadata:
      labels: { app: {{ .Release.Name }} }
    spec:
      containers:
        - name: api
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag }}"
          env:
            {{- range $k, $v := .Values.env }}
            - name: {{ $k }}
              value: {{ $v | quote }}
            {{- end }}
          resources: {{- toYaml .Values.resources | nindent 12 }}
`
  },
  preview: { cmd: "argocd app manifests api-prod --source git", run: async (T) => { const r = await helmApp(T); return T.errors(r).join("\n") + "\n" + r.text; } },
  checks: [
    { t: { en: "The Application is valid and the chart renders", he: "ה-Application תקין וה-chart מתרנדר" }, run: async (T) => { T.valid(await helmApp(T)); } },
    { t: { en: "The release is called <code>api</code>", he: "ל-release קוראים <code>api</code>" }, run: async (T) => { T.get(T.valid(await helmApp(T)), "Deployment", "api"); } },
    { t: { en: "The three overrides win", he: "שלוש הדריסות גוברות" }, run: async (T) => { const d = T.get(T.valid(await helmApp(T)), "Deployment"), c = T.container(d); T.eq([d.spec.replicas, c.image, (c.env.find(e => e.name === "LOG_LEVEL") || {}).value], [6, "registry.example.com/shop/api:2.4.1", "warn"], "replicas, image, LOG_LEVEL"); } },
    { t: { en: "The rest still comes from <code>values-prod.yaml</code>", he: "כל השאר עדיין מגיע מ-<code>values-prod.yaml</code>" }, run: async (T) => { const a = await one(T, "Application", "api-prod", "app.yaml"), f = ((src1(T, a).helm || {}).valueFiles || []); T.ok(f.some(x => /(^|\/)values-prod\.yaml$/.test(x)), "values-prod.yaml is not in valueFiles, so its next change will never reach prod"); const c = T.container(T.get(T.valid(await helmApp(T)), "Deployment")); T.eq([(c.env.find(e => e.name === "CACHE_TTL") || {}).value, c.resources.requests], ["5m", { cpu: "500m", memory: "512Mi" }], "CACHE_TTL, requests"); } }
  ],
  solution: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: api-prod
  namespace: argocd
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/api-config.git
    targetRevision: main
    path: charts/api
    helm:
      releaseName: api
      valueFiles:
        - values-prod.yaml
      valuesObject:
        replicas: 6
        image:
          tag: 2.4.1
        env:
          LOG_LEVEL: warn
  destination:
    server: https://kubernetes.default.svc
    namespace: api
` },
  hints: [
    { en: `The paths in <code>valueFiles</code> start from the chart folder, so the folder name must not appear again.`, he: `הנתיבים ב-<code>valueFiles</code> מתחילים מתיקיית ה-chart, ולכן שם התיקייה לא צריך להופיע שוב.` },
    { en: `Put the overrides in <code>helm.valuesObject</code> with the same nesting as in the values file: <code>image: { tag: 2.4.1 }</code>, <code>env: { LOG_LEVEL: warn }</code>. The name is <code>helm.releaseName</code>.`, he: `שים את הדריסות ב-<code>helm.valuesObject</code>, באותו קינון כמו בקובץ הערכים: <code>image: { tag: 2.4.1 }</code>, <code>env: { LOG_LEVEL: warn }</code>. השם נקבע ב-<code>helm.releaseName</code>.` }
  ],
  after: {
    en: `<ul><li>Argo CD only runs <code>helm template</code>. There is no Helm release in the cluster, so <code>helm list</code> is empty, and Helm functions such as <code>lookup</code> return nothing.</li><li>Changing <code>releaseName</code> on a live app usually renames its resources: new ones are created, and prune deletes the old ones.</li><li>Maps are merged but <b>lists are replaced</b>. To add one entry to a list, you must repeat the whole list.</li><li>Values inside the Application are easy to miss in review. Many teams keep only the image tag there, or keep all values in files with a multi-source Application (<code>$values/...</code>).</li></ul>`,
    he: `<ul><li>Argo CD מריץ רק <code>helm template</code>. אין release של Helm ב-cluster, ולכן <code>helm list</code> ריק, ופונקציות של Helm כמו <code>lookup</code> לא מחזירות כלום.</li><li>שינוי של <code>releaseName</code> באפליקציה חיה בדרך כלל משנה את שמות ה-resources: נוצרים חדשים, וה-prune מוחק את הישנים.</li><li>בין map-ים יש מיזוג, אבל <b>רשימות מוחלפות</b>. כדי להוסיף איבר אחד לרשימה צריך לכתוב שוב את כולה.</li><li>ערכים שיושבים בתוך ה-Application קל לפספס ב-review. הרבה צוותים שמים שם רק את ה-image tag, או מחזיקים את כל הערכים בקבצים עם multi-source Application (<code>$values/...</code>).</li></ul>`
  },
  lessons: ["k8s-helm-gitops"]
},
{
  id: "argo-project-guardrails", track: "argo", level: 2, kind: "fix", minutes: 20,
  title: { en: "Close an AppProject that allows everything", he: "סגור AppProject שמרשה הכול" },
  why: { en: "Argo CD usually runs with cluster-admin rights. The AppProject is the wall between one team's git repository and the whole cluster.", he: "Argo CD רץ בדרך כלל עם הרשאות cluster-admin. ה-AppProject הוא הקיר שמפריד בין ה-git של צוות אחד לבין כל ה-cluster." },
  learn: {
    en: `<p>An AppProject limits what its Applications may do: from which repositories, to which clusters and namespaces, and which kinds.</p>
<pre>spec:
  sourceRepos:
    - https://git.example.com/finance/*      # * stops at a slash, ** does not
  destinations:
    - server: https://eu.example.com
      namespace: billing-*
  clusterResourceWhitelist:                   # kinds without a namespace: nothing by default
    - { group: storage.k8s.io, kind: StorageClass }
  namespaceResourceBlacklist:                 # kinds in a namespace: everything by default
    - { group: rbac.authorization.k8s.io, kind: RoleBinding }</pre>
<p>The core group (Pod, Service, Namespace, ResourceQuota...) is written <code>group: ""</code>.</p>
<p>A project <b>role</b> gives a CI job rights on this project only. Each policy is one line with six parts, and the object is <code>project/application</code>:</p>
<pre>  roles:
    - name: viewer
      policies:
        - p, proj:finance:viewer, applications, get, finance/billing-*, allow</pre>
<p>Common actions are <code>get</code>, <code>sync</code>, <code>create</code>, <code>update</code>, <code>delete</code> and <code>override</code>. A <code>*</code> means all of them.</p>`,
    he: `<p>ה-AppProject מגביל את מה שה-Applications שלו יכולים לעשות: מאילו repositories, לאילו cluster-ים ו-namespace-ים, ואילו kinds.</p>
<pre>spec:
  sourceRepos:
    - https://git.example.com/finance/*      # * stops at a slash, ** does not
  destinations:
    - server: https://eu.example.com
      namespace: billing-*
  clusterResourceWhitelist:                   # kinds without a namespace: nothing by default
    - { group: storage.k8s.io, kind: StorageClass }
  namespaceResourceBlacklist:                 # kinds in a namespace: everything by default
    - { group: rbac.authorization.k8s.io, kind: RoleBinding }</pre>
<p>את ה-core group (שבו נמצאים Pod, Service, Namespace, ResourceQuota ועוד) כותבים <code>group: ""</code>.</p>
<p>ה-<b>role</b> של פרויקט נותן ל-job של CI הרשאות על הפרויקט הזה בלבד. כל policy היא שורה אחת עם שישה חלקים, והאובייקט הוא <code>project/application</code>:</p>
<pre>  roles:
    - name: viewer
      policies:
        - p, proj:finance:viewer, applications, get, finance/billing-*, allow</pre>
<p>הפעולות הנפוצות הן <code>get</code>, <code>sync</code>, <code>create</code>, <code>update</code>, <code>delete</code> ו-<code>override</code>. כוכבית <code>*</code> פירושה כולן.</p>`
  },
  task: {
    en: `<p>The project <code>shop</code> in <code>project.yaml</code> is wide open. Close it:</p><ul><li><b>repositories</b>: only those directly under <code>https://git.example.com/shop/</code>, whatever their name;</li><li><b>destinations</b>: only the cluster <code>https://kubernetes.default.svc</code>, and there only the namespace <code>web</code> and namespaces that start with <code>shop-</code>;</li><li><b>cluster-scoped kinds</b>: only <code>Namespace</code>;</li><li><b>namespaced kinds</b>: everything except <code>ResourceQuota</code>, <code>LimitRange</code> (both core) and <code>NetworkPolicy</code> (group <code>networking.k8s.io</code>), which belong to the platform team;</li><li><b>role</b> <code>ci</code>: may <code>get</code> and <code>sync</code> every application of this project, and nothing else.</li></ul>`,
    he: `<p>הפרויקט <code>shop</code> שב-<code>project.yaml</code> פתוח לגמרי. סגור אותו:</p><ul><li><b>repositories</b>: רק אלה שנמצאים ישירות תחת <code>https://git.example.com/shop/</code>, בכל שם.</li><li><b>יעדים</b>: רק ה-cluster בכתובת <code>https://kubernetes.default.svc</code>, ובו רק ה-namespace <code>web</code> ו-namespace-ים שמתחילים ב-<code>shop-</code>.</li><li><b>kinds ברמת ה-cluster</b>: רק <code>Namespace</code>.</li><li><b>kinds בתוך namespace</b>: הכול חוץ מ-<code>ResourceQuota</code>, <code>LimitRange</code> (שניהם core) ו-<code>NetworkPolicy</code> (מהקבוצה <code>networking.k8s.io</code>), ששייכים לצוות הפלטפורמה.</li><li><b>role</b> בשם <code>ci</code>: רשאי לבצע <code>get</code> ו-<code>sync</code> על כל application בפרויקט הזה, ושום דבר אחר.</li></ul>`
  },
  files: { "project.yaml": `apiVersion: argoproj.io/v1alpha1
kind: AppProject
metadata:
  name: shop
  namespace: argocd
spec:
  description: Everything the shop team runs
  sourceRepos:
    - '*'
  destinations:
    - server: '*'
      namespace: '*'
  clusterResourceWhitelist:
    - group: '*'
      kind: '*'
  roles:
    - name: ci
      description: Used by the pipeline
      policies:
        - p, proj:shop:ci, applications, *, */*, allow
` },
  preview: { cmd: "# may an Application of the project do this?", run: async (T) => { const r = await T.k8s(), e = T.errors(r); if (e.length) return e.join("\n"); const p = T.get(r, "AppProject", "shop"), k = "https://kubernetes.default.svc", y = (b) => b ? "yes  " : "no   "; return [...["https://git.example.com/shop/web-config.git", "https://git.example.com/shop-old/web.git", "https://git.example.com/platform/base.git"].map(u => y(proj.repo(p, u)) + "from " + u), ...[[k, "web"], [k, "shop-api"], [k, "kube-system"], ["https://prod.example.com", "web"]].map(([s, n]) => y(proj.dest(p, s, n)) + `to   ${n} on ${s}`), ...[["", "Namespace", false], ["rbac.authorization.k8s.io", "ClusterRole", false], ["apps", "Deployment", true], ["", "ResourceQuota", true], ["networking.k8s.io", "NetworkPolicy", true]].map(([g, n, ns]) => y(proj.kind(p, g, n, ns)) + "kind " + n)].join("\n"); } },
  checks: [
    { t: { en: "Only repositories of the shop team are allowed", he: "רק repositories של צוות shop מותרים" }, run: async (T) => { const p = await one(T, "AppProject", "shop"); for (const u of ["https://git.example.com/shop/web-config.git", "https://git.example.com/shop/new-api"]) T.ok(proj.repo(p, u), `${u} is refused, but it belongs to the team`); for (const u of ["https://git.example.com/platform/base.git", "https://git.example.com/shop-old/web.git", "https://github.com/shop/web.git"]) T.ok(!proj.repo(p, u), `${u} is still allowed`); } },
    { t: { en: "Only <code>web</code> and <code>shop-*</code> on the local cluster are allowed", he: "רק <code>web</code> ו-<code>shop-*</code> ב-cluster המקומי מותרים" }, run: async (T) => { const p = await one(T, "AppProject", "shop"), k = "https://kubernetes.default.svc"; for (const n of ["web", "shop-api", "shop-jobs"]) T.ok(proj.dest(p, k, n), `the namespace ${n} on ${k} is refused`); for (const n of ["kube-system", "argocd", "web-admin", "shop", "default"]) T.ok(!proj.dest(p, k, n), `the namespace ${n} on ${k} is still allowed`); T.ok(!proj.dest(p, "https://prod.example.com", "web", "prod"), "the cluster https://prod.example.com is still allowed"); } },
    { t: { en: "<code>Namespace</code> is the only cluster-scoped kind", he: "ה-kind היחיד ברמת ה-cluster הוא <code>Namespace</code>" }, run: async (T) => { const p = await one(T, "AppProject", "shop"); for (const n of ["web", "shop-api"]) T.ok(proj.kind(p, "", "Namespace", false, n), `the Namespace ${n} is refused; add group "" and kind Namespace to clusterResourceWhitelist`); for (const [g, k] of [["rbac.authorization.k8s.io", "ClusterRole"], ["rbac.authorization.k8s.io", "ClusterRoleBinding"], ["apiextensions.k8s.io", "CustomResourceDefinition"], ["", "Node"], ["", "PersistentVolume"]]) T.ok(!proj.kind(p, g, k, false), `${k} is still allowed`); } },
    { t: { en: "Quotas, limits and network policies are refused, normal kinds are not", he: "quotas, limits ו-network policies נדחים, ו-kinds רגילים לא" }, run: async (T) => { const p = await one(T, "AppProject", "shop"); for (const [g, k] of [["", "ResourceQuota"], ["", "LimitRange"], ["networking.k8s.io", "NetworkPolicy"]]) T.ok(!proj.kind(p, g, k, true), `${k} (group ${JSON.stringify(g)}) is still allowed`); for (const [g, k] of [["apps", "Deployment"], ["", "Service"], ["", "ConfigMap"], ["", "PersistentVolumeClaim"], ["networking.k8s.io", "Ingress"], ["batch", "CronJob"], ["external-secrets.io", "ExternalSecret"]]) T.ok(proj.kind(p, g, k, true), `${k} (group ${JSON.stringify(g)}) is refused, and the team needs it`); } },
    { t: { en: "The role <code>ci</code> can get and sync in this project, and nothing else", he: "ה-role <code>ci</code> יכול get ו-sync בפרויקט הזה, ושום דבר אחר" }, run: async (T) => { const p = await one(T, "AppProject", "shop"); for (const a of ["get", "sync"]) for (const n of ["web", "api-prod"]) T.ok(proj.can(T, p, "ci", a, "shop/" + n), `ci can't ${a} shop/${n}`); for (const a of ["delete", "create", "update", "override"]) T.ok(!proj.can(T, p, "ci", a, "shop/web"), `ci can still ${a} shop/web`); } }
  ],
  solution: { "project.yaml": `apiVersion: argoproj.io/v1alpha1
kind: AppProject
metadata:
  name: shop
  namespace: argocd
spec:
  description: Everything the shop team runs
  sourceRepos:
    - https://git.example.com/shop/*
  destinations:
    - server: https://kubernetes.default.svc
      namespace: web
    - server: https://kubernetes.default.svc
      namespace: shop-*
  clusterResourceWhitelist:
    - group: ""
      kind: Namespace
  namespaceResourceBlacklist:
    - group: ""
      kind: ResourceQuota
    - group: ""
      kind: LimitRange
    - group: networking.k8s.io
      kind: NetworkPolicy
  roles:
    - name: ci
      description: Used by the pipeline
      policies:
        - p, proj:shop:ci, applications, get, shop/*, allow
        - p, proj:shop:ci, applications, sync, shop/*, allow
` },
  hints: [
    { en: `Two rules work in opposite directions: cluster-scoped kinds are closed until you <b>whitelist</b> them, namespaced kinds are open until you <b>blacklist</b> them.`, he: `יש כאן שני כללים הפוכים: kinds ברמת ה-cluster סגורים עד שמוסיפים אותם ל-<b>whitelist</b>, ו-kinds בתוך namespace פתוחים עד שמוסיפים אותם ל-<b>blacklist</b>.` },
    { en: `<code>https://git.example.com/shop*</code> also matches <code>shop-old</code>. Keep the slash: <code>shop/*</code>. The role needs two lines, one for <code>get</code> and one for <code>sync</code>, on <code>shop/*</code>.`, he: `התבנית <code>https://git.example.com/shop*</code> תופסת גם את <code>shop-old</code>. שמור על ה-slash: <code>shop/*</code>. ל-role צריך שתי שורות, אחת ל-<code>get</code> ואחת ל-<code>sync</code>, על <code>shop/*</code>.` }
  ],
  after: {
    en: `<ul><li>An Application chooses its own <code>project</code>. If a team can create Applications in <code>argocd</code>, it can simply write another project name. Control who can write there.</li><li>Lock the project <code>default</code> too: empty <code>sourceRepos</code> and <code>destinations</code>. A new Argo CD leaves it open to everything.</li><li>Think about RBAC kinds in namespaces: a RoleBinding made by the Argo CD service account can give rights that the team itself doesn't have.</li><li><code>override</code> lets the caller sync local manifests instead of git, so a CI token should not have it.</li></ul>`,
    he: `<ul><li>כל Application בוחר בעצמו את ה-<code>project</code> שלו. אם צוות יכול ליצור Applications ב-<code>argocd</code>, הוא פשוט יכתוב שם של פרויקט אחר. שלוט במי שיכול לכתוב לשם.</li><li>נעל גם את הפרויקט <code>default</code>, עם <code>sourceRepos</code> ו-<code>destinations</code> ריקים. בהתקנה חדשה הוא פתוח להכול.</li><li>חשוב גם על kinds של RBAC בתוך namespace: RoleBinding שנוצר על ידי ה-service account של Argo CD יכול לתת הרשאות שאין לצוות עצמו.</li><li>הפעולה <code>override</code> מאפשרת לסנכרן manifests מקומיים במקום מה ש-git אומר, ולכן אסור לתת אותה ל-token של CI.</li></ul>`
  },
  lessons: ["k8s-argocd", "k8s-gitops-at-scale"]
},
{
  id: "argo-waves-hooks", track: "argo", level: 2, kind: "fix", minutes: 20,
  title: { en: "Config, migration, deploy, smoke test: in that order", he: "קונפיגורציה, migration, deploy ו-smoke test, בסדר הזה" },
  why: { en: "The sync worked for months, because the ConfigMap was already there. On a new cluster the migration starts before its configuration exists, and the first install never finishes.", he: "הסנכרון עבד חודשים, כי ה-ConfigMap כבר היה שם. ב-cluster חדש ה-migration מתחיל לפני שהקונפיגורציה שלו קיימת, וההתקנה הראשונה לא מסתיימת לעולם." },
  learn: {
    en: `<p>A sync has three <b>phases</b>: <code>PreSync</code>, <code>Sync</code>, <code>PostSync</code>. Ordinary resources are always in <code>Sync</code>. A resource with the annotation <code>argocd.argoproj.io/hook</code> is a <b>hook</b>: it runs in the phase you name, again on every sync.</p>
<p>Inside a phase, <b>waves</b> give the order, from the lowest number to the highest. The default is 0 and negative numbers are fine. Argo CD waits until a wave is healthy (a Job: finished) before the next one.</p>
<pre>metadata:
  annotations:                                   # annotation values are strings
    argocd.argoproj.io/hook: Sync                # a hook, but together with the ordinary resources
    argocd.argoproj.io/sync-wave: "3"
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation</pre>
<p>The delete policy says when the hook is removed: <code>BeforeHookCreation</code> (just before the next run, the default), <code>HookSucceeded</code> or <code>HookFailed</code>. You can give more than one, separated by commas.</p>
<p>A <code>PreSync</code> hook runs before <b>every</b> ordinary resource, no matter what the waves say. PostSync starts only when all of Sync is healthy.</p>`,
    he: `<p>בסנכרון יש שלוש <b>פאזות</b>: <code>PreSync</code>, <code>Sync</code>, <code>PostSync</code>. resource רגיל תמיד שייך ל-<code>Sync</code>. resource עם ה-annotation <code>argocd.argoproj.io/hook</code> הוא <b>hook</b>: הוא רץ בפאזה שציינת, ושוב בכל סנכרון.</p>
<p>בתוך פאזה, ה-<b>waves</b> קובעים את הסדר, מהמספר הנמוך לגבוה. ברירת המחדל היא 0, ומותר גם מספר שלילי. Argo CD מחכה ש-wave יהיה בריא (ואם זה Job, שיסתיים) לפני שהוא ממשיך לבא.</p>
<pre>metadata:
  annotations:                                   # annotation values are strings
    argocd.argoproj.io/hook: Sync                # a hook, but together with the ordinary resources
    argocd.argoproj.io/sync-wave: "3"
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation</pre>
<p>ה-delete policy קובע מתי ה-hook נמחק: <code>BeforeHookCreation</code> (רגע לפני הריצה הבאה, וזו ברירת המחדל), <code>HookSucceeded</code> או <code>HookFailed</code>. אפשר לתת יותר מאחד, מופרדים בפסיקים.</p>
<p>ה-hook מסוג <code>PreSync</code> רץ לפני <b>כל</b> resource רגיל, בלי קשר ל-waves. PostSync מתחיל רק כשכל מה שב-Sync בריא.</p>`
  },
  task: {
    en: `<p>Fix the annotations in the four files, so that every sync, also the very first one, does this:</p><ol><li>apply the ConfigMap <code>web-config</code>;</li><li>run the Job <code>migrate</code>, which reads that ConfigMap, and wait for it;</li><li>only then roll out the Deployment <code>web</code>;</li><li>run the Job <code>smoke</code> when the Deployment is healthy.</li></ol><ul><li><code>web-config</code> stays an ordinary resource, not a hook, so that Argo CD tracks and prunes it;</li><li>both Jobs are hooks, so they run again on every sync, and the next run replaces the old Job;</li><li>a Job that <b>failed</b> stays in the cluster until the next sync, so people can read its logs. This also means no <code>ttlSecondsAfterFinished</code>.</li></ul>`,
    he: `<p>תקן את ה-annotations בארבעת הקבצים, כך שכל סנכרון, גם הראשון, יעשה את זה:</p><ol><li>יחיל את ה-ConfigMap <code>web-config</code>.</li><li>יריץ את ה-Job <code>migrate</code>, שקורא את ה-ConfigMap הזה, ויחכה לו.</li><li>רק אז יעשה rollout ל-Deployment <code>web</code>.</li><li>יריץ את ה-Job <code>smoke</code> כשה-Deployment בריא.</li></ol><ul><li>ה-ConfigMap <code>web-config</code> נשאר resource רגיל ולא hook, כדי ש-Argo CD יעקוב אחריו ויעשה לו prune.</li><li>שני ה-Job-ים הם hooks, כך שהם רצים מחדש בכל סנכרון, והריצה הבאה מחליפה את ה-Job הישן.</li><li>מה ש<b>נכשל</b> נשאר ב-cluster עד הסנכרון הבא, כדי שאפשר יהיה לקרוא את הלוגים. לכן גם אין <code>ttlSecondsAfterFinished</code>.</li></ul>`
  },
  open: "migrate.yaml",
  files: {
    "config.yaml": `apiVersion: v1
kind: ConfigMap
metadata:
  name: web-config
  annotations:
    argocd.argoproj.io/sync-wave: -2
data:
  DB_HOST: web-db.example.com
`,
    "migrate.yaml": `apiVersion: batch/v1
kind: Job
metadata:
  name: migrate
  annotations:
    argocd.argoproj.io/hook: PreSync
    argocd.argoproj.io/sync-wave: -1
    argocd.argoproj.io/hook-delete-policy: HookFailed
spec:
  backoffLimit: 1
  ttlSecondsAfterFinished: 60
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/shop/web:2.4.1
          command: ["./manage", "migrate"]
          envFrom:
            - configMapRef: { name: web-config }
`,
    "web.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
spec:
  replicas: 3
  selector:
    matchLabels: { app: web }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.4.1
          envFrom:
            - configMapRef: { name: web-config }
          readinessProbe:
            httpGet: { path: /healthz, port: 8080 }
`,
    "smoke.yaml": `apiVersion: batch/v1
kind: Job
metadata:
  name: smoke
  annotations:
    argocd.argoproj.io/hook: Sync
    argocd.argoproj.io/hook-delete-policy: HookSucceeded
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: smoke
          image: registry.example.com/shop/smoke:1.3.0
          args: ["http://web/healthz"]
`
  },
  preview: { cmd: "# the order Argo CD applies things in", run: async (T) => { const r = await T.k8s(), e = T.errors(r); if (e.length) return e.join("\n"); return T.all(r).map(o => syncPos(T, o)).sort((a, b) => a.phase - b.phase || a.wave - b.wave || a.kind - b.kind).map((x, i) => `${i + 1}. ${x.id.padEnd(24)} ${x.text}${x.hook ? " (hook)" : ""}`).join("\n"); } },
  checks: [
    { t: { en: "Every manifest is valid", he: "כל ה-manifests תקינים" }, run: async (T) => { const r = T.valid(await T.k8s()); for (const [k, n] of [["ConfigMap", "web-config"], ["Job", "migrate"], ["Deployment", "web"], ["Job", "smoke"]]) T.get(r, k, n); } },
    { t: { en: "The ConfigMap is applied before the migration, and is not a hook", he: "ה-ConfigMap מוחל לפני ה-migration, והוא לא hook" }, run: async (T) => { const r = T.valid(await T.k8s()), c = syncPos(T, T.get(r, "ConfigMap", "web-config")), m = syncPos(T, T.get(r, "Job", "migrate")); T.ok(!c.hook, "web-config is a hook; it must stay an ordinary resource"); T.ok(c.phase < m.phase || (c.phase === m.phase && (c.wave < m.wave || c.wave === m.wave)), `web-config is in ${c.text} and migrate in ${m.text}, so on a new cluster the migration starts without its ConfigMap`); } },
    { t: { en: "The Deployment waits until the migration is finished", he: "ה-Deployment מחכה עד שה-migration מסתיים" }, run: async (T) => { const r = T.valid(await T.k8s()), m = syncPos(T, T.get(r, "Job", "migrate")), d = syncPos(T, T.get(r, "Deployment", "web")); T.ok(!d.hook, "the Deployment is a hook; it must stay an ordinary resource"); T.ok(m.phase < d.phase || (m.phase === d.phase && m.wave < d.wave), `migrate is in ${m.text} and web in ${d.text}; Argo CD waits only between waves and between phases`); } },
    { t: { en: "The smoke test runs after the Deployment is healthy", he: "ה-smoke test רץ אחרי שה-Deployment בריא" }, run: async (T) => { const r = T.valid(await T.k8s()), d = syncPos(T, T.get(r, "Deployment", "web")), s = syncPos(T, T.get(r, "Job", "smoke")); T.ok(s.phase > d.phase || (s.phase === d.phase && s.wave > d.wave), `smoke is in ${s.text} and web in ${d.text}`); } },
    { t: { en: "Both Jobs run on every sync, and a failed one stays readable", he: "שני ה-Job-ים רצים בכל סנכרון, ו-Job שנכשל נשאר לקריאה" }, run: async (T) => { const r = T.valid(await T.k8s()); for (const n of ["migrate", "smoke"]) { const j = T.get(r, "Job", n), a = j.metadata.annotations || {}; T.ok(a[AN + "hook"], `${n} is not a hook: it would run once, and the next image change fails because a Job template is immutable`); const p = (a[AN + "hook-delete-policy"] || "BeforeHookCreation").split(",").map(x => x.trim()), b = p.filter(x => !["BeforeHookCreation", "HookSucceeded", "HookFailed"].includes(x)); T.ok(!b.length, `${n}: unknown delete policy ${b.join(", ")}`); T.ok(!p.includes("HookFailed"), `${n}: HookFailed deletes the Job, and its logs, exactly when you need them`); T.ok(p.includes("BeforeHookCreation"), `${n}: with only ${p.join(", ")}, a failed Job stays and blocks the next run; add BeforeHookCreation`); T.ok(j.spec.ttlSecondsAfterFinished == null, `${n}: ttlSecondsAfterFinished lets Kubernetes delete the Job behind Argo CD's back`); } } }
  ],
  solution: {
    "config.yaml": `apiVersion: v1
kind: ConfigMap
metadata:
  name: web-config
  annotations:
    argocd.argoproj.io/sync-wave: "-2"
data:
  DB_HOST: web-db.example.com
`,
    "migrate.yaml": `apiVersion: batch/v1
kind: Job
metadata:
  name: migrate
  annotations:
    argocd.argoproj.io/hook: Sync
    argocd.argoproj.io/sync-wave: "-1"
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation
spec:
  backoffLimit: 1
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: migrate
          image: registry.example.com/shop/web:2.4.1
          command: ["./manage", "migrate"]
          envFrom:
            - configMapRef: { name: web-config }
`,
    "smoke.yaml": `apiVersion: batch/v1
kind: Job
metadata:
  name: smoke
  annotations:
    argocd.argoproj.io/hook: PostSync
    argocd.argoproj.io/hook-delete-policy: BeforeHookCreation,HookSucceeded
spec:
  backoffLimit: 0
  template:
    spec:
      restartPolicy: Never
      containers:
        - name: smoke
          image: registry.example.com/shop/smoke:1.3.0
          args: ["http://web/healthz"]
`
  },
  hints: [
    { en: `No wave can put an ordinary ConfigMap before a <code>PreSync</code> hook: the phase wins. So move the Job, not the ConfigMap.`, he: `שום wave לא יקדים ConfigMap רגיל ל-hook מסוג <code>PreSync</code>, כי הפאזה גוברת. לכן צריך להזיז את ה-Job, לא את ה-ConfigMap.` },
    { en: `Make <code>migrate</code> a <code>Sync</code> hook in a wave between the ConfigMap and the Deployment (wave 0), make <code>smoke</code> a <code>PostSync</code> hook, and quote the wave numbers.`, he: `הפוך את <code>migrate</code> ל-hook מסוג <code>Sync</code>, ב-wave שבין ה-ConfigMap ל-Deployment (שנמצא ב-wave 0). הפוך את <code>smoke</code> ל-hook מסוג <code>PostSync</code>, ושים את מספרי ה-waves במירכאות.` }
  ],
  after: {
    en: `<ul><li>Hooks run on every full sync, even when nothing about them changed. A migration must be safe to run twice, and the old version must keep working on the new schema, because old pods are still serving.</li><li>Hooks are skipped in a selective sync, so "sync only the Deployment" from the UI also skips the migration.</li><li>One resource that never becomes healthy stops all later waves. <code>argocd app get</code> shows what it waits for.</li><li>If a chart has any Argo CD hook, Argo CD ignores all the Helm hooks in it. Don't mix the two.</li></ul>`,
    he: `<ul><li>hooks רצים בכל סנכרון מלא, גם אם שום דבר בהם לא השתנה. לכן migration חייב להיות בטוח להרצה כפולה, והגרסה הישנה חייבת להמשיך לעבוד עם הסכמה החדשה, כי Pod-ים ישנים עדיין משרתים תעבורה.</li><li>בסנכרון סלקטיבי ה-hooks לא רצים, ולכן "רק לסנכרן את ה-Deployment" מה-UI מדלג גם על ה-migration.</li><li>מספיק resource אחד שלא נעשה בריא כדי לעצור את כל ה-waves שאחריו. הפקודה <code>argocd app get</code> מראה למה מחכים.</li><li>אם יש ב-chart אפילו hook אחד של Argo CD, כל ה-Helm hooks שבו לא רצים. אל תערבב בין השניים.</li></ul>`
  },
  lessons: ["k8s-argocd"]
},
{
  id: "argo-ignore-differences", track: "argo", level: 2, kind: "fix", minutes: 20,
  title: { en: "Stop the fight between self-heal and the HPA", he: "עצור את המלחמה בין self-heal ל-HPA" },
  why: { en: "Git says 3 replicas, the HPA says 9, and self-heal resets it in the middle of peak traffic. The quick fix, ignoring the whole spec, hides real drift.", he: "ב-git כתוב 3 replicas, ה-HPA אומר 9, ו-self-heal מאפס את זה באמצע שעת העומס. התיקון המהיר, להתעלם מכל ה-spec, מסתיר drift אמיתי." },
  learn: {
    en: `<p>Some fields belong to a controller, not to git. <code>ignoreDifferences</code> removes them from the comparison. Point to them with a JSON pointer or with a jq path:</p>
<pre>spec:
  ignoreDifferences:
    - group: batch               # without the version; the core group is ""
      kind: CronJob
      name: report               # leave name out to match every CronJob
      jsonPointers:
        - /spec/suspend
    - group: apps
      kind: StatefulSet
      jqPathExpressions:         # when the field is inside a list
        - .spec.template.spec.containers[].resources
        - .spec.template.spec.initContainers[] | select(.name == "injected")</pre>
<p>A JSON pointer reaches a list only by a fixed index (<code>/spec/list/0/x</code>). In jq, <code>[]</code> means every item.</p>
<p>This changes only the <b>comparison</b>. When something else is out of sync, Argo CD still applies the whole manifest, with the ignored field in it. The sync option <code>RespectIgnoreDifferences=true</code> keeps the live value during the sync too.</p>`,
    he: `<p>יש שדות ששייכים ל-controller ולא ל-git. השדה <code>ignoreDifferences</code> מוציא אותם מההשוואה. מצביעים עליהם עם JSON pointer או עם נתיב jq:</p>
<pre>spec:
  ignoreDifferences:
    - group: batch               # without the version; the core group is ""
      kind: CronJob
      name: report               # leave name out to match every CronJob
      jsonPointers:
        - /spec/suspend
    - group: apps
      kind: StatefulSet
      jqPathExpressions:         # when the field is inside a list
        - .spec.template.spec.containers[].resources
        - .spec.template.spec.initContainers[] | select(.name == "injected")</pre>
<p>ה-JSON pointer מגיע לתוך רשימה רק לפי אינדקס קבוע (<code>/spec/list/0/x</code>). ב-jq, הסימון <code>[]</code> פירושו כל האיברים.</p>
<p>זה משפיע רק על <b>ההשוואה</b>. כשמשהו אחר לא מסונכרן, Argo CD עדיין מחיל את כל ה-manifest, כולל השדה שהתעלמנו ממנו. האפשרות <code>RespectIgnoreDifferences=true</code> שומרת על הערך החי גם בזמן הסנכרון.</p>`
  },
  task: {
    en: `<p>The current drift is in <code>drift.txt</code>. Fix <code>app.yaml</code>, using JSON pointers or jq paths:</p><ul><li>ignore the replica count of the Deployment <code>web</code>, because its HPA owns it;</li><li>ignore <code>caBundle</code> in <b>every</b> webhook of the MutatingWebhookConfiguration <code>web-injector</code>, because cert-manager writes it. The number of webhooks changes between versions;</li><li>nothing else is ignored: the image of <code>web</code>, the replica count of the Deployment <code>worker</code> and the other webhook fields must still show drift;</li><li>a sync that starts for another reason must not reset the ignored fields;</li><li>automated sync with <code>prune</code> and <code>selfHeal</code> stays on.</li></ul>`,
    he: `<p>ה-drift הנוכחי נמצא ב-<code>drift.txt</code>. תקן את <code>app.yaml</code> בעזרת JSON pointers או נתיבי jq:</p><ul><li>התעלם ממספר ה-replicas של ה-Deployment <code>web</code>, כי הוא שייך ל-HPA.</li><li>התעלם מ-<code>caBundle</code> ב<b>כל</b> webhook של ה-MutatingWebhookConfiguration בשם <code>web-injector</code>, כי cert-manager כותב אותו. מספר ה-webhooks משתנה בין גרסאות.</li><li>לא מתעלמים משום דבר אחר: ה-image של <code>web</code>, מספר ה-replicas של ה-Deployment <code>worker</code> ושאר השדות של ה-webhooks חייבים עדיין להראות drift.</li><li>סנכרון שהתחיל מסיבה אחרת לא יאפס את השדות האלה.</li><li>הסנכרון האוטומטי עם <code>prune</code> ו-<code>selfHeal</code> נשאר פעיל.</li></ul>`
  },
  files: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/web-config.git
    targetRevision: main
    path: overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: web
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
  ignoreDifferences:
    - group: apps
      kind: Deployment
      jsonPointers:
        - /spec
    - group: admissionregistration.k8s.io/v1
      kind: MutatingWebhookConfiguration
      jsonPointers:
        - /webhooks/0/clientConfig/caBundle
` },
  given: { "drift.txt": `$ argocd app diff web          (git on the left, the cluster on the right)

===== apps/Deployment web/web ======
   replicas: 3              |    replicas: 9                # the HPA, 14:02

===== apps/Deployment web/worker ======
   replicas: 2              |    replicas: 1                # somebody ran kubectl scale

===== admissionregistration.k8s.io/MutatingWebhookConfiguration /web-injector ======
 webhooks:
 - name: pods.injector.example.com
   clientConfig:
     service: {name: injector, namespace: web, path: /pods}
                            >    caBundle: LS0tLS1CRUdJTi...  # cert-manager
 - name: jobs.injector.example.com
   clientConfig:
     service: {name: injector, namespace: web, path: /jobs}
                            >    caBundle: LS0tLS1CRUdJTi...  # cert-manager
` },
  checks: [
    { t: { en: "The HPA may change the replicas of <code>web</code>", he: "ל-HPA מותר לשנות את ה-replicas של <code>web</code>" }, run: async (T) => { const a = await one(T, "Application", "web"), o = ignored(T, a, dep("web", 9)); T.ok(o.spec == null || o.spec.replicas == null, "spec.replicas of the Deployment web still shows as drift"); } },
    { t: { en: "Other drift in Deployments is still visible", he: "drift אחר ב-Deployments עדיין נראה" }, run: async (T) => { const a = await one(T, "Application", "web"), w = ignored(T, a, dep("web", 9)), k = ignored(T, a, dep("worker", 1)); T.ok(w.spec && w.spec.template && T.container(w).image, "a manual change of the image of web is hidden now"); T.ok(k.spec && k.spec.replicas === 1, "the replica count of worker is ignored too, but no HPA owns it"); T.eq(k, dep("worker", 1), "the Deployment worker after the ignore rules"); const x = dep("web", 9); delete x.spec.replicas; if (w.spec) delete w.spec.replicas; T.eq(w, x, "the Deployment web without replicas"); } },
    { t: { en: "<code>caBundle</code> is ignored in every webhook, and only that", he: "רק <code>caBundle</code> לא נבדק, ובכל ה-webhooks" }, run: async (T) => { const a = await one(T, "Application", "web"), o = ignored(T, a, hook("web-injector", 3)), l = o.webhooks || []; T.eq(l.length, 3, "the number of webhooks still compared"); l.forEach((w, i) => T.ok(w.clientConfig && !("caBundle" in w.clientConfig), w.clientConfig ? `caBundle of webhook ${i} still shows as drift` : `the whole clientConfig of webhook ${i} is ignored`)); const x = hook("web-injector", 3); x.webhooks.forEach(w => delete w.clientConfig.caBundle); T.eq(o, x, "the webhook configuration without caBundle"); } },
    { t: { en: "A sync for another reason keeps the live values", he: "סנכרון מסיבה אחרת שומר על הערכים החיים" }, run: async (T) => { const p = (await one(T, "Application", "web")).spec.syncPolicy || {}; T.ok((p.syncOptions || []).includes("RespectIgnoreDifferences=true"), "the next image change will also apply replicas: 3 from git; a sync option is missing"); T.eq([(p.automated || {}).prune, (p.automated || {}).selfHeal], [true, true], "automated.prune, automated.selfHeal"); T.ok(p.automated.enabled !== false, "automated sync was turned off"); } }
  ],
  solution: { "app.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Application
metadata:
  name: web
  namespace: argocd
spec:
  project: shop
  source:
    repoURL: https://git.example.com/shop/web-config.git
    targetRevision: main
    path: overlays/prod
  destination:
    server: https://kubernetes.default.svc
    namespace: web
  syncPolicy:
    automated:
      prune: true
      selfHeal: true
    syncOptions:
      - RespectIgnoreDifferences=true
  ignoreDifferences:
    - group: apps
      kind: Deployment
      name: web
      jsonPointers:
        - /spec/replicas
    - group: admissionregistration.k8s.io
      kind: MutatingWebhookConfiguration
      name: web-injector
      jqPathExpressions:
        - .webhooks[]?.clientConfig.caBundle
` },
  hints: [
    { en: `Make each rule as narrow as possible: add <code>name</code>, and go down to the exact field. The group has no version in it.`, he: `צמצם כל כלל כמה שאפשר: הוסף <code>name</code>, ורד עד לשדה המדויק. ב-group לא כותבים גרסה.` },
    { en: `For a list of unknown length use jq: <code>.webhooks[]?.clientConfig.caBundle</code>. Then add <code>RespectIgnoreDifferences=true</code> to <code>syncOptions</code>.`, he: `לרשימה באורך לא ידוע השתמש ב-jq: <code>.webhooks[]?.clientConfig.caBundle</code>. אחר כך הוסף <code>RespectIgnoreDifferences=true</code> ל-<code>syncOptions</code>.` }
  ],
  after: {
    en: `<ul><li>For an HPA the cleanest fix is to delete <code>replicas</code> from git. Do it carefully: with client-side apply, removing the field can scale the Deployment to 1 for a moment.</li><li><code>RespectIgnoreDifferences</code> works only when the object already exists. The first sync applies git as it is.</li><li>There is also <code>managedFieldsManagers</code>: ignore everything a named controller owns. It is short, and it hides more than you think.</li><li>Rules that every app needs belong in <code>resource.customizations.ignoreDifferences.&lt;group_kind&gt;</code> in <code>argocd-cm</code>, not in fifty Applications.</li></ul>`,
    he: `<ul><li>הפתרון הנקי ביותר ל-HPA הוא למחוק את <code>replicas</code> מ-git. עשה את זה בזהירות: עם client-side apply, הסרת השדה עלולה להוריד לרגע את ה-Deployment ל-replica אחד.</li><li>האפשרות <code>RespectIgnoreDifferences</code> עובדת רק כשהאובייקט כבר קיים. הסנכרון הראשון מחיל את git כמו שהוא.</li><li>קיים גם <code>managedFieldsManagers</code>: להתעלם מכל מה ש-controller מסוים מחזיק. זה קצר, וזה מסתיר יותר ממה שנדמה לך.</li><li>כללים שכל אפליקציה צריכה שייכים ל-<code>resource.customizations.ignoreDifferences.&lt;group_kind&gt;</code> ב-<code>argocd-cm</code>, ולא לחמישים Applications.</li></ul>`
  },
  lessons: ["k8s-autoscaler-vs-gitops", "k8s-argocd"]
},
{
  id: "argo-appset-envs", track: "argo", level: 3, kind: "write", minutes: 20,
  title: { en: "One ApplicationSet for every cluster, with prod on manual sync", he: "ApplicationSet אחד לכל ה-cluster-ים, ו-prod בסנכרון ידני" },
  why: { en: "Twelve almost identical Application files drift apart. One ApplicationSet replaces them, and one careless template can also change all twelve at once.", he: "שנים עשר קובצי Application כמעט זהים מתרחקים זה מזה עם הזמן. ApplicationSet אחד מחליף אותם, אבל גם template רשלני אחד משנה את כל השנים עשר יחד." },
  learn: {
    en: `<p>A <b>generator</b> makes a list of parameter sets, and the <b>template</b> is rendered once per set. The <code>clusters</code> generator gives one set per cluster registered in Argo CD, with <code>.name</code>, <code>.server</code> and <code>.metadata.labels</code>.</p>
<pre>spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]   # a typo fails instead of printing &lt;no value&gt;
  generators:
    - clusters:
        selector: { matchLabels: { team: shop } }
  template: { metadata: { name: 'web-{{.name}}' }, ... }</pre>
<p>The template can only fill <b>strings</b>. For a structure that depends on the cluster, use <code>templatePatch</code>: a text template that gives YAML, merged into each Application.</p>
<pre>  templatePatch: |
    {{- if eq .metadata.labels.env "dev" }}
    spec: { syncPolicy: { automated: { prune: true } } }
    {{- end }}</pre>`,
    he: `<p>ה-<b>generator</b> מייצר רשימה של סטים של פרמטרים, וה-<b>template</b> מרונדר פעם אחת לכל סט. ה-generator בשם <code>clusters</code> נותן סט לכל cluster שרשום ב-Argo CD, עם <code>.name</code>, <code>.server</code> ו-<code>.metadata.labels</code>.</p>
<pre>spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]   # a typo fails instead of printing &lt;no value&gt;
  generators:
    - clusters:
        selector: { matchLabels: { team: shop } }
  template: { metadata: { name: 'web-{{.name}}' }, ... }</pre>
<p>ה-template יודע למלא רק <b>מחרוזות</b>. כשמבנה שלם תלוי ב-cluster, משתמשים ב-<code>templatePatch</code>: טקסט שמתרנדר ל-YAML ומתמזג לתוך כל Application.</p>
<pre>  templatePatch: |
    {{- if eq .metadata.labels.env "dev" }}
    spec: { syncPolicy: { automated: { prune: true } } }
    {{- end }}</pre>`
  },
  task: {
    en: `<p>Finish <code>appset.yaml</code>. The clusters are in <code>clusters.json</code>.</p><ul><li>one Application <code>web-&lt;cluster name&gt;</code> for every cluster with the label <code>team: shop</code>, and no others;</li><li>source path <code>overlays/&lt;env label&gt;</code>, destination: that cluster's server, namespace <code>web</code>;</li><li>automated sync with <code>prune</code> and <code>selfHeal</code> everywhere <b>except</b> prod;</li><li>a missing key must fail the render.</li></ul>`,
    he: `<p>השלם את <code>appset.yaml</code>. ה-cluster-ים נמצאים ב-<code>clusters.json</code>.</p><ul><li>Application אחד בשם <code>web-&lt;cluster name&gt;</code> לכל cluster עם ה-label <code>team: shop</code>, ולא לאחרים.</li><li>ה-path של ה-source הוא <code>overlays/&lt;env label&gt;</code>, והיעד הוא ה-server של אותו cluster, ב-namespace <code>web</code>.</li><li>סנכרון אוטומטי עם <code>prune</code> ו-<code>selfHeal</code> בכל מקום <b>חוץ</b> מ-prod.</li><li>מפתח חסר חייב להכשיל את הרינדור.</li></ul>`
  },
  files: { "appset.yaml": `apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: web
  namespace: argocd
spec:
  goTemplate: true
  generators:
    - clusters: {}
  template:
    metadata:
      name: 'web-{{.name}}'
    spec:
      project: shop
      source:
        repoURL: https://git.example.com/shop/web-config.git
        targetRevision: main
        path: overlays/prod
      destination:
        server: https://kubernetes.default.svc
        namespace: web
      syncPolicy:
        automated:
          prune: true
          selfHeal: true
` },
  given: { "clusters.json": `[
  {"name": "dev-eu", "server": "https://dev-eu.example.com", "metadata": {"labels": {"team": "shop", "env": "dev"}}},
  {"name": "stg-eu", "server": "https://stg-eu.example.com", "metadata": {"labels": {"team": "shop", "env": "staging"}}},
  {"name": "prod-eu", "server": "https://prod-eu.example.com", "metadata": {"labels": {"team": "shop", "env": "prod"}}},
  {"name": "prod-us", "server": "https://prod-us.example.com", "metadata": {"labels": {"team": "shop", "env": "prod"}}},
  {"name": "data-eu", "server": "https://data-eu.example.com", "metadata": {"labels": {"team": "data", "env": "prod"}}}
]
` },
  preview: { cmd: "argocd appset generate appset.yaml", run: async (T) => { const r = await T.appset("appset.yaml", { clusters: JSON.parse(T.src("clusters.json")) }); return T.errors(r).join("\n") + "\n" + r.text; } },
  checks: [
    { t: { en: "Exactly the four shop clusters get an Application", he: "בדיוק ארבעת ה-cluster-ים של shop מקבלים Application" }, run: async (T) => { const r = T.valid(await T.appset("appset.yaml", { clusters: JSON.parse(T.src("clusters.json")) })); T.eq(T.all(r, "Application").map(a => a.metadata.name).sort(), ["web-dev-eu", "web-prod-eu", "web-prod-us", "web-stg-eu"], "applications"); } },
    { t: { en: "Each one deploys its own overlay to its own cluster", he: "כל אחד פורס את ה-overlay שלו ל-cluster שלו" }, run: async (T) => { const r = await T.appset("appset.yaml", { clusters: JSON.parse(T.src("clusters.json")) }); for (const [n, env] of [["dev-eu", "dev"], ["stg-eu", "staging"], ["prod-us", "prod"]]) { const s = T.get(r, "Application", "web-" + n).spec; T.eq([s.source.path, s.destination.server, s.destination.namespace], ["overlays/" + env, `https://${n}.example.com`, "web"], "web-" + n); } } },
    { t: { en: "dev and staging sync by themselves, prod waits for a person", he: "dev ו-staging מסתנכרנים לבד, ו-prod מחכה לאדם" }, run: async (T) => { const r = await T.appset("appset.yaml", { clusters: JSON.parse(T.src("clusters.json")) }); for (const n of ["dev-eu", "stg-eu"]) { const a = (T.get(r, "Application", "web-" + n).spec.syncPolicy || {}).automated || {}; T.eq([a.prune, a.selfHeal], [true, true], `web-${n} prune, selfHeal`); } for (const n of ["prod-eu", "prod-us"]) T.ok(!(T.get(r, "Application", "web-" + n).spec.syncPolicy || {}).automated, `web-${n} still has automated sync`); } },
    { t: { en: "A cluster without the env label fails the render instead of deploying to \"overlays/&lt;no value&gt;\"", he: "cluster בלי ה-label env מכשיל את הרינדור, ולא נפרס אל \"overlays/&lt;no value&gt;\"" }, run: async (T) => { T.invalid(await T.appset("appset.yaml", { clusters: [{ name: "new", server: "https://new.example.com", metadata: { labels: { team: "shop" } } }] }), /no entry for key|missingkey/, "a cluster without the env label"); } }
  ],
  solution: { "appset.yaml": `apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: web
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - clusters:
        selector:
          matchLabels:
            team: shop
  template:
    metadata:
      name: 'web-{{.name}}'
    spec:
      project: shop
      source:
        repoURL: https://git.example.com/shop/web-config.git
        targetRevision: main
        path: 'overlays/{{.metadata.labels.env}}'
      destination:
        server: '{{.server}}'
        namespace: web
  templatePatch: |
    {{- if ne .metadata.labels.env "prod" }}
    spec:
      syncPolicy:
        automated:
          prune: true
          selfHeal: true
    {{- end }}
` },
  hints: [
    { en: `Take <code>syncPolicy</code> out of the template and add it back in <code>templatePatch</code>, only when the env is not prod.`, he: `הוצא את <code>syncPolicy</code> מה-template והחזר אותו דרך <code>templatePatch</code>, רק כשה-env הוא לא prod.` },
    { en: `The selector goes inside the generator: <code>clusters: { selector: { matchLabels: { team: shop } } }</code>. The label is <code>{{.metadata.labels.env}}</code>.`, he: `ה-selector נכנס בתוך ה-generator: <code>clusters: { selector: { matchLabels: { team: shop } } }</code>. ה-label הוא <code>{{.metadata.labels.env}}</code>.` }
  ],
  after: {
    en: `<ul><li>Removing a cluster's label deletes its Application, and with the resources finalizer also everything it deployed. Set <code>spec.syncPolicy.preserveResourcesOnDeletion: true</code> on the ApplicationSet for prod.</li><li><code>applicationsSync: create-update</code> stops the controller from deleting Applications at all.</li><li>For staged changes across many clusters, look at <code>strategy: RollingSync</code>: it waits until one group is healthy before the next.</li><li>Review the <b>generated</b> Applications in the pull request, not only the template.</li></ul>`,
    he: `<ul><li>אם מורידים את ה-label מ-cluster, ה-Application שלו נמחק, ועם ה-finalizer של resources נמחק גם כל מה שהוא פרס. ב-prod הגדר על ה-ApplicationSet את <code>spec.syncPolicy.preserveResourcesOnDeletion: true</code>.</li><li>הערך <code>applicationsSync: create-update</code> מונע מה-controller למחוק Applications בכלל.</li><li>כשמשנים הרבה cluster-ים בשלבים, כדאי להכיר את <code>strategy: RollingSync</code>: הוא מחכה שקבוצה אחת תהיה בריאה לפני שהוא ממשיך לבאה.</li><li>ב-pull request עשה review ל-Applications ש<b>נוצרו</b>, לא רק ל-template.</li></ul>`
  }
}
,
{
  id: "argo-appset-matrix", track: "argo", level: 3, kind: "write", minutes: 25,
  title: { en: "Every app on every cluster, with a matrix generator", he: "כל אפליקציה בכל cluster, עם matrix generator" },
  why: { en: "Three clusters and four apps are twelve Applications. With a matrix, a new folder in git or a new cluster is enough, and nobody has to remember the other eleven files.", he: "שלושה cluster-ים וארבע אפליקציות הם שנים עשר Applications. עם matrix מספיק להוסיף תיקייה ב-git או cluster חדש, ואף אחד לא צריך לזכור את אחד עשר הקבצים האחרים." },
  learn: {
    en: `<p>The <code>matrix</code> generator takes <b>exactly two</b> child generators and gives every combination of their parameters. The parameters of both are merged into one set.</p>
<pre>generators:
  - matrix:
      generators:
        - list:
            elements: [{ region: eu }, { region: us }]
        - git:
            repoURL: https://git.example.com/finance/config.git
            revision: main
            directories:
              - path: jobs/*
              - path: jobs/old-*      # and not these
                exclude: true</pre>
<p>For the folder <code>jobs/Daily_Report</code>, the git directory generator gives:</p>
<table><tr><td><code>.path.path</code></td><td><code>jobs/Daily_Report</code></td></tr><tr><td><code>.path.basename</code></td><td><code>Daily_Report</code></td></tr><tr><td><code>.path.basenameNormalized</code></td><td><code>daily-report</code></td></tr></table>
<p>Names of Kubernetes objects allow only lowercase letters, digits, <code>-</code> and <code>.</code>, so use the normalized form for names. A namespace name allows no dots.</p>
<p>A field can hold a whole Go template: <code>'{{ if eq .region "eu" }}a{{ else }}b{{ end }}'</code>.</p>`,
    he: `<p>ה-generator בשם <code>matrix</code> מקבל <b>בדיוק שני</b> generators פנימיים, ונותן כל צירוף של הפרמטרים שלהם. הפרמטרים של שניהם מתמזגים לסט אחד.</p>
<pre>generators:
  - matrix:
      generators:
        - list:
            elements: [{ region: eu }, { region: us }]
        - git:
            repoURL: https://git.example.com/finance/config.git
            revision: main
            directories:
              - path: jobs/*
              - path: jobs/old-*      # and not these
                exclude: true</pre>
<p>עבור התיקייה <code>jobs/Daily_Report</code>, ה-generator של תיקיות git נותן:</p>
<table><tr><td><code>.path.path</code></td><td><code>jobs/Daily_Report</code></td></tr><tr><td><code>.path.basename</code></td><td><code>Daily_Report</code></td></tr><tr><td><code>.path.basenameNormalized</code></td><td><code>daily-report</code></td></tr></table>
<p>בשמות של אובייקטים ב-Kubernetes מותרים רק אותיות קטנות, ספרות, <code>-</code> ו-<code>.</code>, ולכן לשמות משתמשים בצורה המנורמלת. בשם של namespace אסור גם לשים נקודה.</p>
<p>שדה יכול להכיל Go template שלם: <code>'{{ if eq .region "eu" }}a{{ else }}b{{ end }}'</code>.</p>`
  },
  task: {
    en: `<p>Write <code>appset.yaml</code>. The clusters are in <code>clusters.json</code> and the folders of the repository in <code>repo-dirs.json</code>.</p><ul><li>one Application for every folder directly under <code>apps/</code>, on every cluster with the label <code>tier: workload</code>. Folders whose name starts with <code>experimental-</code> are skipped;</li><li>name: <code>&lt;cluster name&gt;-&lt;app&gt;</code>, and destination namespace: <code>&lt;app&gt;</code>, where <code>&lt;app&gt;</code> is the normalized folder name;</li><li>source path: the folder exactly as it is written in git;</li><li>destination: that cluster;</li><li>clusters with <code>env: prod</code> follow the branch <code>release</code>, all others follow <code>main</code>;</li><li>new folders and new clusters are picked up without editing the file.</li></ul>`,
    he: `<p>כתוב את <code>appset.yaml</code>. ה-cluster-ים נמצאים ב-<code>clusters.json</code>, והתיקיות של ה-repository ב-<code>repo-dirs.json</code>.</p><ul><li>Application אחד לכל תיקייה שנמצאת ישירות תחת <code>apps/</code>, בכל cluster עם ה-label <code>tier: workload</code>. תיקיות ששמן מתחיל ב-<code>experimental-</code> לא נכללות.</li><li>השם הוא <code>&lt;cluster name&gt;-&lt;app&gt;</code>, וה-namespace של היעד הוא <code>&lt;app&gt;</code>, כאשר <code>&lt;app&gt;</code> הוא שם התיקייה המנורמל.</li><li>ה-path של ה-source הוא התיקייה בדיוק כמו שהיא כתובה ב-git.</li><li>היעד הוא אותו cluster.</li><li>cluster-ים עם <code>env: prod</code> עוקבים אחרי ה-branch <code>release</code>, וכל השאר אחרי <code>main</code>.</li><li>תיקיות חדשות ו-cluster-ים חדשים נקלטים בלי לערוך את הקובץ.</li></ul>`
  },
  files: { "appset.yaml": `apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: apps
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - git:
        repoURL: https://git.example.com/shop/platform.git
        revision: main
        directories:
          - path: apps/*
  template:
    metadata:
      name: '{{.path.basename}}'
    spec:
      project: shop
      source:
        repoURL: https://git.example.com/shop/platform.git
        targetRevision: main
        path: '{{.path.path}}'
      destination:
        server: https://kubernetes.default.svc
        namespace: '{{.path.basename}}'
` },
  given: {
    "clusters.json": `[
  {"name": "dev-eu", "server": "https://dev-eu.example.com", "metadata": {"labels": {"tier": "workload", "env": "dev"}}},
  {"name": "prod-eu", "server": "https://prod-eu.example.com", "metadata": {"labels": {"tier": "workload", "env": "prod"}}},
  {"name": "prod-us", "server": "https://prod-us.example.com", "metadata": {"labels": {"tier": "workload", "env": "prod"}}},
  {"name": "ops", "server": "https://ops.example.com", "metadata": {"labels": {"tier": "management", "env": "prod"}}}
]
`,
    "repo-dirs.json": `["apps/web", "apps/api", "apps/Search_API", "apps/experimental-ml", "docs", "tools/ci"]
`
  },
  preview: { cmd: "argocd appset generate appset.yaml -o wide", run: async (T) => { const r = await matrix(T), e = T.errors(r); return e.join("\n") + "\n" + T.all(r, "Application").map(a => { const s = a.spec.source || {}, d = a.spec.destination || {}; return `${a.metadata.name.padEnd(20)} ${String(s.path).padEnd(18)} ${String(s.targetRevision).padEnd(9)} ${d.server || d.name}  ns ${d.namespace}`; }).join("\n"); } },
  checks: [
    { t: { en: "Three apps on three workload clusters give nine Applications", he: "שלוש אפליקציות על שלושה cluster-ים של workload הן תשעה Applications" }, run: async (T) => { const r = T.valid(await matrix(T)); T.eq(T.all(r, "Application").map(a => a.metadata.name).sort(), ["dev-eu", "prod-eu", "prod-us"].flatMap(c => ["api", "search-api", "web"].map(a => `${c}-${a}`)).sort(), "applications"); } },
    { t: { en: "Each one takes its folder to its own cluster and namespace", he: "כל אחד לוקח את התיקייה שלו ל-cluster ול-namespace שלו" }, run: async (T) => { const r = T.valid(await matrix(T)); for (const [n, c, p, ns] of [["prod-us-web", "prod-us", "apps/web", "web"], ["dev-eu-search-api", "dev-eu", "apps/Search_API", "search-api"], ["prod-eu-api", "prod-eu", "apps/api", "api"]]) { const a = T.get(r, "Application", n).spec, d = a.destination; T.eq(a.source.path, p, `${n}: source.path`); T.ok(d.server ? d.server === `https://${c}.example.com` : d.name === c, `${n} deploys to ${d.server || d.name || "no cluster"}; expected the cluster ${c}`); T.eq(d.namespace, ns, `${n}: destination.namespace`); } } },
    { t: { en: "prod follows <code>release</code>, the rest follow <code>main</code>", he: "prod עוקב אחרי <code>release</code>, והשאר אחרי <code>main</code>" }, run: async (T) => { const r = T.valid(await matrix(T)); for (const [n, b] of [["dev-eu-web", "main"], ["prod-eu-web", "release"], ["prod-us-search-api", "release"]]) T.eq(T.get(r, "Application", n).spec.source.targetRevision, b, `${n}: targetRevision`); } },
    { t: { en: "A new folder and a new cluster need no edit", he: "תיקייה חדשה ו-cluster חדש לא דורשים עריכה" }, run: async (T) => { const r = T.valid(await matrix(T, { dirs: ["apps/Cart_Service", "apps/web", "apps/experimental-x", "charts/web"], clusters: [{ name: "stg-us", server: "https://stg-us.example.com", metadata: { labels: { tier: "workload", env: "staging" } } }, { name: "prod-ap", server: "https://prod-ap.example.com", metadata: { labels: { tier: "workload", env: "prod" } } }] })); T.eq(T.all(r, "Application").map(a => [a.metadata.name, a.spec.source.targetRevision].join(" ")).sort(), ["prod-ap-cart-service release", "prod-ap-web release", "stg-us-cart-service main", "stg-us-web main"], "applications and branches after adding apps/Cart_Service, stg-us and prod-ap"); } }
  ],
  solution: { "appset.yaml": `apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: apps
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - matrix:
        generators:
          - clusters:
              selector:
                matchLabels:
                  tier: workload
          - git:
              repoURL: https://git.example.com/shop/platform.git
              revision: main
              directories:
                - path: apps/*
                - path: apps/experimental-*
                  exclude: true
  template:
    metadata:
      name: '{{.name}}-{{.path.basenameNormalized}}'
    spec:
      project: shop
      source:
        repoURL: https://git.example.com/shop/platform.git
        targetRevision: '{{ if eq .metadata.labels.env "prod" }}release{{ else }}main{{ end }}'
        path: '{{.path.path}}'
      destination:
        server: '{{.server}}'
        namespace: '{{.path.basenameNormalized}}'
` },
  hints: [
    { en: `Wrap the git generator in <code>matrix.generators</code> and put a <code>clusters</code> generator with a <code>selector</code> next to it. The skipped folders are a second <code>directories</code> entry with <code>exclude: true</code>.`, he: `עטוף את ה-generator של git ב-<code>matrix.generators</code>, ושים לידו generator של <code>clusters</code> עם <code>selector</code>. התיקיות שלא נכללות הן איבר נוסף ב-<code>directories</code>, עם <code>exclude: true</code>.` },
    { en: `The name is <code>'{{.name}}-{{.path.basenameNormalized}}'</code>, and the branch is an <code>if</code> on <code>.metadata.labels.env</code> inside <code>targetRevision</code>.`, he: `השם הוא <code>'{{.name}}-{{.path.basenameNormalized}}'</code>, וה-branch נקבע עם <code>if</code> על <code>.metadata.labels.env</code> בתוך <code>targetRevision</code>.` }
  ],
  after: {
    en: `<ul><li>Here the folder <b>list</b> comes from <code>main</code>, while prod deploys from <code>release</code>. A new folder makes a prod Application before <code>release</code> has it, and that Application shows an error until the merge.</li><li>Renaming a folder deletes one Application and makes another, together with its resources. Treat names in <code>apps/</code> as an API.</li><li>The second generator of a matrix can use parameters of the first one, for example a git path with <code>{{.name}}</code> in it. A matrix can be nested only one level deep.</li><li>The local cluster (<code>in-cluster</code>) has no labels until you create a cluster Secret for it, so a selector skips it silently.</li></ul>`,
    he: `<ul><li>כאן <b>רשימת</b> התיקיות מגיעה מ-<code>main</code>, אבל prod פורס מ-<code>release</code>. תיקייה חדשה יוצרת Application ב-prod עוד לפני שהיא קיימת ב-<code>release</code>, והוא מראה שגיאה עד ה-merge.</li><li>שינוי שם של תיקייה מוחק Application אחד ויוצר אחר, יחד עם ה-resources שלו. התייחס לשמות ב-<code>apps/</code> כמו ל-API.</li><li>ה-generator השני ב-matrix יכול להשתמש בפרמטרים של הראשון, למשל נתיב git שיש בו <code>{{.name}}</code>. אפשר לקנן matrix רק ברמה אחת.</li><li>ל-cluster המקומי (<code>in-cluster</code>) אין labels עד שיוצרים עבורו cluster Secret, ולכן selector מדלג עליו בשקט.</li></ul>`
  },
  lessons: ["k8s-gitops-at-scale"]
},
{
  id: "argo-canary-steps", track: "argo", level: 3, kind: "refactor", minutes: 25,
  title: { en: "Turn a Deployment into a canary with real traffic weights", he: "הפוך Deployment ל-canary עם משקלי תעבורה אמיתיים" },
  why: { en: "A RollingUpdate gives a bad version to everybody within a minute. A canary gives it to 5% of the requests and stops there.", he: "RollingUpdate נותן גרסה גרועה לכולם תוך דקה. canary נותן אותה ל-5% מהבקשות ועוצר שם." },
  learn: {
    en: `<p>A <b>Rollout</b> has the same <code>spec</code> as a Deployment, except for <code>strategy</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Rollout
spec:
  replicas: 4
  selector: ...
  template: ...
  strategy:
    canary:
      steps:
        - setWeight: 10
        - pause: { duration: 2m }     # goes on by itself
        - setWeight: 30
        - pause: {}                   # waits until someone promotes</pre>
<p>Without traffic routing, the weight is only a <b>pod ratio</b>: with 4 pods, 10% means one pod of four, which is 25% of the traffic.</p>
<p>For exact weights you give the Rollout <b>two Services</b> and a router. Both Services have the same selector. The controller adds a <code>rollouts-pod-template-hash</code> to each one, so that one reaches only the stable pods and the other only the canary pods, and it changes the weights in the route.</p>
<pre>    canary:
      stableService: billing-stable
      canaryService: billing-canary
      trafficRouting:
        plugins:
          argoproj-labs/gatewayAPI:   # Gateway API, through a plugin
            httpRoute: billing
            namespace: finance</pre>`,
    he: `<p>ל-<b>Rollout</b> יש אותו <code>spec</code> כמו ל-Deployment, חוץ מ-<code>strategy</code>:</p>
<pre>apiVersion: argoproj.io/v1alpha1
kind: Rollout
spec:
  replicas: 4
  selector: ...
  template: ...
  strategy:
    canary:
      steps:
        - setWeight: 10
        - pause: { duration: 2m }     # goes on by itself
        - setWeight: 30
        - pause: {}                   # waits until someone promotes</pre>
<p>בלי ניתוב תעבורה, המשקל הוא רק <b>יחס בין Pod-ים</b>: עם 4 Pod-ים, 10% פירושם Pod אחד מתוך ארבעה, כלומר 25% מהתעבורה.</p>
<p>כדי לקבל משקלים מדויקים נותנים ל-Rollout <b>שני Services</b> ו-router. לשני ה-Services יש אותו selector. ה-controller מוסיף לכל אחד <code>rollouts-pod-template-hash</code>, כך שאחד מגיע רק ל-Pod-ים היציבים והשני רק ל-canary, והוא גם משנה את המשקלים ב-route.</p>
<pre>    canary:
      stableService: billing-stable
      canaryService: billing-canary
      trafficRouting:
        plugins:
          argoproj-labs/gatewayAPI:   # Gateway API, through a plugin
            httpRoute: billing
            namespace: finance</pre>`
  },
  task: {
    en: `<p>The platform team already prepared the route in <code>route.txt</code>. Change <code>rollout.yaml</code>:</p><ul><li>a Rollout <code>web</code> replaces the Deployment <code>web</code>, with the same replicas, selector and pod template. No Deployment is left;</li><li>two Services, <code>web-stable</code> and <code>web-canary</code>, replace the Service <code>web</code>. They keep its port, target port and selector;</li><li>traffic is split by the HTTPRoute <code>web</code> in the namespace <code>shop</code>, through the plugin <code>argoproj-labs/gatewayAPI</code>;</li><li>steps: 5% for 5 minutes, then 25% for 10 minutes, then 50% until a person promotes, and then everybody.</li></ul>`,
    he: `<p>צוות הפלטפורמה כבר הכין את ה-route שב-<code>route.txt</code>. שנה את <code>rollout.yaml</code>:</p><ul><li>Rollout בשם <code>web</code> מחליף את ה-Deployment <code>web</code>, עם אותם replicas, selector ו-pod template. לא נשאר Deployment.</li><li>שני Services, <code>web-stable</code> ו-<code>web-canary</code>, מחליפים את ה-Service <code>web</code>. הם שומרים על ה-port, ה-target port וה-selector שלו.</li><li>התעבורה מתחלקת דרך ה-HTTPRoute <code>web</code> ב-namespace <code>shop</code>, בעזרת ה-plugin <code>argoproj-labs/gatewayAPI</code>.</li><li>השלבים: 5% למשך 5 דקות, אחר כך 25% למשך 10 דקות, אחר כך 50% עד שאדם מאשר, ואז כולם.</li></ul>`
  },
  files: { "rollout.yaml": `apiVersion: apps/v1
kind: Deployment
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 25%, maxUnavailable: 0 }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.4.1
          ports:
            - { name: http, containerPort: 8080 }
          readinessProbe:
            httpGet: { path: /healthz, port: http }
          resources:
            requests: { cpu: 200m, memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  selector: { app: web }
  ports:
    - { name: http, port: 80, targetPort: http }
` },
  given: { "route.txt": `apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: web
  namespace: shop
spec:
  parentRefs:
    - { name: public, namespace: gateway }
  hostnames: [shop.example.com]
  rules:
    - backendRefs:
        - { name: web-stable, port: 80 }     # the controller sets the weights
        - { name: web-canary, port: 80 }
` },
  checks: [
    { t: { en: "Everything is valid, and a Rollout replaced the Deployment", he: "הכול תקין, ו-Rollout החליף את ה-Deployment" }, run: async (T) => { const r = T.valid(await T.k8s()); T.eq(T.get(r, "Rollout", "web").metadata.namespace, "shop", "namespace of the Rollout"); T.ok(!T.find(r, "Deployment"), "a Deployment is still there; two controllers would run the same pods"); } },
    { t: { en: "The pods did not change", he: "ה-Pod-ים לא השתנו" }, run: async (T) => { const s = T.get(await T.k8s(), "Rollout", "web").spec, w = T.get(await T.k8s({ "rollout.yaml": OLD_WEB }), "Deployment", "web"), pick = (x) => { const c = (x.template.spec.containers || [])[0] || {}, p = (c.readinessProbe || {}).httpGet || {}; return [x.replicas, (x.selector || {}).matchLabels, x.template.metadata.labels, c.name, c.image, (c.ports || []).map(y => [y.name, y.containerPort]), [p.path, p.port], (c.resources || {}).requests, x.template.spec.containers.length]; }; T.ok(s.template && s.template.spec, "the Rollout has no pod template"); T.eq(pick(s), pick(w.spec), "replicas, selector, labels, container, image, ports, probe, requests"); } },
    { t: { en: "Two Services, one for each version", he: "שני Services, אחד לכל גרסה" }, run: async (T) => { const r = T.valid(await T.k8s()), c = (T.get(r, "Rollout", "web").spec.strategy || {}).canary || {}; T.eq([c.stableService, c.canaryService], ["web-stable", "web-canary"], "stableService, canaryService"); for (const n of ["web-stable", "web-canary"]) { const s = T.get(r, "Service", n), p = s.spec.ports[0]; T.eq(s.metadata.namespace, "shop", `${n}: namespace`); T.eq(s.spec.selector, { app: "web" }, `${n}: selector`); T.ok(p.port === 80 && ["http", 8080].includes(p.targetPort), `${n}: port ${p.port} to ${p.targetPort}; expected 80 to http`); } T.ok(!T.find(r, "Service", "web"), "the old Service web is still there"); } },
    { t: { en: "The weights are real traffic, through the HTTPRoute", he: "המשקלים הם תעבורה אמיתית, דרך ה-HTTPRoute" }, run: async (T) => { const t = ((T.get(T.valid(await T.k8s()), "Rollout", "web").spec.strategy || {}).canary || {}).trafficRouting; T.ok(t, "no trafficRouting: with 6 pods the smallest canary is one pod, about 17% of the traffic and not 5%"); const p = (t.plugins || {})["argoproj-labs/gatewayAPI"]; T.ok(p, `the plugin argoproj-labs/gatewayAPI is not configured (found: ${Object.keys(t.plugins || t).join(", ") || "nothing"})`); T.eq([p.httpRoute || ((p.httpRoutes || [])[0] || {}).name, p.namespace], ["web", "shop"], "httpRoute, namespace"); } },
    { t: { en: "5% for 5m, 25% for 10m, 50% until a person promotes", he: "5% ל-5 דקות, 25% ל-10 דקות, 50% עד שאדם מאשר" }, run: async (T) => { const l = canary(((T.get(T.valid(await T.k8s()), "Rollout", "web").spec.strategy || {}).canary || {}).steps).filter(([w, s]) => !(w === 100 && s === 0)); T.ok(human(l) === human([[5, 300], [25, 600], [50, Infinity]]), `the steps are: ${human(l)}\nexpected: ${human([[5, 300], [25, 600], [50, Infinity]])}`); } }
  ],
  solution: { "rollout.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    canary:
      stableService: web-stable
      canaryService: web-canary
      trafficRouting:
        plugins:
          argoproj-labs/gatewayAPI:
            httpRoute: web
            namespace: shop
      steps:
        - setWeight: 5
        - pause: { duration: 5m }
        - setWeight: 25
        - pause: { duration: 10m }
        - setWeight: 50
        - pause: {}
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.4.1
          ports:
            - { name: http, containerPort: 8080 }
          readinessProbe:
            httpGet: { path: /healthz, port: http }
          resources:
            requests: { cpu: 200m, memory: 256Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: web-stable
  namespace: shop
spec:
  selector: { app: web }
  ports:
    - { name: http, port: 80, targetPort: http }
---
apiVersion: v1
kind: Service
metadata:
  name: web-canary
  namespace: shop
spec:
  selector: { app: web }
  ports:
    - { name: http, port: 80, targetPort: http }
` },
  hints: [
    { en: `Change <code>apiVersion</code> and <code>kind</code>, and replace the whole <code>strategy</code>. The fields <code>type</code> and <code>rollingUpdate</code> don't exist in a Rollout.`, he: `שנה את <code>apiVersion</code> ואת <code>kind</code>, והחלף את כל ה-<code>strategy</code>. השדות <code>type</code> ו-<code>rollingUpdate</code> לא קיימים ב-Rollout.` },
    { en: `Under <code>strategy.canary</code> you need four things: <code>stableService</code>, <code>canaryService</code>, <code>trafficRouting.plugins</code> and <code>steps</code>. A pause with no duration, <code>pause: {}</code>, waits for a person.`, he: `תחת <code>strategy.canary</code> צריך ארבעה דברים: <code>stableService</code>, <code>canaryService</code>, <code>trafficRouting.plugins</code> ו-<code>steps</code>. ההשהיה <code>pause: {}</code>, בלי duration, מחכה לאדם.` }
  ],
  after: {
    en: `<ul><li>On a live service, don't swap the kinds in one commit: prune may delete the old pods before the new ones are ready. Start the Rollout next to the Deployment, or use <code>workloadRef</code> with <code>scaleDown: progressively</code>, and only then remove the old one.</li><li>The first deploy of a Rollout skips all the steps, because there is no stable version to protect yet.</li><li>Argo CD sees the weights that the controller writes into the HTTPRoute as drift. Add <code>ignoreDifferences</code> for them, or self-heal resets the canary.</li><li>With traffic routing, the stable version keeps all its pods during the canary, so an abort is instant. You pay for the extra pods. <code>dynamicStableScale: true</code> saves them and makes the abort slower.</li></ul>`,
    he: `<ul><li>בשירות חי אל תחליף את ה-kind ב-commit אחד: ה-prune עלול למחוק את ה-Pod-ים הישנים לפני שהחדשים מוכנים. הרץ את ה-Rollout לצד ה-Deployment, או השתמש ב-<code>workloadRef</code> עם <code>scaleDown: progressively</code>, ורק אז הסר את הישן.</li><li>ב-deploy הראשון של Rollout כל השלבים מדולגים, כי עדיין אין גרסה יציבה להגן עליה.</li><li>Argo CD רואה כ-drift את המשקלים שה-controller כותב ל-HTTPRoute. הוסף עבורם <code>ignoreDifferences</code>, אחרת self-heal מאפס את ה-canary.</li><li>עם ניתוב תעבורה, הגרסה היציבה שומרת על כל ה-Pod-ים שלה במהלך ה-canary, ולכן abort הוא מיידי. המחיר הוא Pod-ים נוספים. האפשרות <code>dynamicStableScale: true</code> חוסכת אותם, אבל ה-abort נעשה איטי יותר.</li></ul>`
  },
  lessons: ["k8s-argo-rollouts", "math-canary-ab-decisions"]
},
{
  id: "argo-analysis-no-data", track: "argo", level: 4, kind: "fix", minutes: 35,
  title: { en: "An analysis that aborts a bad canary, and only a bad one", he: "analysis שעוצר canary גרוע, ורק canary גרוע" },
  why: { en: "Last week this analysis let a broken version reach everybody. Last night it aborted a healthy one, because at 3 AM there was no traffic. Both bugs are in the same twenty lines.", he: "בשבוע שעבר ה-analysis הזה נתן לגרסה שבורה להגיע לכולם. אתמול בלילה הוא עצר גרסה תקינה, כי ב-3 בלילה לא הייתה תעבורה. שני הבאגים נמצאים באותן עשרים שורות." },
  learn: {
    en: `<p>Every measurement of a metric ends in one of four ways. It depends on which conditions you wrote:</p>
<table><tr><th>You wrote</th><th>Successful</th><th>Failed</th><th>Inconclusive</th></tr><tr><td>only <code>successCondition</code></td><td>it is true</td><td>it is false</td><td>never</td></tr><tr><td>only <code>failureCondition</code></td><td>it is false</td><td>it is true</td><td>never</td></tr><tr><td>both</td><td>only success is true</td><td>failure is true</td><td>none is true</td></tr></table>
<p>The fourth is <b>Error</b>: the condition could not be computed. Limits count how many are <b>tolerated</b>: with <code>failureLimit: 2</code> the third failure ends the run. The defaults are 0 for <code>failureLimit</code> and <code>inconclusiveLimit</code>, and 4 for <code>consecutiveErrorLimit</code>. A failed or errored run aborts the rollout. An inconclusive one pauses it for a person.</p>
<p>A Prometheus query returns a <b>list</b>, so the conditions use <code>result[0]</code>. With no data there are two different cases: the list is empty and <code>result[0]</code> is an Error, or the value is <code>NaN</code> (0 divided by 0). Every comparison with <code>NaN</code> is false. Conditions can use <code>len(result)</code>, <code>isNaN(x)</code>, <code>&amp;&amp;</code>, <code>||</code> and <code>!</code>, and <code>&amp;&amp;</code> stops at the first false part.</p>
<p>With an <code>interval</code> and no <code>count</code>, the metric is measured until the rollout ends. With a <code>count</code>, it is finished after that many and nobody watches any more.</p>
<pre>strategy:
  canary:
    analysis:                # in the background, next to the steps
      startingStep: 2        # index in the steps list, from 0; without it: from the start
      templates: [{ templateName: latency }]
      args: [{ name: service, value: billing-canary }]</pre>`,
    he: `<p>כל מדידה של metric מסתיימת באחת מארבע דרכים. זה תלוי באילו תנאים כתבת:</p>
<table><tr><th>מה כתבת</th><th>Successful</th><th>Failed</th><th>Inconclusive</th></tr><tr><td>רק <code>successCondition</code></td><td>התנאי נכון</td><td>התנאי לא נכון</td><td>אף פעם</td></tr><tr><td>רק <code>failureCondition</code></td><td>התנאי לא נכון</td><td>התנאי נכון</td><td>אף פעם</td></tr><tr><td>שניהם</td><td>רק תנאי ההצלחה נכון</td><td>תנאי הכישלון נכון</td><td>אף אחד לא נכון</td></tr></table>
<p>הדרך הרביעית היא <b>Error</b>: אי אפשר היה לחשב את התנאי. ה-limits סופרים כמה מקרים <b>נסבלים</b>: עם <code>failureLimit: 2</code>, הכישלון השלישי מסיים את הריצה. ברירת המחדל היא 0 עבור <code>failureLimit</code> ו-<code>inconclusiveLimit</code>, ו-4 עבור <code>consecutiveErrorLimit</code>. ריצה שנגמרה ב-Failed או ב-Error עושה abort ל-rollout. ריצה שנגמרה ב-Inconclusive עוצרת אותו ומחכה לאדם.</p>
<p>שאילתה ל-Prometheus מחזירה <b>רשימה</b>, ולכן התנאים משתמשים ב-<code>result[0]</code>. כשאין נתונים יש שני מקרים שונים: הרשימה ריקה ואז <code>result[0]</code> נותן Error, או שהערך הוא <code>NaN</code> (אפס חלקי אפס). כל השוואה עם <code>NaN</code> היא false. בתנאים אפשר להשתמש ב-<code>len(result)</code>, <code>isNaN(x)</code>, <code>&amp;&amp;</code>, <code>||</code> ו-<code>!</code>, והאופרטור <code>&amp;&amp;</code> עוצר בחלק הראשון שהוא false.</p>
<p>עם <code>interval</code> ובלי <code>count</code>, המדידות נמשכות עד סוף ה-rollout. עם <code>count</code>, המדידה מסתיימת אחרי המספר הזה, ואף אחד כבר לא שומר.</p>
<pre>strategy:
  canary:
    analysis:                # in the background, next to the steps
      startingStep: 2        # index in the steps list, from 0; without it: from the start
      templates: [{ templateName: latency }]
      args: [{ name: service, value: billing-canary }]</pre>`
  },
  task: {
    en: `<p>Fix <code>analysis.yaml</code> and the <code>analysis</code> part of <code>rollout.yaml</code>. The metric is still called <code>error-rate</code>, and it measures every minute.</p><ul><li>an error rate of <b>up to and including</b> 1% (<code>0.01</code>) is Successful, and above it is Failed;</li><li>no data, whether an empty list or <code>NaN</code>, is always Inconclusive. It is never a success, a failure or an Error;</li><li>one failed measurement in a run is tolerated, and the second aborts;</li><li>five inconclusive measurements are tolerated, and the sixth pauses the rollout;</li><li>it watches until the rollout ends, and it starts not later than the first pause, when the canary first gets traffic;</li><li>it looks only at the canary: the <code>service</code> label in the query comes from the argument <code>service</code>, which the Rollout sets to <code>web-canary</code>. Change nothing else in the query, and leave the steps as they are.</li></ul>`,
    he: `<p>תקן את <code>analysis.yaml</code> ואת החלק של <code>analysis</code> ב-<code>rollout.yaml</code>. ל-metric עדיין קוראים <code>error-rate</code>, והוא נמדד פעם בדקה.</p><ul><li>שיעור שגיאות <b>עד 1% כולל</b> (<code>0.01</code>) הוא Successful, ומעליו Failed.</li><li>כשאין נתונים, בין אם הרשימה ריקה ובין אם הערך הוא <code>NaN</code>, התוצאה היא תמיד Inconclusive. אף פעם לא הצלחה, לא כישלון ולא Error.</li><li>מדידה אחת שנכשלה בריצה נסבלת, והשנייה עושה abort.</li><li>חמש מדידות inconclusive נסבלות, והשישית עוצרת את ה-rollout וממתינה.</li><li>המדידה נמשכת עד שה-rollout מסתיים, ומתחילה לא יאוחר מה-pause הראשון, כשה-canary מתחיל לקבל תעבורה.</li><li>היא מסתכלת רק על ה-canary: ה-label <code>service</code> בשאילתה מגיע מהארגומנט <code>service</code>, וה-Rollout נותן לו את הערך <code>web-canary</code>. אל תשנה שום דבר אחר בשאילתה, והשאר את ה-steps כמו שהם.</li></ul>`
  },
  open: "analysis.yaml",
  files: {
    "analysis.yaml": `apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: error-rate
  namespace: shop
spec:
  metrics:
    - name: error-rate
      interval: 1m
      count: 5
      failureCondition: result[0] > 0.01
      failureLimit: 5
      provider:
        prometheus:
          address: http://prometheus.monitoring.svc:9090
          query: |
            sum(rate(http_requests_total{service="web-stable",code=~"5.."}[2m]))
            /
            sum(rate(http_requests_total{service="web-stable"}[2m]))
`,
    "rollout.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    canary:
      stableService: web-stable
      canaryService: web-canary
      trafficRouting:
        plugins:
          argoproj-labs/gatewayAPI: { httpRoute: web, namespace: shop }
      analysis:
        startingStep: 4
        templates:
          - templateName: error-rate
      steps:
        - setWeight: 5
        - pause: { duration: 10m }
        - setWeight: 25
        - pause: { duration: 10m }
        - setWeight: 50
        - pause: { duration: 10m }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.5.0
`
  },
  preview: { cmd: "# what the AnalysisRun decides for these measurements", run: async (T) => { const r = await T.k8s(), e = T.errors(r); if (e.length) return e.join("\n"); const m = metric(T, T.get(r, "AnalysisTemplate", "error-rate"), "error-rate"), s = (v) => v.map(x => x.length ? String(x[0]) : "(empty)").join(", "); return SEQ.map(v => { const x = analyse(m, v); return `${s(v).slice(0, 70).padEnd(72)} ${x.phase}${x.phase === "Running" ? "" : " after " + x.after}`; }).join("\n") + "\n\none measurement:\n" + [[0.002], [0.01], [0.2], [NaN], []].map(v => `${s([v]).padEnd(10)} ${measure(m, v)}`).join("\n"); } },
  checks: [
    { t: { en: "Good and bad error rates are told apart, exactly at 1%", he: "שיעור שגיאות טוב וגרוע מובחנים, בדיוק ב-1%" }, run: async (T) => { const m = metric(T, T.get(T.valid(await T.k8s()), "AnalysisTemplate", "error-rate"), "error-rate"); for (const [v, w] of [[0, "Successful"], [0.004, "Successful"], [0.01, "Successful"], [0.011, "Failed"], [0.5, "Failed"], [1, "Failed"]]) T.eq(measure(m, [v]), w, `a measurement of [${v}]`); } },
    { t: { en: "No data is Inconclusive, for an empty list and for NaN", he: "היעדר נתונים הוא Inconclusive, גם לרשימה ריקה וגם ל-NaN" }, run: async (T) => { const m = metric(T, T.get(T.valid(await T.k8s()), "AnalysisTemplate", "error-rate"), "error-rate"); T.eq(measure(m, [NaN]), "Inconclusive", "a measurement of [NaN]"); T.eq(measure(m, []), "Inconclusive", "a measurement of [] (empty)"); } },
    { t: { en: "One failure is tolerated, the second aborts", he: "כישלון אחד נסבל, והשני עושה abort" }, run: async (T) => { const m = metric(T, T.get(T.valid(await T.k8s()), "AnalysisTemplate", "error-rate"), "error-rate"), g = [0.001], b = [0.2]; T.eq(analyse(m, [g, b, g, g]).phase, "Running", "the run after good, bad, good, good"); T.eq(analyse(m, [g, b, g, g, b]), { phase: "Failed", after: 5 }, "the run after good, bad, good, good, bad"); } },
    { t: { en: "Five measurements without data are tolerated, the sixth pauses", he: "חמש מדידות בלי נתונים נסבלות, והשישית עוצרת" }, run: async (T) => { const m = metric(T, T.get(T.valid(await T.k8s()), "AnalysisTemplate", "error-rate"), "error-rate"), n = [[NaN], [], [NaN], [0.001], [], []]; T.eq(analyse(m, n).phase, "Running", "the run after 5 measurements without data"); T.eq(analyse(m, [...n, [NaN]]), { phase: "Inconclusive", after: 7 }, "the run after the sixth one"); } },
    { t: { en: "It measures every minute, until the rollout ends", he: "היא מודדת בכל דקה, עד שה-rollout מסתיים" }, run: async (T) => { const m = metric(T, T.get(T.valid(await T.k8s()), "AnalysisTemplate", "error-rate"), "error-rate"); T.eq(secs(m.interval), 60, "interval in seconds"); const x = analyse(m, Array(60).fill([0.001])); T.ok(x.phase === "Running", `after ${x.after} good measurements the metric is finished, and the rest of the rollout (30 minutes) is not watched`); } },
    { t: { en: "It starts with the first traffic, and watches only the canary", he: "היא מתחילה עם התעבורה הראשונה, ובודקת רק את ה-canary" }, run: async (T) => { const r = T.valid(await T.k8s()), t = T.get(r, "AnalysisTemplate", "error-rate"), c = (T.get(r, "Rollout", "web").spec.strategy || {}).canary || {}, a = c.analysis; T.ok(a && (a.templates || []).some(x => x.templateName === "error-rate"), "strategy.canary.analysis does not use the template error-rate, so nothing runs in the background"); T.eq(human(canary(c.steps)), human([[5, 600], [25, 600], [50, 600]]), "the steps (they must not change)"); T.ok((a.startingStep || 0) <= 1, `startingStep is ${a.startingStep}, so the canary already has ${(canary(c.steps.slice(0, a.startingStep + 1)).pop() || [0])[0]}% of the traffic when the analysis starts`); const p = metric(T, t, "error-rate").provider.prometheus; T.ok(p, "the metric no longer uses the prometheus provider"); T.ok(/\{\{\s*args\.service\s*\}\}/.test(p.query), "the query does not use {{args.service}}"); const q = fill(T, t, a, p.query).replace(/\s+/g, ""); T.eq(q, 'sum(rate(http_requests_total{service="web-canary",code=~"5.."}[2m]))/sum(rate(http_requests_total{service="web-canary"}[2m]))', "the query that Prometheus gets (without spaces)"); } }
  ],
  solution: {
    "analysis.yaml": `apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: error-rate
  namespace: shop
spec:
  args:
    - name: service
  metrics:
    - name: error-rate
      interval: 1m
      successCondition: len(result) > 0 && !isNaN(result[0]) && result[0] <= 0.01
      failureCondition: len(result) > 0 && !isNaN(result[0]) && result[0] > 0.01
      failureLimit: 1
      inconclusiveLimit: 5
      provider:
        prometheus:
          address: http://prometheus.monitoring.svc:9090
          query: |
            sum(rate(http_requests_total{service="{{args.service}}",code=~"5.."}[2m]))
            /
            sum(rate(http_requests_total{service="{{args.service}}"}[2m]))
`,
    "rollout.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    canary:
      stableService: web-stable
      canaryService: web-canary
      trafficRouting:
        plugins:
          argoproj-labs/gatewayAPI: { httpRoute: web, namespace: shop }
      analysis:
        startingStep: 1
        templates:
          - templateName: error-rate
        args:
          - name: service
            value: web-canary
      steps:
        - setWeight: 5
        - pause: { duration: 10m }
        - setWeight: 25
        - pause: { duration: 10m }
        - setWeight: 50
        - pause: { duration: 10m }
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.5.0
`
  },
  hints: [
    { en: `Inconclusive is possible only when you write <b>both</b> conditions, and both are false when there is no data.`, he: `התוצאה Inconclusive אפשרית רק כשכותבים את <b>שני</b> התנאים, ושניהם false כשאין נתונים.` },
    { en: `An empty list breaks <code>result[0]</code>, so ask for <code>len(result) &gt; 0</code> first. The limits are the numbers that are still tolerated: 1 and 5.`, he: `רשימה ריקה שוברת את <code>result[0]</code>, ולכן בדוק קודם <code>len(result) &gt; 0</code>. ה-limits הם המספרים שעוד נסבלים: 1 ו-5.` },
    { en: `Success: <code>len(result) &gt; 0 &amp;&amp; result[0] &lt;= 0.01</code>. Failure: the same with <code>&gt; 0.01</code>. <code>NaN</code> makes both false. Remove <code>count</code>, add <code>args</code> in both files and set <code>startingStep: 1</code>.`, he: `הצלחה: <code>len(result) &gt; 0 &amp;&amp; result[0] &lt;= 0.01</code>. כישלון: אותו הדבר עם <code>&gt; 0.01</code>. הערך <code>NaN</code> הופך את שניהם ל-false. הסר את <code>count</code>, הוסף <code>args</code> בשני הקבצים והגדר <code>startingStep: 1</code>.` }
  ],
  after: {
    en: `<ul><li>A ratio on low traffic lies: one error in ten requests is 10%. Add a second metric that asks for a minimum number of requests, or compare the canary with the stable version in the same window.</li><li>If no pod ever returned a 5xx, the numerator series doesn't exist and the division gives an <b>empty</b> result even with traffic. In the real query write <code>(sum(...) or vector(0))</code> around the numerator only. Around the whole expression it would hide missing data as 0.</li><li>The window of <code>rate()</code> must be at least twice the scrape interval, and often four times. The first measurements of a new canary still see an empty window, so set <code>initialDelay</code>.</li><li>Try a new metric with <code>dryRun</code> first: it is measured and reported, but it can't stop a rollout.</li></ul>`,
    he: `<ul><li>יחס על תעבורה נמוכה משקר: שגיאה אחת בעשר בקשות היא 10%. הוסף metric שני שדורש מינימום בקשות, או השווה את ה-canary לגרסה היציבה באותו חלון זמן.</li><li>אם אף Pod לא החזיר מעולם 5xx, הסדרה שבמונה לא קיימת, והחילוק נותן תוצאה <b>ריקה</b> גם כשיש תעבורה. בשאילתה אמיתית כתוב <code>(sum(...) or vector(0))</code> סביב המונה בלבד. סביב כל הביטוי, זה יציג נתונים חסרים כאילו הם 0.</li><li>החלון של <code>rate()</code> צריך להיות לפחות פי שניים ממרווח ה-scrape, ולעיתים קרובות פי ארבעה. המדידות הראשונות של canary חדש עדיין רואות חלון ריק, ולכן הגדר <code>initialDelay</code>.</li><li>נסה metric חדש קודם עם <code>dryRun</code>: הוא נמדד ומדווח, אבל לא יכול לעצור rollout.</li></ul>`
  },
  lessons: ["k8s-argo-rollouts", "obs-prometheus-deep"]
},
{
  id: "argo-bluegreen-analysis", track: "argo", level: 4, kind: "fix", minutes: 35,
  title: { en: "Blue-green with a smoke test that tests the right version", he: "blue-green עם smoke test שבודק את הגרסה הנכונה" },
  why: { en: "The smoke test was green, the switch was automatic, and every user got errors. The test had called the old version. When people wanted to go back, the old pods were already gone.", he: "ה-smoke test היה ירוק, המעבר היה אוטומטי, וכל המשתמשים קיבלו שגיאות. הבדיקה פנתה לגרסה הישנה. כשרצו לחזור אחורה, ה-Pod-ים הישנים כבר לא היו שם." },
  learn: {
    en: `<p>Blue-green keeps two full versions. The <b>active</b> Service gets the users, the <b>preview</b> Service gets the new pods before the switch. The order is:</p>
<ol><li>new pods start behind the preview Service (<code>previewReplicaCount</code> pods if you set it);</li><li><code>prePromotionAnalysis</code> runs. If it fails, the rollout aborts and the users never saw the new version;</li><li>the rollout waits for a person if <code>autoPromotionEnabled: false</code>. The default is true;</li><li>the new version is scaled to <code>replicas</code>, and the active Service switches to it;</li><li><code>postPromotionAnalysis</code> runs. If it fails, the active Service goes back to the old pods;</li><li><code>scaleDownDelaySeconds</code> after the switch, the old pods are removed. The default is 30.</li></ol>
<p><b>Careful:</b> if you set <code>scaleDownDelaySeconds</code> and it passes while the post-promotion analysis still runs, the controller <b>cancels the analysis</b> and removes the old pods. After an abort, the preview pods stay for <code>abortScaleDownDelaySeconds</code> (default 30, and 0 means forever).</p>
<p>A metric can also be a Kubernetes Job. It passes if the Job succeeds:</p>
<pre>metrics:
  - name: login
    provider:
      job:
        spec:
          backoffLimit: 0
          template:
            spec:
              restartPolicy: Never
              containers:
                - name: login
                  image: registry.example.com/finance/login-test:1.0
                  args: ["{{args.host}}"]</pre>
<p>By default <code>curl</code> exits with 0 also for an HTTP 500. With <code>--fail</code> it exits with 22.</p>`,
    he: `<p>ב-blue-green מחזיקים שתי גרסאות מלאות. ה-Service ה-<b>active</b> מקבל את המשתמשים, וה-Service של ה-<b>preview</b> מקבל את ה-Pod-ים החדשים לפני המעבר. הסדר הוא:</p>
<ol><li>ה-Pod-ים החדשים עולים מאחורי ה-Service של ה-preview (במספר <code>previewReplicaCount</code>, אם הגדרת).</li><li>רץ <code>prePromotionAnalysis</code>. אם הוא נכשל, ה-rollout עושה abort והמשתמשים לא ראו את הגרסה החדשה.</li><li>אם <code>autoPromotionEnabled: false</code>, ה-rollout מחכה לאדם. ברירת המחדל היא true.</li><li>הגרסה החדשה גדלה ל-<code>replicas</code>, וה-Service ה-active עובר אליה.</li><li>רץ <code>postPromotionAnalysis</code>. אם הוא נכשל, ה-Service ה-active חוזר ל-Pod-ים הישנים.</li><li>אחרי <code>scaleDownDelaySeconds</code> מרגע המעבר, ה-Pod-ים הישנים נמחקים. ברירת המחדל היא 30.</li></ol>
<p><b>שים לב:</b> אם הגדרת <code>scaleDownDelaySeconds</code> והזמן עבר בזמן שה-analysis שאחרי המעבר עדיין רץ, ה-controller <b>מבטל את ה-analysis</b> ומוחק את ה-Pod-ים הישנים. אחרי abort, ה-Pod-ים של ה-preview נשארים למשך <code>abortScaleDownDelaySeconds</code> (ברירת המחדל 30, ו-0 פירושו לתמיד).</p>
<p>גם Job של Kubernetes יכול לשמש metric. הבדיקה עוברת אם ה-Job מצליח:</p>
<pre>metrics:
  - name: login
    provider:
      job:
        spec:
          backoffLimit: 0
          template:
            spec:
              restartPolicy: Never
              containers:
                - name: login
                  image: registry.example.com/finance/login-test:1.0
                  args: ["{{args.host}}"]</pre>
<p>כברירת מחדל <code>curl</code> יוצא עם 0 גם על HTTP 500. עם <code>--fail</code> הוא יוצא עם 22.</p>`
  },
  task: {
    en: `<p>The template <code>error-rate</code> in <code>error-rate.txt</code> already exists in the cluster and it is correct. It takes the argument <code>service</code>. Fix <code>rollout.yaml</code> and <code>smoke.yaml</code>:</p><ul><li>before the switch, the smoke test calls <code>http://web-preview.shop.svc/healthz</code>. The URL comes to the template as the argument <code>url</code>;</li><li>an HTTP error status fails the smoke test, and it is not retried: one Job, one pod (<code>backoffLimit: 0</code>, <code>restartPolicy: Never</code>);</li><li>the new version runs on 2 pods while it is tested, and on all 6 before it gets users;</li><li>the switch happens by itself, as soon as the smoke test passes, and with no extra waiting time;</li><li>after the switch, <code>error-rate</code> watches the Service <code>web</code>, and a failure sends the users back;</li><li>the old pods stay at least 15 minutes after the switch, so the whole analysis can finish;</li><li>if the smoke test fails, the preview pods stay at least 10 minutes for debugging.</li></ul>`,
    he: `<p>ה-template <code>error-rate</code> שב-<code>error-rate.txt</code> כבר קיים ב-cluster והוא תקין. הוא מקבל את הארגומנט <code>service</code>. תקן את <code>rollout.yaml</code> ואת <code>smoke.yaml</code>:</p><ul><li>לפני המעבר, ה-smoke test פונה אל <code>http://web-preview.shop.svc/healthz</code>. ה-URL מגיע ל-template בתור הארגומנט <code>url</code>.</li><li>סטטוס שגיאה של HTTP מכשיל את ה-smoke test, ואין ניסיון חוזר: Job אחד ו-Pod אחד (<code>backoffLimit: 0</code>, <code>restartPolicy: Never</code>).</li><li>הגרסה החדשה רצה על 2 Pod-ים בזמן הבדיקה, ועל כל ה-6 לפני שהיא מקבלת משתמשים.</li><li>המעבר קורה לבד, ברגע שה-smoke test עובר, ובלי זמן המתנה נוסף.</li><li>אחרי המעבר, <code>error-rate</code> בודק את ה-Service <code>web</code>, וכישלון מחזיר את המשתמשים לגרסה הישנה.</li><li>ה-Pod-ים הישנים נשארים לפחות 15 דקות אחרי המעבר, כדי שכל ה-analysis יספיק להסתיים.</li><li>אם ה-smoke test נכשל, ה-Pod-ים של ה-preview נשארים לפחות 10 דקות לצורך debugging.</li></ul>`
  },
  open: "rollout.yaml",
  files: {
    "rollout.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    blueGreen:
      activeService: web
      autoPromotionSeconds: 60
      scaleDownDelaySeconds: 60
      postPromotionAnalysis:
        templates:
          - templateName: smoke
        args:
          - name: url
            value: http://web.shop.svc/healthz
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.5.0
          ports: [{ name: http, containerPort: 8080 }]
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  selector: { app: web }
  ports: [{ port: 80, targetPort: http }]
`,
    "smoke.yaml": `apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: smoke
  namespace: shop
spec:
  args:
    - name: url
  metrics:
    - name: smoke
      provider:
        job:
          spec:
            backoffLimit: 3
            template:
              spec:
                restartPolicy: OnFailure
                containers:
                  - name: smoke
                    image: registry.example.com/tools/curl:8.17.0
                    command: ["curl", "-sS", "--max-time", "10", "{{args.url}}"]
`
  },
  given: { "error-rate.txt": `apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: error-rate
  namespace: shop
spec:
  args:
    - name: service        # the label of the Service to watch
  metrics:
    - name: error-rate
      initialDelay: 1m
      interval: 1m
      count: 12            # about 12 minutes together
      failureLimit: 1
      ...
` },
  checks: [
    { t: { en: "Everything is valid, with an active and a preview Service", he: "הכול תקין, עם Service ל-active ו-Service ל-preview" }, run: async (T) => { const r = T.valid(await T.k8s()), b = bg(T, r); T.eq([b.activeService, b.previewService], ["web", "web-preview"], "activeService, previewService"); for (const n of ["web", "web-preview"]) { const s = T.get(r, "Service", n), p = s.spec.ports[0]; T.eq([s.metadata.namespace, s.spec.selector], ["shop", { app: "web" }], `${n}: namespace, selector`); T.ok(p.port === 80 && ["http", 8080].includes(p.targetPort), `${n}: port ${p.port} to ${p.targetPort}; expected 80 to http`); } } },
    { t: { en: "The smoke test runs before the switch, against the new version", he: "ה-smoke test רץ לפני המעבר, מול הגרסה החדשה" }, run: async (T) => { const r = T.valid(await T.k8s()), a = bg(T, r).prePromotionAnalysis; T.ok(a && (a.templates || []).some(t => t.templateName === "smoke"), "prePromotionAnalysis does not run the template smoke, so nothing checks the new version before the users get it"); const c = smokeJob(T, r).template.spec.containers[0], cmd = fill(T, T.get(r, "AnalysisTemplate", "smoke"), a, [...(c.command || []), ...(c.args || []), ...(c.env || []).map(e => e.value || "")].join(" ")), u = (cmd.match(/https?:\/\/[^\s"']+/) || [])[0]; T.eq(u, "http://web-preview.shop.svc/healthz", "the URL that the smoke test calls"); } },
    { t: { en: "An HTTP error fails the smoke test at once", he: "שגיאת HTTP מכשילה את ה-smoke test מיד" }, run: async (T) => { const j = smokeJob(T, T.valid(await T.k8s())), p = j.template.spec, c = p.containers[0], cmd = [...(c.command || []), ...(c.args || [])].join(" "); T.ok(!/\bcurl\b/.test(cmd) || /(^|\s)(--fail(-with-body|-early)?|-[a-zA-Z]*f[a-zA-Z]*)(\s|$)/.test(cmd) || /http_code|response_code/.test(cmd), `curl exits with 0 on an HTTP 500, so this test always passes: ${cmd}`); T.ok(!/\|\|\s*(true|:|exit 0)/.test(cmd), "the command hides its own failure"); T.eq([j.backoffLimit, p.restartPolicy], [0, "Never"], "backoffLimit, restartPolicy"); } },
    { t: { en: "It is tested on 2 pods, then switched without waiting", he: "נבדק על 2 Pod-ים, ואז עובר בלי המתנה" }, run: async (T) => { const r = T.valid(await T.k8s()), b = bg(T, r); T.eq([b.previewReplicaCount, T.get(r, "Rollout", "web").spec.replicas], [2, 6], "previewReplicaCount, replicas"); T.ok(b.autoPromotionEnabled !== false, "autoPromotionEnabled is false, so the rollout waits for a person"); T.ok(!b.autoPromotionSeconds, `autoPromotionSeconds is ${b.autoPromotionSeconds}: the rollout pauses, and when this time passes it promotes even if the analysis has not finished`); } },
    { t: { en: "The error rate of the users is watched after the switch", he: "שיעור השגיאות של המשתמשים נבדק אחרי המעבר" }, run: async (T) => { const a = bg(T, T.valid(await T.k8s())).postPromotionAnalysis; T.ok(a && (a.templates || []).some(t => t.templateName === "error-rate"), "postPromotionAnalysis does not run the template error-rate"); T.eq(((a.args || []).find(x => x.name === "service") || {}).value, "web", "the argument service of error-rate"); T.eq((a.dryRun || []).length, 0, "number of dryRun metrics"); } },
    { t: { en: "There is time to go back, and time to debug", he: "יש זמן לחזור אחורה, ויש זמן לדבג" }, run: async (T) => { const b = bg(T, T.valid(await T.k8s())), d = b.scaleDownDelaySeconds; T.ok(d >= 900, `scaleDownDelaySeconds is ${d == null ? "not set (30 seconds)" : d}; the old pods must stay at least 15 minutes, and a shorter delay also cancels the 12 minute analysis`); const x = b.abortScaleDownDelaySeconds; T.ok(x === 0 || x >= 600, `abortScaleDownDelaySeconds is ${x == null ? "not set (30 seconds)" : x}; the preview pods must stay at least 10 minutes after a failed smoke test`); } }
  ],
  solution: {
    "rollout.yaml": `apiVersion: argoproj.io/v1alpha1
kind: Rollout
metadata:
  name: web
  namespace: shop
spec:
  replicas: 6
  selector:
    matchLabels: { app: web }
  strategy:
    blueGreen:
      activeService: web
      previewService: web-preview
      previewReplicaCount: 2
      scaleDownDelaySeconds: 1200
      abortScaleDownDelaySeconds: 600
      prePromotionAnalysis:
        templates:
          - templateName: smoke
        args:
          - name: url
            value: http://web-preview.shop.svc/healthz
      postPromotionAnalysis:
        templates:
          - templateName: error-rate
        args:
          - name: service
            value: web
  template:
    metadata:
      labels: { app: web }
    spec:
      containers:
        - name: web
          image: registry.example.com/shop/web:2.5.0
          ports: [{ name: http, containerPort: 8080 }]
---
apiVersion: v1
kind: Service
metadata:
  name: web
  namespace: shop
spec:
  selector: { app: web }
  ports: [{ port: 80, targetPort: http }]
---
apiVersion: v1
kind: Service
metadata:
  name: web-preview
  namespace: shop
spec:
  selector: { app: web }
  ports: [{ port: 80, targetPort: http }]
`,
    "smoke.yaml": `apiVersion: argoproj.io/v1alpha1
kind: AnalysisTemplate
metadata:
  name: smoke
  namespace: shop
spec:
  args:
    - name: url
  metrics:
    - name: smoke
      provider:
        job:
          spec:
            backoffLimit: 0
            template:
              spec:
                restartPolicy: Never
                containers:
                  - name: smoke
                    image: registry.example.com/tools/curl:8.17.0
                    command: ["curl", "--fail", "-sS", "--max-time", "10", "{{args.url}}"]
`
  },
  hints: [
    { en: `There are two analyses with two different jobs: the smoke test before the switch, on the preview Service, and the error rate after it, on the active one.`, he: `יש כאן שני analyses עם שני תפקידים שונים: ה-smoke test לפני המעבר, מול ה-Service של ה-preview, ושיעור השגיאות אחריו, מול ה-active.` },
    { en: `Add a second Service <code>web-preview</code> with the same selector, and name it in <code>previewService</code>. Remove <code>autoPromotionSeconds</code>.`, he: `הוסף Service שני בשם <code>web-preview</code> עם אותו selector, וציין אותו ב-<code>previewService</code>. הסר את <code>autoPromotionSeconds</code>.` },
    { en: `The numbers: <code>previewReplicaCount: 2</code>, <code>scaleDownDelaySeconds: 1200</code>, <code>abortScaleDownDelaySeconds: 600</code>, <code>backoffLimit: 0</code>. And <code>curl</code> needs <code>--fail</code>.`, he: `המספרים: <code>previewReplicaCount: 2</code>, <code>scaleDownDelaySeconds: 1200</code>, <code>abortScaleDownDelaySeconds: 600</code>, <code>backoffLimit: 0</code>. וגם <code>curl</code> צריך <code>--fail</code>.` }
  ],
  after: {
    en: `<ul><li>During the delay you run double the pods. Check that the cluster and the database connection limits can hold both versions at full size.</li><li>Both versions use the same database, so blue-green doesn't save you from a breaking schema change. The switch is instant only for stateless parts.</li><li>If you deploy a third version during the delay, two old ReplicaSets stay up. Limit it with <code>scaleDownDelayRevisionLimit</code>.</li><li>Clients with long-lived connections stay on the old pods after the switch, until those pods are removed. This is one more reason for a graceful shutdown.</li></ul>`,
    he: `<ul><li>במהלך ההשהיה רץ מספר כפול של Pod-ים. בדוק שה-cluster ומגבלת החיבורים ל-database עומדים בשתי גרסאות בגודל מלא.</li><li>שתי הגרסאות עובדות מול אותו database, ולכן blue-green לא מציל אותך משינוי סכמה ששובר תאימות. המעבר מיידי רק בחלקים שהם stateless.</li><li>אם פורסים גרסה שלישית במהלך ההשהיה, נשארים באוויר שני ReplicaSets ישנים. הגבל את זה עם <code>scaleDownDelayRevisionLimit</code>.</li><li>לקוחות עם חיבורים ארוכים נשארים על ה-Pod-ים הישנים גם אחרי המעבר, עד שהם נמחקים. זו עוד סיבה ל-graceful shutdown.</li></ul>`
  },
  lessons: ["k8s-argo-rollouts"]
},
{
  id: "argo-rolling-sync-safe", track: "argo", level: 4, kind: "fix", minutes: 35,
  title: { en: "RollingSync: dev, staging, one prod, then the rest", he: "RollingSync: קודם dev, אחר כך staging, prod אחד, ואז השאר" },
  why: { en: "One ApplicationSet runs a platform component on six clusters. Today one merge changes all six at the same moment, and one deleted label removes the component from prod.", he: "ApplicationSet אחד מריץ רכיב פלטפורמה על שישה cluster-ים. היום merge אחד משנה את כל השישה באותו רגע, ו-label אחד שנמחק מסיר את הרכיב מ-prod." },
  learn: {
    en: `<p><code>strategy.type: RollingSync</code> updates the Applications in steps. A step starts only when all the Applications of the earlier steps are healthy.</p>
<pre>strategy:
  type: RollingSync
  rollingSync:
    steps:
      - matchExpressions:                # labels of the generated Application, not of the cluster
          - { key: region, operator: In, values: [eu] }
      - matchExpressions:                # several expressions: all must match
          - { key: region, operator: In, values: [us] }
          - { key: size, operator: NotIn, values: [small] }
        maxUpdate: 2                     # at most 2 at a time; also "20%"; without it: all; 0: none</pre>
<p>Only <code>In</code> and <code>NotIn</code> exist here. An Application that is in <b>no</b> step is never synced. The labels must be in <code>template.metadata.labels</code>.</p>
<p>In a Go template with <code>missingkey=error</code>, <code>.metadata.labels.size</code> fails on a cluster without that label. For an <b>optional</b> key write <code>{{ index .metadata.labels "size" | default "normal" }}</code>. A label value is a string, so quote it.</p>
<p>What a deletion does is a separate question, with three switches:</p>
<ul><li><code>spec.syncPolicy.applicationsSync: create-update</code>: a cluster that leaves the list keeps its Application;</li><li><code>spec.syncPolicy.preserveResourcesOnDeletion: true</code>: generated Applications get no <code>resources-finalizer</code>, so deleting one leaves its resources running. A finalizer that you write in the template yourself wins over this setting;</li><li>the finalizer <code>resources-finalizer.argocd.argoproj.io</code> on the <b>ApplicationSet itself</b>: together with <code>create-update</code>, the Applications stay even when the ApplicationSet is deleted.</li></ul>`,
    he: `<p>ההגדרה <code>strategy.type: RollingSync</code> מעדכנת את ה-Applications בשלבים. שלב מתחיל רק כשכל ה-Applications של השלבים הקודמים בריאים.</p>
<pre>strategy:
  type: RollingSync
  rollingSync:
    steps:
      - matchExpressions:                # labels of the generated Application, not of the cluster
          - { key: region, operator: In, values: [eu] }
      - matchExpressions:                # several expressions: all must match
          - { key: region, operator: In, values: [us] }
          - { key: size, operator: NotIn, values: [small] }
        maxUpdate: 2                     # at most 2 at a time; also "20%"; without it: all; 0: none</pre>
<p>כאן קיימים רק <code>In</code> ו-<code>NotIn</code>. Application שלא נמצא <b>באף</b> שלב לא מסתנכרן לעולם. ה-labels חייבים להיות ב-<code>template.metadata.labels</code>.</p>
<p>ב-Go template עם <code>missingkey=error</code>, הביטוי <code>.metadata.labels.size</code> נכשל על cluster שאין לו את ה-label הזה. למפתח <b>אופציונלי</b> כתוב <code>{{ index .metadata.labels "size" | default "normal" }}</code>. ערך של label הוא מחרוזת, ולכן שים אותו במירכאות.</p>
<p>מה קורה במחיקה זו שאלה נפרדת, עם שלושה מתגים:</p>
<ul><li>ההגדרה <code>spec.syncPolicy.applicationsSync: create-update</code>: cluster שיצא מהרשימה שומר על ה-Application שלו.</li><li>ההגדרה <code>spec.syncPolicy.preserveResourcesOnDeletion: true</code>: ה-Applications שנוצרים לא מקבלים <code>resources-finalizer</code>, ולכן מחיקה של אחד מהם משאירה את ה-resources שלו רצים. finalizer שכתבת בעצמך ב-template גובר על ההגדרה הזאת.</li><li>ה-finalizer <code>resources-finalizer.argocd.argoproj.io</code> על <b>ה-ApplicationSet עצמו</b>: יחד עם <code>create-update</code>, ה-Applications נשארים גם כשמוחקים את ה-ApplicationSet.</li></ul>`
  },
  task: {
    en: `<p>Fix <code>appset.yaml</code>. The clusters are in <code>clusters.json</code>. The label <code>env</code> is mandatory, and <code>canary: "true"</code> exists only on some prod clusters.</p><ul><li>a change goes to all <b>dev</b> clusters together, then to all <b>staging</b> clusters together, then to the <b>prod canary</b> clusters, and at the end to the other <b>prod</b> clusters <b>one at a time</b>;</li><li>every Application is in exactly one step;</li><li>a cluster without the label <code>canary</code> still renders. A cluster without <code>env</code> fails the render;</li><li>a cluster that loses its label <code>platform</code> keeps its Application, and deleting the ApplicationSet deletes no Application;</li><li>deleting an Application does not delete what runs in the cluster;</li><li>the names, sources and destinations stay as they are.</li></ul>`,
    he: `<p>תקן את <code>appset.yaml</code>. ה-cluster-ים נמצאים ב-<code>clusters.json</code>. ה-label <code>env</code> הוא חובה, ו-<code>canary: "true"</code> קיים רק על חלק מה-cluster-ים של prod.</p><ul><li>שינוי מגיע לכל ה-cluster-ים של <b>dev</b> יחד, אחר כך לכל אלה של <b>staging</b> יחד, אחר כך ל-<b>prod canary</b>, ובסוף לשאר ה-cluster-ים של <b>prod</b>, <b>אחד בכל פעם</b>.</li><li>כל Application נמצא בדיוק בשלב אחד.</li><li>cluster בלי ה-label <code>canary</code> עדיין מתרנדר. cluster בלי <code>env</code> מכשיל את הרינדור.</li><li>cluster שאיבד את ה-label <code>platform</code> שומר על ה-Application שלו, ומחיקה של ה-ApplicationSet לא מוחקת אף Application.</li><li>מחיקה של Application לא מוחקת את מה שרץ ב-cluster.</li><li>השמות, ה-sources וה-destinations נשארים כמו שהם.</li></ul>`
  },
  files: { "appset.yaml": `apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: ingress
  namespace: argocd
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - clusters:
        selector:
          matchLabels:
            platform: "true"
  strategy:
    type: RollingSync
    rollingSync:
      steps:
        - matchExpressions:
            - { key: env, operator: In, values: [dev] }
        - matchExpressions:
            - { key: env, operator: In, values: [prod] }
          maxUpdate: 100%
  template:
    metadata:
      name: 'ingress-{{.name}}'
      finalizers:
        - resources-finalizer.argocd.argoproj.io
    spec:
      project: platform
      source:
        repoURL: https://git.example.com/platform/ingress.git
        targetRevision: main
        path: 'overlays/{{.metadata.labels.env}}'
      destination:
        server: '{{.server}}'
        namespace: ingress
` },
  given: { "clusters.json": `[
  {"name": "dev-eu", "server": "https://dev-eu.example.com", "metadata": {"labels": {"platform": "true", "env": "dev"}}},
  {"name": "dev-us", "server": "https://dev-us.example.com", "metadata": {"labels": {"platform": "true", "env": "dev"}}},
  {"name": "stg-eu", "server": "https://stg-eu.example.com", "metadata": {"labels": {"platform": "true", "env": "staging"}}},
  {"name": "prod-ap", "server": "https://prod-ap.example.com", "metadata": {"labels": {"platform": "true", "env": "prod", "canary": "true"}}},
  {"name": "prod-eu", "server": "https://prod-eu.example.com", "metadata": {"labels": {"platform": "true", "env": "prod"}}},
  {"name": "prod-us", "server": "https://prod-us.example.com", "metadata": {"labels": {"platform": "true", "env": "prod"}}}
]
` },
  preview: { cmd: "# the order of a change across the clusters", run: async (T) => { const r = await rolling(T), e = T.errors(r); if (e.length) return e.join("\n"); return waves(T, r).map((w, i) => `${i + 1}. ${w.join(", ")}`).join("\n") + "\n" + stray(T, r).map(x => "never synced: " + x).join("\n"); } },
  checks: [
    { t: { en: "The same six Applications as before", he: "אותם שישה Applications כמו קודם" }, run: async (T) => { const r = T.valid(await rolling(T)); T.eq(T.all(r, "Application").map(a => [a.metadata.name, a.spec.source.path, a.spec.source.targetRevision, a.spec.destination.server, a.spec.destination.namespace].join(" ")).sort(), JSON.parse(T.src("clusters.json")).map(c => `ingress-${c.name} overlays/${c.metadata.labels.env} main ${c.server} ingress`).sort(), "name, path, revision, server, namespace"); } },
    { t: { en: "dev, staging, prod canary, then prod one by one", he: "dev, אחריו staging, אחריו prod canary, ואז prod אחד אחד" }, run: async (T) => { const r = T.valid(await rolling(T)), s = stray(T, r); T.ok(!s.length, `in no step, so never synced: ${s.join(", ")}`); T.eq(waves(T, r), [["dev-eu", "dev-us"], ["stg-eu"], ["prod-ap"], ["prod-eu"], ["prod-us"]], "clusters updated together, in order"); } },
    { t: { en: "Every Application is in exactly one step, also with new clusters", he: "כל Application נמצא בדיוק בשלב אחד, גם עם cluster-ים חדשים" }, run: async (T) => { const c = (name, env, canary) => ({ name, server: `https://${name}.example.com`, metadata: { labels: Object.assign({ platform: "true", env }, canary && { canary }) } }), r = T.valid(await rolling(T, [c("dev-x", "dev"), c("stg-x", "staging"), c("p1", "prod", "true"), c("p2", "prod", "false"), c("p3", "prod"), c("p4", "prod"), c("p5", "prod"), ...Array.from({ length: 20 }, (_, i) => c("q" + (i + 10), "prod"))])); T.eq(stray(T, r), [], "Applications in no step"); for (const a of T.all(r, "Application")) { const n = stepsOf(T, r).filter(s => inStep(s, a)).length; T.ok(n === 1, `${a.metadata.name} is in ${n} steps`); } const w = waves(T, r); T.eq(w.slice(0, 3), [["dev-x"], ["stg-x"], ["p1"]], "the first three waves"); T.ok(w.slice(3).every(x => x.length === 1), `with 24 prod clusters, ${Math.max(...w.slice(3).map(x => x.length))} of them change at the same time; expected 1`); } },
    { t: { en: "A cluster without <code>env</code> fails the render", he: "cluster בלי <code>env</code> מכשיל את הרינדור" }, run: async (T) => { T.invalid(await rolling(T, [{ name: "new", server: "https://new.example.com", metadata: { labels: { platform: "true", canary: "true" } } }]), /env|no entry for key|missingkey/, "a cluster without the env label"); } },
    { t: { en: "Losing a cluster label, or the whole ApplicationSet, deletes no Application", he: "אובדן של label או של כל ה-ApplicationSet לא מוחק אף Application" }, run: async (T) => { const s = T.get(T.valid(await rolling(T)), "ApplicationSet", "ingress"), p = (s.spec.syncPolicy || {}).applicationsSync; T.ok(["create-update", "create-only"].includes(p), `applicationsSync is ${p || "not set (sync)"}, so a cluster that leaves the list loses its Application`); T.ok(p === "create-update", "create-only also stops updates, so a change in the template never reaches the Applications"); T.ok((s.metadata.finalizers || []).some(f => /^resources-finalizer\.argocd\.argoproj\.io/.test(f)), "the ApplicationSet has no resources-finalizer, so deleting it garbage-collects all its Applications"); } },
    { t: { en: "Deleting an Application leaves the workload running", he: "מחיקה של Application משאירה את ה-workload רץ" }, run: async (T) => { const r = T.valid(await rolling(T)), s = T.get(r, "ApplicationSet", "ingress"); T.ok((s.spec.syncPolicy || {}).preserveResourcesOnDeletion === true, "preserveResourcesOnDeletion is not true, so the controller adds the resources-finalizer to every Application"); const a = T.all(r, "Application").find(x => (x.metadata.finalizers || []).some(f => /^resources-finalizer/.test(f))); T.ok(!a, `${a && a.metadata.name} still gets a resources-finalizer from the template, and it wins over preserveResourcesOnDeletion`); } }
  ],
  solution: { "appset.yaml": `apiVersion: argoproj.io/v1alpha1
kind: ApplicationSet
metadata:
  name: ingress
  namespace: argocd
  finalizers:
    - resources-finalizer.argocd.argoproj.io
spec:
  goTemplate: true
  goTemplateOptions: ["missingkey=error"]
  generators:
    - clusters:
        selector:
          matchLabels:
            platform: "true"
  syncPolicy:
    applicationsSync: create-update
    preserveResourcesOnDeletion: true
  strategy:
    type: RollingSync
    rollingSync:
      steps:
        - matchExpressions:
            - { key: env, operator: In, values: [dev] }
        - matchExpressions:
            - { key: env, operator: In, values: [staging] }
        - matchExpressions:
            - { key: env, operator: In, values: [prod] }
            - { key: canary, operator: In, values: ["true"] }
        - matchExpressions:
            - { key: env, operator: In, values: [prod] }
            - { key: canary, operator: NotIn, values: ["true"] }
          maxUpdate: 1
  template:
    metadata:
      name: 'ingress-{{.name}}'
      labels:
        env: '{{.metadata.labels.env}}'
        canary: '{{ index .metadata.labels "canary" | default "false" }}'
    spec:
      project: platform
      source:
        repoURL: https://git.example.com/platform/ingress.git
        targetRevision: main
        path: 'overlays/{{.metadata.labels.env}}'
      destination:
        server: '{{.server}}'
        namespace: ingress
` },
  hints: [
    { en: `The steps look at the labels of the generated Applications, and today those have none. Add them in <code>template.metadata.labels</code>.`, he: `השלבים מסתכלים על ה-labels של ה-Applications שנוצרו, וכרגע אין להם כאלה. הוסף אותם ב-<code>template.metadata.labels</code>.` },
    { en: `Four steps are needed. The last two both match <code>env: prod</code>, and a second expression on <code>canary</code> separates them: <code>In ["true"]</code> and <code>NotIn ["true"]</code>. Use <code>maxUpdate: 1</code>, because a percentage grows with the number of clusters.`, he: `צריך ארבעה שלבים. שני האחרונים תופסים <code>env: prod</code>, וביטוי שני על <code>canary</code> מפריד ביניהם: <code>In ["true"]</code> ו-<code>NotIn ["true"]</code>. השתמש ב-<code>maxUpdate: 1</code>, כי אחוזים גדלים עם מספר ה-cluster-ים.` },
    { en: `For the deletions: a finalizer on the ApplicationSet, <b>no</b> finalizer in the template, and both <code>applicationsSync: create-update</code> and <code>preserveResourcesOnDeletion: true</code> under <code>spec.syncPolicy</code>.`, he: `למחיקות: finalizer על ה-ApplicationSet, <b>בלי</b> finalizer ב-template, ושני השדות <code>applicationsSync: create-update</code> ו-<code>preserveResourcesOnDeletion: true</code> תחת <code>spec.syncPolicy</code>.` }
  ],
  after: {
    en: `<ul><li>RollingSync is off until you start the controller with <code>--enable-progressive-syncs</code>. Without the flag, all the Applications change together.</li><li>It turns automated sync <b>off</b> in the generated Applications and does the syncs itself. So there is no self-heal either.</li><li>Only the health of the Application is checked. A Deployment that is Ready but returns errors counts as healthy, so add a PostSync smoke test or an Argo Rollout with analysis.</li><li>A cluster that is down blocks every step after it. Decide in advance who may take it out, and how.</li></ul>`,
    he: `<ul><li>היכולת RollingSync כבויה עד שמפעילים את ה-controller עם <code>--enable-progressive-syncs</code>. בלי הדגל הזה, כל ה-Applications משתנים יחד.</li><li>היא <b>מכבה</b> את הסנכרון האוטומטי ב-Applications שנוצרו, ומבצעת את הסנכרונים בעצמה. לכן גם אין self-heal.</li><li>נבדק רק ה-health של ה-Application. Deployment שהוא Ready אבל מחזיר שגיאות נחשב בריא, ולכן הוסף smoke test מסוג PostSync, או Argo Rollout עם analysis.</li><li>cluster שנפל חוסם את כל השלבים שאחריו. החלט מראש מי רשאי להוציא אותו מהרשימה, ואיך.</li></ul>`
  },
  lessons: ["k8s-gitops-at-scale"]
}
);
}
