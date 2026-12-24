/* A mongosh look-alike. The query language, aggregation and update operators are mingo (an open-source implementation of
   MongoDB's language). Collections, indexes, unique checks, validators and explain() are our own code: no server, no storage engine.
   run({files, setup, seed, tests}) -> {ok, out, results: [...], error} */
import { Query, Aggregator, update as mutate } from "mingo";
import * as acorn from "acorn";

const now0 = Date.UTC(2026, 0, 1); let oidN = 0;
class ObjectId {
  constructor(h) { if (h != null && !/^[0-9a-f]{24}$/i.test(String(h))) throw new Err("BSONError", "input must be a 24 character hex string, 12 byte Uint8Array, or an integer"); this.h = h ? String(h).toLowerCase() : (now0 / 1000 + oidN).toString(16).padStart(8, "0") + "5f1e2d3c4b" + (++oidN).toString(16).padStart(6, "0"); }
  toString() { return this.h; } toHexString() { return this.h; } toJSON() { return this.h; } valueOf() { return this.h; } equals(o) { return String(o) === this.h; } getTimestamp() { return new Date(parseInt(this.h.slice(0, 8), 16) * 1000); }
}
const callable = (C) => new Proxy(C, { apply: (T, _, a) => new T(...a) });
class Err extends Error { constructor(name, msg, code, extra) { super(msg); this.name = name; if (code) this.code = code; Object.assign(this, extra); } }
const fail = (code, msg, extra) => { throw new Err("MongoServerError", msg, code, extra); };
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof ObjectId) && !(v instanceof RegExp);
const clone = (v) => Array.isArray(v) ? v.map(clone) : isObj(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v instanceof Date ? new Date(v) : v;

// ---------- output, in mongosh style ----------
const key = (k) => /^[A-Za-z_$][\w$]*$/.test(k) ? k : `'${k}'`;
export function fmt(v, d = 0) {
  if (v === undefined) return "undefined"; if (v === null || typeof v === "number" || typeof v === "boolean") return String(v); if (typeof v === "bigint") return `Long('${v}')`;
  if (typeof v === "string") return v.includes("'") ? JSON.stringify(v) : `'${JSON.stringify(v).slice(1, -1).replace(/\\"/g, '"')}'`;
  if (v instanceof ObjectId) return `ObjectId('${v.h}')`; if (v instanceof Date) return isNaN(v) ? "Invalid Date" : `ISODate('${v.toISOString()}')`; if (v instanceof RegExp) return String(v); if (typeof v === "function") return `[Function: ${v.name || "(anonymous)"}]`;
  if (v instanceof Cursor) return v.show(); if (v instanceof Error) return `${v.name}: ${v.message}`;
  if (d > 6) return "[Object]"; const arr = Array.isArray(v), it = arr ? v.map(x => fmt(x, d + 1)) : Object.keys(v).map(k => `${key(k)}: ${fmt(v[k], d + 1)}`), [o, c] = arr ? "[]" : "{}";
  if (!it.length) return o + c; const one = `${o} ${it.join(", ")} ${c}`; return one.length <= 76 - d * 2 && !one.includes("\n") && (d || !arr || !v.some(isObj)) ? one : `${o}\n${it.map(x => "  " + x.replace(/\n/g, "\n  ")).join(",\n")}\n${c}`;
}

// ---------- comparing values the way BSON sorts them ----------
const rank = (v) => v === undefined || v === null ? 1 : typeof v === "number" || typeof v === "bigint" ? 2 : typeof v === "string" ? 3 : isObj(v) ? 4 : Array.isArray(v) ? 5 : v instanceof ObjectId ? 7 : typeof v === "boolean" ? 8 : v instanceof Date ? 9 : 11;
const compare = (a, b) => { const x = rank(a), y = rank(b); if (x !== y) return x - y; if (x === 1) return 0; if (x === 7) { a = a.h; b = b.h; } if (x === 9) { a = +a; b = +b; } if (x === 4 || x === 5) { a = JSON.stringify(a); b = JSON.stringify(b); } return a < b ? -1 : a > b ? 1 : 0; };
const vals = (doc, path) => { // every value an index would hold for this path (arrays give one entry per element)
  const go = (v, p) => { if (Array.isArray(v)) return p.length || v.length ? v.flatMap(x => p.length ? go(x, p) : [x]) : [undefined]; if (!p.length) return [v === undefined ? null : v]; return isObj(v) ? go(v[p[0]], p.slice(1)) : [null]; }; const r = go(doc, path.split(".")); return r.length ? r : [null];
};
const has = (doc, path) => { const go = (v, p) => !p.length ? v !== undefined : Array.isArray(v) ? v.some(x => go(x, p)) : isObj(v) && go(v[p[0]], p.slice(1)); return go(doc, path.split(".")); };

// ---------- $jsonSchema (the part that validators use) ----------
const BT = { double: (v) => typeof v === "number", int: (v) => Number.isInteger(v), long: (v) => Number.isInteger(v) || typeof v === "bigint", decimal: (v) => typeof v === "number", number: (v) => typeof v === "number", string: (v) => typeof v === "string", object: isObj, array: Array.isArray, bool: (v) => typeof v === "boolean", date: (v) => v instanceof Date, objectId: (v) => v instanceof ObjectId, null: (v) => v === null };
function schemaErrs(s, v, at = "") {
  const e = [], bad = (m) => e.push((at || "document") + ": " + m), one = (t) => BT[t] ? BT[t](v) : true, ty = s.bsonType || s.type;
  if (ty && ![].concat(ty).some(one)) { bad(`expected ${[].concat(ty).join(" or ")}, got ${fmt(v)}`); return e; }
  if (s.enum && !s.enum.some(x => !compare(x, v))) bad(`${fmt(v)} is not in the enum ${fmt(s.enum)}`);
  if (typeof v === "number") { if (s.minimum != null && (s.exclusiveMinimum === true ? v <= s.minimum : v < s.minimum)) bad(`${v} is less than the minimum ${s.minimum}`); if (s.maximum != null && v > s.maximum) bad(`${v} is more than the maximum ${s.maximum}`); if (s.multipleOf && v % s.multipleOf) bad(`${v} is not a multiple of ${s.multipleOf}`); }
  if (typeof v === "string") { if (s.minLength != null && v.length < s.minLength) bad(`shorter than ${s.minLength}`); if (s.maxLength != null && v.length > s.maxLength) bad(`longer than ${s.maxLength}`); if (s.pattern && !new RegExp(s.pattern).test(v)) bad(`${fmt(v)} doesn't match ${s.pattern}`); }
  if (Array.isArray(v)) { if (s.minItems != null && v.length < s.minItems) bad(`fewer than ${s.minItems} items`); if (s.maxItems != null && v.length > s.maxItems) bad(`more than ${s.maxItems} items`); if (s.uniqueItems && new Set(v.map(x => JSON.stringify(x))).size !== v.length) bad("items are not unique"); if (isObj(s.items)) v.forEach((x, i) => e.push(...schemaErrs(s.items, x, `${at}[${i}]`))); }
  if (isObj(v)) { for (const r of s.required || []) if (!(r in v)) bad(`missing required field '${r}'`); const p = s.properties || {}; for (const k of Object.keys(v)) { if (p[k]) e.push(...schemaErrs(p[k], v[k], at ? at + "." + k : k)); else if (s.additionalProperties === false) bad(`field '${k}' is not allowed`); else if (isObj(s.additionalProperties)) e.push(...schemaErrs(s.additionalProperties, v[k], at ? at + "." + k : k)); } }
  for (const [k, ok] of [["allOf", (n, t) => n === t], ["anyOf", (n) => n > 0], ["oneOf", (n) => n === 1]]) if (s[k] && !ok(s[k].filter(x => !schemaErrs(x, v, at).length).length, s[k].length)) bad(`doesn't satisfy ${k}`);
  if (s.not && !schemaErrs(s.not, v, at).length) bad("matches a schema under not"); return e;
}

// ---------- queries ----------
const opt = (db) => ({ collectionResolver: (n) => db.coll(n, true).docs, jsonSchemaValidator: (s) => (d) => !schemaErrs(s, d).length, useStrictMode: true });
const guard = (f) => { try { return f(); } catch (e) { if (e instanceof Err) throw e; if (/^(TypeError|RangeError)$/.test(e.name) && /undefined|not a function/.test(e.message)) throw e; throw new Err("MongoServerError", e.message.replace(/^MingoError: /, "")); } };
const matcher = (db, f) => { const q = guard(() => new Query(f || {}, opt(db))); return (d) => guard(() => q.test(d)); };
const OPS = { $eq: 1, $in: 1, $gt: 2, $gte: 2, $lt: 2, $lte: 2 };
function preds(filter) { // field -> {eq, range, test} for what an index can use
  const p = {}; const add = (f, kind, test) => { const x = p[f] = p[f] || { eq: false, range: false, tests: [] }; x[kind] = true; x.tests.push(test); };
  const walk = (o) => { for (const [k, v] of Object.entries(o || {})) {
    if (k === "$and") { v.forEach(walk); continue; } if (k[0] === "$") continue;
    if (isObj(v) && Object.keys(v).some(x => x[0] === "$")) { for (const [op, w] of Object.entries(v)) { if (op === "$in" && w.some(x => x instanceof RegExp)) continue; if (op === "$eq") add(k, "eq", x => !compare(x, w)); else if (op === "$in") add(k, w.length === 1 ? "eq" : "in", x => w.some(y => !compare(x, y))); else if (OPS[op]) add(k, "range", x => rank(x) === rank(w) && (op === "$gt" ? compare(x, w) > 0 : op === "$gte" ? compare(x, w) >= 0 : op === "$lt" ? compare(x, w) < 0 : compare(x, w) <= 0)); else if (op === "$regex" && /^\^[\w -]+/.test(w.source || w) && !(v.$options || w.flags || "").includes("i")) { const h = String(w.source || w).match(/^\^([\w -]+)/)[1]; add(k, "range", x => typeof x === "string" && x.startsWith(h)); } else if (op === "$ne" || op === "$exists" || op === "$nin" || op === "$regex") add(k, "range", () => true); } }
    else if (v instanceof RegExp) { const h = /^\^([\w -]+)/.exec(v.source); add(k, "range", h && !v.flags.includes("i") ? x => typeof x === "string" && x.startsWith(h[1]) : () => true); }
    else add(k, "eq", x => !compare(x, v));
  } }; walk(filter); return p;
}
const shape = (spec) => Object.entries(spec);
function plan(c, filter, o = {}) { // tries every index that fits and keeps the cheapest, like the trial runs of the real planner
  const p = preds(filter), sort = shape(o.sort || {}), test = matcher(c.db, filter), all = c.docs, lim = (o.limit || 0) + (o.skip || 0), cands = [];
  const finish = (docs) => lim ? Math.min(lim, docs.length) : docs.length;
  { const hit = all.filter(test), sorted = !sort.length; let seen = all.length; if (sorted && lim && hit.length >= lim) seen = all.indexOf(hit[lim - 1]) + 1; cands.push({ ix: null, keys: 0, docs: seen, n: finish(hit), sorted, cost: 1e6 + seen + (sorted ? 0 : hit.length) }); }
  for (const ix of c.indexes) {
    const f = shape(ix.key); if (f.some(([, d]) => d !== 1 && d !== -1)) continue; if (o.hint && o.hint !== ix.name && JSON.stringify(o.hint) !== JSON.stringify(ix.key)) continue;
    if (ix.partialFilterExpression && !Object.entries(ix.partialFilterExpression).every(([k, v]) => isObj(v) ? JSON.stringify((filter || {})[k]) === JSON.stringify(v) || (p[k] && p[k].eq && matcher(c.db, { [k]: v })({ [k]: filter[k] })) : filter && !compare(filter[k], v))) continue; if (ix.sparse && !p[f[0][0]]) continue;
    let n = 0, open = false; for (const [k] of f) { const x = p[k]; if (!x) break; n++; if (!x.eq) { open = true; if (x.range) break; } } // the bounds stop at the first range
    // sort order from the index: equality fields can be skipped, then the same fields in the same or the reversed direction
    let sorted = !sort.length, back = false; if (!sorted) { let i = 0; while (i < f.length && p[f[i][0]] && p[f[i][0]].eq && f[i][0] !== sort[0][0]) i++; const rest = sort.filter(([k]) => !(p[k] && p[k].eq)), part = f.slice(i).filter(([k]) => !(p[k] && p[k].eq && !rest.some(r => r[0] === k))).slice(0, rest.length); sorted = part.length === rest.length && rest.every(([k], j) => part[j][0] === k) && (rest.every(([, d], j) => part[j][1] === d) || (back = rest.every(([, d], j) => part[j][1] === -d))); }
    if (!n && !(sorted && sort.length) && !o.hint) continue;
    const ent = []; for (const d of all) { if (!c.indexed(ix, d)) continue; let rows = [[]]; for (const [k] of f) rows = rows.flatMap(r => vals(d, k).map(v => r.concat([v]))); rows.forEach(r => ent.push({ d, r })); }
    ent.sort((a, b) => { for (let i = 0; i < f.length; i++) { const x = compare(a.r[i], b.r[i]) * f[i][1]; if (x) return back ? -x : x; } return 0; });
    const inB = ent.filter(e => f.slice(0, n).every(([k], i) => p[k].tests.every(t => t(e.r[i])))), okKey = (e) => f.every(([k], i) => !p[k] || p[k].tests.every(t => t(e.r[i])));
    const multi = all.some(d => f.some(([k]) => vals(d, k).length > 1)), proj = o.projection && shape(o.projection), names = f.map(x => x[0]);
    const covered = !multi && !!proj && proj.some(([, v]) => v) && proj.every(([k, v]) => v ? (v === 1 || v === true) && names.includes(k) : k === "_id") && (names.includes("_id") || !!proj.find(([k, v]) => k === "_id" && !v)) && Object.keys(p).every(k => names.includes(k)) && Object.keys(filter || {}).every(k => k[0] !== "$");
    let keys = 0, docs = 0, got = 0; const seen = new Set(); for (const e of inB) { keys++; if (!okKey(e) || seen.has(e.d)) continue; seen.add(e.d); docs++; if (test(e.d)) got++; if (sorted && lim && got >= lim) break; }
    const all1 = inB.filter((e, i) => okKey(e) && test(e.d) && inB.findIndex(y => y.d === e.d) === i).map(e => e.d);
    cands.push({ ix, keys, docs: covered ? 0 : docs, n: finish(all1), sorted, back, covered, multi, bounds: f.map(([k], i) => i < n ? k : null), order: sorted && sort.length ? all1 : null, cost: keys + docs + (sorted ? 0 : all1.length * 2 + 10) - (covered ? docs : 0) });
  }
  if (o.hint && cands.length < 2 && !o.hint.$natural) fail(2, "error processing query: planner returned error :: caused by :: hint provided does not correspond to an existing index");
  if (o.hint && !(o.hint.$natural)) cands.shift(); return cands.sort((a, b) => a.cost - b.cost)[0];
}
function explain(c, filter, o) {
  const w = plan(c, filter, o), st = (stage, x, input) => Object.assign({ stage }, x, input ? { inputStage: input } : {});
  let s = w.ix ? st("IXSCAN", { keyPattern: w.ix.key, indexName: w.ix.name, isMultiKey: w.multi, direction: w.back ? "backward" : "forward", keysExamined: w.keys }) : st("COLLSCAN", { direction: "forward", docsExamined: w.docs });
  if (w.ix && !w.covered) s = st("FETCH", { docsExamined: w.docs }, s); if (!w.sorted) s = st("SORT", { sortPattern: o.sort, ...(o.limit ? { limitAmount: o.limit + (o.skip || 0) } : {}) }, s); if (w.covered) s = st("PROJECTION_COVERED", { transformBy: o.projection }, s); if (o.limit && w.sorted) s = st("LIMIT", { limitAmount: o.limit }, s);
  return { queryPlanner: { namespace: `${c.db.name}.${c.name}`, winningPlan: s }, executionStats: { executionSuccess: true, nReturned: w.n - Math.min(w.n, o.skip || 0), totalKeysExamined: w.keys, totalDocsExamined: w.docs } };
}
class Cursor {
  constructor(get, ex) { this.get = get; this.ex = ex; this.o = {}; this.i = 0; }
  sort(s) { this.o.sort = s; return this; } limit(n) { this.o.limit = n; return this; } skip(n) { this.o.skip = n; return this; } hint(h) { this.o.hint = h; return this; } project(p) { this.o.projection = p; return this; } projection(p) { return this.project(p); } collation() { return this; } comment() { return this; } batchSize() { return this; } maxTimeMS() { return this; } pretty() { return this; }
  explain(v) { if (!this.ex) throw new Err("MongoshInvalidInputError", "explain is not available here"); return this.ex(this.o, v); }
  toArray() { return this.res || (this.res = this.get(this.o)); } count() { return this.toArray().length; } size() { return this.toArray().length; } itcount() { return this.toArray().length; } map(f) { return this.toArray().map(f); } forEach(f) { this.toArray().forEach(f); } hasNext() { return this.i < this.toArray().length; } next() { if (!this.hasNext()) throw new Err("MongoshInvalidInputError", "no more documents"); return this.toArray()[this.i++]; } tryNext() { return this.hasNext() ? this.next() : null; } [Symbol.iterator]() { return this.toArray()[Symbol.iterator](); }
  show() { if (this.asEx) return fmt(this.explain()); const a = this.toArray(); return a.length ? fmt(a.slice(0, 20)).replace(/^\[ (?=\{)/, "[\n  ") + (a.length > 20 ? `\nType "it" for more (${a.length - 20} more documents)` : "") : ""; }
}
const checkUpd = (u, pipe) => { if (Array.isArray(u)) return; const k = Object.keys(u || {}); if (!k.length || !k.every(x => x[0] === "$")) throw new Err("MongoInvalidArgumentError", "Update document requires atomic operators"); };
class Coll {
  constructor(db, name, o = {}) { this.db = db; this.name = name; this.docs = []; this.o = o; this.indexes = [{ v: 2, key: { _id: 1 }, name: "_id_", unique: true }]; }
  indexed(ix, d) { return (!ix.sparse || Object.keys(ix.key).some(k => has(d, k))) && (!ix.partialFilterExpression || matcher(this.db, ix.partialFilterExpression)(d)); }
  check(d, self) {
    const v = this.o.validator; if (v && this.o.validationAction !== "warn" && !matcher(this.db, v)(d)) { const why = v.$jsonSchema ? schemaErrs(v.$jsonSchema, d) : []; fail(121, "Document failed validation" + (why.length ? "\n  " + why.slice(0, 5).join("\n  ") : ""), { failingDocumentId: d._id }); }
    for (const ix of this.indexes) if (ix.unique && this.indexed(ix, d)) { const ks = Object.keys(ix.key), row = (x) => ks.reduce((r, k) => r.flatMap(a => vals(x, k).map(z => a.concat([z]))), [[]]), mine = row(d); for (const o of this.docs) if (o !== self && this.indexed(ix, o)) for (const a of row(o)) for (const b of mine) if (a.every((x, i) => !compare(x, b[i]))) fail(11000, `E11000 duplicate key error collection: ${this.db.name}.${this.name} index: ${ix.name} dup key: { ${ks.map((k, i) => `${k}: ${fmt(b[i]).replace(/^'|'$/g, '"')}`).join(", ")} }`, { keyPattern: ix.key, keyValue: Object.fromEntries(ks.map((k, i) => [k, b[i]])) }); }
  }
  put(d) { d = clone(d); if (d._id === undefined) d = Object.assign({ _id: new ObjectId() }, d); this.check(d, null); this.docs.push(d); this.db.colls.set(this.name, this); return d._id; }
  insertOne(d) { if (!isObj(d)) throw new Err("MongoInvalidArgumentError", "Argument \"doc\" must be an object"); return { acknowledged: true, insertedId: this.put(d) }; }
  insertMany(l, o = {}) { if (!Array.isArray(l) || !l.length) throw new Err("MongoInvalidArgumentError", "Argument \"docs\" must be a non-empty array of documents"); const ids = {}, errs = []; l.forEach((d, i) => { if (errs.length && o.ordered !== false) return; try { ids[i] = this.put(d); } catch (e) { errs.push(e); } }); if (errs.length) throw Object.assign(new Err("MongoBulkWriteError", errs[0].message, errs[0].code), { insertedCount: Object.keys(ids).length, writeErrors: errs.length }); return { acknowledged: true, insertedIds: ids }; }
  run(f, o) { const w = o.sort || o.hint ? plan(this, f, o) : null; void w; return guard(() => { let q = new Query(f || {}, opt(this.db)).find(this.docs, o.projection); if (o.sort) q = q.sort(o.sort); if (o.skip) q = q.skip(o.skip); if (o.limit) q = q.limit(o.limit); return q.all().map(clone); }); }
  find(f, p) { matcher(this.db, f); const c = new Cursor((o) => this.run(f, o), (o) => explain(this, f, o)); if (p) c.o.projection = p; return c; }
  findOne(f, p) { return this.run(f, { projection: p, limit: 1 })[0] || null; }
  aggregate(pipe, ...more) { if (!Array.isArray(pipe)) pipe = [pipe, ...more]; const go = () => guard(() => { let src = this.docs.map(clone); const p = pipe.slice(), last = p[p.length - 1] || {}, out = last.$out || last.$merge; if (out) p.pop(); let r = new Aggregator(p, opt(this.db)).run(src); if (out) { this.db.sink(last, r); r = []; } return r.map(clone); }); const c = new Cursor(go, () => { let f = {}, i = 0, o = {}; const parts = []; while (pipe[i] && pipe[i].$match) parts.push(pipe[i++].$match); if (parts.length) f = parts.length > 1 ? { $and: parts } : parts[0]; if (pipe[i] && pipe[i].$sort) { o.sort = pipe[i++].$sort; if (pipe[i] && pipe[i].$limit) o.limit = pipe[i++].$limit; } const e = explain(this, f, o); e.stages = pipe.slice(i).map(s => Object.keys(s)[0]); return e; }); if (pipe.some(s => s.$out || s.$merge)) c.toArray(); return c; }
  countDocuments(f) { return this.docs.filter(matcher(this.db, f)).length; } estimatedDocumentCount() { return this.docs.length; } count(f) { return this.countDocuments(f); }
  distinct(k, f) { const r = []; for (const d of this.docs.filter(matcher(this.db, f))) for (const v of vals(d, k)) if (v != null && !r.some(x => !compare(x, v))) r.push(v); return r.sort(compare); }
  change(d, f, u, o) { // one document; returns true when it changed. Nothing is kept if a check fails.
    const before = JSON.stringify(d), c = clone(d); let n;
    if (Array.isArray(u)) n = guard(() => new Aggregator(u, opt(this.db)).run([c])[0]); else { n = c; const m = clone(u); if (o.ins && m.$setOnInsert) m.$set = Object.assign({}, m.$setOnInsert, m.$set); delete m.$setOnInsert; if (m.$currentDate) { m.$set = Object.assign({}, m.$set, Object.fromEntries(Object.keys(m.$currentDate).map(k => [k, new Date()]))); delete m.$currentDate; } for (const k of Object.keys(m)) if (!Object.keys(m[k] || {}).length) delete m[k]; if (Object.keys(m).length) guard(() => mutate(n, m, filters(o.arrayFilters), o.ins ? {} : f || {}, { cloneMode: "deep", queryOptions: opt(this.db) })); }
    if (compare(n._id, d._id)) fail(66, "Performing an update on the path '_id' would modify the immutable field '_id'"); if (!o.ins && JSON.stringify(n) === before) return false; if (!o.ins) { this.check(n, d); for (const k of Object.keys(d)) delete d[k]; } return Object.assign(d, n), true;
  }
  upd(f, u, o = {}, many) {
    checkUpd(u); let hit = this.docs.filter(matcher(this.db, f)); if (o.sort) hit = this.run(f, { sort: o.sort }).map(x => this.docs.find(d => !compare(d._id, x._id))); if (!many) hit = hit.slice(0, 1); let mod = 0;
    if (!hit.length && o.upsert) return { acknowledged: true, insertedId: this.upsert(f, u, o), matchedCount: 0, modifiedCount: 0, upsertedCount: 1 };
    for (const d of hit) if (this.change(d, f, u, o)) mod++; return { acknowledged: true, insertedId: null, matchedCount: hit.length, modifiedCount: mod, upsertedCount: 0 };
  }
  upsert(f, u, o) { const base = {}, put = (k, v) => { const p = k.split("."); let x = base; p.slice(0, -1).forEach(s => { x = x[s] = x[s] || {}; }); x[p[p.length - 1]] = v; }; const walk = (q) => { for (const [k, v] of Object.entries(q || {})) if (k === "$and") v.forEach(walk); else if (k[0] !== "$") { if (isObj(v) && Object.keys(v).some(x => x[0] === "$")) { if ("$eq" in v) put(k, v.$eq); } else if (!(v instanceof RegExp)) put(k, v); } }; walk(f); if (base._id === undefined) base._id = new ObjectId(); const d = { _id: base._id, ...base }; this.change(d, f, u, { ...o, ins: true }); return this.put(d); }
  updateOne(f, u, o) { return this.upd(f, u, o, false); } updateMany(f, u, o) { return this.upd(f, u, o, true); }
  replaceOne(f, r, o = {}) { if (Object.keys(r).some(k => k[0] === "$")) throw new Err("MongoInvalidArgumentError", "Replacement document must not contain atomic operators"); const d = this.docs.find(matcher(this.db, f)); if (!d) { if (!o.upsert) return { acknowledged: true, insertedId: null, matchedCount: 0, modifiedCount: 0, upsertedCount: 0 }; return { acknowledged: true, insertedId: this.put(Object.assign(f && f._id !== undefined && !isObj(f._id) ? { _id: f._id } : {}, r)), matchedCount: 0, modifiedCount: 0, upsertedCount: 1 }; } const n = Object.assign({ _id: d._id }, clone(r)); this.check(n, d); for (const k of Object.keys(d)) delete d[k]; Object.assign(d, n); return { acknowledged: true, insertedId: null, matchedCount: 1, modifiedCount: 1, upsertedCount: 0 }; }
  del(f, many) { const t = matcher(this.db, f); let n = 0; for (let i = 0; i < this.docs.length;) if (t(this.docs[i]) && (many || !n)) { this.docs.splice(i, 1); n++; } else i++; return { acknowledged: true, deletedCount: n }; }
  deleteOne(f) { return this.del(f, false); } deleteMany(f) { if (f === undefined) throw new Err("MongoshInvalidInputError", "[COMMON-10001] Missing required argument at position 0 (Collection.deleteMany)"); return this.del(f, true); }
  findOneAndUpdate(f, u, o = {}) { checkUpd(u); const x = this.run(f, { sort: o.sort, limit: 1 })[0]; const after = o.returnDocument === "after" || o.returnNewDocument || o.new, pick = (d) => d && o.projection ? new Query({}, opt(this.db)).find([d], o.projection).all()[0] : d; if (!x) { if (!o.upsert) return null; const id = this.upsert(f, u, o); return after ? pick(clone(this.docs.find(d => !compare(d._id, id)))) : null; } const d = this.docs.find(y => !compare(y._id, x._id)); this.change(d, f, u, o); return pick(after ? clone(d) : x); }
  findOneAndDelete(f, o = {}) { const x = this.run(f, { sort: o.sort, limit: 1 })[0]; if (!x) return null; this.docs.splice(this.docs.findIndex(y => !compare(y._id, x._id)), 1); return x; }
  bulkWrite(ops, o = {}) { const r = { acknowledged: true, insertedCount: 0, insertedIds: {}, matchedCount: 0, modifiedCount: 0, deletedCount: 0, upsertedCount: 0, upsertedIds: {} }, errs = []; ops.forEach((op, i) => { if (errs.length && o.ordered !== false) return; const k = Object.keys(op)[0], a = op[k]; try { if (k === "insertOne") { r.insertedIds[i] = this.put(a.document); r.insertedCount++; } else if (k === "deleteOne" || k === "deleteMany") r.deletedCount += this[k](a.filter).deletedCount; else if (k === "updateOne" || k === "updateMany" || k === "replaceOne") { const x = this[k](a.filter, a.update || a.replacement, a); r.matchedCount += x.matchedCount; r.modifiedCount += x.modifiedCount; if (x.upsertedCount) { r.upsertedCount++; r.upsertedIds[i] = x.insertedId; } } else throw new Err("MongoInvalidArgumentError", "bulkWrite only supports insertOne, updateOne, updateMany, deleteOne, deleteMany, replaceOne"); } catch (e) { errs.push(e); } }); if (errs.length) throw Object.assign(new Err("MongoBulkWriteError", errs[0].message, errs[0].code), { result: r }); return r; }
  createIndex(k, o = {}) { if (!isObj(k) || !Object.keys(k).length) fail(67, "Index keys cannot be an empty object"); const name = o.name || Object.entries(k).map(([a, b]) => `${a}_${b}`).join("_"), old = this.indexes.find(x => x.name === name || JSON.stringify(x.key) === JSON.stringify(k)); if (old) { const { v, ...rest } = old; void v; if (JSON.stringify(rest) === JSON.stringify({ key: k, name, ...o, name }) || (old.name === name && !!old.unique === !!o.unique && JSON.stringify(old.key) === JSON.stringify(k) && JSON.stringify(old.partialFilterExpression) === JSON.stringify(o.partialFilterExpression))) return name; fail(old.name === name ? 86 : 85, old.name === name ? `An existing index has the same name as the requested index. Requested index: { key: ${fmt(k)}, name: "${name}" }` : `Index already exists with a different name: ${old.name}`); } const ix = { v: 2, key: k, name, ...o }; ix.name = name; this.indexes.push(ix); this.db.colls.set(this.name, this); if (ix.unique) try { this.docs.forEach(d => this.check1(ix, d)); } catch (e) { this.indexes.pop(); throw e; } return name; }
  check1(ix, d) { const s = this.indexes, v = this.o; this.indexes = [ix]; this.o = {}; try { this.check(d, d); } finally { this.indexes = s; this.o = v; } }
  createIndexes(l, o) { return l.map(k => this.createIndex(k, o)); } getIndexes() { return clone(this.indexes); } dropIndexes(n) { if (n !== undefined && n !== "*") return [].concat(n).map(x => this.dropIndex(x)).pop(); const was = this.indexes.length; this.indexes.length = 1; return { nIndexesWas: was, msg: "non-_id indexes dropped for collection", ok: 1 }; } dropIndex(n) { const i = this.indexes.findIndex(x => x.name === n || JSON.stringify(x.key) === JSON.stringify(n)); if (i < 0) fail(27, `index not found with name [${typeof n === "string" ? n : fmt(n)}]`); if (!i) fail(72, "cannot drop _id index"); this.indexes.splice(i, 1); return { nIndexesWas: this.indexes.length + 1, ok: 1 }; }
  drop() { this.db.colls.delete(this.name); this.docs = []; return true; } explain() { const x = (c) => { c.asEx = true; return c; }; return { find: (f, p) => x(this.find(f, p)), aggregate: (p) => x(this.aggregate(p)) }; }
}
class Database {
  constructor(name) { this.name = name; this.colls = new Map(); this.views = new Map(); }
  coll(n, quiet) { if (this.views.has(n)) { const v = this.views.get(n), c = new Coll(this, n); c.docs = this.coll(v.on).aggregate(v.pipe).toArray(); return c; } let c = this.colls.get(n); if (!c) { c = new Coll(this, n); this.fresh = this.fresh || new Map(); if (this.fresh.has(n)) c = this.fresh.get(n); else this.fresh.set(n, c); } void quiet; return c; }
  sink(st, rows) { const m = st.$merge, name = st.$out ? (st.$out.coll || st.$out) : m.into ? (m.into.coll || m.into) : m; let c = this.coll(name); if (st.$out) { const ix = c.indexes; c = new Coll(this, name, c.o); c.indexes = ix; this.colls.set(name, c); rows.forEach(d => c.put(d)); return; } const on = [].concat(m.on || "_id"); for (const d of rows) { const f = Object.fromEntries(on.map(k => [k, vals(d, k)[0]])), old = c.docs.find(matcher(this, f)); if (!old) { if (m.whenNotMatched === "discard") continue; if (m.whenNotMatched === "fail") fail(13113, "$merge could not find a matching document in the target collection for at least one document in the source collection"); c.put(d); } else { const w = m.whenMatched || "merge"; if (w === "keepExisting") continue; if (w === "fail") fail(11000, "$merge: a matching document exists in the target"); const { _id, ...rest } = d; void _id; if (Array.isArray(w)) fail(0, "a pipeline in whenMatched is not supported in this editor"); if (w === "replace") c.replaceOne({ _id: old._id }, rest); else if (Object.keys(rest).length) c.updateOne({ _id: old._id }, { $set: rest }); } } }
  createCollection(n, o = {}) { if (this.colls.has(n)) fail(48, `Collection ${this.name}.${n} already exists.`); if (o.viewOn) this.views.set(n, { on: o.viewOn, pipe: o.pipeline || [] }); else this.colls.set(n, new Coll(this, n, o)); return { ok: 1 }; } createView(n, on, pipe) { return this.createCollection(n, { viewOn: on, pipeline: pipe }); }
  runCommand(c) { if (c.collMod) { const x = this.coll(c.collMod); if (c.validator) x.o.validator = c.validator; if (c.validationAction) x.o.validationAction = c.validationAction; if (c.index) { const ix = x.indexes.find(y => y.name === c.index.name || JSON.stringify(y.key) === JSON.stringify(c.index.keyPattern)); if (ix) Object.assign(ix, c.index); } return { ok: 1 }; } if (c.ping) return { ok: 1 }; fail(59, `no such command here: '${Object.keys(c)[0]}'`); }
  getCollectionNames() { return [...this.colls.keys(), ...this.views.keys()].sort(); } getCollection(n) { return this.coll(n); } getName() { return this.name; } dropDatabase() { this.colls.clear(); this.fresh = null; return { ok: 1, dropped: this.name }; } getCollectionInfos() { return [...this.colls.values()].map(c => ({ name: c.name, type: "collection", options: c.o })); }
  snap() { return [...this.colls].map(([n, c]) => [n, c, clone(c.docs)]); } restore(s) { this.colls = new Map(s.map(([n, c, d]) => { c.docs = d; return [n, c]; })); }
  getMongo() { const db = this; return { startSession: () => { let s = null; return { startTransaction() { s = db.snap(); }, commitTransaction() { s = null; }, abortTransaction() { if (s) db.restore(s); s = null; }, endSession() { if (s) db.restore(s); }, getDatabase: () => db.px, withTransaction(f) { this.startTransaction(); try { const r = f(this); if (r && typeof r.then === "function") throw new Err("MongoshUnimplementedError", "This practice shell runs a transaction with a plain function. Remove async and await from the callback"); this.commitTransaction(); return r; } catch (e) { this.abortTransaction(); throw e; } } }; } }; }
}
/* mingo wants every array filter as one flat object: join the parts of $and, and refuse what the server refuses. */
function filters(list) {
  const seen = new Set();
  return (list || []).map(f => {
    let r = f;
    if (isObj(f) && Array.isArray(f.$and)) {
      const parts = [Object.fromEntries(Object.entries(f).filter(([k]) => k !== "$and")), ...filters.flat(f.$and)], m = {}; let ok = true;
      for (const p of parts) for (const [k, v] of Object.entries(p)) { if (!(k in m)) m[k] = v; else if (isObj(m[k]) && isObj(v) && !Object.keys(v).some(x => x in m[k])) m[k] = { ...m[k], ...v }; else ok = false; }
      if (ok) r = m;
    }
    const names = new Set(JSON.stringify(Object.keys(r).filter(k => k[0] !== "$").map(k => k.split(".")[0])).match(/[a-z]\w*/g) || []);
    for (const n of names) { if (seen.has(n)) fail(9, `Found multiple array filters with the same top-level field name ${n}`); seen.add(n); }
    return r;
  });
}
filters.flat = (l) => l.flatMap(p => p && Array.isArray(p.$and) ? [Object.fromEntries(Object.entries(p).filter(([k]) => k !== "$and")), ...filters.flat(p.$and)] : [p]);
const open = (name) => { const d = new Database(name); d.px = new Proxy(d, { get: (t, k) => { if (typeof k === "symbol" || k === "then") return t[k]; const v = t[k]; if (typeof v === "function" && !["coll", "snap", "restore", "sink"].includes(k)) return v.bind(t); if (t.colls.has(k) || !(k in t)) return t.coll(k); return v; } }); return d; };

/* The value of every top-level expression is shown, like typing it in the shell. */
function script(src, file, db, out, extra) {
  let ast; const o = { ecmaVersion: "latest", sourceType: "script", allowReturnOutsideFunction: true, locations: true };
  const text = src.replace(/^[ \t]*use[ \t]+(\w+)[ \t]*;?[ \t]*$/gm, (m) => " ".repeat(m.length)).replace(/^[ \t]*show[ \t]+(collections|tables)[ \t]*;?[ \t]*$/gm, "db.getCollectionNames()");
  try { ast = acorn.parse(text, o); } catch (e) { throw Object.assign(new Err("SyntaxError", e.message.replace(/ \(\d+:\d+\)$/, "")), { line: e.loc && e.loc.line, file }); }
  let s = "", at = 0; for (const n of ast.body) { s += text.slice(at, n.start) + `__at(${n.loc.start.line});`; s += n.type === "ExpressionStatement" && !n.directive ? `__show((${text.slice(n.expression.start, n.expression.end)}));` : text.slice(n.start, n.end); at = n.end; } s += text.slice(at);
  let line = 1; const print = (...a) => { out.push(a.map(x => typeof x === "string" ? x : fmt(x)).join(" ")); };
  const G = { db: db.px, ObjectId: callable(ObjectId), ISODate: (x) => { const d = x === undefined ? new Date() : new Date(/^\d{4}-\d\d-\d\d$/.test(x) ? x + "T00:00:00Z" : /Z|[+-]\d\d:?\d\d$/.test(x) ? x : x + "Z"); if (isNaN(d)) throw new Err("MongoshInvalidInputError", `"${x}" is not a valid ISODate`); return d; }, NumberInt: Number, NumberLong: Number, NumberDecimal: Number, Int32: Number, Long: Number, Double: Number, Decimal128: Number, print, printjson: print, console: { log: print, error: print, table: print }, __at: (n) => { line = n; }, __show: (v) => { if (v instanceof Cursor) { const t = v.show(); if (t) out.push(t); } else if (v !== undefined) out.push(typeof v === "string" ? v : fmt(v)); }, ...extra };
  try { return new Function(...Object.keys(G), s + "\n")(...Object.values(G)); } catch (e) { throw Object.assign(e, { line: e.line || line, file: e.file || file }); }
}
export function run({ files, order, before, after }) {
  const db = open("shop"), out = []; oidN = 0; const res = { ok: true, out: "", results: [] };
  try {
    if (before) script(before, "seed", db, [], {});
    for (const f of order || Object.keys(files).filter(f => /\.(js|mongodb)$/.test(f))) script(files[f], f, db, out, {});
    for (const q of after || []) { const o = []; try { const v = script(q, "check", db, o, { files }); res.results.push({ ok: true, value: JSON.parse(JSON.stringify(v instanceof Cursor ? v.toArray() : v === undefined ? null : v)), out: o.join("\n") }); } catch (e) { res.results.push({ ok: false, error: `${e.name}: ${e.message}`, code: e.code }); } }
  } catch (e) { res.ok = false; res.line = e.line; res.file = e.file; res.error = `${e.name}: ${e.message}`; res.code = e.code; out.push(`${res.error}${e.line ? `\n    at ${e.file}:${e.line}` : ""}`); }
  res.out = out.join("\n").slice(0, 400000); return res;
}
