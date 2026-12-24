/* Dojo engines: real compilers and tools running in a Web Worker (WebAssembly).
     go     the Go compiler, linker, vet and gofmt          cs     Roslyn (C#)
     py     CPython (Pyodide) with pytest                    bicep  the Bicep compiler
     js     the TypeScript compiler, run by the browser      sql    PostgreSQL; T-SQL through Microsoft's parser
     mongo  a mongosh look-alike on mingo
     kube   Kubernetes API validation, Helm, kustomize       tofu   the OpenTofu core with an in-memory cloud
   The page sends {id, kind, req}; the worker answers {id, res}, and {progress} while it downloads.
   tools/test-dojo.js runs this same file in Node. Built by tools/engines (see its README). */
"use strict";
const ENV = self.DOJO_ENV || {}; // Node: {read(path) -> Uint8Array, url(path) -> import URL}
const BASE = ENV.base || new URL("../engines/", self.location.href).href;
let MANIFEST = null, lastProgress = 0;
const enc = new TextEncoder(), dec = new TextDecoder();

async function gunzip(u8) { return new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()); }
async function manifest() { 
  if (MANIFEST || ENV.read) return MANIFEST || {};
  const url = BASE + "manifest.json"; let c = null; try { c = await caches.open("infra-academy-engines"); } catch (e) { /* private mode */ }
  let r = await fetch(url, { cache: "no-cache" }).catch(() => null);
  if (r && r.ok) { if (c) await c.put(url, r.clone()).catch(() => {}); } else r = c && await c.match(url);
  if (!r) throw new Error("the engine files are not reachable, and there is no offline copy yet");
  MANIFEST = await r.json();
  if (c) for (const q of await c.keys()) { const m = q.url.match(/engines\/(.+)\?v=(\w+)$/); if (m && !(MANIFEST[m[1]] && MANIFEST[m[1]][0] === m[2])) await c.delete(q); } // old versions
  return MANIFEST;
}
// Downloads engines/<name>.gz once: the browser cache is keyed by content hash, so it also works offline.
async function load(name) {
  const m = await manifest();
  if (ENV.read) return gunzip(ENV.read(name + ".gz"));
  const info = m[name + ".gz"]; if (!info) throw new Error("missing engine file " + name);
  const url = BASE + name + ".gz?v=" + info[0];
  let cache = null; try { cache = await caches.open("infra-academy-engines"); } catch (e) { /* private mode */ }
  let r = cache && await cache.match(url);
  if (!r) {
    r = await fetch(url); if (!r.ok) throw new Error(`download failed (${r.status}): ${name}`);
    const parts = [], rd = r.body.getReader(); let n = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; tick(name, n, info[1]); }
    const blob = new Blob(parts);
    if (cache) await cache.put(url, new Response(blob)).catch(() => {});
    r = new Response(blob);
  }
  return gunzip(new Uint8Array(await r.arrayBuffer()));
}
const totals = {};
function tick(name, n, size) { totals[name] = [n, size]; const now = Date.now(); if (now - lastProgress < 120 && n < size) return; lastProgress = now; let a = 0, b = 0; for (const k in totals) { a += totals[k][0]; b += totals[k][1]; } self.postMessage({ progress: { done: a, total: b, name } }); }

