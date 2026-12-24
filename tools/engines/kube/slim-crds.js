// Strips descriptions from CRDs and writes them as compact JSON (crds.json): the engine only needs the schema.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const strip = (o) => { if (Array.isArray(o)) return o.map(strip); if (!o || typeof o !== "object") return o; const r = {}; for (const [k, v] of Object.entries(o)) if (!(k === "description" && typeof v === "string")) r[k] = strip(v); return r; };
const src = process.argv[2], out = [];
for (const f of fs.readdirSync(src).filter(f => f.endsWith(".yaml")).sort()) {
  const j = JSON.parse(cp.execFileSync("python", ["-c", "import sys,yaml,json;json.dump(yaml.safe_load(open(sys.argv[1],encoding='utf8')),sys.stdout)", path.join(src, f)], { maxBuffer: 1 << 28 }));
  out.push({ spec: strip(j.spec) });
}
fs.writeFileSync(path.join(__dirname, "crds.json"), JSON.stringify(out));
console.log("crds.json", out.length, fs.statSync(path.join(__dirname, "crds.json")).size);
