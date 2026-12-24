// Finds the code samples in lessons that really run, and writes them to content/runnable.js ({hash of the text: language of the editor}).
// Those samples get a "Run and edit" button. A sample counts when its engine finishes without an error and prints something.
// Usage: node tools/runnable.js            new or changed samples only
//        node tools/runnable.js --all      runs every sample again
//        node tools/runnable.js --why x    shows why samples of the lessons that match x were left out
const fs = require("fs"), path = require("path"), vm = require("vm"), { Engine } = require("./dojo-node.js");
const root = path.join(__dirname, ".."), file = path.join(root, "content/runnable.js"), all = process.argv.includes("--all"), why = process.argv.includes("--why") && process.argv[process.argv.indexOf("--why") + 1];
const box = { console, setTimeout, clearTimeout }; box.window = box.globalThis = box; box.INFRA = { lessons: [], glossary: [], scenarios: [] }; vm.createContext(box);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), box, { filename: f });
for (const m of fs.readFileSync(path.join(root, "index.html"), "utf8").matchAll(/<script src="(content\/[^"/]+\.js|js\/dojo-check\.js)"><\/script>/g)) if (!/kata-|runnable/.test(m[1]) && fs.existsSync(path.join(root, m[1]))) load(m[1]);
const I = box.INFRA, D = I.dojoCheck, old = fs.existsSync(file) ? (load("content/runnable.js"), I.runnable) : {};
// the same function as in js/editor.js
const hash = (s) => { let h = 0x811c9dc5; for (const c of s.trim()) { h ^= c.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
const text = (h) => h.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&nbsp;/g, "\u00a0").replace(/&amp;/g, "&").replace(/^\n/, "");
function guess(s) {
  if (/^\s*(\$|#|>|PS>) ?(kubectl|curl|docker|npm|node|go|python|dotnet|terraform|helm|psql|git)\b/m.test(s)) return [];
  if (/^package main\b/m.test(s) && /func main\(/.test(s)) return ["go"];
  if (/\bConsole\.Write/.test(s)) return ["csharp"];
  if (/^\s*(apiVersion|kind):/m.test(s) && /^\s*kind:/m.test(s) && /^\s*metadata:/m.test(s) && !/\{\{/.test(s)) return ["k8s"];
  if (/^(resource|variable|locals|module|output|data) *("|\{)/m.test(s)) return ["terraform"];
  if (/^(param|resource|var|targetScope)\b.*[=@]/m.test(s) && /'/.test(s) && /^resource \w+ '/m.test(s)) return ["bicep"];
  if (/^\s*db\.\w+/m.test(s)) return ["mongodb"];
  if (/^\s*(SELECT|WITH|CREATE|INSERT|EXPLAIN|BEGIN|DECLARE|MERGE)\b/im.test(s) && !/console\.|print\(/.test(s)) return /\b(TOP ?\(?\d|NVARCHAR|GETDATE|DATEADD|SCOPE_IDENTITY|IDENTITY\(|@@|DECLARE @)|^GO$/im.test(s) ? ["sqlserver"] : ["postgres"];
  if (/console\.(log|table)/.test(s) && !/\brequire\(|document\.|window\./.test(s)) return ["ts"];
  if (/^\s*print\(|\bprint\(/m.test(s)) return ["python"];
  return [];
}
const LANG = { ts: ["js", "main.ts"], python: ["py", "main.py"], csharp: ["cs", "Program.cs"], go: ["go", "main.go"], postgres: ["sql", "query.sql", "pg"], sqlserver: ["sql", "query.sql", "mssql"], mongodb: ["mongo", "query.js"], terraform: ["tofu", "main.tf"], bicep: ["bicep", "main.bicep"], k8s: ["kube", "app.yaml"] };
const jobs = {}, out = {}, seen = new Set(); let total = 0;
for (const l of I.lessons) for (const lang of ["en", "he"]) for (const src of [...(l.sections || []).map(s => s.body), ...(l.interview || []).map(q => q.a), l.analogy]) for (const m of String(src && src[lang] || "").matchAll(/<pre[^>]*>([\s\S]*?)<\/pre>/g)) {
  const s = text(m[1]), h = hash(s); if (seen.has(h)) continue; seen.add(h); const id = guess(s)[0]; if (!id) continue; total++;
  if (!all && old[h]) { out[h] = old[h]; continue; } if (why && !new RegExp(why).test(l.id)) continue;
  (jobs[LANG[id][0]] = jobs[LANG[id][0]] || []).push({ h, s, id, l: l.id });
}
async function one(e, j) {
  const [kind, f, dialect] = LANG[j.id], files = { [f]: j.s.replace(/\s+$/, "") }, call = (k, r) => e.call(r, 25000);
  if (["tofu", "bicep", "kube"].includes(kind)) {
    if (kind === "kube") { const r = await call(kind, { op: "apply", files }), er = [].concat(r.errors || [], ...(r.objects || []).map(o => o.errors)); return er.length || !(r.objects || []).length ? er.join("; ") || "nothing" : ""; }
    if (kind === "tofu") { const r = await call(kind, { op: "plan", files }); return r.ok === false || (r.diags || []).some(d => d.severity === "error") || !/will be|Outputs/.test(r.text || "") ? (r.text || "failed").slice(0, 300) : ""; }
    const r = await call(kind, { entry: f, files }); return (r.diags || []).length || !(r.resources || []).length ? JSON.stringify(r.diags) : "";
  }
  const r = await call(kind, { files, dialect }); if (!r.ok || (kind === "cs" && !r.compiled)) return (r.error || r.out || JSON.stringify(r.diags || "")).slice(0, 300); return r.out && r.out.trim() ? "" : "no output";
}
(async () => {
  const count = {};
  await Promise.all(Object.entries(jobs).map(async ([kind, list]) => {
    const e = new Engine(kind);
    for (const j of list) { let bad; try { bad = await one(e, j); } catch (x) { bad = x.message; e.stop(); } if (!bad) { out[j.h] = j.id; count[j.id] = (count[j.id] || 0) + 1; } else { if (why) console.log(`--- ${j.l} (${j.id})\n${j.s.slice(0, 200)}\n=> ${bad}`); } }
    e.stop();
  }));
  if (!why) fs.writeFileSync(file, "/* Generated by tools/runnable.js: the code samples of lessons that really run (hash of the text: language). Don't edit by hand. */\nwindow.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };\nINFRA.runnable = " + JSON.stringify(Object.fromEntries(Object.entries(out).sort())) + ";\n");
  console.log(`samples that look like whole programs: ${total}, run now: ${Object.values(jobs).flat().length}, new that work: ${JSON.stringify(count)}, runnable in total: ${Object.keys(out).length}`); process.exit(0);
})();