// ---------- an in-memory file system with the Node "fs" callback API that Go programs expect ----------
const FS = (() => {
  let root, fds, next, out, ino = 1;
  const C = { O_RDONLY: 0, O_WRONLY: 1, O_RDWR: 2, O_CREAT: 64, O_EXCL: 128, O_TRUNC: 512, O_APPEND: 1024, O_DIRECTORY: 65536 };
  const dir = () => ({ d: new Map(), ino: ino++, t: Date.now(), mode: 0o40755 });
  const file = (b) => ({ b: b || new Uint8Array(0), n: b ? b.length : 0, ino: ino++, t: Date.now(), mode: 0o100644 });
  const err = (code) => Object.assign(new Error(code), { code });
  const split = (p) => { const o = []; for (const s of String(p).startsWith("/") ? p.split("/") : ("/work/" + p).split("/")) { if (!s || s === ".") continue; if (s === "..") o.pop(); else o.push(s); } return o; };
  const find = (p) => { let x = root; for (const s of split(p)) { if (!x.d) throw err("ENOTDIR"); x = x.d.get(s); if (!x) throw err("ENOENT"); } return x; };
  const parent = (p) => { const s = split(p), n = s.pop(); const x = find("/" + s.join("/")); if (!x.d) throw err("ENOTDIR"); return [x, n]; };
  const stat = (x) => ({ dev: 1, ino: x.ino, mode: x.mode, nlink: 1, uid: 0, gid: 0, rdev: 0, size: x.d ? 0 : x.n, blksize: 4096, blocks: 0, atimeMs: x.t, mtimeMs: x.t, ctimeMs: x.t, isDirectory: () => !!x.d });
  const wr = (x, buf, at) => { const end = at + buf.length; if (end > x.b.length) { const nb = new Uint8Array(Math.max(end, x.b.length * 2, 1024)); nb.set(x.b.subarray(0, x.n)); x.b = nb; } x.b.set(buf, at); if (end > x.n) x.n = end; };
  const cbify = (f) => (...a) => { const cb = a.pop(); let r; try { r = f(...a); } catch (e) { if (!e.code) throw e; cb(e); return; } cb(null, r); };
  const S = {
    open(p, flags, mode) {
      let x; try { x = find(p); if ((flags & C.O_CREAT) && (flags & C.O_EXCL)) throw err("EEXIST"); } catch (e) { if (e.code !== "ENOENT" || !(flags & C.O_CREAT)) throw e; const [d, n] = parent(p); x = file(); d.d.set(n, x); }
      if ((flags & C.O_DIRECTORY) && !x.d) throw err("ENOTDIR");
      if (flags & C.O_TRUNC) { x.n = 0; x.b = new Uint8Array(0); }
      fds.set(next, { x, pos: 0, app: !!(flags & C.O_APPEND) }); return next++;
    },
    close(fd) { fds.delete(fd); },
    read(fd, buf, off, len, pos) { if (fd === 0) return 0; const f = fds.get(fd); if (!f) throw err("EBADF"); if (f.x.d) throw err("EISDIR"); const at = pos == null ? f.pos : pos, n = Math.max(0, Math.min(len, f.x.n - at)); buf.set(f.x.b.subarray(at, at + n), off); if (pos == null) f.pos += n; return n; },
    write(fd, buf, off, len, pos) { const s = buf.subarray(off, off + len); if (fd === 1 || fd === 2) { S.writeSync(fd, s); return len; } const f = fds.get(fd); if (!f) throw err("EBADF"); const at = pos != null ? pos : f.app ? f.x.n : f.pos; wr(f.x, s, at); if (pos == null) f.pos = at + len; return len; },
    writeSync(fd, buf) { if (out.size < 400000) { out.push(buf.slice()); out.size += buf.length; } return buf.length; },
    fstat: (fd) => fd < 3 ? stat(file()) : stat((fds.get(fd) || (() => { throw err("EBADF"); })()).x), stat: (p) => stat(find(p)), lstat: (p) => stat(find(p)),
    readdir: (p) => { const x = find(p); if (!x.d) throw err("ENOTDIR"); return [...x.d.keys()]; },
    mkdir(p) { const [d, n] = parent(p); if (d.d.has(n)) throw err("EEXIST"); d.d.set(n, dir()); },
    unlink(p) { const [d, n] = parent(p); if (!d.d.delete(n)) throw err("ENOENT"); }, rmdir(p) { const [d, n] = parent(p); const x = d.d.get(n); if (!x) throw err("ENOENT"); if (x.d && x.d.size) throw err("ENOTEMPTY"); d.d.delete(n); },
    rename(a, b) { const [d, n] = parent(a), x = d.d.get(n); if (!x) throw err("ENOENT"); const [e, m] = parent(b); d.d.delete(n); e.d.set(m, x); },
    truncate(p, n) { const x = find(p); x.n = Math.min(x.n, n); }, ftruncate(fd, n) { const x = fds.get(fd).x; if (n > x.n) wr(x, new Uint8Array(n - x.n), x.n); x.n = n; },
    chmod() {}, fchmod() {}, chown() {}, fchown() {}, lchown() {}, utimes() {}, fsync() {}, link() { throw err("ENOSYS"); }, symlink() { throw err("ENOSYS"); }, readlink() { throw err("EINVAL"); }
  };
  const node = { constants: C, writeSync: (fd, b) => S.writeSync(fd, b) };
  for (const k of Object.keys(S)) if (k !== "writeSync") node[k] = cbify(S[k]);
  return {
    node,
    reset() { root = dir(); fds = new Map(); next = 10; this.clearOut(); for (const d of ["/work", "/tmp", "/pkg"]) S.mkdir(d); },
    keepAlive() { const w = find("/"); w.d.set("work", dir()); this.clearOut(); }, // fresh work dir, same process
    clearOut() { out = []; out.size = 0; },
    put(p, data) { const s = split(p); let x = root; for (const d of s.slice(0, -1)) { if (!x.d.has(d)) x.d.set(d, dir()); x = x.d.get(d); } x.d.set(s[s.length - 1], file(typeof data === "string" ? enc.encode(data) : data)); },
    get(p) { const x = find(p); return x.b.subarray(0, x.n); }, has(p) { try { find(p); return true; } catch (e) { return false; } },
    out() { const n = out.reduce((a, b) => a + b.length, 0), u = new Uint8Array(n); let i = 0; for (const b of out) { u.set(b, i); i += b.length; } return dec.decode(u) + (out.size >= 400000 ? "\n… output cut" : ""); }
  };
})();

