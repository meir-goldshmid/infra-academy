// Bundles the JavaScript, SQL and MongoDB engines into engines/{js,sql,mongo}.
// Usage: node tools/engines/web/build.js <dir with node_modules and the esbuild program>   (versions: see tools/engines/README.md)
const fs = require("fs"), path = require("path"), zlib = require("zlib"), cp = require("child_process");
const dir = path.resolve(process.argv[2]), nm = path.join(dir, "node_modules"), out = path.join(__dirname, "../../../engines"), pg = path.join(nm, "@electric-sql/pglite/dist");
const exe = [path.join(dir, "esb/esbuild.exe"), path.join(nm, ".bin/esbuild")].find(fs.existsSync);
const put = (f, b) => { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.writeFileSync(path.join(out, f), b); }, gz = (b) => zlib.gzipSync(b, { level: 9 });
const es = (...a) => cp.execFileSync(exe, a, { env: { ...process.env, NODE_PATH: nm }, maxBuffer: 1e9, cwd: __dirname }).toString();
const flags = ["--bundle", "--format=esm", "--platform=browser", "--minify", "--charset=utf8", "--log-level=error"];

put("js/js.js", es("js.js", ...flags));
put("js/typescript.js.gz", gz(es(path.join(nm, "typescript/lib/typescript.js"), "--minify", "--charset=utf8", "--log-level=error")));
const libs = {}; for (const f of fs.readdirSync(path.join(nm, "typescript/lib"))) if (/^lib\.(es\d+|esnext|decorators|webworker\.d)[\w.]*(?:\.d)?\.ts$/.test(f) && !/\.full\.d\.ts$/.test(f)) libs[f] = fs.readFileSync(path.join(nm, "typescript/lib", f), "utf8");
put("js/libs.json.gz", gz(JSON.stringify(libs)));

put("mongo/mongo.js", es("mongo.js", ...flags));

// PGlite picks its file loader by "am I in Node?". Here both sides use fetch(), and the citext extension is a data: URL inside the bundle.
const empty = path.join(dir, "empty.js"); fs.writeFileSync(empty, "export const existsSync = null, mkdirSync = null, resolve = null, join = null;\n");
let sql = es("sql.js", ...flags, "--loader:.gz=dataurl", `--alias:citext-bundle=${path.join(pg, "citext.tar.gz")}`, `--alias:fs=${empty}`, `--alias:path=${empty}`, "--alias:fs/promises=node:fs/promises", "--external:zlib", "--external:node:*");
const n = sql.length; sql = sql.replace(/if\(\w+\.IN_NODE\)(\{let \w+=await (?:Promise|import)[^]{0,200}?createGunzip|\{let \w+=await[^]{0,300}?existsSync)/, (m) => m.replace(/if\(\w+\.IN_NODE\)/, "if(0)")); if (sql.length === n) throw new Error("the extension loader of PGlite changed: check build.js");
put("sql/sql.js", sql);
for (const f of ["pglite.wasm", "initdb.wasm", "pglite.data"]) put(`sql/${f}.gz`, gz(fs.readFileSync(path.join(pg, f))));
for (const d of ["js", "sql", "mongo"]) console.log(fs.readdirSync(path.join(out, d)).map(f => `${d}/${f} ${fs.statSync(path.join(out, d, f)).size}`).join("\n"));
