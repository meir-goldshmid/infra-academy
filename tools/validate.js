// Validates content files against CONTENT_SCHEMA.md
// Usage: node tools/validate.js            (all files in content/)
//        node tools/validate.js content/x.js  (specific files)
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.join(__dirname, "..");
const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : fs.readdirSync(path.join(root, "content")).filter(f => f.endsWith(".js")).map(f => path.join("content", f));

const TRACKS = ["foundations","linux","containers","kubernetes","networking","architecture","data","observability","reliability","cloud","git","staff","flows","principal","ai","python","languages","codedesign","web","media","mastery","agents","security","math","azure","aws","gcp","gps"];
const SIMS = ["lb","resources","queue","slo","cidr","firewall","scheduler","dr","cache","scaling","terminal","eviction","tcp","hashring","lsm","partition","livesync","sampler","iac","hostcfg","codes","mathcalc","netpol","hidden","trilat","route","fusion"];
const errors = [];
const sandbox = {}; sandbox.window = sandbox; // like a browser: window.INFRA and bare INFRA are the same
vm.createContext(sandbox);
for (const f of files) {
  const text = fs.readFileSync(path.resolve(root, f), "utf8");
  // a line ending with one backslash in a template literal is joined to the next one: commands lose their line breaks
  if (f.startsWith("content/") && !text.includes("String.raw")) text.split(/\r?\n/).forEach((line, i) => {
    if (/(^|[^\\])\\$/.test(line)) errors.push(`${f}:${i + 1}: line ends with a single "\\", write "\\\\" or the line break disappears`);
  });
  try { vm.runInContext(text, sandbox, { filename: f }); }
  catch (e) { errors.push(`${f}: PARSE/RUN ERROR ${e.message}`); }
}
const I = sandbox.window.INFRA || { lessons: [], glossary: [], scenarios: [] };
I.lessons = I.lessons || []; I.glossary = I.glossary || []; I.scenarios = I.scenarios || []; I.designs = I.designs || []; I.problems = I.problems || []; I.topQuestions = I.topQuestions || [];
const bi = (o, where) => {
  if (!o || typeof o !== "object" || typeof o.en !== "string" || typeof o.he !== "string" || !o.en.trim() || !o.he.trim())
    errors.push(`${where}: missing bilingual {en,he}`);
};
const ids = new Set();
for (const l of I.lessons) {
  const w = `lesson ${l.id}`;
  if (!l.id) errors.push("lesson without id");
  if (ids.has(l.id)) errors.push(`${w}: duplicate id`); ids.add(l.id);
  if (!TRACKS.includes(l.track)) errors.push(`${w}: bad track ${l.track}`);
  ["title","tldr","analogy","mnemonic"].forEach(k => bi(l[k], `${w}.${k}`));
  if (l.intro) bi(l.intro, `${w}.intro`);
  if (!Array.isArray(l.sections) || l.sections.length < 2) errors.push(`${w}: needs sections`);
  (l.sections||[]).forEach((s,i) => { bi(s.h, `${w}.sections[${i}].h`); bi(s.body, `${w}.sections[${i}].body`); });
  (l.handsOn||[]).forEach((h,i) => { if (!h.cmd) errors.push(`${w}.handsOn[${i}] no cmd`); bi(h.what, `${w}.handsOn[${i}].what`); });
  (l.pitfalls||[]).forEach((p,i) => bi(p, `${w}.pitfalls[${i}]`));
  (l.interview||[]).forEach((q,i) => { bi(q.q, `${w}.interview[${i}].q`); bi(q.a, `${w}.interview[${i}].a`); });
  if (!Array.isArray(l.quiz) || l.quiz.length < 3) errors.push(`${w}: needs >=3 quiz questions`);
  (l.quiz||[]).forEach((q,i) => {
    bi(q.q, `${w}.quiz[${i}].q`); bi(q.explain, `${w}.quiz[${i}].explain`);
    (q.options||[]).forEach((o,j) => bi(o, `${w}.quiz[${i}].options[${j}]`));
    if (!(q.answer >= 0 && q.answer < (q.options||[]).length)) errors.push(`${w}.quiz[${i}]: answer out of range`);
  });
  if (l.flow) {
    const f = l.flow, n = (f.actors || []).length;
    if (!Array.isArray(f.actors) || n < 2 || f.actors.some(a => typeof a !== "string" || !a.trim())) errors.push(`${w}.flow: needs >=2 actor names`);
    if (!Array.isArray(f.steps) || f.steps.length < 4) errors.push(`${w}.flow: needs >=4 steps`);
    (f.steps || []).forEach((x, i) => {
      const k = `${w}.flow.steps[${i}]`;
      if (!(Number.isInteger(x.from) && x.from >= 0 && x.from < n && Number.isInteger(x.to) && x.to >= 0 && x.to < n)) errors.push(`${k}: from/to must be actor indexes`);
      bi(x.label, `${k}.label`); bi(x.detail, `${k}.detail`); if (x.fail) bi(x.fail, `${k}.fail`);
      if (x.ms != null && !(typeof x.ms === "number" && x.ms >= 0)) errors.push(`${k}: ms must be a number`);
    });
  }
  if (l.track === "flows" && !l.flow) errors.push(`${w}: flows-track lessons need a flow`);
  if (l.playground && !SIMS.includes(l.playground)) errors.push(`${w}: unknown playground ${l.playground}`);
}
for (const g of I.glossary) { if (!g.term) errors.push("glossary term missing"); bi(g.def, `glossary ${g.term}`); }
for (const s of I.scenarios) {
  const w = `scenario ${s.id}`; bi(s.title, `${w}.title`);
  if (!s.steps || !s.steps[s.start]) errors.push(`${w}: start step missing`);
  for (const [k, st] of Object.entries(s.steps || {})) {
    bi(st.text, `${w}.${k}.text`);
    (st.choices||[]).forEach((c,i) => { bi(c.label, `${w}.${k}.choices[${i}].label`); if (!s.steps[c.next]) errors.push(`${w}.${k}.choices[${i}]: next '${c.next}' missing`); });
    if (!st.end && !(st.choices||[]).length) errors.push(`${w}.${k}: dead end without end`);
  }
}
for (const d of I.designs) {
  const w = `design ${d.id}`;
  ["title","prompt","estimates"].forEach(k => bi(d[k], `${w}.${k}`));
  ["clarify","functional","nonFunctional","tradeoffs"].forEach(k => { if (!Array.isArray(d[k]) || !d[k].length) errors.push(`${w}: needs ${k}`); (d[k]||[]).forEach((x,i) => bi(x, `${w}.${k}[${i}]`)); });
  ["api","dataModel","diagram"].forEach(k => { if (typeof d[k] !== "string" || !d[k].trim()) errors.push(`${w}: needs ${k} string`); });
  (d.deepDives||[]).forEach((x,i) => { bi(x.h, `${w}.deepDives[${i}].h`); bi(x.body, `${w}.deepDives[${i}].body`); });
  (d.followUps||[]).forEach((x,i) => { bi(x.q, `${w}.followUps[${i}].q`); bi(x.a, `${w}.followUps[${i}].a`); });
}
for (const p of I.problems) {
  const w = `problem ${p.id}`;
  ["title","statement","explain","whyInfra"].forEach(k => bi(p[k], `${w}.${k}`));
  if (!["easy","medium","hard"].includes(p.difficulty)) errors.push(`${w}: bad difficulty`);
  if (typeof p.solution !== "string" || p.solution.length < 40) errors.push(`${w}: needs solution code`);
  (p.hints||[]).forEach((x,i) => bi(x, `${w}.hints[${i}]`));
  (p.followUps||[]).forEach((x,i) => { bi(x.q, `${w}.followUps[${i}].q`); bi(x.a, `${w}.followUps[${i}].a`); });
}
const seen = new Set();
for (const x of [...I.designs, ...I.problems, ...I.topQuestions]) { if (seen.has(x.id)) errors.push(`duplicate id ${x.id}`); seen.add(x.id); }
const TOP_CATS = ["design","coding","infra","behavioral","leadership"], TOP_LVLS = ["senior","staff","principal"];
const linkOk = (h) => { const [, kind, a, b] = String(h).split("/");
  if (kind === "lesson") return I.lessons.some(l => l.id === a);
  if (kind === "oncall") return I.scenarios.some(s => s.id === a);
  if (kind === "interview" && a === "design") return I.designs.some(d => d.id === b);
  if (kind === "interview" && a === "code") return I.problems.some(p => p.id === b);
  return kind === "interview" && a === "behavioral"; };
