/* Labs engine: Terraform. A Terraform 1.9 simulator over a fake Azure subscription (azurerm 4.x).
   It parses a real HCL subset from the *.tf files in the working directory, keeps real state (terraform.tfstate,
   workspaces, or an azurerm remote backend with locks), refreshes against the fake cloud (so console clicks show up
   as drift), and prints plans and applies shaped like the real CLI.

   State the labs and checks read:
   W.tf = { on, cloud: { seq, res: { id: { type, attrs, created } }, activity: [] },
            dirs: { absDir: { inited, backend, modules, ws, providers } }, remote: { key: jsonText }, locks: { key: info },
            plans: { absPath: savedPlan }, log: [ { cmd, dir, ws, ok, errors, add, change, destroy, replace, import, moves, drift, ... } ] }
   Commands: terraform (init, fmt, validate, plan, apply, destroy, refresh, output, show, state, import, workspace,
   force-unlock, console, providers, version) and a few read-only az commands over the same fake cloud. */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;
  const TFV = "1.9.8", AZV = "4.14.0", SUB = "3f9c2b1e-7d4a-4c8e-9b2f-6a1d5e8c0f42", TENANT = "72f988bf-86f1-41af-91ab-2d7cd011db47";
  const PROV = 'provider["registry.terraform.io/hashicorp/azurerm"]';
  const UNK = { __unk: true };
  const isU = (v) => !!(v && v.__unk);
  const SENS = { __sens: true };
  const clone = (o) => o == null ? o : JSON.parse(JSON.stringify(o));
  const RULE = "─".repeat(77);

  // ======================================================================
  // HCL lexer
  // ======================================================================
  function HErr(file, line, summary, detail) { return { hclErr: true, file, line, summary, detail }; }
  function tmplParts(raw, file, line, quoted) {
    const parts = []; let cur = "", i = 0;
    while (i < raw.length) {
      const c = raw[i];
      if (quoted && c === "\\") {
        const n = raw[i + 1]; const map = { n: "\n", t: "\t", r: "\r", '"': '"', "\\": "\\" };
        if (n === "u") { cur += String.fromCharCode(parseInt(raw.substr(i + 2, 4), 16)); i += 6; continue; }
        cur += map[n] != null ? map[n] : n; i += 2; continue;
      }
      if (c === "$" && raw[i + 1] === "$" && raw[i + 2] === "{") { cur += "${"; i += 3; continue; }
      if (c === "%" && raw[i + 1] === "%" && raw[i + 2] === "{") { cur += "%{"; i += 3; continue; }
      if (c === "$" && raw[i + 1] === "{") {
        let d = 0, k = i + 1;
        for (; k < raw.length; k++) {
          const ch = raw[k];
          if (ch === '"') { k++; while (k < raw.length && raw[k] !== '"') { if (raw[k] === "\\") k++; k++; } continue; }
          if (ch === "{") d++; else if (ch === "}") { d--; if (d === 0) break; }
        }
        if (cur) parts.push(cur); cur = "";
        parts.push({ src: raw.slice(i + 2, k).replace(/^~/, "").replace(/~$/, ""), line });
        i = k + 1; continue;
      }
      if (c === "\n") line++;
      cur += c; i++;
    }
    if (cur || !parts.length) parts.push(cur);
    return parts;
  }
  function lex(src, file, line0) {
    const T = []; let i = 0, line = line0 || 1; const n = src.length;
    while (i < n) {
      const c = src[i];
      if (c === "\n") { T.push({ t: "nl", line }); line++; i++; continue; }
      if (c === " " || c === "\t" || c === "\r") { i++; continue; }
      if (c === "#" || (c === "/" && src[i + 1] === "/")) { while (i < n && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") { let j = src.indexOf("*/", i + 2); if (j < 0) j = n; for (let k = i; k < j; k++) if (src[k] === "\n") line++; i = j + 2; continue; }
      if (c === "<" && src[i + 1] === "<") {
        const m = src.slice(i, i + 80).match(/^<<(-?)([A-Za-z_][A-Za-z0-9_]*)[ \t]*\r?\n/);
        if (m) {
          const sl = line; i += m[0].length; line++;
          const ls = []; let closed = false;
          while (i < n) { let e = src.indexOf("\n", i); if (e < 0) e = n; const l = src.slice(i, e).replace(/\r$/, ""); i = e + 1; if (l.trim() === m[2]) { closed = true; break; } ls.push(l); line++; }
          if (!closed) throw HErr(file, sl, "Unterminated template string", "No closing marker was found for the string.");
          let body = ls;
          if (m[1]) { const ws = ls.filter(l => l.trim()).map(l => l.match(/^\s*/)[0].length); const ind = ws.length ? Math.min(...ws) : 0; body = ls.map(l => l.slice(ind)); }
          T.push({ t: "str", parts: tmplParts(body.join("\n") + "\n", file, sl + 1, false), line: sl });
          T.push({ t: "nl", line }); line++;
          continue;
        }
      }
      if (c === '"') {
        let j = i + 1, raw = ""; const sl = line;
        while (j < n && src[j] !== '"') {
          if (src[j] === "\\") { raw += src[j] + (src[j + 1] || ""); j += 2; continue; }
          if (src[j] === "\n") throw HErr(file, sl, "Invalid multi-line string", "Quoted strings may not be split over multiple lines. To produce a multi-line string, either use the \\n escape to represent a newline character or use the \"heredoc\" multi-line template syntax.");
          if (src[j] === "$" && src[j + 1] === "$" && src[j + 2] === "{") { raw += "$${"; j += 3; continue; }
          if (src[j] === "$" && src[j + 1] === "{") {
            let d = 0, k = j + 1;
            for (; k < n; k++) { const ch = src[k]; if (ch === '"') { k++; while (k < n && src[k] !== '"') { if (src[k] === "\\") k++; k++; } continue; } if (ch === "\n") break; if (ch === "{") d++; else if (ch === "}") { d--; if (d === 0) break; } }
            if (k >= n || src[k] !== "}") throw HErr(file, sl, "Unterminated template string", "No closing marker was found for the string.");
            raw += src.slice(j, k + 1); j = k + 1; continue;
          }
          raw += src[j]; j++;
        }
        if (j >= n) throw HErr(file, sl, "Unterminated template string", "No closing marker was found for the string.");
        T.push({ t: "str", parts: tmplParts(raw, file, sl, true), line: sl }); i = j + 1; continue;
      }
      if (/[0-9]/.test(c)) { const m = src.slice(i, i + 40).match(/^\d+(\.\d+)?([eE][+-]?\d+)?/); T.push({ t: "num", v: +m[0], line }); i += m[0].length; continue; }
      if (/[A-Za-z_]/.test(c)) { const m = src.slice(i, i + 200).match(/^[A-Za-z_][A-Za-z0-9_-]*/); T.push({ t: "id", v: m[0], line }); i += m[0].length; continue; }
      if (src.substr(i, 3) === "...") { T.push({ t: "op", v: "...", line }); i += 3; continue; }
      const two = src.substr(i, 2);
      if (["==", "!=", "<=", ">=", "&&", "||", "=>"].includes(two)) { T.push({ t: "op", v: two, line }); i += 2; continue; }
      if ("{}[]()=,.:?!<>+-*/%".includes(c)) { T.push({ t: "op", v: c, line }); i++; continue; }
      throw HErr(file, line, "Invalid character", "This character is not used within the language.");
    }
    T.push({ t: "eof", line });
    return T;
  }

  // ======================================================================
  // HCL parser: bodies (attributes and blocks) and expressions
  // ======================================================================
  function Parser(T, file) { this.T = T; this.i = 0; this.file = file; this.nest = 0; }
  const PP = Parser.prototype;
  PP.peek = function () { if (this.nest > 0) while (this.T[this.i].t === "nl") this.i++; return this.T[this.i]; };
  PP.next = function () { const t = this.peek(); this.i++; return t; };
  PP.is = function (v) { const t = this.peek(); return t.t === "op" && t.v === v; };
  PP.isId = function (v) { const t = this.peek(); return t.t === "id" && t.v === v; };
  PP.expect = function (v) { const t = this.next(); if (!(t.t === "op" && t.v === v)) throw HErr(this.file, t.line, v === "}" || v === "]" || v === ")" ? "Missing item separator" : "Invalid expression", `Expected "${v}" here.`); return t; };
  PP.body = function (open) {
    const b = { attrs: {}, blocks: [], line: open ? open.line : 1 };
    for (;;) {
      while (this.T[this.i].t === "nl") this.i++;
      const t = this.T[this.i];
      if (t.t === "eof") { if (open) throw HErr(this.file, open.line, "Unclosed configuration block", "There is no closing brace for this block before the end of the file. This may be caused by incorrect brace nesting elsewhere in this file."); return b; }
      if (t.t === "op" && t.v === "}") { if (!open) throw HErr(this.file, t.line, "Argument or block definition required", "An argument or block definition is required here."); this.i++; b.end = t.line; return b; }
      if (t.t !== "id") throw HErr(this.file, t.line, "Argument or block definition required", "An argument or block definition is required here. To set an argument, use the equals sign \"=\" to introduce the argument value.");
      this.i++;
      const nx = this.T[this.i];
      if (nx.t === "op" && nx.v === "=") {
        this.i++;
        if (b.attrs[t.v]) throw HErr(this.file, t.line, "Attribute redefined", `The argument "${t.v}" was already set at ${this.file}:${b.attrs[t.v].line}. Each argument may be set only once.`);
        const e = this.expr();
        b.attrs[t.v] = { e, line: t.line, name: t.v };
        const end = this.T[this.i];
        if (!(end.t === "nl" || end.t === "eof" || (end.t === "op" && end.v === "}"))) throw HErr(this.file, end.line, "Missing newline after argument", "An argument definition must end with a newline.");
        continue;
      }
      const labels = [];
      while (this.T[this.i].t === "str" || this.T[this.i].t === "id") { const l = this.T[this.i++]; labels.push(l.t === "id" ? l.v : l.parts.map(p => typeof p === "string" ? p : "").join("")); }
      const ob = this.T[this.i];
      if (!(ob.t === "op" && ob.v === "{")) throw HErr(this.file, t.line, "Invalid block definition", "Either a quoted string block label or an opening brace (\"{\") is expected here.");
      this.i++;
      const body = this.body(ob);
      b.blocks.push({ type: t.v, labels, body, line: t.line });
    }
  };
  PP.expr = function () {
    const c = this.binary(0);
    if (this.is("?")) { this.next(); this.nest++; const a = this.expr(); this.expect(":"); this.nest--; const b = this.expr(); return { t: "cond", c, a, b }; }
    return c;
  };
  const PREC = [["||"], ["&&"], ["==", "!="], ["<", ">", "<=", ">="], ["+", "-"], ["*", "/", "%"]];
  PP.binary = function (lv) {
    if (lv >= PREC.length) return this.unary();
    let l = this.binary(lv + 1);
    for (;;) { const t = this.peek(); if (t.t === "op" && PREC[lv].includes(t.v)) { this.i++; const r = this.binary(lv + 1); l = { t: "bin", op: t.v, l, r }; } else return l; }
  };
  PP.unary = function () { const t = this.peek(); if (t.t === "op" && (t.v === "!" || t.v === "-")) { this.i++; return { t: "un", op: t.v, e: this.unary() }; } return this.postfix(this.primary()); };
  const trav = (e, op) => e.t === "trav" ? (e.ops.push(op), e) : { t: "trav", base: e, ops: [op], line: e.line };
  PP.postfix = function (e) {
    for (;;) {
      if (this.is(".")) {
        this.next(); const n = this.next();
        if (n.t === "id") e = trav(e, { a: n.v });
        else if (n.t === "num") e = trav(e, { i: { t: "lit", v: n.v } });
        else if (n.t === "op" && n.v === "*") e = trav(e, { splat: 1 });
        else throw HErr(this.file, n.line, "Invalid attribute name", "An attribute name is required after a dot.");
      } else if (this.is("[")) {
        this.next(); this.nest++;
        if (this.is("*")) { this.next(); this.expect("]"); this.nest--; e = trav(e, { splat: 1 }); continue; }
        const ix = this.expr(); this.expect("]"); this.nest--; e = trav(e, { i: ix });
      } else return e;
    }
  };
  PP.primary = function () {
    const t = this.next();
    if (t.t === "num") return { t: "lit", v: t.v };
    if (t.t === "str") {
      if (t.parts.every(p => typeof p === "string")) return { t: "lit", v: t.parts.join(""), line: t.line };
      return { t: "tmpl", line: t.line, parts: t.parts.map(p => { if (typeof p === "string") return p; const P = new Parser(lex(p.src, this.file, p.line), this.file); P.nest = 1; const e = P.expr(); if (P.peek().t !== "eof") throw HErr(this.file, p.line, "Extra characters after interpolation expression", "Expected a closing brace to end the interpolation expression, but found extra characters."); return e; }) };
    }
    if (t.t === "id") {
      if (t.v === "true") return { t: "lit", v: true };
      if (t.v === "false") return { t: "lit", v: false };
      if (t.v === "null") return { t: "lit", v: null };
      const nx = this.T[this.i];
      if (nx.t === "op" && nx.v === "(") {
        this.i++; this.nest++; const args = []; let expand = false;
        if (!this.is(")")) for (;;) { args.push(this.expr()); if (this.is("...")) { this.next(); expand = true; } if (this.is(",")) { this.next(); if (this.is(")")) break; continue; } break; }
        this.expect(")"); this.nest--;
        return { t: "call", fn: t.v, args, expand, line: t.line };
      }
      return { t: "ref", n: t.v, line: t.line };
    }
    if (t.t === "op" && t.v === "(") { this.nest++; const e = this.expr(); this.expect(")"); this.nest--; return { t: "paren", e }; }
    if (t.t === "op" && t.v === "[") {
      this.nest++;
      if (this.isId("for")) return this.forExpr("]");
      const items = [];
      for (;;) { if (this.is("]")) break; items.push(this.expr()); if (this.is(",")) { this.next(); continue; } break; }
      this.expect("]"); this.nest--;
      return { t: "tuple", items };
    }
    if (t.t === "op" && t.v === "{") {
      this.nest++;
      if (this.isId("for")) return this.forExpr("}");
      const items = [];
      for (;;) {
        if (this.is("}")) break;
        const kt = this.peek(); let k;
        const after = this.T[this.i + 1];
        if (kt.t === "id" && after && after.t === "op" && (after.v === "=" || after.v === ":")) { this.i++; k = { t: "lit", v: kt.v }; }
        else k = this.expr();
        const sep = this.next();
        if (!(sep.t === "op" && (sep.v === "=" || sep.v === ":"))) throw HErr(this.file, sep.line, "Missing key/value separator", "Expected an equals sign (\"=\") to mark the beginning of the attribute value.");
        const v = this.expr(); items.push({ k, v });
        if (this.is(",")) this.next();
      }
      this.expect("}"); this.nest--;
      return { t: "obj", items };
    }
    throw HErr(this.file, t.line, "Invalid expression", "Expected the start of an expression, but found an invalid expression token.");
  };
  PP.forExpr = function (close) {
    this.next();
    const v1 = this.next().v; let v2 = null;
    if (this.is(",")) { this.next(); v2 = this.next().v; }
    const inT = this.next(); if (!(inT.t === "id" && inT.v === "in")) throw HErr(this.file, inT.line, "Invalid 'for' expression", "The 'in' keyword is required after the iterator symbol name(s).");
    const coll = this.expr(); this.expect(":");
    let k = null, v;
    if (close === "}") { k = this.expr(); this.expect("=>"); v = this.expr(); } else v = this.expr();
    if (this.is("...")) this.next();
    let cond = null; if (this.isId("if")) { this.next(); cond = this.expr(); }
    this.expect(close); this.nest--;
    return { t: "for", v1, v2, coll, k, v, cond, obj: close === "}" };
  };
  function parseHcl(src, file) { return new Parser(lex(src, file), file).body(null); }
  E.hcl = { parse: parseHcl, lex };

  // ======================================================================
  // Expression evaluation
  // ======================================================================
  function ee(summary, detail) { return { evalErr: true, summary, detail }; }
  const deq = (a, b) => JSON.stringify(normV(a)) === JSON.stringify(normV(b));
  function normV(v) {
    if (Array.isArray(v)) return v.map(normV);
    if (v && typeof v === "object") { if (v.__unk) return "__unk"; const o = {}; Object.keys(v).sort().forEach(k => { const x = v[k]; if (x === null || x === undefined) return; o[k] = normV(x); }); return o; }
    if (typeof v === "number") return String(v);
    if (typeof v === "boolean") return String(v);
    return v;
  }
  const hasU = (v) => isU(v) || (v && typeof v === "object" && Object.values(v).some(hasU));
  function sprintf(f, args) {
    let k = 0;
    return String(f).replace(/%(%|[-0-9.]*[sdvqf])/g, (m, s) => {
      if (s === "%") return "%";
      const a = args[k++], spec = s.slice(0, -1), ty = s.slice(-1);
      let out = ty === "q" ? JSON.stringify(String(a)) : ty === "d" ? String(Math.trunc(+a)) : ty === "f" ? (+a).toFixed(spec.includes(".") ? +spec.split(".")[1] : 6) : typeof a === "object" ? JSON.stringify(a) : String(a);
      const w = parseInt(spec.split(".")[0], 10);
      if (w && out.length < w) out = spec.startsWith("0") ? out.padStart(w, "0") : spec.startsWith("-") ? out.padEnd(Math.abs(w)) : out.padStart(w);
      return out;
    });
  }
  function cidrsubnet(prefix, newbits, num) {
    const m = String(prefix).match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)\/(\d+)$/); if (!m) throw ee("Invalid function argument", `Invalid value for "prefix" parameter: invalid CIDR address: ${prefix}.`);
    const base = ((+m[1] << 24) >>> 0) + (+m[2] << 16) + (+m[3] << 8) + +m[4], plen = +m[5], nl = plen + newbits;
    if (nl > 32) throw ee("Error in function call", `Call to function "cidrsubnet" failed: insufficient address space to extend prefix of ${plen} by ${newbits}.`);
    if (num >= Math.pow(2, newbits)) throw ee("Error in function call", `Call to function "cidrsubnet" failed: prefix extension of ${newbits} does not accommodate a subnet numbered ${num}.`);
    const mask = plen === 0 ? 0 : (0xffffffff << (32 - plen)) >>> 0;
    const ip = (((base & mask) >>> 0) + num * Math.pow(2, 32 - nl)) >>> 0;
    return `${ip >>> 24}.${(ip >>> 16) & 255}.${(ip >>> 8) & 255}.${ip & 255}/${nl}`;
  }
  const FN = {
    lower: (s) => String(s).toLowerCase(), upper: (s) => String(s).toUpperCase(), title: (s) => String(s).replace(/\b\w/g, c => c.toUpperCase()),
    trimspace: (s) => String(s).trim(), trim: (s, c) => String(s).replace(new RegExp(`^[${c.replace(/[\]\\^-]/g, "\\$&")}]+|[${c.replace(/[\]\\^-]/g, "\\$&")}]+$`, "g"), ""),
    format: (f, ...a) => sprintf(f, a), join: (sep, l) => l.join(sep), split: (sep, s) => String(s).split(sep),
    replace: (s, a, b) => { s = String(s); if (/^\/.*\/$/.test(a)) return s.replace(new RegExp(a.slice(1, -1), "g"), b.replace(/\$\{?(\d)\}?/g, "$$$1")); return s.split(a).join(b); },
    substr: (s, o, l) => l < 0 ? String(s).slice(o) : String(s).substr(o, l),
    length: (x) => Array.isArray(x) ? x.length : typeof x === "string" ? x.length : x && typeof x === "object" ? Object.keys(x).length : (() => { throw ee("Invalid function argument", 'Invalid value for "value" parameter: argument must not be null.'); })(),
    merge: (...o) => Object.assign({}, ...o.filter(Boolean)),
    lookup: (m, k, d) => { if (m && k in m) return m[k]; if (d !== undefined) return d; throw ee("Error in function call", `Call to function "lookup" failed: the given key "${k}" is not present in the map.`); },
    concat: (...l) => [].concat(...l), contains: (l, v) => l.some(x => deq(x, v)), keys: (m) => Object.keys(m).sort(), values: (m) => Object.keys(m).sort().map(k => m[k]),
    coalesce: (...a) => { const r = a.find(x => x != null && x !== ""); if (r === undefined) throw ee("Error in function call", 'Call to function "coalesce" failed: no non-null, non-empty-string arguments.'); return r; },
    tostring: (x) => x == null ? null : String(x), tonumber: (x) => x == null ? null : +x, tobool: (x) => x === true || x === "true",
    toset: (l) => [...new Set(l.map(x => JSON.stringify(x)))].map(x => JSON.parse(x)).sort(), tolist: (l) => l, tomap: (m) => m,
    element: (l, i) => l[i % l.length], min: (...a) => Math.min(...a), max: (...a) => Math.max(...a), abs: Math.abs, ceil: Math.ceil, floor: Math.floor,
    jsonencode: (v) => JSON.stringify(v), jsondecode: (s) => JSON.parse(s), startswith: (s, p) => String(s).startsWith(p), endswith: (s, p) => String(s).endsWith(p),
    cidrsubnet, flatten: function fl(l) { return l.reduce((a, x) => a.concat(Array.isArray(x) ? fl(x) : [x]), []); }, distinct: (l) => l.filter((x, i) => l.findIndex(y => deq(x, y)) === i),
    sort: (l) => l.slice().sort(), range: (a, b, s) => { if (b === undefined) { b = a; a = 0; } s = s || 1; const o = []; for (let i = a; s > 0 ? i < b : i > b; i += s) o.push(i); return o; },
    zipmap: (k, v) => { const o = {}; k.forEach((x, i) => { o[x] = v[i]; }); return o; }, reverse: (l) => l.slice().reverse(),
    base64encode: (s) => E.b64(s), base64decode: (s) => E.unb64(s), sum: (l) => l.reduce((a, b) => a + b, 0), one: (l) => l.length ? l[0] : null,
    regex: (re, s) => { const m = String(s).match(new RegExp(re)); if (!m) throw ee("Error in function call", 'Call to function "regex" failed: pattern did not match any part of the given string.'); return m.length > 1 ? m[1] : m[0]; },
    can: null, try: null
  };
  function ev(n, S) {
    switch (n.t) {
      case "lit": return n.v;
      case "paren": return ev(n.e, S);
      case "tmpl": {
        if (n.parts.length === 1 && typeof n.parts[0] !== "string") return ev(n.parts[0], S);
        let out = "";
        for (const p of n.parts) {
          if (typeof p === "string") { out += p; continue; }
          const v = ev(p, S); if (isU(v)) return UNK;
          if (v == null) throw ee("Invalid template interpolation value", "The expression result is null. Cannot include a null value in a string template.");
          if (typeof v === "object") throw ee("Invalid template interpolation value", "Cannot include the given value in a string template: string required.");
          out += String(v);
        }
        return out;
      }
      case "ref": case "trav": {
        const base = n.t === "ref" ? n : n.base, ops = n.t === "ref" ? [] : n.ops;
        let v, rest;
        if (base.t === "ref") { const r = S.ctx.ref(S, base.n, ops); v = r.v; rest = ops.slice(r.n); }
        else { v = ev(base, S); rest = ops; }
        return walk(v, rest, S);
      }
      case "un": { const v = ev(n.e, S); if (isU(v)) return UNK; return n.op === "!" ? !v : -v; }
      case "bin": {
        const l = ev(n.l, S);
        if (n.op === "&&" && l === false) return false;
        if (n.op === "||" && l === true) return true;
        const r = ev(n.r, S);
        if (isU(l) || isU(r)) return UNK;
        switch (n.op) {
          case "+": return +l + +r; case "-": return l - r; case "*": return l * r; case "/": return l / r; case "%": return l % r;
          case "==": return deq(l, r); case "!=": return !deq(l, r);
          case "<": return l < r; case ">": return l > r; case "<=": return l <= r; case ">=": return l >= r;
          case "&&": return !!(l && r); case "||": return !!(l || r);
        }
        return null;
      }
      case "cond": { const c = ev(n.c, S); if (isU(c)) return UNK; return c ? ev(n.a, S) : ev(n.b, S); }
      case "tuple": return n.items.map(x => ev(x, S));
      case "obj": { const o = {}; n.items.forEach(({ k, v }) => { const kk = k.t === "ref" ? k.n : ev(k, S); if (isU(kk)) return; o[kk] = ev(v, S); }); return o; }
      case "for": {
        const coll = ev(n.coll, S); if (isU(coll)) return UNK;
        const pairs = Array.isArray(coll) ? coll.map((x, i) => [i, x]) : Object.keys(coll || {}).sort().map(k => [k, coll[k]]);
        const out = n.obj ? {} : [];
        pairs.forEach(([k, x]) => {
          const S2 = Object.assign({}, S, { locals: Object.assign({}, S.locals || {}) });
          if (n.v2) { S2.locals[n.v1] = k; S2.locals[n.v2] = x; } else S2.locals[n.v1] = x;
          if (n.cond) { const c = ev(n.cond, S2); if (!c) return; }
          if (n.obj) out[ev(n.k, S2)] = ev(n.v, S2); else out.push(ev(n.v, S2));
        });
        return out;
      }
      case "call": {
        if (n.fn === "try") { for (const a of n.args) { try { return ev(a, S); } catch (e) { if (!e || !e.evalErr) throw e; } } throw ee("Error in function call", 'Call to function "try" failed: no expression succeeded.'); }
        if (n.fn === "can") { try { ev(n.args[0], S); return true; } catch (e) { if (!e || !e.evalErr) throw e; return false; } }
        if (n.fn === "file") { const p = ev(n.args[0], S); if (isU(p)) return UNK; const abs = String(p).startsWith("/") ? p : E.norm(S.ctx.W, S.M.dir + "/" + p); const c2 = E.read(S.ctx.W, abs); if (c2 == null) throw ee("Invalid function argument", `Invalid value for "path" parameter: no file exists at "${p}"; this function works only with files that are distributed as part of the configuration source code.`); return c2; }
        const f = FN[n.fn];
        if (!f) throw ee("Call to unknown function", `There is no function named "${n.fn}".`);
        let args = n.args.map(a => ev(a, S));
        if (n.expand && args.length) args = args.slice(0, -1).concat(args[args.length - 1]);
        if (args.some(hasU)) return UNK;
        try { return f(...args); } catch (e) { if (e && e.evalErr) throw e; throw ee("Error in function call", `Call to function "${n.fn}" failed: ${e.message}.`); }
      }
    }
    return null;
  }
  function walk(v, ops, S) {
    for (let k = 0; k < ops.length; k++) {
      const op = ops[k];
      if (isU(v)) return UNK;
      if (op.splat) { if (v == null) return []; const arr = Array.isArray(v) ? v : [v]; return arr.map(x => walk(x, ops.slice(k + 1), S)); }
      if (op.a != null) {
        if (v && typeof v === "object" && !Array.isArray(v) && op.a in v) { v = v[op.a]; continue; }
        if (Array.isArray(v)) throw ee("Unsupported attribute", `Can't access attributes on a list of objects. Did you mean to access attribute "${op.a}" for a specific element of the list, or across all elements of the list?`);
        throw ee("Unsupported attribute", `This object does not have an attribute named "${op.a}".`);
      }
      const ix = ev(op.i, S); if (isU(ix)) return UNK;
      if (Array.isArray(v)) { if (!(ix >= 0 && ix < v.length)) throw ee("Invalid index", "The given key does not identify an element in this collection value: the given index is greater than or equal to the length of the collection."); v = v[ix]; }
      else if (v && typeof v === "object") { if (!(ix in v)) throw ee("Invalid index", "The given key does not identify an element in this collection value."); v = v[ix]; }
      else throw ee("Invalid index", "This value does not have any indices.");
    }
    return v;
  }
  // traversal AST -> address / path segments
  function travSegs(n) {
    const segs = [];
    if (n.t === "ref") return [n.n];
    if (n.t !== "trav" || n.base.t !== "ref") return null;
    segs.push(n.base.n);
    n.ops.forEach(o => { if (o.a != null) segs.push(o.a); else if (o.i && o.i.t === "lit") segs.push(o.i.v); else segs.push("*"); });
    return segs;
  }
  function travAddr(n) {
    if (n.t === "ref") return n.n;
    if (n.t !== "trav" || n.base.t !== "ref") return null;
    let s = n.base.n;
    n.ops.forEach(o => { if (o.a != null) s += "." + o.a; else if (o.i && o.i.t === "lit") s += "[" + (typeof o.i.v === "number" ? o.i.v : JSON.stringify(o.i.v)) + "]"; });
    return s;
  }

  // ======================================================================
  // The fake azurerm provider: schemas, ids, validation, timings
  // ======================================================================
  const REQ = { req: 1 };
  const rgId = (rg) => `/subscriptions/${SUB}/resourceGroups/${rg}`;
  const SCH = {
    azurerm_resource_group: {
      args: { name: REQ, location: REQ, tags: { d: {} }, managed_by: {} }, force: ["name", "location"], rank: 0,
      id: (a) => rgId(a.name), comp: () => ({}), dur: { create: 11, update: 4, delete: 47 }, ident: ["id", "name"]
    },
    azurerm_virtual_network: {
      args: { name: REQ, resource_group_name: REQ, location: REQ, address_space: REQ, dns_servers: { d: [] }, tags: { d: {} } }, force: ["name", "resource_group_name", "location"], rank: 1,
      id: (a) => `${rgId(a.resource_group_name)}/providers/Microsoft.Network/virtualNetworks/${a.name}`, comp: (a) => ({ guid: E.hex ? E.hex(a.name, 8) + "-" + E.hex(a.name + "g", 4) + "-4" + E.hex(a.name + "h", 3) + "-9" + E.hex(a.name + "i", 3) + "-" + E.hex(a.name + "j", 12) : "guid" }), dur: { create: 6, update: 5, delete: 11 }, ident: ["id", "name"]
    },
    azurerm_network_security_group: {
      args: { name: REQ, resource_group_name: REQ, location: REQ, tags: { d: {} }, security_rule: { d: [], list: 1 } }, force: ["name", "resource_group_name", "location"], rank: 1,
      id: (a) => `${rgId(a.resource_group_name)}/providers/Microsoft.Network/networkSecurityGroups/${a.name}`, comp: () => ({}), dur: { create: 4, update: 3, delete: 11 }, ident: ["id", "name"]
    },
    azurerm_subnet: {
      args: { name: REQ, resource_group_name: REQ, virtual_network_name: REQ, address_prefixes: REQ, service_endpoints: { d: [] } }, force: ["name", "resource_group_name", "virtual_network_name"], rank: 2,
      id: (a) => `${rgId(a.resource_group_name)}/providers/Microsoft.Network/virtualNetworks/${a.virtual_network_name}/subnets/${a.name}`, comp: () => ({}), dur: { create: 5, update: 4, delete: 9 }, ident: ["id", "name"]
    },
    azurerm_storage_account: {
      args: {
        name: REQ, resource_group_name: REQ, location: REQ, account_tier: REQ, account_replication_type: REQ, account_kind: { d: "StorageV2" }, access_tier: { d: "Hot" },
        min_tls_version: { d: "TLS1_2" }, https_traffic_only_enabled: { d: true }, public_network_access_enabled: { d: true }, allow_nested_items_to_be_public: { d: true },
        shared_access_key_enabled: { d: true }, tags: { d: {} }
      },
      force: ["name", "resource_group_name", "location", "account_tier"], rank: 2,
      id: (a) => `${rgId(a.resource_group_name)}/providers/Microsoft.Storage/storageAccounts/${a.name}`,
      comp: (a) => ({ primary_blob_endpoint: `https://${a.name}.blob.core.windows.net/`, primary_location: a.location, primary_access_key: SENS }),
      sens: ["primary_access_key"], dur: { create: 24, update: 3, delete: 4 }, ident: ["id", "name"],
      check: (a) => (typeof a.name === "string" && !/^[a-z0-9]{3,24}$/.test(a.name)) ? [{ attr: "name", msg: `name (${JSON.stringify(a.name)}) can only consist of lowercase letters and numbers, and must be between 3 and 24 characters long` }]
        : (typeof a.account_replication_type === "string" && !["LRS", "ZRS", "GRS", "RAGRS", "GZRS", "RAGZRS"].includes(a.account_replication_type)) ? [{ attr: "account_replication_type", msg: `expected account_replication_type to be one of ["LRS" "ZRS" "GRS" "RAGRS" "GZRS" "RAGZRS"], got ${a.account_replication_type}` }]
          : (typeof a.account_tier === "string" && !["Standard", "Premium"].includes(a.account_tier)) ? [{ attr: "account_tier", msg: `expected account_tier to be one of ["Standard" "Premium"], got ${a.account_tier}` }] : []
    },
    azurerm_storage_container: {
      args: { name: REQ, storage_account_id: REQ, container_access_type: { d: "private" }, metadata: { d: {} } }, force: ["name", "storage_account_id"], rank: 4,
      id: (a) => `${a.storage_account_id}/blobServices/default/containers/${a.name}`, comp: () => ({ has_immutability_policy: false, has_legal_hold: false }), dur: { create: 1, update: 1, delete: 1 }, ident: ["id", "name"],
      check: (a) => (typeof a.container_access_type === "string" && !["private", "blob", "container"].includes(a.container_access_type)) ? [{ attr: "container_access_type", msg: `expected container_access_type to be one of ["blob" "container" "private"], got ${a.container_access_type}` }] : []
    },
    azurerm_postgresql_flexible_server: {
      args: {
        name: REQ, resource_group_name: REQ, location: REQ, version: { d: "16" }, sku_name: { oc: 1 }, storage_mb: { oc: 1 }, administrator_login: { oc: 1 }, administrator_password: { sens: 1 },
        zone: { oc: 1 }, backup_retention_days: { d: 7 }, geo_redundant_backup_enabled: { d: false }, high_availability: { blk: 1, d: [] }, public_network_access_enabled: { d: false }, tags: { d: {} }
      },
      force: ["name", "resource_group_name", "location", "geo_redundant_backup_enabled"], rank: 3,
      id: (a) => `${rgId(a.resource_group_name)}/providers/Microsoft.DBforPostgreSQL/flexibleServers/${a.name}`, comp: (a) => ({ fqdn: `${a.name}.postgres.database.azure.com` }),
      sens: ["administrator_password"], dur: { create: 362, update: 95, delete: 188 }, ident: ["id", "name"]
    }
  };
  const DATA = {
    azurerm_client_config: { args: {}, read: () => ({ id: "Y2xpZW50Q29uZmlncy9jbGllbnRJZD0", client_id: "04b07795-8ddb-461a-bbee-02f9e1bf7b46", object_id: "9a1d3c55-0f2e-4b7a-8c11-5d2e6f7a8b90", subscription_id: SUB, tenant_id: TENANT }) },
    azurerm_resource_group: { args: { name: REQ }, read: (W, a) => { const r = cloudFind(W, "azurerm_resource_group", a.name); if (!r) throw ee(`Resource Group "${a.name}" was not found`, `retrieving Resource Group (Subscription: "${SUB}"\nResource Group Name: "${a.name}"): unexpected status 404 (404 Not Found) with error: ResourceGroupNotFound: Resource group '${a.name}' could not be found.`); return Object.assign({}, r.attrs); } }
  };
  E.tfSchemas = SCH;
  const normLoc = (s) => typeof s === "string" ? s.toLowerCase().replace(/\s+/g, "") : s;
  const blankV = (v) => v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length) || (v && typeof v === "object" && !Array.isArray(v) && !v.__unk && !v.__sens && !Object.keys(v).length);
  function cmpNorm(v) { // nested objects: drop empty fields so a hand-made rule matches a written one
    if (Array.isArray(v)) return v.map(cmpNorm).map(x => JSON.stringify(normV(x))).sort();
    if (v && typeof v === "object" && !v.__unk) { const o = {}; Object.keys(v).forEach(k => { if (!blankV(v[k])) o[k] = cmpNorm(v[k]); }); return o; }
    return v;
  }
  const same = (a, b) => (a && a.__sens && b && b.__sens) ? true : (isU(a) || isU(b)) ? false : JSON.stringify(normV(cmpNorm(a))) === JSON.stringify(normV(cmpNorm(b)));

  // ======================================================================
  // The fake cloud
  // ======================================================================
  function cloudAdd(W, type, attrs, o) {
    const S = SCH[type]; const a = Object.assign({}, attrs);
    Object.entries(S.args).forEach(([k, d]) => { if (!(k in a)) a[k] = d.d !== undefined ? clone(d.d) : null; });
    if (a.location) a.location = normLoc(a.location);
    a.id = S.id(a); Object.assign(a, S.comp(a));
    W.tf.cloud.res[a.id] = { type, attrs: a, created: ++W.tf.cloud.seq, by: (o && o.by) || null };
    return W.tf.cloud.res[a.id];
  }
  function cloudFind(W, type, name) { return Object.values(W.tf.cloud.res).find(r => r.type === type && r.attrs.name === name) || null; }
  function activity(W, op, id, caller, minsAgo) { W.tf.cloud.activity.push({ op, id, caller, at: W.now - (minsAgo || 0) * 60 }); }

  // ======================================================================
  // Loading a configuration (root module + local child modules)
  // ======================================================================
  const META = ["count", "for_each", "provider", "depends_on"];
  function listTf(W, dir, snap, exts) {
    exts = exts || [".tf"];
    if (snap) return Object.keys(snap).filter(p => p.slice(0, p.lastIndexOf("/")) === dir && exts.some(x => p.endsWith(x))).sort();
    const h = E.host(W);
    return Object.keys(h.fs).filter(p => p.slice(0, p.lastIndexOf("/")) === dir && exts.some(x => p.endsWith(x))).sort();
  }
  function loadMod(W, dir, snap, files, diags, depth, label) {
    const M = { dir, label, files: {}, terraform: { providers: {}, backend: null }, providers: [], variables: {}, locals: {}, resources: [], data: [], outputs: {}, modules: {}, moved: [], imports: [] };
    const paths = listTf(W, dir, snap);
    paths.forEach(p => {
      const src = snap ? snap[p] : E.read(W, p); files[p] = src; M.files[p] = src;
      let body; try { body = parseHcl(src, p); } catch (e) { if (e && e.hclErr) { diags.push(e); return; } throw e; }
      body.blocks.forEach(b => {
        const at = (x) => Object.assign(x, { file: p, line: b.line });
        switch (b.type) {
          case "terraform":
            if (b.body.attrs.required_version) M.terraform.required_version = ev(b.body.attrs.required_version.e, {});
            b.body.blocks.forEach(x => {
              if (x.type === "required_providers") Object.entries(x.body.attrs).forEach(([k, a]) => { let v = {}; try { v = ev(a.e, {}); } catch (e) { /* ignore */ } M.terraform.providers[k] = typeof v === "string" ? { source: "hashicorp/" + k, version: v } : v; });
              if (x.type === "backend") { const cfg = {}; Object.entries(x.body.attrs).forEach(([k, a]) => { try { cfg[k] = ev(a.e, {}); } catch (e) { cfg[k] = null; } }); M.terraform.backend = { type: x.labels[0], cfg, file: p, line: x.line }; }
            });
            break;
          case "provider": M.providers.push(at({ name: b.labels[0], body: b.body })); break;
          case "variable": {
            const v = at({ name: b.labels[0], validations: [] });
            Object.entries(b.body.attrs).forEach(([k, a]) => { if (k === "type") v.type = travAddr(a.e) || (a.e.t === "call" ? a.e.fn : "any"); else if (k === "default") { try { v.default = ev(a.e, {}); v.hasDefault = true; } catch (e) { diags.push(HErr(p, a.line, "Variables not allowed", "Variables may not be used here.")); } } else if (k === "sensitive") v.sensitive = ev(a.e, {}); else if (k === "description") v.description = ev(a.e, {}); });
            b.body.blocks.filter(x => x.type === "validation").forEach(x => v.validations.push({ cond: x.body.attrs.condition, msg: x.body.attrs.error_message ? ev(x.body.attrs.error_message.e, {}) : "Invalid value.", line: x.line }));
            if (M.variables[v.name]) diags.push(HErr(p, b.line, "Duplicate variable declaration", `A variable named "${v.name}" was already declared at ${M.variables[v.name].file}:${M.variables[v.name].line}. Variable names must be unique within a module.`));
            M.variables[v.name] = v; break;
          }
          case "locals": Object.entries(b.body.attrs).forEach(([k, a]) => { M.locals[k] = { e: a.e, file: p, line: a.line }; }); break;
          case "resource": case "data": {
            const r = at({ mode: b.type === "data" ? "data" : "managed", type: b.labels[0], name: b.labels[1], body: b.body, lifecycle: { ignore: [] } });
            const lc = b.body.blocks.find(x => x.type === "lifecycle");
            if (lc) {
              const A = lc.body.attrs;
              if (A.prevent_destroy) r.lifecycle.prevent_destroy = ev(A.prevent_destroy.e, {}) === true;
              if (A.create_before_destroy) r.lifecycle.cbd = ev(A.create_before_destroy.e, {}) === true;
              if (A.ignore_changes) { const e = A.ignore_changes.e; if (e.t === "ref" && e.n === "all") r.lifecycle.ignoreAll = true; else if (e.t === "tuple") r.lifecycle.ignore = e.items.map(travSegs).filter(Boolean); }
            }
            const list = r.mode === "data" ? M.data : M.resources;
            const dup = list.find(x => x.type === r.type && x.name === r.name);
            if (dup) diags.push(HErr(p, b.line, r.mode === "data" ? "Duplicate data \"" + r.type + "\" configuration" : `Duplicate resource "${r.type}" configuration`, `A ${r.mode === "data" ? "data" : ""}${r.mode === "data" ? " " : ""}${r.type} resource named "${r.name}" was already declared at ${dup.file}:${dup.line}. Resource names must be unique per type in each module.`));
            else list.push(r);
            break;
          }
          case "output": { const o = at({ name: b.labels[0], e: b.body.attrs.value && b.body.attrs.value.e, vline: b.body.attrs.value && b.body.attrs.value.line, sensitive: b.body.attrs.sensitive ? ev(b.body.attrs.sensitive.e, {}) === true : false }); if (!o.e) diags.push(HErr(p, b.line, "Missing required argument", 'The argument "value" is required, but no definition was found.')); M.outputs[o.name] = o; break; }
          case "module": {
            const src = b.body.attrs.source ? ev(b.body.attrs.source.e, {}) : null;
            const m = at({ name: b.labels[0], source: src, body: b.body });
            if (!src) diags.push(HErr(p, b.line, "Missing required argument", 'The argument "source" is required, but no definition was found.'));
            M.modules[m.name] = m; break;
          }
          case "moved": { const A = b.body.attrs; M.moved.push(at({ from: A.from && travAddr(A.from.e), to: A.to && travAddr(A.to.e) })); break; }
          case "import": { const A = b.body.attrs; M.imports.push(at({ to: A.to && travAddr(A.to.e), idE: A.id && A.id.e })); break; }
          default: diags.push(HErr(p, b.line, "Unsupported block type", `Blocks of type "${b.type}" are not expected here.`));
        }
      });
    });
    Object.values(M.modules).forEach(m => {
      if (!m.source) return;
      if (!/^\.\.?\//.test(m.source)) { diags.push(HErr(m.file, m.line, "Module not installed", `This simulator installs local modules only ("./modules/..."). The source "${m.source}" would be downloaded from a registry by a real terraform init.`)); return; }
      const cdir = E.norm(W, dir + "/" + m.source);
      if (depth > 4) return;
      const has = snap ? Object.keys(snap).some(p => p.startsWith(cdir + "/")) : listTf(W, cdir, null).length;
      if (!has) { diags.push(HErr(m.file, m.line, "Unreadable module directory", `The directory ${m.source} does not exist or cannot be read.`)); return; }
      m.child = loadMod(W, cdir, snap, files, diags, depth + 1, (label ? label + "." : "") + "module." + m.name);
    });
    return M;
  }
  function loadTree(W, dir, snap) {
    const diags = [], files = {};
    const root = loadMod(W, dir, snap, files, diags, 0, "");
    return { dir, root, diags, files, empty: !Object.keys(files).length };
  }
  function modsOf(M, out) { out = out || []; out.push(M); Object.values(M.modules).forEach(m => m.child && modsOf(m.child, out)); return out; }
  function usesAzure(tree) { return modsOf(tree.root).some(M => M.resources.concat(M.data).some(r => /^azurerm_/.test(r.type))) || !!tree.root.terraform.providers.azurerm; }

  // ======================================================================
  // Addresses and state
  // ======================================================================
  const keyStr = (k) => k === undefined || k === null ? "" : typeof k === "number" ? `[${k}]` : `[${JSON.stringify(k)}]`;
  function parseAddr(s) {
    const m = String(s).match(/^((?:module\.[A-Za-z0-9_-]+\.)*)(data\.)?([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)(?:\[(\d+|"[^"]*")\])?$/);
    if (!m) return null;
    return { module: m[1] ? m[1].slice(0, -1) : "", mode: m[2] ? "data" : "managed", type: m[3], name: m[4], key: m[5] === undefined ? undefined : /^\d+$/.test(m[5]) ? +m[5] : JSON.parse(m[5]) };
  }
  const addrOf = (x) => (x.module ? x.module + "." : "") + (x.mode === "data" ? "data." : "") + x.type + "." + x.name + keyStr(x.key);
  const resAddr = (a) => a.replace(/\[[^\]]*\]$/, "");
  function stateFromJson(txt) {
    const st = { meta: { serial: 0, lineage: null }, res: {}, outputs: {} };
    if (txt == null || !String(txt).trim()) return st;
    let j; try { j = JSON.parse(txt); } catch (e) { throw { tfErr: true, summary: "Failed to load state", detail: `Failed to read state file: ${e.message}. (Never edit terraform.tfstate by hand.)` }; }
    st.meta = { serial: j.serial || 0, lineage: j.lineage || null };
    (j.resources || []).forEach(r => (r.instances || []).forEach(i => { const at = i.attributes || {}; Object.keys(at).forEach(k => { if (at[k] === "REDACTED-IN-SIM") at[k] = SENS; }); const x = { module: r.module || "", mode: r.mode, type: r.type, name: r.name, key: i.index_key, attrs: at }; x.addr = addrOf(x); st.res[x.addr] = x; }));
    Object.entries(j.outputs || {}).forEach(([k, o]) => { st.outputs[k] = { value: o.value, sensitive: !!o.sensitive }; });
    return st;
  }
  const tyOf = (v) => typeof v === "string" ? "string" : typeof v === "number" ? "number" : typeof v === "boolean" ? "bool" : Array.isArray(v) ? ["tuple", v.map(tyOf)] : v && typeof v === "object" ? ["object", Object.fromEntries(Object.keys(v).map(k => [k, tyOf(v[k])]))] : "dynamic";
  function stateToJson(st) {
    const groups = [];
    Object.values(st.res).sort((a, b) => a.addr < b.addr ? -1 : 1).forEach(x => {
      let g = groups.find(y => y.module === x.module && y.mode === x.mode && y.type === x.type && y.name === x.name);
      if (!g) { g = { module: x.module, mode: x.mode, type: x.type, name: x.name, instances: [] }; groups.push(g); }
      const attrs = {}; Object.keys(x.attrs).sort().forEach(k => { const v = x.attrs[k]; attrs[k] = v && v.__sens ? "REDACTED-IN-SIM" : v; });
      const inst = { schema_version: 0, attributes: attrs, sensitive_attributes: [] };
      if (x.key !== undefined) inst.index_key = x.key;
      g.instances.push(inst);
    });
    const j = {
      version: 4, terraform_version: TFV, serial: st.meta.serial, lineage: st.meta.lineage,
      outputs: Object.fromEntries(Object.entries(st.outputs).map(([k, o]) => [k, Object.assign({ value: o.value, type: tyOf(o.value) }, o.sensitive ? { sensitive: true } : {})])),
      resources: groups.map(g => Object.assign(g.module ? { module: g.module } : {}, { mode: g.mode, type: g.type, name: g.name }, g.instances.some(i => "index_key" in i) ? { each: typeof g.instances[0].index_key === "number" ? "list" : "map" } : {}, { provider: PROV, instances: g.instances })),
      check_results: null
    };
    return JSON.stringify(j, null, 2) + "\n";
  }
  // where a directory's state lives: local file, local workspace file, or a remote blob
  function dirRec(W, dir) { return W.tf.dirs[dir] || null; }
  function stateRef(W, dir, ws, backend) {
    const rec = dirRec(W, dir); backend = backend || (rec && rec.backend) || { type: "local", cfg: {} }; ws = ws || (rec && rec.ws) || "default";
    if (backend.type === "azurerm") { const base = `${backend.cfg.container_name || "tfstate"}/${backend.cfg.key || "terraform.tfstate"}`; return { remote: true, key: ws === "default" ? base : base + "env:" + ws, base, ws, backend }; }
    const p = (backend.cfg && backend.cfg.path) ? E.norm(W, dir + "/" + backend.cfg.path) : dir + "/terraform.tfstate";
    return { remote: false, path: ws === "default" ? p : `${dir}/terraform.tfstate.d/${ws}/terraform.tfstate`, base: dir, ws, backend };
  }
  function readStateTxt(W, ref) { return ref.remote ? (W.tf.remote[ref.key] == null ? null : W.tf.remote[ref.key]) : E.read(W, ref.path); }
  function readState(W, ref) { return stateFromJson(readStateTxt(W, ref)); }
  function writeState(W, ref, st) {
    st.meta.serial = (st.meta.serial || 0) + 1;
    if (!st.meta.lineage) st.meta.lineage = E.hex(String(W.now) + ref.key + ref.path, 8) + "-" + E.hex("l" + W.now, 4) + "-" + E.hex("m" + W.now, 4) + "-" + E.hex("n" + W.now, 4) + "-" + E.hex("o" + W.now, 12);
    const txt = stateToJson(st);
    if (ref.remote) W.tf.remote[ref.key] = txt; else E.write(W, ref.path, txt);
  }
  function wsList(W, dir) {
    const rec = dirRec(W, dir), ref = stateRef(W, dir, "default"); const set = new Set(["default"]);
    if (ref.remote) Object.keys(W.tf.remote).forEach(k => { if (k.startsWith(ref.base + "env:")) set.add(k.slice(ref.base.length + 4)); });
    else E.walk(W, dir + "/terraform.tfstate.d").forEach(p => { const m = p.slice(dir.length).match(/^\/terraform\.tfstate\.d\/([^/]+)\//); if (m) set.add(m[1]); });
    (W.tf.wsCreated[ref.remote ? ref.base : dir] || []).forEach(w => set.add(w));
    if (rec && rec.ws) set.add(rec.ws);
    return [...set].sort((a, b) => a === "default" ? -1 : b === "default" ? 1 : a < b ? -1 : 1);
  }

  // ======================================================================
  // Diagnostics: the boxed ╷ │ ╵ blocks Terraform prints
  // ======================================================================
  function srcLine(W, file, line, files) { const s = (files && files[file]) != null ? files[file] : E.read(W, file); if (s == null) return ""; return (s.split("\n")[line - 1] || "").replace(/\s+$/, ""); }
  function relp(W, dir, p) { return p && p.startsWith(dir + "/") ? p.slice(dir.length + 1) : p; }
  function box(W, dir, d, files) {
    const L = ["╷", `│ ${d.sev === "warn" ? "Warning" : "Error"}: ${d.summary}`, "│ "];
    if (d.empty) L.push("│   on <empty> line 0:", "│   (source code not available)", "│ ");
    else if (d.file && d.line) {
      if (d.with) L.push(`│   with ${d.with},`);
      L.push(`│   on ${relp(W, dir, d.file)} line ${d.line}${d.ctx ? ", in " + d.ctx : ""}:`, `│ ${String(d.line).padStart(4)}: ${srcLine(W, d.file, d.line, files)}`);
      if (d.vals) { L.push("│     ├────────────────"); d.vals.forEach(v => L.push("│     │ " + v)); }
      L.push("│ ");
    }
    if (d.detail) String(d.detail).split("\n").forEach(l => L.push("│ " + l));
    else if (L[L.length - 1] === "│ " && L.length > 3) L.pop();
    L.push("╵");
    return L.join("\n");
  }
  const blockCtx = (r) => r ? `${r.mode === "data" ? "data" : "resource"} "${r.type}" "${r.name}"` : "";

  // ======================================================================
  // Evaluation context: variables, locals, modules, resources -> a plan
  // ======================================================================
  function Ctx(W, tree, st, o) {
    this.W = W; this.tree = tree; this.st = st; this.o = o || {}; this.memo = {}; this.busy = {}; this.diags = []; this.ws = o.ws || "default";
    this.rootVars = o.vars || {};
    this.root = this.inst(tree.root, "", null, null);
    this.imports = {};
  }
  const CP = Ctx.prototype;
  CP.inst = function (M, path, parent, call) {
    const mi = { M, path, parent, call, label: path ? path.slice(0, -1) : "", localMemo: {}, varMemo: {}, outMemo: null, children: {} };
    Object.values(M.modules).forEach(m => { if (m.child) mi.children[m.name] = this.inst(m.child, path + "module." + m.name + ".", mi, m); });
    return mi;
  };
  CP.mods = function (mi, out) { out = out || []; mi = mi || this.root; out.push(mi); Object.values(mi.children).forEach(c => this.mods(c, out)); return out; };
  CP.scope = function (mi, extra) { return Object.assign({ ctx: this, mod: mi, M: mi.M }, extra || {}); };
  CP.evAt = function (e, S, file, line, r) {
    try { return ev(e, S); } catch (x) { if (x && x.evalErr) throw Object.assign({}, x, { diag: true, file, line, ctx: r ? blockCtx(r) : x.ctx }); throw x; }
  };
  CP.varOf = function (mi, name) {
    if (name in mi.varMemo) return mi.varMemo[name];
    const v = mi.M.variables[name];
    let val;
    if (!mi.call) val = this.rootVars[name];
    else {
      const a = mi.call.body.attrs[name];
      if (a) val = this.evAt(a.e, this.scope(mi.parent), mi.call.file, a.line);
      else if (v.hasDefault) val = clone(v.default);
      else throw { diag: true, summary: "Missing required argument", detail: `The argument "${name}" is required, but no definition was found.`, file: mi.call.file, line: mi.call.line, ctx: `module "${mi.call.name}"` };
    }
    if (val === undefined && v.hasDefault) val = clone(v.default);
    mi.varMemo[name] = val;
    return val;
  };
  CP.localOf = function (mi, name) {
    if (name in mi.localMemo) { if (mi.localMemo[name] === this.busy) throw ee("Cycle", `Cycle: local.${name}`); return mi.localMemo[name]; }
    mi.localMemo[name] = this.busy;
    const l = mi.M.locals[name];
    const v = this.evAt(l.e, this.scope(mi), l.file, l.line);
    mi.localMemo[name] = v; return v;
  };
  CP.modOutputs = function (mi, name) {
    const c = mi.children[name]; if (!c) return UNK;
    if (c.outMemo) return c.outMemo;
    const o = {}; Object.values(c.M.outputs).forEach(out => { o[out.name] = out.e ? this.evAt(out.e, this.scope(c), out.file, out.vline || out.line) : null; });
    c.outMemo = o; return o;
  };
  CP.ref = function (S, name, ops) {
    if (S.locals && name in S.locals) return { v: S.locals[name], n: 0 };
    const mi = S.mod, M = mi.M, a0 = ops[0] && ops[0].a;
    const need = () => { if (!a0) throw ee("Invalid reference", `The "${name}" object cannot be accessed directly. Instead, access one of its attributes.`); };
    const where = mi.label ? mi.label : "the root module";
    switch (name) {
      case "var": need(); if (!M.variables[a0]) throw ee("Reference to undeclared input variable", `An input variable with the name "${a0}" has not been declared. This variable can be declared with a variable "${a0}" {} block.`); return { v: this.varOf(mi, a0), n: 1 };
      case "local": need(); if (!(a0 in M.locals)) throw ee("Reference to undeclared local value", `A local value with the name "${a0}" has not been declared.`); return { v: this.localOf(mi, a0), n: 1 };
      case "count": if (!S.count) throw ee('Reference to "count" in non-counted context', 'The "count" object can only be used in "module", "resource", and "data" blocks, and only when the "count" argument is set.'); return { v: S.count, n: 0 };
      case "each": if (!S.each) throw ee('Reference to "each" in context without for_each', 'The "each" object can be used only in "module" or "resource" blocks, and only when the "for_each" argument is set.'); return { v: S.each, n: 0 };
      case "path": return { v: { module: mi.M.dir === this.tree.dir ? "." : relp(this.W, this.tree.dir, mi.M.dir), root: ".", cwd: this.tree.dir }, n: 0 };
      case "terraform": return { v: { workspace: this.ws }, n: 0 };
      case "self": throw ee("Invalid \"self\" reference", 'The "self" object is not available in this context. This object can be used only in resource provisioner and connection blocks.');
      case "module": need(); if (!M.modules[a0]) throw ee("Reference to undeclared module", `No module call named "${a0}" is declared in ${where}.`); return { v: this.modOutputs(mi, a0), n: 1 };
      case "data": {
        const t = a0, nm = ops[1] && ops[1].a; const r = M.data.find(x => x.type === t && x.name === nm);
        if (!r) throw ee("Reference to undeclared resource", `A data resource "${t}" "${nm}" has not been declared in ${where}.`);
        return { v: this.resVal(mi, r), n: 2 };
      }
      default: {
        const r = M.resources.find(x => x.type === name && x.name === a0);
        if (r) return { v: this.resVal(mi, r), n: 1 };
        if (!a0) throw ee("Invalid reference", "A reference to a resource type must be followed by at least one attribute access, specifying the resource name.");
        throw ee("Reference to undeclared resource", `A managed resource "${name}" "${a0}" has not been declared in ${where}.`);
      }
    }
  };
  CP.keys = function (mi, r) {
    const k = mi.path + r.type + "." + r.name;
    if (this.memo["#keys " + k]) return this.memo["#keys " + k];
    let res = { single: true, keys: [undefined] };
    const A = r.body.attrs, S = this.scope(mi);
    if (A.count) {
      const n = this.evAt(A.count.e, S, r.file, A.count.line, r);
      if (isU(n)) { if (this.o.validate) res = { single: true, keys: [undefined], unk: true }; else throw { diag: true, summary: "Invalid count argument", detail: 'The "count" value depends on resource attributes that cannot be determined until apply, so Terraform cannot predict how many instances will be created. To work around this, use the -target argument to first apply only the resources that the count depends on.', file: r.file, line: A.count.line, ctx: blockCtx(r) }; }
      else res = { count: true, keys: Array.from({ length: +n || 0 }, (_, i) => i) };
    } else if (A.for_each) {
      const m = this.evAt(A.for_each.e, S, r.file, A.for_each.line, r);
      if (isU(m) || (m && typeof m === "object" && Object.keys(m).some(x => isU(m[x])) && Array.isArray(m))) { if (this.o.validate) res = { single: true, keys: [undefined], unk: true }; else throw { diag: true, summary: "Invalid for_each argument", detail: 'The "for_each" map includes keys derived from resource attributes that cannot be determined until apply, and so Terraform cannot determine the full set of keys that will identify the instances of this resource.', file: r.file, line: A.for_each.line, ctx: blockCtx(r) }; }
      else if (Array.isArray(m)) { if (m.some(x => typeof x !== "string")) throw { diag: true, summary: "Invalid for_each argument", detail: 'The given "for_each" argument value is unsuitable: the "for_each" argument must be a map, or set of strings, and you have provided a value of type tuple.', file: r.file, line: A.for_each.line, ctx: blockCtx(r) }; res = { each: true, keys: m.slice().sort(), vals: Object.fromEntries(m.map(x => [x, x])) }; }
      else res = { each: true, keys: Object.keys(m || {}).sort(), vals: m || {} };
    }
    this.memo["#keys " + k] = res; return res;
  };
  CP.resVal = function (mi, r) {
    const K = this.keys(mi, r);
    const one = (key) => { const p = this.planInst(mi, r, key); return p.val; };
    if (K.single) return K.unk ? UNK : one(undefined);
    if (K.count) return K.keys.map(one);
    const o = {}; K.keys.forEach(k => { o[k] = one(k); }); return o;
  };
  // ---- one resource instance: evaluate its configuration and compare with the (refreshed) state ----
  CP.evalBody = function (r, S, sch) {
    const out = {}, B = r.body;
    Object.entries(B.attrs).forEach(([k, a]) => {
      if (META.includes(k)) return;
      if (!sch.args[k]) throw { diag: true, summary: "Unsupported argument", detail: `An argument named "${k}" is not expected here.`, file: r.file, line: a.line, ctx: blockCtx(r) };
      out[k] = this.evAt(a.e, S, r.file, a.line, r);
    });
    B.blocks.forEach(b => {
      if (b.type === "lifecycle" || b.type === "provisioner" || b.type === "connection") return;
      const d = sch.args[b.type];
      if (!d || !(d.blk || d.list)) throw { diag: true, summary: "Unsupported block type", detail: `Blocks of type "${b.type}" are not expected here.` + (d ? ` Did you mean to define argument "${b.type}"? If so, use the equals sign to assign it a value.` : ""), file: r.file, line: b.line, ctx: blockCtx(r) };
      const o = {}; Object.entries(b.body.attrs).forEach(([k, a]) => { o[k] = this.evAt(a.e, S, r.file, a.line, r); });
      (out[b.type] = out[b.type] || []).push(o);
    });
    Object.entries(sch.args).forEach(([k, d]) => {
      if (d.req && !(k in out)) throw { diag: true, summary: "Missing required argument", detail: `The argument "${k}" is required, but no definition was found.`, file: r.file, line: r.line, ctx: blockCtx(r) };
    });
    if (sch.check) { const bad = sch.check(out); if (bad.length) { const a = B.attrs[bad[0].attr]; throw { diag: true, summary: bad[0].msg, detail: "", file: r.file, line: a ? a.line : r.line, ctx: blockCtx(r), with: S.addr }; } }
    return out;
  };
  const getPath = (o, segs) => segs.reduce((a, k) => a == null ? undefined : a[k], o);
  function setPath(o, segs, v) { let c = o; for (let i = 0; i < segs.length - 1; i++) { if (c[segs[i]] == null) return; c = c[segs[i]]; } if (c && typeof c === "object") c[segs[segs.length - 1]] = clone(v); }
  CP.planInst = function (mi, r, key) {
    const addr = mi.path + (r.mode === "data" ? "data." : "") + r.type + "." + r.name + keyStr(key);
    if (this.memo[addr]) return this.memo[addr];
    if (this.busy[addr]) throw ee("Cycle", `Cycle: ${addr}`);
    this.busy[addr] = 1;
    const K = this.keys(mi, r);
    const S = this.scope(mi, { addr, count: typeof key === "number" ? { index: key } : K.unk && r.body.attrs.count ? { index: UNK } : undefined, each: typeof key === "string" ? { key, value: K.vals[key] } : K.unk && r.body.attrs.for_each ? { key: UNK, value: UNK } : undefined });
    let P;
    try {
      if (r.mode === "data") P = this.planData(mi, r, key, addr, S);
      else P = this.planManaged(mi, r, key, addr, S);
    } finally { delete this.busy[addr]; }
    this.memo[addr] = P; return P;
  };
  CP.planData = function (mi, r, key, addr, S) {
    const D = DATA[r.type];
    if (!D) throw { diag: true, summary: "Invalid data source", detail: `The provider hashicorp/azurerm does not support data source "${r.type}" (this simulator knows: ${Object.keys(DATA).join(", ")}).`, file: r.file, line: r.line, ctx: blockCtx(r) };
    const args = {};
    Object.entries(r.body.attrs).forEach(([k, a]) => { if (META.includes(k)) return; if (!D.args[k]) throw { diag: true, summary: "Unsupported argument", detail: `An argument named "${k}" is not expected here.`, file: r.file, line: a.line, ctx: blockCtx(r) }; args[k] = this.evAt(a.e, S, r.file, a.line, r); });
    Object.entries(D.args).forEach(([k, d]) => { if (d.req && !(k in args)) throw { diag: true, summary: "Missing required argument", detail: `The argument "${k}" is required, but no definition was found.`, file: r.file, line: r.line, ctx: blockCtx(r) }; });
    if (this.o.validate || hasU(args)) return { addr, r, mi, data: true, val: UNK };
    let val; try { val = D.read(this.W, args); } catch (x) { if (x && x.evalErr) throw Object.assign({}, x, { diag: true, file: r.file, line: r.line, ctx: blockCtx(r), with: addr }); throw x; }
    return { addr, r, mi, data: true, val: Object.assign({}, args, val), read: true };
  };
  CP.planManaged = function (mi, r, key, addr, S) {
    const sch = SCH[r.type];
    if (!sch) throw { diag: true, summary: "Invalid resource type", detail: `The provider hashicorp/azurerm does not support resource type "${r.type}".` + (/^azurerm_/.test(r.type) ? `\n\n(This simulator knows: ${Object.keys(SCH).join(", ")}.)` : ""), file: r.file, line: r.line, ctx: blockCtx(r) };
    const cfgv = this.evalBody(r, S, sch);
    const st = this.st ? this.st.res[addr] : null;
    let prior = st ? st.attrs : null, importing = null;
    if (!prior && this.imports[addr]) {
      const id = this.imports[addr].id;
      const c = this.W.tf.cloud.res[id];
      if (!c || c.type !== r.type) throw { diag: true, summary: "Cannot import non-existent remote object", detail: `While attempting to import an existing object to "${addr}", the provider detected that no object exists with the given id. Only pre-existing objects can be imported; check that the id is correct and that it is associated with the provider's configured region or endpoint, or use "terraform apply" to create a new remote object for this resource.`, file: this.imports[addr].file, line: this.imports[addr].line };
      prior = clone(c.attrs); importing = id;
    }
    const desired = {};
    Object.entries(sch.args).forEach(([k, d]) => {
      if (k in cfgv) desired[k] = k === "location" ? normLoc(cfgv[k]) : cfgv[k];
      else if (d.oc) desired[k] = prior ? clone(prior[k]) : UNK;
      else desired[k] = d.d !== undefined ? clone(d.d) : null;
    });
    if (prior) {
      if (r.lifecycle.ignoreAll) Object.keys(sch.args).forEach(k => { desired[k] = clone(prior[k]); });
      r.lifecycle.ignore.forEach(segs => { if (segs.length === 1) desired[segs[0]] = clone(prior[segs[0]]); else if (getPath(prior, segs) !== undefined) setPath(desired, segs, getPath(prior, segs)); });
    }
    const compKeys = Object.keys(Object.assign({ id: 1 }, sch.comp(Object.assign({}, desired))));
    const full = (base) => { const o = {}; Object.keys(sch.args).forEach(k => { o[k] = base[k] === undefined ? null : base[k]; }); compKeys.forEach(k => { o[k] = base[k] === undefined ? null : base[k]; }); return o; };
    if (!prior) {
      const val = full(Object.assign({}, desired, Object.fromEntries(compKeys.map(k => [k, UNK]))));
      return { addr, r, mi, key, action: "create", after: val, before: null, val, changed: [], force: [] };
    }
    const changed = Object.keys(sch.args).filter(k => !same(desired[k], prior[k]) && !(blankV(desired[k]) && blankV(prior[k])));
    const force = changed.filter(k => sch.force.includes(k));
    const forced = (this.o.replace || []).includes(addr);
    let action = importing ? "import" : changed.length ? "update" : "noop";
    if ((force.length || forced) && !importing) action = "replace";
    if (action === "replace" && r.lifecycle.prevent_destroy) this.diags.push({ summary: "Instance cannot be destroyed", detail: `Resource ${addr} has lifecycle.prevent_destroy set, but the plan calls for this resource to be destroyed. To avoid this error and continue with the plan, either disable lifecycle.prevent_destroy or reduce the scope of the plan using the -target option.`, file: r.file, line: r.line });
    const after = full(Object.assign({}, prior, desired));
    if (action === "replace") compKeys.forEach(k => { after[k] = UNK; });
    return { addr, r, mi, key, action, importing, importChanges: importing && changed.length, before: full(prior), after, val: after, changed, force: forced && !force.length ? [] : force, forcedByFlag: forced };
  };

  // ======================================================================
  // Variables for the root module: defaults < env TF_VAR_ < terraform.tfvars < *.auto.tfvars < -var-file / -var
  // ======================================================================
  function rootVars(W, dir, tree, o, diags) {
    const M = tree.root, vals = {}, src = {};
    const set = (k, v, from, where) => {
      if (!M.variables[k]) { if (from === "cli") diags.push({ summary: "Value for undeclared variable", detail: `A variable named "${k}" was assigned on the command line, but the root module does not declare a variable of that name. To use this value, add a "variable" block to the configuration.` }); else diags.push({ sev: "warn", summary: "Value for undeclared variable", detail: `The root module does not declare a variable named "${k}" but a value was found in file "${where}". If you meant to use this value, add a "variable" block to the configuration.\n\nTo silence these warnings, use TF_VAR_... environment variables to provide certain "global" settings to all configurations in your organization. To reduce the verbosity of these warnings, use the -compact-warnings option.` }); return; }
      vals[k] = v; src[k] = from;
    };
    const env = E.host(W).env || {};
    Object.keys(env).forEach(k => { const m = k.match(/^TF_VAR_(.+)$/); if (m && M.variables[m[1]]) set(m[1], env[k], "env"); });
    const files = [];
    if (E.read(W, dir + "/terraform.tfvars") != null) files.push(dir + "/terraform.tfvars");
    Object.keys(E.host(W).fs).filter(p => p.slice(0, p.lastIndexOf("/")) === dir && /\.auto\.tfvars$/.test(p)).sort().forEach(p => files.push(p));
    const readVarFile = (p, label) => {
      const s = E.read(W, p);
      if (s == null) { diags.push({ summary: "Failed to read variables file", detail: `Given variables file ${label} does not exist.` }); return; }
      let b; try { b = parseHcl(s, p); } catch (e) { if (e.hclErr) { diags.push(e); return; } throw e; }
      Object.entries(b.attrs).forEach(([k, a]) => { let v; try { v = ev(a.e, {}); } catch (e) { diags.push({ summary: "Variables not allowed", detail: "Variables may not be used here.", file: p, line: a.line }); return; } set(k, v, "file", relp(W, dir, p)); });
    };
    files.forEach(p => readVarFile(p, relp(W, dir, p)));
    (o.cliVars || []).forEach(x => {
      if (x.file) readVarFile(E.norm(W, x.file), x.file);
      else { const i = x.v.indexOf("="); if (i < 0) { diags.push({ summary: "Invalid -var option", detail: `The given -var option ${JSON.stringify(x.v)} is not correctly specified. It must be a variable name and value separated an equals sign, like -var="key=value".` }); return; } const k = x.v.slice(0, i).trim(); let v = x.v.slice(i + 1); if (/^[\[{]/.test(v.trim())) { try { v = ev(new Parser(lex(v, "<value for var." + k + ">"), "").expr(), {}); } catch (e) { /* keep the string */ } } set(k, v, "cli"); }
    });
    Object.values(M.variables).forEach(v => {
      if (!(v.name in vals)) {
        if (v.hasDefault) vals[v.name] = clone(v.default);
        else if (o.validate) vals[v.name] = UNK;
        else diags.push({ summary: "No value for required variable", detail: `The root module input variable "${v.name}" is not set, and has no default value. Use a -var or -var-file command line argument to provide a value for this variable.`, file: v.file, line: v.line, novar: true });
      }
      const t = v.type || "";
      if (vals[v.name] != null && !isU(vals[v.name])) {
        if (t === "number" && typeof vals[v.name] === "string") { const n = +vals[v.name]; if (isNaN(n)) diags.push({ summary: "Invalid value for input variable", detail: `The given value is not suitable for var.${v.name} declared at ${relp(W, dir, v.file)}:${v.line}: a number is required.`, file: v.file, line: v.line }); else vals[v.name] = n; }
        if (t === "bool" && typeof vals[v.name] === "string") vals[v.name] = vals[v.name] === "true";
      }
    });
    return { vals, src };
  }
  function checkValidations(W, dir, ctx, diags) {
    Object.values(ctx.tree.root.variables).forEach(v => {
      const val = ctx.rootVars[v.name];
      if (val === undefined || isU(val)) return;
      v.validations.forEach(x => {
        if (!x.cond) return;
        let ok; try { ok = ev(x.cond.e, ctx.scope(ctx.root)); } catch (e) { return; }
        if (ok === false) diags.push({ summary: "Invalid value for variable", detail: `${x.msg}\n\nThis was checked by the validation rule at ${relp(W, dir, v.file)}:${x.line},3-13.`, file: v.file, line: v.line, vals: [`var.${v.name} is ${JSON.stringify(val)}`] });
      });
    });
  }

  // ======================================================================
  // Building a plan
  // ======================================================================
  function initProblem(W, dir, tree) {
    const rec = dirRec(W, dir);
    const be = tree.root.terraform.backend;
    if (!rec || !rec.inited) {
      if (be && be.type !== "local") return { summary: `Backend initialization required, please run "terraform init"`, detail: `Reason: Initial configuration of the requested backend "${be.type}"\n\nThe "backend" is the interface that Terraform uses to store state,\nperform operations, etc. If this message is showing up, it means that the\nTerraform configuration you're using is using a custom configuration for\nthe Terraform backend.\n\nChanges to backend configurations require reinitialization. This allows\nTerraform to set up the new configuration, copy existing state, etc. Please run\n"terraform init" with either the "-reconfigure" or "-migrate-state" flags to\nuse the current configuration.\n\nIf the change reason above is incorrect, please verify your configuration\nhasn't changed and try again. At this point, no changes to your existing\nconfiguration or state have been made.` };
      if (!usesAzure(tree)) return null;
      return { summary: "Inconsistent dependency lock file", detail: "The following dependency selections recorded in the lock file are inconsistent with the\ncurrent configuration:\n  - provider registry.terraform.io/hashicorp/azurerm: required by this configuration but no version is selected\n\nTo make the initial dependency selections that will initialize the dependency lock file, run:\n  terraform init" };
    }
    const beType = be ? be.type : "local", recType = rec.backend ? rec.backend.type : "local";
    if (beType !== recType || (be && rec.backend && be.type !== "local" && JSON.stringify(Object.assign({}, be.cfg, rec.backend.extra || {})) !== JSON.stringify(rec.backend.cfg))) return { summary: `Backend initialization required, please run "terraform init"`, detail: `Reason: ${beType === "local" ? `Unsetting the previously set backend "${recType}"` : recType === "local" ? `Initial configuration of the requested backend "${beType}"` : `Backend configuration block has changed`}\n\nThe "backend" is the interface that Terraform uses to store state,\nperform operations, etc. If this message is showing up, it means that the\nTerraform configuration you're using is using a custom configuration for\nthe Terraform backend.\n\nChanges to backend configurations require reinitialization. This allows\nTerraform to set up the new configuration, copy existing state, etc. Please run\n"terraform init" with either the "-reconfigure" or "-migrate-state" flags to\nuse the current configuration.` };
    for (const M of modsOf(tree.root)) for (const m of Object.values(M.modules)) {
      const key = (M.label ? M.label + "." : "") + "module." + m.name;
      if (!rec.modules || rec.modules[key] !== m.source) return { summary: "Module not installed", detail: "This module is not yet installed. Run \"terraform init\" to install all modules required by this configuration.", file: m.file, line: m.line };
    }
    return null;
  }
  function providerProblems(W, tree, needSub) {
    if (!usesAzure(tree)) return [];
    const p = tree.root.providers.find(x => x.name === "azurerm");
    const out = [];
    if (!p || !p.body.blocks.some(b => b.type === "features")) out.push({ summary: "Insufficient features blocks", detail: 'At least 1 "features" blocks are required.', empty: !p, file: p && p.file, line: p && p.line, ctx: p ? 'provider "azurerm"' : "" });
    const env = E.host(W).env || {};
    if (needSub && !out.length && !(p && p.body.attrs.subscription_id) && !env.ARM_SUBSCRIPTION_ID) out.push({ summary: "`subscription_id` is a required provider property when performing a plan/apply operation", detail: "", file: p && p.file, line: p && p.line, ctx: 'provider "azurerm"', with: 'provider["registry.terraform.io/hashicorp/azurerm"]' });
    return out;
  }
  // collect every resource instance the configuration wants; errors become diagnostics
  function walkConfig(ctx) {
    const insts = [];
    ctx.mods().forEach(mi => {
      mi.M.data.concat(mi.M.resources).forEach(r => {
        let K; try { K = ctx.keys(mi, r); } catch (x) { if (x && x.diag) { ctx.diags.push(x); return; } throw x; }
        K.keys.forEach(k => { try { insts.push(ctx.planInst(mi, r, k)); } catch (x) { if (x && (x.diag || x.evalErr)) { if (!ctx.diags.some(d => d.summary === x.summary && d.file === x.file && d.line === x.line)) ctx.diags.push(x); } else throw x; } });
      });
      Object.values(mi.M.outputs).forEach(o => { if (!o.e) return; try { ctx.evAt(o.e, ctx.scope(mi), o.file, o.vline || o.line); } catch (x) { if (x && x.diag) { if (!ctx.diags.some(d => d.summary === x.summary && d.line === x.line && d.file === x.file)) ctx.diags.push(x); } else throw x; } });
    });
    return insts;
  }
  function refresh(W, st, lines) {
    const drift = [], out = { meta: st.meta, res: {}, outputs: st.outputs };
    Object.values(st.res).sort((a, b) => a.addr < b.addr ? -1 : 1).forEach(x => {
      if (x.mode === "data") return;
      const id = x.attrs.id;
      if (lines) lines.push(`${x.addr}: Refreshing state... [id=${id}]`);
      const c = W.tf.cloud.res[id];
      if (!c) { drift.push({ addr: x.addr, type: x.type, name: x.name, kind: "deleted", before: x.attrs }); return; }
      const after = clone(c.attrs);
      const sch = SCH[x.type];
      const ch = sch ? Object.keys(sch.args).filter(k => !same(after[k], x.attrs[k]) && !(blankV(after[k]) && blankV(x.attrs[k]))) : [];
      if (ch.length) drift.push({ addr: x.addr, type: x.type, name: x.name, kind: "changed", before: x.attrs, after, changed: ch });
      out.res[x.addr] = Object.assign({}, x, { attrs: after });
    });
    return { st: out, drift };
  }
  function makePlan(W, dir, o, snap) {
    const P = { diags: [], warns: [], lines: [], drift: [], changes: [], moves: [], outputs: [], o, ws: o.ws };
    const tree = loadTree(W, dir, snap); P.tree = tree; P.snap = tree.files;
    if (tree.empty) { P.diags.push({ summary: "No configuration files", detail: `${o.validate ? "Validate" : o.destroy ? "Apply" : "Plan"} requires configuration to be present. Planning without a configuration would mark everything for destruction, which is normally not what is desired. If you would like to destroy everything, run plan with the -destroy option. Otherwise, create a Terraform configuration file (.tf file) and try again.` }); return P; }
    if (tree.diags.length) { P.diags.push(...tree.diags); return P; }
    const ip = initProblem(W, dir, tree); if (ip) { P.diags.push(ip); P.needInit = true; return P; }
    P.diags.push(...providerProblems(W, tree, !o.validate)); if (P.diags.length) return P;
    const vd = []; const V = rootVars(W, dir, tree, o, vd);
    vd.forEach(d => (d.sev === "warn" ? P.warns : P.diags).push(d)); if (P.diags.length) return P;
    P.vars = V.vals;
    const ref = stateRef(W, dir, o.ws); P.ref = ref; P.ws = ref.ws;
    let st = { meta: { serial: 0 }, res: {}, outputs: {} };
    if (!o.validate) { try { st = readState(W, ref); } catch (e) { if (e.tfErr) { P.diags.push(e); return P; } throw e; } }
    P.priorSerial = st.meta.serial; P.lineage = st.meta.lineage; P.prior = st;
    // refresh: compare state with the real (fake) cloud
    let cur = st;
    if (!o.validate && o.refresh !== false) { const R = refresh(W, st, P.lines); cur = R.st; P.drift = R.drift; }
    // moved blocks
    if (!o.validate) {
      modsOf(tree.root).forEach(M => M.moved.forEach(mv => {
        if (!mv.from || !mv.to) return;
        const pre = M.label ? M.label + "." : "";
        const from = pre + mv.from, to = pre + mv.to;
        const hits = Object.keys(cur.res).filter(a => a === from || resAddr(a) === from || a.startsWith(from + "."));
        hits.forEach(a => {
          const na = to + a.slice(from.length);
          if (cur.res[na]) { P.warns.push({ sev: "warn", summary: "Moved object still exists", detail: `This statement declares a move from ${a}, but that object is still declared in the configuration... Terraform did not move it.`, file: mv.file, line: mv.line }); return; }
          const x = Object.assign({}, cur.res[a]); const pa = parseAddr(na) || {}; Object.assign(x, { addr: na, module: pa.module, type: pa.type, name: pa.name, key: pa.key });
          delete cur.res[a]; cur.res[na] = x; P.moves.push({ from: a, to: na });
        });
      }));
    }
    P.state = cur;
    const ctx = new Ctx(W, tree, cur, { vars: V.vals, ws: ref.ws, validate: o.validate, replace: o.replace });
    P.ctx = ctx;
    checkValidations(W, dir, ctx, P.diags); if (P.diags.length) return P;
    // import blocks (root module only, like Terraform)
    if (!o.validate) tree.root.imports.forEach(im => {
      if (!im.to || !im.idE) return;
      let id; try { id = ev(im.idE, ctx.scope(ctx.root)); } catch (e) { P.diags.push({ summary: e.summary || "Invalid import id", detail: e.detail || "", file: im.file, line: im.line }); return; }
      if (cur.res[im.to]) return;
      const pa = parseAddr(im.to);
      const M = pa && modsOf(tree.root).find(m => m.label === pa.module);
      const has = M && M.resources.some(r => r.type === pa.type && r.name === pa.name);
      if (!has) {
        if (o.genOut) { P.gen = P.gen || []; P.gen.push({ addr: im.to, pa, id }); return; }
        P.diags.push({ summary: "Configuration for import target does not exist", detail: `The configuration for the given import target ${im.to} does not exist. If you wish to automatically generate config for this resource, use the -generate-config-out option within terraform plan. Otherwise, make sure the target resource exists within your configuration. For example:\n\n  terraform plan -generate-config-out=generated.tf`, file: im.file, line: im.line });
        return;
      }
      ctx.imports[im.to] = { id, file: im.file, line: im.line };
    });
    if (P.diags.length) return P;
    if (P.gen) return P;
    const insts = walkConfig(ctx);
    P.diags.push(...ctx.diags);
    if (P.diags.length || o.validate) return P;
    // diff: what the configuration wants vs the refreshed state
    const want = new Set(insts.filter(x => !x.data).map(x => x.addr));
    let changes = insts.filter(x => !x.data);
    const orphans = Object.values(cur.res).filter(x => x.mode === "managed" && !want.has(x.addr)).map(x => ({ addr: x.addr, action: "delete", before: x.attrs, after: null, type: x.type, name: x.name, orphan: true, mod: x.module }));
    if (o.destroy) {
      changes = Object.values(cur.res).filter(x => x.mode === "managed").map(x => {
        const ci = insts.find(i => i.addr === x.addr);
        if (ci && ci.r.lifecycle.prevent_destroy) P.diags.push({ summary: "Instance cannot be destroyed", detail: `Resource ${x.addr} has lifecycle.prevent_destroy set, but the plan calls for this resource to be destroyed. To avoid this error and continue with the plan, either disable lifecycle.prevent_destroy or reduce the scope of the plan using the -target option.`, file: ci.r.file, line: ci.r.line });
        return { addr: x.addr, action: "delete", before: x.attrs, after: null, type: x.type, name: x.name, destroyMode: true };
      });
    } else changes = changes.concat(orphans);
    if (o.refreshOnly) changes = [];
    changes.forEach(c => { c.type = c.type || c.r.type; c.name = c.name || c.r.name; c.cbd = !!(c.r && c.r.lifecycle.cbd); });
    if (o.targets && o.targets.length) {
      const hit = (a) => o.targets.some(t => a === t || resAddr(a) === t || a.startsWith(t + ".") || a.startsWith(t + "["));
      changes = changes.filter(c => hit(c.addr));
      P.warns.push({ sev: "warn", summary: "Resource targeting is in effect", detail: "You are creating a plan with the -target option, which means that the result of this plan may not represent all of the changes requested by the current configuration.\n\nThe -target option is not for routine use, and is provided only for exceptional situations such as recovering from errors or mistakes, or when Terraform specifically suggests to use it as part of an error message." });
    }
    P.changes = changes.sort((a, b) => a.addr < b.addr ? -1 : 1);
    if (P.diags.length) return P;
    // outputs
    const outs = tree.root.outputs;
    Object.values(outs).forEach(out => {
      const before = cur.outputs[out.name]; let after;
      if (o.destroy) after = undefined;
      else { try { after = ctx.evAt(out.e, ctx.scope(ctx.root), out.file, out.vline || out.line); } catch (x) { if (x.diag) { P.diags.push(x); return; } throw x; } }
      const same0 = before && after !== undefined && !isU(after) && deq(before.value, after);
      if (!same0 && !(before === undefined && after === undefined)) P.outputs.push({ name: out.name, before: before ? before.value : undefined, after, sensitive: out.sensitive });
    });
    if (!o.destroy) Object.keys(cur.outputs).forEach(k => { if (!outs[k]) P.outputs.push({ name: k, before: cur.outputs[k].value, after: undefined, sensitive: cur.outputs[k].sensitive }); });
    if (o.refreshOnly) P.outputs = [];
    P.outputs.sort((a, b) => a.name < b.name ? -1 : 1);
    const cnt = { add: 0, change: 0, destroy: 0, import: 0, replace: 0 };
    P.changes.forEach(c => {
      if (c.action === "create") cnt.add++;
      else if (c.action === "update") cnt.change++;
      else if (c.action === "delete") cnt.destroy++;
      else if (c.action === "replace") { cnt.add++; cnt.destroy++; cnt.replace++; }
      else if (c.action === "import") { cnt.import++; if (c.importChanges) cnt.change++; }
    });
    P.counts = cnt;
    P.hasChanges = cnt.add + cnt.change + cnt.destroy + cnt.import > 0 || P.outputs.length > 0 || P.moves.length > 0 || (o.refreshOnly && P.drift.length > 0);
    return P;
  }

  // ======================================================================
  // Rendering values, resource blocks and plans like Terraform does
  // ======================================================================
  const sp = (n) => " ".repeat(n);
  function scal(v, k, sch) {
    if (isU(v)) return "(known after apply)";
    if ((v && v.__sens) || (sch && sch.sens && sch.sens.includes(k))) return "(sensitive value)";
    if (v === null || v === undefined) return "null";
    if (typeof v === "string") return JSON.stringify(v);
    return String(v);
  }
  // a value at an attribute whose symbol sits at column c (name at c+2)
  function val(v, c, sym, k, sch) {
    if (isU(v) || (v && v.__sens) || v == null || typeof v !== "object" || (sch && sch.sens && sch.sens.includes(k))) return scal(v, k, sch);
    if (Array.isArray(v)) {
      if (!v.length) return "[]";
      return "[\n" + v.map(x => `${sp(c + 4)}${sym} ${x && typeof x === "object" && !Array.isArray(x) && !isU(x) ? objBody(x, c + 4, sym) : val(x, c + 4, sym)},`).join("\n") + `\n${sp(c + 2)}]`;
    }
    const ks = Object.keys(v).sort(); if (!ks.length) return "{}";
    const w = Math.max(...ks.map(x => JSON.stringify(x).length));
    return "{\n" + ks.map(x => `${sp(c + 4)}${sym} ${JSON.stringify(x).padEnd(w)} = ${val(v[x], c + 4, sym)}`).join("\n") + `\n${sp(c + 2)}}`;
  }
  function objBody(o, c, sym) { // an object element inside a list: "{" attrs "}"
    const ks = Object.keys(o).filter(k => !blankV(o[k])).sort(); const w = ks.length ? Math.max(...ks.map(k => k.length)) : 0;
    return "{\n" + ks.map(k => `${sp(c + 4)}${sym} ${k.padEnd(w)} = ${val(o[k], c + 4, sym)}`).join("\n") + `\n${sp(c + 2)}}`;
  }
  // attribute lines for one resource change: [{k, line}] where line is the text after the padded key
  function attrLines(ch, sch) {
    const L = []; const B = ch.before || {}, A = ch.after || {};
    const keys = [...new Set(Object.keys(B).concat(Object.keys(A)))].sort();
    const c = 6;
    if (ch.action === "create") keys.forEach(k => { if (A[k] == null || blankV(A[k])) return; L.push({ k, sym: "+", v: val(A[k], c, "+", k, sch) }); });
    else if (ch.action === "delete") keys.forEach(k => { if (B[k] == null || blankV(B[k])) return; L.push({ k, sym: "-", v: val(B[k], c, "-", k, sch) + " -> null" }); });
    else {
      let hidden = 0;
      keys.forEach(k => {
        const b = B[k], a = A[k];
        const changed = isU(a) ? !(b == null && false) : !same(a, b) && !(blankV(a) && blankV(b));
        if (!changed) { if ((sch && sch.ident.includes(k)) && b != null) L.push({ k, sym: " ", v: scal(b, k, sch) }); else if (b != null && !blankV(b)) hidden++; return; }
        const force = (ch.force || []).includes(k) ? " # forces replacement" : "";
        if (isU(a)) { L.push({ k, sym: "~", v: `${scal(b, k, sch)} -> (known after apply)${force}` }); return; }
        if (sch && sch.args[k] && sch.args[k].blk && Array.isArray(a) && Array.isArray(b) && a.length === 1 && b.length === 1) { L.push({ k, blk: true, lines: blockDiff(b[0], a[0], c), sym: "~" }); return; }
        if (a && typeof a === "object" && !Array.isArray(a) && b && typeof b === "object" && !Array.isArray(b)) { L.push({ k, sym: "~", v: mapDiff(b, a, c) + force }); return; }
        if (Array.isArray(a) || Array.isArray(b)) { L.push({ k, sym: "~", v: listDiff(b || [], a || [], c) + force }); return; }
        if (a == null || blankV(a)) { L.push({ k, sym: "-", v: `${scal(b, k, sch)} -> null${force}` }); return; }
        if (b == null) { L.push({ k, sym: "+", v: `${scal(a, k, sch)}${force}` }); return; }
        L.push({ k, sym: "~", v: `${scal(b, k, sch)} -> ${scal(a, k, sch)}${force}` });
      });
      L.hidden = hidden;
    }
    return L;
  }
  function mapDiff(b, a, c) {
    const ks = [...new Set(Object.keys(b).concat(Object.keys(a)))].sort(); const w = Math.max(...ks.map(x => JSON.stringify(x).length)); let hid = 0; const out = [];
    ks.forEach(k => {
      const kk = JSON.stringify(k).padEnd(w);
      if (!(k in b)) out.push(`${sp(c + 4)}+ ${kk} = ${scal(a[k])}`);
      else if (!(k in a)) out.push(`${sp(c + 4)}- ${kk} = ${scal(b[k])} -> null`);
      else if (!same(a[k], b[k])) out.push(`${sp(c + 4)}~ ${kk} = ${scal(b[k])} -> ${scal(a[k])}`);
      else hid++;
    });
    if (hid) out.push(`${sp(c + 6)}# (${hid} unchanged element${hid > 1 ? "s" : ""} hidden)`);
    return "{\n" + out.join("\n") + `\n${sp(c + 2)}}`;
  }
  function listDiff(b, a, c) {
    const key = (x) => JSON.stringify(normV(cmpNorm(x)));
    const bk = b.map(key), ak = a.map(key); const out = []; let hid = 0;
    b.forEach((x, i) => { if (!ak.includes(bk[i])) out.push(`${sp(c + 4)}- ${x && typeof x === "object" ? objBody(x, c + 4, "-") : scal(x)},`); else hid++; });
    a.forEach((x, i) => { if (!bk.includes(ak[i])) out.push(`${sp(c + 4)}+ ${x && typeof x === "object" ? objBody(x, c + 4, "+") : scal(x)},`); });
    if (hid) out.push(`${sp(c + 6)}# (${hid} unchanged element${hid > 1 ? "s" : ""} hidden)`);
    return "[\n" + out.join("\n") + `\n${sp(c + 2)}]`;
  }
  function blockDiff(b, a, c) {
    const ks = [...new Set(Object.keys(b).concat(Object.keys(a)))].sort(); const out = []; let hid = 0;
    const ch = ks.filter(k => !same(a[k], b[k]) && !(blankV(a[k]) && blankV(b[k])));
    const w = ch.length ? Math.max(...ch.map(k => k.length)) : 0;
    ks.forEach(k => { if (ch.includes(k)) out.push(`${sp(c + 4)}~ ${k.padEnd(w)} = ${scal(b[k])} -> ${scal(a[k])}`); else if (!blankV(b[k])) hid++; });
    if (hid) out.push(`${sp(c + 6)}# (${hid} unchanged attribute${hid > 1 ? "s" : ""} hidden)`);
    return out.join("\n");
  }
  function renderChange(ch, head) {
    const sch = SCH[ch.type];
    const L = attrLines(ch, sch);
    const symH = { create: "  +", update: "  ~", delete: "  -", replace: ch.cbd ? "+/-" : "-/+", import: ch.importChanges ? "  ~" : "   ", noop: "   ", drift: "  ~", moved: "   " }[head || ch.action];
    const w = Math.max(0, ...L.filter(x => !x.blk).map(x => x.k.length));
    const out = [`${symH} resource "${ch.type}" "${ch.name}" {`];
    L.forEach(x => { if (!x.blk) out.push(`${sp(6)}${x.sym} ${x.k.padEnd(w)} = ${x.v}`); });
    if (L.hidden) out.push(`${sp(8)}# (${L.hidden} unchanged attribute${L.hidden > 1 ? "s" : ""} hidden)`);
    L.forEach(x => { if (x.blk) out.push("", `${sp(6)}~ ${x.k} {`, x.lines, `${sp(8)}}`); });
    out.push(`${sp(4)}}`);
    return out.join("\n");
  }
  const LEGEND = { create: "  + create", update: "  ~ update in-place", delete: "  - destroy", replace: "-/+ destroy and then create replacement", cbd: "+/- create replacement and then destroy" };
  function outVal(v, sens) { if (sens) return "(sensitive value)"; return val(v, 0, "+"); }
  function renderPlan(W, dir, P, opts) {
    const out = [];
    if (P.lines.length) out.push(...P.lines);
    const o = P.o;
    // drift
    const relevant = o.refreshOnly ? P.drift : P.drift.filter(d => { if (d.kind === "deleted") return true; const c = P.changes.find(x => x.addr === d.addr); return !!c && (c.action === "replace" || c.action === "delete" || (c.changed || []).some(k => d.changed.includes(k))); });
    if (relevant.length) {
      out.push("", "Note: Objects have changed outside of Terraform", "", "Terraform detected the following changes made outside of Terraform since the", 'last "terraform apply" which may have affected this plan:', "");
      relevant.forEach(d => {
        if (d.kind === "deleted") out.push(`  # ${d.addr} has been deleted`, `  - resource "${d.type}" "${d.name}" {`, `      - id = ${JSON.stringify(d.before.id)} -> null`, `${sp(8)}# (${Math.max(0, Object.keys(d.before).length - 1)} unchanged attributes hidden)`, `    }`, "");
        else out.push(`  # ${d.addr} has changed`, renderChange({ type: d.type, name: d.name, action: "update", before: d.before, after: d.after }, "drift"), "");
      });
      if (o.refreshOnly) out.push("", "This is a refresh-only plan, so Terraform will not take any actions to undo", "these. If you were expecting these changes then you can apply this plan to", "record the updated values in the Terraform state without changing any remote", "objects.");
      else out.push("", "Unless you have made equivalent changes to your configuration, or ignored the", "relevant attributes using ignore_changes, the following plan may include", "actions to undo or respond to these changes.", "", RULE);
    }
    const acts = P.changes.filter(c => c.action !== "noop");
    const movedOnly = P.moves.filter(m => !acts.some(c => c.addr === m.to));
    if (o.refreshOnly) {
      if (!P.drift.length) out.push("", "No changes. Your infrastructure still matches the configuration.", "", "Terraform has checked that the real remote objects still match the result of", "your most recent changes, and found no differences.");
      else if (!opts.noFooter) out.push("", "Would you like to update the Terraform state to reflect these detected", "changes?");
      return out;
    }
    if (!acts.length && !P.outputs.length && !P.moves.length) {
      out.push("", "No changes. Your infrastructure matches the configuration.", "", "Terraform has compared your real infrastructure against your configuration", "and found no differences, so no changes are needed.");
      return out;
    }
    const kinds = new Set(acts.map(c => c.action === "replace" && c.cbd ? "cbd" : c.action === "import" ? (c.importChanges ? "update" : null) : c.action).filter(Boolean));
    if (kinds.size) {
      out.push("", "Terraform used the selected providers to generate the following execution", "plan. Resource actions are indicated with the following symbols:");
      ["create", "update", "delete", "replace", "cbd"].forEach(k => { if (kinds.has(k)) out.push(LEGEND[k]); });
    }
    if (acts.length || movedOnly.length) out.push("", "Terraform will perform the following actions:", "");
    P.changes.forEach(c => {
      const mv = P.moves.find(m => m.to === c.addr);
      if (c.action === "noop") {
        if (mv) out.push(`  # ${mv.from} has moved to ${c.addr}`, renderChange(Object.assign({}, c, { after: c.before }), "moved"), "");
        return;
      }
      const why = { create: "will be created", update: "will be updated in-place", delete: "will be destroyed", replace: "must be replaced", import: c.importChanges ? "will be updated in-place" : "will be imported" }[c.action];
      out.push(`  # ${c.addr} ${why}`);
      if (c.orphan) out.push(`  # (because ${c.addr} is not in configuration)`);
      if (c.forcedByFlag) out.push(`  # (replace requested by the -replace option)`);
      if (mv) out.push(`  # (moved from ${mv.from})`);
      if (c.action === "import") out.push(`  # (imported from "${c.importing}")`);
      out.push(renderChange(c), "");
    });
    const n = P.counts;
    if (acts.length || P.moves.length) out.push(`Plan: ${n.import ? n.import + " to import, " : ""}${n.add} to add, ${n.change} to change, ${n.destroy} to destroy.`);
    if (P.outputs.length) {
      out.push("", "Changes to Outputs:");
      P.outputs.forEach(x => {
        if (x.before === undefined) out.push(`  + ${x.name} = ${outVal(x.after, x.sensitive)}`);
        else if (x.after === undefined) out.push(`  - ${x.name} = ${outVal(x.before, x.sensitive)} -> null`);
        else out.push(`  ~ ${x.name} = ${x.sensitive ? "(sensitive value)" : scal(x.before)} -> ${outVal(x.after, x.sensitive)}`);
      });
      if (!acts.length) out.push("", "You can apply this plan to save these new output values to the Terraform", "state, without changing any real infrastructure.");
    }
    return out;
  }

  // ======================================================================
  // Applying
  // ======================================================================
  const dur = (s) => s < 60 ? s + "s" : Math.floor(s / 60) + "m" + (s % 60 ? (s % 60) + "s" : "");
  function progress(out, addr, verb, total) {
    const step = Math.max(10, Math.ceil(total / 6 / 10) * 10);
    for (let t = step; t < total; t += step) out.push(`${addr}: Still ${verb}... [${dur(t)} elapsed]`);
  }
  function finalAttrs(type, desired) {
    const sch = SCH[type]; const a = Object.assign({}, desired);
    Object.entries(sch.args).forEach(([k, d]) => { if (isU(a[k])) a[k] = d.oc ? ({ sku_name: "GP_Standard_D2s_v3", storage_mb: 32768, administrator_login: "psqladmin", zone: "1" }[k] || null) : null; });
    a.id = sch.id(a); Object.assign(a, sch.comp(a));
    return a;
  }
  function doApply(W, dir, P, ctx, out) {
    const st = P.state; let total = 0; const res = { added: 0, changed: 0, destroyed: 0, imported: 0, err: null };
    const tick = (s) => { total += s; };
    const rank = (c) => (SCH[c.type] || { rank: 5 }).rank;
    const destroyFirst = P.changes.filter(c => c.action === "delete" || (c.action === "replace" && !c.cbd)).sort((a, b) => rank(b) - rank(a) || (a.addr < b.addr ? 1 : -1));
    const ups = P.changes.filter(c => ["create", "update", "replace", "import"].includes(c.action)).sort((a, b) => rank(a) - rank(b) || (a.addr < b.addr ? -1 : 1));
    const late = P.changes.filter(c => c.action === "replace" && c.cbd);
    const del = (c, verb) => {
      const sch = SCH[c.type], id = c.before.id; const d = (sch ? sch.dur.delete : 5);
      out.push(`${c.addr}: Destroying... [id=${id}]`); progress(out, c.addr, "destroying", d);
      delete W.tf.cloud.res[id]; delete st.res[c.addr]; tick(d);
      out.push(`${c.addr}: Destruction complete after ${dur(d)}`);
      if (verb !== "replace") res.destroyed++;
    };
    try {
      destroyFirst.forEach(c => { del(c, c.action === "replace" ? "replace" : "delete"); if (c.action === "replace") res.destroyed++; });
      for (const c of ups) {
        const sch = SCH[c.type];
        const tree = P.tree; const ctx2 = new Ctx(W, tree, st, { vars: P.vars, ws: P.ws, replace: [] });
        Object.assign(ctx2.imports, ctx.imports);
        const mi = ctx2.mods().find(m => m.path === c.mi.path);
        let pl; try { pl = ctx2.planInst(mi, c.r, c.key); } catch (x) { res.err = x; break; }
        if (c.action === "import") {
          out.push(`${c.addr}: Importing... [id=${c.importing}]`, `${c.addr}: Import complete [id=${c.importing}]`);
          const ca = clone(W.tf.cloud.res[c.importing].attrs);
          st.res[c.addr] = { addr: c.addr, mode: "managed", type: c.type, name: c.name, module: c.mi.path ? c.mi.path.slice(0, -1) : "", key: c.key, attrs: ca };
          res.imported++;
          if (!c.importChanges) continue;
        }
        const desired = Object.assign({}, pl.after);
        if (c.action === "replace" || c.action === "create") Object.keys(desired).forEach(k => { if (isU(desired[k]) && !(k in sch.args)) delete desired[k]; });
        const unk = Object.keys(sch.args).filter(k => isU(desired[k]) && !sch.args[k].oc);
        if (unk.length) { res.err = { summary: "Provider produced inconsistent final plan", detail: `When expanding the plan for ${c.addr} to include new values learned so far during apply, provider "registry.terraform.io/hashicorp/azurerm" produced an invalid new value for .${unk[0]}: was cty.UnknownVal, but now unknown.` }; break; }
        if (c.action === "create" || c.action === "replace") {
          const a = finalAttrs(c.type, desired);
          if (W.tf.cloud.res[a.id] && !(c.action === "replace" && c.before && c.before.id === a.id && !c.cbd)) {
            out.push(`${c.addr}: Creating...`);
            res.err = { summary: `A resource with the ID "${a.id}" already exists - to be managed via Terraform this resource needs to be imported into the State. Please see the resource documentation for "${c.type}" for more information.`, detail: "", file: c.r.file, line: c.r.line, ctx: blockCtx(c.r), with: c.addr };
            break;
          }
          const d = sch.dur.create; out.push(`${c.addr}: Creating...`); progress(out, c.addr, "creating", d);
          W.tf.cloud.res[a.id] = { type: c.type, attrs: clone(a), created: ++W.tf.cloud.seq, by: "terraform" };
          st.res[c.addr] = { addr: c.addr, mode: "managed", type: c.type, name: c.name, module: c.mi.path ? c.mi.path.slice(0, -1) : "", key: c.key, attrs: a };
          tick(d); out.push(`${c.addr}: Creation complete after ${dur(d)} [id=${a.id}]`);
          res.added++;
        } else {
          const prev = st.res[c.addr].attrs; const a = Object.assign({}, prev, desired); Object.keys(a).forEach(k => { if (isU(a[k])) a[k] = prev[k]; });
          const d = sch.dur.update; out.push(`${c.addr}: Modifying... [id=${prev.id}]`); progress(out, c.addr, "modifying", d);
          const cr = W.tf.cloud.res[prev.id]; if (cr) cr.attrs = clone(a);
          st.res[c.addr].attrs = a; tick(d); out.push(`${c.addr}: Modifications complete after ${dur(d)} [id=${prev.id}]`);
          res.changed++;
        }
      }
      if (!res.err) late.forEach(c => { const old = { addr: c.addr + " (deposed object " + E.hex(c.addr, 8) + ")", type: c.type, before: c.before }; const sch = SCH[c.type]; out.push(`${old.addr}: Destroying... [id=${c.before.id}]`); delete W.tf.cloud.res[c.before.id]; tick(sch.dur.delete); out.push(`${old.addr}: Destruction complete after ${dur(sch.dur.delete)}`); res.destroyed++; });
    } catch (x) { if (x && (x.diag || x.evalErr)) res.err = x; else throw x; }
    // outputs with what is known now
    if (!res.err) {
      const ctx3 = new Ctx(W, P.tree, st, { vars: P.vars, ws: P.ws });
      const outs = {};
      if (!P.o.destroy) Object.values(P.tree.root.outputs).forEach(o => { try { const v = ctx3.evAt(o.e, ctx3.scope(ctx3.root), o.file, o.vline || o.line); if (!isU(v) && v !== null) outs[o.name] = { value: v, sensitive: o.sensitive }; } catch (x) { /* keep going */ } });
      st.outputs = outs;
    }
    res.seconds = total;
    return res;
  }

  // ======================================================================
  // fmt: canonical indentation and aligned "=" signs
  // ======================================================================
  function delta(t) {
    let d = 0, q = false;
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { if (c === "\\") { i++; continue; } if (c === '"') q = false; continue; }
      if (c === '"') { q = true; continue; }
      if (c === "#" || (c === "/" && t[i + 1] === "/")) break;
      if ("{[(".includes(c)) d++; else if ("}])".includes(c)) d--;
    }
    return d;
  }
  function fmtHcl(src) {
    const lines = String(src).replace(/\r/g, "").split("\n");
    const out = [], meta = []; let depth = 0, hd = null;
    for (const raw of lines) {
      if (hd) { out.push(raw); meta.push(null); if (raw.trim() === hd) hd = null; continue; }
      let t = raw.trim();
      if (!t) { out.push(""); meta.push(null); continue; }
      const lead = (t.match(/^[}\])]+/) || [""])[0].length;
      const ind = Math.max(0, depth - lead);
      const m = t.match(/^([A-Za-z_][A-Za-z0-9_-]*|"[^"]*")\s*=(?!=|>)\s*(.*)$/);
      const d = delta(t);
      if (m) t = m[1] + " = " + m[2];
      else t = t.replace(/^([A-Za-z_][A-Za-z0-9_-]*(?:\s+"[^"]*")*)\s*\{\s*\}$/, "$1 {}").replace(/^([A-Za-z_][A-Za-z0-9_-]*(?:\s+(?:"[^"]*"|[A-Za-z_][A-Za-z0-9_-]*))*)\s*\{$/, "$1 {");
      out.push("  ".repeat(ind) + t);
      meta.push(m && d === 0 && !/<<-?[A-Za-z_]+\s*$/.test(t) ? { ind, key: m[1] } : null);
      depth = Math.max(0, depth + d);
      const h = t.match(/<<-?([A-Za-z_][A-Za-z0-9_]*)\s*$/); if (h) hd = h[1];
    }
    for (let i = 0; i < out.length;) {
      if (!meta[i]) { i++; continue; }
      let j = i; while (j < out.length && meta[j] && meta[j].ind === meta[i].ind) j++;
      const w = Math.max(...meta.slice(i, j).map(x => x.key.length));
      for (let k = i; k < j; k++) { const x = meta[k]; out[k] = "  ".repeat(x.ind) + x.key.padEnd(w) + " = " + out[k].trim().slice(x.key.length).replace(/^\s*=\s*/, ""); }
      i = j;
    }
    let res = out.map(l => l.replace(/\s+$/, "")).join("\n").replace(/^\n+/, "").replace(/\n*$/, "\n");
    return res;
  }

  // ======================================================================
  // HCL rendering of an object (state show, generated config)
  // ======================================================================
  function hclAttrs(attrs, sch, c, opt) {
    const ks = Object.keys(attrs).filter(k => !(opt && opt.skip && opt.skip(k, attrs[k]))).sort();
    const simple = ks.filter(k => !(sch && sch.args[k] && sch.args[k].blk && Array.isArray(attrs[k])));
    const w = simple.length ? Math.max(...simple.map(k => k.length)) : 0;
    const out = [];
    simple.forEach(k => { const v = attrs[k]; out.push(`${sp(c)}${k.padEnd(w)} = ${v && v.__sens || (sch && sch.sens && sch.sens.includes(k)) ? "(sensitive value)" : hv(v, c)}`); });
    ks.filter(k => !simple.includes(k)).forEach(k => attrs[k].forEach(o => { out.push("", `${sp(c)}${k} {`, ...hclAttrs(o, null, c + 4).map(x => x), `${sp(c)}}`); }));
    return out;
  }
  function hv(v, c) {
    if (v == null) return "null";
    if (Array.isArray(v)) { if (!v.length) return "[]"; return "[\n" + v.map(x => `${sp(c + 4)}${x && typeof x === "object" ? "{\n" + hclAttrs(x, null, c + 8).join("\n") + `\n${sp(c + 4)}}` : hv(x, c + 4)},`).join("\n") + `\n${sp(c)}]`; }
    if (typeof v === "object") { const ks = Object.keys(v).sort(); if (!ks.length) return "{}"; const w = Math.max(...ks.map(k => JSON.stringify(k).length)); return "{\n" + ks.map(k => `${sp(c + 4)}${JSON.stringify(k).padEnd(w)} = ${hv(v[k], c + 4)}`).join("\n") + `\n${sp(c)}}`; }
    return typeof v === "string" ? JSON.stringify(v) : String(v);
  }
  function stateShow(x) {
    const sch = SCH[x.type];
    return [`# ${x.addr}:`, `resource "${x.type}" "${x.name}" {`, ...hclAttrs(Object.fromEntries(Object.entries(x.attrs).filter(([, v]) => v !== null)), sch, 4), "}"].join("\n");
  }

  // ======================================================================
  // The terraform command
  // ======================================================================
  const TV = ["out", "var", "var-file", "target", "replace", "chdir", "lock-timeout", "backend-config", "parallelism", "state", "generate-config-out", "json"];
  function tfFlags(args) {
    const f = { _: [] }; const multi = ["var", "var-file", "target", "replace", "backend-config"];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const m = a.match(/^--?([A-Za-z][A-Za-z0-9-]*)(?:=(.*))?$/);
      if (!m) { f._.push(a); continue; }
      let k = m[1], v = m[2];
      if (v === undefined && ["var", "var-file", "target", "replace", "out", "backend-config", "lock-timeout", "generate-config-out"].includes(k) && i + 1 < args.length && !/^-/.test(args[i + 1])) v = args[++i];
      if (v === undefined) v = true;
      if (multi.includes(k)) { (f[k] = f[k] || []).push(v); f.order = f.order || []; if (k === "var" || k === "var-file") f.order.push(k === "var" ? { v } : { file: v }); }
      else f[k] = v;
    }
    return f;
  }
  const bad = (W, dir, d, files) => box(W, dir, d, files);
  function diagText(W, dir, ds, files) { return ds.map(d => box(W, dir, d, files)).join("\n"); }
  function logEntry(W, e) { W.tf.log.push(Object.assign({ at: W.now }, e)); if (W.tf.log.length > 200) W.tf.log.shift(); }
  function lockCheck(W, ref, f) {
    if (!ref.remote || f.lock === "false") return null;
    const L = W.tf.locks[ref.key]; if (!L) return null;
    return { summary: "Error acquiring the state lock", detail: `Error message: state blob is already locked\nLock Info:\n  ID:        ${L.id}\n  Path:      ${ref.key}\n  Operation: ${L.op}\n  Who:       ${L.who}\n  Version:   ${TFV}\n  Created:   ${L.created}\n  Info:      ${L.info || ""}\n\n\nTerraform acquires a state lock to protect the state from being written\nby multiple users at the same time. Please resolve the issue above and try\nagain. For most commands, you can disable locking with the "-lock=false"\nflag, but this is not recommended.`, lock: true };
  }
  function planOpts(W, dir, f) {
    return { ws: (dirRec(W, dir) || {}).ws || "default", cliVars: f.order || [], targets: f.target || [], replace: f.replace || [], refreshOnly: f["refresh-only"] === true, destroy: f.destroy === true, refresh: f.refresh === "false" ? false : true, genOut: f["generate-config-out"] };
  }
  function summarize(P) { const c = P.counts || {}; return { add: c.add || 0, change: c.change || 0, destroy: c.destroy || 0, replace: c.replace || 0, import: c.import || 0, moves: (P.moves || []).length, drift: (P.drift || []).length, outputs: (P.outputs || []).length, noChanges: !P.hasChanges, refreshOnly: !!P.o.refreshOnly, destroyMode: !!P.o.destroy, targets: (P.o.targets || []).length, ws: P.ws, vars: P.vars ? clone(P.vars) : null, changes: (P.changes || []).filter(c => c.action !== "noop").map(c => ({ addr: c.addr, action: c.action, force: c.force || [], changed: c.changed || [] })) }; }
  function generated(W, P) {
    const blocks = P.gen.map(g => {
      const c = W.tf.cloud.res[g.id]; if (!c) return null;
      const sch = SCH[c.type]; const a = {};
      Object.keys(sch.args).forEach(k => { if (c.attrs[k] !== undefined && !(sch.sens || []).includes(k)) a[k] = c.attrs[k]; });
      return [`# __generated__ by Terraform from "${g.id}"`, `resource "${g.pa.type}" "${g.pa.name}" {`, ...hclAttrs(a, sch, 2, { skip: (k, v) => v === null }).map(l => l.replace(/^(\s+)"([A-Za-z_][A-Za-z0-9_-]*)"(\s*)=/, "$1$2$3=")), "}"].join("\n");
    }).filter(Boolean);
    return fmtHcl(`# __generated__ by Terraform\n# Please review these resources and move them into your main configuration files.\n\n` + blocks.join("\n\n") + "\n");
  }
  function cmdPlan(W, dir, f, ctx, mode) {
    const t = E.tx(W);
    const o = planOpts(W, dir, f); if (mode === "destroy") o.destroy = true;
    const ref0 = stateRef(W, dir, o.ws);
    const out = [];
    const isRemote = ref0.remote;
    const lk = (() => { const tree = loadTree(W, dir); return !tree.diags.length && !initProblem(W, dir, tree) ? lockCheck(W, ref0, f) : null; })();
    if (isRemote && f.lock !== "false" && !lk) out.push("Acquiring state lock. This may take a few moments...");
    if (lk) { logEntry(W, { cmd: mode || "plan", dir, ws: o.ws, ok: false, errors: [lk.summary], lockErr: true }); return { err: true, out: box(W, dir, lk) }; }
    const P = makePlan(W, dir, o);
    if (P.diags.length) {
      logEntry(W, { cmd: mode || "plan", dir, ws: P.ws || o.ws, ok: false, errors: P.diags.map(d => d.summary), novar: P.diags.some(d => d.novar), refreshOnly: o.refreshOnly, destroyMode: o.destroy, needInit: !!P.needInit, vars: P.vars ? clone(P.vars) : null });
      return { err: true, out: out.concat(P.lines.length ? P.lines.concat("") : []).concat(diagText(W, dir, P.warns.concat(P.diags), P.snap)).join("\n") };
    }
    if (P.gen) {
      const path = E.norm(W, dir + "/" + P.o.genOut);
      if (E.read(W, path) != null) return { err: true, out: box(W, dir, { summary: "Target generated file already exists", detail: `Terraform can only write generated config into a new file. Either choose a different target location or move all existing configuration out of the target file, delete it and try again.` }) };
      E.writeFile(ctx, path, generated(W, P), false);
      const P2 = makePlan(W, dir, o);
      if (P2.diags.length) return { err: true, out: diagText(W, dir, P2.diags, P2.snap) };
      const txt = renderPlan(W, dir, P2, {});
      logEntry(W, Object.assign({ cmd: "plan", dir, ok: true, gen: P.o.genOut }, summarize(P2)));
      return out.concat(txt, "", box(W, dir, { sev: "warn", summary: "Config generation is experimental", detail: `Generating configuration during import is currently experimental, and the generated configuration format may change in future versions.` }), "", RULE, "", `Terraform has generated configuration and written it to ${P.o.genOut}. Please review the configuration and edit it as necessary before adding it to version control.`, "", `Note: You didn't use the -out option to save this plan, so Terraform can't guarantee to take exactly these actions if you run "terraform apply" now.`).join("\n");
    }
    out.push(...renderPlan(W, dir, P, {}));
    if (P.warns.length) out.push("", diagText(W, dir, P.warns, P.snap));
    const code = f["detailed-exitcode"] && P.hasChanges ? 2 : 0;
    if (f.out && f.out !== true) {
      const path = E.norm(W, dir + "/" + f.out);
      W.tf.plans[path] = { o, snap: P.snap, serial: P.priorSerial, lineage: P.lineage, ref: P.ref, dir, hasChanges: P.hasChanges, summary: summarize(P), at: W.now };
      const r = E.writeFile(ctx, path, "PK\u0003\u0004 terraform binary plan (zip). Read it with: terraform show " + f.out + "\n", false); if (r) return r;
      if (P.hasChanges || !o.refreshOnly) out.push("", RULE, "", `Saved the plan to: ${f.out}`, "", "To perform exactly these actions, run the following command to apply:", `    terraform apply ${/^[\w.-]+$/.test(f.out) ? JSON.stringify(f.out) : JSON.stringify(f.out)}`);
    } else if (P.hasChanges) out.push("", RULE, "", `Note: You didn't use the -out option to save this plan, so Terraform can't guarantee to take exactly these actions if you run "terraform apply" now.`);
    if (isRemote && f.lock !== "false") out.push("Releasing state lock. This may take a few moments...");
    logEntry(W, Object.assign({ cmd: mode === "destroy" ? "plan" : "plan", dir, ok: true, saved: f.out && f.out !== true ? E.norm(W, dir + "/" + f.out) : null, detailed: !!f["detailed-exitcode"] }, summarize(P)));
    return { out: out.join("\n"), code };
  }
  function cmdApply(W, dir, f, ctx, mode) {
    const t = E.tx(W);
    const planFile = f._[0];
    let o, snap = null, saved = null;
    if (planFile) {
      const path = E.norm(W, dir + "/" + planFile);
      saved = W.tf.plans[path];
      if (!saved || E.read(W, path) == null || !/^PK/.test(E.read(W, path))) return { err: true, out: box(W, dir, { summary: "Failed to load \"" + planFile + "\" as a plan file", detail: `Error: stat ${planFile}: no such file or directory` }) };
      if (f.var || f["var-file"]) return { err: true, out: box(W, dir, { summary: "Can't set variables when applying a saved plan", detail: "The -var and -var-file options cannot be used when applying a saved plan file, because a saved plan includes the variable values that were set when it was created." }) };
      o = Object.assign({}, saved.o); snap = saved.snap;
    } else { o = planOpts(W, dir, f); if (mode === "destroy") o.destroy = true; }
    const ref0 = stateRef(W, dir, o.ws);
    const tree0 = loadTree(W, dir, snap);
    const lk = !tree0.diags.length && !initProblem(W, dir, tree0) ? lockCheck(W, ref0, f) : null;
    if (lk) { logEntry(W, { cmd: "apply", dir, ws: o.ws, ok: false, errors: [lk.summary], lockErr: true }); return { err: true, out: box(W, dir, lk) }; }
    const out = [];
    if (ref0.remote && f.lock !== "false") out.push("Acquiring state lock. This may take a few moments...");
    if (saved) {
      const cur = (() => { try { return readState(W, ref0); } catch (e) { return { meta: {} }; } })();
      if ((cur.meta.serial || 0) !== (saved.serial || 0) || (saved.lineage && cur.meta.lineage !== saved.lineage)) {
        logEntry(W, { cmd: "apply", dir, ws: o.ws, ok: false, errors: ["Saved plan is stale"] });
        return { err: true, out: box(W, dir, { summary: "Saved plan is stale", detail: "The given plan file can no longer be applied because the state was changed by\nanother operation after the plan was created." }) };
      }
    }
    const P = makePlan(W, dir, o, snap);
    if (P.diags.length) { logEntry(W, { cmd: "apply", dir, ws: P.ws || o.ws, ok: false, errors: P.diags.map(d => d.summary), novar: P.diags.some(d => d.novar), vars: P.vars ? clone(P.vars) : null }); return { err: true, out: out.concat(P.lines.length ? P.lines.concat("") : []).concat(diagText(W, dir, P.warns.concat(P.diags), P.snap)).join("\n") }; }
    if (!saved) {
      out.push(...renderPlan(W, dir, P, { noFooter: true }));
      if (P.warns.length) out.push("", diagText(W, dir, P.warns, P.snap));
      if (!P.hasChanges) {
        if (P.drift.length) { const ns = P.state; ns.meta = { serial: P.priorSerial, lineage: P.lineage }; writeState(W, P.ref, ns); }
        logEntry(W, Object.assign({ cmd: "apply", dir, ok: true, applied: false }, summarize(P)));
        out.push("", `${o.destroy ? "Destroy" : "Apply"} complete! Resources: 0 ${o.destroy ? "destroyed" : "added, 0 changed, 0 destroyed"}.`);
        return out.join("\n");
      }
      if (f["auto-approve"] !== true) {
        const q = o.destroy ? ["", "Do you really want to destroy all resources?", "  Terraform will destroy all your managed infrastructure, as shown above.", "  There is no undo. Only 'yes' will be accepted to confirm.", "", "  Enter a value: "] : o.refreshOnly ? ["", "Would you like to update the Terraform state to reflect these detected changes?", "  Terraform will write these changes to the state without modifying any real infrastructure.", "  There is no undo. Only 'yes' will be accepted to confirm.", "", "  Enter a value: "] : ["", "Do you want to perform these actions" + (P.ws && P.ws !== "default" ? ` in workspace "${P.ws}"` : "") + "?", "  Terraform will perform the actions described above.", "  Only 'yes' will be accepted to approve.", "", "  Enter a value: "];
        out.push(...q);
        const ans = String(ctx.stdin || "").trim();
        if (ans !== "yes") {
          out[out.length - 1] += ans;
          out.push("", o.destroy ? "Destroy cancelled." : "Apply cancelled.");
          logEntry(W, { cmd: "apply", dir, ws: P.ws, ok: false, errors: ["cancelled"], cancelled: true });
          return { err: true, code: 1, out: out.join("\n"), note: t("This simulated terminal has no keyboard prompt. Approve with <code>-auto-approve</code>, pipe the answer (<code>echo yes | terraform apply</code>), or, best, apply a saved plan: <code>terraform plan -out=tfplan</code> then <code>terraform apply tfplan</code>.", "לטרמינל המדומה אין prompt מהמקלדת. אשר עם <code>-auto-approve</code>, העבר את התשובה ב-pipe (<code>echo yes | terraform apply</code>), או, הכי טוב, עשה apply לתוכנית שמורה: <code>terraform plan -out=tfplan</code> ואז <code>terraform apply tfplan</code>.") };
        }
        out[out.length - 1] += "yes";
      }
      out.push("");
    }
    let R;
    if (o.refreshOnly) { R = { added: 0, changed: 0, destroyed: 0, imported: 0 }; }
    else R = doApply(W, dir, P, P.ctx, out);
    // write state (even after a partial failure, like Terraform)
    const ref = P.ref; const newSt = P.state; newSt.meta = { serial: P.priorSerial, lineage: P.lineage };
    if (o.refreshOnly) newSt.outputs = P.prior.outputs;
    writeState(W, ref, newSt);
    if (ctx.session && ctx.session.tick) ctx.session.tick(Math.min(60, R.seconds || 1)); else W.now += R.seconds || 1;
    if (R.err) {
      out.push("", box(W, dir, R.err, P.snap));
      logEntry(W, { cmd: "apply", dir, ws: P.ws, ok: false, errors: [R.err.summary], partial: R });
      return { err: true, out: out.join("\n") };
    }
    if (saved) delete W.tf.plans[E.norm(W, dir + "/" + planFile)];
    if (out.length && out[out.length - 1] !== "") out.push("");
    if (o.destroy) out.push(`Destroy complete! Resources: ${R.destroyed} destroyed.`);
    else out.push(`Apply complete! Resources: ${R.imported ? R.imported + " imported, " : ""}${R.added} added, ${R.changed} changed, ${R.destroyed} destroyed.`);
    const outs = Object.keys(newSt.outputs).sort();
    if (outs.length && !o.destroy) { out.push("", "Outputs:", ""); outs.forEach(k => out.push(`${k} = ${newSt.outputs[k].sensitive ? "<sensitive>" : hv(newSt.outputs[k].value, 0)}`)); }
    if (ref.remote && f.lock !== "false") out.push("Releasing state lock. This may take a few moments...");
    logEntry(W, Object.assign({ cmd: "apply", dir, ok: true, applied: true, fromPlan: saved ? E.norm(W, dir + "/" + planFile) : null, result: { added: R.added, changed: R.changed, destroyed: R.destroyed, imported: R.imported } }, summarize(P)));
    return out.join("\n");
  }
  function cmdInit(W, dir, f, ctx) {
    const tree = loadTree(W, dir);
    if (tree.empty) return "Terraform initialized in an empty directory!\n\nThe directory has no Terraform configuration files. You may begin working\nwith Terraform immediately by creating Terraform configuration files.";
    const out = [];
    if (tree.diags.length) { logEntry(W, { cmd: "init", dir, ok: false, errors: tree.diags.map(d => d.summary) }); return { err: true, out: "Initializing the backend...\n\n" + diagText(W, dir, tree.diags, tree.files) + "\n\nThere are some problems with the configuration, described below.\n\nThe Terraform configuration must be valid before initialization so that\nTerraform can determine which modules and providers need to be installed." }; }
    const rec = W.tf.dirs[dir] = W.tf.dirs[dir] || { inited: false, ws: "default" };
    const be = tree.root.terraform.backend;
    let backend = { type: "local", cfg: {} };
    if (be) {
      const cfg = Object.assign({}, be.cfg), extra = {};
      (f["backend-config"] || []).forEach(x => {
        if (x.includes("=")) { const i = x.indexOf("="); cfg[x.slice(0, i)] = x.slice(i + 1); extra[x.slice(0, i)] = x.slice(i + 1); }
        else { const s = E.read(W, E.norm(W, dir + "/" + x)); if (s != null) { try { Object.entries(parseHcl(s, x).attrs).forEach(([k, a]) => { cfg[k] = ev(a.e, {}); extra[k] = cfg[k]; }); } catch (e) { /* ignore */ } } }
      });
      backend = { type: be.type, cfg, extra };
    }
    const prevB = rec.backend;
    const changedB = rec.inited && prevB && JSON.stringify({ t: prevB.type, c: prevB.cfg }) !== JSON.stringify({ t: backend.type, c: backend.cfg });
    out.push("Initializing the backend...");
    if (changedB && !f["migrate-state"] && !f.reconfigure) {
      const oldRef = stateRef(W, dir, "default", prevB); const has = readStateTxt(W, oldRef) != null;
      if (has) { logEntry(W, { cmd: "init", dir, ok: false, errors: ["Backend configuration changed"] }); return { err: true, out: out.join("\n") + "\n" + box(W, dir, { summary: "Backend configuration changed", detail: "A change in the backend configuration has been detected, which may require migrating existing state.\n\nIf you wish to attempt automatic migration of the state, use \"terraform init -migrate-state\".\nIf you wish to store the current configuration with no changes to the state, use \"terraform init -reconfigure\"." }) }; }
    }
    if (changedB && f["migrate-state"]) {
      const oldRef = stateRef(W, dir, "default", prevB), newRef = stateRef(W, dir, "default", backend);
      const txt = readStateTxt(W, oldRef);
      if (txt != null && readStateTxt(W, newRef) == null) { if (newRef.remote) W.tf.remote[newRef.key] = txt; else E.write(W, newRef.path, txt); if (!oldRef.remote) E.write(W, oldRef.path, ""); }
      out.push(`Terraform detected that the backend type changed from "${prevB.type}" to "${backend.type}".`, "", "Successfully migrated the state to the new backend.");
    }
    if (backend.type !== "local") out.push(`\nSuccessfully configured the backend "${backend.type}"! Terraform will automatically\nuse this backend unless the backend configuration changes.`);
    // modules
    const mods = {};
    modsOf(tree.root).forEach(M => Object.values(M.modules).forEach(m => { mods[(M.label ? M.label + "." : "") + "module." + m.name] = m.source; }));
    if (Object.keys(mods).length) { out.push("Initializing modules..."); Object.entries(mods).forEach(([k, s]) => out.push(`- ${k.replace(/^module\./, "").replace(/\.module\./g, ".")} in ${s.replace(/^\.\//, "")}`)); E.host(W).dirs.push(dir + "/.terraform/modules"); }
    // providers
    out.push("Initializing provider plugins...");
    const lockPath = dir + "/.terraform.lock.hcl";
    const hadLock = E.read(W, lockPath) != null;
    const prov = tree.root.terraform.providers.azurerm || (usesAzure(tree) ? {} : null);
    if (prov) {
      const cons = prov.version || "";
      if (hadLock && !f.upgrade) out.push("- Reusing previous version of hashicorp/azurerm from the dependency lock file", rec.inited ? `- Using previously-installed hashicorp/azurerm v${AZV}` : `- Installing hashicorp/azurerm v${AZV}...\n- Installed hashicorp/azurerm v${AZV} (signed by HashiCorp)`);
      else out.push(cons ? `- Finding hashicorp/azurerm versions matching "${cons}"...` : "- Finding latest version of hashicorp/azurerm...", `- Installing hashicorp/azurerm v${AZV}...`, `- Installed hashicorp/azurerm v${AZV} (signed by HashiCorp)`);
      if (!hadLock || f.upgrade) {
        E.writeFile(ctx, lockPath, `# This file is maintained automatically by "terraform init".\n# Manual edits may be lost in future updates.\n\nprovider "registry.terraform.io/hashicorp/azurerm" {\n  version     = "${AZV}"\n${cons ? `  constraints = "${cons}"\n` : ""}  hashes = [\n    "h1:${E.b64(E.hex("azurerm" + AZV, 32)).slice(0, 43)}=",\n    "zh:${E.hex("z1" + AZV, 64)}",\n    "zh:${E.hex("z2" + AZV, 64)}",\n  ]\n}\n`, false);
        out.push("Terraform has created a lock file .terraform.lock.hcl to record the provider", "selections it made above. Include this file in your version control repository", "so that Terraform can guarantee to make the same selections by default when", 'you run "terraform init" in the future.');
      }
      E.host(W).dirs.push(dir + "/.terraform", dir + `/.terraform/providers/registry.terraform.io/hashicorp/azurerm/${AZV}/linux_amd64`);
    }
    Object.assign(rec, { inited: true, backend, modules: mods });
    out.push("", "Terraform has been successfully initialized!", "", "You may now begin working with Terraform. Try running \"terraform plan\" to see", "any changes that are required for your infrastructure. All Terraform commands", "should now work.", "", "If you ever set or change modules or backend configuration for Terraform,", "rerun this command to reinitialize your working directory. If you forget, other", "commands will detect it and remind you to do so if necessary.");
    logEntry(W, { cmd: "init", dir, ok: true, backend: backend.type, modules: Object.keys(mods) });
    return out.join("\n");
  }
  function cmdFmt(W, dir, f, ctx) {
    const target = f._[0] ? E.norm(W, dir + "/" + f._[0]) : dir;
    const all = E.read(W, target) != null ? [target] : Object.keys(E.host(W).fs).filter(p => (f.recursive ? p.startsWith(target + "/") : p.slice(0, p.lastIndexOf("/")) === target) && /\.(tf|tfvars)$/.test(p) && !p.includes("/.terraform/")).sort();
    const changed = [], errs = [];
    all.forEach(p => {
      const s = E.read(W, p);
      try { parseHcl(s, p); } catch (e) { if (e.hclErr) { errs.push(e); return; } }
      const n = fmtHcl(s); if (n !== s) { changed.push(p); if (!f.check && f.write !== "false") E.write(W, p, n); }
    });
    if (errs.length) return { err: true, out: diagText(W, dir, errs) };
    const names = changed.map(p => relp(W, dir, p));
    logEntry(W, { cmd: "fmt", dir, ok: true, check: !!f.check, changed: names, recursive: !!f.recursive });
    let out = names.join("\n");
    if (f.diff) out = changed.map(p => { const a = E.read(W, p).split("\n"), b = fmtHcl(E.read(W, p)).split("\n"); const L = [`--- old/${relp(W, dir, p)}`, `+++ new/${relp(W, dir, p)}`]; for (let i = 0; i < Math.max(a.length, b.length); i++) if (a[i] !== b[i]) { if (a[i] != null) L.push("-" + a[i]); if (b[i] != null) L.push("+" + b[i]); } return relp(W, dir, p) + "\n" + L.join("\n"); }).join("\n");
    if (f.check && changed.length) return { code: 3, out, err: false };
    return out;
  }
  function cmdValidate(W, dir, f) {
    const P = makePlan(W, dir, { validate: true, ws: "default" });
    if (P.needInit) { const d = { summary: "Missing required provider", detail: "This configuration requires provider registry.terraform.io/hashicorp/azurerm, but that provider isn't available. You may be able to install it automatically by running:\n  terraform init" }; if (/^Backend/.test(P.diags[0].summary) || P.diags[0].summary === "Module not installed") Object.assign(d, P.diags[0]); logEntry(W, { cmd: "validate", dir, ok: false, errors: [d.summary] }); return { err: true, out: box(W, dir, d) }; }
    if (P.diags.length) { logEntry(W, { cmd: "validate", dir, ok: false, errors: P.diags.map(d => d.summary) }); if (f.json) return { err: true, out: JSON.stringify({ format_version: "1.0", valid: false, error_count: P.diags.length, warning_count: 0, diagnostics: P.diags.map(d => ({ severity: "error", summary: d.summary, detail: d.detail })) }, null, 2) }; return { err: true, out: diagText(W, dir, P.diags, P.snap) }; }
    logEntry(W, { cmd: "validate", dir, ok: true });
    if (f.json) return JSON.stringify({ format_version: "1.0", valid: true, error_count: 0, warning_count: 0, diagnostics: [] }, null, 2);
    return (P.warns.length ? diagText(W, dir, P.warns) + "\n" : "") + "Success! The configuration is valid.\n";
  }
  function cmdOutput(W, dir, f) {
    let st; try { st = readState(W, stateRef(W, dir)); } catch (e) { return { err: true, out: box(W, dir, e) }; }
    const name = f._[0];
    if (name) {
      const o = st.outputs[name];
      if (!o) return { err: true, out: box(W, dir, { summary: "Output \"" + name + "\" not found", detail: "The output variable requested could not be found in the state file. If you recently added this to your configuration, be sure to run `terraform apply`, since the state won't be updated with new output variables until that command is run." }) };
      if (f.raw) { if (typeof o.value === "object") return { err: true, out: box(W, dir, { summary: "Unsupported value for raw output", detail: `The -raw option only supports strings, numbers, and boolean values, but output value "${name}" is ${Array.isArray(o.value) ? "a tuple" : "an object"}.\n\nUse the -json option for machine-readable representations of output values that have complex types.` }) }; return String(o.value); }
      if (f.json) return JSON.stringify(o.value);
      return hv(o.value, 0);
    }
    const ks = Object.keys(st.outputs).sort();
    if (!ks.length) return { out: box(W, dir, { sev: "warn", summary: "No outputs found", detail: "The state file either has no outputs defined, or all the defined outputs\nare empty. Please define an output in your configuration with the `output`\nkeyword and run `terraform refresh` for it to become available. If you are\nusing interpolation, please verify the interpolated value is not empty. You\ncan use the `terraform show` command to view the outputs." }) };
    if (f.json) return JSON.stringify(Object.fromEntries(ks.map(k => [k, { sensitive: !!st.outputs[k].sensitive, type: tyOf(st.outputs[k].value), value: st.outputs[k].value }])), null, 2);
    return ks.map(k => `${k} = ${st.outputs[k].sensitive ? "<sensitive>" : hv(st.outputs[k].value, 0)}`).join("\n");
  }
  function cmdShow(W, dir, f) {
    const pf = f._[0];
    if (pf) {
      const path = E.norm(W, dir + "/" + pf); const saved = W.tf.plans[path];
      if (!saved) { if (E.read(W, path) != null && /^\s*\{/.test(E.read(W, path))) { const st = stateFromJson(E.read(W, path)); return Object.values(st.res).map(stateShow).join("\n\n"); } return { err: true, out: box(W, dir, { summary: "Failed to read the given file as a state or plan file", detail: `State read error: Error loading statefile: open ${pf}: no such file or directory\n\nPlan read error: open ${pf}: no such file or directory` }) }; }
      const P = makePlan(W, dir, saved.o, saved.snap);
      if (f.json) return JSON.stringify({ format_version: "1.2", terraform_version: TFV, resource_changes: (P.changes || []).map(c => ({ address: c.addr, mode: "managed", type: c.type, name: c.name, change: { actions: c.action === "replace" ? (c.cbd ? ["create", "delete"] : ["delete", "create"]) : c.action === "noop" ? ["no-op"] : c.action === "import" ? ["no-op"] : [c.action], before: c.before ? Object.fromEntries(Object.entries(c.before).filter(([, v]) => !isU(v))) : null, after: c.after ? Object.fromEntries(Object.entries(c.after).filter(([, v]) => !isU(v))) : null } })) });
      logEntry(W, { cmd: "show", dir, ok: true, plan: path });
      return renderPlan(W, dir, Object.assign({}, P, { lines: [] }), {}).join("\n").replace(/^\n/, "");
    }
    let st; try { st = readState(W, stateRef(W, dir)); } catch (e) { return { err: true, out: box(W, dir, e) }; }
    const xs = Object.values(st.res).sort((a, b) => a.addr < b.addr ? -1 : 1);
    if (f.json) return stateToJson(st).replace(/\n$/, "");
    if (!xs.length) return "No state.";
    const out = xs.map(stateShow).join("\n\n");
    const ks = Object.keys(st.outputs).sort();
    return out + (ks.length ? "\n\n\nOutputs:\n\n" + ks.map(k => `${k} = ${st.outputs[k].sensitive ? "(sensitive value)" : hv(st.outputs[k].value, 0)}`).join("\n") : "");
  }
  function cmdState(W, dir, f, ctx) {
    const sub = f._[0], args = f._.slice(1);
    const ref = stateRef(W, dir);
    const tree = loadTree(W, dir); const ip = !tree.diags.length ? initProblem(W, dir, tree) : null;
    if (ip && ref.remote) return { err: true, out: box(W, dir, ip) };
    let st; try { st = readState(W, ref); } catch (e) { return { err: true, out: box(W, dir, e) }; }
    const sorted = Object.values(st.res).sort((a, b) => a.addr < b.addr ? -1 : 1);
    const match = (a, p) => a === p || resAddr(a) === p || a.startsWith(p + ".") || a.startsWith(p + "[");
    if (sub === "list") { logEntry(W, { cmd: "state list", dir, ok: true }); return sorted.filter(x => !args.length || args.some(p => match(x.addr, p))).map(x => x.addr).join("\n"); }
    if (sub === "show") {
      const x = st.res[args[0]];
      if (!x) return { err: true, out: `No instance found for the given address!\n\nThis command requires that the address references one specific instance.\nTo view the available instances, use "terraform state list". Please modify \nthe address to reference a specific instance.` };
      logEntry(W, { cmd: "state show", dir, ok: true, addr: args[0] });
      return stateShow(x);
    }
    if (sub === "pull") { logEntry(W, { cmd: "state pull", dir, ok: true }); return (readStateTxt(W, ref) || "").replace(/\n$/, ""); }
    if (sub === "push") return { err: true, out: "This simulator does not support terraform state push: overwriting remote state by hand is how teams lose infrastructure. Use moved/import/removed blocks instead." };
    const lk = lockCheck(W, ref, f); if (lk) return { err: true, out: box(W, dir, lk) };
    if (sub === "mv") {
      const [src, dst] = args; if (!src || !dst) return { err: true, out: "Exactly two arguments expected.\n\nUsage: terraform [global options] state mv [options] SOURCE DESTINATION" };
      const hits = sorted.filter(x => x.addr === src || resAddr(x.addr) === src && !/\]$/.test(src) || x.addr.startsWith(src + "."));
      if (!hits.length) return { err: true, out: box(W, dir, { summary: "Invalid source address", detail: `Cannot move ${src}: does not match anything in the current state.` }) };
      const moved = [];
      for (const x of hits) {
        const na = dst + x.addr.slice(src.length);
        const pa = parseAddr(na); if (!pa) return { err: true, out: box(W, dir, { summary: "Invalid target address", detail: `Cannot move to ${dst}: not a valid resource address.` }) };
        if (st.res[na]) return { err: true, out: box(W, dir, { summary: "Invalid target address", detail: `Cannot move to ${na}: there is already a resource instance at that address in the current state.\n\nOne of the two objects must be removed from state before the other can take its place.` }) };
        if (pa.type !== x.type) return { err: true, out: box(W, dir, { summary: "Invalid state move request", detail: `Cannot move ${x.addr} to ${na}: resource types don't match.` }) };
        delete st.res[x.addr]; st.res[na] = Object.assign({}, x, { addr: na, module: pa.module, name: pa.name, key: pa.key }); moved.push([x.addr, na]);
      }
      if (f["dry-run"]) return moved.map(([a, b]) => `Would move "${a}" to "${b}"`).join("\n");
      if (!ref.remote) { E.write(W, ref.path + ".backup", readStateTxt(W, ref)); }
      writeState(W, ref, st);
      logEntry(W, { cmd: "state mv", dir, ok: true, moved });
      return moved.map(([a, b]) => `Move "${a}" to "${b}"`).join("\n") + `\nSuccessfully moved ${moved.length} object(s).`;
    }
    if (sub === "rm") {
      const hits = sorted.filter(x => args.some(p => match(x.addr, p)));
      if (!hits.length) return { err: true, out: box(W, dir, { summary: "Invalid target address", detail: `No matching objects found. To view the available instances, use "terraform state list". Please modify the address to reference a specific instance.` }) };
      if (f["dry-run"]) return hits.map(x => `Would remove ${x.addr}`).join("\n");
      hits.forEach(x => delete st.res[x.addr]);
      if (!ref.remote) E.write(W, ref.path + ".backup", readStateTxt(W, ref));
      writeState(W, ref, st);
      logEntry(W, { cmd: "state rm", dir, ok: true, removed: hits.map(x => x.addr) });
      return hits.map(x => `Removed ${x.addr}`).join("\n") + `\nSuccessfully removed ${hits.length} resource instance(s).`;
    }
    return { err: true, out: "Usage: terraform [global options] state <subcommand> [options] [args]\n\nSubcommands:\n    list                List resources in the state\n    mv                  Move an item in the state\n    pull                Pull current state and output to stdout\n    rm                  Remove instances from the state\n    show                Show a resource in the state" };
  }
  function cmdImport(W, dir, f) {
    const [addr, id] = f._;
    if (!addr || !id) return { err: true, out: "The import command expects two arguments.\nUsage: terraform [global options] import [options] ADDR ID" };
    const tree = loadTree(W, dir); if (tree.diags.length) return { err: true, out: diagText(W, dir, tree.diags, tree.files) };
    const ip = initProblem(W, dir, tree); if (ip) return { err: true, out: box(W, dir, ip) };
    const ref = stateRef(W, dir); const lk = lockCheck(W, ref, f); if (lk) return { err: true, out: box(W, dir, lk) };
    const pa = parseAddr(addr); const M = pa && modsOf(tree.root).find(m => m.label === pa.module);
    const r = M && M.resources.find(x => x.type === pa.type && x.name === pa.name);
    if (!r) return { err: true, out: box(W, dir, { summary: `resource address "${addr}" does not exist in the configuration.`, detail: `Before importing this resource, please create its configuration in ${pa && pa.module ? pa.module : "the root module"}. For example:\n\nresource "${pa ? pa.type : "type"}" "${pa ? pa.name : "name"}" {\n  # (resource arguments)\n}` }) };
    const st = readState(W, ref);
    if (st.res[addr]) return { err: true, out: box(W, dir, { summary: "Resource already managed by Terraform", detail: `Terraform is already managing a remote object for ${addr}. To import to this address you must first remove the existing object from the state.` }) };
    const c = W.tf.cloud.res[id];
    if (!c || c.type !== pa.type) { logEntry(W, { cmd: "import", dir, ok: false, errors: ["Cannot import non-existent remote object"] }); return { err: true, out: `${addr}: Importing from ID "${id}"...\n` + box(W, dir, { summary: "Cannot import non-existent remote object", detail: `While attempting to import an existing object to "${addr}", the provider detected that no object exists with the given id. Only pre-existing objects can be imported; check that the id is correct and that it is associated with the provider's configured region or endpoint, or use "terraform apply" to create a new remote object for this resource.` }) }; }
    st.res[addr] = { addr, mode: "managed", type: pa.type, name: pa.name, module: pa.module, key: pa.key, attrs: clone(c.attrs) };
    writeState(W, ref, st);
    logEntry(W, { cmd: "import", dir, ok: true, addr, id });
    return `${addr}: Importing from ID "${id}"...\n${addr}: Import prepared!\n  Prepared ${pa.type} for import\n${addr}: Refreshing state... [id=${id}]\n\nImport successful!\n\nThe resources that were imported are shown above. These resources are now in\nyour Terraform state and will henceforth be managed by Terraform.`;
  }
  function cmdWorkspace(W, dir, f) {
    const sub = f._[0], name = f._[1];
    const rec = W.tf.dirs[dir] = W.tf.dirs[dir] || { inited: false, ws: "default" };
    const cur = rec.ws || "default"; const ref = stateRef(W, dir, "default"); const bk = ref.remote ? ref.base : dir;
    const list = wsList(W, dir);
    if (sub === "show") return cur;
    if (sub === "list" || !sub) return list.map(w => (w === cur ? "* " : "  ") + w).join("\n") + "\n";
    if (!name && sub !== "list") return { err: true, out: `Expected a single argument: NAME.\n\nUsage: terraform [global options] workspace ${sub} NAME` };
    if (sub === "new") {
      if (list.includes(name)) return { err: true, out: `Workspace "${name}" already exists` };
      (W.tf.wsCreated[bk] = W.tf.wsCreated[bk] || []).push(name); rec.ws = name;
      logEntry(W, { cmd: "workspace new", dir, ok: true, ws: name });
      return `Created and switched to workspace "${name}"!\n\nYou're now on a new, empty workspace. Workspaces isolate their state,\nso if you run "terraform plan" Terraform will not see any existing state\nfor this configuration.`;
    }
    if (sub === "select") {
      if (!list.includes(name)) { if (f["or-create"]) { (W.tf.wsCreated[bk] = W.tf.wsCreated[bk] || []).push(name); rec.ws = name; return `Created and switched to workspace "${name}"!`; } return { err: true, out: `Workspace "${name}" doesn't exist.\n\nYou can create this workspace with the "new" subcommand \nor include the "-or-create" flag with the "select" subcommand.` }; }
      rec.ws = name; logEntry(W, { cmd: "workspace select", dir, ok: true, ws: name });
      return `Switched to workspace "${name}".`;
    }
    if (sub === "delete") {
      if (name === "default") return { err: true, out: "Can't delete default state" };
      if (name === cur) return { err: true, out: `Workspace "${name}" is your active workspace.\n\nYou cannot delete the currently active workspace. Please switch\nto another workspace and try again.` };
      const st = readState(W, stateRef(W, dir, name));
      if (Object.keys(st.res).length && !f.force) return { err: true, out: box(W, dir, { summary: "Workspace is not empty", detail: `Workspace "${name}" is currently tracking the following resource instances:\n${Object.keys(st.res).map(a => "  - " + a).join("\n")}\n\nDeleting this workspace would cause Terraform to lose track of any associated\nremote objects, which would then require you to delete them manually outside\nof Terraform. You should destroy these objects with Terraform before deleting\nthe workspace.\n\nIf you want to delete this workspace anyway, and have Terraform forget about\nthese managed objects, use the -force option to disable this safety check.` }) };
      W.tf.wsCreated[bk] = (W.tf.wsCreated[bk] || []).filter(x => x !== name);
      const r2 = stateRef(W, dir, name); if (r2.remote) delete W.tf.remote[r2.key]; else Object.keys(E.host(W).fs).filter(p => p.startsWith(dir + "/terraform.tfstate.d/" + name + "/")).forEach(p => delete E.host(W).fs[p]);
      return `Deleted workspace "${name}"!`;
    }
    return { err: true, out: "Usage: terraform [global options] workspace\n\n  new, list, show, select and delete Terraform workspaces." };
  }
  function cmdConsole(W, dir, f, ctx) {
    const t = E.tx(W);
    const src = String(ctx.stdin || "").split("\n").map(s => s.trim()).filter(Boolean);
    if (!src.length) return { out: "> ", note: t("<code>terraform console</code> is interactive. In this terminal, pipe the expression in: <code>echo 'var.env' | terraform console</code>.", "<code>terraform console</code> הוא אינטראקטיבי. בטרמינל הזה העבר את הביטוי ב-pipe: <code>echo 'var.env' | terraform console</code>.") };
    const tree = loadTree(W, dir); if (tree.diags.length) return { err: true, out: diagText(W, dir, tree.diags, tree.files) };
    const ip = initProblem(W, dir, tree); if (ip) return { err: true, out: box(W, dir, ip) };
    const d = []; const V = rootVars(W, dir, tree, { cliVars: tfFlags(f.raw || []).order || [] }, d);
    Object.values(tree.root.variables).forEach(v => { if (!(v.name in V.vals)) V.vals[v.name] = UNK; });
    let st = { meta: {}, res: {}, outputs: {} }; try { st = readState(W, stateRef(W, dir)); } catch (e) { /* empty */ }
    const ws = (dirRec(W, dir) || {}).ws || "default";
    const ctx2 = new Ctx(W, tree, st, { vars: V.vals, ws });
    logEntry(W, { cmd: "console", dir, ok: true, exprs: src });
    return src.map(s => {
      try { const e = new Parser(lex(s, "<console-input>"), "<console-input>"); e.nest = 1; const n = e.expr(); return consoleVal(ev(n, ctx2.scope(ctx2.root)), 0); }
      catch (x) { if (x && (x.evalErr || x.hclErr || x.diag)) return box(W, dir, { summary: x.summary, detail: x.detail }); throw x; }
    }).join("\n");
  }
  function consoleVal(v, c) {
    if (isU(v)) return "(known after apply)";
    if (v && v.__sens) return "(sensitive value)";
    if (v === null || v === undefined) return "null";
    if (Array.isArray(v)) return v.length ? "[\n" + v.map(x => sp(c + 2) + consoleVal(x, c + 2) + ",").join("\n") + "\n" + sp(c) + "]" : "[]";
    if (typeof v === "object") { const ks = Object.keys(v).sort(); if (!ks.length) return "{}"; const w = Math.max(...ks.map(k => JSON.stringify(k).length)); return "{\n" + ks.map(k => `${sp(c + 2)}${JSON.stringify(k).padEnd(w)} = ${consoleVal(v[k], c + 2)}`).join("\n") + "\n" + sp(c) + "}"; }
    return typeof v === "string" ? JSON.stringify(v) : String(v);
  }
  function cmdForceUnlock(W, dir, f, ctx) {
    const id = f._[0]; if (!id) return { err: true, out: "Expected a single argument: LOCK_ID" };
    const ref = stateRef(W, dir);
    const tree = loadTree(W, dir); const ip = initProblem(W, dir, tree); if (ip) return { err: true, out: box(W, dir, ip) };
    const L = W.tf.locks[ref.key];
    if (!ref.remote || !L) return { err: true, out: box(W, dir, { summary: "Failed to unlock state", detail: `failed to lock state: ${ref.remote ? "the state blob is not locked" : "local state cannot be unlocked by another process"}` }) };
    if (L.id !== id) return { err: true, out: box(W, dir, { summary: "Failed to unlock state", detail: `lock ID "${id}" does not match existing lock ID "${L.id}"` }) };
    const head = "Do you really want to force-unlock?\n  Terraform will remove the lock on the remote state.\n  This will allow local Terraform commands to modify this state, even though it\n  may still be in use. Only 'yes' will be accepted to confirm.\n\n  Enter a value: ";
    if (f.force !== true) {
      const ans = String(ctx.stdin || "").trim();
      if (ans !== "yes") return { err: true, out: head + ans + "\n\nforce-unlock cancelled.", note: E.tx(W)("No keyboard prompt here: add <code>-force</code>, or pipe the answer with <code>echo yes | terraform force-unlock ID</code>.", "אין כאן prompt מהמקלדת: הוסף <code>-force</code>, או העבר את התשובה ב-pipe עם <code>echo yes | terraform force-unlock ID</code>.") };
    }
    delete W.tf.locks[ref.key];
    logEntry(W, { cmd: "force-unlock", dir, ok: true, id });
    return (f.force !== true ? head + "yes\n\n" : "") + "Terraform state has been successfully unlocked!\n\nThe state has been unlocked, and Terraform commands should now be able to\nobtain a new lock on the remote state.";
  }
  function cmdProviders(W, dir) {
    const tree = loadTree(W, dir); if (tree.diags.length) return { err: true, out: diagText(W, dir, tree.diags, tree.files) };
    const out = ["", "Providers required by configuration:", "."];
    const p = tree.root.terraform.providers.azurerm; const kids = Object.values(tree.root.modules);
    if (usesAzure(tree)) out.push(`${kids.length ? "├──" : "└──"} provider[registry.terraform.io/hashicorp/azurerm]${p && p.version ? " " + p.version : ""}`);
    kids.forEach((m, i) => { out.push(`${i === kids.length - 1 ? "└──" : "├──"} module.${m.name}`, `${i === kids.length - 1 ? "    " : "│   "}└── provider[registry.terraform.io/hashicorp/azurerm]`); });
    let st = null; try { st = readState(W, stateRef(W, dir)); } catch (e) { /* ignore */ }
    if (st && Object.keys(st.res).length) out.push("", "Providers required by state:", "", "    provider[registry.terraform.io/hashicorp/azurerm]");
    return out.join("\n") + "\n";
  }
  const USAGE = `Usage: terraform [global options] <subcommand> [args]

The available commands for execution are listed below.
The primary workflow commands are given first, followed by
less common or more advanced commands.

Main commands:
  init          Prepare your working directory for other commands
  validate      Check whether the configuration is valid
  plan          Show changes required by the current configuration
  apply         Create or update infrastructure
  destroy       Destroy previously-created infrastructure

All other commands:
  console       Try Terraform expressions at an interactive command prompt
  fmt           Reformat your configuration in the standard style
  force-unlock  Release a stuck lock on the current workspace
  import        Associate existing infrastructure with a Terraform resource
  output        Show output values from your root module
  providers     Show the providers required for this configuration
  refresh       Update the state to match remote systems
  show          Show the current state or a saved plan
  state         Advanced state management
  version       Show the current Terraform version
  workspace     Workspace management

Global options (use these before the subcommand, if any):
  -chdir=DIR    Switch to a different working directory before executing the
                given subcommand.
  -help         Show this help output, or the help for a specified subcommand.
  -version      An alias for the "version" subcommand.`;
  C.terraform = function (argv, ctx) {
    const W = ctx.W; if (!W.tf) return { err: true, out: "terraform: command not found" };
    let a = argv.slice(1), dir = E.host(W).cwd;
    while (a[0] && /^-chdir=/.test(a[0])) { dir = E.norm(W, a[0].slice(7)); a = a.slice(1); if (!E.isDir(W, dir)) return { err: true, out: box(W, dir, { summary: "Invalid -chdir option", detail: `The specified directory ${dir} does not exist or cannot be read.` }) }; }
    const sub = a[0]; const f = tfFlags(a.slice(1)); f.raw = a.slice(1);
    const last = W.hist[W.hist.length - 1]; const env = E.host(W).env || {};
    const dbg = (last && /\bTF_LOG=(DEBUG|TRACE|INFO)\b/i.test(last.cmd)) || /^(DEBUG|TRACE)$/i.test(env.TF_LOG || "");
    let r;
    switch (sub) {
      case undefined: case "-help": case "--help": case "-h": case "help": return USAGE;
      case "-version": case "--version": case "-v": case "version": return `Terraform v${TFV}\non linux_amd64${W.tf.dirs[dir] && W.tf.dirs[dir].inited ? `\n+ provider registry.terraform.io/hashicorp/azurerm v${AZV}` : ""}`;
      case "init": r = cmdInit(W, dir, f, ctx); break;
      case "fmt": r = cmdFmt(W, dir, f, ctx); break;
      case "validate": r = cmdValidate(W, dir, f); break;
      case "plan": r = cmdPlan(W, dir, f, ctx, f.destroy ? "destroy" : null); break;
      case "apply": r = cmdApply(W, dir, f, ctx); break;
      case "destroy": r = cmdApply(W, dir, f, ctx, "destroy"); break;
      case "refresh": f["refresh-only"] = true; f["auto-approve"] = true; r = cmdApply(W, dir, f, ctx); break;
      case "output": r = cmdOutput(W, dir, f); break;
      case "show": r = cmdShow(W, dir, f); break;
      case "state": r = cmdState(W, dir, f, ctx); break;
      case "import": r = cmdImport(W, dir, f); break;
      case "workspace": case "env": r = cmdWorkspace(W, dir, f); break;
      case "console": r = cmdConsole(W, dir, f, ctx); break;
      case "force-unlock": r = cmdForceUnlock(W, dir, f, ctx); break;
      case "providers": r = cmdProviders(W, dir); break;
      case "taint": case "untaint": return { err: true, out: box(W, dir, { summary: `This simulator does not implement "terraform ${sub}"`, detail: "Since Terraform v0.15.2 the recommended way is a plan with the replace option:\n  terraform plan -replace=\"ADDRESS\" -out=tfplan\nIt shows you what will happen before it happens, which taint never did." }) };
      case "get": { const tree = loadTree(W, dir); const mods = {}; modsOf(tree.root).forEach(M => Object.values(M.modules).forEach(m => { mods[(M.label ? M.label + "." : "") + "module." + m.name] = m.source; })); if (W.tf.dirs[dir]) W.tf.dirs[dir].modules = mods; return Object.keys(mods).map(k => `- ${k.replace(/^module\./, "")} in ${mods[k].replace(/^\.\//, "")}`).join("\n"); }
      default: return { err: true, code: 1, out: `Terraform has no command named "${sub}".\n\nTo see all of Terraform's top-level commands, run:\n  terraform -help` };
    }
    if (dbg) {
      const pre = [`${E.iso(W).replace("Z", ".000Z")} [INFO]  Terraform version: ${TFV}`, `${E.iso(W).replace("Z", ".001Z")} [DEBUG] using github.com/hashicorp/go-tfe v1.58.0`, `${E.iso(W).replace("Z", ".002Z")} [INFO]  Go runtime version: go1.22.5`, `${E.iso(W).replace("Z", ".003Z")} [INFO]  CLI args: []string{"terraform", ${a.map(x => JSON.stringify(x)).join(", ")}}`, `${E.iso(W).replace("Z", ".010Z")} [DEBUG] Attempting to open CLI config file: /home/${E.host(W).user}/.terraformrc`, `${E.iso(W).replace("Z", ".020Z")} [DEBUG] provider: using hashicorp/azurerm ${AZV} from .terraform/providers`, `${E.iso(W).replace("Z", ".031Z")} [DEBUG] provider.terraform-provider-azurerm_v${AZV}_x5: AzureRM Client: GET https://management.azure.com/subscriptions/${SUB}/resourceGroups?api-version=2020-06-01`];
      if (typeof r === "string") r = pre.join("\n") + "\n" + r; else if (r && r.out != null) r.out = pre.join("\n") + "\n" + r.out;
    }
    return r;
  };

  // ======================================================================
  // az: a read-only window on the same fake cloud (the "portal"), plus tag updates
  // ======================================================================
  const camel = (k) => k.replace(/_([a-z])/g, (m, c) => c.toUpperCase());
  function azJson(r) {
    const a = r.attrs, o = { id: a.id, location: a.location, name: a.name };
    if (a.resource_group_name) o.resourceGroup = a.resource_group_name;
    Object.keys(a).sort().forEach(k => { if (["id", "location", "name", "resource_group_name"].includes(k) || (a[k] && a[k].__sens)) return; if (k === "zone") o.availabilityZone = a[k]; else if (k === "high_availability") o.highAvailability = (a[k] || [])[0] ? { mode: a[k][0].mode, standbyAvailabilityZone: a[k][0].standby_availability_zone, state: "Healthy" } : { mode: "Disabled" }; else if (k === "security_rule") o.securityRules = (a[k] || []).map(x => Object.fromEntries(Object.entries(x).map(([kk, v]) => [camel(kk), v]))); else o[camel(k)] = a[k]; });
    o.type = { azurerm_resource_group: "Microsoft.Resources/resourceGroups", azurerm_storage_account: "Microsoft.Storage/storageAccounts", azurerm_network_security_group: "Microsoft.Network/networkSecurityGroups", azurerm_virtual_network: "Microsoft.Network/virtualNetworks", azurerm_subnet: "Microsoft.Network/virtualNetworks/subnets", azurerm_postgresql_flexible_server: "Microsoft.DBforPostgreSQL/flexibleServers", azurerm_storage_container: "Microsoft.Storage/storageAccounts/blobServices/containers" }[r.type];
    return o;
  }
  function azQuery(v, q) {
    if (!q) return v;
    const m = q.match(/^\[\]\.(\w+)$/); if (m && Array.isArray(v)) return v.map(x => x[m[1]]);
    const m2 = q.match(/^(\w+)(?:\.(\w+))?$/); if (m2 && v && !Array.isArray(v)) { let x = v[m2[1]]; if (m2[2] && x) x = x[m2[2]]; return x; }
    return v;
  }
  function azOut(v, o) {
    if (o === "tsv") return Array.isArray(v) ? v.map(x => typeof x === "object" ? Object.values(x).join("\t") : x).join("\n") : typeof v === "object" && v ? Object.values(v).join("\t") : String(v);
    if (o === "table" && Array.isArray(v)) { const cols = Object.keys(v[0] || {}); if (!cols.length) return ""; const w = cols.map(c => Math.max(c.length, ...v.map(x => String(x[c] == null ? "" : x[c]).length))); return [cols.map((c, i) => c.padEnd(w[i])).join("  "), w.map(n => "-".repeat(n)).join("  "), ...v.map(x => cols.map((c, i) => String(x[c] == null ? "" : x[c]).padEnd(w[i])).join("  "))].join("\n"); }
    return JSON.stringify(v, null, 2);
  }
  const prevAz = C.az;
  C.az = function (a, ctx) {
    const W = ctx.W;
    if (!W.tf || !W.tf.on) return prevAz ? prevAz(a, ctx) : { err: true, out: "az: command not found" };
    const F = E.flags(a.slice(1), ["n", "g", "o", "name", "resource-group", "output", "query", "nsg-name", "tags", "offset", "server-name"]);
    const name = F.f.$one("n", "name"), rg = F.f.$one("g", "resource-group"), o = F.f.$one("o", "output") || "json", q = F.f.query;
    const res = Object.values(W.tf.cloud.res);
    const sub = a.slice(1).join(" ");
    const notFound = (kind, n) => ({ err: true, code: 3, out: `(ResourceNotFound) The Resource '${kind}/${n}' under resource group '${rg || "?"}' was not found. For more details please go to https://aka.ms/ARMResourceNotFoundFix\nCode: ResourceNotFound` });
    const show = (type, kind) => { const r = res.find(x => x.type === type && x.attrs.name === name && (!rg || x.attrs.resource_group_name === rg || type === "azurerm_resource_group")); if (!r) return notFound(kind, name); return azOut(azQuery(azJson(r), q), o); };
    if (/^account show/.test(a.slice(1).join(" "))) return JSON.stringify({ environmentName: "AzureCloud", id: SUB, isDefault: true, name: "sub-platform-nonprod", state: "Enabled", tenantId: TENANT, user: { name: "dev@acme.io", type: "user" } }, null, 2);
    if (a[1] === "login") return JSON.stringify([{ cloudName: "AzureCloud", id: SUB, isDefault: true, name: "sub-platform-nonprod", state: "Enabled", tenantId: TENANT, user: { name: "dev@acme.io", type: "user" } }], null, 2);
    if (sub === "group list" || sub.startsWith("group list")) { const v = res.filter(r => r.type === "azurerm_resource_group").map(r => o === "table" ? { Name: r.attrs.name, Location: r.attrs.location, Status: "Succeeded" } : azJson(r)); return azOut(azQuery(v, q), o); }
    if (sub.startsWith("group show")) return show("azurerm_resource_group", "Microsoft.Resources/resourceGroups");
    if (sub.startsWith("storage account list")) { const v = res.filter(r => r.type === "azurerm_storage_account" && (!rg || r.attrs.resource_group_name === rg)).map(r => o === "table" ? { Name: r.attrs.name, ResourceGroup: r.attrs.resource_group_name, Location: r.attrs.location, Kind: r.attrs.account_kind, Sku: r.attrs.account_tier + "_" + r.attrs.account_replication_type } : azJson(r)); return azOut(azQuery(v, q), o); }
    if (sub.startsWith("storage account show")) return show("azurerm_storage_account", "Microsoft.Storage/storageAccounts");
    if (sub.startsWith("storage account update")) {
      const r = res.find(x => x.type === "azurerm_storage_account" && x.attrs.name === name); if (!r) return notFound("Microsoft.Storage/storageAccounts", name);
      const i = a.indexOf("--tags"); if (i > 0) { const tags = {}; a.slice(i + 1).filter(x => !x.startsWith("-")).forEach(x => { const j = x.indexOf("="); if (j > 0) tags[x.slice(0, j)] = x.slice(j + 1); }); r.attrs.tags = tags; activity(W, "Microsoft.Storage/storageAccounts/write", r.attrs.id, "dev@acme.io", 0); }
      return azOut(azJson(r), o);
    }
    if (sub.startsWith("network nsg rule list")) { const n = F.f["nsg-name"]; const r = res.find(x => x.type === "azurerm_network_security_group" && x.attrs.name === n); if (!r) return notFound("Microsoft.Network/networkSecurityGroups", n); const v = (r.attrs.security_rule || []).map(x => o === "table" ? { Name: x.name, ResourceGroup: r.attrs.resource_group_name, Priority: x.priority, SourcePortRanges: x.source_port_range, SourceAddressPrefixes: x.source_address_prefix, SourceASG: "None", Access: x.access, Protocol: x.protocol, Direction: x.direction, DestinationPortRanges: x.destination_port_range, DestinationAddressPrefixes: x.destination_address_prefix, DestinationASG: "None" } : Object.fromEntries(Object.entries(x).map(([k, v]) => [camel(k), v]))); return azOut(azQuery(v, q), o); }
    if (sub.startsWith("network nsg show")) return show("azurerm_network_security_group", "Microsoft.Network/networkSecurityGroups");
    if (sub.startsWith("postgres flexible-server show")) return show("azurerm_postgresql_flexible_server", "Microsoft.DBforPostgreSQL/flexibleServers");
    if (sub.startsWith("resource list")) { const v = res.filter(r => !rg || r.attrs.resource_group_name === rg || (r.type === "azurerm_resource_group" && r.attrs.name === rg)).filter(r => r.type !== "azurerm_resource_group").map(r => o === "table" ? { Name: r.attrs.name, ResourceGroup: r.attrs.resource_group_name, Location: r.attrs.location, Type: azJson(r).type } : { id: r.attrs.id, name: r.attrs.name, type: azJson(r).type, location: r.attrs.location, tags: r.attrs.tags || {} }); return azOut(azQuery(v, q), o); }
    if (sub.startsWith("monitor activity-log list")) {
      const v = W.tf.cloud.activity.filter(x => !rg || x.id.includes("/resourceGroups/" + rg)).slice().reverse().map(x => o === "table" ? { Caller: x.caller, OperationName: x.op, ResourceId: x.id.replace(/^\/subscriptions\/[^/]+/, "…"), Timestamp: E.iso(W, x.at) } : { caller: x.caller, operationName: { value: x.op }, resourceId: x.id, eventTimestamp: E.iso(W, x.at), status: { value: "Succeeded" } });
      return azOut(azQuery(v, q), o);
    }
    if (prevAz && (a[1] === "ssh" || a[1] === "network" && a[2] === "bastion")) return prevAz(a, ctx);
    return { err: true, out: "az: in this lab the portal is read-only: az group list|show, az resource list -g RG, az storage account list|show|update --tags, az network nsg show|rule list, az postgres flexible-server show, az monitor activity-log list -g RG" };
  };

  // ======================================================================
  // World, lab helpers, checks, teacher's notes
  // ======================================================================
  E.inits.push(W => { W.tf = { on: false, cloud: { seq: 0, res: {}, activity: [] }, dirs: {}, remote: {}, locks: {}, plans: {}, log: [], wsCreated: {} }; });
  const silentCtx = (W) => ({ W, session: { tick(s) { W.now += s || 0; }, onWrite() { } }, stdin: "" });
  E.tf = {
    UNK, fmt: fmtHcl, parse: parseHcl, sub: SUB, tenant: TENANT, rgId,
    // turn the lab on: files, a working directory, ARM_SUBSCRIPTION_ID like a CI runner or `export` in your shell
    setup(W, o) {
      W.tf.on = true;
      const h = E.host(W); h.env = Object.assign({ HOME: h.home, USER: h.user, PATH: "/usr/local/bin:/usr/bin:/bin", ARM_SUBSCRIPTION_ID: SUB }, h.env || {}, o.env || {});
      const dir = o.dir; h.dirs.push(dir);
      Object.entries(o.files || {}).forEach(([p, c]) => { const abs = p.startsWith("/") ? p : dir + "/" + p; E.write(W, abs, c); const d = abs.slice(0, abs.lastIndexOf("/")); if (!h.dirs.includes(d)) h.dirs.push(d); });
      h.cwd = dir;
      return dir;
    },
    // run terraform quietly during setup (e.g. init + apply so the lab starts with real state)
    run(W, line, stdin) { const ctx = silentCtx(W); ctx.stdin = stdin || ""; const argv = E.tokenize(line).filter(x => typeof x === "string"); const r = C.terraform(argv, ctx); const o = typeof r === "string" ? { out: r } : r; if (o.err && !/^(plan|fmt)/.test(argv[1])) throw new Error("tf setup failed: " + line + "\n" + o.out); return o; },
    // forget that init ran: a fresh clone of the repo on a new laptop
    uninit(W, dir) { delete W.tf.dirs[dir]; const h = E.host(W); h.dirs = h.dirs.filter(d => !d.startsWith(dir + "/.terraform")); },
    cloudAdd(W, type, attrs, o) { return cloudAdd(W, type, attrs, o); },
    cloudFind(W, type, name) { return cloudFind(W, type, name); },
    activity(W, op, id, caller, minsAgo) { activity(W, op, id, caller, minsAgo); },
    lock(W, dir, info) { const ref = stateRef(W, dir); W.tf.locks[ref.key] = Object.assign({ id: "6f1c2a4e-93b7-4d0e-a1f5-2c8e9b7d4a31", op: "OperationTypeApply", who: "runner@ci-runner-7", created: "2026-12-18 06:12:44.918311 +0000 UTC", info: "" }, info || {}); return ref.key; },
    clearLog(W) { W.tf.log = []; }
  };
  E.queryExt.push(function (Q, W) {
    const cwd = () => E.host(W).cwd;
    Q.tf = {
      log: (pred) => (W.tf ? W.tf.log : []).filter(x => !pred || pred(x)),
      last: (cmd) => { const l = W.tf ? W.tf.log.filter(x => !cmd || x.cmd === cmd) : []; return l[l.length - 1] || null; },
      any: (pred) => !!(W.tf && W.tf.log.some(pred)),
      inited: (dir) => !!(W.tf && W.tf.dirs[dir || cwd()] && W.tf.dirs[dir || cwd()].inited),
      rec: (dir) => W.tf && W.tf.dirs[dir || cwd()],
      ws: (dir) => ((W.tf && W.tf.dirs[dir || cwd()]) || {}).ws || "default",
      state: (dir, ws) => { try { return readState(W, stateRef(W, dir || cwd(), ws)).res; } catch (e) { return {}; } },
      stateOf: (dir, ws) => { try { return readState(W, stateRef(W, dir || cwd(), ws)); } catch (e) { return { res: {}, outputs: {}, meta: {} }; } },
      cloud: (type) => Object.values(W.tf ? W.tf.cloud.res : {}).filter(r => !type || r.type === type),
      cloudFind: (type, name) => cloudFind(W, type, name),
      tree: (dir) => { try { return loadTree(W, dir || cwd()); } catch (e) { return { diags: [e], root: null }; } },
      res: (dir, addr) => { const t = Q.tf.tree(dir); if (!t.root || t.diags.length) return null; const pa = parseAddr(addr); const M = pa && modsOf(t.root).find(m => m.label === pa.module); return M ? M.resources.find(r => r.type === pa.type && r.name === pa.name) || null : null; },
      attrSrc: (dir, addr, attr) => { const r = Q.tf.res(dir, addr); if (!r || !r.body.attrs[attr]) return null; const s = E.read(W, r.file).split("\n"); return s[r.body.attrs[attr].line - 1] || null; },
      litAttr: (dir, addr, attr) => { const r = Q.tf.res(dir, addr); if (!r || !r.body.attrs[attr]) return undefined; try { return ev(r.body.attrs[attr].e, {}); } catch (e) { return undefined; } },
      locked: (dir) => { const ref = stateRef(W, dir || cwd()); return !!(ref.remote && W.tf.locks[ref.key]); },
      fmtOk: (p) => { const s = E.read(W, p); return s != null && fmtHcl(s) === s; },
      valid: (dir) => { try { const P = makePlan(W, dir || cwd(), { validate: true, ws: "default" }); return !P.diags.length; } catch (e) { return false; } },
      plans: () => W.tf ? W.tf.plans : {}
    };
  });
  const N = (key, en, he) => ({ key, en, he });
  E.explain.push(function (argv) {
    if (argv[0] !== "terraform") return;
    const s = argv[1], all = argv.join(" ");
    if (s === "init") return N("tf-init", "<b>terraform init</b> prepares the folder: it configures the <b>backend</b> (where state lives), downloads providers into <code>.terraform/</code>, installs modules, and pins exact provider versions in <code>.terraform.lock.hcl</code>. Commit the lock file; never commit <code>.terraform/</code>.", "<b>terraform init</b> מכין את התיקייה: מגדיר את ה-<b>backend</b> (איפה ה-state גר), מוריד providers לתוך <code>.terraform/</code>, מתקין modules, ונועל גרסאות provider מדויקות ב-<code>.terraform.lock.hcl</code>. את קובץ ה-lock עושים commit; את <code>.terraform/</code> אף פעם לא.");
    if (s === "fmt") return N("tf-fmt", "<b>terraform fmt</b> rewrites files into the one canonical style: two-space indents and aligned <code>=</code>. In CI you run <code>terraform fmt -check -recursive</code>: it changes nothing and exits with code 3 if a file is not formatted.", "<b>terraform fmt</b> כותב מחדש את הקבצים בסגנון הקנוני היחיד: הזחה של שני רווחים ו-<code>=</code> מיושרים. ב-CI מריצים <code>terraform fmt -check -recursive</code>: הוא לא משנה כלום ויוצא עם קוד 3 אם קובץ לא מפורמט.");
    if (s === "validate") return N("tf-validate", "<b>validate</b> checks the configuration on its own: syntax, references, required arguments, and the provider's own rules (like storage account names). It never talks to the cloud and never reads state, so it is fast and safe in every PR.", "<b>validate</b> בודק את הקונפיגורציה לבד: תחביר, הפניות, ארגומנטים חובה, והכללים של ה-provider עצמו (כמו שמות של storage account). הוא אף פעם לא מדבר עם הענן ולא קורא state, ולכן הוא מהיר ובטוח בכל PR.");
    if (s === "plan" && /-refresh-only/.test(all)) return N("tf-refresh-only", "A <b>refresh-only</b> plan only asks: how is the real world different from my state? It proposes no changes to the cloud. Applying it accepts the drift into state; the next normal plan will still try to undo whatever your code doesn't say.", "תוכנית <b>refresh-only</b> שואלת רק: במה העולם האמיתי שונה מה-state שלי? היא לא מציעה שום שינוי בענן. apply שלה מקבל את ה-drift לתוך ה-state; ה-plan הרגיל הבא עדיין ינסה לבטל כל מה שהקוד שלך לא אומר.");
    if (s === "plan") return N("tf-plan", "<b>plan</b> = refresh (read every resource in state from the cloud) + compare with your code + print the diff. <code>+</code> create, <code>~</code> update in place, <code>-</code> destroy, <code>-/+</code> replace. Read every <code>-/+</code> line: \"# forces replacement\" means the old object will be deleted.", "<b>plan</b> = refresh (קריאה של כל resource ב-state מהענן) + השוואה לקוד שלך + הדפסה של ההבדל. <code>+</code> יצירה, <code>~</code> עדכון במקום, <code>-</code> מחיקה, <code>-/+</code> החלפה. קרא כל שורת <code>-/+</code>: הכיתוב \"# forces replacement\" אומר שהאובייקט הישן יימחק.");
    if (s === "apply" && argv[2] && !/^-/.test(argv[2])) return N("tf-apply-plan", "Applying a <b>saved plan</b> does exactly what you reviewed, with no new questions. If the state changed since the plan was made, Terraform refuses (\"Saved plan is stale\"), so nobody applies an outdated decision.", "apply של <b>תוכנית שמורה</b> עושה בדיוק את מה שבדקת, בלי שאלות חדשות. אם ה-state השתנה מאז שהתוכנית נוצרה, Terraform מסרב (\"Saved plan is stale\"), כך שאף אחד לא מריץ החלטה מיושנת.");
    if (s === "apply") return N("tf-apply", "A plain <b>apply</b> makes a fresh plan, shows it and asks for <code>yes</code>. What you approve may differ from the plan someone reviewed in the PR. In pipelines teams save the plan (<code>-out</code>) and apply that file.", "<b>apply</b> רגיל עושה plan חדש, מציג אותו ומבקש <code>yes</code>. מה שאתה מאשר יכול להיות שונה מה-plan שמישהו בדק ב-PR. ב-pipelines שומרים את ה-plan (<code>-out</code>) ועושים apply לקובץ הזה.");
    if (s === "state" && argv[2] === "mv") return N("tf-state-mv", "<b>state mv</b> changes only Terraform's bookkeeping: the object in the cloud is untouched, it just gets a new address. It writes the state immediately with no plan and no review, which is why <code>moved {}</code> blocks are usually the better tool.", "<b>state mv</b> משנה רק את הרישום של Terraform: האובייקט בענן לא נוגעים בו, הוא רק מקבל כתובת חדשה. הפקודה כותבת את ה-state מיד, בלי plan ובלי review, ולכן בלוקים של <code>moved {}</code> הם בדרך כלל הכלי הטוב יותר.");
    if (s === "state" && argv[2] === "rm") return N("tf-state-rm", "<b>state rm</b> makes Terraform forget an object. The object keeps running in the cloud, unmanaged. If the code still declares it, the next plan will try to create a duplicate.", "<b>state rm</b> גורם ל-Terraform לשכוח אובייקט. האובייקט ממשיך לרוץ בענן, בלי ניהול. אם הקוד עדיין מגדיר אותו, ה-plan הבא ינסה ליצור כפיל.");
    if (s === "state") return N("tf-state", "The <b>state</b> maps each resource address in your code to a real object id in the cloud, plus the last known attributes. Read it with <code>state list</code> and <code>state show</code>; change it only with <code>state mv/rm</code>, <code>import</code> or <code>moved</code> blocks. Never edit tfstate by hand.", "ה-<b>state</b> ממפה כל כתובת resource בקוד ל-id של אובייקט אמיתי בענן, יחד עם המאפיינים האחרונים הידועים. קוראים אותו עם <code>state list</code> ו-<code>state show</code>; משנים אותו רק עם <code>state mv/rm</code>, <code>import</code> או בלוקים של <code>moved</code>. אף פעם לא עורכים tfstate ביד.");
    if (s === "import") return N("tf-import", "<b>terraform import</b> writes an existing cloud object into state right now, with no plan. The modern way is an <code>import {}</code> block: it shows up in the plan, gets reviewed in the PR, and applies like any other change.", "<b>terraform import</b> כותב אובייקט קיים מהענן לתוך ה-state מיד, בלי plan. הדרך המודרנית היא בלוק <code>import {}</code>: הוא מופיע ב-plan, עובר review ב-PR, ומתבצע ב-apply כמו כל שינוי אחר.");
    if (s === "workspace") return N("tf-workspace", "A <b>workspace</b> is a second state file for the same code and the same backend. Handy for short-lived copies. For dev vs prod most teams prefer separate state (different backend key, credentials and subscription), so one mistake can't reach prod.", "<b>workspace</b> הוא קובץ state נוסף לאותו קוד ולאותו backend. נוח לעותקים קצרי חיים. ל-dev מול prod רוב הצוותים מעדיפים state נפרד (backend key, הרשאות ו-subscription שונים), כדי שטעות אחת לא תגיע ל-prod.");
    if (s === "force-unlock") return N("tf-unlock", "<b>force-unlock</b> deletes someone else's lock. Do it only after you proved the run that holds it is dead (the CI job crashed, the runner is gone). Two applies writing the same state is how state gets corrupted.", "<b>force-unlock</b> מוחק נעילה של מישהו אחר. עשה את זה רק אחרי שהוכחת שהריצה שמחזיקה אותה מתה (ה-job ב-CI קרס, ה-runner נעלם). שני apply-ים שכותבים לאותו state זו הדרך שבה state נהרס.");
    if (s === "destroy") return N("tf-destroy", "<b>destroy</b> is <code>apply</code> with a plan that deletes everything in this state. <code>prevent_destroy</code> makes it fail for the resources you can't afford to lose.", "<b>destroy</b> הוא <code>apply</code> עם תוכנית שמוחקת את כל מה שב-state הזה. <code>prevent_destroy</code> גורם לו להיכשל על ה-resources שאסור לך לאבד.");
    if (s === "console") return N("tf-console", "<b>terraform console</b> evaluates expressions with your real variables, locals and state. Use it to test a <code>for</code> expression, a <code>cidrsubnet()</code> or a <code>lookup()</code> before you put it in code.", "<b>terraform console</b> מחשב ביטויים עם המשתנים, ה-locals וה-state האמיתיים שלך. השתמש בו כדי לבדוק ביטוי <code>for</code>, <code>cidrsubnet()</code> או <code>lookup()</code> לפני שאתה מכניס אותו לקוד.");
    if (s === "output") return N("tf-output", "<b>output</b> reads values from the state, not from the cloud. <code>-raw</code> gives a bare string for scripts; <code>-json</code> gives everything for tools like jq.", "<b>output</b> קורא ערכים מה-state, לא מהענן. <code>-raw</code> נותן מחרוזת נקייה לסקריפטים; <code>-json</code> נותן הכול לכלים כמו jq.");
  });
})();
