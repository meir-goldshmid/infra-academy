// Copies the built engines into engines/ and writes engines/manifest.json (file -> [hash, size]).
// Usage: node tools/engines/assemble.js <build output dir> <pyodide download dir>
const fs = require("fs"), path = require("path"), zlib = require("zlib"), crypto = require("crypto"), cp = require("child_process");
const [src, py] = process.argv.slice(2), root = path.join(__dirname, "../.."), out = path.join(root, "engines");
const put = (rel, b) => { const p = path.join(out, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, b); };
const gz = (b) => zlib.gzipSync(b, { level: 9 });
if (src) {
  for (const d of ["go", "kube", "tofu", "dotnet"]) fs.rmSync(path.join(out, d), { recursive: true, force: true });
  for (const n of ["kube", "tofu"]) put(`${n}/${n}.wasm.gz`, fs.readFileSync(path.join(src, n + ".wasm.gz")));
  const copy = (d) => { for (const f of fs.readdirSync(path.join(src, d), { withFileTypes: true })) { if (f.isDirectory()) copy(d + "/" + f.name); else if (f.name !== "VERSION") put(d + "/" + f.name, fs.readFileSync(path.join(src, d, f.name))); } };
  copy("go"); const dj = path.join(out, "go/deps.json"); put("go/deps.json.gz", gz(fs.readFileSync(dj))); fs.rmSync(dj);
  copy("dotnet");
  for (const f of ["dotnet.js", "dotnet.native.js", "dotnet.runtime.js"]) { put("dotnet/" + f, zlib.gunzipSync(fs.readFileSync(path.join(out, "dotnet", f + ".gz")))); fs.rmSync(path.join(out, "dotnet", f + ".gz")); }
}
if (py) {
  fs.rmSync(path.join(out, "py"), { recursive: true, force: true });
  // .mjs -> .js: Python's http.server on Windows serves .mjs with a type that browsers refuse to run as a module
  const asm = fs.readFileSync(path.join(py, "pyodide.asm.mjs"));
  put("py/pyodide.asm.js", asm);
  // the hash in the name of the inner import lets sw.js keep it for offline use, like the other loaders
  put("py/pyodide.js", fs.readFileSync(path.join(py, "pyodide.mjs"), "utf8").replaceAll("pyodide.asm.mjs", "pyodide.asm.js?v=" + crypto.createHash("sha256").update(asm).digest("hex").slice(0, 12)));
  put("py/pyodide-lock.json", fs.readFileSync(path.join(py, "pyodide-lock.json")));
  for (const f of ["pyodide.asm.wasm", "python_stdlib.zip"]) put("py/" + f + ".gz", gz(fs.readFileSync(path.join(py, f))));
  // one zip with pytest, pydantic, PyYAML and our event loop
  const code = `import zipfile,glob,sys,os
z=zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_STORED)
for w in sorted(glob.glob(sys.argv[1]+'/*.whl')):
    i=zipfile.ZipFile(w)
    for n in i.namelist():
        if not n.endswith('/') and '/tests/' not in n: z.writestr(zipfile.ZipInfo(n), i.read(n))
z.writestr(zipfile.ZipInfo('dojo_aio.py'), open(sys.argv[3]).read()); z.close()`;
  const tmp = path.join(py, "packages.zip"); cp.execFileSync("python", ["-I", "-c", code, py, tmp, path.join(__dirname, "py/dojo_aio.py")]); put("py/packages.zip.gz", gz(fs.readFileSync(tmp)));
}
const man = {}; let total = 0;
const walk = (d) => { for (const f of fs.readdirSync(path.join(out, d), { withFileTypes: true })) { const r = d ? d + "/" + f.name : f.name; if (f.isDirectory()) walk(r); else if (/\.(gz|m?js|json)$/.test(r) && r !== "manifest.json") { const b = fs.readFileSync(path.join(out, r)); man[r] = [crypto.createHash("sha256").update(b).digest("hex").slice(0, 12), b.length]; total += b.length; } } };
walk(""); put("manifest.json", JSON.stringify(man));
console.log(Object.keys(man).length + " files, " + (total / 1e6).toFixed(1) + " MB");
