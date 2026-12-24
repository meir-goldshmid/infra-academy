/* Dojo checker: runs a kata against the real engines. Shared by the page (js/dojo.js) and tools/test-dojo.js.
   INFRA.dojoCheck.grade(kata, files, call) -> {ok, checks: [{t, ok, msg}], out, diags}
   call(kind, req) -> Promise(engine response). The kata format is in CONTENT_SCHEMA.md ("Katas"). */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const I = root.INFRA = root.INFRA || {};
  I.katas = I.katas || [];
  const CODE = { go: "go", python: "py", csharp: "cs", js: "js" };
  const DIALECT = { postgres: "pg", sqlserver: "mssql" };
  class Fail extends Error {}
  const show = (v) => typeof v === "string" ? JSON.stringify(v) : v === undefined ? "nothing" : JSON.stringify(v);
  const norm = (v) => Array.isArray(v) ? v.map(norm) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k => [k, norm(v[k])])) : v;

  function tools(kata, files, call) {
    const T = {
      files, src: (f) => { if (files[f] == null) T.fail(`the file ${f} is missing`); return files[f]; },
      // source without comments, for structure checks
      code: (f) => T.src(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)(\/\/|#|--(?=\s)).*$/gm, "$1"),
      fail(msg) { throw new Fail(msg); },
      ok(cond, msg) { if (!cond) T.fail(msg); return cond; },
      eq(got, want, what) { if (JSON.stringify(norm(got)) !== JSON.stringify(norm(want))) T.fail(`${what || "value"}: expected ${show(want)}, got ${show(got)}`); },
      // ---- Kubernetes, Helm, Argo ----
      k8s: (over) => call("kube", { op: "apply", files: only(over || files, /\.ya?ml$/) }),
      helm: (o) => call("kube", Object.assign({ op: "helm", dir: "chart", files }, o)),
      kustomize: (dir, over) => call("kube", { op: "kustomize", dir, files: over || files }),
      appset: (file, o) => call("kube", Object.assign({ op: "appset", yaml: T.src(file), files }, o)),
      psa: (level, over) => call("kube", { op: "psa", level, files: only(over || files, /\.ya?ml$/) }),
      // sends objects through the ValidatingAdmissionPolicies in the files; o: {nsLabels, operation, oldObject}. A denied object has errors.
      admit: (objects, o) => call("kube", Object.assign({ op: "admit", files: only(files, /\.ya?ml$/), objects }, o)),
      // the errors of a response, as the user would see them
      errors: (r) => [].concat(r.errors || [], ...(r.objects || []).map(o => o.errors), (r.diags || []).filter(d => d.severity === "error").map(d => (d.file ? `${d.file}:${d.line}: ` : "") + (d.message || d.summary + (d.detail ? ": " + d.detail : ""))), r.deployError || []),
      valid(r) { const e = T.errors(r); if (e.length || r.ok === false) T.fail(e.slice(0, 4).join("\n") || "the tool reported an error"); return r; },
      invalid(r, re, what) { const e = T.errors(r).join("\n"); if (!e) T.fail(`${what || "this input"} was accepted; it must be rejected`); if (re && !re.test(e)) T.fail(`${what || "it"} was rejected, but with another error:\n${e.slice(0, 500)}`); return e; },
      all: (r, kind) => (r.objects || []).map(o => o.full || o.obj).filter(o => !kind || o.kind === kind),
      find: (r, kind, name) => T.all(r, kind).find(o => !name || (name instanceof RegExp ? name.test(o.metadata.name) : o.metadata.name === name)),
      get(r, kind, name) { const o = T.find(r, kind, name); if (!o) T.fail(`no ${kind}${name ? " named " + name : ""} in the output (found: ${T.all(r).map(x => x.kind + "/" + (x.metadata || {}).name).join(", ") || "nothing"})`); return o; },
      pod: (o) => o.kind === "Pod" ? o : o.kind === "CronJob" ? o.spec.jobTemplate.spec.template : o.spec.template,
      container(o, name) { const cs = T.pod(o).spec.containers, c = name ? cs.find(x => x.name === name) : cs[0]; if (!c) T.fail(`no container named ${name}`); return c; },
      matches(sel, labels) {
        if (!sel) return false; labels = labels || {};
        return Object.entries(sel.matchLabels || {}).every(([k, v]) => labels[k] === v) && (sel.matchExpressions || []).every(e => e.operator === "In" ? e.values.includes(labels[e.key]) : e.operator === "NotIn" ? !e.values.includes(labels[e.key]) : e.operator === "Exists" ? e.key in labels : !(e.key in labels));
      },
      // may `from` reach `to` on this port? pods: {ns, labels, nsLabels}; policies: NetworkPolicy objects (both directions are checked)
      allowed(policies, from, to, port, protocol) {
        const proto = protocol || "TCP", nsOf = (p) => p.metadata.namespace || "default";
        const peer = (list, pod, home) => !list || !list.length || list.some(p => {
          if (p.ipBlock) return !!pod.ip && inCidr(pod.ip, p.ipBlock.cidr) && !(p.ipBlock.except || []).some(x => inCidr(pod.ip, x));
          if (pod.ip && !pod.labels) return false;
          const n = p.namespaceSelector ? T.matches(p.namespaceSelector, Object.assign({ "kubernetes.io/metadata.name": pod.ns }, pod.nsLabels)) : pod.ns === home;
          return n && (!p.podSelector || T.matches(p.podSelector, pod.labels));
        });
        const ports = (list) => !list || !list.length || list.some(p => (p.protocol || "TCP") === proto && (p.port == null || p.port === port || (p.endPort && port >= p.port && port <= p.endPort)));
        const side = (dir, me, other, key, peers) => {
          if (!me.labels) return true; // outside the cluster
          const mine = policies.filter(p => nsOf(p) === me.ns && T.matches(p.spec.podSelector || {}, me.labels) && (p.spec.policyTypes || ["Ingress"].concat(p.spec.egress ? ["Egress"] : [])).includes(dir));
          return !mine.length || mine.some(p => (p.spec[key] || []).some(r => peer(r[peers], other, nsOf(p)) && ports(r.ports)));
        };
        return side("Egress", from, to, "egress", "to") && side("Ingress", to, from, "ingress", "from");
      },
      // RBAC: may the ServiceAccount ns/name do this? resource may be "pods/log"; name: a resourceName
      can(r, sa, verb, resource, ns, o) {
        const [sn, name] = sa.split("/"), group = (o && o.group) || "";
        const subj = (b) => (b.subjects || []).some(s => (s.kind === "ServiceAccount" && s.name === name && (s.namespace || b.metadata.namespace) === sn) || (s.kind === "Group" && (s.name === "system:serviceaccounts" || s.name === "system:serviceaccounts:" + sn)));
        const hit = (l, v) => (l || []).includes("*") || (l || []).includes(v);
        const rules = (ref, bns) => { const x = T.all(r, ref.kind).find(y => y.metadata.name === ref.name && (ref.kind === "ClusterRole" || y.metadata.namespace === bns)); return (x && x.rules) || []; };
        const ok = (rs) => rs.some(u => hit(u.verbs, verb) && hit(u.apiGroups, group) && hit(u.resources, resource) && (!(u.resourceNames || []).length || u.resourceNames.includes(o && o.name)));
        return T.all(r, "ClusterRoleBinding").some(b => subj(b) && ok(rules(b.roleRef))) || (!!ns && T.all(r, "RoleBinding").some(b => b.metadata.namespace === ns && subj(b) && ok(rules(b.roleRef, ns))));
      },
      // ---- Terraform (OpenTofu core) ----
      tf: (op, o) => call("tofu", Object.assign({ op, files }, o)),
      plan: (o) => T.tf("plan", o), apply: (o) => T.tf("apply", o),
      changes: (r) => ((r.plan && r.plan.resource_changes) || []).filter(c => c.change.actions.join() !== "no-op" || c.previous_address || c.change.importing).map(c => ({ addr: c.address, type: c.type, act: c.change.actions.join("+"), from: c.previous_address, importing: !!c.change.importing, before: c.change.before, after: c.change.after })),
      // resources of the new state (or the plan) by address
      planned(r, addr) { const o = {}; const walk = (m) => { (m.resources || []).forEach(x => { if (x.mode === "managed") o[x.address] = x.values; }); (m.child_modules || []).forEach(walk); }; const v = r.values ? r.values.values : r.plan && r.plan.planned_values; if (v && v.root_module) walk(v.root_module); if (!addr) return o; if (!o[addr]) T.fail(`no resource ${addr} (found: ${Object.keys(o).join(", ") || "nothing"})`); return o[addr]; },
      outputs: (r) => { const v = r.values ? r.values.values : r.plan && r.plan.planned_values; return Object.fromEntries(Object.entries((v && v.outputs) || {}).map(([k, x]) => [k, x.value])); },
      // ---- Bicep ----
      bicep: (entry, o) => call("bicep", Object.assign({ entry, files: Object.assign({}, files, (o || {}).files) }, o && Object.fromEntries(Object.entries(o).filter(([k]) => k !== "files").map(([k, v]) => k === "params" ? [k, { $schema: "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#", contentVersion: "1.0.0.0", parameters: Object.fromEntries(Object.entries(v).map(([a, b]) => [a, { value: b }])) }] : [k, v])))),
      res(r, type, name) { const l = (r.resources || []).filter(x => x.type.toLowerCase() === type.toLowerCase()); const x = l.find(y => !name || y.name === name); if (!x) T.fail(`no ${type}${name ? " named " + name : ""} would be deployed (found: ${(r.resources || []).map(y => y.type + " " + y.name).join(", ") || "nothing"})`); return x; },
      // ---- PostgreSQL, SQL Server. kata.setup creates the tables and rows; then the student's .sql files run in order; then each of `after`
      // runs on its own. -> {ok, error, line, out, sets: [{cols, rows}], errors: [{number|code, message}], results: [{ok, error, number, code, cols, rows, objects, sets, out}]}
      sql: (after, o) => call("sql", Object.assign({ dialect: DIALECT[kata.track], files, before: kata.setup || "", after: [].concat(after || []) }, o)),
      // the same, but every statement must work. -> the rows of the last query as objects (one array per query when `after` is an array)
      async rows(after, o) { const r = await T.sql(after, o); if (!r.ok) T.fail(r.error || "the script failed"); const bad = r.results.find(x => !x.ok); if (bad) T.fail(bad.error); return Array.isArray(after) ? r.results.map(x => x.objects) : after ? r.results[0].objects : r.sets.length ? r.sets.at(-1).rows.map(x => Object.fromEntries(r.sets.at(-1).cols.map((c, i) => [c, x[i]]))) : T.fail("the script shows no rows"); },
      // ---- MongoDB. kata.setup is a script; `after` are scripts that end with "return <value>". -> {ok, error, line, code, out, results: [{ok, value, error, code, out}]}
      mongo: (after, o) => call("mongo", Object.assign({ files, before: kata.setup || "", after: [].concat(after || []) }, o)),
      async value(after, o) { const r = await T.mongo(after, o); if (!r.ok) T.fail(r.error || "the script failed"); const bad = r.results.find(x => !x.ok); if (bad) T.fail(bad.error); return Array.isArray(after) ? r.results.map(x => x.value) : r.results[0].value; },
      // ---- code tracks: run extra, hidden files next to the student's ----
      run: (extra) => call(CODE[kata.track], { files: Object.assign({}, files, extra) })
    };
    return T;
  }
  const only = (files, re) => Object.fromEntries(Object.entries(files).filter(([f]) => re.test(f) && !/kustomization\.ya?ml$/.test(f)));
  const ip = (s) => s.split(".").reduce((a, b) => a * 256 + +b, 0);
  const inCidr = (a, c) => { const [n, b] = c.split("/"), d = Math.pow(2, 32 - +b); return Math.floor(ip(a) / d) === Math.floor(ip(n) / d); };

  // What the "Run" button shows for the config tracks when the kata has no `preview`
  const PREVIEW = {
    k8s: { cmd: "kubectl apply --dry-run=server -f .", run: async (T) => { const r = await T.k8s(); return T.errors(r).join("\n") || r.objects.map(o => `${o.obj.kind.toLowerCase()}/${o.obj.metadata.name} created (server dry run)`).join("\n"); } },
    helm: { cmd: "helm template demo ./chart", run: async (T) => { const r = await T.helm(); return T.errors(r).concat(r.lint || []).join("\n") + "\n" + r.text; } },
    argo: { cmd: "kubectl apply --dry-run=server -f .", run: async (T) => PREVIEW.k8s.run(T) },
    terraform: { cmd: "terraform plan", run: async (T) => (await T.plan()).text },
    postgres: { cmd: "psql -f setup.sql -f query.sql", run: async (T) => (await T.sql()).out || "(no output)" },
    sqlserver: { cmd: "sqlcmd -i setup.sql,query.sql", run: async (T) => (await T.sql()).out || "(no output)" },
    mongodb: { cmd: "mongosh shop query.js", run: async (T) => (await T.mongo()).out || "(no output)" },
    bicep: { cmd: "bicep build main.bicep", run: async (T) => { const r = await T.bicep("main.bicep"); return (r.diags || []).map(d => `${d.file}(${d.line},${d.col}) : ${d.severity} ${d.code}: ${d.message}`).concat(r.deployError ? ["deployment: " + r.deployError] : []).join("\n") + "\n" + JSON.stringify(r.template || "", null, 2); } }
  };
  const isCode = (k) => !!CODE[k.track];
  const testFiles = (k) => k.tests || {};

  async function preview(kata, files, call) {
    const p = kata.preview || PREVIEW[kata.track]; if (!p) return null;
    return { cmd: p.cmd, out: String(await p.run(tools(kata, Object.assign({}, kata.given, files), call))).trim() };
  }
  async function grade(kata, files, call) {
    files = Object.assign({}, kata.given, files); // given: read-only files
    const res = { ok: false, checks: [], out: "", diags: [] };
    if (isCode(kata)) {
      const kind = CODE[kata.track];
      const r = await call(kind, { files: Object.assign({}, files, testFiles(kata)), vet: kata.track === "go" && kata.vet !== false });
      res.out = r.out || ""; res.ms = r.ms;
      if (r.diags) res.diags = r.diags;
      if (kind === "cs" && !r.compiled) res.out = r.diags.filter(d => d.severity === "error").map(d => `${d.file}(${d.line}): error ${d.id}: ${d.message}`).join("\n");
      if (kind === "js" && r.stage === "types" && !res.out) res.out = r.diags.map(d => `${d.file}(${d.line}): ${d.message}`).join("\n");
      if (kind === "go" && r.stage === "build") res.diags = [...r.out.matchAll(/^(\S+?\.go):(\d+):(?:\d+:)? (.*)$/gm)].map(m => ({ file: m[1], line: +m[2], severity: "error", message: m[3] }));
      if (!(r.tests || []).length) { res.checks.push({ t: r.ok ? "tests" : "build", ok: false, msg: res.out || "no tests ran" }); return res; }
      res.checks = r.tests.map(t => ({ t: t.name, ok: t.ok, msg: t.error || "", ms: t.ms }));
      if (r.vet != null) res.checks.push({ t: "go vet", ok: !r.vet, msg: r.vet });
      if (!r.ok && res.checks.every(c => c.ok)) res.checks.push({ t: "run", ok: false, msg: res.out.slice(-800) });
    }
    const T = tools(kata, files, call);
    for (const c of kata.checks || []) {
      let msg = ""; let ok = true;
      try { const v = await c.run(T); if (v === false) { ok = false; msg = "not yet"; } }
      catch (e) { if (e && e.fatal) throw e; ok = false; msg = e instanceof Fail ? e.message : /engine crash|timeout/i.test(e.message) ? e.message : "could not check this yet: " + e.message; }
      res.checks.push({ t: c.t, ok, msg });
    }
    res.ok = res.checks.length > 0 && res.checks.every(c => c.ok);
    return res;
  }
  I.dojoCheck = { grade, preview, tools, CODE, isCode, PREVIEW };
})();
