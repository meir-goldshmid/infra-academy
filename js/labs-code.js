/* Labs engine plugin: Python and Go.
   A browser can't run real Python or Go, so each lab project declares an honest "behavior model": small functions
   that read the source files the student edits (regex and structure) and decide what the real tool would print.
   Everything around the code is modelled for real: interpreters on PATH, venvs with their own site-packages,
   PEP 668 on the system Python, pip / uv / pyproject.toml / uv.lock, go.mod / go.sum, the go test cache,
   background servers you can curl, shell jobs, signals and graceful shutdown, cron's minimal PATH.

   Lab API (call it from setup):
     E.code.project(W, dir, spec)        writes spec.files under dir and registers the model
     E.code.venv(W, dir, pkgs, {uv})     a venv that already exists (pkgs: ["fastapi", ...])
     python spec: scripts: {"worker.py": (P, run) => ({out, code})}
                  app: (P) => (req, proc) => ({status, body, ms, blocking, headers, log})   (ASGI app "module:app")
                  tests: (P) => [{file, name, pass, fail: [lines], where}]
                  stack: (P, req) => [frames]   (py-spy dump while a request blocks the event loop)
                  mypy: (P) => [lines]
     go spec:     tests: (P, o) => [{name, pass, log: [lines], race: text, hang: bool, ms}]
                  vet: (P) => [{file, line, col, msg, test}]     lint: (P) => [{file, line, col, msg, linter}]
                  app: (P) => (req, proc) => ({...}), ports: (P, env) => [8080], startLog: (P, env) => [lines]
                  graceful: (P) => ({ok, timeout, log: [lines]}), pprof: (P, proc) => ({total, rows: [[flat, cum, fn]], debug1})
     P = {W, dir, src(rel), code(rel) (comments stripped), has(rel, re), fn(rel, name) -> {async, body, line}, line(rel, re), files()} */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const I = root.INFRA = root.INFRA || {};
  const E = I.labEngine = I.labEngine || {};
  const C = E.cmds;
  const T = (ctx) => E.tx(ctx.W);
  const fail = (out, code) => ({ err: true, code: code == null ? 1 : code, out });
  const PYV = "3.13.5", PYMM = "3.13", GOV = "go1.27.5", UVV = "0.8.17", PIPV = "25.1.1";
  const SECURE_PATH = ["/usr/local/sbin", "/usr/local/bin", "/usr/sbin", "/usr/bin", "/sbin", "/bin"];
  const hex = (s, n) => { let out = "", i = 0; while (out.length < n) { let h = 2166136261 ^ i; const str = s + ":" + i; for (let j = 0; j < str.length; j++) { h ^= str.charCodeAt(j); h = Math.imul(h, 16777619); } out += (h >>> 0).toString(16).padStart(8, "0"); i++; } return out.slice(0, n); };
  const pn = (n) => String(n).toLowerCase().replace(/[-_.]+/g, "-");

  // ---------------- a small PyPI: name -> [version, deps] ----------------
  const PYPI = {
    fastapi: ["0.115.12", ["starlette", "pydantic", "typing-extensions"]], starlette: ["0.46.2", ["anyio"]],
    pydantic: ["2.11.4", ["pydantic-core", "annotated-types", "typing-extensions", "typing-inspection"]], "pydantic-core": ["2.33.2", ["typing-extensions"]],
    "annotated-types": ["0.7.0"], "typing-extensions": ["4.13.2"], "typing-inspection": ["0.4.0", ["typing-extensions"]],
    anyio: ["4.9.0", ["idna", "sniffio"]], idna: ["3.10"], sniffio: ["1.3.1"],
    uvicorn: ["0.34.2", ["click", "h11"]], click: ["8.1.8"], h11: ["0.16.0"], "uvicorn-worker": ["0.3.0", ["gunicorn", "uvicorn"]],
    gunicorn: ["23.0.0", ["packaging"]], packaging: ["25.0"],
    httpx: ["0.28.1", ["anyio", "certifi", "httpcore", "idna"]], httpcore: ["1.0.9", ["certifi", "h11"]], certifi: ["2025.4.26"],
    requests: ["2.32.3", ["charset-normalizer", "idna", "urllib3", "certifi"]], "charset-normalizer": ["3.4.2"], urllib3: ["2.4.0"],
    pytest: ["8.3.5", ["iniconfig", "packaging", "pluggy"]], iniconfig: ["2.1.0"], pluggy: ["1.5.0"], "pytest-asyncio": ["0.26.0", ["pytest"]],
    respx: ["0.22.0", ["httpx"]], tenacity: ["9.1.2"], ruff: ["0.11.8"], mypy: ["1.15.0", ["mypy-extensions", "typing-extensions"]], "mypy-extensions": ["1.1.0"],
    "py-spy": ["0.4.0"], "python-dotenv": ["1.1.0"], structlog: ["25.3.0"], "prometheus-client": ["0.21.1"], pip: [PIPV]
  };
  const BINS = { pytest: ["pytest", "py.test"], ruff: ["ruff"], mypy: ["mypy"], uvicorn: ["uvicorn"], gunicorn: ["gunicorn"], httpx: ["httpx"], "py-spy": ["py-spy"] };
  const IMPORT2DIST = { yaml: "pyyaml", dotenv: "python-dotenv", uvicorn_worker: "uvicorn-worker", _pytest: "pytest", prometheus_client: "prometheus-client" };
  const STDLIB = new Set(("abc argparse array asyncio atexit base64 bisect calendar collections concurrent contextlib contextvars copy csv dataclasses datetime decimal difflib enum errno faulthandler fnmatch fractions functools gc getpass glob gzip hashlib heapq hmac html http importlib inspect io ipaddress itertools json logging math mimetypes multiprocessing numbers operator os pathlib pickle platform pprint queue random re secrets select selectors shlex shutil signal socket sqlite3 ssl stat statistics string struct subprocess sys sysconfig tempfile textwrap threading time timeit tomllib traceback tracemalloc types typing unittest urllib uuid venv warnings weakref zipfile zoneinfo __future__").split(" "));
  const PEP668 = `error: externally-managed-environment

× This environment is externally managed
╰─> To install Python packages system-wide, try apt install
    python3-xyz, where xyz is the package you are trying to
    install.

    If you wish to install a non-Debian-packaged Python package,
    create a virtual environment using python3 -m venv path/to/venv.
    Then use path/to/venv/bin/python3 and path/to/venv/bin/pip. Make
    sure you have python3-full installed.

    If you wish to install a non-Debian packaged Python application,
    it may be easiest to use pipx install xyz, which will manage a
    virtual environment for you. Make sure you have pipx installed.

    See /usr/share/doc/python3.13/README.venv for more information.

note: If you believe this is a mistake, please contact your Python installation or OS distribution provider. You can override this, at the risk of breaking your Python installation or OS, by passing --break-system-packages.
hint: See PEP 668 for the detailed specification.`;

  // ---------------- world state ----------------
  E.inits.push(function (W) {
    W.code = { venvs: {}, projects: {}, sys: { pkgs: { pip: PIPV } }, procs: [], jobs: [], pid: 4100, log: [], cpus: 16, bins: {}, goCache: {}, cronMin: 0 };
  });
  const rec = (W, kind, d) => { W.code.log.push(Object.assign({ kind, at: W.now }, d || {})); };
  E.code = {};
  E.code.project = function (W, dir, spec) {
    dir = E.norm(W, dir); W.code.projects[dir] = spec; W.code.on = true;
    Object.keys(spec.files || {}).forEach(rel => E.write(W, dir + "/" + rel, spec.files[rel]));
    E.host(W).dirs.push(dir);
    return dir;
  };
  E.code.venv = function (W, dir, pkgs, o) { const abs = E.norm(W, dir); mkVenv(W, abs, o || {}); const env = venvEnv(W, abs); resolve((pkgs || []).map(n => ({ name: n }))).forEach(([n, v]) => { env.pkgs[n] = v; }); return abs; };
  // a uv project that was already locked and synced (pyproject.toml must be in spec.files)
  E.code.uvProject = function (W, dir) {
    const abs = E.norm(W, dir), pj = readPyproject(E.read(W, abs + "/pyproject.toml") || "");
    writeLock(W, abs, pj); mkVenv(W, abs + "/.venv", { uv: true });
    const lock = readLock(E.read(W, abs + "/uv.lock")), env = venvEnv(W, abs + "/.venv");
    Object.keys(lock.pkgs).forEach(n => { env.pkgs[n] = lock.pkgs[n]; });
    return abs;
  };
  function projectOf(W, p) { let best = null; Object.keys(W.code.projects).forEach(d => { if ((p === d || p.startsWith(d + "/")) && (!best || d.length > best.length)) best = d; }); return best; }

  // ---------------- source helpers for behavior models ----------------
  function stripC(src, rel) {
    const go = /\.go$/.test(rel || ""), out = [];
    let inBlock = false;
    String(src).split("\n").forEach(line => {
      let o = "", q = null;
      for (let i = 0; i < line.length; i++) {
        const c = line[i];
        if (inBlock) { if (c === "*" && line[i + 1] === "/") { inBlock = false; i++; } continue; }
        if (q) { o += c; if (c === "\\") { o += line[++i] || ""; continue; } if (c === q) q = null; continue; }
        if (c === '"' || c === "'" || (go && c === "`")) { q = c; o += c; continue; }
        if (!go && c === "#") break;
        if (go && c === "/" && line[i + 1] === "/") break;
        if (go && c === "/" && line[i + 1] === "*") { inBlock = true; i++; continue; }
        o += c;
      }
      out.push(o);
    });
    return out.join("\n");
  }
  const lineOf = (src, re) => { const ls = String(src || "").split("\n"); for (let i = 0; i < ls.length; i++) if (re.test(ls[i])) return i + 1; return 0; };
  // the body of a function: Go by matching braces, Python by indentation
  function funcBody(src, name, go) {
    const lines = String(src).split("\n");
    if (go) {
      const re = new RegExp("func\\s+(\\([^)]*\\)\\s*)?" + name + "\\s*\\(");
      const m = re.exec(src); if (!m) return null;
      let i = src.indexOf("{\n", m.index); if (i < 0) i = src.indexOf("{", m.index); if (i < 0) return null;
      let d = 0, j = i;
      for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}") { d--; if (!d) break; } }
      return { async: false, body: src.slice(i + 1, j), line: src.slice(0, m.index).split("\n").length };
    }
    const re = new RegExp("^([ \\t]*)(async\\s+)?def\\s+" + name + "\\s*\\(");
    const k = lines.findIndex(l => re.test(l)); if (k < 0) return null;
    const ind = lines[k].match(re)[1].length, isAsync = !!lines[k].match(re)[2];
    let s = k; while (s < lines.length && !/:\s*$/.test(lines[s])) s++;
    const body = [];
    for (let i = s + 1; i < lines.length; i++) { const l = lines[i]; if (l.trim() && (l.match(/^\s*/)[0].length <= ind)) break; body.push(l); }
    return { async: isAsync, body: body.join("\n"), line: k + 1 };
  }
  function mkP(W, dir, snap) {
    const src = (rel) => snap ? (snap[rel] != null ? snap[rel] : null) : E.read(W, dir + "/" + rel);
    const P = {
      W, dir, src, snap,
      files: () => snap ? Object.keys(snap) : E.walk(W, dir).map(p => p.slice(dir.length + 1)).filter(r => !/^(\.venv|venv|bin)\//.test(r)),
      code: (rel) => stripC(src(rel) || "", rel),
      has: (rel, re) => re.test(P.code(rel)),
      fn: (rel, name) => funcBody(P.code(rel), name, /\.go$/.test(rel)),
      line: (rel, re) => lineOf(src(rel) || "", re),
      go: () => P.files().filter(f => /\.go$/.test(f) && !/_test\.go$/.test(f) && !f.includes("/")).map(f => P.code(f)).join("\n")
    };
    return P;
  }
  function snapshot(W, dir) { const o = {}; E.walk(W, dir).forEach(p => { const rel = p.slice(dir.length + 1); if (!/^(\.venv|venv|bin)\//.test(rel)) o[rel] = E.read(W, p); }); return o; }
  E.code.stripComments = stripC; E.code.funcBody = funcBody; E.code.lineOf = lineOf;

  // ---------------- environments: system python and venvs ----------------
  const sysEnv = (W) => ({ kind: "sys", path: "/usr", bin: "/usr/bin", py: "/usr/bin/python3", pkgs: W.code.sys.pkgs, managed: true, pip: true, site: "/usr/lib/python3/dist-packages" });
  const venvEnv = (W, v) => ({ kind: "venv", path: v, bin: v + "/bin", py: v + "/bin/python", pkgs: W.code.venvs[v].pkgs, managed: false, pip: W.code.venvs[v].pip, site: v + "/lib/python" + PYMM + "/site-packages", uv: W.code.venvs[v].uv });
  const PYNAMES = ["python", "python3", "python" + PYMM];
  const hasBin = (env, name) => Object.keys(BINS).some(p => env.pkgs[p] && BINS[p].includes(name));
  function pathDirs(ctx) { return ctx.sudo ? SECURE_PATH : String((ctx.env || E.envOf(ctx.W)).PATH || "").split(":").filter(Boolean); }
  function lookup(ctx, name) {
    const W = ctx.W;
    for (const d of pathDirs(ctx)) {
      const vp = d.replace(/\/bin\/?$/, "");
      if (vp !== d && W.code.venvs[vp]) {
        const env = venvEnv(W, vp);
        if (PYNAMES.includes(name)) return env;
        if (/^pip3?$/.test(name)) { if (env.pip) return env; continue; }
        if (hasBin(env, name)) return env;
        continue;
      }
      if (d === "/usr/bin") { const env = sysEnv(W); if (name === "python3" || name === "python" + PYMM) return env; if (/^pip3?$/.test(name)) return env; if (hasBin(env, name)) return env; }
    }
    return null;
  }
  function mkVenv(W, abs, o) {
    o = o || {}; const pip = o.pip != null ? o.pip : !o.uv;
    W.code.venvs[abs] = { pkgs: pip ? { pip: PIPV } : {}, uv: !!o.uv, pip, created: W.now };
    const h = E.host(W); h.dirs.push(abs, abs + "/bin", abs + "/lib");
    E.write(W, abs + "/pyvenv.cfg", o.uv
      ? `home = /usr/bin\nimplementation = CPython\nuv = ${UVV}\nversion_info = ${PYV}\ninclude-system-site-packages = false\n`
      : `home = /usr/bin\ninclude-system-site-packages = false\nversion = ${PYV}\nexecutable = /usr/bin/python${PYMM}\ncommand = /usr/bin/python3 -m venv ${abs}\n`);
    E.write(W, abs + "/.gitignore", "*\n");
    E.write(W, abs + "/bin/activate", `# This file must be used with "source bin/activate" *from bash*\n# You cannot run it directly\n\ndeactivate () { ... }\n\nVIRTUAL_ENV=${abs}\nexport VIRTUAL_ENV\n\n_OLD_VIRTUAL_PATH="$PATH"\nPATH="$VIRTUAL_ENV/bin:$PATH"\nexport PATH\n\nPS1="(${abs.split("/").pop()}) \${PS1:-}"\n`);
    E.write(W, abs + "/bin/python", `(symlink) python -> /usr/bin/python${PYMM}\n`);
    ["python", "python3", "python" + PYMM, "pip", "pip3"].concat([].concat(...Object.values(BINS))).forEach(n => { C[abs + "/bin/" + n] = pathCmd; });
  }

  // ---------------- background output: jobs and async lines ----------------
  function nextJob(W) { const used = W.code.jobs.filter(j => !j.reported).map(j => j.n); let n = 1; while (used.includes(n)) n++; return n; }
  const jobLine = (j, status, plus) => `[${j.n}]${plus ? "+" : "-"}  ${E.pad(status, 24)}${j.cmd}`;
  function flush(W) {
    const out = [];
    W.code.jobs.forEach(j => {
      if (j.reported) return;
      if (j.kind === "curl" && (j.done || j.endAt <= W.now + 1e-9)) {
        j.done = true; j.reported = true;
        if (!j.quiet && j.text) out.push(j.text);
        out.push(jobLine(j, j.code ? "Exit " + j.code : "Done", true));
      } else if (j.kind === "server" && j.done) { j.reported = true; if (j.text) out.push(j.text); out.push(jobLine(j, j.status || "Done", true)); }
    });
    W.code.jobs = W.code.jobs.filter(j => !j.reported);
    return out.join("\n");
  }
  function withFlush(ctx, r) {
    const pre = flush(ctx.W); if (!pre) return r;
    if (r == null) return pre;
    if (typeof r === "string") return pre + (r ? "\n" + r : "");
    return Object.assign({}, r, { out: pre + (r.out ? "\n" + r.out : "") });
  }

  // ---------------- python ----------------
  function parseImports(src) {
    const out = [];
    String(src).split("\n").forEach((l, i) => {
      let m = l.match(/^\s*import\s+([\w.]+(?:\s+as\s+\w+)?(?:\s*,\s*[\w.]+(?:\s+as\s+\w+)?)*)/);
      if (m) m[1].split(",").forEach(x => out.push({ mod: x.trim().split(/\s+/)[0].split(".")[0], line: i + 1, text: l.trim() }));
      else if ((m = l.match(/^\s*from\s+([\w.]+)\s+import\b/))) out.push({ mod: m[1].split(".")[0], line: i + 1, text: l.trim() });
    });
    return out;
  }
  function missingImport(W, src, env, abs, extraDirs) {
    const dirs = [abs ? abs.replace(/\/[^/]+$/, "") : E.host(W).cwd].concat(extraDirs || []);
    for (const im of parseImports(stripC(src, "x.py"))) {
      if (!im.mod || STDLIB.has(im.mod)) continue;
      if (dirs.some(d => E.read(W, d + "/" + im.mod + ".py") != null || E.isDir(W, d + "/" + im.mod))) continue;
      const dist = pn(IMPORT2DIST[im.mod] || im.mod);
      if (!Object.keys(env.pkgs).some(k => pn(k) === dist)) return im;
    }
    return null;
  }
  const traceback = (file, im) => `Traceback (most recent call last):\n  File "${file}", line ${im.line}, in <module>\n    ${im.text}\nModuleNotFoundError: No module named '${im.mod}'`;
  function pyCmd(a, ctx, env) {
    const W = ctx.W;
    if (!env) {
      if (a[0] === "python") return fail("Command 'python' not found, did you mean:\n  command 'python3' from deb python3\n  command 'python' from deb python-is-python3", 127);
      return fail(`bash: ${a[0]}: command not found`, 127);
    }
    let args = a.slice(1);
    while (args.length && /^-[uIBsO]+$/.test(args[0])) args = args.slice(1);
    if (!args.length) return T(ctx)(`Python ${PYV} (main, Jun 25 2025, 18:55:22) [GCC 14.2.0] on linux\n(the interactive REPL is not simulated: run a file, python -c "...", or python -m <module>)`, `Python ${PYV} (main, Jun 25 2025, 18:55:22) [GCC 14.2.0] on linux\n(ה-REPL האינטראקטיבי לא מדומה: הרץ קובץ, python -c "...", או python -m <module>)`);
    if (args[0] === "-V" || args[0] === "--version") return "Python " + PYV;
    if (args[0] === "-m") return pyModule(env, args[1], args.slice(2), ctx);
    if (args[0] === "-c") return pyInline(env, args[1] || "", ctx);
    return runScript(env, args[0], args.slice(1), ctx);
  }
  function pyInline(env, code, ctx) {
    const W = ctx.W, im = missingImport(W, code.replace(/;\s*/g, "\n"), env, null);
    if (im) return fail(`Traceback (most recent call last):\n  File "<string>", line 1, in <module>\n    ${im.text}\nModuleNotFoundError: No module named '${im.mod}'`);
    const out = [], re = /print\(((?:[^()]|\([^()]*\))*)\)/g; let m;
    while ((m = re.exec(code))) {
      const x = m[1].trim(); let v;
      if (x === "sys.executable") v = env.py;
      else if (x === "sys.prefix") v = env.kind === "venv" ? env.path : "/usr";
      else if (x === "sys.base_prefix") v = "/usr";
      else if (x === "sys.version") v = `${PYV} (main, Jun 25 2025, 18:55:22) [GCC 14.2.0]`;
      else if (x === "sys.path") v = `['', '/usr/lib/python313.zip', '/usr/lib/python${PYMM}', '/usr/lib/python${PYMM}/lib-dynload', '${env.site}']`;
      else if (/^(os\.cpu_count\(\)|os\.process_cpu_count\(\)|multiprocessing\.cpu_count\(\)|len\(os\.sched_getaffinity\(0\)\))$/.test(x)) v = String(W.code.cpus);
      else if (/^(\w+)\.__version__$/.test(x)) { const n = pn(x.split(".")[0]); v = env.pkgs[n] || ""; }
      else if (/^(["']).*\1$/.test(x)) v = x.slice(1, -1);
      else v = "";
      out.push(v);
    }
    return out.join("\n");
  }
  function runScript(env, file, args, ctx) {
    const W = ctx.W, abs = E.norm(W, file), src = E.read(W, abs);
    if (src == null) return fail(`${env.kind === "venv" ? env.py : "/usr/bin/python3"}: can't open file '${abs}': [Errno 2] No such file or directory`, 2);
    const im = missingImport(W, src, env, abs);
    if (im) { rec(W, "py", { file: abs, env: env.path, ok: false, mod: im.mod, cron: !!ctx.cron }); return fail(traceback(abs, im)); }
    const dir = projectOf(W, abs), spec = dir && W.code.projects[dir], rel = dir ? abs.slice(dir.length + 1) : null;
    const fn = spec && spec.scripts && spec.scripts[rel];
    let r = fn ? fn(mkP(W, dir), { env, ctx, args, W }) : "";
    if (r == null) r = ""; if (typeof r === "string") r = { out: r };
    rec(W, "py", { file: abs, env: env.path, ok: !r.code, out: r.out, cron: !!ctx.cron });
    return r.code ? fail(r.out, r.code) : r.out;
  }
  function pyModule(env, mod, rest, ctx) {
    const W = ctx.W, exe = env.kind === "venv" ? env.py : "/usr/bin/python3";
    if (!mod) return fail("Argument expected for the -m option", 2);
    if (mod === "venv") {
      const dir = rest.find(x => !x.startsWith("-"));
      if (!dir) return fail("usage: venv [-h] [--system-site-packages] [--symlinks | --copies] [--clear]\n            [--upgrade] [--without-pip] [--prompt PROMPT] [--upgrade-deps]\n            [--without-scm-ignore-files]\n            ENV_DIR [ENV_DIR ...]\nvenv: error: the following arguments are required: ENV_DIR", 2);
      const abs = E.norm(W, dir);
      if (!ctx.sudo && !abs.startsWith(E.host(W).home) && !abs.startsWith("/tmp")) return fail(`Error: [Errno 13] Permission denied: '${abs}'`);
      mkVenv(W, abs, { pip: !rest.includes("--without-pip") }); rec(W, "venv", { path: abs, by: "venv" });
      return "";
    }
    if (mod === "pip") { if (!env.pip && env.kind === "venv") return fail(`${exe}: No module named pip`); return pip(env, rest, ctx); }
    const tool = { pytest: "pytest", uvicorn: "uvicorn", gunicorn: "gunicorn", mypy: "mypy", ruff: "ruff" }[mod];
    if (tool) { if (!env.pkgs[tool]) return fail(`${exe}: No module named ${mod}`); return TOOLS[tool](env, rest, ctx, "python -m " + mod); }
    if (mod === "py_compile") return "";
    return fail(`${exe}: No module named ${mod}`);
  }

  // ---------------- requirements, pyproject.toml, uv.lock ----------------
  const parseSpec = (s) => { const m = String(s).trim().match(/^([A-Za-z0-9_.-]+)\s*(?:\[[^\]]*\])?\s*(==|>=|<=|~=|!=|>|<)?\s*([^;,\s]*)/); return m ? { name: pn(m[1]), op: m[2] || "", ver: m[3] || "", raw: String(s).trim() } : null; };
  const parseReqs = (txt) => String(txt).split("\n").map((l, i) => ({ l: l.replace(/#.*/, "").trim(), i })).filter(x => x.l && !x.l.startsWith("-")).map(x => Object.assign(parseSpec(x.l) || {}, { line: x.i + 1 }));
  function resolve(reqs) { // -> [[name, ver, parent]] including dependencies, or throws {missing}
    const out = {}, par = {}, walk = (name, ver, from) => { name = pn(name); if (out[name]) return; const p = PYPI[name]; if (!p) throw { missing: name }; out[name] = ver || p[0]; par[name] = from; (p[1] || []).forEach(d => walk(d, "", name)); };
    reqs.forEach(r => walk(r.name, r.op === "==" ? r.ver : "", null));
    return Object.keys(out).sort().map(n => [n, out[n], par[n]]);
  }
  const noDist = (n) => fail(`ERROR: Could not find a version that satisfies the requirement ${n} (from versions: none)\nERROR: No matching distribution found for ${n}`);
  function pip(env, args, ctx) {
    const W = ctx.W, sub = args[0];
    if (!sub || sub === "help" || sub === "--help") return "Usage:\n  pip <command> [options]\n\nCommands:\n  install    Install packages.\n  uninstall  Uninstall packages.\n  freeze     Output installed packages in requirements format.\n  list       List installed packages.\n  show       Show information about installed packages.";
    if (sub === "--version" || sub === "-V") return `pip ${PIPV} from ${env.site}/pip (python ${PYMM})`;
    const names = Object.keys(env.pkgs).sort();
    if (sub === "list") { const w = Math.max(7, ...names.map(n => n.length)); return [E.pad("Package", w + 1) + "Version", "-".repeat(w) + " " + "-".repeat(8)].concat(names.map(n => E.pad(n, w + 1) + env.pkgs[n])).join("\n"); }
    if (sub === "freeze") return names.filter(n => n !== "pip").map(n => `${n}==${env.pkgs[n]}`).join("\n");
    if (sub === "show") { const n = pn(args[1] || ""); if (!env.pkgs[n]) return fail(`WARNING: Package(s) not found: ${args[1] || ""}`); return `Name: ${n}\nVersion: ${env.pkgs[n]}\nLocation: ${env.site}\nRequires: ${((PYPI[n] || [])[1] || []).join(", ")}`; }
    if (sub === "uninstall") {
      if (env.managed && !args.includes("--break-system-packages")) return fail(PEP668);
      const out = []; args.slice(1).filter(x => !x.startsWith("-")).forEach(x => { const n = pn(x); if (env.pkgs[n]) { out.push(`Found existing installation: ${n} ${env.pkgs[n]}`, `Uninstalling ${n}-${env.pkgs[n]}:`, `  Successfully uninstalled ${n}-${env.pkgs[n]}`); delete env.pkgs[n]; } else out.push(`WARNING: Skipping ${x} as it is not installed.`); });
      return out.join("\n");
    }
    if (sub !== "install") return fail(`ERROR: unknown command "${sub}"`);
    const { _, f } = E.flags(args.slice(1), ["r", "requirement", "c", "constraint", "i", "index-url"]);
    if (env.managed && !f["break-system-packages"]) { rec(W, "pep668", { sudo: !!ctx.sudo }); return fail(PEP668); }
    const reqs = [];
    for (const file of f.$all("r").concat(f.$all("requirement"))) {
      const txt = E.read(W, file); if (txt == null) return fail(`ERROR: Could not open requirements file: [Errno 2] No such file or directory: '${file}'`);
      parseReqs(txt).forEach(r => reqs.push(Object.assign(r, { from: `-r ${file} (line ${r.line})` })));
    }
    _.forEach(s => { if (s === "." || f.e) { const pj = readPyproject(E.read(W, "pyproject.toml") || ""); pj.deps.forEach(d => reqs.push(parseSpec(d))); } else { const r = parseSpec(s); if (r) reqs.push(r); } });
    if (!reqs.length) return fail("ERROR: You must give at least one requirement to install (see \"pip help install\")");
    let all; try { all = resolve(reqs); } catch (e) { if (e.missing) return noDist(e.missing); throw e; }
    const out = [];
    if (env.kind === "sys" && E.host(W).user !== "root" && !ctx.sudo) out.push("Defaulting to user installation because normal site-packages is not writeable");
    const tops = new Set(reqs.map(r => r.name)), todo = all.filter(([n, v]) => env.pkgs[n] !== v || f.U || f.upgrade);
    reqs.forEach(r => { if (env.pkgs[r.name] && !todo.some(([n]) => n === r.name)) out.push(`Requirement already satisfied: ${r.name} in ${env.site} (${env.pkgs[r.name]})`); else out.push(`Collecting ${r.raw || r.name}${r.from ? ` (from ${r.from})` : ""}`, `  Downloading ${r.name.replace(/-/g, "_")}-${all.find(x => x[0] === r.name)[1]}-py3-none-any.whl.metadata (${(2 + r.name.length * 0.7).toFixed(1)} kB)`); });
    todo.filter(([n]) => !tops.has(n)).forEach(([n, , from]) => out.push(`Collecting ${n} (from ${from || [...tops][0]})`));
    if (!todo.length) return out.join("\n");
    todo.forEach(([n, v]) => { env.pkgs[n] = v; });
    out.push(`Installing collected packages: ${todo.map(x => x[0]).join(", ")}`, `Successfully installed ${todo.map(([n, v]) => n + "-" + v).join(" ")}`);
    rec(W, "pip", { env: env.path, pkgs: todo.map(x => x[0]) });
    return out.join("\n");
  }
  function readPyproject(txt) {
    const name = (txt.match(/^\s*name\s*=\s*"([^"]+)"/m) || [])[1] || "";
    const arr = (re) => { const m = txt.match(re); return m ? (m[1].match(/"([^"]+)"/g) || []).map(s => s.slice(1, -1)) : null; };
    const deps = arr(/^dependencies\s*=\s*\[([\s\S]*?)\]/m) || [];
    const dev = arr(/\[dependency-groups\][\s\S]*?^dev\s*=\s*\[([\s\S]*?)\]/m) || [];
    return { name, deps, dev, has: /^\[project\]/m.test(txt) };
  }
  const fmtArr = (list) => list.length ? "[\n" + list.map(s => `    "${s}",`).join("\n") + "\n]" : "[]";
  function setDeps(txt, list, dev) {
    if (!dev) return /^dependencies\s*=\s*\[[\s\S]*?\]/m.test(txt) ? txt.replace(/^dependencies\s*=\s*\[[\s\S]*?\]/m, "dependencies = " + fmtArr(list)) : txt.replace(/^\[project\]\n/m, "[project]\ndependencies = " + fmtArr(list) + "\n");
    if (/\[dependency-groups\][\s\S]*?^dev\s*=\s*\[[\s\S]*?\]/m.test(txt)) return txt.replace(/(\[dependency-groups\][\s\S]*?^)dev\s*=\s*\[[\s\S]*?\]/m, "$1dev = " + fmtArr(list));
    return txt.replace(/\n*$/, "\n") + "\n[dependency-groups]\ndev = " + fmtArr(list) + "\n";
  }
  function readLock(txt) {
    const pkgs = {}, re = /\[\[package\]\]\s*\nname = "([^"]+)"\nversion = "([^"]+)"\nsource = \{ registry/g; let m;
    while ((m = re.exec(txt || ""))) pkgs[m[1]] = m[2];
    const md = (txt || "").match(/\[package\.metadata\]\nrequires-dist = \[([\s\S]*?)\n?\]/), rd = (txt || "").match(/\[package\.metadata\.requires-dev\]\ndev = \[([\s\S]*?)\n?\]/);
    const specs = (s) => s ? [...s.matchAll(/\{ name = "([^"]+)"(?:, specifier = "([^"]+)")? \}/g)].map(x => x[1] + (x[2] || "")) : [];
    return { pkgs, requires: specs(md && md[1]), dev: specs(rd && rd[1]), ok: !!txt };
  }
  const specKey = (list) => list.map(s => { const p = parseSpec(s); return p ? p.name + p.op + p.ver : s; }).sort().join(",");
  function writeLock(W, root, pj) {
    const specs = (l) => l.map(parseSpec).filter(Boolean);
    const main = resolve(specs(pj.deps)), dev = resolve(specs(pj.dev)), all = {};
    main.concat(dev).forEach(([n, v]) => { all[n] = v; });
    const pname = pn(pj.name || root.split("/").pop());
    const blocks = Object.keys(all).sort().map(n => {
      const deps = (PYPI[n][1] || []).slice().sort();
      return `[[package]]\nname = "${n}"\nversion = "${all[n]}"\nsource = { registry = "https://pypi.org/simple" }\n` + (deps.length ? `dependencies = [\n${deps.map(d => `    { name = "${d}" },`).join("\n")}\n]\n` : "") +
        `wheels = [\n    { url = "https://files.pythonhosted.org/packages/${hex(n, 2)}/${hex(n + 1, 2)}/${hex(n + all[n], 60)}/${n.replace(/-/g, "_")}-${all[n]}-py3-none-any.whl", hash = "sha256:${hex(n + "@" + all[n], 64)}", size = ${5000 + (parseInt(hex(n, 4), 16) % 90000)} },\n]\n`;
    });
    const sp = (l) => specs(l).map(p => `{ name = "${p.name}"${p.op ? `, specifier = "${p.op}${p.ver}"` : ""} }`);
    const proj = `[[package]]\nname = "${pname}"\nversion = "0.1.0"\nsource = { virtual = "." }\n` + (pj.deps.length ? `dependencies = [\n${specs(pj.deps).map(p => `    { name = "${p.name}" },`).join("\n")}\n]\n` : "") +
      (pj.dev.length ? `\n[package.dev-dependencies]\ndev = [\n${specs(pj.dev).map(p => `    { name = "${p.name}" },`).join("\n")}\n]\n` : "") +
      `\n[package.metadata]\nrequires-dist = [${pj.deps.length ? "\n" + sp(pj.deps).map(x => "    " + x + ",").join("\n") + "\n" : ""}]\n` +
      (pj.dev.length ? `\n[package.metadata.requires-dev]\ndev = [\n${sp(pj.dev).map(x => "    " + x + ",").join("\n")}\n]\n` : "");
    blocks.push(proj); blocks.sort((x, y) => x.match(/name = "([^"]+)"/)[1].localeCompare(y.match(/name = "([^"]+)"/)[1]));
    E.write(W, root + "/uv.lock", `version = 1\nrevision = 2\nrequires-python = ">=${PYMM}"\n\n` + blocks.join("\n"));
    return { count: Object.keys(all).length + 1, main: main.map(x => x[0]) };
  }
  const projRoot = (W) => { let d = E.host(W).cwd; for (;;) { if (E.read(W, d + "/pyproject.toml") != null) return d; if (d === "/" || !d) return null; d = d.replace(/\/[^/]*$/, "") || "/"; } };
  const ms = (W, a, b) => (a + Math.floor(W.rand() * (b - a))) + "ms";
  function uvSync(ctx, root, o) {
    const W = ctx.W, out = [], rel = (p) => p.startsWith(E.host(W).cwd + "/") ? p.slice(E.host(W).cwd.length + 1) : p;
    const txt = E.read(W, root + "/pyproject.toml"), pj = readPyproject(txt || "");
    let lockTxt = E.read(W, root + "/uv.lock");
    if (o.frozen && lockTxt == null) return fail("error: Unable to find lockfile at `uv.lock`, but `--frozen` was provided. To create a lockfile, run `uv lock` or `uv sync`.", 2);
    let lock = readLock(lockTxt);
    const stale = lockTxt == null || specKey(lock.requires) !== specKey(pj.deps) || specKey(lock.dev) !== specKey(pj.dev);
    if (stale && o.locked) return fail(`Resolved ${Object.keys(lock.pkgs).length + 1} packages in ${ms(W, 2, 9)}\nerror: The lockfile at \`uv.lock\` needs to be updated, but \`--locked\` was provided. To update the lockfile, run \`uv lock\`.`, 2);
    if (!o.frozen) { if (stale) { try { writeLock(W, root, pj); } catch (e) { if (e.missing) return fail(`  × No solution found when resolving dependencies:\n  ╰─▶ Because ${e.missing} was not found in the package registry and your project depends on ${e.missing}, we can conclude that your project's requirements are unsatisfiable.`, 1); throw e; } lockTxt = E.read(W, root + "/uv.lock"); lock = readLock(lockTxt); } out.push(`Resolved ${Object.keys(lock.pkgs).length + 1} packages in ${ms(W, stale ? 180 : 1, stale ? 420 : 4)}`); }
    const vabs = root + "/.venv";
    if (!W.code.venvs[vabs]) { mkVenv(W, vabs, { uv: true }); out.push(`Using CPython ${PYV} interpreter at: /usr/bin/python${PYMM}`, `Creating virtual environment at: ${rel(vabs)}`); }
    const env = venvEnv(W, vabs);
    const want = {}; resolve(lock.requires.map(parseSpec).filter(Boolean).map(p => ({ name: p.name, op: "==", ver: lock.pkgs[p.name] }))).forEach(([n]) => { want[n] = lock.pkgs[n]; });
    if (!o.noDev) resolve(lock.dev.map(parseSpec).filter(Boolean).map(p => ({ name: p.name }))).forEach(([n]) => { want[n] = lock.pkgs[n] || PYPI[n][0]; });
    const add = Object.keys(want).filter(n => env.pkgs[n] !== want[n]).sort(), del = o.inexact ? [] : Object.keys(env.pkgs).filter(n => !(n in want) && !(n === "pip" && env.pip)).sort();
    rec(W, "uvsync", { root, locked: !!o.locked, frozen: !!o.frozen, changed: !!(add.length || del.length) });
    if (!add.length && !del.length) { out.push(`Audited ${Object.keys(want).length} packages in ${(W.rand() * 0.9 + 0.05).toFixed(2)}ms`); return { out: out.join("\n"), changed: false }; }
    if (add.length) out.push(`Prepared ${add.length} package${add.length > 1 ? "s" : ""} in ${ms(W, 60, 240)}`);
    if (del.length) out.push(`Uninstalled ${del.length} package${del.length > 1 ? "s" : ""} in ${ms(W, 1, 9)}`);
    if (add.length) out.push(`Installed ${add.length} package${add.length > 1 ? "s" : ""} in ${ms(W, 3, 30)}`);
    del.forEach(n => out.push(` - ${n}==${env.pkgs[n]}`)); add.forEach(n => out.push(` + ${n}==${want[n]}`));
    del.forEach(n => delete env.pkgs[n]); add.forEach(n => { env.pkgs[n] = want[n]; });
    return { out: out.join("\n"), changed: true };
  }
  C.uv = (a, ctx) => withFlush(ctx, uv(a, ctx));
  function uv(a, ctx) {
    const W = ctx.W, h = E.host(W), sub = a[1], rest = a.slice(2);
    if (!sub || sub === "help" || sub === "--help") return "An extremely fast Python package manager.\n\nUsage: uv [OPTIONS] <COMMAND>\n\nCommands:\n  run      Run a command or script\n  init     Create a new project\n  add      Add dependencies to the project\n  remove   Remove dependencies from the project\n  sync     Update the project's environment\n  lock     Update the project's lockfile\n  pip      Manage Python packages with a pip-compatible interface\n  venv     Create a virtual environment\n  python   Manage Python versions and installations";
    if (sub === "--version" || sub === "-V" || sub === "version" && !projRoot(W)) return "uv " + UVV;
    if (sub === "venv") {
      const dir = rest.find((x, i) => !x.startsWith("-") && !/^--?p(ython)?$/.test(rest[i - 1] || "")) || ".venv", abs = E.norm(W, dir);
      mkVenv(W, abs, { uv: true, pip: rest.includes("--seed") }); rec(W, "venv", { path: abs, by: "uv" });
      return `Using CPython ${PYV} interpreter at: /usr/bin/python${PYMM}\nCreating virtual environment at: ${dir}\nActivate with: source ${dir}/bin/activate`;
    }
    if (sub === "init") {
      if (E.read(W, "pyproject.toml") != null) return fail(`error: Project is already initialized in \`${h.cwd}\` (\`pyproject.toml\` file exists)`, 2);
      const name = rest.find(x => !x.startsWith("-")) || h.cwd.split("/").pop();
      E.write(W, "pyproject.toml", `[project]\nname = "${name}"\nversion = "0.1.0"\n` + (rest.includes("--bare") ? "" : `description = "Add your description here"\nreadme = "README.md"\n`) + `requires-python = ">=${PYMM}"\ndependencies = []\n`);
      if (!rest.includes("--bare")) { E.write(W, ".python-version", PYMM + "\n"); if (E.read(W, "main.py") == null) E.write(W, "main.py", `def main():\n    print("Hello from ${name}!")\n\n\nif __name__ == "__main__":\n    main()\n`); }
      rec(W, "uvinit", { dir: h.cwd });
      return `Initialized project \`${name}\``;
    }
    if (sub === "add" || sub === "remove") {
      const root = projRoot(W); if (!root) return fail("error: No `pyproject.toml` found in current directory or any parent directory", 2);
      const { _, f } = E.flags(rest, ["r", "requirements", "group"]);
      const dev = !!f.dev || f.group === "dev", txt = E.read(W, root + "/pyproject.toml"), pj = readPyproject(txt);
      let list = (dev ? pj.dev : pj.deps).slice();
      if (sub === "add") {
        const adds = _.map(parseSpec).filter(Boolean);
        for (const file of f.$all("r").concat(f.$all("requirements"))) { const t = E.read(W, file); if (t == null) return fail(`error: File not found: \`${file}\``, 2); parseReqs(t).forEach(r => adds.push(r)); }
        if (!adds.length) return fail("error: the following required arguments were not provided:\n  <PACKAGES|--requirements <REQUIREMENTS>>", 2);
        for (const r of adds) { if (!PYPI[r.name]) return fail(`  × No solution found when resolving dependencies:\n  ╰─▶ Because ${r.name} was not found in the package registry and your project depends on ${r.name}, we can conclude that your project's requirements are unsatisfiable.`); list = list.filter(s => (parseSpec(s) || {}).name !== r.name); list.push(r.op ? `${r.name}${r.op}${r.ver}` : `${r.name}>=${PYPI[r.name][0]}`); }
      } else {
        const rm = _.map(pn); const before = list.length; list = list.filter(s => !rm.includes((parseSpec(s) || {}).name));
        if (list.length === before) return fail(`error: The dependency \`${_[0]}\` could not be found in \`project.dependencies\``, 2);
      }
      list.sort();
      E.write(W, root + "/pyproject.toml", setDeps(txt, list, dev));
      const r = uvSync(ctx, root, {}); if (r.err) return r;
      rec(W, "uv" + sub, { root, dev });
      return r.out;
    }
    if (sub === "lock") {
      const root = projRoot(W); if (!root) return fail("error: No `pyproject.toml` found in current directory or any parent directory", 2);
      const pj = readPyproject(E.read(W, root + "/pyproject.toml")), lock = readLock(E.read(W, root + "/uv.lock"));
      const stale = !lock.ok || specKey(lock.requires) !== specKey(pj.deps) || specKey(lock.dev) !== specKey(pj.dev);
      if ((rest.includes("--check") || rest.includes("--locked")) && stale) return fail("error: The lockfile at `uv.lock` needs to be updated, but `--locked` was provided. To update the lockfile, run `uv lock`.", 2);
      let r; try { r = stale ? writeLock(W, root, pj) : { count: Object.keys(lock.pkgs).length + 1 }; } catch (e) { if (e.missing) return fail(`  × No solution found when resolving dependencies:\n  ╰─▶ Because ${e.missing} was not found in the package registry, we can conclude that your project's requirements are unsatisfiable.`); throw e; }
      rec(W, "uvlock", { root });
      return `Resolved ${r.count} packages in ${ms(W, stale ? 150 : 1, stale ? 400 : 5)}`;
    }
    if (sub === "sync") {
      const root = projRoot(W); if (!root) return fail("error: No `pyproject.toml` found in current directory or any parent directory", 2);
      const r = uvSync(ctx, root, { locked: rest.includes("--locked"), frozen: rest.includes("--frozen"), noDev: rest.includes("--no-dev"), inexact: rest.includes("--inexact") });
      return r.err ? r : r.out;
    }
    if (sub === "run") {
      let i = 0; const o = {};
      while (i < rest.length && rest[i].startsWith("-")) { if (rest[i] === "--") { i++; break; } o[rest[i].replace(/^-+/, "")] = true; if (rest[i] === "--with") i++; i++; }
      const cmd = rest.slice(i); if (!cmd.length) return fail("Provide a command or script to invoke with `uv run <command>` or `uv run <script>.py`.", 2);
      const root = projRoot(W); let pre = "", venv = null;
      if (root) {
        if (!o["no-sync"]) { const r = uvSync(ctx, root, { locked: o.locked, frozen: o.frozen, noDev: o["no-dev"] }); if (r.err) return r; if (r.changed) pre = r.out.split("\n").filter(l => !/^(Resolved|Audited)/.test(l)).join("\n"); }
        venv = root + "/.venv";
      } else { const v = E.envOf(W).VIRTUAL_ENV || (W.code.venvs[E.norm(W, ".venv")] ? E.norm(W, ".venv") : null); venv = v && W.code.venvs[v] ? v : null; }
      const env = Object.assign({}, ctx.env || E.envOf(W));
      if (venv && W.code.venvs[venv]) { env.PATH = venv + "/bin:" + env.PATH; env.VIRTUAL_ENV = venv; }
      const argv = /\.py$/.test(cmd[0]) ? ["python"].concat(cmd) : cmd;
      rec(W, "uvrun", { cmd: argv.join(" "), root });
      const r = ctx.exec(argv, { env, sudo: false });
      const code = r.code != null ? r.code : r.err ? 1 : 0;
      rec(W, "uvrunres", { cmd: argv.join(" "), ok: !code });
      return Object.assign({}, r, { out: (pre ? pre + "\n" : "") + (r.out || "") });
    }
    if (sub === "pip") {
      const op = rest[0], { f } = E.flags(rest.slice(1), ["r", "python", "p"]);
      if (f.system) { if (op === "install" && !f["break-system-packages"]) return fail("error: The interpreter at /usr is externally managed, and indicates the following:\n\n  To install Python packages system-wide, try apt install\n  python3-xyz, where xyz is the package you are trying to\n  install.\n\nConsider creating a virtual environment with `uv venv`.", 2); }
      const v = E.envOf(W).VIRTUAL_ENV && W.code.venvs[E.envOf(W).VIRTUAL_ENV] ? E.envOf(W).VIRTUAL_ENV : (W.code.venvs[E.norm(W, ".venv")] ? E.norm(W, ".venv") : null);
      if (!v && !f.system) return fail("error: No virtual environment found; run `uv venv` to create an environment, or pass `--system` to install into a non-virtual environment", 2);
      const env = v ? venvEnv(W, v) : sysEnv(W);
      if (op === "list" || op === "freeze") return pip(Object.assign({}, env, { managed: false }), [op], ctx);
      if (op === "install") {
        const r = pip(Object.assign({}, env, { managed: false }), ["install"].concat(rest.slice(1).filter(x => x !== "--system")), ctx);
        if (r && r.err) return r.out.startsWith("ERROR: Could not find") ? fail(`  × No solution found when resolving dependencies:\n  ╰─▶ Because ${(r.out.match(/requirement (\S+)/) || [])[1]} was not found in the package registry, we can conclude that your requirements are unsatisfiable.`) : r;
        const n = (r.match(/^Successfully installed (.*)$/m) || [null, ""])[1].split(" ").filter(Boolean);
        return `Using Python ${PYV} environment at: ${v ? v.replace(E.host(W).cwd + "/", "") : "/usr"}\nResolved ${n.length || 1} packages in ${ms(W, 80, 300)}\n` + (n.length ? `Installed ${n.length} packages in ${ms(W, 3, 20)}\n` + n.map(x => " + " + x.replace(/-(\d[^-]*)$/, "==$1")).join("\n") : "Audited 1 package in 0.02ms");
      }
      return fail(`error: unrecognized subcommand '${op}'`, 2);
    }
    if (sub === "python") return rest[0] === "list" ? `cpython-${PYV}-linux-x86_64-gnu     /usr/bin/python${PYMM}\ncpython-3.14.2-linux-x86_64-gnu     <download available>` : "uv python: list | install | pin";
    if (sub === "tree") { const root = projRoot(W); const lock = readLock(root && E.read(W, root + "/uv.lock")); if (!root || !lock.ok) return fail("error: No `pyproject.toml` found in current directory or any parent directory", 2); const pj = readPyproject(E.read(W, root + "/pyproject.toml")); return `${pn(pj.name)} v0.1.0\n` + lock.requires.map(s => { const n = parseSpec(s).name; return `├── ${n} v${lock.pkgs[n]}` + ((PYPI[n] || [])[1] || []).map(d => `\n│   ├── ${d} v${lock.pkgs[d] || PYPI[d][0]}`).join(""); }).join("\n"); }
    return fail(`error: unrecognized subcommand '${sub}'`, 2);
  }

  // ---------------- path-named commands: .venv/bin/python, /usr/bin/python3, ./bin/server ----------------
  function pathCmd(a, ctx) {
    const W = ctx.W, abs = E.norm(W, a[0]);
    if (W.code.bins[abs]) return withFlush(ctx, runBinary(a, ctx, abs));
    const m = abs.match(/^(.*)\/bin\/([^/]+)$/);
    if (m && W.code.venvs[m[1]]) {
      const env = venvEnv(W, m[1]), n = m[2];
      if (PYNAMES.includes(n)) return withFlush(ctx, pyCmd(["python"].concat(a.slice(1)), ctx, env));
      if (n === "activate") return fail(`bash: ${a[0]}: Permission denied`, 126);
      if (/^pip3?$/.test(n)) return env.pip ? pip(env, a.slice(1), ctx) : fail(`bash: ${a[0]}: No such file or directory`, 127);
      const tool = Object.keys(BINS).find(p => BINS[p].includes(n));
      if (tool && env.pkgs[tool] && TOOLS[tool]) return withFlush(ctx, TOOLS[tool](env, a.slice(1), ctx, n));
      return fail(`bash: ${a[0]}: No such file or directory`, 127);
    }
    if (/^\/usr\/bin\/python3(\.\d+)?$/.test(abs)) return withFlush(ctx, pyCmd(["python3"].concat(a.slice(1)), ctx, sysEnv(W)));
    if (/^\/usr\/bin\/pip3?$/.test(abs)) return pip(sysEnv(W), a.slice(1), ctx);
    return fail(`bash: ${a[0]}: No such file or directory`, 127);
  }
  ["/usr/bin/python3", "/usr/bin/python" + PYMM, "/usr/bin/pip", "/usr/bin/pip3"].forEach(p => { C[p] = pathCmd; });
  [".venv", "venv", "./.venv", "./venv"].forEach(b => ["python", "python3", "python" + PYMM, "pip", "pip3", "activate"].concat([].concat(...Object.values(BINS))).forEach(n => { C[b + "/bin/" + n] = pathCmd; }));

  // python / pip / tools by name: found on PATH like a real shell (sudo uses secure_path)
  PYNAMES.forEach(n => { C[n] = (a, ctx) => withFlush(ctx, pyCmd(a, ctx, lookup(ctx, a[0]))); });
  C.pip = C.pip3 = (a, ctx) => { const env = lookup(ctx, a[0]); if (!env) return fail(`bash: ${a[0]}: command not found`, 127); return pip(env, a.slice(1), ctx); };
  const toolCmd = (tool) => (a, ctx) => { const env = lookup(ctx, a[0]); if (!env) return fail(`bash: ${a[0]}: command not found`, 127); return withFlush(ctx, TOOLS[tool](env, a.slice(1), ctx, a[0])); };

  { // source .venv/bin/activate, deactivate
    const prev = C.source;
    C.source = C["."] = (a, ctx) => {
      const W = ctx.W, p = a[1] && E.norm(W, a[1]), m = p && p.match(/^(.*)\/bin\/activate(\.fish|\.csh)?$/);
      if (m && W.code && W.code.venvs[m[1]]) {
        const env = E.envOf(W), h = E.host(W);
        if (env.VIRTUAL_ENV) env.PATH = env.PATH.split(":").filter(d => d !== env.VIRTUAL_ENV + "/bin").join(":");
        env.VIRTUAL_ENV = m[1]; env.VIRTUAL_ENV_PROMPT = m[1].split("/").pop(); env.PATH = m[1] + "/bin:" + env.PATH;
        h.promptPrefix = "(" + env.VIRTUAL_ENV_PROMPT + ") ";
        rec(W, "activate", { path: m[1] });
        return "";
      }
      return prev ? prev(a, ctx) : fail(`bash: ${a[1]}: No such file or directory`);
    };
    C.deactivate = (a, ctx) => {
      const W = ctx.W, env = E.envOf(W); if (!env.VIRTUAL_ENV) return fail("bash: deactivate: command not found", 127);
      env.PATH = env.PATH.split(":").filter(d => d !== env.VIRTUAL_ENV + "/bin").join(":"); delete env.VIRTUAL_ENV; delete env.VIRTUAL_ENV_PROMPT; delete E.host(W).promptPrefix;
      rec(W, "deactivate", {}); return "";
    };
  }
  { // which: follow PATH for the tools this plugin knows
    const prev = C.which;
    const fixed = { uv: "/home/dev/.local/bin/uv", uvx: "/home/dev/.local/bin/uvx", go: "/usr/local/go/bin/go", gofmt: "/usr/local/go/bin/gofmt", "golangci-lint": "/home/dev/go/bin/golangci-lint", "py-spy": "/usr/local/bin/py-spy", hey: "/home/dev/go/bin/hey" };
    const known = PYNAMES.concat(["pip", "pip3"], [].concat(...Object.values(BINS)));
    C.which = (a, ctx) => {
      if (!ctx.W.code || !a.slice(1).some(x => known.includes(x) || fixed[x])) return prev(a, ctx);
      const all = a.includes("-a"), out = [];
      a.slice(1).filter(x => !x.startsWith("-")).forEach(x => {
        if (fixed[x]) { out.push(fixed[x]); return; }
        if (!known.includes(x)) { const r = prev(["which", x], ctx); if (typeof r === "string" && r) out.push(r); return; }
        pathDirs(ctx).forEach(d => {
          if (!all && out.some(o => o.endsWith("/" + x))) return;
          const vp = d.replace(/\/bin\/?$/, "");
          if (vp !== d && ctx.W.code.venvs[vp]) { const env = venvEnv(ctx.W, vp); if (PYNAMES.includes(x) || (/^pip3?$/.test(x) && env.pip) || hasBin(env, x)) out.push(d.replace(/\/$/, "") + "/" + x); }
          else if (d === "/usr/bin" && (x === "python3" || x === "python" + PYMM || /^pip3?$/.test(x) || hasBin(sysEnv(ctx.W), x))) out.push("/usr/bin/" + x);
        });
      });
      return out.length ? out.join("\n") : { code: 1, out: "" };
    };
    if (!C.command) C.command = (a, ctx) => a[1] === "-v" ? C.which(["which"].concat(a.slice(2)), ctx) : ctx.exec(a.slice(1));
  }
  if (!C.nproc) C.nproc = (a, ctx) => String(ctx.W.code ? ctx.W.code.cpus : 4);

  // ---------------- pytest ----------------
  const bar = (t, ch) => { ch = ch || "="; const s = t ? " " + t + " " : ""; const n = Math.max(0, 80 - s.length); return ch.repeat(Math.floor(n / 2)) + s + ch.repeat(Math.ceil(n / 2)); };
  function kMatch(expr, name) {
    if (!expr) return true;
    return String(expr).split(/\s+or\s+/).some(part => part.split(/\s+and\s+/).every(t => { t = t.trim(); const neg = /^not\s+/.test(t); t = t.replace(/^not\s+/, "").replace(/[()]/g, ""); return neg !== name.toLowerCase().includes(t.toLowerCase()); }));
  }
  function pytest(env, args, ctx) {
    const W = ctx.W, root = projRoot(W) || E.host(W).cwd, spec = W.code.projects[projectOf(W, root) || root], { _, f } = E.flags(args, ["k", "m", "p", "tb", "maxfail"]);
    const P = mkP(W, projectOf(W, root) || root), t0 = (0.18 + W.rand() * 0.3);
    const head = [bar("test session starts"), `platform linux -- Python ${PYV}, pytest-${env.pkgs.pytest || PYPI.pytest[0]}, pluggy-${env.pkgs.pluggy || "1.5.0"}`, `rootdir: ${root}`, E.read(W, root + "/pyproject.toml") != null ? "configfile: pyproject.toml" : null, env.pkgs.respx || env.pkgs.anyio ? `plugins: ${["anyio-" + (env.pkgs.anyio || ""), env.pkgs.respx ? "respx-" + env.pkgs.respx : ""].filter(x => !/-$/.test(x)).join(", ")}` : null].filter(Boolean);
    const q = !!f.q, v = !!f.v;
    // collection: every test file must import
    const tfiles = P.files().filter(x => /(^|\/)test_[^/]*\.py$/.test(x)).filter(x => !_.length || _.some(p => x.startsWith(p.replace(/^\.\//, "").replace(/\/$/, ""))));
    for (const tf of tfiles) {
      const im = missingImport(W, P.src(tf), env, root + "/" + tf, [root]) || (() => { for (const lm of parseImports(P.code(tf)).filter(x => E.read(W, root + "/" + x.mod + ".py") != null)) { const r = missingImport(W, P.src(lm.mod + ".py"), env, root + "/" + lm.mod + ".py", [root]); if (r) return Object.assign({}, r, { via: lm.mod + ".py" }); } return null; })();
      if (im) {
        rec(W, "pytest", { error: true, mod: im.mod, results: {}, all: false });
        const top = im.via ? parseImports(P.src(tf)).find(x => x.mod + ".py" === im.via) : im;
        const lines = (q ? [] : head.concat("collected 0 items / 1 error", "")).concat(
          bar("ERRORS"), bar("ERROR collecting " + tf, "_"), `ImportError while importing test module '${root}/${tf}'.`, "Hint: make sure your test modules/packages have valid Python names.", "Traceback:",
          `/usr/lib/python${PYMM}/importlib/__init__.py:88: in import_module`, "    return _bootstrap._gcd_import(name[level:], package, level)", `${tf}:${top.line}: in <module>`, `    ${top.text}`,
          im.via ? [`${im.via}:${im.line}: in <module>`, `    ${im.text}`] : [],
          `E   ModuleNotFoundError: No module named '${im.mod}'`, bar("short test summary info"), `ERROR ${tf}`, bar("Interrupted: 1 error during collection", "!"), bar(`1 error in ${t0.toFixed(2)}s`));
        return fail(lines.join("\n"), 2);
      }
    }
    const all = (spec && spec.tests ? spec.tests(P) : []).filter(t => tfiles.includes(t.file));
    const sel = all.filter(t => kMatch(f.k, t.name)), desel = all.length - sel.length;
    const ran = []; let stopped = false;
    for (const t of sel) { if (stopped) break; ran.push(t); if (!t.pass && f.x) stopped = true; }
    const passed = ran.filter(t => t.pass), failed = ran.filter(t => !t.pass), dur = (t0 + ran.length * 0.07).toFixed(2);
    const out = q ? [] : head.concat(`collected ${all.length} item${all.length === 1 ? "" : "s"}${desel ? ` / ${desel} deselected / ${sel.length} selected` : ""}`, "");
    if (v) ran.forEach((t, i) => out.push(E.pad(`${t.file}::${t.name} ${t.pass ? "PASSED" : "FAILED"}`, 73) + `[${String(Math.round((i + 1) / sel.length * 100)).padStart(3)}%]`));
    else { const byFile = {}; ran.forEach(t => { (byFile[t.file] = byFile[t.file] || []).push(t.pass ? "." : "F"); }); Object.keys(byFile).forEach((fl, i, arr) => { const s = (q ? "" : fl + " ") + byFile[fl].join(""); out.push(E.pad(s, 73) + `[${String(Math.round(ran.filter(t => arr.indexOf(t.file) <= i).length / Math.max(1, sel.length) * 100)).padStart(3)}%]`); }); }
    if (failed.length) {
      out.push("", bar("FAILURES"));
      failed.forEach(t => { out.push(bar(t.name, "_"), ""); (t.fail || ["E       AssertionError"]).forEach(l => out.push(l)); out.push("", t.where || `${t.file}: AssertionError`); });
      out.push(bar("short test summary info"));
      failed.forEach(t => out.push(`FAILED ${t.file}::${t.name} - ${((t.fail || []).filter(l => /^E\s/.test(l))[0] || "E AssertionError").replace(/^E\s+/, "").slice(0, 60)}`));
      if (stopped) out.push(bar("stopping after 1 failures", "!"));
    }
    const sum = [failed.length ? failed.length + " failed" : "", passed.length ? passed.length + " passed" : "", desel ? desel + " deselected" : ""].filter(Boolean).join(", ") + ` in ${dur}s`;
    out.push(q ? sum : bar(sum));
    const results = {}; ran.forEach(t => { results[t.name] = t.pass; });
    rec(W, "pytest", { results, all: !failed.length && ran.length === all.length && ran.length > 0, k: f.k || "", x: !!f.x, failed: failed.length, passed: passed.length });
    return failed.length ? fail(out.join("\n"), 1) : out.join("\n");
  }

  // ---------------- ruff (F401 unused import, E722 bare except) and mypy ----------------
  function ruffIssues(src) {
    const code = stripC(src, "x.py"), lines = code.split("\n"), issues = [];
    lines.forEach((l, i) => {
      let m;
      if ((m = l.match(/^import\s+([\w.]+)(\s+as\s+(\w+))?\s*$/))) { const name = m[3] || m[1].split(".")[0]; const rest = lines.filter((_, j) => j !== i).join("\n").replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""'); if (!new RegExp("(^|[^.\\w])" + name + "\\b(?!\\s*=[^=])").test(rest)) issues.push({ line: i + 1, col: l.indexOf(m[1]) + 1, code: "F401", msg: `\`${m[1]}\` imported but unused`, fix: true, name: m[1] }); }
      if ((m = l.match(/^(\s*)except\s*:/))) issues.push({ line: i + 1, col: m[1].length + 1, code: "E722", msg: "Do not use bare `except`" });
    });
    return issues;
  }
  function ruff(env, args, ctx) {
    const W = ctx.W, sub = args[0];
    if (sub === "--version" || sub === "version") return "ruff " + (env.pkgs.ruff || PYPI.ruff[0]);
    const root = projRoot(W) || E.host(W).cwd, P = mkP(W, root);
    const files = P.files().filter(x => /\.py$/.test(x)).sort();
    if (sub === "format") { return `${files.length} file${files.length === 1 ? "" : "s"} left unchanged`; }
    if (sub !== "check") return fail("error: unrecognized subcommand '" + (sub || "") + "'\n\nUsage: ruff <COMMAND>\n\nCommands:\n  check   Run Ruff on the given files or directories\n  format  Run the Ruff formatter on the given files or directories", 2);
    const fix = args.includes("--fix"), out = []; let total = 0, fixable = 0, fixed = 0;
    files.forEach(rel => {
      let src = E.read(W, root + "/" + rel), iss = ruffIssues(src);
      if (fix && iss.some(x => x.fix)) { const del = new Set(iss.filter(x => x.fix).map(x => x.line)); const ls = src.split("\n"); src = ls.filter((_, j) => !del.has(j + 1)).join("\n").replace(/^\n+/, ""); fixed += del.size; E.write(W, root + "/" + rel, src); iss = ruffIssues(src); }
      iss.forEach(x => { total++; if (x.fix) fixable++; out.push(`${rel}:${x.line}:${x.col}: ${x.code}${x.fix ? " [*]" : ""} ${x.msg}`); });
    });
    rec(W, "ruff", { clean: !total, fixed });
    if (!total) return fixed ? `Found ${fixed} error${fixed > 1 ? "s" : ""} (${fixed} fixed, 0 remaining).` : "All checks passed!";
    out.push(fix && fixed ? `Found ${total + fixed} errors (${fixed} fixed, ${total} remaining).` : `Found ${total} error${total > 1 ? "s" : ""}.`);
    if (fixable) out.push(`[*] ${fixable} fixable with the \`--fix\` option.`);
    return fail(out.join("\n"), 1);
  }
  function mypy(env, args, ctx) {
    const W = ctx.W, root = projRoot(W) || E.host(W).cwd, pr = projectOf(W, root) || root, spec = W.code.projects[pr];
    if (args[0] === "--version") return `mypy ${env.pkgs.mypy || PYPI.mypy[0]} (compiled: yes)`;
    const P = mkP(W, pr), n = P.files().filter(x => /\.py$/.test(x) && (!args.length || args.some(a => !a.startsWith("-") && (a === "." || x.startsWith(a.replace(/^\.\//, "")))))).length;
    const lines = spec && spec.mypy ? spec.mypy(P) : [];
    rec(W, "mypy", { clean: !lines.length });
    if (!lines.length) return `Success: no issues found in ${n} source file${n === 1 ? "" : "s"}`;
    return fail(lines.concat(`Found ${lines.length} error${lines.length > 1 ? "s" : ""} in 1 file (checked ${n} source file${n === 1 ? "" : "s"})`).join("\n"), 1);
  }

  // ---------------- servers: uvicorn, gunicorn, Go binaries ----------------
  const stamp = (W) => E.wall(W).toISOString().replace("T", " ").replace(/\.\d+Z$/, "");
  const gstamp = (W) => `[${stamp(W)} +0000]`;
  const gostamp = (W) => stamp(W).replace(/-/g, "/");
  function memLimitMiB(W) { const t = E.read(W, "/sys/fs/cgroup/memory.max"); return t && /^\d+/.test(t.trim()) ? Math.floor(+t.trim() / 1048576) : null; }
  function newProc(W, o) {
    const pid = (W.code.pid += 7);
    const proc = Object.assign({ pid, host: W.at, alive: true, started: W.now, leaked: 0, workers: [{ pid, busy: [] }] }, o);
    W.code.procs.push(proc);
    const typed = ((W.hist[W.hist.length - 1] || {}).cmd || o.cmd).split(/&&|;/).pop().trim().replace(/\s*&$/, "");
    const j = { n: nextJob(W), kind: "server", pid, cmd: typed || o.cmd.replace(/\s*&$/, ""), proc };
    W.code.jobs.push(j); proc.job = j;
    return proc;
  }
  const portBusy = (W, port) => W.code.procs.find(p => p.alive && p.host === W.at && p.ports.includes(port));
  function asgiStart(env, args, ctx, server) {
    const W = ctx.W, bg = args[args.length - 1] === "&"; if (bg) args = args.slice(0, -1);
    const isG = server === "gunicorn";
    const { _, f } = E.flags(args, isG ? ["w", "workers", "k", "worker-class", "b", "bind", "c", "config", "timeout", "t"] : ["host", "port", "workers", "log-level", "app-dir"]);
    const target = _[0];
    if (!target) return fail(isG ? "usage: gunicorn [OPTIONS] [APP_MODULE]\ngunicorn: error: No application module specified." : "Usage: uvicorn [OPTIONS] APP\nTry 'uvicorn --help' for help.\n\nError: Missing argument 'APP'.", 2);
    const [modName, attr] = target.split(":"), file = E.norm(W, modName.replace(/\./g, "/") + ".py"), src = E.read(W, file);
    const cwd = E.host(W).cwd, dir = projectOf(W, file) || cwd, spec = W.code.projects[dir] || {};
    let workers = 1, wclass = "sync", port = 8000, host = "127.0.0.1", conf = null, confFile = null;
    if (isG) {
      confFile = f.c || f.config || (E.read(W, "gunicorn.conf.py") != null ? "gunicorn.conf.py" : null);
      if (confFile) { conf = E.read(W, confFile); if (conf == null) return fail(`Error: '${confFile}' doesn't exist`); conf = stripC(conf, "x.py"); }
      const cv = (k) => { const m = conf && conf.match(new RegExp("^" + k + "\\s*=\\s*(.+)$", "m")); return m ? m[1].trim() : null; };
      const env2 = ctx.env || E.envOf(W);
      let wexpr = f.w || f.workers || cv("workers") || env2.WEB_CONCURRENCY || "1";
      const ev = String(wexpr).replace(/multiprocessing\.cpu_count\(\)|os\.cpu_count\(\)|os\.process_cpu_count\(\)|len\(os\.sched_getaffinity\(0\)\)/g, String(W.code.cpus))
        .replace(/int\(\s*os\.(?:environ\.get|getenv)\(\s*["'](\w+)["']\s*,\s*["']?(\d+)["']?\s*\)\s*\)/g, (m0, k, d) => env2[k] || d)
        .replace(/int\(\s*os\.environ\[\s*["'](\w+)["']\s*\]\s*\)/g, (m0, k) => env2[k] != null ? env2[k] : "NaN");
      if (!/^[\d\s+*\/()-]+$/.test(ev)) return fail(`Error: invalid value for workers: ${wexpr}\n(the simulator understands numbers, cpu_count() and int(os.environ.get("WEB_CONCURRENCY", 2)))`);
      workers = Math.max(1, Math.floor(Function('"use strict"; return (' + ev + ")")()));
      wclass = String(f.k || f["worker-class"] || (cv("worker_class") || '"sync"').replace(/["']/g, ""));
      const b = String(f.b || f.bind || (cv("bind") || '"127.0.0.1:8000"').replace(/["']/g, "")); const bm = b.match(/^(.*):(\d+)$/); if (bm) { host = bm[1]; port = +bm[2]; }
    } else { port = +(f.port || 8000); host = f.host || "127.0.0.1"; workers = +(f.workers || 1); }
    const pre = [];
    if (src == null) return fail(isG ? `${gstamp(W)} [${W.code.pid + 7}] [ERROR] Exception in worker process\nModuleNotFoundError: No module named '${modName}'` : `ERROR:    Error loading ASGI app. Could not import module "${modName}".`, 1);
    const im = missingImport(W, src, env, file);
    if (im) return fail(traceback(file, im).replace("Traceback (most recent call last):", isG ? `${gstamp(W)} [${W.code.pid + 7}] [ERROR] Exception in worker process\nTraceback (most recent call last):` : "Traceback (most recent call last):"), 1);
    if (!new RegExp("^" + (attr || "app") + "\\s*=", "m").test(src)) return fail(`ERROR:    Error loading ASGI app. Attribute "${attr || "app"}" not found in module "${modName}".`, 1);
    const asgiWorker = /uvicorn(_worker|\.workers)\.Uvicorn(H11)?Worker/.test(wclass);
    if (isG && asgiWorker) { const need = /uvicorn_worker/.test(wclass) ? "uvicorn-worker" : "uvicorn"; if (!env.pkgs[need]) return fail(`Error: class uri '${wclass}' invalid or not found: \n\n[Traceback (most recent call last):\n  File "${env.site}/gunicorn/util.py", line 99, in load_class\n    mod = importlib.import_module('.'.join(components))\nModuleNotFoundError: No module named '${need.replace("-", "_")}'\n]`, 1); }
    const busy = portBusy(W, port);
    if (busy) return fail(isG ? `${gstamp(W)} [${W.code.pid}] [INFO] Starting gunicorn ${env.pkgs.gunicorn}\n${gstamp(W)} [${W.code.pid}] [ERROR] Connection in use: ('${host}', ${port})\n${gstamp(W)} [${W.code.pid}] [ERROR] connection to ('${host}', ${port}) failed: [Errno 98] Address already in use\n${gstamp(W)} [${W.code.pid}] [ERROR] Can't connect to ('${host}', ${port})` : `ERROR:    [Errno 98] error while attempting to bind on address ('${host}', ${port}): address already in use`, 1);
    const cmd = [server].concat(args).join(" ") + " &";
    const proc = newProc(W, { kind: "py", server, cmd, comm: server, dir, spec, snap: snapshot(W, dir), ports: [port], env: env.path, wclass, asgiMismatch: isG && !asgiWorker, reload: !!f.reload, module: modName, attr: attr || "app", pyexe: env.py });
    const lines = [];
    if (isG) {
      lines.push(`${gstamp(W)} [${proc.pid}] [INFO] Starting gunicorn ${env.pkgs.gunicorn}`, `${gstamp(W)} [${proc.pid}] [INFO] Listening at: http://${host}:${port} (${proc.pid})`, `${gstamp(W)} [${proc.pid}] [INFO] Using worker: ${wclass}`);
      proc.workers = [];
      const lim = memLimitMiB(W), per = spec.workerMiB || 140, fit = lim ? Math.max(1, Math.floor((lim - 45) / per)) : workers;
      for (let i = 0; i < workers; i++) { const wp = proc.pid + 1 + i; if (i < 6) lines.push(`${gstamp(W)} [${wp}] [INFO] Booting worker with pid: ${wp}`); proc.workers.push({ pid: wp, busy: [] }); }
      if (workers > 6) lines.push(`... (${workers - 6} more "Booting worker" lines)`);
      W.code.pid = Math.max(W.code.pid, proc.pid + workers + 1);
      if (asgiWorker) proc.workers.slice(0, 3).forEach(w => lines.push(`${gstamp(W)} [${w.pid}] [INFO] Started server process [${w.pid}]`, `${gstamp(W)} [${w.pid}] [INFO] Waiting for application startup.`, `${gstamp(W)} [${w.pid}] [INFO] Application startup complete.`));
      if (workers > 3 && asgiWorker) lines.push(`... (${workers - 3} more workers started)`);
      if (workers > fit) {
        proc.oom = true;
        proc.workers.slice(fit).slice(0, 6).forEach(w => lines.push(`${gstamp(W)} [${proc.pid}] [ERROR] Worker (pid:${w.pid}) was sent SIGKILL! Perhaps out of memory?`));
        if (workers - fit > 6) lines.push(`... (${workers - fit - 6} more workers OOM-killed; gunicorn keeps re-spawning them and the kernel keeps killing them)`);
        proc.workers = proc.workers.slice(0, fit);
      }
      rec(W, "gunicorn", { workers, wclass, asgi: asgiWorker, oom: !!proc.oom, fit, limit: lim });
    } else {
      if (f.reload) lines.push(`INFO:     Will watch for changes in these directories: ['${dir}']`, `INFO:     Uvicorn running on http://${host}:${port} (Press CTRL+C to quit)`, `INFO:     Started reloader process [${proc.pid}] using WatchFiles`);
      if (workers > 1) { proc.workers = []; for (let i = 0; i < workers; i++) proc.workers.push({ pid: proc.pid + 1 + i, busy: [] }); W.code.pid = Math.max(W.code.pid, proc.pid + workers + 1); }
      else if (f.reload) proc.workers = [{ pid: proc.pid + 2, busy: [] }];
      lines.push(`INFO:     Started server process [${proc.workers[0].pid}]`, "INFO:     Waiting for application startup.", "INFO:     Application startup complete.");
      if (!f.reload) lines.push(`INFO:     Uvicorn running on http://${host}:${port} (Press CTRL+C to quit)`);
      rec(W, "uvicorn", { workers, reload: !!f.reload, port });
    }
    rec(W, "serve", { pid: proc.pid, server, port });
    return `[${proc.job.n}] ${proc.pid}\n` + pre.concat(lines).join("\n") + (bg ? "" : "\n" + T(ctx)("(the simulator keeps it running in the background, like a second terminal pane: curl it from here, stop it with kill %" + proc.job.n + ")", "(הסימולטור משאיר אותו רץ ברקע, כמו חלון טרמינל שני: תעשה לו curl מכאן, ועצור אותו עם kill %" + proc.job.n + ")"));
  }
  const TOOLS = {
    pytest, ruff, mypy,
    uvicorn: (env, args, ctx) => asgiStart(env, args, ctx, "uvicorn"),
    gunicorn: (env, args, ctx) => asgiStart(env, args, ctx, "gunicorn"),
    httpx: () => "", "py-spy": (env, args, ctx) => pyspy(args, ctx)
  };
  ["pytest", "ruff", "mypy", "uvicorn", "gunicorn"].forEach(t => { C[t] = toolCmd(t); });
  C["py.test"] = toolCmd("pytest");
  // the editor's Save: uvicorn --reload picks up changes; crontab -e installs the new crontab
  E.onSave.push(function (W, path, content) {
    if (!W.code) return;
    if (/^\/var\/spool\/cron\/crontabs\//.test(path)) { W.code.cronOn = true; return { out: "crontab: installing new crontab" }; }
    const out = [];
    W.code.procs.filter(p => p.alive && p.reload && path.startsWith(p.dir + "/") && /\.py$/.test(path)).forEach(p => {
      p.snap = snapshot(W, p.dir); const env = W.code.venvs[p.env] ? venvEnv(W, p.env) : sysEnv(W), im = missingImport(W, E.read(W, p.dir + "/" + p.module + ".py") || "", env, p.dir + "/" + p.module + ".py");
      out.push(`WARNING:  WatchFiles detected changes in '${path.slice(p.dir.length + 1)}'. Reloading...`);
      if (im) { p.broken = im; out.push(traceback(p.dir + "/" + p.module + ".py", im)); } else { p.broken = null; const np = p.workers[0].pid + 9; p.workers = [{ pid: np, busy: [] }]; out.push(`INFO:     Started server process [${np}]`, "INFO:     Waiting for application startup.", "INFO:     Application startup complete."); }
      rec(W, "reload", { pid: p.pid });
    });
    return out.length ? { out: out.join("\n") } : undefined;
  });

  // one HTTP request to a simulated server: picks a worker, waits if every worker's event loop is blocked
  function serveReq(W, proc, req) {
    const P = mkP(W, proc.dir, proc.snap), t = (s) => s;
    if (proc.broken) return { status: 502, refused: true };
    let res;
    if (proc.kind === "go" && proc.spec.pprof && /^\/debug\/pprof\//.test(req.path)) {
      const pp = proc.spec.pprof(P, proc, W) || { total: 0, rows: [] };
      rec(W, "pprof", { total: pp.total, pid: proc.pid });
      res = { status: 200, ms: 3, body: /debug=1/.test(req.path) ? `goroutine profile: total ${pp.total}\n` + (pp.debug1 || "") : `(binary protobuf profile: ${pp.total} goroutines. Read it with go tool pprof -top <url>)`, headers: { "content-type": /debug=1/.test(req.path) ? "text/plain; charset=utf-8" : "application/octet-stream" } };
    } else if (proc.asgiMismatch) {
      res = { status: 500, ms: 2, body: "Internal Server Error", log: [`${gstamp(W)} [${proc.workers[0].pid}] [ERROR] Error handling request ${req.path}`, "Traceback (most recent call last):", `  File "${proc.env}/lib/python${PYMM}/site-packages/gunicorn/workers/sync.py", line 134, in handle`, "    self.handle_request(listener, req, client, addr)", `  File "${proc.env}/lib/python${PYMM}/site-packages/gunicorn/workers/sync.py", line 177, in handle_request`, "    respiter = self.wsgi(environ, resp.start_response)", "TypeError: FastAPI.__call__() missing 1 required positional argument: 'send'"] };
    } else {
      const h = proc.spec.app ? proc.spec.app(P, proc) : null;
      res = h ? h(req, proc, W) : null;
      if (!res) res = { status: 404, body: proc.kind === "go" ? "404 page not found" : '{"detail":"Not Found"}', ms: 1 };
    }
    res = Object.assign({ status: 200, ms: 1, body: "" }, res);
    if (proc.kind === "go" && res.leak) proc.leaked += res.leak;
    // worker choice: a worker whose event loop is free; else wait for the first one to free up
    let wait = 0, w = proc.workers[0];
    if (proc.kind === "py") {
      const freeAt = (wk) => Math.max(W.now, ...wk.busy.filter(b => b > W.now));
      w = proc.workers.slice().sort((x, y) => freeAt(x) - freeAt(y))[0];
      wait = Math.max(0, freeAt(w) - W.now);
      if (res.blocking) w.busy.push(W.now + wait + res.ms / 1000);
    }
    return Object.assign(res, { wait, sec: wait + res.ms / 1000, worker: w });
  }
  const STATUS = { 200: "OK", 201: "Created", 202: "Accepted", 204: "No Content", 400: "Bad Request", 402: "Payment Required", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 422: "Unprocessable Entity", 429: "Too Many Requests", 500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout" };
  { // curl to a simulated server (with timing, -w, background &); everything else goes to the core curl
    const prev = C.curl;
    C.curl = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prev(a, ctx);
      let args = a.slice(1); const bg = args[args.length - 1] === "&"; if (bg) args = args.slice(0, -1);
      const { _, f } = E.flags(args, ["X", "H", "o", "w", "m", "d", "max-time", "data", "data-raw", "request", "header", "output", "write-out", "connect-timeout"]);
      const url = _[0], u = url && E.parseUrl(url);
      if (!u || !/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/.test(u.host) && u.host !== W.at) return prev(a, ctx);
      const proc = portBusy(W, u.port), method = String(f.X || f.request || (f.d || f.data || f["data-raw"] ? "POST" : f.I ? "HEAD" : "GET")).toUpperCase();
      if (!proc) { rec(W, "curl", { port: u.port, path: u.path, refused: true }); return withFlush(ctx, fail(`curl: (7) Failed to connect to ${u.host} port ${u.port} after 0 ms: Couldn't connect to server`, 7)); }
      const r = serveReq(W, proc, { method, path: u.path, headers: f.$all("H").concat(f.$all("header")), body: f.d || f.data || f["data-raw"] || "" });
      if (r.refused) return withFlush(ctx, fail("curl: (52) Empty reply from server", 52));
      const tmo = +(f.m || f["max-time"] || 0) || null;
      let text, code = 0, sec = r.sec;
      if (tmo && r.sec > tmo) { sec = tmo; code = 28; text = `curl: (28) Operation timed out after ${tmo * 1000 + 2} milliseconds with 0 bytes received`; }
      else {
        const hd = Object.assign({ date: E.wall(W, W.now + sec).toUTCString(), server: proc.kind === "py" ? (proc.server === "gunicorn" && proc.asgiMismatch ? "gunicorn" : "uvicorn") : undefined, "content-length": String(String(r.body).length + (proc.kind === "go" && !/\n$/.test(r.body) ? 0 : 0)), "content-type": /^[{[]/.test(String(r.body)) ? "application/json" : "text/plain; charset=utf-8" }, r.headers || {});
        Object.keys(hd).forEach(k => { if (hd[k] == null) delete hd[k]; });
        const hlines = [`HTTP/1.1 ${r.status} ${STATUS[r.status] || ""}`].concat(Object.keys(hd).map(k => `${k}: ${hd[k]}`));
        const body = f.o || f.output || method === "HEAD" ? "" : String(r.body);
        let parts = [];
        if (f.v) parts.push(`*   Trying 127.0.0.1:${u.port}...`, `* Connected to ${u.host} (127.0.0.1) port ${u.port}`, `> ${method} ${u.path} HTTP/1.1`, `> Host: ${u.host}:${u.port}`, "> User-Agent: curl/8.14.1", "> Accept: */*", ">", ...hlines.map(l => "< " + l), "<");
        else if (f.i || f.I) parts = parts.concat(hlines, "");
        if (body) parts.push(body);
        if (f.f && r.status >= 400) { code = 22; parts = [`curl: (22) The requested URL returned error: ${r.status}`]; }
        let wout = "";
        const wf = f.w || f["write-out"];
        if (wf) wout = String(wf).replace(/%\{http_code\}|%\{response_code\}/g, r.status).replace(/%\{time_total\}/g, sec.toFixed(6)).replace(/%\{time_starttransfer\}/g, Math.max(0, sec - 0.0004).toFixed(6)).replace(/\\n/g, "\n");
        text = parts.join("\n") + (wout ? (parts.length && body ? "" : "") + wout : "");
        text = (r.log ? r.log.join("\n") + "\n" : "") + text;
      }
      const busyBg = W.code.jobs.filter(j => j.kind === "curl" && !j.done && j.proc === proc.pid && j.endAt > W.now).length;
      rec(W, "curl", { port: u.port, path: u.path, method, status: code ? 0 : r.status, sec, wait: r.wait, bg, pid: proc.pid, blocking: !!r.blocking, code, busyBg, server: proc.server || "go" });
      if (bg) {
        const quiet = /(>\s*\/dev\/null|-o\s*\/dev\/null)/.test(((W.hist[W.hist.length - 1] || {}).cmd) || "");
        const j = { n: nextJob(W), kind: "curl", pid: (W.code.pid += 3), cmd: (((W.hist[W.hist.length - 1] || {}).cmd || "").split(/&&|;/).pop().trim().replace(/\s*&$/, "").match(/^curl\b.*/) || ["curl " + args.join(" ")])[0], endAt: W.now + sec, text, code, quiet, proc: proc.pid, req: { path: u.path, method }, blocking: !!r.blocking, worker: r.worker && r.worker.pid, startAt: W.now };
        W.code.jobs.push(j);
        return withFlush(ctx, `[${j.n}] ${j.pid}`);
      }
      if (sec > 0.05) ctx.session.tick(sec);
      const pre = flush(W);
      return code ? fail((pre ? pre + "\n" : "") + text, code) : (pre ? pre + "\n" : "") + text;
    };
  }
  { // time <cmd>: real/user/sys from simulated time
    const prev = C.time;
    C.time = (a, ctx) => {
      if (!ctx.W.code || a.length < 2) return prev ? prev(a, ctx) : "";
      const t0 = ctx.W.now, r = ctx.exec(a.slice(1)); const dt = Math.max(0, ctx.W.now - t0) + 0.004 + ctx.W.rand() * 0.01;
      rec(ctx.W, "time", { cmd: a.slice(1).join(" "), sec: dt });
      const fmt = (s) => `${Math.floor(s / 60)}m${(s % 60).toFixed(3)}s`;
      const tail = `\nreal\t${fmt(dt)}\nuser\t0m0.00${3 + Math.floor(ctx.W.rand() * 6)}s\nsys\t0m0.00${2 + Math.floor(ctx.W.rand() * 6)}s`;
      return Object.assign({}, r, { out: (r.out || "") + "\n" + tail });
    };
  }
  { // sleep / wait also show background output that finished meanwhile
    const prevSleep = C.sleep;
    C.sleep = (a, ctx) => { const r = prevSleep(a, ctx); return ctx.W.code ? withFlush(ctx, r) : r; };
    C.wait = (a, ctx) => {
      const W = ctx.W; if (!W.code) return prevSleep(a, ctx);
      const pend = W.code.jobs.filter(j => j.kind === "curl" && !j.done);
      const until = Math.max(W.now, ...pend.map(j => j.endAt));
      if (until > W.now) ctx.session.tick(until - W.now);
      return withFlush(ctx, "");
    };
  }

  // ---------------- jobs, kill, ps, pgrep ----------------
  const SIGS = { "1": "HUP", "2": "INT", "9": "KILL", "15": "TERM", HUP: "HUP", INT: "INT", KILL: "KILL", TERM: "TERM", QUIT: "QUIT" };
  function stopProc(ctx, proc, sig) {
    const W = ctx.W, lines = [], inflight = W.code.jobs.filter(j => j.kind === "curl" && !j.done && j.proc === proc.pid && j.endAt > W.now);
    let graceful = sig !== "KILL", timeout = 30, extra = [];
    let g = null;
    if (proc.kind === "go" && graceful) { g = proc.spec.graceful ? proc.spec.graceful(mkP(W, proc.dir, proc.snap)) : { ok: false }; graceful = !!g.ok; timeout = g.timeout || 0; extra = (g.log || []).map(l => `${gostamp(W)} ${l}`); }
    let dropped = 0, completed = 0;
    if (proc.kind === "py" && graceful) {
      if (proc.server === "gunicorn") lines.push(`${gstamp(W)} [${proc.pid}] [INFO] Handling signal: ${sig.toLowerCase()}`);
      else lines.push("INFO:     Shutting down");
      if (inflight.length && proc.server !== "gunicorn") lines.push("INFO:     Waiting for connections to close. (CTRL+C to force quit)");
    }
    lines.push(...extra);
    const finishBy = W.now + timeout;
    let until = W.now;
    inflight.forEach(j => {
      if (graceful && j.endAt <= finishBy) { completed++; until = Math.max(until, j.endAt); }
      else { dropped++; j.done = true; j.code = 52; j.text = "curl: (52) Empty reply from server"; }
    });
    if (until > W.now) ctx.session.tick(until - W.now);
    const pre = flush(W);
    if (pre) lines.push(pre);
    if (proc.kind === "py" && graceful) {
      if (proc.server === "gunicorn") { proc.workers.forEach(w => lines.push(`${gstamp(W)} [${w.pid}] [INFO] Worker exiting (pid: ${w.pid})`)); lines.push(`${gstamp(W)} [${proc.pid}] [INFO] Shutting down: Master`); }
      else lines.push("INFO:     Waiting for application shutdown.", "INFO:     Application shutdown complete.", `INFO:     Finished server process [${proc.workers[0].pid}]`);
    }
    if (g && graceful) (g.exitLog || []).forEach(l => lines.push(`${gostamp(W)} ${l}`));
    proc.alive = false;
    const exit = g && g.exit;
    const j = proc.job; j.done = true; j.status = sig === "KILL" ? "Killed" : exit ? "Exit " + exit : graceful ? "Done" : "Terminated";
    if (proc.kind === "go" && proc.goRun && exit) j.text = "exit status " + exit;
    else if (proc.kind === "go" && proc.goRun && !graceful) j.text = "signal: " + (sig === "KILL" ? "killed" : sig === "INT" ? "interrupt" : "terminated");
    rec(W, "kill", { pid: proc.pid, sig, graceful, inflight: inflight.length, dropped, completed, proc: proc.kind, server: proc.server });
    const post = flush(W);
    return lines.concat(post ? [post] : []).join("\n");
  }
  function sigOf(args) { let sig = "TERM"; const rest = []; for (let i = 0; i < args.length; i++) { const x = args[i]; let m; if (x === "-s" || x === "-n") { sig = SIGS[String(args[++i]).replace(/^SIG/, "")] || sig; continue; } if ((m = x.match(/^-(SIG)?(\w+)$/)) && SIGS[m[2]]) { sig = SIGS[m[2]]; continue; } if (x === "-f" || x === "-a" || x === "-l") { rest.push(x); continue; } rest.push(x); } return { sig, rest }; }
  const findTarget = (W, x) => { if (/^%\d+$/.test(x)) { const j = W.code.jobs.find(j => j.n === +x.slice(1) && !j.reported); return j ? { job: j } : null; } const n = +x; const p = W.code.procs.find(p => p.alive && (p.pid === n || p.workers.some(w => w.pid === n))); if (p) return { proc: p }; const j = W.code.jobs.find(j => j.pid === n && !j.done); return j ? { job: j } : null; };
  {
    const prevKill = C.kill, prevPkill = C.pkill, prevJobs = C.jobs, prevFg = C.fg;
    C.kill = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prevKill ? prevKill(a, ctx) : fail("bash: kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ...", 2);
      if (a[1] === "-l") return " 1) SIGHUP\t 2) SIGINT\t 3) SIGQUIT\t 9) SIGKILL\t15) SIGTERM";
      const { sig, rest } = sigOf(a.slice(1)); if (!rest.length) return fail("kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]", 2);
      const out = [];
      for (const x of rest) {
        const t = findTarget(W, x);
        if (!t) { if (prevKill && !/^%/.test(x)) { const r = prevKill(["kill", x], ctx); if (r && r.err) out.push(r.out); continue; } return withFlush(ctx, fail(/^%/.test(x) ? `bash: kill: ${x}: no such job` : `bash: kill: (${x}) - No such process`)); }
        if (t.proc) { const p = t.proc; if (+x !== p.pid && !/^%/.test(x) && p.workers.length > 1) { out.push(`${gstamp(W)} [${p.pid}] [ERROR] Worker (pid:${x}) was sent SIG${sig}!`, `${gstamp(W)} [${x}] [INFO] Booting worker with pid: ${+x + 50}`); continue; } out.push(stopProc(ctx, p, sig)); }
        else if (t.job.kind === "server") out.push(stopProc(ctx, t.job.proc, sig));
        else { t.job.done = true; t.job.text = ""; t.job.code = sig === "KILL" ? 137 : 143; out.push(flush(W)); }
      }
      return withFlush(ctx, out.filter(Boolean).join("\n"));
    };
    C.pkill = C.killall = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prevPkill ? prevPkill(a, ctx) : { code: 1, out: "" };
      const { sig, rest } = sigOf(a.slice(1)), full = rest.some(x => /^-[a-z]*f[a-z]*$/.test(x)), pat = rest.filter(x => !x.startsWith("-"))[0];
      if (!pat) return fail("pkill: no matching criteria specified\nTry `pkill --help' for more information.", 2);
      let re; try { re = new RegExp(pat); } catch (e) { re = new RegExp(pat.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); }
      const hits = W.code.procs.filter(p => p.alive && p.host === W.at && re.test(full ? p.cmd.replace(/ &$/, "") : p.comm));
      if (!hits.length) return prevPkill ? prevPkill(a, ctx) : { code: 1, out: "" };
      return withFlush(ctx, hits.map(p => stopProc(ctx, p, sig)).join("\n"));
    };
    C.jobs = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prevJobs ? prevJobs(a, ctx) : "";
      const pre = flush(W), live = W.code.jobs.filter(j => !j.done);
      if (!live.length && prevJobs) { const r = prevJobs(a, ctx); return pre ? withFlush(ctx, r) : r; }
      return (pre ? pre + "\n" : "") + live.map((j, i) => `[${j.n}]${i === live.length - 1 ? "+" : "-"}  ${a.includes("-l") ? j.pid + " " : ""}${E.pad("Running", 24)}${j.cmd} &`).join("\n");
    };
    C.fg = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prevFg ? prevFg(a, ctx) : fail("bash: fg: current: no such job");
      const live = W.code.jobs.filter(j => !j.done), j = a[1] ? live.find(x => "%" + x.n === a[1]) : live[live.length - 1];
      if (!j) return prevFg ? prevFg(a, ctx) : fail("bash: fg: current: no such job");
      if (j.kind === "curl") { if (j.endAt > W.now) ctx.session.tick(j.endAt - W.now); return j.cmd + "\n" + flush(W); }
      return j.cmd.replace(/ &$/, "") + "\n^C" + "\n" + stopProc(ctx, j.proc, "INT") + "\n" + T(ctx)("(simulated: fg brought it to the foreground and Ctrl+C sent SIGINT)", "(מדומה: fg הביא אותו לחזית ו-Ctrl+C שלח SIGINT)");
    };
    const prevPs = C.ps;
    C.ps = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prevPs ? prevPs(a, ctx) : "";
      const rows = [["dev", 1, "0.0", "0.1", "/bin/bash"]];
      W.code.procs.filter(p => p.alive && p.host === W.at).forEach(p => {
        const exe = p.kind === "py" ? `${p.pyexe || "python3"} ${p.env}/bin/${p.server} ` + p.cmd.replace(/^\S+\s/, "").replace(/ &$/, "") : p.cmd.replace(/ &$/, "");
        rows.push(["dev", p.pid, "0.3", "0.9", exe]);
        if (p.workers.length > 1 || p.workers[0].pid !== p.pid) p.workers.forEach(w => rows.push(["dev", w.pid, "1.2", "2.1", exe]));
        if (p.goRun) rows.push(["dev", p.pid + 3, "0.4", "0.3", `/tmp/go-build${hex("b" + p.pid, 10).replace(/\D/g, "")}/b001/exe/${p.comm}`]);
      });
      W.code.jobs.filter(j => j.kind === "curl" && !j.done).forEach(j => rows.push(["dev", j.pid, "0.0", "0.0", j.cmd]));
      rows.push(["dev", W.code.pid + 99, "0.0", "0.0", "ps " + a.slice(1).join(" ")]);
      if (a.slice(1).some(x => /aux|-e/.test(x))) return withFlush(ctx, "USER         PID %CPU %MEM COMMAND\n" + rows.map(r => `${E.pad(r[0], 9)}${String(r[1]).padStart(7)} ${r[2].padStart(4)} ${r[3].padStart(4)} ${r[4]}`).join("\n"));
      return withFlush(ctx, "    PID TTY          TIME CMD\n" + rows.map(r => `${String(r[1]).padStart(7)} pts/0    00:00:00 ${r[4].split(" ")[0].split("/").pop()}`).join("\n"));
    };
    const prevPgrep = C.pgrep;
    C.pgrep = (a, ctx) => {
      const W = ctx.W; if (!W.code || !W.code.on) return prevPgrep ? prevPgrep(a, ctx) : { code: 1, out: "" };
      const fl = a.slice(1).filter(x => /^-[a-z]+$/.test(x)).join(""), full = fl.includes("f"), long = fl.includes("a") || fl.includes("l"), pat = a.slice(1).filter(x => !x.startsWith("-"))[0] || "";
      let re; try { re = new RegExp(pat); } catch (e) { re = /$^/; }
      const out = [];
      W.code.procs.filter(p => p.alive && p.host === W.at).forEach(p => {
        const cmd = p.cmd.replace(/ &$/, ""), name = p.comm;
        const shown = p.kind === "py" ? `${p.pyexe} ${p.env}/bin/${cmd}` : cmd;
        if (re.test(full ? shown : name)) { out.push(long ? `${p.pid} ${fl.includes("a") ? shown : name}` : String(p.pid)); if (p.workers.length > 1 || p.workers[0].pid !== p.pid) p.workers.forEach(w => out.push(long ? `${w.pid} ${fl.includes("a") ? shown : name}` : String(w.pid))); }
        if (p.goRun && re.test(p.comm)) out.push(long ? `${p.pid + 3} ${p.comm}` : String(p.pid + 3));
      });
      return out.length ? out.join("\n") : { code: 1, out: "" };
    };
  }

  // ---------------- py-spy ----------------
  function pyspy(args, ctx) {
    const W = ctx.W, sub = args[0];
    if (!sub || sub === "--help") return "py-spy 0.4.0\nSampling profiler for Python programs\n\nUSAGE:\n    py-spy <SUBCOMMAND>\n\nSUBCOMMANDS:\n    record    Records stack trace information to a flamegraph, speedscope or raw file\n    top       Displays a top like view of functions consuming CPU\n    dump      Dumps stack traces for a target program to stdout";
    if (sub === "--version" || sub === "-V") return "py-spy 0.4.0";
    if (sub === "top" || sub === "record") return T(ctx)(`(py-spy ${sub} is interactive or writes a file; this simulator supports py-spy dump --pid <pid>)`, `(py-spy ${sub} אינטראקטיבי או כותב קובץ; הסימולטור תומך ב-py-spy dump --pid <pid>)`);
    if (sub !== "dump") return fail(`error: Found argument '${sub}' which wasn't expected, or isn't valid in this context`, 2);
    const { f } = E.flags(args.slice(1), ["pid", "p"]), pid = +(f.pid || f.p);
    if (!pid) return fail("error: The following required arguments were not provided:\n    --pid <pid>", 2);
    if (!ctx.sudo && E.host(W).user !== "root") return fail(`Permission Denied: Try running again with elevated permissions by going 'sudo env "PATH=$PATH" !!'`, 1);
    const p = W.code.procs.find(x => x.alive && (x.pid === pid || x.workers.some(w => w.pid === pid)));
    if (!p) return fail(`Error: Failed to open process ${pid} - is it running?\n\nCaused by:\n    No such file or directory (os error 2)`, 1);
    if (p.kind !== "py") return fail("Error: Failed to find python version from target process", 1);
    const head = [`Process ${pid}: ${p.pyexe} ${p.env}/bin/${p.server} ${p.cmd.replace(/^\S+\s/, "").replace(/ &$/, "")}`, `Python v${PYV} (/usr/bin/python${PYMM})`, ""];
    const isMaster = p.server === "gunicorn" && p.pid === pid || (p.reload && p.pid === pid);
    if (isMaster) { rec(W, "pyspy", { blocking: false, master: true }); return head.concat(`Thread ${pid} (idle): "MainThread"`, "    sleep (gunicorn/arbiter.py:360)", "    run (gunicorn/arbiter.py:206)", "    run (gunicorn/app/base.py:71)").join("\n") + "\n" + T(ctx)("(this is the master process: it only watches the workers. Dump a worker pid instead.)", "(זה תהליך ה-master: הוא רק משגיח על ה-workers. תעשה dump ל-pid של worker.)"); }
    const busy = W.code.jobs.find(j => j.kind === "curl" && !j.done && j.proc === p.pid && j.blocking && j.endAt > W.now && (j.worker === pid || p.workers.length === 1));
    rec(W, "pyspy", { blocking: !!busy, pid });
    if (busy && p.spec.stack) return head.concat(`Thread ${pid} (active): "MainThread"`, ...p.spec.stack(mkP(W, p.dir, p.snap), busy.req).map(l => "    " + l)).join("\n");
    return head.concat(`Thread ${pid} (idle): "MainThread"`, `    select (selectors.py:452)`, `    _run_once (asyncio/base_events.py:2012)`, `    run_forever (asyncio/base_events.py:683)`, `    run_until_complete (asyncio/base_events.py:712)`, `    run (asyncio/runners.py:118)`, `    run (uvicorn/server.py:66)`).join("\n") + (busy ? "" : "\n" + T(ctx)("(idle: no request is running right now. Start a slow request in the background first, then dump.)", "(idle: אין עכשיו בקשה שרצה. תפעיל קודם בקשה איטית ברקע, ואז dump.)"));
  }
  C["py-spy"] = (a, ctx) => withFlush(ctx, pyspy(a.slice(1), ctx));

  // ---------------- hey: a tiny HTTP load generator ----------------
  C.hey = (a, ctx) => {
    const W = ctx.W; const { _, f } = E.flags(a.slice(1), ["n", "c", "z", "m", "q", "d", "H"]);
    const url = _[0]; if (!url) return "Usage: hey [options...] <url>\n\nOptions:\n  -n  Number of requests to run. Default is 200.\n  -c  Number of workers to run concurrently. Default is 50.\n  -z  Duration of application to send requests.\n  -m  HTTP method, one of GET, POST, PUT, DELETE, HEAD, OPTIONS.";
    const u = E.parseUrl(url), proc = W.code && portBusy(W, u.port);
    if (!proc) return fail(`Error distribution:\n  [${f.n || 200}]\tGet "${url}": dial tcp 127.0.0.1:${u.port}: connect: connection refused`);
    const n = +(f.n || 200), c = +(f.c || 50), codes = {}; let tot = 0, slow = 0, fast = 1e9;
    const sample = Math.min(n, 40);
    for (let i = 0; i < sample; i++) { const r = serveReq(W, proc, { method: String(f.m || "GET").toUpperCase(), path: u.path, i, n }); const s = r.ms / 1000; codes[r.status] = (codes[r.status] || 0) + n / sample; tot += s; slow = Math.max(slow, s); fast = Math.min(fast, s); if (proc.kind === "go" && r.leak) proc.leaked += r.leak * (n / sample - 1); }
    proc.workers.forEach(w => { w.busy = []; });
    const avg = tot / sample, total = Math.max(avg * n / c, 0.05);
    ctx.session.tick(Math.min(total, 60));
    rec(W, "hey", { n, port: u.port, path: u.path, codes });
    return withFlush(ctx, `\nSummary:\n  Total:\t${total.toFixed(4)} secs\n  Slowest:\t${slow.toFixed(4)} secs\n  Fastest:\t${fast.toFixed(4)} secs\n  Average:\t${avg.toFixed(4)} secs\n  Requests/sec:\t${(n / total).toFixed(4)}\n\n\nStatus code distribution:\n` + Object.keys(codes).sort().map(k => `  [${k}]\t${Math.round(codes[k])} responses`).join("\n"));
  };

  // ---------------- crontab and a tiny cron (PATH=/usr/bin:/bin, no venv) ----------------
  const tabPath = (W) => "/var/spool/cron/crontabs/" + E.host(W).user;
  C.crontab = (a, ctx) => {
    const W = ctx.W, p = tabPath(W), cur = E.read(W, p);
    if (a[1] === "-l") return cur == null || !cur.trim() ? fail(`no crontab for ${E.host(W).user}`) : cur.replace(/\n$/, "");
    if (a[1] === "-e") { if (cur == null) E.write(W, p, "# m h  dom mon dow   command\n"); W.code.cronOn = true; return { open: p, out: T(ctx)(`(opened your crontab in the editor: change it and press Save)`, `(ה-crontab שלך נפתח בעורך: שנה אותו ולחץ Save)`) }; }
    if (a[1] === "-r") { delete E.host(W).fs[p]; return ""; }
    if (a[1]) { const t = E.read(W, a[1]); if (t == null) return fail(`${a[1]}: No such file or directory`); E.write(W, p, t); W.code.cronOn = true; return ""; }
    return fail("usage:\tcrontab [-u user] file\n\tcrontab [ -u user ] [ -i ] { -e | -l | -r }", 1);
  };
  function cronRun(W, line) {
    const h = W.hosts.laptop || E.host(W), saveAt = W.at, saveCwd = h.cwd;
    let cmd = line.replace(/^\s*(\S+\s+){5}/, ""), log = null, both = /2>&1/.test(cmd);
    const lm = cmd.match(/>>?\s*(\S+)/); if (lm) log = lm[1];
    cmd = cmd.replace(/2>&1/g, "").replace(/>>?\s*\S+/g, "").trim();
    const env = { PATH: "/usr/bin:/bin", HOME: h.home, SHELL: "/bin/sh", LOGNAME: h.user, USER: h.user, VIRTUAL_ENV: "" };
    const outs = []; let ok = true; let cwd = h.home;
    W.at = h.name;
    try {
      for (const part of cmd.split("&&").map(s => s.trim()).filter(Boolean)) {
        const argv = E.tokenize(part).filter(x => typeof x === "string");
        if (argv[0] === "cd") { cwd = E.norm(W, argv[1] || h.home, h); continue; }
        h.cwd = cwd;
        let r;
        if (!C[argv[0]] || /^(uv|uvx|go|hey)$/.test(argv[0])) r = { err: true, code: 127, out: `/bin/sh: 1: ${argv[0]}: not found` };
        else { try { r = C[argv[0]](argv, { W, env, cron: true, session: { tick() {} }, exec: (x) => C[x[0]] ? C[x[0]](x, { W, env, session: { tick() {} } }) : { err: true, out: "" } }); } catch (e) { r = e && e.out != null ? e : { err: true, out: String(e) }; } }
        if (r == null) r = { out: "" }; if (typeof r === "string") r = { out: r };
        const bad = r.err || (r.code && r.code !== 0);
        if (r.out && (!bad || both)) outs.push(r.out);
        if (bad) { ok = false; break; }
      }
    } finally { h.cwd = saveCwd; W.at = saveAt; }
    if (log) { const abs = E.norm(W, log, h); E.write(W, abs, (E.read(W, abs, h) || "") + outs.map(o => o.replace(/\n?$/, "\n")).join(""), h); }
    rec(W, "cron", { ok, line, out: outs.join("\n") });
  }
  E.ticks.push(function (W) {
    if (!W.code || !W.code.cronOn) return;
    const minute = Math.floor(W.now / 60); if (minute <= W.code.cronMin) return; W.code.cronMin = minute;
    const h = W.hosts.laptop || E.host(W), tab = E.read(W, "/var/spool/cron/crontabs/" + h.user, h); if (!tab) return;
    tab.split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#")).forEach(l => {
      const m = l.split(/\s+/)[0]; const step = m === "*" ? 1 : /^\*\/(\d+)$/.test(m) ? +m.slice(2) : /^\d+$/.test(m) ? null : 1;
      if (step === null ? (+m === minute % 60) : (minute % step === 0)) cronRun(W, l);
    });
  });

  // ---------------- Go ----------------
  const KNOWN_MODS = { "go.uber.org/goleak": "v1.3.0", "golang.org/x/sync": "v0.16.0", "github.com/prometheus/client_golang": "v1.22.0" };
  const goRoot = (W) => { let d = E.host(W).cwd; for (;;) { if (E.read(W, d + "/go.mod") != null) return d; if (d === "/" || !d) return null; d = d.replace(/\/[^/]*$/, "") || "/"; } };
  const modPath = (txt) => ((txt || "").match(/^module\s+(\S+)/m) || [])[1];
  const modReqs = (txt) => { const out = {}; const blk = (txt || "").match(/^require\s*\(([\s\S]*?)\)/m); (blk ? blk[1].split("\n") : []).concat(((txt || "").match(/^require\s+[^(\s].*$/mg) || []).map(l => l.replace(/^require\s+/, ""))).forEach(l => { const m = l.trim().match(/^(\S+)\s+(v\S+)/); if (m) out[m[1]] = m[2]; }); return out; };
  function goImports(src) {
    const out = [], ls = String(src).split("\n"); let inBlk = false;
    ls.forEach((l, i) => {
      const t = l.trim();
      if (/^import\s*\($/.test(t)) { inBlk = true; return; }
      if (inBlk && t === ")") { inBlk = false; return; }
      let m;
      if (inBlk && (m = t.match(/^(?:([\w.]+)\s+)?"([^"]+)"/))) out.push({ alias: m[1], path: m[2], line: i + 1, col: l.indexOf('"') + 1 });
      else if ((m = t.match(/^import\s+(?:([\w.]+)\s+)?"([^"]+)"/))) out.push({ alias: m[1], path: m[2], line: i + 1, col: l.indexOf('"') + 1 });
    });
    return out;
  }
  const STD_ALIASES = { time: "time", context: "context", errors: "errors", os: "os", signal: "os/signal", syscall: "syscall", sync: "sync", fmt: "fmt", log: "log", io: "io", json: "encoding/json", http: "net/http", slices: "slices", strings: "strings", strconv: "strconv", atomic: "sync/atomic", httptest: "net/http/httptest", slog: "log/slog", rand: "math/rand/v2" };
  const noStr = (s) => s.replace(/"(?:[^"\\\n]|\\.)*"/g, '""').replace(/`[^`]*`/g, m => m.replace(/[^\n]/g, " ")).replace(/'(?:[^'\\]|\\.)'/g, "' '");
  function goCompile(W, root, files, spec, P) {
    const errs = [];
    files.forEach(rel => {
      const raw = E.read(W, root + "/" + rel) || "", code = noStr(stripC(raw, rel)), lines = code.split("\n");
      let d = 0; for (const c of code) { if (c === "{") d++; else if (c === "}") d--; }
      if (d > 0) { errs.push(`./${rel}:${lines.length}:1: syntax error: unexpected EOF, expected }`); return; }
      if (d < 0) { errs.push(`./${rel}:${lines.length}:1: syntax error: non-declaration statement outside function body`); return; }
      if (!/^package\s+\w+/m.test(code)) { errs.push(`./${rel}:1:1: expected 'package', found 'EOF'`); return; }
      const imps = goImports(stripC(raw, rel)), body = lines.map((l, i) => imps.some(x => x.line === i + 1) || /^\s*import\b/.test(l) ? "" : l).join("\n");
      imps.forEach(im => { if (im.alias === "_" || im.alias === ".") return; const name = im.alias || im.path.split("/").filter(s => !/^v\d+$/.test(s)).pop(); if (!new RegExp("(^|[^.\\w])" + name.replace(/[.]/g, "\\.") + "\\.").test(body)) errs.push(`./${rel}:${im.line}:${im.col}: "${im.path}" imported and not used`); });
      Object.keys(STD_ALIASES).forEach(al => { if (imps.some(x => (x.alias || x.path.split("/").filter(s => !/^v\d+$/.test(s)).pop()) === al)) return; const re = new RegExp("(^|[^.\\w])" + al + "\\.[A-Z]"); const k = lines.findIndex((l, i) => !imps.some(x => x.line === i + 1) && re.test(l)); if (k >= 0 && !new RegExp("(^|\\s)(var\\s+)?" + al + "\\s*(:?=|,)").test(body) && !new RegExp("func\\s*\\([^)]*\\b" + al + "\\s").test(body)) errs.push(`./${rel}:${k + 1}:${lines[k].search(re) + 2}: undefined: ${al}`); });
    });
    if (!errs.length && spec && spec.build) (spec.build(P) || []).forEach(e => errs.push(e));
    return errs;
  }
  function goMissing(W, root, files) {
    const req = modReqs(E.read(W, root + "/go.mod")), out = [];
    files.forEach(rel => goImports(stripC(E.read(W, root + "/" + rel) || "", rel)).forEach(im => {
      if (!im.path.split("/")[0].includes(".")) return;
      const mod = Object.keys(KNOWN_MODS).find(m => im.path === m || im.path.startsWith(m + "/")) || im.path;
      if (!req[mod]) out.push(`${rel}:${im.line}:2: no required module provides package ${im.path}; to add it:\n\tgo get ${im.path}`);
    }));
    return out;
  }
  function goFlags(args, valued) {
    const f = {}, pk = [];
    for (let i = 0; i < args.length; i++) {
      const m = args[i].match(/^--?([\w.-]+)(?:=(.*))?$/);
      if (!m) { pk.push(args[i]); continue; }
      if (m[2] != null) f[m[1]] = m[2]; else if (valued.includes(m[1]) && i + 1 < args.length) f[m[1]] = args[++i]; else f[m[1]] = true;
    }
    return { f, pk };
  }
  const goFiles = (W, root, tests) => E.walk(W, root).map(p => p.slice(root.length + 1)).filter(r => /\.go$/.test(r) && !r.includes("/") && (tests || !/_test\.go$/.test(r))).sort();
  function goPre(ctx, tests) {
    const W = ctx.W, root = goRoot(W);
    if (!root) return { err: fail("go: go.mod file not found in current directory or any parent directory; see 'go help modules'") };
    const mod = modPath(E.read(W, root + "/go.mod")), files = goFiles(W, root, tests), spec = W.code.projects[projectOf(W, root) || root] || {};
    if (!goFiles(W, root, false).length) return { err: fail(`no Go files in ${root}`) };
    const P = mkP(W, root);
    const miss = goMissing(W, root, files);
    if (miss.length) return { err: fail(miss.join("\n")), setup: true, root, mod };
    const errs = goCompile(W, root, files, spec, P);
    if (errs.length) return { err: fail(`# ${mod}\n` + errs.join("\n")), build: true, root, mod, errs };
    return { root, mod, files, spec, P };
  }
  function fmtGo(src) {
    return String(src).split("\n").map(l => { const m = l.match(/^\t*( +)/); if (m) { const tabs = (l.match(/^\t*/)[0].length) + Math.round(m[1].length / 4); l = "\t".repeat(tabs) + l.replace(/^[\t ]+/, ""); } return l.replace(/\)\{(\s*)$/, ") {$1").replace(/\s+$/, ""); }).join("\n");
  }
  C.gofmt = (a, ctx) => {
    const W = ctx.W, { f, pk } = goFlags(a.slice(1), []), paths = pk.length ? pk : null;
    if (!paths) return f.l || f.w ? "" : fail("(gofmt reads stdin when no path is given; try gofmt -l .)");
    const out = []; let changed = 0;
    paths.forEach(p => {
      const abs = E.norm(W, p), list = E.read(W, abs) != null ? [abs] : E.walk(W, abs).filter(x => /\.go$/.test(x));
      list.forEach(x => {
        const src = E.read(W, x), nf = fmtGo(src), rel = x.startsWith(E.host(W).cwd + "/") ? x.slice(E.host(W).cwd.length + 1) : x;
        if (nf === src) { if (!f.l && !f.w && !f.d) out.push(src.replace(/\n$/, "")); return; }
        changed++;
        if (f.l) out.push(rel);
        if (f.d) { const A = src.split("\n"), B = nf.split("\n"); out.push(`diff ${rel}.orig ${rel}`, `--- ${rel}.orig`, `+++ ${rel}`); A.forEach((l, i) => { if (l !== B[i]) out.push(`@@ -${i + 1} +${i + 1} @@`, "-" + l, "+" + B[i]); }); }
        if (f.w) E.write(W, x, nf);
        if (!f.l && !f.w && !f.d) out.push(nf.replace(/\n$/, ""));
      });
    });
    rec(W, "gofmt", { l: !!f.l, w: !!f.w, changed });
    return out.join("\n");
  };
  function goTest(ctx, args) {
    const W = ctx.W, { f } = goFlags(args, ["run", "count", "timeout", "cpuprofile", "memprofile", "coverprofile", "p", "bench", "parallel", "tags"]);
    const pre = goPre(ctx, true);
    if (pre.err) { rec(W, "gotest", { setup: !!pre.setup, build: !!pre.build, pass: false, results: {} }); return pre.setup ? fail(`# ${pre.mod}\n${pre.err.out}\nFAIL\t${pre.mod} [setup failed]\nFAIL`) : pre.build ? fail(`${pre.err.out}\nFAIL\t${pre.mod} [build failed]\nFAIL`) : pre.err; }
    const { root, mod, spec, P } = pre, race = !!f.race, v = !!f.v;
    // go test runs a subset of vet (printf among them) before the tests
    const vt = (spec.vet ? spec.vet(P) : []).filter(x => x.test);
    if (vt.length) { rec(W, "gotest", { vet: true, pass: false, results: {} }); return fail(`# ${mod}\n# [${mod}]\n` + vt.map(x => `./${x.file}:${x.line}:${x.col || 2}: ${x.msg}`).join("\n") + `\nFAIL\t${mod} [build failed]\nFAIL`); }
    let re = null; if (f.run) { try { re = new RegExp(f.run); } catch (e) { return fail(`testing: invalid regexp for -test.run: ${f.run}`); } }
    const all = (spec.tests ? spec.tests(P, { race }) : []), sel = all.filter(t => !re || re.test(t.name));
    const key = E.hash(goFiles(W, root, true).map(r => E.read(W, root + "/" + r)).join("\0") + E.read(W, root + "/go.mod") + JSON.stringify({ race, run: f.run || "", v }), 12);
    if (f.count !== "1" && W.code.goCache[key]) { rec(W, "gotest", { race, pass: true, cached: true, results: Object.fromEntries(sel.map(t => [t.name, true])) }); return v ? W.code.goCache[key] : `ok  \t${mod}\t(cached)`; }
    const out = [], results = {}; let failed = false, raceSeen = false, total = 0.004, hung = null;
    for (const t of sel) {
      if (t.hang) { hung = t; break; }
      const raced = race && t.race;
      const ok = t.pass && !raced;
      const sec = (t.ms || 1) / 1000; total += sec;
      if (v) out.push(`=== RUN   ${t.name}`);
      if (raced) { raceSeen = true; out.push(t.race); }
      if (!ok || v) {
        if (!ok) out.push(`--- FAIL: ${t.name} (${sec.toFixed(2)}s)`); else out.push(`--- PASS: ${t.name} (${sec.toFixed(2)}s)`);
        if (!ok) (t.log || []).forEach(l => out.push("    " + l));
        if (raced) out.push("    testing.go:1617: race detected during execution of test");
      }
      results[t.name] = ok; if (!ok) failed = true;
    }
    if (hung) {
      const tmo = f.timeout || "10m0s", secs = /^(\d+)s$/.test(tmo) ? +tmo.slice(0, -1) : /^(\d+)m/.test(tmo) ? +tmo.match(/^(\d+)m/)[1] * 60 : 600;
      ctx.session.tick(Math.min(secs, 60));
      out.push(`panic: test timed out after ${tmo}`, "\trunning tests:", `\t\t${hung.name} (${tmo})`, "", "goroutine 34 [running]:", "testing.(*M).startAlarm.func1()", "\t/usr/local/go/src/testing/testing.go:2484 +0x394", ...(hung.stack || []), `FAIL\t${mod}\t${secs}.0${Math.floor(W.rand() * 90 + 10)}s`, "FAIL");
      rec(W, "gotest", { race, pass: false, hang: hung.name, results: Object.assign(results, { [hung.name]: false }), run: f.run || "", timeout: tmo });
      return fail(out.join("\n"));
    }
    if (race) total *= 3.2;
    if (failed) out.push("FAIL", `FAIL\t${mod}\t${total.toFixed(3)}s`, "FAIL");
    else { if (v) out.push("PASS"); out.push(`ok  \t${mod}\t${total.toFixed(3)}s`); }
    if (!failed) W.code.goCache[key] = v ? out.join("\n") : true;
    rec(W, "gotest", { race, pass: !failed, raceSeen, results, run: f.run || "", count: f.count || "", all: !failed && sel.length === all.length && sel.length > 0 });
    return failed ? fail(out.join("\n")) : out.join("\n");
  }
  function goBuildBin(ctx, o) {
    const W = ctx.W, env = ctx.env || E.envOf(W), pre = goPre(ctx, false);
    if (pre.err) return pre;
    const name = pre.mod.split("/").pop(), out = o.out ? E.norm(W, o.out.endsWith("/") ? o.out + name : o.out) : pre.root + "/" + name;
    return Object.assign(pre, { out, name, cgo: String(env.CGO_ENABLED) !== "0", stripped: /-s\b/.test(o.ldflags || "") && /-w\b/.test(o.ldflags || ""), goos: env.GOOS || "linux", goarch: env.GOARCH || "amd64" });
  }
  function goStart(ctx, b, cmd, bg, goRun) {
    const W = ctx.W, spec = b.spec, P = mkP(W, b.dir, b.snap), env = ctx.env || E.envOf(W);
    if (!spec.app) { const r = spec.run ? spec.run(P, env) : ""; return typeof r === "string" ? r : r.code ? fail(r.out, r.code) : r.out; }
    const ports = spec.ports ? spec.ports(P, env) : [8080];
    const busy = ports.find(p => portBusy(W, p));
    if (busy) return fail(`${gostamp(W)} listen tcp :${busy}: bind: address already in use` + (goRun ? "\nexit status 1" : ""), 1);
    const proc = newProc(W, { kind: "go", cmd: cmd + " &", comm: b.name, dir: b.dir, spec, snap: b.snap, ports, goRun });
    rec(W, "serve", { pid: proc.pid, server: "go", port: ports[0] });
    const log = (spec.startLog ? spec.startLog(P, env) : [`listening on :${ports[0]}`]).map(l => spec.plainLog ? l : `${gostamp(W)} ${l}`);
    return `[${proc.job.n}] ${proc.pid}\n` + log.join("\n") + (bg ? "" : "\n" + T(ctx)(`(the simulator keeps it running in the background, like a second terminal pane: curl it from here, stop it with kill %${proc.job.n})`, `(הסימולטור משאיר אותו רץ ברקע, כמו חלון טרמינל שני: תעשה לו curl מכאן, ועצור אותו עם kill %${proc.job.n})`));
  }
  function runBinary(a, ctx, abs) {
    const W = ctx.W, b = W.code.bins[abs]; let args = a.slice(1); const bg = args[args.length - 1] === "&";
    if (b.goos !== "linux") return fail(`bash: ${a[0]}: cannot execute binary file: Exec format error`, 126);
    return goStart(ctx, b, a[0], bg, false);
  }
  C.go = (a, ctx) => withFlush(ctx, goCmd(a, ctx));
  function goCmd(a, ctx) {
    const W = ctx.W, sub = a[1], rest = a.slice(2), env = ctx.env || E.envOf(W);
    if (!sub || sub === "help") return "Go is a tool for managing Go source code.\n\nUsage:\n\n\tgo <command> [arguments]\n\nThe commands are:\n\n\tbuild       compile packages and dependencies\n\tenv         print Go environment information\n\tfmt         gofmt (reformat) package sources\n\tget         add dependencies to current module and install them\n\tmod         module maintenance\n\trun         compile and run Go program\n\ttest        test packages\n\ttool        run specified go tool\n\tversion     print Go version\n\tvet         report likely mistakes in packages";
    if (sub === "version") return `go version ${GOV} linux/amd64`;
    if (sub === "env") { const vals = { GOOS: env.GOOS || "linux", GOARCH: env.GOARCH || "amd64", CGO_ENABLED: env.CGO_ENABLED || "1", GOFLAGS: env.GOFLAGS || "", GOPATH: "/home/dev/go", GOMODCACHE: "/home/dev/go/pkg/mod", GOCACHE: "/home/dev/.cache/go-build", GOVERSION: GOV, GOTOOLCHAIN: "auto", GOPROXY: "https://proxy.golang.org,direct" }; const ks = rest.filter(x => !x.startsWith("-")); return ks.length ? ks.map(k => vals[k] != null ? vals[k] : "").join("\n") : Object.keys(vals).map(k => `${k}='${vals[k]}'`).join("\n"); }
    if (sub === "mod") {
      const op = rest[0];
      if (op === "init") {
        if (E.read(W, "go.mod") != null) return fail(`go: ${E.norm(W, "go.mod")} already exists`);
        const m = rest[1]; if (!m) return fail("go: cannot determine module path for source directory " + E.host(W).cwd + " (outside GOPATH, module path must be specified)\n\nExample usage:\n\t'go mod init example.com/m' to initialize a v0 module\n\t'go mod init example.com/m/v2' to initialize a v2 module\n\nRun 'go help mod init' for more information.");
        E.write(W, "go.mod", `module ${m}\n\ngo ${GOV.slice(2)}\n`); rec(W, "gomodinit", { mod: m });
        return `go: creating new go.mod: module ${m}\ngo: to add module requirements and sums:\n\tgo mod tidy`;
      }
      if (op === "tidy") {
        const root = goRoot(W); if (!root) return fail("go: go.mod file not found in current directory or any parent directory; see 'go help modules'");
        const txt = E.read(W, root + "/go.mod"), req = modReqs(txt), need = {}, out = [];
        goFiles(W, root, true).forEach(rel => goImports(stripC(E.read(W, root + "/" + rel), rel)).forEach(im => { if (!im.path.split("/")[0].includes(".")) return; const mod = Object.keys(KNOWN_MODS).find(m => im.path === m || im.path.startsWith(m + "/")); if (mod) need[mod] = req[mod] || KNOWN_MODS[mod]; else out.push(`go: finding module for package ${im.path}`, `go: ${modPath(txt)} imports\n\t${im.path}: cannot find module providing package ${im.path}: module ${im.path}: reading https://proxy.golang.org/${im.path}/@v/list: 404 Not Found`); }));
        if (out.some(l => /cannot find/.test(l))) return fail(out.join("\n"));
        Object.keys(need).filter(m => !req[m]).forEach(m => out.push(`go: finding module for package ${m}`, `go: downloading ${m} ${need[m]}`, `go: found ${m} in ${m} ${need[m]}`));
        const base = txt.replace(/\n*require\s*\([\s\S]*?\)\n?/g, "\n").replace(/^require\s+.*$\n?/mg, "").replace(/\n+$/, "\n");
        E.write(W, root + "/go.mod", base + (Object.keys(need).length ? `\nrequire ${Object.keys(need).length === 1 ? Object.keys(need).map(m => `${m} ${need[m]}`)[0] : "(\n" + Object.keys(need).sort().map(m => `\t${m} ${need[m]}`).join("\n") + "\n)"}\n` : ""));
        E.write(W, root + "/go.sum", Object.keys(need).sort().map(m => `${m} ${need[m]} h1:${E.b64(hex(m + need[m], 32)).slice(0, 43)}=\n${m} ${need[m]}/go.mod h1:${E.b64(hex(m + need[m] + "mod", 32)).slice(0, 43)}=`).join("\n") + (Object.keys(need).length ? "\n" : ""));
        rec(W, "gomodtidy", { mods: Object.keys(need) });
        return out.join("\n");
      }
      if (op === "download") return "";
      if (op === "verify") return "all modules verified";
      return fail(`go mod ${op || ""}: unknown command\nRun 'go help mod' for usage.`, 2);
    }
    if (sub === "get") {
      const root = goRoot(W); if (!root) return fail("go: go.mod file not found in current directory or any parent directory.\n\t'go get' is no longer supported outside a module.");
      const out = [];
      rest.filter(x => !x.startsWith("-")).forEach(spec => { const [p, ver] = spec.split("@"); const mod = Object.keys(KNOWN_MODS).find(m => p === m || p.startsWith(m + "/")); if (!mod) { out.push(`go: module ${p}: reading https://proxy.golang.org/${p}/@v/list: 404 Not Found`); return; } const v = ver && ver !== "latest" ? ver : KNOWN_MODS[mod]; const txt = E.read(W, root + "/go.mod"), req = modReqs(txt); req[mod] = v; const base = txt.replace(/\n*require\s*\([\s\S]*?\)\n?/g, "\n").replace(/^require\s+.*$\n?/mg, "").replace(/\n+$/, "\n"); const ks = Object.keys(req).sort(); E.write(W, root + "/go.mod", base + `\nrequire ${ks.length === 1 ? `${ks[0]} ${req[ks[0]]}` : "(\n" + ks.map(m => `\t${m} ${req[m]}`).join("\n") + "\n)"}\n`); out.push(`go: downloading ${mod} ${v}`, `go: added ${mod} ${v}`); });
      return out.join("\n");
    }
    if (sub === "build") {
      const { f, pk } = goFlags(rest, ["o", "ldflags", "tags", "gcflags", "p"]);
      const b = goBuildBin(ctx, { out: f.o, ldflags: f.ldflags });
      if (b.err) { rec(W, "gobuild", { ok: false }); return b.err; }
      const all = pk.includes("./...") && !f.o;
      if (!all) {
        W.code.bins[b.out] = { dir: projectOf(W, b.root) || b.root, spec: b.spec, snap: snapshot(W, b.root), name: b.name, cgo: b.cgo, stripped: b.stripped, goos: b.goos, goarch: b.goarch, mod: b.mod };
        E.write(W, b.out, `\x7fELF (simulated Go binary: ${b.mod}, ${b.goos}/${b.goarch}, CGO_ENABLED=${b.cgo ? 1 : 0}${b.stripped ? ", stripped" : ""})\n`);
        const rel = b.out.startsWith(E.host(W).cwd + "/") ? b.out.slice(E.host(W).cwd.length + 1) : null;
        C[b.out] = pathCmd; if (rel) { C[rel] = pathCmd; C["./" + rel] = pathCmd; }
      }
      rec(W, "gobuild", { ok: true, out: all ? null : b.out, cgo: b.cgo, stripped: b.stripped, flags: rest.join(" ") });
      return "";
    }
    if (sub === "run") {
      let args = rest.slice(); const bg = args[args.length - 1] === "&"; if (bg) args = args.slice(0, -1);
      const b = goBuildBin(ctx, {}); if (b.err) return b.err;
      return goStart(ctx, { dir: projectOf(W, b.root) || b.root, spec: b.spec, snap: snapshot(W, b.root), name: b.name, mod: b.mod }, "go run " + args.join(" "), bg, true);
    }
    if (sub === "test") return goTest(ctx, rest);
    if (sub === "vet") {
      const pre = goPre(ctx, true); if (pre.err) { rec(W, "govet", { clean: false }); return pre.build ? fail(`# ${pre.mod}\nvet: ${pre.errs[0].replace(/^\.\//, "")}`) : pre.err; }
      const issues = pre.spec.vet ? pre.spec.vet(pre.P) : [];
      rec(W, "govet", { clean: !issues.length });
      return issues.length ? fail(`# ${pre.mod}\n# [${pre.mod}]\n` + issues.map(x => `./${x.file}:${x.line}:${x.col || 2}: ${x.msg}`).join("\n")) : "";
    }
    if (sub === "fmt") { const r = C.gofmt(["gofmt", "-l", "-w", "."], ctx); return r; }
    if (sub === "clean") { if (rest.includes("-testcache")) W.code.goCache = {}; return ""; }
    if (sub === "tool" && rest[0] === "pprof") return pprof(ctx, rest.slice(1));
    return fail(`go ${sub}: unknown command\nRun 'go help' for usage.`, 2);
  }
  function pprof(ctx, args) {
    const W = ctx.W, { f, pk } = goFlags(args, ["seconds", "http", "nodecount"]);
    const src = pk[pk.length - 1]; if (!src) return fail("usage: go tool pprof [options] [binary] <source> ...\n\nOutput formats (select at most one):\n    -top     Outputs top entries in text form\n    -http    Provide web interface at host:port");
    const u = /^https?:\/\//.test(src) ? E.parseUrl(src) : null;
    if (!u) return fail(`${src}: open ${E.norm(W, src)}: no such file or directory\nfailed to fetch any source profiles`);
    const proc = portBusy(W, u.port);
    if (!proc) return fail(`Fetching profile over HTTP from ${src}\n${src}: Get "${src}": dial tcp 127.0.0.1:${u.port}: connect: connection refused\nfailed to fetch any source profiles`);
    const type = (u.path.match(/\/debug\/pprof\/(\w+)/) || [])[1] || "profile";
    const pp = proc.spec.pprof ? proc.spec.pprof(mkP(W, proc.dir, proc.snap), proc, W, type) : null;
    if (!pp) return fail(`Fetching profile over HTTP from ${src}\nserver response: 404 Not Found\nfailed to fetch any source profiles`);
    rec(W, "pprof", { total: pp.total, pid: proc.pid, via: "tool" });
    const head = [`Fetching profile over HTTP from ${src}`, `Saved profile in /home/dev/pprof/pprof.${proc.comm}.${type}.001.pb.gz`, `File: ${proc.comm}`, `Build ID: ${hex(proc.comm, 40)}`, `Type: ${type}`, `Time: ${stamp(W)} UTC`];
    if (f.http) return head.concat(`Serving web UI on http://localhost:${f.http === true || f.http === ":0" ? 41000 + (W.code.pid % 999) : String(f.http).replace(/^:/, "")}`).join("\n") + "\n" + T(ctx)("(the simulator can't open a browser: in real life this opens the flame graph, graph and source views. Use -top here.)", "(הסימולטור לא יכול לפתוח דפדפן: במציאות זה פותח את ה-flame graph, הגרף ותצוגת הקוד. כאן השתמש ב-top-.)");
    const tot = pp.total, rows = pp.rows || [];
    return head.concat(`Showing nodes accounting for ${tot}, 100% of ${tot} total`, "      flat  flat%   sum%        cum   cum%", ...(() => { let sum = 0; return rows.map(([fl, cu, fn]) => { sum += fl; const p = (x) => (tot ? (x / tot * 100) : 0).toFixed(2) + "%"; return `${String(fl).padStart(10)} ${p(fl).padStart(6)} ${p(sum).padStart(6)} ${String(cu).padStart(10)} ${p(cu).padStart(6)}  ${fn}`; }); })()).join("\n");
  }
  C["golangci-lint"] = (a, ctx) => {
    const W = ctx.W, sub = a[1];
    if (sub === "--version" || sub === "version") return "golangci-lint has version 2.16.0 built with go1.27.4 from 4142a21e on 2026-12-09T12:11:09Z";
    if (sub !== "run") return "Usage:\n  golangci-lint [flags]\n  golangci-lint [command]\n\nAvailable Commands:\n  run         Lint the code.\n  linters     List current linters configuration.\n  fmt         Format Go source files.";
    const pre = goPre(ctx, true);
    if (pre.err) return fail(pre.build ? `ERRO [linters_context] typechecking error: ${pre.errs[0]}\n0 issues.` : pre.err.out);
    const issues = (pre.spec.lint ? pre.spec.lint(pre.P) : []);
    rec(W, "lint", { clean: !issues.length, ids: issues.map(x => x.id || x.msg.split(":")[0]) });
    if (!issues.length) return "0 issues.";
    const counts = {}; const out = [];
    issues.forEach(x => { counts[x.linter] = (counts[x.linter] || 0) + 1; const src = (pre.P.src(x.file) || "").split("\n")[x.line - 1] || ""; out.push(`${x.file}:${x.line}:${x.col}: ${x.msg} (${x.linter})`, src, src.slice(0, x.col - 1).replace(/[^\t]/g, " ") + "^"); });
    out.push(`${issues.length} issues:`); Object.keys(counts).sort().forEach(k => out.push(`* ${k}: ${counts[k]}`));
    return fail(out.join("\n"));
  };
  { // file / ldd on simulated Go binaries
    const prevFile = C.file, prevLdd = C.ldd;
    C.file = (a, ctx) => { const W = ctx.W, p = a[a.length - 1], b = W.code && W.code.bins[E.norm(W, p || "")]; if (!b) return prevFile ? prevFile(a, ctx) : (E.read(W, p || "") != null ? `${p}: ASCII text` : fail(`${p}: cannot open \`${p}' (No such file or directory)`)); return `${p}: ELF 64-bit LSB executable, ${b.goarch === "arm64" ? "ARM aarch64" : "x86-64"}, version 1 (SYSV), ${b.cgo ? "dynamically linked, interpreter /lib64/ld-linux-x86-64.so.2, for GNU/Linux 3.2.0" : "statically linked"}, Go BuildID=${hex(p, 20)}/${hex(p + "x", 20)}, ${b.stripped ? "stripped" : "with debug_info, not stripped"}`; };
    C.ldd = (a, ctx) => { const W = ctx.W, p = a[a.length - 1], b = W.code && W.code.bins[E.norm(W, p || "")]; if (!b) return prevLdd ? prevLdd(a, ctx) : fail(`ldd: ${p}: No such file or directory`); return b.cgo ? "\tlinux-vdso.so.1 (0x00007ffd8a9f2000)\n\tlibc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007f3c1a200000)\n\t/lib64/ld-linux-x86-64.so.2 (0x00007f3c1a4b1000)" : { code: 1, out: "\tnot a dynamic executable" }; };
  }

  // ---------------- teacher's notes ----------------
  E.explain.push(function (argv, W, line) {
    if (!W.code) return;
    const N = (key, en, he) => ({ key, en, he }), c = argv[0], s = argv.join(" ");
    if (/python3?$/.test(c) && /-m venv/.test(s)) return N("c-venv", "A venv is just a folder: <code>bin/python</code> (a symlink to the system interpreter), its own empty <code>site-packages</code>, and an <code>activate</code> script. Nothing is copied from the system and nothing leaks into it.", "venv זו פשוט תיקייה: <code>bin/python</code> (symlink ל-interpreter של המערכת), <code>site-packages</code> ריקה משלה, וסקריפט <code>activate</code>. שום דבר לא מועתק מהמערכת ושום דבר לא דולף אליה.");
    if ((c === "source" || c === ".") && /activate/.test(s)) return N("c-activate", "<code>activate</code> only does three things: puts <code>.venv/bin</code> first in <code>PATH</code>, sets <code>VIRTUAL_ENV</code>, and changes the prompt. Any process that doesn't inherit this shell (cron, systemd, sudo, a Dockerfile RUN) doesn't see it.", "<code>activate</code> עושה רק שלושה דברים: שם את <code>.venv/bin</code> ראשון ב-<code>PATH</code>, מגדיר <code>VIRTUAL_ENV</code>, ומשנה את ה-prompt. כל תהליך שלא יורש את ה-shell הזה (cron, systemd, sudo, RUN ב-Dockerfile) לא רואה את זה.");
    if (/^pip3?$/.test(c) && argv[1] === "install") return N("c-pip", "A bare <code>pip</code> is whatever <code>pip</code> comes first in <code>PATH</code>, and it may belong to a different Python than <code>python</code>. <code>python -m pip</code> always installs into the interpreter you just named.", "<code>pip</code> לבד הוא ה-<code>pip</code> הראשון שנמצא ב-<code>PATH</code>, והוא יכול להיות שייך ל-Python אחר מ-<code>python</code>. <code>python -m pip</code> תמיד מתקין ל-interpreter שקראת לו.");
    if (c === "uv" && /^(add|lock)$/.test(argv[1] || "")) return N("c-uvlock", "<code>pyproject.toml</code> says what you <b>want</b> (<code>httpx&gt;=0.28</code>). <code>uv.lock</code> records what you <b>got</b>: the exact version and hash of every package, transitive ones included. Commit both; CI and Docker install from the lock.", "<code>pyproject.toml</code> אומר מה אתה <b>רוצה</b> (<code>httpx&gt;=0.28</code>). <code>uv.lock</code> רושם מה <b>קיבלת</b>: הגרסה וה-hash המדויקים של כל package, כולל התלויות העקיפות. עושים commit לשניהם; CI ו-Docker מתקינים מה-lock.");
    if (c === "uv" && argv[1] === "run") return N("c-uvrun", "<code>uv run</code> checks the lock, syncs <code>.venv</code> if needed, and runs the command with <code>.venv/bin</code> first in <code>PATH</code>. No activate, no \"which python am I using?\".", "<code>uv run</code> בודק את ה-lock, מסנכרן את <code>.venv</code> אם צריך, ומריץ את הפקודה עם <code>.venv/bin</code> ראשון ב-<code>PATH</code>. בלי activate, ובלי \"באיזה python אני משתמש עכשיו?\".");
    if (/^(py-spy|sudo)$/.test(c) && /py-spy dump/.test(s)) return N("c-pyspy", "py-spy reads the stack of a running Python process from outside (ptrace), without restarting it or changing code. On a frozen service it is the fastest way to see <b>which line</b> every thread is stuck on.", "py-spy קורא את ה-stack של תהליך Python שרץ מבחוץ (ptrace), בלי restart ובלי לשנות קוד. בשירות תקוע זו הדרך הכי מהירה לראות <b>על איזו שורה</b> כל thread תקוע.");
    if (c === "gunicorn") return N("c-gunicorn", "gunicorn is a process manager: one master that forks N worker processes and restarts any that die. The worker <b>class</b> decides the protocol: <code>sync</code> speaks WSGI; an ASGI app such as FastAPI needs a Uvicorn worker.", "gunicorn הוא מנהל תהליכים: master אחד שעושה fork ל-N תהליכי worker ומרים מחדש כל אחד שמת. ה-<b>class</b> של ה-worker קובע את הפרוטוקול: <code>sync</code> מדבר WSGI; אפליקציית ASGI כמו FastAPI צריכה Uvicorn worker.");
    if (c === "pytest" || (c === "uv" && /pytest/.test(s))) { if (/-k\b/.test(s)) return N("c-pytest-k", "<code>-k</code> selects tests by a substring of their name (<code>-k \"timeout or pool\"</code>), and <code>-x</code> stops at the first failure. Together they make the edit-test loop a few seconds long.", "<code>-k</code> בוחר בדיקות לפי חלק מהשם שלהן (<code>-k \"timeout or pool\"</code>), ו-<code>-x</code> עוצר בכישלון הראשון. ביחד הם הופכים את הלולאה של עריכה ובדיקה לכמה שניות."); }
    if (c === "go" && argv[1] === "test" && /-race/.test(s)) return N("c-race", "<code>-race</code> builds the test binary with ThreadSanitizer: every memory access is recorded, and two goroutines touching the same address without a happens-before edge are reported even if nothing crashed. It costs 2-10x CPU and 5-10x memory, so it runs in CI, not in production.", "<code>-race</code> בונה את בינארי הבדיקות עם ThreadSanitizer: כל גישה לזיכרון נרשמת, ושני goroutines שנוגעים באותה כתובת בלי סדר happens-before מדווחים גם אם שום דבר לא קרס. זה עולה פי 2 עד 10 ב-CPU ופי 5 עד 10 בזיכרון, ולכן זה רץ ב-CI, לא ב-production.");
    if (c === "go" && argv[1] === "test" && /\(cached\)/.test("")) return null;
    if (c === "go" && argv[1] === "vet") return N("c-vet", "<code>go vet</code> catches code that compiles but is almost certainly wrong: a Printf verb that doesn't match its argument, a copied mutex, an unreachable return. <code>go test</code> already runs a small subset of it (printf is one).", "<code>go vet</code> תופס קוד שמתקמפל אבל כמעט בטוח שגוי: verb של Printf שלא מתאים לארגומנט, mutex שהועתק, return שאי אפשר להגיע אליו. <code>go test</code> כבר מריץ חלק קטן ממנו (printf ביניהם).");
    if (c === "go" && argv[1] === "build" && /CGO_ENABLED=0/.test(line || "")) return N("c-cgo", "With <code>CGO_ENABLED=0</code> the Go toolchain doesn't link libc: the binary is fully static, so it runs on <code>scratch</code> or <code>distroless/static</code> and on Alpine (musl) without surprises.", "עם <code>CGO_ENABLED=0</code> ה-toolchain של Go לא מקשר את libc: הבינארי סטטי לגמרי, ולכן הוא רץ על <code>scratch</code> או <code>distroless/static</code> ועל Alpine (musl) בלי הפתעות.");
    if (c === "go" && argv[1] === "tool" && argv[2] === "pprof") return N("c-pprof", "A goroutine profile counts goroutines by stack. Thousands parked on the same line (<code>chan send</code>, <code>select</code>) is the signature of a leak: something waits for a reader that will never come.", "פרופיל goroutine סופר goroutines לפי stack. אלפים שחונים על אותה שורה (<code>chan send</code>, <code>select</code>) הם החתימה של דליפה: משהו מחכה לקורא שלעולם לא יגיע.");
    if ((c === "kill" || c === "pkill") && /-(TERM|15|SIGTERM)\b/.test(s)) return N("c-sigterm", "SIGTERM is what Kubernetes sends first when a Pod is deleted. A Go program that doesn't catch it dies on the spot, and every in-flight request gets a reset. SIGKILL comes later, after <code>terminationGracePeriodSeconds</code>.", "SIGTERM זה מה ש-Kubernetes שולח ראשון כש-Pod נמחק. תוכנית Go שלא תופסת אותו מתה במקום, וכל בקשה באמצע מקבלת reset. SIGKILL מגיע אחר כך, אחרי <code>terminationGracePeriodSeconds</code>.");
    if (c === "crontab") return N("c-cron", "cron runs your line with <code>/bin/sh</code>, <code>PATH=/usr/bin:/bin</code> and your home as the working directory. No <code>.bashrc</code>, no activated venv, no <code>~/.local/bin</code>. Write absolute paths in crontabs and systemd units.", "cron מריץ את השורה שלך עם <code>/bin/sh</code>, <code>PATH=/usr/bin:/bin</code> וה-home שלך כתיקיית עבודה. בלי <code>.bashrc</code>, בלי venv פעיל, בלי <code>~/.local/bin</code>. כתוב נתיבים מלאים ב-crontab וב-unit של systemd.");
    return null;
  });

  // ---------------- checks ----------------
  E.queryExt.push(function (Q, W) {
    const L = () => (W.code ? W.code.log : []);
    Q.code = {
      log: L,
      last: (kind, pred) => L().slice().reverse().find(x => x.kind === kind && (!pred || pred(x))) || null,
      some: (kind, pred) => L().some(x => x.kind === kind && (!pred || pred(x))),
      after: (kindA, predA, kindB, predB) => { const l = L(), i = l.findIndex(x => x.kind === kindA && (!predA || predA(x))); return i >= 0 && l.slice(i + 1).some(x => x.kind === kindB && (!predB || predB(x))); },
      venv: (p) => W.code.venvs[E.norm(W, p)] || null,
      active: () => E.envOf(W).VIRTUAL_ENV || null,
      server: (port) => W.code.procs.find(p => p.alive && p.ports.includes(port)) || null,
      P: (dir) => mkP(W, E.norm(W, dir)),
      procP: (port) => { const p = W.code.procs.find(x => x.alive && x.ports.includes(port)); return p ? mkP(W, p.dir, p.snap) : null; },
      lock: (dir) => readLock(E.read(W, E.norm(W, dir) + "/uv.lock") || ""),
      pyproject: (dir) => readPyproject(E.read(W, E.norm(W, dir) + "/pyproject.toml") || ""),
      bin: (p) => W.code.bins[E.norm(W, p)] || null,
      fmtOk: (p) => { const s = E.read(W, p); return s != null && fmtGo(s) === s; }
    };
  });
})();