for (const q of I.topQuestions) {
  const w = `top ${q.id}`;
  ["q","signal","outline"].forEach(k => bi(q[k], `${w}.${k}`));
  if (q.levelUp) bi(q.levelUp, `${w}.levelUp`);
  if (!TOP_CATS.includes(q.cat)) errors.push(`${w}: bad cat ${q.cat}`);
  if (!TOP_LVLS.includes(q.level)) errors.push(`${w}: bad level ${q.level}`);
  if (files.length >= 5) (q.links||[]).forEach(h => { if (!linkOk(h)) errors.push(`${w}: broken link ${h}`); });
}
const allIds = new Set(I.lessons.map(l => l.id));
// Visual explainers (content/visuals*.js, drawn by js/visuals.js)
const opt = (o, w) => { if (o != null && typeof o !== "string") bi(o, w); };
// Architecture maps (content/arch*.js, drawn by js/arch.js)
const archMap = (v, w) => {
  const N = v.nodes || {}, rows = v.rows || [], keys = rows.flat(), at = {};
  bi(v.t, `${w}.t`);
  rows.forEach((r, i) => { if (!r.length || r.length > 3) errors.push(`${w}: row ${i + 1} must have 1-3 parts`); r.forEach((k, j) => { if (at[k]) errors.push(`${w}: "${k}" is in two rows`); at[k] = { i, first: j === 0, last: j === r.length - 1, j }; if (!N[k]) errors.push(`${w}: unknown part "${k}" in rows`); }); });
  if (keys.length < 4 || keys.length > 13) errors.push(`${w}: ${keys.length} parts, needs 4-13`);
  const seen = new Set();
  for (const [k, n] of Object.entries(N)) {
    if (!at[k]) errors.push(`${w}: part "${k}" is in no row`);
    if (!["ext", "svc", "queue", "data"].includes(n.k)) errors.push(`${w}.${k}: bad kind ${n.k}`);
    opt(n.n, `${w}.${k}.n`); if (n.s) opt(n.s, `${w}.${k}.s`); bi(n.why, `${w}.${k}.why`); bi(n.fail, `${w}.${k}.fail`);
    for (const x of typeof n.n === "string" ? [n.n] : [n.n.en, n.n.he]) { if (x.length > 26) errors.push(`${w}.${k}: name longer than 26 characters: ${x}`); }
    const nm = typeof n.n === "string" ? n.n : n.n.en; if (seen.has(nm)) errors.push(`${w}: two parts are called ${nm}, so "Rebuild from memory" has two right answers`); seen.add(nm);
  }
  const linked = new Set();
  (v.links || []).forEach(([a, b, how]) => {
    if (!at[a] || !at[b]) return errors.push(`${w}: link ${a}>${b} uses an unknown part`);
    linked.add(a); linked.add(b);
    if (how && how !== "async" && how !== "both") errors.push(`${w}: link ${a}>${b}: "${how}" must be async or both`);
    const A = at[a], B = at[b], d = Math.abs(A.i - B.i);
    if (d === 0 && Math.abs(A.j - B.j) !== 1) errors.push(`${w}: link ${a}>${b} crosses a part in the same row`);
    if (d > 1 && !(A.first && B.first) && !(A.last && B.last)) errors.push(`${w}: link ${a}>${b} skips a row, so both must be first or both last in their rows`);
  });
  keys.forEach(k => { if (!linked.has(k)) errors.push(`${w}: "${k}" has no link`); });
  if (!Array.isArray(v.steps) || v.steps.length < 3) errors.push(`${w}: needs >=3 steps`);
  (v.steps || []).forEach((s, i) => { bi(s.say, `${w}.steps[${i}].say`); s.at.forEach(k => { if (!at[k]) errors.push(`${w}.steps[${i}]: unknown part "${k}"`); });
    if (!(v.links || []).some(([a, b]) => s.at.includes(a) && s.at.includes(b))) errors.push(`${w}.steps[${i}]: no link between its parts`); });
};
for (const [id, list] of Object.entries(I.visuals || {})) {
  const les = I.lessons.find(l => l.id === id);
  if (files.length >= 5 && !les) errors.push(`visuals: unknown lesson id ${id}`);
  list.forEach((v, vi) => {
    const w = `visual ${id}[${vi}]`; bi(v.t, `${w}.t`); opt(v.intro, `${w}.intro`); opt(v.note, `${w}.note`);
    if (v.after && les && v.after > les.sections.length) errors.push(`${w}: after ${v.after}, but the lesson has ${les.sections.length} sections`);
    if (v.kind === "scene") {
      const N = v.nodes || {}, W = v.w || 720, H = v.h || 340, known = (x, k) => { if (!N[x]) errors.push(`${k}: unknown node "${x}"`); };
      const size = (n) => [(n[4] && n[4].w) || 124, (n[4] && n[4].h) || 50];
      const len = (o) => o == null ? 0 : typeof o === "string" ? o.length : Math.max(o.en.length, o.he.length);
      for (const [k, n] of Object.entries(N)) {
        const [nw, nh] = size(n);
        if (n[0] - nw / 2 < 0 || n[0] + nw / 2 > W || n[1] - nh / 2 < 0 || n[1] + nh / 2 > H) errors.push(`${w}: node ${k} is outside the ${W}x${H} canvas`);
        for (const [k2, m] of Object.entries(N)) if (k2 > k && Math.abs(n[0] - m[0]) < (nw + size(m)[0]) / 2 && Math.abs(n[1] - m[1]) < (nh + size(m)[1]) / 2) errors.push(`${w}: nodes ${k} and ${k2} overlap`);
        opt(n[2], `${w}.nodes.${k}`); opt(n[3], `${w}.nodes.${k}.sub`);
        // rough text width: 14px bold label about 8px a character, 12px sub about 6.6px
        if (len(n[2]) * 8 > nw || [n[3], ...(v.steps || []).map(s => (s.set || {})[k])].some(s => len(s) * 6.6 > nw)) errors.push(`${w}: text of node ${k} is too long for its width (${nw})`);
      }
      (v.links || []).forEach(l => l.forEach(x => known(x, `${w}.links`)));
      if (!Array.isArray(v.steps) || v.steps.length < 3) errors.push(`${w}: needs >=3 steps`);
      (v.steps || []).forEach((s, i) => {
        const k = `${w}.steps[${i}]`; bi(s.say, `${k}.say`);
        if (s.pkt != null && typeof s.pkt !== "string") errors.push(`${k}.pkt must be a plain string`);
        [].concat(s.go || []).forEach(p => p.split(">").forEach(x => known(x, k)));
        [...(s.hot || []), ...(s.dead || []), ...Object.keys(s.set || {})].forEach(x => known(x, k));
      });
    } else if (v.kind === "line") {
      if (!v.x || !v.y || !(v.series || []).length || v.series.some(s => typeof s.f !== "function")) errors.push(`${w}: line needs x, y and series with f()`);
      else { opt(v.x.label, `${w}.x`); opt(v.y.label, `${w}.y`); v.series.forEach(s => opt(s.n, `${w}.series`)); }
    } else if (v.kind === "lanes") { if (typeof v.data !== "function" || !v.legend) errors.push(`${w}: lanes needs data() and legend`); }
    else if (v.kind === "bars") { if (!(v.rows || []).length) errors.push(`${w}: bars needs rows`); }
    else if (v.kind === "arch") archMap(v, w);
    else errors.push(`${w}: unknown kind ${v.kind}`);
  });
}
for (const [id, v] of Object.entries(I.archs || {})) { if (files.length >= 5 && !I.designs.some(d => d.id === id)) errors.push(`arch: unknown design id ${id}`); archMap(v, `arch ${id}`); }
const dangling = [];
// learning paths (content/paths.js): every step must point at a real lesson
I.paths = I.paths || [];
const pathIds = new Set();
const practiceOk = (h) => { const [, kind, id] = String(h).split("/"); // what a stage can send the reader to do
  return kind === "labs" ? (I.labs || []).some(x => x.id === id) : kind === "play" ? SIMS.includes(id) : kind === "oncall" ? I.scenarios.some(x => x.id === id) : h === "#/dojo"; };
