/* Labs engine plugin: Bicep and Azure Resource Manager (ARM) over a fake subscription.
   - A real (small) Bicep compiler: lexer, parser, linter warnings, BCP errors with line:col, ARM JSON output.
   - .bicepparam files (using + param, az.getSecret, readEnvironmentVariable) and JSON parameter files (with Key Vault references).
   - ARM: resource groups, deployments (validate / what-if / create, Incremental vs Complete), nested module deployments,
     deployment operations, resource locks, role assignments, Key Vault references in App Service settings.
   - az: wraps the az from js/labs-net.js. When a lab has no W.arm (the VM labs), every az call goes to the old handler.
   World: W.arm (made by INFRA.labEngine.arm.init(W, opts) in a lab's setup). */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const I = root.INFRA = root.INFRA || {};
  const E = I.labEngine = I.labEngine || {};
  const A = E.arm = E.arm || {};
  const SUB = "6f1c2b7e-3a94-4d1e-9c55-2e8a7b0d4f13", TENANT = "3e9b0c51-8d2a-4f6b-b1c7-9a4e2d6f8b30";
  const BICEP_VER = "0.33.93";
  const LOCS = ["westeurope", "northeurope", "eastus", "eastus2", "westus2", "westus3", "uksouth", "swedencentral", "germanywestcentral", "francecentral", "israelcentral", "centralus"];
  const ROLES = { "key vault secrets user": "4633458b-17de-408a-b874-0445c86b69e6", "key vault secrets officer": "b86a8fe4-44ce-4948-aee5-eccb2c155cd7", "key vault administrator": "00482a5a-887f-4fb3-b363-3b7fe8e74483", "reader": "acdd72a7-3385-48ef-bd42-f606fba81ae7", "contributor": "b24988ac-6180-42a0-ab88-20f7382dd24c", "storage blob data reader": "2a2b9908-6ea1-4ae2-8e65-a410df84e7d1", "storage blob data contributor": "ba92f5b4-2d11-453d-a403-e96b0029c9fe" };
  const KV_READ_ROLES = [ROLES["key vault secrets user"], ROLES["key vault secrets officer"], ROLES["key vault administrator"]];
  const lc = (s) => String(s == null ? "" : s).toLowerCase();
  const J = (o) => JSON.stringify(o, null, 2);

  // ---------------- hashes: uniqueString (13 chars, base32), guid ----------------
  function fnv(str, seed) { let h = (2166136261 ^ (seed || 0)) >>> 0; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h >>> 0; }
  A.uniqueString = (...xs) => { const s = xs.map(String).join("-"), al = "abcdefghijklmnopqrstuvwxyz234567"; let out = ""; for (let i = 0; out.length < 13; i++) { let h = fnv(s, i * 977); for (let k = 0; k < 6 && out.length < 13; k++) { out += al[h % 32]; h = Math.floor(h / 32); } } return out; };
  A.guid = (...xs) => { const s = xs.map(String).join("|"); let hex = ""; for (let i = 0; hex.length < 32; i++) hex += fnv(s, i * 7919).toString(16).padStart(8, "0"); hex = hex.slice(0, 32); return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${"89ab"[parseInt(hex[16], 16) % 4]}${hex.slice(17, 20)}-${hex.slice(20, 32)}`; };

  // ======================================================================
  // Bicep: lexer
  // ======================================================================
  const perr = (line, col, code, msg) => ({ bicep: true, line, col, code, msg });
  function lex(src, base) {
    const T = []; let i = 0, line = base ? base.line : 1, col = base ? base.col : 1;
    const adv = (n) => { for (let k = 0; k < n && i < src.length; k++) { if (src[i] === "\n") { line++; col = 1; } else col++; i++; } };
    while (i < src.length) {
      const c = src[i];
      if (c === "\n") { T.push({ t: "nl", line, col }); adv(1); continue; }
      if (c === " " || c === "\t" || c === "\r") { adv(1); continue; }
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") adv(1); continue; }
      if (c === "/" && src[i + 1] === "*") { const j = src.indexOf("*/", i + 2); adv((j < 0 ? src.length : j + 2) - i); continue; }
      const L = line, C0 = col;
      if (c === "'") {
        if (src.startsWith("'''", i)) { const j = src.indexOf("'''", i + 3); if (j < 0) throw perr(L, C0, "BCP140", "The multi-line string at this location is not terminated. Terminate it with \"'''\"."); const s = src.slice(i + 3, j).replace(/^\r?\n/, ""); adv(j + 3 - i); T.push({ t: "str", parts: [s], line: L, col: C0 }); continue; }
        adv(1); const parts = []; let cur = "";
        for (;;) {
          if (i >= src.length || src[i] === "\n") throw perr(L, C0, "BCP004", "The string at this location is not terminated due to an unexpected new line character.");
          const d = src[i];
          if (d === "\\") { const e = src[i + 1]; cur += ({ n: "\n", t: "\t", r: "\r", "'": "'", "\\": "\\", $: "$" })[e] != null ? ({ n: "\n", t: "\t", r: "\r", "'": "'", "\\": "\\", $: "$" })[e] : e; adv(2); continue; }
          if (d === "'") { adv(1); break; }
          if (d === "$" && src[i + 1] === "{") {
            parts.push(cur); cur = ""; adv(2); const sL = line, sC = col; let depth = 1, j = i, q = false;
            while (j < src.length) { const x = src[j]; if (q) { if (x === "\\") j++; else if (x === "'") q = false; } else if (x === "'") q = true; else if (x === "{") depth++; else if (x === "}") { depth--; if (!depth) break; } else if (x === "\n") break; j++; }
            if (src[j] !== "}") throw perr(sL, sC, "BCP004", "The string at this location is not terminated due to an unexpected new line character.");
            parts.push({ toks: lex(src.slice(i, j), { line: sL, col: sC }), line: sL, col: sC }); adv(j + 1 - i); continue;
          }
          cur += d; adv(1);
        }
        parts.push(cur); T.push({ t: "str", parts, line: L, col: C0 }); continue;
      }
      if (/[0-9]/.test(c)) { let j = i; while (/[0-9.]/.test(src[j] || "")) j++; T.push({ t: "num", v: +src.slice(i, j), line: L, col: C0 }); adv(j - i); continue; }
      if (/[A-Za-z_]/.test(c)) { let j = i; while (/[A-Za-z0-9_]/.test(src[j] || "")) j++; T.push({ t: "id", v: src.slice(i, j), line: L, col: C0 }); adv(j - i); continue; }
      const two = src.slice(i, i + 2);
      if (["==", "!=", "<=", ">=", "&&", "||", "??", "::", "?.", "=~", "!~"].includes(two)) { T.push({ t: "p", v: two, line: L, col: C0 }); adv(2); continue; }
      if ("{}[](),:.?!=<>@|+-*/%&".includes(c)) { T.push({ t: "p", v: c, line: L, col: C0 }); adv(1); continue; }
      throw perr(L, C0, "BCP001", `The following token is not recognized: "${c}".`);
    }
    T.push({ t: "eof", line, col });
    return T;
  }

  // ======================================================================
  // Bicep: parser (statements and expressions) -> {decls, errors}
  // ======================================================================
  function parser(T) {
    let p = 0;
    const P = {};
    const cur = () => T[p];
    const is = (t, v) => T[p].t === t && (v === undefined || T[p].v === v);
    const next = () => T[p++];
    const fail = (code, msg, tk) => { tk = tk || T[p]; throw perr(tk.line, tk.col, code, msg); };
    const expect = (v) => { if (is("p", v)) return next(); fail("BCP018", `Expected the "${v}" character at this location.`); };
    const skipNL = () => { while (is("nl")) p++; };
    const ident = (what) => { if (is("id")) return next(); fail("BCP017", `Expected ${what || "an identifier"} at this location.`); };
    P.expr = function expr() { return tern(); };
    function tern() {
      const c = coalesce();
      if (is("p", "?")) { const tk = next(); const a = tern(); expect(":"); const b = tern(); return { k: "tern", c, a, b, line: tk.line, col: tk.col }; }
      return c;
    }
    function bin(nextFn, ops) { return function () { let l = nextFn(); while (T[p].t === "p" && ops.includes(T[p].v)) { const tk = next(); const r = nextFn(); l = { k: "bin", op: tk.v, a: l, b: r, line: tk.line, col: tk.col }; } return l; }; }
    const mul = bin(unary, ["*", "/", "%"]), add = bin(mul, ["+", "-"]), rel = bin(add, ["<", ">", "<=", ">="]), eq = bin(rel, ["==", "!=", "=~", "!~"]), and = bin(eq, ["&&"]), or = bin(and, ["||"]);
    const coalesce = bin(or, ["??"]);
    function unary() { if (is("p", "!") || is("p", "-")) { const tk = next(); return { k: "un", op: tk.v, a: unary(), line: tk.line, col: tk.col }; } return postfix(); }
    function args() { expect("("); const a = []; skipNL(); while (!is("p", ")")) { a.push(P.expr()); skipNL(); if (is("p", ",")) { next(); skipNL(); } else if (!is("p", ")")) fail("BCP018", `Expected the ")" character at this location.`); } next(); return a; }
    function postfix() {
      let e = primary();
      for (;;) {
        if (is("p", ".") || is("p", "?.")) { next(); const n = ident("a property name"); if (is("p", "(")) e = { k: "call", fn: n.v, obj: e, args: args(), line: n.line, col: n.col }; else e = { k: "mem", o: e, n: n.v, line: n.line, col: n.col }; continue; }
        if (is("p", "::")) { next(); const n = ident(); e = { k: "nested", o: e, n: n.v, line: n.line, col: n.col }; continue; }
        if (is("p", "[")) { const tk = next(); const i = P.expr(); expect("]"); e = { k: "idx", o: e, i, line: tk.line, col: tk.col }; continue; }
        return e;
      }
    }
    function strNode(tk) { return { k: "str", parts: tk.parts.map(x => typeof x === "string" ? x : sub(x)), line: tk.line, col: tk.col }; }
    function sub(x) { const q = parser(x.toks); const e = q.expr(); if (!q.atEnd()) q.failHere(); return e; }
    P.atEnd = () => is("eof"); P.failHere = () => fail("BCP018", `Expected the "}" character at this location.`);
    function primary() {
      const tk = T[p];
      if (tk.t === "str") { next(); return strNode(tk); }
      if (tk.t === "num") { next(); return { k: "num", v: tk.v, line: tk.line, col: tk.col }; }
      if (tk.t === "id") {
        next();
        if (tk.v === "true" || tk.v === "false") return { k: "bool", v: tk.v === "true", line: tk.line, col: tk.col };
        if (tk.v === "null") return { k: "null", line: tk.line, col: tk.col };
        if (is("p", "(")) return { k: "call", fn: tk.v, args: args(), line: tk.line, col: tk.col };
        return { k: "id", n: tk.v, line: tk.line, col: tk.col };
      }
      if (tk.t === "p" && tk.v === "(") { next(); skipNL(); const e = P.expr(); skipNL(); expect(")"); return e; }
      if (tk.t === "p" && tk.v === "{") {
        next(); const props = [];
        for (;;) {
          skipNL(); if (is("p", "}")) { next(); break; }
          let key; const kt = T[p];
          if (kt.t === "id") { next(); key = kt.v; } else if (kt.t === "str" && kt.parts.length === 1) { next(); key = kt.parts[0]; } else fail("BCP022", "Expected a property name at this location.");
          expect(":"); const val = P.expr(); props.push({ key, val, line: kt.line, col: kt.col });
          if (is("p", ",")) next(); else if (!is("nl") && !is("p", "}")) fail("BCP018", `Expected the "}" character at this location.`);
        }
        return { k: "obj", props, line: tk.line, col: tk.col };
      }
      if (tk.t === "p" && tk.v === "[") {
        next(); skipNL();
        if (is("id", "for")) fail("BCP000", "Loops ([for ...]) are not supported by this lab's Bicep simulator. Declare the items one by one.");
        const items = [];
        for (;;) { skipNL(); if (is("p", "]")) { next(); break; } items.push(P.expr()); if (is("p", ",")) next(); else if (!is("nl") && !is("p", "]")) fail("BCP018", `Expected the "]" character at this location.`); }
        return { k: "arr", items, line: tk.line, col: tk.col };
      }
      fail("BCP009", "Expected a literal value, an array, an object, a parenthesized expression, or a function call at this location.");
    }
    function typeExpr() {
      if (is("id")) { const t = next(); let opt = false; if (is("p", "?")) { next(); opt = true; } return { name: t.v, opt }; }
      if (is("str")) { const allowed = []; do { const s = next(); allowed.push(s.parts.join("")); if (is("p", "|")) next(); else break; } while (is("str")); return { name: "string", union: allowed }; }
      fail("BCP279", "Expected a type at this location. Please specify a valid type expression or one of the following types: \"array\", \"bool\", \"int\", \"object\", \"string\".");
    }
    function endStmt() { if (is("nl") || is("eof")) return; fail("BCP019", "Expected a new line character at this location."); }
    P.file = function () {
      const decls = []; let decos = [];
      for (;;) {
        skipNL(); if (is("eof")) break;
        if (is("p", "@")) { const at = next(); const n = ident("a decorator name"); let a = []; if (is("p", "(")) a = args(); decos.push({ name: n.v, args: a, line: at.line, col: at.col }); continue; }
        const kw = ident("a declaration keyword"); const d = { kind: kw.v, line: kw.line, col: kw.col, decorators: decos }; decos = [];
        if (kw.v === "targetScope") { expect("="); d.value = P.expr(); }
        else if (kw.v === "using") { const s = T[p]; if (s.t !== "str") fail("BCP? ", "Expected a file path string."); next(); d.path = s.parts.join(""); }
        else if (kw.v === "param") { const n = ident("a parameter name"); d.name = n.v; d.nline = n.line; d.ncol = n.col; if (is("p", "=")) { next(); d.value = P.expr(); d.untyped = true; } else { d.type = typeExpr(); if (is("p", "=")) { next(); d.def = P.expr(); } } }
        else if (kw.v === "var") { const n = ident("a variable name"); d.name = n.v; expect("="); d.value = P.expr(); }
        else if (kw.v === "output") { const n = ident("an output name"); d.name = n.v; d.type = typeExpr(); expect("="); d.value = P.expr(); }
        else if (kw.v === "metadata") { ident(); expect("="); P.expr(); continue; }
        else if (kw.v === "resource" || kw.v === "module") {
          const n = ident(kw.v === "resource" ? "a resource symbolic name" : "a module symbolic name"); d.name = n.v;
          const s = T[p]; if (s.t !== "str") fail(kw.v === "resource" ? "BCP068" : "BCP096", kw.v === "resource" ? "Expected a resource type string. Specify a valid resource type of format \"<types>@<apiVersion>\"." : "Expected a module path string. This should be a relative path to another bicep file, e.g. 'myModule.bicep' or '../parent/myModule.bicep'");
          next(); const ts = s.parts.join("");
          if (kw.v === "resource") { const m = ts.match(/^([A-Za-z0-9.]+(?:\/[A-Za-z0-9]+)+)@(\d{4}-\d{2}-\d{2}(?:-preview)?)$/); if (!m) throw perr(s.line, s.col, "BCP029", "The resource type is not valid. Specify a valid resource type of format \"<types>@<apiVersion>\"."); d.rtype = m[1]; d.api = m[2]; d.tline = s.line; d.tcol = s.col; if (is("id", "existing")) { next(); d.existing = true; } }
          else { d.path = ts; d.pline = s.line; d.pcol = s.col; }
          expect("=");
          if (is("id", "if")) { next(); expect("("); d.cond = P.expr(); expect(")"); }
          if (!is("p", "{")) fail("BCP018", `Expected the "{" character at this location.`);
          d.body = P.expr();
        }
        else if (["type", "func", "import", "extension", "provider"].includes(kw.v)) fail("BCP000", `"${kw.v}" declarations are valid Bicep but not supported by this lab's simulator.`, kw);
        else fail("BCP007", "This declaration type is not recognized. Specify a metadata, parameter, variable, resource, or output declaration.", kw);
        decls.push(d); endStmt();
      }
      if (decos.length) fail("BCP147", "Expected a parameter declaration after the decorator.");
      return decls;
    };
    return P;
  }

  // ======================================================================
  // Compile: parse + semantic checks + linter + ARM JSON
  // ======================================================================
  const FUNCS = new Set(["resourceGroup", "subscription", "tenant", "deployment", "environment", "uniqueString", "guid", "newGuid", "utcNow", "toLower", "toUpper", "concat", "take", "skip", "substring", "length", "contains", "replace", "format", "empty", "union", "first", "last", "string", "int", "bool", "json", "split", "join", "trim", "startsWith", "endsWith", "indexOf", "min", "max", "resourceId", "subscriptionResourceId", "tenantResourceId", "extensionResourceId", "reference", "getSecret", "readEnvironmentVariable", "coalesce", "range", "array", "createObject", "items", "base64", "padLeft", "toObject", "loadTextContent"]);
  const DECO_ARGS = { description: 1, allowed: 1, minLength: 1, maxLength: 1, minValue: 1, maxValue: 1, secure: 0, metadata: 1, sys: 0, batchSize: 1 };
  const dirOf = (p) => p.replace(/\/[^/]*$/, "") || "/";
  const joinPath = (W, base, rel) => E.norm(W, rel.startsWith("/") ? rel : dirOf(base) + "/" + rel);
  function walk(e, fn) {
    if (!e || typeof e !== "object") return;
    fn(e);
    if (e.k === "str") e.parts.forEach(x => typeof x === "object" && walk(x, fn));
    else if (e.k === "obj") e.props.forEach(x => walk(x.val, fn));
    else if (e.k === "arr") e.items.forEach(x => walk(x, fn));
    else if (e.k === "call") { if (e.obj) walk(e.obj, fn); e.args.forEach(x => walk(x, fn)); }
    else if (e.k === "mem" || e.k === "nested") walk(e.o, fn);
    else if (e.k === "idx") { walk(e.o, fn); walk(e.i, fn); }
    else if (e.k === "un") walk(e.a, fn);
    else if (e.k === "bin") { walk(e.a, fn); walk(e.b, fn); }
    else if (e.k === "tern") { walk(e.c, fn); walk(e.a, fn); walk(e.b, fn); }
  }
  const declExprs = (d) => [d.value, d.def, d.cond, d.body].concat((d.decorators || []).flatMap(x => x.args)).filter(Boolean);
  const deco = (d, n) => (d.decorators || []).find(x => x.name === n);
  const isLitStr = (e) => e && e.k === "str" && e.parts.length === 1 && typeof e.parts[0] === "string";
  const prop = (obj, key) => obj && obj.k === "obj" ? (obj.props.find(x => x.key === key) || {}).val : undefined;

  A.compile = function compile(W, path, seen) {
    path = E.norm(W, path);
    const src = E.read(W, path);
    const out = { path, errors: [], warnings: [], decls: [], isParams: /\.bicepparam$/.test(path) };
    if (src == null) { out.errors.push({ line: 1, col: 1, code: "BCP091", msg: `An error occurred reading file. Could not find file '${path}'.` }); out.missing = true; return out; }
    out.src = src;
    try { out.decls = parser(lex(src)).file(); } catch (e) { if (e && e.bicep) { out.errors.push(e); return out; } throw e; }
    const D = out.decls, names = {};
    D.forEach(d => { if (!d.name || d.kind === "output") return; if (names[d.name]) out.errors.push({ line: d.line, col: d.col, code: "BCP028", msg: `Identifier "${d.name}" is declared multiple times. Remove or rename the duplicates.` }); names[d.name] = d; });
    out.names = names;
    const ts = D.find(d => d.kind === "targetScope"); out.targetScope = ts && isLitStr(ts.value) ? ts.value.parts[0] : "resourceGroup";
    if (out.isParams) {
      const u = D.find(d => d.kind === "using"); out.using = u ? joinPath(W, path, u.path) : null;
      if (!u) out.errors.push({ line: 1, col: 1, code: "BCP261", msg: "A using declaration must be present in this parameters file." });
    }
    // modules: compile the referenced files
    seen = seen || [path];
    out.modules = {};
    D.filter(d => d.kind === "module").forEach(d => {
      const mp = joinPath(W, path, d.path);
      if (seen.includes(mp)) { out.errors.push({ line: d.pline, col: d.pcol, code: "BCP095", msg: "The file cannot be referenced because it contains a cycle." }); return; }
      const m = compile(W, mp, seen.concat(mp)); out.modules[d.name] = m;
      if (m.missing) out.errors.push({ line: d.pline, col: d.pcol, code: "BCP091", msg: `An error occurred reading file. Could not find file '${mp}'.` });
      else if (m.errors.length) out.errors.push({ line: d.pline, col: d.pcol, code: "BCP104", msg: "The referenced module has errors." });
      else {
        const given = prop(d.body, "params"); const keys = given && given.k === "obj" ? given.props.map(x => x.key) : [];
        const req = m.decls.filter(x => x.kind === "param" && !x.def && !(x.type && x.type.opt)).map(x => x.name).filter(x => !keys.includes(x));
        if (req.length) out.errors.push({ line: (given || d.body).line, col: (given || d.body).col, code: "BCP035", msg: `The specified "object" declaration is missing the following required properties: ${req.map(x => `"${x}"`).join(", ")}.` });
        keys.filter(k => !m.decls.some(x => x.kind === "param" && x.name === k)).forEach(k => { const pp = given.props.find(x => x.key === k); out.errors.push({ line: pp.line, col: pp.col, code: "BCP037", msg: `The property "${k}" is not allowed on objects of type "params". Permissible properties include ${m.decls.filter(x => x.kind === "param").map(x => `"${x.name}"`).join(", ")}.` }); });
      }
    });
    // names that are used
    const used = {}; const locals = new Set();
    D.forEach(d => declExprs(d).forEach(ex => walk(ex, (e) => {
      if (e.k === "id") {
        used[e.n] = (used[e.n] || 0) + 1;
        if (!names[e.n] && !locals.has(e.n) && !["az", "sys"].includes(e.n)) out.errors.push({ line: e.line, col: e.col, code: "BCP057", msg: `The name "${e.n}" does not exist in the current context.` });
      }
      if (e.k === "call" && !e.obj && !FUNCS.has(e.fn)) out.errors.push({ line: e.line, col: e.col, code: "BCP082", msg: `The name "${e.fn}" does not exist in the current context.` });
      if (e.k === "mem" && e.o.k === "mem" && e.o.n === "outputs" && e.o.o.k === "id" && out.modules[e.o.o.n] && !out.modules[e.o.o.n].missing) {
        const m = out.modules[e.o.o.n], outs = m.decls.filter(x => x.kind === "output").map(x => x.name);
        if (!outs.includes(e.n)) out.errors.push({ line: e.line, col: e.col, code: "BCP053", msg: `The type "outputs" does not contain property "${e.n}". Available properties include ${outs.map(x => `"${x}"`).join(", ") || "none"}.` });
      }
      if (e.k === "call" && e.fn === "concat") out.warnings.push({ line: e.line, col: e.col, code: "prefer-interpolation", msg: "Use string interpolation instead of the concat function. [https://aka.ms/bicep/linter/prefer-interpolation]" });
    })));
    if (!out.isParams) {
      // linter
      D.forEach(d => {
        if (d.kind === "param" && !used[d.name]) out.warnings.push({ line: d.nline, col: d.ncol, code: "no-unused-params", msg: `Parameter "${d.name}" is declared but never used. [https://aka.ms/bicep/linter/no-unused-params]` });
        if (d.kind === "var" && !used[d.name]) out.warnings.push({ line: d.line, col: d.col + 4, code: "no-unused-vars", msg: `Variable "${d.name}" is declared but never used. [https://aka.ms/bicep/linter/no-unused-vars]` });
        if (d.kind === "param" && deco(d, "secure") && d.def && !(isLitStr(d.def) && d.def.parts[0] === "") && !(d.def.k === "call" && d.def.fn === "newGuid")) out.warnings.push({ line: d.def.line, col: d.def.col, code: "secure-parameter-default", msg: "Secure parameters should not have hardcoded defaults (except for empty or newGuid()). [https://aka.ms/bicep/linter/secure-parameter-default]" });
        if (d.kind === "output") {
          let secret = /password|secret|connectionstring|accountkey/i.test(d.name) ? `output name '${d.name}' suggests a secret` : null;
          walk(d.value, (e) => { if (e.k === "id" && names[e.n] && names[e.n].kind === "param" && deco(names[e.n], "secure")) secret = `secure parameter '${e.n}'`; if (e.k === "call" && /^list/.test(e.fn)) secret = `function '${e.fn}'`; });
          if (secret) out.warnings.push({ line: d.line, col: d.col, code: "outputs-should-not-contain-secrets", msg: `Outputs should not contain secrets. Found possible secret: ${secret} [https://aka.ms/bicep/linter/outputs-should-not-contain-secrets]` });
        }
        if (d.kind === "resource" && !d.existing) {
          const loc = prop(d.body, "location");
          let lit = isLitStr(loc) ? loc : null;
          if (loc && loc.k === "id" && names[loc.n] && names[loc.n].kind === "var" && isLitStr(names[loc.n].value)) lit = names[loc.n].value;
          if (lit && lc(lit.parts[0]) !== "global") out.warnings.push({ line: loc.line, col: loc.col, code: "no-hardcoded-location", msg: `A resource location should not use a hard-coded string or variable value. Please use a parameter value, an expression, or the string 'global'. Found: '${lit.parts[0]}' [https://aka.ms/bicep/linter/no-hardcoded-location]` });
          if (!prop(d.body, "name")) out.errors.push({ line: d.body.line, col: d.body.col, code: "BCP035", msg: `The specified "resource" declaration is missing the following required properties: "name".` });
          const sc = prop(d.body, "scope");
          if (sc && sc.k === "call" && sc.fn === "resourceGroup" && sc.args.length) out.errors.push({ line: sc.line, col: sc.col, code: "BCP139", msg: "A resource's scope must match the scope of the Bicep file for it to be deployable. You must use modules to deploy resources to a different scope." });
          if (out.targetScope === "subscription" && !/^Microsoft\.Resources\/resourceGroups$/i.test(d.rtype) && !/^Microsoft\.Authorization\//i.test(d.rtype)) out.errors.push({ line: d.tline, col: d.tcol, code: "BCP135", msg: `Scope "subscription" is not valid for this resource type. Permitted scopes: "resourceGroup".` });
        }
      });
      try { out.json = armJson(W, out); } catch (e) { out.json = null; }
    }
    return out;
  };
  A.compileParams = function (W, path) {
    const P = A.compile(W, path); if (P.errors.length) return P;
    const T = A.compile(W, P.using);
    if (T.missing) { P.errors.push({ line: 1, col: 1, code: "BCP091", msg: `An error occurred reading file. Could not find file '${P.using}'.` }); return P; }
    if (T.errors.length) { P.errors = P.errors.concat(T.errors.map(e => Object.assign({ file: T.path }, e))); return P; }
    P.template = T;
    const tp = T.decls.filter(d => d.kind === "param"), given = P.decls.filter(d => d.kind === "param");
    given.forEach(g => {
      const td = tp.find(d => d.name === g.name);
      if (!td) { P.errors.push({ line: g.nline, col: g.ncol, code: "BCP259", msg: `The parameter "${g.name}" is assigned in the params file without being declared in the Bicep file.` }); return; }
      const al = deco(td, "allowed"); const allowed = al ? litArr(al.args[0]) : td.type && td.type.union;
      if (allowed && isLitStr(g.value) && !allowed.includes(g.value.parts[0])) P.errors.push({ line: g.value.line, col: g.value.col, code: "BCP033", msg: `Expected a value of type "${allowed.slice().sort().map(x => `'${x}'`).join(" | ")}" but the provided value is of type "'${g.value.parts[0]}'".` });
      if (td.type && td.type.name === "int" && g.value.k === "str") P.errors.push({ line: g.value.line, col: g.value.col, code: "BCP033", msg: `Expected a value of type "int" but the provided value is of type "'${g.value.parts.join("")}'".` });
    });
    const miss = tp.filter(d => !d.def && !(d.type && d.type.opt) && !given.some(g => g.name === d.name)).map(d => d.name);
    if (miss.length) P.errors.push({ line: 1, col: 1, code: "BCP258", msg: `The following parameters are declared in the Bicep file but are missing an assignment in the params file: ${miss.map(x => `"${x}"`).join(", ")}.` });
    return P;
  };
  function litArr(e) { if (!e || e.k !== "arr") return null; return e.items.map(x => isLitStr(x) ? x.parts[0] : x.k === "num" ? x.v : x.k === "bool" ? x.v : null); }
  const diagText = (c) => c.errors.map(e => `${e.file || c.path}(${e.line},${e.col}) : Error ${e.code}: ${e.msg}`).concat(c.warnings.map(w => `${c.path}(${w.line},${w.col}) : Warning ${w.code}: ${w.msg}`));

  // ---------------- ARM JSON (what az bicep build writes) ----------------
  function armExpr(e, C) {
    const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
    switch (e.k) {
      case "str": { if (e.parts.every(x => typeof x === "string")) return q(e.parts.join("")); let fmt = "", ar = []; e.parts.forEach(x => { if (typeof x === "string") fmt += x.replace(/[{}]/g, "$&$&"); else { fmt += `{${ar.length}}`; ar.push(armExpr(x, C)); } }); return `format(${[q(fmt)].concat(ar).join(", ")})`; }
      case "num": return String(e.v);
      case "bool": return e.v ? "true()" : "false()";
      case "null": return "null()";
      case "id": { const d = C.names[e.n]; if (!d) return e.n; if (d.kind === "param") return `parameters('${e.n}')`; if (d.kind === "var") return `variables('${e.n}')`; if (d.kind === "resource") return resId(d, C); if (d.kind === "module") return `resourceId('Microsoft.Resources/deployments', ${armExpr(prop(d.body, "name") || { k: "str", parts: [d.name] }, C)})`; return e.n; }
      case "mem": {
        const base = e.o.k === "id" && C.names[e.o.n];
        if (base && base.kind === "resource") { if (e.n === "id") return resId(base, C); if (e.n === "name") return armExpr(prop(base.body, "name"), C); if (e.n === "type") return q(base.rtype); if (e.n === "apiVersion") return q(base.api); return `reference(${resId(base, C)}, '${base.api}', 'full').${e.n}`; }
        if (e.o.k === "mem" && e.o.n === "properties" && e.o.o.k === "id" && C.names[e.o.o.n] && C.names[e.o.o.n].kind === "resource") { const r = C.names[e.o.o.n]; return `reference(${resId(r, C)}, '${r.api}').${e.n}`; }
        if (e.o.k === "mem" && e.o.n === "outputs" && e.o.o.k === "id" && C.names[e.o.o.n] && C.names[e.o.o.n].kind === "module") return `reference(${armExpr(e.o.o, C)}, '2022-09-01').outputs.${e.n}.value`;
        return `${armExpr(e.o, C)}.${e.n}`;
      }
      case "idx": return `${armExpr(e.o, C)}[${armExpr(e.i, C)}]`;
      case "call": { const fn = e.fn === "getSecret" ? "reference" : e.fn; return `${fn}(${e.args.map(x => armExpr(x, C)).join(", ")})`; }
      case "un": return e.op === "!" ? `not(${armExpr(e.a, C)})` : `sub(0, ${armExpr(e.a, C)})`;
      case "bin": { const m = { "==": "equals", "!=": "not(equals", "&&": "and", "||": "or", "<": "less", ">": "greater", "<=": "lessOrEquals", ">=": "greaterOrEquals", "+": "add", "-": "sub", "*": "mul", "/": "div", "%": "mod", "??": "coalesce" }[e.op] || "equals"; const s = `${m}(${armExpr(e.a, C)}, ${armExpr(e.b, C)})`; return e.op === "!=" ? s + ")" : s; }
      case "tern": return `if(${armExpr(e.c, C)}, ${armExpr(e.a, C)}, ${armExpr(e.b, C)})`;
      case "obj": return `createObject(${e.props.map(x => `'${x.key}', ${armExpr(x.val, C)}`).join(", ")})`;
      case "arr": return `createArray(${e.items.map(x => armExpr(x, C)).join(", ")})`;
      default: return "null()";
    }
  }
  function resId(d, C) {
    const nm = []; let x = d; while (x) { nm.unshift(armExpr(prop(x.body, "name") || { k: "str", parts: [x.name] }, C)); const par = prop(x.body, "parent"); x = par && par.k === "id" ? C.names[par.n] : null; }
    const sc = prop(d.body, "scope"); const rg = sc && sc.k === "call" && sc.fn === "resourceGroup" && sc.args[0] ? armExpr(sc.args[0], C) + ", " : "";
    return `resourceId(${rg}'${d.rtype}', ${nm.join(", ")})`;
  }
  function jsonVal(e, C) {
    if (!e) return null;
    if (isLitStr(e)) return e.parts[0].startsWith("[") ? "[" + e.parts[0] : e.parts[0];
    if (e.k === "num") return e.v; if (e.k === "bool") return e.v; if (e.k === "null") return null;
    if (e.k === "obj") { const o = {}; e.props.forEach(x => { o[x.key] = jsonVal(x.val, C); }); return o; }
    if (e.k === "arr") return e.items.map(x => jsonVal(x, C));
    return "[" + armExpr(e, C) + "]";
  }
  function armJson(W, c) {
    const C = { names: c.names }, tmpl = { $schema: c.targetScope === "subscription" ? "https://schema.management.azure.com/schemas/2018-05-01/subscriptionDeploymentTemplate.json#" : "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#", contentVersion: "1.0.0.0", metadata: { _generator: { name: "bicep", version: BICEP_VER + ".31351", templateHash: String(fnv(c.src || "") * 4099 % 1e19).padStart(19, "1") } } };
    const ps = c.decls.filter(d => d.kind === "param");
    if (ps.length) { tmpl.parameters = {}; ps.forEach(d => { const t = { type: deco(d, "secure") ? (d.type.name === "object" ? "secureObject" : "securestring") : d.type.name }; if (d.def) t.defaultValue = jsonVal(d.def, C); const al = deco(d, "allowed"); if (al) t.allowedValues = jsonVal(al.args[0], C); else if (d.type.union) t.allowedValues = d.type.union; ["minLength", "maxLength", "minValue", "maxValue"].forEach(k => { const x = deco(d, k); if (x) t[k] = jsonVal(x.args[0], C); }); const ds = deco(d, "description"); if (ds) t.metadata = { description: jsonVal(ds.args[0], C) }; tmpl.parameters[d.name] = t; }); }
    const vs = c.decls.filter(d => d.kind === "var"); if (vs.length) { tmpl.variables = {}; vs.forEach(d => { tmpl.variables[d.name] = jsonVal(d.value, C); }); }
    tmpl.resources = [];
    c.decls.forEach(d => {
      if (d.kind === "resource" && !d.existing) {
        const r = { type: d.rtype, apiVersion: d.api };
        if (d.cond) r.condition = jsonVal(d.cond, C);
        const nm = []; let x = d; while (x) { nm.unshift(prop(x.body, "name")); const par = prop(x.body, "parent"); x = par && par.k === "id" ? C.names[par.n] : null; }
        r.name = nm.length > 1 ? `[format('${nm.map((_, i) => `{${i}}`).join("/")}', ${nm.map(n => isLitStr(n) ? `'${n.parts[0]}'` : armExpr(n, C)).join(", ")})]` : jsonVal(nm[0], C);
        const sc = prop(d.body, "scope"); if (sc && sc.k === "id" && C.names[sc.n] && C.names[sc.n].kind === "resource") r.scope = `[${resId(C.names[sc.n], C)}]`;
        (d.body.props || []).forEach(p => { if (["name", "parent", "scope", "dependsOn"].includes(p.key)) return; r[p.key] = jsonVal(p.val, C); });
        const deps = new Set(); walk(d.body, (e) => { if (e.k === "id" && C.names[e.n] && ["resource", "module"].includes(C.names[e.n].kind) && !C.names[e.n].existing && e.n !== d.name) deps.add("[" + armExpr(e, C) + "]"); });
        if (deps.size) r.dependsOn = [...deps];
        tmpl.resources.push(r);
      }
      if (d.kind === "module") {
        const m = c.modules[d.name]; const sc = prop(d.body, "scope");
        const r = { type: "Microsoft.Resources/deployments", apiVersion: "2022-09-01", name: jsonVal(prop(d.body, "name") || { k: "str", parts: [d.name] }, C) };
        if (d.cond) r.condition = jsonVal(d.cond, C);
        if (sc && sc.k === "call" && sc.fn === "resourceGroup" && sc.args[0]) r.resourceGroup = jsonVal(sc.args[0], C);
        else if (sc && sc.k === "id") r.resourceGroup = jsonVal(prop(C.names[sc.n].body, "name"), C);
        const given = prop(d.body, "params"); const pv = {}; (given && given.props || []).forEach(x => { pv[x.key] = { value: jsonVal(x.val, C) }; });
        r.properties = { expressionEvaluationOptions: { scope: "inner" }, mode: "Incremental", parameters: pv, template: m && m.json ? JSON.parse(m.json) : {} };
        tmpl.resources.push(r);
      }
    });
    const os = c.decls.filter(d => d.kind === "output"); if (os.length) { tmpl.outputs = {}; os.forEach(d => { tmpl.outputs[d.name] = { type: d.type.name, value: jsonVal(d.value, C) }; }); }
    return J(tmpl) + "\n";
  }
  // line / column of a parameter inside the generated main.json (for InvalidTemplate errors)
  function jsonPos(c, pname, key) {
    const lines = (c.json || "").split("\n"); let inP = false;
    for (let i = 0; i < lines.length; i++) {
      if (/^  "parameters": \{/.test(lines[i])) inP = true;
      if (inP && lines[i].startsWith(`    "${pname}": {`)) {
        if (!key) return { line: i + 1, col: 4 + pname.length + 5 };
        for (let j = i + 1; j < lines.length && !/^    \}/.test(lines[j]); j++) if (lines[j].includes(`"${key}"`)) return { line: j + 1, col: lines[j].indexOf(":") + 2 };
        return { line: i + 1, col: 4 + pname.length + 5 };
      }
    }
    return { line: 1, col: 1 };
  }

  // ======================================================================
  // ARM: the world
  // ======================================================================
  A.init = function (W, o) {
    o = o || {};
    W.arm = { loggedIn: o.loggedIn !== false, user: o.user || "dev@contoso.com", sub: { id: SUB, name: o.subName || "sub-shop-nonprod", tenant: TENANT }, subs: [{ id: SUB, name: o.subName || "sub-shop-nonprod" }].concat(o.extraSubs || []), defaults: {}, groups: {}, res: {}, deps: [], locks: [], ras: [], secrets: {}, taken: (o.taken || []).map(lc), builds: {}, log: [], whatifs: [], fails: [], env: o.env || {} };
    return W.arm;
  };
  const rgId = (rg) => `/subscriptions/${SUB}/resourceGroups/${rg}`;
  A.rgId = rgId; A.SUB = SUB;
  A.addGroup = function (W, name, location, tags) { W.arm.groups[lc(name)] = { name, location: location || "westeurope", tags: tags || null }; return W.arm.groups[lc(name)]; };
  const group = (W, name) => W.arm.groups[lc(name)] || null;
  function makeId(rg, type, fullName) {
    if (/^Microsoft\.Resources\/resourceGroups$/i.test(type)) return rgId(fullName);
    const parts = type.split("/"), ns = parts[0], types = parts.slice(1), names = String(fullName).split("/");
    let id = `${rgId(rg)}/providers/${ns}`; types.forEach((t, i) => { id += `/${t}/${names[i] || ""}`; }); return id;
  }
  A.makeId = makeId;
  const getRes = (W, id) => W.arm.res[lc(id)] || null;
  function runtimeFor(type, name, cfg, id, rg) {
    const t = lc(type), short = String(name).split("/").pop(), rt = { provisioningState: "Succeeded" };
    if (t === "microsoft.storage/storageaccounts") Object.assign(rt, { primaryEndpoints: { blob: `https://${short}.blob.core.windows.net/`, dfs: `https://${short}.dfs.core.windows.net/`, file: `https://${short}.file.core.windows.net/`, queue: `https://${short}.queue.core.windows.net/`, table: `https://${short}.table.core.windows.net/`, web: `https://${short}.z6.web.core.windows.net/` }, primaryLocation: cfg.location, statusOfPrimary: "available" });
    if (t === "microsoft.keyvault/vaults") Object.assign(rt, { vaultUri: `https://${short}.vault.azure.net/` });
    if (t === "microsoft.web/sites") Object.assign(rt, { defaultHostName: `${short}.azurewebsites.net`, state: "Running" });
    if (t === "microsoft.sql/servers") Object.assign(rt, { fullyQualifiedDomainName: `${short}.database.windows.net`, state: "Ready" });
    if (t === "microsoft.sql/servers/databases") Object.assign(rt, { status: "Online", databaseId: A.guid(id) });
    return rt;
  }
  function identityFor(cfg, id, prev) { if (!cfg.identity || !/SystemAssigned/i.test(cfg.identity.type || "")) return null; return Object.assign({}, cfg.identity, { principalId: (prev && prev.principalId) || A.guid("principal", lc(id)), tenantId: TENANT }); }
  // put a resource straight into the world (lab setup); cfg = {location, sku, kind, tags, identity, properties}
  A.put = function (W, rg, type, name, cfg, api) {
    const id = makeId(rg, type, name), prev = getRes(W, id);
    const r = { id, name, type, rg, apiVersion: api || "2023-05-01", cfg: E.clone(cfg || {}) };
    r.runtime = Object.assign(runtimeFor(type, name, r.cfg, id, rg), prev ? { } : {});
    r.identity = identityFor(r.cfg, id, prev && prev.identity);
    W.arm.res[lc(id)] = r;
    if (lc(type) === "microsoft.web/sites") siteStart(W, r);
    return r;
  };
  A.secret = (W, vault, name, value) => { (W.arm.secrets[lc(vault)] = W.arm.secrets[lc(vault)] || {})[name] = value; };
  const SENSITIVE = /password|secret|connectionstring/i;
  function view(r) { // what GET returns (az resource show)
    const p = Object.assign({}, scrub(r.cfg.properties || {}), r.runtime || {});
    const o = { id: r.id, identity: r.identity || null, kind: r.cfg.kind || null, location: r.cfg.location, name: r.name, properties: p, resourceGroup: r.rg, sku: r.cfg.sku || null, tags: r.cfg.tags || null, type: r.type };
    return o;
  }
  function scrub(o) { if (Array.isArray(o)) return o.map(scrub); if (!o || typeof o !== "object") return o; const n = {}; Object.keys(o).forEach(k => { if (SENSITIVE.test(k)) return; n[k] = scrub(o[k]); }); return n; }
  const isChildOf = (id, parent) => lc(id).startsWith(lc(parent) + "/");
  function lockOn(W, id) { return W.arm.locks.find(l => lc(id) === lc(l.scope) || isChildOf(id, l.scope)) || null; }
  A.lockOn = lockOn;

  // ---------------- App Service: Key Vault references are resolved when the site starts ----------------
  function hasKvRole(W, principalId, vault) { return W.arm.ras.some(ra => ra.principalId === principalId && KV_READ_ROLES.some(x => lc(ra.roleDefinitionId).endsWith(x)) && (lc(vault.id) === lc(ra.scope) || isChildOf(vault.id, ra.scope) || lc(ra.scope) === lc(`/subscriptions/${SUB}`))); }
  function siteStart(W, site) {
    const st = (((site.cfg.properties || {}).siteConfig || {}).appSettings || []);
    const res = {};
    st.forEach(s => {
      const m = String(s.value).match(/^@Microsoft\.KeyVault\((.*)\)$/); if (!m) { res[s.name] = { value: s.value }; return; }
      const kv = {}; m[1].split(";").forEach(x => { const i = x.indexOf("="); if (i > 0) kv[x.slice(0, i).trim()] = x.slice(i + 1).trim(); });
      let vaultName = kv.VaultName, secName = kv.SecretName; if (kv.SecretUri) { const u = kv.SecretUri.match(/^https:\/\/([^.]+)\.vault\.azure\.net\/secrets\/([^/]+)/); if (u) { vaultName = u[1]; secName = u[2]; } }
      const vault = Object.values(W.arm.res).find(r => lc(r.type) === "microsoft.keyvault/vaults" && lc(r.name) === lc(vaultName));
      if (!vault) { res[s.name] = { ref: true, status: "VaultNotFound" }; return; }
      if (!site.identity) { res[s.name] = { ref: true, status: "MSINotEnabled" }; return; }
      if (!hasKvRole(W, site.identity.principalId, vault)) { res[s.name] = { ref: true, status: "AccessToKeyVaultDenied" }; return; }
      const sec = (W.arm.secrets[lc(vaultName)] || {})[secName]; if (sec == null) { res[s.name] = { ref: true, status: "SecretNotFound" }; return; }
      res[s.name] = { ref: true, status: "Resolved", value: sec };
    });
    site.runtime.settings = res; site.runtime.startedAt = W.now;
  }
  A.siteStart = siteStart;
  function siteHealth(W, site) {
    const s = site.runtime.settings || {}; const bad = Object.entries(s).filter(([, v]) => v.ref && v.status !== "Resolved");
    if (site.runtime.state === "Stopped") return { status: 403, body: "Error 403 - This web app is stopped." };
    if (bad.length) return { status: 500, body: JSON.stringify({ status: "unhealthy", checks: Object.fromEntries(bad.map(([k, v]) => [k, `Key Vault reference was not resolved (${v.status}); the app got the literal '@Microsoft.KeyVault(...)' string`])) }) };
    const missing = Object.entries(s).filter(([, v]) => !v.ref && (v.value == null || v.value === "")).map(([k]) => k);
    if (missing.length) return { status: 500, body: JSON.stringify({ status: "unhealthy", missing }) };
    return { status: 200, body: JSON.stringify({ status: "ok", storage: (s.STORAGE_URL || {}).value || null, db: s.DB_PASSWORD ? "connected" : "n/a" }) };
  }
  E.conns.push(function (W, from, host, port, req) {
    if (!W.arm) return;
    const m = String(host).match(/^([a-z0-9-]+)\.azurewebsites\.net$/i); if (!m) return;
    const site = Object.values(W.arm.res).find(r => lc(r.type) === "microsoft.web/sites" && lc(r.name) === lc(m[1]));
    if (!site) return { err: "dns", msg: "NXDOMAIN" };
    const h = siteHealth(W, site);
    if (req.path === "/" || req.path === "") return { status: h.status === 200 ? 200 : h.status, body: h.status === 200 ? `orders-api is running` : h.body, headers: { "content-type": "text/plain" } };
    return { status: h.status, body: h.body, headers: { "content-type": "application/json" } };
  });

  // ======================================================================
  // Evaluate a template: params -> plan (desired resources), nested deployments, outputs
  // ======================================================================
  class DeployError { constructor(code, msg, extra) { this.code = code; this.msg = msg; Object.assign(this, extra || {}); } }
  function evalCtx(W, c, o) { return { W, c, rg: o.rg || null, scope: o.scope, params: {}, vars: {}, res: {}, mods: {}, busy: {}, root: o.root, depName: o.depName, location: o.location }; }
  function fnCall(e, X) {
    const a = e.args.map(x => ev(x, X)), W = X.W;
    if (e.obj && e.obj.k === "id" && (e.obj.n === "az" || e.obj.n === "sys") && !X.c.names[e.obj.n]) {
      if (e.obj.n === "az" && e.fn === "getSecret") return { __kvRef: { sub: a[0], rg: a[1], vault: a[2], secret: a[3], vaultId: makeId(a[1], "Microsoft.KeyVault/vaults", a[2]) } };
      return fnCall({ k: "call", fn: e.fn, args: e.args }, X);
    }
    if (e.obj) {
      const o = ev(e.obj, X);
      if (e.fn === "getSecret" && e.obj.k === "id") { if (!o || !o.__vault) throw new DeployError("InvalidTemplate", "getSecret() is only valid on a Microsoft.KeyVault/vaults resource"); return { __kvRef: { vaultId: o.id, vault: o.name, rg: o.__rg, secret: a[0] } }; }
      throw new DeployError("InvalidTemplate", `Unsupported function '${e.fn}'.`);
    }
    const s = (x) => String(x == null ? "" : x);
    switch (e.fn) {
      case "resourceGroup": { if (a[0] != null) { const g = group(W, a[0]); return { __scopeRg: a[0], id: rgId(a[0]), name: a[0], location: g ? g.location : null, type: "Microsoft.Resources/resourceGroups" }; } if (!X.rg) throw new DeployError("InvalidTemplate", "The template function 'RESOURCEGROUP' is not expected at this location."); const g = group(W, X.rg) || (X.root.plan.find(p => p.isRg && lc(p.name) === lc(X.rg)) || { cfg: {} }).cfg; return { __scopeRg: X.rg, id: rgId(X.rg), name: X.rg, location: g.location, type: "Microsoft.Resources/resourceGroups", properties: { provisioningState: "Succeeded" } }; }
      case "subscription": return { id: `/subscriptions/${SUB}`, subscriptionId: SUB, tenantId: TENANT, displayName: W.arm.sub.name };
      case "tenant": return { tenantId: TENANT };
      case "deployment": return { name: X.depName, location: X.location || null };
      case "environment": return { name: "AzureCloud", suffixes: { storage: "core.windows.net", sqlServerHostname: ".database.windows.net", keyvaultDns: ".vault.azure.net" } };
      case "uniqueString": return A.uniqueString(...a);
      case "guid": return A.guid(...a);
      case "newGuid": return A.guid("new", W.now, Math.floor(W.rand() * 1e9));
      case "utcNow": return E.iso(W).replace(/[-:]/g, "").replace(/\.\d+/, "");
      case "toLower": return s(a[0]).toLowerCase();
      case "toUpper": return s(a[0]).toUpperCase();
      case "concat": return Array.isArray(a[0]) ? [].concat(...a) : a.map(s).join("");
      case "take": return Array.isArray(a[0]) ? a[0].slice(0, a[1]) : s(a[0]).slice(0, a[1]);
      case "skip": return Array.isArray(a[0]) ? a[0].slice(a[1]) : s(a[0]).slice(a[1]);
      case "substring": return s(a[0]).substr(a[1], a[2] == null ? undefined : a[2]);
      case "length": return Array.isArray(a[0]) || typeof a[0] === "string" ? a[0].length : Object.keys(a[0] || {}).length;
      case "contains": return Array.isArray(a[0]) ? a[0].includes(a[1]) : typeof a[0] === "string" ? a[0].includes(a[1]) : !!(a[0] && a[1] in a[0]);
      case "replace": return s(a[0]).split(a[1]).join(a[2]);
      case "format": return s(a[0]).replace(/\{(\d+)\}/g, (_, i) => s(a[+i + 1]));
      case "empty": return a[0] == null || a[0] === "" || (Array.isArray(a[0]) && !a[0].length) || (typeof a[0] === "object" && !Object.keys(a[0]).length);
      case "union": return Array.isArray(a[0]) ? [...new Set([].concat(...a))] : Object.assign({}, ...a);
      case "first": return Array.isArray(a[0]) ? a[0][0] : s(a[0])[0];
      case "last": return Array.isArray(a[0]) ? a[0][a[0].length - 1] : s(a[0]).slice(-1);
      case "string": return typeof a[0] === "object" ? JSON.stringify(a[0]) : s(a[0]);
      case "int": return parseInt(a[0], 10);
      case "bool": return a[0] === true || lc(a[0]) === "true";
      case "json": return JSON.parse(a[0]);
      case "split": return s(a[0]).split(a[1]);
      case "join": return (a[0] || []).join(a[1]);
      case "trim": return s(a[0]).trim();
      case "startsWith": return lc(a[0]).startsWith(lc(a[1]));
      case "endsWith": return lc(a[0]).endsWith(lc(a[1]));
      case "indexOf": return lc(a[0]).indexOf(lc(a[1]));
      case "min": return Math.min(...(Array.isArray(a[0]) ? a[0] : a));
      case "max": return Math.max(...(Array.isArray(a[0]) ? a[0] : a));
      case "coalesce": return a.find(x => x != null);
      case "range": return Array.from({ length: a[1] }, (_, i) => a[0] + i);
      case "array": return Array.isArray(a[0]) ? a[0] : [a[0]];
      case "base64": return E.b64(s(a[0]));
      case "padLeft": return s(a[0]).padStart(a[1], a[2] || " ");
      case "resourceId": { if (a.length >= 3 && !String(a[0]).includes("/")) return makeId(a[0], a[1], a.slice(2).join("/")); return makeId(X.rg, a[0], a.slice(1).join("/")); }
      case "subscriptionResourceId": return `/subscriptions/${SUB}/providers/${a[0]}/${a.slice(1).join("/")}`;
      case "tenantResourceId": return `/providers/${a[0]}/${a.slice(1).join("/")}`;
      case "extensionResourceId": return `${a[0]}/providers/${a[1]}/${a.slice(2).join("/")}`;
      case "readEnvironmentVariable": { const h = E.host(W); const env = Object.assign({}, W.arm.env, (h && h.env) || {}); if (env[a[0]] != null) return env[a[0]]; if (a.length > 1) return a[1]; throw new DeployError("BCP338", `Failed to evaluate parameter "${a[0]}": Environment variable "${a[0]}" does not exist, and no default value set.`); }
      case "loadTextContent": { const t = E.read(W, joinPath(W, X.c.path, a[0])); if (t == null) throw new DeployError("BCP091", `An error occurred reading file. Could not find file '${a[0]}'.`); return t; }
      default: throw new DeployError("InvalidTemplate", `The template function '${e.fn}' is not supported by this simulator.`);
    }
  }
  function ev(e, X) {
    switch (e.k) {
      case "str": return e.parts.map(x => typeof x === "string" ? x : (v => v != null && typeof v === "object" ? JSON.stringify(v) : String(v))(ev(x, X))).join("");
      case "num": return e.v; case "bool": return e.v; case "null": return null;
      case "obj": { const o = {}; e.props.forEach(x => { o[x.key] = ev(x.val, X); }); return o; }
      case "arr": return e.items.map(x => ev(x, X));
      case "id": return lookup(e.n, X, e);
      case "call": return fnCall(e, X);
      case "mem": { const o = ev(e.o, X); if (o == null) throw new DeployError("InvalidTemplate", `The language expression property '${e.n}' can't be evaluated.`); if (o.__missing && !["id", "name", "type"].includes(e.n)) throw new DeployError("ResourceNotFound", `The Resource '${o.__type}/${o.name}' under resource group '${o.__rg}' was not found. For more details please go to https://aka.ms/ARMResourceNotFoundFix`); const v = o[e.n]; if (v === undefined && o.__res) throw new DeployError("InvalidTemplate", `The language expression property '${e.n}' doesn't exist, available properties are '${Object.keys(o).filter(k => !k.startsWith("__")).join(", ")}'.`); return v === undefined ? null : v; }
      case "nested": throw new DeployError("InvalidTemplate", "The '::' accessor is not supported by this simulator: declare the child with parent: instead.");
      case "idx": { const o = ev(e.o, X), i = ev(e.i, X); if (o == null) return null; const v = o[i]; if (v === undefined) throw new DeployError("InvalidTemplate", `The language expression property '${i}' doesn't exist, available properties are '${Object.keys(o).join(", ")}'.`); return v; }
      case "un": { const v = ev(e.a, X); return e.op === "!" ? !v : -v; }
      case "bin": {
        if (e.op === "&&") return ev(e.a, X) && ev(e.b, X); if (e.op === "||") return ev(e.a, X) || ev(e.b, X); if (e.op === "??") { const v = ev(e.a, X); return v != null ? v : ev(e.b, X); }
        const a = ev(e.a, X), b = ev(e.b, X);
        switch (e.op) { case "==": return a === b; case "!=": return a !== b; case "=~": return lc(a) === lc(b); case "!~": return lc(a) !== lc(b); case "<": return a < b; case ">": return a > b; case "<=": return a <= b; case ">=": return a >= b; case "+": return a + b; case "-": return a - b; case "*": return a * b; case "/": return Math.floor(a / b); case "%": return a % b; }
        return null;
      }
      case "tern": return ev(e.c, X) ? ev(e.a, X) : ev(e.b, X);
    }
    return null;
  }
  function lookup(n, X, e) {
    if (n in X.params) return X.params[n];
    const d = X.c.names[n];
    if (!d) throw new DeployError("InvalidTemplate", `The name "${n}" does not exist in the current context.`);
    if (d.kind === "var") { if (!(n in X.vars)) { if (X.busy[n]) throw new DeployError("InvalidTemplate", `Circular dependency detected on variable '${n}'.`); X.busy[n] = 1; X.vars[n] = ev(d.value, X); X.busy[n] = 0; } return X.vars[n]; }
    if (d.kind === "resource") return evalRes(d, X);
    if (d.kind === "module") return evalMod(d, X);
    if (d.kind === "param") return X.params[n];
    throw new DeployError("InvalidTemplate", `The name "${n}" does not exist in the current context.`);
  }
  function evalRes(d, X) {
    if (X.res[d.name]) return X.res[d.name];
    if (X.busy["r:" + d.name]) throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'Circular dependency detected on resource: '${d.name}'.'`);
    X.busy["r:" + d.name] = 1;
    const W = X.W, body = d.body;
    const parE = prop(body, "parent"), scE = prop(body, "scope");
    const parent = parE ? ev(parE, X) : null;
    let rg = X.rg, extScope = null;
    if (scE) { const sc = ev(scE, X); if (sc && sc.__scopeRg && lc(sc.type) === "microsoft.resources/resourcegroups") rg = sc.__scopeRg; else if (sc && sc.__res) extScope = sc; }
    if (parent && parent.__rg) rg = parent.__rg;
    const name = ev(prop(body, "name"), X);
    const fullName = parent ? `${parent.__fullName}/${name}` : name;
    const isRg = /^Microsoft\.Resources\/resourceGroups$/i.test(d.rtype);
    const id = extScope ? `${extScope.id}/providers/${d.rtype}/${name}` : makeId(rg, d.rtype, fullName);
    const cond = d.cond ? !!ev(d.cond, X) : true;
    const cfg = {};
    (body.props || []).forEach(p => { if (["name", "parent", "scope", "dependsOn"].includes(p.key)) return; cfg[p.key] = ev(p.val, X); });
    let val;
    if (d.existing) {
      let st = isRg ? group(W, name) : getRes(W, id);
      if (!st && lc(d.rtype) === "microsoft.network/virtualnetworks/subnets" && parent) { const vn = getRes(W, parent.id); const sn = vn && ((vn.cfg.properties || {}).subnets || []).find(s => lc(s.name) === lc(name)); if (sn) st = { id, name: fullName, type: d.rtype, cfg: { properties: sn.properties }, runtime: {} }; }
      if (!st) val = { __missing: true, __res: true, __type: d.rtype, __rg: rg, id, name };
      else if (isRg) val = { __res: true, __scopeRg: name, id: rgId(name), name, location: st.location, type: d.rtype };
      else val = Object.assign({ __res: true, __rg: rg, __fullName: fullName, __vault: lc(d.rtype) === "microsoft.keyvault/vaults" }, view(st), { name, id });
    } else {
      const prev = isRg ? null : getRes(W, id);
      const rt = isRg ? {} : prev ? prev.runtime : runtimeFor(d.rtype, fullName, cfg, id, rg);
      const idt = identityFor(cfg, id, prev && prev.identity);
      val = Object.assign({ __res: true, __rg: rg, __fullName: fullName, __vault: lc(d.rtype) === "microsoft.keyvault/vaults" }, { id, name, type: d.rtype, apiVersion: d.api, location: cfg.location, sku: cfg.sku || null, kind: cfg.kind || null, tags: cfg.tags || null, properties: Object.assign({}, cfg.properties || {}, rt), identity: idt });
      if (isRg) val.__scopeRg = name;
      if (cond) X.root.plan.push({ rg: isRg ? null : rg, id, name: fullName, type: d.rtype, api: d.api, cfg, isRg, ext: !!extScope, sym: d.name, file: X.c.path, line: d.line });
    }
    X.res[d.name] = val; X.busy["r:" + d.name] = 0;
    return val;
  }
  function evalMod(d, X) {
    if (X.mods[d.name]) return X.mods[d.name];
    const W = X.W, body = d.body, m = X.c.modules[d.name];
    const cond = d.cond ? !!ev(d.cond, X) : true;
    const scE = prop(body, "scope"); let rg = X.rg;
    if (scE) { const sc = ev(scE, X); if (sc && sc.__scopeRg) rg = sc.__scopeRg; }
    const name = prop(body, "name") ? ev(prop(body, "name"), X) : `${d.name}-${A.uniqueString(X.depName || "", d.name).slice(0, 7)}`;
    const given = prop(body, "params") ? ev(prop(body, "params"), X) : {};
    if (!cond) { X.mods[d.name] = { outputs: {} }; return X.mods[d.name]; }
    if (!rg && m.targetScope === "resourceGroup") throw new DeployError("InvalidTemplate", `Module '${d.name}' needs a resource group scope: add scope: resourceGroup('name') or scope: rgSymbol.`);
    const Y = evalCtx(W, m, { rg, scope: m.targetScope, root: X.root, depName: name, location: X.location });
    resolveParams(Y, m, given, true);
    X.root.nested.push({ name, rg, file: m.path, params: Y.params, secure: Y.secure });
    const outs = evalAll(Y);
    X.mods[d.name] = { __res: true, name, outputs: Object.fromEntries(Object.entries(outs).map(([k, v]) => [k, v.value])) };
    X.root.nestedOut[name + "|" + rg] = outs;
    return X.mods[d.name];
  }
  function evalAll(X) {
    X.c.decls.forEach(d => { if (d.kind === "resource") evalRes(d, X); if (d.kind === "module") evalMod(d, X); if (d.kind === "var") lookup(d.name, X); });
    const outs = {}; X.c.decls.filter(d => d.kind === "output").forEach(d => { outs[d.name] = { type: d.type.name === "string" ? "String" : d.type.name === "int" ? "Int" : d.type.name === "bool" ? "Bool" : d.type.name === "array" ? "Array" : "Object", value: ev(d.value, X) }; });
    return outs;
  }
  // param values: given (raw or {__kvRef}) -> X.params, with ARM's validation errors
  function resolveParams(X, c, given, isModule) {
    const W = X.W; X.secure = {};
    c.decls.filter(d => d.kind === "param").forEach(d => {
      let v;
      if (Object.prototype.hasOwnProperty.call(given, d.name)) v = given[d.name];
      else if (d.def) v = ev(d.def, X);
      else if (d.type.opt) v = null;
      else { const pos = jsonPos(c, d.name); throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'The value for the template parameter '${d.name}' at line '${pos.line}' and column '${pos.col}' is not provided. Please see https://aka.ms/arm-create-parameter-file for usage details.'.`, { info: { lineNumber: pos.line, linePosition: pos.col, path: `properties.template.parameters.${d.name}` } }); }
      if (v && v.__kvRef) v = kvResolve(W, v.__kvRef, d.name);
      const t = d.type.name;
      if (t === "int" && typeof v === "string" && /^-?\d+$/.test(v)) v = parseInt(v, 10);
      if (t === "bool" && typeof v === "string") v = lc(v) === "true";
      if ((t === "object" || t === "array") && typeof v === "string") { try { v = JSON.parse(v); } catch (e) { /* keep */ } }
      if (t === "int" && typeof v !== "number" && v != null) throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'Template parameter JToken type is not valid. Expected 'Integer'. Actual 'String'. Please see https://aka.ms/arm-create-parameter-file for usage details.'.`, { info: Object.assign(jsonPos(c, d.name), { path: `properties.template.parameters.${d.name}` }) });
      const al = deco(d, "allowed"); const allowed = al ? ev(al.args[0], X) : d.type.union;
      if (allowed && v != null && !allowed.includes(v)) { const pos = jsonPos(c, d.name, "allowedValues"); throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'The provided value '${v}' for the template parameter '${d.name}' is not valid. Expected a value from the allowed values '${JSON.stringify(allowed)}'.'.`, { info: { lineNumber: pos.line, linePosition: pos.col, path: `properties.template.parameters.${d.name}.allowedValues` } }); }
      const mn = deco(d, "minLength"), mx = deco(d, "maxLength");
      if (mn && v != null && String(v).length < ev(mn.args[0], X)) { const pos = jsonPos(c, d.name, "minLength"); throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'The provided value for the template parameter '${d.name}' is not valid. Length of the value should be greater than or equal to '${ev(mn.args[0], X)}'.'.`, { info: { lineNumber: pos.line, linePosition: pos.col, path: `properties.template.parameters.${d.name}.minLength` } }); }
      if (mx && v != null && String(v).length > ev(mx.args[0], X)) { const pos = jsonPos(c, d.name, "maxLength"); throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'The provided value for the template parameter '${d.name}' is not valid. Length of the value should be less than or equal to '${ev(mx.args[0], X)}'.'.`, { info: { lineNumber: pos.line, linePosition: pos.col, path: `properties.template.parameters.${d.name}.maxLength` } }); }
      X.params[d.name] = v; if (deco(d, "secure")) X.secure[d.name] = true;
    });
    Object.keys(given).forEach(k => { if (!c.decls.some(d => d.kind === "param" && d.name === k)) throw new DeployError("InvalidTemplate", `Deployment template validation failed: 'The template parameters '${k}' in the parameters file are not valid; they are not present in the original template and can therefore not be provided at deployment time. The only supported parameters for this template are '${c.decls.filter(d => d.kind === "param").map(d => d.name).join(", ")}'. Please see https://aka.ms/arm-pass-parameter-values for usage details.'.`); });
  }
  function kvResolve(W, ref, pname) {
    const vault = getRes(W, ref.vaultId) || Object.values(W.arm.res).find(r => lc(r.type) === "microsoft.keyvault/vaults" && lc(r.name) === lc(ref.vault));
    if (!vault) throw new DeployError("KeyVaultParameterReferenceNotFound", `The specified KeyVault '${ref.vaultId}' could not be found. Please see https://aka.ms/arm-keyvault for usage details.`);
    if (!((vault.cfg.properties || {}).enabledForTemplateDeployment)) throw new DeployError("KeyVaultParameterReferenceSecretRetrieveFailed", `Unable to retrieve secret '${ref.secret}' from key vault '${vault.id}' for parameter '${pname}': the key vault is not enabled for template deployment (properties.enabledForTemplateDeployment is false). Please see https://aka.ms/arm-keyvault for usage details.`);
    const s = (W.arm.secrets[lc(vault.name)] || {})[ref.secret];
    if (s == null) throw new DeployError("KeyVaultParameterReferenceSecretRetrieveFailed", `The secret of KeyVault parameter '${pname}' cannot be found. Please see https://aka.ms/arm-keyvault for usage details. (SecretNotFound: A secret with (name/id) ${ref.secret} was not found in this key vault.)`);
    return s;
  }

  // ---------------- preflight checks (validate, what-if and create all run them) ----------------
  function preflight(W, plan) {
    const errs = [];
    plan.forEach(it => {
      const t = lc(it.type), short = String(it.name).split("/").pop();
      if (t === "microsoft.storage/storageaccounts" && !/^[a-z0-9]{3,24}$/.test(short)) errs.push({ code: "AccountNameInvalid", message: `${short} is not a valid storage account name. Storage account name must be between 3 and 24 characters in length and use numbers and lower-case letters only.` });
      if (t === "microsoft.keyvault/vaults" && !/^[a-zA-Z][a-zA-Z0-9-]{1,22}[a-zA-Z0-9]$/.test(short)) errs.push({ code: "VaultNameNotValid", message: `The vault name '${short}' is invalid. A vault's name must be between 3-24 alphanumeric characters. The name must begin with a letter, end with a letter or digit, and not contain consecutive hyphens.` });
      if (it.cfg.location && !LOCS.includes(lc(it.cfg.location).replace(/\s/g, "")) && lc(it.cfg.location) !== "global") errs.push({ code: "LocationNotAvailableForResourceType", message: `The provided location '${it.cfg.location}' is not available for resource type '${it.type}'. List of available regions for the resource type is '${LOCS.join(",")}'.` });
      if (!it.isRg && it.rg && !group(W, it.rg) && !plan.some(p => p.isRg && lc(p.name) === lc(it.rg))) errs.push({ code: "ResourceGroupNotFound", message: `Resource group '${it.rg}' could not be found.` });
    });
    return errs;
  }

  // ---------------- what-if ----------------
  const fmtV = (v) => typeof v === "string" ? JSON.stringify(v) : v === null ? "null" : Array.isArray(v) ? "[]" : typeof v === "object" ? "{}" : String(v);
  function flat(o, pre, out) { out = out || {}; Object.keys(o || {}).forEach(k => { const v = o[k], p = pre ? pre + "." + k : k; if (v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) flat(v, p, out); else out[p] = v; }); return out; }
  const cmpCfg = (cfg) => { const c = scrub(cfg); const o = {}; ["location", "sku", "kind", "tags", "properties"].forEach(k => { if (c[k] != null) o[k] = c[k]; }); if (c.identity) o.identity = { type: c.identity.type }; return o; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (typeof a === "string" && typeof b === "string" && lc(a).replace(/\s/g, "") === lc(b).replace(/\s/g, ""));
  function diffProps(cur, des, ind) {
    const lines = [], fc = flat(cur), fd = flat(des);
    const keys = Object.keys(fd).filter(k => !(k in fc) || !same(fc[k], fd[k]));
    const w = Math.max(0, ...keys.map(k => k.length + 1));
    keys.forEach(k => {
      const sp = " ".repeat(ind);
      if (!(k in fc) || fc[k] == null) { lines.push(`${sp}+ ${E.pad(k + ":", w + 1)}${fmtV(fd[k])}`); return; }
      if (Array.isArray(fd[k]) && Array.isArray(fc[k])) {
        lines.push(`${sp}~ ${k}: [`);
        const n = Math.max(fd[k].length, fc[k].length);
        for (let i = 0; i < n; i++) {
          const a = fc[k][i], b = fd[k][i];
          if (a === undefined) { lines.push(`${sp}  + ${i}:`, ""); lines.push(...block(b, ind + 6)); lines.push(""); }
          else if (b === undefined) { lines.push(`${sp}  - ${i}:`, ""); lines.push(...block(a, ind + 6)); lines.push(""); }
          else if (!same(a, b)) { if (a && typeof a === "object") { lines.push(`${sp}  ~ ${i}:`); lines.push(...diffProps(a, b, ind + 6)); } else lines.push(`${sp}  - ${i}: ${fmtV(a)}`, `${sp}  + ${i}: ${fmtV(b)}`); }
        }
        lines.push(`${sp}  ]`); return;
      }
      lines.push(`${sp}~ ${E.pad(k + ":", w + 1)}${fmtV(fc[k])} => ${fmtV(fd[k])}`);
    });
    return lines;
  }
  function block(o, ind) { if (o == null || typeof o !== "object") return [" ".repeat(ind) + fmtV(o)]; const f = flat(o), w = Math.max(...Object.keys(f).map(k => k.length + 1)); return Object.keys(f).sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1).map(k => " ".repeat(ind) + E.pad(k + ":", w + 1) + (Array.isArray(f[k]) ? JSON.stringify(f[k]) : fmtV(f[k]))); }
  function displayType(it) { if (it.ext) return it.id.replace(/^\/subscriptions\/[^/]+(\/resourceGroups\/[^/]+)?\/providers\//i, ""); const parts = it.type.split("/"), names = String(it.name).split("/"); let s = parts[0]; parts.slice(1).forEach((t, i) => { s += `/${t}/${names[i]}`; }); return s; }
  function computeChanges(W, plan, scopeRg, mode, scopeKind) {
    // returns [{scope, items:[{op, it|res, lines}]}]
    const scopes = {}, order = [];
    const S = (k) => { if (!scopes[k]) { scopes[k] = []; order.push(k); } return scopes[k]; };
    plan.forEach(it => {
      const key = it.isRg || it.ext ? (it.ext ? "/subscriptions/" + SUB + (it.rg ? "/resourceGroups/" + it.rg : "") : `/subscriptions/${SUB}`) : rgId(it.rg);
      const L = S(key);
      if (it.isRg) { const g = group(W, it.name); if (!g) L.push({ op: "+", it, d: { apiVersion: it.api, id: it.id, location: it.cfg.location, name: it.name, tags: it.cfg.tags, type: it.type } }); else { const lines = diffProps({ location: g.location, tags: g.tags || undefined }, { location: it.cfg.location, tags: it.cfg.tags }, 4); L.push({ op: lines.length ? "~" : "=", it, lines }); } return; }
      if (lc(it.type) === "microsoft.authorization/roleassignments") { const ex = W.arm.ras.find(r => lc(r.id) === lc(it.id)); L.push(ex ? { op: "=", it } : { op: "+", it, d: Object.assign({ apiVersion: it.api, id: it.id, name: it.name, type: it.type }, { properties: it.cfg.properties }) }); return; }
      const cur = getRes(W, it.id);
      if (!cur) { L.push({ op: "+", it, d: Object.assign({ apiVersion: it.api, id: it.id, name: it.name, type: it.type }, cmpCfg(it.cfg)) }); return; }
      const lines = diffProps(cmpCfg(cur.cfg), cmpCfg(it.cfg), 4);
      L.push({ op: lines.length ? "~" : "=", it, lines });
    });
    // resources in each touched resource group that the template does not declare
    const planIds = new Set(plan.map(p => lc(p.id)));
    order.forEach(key => {
      const m = key.match(/\/resourceGroups\/([^/]+)$/); if (!m) return;
      const rgName = m[1], complete = mode === "Complete" && scopeKind === "group" && lc(rgName) === lc(scopeRg);
      Object.values(W.arm.res).filter(r => lc(r.rg) === lc(rgName) && !planIds.has(lc(r.id))).sort((a, b) => a.id.localeCompare(b.id)).forEach(r => scopes[key].push(complete ? { op: "-", res: r, d: { apiVersion: r.apiVersion, id: r.id, location: r.cfg.location, name: r.name, type: r.type } } : { op: "*", res: r }));
    });
    return order.map(k => ({ scope: k, items: scopes[k] }));
  }
  function renderWhatIf(changes) {
    const out = ["Note: The result may contain false positive predictions (noise).", "You can help us improve the accuracy of the result by opening an issue here: https://aka.ms/WhatIfIssues", "", "Resource and property changes are indicated with these symbols:"];
    const used = new Set(); changes.forEach(s => s.items.forEach(i => used.add(i.op)));
    [["-", "Delete"], ["+", "Create"], ["~", "Modify"], ["=", "Nochange"], ["*", "Ignore"]].forEach(([s, n]) => { if (used.has(s) || ["+", "~", "-"].includes(s)) out.push(`  ${s} ${n}`); });
    out.push("", "The deployment will update the following scope" + (changes.length > 1 ? "s" : "") + ":");
    const cnt = { "-": 0, "+": 0, "~": 0, "=": 0, "*": 0 };
    changes.forEach(s => {
      out.push("", `Scope: ${s.scope}`);
      const ord = { "-": 0, "+": 1, "~": 2, "=": 3, "*": 4 };
      s.items.slice().sort((a, b) => ord[a.op] - ord[b.op]).forEach(i => {
        cnt[i.op]++;
        const name = i.it ? displayType(i.it) : displayType(i.res), api = i.it ? i.it.api : i.res.apiVersion;
        if (i.op === "*") { out.push("", `  * ${name}`); return; }
        out.push("", `  ${i.op} ${name} [${api}]`);
        if (i.op === "+" || i.op === "-") { out.push(""); out.push(...block(i.d, 6)); }
        if (i.op === "~") out.push(...i.lines);
      });
    });
    const parts = []; if (cnt["-"]) parts.push(`${cnt["-"]} to delete`); if (cnt["+"]) parts.push(`${cnt["+"]} to create`); if (cnt["~"]) parts.push(`${cnt["~"]} to modify`); if (cnt["="]) parts.push(`${cnt["="]} no change`); if (cnt["*"]) parts.push(`${cnt["*"]} to ignore`);
    out.push("", `Resource changes: ${parts.join(", ") || "no change"}.`);
    return out.join("\n");
  }

  // ======================================================================
  // A deployment: prepare (compile + params + evaluate) -> validate | what-if | create
  // ======================================================================
  function readParamFile(W, p) {
    const txt = E.read(W, p); if (txt == null) return { err: `ERROR: Unable to parse parameter: ${p}.\nPlease provide a valid JSON file path or JSON string. The provided parameter file '${p}' was not found.` };
    let j; try { j = JSON.parse(txt); } catch (e) { return { err: `ERROR: Failed to parse JSON: ${p}\nError detail: ${e.message}` }; }
    const ps = j.parameters || j, out = {};
    Object.keys(ps).forEach(k => { if (k === "$schema" || k === "contentVersion") return; const v = ps[k]; if (v && v.reference && v.reference.keyVault) { const id = v.reference.keyVault.id; const m = id.match(/resourceGroups\/([^/]+)\/providers\/Microsoft\.KeyVault\/vaults\/([^/]+)/i) || []; out[k] = { __kvRef: { vaultId: id, rg: m[1], vault: m[2], secret: v.reference.secretName } }; } else out[k] = v && typeof v === "object" && "value" in v ? v.value : v; });
    return { params: out };
  }
  A.prepare = function (W, o) {
    // o: {kind: "group"|"sub", rg, location, file, params: [strings], name, mode}
    const res = { warn: [] };
    let file = o.file ? E.norm(W, o.file) : null, given = {}, pfile = null;
    const plist = o.params || [];
    plist.forEach(p => { if (/\.bicepparam$/.test(p)) pfile = E.norm(W, p); });
    if (pfile) {
      const P = A.compileParams(W, pfile);
      if (P.errors.length) return { fail: diagText(P).join("\n") };
      if (file && file !== P.using) return { fail: `ERROR: Unable to deploy: the template file '${o.file}' doesn't match the template '${P.using}' referenced by the 'using' declaration in '${pfile}'.` };
      file = P.using;
      const X0 = evalCtx(W, P, { rg: o.rg, scope: o.kind === "sub" ? "subscription" : "resourceGroup", root: { plan: [], nested: [], nestedOut: {} }, depName: o.name, location: o.location });
      try { P.decls.filter(d => d.kind === "param").forEach(d => { given[d.name] = ev(d.value, X0); }); } catch (e) { if (e instanceof DeployError) return { fail: `ERROR: ${pfile}: ${e.code}: ${e.msg}` }; throw e; }
    }
    if (!file) return { fail: "ERROR: the following arguments are required: --template-file/-f" };
    const c = A.compile(W, file);
    if (c.missing) return { fail: `ERROR: [Errno 2] No such file or directory: '${o.file || file}'` };
    if (c.errors.length) return { fail: diagText(c).join("\n") };
    res.warn = c.warnings.map(w => `${c.path}(${w.line},${w.col}) : Warning ${w.code}: ${w.msg}`);
    for (const p of plist) {
      if (/\.bicepparam$/.test(p)) continue;
      if (/^@/.test(p) || /\.json$/.test(p)) { const r = readParamFile(W, p.replace(/^@/, "")); if (r.err) return { fail: r.err }; Object.assign(given, r.params); continue; }
      const m = p.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/); if (!m) return { fail: `ERROR: Unable to parse parameter: ${p}. Please provide a valid JSON file path or a key=value pair.` };
      given[m[1]] = m[2];
    }
    const scopeName = c.targetScope === "subscription" ? "subscription" : "resourceGroup";
    if (o.kind === "group" && scopeName !== "resourceGroup") return { fail: `ERROR: (InvalidDeployment) The target scope '${scopeName}' of the template does not match the deployment scope 'resourceGroup'. Use 'az deployment sub create' for a template with targetScope = '${scopeName}'.` };
    if (o.kind === "sub" && scopeName !== "subscription") return { fail: `ERROR: (InvalidDeployment) The target scope 'resourceGroup' of the template does not match the deployment scope 'subscription'. Use 'az deployment group create -g <rg>' for this template.` };
    if (o.kind === "group" && !group(W, o.rg)) return { fail: `ERROR: (ResourceGroupNotFound) Resource group '${o.rg}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${o.rg}' could not be found.` };
    const root = { plan: [], nested: [], nestedOut: {} };
    const X = evalCtx(W, c, { rg: o.kind === "group" ? o.rg : null, scope: scopeName, root, depName: o.name, location: o.location });
    try { resolveParams(X, c, given); res.outputs = evalAll(X); }
    catch (e) {
      if (!(e instanceof DeployError)) throw e;
      if (e.code === "ResourceNotFound") { res.lateError = e; }
      else return { fail: armErr(e.code, e.msg, e.info), error: e };
    }
    Object.assign(res, { c, file, X, plan: root.plan, nested: root.nested, nestedOut: root.nestedOut, params: X.params, secure: X.secure });
    return res;
  };
  function armErr(code, msg, info) {
    let s = `ERROR: (${code}) ${msg}\nCode: ${code}\nMessage: ${msg}`;
    if (info) s += `\nAdditional Information:Type: TemplateViolation\nInfo: ${J({ lineNumber: info.lineNumber || info.line, linePosition: info.linePosition || info.col, path: info.path })}`;
    return s;
  }
  const corr = (W) => A.guid("corr", W.now, W.arm.deps.length);
  function dur(sec) { return `PT${sec.toFixed(7).replace(/0+$/, "").replace(/\.$/, "")}S`; }
  function depId(kind, rg, name) { return kind === "sub" ? `/subscriptions/${SUB}/providers/Microsoft.Resources/deployments/${name}` : `${rgId(rg)}/providers/Microsoft.Resources/deployments/${name}`; }
  function paramView(params, secure) { const o = {}; Object.keys(params).forEach(k => { const v = params[k]; const t = secure[k] ? "SecureString" : typeof v === "number" ? "Int" : typeof v === "boolean" ? "Bool" : Array.isArray(v) ? "Array" : v && typeof v === "object" ? "Object" : "String"; o[k] = secure[k] ? { type: t } : { type: t, value: v }; }); return o; }
  // apply: returns the deployment record
  A.apply = function (W, prep, o) {
    const ops = [], kind = o.kind, mode = o.mode || "Incremental", ts = o.ts || E.iso(W);
    let failed = null;
    const op = (it, provOp, state, status, error) => ops.push({ id: `${depId(kind, o.rg, o.name)}/operations/${A.uniqueString("op", it.id, ops.length, ts).toUpperCase().slice(0, 16)}`, operationId: A.uniqueString("op", it.id, ops.length, ts).toUpperCase().slice(0, 16), properties: { duration: dur(1.2 + (ops.length % 5) * 3.17), provisioningOperation: provOp, provisioningState: state, serviceRequestId: A.guid("req", it.id, ts), statusCode: status, statusMessage: error ? { error, status: "Failed" } : { status: state }, targetResource: { id: it.id, resourceName: String(it.name).split("/").pop(), resourceType: it.type }, timestamp: ts }, resourceGroup: it.rg || o.rg || null });
    if (prep.lateError) { failed = { code: prep.lateError.code, message: prep.lateError.msg }; }
    const started = [];
    prep.plan.forEach(it => {
      if (failed && failed.code === "ResourceNotFound") return;
      const t = lc(it.type), short = String(it.name).split("/").pop();
      if (it.isRg) { const g = group(W, it.name); A.addGroup(W, it.name, it.cfg.location, it.cfg.tags || null); op(it, g ? "Create" : "Create", "Succeeded", g ? "OK" : "Created"); return; }
      if (t === "microsoft.authorization/roleassignments") { const p = it.cfg.properties || {}; const scope = it.id.replace(/\/providers\/Microsoft\.Authorization\/roleAssignments\/[^/]+$/i, ""); if (!W.arm.ras.some(r => lc(r.id) === lc(it.id))) W.arm.ras.push({ id: it.id, name: it.name, principalId: p.principalId, roleDefinitionId: p.roleDefinitionId, principalType: p.principalType || "ServicePrincipal", scope }); op(it, "Create", "Succeeded", "Created"); return; }
      const cur = getRes(W, it.id);
      const lk = lockOn(W, it.id);
      if (lk && lk.level === "ReadOnly") { const e = { code: "ScopeLocked", message: `The scope '${it.id}' cannot perform write operation because following scope(s) are locked: '${lk.scope}'. Please remove the lock and try again.` }; op(it, cur ? "Create" : "Create", "Failed", "Conflict", e); failed = failed || e; return; }
      if (t === "microsoft.storage/storageaccounts" && !cur && W.arm.taken.includes(lc(short))) { const e = { code: "StorageAccountAlreadyTaken", message: `The storage account named ${short} is already taken.` }; op(it, "Create", "Failed", "Conflict", e); failed = failed || e; return; }
      if (cur && it.cfg.location && lc(cur.cfg.location) !== lc(it.cfg.location)) { const e = { code: "InvalidResourceLocation", message: `The resource '${short}' already exists in location '${cur.cfg.location}' in resource group '${it.rg}'. A resource with the same name cannot be created in location '${it.cfg.location}'. Please select a new resource name.` }; op(it, "Create", "Failed", "BadRequest", e); failed = failed || e; return; }
      if (it.type.split("/").length > 2) { const parentId = it.id.replace(/\/[^/]+\/[^/]+$/, ""); if (!getRes(W, parentId) && !prep.plan.some(p => lc(p.id) === lc(parentId))) { const e = { code: "ParentResourceNotFound", message: `Can not perform requested operation on nested resource. Parent resource '${String(it.name).split("/").slice(0, -1).join("/")}' not found.` }; op(it, "Create", "Failed", "NotFound", e); failed = failed || e; return; } }
      const changed = !cur || !same(cmpCfg(cur.cfg), cmpCfg(it.cfg));
      const r = { id: it.id, name: it.name, type: it.type, rg: it.rg, apiVersion: it.api, cfg: E.clone(it.cfg), runtime: cur ? cur.runtime : runtimeFor(it.type, it.name, it.cfg, it.id, it.rg), createdBy: cur ? cur.createdBy : o.name };
      r.identity = identityFor(r.cfg, it.id, cur && cur.identity);
      W.arm.res[lc(it.id)] = r;
      if (t === "microsoft.web/sites" && changed) started.push(r);
      op(it, "Create", "Succeeded", cur ? "OK" : "Created");
    });
    // Complete mode: delete what the template does not declare (children first), unless locked
    if (mode === "Complete" && kind === "group" && !(failed && failed.code === "ResourceNotFound")) {
      const planIds = new Set(prep.plan.map(p => lc(p.id)));
      const doomed = Object.values(W.arm.res).filter(r => lc(r.rg) === lc(o.rg) && !planIds.has(lc(r.id))).sort((a, b) => b.id.split("/").length - a.id.split("/").length);
      doomed.forEach(r => {
        const lk = lockOn(W, r.id);
        if (lk) { const e = { code: "ScopeLocked", message: `The scope '${r.id}' cannot perform delete operation because following scope(s) are locked: '${lk.scope}'. Please remove the lock and try again.` }; op({ id: r.id, name: r.name, type: r.type, rg: r.rg }, "Delete", "Failed", "Conflict", e); failed = failed || e; return; }
        delete W.arm.res[lc(r.id)]; op({ id: r.id, name: r.name, type: r.type, rg: r.rg }, "Delete", "Succeeded", "OK");
      });
    }
    started.forEach(s => siteStart(W, s));
    // nested module deployments get their own history entries in their resource group
    prep.nested.forEach(n => {
      if (!n.rg) return;
      const outs = prep.nestedOut[n.name + "|" + n.rg] || {};
      const rec = { name: n.name, kind: "group", rg: n.rg, mode: "Incremental", state: failed ? "Failed" : "Succeeded", ts, duration: dur(8.3), ops: [], outputs: failed ? null : outs, params: paramView(n.params, n.secure || {}), file: n.file, corr: corr(W), templateHash: A.uniqueString(n.file).replace(/[a-z]/g, d => (d.charCodeAt(0) % 10)).slice(0, 13) };
      W.arm.deps = W.arm.deps.filter(d => !(d.kind === "group" && lc(d.rg) === lc(n.rg) && d.name === n.name)); W.arm.deps.push(rec);
    });
    const rec = { name: o.name, kind, rg: o.rg || null, location: o.location || null, mode, state: failed ? "Failed" : "Succeeded", ts, duration: dur(14.6 + prep.plan.length * 6.3), ops: ops.slice().reverse(), outputs: failed ? null : prep.outputs, params: paramView(prep.params || {}, prep.secure || {}), file: prep.file, corr: corr(W), templateHash: String(fnv(prep.c.src || "") * 977 % 1e19).padStart(19, "7"), error: failed ? { code: "DeploymentFailed", target: depId(kind, o.rg, o.name), message: "At least one resource deployment operation failed. Please list deployment operations for details. Please see https://aka.ms/arm-deployment-operations for usage details.", details: [failed] } : null, resources: prep.plan.map(p => p.id) };
    W.arm.deps = W.arm.deps.filter(d => !(d.kind === kind && lc(d.rg || "") === lc(o.rg || "") && d.name === o.name)); W.arm.deps.push(rec);
    if (failed) W.arm.fails.push({ name: o.name, rg: o.rg || null, code: failed.code, mode, at: W.now });
    return rec;
  };
  // one call for lab setup: deploy a template like the CLI would (no output)
  A.deploy = function (W, o) {
    const prep = A.prepare(W, Object.assign({ kind: "group" }, o, { name: o.name || baseName(o.file || "") }));
    if (prep.fail) throw new Error("setup deploy failed: " + prep.fail);
    const pf = preflight(W, prep.plan); if (pf.length) throw new Error("setup deploy preflight: " + JSON.stringify(pf));
    return A.apply(W, prep, Object.assign({ kind: "group" }, o, { name: o.name || baseName(o.file || "") }));
  };
  const baseName = (p) => String(p).split("/").pop().replace(/\.(bicep|json|bicepparam)$/, "");
  function depView(d) {
    const p = { correlationId: d.corr, debugSetting: null, dependencies: [], duration: d.duration, error: d.error, mode: d.mode, onErrorDeployment: null, outputResources: d.state === "Succeeded" ? (d.resources || []).map(id => ({ id })) : [], outputs: d.outputs || null, parameters: d.params, parametersLink: null, providers: [], provisioningState: d.state, templateHash: d.templateHash, templateLink: null, timestamp: d.ts, validatedResources: null };
    return { id: depId(d.kind, d.rg, d.name), location: d.location || null, name: d.name, properties: p, resourceGroup: d.rg || undefined, tags: null, type: "Microsoft.Resources/deployments" };
  }
  A.depView = depView;

  // ======================================================================
  // az output: -o json|table|tsv|yaml|none, --query (a JMESPath subset)
  // ======================================================================
  function jmes(q, data) {
    const s = q; let i = 0;
    const ws = () => { while (/\s/.test(s[i] || "")) i++; };
    const bad = () => { throw new Error(`argument --query: invalid jmespath_type value: '${q}'`); };
    function expr() { let l = orE(); ws(); while (s[i] === "|" && s[i + 1] !== "|") { i++; const r = orE(); l = { t: "pipe", l, r }; ws(); } return l; }
    function orE() { let l = andE(); ws(); while (s.startsWith("||", i)) { i += 2; l = { t: "or", l, r: andE() }; ws(); } return l; }
    function andE() { let l = notE(); ws(); while (s.startsWith("&&", i)) { i += 2; l = { t: "and", l, r: notE() }; ws(); } return l; }
    function notE() { ws(); if (s[i] === "!" && s[i + 1] !== "=") { i++; return { t: "not", a: notE() }; } return cmpE(); }
    function cmpE() { const l = chain(); ws(); const m = s.slice(i).match(/^(==|!=|<=|>=|<|>)/); if (m) { i += m[1].length; return { t: "cmp", op: m[1], l, r: chain() }; } return l; }
    function identTok() { ws(); if (s[i] === '"') { const j = s.indexOf('"', i + 1); const v = s.slice(i + 1, j); i = j + 1; return v; } const m = s.slice(i).match(/^[A-Za-z_][A-Za-z0-9_]*/); if (!m) return null; i += m[0].length; return m[0]; }
    function bracket(segs) {
      i++; ws();
      if (s[i] === "]") { i++; segs.push({ flat: 1 }); return; }
      if (s[i] === "*" && s[i + 1] === "]") { i += 2; segs.push({ wild: 1 }); return; }
      if (s[i] === "?") { i++; const c = expr(); ws(); if (s[i] !== "]") bad(); i++; segs.push({ filter: c }); return; }
      const m = s.slice(i).match(/^-?\d+/); if (m) { i += m[0].length; ws(); if (s[i] !== "]") bad(); i++; segs.push({ idx: +m[0] }); return; }
      const items = []; for (;;) { items.push(expr()); ws(); if (s[i] === ",") { i++; continue; } if (s[i] === "]") { i++; break; } bad(); }
      segs.push({ list: items });
    }
    function hash(segs) { i++; const pairs = []; for (;;) { ws(); const k = identTok(); if (k == null) bad(); ws(); if (s[i] !== ":") bad(); i++; pairs.push([k, expr()]); ws(); if (s[i] === ",") { i++; continue; } if (s[i] === "}") { i++; break; } bad(); } segs.push({ hash: pairs }); }
    function chain() {
      ws(); const segs = [];
      if (s[i] === "@") { i++; segs.push({ cur: 1 }); }
      else if (s[i] === "`") { const j = s.indexOf("`", i + 1); segs.push({ lit: JSON.parse(s.slice(i + 1, j)) }); i = j + 1; }
      else if (s[i] === "'") { const j = s.indexOf("'", i + 1); segs.push({ lit: s.slice(i + 1, j) }); i = j + 1; }
      else if (s[i] === "[") bracket(segs);
      else if (s[i] === "{") hash(segs);
      else if (s[i] === "(") { i++; const e = expr(); ws(); i++; segs.push({ sub: e }); }
      else if (s[i] === "*") { i++; segs.push({ owild: 1 }); }
      else if (s[i] === "&") { i++; return { t: "expref", e: chain() }; }
      else { const n = identTok(); if (n == null) bad(); ws(); if (s[i] === "(") { i++; const args = []; ws(); if (s[i] !== ")") for (;;) { args.push(expr()); ws(); if (s[i] === ",") { i++; continue; } break; } ws(); if (s[i] !== ")") bad(); i++; segs.push({ fn: n, args }); } else segs.push({ f: n }); }
      for (;;) {
        if (s[i] === ".") { i++; if (s[i] === "[") { bracket(segs); continue; } if (s[i] === "{") { hash(segs); continue; } if (s[i] === "*") { i++; segs.push({ owild: 1 }); continue; } const n = identTok(); if (n == null) bad(); segs.push({ f: n }); continue; }
        if (s[i] === "[") { bracket(segs); continue; }
        break;
      }
      return { t: "chain", segs };
    }
    const truthy = (v) => !(v == null || v === false || v === "" || (Array.isArray(v) && !v.length) || (typeof v === "object" && !Array.isArray(v) && !Object.keys(v).length));
    function evS(segs, v) {
      for (let k = 0; k < segs.length; k++) {
        const g = segs[k];
        if (g.flat || g.wild || g.filter || g.owild) {
          let arr;
          if (g.owild) { if (!v || typeof v !== "object" || Array.isArray(v)) return null; arr = Object.values(v); }
          else { if (!Array.isArray(v)) return null; arr = g.flat ? [].concat(...v.map(x => Array.isArray(x) ? x : [x])) : v; if (g.filter) arr = arr.filter(x => truthy(evN(g.filter, x))); }
          const rest = segs.slice(k + 1); return arr.map(x => evS(rest, x)).filter(x => x != null);
        }
        if (g.f != null) v = v && typeof v === "object" && !Array.isArray(v) ? (v[g.f] === undefined ? null : v[g.f]) : null;
        else if (g.idx != null) v = Array.isArray(v) ? (g.idx < 0 ? v[v.length + g.idx] : v[g.idx]) : null;
        else if (g.hash) v = v == null ? null : Object.fromEntries(g.hash.map(([kk, e]) => [kk, evN(e, v)]));
        else if (g.list) v = v == null ? null : g.list.map(e => evN(e, v));
        else if (g.cur) { /* same */ }
        else if ("lit" in g) v = g.lit;
        else if (g.sub) v = evN(g.sub, v);
        else if (g.fn) v = fn(g.fn, g.args, v);
        if (v === undefined) v = null;
        if (v == null && k < segs.length - 1) return null;
      }
      return v;
    }
    function fn(n, args, cur) {
      const a = args.map(x => x.t === "expref" ? x : evN(x, cur));
      switch (n) {
        case "length": return a[0] == null ? null : typeof a[0] === "object" && !Array.isArray(a[0]) ? Object.keys(a[0]).length : a[0].length;
        case "contains": return Array.isArray(a[0]) ? a[0].includes(a[1]) : String(a[0] || "").includes(a[1]);
        case "starts_with": return String(a[0] || "").startsWith(a[1]);
        case "ends_with": return String(a[0] || "").endsWith(a[1]);
        case "keys": return Object.keys(a[0] || {});
        case "values": return Object.values(a[0] || {});
        case "join": return (a[1] || []).join(a[0]);
        case "sort": return (a[0] || []).slice().sort();
        case "reverse": return (a[0] || []).slice().reverse();
        case "to_string": return typeof a[0] === "string" ? a[0] : JSON.stringify(a[0]);
        case "sort_by": return (a[0] || []).slice().sort((x, y) => { const p = evN(a[1].e, x), q = evN(a[1].e, y); return p < q ? -1 : p > q ? 1 : 0; });
        case "max": return Math.max(...(a[0] || []));
        case "min": return Math.min(...(a[0] || []));
        case "type": return a[0] === null ? "null" : Array.isArray(a[0]) ? "array" : typeof a[0];
        default: throw new Error(`Unknown function: ${n}()`);
      }
    }
    function evN(nd, v) {
      switch (nd.t) {
        case "chain": return evS(nd.segs, v);
        case "pipe": return evN(nd.r, evN(nd.l, v));
        case "or": { const x = evN(nd.l, v); return truthy(x) ? x : evN(nd.r, v); }
        case "and": { const x = evN(nd.l, v); return truthy(x) ? evN(nd.r, v) : x; }
        case "not": return !truthy(evN(nd.a, v));
        case "cmp": { const x = evN(nd.l, v), y = evN(nd.r, v); switch (nd.op) { case "==": return JSON.stringify(x) === JSON.stringify(y); case "!=": return JSON.stringify(x) !== JSON.stringify(y); case "<": return x < y; case ">": return x > y; case "<=": return x <= y; case ">=": return x >= y; } }
      }
      return null;
    }
    const tree = expr(); ws(); if (i < s.length) bad();
    return evN(tree, data);
  }
  A.jmes = jmes;
  function azTable(v) {
    const rows = Array.isArray(v) ? v : [v];
    if (!rows.length) return "";
    if (rows.every(r => r == null || typeof r !== "object")) { const w = Math.max(6, ...rows.map(r => cell(r).length)); return ["Result", "-".repeat(w)].concat(rows.map(cell)).join("\n"); }
    const cols = []; rows.forEach(r => Object.keys(r || {}).forEach(k => { const x = r[k]; if ((x == null || typeof x !== "object") && !cols.includes(k)) cols.push(k); }));
    const head = cols.map(c => c[0].toUpperCase() + c.slice(1));
    const body = rows.map(r => cols.map(c => cell((r || {})[c])));
    const w = head.map((h, i) => Math.max(h.length, ...body.map(b => b[i].length)));
    const line = (arr) => arr.map((x, i) => i === arr.length - 1 ? x : E.pad(x, w[i] + 2).slice(0, w[i] + 2)).join("").replace(/\s+$/, "");
    return [line(head), w.map(n => "-".repeat(n)).join("  ")].concat(body.map(line)).join("\n");
  }
  function cell(x) { return x == null ? "" : x === true ? "True" : x === false ? "False" : String(x); }
  function tsv(v) { const rows = Array.isArray(v) ? v : [v]; return rows.map(r => r != null && typeof r === "object" ? Object.values(r).filter(x => x == null || typeof x !== "object").map(cell).join("\t") : cell(r)).join("\n"); }
  // render a result: table = optional transform for -o table (when there is no --query)
  function emit(obj, f, tableFn) {
    const fmt = f.$one("o", "output") || "json";
    let v = obj;
    const q = f.$one("query");
    if (q) { try { v = jmes(q, obj); } catch (e) { return { err: true, code: 2, out: `ERROR: ${e.message}` }; } }
    if (fmt === "none") return "";
    if (fmt === "table") return azTable(!q && tableFn ? (Array.isArray(v) ? v.map(tableFn) : tableFn(v)) : v);
    if (fmt === "tsv") return tsv(v);
    if (fmt === "yaml") return E.yaml.dump(v).replace(/\n$/, "");
    if (v === null || v === undefined) return "";
    return J(v);
  }

  // ======================================================================
  // az commands
  // ======================================================================
  const TV = ["n", "name", "g", "resource-group", "l", "location", "f", "template-file", "file", "p", "parameters", "mode", "o", "output", "query", "s", "subscription", "outfile", "t", "lock-type", "resource", "resource-name", "resource-type", "namespace", "notes", "vault-name", "assignee", "assignee-object-id", "assignee-principal-type", "role", "scope", "sku", "kind", "vnet-name", "settings", "ids", "value", "enabled-for-template-deployment", "tags", "parent", "deployment-name", "action-on-unmanage", "deny-settings-mode", "set", "defaults", "target-scope"];
  const err = (msg, code) => ({ err: true, code: code || 1, out: msg });
  const NEED_LOGIN = "ERROR: Please run 'az login' to setup account.";
  const RG_REQ = "ERROR: the following arguments are required: --resource-group/-g";
  function accountView(W) { const a = W.arm; return { environmentName: "AzureCloud", homeTenantId: TENANT, id: a.sub.id, isDefault: true, managedByTenants: [], name: a.sub.name, state: "Enabled", tenantDefaultDomain: "contoso.onmicrosoft.com", tenantDisplayName: "Contoso", tenantId: TENANT, user: { name: a.user, type: "user" } }; }
  const groupView = (g) => ({ id: rgId(g.name), location: g.location, managedBy: null, name: g.name, properties: { provisioningState: "Succeeded" }, tags: g.tags || null, type: "Microsoft.Resources/resourceGroups" });
  const resTable = (r) => ({ Name: r.name, ResourceGroup: r.resourceGroup, Location: r.location, Type: r.type, Status: "" });
  const depTable = (d) => ({ Name: d.name, State: d.properties.provisioningState, Timestamp: d.properties.timestamp, Mode: d.properties.mode, ResourceGroup: d.resourceGroup || "" });
  function findRes(W, rg, type, name) { return Object.values(W.arm.res).find(r => lc(r.rg) === lc(rg) && lc(r.type) === lc(type) && lc(r.name) === lc(name)) || null; }
  function notFoundRes(type, name, rg) { return err(`ERROR: (ResourceNotFound) The Resource '${type}/${name}' under resource group '${rg}' was not found. For more details please go to https://aka.ms/ARMResourceNotFoundFix\nCode: ResourceNotFound\nMessage: The Resource '${type}/${name}' under resource group '${rg}' was not found. For more details please go to https://aka.ms/ARMResourceNotFoundFix`, 3); }

  function azBicep(a, f, _, ctx) {
    const W = ctx.W, sub = _[1];
    if (sub === "version" || f.version) return `Bicep CLI version ${BICEP_VER} (5e3b7c1a9d)`;
    if (sub === "install" || sub === "upgrade") return `Bicep CLI is already installed at '/home/${E.host(W).user}/.azure/bin/bicep'. Version: ${BICEP_VER}`;
    const file = f.$one("file", "f") || _[2];
    if (!file) return err(`ERROR: the following arguments are required: --file/-f`, 2);
    const path = E.norm(W, file);
    if (E.read(W, path) == null) return err(`ERROR: [Errno 2] No such file or directory: '${file}'`);
    if (sub === "build-params") {
      const P = A.compileParams(W, path); const lines = diagText(P);
      if (P.errors.length) return err(lines.join("\n"));
      const X = evalCtx(W, P, { root: { plan: [], nested: [], nestedOut: {} } }); const params = {};
      try { P.decls.filter(d => d.kind === "param").forEach(d => { const v = ev(d.value, X); params[d.name] = v && v.__kvRef ? { reference: { keyVault: { id: v.__kvRef.vaultId }, secretName: v.__kvRef.secret } } : { value: v }; }); } catch (e) { return err(`ERROR: ${e.msg || e.message}`); }
      const outp = f.$one("outfile") || path.replace(/\.bicepparam$/, ".json");
      const json = J({ $schema: "https://schema.management.azure.com/schemas/2019-04-01/deploymentParameters.json#", contentVersion: "1.0.0.0", parameters: params }) + "\n";
      if (f.stdout) return J({ parametersJson: json, templateJson: P.template.json });
      E.writeFile(ctx, outp, json, true);
      return lines.join("\n");
    }
    if (sub === "build" || sub === "lint") {
      if (/\.bicepparam$/.test(path)) return err("ERROR: Use 'az bicep build-params' for a .bicepparam file.");
      const c = A.compile(W, path);
      W.arm.builds[path] = { errors: c.errors.length, warnings: c.warnings.map(w => w.code), at: W.now, kind: sub };
      const lines = diagText(c);
      if (c.errors.length) return err(lines.join("\n"));
      if (sub === "build") {
        if (f.stdout) return c.json.replace(/\n$/, "");
        const outp = f.$one("outfile") || path.replace(/\.bicep$/, ".json");
        const r = E.writeFile(ctx, outp, c.json, true); if (r) return r;
      }
      return lines.length ? { out: lines.join("\n"), code: 0 } : "";
    }
    if (sub === "decompile") return err("ERROR: this lab doesn't simulate 'az bicep decompile'. Try: az bicep build | build-params | lint | version");
    return err(`ERROR: 'bicep ${sub || ""}' is misspelled or not recognized by the system.\nTry: az bicep build --file main.bicep | az bicep build-params --file main.bicepparam | az bicep lint --file main.bicep | az bicep version`, 2);
  }

  function azDeployment(a, f, _, ctx) {
    const W = ctx.W, A2 = W.arm;
    let scopeKw = _[1], verb = _[2];
    if (scopeKw === "operation") { // az deployment operation group|sub list
      const k = _[2]; const g = f.$one("g", "resource-group") || (k === "group" ? A2.defaults.group : null); const n = f.$one("n", "name");
      if (k === "group" && !g) return err(RG_REQ, 2); if (!n) return err("ERROR: the following arguments are required: --name/-n", 2);
      const d = A2.deps.find(x => x.kind === (k === "sub" ? "sub" : "group") && x.name === n && (k === "sub" || lc(x.rg) === lc(g)));
      if (!d) return err(`ERROR: (DeploymentNotFound) Deployment '${n}' could not be found.\nCode: DeploymentNotFound\nMessage: Deployment '${n}' could not be found.`, 3);
      return emit(d.ops, f);
    }
    if (!["group", "sub"].includes(scopeKw)) return err(`ERROR: 'deployment ${scopeKw || ""}' is misspelled or not recognized by the system.\nThis lab simulates: az deployment group|sub create|validate|what-if|list|show|delete, az deployment operation group|sub list`, 2);
    const kind = scopeKw === "sub" ? "sub" : "group";
    const rg = kind === "group" ? (f.$one("g", "resource-group") || A2.defaults.group) : null;
    if (kind === "group" && !rg) return err(RG_REQ, 2);
    if (verb === "list") { const list = A2.deps.filter(d => d.kind === kind && (kind === "sub" || lc(d.rg) === lc(rg))).sort((x, y) => (x.ts < y.ts ? 1 : -1)).map(depView); return emit(list, f, depTable); }
    if (verb === "show" || verb === "delete") {
      const n = f.$one("n", "name"); if (!n) return err("ERROR: the following arguments are required: --name/-n", 2);
      const d = A2.deps.find(x => x.kind === kind && x.name === n && (kind === "sub" || lc(x.rg) === lc(rg)));
      if (!d) return err(`ERROR: (DeploymentNotFound) Deployment '${n}' could not be found.\nCode: DeploymentNotFound\nMessage: Deployment '${n}' could not be found.`, 3);
      if (verb === "delete") { A2.deps = A2.deps.filter(x => x !== d); return ""; }
      return emit(depView(d), f, depTable);
    }
    if (!["create", "validate", "what-if"].includes(verb)) return err(`ERROR: 'deployment ${scopeKw} ${verb || ""}' is misspelled or not recognized by the system.`, 2);
    const loc = f.$one("l", "location");
    if (kind === "sub" && !loc) return err("ERROR: the following arguments are required: --location/-l", 2);
    if (kind === "sub" && !LOCS.includes(lc(loc))) return err(`ERROR: (LocationNotAvailableForDeployment) The provided location '${loc}' is not available for deployment. List of available regions is '${LOCS.join(",")}'.`);
    const params = f.$all("p").concat(f.$all("parameters")).concat(_.slice(3).filter(x => /=|\.bicepparam$|\.json$|^@/.test(x)));
    const file = f.$one("f", "template-file");
    const mode = f.$one("mode") || "Incremental";
    if (!/^(Incremental|Complete)$/i.test(mode)) return err(`ERROR: argument --mode: invalid choice: '${mode}' (choose from 'Complete', 'Incremental')`, 2);
    const M = /^complete$/i.test(mode) ? "Complete" : "Incremental";
    const pfile = params.find(x => /\.bicepparam$/.test(x));
    let name = f.$one("n", "name");
    if (!name) { if (file) name = baseName(file); else if (pfile) { const P = A.compile(W, pfile); const u = P.decls.find(d => d.kind === "using"); name = u ? baseName(u.path) : baseName(pfile); } else name = "main"; }
    const prep = A.prepare(W, { kind, rg, location: loc, file, params, name, mode: M });
    const warn = (prep.warn || []).join("\n");
    const withWarn = (s) => warn ? warn + (s ? "\n" + s : "") : s;
    if (prep.fail) return err(prep.fail);
    const pf = preflight(W, prep.plan);
    if (prep.lateError && verb === "what-if") return err(withWarn(armErr(prep.lateError.code, prep.lateError.msg)));
    if (pf.length) {
      const m = `The template deployment '${name}' is not valid according to the validation procedure. The tracking id is '${A.guid("trk", W.now)}'. See inner errors for details.`;
      return err(withWarn(`ERROR: {"code": "InvalidTemplateDeployment", "message": "${m}"}\n\nInner Errors: \n` + pf.map(e => JSON.stringify(e).replace(/,"/g, ', "').replace(/":"/g, '": "')).join("\n")));
    }
    if (verb === "validate") {
      W.arm.validated = (W.arm.validated || []).concat({ rg, file: prep.file, at: W.now });
      return withWarn(emit({ error: null, id: depId(kind, rg, name), name, properties: { correlationId: corr(W), mode: M, provisioningState: "Succeeded", templateHash: String(fnv(prep.c.src || "") * 977 % 1e19).padStart(19, "7"), timestamp: E.iso(W), validatedResources: prep.plan.map(p => ({ id: p.id, resourceGroup: p.rg || undefined })) }, type: "Microsoft.Resources/deployments" }, f));
    }
    const changes = computeChanges(W, prep.plan, rg, M, kind);
    const record = () => W.arm.whatifs.push({ rg, kind, mode: M, file: prep.file, at: W.now, changes: changes.flatMap(s => s.items.map(i => ({ op: i.op, type: (i.it || i.res).type, name: (i.it || i.res).name, rg: (i.it ? i.it.rg : i.res.rg) || null, lines: i.lines || [] }))) });
    if (verb === "what-if" || f["what-if"]) { record(); ctx.session.tick(4); return withWarn(renderWhatIf(changes)); }
    // create
    let pre = "";
    if (f.c || f["confirm-with-what-if"]) { record(); pre = renderWhatIf(changes) + "\n\nAre you sure you want to execute the deployment? (y/n): y   (the lab answers y for you)\n"; }
    ctx.session.tick(Math.min(40, 12 + prep.plan.length * 4));
    const rec = A.apply(W, prep, { kind, rg, location: loc, name, mode: M });
    if (rec.state === "Failed") return err(withWarn(pre + `ERROR: {"status":"Failed","error":{"code":"DeploymentFailed","target":"${rec.error.target}","message":"${rec.error.message}","details":[${rec.error.details.map(e => JSON.stringify({ code: e.code, message: e.message })).join(",")}]}}`));
    if (f["no-wait"]) return withWarn(pre.replace(/\n$/, ""));
    return withWarn(pre + emit(depView(rec), f));
  }

  function azArm(a, ctx) {
    const W = ctx.W, A2 = W.arm;
    const { _, f } = E.flags(a.slice(1), TV);
    const g1 = _[0], g2 = _[1];
    if (g1 === "login") { A2.loggedIn = true; const sel = `A web browser has been opened at https://login.microsoftonline.com/organizations/oauth2/v2.0/authorize. Please continue the login in the web browser. If no web browser is available or if the web browser fails to open, use device code flow with \`az login --use-device-code\`.\n\nRetrieving tenants and subscriptions for the selection...\n\n[Tenant and subscription selection]\n\nNo     Subscription name     Subscription ID                       Tenant\n-----  --------------------  ------------------------------------  --------\n` + A2.subs.map((s, i) => `${E.pad(`[${i + 1}]${s.id === A2.sub.id ? " *" : ""}`, 7)}${E.pad(s.name, 22)}${E.pad(s.id, 38)}Contoso`).join("\n") + `\n\nThe default is marked with an *; the default tenant is 'Contoso' and subscription is '${A2.sub.name}' (${A2.sub.id}).\n\nSelect a subscription and tenant (Type a number or Enter for no changes):    (the lab pressed Enter)\n\nTenant: Contoso\nSubscription: ${A2.sub.name} (${A2.sub.id})`; return sel; }
    if (g1 === "logout") { A2.loggedIn = false; return ""; }
    if (g1 === "version" || f.version) return `azure-cli                         2.67.0\n\ncore                              2.67.0\ntelemetry                          1.1.0\n\nDependencies:\nmsal                              1.31.0\nazure-mgmt-resource               23.1.1\n\nPython (Linux) 3.12.7`;
    if (g1 === "config" || g1 === "configure") {
      const kv = g1 === "configure" ? (f.defaults || "").toString() : _.slice(2).join(" ");
      if (g1 === "config" && g2 === "get") return J(Object.entries(A2.defaults).map(([k, v]) => ({ name: k, source: "/home/dev/.azure/config", value: v })));
      if (g1 === "config" && g2 === "unset") { const k = (_[2] || "").replace(/^defaults\./, ""); delete A2.defaults[k]; return ""; }
      const m = kv.match(/(?:defaults\.)?(group|location)=(\S*)/);
      if (!m) return err("ERROR: usage: az config set defaults.group=<rg>   (or: az configure --defaults group=<rg>)", 2);
      if (m[2]) A2.defaults[m[1]] = m[2]; else delete A2.defaults[m[1]];
      return g1 === "config" ? "Command group 'config' is experimental and under development. Reference and support levels: https://aka.ms/CLI_refstatus" : "";
    }
    if (g1 === "bicep") return azBicep(a, f, _, ctx);
    if (!A2.loggedIn) return err(NEED_LOGIN);
    if (g1 === "account") {
      if (g2 === "show") return emit(accountView(W), f);
      if (g2 === "list") return emit(A2.subs.map(s => Object.assign(accountView(W), { id: s.id, name: s.name, isDefault: s.id === A2.sub.id })), f, (s) => ({ Name: s.name, CloudName: "AzureCloud", SubscriptionId: s.id, TenantId: s.tenantId, State: s.state, IsDefault: s.isDefault }));
      if (g2 === "set") { const s = f.$one("s", "subscription", "name", "n"); const x = A2.subs.find(y => y.id === s || y.name === s); if (!x) return err(`ERROR: The subscription of '${s}' doesn't exist in cloud 'AzureCloud'.`); A2.sub = Object.assign({}, A2.sub, x); return ""; }
      return err("ERROR: this lab simulates: az account show | list | set -s <name>", 2);
    }
    if (g1 === "group") {
      const n = f.$one("n", "name", "g", "resource-group");
      if (g2 === "create") { const l = f.$one("l", "location") || A2.defaults.location; if (!n) return err("ERROR: the following arguments are required: --name/--resource-group/-n/-g", 2); if (!l) return err("ERROR: the following arguments are required: --location/-l", 2); if (!LOCS.includes(lc(l))) return err(`ERROR: (LocationNotAvailableForResourceGroup) The provided location '${l}' is not available for resource group. List of available regions is '${LOCS.join(",")}'.\nCode: LocationNotAvailableForResourceGroup`); const ex = group(W, n); if (ex && lc(ex.location) !== lc(l)) return err(`ERROR: (InvalidResourceGroupLocation) Invalid resource group location '${l}'. The Resource group already exists in location '${ex.location}'.\nCode: InvalidResourceGroupLocation`); const tags = f.tags ? Object.fromEntries([].concat(f.tags).map(t => t.split("="))) : (ex ? ex.tags : null); const g = A.addGroup(W, n, lc(l), tags); return emit(groupView(g), f, (x) => ({ Location: x.location, Name: x.name })); }
      if (g2 === "list") return emit(Object.values(A2.groups).map(groupView), f, (g) => ({ Name: g.name, Location: g.location, Status: "Succeeded" }));
      if (g2 === "show") { const g = group(W, n); if (!g) return err(`ERROR: (ResourceGroupNotFound) Resource group '${n}' could not be found.\nCode: ResourceGroupNotFound\nMessage: Resource group '${n}' could not be found.`, 3); return emit(groupView(g), f, (x) => ({ Name: x.name, Location: x.location, Status: "Succeeded" })); }
      if (g2 === "exists") return group(W, n) ? "true" : "false";
      if (g2 === "delete") {
        const g = group(W, n); if (!g) return err(`ERROR: (ResourceGroupNotFound) Resource group '${n}' could not be found.`, 3);
        if (!f.yes && !f.y) return err(`Are you sure you want to perform this operation? (y/n): \nERROR: the lab can't answer prompts: add --yes`, 1);
        const lk = A2.locks.find(l => lc(l.scope) === lc(rgId(g.name)) || isChildOf(l.scope, rgId(g.name)));
        if (lk) return err(`ERROR: (ScopeLocked) The scope '${rgId(g.name)}' cannot perform delete operation because following scope(s) are locked: '${lk.scope}'. Please remove the lock and try again.\nCode: ScopeLocked`);
        Object.keys(A2.res).forEach(k => { if (lc(A2.res[k].rg) === lc(g.name)) delete A2.res[k]; }); delete A2.groups[lc(g.name)]; ctx.session.tick(20); return "";
      }
      return err("ERROR: this lab simulates: az group create | list | show | exists | delete", 2);
    }
    if (g1 === "deployment") return azDeployment(a, f, _, ctx);
    if (g1 === "resource") {
      const rg = f.$one("g", "resource-group") || A2.defaults.group;
      if (g2 === "list") { const list = Object.values(A2.res).filter(r => !rg || lc(r.rg) === lc(rg)).sort((x, y) => x.id.localeCompare(y.id)).map(view); return emit(list, f, resTable); }
      if (g2 === "show" || g2 === "delete") {
        let r = null; const ids = f.$one("ids");
        if (ids) r = getRes(W, ids); else { const t = f.$one("resource-type"); const n = f.$one("n", "name"); const ns = f.$one("namespace"); const type = ns ? `${ns}/${t}` : t; if (!rg) return err(RG_REQ, 2); if (!type || !n) return err("ERROR: usage: az resource show -g <rg> -n <name> --resource-type <Namespace/type>   (or --ids <id>)", 2); r = findRes(W, rg, type, n); if (!r) return notFoundRes(type, n, rg); }
        if (!r) return err(`ERROR: (ResourceNotFound) The Resource '${ids}' was not found.`, 3);
        if (g2 === "show") return emit(view(r), f, resTable);
        const lk = lockOn(W, r.id); if (lk) return err(`ERROR: (ScopeLocked) The scope '${r.id}' cannot perform delete operation because following scope(s) are locked: '${lk.scope}'. Please remove the lock and try again.\nCode: ScopeLocked`);
        Object.keys(A2.res).forEach(k => { if (k === lc(r.id) || k.startsWith(lc(r.id) + "/")) delete A2.res[k]; }); return "";
      }
      return err("ERROR: this lab simulates: az resource list | show | delete", 2);
    }
    if (g1 === "storage" && g2 === "account") {
      const rg = f.$one("g", "resource-group") || A2.defaults.group, v = _[2], n = f.$one("n", "name");
      const all = Object.values(A2.res).filter(r => lc(r.type) === "microsoft.storage/storageaccounts" && (!rg || lc(r.rg) === lc(rg)));
      if (v === "list") return emit(all.map(view), f, (r) => ({ Name: r.name, ResourceGroup: r.resourceGroup, Location: r.location, Kind: r.kind, Sku: (r.sku || {}).name }));
      if (v === "show") { const r = all.find(x => lc(x.name) === lc(n)); if (!r) return err(`ERROR: The Resource 'Microsoft.Storage/storageAccounts/${n}' under resource group '${rg}' was not found.`, 3); return emit(view(r), f); }
      if (v === "check-name") { const ok = /^[a-z0-9]{3,24}$/.test(n || "") && !A2.taken.includes(lc(n)) && !Object.values(A2.res).some(r => lc(r.type) === "microsoft.storage/storageaccounts" && lc(r.name) === lc(n)); return emit({ message: ok ? null : !/^[a-z0-9]{3,24}$/.test(n || "") ? `${n} is not a valid storage account name. Storage account name must be between 3 and 24 characters in length and use numbers and lower-case letters only.` : `The storage account named ${n} is already taken.`, nameAvailable: ok, reason: ok ? null : !/^[a-z0-9]{3,24}$/.test(n || "") ? "AccountNameInvalid" : "AlreadyExists" }, f); }
      return err("ERROR: this lab simulates: az storage account list | show | check-name", 2);
    }
    if (g1 === "keyvault") {
      const vaults = Object.values(A2.res).filter(r => lc(r.type) === "microsoft.keyvault/vaults");
      if (g2 === "secret") {
        const v = _[2], vn = f.$one("vault-name"), n = f.$one("n", "name"); const vault = vaults.find(x => lc(x.name) === lc(vn));
        if (!vault) return err(`ERROR: Failed to resolve '${vn}.vault.azure.net'.`);
        const S = A2.secrets[lc(vault.name)] = A2.secrets[lc(vault.name)] || {};
        if (v === "list") return emit(Object.keys(S).map(k => ({ attributes: { enabled: true }, contentType: null, id: `https://${vault.name}.vault.azure.net/secrets/${k}`, managed: null, name: k, tags: null })), f);
        if (v === "show") { if (S[n] == null) return err(`ERROR: (SecretNotFound) A secret with (name/id) ${n} was not found in this key vault. If you recently deleted this secret you may be able to recover it using the correct recovery command. For help resolving this issue, please see https://go.microsoft.com/fwlink/?linkid=2125182`, 3); return emit({ attributes: { enabled: true, recoveryLevel: "Recoverable+Purgeable" }, id: `https://${vault.name}.vault.azure.net/secrets/${n}/${A.uniqueString(n).replace(/[^a-f0-9]/g, "a")}`, name: n, value: S[n] }, f); }
        if (v === "set") { const val = f.$one("value"); if (!n || val == null) return err("ERROR: usage: az keyvault secret set --vault-name <kv> -n <name> --value <value>", 2); S[n] = val; return emit({ attributes: { enabled: true }, id: `https://${vault.name}.vault.azure.net/secrets/${n}`, name: n, value: val }, f); }
        return err("ERROR: this lab simulates: az keyvault secret list | show | set", 2);
      }
      const n = f.$one("n", "name"); const vault = vaults.find(x => lc(x.name) === lc(n));
      if (g2 === "list") return emit(vaults.map(view), f, (r) => ({ Location: r.location, Name: r.name, ResourceGroup: r.resourceGroup }));
      if (!vault && (g2 === "show" || g2 === "update")) return err(`ERROR: The Vault '${n}' not found within subscription.`, 3);
      if (g2 === "show") return emit(view(vault), f);
      if (g2 === "update") {
        const p = vault.cfg.properties = vault.cfg.properties || {};
        const etd = f.$one("enabled-for-template-deployment"); if (etd != null) p.enabledForTemplateDeployment = etd === true || lc(etd) === "true";
        if (f["enable-rbac-authorization"] != null) p.enableRbacAuthorization = lc(f["enable-rbac-authorization"]) !== "false";
        return emit(view(vault), f);
      }
      return err("ERROR: this lab simulates: az keyvault list | show | update --enabled-for-template-deployment true | secret list|show|set", 2);
    }
    if (g1 === "webapp") {
      const rg = f.$one("g", "resource-group") || A2.defaults.group, n = f.$one("n", "name");
      const sites = Object.values(A2.res).filter(r => lc(r.type) === "microsoft.web/sites" && (!rg || lc(r.rg) === lc(rg)));
      const site = sites.find(s => lc(s.name) === lc(n));
      if (g2 === "list") return emit(sites.map(view), f, (s) => ({ Name: s.name, Location: s.location, State: s.properties.state, ResourceGroup: s.resourceGroup, DefaultHostName: s.properties.defaultHostName }));
      if (!rg && g2 !== "list") return err(RG_REQ, 2);
      if (!site) return err(`ERROR: (ResourceNotFound) The Resource 'Microsoft.Web/sites/${n}' under resource group '${rg}' was not found. For more details please go to https://aka.ms/ARMResourceNotFoundFix`, 3);
      if (g2 === "show") return emit(view(site), f, (s) => ({ Name: s.name, Location: s.location, State: s.properties.state, ResourceGroup: s.resourceGroup, DefaultHostName: s.properties.defaultHostName }));
      if (g2 === "restart") { siteStart(W, site); ctx.session.tick(10); return ""; }
      if (g2 === "stop") { site.runtime.state = "Stopped"; return ""; }
      if (g2 === "start") { site.runtime.state = "Running"; siteStart(W, site); return ""; }
      if (g2 === "identity" && _[2] === "show") return site.identity ? emit({ principalId: site.identity.principalId, tenantId: TENANT, type: "SystemAssigned", userAssignedIdentities: null }, f) : "";
      if (g2 === "config" && _[2] === "appsettings" && _[3] === "list") return emit((((site.cfg.properties || {}).siteConfig || {}).appSettings || []).map(s => ({ name: s.name, slotSetting: false, value: s.value })), f);
      return err("ERROR: this lab simulates: az webapp list | show | restart | stop | start | identity show | config appsettings list", 2);
    }
    if (g1 === "lock") {
      const rg = f.$one("g", "resource-group") || A2.defaults.group;
      const scopeOf = () => { const rn = f.$one("resource", "resource-name"); if (!rn) return rg ? rgId(rg) : `/subscriptions/${SUB}`; const t = f.$one("resource-type"); const ns = f.$one("namespace"); const type = ns && t && !t.includes("/") ? `${ns}/${t}` : t; if (!type) return null; const r = findRes(W, rg, type, rn); return r ? r.id : { missing: `${type}/${rn}` }; };
      const lv = (l) => ({ id: `${l.scope}/providers/Microsoft.Authorization/locks/${l.name}`, level: l.level, name: l.name, notes: l.notes || null, owners: null, resourceGroup: l.rg || null, type: "Microsoft.Authorization/locks" });
      if (g2 === "create") {
        const n = f.$one("n", "name"), lt = f.$one("t", "lock-type");
        if (!n || !lt) return err("ERROR: the following arguments are required: --name/-n, --lock-type/-t", 2);
        if (!/^(CanNotDelete|ReadOnly)$/i.test(lt)) return err(`ERROR: argument --lock-type/-t: invalid choice: '${lt}' (choose from 'CanNotDelete', 'ReadOnly')`, 2);
        const sc = scopeOf(); if (!sc) return err("ERROR: --resource-type is required when --resource is given (for example Microsoft.Sql/servers)", 2);
        if (sc.missing) return err(`ERROR: (ResourceNotFound) The Resource '${sc.missing}' under resource group '${rg}' was not found.`, 3);
        if (rg && !group(W, rg)) return err(`ERROR: (ResourceGroupNotFound) Resource group '${rg}' could not be found.`, 3);
        const l = { name: n, level: /^readonly$/i.test(lt) ? "ReadOnly" : "CanNotDelete", scope: sc, rg, notes: f.$one("notes") || null };
        A2.locks = A2.locks.filter(x => !(x.name === n && lc(x.scope) === lc(sc))); A2.locks.push(l);
        return emit(lv(l), f);
      }
      if (g2 === "list") return emit(A2.locks.filter(l => !rg || lc(l.rg) === lc(rg)).map(lv), f, (l) => ({ Name: l.name, ResourceGroup: l.resourceGroup, Level: l.level, Notes: l.notes || "", Scope: l.id.replace(/\/providers\/Microsoft\.Authorization\/locks\/[^/]+$/, "").split("/").slice(-2).join("/") }));
      if (g2 === "delete" || g2 === "show") { const n = f.$one("n", "name"); const l = A2.locks.find(x => x.name === n && (!rg || lc(x.rg) === lc(rg))); if (!l) return err(`ERROR: (LockNotFound) The lock '${n}' could not be found.`, 3); if (g2 === "show") return emit(lv(l), f); A2.locks = A2.locks.filter(x => x !== l); return ""; }
      return err("ERROR: this lab simulates: az lock create | list | show | delete", 2);
    }
    if (g1 === "role" && g2 === "assignment") {
      const v = _[2];
      if (v === "create") {
        const who = f.$one("assignee-object-id", "assignee"), role = f.$one("role"), scope = f.$one("scope");
        if (!who || !role || !scope) return err("ERROR: usage: az role assignment create --assignee-object-id <principalId> --assignee-principal-type ServicePrincipal --role \"Key Vault Secrets User\" --scope <resource id>", 2);
        const rid = ROLES[lc(role)] || (/^[0-9a-f-]{36}$/i.test(role) ? role : null); if (!rid) return err(`ERROR: Role '${role}' doesn't exist.`, 3);
        const known = Object.values(A2.res).some(r => r.identity && r.identity.principalId === who) || who === A2.user;
        if (!known) return err(`ERROR: Cannot find user or service principal in graph database for '${who}'. If the assignee is an appId, make sure the corresponding service principal is created with 'az ad sp create --id ${who}'.`, 3);
        const ra = { id: `${scope}/providers/Microsoft.Authorization/roleAssignments/${A.guid(scope, who, rid)}`, name: A.guid(scope, who, rid), principalId: who, roleDefinitionId: `/subscriptions/${SUB}/providers/Microsoft.Authorization/roleDefinitions/${rid}`, principalType: f.$one("assignee-principal-type") || "ServicePrincipal", scope };
        if (!A2.ras.some(r => lc(r.id) === lc(ra.id))) A2.ras.push(ra);
        return emit({ condition: null, conditionVersion: null, createdBy: null, createdOn: E.iso(W), delegatedManagedIdentityResourceId: null, description: null, id: ra.id, name: ra.name, principalId: who, principalType: ra.principalType, roleDefinitionId: ra.roleDefinitionId, scope, type: "Microsoft.Authorization/roleAssignments" }, f);
      }
      if (v === "list") { const sc = f.$one("scope"); const who = f.$one("assignee"); const roleName = (id) => (Object.entries(ROLES).find(([, x]) => lc(id).endsWith(x)) || [""])[0].replace(/\b\w/g, c => c.toUpperCase()); return emit(A2.ras.filter(r => (!sc || lc(r.scope) === lc(sc)) && (!who || r.principalId === who)).map(r => ({ id: r.id, name: r.name, principalId: r.principalId, principalType: r.principalType, roleDefinitionId: r.roleDefinitionId, roleDefinitionName: roleName(r.roleDefinitionId), scope: r.scope })), f, (r) => ({ Principal: r.principalId, Role: r.roleDefinitionName, Scope: r.scope })); }
      return err("ERROR: this lab simulates: az role assignment create | list", 2);
    }
    if (g1 === "network" && g2 === "vnet") {
      const rg = f.$one("g", "resource-group") || A2.defaults.group;
      if (_[2] === "subnet") {
        const vn = f.$one("vnet-name"); const vnet = findRes(W, rg, "Microsoft.Network/virtualNetworks", vn); if (!vnet) return notFoundRes("Microsoft.Network/virtualNetworks", vn, rg);
        const subs = ((vnet.cfg.properties || {}).subnets || []).map(s => ({ addressPrefix: (s.properties || {}).addressPrefix, delegations: (s.properties || {}).delegations || [], id: `${vnet.id}/subnets/${s.name}`, name: s.name, provisioningState: "Succeeded", resourceGroup: rg, type: "Microsoft.Network/virtualNetworks/subnets" }));
        if (_[3] === "list") return emit(subs, f, (s) => ({ AddressPrefix: s.addressPrefix, Name: s.name, ProvisioningState: s.provisioningState, ResourceGroup: s.resourceGroup }));
        if (_[3] === "show") { const s = subs.find(x => x.name === f.$one("n", "name")); if (!s) return err(`ERROR: (NotFound) Resource '${f.$one("n", "name")}' not found.`, 3); return emit(s, f); }
      }
      const n = f.$one("n", "name");
      if (_[2] === "list") return emit(Object.values(A2.res).filter(r => lc(r.type) === "microsoft.network/virtualnetworks" && (!rg || lc(r.rg) === lc(rg))).map(view), f, (v) => ({ Name: v.name, ResourceGroup: v.resourceGroup, Location: v.location, NumSubnets: ((v.properties || {}).subnets || []).length, Prefixes: (((v.properties || {}).addressSpace || {}).addressPrefixes || []).join(", ") }));
      if (_[2] === "show") { const v = findRes(W, rg, "Microsoft.Network/virtualNetworks", n); if (!v) return notFoundRes("Microsoft.Network/virtualNetworks", n, rg); const o = view(v); o.subnets = (o.properties.subnets || []).map(s => ({ addressPrefix: (s.properties || {}).addressPrefix, id: `${v.id}/subnets/${s.name}`, name: s.name })); o.addressSpace = o.properties.addressSpace; return emit(o, f); }
      return err("ERROR: this lab simulates: az network vnet list | show | subnet list | subnet show", 2);
    }
    return err(`ERROR: '${_.slice(0, 2).join(" ")}' is misspelled or not recognized by the system.\nThis lab simulates: az login, account, config, bicep, group, deployment, resource, storage account, keyvault, webapp, lock, role assignment, network vnet`, 2);
  }

  // ---------------- wrap the az from js/labs-net.js ----------------
  const MINE = ["login", "logout", "account", "config", "configure", "bicep", "group", "deployment", "resource", "storage", "keyvault", "webapp", "lock", "role", "version"];
  const prevAz = E.cmds.az;
  E.cmds.az = function (a, ctx) {
    const W = ctx.W;
    const g1 = a[1], g2 = a[2];
    const mine = W.arm && (!W.azure || MINE.includes(g1) || (g1 === "network" && g2 === "vnet") || g1 === "--version" || g1 === "--help" || g1 === "-h" || !g1);
    if (!mine) return prevAz ? prevAz(a, ctx) : { err: true, out: "ERROR: Please run 'az login' to setup account." };
    if (!g1 || g1 === "--help" || g1 === "-h") return "Group\n    az\n\nThis lab simulates these command groups:\n    account, bicep, config, deployment, group, keyvault, lock, login, network vnet, resource,\n    role assignment, storage account, webapp\n\nTip: az <group> --help   ·   -o table   ·   --query \"<JMESPath>\"";
    if (g1 === "--version") return azArm(["az", "version"], ctx);
    if (a.includes("--help") || a.includes("-h")) return helpFor(a.slice(1).filter(x => !x.startsWith("-")).join(" "));
    let r;
    try { r = azArm(a, ctx); } catch (e) { if (e instanceof DeployError) r = err(armErr(e.code, e.msg, e.info)); else throw e; }
    const code = r && typeof r === "object" ? (r.code != null ? r.code : r.err ? 1 : 0) : 0;
    W.arm.log.push({ line: a.join(" "), code, at: W.now });
    return r;
  };
  function helpFor(cmd) {
    const H = {
      "deployment group create": "Command\n    az deployment group create : Start a deployment at resource group.\n\nArguments\n    --resource-group -g [Required]\n    --template-file -f   : a .bicep or .json template.\n    --parameters -p      : a .bicepparam file, @file.json, or KEY=VALUE (repeatable; later wins).\n    --mode               : Incremental (default) | Complete.\n    --name -n            : deployment name (default: the template file name).\n    --confirm-with-what-if -c : show what-if, then ask before deploying.\n    --what-if            : only show what would change.\n\nGlobal Arguments\n    --output -o : json | table | tsv | yaml | none\n    --query     : JMESPath query string.",
      "deployment group what-if": "Command\n    az deployment group what-if : Execute a deployment What-If operation at resource group scope.\n\nArguments\n    --resource-group -g [Required]\n    --template-file -f\n    --parameters -p\n    --mode : Incremental | Complete (Complete also shows what would be DELETED).",
      "lock create": "Command\n    az lock create : Create a lock.\n\nArguments\n    --lock-type -t [Required] : CanNotDelete | ReadOnly.\n    --name -n      [Required]\n    --resource-group -g\n    --resource          : name of the resource to lock.\n    --resource-type     : e.g. Microsoft.Sql/servers.\n    --notes"
    };
    return H[cmd] || `Group\n    az ${cmd}\n\n(This lab keeps help short. Type 'help' for the commands this lab understands.)`;
  }
  // the standalone bicep CLI
  if (!E.cmds.bicep) E.cmds.bicep = function (a, ctx) {
    if (!ctx.W.arm) return { err: true, code: 127, out: "bicep: command not found" };
    const sub = a[1]; if (sub === "--version" || sub === "-v") return `Bicep CLI version ${BICEP_VER} (5e3b7c1a9d)`;
    const file = a.slice(2).find(x => !x.startsWith("-"));
    const { f } = E.flags(a.slice(2), ["outfile"]);
    const r = azBicep(a, Object.assign(f, { file }), ["bicep", sub, file], ctx);
    if (r && r.out && /^ERROR: the following/.test(r.out)) return { err: true, out: `Usage: bicep ${sub} <file>` };
    return r;
  };

  // ---------------- teacher notes ----------------
  E.explain.push(function (argv, W, line) {
    if (!W.arm || (argv[0] !== "az" && argv[0] !== "bicep")) return;
    const s = argv.join(" ");
    const N = (key, en, he) => ({ key, en, he });
    if (/^(az )?bicep build( |$)/.test(s)) return N("b-build", "<b>Bicep is a language that compiles to an ARM template.</b> Azure itself never sees your .bicep file: <code>az bicep build</code> writes the JSON that Azure Resource Manager really receives. The linter warnings are best practices, not errors: the build still succeeds.", "<b>Bicep היא שפה שמתקמפלת ל-ARM template.</b> Azure עצמו אף פעם לא רואה את קובץ ה-bicep: <code>az bicep build</code> כותב את ה-JSON ש-Azure Resource Manager באמת מקבל. אזהרות ה-linter הן best practices, לא שגיאות: ה-build עדיין מצליח.");
    if (/deployment (group|sub) validate/.test(s)) return N("b-validate", "<b>validate</b> runs ARM's <i>preflight</i>: template syntax, parameter values, names, quotas. It creates nothing. It can't catch runtime failures, like a storage name someone else already took.", "<b>validate</b> מריץ את ה-<i>preflight</i> של ARM: תחביר, ערכי parameters, שמות, quotas. הוא לא יוצר כלום. הוא לא תופס כשלונות בזמן ריצה, כמו שם storage שמישהו אחר כבר תפס.");
    if (/what-if/.test(s) && /Complete/i.test(s)) return N("b-whatif-complete", "In <b>Complete</b> mode, what-if lists every resource in the group that the template doesn't declare as <b>- Delete</b>. Read those lines first.", "במצב <b>Complete</b>, what-if מסמן כל resource ב-group שה-template לא מצהיר עליו כ-<b>- Delete</b>. קרא את השורות האלה קודם.");
    if (/what-if|-c\b|--confirm-with-what-if/.test(s)) return N("b-whatif", "<b>what-if</b> asks ARM to compare your template with what really exists: <b>+</b> create, <b>~</b> modify (with the exact property diff), <b>-</b> delete, <b>=</b> no change, <b>*</b> ignore (exists, but this template doesn't manage it). It's the Bicep version of <code>terraform plan</code>.", "<b>what-if</b> מבקש מ-ARM להשוות את ה-template למה שבאמת קיים: <b>+</b> יצירה, <b>~</b> שינוי (עם ה-diff המדויק), <b>-</b> מחיקה, <b>=</b> בלי שינוי, <b>*</b> התעלמות (קיים, אבל ה-template לא מנהל אותו). זו הגרסה של Bicep ל-<code>terraform plan</code>.");
    if (/deployment (group|sub) create/.test(s)) return N("b-create", "ARM deployments are <b>declarative and idempotent</b>: you describe the end state, ARM sends a PUT for each resource, in dependency order and in parallel when it can. Running the same deployment twice changes nothing the second time. Bicep keeps no state file: the state is Azure itself.", "deployments של ARM הם <b>הצהרתיים ו-idempotent</b>: אתה מתאר את מצב הסיום, ו-ARM שולח PUT לכל resource, לפי סדר התלויות ובמקביל כשאפשר. הרצה של אותו deployment פעמיים לא משנה כלום בפעם השנייה. ל-Bicep אין state file: ה-state הוא Azure עצמו.");
    if (/deployment operation/.test(s)) return N("b-ops", "A deployment is a list of <b>operations</b>, one per resource. DeploymentFailed only says \"something failed\"; the operation with <code>provisioningState: Failed</code> has the real error code and message.", "deployment הוא רשימה של <b>operations</b>, אחת לכל resource. DeploymentFailed אומר רק \"משהו נכשל\"; ה-operation עם <code>provisioningState: Failed</code> מכיל את קוד השגיאה וההודעה האמיתיים.");
    if (/^az lock/.test(s)) return N("b-lock", "A <b>lock</b> is enforced by ARM itself, above RBAC: even an Owner can't delete a resource with a <b>CanNotDelete</b> lock until someone removes the lock. Locks are inherited by everything under their scope.", "<b>lock</b> נאכף על ידי ARM עצמו, מעל RBAC: אפילו Owner לא יכול למחוק resource עם lock מסוג <b>CanNotDelete</b> עד שמישהו מסיר את ה-lock. כל מה שמתחת ל-scope של ה-lock יורש אותו.");
    if (/^az group create/.test(s)) return N("b-rg", "A <b>resource group</b> is a folder for resources with the same lifecycle. Its location only says where its metadata lives; the resources inside can be in other regions.", "<b>resource group</b> היא תיקייה ל-resources עם אותו מחזור חיים. ה-location שלה אומר רק איפה ה-metadata שלה נשמרת; ה-resources שבתוכה יכולים להיות באזורים אחרים.");
    if (/--query/.test(s)) return N("b-query", "<b>--query</b> is JMESPath, run on the JSON on your side: <code>[?state=='Failed']</code> filters, <code>[].name</code> projects, <code>{n:name, s:sku.name}</code> builds your own columns. Pair it with <code>-o table</code> or <code>-o tsv</code> (for scripts).", "<b>--query</b> הוא JMESPath, שרץ על ה-JSON אצלך: <code>[?state=='Failed']</code> מסנן, <code>[].name</code> שולף שדה, <code>{n:name, s:sku.name}</code> בונה עמודות משלך. שלב אותו עם <code>-o table</code> או <code>-o tsv</code> (לסקריפטים).");
    if (/^az login/.test(s)) return N("b-login", "<b>az login</b> gets you a token for Microsoft Entra ID and picks a default subscription. Every az command after it runs against that subscription: check it with <code>az account show</code> before you deploy anything.", "<b>az login</b> מביא לך token מ-Microsoft Entra ID ובוחר subscription ברירת מחדל. כל פקודת az אחריו רצה מול ה-subscription הזה: תבדוק אותו עם <code>az account show</code> לפני שאתה עושה deploy למשהו.");
  });

  // ---------------- task-check helpers ----------------
  E.queryExt.push(function (Q, W) {
    if (!W.arm) { Q.arm = null; return; }
    const A2 = W.arm;
    Q.arm = {
      W: A2,
      rg: (n) => group(W, n),
      res: (rg, type, name) => findRes(W, rg, type, name),
      list: (rg) => Object.values(A2.res).filter(r => !rg || lc(r.rg) === lc(rg)),
      ofType: (rg, type) => Object.values(A2.res).filter(r => lc(r.rg) === lc(rg) && lc(r.type) === lc(type)),
      dep: (rg, name, kind) => A2.deps.find(d => d.kind === (kind || (rg ? "group" : "sub")) && (!rg || lc(d.rg) === lc(rg)) && d.name === name) || null,
      deps: (rg) => A2.deps.filter(d => !rg || lc(d.rg) === lc(rg)),
      build: (p) => A2.builds[E.norm(W, p)] || null,
      ok: (re) => A2.log.some(l => l.code === 0 && re.test(l.line)),
      okAfter: (re, at) => A2.log.some(l => l.code === 0 && l.at >= at && re.test(l.line)),
      failedCmd: (re) => A2.log.some(l => l.code !== 0 && re.test(l.line)),
      lastCmd: (re) => { const x = A2.log.filter(l => re.test(l.line)); return x[x.length - 1] || null; },
      whatifs: (pred) => A2.whatifs.filter(pred || (() => true)),
      fails: (rg) => A2.fails.filter(x => !rg || lc(x.rg) === lc(rg)),
      lock: (pred) => A2.locks.find(pred) || null,
      lockOn: (id) => lockOn(W, id),
      ras: () => A2.ras,
      vault: (n) => Object.values(A2.res).find(r => lc(r.type) === "microsoft.keyvault/vaults" && lc(r.name) === lc(n)) || null,
      health: (host) => { const r = E.connect(W, { kind: "host", host: W.at }, host, 443, { method: "GET", path: "/health" }); return r && r.status; },
      compile: (p) => A.compile(W, p),
      compileParams: (p) => A.compileParams(W, p),
      plan: (p, o) => { try { const r = A.prepare(W, Object.assign({ kind: "group", name: "check" }, o || {}, { file: /\.bicepparam$/.test(p) ? null : p, params: (o && o.params) || (/\.bicepparam$/.test(p) ? [p] : []) })); return r.fail ? null : r; } catch (e) { return null; } },
      param: (path, name) => { const c = A.compile(W, path); const d = (c.decls || []).find(x => x.kind === "param" && x.name === name); return d || null; }
    };
  });
})();
