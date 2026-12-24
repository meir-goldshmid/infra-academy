// Runs every example of the code editor page (content/code-examples.js). Usage: node tools/test-examples.js [language] [--show]
const { Engine } = require("./dojo-node.js"), show = process.argv.includes("--show"), pick = process.argv.slice(2).find(a => a[0] !== "-");
globalThis.window = globalThis; require("../content/code-examples.js");
const K = { ts: ["js", "main.ts"], python: ["py", "main.py"], csharp: ["cs", "Program.cs"], go: ["go", "main.go"], postgres: ["sql", "query.sql", "pg"], sqlserver: ["sql", "query.sql", "mssql"], mongodb: ["mongo", "query.js"], terraform: ["tofu", "main.tf"], bicep: ["bicep", "main.bicep"], k8s: ["kube", "app.yaml"] };
let bad = 0, n = 0;
Promise.all(Object.entries(INFRA.codeExamples).filter(([id]) => !pick || id === pick).map(async ([id, x]) => {
  const [kind, f, dialect] = K[id], e = new Engine(kind);
  for (const c of x.list) {
    n++; let ok = false, out = "";
    try {
      const files = { [f]: c.code }, r = await e.call(kind === "kube" ? { op: "apply", files } : kind === "tofu" ? { op: "plan", files } : kind === "bicep" ? { entry: f, files } : { files, dialect, before: x.setup }, 60000);
      const er = [].concat(r.errors || [], ...(r.objects || []).map(o => o.errors || []), (r.diags || []).filter(d => d.severity !== "info").map(d => d.message || d.summary)); out = r.out || r.text || ""; ok = r.ok !== false && !er.length && (kind !== "cs" || r.compiled); if (!ok) out += "\n" + JSON.stringify(er).slice(0, 800);
    } catch (err) { out = err.message; }
    if (!ok) bad++; if (!ok || show) console.log(`--- ${ok ? "ok" : "FAILED"} ${id}: ${c.t.en}\n${out}`);
  }
  e.stop();
})).then(() => { console.log(`${n} examples, ${bad} failed`); process.exit(bad ? 1 : 0); });