for (const pth of I.paths) {
  const w = `path ${pth.id}`;
  if (!pth.id || pathIds.has(pth.id)) errors.push(`${w}: missing or duplicate id`); pathIds.add(pth.id);
  ["title","blurb","audience"].forEach(k => bi(pth[k], `${w}.${k}`));
  if (!Array.isArray(pth.stages) || !pth.stages.length) errors.push(`${w}: needs stages`);
  (pth.stages||[]).forEach((st,i) => {
    bi(st.title, `${w}.stages[${i}].title`); bi(st.intro, `${w}.stages[${i}].intro`);
    if (!Array.isArray(st.steps) || !st.steps.length) errors.push(`${w}.stages[${i}]: needs steps`);
    if (st.practice) { bi(st.practice.label, `${w}.stages[${i}].practice.label`); if (files.length >= 5 && !practiceOk(st.practice.href)) errors.push(`${w}.stages[${i}].practice: broken link ${st.practice.href}`); }
    (st.steps||[]).forEach((x,j) => {
      bi(x.why, `${w}.stages[${i}].steps[${j}].why`);
      if (files.length >= 5 && !allIds.has(x.lesson)) errors.push(`${w}.stages[${i}].steps[${j}]: unknown lesson ${x.lesson}`);
    });
  });
}
// my plan (content/roles.js): topics point at real lessons, roles at real topics and paths
if (I.planTopics) {
  const tp = new Set(), rl = new Set();
  for (const x of I.planTopics) {
    const w = `plan topic ${x.id}`; bi(x.title, `${w}.title`); bi(x.why, `${w}.why`);
    if (tp.has(x.id)) errors.push(`${w}: duplicate id`); tp.add(x.id);
    if (!(I.trackGroups || []).some(g => g.id === x.group || (g.id === "aiarea" && x.group === "ai")) && I.trackGroups) errors.push(`${w}: unknown group ${x.group}`);
    const ls = [...x.core, ...x.deep]; if (new Set(ls).size !== ls.length) errors.push(`${w}: a lesson appears twice`);
    if (files.length >= 5) ls.forEach(l => { if (!allIds.has(l)) errors.push(`${w}: unknown lesson ${l}`); });
  }
  for (const x of I.planRoles || []) {
    const w = `plan role ${x.id}`; bi(x.title, `${w}.title`); bi(x.blurb, `${w}.blurb`);
    if (rl.has(x.id)) errors.push(`${w}: duplicate id`); rl.add(x.id);
    x.topics.forEach(y => { if (!tp.has(y)) errors.push(`${w}: unknown topic ${y}`); });
    if (files.length >= 5) x.paths.forEach(y => { if (!pathIds.has(y)) errors.push(`${w}: unknown path ${y}`); });
  }
}
for (const l of I.lessons) (l.related||[]).forEach(r => { if (!allIds.has(r)) dangling.push(`${l.id} -> ${r}`); });
// Invisible bidi control characters (LRM/RLM, embeddings, isolates) are banned in every content file: js/bidi.js handles direction.
// A lesson dense with RLM marks inside bidi.js's <bdi> wrappers made Chrome hang during layout. (All older files were cleaned in Dec 2026.)
for (const f of files) {
  const n = (fs.readFileSync(path.resolve(root, f), "utf8").match(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g) || []).length;
  if (n) errors.push(`${f}: ${n} invisible bidi control marks (LRM/RLM/isolates): remove them, js/bidi.js handles direction; rephrase if the order looks wrong`);
}
// Official sources (content/refs.js) and last-updated dates (content/lesson-dates.js), checked on full runs.
if (files.length >= 5) {
  const refs = I.refs || {}, dates = I.lessonDates || {};
  const BAD_HOST = /^https:\/\/([^/]*\.)?(example\.(com|org|net)|localhost|127\.0\.0\.1|medium\.com|stackoverflow\.com|youtube\.com)(\/|$)/i;
  for (const l of I.lessons) {
    const rs = refs[l.id];
    if (!Array.isArray(rs) || rs.length < 2) errors.push(`lesson ${l.id}: needs >=2 official sources in content/refs.js`);
    (rs || []).forEach((r, i) => {
      if (!r || typeof r.t !== "string" || !r.t.trim()) errors.push(`refs ${l.id}[${i}]: missing title t`);
      if (!r || typeof r.u !== "string" || !/^https:\/\/[^\s"'<>]+$/.test(r.u)) errors.push(`refs ${l.id}[${i}]: url must be https`);
      else if (BAD_HOST.test(r.u)) errors.push(`refs ${l.id}[${i}]: not an official source: ${r.u}`);
    });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dates[l.id] || "")) errors.push(`lesson ${l.id}: no date in content/lesson-dates.js (run node tools/lesson-dates.js)`);
  }
  for (const id of Object.keys(refs)) if (!allIds.has(id)) errors.push(`refs: unknown lesson id ${id}`);
  // Tags (content/tags.js, generated by node tools/tags.js): every lesson tagged, only known tag ids.
  const tagIds = new Set((I.tagDefs || []).map(d => d.id)), lt = I.lessonTags || {};
  (I.tagDefs || []).forEach(d => { if (!/^[a-z0-9-]+$/.test(d.id) || !d.label || !d.label.en || !d.label.he) errors.push(`tagDefs ${d.id}: needs a kebab id and label {en, he}`); });
  for (const l of I.lessons) {
    const tg = [...(lt[l.id] || []), ...(l.tags || [])];
    if (!tg.length) errors.push(`lesson ${l.id}: no tags (run node tools/tags.js)`);
    tg.forEach(x => { if (!tagIds.has(x)) errors.push(`lesson ${l.id}: unknown tag ${x} (add it to tools/tags.js)`); });
  }
  for (const id of Object.keys(lt)) if (!allIds.has(id)) errors.push(`tags: unknown lesson id ${id} (run node tools/tags.js --all)`);
}
// Hebrew/English (RTL/LTR) rule: a Hebrew letter must never touch a Latin letter directly ("בkubectl", "Podים").
// Use a maqaf-style hyphen: "ב-kubectl", "Pod-ים". js/bidi.js isolates the English run; the hyphen keeps the Hebrew prefix/suffix outside it.
{ const bidiFiles = files.concat(process.argv.slice(2).length ? [] :
    (fs.existsSync(path.join(root, "content/cs-he")) ? fs.readdirSync(path.join(root, "content/cs-he")).filter(f => f.endsWith(".js")).map(f => path.join("content/cs-he", f)) : [])
      .concat(fs.readdirSync(path.join(root, "js")).filter(f => /^(labs|dojo|editor).*\.js$/.test(f)).map(f => path.join("js", f))));
  for (const f of bidiFiles) {
    const src = fs.readFileSync(path.resolve(root, f), "utf8");
    const re = /(.{0,15})([א-ת][A-Za-z]|[A-Za-z][א-ת])(.{0,15})/g; let m;
    while ((m = re.exec(src))) errors.push(`${f}: Hebrew glued to English (add a hyphen, e.g. "ב-kubectl", "Pod-ים"): …${m[0]}…`);
  }
  // RTL arrows: next to Hebrew a sequence arrow must point left ("דרישות ← ענן"). Auto-fix: node tools/bidi-arrows.js --fix
  const arrows = require("./bidi-arrows");
  const arrowFiles = process.argv.slice(2).length ? files : arrows.defaultFiles(root);
  for (const f of arrowFiles) {
    if (!/\.js$/.test(f)) continue;
    for (const b of arrows.check(f).found)
      errors.push(`${f}:${b.line}: arrow in Hebrew text must point left (← not →; run node tools/bidi-arrows.js --fix): …${b.context}…`);
  } }
console.log(`lessons=${I.lessons.length} glossary=${I.glossary.length} scenarios=${I.scenarios.length} designs=${I.designs.length} problems=${I.problems.length} top=${I.topQuestions.length} paths=${I.paths.length}`);
{ const seenT = {}, dups = [];
  for (const g of I.glossary) { const k = String(g.term || "").toLowerCase().replace(/[^a-z0-9֐-׿]/g, ""); if (seenT[k]) dups.push(`${g.term} (${seenT[k]} / ${g.lesson})`); else seenT[k] = g.lesson; }
  if (dups.length) console.log(`(info) ${dups.length} duplicate glossary terms (the app keeps the first; prefer not adding new ones): ${files.length < 5 ? "" : dups.slice(0, 50).join(", ")}`); }
if (!process.argv.slice(2).length && !require("./pwa").isFresh()) errors.push("sw.js is stale, installed apps would not get this change: run node tools/pwa.js");
if (dangling.length) console.log(`(info) related ids not found in loaded files: ${dangling.length}${files.length < 5 ? " (fine when validating a single file)" : ": " + dangling.join(", ")}`);
if (errors.length) { console.log(`ERRORS (${errors.length}):\n` + errors.slice(0, 60).join("\n")); process.exit(1); }
console.log("OK");