// ---------- Go ----------
const mods = {};
const compiled = (name) => mods[name] || (mods[name] = load(name).then(b => WebAssembly.compile(b)));
async function goHost() {
  if (self.Go) return;
  self.fs = FS.node;
  self.path = { resolve: (...a) => a.join("/") };
  const cwd = "/work", id = () => 1; self.__proc = { getuid: id, getgid: id, geteuid: id, getegid: id, getgroups: () => [], pid: 1, ppid: 1, umask: () => 0, cwd: () => cwd, chdir() {} };
  if (ENV.read) Object.defineProperty(self, "process", { value: self.__proc, configurable: true, writable: true }); else self.process = self.__proc;
  const src = ENV.read ? dec.decode(ENV.read("go/wasm_exec.js")) : await (await fetch(BASE + "go/wasm_exec.js?v=" + (await manifest())["go/wasm_exec.js"][0])).text();
  (0, eval)(src);
}
async function runGo(mod, argv, env) {
  const go = new self.Go(); let code = 0;
  go.argv = argv; go.env = Object.assign({ TMPDIR: "/tmp", HOME: "/tmp", PWD: "/work", GOOS: "js", GOARCH: "wasm" }, env); go.exit = (c) => { code = c; };
  FS.clearOut();
  const inst = await WebAssembly.instantiate(mod, go.importObject);
  // Files answer at once, so Go can exit inside a nested call; the outer call then fails on the way out. That is a normal exit.
  const resume = go._resume; go._resume = function () { try { return resume.call(go); } catch (e) { if (!go.exited) throw e; } };
  try { await go.run(inst); } catch (e) { if (!go.exited) throw e; }
  return { code, out: FS.out() };
}
let goDeps = null; const goPk = {};
const importsOf = (src) => { const s = src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""), o = []; for (const m of s.matchAll(/^import\s*(?:\(([\s\S]*?)\)|(.*))$/gm)) for (const q of (m[1] || m[2] || "").matchAll(/"([^"]+)"/g)) o.push(q[1]); return o; };
const KINDS = {
  /* {files: {"x.go": src, "x_test.go": src}, run: "regex", vet: bool, fmt: bool}: one package. With _test files: go test -v; package main: go run. */
  async go({ files, vet, fmt, run }) {
    await goHost();
    if (!goDeps) goDeps = JSON.parse(dec.decode(await load("go/deps.json")));
    FS.reset();
    const names = Object.keys(files).filter(f => f.endsWith(".go"));
    for (const f of names) FS.put("/work/" + f, files[f]);
    if (fmt) { const r = await runGo(await compiled("go/gofmt.wasm"), ["gofmt", "-w", ...names]); const o = {}; for (const f of names) o[f] = dec.decode(FS.get("/work/" + f)); return { ok: !r.code, out: r.out, files: o }; }
    const isMain = names.some(f => /^package main\b/m.test(files[f])), tests = names.filter(f => f.endsWith("_test.go"));
    const need = new Set(["runtime"]), q = [...names.flatMap(f => importsOf(files[f]))];
    if (tests.length) q.push("testing", "testing/internal/testdeps", "os", "reflect");
    for (const f of names) for (const im of importsOf(files[f])) if (im !== "unsafe" && !goDeps[im]) return { ok: false, stage: "build", out: `${f}: package ${im} is not in std\n(this lab has the standard library and golang.org/x/sync)`, tests: [] };
    while (q.length) { const p = q.pop(); if (need.has(p) && p !== "runtime" || p === "unsafe") continue; need.add(p); (goDeps[p] || []).forEach(d => { if (!need.has(d)) q.push(d); }); }
    (goDeps.runtime || []).forEach(function add(d) { if (!need.has(d) && d !== "unsafe") { need.add(d); (goDeps[d] || []).forEach(add); } });
    await Promise.all([...need].map(async p => { goPk[p] = goPk[p] || load("go/pkg/" + p.replace(/\//g, "+") + ".a"); FS.put("/pkg/" + p + ".a", await goPk[p]); }));
    const cfg = [...need].map(p => `packagefile ${p}=/pkg/${p}.a`).join("\n") + "\n"; FS.put("/tmp/cfg", cfg);
    const cc = await compiled("go/compile.wasm"), C = (pkg, o, srcs) => runGo(cc, ["compile", "-o", o, "-p", pkg, "-complete", "-lang=go1.27", "-c=1", "-importcfg", "/tmp/cfg", "-pack", ...srcs]);
    const clean = (s) => s.replace(/\/work\//g, "").replace(/^\.\//gm, "").trim();
    const pkg = isMain && !tests.length ? "main" : "kata";
    let r = await C(pkg, "/tmp/kata.a", names);
    if (r.code) return { ok: false, stage: "build", out: clean(r.out), tests: [] };
    let main = "/tmp/kata.a";
    if (tests.length) {
      const fns = tests.flatMap(f => [...files[f].matchAll(/^func (Test[A-Z0-9_]\w*)\(\w+ \*testing\.T\)/gm)].map(m => m[1]));
      FS.put("/work/zz_main.go", `package main\nimport ("os";"testing";"testing/internal/testdeps";k "kata")\nvar tests = []testing.InternalTest{${fns.map(n => `{"${n}", k.${n}}`).join(",")}}\nfunc main() { os.Exit(testing.MainStart(testdeps.TestDeps{}, tests, nil, nil, nil).Run()) }\n`);
      FS.put("/tmp/cfg", cfg + "packagefile kata=/tmp/kata.a\n"); main = "/tmp/main.a";
      r = await C("main", main, ["zz_main.go"]); if (r.code) return { ok: false, stage: "build", out: clean(r.out), tests: [] };
    }
    r = await runGo(await compiled("go/link.wasm"), ["link", "-o", "/tmp/a.wasm", "-importcfg", "/tmp/cfg", "-buildmode=exe", "-s", "-w", main]);
    if (r.code) return { ok: false, stage: "link", out: clean(r.out), tests: [] };
    self.postMessage({ running: true }); // from here a long silence is an endless loop, not a download
    r = await runGo(await WebAssembly.compile(FS.get("/tmp/a.wasm").slice()), ["kata.test"].concat(tests.length ? ["-test.v", "-test.timeout=20s", "-test.paniconexit0"].concat(run ? ["-test.run=" + run] : []) : []));
    const res = { ok: r.code === 0, stage: "run", code: r.code, out: clean(r.out), tests: [] };
    let cur = null; const logs = {};
    for (const l of r.out.split("\n")) {
      const m = l.match(/^--- (PASS|FAIL|SKIP): (\S+) \(([\d.]+)s\)/), s = l.match(/^=== (?:RUN|CONT|NAME)\s+(\S+)/);
      if (s) { cur = s[1].split("/")[0]; continue; }
      if (m) { res.tests.push({ name: m[2], ok: m[1] !== "FAIL", ms: Math.round(m[3] * 1000), error: "" }); cur = m[2]; continue; }
      if (cur && l.trim() && !/^(PASS|FAIL|ok|exit status)\b/.test(l)) (logs[cur] = logs[cur] || []).push(l.replace(/\/work\//g, "").replace(/^ {4}/, ""));
    }
    const crash = r.out.match(/^(?:panic: |fatal error: )[\s\S]*/m);
    if (crash && tests.length) { const n = cur || "test"; if (!res.tests.some(t => t.name === n && !t.ok)) res.tests.push({ name: n, ok: false, ms: 0, error: "" }); }
    for (const t of res.tests) if (!t.ok) t.error = (logs[t.name] || []).slice(0, 25).join("\n");
    if (vet && res.ok) {
      const pf = {}, im = {}; for (const p of need) { pf[p] = `/pkg/${p}.a`; im[p] = p; }
      FS.put("/tmp/vet.cfg", JSON.stringify({ ID: pkg, Compiler: "gc", Dir: "/work", ImportPath: pkg, GoVersion: "go1.27", GoFiles: names.filter(f => !tests.includes(f)).map(f => "/work/" + f), ImportMap: im, PackageFile: pf, Standard: {}, PackageVetx: {}, VetxOutput: "/tmp/vet.out" }));
      const v = await runGo(await compiled("go/vet.wasm"), ["vet", "/tmp/vet.cfg"]);
      res.vet = v.code ? clean(v.out).replace(/^# .*\n/gm, "") : "";
    }
    return res;
  },
  async js(req) {
    const M = await webMod("js/js.js");
    if (!M.isReady()) { const [src, libs] = await Promise.all([load("js/typescript.js"), load("js/libs.json")]); M.init(new Function("module", dec.decode(src) + ";return ts")(undefined), JSON.parse(dec.decode(libs))); }
    return M.run(req, () => self.postMessage({ running: true }));
  },
  async mongo(req) { const M = await webMod("mongo/mongo.js"); self.postMessage({ running: true }); return M.run(req); },
  /* {dialect: "pg" | "mssql", files, order, before, after} */
  async sql(req) {
    const M = await webMod("sql/sql.js"), ms = req.dialect === "mssql";
    if (!M.isReady(ms)) {
      const [wasm, initdb, data, net] = await Promise.all([...M.isReady() ? [0, 0, 0] : [compiled("sql/pglite.wasm"), compiled("sql/initdb.wasm"), load("sql/pglite.data")], ms ? dotnet("tsql") : null]);
      await M.init({ wasm, initdb, data: data && new Blob([data]), tsql: net && ((s) => net.Tsql(s)) }); delete mods["sql/pglite.wasm"]; delete mods["sql/initdb.wasm"];
    }
    self.postMessage({ running: true }); return M.run(req);
  },
  kube: (req) => server("kube", req), tofu: (req) => server("tofu", req),
  py, async cs(req) { const api = await dotnet("cs"); self.postMessage({ running: true }); return JSON.parse(await api.Run(JSON.stringify(req))); }, async bicep(req) { return JSON.parse(await (await dotnet("bicep")).Bicep(JSON.stringify(req))); }
};

const webMod = async (f) => { const m = await manifest(); return import(ENV.url ? ENV.url(f) : BASE + f + "?v=" + m[f][0]); };

// ---------- long-running Go programs that answer calls (kube, tofu) ----------
let srv = null;
async function server(name, req) {
  await goHost();
  if (!srv) {
    FS.reset(); const mod = await compiled(name + "/" + name + ".wasm"), go = new self.Go(); go.argv = [name]; go.env = { TMPDIR: "/tmp", HOME: "/tmp", PWD: "/work", TF_IN_AUTOMATION: "" }; go.exit = () => { srv = null; };
    const inst = await WebAssembly.instantiate(mod, go.importObject);
    await new Promise((ok, no) => { self.dojoReady = ok; go.run(inst).then(() => no(new Error(name + " engine stopped: " + FS.out().slice(0, 600))), no); });
    srv = self.dojoCall; delete mods[name + "/" + name + ".wasm"];
  }
  FS.keepAlive();
  for (const f of Object.keys(req.files || {})) FS.put("/work/" + f, req.files[f]);
  const msg = Object.assign({}, req); if (name === "tofu") msg.files = Object.keys(req.files || {});
  const raw = await new Promise((ok) => srv(JSON.stringify(msg), ok)), res = JSON.parse(raw);
  if (res.crash) { srv = null; throw new Error("engine crash: " + res.crash + "\n" + (res.stack || "").slice(0, 1500)); }
  return res;
}

// ---------- Python ----------
let pyo = null;
const PY_RUN = `
import sys, os, io, json, traceback, contextlib, shutil, importlib
def _dojo(files, tests):
    os.makedirs('/work', exist_ok=True); os.chdir('/work')
    for n in os.listdir('/work'): shutil.rmtree(n) if os.path.isdir(n) else os.remove(n)
    importlib.invalidate_caches()
    if '/work' not in sys.path: sys.path.insert(0, '/work')
    for m in [m for m, v in list(sys.modules.items()) if str(getattr(v, '__file__', None) or '').startswith('/work')]: del sys.modules[m]
    for p, s in files.items():
        os.makedirs(os.path.dirname('/work/' + p) or '/work', exist_ok=True); open('/work/' + p, 'w').write(s)
    out = io.StringIO(); res = []
    if not tests:
        ok = True
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            main = 'main.py' if 'main.py' in files else next(iter(files))
            try: exec(compile(files[main], main, 'exec'), {'__name__': '__main__', '__file__': '/work/' + main})
            except SystemExit as e: ok = not e.code
            except BaseException: ok = False; traceback.print_exc(limit=-4)
        return json.dumps({'ok': ok, 'out': out.getvalue(), 'tests': []})
    import pytest
    class P:
        def pytest_runtest_logreport(self, report):
            if report.when == 'call' or report.failed:
                e = ''
                if report.failed: e = '\\n'.join(l for l in str(report.longreprtext).split('\\n')[-30:])
                res.append({'name': report.nodeid.split('::', 1)[-1], 'ok': not report.failed, 'ms': int(report.duration * 1000), 'error': e, 'out': report.capstdout[-2000:]})
        def pytest_collectreport(self, report):
            if report.failed: res.append({'name': 'import', 'ok': False, 'ms': 0, 'error': str(report.longreprtext)[-3000:], 'out': ''})
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
        code = pytest.main(['-q', '--tb=short', '-p', 'no:cacheprovider', '-W', 'ignore::pytest.PytestAssertRewriteWarning'] + tests, plugins=[P()])
    return json.dumps({'ok': int(code) == 0, 'out': '\\n'.join(r['out'] for r in res if r['out']) or ('' if res else out.getvalue()), 'tests': res})
`;
async function py({ files }) {
  if (!pyo) {
    const m = await manifest(), url = (f) => ENV.url ? ENV.url("py/" + f) : BASE + "py/" + f + "?v=" + m["py/" + f][0];
    const { loadPyodide } = await import(url("pyodide.js"));
    const files = {}; for (const f of ["pyodide.asm.wasm", "python_stdlib.zip", "packages.zip"]) files[f] = await load("py/" + f);
    pyo = await boot(loadPyodide, files, url);
    pyo.unpackArchive(files["packages.zip"], "zip", { extractDir: "/lib/dojo" });
    pyo.runPython("import sys; sys.path.append('/lib/dojo'); import dojo_aio\n" + PY_RUN);
  }
  const tests = Object.keys(files).filter(f => /(^|\/)test_.*\.py$/.test(f));
  pyo.globals.set("_f", pyo.toPy(files)); pyo.globals.set("_t", pyo.toPy(tests));
  self.postMessage({ running: true });
  return JSON.parse(pyo.runPython("_dojo(_f, _t)"));
}
// Pyodide asks for its own files with fetch(): answer from the unpacked copies.
async function boot(loadPyodide, files, url) {
  if (ENV.pyBoot) return ENV.pyBoot(loadPyodide, files);
  const real = self.fetch;
  self.fetch = (u, o) => { const n = String(u && u.url || u).split("?")[0].split("/").pop(); return files[n] ? Promise.resolve(new Response(files[n], { headers: { "Content-Type": n.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } })) : real(u, o); };
  try { return await loadPyodide({ indexURL: BASE + "py/", lockFileURL: url("pyodide-lock.json") }); } finally { self.fetch = real; }
}

// ---------- .NET ----------
let net = null;
async function dotnet(mode) {
  if (net) return net;
  const m = await manifest(), url = (f) => ENV.url ? ENV.url("dotnet/" + f) : BASE + "dotnet/" + f + "?v=" + m["dotnet/" + f][0];
  self.dotnetSidecar = true; // a worker without this flag is taken for a helper thread that waits for its master
  const { dotnet: host } = await import(url("dotnet.js"));
  // C# does not need the Bicep and Azure assemblies, T-SQL needs only its parser
  const skip = /^(Azure\.|Microsoft\.(WindowsAzure|Identity|Extensions|VisualStudio|PowerPlatform|VisualBasic|Graph)|System\.(ServiceModel|Private\.(Windows|ServiceModel|DataContract)|Data|Drawing|Speech|Web\.|Configuration|Text\.Encoding\.CodePages|ComponentModel\.Composition|Windows|Management|Security\.Cryptography\.(Xml|Pkcs))|Newtonsoft|Scriban|SharpYaml|Humanizer|Oras|Json|TestableIO|Semver)/, not = { cs: /^Microsoft\.SqlServer/, tsql: /^(Microsoft\.CodeAnalysis|Bicep|xunit)/, bicep: /^Microsoft\.SqlServer/ }[mode];
  const api = await host.withDiagnosticTracing(false).withModuleConfig({ onConfigLoaded: (c) => { const r = c.resources; for (const k of ["assembly", "coreAssembly", "satelliteResources"]) if (Array.isArray(r[k])) r[k] = r[k].filter(a => { const n = a.virtualPath || a.name; return !not.test(n) && (mode === "bicep" || !skip.test(n)); }); } })
    .withResourceLoader((type, name) => type === "dotnetjs" ? url(name) : (async () => { const b = await load("dotnet/" + name); return new Response(b, { headers: { "Content-Type": name.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } }); })()).create();
  const ex = await api.getAssemblyExports(api.getConfig().mainAssemblyName);
  await api.runMain(api.getConfig().mainAssemblyName, []);
  return net = ex.Api;
}

self.onmessage = async (e) => {
  const { id, kind, req } = e.data; const t0 = Date.now();
  try { const res = await KINDS[kind](req); res.ms = Date.now() - t0; self.postMessage({ id, res }); }
  catch (err) { self.postMessage({ id, error: String(err && err.stack || err) }); }
};
