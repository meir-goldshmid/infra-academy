/* Labs engine: Linux hosts and networks. Every host made with E.netHost gets
   host.net = { ifaces: [{name, ip, cidr, prefix, up, mtu, mac}], routes: [{dst: "default"|cidr, via, dev, proto}],
                listen: [{port, bind, proc, pid, up}], fw: [{chain, proto, dport, src, action, pkts, bytes}], policy: {INPUT, FORWARD, OUTPUT} }
   plus real files: /etc/resolv.conf, /etc/hosts (edit them with nano, sed or `| sudo tee`).
   World: W.dnsServers = {ip: {up, name, zones: {name: ip | {ip, ttl}}, recursive}}, W.internet = {name: {ip, body|serve, icmp}},
          W.net = { routers: {ip: {name, up, reach: [cidr], icmp, hops: [{ip, name, icmp}]}}, tunnels: [{a, b, mtu, icmpBlocked}], packets: [...] }.
   A connection from a host follows the real order: /etc/hosts -> resolv.conf -> DNS server up? -> local OUTPUT firewall -> route (longest prefix)
   -> gateway / router reach -> cloud security group -> target INPUT firewall (DROP = timeout, REJECT = refused) -> return route
   -> something listening on that port and address (127.0.0.1 only from the same host) -> TLS name check -> path MTU -> response.
   Every flow is also recorded as packets, so tcpdump can show SYN / SYN-ACK / RST, DNS and ICMP like the real tool. */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;
  const REASON = { 200: "OK", 201: "Created", 204: "No Content", 301: "Moved Permanently", 302: "Found", 304: "Not Modified", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 500: "Internal Server Error", 502: "Bad Gateway", 503: "Service Unavailable", 504: "Gateway Timeout" };
  const err = (out, code) => ({ err: true, code: code == null ? 1 : code, out });
  const tx = (ctx) => E.tx(ctx.W);

  // ---------------- IPv4 helpers ----------------
  const ip2n = (ip) => String(ip).split(".").reduce((a, x) => a * 256 + (+x || 0), 0);
  const n2ip = (n) => [24, 16, 8, 0].map(s => Math.floor(n / Math.pow(2, s)) % 256).join(".");
  const isIp = (s) => /^\d+\.\d+\.\d+\.\d+$/.test(String(s || ""));
  const plen = (cidr) => cidr === "default" ? 0 : +(String(cidr).split("/")[1] == null ? 32 : String(cidr).split("/")[1]);
  const netAddr = (ip, len) => { const span = Math.pow(2, 32 - len); return n2ip(Math.floor(ip2n(ip) / span) * span); };
  const inCidr = (ip, cidr) => { if (!cidr || cidr === "default" || cidr === "0.0.0.0/0" || cidr === "any") return true; const [net] = String(cidr).split("/"); const l = plen(cidr); const span = Math.pow(2, 32 - l); return Math.floor(ip2n(ip) / span) === Math.floor(ip2n(net) / span); };
  E.inCidr = inCidr;
  const SVCNAMES = { 22: "ssh", 25: "smtp", 53: "domain", 80: "http", 123: "ntp", 443: "https", 3306: "mysql", 5432: "postgresql", 6379: "redis", 8080: "http-alt", 9100: "jetdirect", 4789: "vxlan" };

  // ---------------- world ----------------
  E.inits.push(function (W) {
    W.dnsServers = W.dnsServers || {};
    W.internet = W.internet || {};
    W.net = { routers: {}, tunnels: [], packets: [], internetHops: [{ ip: "100.64.0.1", name: "100.64.0.1" }, { ip: "203.0.113.1", name: "edge-1.isp.example" }, { ip: "72.14.215.85", icmp: false }], mirrors: [], pidSeq: 900, seq: 1 };
  });
  const H = (W, name) => W.hosts[name || W.at];
  const ifUp = (h) => (h.net.ifaces || []).filter(i => i.up);
  const myIps = (h) => ifUp(h).map(i => i.ip);
  function hostByIp(W, ip) { return Object.values(W.hosts).find(h => h.net && (ifUp(h).some(i => i.ip === ip && i.name !== "lo") || h.publicIp === ip)); }
  E.hostByIp = hostByIp;
  const extByIp = (W, ip) => { const k = Object.keys(W.internet || {}).find(n => W.internet[n].ip === ip); return k ? Object.assign({ name: k }, W.internet[k]) : null; };

  // build a Linux host on a network
  E.netHost = function (W, name, o) {
    o = o || {};
    const h = W.hosts[name] || E.addHost(W, name, { user: o.user || "dev" });
    if (o.user && h.user !== o.user) { h.user = o.user; h.home = o.user === "root" ? "/root" : "/home/" + o.user; h.cwd = h.home; h.dirs.push(h.home); }
    const len = o.prefix || 24, dev = o.dev || "eth0";
    const mac = "02:" + E.hex(name + o.ip, 10).match(/../g).join(":");
    h.ip = o.ip;
    h.net = { ifaces: [{ name: "lo", ip: "127.0.0.1", cidr: "127.0.0.0/8", prefix: 8, up: true, mtu: 65536, mac: "00:00:00:00:00:00" }, { name: dev, ip: o.ip, cidr: netAddr(o.ip, len) + "/" + len, prefix: len, up: true, mtu: o.mtu || 1500, mac }],
      routes: [{ dst: netAddr(o.ip, len) + "/" + len, dev, proto: "kernel", src: o.ip }], listen: [], fw: [], policy: { INPUT: "ACCEPT", FORWARD: "ACCEPT", OUTPUT: "ACCEPT" }, static: [] };
    if (o.gw) h.net.routes.unshift({ dst: "default", via: o.gw, dev, proto: "dhcp", metric: 100, src: o.ip });
    (o.routes || []).forEach(r => h.net.routes.push(Object.assign({ dev, proto: "static" }, r)));
    (o.fw || []).forEach(r => h.net.fw.push(Object.assign({ chain: "INPUT", proto: "all", action: "ACCEPT", pkts: 0, bytes: 0 }, r)));
    h.services = h.services || {}; h.journal = h.journal || []; h.modes = h.modes || {}; h.os = o.os || "Ubuntu 24.04.1 LTS"; h.kernel = o.kernel || "6.8.0-1018-aws";
    h.publicIp = o.publicIp || null; h.sg = o.sg || null; h.icmp = o.icmp !== false; h.instanceId = o.instanceId || null;
    h.ssh = { users: o.sshUsers || null, hostKey: "SHA256:" + E.b64(E.hex("hostkey" + name, 32)).replace(/=+$/, "").slice(0, 43) };
    if (o.sudo === false) h.sudo = false;
    E.write(W, "/etc/hostname", name + "\n", h);
    E.write(W, "/etc/hosts", "127.0.0.1 localhost\n127.0.1.1 " + name + "\n" + Object.entries(o.hosts || {}).map(([n, ip]) => ip + " " + n).join("\n") + (o.hosts ? "\n" : "") + "\n# The following lines are desirable for IPv6 capable hosts\n::1     ip6-localhost ip6-loopback\n", h);
    E.write(W, "/etc/resolv.conf", (o.resolvComment === false ? "" : "# Generated by the network setup. Edit with care.\n") + (o.dns || []).map(ns => "nameserver " + ns).join("\n") + "\n" + (o.search ? "search " + o.search + "\n" : ""), h);
    E.write(W, "/etc/os-release", `PRETTY_NAME="${h.os}"\nNAME="${h.os.split(" ")[0]}"\n`, h);
    if (o.sshd !== false) E.netService(W, name, "ssh", { kind: "sshd" });
    return h;
  };
  E.netRouter = (W, ip, o) => { W.net.routers[ip] = Object.assign({ name: ip, up: true, reach: null, icmp: true, hops: [] }, o || {}); return W.net.routers[ip]; };
  E.dnsServer = (W, ip, o) => { W.dnsServers[ip] = Object.assign({ up: true, name: ip, zones: {}, recursive: false }, o || {}); return W.dnsServers[ip]; };
  E.cert = function (o) { const body = E.b64(JSON.stringify({ cn: o.cn, sans: o.sans || [o.cn], issuer: o.issuer || "Example Internal CA", notBefore: o.notBefore || "Oct  1 00:00:00 2026 GMT", notAfter: o.notAfter || "Mar 31 23:59:59 2027 GMT", selfSigned: !!o.selfSigned, expired: !!o.expired })); return "-----BEGIN CERTIFICATE-----\n" + (body.match(/.{1,64}/g) || []).join("\n") + "\n-----END CERTIFICATE-----\n"; };
  const parseCert = (pem) => { const m = String(pem || "").match(/-----BEGIN CERTIFICATE-----\n([\s\S]*?)\n-----END CERTIFICATE-----/); if (!m) return null; try { return JSON.parse(E.unb64(m[1].replace(/\n/g, ""))); } catch (e) { return null; } };
  const nameMatch = (pat, name) => pat === name || (pat.startsWith("*.") && name.split(".").slice(1).join(".") === pat.slice(2) && name.split(".").length === pat.split(".").length);

  // ---------------- routing and paths ----------------
  function routeLookup(h, ip) {
    if (!h.net) return null;
    if (/^127\./.test(ip) || myIps(h).includes(ip)) return { local: true, dev: "lo", src: /^127\./.test(ip) ? "127.0.0.1" : ip };
    const up = new Set(ifUp(h).map(i => i.name));
    const cands = h.net.routes.filter(r => up.has(r.dev) && (r.dst === "default" || inCidr(ip, r.dst)));
    if (!cands.length) return null;
    cands.sort((a, b) => plen(b.dst) - plen(a.dst) || (a.metric || 0) - (b.metric || 0));
    const r = cands[0]; const ifc = h.net.ifaces.find(i => i.name === r.dev);
    return Object.assign({}, r, { src: r.src || (ifc && ifc.ip), mtu: ifc ? ifc.mtu : 1500 });
  }
  E.routeLookup = routeLookup;
  // first matching rule wins; returns the rule (or the policy as a pseudo-rule)
  function fwMatch(h, chain, p, dry) {
    for (const r of h.net.fw.filter(x => x.chain === chain)) {
      if (r.proto && r.proto !== "all" && r.proto !== p.proto) continue;
      if (r.dport && +r.dport !== +p.port && !(String(r.dport).includes(",") && String(r.dport).split(",").map(Number).includes(+p.port))) continue;
      if (r.src && !inCidr(p.src, r.src)) continue;
      if (r.dst && !inCidr(p.dst, r.dst)) continue;
      if (r.iface && r.iface !== p.iface) continue;
      if (r.state && !/NEW/.test(r.state)) continue; // RELATED,ESTABLISHED rules never match a new connection
      if (!dry) { r.pkts = (r.pkts || 0) + 1; r.bytes = (r.bytes || 0) + 60; }
      return r;
    }
    return { action: h.net.policy[chain] || "ACCEPT", policy: true };
  }
  function sgAllows(W, h, proto, port, src) {
    if (!h.sg || !W.aws) return true;
    const srcHost = hostByIp(W, src);
    return [].concat(h.sg).some(id => { const g = (W.aws.sgs || []).find(x => x.id === id); return g && g.ingress.some(r => (r.proto === "-1" || r.proto === proto) && (r.proto === "-1" || proto === "icmp" || (port >= r.from && port <= r.to)) && ((r.cidr && inCidr(src, r.cidr)) || (r.sg && srcHost && [].concat(srcHost.sg || []).includes(r.sg)))); });
  }
  // the whole path from host h to ip for one protocol/port. verdict: local | ok | noroute | hostdown | drop | reject | closed
  function pathTo(W, h, ip, proto, port, o) {
    o = o || {}; const dry = !!o.dry;
    const rt = routeLookup(h, ip);
    const base = { proto, port, hops: [], src: rt && rt.src, route: rt };
    if (rt && rt.local) {
      const l = proto === "tcp" ? findListener(h, ip, port) : null;
      return Object.assign(base, { verdict: proto === "tcp" && !l ? "closed" : "local", target: h, listener: l, local: true, srcIp: rt.src });
    }
    const out = fwMatch(h, "OUTPUT", { proto, port, src: rt ? rt.src : "", dst: ip }, dry);
    if (out.action === "DROP") return Object.assign(base, { verdict: "drop", reason: "local-fw", rule: out, where: "out" });
    if (out.action === "REJECT") return Object.assign(base, { verdict: "reject", reason: "local-fw", rule: out, where: "out" });
    if (!rt) return Object.assign(base, { verdict: "noroute" });
    let pubSrc = rt.src;
    if (rt.via) {
      const gwHost = hostByIp(W, rt.via);
      const rtr = W.net.routers[rt.via] || { name: "_gateway", up: !!gwHost || true, reach: null, icmp: true, hops: [] };
      if (rtr.up === false) return Object.assign(base, { verdict: "hostdown", from: rt.src, reason: "gateway" });
      base.hops.push({ ip: rt.via, name: rtr.name === rt.via ? "_gateway" : rtr.name, icmp: rtr.icmp !== false, rtt: 0.4 });
      (rtr.hops || []).forEach(x => base.hops.push(Object.assign({ rtt: 1 }, x)));
      if (rtr.reach && !rtr.reach.some(c => inCidr(ip, c))) return Object.assign(base, { verdict: "drop", reason: "router", breakAfter: base.hops.length });
      const pubT = hostByIp(W, ip);
      if (extByIp(W, ip) || (W.dnsServers[ip] && W.dnsServers[ip].public) || (pubT && pubT.publicIp === ip)) { W.net.internetHops.forEach(x => base.hops.push(Object.assign({ rtt: 8 }, x))); pubSrc = h.publicIp || (W.net.nat || {})[h.name] || rt.src; }
    }
    const tun = (W.net.tunnels || []).find(t => (inCidr(rt.src, t.a) && inCidr(ip, t.b)) || (inCidr(rt.src, t.b) && inCidr(ip, t.a)));
    if (tun) { base.pmtu = tun.mtu; base.tunnel = tun; if (tun.hop) base.hops.push(Object.assign({ rtt: 0.9 }, tun.hop)); }
    // who is at that address?
    const T = hostByIp(W, ip);
    if (!T) {
      const dns = W.dnsServers[ip], ext = extByIp(W, ip), rtr = W.net.routers[ip];
      if (dns) { if (!dns.up) return Object.assign(base, { verdict: "drop", reason: "down", targetDns: dns }); return Object.assign(base, { verdict: proto === "udp" && port === 53 ? "ok" : proto === "icmp" ? (dns.icmp === false ? "drop" : "ok") : "closed", targetDns: dns, srcIp: pubSrc }); }
      if (ext) { if (ext.down) return Object.assign(base, { verdict: "drop", reason: "down", ext }); if (proto === "icmp") return Object.assign(base, { verdict: ext.icmp === false ? "drop" : "ok", ext, srcIp: pubSrc }); const ports = ext.ports || [80, 443]; return Object.assign(base, { verdict: ports.includes(port) ? "ok" : ext.closed === "drop" ? "drop" : "closed", ext, srcIp: pubSrc }); }
      if (rtr) return Object.assign(base, { verdict: proto === "icmp" && rtr.icmp !== false ? "ok" : proto === "icmp" ? "drop" : "closed", router: rtr });
      if (!rt.via) return Object.assign(base, { verdict: "hostdown", from: rt.src });
      return Object.assign(base, { verdict: "drop", reason: "nobody" });
    }
    const src = T.publicIp === ip ? (h.publicIp || (W.net.nat || {})[h.name] || pubSrc) : rt.src;
    // cloud security group (outside the VM: the VM never sees what it drops)
    if (!sgAllows(W, T, proto, port, src)) return Object.assign(base, { verdict: "drop", reason: "sg", target: T, srcIp: src });
    const inp = fwMatch(T, "INPUT", { proto, port, src, dst: ip }, dry);
    if (inp.action === "DROP") return Object.assign(base, { verdict: "drop", reason: "fw", rule: inp, target: T, srcIp: src });
    if (inp.action === "REJECT") return Object.assign(base, { verdict: "reject", reason: "fw", rule: inp, target: T, srcIp: src });
    // the answer must find its way back
    if (!(T.publicIp === ip) && !routeLookup(T, src)) return Object.assign(base, { verdict: "drop", reason: "noreturn", target: T, srcIp: src });
    if (proto === "icmp") return Object.assign(base, { verdict: T.icmp === false ? "drop" : "ok", reason: T.icmp === false ? "icmp-ignored" : null, target: T, srcIp: src });
    const myIp = T.publicIp === ip ? ifUp(T).find(i => i.name !== "lo").ip : ip;
    const l = proto === "tcp" ? findListener(T, myIp, port) : (proto === "udp" && port === 53 ? null : null);
    if (proto === "tcp" && !l) return Object.assign(base, { verdict: "closed", target: T, srcIp: src });
    const tmtu = (ifUp(T).find(i => i.ip === myIp) || {}).mtu || 1500;
    return Object.assign(base, { verdict: "ok", target: T, listener: l, srcIp: src, dstMtu: tmtu });
  }
  E.netPath = (W, from, ip, proto, port) => pathTo(W, H(W, from), ip, proto || "tcp", port || 0, { dry: true });
  function findListener(h, ip, port) {
    return (h.net.listen || []).find(l => l.up !== false && +l.port === +port && (l.bind === "0.0.0.0" || l.bind === "*" || l.bind === ip || (l.bind === "127.0.0.1" && /^127\./.test(ip))));
  }

  // ---------------- packets (what tcpdump sees) ----------------
  const eport = (W) => 32768 + Math.floor(W.rand() * 28000);
  function rec(W, p) {
    W.net._off = (W.net._lastNow === W.now ? (W.net._off || 0) : 0) + 0.000173 + W.rand() * 0.0004; W.net._lastNow = W.now;
    const pk = Object.assign({ t: W.now + W.net._off + (p.dt || 0), id: W.net.seq++ }, p); delete pk.dt;
    W.net.packets.push(pk); if (W.net.packets.length > 3000) W.net.packets.splice(0, 500);
    return pk;
  }
  // who captures a packet: hosts at both ends (unless dropped before reaching them) and mirror targets
  function seen(W, srcHost, dstHost, dropOnWay) { const s = []; if (srcHost) s.push(srcHost.name); if (dstHost && !dropOnWay) s.push(dstHost.name); return s; }
  function tcpFlow(W, h, P, ip, port, kind, o) {
    o = o || {};
    const src = P.srcIp || P.src || (h.net.ifaces[1] || {}).ip, sp = eport(W), T = P.target;
    const lo = P.local; const dev = lo ? "lo" : (P.route && P.route.dev) || "eth0";
    const mss = Math.min(((ifUp(h).find(i => i.ip === (P.src || src)) || {}).mtu || 1500), 65535) - 40;
    const isn = Math.floor(W.rand() * 4e9), isn2 = Math.floor(W.rand() * 4e9);
    const base = { proto: "tcp", src: P.src || src, sport: sp, dst: ip, dport: port, dev, natSrc: src };
    const tSeen = T && !(P.reason === "sg" || P.reason === "router" || P.reason === "nobody" || P.reason === "down") ? T.name : null;
    const both = [h.name].concat(tSeen && T !== h ? [tSeen] : []);
    const syn = (dt) => rec(W, Object.assign({}, base, { dropReason: P.verdict === "drop" ? P.reason : null, flags: "S", seq: isn, win: 64240, opts: `mss ${mss},sackOK,TS val ${1000 + Math.floor(W.now * 1000)} ecr 0,nop,wscale 7`, len: 0, seenBy: both, dt }));
    syn(0);
    if (kind === "timeout") { [1, 3, 7].forEach(d => syn(d)); return; }
    const back = { proto: "tcp", src: ip, sport: port, dst: P.src || src, dport: sp, dev, seenBy: both };
    if (kind === "refused") {
      if (P.verdict === "reject" && P.rule && !/tcp-reset/.test(P.rule.rejectWith || "")) rec(W, { proto: "icmp", src: ip, dst: P.src || src, dev, info: `ICMP ${ip} tcp port ${port} unreachable, length 68`, len: 68, seenBy: both });
      else rec(W, Object.assign({}, back, { flags: "R.", seq: 0, ack: isn + 1, win: 0, len: 0 }));
      return;
    }
    const tmss = (P.dstMtu || 1500) - 40;
    rec(W, Object.assign({}, back, { flags: "S.", seq: isn2, ack: isn + 1, win: 65160, opts: `mss ${tmss},sackOK,TS val 2 ecr 1,nop,wscale 7`, len: 0 }));
    rec(W, Object.assign({}, base, { flags: ".", ack: 1, win: 502, len: 0, seenBy: both, rel: true }));
    const reqTxt = o.req || "";
    if (o.tls) rec(W, Object.assign({}, base, { flags: "P.", seq: "1:518", ack: 1, win: 502, len: 517, seenBy: both, rel: true, payload: `\u0016\u0003\u0001\u0002\u0000\u0001\u0000\u0001\u00fc\u0003\u0003...${o.sni || ""}...h2.http/1.1` }));
    else if (reqTxt) rec(W, Object.assign({}, base, { flags: "P.", seq: `1:${reqTxt.length + 1}`, ack: 1, win: 502, len: reqTxt.length, seenBy: both, rel: true, payload: reqTxt, http: reqTxt.split("\r\n")[0] }));
    if (kind === "mtu") {
      const big = Math.min(P.dstMtu || 1500, (h.net.ifaces.find(i => i.ip === (P.src || src)) || {}).mtu || 1500) - 52;
      [0, 0.2, 0.6, 1.4, 3].forEach(d => rec(W, Object.assign({}, back, { flags: ".", seq: `1:${big + 1}`, ack: (reqTxt.length || 517) + 1, win: 509, len: big, rel: true, seenBy: [T ? T.name : null].filter(Boolean), dt: d })));
      return;
    }
    if (kind === "tlsfail") { rec(W, Object.assign({}, back, { flags: "P.", seq: "1:2851", ack: 518, win: 509, len: 2850, rel: true, payload: "\u0016\u0003\u0003 ServerHello Certificate ..." })); rec(W, Object.assign({}, base, { flags: "P.", seq: "518:525", ack: 2851, win: 501, len: 7, seenBy: both, rel: true, payload: "\u0015\u0003\u0003 alert bad_certificate" })); rec(W, Object.assign({}, base, { flags: "F.", seq: 525, ack: 2851, win: 501, len: 0, seenBy: both, rel: true })); return; }
    const resp = o.resp || "";
    if (resp || o.tls) rec(W, Object.assign({}, back, { flags: "P.", seq: `1:${(resp.length || 1200) + 1}`, ack: (reqTxt.length || 517) + 1, win: 509, len: resp.length || 1200, rel: true, payload: o.tls ? "\u0017\u0003\u0003 (encrypted application data)" : resp, http: o.tls || !/^HTTP\//.test(resp) || [22, 5432, 6379].includes(port) ? null : resp.split("\r\n")[0] }));
    rec(W, Object.assign({}, base, { flags: "F.", seq: (reqTxt.length || 517) + 1, ack: (resp.length || 1200) + 1, win: 501, len: 0, seenBy: both, rel: true }));
    rec(W, Object.assign({}, back, { flags: "F.", seq: (resp.length || 1200) + 1, ack: (reqTxt.length || 517) + 2, win: 509, len: 0, rel: true }));
    rec(W, Object.assign({}, base, { flags: ".", ack: (resp.length || 1200) + 2, win: 501, len: 0, seenBy: both, rel: true }));
  }

  // ---------------- DNS from a host ----------------
  function readResolv(W, h) {
    const t = E.read(W, "/etc/resolv.conf", h) || "";
    const ns = [], search = []; let ndots = 1, timeout = 5, attempts = 2;
    t.split("\n").forEach(l => { l = l.replace(/#.*/, "").trim(); let m; if ((m = l.match(/^nameserver\s+(\S+)/))) ns.push(m[1]); else if ((m = l.match(/^(search|domain)\s+(.+)/))) search.push(...m[2].split(/\s+/)); else if ((m = l.match(/^options\s+(.+)/))) m[1].split(/\s+/).forEach(x => { const [k, v] = x.split(":"); if (k === "ndots") ndots = +v; if (k === "timeout") timeout = +v; if (k === "attempts") attempts = +v; }); });
    return { ns: ns.slice(0, 3), search, ndots, timeout, attempts };
  }
  function hostsFile(W, h, name) {
    const t = E.read(W, "/etc/hosts", h) || "";
    for (const l of t.split("\n")) { const p = l.replace(/#.*/, "").trim().split(/\s+/); if (p.length > 1 && isIp(p[0]) && p.slice(1).some(n => n.toLowerCase() === name)) return p[0]; }
    return null;
  }
  function zoneAnswer(W, srv, name) {
    const z = srv.zones || {}; let a = z[name];
    if (a == null && srv.recursive) { const ext = W.internet[name]; if (ext) a = { ip: ext.ip, ttl: ext.ttl || 300 }; if (a == null) { for (const s of Object.values(W.dnsServers)) if (s !== srv && s.authoritative && s.up && s.zones[name]) { a = s.zones[name]; break; } } }
    if (a == null) { const wild = Object.keys(z).find(k => k.startsWith("*.") && nameMatch(k, name)); if (wild) a = z[wild]; }
    if (a == null) return null;
    return typeof a === "string" ? { ip: a, ttl: srv.ttl || 300 } : a;
  }
  // one query to one server, with packets
  function dnsQuery(W, h, ns, name, dry) {
    const P = pathTo(W, h, ns, "udp", 53, { dry });
    const id = Math.floor(W.rand() * 65535), sp = eport(W);
    const q = { proto: "udp", src: P.src, sport: sp, dst: ns, dport: 53, dev: P.route && P.route.dev || "eth0", info: `${id}+ A? ${name}. (${name.length + 18})`, len: name.length + 18, dns: true };
    const srv = W.dnsServers[ns];
    const tHost = hostByIp(W, ns);
    if (P.verdict === "noroute") return { r: "unreach" };
    if (P.verdict === "local") { if (!dry) rec(W, Object.assign({}, q, { dev: "lo", seenBy: [h.name] })); return { r: "refused" }; }
    if (!srv || !srv.up || P.verdict === "drop" || P.verdict === "hostdown") { if (!dry) { rec(W, Object.assign({}, q, { seenBy: [h.name].concat(tHost && P.reason === "fw" ? [tHost.name] : []) })); rec(W, Object.assign({}, q, { seenBy: [h.name], dt: 5 })); } return { r: "timeout" }; }
    if (P.verdict === "reject") return { r: "refused" };
    const a = zoneAnswer(W, srv, name);
    if (!dry) {
      rec(W, Object.assign({}, q, { seenBy: [h.name].concat(tHost ? [tHost.name] : []) }));
      rec(W, { proto: "udp", src: ns, sport: 53, dst: P.src, dport: sp, dev: q.dev, info: a ? `${id} 1/0/0 A ${a.ip} (${name.length + 34})` : `${id} NXDomain 0/1/0 (${name.length + 80})`, len: a ? name.length + 34 : name.length + 80, seenBy: [h.name].concat(tHost ? [tHost.name] : []), dns: true });
    }
    return a ? { r: "ok", ip: a.ip, ttl: a.ttl || 300 } : { r: "nx" };
  }
  function resolveHost(W, h, name, server, opts) {
    opts = opts || {};
    name = String(name).replace(/\.$/, "").toLowerCase();
    if (!server && !opts.noHosts) { const ip = hostsFile(W, h, name); if (ip) return { ip, server: "/etc/hosts", fqdn: name, fromHosts: true }; if (name === "localhost") return { ip: "127.0.0.1" }; }
    if (W.net._curlResolve && W.net._curlResolve[name]) return { ip: W.net._curlResolve[name], fqdn: name };
    const rc = readResolv(W, h);
    const servers = server ? [server] : rc.ns.length ? rc.ns : ["127.0.0.1"];
    const dots = name.split(".").length - 1;
    const names = server ? [name] : (dots >= rc.ndots ? [name].concat(rc.search.map(s => name + "." + s)) : rc.search.map(s => name + "." + s).concat([name]));
    let last = { err: "timeout", server: servers[0] }, sawTimeout = false;
    const dkey = h.name + "|" + name + "|" + W.now;
    const dry = !!(W.net._dnsSeen && W.net._dnsSeen[dkey]); W.net._dnsSeen = W.net._dnsSeen || {}; W.net._dnsSeen[dkey] = 1;
    for (const nm of names) {
      for (const ns of servers) {
        const r = dnsQuery(W, h, ns, nm, dry);
        if (r.r === "ok") return { ip: r.ip, server: ns, ttl: r.ttl, fqdn: nm };
        if (r.r === "nx") { last = { err: "NXDOMAIN", server: ns }; break; }
        if (r.r === "timeout") { sawTimeout = true; last = { err: "timeout", server: ns }; }
        if (r.r === "unreach" || r.r === "refused") { last = { err: "timeout", server: ns, why: r.r }; sawTimeout = true; }
      }
      if (last.err === "timeout" && sawTimeout && names.length > 1) continue;
    }
    if (sawTimeout && last.err === "NXDOMAIN") return last;
    return last;
  }
  E.dns.push(function (W, from, name) {
    if (from.kind !== "host") return; const h = W.hosts[from.host]; if (!h || !h.net) return;
    return resolveHost(W, h, name, from.server, { noHosts: !!W.net._noHosts });
  });
  // dig / nslookup / host ask DNS directly: they never read /etc/hosts
  ["dig", "nslookup", "host"].forEach(n => { const base = C[n]; C[n] = (a, ctx) => { const h = E.host(ctx.W); if (!h.net || ctx.from) return base(a, ctx); ctx.W.net._noHosts = true; try { const r = base(a, ctx); if (n === "dig") { const s = typeof r === "string" ? r : r.out; const rc = readResolv(ctx.W, h); const srv = (a.find(x => x.startsWith("@")) || "").slice(1) || rc.ns[0] || "127.0.0.1"; const fixed = String(s).replace(/127\.0\.0\.53/g, srv); return typeof r === "string" ? fixed : Object.assign({}, r, { out: fixed }); } return r; } finally { ctx.W.net._noHosts = false; } }; });
  C.getent = (a, ctx) => {
    if (a[1] !== "hosts" && a[1] !== "ahosts") return err("usage: getent hosts <name>   (this lab simulates the hosts database)");
    const h = E.host(ctx.W); if (!h.net) return err("getent: not available here");
    const r = resolveHost(ctx.W, h, a[2]); if (r.err) return { code: 2, out: "" };
    return a[1] === "hosts" ? `${E.pad(r.ip, 15)} ${r.fqdn || a[2]}` : `${E.pad(r.ip, 15)} STREAM ${a[2]}\n${E.pad(r.ip, 15)} DGRAM\n${E.pad(r.ip, 15)} RAW`;
  };
  C.resolvectl = (a, ctx) => { const h = E.host(ctx.W); if (!h.net) return err("resolvectl: command not found", 127); return err("Failed to get global data: Unit dbus-org.freedesktop.resolve1.service not found.\n(systemd-resolved is not running on this server: /etc/resolv.conf is read directly)"); };

  // ---------------- TCP/HTTP connections from a host ----------------
  function httpReq(req, host, port) { return `${req.method || "GET"} ${req.path || "/"} HTTP/1.1\r\nHost: ${host}${port === 80 || port === 443 ? "" : ":" + port}\r\nUser-Agent: curl/8.11.1\r\nAccept: */*\r\n\r\n`; }
  E.conns.push(function (W, from, host, port, req) {
    if (from.kind !== "host") return; const h = W.hosts[from.host]; if (!h || !h.net) return;
    const r = E.resolve(W, from, host); if (r.err) return { err: "dns" };
    return connectHost(W, h, r.ip, port, req, host);
  });
  function connectHost(W, h, ip, port, req, sni, opt) {
    opt = opt || {};
    const P = pathTo(W, h, ip, "tcp", port);
    W.net._last = { verdict: P.verdict, reason: P.reason, ip, port };
    const reqTxt = req && req.scheme !== "https" ? httpReq(req, sni, port) : "";
    if (P.verdict === "noroute") return { err: "unreach", ip, msg: "Network is unreachable" };
    if (P.verdict === "hostdown") return { err: "unreach", ip };
    if (P.verdict === "drop") { if (P.rule && !P.rule.policy) { P.rule.pkts += 3; P.rule.bytes += 180; } tcpFlow(W, h, P, ip, port, "timeout"); return { err: "timeout", ip }; }
    if (P.verdict === "reject" || P.verdict === "closed") { tcpFlow(W, h, P, ip, port, "refused"); return { err: "refused", ip }; }
    const T = P.target, l = P.listener;
    if (!T || !l) { // internet or other endpoints
      if (P.ext) { const res = P.ext.serve ? P.ext.serve(req || {}) : { status: 200, body: P.ext.body || "ok" }; tcpFlow(W, h, P, ip, port, "ok", { req: reqTxt, tls: req && req.scheme === "https", sni, resp: reqTxt ? `HTTP/1.1 ${res.status || 200} ${REASON[res.status || 200] || "OK"}\r\n` : "" }); if (req && req.scheme === "https" && P.ext.certNames && !W.net._insecure && !P.ext.certNames.some(n => nameMatch(n, sni))) return { err: "tls", ip, msg: "name", sni }; return Object.assign({ ip }, res); }
      tcpFlow(W, h, P, ip, port, "ok", { req: reqTxt }); return { status: 200, body: "", ip };
    }
    // TLS: the certificate the server presents for that name
    const svc = l.svc && T.services[l.svc];
    const wantTls = req && req.scheme === "https";
    if (wantTls) {
      const cert = svc && svc.certFor ? svc.certFor(T, port, sni, W) : l.cert ? parseCert(E.read(W, l.cert, T)) : null;
      if (!cert) { tcpFlow(W, h, P, ip, port, "ok", { tls: true, sni }); return { err: "reset", ip }; }
      W.net._lastCert = cert;
      if (!W.net._insecure) {
        if (!(cert.sans || []).some(n => nameMatch(n, sni)) && !(isIp(sni) && (cert.sans || []).includes(sni))) { tcpFlow(W, h, P, ip, port, "tlsfail", { tls: true, sni }); return { err: "tls", ip, msg: "name", sni }; }
        if (cert.expired) { tcpFlow(W, h, P, ip, port, "tlsfail", { tls: true, sni }); return { err: "tls", ip, msg: "certificate has expired" }; }
        if (cert.selfSigned) { tcpFlow(W, h, P, ip, port, "tlsfail", { tls: true, sni }); return { err: "tls", ip, msg: "self-signed certificate" }; }
      }
    }
    const res = serveListener(W, T, l, req || { method: "GET", path: "/" }, sni, port, h, P) || { status: 200, body: "" };
    // path MTU: big answers through a smaller tunnel, with ICMP "fragmentation needed" blocked, never arrive
    const body = String(res.body == null ? "" : res.body);
    const cMtu = (ifUp(h).find(i => i.ip === P.src) || {}).mtu || 1500;
    if (P.pmtu && P.tunnel && P.tunnel.icmpBlocked && Math.min(cMtu, P.dstMtu || 1500) > P.pmtu && body.length + 300 > P.pmtu - 40) {
      tcpFlow(W, h, P, ip, port, "mtu", { req: reqTxt, tls: wantTls, sni }); W.net._last.mtu = true; return { err: "timeout", ip, mtu: true };
    }
    tcpFlow(W, h, P, ip, port, "ok", { req: reqTxt, tls: wantTls, sni, resp: `HTTP/1.1 ${res.status || 200} ${REASON[res.status || 200] || "OK"}\r\nServer: nginx\r\nContent-Length: ${body.length}\r\n\r\n${body}` });
    return Object.assign({ ip }, res);
  }
  E.netConnect = (W, fromHost, ip, port, req, sni) => connectHost(W, H(W, fromHost), ip, port, req, sni || ip);
  function serveListener(W, T, l, req, sni, port, fromHost, P) {
    const svc = l.svc && T.services[l.svc];
    if (l.serve) return l.serve(req, { W, host: T, from: fromHost, sni, port });
    if (svc && svc.handle) return svc.handle(W, T, svc, req, sni, port, fromHost, P);
    return { status: 200, body: "" };
  }
  // curl: -k, --resolve, clearer messages for TLS name mismatch and for a hang after connect (MTU)
  { const base = C.curl; C.curl = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net || ctx.from) return base(a, ctx);
    const args = []; let insecure = false; const resolve = {};
    for (let i = 1; i < a.length; i++) { if (a[i] === "-k" || a[i] === "--insecure") { insecure = true; continue; } if (a[i] === "--resolve") { const [n, , ip] = String(a[++i]).split(":"); resolve[n] = ip; continue; } if (/^-[a-zA-Z]*k[a-zA-Z]*$/.test(a[i]) && !/^-(H|X|o|w|m|d)$/.test(a[i])) { insecure = true; const rest = a[i].replace("k", ""); if (rest !== "-") args.push(rest); continue; } args.push(a[i]); }
    W.net._insecure = insecure; W.net._curlResolve = resolve; W.net._last = null;
    try {
      const r = base(["curl"].concat(args), ctx);
      const L = W.net._last || {}; const v = args.some(x => /^-[a-zA-Z]*v/.test(x));
      if (r && r.err && r.code === 60 && / name$|: name$/.test(r.out)) { const u = E.parseUrl(args.find(x => !x.startsWith("-") && /[.:\/]|localhost/.test(x)) || ""); return Object.assign({}, r, { out: (v ? `*   Trying ${L.ip}:${L.port}...\n* Connected to ${u.host} (${L.ip}) port ${L.port}\n* ALPN: curl offers h2,http/1.1\n* TLSv1.3 (OUT), TLS handshake, Client hello (1):\n* TLSv1.3 (IN), TLS handshake, Server hello (2):\n* TLSv1.3 (IN), TLS handshake, Certificate (11):\n* Server certificate:\n*  subject: CN=${(W.net._lastCert || {}).cn}\n*  subjectAltName does not match hostname ${u.host}\n` : "") + `curl: (60) SSL: no alternative certificate subject name matches target host name '${u.host}'\nMore details here: https://curl.se/docs/sslcerts.html\n\ncurl failed to verify the legitimacy of the server and therefore could not\nestablish a secure connection to it. To learn more about this situation and\nhow to fix it, please visit the webpage mentioned above.` }); }
      if (r && r.err && r.code === 28 && L.mtu) { const u = E.parseUrl(args.find(x => !x.startsWith("-") && /[.:\/]|localhost/.test(x)) || ""); return Object.assign({}, r, { out: (v ? `*   Trying ${L.ip}:${L.port}...\n* Connected to ${u.host} (${L.ip}) port ${L.port}\n> GET ${u.path} HTTP/1.1\n> Host: ${u.host}\n>\n* Request completely sent off\n` : "") + `curl: (28) Operation timed out after 10002 milliseconds with 0 bytes received` }); }
      if (r && r.err && r.code === 7 && L.verdict === "noroute") return Object.assign({}, r, { out: String(r.out).replace(/after \d+ ms: .*$/, "after 0 ms: Could not connect to server").replace("No route to host", "Network is unreachable") });
      return r;
    } finally { W.net._insecure = false; W.net._curlResolve = null; }
  }; }

  // ---------------- sed: also /pattern/d (delete matching lines), wrapping the core s/// sed ----------------
  { const base = C.sed; C.sed = (a, ctx) => {
    const { _, f } = E.flags(a.slice(1), ["e"]); const expr = f.e || _[0], file = f.e ? _[0] : _[1];
    const m = String(expr || "").match(/^\/(.*)\/d$/);
    if (!m) return base(a, ctx);
    let re; try { re = new RegExp(m[1]); } catch (e) { return err("sed: -e expression #1, char 0: unterminated address regex"); }
    const src = file ? E.read(ctx.W, file) : ctx.stdin;
    if (src == null) return err(`sed: can't read ${file}: No such file or directory`, 2);
    const res = String(src).split("\n").filter(l => !re.test(l)).join("\n");
    if (f.i) { const r = E.writeFile(ctx, file, res, ctx.sudo); return r || ""; }
    return res.replace(/\n$/, "");
  }; }

  // ---------------- nc (netcat) ----------------
  C.nc = C.ncat = C.netcat = (a, ctx) => {
    const W = ctx.W, h = E.host(W); const { _, f } = E.flags(a.slice(1), ["w"]);
    const host = _[0], port = +_[1]; if (!host || !port) return err("usage: nc [-zv] [-w timeout] host port");
    const from = E.from(ctx); const r = E.resolve(W, from, host);
    if (r.err) return err(`nc: getaddrinfo for host "${host}" port ${port}: ${r.err === "timeout" ? "Temporary failure in name resolution" : "Name or service not known"}`);
    if (from.kind !== "host" || !h.net) { const c = E.connect(W, from, host, port, { method: "GET", path: "/" }); return c.err ? err(`nc: ${host} (${r.ip}:${port}): ${c.err === "refused" ? "Connection refused" : "Operation timed out"}`) : (f.v || f.z ? `${host} (${r.ip}:${port}) open` : ""); }
    const res = connectHost(W, h, r.ip, port, null, host);
    const svc = SVCNAMES[port] ? `[tcp/${SVCNAMES[port]}]` : "[tcp/*]";
    if (res.err === "timeout") { ctx.session.tick(+(f.w || 10)); return err(`nc: connect to ${host} port ${port} (tcp) timed out: Operation now in progress`); }
    if (res.err === "refused") return err(`nc: connect to ${host} port ${port} (tcp) failed: Connection refused`);
    if (res.err === "unreach") return err(`nc: connect to ${host} port ${port} (tcp) failed: ${res.msg || "No route to host"}`);
    return f.v || f.z ? `Connection to ${host} ${r.ip === host ? "" : "(" + r.ip + ") "}${port} port ${svc} succeeded!`.replace("  ", " ") : "";
  };

  // ---------------- services: systemd units, nginx, apps ----------------
  const pidOf = (W) => (W.net.pidSeq += 7 + Math.floor(W.rand() * 30));
  const jt = (W) => { const d = E.wall(W); const mon = d.toUTCString().slice(8, 11); return `${mon} ${String(d.getUTCDate()).padStart(2, " ")} ${d.toISOString().slice(11, 19)}`; };
  function journal(W, h, unit, proc, msg) { h.journal.push({ t: W.now, unit, line: `${jt(W)} ${h.name} ${proc}: ${msg}` }); if (h.journal.length > 500) h.journal.splice(0, 100); }
  E.netService = function (W, hostName, name, def) {
    const h = W.hosts[hostName]; const svc = Object.assign({ name, kind: def.kind || "generic", active: false, enabled: true, logs: [] }, def);
    h.services[name] = svc;
    if (svc.kind === "nginx") { svc.desc = svc.desc || "A high performance web server and a reverse proxy server"; svc.proc = "nginx"; svc.unitPath = "/usr/lib/systemd/system/nginx.service"; svc.handle = nginxServe; svc.certFor = nginxCert; }
    if (svc.kind === "sshd") { svc.desc = "OpenBSD Secure Shell server"; svc.proc = "sshd"; svc.unitPath = "/usr/lib/systemd/system/ssh.service"; svc.listenDef = [{ port: 22, bind: "0.0.0.0" }]; }
    if (svc.kind === "app") { svc.proc = svc.proc || name; svc.unitPath = "/etc/systemd/system/" + name + ".service"; svc.handle = svc.handle || appServe; }
    if (!svc.unitPath) svc.unitPath = "/etc/systemd/system/" + name + ".service";
    if (def.active !== false) { const r = startSvc(W, h, svc, true); if (r.err && typeof console !== "undefined") console.error("lab setup: service " + name + " failed: " + r.err); }
    return svc;
  };
  function svcListens(W, h, svc) {
    if (svc.kind === "sshd") return { listens: svc.listenDef };
    if (svc.kind === "nginx") { const c = nginxLoad(W, h); if (c.err) return { err: c.err }; svc.pending = c; return { listens: c.listens }; }
    if (svc.kind === "app") { const env = E.parseEnvFile ? E.parseEnvFile(E.read(W, svc.envFile, h) || "") : {}; svc.env = env; const bind = env[svc.bindKey || "BIND_ADDR"] || svc.defaultBind || "127.0.0.1"; const port = +(env[svc.portKey || "PORT"] || svc.port); if (svc.requireEnv) { const miss = svc.requireEnv.find(k => !env[k]); if (miss) return { err: `Error: environment variable ${miss} is required`, crash: true }; } return { listens: [{ port, bind }] }; }
    return { listens: svc.listen || [] };
  }
  function relisten(h) {
    h.net.listen = (h.net.static || []).slice();
    Object.values(h.services).forEach(s => { if (s.active) (s.listens || []).forEach(l => h.net.listen.push(Object.assign({ proc: s.proc, pid: s.pid, svc: s.name, up: true }, l))); });
    h.net.listen.sort((a, b) => a.port - b.port);
  }
  E.relisten = relisten;
  function startSvc(W, h, svc, quiet) {
    const r = svcListens(W, h, svc);
    const unit = svc.name + ".service";
    if (!quiet) journal(W, h, unit, "systemd[1]", `Starting ${unit} - ${svc.desc || svc.name}...`);
    if (r.err) { svc.active = false; svc.failed = true; svc.since = W.now; (r.err.split("\n")).forEach(l => journal(W, h, unit, `${svc.proc}[${pidOf(W)}]`, l)); journal(W, h, unit, "systemd[1]", `${unit}: Control process exited, code=exited, status=1/FAILURE`); journal(W, h, unit, "systemd[1]", `${unit}: Failed with result 'exit-code'.`); journal(W, h, unit, "systemd[1]", `Failed to start ${unit} - ${svc.desc || svc.name}.`); relisten(h); return { err: r.err }; }
    // address already in use?
    for (const l of r.listens) { const other = (h.net.listen || []).find(x => x.svc !== svc.name && +x.port === +l.port && (x.bind === "0.0.0.0" || l.bind === "0.0.0.0" || x.bind === l.bind)); if (other) { const m = svc.kind === "nginx" ? `[emerg] bind() to ${l.bind}:${l.port} failed (98: Address already in use)` : `Error: listen EADDRINUSE: address already in use ${l.bind}:${l.port}`; svc.active = false; svc.failed = true; svc.since = W.now; journal(W, h, unit, `${svc.proc}[${pidOf(W)}]`, m); journal(W, h, unit, "systemd[1]", `${unit}: Failed with result 'exit-code'.`); journal(W, h, unit, "systemd[1]", `Failed to start ${unit} - ${svc.desc || svc.name}.`); relisten(h); return { err: (svc.kind === "nginx" ? "nginx: " : "") + m }; } }
    svc.active = true; svc.failed = false; svc.since = W.now; svc.pid = pidOf(W); svc.listens = r.listens; if (svc.pending) { svc.conf = svc.pending; svc.pending = null; }
    if (svc.kind === "app") (svc.startLogs || [`listening on http://${r.listens[0].bind}:${r.listens[0].port}`]).forEach(l => journal(W, h, unit, `${svc.proc}[${svc.pid}]`, String(l).replace("$BIND", r.listens[0].bind).replace("$PORT", r.listens[0].port)));
    if (!quiet) journal(W, h, unit, "systemd[1]", `Started ${unit} - ${svc.desc || svc.name}.`);
    relisten(h); return {};
  }
  function stopSvc(W, h, svc) { const unit = svc.name + ".service"; journal(W, h, unit, "systemd[1]", `Stopping ${unit} - ${svc.desc || svc.name}...`); svc.active = false; svc.failed = false; svc.since = W.now; journal(W, h, unit, "systemd[1]", `${unit}: Deactivated successfully.`); journal(W, h, unit, "systemd[1]", `Stopped ${unit} - ${svc.desc || svc.name}.`); relisten(h); }
  function reloadSvc(W, h, svc) {
    const unit = svc.name + ".service";
    journal(W, h, unit, "systemd[1]", `Reloading ${unit} - ${svc.desc || svc.name}...`);
    const r = svcListens(W, h, svc);
    if (r.err) { r.err.split("\n").forEach(l => journal(W, h, unit, `nginx[${pidOf(W)}]`, l)); journal(W, h, unit, "systemd[1]", `${unit}: Control process exited, code=exited, status=1/FAILURE`); journal(W, h, unit, "systemd[1]", `Reload failed for ${unit} - ${svc.desc || svc.name}.`); return { err: r.err }; }
    const old = svc.listens; svc.listens = r.listens; svc.conf = svc.pending; svc.pending = null;
    for (const l of r.listens) { const other = (h.net.listen || []).find(x => x.svc !== svc.name && +x.port === +l.port && (x.bind === "0.0.0.0" || l.bind === "0.0.0.0" || x.bind === l.bind)); if (other) { svc.listens = old; journal(W, h, unit, `nginx[${svc.pid}]`, `[emerg] bind() to ${l.bind}:${l.port} failed (98: Address already in use)`); return { err: `nginx: [emerg] bind() to ${l.bind}:${l.port} failed (98: Address already in use)` }; } }
    journal(W, h, unit, `nginx[${svc.pid}]`, `[notice] signal process started`); journal(W, h, unit, "systemd[1]", `Reloaded ${unit} - ${svc.desc || svc.name}.`);
    relisten(h); return {};
  }
  function appServe(W, T, svc, req) {
    if (svc.serve) return svc.serve(req, svc.env || {}, { W, host: T });
    const body = (svc.paths || {})[req.path || "/"];
    return body == null ? { status: 404, body: '{"error":"not found"}' } : { status: 200, body: typeof body === "function" ? body(svc.env || {}) : body };
  }

  // nginx: parse /etc/nginx/conf.d/*.conf and /etc/nginx/sites-enabled/*
  const NGX = ["listen", "server_name", "ssl_certificate", "ssl_certificate_key", "root", "index", "return", "proxy_pass", "proxy_set_header", "access_log", "error_log", "add_header", "client_max_body_size", "include", "ssl_protocols", "location", "server", "proxy_read_timeout", "try_files", "http2"];
  function nginxFiles(W, h) { return E.walk(W, "/etc/nginx", h).filter(p => /^\/etc\/nginx\/(conf\.d\/[^/]+\.conf|sites-enabled\/[^/]+)$/.test(p)); }
  function nginxParse(text, file) {
    const toks = []; String(text).split("\n").forEach((line, i) => { const s = line.replace(/#.*/, ""); const re = /"[^"]*"|'[^']*'|[{};]|[^\s{};]+/g; let m; while ((m = re.exec(s))) toks.push({ v: m[0], line: i + 1 }); });
    const servers = []; const stack = []; let cur = []; let curLine = 0;
    const e = (msg, line) => ({ err: `nginx: [emerg] ${msg} in ${file}:${line}` });
    for (const t of toks) {
      if (t.v === ";") { if (!cur.length) continue; const [d, ...args] = cur.map(x => x.v); if (!NGX.includes(d)) return e(`unknown directive "${d}"`, cur[0].line); const blk = stack[stack.length - 1]; if (!blk) return e(`"${d}" directive is not allowed here`, cur[0].line); if (d === "listen" && args.slice(1).some(x => !/^(ssl|http2|default_server|reuseport|ipv6only=\w+|backlog=\d+)$/.test(x))) return e(`invalid parameter "${args.find((x, i) => i > 0 && !/^(ssl|http2|default_server|reuseport)$/.test(x))}"`, cur[0].line); blk.dirs.push({ d, args: args.map(x => x.replace(/^["']|["']$/g, "")), line: cur[0].line }); cur = []; continue; }
      if (t.v === "{") { const [d, ...args] = cur.map(x => x.v); if (d !== "server" && d !== "location" && d !== "http" && d !== "upstream") return e(`unknown directive "${d}"`, (cur[0] || t).line); const blk = { type: d, args, dirs: [], kids: [], line: t.line }; if (stack.length) stack[stack.length - 1].kids.push(blk); if (d === "server") servers.push(blk); stack.push(blk); cur = []; continue; }
      if (t.v === "}") { if (cur.length) return e(`unexpected "}"`, t.line); if (!stack.length) return e(`unexpected "}"`, t.line); stack.pop(); continue; }
      cur.push(t);
    }
    if (cur.length || stack.length) return { err: `nginx: [emerg] unexpected end of file, expecting "${cur.length ? ";\" or \"}" : "}"}" in ${file}:${String(text).split("\n").length}` };
    return { servers: servers.map(s => {
      const get = (d) => s.dirs.filter(x => x.d === d);
      const listens = get("listen").map(x => { const a = x.args[0]; const m = String(a).match(/^(?:([\d.]+|\*|localhost):)?(\d+)$/); return { bind: m && m[1] && m[1] !== "*" ? (m[1] === "localhost" ? "127.0.0.1" : m[1]) : "0.0.0.0", port: m ? +m[2] : 80, ssl: x.args.includes("ssl"), line: x.line }; });
      return { file, listens: listens.length ? listens : [{ bind: "0.0.0.0", port: 80 }], names: get("server_name").flatMap(x => x.args), cert: (get("ssl_certificate")[0] || {}).args, key: (get("ssl_certificate_key")[0] || {}).args, root: ((get("root")[0] || {}).args || [])[0], ret: (get("return")[0] || {}).args, proxy: ((get("proxy_pass")[0] || {}).args || [])[0],
        locations: s.kids.filter(k => k.type === "location").map(k => ({ path: k.args[k.args.length - 1], ret: ((k.dirs.find(x => x.d === "return")) || {}).args, proxy: ((k.dirs.find(x => x.d === "proxy_pass")) || {}).args, root: ((k.dirs.find(x => x.d === "root")) || {}).args })) };
    }) };
  }
  function nginxLoad(W, h) {
    const all = [];
    for (const f of nginxFiles(W, h)) { const r = nginxParse(E.read(W, f, h), f); if (r.err) return { err: r.err }; all.push(...r.servers); }
    for (const s of all) { if (s.cert) { const p = s.cert[0]; if (E.read(W, p, h) == null) return { err: `nginx: [emerg] cannot load certificate "${p}": BIO_new_file() failed (SSL: error:80000002:system library::No such file or directory:calling fopen(${p}, r) error:10000080:BIO routines::no such file)` }; } if (s.listens.some(l => l.ssl) && !s.cert) return { err: `nginx: [emerg] no "ssl_certificate" is defined for the "listen ... ssl" directive in ${s.file}:${s.listens.find(l => l.ssl).line}` }; }
    const listens = []; all.forEach(s => s.listens.forEach(l => { if (!listens.some(x => x.port === l.port && x.bind === l.bind)) listens.push({ port: l.port, bind: l.bind, ssl: l.ssl }); }));
    return { servers: all, listens };
  }
  function nginxPick(W, T, svc, port, sni) { const ss = ((svc.conf || {}).servers || []).filter(s => s.listens.some(l => l.port === port)); return ss.find(s => (s.names || []).some(n => nameMatch(n, sni || ""))) || ss[0]; }
  function nginxCert(T, port, sni, W) { const svc = Object.values(T.services).find(s => s.kind === "nginx"); const s = svc && nginxPick(W, T, svc, port, sni); if (!s || !s.cert) return null; return parseCert(T.fs[s.cert[0]]); }
  const NGXV = "nginx/1.24.0 (Ubuntu)";
  const errPage = (code, txt) => `<html>\r\n<head><title>${code} ${txt}</title></head>\r\n<body>\r\n<center><h1>${code} ${txt}</h1></center>\r\n<hr><center>${NGXV}</center>\r\n</body>\r\n</html>`;
  function nginxServe(W, T, svc, req, sni, port, fromHost) {
    const s = nginxPick(W, T, svc, port, sni); if (!s) return { status: 404, body: errPage(404, "Not Found") };
    const path = req.path || "/";
    const loc = (s.locations || []).filter(l => path.startsWith(l.path)).sort((a, b) => b.path.length - a.path.length)[0] || {};
    const ret = loc.ret || s.ret, proxy = (loc.proxy || [])[0] || s.proxy, rootDir = ((loc.root || [])[0]) || s.root;
    const log = (st, n) => { const p = "/var/log/nginx/access.log"; T.fs[p] = (T.fs[p] || "") + `${fromHost && fromHost !== T ? (myIps(fromHost).find(x => x !== "127.0.0.1") || "-") : "127.0.0.1"} - - [18/Dec/2026:${E.wall(W).toISOString().slice(11, 19)} +0000] "${req.method || "GET"} ${path} HTTP/1.1" ${st} ${n} "-" "curl/8.11.1"\n`; };
    if (ret) { const code = +ret[0]; const body = (ret[1] || "").replace(/\\n/g, "\n"); log(code, body.length); if (code >= 300 && code < 400) return { status: code, body: errPage(code, code === 301 ? "Moved Permanently" : "Found"), headers: { location: ret[1] } }; return { status: code, body }; }
    if (proxy) {
      const u = E.parseUrl(proxy); const ip = isIp(u.host) ? u.host : (resolveHost(W, T, u.host).ip || "0.0.0.0");
      const r = connectHost(W, T, ip, u.port, { method: req.method, path, scheme: "http" }, u.host);
      if (r.err) { const p = "/var/log/nginx/error.log"; T.fs[p] = (T.fs[p] || "") + `${E.wall(W).toISOString().slice(0, 19).replace(/-/g, "/").replace("T", " ")} [error] ${svc.pid + 1}#${svc.pid + 1}: *1 connect() failed (111: Connection refused) while connecting to upstream, client: ${(fromHost && myIps(fromHost)[1]) || "127.0.0.1"}, server: ${(s.names || [])[0] || "_"}, request: "GET ${path} HTTP/1.1", upstream: "${proxy.replace(/\/$/, "")}${path}", host: "${sni}"\n`; log(502, 166); return { status: 502, body: errPage(502, "Bad Gateway") }; }
      log(r.status || 200, String(r.body || "").length); return r;
    }
    if (rootDir) { const f = rootDir.replace(/\/$/, "") + (path.endsWith("/") ? path + "index.html" : path); const c = E.read(W, f, T); log(c == null ? 404 : 200, (c || "").length); return c == null ? { status: 404, body: errPage(404, "Not Found") } : { status: 200, body: c }; }
    return { status: 200, body: "" };
  }

  // ---------------- systemctl / journalctl / nginx ----------------
  const isRoot = (ctx) => E.host(ctx.W).user === "root" || ctx.sudo;
  const unitName = (s) => String(s || "").replace(/\.service$/, "");
  function statusText(W, h, svc) {
    const d = E.wall(W, svc.since || 0), now = W.now - (svc.since || 0);
    const since = `${d.toUTCString().slice(0, 3)} ${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} UTC; ${E.age(now).replace(/(\d+)m(\d+)s/, "$1min $2s").replace(/^(\d+)s$/, "$1s").replace(/^(\d+)m$/, "$1min")} ago`;
    const state = svc.active ? `active (running) since ${since}` : svc.failed ? `failed (Result: exit-code) since ${since}` : `inactive (dead) since ${since}`;
    const L = [`${svc.active ? "●" : svc.failed ? "×" : "○"} ${svc.name}.service - ${svc.desc || svc.name}`, `     Loaded: loaded (${svc.unitPath}; ${svc.enabled ? "enabled" : "disabled"}; preset: enabled)`, `     Active: ${state}`];
    if (svc.kind === "nginx") L.push("       Docs: man:nginx(8)");
    if (svc.active) {
      L.push(`   Main PID: ${svc.pid} (${svc.proc})`, `      Tasks: ${svc.kind === "nginx" ? 3 : 1} (limit: 2275)`, `     Memory: ${svc.kind === "nginx" ? "4.1M" : svc.kind === "sshd" ? "2.3M" : "38.6M"} (peak: ${svc.kind === "nginx" ? "4.6M" : "41.2M"})`, `        CPU: 41ms`, `     CGroup: /system.slice/${svc.name}.service`);
      if (svc.kind === "nginx") L.push(`             ├─${svc.pid} "nginx: master process /usr/sbin/nginx -g daemon on; master_process on;"`, `             └─${svc.pid + 1} "nginx: worker process"`);
      else if (svc.kind === "sshd") L.push(`             └─${svc.pid} "sshd: /usr/sbin/sshd -D [listener] 0 of 10-100 startups"`);
      else L.push(`             └─${svc.pid} ${svc.cmdline || "/usr/local/bin/" + svc.proc}`);
    }
    const j = h.journal.filter(x => x.unit === svc.name + ".service").slice(-8).map(x => x.line);
    if (j.length) L.push("", ...j);
    return L.join("\n");
  }
  C.systemctl = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.services) return err("System has not been booted with systemd as init system (PID 1). Can't operate.");
    const args = a.slice(1).filter(x => !x.startsWith("-")), verb = args[0], names = args.slice(1).map(unitName);
    if (!verb || verb === "list-units") return "  UNIT" + " ".repeat(22) + "LOAD   ACTIVE SUB     DESCRIPTION\n" + Object.values(h.services).map(s => `  ${E.pad(s.name + ".service", 26)}loaded ${E.pad(s.active ? "active" : s.failed ? "failed" : "inactive", 7)}${E.pad(s.active ? "running" : s.failed ? "failed" : "dead", 8)}${s.desc || s.name}`).join("\n");
    if (verb === "daemon-reload") return isRoot(ctx) ? "" : err("Failed to reload daemon: Interactive authentication required.");
    const svcs = names.map(n => h.services[n]);
    const missing = names.find(n => !h.services[n]);
    if (verb === "status") { if (missing) return err(`Unit ${missing}.service could not be found.`, 4); return svcs.map(s => statusText(W, h, s)).join("\n\n") + (svcs.some(s => !s.active) ? "" : ""); }
    if (verb === "is-active") return svcs.map(s => s ? (s.active ? "active" : s.failed ? "failed" : "inactive") : "inactive").join("\n");
    if (verb === "is-enabled") return svcs.map(s => s ? (s.enabled ? "enabled" : "disabled") : "not-found").join("\n");
    if (!["start", "stop", "restart", "reload", "enable", "disable", "reload-or-restart"].includes(verb)) return err(`Unknown command verb '${verb}'.`);
    if (missing) return err(`Failed to ${verb} ${missing}.service: Unit ${missing}.service not found.`, 5);
    if (!isRoot(ctx)) return err(`Failed to ${verb} ${names[0]}.service: Interactive authentication required.\nSee system logs and 'systemctl status ${names[0]}.service' for details.`);
    const out = [];
    for (const s of svcs) {
      if (verb === "enable" || verb === "disable") { s.enabled = verb === "enable"; continue; }
      if (verb === "stop") { stopSvc(W, h, s); continue; }
      if (verb === "start" && s.active) continue;
      if (verb === "reload" || (verb === "reload-or-restart" && s.active)) { if (!s.active) return err(`${s.name}.service is not active, cannot reload.`); if (s.kind !== "nginx") return err(`Failed to reload ${s.name}.service: Job type reload is not applicable for unit ${s.name}.service.`); const r = reloadSvc(W, h, s); if (r.err) return err(`Job for ${s.name}.service failed because the control process exited with error code.\nSee "systemctl status ${s.name}.service" and "journalctl -xeu ${s.name}.service" for details.`); continue; }
      if (verb === "restart" || verb === "reload-or-restart") { if (s.active) { s.active = false; relisten(h); journal(W, h, s.name + ".service", "systemd[1]", `Stopping ${s.name}.service - ${s.desc || s.name}...`); journal(W, h, s.name + ".service", "systemd[1]", `Stopped ${s.name}.service - ${s.desc || s.name}.`); } }
      const r = startSvc(W, h, s);
      if (r.err) out.push(`Job for ${s.name}.service failed because the control process exited with error code.\nSee "systemctl status ${s.name}.service" and "journalctl -xeu ${s.name}.service" for details.`);
    }
    return out.length ? err(out.join("\n")) : "";
  };
  C.service = (a, ctx) => C.systemctl(["systemctl", a[2], a[1]], ctx);
  C.journalctl = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.journal) return err("No journal files were found.");
    const { f } = E.flags(a.slice(1), ["u", "n", "unit", "since"]); const u = f.u || f.unit; const n = f.n ? +f.n : (f.e || a.includes("-xeu") ? 30 : 200);
    let un = u; if (!un) { const x = a.find(z => /^-x?eu$/.test(z)); if (x) un = a[a.indexOf(x) + 1]; }
    const lines = h.journal.filter(x => !un || x.unit === unitName(un) + ".service").map(x => x.line);
    if (!lines.length) return "-- No entries --";
    return lines.slice(-n).join("\n") + (f.f ? "\n" + tx(ctx)("(following: in a real terminal this waits for new lines until Ctrl+C)", "(follow: בטרמינל אמיתי זה מחכה לשורות חדשות עד Ctrl+C)") : "");
  };
  C.nginx = (a, ctx) => {
    const W = ctx.W, h = E.host(W); const svc = h.services && Object.values(h.services).find(s => s.kind === "nginx");
    if (!svc) return err("nginx: command not found", 127);
    const root = isRoot(ctx);
    if (a.includes("-v")) return "nginx version: " + NGXV;
    if (a.includes("-t") || a.includes("-T")) {
      const pre = root ? [] : [`nginx: [alert] could not open error log file: open() "/var/log/nginx/error.log" failed (13: Permission denied)`];
      const c = nginxLoad(W, h);
      if (c.err) return err(pre.concat(c.err, "nginx: configuration file /etc/nginx/nginx.conf test failed").join("\n"));
      const ok = pre.concat("nginx: the configuration file /etc/nginx/nginx.conf syntax is ok", root ? "nginx: configuration file /etc/nginx/nginx.conf test is successful" : `${E.wall(W).toISOString().slice(0, 19).replace(/-/g, "/").replace("T", " ")} [emerg] 1234#1234: open() "/run/nginx.pid" failed (13: Permission denied)\nnginx: configuration file /etc/nginx/nginx.conf test failed`);
      if (a.includes("-T")) return ok.concat(nginxFiles(W, h).map(p => `# configuration file ${p}:\n${E.read(W, p, h)}`)).join("\n");
      return root ? ok.join("\n") : err(ok.join("\n"));
    }
    const si = a.indexOf("-s");
    if (si >= 0) {
      const sig = a[si + 1];
      if (!root) return err(`nginx: [alert] kill(${svc.pid}, 1) failed (1: Operation not permitted)`);
      if (!svc.active) return err(`nginx: [error] open() "/run/nginx.pid" failed (2: No such file or directory)`);
      if (sig === "reload") { const r = reloadSvc(W, h, svc); return r.err ? err(r.err) : `${E.wall(W).toISOString().slice(0, 19).replace(/-/g, "/").replace("T", " ")} [notice] ${pidOf(W)}#${W.net.pidSeq}: signal process started`; }
      if (sig === "stop" || sig === "quit") { stopSvc(W, h, svc); return ""; }
      return err(`nginx: invalid option: "-s ${sig}"`);
    }
    return err("nginx: [emerg] bind() to 0.0.0.0:80 failed (98: Address already in use)   (nginx is already running: use systemctl restart nginx, or nginx -s reload)");
  };

  // ---------------- ip ----------------
  function ipAddr(h, dev, brief, four) {
    const list = h.net.ifaces.filter(i => !dev || i.name === dev);
    if (dev && !list.length) return err(`Device "${dev}" does not exist.`);
    if (brief) return list.map(i => `${E.pad(i.name, 16)}${E.pad(i.name === "lo" ? "UNKNOWN" : i.up ? "UP" : "DOWN", 14)}${i.ip}/${i.prefix}`).join("\n");
    return list.map((i, k) => {
      const idx = h.net.ifaces.indexOf(i) + 1; const lo = i.name === "lo";
      const flags = lo ? "<LOOPBACK,UP,LOWER_UP>" : i.up ? "<BROADCAST,MULTICAST,UP,LOWER_UP>" : "<BROADCAST,MULTICAST>";
      const L = [`${idx}: ${i.name}: ${flags} mtu ${i.mtu} qdisc ${lo ? "noqueue" : "mq"} state ${lo ? "UNKNOWN" : i.up ? "UP" : "DOWN"} group default qlen 1000`, `    link/${lo ? "loopback" : "ether"} ${i.mac} brd ${lo ? "00:00:00:00:00:00" : "ff:ff:ff:ff:ff:ff"}`];
      if (i.up || lo) { const bc = lo ? "" : ` brd ${n2ip(ip2n(netAddr(i.ip, i.prefix)) + Math.pow(2, 32 - i.prefix) - 1)}`; L.push(`    inet ${i.ip}/${i.prefix}${bc} scope ${lo ? "host" : "global"}${lo ? "" : " dynamic"} ${i.name}`, `       valid_lft ${lo ? "forever" : "3411sec"} preferred_lft ${lo ? "forever" : "3411sec"}`); if (!four && !lo) L.push(`    inet6 fe80::${E.hex(i.mac, 4)}:${E.hex(i.mac + "x", 4)}/64 scope link`, `       valid_lft forever preferred_lft forever`); }
      return L.join("\n");
    }).join("\n");
  }
  function routeLine(h, r) { if (r.dst === "default") return `default via ${r.via} dev ${r.dev} proto ${r.proto || "static"}${r.proto === "dhcp" ? ` src ${r.src} metric ${r.metric || 100}` : ""}${r.mtu ? " mtu " + r.mtu : ""}`; return `${r.dst}${r.via ? " via " + r.via : ""} dev ${r.dev} proto ${r.proto || "static"}${r.proto === "kernel" ? ` scope link src ${r.src}` : ""}${r.proto === "dhcp" ? ` scope link src ${r.src} metric ${r.metric || 100}` : ""}`; }
  C.ip = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("ip: this host's network is not simulated in this lab");
    let args = a.slice(1); const brief = args.includes("-br") || args.includes("-brief"); const four = args.includes("-4"); args = args.filter(x => !/^-(br|brief|4|6|c|color|s)$/.test(x));
    const obj = args[0] || "", rest = args.slice(1);
    const need = () => isRoot(ctx) ? null : err("RTNETLINK answers: Operation not permitted", 2);
    if (/^a(d(dr?(ess)?)?)?$/.test(obj)) { const dv = rest[0] === "show" ? (rest[1] === "dev" ? rest[2] : rest[1]) : rest[0] === "dev" ? rest[1] : null; return ipAddr(h, dv, brief, four); }
    if (/^r(o(u(te?)?)?)?$/.test(obj)) {
      const sub = rest[0] || "show";
      const up = new Set(ifUp(h).map(i => i.name));
      if (sub === "show" || sub === "list" || sub === "ls") return h.net.routes.filter(r => up.has(r.dev)).map(r => routeLine(h, r)).join("\n");
      if (sub === "get") { const ip = rest[1]; if (!isIp(ip)) return err(`Error: any valid prefix is expected rather than "${ip}".`); const r = routeLookup(h, ip); if (!r) return err("RTNETLINK answers: Network is unreachable", 2); if (r.local) return `local ${ip} dev lo table local src ${r.src} uid 1000 \n    cache <local> `; return `${ip} ${r.via ? "via " + r.via + " " : ""}dev ${r.dev} src ${r.src} uid 1000 \n    cache `; }
      if (["add", "del", "delete", "replace", "change"].includes(sub)) {
        const e1 = need(); if (e1) return e1;
        let dst = rest[1]; if (!dst) return err("Error: argument is wrong.");
        if (dst !== "default" && !dst.includes("/") && isIp(dst)) dst += "/32";
        if (dst === "0.0.0.0/0") dst = "default";
        const g = (k) => { const i = rest.indexOf(k); return i >= 0 ? rest[i + 1] : null; };
        const via = g("via"); let dev = g("dev"); const metric = g("metric");
        if (sub === "del" || sub === "delete") { const i = h.net.routes.findIndex(r => r.dst === dst && (!via || r.via === via) && (!dev || r.dev === dev)); if (i < 0) return err("RTNETLINK answers: No such process", 2); h.net.routes.splice(i, 1); return ""; }
        if (via) { const ifc = ifUp(h).find(i => i.name !== "lo" && inCidr(via, i.cidr) && (!dev || i.name === dev)); if (!ifc) return err("Error: Nexthop has invalid gateway.", 2); dev = dev || ifc.name; }
        if (!dev) return err("Error: Device for nexthop is not up.", 2);
        if (!h.net.ifaces.find(i => i.name === dev)) return err(`Cannot find device "${dev}"`);
        const ex = h.net.routes.findIndex(r => r.dst === dst && (metric == null || +(r.metric || 0) === +metric));
        if (ex >= 0 && sub === "add") return err("RTNETLINK answers: File exists", 2);
        const nr = { dst, via, dev, proto: "static", metric: metric ? +metric : undefined, added: W.now }; if (ex >= 0) h.net.routes[ex] = nr; else h.net.routes.push(nr);
        return "";
      }
      if (sub === "flush") { const e1 = need(); if (e1) return e1; h.net.routes = h.net.routes.filter(r => r.proto === "kernel"); return ""; }
      return err(`Command "${sub}" is unknown, try "ip route help".`);
    }
    if (/^l(i(nk?)?)?$/.test(obj)) {
      if (!rest.length || rest[0] === "show") { const dv = rest[0] === "show" ? (rest[1] === "dev" ? rest[2] : rest[1]) : null; return h.net.ifaces.filter(i => !dv || i.name === dv).map(i => { const idx = h.net.ifaces.indexOf(i) + 1, lo = i.name === "lo"; return `${idx}: ${i.name}: ${lo ? "<LOOPBACK,UP,LOWER_UP>" : i.up ? "<BROADCAST,MULTICAST,UP,LOWER_UP>" : "<BROADCAST,MULTICAST>"} mtu ${i.mtu} qdisc ${lo ? "noqueue" : "mq"} state ${lo ? "UNKNOWN" : i.up ? "UP" : "DOWN"} mode DEFAULT group default qlen 1000\n    link/${lo ? "loopback" : "ether"} ${i.mac} brd ${lo ? "00:00:00:00:00:00" : "ff:ff:ff:ff:ff:ff"}`; }).join("\n"); }
      if (rest[0] === "set") {
        const e1 = need(); if (e1) return e1;
        const r2 = rest.slice(1).filter(x => x !== "dev"); const ifc = h.net.ifaces.find(i => i.name === r2[0]); if (!ifc) return err(`Cannot find device "${r2[0]}"`);
        if (r2.includes("up")) ifc.up = true; if (r2.includes("down")) ifc.up = false;
        const mi = r2.indexOf("mtu"); if (mi >= 0) { const m = +r2[mi + 1]; if (!(m >= 68 && m <= 9001)) return err(`Error: mtu greater than device maximum.`, 2); ifc.mtu = m; }
        return "";
      }
    }
    if (/^n(e(i(gh?)?)?)?$/.test(obj)) { const gws = [...new Set(h.net.routes.filter(r => r.via).map(r => r.via))]; return gws.map(g => `${g} dev ${routeLookup(h, g) ? routeLookup(h, g).dev : "eth0"} lladdr 02:${E.hex(g, 10).match(/../g).join(":")} ${W.net.routers[g] && W.net.routers[g].up === false ? "FAILED" : "REACHABLE"}`).join("\n"); }
    return err(`Object "${obj}" is unknown, try "ip help".`);
  };
  C.ifconfig = (a, ctx) => { const h = E.host(ctx.W); if (!h.net) return err("ifconfig: command not found", 127); return err("Command 'ifconfig' not found, but can be installed with:\nsudo apt install net-tools\n(ifconfig is deprecated: use ip addr)", 127); };
  C.route = (a, ctx) => C.ip(["ip", "route"], ctx);

  // ---------------- ss / netstat ----------------
  C.ss = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("ss: not available in this lab");
    const fl = a.slice(1).join("").replace(/-/g, ""), proc = fl.includes("p"), listening = fl.includes("l");
    if (!listening) return "State  Recv-Q Send-Q   Local Address:Port    Peer Address:Port Process";
    const root = isRoot(ctx);
    const rows = (h.net.listen || []).filter(l => l.up !== false).map(l => { const local = `${l.bind === "0.0.0.0" ? "0.0.0.0" : l.bind}:${l.port}`; return `LISTEN ${E.pad(0, 6)} ${E.pad(l.proc === "nginx" ? 511 : 4096, 6)} ${local.padStart(20)} ${"0.0.0.0:*".padStart(20)}    ${proc && root ? `users:(("${l.proc}",pid=${l.pid || 1},fd=${l.proc === "nginx" ? 6 : 3}))` : ""}`.replace(/\s+$/, ""); });
    const out = ["State  Recv-Q Send-Q        Local Address:Port          Peer Address:Port Process"].concat(rows).join("\n");
    return proc && !root ? out + "\n" + tx(ctx)("(the Process column is empty: without sudo, ss can't see other users' processes)", "(עמודת Process ריקה: בלי sudo, ss לא רואה תהליכים של משתמשים אחרים)") : out;
  };
  C.netstat = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("netstat: command not found", 127);
    const root = isRoot(ctx), p = a.slice(1).join("").includes("p");
    return ["Active Internet connections (only servers)", "Proto Recv-Q Send-Q Local Address           Foreign Address         State       PID/Program name"].concat((h.net.listen || []).map(l => `tcp        0      0 ${E.pad(l.bind + ":" + l.port, 24)}${E.pad("0.0.0.0:*", 24)}LISTEN      ${p && root ? l.pid + "/" + l.proc : "-"}`)).join("\n");
  };
  C.lsof = (a, ctx) => { const h = E.host(ctx.W); if (!h.net) return err("lsof: command not found", 127); const m = a.join(" ").match(/-i\s*:?(\d+)/); const ls = (h.net.listen || []).filter(l => !m || +l.port === +m[1]); if (!isRoot(ctx)) return { code: 1, out: "" }; if (!ls.length) return { code: 1, out: "" }; return "COMMAND   PID     USER   FD   TYPE DEVICE SIZE/OFF NODE NAME\n" + ls.map(l => `${E.pad(l.proc, 10)}${E.pad(l.pid, 8)}${E.pad(l.proc === "nginx" ? "root" : "www-data", 9)}${E.pad(l.proc === "nginx" ? "6u" : "3u", 5)}IPv4  ${E.pad(21000 + l.port, 7)}0t0  TCP ${l.bind === "0.0.0.0" ? "*" : l.bind}:${SVCNAMES[l.port] || l.port} (LISTEN)`).join("\n"); };

  // ---------------- iptables ----------------
  function ruleSpec(r) { return `-A ${r.chain}${r.src ? " -s " + r.src : ""}${r.dst ? " -d " + r.dst : ""}${r.iface ? " -i " + r.iface : ""}${r.proto && r.proto !== "all" ? " -p " + r.proto : ""}${r.state ? " -m conntrack --ctstate " + r.state : ""}${r.dport ? (String(r.dport).includes(",") ? " -m multiport --dports " + r.dport : (r.proto && r.proto !== "all" ? " -m " + r.proto : "") + " --dport " + r.dport) : ""} -j ${r.action}${r.rejectWith ? " --reject-with " + r.rejectWith : ""}`; }
  const hk = (n) => n >= 1e6 ? Math.round(n / 1e6) + "M" : n >= 1e4 ? Math.round(n / 1e3) + "K" : String(n);
  C.iptables = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("iptables: not available in this lab");
    if (!isRoot(ctx)) return err("iptables v1.8.10 (nf_tables): Could not fetch rule set generation id: Permission denied (you must be root)", 4);
    const args = a.slice(1); const has = (x) => args.includes(x); const g = (...ks) => { for (const k of ks) { const i = args.indexOf(k); if (i >= 0) return args[i + 1]; } return null; };
    if (has("-t") && g("-t") !== "filter") return g("-t") === "nat" ? "Chain PREROUTING (policy ACCEPT)\ntarget     prot opt source               destination\n\nChain INPUT (policy ACCEPT)\ntarget     prot opt source               destination\n\nChain OUTPUT (policy ACCEPT)\ntarget     prot opt source               destination\n\nChain POSTROUTING (policy ACCEPT)\ntarget     prot opt source               destination" : err(`iptables v1.8.10 (nf_tables): table '${g("-t")}' does not exist`);
    const lst = args.find(x => /^-[a-zA-Z]*L[a-zA-Z]*$/.test(x) || x === "--list");
    if (lst) {
      const v = args.some(x => /^-[a-zA-Z]*v/.test(x)), num = has("--line-numbers"), chain = args[args.indexOf(lst) + 1] && !args[args.indexOf(lst) + 1].startsWith("-") ? args[args.indexOf(lst) + 1] : null;
      const chains = chain ? [chain] : ["INPUT", "FORWARD", "OUTPUT"];
      return chains.map(ch => {
        const rs = h.net.fw.filter(r => r.chain === ch);
        const polPk = h.net.policyPkts || {};
        const head = v ? `Chain ${ch} (policy ${h.net.policy[ch]} ${polPk[ch] || 0} packets, ${hk((polPk[ch] || 0) * 60)} bytes)` : `Chain ${ch} (policy ${h.net.policy[ch]})`;
        const cols = (num ? "num  " : "") + (v ? " pkts bytes " : "") + "target     prot opt " + (v ? "in     out     " : "") + "source               destination";
        const rows = rs.map((r, i) => { const extra = `${r.state ? "ctstate " + r.state + " " : ""}${r.dport ? (String(r.dport).includes(",") ? "multiport dports " + r.dport : `${r.proto} dpt:${r.dport}`) : ""}${r.rejectWith ? " reject-with " + r.rejectWith : r.action === "REJECT" ? " reject-with icmp-port-unreachable" : ""}`.trim(); return (num ? E.pad(i + 1, 5) : "") + (v ? `${String(hk(r.pkts || 0)).padStart(5)} ${String(hk((r.bytes || 0))).padStart(5)} ` : "") + `${E.pad(r.action, 11)}${E.pad(r.proto || "all", 5)}--  ${v ? E.pad(r.iface || "*", 7) + E.pad("*", 8) : ""}${E.pad(r.src || "0.0.0.0/0", 21)}${E.pad(r.dst || "0.0.0.0/0", 21)}${extra}`.replace(/\s+$/, ""); });
        return [head, cols].concat(rows).join("\n");
      }).join("\n\n");
    }
    if (has("-S") || has("--list-rules")) return ["-P INPUT " + h.net.policy.INPUT, "-P FORWARD " + h.net.policy.FORWARD, "-P OUTPUT " + h.net.policy.OUTPUT].concat(h.net.fw.map(ruleSpec)).join("\n");
    if (has("-F") || has("--flush")) { const ch = g("-F", "--flush"); h.net.fw = h.net.fw.filter(r => ch && !ch.startsWith("-") && r.chain !== ch); return ""; }
    if (has("-Z")) { h.net.fw.forEach(r => { r.pkts = 0; r.bytes = 0; }); return ""; }
    if (has("-P")) { const ch = g("-P"), t = args[args.indexOf("-P") + 2]; if (!h.net.policy[ch]) return err(`iptables: Bad built-in chain name.`); h.net.policy[ch] = t; return ""; }
    const op = args.find(x => /^-(A|I|D|R)$/.test(x) || /^--(append|insert|delete|replace)$/.test(x)); if (!op) return err("iptables v1.8.10 (nf_tables): no command specified\nTry `iptables -h' or 'iptables --help' for more information.", 2);
    const oi = args.indexOf(op); const chain = args[oi + 1]; if (!["INPUT", "OUTPUT", "FORWARD"].includes(chain)) return err(`iptables: No chain/target/match by that name.`);
    const posArg = args[oi + 2] && /^\d+$/.test(args[oi + 2]) ? +args[oi + 2] : null;
    const kind = op.replace(/^--?/, "")[0].toUpperCase();
    if (kind === "D" && posArg) { const rs = h.net.fw.filter(r => r.chain === chain); if (posArg > rs.length) return err("iptables: Index of deletion too big."); h.net.fw.splice(h.net.fw.indexOf(rs[posArg - 1]), 1); return ""; }
    const ms = g("--dport", "--dports"); const st = g("--ctstate", "--state");
    const spec = { chain, proto: g("-p", "--protocol") || "all", dport: ms || undefined, src: g("-s", "--source") || undefined, dst: g("-d", "--destination") || undefined, iface: g("-i") || undefined, action: g("-j", "--jump"), state: st || undefined, rejectWith: g("--reject-with") || undefined, pkts: 0, bytes: 0 };
    if (spec.src && !spec.src.includes("/") && isIp(spec.src)) spec.src += "/32";
    if (!spec.action) return err("iptables v1.8.10 (nf_tables): no target specified (-j)", 2);
    if (!["ACCEPT", "DROP", "REJECT", "LOG", "RETURN"].includes(spec.action)) return err(`iptables v1.8.10 (nf_tables): Couldn't load target \`${spec.action}':No such file or directory`, 2);
    if (spec.dport && spec.proto === "all") return err("iptables v1.8.10 (nf_tables): unknown option \"--dport\"\nTry `iptables -h' or 'iptables --help' for more information.", 2);
    const same = (r) => r.chain === spec.chain && (r.proto || "all") === spec.proto && String(r.dport || "") === String(spec.dport || "") && (r.src || "") === (spec.src || "") && r.action === spec.action;
    if (kind === "D") { const i = h.net.fw.findIndex(same); if (i < 0) return err("iptables: Bad rule (does a matching rule exist in that chain?)."); h.net.fw.splice(i, 1); return ""; }
    if (kind === "A") { h.net.fw.push(spec); return ""; }
    if (kind === "I") { const rs = h.net.fw.filter(r => r.chain === chain); const p = posArg || 1; const before = rs[p - 1]; if (before) h.net.fw.splice(h.net.fw.indexOf(before), 0, spec); else h.net.fw.push(spec); return ""; }
    if (kind === "R") { const rs = h.net.fw.filter(r => r.chain === chain); if (!posArg || !rs[posArg - 1]) return err("iptables: Index of replacement too big."); h.net.fw[h.net.fw.indexOf(rs[posArg - 1])] = spec; return ""; }
    return "";
  };
  C["iptables-save"] = (a, ctx) => { const h = E.host(ctx.W); if (!h.net) return err("iptables-save: not available"); if (!isRoot(ctx)) return err("iptables-save v1.8.10 (nf_tables): Could not fetch rule set generation id: Permission denied (you must be root)"); return `# Generated by iptables-save v1.8.10 (nf_tables)\n*filter\n:INPUT ${h.net.policy.INPUT} [0:0]\n:FORWARD ${h.net.policy.FORWARD} [0:0]\n:OUTPUT ${h.net.policy.OUTPUT} [0:0]\n` + h.net.fw.map(ruleSpec).join("\n") + "\nCOMMIT\n# Completed"; };

  // ---------------- ping / traceroute / tracepath / mtr ----------------
  const ms3 = (x) => x.toFixed(3);
  C.ping = (a, ctx) => {
    const W = ctx.W, h = E.host(W); const from = E.from(ctx);
    const { _, f } = E.flags(a.slice(1), ["c", "s", "M", "W", "i", "I", "w"]);
    const name = _[0]; if (!name) return err("ping: usage error: Destination address required", 2);
    const cnt = Math.min(+(f.c || 4), 20), size = +(f.s || 56), df = f.M === "do";
    if (!h.net && from.kind === "host") return err("ping: this host's network is not simulated in this lab");
    const r = E.resolve(W, from, name);
    if (r.err) return err(`ping: ${name}: ${r.err === "timeout" ? "Temporary failure in name resolution" : "Name or service not known"}`, 2);
    if (from.kind !== "host") { const c = E.connect(W, from, name, 80, { method: "GET", path: "/" }); const ok = !c.err || c.err === "refused"; return ok ? `PING ${name} (${r.ip}): 56 data bytes\n` + Array.from({ length: cnt }, (x, i) => `64 bytes from ${r.ip}: seq=${i} ttl=63 time=0.${300 + i * 17} ms`).join("\n") + `\n\n--- ${name} ping statistics ---\n${cnt} packets transmitted, ${cnt} packets received, 0% packet loss` : err(`PING ${name} (${r.ip}): 56 data bytes\n\n--- ${name} ping statistics ---\n${cnt} packets transmitted, 0 packets received, 100% packet loss`); }
    const P = pathTo(W, h, r.ip, "icmp", 0);
    const head = `PING ${name} (${r.ip}) ${size}(${size + 28}) bytes of data.`;
    const tail = (rx, errs, t) => `\n--- ${name} ping statistics ---\n${cnt} packets transmitted, ${rx} received,${errs ? ` +${errs} errors,` : ""} ${Math.round(100 - rx * 100 / cnt)}% packet loss, time ${t}ms`;
    if (P.verdict === "noroute") return err("ping: connect: Network is unreachable", 2);
    if (P.verdict === "drop" && P.reason === "local-fw") return err(`${head}\nping: sendmsg: Operation not permitted\n` + tail(0, 0, (cnt - 1) * 1000 + 30), 1);
    const lmtu = P.route && P.route.mtu || 1500;
    if (df && size + 28 > lmtu && !P.local) return err(`${head}\nping: local error: message too long, mtu=${lmtu}\n` + tail(0, cnt, (cnt - 1) * 1000 + 40), 1);
    const id = 1 + Math.floor(W.rand() * 60000), src = P.srcIp || P.src;
    const reqPk = (i, seenT) => rec(W, { proto: "icmp", src: P.src, dst: r.ip, dev: P.local ? "lo" : P.route.dev, info: `ICMP echo request, id ${id}, seq ${i}, length ${size + 8}`, len: size + 8, seenBy: [h.name].concat(seenT ? [seenT] : []), dt: i - 1 });
    const T = P.target;
    if (P.verdict === "hostdown") { for (let i = 1; i <= cnt; i++) rec(W, { proto: "arp", src: P.src, dst: r.ip, dev: P.route.dev, info: `ARP, Request who-has ${P.reason === "gateway" ? P.route.via : r.ip} tell ${P.src}, length 28`, len: 28, seenBy: [h.name], dt: i - 1 }); ctx.session.tick(cnt); return err(head + "\n" + Array.from({ length: Math.min(cnt, 3) }, (x, i) => `From ${P.from} icmp_seq=${i + 1} Destination Host Unreachable`).join("\n") + "\n" + tail(0, Math.min(cnt, 3), (cnt - 1) * 1000 + 60), 1); }
    // path MTU with DF set through a smaller tunnel
    const tooBig = df && P.pmtu && size + 28 > P.pmtu;
    if (tooBig && P.tunnel && !P.tunnel.icmpBlocked) { for (let i = 1; i <= cnt; i++) reqPk(i); ctx.session.tick(cnt); return err(head + "\n" + Array.from({ length: cnt }, (x, i) => `From ${P.tunnel.hop ? P.tunnel.hop.ip : P.route.via} icmp_seq=${i + 1} Frag needed and DF set (mtu = ${P.pmtu})`).join("\n") + "\n" + tail(0, cnt, (cnt - 1) * 1000 + 50), 1); }
    if (P.verdict !== "ok" && P.verdict !== "local" || tooBig) { for (let i = 1; i <= cnt; i++) reqPk(i, T && P.reason === "fw" ? T.name : null); ctx.session.tick(cnt + 1); return err(head + "\n" + tail(0, 0, (cnt - 1) * 1000 + 70), 1); }
    const hopsN = (P.hops || []).length; const ttl = P.local ? 64 : P.ext ? 117 : 64 - hopsN; const base = P.local ? 0.03 : P.ext ? 11.8 : 0.35 + hopsN * 0.5;
    const L = [head];
    const times = []; for (let i = 1; i <= cnt; i++) { const t = base + W.rand() * base * 0.15; times.push(t); reqPk(i, T ? T.name : null); rec(W, { proto: "icmp", src: r.ip, dst: P.src, dev: P.local ? "lo" : P.route.dev, info: `ICMP echo reply, id ${id}, seq ${i}, length ${size + 8}`, len: size + 8, seenBy: [h.name].concat(T ? [T.name] : []), dt: i - 1 + t / 1000 }); L.push(`${size + 8} bytes from ${name === r.ip ? r.ip : (P.ext ? name : name) + " (" + r.ip + ")"}: icmp_seq=${i} ttl=${ttl} time=${t < 1 ? t.toFixed(3) : t.toFixed(1)} ms`); }
    ctx.session.tick(Math.min(cnt, 5));
    const mn = Math.min(...times), mx = Math.max(...times), avg = times.reduce((x, y) => x + y, 0) / cnt, md = Math.sqrt(times.reduce((x, y) => x + (y - avg) * (y - avg), 0) / cnt);
    return L.join("\n") + "\n" + tail(cnt, 0, (cnt - 1) * 1000 + 4) + `\nrtt min/avg/max/mdev = ${ms3(mn)}/${ms3(avg)}/${ms3(mx)}/${ms3(md)} ms`;
  };
  // hops for traceroute-like tools: [{ip, name, ok, rtt}] ending with the target
  function traceHops(W, h, ip, mode, port) {
    const proto = mode === "tcp" ? "tcp" : mode === "icmp" ? "icmp" : "udp";
    const P = pathTo(W, h, ip, proto === "udp" ? "icmp" : proto, proto === "udp" ? 33434 : port, { dry: true });
    if (P.verdict === "noroute") return { err: "noroute" };
    const hops = (P.hops || []).map((x, i) => ({ ip: x.ip, name: x.name, ok: x.icmp !== false && !(P.breakAfter != null && i >= P.breakAfter), rtt: x.rtt || 0.5 * (i + 1) }));
    const broken = P.verdict === "drop" || P.verdict === "hostdown";
    // UDP probes: the target answers "port unreachable" unless a firewall or security group drops them
    let lastOk = !broken;
    if (!broken && proto === "udp") { const T = P.target; if (T) { const u = pathTo(W, h, ip, "udp", 33434, { dry: true }); lastOk = !(u.verdict === "drop") && T.icmp !== false; } else if (P.ext) lastOk = P.ext.icmp !== false; }
    if (!broken && proto === "tcp") lastOk = P.verdict === "ok" || P.verdict === "closed";
    return { hops, target: { ip, ok: lastOk, rtt: (P.ext ? 11.9 : 0.4 + hops.length * 0.5) }, broken, P };
  }
  const rname = (W, h, ip, n) => { if (n) return ip; const T = hostByIp(W, ip); const r = W.net.routers[ip]; const ext = extByIp(W, ip); return (r && r.name && r.name !== ip ? r.name : T ? T.name : ext ? ext.name : ip); };
  C.traceroute = C.traceroute6 = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("traceroute: not available here");
    const { _, f } = E.flags(a.slice(1), ["p", "m", "q", "w"]); const name = _[0]; if (!name) return err("Usage: traceroute [ -46dFITnreAUDV ] host");
    const r = E.resolve(W, E.from(ctx), name); if (r.err) return err(`${name}: ${r.err === "timeout" ? "Temporary failure in name resolution" : "Name or service not known"}\nCannot handle "host" cmdline arg \`${name}' on position 1 (argc 1)`, 2);
    const mode = f.T ? "tcp" : f.I ? "icmp" : "udp"; if (mode !== "udp" && !isRoot(ctx)) return err("You do not have enough privileges to use this traceroute method.\nsocket: Operation not permitted", 1);
    const tr = traceHops(W, h, r.ip, mode, +(f.p || 80)); if (tr.err) return err(`traceroute to ${name} (${r.ip}), 30 hops max, 60 byte packets\nconnect: Network is unreachable`, 1);
    const n = !!f.n, L = [`traceroute to ${name} (${r.ip}), 30 hops max, ${mode === "tcp" ? 60 : 60} byte packets`];
    const line = (i, x) => x.ok ? ` ${String(i).padStart(2)}  ${n ? x.ip : rname(W, h, x.ip) + " (" + x.ip + ")"}  ${[0, 1, 2].map(k => ms3(x.rtt + W.rand() * 0.2) + " ms").join("  ")}` : ` ${String(i).padStart(2)}  * * *`;
    tr.hops.forEach((x, i) => L.push(line(i + 1, x)));
    if (tr.broken) { for (let i = tr.hops.length + 1; i <= tr.hops.length + 5; i++) L.push(` ${String(i).padStart(2)}  * * *`); L.push(tx(ctx)("(the simulator stops here: real traceroute keeps printing * * * up to hop 30)", "(הסימולטור עוצר כאן: traceroute אמיתי ממשיך להדפיס * * * עד hop 30)")); ctx.session.tick(15); return L.join("\n"); }
    if (!tr.target.ok) { for (let i = tr.hops.length + 1; i <= tr.hops.length + 4; i++) L.push(` ${String(i).padStart(2)}  * * *`); L.push(tx(ctx)("(the destination never answers these probes: real traceroute keeps printing * * * up to hop 30)", "(היעד אף פעם לא עונה לבדיקות האלה: traceroute אמיתי ממשיך להדפיס * * * עד hop 30)")); ctx.session.tick(15); return L.join("\n"); }
    L.push(line(tr.hops.length + 1, Object.assign({ ok: true }, tr.target)));
    ctx.session.tick(2); return L.join("\n");
  };
  C.tracepath = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("tracepath: not available here");
    const { _, f } = E.flags(a.slice(1), ["p", "l", "m"]); const name = _[0]; if (!name) return err("Usage: tracepath [-4] [-6] [-n] [-b] [-l <len>] [-p port] <destination>");
    const r = E.resolve(W, E.from(ctx), name); if (r.err) return err(`tracepath: ${name}: ${r.err === "timeout" ? "Temporary failure in name resolution" : "Name or service not known"}`, 2);
    const tr = traceHops(W, h, r.ip, "udp", 0); if (tr.err) return err("tracepath: connect: Network is unreachable", 1);
    const lm = (tr.P.route || {}).mtu || 1500, n = !!f.n; let pmtu = lm; const L = [` 1?: [LOCALHOST]${" ".repeat(23)}pmtu ${lm}`];
    tr.hops.forEach((x, i) => { const pm = tr.P.tunnel && tr.P.tunnel.hop && tr.P.tunnel.hop.ip === x.ip && !tr.P.tunnel.icmpBlocked ? tr.P.pmtu : null; if (!x.ok) { L.push(` ${String(i + 1).padStart(2)}:  no reply`); return; } L.push(` ${String(i + 1).padStart(2)}:  ${E.pad(rname(W, h, x.ip, n), 48)}${ms3(x.rtt)}ms${pm ? " pmtu " + pm : ""}`); if (pm) pmtu = pm; });
    if (tr.broken || !tr.target.ok) { L.push(` ${String(tr.hops.length + 1).padStart(2)}:  no reply`, ` ${String(tr.hops.length + 2).padStart(2)}:  no reply`, `     Too many hops: pmtu ${pmtu}`, `     Resume: pmtu ${pmtu}`); ctx.session.tick(10); return L.join("\n"); }
    L.push(` ${String(tr.hops.length + 1).padStart(2)}:  ${E.pad(rname(W, h, r.ip, n), 48)}${ms3(tr.target.rtt)}ms reached`, `     Resume: pmtu ${pmtu} hops ${tr.hops.length + 1} back ${tr.hops.length + 1}`);
    return L.join("\n");
  };
  C.mtr = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("mtr: not available here");
    const { _, f } = E.flags(a.slice(1), ["c", "report-cycles", "P", "port"]); const name = _[0]; if (!name) return err("mtr: No destination host specified");
    if (!(f.r || f.report || f.w || f["report-wide"] || a.includes("-rw"))) return err(tx(ctx)("mtr: the live screen is not simulated: use mtr --report (or -rw) <host>", "mtr: המסך החי לא מדומה: השתמש ב-mtr --report (או -rw) <host>"));
    const r = E.resolve(W, E.from(ctx), name); if (r.err) return err(`mtr: Failed to resolve host: ${name}: ${r.err === "timeout" ? "Temporary failure in name resolution" : "Name or service not known"}`);
    const tr = traceHops(W, h, r.ip, f.T || f.tcp ? "tcp" : "icmp", +(f.P || f.port || 80)); if (tr.err) return err("mtr: Network is unreachable");
    const n = !!(f.n || a.includes("-rwn") || a.includes("-rn")), cyc = +(f.c || f["report-cycles"] || 10);
    const rows = tr.hops.map(x => x).concat(tr.broken ? [] : [Object.assign({ final: true }, tr.target)]);
    const L = [`Start: ${E.iso(W).replace("Z", "+0000")}`, `HOST: ${E.pad(h.name, 30)}Loss%   Snt   Last   Avg  Best  Wrst StDev`];
    rows.forEach((x, i) => {
      const rl = x.ok === false; const ratelimit = !rl && !x.final && x.rateLimit; const loss = rl ? 100 : 0; const rt = x.rtt || 0.5;
      L.push(`  ${String(i + 1).padStart(2)}.|-- ${E.pad(rl ? "???" : n ? x.ip : rname(W, h, x.ip), 26)}${(loss.toFixed(1) + "%").padStart(6)}${String(cyc).padStart(6)}${(rl ? "0.0" : rt.toFixed(1)).padStart(7)}${(rl ? "0.0" : rt.toFixed(1)).padStart(6)}${(rl ? "0.0" : (rt * 0.9).toFixed(1)).padStart(6)}${(rl ? "0.0" : (rt * 1.3).toFixed(1)).padStart(6)}${(rl ? "0.0" : (rt * 0.1).toFixed(1)).padStart(6)}`);
    });
    if (tr.broken) L.push(`  ${String(rows.length + 1).padStart(2)}.|-- ${E.pad("???", 26)}${"100.0%".padStart(6)}${String(cyc).padStart(6)}    0.0   0.0   0.0   0.0   0.0`);
    ctx.session.tick(cyc); return L.join("\n");
  };

  // ---------------- tcpdump ----------------
  function bpf(expr) {
    const toks = String(expr || "").replace(/([()!])/g, " $1 ").replace(/&&/g, " and ").replace(/\|\|/g, " or ").split(/\s+/).filter(Boolean);
    let i = 0;
    const peek = () => toks[i], next = () => toks[i++];
    function primary() {
      const t = next(); if (t == null) return () => true;
      if (t === "(") { const e = orE(); if (peek() === ")") next(); return e; }
      if (t === "not" || t === "!") { const e = primary(); return p => !e(p); }
      if (t === "tcp" || t === "udp" || t === "icmp" || t === "arp") { if (/^tcp\[/.test(t)) return primary(); return p => p.proto === t; }
      if (/^tcp\[(tcpflags|13)\]$/.test(t)) {
        next(); // &
        let fl = next(); if (fl === "(") { fl = ""; while (peek() && peek() !== ")") fl += next(); next(); }
        const op = next(); const val = next();
        const bits = { "tcp-syn": "S", "tcp-ack": ".", "tcp-rst": "R", "tcp-fin": "F", "tcp-push": "P", "2": "S", "4": "R", "1": "F", "16": ".", "18": "S." };
        const want = String(fl).split("|").map(x => bits[x] || x);
        return p => { if (p.proto !== "tcp") return false; const has = want.some(w => w.split("").every(c => (p.flags || "").includes(c))); return op === "!=" ? (val === "0" ? has : !has) : has === (val !== "0"); };
      }
      let dir = null; if (t === "src" || t === "dst") { dir = t; }
      const kw = dir ? next() : t;
      if (kw === "host") { const v = next(); return p => (dir !== "dst" && (p.src === v || p.natSrc === v)) || (dir !== "src" && p.dst === v); }
      if (kw === "net") { const v = next(); return p => (dir !== "dst" && inCidr(p.src, v)) || (dir !== "src" && inCidr(p.dst, v)); }
      if (kw === "port") { const v = +next(); return p => (dir !== "dst" && p.sport === v) || (dir !== "src" && p.dport === v); }
      if (kw === "portrange") { const [lo, hi] = next().split("-").map(Number); return p => [dir !== "dst" ? p.sport : null, dir !== "src" ? p.dport : null].some(x => x >= lo && x <= hi); }
      if (isIp(kw)) return p => (dir !== "dst" && p.src === kw) || (dir !== "src" && p.dst === kw);
      return () => true;
    }
    function andE() { let l = primary(); while (peek() === "and") { next(); const r = primary(), a = l; l = p => a(p) && r(p); } return l; }
    function orE() { let l = andE(); while (peek() === "or") { next(); const r = andE(), a = l; l = p => a(p) || r(p); } return l; }
    return orE();
  }
  E.bpf = bpf;
  const vxf = (f) => (p) => f(p) || !!(p.vx && f({ proto: "udp", src: p.vx.src, dst: p.vx.dst, sport: p.vx.sport, dport: 4789 }));
  const ts = (W, t) => { const d = new Date(W.startWall + t * 1000); const us = Math.floor((t % 1) * 1e6); return d.toISOString().slice(11, 19) + "." + String(us).padStart(6, "0"); };
  function pktLine(W, h, p, o) {
    const nm = (ip, port) => { if (o.n) return ip + (port != null ? "." + port : ""); const T = hostByIp(W, ip); const nmx = T && T !== h ? T.name : T === h ? h.name : ip; return nmx + (port != null ? "." + (o.nn ? port : (SVCNAMES[port] || port)) : ""); };
    const nmPort = (ip, port) => o.nn ? ip + "." + port : nm(ip, port);
    const pre = ts(W, p.t) + (o.any ? ` ${E.pad(p.dev || "eth0", 6)}${p.src === h.ip || myIps(h).includes(p.src) || (p.natSrc && myIps(h).includes(p.natSrc)) ? "Out" : "In "} ` : " ");
    let body;
    if (p.vx) body = `IP ${p.vx.src}.${p.vx.sport} > ${p.vx.dst}.4789: VXLAN, flags [I] (0x08), vni ${p.vx.vni}\nIP `;
    else body = "IP ";
    if (p.proto === "arp") return pre + p.info;
    if (p.proto === "icmp") return pre + body + `${o.n || o.nn ? p.src : nm(p.src)} > ${o.n || o.nn ? p.dst : nm(p.dst)}: ${p.info}`;
    if (p.proto === "udp") return pre + body + `${nmPort(p.src, p.sport)} > ${nmPort(p.dst, p.dport)}: ${p.info || "UDP, length " + p.len}`;
    const fl = `Flags [${p.flags}]`, parts = [fl];
    if (p.seq != null) parts.push(`seq ${p.seq}`); if (p.ack != null) parts.push(`ack ${p.ack}`); parts.push(`win ${p.win}`); if (p.opts) parts.push(`options [${p.opts}]`);
    let s = pre + body + `${nmPort(p.src, p.sport)} > ${nmPort(p.dst, p.dport)}: ${parts.join(", ")}, length ${p.len}`;
    if (p.http && !o.A) s += `: HTTP: ${p.http}`;
    if (o.A && p.payload) s += "\n" + String(p.payload).replace(/[^\x20-\x7e\n]/g, ".").replace(/\r/g, ".");
    return s;
  }
  function capFilter(h, p, iface) { const mine = (p.seenBy || []).includes(h.name); if (!mine) return false; if (iface && iface !== "any") { const dev = p.vx ? (h.net.ifaces[1] || {}).name : (p.dev === "lo" ? "lo" : (h.net.ifaces.find(i => i.ip === p.src || i.ip === p.dst || i.ip === p.natSrc) || h.net.ifaces[1] || {}).name); if (dev !== iface) return false; } return true; }
  function stopCapture(W, h, ctx) {
    const cap = h.net.capture; if (!cap) return null;
    const pk = W.net.packets.filter(p => p.t >= cap.started && capFilter(h, p, cap.iface) && cap.f(p)).sort((x, y) => x.t - y.t);
    h.pcaps = h.pcaps || {}; h.pcaps[cap.file] = pk.map(p => Object.assign({}, p));
    E.write(W, cap.file, `\u00d4\u00c3\u00b2\u00a1 pcap capture: ${pk.length} packets (binary data, read it with tcpdump -r ${cap.file})\n`, h);
    h.net.capture = null;
    return `${pk.length} packet${pk.length === 1 ? "" : "s"} captured\n${pk.length + 3} packets received by filter\n0 packets dropped by kernel`;
  }
  C.tcpdump = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("tcpdump: not available in this lab");
    const args = a.slice(1); const bg = args[args.length - 1] === "&"; if (bg) args.pop();
    const o = { n: false, nn: false, A: false, any: false }; let iface = null, cnt = null, wfile = null, rfile = null; const rest = [];
    for (let i = 0; i < args.length; i++) {
      const x = args[i];
      if (x === "-i") { iface = args[++i]; continue; } if (x === "-c") { cnt = +args[++i]; continue; } if (x === "-w") { wfile = args[++i]; continue; } if (x === "-r") { rfile = args[++i]; continue; }
      if (x === "-s" || x === "-C" || x === "-G" || x === "-W") { i++; continue; }
      if (/^-[a-zA-Z]+$/.test(x)) { if (x.includes("nn")) o.nn = o.n = true; else if (x.includes("n")) o.n = true; if (x.includes("A")) o.A = true; if (x.includes("v")) o.v = true; if (x.includes("e")) o.e = true; if (x.includes("D")) o.D = true; const m = x.match(/i(\w+)/); if (m && !x.startsWith("-n")) iface = m[1]; continue; }
      rest.push(x);
    }
    if (o.D) return h.net.ifaces.map((i, k) => `${k + 1}.${i.name} [Up, Running${i.name === "lo" ? ", Loopback" : ", Connected"}]`).concat([`${h.net.ifaces.length + 1}.any (Pseudo-device that captures on all interfaces) [Up, Running]`]).join("\n");
    const filt = vxf(bpf(rest.join(" ")));
    if (rfile) {
      const list = (h.pcaps || {})[E.norm(W, rfile, h)];
      if (!list) return err(E.read(W, rfile) == null ? `tcpdump: ${rfile}: No such file or directory` : `tcpdump: ${rfile}: unknown file format`);
      const sel = list.filter(filt).slice(0, cnt || 9999);
      return `reading from file ${rfile}, link-type ${iface === "any" ? "LINUX_SLL2 (Linux cooked v2)" : "EN10MB (Ethernet)"}, snapshot length 262144\n` + sel.map(p => pktLine(W, h, p, Object.assign({}, o, { any: false }))).join("\n");
    }
    if (!isRoot(ctx)) return err(`tcpdump: ${iface || "eth0"}: You don't have permission to perform this capture on that device\n(socket: Operation not permitted)`);
    const ifc = iface || (h.net.ifaces[1] || {}).name || "eth0";
    if (ifc !== "any" && !h.net.ifaces.find(i => i.name === ifc)) return err(`tcpdump: ${ifc}: No such device exists\n(No such device exists)`);
    const head = `tcpdump: ${o.v ? "" : "verbose output suppressed, use -v[v]... for full protocol decode\n"}listening on ${ifc}, link-type ${ifc === "any" ? "LINUX_SLL2 (Linux cooked v2)" : "EN10MB (Ethernet)"}, snapshot length 262144 bytes`;
    if (wfile || bg) {
      if (h.net.capture) return err(tx(ctx)("tcpdump: a capture is already running in the background (stop it with kill %1)", "tcpdump: כבר רץ capture ברקע (עצור אותו עם kill %1)"));
      if (wfile) { const n = E.norm(W, wfile, h); h.net.capture = { file: n, f: filt, iface: ifc, started: W.now, o, pid: pidOf(W) }; return `[1] ${h.net.capture.pid}\n` + head.replace(/^tcpdump: verbose.*\n/, "tcpdump: ") + "\n" + tx(ctx)(`(capturing in the background into ${wfile}: run your commands, then stop it with kill %1 and read it with tcpdump -nn -r ${wfile})`, `(מקליט ברקע לתוך ${wfile}: הרץ את הפקודות שלך, אחר כך עצור עם kill %1 וקרא עם tcpdump -nn -r ${wfile})`); }
      h.net.capture = { file: "/tmp/.tcpdump-live-" + W.now, f: filt, iface: ifc, started: W.now, o, live: true, pid: pidOf(W) }; return `[1] ${h.net.capture.pid}\n` + head + "\n" + tx(ctx)("(capturing in the background: run your commands, then fg or kill %1 to see what was captured)", "(מקליט ברקע: הרץ את הפקודות שלך, ואז fg או kill %1 כדי לראות מה נקלט)");
    }
    // foreground: show what it would have printed while your recent commands ran (last 60 simulated seconds)
    const sel = W.net.packets.filter(p => p.t >= W.now - 60 && capFilter(h, p, ifc) && filt(p)).sort((x, y) => x.t - y.t).slice(-(cnt || 40));
    const body = sel.map(p => pktLine(W, h, p, Object.assign({}, o, { any: ifc === "any" }))).join("\n");
    return head + "\n" + (body ? body + "\n" : "") + (cnt && sel.length >= cnt ? "" : "^C") + `\n${sel.length} packets captured\n${sel.length + 2} packets received by filter\n0 packets dropped by kernel\n` + tx(ctx)("(simulated: a live tcpdump blocks the terminal; here it shows the matching packets from the last 60 seconds. To capture while you work, run it in the background with -w file &)", "(מדומה: tcpdump חי תופס את הטרמינל; כאן הוא מציג את הפאקטות המתאימות מ-60 השניות האחרונות. כדי להקליט בזמן שאתה עובד, הרץ אותו ברקע עם -w file &)");
  };
  const stopJob = (a, ctx) => { const W = ctx.W, h = E.host(W); if (!h.net || !h.net.capture) return a[0] === "jobs" ? "" : err(`bash: ${a[0]}: ${a[1] || "%1"}: no such job`); if (a[0] === "jobs") return `[1]+  Running                 sudo tcpdump ${h.net.capture.iface ? "-i " + h.net.capture.iface : ""} -w ${h.net.capture.file} &`; const live = h.net.capture.live, cap = h.net.capture, o = cap.o; const sum = stopCapture(W, h, ctx); const shown = live ? (h.pcaps[cap.file] || []).map(p => pktLine(W, h, p, Object.assign({}, o, { any: cap.iface === "any" }))).join("\n") + "\n^C" : ""; return (a[0] === "fg" ? `sudo tcpdump ...\n${shown || "^C"}\n` : shown ? shown + "\n" : "") + sum + (a[0] === "fg" ? "" : `\n[1]+  Done                    sudo tcpdump`); };
  C.jobs = stopJob; C.fg = stopJob;
  { const base = C.kill; C.kill = (a, ctx) => { const h = E.host(ctx.W); if (h.net && h.net.capture && a.slice(1).some(x => x === "%1" || x === String(h.net.capture.pid) || x === "%tcpdump")) return stopJob(["kill"], ctx); return base ? base(a, ctx) : err(`bash: kill: ${a[1] || ""}: arguments must be process or job IDs`); }; }
  C.pkill = C.killall = (a, ctx) => { const h = E.host(ctx.W); if (a.includes("tcpdump") && h.net && h.net.capture) { if (!isRoot(ctx)) return err("pkill: killing pid " + h.net.capture.pid + " failed: Operation not permitted"); return stopJob(["kill"], ctx); } return { code: 1, out: "" }; };

  // ---------------- openssl ----------------
  C.openssl = (a, ctx) => {
    const W = ctx.W, h = E.host(W); const sub = a[1];
    if (sub === "s_client") {
      const g = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : null; };
      const cn = g("-connect"); if (!cn) return err("s_client: -connect host:port is required");
      const [host, port] = cn.split(":"); const sni = g("-servername") || host;
      const r = E.resolve(W, E.from(ctx), host); if (r.err) return err(`${host}:${port}: Name or service not known\nconnect:errno=22`);
      if (!h.net) return err("s_client: not available here");
      const save = W.net._insecure; W.net._insecure = true; let res; try { res = connectHost(W, h, r.ip, +port || 443, { scheme: "https", method: "GET", path: "/" }, sni); } finally { W.net._insecure = save; }
      if (res.err === "timeout") { ctx.session.tick(10); return err(`connect: Connection timed out\nconnect:errno=110`); }
      if (res.err === "refused") return err(`connect: Connection refused\nconnect:errno=111`);
      if (res.err) return err(`connect:errno=113`);
      const c = W.net._lastCert || {}; const pem = E.cert(c);
      const iss = `C = US, O = Example Corp, CN = ${c.issuer || "Example Internal CA"}`;
      return `CONNECTED(00000003)\ndepth=1 ${iss}\nverify return:1\ndepth=0 CN = ${c.cn}\nverify return:1\n---\nCertificate chain\n 0 s:CN = ${c.cn}\n   i:${iss}\n   a:PKEY: id-ecPublicKey, 256 (bit); sigalg: ecdsa-with-SHA256\n   v:NotBefore: ${c.notBefore}; NotAfter: ${c.notAfter}\n---\nServer certificate\n${pem}subject=CN = ${c.cn}\nissuer=${iss}\n---\nNo client certificate CA names sent\nPeer signing digest: SHA256\nPeer signature type: ECDSA\nServer Temp Key: X25519, 253 bits\n---\nSSL handshake has read 1586 bytes and written 393 bytes\nVerification: OK\n---\nNew, TLSv1.3, Cipher is TLS_AES_256_GCM_SHA384\nVerify return code: 0 (ok)\n---\nDONE`;
    }
    if (sub === "x509") {
      const i = a.indexOf("-in"); const src = i >= 0 ? E.read(W, a[i + 1]) : ctx.stdin;
      if (src == null) return err(`Could not open file or uri for loading certificate from ${a[i + 1]}`);
      const c = parseCert(src); if (!c) return err("Could not read certificate from <stdin>\nUnable to load certificate");
      const out = [];
      if (a.includes("-subject") || a.includes("-text")) out.push(`subject=CN = ${c.cn}`);
      if (a.includes("-issuer") || a.includes("-text")) out.push(`issuer=C = US, O = Example Corp, CN = ${c.issuer}`);
      if (a.includes("-dates") || a.includes("-enddate") || a.includes("-text")) { if (!a.includes("-enddate")) out.push(`notBefore=${c.notBefore}`); out.push(`notAfter=${c.notAfter}`); }
      if ((a.includes("-ext") && /subjectAltName/.test(a.join(" "))) || a.includes("-text")) out.push("X509v3 Subject Alternative Name: ", "    " + (c.sans || []).map(n => "DNS:" + n).join(", "));
      if (a.includes("-checkend")) return c.expired ? err("Certificate will expire") : "Certificate will not expire";
      return out.join("\n") || src.replace(/\n$/, "");
    }
    if (sub === "version") return "OpenSSL 3.0.13 30 Jan 2024 (Library: OpenSSL 3.0.13 30 Jan 2024)";
    return err("openssl: this lab understands: openssl s_client -connect host:port [-servername name], openssl x509 -noout -subject -ext subjectAltName [-in file]");
  };

  // ---------------- file modes (chmod) and ls -l ----------------
  const modeStr = (m) => "-" + String(m).padStart(4, "0").slice(-3).split("").map(d => { d = +d; return (d & 4 ? "r" : "-") + (d & 2 ? "w" : "-") + (d & 1 ? "x" : "-"); }).join("");
  C.chmod = (a, ctx) => {
    const W = ctx.W, h = E.host(W); const args = a.slice(1).filter(x => !x.startsWith("-") || /^-[rwx]+$/.test(x)); const m = args[0], files = args.slice(1);
    if (!m || !files.length) return err("chmod: missing operand\nTry 'chmod --help' for more information.");
    h.modes = h.modes || {};
    for (const f of files) {
      const p = E.norm(W, f, h); if (E.read(W, p, h) == null && !E.isDir(W, p, h)) return err(`chmod: cannot access '${f}': No such file or directory`);
      if (!p.startsWith(h.home) && !p.startsWith("/tmp") && !isRoot(ctx) && h.user !== "root") return err(`chmod: changing permissions of '${f}': Operation not permitted`);
      let cur = parseInt(h.modes[p] || "644", 8);
      if (/^[0-7]{3,4}$/.test(m)) cur = parseInt(m, 8);
      else { m.split(",").forEach(part => { const mm = part.match(/^([ugoa]*)([+\-=])([rwx]*)$/); if (!mm) return; const who = mm[1] || "a"; const bits = (mm[3].includes("r") ? 4 : 0) | (mm[3].includes("w") ? 2 : 0) | (mm[3].includes("x") ? 1 : 0); [["u", 6], ["g", 3], ["o", 0]].forEach(([w, sh]) => { if (!(who.includes(w) || who.includes("a"))) return; const mask = 7 << sh; if (mm[2] === "=") cur = (cur & ~mask) | (bits << sh); else if (mm[2] === "+") cur |= bits << sh; else cur &= ~(bits << sh); }); }); }
      h.modes[p] = cur.toString(8).padStart(3, "0");
    }
    return "";
  };
  { const base = C.ls; C.ls = (a, ctx) => { const r = base(a, ctx); const h = E.host(ctx.W); if (!h.modes || !Object.keys(h.modes).length || typeof r !== "string" || !/^[-d]r/m.test(r)) return r; const dir = E.norm(ctx.W, a.slice(1).find(x => !x.startsWith("-")) || ".", h); return r.split("\n").map(l => { const nm = l.split(" ").pop(); const p = (E.read(ctx.W, dir, h) != null ? dir : dir.replace(/\/$/, "") + "/" + nm); return h.modes[p] ? l.replace(/^-[rwx-]{9}/, modeStr(h.modes[p])) : l; }).join("\n"); }; }
  C.stat = (a, ctx) => { const h = E.host(ctx.W); const f = a.slice(1).find(x => !x.startsWith("-")); const p = E.norm(ctx.W, f, h); if (E.read(ctx.W, p, h) == null) return err(`stat: cannot statx '${f}': No such file or directory`); const m = (h.modes || {})[p] || "644"; if (a.includes("-c")) return "0" + m.padStart(3, "0").slice(-3); return `  File: ${f}\n  Size: ${(E.read(ctx.W, p, h) || "").length}\tBlocks: 8\tIO Block: 4096   regular file\nAccess: (0${m}/${modeStr(m)})  Uid: ( 1000/ ${h.user})   Gid: ( 1000/ ${h.user})`; };

  // ---------------- ssh ----------------
  const keyId = (pem) => { const m = String(pem || "").match(/key-id:\s*(\S+)/); return m ? m[1] : null; };
  E.sshKey = (id, kind) => `-----BEGIN ${kind === "rsa" ? "RSA" : "OPENSSH"} PRIVATE KEY-----\nb3BlbnNzaC1rZXktdjEAAAAABG5vbmUAAAAEbm9uZQAAAAAAAAABAAAAMwAAAAtzc2gtZW\nkey-id: ${id}\nQyNTUxOQAAACB2bW5vcGVyc2lzdGVudGtleWZvcmxhYnNvbmx5AAAAkH3qL7Z96i+2AAAA\n-----END ${kind === "rsa" ? "RSA" : "OPENSSH"} PRIVATE KEY-----\n`;
  function sshConfig(W, h, alias) {
    const t = E.read(W, h.home + "/.ssh/config", h); const out = {}; if (!t) return out;
    let on = false;
    t.split("\n").forEach(l => { const m = l.trim().match(/^(\w+)\s*[= ]\s*(.+)$/); if (!m) return; const k = m[1].toLowerCase(), v = m[2].trim(); if (k === "host") { on = v.split(/\s+/).some(p => p === alias || (p.includes("*") && new RegExp("^" + p.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$").test(alias))); return; } if (on && out[k] == null) out[k] = v; });
    return out;
  }
  function sshOpts(a) {
    const o = { cmd: [] }; let i = 1;
    for (; i < a.length; i++) {
      const x = a[i];
      if (x === "-i") o.key = a[++i]; else if (x === "-J") o.jump = a[++i]; else if (x === "-p") o.port = +a[++i]; else if (x === "-l") o.user = a[++i];
      else if (x === "-o") { const kv = a[++i]; const m = String(kv).match(/^(\w+)[= ](.*)$/); if (m) { o.o = o.o || {}; o.o[m[1].toLowerCase()] = m[2]; } }
      else if (x === "-A") o.agentFwd = true; else if (/^-[a-zA-Z]+$/.test(x)) { if (x.includes("v")) o.v = true; if (x.includes("A")) o.agentFwd = true; if (x.includes("t") || x.includes("T") || x.includes("N") || x.includes("q")) { /* ignored */ } }
      else break;
    }
    o.target = a[i]; o.cmd = a.slice(i + 1); return o;
  }
  // one ssh hop: from host F to "user@host" with key file paths (read on the laptop). returns {h: target} | {err}
  function sshHop(W, ctx, F, target, keyPaths, opt, origin) {
    let user = null, host = target; if (target.includes("@")) [user, host] = target.split("@");
    const cfg = sshConfig(W, origin, host);
    const realHost = cfg.hostname || host; user = user || opt.user || cfg.user || origin.user;
    const port = opt.port || +(cfg.port || 22);
    const keys = keyPaths.concat(cfg.identityfile ? [cfg.identityfile] : []).concat(["~/.ssh/id_ed25519", "~/.ssh/id_rsa"]);
    const r = E.resolve(W, { kind: "host", host: F.name }, realHost);
    if (r.err) return { err: `ssh: Could not resolve hostname ${realHost}: ${r.err === "timeout" ? "Temporary failure in name resolution" : "Name or service not known"}`, code: 255 };
    const res = connectHost(W, F, r.ip, port, null, realHost);
    if (res.err === "timeout") { ctx.session.tick(20); return { err: `ssh: connect to host ${realHost} port ${port}: Connection timed out`, code: 255 }; }
    if (res.err === "refused") return { err: `ssh: connect to host ${realHost} port ${port}: Connection refused`, code: 255 };
    if (res.err === "unreach") return { err: `ssh: connect to host ${realHost} port ${port}: ${res.msg || "No route to host"}`, code: 255 };
    const T = hostByIp(W, r.ip); if (!T) return { err: `kex_exchange_identification: read: Connection reset by peer\nConnection reset by ${r.ip} port ${port}`, code: 255 };
    const lines = [];
    // host key check (known_hosts lives on the machine that runs ssh: the laptop, also for ProxyJump)
    const kh = origin.home + "/.ssh/known_hosts"; const known = E.read(W, kh, origin) || "";
    const khName = port === 22 ? realHost : `[${realHost}]:${port}`;
    if (!known.split("\n").some(l => l.split(" ")[0].split(",").includes(khName))) {
      const accept = opt.o && /^(accept-new|no)$/i.test(opt.o.stricthostkeychecking || "");
      if (!accept) lines.push(`The authenticity of host '${realHost} (${opt.viaJump ? "<no hostip for proxy command>" : r.ip})' can't be established.`, `ED25519 key fingerprint is ${T.ssh.hostKey}.`, `This key is not known by any other names.`, `Are you sure you want to continue connecting (yes/no/[fingerprint])? yes`);
      lines.push(`Warning: Permanently added '${khName}' (ED25519) to the list of known hosts.`);
      E.write(W, kh, known + `${khName} ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAI${E.hex(T.name, 30)}\n`, origin);
    }
    // keys: each one must exist and be private (0600 or stricter), like real OpenSSH
    const offered = [];
    for (const k of keys) {
      const p = E.norm(W, k, origin); const pem = E.read(W, p, origin);
      if (pem == null) { if (keyPaths.includes(k) || (cfg.identityfile === k)) lines.push(`Warning: Identity file ${k} not accessible: No such file or directory.`); continue; }
      const mode = (origin.modes || {})[p] || "644";
      if (parseInt(mode, 8) & 0o077) { lines.push("@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@", "@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @", "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@", `Permissions 0${mode} for '${p}' are too open.`, "It is required that your private key files are NOT accessible by others.", "This private key will be ignored.", `Load key "${p}": bad permissions`); continue; }
      offered.push(keyId(pem));
    }
    const users = (T.ssh && T.ssh.users) || {};
    const allowed = users[user];
    if (!allowed || !offered.some(id => allowed.includes(id))) return { err: lines.concat(`${user}@${realHost}: Permission denied (publickey).`).join("\n"), code: 255, partial: true };
    return { h: T, user, lines, ip: r.ip, host: realHost, typed: host };
  }
  function login(W, T, user, from) {
    T.parent = from; T.user = user; T.home = user === "root" ? "/root" : "/home/" + user; if (!T.dirs.includes(T.home)) T.dirs.push(T.home); T.cwd = T.home; W.at = T.name;
    T.logins = (T.logins || []).concat({ user, at: W.now, from });
  }
  function motd(W, T) { return `Welcome to ${T.os} (GNU/Linux ${T.kernel} x86_64)\n\n * Documentation:  https://help.ubuntu.com\n\nLast login: Thu Dec 17 16:42:10 2026 from 10.0.1.5`.replace("Ubuntu", T.os.startsWith("Amazon") ? "Amazon Linux" : "Ubuntu").replace(/Welcome to Amazon.*\n\n \* Documentation:  https:\/\/help.ubuntu.com/, "   ,     #_\n   ~\\_  ####_        Amazon Linux 2023\n  ~~  \\_#####\\\n  ~~     \\###|\n  ~~       \\#/ ___   https://aws.amazon.com/linux/amazon-linux-2023\n   ~~       V~' '->\n    ~~~         /\n      ~~._.   _/\n         _/ _/\n       _/m/'"); }
  C.ssh = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.net) return err("ssh: this host's network is not simulated in this lab");
    const o = sshOpts(a); if (!o.target) return err("usage: ssh [-46AaCfGgKkMNnqsTtVvXxYy] [-B bind_interface] [-b bind_address]\n           [-c cipher_spec] [-D [bind_address:]port] [-E log_file]\n           [-i identity_file] [-J destination] [-l login_name] [-p port] destination [command [argument ...]]", 255);
    const keyPaths = o.key ? [o.key] : [];
    const alias = o.target.includes("@") ? o.target.split("@")[1] : o.target;
    const cfg = sshConfig(W, h, alias);
    const jump = o.jump || (cfg.proxyjump && cfg.proxyjump !== "none" ? cfg.proxyjump : null);
    let F = h; const out = [];
    if (jump) {
      const j = sshHop(W, ctx, h, jump, [], {}, h); // like real OpenSSH: -i is not passed to the jump host
      if (j.err) return err(j.err + (j.partial ? "" : "") + "\nConnection closed by UNKNOWN port 65535", j.code);
      out.push(...j.lines); F = j.h;
      if (o.v) out.push(`debug1: Connecting to ${alias} via jump host ${jump}`);
    }
    const r = sshHop(W, ctx, F, o.target, keyPaths, Object.assign({}, o, { viaJump: !!jump }), h);
    if (r.err) return err(out.concat(r.err).join("\n"), r.code);
    out.push(...r.lines);
    if (o.cmd.length) { const save = W.at, su = r.h.user, sh = r.h.home; r.h.user = r.user; W.at = r.h.name; try { const x = ctx.exec(E.tokenize(o.cmd.join(" ")).filter(y => typeof y === "string")); return out.concat(x.out || "").join("\n"); } finally { W.at = save; r.h.user = su; r.h.home = sh; } }
    login(W, r.h, r.user, h.name);
    r.h.lastLogin = { via: jump ? "proxyjump" : "ssh", jump, at: W.now, alias, name: r.typed };
    return out.concat(motd(W, r.h)).join("\n");
  };
  C.scp = (a, ctx) => err(tx(ctx)("scp is not simulated in this lab: you never need to copy private keys to a server. Use ssh -J (ProxyJump) instead.", "scp לא מדומה במעבדה הזאת: אף פעם לא צריך להעתיק מפתח פרטי לשרת. השתמש ב-ssh -J (ProxyJump) במקום."));
  C["ssh-keygen"] = (a, ctx) => { const W = ctx.W, h = E.host(W); const i = a.indexOf("-R"); if (i >= 0) { const kh = h.home + "/.ssh/known_hosts"; const t = E.read(W, kh, h) || ""; E.write(W, kh, t.split("\n").filter(l => l.split(" ")[0] !== a[i + 1]).join("\n"), h); return `# Host ${a[i + 1]} found: line 1\n${kh} updated.\nOriginal contents retained as ${kh}.old`; } return err("ssh-keygen: this lab only simulates ssh-keygen -R <host>"); };
  C.exit = C.logout = (a, ctx) => { const W = ctx.W, h = E.host(W); if (h.parent) { const p = h.parent; h.parent = null; const via = h.ssmSession; h.ssmSession = null; W.at = p; if (via) return `\n\nExiting session with sessionId: ${via}.\n`; return `logout\nConnection to ${(h.lastLogin && h.lastLogin.name) || h.ip} closed.`; } return ""; };
  C.uptime = (a, ctx) => ` ${E.wall(ctx.W).toISOString().slice(11, 19)} up 12 days,  3:41,  1 user,  load average: 0.08, 0.03, 0.01`;
  C.curlmyip = null; delete C.curlmyip;

  // ---------------- cloud CLIs: aws (ec2, ssm, sts, cloudtrail, logs), gcloud, az ----------------
  E.inits.push(W => { W.aws = null; });
  E.awsSetup = function (W, o) {
    W.aws = Object.assign({ region: "eu-west-1", account: "111122223333", user: "arn:aws:iam::111122223333:user/dev", instances: [], sgs: [], profiles: [], endpoints: [], sessions: [], trail: [], forwards: [], vpc: "vpc-0a1b2c3d4e5f60789", nat: false, flowLogs: false }, o || {});
    return W.aws;
  };
  const awsErr = (code, op, msg) => err(`\nAn error occurred (${code}) when calling the ${op} operation: ${msg}`, 254);
  const ssmOnline = (W, inst) => { const A = W.aws; const prof = inst.profile && A.profiles.find(p => p.name === inst.profile); const okRole = prof && (prof.policies || []).includes("AmazonSSMManagedInstanceCore"); const net = inst.publicIp || A.nat || ["ssm", "ssmmessages", "ec2messages"].every(s => A.endpoints.some(e => e.service.endsWith("." + s))); return !!(inst.ssmAgent !== false && okRole && net && inst.state === "running" && (inst.ssmReadyAt == null || W.now >= inst.ssmReadyAt)); };
  E.ssmOnline = ssmOnline;
  function instJson(W, i) {
    const tags = [{ Key: "Name", Value: i.name }];
    return { InstanceId: i.id, ImageId: i.ami, InstanceType: i.type || "t3.micro", KeyName: i.key, LaunchTime: "2026-12-01T08:12:44+00:00", Placement: { AvailabilityZone: W.aws.region + "a" }, PrivateIpAddress: W.hosts[i.host].ip, PublicIpAddress: i.publicIp || undefined, State: { Code: i.state === "running" ? 16 : 80, Name: i.state }, SubnetId: i.subnet, VpcId: W.aws.vpc, SecurityGroups: [].concat(W.hosts[i.host].sg || []).map(id => ({ GroupId: id, GroupName: (W.aws.sgs.find(g => g.id === id) || {}).name })), IamInstanceProfile: i.profile ? { Arn: `arn:aws:iam::${W.aws.account}:instance-profile/${i.profile}`, Id: "AIPA" + E.hex(i.profile, 16).toUpperCase() } : undefined, PlatformDetails: "Linux/UNIX", Tags: tags };
  }
  // a tiny JMESPath: a.b[].c, [*], [0], [a,b,c] multiselect, Tags[?Key=='Name'].Value | [0]
  function jmes(obj, q) {
    const strip = (s) => s.trim();
    function evalExpr(o, expr) {
      expr = strip(expr); if (!expr) return o;
      const pipe = splitTop(expr, "|"); if (pipe.length > 1) return pipe.reduce((acc, e) => evalExpr(acc, e), o);
      let cur = o, i = 0, projected = false;
      while (i < expr.length) {
        if (expr[i] === ".") { i++; continue; }
        if (expr[i] === "[") {
          const j = matchBr(expr, i); const inner = expr.slice(i + 1, j);
          if (inner === "" || inner === "*") { cur = Array.isArray(cur) ? (inner === "" ? cur.flat() : cur) : []; projected = true; }
          else if (/^-?\d+$/.test(inner)) cur = Array.isArray(cur) ? cur[+inner < 0 ? cur.length + +inner : +inner] : null;
          else if (inner[0] === "?") { const m = inner.slice(1).match(/^([\w.]+)\s*==\s*'([^']*)'$/); cur = Array.isArray(cur) ? cur.filter(x => m && String(evalExpr(x, m[1])) === m[2]) : []; projected = true; }
          else { const parts = splitTop(inner, ","); const rest = expr.slice(j + 1); const mk = (x) => parts.map(pp => evalExpr(x, pp)); if (projected && Array.isArray(cur)) return cur.map(x => applyRest(mk(x), rest)); return applyRest(mk(cur), rest); }
          i = j + 1; continue;
        }
        const m = expr.slice(i).match(/^[A-Za-z_][\w]*/); if (!m) break;
        const key = m[0]; i += key.length;
        if (projected && Array.isArray(cur)) { const rest = expr.slice(i); return cur.map(x => x == null ? null : evalExpr(x[key], rest)).filter(x => x != null).flat(rest.includes("[]") ? 1 : 0); }
        cur = cur == null ? null : cur[key];
      }
      return cur;
    }
    function applyRest(v, rest) { return rest.trim() ? evalExpr(v, rest) : v; }
    function matchBr(s, i) { let d = 0; for (let k = i; k < s.length; k++) { if (s[k] === "[") d++; if (s[k] === "]") { d--; if (!d) return k; } } return s.length; }
    function splitTop(s, ch) { const out = []; let d = 0, cur = "", q = false; for (const c of s) { if (c === "'") q = !q; if (!q && (c === "[" || c === "(" || c === "{")) d++; if (!q && (c === "]" || c === ")" || c === "}")) d--; if (!q && d === 0 && c === ch && !(ch === "|" && cur.endsWith("|"))) { out.push(cur); cur = ""; continue; } cur += c; } out.push(cur); return out; }
    return evalExpr(obj, q);
  }
  function awsOut(v, f) {
    const output = f.output || "json";
    if (f.query) { try { v = jmes(v, String(f.query)); } catch (e) { return err(`Bad value for --query ${f.query}: ${e.message}`, 252); } }
    if (output === "text") { const rows = (x) => Array.isArray(x) ? (x.length && x.every(y => !Array.isArray(y) && (y == null || typeof y !== "object")) ? [x.map(y => y == null ? "None" : y).join("\t")] : x.flatMap(rows)) : x && typeof x === "object" ? [Object.values(x).map(y => typeof y === "object" ? JSON.stringify(y) : y).join("\t")] : [x == null ? "None" : String(x)]; return rows(v).join("\n"); }
    if (output === "table") { const rows = Array.isArray(v) ? v.flat ? v.flat(Infinity) : v : [v]; return "-".repeat(40) + "\n" + rows.map(x => "|  " + E.pad(typeof x === "object" ? JSON.stringify(x) : x, 36) + "|").join("\n") + "\n" + "-".repeat(40); }
    return JSON.stringify(v, null, 4);
  }
  C.aws = (a, ctx) => {
    const W = ctx.W, A = W.aws, h = E.host(W);
    if (!A) return err("\nUnable to locate credentials. You can configure credentials by running \"aws configure\".", 253);
    if (h.name !== (A.cliHost || "laptop") && !h.awsCli) return err("aws: command not found", 127);
    const svc = a[1], op = a[2];
    const { f } = E.flags(a.slice(3), ["instance-ids", "instance-id", "group-id", "group-ids", "protocol", "port", "cidr", "query", "output", "filters", "target", "document-name", "parameters", "iam-instance-profile", "vpc-id", "service-name", "vpc-endpoint-type", "subnet-ids", "security-group-ids", "lookup-attributes", "max-results", "log-group-name", "filter-pattern", "source-group", "region", "association-id", "since", "ip-permissions", "instance-information-filter-list", "reason", "network-interface-id", "traffic-mirror-target-id", "traffic-mirror-filter-id", "session-number", "virtual-network-id"]);
    const inst = (id) => A.instances.find(i => i.id === id || i.name === id);
    if (svc === "--version") return "aws-cli/2.22.18 Python/3.12.6 Linux/6.8.0 exe/x86_64.ubuntu.24";
    if (svc === "sts" && op === "get-caller-identity") return awsOut({ UserId: "AIDA" + E.hex("dev", 17).toUpperCase(), Account: A.account, Arn: A.user }, f);
    if (svc === "ec2") {
      if (op === "describe-instances") { let list = A.instances; const ids = [].concat(f.$all("instance-ids")).filter(x => x !== true); if (ids.length) { const miss = ids.find(id => !inst(id)); if (miss) return awsErr("InvalidInstanceID.NotFound", "DescribeInstances", `The instance ID '${miss}' does not exist`); list = ids.map(inst); } if (f.filters) { const m = String(f.filters).match(/Name=tag:Name,Values=([\w,-]+)/); if (m) list = list.filter(i => m[1].split(",").includes(i.name)); } return awsOut({ Reservations: list.map(i => ({ ReservationId: "r-" + E.hex(i.id, 17), OwnerId: A.account, Instances: [instJson(W, i)] })) }, f); }
      if (op === "describe-security-groups") { const ids = [].concat(f.$all("group-ids")); let list = A.sgs; if (ids.length) { const miss = ids.find(id => !A.sgs.find(g => g.id === id)); if (miss) return awsErr("InvalidGroup.NotFound", "DescribeSecurityGroups", `The security group '${miss}' does not exist`); list = A.sgs.filter(g => ids.includes(g.id)); } return awsOut({ SecurityGroups: list.map(g => ({ GroupId: g.id, GroupName: g.name, Description: g.desc || g.name, VpcId: A.vpc, OwnerId: A.account, IpPermissions: g.ingress.map(r => ({ IpProtocol: r.proto, FromPort: r.proto === "-1" ? undefined : r.from, ToPort: r.proto === "-1" ? undefined : r.to, IpRanges: r.cidr ? [{ CidrIp: r.cidr, Description: r.desc }] : [], UserIdGroupPairs: r.sg ? [{ GroupId: r.sg, UserId: A.account }] : [] })), IpPermissionsEgress: [{ IpProtocol: "-1", IpRanges: [{ CidrIp: "0.0.0.0/0" }] }] })) }, f); }
      if (op === "authorize-security-group-ingress" || op === "revoke-security-group-ingress") {
        const g = A.sgs.find(x => x.id === f["group-id"]); const opn = op === "authorize-security-group-ingress" ? "AuthorizeSecurityGroupIngress" : "RevokeSecurityGroupIngress";
        if (!g) return awsErr("InvalidGroup.NotFound", opn, `The security group '${f["group-id"]}' does not exist`);
        const proto = String(f.protocol || "tcp").replace("all", "-1"); const [from, to] = String(f.port || "0").split("-").map(Number); const cidr = f.cidr || null, sg = f["source-group"] || null;
        if (!cidr && !sg) return err("\nAn error occurred (MissingParameter) when calling the " + opn + " operation: The request must contain the parameter ipPermissions", 254);
        if (cidr && !/^\d+\.\d+\.\d+\.\d+\/\d+$/.test(cidr)) return awsErr("InvalidParameterValue", opn, `CIDR block ${cidr} is malformed`);
        const same = (r) => r.proto === proto && r.from === from && r.to === (to || from) && (r.cidr || null) === cidr && (r.sg || null) === sg;
        if (op === "authorize-security-group-ingress") { if (g.ingress.some(same)) return awsErr("InvalidPermission.Duplicate", opn, `the specified rule "peer: ${cidr || sg}, ${proto.toUpperCase()}, from port: ${from}, to port: ${to || from}, ALLOW" already exists`); const rule = { proto, from, to: to || from, cidr, sg, id: "sgr-" + E.hex(g.id + cidr + from + W.now, 17), added: W.now }; g.ingress.push(rule); A.trail.push({ event: "AuthorizeSecurityGroupIngress", at: W.now, user: A.user, detail: `${g.id} ${proto}/${from} ${cidr || sg}` }); return awsOut({ Return: true, SecurityGroupRules: [{ SecurityGroupRuleId: rule.id, GroupId: g.id, GroupOwnerId: A.account, IsEgress: false, IpProtocol: proto, FromPort: from, ToPort: to || from, CidrIpv4: cidr || undefined, ReferencedGroupInfo: sg ? { GroupId: sg, UserId: A.account } : undefined }] }, f); }
        const i = g.ingress.findIndex(same); if (i < 0) return awsErr("InvalidPermission.NotFound", opn, "The specified rule does not exist in this security group."); g.ingress.splice(i, 1); A.trail.push({ event: "RevokeSecurityGroupIngress", at: W.now, user: A.user, detail: `${g.id} ${proto}/${from} ${cidr || sg}` }); return awsOut({ Return: true }, f);
      }
      if (op === "associate-iam-instance-profile") {
        const i = inst(f["instance-id"]); if (!i) return awsErr("InvalidInstanceID.NotFound", "AssociateIamInstanceProfile", `The instance ID '${f["instance-id"]}' does not exist`);
        const nm = String(f["iam-instance-profile"] || "").replace(/^Name=/, "").replace(/^Arn=.*instance-profile\//, ""); const p = A.profiles.find(x => x.name === nm);
        if (!p) return awsErr("InvalidParameterValue", "AssociateIamInstanceProfile", `Value (${nm}) for parameter iamInstanceProfile.name is invalid. Invalid IAM Instance Profile name`);
        if (i.profile) return awsErr("IncorrectState", "AssociateIamInstanceProfile", `There is an existing association for instance ${i.id}`);
        i.profile = nm; i.ssmReadyAt = W.now + 25; A.trail.push({ event: "AssociateIamInstanceProfile", at: W.now, user: A.user, detail: `${i.id} ${nm}` });
        return awsOut({ IamInstanceProfileAssociation: { AssociationId: "iip-assoc-" + E.hex(i.id + nm, 17), InstanceId: i.id, IamInstanceProfile: { Arn: `arn:aws:iam::${A.account}:instance-profile/${nm}`, Id: "AIPA" + E.hex(nm, 16).toUpperCase() }, State: "associating" } }, f);
      }
      if (op === "describe-iam-instance-profile-associations") return awsOut({ IamInstanceProfileAssociations: A.instances.filter(i => i.profile).map(i => ({ AssociationId: "iip-assoc-" + E.hex(i.id + i.profile, 17), InstanceId: i.id, IamInstanceProfile: { Arn: `arn:aws:iam::${A.account}:instance-profile/${i.profile}` }, State: "associated" })) }, f);
      if (op === "describe-vpc-endpoints") return awsOut({ VpcEndpoints: A.endpoints.map(e => ({ VpcEndpointId: e.id, VpcEndpointType: "Interface", VpcId: A.vpc, ServiceName: e.service, State: "available", PrivateDnsEnabled: true })) }, f);
      if (op === "create-vpc-endpoint") { const s = f["service-name"]; if (!s) return err("\naws: error: the following arguments are required: --service-name", 252); if (A.endpoints.some(e => e.service === s)) return awsErr("InvalidParameter", "CreateVpcEndpoint", `private-dns-enabled cannot be set because there is already a conflicting DNS domain for ${s.split(".").pop()}.${A.region}.amazonaws.com in the VPC ${A.vpc}`); const e = { id: "vpce-" + E.hex(s, 17), service: s, at: W.now }; A.endpoints.push(e); A.instances.forEach(i => { if (i.ssmReadyAt == null || i.ssmReadyAt < W.now + 25) i.ssmReadyAt = W.now + 25; }); return awsOut({ VpcEndpoint: { VpcEndpointId: e.id, VpcEndpointType: "Interface", VpcId: A.vpc, ServiceName: s, State: "pending", PrivateDnsEnabled: true, CreationTimestamp: E.iso(W) } }, f); }
      if (op === "create-traffic-mirror-session") {
        const eni = f["network-interface-id"], tgt = f["traffic-mirror-target-id"], flt = f["traffic-mirror-filter-id"];
        const src = Object.values(W.hosts).find(x => x.eni === eni), dst = (A.mirrorTargets || []).find(t => t.id === tgt);
        if (!src) return awsErr("InvalidNetworkInterfaceID.NotFound", "CreateTrafficMirrorSession", `The networkInterface ID '${eni}' does not exist`);
        if (!dst) return awsErr("InvalidTrafficMirrorTargetId.NotFound", "CreateTrafficMirrorSession", `The traffic mirror target ID '${tgt}' does not exist`);
        const fl = (A.mirrorFilters || []).find(x => x.id === flt); if (!fl) return awsErr("InvalidTrafficMirrorFilterId.NotFound", "CreateTrafficMirrorSession", `The traffic mirror filter ID '${flt}' does not exist`);
        const id = "tms-" + E.hex(eni + tgt, 17); W.net.mirrors.push({ id, source: src.name, target: dst.host, filter: fl.bpf || null, vni: +(f["virtual-network-id"] || 7001) }); W.net._mirrorAt = W.net.packets.length;
        return awsOut({ TrafficMirrorSession: { TrafficMirrorSessionId: id, TrafficMirrorTargetId: tgt, TrafficMirrorFilterId: flt, NetworkInterfaceId: eni, OwnerId: A.account, PacketLength: 8500, SessionNumber: +(f["session-number"] || 1), VirtualNetworkId: +(f["virtual-network-id"] || 7001) } }, f);
      }
      if (op === "describe-traffic-mirror-targets") return awsOut({ TrafficMirrorTargets: (A.mirrorTargets || []).map(t => ({ TrafficMirrorTargetId: t.id, NetworkInterfaceId: W.hosts[t.host].eni, Type: "network-interface", Description: t.desc })) }, f);
      if (op === "describe-traffic-mirror-filters") return awsOut({ TrafficMirrorFilters: (A.mirrorFilters || []).map(x => ({ TrafficMirrorFilterId: x.id, Description: x.desc, IngressFilterRules: x.rules || [], EgressFilterRules: x.rules || [] })) }, f);
      if (op === "describe-traffic-mirror-sessions") return awsOut({ TrafficMirrorSessions: W.net.mirrors.map(m => ({ TrafficMirrorSessionId: m.id, NetworkInterfaceId: W.hosts[m.source].eni, VirtualNetworkId: m.vni })) }, f);
      if (op === "describe-network-interfaces") return awsOut({ NetworkInterfaces: Object.values(W.hosts).filter(x => x.eni).map(x => ({ NetworkInterfaceId: x.eni, PrivateIpAddress: x.ip, Description: x.name, Attachment: { InstanceId: x.instanceId } })) }, f);
      if (op === "describe-flow-logs") return awsOut({ FlowLogs: A.flowLogs ? [{ FlowLogId: "fl-" + E.hex("fl", 17), ResourceId: A.vpc, TrafficType: "ALL", LogDestinationType: "cloud-watch-logs", LogGroupName: "vpc-flow-logs", FlowLogStatus: "ACTIVE", MaxAggregationInterval: 60 }] : [] }, f);
      return err(`\naws: error: this lab simulates: aws ec2 describe-instances | describe-security-groups | authorize-security-group-ingress | revoke-security-group-ingress | associate-iam-instance-profile | describe-vpc-endpoints | create-vpc-endpoint | describe-flow-logs`, 252);
    }
    if (svc === "iam" && op === "list-instance-profiles") return awsOut({ InstanceProfiles: A.profiles.map(p => ({ InstanceProfileName: p.name, Arn: `arn:aws:iam::${A.account}:instance-profile/${p.name}`, Roles: [{ RoleName: p.role, Arn: `arn:aws:iam::${A.account}:role/${p.role}` }] })) }, f);
    if (svc === "iam" && op === "list-attached-role-policies") { const rn = a[a.indexOf("--role-name") + 1]; const p = A.profiles.find(x => x.role === rn); if (!p) return awsErr("NoSuchEntity", "ListAttachedRolePolicies", `The role with name ${rn} cannot be found.`); return awsOut({ AttachedPolicies: (p.policies || []).map(n => ({ PolicyName: n, PolicyArn: `arn:aws:iam::aws:policy/${n}` })) }, f); }
    if (svc === "ssm") {
      if (op === "describe-instance-information") return awsOut({ InstanceInformationList: A.instances.filter(i => ssmOnline(W, i)).map(i => ({ InstanceId: i.id, PingStatus: "Online", LastPingDateTime: E.iso(W).replace("Z", "+00:00"), AgentVersion: "3.3.1142.0", IsLatestVersion: false, PlatformType: "Linux", PlatformName: W.hosts[i.host].os.replace(/ LTS$/, ""), ResourceType: "EC2Instance", IPAddress: W.hosts[i.host].ip, ComputerName: "ip-" + W.hosts[i.host].ip.replace(/\./g, "-") + "." + A.region + ".compute.internal" })) }, f);
      if (op === "start-session") {
        const i = inst(f.target); if (!i) return awsErr("InvalidInstanceId", "StartSession", `Instance Id ${f.target} is not valid`);
        if (A.deny && A.deny.includes("ssm:StartSession")) return awsErr("AccessDeniedException", "StartSession", `User: ${A.user} is not authorized to perform: ssm:StartSession on resource: arn:aws:ec2:${A.region}:${A.account}:instance/${i.id} because no identity-based policy allows the ssm:StartSession action`);
        if (!ssmOnline(W, i)) return awsErr("TargetNotConnected", "StartSession", `${i.id} is not connected.`);
        const sid = "dev-" + E.hex(i.id + W.now, 17); A.sessions.push({ id: sid, target: i.id, at: W.now, user: A.user, doc: f["document-name"] || "SSM-SessionManagerRunShell" }); A.trail.push({ event: "StartSession", at: W.now, user: A.user, detail: `${i.id} ${f["document-name"] || "shell"}`, sid });
        const doc = f["document-name"];
        if (doc && /PortForwarding/.test(doc)) {
          const ps = {}; String(f.parameters || "").replace(/[{}"\[\]\s]/g, "").split(/,(?=\w+[=:])/).forEach(kv => { const m = kv.match(/^(\w+)[=:](.*)$/); if (m) ps[m[1]] = m[2]; });
          const lp = +ps.localPortNumber || +ps.portNumber, rp = +ps.portNumber, rh = ps.host || "localhost";
          if (!rp) return err("\nAn error occurred (InvalidParameters) when calling the StartSession operation: portNumber is required", 254);
          if (/ToRemoteHost/.test(doc) && !ps.host) return err("\nAn error occurred (InvalidParameters) when calling the StartSession operation: host is required for AWS-StartPortForwardingSessionToRemoteHost", 254);
          h.net.static = (h.net.static || []).filter(x => x.port !== lp).concat({ port: lp, bind: "127.0.0.1", proc: "session-manager-plugin", pid: pidOf(W), up: true, serve: (req, c2) => { const T = W.hosts[i.host]; const r = resolveHost(W, T, rh); if (r.err) return { status: 502, body: "" }; const x = connectHost(W, T, r.ip, rp, req, rh); return x.err ? { status: 502, body: "" } : x; }, ssm: { target: i.id, host: rh, port: rp, sid } });
          relisten(h); A.forwards.push({ local: lp, target: i.id, host: rh, port: rp, sid });
          return `\nStarting session with SessionId: ${sid}\nPort ${lp} opened for sessionId ${sid}.\nWaiting for connections...\n` + tx(ctx)("(the tunnel keeps running in the background in this lab; in a real terminal it holds the prompt, so you would open a second terminal)", "(ה-tunnel ממשיך לרוץ ברקע במעבדה הזאת; בטרמינל אמיתי הוא תופס את ה-prompt, אז היית פותח טרמינל שני)");
        }
        const T = W.hosts[i.host]; login(W, T, "ssm-user", h.name); T.ssmSession = sid; T.lastLogin = { via: "ssm", at: W.now };
        return `\nStarting session with SessionId: ${sid}\n` + tx(ctx)("(you are now ssm-user on the instance, with no SSH and no open inbound port; type exit to end the session)", "(אתה עכשיו ssm-user על ה-instance, בלי SSH ובלי port פתוח מבחוץ; הקלד exit כדי לסיים את ה-session)");
      }
      if (op === "describe-sessions") return awsOut({ Sessions: A.sessions.map(s => ({ SessionId: s.id, Target: s.target, Status: "Connected", StartDate: E.iso(W, s.at).replace("Z", "+00:00"), Owner: s.user, DocumentName: s.doc })) }, f);
      if (op === "terminate-session") return awsOut({ SessionId: a[a.indexOf("--session-id") + 1] }, f);
      return err("\naws: error: this lab simulates: aws ssm describe-instance-information | start-session | describe-sessions", 252);
    }
    if (svc === "cloudtrail" && op === "lookup-events") { const m = String(f["lookup-attributes"] || "").match(/AttributeValue=(\w+)/); const ev = A.trail.filter(x => !m || x.event === m[1]); return awsOut({ Events: ev.slice().reverse().map(x => ({ EventId: E.hex(x.event + x.at, 8) + "-" + E.hex(x.detail, 4), EventName: x.event, EventTime: E.iso(W, x.at).replace("Z", "+00:00"), Username: x.user.split("/").pop(), EventSource: x.event === "StartSession" ? "ssm.amazonaws.com" : "ec2.amazonaws.com", Resources: [{ ResourceType: x.event === "StartSession" ? "AWS::EC2::Instance" : "AWS::EC2::SecurityGroup", ResourceName: x.detail.split(" ")[0] }] })) }, f); }
    if (svc === "logs" && (op === "tail" || op === "filter-log-events")) { const grp = op === "tail" ? a[3] : f["log-group-name"]; if (grp !== "vpc-flow-logs" || !A.flowLogs) return awsErr("ResourceNotFoundException", op === "tail" ? "StartLiveTail" : "FilterLogEvents", "The specified log group does not exist."); const lines = flowLines(W).filter(l => !f["filter-pattern"] || String(f["filter-pattern"]).replace(/"/g, "").split(/\s+/).every(t => l.includes(t))); if (op === "tail") return lines.map(l => `${E.iso(W).slice(0, 19)}.000000+00:00 eni-flow ${l}`).join("\n"); return awsOut({ events: lines.map(l => ({ logStreamName: l.split(" ")[2], timestamp: W.startWall + W.now * 1000, message: l })) }, f); }
    if (svc === "configure") return err(tx(ctx)("aws configure is not needed here: the lab already gave you credentials (aws sts get-caller-identity)", "אין צורך ב-aws configure כאן: המעבדה כבר נתנה לך credentials (aws sts get-caller-identity)"));
    return err(`\nusage: aws [options] <command> <subcommand> [<subcommand> ...] [parameters]\naws: error: argument command: Invalid choice, valid choices in this lab: ec2, ssm, sts, iam, cloudtrail, logs`, 252);
  };
  // VPC Flow Logs (version 2 default format), built from the packets the world has seen
  function flowLines(W) {
    const A = W.aws; const agg = {};
    W.net.packets.forEach(p => {
      if (p.proto === "arp" || p.vx) return;
      const T = hostByIp(W, p.dst) || hostByIp(W, p.src); if (!T || !T.instanceId) return;
      const synOnly = p.flags === "S";
      const key = [p.src, p.dst, p.sport || 0, p.dport || 0, p.proto].join("|");
      const a = agg[key] = agg[key] || { p, n: 0, b: 0, start: p.t, end: p.t, eni: T.eni || "eni-" + E.hex(T.name, 17), dropped: false };
      a.n++; a.b += (p.len || 0) + 40; a.end = p.t;
      if (synOnly && p.dropReason === "sg") a.dropped = true;
    });
    return Object.values(agg).map(a => { const p = a.p; const num = { tcp: 6, udp: 17, icmp: 1 }[p.proto] || 0; const rej = a.dropped; const priv = (ip) => { const x = hostByIp(W, ip); return x && x.publicIp === ip ? x.ip : ip; }; return `2 ${A.account} ${a.eni} ${priv(p.src)} ${priv(p.dst)} ${p.sport || 0} ${p.dport || 0} ${num} ${a.n} ${a.b} ${Math.floor((W.startWall / 1000) + a.start)} ${Math.floor((W.startWall / 1000) + a.end) + 1} ${rej ? "REJECT" : "ACCEPT"} OK`; });
  }
  E.flowLines = flowLines;
  C["session-manager-plugin"] = () => "The Session Manager plugin was installed successfully. Use the AWS CLI to start a session.";
  C.gcloud = (a, ctx) => {
    const W = ctx.W, G = W.gcp; if (!G) return err("ERROR: (gcloud) You do not currently have an active account selected.\nPlease run:\n\n  $ gcloud auth login", 1);
    if (a[1] === "compute" && a[2] === "ssh") {
      const vm = a[3]; const T = G.vms && G.vms[vm] && W.hosts[G.vms[vm].host]; if (!T) return err(`ERROR: (gcloud.compute.ssh) Could not fetch resource:\n - The resource 'projects/${G.project}/zones/${G.zone}/instances/${vm}' was not found`);
      if (a.includes("--tunnel-through-iap")) { if (!G.vms[vm].iapFirewall) return err(`ERROR: (gcloud.compute.start-iap-tunnel) Error while connecting [4003: 'failed to connect to backend']. Please ensure that your firewall rule allows ingress from 35.235.240.0/20 on port 22.\nkex_exchange_identification: Connection closed by remote host\nConnection closed by UNKNOWN port 65535`); login(W, T, G.user || "dev", E.host(W).name); T.lastLogin = { via: "iap", at: W.now }; return `External IP address was not found; defaulting to using IAP tunneling.\n` + motd(W, T); }
      return err(`ssh: connect to host ${G.vms[vm].publicIp || "None"} port 22: Connection timed out\nERROR: (gcloud.compute.ssh) [/usr/bin/ssh] exited with return code [255].`);
    }
    if (a[1] === "compute" && a[2] === "firewall-rules" && a[3] === "create") { const vm = Object.keys(G.vms || {})[0]; if (/35\.235\.240\.0\/20/.test(a.join(" ")) && /22/.test(a.join(" "))) { Object.values(G.vms).forEach(v => { v.iapFirewall = true; }); return `Creating firewall...done.\nNAME           NETWORK  DIRECTION  PRIORITY  ALLOW   DENY  DISABLED\n${E.pad(a[4] || "allow-iap-ssh", 15)}default  INGRESS    1000      tcp:22        False`; } return err("ERROR: (gcloud.compute.firewall-rules.create) this lab only simulates a rule that allows tcp:22 from 35.235.240.0/20 (IAP)"); }
    return err("ERROR: (gcloud) this lab simulates: gcloud compute ssh VM --tunnel-through-iap, gcloud compute firewall-rules create");
  };
  C.az = (a, ctx) => {
    const W = ctx.W, Z = W.azure; if (!Z) return err("Please run 'az login' to setup account.");
    if ((a[1] === "ssh" && a[2] === "vm") || (a[1] === "network" && a[2] === "bastion" && a[3] === "ssh")) {
      const n = a[a.indexOf("--name") + 1] || a[a.indexOf("-n") + 1]; const vm = (Z.vms || {})[a[1] === "ssh" ? n : Object.keys(Z.vms)[0]]; if (!vm) return err(`(ResourceNotFound) The Resource 'Microsoft.Compute/virtualMachines/${n}' under resource group was not found.`);
      if (a[1] === "ssh" && !vm.aadLogin) return err(`(AADSSHLoginForLinux extension not installed) Use 'az vm extension set --publisher Microsoft.Azure.ActiveDirectory --name AADSSHLoginForLinux' first.`);
      const T = W.hosts[vm.host]; login(W, T, Z.user || "dev@contoso.com", E.host(W).name); T.lastLogin = { via: a[1] === "ssh" ? "az-ssh" : "bastion", at: W.now }; return motd(W, T);
    }
    return err("az: this lab simulates: az ssh vm -n VM -g RG, az network bastion ssh --name BASTION --resource-group RG --target-resource-id ID --auth-type AAD");
  };

  // ---------------- traffic mirroring (copies of a host's packets to an IDS host over VXLAN) ----------------
  // a lab can move its own world on every tick (scripted traffic, a scanner...): lab.netTick(W, E, dt)
  E.ticks.push(function labNetTick(W, dt) { if (W.lab && typeof W.lab.netTick === "function" && W.net) W.lab.netTick(W, E, dt); });
  E.ticks.push(function mirrorTick(W) {
    if (!W.net || !W.net.mirrors || !W.net.mirrors.length) return;
    const from = W.net._mirrorAt || 0; const now = W.net.packets.length; if (now <= from) { W.net._mirrorAt = now; return; }
    W.net.packets.slice(from).forEach(p => {
      if (p.vx) return;
      W.net.mirrors.forEach(m => {
        const src = W.hosts[m.source], tgt = W.hosts[m.target]; if (!src || !tgt) return;
        if (!(p.seenBy || []).includes(src.name)) return;
        if (m.filter && !bpf(m.filter)(p)) return;
        const priv = (ip) => { const x = hostByIp(W, ip); return x && x.publicIp === ip ? x.ip : ip; };
        const cp = Object.assign({}, p, { src: priv(p.src), dst: priv(p.dst), seenBy: [tgt.name], vx: { src: src.ip, sport: 30000 + (p.id % 20000), dst: tgt.ip, vni: m.vni || 7001 }, id: W.net.seq++ });
        W.net.packets.push(cp);
        // a tiny IDS: alerts in /var/log/suricata/fast.log
        if (tgt.ids) tgt.ids.forEach(rule => { if (rule.match(p)) { const line = `${E.wall(W).toISOString().slice(5, 10).replace("-", "/")}/2026-${ts(W, p.t)}  [**] [1:${rule.sid}:${rule.rev || 1}] ${rule.msg} [**] [Classification: ${rule.cls || "Potentially Bad Traffic"}] [Priority: ${rule.prio || 2}] {${p.proto.toUpperCase()}} ${cp.src}:${cp.sport} -> ${cp.dst}:${cp.dport}\n`; const fp = "/var/log/suricata/fast.log"; tgt.fs[fp] = (tgt.fs[fp] || "") + line; } });
      });
    });
    W.net._mirrorAt = W.net.packets.length;
  });

  // ---------------- teacher notes ----------------
  E.explain.push(function (argv, W) {
    const h = W.hosts[W.at]; if (!h || !h.net) return;
    let v = argv[0]; let a = argv; if (v === "sudo") { a = argv.slice(1); v = a[0]; }
    const s = a.join(" ");
    const N = (key, en, he) => ({ key, en, he });
    if (v === "ip" && /^ip (a|addr|address)\b/.test(s)) return N("n-ipa", "<b>ip a</b> lists interfaces and their addresses. Check three things: the interface is <b>UP</b>, it has an <b>inet</b> address, and the <b>/24</b> (prefix) tells you which neighbours are reachable directly, without a router.", "<b>ip a</b> מציג את הכרטיסים והכתובות שלהם. בדוק שלושה דברים: הכרטיס <b>UP</b>, יש לו כתובת <b>inet</b>, וה-<b>/24</b> (ה-prefix) אומר אילו שכנים זמינים ישירות, בלי router.");
    if (v === "ip" && /^ip (r|ro|route)\b/.test(s) && /\b(add|del|replace)\b/.test(s)) return N("n-iproute-add", "A route added with <b>ip route add</b> lives only in the kernel's memory: a reboot or a network restart removes it. Make it permanent where the network is defined (netplan, the cloud route table, your IaC).", "route שהוספת עם <b>ip route add</b> חי רק בזיכרון של ה-kernel: reboot או restart לרשת מוחקים אותו. כדי שיישאר, מגדירים אותו איפה שהרשת מוגדרת (netplan, טבלת ה-routes בענן, ה-IaC שלך).");
    if (v === "ip" && /^ip (r|ro|route)\b/.test(s)) return N("n-ipr", "<b>ip route</b> is the kernel's map: for each destination, which interface and which next hop (<b>via</b>). The most specific match (longest prefix) wins, and <b>default</b> catches everything else. No matching line = <i>Network is unreachable</i>.", "<b>ip route</b> הוא המפה של ה-kernel: לכל יעד, איזה כרטיס ואיזה hop הבא (<b>via</b>). ההתאמה הכי מדויקת (ה-prefix הארוך ביותר) מנצחת, ו-<b>default</b> תופס את כל השאר. אין שורה מתאימה = <i>Network is unreachable</i>.");
    if (v === "ping") return N("n-ping", "<b>ping</b> sends ICMP echo. A reply proves the route works both ways. No reply proves less than you think: many firewalls and clouds drop ICMP while TCP works fine. Test the real port too (curl, nc).", "<b>ping</b> שולח ICMP echo. תשובה מוכיחה שה-route עובד בשני הכיוונים. אין תשובה מוכיח פחות ממה שנדמה: הרבה firewalls ועננים חוסמים ICMP כש-TCP עובד מצוין. תבדוק גם את ה-port האמיתי (curl, nc).");
    if (v === "dig") return N("n-dig", "<b>dig</b> asks the DNS server directly and shows the whole answer: <b>status</b> (NOERROR / NXDOMAIN / SERVFAIL), the record and its TTL, and which <b>SERVER</b> answered. It skips /etc/hosts, so it can disagree with what your apps see (<code>getent hosts</code>).", "<b>dig</b> שואל את שרת ה-DNS ישירות ומראה את כל התשובה: <b>status</b> (NOERROR / NXDOMAIN / SERVFAIL), הרשומה וה-TTL שלה, ואיזה <b>SERVER</b> ענה. הוא מדלג על /etc/hosts, אז הוא יכול לא להסכים עם מה שהאפליקציות רואות (<code>getent hosts</code>).");
    if (v === "cat" && /resolv\.conf/.test(s)) return N("n-resolv", "<b>/etc/resolv.conf</b> tells every program which DNS servers to ask (<b>nameserver</b>, up to 3, tried in order, 5 s timeout each) and which domains to try for short names (<b>search</b>).", "<b>/etc/resolv.conf</b> אומר לכל תוכנה את מי לשאול ב-DNS (<b>nameserver</b>, עד 3, לפי הסדר, 5 שניות timeout לכל אחד) ואילו דומיינים לנסות לשמות קצרים (<b>search</b>).");
    if (v === "tee") return N("n-tee", "Why <code>| sudo tee</code>: in <code>sudo echo x &gt; file</code> the <b>shell</b> opens the file for the redirect, as you, before sudo even runs. <code>tee</code> is the program that writes the file, so running it with sudo gives the write root's permissions.", "למה <code>| sudo tee</code>: ב-<code>sudo echo x &gt; file</code> ה-<b>shell</b> פותח את הקובץ בשביל ההפניה, בתור המשתמש שלך, עוד לפני ש-sudo רץ. <code>tee</code> היא התוכנה שכותבת לקובץ, אז כשמריצים אותה עם sudo הכתיבה מקבלת הרשאות root.");
    if (v === "ss" || v === "netstat") return N("n-ss", "<b>ss -tlnp</b>: t = TCP, l = listening, n = numbers (no name lookups), p = process. Read the Local Address: <b>0.0.0.0:8080</b> accepts from anywhere, <b>127.0.0.1:8080</b> only from this same machine. The process column needs sudo.", "<b>ss -tlnp</b>: t = TCP, l = מאזין, n = מספרים (בלי תרגום שמות), p = תהליך. קרא את ה-Local Address: <b>0.0.0.0:8080</b> מקבל מכל מקום, <b>127.0.0.1:8080</b> רק מאותה מכונה. עמודת התהליך צריכה sudo.");
    if (v === "iptables") return N("n-iptables", "iptables reads a chain top to bottom and stops at the first rule that matches. <b>DROP</b> throws the packet away silently (the client waits for a timeout), <b>REJECT</b> answers with an error (the client fails at once). <b>-v</b> shows packet counters: a counter that grows while you test is the rule that hits you.", "iptables קורא chain מלמעלה למטה ונעצר בחוק הראשון שמתאים. <b>DROP</b> זורק את הפאקטה בשקט (הלקוח מחכה ל-timeout), <b>REJECT</b> עונה עם שגיאה (הלקוח נכשל מיד). <b>-v</b> מציג מוני פאקטות: מונה שעולה בזמן שאתה בודק הוא החוק שפוגע בך.");
    if (v === "systemctl" && /reload/.test(s)) return N("n-reload", "<b>reload</b> asks nginx to read its config again without dropping connections: new workers start with the new config, old ones finish their requests. If the new config is broken, nginx keeps running the old one. Always <code>nginx -t</code> first.", "<b>reload</b> מבקש מ-nginx לקרוא את ההגדרות מחדש בלי לנתק חיבורים: workers חדשים עולים עם ההגדרות החדשות, והישנים מסיימים את הבקשות שלהם. אם ההגדרות החדשות שבורות, nginx ממשיך לרוץ עם הישנות. תמיד קודם <code>nginx -t</code>.");
    if (v === "systemctl") return N("n-systemctl", "A program reads its config file when it <b>starts</b>. Editing the file changes nothing until you restart (or reload) the service. <b>systemctl status</b> shows whether it runs, since when, and its last log lines.", "תוכנה קוראת את קובץ ההגדרות שלה כשהיא <b>עולה</b>. שינוי בקובץ לא משנה כלום עד שעושים restart (או reload) לשירות. <b>systemctl status</b> מראה אם הוא רץ, ממתי, ואת שורות הלוג האחרונות שלו.");
    if (v === "journalctl") return N("n-journal", "<b>journalctl -u name</b> shows one service's logs from systemd's journal: start, stop, crash messages and whatever the program printed. Add <code>-n 50</code> for the last lines, <code>-f</code> to follow.", "<b>journalctl -u name</b> מציג את הלוגים של שירות אחד מה-journal של systemd: עלייה, עצירה, הודעות קריסה וכל מה שהתוכנה הדפיסה. הוסף <code>-n 50</code> לשורות האחרונות, <code>-f</code> כדי לעקוב.");
    if (v === "nginx" && /-t/.test(s)) return N("n-nginx-t", "<b>nginx -t</b> parses every config file and checks certificates exist, without touching the running server. It is the seatbelt before every reload.", "<b>nginx -t</b> קורא את כל קבצי ההגדרות ובודק שהתעודות קיימות, בלי לגעת בשרת שרץ. זו חגורת הבטיחות לפני כל reload.");
    if (v === "traceroute" || v === "tracepath") return N("n-trace", "traceroute sends probes with TTL 1, 2, 3... Each router that drops a probe because its TTL hit zero answers <i>time exceeded</i>, so you see every hop. <b>* * *</b> only means that hop didn't answer: many routers rate-limit or ignore these probes and still forward traffic. The path is broken only if <b>every</b> hop after some point is silent and the target never answers.", "traceroute שולח בדיקות עם TTL של 1, 2, 3... כל router שזורק בדיקה כי ה-TTL שלה הגיע לאפס עונה <i>time exceeded</i>, וכך רואים כל hop. <b>* * *</b> אומר רק שה-hop הזה לא ענה: הרבה routers מגבילים או מתעלמים מהבדיקות האלה ועדיין מעבירים תעבורה. הדרך שבורה רק אם <b>כל</b> ה-hops מנקודה מסוימת שותקים והיעד אף פעם לא עונה.");
    if (v === "mtr") return N("n-mtr", "<b>mtr</b> is traceroute plus ping, many times. Read loss from the bottom up: loss at a middle hop that does <b>not</b> continue to the hops after it is just that router rate-limiting ICMP. Real loss shows on the last line too.", "<b>mtr</b> הוא traceroute ועוד ping, הרבה פעמים. קוראים את ה-loss מלמטה למעלה: loss ב-hop באמצע שלא <b>ממשיך</b> ל-hops שאחריו הוא רק router שמגביל ICMP. loss אמיתי מופיע גם בשורה האחרונה.");
    if (v === "tcpdump") return N("n-tcpdump", "Read a TCP connection in tcpdump by its flags: <b>[S]</b> SYN (client says hello), <b>[S.]</b> SYN-ACK (server agrees), <b>[.]</b> ACK, <b>[P.]</b> data, <b>[F.]</b> close, <b>[R.]</b> reset (\"nobody here\"). SYN repeated with no answer = something drops it. SYN answered by R = the host is there and the port is closed. Use <b>-nn</b> so it doesn't slow down doing DNS lookups.", "קוראים חיבור TCP ב-tcpdump לפי ה-flags: <b>[S]</b> SYN (הלקוח אומר שלום), <b>[S.]</b> SYN-ACK (השרת מסכים), <b>[.]</b> ACK, <b>[P.]</b> מידע, <b>[F.]</b> סגירה, <b>[R.]</b> reset (\"אין כאן אף אחד\"). SYN שחוזר בלי תשובה = משהו זורק אותו. SYN שנענה ב-R = המחשב קיים וה-port סגור. השתמש ב-<b>-nn</b> כדי שלא יאט בגלל חיפושי DNS.");
    if (v === "ssh" && / -J |ProxyJump/.test(s)) return N("n-ssh-j", "<b>ssh -J bastion target</b> opens a tunnel <b>through</b> the bastion and runs the SSH session to the target from your laptop, end to end. Your private key never leaves the laptop, and the bastion only forwards encrypted bytes.", "<b>ssh -J bastion target</b> פותח tunnel <b>דרך</b> ה-bastion ומריץ את ה-SSH ליעד מהלפטופ שלך, מקצה לקצה. המפתח הפרטי לא עוזב את הלפטופ, וה-bastion רק מעביר בייטים מוצפנים.");
    if (v === "ssh") return N("n-ssh", "SSH happens in order: DNS, TCP connect to port 22 (a timeout here is network or security group), host key check, then login with your key. <i>Permission denied (publickey)</i> means the network is fine: the user name or the key is wrong.", "SSH קורה לפי הסדר: DNS, חיבור TCP ל-port 22 (timeout כאן זה רשת או security group), בדיקת מפתח השרת, ואז כניסה עם המפתח שלך. <i>Permission denied (publickey)</i> אומר שהרשת בסדר: שם המשתמש או המפתח לא נכונים.");
    if (v === "chmod") return N("n-chmod", "<b>600</b> = owner can read and write, group and others nothing. Digits are owner/group/others, each a sum of read 4 + write 2 + execute 1. SSH refuses a private key that anyone else can read.", "<b>600</b> = לבעלים קריאה וכתיבה, לקבוצה ולשאר כלום. הספרות הן בעלים/קבוצה/אחרים, כל אחת סכום של קריאה 4 + כתיבה 2 + הרצה 1. SSH מסרב למפתח פרטי שמישהו אחר יכול לקרוא.");
    if (v === "aws" && /ssm start-session/.test(s)) return N("n-ssm", "Session Manager works the other way around: the SSM agent on the instance opens an <b>outbound</b> HTTPS connection to AWS, and your session rides on it. No inbound port, no SSH keys, and every session is authorized by IAM and logged in CloudTrail.", "Session Manager עובד הפוך: ה-SSM agent על ה-instance פותח חיבור HTTPS <b>יוצא</b> ל-AWS, וה-session שלך נוסע עליו. בלי port נכנס, בלי מפתחות SSH, וכל session מאושר ב-IAM ונרשם ב-CloudTrail.");
    if (v === "aws" && /security-group/.test(s)) return N("n-sg", "A security group is a stateful allow-list in front of the instance's network card: anything not allowed is dropped silently, before the VM sees it. That is why a blocked SSH port gives a <b>timeout</b>, not \"refused\".", "Security group הוא רשימת היתרים stateful מול כרטיס הרשת של ה-instance: מה שלא מותר נזרק בשקט, עוד לפני שה-VM רואה אותו. לכן port של SSH חסום נותן <b>timeout</b>, ולא \"refused\".");
    if (v === "openssl") return N("n-openssl", "<b>openssl s_client</b> shows the certificate the server really sends for a given name (<code>-servername</code> = SNI). Compare its <b>Subject Alternative Name</b> list with the name clients use: they must match.", "<b>openssl s_client</b> מראה את התעודה שהשרת באמת שולח לשם מסוים (<code>-servername</code> = SNI). השווה את רשימת ה-<b>Subject Alternative Name</b> שלה לשם שהלקוחות משתמשים בו: הם חייבים להתאים.");
    if (v === "getent") return N("n-getent", "<b>getent hosts</b> resolves a name the way your programs do (nsswitch: /etc/hosts first, then DNS). When dig and your app disagree, getent tells you what the app really gets.", "<b>getent hosts</b> מתרגם שם כמו שהתוכנות שלך עושות (nsswitch: קודם /etc/hosts, אחר כך DNS). כש-dig והאפליקציה לא מסכימים, getent אומר לך מה האפליקציה באמת מקבלת.");
    if (v === "nc") return N("n-nc", "<b>nc -zv host port</b> only tries the TCP handshake and reports: <i>succeeded</i>, <i>Connection refused</i> (host answered, port closed) or <i>timed out</i> (something dropped it). The fastest way to test a port without a client for that protocol.", "<b>nc -zv host port</b> רק מנסה את לחיצת היד של TCP ומדווח: <i>succeeded</i>, <i>Connection refused</i> (המחשב ענה, ה-port סגור) או <i>timed out</i> (משהו זרק את זה). הדרך הכי מהירה לבדוק port בלי client לאותו פרוטוקול.");
  });

  // ---------------- task-check helpers ----------------
  E.queryExt.push(function (Q, W) {
    Q.net = {
      host: (n) => W.hosts[n] || null,
      listening: (hn, port, bind) => { const h = W.hosts[hn]; return !!(h && h.net && h.net.listen.some(l => l.up !== false && +l.port === +port && (!bind || l.bind === bind))); },
      listener: (hn, port) => { const h = W.hosts[hn]; return h && h.net ? h.net.listen.find(l => +l.port === +port) || null : null; },
      service: (hn, s) => { const h = W.hosts[hn]; return h && h.services ? h.services[s] || null : null; },
      route: (hn, ip) => { const h = W.hosts[hn]; return h && h.net ? routeLookup(h, ip) : null; },
      path: (hn, ip, proto, port) => { const h = W.hosts[hn]; return h && h.net ? pathTo(W, h, ip, proto || "tcp", port || 0, { dry: true }) : null; },
      reach: (hn, ip, port) => { const h = W.hosts[hn]; if (!h || !h.net) return false; const p = pathTo(W, h, ip, "tcp", port, { dry: true }); return p.verdict === "ok" || p.verdict === "local"; },
      resolves: (hn, name) => { const h = W.hosts[hn]; if (!h || !h.net) return null; const save = W.net.packets.length; const r = resolveHost(W, h, name, null, {}); W.net.packets.length = save; return r.err ? null : r.ip; },
      fw: (hn, chain) => { const h = W.hosts[hn]; return h && h.net ? h.net.fw.filter(r => !chain || r.chain === chain) : []; },
      file: (hn, p) => { const h = W.hosts[hn]; return h ? E.read(W, p, h) : null; },
      mode: (hn, p) => { const h = W.hosts[hn]; return h && h.modes ? h.modes[E.norm(W, p, h)] || "644" : "644"; },
      ranOn: (hn, re) => W.hist.some(x => x.host === hn && re.test(x.cmd)),
      packets: (pred) => W.net.packets.filter(pred || (() => true)),
      pcap: (hn, p) => { const h = W.hosts[hn]; return h && h.pcaps ? h.pcaps[E.norm(W, p, h)] || null : null; },
      iface: (hn, n) => { const h = W.hosts[hn]; return h && h.net ? h.net.ifaces.find(i => i.name === n) : null; },
      sg: (id) => W.aws ? W.aws.sgs.find(g => g.id === id) : null,
      instance: (id) => W.aws ? W.aws.instances.find(i => i.id === id || i.name === id) : null,
      ssmOnline: (id) => { const i = W.aws && W.aws.instances.find(x => x.id === id || x.name === id); return !!(i && ssmOnline(W, i)); }
    };
  });
})();
