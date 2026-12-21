/* Labs engine: core. A small simulated world (hosts, files, a Kubernetes cluster, Docker, Git, Helm, Argo CD)
   that commands really change. Runs in the browser and in Node (tools/test-labs.js), with no DOM access here.
   Plugins (js/labs-k8s.js, js/labs-docker.js, js/labs-net.js, js/labs-gitops.js) add commands, controllers and resolvers.

   How a lab runs:
   1. lab.setup(W, E) builds the starting world.
   2. Every command line goes through run(): tokenize, pipes and redirects, then E.cmds[argv[0]].
   3. tick(dt) moves simulated time: controllers (scheduler, kubelet, Karpenter, Argo CD...) act like the real ones.
   4. After each command and tick, every task's check(Q) is evaluated; a task that passed stays done. */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const I = root.INFRA = root.INFRA || {};
  const E = I.labEngine = I.labEngine || {};
  E.cmds = E.cmds || {};        // name -> fn(argv, ctx) -> string | {out, err, note, open, code}
  E.ticks = E.ticks || [];      // fn(W, dt), run in order on every tick
  E.dns = E.dns || [];          // fn(W, from, name) -> {ip, via?} | {err} | undefined (not mine)
  E.conns = E.conns || [];      // fn(W, from, host, port, req) -> response | undefined (not mine)
  E.queryExt = E.queryExt || []; // fn(Q, W): add helpers used by task checks
  E.inits = E.inits || [];      // fn(W): give every new world its empty structures
  E.explain = E.explain || [];
  E.onSave = E.onSave || [];    // fn(W, path, content, session) -> {out, err} | undefined: react to the editor's Save  // fn(argv, W) -> {key, en, he} | undefined: a teacher's note on first use of a command

  // ---------------- small helpers ----------------
  E.tx = (W) => (en, he) => (W && W.lang === "he" ? he : en);
  E.rng = function (seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const SAFE = "bcdfghjklmnpqrstvwxz2456789"; // the alphabet Kubernetes uses for generated name suffixes
  E.suffix = (W, n) => { let s = ""; for (let i = 0; i < n; i++) s += SAFE[Math.floor(W.rand() * SAFE.length)]; return s; };
  E.hash = (str, n) => { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } let s = "", x = h >>> 0; for (let i = 0; i < (n || 10); i++) { s += SAFE[x % SAFE.length]; x = Math.floor(x / SAFE.length) + (i + 1) * 7919; } return s; };
  E.clone = (o) => o == null ? o : JSON.parse(JSON.stringify(o));
  E.pad = (s, n) => { s = String(s); return s.length >= n ? s + "   " : s + " ".repeat(n - s.length); };
  // kubectl-style table: rows of strings, columns as wide as their longest cell + 3 spaces
  E.table = (head, rows) => {
    const all = [head].concat(rows), w = head.map((_, i) => Math.max(...all.map(r => String(r[i] == null ? "" : r[i]).length)));
    return all.map(r => r.map((c, i) => i === r.length - 1 ? String(c == null ? "" : c) : E.pad(c == null ? "" : c, w[i] + 3).slice(0, w[i] + 3)).join("").replace(/\s+$/, "")).join("\n");
  };
  // kubectl's HumanDuration: 42s, 3m12s, 14m, 5h20m, 3d
  E.age = (sec) => {
    sec = Math.max(0, Math.floor(sec));
    if (sec < 120) return sec + "s";
    const m = Math.floor(sec / 60), s = sec % 60;
    if (m < 10) return s ? `${m}m${s}s` : `${m}m`;
    if (m < 180) return m + "m";
    const h = Math.floor(m / 60), mm = m % 60;
    if (h < 8) return mm ? `${h}h${mm}m` : `${h}h`;
    if (h < 48) return h + "h";
    const d = Math.floor(h / 24), hh = h % 24;
    return d < 8 && hh ? `${d}d${hh}h` : d + "d";
  };
  // quantities: cpu in millicores, memory in MiB
  E.cpu = (q) => { if (q == null || q === "") return 0; const m = String(q).match(/^(\d+(?:\.\d+)?)(m?)$/); return m ? (m[2] ? +m[1] : Math.round(+m[1] * 1000)) : NaN; };
  E.mem = (q) => {
    if (q == null || q === "") return 0; const m = String(q).match(/^(\d+(?:\.\d+)?)(Ki|Mi|Gi|Ti|K|M|G|T|k)?$/); if (!m) return NaN;
    const n = +m[1], u = m[2] || "";
    return { "": n / 1048576, Ki: n / 1024, Mi: n, Gi: n * 1024, Ti: n * 1048576, k: n * 1000 / 1048576, K: n * 1000 / 1048576, M: n * 1e6 / 1048576, G: n * 1e9 / 1048576, T: n * 1e12 / 1048576 }[u];
  };
  E.fmtCpu = (m) => m % 1000 === 0 ? String(m / 1000) : m + "m";
  E.fmtMem = (mi) => mi >= 1024 && mi % 1024 === 0 ? mi / 1024 + "Gi" : Math.round(mi) + "Mi";
  E.b64 = (s) => typeof btoa === "function" ? btoa(unescape(encodeURIComponent(s))) : Buffer.from(s, "utf8").toString("base64");
  E.unb64 = (s) => { try { return typeof atob === "function" ? decodeURIComponent(escape(atob(s.trim()))) : Buffer.from(s.trim(), "base64").toString("utf8"); } catch (e) { return null; } };
  E.get = (o, path) => String(path).split(".").filter(Boolean).reduce((a, k) => (a == null ? undefined : a[k]), o);
  E.set = (o, path, v) => { const ks = String(path).split("."); let c = o; ks.slice(0, -1).forEach(k => { if (c[k] == null || typeof c[k] !== "object") c[k] = {}; c = c[k]; }); c[ks[ks.length - 1]] = v; return o; };
  E.merge = function merge(a, b) { // JSON merge patch (RFC 7386): null deletes, objects merge, everything else replaces
    if (b == null || typeof b !== "object" || Array.isArray(b)) return E.clone(b);
    const out = a && typeof a === "object" && !Array.isArray(a) ? E.clone(a) : {};
    Object.keys(b).forEach(k => { if (b[k] === null) delete out[k]; else out[k] = merge(out[k], b[k]); });
    return out;
  };
  E.labelsMatch = (labels, sel) => { if (!sel) return true; labels = labels || {}; return Object.keys(sel).every(k => labels[k] === String(sel[k])); };
  // label selector string: "app=web,tier!=db,env in (a,b),!legacy,team"
  E.parseSelector = (s) => {
    const out = []; if (!s) return out;
    String(s).replace(/\s+/g, "").split(/,(?![^()]*\))/).forEach(p => {
      let m;
      if ((m = p.match(/^([^!=]+)!=(.*)$/))) out.push(l => l[m[1]] !== m[2]);
      else if ((m = p.match(/^([^=]+)==?(.*)$/))) out.push(l => l[m[1]] === m[2]);
      else if ((m = p.match(/^(.+)notin\((.*)\)$/))) { const v = m[2].split(","); out.push(l => !v.includes(l[m[1]])); }
      else if ((m = p.match(/^(.+)in\((.*)\)$/))) { const v = m[2].split(","); out.push(l => v.includes(l[m[1]])); }
      else if ((m = p.match(/^!(.+)$/))) out.push(l => !(m[1] in l));
      else out.push(l => p in l);
    });
    return out;
  };
  E.selMatch = (labels, fns) => fns.every(f => f(labels || {}));

  // ---------------- YAML (the subset Kubernetes manifests, Helm values and compose files use) ----------------
  const Y = E.yaml = {};
  function stripComment(line) {
    let q = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q && line[i - 1] !== "\\") q = null; continue; }
      if (c === '"' || c === "'") { if (i === 0 || /[\s:\[{,\-]/.test(line[i - 1])) q = c; continue; }
      if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
    }
    return line;
  }
  function scalar(s) {
    s = s.trim();
    if (s === "" || s === "~" || s === "null" || s === "Null" || s === "NULL") return null;
    if (s[0] === "[" || s[0] === "{") return flow(s);
    if (s[0] === '"') { try { return JSON.parse(s); } catch (e) { return s.slice(1, -1); } }
    if (s[0] === "'") return s.slice(1, -1).replace(/''/g, "'");
    if (/^(true|True|TRUE)$/.test(s)) return true;
    if (/^(false|False|FALSE)$/.test(s)) return false;
    if (/^[-+]?\d+$/.test(s)) return parseInt(s, 10);
    if (/^[-+]?(\d+\.\d*|\.\d+|\d+(\.\d*)?[eE][-+]?\d+)$/.test(s)) return parseFloat(s);
    return s;
  }
  function flow(s) {
    let i = 0;
    const ws = () => { while (i < s.length && /\s/.test(s[i])) i++; };
    function val() {
      ws();
      if (s[i] === "[") { i++; const a = []; ws(); if (s[i] === "]") { i++; return a; } for (;;) { a.push(val()); ws(); if (s[i] === ",") { i++; continue; } if (s[i] === "]") { i++; return a; } throw new Error("bad flow sequence"); } }
      if (s[i] === "{") { i++; const o = {}; ws(); if (s[i] === "}") { i++; return o; } for (;;) { ws(); const k = atom(true); ws(); if (s[i] !== ":") throw new Error("bad flow mapping"); i++; o[k] = val(); ws(); if (s[i] === ",") { i++; continue; } if (s[i] === "}") { i++; return o; } throw new Error("bad flow mapping"); } }
      return scalar(atom(false));
    }
    function atom(isKey) {
      ws();
      if (s[i] === '"' || s[i] === "'") { const q = s[i]; let j = i + 1; while (j < s.length && !(s[j] === q && s[j - 1] !== "\\")) j++; const r = s.slice(i, j + 1); i = j + 1; return isKey ? r.slice(1, -1) : r; }
      let j = i; while (j < s.length && !(isKey ? /[:,}\]]/ : /[,}\]]/).test(s[j])) j++;
      const r = s.slice(i, j).trim(); i = j; return r;
    }
    const v = val(); return v;
  }
  const KEY = /^("(?:[^"\\]|\\.)*"|'[^']*'|[^\s"'#\[\]{},][^#]*?)\s*:(?:\s+(.*?)\s*|\s*)$/;
  Y.parseAll = function (text) {
    const docs = [], cur = [];
    String(text).replace(/\t/g, "  ").split(/\r?\n/).forEach(l => {
      if (/^---(\s|$)/.test(l)) { docs.push(cur.splice(0)); const rest = l.slice(3).trim(); if (rest && !rest.startsWith("#")) cur.push(rest); }
      else if (/^\.\.\.\s*$/.test(l)) docs.push(cur.splice(0));
      else cur.push(l);
    });
    docs.push(cur);
    return docs.map(parseDoc).filter(d => d !== null && d !== undefined);
  };
  Y.parse = (text) => Y.parseAll(text)[0];
  function parseDoc(raw) {
    const L = raw.map(r => { const t = stripComment(r).replace(/\s+$/, ""); return { raw: r, ind: (r.match(/^ */) || [""])[0].length, text: t }; });
    let i = 0;
    const skip = () => { while (i < L.length && !L[i].text.trim()) i++; };
    const isSeq = (s) => s === "-" || s.startsWith("- ");
    function node(ind) {
      skip(); if (i >= L.length || L[i].ind < ind) return null;
      const s = L[i].text.trim();
      if (isSeq(s)) return seq(L[i].ind);
      if (KEY.test(s)) return map(L[i].ind);
      // a plain multi-line scalar is rare in manifests: read just this line
      i++; return scalar(s);
    }
    function seq(ind) {
      const a = [];
      for (;;) {
        skip(); if (i >= L.length || L[i].ind !== ind) break;
        const s = L[i].text.trim(); if (!isSeq(s)) break;
        const after = L[i].text.slice(L[i].ind + 1), rest = after.trim();
        if (!rest) { i++; skip(); a.push(i < L.length && L[i].ind > ind ? node(L[i].ind) : null); continue; }
        const col = L[i].ind + 1 + (after.length - after.trimStart().length);
        if (KEY.test(rest) && !/^[\[{]/.test(rest)) { L[i] = { raw: L[i].raw, ind: col, text: " ".repeat(col) + rest }; a.push(map(col)); }
        else if (isSeq(rest)) { L[i] = { raw: L[i].raw, ind: col, text: " ".repeat(col) + rest }; a.push(seq(col)); }
        else { i++; a.push(scalar(rest)); }
      }
      return a;
    }
    function map(ind) {
      const o = {};
      for (;;) {
        skip(); if (i >= L.length || L[i].ind !== ind) break;
        const s = L[i].text.trim(); if (isSeq(s)) break;
        const m = s.match(KEY); if (!m) throw new Error(`line ${i + 1}: expected "key: value", got "${s}"`);
        let k = m[1]; if (k[0] === '"' || k[0] === "'") k = k.slice(1, -1);
        const v = m[2] || ""; i++;
        if (/^[|>][-+]?\d*$/.test(v)) { o[k] = block(v, ind); continue; }
        if (v !== "") { o[k] = scalar(v); continue; }
        skip();
        if (i < L.length && (L[i].ind > ind || (L[i].ind === ind && isSeq(L[i].text.trim())))) o[k] = node(L[i].ind);
        else o[k] = null;
      }
      return o;
    }
    function block(h, ind) {
      const lines = []; let bi = -1;
      while (i < L.length) {
        const r = L[i].raw;
        if (r.trim() === "") { lines.push(""); i++; continue; }
        const ri = (r.match(/^ */) || [""])[0].length; if (ri <= ind) break;
        if (bi < 0) bi = ri; lines.push(r.slice(Math.min(bi, ri))); i++;
      }
      let trail = 0; while (lines.length && lines[lines.length - 1] === "") { lines.pop(); trail++; }
      let body = h[0] === ">" ? lines.join("\n").replace(/([^\n])\n(?=[^\n ])/g, "$1 ") : lines.join("\n");
      if (h.includes("-")) return body;
      if (h.includes("+")) return body + "\n".repeat(trail + 1);
      return body + "\n";
    }
    skip(); if (i >= L.length) return null;
    const v = node(L[i].ind); skip();
    if (i < L.length) throw new Error(`line ${i + 1}: bad indentation near "${L[i].text.trim()}"`);
    return v;
  }
  const NEEDQ = /^$|^[\s]|[\s]$|^[-?:,\[\]{}#&*!|>'"%@`]|: | #|^(true|false|null|yes|no|on|off|~)$|^[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?$/i;
  const yStr = (s) => NEEDQ.test(s) ? JSON.stringify(s) : s;
  Y.dump = function dump(v, ind) {
    ind = ind || 0; const sp = " ".repeat(ind);
    if (Array.isArray(v)) {
      if (!v.length) return sp + "[]\n";
      return v.map(x => {
        if (x && typeof x === "object" && !Array.isArray(x) && Object.keys(x).length) { const inner = dump(x, ind + 2); return sp + "- " + inner.slice(ind + 2); }
        if (Array.isArray(x) && x.length) return sp + "-\n" + dump(x, ind + 2);
        return sp + "- " + inline(x) + "\n";
      }).join("");
    }
    if (v && typeof v === "object") {
      const ks = Object.keys(v); if (!ks.length) return sp + "{}\n";
      return ks.map(k => {
        const x = v[k], key = yStr(k);
        if (x && typeof x === "object" && (Array.isArray(x) ? x.length : Object.keys(x).length)) return sp + key + ":\n" + dump(x, Array.isArray(x) ? ind : ind + 2);
        if (typeof x === "string" && x.includes("\n")) return sp + key + ": |" + (x.endsWith("\n") ? "" : "-") + "\n" + x.replace(/\n$/, "").split("\n").map(l => " ".repeat(ind + 2) + l).join("\n") + "\n";
        return sp + key + ": " + inline(x) + "\n";
      }).join("");
    }
    return sp + inline(v) + "\n";
  };
  function inline(x) {
    if (x == null) return "null";
    if (Array.isArray(x)) return "[]";
    if (typeof x === "object") return "{}";
    if (typeof x === "string") return yStr(x);
    return String(x);
  }

  // ---------------- shell expansion: history (!! !$), aliases, $VAR ----------------
  // each walks the line outside single quotes, like bash does
  function scanQuoted(line, fn) { // fn(i, inDouble) -> number of chars consumed by a replacement, or 0
    let out = "", q = null;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q === "'") { out += c; if (c === "'") q = null; continue; }
      if (c === "\\" && i + 1 < line.length) { out += c + line[++i]; continue; }
      if (c === "'" && !q) { q = "'"; out += c; continue; }
      if (c === '"') { q = q === '"' ? null : '"'; out += c; continue; }
      const r = fn(i, q === '"'); if (r) { out += r.text; i += r.len - 1; continue; }
      out += c;
    }
    return out;
  }
  E.expandHistory = function (line, hist) {
    const prev = (hist || []).filter(h => !/^#/.test(h.cmd)).slice(-1)[0];
    if (!/!!|!\$/.test(line) || !prev) return line;
    const words = E.tokenize(prev.raw || prev.cmd).filter(x => typeof x === "string");
    return scanQuoted(line, (i) => line.startsWith("!!", i) ? { text: prev.raw || prev.cmd, len: 2 } : line.startsWith("!$", i) ? { text: words[words.length - 1] || "", len: 2 } : 0);
  };
  E.expandAliases = function (line, aliases) {
    if (!aliases || !Object.keys(aliases).length) return line;
    let start = true;
    return scanQuoted(line, (i, dq) => {
      const c = line[i];
      if (dq) { start = false; return 0; }
      if (c === "|" || c === ";" || (c === "&" && line[i + 1] === "&")) { start = true; return 0; }
      if (/\s/.test(c)) return 0;
      if (!start) return 0;
      start = false;
      const m = line.slice(i).match(/^[A-Za-z0-9_.-]+/);
      if (m && aliases[m[0]] != null && (i + m[0].length === line.length || /[\s|;&]/.test(line[i + m[0].length]))) return { text: aliases[m[0]], len: m[0].length };
      return 0;
    });
  };
  // only variables that are set get expanded; an unset $X stays as typed (forgiving, and keeps $1 in quoted awk/sql)
  E.expandVars = function (line, env) {
    return scanQuoted(line, (i) => {
      if (line[i] !== "$") return 0;
      const m = line.slice(i).match(/^\$\{([A-Za-z_][A-Za-z0-9_]*)\}|^\$([A-Za-z_][A-Za-z0-9_]*)/);
      if (!m) return 0; const k = m[1] || m[2];
      return env && env[k] != null ? { text: env[k], len: m[0].length } : 0;
    });
  };
  E.envOf = (W) => { const h = E.host(W); if (!h.env) h.env = { HOME: h.home, USER: h.user, PATH: "/usr/local/bin:/usr/bin:/bin", SHELL: "/bin/bash" }; return h.env; };

  // ---------------- tokenizer: quotes, pipes, redirects, && and ; ----------------
  E.tokenize = function (line) {
    const out = []; let cur = "", q = null, has = false;
    const push = () => { if (has) out.push(cur); cur = ""; has = false; };
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (q) { if (c === q) q = null; else if (c === "\\" && q === '"' && /["\\$]/.test(line[i + 1])) cur += line[++i]; else cur += c; continue; }
      if (c === '"' || c === "'") { q = c; has = true; continue; }
      if (c === "\\" && i + 1 < line.length) { cur += line[++i]; has = true; continue; }
      if (/\s/.test(c)) { push(); continue; }
      if (c === "|" && line[i + 1] === "|") { push(); out.push({ op: "||" }); i++; continue; }
      if (c === "|") { push(); out.push({ op: "|" }); continue; }
      if (c === "&" && line[i + 1] === "&") { push(); out.push({ op: "&&" }); i++; continue; }
      if (c === ";") { push(); out.push({ op: ";" }); continue; }
      if (c === ">" && line[i + 1] === ">") { push(); out.push({ op: ">>" }); i++; continue; }
      if (c === ">" && !(cur === "2" && has)) { push(); out.push({ op: ">" }); continue; }
      if (c === ">" && cur === "2") { cur = ""; has = false; if (line[i + 1] === "&" && line[i + 2] === "1") i += 2; else out.push({ op: "2>" }); continue; }
      cur += c; has = true;
    }
    if (q) throw new Error("unterminated quote");
    push(); return out;
  };
  // flags: "--name=x", "--name x" (for flags listed in takesValue), "-n x", "-it", "-p 8080:80" (repeatable)
  E.flags = function (argv, takesValue) {
    const tv = new Set(takesValue || []), f = {}, _ = [];
    let rest = null;
    for (let i = 0; i < argv.length; i++) {
      const a = argv[i];
      if (a === "--") { rest = argv.slice(i + 1); break; }
      let m;
      if ((m = a.match(/^--([^=]+)=(.*)$/))) add(m[1], m[2]);
      else if ((m = a.match(/^--(.+)$/))) { if (tv.has(m[1]) && i + 1 < argv.length) add(m[1], argv[++i]); else add(m[1], true); }
      else if ((m = a.match(/^-([A-Za-z])(.*)$/)) && !/^-\d/.test(a)) {
        if (tv.has(m[1])) { if (m[2]) add(m[1], m[2].replace(/^=/, "")); else if (i + 1 < argv.length) add(m[1], argv[++i]); else add(m[1], true); }
        else { add(m[1], true); m[2].split("").forEach((c, j) => { if (tv.has(c)) { add(c, m[2].slice(j + 1) || argv[++i]); } else add(c, true); }); if ([...m[2]].some(c => tv.has(c))) { /* value consumed */ } }
      }
      else _.push(a);
    }
    function add(k, v) { if (k in f) { if (!Array.isArray(f[k]) || !f["__multi_" + k]) { f[k] = [f[k]]; f["__multi_" + k] = 1; } f[k].push(v); } else f[k] = v; }
    f.$all = (k) => k in f ? (f["__multi_" + k] ? f[k] : [f[k]]) : [];
    f.$one = (...ks) => { for (const k of ks) if (k in f) return f["__multi_" + k] ? f[k][f[k].length - 1] : f[k]; return undefined; };
    return { _, f, rest };
  };

  // ---------------- files (per host) ----------------
  E.host = (W, name) => W.hosts[name || W.at];
  E.norm = function (W, p, h) {
    h = h || E.host(W);
    if (!p) return h.cwd;
    p = String(p).replace(/^~(?=\/|$)/, h.home);
    if (!p.startsWith("/")) p = h.cwd.replace(/\/$/, "") + "/" + p;
    const parts = []; p.split("/").forEach(x => { if (!x || x === ".") return; if (x === "..") parts.pop(); else parts.push(x); });
    return "/" + parts.join("/");
  };
  E.read = (W, p, h) => { h = h || E.host(W); const a = E.norm(W, p, h); return Object.prototype.hasOwnProperty.call(h.fs, a) ? h.fs[a] : null; };
  E.write = (W, p, c, h) => { h = h || E.host(W); h.fs[E.norm(W, p, h)] = c; };
  E.isDir = (W, p, h) => { h = h || E.host(W); const a = E.norm(W, p, h); if (a === "/") return true; return Object.keys(h.fs).some(k => k.startsWith(a + "/")) || (h.dirs || []).includes(a); };
  E.ls = (W, p, h) => { // direct children: {name, dir}
    h = h || E.host(W); const a = E.norm(W, p, h).replace(/\/$/, ""), seen = {};
    Object.keys(h.fs).concat(h.dirs || []).forEach(k => { if (!k.startsWith(a + "/")) return; const rest = k.slice(a.length + 1); if (!rest) return; const n = rest.split("/")[0]; seen[n] = seen[n] || rest.includes("/") || (h.dirs || []).includes(a + "/" + n); });
    return Object.keys(seen).sort().map(n => ({ name: n, dir: !!seen[n] }));
  };
  E.walk = (W, p, h) => { h = h || E.host(W); const a = E.norm(W, p, h).replace(/\/$/, ""); return Object.keys(h.fs).filter(k => k.startsWith(a + "/")).sort(); };

  // ---------------- the world ----------------
  E.newWorld = function (lab, lang) {
    const W = {
      lang: lang || "en", lab, now: 0, startWall: Date.UTC(2026, 11, 18, 9, 0, 0), seq: 0,
      at: "laptop", hosts: {}, hist: [], flags: {}, noteSeen: {}, aliases: {}, rand: E.rng(E.hash(lab ? lab.id : "x", 6).charCodeAt(0) * 7919 + 17)
    };
    E.addHost(W, "laptop", { user: "dev", ip: "192.168.1.23" });
    E.inits.forEach(f => f(W));
    return W;
  };
  E.addHost = function (W, name, o) {
    o = o || {};
    const user = o.user || "dev", home = user === "root" ? "/root" : "/home/" + user;
    W.hosts[name] = Object.assign({ name, user, home, cwd: o.cwd || home, fs: {}, dirs: [], sudo: true }, o);
    W.hosts[name].home = home; if (!o.cwd) W.hosts[name].cwd = home;
    W.hosts[name].dirs.push(home);
    return W.hosts[name];
  };
  E.wall = (W, sec) => new Date(W.startWall + (sec == null ? W.now : sec) * 1000);
  E.iso = (W, sec) => E.wall(W, sec).toISOString().replace(/\.\d{3}Z$/, "Z");

  // ---------------- built-in shell commands ----------------
  const C = E.cmds;
  const tx = (ctx) => E.tx(ctx.W);
  C.help = (argv, ctx) => {
    const t = tx(ctx), lab = ctx.W.lab || {};
    const own = lab.commands ? "\n" + t("Commands for this lab:", "פקודות במעבדה הזאת:") + "\n  " + lab.commands.join("\n  ") : "";
    return t(`This is a simulated terminal: commands change a real (simulated) world.
  tasks      show the mission and what is left
  hint       a hint for the current task (ask again for a bigger one)
  explain    turn the teacher's notes after commands on or off
  clear      clear the screen       sleep 30   let 30 seconds pass
Files: ls, cat, cd, pwd, echo ... > file, sed -i 's/a/b/' file, nano <file> (opens the editor)
Pipes: | grep, | head, | tail, | wc -l, | base64 -d, | sort`,
    `זה טרמינל מדומה: הפקודות משנות עולם אמיתי (מדומה).
  tasks      הצג את המשימה ומה נשאר
  hint       רמז למשימה הנוכחית (בקש שוב לרמז גדול יותר)
  explain    הפעל או כבה את הערות המורה אחרי פקודות
  clear      נקה את המסך       sleep 30   תן ל-30 שניות לעבור
קבצים: ls, cat, cd, pwd, echo ... > file, sed -i 's/a/b/' file, nano <file> (פותח את העורך)
Pipes: | grep, | head, | tail, | wc -l, | base64 -d, | sort`) + own;
  };
  C.clear = () => ({ clear: true, out: "" });
  C.pwd = (a, ctx) => E.host(ctx.W).cwd;
  C.whoami = (a, ctx) => E.host(ctx.W).user;
  C.hostname = (a, ctx) => E.host(ctx.W).name;
  C.date = (a, ctx) => E.wall(ctx.W).toUTCString().replace("GMT", "UTC");
  C.cd = (a, ctx) => { const W = ctx.W, h = E.host(W), p = E.norm(W, a[1] || h.home); if (!E.isDir(W, p)) return { err: true, out: `bash: cd: ${a[1]}: No such file or directory` }; h.cwd = p; return ""; };
  C.ls = (a, ctx) => {
    const W = ctx.W, { _, f } = E.flags(a.slice(1)), p = _[0] || ".", long = f.l || f.la || f.al;
    if (E.read(W, p) != null) return _[0];
    if (!E.isDir(W, p)) return { err: true, out: `ls: cannot access '${p}': No such file or directory` };
    const items = E.ls(W, p).filter(x => f.a || f.la || f.al || !x.name.startsWith("."));
    if (long) return items.map(x => `${x.dir ? "drwxr-xr-x" : "-rw-r--r--"} 1 ${E.host(W).user} ${E.host(W).user} ${E.pad(x.dir ? 4096 : (E.read(W, E.norm(W, p) + "/" + x.name) || "").length, 6)}Dec 18 09:00 ${x.name}${x.dir ? "/" : ""}`).join("\n");
    return items.map(x => x.name + (x.dir ? "/" : "")).join("  ");
  };
  C.mkdir = (a, ctx) => { const h = E.host(ctx.W); a.slice(1).filter(x => !x.startsWith("-")).forEach(p => h.dirs.push(E.norm(ctx.W, p))); return ""; };
  C.touch = (a, ctx) => { a.slice(1).forEach(p => { if (E.read(ctx.W, p) == null) { const r = writeFile(ctx, p, "", false); if (r) throw r; } }); return ""; };
  C.cat = (a, ctx) => {
    if (a.length < 2) return ctx.stdin || "";
    return a.slice(1).map(p => {
      const c = E.read(ctx.W, p);
      if (c == null) { if (E.isDir(ctx.W, p)) throw { err: true, out: `cat: ${p}: Is a directory` }; throw { err: true, out: `cat: ${p}: No such file or directory` }; }
      return c.replace(/\n$/, "");
    }).join("\n");
  };
  C.rm = (a, ctx) => { const W = ctx.W, h = E.host(W); a.slice(1).filter(x => !x.startsWith("-")).forEach(p => { const n = E.norm(W, p); delete h.fs[n]; Object.keys(h.fs).forEach(k => { if (k.startsWith(n + "/")) delete h.fs[k]; }); }); return ""; };
  C.cp = (a, ctx) => { const c = E.read(ctx.W, a[1]); if (c == null) return { err: true, out: `cp: cannot stat '${a[1]}': No such file or directory` }; const r = writeFile(ctx, a[2], c, false); return r || ""; };
  C.mv = (a, ctx) => { const r = C.cp(a, ctx); if (r) return r; C.rm(["rm", a[1]], ctx); return ""; };
  C.echo = (a) => a.slice(1).filter(x => x !== "-e" && x !== "-n").join(" ");
  C.printf = (a) => a.slice(1).join(" ").replace(/\\n/g, "\n");
  C.sleep = (a, ctx) => { const s = Math.min(600, parseFloat(a[1]) || 1); ctx.session.tick(s); return ""; };
  C.wait = C.sleep;
  C.grep = (a, ctx) => {
    const { _, f } = E.flags(a.slice(1), ["e", "A", "B"]); let pat = f.e || _[0]; if (pat == null) return { err: true, out: "usage: grep [-i] [-v] PATTERN [FILE]" };
    let re; try { re = new RegExp(String(pat).replace(/\\\|/g, "|"), f.i ? "i" : ""); } catch (e) { re = new RegExp(String(pat).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), f.i ? "i" : ""); }
    const src = f.e ? _[0] : _[1], text = src ? E.read(ctx.W, src) : ctx.stdin;
    if (text == null) return { err: true, out: `grep: ${src}: No such file or directory` };
    const lines = text.split("\n"), keep = new Set(), A = +(f.A || 0), B = +(f.B || 0);
    lines.forEach((l, i) => { if (re.test(l) !== !!f.v) for (let j = Math.max(0, i - B); j <= Math.min(lines.length - 1, i + A); j++) keep.add(j); });
    const out = lines.filter((_, i) => keep.has(i));
    if (f.c) return String(out.length);
    return out.length ? out.join("\n") : { code: 1, out: "" };
  };
  C.head = (a, ctx) => { const { _, f } = E.flags(a.slice(1), ["n"]); const n = +(f.n || (_[0] && /^-?\d+$/.test(_[0]) ? Math.abs(_[0]) : 10)); const src = _.find(x => !/^-?\d+$/.test(x)); const t = src ? E.read(ctx.W, src) : ctx.stdin; return (t || "").split("\n").slice(0, n).join("\n"); };
  C.tail = (a, ctx) => { const { _, f } = E.flags(a.slice(1), ["n"]); const n = +(f.n || 10); const src = _[0]; const t = src ? E.read(ctx.W, src) : ctx.stdin; return (t || "").split("\n").slice(-n).join("\n"); };
  C.wc = (a, ctx) => { const t = a[2] ? E.read(ctx.W, a[2]) : ctx.stdin || ""; const lines = t ? t.split("\n").length : 0; return String(a[1] === "-l" ? lines : `${lines} ${t.split(/\s+/).filter(Boolean).length} ${t.length}`); };
  C.sort = (a, ctx) => (ctx.stdin || "").split("\n").sort().join("\n");
  C.uniq = (a, ctx) => (ctx.stdin || "").split("\n").filter((l, i, arr) => l !== arr[i - 1]).join("\n");
  C.base64 = (a, ctx) => {
    const dec = a.includes("-d") || a.includes("--decode"), src = a.slice(1).find(x => !x.startsWith("-")), t = src ? E.read(ctx.W, src) : ctx.stdin || "";
    if (dec) { const r = E.unb64(t); return r == null ? { err: true, out: "base64: invalid input" } : r.replace(/\n$/, ""); }
    return E.b64(t);
  };
  C.tee = (a, ctx) => { const app = a.includes("-a"); a.slice(1).filter(x => !x.startsWith("-")).forEach(p => { const r = writeFile(ctx, p, app ? (E.read(ctx.W, p) || "") + (ctx.stdin || "") + "\n" : (ctx.stdin || "") + "\n", ctx.sudo); if (r) throw r; }); return ctx.stdin || ""; };
  C.sed = (a, ctx) => {
    const { _, f } = E.flags(a.slice(1), ["e"]); const expr = f.e || _[0], file = f.e ? _[0] : _[1];
    const m = String(expr || "").match(/^s(.)(.*?)\1(.*?)\1([gi]*)$/);
    if (!m) return { err: true, out: "sed: this simulator understands s/old/new/[g] only" };
    let re; try { re = new RegExp(m[2], (m[4].includes("g") ? "g" : "") + (m[4].includes("i") ? "i" : "")); } catch (e) { return { err: true, out: "sed: -e expression #1: bad regex" }; }
    const src = file ? E.read(ctx.W, file) : ctx.stdin;
    if (src == null) return { err: true, out: `sed: can't read ${file}: No such file or directory` };
    const res = src.split("\n").map(l => l.replace(re, m[3].replace(/\\\//g, "/").replace(/&/g, "$$&"))).join("\n");
    if (f.i) { const r = writeFile(ctx, file, res, ctx.sudo); return r || ""; }
    return res.replace(/\n$/, "");
  };
  C.nano = (a, ctx) => {
    const p = a.slice(1).find(x => !x.startsWith("-")); if (!p) return { err: true, out: "usage: nano <file>" };
    const n = E.norm(ctx.W, p); if (E.read(ctx.W, n) == null) { const r = writeFile(ctx, n, "", ctx.sudo); if (r) return r; }
    return { open: n, out: E.tx(ctx.W)(`(opened ${n} in the editor: change it and press Save)`, `(הקובץ ${n} נפתח בעורך: שנה אותו ולחץ Save)`) };
  };
  C.vi = C.vim = C.code = C.edit = C.nano;
  C.history = (a, ctx) => ctx.W.hist.map((h, i) => `  ${E.pad(i + 1, 4)}${h.cmd}`).join("\n");
  C.sudo = (a, ctx) => { const h = E.host(ctx.W); if (!h.sudo) return { err: true, out: `${h.user} is not in the sudoers file.  This incident will be reported.` }; return ctx.exec(a.slice(1), Object.assign({}, ctx, { sudo: true })); };
  C.true = () => ""; C.false = () => ({ code: 1, out: "" });
  C.which = (a, ctx) => a.slice(1).map(x => ctx && ctx.W.aliases && ctx.W.aliases[x] != null ? `alias ${x}='${ctx.W.aliases[x]}'` : C[x] ? "/usr/bin/" + x : "").filter(Boolean).join("\n") || { code: 1, out: "" };
  C.env = C.printenv = (a, ctx) => Object.entries(E.host(ctx.W).env || { HOME: E.host(ctx.W).home, USER: E.host(ctx.W).user, PATH: "/usr/local/bin:/usr/bin:/bin" }).map(([k, v]) => `${k}=${v}`).join("\n");
  C.uname = () => "Linux";
  // ---- shell conveniences: aliases, variables, rc files, watch, kubectx/kubens ----
  const q1 = (v) => "'" + String(v).replace(/'/g, "'\\''") + "'";
  C.alias = (a, ctx) => {
    const W = ctx.W; W.aliases = W.aliases || {};
    const args = a.slice(1).filter(x => x !== "-p");
    if (!args.length) return Object.keys(W.aliases).sort().map(k => `alias ${k}=${q1(W.aliases[k])}`).join("\n");
    const out = [];
    args.forEach(x => {
      const i = x.indexOf("=");
      if (i < 0) { if (W.aliases[x] != null) out.push(`alias ${x}=${q1(W.aliases[x])}`); else throw { err: true, code: 1, out: `bash: alias: ${x}: not found` }; }
      else W.aliases[x.slice(0, i)] = x.slice(i + 1);
    });
    return out.join("\n");
  };
  C.unalias = (a, ctx) => { const W = ctx.W; if (a[1] === "-a") W.aliases = {}; else a.slice(1).forEach(x => { if (W.aliases[x] == null) throw { err: true, code: 1, out: `bash: unalias: ${x}: not found` }; delete W.aliases[x]; }); return ""; };
  C.export = (a, ctx) => {
    const env = E.envOf(ctx.W), args = a.slice(1).filter(x => x !== "-p");
    if (!args.length) return Object.keys(env).sort().map(k => `declare -x ${k}="${env[k]}"`).join("\n");
    args.forEach(x => { const i = x.indexOf("="); if (i > 0) env[x.slice(0, i)] = x.slice(i + 1); else if (env[x] == null) env[x] = ""; });
    return "";
  };
  C.unset = (a, ctx) => { const env = E.envOf(ctx.W); a.slice(1).filter(x => !x.startsWith("-")).forEach(k => delete env[k]); return ""; };
  C.complete = () => "";
  // source ~/.bashrc runs each line; source <(kubectl completion bash) turns on completion (the terminal's Tab already completes)
  C.source = C["."] = (a, ctx) => {
    const rest = a.slice(1).join(" ");
    if (/completion/.test(rest)) { ctx.W.completion = true; return ""; }
    const txt = E.read(ctx.W, a[1]);
    if (txt == null) return { err: true, code: 1, out: `bash: ${a[1]}: No such file or directory` };
    const outs = [];
    txt.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")).forEach(l => {
      const r = ctx.session.run(l); r.lines.forEach(x => outs.push(x.t));
    });
    return outs.join("\n");
  };
  C.type = (a, ctx) => a.slice(1).map(x => ctx.W.aliases && ctx.W.aliases[x] != null ? `${x} is aliased to \`${ctx.W.aliases[x]}'` : C[x] ? `${x} is /usr/bin/${x}` : `bash: type: ${x}: not found`).join("\n");
  // watch: this terminal can't redraw, so it shows one frame (use kubectl get -w, or run it again)
  C.watch = (a, ctx) => {
    const { _, f } = E.flags(a.slice(1), ["n", "interval"]); const cmd = a.slice(1).filter((x, i, arr) => !(/^-n$|^--interval$/.test(x) || /^-n$|^--interval$/.test(arr[i - 1] || "") || /^-[dtx]$/.test(x)));
    if (!cmd.length) return { err: true, out: "Usage:\n watch [options] command" };
    const r = ctx.exec(cmd); const sec = parseFloat(f.n || f.interval || 2).toFixed(1);
    return Object.assign({}, r, { out: `Every ${sec}s: ${cmd.join(" ")}\t${E.host(ctx.W).name}: ${E.wall(ctx.W).toUTCString()}\n\n${r.out || ""}` });
  };
  // kubectx / kubens (ahmetb/kubectx): thin wrappers over kubectl config
  C.kubectx = (a, ctx) => {
    const K = ctx.W.kube; if (!K || !C.kubectl) return { err: true, out: "error: kubeconfig not found" };
    const n = a[1];
    if (!n) return K.contexts.map(x => x.name).join("\n");
    if (n === "-c" || n === "--current") return K.current || "";
    const target = n === "-" ? K.prev : n; if (!target) return { err: true, out: "error: no previous context found" };
    const before = K.current, r = ctx.exec(["kubectl", "config", "use-context", target]);
    if (r.err) return { err: true, out: `error: no context exists with the name: "${target}"` };
    K.prev = before; return `✔ Switched to context "${target}".`;
  };
  C.kubens = (a, ctx) => {
    if (!ctx.W.kube || !C.kubectl) return { err: true, out: "error: kubeconfig not found" };
    const n = a[1];
    if (!n) { const r = ctx.exec(["kubectl", "get", "namespaces", "-o", "name"]); return r.err ? r : (r.out || "").split("\n").map(x => x.replace(/^namespace\//, "")).join("\n"); }
    if (n === "-c" || n === "--current") { const cx = (ctx.W.kube.contexts || []).find(x => x.name === ctx.W.kube.current); return (cx && cx.namespace) || "default"; }
    const ns = ctx.exec(["kubectl", "get", "namespace", n]);
    if (ns.err) return { err: true, out: `error: no namespace exists with name "${n}"` };
    const r = ctx.exec(["kubectl", "config", "set-context", "--current", "--namespace=" + n]);
    return r.err ? r : `✔ Active namespace is "${n}"`;
  };
  // write a file, with the permission rule a real shell has: outside your home you need root
  function writeFile(ctx, p, content, sudo) {
    const W = ctx.W, h = E.host(W), a = E.norm(W, p);
    if (a === "/dev/null") return null; // the bit bucket: anyone may write, nothing is kept
    if (h.user !== "root" && !sudo && !a.startsWith(h.home) && !a.startsWith("/tmp")) return { err: true, out: `bash: ${p}: Permission denied` };
    if ((h.readonly || []).some(r => a.startsWith(r))) return { err: true, out: `bash: ${p}: Read-only file system` };
    E.write(W, a, content); (ctx.session.onWrite || (() => {}))(a);
    return null;
  }
  E.writeFile = writeFile;

  // curl / wget / nslookup / dig / ping live in the core: every plugin answers through E.dns and E.conns
  E.resolve = function (W, from, name) {
    if (/^\d+\.\d+\.\d+\.\d+$/.test(name)) return { ip: name };
    for (const f of E.dns) { const r = f(W, from, name); if (r) return r; }
    return { err: "NXDOMAIN" };
  };
  E.connect = function (W, from, host, port, req) {
    for (const f of E.conns) { const r = f(W, from, host, port, req || {}); if (r) return r; }
    const ip = E.resolve(W, from, host);
    if (ip.err) return { err: "dns", msg: ip.err };
    return { err: "timeout" };
  };
  E.parseUrl = (u) => {
    const m = String(u).match(/^(?:(https?):\/\/)?([^/:?#]+)(?::(\d+))?([^?#]*)?(\?[^#]*)?/i); if (!m) return null;
    const scheme = (m[1] || "http").toLowerCase();
    return { scheme, host: m[2], port: m[3] ? +m[3] : scheme === "https" ? 443 : 80, path: (m[4] || "/") + (m[5] || "") };
  };
  E.from = (ctx) => ctx.from || { kind: "host", host: ctx.W.at };
  const STATUS = { 200: "OK", 201: "Created", 204: "No Content", 301: "Moved Permanently", 302: "Found", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout" };
  C.curl = (a, ctx) => {
    const { _, f } = E.flags(a.slice(1), ["X", "H", "o", "w", "m", "d", "max-time", "connect-timeout"]);
    const url = _[0]; if (!url) return { err: true, out: "curl: try 'curl --help' for more information" };
    const u = E.parseUrl(url), W = ctx.W, v = f.v, from = E.from(ctx);
    const r = E.connect(W, from, u.host, u.port, { method: f.X || (f.d ? "POST" : f.I ? "HEAD" : "GET"), path: u.path, scheme: u.scheme, headers: f.$all("H") });
    const lines = [];
    const tmo = +(f.m || f["max-time"] || f["connect-timeout"] || 0) || null;
    if (r.err) {
      if (r.err === "dns") return { code: 6, err: true, out: (v ? `* Could not resolve host: ${u.host}\n` : "") + `curl: (6) Could not resolve host: ${u.host}` };
      const ip = r.ip || (E.resolve(W, from, u.host).ip || u.host);
      if (v) lines.push(`*   Trying ${ip}:${u.port}...`);
      if (r.err === "refused") return { code: 7, err: true, out: lines.concat(`curl: (7) Failed to connect to ${u.host} port ${u.port} after 1 ms: Couldn't connect to server`).join("\n") };
      if (r.err === "reset") return { code: 56, err: true, out: lines.concat(`curl: (56) Recv failure: Connection reset by peer`).join("\n") };
      if (r.err === "tls") return { code: 60, err: true, out: lines.concat(`curl: (60) SSL certificate problem: ${r.msg || "unable to get local issuer certificate"}`).join("\n") };
      if (r.err === "unreach") return { code: 7, err: true, out: lines.concat(`curl: (7) Failed to connect to ${u.host} port ${u.port} after 3 ms: No route to host`).join("\n") };
      ctx.session.tick(Math.min(tmo || 10, 10));
      return { code: 28, err: true, out: lines.concat(`curl: (28) Failed to connect to ${u.host} port ${u.port} after ${(tmo || 10) * 1000} ms: Timeout was reached`).join("\n") };
    }
    const st = r.status || 200, hd = Object.assign({ "content-type": "text/plain; charset=utf-8" }, r.headers || {});
    if (v) { lines.push(`*   Trying ${r.ip || u.host}:${u.port}...`, `* Connected to ${u.host} (${r.ip || u.host}) port ${u.port}`, `> ${f.X || "GET"} ${u.path} HTTP/1.1`, `> Host: ${u.host}${u.port === 80 || u.port === 443 ? "" : ":" + u.port}`, `> User-Agent: curl/8.11.1`, `>`, `< HTTP/1.1 ${st} ${STATUS[st] || ""}`); Object.entries(hd).forEach(([k, x]) => lines.push(`< ${k}: ${x}`)); lines.push("<"); }
    if (f.w) { const w = String(f.w).replace(/%\{http_code\}/g, st).replace(/\\n/g, "\n"); return (f.o || f.s ? "" : (r.body || "")) + w; }
    if (f.I) return [`HTTP/1.1 ${st} ${STATUS[st] || ""}`].concat(Object.entries(hd).map(([k, x]) => `${k}: ${x}`)).join("\n");
    if (f.o) return lines.join("\n");
    if (f.f && st >= 400) return { code: 22, err: true, out: lines.concat(`curl: (22) The requested URL returned error: ${st}`).join("\n") };
    return lines.concat(String(r.body == null ? "" : r.body).replace(/\n$/, "")).join("\n");
  };
  C.wget = (a, ctx) => {
    const { _ } = E.flags(a.slice(1), ["O", "T"]); const r = C.curl(["curl", "-s", _[0]], ctx);
    if (r && r.err) return { err: true, code: 1, out: r.code === 6 ? `wget: bad address '${E.parseUrl(_[0]).host}'` : r.code === 28 ? "wget: download timed out" : "wget: can't connect to remote host: Connection refused" };
    return r;
  };
  C.nslookup = (a, ctx) => {
    const name = a[1]; if (!name) return { err: true, out: "usage: nslookup <name>" };
    const r = E.resolve(ctx.W, E.from(ctx), name), srv = r.server || "10.96.0.10";
    if (r.err === "timeout") { ctx.session.tick(15); return { err: true, code: 1, out: ";; connection timed out; no servers could be reached" }; }
    if (r.err) return { err: true, code: 1, out: `Server:\t\t${srv}\nAddress:\t${srv}#53\n\n** server can't find ${name}: NXDOMAIN` };
    return `Server:\t\t${srv}\nAddress:\t${srv}#53\n\nName:\t${r.fqdn || name}\nAddress: ${r.ip}`;
  };
  C.dig = (a, ctx) => {
    const at = a.find(x => x.startsWith("@")), name = a.slice(1).find(x => !x.startsWith("@") && !x.startsWith("+") && !/^(A|AAAA|CNAME|MX|TXT)$/.test(x)), short = a.includes("+short");
    if (!name) return { err: true, out: "usage: dig <name>" };
    const r = E.resolve(ctx.W, Object.assign({}, E.from(ctx), at ? { server: at.slice(1) } : {}), name), srv = (at && at.slice(1)) || r.server || "127.0.0.53";
    if (r.err === "timeout") { ctx.session.tick(15); return { err: true, code: 9, out: `;; communications error to ${srv}#53: timed out\n;; no servers could be reached` }; }
    if (short) return r.err ? "" : r.ip;
    const status = r.err ? (r.err === "SERVFAIL" ? "SERVFAIL" : "NXDOMAIN") : "NOERROR";
    return `; <<>> DiG 9.18.30 <<>> ${name}\n;; ->>HEADER<<- opcode: QUERY, status: ${status}\n\n;; QUESTION SECTION:\n;${name}.\t\t\tIN\tA\n` +
      (r.err ? "" : `\n;; ANSWER SECTION:\n${r.fqdn || name}.\t${r.ttl || 300}\tIN\tA\t${r.ip}\n`) + `\n;; Query time: ${r.ms || 3} msec\n;; SERVER: ${srv}#53(${srv}) (UDP)`;
  };
  C.host = (a, ctx) => { const r = E.resolve(ctx.W, E.from(ctx), a[1]); return r.err ? { err: true, out: `Host ${a[1]} not found: 3(NXDOMAIN)` } : `${a[1]} has address ${r.ip}`; };

  // ---------------- session ----------------
  E.session = function (lab, lang) {
    const W = E.newWorld(lab, lang);
    const S = { W, lab, done: {}, hintAt: {}, teach: true, listeners: [] };
    if (lab.setup) lab.setup(W, E);
    // let the world settle before the student starts (pods come up, nodes are Ready)
    for (let i = 0; i < (lab.warmup == null ? 30 : lab.warmup); i++) runTicks(W, 1);
    W.now = Math.max(W.now, lab.startAt || 0);
    W.hist = [];
    S.tick = (dt) => { let left = dt; while (left > 0) { const s = Math.min(1, left); runTicks(W, s); left -= s; } check(); };
    function runTicks(W, dt) { W.now += dt; E.ticks.forEach(f => { try { f(W, dt); } catch (e) { if (typeof console !== "undefined") console.error(e); } }); }
    const Q = E.query(W);
    function check() {
      const newly = [];
      (lab.tasks || []).forEach(tk => { if (S.done[tk.id] || tk.ask) return; let ok = false; try { ok = !!tk.check(Q, W); } catch (e) { ok = false; } if (ok) { S.done[tk.id] = true; newly.push(tk); } });
      if (newly.length) S.listeners.forEach(f => f(newly));
      return newly;
    }
    S.check = check;
    // decision tasks (tk.ask): the student picks an option; a wrong pick explains why and lets them try again
    S.answer = (id, idx) => {
      const tk = (lab.tasks || []).find(x => x.id === id); if (!tk || !tk.ask) return null;
      W.hist.push({ cmd: "#answer " + id + " " + idx, at: W.now });
      const ok = +idx === tk.ask.answer;
      if (ok && !S.done[id]) { S.done[id] = true; S.listeners.forEach(f => f([tk])); }
      return { ok, why: tk.ask.why && tk.ask.why[idx] ? tk.ask.why[idx] : null };
    };
    S.current = () => (lab.tasks || []).find(tk => !S.done[tk.id]);
    S.finished = () => (lab.tasks || []).every(tk => S.done[tk.id]);
    S.onWrite = (path) => { W.hist.push({ cmd: "#write " + path, at: W.now }); };
    // the editor's Save: write the file, then let plugins react (kubectl edit applies the object, like closing $EDITOR)
    S.write = (path, content) => {
      const r = E.writeFile({ W, session: S }, path, content, true); if (r) return r;
      let msg = null; (E.onSave || []).forEach(f => { const m = f(W, E.norm(W, path), content, S); if (m) msg = m; });
      S.tick(1); check(); return msg;
    };
    S.read = (path) => E.read(W, path);
    S.files = () => { const h = E.host(W); return Object.keys(h.fs).filter(k => k.startsWith(h.cwd + "/") || (lab.editable || []).includes(k)).sort(); };
    S.hint = () => {
      const tk = S.current(); const t = E.tx(W);
      if (!tk) return t("All tasks are done. 🎉", "כל המשימות הושלמו. 🎉");
      const hs = tk.hints || []; const n = S.hintAt[tk.id] || 0; S.hintAt[tk.id] = Math.min(n + 1, hs.length);
      if (!hs.length) return t("No hint for this one: re-read the task.", "אין רמז למשימה הזאת: קרא אותה שוב.");
      const h = hs[Math.min(n, hs.length - 1)];
      return `💡 ${t("Hint", "רמז")} ${Math.min(n + 1, hs.length)}/${hs.length}: ${t(h.en, h.he)}`;
    };
    // run one command line: returns {lines: [{t, c}], note, open, clear}
    S.run = function (line) {
      const t = E.tx(W), res = { lines: [], note: null, open: null, clear: false };
      line = String(line || "").trim(); if (!line) return res;
      const raw = line;
      try {
        line = E.expandHistory(line, W.hist);
        if (line !== raw) res.lines.push({ t: line, c: "dim" }); // bash echoes the expanded command
        line = E.expandVars(E.expandAliases(line, W.aliases), E.envOf(W));
      } catch (e) { /* leave the line as typed; the tokenizer reports real syntax errors */ }
      W.hist.push(line === raw ? { cmd: line, at: W.now, host: W.at } : { cmd: line, raw, at: W.now, host: W.at });
      if (line === "tips") { res.lines.push({ t: (lab.tips || []).length ? (lab.tips || []).map(x => "💡 " + t(x.en, x.he).replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")).join("\n") : t("No tips for this lab.", "אין טיפים למעבדה הזאת."), c: "note" }); return res; }
      if (line === "hint" || line === "hints") { res.lines.push({ t: S.hint(), c: "note" }); return res; }
      if (line === "tasks") { res.lines.push({ t: (lab.tasks || []).map((tk, i) => `${S.done[tk.id] ? "✓" : S.current() === tk ? "▶" : " "} ${i + 1}. ${t(tk.t.en, tk.t.he).replace(/<[^>]+>/g, "")}`).join("\n"), c: "note" }); return res; }
      if (/^answer\s+\d+$/.test(line)) {
        const tk = S.current(); const n = +line.split(/\s+/)[1] - 1;
        if (!tk || !tk.ask) { res.lines.push({ t: t("There is no question to answer right now.", "אין עכשיו שאלה לענות עליה."), c: "err" }); return res; }
        const r = S.answer(tk.id, n);
        res.lines.push({ t: r.ok ? "✅ " + t(tk.ask.explain.en, tk.ask.explain.he) : "❌ " + (r.why ? t(r.why.en, r.why.he) : t("Not this one. Think about what breaks first, then try again.", "לא זאת. חשוב מה נשבר קודם, ונסה שוב.")), c: r.ok ? "ok" : "err" });
        return res;
      }
      if (line === "explain") { S.teach = !S.teach; res.lines.push({ t: S.teach ? t("Teacher's notes: on", "הערות המורה: פועל") : t("Teacher's notes: off", "הערות המורה: כבוי"), c: "note" }); return res; }
      let toks; try { toks = E.tokenize(line); } catch (e) { res.lines.push({ t: "bash: syntax error: " + e.message, c: "err" }); return res; }
      // split into a list of pipelines joined by && || ;
      const chain = []; let cur = []; toks.forEach(x => { if (x && x.op && /^(&&|\|\||;)$/.test(x.op)) { chain.push(cur, x.op); cur = []; } else cur.push(x); }); chain.push(cur);
      let last = 0;
      for (let i = 0; i < chain.length; i += 2) {
        const op = chain[i - 1];
        if (op === "&&" && last !== 0) continue;
        if (op === "||" && last === 0) continue;
        last = runPipeline(chain[i], res);
      }
      // a few seconds pass with every command, like real life (pods keep starting while you type)
      S.tick(lab.stepSec || 3);
      if (S.teach && res.note == null) {
        const argv = toks.filter(x => typeof x === "string");
        for (const f of E.explain.concat(lab.explain ? [lab.explain] : [])) {
          let n; try { n = f(argv, W, line); } catch (e) { n = null; }
          if (n && !W.noteSeen[n.key]) { W.noteSeen[n.key] = 1; res.note = t(n.en, n.he); break; }
        }
      }
      return res;
    };
    function runPipeline(parts, res) {
      // parts: strings and {op:"|"|">"|">>"|"2>"}
      const cmds = [[]], redir = [];
      for (let i = 0; i < parts.length; i++) {
        const x = parts[i];
        if (x && x.op === "|") cmds.push([]);
        else if (x && (x.op === ">" || x.op === ">>" || x.op === "2>")) { redir.push({ op: x.op, path: parts[i + 1] }); i++; }
        else cmds[cmds.length - 1].push(x);
      }
      let stdin = null, code = 0, errOut = [];
      for (const argv of cmds) {
        if (!argv.length) { res.lines.push({ t: "bash: syntax error near unexpected token `|'", c: "err" }); return 2; }
        const r = exec(argv, { W, session: S, stdin, lab });
        if (r.clear) res.clear = true;
        if (r.open) res.open = r.open;
        if (r.note) res.note = r.note;
        code = r.code != null ? r.code : r.err ? 1 : 0;
        if (r.err) { errOut.push(r.out); stdin = ""; } else stdin = r.out;
      }
      const out = stdin == null ? "" : String(stdin);
      const so = redir.find(r => r.op !== "2>"), se = redir.find(r => r.op === "2>");
      if (so) {
        const prev = so.op === ">>" ? (E.read(W, so.path) || "") : "";
        const w = E.writeFile({ W, session: S }, so.path, prev + out + (out && !out.endsWith("\n") ? "\n" : ""), false);
        if (w) { res.lines.push({ t: w.out, c: "err" }); return 1; }
      } else if (out) res.lines.push({ t: out, c: "" });
      if (!(se && se.path === "/dev/null")) errOut.filter(Boolean).forEach(e => res.lines.push({ t: e, c: "err" }));
      return code;
    }
    function exec(argv, ctx) {
      ctx.exec = (a, c2) => exec(a, Object.assign({}, ctx, c2 || {}));
      // VAR=value cmd: the variable exists for that command only (ctx.env); a bare VAR=value sets a shell variable
      const pre = {};
      while (argv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[0])) {
        const k = argv[0].slice(0, argv[0].indexOf("=")), v = argv[0].slice(k.length + 1);
        if (argv.length === 1) { E.envOf(W)[k] = v; return { out: "" }; }
        pre[k] = v; argv = argv.slice(1);
      }
      ctx.env = Object.assign({}, E.envOf(W), ctx.env || {}, pre);
      const name = argv[0], fn = C[name];
      if (!fn) {
        const t = E.tx(W);
        return { err: true, code: 127, out: `${name}: command not found` + (lab.commands ? t("   (type help to see what this lab understands)", "   (הקלד help כדי לראות מה המעבדה מכירה)") : "") };
      }
      try {
        const r = fn(argv, ctx);
        if (r == null) return { out: "" };
        if (typeof r === "string") return { out: r };
        return r;
      } catch (e) {
        if (e && e.out != null) return e;
        if (typeof console !== "undefined") console.error(e);
        return { err: true, out: `${name}: ${e && e.message ? e.message : e}` };
      }
    }
    S.exec = (argv, ctx) => exec(argv, Object.assign({ W, session: S, lab }, ctx || {}));
    check();
    return S;
  };

  // ---------------- queries used by task checks ----------------
  E.query = function (W) {
    const Q = {
      W,
      ran: (re) => W.hist.some(h => re.test(h.cmd) || (h.raw != null && re.test(h.raw))),
      ranOn: (host, re) => W.hist.some(h => h.host === host && re.test(h.cmd)),
      count: (re) => W.hist.filter(h => re.test(h.cmd)).length,
      file: (p, host) => E.read(W, p, host ? W.hosts[host] : undefined),
      at: () => W.at
    };
    E.queryExt.forEach(f => f(Q, W));
    return Q;
  };
})();
