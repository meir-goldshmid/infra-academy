// Runs js/dojo-worker.js in a Node worker thread, with the engine files read from engines/.
// Used by tools/test-dojo.js; the browser side of the same protocol is in js/dojo.js.
const { Worker, isMainThread, workerData } = require("worker_threads");
const fs = require("fs"), path = require("path"), os = require("os"), { pathToFileURL } = require("url");
const root = path.join(__dirname, "..");
if (!isMainThread && workerData && workerData.dojo) {
  const { parentPort } = require("worker_threads"), eng = path.join(root, "engines");
  globalThis.self = globalThis; self.location = { href: "file:///js/dojo-worker.js" };
  self.postMessage = (m) => { if (!m.progress && !m.running) parentPort.postMessage(m); };
  self.DOJO_ENV = {
    base: "file:///engines/", read: (f) => fs.readFileSync(path.join(eng, f)), url: (f) => f === "py/pyodide.js" ? "data:text/javascript;base64," + Buffer.from(fs.readFileSync(path.join(eng, f), "utf8").replace(/(pyodide\.asm\.js)\?v=\w+/, "$1")).toString("base64") : pathToFileURL(path.join(eng, f)).href, // Windows file names can't hold "?"
    async pyBoot(loadPyodide, files) {
      const d = fs.mkdtempSync(path.join(os.tmpdir(), "dojo-py-"));
      try { for (const f of ["pyodide.asm.wasm", "python_stdlib.zip"]) fs.writeFileSync(path.join(d, f), files[f]); for (const f of ["pyodide.js", "pyodide.asm.js", "pyodide-lock.json"]) fs.copyFileSync(path.join(eng, "py", f), path.join(d, f)); return await loadPyodide({ indexURL: d + path.sep }); } finally { fs.rmSync(d, { recursive: true, force: true }); }
    }
  };
  ["stdin", "stdout", "stderr"].forEach((k, i) => { if (process[k].fd == null) process[k].fd = i; });
  parentPort.on("message", (m) => self.onmessage({ data: m }));
  (0, eval)(fs.readFileSync(path.join(root, "js/dojo-worker.js"), "utf8"));
}
class Engine {
  constructor(kind) { this.kind = kind; this.n = 0; }
  start() { this.w = new Worker(__filename, { workerData: { dojo: true }, stdout: true, stderr: true }); this.wait = new Map(); this.w.on("message", (m) => { const p = this.wait.get(m.id); this.wait.delete(m.id); if (m.error) p.no(new Error(m.error)); else p.ok(m.res); }); this.w.on("error", (e) => { for (const p of this.wait.values()) p.no(e); this.wait.clear(); this.w = null; }); }
  call(req, ms = 120000) { if (!this.w) this.start(); const id = ++this.n; return new Promise((ok, no) => { const t = setTimeout(() => { this.wait.delete(id); this.stop(); no(new Error("timeout")); }, ms); this.wait.set(id, { ok: (r) => { clearTimeout(t); ok(r); }, no: (e) => { clearTimeout(t); no(e); } }); this.w.postMessage({ id, kind: this.kind, req }); }); }
  stop() { if (this.w) { this.w.terminate(); this.w = null; } }
}
if (isMainThread) module.exports = { Engine };
