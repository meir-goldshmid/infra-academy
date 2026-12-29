/* Labs engine: Docker. One Docker daemon on one host (W.docker.host, the laptop by default).
   W.docker = { containers: [{ id, name, image, status, exitCode, ports: [{host, container, ip}], networks, env, started, ... }],
                images: [{ repo, tag, id, size (MB), created, layers: [{by, size}], ... }], networks: [{ name, driver, subnet }], volumes: [{ name }] }
   What it simulates, like the real thing:
   - docker run / ps / logs / exec / stop / start / rm, -p (port is already allocated), -e / --env-file, -v (named volumes survive rm)
   - name resolution: only on user-defined networks (the default bridge has no DNS for container names)
   - an app that listens on 127.0.0.1 inside the container is not reachable through -p (connection reset)
   - docker build with BuildKit-style output and a real layer cache: a changed file invalidates its COPY layer and every step after it
   - image size = base image + layers of the final stage (multi-stage: only what you COPY --from is kept)
   - docker stop: PID 1 must handle SIGTERM; a shell-form CMD (sh -c) ignores it, so stop waits 10 s and kills (exit 137)
   - tag / push to a registry (E.addImage: the same image is then pullable by Kubernetes pods, by tag or by digest)
   - docker compose up -d / ps / logs / down from compose.yaml (project network, service names, named volumes, ${VAR} interpolation) */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;

  // ---------------- helpers ----------------
  const hex = (s, n) => { let out = "", i = 0; while (out.length < n) { let h = 2166136261 ^ (i * 40503); const t = s + "#" + i; for (let j = 0; j < t.length; j++) { h ^= t.charCodeAt(j); h = Math.imul(h, 16777619); } out += (h >>> 0).toString(16).padStart(8, "0"); i++; } return out.slice(0, n); };
  E.hex = hex;
  const err = (out, code) => ({ err: true, code: code == null ? 1 : code, out });
  const D = (W) => W.docker;
  // docker's units.HumanSize: 3 significant digits, decimal units
  const hsize = (mb) => { const b = mb * 1e6; if (b < 1000) return Math.round(b) + "B"; const u = ["kB", "MB", "GB", "TB"]; let v = b / 1000, i = 0; while (v >= 1000 && i < u.length - 1) { v /= 1000; i++; } return Number(v.toPrecision(3)) + u[i]; };
  E.hsize = hsize;
  // docker's units.HumanDuration
  const hdur = (sec) => { sec = Math.max(0, Math.floor(sec)); if (sec < 1) return "Less than a second"; if (sec < 60) return sec + " seconds"; const m = Math.floor(sec / 60); if (m === 1) return "About a minute"; if (m < 60) return m + " minutes"; const h = Math.round(sec / 3600); if (h === 1) return "About an hour"; if (h < 48) return h + " hours"; const d = Math.floor(h / 24); if (d < 14) return d + " days"; if (d < 60) return Math.floor(d / 7) + " weeks"; if (d < 730) return Math.floor(d / 30) + " months"; return Math.floor(d / 365) + " years"; };
  const ago = (W, t) => hdur(W.now - t) + " ago";
  const short = (id) => String(id || "").replace(/^sha256:/, "").slice(0, 12);
  const isoAt = (W, t) => E.iso(W, t);

  // ---------------- base images (on top of the Kubernetes engine's) ----------------
  // repo -> {tags: {tag: {size, user, shell}}, size, cmd, entry, user, shell, bins, os, cves}
  const BASE = {
    python: { cmd: ["python3"], size: 1020, os: "debian 12.8", bins: ["python", "python3", "pip", "curl", "bash", "apt-get"], tags: { "3.12": {}, "3.12-slim": { size: 124, bins: ["python", "python3", "pip", "bash"] }, "3.12-alpine": { size: 57.1, os: "alpine 3.21", bins: ["python", "python3", "pip", "wget", "nslookup", "ping"] } } },
    node: { cmd: ["node"], entry: ["docker-entrypoint.sh"], size: 1120, os: "debian 12.8", users: ["node"], bins: ["node", "npm", "curl", "bash"], tags: { "22": {}, "22-slim": { size: 226, bins: ["node", "npm", "bash"] }, "22-alpine": { size: 160, os: "alpine 3.21", bins: ["node", "npm", "wget", "nslookup"] } } },
    golang: { cmd: ["bash"], size: 853, os: "debian 13.8", bins: ["go", "bash", "curl", "git"], tags: { "1.27": {}, "1.27-alpine": { size: 263, os: "alpine 3.21" }, "1.23": {}, "1.23-alpine": { size: 263, os: "alpine 3.21" } } },
    alpine: { cmd: ["/bin/sh"], size: 7.8, os: "alpine 3.21", bins: ["wget", "nslookup", "ping", "nc", "apk"], tags: { "3.20": {}, "3.21": {}, latest: {} } },
    ubuntu: { cmd: ["/bin/bash"], size: 78.1, os: "ubuntu 24.04", bins: ["bash", "apt-get"], tags: { "24.04": {}, latest: {} } },
    debian: { cmd: ["bash"], size: 74.8, os: "debian 12.8", bins: ["bash", "apt-get"], tags: { "12-slim": {} } },
    "gcr.io/distroless/static-debian13": { cmd: [], size: 2.0, os: "debian 13.8", shell: false, bins: [], tags: { latest: {}, nonroot: { user: "65532:65532" } }, users: ["nonroot"] },
    "gcr.io/distroless/static-debian12": { cmd: [], size: 2.0, os: "debian 12.8", shell: false, bins: [], tags: { latest: {}, nonroot: { user: "65532:65532" } }, users: ["nonroot"] },
    "gcr.io/distroless/python3-debian12": { cmd: [], entry: ["/usr/bin/python3.11"], size: 52.8, os: "debian 12.8", shell: false, bins: ["python3"], tags: { latest: {}, nonroot: { user: "65532:65532" } }, users: ["nonroot"] },
    "gcr.io/distroless/base-debian12": { cmd: [], size: 20.7, os: "debian 12.8", shell: false, bins: [], tags: { latest: {}, nonroot: { user: "65532:65532" } }, users: ["nonroot"] }
  };
  // the Kubernetes engine's base images: what docker needs on top (command line, tools inside, sizes per tag)
  const K8SEXTRA = {
    nginx: { cmd: ["nginx", "-g", "daemon off;"], entry: ["/docker-entrypoint.sh"], os: "debian 13.8", bins: ["curl", "bash", "nginx"], stopGraceful: true, tags: { "1.30-alpine": { size: 47.9, os: "alpine 3.21", bins: ["wget", "nginx"] }, "1.27-alpine": { size: 47.9, os: "alpine 3.21", bins: ["wget", "nginx"] }, alpine: { size: 47.9, os: "alpine 3.21", bins: ["wget", "nginx"] } },
      files: { "/usr/share/nginx/html/index.html": "<!DOCTYPE html>\n<html><head><title>Welcome to nginx!</title></head>...</html>\n", "/usr/share/nginx/html/50x.html": "<!DOCTYPE html>\n<html><head><title>Error</title></head>...</html>\n", "/etc/nginx/conf.d/default.conf": "server {\n    listen       80;\n    server_name  localhost;\n    location / {\n        root   /usr/share/nginx/html;\n        index  index.html index.htm;\n    }\n}\n" } },
    busybox: { cmd: ["sh"], os: "busybox 1.36", bins: ["wget", "nslookup", "ping", "nc", "sleep", "sh"] },
    "curlimages/curl": { cmd: ["curl"], entry: ["/entrypoint.sh"], os: "alpine 3.21", bins: ["curl"], users: ["curl_user"], user: "curl_user" },
    redis: { cmd: ["redis-server"], entry: ["docker-entrypoint.sh"], os: "debian 12.8", bins: ["redis-cli", "bash"], stopGraceful: true },
    postgres: { cmd: ["postgres"], entry: ["docker-entrypoint.sh"], os: "debian 12.8", bins: ["psql", "pg_isready", "bash"], stopGraceful: true, users: ["postgres"], dataDir: "/var/lib/postgresql/data" },
    "ghcr.io/stefanprodan/podinfo": { cmd: ["./podinfo"], os: "alpine 3.21", bins: ["wget"], stopGraceful: true }
  };
  // made-up but realistic CVE counts per base OS, used by `trivy image`
  const CVES = { "debian 12.8": [2, 7, 18, 61, 0], "debian 13.8": [2, 7, 18, 61, 0], "ubuntu 24.04": [0, 3, 14, 22, 0], "alpine 3.21": [0, 0, 1, 2, 0], "busybox 1.36": [0, 0, 0, 1, 0] };
  E.inits.push(function (W) {
    Object.keys(BASE).forEach(r => { const b = BASE[r]; W.images[r] = { exits: true, size: b.size, logs: [], tags: {} }; Object.keys(b.tags).forEach(t => { W.images[r].tags[t] = { size: b.tags[t].size || b.size }; }); });
    W.docker = { host: "laptop", containers: [], images: [], networks: [], volumes: [], cache: {}, builds: [], apps: {}, sizes: {}, runRules: [], registries: { "registry.lab.local": { login: false } }, logins: {}, seq: 1, netSeq: 18 };
    const d = W.docker;
    d.networks.push({ name: "bridge", driver: "bridge", subnet: "172.17.0.0/16", gateway: "172.17.0.1", id: hex("net-bridge", 64), next: 2, builtin: true });
    d.networks.push({ name: "host", driver: "host", subnet: "", id: hex("net-host", 64), builtin: true });
    d.networks.push({ name: "none", driver: "null", subnet: "", id: hex("net-none", 64), builtin: true });
    W.internet = W.internet || {};
    W.digests = W.digests || {};
  });
  Object.keys(BASE).forEach(r => { E.baseTags[r] = Object.keys(BASE[r].tags); });

  // digest references: "repo:tag@sha256:x" or "repo@sha256:x" resolve by digest (Kubernetes uses this too)
  const baseParse = E.parseImage;
  E.parseImage = (ref) => { const r = baseParse(ref); const m = String(ref || "").match(/@(sha256:[a-f0-9]+)$/); if (m) r.tag = m[1]; return r; };
  const baseProfile = E.imageProfile;
  E.imageProfile = function (W, ref) {
    const p = baseProfile(W, ref); if (p) return p;
    const m = String(ref || "").match(/@(sha256:[a-f0-9]+)$/);
    if (m && W.digests && W.digests[m[1]]) return baseProfile(W, W.digests[m[1]]);
    return null;
  };

  // info about a reference that docker can pull: {repo, tag, prof, meta}
  function remote(W, ref) {
    const { repo, tag } = E.parseImage(ref);
    const prof = E.imageProfile(W, ref); if (!prof) return null;
    if (prof.meta) return { repo, tag, prof, meta: prof.meta };
    const b = BASE[repo] || K8SEXTRA[repo] || {}, bt = (b.tags || {})[tag] || {};
    const realTag = /^sha256:/.test(tag) ? (W.digests[tag] || "").split(":").pop() : tag;
    const size = bt.size || (BASE[repo] ? (BASE[repo].tags[realTag] || {}).size || BASE[repo].size : prof.size || 50);
    const meta = {
      size, user: bt.user || b.user || "", cmd: b.cmd || [], entry: b.entry || [], env: ["PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"], workdir: "",
      shell: bt.shell != null ? bt.shell : b.shell !== false, bins: bt.bins || b.bins || ["sh"], os: bt.os || b.os || "debian 12.8", users: ["root"].concat(b.users || []),
      files: Object.assign({}, b.files || {}), created: -86400 * 12, stopGraceful: !!b.stopGraceful, dataDir: b.dataDir,
      layers: [{ by: "# debian.sh --arch 'amd64' out/ '" + (/^debian 13/.test(bt.os || b.os) ? "trixie" : "bookworm") + "' '@1734912000'", size: size * 0.6, created: -86400 * 20 }, { by: "RUN /bin/sh -c set -eux; apt-get update; apt-get install -y --no-install-recommends ca-certificates # buildkit", size: size * 0.4, created: -86400 * 12 }]
    };
    meta.digest = "sha256:" + hex("digest:" + repo + ":" + realTag, 64);
    meta.id = "sha256:" + hex("id:" + repo + ":" + realTag, 64);
    W.digests[meta.digest] = repo + ":" + realTag;
    return { repo, tag, prof, meta };
  }
  const displayRepo = (ref) => { const { repo } = E.parseImage(ref); return repo; };
  const fullName = (repo) => (repo.split("/")[0].includes(".") || repo.split("/")[0].includes(":") || repo.startsWith("localhost") ? repo : "docker.io/" + (repo.includes("/") ? repo : "library/" + repo));

  // ---------------- local images ----------------
  function findImage(W, ref) {
    if (!ref) return null; const d = D(W);
    const m = String(ref).match(/@(sha256:[a-f0-9]+)$/);
    if (m) return d.images.find(i => i.digest === m[1] || (i.repoDigests || []).some(x => x.endsWith(m[1])));
    if (/^(sha256:)?[a-f0-9]{6,64}$/.test(ref)) { const id = ref.replace(/^sha256:/, ""); const hit = d.images.find(i => i.id.replace(/^sha256:/, "").startsWith(id)); if (hit) return hit; }
    const { repo, tag } = E.parseImage(ref);
    return d.images.find(i => i.repo === repo && i.tag === tag);
  }
  function addLocal(W, repo, tag, meta, prof) {
    const d = D(W);
    const old = d.images.find(i => i.repo === repo && i.tag === tag);
    if (old && old.id === meta.id) return old;
    if (old) { if (d.images.filter(i => i.id === old.id).length > 1) d.images.splice(d.images.indexOf(old), 1); else { old.repo = "<none>"; old.tag = "<none>"; } }
    const img = Object.assign({}, meta, { repo, tag, prof, files: Object.assign({}, meta.files || {}) });
    img.repoDigests = (meta.repoDigests || []).slice();
    d.images.push(img); return img;
  }
  // used by lab setups: an image already built on the laptop
  E.dockerImage = function (W, ref, prof, o) {
    o = o || {}; const { repo, tag } = E.parseImage(ref);
    const size = o.size || prof.size || 150;
    const meta = Object.assign({ id: "sha256:" + hex("img:" + ref + JSON.stringify(o), 64), size, user: o.user || "", cmd: o.cmd || [], entry: o.entry || [], env: o.env || [], workdir: o.workdir || "", shell: o.shell !== false, bins: o.bins || ["sh"], os: o.os || "debian 12.8", users: ["root"].concat(o.users || []), files: o.files || {}, created: o.created != null ? o.created : W.now - 3600, layers: o.layers || [{ by: "COPY . . # buildkit", size }], stopGraceful: o.stopGraceful !== false }, {});
    return addLocal(W, repo, tag, meta, Object.assign({ size }, prof));
  };

  function pullOut(W, ref, quiet) {
    const r = remote(W, ref); const { repo, tag } = E.parseImage(ref);
    if (!r) {
      const known = W.images[repo] || W.registry[repo];
      if (known) return { err: `Error response from daemon: manifest for ${ref} not found: manifest unknown: manifest unknown` };
      const reg = repo.split("/")[0];
      if (reg.includes(".") && !(D(W).registries[reg])) return { err: `Error response from daemon: Get "https://${reg}/v2/": dial tcp: lookup ${reg}: no such host` };
      return { err: `Error response from daemon: pull access denied for ${repo}, repository does not exist or may require 'docker login': denied: requested access to the resource is denied` };
    }
    const exists = findImage(W, ref);
    const fr = fullName(repo).replace(/^docker\.io\//, "");
    const lines = [`${/^sha256:/.test(tag) ? tag : tag}: Pulling from ${fr}`];
    if (exists && exists.id === r.meta.id) { lines.push(`Digest: ${r.meta.digest}`, `Status: Image is up to date for ${ref}`); }
    else {
      (r.meta.layers || []).concat([{}]).slice(0, Math.max(2, Math.min(5, (r.meta.layers || []).length + 1))).forEach((l, i) => lines.push(`${hex(repo + tag + i, 12)}: Pull complete`));
      lines.push(`Digest: ${r.meta.digest}`, `Status: Downloaded newer image for ${ref}`);
      const img = addLocal(W, repo, /^sha256:/.test(tag) ? "<none>" : tag, Object.assign({}, r.meta, { repoDigests: [repo + "@" + r.meta.digest], created: r.meta.created }), r.prof);
      if (!img.repoDigests.includes(repo + "@" + r.meta.digest)) img.repoDigests.push(repo + "@" + r.meta.digest);
    }
    lines.push(fullName(repo) + (/^sha256:/.test(tag) ? "@" + tag : ":" + tag));
    return { out: quiet ? "" : lines.join("\n"), lines };
  }

  // ---------------- networks and IPs ----------------
  const netOf = (W, name) => D(W).networks.find(n => n.name === name || n.id.startsWith(name));
  function ipOn(W, net) { const n = netOf(W, net); if (!n || !n.subnet) return ""; n.next = n.next || 2; const base = n.subnet.split(".").slice(0, 3).join("."); return base + "." + (n.next++); }
  function attach(W, c, net, aliases) { if (c.networks.includes(net)) return; c.networks.push(net); c.ips[net] = ipOn(W, net); c.aliases[net] = (aliases || []).slice(); }
  const userNets = (c) => c.networks.filter(n => !["bridge", "host", "none"].includes(n));
  const ctr = (W, ref) => ref ? D(W).containers.find(c => c.name === ref || c.id.startsWith(ref)) : null;
  E.dockerContainer = ctr;

  // ---------------- profiles: what a container does ----------------
  const bindOf = (prof, c) => { const b = typeof prof.bind === "function" ? prof.bind(c.env, c) : prof.bind; return b || "0.0.0.0"; };
  const portOf = (prof, c) => (c.env.PORT && prof.portFromEnv !== false ? +c.env.PORT : prof.port);
  function store(W, c) { // where the container's data lives: a named volume or its own writable layer
    const dd = c.dataDir; if (!dd) return c.rw;
    const m = c.mounts.find(x => dd === x.dest || dd.startsWith(x.dest.replace(/\/$/, "") + "/"));
    if (m && m.type === "volume") { const v = D(W).volumes.find(x => x.name === m.source); if (v) return v.data; }
    if (m && m.type === "bind") { W.docker.binds = W.docker.binds || {}; W.docker.binds[m.source] = W.docker.binds[m.source] || {}; return W.docker.binds[m.source]; }
    return c.rw;
  }
  E.dockerStore = store;
  function logLine(W, c, l) { c.logs.push(String(l)); if (c.logs.length > 400) c.logs.splice(0, c.logs.length - 400); }
  function boot(W, c) {
    const prof = c.prof || {}, sub = (s) => String(s).replace(/\$([A-Z_]+)/g, (m, k) => c.env[k] != null ? c.env[k] : k === "VERSION" ? (prof.tag || "") : k === "HOSTNAME" ? c.id.slice(0, 12) : m);
    c.status = "running"; c.exitCode = 0; c.started = W.now; c.startedAt = W.now; c.dieAt = null; c.restarting = false;
    if (c.dataDir) {
      const st = store(W, c);
      const missing = (prof.env || []).find(k => !c.env[k]);
      if (st.pg) { logLine(W, c, ""); logLine(W, c, "PostgreSQL Database directory appears to contain a database; Skipping initialization"); logLine(W, c, ""); }
      else if (missing) { String(sub(prof.crash || "")).split("\n").forEach(l => logLine(W, c, l)); c.dieAt = W.now + 1; c.dieCode = 1; return; }
      else { ["The files belonging to this database system will be owned by user \"postgres\".", "...", "PostgreSQL init process complete; ready for start up.", ""].forEach(l => logLine(W, c, l)); st.pg = { tables: {} }; }
      [`${E.iso(W).replace("T", " ").replace("Z", ".412 UTC")} [1] LOG:  starting PostgreSQL 17.2 (Debian 17.2-1.pgdg120+1) on x86_64-pc-linux-gnu`, `${E.iso(W).replace("T", " ").replace("Z", ".413 UTC")} [1] LOG:  listening on IPv4 address "0.0.0.0", port 5432`, `${E.iso(W).replace("T", " ").replace("Z", ".420 UTC")} [1] LOG:  database system is ready to accept connections`].forEach(l => logLine(W, c, l));
      return;
    }
    if (c.oneShot) return;
    const missing = (prof.env || []).find(k => !c.env[k]);
    if (missing) { String(sub(prof.crash || `error: required environment variable ${missing} is not set`)).split("\n").forEach(l => logLine(W, c, l)); c.dieAt = W.now + 1; c.dieCode = 1; return; }
    if (prof.crashIf) { const m = prof.crashIf(c.env, c.files); if (m) { String(m).split("\n").forEach(l => logLine(W, c, l)); c.dieAt = W.now + 1; c.dieCode = 1; return; } }
    const logs = typeof prof.logsFn === "function" ? prof.logsFn(c.env, c) : (prof.logs || []);
    logs.forEach(l => logLine(W, c, sub(l)));
    if (prof.exits && !c.cmdOverride) { c.dieAt = W.now + 0.5; c.dieCode = 0; }
  }
  function die(W, c, code) {
    c.status = "exited"; c.exitCode = code; c.finished = W.now; c.dieAt = null;
    const pol = c.restart || "no";
    if (!c.userStopped && (pol === "always" || pol === "unless-stopped" || (pol.startsWith("on-failure") && code !== 0))) { c.restarting = true; c.restartCount = (c.restartCount || 0) + 1; c.restartAt = W.now + Math.min(60, Math.pow(2, Math.min(6, c.restartCount - 1))); }
    if (c.autoRemove && !c.restarting) removeCtr(W, c);
  }
  function removeCtr(W, c) { const d = D(W); const i = d.containers.indexOf(c); if (i >= 0) d.containers.splice(i, 1); }
  E.ticks.push(function dockerTick(W) {
    if (!W.docker) return;
    W.docker.containers.slice().forEach(c => {
      if (c.status === "running" && c.dieAt != null && W.now >= c.dieAt) die(W, c, c.dieCode || 0);
      else if (c.restarting && W.now >= c.restartAt) boot(W, c);
    });
  });

  // a container serving a request on one of its ports
  function serve(W, c, port, req, viaProxy, fromCtr) {
    if (!c || c.status !== "running" || c.dieAt != null && W.now >= c.dieAt) return { err: viaProxy ? "reset" : "unreach" };
    const prof = c.prof || {};
    const lp = portOf(prof, c);
    if (!lp || lp !== port) return { err: viaProxy ? "reset" : "refused", ip: c.ips[c.networks[0]] };
    if (bindOf(prof, c) === "127.0.0.1" && !(fromCtr === c)) return { err: viaProxy ? "reset" : "refused", ip: c.ips[c.networks[0]] };
    if (prof.tcp) return { status: 200, body: "", ip: c.ips[c.networks[0]] };
    const env = Object.assign({ VERSION: prof.tag || "", HOSTNAME: c.id.slice(0, 12) }, c.env);
    const helper = { connect: (h, p, rq) => E.connect(W, { kind: "container", name: c.name }, h, p, rq || { method: "GET", path: "/" }), resolve: (h) => E.resolve(W, { kind: "container", name: c.name }, h), container: c, W };
    let r = null;
    if (prof.serve) r = prof.serve(req, env, c.files, helper);
    if (!r) {
      const paths = Object.assign({}, prof.paths || {});
      const body = paths[req.path || "/"];
      r = body == null ? { status: 404, body: prof.notFound || "404 page not found" } : { status: 200, body: String(typeof body === "function" ? body(env) : body).replace(/\$([A-Z_]+)/g, (m, k) => env[k] != null ? env[k] : m), headers: { "content-type": String(body)[0] === "{" ? "application/json" : "text/html" } };
    }
    if (prof.accessLog !== false && /nginx/.test(c.image)) logLine(W, c, `${viaProxy ? "172.17.0.1" : (fromCtr ? fromCtr.ips[fromCtr.networks[0]] : "172.17.0.1")} - - [18/Dec/2026:${new Date(W.startWall + W.now * 1000).toISOString().slice(11, 19)} +0000] "${req.method || "GET"} ${req.path || "/"} HTTP/1.1" ${r.status || 200} ${String(r.body || "").length} "-" "curl/8.11.1" "-"`);
    else if (prof.accessLog) logLine(W, c, prof.accessLog(req, r, env));
    return Object.assign({ ip: c.ips[c.networks[0]] }, r);
  }
  E.dockerServe = serve;

  // DNS seen from a container: Docker's embedded DNS (127.0.0.11) only on user-defined networks
  E.dns.push(function (W, from, name) {
    if (from.kind === "host" && /^localhost$/i.test(name)) return { ip: "127.0.0.1", server: "127.0.0.53" };
    if (from.kind !== "container") return;
    const me = ctr(W, from.name); if (!me) return;
    if (/^localhost$/i.test(name)) return { ip: "127.0.0.1", server: "127.0.0.11" };
    const nets = userNets(me);
    for (const n of nets) {
      const t = D(W).containers.find(x => x.status === "running" && x.networks.includes(n) && (x.name === name || (x.aliases[n] || []).includes(name) || x.id.slice(0, 12) === name));
      if (t) return { ip: t.ips[n], server: "127.0.0.11", ttl: 600, fqdn: name };
    }
    const srv = nets.length ? "127.0.0.11" : hostNameserver(W);
    const ext = (W.internet || {})[name.replace(/\.$/, "")]; if (ext) return { ip: ext.ip, server: srv, ttl: 300 };
    if (!name.includes(".") && !nets.length) return { err: "NXDOMAIN", server: srv };
    return { err: "NXDOMAIN", server: srv };
  });
  function hostNameserver(W) { const h = W.hosts[D(W).host]; const rc = h && h.fs["/etc/resolv.conf"]; const m = rc && rc.match(/^nameserver\s+(\S+)/m); return m ? m[1] : "192.168.1.1"; }
  // connections from a container
  E.conns.push(function (W, from, host, port, req) {
    if (from.kind !== "container") return;
    const me = ctr(W, from.name); if (!me) return { err: "unreach" };
    const r = E.resolve(W, from, host); if (r.err) return { err: "dns" };
    if (/^127\./.test(r.ip)) return serve(W, me, port, req, false, me);
    const t = D(W).containers.find(x => x.status === "running" && Object.keys(x.ips).some(n => x.ips[n] === r.ip));
    if (t) { const shared = Object.keys(t.ips).some(n => t.ips[n] === r.ip && me.networks.includes(n)); if (!shared) return { err: "timeout", ip: r.ip }; return serve(W, t, port, req, false, me); }
    const ext = Object.values(W.internet || {}).find(x => x.ip === r.ip);
    if (ext) return Object.assign({ ip: r.ip }, ext.serve ? ext.serve(req) : { status: 200, body: ext.body || "ok" });
    return { err: "timeout", ip: r.ip };
  });
  // connections from the docker host: published ports (docker-proxy) and container IPs on the bridges
  E.conns.push(function (W, from, host, port, req) {
    if (from.kind !== "host" || !W.docker || from.host !== D(W).host) return;
    const h = W.hosts[from.host];
    const myIps = ["127.0.0.1", "localhost", "0.0.0.0"].concat(((h.net || {}).ifaces || []).map(i => i.ip));
    if (myIps.includes(host)) {
      const c = D(W).containers.find(x => x.status === "running" && x.ports.some(p => p.host === port && (!p.ip || p.ip === "0.0.0.0" || p.ip === host || (p.ip === "127.0.0.1" && host === "localhost"))));
      if (c) { const p = c.ports.find(x => x.host === port); return serve(W, c, p.container, req, true); }
      if (!h.net) return { err: "refused", ip: "127.0.0.1" };
      return;
    }
    const t = D(W).containers.find(x => x.status === "running" && Object.values(x.ips).includes(host));
    if (t) return serve(W, t, port, req, false);
  });

  // ---------------- commands inside a container ----------------
  const inCtr = (ctx) => ctx.from && ctx.from.kind === "container" ? ctr(ctx.W, ctx.from.name) : null;
  function ctrFiles(W, c) {
    const f = Object.assign({}, c.files || {});
    const un = userNets(c);
    f["/etc/resolv.conf"] = un.length ? "# Generated by Docker Engine.\nnameserver 127.0.0.11\nsearch .\noptions ndots:0\n" : ((W.hosts[D(W).host] || {}).fs || {})["/etc/resolv.conf"] || "nameserver 192.168.1.1\n";
    f["/etc/hosts"] = "127.0.0.1\tlocalhost\n::1\tlocalhost ip6-localhost ip6-loopback\n" + c.networks.filter(n => c.ips[n]).map(n => `${c.ips[n]}\t${c.id.slice(0, 12)}`).join("\n") + "\n";
    f["/etc/hostname"] = c.id.slice(0, 12) + "\n";
    return f;
  }
  const wrap = (name, fn) => { const base = C[name]; C[name] = (a, ctx) => { const c = inCtr(ctx); if (!c) return base ? base(a, ctx) : err(`${name}: command not found`, 127); return fn(a, ctx, c, base); }; };
  ["env", "printenv"].forEach(n => wrap(n, (a, ctx, c) => { const env = Object.assign({ PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", HOSTNAME: c.id.slice(0, 12), HOME: c.user && c.user !== "root" ? "/home/" + c.user : "/root" }, c.env); if (a[1]) return env[a[1]] != null ? env[a[1]] : { code: 1, out: "" }; return Object.entries(env).map(([k, v]) => `${k}=${v}`).join("\n"); }));
  wrap("cat", (a, ctx, c) => { const fl = ctrFiles(ctx.W, c); return a.slice(1).filter(x => !x.startsWith("-")).map(p => { const k = p.startsWith("/") ? p : (c.workdir || "/").replace(/\/$/, "") + "/" + p; if (fl[k] != null) return fl[k].replace(/\n$/, ""); throw err(`cat: ${p}: No such file or directory`); }).join("\n"); });
  wrap("ls", (a, ctx, c) => { const fl = ctrFiles(ctx.W, c); let d = a.slice(1).find(x => !x.startsWith("-")) || c.workdir || "/"; if (!d.startsWith("/")) d = (c.workdir || "/").replace(/\/$/, "") + "/" + d; d = d.replace(/\/$/, ""); const names = [...new Set(Object.keys(fl).filter(k => k.startsWith(d + "/")).map(k => k.slice(d.length + 1).split("/")[0]))].sort(); if (names.length) return names.join("  "); if (d === "") return "bin   dev  etc  home  lib  proc  root  run  sys  tmp  usr  var"; return err(`ls: cannot access '${d}': No such file or directory`, 2); });
  wrap("whoami", (a, ctx, c) => { const u = String(c.user || "root").split(":")[0]; if (/^\d+$/.test(u)) return u === "0" ? "root" : err(`whoami: cannot find name for user ID ${u}`); return u; });
  wrap("id", (a, ctx, c) => { const u = String(c.user || "root").split(":")[0]; if (u === "root" || u === "0") return "uid=0(root) gid=0(root) groups=0(root)"; if (/^\d+$/.test(u)) return `uid=${u} gid=${String(c.user).split(":")[1] || u} groups=${String(c.user).split(":")[1] || u}`; return `uid=10001(${u}) gid=10001(${u}) groups=10001(${u})`; });
  wrap("hostname", (a, ctx, c) => c.id.slice(0, 12));
  wrap("ps", (a, ctx, c) => { const cmd = (c.entry || []).concat(c.cmd || []).join(" ") || "sh"; return `PID   USER     TIME  COMMAND\n    1 ${E.pad(String(c.user || "root").split(":")[0], 8)} 0:00 ${cmd}\n   ${E.pad(7, 2)} ${E.pad(String(c.user || "root").split(":")[0], 8)} 0:00 ps`; });
  // a tiny psql: CREATE TABLE, INSERT, SELECT count(*) / SELECT *
  C.psql = (a, ctx) => {
    const c = inCtr(ctx); if (!c || !c.dataDir) return err("psql: error: connection to server on socket \"/var/run/postgresql/.s.PGSQL.5432\" failed: No such file or directory\n\tIs the server running locally and accepting connections on that socket?", 2);
    const i = a.indexOf("-c"); const sql = i >= 0 ? a.slice(i + 1).join(" ").trim().replace(/;$/, "") : "";
    if (!sql) return "(interactive psql is not simulated: use psql -U postgres -c \"SQL\")";
    const st = store(ctx.W, c); st.pg = st.pg || { tables: {} }; const T = st.pg.tables; let m;
    if ((m = sql.match(/^create\s+table\s+(?:if\s+not\s+exists\s+)?(\w+)\s*\((.*)\)$/i))) { if (T[m[1]] && !/if not exists/i.test(sql)) return err(`ERROR:  relation "${m[1]}" already exists`); T[m[1]] = T[m[1]] || { cols: m[2].split(",").map(x => x.trim().split(/\s+/)[0]), rows: [] }; return "CREATE TABLE"; }
    if ((m = sql.match(/^insert\s+into\s+(\w+)(?:\s*\([^)]*\))?\s+values\s*(.*)$/i))) { const t = T[m[1]]; if (!t) return err(`ERROR:  relation "${m[1]}" does not exist\nLINE 1: INSERT INTO ${m[1]}`); const rows = m[2].match(/\(([^)]*)\)/g) || []; rows.forEach(r => t.rows.push(r.slice(1, -1).split(",").map(x => x.trim().replace(/^'|'$/g, "")))); return `INSERT 0 ${rows.length}`; }
    if ((m = sql.match(/^select\s+count\(\*\)\s+from\s+(\w+)$/i))) { const t = T[m[1]]; if (!t) return err(`ERROR:  relation "${m[1]}" does not exist\nLINE 1: SELECT count(*) FROM ${m[1]}\n                             ^`); return ` count \n-------\n ${String(t.rows.length).padStart(5)}\n(1 row)`; }
    if ((m = sql.match(/^select\s+\*\s+from\s+(\w+)$/i))) { const t = T[m[1]]; if (!t) return err(`ERROR:  relation "${m[1]}" does not exist`); const w = t.cols.map((h, j) => Math.max(h.length, ...t.rows.map(r => String(r[j] || "").length))); const line = (cells) => " " + cells.map((x, j) => String(x || "").padEnd(w[j])).join(" | "); return [line(t.cols), w.map(x => "-".repeat(x + 2)).join("+").replace(/^-/, "-"), ...t.rows.map(line), `(${t.rows.length} row${t.rows.length === 1 ? "" : "s"})`].join("\n"); }
    if (/^\\dt$/.test(sql)) { const ks = Object.keys(T); if (!ks.length) return "Did not find any relations."; return "        List of relations\n Schema |  Name  | Type  |  Owner   \n--------+--------+-------+----------\n" + ks.map(k => ` public | ${k.padEnd(6)} | table | postgres`).join("\n") + `\n(${ks.length} row${ks.length > 1 ? "s" : ""})`; }
    return err(`ERROR:  this simulator's psql understands CREATE TABLE, INSERT INTO ... VALUES, SELECT count(*) / SELECT * FROM t, \\dt`);
  };
  C.pg_isready = (a, ctx) => { const c = inCtr(ctx); return c && c.dataDir && c.status === "running" && !c.dieAt ? "/var/run/postgresql:5432 - accepting connections" : err("/var/run/postgresql:5432 - no response", 2); };

  // ---------------- docker run ----------------
  const VAL = { "--name": "name", "-p": "p", "--publish": "p", "-e": "e", "--env": "e", "--env-file": "envFile", "--network": "net", "--net": "net", "-v": "v", "--volume": "v", "-u": "user", "--user": "user", "--entrypoint": "entry", "-w": "w", "--workdir": "w", "--restart": "restart", "-m": "mem", "--memory": "mem", "--cpus": "cpus", "--platform": "platform", "-h": "hostname", "--hostname": "hostname", "-l": "label", "--label": "label", "--mount": "mount", "--network-alias": "alias", "--cap-drop": "capdrop", "--cap-add": "capadd", "--pull": "pull", "--health-cmd": "hc", "--stop-timeout": "stopTimeout" };
  const MULTI = ["p", "e", "envFile", "v", "label", "alias", "capdrop", "capadd"];
  const BOOL = { "--rm": "rm", "-d": "d", "--detach": "d", "-i": "i", "--interactive": "i", "-t": "t", "--tty": "t", "--read-only": "readOnly", "--privileged": "privileged", "--init": "init", "-P": "P", "--publish-all": "P" };
  function parseRun(args) {
    const o = { cmd: [] }; MULTI.forEach(k => { o[k] = []; });
    const set = (k, v) => { if (MULTI.includes(k)) o[k].push(v); else o[k] = v; };
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (o.image) { o.cmd.push(a); continue; }
      let m;
      if ((m = a.match(/^(--[a-z-]+)=(.*)$/))) { if (VAL[m[1]]) set(VAL[m[1]], m[2]); else if (BOOL[m[1]]) o[BOOL[m[1]]] = m[2] !== "false"; else return { bad: a }; continue; }
      if (VAL[a]) { set(VAL[a], args[++i]); continue; }
      if (BOOL[a]) { o[BOOL[a]] = true; continue; }
      if ((m = a.match(/^-([a-zA-Z])(.+)$/)) && VAL["-" + m[1]] && !/^[a-zA-Z]+$/.test(m[2])) { set(VAL["-" + m[1]], m[2].replace(/^=/, "")); continue; }
      if (/^-[a-zA-Z]+$/.test(a)) { for (const ch of a.slice(1)) { if (BOOL["-" + ch]) o[BOOL["-" + ch]] = true; else if (VAL["-" + ch]) { set(VAL["-" + ch], args[++i]); } else return { bad: "-" + ch }; } continue; }
      if (a.startsWith("-")) return { bad: a };
      o.image = a;
    }
    return o;
  }
  const NAMES_A = ["admiring", "brave", "clever", "dreamy", "eager", "focused", "gifted", "happy", "jolly", "keen", "loving", "modest", "nifty", "quirky", "serene", "tender", "vibrant", "wizardly", "zealous"];
  const NAMES_B = ["hopper", "lovelace", "turing", "torvalds", "ritchie", "thompson", "hamilton", "babbage", "curie", "darwin", "euler", "fermi", "goldberg", "kare", "liskov", "mccarthy", "pike", "shannon", "wozniak"];
  function parsePorts(list) {
    const out = [];
    for (const s of list) {
      const m = String(s).match(/^(?:(\d+\.\d+\.\d+\.\d+):)?(?:(\d+)?:)?(\d+)(?:\/(tcp|udp))?$/);
      if (!m) return { bad: `docker: invalid publish opts format (should be name=value but got '${s}')` };
      out.push({ ip: m[1] || "0.0.0.0", host: m[2] ? +m[2] : null, container: +m[3], proto: m[4] || "tcp" });
    }
    return out;
  }
  function parseEnvFile(text) { const env = {}; String(text || "").split("\n").forEach(l => { l = l.trim(); if (!l || l.startsWith("#")) return; const i = l.indexOf("="); if (i < 0) return; env[l.slice(0, i).trim()] = l.slice(i + 1).replace(/^["']|["']$/g, ""); }); return env; }
  E.parseEnvFile = parseEnvFile;
  function hostPortBusy(W, port, ip, except) {
    const c = D(W).containers.find(x => x !== except && x.status === "running" && x.ports.some(p => p.host === port && (p.ip === "0.0.0.0" || ip === "0.0.0.0" || p.ip === ip)));
    if (c) return "docker";
    const h = W.hosts[D(W).host]; if (h && h.net && (h.net.listen || []).some(l => l.up !== false && l.port === port && (l.bind === "0.0.0.0" || ip === "0.0.0.0" || l.bind === ip))) return "host";
    return null;
  }
  // create + start a container; returns {c, out, err}
  function createCtr(W, ctx, o, extra) {
    const d = D(W); extra = extra || {};
    const ref = o.image;
    let img = findImage(W, ref); const lines = [];
    if (!img || o.pull === "always") {
      if (!img) lines.push(`Unable to find image '${ref.includes(":") || ref.includes("@") ? ref : ref + ":latest"}' locally`);
      const p = pullOut(W, ref.includes(":") || ref.includes("@") ? ref : ref + ":latest");
      if (p.err) return { err: lines.concat("docker: " + p.err + "\n\nRun 'docker run --help' for more information").join("\n"), code: 125 };
      lines.push(...p.lines.slice(0, -1)); img = findImage(W, ref.includes(":") || ref.includes("@") ? ref : ref + ":latest");
    }
    const name = o.name || (NAMES_A[Math.floor(W.rand() * NAMES_A.length)] + "_" + NAMES_B[Math.floor(W.rand() * NAMES_B.length)]);
    const same = d.containers.find(x => x.name === name);
    if (same) return { err: lines.concat(`docker: Error response from daemon: Conflict. The container name "/${name}" is already in use by container "${same.id}". You have to remove (or rename) that container to be able to reuse that name.\n\nRun 'docker run --help' for more information`).join("\n"), code: 125 };
    const net = o.net || "bridge";
    if (!netOf(W, net)) return { err: lines.concat(`docker: Error response from daemon: network ${net} not found\n\nRun 'docker run --help' for more information`).join("\n"), code: 125 };
    const ports = parsePorts(o.p || []); if (ports.bad) return { err: ports.bad, code: 125 };
    // environment: image ENV, then --env-file, then -e
    const env = {}; (img.env || []).forEach(kv => { const i = kv.indexOf("="); env[kv.slice(0, i)] = kv.slice(i + 1); });
    for (const f of o.envFile || []) { const t = E.read(W, f); if (t == null) return { err: `docker: open ${f}: no such file or directory\n\nRun 'docker run --help' for more information`, code: 125 }; Object.assign(env, parseEnvFile(t)); }
    for (const kv of o.e || []) { const i = kv.indexOf("="); if (i < 0) { const hv = (E.host(W).env || {})[kv]; if (hv != null) env[kv] = hv; } else env[kv.slice(0, i)] = kv.slice(i + 1); }
    Object.assign(env, extra.env || {});
    // mounts
    const mounts = [];
    for (const v of o.v || []) {
      const parts = String(v).split(":"); if (parts.length < 2) { mounts.push({ type: "volume", source: hex("anon" + W.now + v, 64), dest: parts[0] }); continue; }
      const src = parts[0], dest = parts[1], ro = parts[2] === "ro";
      if (/^[./~]/.test(src)) mounts.push({ type: "bind", source: E.norm(W, src), dest, ro });
      else { if (!d.volumes.find(x => x.name === src)) d.volumes.push({ name: src, driver: "local", created: W.now, data: {}, labels: extra.volLabels || {} }); mounts.push({ type: "volume", source: src, dest, ro }); }
    }
    const id = hex("ctr:" + name + ":" + W.now + ":" + (d.seq++), 64);
    const user = o.user != null ? o.user : (img.user || "");
    const entry = o.entry != null ? (o.entry ? [o.entry] : []) : (img.entry || []);
    const cmd = o.cmd && o.cmd.length ? o.cmd : (img.cmd || []);
    const c = {
      id, name, image: ref, imageId: img.id, status: "created", exitCode: 0, ports: [], networks: [], env, started: null, created: W.now,
      ips: {}, aliases: {}, mounts, user, entry, cmd, cmdOverride: !!(o.cmd && o.cmd.length), cmdForm: o.cmd && o.cmd.length ? "exec" : img.cmdForm || "exec", workdir: o.w || img.workdir || "",
      logs: [], rw: {}, restart: o.restart || "no", autoRemove: !!o.rm, prof: img.prof || {}, files: Object.assign({}, img.files || {}), dataDir: img.dataDir || (img.prof || {}).dataDir,
      shell: img.shell !== false, bins: img.bins || ["sh"], stopGraceful: img.stopGraceful, compose: extra.compose || null, labels: Object.assign({}, extra.labels || {}), readOnly: !!o.readOnly, capDrop: o.capdrop || []
    };
    if (user && !/^\d+(:\d+)?$/.test(user) && !(img.users || ["root"]).includes(String(user).split(":")[0])) {
      d.containers.push(c); return { err: lines.concat(`docker: Error response from daemon: unable to find user ${String(user).split(":")[0]}: no matching entries in passwd file\n\nRun 'docker run --help' for more information`).join("\n"), code: 126, c };
    }
    attach(W, c, net, (o.alias || []).concat(extra.aliases || []));
    (extra.moreNets || []).forEach(n => attach(W, c, n, extra.aliases || []));
    d.containers.push(c);
    // publish ports: the host port must be free
    ports.forEach(p => { if (p.host == null) p.host = 32768 + (d.seq * 7) % 900; });
    c.ports = ports.map(p => ({ host: p.host, container: p.container, ip: p.ip, proto: p.proto }));
    for (const p of ports) {
      const busy = hostPortBusy(W, p.host, p.ip, c);
      if (busy === "docker") return { err: lines.concat(`docker: Error response from daemon: driver failed programming external connectivity on endpoint ${name} (${hex(id + "ep", 64)}): Bind for ${p.ip}:${p.host} failed: port is already allocated\n\nRun 'docker run --help' for more information`).join("\n"), code: 125, c };
      if (busy === "host") return { err: lines.concat(`docker: Error response from daemon: driver failed programming external connectivity on endpoint ${name} (${hex(id + "ep", 64)}): Error starting userland proxy: listen tcp4 ${p.ip}:${p.host}: bind: address already in use\n\nRun 'docker run --help' for more information`).join("\n"), code: 125, c };
    }
    // interactive shells are not simulated
    if ((o.i || o.t) && !c.cmdOverride && !(c.prof || {}).port) { c.oneShot = true; }
    if (c.cmdOverride && !(o.d && ((c.prof || {}).port && !/^(sh|bash|\/bin\/sh)$/.test(c.cmd[0]) || c.cmd[0] === "sleep"))) c.oneShot = true;
    boot(W, c);
    return { c, lines };
  }
  // run a command inside a container (docker exec and one-shot docker run)
  function runIn(W, ctx, c, argv) {
    if (!argv.length) return err("docker: no command given");
    let a = argv;
    if (/^(sh|bash|\/bin\/sh|\/bin\/bash|ash)$/.test(a[0])) {
      if (!c.shell) return err(`OCI runtime exec failed: exec failed: unable to start container process: exec: "${a[0]}": executable file not found in $PATH: unknown`, 127);
      if (a[1] !== "-c") return { out: E.tx(W)("(interactive shells are not simulated here: run one command at a time, e.g. docker exec " + c.name + " ls /)", "(shell אינטראקטיבי לא מדומה כאן: הרץ פקודה אחת בכל פעם, למשל docker exec " + c.name + " ls /)") };
      a = E.tokenize(a.slice(2).join(" ")).filter(x => typeof x === "string");
    }
    const common = ["env", "printenv", "cat", "ls", "whoami", "id", "hostname", "ps", "echo", "sleep", "true", "false"];
    const bin = a[0].replace(/^.*\//, "");
    const has = (c.bins || []).includes(bin) || (c.shell && common.includes(bin)) || ((c.prof || {}).bins || []).includes(bin) || (c.cmd || []).concat(c.entry || []).some(x => String(x).replace(/^.*\//, "") === bin);
    if (!has || !C[bin]) {
      if (has && !C[bin]) return { out: "" };
      return err(`OCI runtime exec failed: exec failed: unable to start container process: exec: "${a[0]}": executable file not found in $PATH: unknown`, 127);
    }
    return ctx.exec([bin].concat(a.slice(1)), { from: { kind: "container", name: c.name } });
  }

  function stopCtr(W, ctx, c, t) {
    if (c.status !== "running") { c.restarting = false; c.userStopped = true; return; }
    c.userStopped = true; c.restarting = false;
    const graceful = c.stopGraceful || ((c.prof || {}).sigterm && c.cmdForm === "exec") || ((c.prof || {}).sigtermFn && c.prof.sigtermFn(c));
    if (graceful) { (c.prof || {}).stopLogs && c.prof.stopLogs.forEach(l => logLine(W, c, l)); if (/nginx/.test(c.image)) logLine(W, c, `${E.iso(W).replace("T", " ").replace("-", "/").replace("-", "/").replace("Z", "")} [notice] 1#1: signal 3 (SIGQUIT) received, shutting down`); die(W, c, 0); ctx.session.tick(1); }
    else { const s = t != null ? +t : 10; ctx.session.tick(s); die(W, c, 137); }
  }

  // ---------------- docker ps / images formatting ----------------
  const cmdCol = (c) => { const s = (c.entry || []).concat(c.cmd || []).map(x => /\s/.test(x) ? `'${x}'` : x).join(" "); return '"' + (s.length > 20 ? s.slice(0, 19) + "…" : s) + '"'; };
  const portsCol = (c) => c.status === "running" ? c.ports.map(p => p.ip && p.ip !== "0.0.0.0" ? `${p.ip}:${p.host}->${p.container}/${p.proto || "tcp"}` : `0.0.0.0:${p.host}->${p.container}/${p.proto || "tcp"}, [::]:${p.host}->${p.container}/${p.proto || "tcp"}`).join(", ") || (exposedOf(c)) : "";
  const exposedOf = (c) => { const p = (c.prof || {}).port; return p && !(c.prof || {}).noExpose ? `${p}/tcp` : ""; };
  const statusCol = (W, c) => c.restarting ? `Restarting (${c.exitCode}) ${ago(W, c.finished)}` : c.status === "running" ? `Up ${hdur(W.now - c.started)}` : c.status === "created" ? "Created" : `Exited (${c.exitCode}) ${ago(W, c.finished)}`;
  function psTable(W, list) { return E.table(["CONTAINER ID", "IMAGE", "COMMAND", "CREATED", "STATUS", "PORTS", "NAMES"], list.map(c => [c.id.slice(0, 12), c.image, cmdCol(c), ago(W, c.created), statusCol(W, c), portsCol(c), c.name])); }

  // ---------------- Go templates (docker inspect -f, --format) ----------------
  const gofmt = (v) => v == null ? "<no value>" : Array.isArray(v) ? "[" + v.map(gofmt).join(" ") + "]" : typeof v === "object" ? "map[" + Object.keys(v).sort().map(k => k + ":" + gofmt(v[k])).join(" ") + "]" : String(v);
  function gotmpl(t, obj) {
    const getp = (o, p) => p === "." ? o : String(p).replace(/^\./, "").split(".").filter(Boolean).reduce((a, k) => a == null ? undefined : a[k], o);
    t = t.replace(/\{\{\s*range\s+\$?\w*,?\s*\$?\w*\s*:?=?\s*(\.[\w.]*)\s*\}\}([\s\S]*?)\{\{\s*end\s*\}\}/g, (m, p, body) => { const v = getp(obj, p); const items = Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : []; return items.map(x => gotmpl(body, x)).join(""); });
    return t.replace(/\{\{\s*(json\s+|index\s+)?(\.[\w.]*)\s*(\d+|"[^"]*")?\s*\}\}/g, (m, fn, p, idx) => {
      let v = getp(obj, p);
      if (fn && fn.trim() === "index") v = v == null ? undefined : v[/^"/.test(idx) ? idx.slice(1, -1) : +idx];
      if (fn && fn.trim() === "json") return JSON.stringify(v === undefined ? null : v);
      return v === undefined ? "<no value>" : gofmt(v);
    });
  }
  function inspectCtr(W, c) {
    const nets = {}; c.networks.forEach(n => { const nn = netOf(W, n); nets[n] = { Aliases: (c.aliases[n] || []).length ? c.aliases[n] : null, NetworkID: nn ? nn.id : "", Gateway: nn && nn.subnet ? nn.subnet.replace(/\.0\.0\/16$/, ".0.1") : "", IPAddress: c.ips[n] || "", IPPrefixLen: 16, MacAddress: "02:42:" + hex(c.id + n, 8).match(/../g).join(":"), DNSNames: userNets(c).includes(n) ? [c.name, c.id.slice(0, 12)].concat(c.aliases[n] || []) : null }; });
    const pb = {}; c.ports.forEach(p => { pb[`${p.container}/tcp`] = [{ HostIp: p.ip === "0.0.0.0" ? "" : p.ip, HostPort: String(p.host) }]; });
    return {
      Id: c.id, Created: isoAt(W, c.created), Path: (c.entry.concat(c.cmd))[0] || "", Args: c.entry.concat(c.cmd).slice(1),
      State: { Status: c.restarting ? "restarting" : c.status, Running: c.status === "running", Restarting: !!c.restarting, OOMKilled: false, Dead: false, Pid: c.status === "running" ? 4000 + c.id.charCodeAt(0) : 0, ExitCode: c.exitCode, Error: "", StartedAt: c.startedAt != null ? isoAt(W, c.startedAt) : "0001-01-01T00:00:00Z", FinishedAt: c.finished != null ? isoAt(W, c.finished) : "0001-01-01T00:00:00Z" },
      Image: c.imageId, Name: "/" + c.name, RestartCount: c.restartCount || 0,
      HostConfig: { Binds: c.mounts.filter(m => m.type === "bind").map(m => `${m.source}:${m.dest}`), NetworkMode: c.networks[0], PortBindings: pb, RestartPolicy: { Name: c.restart, MaximumRetryCount: 0 }, AutoRemove: c.autoRemove, ReadonlyRootfs: c.readOnly, CapDrop: c.capDrop.length ? c.capDrop : null, Privileged: false },
      Mounts: c.mounts.map(m => ({ Type: m.type, Name: m.type === "volume" ? m.source : undefined, Source: m.type === "volume" ? `/var/lib/docker/volumes/${m.source}/_data` : m.source, Destination: m.dest, Driver: m.type === "volume" ? "local" : undefined, RW: !m.ro })),
      Config: { Hostname: c.id.slice(0, 12), User: c.user || "", Env: Object.entries(c.env).map(([k, v]) => `${k}=${v}`), Cmd: c.cmd.length ? c.cmd : null, Image: c.image, WorkingDir: c.workdir || "", Entrypoint: c.entry.length ? c.entry : null, ExposedPorts: (c.prof || {}).port ? { [`${c.prof.port}/tcp`]: {} } : null, Labels: c.labels },
      NetworkSettings: { IPAddress: c.ips.bridge || "", Ports: pb, Networks: nets }
    };
  }
  function inspectImg(W, i) {
    return { Id: i.id, RepoTags: W.docker.images.filter(x => x.id === i.id && x.repo !== "<none>").map(x => `${x.repo}:${x.tag}`), RepoDigests: i.repoDigests || [], Created: isoAt(W, i.created), Architecture: "amd64", Os: "linux", Size: Math.round(i.size * 1e6),
      Config: { User: i.user || "", Env: i.env || [], Cmd: (i.cmd || []).length ? i.cmd : null, Entrypoint: (i.entry || []).length ? i.entry : null, WorkingDir: i.workdir || "", ExposedPorts: (i.expose || []).length ? Object.fromEntries(i.expose.map(p => [p + "/tcp", {}])) : null, Labels: i.labels || null },
      RootFS: { Type: "layers", Layers: (i.layers || []).map((l, k) => "sha256:" + hex(i.id + "layer" + k, 64)) } };
  }

  // ---------------- docker build ----------------
  function dockerignore(text) {
    const pats = String(text || "").split("\n").map(l => l.trim()).filter(l => l && !l.startsWith("#"));
    const rx = pats.map(p => { const neg = p.startsWith("!"); const s = p.replace(/^!/, "").replace(/^\.\//, "").replace(/^\//, "").replace(/\/$/, ""); const r = new RegExp("^" + s.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*\*/g, "\u0000").replace(/\*/g, "[^/]*").replace(/\u0000/g, ".*").replace(/\?/g, "[^/]") + "(/.*)?$"); return { neg, r }; });
    return (rel) => { let ex = false; rx.forEach(x => { if (x.r.test(rel)) ex = !x.neg; }); return ex; };
  }
  // MB of a set of host files: lab size hints (W.docker.sizes: {"/abs/prefix": MB}) or the text size
  function sizeOf(W, paths) {
    const hints = W.docker.sizes || {}; let mb = 0; const used = {};
    paths.forEach(p => { const k = Object.keys(hints).find(h => p === h || p.startsWith(h.replace(/\/$/, "") + "/")); if (k) { if (!used[k]) { used[k] = 1; mb += hints[k]; } } else mb += ((E.read(W, p) || "").length + 200) / 1e6; });
    return mb;
  }
  const RUNRULES = [
    { re: /pip3? install/, sec: 38.2, mb: (t) => /--no-cache-dir/.test(t) ? 48.3 : 69.5, path: "/usr/local/lib/python3.12/site-packages" },
    { re: /npm (ci|install)/, sec: 24.6, mb: () => 86.1, path: (w) => (w || "/") .replace(/\/$/, "") + "/node_modules" },
    { re: /go mod download/, sec: 11.8, mb: () => 162, path: "/go/pkg/mod" },
    { re: /go build/, sec: 27.4, mb: () => 14.2, path: (w, t) => { const m = t.match(/-o\s+(\S+)/); return m ? (m[1].startsWith("/") ? m[1] : (w || "/").replace(/\/$/, "") + "/" + m[1]) : (w || "/").replace(/\/$/, "") + "/app"; }, extra: { path: "/root/.cache/go-build", mb: 188 } },
    { re: /apt-get .*install/, sec: 21.3, mb: (t) => /rm -rf \/var\/lib\/apt\/lists/.test(t) ? 96 : 141, path: "/usr/lib/x86_64-linux-gnu/apt-pkgs" },
    { re: /apk add/, sec: 3.1, mb: () => 11.4, path: "/usr/lib/apk-pkgs" },
    { re: /(useradd|adduser|addgroup|groupadd)/, sec: 0.4, mb: () => 0.004, path: null, user: true }
  ];
  function parseDockerfile(text) {
    const lines = String(text).replace(/\r/g, "").split("\n"); const out = []; let buf = "", start = 0;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i]; if (!buf && (/^\s*#/.test(l) || !l.trim())) continue;
      if (!buf) start = i + 1;
      if (/\\\s*$/.test(l)) { buf += l.replace(/\\\s*$/, " "); continue; }
      buf += l; const m = buf.trim().match(/^(\w+)\s*(.*)$/); buf = "";
      if (!m) continue;
      out.push({ ins: m[1].toUpperCase(), raw: m[1], args: m[2].trim(), line: start });
    }
    return out;
  }
  const KNOWN = ["FROM", "RUN", "COPY", "ADD", "ENV", "EXPOSE", "USER", "WORKDIR", "CMD", "ENTRYPOINT", "ARG", "LABEL", "HEALTHCHECK", "STOPSIGNAL", "VOLUME", "SHELL", "ONBUILD", "MAINTAINER"];
  const jsonArgs = (s) => { if (/^\[/.test(s)) { try { return { form: "exec", v: JSON.parse(s) }; } catch (e) { return { form: "shell", v: ["/bin/sh", "-c", s] }; } } return { form: "shell", v: ["/bin/sh", "-c", s] }; };
  function build(W, ctx, opts) {
    const d = D(W), t0 = W.now;
    const ctxDir = E.norm(W, opts.context || ".");
    if (!E.isDir(W, ctxDir)) return err(`ERROR: unable to prepare context: path "${opts.context}" not found`);
    const dfPath = opts.file ? E.norm(W, opts.file) : ctxDir + "/Dockerfile";
    const df = E.read(W, dfPath);
    const head = (n, s) => `[+] Building ${s.toFixed(1)}s (${n}) `;
    if (df == null) return err(`[+] Building 0.0s (1/1) FINISHED                                         docker:default\n => [internal] load build definition from Dockerfile                    0.0s\n => => transferring dockerfile: 2B                                       0.0s\nERROR: failed to solve: failed to read dockerfile: open Dockerfile: no such file or directory`);
    const ins = parseDockerfile(df);
    const bad = ins.find(x => !KNOWN.includes(x.ins));
    if (bad) return err(`ERROR: failed to solve: dockerfile parse error on line ${bad.line}: unknown instruction: ${bad.raw}`);
    // build context after .dockerignore
    const ign = dockerignore(E.read(W, ctxDir + "/.dockerignore"));
    const ctxFiles = E.walk(W, ctxDir).filter(p => !ign(p.slice(ctxDir.length + 1)));
    const ctxMb = sizeOf(W, ctxFiles);
    // stages
    const stages = []; let cur = null; const args = {};
    ins.forEach(x => {
      if (x.ins === "ARG" && !cur) { const [k, v] = x.args.split("="); args[k.trim()] = v != null ? v.trim() : ""; return; }
      if (x.ins === "FROM") { const m = x.args.match(/^(?:--platform=\S+\s+)?(\S+)(?:\s+as\s+(\S+))?$/i); cur = { from: m[1].replace(/\$\{?(\w+)\}?/g, (q, k) => args[k] || ""), name: m[2] || null, asCase: m[2] && /\s(as)\s/.test(x.args) ? "lower" : "upper", ins: [], idx: stages.length, line: x.line }; stages.push(cur); return; }
      if (!cur) return; cur.ins.push(x);
    });
    if (!stages.length) return err("ERROR: failed to solve: no build stage in current context");
    const target = opts.target ? stages.find(s => s.name === opts.target) : stages[stages.length - 1];
    if (!target) return err(`ERROR: failed to solve: target stage "${opts.target}" could not be found`);
    // which stages are needed (BuildKit skips the others)
    const need = new Set(); const dep = (s) => { if (need.has(s)) return; need.add(s); s.ins.forEach(x => { const m = x.args.match(/--from=(\S+)/); if (m) { const o = stages.find(y => y.name === m[1] || String(y.idx) === m[1]); if (o) dep(o); } }); const fromStage = stages.find(y => y.name === s.from); if (fromStage) dep(fromStage); }; dep(target);
    const out = [], warns = [], steps = []; let total = 0.4, nsteps = 0;
    const row = (pre, txt, sec) => { const s2 = pre + txt; return (s2.length > 72 ? s2.slice(0, 71) + "…" : s2.padEnd(72)) + (sec == null ? "" : (sec.toFixed(1) + "s").padStart(6)); };
    const L = (txt, sec) => out.push(row(" => ", txt, sec)), L2 = (txt, sec) => out.push(row(" => => ", txt, sec));
    L("[internal] load build definition from Dockerfile", 0); L2("transferring dockerfile: " + df.length + "B", 0);
    const res = {};
    for (const s of stages) {
      if (!need.has(s)) continue;
      const fs2 = stages.find(y => y.name === s.from && y.idx < s.idx);
      if (fs2) { s.base = { meta: Object.assign({}, fs2.result.meta), prof: fs2.result.prof, key: fs2.result.key, stageBase: true }; continue; }
      const r = remote(W, s.from.includes(":") || s.from.includes("@") ? s.from : s.from + ":latest");
      if (!r) return err(out.concat(`ERROR: failed to solve: ${s.from}: failed to resolve source metadata for ${fullName(displayRepo(s.from))}:${E.parseImage(s.from).tag}: ${fullName(displayRepo(s.from))}:${E.parseImage(s.from).tag}: not found`).join("\n"));
      L(`[internal] load metadata for ${fullName(r.repo)}:${E.parseImage(s.from).tag}`, 0.8); total += 0.8;
      s.base = { meta: r.meta, prof: r.prof, key: r.meta.digest };
    }
    L("[internal] load .dockerignore", 0); L2("transferring context: " + ((E.read(W, ctxDir + "/.dockerignore") || "").length || 2) + "B", 0);
    let ctxShown = false;
    for (const s of stages) {
      if (!need.has(s)) continue;
      const vis = s.ins.filter(x => ["RUN", "COPY", "ADD", "WORKDIR"].includes(x.ins));
      const N = vis.length + 1; let k = 1;
      const label = (n) => `[${stages.filter(y => need.has(y)).length > 1 ? (s.name || "stage-" + s.idx) + " " : ""}${n}/${N}]`;
      const bm = s.base.meta;
      const st = { files: {}, layers: [], env: (bm.env || []).slice(), user: bm.user || "", workdir: bm.workdir || "", cmd: (bm.cmd || []).slice(), entry: (bm.entry || []).slice(), cmdForm: bm.cmdForm || "exec", expose: (bm.expose || []).slice(), users: (bm.users || ["root"]).slice(), key: s.base.key, size: s.base.stageBase ? bm.size : bm.size, baseSize: bm.size, shell: bm.shell !== false, bins: (bm.bins || []).slice(), labels: {}, healthcheck: null, stopsignal: null };
      if (s.base.stageBase) { Object.assign(st.files, bm.files || {}); st.layers = (bm.layers || []).slice(); }
      L(`${label(k++)} FROM ${s.base.stageBase ? s.from : fullName(displayRepo(s.from)) + ":" + E.parseImage(s.from).tag + "@" + bm.digest.slice(0, 19) + "…"}`, s.base.stageBase ? 0 : (d.cache["base:" + bm.digest] ? 0 : 4.6));
      if (!s.base.stageBase && !d.cache["base:" + bm.digest]) { total += 4.6; d.cache["base:" + bm.digest] = 1; }
      const wd = (p) => { const full = p.startsWith("/") ? p : (st.workdir || "/").replace(/\/$/, "") + "/" + p; const parts = []; full.split("/").forEach(x => { if (!x || x === ".") return; if (x === "..") parts.pop(); else parts.push(x); }); return "/" + parts.join("/"); };
      for (const x of s.ins) {
        const a = x.args.replace(/\$\{?(\w+)\}?/g, (q, kk) => { const e = st.env.find(v => v.startsWith(kk + "=")); return e ? e.slice(kk.length + 1) : args[kk] != null ? args[kk] : q; });
        if (x.ins === "ENV") { const kv = a.includes("=") ? a.match(/(\w+)=("[^"]*"|\S+)/g) || [] : [a.replace(/\s+/, "=")]; kv.forEach(p => { const i = p.indexOf("="); const kk = p.slice(0, i); st.env = st.env.filter(v => !v.startsWith(kk + "=")).concat(kk + "=" + p.slice(i + 1).replace(/^"|"$/g, "")); }); st.key = hex(st.key + "ENV" + a, 64); continue; }
        if (x.ins === "USER") { st.user = a.trim(); st.key = hex(st.key + "USER" + a, 64); continue; }
        if (x.ins === "EXPOSE") { a.split(/\s+/).forEach(p => st.expose.push(+p.split("/")[0])); continue; }
        if (x.ins === "LABEL") { (a.match(/(\S+)=("[^"]*"|\S+)/g) || []).forEach(p => { const i = p.indexOf("="); st.labels[p.slice(0, i)] = p.slice(i + 1).replace(/^"|"$/g, ""); }); continue; }
        if (x.ins === "CMD" || x.ins === "ENTRYPOINT") { const j = jsonArgs(a); if (j.form === "shell") warns.push(`JSONArgsRecommended: JSON arguments recommended for ${x.ins} to prevent unintended behavior related to OS signals (line ${x.line})`); if (x.ins === "CMD") { st.cmd = j.v; st.cmdForm = j.form; } else { st.entry = j.v; st.entryForm = j.form; if (j.form === "shell") st.cmdForm = "shell"; st.cmd = []; } continue; }
        if (x.ins === "HEALTHCHECK") { st.healthcheck = a; continue; }
        if (x.ins === "STOPSIGNAL") { st.stopsignal = a; continue; }
        if (["ARG", "VOLUME", "SHELL", "ONBUILD", "MAINTAINER"].includes(x.ins)) continue;
        // vertices: WORKDIR, COPY/ADD, RUN
        let key, sec = 0, mb = 0, sub = null;
        if (x.ins === "WORKDIR") { st.workdir = wd(a.trim()); key = hex(st.key + "WORKDIR" + st.workdir, 64); sec = 0.1; }
        else if (x.ins === "COPY" || x.ins === "ADD") {
          const flags = {}; let rest = a; let m; while ((m = rest.match(/^--(\w+)=(\S+)\s+/))) { flags[m[1]] = m[2]; rest = rest.slice(m[0].length); }
          let parts = /^\[/.test(rest) ? (() => { try { return JSON.parse(rest); } catch (e) { return rest.split(/\s+/); } })() : rest.split(/\s+/);
          const dest = parts.pop(), srcs = parts;
          const destAbs = wd(dest); const toDir = dest.endsWith("/") || dest === "." || srcs.length > 1;
          const copied = {}; let fileMb = 0;
          if (flags.from) {
            const o = stages.find(y => y.name === flags.from || String(y.idx) === flags.from);
            if (!o || !o.result) return err(out.concat(`ERROR: failed to solve: failed to parse stage name "${flags.from}": invalid reference format`).join("\n"));
            for (const sp of srcs) { const abs = sp.startsWith("/") ? sp : (o.result.meta.workdir || "/").replace(/\/$/, "") + "/" + sp; const hits = Object.keys(o.result.files).filter(f => f === abs || f.startsWith(abs.replace(/\/$/, "") + "/")); if (!hits.length) return err(out.concat(`ERROR: failed to solve: failed to compute cache key: failed to calculate checksum of ref ${hex(o.name + sp, 26)}::${hex(sp, 26)}: "${abs}": not found`).join("\n")); hits.forEach(f => { const rel = f === abs ? f.split("/").pop() : f.slice(abs.replace(/\/$/, "").length + 1); const tgt = toDir || hits.length > 1 || f !== abs ? destAbs.replace(/\/$/, "") + "/" + rel : destAbs; copied[tgt] = o.result.files[f]; fileMb += o.result.files[f].mb; }); }
            key = hex(st.key + "COPYFROM" + a + o.result.key, 64);
          } else {
            if (!ctxShown) { ctxShown = true; L("[internal] load build context", 0.1 + ctxMb / 120); L2("transferring context: " + hsize(ctxMb), ctxMb / 120); total += 0.1 + ctxMb / 120; }
            let sumKey = "";
            for (const sp of srcs) {
              const rel = sp.replace(/^\.\//, "").replace(/\/$/, "");
              const rx = new RegExp("^" + rel.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]") + "(/.*)?$");
              const hits = (rel === "." || rel === "") ? ctxFiles : ctxFiles.filter(f => rx.test(f.slice(ctxDir.length + 1)));
              if (!hits.length) return err(out.concat(` => ERROR ${label(k)} ${x.raw} ${x.args}`, `------`, `ERROR: failed to solve: failed to compute cache key: failed to calculate checksum of ref ${hex("ref" + sp, 26)}::${hex(sp, 26)}: "/${rel}": not found`).join("\n"));
              hits.forEach(f => {
                const r2 = f.slice(ctxDir.length + 1);
                const inner = (rel === "." || rel === "") ? r2 : (r2 === rel ? r2.split("/").pop() : (/\*/.test(rel) ? r2.split("/").pop() : r2.slice(rel.length + 1)));
                const tgt = (toDir || hits.length > 1 || r2 !== rel || rel === ".") ? destAbs.replace(/\/$/, "") + "/" + inner : destAbs;
                const fm = sizeOf(W, [f]); copied[tgt] = { content: E.read(W, f), mb: 0 }; sumKey += f + "\u0001" + E.read(W, f) + "\u0002";
              });
              fileMb += sizeOf(W, hits);
            }
            // spread the size over the copied files (for later COPY --from)
            const ks = Object.keys(copied); ks.forEach(t => { copied[t].mb = fileMb / ks.length; });
            key = hex(st.key + x.ins + a + hex(sumKey, 32), 64);
          }
          Object.assign(st.files, copied); mb = fileMb; sec = 0.2 + fileMb / 300;
        }
        else if (x.ins === "RUN") {
          if (!st.shell && !/^\[/.test(a)) return err(out.concat(` => ERROR ${label(k)} RUN ${a}`, `------`, `ERROR: failed to solve: process "/bin/sh -c ${a}" did not complete successfully: runc run failed: unable to start container process: error during container init: exec: "/bin/sh": stat /bin/sh: no such file or directory`).join("\n"));
          key = hex(st.key + "RUN" + a + JSON.stringify(st.env) + st.user, 64);
          const rules = (d.runRules || []).concat(RUNRULES); let hit = false;
          for (const r of rules) { if (!r.re.test(a)) continue; hit = true; sec += r.sec; const m2 = typeof r.mb === "function" ? r.mb(a) : r.mb; mb += m2; if (r.path) { const p = typeof r.path === "function" ? r.path(st.workdir, a) : r.path; st.files[p] = { content: "", mb: m2 }; } if (r.extra) { st.files[r.extra.path] = { content: "", mb: r.extra.mb }; mb += r.extra.mb; } if (r.user) { const m3 = a.match(/(?:useradd|adduser)\s+(?:-\S+\s+(?:\S+\s+)?)*?(\w[\w-]*)\s*(?:&&|$)/) || a.match(/(?:useradd|adduser).*\s(\w[\w-]*)\s*$/); if (m3) st.users.push(m3[1]); } if (r.bins) st.bins.push(...r.bins); }
          if (/pip3? install/.test(a) && !/--no-cache-dir/.test(a)) sub = "pip cache kept in the layer (/root/.cache/pip)";
          if (!hit) { sec = 0.3; mb = 0.01; }
          if (/apt-get .*install|apk add/.test(a) && /curl/.test(a)) st.bins.push("curl");
          if (/apk add/.test(a) && /bash/.test(a)) st.bins.push("bash");
        }
        nsteps++;
        const cached = !!d.cache[key];
        const txt = `${label(k++)} ${x.raw.toUpperCase()} ${a}`.replace(/\s+/g, " ");
        if (cached) L("CACHED " + txt, 0); else { L(txt, sec); total += sec; }
        d.cache[key] = 1; st.key = key;
        steps.push({ stage: s.name || "stage-" + s.idx, ins: x.ins, text: `${x.ins} ${a}`, cached, sec, mb });
        if (mb > 0.001 || x.ins !== "WORKDIR") st.layers.push({ by: x.ins === "RUN" ? `RUN /bin/sh -c ${a} # buildkit` : `${x.ins} ${a} # buildkit`, size: x.ins === "WORKDIR" ? 0 : mb, created: W.now });
        else st.layers.push({ by: `WORKDIR ${st.workdir}`, size: 0, created: W.now });
        st.size += mb;
      }
      const meta = { size: st.size, user: st.user, cmd: st.cmd, entry: st.entry, cmdForm: st.cmdForm, env: st.env, workdir: st.workdir, expose: [...new Set(st.expose)], shell: st.shell, bins: [...new Set(st.bins)], users: st.users, files: Object.fromEntries(Object.entries(st.files).map(([p, v]) => [p, v.content])), created: W.now, layers: (bm.layers || []).filter(() => !s.base.stageBase).concat(st.layers), os: bm.os, labels: st.labels, healthcheck: st.healthcheck, baseRef: s.base.stageBase ? (s.base.meta.baseRef || s.from) : s.from, baseSize: s.base.stageBase ? s.base.meta.baseSize : bm.size, stopGraceful: bm.stopGraceful && st.cmdForm === "exec" && !(st.cmd || []).length ? true : false, dataDir: bm.dataDir };
      meta.layers = s.base.stageBase ? st.layers : (bm.layers || []).concat(st.layers.slice());
      meta.id = "sha256:" + hex("image:" + st.key + JSON.stringify([meta.user, meta.cmd, meta.entry, meta.env, meta.expose]), 64);
      s.result = { meta, prof: s.base.prof, key: st.key, files: st.files };
    }
    const fin = target.result.meta, tags = opts.tags.length ? opts.tags : [];
    // what the built image does when it runs: the lab's app for this context, else the base image's behaviour
    const app = (d.apps || {})[ctxDir];
    let prof = Object.assign({}, target.result.prof || {});
    if (prof.meta) { prof = Object.assign({}, prof); delete prof.meta; }
    const b = { files: fin.files, env: Object.fromEntries((fin.env || []).map(kv => [kv.slice(0, kv.indexOf("=")), kv.slice(kv.indexOf("=") + 1)])), user: fin.user, cmd: fin.cmd, entry: fin.entry, cmdForm: fin.cmdForm, workdir: fin.workdir, expose: fin.expose, base: fin.baseRef, context: ctxDir, ctxFiles: Object.fromEntries(ctxFiles.map(f => [f.slice(ctxDir.length + 1), E.read(W, f)])) };
    if (typeof app === "function") { const p2 = app(b); if (p2) prof = p2; }
    else if (/nginx/.test(fin.baseRef || "")) { const paths = Object.assign({}, prof.paths || {}); Object.keys(fin.files).forEach(f => { const m = f.match(/^\/usr\/share\/nginx\/html(\/.*)$/); if (m) { paths[m[1]] = fin.files[f]; if (/\/index\.html$/.test(m[1])) paths[m[1].replace(/index\.html$/, "")] = fin.files[f]; } }); prof.paths = paths; }
    else if (!(fin.cmd || []).length && !(fin.entry || []).length) prof = { exits: true };
    prof.size = fin.size; prof.user = fin.user;
    total += 0.4 + fin.size / 900;
    L("exporting to image", 0.4 + fin.size / 900); L2("exporting layers", 0.3 + fin.size / 900); L2("writing image " + fin.id.slice(0, 19) + "…", 0);
    tags.forEach(t => { const full = t.includes(":") ? t : t + ":latest"; L2("naming to " + fullName(displayRepo(full)) + ":" + E.parseImage(full).tag, 0); });
    const nTotal = nsteps + 4;
    out.unshift(`[+] Building ${total.toFixed(1)}s (${nTotal}/${nTotal}) FINISHED`.padEnd(64) + "docker:default");
    if (warns.length) out.push("", ` ${warns.length} warning${warns.length > 1 ? "s" : ""} found (use docker --debug to expand):`, ...warns.map(w => " - " + w));
    if (!tags.length) out.push("", "(no -t given: the image has no name; see it as <none> in docker images)");
    let img = null;
    tags.forEach(t => { const full = t.includes(":") ? t : t + ":latest"; const { repo, tag } = E.parseImage(full); img = addLocal(W, repo, tag, fin, prof); });
    if (!tags.length) img = addLocal(W, "<none>", "<none>", fin, prof);
    d.builds.push({ at: W.now, tags, context: ctxDir, steps, ctxMb, size: fin.size, id: fin.id, user: fin.user, cmdForm: fin.cmdForm, base: fin.baseRef, warns });
    ctx.session.tick(Math.min(60, total));
    return out.join("\n");
  }

  // ---------------- push ----------------
  function push(W, ref) {
    const d = D(W); const full = ref.includes(":") && !/:\d+\//.test(ref.split("/").slice(-1)[0]) ? ref : ref + ":latest";
    const img = findImage(W, full);
    if (!img) return err(`An image does not exist locally with the tag: ${ref.replace(/:latest$/, "")}`);
    const { repo, tag } = E.parseImage(full);
    const reg = repo.split("/")[0];
    const hasReg = reg.includes(".") || reg.includes(":") || reg === "localhost";
    const lines = [`The push refers to repository [${fullName(repo)}]`];
    if (!hasReg) { if (!d.logins["docker.io"]) return err(lines.concat((img.layers || []).slice(-3).map((l, i) => `${hex(img.id + i, 12)}: Preparing`)).concat(`denied: requested access to the resource is denied`).join("\n")); }
    else if (!d.registries[reg]) return err(lines.concat(`Get "https://${reg}/v2/": dial tcp: lookup ${reg}: no such host`).join("\n"));
    else if (d.registries[reg].login && !d.logins[reg]) return err(lines.concat((img.layers || []).slice(-3).map((l, i) => `${hex(img.id + i, 12)}: Preparing`)).concat(`unauthorized: authentication required`).join("\n"));
    const known = W.registry[repo] || {};
    const existing = Object.values(known).some(p => p.meta && p.meta.id === img.id);
    (img.layers || []).slice(-5).forEach((l, i) => lines.push(`${hex(img.id + "L" + i, 12)}: ${existing || i < 2 && known && Object.keys(known).length ? "Layer already exists" : "Pushed"}`));
    const digest = "sha256:" + hex("manifest:" + img.id, 64);
    lines.push(`${tag}: digest: ${digest} size: ${1200 + (img.layers || []).length * 97}`);
    const meta = Object.assign({}, img, { digest, repoDigests: [repo + "@" + digest] }); delete meta.prof; delete meta.repo; delete meta.tag;
    const prof = Object.assign({}, img.prof || {}, { size: img.size, user: img.user, meta });
    E.addImage(W, repo, tag, prof); W.registry[repo][digest] = prof; W.digests[digest] = repo + ":" + tag;
    if (!(img.repoDigests || []).includes(repo + "@" + digest)) { img.repoDigests = (img.repoDigests || []).concat(repo + "@" + digest); }
    img.digest = digest;
    d.pushes = (d.pushes || []).concat({ repo, tag, digest, at: W.now, id: img.id });
    return lines.join("\n");
  }

  // ---------------- compose ----------------
  function composeFile(W, f) {
    const cands = f ? [f] : ["compose.yaml", "compose.yml", "docker-compose.yaml", "docker-compose.yml"];
    for (const p of cands) { const t = E.read(W, p); if (t != null) return { path: E.norm(W, p), text: t }; }
    return null;
  }
  function composeLoad(W, o) {
    const cf = composeFile(W, o.file);
    if (!cf) return { err: "no configuration file provided: not found" };
    const dir = cf.path.replace(/\/[^/]+$/, "");
    const dotenv = parseEnvFile(E.read(W, dir + "/.env") || "");
    const warn = [];
    const interp = (s) => String(s).replace(/\$\{(\w+)(?::?-([^}]*))?\}|\$(\w+)/g, (m, a, def, b2) => { const k = a || b2; const v = dotenv[k] != null ? dotenv[k] : (E.host(W).env || {})[k]; if (v != null && v !== "") return v; if (def != null) return def; if (!warn.includes(k)) warn.push(k); return ""; });
    let doc; try { doc = E.yaml.parse(interp(cf.text)); } catch (e) { return { err: `yaml: ${e.message}` }; }
    if (!doc || !doc.services) return { err: `${cf.path}: services must be a mapping` };
    const project = String(o.project || doc.name || dir.split("/").pop()).toLowerCase().replace(/[^a-z0-9_-]/g, "");
    const warnLines = warn.map(k => `WARN[0000] The "${k}" variable is not set. Defaulting to a blank string.`);
    if (doc.version) warnLines.push(`WARN[0000] ${cf.path}: the attribute \`version\` is obsolete, it will be ignored, please remove it to avoid potential confusion`);
    for (const [sn, s] of Object.entries(doc.services)) for (const v of [].concat((s && s.volumes) || [])) { const src = String(v).split(":")[0]; if (String(v).includes(":") && !/^[./~]/.test(src) && !(doc.volumes && src in doc.volumes)) return { err: `service "${sn}" refers to undefined volume ${src}: invalid compose project`, warn: warnLines }; }
    return { doc, project, dir, warn: warnLines };
  }
  function composeOrder(doc) {
    const seen = [], visit = (n, stack) => { if (seen.includes(n)) return; if (stack.includes(n)) return; const s = doc.services[n] || {}; const deps = Array.isArray(s.depends_on) ? s.depends_on : Object.keys(s.depends_on || {}); deps.forEach(x => visit(x, stack.concat(n))); seen.push(n); };
    Object.keys(doc.services).forEach(n => visit(n, [])); return seen;
  }
  const cl = (what, st, mark) => ` ${mark || "✔"} ${what.padEnd(30)} ${st}`;
  function compose(W, ctx, args) {
    const d = D(W);
    const o = { file: null, project: null }; let i = 0;
    for (; i < args.length; i++) { if (args[i] === "-f" || args[i] === "--file") o.file = args[++i]; else if (args[i] === "-p" || args[i] === "--project-name") o.project = args[++i]; else break; }
    const sub = args[i], rest = args.slice(i + 1);
    if (!sub) return "Usage:  docker compose [OPTIONS] COMMAND\n\nCommands:\n  up, down, ps, logs, stop, start, restart, config, build";
    const P = composeLoad(W, o);
    if (P.err) return err((P.warn || []).concat(P.err).join("\n"));
    const { doc, project } = P;
    const mine = () => d.containers.filter(c => c.compose && c.compose.project === project);
    const netName = project + "_default";
    if (sub === "config") return P.warn.concat(E.yaml.dump(Object.assign({ name: project }, doc)).replace(/\n$/, "")).join("\n");
    if (sub === "ps") {
      const all = rest.includes("-a") || rest.includes("--all");
      const list = mine().filter(c => all || c.status === "running" || c.restarting);
      return P.warn.concat(E.table(["NAME", "IMAGE", "COMMAND", "SERVICE", "CREATED", "STATUS", "PORTS"], list.map(c => [c.name, c.image, cmdCol(c), c.compose.service, ago(W, c.created), statusCol(W, c), portsCol(c)]))).join("\n");
    }
    if (sub === "logs") {
      const svc = rest.filter(x => !x.startsWith("-")); const list = mine().filter(c => !svc.length || svc.includes(c.compose.service));
      const w = Math.max(...list.map(c => (c.compose.service + "-1").length), 4);
      return list.map(c => c.logs.map(l => `${E.pad(c.compose.service + "-1", w).slice(0, w + 1)} | ${l}`).join("\n")).filter(Boolean).join("\n");
    }
    if (sub === "down") {
      const lines = []; const vols = rest.includes("-v") || rest.includes("--volumes");
      mine().forEach(c => { stopCtr(W, ctx, c); removeCtr(W, c); lines.push(cl("Container " + c.name, "Removed")); });
      const n = d.networks.find(x => x.name === netName); if (n) { d.networks.splice(d.networks.indexOf(n), 1); lines.push(cl("Network " + netName, "Removed")); }
      if (vols) Object.keys(doc.volumes || {}).forEach(v => { const vn = project + "_" + v; const vv = d.volumes.find(x => x.name === vn); if (vv) { d.volumes.splice(d.volumes.indexOf(vv), 1); lines.push(cl("Volume " + vn, "Removed")); } });
      return P.warn.concat(`[+] Running ${lines.length}/${lines.length}`, ...lines).join("\n");
    }
    if (sub === "stop" || sub === "restart" || sub === "start") {
      const svc = rest.filter(x => !x.startsWith("-")); const list = mine().filter(c => !svc.length || svc.includes(c.compose.service)); const lines = [];
      list.forEach(c => { if (sub !== "start") stopCtr(W, ctx, c); if (sub !== "stop") { c.userStopped = false; boot(W, c); } lines.push(cl("Container " + c.name, sub === "stop" ? "Stopped" : "Started")); });
      return [`[+] ${sub === "stop" ? "Stopping" : "Running"} ${lines.length}/${lines.length}`].concat(lines).join("\n");
    }
    if (sub === "build" || sub === "up") {
      const detach = rest.includes("-d") || rest.includes("--detach"), forceBuild = rest.includes("--build");
      const order = composeOrder(doc); const head = [], lines = [];
      if (sub === "build" || true) {
        for (const sn of order) { const s = doc.services[sn] || {}; if (!s.build) continue; const tag = s.image || `${project}-${sn}`; if (sub === "up" && findImage(W, tag.includes(":") ? tag : tag + ":latest") && !forceBuild) continue; const bc = typeof s.build === "string" ? { context: s.build } : s.build; const r = build(W, ctx, { context: E.norm(W, P.dir + "/" + (bc.context || ".")), file: bc.dockerfile ? E.norm(W, P.dir + "/" + (bc.context || ".") + "/" + bc.dockerfile) : null, tags: [tag], target: bc.target }); if (r && r.err) return r; head.push(r); }
        if (sub === "build") return head.join("\n");
      }
      if (!d.networks.find(x => x.name === netName)) { d.networks.push({ name: netName, driver: "bridge", subnet: `172.${d.netSeq++}.0.0/16`, id: hex("net:" + netName + W.now, 64), next: 2, labels: { "com.docker.compose.project": project } }); lines.push(cl("Network " + netName, "Created")); }
      Object.keys(doc.volumes || {}).forEach(v => { const vn = (doc.volumes[v] && doc.volumes[v].name) || project + "_" + v; if (!d.volumes.find(x => x.name === vn)) { d.volumes.push({ name: vn, driver: "local", created: W.now, data: {} }); lines.push(cl(`Volume "${vn}"`, "Created")); } });
      let failed = null;
      for (const sn of order) {
        const s = doc.services[sn] || {}; const cname = s.container_name || `${project}-${sn}-1`;
        const env = {}; const envList = s.environment || {}; if (Array.isArray(envList)) envList.forEach(kv => { const j = String(kv).indexOf("="); if (j > 0) env[String(kv).slice(0, j)] = String(kv).slice(j + 1); }); else Object.entries(envList).forEach(([k, v]) => { env[k] = v == null ? "" : String(v); });
        const envFiles = [].concat(s.env_file || []).map(f => E.norm(W, P.dir + "/" + (typeof f === "string" ? f : f.path)));
        const image = s.image || `${project}-${sn}`;
        const vols = [].concat(s.volumes || []).map(v => { const parts = String(typeof v === "string" ? v : `${v.source}:${v.target}`).split(":"); if (parts.length > 1 && !/^[./~]/.test(parts[0])) parts[0] = ((doc.volumes || {})[parts[0]] && doc.volumes[parts[0]].name) || project + "_" + parts[0]; else if (/^\.\//.test(parts[0])) parts[0] = P.dir + parts[0].slice(1); return parts.join(":"); });
        const cmd = s.command == null ? [] : Array.isArray(s.command) ? s.command.map(String) : E.tokenize(String(s.command)).filter(x => typeof x === "string");
        const hash = hex(JSON.stringify([s, image, env]), 12);
        const old = d.containers.find(c => c.name === cname);
        if (old && old.compose && old.compose.hash === hash && (old.status === "running" || old.restarting)) { lines.push(cl("Container " + cname, "Running")); continue; }
        if (old) { stopCtr(W, ctx, old); removeCtr(W, old); lines.push(cl("Container " + cname, "Recreated")); }
        const ro = { image, name: cname, p: [].concat(s.ports || []).map(String), e: [], envFile: envFiles, v: vols, net: netName, restart: s.restart, user: s.user, cmd, alias: [sn], w: s.working_dir, d: true, entry: s.entrypoint ? [].concat(s.entrypoint)[0] : undefined };
        const r = createCtr(W, ctx, ro, { env, compose: { project, service: sn, hash }, aliases: [sn], labels: { "com.docker.compose.project": project, "com.docker.compose.service": sn } });
        if (r.err) { if (!r.c) { failed = r.err.replace(/^docker: /, "").replace(/\n\nRun 'docker run --help' for more information$/, ""); break; } r.c.compose = { project, service: sn, hash }; failed = r.err.replace(/^docker: /, "").replace(/\n\nRun 'docker run --help' for more information$/, ""); lines.push(cl("Container " + cname, "Error", "✘")); break; }
        if (!old) lines.push(cl("Container " + cname, "Started"));
      }
      const top = P.warn.concat(head).concat(`[+] Running ${lines.length}/${lines.length}`, ...lines.map(l => l.padEnd(52) + "0.4s"));
      if (failed) return err(top.concat(failed).join("\n"));
      if (!detach) top.push(E.tx(W)("(attached mode is not simulated: the containers run in the background, as with -d. Use docker compose logs)", "(מצב attached לא מדומה: ה-containers רצים ברקע, כמו עם -d. השתמש ב-docker compose logs)"));
      return top.join("\n");
    }
    return err(`unknown docker compose command: "${sub}"`);
  }

  // ---------------- trivy (image scanner) ----------------
  C.trivy = (a, ctx) => {
    const W = ctx.W; if (a[1] !== "image") return err("Usage: trivy image [flags] IMAGE_NAME   (this lab simulates `trivy image`)");
    const ref = a.slice(2).find(x => !x.startsWith("-")); if (!ref) return err("FATAL\trequires at least 1 argument");
    let img = findImage(W, ref) || findImage(W, ref + ":latest");
    if (!img) { const r = remote(W, ref.includes(":") ? ref : ref + ":latest"); if (!r) return err(`FATAL\timage scan error: unable to find the specified image "${ref}"`); img = Object.assign({ repo: r.repo, tag: r.tag }, r.meta); }
    let os = img.os || "debian 12.8"; let c = (CVES[os] || [0, 1, 4, 9, 0]).slice();
    const distroless = /distroless/.test(img.baseRef || img.repo || ""); if (distroless) c = [0, 0, 1, 3, 0];
    // a full image (python:3.12, node:22, golang) carries compilers and hundreds of packages
    if (img.size > 500 && !distroless) c = [c[0] + 3, c[1] + 26, c[2] + 120, c[3] + 260, c[4] + 3];
    const appVulns = (img.prof || {}).vulns || [];
    const tot = c.reduce((x, y) => x + y, 0);
    const lines = [`${new Date(W.startWall).toISOString().slice(0, 19)}Z\tINFO\t[vuln] Vulnerability scanning is enabled`, `${new Date(W.startWall).toISOString().slice(0, 19)}Z\tINFO\tDetected OS\tfamily="${os.split(" ")[0]}" version="${os.split(" ")[1]}"`, "", `${ref} (${os})`, "=".repeat(ref.length + os.length + 3), `Total: ${tot} (UNKNOWN: ${c[4]}, LOW: ${c[3]}, MEDIUM: ${c[2]}, HIGH: ${c[1]}, CRITICAL: ${c[0]})`];
    if (appVulns.length) lines.push("", ...appVulns);
    lines.push("", E.tx(W)("(simulated scan: the numbers show the typical order of magnitude for this kind of base image, not a real database lookup)", "(סריקה מדומה: המספרים מראים את סדר הגודל הטיפוסי לסוג כזה של base image, לא חיפוש אמיתי במאגר)"));
    return lines.join("\n");
  };

  // ---------------- the docker command ----------------
  C.docker = function (argv, ctx) {
    const W = ctx.W, d = D(W);
    if (W.at !== d.host && !(ctx.from && ctx.from.kind === "host" && ctx.from.host === d.host)) return err("Cannot connect to the Docker daemon at unix:///var/run/docker.sock. Is the docker daemon running?");
    let a = argv.slice(1);
    // management-command aliases
    if (a[0] === "container" && ["ls", "ps", "run", "rm", "stop", "start", "restart", "logs", "exec", "inspect", "prune"].includes(a[1])) a = [a[1] === "ls" ? "ps" : a[1]].concat(a.slice(2));
    if (a[0] === "image" && ["ls", "pull", "push", "rm", "tag", "inspect", "history", "build"].includes(a[1])) a = [a[1] === "ls" ? "images" : a[1] === "rm" ? "rmi" : a[1]].concat(a.slice(2));
    if (a[0] === "buildx" && a[1] === "build") a = ["build"].concat(a.slice(2));
    const v = a[0], rest = a.slice(1);
    const t = E.tx(W);
    if (!v || v === "help" || v === "--help") return "Usage:  docker [OPTIONS] COMMAND\n\nCommon Commands:\n  run         Create and run a new container from an image\n  exec        Execute a command in a running container\n  ps          List containers\n  build       Build an image from a Dockerfile\n  pull        Download an image from a registry\n  push        Upload an image to a registry\n  images      List images\n  login       Authenticate to a registry\n  version     Show the Docker version information\n\nManagement Commands:\n  compose     Docker Compose\n  network     Manage networks\n  volume      Manage volumes\n\nCommands:\n  history  inspect  logs  restart  rm  rmi  start  stop  tag";
    if (v === "version" || v === "--version" || v === "-v") return v === "version" ? "Client: Docker Engine - Community\n Version:           28.5.1\n API version:       1.51\n Go version:        go1.24.8\n OS/Arch:           linux/amd64\n\nServer: Docker Engine - Community\n Engine:\n  Version:          28.5.1\n  API version:      1.51 (minimum version 1.24)\n containerd:\n  Version:          v1.7.28\n runc:\n  Version:          1.3.0" : "Docker version 28.5.1, build e180ab8";
    if (v === "info") return `Client: Docker Engine - Community\n Version:    28.5.1\n Context:    default\n\nServer:\n Containers: ${d.containers.length}\n  Running: ${d.containers.filter(c => c.status === "running").length}\n  Stopped: ${d.containers.filter(c => c.status !== "running").length}\n Images: ${d.images.length}\n Server Version: 28.5.1\n Storage Driver: overlayfs\n Logging Driver: json-file\n Cgroup Driver: systemd\n Cgroup Version: 2\n Kernel Version: 6.8.0-49-generic\n Operating System: Ubuntu 24.04.1 LTS\n Docker Root Dir: /var/lib/docker`;
    if (v === "run" || v === "create") {
      const o = parseRun(rest);
      if (o.bad) return err(`unknown shorthand flag: '${o.bad.replace(/^-+/, "")[0]}' in ${o.bad}\nSee 'docker run --help'.`, 125);
      if (!o.image) return err("docker: 'docker run' requires at least 1 argument.\n\nUsage:  docker run [OPTIONS] IMAGE [COMMAND] [ARG...]\n\nSee 'docker run --help'.", 125);
      if (v === "create") o.d = true;
      const r = createCtr(W, ctx, o);
      if (r.err) return err(r.err, r.code);
      const c = r.c, pre = r.lines || [];
      if (v === "create") { c.status = "created"; c.started = null; c.logs = []; c.dieAt = null; return pre.concat(c.id).join("\n"); }
      if (c.oneShot) {
        let res = { out: "" };
        if ((o.i || o.t) && !c.cmdOverride) res = { out: t(`(interactive shells are not simulated: run one command, e.g. docker run --rm ${o.image} sh -c "nslookup db")`, `(shell אינטראקטיבי לא מדומה: הרץ פקודה אחת, למשל docker run --rm ${o.image} sh -c "nslookup db")`) };
        else res = runIn(W, ctx, c, c.cmd);
        logLine(W, c, res.out || "");
        die(W, c, res.code != null ? res.code : res.err ? 1 : 0);
        const body = pre.concat(o.d ? [c.id] : [res.out || ""]).filter((x, i, arr) => x !== "" || i < arr.length - 1).join("\n");
        return res.err && !o.d ? { err: true, code: res.code || 1, out: body } : body;
      }
      if (o.d) return pre.concat(c.id).join("\n");
      ctx.session.tick(1);
      return pre.concat(c.logs, t("(attached to the container: in a real terminal it holds your prompt until you press Ctrl+C. Here it keeps running in the background; next time add -d)", "(מחובר ל-container: בטרמינל אמיתי הוא תופס את ה-prompt עד Ctrl+C. כאן הוא ממשיך לרוץ ברקע; בפעם הבאה הוסף -d)")).join("\n");
    }
    if (v === "ps") {
      const all = rest.some(x => /^-(a|aq|qa)$/.test(x) || x === "--all"), q = rest.some(x => /^-(q|aq|qa)$/.test(x) || x === "--quiet");
      let list = d.containers.filter(c => all || c.status === "running" || c.restarting);
      const fi = rest.indexOf("--filter") >= 0 ? rest[rest.indexOf("--filter") + 1] : null;
      if (fi) { const [k, val] = fi.split("="); list = list.filter(c => k === "name" ? c.name.includes(val) : k === "status" ? c.status === val : true); }
      if (q) return list.map(c => c.id.slice(0, 12)).join("\n");
      const fmt = rest.indexOf("--format") >= 0 ? rest[rest.indexOf("--format") + 1] : null;
      if (fmt) return list.map(c => gotmpl(fmt.replace(/^table\s+/, ""), { ID: c.id.slice(0, 12), Names: c.name, Image: c.image, Status: statusCol(W, c), Ports: portsCol(c), Command: cmdCol(c), Networks: c.networks.join(",") })).join("\n");
      return psTable(W, list);
    }
    if (v === "logs") {
      const { _, f } = E.flags(rest, ["tail", "n", "since"]); const c = ctr(W, _[0]);
      if (!c) return err(`Error response from daemon: No such container: ${_[0] || ""}`);
      let L = c.logs.slice(); const n = f.tail || f.n; if (n != null && n !== "all") L = L.slice(-(+n));
      const out = L.join("\n");
      if (f.f || f.follow) return out + "\n" + t("(following: in a real terminal this waits for new lines until Ctrl+C)", "(follow: בטרמינל אמיתי זה ממשיך לחכות לשורות חדשות עד Ctrl+C)");
      return out;
    }
    if (v === "exec") {
      let i = 0, user = null, envs = []; while (i < rest.length && rest[i].startsWith("-")) { if (rest[i] === "-u" || rest[i] === "--user") user = rest[++i]; else if (rest[i] === "-e" || rest[i] === "--env") envs.push(rest[++i]); else if (rest[i] === "-w" || rest[i] === "--workdir") i++; i++; }
      const c = ctr(W, rest[i]); if (!rest[i]) return err("docker: 'docker exec' requires at least 2 arguments.");
      if (!c) return err(`Error response from daemon: No such container: ${rest[i]}`);
      if (c.status !== "running" || c.restarting) return err(`Error response from daemon: container ${c.id} is not running`);
      const cmd = rest.slice(i + 1); if (!cmd.length) return err("docker: 'docker exec' requires at least 2 arguments.");
      const saveU = c.user; if (user) c.user = user;
      try { return runIn(W, ctx, c, cmd); } finally { c.user = saveU; }
    }
    if (v === "stop" || v === "kill" || v === "restart" || v === "start" || v === "rm" || v === "pause") {
      const { _, f } = E.flags(rest, ["t", "time", "s", "signal"]); if (!_.length) return err(`docker: '${v}' requires at least 1 argument.`);
      const out = [], errs = [];
      _.forEach(n => {
        const c = ctr(W, n); if (!c) { errs.push(`Error response from daemon: No such container: ${n}`); return; }
        if (v === "stop") { stopCtr(W, ctx, c, f.t || f.time); out.push(n); }
        else if (v === "kill") { c.userStopped = true; if (c.status === "running") die(W, c, 137); out.push(n); }
        else if (v === "start") { if (c.status !== "running") { const busy = c.ports.map(p => hostPortBusy(W, p.host, p.ip, c)).find(Boolean); if (busy) { errs.push(`Error response from daemon: driver failed programming external connectivity on endpoint ${c.name} (${hex(c.id + "ep", 64)}): Bind for 0.0.0.0:${c.ports[0].host} failed: port is already allocated\nError: failed to start containers: ${n}`); return; } if (!c.ports.length && c.status === "created") { /* nothing */ } c.userStopped = false; boot(W, c); } out.push(n); }
        else if (v === "restart") { stopCtr(W, ctx, c, f.t); c.userStopped = false; boot(W, c); out.push(n); }
        else if (v === "rm") {
          if ((c.status === "running" || c.restarting) && !(f.f || f.force)) { errs.push(`Error response from daemon: cannot remove container "/${c.name}": container is running: stop the container before removing or force remove`); return; }
          if (c.status === "running") die(W, c, 137); removeCtr(W, c);
          if (f.v) c.mounts.filter(m => m.type === "volume" && /^[a-f0-9]{64}$/.test(m.source)).forEach(m => { d.volumes = d.volumes.filter(x => x.name !== m.source); });
          out.push(n);
        }
      });
      return errs.length ? { err: true, code: 1, out: out.concat(errs).join("\n") } : out.join("\n");
    }
    if (v === "images") {
      const q = rest.includes("-q"), dig = rest.includes("--digests"), filt = rest.find(x => !x.startsWith("-"));
      let list = d.images.slice().sort((x, y) => y.created - x.created);
      if (filt) { const { repo, tag } = E.parseImage(filt); list = list.filter(i => i.repo === repo && (!filt.includes(":") || i.tag === tag)); }
      if (q) return [...new Set(list.map(i => short(i.id)))].join("\n");
      return E.table(["REPOSITORY", "TAG"].concat(dig ? ["DIGEST"] : []).concat(["IMAGE ID", "CREATED", "SIZE"]), list.map(i => [i.repo, i.tag].concat(dig ? [((i.repoDigests || [])[0] || "<none>").replace(/^.*@/, "")] : []).concat([short(i.id), ago(W, i.created), hsize(i.size)])));
    }
    if (v === "pull") { const ref = rest.find(x => !x.startsWith("-")); if (!ref) return err("docker: 'docker pull' requires 1 argument."); const r = pullOut(W, ref.includes(":") || ref.includes("@") ? ref : ref + ":latest"); if (r.err) return err(r.err); return (ref.includes(":") || ref.includes("@") ? "" : "Using default tag: latest\n") + r.out; }
    if (v === "build") {
      const { _, f } = E.flags(rest, ["t", "tag", "f", "file", "target", "build-arg", "platform", "progress"]);
      if (!_.length) return err("ERROR: docker buildx build requires 1 argument\n\nUsage:  docker buildx build [OPTIONS] PATH | URL | -");
      return build(W, ctx, { context: _[0], file: f.f || f.file, tags: f.$all("t").concat(f.$all("tag")), target: f.target, noCache: f["no-cache"] });
    }
    if (v === "history") {
      const ref = rest.find(x => !x.startsWith("-")); const img = findImage(W, ref) || findImage(W, (ref || "") + ":latest");
      if (!img) return err(`Error response from daemon: No such image: ${ref}`);
      const noTrunc = rest.includes("--no-trunc");
      const ls = (img.layers || []).slice().reverse();
      const meta = [];
      if ((img.cmd || []).length) meta.push({ by: `CMD ${JSON.stringify(img.cmd).replace(/,/g, " ")}`, size: 0, created: img.created });
      if (img.user) meta.push({ by: `USER ${img.user}`, size: 0, created: img.created });
      const rows = meta.concat(ls).map((l, i) => [i === 0 ? short(img.id) : "<missing>", ago(W, l.created != null ? l.created : img.created), noTrunc || l.by.length <= 45 ? l.by : l.by.slice(0, 44) + "…", hsize(l.size || 0).replace(/^0B$/, "0B"), "buildkit.dockerfile.v0"]);
      return E.table(["IMAGE", "CREATED", "CREATED BY", "SIZE", "COMMENT"], rows);
    }
    if (v === "inspect") {
      const { _, f } = E.flags(rest, ["f", "format", "type"]); if (!_.length) return err("docker: 'docker inspect' requires at least 1 argument.");
      const objs = []; for (const n of _) { const c = ctr(W, n); if (c && f.type !== "image") { objs.push(inspectCtr(W, c)); continue; } const img = findImage(W, n) || findImage(W, n + ":latest"); if (img) { objs.push(inspectImg(W, img)); continue; } const nw = netOf(W, n); if (nw) { objs.push(inspectNet(W, nw)); continue; } const vol = d.volumes.find(x => x.name === n); if (vol) { objs.push(inspectVol(W, vol)); continue; } return err(`[]\nError: No such object: ${n}`); }
      const fmt = f.f || f.format; if (fmt) return objs.map(o => gotmpl(fmt, o)).join("\n");
      return JSON.stringify(objs, null, 4);
    }
    if (v === "tag") {
      if (rest.length < 2) return err("docker: 'docker tag' requires 2 arguments.");
      const src = findImage(W, rest[0]) || findImage(W, rest[0] + ":latest"); if (!src) return err(`Error response from daemon: No such image: ${rest[0]}`);
      const full = rest[1].includes(":") && !/:\d+\/[^:]*$/.test(rest[1]) ? rest[1] : rest[1] + ":latest";
      const { repo, tag } = E.parseImage(full); const meta = Object.assign({}, src); delete meta.repo; delete meta.tag; addLocal(W, repo, tag, meta, src.prof); return "";
    }
    if (v === "rmi") {
      const out = []; for (const n of rest.filter(x => !x.startsWith("-"))) { const img = findImage(W, n) || findImage(W, n + ":latest"); if (!img) return err(`Error response from daemon: No such image: ${n}`); const user = d.containers.find(c => c.imageId === img.id); if (user && !rest.includes("-f")) return err(`Error response from daemon: conflict: unable to remove repository reference "${n}" (must force) - container ${user.id.slice(0, 12)} is using its referenced image ${short(img.id)}`); d.images.splice(d.images.indexOf(img), 1); out.push(`Untagged: ${img.repo}:${img.tag}`); if (!d.images.some(x => x.id === img.id)) out.push(`Deleted: ${img.id}`); } return out.join("\n");
    }
    if (v === "push") { const ref = rest.find(x => !x.startsWith("-")); if (!ref) return err("docker: 'docker push' requires 1 argument."); return push(W, ref); }
    if (v === "login") { const reg = rest.find(x => !x.startsWith("-")) || "docker.io"; d.logins[reg] = true; return (rest.includes("--password-stdin") ? "" : "WARNING! Using --password via the CLI is insecure. Use --password-stdin.\n") + "Login Succeeded"; }
    if (v === "logout") { const reg = rest[0] || "docker.io"; delete d.logins[reg]; return `Removing login credentials for ${reg}`; }
    if (v === "network") return network(W, ctx, rest);
    if (v === "volume") return volume(W, ctx, rest);
    if (v === "compose") return compose(W, ctx, rest);
    if (v === "system" && rest[0] === "df") return E.table(["TYPE", "TOTAL", "ACTIVE", "SIZE", "RECLAIMABLE"], [["Images", d.images.length, new Set(d.containers.map(c => c.imageId)).size, hsize(d.images.reduce((x, i) => x + i.size, 0)), "0B"], ["Containers", d.containers.length, d.containers.filter(c => c.status === "running").length, "0B", "0B"], ["Local Volumes", d.volumes.length, d.volumes.filter(vv => d.containers.some(c => c.mounts.some(m => m.source === vv.name))).length, "0B", "0B"], ["Build Cache", Object.keys(d.cache).length, 0, "0B", "0B"]]);
    if (v === "scout") return err("docker scout is not in this lab: use trivy image <image>");
    if (v === "debug") return err("docker debug is not in this lab (it needs Docker Desktop Pro). Use docker run with a debug image on the same network, or kubectl debug in Kubernetes.");
    return err(`docker: unknown command: docker ${v}\n\nRun 'docker --help' for more information`);
  };
  // lab setups: run a docker command line as if the student typed it before the lab started
  E.docker = (W, line) => C.docker(["docker"].concat(E.tokenize(line).filter(x => typeof x === "string")), { W, session: { tick() {} }, exec: (a, c2) => ({ out: "" }) });
  C["docker-compose"] = (a, ctx) => C.docker(["docker", "compose"].concat(a.slice(1)), ctx);
  function inspectNet(W, n) { const cs = {}; W.docker.containers.filter(c => c.networks.includes(n.name)).forEach(c => { cs[c.id] = { Name: c.name, IPv4Address: (c.ips[n.name] || "") + (c.ips[n.name] ? "/16" : "") }; }); return { Name: n.name, Id: n.id, Scope: "local", Driver: n.driver, IPAM: { Driver: "default", Config: n.subnet ? [{ Subnet: n.subnet, Gateway: n.subnet.replace(/\.0\.0\/16$/, ".0.1") }] : [] }, Internal: false, Containers: cs, Options: n.name === "bridge" ? { "com.docker.network.bridge.default_bridge": "true", "com.docker.network.bridge.name": "docker0" } : {}, Labels: n.labels || {} }; }
  function inspectVol(W, v) { return { CreatedAt: isoAt(W, v.created || 0), Driver: "local", Labels: v.labels || null, Mountpoint: `/var/lib/docker/volumes/${v.name}/_data`, Name: v.name, Options: null, Scope: "local" }; }
  function network(W, ctx, a) {
    const d = D(W), sub = a[0], rest = a.slice(1);
    if (sub === "ls" || sub === "list") return E.table(["NETWORK ID", "NAME", "DRIVER", "SCOPE"], d.networks.map(n => [n.id.slice(0, 12), n.name, n.driver, "local"]));
    if (sub === "create") { const { _, f } = E.flags(rest, ["d", "driver", "subnet"]); const name = _[0]; if (!name) return err("docker: 'docker network create' requires 1 argument."); if (d.networks.find(n => n.name === name)) return err(`Error response from daemon: network with name ${name} already exists`); const n = { name, driver: f.d || f.driver || "bridge", subnet: f.subnet || `172.${d.netSeq++}.0.0/16`, id: hex("net:" + name + W.now, 64), next: 2 }; d.networks.push(n); return n.id; }
    if (sub === "rm") { const out = []; for (const n of rest) { const nw = netOf(W, n); if (!nw) return err(`Error response from daemon: network ${n} not found`); if (nw.builtin) return err(`Error response from daemon: ${n} is a pre-defined network and cannot be removed`); if (d.containers.some(c => c.status === "running" && c.networks.includes(nw.name))) return err(`Error response from daemon: error while removing network: network ${nw.name} id ${nw.id} has active endpoints`); d.networks.splice(d.networks.indexOf(nw), 1); d.containers.forEach(c => { c.networks = c.networks.filter(x => x !== nw.name); }); out.push(n); } return out.join("\n"); }
    if (sub === "inspect") { const objs = rest.filter(x => !x.startsWith("-")).map(n => netOf(W, n)); if (objs.some(x => !x)) return err(`[]\nError response from daemon: network ${rest[0]} not found`); const { f } = E.flags(rest, ["f", "format"]); const o = objs.map(n => inspectNet(W, n)); if (f.f || f.format) return o.map(x => gotmpl(f.f || f.format, x)).join("\n"); return JSON.stringify(o, null, 4); }
    if (sub === "connect" || sub === "disconnect") {
      const { _, f } = E.flags(rest, ["alias", "ip"]); const nw = netOf(W, _[0]), c = ctr(W, _[1]);
      if (!nw) return err(`Error response from daemon: network ${_[0]} not found`); if (!c) return err(`Error response from daemon: No such container: ${_[1]}`);
      if (sub === "connect") { if (c.networks.includes(nw.name)) return err(`Error response from daemon: endpoint with name ${c.name} already exists in network ${nw.name}`); attach(W, c, nw.name, f.$all("alias")); return ""; }
      if (!c.networks.includes(nw.name)) return err(`Error response from daemon: container ${c.id} is not connected to network ${nw.name}`);
      c.networks = c.networks.filter(x => x !== nw.name); delete c.ips[nw.name]; return "";
    }
    if (sub === "prune") { const gone = d.networks.filter(n => !n.builtin && !d.containers.some(c => c.networks.includes(n.name))); d.networks = d.networks.filter(n => !gone.includes(n)); return gone.length ? "Deleted Networks:\n" + gone.map(n => n.name).join("\n") : ""; }
    return err("Usage:  docker network COMMAND\n\nCommands:\n  connect     Connect a container to a network\n  create      Create a network\n  disconnect  Disconnect a container from a network\n  inspect     Display detailed information on one or more networks\n  ls          List networks\n  prune       Remove all unused networks\n  rm          Remove one or more networks");
  }
  function volume(W, ctx, a) {
    const d = D(W), sub = a[0], rest = a.slice(1);
    if (sub === "ls" || sub === "list") return E.table(["DRIVER", "VOLUME NAME"], d.volumes.map(v => ["local", v.name]));
    if (sub === "create") { const name = rest.find(x => !x.startsWith("-")) || hex("vol" + W.now, 64); if (!d.volumes.find(v => v.name === name)) d.volumes.push({ name, driver: "local", created: W.now, data: {} }); return name; }
    if (sub === "inspect") { const v = d.volumes.find(x => x.name === rest[0]); if (!v) return err(`[]\nError response from daemon: get ${rest[0]}: no such volume`); return JSON.stringify([inspectVol(W, v)], null, 4); }
    if (sub === "rm") { const out = []; for (const n of rest.filter(x => !x.startsWith("-"))) { const v = d.volumes.find(x => x.name === n); if (!v) return err(`Error response from daemon: get ${n}: no such volume`); const user = d.containers.find(c => c.mounts.some(m => m.source === n)); if (user && !rest.includes("-f")) return err(`Error response from daemon: remove ${n}: volume is in use - [${user.id}]`); d.volumes.splice(d.volumes.indexOf(v), 1); out.push(n); } return out.join("\n"); }
    if (sub === "prune") { const gone = d.volumes.filter(v => /^[a-f0-9]{64}$/.test(v.name) && !d.containers.some(c => c.mounts.some(m => m.source === v.name))); d.volumes = d.volumes.filter(v => !gone.includes(v)); return "Deleted Volumes:\n" + gone.map(v => v.name).join("\n") + `\n\nTotal reclaimed space: 0B`; }
    return err("Usage:  docker volume COMMAND\n\nCommands:\n  create      Create a volume\n  inspect     Display detailed information on one or more volumes\n  ls          List volumes\n  prune       Remove unused local volumes\n  rm          Remove one or more volumes");
  }

  // ---------------- teacher notes ----------------
  E.explain.push(function (argv, W) {
    if (argv[0] !== "docker" && argv[0] !== "trivy") return;
    const N = (key, en, he) => ({ key, en, he });
    if (argv[0] === "trivy") return N("d-trivy", "A scanner compares every package in the image (OS packages and app libraries) with vulnerability databases. Fewer packages in the image means fewer findings and fewer patches. That is the real argument for slim and distroless images.", "Scanner משווה כל package ב-image (חבילות מערכת וספריות של האפליקציה) מול מאגרי פגיעויות. פחות packages ב-image אומר פחות ממצאים ופחות patches. זה הטיעון האמיתי בעד images רזים ו-distroless.");
    let a = argv.slice(1); if (a[0] === "container" || a[0] === "image") a = a.slice(1);
    const v = a[0], s = a.join(" ");
    if (v === "run" && /(^| )-p |--publish/.test(" " + s)) return N("d-run-p", "<b>-p 8080:80</b> means: open port 8080 on the host and forward it to port 80 inside the container. Left side = host, right side = container. Without -p the container still runs, but only other containers can reach it.", "<b>-p 8080:80</b> אומר: פתח port 8080 על המחשב והעבר אותו ל-port 80 בתוך ה-container. צד שמאל = המחשב, צד ימין = ה-container. בלי -p ה-container רץ, אבל רק containers אחרים יכולים להגיע אליו.");
    if (v === "run") return N("d-run", "<b>docker run</b> = pull the image if it is missing, create a container (a process with its own filesystem, network and PID namespace), and start it. <b>-d</b> runs it in the background; <b>--name</b> gives it a name you can use instead of the ID.", "<b>docker run</b> = הורד את ה-image אם חסר, צור container (תהליך עם filesystem, רשת ו-PID namespace משלו), והפעל אותו. <b>-d</b> מריץ ברקע; <b>--name</b> נותן שם שאפשר להשתמש בו במקום ה-ID.");
    if (v === "ps") return N("d-ps", "<b>docker ps</b> lists running containers only. <b>-a</b> also shows stopped ones: a stopped container still exists, with its logs and its files, until you <b>rm</b> it.", "<b>docker ps</b> מציג רק containers שרצים. <b>-a</b> מציג גם עצורים: container עצור עדיין קיים, עם הלוגים והקבצים שלו, עד שעושים לו <b>rm</b>.");
    if (v === "logs") return N("d-logs", "<b>docker logs</b> shows what the main process wrote to stdout and stderr. That is why container apps log to stdout, not to files: the platform (Docker, Kubernetes) collects it for you.", "<b>docker logs</b> מציג מה שהתהליך הראשי כתב ל-stdout ול-stderr. לכן אפליקציות ב-container כותבות לוג ל-stdout ולא לקבצים: הפלטפורמה (Docker, Kubernetes) אוספת אותו בשבילך.");
    if (v === "exec") return N("d-exec", "<b>exec</b> starts one more process inside a running container: same filesystem, same network, same environment. It does not restart anything. If the image has no shell (distroless), there is nothing to exec into.", "<b>exec</b> מפעיל עוד תהליך בתוך container שרץ: אותו filesystem, אותה רשת, אותו environment. הוא לא מאתחל כלום. אם ב-image אין shell (distroless), אין במה להיכנס.");
    if (v === "stop") return N("d-stop", "<b>docker stop</b> sends SIGTERM to PID 1 in the container and waits up to 10 seconds. If the process is still alive, Docker sends SIGKILL: exit code <b>137</b> (128 + 9). A fast stop with exit 0 means the app shut down cleanly.", "<b>docker stop</b> שולח SIGTERM ל-PID 1 ב-container ומחכה עד 10 שניות. אם התהליך עדיין חי, Docker שולח SIGKILL: exit code <b>137</b> (128 + 9). עצירה מהירה עם exit 0 אומרת שהאפליקציה נסגרה בצורה נקייה.");
    if (v === "rm") return N("d-rm", "<b>rm</b> deletes the container and its writable layer: every file it changed is gone. Named volumes are not deleted: that is exactly why databases keep their data in a volume.", "<b>rm</b> מוחק את ה-container ואת השכבה הכתיבה שלו: כל קובץ שהוא שינה נעלם. volumes עם שם לא נמחקים: בדיוק בגלל זה מסדי נתונים שומרים את המידע ב-volume.");
    if (v === "build") return N("d-build", "Each Dockerfile step becomes a cached layer. Docker reuses a layer only if the step text <b>and</b> its inputs (the files you COPY) did not change, and every step before it was reused too. One cache miss rebuilds everything after it, so put the things that change most (your code) last.", "כל שלב ב-Dockerfile הופך לשכבה שנשמרת ב-cache. Docker משתמש שוב בשכבה רק אם הטקסט של השלב <b>וגם</b> הקלט שלו (הקבצים שעושים להם COPY) לא השתנו, וכל השלבים לפניו נלקחו מה-cache. החטאה אחת בונה מחדש את כל מה שאחריה, אז שים את מה שמשתנה הכי הרבה (הקוד) בסוף.");
    if (v === "images") return N("d-images", "SIZE is the uncompressed size of all layers. Layers are shared: ten images on the same base store the base once. A <b>&lt;none&gt;</b> image is an old build whose tag moved to a newer one.", "SIZE הוא הגודל הלא דחוס של כל השכבות. שכבות משותפות: עשרה images על אותו base שומרים את ה-base פעם אחת. image עם <b>&lt;none&gt;</b> הוא build ישן שה-tag שלו עבר לחדש יותר.");
    if (v === "history") return N("d-history", "<b>history</b> shows each layer and the step that made it, newest first. Look for the big ones: they tell you what to move, merge or drop (a pip cache, a .git folder, build tools).", "<b>history</b> מציג כל שכבה ואת השלב שיצר אותה, מהחדשה לישנה. חפש את הגדולות: הן אומרות לך מה להזיז, לאחד או להוריד (pip cache, תיקיית .git, כלי build).");
    if (v === "inspect") return N("d-inspect", "<b>inspect</b> prints the full JSON Docker keeps about an object. <b>-f</b> takes a Go template, for example <code>-f '{{.Config.User}}'</code> or <code>-f '{{.State.ExitCode}}'</code>, to pull out one field.", "<b>inspect</b> מדפיס את כל ה-JSON ש-Docker שומר על אובייקט. <b>-f</b> מקבל Go template, למשל <code>-f '{{.Config.User}}'</code> או <code>-f '{{.State.ExitCode}}'</code>, כדי לשלוף שדה אחד.");
    if (v === "network") return N("d-network", "The default <b>bridge</b> network gives containers IPs but no name lookup. A network you create (or the one compose creates) runs Docker's DNS at <b>127.0.0.11</b>, so containers find each other by name.", "רשת ה-<b>bridge</b> הרגילה נותנת ל-containers כתובות IP אבל בלי חיפוש שמות. רשת שאתה יוצר (או זו ש-compose יוצר) מריצה את ה-DNS של Docker ב-<b>127.0.0.11</b>, כך ש-containers מוצאים זה את זה לפי שם.");
    if (v === "volume") return N("d-volume", "A named volume is a folder Docker manages outside the container (<code>/var/lib/docker/volumes/NAME/_data</code>). It lives until you delete it, no matter how many containers come and go.", "volume עם שם הוא תיקייה ש-Docker מנהל מחוץ ל-container (<code>/var/lib/docker/volumes/NAME/_data</code>). הוא חי עד שמוחקים אותו, לא משנה כמה containers באים והולכים.");
    if (v === "compose") return N("d-compose", "Compose reads <b>compose.yaml</b> and does what you would do by hand: one network for the project, one container per service (named <code>project-service-1</code>), and DNS so each service is reachable by its service name.", "Compose קורא את <b>compose.yaml</b> ועושה את מה שהיית עושה ידנית: רשת אחת לפרויקט, container אחד לכל service (בשם <code>project-service-1</code>), ו-DNS כך שכל service זמין לפי שם ה-service.");
    if (v === "push") return N("d-push", "A push uploads the layers the registry doesn't have yet, then a <b>manifest</b>. The manifest's <b>digest</b> (sha256:...) is the image's fingerprint: a tag can be moved to another image, a digest never changes.", "push מעלה את השכבות שאין עדיין ב-registry, ואז <b>manifest</b>. ה-<b>digest</b> של ה-manifest (sha256:...) הוא טביעת האצבע של ה-image: tag אפשר להזיז ל-image אחר, digest לעולם לא משתנה.");
    if (v === "tag") return N("d-tag", "<b>docker tag</b> adds a name to an existing image. No copy, no rebuild: the IMAGE ID stays the same. The registry part of the name (<code>registry.lab.local/...</code>) says where <b>push</b> will send it.", "<b>docker tag</b> מוסיף שם ל-image קיים. בלי העתקה ובלי build: ה-IMAGE ID נשאר אותו דבר. החלק של ה-registry בשם (<code>registry.lab.local/...</code>) קובע לאן <b>push</b> ישלח אותו.");
    if (v === "pull") return N("d-pull", "A pull downloads the manifest for a tag, then only the layers you don't already have. The <b>Digest</b> line tells you exactly which image you got.", "pull מוריד את ה-manifest של tag, ואז רק את השכבות שאין לך כבר. שורת ה-<b>Digest</b> אומרת לך בדיוק איזה image קיבלת.");
  });

  // ---------------- task-check helpers ----------------
  E.queryExt.push(function (Q, W) {
    Q.docker = {
      container: (name) => ctr(W, name) || null,
      running: (name) => { const c = ctr(W, name); return !!(c && c.status === "running" && !c.restarting && c.dieAt == null); },
      containers: () => W.docker.containers,
      image: (ref) => findImage(W, ref) || findImage(W, ref + ":latest") || null,
      images: () => W.docker.images,
      network: (n) => netOf(W, n) || null,
      volume: (n) => W.docker.volumes.find(v => v.name === n) || null,
      builds: () => W.docker.builds,
      lastBuild: (tagRe) => W.docker.builds.slice().reverse().find(b => !tagRe || b.tags.some(t => tagRe.test(t))) || null,
      curl: (url) => { const u = E.parseUrl(url); return E.connect(W, { kind: "host", host: W.docker.host }, u.host, u.port, { method: "GET", path: u.path }); },
      digest: (ref) => { const full = ref.includes(":") ? ref : ref + ":latest"; const { repo, tag } = E.parseImage(full); const p = (W.registry[repo] || {})[tag]; return p && p.meta ? p.meta.digest : null; },
      pushed: (ref) => { const { repo, tag } = E.parseImage(ref); return !!((W.registry[repo] || {})[tag] && W.registry[repo][tag].meta); },
      store: (name) => { const c = ctr(W, name); return c ? store(W, c) : null; },
      table: (name, t) => { const c = ctr(W, name); if (!c) return null; const st = store(W, c); return st && st.pg && st.pg.tables[t] || null; }
    };
  });
})();
