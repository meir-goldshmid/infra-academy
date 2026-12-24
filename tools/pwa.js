// Writes the offline file list (path -> content hash) into sw.js.
// Usage: node tools/pwa.js           (run last, before publishing)
//        node tools/pwa.js --check   (exit 1 when sw.js is stale; tools/validate.js does this too)
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const root = path.join(__dirname, "..");
const SW = path.join(root, "sw.js");
const BLOCK = /\/\* generated:start \*\/[\s\S]*?\/\* generated:end \*\//;
const lf = (s) => s.replace(/\r\n/g, "\n");
const hash = (data) => crypto.createHash("sha256").update(data).digest("hex").slice(0, 16);

function block() {
  const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const local = [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g)].map(m => m[1]).filter(u => !/^(https?:|data:)/.test(u));
  const icons = JSON.parse(fs.readFileSync(path.join(root, "manifest.webmanifest"), "utf8")).icons.map(i => i.src);
  const files = {};
  for (const f of [...new Set(["index.html", "js/dojo-worker.js", ...local, ...icons])].sort()) {
    const p = path.join(root, f);
    // Windows checkouts have CRLF, GitHub Pages serves what git stores (LF): hash the LF form.
    files[f] = hash(/\.png$/.test(f) ? fs.readFileSync(p) : lf(fs.readFileSync(p, "utf8")));
  }
  return `/* generated:start */\nconst VERSION = "${hash(JSON.stringify(files))}";\nconst FILES = ${JSON.stringify(files, null, 1)};\n/* generated:end */`;
}
const isFresh = () => (lf(fs.readFileSync(SW, "utf8")).match(BLOCK) || [""])[0] === block();
module.exports = { isFresh };

if (require.main === module) {
  if (process.argv.includes("--check")) {
    if (!isFresh()) { console.log("sw.js is stale: run node tools/pwa.js"); process.exit(1); }
    console.log("OK");
  } else {
    const b = block();
    fs.writeFileSync(SW, lf(fs.readFileSync(SW, "utf8")).replace(BLOCK, () => b));
    console.log(`sw.js: ${b.split("\n").length - 5} files`);
  }
}
