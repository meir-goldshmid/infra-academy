/* Labs engine: GitOps. Git on the host's files, Helm (a small Go-template renderer, charts, releases stored as
   Secrets like real Helm), Argo CD (Applications, refresh, auto-sync, self-heal, prune, rollback, history),
   and a minimal HorizontalPodAutoscaler so "HPA vs replicas in Git" can be seen for real.
   Output follows the real tools (git 2.47, Helm 3.19, Argo CD 3.1) so what you learn here transfers.

   State the UI diagrams read (keep the shapes):
   W.git = { repos: { "/home/dev/lab/platform-config": { path, branch, head, originHead, commits: [{ sha, msg, author, at, files, parent }],
             staged: { relPath: content|null }, remote } }, scheduled: [] }
   W.gitRemotes = { url: { url, commits: [...], head, protected } }   (repo.remote is the same object)
   W.helm = { repos: { name: url }, releases: [{ name, ns, chart, version, appVersion, revision, status, values, manifest, updated, description }] }
   Application objects (kind Application, namespace argocd) carry _sim = { sync, health, revision, target, syncedAt, history, drift, message, heals } */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;
  const err = (out, code) => ({ err: true, code: code || 1, out });
  const tx = (W) => E.tx(W);

  // ---------------- extra kinds this plugin brings: Jobs (for hooks and migrations), Argo Rollouts, ApplicationSets ----------------
  // labs-k8s.js owns the core kind table; we only add what it does not know yet (if it learns Jobs, its version wins)
  const baseKindOf = E.kindOf;
  const nativeJobs = !!baseKindOf("job");
  const XK = {};
  [["Job", "jobs", ["job"], true, "batch/v1"], ["Rollout", "rollouts", ["ro", "rollout"], true, "argoproj.io/v1alpha1"],
   ["AnalysisTemplate", "analysistemplates", ["at", "analysistemplate"], true, "argoproj.io/v1alpha1"], ["AnalysisRun", "analysisruns", ["ar", "analysisrun"], true, "argoproj.io/v1alpha1"],
   ["ApplicationSet", "applicationsets", ["appset", "appsets", "applicationset"], true, "argoproj.io/v1alpha1"]]
    .forEach(([kind, plural, short, nsd, api]) => { const d = { kind, plural, nsd, api }; [kind.toLowerCase(), plural].concat(short).forEach(k => { if (!baseKindOf(k)) XK[k] = d; }); });
  E.kindOf = (s) => baseKindOf(s) || XK[String(s || "").toLowerCase()] || XK[String(s || "").toLowerCase().split(".")[0]];
  // a Job's pod template is immutable, like the real API server says (that is why migration Jobs are hooks)
  { const baseApply = E.applyObj;
    E.applyObj = function (W, c, o, ns, file, mode) {
      if (o && o.kind === "Job" && c) { const ex = E.find(c, "Job", (o.metadata || {}).name, (o.metadata || {}).namespace || ns); if (ex && JSON.stringify(E.get(ex, "spec.template")) !== JSON.stringify(E.get(o, "spec.template"))) return { err: `The Job "${o.metadata.name}" is invalid: spec.template: Invalid value: core.PodTemplateSpec{...}: field is immutable` }; if (ex) return { out: `job.batch/${o.metadata.name} unchanged`, obj: ex }; }
      return baseApply(W, c, o, ns, file, mode);
    };
  }

  // ---------------- small helpers ----------------
  function hex(str, n) {
    let out = "";
    for (let k = 0; out.length < n; k++) {
      let h = (2166136261 ^ Math.imul(k + 1, 16777619)) >>> 0;
      for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
      h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
      out += (h >>> 0).toString(16).padStart(8, "0");
    }
    return out.slice(0, n);
  }
  E.hex = hex;
  // base64 that works in the browser and in the Node test sandbox (which has neither btoa nor Buffer)
  const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  function b64(str) {
    const u = unescape(encodeURIComponent(String(str))); let out = "";
    for (let i = 0; i < u.length; i += 3) { const a = u.charCodeAt(i), b = u.charCodeAt(i + 1), c = u.charCodeAt(i + 2); const n = (a << 16) | ((b || 0) << 8) | (c || 0); out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < u.length ? B64[(n >> 6) & 63] : "=") + (i + 2 < u.length ? B64[n & 63] : "="); }
    return out;
  }
  const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p2 = (n) => String(n).padStart(2, "0");
  const hms = (d) => `${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}`;
  const gitDate = (W, sec) => { const d = E.wall(W, sec); return `${DAYS[d.getUTCDay()]} ${MONS[d.getUTCMonth()]} ${d.getUTCDate()} ${hms(d)} ${d.getUTCFullYear()} +0000`; };
  const ansic = (W, sec) => { const d = E.wall(W, sec); return `${DAYS[d.getUTCDay()]} ${MONS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, " ")} ${hms(d)} ${d.getUTCFullYear()}`; };
  const utcStamp = (W, sec) => { const d = E.wall(W, sec); return `${d.getUTCFullYear()}-${p2(d.getUTCMonth() + 1)}-${p2(d.getUTCDate())} ${hms(d)} +0000 UTC`; };
  // Helm's tables (gosuri/uitable): cells padded to the column width, joined by a tab
  const tabTable = (head, rows) => { const all = [head].concat(rows), w = head.map((_, i) => Math.max(...all.map(r => String(r[i] == null ? "" : r[i]).length))); return all.map(r => r.map((c, i) => String(c == null ? "" : c).padEnd(w[i])).join("\t").replace(/\s+$/, "")).join("\n"); };
  const lines = (s) => !s ? [] : String(s).replace(/\n$/, "").split("\n");

  // ---------------- line diff (LCS) ----------------
  function diffOps(a, b) {
    const n = a.length, m = b.length, L = [];
    for (let i = 0; i <= n; i++) L.push(new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = []; let i = 0, j = 0;
    while (i < n && j < m) { if (a[i] === b[j]) { ops.push({ t: " ", l: a[i] }); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) { ops.push({ t: "-", l: a[i++] }); } else ops.push({ t: "+", l: b[j++] }); }
    while (i < n) ops.push({ t: "-", l: a[i++] });
    while (j < m) ops.push({ t: "+", l: b[j++] });
    let o = 1, nn = 1; ops.forEach(x => { x.o = o; x.n = nn; if (x.t !== "+") o++; if (x.t !== "-") nn++; });
    return ops;
  }
  function stat(a, b) { const ops = diffOps(lines(a), lines(b)); return { add: ops.filter(x => x.t === "+").length, del: ops.filter(x => x.t === "-").length }; }
  // git's unified hunks with 3 lines of context
  function unified(a, b) {
    const ops = diffOps(lines(a), lines(b)), out = [];
    const ch = ops.map((x, i) => x.t !== " " ? i : -1).filter(i => i >= 0);
    if (!ch.length) return out;
    let groups = [], s = Math.max(0, ch[0] - 3), e = Math.min(ops.length - 1, ch[0] + 3);
    for (const i of ch.slice(1)) { if (i - 3 <= e + 1) e = Math.min(ops.length - 1, i + 3); else { groups.push([s, e]); s = Math.max(0, i - 3); e = Math.min(ops.length - 1, i + 3); } }
    groups.push([s, e]);
    groups.forEach(([s0, e0]) => {
      const h = ops.slice(s0, e0 + 1), ol = h.filter(x => x.t !== "+").length, nl = h.filter(x => x.t !== "-").length;
      const os = ol ? h.find(x => x.t !== "+").o : h[0].o - 1, ns = nl ? h.find(x => x.t !== "-").n : h[0].n - 1;
      const r = (st, len) => len === 1 ? `${st}` : `${st},${len}`;
      out.push(`@@ -${r(os, ol)} +${r(ns, nl)} @@`);
      h.forEach(x => out.push(x.t + x.l));
    });
    return out;
  }
  // the classic `diff` format Argo CD prints: 5c5 / < old / --- / > new
  function normalDiff(a, b) {
    const ops = diffOps(lines(a), lines(b)), out = [];
    let i = 0;
    while (i < ops.length) {
      if (ops[i].t === " ") { i++; continue; }
      const blk = []; while (i < ops.length && ops[i].t !== " ") blk.push(ops[i++]);
      const dels = blk.filter(x => x.t === "-"), adds = blk.filter(x => x.t === "+");
      const rg = (x, y) => x === y ? `${x}` : `${x},${y}`;
      const oR = dels.length ? rg(dels[0].o, dels[dels.length - 1].o) : String(blk[0].o - 1);
      const nR = adds.length ? rg(adds[0].n, adds[adds.length - 1].n) : String(blk[0].n - 1);
      out.push(`${oR}${dels.length && adds.length ? "c" : dels.length ? "d" : "a"}${nR}`);
      dels.forEach(x => out.push("< " + x.l)); if (dels.length && adds.length) out.push("---"); adds.forEach(x => out.push("> " + x.l));
    }
    return out;
  }
  E.unifiedDiff = unified;

  // =====================================================================
  // GIT
  // =====================================================================
  E.inits.push(W => { W.git = { repos: {}, scheduled: [], user: "dev", email: "dev@acme.io" }; W.gitRemotes = {}; });
  const normUrl = (u) => String(u || "").replace(/\/+$/, "").replace(/\.git$/, "").toLowerCase();
  function remoteByUrl(W, url) { const n = normUrl(url); return Object.values(W.gitRemotes || {}).find(r => normUrl(r.url) === n) || null; }
  E.gitRemote = remoteByUrl;
  const findC = (list, sha) => sha ? list.find(c => c.sha === sha) : null;
  function newCommit(W, msg, files, parent, author, at) {
    W.seq = (W.seq || 0) + 1;
    return { sha: hex(msg + "|" + JSON.stringify(files) + "|" + parent + "|" + W.seq + "|" + at, 40), msg, author: author || `${W.git.user} <${W.git.email}>`, at: at == null ? W.now : at, files, parent: parent || null };
  }
  function chain(list, sha) { const out = []; let c = findC(list, sha); while (c) { out.push(c); c = findC(list, c.parent); } return out; }
  const isAncestor = (list, anc, sha) => !anc || chain(list, sha).some(c => c.sha === anc);
  const firstLine = (m) => String(m).split("\n")[0];

  // Lab builder: a repo with history, its remote, and a working tree on the host.
  // commits[0].files is the full first tree; later commits are patches ({path: content | null to delete}).
  // o.behind = n: the remote has n more commits than the local clone (a teammate pushed). o.protected: no force push.
  E.gitInit = function (W, path, o) {
    o = o || {};
    const host = W.hosts[o.host || "laptop"], url = o.remote || null;
    let tree = {}, parent = null; const commits = [];
    const t0 = o.start != null ? o.start : -3600 * 24;
    (o.commits || [{ msg: "Initial commit", files: {} }]).forEach((c, i) => {
      tree = Object.assign({}, tree); Object.entries(c.files || {}).forEach(([k, v]) => { if (v == null) delete tree[k]; else tree[k] = v; });
      const cm = newCommit(W, c.msg, tree, parent, c.author, c.at != null ? c.at : t0 + i * 3600); commits.push(cm); parent = cm.sha;
    });
    const behind = o.behind || 0, local = commits.slice(0, commits.length - behind);
    const remote = url ? (W.gitRemotes[url] = { url, commits: commits.slice(), head: parent, protected: !!o.protected }) : null;
    const head = local.length ? local[local.length - 1].sha : null;
    const repo = { path, host: host.name, branch: "main", head, originHead: head, commits: local.slice(), staged: {}, remote };
    W.git.repos[path] = repo;
    host.dirs.push(path);
    const files = head ? findC(local, head).files : {};
    Object.entries(files).forEach(([k, v]) => { host.fs[path + "/" + k] = v; });
    return repo;
  };
  // a teammate (or a CI bot) pushes straight to the remote, now or later (sim seconds)
  E.gitPushRemote = function (W, url, c) {
    const r = remoteByUrl(W, url); if (!r) return null;
    const base = findC(r.commits, r.head), tree = Object.assign({}, base ? base.files : {});
    Object.entries(c.files || {}).forEach(([k, v]) => { if (v == null) delete tree[k]; else tree[k] = v; });
    const cm = newCommit(W, c.msg, tree, r.head, c.author || "Dana Levi <dana@acme.io>", W.now); r.commits.push(cm); r.head = cm.sha; return cm;
  };
  E.gitSchedule = (W, at, url, c) => W.git.scheduled.push({ at, url, c });
  // a lab can react to the world every tick (e.g. a teammate pushes once the student reached some point): W.gitopsLabTick = (W) => {}
  E.ticks.push(function gitopsLabTick(W) { if (typeof W.gitopsLabTick === "function") W.gitopsLabTick(W); });
  E.ticks.push(function gitTick(W) {
    if (!W.git) return;
    W.git.scheduled = W.git.scheduled.filter(s => { if (W.now >= s.at) { E.gitPushRemote(W, s.url, s.c); return false; } return true; });
  });

  function repoAt(W) {
    const h = E.host(W), cwd = h.cwd;
    const r = Object.values(W.git.repos).filter(x => x.host === h.name && (cwd === x.path || cwd.startsWith(x.path + "/"))).sort((a, b) => b.path.length - a.path.length)[0];
    return r || null;
  }
  const hostOf = (W, repo) => W.hosts[repo.host];
  function workTree(W, repo) { const h = hostOf(W, repo), out = {}; Object.keys(h.fs).forEach(k => { if (k.startsWith(repo.path + "/") && !k.includes("/.git/")) out[k.slice(repo.path.length + 1)] = h.fs[k]; }); return out; }
  const headTree = (repo) => { const c = findC(repo.commits, repo.head); return c ? c.files : {}; };
  function indexTree(repo) { const t = Object.assign({}, headTree(repo)); Object.entries(repo.staged).forEach(([k, v]) => { if (v == null) delete t[k]; else t[k] = v; }); return t; }
  // paths are shown relative to the current directory, like git does
  function relShow(W, repo, rel) { const cwd = E.host(W).cwd; if (cwd === repo.path) return rel; const sub = cwd.slice(repo.path.length + 1) + "/"; return rel.startsWith(sub) ? rel.slice(sub.length) : "../".repeat(sub.split("/").filter(Boolean).length) + rel; }
  function toRel(W, repo, p) { const a = E.norm(W, p); if (a === repo.path) return ""; if (!a.startsWith(repo.path + "/")) return null; return a.slice(repo.path.length + 1); }
  function resolveRev(repo, rev) {
    rev = rev || "HEAD";
    let m = rev.match(/^(.*?)(~(\d*)|\^+)$/), base = rev, up = 0;
    if (m) { base = m[1]; up = m[2][0] === "~" ? +(m[3] || 1) : m[2].length; }
    let sha = base === "HEAD" || base === "main" || base === "@" ? repo.head : base === "origin/main" || base === "origin/HEAD" || base === "origin" ? repo.originHead : null;
    if (!sha) { const all = repo.commits.concat(repo.remote ? repo.remote.commits : []); const c = base.length >= 4 && all.find(x => x.sha.startsWith(base)); sha = c ? c.sha : null; }
    const all = repo.commits.concat(repo.remote ? repo.remote.commits : []);
    for (let i = 0; i < up && sha; i++) { const c = findC(all, sha); sha = c ? c.parent : null; }
    return sha ? findC(all, sha) : null;
  }
  function changes(a, b) { // {path: [old, new]} for files that differ
    const out = {}; new Set(Object.keys(a).concat(Object.keys(b))).forEach(k => { if (a[k] !== b[k]) out[k] = [a[k], b[k]]; });
    return out;
  }
  function statLines(ch, W, repo) {
    const ks = Object.keys(ch).sort(); let ins = 0, del = 0;
    const per = ks.map(k => { const s = stat(ch[k][0], ch[k][1]); ins += s.add; del += s.del; return { k, s }; });
    const w = Math.max(...per.map(x => x.k.length)), tot = Math.max(...per.map(x => x.s.add + x.s.del));
    const L = per.map(x => ` ${x.k.padEnd(w)} | ${String(x.s.add + x.s.del).padStart(String(tot).length)} ${"+".repeat(x.s.add)}${"-".repeat(x.s.del)}`);
    L.push(summary(ks.length, ins, del));
    return L;
  }
  function summary(n, ins, del) { return ` ${n} file${n === 1 ? "" : "s"} changed` + (ins ? `, ${ins} insertion${ins === 1 ? "" : "s"}(+)` : "") + (del ? `, ${del} deletion${del === 1 ? "" : "s"}(-)` : ""); }
  function modeLines(ch) { return Object.keys(ch).sort().map(k => ch[k][0] == null ? ` create mode 100644 ${k}` : ch[k][1] == null ? ` delete mode 100644 ${k}` : null).filter(Boolean); }
  function diffText(ch) {
    const out = [];
    Object.keys(ch).sort().forEach(k => {
      const [a, b] = ch[k];
      out.push(`diff --git a/${k} b/${k}`);
      if (a == null) out.push("new file mode 100644", `index 0000000..${hex(b, 7)}`, "--- /dev/null", `+++ b/${k}`);
      else if (b == null) out.push("deleted file mode 100644", `index ${hex(a, 7)}..0000000`, `--- a/${k}`, "+++ /dev/null");
      else out.push(`index ${hex(a, 7)}..${hex(b, 7)} 100644`, `--- a/${k}`, `+++ b/${k}`);
      out.push(...unified(a, b));
    });
    return out;
  }
  function deco(repo, sha) {
    const d = []; if (repo.head === sha) d.push("HEAD -> main"); if (repo.originHead === sha) d.push("origin/main");
    return d.length ? ` (${d.join(", ")})` : "";
  }
  function aheadBehind(repo) {
    const list = repo.commits; if (!repo.originHead) return { ahead: 0, behind: 0 };
    const mine = chain(list, repo.head).map(c => c.sha), theirs = chain(list, repo.originHead).map(c => c.sha);
    return { ahead: mine.filter(s => !theirs.includes(s)).length, behind: theirs.filter(s => !mine.includes(s)).length };
  }
  function writeTree(W, repo, from, to) { // move the working tree from one snapshot to another
    const h = hostOf(W, repo);
    Object.keys(from).forEach(k => { if (!(k in to)) delete h.fs[repo.path + "/" + k]; });
    Object.entries(to).forEach(([k, v]) => { h.fs[repo.path + "/" + k] = v; });
  }
  function commitNow(W, repo, msg) {
    const tree = indexTree(repo), ch = changes(headTree(repo), tree);
    const cm = newCommit(W, msg, tree, repo.head); repo.commits.push(cm); repo.head = cm.sha; repo.staged = {};
    return { cm, ch };
  }
  function packLines(n) { const o = Math.max(3, n * 3); return [`Enumerating objects: ${o}, done.`, `Counting objects: 100% (${o}/${o}), done.`, "Delta compression using up to 8 threads", `Compressing objects: 100% (${n * 2}/${n * 2}), done.`, `Writing objects: 100% (${n * 2 + 1}/${n * 2 + 1}), ${380 + n * 41} bytes | ${380 + n * 41}.00 KiB/s, done.`, `Total ${n * 2 + 1} (delta ${n}), reused 0 (delta 0), pack-reused 0`]; }

  const GIT = {
    status(W, repo) {
      const head = headTree(repo), idx = indexTree(repo), wt = workTree(W, repo);
      const staged = changes(head, idx), unst = {}, untracked = [];
      Object.keys(wt).forEach(k => { if (!(k in idx)) untracked.push(k); else if (wt[k] !== idx[k]) unst[k] = 1; });
      Object.keys(idx).forEach(k => { if (!(k in wt)) unst[k] = "deleted"; });
      const L = ["On branch main"], ab = aheadBehind(repo);
      if (repo.remote) {
        if (ab.ahead && ab.behind) L.push(`Your branch and 'origin/main' have diverged,`, `and have ${ab.ahead} and ${ab.behind} different commits each, respectively.`, `  (use "git pull" if you want to integrate the remote branch with yours)`);
        else if (ab.ahead) L.push(`Your branch is ahead of 'origin/main' by ${ab.ahead} commit${ab.ahead > 1 ? "s" : ""}.`, `  (use "git push" to publish your local commits)`);
        else if (ab.behind) L.push(`Your branch is behind 'origin/main' by ${ab.behind} commit${ab.behind > 1 ? "s" : ""}, and can be fast-forwarded.`, `  (use "git pull" to update your local branch)`);
        else L.push("Your branch is up to date with 'origin/main'.");
      }
      const sk = Object.keys(staged).sort(), uk = Object.keys(unst).sort();
      if (sk.length) { L.push("", "Changes to be committed:", '  (use "git restore --staged <file>..." to unstage)'); sk.forEach(k => L.push(`\t${staged[k][0] == null ? "new file:" : staged[k][1] == null ? "deleted:" : "modified:"}   ${relShow(W, repo, k)}`)); }
      if (uk.length) { L.push("", "Changes not staged for commit:", '  (use "git add/rm <file>..." to update what will be committed)', '  (use "git restore <file>..." to discard changes in working directory)'); uk.forEach(k => L.push(`\t${unst[k] === "deleted" ? "deleted:" : "modified:"}   ${relShow(W, repo, k)}`)); }
      if (untracked.length) { L.push("", "Untracked files:", '  (use "git add <file>..." to include in what will be committed)'); untracked.sort().forEach(k => L.push(`\t${relShow(W, repo, k)}`)); }
      if (!sk.length && !uk.length && !untracked.length) L.push("", "nothing to commit, working tree clean");
      else if (!sk.length) L.push("", untracked.length && !uk.length ? 'nothing added to commit but untracked files present (use "git add" to track)' : 'no changes added to commit (use "git add" and/or "git commit -a")');
      return L.join("\n");
    },
    add(W, repo, args, f) {
      const all = f.A || f.all || args.includes(".") && toRel(W, repo, ".") === "";
      const idx = indexTree(repo), wt = workTree(W, repo), head = headTree(repo);
      let targets = [];
      if (all) targets = [""];
      else { for (const a of args) { const r = toRel(W, repo, a); if (r == null) return err(`fatal: ${a}: '${a}' is outside repository at '${repo.path}'`, 128); if (r !== "" && !(r in wt) && !(r in idx) && !Object.keys(wt).concat(Object.keys(idx)).some(k => k.startsWith(r + "/"))) return err(`fatal: pathspec '${a}' did not match any files`, 128); targets.push(r); } }
      if (!targets.length) return "Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?";
      const under = (k) => targets.some(t => t === "" || k === t || k.startsWith(t + "/"));
      new Set(Object.keys(wt).concat(Object.keys(idx))).forEach(k => {
        if (!under(k)) return;
        const v = k in wt ? wt[k] : null;
        if (v === (k in head ? head[k] : null)) delete repo.staged[k]; else repo.staged[k] = v;
      });
      return "";
    },
    rm(W, repo, args, f) {
      const out = [], h = hostOf(W, repo), idx = indexTree(repo);
      for (const a of args) {
        const r = toRel(W, repo, a); const ks = Object.keys(idx).filter(k => k === r || (f.r && k.startsWith(r + "/")));
        if (!ks.length) return err(`fatal: pathspec '${a}' did not match any files`, 128);
        if (ks.length > 1 && !f.r && Object.keys(idx).some(k => k.startsWith(r + "/"))) return err(`fatal: not removing '${a}' recursively without -r`, 128);
        ks.forEach(k => { if (!f.cached) delete h.fs[repo.path + "/" + k]; repo.staged[k] = null; if (!(k in headTree(repo))) delete repo.staged[k]; out.push(`rm '${k}'`); });
      }
      return out.join("\n");
    },
    restore(W, repo, args, f) {
      const h = hostOf(W, repo);
      for (const a of args) {
        const r = toRel(W, repo, a); if (r == null) continue;
        if (f.staged || f.S) { Object.keys(repo.staged).filter(k => k === r || k.startsWith(r + "/") || r === "").forEach(k => delete repo.staged[k]); continue; }
        const idx = indexTree(repo), ks = Object.keys(idx).filter(k => k === r || k.startsWith(r + "/") || r === "");
        if (!ks.length) return err(`error: pathspec '${a}' did not match any file(s) known to git`);
        ks.forEach(k => { h.fs[repo.path + "/" + k] = idx[k]; });
      }
      return "";
    },
    commit(W, repo, args, f) {
      const msgs = f.$all("m").concat(f.$all("message")).filter(x => x !== true);
      if (f.a || f.all) { const wt = workTree(W, repo), head = headTree(repo), idx = indexTree(repo); Object.keys(idx).forEach(k => { const v = k in wt ? wt[k] : null; if (v !== idx[k]) { if (v === (k in head ? head[k] : null)) delete repo.staged[k]; else repo.staged[k] = v; } }); }
      const ch = changes(headTree(repo), indexTree(repo));
      if (!Object.keys(ch).length) { const st = GIT.status(W, repo); return { code: 1, out: st.replace(/^On branch main\n/, "On branch main\n") }; }
      if (!msgs.length) return err("Aborting commit due to empty commit message.\n(this terminal has no editor for commit messages: use git commit -m \"message\")");
      const { cm } = commitNow(W, repo, msgs.join("\n\n"));
      return [`[main ${cm.sha.slice(0, 7)}] ${firstLine(cm.msg)}`].concat(statLines(ch).slice(-1), modeLines(ch)).join("\n");
    },
    log(W, repo, args, f) {
      let n = +(f.n || f["max-count"] || 0); const num = args.find(a => /^-\d+$/.test(a)); if (num) n = +num.slice(1);
      const start = args.find(a => !/^-/.test(a)); const from = start ? resolveRev(repo, start) : findC(repo.commits, repo.head);
      if (start && !from) return err(`fatal: ambiguous argument '${start}': unknown revision or path not in the working tree.`, 128);
      const all = repo.commits.concat(repo.remote ? repo.remote.commits : []);
      let list = from ? chain(all, from.sha) : []; if (n) list = list.slice(0, n);
      if (!list.length) return err("fatal: your current branch 'main' does not have any commits yet", 128);
      if (f.oneline) return list.map(c => `${c.sha.slice(0, 7)}${deco(repo, c.sha)} ${firstLine(c.msg)}`).join("\n");
      return list.map(c => {
        const L = [`commit ${c.sha}${deco(repo, c.sha)}`, `Author: ${c.author}`, `Date:   ${gitDate(W, c.at)}`, "", ...c.msg.split("\n").map(l => l ? "    " + l : "")];
        if (f.stat) { const p = findC(all, c.parent); const ch = changes(p ? p.files : {}, c.files); if (Object.keys(ch).length) L.push("", ...statLines(ch)); }
        return L.join("\n");
      }).join("\n\n");
    },
    diff(W, repo, args, f) {
      const revs = args.filter(a => !a.startsWith("-") && a !== "--").flatMap(a => a.includes("..") ? a.split("..") : [a]);
      let a, b;
      if (revs.length >= 2) { const x = resolveRev(repo, revs[0]), y = resolveRev(repo, revs[1]); if (!x || !y) return err(`fatal: ambiguous argument '${!x ? revs[0] : revs[1]}': unknown revision or path not in the working tree.`, 128); a = x.files; b = y.files; }
      else if (revs.length === 1 && resolveRev(repo, revs[0])) { a = resolveRev(repo, revs[0]).files; b = workTree(W, repo); }
      else if (f.staged || f.cached) { a = headTree(repo); b = indexTree(repo); }
      else { a = indexTree(repo); const wt = workTree(W, repo); b = {}; Object.keys(a).forEach(k => { if (k in wt) b[k] = wt[k]; }); }
      let ch = changes(a, b);
      const paths = revs.length === 1 && !resolveRev(repo, revs[0]) ? [toRel(W, repo, revs[0])] : null;
      if (paths) ch = Object.fromEntries(Object.entries(ch).filter(([k]) => paths.some(p => k === p || k.startsWith(p + "/"))));
      if (f.stat) return Object.keys(ch).length ? statLines(ch).join("\n") : "";
      if (f["name-only"]) return Object.keys(ch).sort().join("\n");
      return diffText(ch).join("\n");
    },
    show(W, repo, args, f) {
      const ref = args.find(a => !a.startsWith("-")) || "HEAD";
      if (ref.includes(":")) { const [r, p] = ref.split(":"); const c = resolveRev(repo, r || "HEAD"); if (!c) return err(`fatal: invalid object name '${r}'.`, 128); const v = c.files[p.replace(/^\.\//, "")]; if (v == null) return err(`fatal: path '${p}' does not exist in '${r}'`, 128); return v.replace(/\n$/, ""); }
      const c = resolveRev(repo, ref); if (!c) return err(`fatal: ambiguous argument '${ref}': unknown revision or path not in the working tree.`, 128);
      const all = repo.commits.concat(repo.remote ? repo.remote.commits : []), p = findC(all, c.parent), ch = changes(p ? p.files : {}, c.files);
      const L = [`commit ${c.sha}${deco(repo, c.sha)}`, `Author: ${c.author}`, `Date:   ${gitDate(W, c.at)}`, "", ...c.msg.split("\n").map(l => l ? "    " + l : ""), ""];
      if (f.stat) L.push(...statLines(ch)); else L.push(...diffText(ch));
      return L.join("\n");
    },
    revert(W, repo, args, f) {
      const ref = args.find(a => !a.startsWith("-")); if (!ref) return err("usage: git revert [--no-edit] <commit>...", 129);
      const c = resolveRev(repo, ref); if (!c || !findC(repo.commits, c.sha)) return err(`fatal: bad revision '${ref}'`, 128);
      const wt = workTree(W, repo), idx = indexTree(repo);
      if (Object.keys(changes(headTree(repo), idx)).length || Object.keys(idx).some(k => wt[k] !== idx[k])) return err("error: your local changes would be overwritten by revert.\nhint: commit your changes or stash them to proceed.\nfatal: revert failed", 128);
      const p = findC(repo.commits, c.parent), ch = changes(p ? p.files : {}, c.files), head = headTree(repo), tree = Object.assign({}, head);
      for (const k of Object.keys(ch)) {
        if (head[k] !== ch[k][1]) return err(`error: could not revert ${c.sha.slice(0, 7)}... ${firstLine(c.msg)}\nhint: ${k} was changed again after that commit, so the revert conflicts.\nhint: (this simulator does not do conflict resolution: revert the newest commit first)`);
        if (ch[k][0] == null) delete tree[k]; else tree[k] = ch[k][0];
      }
      const before = headTree(repo);
      Object.keys(changes(before, tree)).forEach(k => { repo.staged[k] = k in tree ? tree[k] : null; });
      const { cm, ch: ch2 } = commitNow(W, repo, `Revert "${firstLine(c.msg)}"\n\nThis reverts commit ${c.sha}.`);
      writeTree(W, repo, before, cm.files);
      return [`[main ${cm.sha.slice(0, 7)}] Revert "${firstLine(c.msg)}"`].concat(statLines(ch2).slice(-1), modeLines(ch2)).join("\n");
    },
    reset(W, repo, args, f) {
      const ref = args.find(a => !a.startsWith("-"));
      if (f.hard) {
        const c = resolveRev(repo, ref || "HEAD"); if (!c) return err(`fatal: ambiguous argument '${ref}': unknown revision or path not in the working tree.`, 128);
        if (!findC(repo.commits, c.sha)) repo.commits.push(c);
        const wt = workTree(W, repo); writeTree(W, repo, wt, c.files); repo.head = c.sha; repo.staged = {};
        return `HEAD is now at ${c.sha.slice(0, 7)} ${firstLine(c.msg)}`;
      }
      const ks = Object.keys(repo.staged); repo.staged = {};
      return ks.length ? "Unstaged changes after reset:\n" + ks.sort().map(k => `M\t${k}`).join("\n") : "";
    },
    fetch(W, repo) {
      if (!repo.remote) return err("fatal: 'origin' does not appear to be a git repository", 128);
      const r = repo.remote, before = repo.originHead, fresh = r.commits.filter(c => !findC(repo.commits, c.sha));
      fresh.forEach(c => repo.commits.push(c)); repo.originHead = r.head;
      if (before === r.head) return "";
      return [`remote: Enumerating objects: ${fresh.length * 5 + 2}, done.`, `remote: Counting objects: 100% (${fresh.length * 5 + 2}/${fresh.length * 5 + 2}), done.`, `remote: Total ${fresh.length * 3} (delta ${fresh.length}), reused ${fresh.length * 3} (delta ${fresh.length}), pack-reused 0`, `Unpacking objects: 100% (${fresh.length * 3}/${fresh.length * 3}), done.`, `From ${r.url.replace(/\.git$/, "")}`, `   ${(before || "0000000").slice(0, 7)}..${r.head.slice(0, 7)}  main       -> origin/main`].join("\n");
    },
    pull(W, repo, args, f) {
      if (!repo.remote) return err("There is no tracking information for the current branch.", 1);
      const fo = GIT.fetch(W, repo); if (fo.err) return fo;
      const pre = fo ? fo + "\n" : "";
      if (repo.originHead === repo.head || isAncestor(repo.commits, repo.originHead, repo.head)) return pre + "Already up to date.";
      const wt = workTree(W, repo), idx = indexTree(repo), cur = headTree(repo);
      const dirty = Object.keys(idx).filter(k => wt[k] !== idx[k]).concat(Object.keys(repo.staged));
      const target = findC(repo.commits, repo.originHead);
      if (isAncestor(repo.commits, repo.head, repo.originHead)) {
        const ch = changes(cur, target.files), hit = dirty.filter(k => k in ch);
        if (hit.length) return err(pre + `Updating ${repo.head.slice(0, 7)}..${repo.originHead.slice(0, 7)}\nerror: Your local changes to the following files would be overwritten by merge:\n\t${hit.join("\n\t")}\nPlease commit your changes or stash them before you merge.\nAborting`);
        writeTree(W, repo, cur, target.files); const old = repo.head; repo.head = repo.originHead;
        return pre + [`Updating ${old.slice(0, 7)}..${repo.head.slice(0, 7)}`, "Fast-forward"].concat(Object.keys(ch).length ? statLines(ch) : [], modeLines(ch)).join("\n");
      }
      // diverged: rebase our commits on top of theirs (file level)
      if (!(f.rebase || f.r)) return err(pre + "hint: You have divergent branches and need to specify how to reconcile them.\nhint: You can do so by running one of the following commands sometime before\nhint: your next pull:\nhint:\nhint:   git config pull.rebase false  # merge\nhint:   git config pull.rebase true   # rebase\nhint:\nhint: You can replace \"git config\" with \"git config --global\" to set a\nhint: preference for all repositories. You can also pass --rebase, --no-rebase,\nhint: or --ff-only on the command line to override the configured default per\nhint: invocation.\nfatal: Need to specify how to reconcile divergent branches.", 128);
      if (dirty.length) return err(pre + "error: cannot pull with rebase: You have unstaged changes.\nerror: Please commit or stash them.", 128);
      const theirs = chain(repo.commits, repo.originHead).map(c => c.sha);
      const mine = chain(repo.commits, repo.head).filter(c => !theirs.includes(c.sha)).reverse();
      let base = target; const before = cur;
      for (const c of mine) {
        const p = findC(repo.commits, c.parent), ch = changes(p ? p.files : {}, c.files), tree = Object.assign({}, base.files);
        for (const k of Object.keys(ch)) { if (tree[k] !== ch[k][0] && tree[k] !== ch[k][1]) return err(pre + `Auto-merging ${k}\nCONFLICT (content): Merge conflict in ${k}\nerror: could not apply ${c.sha.slice(0, 7)}... ${firstLine(c.msg)}\n(this simulator does not do conflict resolution: git reset --hard origin/main, then make your change again)`); if (ch[k][1] == null) delete tree[k]; else tree[k] = ch[k][1]; }
        const nc = newCommit(W, c.msg, tree, base.sha, c.author, c.at); repo.commits.push(nc); base = nc;
      }
      writeTree(W, repo, before, base.files); repo.head = base.sha;
      return pre + "Successfully rebased and updated refs/heads/main.";
    },
    push(W, repo, args, f) {
      if (!repo.remote) return err("fatal: No configured push destination.", 128);
      const r = repo.remote, url = r.url, force = f.force || f.f || f["force-with-lease"];
      if (r.head === repo.head) return "Everything up-to-date";
      const ff = isAncestor(repo.commits.concat(r.commits), r.head, repo.head) && findC(repo.commits, r.head) || !r.head;
      if (!ff && !force) {
        const known = !!findC(repo.commits, r.head);
        return err(`To ${url}\n ! [rejected]        main -> main (${known ? "non-fast-forward" : "fetch first"})\nerror: failed to push some refs to '${url}'\n` + (known ? "hint: Updates were rejected because the tip of your current branch is behind\nhint: its remote counterpart. If you want to integrate the remote changes,\nhint: use 'git pull' before pushing again." : "hint: Updates were rejected because the remote contains work that you do not\nhint: have locally. This is usually caused by another repository pushing to\nhint: the same ref. If you want to integrate the remote changes, use\nhint: 'git pull' before pushing again.") + "\nhint: See the 'Note about fast-forwards' in 'git push --help' for details.");
      }
      if (!ff && r.protected) return err(`${packLines(1).join("\n")}\nremote: error: GH006: Protected branch update failed for refs/heads/main.\nremote: error: Cannot force-push to this branch\nTo ${url}\n ! [remote rejected] main -> main (protected branch hook declined)\nerror: failed to push some refs to '${url}'`);
      const send = chain(repo.commits, repo.head).filter(c => !findC(r.commits, c.sha));
      send.reverse().forEach(c => r.commits.push(c));
      const old = r.head; r.head = repo.head; repo.originHead = repo.head;
      return packLines(send.length || 1).concat([`To ${url}`, ff ? `   ${(old || "0000000").slice(0, 7)}..${repo.head.slice(0, 7)}  main -> main` : ` + ${(old || "").slice(0, 7)}...${repo.head.slice(0, 7)} main -> main (forced update)`]).join("\n");
    },
    branch(W, repo, args, f) { if (args.length) return err("(this simulator keeps one branch, main: in GitOps the branch that matters is the one Argo CD watches)"); return "* main" + (f.a || f.r ? "\n  remotes/origin/HEAD -> origin/main\n  remotes/origin/main" : ""); },
    remote(W, repo, args, f) { if (!repo.remote) return ""; return f.v ? `origin\t${repo.remote.url} (fetch)\norigin\t${repo.remote.url} (push)` : "origin"; }
  };
  GIT.checkout = (W, repo, args, f) => { const i = args.indexOf("--"); if (i >= 0) return GIT.restore(W, repo, args.slice(i + 1), {}); if (f.b) return GIT.branch(W, repo, ["x"], {}); if (args[0] === "main") return "Already on 'main'\nYour branch is up to date with 'origin/main'."; return err("(this simulator keeps one branch, main. To undo a file: git restore <file>)"); };
  GIT.switch = GIT.checkout;

  C.git = function (argv, ctx) {
    const W = ctx.W, sub = argv[1];
    const { _, f } = E.flags(argv.slice(2), ["m", "message", "n", "max-count", "C"]);
    if (!sub || sub === "--help" || sub === "help") return "usage: git [--version] <command> [<args>]\n\nThese are common Git commands:\n   clone      Clone a repository into a new directory\n   add        Add file contents to the index\n   rm         Remove files from the working tree and from the index\n   restore    Restore working tree files\n   diff       Show changes between commits, commit and working tree, etc\n   log        Show commit logs\n   show       Show various types of objects\n   status     Show the working tree status\n   commit     Record changes to the repository\n   reset      Reset current HEAD to the specified state\n   revert     Revert some existing commits\n   fetch      Download objects and refs from another repository\n   pull       Fetch from and integrate with another repository\n   push       Update remote refs along with associated objects";
    if (sub === "--version" || sub === "version") return "git version 2.47.1";
    if (sub === "config") return argv.length > 4 ? "" : (argv[2] === "user.name" ? W.git.user : argv[2] === "user.email" ? W.git.email : "");
    if (sub === "init") return err("(this lab already has its repository: cd into it)");
    if (sub === "clone") {
      const url = _[0], r = remoteByUrl(W, url); if (!url) return err("fatal: You must specify a repository to clone.", 128);
      if (!r) return err(`Cloning into '${(_[1] || url.split("/").pop().replace(/\.git$/, ""))}'...\nremote: Repository not found.\nfatal: repository '${url}' not found`, 128);
      const dir = E.norm(W, _[1] || url.split("/").pop().replace(/\.git$/, ""));
      if (W.git.repos[dir] || E.ls(W, dir).length) return err(`fatal: destination path '${_[1] || dir.split("/").pop()}' already exists and is not an empty directory.`, 128);
      const h = E.host(W), head = findC(r.commits, r.head);
      W.git.repos[dir] = { path: dir, host: h.name, branch: "main", head: r.head, originHead: r.head, commits: r.commits.slice(), staged: {}, remote: r };
      h.dirs.push(dir); Object.entries(head ? head.files : {}).forEach(([k, v]) => h.fs[dir + "/" + k] = v);
      const n = r.commits.length * 4 + 3;
      return `Cloning into '${_[1] || dir.split("/").pop()}'...\nremote: Enumerating objects: ${n}, done.\nremote: Counting objects: 100% (${n}/${n}), done.\nremote: Compressing objects: 100% (${n - 3}/${n - 3}), done.\nremote: Total ${n} (delta ${r.commits.length}), reused ${n} (delta ${r.commits.length}), pack-reused 0\nReceiving objects: 100% (${n}/${n}), 6.12 KiB | 6.12 MiB/s, done.\nResolving deltas: 100% (${r.commits.length}/${r.commits.length}), done.`;
    }
    const repo = repoAt(W);
    if (!repo) return err("fatal: not a git repository (or any of the parent directories): .git", 128);
    const fn = GIT[sub];
    if (!fn) return err(`git: '${sub}' is not a git command. See 'git --help'.`);
    return fn(W, repo, _, f);
  };

  // =====================================================================
  // HELM, part 1: a Go text/template renderer (the parts real charts use)
  // =====================================================================
  function TplError(msg) { this.msg = msg; }
  function lineCol(src, pos) { let l = 1, c = 1; for (let i = 0; i < pos; i++) { if (src[i] === "\n") { l++; c = 1; } else c++; } return [l, c]; }
  function tplParse(src, name, defines) {
    const toks = []; let i = 0;
    while (i < src.length) {
      const j = src.indexOf("{{", i);
      if (j < 0) { toks.push({ t: "text", v: src.slice(i) }); break; }
      let k = j + 2, trimL = false;
      if (src[k] === "-" && /\s/.test(src[k + 1] || "")) { trimL = true; k++; }
      while (src[k] === " ") k++;
      const [ln, col] = lineCol(src, j);
      let e, inner;
      if (src.startsWith("/*", k)) { // comment
        const ce = src.indexOf("*/", k); if (ce < 0) throw new TplError(`template: ${name}:${ln}: unclosed comment`);
        e = src.indexOf("}}", ce); inner = src.slice(ce + 2, e);
        let text = src.slice(i, j); if (trimL) text = text.replace(/\s+$/, ""); if (text) toks.push({ t: "text", v: text });
        i = e + 2; if (/-\s*$/.test(inner)) while (i < src.length && /\s/.test(src[i])) i++;
        continue;
      }
      e = k; let q = null;
      while (e < src.length) { const ch = src[e]; if (q) { if (ch === "\\" && q === '"') { e += 2; continue; } if (ch === q) q = null; e++; continue; } if (ch === '"' || ch === "`") { q = ch; e++; continue; } if (ch === "}" && src[e + 1] === "}") break; if (ch === "\n" && !q) { /* actions may span lines */ } e++; }
      if (e >= src.length) throw new TplError(`template: ${name}:${ln}: unclosed action`);
      inner = src.slice(k, e); let trimR = false;
      if (/\s-$/.test(inner)) { trimR = true; inner = inner.slice(0, -1); }
      let text = src.slice(i, j); if (trimL) text = text.replace(/\s+$/, "");
      if (text) toks.push({ t: "text", v: text });
      toks.push({ t: "act", v: inner.trim(), ln, col: col + (k - j) });
      i = e + 2; if (trimR) while (i < src.length && /\s/.test(src[i])) i++;
    }
    const top = { body: [] }, stack = [{ node: top, body: top.body, kind: "root" }];
    const where = (t) => `template: ${name}:${t.ln}`;
    for (const t of toks) {
      const fr = stack[stack.length - 1];
      if (t.t === "text") { fr.body.push({ type: "text", v: t.v }); continue; }
      const m = t.v.match(/^(\S+)\s*([\s\S]*)$/) || ["", "", ""], kw = m[1], rest = m[2];
      if (kw === "if" || kw === "with" || kw === "range") { const n = { type: kw, branches: [{ cond: parsePipe(rest, where(t), t), body: [] }], elseBody: null, at: t }; fr.body.push(n); stack.push({ node: n, body: n.branches[0].body, kind: kw }); continue; }
      if (kw === "else") {
        if (fr.kind === "root" || fr.kind === "define") throw new TplError(`${where(t)}: unexpected {{else}}`);
        const m2 = rest.match(/^(if|with)\s+([\s\S]*)$/);
        if (m2) { const b = { cond: parsePipe(m2[2], where(t), t), body: [] }; fr.node.branches.push(b); fr.body = b.body; }
        else { fr.node.elseBody = []; fr.body = fr.node.elseBody; }
        continue;
      }
      if (kw === "end") { if (stack.length === 1) throw new TplError(`${where(t)}: unexpected {{end}}`); const done = stack.pop(); if (done.kind === "define") defines[done.node.name] = done.node.body; continue; }
      if (kw === "define" || kw === "block") { const nm = (rest.match(/^"([^"]*)"/) || [])[1]; if (nm == null) throw new TplError(`${where(t)}: missing name in define`); const n = { type: "define", name: nm, body: [] }; if (kw === "block") fr.body.push({ type: "tmpl", name: nm, pipe: parsePipe(rest.replace(/^"[^"]*"\s*/, "") || ".", where(t), t), at: t }); stack.push({ node: n, body: n.body, kind: "define" }); continue; }
      if (kw === "template") { const nm = (rest.match(/^"([^"]*)"/) || [])[1]; const r2 = rest.replace(/^"[^"]*"\s*/, ""); fr.body.push({ type: "tmpl", name: nm, pipe: r2 ? parsePipe(r2, where(t), t) : null, at: t }); continue; }
      if (kw === "break" || kw === "continue") { fr.body.push({ type: kw }); continue; }
      fr.body.push({ type: "out", pipe: parsePipe(t.v, where(t), t), at: t });
    }
    if (stack.length > 1) throw new TplError(`template: ${name}:${lineCol(src, src.length)[0]}: unexpected EOF`);
    return top.body;
  }
  function exLex(s, where) {
    const out = []; let i = 0;
    while (i < s.length) {
      const c = s[i]; let m;
      if (/\s/.test(c)) { i++; continue; }
      if (c === "(" || c === ")" || c === "|" || c === ",") { out.push({ k: c, pos: i }); i++; continue; }
      if (c === ":" && s[i + 1] === "=") { out.push({ k: ":=" }); i += 2; continue; }
      if (c === "=") { out.push({ k: "=" }); i++; continue; }
      if (c === '"') { let j = i + 1, v = ""; while (j < s.length && s[j] !== '"') { if (s[j] === "\\") { const n = s[j + 1]; v += n === "n" ? "\n" : n === "t" ? "\t" : n; j += 2; } else v += s[j++]; } if (j >= s.length) throw new TplError(`${where}: unterminated quoted string`); out.push({ k: "lit", v, text: s.slice(i, j + 1), pos: i }); i = j + 1; continue; }
      if (c === "`") { const j = s.indexOf("`", i + 1); out.push({ k: "lit", v: s.slice(i + 1, j), text: s.slice(i, j + 1), pos: i }); i = j + 1; continue; }
      if ((m = s.slice(i).match(/^-?\d+(\.\d+)?/)) && (c !== "-" || /\d/.test(s[i + 1] || ""))) { out.push({ k: "lit", v: +m[0], text: m[0], pos: i }); i += m[0].length; continue; }
      if ((m = s.slice(i).match(/^\$[A-Za-z0-9_]*((?:\.[A-Za-z0-9_]+)*)/))) { out.push({ k: "var", v: m[0].split(".")[0], path: m[1] ? m[1].slice(1).split(".") : [], text: m[0], pos: i }); i += m[0].length; continue; }
      if ((m = s.slice(i).match(/^(\.[A-Za-z0-9_]+)+/))) { out.push({ k: "field", path: m[0].slice(1).split("."), text: m[0], pos: i }); i += m[0].length; continue; }
      if (c === ".") { out.push({ k: "field", path: [], text: ".", pos: i }); i++; continue; }
      if ((m = s.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/))) { const w = m[0]; out.push(w === "true" || w === "false" ? { k: "lit", v: w === "true", text: w, pos: i } : w === "nil" ? { k: "lit", v: null, text: w, pos: i } : { k: "id", v: w, text: w, pos: i }); i += w.length; continue; }
      throw new TplError(`${where}: unexpected "${c}" in operand`);
    }
    return out;
  }
  function parsePipe(s, where, at) {
    const toks = exLex(s, where); let p = 0; const pipe = { decl: null, assign: false, cmds: [], text: s };
    if (toks[0] && toks[0].k === "var") {
      if (toks[1] && (toks[1].k === ":=" || toks[1].k === "=")) { pipe.decl = [toks[0].v]; pipe.assign = toks[1].k === "="; p = 2; }
      else if (toks[1] && toks[1].k === "," && toks[2] && toks[2].k === "var" && toks[3] && toks[3].k === ":=") { pipe.decl = [toks[0].v, toks[2].v]; p = 4; }
    }
    function cmds(closing) {
      const out = []; let cur = [];
      while (p < toks.length && !(closing && toks[p].k === ")")) {
        const t = toks[p];
        if (t.k === "|") { if (!cur.length) throw new TplError(`${where}: missing command`); out.push(cur); cur = []; p++; continue; }
        if (t.k === "(") { p++; const sub = cmds(true); if (!toks[p] || toks[p].k !== ")") throw new TplError(`${where}: unclosed left paren`); p++; cur.push({ k: "sub", pipe: { cmds: sub }, text: "(...)" }); continue; }
        if (t.k === ")") throw new TplError(`${where}: unexpected right paren`);
        cur.push(t); p++;
      }
      if (cur.length) out.push(cur);
      if (!out.length) throw new TplError(`${where}: missing value for command`);
      return out;
    }
    pipe.cmds = cmds(false);
    return pipe;
  }
  // ---- evaluation ----
  const isEmpty = (v) => v == null || v === false || v === 0 || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length);
  const truth = (v) => !isEmpty(v);
  const goType = (v) => v == null ? "<nil>" : Array.isArray(v) ? "[]interface {}" : typeof v === "object" ? "map[string]interface {}" : typeof v === "number" ? (Number.isInteger(v) ? "int64" : "float64") : typeof v === "boolean" ? "bool" : "string";
  function show(v) {
    if (v === undefined || v === null) return "";
    if (Array.isArray(v)) return "[" + v.map(show).join(" ") + "]";
    if (typeof v === "object") return "map[" + Object.keys(v).sort().map(k => k + ":" + show(v[k])).join(" ") + "]";
    return String(v);
  }
  const sstr = (v) => v == null ? "" : typeof v === "object" ? show(v) : String(v);
  const indentStr = (n, s) => sstr(s).split("\n").map(l => " ".repeat(n) + l).join("\n");
  function toYamlStr(v) { if (v == null) return "null"; if (typeof v !== "object") return String(v); return E.yaml.dump(v).replace(/\n$/, ""); }
  function sprintf(fmt, args) {
    let i = 0;
    return String(fmt).replace(/%([-0-9.]*)([svdqtf%])/g, (m, w, c) => { if (c === "%") return "%"; const a = args[i++]; if (a === undefined) return `%!${c}(MISSING)`; if (c === "q") return JSON.stringify(sstr(a)); if (c === "d") return String(parseInt(a, 10)); if (c === "f") return (+a).toFixed(w.includes(".") ? +w.split(".")[1] : 6); return sstr(a); });
  }
  const same = (a, b) => (a == null && b == null) || a === b || (typeof a === "number" && typeof b === "number" && a === b);
  const FN = {
    default: (a) => { const v = a.length > 1 ? a[a.length - 1] : undefined; return isEmpty(v) ? a[0] : v; },
    quote: (a) => a.filter(x => x != null).map(x => JSON.stringify(sstr(x))).join(" "),
    squote: (a) => a.filter(x => x != null).map(x => "'" + sstr(x) + "'").join(" "),
    toYaml: (a) => toYamlStr(a[0]), toJson: (a) => JSON.stringify(a[0] == null ? null : a[0]), toString: (a) => sstr(a[0]),
    nindent: (a) => "\n" + indentStr(+a[0], a[1]), indent: (a) => indentStr(+a[0], a[1]),
    printf: (a) => sprintf(a[0], a.slice(1)), print: (a) => a.map(sstr).join(""), println: (a) => a.map(sstr).join(" ") + "\n",
    trunc: (a) => { const n = +a[0], s = sstr(a[1]); return n >= 0 ? s.slice(0, n) : s.slice(n); },
    trimSuffix: (a) => { const s = sstr(a[1]), x = sstr(a[0]); return x && s.endsWith(x) ? s.slice(0, s.length - x.length) : s; },
    trimPrefix: (a) => { const s = sstr(a[1]), x = sstr(a[0]); return x && s.startsWith(x) ? s.slice(x.length) : s; },
    trim: (a) => sstr(a[0]).trim(), upper: (a) => sstr(a[0]).toUpperCase(), lower: (a) => sstr(a[0]).toLowerCase(),
    title: (a) => sstr(a[0]).replace(/\b\w/g, x => x.toUpperCase()),
    replace: (a) => sstr(a[2]).split(sstr(a[0])).join(sstr(a[1])),
    contains: (a) => sstr(a[1]).includes(sstr(a[0])), hasPrefix: (a) => sstr(a[1]).startsWith(sstr(a[0])), hasSuffix: (a) => sstr(a[1]).endsWith(sstr(a[0])),
    eq: (a) => a.slice(1).some(x => same(a[0], x)), ne: (a) => !same(a[0], a[1]),
    lt: (a) => a[0] < a[1], gt: (a) => a[0] > a[1], le: (a) => a[0] <= a[1], ge: (a) => a[0] >= a[1],
    not: (a) => !truth(a[0]), empty: (a) => isEmpty(a[0]), coalesce: (a) => a.find(x => !isEmpty(x)), ternary: (a) => truth(a[2]) ? a[0] : a[1],
    int: (a) => parseInt(a[0], 10) || 0, int64: (a) => parseInt(a[0], 10) || 0, float64: (a) => parseFloat(a[0]) || 0, atoi: (a) => parseInt(a[0], 10) || 0,
    add: (a) => a.reduce((x, y) => x + (+y), 0), sub: (a) => +a[0] - +a[1], mul: (a) => a.reduce((x, y) => x * +y, 1), max: (a) => Math.max(...a.map(Number)), min: (a) => Math.min(...a.map(Number)),
    b64enc: (a) => b64(sstr(a[0])), b64dec: (a) => E.unb64(sstr(a[0])) || "", sha256sum: (a) => hex(sstr(a[0]), 64),
    list: (a) => a.slice(), dict: (a) => { const o = {}; for (let i = 0; i < a.length; i += 2) o[sstr(a[i])] = a[i + 1]; return o; },
    get: (a) => { const v = (a[0] || {})[a[1]]; return v == null ? "" : v; }, hasKey: (a) => a[0] != null && Object.prototype.hasOwnProperty.call(a[0], a[1]),
    keys: (a) => Object.keys(a[0] || {}).sort(), len: (a) => a[0] == null ? 0 : typeof a[0] === "object" && !Array.isArray(a[0]) ? Object.keys(a[0]).length : a[0].length,
    index: (a) => a.slice(1).reduce((o, k) => o == null ? undefined : o[k], a[0]), join: (a) => (a[1] || []).map(sstr).join(sstr(a[0])),
    lookup: () => ({}), semverCompare: () => true, kindIs: (a) => ({ map: "object", slice: "array", string: "string", int: "number", int64: "number", float64: "number", bool: "boolean" }[a[0]] === (Array.isArray(a[1]) ? "array" : typeof a[1])), typeOf: (a) => goType(a[0])
  };
  function lookupVar(sc, name) { for (let s = sc; s; s = s.parent) if (Object.prototype.hasOwnProperty.call(s.vars, name)) return { s, v: s.vars[name] }; return null; }
  function execErr(ctx, at, text, msg) { const col = at ? at.col + Math.max(0, (at.v || "").indexOf(text)) : 0; return new TplError(`template: ${ctx.name}:${at ? at.ln : 0}:${col}: executing "${ctx.name}" at <${text}>: ${msg}`); }
  function walkPath(base, path, ctx, at, text) {
    let cur = base;
    for (const k of path) {
      if (cur == null) throw execErr(ctx, at, text, `nil pointer evaluating interface {}.${k}`);
      if (typeof cur !== "object" || Array.isArray(cur)) throw execErr(ctx, at, text, `can't evaluate field ${k} in type ${goType(cur)}`);
      cur = cur[k];
    }
    return cur;
  }
  function evalArg(t, dot, sc, ctx, at) {
    if (t.k === "lit") return t.v;
    if (t.k === "field") return walkPath(dot, t.path, ctx, at, t.text);
    if (t.k === "var") { const r = lookupVar(sc, t.v); if (!r) throw new TplError(`template: ${ctx.name}:${at ? at.ln : 0}: undefined variable "${t.v}"`); return walkPath(r.v, t.path, ctx, at, t.text); }
    if (t.k === "sub") return evalPipe(t.pipe, dot, sc, ctx, at);
    if (t.k === "id") return evalCmd([t], dot, sc, ctx, at, undefined, false);
    throw new TplError(`template: ${ctx.name}: bad operand`);
  }
  function evalCmd(cmd, dot, sc, ctx, at, piped, hasPiped) {
    const first = cmd[0];
    if (first.k === "id") {
      const nm = first.v, rest = cmd.slice(1);
      if (nm === "and" || nm === "or") { const all = rest.map(x => () => evalArg(x, dot, sc, ctx, at)); if (hasPiped) all.push(() => piped); let v; for (const g of all) { v = g(); if (nm === "and" ? !truth(v) : truth(v)) return v; } return v; }
      if (!FN[nm] && !["include", "required", "fail", "tpl"].includes(nm)) throw new TplError(`parse error at (${ctx.name}:${at ? at.ln : 0}): function "${nm}" not defined`);
      const args = rest.map(x => evalArg(x, dot, sc, ctx, at)); if (hasPiped) args.push(piped);
      if (nm === "include") { const body = ctx.defines[args[0]]; if (!body) throw execErr(ctx, at, "include", `error calling include: template: no template "${args[0]}" associated with template "gotpl"`); if ((ctx.depth || 0) > 40) throw new TplError("rendering template has a nested reference name"); return renderNodes(body, args[1], { vars: { $: args[1] }, parent: null }, Object.assign({}, ctx, { depth: (ctx.depth || 0) + 1 })); }
      if (nm === "required") { if (isEmpty(args[1]) && args[1] !== 0 && args[1] !== false) throw new TplError(`execution error at (${ctx.name}:${at ? at.ln : 0}:${at ? at.col : 0}): ${sstr(args[0])}`); return args[1]; }
      if (nm === "fail") throw new TplError(`execution error at (${ctx.name}:${at ? at.ln : 0}:${at ? at.col : 0}): ${sstr(args[0])}`);
      if (nm === "tpl") { const defs = Object.assign({}, ctx.defines); const nodes = tplParse(sstr(args[0]), ctx.name, defs); return renderNodes(nodes, args[1], { vars: { $: args[1] }, parent: null }, Object.assign({}, ctx, { defines: defs })); }
      return FN[nm](args);
    }
    if (cmd.length > 1 || hasPiped) throw execErr(ctx, at, first.text || "", `can't give argument to non-function ${first.text}`);
    return evalArg(first, dot, sc, ctx, at);
  }
  function evalPipe(pipe, dot, sc, ctx, at) {
    let v, has = false;
    pipe.cmds.forEach(cmd => { v = evalCmd(cmd, dot, sc, ctx, at, v, has); has = true; });
    if (pipe.decl && pipe.decl.length === 1) { if (pipe.assign) { const r = lookupVar(sc, pipe.decl[0]); if (r) r.s.vars[pipe.decl[0]] = v; else sc.vars[pipe.decl[0]] = v; } else sc.vars[pipe.decl[0]] = v; }
    return v;
  }
  const BREAK = {}, CONTINUE = {};
  function renderNodes(nodes, dot, sc, ctx) {
    let out = "";
    for (const n of nodes) {
      if (n.type === "text") out += n.v;
      else if (n.type === "out") { const v = evalPipe(n.pipe, dot, sc, ctx, n.at); if (!n.pipe.decl) out += show(v); }
      else if (n.type === "if") {
        let hit = false;
        for (const b of n.branches) { const s2 = { vars: {}, parent: sc }; if (truth(evalPipe(b.cond, dot, s2, ctx, n.at))) { out += renderNodes(b.body, dot, s2, ctx); hit = true; break; } }
        if (!hit && n.elseBody) out += renderNodes(n.elseBody, dot, { vars: {}, parent: sc }, ctx);
      } else if (n.type === "with") {
        let hit = false;
        for (const b of n.branches) { const s2 = { vars: {}, parent: sc }; const v = evalPipe(b.cond, dot, s2, ctx, n.at); if (truth(v)) { out += renderNodes(b.body, v, s2, ctx); hit = true; break; } }
        if (!hit && n.elseBody) out += renderNodes(n.elseBody, dot, { vars: {}, parent: sc }, ctx);
      } else if (n.type === "range") {
        const b = n.branches[0], decl = b.cond.decl; const pipe = Object.assign({}, b.cond, { decl: null });
        const v = evalPipe(pipe, dot, sc, ctx, n.at);
        let items = [];
        if (Array.isArray(v)) items = v.map((x, i) => [i, x]);
        else if (v && typeof v === "object") items = Object.keys(v).sort().map(k => [k, v[k]]);
        else if (typeof v === "number") items = Array.from({ length: v }, (_, i) => [i, i]);
        else if (v != null && v !== "") throw execErr(ctx, n.at, b.cond.text, `range can't iterate over ${v}`);
        if (!items.length) { if (n.elseBody) out += renderNodes(n.elseBody, dot, { vars: {}, parent: sc }, ctx); continue; }
        for (const [k, x] of items) {
          const s2 = { vars: {}, parent: sc };
          if (decl && decl.length === 1) s2.vars[decl[0]] = x; if (decl && decl.length === 2) { s2.vars[decl[0]] = k; s2.vars[decl[1]] = x; }
          try { out += renderNodes(b.body, x, s2, ctx); } catch (e) { if (e && e.part != null) { out += e.part; if (e.sig === BREAK) break; continue; } throw e; }
        }
      } else if (n.type === "tmpl") {
        const body = ctx.defines[n.name]; if (!body) throw execErr(ctx, n.at, `template "${n.name}"`, `template: no template "${n.name}" associated with template "gotpl"`);
        const data = n.pipe ? evalPipe(n.pipe, dot, sc, ctx, n.at) : null;
        out += renderNodes(body, data, { vars: { $: data }, parent: null }, Object.assign({}, ctx, { depth: (ctx.depth || 0) + 1 }));
      } else if (n.type === "break" || n.type === "continue") throw { part: out, sig: n.type === "break" ? BREAK : CONTINUE };
    }
    return out;
  }
  E.tplRender = function (src, data, name) { const defs = {}; const nodes = tplParse(src, name || "gotpl", defs); return renderNodes(nodes, data, { vars: { $: data }, parent: null }, { name: name || "gotpl", defines: defs }); };

  // =====================================================================
  // HELM, part 2: charts, values, rendering a release
  // =====================================================================
  E.inits.push(W => { W.helm = { repos: {}, releases: [] }; });
  // values: deep merge, maps merge, a null override deletes the key (like Helm's coalesce)
  function coalesce(base, over) {
    if (over == null || typeof over !== "object" || Array.isArray(over)) return E.clone(over);
    const out = base && typeof base === "object" && !Array.isArray(base) ? E.clone(base) : {};
    Object.keys(over).forEach(k => { if (over[k] === null) delete out[k]; else out[k] = coalesce(out[k], over[k]); });
    return out;
  }
  // --set a.b=1,c=true,d=null,list={x,y},items[0].name=x  (numbers become int64, like Helm's strvals)
  function parseSet(expr, asString) {
    const out = {}, parts = []; let depth = 0, cur = "";
    for (const ch of String(expr)) { if (ch === "{") depth++; if (ch === "}") depth--; if (ch === "," && !depth) { parts.push(cur); cur = ""; } else cur += ch; }
    if (cur) parts.push(cur);
    for (const p of parts) {
      const i = p.indexOf("="); if (i < 0) throw new Error(`failed parsing --set data: key "${p}" has no value`);
      const key = p.slice(0, i), raw = p.slice(i + 1);
      const typed = (s) => asString ? s : s === "true" ? true : s === "false" ? false : s === "null" ? null : /^-?\d+$/.test(s) && s.length < 16 && !(s.length > 1 && s[0] === "0") ? parseInt(s, 10) : s;
      const val = /^\{.*\}$/.test(raw) ? raw.slice(1, -1).split(",").filter(Boolean).map(typed) : typed(raw);
      const ks = key.split(/(?<!\\)\./).map(k => k.replace(/\\\./g, "."));
      let o = out;
      ks.forEach((k, j) => {
        const m = k.match(/^(.*)\[(\d+)\]$/), last = j === ks.length - 1;
        if (m) { o[m[1]] = Array.isArray(o[m[1]]) ? o[m[1]] : []; const arr = o[m[1]]; if (last) arr[+m[2]] = val; else { arr[+m[2]] = arr[+m[2]] || {}; o = arr[+m[2]]; } }
        else if (last) o[k] = val; else { o[k] = o[k] && typeof o[k] === "object" ? o[k] : {}; o = o[k]; }
      });
    }
    return out;
  }
  E.helmParseSet = parseSet;
  // podinfo, the chart every Helm tutorial uses (simplified from the real stefanprodan/podinfo chart)
  function podinfoChart(ver) {
    return {
      "Chart.yaml": `apiVersion: v1\nname: podinfo\nversion: ${ver}\nappVersion: ${ver}\nkubeVersion: ">=1.23.0-0"\ndescription: Podinfo Helm chart for Kubernetes\nhome: https://github.com/stefanprodan/podinfo\nsources:\n  - https://github.com/stefanprodan/podinfo\n`,
      "values.yaml": `# Default values for podinfo.\n\nreplicaCount: 1\nlogLevel: info\n\nui:\n  color: "#34577c"\n  message: ""\n\nimage:\n  repository: ghcr.io/stefanprodan/podinfo\n  tag: ${ver}\n  pullPolicy: IfNotPresent\n\nservice:\n  enabled: true\n  type: ClusterIP\n  httpPort: 9898\n\nresources:\n  limits: {}\n  requests:\n    cpu: 1m\n    memory: 16Mi\n\nnameOverride: ""\nfullnameOverride: ""\n`,
      "templates/_helpers.tpl": `{{/* Expand the name of the chart. */}}\n{{- define "podinfo.name" -}}\n{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}\n{{- end }}\n\n{{/* A full name: release-chart, or just the release when it already contains the chart name. */}}\n{{- define "podinfo.fullname" -}}\n{{- if .Values.fullnameOverride }}\n{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}\n{{- else }}\n{{- $name := default .Chart.Name .Values.nameOverride }}\n{{- if contains $name .Release.Name }}\n{{- .Release.Name | trunc 63 | trimSuffix "-" }}\n{{- else }}\n{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}\n{{- end }}\n{{- end }}\n{{- end }}\n\n{{- define "podinfo.chart" -}}\n{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}\n{{- end }}\n\n{{- define "podinfo.labels" -}}\nhelm.sh/chart: {{ include "podinfo.chart" . }}\n{{ include "podinfo.selectorLabels" . }}\napp.kubernetes.io/version: {{ .Chart.AppVersion | quote }}\napp.kubernetes.io/managed-by: {{ .Release.Service }}\n{{- end }}\n\n{{- define "podinfo.selectorLabels" -}}\napp.kubernetes.io/name: {{ include "podinfo.fullname" . }}\n{{- end }}\n`,
      "templates/deployment.yaml": `apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: {{ template "podinfo.fullname" . }}\n  labels:\n    {{- include "podinfo.labels" . | nindent 4 }}\nspec:\n  replicas: {{ .Values.replicaCount }}\n  strategy:\n    type: RollingUpdate\n    rollingUpdate:\n      maxUnavailable: 1\n  selector:\n    matchLabels:\n      {{- include "podinfo.selectorLabels" . | nindent 6 }}\n  template:\n    metadata:\n      labels:\n        {{- include "podinfo.selectorLabels" . | nindent 8 }}\n    spec:\n      containers:\n        - name: {{ .Chart.Name }}\n          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"\n          imagePullPolicy: {{ .Values.image.pullPolicy }}\n          command:\n            - ./podinfo\n            - --port={{ .Values.service.httpPort | default 9898 }}\n            - --level={{ .Values.logLevel }}\n          env:\n          {{- if .Values.ui.message }}\n            - name: PODINFO_UI_MESSAGE\n              value: {{ quote .Values.ui.message }}\n          {{- end }}\n            - name: PODINFO_UI_COLOR\n              value: {{ quote .Values.ui.color }}\n          ports:\n            - name: http\n              containerPort: {{ .Values.service.httpPort | default 9898 }}\n              protocol: TCP\n          livenessProbe:\n            httpGet:\n              path: /healthz\n              port: {{ .Values.service.httpPort | default 9898 }}\n          readinessProbe:\n            httpGet:\n              path: /readyz\n              port: {{ .Values.service.httpPort | default 9898 }}\n          resources:\n            {{- toYaml .Values.resources | nindent 12 }}\n`,
      "templates/service.yaml": `{{- if .Values.service.enabled -}}\napiVersion: v1\nkind: Service\nmetadata:\n  name: {{ template "podinfo.fullname" . }}\n  labels:\n    {{- include "podinfo.labels" . | nindent 4 }}\nspec:\n  type: {{ .Values.service.type }}\n  ports:\n    - port: {{ .Values.service.httpPort }}\n      targetPort: http\n      protocol: TCP\n      name: http\n  selector:\n    {{- include "podinfo.selectorLabels" . | nindent 4 }}\n{{- end }}\n`,
      "templates/NOTES.txt": `1. Get the application URL by running these commands:\n  echo "Visit http://127.0.0.1:8080 to use your application"\n  kubectl -n {{ .Release.Namespace }} port-forward deploy/{{ template "podinfo.fullname" . }} 8080:{{ .Values.service.httpPort }}\n`
    };
  }
  E.helmCatalog = { "https://stefanprodan.github.io/podinfo": { charts: { podinfo: { "6.7.0": podinfoChart("6.7.0"), "6.7.1": podinfoChart("6.7.1"), "6.8.0": podinfoChart("6.8.0") } } } };
  const semverCmp = (a, b) => { const x = String(a).split(/[.-]/).map(n => +n || 0), y = String(b).split(/[.-]/).map(n => +n || 0); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
  function chartFromFiles(files, where) {
    if (files["Chart.yaml"] == null) return { err: `Chart.yaml file is missing` };
    let meta, values;
    try { meta = E.yaml.parse(files["Chart.yaml"]) || {}; } catch (e) { return { err: `cannot load Chart.yaml: error converting YAML to JSON: yaml: ${e.message}` }; }
    if (!meta.name) return { err: "validation: chart.metadata.name is required" };
    if (!meta.version) return { err: "validation: chart.metadata.version is required" };
    try { values = files["values.yaml"] ? E.yaml.parse(files["values.yaml"]) || {} : {}; } catch (e) { return { err: `cannot load values.yaml: error converting YAML to JSON: yaml: ${e.message}` }; }
    const templates = {}; Object.keys(files).filter(k => k.startsWith("templates/")).sort().forEach(k => templates[k] = files[k]);
    // subcharts: charts/<name>-<version>.tgz (what helm dependency update downloads) or an unpacked charts/<name>/ folder
    const subcharts = [];
    Object.keys(files).filter(k => /^charts\/[^/]+\.tgz$/.test(k)).sort().forEach(k => {
      const m = String(files[k]).match(/SIMULATED CHART ARCHIVE: (\S+?)-(\d[^\s]*) from (\S+)/); if (!m) return;
      const src = ((E.helmCatalog[m[3]] || {}).charts || {})[m[1]]; const fl = src && src[m[2]]; if (!fl) return;
      const sc = chartFromFiles(fl, k); if (!sc.err) subcharts.push(sc);
    });
    const dirs = new Set(Object.keys(files).filter(k => /^charts\/[^/]+\/Chart\.yaml$/.test(k)).map(k => k.split("/")[1]));
    dirs.forEach(d => { const fl = {}; Object.keys(files).filter(k => k.startsWith(`charts/${d}/`)).forEach(k => fl[k.slice(d.length + 8)] = files[k]); const sc = chartFromFiles(fl, `charts/${d}`); if (!sc.err) subcharts.push(sc); });
    const deps = Array.isArray(meta.dependencies) ? meta.dependencies : [];
    const missing = deps.filter(dp => !subcharts.some(s => s.meta.name === dp.name)).map(dp => dp.name);
    return { meta, values, templates, files, where, subcharts, deps, missing };
  }
  const depErr = (ch) => ch.missing && ch.missing.length ? `An error occurred while checking for chart dependencies. You may need to run \`helm dependency build\` to fetch missing dependencies: found in Chart.yaml, but missing in charts/ directory: ${ch.missing.join(", ")}` : null;
  // Helm hooks: objects with helm.sh/hook are not part of the release manifest; Helm runs them around install/upgrade
  const helmHook = (o) => (((o || {}).metadata || {}).annotations || {})["helm.sh/hook"] || null;
  // a chart reference: ./dir, dir, repo/chart (needs helm repo add)
  function resolveChart(W, ref, version) {
    if (!ref) return { err: "must either provide a name or specify --generate-name" };
    const dir = E.norm(W, ref), m = ref.match(/^([^./][^/]*)\/([^/]+)$/);
    if (!(m && W.helm.repos[m[1]]) && E.isDir(W, dir)) {
      const files = {}; E.walk(W, dir).forEach(p => files[p.slice(dir.length + 1)] = E.read(W, p));
      return chartFromFiles(files, ref);
    }
    if (!m) return { err: /^[.\/~]/.test(ref) ? `path "${ref}" not found` : `non-absolute URLs should be in form of repo_name/path_to_chart, got: ${ref}` };
    const repo = W.helm.repos[m[1]]; if (!repo) return { err: `repo ${m[1]} not found` };
    const cat = E.helmCatalog[repo.url] || {}, ch = (cat.charts || {})[m[2]];
    if (!ch) return { err: `chart "${m[2]}" not found in ${m[1]} index. (try 'helm repo update'): no chart name found` };
    const vers = Object.keys(ch).sort(semverCmp), v = version || vers[vers.length - 1];
    if (!ch[v]) return { err: `chart "${m[2]}" matching ${version} not found in ${m[1]} index. (try 'helm repo update'): no chart version found for ${m[2]}-${version}` };
    return chartFromFiles(ch[v], ref);
  }
  // Helm's install order: Namespace ... ConfigMap, Secret ... Service ... Deployment
  const ORDER = ["Namespace", "NetworkPolicy", "ResourceQuota", "LimitRange", "PodDisruptionBudget", "ServiceAccount", "Secret", "ConfigMap", "PersistentVolumeClaim", "Role", "RoleBinding", "Service", "DaemonSet", "Pod", "ReplicaSet", "Deployment", "HorizontalPodAutoscaler", "StatefulSet", "Job", "CronJob", "Ingress"];
  const ordIdx = (k) => { const i = ORDER.indexOf(k); return i < 0 ? ORDER.length : i; };
  // what the kube-apiserver's schema rejects before anything is created (Helm validates the manifest first)
  const CT_FIELDS = ["name", "image", "command", "args", "workingDir", "ports", "envFrom", "env", "resources", "resizePolicy", "restartPolicy", "volumeMounts", "volumeDevices", "livenessProbe", "readinessProbe", "startupProbe", "lifecycle", "terminationMessagePath", "terminationMessagePolicy", "imagePullPolicy", "securityContext", "stdin", "stdinOnce", "tty"];
  function schemaCheck(o) {
    const K = o.kind, V = (path, msg) => `error validating "": error validating data: ValidationError(${K}.${path}): ${msg}`;
    const typ = (v) => typeof v === "number" ? "integer" : typeof v === "boolean" ? "boolean" : Array.isArray(v) ? "array" : v && typeof v === "object" ? "map" : "string";
    if (["Deployment", "StatefulSet", "ReplicaSet"].includes(K) && o.spec) {
      if (o.spec.replicas != null && typeof o.spec.replicas !== "number") return V("spec.replicas", `invalid type for io.k8s.api.apps.v1.${K}Spec.replicas: got "${typ(o.spec.replicas)}", expected "integer"`);
    }
    const pod = ["Deployment", "StatefulSet", "DaemonSet", "ReplicaSet", "Job"].includes(K) ? E.get(o, "spec.template.spec") : K === "Pod" ? o.spec : null;
    const base = K === "Pod" ? "spec" : "spec.template.spec";
    if (pod) for (const [i, ct] of (pod.containers || []).entries()) {
      if (!ct || typeof ct !== "object") continue;
      const bad = Object.keys(ct).find(k => !CT_FIELDS.includes(k)); if (bad) return V(`${base}.containers[${i}]`, `unknown field "${bad}" in io.k8s.api.core.v1.Container`);
      for (const [j, p] of (ct.ports || []).entries()) if (p && p.containerPort != null && typeof p.containerPort !== "number") return V(`${base}.containers[${i}].ports[${j}].containerPort`, `invalid type for io.k8s.api.core.v1.ContainerPort.containerPort: got "${typ(p.containerPort)}", expected "integer"`);
      for (const [j, e] of (ct.env || []).entries()) if (e && e.value != null && typeof e.value !== "string") return V(`${base}.containers[${i}].env[${j}].value`, `invalid type for io.k8s.api.core.v1.EnvVar.value: got "${typ(e.value)}", expected "string"`);
      if (ct.resources && typeof ct.resources === "object") { const bad2 = Object.keys(ct.resources).find(k => !["limits", "requests", "claims"].includes(k)); if (bad2) return V(`${base}.containers[${i}].resources`, `unknown field "${bad2}" in io.k8s.api.core.v1.ResourceRequirements`); }
    }
    if (K === "Service") for (const [i, p] of (E.get(o, "spec.ports") || []).entries()) if (p && p.port != null && typeof p.port !== "number") return V(`spec.ports[${i}].port`, `invalid type for io.k8s.api.core.v1.ServicePort.port: got "${typ(p.port)}", expected "integer"`);
    for (const k of ["labels", "annotations"]) for (const [lk, lv] of Object.entries(E.get(o, "metadata." + k) || {})) if (typeof lv !== "string") return V(`metadata.${k}.${lk}`, `invalid type for io.k8s.apimachinery.pkg.apis.meta.v1.ObjectMeta.${k}: got "${typ(lv)}", expected "string"`);
    return null;
  }
  // YAML errors the way sigs.k8s.io/yaml reports them
  function yamlProblem(text) {
    const ls = text.split("\n");
    for (let i = 0; i < ls.length; i++) {
      const l = ls[i].replace(/\s+#.*$/, ""), m = l.match(/^\s*(?:-\s+)?[^\s"'#\-][^:]*?:\s+(.+)$/);
      if (m && !/^["'\[{|>&*!]/.test(m[1]) && (/:\s/.test(m[1]) || /:$/.test(m[1]))) return `yaml: line ${i + 1}: mapping values are not allowed in this context`;
      if (/\t/.test(ls[i].match(/^\s*/)[0])) return `yaml: line ${i + 1}: found character that cannot start any token`;
    }
    try { E.yaml.parseAll(text); } catch (e) { const n = (String(e.message).match(/line (\d+)/) || [])[1] || 1; return `yaml: line ${n}: did not find expected key`; }
    return null;
  }
  // render a chart: {docs: [{src, text, obj}], hooks: [...same], manifest, notes, computed} or {err, stage, debug}
  // subcharts get their own .Values (their values.yaml + the parent's values under the subchart's name), share the defines
  function renderChart(W, ch, o) {
    const computed = coalesce(ch.values, o.config || {});
    const cm = ch.meta, cname = cm.name;
    const rel = { Name: o.name, Namespace: o.ns, Revision: o.revision || 1, IsInstall: !!o.isInstall, IsUpgrade: !o.isInstall, Service: "Helm" };
    const caps = { KubeVersion: { Version: "v1.33.4", Major: "1", Minor: "33", GitVersion: "v1.33.4" } };
    const mkData = (vals, meta, base) => ({ Values: vals, Release: rel, Chart: { Name: meta.name, Version: meta.version, AppVersion: meta.appVersion, Description: meta.description, Type: meta.type || "application", APIVersion: meta.apiVersion }, Capabilities: caps, Template: { Name: "", BasePath: base }, Files: {} });
    const units = [{ prefix: "", tpls: ch.templates, data: mkData(computed, cm, cname + "/templates") }];
    (ch.subcharts || []).forEach(sc => {
      const dep = (ch.deps || []).find(d => d.name === sc.meta.name) || {}, key = dep.alias || sc.meta.name;
      if (dep.condition) { const v = String(dep.condition).split(",").map(p => E.get(computed, p.trim())).find(x => x !== undefined); if (v === false) return; }
      const sv = coalesce(sc.values, Object.assign({}, computed[key] || {}, computed.global ? { global: computed.global } : {}));
      computed[key] = sv;
      units.push({ prefix: `charts/${key}/`, tpls: sc.templates, data: mkData(sv, Object.assign({}, sc.meta, { name: key }), `${cname}/charts/${key}/templates`) });
    });
    const defines = {}, parsed = [];
    try { units.forEach(u => Object.entries(u.tpls).forEach(([k, src]) => { parsed.push({ key: u.prefix + k, nodes: tplParse(src, `${cname}/${u.prefix}${k}`, defines), u }); })); }
    catch (e) { if (e instanceof TplError) return { err: e.msg.replace(/^template: (\S+?):(\d+): /, "parse error at ($1:$2): "), stage: "parse" }; throw e; }
    const docs = [], hooks = [], debug = [];
    for (const p of parsed) {
      const k = p.key, base = k.split("/").pop(); if (base.startsWith("_") || base === "NOTES.txt" || !/\.(ya?ml|tpl|json)$/.test(base)) continue;
      if (o.showOnly && o.showOnly !== k) continue;
      let txt;
      try { p.u.data.Template.Name = `${cname}/${k}`; txt = renderNodes(p.nodes, p.u.data, { vars: { $: p.u.data }, parent: null }, { name: `${cname}/${k}`, defines }); }
      catch (e) { if (e instanceof TplError) return { err: e.msg, stage: "exec" }; throw e; }
      txt.split(/^---\s*$/m).forEach(part => {
        if (!part.split("\n").some(l => l.trim() && !/^\s*#/.test(l))) return;
        const text = part.replace(/^\n+/, "").replace(/\s+$/, "") + "\n";
        debug.push(`---\n# Source: ${cname}/${k}\n${text}`);
        const pb = yamlProblem(text); if (pb) throw { yamlErr: `YAML parse error on ${cname}/${k}: error converting YAML to JSON: ${pb}`, debug };
        const obj = E.yaml.parse(text); if (obj) (helmHook(obj) ? hooks : docs).push({ src: `${cname}/${k}`, text, obj });
      });
    }
    docs.sort((a, b) => ordIdx(a.obj.kind) - ordIdx(b.obj.kind));
    const hw = (d) => +((d.obj.metadata.annotations || {})["helm.sh/hook-weight"] || 0);
    hooks.sort((a, b) => hw(a) - hw(b));
    let notes = "";
    const np = parsed.find(p => p.key === "templates/NOTES.txt");
    if (np) { try { notes = renderNodes(np.nodes, units[0].data, { vars: { $: units[0].data }, parent: null }, { name: `${cname}/templates/NOTES.txt`, defines }); } catch (e) { notes = ""; } }
    const asText = (l) => l.map(d => `---\n# Source: ${d.src}\n${d.text}`).join("");
    return { docs, hooks, manifest: asText(docs), hookManifest: asText(hooks), notes, computed };
  }
  function safeRender(W, ch, o) { const de = depErr(ch); if (de) return { err: de, stage: "deps" }; try { return renderChart(W, ch, o); } catch (e) { if (e && e.yamlErr) return { err: e.yamlErr, stage: "yaml", debug: e.debug }; throw e; } }
  // for Argo CD: hooks included (Argo CD maps Helm hooks to its own)
  E.helmRender = function (W, files, o) { const ch = chartFromFiles(files); if (ch.err) return { err: ch.err }; const r = safeRender(W, ch, o); if (r.err) return r; r.docs = r.docs.concat(r.hooks); const bad = r.docs.map(d => schemaCheck(d.obj)).find(Boolean); return bad ? { err: bad } : r; };

  // =====================================================================
  // HELM, part 3: releases (stored as Secrets, like Helm 3) and the helm command
  // =====================================================================
  const RNAME = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;
  const relsOf = (W, name, ns) => W.helm.releases.filter(r => r.name === name && r.ns === ns).sort((a, b) => a.revision - b.revision);
  const lastRel = (W, name, ns) => { const l = relsOf(W, name, ns); return l[l.length - 1] || null; };
  function mergeKeep(a, b) { // merge user values and keep explicit nulls (they delete chart defaults later)
    if (b == null || typeof b !== "object" || Array.isArray(b)) return E.clone(b);
    const out = a && typeof a === "object" && !Array.isArray(a) ? E.clone(a) : {};
    Object.keys(b).forEach(k => { out[k] = b[k] !== null && typeof b[k] === "object" && !Array.isArray(b[k]) ? mergeKeep(out[k], b[k]) : E.clone(b[k]); });
    return out;
  }
  function storeSecrets(W, c, name, ns) {
    const want = relsOf(W, name, ns).filter(r => r.status !== "gone");
    E.list(c, "Secret", ns).filter(s => (s.metadata.labels || {}).owner === "helm" && s.metadata.labels.name === name).forEach(s => { if (!want.some(r => s.metadata.name === `sh.helm.release.v1.${name}.v${r.revision}`)) E.del(c, s); });
    if (!E.find(c, "Namespace", ns)) return;
    want.forEach(r => {
      const nm = `sh.helm.release.v1.${name}.v${r.revision}`, ex = E.find(c, "Secret", nm, ns), labels = { name, owner: "helm", status: r.status, version: String(r.revision) };
      if (ex) { ex.metadata.labels = labels; return; }
      E.put(W, c, { apiVersion: "v1", kind: "Secret", type: "helm.sh/release.v1", metadata: { name: nm, namespace: ns, labels }, data: { release: b64("H4sIAAAAAAAC/" + hex((r.manifest || "") + nm, 60)) } });
    });
  }
  // defaults the API server fills in (the core applyObj only fills them on create)
  function serverDefaults(o) { if (o.kind === "Service" && o.spec) { o.spec.type = o.spec.type || "ClusterIP"; (o.spec.ports || []).forEach(p => { p.protocol = p.protocol || "TCP"; if (p.targetPort == null) p.targetPort = p.port; }); } return o; }
  const sameRes = (a, b, ns) => a.kind === b.kind && (a.metadata || {}).name === (b.metadata || {}).name && ((a.metadata || {}).namespace || ns) === ((b.metadata || {}).namespace || ns);
  const liveOf = (c, o, ns) => { const d = E.kindOf(o.kind); return d ? E.find(c, o.kind, (o.metadata || {}).name, d.nsd ? (o.metadata || {}).namespace || ns : undefined) : null; };
  function ownership(W, c, name, ns, objs, install) {
    for (const o of objs) {
      const d = E.kindOf(o.kind);
      if (!d) return `unable to build kubernetes objects from release manifest: resource mapping not found for name: "${(o.metadata || {}).name}" namespace: "" from "": no matches for kind "${o.kind}" in version "${o.apiVersion}"\nensure CRDs are installed first`;
      const ex = liveOf(c, o, ns); if (!ex) continue;
      const an = ex.metadata.annotations || {}, lb = ex.metadata.labels || {};
      if (an["meta.helm.sh/release-name"] === name && an["meta.helm.sh/release-namespace"] === ns) continue;
      const is = [];
      if (lb["app.kubernetes.io/managed-by"] !== "Helm") is.push(`label validation error: missing key "app.kubernetes.io/managed-by": must be set to "Helm"`);
      is.push(an["meta.helm.sh/release-name"] ? `annotation validation error: key "meta.helm.sh/release-name" must equal "${name}": current value is "${an["meta.helm.sh/release-name"]}"` : `annotation validation error: missing key "meta.helm.sh/release-name": must be set to "${name}"`);
      if (!an["meta.helm.sh/release-namespace"]) is.push(`annotation validation error: missing key "meta.helm.sh/release-namespace": must be set to "${ns}"`);
      return `${install ? "rendered manifests contain a resource that already exists. Unable to continue with install" : "Unable to continue with update"}: ${o.kind} "${o.metadata.name}" in namespace "${ex.metadata.namespace || ""}" exists and cannot be imported into the current release: invalid ownership metadata; ${is.join("; ")}`;
    }
    return null;
  }
  function applyObjs(W, c, name, ns, objs, prev) {
    W._helmApplying = true;
    try {
      for (const src of objs) {
        const o = E.clone(src); o.metadata = o.metadata || {};
        o.metadata.labels = Object.assign({}, o.metadata.labels || {}, { "app.kubernetes.io/managed-by": "Helm" });
        o.metadata.annotations = Object.assign({}, o.metadata.annotations || {}, { "meta.helm.sh/release-name": name, "meta.helm.sh/release-namespace": ns });
        serverDefaults(o); const existed = !!liveOf(c, o, ns);
        const r = E.applyObj(W, c, o, ns, "", "apply");
        if (r.err) { const m = r.err.replace(/^error: /, "").replace(/^The (\w+) "([^"]+)" is invalid/, (x, k, n) => `${k}${(E.kindOf(k) || { api: "" }).api.startsWith("apps") ? ".apps" : ""} "${n}" is invalid`); return existed ? `cannot patch "${o.metadata.name}" with kind ${o.kind}: ${m}` : m; }
      }
      (prev || []).forEach(p => { if (!objs.some(o => sameRes(o, p, ns))) { const ex = liveOf(c, p, ns); if (ex) E.delObj(W, c, ex); } });
      return null;
    } finally { W._helmApplying = false; }
  }
  function waitFor(ctx, c, ns, objs, timeout) {
    const ready = () => objs.every(o => {
      if (o.kind !== "Deployment") return true;
      const l = liveOf(c, o, ns); if (!l || !l.status) return false; const s = l.status, w = l.spec.replicas;
      return (s.observedGeneration || 0) >= l.metadata.generation && s.updatedReplicas === w && (s.availableReplicas || 0) >= w && s.replicas === w;
    });
    for (let t = 0; t < timeout; t += 5) { if (ready()) return true; ctx.session.tick(5); }
    return ready();
  }
  const durSec = (s) => { if (s == null || s === true) return 300; let t = 0; String(s).replace(/(\d+)(h|m|s)/g, (m, n, u) => { t += +n * { h: 3600, m: 60, s: 1 }[u]; }); return t || +s || 300; };
  function userValues(W, f) {
    let v = {};
    for (const p of f.$all("f").concat(f.$all("values"))) {
      const t = E.read(W, p); if (t == null) throw err(`Error: open ${p}: no such file or directory`);
      let y; try { y = E.yaml.parse(t) || {}; } catch (e) { throw err(`Error: failed to parse ${p}: error converting YAML to JSON: yaml: ${e.message}`); }
      v = mergeKeep(v, y);
    }
    try { f.$all("set").forEach(s => { v = mergeKeep(v, parseSet(s)); }); f.$all("set-string").forEach(s => { v = mergeKeep(v, parseSet(s, true)); }); }
    catch (e) { throw err(`Error: ${e.message}`); }
    return v;
  }
  function statusBlock(W, r, o) {
    o = o || {};
    const L = [`NAME: ${r.name}`, `LAST DEPLOYED: ${ansic(W, r.updated)}`, `NAMESPACE: ${r.ns}`, `STATUS: ${r.status}`, `REVISION: ${r.revision}`];
    if (o.desc) L.push(`DESCRIPTION: ${r.description}`);
    L.push("TEST SUITE: None");
    if (o.manifest) L.push("HOOKS:", "MANIFEST:", r.manifest.replace(/\n$/, ""));
    if (r.notes) L.push("NOTES:", r.notes.replace(/\n$/, ""));
    return L.join("\n");
  }
  const chartCol = (r) => `${r.chart}-${r.version}`;
  function trimHistory(W, name, ns, max) { const l = relsOf(W, name, ns); if (l.length > max) { const drop = l.slice(0, l.length - max); W.helm.releases = W.helm.releases.filter(r => !drop.includes(r)); } }
  // run the release's hooks for one event (pre-install, pre-upgrade, post-...): create each one, wait for Jobs to finish
  // returns null, or the error text Helm prints ("pre-upgrade hooks failed: ...")
  function runHooks(ctx, c, ns, rel, event, f) {
    const W = ctx.W, list = (rel.hooks || []).filter(h => String(helmHook(h)).split(",").map(x => x.trim()).includes(event));
    if (!list.length) return null;
    const tmo = durSec(f && f.timeout), fails = (msg) => `${event} hooks failed: 1 error occurred:\n\t* ${msg}`;
    rel.hookRuns = rel.hookRuns || [];
    for (const h of list) {
      const pol = String((h.metadata.annotations || {})["helm.sh/hook-delete-policy"] || "before-hook-creation").split(",").map(x => x.trim());
      const ex = liveOf(c, h, ns), d = E.kindOf(h.kind) || { plural: h.kind, api: "" };
      W._helmApplying = true;
      try {
        if (ex && pol.includes("before-hook-creation")) E.delObj(W, c, ex);
        else if (ex) return fails(`${d.plural}${d.api.includes("/") ? "." + d.api.split("/")[0] : ""} "${h.metadata.name}" already exists`);
        const o = E.clone(h); o.metadata.namespace = o.metadata.namespace || ns;
        const r = E.applyObj(W, c, o, ns, "", "create"); if (r.err) return fails(r.err.replace(/^error: /, ""));
      } finally { W._helmApplying = false; }
      const run = { name: h.metadata.name, kind: h.kind, event, phase: "Running", at: W.now }; rel.hookRuns.push(run);
      if (h.kind !== "Job") { run.phase = "Succeeded"; continue; }
      let st = null;
      for (let t = 0; t <= tmo; t += 2) { st = jobState(E.find(c, "Job", h.metadata.name, ns)); if (st !== "Running") break; ctx.session.tick(2); }
      run.phase = st === "Complete" ? "Succeeded" : "Failed"; run.end = W.now;
      const job = E.find(c, "Job", h.metadata.name, ns);
      if (st === "Complete") { if (pol.includes("hook-succeeded") && job) E.delObj(W, c, job); continue; }
      if (pol.includes("hook-failed") && job) E.delObj(W, c, job);
      if (st === "Running") return fails("timed out waiting for the condition");
      return fails(`job ${h.metadata.name} failed: ${(((job || {}).status || {}).conditions || []).filter(x => x.type === "Failed").map(x => x.reason).find(Boolean) || "BackoffLimitExceeded"}`);
    }
    return null;
  }
  // a Job's state as Helm and Argo CD read it: Complete | Failed | Running | Missing
  function jobState(j) { if (!j) return "Missing"; const cs = (j.status || {}).conditions || []; if (cs.some(x => x.type === "Complete" && x.status === "True")) return "Complete"; if (cs.some(x => x.type === "Failed" && x.status === "True")) return "Failed"; return "Running"; }
  E.jobState = jobState;
  function release(W, o) { if (o.updated == null) o.updated = W.now; W.helm.releases.push(o); return o; }

  function install(ctx, f, name, ref) {
    const W = ctx.W, c = E.cluster(W), ns = f.$one("n", "namespace") || E.nsOf(W), F = "INSTALLATION FAILED";
    if (f["generate-name"] || f.g) name = (ref.split("/").pop().replace(/[^a-z0-9-]/g, "") || "chart") + "-" + (1734512400 + W.now);
    if (!name) return err("Error: INSTALLATION FAILED: must either provide a name or specify --generate-name");
    if (!RNAME.test(name) || name.length > 53) return err(`Error: ${F}: release name "${name}": invalid release name, must match regex ^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$ and the length must not be longer than 53`);
    const prev = lastRel(W, name, ns);
    if (prev && prev.status !== "uninstalled") return err(`Error: ${F}: cannot re-use a name that is still in use`);
    const ch = resolveChart(W, ref, f.version); if (ch.err) return err(`Error: ${F}: ${ch.err}`);
    let config; try { config = userValues(W, f); } catch (e) { return e; }
    const r = safeRender(W, ch, { name, ns, config, revision: 1, isInstall: true });
    if (r.err) return err(`Error: ${F}: ${r.err}`);
    const objs = r.docs.map(d => d.obj);
    const bad = objs.map(schemaCheck).find(Boolean); if (bad) return err(`Error: ${F}: unable to build kubernetes objects from release manifest: ${bad}`);
    const rel = { name, ns, chart: ch.meta.name, version: String(ch.meta.version), appVersion: String(ch.meta.appVersion == null ? "" : ch.meta.appVersion), revision: 1, status: "pending-install", values: config, computed: r.computed, chartValues: ch.values, manifest: r.manifest, objs, hooks: r.hooks.map(d => d.obj), hookManifest: r.hookManifest, notes: r.notes, description: "Dry run complete", updated: W.now };
    if (f["dry-run"]) return statusBlock(W, rel, { manifest: true });
    if (!E.find(c, "Namespace", ns)) { if (f["create-namespace"]) E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name: ns } }); else return err(`Error: ${F}: create: failed to create: namespaces "${ns}" not found`); }
    const own = ownership(W, c, name, ns, objs, true); if (own) return err(`Error: ${F}: ${own}`);
    W.helm.releases = W.helm.releases.filter(x => !(x.name === name && x.ns === ns));
    release(W, rel);
    const atomic0 = f.atomic || f["rollback-on-failure"];
    const ph = f["no-hooks"] ? null : runHooks(ctx, c, ns, rel, "pre-install", f);
    if (ph) { rel.status = "failed"; rel.description = `Release "${name}" failed: ${ph}`; if (atomic0) { uninstallRel(W, c, name, ns, false); return err(`Error: ${F}: release ${name} failed, and has been uninstalled due to atomic being set: ${ph}`); } storeSecrets(W, c, name, ns); return err(`Error: ${F}: ${ph}`); }
    const ae = applyObjs(W, c, name, ns, objs, []);
    if (ae) { rel.status = "failed"; rel.description = `Release "${name}" failed: ${ae}`; storeSecrets(W, c, name, ns); return err(`Error: ${F}: ${ae}`); }
    rel.status = "deployed"; rel.description = "Install complete"; storeSecrets(W, c, name, ns);
    const atomic = f.atomic || f["rollback-on-failure"];
    if (f.wait || atomic) {
      if (!waitFor(ctx, c, ns, objs, durSec(f.timeout))) {
        rel.status = "failed"; rel.description = `Release "${name}" failed: context deadline exceeded`;
        if (atomic) { uninstallRel(W, c, name, ns, false); return err(`Error: ${F}: release ${name} failed, and has been uninstalled due to atomic being set: context deadline exceeded`); }
        storeSecrets(W, c, name, ns); return err(`Error: ${F}: context deadline exceeded`);
      }
    }
    const pp = f["no-hooks"] ? null : runHooks(ctx, c, ns, rel, "post-install", f);
    if (pp) { rel.status = "failed"; rel.description = `Release "${name}" failed: ${pp}`; storeSecrets(W, c, name, ns); return err(`Error: ${F}: ${pp}`); }
    return statusBlock(W, rel);
  }
  function upgrade(ctx, f, name, ref) {
    const W = ctx.W, c = E.cluster(W), ns = f.$one("n", "namespace") || E.nsOf(W), F = "UPGRADE FAILED";
    const all = relsOf(W, name, ns), last = all[all.length - 1];
    if (!last || last.status === "uninstalled") { if (f.install || f.i) { const out = install(ctx, f, name, ref); return out.err ? out : `Release "${name}" does not exist. Installing it now.\n` + out; } return err(`Error: ${F}: "${name}" has no deployed releases`); }
    if (/^pending/.test(last.status)) return err(`Error: ${F}: another operation (install/upgrade/rollback) is in progress`);
    const cur = [...all].reverse().find(x => x.status === "deployed") || last;
    const ch0 = resolveChart(W, ref, f.version); if (ch0.err) return err(`Error: ${F}: ${ch0.err}`);
    let over; try { over = userValues(W, f); } catch (e) { return e; }
    const given = f.$all("f").length + f.$all("values").length + f.$all("set").length + f.$all("set-string").length > 0;
    let ch = ch0, config;
    if (f["reset-values"]) config = over;
    else if (f["reuse-values"]) { config = mergeKeep(cur.values, over); ch = Object.assign({}, ch0, { values: cur.chartValues }); } // Helm 3: the OLD chart's defaults, plus the old user values
    else if (f["reset-then-reuse-values"]) config = mergeKeep(cur.values, over);
    else if (!given && Object.keys(cur.values || {}).length) config = E.clone(cur.values); // no values flags at all: Helm reuses the last values
    else config = over;
    const rev = last.revision + 1;
    const r = safeRender(W, ch, { name, ns, config, revision: rev, isInstall: false });
    if (r.err) return err(`Error: ${F}: ${r.err}`);
    const objs = r.docs.map(d => d.obj);
    const bad = objs.map(schemaCheck).find(Boolean); if (bad) return err(`Error: ${F}: unable to build kubernetes objects from new release manifest: ${bad}`);
    const rel = { name, ns, chart: ch0.meta.name, version: String(ch0.meta.version), appVersion: String(ch0.meta.appVersion == null ? "" : ch0.meta.appVersion), revision: rev, status: "pending-upgrade", values: config, computed: r.computed, chartValues: ch.values, manifest: r.manifest, objs, hooks: r.hooks.map(d => d.obj), hookManifest: r.hookManifest, notes: r.notes, description: "Dry run complete", updated: W.now };
    if (f["dry-run"]) return `Release "${name}" has been upgraded. Happy Helming!\n` + statusBlock(W, rel, { manifest: true });
    const own = ownership(W, c, name, ns, objs.filter(o => !cur.objs.some(p => sameRes(o, p, ns))), false); if (own) return err(`Error: ${F}: ${own}`);
    release(W, rel);
    const atomic = f.atomic || f["rollback-on-failure"];
    const fail = (why) => {
      rel.status = "failed"; rel.description = `Upgrade "${name}" failed: ${why}`;
      if (atomic) { const rb = rollbackRel(ctx, c, name, ns, cur.revision, f, true); storeSecrets(W, c, name, ns); return err(`Error: ${F}: release ${name} failed, and has been rolled back due to atomic being set: ${why}` + (rb && rb.err ? `\n${rb.out}` : "")); }
      storeSecrets(W, c, name, ns); return err(`Error: ${F}: ${why}`);
    };
    const ph = f["no-hooks"] ? null : runHooks(ctx, c, ns, rel, "pre-upgrade", f);
    if (ph) return fail(ph);
    const ae = applyObjs(W, c, name, ns, objs, cur.objs);
    if (ae) return fail(ae);
    if ((f.wait || atomic) && !waitFor(ctx, c, ns, objs, durSec(f.timeout))) return fail("context deadline exceeded");
    const pp = f["no-hooks"] ? null : runHooks(ctx, c, ns, rel, "post-upgrade", f);
    if (pp) return fail(pp);
    all.forEach(x => { if (x.status === "deployed") x.status = "superseded"; });
    rel.status = "deployed"; rel.description = "Upgrade complete"; rel.updated = W.now;
    trimHistory(W, name, ns, +(f["history-max"] || 10)); storeSecrets(W, c, name, ns);
    return `Release "${name}" has been upgraded. Happy Helming!\n` + statusBlock(W, rel);
  }
  function rollbackRel(ctx, c, name, ns, toRev, f, quiet) {
    const W = ctx.W, all = relsOf(W, name, ns); if (!all.length) return err("Error: release: not found");
    const last = all[all.length - 1], want = toRev ? +toRev : last.revision - 1;
    const target = all.find(r => r.revision === want); if (!target) return err(`Error: release has no ${want} version`);
    const cur = [...all].reverse().find(x => x.status === "deployed") || last;
    const rel = release(W, { name, ns, chart: target.chart, version: target.version, appVersion: target.appVersion, revision: last.revision + 1, status: "pending-rollback", values: E.clone(target.values), computed: target.computed, chartValues: target.chartValues, manifest: target.manifest, objs: E.clone(target.objs), notes: target.notes, description: `Rollback to ${want}`, updated: W.now });
    const ae = applyObjs(W, c, name, ns, rel.objs, cur.objs);
    if (ae) { rel.status = "failed"; storeSecrets(W, c, name, ns); return err(`Error: release ${name} failed: ${ae}`); }
    if (f && f.wait && !quiet && !waitFor(ctx, c, ns, rel.objs, durSec(f.timeout))) { rel.status = "failed"; storeSecrets(W, c, name, ns); return err("Error: context deadline exceeded"); }
    all.forEach(x => { if (x.status === "deployed" || /^pending/.test(x.status)) x.status = "superseded"; });
    rel.status = "deployed"; storeSecrets(W, c, name, ns);
    return "Rollback was a success! Happy Helming!";
  }
  function uninstallRel(W, c, name, ns, keep) {
    const all = relsOf(W, name, ns), last = all[all.length - 1];
    W._helmApplying = true;
    try { (last.objs || []).forEach(o => { const ex = liveOf(c, o, ns); if (ex) E.delObj(W, c, ex); }); } finally { W._helmApplying = false; }
    if (keep) { last.status = "uninstalled"; last.description = "Deletion complete"; storeSecrets(W, c, name, ns); }
    else { W.helm.releases = W.helm.releases.filter(r => !(r.name === name && r.ns === ns)); storeSecrets(W, c, name, ns); }
  }
  // lab builders
  E.helmRun = function (W, line, at) { const save = W.now; if (at != null) W.now = at; try { return C.helm(E.tokenize("helm " + line).filter(x => typeof x === "string"), { W, session: { tick() {} } }); } finally { W.now = save; } };
  E.helmLast = (W, name, ns) => lastRel(W, name, ns || "default");
  E.helmSetStatus = (W, name, ns, status, desc) => { const r = lastRel(W, name, ns || "default"); if (!r) return; r.status = status; if (desc) r.description = desc; const c = E.cluster(W); if (c) storeSecrets(W, c, name, ns || "default"); };

  // semver constraints the way Chart.yaml uses them: 1.4.2, 1.4.x, ~1.4.0, ^1.4.0, >=1.4.0 <2.0.0
  function satisfies(v, cons) {
    if (!v) return false; if (!cons || cons === "*" ) return true;
    const P = (s) => String(s).replace(/^v/, "").split(/[.-]/).slice(0, 3).map(x => /^[x*]$/i.test(x) ? null : +x);
    const cmp = (a, b) => { for (let i = 0; i < 3; i++) { if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) - (b[i] || 0); } return 0; };
    const ver = P(v);
    return String(cons).split(/\s*,\s*|\s+/).filter(Boolean).every(c => {
      const m = c.match(/^(>=|<=|>|<|=|~|\^)?(.+)$/), op = m[1] || "", t = P(m[2]);
      if (!op && t.some(x => x == null)) return t.every((x, i) => x == null || x === ver[i]);
      const tt = t.map(x => x || 0);
      if (op === "~") return cmp(ver, tt) >= 0 && ver[0] === tt[0] && ver[1] === tt[1];
      if (op === "^") return cmp(ver, tt) >= 0 && ver[0] === tt[0];
      const d = cmp(ver, tt);
      return op === ">=" ? d >= 0 : op === "<=" ? d <= 0 : op === ">" ? d > 0 : op === "<" ? d < 0 : d === 0;
    });
  }
  E.helmSatisfies = satisfies;
  // helm dependency update / build: download each dependency into charts/ and write Chart.lock
  function depUpdate(W, ref, build) {
    const dir = E.norm(W, ref), cy = E.read(W, dir + "/Chart.yaml");
    if (cy == null) return err(`Error: could not find Chart.yaml in ${ref}`);
    let meta; try { meta = E.yaml.parse(cy) || {}; } catch (e) { return err(`Error: cannot load Chart.yaml: error converting YAML to JSON: yaml: ${e.message}`); }
    const deps = meta.dependencies || []; if (!deps.length) return "";
    let lock = null; if (build) { const lt = E.read(W, dir + "/Chart.lock"); if (lt) { try { lock = E.yaml.parse(lt); } catch (e) { lock = null; } } }
    const out = []; if (!lock) { if (build) out.push("Error: the lock file (Chart.lock) is out of sync with the dependencies file (Chart.yaml). Please update the dependencies"); if (build) return err(out.join("\n")); }
    const got = [];
    for (const d of deps) {
      const url = String(d.repository || "").replace(/\/$/, ""), alias = url.startsWith("@") ? url.slice(1) : null;
      const rp = alias ? W.helm.repos[alias] : Object.values(W.helm.repos).find(r => r.url === url);
      if (!rp) return err(`Error: no repository definition for ${d.repository}. Please add the missing repos via 'helm repo add'`);
      const vers = Object.keys(((E.helmCatalog[rp.url] || {}).charts || {})[d.name] || {}).sort(semverCmp).reverse();
      const pin = lock && (lock.dependencies || []).find(x => x.name === d.name);
      const v = pin ? pin.version : vers.find(x => satisfies(x, d.version));
      if (!v || !vers.includes(v)) return err(`Error: can't get a valid version for 1 subchart(s): "${d.name}" (repository "${d.repository}", version "${d.version}")`);
      got.push({ name: d.name, repository: d.repository, version: v, url: rp.url });
    }
    const names = Object.entries(W.helm.repos);
    if (!build) out.push("Hang tight while we grab the latest from your chart repositories...", ...names.map(([k]) => `...Successfully got an update from the "${k}" chart repository`), "Update Complete. ⎈Happy Helming!⎈");
    out.push(`Saving ${got.length} charts`);
    const h = E.host(W);
    got.forEach(g => {
      out.push(`Downloading ${g.name} from repo ${g.url}`);
      Object.keys(h.fs).filter(k => k.startsWith(dir + "/charts/" + g.name + "-") && k.endsWith(".tgz")).forEach(k => delete h.fs[k]);
      h.fs[`${dir}/charts/${g.name}-${g.version}.tgz`] = `SIMULATED CHART ARCHIVE: ${g.name}-${g.version} from ${g.url}\n(in real life this is a gzip file: helm pull ${g.name} --untar shows what is inside)\n`;
    });
    out.push("Deleting outdated charts");
    if (!build) h.fs[dir + "/Chart.lock"] = E.yaml.dump({ dependencies: got.map(g => ({ name: g.name, repository: g.repository, version: g.version })), digest: "sha256:" + hex(JSON.stringify(got), 64), generated: E.iso(W).replace("Z", ".000000000Z") });
    return out.join("\n");
  }
  // the helm-diff plugin: what helm upgrade would change, per object (- live release, + new render)
  function helmDiff(ctx, f, name, ref) {
    const W = ctx.W, ns = f.$one("n", "namespace") || E.nsOf(W);
    const all = relsOf(W, name, ns), cur = [...all].reverse().find(x => x.status === "deployed");
    const ch0 = resolveChart(W, ref, f.version); if (ch0.err) return err(`Error: ${ch0.err}`);
    let over; try { over = userValues(W, f); } catch (e) { return e; }
    const given = f.$all("f").length + f.$all("values").length + f.$all("set").length + f.$all("set-string").length > 0;
    let ch = ch0, config = over;
    if (cur && f["reuse-values"]) { config = mergeKeep(cur.values, over); ch = Object.assign({}, ch0, { values: cur.chartValues }); }
    else if (cur && !given && !f["reset-values"] && Object.keys(cur.values || {}).length) config = E.clone(cur.values);
    const r = safeRender(W, ch, { name, ns, config, revision: (cur ? cur.revision : 0) + 1, isInstall: !cur });
    if (r.err) return err(`Error: ${r.err}`);
    const key = (o) => `${o.kind}/${(o.metadata || {}).name}`, label = (o) => `${ns}, ${o.metadata.name}, ${o.kind} (${groupOf(o) || "v1"})`;
    const oldDocs = cur ? cur.objs : [], newDocs = r.docs.map(d => d.obj), out = [];
    const body = (o) => E.yaml.dump(o).replace(/\n$/, "").split("\n");
    newDocs.forEach(n => {
      const o = oldDocs.find(x => key(x) === key(n)), src = (r.docs.find(d => d.obj === n) || {}).src;
      if (!o) { out.push(`${label(n)} has been added:`, `+ # Source: ${src}`, ...body(n).map(l => "+ " + l), ""); return; }
      const a = body(o), b = body(n); if (a.join("\n") === b.join("\n")) return;
      out.push(`${label(n)} has changed:`, `  # Source: ${src}`, ...diffOps(a, b).map(x => (x.t === " " ? "  " : x.t + " ") + x.l), "");
    });
    oldDocs.filter(o => !newDocs.some(n => key(n) === key(o))).forEach(o => out.push(`${label(o)} has been removed:`, ...body(o).map(l => "- " + l), ""));
    const txt = out.join("\n").replace(/\n+$/, "");
    return f["detailed-exitcode"] && txt ? { code: 2, out: txt } : txt;
  }
  C.helm = function (argv, ctx) {
    const W = ctx.W, a = argv.slice(1);
    let sub = a[0], rest = a.slice(1);
    if (["repo", "get", "show", "inspect", "search", "dependency", "dep", "dependencies", "plugin", "diff"].includes(sub) && a[1] && !a[1].startsWith("-")) { sub = sub.replace(/^(dep|dependencies)$/, "dependency") + " " + a[1]; rest = a.slice(2); }
    const { _, f } = E.flags(rest, ["n", "namespace", "f", "values", "set", "set-string", "version", "timeout", "revision", "o", "output", "max", "kube-context", "description", "show-only", "s", "history-max"]);
    if (!sub || sub === "help" || sub === "--help" || sub === "-h") return "The Kubernetes package manager\n\nUsage:\n  helm [command]\n\nAvailable Commands:\n  get         download extended information of a named release\n  history     fetch release history\n  install     install a chart\n  lint        examine a chart for possible issues\n  list        list releases\n  repo        add, list, remove, update, and index chart repositories\n  rollback    roll back a release to a previous revision\n  search      search for a keyword in charts\n  show        show information of a chart\n  status      display the status of the named release\n  template    locally render templates\n  uninstall   uninstall a release\n  upgrade     upgrade a release\n  version     print the client version information";
    if (sub === "version") return 'version.BuildInfo{Version:"v3.19.0", GitCommit:"3d8990f0836691f0229297773f3524598f46bda6", GitTreeState:"clean", GoVersion:"go1.24.7"}';
    const ns = f.$one("n", "namespace") || E.nsOf(W);
    const needCluster = () => { const c = E.cluster(W); if (!c || c.reachable === false) throw err(`Error: Kubernetes cluster unreachable: Get "${c ? c.server : "http://localhost:8080"}/version": dial tcp: i/o timeout`); return c; };
    try {
      switch (sub) {
        case "repo add": {
          const [name, url] = _; if (!name || !url) return err('Error: "helm repo add" requires 2 arguments\n\nUsage:  helm repo add [NAME] [URL] [flags]');
          if (W.helm.repos[name]) return W.helm.repos[name].url === url ? `"${name}" already exists with the same configuration, skipping` : err(`Error: repository name (${name}) already exists, please specify a different name`);
          if (!E.helmCatalog[url.replace(/\/$/, "")]) return err(`Error: looks like "${url}" is not a valid chart repository or cannot be reached: failed to fetch ${url.replace(/\/$/, "")}/index.yaml : 404 Not Found`);
          W.helm.repos[name] = { url: url.replace(/\/$/, ""), at: W.now }; return `"${name}" has been added to your repositories`;
        }
        case "repo list": case "repo ls": { const ks = Object.keys(W.helm.repos); if (!ks.length) return err("Error: no repositories to show"); return tabTable(["NAME", "URL"], ks.map(k => [k, W.helm.repos[k].url])); }
        case "repo update": case "repo up": { const ks = Object.keys(W.helm.repos); if (!ks.length) return err("Error: no repositories found. You must add one before updating"); return "Hang tight while we grab the latest from your chart repositories...\n" + ks.map(k => `...Successfully got an update from the "${k}" chart repository`).join("\n") + "\nUpdate Complete. ⎈Happy Helming!⎈"; }
        case "repo remove": case "repo rm": { const k = _[0]; if (!W.helm.repos[k]) return err(`Error: no repo named "${k}" found`); delete W.helm.repos[k]; return `"${k}" has been removed from your repositories`; }
        case "search repo": {
          const kw = (_[0] || "").toLowerCase(), rows = [];
          Object.entries(W.helm.repos).forEach(([rn, r]) => Object.entries((E.helmCatalog[r.url] || {}).charts || {}).forEach(([cn, vers]) => {
            const full = `${rn}/${cn}`; if (kw && !full.toLowerCase().includes(kw)) return;
            let vs = Object.keys(vers).sort(semverCmp).reverse(); if (!f.versions) vs = vs.slice(0, 1);
            vs.forEach(v => { const m = E.yaml.parse(vers[v]["Chart.yaml"]); rows.push([full, v, m.appVersion, m.description]); });
          }));
          return rows.length ? tabTable(["NAME", "CHART VERSION", "APP VERSION", "DESCRIPTION"], rows) : "No results found";
        }
        case "show values": case "show chart": case "show readme": case "show all": case "inspect values": {
          const ch = resolveChart(W, _[0], f.version); if (ch.err) return err(`Error: ${ch.err}`);
          if (/chart$/.test(sub)) return ch.files["Chart.yaml"].replace(/\n$/, "");
          if (/readme$/.test(sub)) return ch.files["README.md"] || "";
          return (ch.files["values.yaml"] || "").replace(/\n$/, "");
        }
        case "template": {
          const name = _.length > 1 ? _[0] : "release-name", ref = _.length > 1 ? _[1] : _[0];
          const ch = resolveChart(W, ref, f.version); if (ch.err) return err(`Error: ${ch.err}`);
          const config = userValues(W, f), so = f.$one("show-only", "s");
          const r = safeRender(W, ch, { name, ns, config, revision: 1, isInstall: true, showOnly: so ? String(so).replace(/^[^/]+\/(?=templates\/)/, "") : null });
          if (r.err) { if (r.stage === "yaml" && f.debug) return { code: 1, out: r.debug.join("") + "\n" + `Error: ${r.err}` }; if (r.stage === "yaml") return err(`Error: ${r.err}` + (f.debug ? "" : "\n\nUse --debug flag to render out invalid YAML")); return err(`Error: ${r.err}`); }
          if (so && !r.docs.length && !(r.hooks || []).length) return err(`Error: could not find template ${so} in chart`);
          if (f.validate) { const bad = r.docs.map(d => schemaCheck(d.obj)).find(Boolean); if (bad) return err(`Error: unable to build kubernetes objects from release manifest: ${bad}`); }
          return (r.manifest + (f["no-hooks"] ? "" : r.hookManifest || "")).replace(/\n$/, "");
        }
        case "dependency update": case "dependency up": case "dependency build": return depUpdate(W, _[0] || ".", /build$/.test(sub));
        case "dependency list": case "dependency ls": {
          const dir = E.norm(W, _[0] || "."), cy = E.read(W, dir + "/Chart.yaml"); if (cy == null) return err(`Error: open ${dir}/Chart.yaml: no such file or directory`);
          const deps = (E.yaml.parse(cy) || {}).dependencies || []; if (!deps.length) return `WARNING: no dependencies at ${_[0] || "."}/charts`;
          return tabTable(["NAME", "VERSION", "REPOSITORY", "STATUS"], deps.map(d => { const got = E.walk(W, dir + "/charts").map(p => p.split("/").pop()).find(n => n.startsWith(d.name + "-") && n.endsWith(".tgz")); const v = got ? got.slice(d.name.length + 1, -4) : null; return [d.name, d.version, d.repository, !got ? "missing" : satisfies(v, d.version) ? "ok" : "wrong version"]; }));
        }
        case "plugin list": case "plugin ls": return tabTable(["NAME", "VERSION", "DESCRIPTION"], [["diff", "3.11.0", "Preview helm upgrade changes as a diff"]]);
        case "diff upgrade": { needCluster(); if (_.length < 2) return err('Error: "helm diff upgrade" requires 2 arguments\n\nUsage:  helm diff upgrade [flags] [RELEASE] [CHART]'); return helmDiff(ctx, f, _[0], _[1]); }
        case "lint": {
          const ref = _[0] || ".", ch = resolveChart(W, ref); const L = [`==> Linting ${ref}`];
          if (ch.err) { L.push(`[ERROR] Chart.yaml: ${ch.err}`, "", "Error: 1 chart(s) linted, 1 chart(s) failed"); return err(L.join("\n")); }
          if (ch.missing && ch.missing.length) { L.push(`[WARNING] ${ref}: chart directory is missing these dependencies: ${ch.missing.join(",")}`, "", "1 chart(s) linted, 0 chart(s) failed"); return L.join("\n"); }
          if (!ch.meta.icon) L.push("[INFO] Chart.yaml: icon is recommended");
          let problem = null;
          const r = safeRender(W, ch, { name: "release-name", ns, config: userValues(W, f), revision: 1, isInstall: true });
          if (r.err) problem = r.stage === "yaml" ? (() => { const m = r.err.match(/^YAML parse error on [^/]+\/(\S+): (.*)$/s); return `[ERROR] ${m ? m[1] : "templates/"}: unable to parse YAML: ${m ? m[2] : r.err}`; })() : `[ERROR] templates/: ${r.err}`;
          if (problem) { L.push(problem, "", "Error: 1 chart(s) linted, 1 chart(s) failed"); return { code: 1, out: L.join("\n") }; }
          L.push("", "1 chart(s) linted, 0 chart(s) failed"); return L.join("\n");
        }
        case "install": { needCluster(); const name = _.length > 1 ? _[0] : (f["generate-name"] || f.g ? "" : _[0]), ref = _.length > 1 ? _[1] : _[0]; if (_.length < 2 && !(f["generate-name"] || f.g)) return err('Error: INSTALLATION FAILED: must either provide a name or specify --generate-name'); return install(ctx, f, name, ref); }
        case "upgrade": { needCluster(); if (_.length < 2) return err('Error: "helm upgrade" requires 2 arguments\n\nUsage:  helm upgrade [RELEASE] [CHART] [flags]'); return upgrade(ctx, f, _[0], _[1]); }
        case "rollback": { const c = needCluster(); if (!_[0]) return err('Error: "helm rollback" requires at least 1 argument'); return rollbackRel(ctx, c, _[0], ns, _[1] && +_[1] ? +_[1] : null, f); }
        case "uninstall": case "delete": case "del": case "un": {
          const c = needCluster(); if (!_.length) return err('Error: "helm uninstall" requires at least 1 argument');
          return _.map(n => { const l = lastRel(W, n, ns); if (!l || l.status === "uninstalled") throw err(`Error: uninstall: Release not loaded: ${n}: release: not found`); uninstallRel(W, c, n, ns, f["keep-history"]); return `release "${n}" uninstalled`; }).join("\n");
        }
        case "list": case "ls": {
          needCluster();
          const groups = {}; W.helm.releases.filter(r => f.A || f["all-namespaces"] || r.ns === ns).forEach(r => { const k = r.ns + "/" + r.name; if (!groups[k] || groups[k].revision < r.revision) groups[k] = r; });
          const show = (r) => f.a || f.all ? true : f.pending ? /^pending/.test(r.status) : f.failed ? r.status === "failed" : f.superseded ? r.status === "superseded" : f.uninstalled ? r.status === "uninstalled" : f.deployed ? r.status === "deployed" : ["deployed", "failed"].includes(r.status);
          const rows = Object.values(groups).filter(show).sort((x, y) => x.name < y.name ? -1 : 1);
          if (f.q || f.short) return rows.map(r => r.name).join("\n");
          const d = (r) => { const dt = E.wall(W, r.updated); return `${dt.getUTCFullYear()}-${p2(dt.getUTCMonth() + 1)}-${p2(dt.getUTCDate())} ${hms(dt)}.${String(100000 + (hex(r.name + r.revision, 5).split("").reduce((x, ch2) => x * 7 + ch2.charCodeAt(0), 3) % 899999)).padStart(6, "0")} +0000 UTC`; };
          return tabTable(["NAME", "NAMESPACE", "REVISION", "UPDATED", "STATUS", "CHART", "APP VERSION"], rows.map(r => [r.name, r.ns, r.revision, d(r), r.status, chartCol(r), r.appVersion]));
        }
        case "status": { needCluster(); const l = lastRel(W, _[0], ns); if (!l) return err("Error: release: not found"); return statusBlock(W, l, { desc: true }); }
        case "history": case "hist": {
          needCluster(); let l = relsOf(W, _[0], ns); if (!l.length) return err("Error: release: not found"); if (f.max) l = l.slice(-f.max);
          return tabTable(["REVISION", "UPDATED", "STATUS", "CHART", "APP VERSION", "DESCRIPTION"], l.map(r => [r.revision, ansic(W, r.updated), r.status, chartCol(r), r.appVersion, r.description]));
        }
        case "get values": case "get manifest": case "get notes": case "get all": case "get hooks": {
          needCluster(); const all = relsOf(W, _[0], ns); if (!all.length) return err("Error: release: not found");
          const r = f.revision ? all.find(x => x.revision === +f.revision) : all[all.length - 1]; if (!r) return err(`Error: release: not found`);
          if (sub === "get manifest") return r.manifest.replace(/\n$/, "");
          if (sub === "get hooks") return (r.hookManifest || "").replace(/\n$/, "");
          if (sub === "get notes") return "NOTES:\n" + (r.notes || "").replace(/\n$/, "");
          const v = f.all || f.a || sub === "get all" ? r.computed : r.values, o = f.$one("o", "output");
          if (o === "json") return JSON.stringify(v || null);
          const body = v && Object.keys(v).length ? E.yaml.dump(v).replace(/\n$/, "") : "null";
          return o === "yaml" ? body : `${f.all || f.a ? "COMPUTED" : "USER-SUPPLIED"} VALUES:\n${body}`;
        }
        default:
          return err(`Error: unknown command "${a[0]}" for "helm"\nRun 'helm --help' for usage.`);
      }
    } catch (e) { if (e && e.out != null) return e; throw e; }
  };

  // =====================================================================
  // ARGO CD: Applications are objects in the argocd namespace; a controller compares Git with the cluster
  // =====================================================================
  E.inits.push(W => { W.argo = { pollSec: 20, server: "argocd.acme.local", loggedIn: true }; W.hpaLoad = {}; });
  const ARGO_NS = "argocd", SERVER = "https://kubernetes.default.svc", TRACK = "argocd.argoproj.io/tracking-id";
  const groupOf = (o) => { const api = o.apiVersion || (E.kindOf(o.kind) || {}).api || "v1"; return api.includes("/") ? api.split("/")[0] : ""; };
  const nsdOf = (o) => !!(E.kindOf(o.kind) || {}).nsd;
  const resKey = (o, ns) => `${groupOf(o)}/${o.kind}/${nsdOf(o) ? (o.metadata.namespace || ns) : ""}/${o.metadata.name}`;
  const trackId = (app, o, ns) => `${app}:${groupOf(o)}/${o.kind}:${nsdOf(o) ? (o.metadata.namespace || ns) : ""}/${o.metadata.name}`;
  const trackedBy = (o, name) => (((o.metadata || {}).annotations || {})[TRACK] || "").startsWith(name + ":");
  const isAuto = (app) => !!E.get(app, "spec.syncPolicy.automated") && E.get(app, "spec.syncPolicy.automated.enabled") !== false;
  const optOn = (app, k) => (E.get(app, "spec.syncPolicy.syncOptions") || []).includes(k);
  const destNs = (app) => E.get(app, "spec.destination.namespace") || "default";
  function findApp(W, name) { name = String(name || "").replace(/^argocd\//, ""); for (const c of Object.values(W.clusters || {})) { const a = E.find(c, "Application", name, ARGO_NS); if (a) return { c, app: a }; } return null; }
  function simOf(app) {
    if (!app._sim || !app._sim.history) app._sim = Object.assign({ sync: "Unknown", health: "Missing", revision: null, target: null, syncedAt: null, history: [], drift: [], message: "", heals: 0, nextRefresh: 0, gen: null, res: [], msgs: {}, op: null, autoTried: null, outSince: null, lastHeal: null }, app._sim || {});
    return app._sim;
  }
  // a lab builder: the argocd namespace with the real component names
  E.argoInstall = function (W, c) {
    E.addImage(W, "quay.io/argoproj/argocd", "v3.1.8", { port: 8080, mem: 60, size: 180, paths: { "/": "ok", "/healthz": "ok" }, logs: ['time="2026-12-18T09:00:01Z" level=info msg="argocd v3.1.8 serving on port 8080"'] });
    E.addImage(W, "public.ecr.aws/docker/library/redis", "7.2.8-alpine", { port: 6379, mem: 10, size: 16, tcp: true, logs: ["1:M 18 Dec 2026 09:00:01.002 * Ready to accept connections tcp"] });
    if (!E.find(c, "Namespace", ARGO_NS)) E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name: ARGO_NS } });
    ["argocd-server", "argocd-repo-server", "argocd-applicationset-controller", "argocd-notifications-controller", "argocd-dex-server"].forEach(n => E.apply(W, c, [E.deployment(n, { ns: ARGO_NS, image: "quay.io/argoproj/argocd:v3.1.8", labels: { "app.kubernetes.io/name": n } })]));
    E.apply(W, c, [E.deployment("argocd-redis", { ns: ARGO_NS, image: "public.ecr.aws/docker/library/redis:7.2.8-alpine" })]);
    E.put(W, c, { apiVersion: "v1", kind: "Pod", metadata: { name: "argocd-application-controller-0", namespace: ARGO_NS, labels: { "app.kubernetes.io/name": "argocd-application-controller" } }, spec: { containers: [{ name: "argocd-application-controller", image: "quay.io/argoproj/argocd:v3.1.8" }] } });
    E.apply(W, c, [E.service("argocd-server", { ns: ARGO_NS, ports: [{ name: "https", port: 443, targetPort: 8080, protocol: "TCP" }] })]);
  };
  // an Application object, as YAML in Git or applied by a lab setup
  E.argoApp = function (name, o) {
    o = o || {};
    const app = { apiVersion: "argoproj.io/v1alpha1", kind: "Application", metadata: { name, namespace: ARGO_NS, finalizers: ["resources-finalizer.argocd.argoproj.io"] },
      spec: { project: "default", source: { repoURL: o.repo, targetRevision: o.revision || "HEAD", path: o.path }, destination: { server: SERVER, namespace: o.ns || name } } };
    if (o.helm) app.spec.source.helm = o.helm;
    if (o.auto !== false) app.spec.syncPolicy = { automated: { prune: o.prune !== false, selfHeal: o.selfHeal !== false }, syncOptions: ["CreateNamespace=true"] };
    else app.spec.syncPolicy = { syncOptions: ["CreateNamespace=true"] };
    if (o.ignoreDifferences) app.spec.ignoreDifferences = o.ignoreDifferences;
    return app;
  };
  function revOf(remote, target) { if (!target || /^(HEAD|main|master)$/.test(target)) return findC(remote.commits, remote.head); return remote.commits.find(c => c.sha.startsWith(target)) || null; }
  // what Git says the app should be, at the target revision (or a given commit)
  function argoRender(W, app, sha) {
    const src = app.spec.source || {}, remote = remoteByUrl(W, src.repoURL);
    if (!remote) return { err: `rpc error: code = Unknown desc = failed to list refs: repository not found` };
    const cm = sha ? findC(remote.commits, sha) : revOf(remote, src.targetRevision);
    if (!cm) return { err: `rpc error: code = Unknown desc = unable to resolve '${src.targetRevision}' to a commit SHA` };
    const base = String(src.path || ".").replace(/^\.\/?/, "").replace(/\/$/, "");
    const files = {}; Object.keys(cm.files).forEach(k => { if (!base) files[k] = cm.files[k]; else if (k.startsWith(base + "/")) files[k.slice(base.length + 1)] = cm.files[k]; });
    if (!Object.keys(files).length) return { err: `rpc error: code = Unknown desc = ${base}: app path does not exist`, sha: cm.sha };
    const ns = destNs(app); let objs = [];
    if (files["Chart.yaml"] != null) {
      const h = src.helm || {}; let config = {};
      for (const vf of h.valueFiles || []) { const t = files[vf.replace(/^\.\//, "")]; if (t == null) return { err: `rpc error: code = Unknown desc = Manifest generation error (cached): open ${vf}: no such file or directory`, sha: cm.sha }; config = mergeKeep(config, E.yaml.parse(t) || {}); }
      if (h.valuesObject) config = mergeKeep(config, h.valuesObject);
      (h.parameters || []).forEach(p => { config = mergeKeep(config, parseSet(`${p.name}=${p.value}`, p.forceString)); });
      const r = E.helmRender(W, files, { name: h.releaseName || app.metadata.name, ns, config, isInstall: true });
      if (r.err) return { err: `rpc error: code = Unknown desc = Manifest generation error (cached): \`helm template . --name-template ${app.metadata.name} --namespace ${ns} --include-crds\` failed exit status 1: Error: ${r.err}`, sha: cm.sha };
      objs = r.docs.map(d => d.obj);
    } else {
      const rec = E.get(src, "directory.recurse");
      for (const k of Object.keys(files).filter(k => /\.(ya?ml|json)$/.test(k) && (rec || !k.includes("/"))).sort()) {
        let docs; try { docs = /\.json$/.test(k) ? [JSON.parse(files[k])] : E.yaml.parseAll(files[k]); } catch (e) { return { err: `rpc error: code = Unknown desc = Manifest generation error (cached): Failed to unmarshal "${k}": ${e.message}`, sha: cm.sha }; }
        docs.forEach(d => { if (d && d.kind) objs.push(d); });
      }
    }
    objs = objs.map(o => { o = E.clone(o); o.metadata = o.metadata || {}; if (nsdOf(o) && !o.metadata.namespace) o.metadata.namespace = ns; if (o.kind === "Secret" && o.stringData) { o.data = Object.assign({}, o.data || {}); Object.entries(o.stringData).forEach(([k, v]) => o.data[k] = b64(String(v))); delete o.stringData; } return o; });
    return { objs, sha: cm.sha, msg: firstLine(cm.msg) };
  }
  const ptrKeys = (p) => p.split("/").filter(Boolean).map(k => k.replace(/~1/g, "/").replace(/~0/g, "~"));
  function ignoredPtrs(app, o) { return (E.get(app, "spec.ignoreDifferences") || []).filter(r => r.kind === o.kind && (r.group == null || r.group === groupOf(o)) && (!r.name || r.name === o.metadata.name) && (!r.namespace || r.namespace === o.metadata.namespace)).flatMap(r => r.jsonPointers || []); }
  function dropPtrs(o, ptrs) { o = E.clone(o); ptrs.forEach(p => { const ks = ptrKeys(p); let cur = o; for (let i = 0; i < ks.length - 1 && cur; i++) cur = cur[ks[i]]; if (cur) delete cur[ks[ks.length - 1]]; }); return o; }
  function copyPtr(from, to, p) { const ks = ptrKeys(p); let a = from; for (const k of ks) a = a == null ? undefined : a[k]; if (a === undefined) return; let b = to; for (let i = 0; i < ks.length - 1; i++) { b[ks[i]] = b[ks[i]] || {}; b = b[ks[i]]; } b[ks[ks.length - 1]] = E.clone(a); }
  function subset(want, have) {
    if (want === undefined) return true;
    if (want === null) return have == null;
    if (Array.isArray(want)) return Array.isArray(have) && want.length === have.length && want.every((w, i) => subset(w, have[i]));
    if (typeof want === "object") return !!have && typeof have === "object" && Object.keys(want).every(k => subset(want[k], have[k]));
    return have != null && String(want) === String(have);
  }
  const shape = (o) => { const out = {}; Object.keys(o).forEach(k => { if (!["apiVersion", "kind", "metadata", "status"].includes(k)) out[k] = o[k]; }); out.metadata = { labels: (o.metadata || {}).labels, annotations: (o.metadata || {}).annotations }; return out; };
  const inSync = (app, want, live) => subset(shape(dropPtrs(want, ignoredPtrs(app, want))), shape(live));
  // live projected onto the fields Git sets: what `argocd app diff` compares
  function project(want, have) {
    if (want === undefined) return undefined;
    if (Array.isArray(want)) return Array.isArray(have) ? have.map((h, i) => i < want.length ? project(want[i], h) : h) : have;
    if (want && typeof want === "object") { if (!have || typeof have !== "object") return have; const o = {}; Object.keys(want).forEach(k => { if (have[k] !== undefined) o[k] = project(want[k], have[k]); }); return o; }
    return have;
  }
  function health(W, c, o) {
    if (!o) return { status: "Missing" };
    if (o.kind === "Deployment") {
      const s = o.status || {}, want = o.spec.replicas == null ? 1 : o.spec.replicas;
      if ((s.observedGeneration || 0) < o.metadata.generation) return { status: "Progressing", message: "Waiting for rollout to finish: observed deployment generation less than desired generation" };
      if ((s.conditions || []).some(x => x.reason === "ProgressDeadlineExceeded")) return { status: "Degraded", message: `Deployment "${o.metadata.name}" exceeded its progress deadline` };
      if ((s.updatedReplicas || 0) < want) return { status: "Progressing", message: `Waiting for rollout to finish: ${s.updatedReplicas || 0} out of ${want} new replicas have been updated...` };
      if ((s.replicas || 0) > (s.updatedReplicas || 0)) return { status: "Progressing", message: `Waiting for rollout to finish: ${(s.replicas || 0) - (s.updatedReplicas || 0)} old replicas are pending termination...` };
      if ((s.availableReplicas || 0) < want) return { status: "Progressing", message: `Waiting for rollout to finish: ${s.availableReplicas || 0} of ${want} updated replicas are available...` };
      return { status: "Healthy" };
    }
    if (o.kind === "Service") return o.spec.type === "LoadBalancer" && !E.get(o, "status.loadBalancer.ingress") ? { status: "Progressing", message: "Waiting for load balancer" } : { status: "Healthy" };
    if (o.kind === "Pod") { const st = E.podStatus(o); return E.podReady(o) ? { status: "Healthy" } : /BackOff|Err|Error|OOM/.test(st) ? { status: "Degraded", message: st } : { status: "Progressing", message: st }; }
    if (["HorizontalPodAutoscaler", "Namespace", "Application", "PodDisruptionBudget", "Ingress", "ApplicationSet", "AnalysisTemplate"].includes(o.kind)) return { status: "Healthy" };
    if (o.kind === "Job") { const js = jobState(o); return js === "Complete" ? { status: "Healthy" } : js === "Failed" ? { status: "Degraded", message: "Job has reached the specified backoff limit" } : { status: "Progressing", message: "Job is running" }; }
    if (o.kind === "Rollout") { const ph = E.get(o, "status.phase"); return ph === "Healthy" ? { status: "Healthy" } : ph === "Paused" ? { status: "Suspended", message: E.get(o, "status.message") || "CanaryPauseStep" } : ph === "Degraded" ? { status: "Degraded", message: E.get(o, "status.message") || "" } : { status: "Progressing", message: E.get(o, "status.message") || "more replicas need to be updated" }; }
    return null;
  }
  const H_ORDER = ["Healthy", "Suspended", "Progressing", "Missing", "Degraded", "Unknown"];
  function refresh(W, app, s) {
    const r = argoRender(W, app); s.lastRefresh = W.now; s.nextRefresh = W.now + (W.argo.pollSec || 20); s.gen = app.metadata.generation;
    if (r.err) { s.compareErr = r.err; if (r.sha) s.target = r.sha; return; }
    s.compareErr = null; s.desired = r.objs.filter(o => !argoHook(o)); s.hooks = r.objs.filter(o => argoHook(o) && argoHook(o) !== "Skip"); s.target = r.sha; s.targetMsg = r.msg;
  }
  // Argo CD hooks: its own annotation, or a Helm hook mapped (pre-* -> PreSync, post-* -> PostSync). Hooks are not compared or pruned.
  function argoHook(o) {
    const an = ((o || {}).metadata || {}).annotations || {};
    if (an["argocd.argoproj.io/hook"]) return String(an["argocd.argoproj.io/hook"]).split(",")[0].trim();
    const h = an["helm.sh/hook"]; if (!h) return null;
    if (/pre-(install|upgrade)/.test(h)) return "PreSync"; if (/post-(install|upgrade)/.test(h)) return "PostSync"; return "Skip";
  }
  E.argoHook = argoHook;
  function compare(W, c, app, s) {
    const ns = destNs(app), res = [];
    if (!s.desired) { s.sync = "Unknown"; s.health = "Missing"; s.res = []; return; }
    s.desired.forEach(o => {
      const live = liveOf(c, o, ns), h = live ? health(W, c, live) : { status: "Missing" };
      res.push({ key: resKey(o, ns), group: groupOf(o), kind: o.kind, ns: nsdOf(o) ? o.metadata.namespace : "", name: o.metadata.name, status: live && inSync(app, o, live) ? "Synced" : "OutOfSync", health: h ? h.status : "", hmsg: h && h.message });
    });
    c.objs.filter(t => trackedBy(t, app.metadata.name) && !s.desired.some(o => sameRes(o, t, ns))).forEach(t => { const h = health(W, c, t); res.push({ key: resKey(t, ns), group: groupOf(t), kind: t.kind, ns: t.metadata.namespace || "", name: t.metadata.name, status: "OutOfSync", health: h ? h.status : "", prune: true }); });
    s.res = res;
    s.sync = s.compareErr ? "Unknown" : res.every(r => r.status === "Synced") ? "Synced" : "OutOfSync";
    const hs = res.filter(r => r.health && !r.prune).map(r => r.health);
    s.health = !hs.length ? "Healthy" : hs.every(h => h === "Missing") ? "Missing" : hs.reduce((a, b) => H_ORDER.indexOf(b) > H_ORDER.indexOf(a) ? b : a, "Healthy");
  }
  const wave = (o) => +(((o.metadata || {}).annotations || {})["argocd.argoproj.io/sync-wave"] || 0);
  function syncApp(W, c, app, o) {
    const s = simOf(app), ns = destNs(app);
    let d;
    if (o.sha) d = argoRender(W, app, o.sha);
    else { refresh(W, app, s); d = s.compareErr ? { err: s.compareErr, sha: s.target } : { objs: s.desired.concat(s.hooks || []), sha: s.target, msg: s.targetMsg }; }
    const op = { phase: "Running", startedAt: W.now, revision: d.sha, message: "", kind: o.rollback ? "Rollback" : "Sync", auto: !!o.auto };
    s.op = op;
    if (d.err) { op.phase = "Error"; op.message = d.err; op.finishedAt = W.now; return op; }
    const hooks = d.objs.filter(x => argoHook(x) && argoHook(x) !== "Skip"), res = d.objs.filter(x => !argoHook(x));
    if (hooks.length || new Set(res.map(wave)).size > 1) return startPhased(W, c, app, s, op, d, hooks, res, o);
    const msgs = {}, fails = [], pruned = [];
    W._argoApplying = true;
    try {
      if (!E.find(c, "Namespace", ns) && optOn(app, "CreateNamespace=true")) E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name: ns } });
      const respect = optOn(app, "RespectIgnoreDifferences=true");
      d.objs.slice().sort((a, b) => wave(a) - wave(b) || ordIdx(a.kind) - ordIdx(b.kind)).forEach(src => {
        const obj = serverDefaults(E.clone(src)); obj.metadata.annotations = Object.assign({}, obj.metadata.annotations || {}, { [TRACK]: trackId(app.metadata.name, obj, ns) });
        const live = liveOf(c, obj, ns);
        if (respect && live) ignoredPtrs(app, obj).forEach(p => copyPtr(live, obj, p));
        // kubectl apply's 3-way merge for replicas: a field Git never set is left alone (the HPA owns it);
        // a field Git just removed is deleted, so the Deployment drops to the default of 1 once
        const la = W.argo.lastApplied = W.argo.lastApplied || {}, k = resKey(obj, ns);
        if (live && obj.kind === "Deployment" && obj.spec && obj.spec.replicas == null && la[k] && la[k].replicas == null) obj.spec.replicas = live.spec.replicas;
        la[k] = { replicas: src.spec ? src.spec.replicas : undefined };
        const r = E.applyObj(W, c, obj, ns, "", "apply");
        if (r.err) { msgs[resKey(obj, ns)] = r.err.replace(/^error: /, ""); fails.push(r.err.replace(/^error: /, "")); } else msgs[resKey(obj, ns)] = r.out;
      });
      c.objs.filter(t => trackedBy(t, app.metadata.name) && !d.objs.some(x => sameRes(x, t, ns))).forEach(t => {
        if (o.prune) { pruned.push({ group: groupOf(t), kind: t.kind, ns: t.metadata.namespace || "", name: t.metadata.name }); E.delObj(W, c, t); } else msgs[resKey(t, ns)] = "ignored (requires pruning)";
      });
    } finally { W._argoApplying = false; }
    s.msgs = msgs; s.pruned = pruned; op.finishedAt = W.now + 1;
    op.phase = fails.length ? "Failed" : "Succeeded";
    op.message = fails.length ? `one or more objects failed to apply, reason: ${fails[0]}` : "successfully synced (all tasks run)";
    if (!fails.length) { s.revision = d.sha; s.syncedAt = W.now; const id = s.history.length ? s.history[s.history.length - 1].id + 1 : 0; s.history.push({ id, revision: d.sha, deployedAt: W.now, msg: d.msg, path: E.get(app, "spec.source.path") }); if (s.history.length > 10) s.history.shift(); }
    compare(W, c, app, s);
    return op;
  }
  // ---- a sync with hooks or several waves runs in steps, like the real one: PreSync -> Sync (wave by wave) -> PostSync.
  // A wave starts only when the previous one is applied, its hooks finished and its resources are Healthy.
  function applyOne(W, c, app, s, src, ns, hook) {
    const obj = serverDefaults(E.clone(src));
    if (!hook) obj.metadata.annotations = Object.assign({}, obj.metadata.annotations || {}, { [TRACK]: trackId(app.metadata.name, obj, ns) });
    const live = liveOf(c, obj, ns);
    if (hook) {
      const pol = String((obj.metadata.annotations || {})["argocd.argoproj.io/hook-delete-policy"] || (helmHook(obj) ? ((obj.metadata.annotations || {})["helm.sh/hook-delete-policy"] || "before-hook-creation") : "BeforeHookCreation")).toLowerCase();
      if (live && /beforehookcreation|before-hook-creation/.test(pol)) E.delObj(W, c, live);
      else if (live) return { out: "hook already exists" };
    } else if (live && optOn(app, "RespectIgnoreDifferences=true")) ignoredPtrs(app, obj).forEach(p => copyPtr(live, obj, p));
    return E.applyObj(W, c, obj, ns, "", hook ? "create" : "apply");
  }
  function startPhased(W, c, app, s, op, d, hooks, res, o) {
    const hw = (x) => argoHook(x) === "Sync" ? wave(x) : null, steps = [];
    const pre = hooks.filter(x => argoHook(x) === "PreSync"), post = hooks.filter(x => argoHook(x) === "PostSync");
    if (pre.length) steps.push({ name: "PreSync", items: pre.map(x => ({ obj: x, hook: "PreSync" })) });
    const waves = [...new Set(res.map(wave).concat(hooks.filter(x => argoHook(x) === "Sync").map(hw)))].sort((a, b) => a - b);
    waves.forEach(w => steps.push({ name: "Sync", wave: w, items: res.filter(x => wave(x) === w).sort((a, b) => ordIdx(a.kind) - ordIdx(b.kind)).map(x => ({ obj: x })).concat(hooks.filter(x => hw(x) === w).map(x => ({ obj: x, hook: "Sync" }))) }));
    if (post.length) steps.push({ name: "PostSync", items: post.map(x => ({ obj: x, hook: "PostSync" })) });
    Object.assign(op, { async: true, steps, idx: 0, prune: !!o.prune, d, message: "waiting for completion of the sync" });
    s.msgs = {}; s.pruned = []; s.syncLog = []; s.hookRes = [];
    if (!E.find(c, "Namespace", destNs(app)) && optOn(app, "CreateNamespace=true")) E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name: destNs(app) } });
    advanceOp(W, c, app);
    return op;
  }
  function advanceOp(W, c, app) {
    const s = simOf(app), op = s.op, ns = destNs(app); if (!op || !op.async || op.phase !== "Running") return;
    const fin = (phase, msg) => { op.phase = phase; op.message = msg; op.finishedAt = W.now; };
    for (let guard = 0; guard < 20; guard++) {
      const st = op.steps[op.idx];
      if (!st) {
        W._argoApplying = true;
        try { c.objs.filter(t => trackedBy(t, app.metadata.name) && !op.d.objs.some(x => sameRes(x, t, ns))).forEach(t => { if (op.prune) { s.pruned.push({ group: groupOf(t), kind: t.kind, ns: t.metadata.namespace || "", name: t.metadata.name }); E.delObj(W, c, t); } else s.msgs[resKey(t, ns)] = "ignored (requires pruning)"; }); } finally { W._argoApplying = false; }
        fin("Succeeded", "successfully synced (all tasks run)");
        s.revision = op.d.sha; s.syncedAt = W.now; const id = s.history.length ? s.history[s.history.length - 1].id + 1 : 0; s.history.push({ id, revision: op.d.sha, deployedAt: W.now, msg: op.d.msg, path: E.get(app, "spec.source.path") }); if (s.history.length > 10) s.history.shift();
        return;
      }
      if (st.applied == null) {
        W._argoApplying = true;
        try {
          for (const it of st.items) {
            const r = applyOne(W, c, app, s, it.obj, ns, it.hook), k = resKey(it.obj, ns);
            s.msgs[k] = r.err ? r.err.replace(/^error: /, "") : r.out;
            s.syncLog.push({ at: W.now, phase: st.name, wave: st.wave == null ? 0 : st.wave, kind: it.obj.kind, name: it.obj.metadata.name, hook: it.hook || "" });
            if (it.hook) s.hookRes = s.hookRes.filter(h => h.key !== k).concat([{ key: k, group: groupOf(it.obj), kind: it.obj.kind, ns: it.obj.metadata.namespace || ns, name: it.obj.metadata.name, hook: it.hook, status: "Running" }]);
            if (r.err) { W._argoApplying = false; fin("Failed", `one or more objects failed to apply, reason: ${s.msgs[k]}`); return; }
          }
        } finally { W._argoApplying = false; }
        st.applied = W.now; return;
      }
      for (const it of st.items) {
        const live = liveOf(c, it.obj, ns), id = `${groupOf(it.obj) || ""}/${it.obj.kind}/${it.obj.metadata.name}`.replace(/^\//, "");
        if (it.hook) {
          const hr = s.hookRes.find(h => h.key === resKey(it.obj, ns));
          if (it.obj.kind !== "Job") { if (hr) hr.status = "Succeeded"; continue; }
          const js = jobState(live);
          if (js === "Running" || js === "Missing" && !it.done) { if (js === "Missing" && W.now - st.applied > 5) { it.done = true; continue; } op.message = `waiting for completion of hook ${id}`; return; }
          if (js === "Failed") { if (hr) hr.status = "Failed"; s.msgs[resKey(it.obj, ns)] = "Job has reached the specified backoff limit"; fin("Failed", `one or more synchronization tasks completed unsuccessfully, reason: Job has reached the specified backoff limit`); return; }
          if (hr) hr.status = "Succeeded";
          continue;
        }
        const h = live ? health(W, c, live) : { status: "Missing" };
        if (h && (h.status === "Progressing" || h.status === "Missing" || h.status === "Degraded")) { op.message = `waiting for healthy state of ${id}`; return; }
      }
      // hooks that asked to be removed after success
      st.items.filter(it => it.hook).forEach(it => { const pol = String((it.obj.metadata.annotations || {})["argocd.argoproj.io/hook-delete-policy"] || (it.obj.metadata.annotations || {})["helm.sh/hook-delete-policy"] || "").toLowerCase(); if (/hooksucceeded|hook-succeeded/.test(pol)) { const l = liveOf(c, it.obj, ns); if (l) { W._argoApplying = true; try { E.delObj(W, c, l); } finally { W._argoApplying = false; } } } });
      op.idx++;
      if (op.steps[op.idx] && op.steps[op.idx].applied == null) continue;
    }
  }
  function reconcile(W, c, app, force) {
    const s = simOf(app);
    if (s.op && s.op.async && s.op.phase === "Running") { advanceOp(W, c, app); if (force || W.now >= s.nextRefresh) refresh(W, app, s); compare(W, c, app, s); app.status = Object.assign(app.status || {}, { sync: { status: s.sync, revision: s.target }, health: { status: s.health }, operationState: { phase: s.op.phase, message: s.op.message } }); return; }
    if (force || s.gen !== app.metadata.generation || W.now >= s.nextRefresh) refresh(W, app, s);
    compare(W, c, app, s);
    if (isAuto(app) && s.desired && !s.compareErr) {
      const prune = !!E.get(app, "spec.syncPolicy.automated.prune"), key = s.target + "|" + app.metadata.generation;
      if (s.sync === "OutOfSync" && s.autoTried !== key && s.target !== s.revision) { s.autoTried = key; syncApp(W, c, app, { prune, auto: true }); }
      else if (s.sync === "OutOfSync" && s.autoTried !== key && s.revision === s.target && !s.syncedAt) { s.autoTried = key; syncApp(W, c, app, { prune, auto: true }); }
      else if (s.sync === "OutOfSync" && E.get(app, "spec.syncPolicy.automated.selfHeal") && s.res.some(r => r.status === "OutOfSync" && (!r.prune || prune))) {
        if (s.outSince == null) s.outSince = W.now;
        if (W.now - s.outSince >= 5) { syncApp(W, c, app, { prune, auto: true, heal: true }); s.heals++; s.lastHeal = W.now; s.outSince = null; }
      } else if (s.sync === "OutOfSync" && s.autoTried !== key) { s.autoTried = key; syncApp(W, c, app, { prune, auto: true }); }
    }
    if (s.sync === "Synced" && s.syncedAt != null && s.revision !== s.target) s.revision = s.target;
    if (s.sync === "Synced") s.outSince = null; else if (s.outSince == null) s.outSince = W.now;
    app.status = { sync: { status: s.sync, revision: s.target }, health: { status: s.health }, resources: s.res.map(r => ({ group: r.group || undefined, kind: r.kind, namespace: r.ns || undefined, name: r.name, status: r.status, health: r.health ? { status: r.health } : undefined, requiresPruning: r.prune || undefined })), history: s.history.map(h => ({ id: h.id, revision: h.revision, deployedAt: E.iso(W, h.deployedAt) })), operationState: s.op ? { phase: s.op.phase, message: s.op.message } : undefined };
  }
  E.k8sHooks.push(function argoController(W, c) { E.list(c, "Application").forEach(app => { try { reconcile(W, c, app); } catch (e) { if (typeof console !== "undefined") console.error(e); } }); });
  // the core table adds NAMESPACE (with -A) and expects the rest of the row from here: NAME, SYNC STATUS, HEALTH STATUS
  E.argoRow = (W, c, app) => { const s = simOf(app); return [app.metadata.name, s.sync, s.health]; };

  // drift: a person changed something Argo CD manages (the UI and the teacher notes read this)
  function managedBy(c, o) { const t = (((o || {}).metadata || {}).annotations || {})[TRACK]; return t ? E.find(c, "Application", t.split(":")[0], ARGO_NS) : null; }
  function noteDrift(W, c, o, how) {
    if (W._argoApplying || W._helmApplying || !o) return;
    const app = managedBy(c, o); if (!app) return;
    const s = simOf(app); s.drift.push({ at: W.now, kind: o.kind, name: o.metadata.name, how }); if (s.drift.length > 8) s.drift.shift();
    W.argo.lastDrift = { app: app.metadata.name, at: W.now, how, selfHeal: isAuto(app) && !!E.get(app, "spec.syncPolicy.automated.selfHeal") };
  }
  function cascade(W, c, app) {
    if (!(app.metadata.finalizers || []).includes("resources-finalizer.argocd.argoproj.io")) return;
    const save = W._argoApplying; W._argoApplying = true;
    try { c.objs.filter(t => trackedBy(t, app.metadata.name)).forEach(t => E.delObj(W, c, t)); } finally { W._argoApplying = save; }
  }
  E.onSave.push(function (W, path) {
    const m = String(path).match(/^\/tmp\/kubectl-edit-([a-z0-9]+)-(.+)\.yaml$/); if (!m) return;
    Object.values(W.clusters || {}).forEach(c => { const o = c.objs.find(x => x.kind.toLowerCase() === m[1] && x.metadata.name === m[2] && managedBy(c, x)); if (o) noteDrift(W, c, o, "kubectl edit"); });
  });
  const prevApply = E.onApply, prevScale = E.onScale, prevDelete = E.onDelete;
  E.onApply = function (W, c, o) { if (prevApply) prevApply(W, c, o); noteDrift(W, c, o, "kubectl apply"); };
  E.onScale = function (W, c, o) { const r = prevScale ? prevScale(W, c, o) : undefined; noteDrift(W, c, o, "kubectl scale"); return r; };
  E.onDelete = function (W, c, o) { if (prevDelete) prevDelete(W, c, o); if (o && o.kind === "Application") cascade(W, c, o); else noteDrift(W, c, o, "kubectl delete"); };

  // ---- the argocd CLI ----
  const fata = (msg) => err(`FATA[0000] ${msg}`, 20);
  function appSummary(W, c, app) {
    const s = simOf(app), src = app.spec.source || {}, tgt = src.targetRevision || "HEAD";
    const pol = isAuto(app) ? "Automated" + (E.get(app, "spec.syncPolicy.automated.prune") ? " (Prune)" : "") : "Manual";
    const L = [`Name:               argocd/${app.metadata.name}`, `Project:            ${app.spec.project || "default"}`, `Server:             ${E.get(app, "spec.destination.server") || SERVER}`, `Namespace:          ${destNs(app)}`, `URL:                https://${W.argo.server}/applications/${app.metadata.name}`, "Source:", `- Repo:             ${src.repoURL}`, `  Target:           ${tgt}`, `  Path:             ${src.path || "."}`];
    if (src.helm && src.helm.valueFiles) L.push(`  Helm Values:      ${src.helm.valueFiles.join(",")}`);
    L.push("SyncWindow:         Sync Allowed", `Sync Policy:        ${pol}`, `Sync Status:        ${s.sync === "Synced" ? "Synced to" : s.sync === "OutOfSync" ? "OutOfSync from" : "Unknown"} ${tgt} (${(s.target || "").slice(0, 7)})`, `Health Status:      ${s.health}`);
    if (s.compareErr) L.push("", "CONDITION        MESSAGE" + " ".repeat(30) + "LAST TRANSITION", `ComparisonError  ${s.compareErr}  ${utcStamp(W, s.lastRefresh)}`);
    if (s.op) L.push("", `Operation:          ${s.op.kind}`, `Sync Revision:      ${s.op.revision || ""}`, `Phase:              ${s.op.phase}`, `Start:              ${utcStamp(W, s.op.startedAt)}`, `Finished:           ${utcStamp(W, s.op.finishedAt)}`, `Duration:           ${Math.max(1, (s.op.finishedAt || s.op.startedAt) - s.op.startedAt)}s`, `Message:            ${s.op.message}`);
    if (s.res.length) L.push("", E.table(["GROUP", "KIND", "NAMESPACE", "NAME", "STATUS", "HEALTH", "HOOK", "MESSAGE"], s.res.map(r => [r.group, r.kind, r.ns, r.name, r.status, r.health, "", r.prune && !(s.msgs || {})[r.key] ? "ignored (requires pruning)" : (s.msgs || {})[r.key] || (r.health !== "Healthy" ? r.hmsg || "" : "")]).concat((s.op && s.op.async ? s.hookRes || [] : []).map(h => [h.group, h.kind, h.ns, h.name, h.status, "", h.hook, (s.msgs || {})[h.key] || ""])).concat((s.pruned || []).map(p => [p.group, p.kind, p.ns, p.name, "Succeeded", "Pruned", "", "pruned"]))));
    return L.join("\n");
  }
  // the object as `argocd app diff` prints it: apiVersion, kind, metadata (name, namespace, labels, annotations), then the rest
  function view(o) {
    const m = o.metadata || {}, out = { apiVersion: o.apiVersion, kind: o.kind, metadata: { name: m.name } };
    if (m.namespace) out.metadata.namespace = m.namespace; if (m.labels) out.metadata.labels = m.labels; if (m.annotations) out.metadata.annotations = m.annotations;
    Object.keys(o).forEach(k => { if (!["apiVersion", "kind", "metadata", "status", "_sim"].includes(k) && o[k] !== undefined) out[k] = o[k]; });
    return out;
  }
  function argoDiff(W, c, app) {
    const ns = destNs(app), d = argoRender(W, app); if (d.err) return { err: d.err };
    const out = [], dump = (o) => o == null ? "" : E.yaml.dump(o);
    d.objs.filter(o => !argoHook(o)).forEach(o => {
      const live = liveOf(c, o, ns), want = dropPtrs(o, ignoredPtrs(app, o));
      if (live && subset(shape(want), shape(live))) return;
      const vw = view(want), a = live ? dump(project(vw, view(live))) : "", b = dump(vw);
      out.push(`===== ${groupOf(o)}/${o.kind} ${nsdOf(o) ? o.metadata.namespace : ""}/${o.metadata.name} ======`, ...normalDiff(a, b));
    });
    c.objs.filter(t => trackedBy(t, app.metadata.name) && !d.objs.some(x => !argoHook(x) && sameRes(x, t, ns))).forEach(t => { out.push(`===== ${groupOf(t)}/${t.kind} ${t.metadata.namespace || ""}/${t.metadata.name} ======`, ...normalDiff(dump(view(E.asYaml(W, t))), "")); });
    return { out };
  }
  C.argocd = function (argv, ctx) {
    const W = ctx.W, a = argv.slice(1), t = tx(W);
    if (!a.length || a[0] === "--help" || a[0] === "help") return "argocd controls a Argo CD server\n\nUsage:\n  argocd [command]\n\nAvailable Commands:\n  app         Manage applications\n  appset      Manage ApplicationSets\n  login       Log in to Argo CD\n  repo        Manage repository connection parameters\n  version     Print version information";
    if (a[0] === "version") return "argocd: v3.1.8+becb020\n  BuildDate: 2025-09-30T15:33:18Z\n  GoVersion: go1.24.6\n  Platform: linux/amd64\nargocd-server: v3.1.8+becb020";
    if (a[0] === "login") { W.argo.loggedIn = true; return `'admin:login' logged in successfully\nContext '${a[1] || W.argo.server}' updated`; }
    if (a[0] === "appset") return appsetCli(W, a.slice(1));
    if (a[0] === "repo" && a[1] === "list") { const rs = Object.values(W.gitRemotes || {}); return E.table(["TYPE", "NAME", "REPO", "INSECURE", "OCI", "LFS", "CREDS", "STATUS", "MESSAGE", "PROJECT"], rs.map(r => ["git", "", r.url, "false", "false", "false", "false", "Successful", "", ""])); }
    if (a[0] !== "app") return fata(`unknown command "${a[0]}" for "argocd"`);
    const sub = a[1];
    // --self-heal / --auto-prune take an optional true|false: without one they must not swallow the next flag
    const a2 = a.slice(2).map((x, i, arr) => /^--(self-heal|auto-prune)$/.test(x) && !/^(true|false)$/.test(arr[i + 1] || "") ? x + "=true" : x);
    const { _, f } = E.flags(a2, ["repo", "path", "dest-server", "dest-namespace", "revision", "sync-policy", "sync-option", "project", "p", "helm-set", "values", "timeout", "o", "output", "dest-name", "self-heal", "auto-prune"]);
    // --self-heal and --auto-prune may come with no value
    const boolF = (k) => { const v = f[k]; return v === true || v === "true" ? true : v === "false" ? false : v == null ? null : true; };
    const all = []; Object.values(W.clusters || {}).forEach(c => E.list(c, "Application", ARGO_NS).forEach(app => all.push({ c, app })));
    if (sub === "list") {
      if (!all.length) return E.table(["NAME", "CLUSTER", "NAMESPACE", "PROJECT", "STATUS", "HEALTH", "SYNCPOLICY", "CONDITIONS", "REPO", "PATH", "TARGET"], []);
      return E.table(["NAME", "CLUSTER", "NAMESPACE", "PROJECT", "STATUS", "HEALTH", "SYNCPOLICY", "CONDITIONS", "REPO", "PATH", "TARGET"], all.map(({ app }) => { const s = simOf(app), src = app.spec.source || {}; return [`argocd/${app.metadata.name}`, E.get(app, "spec.destination.server") || SERVER, destNs(app), app.spec.project || "default", s.sync, s.health, isAuto(app) ? (E.get(app, "spec.syncPolicy.automated.prune") ? "Auto-Prune" : "Auto") : "Manual", s.compareErr ? "ComparisonError" : "<none>", src.repoURL, src.path || ".", src.targetRevision || "HEAD"]; }));
    }
    if (sub === "create") {
      const name = _[0]; if (!name) return fata("rpc error: code = InvalidArgument desc = application name is required");
      const c = E.cluster(W); if (!E.find(c, "Namespace", ARGO_NS)) return fata("rpc error: code = Unavailable desc = connection error: argocd-server not found");
      if (E.find(c, "Application", name, ARGO_NS)) return fata(`rpc error: code = InvalidArgument desc = existing application spec is different, use upsert flag to force update`);
      if (!f.repo || !f.path && !f.p) return fata("must specify --repo and --path");
      const pol = String(f["sync-policy"] || "none");
      const app = E.argoApp(name, { repo: f.repo, path: f.path, ns: f["dest-namespace"] || "default", revision: f.revision, auto: /^auto/.test(pol), prune: boolF("auto-prune") === true, selfHeal: boolF("self-heal") === true });
      app.spec.syncPolicy.syncOptions = f.$all("sync-option").filter(x => x !== true);
      if (!app.spec.syncPolicy.syncOptions.length) delete app.spec.syncPolicy.syncOptions;
      const r = E.applyObj(W, c, app, ARGO_NS, "", "create"); if (r.err) return fata(r.err);
      reconcile(W, c, r.obj, true);
      return `application '${name}' created`;
    }
    const found = findApp(W, _[0]);
    if (!found) return _[0] ? fata(`rpc error: code = NotFound desc = applications.argoproj.io "${String(_[0]).replace(/^argocd\//, "")}" not found`) : fata(`rpc error: code = InvalidArgument desc = application name is required`);
    const { c, app } = found, s = simOf(app), name = app.metadata.name;
    switch (sub) {
      case "get": {
        if (f.refresh || f["hard-refresh"]) reconcile(W, c, app, true);
        const o = f.$one("o", "output"); if (o === "yaml" || o === "json") { const y = E.asYaml(W, app); return o === "yaml" ? E.yaml.dump(y).replace(/\n$/, "") : JSON.stringify(y, null, 2); }
        return appSummary(W, c, app);
      }
      case "diff": {
        const r = argoDiff(W, c, app); if (r.err) return fata(r.err);
        return r.out.length ? { code: 1, out: r.out.join("\n") } : "";
      }
      case "sync": {
        if (f["dry-run"]) { const r = argoDiff(W, c, app); return r.err ? fata(r.err) : (r.out.length ? r.out.join("\n") : "") + "\n(dry run: nothing was applied)"; }
        let sha = null; if (f.revision) { const rm = remoteByUrl(W, E.get(app, "spec.source.repoURL")); const cm = rm && rm.commits.find(x => x.sha.startsWith(f.revision)); if (!cm) return fata(`rpc error: code = Unknown desc = unable to resolve '${f.revision}' to a commit SHA`); sha = cm.sha; }
        if (s.op && s.op.phase === "Running") return fata("rpc error: code = FailedPrecondition desc = another operation is already in progress");
        const op = syncApp(W, c, app, { prune: !!f.prune, sha });
        ctx.session.tick(2); reconcile(W, c, app);
        if (op.async && !f.async) { const tmo = +(String(f.timeout || "300").replace(/s$/, "")); for (let t = 2; t < tmo && op.phase === "Running"; t += 2) { ctx.session.tick(2); reconcile(W, c, app); } }
        if (op.async && op.phase === "Running") { if (f.async) return ""; return err(appSummary(W, c, app) + `\nFATA[${String(+(String(f.timeout || "300").replace(/s$/, ""))).padStart(4, "0")}] timed out waiting for app "${name}" to finish the sync operation`, 20); }
        const stamp = E.iso(W).replace("Z", "+00:00");
        const head = E.table(["TIMESTAMP", "GROUP", "KIND", "NAMESPACE", "NAME", "STATUS", "HEALTH", "HOOK", "MESSAGE"], s.res.map(r => [stamp, r.group, r.kind, r.ns, r.name, r.status, r.health, "", (s.msgs || {})[r.key] || ""]).concat((op.async ? s.hookRes || [] : []).map(h => [stamp, h.group, h.kind, h.ns, h.name, h.status, "", h.hook, (s.msgs || {})[h.key] || ""])).concat((s.pruned || []).map(p => [stamp, p.group, p.kind, p.ns, p.name, "Succeeded", "Pruned", "", "pruned"])));
        const out = head + "\n\n" + appSummary(W, c, app);
        return op.phase === "Succeeded" ? out : err(out + `\nFATA[0002] Operation has completed with phase: ${op.phase}`, 20);
      }
      case "history": return `SOURCE  ${E.get(app, "spec.source.repoURL")}\n` + E.table(["ID", "DATE", "REVISION"], s.history.map(h => [h.id, utcStamp(W, h.deployedAt), `${E.get(app, "spec.source.targetRevision") || "HEAD"} (${h.revision.slice(0, 7)})`]));
      case "rollback": {
        if (isAuto(app)) return fata("rpc error: code = FailedPrecondition desc = rollback cannot be initiated when auto-sync is enabled");
        if (s.history.length < 2 && !_[1]) return fata(`rpc error: code = FailedPrecondition desc = application '${name}' should have at least two successful deployments`);
        const h = _[1] != null ? s.history.find(x => String(x.id) === String(_[1])) : s.history[s.history.length - 2];
        if (!h) return fata(`rpc error: code = NotFound desc = application ${name} does not have deployment with id ${_[1]}`);
        const op = syncApp(W, c, app, { prune: !!f.prune, sha: h.revision, rollback: true }); ctx.session.tick(2); reconcile(W, c, app);
        return op.phase === "Succeeded" ? appSummary(W, c, app) : err(appSummary(W, c, app) + `\nFATA[0002] Operation has completed with phase: ${op.phase}`, 20);
      }
      case "set": {
        const n = E.clone(app); delete n._sim; n.spec.syncPolicy = n.spec.syncPolicy || {};
        const pol = f["sync-policy"];
        if (pol != null) { if (/^(none|manual)$/.test(pol)) delete n.spec.syncPolicy.automated; else if (/^auto/.test(pol)) n.spec.syncPolicy.automated = n.spec.syncPolicy.automated || {}; else return fata(`invalid sync policy: ${pol}`); }
        for (const [k, field] of [["self-heal", "selfHeal"], ["auto-prune", "prune"]]) { const v = boolF(k); if (v == null) continue; if (!n.spec.syncPolicy.automated) return fata(`Cannot set --${k}: application not configured with automatic sync`); n.spec.syncPolicy.automated[field] = v; }
        f.$all("sync-option").filter(x => x !== true).forEach(o => { n.spec.syncPolicy.syncOptions = (n.spec.syncPolicy.syncOptions || []).filter(x => x.split("=")[0] !== o.split("=")[0]).concat([o]); });
        if (f.revision) n.spec.source.targetRevision = f.revision; if (f.path) n.spec.source.path = f.path;
        f.$all("p").concat(f.$all("helm-set")).filter(x => x !== true).forEach(p => { const i = p.indexOf("="); n.spec.source.helm = n.spec.source.helm || {}; n.spec.source.helm.parameters = (n.spec.source.helm.parameters || []).filter(x => x.name !== p.slice(0, i)).concat([{ name: p.slice(0, i), value: p.slice(i + 1) }]); });
        const r = E.applyObj(W, c, n, ARGO_NS, "", "apply"); if (r.err) return fata(r.err);
        noteDrift(W, c, r.obj, "argocd app set");
        return "";
      }
      case "delete": {
        const casc = f.cascade !== "false";
        if (!casc) { const fin = app.metadata.finalizers; app.metadata.finalizers = []; E.delObj(W, c, app); app.metadata.finalizers = fin; }
        else E.delObj(W, c, app);
        return (f.y || f.yes ? "" : `Are you sure you want to delete '${name}' and all its resources? [y/n] y\n`) + `application '${name}' deleted`;
      }
      case "wait": {
        const tmo = +(f.timeout || 300), want = () => (!f.health || s.health === "Healthy") && (!f.sync || s.sync === "Synced") && (f.health || f.sync || (s.health === "Healthy" && s.sync === "Synced"));
        for (let i = 0; i < tmo; i += 5) { if (want()) return appSummary(W, c, app); ctx.session.tick(5); }
        return want() ? appSummary(W, c, app) : err(`FATA[${String(tmo).padStart(4, "0")}] timed out (${tmo}s) waiting for app "${name}" match desired state`, 20);
      }
      case "terminate-op": {
        if (!s.op || s.op.phase !== "Running") return fata(`rpc error: code = InvalidArgument desc = Unable to terminate operation. No operation is in progress`);
        s.op.phase = "Failed"; s.op.message = "Operation terminated"; s.op.finishedAt = W.now; return `Application '${name}' operation terminating`;
      }
      case "manifests": { const d = argoRender(W, app); if (d.err) return fata(d.err); return d.objs.map(o => "---\n" + E.yaml.dump(o).replace(/\n$/, "")).join("\n"); }
      case "resources": return E.table(["GROUP", "KIND", "NAMESPACE", "NAME", "ORPHANED"], s.res.map(r => [r.group, r.kind, r.ns, r.name, "No"]));
      case "refresh": reconcile(W, c, app, true); return appSummary(W, c, app);
      default: return fata(`unknown command "${sub}" for "argocd app"`);
    }
  };

  // =====================================================================
  // APPLICATIONSET controller: list and git-directory generators, {{param}} templates, RollingSync progressive sync.
  // (In real Argo CD, RollingSync needs the controller flag applicationsetcontroller.enable.progressive.syncs=true.)
  // =====================================================================
  function substParams(v, p) {
    if (typeof v === "string") return v.replace(/\{\{\s*\.?([\w.\-\[\]]+)\s*\}\}/g, (m, k) => { const x = k.split(".").reduce((o, kk) => o == null ? undefined : o[kk], p); return x == null ? m : String(x); });
    if (Array.isArray(v)) return v.map(x => substParams(x, p));
    if (v && typeof v === "object") { const o = {}; Object.keys(v).forEach(k => o[substParams(k, p)] = substParams(v[k], p)); return o; }
    return v;
  }
  function globRe(g) { return new RegExp("^" + String(g).replace(/[.+^$()|\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*").replace(/\?/g, "[^/]") + "$"); }
  function genParams(W, g) {
    if (g.list) return (g.list.elements || []).map(e => Object.assign({}, e));
    if (g.git) {
      const remote = remoteByUrl(W, g.git.repoURL); if (!remote) throw new Error(`error generating params from git: repository not found: ${g.git.repoURL}`);
      const cm = revOf(remote, g.git.revision); if (!cm) throw new Error("error generating params from git: unable to resolve revision");
      const dirs = new Set(); Object.keys(cm.files).forEach(k => { const parts = k.split("/"); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/")); });
      const inc = (g.git.directories || []).filter(d => !d.exclude).map(d => globRe(d.path)), exc = (g.git.directories || []).filter(d => d.exclude).map(d => globRe(d.path));
      return [...dirs].sort().filter(d => inc.some(r => r.test(d)) && !exc.some(r => r.test(d))).map(d => ({ path: Object.assign(Object.assign(Object.create(null), { path: d, basename: d.split("/").pop(), basenameNormalized: d.split("/").pop().replace(/[^a-z0-9-]/gi, "-").toLowerCase(), segments: d.split("/") }), { toString() { return d; } }), "path.basename": d.split("/").pop() }));
    }
    throw new Error("unsupported generator (this simulator knows list and git directories)");
  }
  const labelSelMatch = (labels, mes) => (mes || []).every(e => E.matchExpr(e, labels || {}));
  function appsetTick(W, c, as) {
    const st = as._asim = as._asim || { stepAt: {}, conds: [] };
    if (as.metadata.deletionTimestamp) return;
    let params = [];
    try { (as.spec.generators || []).forEach(g => params = params.concat(genParams(W, g))); st.err = null; }
    catch (e) { st.err = e.message; as.status = { conditions: [{ type: "ErrorOccurred", status: "True", message: e.message, reason: "ApplicationGenerationFromParamsError" }] }; return; }
    const tpl = as.spec.template || {}, want = params.map(p => { const o = substParams(E.clone(tpl), p); return o; });
    const owned = E.list(c, "Application", ARGO_NS).filter(a => (a.metadata.ownerReferences || []).some(r => r.uid === as.metadata.uid));
    const rolling = E.get(as, "spec.strategy.type") === "RollingSync", steps = rolling ? (E.get(as, "spec.strategy.rollingSync.steps") || []) : [];
    const pol = as.spec.syncPolicy || {}, keep = !!pol.preserveResourcesOnDeletion;
    const statuses = [];
    want.forEach(t => {
      const name = (t.metadata || {}).name; if (!name) return;
      const spec = E.clone(t.spec || {});
      if (rolling) delete (spec.syncPolicy = spec.syncPolicy || {}).automated; // RollingSync owns when an app syncs
      const ex = E.find(c, "Application", name, ARGO_NS);
      const body = { apiVersion: "argoproj.io/v1alpha1", kind: "Application", metadata: { name, namespace: ARGO_NS, labels: Object.assign({}, (t.metadata || {}).labels || {}), annotations: (t.metadata || {}).annotations, finalizers: keep ? [] : ["resources-finalizer.argocd.argoproj.io"], ownerReferences: [{ apiVersion: "argoproj.io/v1alpha1", kind: "ApplicationSet", name: as.metadata.name, uid: as.metadata.uid, controller: true, blockOwnerDeletion: true }] }, spec };
      if (!ex) { W._argoApplying = true; try { E.put(W, c, body); } finally { W._argoApplying = false; } }
      else if (JSON.stringify(ex.spec) !== JSON.stringify(spec) || JSON.stringify(ex.metadata.labels || {}) !== JSON.stringify(body.metadata.labels) || JSON.stringify(ex.metadata.finalizers || []) !== JSON.stringify(body.metadata.finalizers)) { ex.spec = spec; ex.metadata.labels = body.metadata.labels; ex.metadata.finalizers = body.metadata.finalizers; ex.metadata.generation = (ex.metadata.generation || 1) + 1; }
    });
    owned.filter(a => !want.some(t => (t.metadata || {}).name === a.metadata.name)).forEach(a => { if (keep) a.metadata.finalizers = []; E.delObj(W, c, a); });
    // RollingSync: step by step; a step syncs its OutOfSync apps only when every app of the earlier steps is Synced and Healthy
    if (rolling) {
      let gateOpen = true;
      steps.forEach((stp, i) => {
        const apps = E.list(c, "Application", ARGO_NS).filter(a => (a.metadata.ownerReferences || []).some(r => r.uid === as.metadata.uid) && labelSelMatch(a.metadata.labels, stp.matchExpressions));
        apps.forEach(a => {
          const s = simOf(a); if (s.gen !== a.metadata.generation || W.now >= s.nextRefresh) refresh(W, a, s); compare(W, c, a, s);
          let status = s.sync === "Synced" && s.health === "Healthy" ? "Healthy" : s.op && s.op.phase === "Running" || (s.sync === "Synced" && s.health === "Progressing") ? "Progressing" : "Waiting";
          if (gateOpen && s.sync === "OutOfSync" && !(s.op && s.op.phase === "Running") && st.stepAt[a.metadata.name] !== s.target) { st.stepAt[a.metadata.name] = s.target; syncApp(W, c, a, { prune: !!E.get(as, "spec.template.spec.syncPolicy.automated.prune"), auto: true }); status = "Progressing"; }
          else if (!gateOpen && s.sync === "OutOfSync") status = "Waiting";
          statuses.push({ application: a.metadata.name, status, step: String(i + 1), message: status === "Waiting" ? "Application is out of date with the current AppSet generation, waiting for earlier steps" : status === "Progressing" ? "Application resource became Progressing, updating status from Pending to Progressing" : "Application resource is already Healthy, updating status from Waiting to Healthy", targetRevisions: [s.target] });
        });
        if (!apps.every(a => { const s = simOf(a); return s.sync === "Synced" && s.health === "Healthy"; })) gateOpen = false;
      });
    } else {
      E.list(c, "Application", ARGO_NS).filter(a => (a.metadata.ownerReferences || []).some(r => r.uid === as.metadata.uid)).forEach(a => { const s = simOf(a); statuses.push({ application: a.metadata.name, status: s.sync === "Synced" && s.health === "Healthy" ? "Healthy" : "Progressing", step: "", message: "" }); });
    }
    as.status = { conditions: [{ type: "ResourcesUpToDate", status: "True", reason: "ApplicationSetUpToDate", message: "All applications have been generated successfully" }], applicationStatus: rolling ? statuses : undefined, resources: statuses.map(x => ({ name: x.application, kind: "Application", group: "argoproj.io", version: "v1alpha1", namespace: ARGO_NS, status: (simOf(E.find(c, "Application", x.application, ARGO_NS) || {}).sync) })) };
  }
  // runs before the Application controller sees the apps (so the order inside one tick does not matter much)
  E.k8sHooks.push(function appsetController(W, c) { E.list(c, "ApplicationSet").forEach(as => { try { appsetTick(W, c, as); } catch (e) { if (typeof console !== "undefined") console.error(e); } }); });
  { // deleting an ApplicationSet deletes its Applications (ownerReferences); with preserveResourcesOnDeletion the workloads stay
    const prevDel = E.onDelete;
    E.onDelete = function (W, c, o) {
      if (o && o.kind === "ApplicationSet") { const keep = !!E.get(o, "spec.syncPolicy.preserveResourcesOnDeletion"); E.list(c, "Application", ARGO_NS).filter(a => (a.metadata.ownerReferences || []).some(r => r.uid === o.metadata.uid)).forEach(a => { if (keep) a.metadata.finalizers = []; E.delObj(W, c, a); }); }
      if (prevDel) prevDel(W, c, o);
    };
  }
  function appsetCli(W, a) {
    const c = E.cluster(W), sets = c ? E.list(c, "ApplicationSet", ARGO_NS) : [];
    const sub = a[0], name = String(a[1] || "").replace(/^argocd\//, "");
    if (sub === "list") return E.table(["NAME", "PROJECT", "SYNCPOLICY", "CONDITIONS", "REPO", "PATH", "TARGET"], sets.map(s => [`argocd/${s.metadata.name}`, E.get(s, "spec.template.spec.project") || "default", E.get(s, "spec.strategy.type") === "RollingSync" ? "RollingSync" : "nil", JSON.stringify(((s.status || {}).conditions || []).map(x => ({ type: x.type, status: x.status }))), E.get(s, "spec.template.spec.source.repoURL") || "", E.get(s, "spec.template.spec.source.path") || "", E.get(s, "spec.template.spec.source.targetRevision") || "HEAD"]));
    if (sub === "get") {
      const s = sets.find(x => x.metadata.name === name); if (!s) return fata(`rpc error: code = NotFound desc = applicationsets.argoproj.io "${name}" not found`);
      const src = E.get(s, "spec.template.spec.source") || {}, st = s.status || {};
      const L = [`Name:               argocd/${s.metadata.name}`, `Project:            ${E.get(s, "spec.template.spec.project") || "default"}`, `Server:             ${E.get(s, "spec.template.spec.destination.server") || SERVER}`, `Namespace:          ${E.get(s, "spec.template.spec.destination.namespace") || ""}`, "Source:", `- Repo:             ${src.repoURL || ""}`, `  Target:           ${src.targetRevision || "HEAD"}`, `  Path:             ${src.path || ""}`, `SyncPolicy:         ${E.get(s, "spec.strategy.type") || "<none>"}`, "", "CONDITION\tSTATUS\tMESSAGE\tLAST TRANSITION"];
      (st.conditions || []).forEach(x => L.push(`${x.type}\t${x.status}\t${x.message}\t${utcStamp(W, W.now)}`));
      if (st.applicationStatus && st.applicationStatus.length) L.push("", E.table(["APPLICATION", "STEP", "STATUS", "MESSAGE"], st.applicationStatus.map(x => [x.application, x.step, x.status, x.message])));
      else if ((st.resources || []).length) L.push("", E.table(["APPLICATION", "STATUS"], st.resources.map(x => [x.name, x.status || ""])));
      return L.join("\n");
    }
    if (sub === "delete") { const s = sets.find(x => x.metadata.name === name); if (!s) return fata(`rpc error: code = NotFound desc = applicationsets.argoproj.io "${name}" not found`); E.delObj(W, c, s); return `Are you sure you want to delete '${name}' and all its Applications? [y/n] y\napplicationset '${name}' deleted`; }
    if (sub === "create") return fata("use kubectl apply -f <file> in this lab (argocd appset create -f works the same way in real life)");
    return fata(`unknown command "${sub || ""}" for "argocd appset"`);
  }
  (E.describeExt = E.describeExt || {}).ApplicationSet = (W, c, s) => ["Spec:", E.yaml.dump(s.spec, 2).replace(/\n$/, ""), "Status:", E.yaml.dump(s.status || {}, 2).replace(/\n$/, "")].join("\n");

  // =====================================================================
  // ARGO ROLLOUTS (v1.7 behaviour, basic canary without a traffic router): a Rollout owns ReplicaSets like a Deployment,
  // walks spec.strategy.canary.steps (setWeight, pause, analysis), and aborts back to stable when an AnalysisRun fails.
  // A canary image's lab profile can say  successRate: 0.62  (or a function of W): that is what the fake Prometheus returns.
  // =====================================================================
  const RO_REV = "rollout.argoproj.io/revision", RO_HASH = "rollouts-pod-template-hash";
  const roSteps = (ro) => E.get(ro, "spec.strategy.canary.steps") || [];
  const roWant = (ro) => ro.spec.replicas == null ? 1 : ro.spec.replicas;
  function roRSs(c, ro) { return E.owned(c, "ReplicaSet", ro).sort((a, b) => +(b.metadata.annotations || {})[RO_REV] - +(a.metadata.annotations || {})[RO_REV]); }
  function roRS(W, c, ro, hash) {
    const rss = roRSs(c, ro); let rs = rss.find(r => r.metadata.labels[RO_HASH] === hash);
    const maxRev = Math.max(0, ...rss.map(r => +(r.metadata.annotations || {})[RO_REV] || 0));
    if (!rs) {
      const tpl = ro.spec.template;
      rs = { apiVersion: "apps/v1", kind: "ReplicaSet", metadata: { name: `${ro.metadata.name}-${hash}`, namespace: ro.metadata.namespace, labels: Object.assign({}, tpl.metadata.labels, { [RO_HASH]: hash }), annotations: { [RO_REV]: String(maxRev + 1) }, ownerReferences: [{ apiVersion: "argoproj.io/v1alpha1", kind: "Rollout", name: ro.metadata.name, uid: ro.metadata.uid, controller: true }] }, spec: { replicas: 0, selector: { matchLabels: Object.assign({}, (ro.spec.selector || {}).matchLabels || {}, { [RO_HASH]: hash }) }, template: E.merge(tpl, { metadata: { labels: { [RO_HASH]: hash } } }) } };
      E.put(W, c, rs); rs = E.find(c, "ReplicaSet", rs.metadata.name, ro.metadata.namespace);
    } else if (+(rs.metadata.annotations || {})[RO_REV] < maxRev && rss[0] !== rs && rss[0].spec.replicas > 0) rs.metadata.annotations[RO_REV] = String(maxRev + 1);
    return rs;
  }
  const rsAvail = (rs) => rs ? ((rs.status || {}).availableReplicas || 0) : 0;
  function roTick(W, c, ro) {
    if (!ro.spec || !ro.spec.template) return;
    const st = ro.status = ro.status || {}, steps = roSteps(ro), want = roWant(ro), ns = ro.metadata.namespace;
    const hash = E.hash(JSON.stringify(ro.spec.template), 10);
    const scale = (rs, n) => { if (rs && rs.spec.replicas !== n) { rs.spec.replicas = n; E.event(W, c, ro, "Normal", "ScalingReplicaSet", `Scaled ${n > (rs.status || {}).replicas ? "up" : "down"} ReplicaSet ${rs.metadata.name} (revision ${rs.metadata.annotations[RO_REV]}) to ${n}`, "rollouts-controller"); } };
    if (!st.stableRS) { const rs = roRS(W, c, ro, hash); st.stableRS = hash; st.currentPodHash = hash; st.currentStepIndex = steps.length; scale(rs, want); }
    if (st.currentPodHash !== hash) {
      const rs = roRS(W, c, ro, hash); st.currentPodHash = hash; st.abort = false; st.pauseConditions = null; st.pauseStart = null; st.controllerPause = false; delete st.abortMsg;
      if (hash === st.stableRS) st.currentStepIndex = steps.length; else { st.currentStepIndex = 0; E.event(W, c, ro, "Normal", "RolloutUpdated", `Rollout updated to revision ${rs.metadata.annotations[RO_REV]}`, "rollouts-controller"); }
    }
    const rss = roRSs(c, ro), stable = rss.find(r => r.metadata.labels[RO_HASH] === st.stableRS), canary = st.currentPodHash !== st.stableRS ? rss.find(r => r.metadata.labels[RO_HASH] === st.currentPodHash) : null;
    rss.filter(r => r !== stable && r !== canary).forEach(r => scale(r, 0));
    const rev = canary ? canary.metadata.annotations[RO_REV] : stable ? stable.metadata.annotations[RO_REV] : "1";
    let phase = "Healthy", message = "";
    if (!canary) {
      scale(stable, want); st.currentStepIndex = steps.length;
      if (rsAvail(stable) < want) { phase = "Progressing"; message = "more replicas need to be updated"; }
    } else if (st.abort) {
      scale(canary, 0); scale(stable, want);
      phase = "Degraded"; message = `RolloutAborted: Rollout aborted update to revision ${rev}${st.abortMsg ? ": " + st.abortMsg : ""}`;
    } else {
      for (let guard = 0; guard < 30; guard++) {
        const i = st.currentStepIndex || 0, step = steps[i];
        if (!step) { // all steps done: the canary becomes stable
          scale(canary, want);
          if (rsAvail(canary) >= want) { scale(stable, 0); st.stableRS = st.currentPodHash; E.event(W, c, ro, "Normal", "RolloutCompleted", `Rollout completed update to revision ${rev} (${st.currentPodHash}): Rollout is Healthy`, "rollouts-controller"); }
          else { phase = "Progressing"; message = "more replicas need to be updated"; }
          break;
        }
        if (step.setWeight != null) {
          const cw = Math.min(want, Math.ceil(want * step.setWeight / 100)); scale(canary, cw); scale(stable, want - cw); st.setWeight = step.setWeight;
          if (rsAvail(canary) >= cw) { st.currentStepIndex = i + 1; E.event(W, c, ro, "Normal", "RolloutStepCompleted", `Rollout step ${i + 1}/${steps.length} completed (setWeight: ${step.setWeight})`, "rollouts-controller"); continue; }
          phase = "Progressing"; message = "more replicas need to be updated"; break;
        }
        if (step.pause) {
          if (st.pauseStart == null) { st.pauseStart = W.now; st.pauseConditions = [{ reason: "CanaryPauseStep", startTime: E.iso(W) }]; E.event(W, c, ro, "Normal", "RolloutPaused", "Rollout is paused (CanaryPauseStep)", "rollouts-controller"); }
          const d = step.pause.duration != null ? durSec(String(step.pause.duration)) : null;
          if (d != null && W.now - st.pauseStart >= d) { st.pauseStart = null; st.pauseConditions = null; st.currentStepIndex = i + 1; continue; }
          phase = "Paused"; message = "CanaryPauseStep"; break;
        }
        if (step.analysis) {
          const arName = `${ro.metadata.name}-${st.currentPodHash}-${rev}-${i}`;
          let ar = E.find(c, "AnalysisRun", arName, ns);
          if (!ar) {
            const metrics = [], args = [];
            for (const t of step.analysis.templates || []) { const at = E.find(c, "AnalysisTemplate", t.templateName, ns); if (!at) { phase = "Degraded"; message = `InvalidSpec: AnalysisTemplate "${t.templateName}" not found`; break; } metrics.push(...E.clone(at.spec.metrics || [])); args.push(...E.clone(at.spec.args || [])); }
            if (phase === "Degraded") break;
            (step.analysis.args || []).forEach(a => { const x = args.find(y => y.name === a.name); if (x) x.value = a.value; else args.push(a); });
            const resolved = JSON.parse(JSON.stringify(metrics).replace(/\{\{\s*args\.([\w-]+)\s*\}\}/g, (m, k) => { const x = args.find(y => y.name === k); return x && x.value != null ? String(x.value).replace(/["\\]/g, "") : m; }));
            metrics.splice(0, metrics.length, ...resolved);
            ar = { apiVersion: "argoproj.io/v1alpha1", kind: "AnalysisRun", metadata: { name: arName, namespace: ns, labels: { [RO_HASH]: st.currentPodHash, "rollout-type": "Step", "step-index": String(i) }, annotations: { [RO_REV]: rev }, ownerReferences: [{ apiVersion: "argoproj.io/v1alpha1", kind: "Rollout", name: ro.metadata.name, uid: ro.metadata.uid, controller: true }] }, spec: { metrics, args } };
            E.put(W, c, ar); ar = E.find(c, "AnalysisRun", arName, ns); arTick(W, c, ar);
          }
          const ap = E.get(ar, "status.phase");
          if (ap === "Successful") { st.currentStepIndex = i + 1; continue; }
          if (ap === "Failed" || ap === "Error") { st.abort = true; st.abortMsg = `Metric "${(E.get(ar, "status.metricResults") || []).filter(m => m.phase === "Failed").map(m => m.name)[0] || "?"}" assessed Failed due to failed (${(E.get(ar, "status.metricResults") || []).map(m => m.failed || 0).reduce((a, b) => a + b, 0)}) > failureLimit (${(ar.spec.metrics[0] || {}).failureLimit || 0})`; E.event(W, c, ro, "Warning", "RolloutAborted", `Rollout aborted update to revision ${rev}: ${st.abortMsg}`, "rollouts-controller"); scale(canary, 0); scale(stable, want); phase = "Degraded"; message = `RolloutAborted: Rollout aborted update to revision ${rev}: ${st.abortMsg}`; break; }
          phase = "Progressing"; message = "waiting for analysis to complete"; break;
        }
        st.currentStepIndex = i + 1; // unknown step kinds are skipped
      }
    }
    const all = roRSs(c, ro);
    Object.assign(st, { phase, message, replicas: all.reduce((a, r) => a + ((r.status || {}).replicas || 0), 0), updatedReplicas: canary ? ((canary.status || {}).replicas || 0) : ((stable || {}).status || {}).replicas || 0, readyReplicas: all.reduce((a, r) => a + ((r.status || {}).readyReplicas || 0), 0), availableReplicas: all.reduce((a, r) => a + rsAvail(r), 0), observedGeneration: String(ro.metadata.generation || 1) });
    if (phase !== "Paused") { st.pauseConditions = st.pauseConditions && phase === "Paused" ? st.pauseConditions : null; }
  }
  // the fake Prometheus behind an AnalysisTemplate: the canary image's successRate
  function measure(W, c, ar) {
    const ro = (ar.metadata.ownerReferences || [])[0], rol = ro && E.find(c, "Rollout", ro.name, ar.metadata.namespace);
    const img = rol ? E.get(rol, "spec.template.spec.containers.0.image") : null, prof = img ? (E.imageProfile(W, img) || {}) : {};
    const v = typeof prof.successRate === "function" ? prof.successRate(W) : prof.successRate == null ? 0.99 : prof.successRate;
    return Math.round(v * 1000) / 1000;
  }
  function condOK(cond, v) {
    if (!cond) return true;
    return String(cond).split(/\s*&&\s*/).every(part => { const m = part.match(/^\s*(?:len\(result\)\s*>\s*0)\s*$/) ? [null, ">=", "-Infinity"] : part.match(/result(?:\[0\])?\s*(>=|<=|==|>|<)\s*([\d.]+)/); if (!m) return true; const n = +m[2]; return m[1] === ">=" ? v >= n : m[1] === "<=" ? v <= n : m[1] === ">" ? v > n : m[1] === "<" ? v < n : v === n; });
  }
  function arTick(W, c, ar) {
    const st = ar.status = ar.status || { phase: "Running", startedAt: E.iso(W), metricResults: [] };
    if (st.phase !== "Running") return;
    const aRun = ar._arsim = ar._arsim || { next: {} };
    (ar.spec.metrics || []).forEach(m => {
      let mr = st.metricResults.find(x => x.name === m.name); if (!mr) { mr = { name: m.name, phase: "Running", measurements: [], count: 0, successful: 0, failed: 0 }; st.metricResults.push(mr); }
      if (mr.phase !== "Running") return;
      if (aRun.next[m.name] != null && W.now < aRun.next[m.name]) return;
      const v = measure(W, c, ar), ok = condOK(m.successCondition, v);
      mr.measurements.push({ phase: ok ? "Successful" : "Failed", value: `[${v}]`, startedAt: E.iso(W), finishedAt: E.iso(W) }); mr.count++; if (ok) mr.successful++; else mr.failed++;
      aRun.next[m.name] = W.now + (m.interval ? durSec(String(m.interval)) : 30);
      const count = m.count == null ? 1 : +m.count, fl = m.failureLimit == null ? 0 : +m.failureLimit;
      if (mr.failed > fl) mr.phase = "Failed"; else if (mr.count >= count) mr.phase = "Successful";
    });
    if (st.metricResults.some(x => x.phase === "Failed")) { st.phase = "Failed"; st.message = `Metric "${st.metricResults.find(x => x.phase === "Failed").name}" assessed Failed due to failed (${st.metricResults.find(x => x.phase === "Failed").failed}) > failureLimit (${(ar.spec.metrics.find(x => x.name === st.metricResults.find(y => y.phase === "Failed").name) || {}).failureLimit || 0})`; }
    else if (st.metricResults.length && st.metricResults.every(x => x.phase === "Successful")) st.phase = "Successful";
  }
  E.k8sHooks.push(function rolloutsController(W, c) {
    E.list(c, "AnalysisRun").forEach(ar => arTick(W, c, ar));
    E.list(c, "Rollout").forEach(ro => roTick(W, c, ro));
  });
  const RO_ICON = { Healthy: "✔", Progressing: "◌", Paused: "॥", Degraded: "✖", Successful: "✔", Failed: "✖", Running: "◌", Error: "⚠" };
  function roTree(W, c, ro) {
    const st = ro.status || {}, steps = roSteps(ro), want = roWant(ro), rss = roRSs(c, ro), ns = ro.metadata.namespace;
    const imgOf = (rs) => E.get(rs, "spec.template.spec.containers.0.image");
    const stableRs = rss.find(r => r.metadata.labels[RO_HASH] === st.stableRS), canRs = st.currentPodHash !== st.stableRS ? rss.find(r => r.metadata.labels[RO_HASH] === st.currentPodHash) : null;
    const imgs = [`${imgOf(stableRs || rss[0])} (stable)`].concat(canRs && !st.abort ? [`${imgOf(canRs)} (canary)`] : []);
    const actual = canRs && !st.abort ? Math.round(((canRs.status || {}).availableReplicas || 0) / Math.max(1, want) * 100) : 100;
    const stepNow = Math.min(st.currentStepIndex || 0, steps.length), wt = canRs && !st.abort ? (steps.slice(0, stepNow + 1).filter(s => s.setWeight != null).map(s => s.setWeight).pop() || 0) : 100;
    const L = [`Name:            ${ro.metadata.name}`, `Namespace:       ${ns}`, `Status:          ${RO_ICON[st.phase] || "◌"} ${st.phase || "Progressing"}`];
    if (st.message) L.push(`Message:         ${st.message}`);
    L.push("Strategy:        Canary", `  Step:          ${st.abort ? 0 : stepNow}/${steps.length}`, `  SetWeight:     ${st.abort ? 0 : wt}`, `  ActualWeight:  ${st.abort ? 0 : (canRs ? actual : 100)}`, `Images:          ${imgs[0]}`, ...imgs.slice(1).map(x => `                 ${x}`), "Replicas:", `  Desired:       ${want}`, `  Current:       ${st.replicas || 0}`, `  Updated:       ${st.updatedReplicas || 0}`, `  Ready:         ${st.readyReplicas || 0}`, `  Available:     ${st.availableReplicas || 0}`, "");
    const rows = [[`⟳ ${ro.metadata.name}`, "Rollout", `${RO_ICON[st.phase] || "◌"} ${st.phase || "Progressing"}`, E.age(W.now - ro.metadata.creationTimestamp), ""]];
    const ars = E.owned(c, "AnalysisRun", ro);
    rss.forEach((rs, i) => {
      const last = i === rss.length - 1, br = last ? "└──" : "├──", pre = last ? "   " : "│  ", r = rs.metadata.annotations[RO_REV];
      const mine = ars.filter(a => (a.metadata.annotations || {})[RO_REV] === r);
      rows.push([`${br}# revision:${r}`, "", "", "", ""]);
      const items = [];
      const pods = E.owned(c, "Pod", rs);
      const info = rs === stableRs ? "stable" : rs === canRs ? "canary" : "";
      items.push({ name: `⧉ ${rs.metadata.name}`, kind: "ReplicaSet", status: rs.spec.replicas === 0 && !pods.length ? "• ScaledDown" : (rsAvail(rs) >= rs.spec.replicas ? "✔ Healthy" : "◌ Progressing"), age: E.age(W.now - rs.metadata.creationTimestamp), info, pods });
      mine.forEach(a => { const mr = (a.status || {}).metricResults || []; items.push({ name: `α ${a.metadata.name}`, kind: "AnalysisRun", status: `${RO_ICON[(a.status || {}).phase] || "◌"} ${(a.status || {}).phase || "Running"}`, age: E.age(W.now - a.metadata.creationTimestamp), info: [mr.reduce((x, m) => x + (m.successful || 0), 0) ? `✔ ${mr.reduce((x, m) => x + (m.successful || 0), 0)}` : "", mr.reduce((x, m) => x + (m.failed || 0), 0) ? `✖ ${mr.reduce((x, m) => x + (m.failed || 0), 0)}` : ""].filter(Boolean).join(","), pods: [] }); });
      items.forEach((it, j) => {
        const l2 = j === items.length - 1, b2 = l2 ? "└──" : "├──", p2 = l2 ? "   " : "│  ";
        rows.push([`${pre}${b2}${it.name}`, it.kind, it.status, it.age, it.info]);
        it.pods.forEach((p, k) => { const l3 = k === it.pods.length - 1; rows.push([`${pre}${p2}${l3 ? "└──" : "├──"}□ ${p.metadata.name}`, "Pod", `${E.podReady(p) ? "✔" : /BackOff|Err|OOM/.test(E.podStatus(p)) ? "✖" : "◌"} ${E.podStatus(p)}`, E.age(W.now - p.metadata.creationTimestamp), `ready:${E.podReadyStr(p)}${E.restarts(p) ? ",restarts:" + E.restarts(p) : ""}`]); });
      });
    });
    return L.join("\n") + E.table(["NAME", "KIND", "STATUS", "AGE", "INFO"], rows);
  }
  function rolloutsCli(argv, ctx) {
    const W = ctx.W, c = E.cluster(W), a = argv.slice(3);
    const { _, f } = E.flags(a, ["n", "namespace", "to-revision", "timeout", "context"]);
    const ns = f.$one("n", "namespace") || E.nsOf(W), sub = _[0];
    if (!sub || sub === "--help") return "Argo Rollouts plugin\n\nUsage:\n  kubectl argo rollouts COMMAND [flags]\n\nAvailable Commands:\n  abort       Abort a rollout\n  dashboard   Start UI dashboard\n  get         Get details about rollouts and experiments\n  list        List rollouts or experiments\n  pause       Pause a rollout\n  promote     Promote a rollout\n  retry       Retry a rollout or experiment\n  set         Update various values on resources\n  status      Show the status of a rollout\n  undo        Undo a rollout\n  version     Print version";
    if (sub === "version") return "kubectl-argo-rollouts: v1.7.2+59e5bd3\n  BuildDate: 2024-08-13T18:25:53Z\n  GitCommit: 59e5bd385c031600f86075beb9d77620f8d7915e\n  GitTreeState: clean\n  GoVersion: go1.21.13\n  Compiler: gc\n  Platform: linux/amd64";
    if (sub === "dashboard") return "INFO[0000] Argo Rollouts Dashboard is now available at http://localhost:3100/rollouts\n(in this simulator there is no browser: kubectl argo rollouts get rollout <name> --watch shows the same tree)";
    if (!c) return err("error: no cluster in this lab");
    if (sub === "list") { const ros = E.list(c, "Rollout", f.A || f["all-namespaces"] ? null : ns); if (!ros.length) return `No resources found in ${ns} namespace.`; return E.table(["NAME", "STRATEGY", "STATUS", "STEP", "SET-WEIGHT", "READY", "DESIRED", "UP-TO-DATE", "AVAILABLE"], ros.map(r => { const s = r.status || {}; return [r.metadata.name, "Canary", s.phase || "Progressing", `${s.abort ? 0 : Math.min(s.currentStepIndex || 0, roSteps(r).length)}/${roSteps(r).length}`, s.abort ? 0 : (s.setWeight == null ? 100 : s.currentPodHash === s.stableRS ? 100 : s.setWeight), `${s.readyReplicas || 0}/${roWant(r)}`, roWant(r), s.updatedReplicas || 0, s.availableReplicas || 0]; })); }
    let kind = sub === "get" || sub === "retry" || sub === "set" ? _[1] : null, name = sub === "get" || sub === "retry" ? _[2] : sub === "set" ? _[2] : _[1];
    if ((sub === "get" || sub === "retry") && !/^(rollouts?|ro)$/.test(kind || "")) return err(`Error: unknown command "${kind || ""}" for "kubectl-argo-rollouts ${sub}"`);
    if (sub === "set" && kind !== "image") return err(`Error: unknown command "${kind || ""}" for "kubectl-argo-rollouts set"`);
    if (!name) return err(`Error: accepts 1 arg(s), received 0`);
    const ro = E.find(c, "Rollout", name, ns); if (!ro) return err(`Error: rollouts.argoproj.io "${name}" not found`);
    const st = ro.status = ro.status || {}, ticks = (sec) => { for (let t = 0; t < sec; t += 3) ctx.session.tick(3); };
    switch (sub) {
      case "get": {
        if (f.watch || f.w) { let calm = 0; for (let t = 0; t < 120 && calm < 2; t += 5) { ctx.session.tick(5); if ((ro.status || {}).phase !== "Progressing") calm++; else calm = 0; } }
        return roTree(W, c, ro);
      }
      case "status": { if (f.watch || f.w) { const tmo = durSec(f.timeout || "120s"); for (let t = 0; t < tmo && st.phase === "Progressing"; t += 5) ctx.session.tick(5); } return st.phase === "Degraded" ? err(`Degraded - ${st.message}`) : st.phase === "Paused" ? `Paused - ${st.message}` : st.phase === "Healthy" ? "Healthy" : `Progressing - ${st.message || "more replicas need to be updated"}`; }
      case "set": {
        const pair = _[3] || ""; const i = pair.indexOf("="); if (i < 1) return err("Error: invalid image update: expected <container>=<image>");
        const cn = pair.slice(0, i), img = pair.slice(i + 1), cts = E.get(ro, "spec.template.spec.containers") || [];
        const ct = cn === "*" ? cts[0] : cts.find(x => x.name === cn); if (!ct) return err(`Error: unable to find container named "${cn}"`);
        cts.forEach(x => { if (cn === "*" || x.name === cn) x.image = img; }); ro.metadata.generation = (ro.metadata.generation || 1) + 1; E.onApply && E.onApply(W, c, ro);
        ctx.session.tick(3); return `rollout "${name}" image updated`;
      }
      case "promote": {
        if (st.abort) return err(`Error: rollout "${name}" is aborted: use 'kubectl argo rollouts retry rollout ${name}' first`);
        if (st.currentPodHash === st.stableRS) return `rollout '${name}' promoted`;
        if (f.full) st.currentStepIndex = roSteps(ro).length; else if (st.pauseStart != null) { st.pauseStart = null; st.pauseConditions = null; st.currentStepIndex = (st.currentStepIndex || 0) + 1; } else st.currentStepIndex = (st.currentStepIndex || 0) + 1;
        ro.spec.paused = false; ctx.session.tick(3); return `rollout '${name}' promoted`;
      }
      case "abort": if (st.currentPodHash === st.stableRS) return `rollout '${name}' aborted`; st.abort = true; st.abortMsg = ""; E.event(W, c, ro, "Warning", "RolloutAborted", "Rollout aborted update", "rollouts-controller"); ctx.session.tick(3); return `rollout '${name}' aborted`;
      case "retry": if (!st.abort) return `rollout '${name}' restarted`; st.abort = false; delete st.abortMsg; st.currentStepIndex = 0; st.pauseStart = null; E.owned(c, "AnalysisRun", ro).filter(x => x.metadata.labels[RO_HASH] === st.currentPodHash).forEach(x => E.del(c, x)); ctx.session.tick(3); return `rollout '${name}' restarted`;
      case "pause": ro.spec.paused = true; return `rollout '${name}' paused`;
      case "undo": {
        const rss = roRSs(c, ro), cur = rss.find(r => r.metadata.labels[RO_HASH] === st.currentPodHash);
        const target = f["to-revision"] ? rss.find(r => r.metadata.annotations[RO_REV] === String(f["to-revision"])) : rss.filter(r => r !== cur)[0];
        if (!target) return err(`error: unable to find specified revision ${f["to-revision"] || ""} in history`);
        const tpl = E.clone(target.spec.template); delete tpl.metadata.labels[RO_HASH];
        ro.spec.template = tpl; ro.metadata.generation = (ro.metadata.generation || 1) + 1; ctx.session.tick(3);
        return `rollout '${name}' undo`;
      }
    }
    return err(`Error: unknown command "${sub}" for "kubectl-argo-rollouts"`);
  }
  { // kubectl argo rollouts ..., plus real columns for kubectl get rollout / analysisrun
    const baseK = C.kubectl;
    C.kubectl = C.k = function (argv, ctx) {
      if (argv[1] === "argo" && argv[2] === "rollouts") return rolloutsCli(argv, ctx);
      if (argv[1] === "argo") return err('Error: unknown command "' + (argv[2] || "") + '" for "kubectl argo"\nDid you mean: kubectl argo rollouts');
      const a = argv.slice(1), RO = /^(ro|rollouts?)(\.argoproj\.io)?$/, AR = /^(ar|analysisruns?)(\.argoproj\.io)?$/;
      if (a[0] === "get" && (RO.test(a[1] || "") || AR.test(a[1] || ""))) {
        const W = ctx.W, c = E.cluster(W), { _, f } = E.flags(a.slice(1), ["n", "namespace", "o", "output", "l", "context"]);
        if (c && !f.o && !f.output && !f.context) {
          const ns = f.$one("n", "namespace") || E.nsOf(W), isRo = RO.test(a[1]);
          let xs = E.list(c, isRo ? "Rollout" : "AnalysisRun", ns); if (_[1]) xs = xs.filter(x => x.metadata.name === _[1]);
          if (!xs.length) return _[1] ? err(`Error from server (NotFound): ${isRo ? "rollouts" : "analysisruns"}.argoproj.io "${_[1]}" not found`) : `No resources found in ${ns} namespace.`;
          if (isRo) return E.table(["NAME", "DESIRED", "CURRENT", "UP-TO-DATE", "AVAILABLE", "AGE"], xs.map(r => { const s = r.status || {}; return [r.metadata.name, roWant(r), s.replicas || 0, s.updatedReplicas || 0, s.availableReplicas || 0, E.age(W.now - r.metadata.creationTimestamp)]; }));
          return E.table(["NAME", "STATUS", "AGE"], xs.map(r => [r.metadata.name, (r.status || {}).phase || "Pending", E.age(W.now - r.metadata.creationTimestamp)]));
        }
      }
      return baseK(argv, ctx);
    };
  }
  (E.describeExt = E.describeExt || {}).AnalysisRun = (W, c, ar) => { const st = ar.status || {}; const L = ["Status:", `  Phase:     ${st.phase || "Pending"}`]; if (st.message) L.push(`  Message:   ${st.message}`); L.push("  Metric Results:"); (st.metricResults || []).forEach(m => { L.push(`    Name:        ${m.name}`, `    Phase:       ${m.phase}`, `    Count:       ${m.count}`, `    Successful:  ${m.successful || 0}`, `    Failed:      ${m.failed || 0}`, "    Measurements:"); m.measurements.forEach(x => L.push(`      Phase:  ${x.phase}   Value:  ${x.value}   Started At:  ${x.startedAt}`)); }); const q = E.get(ar, "spec.metrics.0.provider.prometheus.query"); if (q) L.push("Spec:", `  Query:  ${String(q).replace(/\n+$/, "").replace(/\n/g, "\n          ")}`, `  Success Condition:  ${E.get(ar, "spec.metrics.0.successCondition") || ""}`); return L.join("\n"); };
  E.describeExt.Rollout = (W, c, ro) => { const st = ro.status || {}; return [`Status:`, `  Phase:               ${st.phase}`, `  Message:             ${st.message || ""}`, `  Current Step Index:  ${st.currentStepIndex}`, `  Stable RS:           ${st.stableRS}`, `  Current Pod Hash:    ${st.currentPodHash}`, `  Abort:               ${!!st.abort}`].join("\n"); };

  // =====================================================================
  // A minimal HorizontalPodAutoscaler (so "HPA vs replicas in Git" is real). Load comes from W.hpaLoad["ns/deploy"] = millicores.
  // =====================================================================
  E.k8sHooks.push(function hpaSim(W, c) {
    E.list(c, "HorizontalPodAutoscaler").forEach(h => {
      const s = h._sim = h._sim || { last: -999, lastUp: -999 };
      if (W.now - s.last < 15) return; s.last = W.now;
      const ref = h.spec.scaleTargetRef || {}, d = E.find(c, ref.kind || "Deployment", ref.name, h.metadata.namespace); if (!d) return;
      const metric = ((h.spec.metrics || [])[0] || {}).resource || {}, tgt = E.get(metric, "target.averageUtilization") || 80;
      const req = E.cpu(E.get(d, "spec.template.spec.containers.0.resources.requests.cpu") || "100m") || 100, cur = d.spec.replicas == null ? 1 : d.spec.replicas;
      const load = (W.hpaLoad || {})[`${h.metadata.namespace}/${ref.name}`];
      if (load == null) { h.status = { currentReplicas: cur, desiredReplicas: cur, currentMetrics: null }; return; }
      const util = Math.round(load / (Math.max(1, cur) * req) * 100);
      const want = Math.max(h.spec.minReplicas || 1, Math.min(h.spec.maxReplicas || 10, Math.ceil(load / (req * tgt / 100))));
      h.status = { currentReplicas: cur, desiredReplicas: want, currentMetrics: [{ type: "Resource", resource: { name: "cpu", current: { averageUtilization: util } } }] };
      if (want === cur || (want < cur && W.now - s.lastUp < 300)) return; // scale-down waits for the 5 min stabilization window
      if (want > cur) s.lastUp = W.now;
      d.spec.replicas = want; d.metadata.generation++;
      E.event(W, c, h, "Normal", "SuccessfulRescale", `New size: ${want}; reason: cpu resource utilization (percentage of request) ${want > cur ? "above" : "below"} target`, "horizontal-pod-autoscaler");
      const app = managedBy(c, d); if (app) { const sm = simOf(app); sm.drift.push({ at: W.now, kind: d.kind, name: d.metadata.name, how: "HPA" }); if (sm.drift.length > 8) sm.drift.shift(); }
    });
  });
  { // kubectl get hpa: the real columns (the core table only has NAME and AGE for this kind)
    const baseK = C.kubectl;
    C.kubectl = C.k = function (argv, ctx) {
      const a = argv.slice(1), HPA = /^(hpa|horizontalpodautoscalers?)(\.autoscaling)?$/;
      // kubectl get hpa,deploy: one table per kind, names prefixed with kind.group like real kubectl
      if (a[0] === "get" && /,/.test(a[1] || "") && a[1].split(",").some(k => HPA.test(k))) {
        const parts = a[1].split(",").filter(Boolean), outs = [];
        for (const k of parts) {
          const r = C.kubectl([argv[0], "get", k].concat(a.slice(2)), ctx), o = typeof r === "string" ? { out: r } : r;
          if (o.err) return o;
          if (!o.out || /^No resources found/.test(o.out)) continue;
          const PRE = { hpa: "horizontalpodautoscaler.autoscaling/", deploy: "deployment.apps/", po: "pod/", svc: "service/", rs: "replicaset.apps/", cm: "configmap/", ns: "namespace/", secret: "secret/" };
          const kk = HPA.test(k) ? "hpa" : /^deploy(ments?)?$/.test(k) ? "deploy" : /^(po|pods?)$/.test(k) ? "po" : /^(svc|services?)$/.test(k) ? "svc" : /^(rs|replicasets?)$/.test(k) ? "rs" : /^(cm|configmaps?)$/.test(k) ? "cm" : /^(ns|namespaces?)$/.test(k) ? "ns" : /^secrets?$/.test(k) ? "secret" : "";
          const pre = PRE[kk] || null;
          if (!pre) { outs.push(o.out); continue; }
          const rows = o.out.split("\n").filter(Boolean).map(l => l.trim().split(/\s{2,}/)), ni = rows[0].indexOf("NAME");
          outs.push(E.table(rows[0], rows.slice(1).map(r => r.map((v, i) => i === ni ? pre + v : v))));
        }
        const ff = E.flags(a.slice(2), ["n", "namespace", "o", "output", "l", "context"]).f;
        return outs.length ? outs.join("\n\n") : (ff.A || ff["all-namespaces"]) ? "No resources found" : `No resources found in ${ff.$one("n", "namespace") || E.nsOf(ctx.W)} namespace.`;
      }
      if (a[0] === "get" && HPA.test(a[1] || "")) {
        const { _, f } = E.flags(a.slice(1), ["n", "namespace", "o", "output", "l", "context"]);
        const W = ctx.W, c = E.cluster(W);
        if (c && !f.o && !f.output && !f.context) {
          const ns = f.$one("n", "namespace") || E.nsOf(W), allNs = f.A || f["all-namespaces"];
          if (f.w || f.watch) ctx.session.tick(15);
          let hs = E.list(c, "HorizontalPodAutoscaler", allNs ? null : ns); if (_[1]) hs = hs.filter(h => h.metadata.name === _[1]);
          if (!hs.length) return _[1] ? err(`Error from server (NotFound): horizontalpodautoscalers.autoscaling "${_[1]}" not found`) : `No resources found in ${ns} namespace.`;
          return E.table((allNs ? ["NAMESPACE"] : []).concat(["NAME", "REFERENCE", "TARGETS", "MINPODS", "MAXPODS", "REPLICAS", "AGE"]), hs.map(h => { const st = h.status || {}, m = (st.currentMetrics || [])[0], tg = E.get(h, "spec.metrics.0.resource.target.averageUtilization") || 80; return (allNs ? [h.metadata.namespace] : []).concat([h.metadata.name, `${(h.spec.scaleTargetRef || {}).kind}/${(h.spec.scaleTargetRef || {}).name}`, `cpu: ${m ? m.resource.current.averageUtilization + "%" : "<unknown>"}/${tg}%`, h.spec.minReplicas || 1, h.spec.maxReplicas, st.currentReplicas != null ? st.currentReplicas : 0, E.age(W.now - h.metadata.creationTimestamp)]); }));
        }
      }
      return baseK(argv, ctx);
    };
  }
  E.describeExt = E.describeExt || {};
  E.describeExt.HorizontalPodAutoscaler = (W, c, h) => { const st = h.status || {}, m = (st.currentMetrics || [])[0], tg = E.get(h, "spec.metrics.0.resource.target.averageUtilization") || 80; return [`Reference:                                             ${(h.spec.scaleTargetRef || {}).kind}/${(h.spec.scaleTargetRef || {}).name}`, "Metrics:                                               ( current / target )", `  resource cpu on pods  (as a percentage of request):  ${m ? m.resource.current.averageUtilization + "%" : "<unknown>"} / ${tg}%`, `Min replicas:                                          ${h.spec.minReplicas || 1}`, `Max replicas:                                          ${h.spec.maxReplicas}`, `Deployment pods:                                       ${st.currentReplicas || 0} current / ${st.desiredReplicas || 0} desired`].join("\n"); };
  E.describeExt.Application = (W, c, app) => { const s = simOf(app); return ["Spec:", E.yaml.dump(app.spec, 2).replace(/\n$/, ""), "Status:", `  Sync:    ${s.sync} (${(s.target || "").slice(0, 7)})`, `  Health:  ${s.health}`].join("\n"); };

  // =====================================================================
  // JOBS: a small Job controller (migrations, backups, hooks). Lab images say what a Job's container does:
  //   profile.job = { sec: seconds until it exits (Infinity = hangs), fail: "message" | (W) => message|null, logs: [...], onDone: (W) => {} }
  // A container that crashes the normal way (missing env, crashIf) counts as a failed attempt too.
  // =====================================================================
  function finishJobPod(W, c, p, ok, lines) {
    const cs = p.status.containerStatuses[0], s = p._sim;
    s.stage = "done"; s.jobDone = true; if (lines && lines.length) s.logs.push(...lines);
    cs.ready = false; cs.state = { terminated: { reason: ok ? "Completed" : "Error", exitCode: ok ? 0 : 1, startedAt: cs.state.running ? cs.state.running.startedAt : E.iso(W), finishedAt: E.iso(W) } };
    p.status.phase = ok ? "Succeeded" : "Failed";
    (p.status.conditions || []).forEach(x => { if (x.type === "Ready" || x.type === "ContainersReady") x.status = "False"; });
  }
  // the container side runs for every Job pod with a lab "job" profile, even if another plugin owns the Job controller
  function jobPods(W, c) {
    E.list(c, "Pod").forEach(p => {
      const s = p._sim; if (!s || s.jobDone || s.stage !== "running" || !(p.metadata.ownerReferences || []).some(r => r.kind === "Job")) return;
      const cs = p.status.containerStatuses[0], prof = E.imageProfile(W, p.spec.containers[0].image) || {}, jp = prof.job;
      if (cs.restartCount > 0 || (cs.state.waiting && cs.state.waiting.reason === "CrashLoopBackOff")) { finishJobPod(W, c, p, false, []); return; }
      if (!jp || !cs.state.running) return;
      if (W.now - cs.state.running.at < (jp.sec == null ? 3 : jp.sec)) return;
      const f = typeof jp.fail === "function" ? jp.fail(W, p) : jp.fail;
      if (f) { finishJobPod(W, c, p, false, String(f).split("\n")); return; }
      finishJobPod(W, c, p, true, jp.logs || []); if (jp.onDone) jp.onDone(W, p);
    });
  }
  function jobTick(W, c, j) {
    const st = j.status = j.status || {}, sp = j.spec || {}, lim = sp.backoffLimit == null ? 6 : sp.backoffLimit;
    if (jobState(j) !== "Running") return;
    if (!st.startTime) { st.startTime = E.iso(W); j._jsim = { start: W.now, next: 0 }; }
    const js = j._jsim = j._jsim || { start: W.now, next: 0 };
    const pods = E.owned(c, "Pod", j).filter(p => !p.metadata.deletionTimestamp);
    const ok = pods.filter(p => p.status.phase === "Succeeded").length, bad = pods.filter(p => p.status.phase === "Failed").length, active = pods.length - ok - bad;
    Object.assign(st, { active: active || undefined, succeeded: ok || undefined, failed: bad || undefined, ready: pods.filter(E.podReady).length });
    if (ok >= (sp.completions || 1)) {
      st.completionTime = E.iso(W); st.conditions = [{ type: "SuccessCriteriaMet", status: "True", reason: "CompletionsReached" }, { type: "Complete", status: "True", reason: "CompletionsReached", message: "Reached expected number of succeeded pods" }]; delete st.active;
      E.event(W, c, j, "Normal", "Completed", "Job completed", "job-controller"); return;
    }
    if (bad > lim) {
      st.conditions = [{ type: "FailureTarget", status: "True", reason: "BackoffLimitExceeded" }, { type: "Failed", status: "True", reason: "BackoffLimitExceeded", message: "Job has reached the specified backoff limit" }]; delete st.active;
      E.event(W, c, j, "Warning", "BackoffLimitExceeded", "Job has reached the specified backoff limit", "job-controller"); return;
    }
    if (active === 0 && W.now >= js.next) {
      const tpl = E.clone(sp.template || {}), p = { apiVersion: "v1", kind: "Pod", metadata: Object.assign({}, tpl.metadata || {}), spec: tpl.spec || { containers: [] } };
      p.metadata.name = j.metadata.name + "-" + E.suffix(W, 5); p.metadata.namespace = j.metadata.namespace;
      p.metadata.labels = Object.assign({}, p.metadata.labels || {}, { "batch.kubernetes.io/job-name": j.metadata.name, "job-name": j.metadata.name, "batch.kubernetes.io/controller-uid": j.metadata.uid, "controller-uid": j.metadata.uid });
      p.metadata.ownerReferences = [{ apiVersion: "batch/v1", kind: "Job", name: j.metadata.name, uid: j.metadata.uid, controller: true }];
      p.spec.restartPolicy = p.spec.restartPolicy || "Never";
      E.put(W, c, p); E.event(W, c, j, "Normal", "SuccessfulCreate", `Created pod: ${p.metadata.name}`, "job-controller");
      js.next = W.now + (bad ? 10 * Math.pow(2, bad - 1) : 0);
    } else if (active === 0 && bad && js.next === 0) js.next = W.now + 10;
  }
  E.k8sHooks.push(function jobController(W, c) {
    jobPods(W, c);
    if (!nativeJobs) E.list(c, "Job").forEach(j => jobTick(W, c, j));
  });
  { // kubectl: jobs table, logs job/<name>, describe job (only when this plugin owns Jobs)
    const baseK = C.kubectl;
    C.kubectl = C.k = function (argv, ctx) {
      const a = argv.slice(1);
      if (!nativeJobs && a[0] === "logs" && a.some(x => /^jobs?(\.batch)?\//.test(x))) {
        const W = ctx.W, c = E.cluster(W), { f } = E.flags(a.slice(1), ["n", "namespace", "c", "container", "tail"]), ns = f.$one("n", "namespace") || E.nsOf(W);
        const ref = a.find(x => /^jobs?(\.batch)?\//.test(x)), jn = ref.split("/")[1], j = c && E.find(c, "Job", jn, ns);
        if (!j) return err(`Error from server (NotFound): jobs.batch "${jn}" not found`);
        const pods = E.owned(c, "Pod", j).sort((x, y) => y.metadata.creationTimestamp - x.metadata.creationTimestamp);
        if (!pods.length) return err(`error: timed out waiting for the condition`);
        return baseK(argv.map(x => x === ref ? pods[0].metadata.name : x), ctx);
      }
      if (!nativeJobs && a[0] === "get" && /,/.test(a[1] || "") && a[1].split(",").some(k => /^(jobs?|jobs?\.batch)$/.test(k))) {
        const outs = [], PRE = { job: "job.batch/", deploy: "deployment.apps/", po: "pod/", svc: "service/", rs: "replicaset.apps/", cm: "configmap/" };
        for (const k of a[1].split(",").filter(Boolean)) {
          const r = C.kubectl([argv[0], "get", k].concat(a.slice(2)), ctx), o = typeof r === "string" ? { out: r } : r;
          if (o.err) return o; if (!o.out || /^No resources found/.test(o.out)) continue;
          const kk = /^jobs?(\.batch)?$/.test(k) ? "job" : /^deploy(ments?)?$/.test(k) ? "deploy" : /^(po|pods?)$/.test(k) ? "po" : /^(svc|services?)$/.test(k) ? "svc" : /^(rs|replicasets?)$/.test(k) ? "rs" : /^(cm|configmaps?)$/.test(k) ? "cm" : "";
          const rows = o.out.split("\n").filter(Boolean).map(l => l.trim().split(/\s{2,}/)), ni = rows[0].indexOf("NAME");
          outs.push(PRE[kk] && ni >= 0 ? E.table(rows[0], rows.slice(1).map(r => r.map((v, i) => i === ni ? PRE[kk] + v : v))) : o.out);
        }
        const ff = E.flags(a.slice(2), ["n", "namespace", "o", "output", "l", "context"]).f;
        return outs.length ? outs.join("\n\n") : `No resources found in ${ff.$one("n", "namespace") || E.nsOf(ctx.W)} namespace.`;
      }
      if (!nativeJobs && a[0] === "get" && /^(jobs?|jobs?\.batch)$/.test(a[1] || "")) {
        const W = ctx.W, c = E.cluster(W), { _, f } = E.flags(a.slice(1), ["n", "namespace", "o", "output", "l", "context"]);
        if (c && !f.o && !f.output && !f.context && !f.l) {
          const ns = f.$one("n", "namespace") || E.nsOf(W), allNs = f.A || f["all-namespaces"];
          if (f.w || f.watch) ctx.session.tick(15);
          let js = E.list(c, "Job", allNs ? null : ns); if (_[1]) js = js.filter(j => j.metadata.name === _[1]);
          if (!js.length) return _[1] ? err(`Error from server (NotFound): jobs.batch "${_[1]}" not found`) : `No resources found in ${ns} namespace.`;
          return E.table((allNs ? ["NAMESPACE"] : []).concat(["NAME", "STATUS", "COMPLETIONS", "DURATION", "AGE"]), js.map(j => { const s = jobState(j), st = j.status || {}, js0 = (j._jsim || {}).start == null ? j.metadata.creationTimestamp : j._jsim.start; const end = st.completionTime ? (Date.parse(st.completionTime) - W.startWall) / 1000 : W.now; return (allNs ? [j.metadata.namespace] : []).concat([j.metadata.name, s, `${st.succeeded || 0}/${(j.spec || {}).completions || 1}`, E.age(Math.max(0, Math.round(end - js0))), E.age(W.now - j.metadata.creationTimestamp)]); }));
        }
      }
      return baseK(argv, ctx);
    };
  }
  E.describeExt = E.describeExt || {};
  if (!nativeJobs) E.describeExt.Job = (W, c, j) => { const st = j.status || {}; const pods = E.owned(c, "Pod", j); return [`Parallelism:      1`, `Completions:      ${(j.spec || {}).completions || 1}`, `Backoff Limit:    ${(j.spec || {}).backoffLimit == null ? 6 : j.spec.backoffLimit}`, `Start Time:       ${st.startTime ? new Date(Date.parse(st.startTime)).toUTCString() : "<unset>"}`, `Pods Statuses:    ${pods.filter(p => !/Succeeded|Failed/.test(p.status.phase)).length} Active / ${pods.filter(p => p.status.phase === "Succeeded").length} Succeeded / ${pods.filter(p => p.status.phase === "Failed").length} Failed`, "Pod Template:", `  Containers:`, ...(E.get(j, "spec.template.spec.containers") || []).map(ct => `   ${ct.name}:\n    Image:      ${ct.image}`), (st.conditions || []).filter(x => x.type === "Complete" || x.type === "Failed").map(x => `Conditions:\n  Type    Status  Reason\n  ${x.type}  True    ${x.reason}`)[0] || ""].filter(Boolean).join("\n"); };

  // =====================================================================
  // Teacher's notes: shown once, the first time a command is used
  // =====================================================================
  const N = (key, en, he) => ({ key, en, he });
  // these come first: they react to the situation, not just the command
  E.explain.unshift(function (argv, W) {
    if ((argv[0] === "kubectl" || argv[0] === "k") && /^(scale|edit|patch|set|apply|delete|rollout)$/.test(argv[1] || "") && W.argo && W.argo.lastDrift && W.now - W.argo.lastDrift.at < 8 && W.argo.lastDrift.how !== "argocd app set") {
      return W.argo.lastDrift.selfHeal
        ? N("drift-heal", `You just changed something Argo CD manages (app <b>${W.argo.lastDrift.app}</b>), and that app has <b>selfHeal</b> on. Argo CD watches the cluster too, not only Git: in about 5 s it will notice the difference and put back what Git says. Run <code>argocd app get ${W.argo.lastDrift.app}</code> twice, a few seconds apart, and watch.`, `שינית משהו ש-Argo CD מנהל (ה-app <b>${W.argo.lastDrift.app}</b>), ול-app הזה <b>selfHeal</b> פועל. Argo CD מסתכל גם על ה-cluster, לא רק על Git: בתוך כ-5 שניות הוא יזהה את ההבדל ויחזיר את מה שכתוב ב-Git. הרץ <code>argocd app get ${W.argo.lastDrift.app}</code> פעמיים, בהפרש של כמה שניות, ותסתכל.`)
        : N("drift-noheal", `You just changed something Argo CD manages (app <b>${W.argo.lastDrift.app}</b>). selfHeal is off, so Argo CD will only report it: the app becomes <b>OutOfSync</b> and stays that way until someone syncs. The cluster now disagrees with Git, and Git will win on the next sync.`, `שינית משהו ש-Argo CD מנהל (ה-app <b>${W.argo.lastDrift.app}</b>). selfHeal כבוי, אז Argo CD רק ידווח: ה-app יהפוך ל-<b>OutOfSync</b> וישאר כך עד שמישהו יעשה sync. עכשיו ה-cluster לא מסכים עם Git, ו-Git ינצח ב-sync הבא.`);
    }
  });
  E.explain.push(function (argv, W) {
    const a0 = argv[0], a1 = argv[1], rest = argv.slice(2).join(" ");
    if (a0 === "git") {
      if (a1 === "status") return N("git-status", "<b>git status</b> compares three places: the last commit (HEAD), the <b>staging area</b> (what the next commit will contain) and your files on disk. It does not talk to the server: \"up to date with 'origin/main'\" means up to date with what you last <b>fetched</b>.", "<b>git status</b> משווה שלושה מקומות: ה-commit האחרון (HEAD), ה-<b>staging area</b> (מה שייכנס ל-commit הבא) והקבצים שלך בדיסק. הוא לא מדבר עם השרת: \"up to date with 'origin/main'\" אומר מעודכן לפי מה שעשית לו <b>fetch</b> בפעם האחרונה.");
      if (a1 === "add") return N("git-add", "<b>git add</b> copies the file, as it is right now, into the staging area. If you edit the file again after <code>add</code>, the new edit is not staged until you add again.", "<b>git add</b> מעתיק את הקובץ, כמו שהוא עכשיו, ל-staging area. אם תערוך את הקובץ שוב אחרי <code>add</code>, העריכה החדשה לא נכנסת עד שתעשה add שוב.");
      if (a1 === "commit") return N("git-commit", "A <b>commit</b> is a snapshot of the staging area with a message, an author and an id (the SHA). It exists only on your laptop until you push. Write the message for the person on call at 3 AM: what changed and why.", "<b>commit</b> הוא צילום של ה-staging area עם הודעה, כותב ומזהה (ה-SHA). הוא קיים רק על המחשב שלך עד שתעשה push. כתוב את ההודעה בשביל מי שיהיה on-call ב-3 בלילה: מה השתנה ולמה.");
      if (a1 === "push") return N("git-push", "<b>push</b> sends your commits to the server. In GitOps this is the real deploy button: Argo CD watches this branch on the server, not your laptop. No push, no deploy.", "<b>push</b> שולח את ה-commit-ים שלך לשרת. ב-GitOps זה כפתור ה-deploy האמיתי: Argo CD מסתכל על ה-branch הזה בשרת, לא על המחשב שלך. בלי push אין deploy.");
      if (a1 === "log") return N("git-log", "<b>git log</b> lists commits newest first. In a GitOps repo this is your deploy history: who changed what, when, and why. <code>--oneline</code> gives one line per commit.", "<b>git log</b> מציג commit-ים מהחדש לישן. ב-repo של GitOps זו היסטוריית ה-deploy שלך: מי שינה מה, מתי ולמה. <code>--oneline</code> נותן שורה אחת לכל commit.");
      if (a1 === "pull" || a1 === "fetch") return N("git-pull", "<b>fetch</b> downloads new commits from the server. <b>pull</b> = fetch + move your branch to include them. Always pull before you change a shared GitOps repo: someone (or a bot) may have pushed since.", "<b>fetch</b> מוריד commit-ים חדשים מהשרת. <b>pull</b> = fetch ועוד הזזה של ה-branch שלך כך שיכלול אותם. תמיד תעשה pull לפני שאתה משנה repo משותף של GitOps: אולי מישהו (או bot) עשה push בינתיים.");
      if (a1 === "show") return N("git-show", "<b>git show &lt;sha&gt;</b> prints one commit: its message and its diff. It is the fastest way to see what a bad deploy actually changed.", "<b>git show &lt;sha&gt;</b> מציג commit אחד: ההודעה וה-diff שלו. זו הדרך הכי מהירה לראות מה deploy רע באמת שינה.");
      if (a1 === "diff") return N("git-diff", "<b>git diff</b> shows what you changed but did not stage yet. <code>git diff --staged</code> shows what the next commit will contain. Read it before every commit to a production repo.", "<b>git diff</b> מראה מה שינית ועוד לא הכנסת ל-staging. <code>git diff --staged</code> מראה מה ייכנס ל-commit הבא. קרא אותו לפני כל commit ל-repo של production.");
      if (a1 === "revert") return N("git-revert", "<b>git revert</b> makes a <b>new</b> commit that undoes an old one. History stays honest, nobody's clone breaks, and in GitOps the new commit deploys the fix like any other change. That is why teams revert instead of rewriting main.", "<b>git revert</b> יוצר commit <b>חדש</b> שמבטל commit ישן. ההיסטוריה נשארת אמיתית, ה-clone של אף אחד לא נשבר, וב-GitOps ה-commit החדש עושה deploy לתיקון כמו כל שינוי אחר. לכן צוותים עושים revert במקום לשכתב את main.");
      if (a1 === "reset") return N("git-reset", "<b>git reset --hard</b> moves your branch and throws away local changes. Fine on your laptop. Never force-push the result to a shared branch: you would erase commits that other people and Argo CD already saw.", "<b>git reset --hard</b> מזיז את ה-branch וזורק שינויים מקומיים. בסדר על המחשב שלך. אף פעם אל תעשה force-push של התוצאה ל-branch משותף: תמחק commit-ים שאנשים אחרים ו-Argo CD כבר ראו.");
      if (a1 === "rm") return N("git-rm", "<b>git rm</b> deletes the file and stages the deletion in one step. After you commit and push, Git no longer has this resource: what Argo CD does with the live object depends on <b>prune</b>.", "<b>git rm</b> מוחק את הקובץ ומכניס את המחיקה ל-staging בצעד אחד. אחרי commit ו-push, ב-Git כבר אין את המשאב הזה: מה Argo CD יעשה עם האובייקט החי תלוי ב-<b>prune</b>.");
    }
    if (a0 === "helm") {
      const sub = a1 === "repo" || a1 === "get" || a1 === "show" || a1 === "search" ? a1 + " " + (argv[2] || "") : a1;
      if (sub === "repo add") return N("helm-repo", "A Helm repository is a web server with an <b>index.yaml</b> (the list of chart versions) and the chart files. <code>helm repo add</code> saves the URL and downloads the index. Nothing is installed yet.", "Helm repository הוא שרת web עם <b>index.yaml</b> (רשימת הגרסאות של ה-charts) והקבצים עצמם. <code>helm repo add</code> שומר את ה-URL ומוריד את ה-index. עוד לא הותקן כלום.");
      if (sub === "search repo") return N("helm-search", "Two versions per row: <b>CHART VERSION</b> is the package (templates and defaults), <b>APP VERSION</b> is the software inside. They move separately: a chart fix can ship the same app version.", "שתי גרסאות בכל שורה: <b>CHART VERSION</b> היא החבילה (templates וברירות מחדל), <b>APP VERSION</b> היא התוכנה שבפנים. הן זזות בנפרד: תיקון ב-chart יכול לצאת עם אותה גרסת אפליקציה.");
      if (sub === "show values") return N("helm-show-values", "<code>values.yaml</code> is the chart's menu: every knob you can turn, with its default. Read it before you install anything.", "<code>values.yaml</code> הוא התפריט של ה-chart: כל כפתור שאפשר לסובב, עם ברירת המחדל שלו. קרא אותו לפני שאתה מתקין משהו.");
      if (sub === "install") return N("helm-install", "<b>install</b> renders the templates with your values into plain YAML, sends it to the API server, and records a <b>release</b> (revision 1). Helm stores the release as a Secret in the namespace: try <code>kubectl get secrets -l owner=helm</code>. Without <code>--wait</code>, <b>deployed</b> only means the API server accepted the YAML, not that the pods work.", "<b>install</b> מרנדר את ה-templates עם ה-values שלך ל-YAML רגיל, שולח אותו ל-API server, ורושם <b>release</b> (revision 1). Helm שומר את ה-release כ-Secret ב-namespace: נסה <code>kubectl get secrets -l owner=helm</code>. בלי <code>--wait</code>, <b>deployed</b> אומר רק שה-API server קיבל את ה-YAML, לא שה-Pod-ים עובדים.");
      if (sub === "list" || sub === "ls") return N("helm-list", "<b>helm list</b> shows one row per release in the current namespace (<code>-A</code> for all). By default it hides releases stuck in <b>pending-*</b>: use <code>helm list -a</code> when something looks missing.", "<b>helm list</b> מציג שורה לכל release ב-namespace הנוכחי (<code>-A</code> לכולם). כברירת מחדל הוא מסתיר release-ים שנתקעו ב-<b>pending-*</b>: השתמש ב-<code>helm list -a</code> כשמשהו נראה חסר.");
      if (sub === "get values") return N("helm-get-values", "<b>USER-SUPPLIED VALUES</b> are only what you passed. <code>--all</code> shows the merged result: chart defaults plus your values. When you debug \"why is it 1 replica?\", look at <code>--all</code>.", "<b>USER-SUPPLIED VALUES</b> הם רק מה שאתה העברת. <code>--all</code> מציג את התוצאה הממוזגת: ברירות המחדל של ה-chart ועוד ה-values שלך. כשאתה מדבג \"למה יש רק replica אחד?\", תסתכל על <code>--all</code>.");
      if (sub === "upgrade" && /--reuse-values/.test(rest)) return N("helm-reuse", "<b>--reuse-values</b> starts from the last release's values and adds your new flags. The trap: it also keeps the <b>old chart's</b> defaults, so a value that a new chart version added is missing. Helm 3.14+ has <code>--reset-then-reuse-values</code> for that. Safest habit: keep every value in a file in Git and pass <code>-f</code> every time.", "<b>--reuse-values</b> מתחיל מה-values של ה-release האחרון ומוסיף את הדגלים החדשים שלך. המלכודת: הוא שומר גם את ברירות המחדל של ה-<b>chart הישן</b>, אז value שגרסה חדשה של ה-chart הוסיפה פשוט חסר. מ-Helm 3.14 יש <code>--reset-then-reuse-values</code> בשביל זה. ההרגל הכי בטוח: כל value בקובץ ב-Git, ו-<code>-f</code> בכל פעם.");
      if (sub === "upgrade") return N("helm-upgrade", "<b>upgrade</b> renders the chart again and makes a new revision. Watch the values: with no <code>-f</code>/<code>--set</code> at all, Helm reuses the last values. As soon as you pass any of them, it starts again from the chart defaults plus only what you passed now.", "<b>upgrade</b> מרנדר את ה-chart מחדש ויוצר revision חדש. שים לב ל-values: בלי שום <code>-f</code>/<code>--set</code>, Helm משתמש שוב ב-values האחרונים. ברגע שאתה מעביר אחד מהם, הוא מתחיל מחדש מברירות המחדל של ה-chart ועוד רק מה שהעברת עכשיו.");
      if (sub === "history" || sub === "hist") return N("helm-history", "Every install, upgrade and rollback is a revision. <b>superseded</b> = replaced by a newer one. <b>failed</b> = the change did not apply or did not become ready. The DESCRIPTION column often tells you why.", "כל install, upgrade ו-rollback הם revision. <b>superseded</b> = הוחלף בחדש יותר. <b>failed</b> = השינוי לא הוחל או לא הגיע ל-ready. עמודת DESCRIPTION לרוב אומרת למה.");
      if (sub === "rollback") return N("helm-rollback", "<b>rollback</b> doesn't go back in time. It takes the manifest of an old revision and deploys it as a <b>new</b> revision. Revision numbers only go up, so the history shows exactly what happened.", "<b>rollback</b> לא חוזר אחורה בזמן. הוא לוקח את ה-manifest של revision ישן ועושה לו deploy כ-revision <b>חדש</b>. מספרי ה-revision רק עולים, אז ההיסטוריה מראה בדיוק מה קרה.");
      if (sub === "template") return N("helm-template", "<b>helm template</b> renders locally and prints the YAML. Nothing touches the cluster. It shows exactly what would be applied, and it is what Argo CD runs for a Helm app.", "<b>helm template</b> מרנדר מקומית ומדפיס את ה-YAML. שום דבר לא נוגע ב-cluster. הוא מראה בדיוק מה יוחל, וזה מה ש-Argo CD מריץ בשביל app של Helm.");
      if (sub === "lint") return N("helm-lint", "<b>helm lint</b> renders the chart with its values and checks that the result is valid YAML. It does <b>not</b> check the Kubernetes schema: a string where a number belongs passes lint and fails at install.", "<b>helm lint</b> מרנדר את ה-chart עם ה-values ובודק שהתוצאה היא YAML תקין. הוא <b>לא</b> בודק את ה-schema של Kubernetes: string במקום שצריך מספר עובר lint ונכשל ב-install.");
      if ((sub === "upgrade" || sub === "install") && /--atomic|--rollback-on-failure|--wait/.test(rest)) return N("helm-wait", "<b>--wait</b> makes Helm wait until the Deployments are ready (up to <code>--timeout</code>, default 5m). <b>--atomic</b> adds: if it fails, roll back on its own. Helm 4 renamed it <code>--rollback-on-failure</code>.", "<b>--wait</b> גורם ל-Helm לחכות עד שה-Deployments מוכנים (עד <code>--timeout</code>, ברירת מחדל 5m). <b>--atomic</b> מוסיף: אם זה נכשל, תעשה rollback לבד. ב-Helm 4 קוראים לו <code>--rollback-on-failure</code>.");
      if (sub === "status") return N("helm-status", "<b>helm status</b> shows the newest revision of the release and the chart's NOTES. It reports what Helm recorded, not live pod health: check pods with kubectl.", "<b>helm status</b> מציג את ה-revision החדש ביותר של ה-release ואת ה-NOTES של ה-chart. הוא מדווח מה ש-Helm רשם, לא את המצב החי של ה-Pod-ים: את זה בודקים עם kubectl.");
    }
    if (a0 === "argocd") {
      const sub = a1 === "app" ? argv[2] : a1;
      if (sub === "get" && /--refresh|--hard-refresh/.test(argv.join(" "))) return N("argo-refresh", "Argo CD polls Git every <b>3 minutes</b> by default (<code>timeout.reconciliation: 180s</code>). This lab polls every 20 s so you don't wait. <code>--refresh</code> asks it to look at Git now; in production a Git <b>webhook</b> does the same on every push.", "Argo CD בודק את Git כל <b>3 דקות</b> כברירת מחדל (<code>timeout.reconciliation: 180s</code>). במעבדה הזאת הוא בודק כל 20 שניות כדי שלא תחכה. <code>--refresh</code> מבקש ממנו להסתכל על Git עכשיו; ב-production <b>webhook</b> של Git עושה את זה בכל push.");
      if (sub === "get" || sub === "list") return N("argo-get", "Read two different answers. <b>Sync status</b>: does the cluster match Git? <b>Health</b>: does it actually work? <b>Synced + Degraded</b> means Argo CD applied Git faithfully, and Git is wrong.", "קרא שתי תשובות שונות. <b>Sync status</b>: האם ה-cluster תואם ל-Git? <b>Health</b>: האם זה באמת עובד? <b>Synced + Degraded</b> אומר ש-Argo CD החיל את Git בדיוק, ו-Git הוא זה שטועה.");
      if (sub === "sync") return N("argo-sync", "<b>sync</b> applies what Git says, now. <code>--prune</code> also deletes live resources that were removed from Git. Auto-sync does the same on its own when a new commit arrives.", "<b>sync</b> מחיל עכשיו את מה ש-Git אומר. <code>--prune</code> גם מוחק משאבים חיים שהוסרו מ-Git. auto-sync עושה את אותו הדבר לבד כשמגיע commit חדש.");
      if (sub === "diff") return N("argo-diff", "<b>argocd app diff</b> compares live objects with Git (only the fields Git sets). <code>&lt;</code> lines are live, <code>&gt;</code> lines are what Git wants. It's the first thing to run when an app is OutOfSync.", "<b>argocd app diff</b> משווה את האובייקטים החיים ל-Git (רק השדות ש-Git מגדיר). שורות <code>&lt;</code> הן החי, שורות <code>&gt;</code> הן מה ש-Git רוצה. זה הדבר הראשון להריץ כש-app הוא OutOfSync.");
      if (sub === "history") return N("argo-history", "Each successful sync is a history entry with the Git commit it deployed. This is the list <code>argocd app rollback</code> chooses from.", "כל sync מוצלח הוא שורה בהיסטוריה עם ה-commit מ-Git שהוא עשה לו deploy. מהרשימה הזאת <code>argocd app rollback</code> בוחר.");
      if (sub === "rollback") return N("argo-rollback", "<b>argocd app rollback</b> deploys an older commit from the history, but Git still points at the new one. That is why it refuses while auto-sync is on: auto-sync would put Git's version straight back. After a rollback the app stays <b>OutOfSync</b> until Git is fixed.", "<b>argocd app rollback</b> עושה deploy ל-commit ישן מההיסטוריה, אבל Git עדיין מצביע על החדש. לכן הוא מסרב כש-auto-sync פועל: auto-sync היה מחזיר מיד את הגרסה של Git. אחרי rollback ה-app נשאר <b>OutOfSync</b> עד שמתקנים את Git.");
      if (sub === "set") return N("argo-set", "<b>argocd app set</b> edits the Application object in the cluster. If that Application is itself managed from Git (app-of-apps), the parent will undo your change: change the YAML in Git instead.", "<b>argocd app set</b> עורך את אובייקט ה-Application ב-cluster. אם ה-Application הזה בעצמו מנוהל מ-Git (app-of-apps), ה-app שמעליו יבטל את השינוי שלך: שנה את ה-YAML ב-Git במקום.");
    }
    if ((a0 === "kubectl" || a0 === "k") && a1 === "apply" && W.clusters && Object.values(W.clusters).some(c => E.list(c, "Application").length) && /app/.test(argv.join(" "))) return N("argo-app-apply", "An <b>Application</b> is just a Kubernetes object in the <code>argocd</code> namespace. The Argo CD controller watches it, clones the repo, renders the path, compares it with the cluster, and (with auto-sync) applies the difference.", "<b>Application</b> הוא פשוט אובייקט Kubernetes ב-namespace <code>argocd</code>. ה-controller של Argo CD מסתכל עליו, עושה clone ל-repo, מרנדר את ה-path, משווה ל-cluster, ו(עם auto-sync) מחיל את ההבדל.");
    if ((a0 === "kubectl" || a0 === "k") && a1 === "get" && /^(hpa|horizontalpodautoscaler)/.test(argv[2] || "")) return N("hpa-get", "The HPA reads CPU usage as a percent of the pod's <b>request</b> and changes <code>spec.replicas</code> on the Deployment every 15 s. If Git also sets <code>replicas</code>, two controllers now own the same field.", "ה-HPA קורא את צריכת ה-CPU כאחוז מה-<b>request</b> של ה-Pod ומשנה את <code>spec.replicas</code> ב-Deployment כל 15 שניות. אם גם Git מגדיר <code>replicas</code>, יש עכשיו שני controllers שמחזיקים באותו שדה.");
  });

  // =====================================================================
  // Task-check helpers: Q.git, Q.helm, Q.argo
  // =====================================================================
  E.queryExt.push(function (Q, W) {
    const repo = (p) => p ? W.git.repos[p] : Object.values(W.git.repos)[0];
    const remote = (url) => url ? remoteByUrl(W, url) : Object.values(W.gitRemotes || {})[0];
    Q.git = {
      repo, remote,
      head: (p) => { const r = repo(p); return r ? findC(r.commits, r.head) : null; },
      remoteHead: (url) => { const r = remote(url); return r ? findC(r.commits, r.head) : null; },
      remoteFile: (rel, url) => { const r = remote(url), h = r && findC(r.commits, r.head); return h ? h.files[rel] : undefined; },
      remoteLog: (url) => { const r = remote(url); return r ? chain(r.commits, r.head) : []; },
      pushed: (p) => { const r = repo(p); return !!(r && r.remote && r.head === r.remote.head); },
      clean: (p) => { const r = repo(p); if (!r) return false; const wt = workTree(W, r), idx = indexTree(r); return !Object.keys(r.staged).length && Object.keys(idx).every(k => wt[k] === idx[k]) && Object.keys(wt).every(k => k in idx); },
      newCommits: (url) => (remote(url) ? chain(remote(url).commits, remote(url).head) : []).filter(c => c.author.startsWith(W.git.user + " "))
    };
    Q.helm = {
      release: (name, ns) => lastRel(W, name, ns || "default"),
      history: (name, ns) => relsOf(W, name, ns || "default"),
      deployed: (name, ns) => relsOf(W, name, ns || "default").reverse().find(r => r.status === "deployed") || null,
      repo: (name) => W.helm.repos[name] || null,
      // render a local chart the way helm template would: {docs, manifest} or {err, stage}
      render: (dir, config) => { const a = E.norm(W, dir), files = {}; E.walk(W, a).forEach(p => files[p.slice(a.length + 1)] = E.read(W, p)); const ch = chartFromFiles(files); if (ch.err) return { err: ch.err, stage: "chart" }; return safeRender(W, ch, { name: "release-name", ns: "default", config: config || {}, isInstall: true }); }
    };
    Q.argo = {
      app: (name) => (findApp(W, name) || {}).app || null,
      sim: (name) => { const f = findApp(W, name); return f ? simOf(f.app) : null; },
      ok: (name) => { const f = findApp(W, name); if (!f) return false; const s = simOf(f.app); return s.sync === "Synced" && s.health === "Healthy"; }
    };
  });
})();
