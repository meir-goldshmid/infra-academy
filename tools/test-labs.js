// Plays every lab's reference solution through the real lab engine and checks that every task passes.
// Also checks the lab data: ids, levels, bilingual text, interview follow-ups, related lessons.
// Usage: node tools/test-labs.js            (all labs)
//        node tools/test-labs.js k8s-first-pod   (one lab, prints the transcript)
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const sandbox = { console }; sandbox.window = sandbox; sandbox.globalThis = sandbox;
sandbox.INFRA = { lessons: [], glossary: [], scenarios: [] }; sandbox.btoa = btoa; sandbox.atob = atob;
vm.createContext(sandbox);
const load = (f) => vm.runInContext(fs.readFileSync(path.join(root, f), "utf8"), sandbox, { filename: f });
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
// load in index.html order: the engine files, then lab content (and lesson files, to check related ids)
const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m => m[1]);
scripts.filter(s => /^js\/labs-[a-z0-9-]+\.js$/.test(s)).forEach(load);
scripts.filter(s => /^content\/[^/]+\.js$/.test(s)).forEach(load);
const I = sandbox.INFRA, E = I.labEngine;
const labs = I.labs || [];
const only = process.argv[2];
const errors = [];
const LEVELS = [1, 2, 3, 4];
const TOPICS = ["docker", "k8s", "config", "net", "helm", "gitops", "karpenter", "setup", "cluster", "terraform", "bicep", "python", "go", "sre", "cilium"];
const bi = (o, w) => { if (!o || typeof o.en !== "string" || typeof o.he !== "string" || !o.en.trim() || !o.he.trim()) errors.push(`${w}: missing bilingual {en,he}`); };
const lessonIds = new Set((I.lessons || []).map(l => l.id));
const ids = new Set();
for (const lab of labs) {
  const w = `lab ${lab.id}`;
  if (!/^[a-z0-9-]+$/.test(lab.id || "")) errors.push(`${w}: bad id`);
  if (ids.has(lab.id)) errors.push(`${w}: duplicate id`); ids.add(lab.id);
  if (!LEVELS.includes(lab.level)) errors.push(`${w}: level must be 1-4`);
  if (!TOPICS.includes(lab.topic)) errors.push(`${w}: topic must be one of ${TOPICS.join(", ")}`);
  ["title", "brief", "debrief"].forEach(k => bi(lab[k], `${w}.${k}`));
  if (lab.tips != null) { if (!Array.isArray(lab.tips)) errors.push(`${w}.tips: must be an array`); else lab.tips.forEach((x, i) => bi(x, `${w}.tips[${i}]`)); }
  if (!Array.isArray(lab.tasks) || lab.tasks.length < 2) errors.push(`${w}: needs >= 2 tasks`);
  (lab.tasks || []).forEach((t, i) => {
    bi(t.t, `${w}.tasks[${i}].t`); if (t.why) bi(t.why, `${w}.tasks[${i}].why`);
    (t.hints || []).forEach((h, j) => bi(h, `${w}.tasks[${i}].hints[${j}]`));
    if (!t.ask && typeof t.check !== "function") errors.push(`${w}.tasks[${i}]: needs check() or ask`);
    if (t.ask) { bi(t.ask.q, `${w}.tasks[${i}].ask.q`); (t.ask.options || []).forEach((o, j) => bi(o, `${w}.tasks[${i}].ask.options[${j}]`)); bi(t.ask.explain, `${w}.tasks[${i}].ask.explain`); if (!(t.ask.answer >= 0 && t.ask.answer < (t.ask.options || []).length)) errors.push(`${w}.tasks[${i}].ask: answer out of range`); }
    if (!t.hints || !t.hints.length) errors.push(`${w}.tasks[${i}]: needs hints`);
  });
  if (!Array.isArray(lab.followups) || lab.followups.length < 3) errors.push(`${w}: needs >= 3 interview follow-ups`);
  (lab.followups || []).forEach((q, i) => { bi(q.q, `${w}.followups[${i}].q`); bi(q.a, `${w}.followups[${i}].a`); if (q.level && !LEVELS.includes(q.level)) errors.push(`${w}.followups[${i}]: bad level`); });
  (lab.lessons || []).forEach(id => { if (!lessonIds.has(id)) errors.push(`${w}: unknown lesson ${id}`); });
  (lab.oncall || []).forEach(id => { if (!(I.scenarios || []).some(s => s.id === id)) errors.push(`${w}: unknown on-call scenario ${id}`); });
  if (!Array.isArray(lab.solution) || !lab.solution.length) errors.push(`${w}: needs a solution`);
}
// play the solutions
for (const lab of labs) {
  if (only && lab.id !== only) continue;
  for (const lang of ["en", "he"]) {
    let S;
    try { S = E.session(lab, lang); } catch (e) { errors.push(`lab ${lab.id}: setup failed: ${e.stack}`); break; }
    const pre = (lab.tasks || []).filter(t => S.done[t.id]).map(t => t.id);
    if (pre.length) errors.push(`lab ${lab.id}: tasks already done before the student did anything: ${pre.join(", ")}`);
    const log = [];
    const Q = E.query(S.W);
    for (let step of lab.solution || []) {
      if (typeof step === "function") step = step(Q, S.W);
      if (typeof step === "string") { const r = S.run(step); log.push("$ " + step, ...r.lines.map(l => (l.c === "err" ? "! " : "") + l.t)); if (r.note) log.push("  [note] " + r.note.replace(/<[^>]+>/g, "")); }
      else if (step.write) { const m = S.write(step.write, step.content); log.push(`# wrote ${step.write}` + (m ? " -> " + m.out : "")); }
      else if (step.edit) { const cur = S.read(step.edit); if (cur == null) { errors.push(`lab ${lab.id}: solution edits missing file ${step.edit}`); continue; } let n = cur; step.replace.forEach(([a, b]) => { if (!n.includes(a)) errors.push(`lab ${lab.id}: solution edit of ${step.edit}: text not found: ${a}`); n = n.replace(a, b); }); const m = S.write(step.edit, n); log.push(`# edited ${step.edit}` + (m ? " -> " + m.out : "")); }
      else if (step.answer) { const t = lab.tasks.find(x => x.id === step.answer); S.answer(t.id, t.ask.answer); log.push(`# answered ${step.answer}`); }
    }
    const left = (lab.tasks || []).filter(t => !S.done[t.id]).map(t => t.id);
    if (left.length) errors.push(`lab ${lab.id} [${lang}]: solution leaves tasks undone: ${left.join(", ")}`);
    if (only && lang === "en") console.log(log.join("\n"));
  }
}
console.log(`labs=${labs.length}`);
if (errors.length) { console.log(`ERRORS (${errors.length}):\n` + errors.join("\n")); process.exit(1); }
console.log("OK");
