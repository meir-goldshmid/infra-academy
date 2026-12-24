// Grades every kata with the real engines: the solution must pass every check, the starter must fail,
// and each check must fail for the starter or guard something (reported with --strict). Also checks the kata data.
// Usage: node tools/test-dojo.js                     all katas
//        node tools/test-dojo.js go terraform        some tracks
//        node tools/test-dojo.js go-errgroup-fanout  one kata, with the full output
//        --data                                      only the data checks (fast, no engines)
const fs = require("fs"), path = require("path"), vm = require("vm"), os = require("os");
const { Engine } = require("./dojo-node.js");
const root = path.join(__dirname, "..");
const args = process.argv.slice(2), dataOnly = args.includes("--data"), pick = args.filter(a => !a.startsWith("--"));
const box = { console }; box.window = box; box.globalThis = box; box.INFRA = { lessons: [], glossary: [], scenarios: [] }; box.btoa = btoa; box.atob = atob; vm.createContext(box);
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]).filter(s => s === "js/dojo-check.js" || /^content\/[^/]+\.js$/.test(s));
// files that are not in index.html yet (a kata file being written) are loaded too
for (const f of fs.readdirSync(path.join(root, "content")).filter(f => /^kata-.*\.js$/.test(f))) if (!scripts.includes("content/" + f)) scripts.push("content/" + f);
for (const s of ["js/dojo-check.js", ...scripts.filter(s => s !== "js/dojo-check.js")]) {
  try { vm.runInContext(fs.readFileSync(path.join(root, s), "utf8"), box, { filename: s }); }
  catch (e) { if (!pick.length || pick.some(p => s === `content/kata-${p}.js`) || !/kata-/.test(s)) throw e; console.log(`(skipped ${s}: ${e.message})`); }
}
const I = box.INFRA, D = I.dojoCheck, errors = [], notes = [];
const TRACKS = ["go", "csharp", "python", "k8s", "helm", "argo", "terraform", "bicep", "js", "postgres", "sqlserver", "mongodb"];
const lessonIds = new Set(I.lessons.map(l => l.id)), ids = new Set();
const bi = (o, w) => { if (!o || typeof o.en !== "string" || typeof o.he !== "string" || !o.en.trim() || !o.he.trim()) errors.push(`${w}: missing bilingual {en,he}`); };
for (const k of I.katas) {
  const w = `kata ${k.id}`;
  if (!/^[a-z0-9-]+$/.test(k.id || "") || ids.has(k.id)) errors.push(`${w}: bad or duplicate id`); ids.add(k.id);
  if (!TRACKS.includes(k.track)) errors.push(`${w}: track must be one of ${TRACKS}`);
  if (![1, 2, 3, 4].includes(k.level)) errors.push(`${w}: level must be 1-4`);
  if (!["write", "fix", "refactor"].includes(k.kind)) errors.push(`${w}: kind must be write | fix | refactor`);
  ["title", "why", "learn", "task", "after"].forEach(f => bi(k[f], `${w}.${f}`));
  if (!(k.hints || []).length) errors.push(`${w}: needs hints`); (k.hints || []).forEach((h, i) => bi(h, `${w}.hints[${i}]`));
  (k.checks || []).forEach((c, i) => { bi(c.t, `${w}.checks[${i}].t`); if (typeof c.run !== "function") errors.push(`${w}.checks[${i}]: needs run()`); });
  if (!k.files || !Object.keys(k.files).length) errors.push(`${w}: needs files`);
  if (!k.solution || !Object.keys(k.solution).length) errors.push(`${w}: needs a solution`);
  if (!Object.keys(k.tests || {}).length && !(k.checks || []).length) errors.push(`${w}: needs tests or checks`);
  (k.lessons || []).forEach(id => { if (!lessonIds.has(id)) errors.push(`${w}: unknown lesson ${id}`); });
}
const chosen = I.katas.filter(k => !pick.length || pick.includes(k.track) || pick.includes(k.id)), one = pick.length && chosen.length === 1;
const missing = pick.filter(p => !TRACKS.includes(p) && !ids.has(p)); if (missing.length) errors.push("unknown kata or track: " + missing.join(", "));
const KIND = (k) => D.CODE[k.track] || (k.track === "terraform" ? "tofu" : k.track === "bicep" ? "bicep" : /^(postgres|sqlserver)$/.test(k.track) ? "sql" : k.track === "mongodb" ? "mongo" : "kube");
async function lane(kind, list) {
  const e = new Engine(kind), call = (k, req) => { if (k !== kind) throw new Error(`a ${kind} kata called the ${k} engine`); return e.call(req, 90000); };
  for (const k of list) {
    const t0 = Date.now();
    try {
      const good = await D.grade(k, Object.assign({}, k.files, k.solution), call);
      const bad = await D.grade(k, Object.assign({}, k.files), call);
      const fails = good.checks.filter(c => !c.ok);
      if (!good.ok) errors.push(`kata ${k.id}: the solution fails:\n` + fails.map(c => `    x ${c.t.en || c.t}: ${c.msg}`).join("\n"));
      if (bad.ok) errors.push(`kata ${k.id}: the starter already passes`);
      const warns = (good.diags || []).filter(d => d.severity === "warning"); if (warns.length) errors.push(`kata ${k.id}: the solution compiles with warnings: ${warns.map(d => d.id + " " + d.message).join("; ")}`);
      if (args.includes("--strict")) good.checks.forEach((c, i) => { const b = bad.checks[i]; if (b && b.ok && bad.checks.length === good.checks.length) notes.push(`${k.id}: "${c.t.en || c.t}" already passes for the starter`); });
      if (one) { const show = (r) => r.checks.map(c => `  ${c.ok ? "ok" : "x "} ${c.t.en || c.t}${c.ok ? "" : "\n       " + String(c.msg).replace(/\n/g, "\n       ")}`).join("\n"); console.log(`--- starter\n${show(bad)}\n--- solution\n${show(good)}\n${good.out}`); if (!D.isCode(k)) { const p = await D.preview(k, Object.assign({}, k.files, k.solution), call); console.log(`--- preview: ${p.cmd}\n${p.out.slice(0, 3000)}`); } }
    } catch (x) { errors.push(`kata ${k.id}: ${x.message}`); }
    if (args.includes("--time")) console.log(`${k.id} ${Date.now() - t0}ms`);
  }
  e.stop();
}
(async () => {
  if (!dataOnly) {
    // one lane per engine, split in two for the long ones; at most half the CPU cores
    const by = {}; chosen.forEach(k => (by[KIND(k)] = by[KIND(k)] || []).push(k));
    const jobs = []; for (const [kind, l] of Object.entries(by)) { const n = l.length > 12 ? 2 : 1; for (let i = 0; i < n; i++) jobs.push([kind, l.filter((_, j) => j % n === i)]); }
    jobs.sort((a, b) => b[1].length - a[1].length);
    await Promise.all(Array.from({ length: Math.max(2, Math.floor(os.cpus().length / 2)) }, async () => { while (jobs.length) await lane(...jobs.shift()); }));
  }
  console.log(`katas=${chosen.length} ` + TRACKS.map(t => t + ":" + chosen.filter(k => k.track === t).length).join(" "));
  if (notes.length) console.log("NOTES:\n" + notes.join("\n"));
  if (errors.length) { console.log(`ERRORS (${errors.length}):\n` + errors.join("\n")); process.exit(1); }
  console.log("OK"); process.exit(0);
})();
