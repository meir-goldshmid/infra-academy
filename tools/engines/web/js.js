/* JavaScript and TypeScript: the TypeScript compiler checks and strips the types, and the browser itself runs the code as ES modules.
   Time is virtual: a timer costs nothing and fires at its exact time. "node:test", "node:assert/strict", "node:events" and
   "node:timers/promises" are small look-alikes of the Node modules.
   run({files, check}) -> {ok, stage, out, diags, tests: [{name, ok, error, ms}]} */
const g = globalThis, real = { setTimeout: g.setTimeout, Date: g.Date, perf: g.performance, console: g.console };
const { port1, port2 } = new MessageChannel(); let wake = null; port1.onmessage = () => { const w = wake; wake = null; if (w) w(); };
if (port1.unref) port1.unref();
const macrotask = () => new Promise(ok => { wake = ok; port2.postMessage(0); });
let ts = null, libs = null, runNo = 0;

// ---------- util.inspect look-alike ----------
const isId = (k) => /^[A-Za-z_$][\w$]*$/.test(k);
const str = (s) => !s.includes("'") ? "'" + JSON.stringify(s).slice(1, -1).replace(/\\"/g, '"') + "'" : JSON.stringify(s);
export function inspect(v, depth = 2, seen = [], top = false) {
  if (typeof v === "string") return top ? v : str(v);
  if (typeof v === "bigint") return v + "n"; if (typeof v === "symbol") return v.toString(); if (Object.is(v, -0)) return "-0";
  if (typeof v === "function") { const c = /^class\b/.test(Function.prototype.toString.call(v)); return c ? `[class ${v.name || "(anonymous)"}${Object.getPrototypeOf(v).name ? " extends " + Object.getPrototypeOf(v).name : ""}]` : `[${v.constructor.name || "Function"}${v.name ? ": " + v.name : " (anonymous)"}]`; }
  if (v === null || typeof v !== "object") return String(v);
  if (seen.includes(v)) return "[Circular *1]";
  if (v instanceof real.Date) return isNaN(v) ? "Invalid Date" : v.toISOString(); if (v instanceof RegExp) return String(v);
  const down = (x) => inspect(x, depth - 1, seen.concat([v])), proto = Object.getPrototypeOf(v), name = proto ? (proto.constructor && proto.constructor.name) || "Object" : "[Object: null prototype]";
  if (v instanceof Error) { const own = Object.keys(v).filter(k => !["stack", "message", "name"].includes(k)), head = trace(v); return (top || depth >= 2 ? head : `[${head.split("\n")[0]}]`) + (own.length ? ` {\n${own.map(k => `  ${k}: ${down(v[k])}`).join(",\n")}\n}` : "") + (v.cause !== undefined && !own.includes("cause") ? ` {\n  [cause]: ${down(v.cause).replace(/\n/g, "\n  ")}\n}` : ""); }
  if (v instanceof Promise) return "Promise { <pending> }"; if (v instanceof WeakMap || v instanceof WeakSet) return `${name} { <items unknown> }`;
  const arr = Array.isArray(v) || ArrayBuffer.isView(v) && !(v instanceof DataView);
  if (depth < 0) return arr ? "[Array]" : `[${name}]`;
  let items = [], pre = "", open = "{", close = "}";
  if (arr) { open = "["; close = "]"; if (name !== "Array") pre = `${name}(${v.length}) `; let hole = 0; const n = Math.min(v.length, 100); for (let i = 0; i < n; i++) { if (!(i in v)) { hole++; continue; } if (hole) { items.push(`<${hole} empty item${hole > 1 ? "s" : ""}>`); hole = 0; } items.push(down(v[i])); } if (hole) items.push(`<${hole} empty item${hole > 1 ? "s" : ""}>`); if (v.length > n) items.push(`... ${v.length - n} more items`); }
  else if (v instanceof Map) { pre = `${name}(${v.size}) `; items = [...v].map(([k, x]) => `${down(k)} => ${down(x)}`); }
  else if (v instanceof Set) { pre = `${name}(${v.size}) `; items = [...v].map(down); }
  else if (name !== "Object") pre = name + " ";
  if (v[Symbol.toStringTag] && v[Symbol.toStringTag] !== name) pre = `${name} [${v[Symbol.toStringTag]}] `;
  for (const k of Reflect.ownKeys(v)) {
    if (arr && (k === "length" || /^\d+$/.test(String(k)))) continue; const d = Object.getOwnPropertyDescriptor(v, k); if (!d.enumerable) continue;
    items.push(`${typeof k === "symbol" ? `[${String(k)}]` : isId(k) ? k : str(k)}: ${d.get ? (d.set ? "[Getter/Setter]" : "[Getter]") : d.set ? "[Setter]" : down(d.value)}`);
  }
  if (!items.length) return pre + open + close;
  const one = items.join(", ");
  if (arr && items.length > 6 && items.every(x => x.length <= 6 && !x.includes("\n"))) { const w = Math.max(...items.map(x => x.length)) + 2, per = Math.min(Math.floor(76 / w), Math.ceil(Math.sqrt(2.5 * w * items.length) / w), 16), rows = []; for (let i = 0; i < items.length; i += per) rows.push(items.slice(i, i + per).map((x, j) => i + j < items.length - 1 ? (x + ",").padStart(w - 1) : x.padStart(w - 2)).join(" ")); return `${pre}${open}\n  ${rows.join("\n  ")}\n${close}`; }
  return one.length + pre.length <= 72 && !one.includes("\n") ? `${pre}${open}${arr ? " " : " "}${one} ${close}` : `${pre}${open}\n  ${items.map(x => x.replace(/\n/g, "\n  ")).join(",\n  ")}\n${close}`;
}
const format = (a) => { if (typeof a[0] === "string" && /%[sdifjoOc%]/.test(a[0])) { let i = 1; const s = a[0].replace(/%([sdifjoOc%])/g, (m, c) => c === "%" ? "%" : i >= a.length ? m : c === "s" ? (typeof a[i] === "object" ? inspect(a[i++], 0) : String(a[i++])) : c === "d" ? String(Number(a[i++])) : c === "i" ? String(parseInt(a[i++], 10)) : c === "f" ? String(parseFloat(a[i++])) : c === "j" ? JSON.stringify(a[i++]) : c === "c" ? (i++, "") : inspect(a[i++], 4)); return [s, ...a.slice(i).map(x => inspect(x, 2, [], true))].join(" "); } return a.map(x => inspect(x, 2, [], true)).join(" "); };
function table(rows) {
  const list = Array.isArray(rows) ? rows.map((r, i) => [i, r]) : Object.entries(rows || {}), cols = [...new Set(list.flatMap(([, r]) => r && typeof r === "object" ? Object.keys(r) : []))], val = list.some(([, r]) => !r || typeof r !== "object");
  const head = ["(index)", ...cols, ...(val ? ["Values"] : [])], body = list.map(([i, r]) => [String(i), ...cols.map(c => r && typeof r === "object" && c in r ? inspect(r[c], 0) : ""), ...(val ? [r && typeof r === "object" ? "" : inspect(r)] : [])]);
  const w = head.map((h, i) => Math.max(h.length, ...body.map(b => b[i].length)) + 2), line = (a, b, c) => a + w.map(n => "─".repeat(n)).join(b) + c, cell = (r) => "│" + r.map((x, i) => (" " + x).padEnd(w[i])).join("│") + "│";
  return [line("┌", "┬", "┐"), cell(head), line("├", "┼", "┤"), ...body.map(cell), line("└", "┴", "┘")].join("\n");
}

// ---------- the world the user's code sees ----------
let out = [], size = 0, maps = {}, vt = 0, t0 = 0, q = [], tid = 0, exact = false, tests = [], hooks = null, rejected = [], live = 0;
const write = (s) => { if (size < 400000) { out.push(s); size += s.length + 1; } else if (size < 1e9) { out.push("… output cut"); size = 1e9; } };
let indent = ""; const say = (...a) => write(format(a).replace(/^/gm, indent)); const counts = {}, timers = {};
const con = { log: say, info: say, debug: say, error: say, warn: say, trace: say, dir: (x, o) => write(inspect(x, o && o.depth != null ? o.depth ?? 99 : 2)), table: (x) => write(typeof x === "object" && x ? table(x) : inspect(x)), assert: (c, ...a) => { if (!c) say("Assertion failed" + (a.length ? ":" : ""), ...a); }, group: (...a) => { if (a.length) say(...a); indent += "  "; }, groupEnd: () => { indent = indent.slice(2); }, count: (l = "default") => say(`${l}: ${counts[l] = (counts[l] || 0) + 1}`), time: (l = "default") => { timers[l] = perfNow(); }, timeEnd: (l = "default") => say(`${l}: ${(perfNow() - (timers[l] || 0)).toFixed(3)}ms`), timeLog: (l = "default", ...a) => say(`${l}: ${(perfNow() - (timers[l] || 0)).toFixed(3)}ms`, ...a) };
con.groupCollapsed = con.group;
const EPOCH = real.Date.UTC(2026, 0, 1), perfNow = () => vt + (exact ? 0 : real.perf.now() - t0);
class VDate extends real.Date { constructor(...a) { if (a.length) super(...a); else super(VDate.now()); } static now() { return Math.floor(EPOCH + perfNow()); } }
Object.defineProperty(VDate, "name", { value: "Date" });
class Timeout { constructor(id) { this.id = id; } ref() { return this; } unref() { const x = q.find(y => y.id === this.id); if (x) x.weak = true; return this; } hasRef() { return true; } [Symbol.toPrimitive]() { return this.id; } }
const add = (f, ms, a, every) => { if (typeof f !== "function") throw new TypeError('The "callback" argument must be of type function. Received ' + inspect(f)); ms = Math.max(1, Math.min(+ms || 0, 2147483647)); const e = { id: ++tid, at: vt + ms, f, a, every: every ? ms : 0 }; q.push(e); return new Timeout(e.id); };
const clear = (h) => { const id = h && h.id || h; q = q.filter(e => e.id !== id); };
const W = {
  console: con, Date: VDate, performance: { now: perfNow, timeOrigin: EPOCH, mark() {}, measure() {} },
  setTimeout: (f, ms, ...a) => add(f, ms, a), setInterval: (f, ms, ...a) => add(f, ms, a, true), setImmediate: (f, ...a) => { const e = { id: ++tid, at: vt, f, a, imm: 1 }; q.push(e); return new Timeout(e.id); },
  clearTimeout: clear, clearInterval: clear, clearImmediate: clear,
  fetch: () => Promise.reject(new TypeError("fetch failed: this editor has no network. Pass a fake fetch to your code instead."))
};
// runs timers in order of time, jumping over the waiting. Ends when `done` settles, or when nothing is left to run.
async function pump(done) {
  let end = false; if (done) done.then(() => { end = true; }, () => { end = true; });
  for (;;) {
    await macrotask(); if (done ? end : !q.some(e => !e.weak)) return true;
    if (!q.length) { for (let i = 0; i < 20 && !end; i++) await new Promise(r => real.setTimeout.call(g, r, i)); if (!done || end) return true; if (!q.length) return false; } // a real async API (crypto) may still be busy
    let e = q[0]; for (const x of q) if (x.at < e.at || x.at === e.at && (x.imm || 0) < (e.imm || 0)) e = x;
    vt = Math.max(vt, e.at); if (e.every) e.at = vt + e.every; else q.splice(q.indexOf(e), 1);
    try { const r = e.f(...e.a); void r; } catch (x) { rejected.push(x); if (!done) return true; }
  }
}

// ---------- modules ----------
class AssertionError extends Error { constructor(m, o) { super(m); this.name = "AssertionError"; Object.defineProperty(this, "code", { value: "ERR_ASSERTION" }); Object.assign(this, {}); if (o) Object.defineProperties(this, { actual: { value: o.actual }, expected: { value: o.expected } }); } }
const same = (a, b, seen = new Map()) => {
  if (Object.is(a, b)) return true; if (typeof a !== "object" || typeof b !== "object" || !a || !b) return false;
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false; if (seen.get(a) === b) return true; seen.set(a, b);
  if (a instanceof real.Date) return +a === +b; if (a instanceof RegExp) return String(a) === String(b); if (a instanceof Error && (a.message !== b.message || a.name !== b.name)) return false;
  if (a instanceof Map) { if (a.size !== b.size) return false; for (const [k, v] of a) if (!b.has(k) || !same(v, b.get(k), seen)) return false; return true; }
  if (a instanceof Set) { if (a.size !== b.size) return false; for (const v of a) if (!b.has(v) && ![...b].some(x => same(v, x, seen))) return false; return true; }
  const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && (!Array.isArray(a) || a.length === b.length) && ka.every(k => Object.hasOwn(b, k) && same(a[k], b[k], seen));
};
const bad = (m, d, o) => { if (m instanceof Error) throw m; throw new AssertionError(m ? m + (o ? "\n" + d : "") : d, o); };
const cmp = (a, e) => ({ actual: a, expected: e }), two = (a, e) => `expected: ${inspect(e, 5)}\ngot:      ${inspect(a, 5)}`;
const fits = (err, w, m) => { if (w == null) return; if (w instanceof RegExp) { if (!w.test(String(err && err.message || err)) && !w.test(String(err))) bad(m, `the error ${inspect(String(err))} doesn't match ${w}`); } else if (typeof w === "function") { if (w.prototype !== undefined && err instanceof w) return; if (Error.isPrototypeOf(w) || w === Error) bad(m, `expected ${w.name}, got ${inspect(String(err))}`); if (w.call({}, err) !== true) bad(m, "the validation function did not return true for " + inspect(String(err))); } else for (const k of Object.keys(w)) { const v = err ? err[k] : undefined; if (!(w[k] instanceof RegExp && typeof v === "string" ? w[k].test(v) : same(v, w[k]))) bad(m, `error.${k}\n${two(v, w[k])}`); } };
const split = (w, m) => typeof w === "string" ? [null, w] : [w, m];
const assert = Object.assign((v, m) => { if (!v) bad(m, `expected a truthy value, got ${inspect(v)}`); }, {
  equal: (a, e, m) => { if (!Object.is(a, e)) bad(m, two(a, e), cmp(a, e)); }, notEqual: (a, e, m) => { if (Object.is(a, e)) bad(m, `expected something other than ${inspect(e)}`); },
  deepEqual: (a, e, m) => { if (!same(a, e)) bad(m, two(a, e), cmp(a, e)); }, notDeepEqual: (a, e, m) => { if (same(a, e)) bad(m, `expected something other than ${inspect(e)}`); },
  fail: (m) => bad(m, "Failed"), match: (s, r, m) => { if (!r.test(s)) bad(m, `${inspect(s)} doesn't match ${r}`); }, doesNotMatch: (s, r, m) => { if (r.test(s)) bad(m, `${inspect(s)} must not match ${r}`); },
  throws: (f, w, m) => { [w, m] = split(w, m); let e, t = false; try { f(); } catch (x) { t = true; e = x; } if (!t) bad(m, "expected an error, but nothing was thrown"); fits(e, w, m); },
  doesNotThrow: (f, m) => { try { f(); } catch (x) { bad(typeof m === "string" ? m : "", "unexpected error: " + x); } },
  rejects: async (p, w, m) => { [w, m] = split(w, m); let e, t = false; try { await (typeof p === "function" ? p() : p); } catch (x) { t = true; e = x; } if (!t) bad(m, "expected a rejection, but the promise was fulfilled"); fits(e, w, m); },
  doesNotReject: async (p, m) => { try { await (typeof p === "function" ? p() : p); } catch (x) { bad(typeof m === "string" ? m : "", "unexpected rejection: " + x); } },
  ifError: (e) => { if (e != null) throw e; }, AssertionError
}); assert.ok = (v, m) => assert(v, m); assert.strictEqual = assert.equal; assert.notStrictEqual = assert.notEqual; assert.deepStrictEqual = assert.deepEqual; assert.notDeepStrictEqual = assert.notDeepEqual; assert.strict = assert;
let group = null;
const test = (name, o, f) => { if (typeof name === "function") { f = name; name = f.name || "test"; } else if (typeof o === "function") { f = o; } tests.push({ name: (group ? group.name + " > " : "") + name, f, group, skip: o && o.skip }); }; test.skip = (n) => tests.push({ name: n, skip: true });
const describe = (name, f) => { const p = group; group = { name: (p ? p.name + " > " : "") + name, up: p, beforeEach: [], afterEach: [] }; f(); group = p; };
const hook = (k) => (f) => (group || hooks)[k].push(f);
const mock = { fn(impl = () => undefined) { const calls = []; const m = function (...a) { const c = { arguments: a, this: this }; calls.push(c); try { return c.result = impl.apply(this, a); } catch (e) { c.error = e; throw e; } }; m.mock = { calls, callCount: () => calls.length, resetCalls: () => { calls.length = 0; }, mockImplementation: (f) => { impl = f; } }; return m; } };
Object.assign(test, { test, it: test, describe, suite: describe, beforeEach: hook("beforeEach"), afterEach: hook("afterEach"), mock });
class EventEmitter { #m = new Map(); on(e, f) { this.#m.set(e, (this.#m.get(e) || []).concat(f)); return this; } once(e, f) { const w = (...a) => { this.off(e, w); f.apply(this, a); }; w.of = f; return this.on(e, w); } off(e, f) { this.#m.set(e, (this.#m.get(e) || []).filter(x => x !== f && x.of !== f)); return this; } emit(e, ...a) { const l = this.#m.get(e) || []; if (!l.length && e === "error") throw a[0] instanceof Error ? a[0] : new Error("Unhandled error. (" + inspect(a[0]) + ")"); l.forEach(f => f.apply(this, a)); return l.length > 0; } listenerCount(e) { return (this.#m.get(e) || []).length; } removeAllListeners(e) { if (e === undefined) this.#m.clear(); else this.#m.delete(e); return this; } }
EventEmitter.prototype.addListener = EventEmitter.prototype.on; EventEmitter.prototype.removeListener = EventEmitter.prototype.off;
const once = (em, e) => new Promise((ok, no) => { em.once(e, (...a) => ok(a)); if (e !== "error") em.once("error", no); });
const abortErr = (s) => { const e = new Error("The operation was aborted", { cause: s.reason }); e.name = "AbortError"; e.code = "ABORT_ERR"; return e; };
const sleep = (ms, v, o) => new Promise((ok, no) => { const s = o && o.signal; if (s && s.aborted) return no(abortErr(s)); const h = add(() => { if (s) s.removeEventListener("abort", stop); ok(v); }, ms, []); const stop = () => { clear(h); no(abortErr(s)); }; if (s) s.addEventListener("abort", stop, { once: true }); });
const BUILTIN = {
  "node:test": { default: test, test, it: test, describe, suite: describe, beforeEach: test.beforeEach, afterEach: test.afterEach, mock },
  "node:assert/strict": Object.assign({ default: assert }, Object.fromEntries(Object.entries(assert))), "node:events": { default: EventEmitter, EventEmitter, once },
  "node:timers/promises": { setTimeout: sleep, setImmediate: (v) => new Promise(ok => W.setImmediate(ok, v)), scheduler: { wait: (ms, o) => sleep(ms, undefined, o), yield: () => new Promise(ok => W.setImmediate(ok)) } },
  "node:util": { inspect: (v, o) => inspect(v, o && typeof o === "object" && o.depth !== undefined ? o.depth ?? 99 : 2), isDeepStrictEqual: (a, b) => same(a, b), promisify: (f) => (...a) => new Promise((ok, no) => f(...a, (e, v) => e ? no(e) : ok(v))) }
};
BUILTIN["node:assert"] = BUILTIN["node:assert/strict"];
const TYPES = `
declare module "node:test" { type Fn = (t?: any) => void | Promise<void>; interface Mock<F extends (...a: any[]) => any> { (...a: Parameters<F>): ReturnType<F>; mock: { calls: { arguments: Parameters<F>; result?: any; error?: any }[]; callCount(): number; resetCalls(): void; mockImplementation(f: F): void } }
  export function test(name: string, fn: Fn): void; export function test(name: string, options: { skip?: boolean | string }, fn: Fn): void; export { test as it, test as default }; export function describe(name: string, fn: () => void): void; export { describe as suite };
  export function beforeEach(fn: Fn): void; export function afterEach(fn: Fn): void; export const mock: { fn<F extends (...a: any[]) => any>(impl?: F): Mock<F> }; }
declare module "node:assert/strict" { type Match = RegExp | (new (...a: any[]) => Error) | ((e: any) => boolean) | object; interface A { (v: unknown, m?: string | Error): asserts v; ok(v: unknown, m?: string | Error): asserts v; equal<T>(a: unknown, e: T, m?: string | Error): asserts a is T; strictEqual<T>(a: unknown, e: T, m?: string | Error): asserts a is T; notEqual(a: unknown, e: unknown, m?: string | Error): void; notStrictEqual(a: unknown, e: unknown, m?: string | Error): void; deepEqual<T>(a: unknown, e: T, m?: string | Error): asserts a is T; deepStrictEqual<T>(a: unknown, e: T, m?: string | Error): asserts a is T; notDeepEqual(a: unknown, e: unknown, m?: string | Error): void; fail(m?: string | Error): never; match(s: string, r: RegExp, m?: string | Error): void; doesNotMatch(s: string, r: RegExp, m?: string | Error): void; throws(f: () => unknown, w?: Match | string, m?: string): void; doesNotThrow(f: () => unknown, m?: string): void; rejects(p: Promise<unknown> | (() => Promise<unknown>), w?: Match | string, m?: string): Promise<void>; doesNotReject(p: Promise<unknown> | (() => Promise<unknown>), m?: string): Promise<void>; ifError(e: unknown): void; }
  const assert: A; export default assert; }
declare module "node:assert" { import a from "node:assert/strict"; export default a; }
declare module "node:events" { export class EventEmitter { on(e: string | symbol, f: (...a: any[]) => void): this; once(e: string | symbol, f: (...a: any[]) => void): this; off(e: string | symbol, f: (...a: any[]) => void): this; addListener(e: string | symbol, f: (...a: any[]) => void): this; removeListener(e: string | symbol, f: (...a: any[]) => void): this; removeAllListeners(e?: string | symbol): this; emit(e: string | symbol, ...a: any[]): boolean; listenerCount(e: string | symbol): number; } export function once(em: EventEmitter, e: string | symbol): Promise<any[]>; export default EventEmitter; }
declare module "node:timers/promises" { export function setTimeout<T = void>(ms?: number, value?: T, o?: { signal?: AbortSignal; ref?: boolean }): Promise<T>; export function setImmediate<T = void>(value?: T): Promise<T>; export const scheduler: { wait(ms: number, o?: { signal?: AbortSignal }): Promise<void>; yield(): Promise<void> }; }
declare module "node:util" { export function inspect(v: unknown, o?: { depth?: number | null }): string; export function isDeepStrictEqual(a: unknown, b: unknown): boolean; export function promisify(f: (...a: any[]) => void): (...a: any[]) => Promise<any>; }
interface NodeTimer { ref(): this; unref(): this; hasRef(): boolean; [Symbol.toPrimitive](): number }
declare namespace NodeJS { type Timeout = NodeTimer; type Immediate = NodeTimer }
declare function setTimeout<A extends any[]>(f: (...a: A) => void, ms?: number, ...a: A): NodeJS.Timeout; declare function setInterval<A extends any[]>(f: (...a: A) => void, ms?: number, ...a: A): NodeJS.Timeout; declare function setImmediate<A extends any[]>(f: (...a: A) => void, ...a: A): NodeJS.Immediate;
declare function clearTimeout(h?: NodeJS.Timeout | number | null): void; declare function clearInterval(h?: NodeJS.Timeout | number | null): void; declare function clearImmediate(h?: NodeJS.Immediate): void;
`;

// ---------- compile ----------
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function lineMap(map) { // generated line -> source line (first mapping of each line)
  let src = 0; return JSON.parse(map).mappings.split(";").map(l => { let first = 0; for (const s of l.split(",")) { if (!s) continue; const v = []; let n = 0, sh = 0; for (const c of s) { const d = B64.indexOf(c); n |= (d & 31) << sh; sh += 5; if (!(d & 32)) { v.push(n & 1 ? -(n >> 1) : n >> 1); n = sh = 0; } } if (v.length > 3) { src += v[2]; first = first || src + 1; } } return first; });
}
function trace(e) { // the stack with the user's own file names and lines
  const st = String(e.stack || ""), head = `${e.name || "Error"}${e.message ? ": " + e.message : ""}`, ls = [];
  for (const m of st.matchAll(/^\s*(?:at (?:(?:async )?(.+?) \()?|([^\n@]*)@)?.*?dojo-run\/([\w./-]+?):(\d+):(\d+)\)?$/gm)) { const f = m[3], l = (maps[f] || [])[m[4] - 1] || +m[4], fn = (m[1] || m[2] || "").replace(/^(?:async |Object\.|Module\.)+|<anonymous>| ?\[as \w+\]/g, ""); ls.push(`    at ${fn && !/^(eval|module code|\w*code)$/.test(fn) ? `${fn} (${f}:${l})` : `${f}:${l}`}`); }
  return [head, ...ls.slice(0, 6)].join("\n");
}
const opts = () => ({ target: ts.ScriptTarget.ESNext, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, strict: true, noUncheckedIndexedAccess: false, allowJs: true, checkJs: false, sourceMap: true, skipLibCheck: true, rootDir: "/w", outDir: "/o", lib: ["lib.esnext.d.ts", "lib.webworker.d.ts"], types: [], allowImportingTsExtensions: true, noEmitOnError: false, moduleDetection: ts.ModuleDetectionKind.Force, rewriteRelativeImportExtensions: false, jsx: ts.JsxEmit.React, experimentalDecorators: false });
const parsed = new Map();
function compile(files) {
  const o = opts(), emitted = {}, src = (f) => f.startsWith("/w/") ? files[f.slice(3)] : f === "/env.d.ts" ? TYPES : libs[f.split("/").pop()];
  const host = { getSourceFile: (f, v) => { const s = src(f); if (s == null) return undefined; if (f.startsWith("/w/")) return ts.createSourceFile(f, s, v, true); if (!parsed.has(f)) parsed.set(f, ts.createSourceFile(f, s, v)); return parsed.get(f); }, getDefaultLibFileName: () => "/lib.esnext.d.ts", getDefaultLibLocation: () => "/", writeFile: (f, s) => { emitted[f] = s; }, getCurrentDirectory: () => "/w", getCanonicalFileName: (f) => f, useCaseSensitiveFileNames: () => true, getNewLine: () => "\n", fileExists: (f) => src(f) != null, readFile: src, directoryExists: () => true, getDirectories: () => [] };
  const roots = Object.keys(files).filter(f => /\.[mc]?[jt]sx?$/.test(f)), prog = ts.createProgram([...roots.map(f => "/w/" + f), "/env.d.ts"], o, host);
  const diags = [...prog.getSyntacticDiagnostics(), ...prog.getSemanticDiagnostics()].filter(d => d.file && d.file.fileName.startsWith("/w/")).map(d => { const p = d.file.getLineAndCharacterOfPosition(d.start || 0); return { file: d.file.fileName.slice(3), line: p.line + 1, col: p.character + 1, severity: "error", id: "TS" + d.code, message: ts.flattenDiagnosticMessageText(d.messageText, "\n") }; });
  if (!diags.length) prog.emit();
  const js = {}; for (const f of roots) { const b = "/o/" + f.replace(/\.(?:([mc])[jt]s|[jt]sx?)$/, ".$1js"); if (emitted[b] != null) { js[f] = emitted[b].replace(/\n?\/\/# sourceMappingURL=.*\s*$/, "\n"); maps[f] = lineMap(emitted[b + ".map"]); } }
  return { diags, js };
}
// every module becomes a data: URL, dependencies first
const url = (s) => "data:text/javascript;base64," + btoa(Array.from(new TextEncoder().encode(s), c => String.fromCharCode(c)).join(""));
function link(js, entry) {
  const done = {}, busy = new Set(), names = Object.keys(js);
  const find = (from, spec) => { const parts = from.split("/").slice(0, -1); for (const s of spec.split("/")) { if (s === "..") parts.pop(); else if (s !== ".") parts.push(s); } const p = parts.join("/"), base = p.replace(/\.[mc]?[jt]sx?$/, ""); return names.find(n => n === p) || names.find(n => n.replace(/\.[mc]?[jt]sx?$/, "") === base) || names.find(n => n.replace(/\/index\.[jt]s$/, "") === p); };
  const go = (f) => {
    if (done[f]) return done[f]; if (busy.has(f)) throw new Error(`circular import through ${f}: this editor can't run import cycles`); busy.add(f);
    let s = js[f], at = 0, o = ""; const info = ts.preProcessFile(s, true, true);
    for (const im of info.importedFiles) {
      const n = im.fileName; let u;
      if (n.startsWith(".")) { const t = find(f, n); if (!t) throw new Error(`${f}: Cannot find module '${n}'`); u = go(t); }
      else { const k = BUILTIN[n] ? n : BUILTIN["node:" + n] ? "node:" + n : null; if (!k) throw new Error(`${f}: Cannot find package '${n}'\n(this editor has node:test, node:assert/strict, node:events, node:timers/promises and node:util)`); u = url(`const m = globalThis.__dojoMods[${JSON.stringify(k)}];\n${Object.keys(BUILTIN[k]).filter(x => x !== "default" && isId(x) && x !== "it" || x === "it").map(x => `export const ${x} = m.${x};`).join("\n")}\nexport default ${BUILTIN[k].default ? "m.default" : "m"};`); }
      const i = s.indexOf(n, im.pos); o += s.slice(at, i) + u; at = i + n.length;
    }
    return done[f] = url(`${o + s.slice(at)}\n//# sourceURL=dojo-run/${f}\n//${runNo}`);
  };
  return go(entry);
}

export function init(tsApi, libFiles) { ts = tsApi; libs = libFiles; }
export const isReady = () => !!ts;
export async function run({ files }, running) {
  runNo++; out = []; size = 0; maps = {}; vt = 0; t0 = real.perf.now(); q = []; tid = 0; tests = []; rejected = []; indent = ""; hooks = { beforeEach: [], afterEach: [] }; group = null; for (const k in counts) delete counts[k];
  const isTest = (f) => /\.test\.[mc]?[jt]s$/.test(f), names = Object.keys(files), tf = names.filter(isTest); exact = tf.length > 0;
  const { diags, js } = compile(files);
  if (diags.length) return { ok: false, stage: "build", diags, out: diags.map(d => `${d.file}(${d.line},${d.col}): error ${d.id}: ${d.message}`).join("\n"), tests: [] };
  const entries = tf.length ? tf : [names.find(f => /^(main|index)\.[mc]?[jt]s$/.test(f)) || Object.keys(js)[0]];
  if (running) running();
  const old = {}; for (const k of Object.keys(W)) { old[k] = Object.getOwnPropertyDescriptor(g, k); Object.defineProperty(g, k, { value: W[k], configurable: true, writable: true }); } g.__dojoMods = BUILTIN;
  const onRej = (e) => { if (e.preventDefault) e.preventDefault(); rejected.push(e && "reason" in e ? e.reason : e); }, np = typeof process !== "undefined" && process.on ? process : null;
  if (g.addEventListener) g.addEventListener("unhandledrejection", onRej); if (np) np.on("unhandledRejection", onRej);
  const res = { ok: true, stage: "run", tests: [] };
  try {
    for (const f of entries) {
      const u = link(js, f), p = import(/* @vite-ignore */ u); let fine = true;
      if (!await pump(p)) { fine = false; write("Warning: Detected unsettled top-level await in " + f); }
      if (fine) await p;
    }
    if (!tf.length) { await pump(); await macrotask(); if (rejected.length) throw rejected[0]; }
    for (const t of tests) {
      if (t.skip) continue; q = []; rejected = []; const v0 = vt; let error = "";
      const chain = []; for (let x = t.group; x; x = x.up) chain.unshift(x);
      const one = (async () => { for (const h of [hooks, ...chain]) for (const f of h.beforeEach) await f(); try { await t.f({ mock, signal: new AbortController().signal }); } finally { for (const h of [...chain.reverse(), hooks]) for (const f of h.afterEach) await f(); } })(); one.catch(() => {});
      const guard = new Promise((ok) => { const e = { id: ++tid, at: vt + 3600e3 * 48, f: () => ok("late"), a: [], weak: true }; q.push(e); });
      const alive = await pump(Promise.race([one, guard])), st = await Promise.race([one.then(() => "ok", (e) => ({ e })), new Promise(r => real.setTimeout.call(g, () => r("hang"), 0))]);
      if (st && st.e !== undefined) error = st.e instanceof AssertionError ? st.e.message + trace(st.e).slice(`${st.e.name}: ${st.e.message}`.length) : inspect(st.e, 2, [], true);
      else if (!alive || st === "hang") error = "the test never finished: it waits for a promise that nobody settles";
      else { await macrotask(); if (rejected.length) error = "unhandled rejection: " + inspect(rejected[0], 2, [], true); }
      res.tests.push({ name: t.name, ok: !error, error, ms: vt - v0 > 1e8 ? 0 : Math.round(vt - v0) }); if (error) res.ok = false;
    }
  } catch (e) { res.ok = false; write("Uncaught " + (e instanceof Error ? trace(e) : inspect(e))); if (tf.length) res.stage = "load"; }
  finally { for (const k of Object.keys(W)) if (old[k]) Object.defineProperty(g, k, old[k]); else delete g[k]; if (g.removeEventListener) g.removeEventListener("unhandledrejection", onRej); if (np) np.off("unhandledRejection", onRej); q = []; }
  res.out = out.join("\n"); return res;
}
