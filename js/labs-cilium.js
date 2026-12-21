/* Labs engine: Cilium and Hubble on top of the simulated cluster (js/labs-k8s.js).
   What is real here:
   - Cilium agent pods (DaemonSet cilium in kube-system), cilium-envoy, cilium-operator, CoreDNS, and Hubble Relay after `cilium hubble enable`.
   - Policy enforcement for every connection in the world (kubectl exec curl/wget, the controllers' background traffic, checks):
     CiliumNetworkPolicy + CiliumClusterwideNetworkPolicy + Kubernetes NetworkPolicy, combined like Cilium does
     (a pod selected by any policy for a direction is default-deny there; any allow rule from any policy lets traffic in; deny rules win).
     Identities come from the pod's labels + namespace, not from IPs.
   - L7: toPorts.rules.http (method/path regex). A disallowed request gets HTTP 403 "Access denied" from Envoy; an L3/L4 drop is a timeout.
   - DNS: toFQDNs only matches IPs learned by Cilium's DNS proxy, so it needs an egress rule to kube-dns with rules.dns.
   - Hubble: a flow log of every connection attempt (policy-verdict, drop, trace, L7 http/dns events) and `hubble observe` filters.
   - kube-proxy replacement: services are served by eBPF (cilium-dbg service list), with no KUBE-SVC iptables chains.
   Output follows Cilium 1.17 / cilium-cli 0.18 / Hubble CLI 1.17 shapes.
   State: c.cilium = { ver, kpr, relay, ui, pf, cfg, flows: [], seq, fqdn: { podUid: { name: { ip, at, ttl } } } }; W.cilTraffic = [generators]; W.cilShown = { flowId: 1 } */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;
  const err = (out, code) => ({ err: true, code: code || 1, out });
  const VER = "1.17.6";
  const MAXFLOWS = 4095;

  // ---------------- kinds: the Cilium CRDs ----------------
  const baseKindOf = E.kindOf;
  const XK = {};
  [["CiliumNetworkPolicy", "ciliumnetworkpolicies", ["cnp", "ciliumnp", "ciliumnetworkpolicy"], true, "cilium.io/v2"],
   ["CiliumClusterwideNetworkPolicy", "ciliumclusterwidenetworkpolicies", ["ccnp", "ciliumclusterwidenetworkpolicy"], false, "cilium.io/v2"],
   ["CiliumEndpoint", "ciliumendpoints", ["cep", "ciliumep", "ciliumendpoint"], true, "cilium.io/v2"],
   ["CiliumIdentity", "ciliumidentities", ["ciliumid", "ciliumidentity"], false, "cilium.io/v2"]]
    .forEach(([kind, plural, short, nsd, api]) => { const d = { kind, plural, nsd, api }; [kind.toLowerCase(), plural].concat(short).forEach(k => { if (!baseKindOf(k)) XK[k] = d; }); });
  E.kindOf = (s) => baseKindOf(s) || XK[String(s || "").toLowerCase()] || XK[String(s || "").toLowerCase().split(".")[0]];

  // ---------------- small helpers ----------------
  const num = (s) => { let h = 2166136261; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; return h >>> 0; };
  const MONS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const p2 = (n) => String(n).padStart(2, "0");
  const padR = (s, n) => { s = String(s); return s.length >= n ? s + " " : s + " ".repeat(n - s.length); };
  const running = (p) => p.status.phase === "Running" && !p.metadata.deletionTimestamp;
  const inPod = (ctx) => ctx.from && ctx.from.kind === "pod" && ctx.from.pod && ctx.from.pod.spec ? ctx.from : null;
  const isAgent = (p) => p && (p.metadata.labels || {})["k8s-app"] === "cilium";
  const ipToInt = (ip) => String(ip).split(".").reduce((a, x) => (a * 256) + (+x || 0), 0);
  const inCidr = (ip, cidr) => { if (!ip || !cidr) return false; const [base, bits] = String(cidr).split("/"); const b = bits == null ? 32 : +bits; if (b === 0) return true; const m = Math.pow(2, 32) - Math.pow(2, 32 - b); return (ipToInt(ip) & m) >>> 0 === (ipToInt(base) & m) >>> 0; };
  const clusterOf = (W, from) => from && from.cluster ? W.clusters[from.cluster] : E.cluster(W);
  const cil = (c) => c && c.cilium;

  // ---------------- identities ----------------
  const SYS_LABELS = /^(pod-template-hash|controller-revision-hash|pod-template-generation|statefulset\.kubernetes\.io\/pod-name|apps\.kubernetes\.io\/pod-index)$/;
  function nsLabels(c, ns) { const o = E.find(c, "Namespace", ns); return Object.assign({ "kubernetes.io/metadata.name": ns }, (o && o.metadata.labels) || {}); }
  // the labels Cilium uses for identity and for policy selectors (without the source prefix)
  function idLabels(c, pod) {
    const l = {};
    Object.entries(pod.metadata.labels || {}).forEach(([k, v]) => { if (!SYS_LABELS.test(k)) l[k] = String(v); });
    l["io.kubernetes.pod.namespace"] = pod.metadata.namespace;
    l["io.cilium.k8s.policy.serviceaccount"] = pod.spec.serviceAccountName || "default";
    l["io.cilium.k8s.policy.cluster"] = "default";
    Object.entries(nsLabels(c, pod.metadata.namespace)).forEach(([k, v]) => { l["io.cilium.k8s.namespace.labels." + k] = String(v); });
    return l;
  }
  function identityOf(c, pod) {
    if (pod.spec.hostNetwork) return 1;
    const l = idLabels(c, pod); const key = Object.keys(l).sort().map(k => k + "=" + l[k]).join(";");
    return 1000 + (num(key) % 64000);
  }
  const epIdOf = (pod) => 100 + (num(pod.metadata.uid || pod.metadata.name) % 3900);
  const labelList = (l) => Object.keys(l).sort().map(k => "k8s:" + k + "=" + l[k]);
  function epOf(c, pod) {
    return { ns: pod.metadata.namespace, pod: pod.metadata.name, ip: pod.status.podIP || "", id: identityOf(c, pod), labels: labelList(idLabels(c, pod)), node: pod.spec.nodeName, epid: epIdOf(pod), app: (pod.metadata.labels || {}).app || (pod.metadata.labels || {})["k8s-app"] || "", uid: pod.metadata.uid };
  }
  const epWorld = (ip, name) => ({ world: true, ip, name: name || null, id: 2, labels: ["reserved:world"], app: "" });
  const epHost = (ip) => ({ host: true, ip, id: 1, labels: ["reserved:host"], app: "" });

  // ---------------- selectors (Cilium label selectors accept k8s:/any: prefixes) ----------------
  const normKey = (k) => String(k).replace(/^(k8s|any|reserved|container|cidr|fqdn):/, "");
  function selMatch(sel, labels) {
    if (!sel) return true;
    for (const [k, v] of Object.entries(sel.matchLabels || {})) if (labels[normKey(k)] !== String(v)) return false;
    for (const e of sel.matchExpressions || []) if (!E.matchExpr(Object.assign({}, e, { key: normKey(e.key), values: e.values || [] }), labels)) return false;
    return true;
  }
  const selHasNs = (sel) => Object.keys((sel && sel.matchLabels) || {}).concat(((sel && sel.matchExpressions) || []).map(e => e.key)).some(k => normKey(k) === "io.kubernetes.pod.namespace");
  function patMatch(pat, name) {
    pat = String(pat || "").toLowerCase().replace(/\.$/, ""); name = String(name || "").toLowerCase().replace(/\.$/, "");
    if (pat === "*") return true;
    const re = new RegExp("^" + pat.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*\*\\\./g, "(?:[-a-z0-9_]+\\.)+").replace(/\*/g, "[-a-z0-9_]*") + "$");
    return re.test(name);
  }
  const fqdnSelMatch = (s, name) => s.matchName ? String(s.matchName).toLowerCase().replace(/\.$/, "") === String(name).toLowerCase().replace(/\.$/, "") : s.matchPattern ? patMatch(s.matchPattern, name) : false;

  // ---------------- policy repository ----------------
  const SPEC_KEYS = ["endpointSelector", "nodeSelector", "ingress", "ingressDeny", "egress", "egressDeny", "labels", "description", "enableDefaultDeny", "log"];
  const IN_KEYS = ["fromEndpoints", "fromRequires", "fromCIDR", "fromCIDRSet", "fromEntities", "fromGroups", "fromNodes", "toPorts", "icmps", "authentication"];
  const EG_KEYS = ["toEndpoints", "toRequires", "toCIDR", "toCIDRSet", "toEntities", "toServices", "toFQDNs", "toGroups", "toNodes", "toPorts", "icmps", "authentication"];
  const TP_KEYS = ["ports", "rules", "terminatingTLS", "originatingTLS", "serverNames", "listener"];
  const PORT_KEYS = ["port", "endPort", "protocol"];
  // what the agent would reject (the policy is stored, but VALID=False and it is not enforced)
  function cnpInvalid(o) {
    const specs = [].concat(o.spec ? [o.spec] : [], o.specs || []);
    if (!specs.length) return "Invalid CiliumNetworkPolicy spec(s): empty policy";
    for (const s of specs) {
      if (!s.endpointSelector && !s.nodeSelector) return "Invalid CiliumNetworkPolicy spec: rule must have one of EndpointSelector or NodeSelector";
      for (const r of [].concat(s.egress || [], s.egressDeny || [])) if (r && r.toFQDNs && (r.toEndpoints || r.toEntities || r.toCIDR || r.toCIDRSet)) return "Invalid CiliumNetworkPolicy spec: combining ToFQDNs with other L3 selectors in the same rule is not supported";
    }
    return null;
  }
  // what the API server rejects (CRD structural schema, strict field validation)
  function cnpSchemaError(o, file) {
    const kind = o.kind, name = (o.metadata || {}).name;
    const unknown = (path) => `Error from server (BadRequest): error when creating "${file}": ${kind} in version "v2" cannot be handled as a ${kind}: strict decoding error: unknown field "${path}"`;
    const specs = [].concat(o.spec ? [["spec", o.spec]] : [], (o.specs || []).map((s, i) => [`specs[${i}]`, s]));
    for (const [sp, s] of specs) {
      if (!s || typeof s !== "object") continue;
      for (const k of Object.keys(s)) if (!SPEC_KEYS.includes(k)) return unknown(`${sp}.${k}`);
      for (const dir of ["ingress", "ingressDeny", "egress", "egressDeny"]) {
        const rules = s[dir]; if (rules == null) continue;
        if (!Array.isArray(rules)) return `The ${kind} "${name}" is invalid: ${sp}.${dir}: Invalid value: "object": ${sp}.${dir} in body must be of type array: "object"`;
        for (let i = 0; i < rules.length; i++) {
          const r = rules[i] || {}; const keys = /^ingress/.test(dir) ? IN_KEYS : EG_KEYS;
          for (const k of Object.keys(r)) if (!keys.includes(k)) return unknown(`${sp}.${dir}[${i}].${k}`);
          for (let j = 0; j < (r.toPorts || []).length; j++) {
            const tp = r.toPorts[j] || {};
            for (const k of Object.keys(tp)) if (!TP_KEYS.includes(k)) return unknown(`${sp}.${dir}[${i}].toPorts[${j}].${k}`);
            for (let m = 0; m < (tp.ports || []).length; m++) {
              const p = tp.ports[m] || {}; const path = `${sp}.${dir}[${i}].toPorts[${j}].ports[${m}]`;
              for (const k of Object.keys(p)) if (!PORT_KEYS.includes(k)) return unknown(`${path}.${k}`);
              if (typeof p.port === "number") return `The ${kind} "${name}" is invalid: ${path}.port: Invalid value: "integer": ${path}.port in body must be of type string: "integer"`;
              if (p.protocol && !/^(TCP|UDP|SCTP|ICMP|ICMPV6|ANY)$/.test(p.protocol)) return `The ${kind} "${name}" is invalid: ${path}.protocol: Unsupported value: "${p.protocol}": supported values: "TCP", "UDP", "SCTP", "ICMP", "ICMPV6", "ANY"`;
            }
          }
        }
      }
    }
    return null;
  }
  E.ciliumInvalid = cnpInvalid;
  { const baseApply = E.applyObj;
    E.applyObj = function (W, c, o, ns, file, mode) {
      if (o && /^Cilium(Clusterwide)?NetworkPolicy$/.test(o.kind) && o.apiVersion === "cilium.io/v2") { const e = cnpSchemaError(o, file || "STDIN"); if (e) return { err: e }; }
      return baseApply(W, c, o, ns, file, mode);
    };
  }
  // every Cilium rule that applies in the cluster: [{kind, name, ns|null, spec, uid}]
  function cRules(c) {
    const out = [];
    E.list(c, "CiliumNetworkPolicy").concat(E.list(c, "CiliumClusterwideNetworkPolicy")).forEach(o => {
      if (cnpInvalid(o)) return;
      [].concat(o.spec ? [o.spec] : [], o.specs || []).forEach(s => out.push({ kind: o.kind, name: o.metadata.name, ns: o.kind === "CiliumNetworkPolicy" ? o.metadata.namespace : null, spec: s, uid: o.metadata.uid }));
    });
    return out;
  }
  const enforces = (spec, dir) => { const edd = spec.enableDefaultDeny || {}; if (edd[dir] === false) return false; return Array.isArray(spec[dir]) || Array.isArray(spec[dir + "Deny"]); };
  function entityMatch(e, peer) {
    e = String(e).toLowerCase();
    if (e === "all") return true;
    if (e === "world" || e === "world-ipv4") return !!peer.world;
    if (e === "host") return !!peer.host;
    if (e === "remote-node") return !!peer.remoteNode;
    if (e === "kube-apiserver") return !!peer.apiserver;
    if (e === "cluster") return !peer.world;
    if (e === "health") return false;
    return false;
  }
  function portByName(pod, nm) { for (const ct of (pod && pod.spec.containers) || []) for (const p of ct.ports || []) if (p.name === nm) return p.containerPort; return null; }
  function cPorts(rule, port, proto, dstPod) {
    if (!rule.toPorts || !rule.toPorts.length) return { ok: true };
    for (const tp of rule.toPorts) {
      const ps = tp.ports || [];
      const hit = !ps.length || ps.some(p => {
        const pp = /^\d+$/.test(String(p.port)) ? +p.port : portByName(dstPod, p.port);
        const portOK = p.port == null || String(p.port) === "0" || pp === port || (p.endPort && port >= pp && port <= +p.endPort);
        const protoOK = !p.protocol || p.protocol === "ANY" || String(p.protocol).toUpperCase() === proto;
        return portOK && protoOK;
      });
      if (hit) return { ok: true, http: (tp.rules && tp.rules.http) || null, dns: (tp.rules && tp.rules.dns) || null };
    }
    return { ok: false };
  }
  // does a Cilium rule's L3 part select this peer?
  function cPeer(c, rule, dir, peer, en, subject) {
    const F = dir === "ingress" ? "from" : "to";
    const eps = rule[F + "Endpoints"], ents = rule[F + "Entities"], fq = dir === "egress" ? rule.toFQDNs : null;
    const cidrs = [].concat(rule[F + "CIDR"] || [], (rule[F + "CIDRSet"] || []).map(x => x.cidr));
    const has = [eps, ents, rule[F + "CIDR"], rule[F + "CIDRSet"], fq].some(x => Array.isArray(x));
    if (!has) return { ok: !!rule.toPorts, l3: false };
    if (eps && peer.pod && eps.some(s => selMatch(s, peer.labels) && (!en.ns || selHasNs(s) || peer.ns === en.ns))) return { ok: true, l3: true };
    if (ents && ents.some(e => entityMatch(e, peer))) return { ok: true, l3: true };
    if (cidrs.length && peer.world && cidrs.some(cd => inCidr(peer.ip, cd))) return { ok: true, l3: true };
    if (fq && peer.world && fqdnKnown(c, subject, peer.ip, fq)) return { ok: true, l3: true };
    return { ok: false };
  }
  // Kubernetes NetworkPolicy peer
  function kPeer(c, pe, peer, policyNs) {
    if (pe.ipBlock) return !!peer.world && inCidr(peer.ip, pe.ipBlock.cidr) && !(pe.ipBlock.except || []).some(x => inCidr(peer.ip, x));
    if (!peer.pod) return false;
    const nsOK = pe.namespaceSelector ? selMatch(pe.namespaceSelector, nsLabels(c, peer.ns)) : peer.ns === policyNs;
    const podOK = pe.podSelector ? selMatch(pe.podSelector, peer.rawLabels || {}) : true;
    return nsOK && podOK;
  }
  function kPorts(r, port, proto, dstPod) {
    if (!r.ports || !r.ports.length) return true;
    return r.ports.some(pp => {
      const n = pp.port == null ? null : /^\d+$/.test(String(pp.port)) ? +pp.port : portByName(dstPod, pp.port);
      return (pp.port == null || n === port || (pp.endPort && port >= n && port <= pp.endPort)) && (pp.protocol || "TCP") === proto;
    });
  }
  const kTypes = (np) => np.spec.policyTypes || ["Ingress"].concat(np.spec.egress ? ["Egress"] : []);
  // peer descriptions used by the policy engine
  function peerPod(c, pod) { return { pod: true, p: pod, ns: pod.metadata.namespace, labels: idLabels(c, pod), rawLabels: pod.metadata.labels || {}, ip: pod.status.podIP, host: !!pod.spec.hostNetwork }; }
  function dnsPeer(W, c) {
    const p = E.list(c, "Pod", "kube-system").find(x => (x.metadata.labels || {})["k8s-app"] === "kube-dns" && E.podReady(x));
    if (p) return peerPod(c, p);
    return { pod: true, ns: "kube-system", labels: { "k8s-app": "kube-dns", "io.kubernetes.pod.namespace": "kube-system", "io.cilium.k8s.namespace.labels.kubernetes.io/metadata.name": "kube-system" }, rawLabels: { "k8s-app": "kube-dns" }, ip: "10.96.0.10" };
  }
  /* The verdict for one direction on one endpoint. Combines Kubernetes NetworkPolicies and Cilium policies:
     enforced = some policy selects the endpoint for this direction (default deny); allowed = some allow rule matches and no deny rule does. */
  function verdict(c, dir, pod, peer, port, proto) {
    if (!pod || pod.spec.hostNetwork) return { allowed: true, enforced: false };
    const labels = idLabels(c, pod), ns = pod.metadata.namespace, T = dir === "ingress" ? "Ingress" : "Egress";
    const dstPod = dir === "ingress" ? pod : peer.p;
    let enforced = false; const allows = [], denies = [];
    E.list(c, "NetworkPolicy", ns).forEach(np => {
      if (!selMatch(np.spec.podSelector || {}, pod.metadata.labels || {}) || !kTypes(np).includes(T)) return;
      enforced = true;
      (np.spec[dir] || []).forEach(r => {
        const peers = dir === "ingress" ? r.from : r.to;
        const pOK = !peers || !peers.length || peers.some(pe => kPeer(c, pe, peer, ns));
        if (pOK && kPorts(r, port, proto, dstPod)) allows.push({ kind: "NetworkPolicy", name: np.metadata.name, ns, l3: !!(peers && peers.length), l4: !!(r.ports && r.ports.length) });
      });
    });
    cRules(c).forEach(en => {
      if (en.ns && en.ns !== ns) return;
      if (!en.spec.endpointSelector || !selMatch(en.spec.endpointSelector, labels)) return;
      if (enforces(en.spec, dir)) enforced = true;
      (en.spec[dir + "Deny"] || []).forEach(r => { const pm = cPeer(c, r || {}, dir, peer, en, pod); if (pm.ok && cPorts(r || {}, port, proto, dstPod).ok) denies.push({ kind: en.kind, name: en.name, ns: en.ns }); });
      (en.spec[dir] || []).forEach(r => {
        r = r || {}; const pm = cPeer(c, r, dir, peer, en, pod); if (!pm.ok) return;
        const po = cPorts(r, port, proto, dstPod); if (!po.ok) return;
        allows.push({ kind: en.kind, name: en.name, ns: en.ns, l3: pm.l3, l4: !!r.toPorts, http: po.http, dns: po.dns });
      });
    });
    if (denies.length) return { allowed: false, enforced: true, deny: denies[0], match: "none" };
    if (!enforced) return { allowed: true, enforced: false };
    if (!allows.length) return { allowed: false, enforced: true, match: "none" };
    const plain = allows.filter(a => !a.http && !a.dns);
    const a0 = plain[0] || allows[0];
    const match = a0.l3 && a0.l4 ? "L3-L4" : a0.l4 ? "L4-Only" : a0.l3 ? "L3-Only" : "all";
    const anyHttp = allows.some(a => a.http), anyDns = allows.some(a => a.dns);
    return { allowed: true, enforced: true, match, by: a0,
      http: anyHttp && !plain.length ? [].concat(...allows.filter(a => a.http).map(a => a.http)) : null,
      dnsProxy: anyDns, dnsPatterns: anyDns ? (plain.length ? ["*"] : [].concat(...allows.filter(a => a.dns).map(a => a.dns.map(d => d.matchPattern || d.matchName || "")))) : null };
  }
  E.ciliumVerdict = verdict;
  const enforcedFor = (c, pod, dir) => verdict(c, dir, pod, { pod: true, ns: "~", labels: {}, rawLabels: {}, ip: "0.0.0.0", world: false }, 1, "TCP").enforced;
  function httpOK(rules, req) {
    const m = String(req.method || "GET").toUpperCase(), path = String(req.path || "/").split("?")[0];
    return rules.some(r => {
      if (!r || !Object.keys(r).length) return true;
      if (r.method && !new RegExp("^(?:" + r.method + ")$").test(m)) return false;
      if (r.path && !new RegExp("^(?:" + r.path + ")$").test(path)) return false;
      return true;
    });
  }
  // the DNS proxy's cache: names a pod looked up, and their IPs (this is what toFQDNs matches)
  function fqdnKnown(c, pod, ip, sels) {
    const cache = (c.cilium && c.cilium.fqdn[pod.metadata.uid]) || {};
    return Object.keys(cache).some(name => cache[name].ip === ip && sels.some(s => fqdnSelMatch(s, name)));
  }
  function fqdnName(c, pod, ip) { const cache = (c.cilium && c.cilium.fqdn[pod.metadata.uid]) || {}; return Object.keys(cache).find(n => cache[n].ip === ip) || null; }

  // ---------------- Hubble flow log ----------------
  E.inits.push(W => { W.cilTraffic = []; W.cilShown = {}; });
  function ephemeral(c) { return 32768 + (num("sp" + c.cilium.seq + ":" + (c.cilium.ports = (c.cilium.ports || 0) + 1)) % 28000); }
  function rec(W, c, f) {
    if (W._cilQuiet) return null;
    const s = c.cilium; s.seq++;
    f.id = s.seq; f.at = W.now;
    if (s.msAt !== W.now) { s.msAt = W.now; s.ms = num("ms" + s.seq) % 400; } else s.ms = Math.min(999, s.ms + 1 + (num("mi" + s.seq) % 60));
    f.ms = s.ms; f.bg = !!W._cilBg;
    s.flows.push(f); if (s.flows.length > MAXFLOWS) s.flows.splice(0, s.flows.length - MAXFLOWS);
    return f;
  }
  // a connection attempt -> the events Hubble shows for it
  function recL34(W, c, o) {
    // o: {src, dst, sport, dport, proto, ok, dir, match, reason, node, svcDrop, l7}
    const flags = o.proto === "TCP" ? "TCP Flags: SYN" : o.proto;
    const base = { src: o.src, dst: o.dst, sport: o.sport, dport: o.dport, proto: o.proto, summary: flags };
    if (o.svcDrop) return rec(W, c, Object.assign({}, base, { type: "drop", verdict: "DROPPED", reason: "Service backend not found", code: 158, node: o.src.node || o.dst.node, dir: o.src.world ? "INGRESS" : "EGRESS" }));
    if (!o.ok) {
      const node = o.dir === "INGRESS" ? o.dst.node : o.src.node;
      rec(W, c, Object.assign({}, base, { type: "policy-verdict", verdict: "DROPPED", match: "none", dir: o.dir, node }));
      return rec(W, c, Object.assign({}, base, { type: "drop", verdict: "DROPPED", reason: o.deny ? "Policy denied by denylist" : "Policy denied", code: o.deny ? 181 : 133, node, dir: o.dir }));
    }
    (o.pv || []).forEach(pv => rec(W, c, Object.assign({}, base, { type: "policy-verdict", verdict: "FORWARDED", match: pv.match, dir: pv.dir, node: pv.dir === "INGRESS" ? o.dst.node : o.src.node })));
    if (!o.l7) return rec(W, c, Object.assign({}, base, { type: "trace", sub: o.dst.world ? "to-stack" : "to-endpoint", verdict: "FORWARDED", node: o.dst.world ? o.src.node : o.dst.node, dir: o.dst.world ? "EGRESS" : "INGRESS" }));
    return null;
  }
  function recHttp(W, c, src, dst, sport, dport, req, host, status, ok) {
    const pt = req.port || dport, url = `http://${host}${pt === 80 ? "" : ":" + pt}${req.path || "/"}`, m = String(req.method || "GET").toUpperCase(), ms = 1 + (num(url + c.cilium.seq) % 9);
    const node = dst.node || src.node;
    rec(W, c, { type: "l7", sub: "http-request", verdict: ok ? "FORWARDED" : "DROPPED", src, dst, sport, dport, proto: "TCP", node, http: { method: m, url, code: ok ? 0 : 403 }, summary: `HTTP/1.1 ${m} ${url}`, dir: "INGRESS" });
    if (ok && status) rec(W, c, { type: "l7", sub: "http-response", verdict: "FORWARDED", src: dst, dst: src, sport: dport, dport: sport, proto: "TCP", node, reply: true, http: { method: m, url, code: status, ms }, summary: `HTTP/1.1 ${status} ${ms}ms (${m} ${url})`, dir: "INGRESS" });
  }

  // ---------------- enforcement: hook the cluster's connection path ----------------
  // Kubernetes NetworkPolicy check used by labs-k8s: with Cilium the answer comes from the combined policy (both directions)
  { const baseNet = E.netAllowed;
    E.netAllowed = function (c, fromPod, toPod, port) {
      if (!cil(c)) return baseNet(c, fromPod, toPod, port);
      if (!fromPod) return true; // port-forward enters from the node (reserved:host), allowed by default
      return verdict(c, "egress", fromPod, peerPod(c, toPod), port, "TCP").allowed && verdict(c, "ingress", toPod, peerPod(c, fromPod), port, "TCP").allowed;
    };
  }
  { const baseDns = E.dnsAllowed;
    E.dnsAllowed = function (c, fromPod) { if (!cil(c)) return baseDns(c, fromPod); if (!fromPod) return true; return verdict(c, "egress", fromPod, dnsPeer(null, c), 53, "UDP").allowed; };
  }
  // pod -> pod (called by the Service path and by pod IP connections in labs-k8s)
  { const basePodServe = E.podServe;
    E.podServe = function (W, c, pod, port, req, fromPod) {
      if (!cil(c) || !fromPod) return basePodServe(W, c, pod, port, req, fromPod);
      const src = epOf(c, fromPod), dst = epOf(c, pod), sport = ephemeral(c);
      const eg = verdict(c, "egress", fromPod, peerPod(c, pod), port, "TCP");
      if (!eg.allowed) { recL34(W, c, { src, dst, sport, dport: port, proto: "TCP", ok: false, dir: "EGRESS", deny: !!eg.deny }); return { err: "timeout", ip: pod.status.podIP }; }
      const ing = verdict(c, "ingress", pod, peerPod(c, fromPod), port, "TCP");
      if (!ing.allowed) { recL34(W, c, { src, dst, sport, dport: port, proto: "TCP", ok: false, dir: "INGRESS", deny: !!ing.deny }); return { err: "timeout", ip: pod.status.podIP }; }
      const l7 = [eg, ing].filter(v => v.http);
      const pv = []; if (eg.enforced) pv.push({ dir: "EGRESS", match: eg.match }); if (ing.enforced) pv.push({ dir: "INGRESS", match: ing.match });
      recL34(W, c, { src, dst, sport, dport: port, proto: "TCP", ok: true, pv, l7: l7.length > 0 });
      const host = req.host || (pod.status.podIP);
      if (l7.length) {
        const ok = l7.every(v => httpOK(v.http, req));
        if (!ok) { recHttp(W, c, src, dst, sport, port, req, host, 403, false); return { status: 403, body: "Access denied", ip: pod.status.podIP, headers: { "content-type": "text/plain", "content-length": "13", server: "envoy" } }; }
        const r = basePodServe(W, c, pod, port, req, fromPod);
        if (r && r.err) { recHttp(W, c, src, dst, sport, port, req, host, 503, true); return { status: 503, body: "upstream connect error or disconnect/reset before headers. reset reason: connection failure", ip: pod.status.podIP, headers: { server: "envoy" } }; }
        recHttp(W, c, src, dst, sport, port, req, host, (r && r.status) || 200, true);
        return Object.assign({}, r, { headers: Object.assign({}, (r && r.headers) || {}, { "x-envoy-upstream-service-time": "2", server: "envoy" }) });
      }
      return basePodServe(W, c, pod, port, req, fromPod);
    };
  }
  // DNS from a pod: egress policy to kube-dns, and the DNS proxy (rules.dns) that feeds toFQDNs
  function cilDns(W, from, name) {
    if (!from || from.kind !== "pod" || !from.pod || !from.pod.spec) return;
    const c = clusterOf(W, from); if (!cil(c)) return;
    const p = from.pod; if (p.spec.hostNetwork) return;
    const s = c.cilium, key = `${p.metadata.uid}|${name}|${W._cilBg ? 1 : 0}|${W._cilQuiet ? 1 : 0}`;
    if (!s.dnsSeen || s.dnsSeen.at !== W.now) s.dnsSeen = { at: W.now, keys: {} };
    const first = !s.dnsSeen.keys[key]; s.dnsSeen.keys[key] = 1;
    const peer = dnsPeer(W, c), v = verdict(c, "egress", p, peer, 53, "UDP");
    const src = epOf(c, p), dst = peer.p ? epOf(c, peer.p) : { ns: "kube-system", pod: "coredns", ip: "10.96.0.10", id: 102, labels: [], node: p.spec.nodeName, app: "kube-dns" }, sport = ephemeral(c);
    if (!v.allowed) { if (first) recL34(W, c, { src, dst, sport, dport: 53, proto: "UDP", ok: false, dir: "EGRESS", deny: !!v.deny }); return { err: "timeout", server: "10.96.0.10" }; }
    let r = null;
    for (const f of E.dns) { if (f === cilDns) continue; r = f(W, from, name); if (r) break; }
    r = r || { err: "NXDOMAIN", server: "10.96.0.10" };
    const q = String(name).replace(/\.$/, "") + ".";
    if (v.dnsProxy) {
      if (!v.dnsPatterns.some(pt => patMatch(pt, name))) {
        if (first) rec(W, c, { type: "l7", sub: "dns-request", verdict: "DROPPED", src, dst, sport, dport: 53, proto: "UDP", node: src.node, dns: { q, rcode: "Refused" }, summary: `DNS Query ${q} A`, dir: "EGRESS" });
        return { err: "NXDOMAIN", server: "10.96.0.10" };
      }
      if (first) {
        rec(W, c, { type: "l7", sub: "dns-request", verdict: "FORWARDED", src, dst, sport, dport: 53, proto: "UDP", node: src.node, dns: { q }, summary: `DNS Query ${q} A`, dir: "EGRESS" });
        rec(W, c, { type: "l7", sub: "dns-response", verdict: "FORWARDED", src: dst, dst: src, sport: 53, dport: sport, proto: "UDP", node: src.node, reply: true, dns: { q, ip: r.ip || null, rcode: r.ip ? "NoError" : "Non-Existent Domain" }, summary: r.ip ? `DNS Answer "${r.ip}" TTL: ${r.ttl || 300} (Proxy ${q} A)` : `DNS Answer RCode: Non-Existent Domain (Proxy ${q} A)`, dir: "EGRESS" });
      }
      if (r.ip && !/\.svc(\.cluster\.local)?$/.test(r.fqdn || "")) { s.fqdn[p.metadata.uid] = s.fqdn[p.metadata.uid] || {}; s.fqdn[p.metadata.uid][String(name).replace(/\.$/, "")] = { ip: r.ip, at: W.now, ttl: r.ttl || 300 }; }
    } else if (first) recL34(W, c, { src, dst, sport, dport: 53, proto: "UDP", ok: true, pv: v.enforced ? [{ dir: "EGRESS", match: v.match }] : [] });
    return r;
  }
  E.dns.unshift(cilDns);
  const kubeProxy = (c) => !!E.find(c, "DaemonSet", "kube-proxy", "kube-system");
  function cilConn(W, from, host, port, req) {
    if (from && from.kind === "host") return nodePort(W, from, host, port, req);
    if (!from || from.kind !== "pod" || !from.pod || !from.pod.spec) return;
    const c = clusterOf(W, from); if (!cil(c)) return;
    const fp = from.pod;
    const r = E.resolve(W, from, host); if (r.err) return r.err === "timeout" ? { err: "timeout", ip: host } : undefined; // a dropped DNS query is a timeout, not NXDOMAIN
    req.host = host; req.port = port;
    const svc = E.list(c, "Service").find(s => s.spec.clusterIP === r.ip);
    if (svc) {
      if (!c.cilium.kpr && !kubeProxy(c)) return { err: "timeout", ip: r.ip }; // nothing translates the ClusterIP
      const sp = (svc.spec.ports || []).find(x => x.port === port); if (!sp) return;
      if (!E.endpoints(W, c, svc).filter(e => e.svcPort === port).length) {
        recL34(W, c, { src: epOf(c, fp), dst: Object.assign(epWorld(r.ip), { svc: svc.metadata.ns }), sport: ephemeral(c), dport: port, proto: "TCP", svcDrop: true });
        return { err: "refused", ip: r.ip };
      }
      return; // labs-k8s picks a backend and calls E.podServe (above)
    }
    if (E.list(c, "Pod").some(p => p.status.podIP === r.ip)) return;
    const extName = Object.keys(W.internet || {}).find(n => W.internet[n].ip === r.ip); if (!extName) return;
    const ext = W.internet[extName];
    const nm = fqdnName(c, fp, r.ip);
    const peer = { world: true, ip: r.ip, name: nm, labels: {} };
    const v = verdict(c, "egress", fp, peer, port, "TCP");
    const src = epOf(c, fp), dst = epWorld(r.ip, nm), sport = ephemeral(c);
    if (!v.allowed) { recL34(W, c, { src, dst, sport, dport: port, proto: "TCP", ok: false, dir: "EGRESS", deny: !!v.deny }); return { err: "timeout", ip: r.ip }; }
    recL34(W, c, { src, dst, sport, dport: port, proto: "TCP", ok: true, pv: v.enforced ? [{ dir: "EGRESS", match: v.match }] : [] });
    return Object.assign({ ip: r.ip }, ext.serve ? ext.serve(req) : { status: 200, body: ext.body || "ok" });
  }
  // NodePort from outside the cluster: served by Cilium's eBPF load balancer (or kube-proxy, if it still exists)
  function nodePort(W, from, host, port, req) {
    for (const c of Object.values(W.clusters || {})) {
      if (!cil(c)) continue;
      const node = E.list(c, "Node").find(n => (n.status.addresses || []).some(a => a.address === host)); if (!node) continue;
      const svc = E.list(c, "Service").find(s => /NodePort|LoadBalancer/.test(s.spec.type) && (s.spec.ports || []).some(p => p.nodePort === port));
      if (!svc) return { err: "refused", ip: host };
      if (!c.cilium.kpr && !kubeProxy(c)) return { err: "timeout", ip: host };
      const sp = svc.spec.ports.find(p => p.nodePort === port);
      let eps = E.endpoints(W, c, svc).filter(e => e.svcPort === sp.port);
      if (!eps.length) return { err: "refused", ip: host };
      if (svc.spec.externalTrafficPolicy === "Local") eps = eps.filter(e => e.pod.spec.nodeName === node.metadata.name);
      const srcIp = (E.host(W, from.host) || {}).ip || "192.168.1.23";
      if (!eps.length) { recL34(W, c, { src: epWorld(srcIp), dst: Object.assign(epWorld(host), { node: node.metadata.name }), sport: ephemeral(c), dport: port, proto: "TCP", svcDrop: true }); return { err: "timeout", ip: host }; }
      const ep = eps[0];
      const ing = verdict(c, "ingress", ep.pod, { world: true, ip: srcIp, labels: {} }, ep.port, "TCP");
      const src = epWorld(srcIp), dst = epOf(c, ep.pod), sport = ephemeral(c);
      if (!ing.allowed) { recL34(W, c, { src, dst, sport, dport: ep.port, proto: "TCP", ok: false, dir: "INGRESS" }); return { err: "timeout", ip: host }; }
      recL34(W, c, { src, dst, sport, dport: ep.port, proto: "TCP", ok: true, pv: ing.enforced ? [{ dir: "INGRESS", match: ing.match }] : [] });
      const r = E.podServe(W, c, ep.pod, ep.port, req, null);
      return Object.assign({}, r, { ip: host });
    }
  }
  E.conns.unshift(cilConn);

  // ---------------- install: what `cilium install` leaves in kube-system ----------------
  function addImages(W) {
    const agentLogs = [`level=info msg="Cilium ${VER} 2b1a4e3c 2025-07-16T12:00:00+00:00 go version go1.24.4 linux/amd64" subsys=daemon`, `level=info msg="Auto-enabling \\"enable-node-port\\", \\"enable-external-ips\\", \\"bpf-lb-sock\\", \\"enable-host-port\\", \\"enable-session-affinity\\" features" subsys=daemon`, `level=info msg="Policy Add Request" ciliumNetworkPolicy="[...]" subsys=daemon`, `level=info msg="Initializing daemon" subsys=daemon`, `level=info msg="Daemon initialization completed" bootstrapTime=6.112s subsys=daemon`];
    E.addImage(W, "quay.io/cilium/cilium", "v" + VER, { port: 9879, mem: 180, cpu: 20, size: 210, logs: agentLogs });
    E.addImage(W, "quay.io/cilium/cilium-envoy", "v1.32.6", { port: 9964, mem: 40, size: 60, logs: ["[info][main] initializing epoch 0 (base id=0, hot restart version=disabled)", "[info][main] starting main dispatch loop"] });
    E.addImage(W, "quay.io/cilium/operator-generic", "v" + VER, { port: 9234, mem: 40, size: 40, logs: [`level=info msg="Cilium Operator ${VER}" subsys=cilium-operator-generic`, `level=info msg="Leader re-election complete" subsys=cilium-operator-generic`] });
    E.addImage(W, "quay.io/cilium/hubble-relay", "v" + VER, { port: 4245, mem: 30, size: 30, logs: ["level=info msg=\"Starting gRPC server...\" options=\"{peerTarget:hubble-peer.kube-system.svc.cluster.local:443 listenAddress::4245}\" subsys=hubble-relay"] });
    E.addImage(W, "quay.io/cilium/hubble-ui", "v0.13.2", { port: 8081, mem: 30, size: 40, logs: [] });
    E.addImage(W, "registry.k8s.io/coredns/coredns", "v1.12.0", { port: 53, tcp: true, mem: 20, size: 20, logs: [".:53", "CoreDNS-1.12.0", "linux/amd64, go1.23.3, 51e11f1"] });
  }
  const ksys = "kube-system";
  E.ciliumInstall = function (W, c, o) {
    o = o || {};
    addImages(W);
    const ds = (name, image, labels) => ({ apiVersion: "apps/v1", kind: "DaemonSet", metadata: { name, namespace: ksys, labels: Object.assign({ "app.kubernetes.io/part-of": "cilium" }, labels) }, spec: { selector: { matchLabels: labels }, template: { metadata: { labels }, spec: { hostNetwork: true, serviceAccountName: name, priorityClassName: "system-node-critical", tolerations: [{ operator: "Exists" }], containers: [{ name: name === "cilium" ? "cilium-agent" : name, image }] } } } });
    E.apply(W, c, [
      ds("cilium", `quay.io/cilium/cilium:v${VER}`, { "k8s-app": "cilium" }),
      ds("cilium-envoy", "quay.io/cilium/cilium-envoy:v1.32.6", { "k8s-app": "cilium-envoy" }),
      E.deployment("cilium-operator", { ns: ksys, image: `quay.io/cilium/operator-generic:v${VER}`, replicas: 1, labels: { "io.cilium/app": "operator" }, podSpec: { hostNetwork: true, serviceAccountName: "cilium-operator" } }),
      E.deployment("coredns", { ns: ksys, image: "registry.k8s.io/coredns/coredns:v1.12.0", replicas: 2, labels: { "k8s-app": "kube-dns" }, ports: [{ containerPort: 53, name: "dns", protocol: "UDP" }] }),
      { apiVersion: "v1", kind: "ConfigMap", metadata: { name: "cilium-config", namespace: ksys }, data: {} }
    ]);
    // CoreDNS pods carry k8s-app=kube-dns (the kube-dns Service selects them)
    const cd = E.find(c, "Deployment", "coredns", ksys); cd.spec.selector = { matchLabels: { "k8s-app": "kube-dns" } }; cd.spec.template.metadata.labels = { "k8s-app": "kube-dns" }; cd.metadata.labels = { "k8s-app": "kube-dns" };
    if (o.kubeProxy) E.apply(W, c, [ds("kube-proxy", "registry.k8s.io/kube-proxy:v1.33.4", { "k8s-app": "kube-proxy" })]);
    if (o.kubeProxy) E.addImage(W, "registry.k8s.io/kube-proxy", "v1.33.4", { mem: 20, size: 30, logs: ["I1218 09:00:01.000000       1 server_linux.go:66] \"Using iptables proxy\""] });
    c.cilium = { ver: VER, kpr: o.kpr !== false, relay: false, ui: false, pf: false, flows: [], seq: 0, fqdn: {}, rev: 1,
      cfg: { "agent-not-ready-taint-key": "node.cilium.io/agent-not-ready", "cluster-id": "0", "cluster-name": "default", "cluster-pool-ipv4-cidr": "10.244.0.0/16", "cluster-pool-ipv4-mask-size": "24", "enable-hubble": "true", "enable-ipv4": "true", "enable-ipv6": "false", "enable-l7-proxy": "true", "enable-policy": "default", "hubble-listen-address": ":4244", "hubble-disable-tls": "false", "ipam": "cluster-pool", "kube-proxy-replacement": o.kpr !== false ? "true" : "false", "monitor-aggregation": "medium", "routing-mode": "tunnel", "tunnel-protocol": "vxlan", "bpf-lb-sock": "false", "enable-envoy-config": "true" } };
    syncCfg(c);
    if (o.relay) enableRelay(W, c);
    return c;
  };
  function syncCfg(c) { const cm = E.find(c, "ConfigMap", "cilium-config", ksys); if (cm) cm.data = Object.assign({}, c.cilium.cfg); }
  function enableRelay(W, c, ui) {
    c.cilium.relay = true;
    E.apply(W, c, [E.deployment("hubble-relay", { ns: ksys, image: `quay.io/cilium/hubble-relay:v${VER}`, replicas: 1, labels: { "k8s-app": "hubble-relay" }, ports: [{ containerPort: 4245, name: "grpc" }] }),
      E.service("hubble-relay", { ns: ksys, selector: { "k8s-app": "hubble-relay" }, ports: [{ port: 80, targetPort: 4245, protocol: "TCP" }] }),
      E.service("hubble-peer", { ns: ksys, selector: { "k8s-app": "cilium" }, ports: [{ port: 443, targetPort: 4244, protocol: "TCP" }] })]);
    const d = E.find(c, "Deployment", "hubble-relay", ksys); d.spec.selector = { matchLabels: { "k8s-app": "hubble-relay" } }; d.spec.template.metadata.labels = { "k8s-app": "hubble-relay" };
    if (ui) { c.cilium.ui = true; E.apply(W, c, [E.deployment("hubble-ui", { ns: ksys, image: "quay.io/cilium/hubble-ui:v0.13.2", replicas: 1, labels: { "k8s-app": "hubble-ui" }, ports: [8081] })]); }
  }
  const relayReady = (c) => { const d = E.find(c, "Deployment", "hubble-relay", ksys); return !!(d && d.status && d.status.readyReplicas >= 1); };
  const agents = (c) => E.list(c, "Pod", ksys).filter(isAgent);

  // ---------------- controllers: CiliumEndpoints, identities, background traffic ----------------
  E.ticks.push(function ciliumTick(W, dt) {
    Object.values(W.clusters || {}).forEach(c => {
      if (!cil(c)) return;
      // hostNetwork pods (the agents, the operator) use their node's IP
      E.list(c, "Pod").forEach(p => { if (p.spec.hostNetwork && p.status.podIP && p.spec.nodeName) { const ip = nodeIP(c, p.spec.nodeName); if (p.status.podIP !== ip) { p.status.podIP = ip; p.status.podIPs = [{ ip }]; } } });
      const pods = E.list(c, "Pod").filter(p => running(p) && p.status.podIP && !p.spec.hostNetwork);
      pods.forEach(p => {
        let cep = E.find(c, "CiliumEndpoint", p.metadata.name, p.metadata.namespace);
        if (!cep) { E.put(W, c, { apiVersion: "cilium.io/v2", kind: "CiliumEndpoint", metadata: { name: p.metadata.name, namespace: p.metadata.namespace, ownerReferences: [{ apiVersion: "v1", kind: "Pod", name: p.metadata.name, uid: p.metadata.uid }], creationTimestamp: p.metadata.creationTimestamp } }); cep = E.find(c, "CiliumEndpoint", p.metadata.name, p.metadata.namespace); }
        cep.status = { id: epIdOf(p), identity: { id: identityOf(c, p), labels: labelList(idLabels(c, p)) }, networking: { addressing: [{ ipv4: p.status.podIP }], node: (E.find(c, "Node", p.spec.nodeName) || { status: { addresses: [{}] } }).status.addresses[0].address }, policy: { ingress: { enforcing: enforcedFor(c, p, "ingress") }, egress: { enforcing: enforcedFor(c, p, "egress") } }, state: "ready" };
      });
      E.list(c, "CiliumEndpoint").forEach(cep => { if (!pods.some(p => p.metadata.name === cep.metadata.name && p.metadata.namespace === cep.metadata.namespace)) E.del(c, cep); });
    });
    // synthetic background traffic: the apps keep calling each other, so Hubble always has something to show
    (W.cilTraffic || []).forEach(g => {
      if (g.last != null && W.now - g.last < (g.every || 5)) return;
      g.last = W.now;
      const c = (g.cluster && W.clusters[g.cluster]) || E.cluster(W); if (!c) return;
      const pods = E.list(c, "Pod", g.ns).filter(p => E.labelsMatch(p.metadata.labels, g.from) && E.podReady(p) && !p.metadata.deletionTimestamp);
      if (!pods.length) return;
      const p = pods[(g.n = (g.n || 0) + 1) % pods.length], u = E.parseUrl(g.url);
      W._cilBg = true;
      try { E.connect(W, { kind: "pod", pod: p, cluster: c.name }, u.host, u.port, { method: g.method || "GET", path: u.path }); } catch (e) { /* background only */ } finally { W._cilBg = false; }
    });
  });
  E.ciliumTraffic = (W, gens) => { W.cilTraffic = (W.cilTraffic || []).concat(gens); };

  // ---------------- Hubble output ----------------
  function ts(W, f) { const d = E.wall(W, f.at); return `${MONS[d.getUTCMonth()]} ${p2(d.getUTCDate())} ${p2(d.getUTCHours())}:${p2(d.getUTCMinutes())}:${p2(d.getUTCSeconds())}.${String(f.ms).padStart(3, "0")}`; }
  function isoTs(W, f) { return E.wall(W, f.at).toISOString().replace(/\.\d{3}Z$/, "." + String(f.ms).padStart(3, "0") + "000000Z"); }
  function epStr(e, port) {
    if (e.world) return `${e.name || e.ip}:${port} (world)`;
    if (e.host) return `${e.ip}:${port} (host)`;
    return `${e.ns}/${e.pod}:${port} (ID:${e.id})`;
  }
  function flowSummary(f) {
    if (f.type === "policy-verdict") return `policy-verdict:${f.match} ${f.dir} ${f.verdict === "DROPPED" ? "DENIED" : "ALLOWED"} (${f.summary})`;
    if (f.type === "drop") return `${f.reason} DROPPED (${f.summary})`;
    if (f.type === "trace") return `${f.sub} FORWARDED (${f.summary})`;
    if (f.sub && f.sub.startsWith("dns")) return `${f.sub} proxy ${f.verdict} (${f.summary})`;
    return `${f.sub} ${f.verdict} (${f.summary})`;
  }
  function compact(W, f, nodeName) {
    const arrow = f.reply ? "<-" : f.type === "drop" ? "<>" : "->";
    const left = f.reply ? epStr(f.dst, f.dport) : epStr(f.src, f.sport), right = f.reply ? epStr(f.src, f.sport) : epStr(f.dst, f.dport);
    return `${ts(W, f)}${nodeName ? " [" + f.node + "]" : ""}: ${left} ${arrow} ${right} ${flowSummary(f)}`;
  }
  function jsonEp(e) {
    if (e.world) return { identity: 2, labels: ["reserved:world"] };
    if (e.host) return { identity: 1, labels: ["reserved:host"] };
    return { ID: e.epid, identity: e.id, cluster_name: "default", namespace: e.ns, labels: e.labels, pod_name: e.pod, workloads: e.app ? [{ name: e.app, kind: "Deployment" }] : [] };
  }
  function jsonFlow(W, f) {
    const time = isoTs(W, f);
    const l4 = f.proto === "UDP" ? { UDP: { source_port: f.sport, destination_port: f.dport } } : { TCP: { source_port: f.sport, destination_port: f.dport, flags: { SYN: true } } };
    const flow = { time, uuid: `${E.hash("u" + f.id, 8)}-${E.hash("v" + f.id, 4)}-4${E.hash("w" + f.id, 3)}-8${E.hash("x" + f.id, 3)}-${E.hash("y" + f.id, 12)}`, verdict: f.verdict };
    if (f.type === "drop") { flow.drop_reason = f.code; flow.drop_reason_desc = f.code === 158 ? "SERVICE_BACKEND_NOT_FOUND" : f.code === 181 ? "POLICY_DENY" : "POLICY_DENIED"; }
    Object.assign(flow, { ethernet: {}, IP: { source: f.src.ip, destination: f.dst.ip, ipVersion: "IPv4" }, l4, source: jsonEp(f.src), destination: jsonEp(f.dst), Type: f.type === "l7" ? "L7" : "L3_L4", node_name: f.node,
      event_type: { type: f.type === "drop" ? 1 : f.type === "policy-verdict" ? 5 : f.type === "l7" ? 129 : 4 }, traffic_direction: f.dir || "INGRESS", is_reply: !!f.reply, Summary: f.summary });
    if (f.type === "policy-verdict") flow.policy_match_type = f.match === "none" ? 0 : f.match === "L3-L4" ? 2 : f.match === "L4-Only" ? 4 : 1;
    if (f.dst.name) flow.destination_names = [f.dst.name];
    if (f.http) flow.l7 = { type: f.reply ? "RESPONSE" : "REQUEST", latency_ns: f.reply ? String((f.http.ms || 1) * 1000000) : "0", http: Object.assign({ method: f.http.method, url: f.http.url, protocol: "HTTP/1.1" }, f.http.code ? { code: f.http.code } : {}) };
    if (f.dns) flow.l7 = { type: f.reply ? "RESPONSE" : "REQUEST", dns: Object.assign({ query: f.dns.q, qtypes: ["A"] }, f.dns.ip ? { ips: [f.dns.ip], ttl: 300, rcode: 0 } : f.dns.rcode === "Refused" ? { rcode: 5 } : {}) };
    return JSON.stringify({ flow, node_name: f.node, time });
  }
  function dictFlow(W, f) {
    const L = [`  TIMESTAMP: ${isoTs(W, f)}`, `     SOURCE: ${f.src.world ? f.src.name || f.src.ip : f.src.ns + "/" + f.src.pod}:${f.sport}${f.src.world ? "" : " (ID:" + f.src.id + ")"}`, `DESTINATION: ${f.dst.world ? f.dst.name || f.dst.ip : f.dst.ns + "/" + f.dst.pod}:${f.dport}${f.dst.world ? "" : " (ID:" + f.dst.id + ")"}`,
      `       TYPE: ${f.type === "policy-verdict" ? "policy-verdict:" + f.match + " " + f.dir : f.type === "drop" ? f.reason : f.sub}`, `    VERDICT: ${f.verdict}`, `    SUMMARY: ${f.summary}`];
    return L.join("\n");
  }
  // filters: Hubble ORs repeated flags of the same kind and ANDs different kinds
  function flowFilter(f, F) {
    const any = (k, fn) => { const v = F.$all(k); return !v.length || v.some(fn); };
    const podMatch = (e, v) => { if (!e || e.world || e.host) return false; v = String(v); const [ns, nm] = v.includes("/") ? v.split("/") : [null, v]; return (!ns || e.ns === ns) && e.pod.startsWith(nm); };
    const ns = F.$all("namespace").concat(F.$all("n"));
    if (ns.length && !ns.some(n => f.src.ns === n || f.dst.ns === n)) return false;
    if (!any("from-namespace", n => f.src.ns === n)) return false;
    if (!any("to-namespace", n => f.dst.ns === n)) return false;
    if (!any("pod", v => podMatch(f.src, v) || podMatch(f.dst, v))) return false;
    if (!any("from-pod", v => podMatch(f.src, v))) return false;
    if (!any("to-pod", v => podMatch(f.dst, v))) return false;
    if (!any("verdict", v => f.verdict === String(v).toUpperCase())) return false;
    const types = F.$all("type").concat(F.$all("t"));
    if (types.length && !types.some(t => { t = String(t).toLowerCase(); return t === f.type || (t === "l7" && f.type === "l7") || (t.startsWith("trace") && f.type === "trace" && (t === "trace" || t === "trace:" + f.sub)) || (t.startsWith("drop") && f.type === "drop"); })) return false;
    if (!any("protocol", p => { p = String(p).toLowerCase(); return p === "http" ? !!f.http : p === "dns" ? (!!f.dns || f.dport === 53 || f.sport === 53) : p === String(f.proto).toLowerCase(); })) return false;
    if (!any("http-status", s => { if (!f.http || !f.http.code) return false; s = String(s); return s.endsWith("+") ? String(f.http.code).startsWith(s.slice(0, -1)) : String(f.http.code) === s; })) return false;
    if (!any("http-method", m => f.http && f.http.method === String(m).toUpperCase())) return false;
    if (!any("http-path", p => { try { return f.http && new RegExp(p).test(f.http.url.replace(/^http:\/\/[^/]+/, "")); } catch (e) { return false; } })) return false;
    if (!any("port", p => f.sport === +p || f.dport === +p)) return false;
    if (!any("to-port", p => f.dport === +p)) return false;
    if (!any("from-port", p => f.sport === +p)) return false;
    if (!any("ip", ip => f.src.ip === ip || f.dst.ip === ip)) return false;
    if (!any("to-ip", ip => f.dst.ip === ip)) return false;
    if (!any("from-ip", ip => f.src.ip === ip)) return false;
    if (!any("to-fqdn", q => (f.dst.name && patMatch(q, f.dst.name)) || (f.dns && patMatch(q, f.dns.q)))) return false;
    if (!any("fqdn", q => (f.dst.name && patMatch(q, f.dst.name)) || (f.src.name && patMatch(q, f.src.name)) || (f.dns && patMatch(q, f.dns.q)))) return false;
    if (!any("traffic-direction", d => String(f.dir || "").toLowerCase() === String(d).toLowerCase())) return false;
    const lab = (e, s) => { s = String(s); const [k, v] = s.split("="); return (e.labels || []).some(x => { const kv = x.replace(/^(k8s|reserved):/, ""); return v == null ? kv.split("=")[0] === k : kv === k + "=" + v; }); };
    if (!any("label", s => lab(f.src, s) || lab(f.dst, s)) || !any("l", s => lab(f.src, s) || lab(f.dst, s))) return false;
    if (!any("from-label", s => lab(f.src, s))) return false;
    if (!any("to-label", s => lab(f.dst, s))) return false;
    if (!any("identity", id => f.src.id === +id || f.dst.id === +id)) return false;
    if (!any("node-name", n => f.node === n || String(f.node).startsWith(n))) return false;
    return true;
  }
  const HTV = ["namespace", "n", "pod", "from-pod", "to-pod", "verdict", "protocol", "http-status", "http-method", "http-path", "port", "to-port", "from-port", "last", "first", "o", "output", "type", "t", "from-namespace", "to-namespace", "label", "l", "from-label", "to-label", "to-fqdn", "from-fqdn", "fqdn", "since", "until", "node-name", "server", "identity", "from-identity", "to-identity", "traffic-direction", "ip", "from-ip", "to-ip", "time-format", "color"];
  function observe(W, c, a, ctx, nodeOnly) {
    const { f } = E.flags(a, HTV);
    const follow = f.f || f.follow;
    const startSeq = c.cilium.seq;
    if (follow) ctx.session.tick(10);
    let fl = c.cilium.flows.filter(x => (!nodeOnly || x.node === nodeOnly) && flowFilter(x, f));
    if (follow) { const last = f.last != null ? +f.last : 0; const old = fl.filter(x => x.id <= startSeq).slice(-last); fl = (last ? old : []).concat(fl.filter(x => x.id > startSeq)); }
    else if (f.first != null) fl = fl.slice(0, +f.first);
    else fl = fl.slice(-(f.last != null ? Math.max(0, +f.last) : 20));
    fl.forEach(x => { W.cilShown[x.id] = 1; });
    const o = String(f.$one("o", "output") || "compact");
    if (!fl.length) return follow ? "" : "";
    if (o === "json" || o === "jsonpb") return fl.map(x => jsonFlow(W, x)).join("\n");
    if (o === "dict") return fl.map(x => dictFlow(W, x)).join("\n------------\n");
    if (o === "table") return E.table(["TIMESTAMP", "SOURCE", "DESTINATION", "TYPE", "VERDICT", "SUMMARY"], fl.map(x => [ts(W, x), (x.reply ? x.dst : x.src).world ? `${(x.reply ? x.dst : x.src).name || (x.reply ? x.dst : x.src).ip}:${x.reply ? x.dport : x.sport}` : `${(x.reply ? x.dst : x.src).ns}/${(x.reply ? x.dst : x.src).pod}:${x.reply ? x.dport : x.sport}`, (x.reply ? x.src : x.dst).world ? `${(x.reply ? x.src : x.dst).name || (x.reply ? x.src : x.dst).ip}:${x.reply ? x.sport : x.dport}` : `${(x.reply ? x.src : x.dst).ns}/${(x.reply ? x.src : x.dst).pod}:${x.reply ? x.sport : x.dport}`, x.type === "policy-verdict" ? `policy-verdict:${x.match} ${x.dir}` : x.type === "drop" ? x.reason : x.sub, x.verdict, x.summary]));
    if (o !== "compact") return err(`Error: invalid output format: ${o}`);
    return fl.map(x => compact(W, x, f["print-node-name"])).join("\n");
  }

  // ---------------- hubble CLI ----------------
  const RELAY_DOWN = "failed to connect to 'localhost:4245': connection error: desc = \"transport: error while dialing: dial tcp 127.0.0.1:4245: connect: connection refused\"";
  C.hubble = function (argv, ctx) {
    const W = ctx.W, t = E.tx(W), a = argv.slice(1), sub = a[0];
    const fp = inPod(ctx); const c = fp ? W.clusters[fp.cluster] : E.cluster(W);
    if (!sub || sub === "help" || sub === "--help") return "Hubble is a utility to observe and inspect recent Cilium routed traffic in a cluster.\n\nUsage:\n  hubble [command]\n\nAvailable Commands:\n  config      Modify or view hubble config\n  list        List Hubble objects\n  observe     Observe flows and events of a Hubble server\n  status      Display status of Hubble server\n  version     Display detailed version information";
    if (sub === "version") return `hubble v${VER}@HEAD-2b1a4e3 compiled with go1.24.4 on linux/amd64`;
    if (!cil(c)) return err(RELAY_DOWN);
    const local = fp && isAgent(fp.pod);
    const viaRelay = !fp && (c.cilium.pf || a.includes("-P") || a.includes("--port-forward")) && c.cilium.relay && relayReady(c);
    if (!local && !viaRelay) {
      const why = !c.cilium.relay ? t("Hubble Relay is not deployed: run cilium hubble enable", "Hubble Relay לא מותקן: הרץ cilium hubble enable") : !relayReady(c) ? t("Hubble Relay is not ready yet: cilium status --wait", "Hubble Relay עוד לא מוכן: cilium status --wait") : t("nothing listens on localhost:4245: run cilium hubble port-forward & (or add -P)", "אף אחד לא מאזין ב-localhost:4245: הרץ cilium hubble port-forward & (או הוסף -P)");
      return err(RELAY_DOWN + "\n   (" + why + ")");
    }
    const nodes = E.list(c, "Node"), flows = c.cilium.flows.length;
    if (sub === "status") c.cilium.hubOK = true;
    if (sub === "status") return `Healthcheck (via ${local ? "unix:///var/run/cilium/hubble.sock" : "localhost:4245"}): Ok\nCurrent/Max Flows: ${Math.min(flows, MAXFLOWS).toLocaleString("en-US")}/${local ? "4,095" : (MAXFLOWS * nodes.length).toLocaleString("en-US")} (${(Math.min(flows, MAXFLOWS) / (local ? MAXFLOWS : MAXFLOWS * nodes.length) * 100).toFixed(2)}%)\nFlows/s: ${(Math.min(flows, 400) / 60).toFixed(2)}${local ? "" : `\nConnected Nodes: ${nodes.length}/${nodes.length}`}`;
    if (sub === "list" && /^nodes?$/.test(a[1] || "")) return E.table(["NAME", "STATUS", "AGE", "FLOWS/S", "CURRENT/MAX-FLOWS"], nodes.map(n => { const k = c.cilium.flows.filter(x => x.node === n.metadata.name).length; return [n.metadata.name, "Connected", E.age(W.now - n.metadata.creationTimestamp), (k / 60).toFixed(2), `${k}/4095 (${(k / 40.95).toFixed(2)}%)`]; }));
    if (sub === "observe") return observe(W, c, a.slice(1), ctx, local ? fp.pod.spec.nodeName : null);
    if (sub === "config") return "server: localhost:4245\ntimeout: 5s\nrequest-timeout: 12s\ntls: false";
    return err(`Error: unknown command "${sub}" for "hubble"\nRun 'hubble --help' for usage.`);
  };

  // ---------------- cilium CLI (on the laptop) ----------------
  function dsLine(o) { const s = (o && o.status) || {}; const d = s.desiredNumberScheduled || 0, r = s.numberReady || 0; return `Desired: ${d}, Ready: ${r}/${d}, Available: ${r}/${d}` + (r < d ? `, Unavailable: ${d - r}/${d}` : ""); }
  function depLine(o) { const s = (o && o.status) || {}; const d = o ? o.spec.replicas : 0, r = s.readyReplicas || 0; return `Desired: ${d}, Ready: ${r}/${d}, Available: ${r}/${d}` + (r < d ? `, Unavailable: ${d - r}/${d}` : ""); }
  function ciliumStatus(W, c) {
    const ds = E.find(c, "DaemonSet", "cilium", ksys), env = E.find(c, "DaemonSet", "cilium-envoy", ksys), op = E.find(c, "Deployment", "cilium-operator", ksys), rl = E.find(c, "Deployment", "hubble-relay", ksys), ui = E.find(c, "Deployment", "hubble-ui", ksys);
    const ok = (o, isDs) => { if (!o) return "disabled"; const s = o.status || {}; const good = isDs ? s.numberReady === s.desiredNumberScheduled && s.desiredNumberScheduled > 0 : (s.readyReplicas || 0) >= o.spec.replicas; return good ? "OK" : "1 errors, 1 warnings"; };
    const userPods = E.list(c, "Pod").filter(p => !p.spec.hostNetwork && !["Succeeded", "Failed"].includes(p.status.phase));
    const managed = userPods.filter(p => running(p) && p.status.podIP && agents(c).some(a => a.spec.nodeName === p.spec.nodeName && E.podReady(a)));
    const L = [
      "    /¯¯\\",
      ` /¯¯\\__/¯¯\\    Cilium:             ${ok(ds, true)}`,
      ` \\__/¯¯\\__/    Operator:           ${ok(op)}`,
      ` /¯¯\\__/¯¯\\    Envoy DaemonSet:    ${ok(env, true)}`,
      ` \\__/¯¯\\__/    Hubble Relay:       ${ok(rl)}`,
      "    \\__/       ClusterMesh:        disabled",
      "",
      `DaemonSet              cilium                   ${dsLine(ds)}`,
      `DaemonSet              cilium-envoy             ${dsLine(env)}`,
      `Deployment             cilium-operator          ${depLine(op)}`
    ];
    if (rl) L.push(`Deployment             hubble-relay             ${depLine(rl)}`);
    if (ui) L.push(`Deployment             hubble-ui                ${depLine(ui)}`);
    const podsOf = (o) => o ? E.list(c, "Pod", ksys).filter(p => E.labelsMatch(p.metadata.labels, E.get(o, "spec.selector.matchLabels") || { none: "x" }) && !p.metadata.deletionTimestamp) : [];
    const run = (o) => podsOf(o).filter(running).length;
    L.push(`Containers:            cilium                   Running: ${run(ds)}`, `                       cilium-envoy             Running: ${run(env)}`, `                       cilium-operator          Running: ${run(op)}`, `                       clustermesh-apiserver    `, `                       hubble-relay             ${rl ? "Running: " + run(rl) : ""}`);
    if (ui) L.push(`                       hubble-ui                Running: ${run(ui)}`);
    L.push(`Cluster Pods:          ${managed.length}/${userPods.length} managed by Cilium`, `Helm chart version:    ${VER}`,
      `Image versions         cilium             quay.io/cilium/cilium:v${VER}@sha256:1e0f6ba4b4c2: ${podsOf(ds).length}`,
      `                       cilium-envoy       quay.io/cilium/cilium-envoy:v1.32.6-1749271279-0864395884b263913eac200ee2048fd985f8e626@sha256:9f69e290: ${podsOf(env).length}`,
      `                       cilium-operator    quay.io/cilium/operator-generic:v${VER}@sha256:f954c97e: ${podsOf(op).length}`);
    if (rl) L.push(`                       hubble-relay       quay.io/cilium/hubble-relay:v${VER}@sha256:7e2fd4c8: ${podsOf(rl).length}`);
    const bad = !ds || (ds.status || {}).numberReady !== (ds.status || {}).desiredNumberScheduled;
    if (bad) L.push(`Errors:                cilium             cilium          ${((ds && ds.status) || {}).desiredNumberScheduled - ((ds && ds.status) || {}).numberReady || 1} pods of DaemonSet cilium are not ready`);
    return L.join("\n");
  }
  const allReady = (c) => { const ds = E.find(c, "DaemonSet", "cilium", ksys), op = E.find(c, "Deployment", "cilium-operator", ksys), rl = E.find(c, "Deployment", "hubble-relay", ksys); const okD = (o) => o && o.status && o.status.numberReady === o.status.desiredNumberScheduled && o.status.desiredNumberScheduled > 0; const okP = (o) => !o || (o.status && (o.status.readyReplicas || 0) >= o.spec.replicas); return okD(ds) && okP(op) && okP(rl); };
  function configView(c) { const cfg = c.cilium.cfg; return Object.keys(cfg).sort().map(k => padR(k, 48) + cfg[k]).join("\n"); }
  function restartAgents(W, c) { agents(c).forEach(p => E.delObj ? E.delObj(W, c, p) : E.del(c, p)); }
  C.cilium = function (argv, ctx) {
    const W = ctx.W, t = E.tx(W), a = argv.slice(1).filter(x => x !== "&"), sub = (a[0] || "").replace(/&$/, "");
    const fp = inPod(ctx);
    if (fp) return err(`sh: cilium: not found` + (isAgent(fp.pod) ? "\n" + t("   (inside the agent the binary is called cilium-dbg since Cilium 1.15)", "   (בתוך ה-agent הבינארי נקרא cilium-dbg מאז Cilium 1.15)") : ""), 127);
    if (!sub || sub === "help" || sub === "--help") return "CLI to install, manage, & troubleshooting Cilium clusters running Kubernetes.\n\nUsage:\n  cilium [command]\n\nAvailable Commands:\n  config       Manage Configuration\n  connectivity Connectivity troubleshooting\n  hubble       Hubble observability\n  install      Install Cilium in a Kubernetes cluster using Helm\n  status       Display status\n  sysdump      Collects information required to troubleshoot issues with Cilium and Hubble\n  upgrade      Upgrade a Cilium installation a Kubernetes cluster using Helm\n  version      Display detailed version information";
    const c = E.cluster(W);
    if (sub === "version") return `cilium-cli: v0.18.5 compiled with go1.24.4 on linux/amd64\ncilium image (default): v1.17.5\ncilium image (stable): v1.18.0\ncilium image (running): ${cil(c) ? c.cilium.ver : "unknown. Unable to obtain cilium version. Reason: release: not found"}`;
    if (!c) return err("Error: Unable to create Kubernetes client: invalid configuration: no configuration has been provided");
    if (!cil(c)) return err(`    /¯¯\\\n /¯¯\\__/¯¯\\    Cilium:             1 errors\n \\__/¯¯\\__/    Operator:           disabled\n\nErrors:                cilium             cilium          daemonsets.apps "cilium" not found\nstatus check failed: [daemonsets.apps "cilium" not found]`);
    const { f, _ } = E.flags(a.slice(1), ["test", "namespace", "n", "wait-duration", "output", "o"]);
    if (sub === "status") {
      if (f.wait) { for (let i = 0; i < 60 && !allReady(c); i += 5) ctx.session.tick(5); }
      return ciliumStatus(W, c);
    }
    if (sub === "config") {
      if (_[0] === "view") return configView(c);
      if (_[0] === "set" && _[1] && _.length >= 3) {
        c.cilium.cfg[_[1]] = String(_[2]); syncCfg(c);
        if (_[1] === "kube-proxy-replacement") c.cilium.kpr = /^(true|strict)$/.test(String(_[2]));
        if (_[1] === "enable-l7-proxy") c.cilium.cfg["enable-l7-proxy"] = String(_[2]);
        const restart = String(f.restart) !== "false";
        if (restart) restartAgents(W, c);
        return `✨ Patching ConfigMap cilium-config with ${_[1]}=${_[2]}...` + (restart ? "\n♻️  Restarted Cilium pods" : "");
      }
      if (_[0] === "delete" && _[1]) { delete c.cilium.cfg[_[1]]; syncCfg(c); restartAgents(W, c); return `🔥 Deleting ${_[1]} from ConfigMap cilium-config...\n♻️  Restarted Cilium pods`; }
      return err("Error: accepts one of: view, set <key> <value>, delete <key>");
    }
    if (sub === "hubble") {
      const op = (_[0] || "").replace(/&$/, "");
      if (op === "enable") {
        if (c.cilium.relay && (!f.ui || c.cilium.ui)) return "";
        enableRelay(W, c, !!f.ui);
        return f.ui ? "" : "";
      }
      if (op === "disable") { c.cilium.relay = false; c.cilium.pf = false; ["hubble-relay", "hubble-ui"].forEach(n => { const d = E.find(c, "Deployment", n, ksys); if (d) E.delObj ? E.delObj(W, c, d) : E.del(c, d); }); return ""; }
      if (op === "port-forward") {
        if (!c.cilium.relay) return err(`Error: Unable to port forward: services "hubble-relay" not found`);
        if (!relayReady(c)) return err(`Error: Unable to port forward: no running pods found for service hubble-relay`);
        c.cilium.pf = true; return "ℹ️  Hubble Relay is available at 127.0.0.1:4245";
      }
      if (op === "ui") { if (!c.cilium.ui) return err(`Error: Unable to port forward: services "hubble-ui" not found`); return "ℹ️  Opening \"http://localhost:12000\" in your browser..."; }
      return err(`Error: unknown command "${op}" for "cilium hubble"`);
    }
    if (sub === "connectivity") {
      if (_[0] !== "test" && _[0] !== "perf") return err(`Error: unknown command "${_[0] || ""}" for "cilium connectivity"`);
      if (!allReady(c)) { ctx.session.tick(30); if (!allReady(c)) return err("⌛ [default] Waiting for Cilium to become ready before running tests...\nError: Connectivity test failed: cilium status check failed: 1 pods of DaemonSet cilium are not ready"); }
      ctx.session.tick(90);
      if (!E.find(c, "Namespace", "cilium-test-1")) E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name: "cilium-test-1" } });
      const n = E.list(c, "Node").length, flt = f.test ? String(f.test) : null;
      const svcOK = c.cilium.kpr || kubeProxy(c);
      const L = [`ℹ️  Monitor aggregation detected, will skip some flow validation steps`, `✨ [default] Creating namespace cilium-test-1 for connectivity check...`, `✨ [default] Deploying echo-same-node service...`, n > 1 ? `✨ [default] Deploying echo-other-node service...` : `ℹ️  [default] Skipping tests that require a node without Cilium`, `✨ [default] Deploying client deployment...`, `✨ [default] Deploying client2 deployment...`, `⌛ [default] Waiting for deployment cilium-test-1/client to become ready...`, `⌛ [default] Waiting for deployment cilium-test-1/echo-same-node to become ready...`, `⌛ [default] Waiting for pod cilium-test-1/client-645b68dcf7-s5mdb to reach DNS server on cilium-test-1/echo-same-node-6c98489c8d-547mc pod...`, `⌛ [default] Waiting for Service cilium-test-1/echo-same-node to become ready...`, `⌛ [default] Waiting for NodePort ${E.list(c, "Node")[0].status.addresses[0].address}:31478 (cilium-test-1/echo-same-node) to become ready...`, c.cilium.relay ? `🔭 Enabling Hubble telescope...` : `ℹ️  Hubble is disabled, flow validation will be skipped`, `🏃[cilium-test-1] Running ${flt ? 4 : 112} tests ...`,
        `[=] [cilium-test-1] Test [no-policies] [1/112]`, `..........................`, `[=] [cilium-test-1] Test [no-policies-extra] [3/112]`, `....`, `[=] [cilium-test-1] Test [allow-all-except-world] [4/112]`, `..........`, `[=] [cilium-test-1] Test [client-ingress] [5/112]`, `..`, `[=] [cilium-test-1] Test [client-egress-l7] [38/112]`, `......`, `[=] [cilium-test-1] Test [to-fqdns] [61/112]`, `....`];
      if (!svcOK) { L.push(`[=] [cilium-test-1] Test [no-policies] [1/112]`, `  ❌ curl command curl -w %{local_ip}:%{local_port} -> %{remote_ip}:%{remote_port} = %{response_code} --silent --fail --show-error --output /dev/null --connect-timeout 2 --max-time 10 http://echo-same-node:8080/ failed: command terminated with exit code 28`, `📋 Test Report [cilium-test-1]`, `❌ 1/68 tests failed (6/512 actions), 44 tests skipped, 0 scenarios skipped:`, `Test [no-policies]:`, `  ❌ no-policies/pod-to-service/curl-0: cilium-test-1/client-645b68dcf7-s5mdb -> cilium-test-1/echo-same-node (echo-same-node:8080)`); c.cilium.ctFailed = true; return err(L.join("\n")); }
      L.push(`✅ [cilium-test-1] All ${flt ? 4 : 68} tests (${flt ? 24 : 512} actions) successful, ${flt ? 108 : 44} tests skipped, 0 scenarios skipped.`);
      c.cilium.ctPassed = true;
      return L.join("\n");
    }
    if (sub === "install") return err("Error: Unable to install Cilium: cannot re-use a name that is still in use");
    if (sub === "upgrade") { ctx.session.tick(20); return `🔮 Auto-detected Kubernetes kind: EKS\nℹ️  Using Cilium version ${VER}\n🔮 Auto-detected cluster name: ${c.name}`; }
    if (sub === "sysdump") { ctx.session.tick(30); E.write(W, `cilium-sysdump-20261218-${p2(E.wall(W).getUTCHours())}${p2(E.wall(W).getUTCMinutes())}.zip`, "(binary)"); return `🔍 Collecting sysdump with cilium-cli version: v0.18.5, args: [sysdump]\n🔍 Collecting Kubernetes nodes\n🔍 Collecting Cilium network policies\n🔍 Collecting Hubble flows from Cilium pods\n🗳 Compiling sysdump\n✅ The sysdump has been saved to cilium-sysdump-20261218-${p2(E.wall(W).getUTCHours())}${p2(E.wall(W).getUTCMinutes())}.zip`; }
    return err(`Error: unknown command "${sub}" for "cilium"\nRun 'cilium --help' for usage.`);
  };

  // ---------------- cilium-dbg (inside an agent pod) ----------------
  function nodeIP(c, name) { const n = E.find(c, "Node", name); return n ? n.status.addresses[0].address : "10.0.1.10"; }
  function agentStatus(W, c, pod, verbose) {
    const node = pod.spec.nodeName, eps = E.list(c, "Pod").filter(p => p.spec.nodeName === node && running(p) && !p.spec.hostNetwork);
    const ni = E.list(c, "Node").findIndex(n => n.metadata.name === node) + 1;
    const nodes = E.list(c, "Node").length, redirects = eps.filter(p => { const v = verdict(c, "ingress", p, { pod: true, ns: "~", labels: {}, rawLabels: {} }, 1, "TCP"); return v.http; }).length;
    const L = [
      "KVStore:                 Disabled   ",
      `Kubernetes:              Ok         1.33 (v1.33.4) [linux/amd64]`,
      `Kubernetes APIs:         ["EndpointSliceOrEndpoint", "cilium/v2::CiliumClusterwideNetworkPolicy", "cilium/v2::CiliumEndpoint", "cilium/v2::CiliumNetworkPolicy", "cilium/v2::CiliumNode", "cilium/v2alpha1::CiliumCIDRGroup", "core/v1::Namespace", "core/v1::Pods", "core/v1::Service", "networking.k8s.io/v1::NetworkPolicy"]`,
      `KubeProxyReplacement:    ${c.cilium.kpr ? `True   [eth0   ${nodeIP(c, node)} fe80::4a0:${ni}ff:fe2e:9b1 (Direct Routing)]` : "False"}`,
      "Host firewall:           Disabled",
      "SRv6:                    Disabled",
      "CNI Chaining:            none",
      "CNI Config file:         successfully wrote CNI configuration file to /host/etc/cni/net.d/05-cilium.conflist",
      `Cilium:                  Ok   ${VER} (v${VER}-2b1a4e3c)`,
      "NodeMonitor:             Listening for events on 2 CPUs with 64x4096 of shared memory",
      "Cilium health daemon:    Ok   ",
      `IPAM:                    IPv4: ${eps.length + 2}/254 allocated from 10.244.${ni}.0/24, `,
      "IPv4 BIG TCP:            Disabled",
      "IPv6 BIG TCP:            Disabled",
      "BandwidthManager:        Disabled",
      "Routing:                 Network: Tunnel [vxlan]   Host: " + (c.cilium.kpr ? "BPF" : "Legacy"),
      "Attach Mode:             TCX",
      "Device Mode:             veth",
      "Masquerading:            BPF   [eth0]   10.244.0.0/16 [IPv4: Enabled, IPv6: Disabled]",
      `Controller Status:       ${38 + eps.length * 4}/${38 + eps.length * 4} healthy`,
      `Proxy Status:            OK, ip 10.244.${ni}.1, ${redirects} redirects active on ports 10000-20000, Envoy: external`,
      "Global Identity Range:   min 256, max 65535",
      `Hubble:                  Ok              Current/Max Flows: ${Math.min(c.cilium.flows.filter(x => x.node === node).length, 4095)}/4095 (${(Math.min(c.cilium.flows.filter(x => x.node === node).length, 4095) / 40.95).toFixed(2)}%), Flows/s: ${(c.cilium.flows.filter(x => x.node === node && W.now - x.at < 60).length / 60).toFixed(2)}   Metrics: Disabled`,
      "Encryption:              Disabled        ",
      `Cluster health:          ${nodes}/${nodes} reachable   (${E.iso(W)})`,
      "Name                     IP              Node   Endpoints",
      `Modules Health:          Stopped(0) Degraded(0) OK(${58})`
    ];
    if (verbose) L.push("", "KubeProxyReplacement Details:", "  Status:                 " + (c.cilium.kpr ? "True" : "False"), "  Socket LB:              " + (c.cilium.kpr ? "Enabled" : "Disabled"), "  Socket LB Tracing:      Enabled", "  Devices:                eth0   " + nodeIP(c, node), "  Mode:                   SNAT", "  Backend Selection:      Random", "  Session Affinity:       Enabled", "  Services:", "  - ClusterIP:      Enabled", "  - NodePort:       " + (c.cilium.kpr ? "Enabled (Range: 30000-32767)" : "Disabled"), "  - LoadBalancer:   " + (c.cilium.kpr ? "Enabled" : "Disabled"), "  - externalIPs:    " + (c.cilium.kpr ? "Enabled" : "Disabled"), "  - HostPort:       " + (c.cilium.kpr ? "Enabled" : "Disabled"));
    return L.join("\n");
  }
  function endpointList(c, pod) {
    const node = pod.spec.nodeName, ni = E.list(c, "Node").findIndex(n => n.metadata.name === node) + 1;
    const rows = [{ id: 241 + ni, ing: "Disabled", eg: "Disabled", ident: 1, labels: ["reserved:host"], ip: "" }, { id: 873 + ni, ing: "Disabled", eg: "Disabled", ident: 4, labels: ["reserved:health"], ip: `10.244.${ni}.${200 + ni}` }];
    E.list(c, "Pod").filter(p => p.spec.nodeName === node && running(p) && p.status.podIP && !p.spec.hostNetwork).sort((x, y) => epIdOf(x) - epIdOf(y)).forEach(p => rows.push({ id: epIdOf(p), ing: enforcedFor(c, p, "ingress") ? "Enabled" : "Disabled", eg: enforcedFor(c, p, "egress") ? "Enabled" : "Disabled", ident: identityOf(c, p), labels: labelList(idLabels(c, p)).filter(l => !/namespace\.labels\.kubernetes\.io/.test(l) || true), ip: p.status.podIP }));
    const L = [padR("ENDPOINT", 11) + padR("POLICY (ingress)", 19) + padR("POLICY (egress)", 18) + padR("IDENTITY", 11) + padR("LABELS (source:key[=value])", 66) + padR("IPv6", 7) + padR("IPv4", 14) + "STATUS", padR("", 11) + padR("ENFORCEMENT", 19) + padR("ENFORCEMENT", 18)];
    rows.forEach(r => { r.labels.forEach((l, i) => { L.push(i === 0 ? padR(r.id, 11) + padR(r.ing, 19) + padR(r.eg, 18) + padR(r.ident, 11) + padR(l, 66) + padR("", 7) + padR(r.ip, 14) + "ready" : padR("", 59) + l); }); });
    return L.join("\n").replace(/[ ]+$/gm, "");
  }
  function policyGet(c) {
    const out = [];
    E.list(c, "NetworkPolicy").forEach(np => {
      const sel = { matchLabels: Object.assign({}, ...Object.entries(E.get(np, "spec.podSelector.matchLabels") || {}).map(([k, v]) => ({ ["any:" + k]: v })), { "k8s:io.kubernetes.pod.namespace": np.metadata.namespace }) };
      const conv = (rs, dir) => (rs || []).map(r => { const peers = dir === "ingress" ? r.from : r.to; const o = {}; if (peers && peers.length) o[dir === "ingress" ? "fromEndpoints" : "toEndpoints"] = peers.filter(p => !p.ipBlock).map(p => ({ matchLabels: Object.assign({}, ...Object.entries((p.podSelector || {}).matchLabels || {}).map(([k, v]) => ({ ["any:" + k]: v })), p.namespaceSelector ? {} : { "k8s:io.kubernetes.pod.namespace": np.metadata.namespace }) })); if (r.ports && r.ports.length) o.toPorts = [{ ports: r.ports.map(p => ({ port: String(p.port), protocol: p.protocol || "TCP" })) }]; return o; });
      const rule = { endpointSelector: sel };
      const types = kTypes(np);
      if (types.includes("Ingress")) rule.ingress = (np.spec.ingress || []).length ? conv(np.spec.ingress, "ingress") : [{}];
      if (types.includes("Egress")) rule.egress = (np.spec.egress || []).length ? conv(np.spec.egress, "egress") : [{}];
      rule.labels = [{ key: "io.cilium.k8s.policy.derived-from", value: "NetworkPolicy", source: "k8s" }, { key: "io.cilium.k8s.policy.name", value: np.metadata.name, source: "k8s" }, { key: "io.cilium.k8s.policy.namespace", value: np.metadata.namespace, source: "k8s" }, { key: "io.cilium.k8s.policy.uid", value: np.metadata.uid, source: "k8s" }];
      rule.enableDefaultDeny = { ingress: types.includes("Ingress"), egress: types.includes("Egress") };
      out.push(rule);
    });
    cRules(c).forEach(en => {
      const s = E.clone(en.spec); const sel = E.clone(s.endpointSelector || {});
      if (en.ns) sel.matchLabels = Object.assign({}, sel.matchLabels || {}, { "k8s:io.kubernetes.pod.namespace": en.ns });
      const rule = Object.assign({ endpointSelector: sel }, s); rule.endpointSelector = sel; delete rule.description;
      rule.labels = [{ key: "io.cilium.k8s.policy.derived-from", value: en.kind, source: "k8s" }, { key: "io.cilium.k8s.policy.name", value: en.name, source: "k8s" }].concat(en.ns ? [{ key: "io.cilium.k8s.policy.namespace", value: en.ns, source: "k8s" }] : []).concat([{ key: "io.cilium.k8s.policy.uid", value: en.uid, source: "k8s" }]);
      rule.enableDefaultDeny = { ingress: enforces(en.spec, "ingress"), egress: enforces(en.spec, "egress") };
      out.push(rule);
    });
    const rev = 1 + E.list(c, "NetworkPolicy").concat(E.list(c, "CiliumNetworkPolicy"), E.list(c, "CiliumClusterwideNetworkPolicy")).reduce((a, o) => a + (o.metadata.generation || 1), 0);
    return JSON.stringify(out, null, 2) + `\nRevision: ${rev}`;
  }
  function serviceRows(W, c, node) {
    const rows = []; let id = 1;
    rows.push({ id: id++, fe: "10.96.0.1:443/TCP", type: "ClusterIP", be: ["10.0.0.250:443/TCP"] });
    E.list(c, "Service").slice().sort((a, b) => a.metadata.creationTimestamp - b.metadata.creationTimestamp).forEach(s => {
      if (!s.spec.clusterIP || s.spec.clusterIP === "None") return;
      (s.spec.ports || []).forEach(sp => {
        const eps = E.endpoints(W, c, s).filter(e => e.svcPort === sp.port);
        const be = eps.map(e => `${e.ip}:${e.port}/${sp.protocol || "TCP"}`);
        rows.push({ id: id++, fe: `${s.spec.clusterIP}:${sp.port}/${sp.protocol || "TCP"}`, type: "ClusterIP", be, svc: s });
        if (sp.nodePort && c.cilium.kpr) {
          const local = s.spec.externalTrafficPolicy === "Local" ? eps.filter(e => e.pod.spec.nodeName === node).map(e => `${e.ip}:${e.port}/${sp.protocol || "TCP"}`) : be;
          rows.push({ id: id++, fe: `${nodeIP(c, node)}:${sp.nodePort}/${sp.protocol || "TCP"}`, type: "NodePort" + (s.spec.externalTrafficPolicy === "Local" ? " (Local)" : ""), be: local, svc: s });
          rows.push({ id: id++, fe: `0.0.0.0:${sp.nodePort}/${sp.protocol || "TCP"}`, type: "NodePort" + (s.spec.externalTrafficPolicy === "Local" ? " (Local)" : ""), be: local, svc: s });
        }
      });
    });
    return rows;
  }
  function serviceList(W, c, pod) {
    const rows = serviceRows(W, c, pod.spec.nodeName);
    c.cilium.svcSeen = c.cilium.svcSeen || {};
    rows.forEach(r => { if (r.svc && r.type === "ClusterIP") c.cilium.svcSeen[r.svc.metadata.namespace + "/" + r.svc.metadata.name] = r.be.length; });
    const L = [padR("ID", 5) + padR("Frontend", 23) + padR("Service Type", 18) + "Backend"];
    rows.forEach(r => { if (!r.be.length) L.push(padR(r.id, 5) + padR(r.fe, 23) + padR(r.type, 18)); else r.be.forEach((b, i) => L.push(i === 0 ? padR(r.id, 5) + padR(r.fe, 23) + padR(r.type, 18) + `${i + 1} => ${b} (active)` : padR("", 46) + `${i + 1} => ${b} (active)`)); });
    return L.join("\n").replace(/[ ]+$/gm, "");
  }
  function monitorDrops(W, c, pod, ctx) {
    const node = pod.spec.nodeName, start = c.cilium.seq;
    ctx.session.tick(10);
    const drops = c.cilium.flows.filter(x => x.type === "drop" && x.node === node && (x.id > start || W.now - x.at <= 30)).slice(-8);
    const L = ["Listening for events on 2 CPUs with 64x4096 of shared memory", "Press Ctrl-C to quit", `time="${E.iso(W)}" level=info msg="Initializing dissection cache..." subsys=monitor`];
    drops.forEach(x => { const ing = x.dir === "INGRESS"; L.push(`xx drop (${x.reason}) flow 0x${(num("fl" + x.id) >>> 0).toString(16).padStart(8, "0")} to endpoint ${ing && x.dst.epid ? x.dst.epid : 0}, ifindex ${ing ? 7 + (x.dst.epid || 0) % 20 : 0}, file ${x.code === 158 ? "bpf_sock.c:540" : ing ? "bpf_lxc.c:2128" : "bpf_lxc.c:1361"}, , identity ${x.src.id}->${x.dst.world ? "world" : x.dst.id}: ${x.src.ip}:${x.sport} -> ${x.dst.ip}:${x.dport} ${String(x.proto).toLowerCase()}${x.proto === "TCP" ? " SYN" : ""}`); });
    L.push("^CReceived an interrupt, disconnecting from monitor...");
    return L.join("\n");
  }
  function identityList(c) {
    const ids = { 1: ["reserved:host"], 2: ["reserved:world"], 3: ["reserved:unmanaged"], 4: ["reserved:health"], 5: ["reserved:init"], 6: ["reserved:remote-node"], 7: ["reserved:kube-apiserver", "reserved:remote-node"], 8: ["reserved:ingress"] };
    E.list(c, "Pod").filter(p => running(p) && !p.spec.hostNetwork).forEach(p => { ids[identityOf(c, p)] = labelList(idLabels(c, p)); });
    const L = [padR("ID", 8) + "LABELS"];
    Object.keys(ids).map(Number).sort((a, b) => a - b).forEach(id => ids[id].forEach((l, i) => L.push((i === 0 ? padR(id, 8) : padR("", 8)) + l)));
    return L.join("\n");
  }
  function fqdnCache(W, c, pod) {
    const L = [padR("Endpoint", 11) + padR("Source", 9) + padR("FQDN", 36) + padR("TTL", 7) + padR("ExpirationTime", 27) + "IPs"];
    E.list(c, "Pod").filter(p => p.spec.nodeName === pod.spec.nodeName).forEach(p => { const cache = c.cilium.fqdn[p.metadata.uid] || {}; Object.keys(cache).forEach(n => { const e = cache[n]; L.push(padR(epIdOf(p), 11) + padR("lookup", 9) + padR(n + ".", 36) + padR(e.ttl, 7) + padR(E.iso(W, e.at + e.ttl).replace("Z", ".000Z"), 27) + e.ip); }); });
    return L.join("\n");
  }
  C["cilium-dbg"] = function (argv, ctx) {
    const W = ctx.W, t = E.tx(W), fp = inPod(ctx);
    if (!fp || !isAgent(fp.pod)) return err(`${fp ? "sh: " : ""}cilium-dbg: ${fp ? "not found" : "command not found"}\n` + t("   (cilium-dbg runs inside the agent: kubectl -n kube-system exec ds/cilium -- cilium-dbg status)", "   (cilium-dbg רץ בתוך ה-agent: kubectl -n kube-system exec ds/cilium -- cilium-dbg status)"), 127);
    const c = W.clusters[fp.cluster], pod = fp.pod, a = argv.slice(1), sub = a[0], op = a[1];
    const { f } = E.flags(a.slice(1), ["type", "t", "o", "output"]);
    if (!sub || sub === "help" || sub === "--help") return "CLI for interacting with the local Cilium Agent\n\nUsage:\n  cilium-dbg [command]\n\nAvailable Commands:\n  bpf         Direct access to local BPF maps\n  config      Cilium configuration options\n  endpoint    Manage endpoints\n  fqdn        Manage fqdn proxy\n  identity    Manage security identities\n  monitor     Display BPF program events\n  policy      Manage security policies\n  service     Manage services & loadbalancers\n  status      Display status of daemon";
    if (sub === "status") return agentStatus(W, c, pod, f.verbose || f.v);
    if (sub === "endpoint" && /^(list|ls)$/.test(op || "")) return endpointList(c, pod);
    if (sub === "policy" && op === "get") return policyGet(c);
    if (sub === "service" && /^(list|ls)$/.test(op || "")) return serviceList(W, c, pod);
    if (sub === "bpf" && op === "lb" && a[2] === "list") return [padR("SERVICE ADDRESS", 28) + "BACKEND ADDRESS (REVNAT_ID) (SLOT)"].concat(...serviceRows(W, c, pod.spec.nodeName).map(r => r.be.length ? r.be.map((b, i) => padR(r.fe.replace(/\/\w+$/, "") + `/${r.fe.split("/")[1]} (${i + 1})`, 28) + `${b.replace(/\/\w+$/, "")} (${r.id}) (${i + 1})`) : [padR(r.fe.replace(/\/\w+$/, "") + `/${r.fe.split("/")[1]} (0)`, 28) + `0.0.0.0:0 (${r.id}) (0) [${r.type}]`])).join("\n");
    if (sub === "monitor") { const ty = f.$one("type", "t"); if (ty && ty !== "drop" && ty !== "policy-verdict") return "Listening for events on 2 CPUs with 64x4096 of shared memory\nPress Ctrl-C to quit\n^CReceived an interrupt, disconnecting from monitor..."; return monitorDrops(W, c, pod, ctx); }
    if (sub === "identity" && /^(list|ls)$/.test(op || "")) return identityList(c);
    if (sub === "fqdn" && op === "cache" && /^(list|ls)$/.test(a[2] || "")) return fqdnCache(W, c, pod);
    if (sub === "config") return Object.keys(c.cilium.cfg).sort().map(k => padR(k.replace(/(^|-)(\w)/g, (m, d, ch) => ch.toUpperCase()), 34) + c.cilium.cfg[k]).join("\n");
    return err(`Error: unknown command "${a.join(" ")}" for "cilium-dbg"\nRun 'cilium-dbg --help' for usage.`);
  };
  // iptables inside the agent (hostNetwork: it sees the node's tables). Without kube-proxy there is no KUBE-SVC chain at all.
  { const baseIpt = C["iptables-save"];
    C["iptables-save"] = function (argv, ctx) {
      const fp = inPod(ctx); if (!fp || !isAgent(fp.pod)) return baseIpt ? baseIpt(argv, ctx) : err("iptables-save: command not found", 127);
      const W = ctx.W, c = W.clusters[fp.cluster], d = E.wall(W).toUTCString().replace(/ GMT$/, "");
      const L = [`# Generated by iptables-save v1.8.10 (nf_tables) on ${d}`, "*raw", ":PREROUTING ACCEPT [0:0]", ":OUTPUT ACCEPT [0:0]", ":CILIUM_OUTPUT_raw - [0:0]", ":CILIUM_PRE_raw - [0:0]", "-A PREROUTING -m comment --comment \"cilium-feeder: CILIUM_PRE_raw\" -j CILIUM_PRE_raw", "-A OUTPUT -m comment --comment \"cilium-feeder: CILIUM_OUTPUT_raw\" -j CILIUM_OUTPUT_raw", "COMMIT", "*filter", ":INPUT ACCEPT [0:0]", ":FORWARD ACCEPT [0:0]", ":OUTPUT ACCEPT [0:0]", ":CILIUM_FORWARD - [0:0]", ":CILIUM_INPUT - [0:0]", ":CILIUM_OUTPUT - [0:0]"];
      const kp = kubeProxy(c);
      if (kp) L.push(":KUBE-SERVICES - [0:0]", ":KUBE-FORWARD - [0:0]", "-A INPUT -m conntrack --ctstate NEW -m comment --comment \"kubernetes service portals\" -j KUBE-SERVICES");
      L.push("-A INPUT -m comment --comment \"cilium-feeder: CILIUM_INPUT\" -j CILIUM_INPUT", "-A FORWARD -m comment --comment \"cilium-feeder: CILIUM_FORWARD\" -j CILIUM_FORWARD", "-A OUTPUT -m comment --comment \"cilium-feeder: CILIUM_OUTPUT\" -j CILIUM_OUTPUT", "-A CILIUM_FORWARD -o cilium_host -m comment --comment \"cilium: any->cluster on cilium_host forward accept\" -j ACCEPT", "COMMIT", "*nat", ":PREROUTING ACCEPT [0:0]", ":POSTROUTING ACCEPT [0:0]", ":CILIUM_POST_nat - [0:0]");
      if (kp) {
        L.push(":KUBE-SERVICES - [0:0]", ":KUBE-NODEPORTS - [0:0]", "-A PREROUTING -m comment --comment \"kubernetes service portals\" -j KUBE-SERVICES");
        E.list(c, "Service").forEach(s => (s.spec.ports || []).forEach(sp => { const h = E.hash(s.metadata.namespace + s.metadata.name + sp.port, 16).toUpperCase(); L.splice(L.length, 0, `:KUBE-SVC-${h} - [0:0]`, `-A KUBE-SERVICES -d ${s.spec.clusterIP}/32 -p tcp -m comment --comment "${s.metadata.namespace}/${s.metadata.name}${sp.name ? ":" + sp.name : ""} cluster IP" -m tcp --dport ${sp.port} -j KUBE-SVC-${h}`); }));
      }
      L.push("-A POSTROUTING -m comment --comment \"cilium-feeder: CILIUM_POST_nat\" -j CILIUM_POST_nat", "COMMIT", `# Completed on ${d}`);
      return L.join("\n");
    };
  }

  // ---------------- kubectl: exec into ds/<name>, CRD tables ----------------
  const KTV = ["n", "namespace", "o", "output", "l", "selector", "context", "c", "container", "sort-by", "field-selector"];
  function wrapK(prev) {
    return function (argv, ctx) {
      const W = ctx.W, c = E.cluster(W);
      if (!c || !cil(c)) return prev(argv, ctx);
      const dd = argv.indexOf("--"), head = dd < 0 ? argv.slice() : argv.slice(0, dd), tail = dd < 0 ? [] : argv.slice(dd);
      const { _, f } = E.flags(head.slice(1), KTV);
      const verb = _[0], ns = f.$one("n", "namespace") || E.nsOf(W);
      if (f.context) return prev(argv, ctx);
      if (verb === "exec" || verb === "logs") {
        const i = head.findIndex((x, k) => k > 0 && /^(ds|daemonset|daemonsets)\//.test(x));
        if (i > 0) {
          const nm = head[i].split("/")[1], ds = E.find(c, "DaemonSet", nm, ns);
          if (!ds) return err(`Error from server (NotFound): daemonsets.apps "${nm}" not found`);
          const pods = E.list(c, "Pod", ns).filter(p => p.metadata.name.startsWith(nm + "-") && (p.metadata.ownerReferences || []).some(r => r.uid === ds.metadata.uid) && running(p)).sort((a, b) => String(a.spec.nodeName).localeCompare(String(b.spec.nodeName)));
          if (!pods.length) return err(`error: cannot exec into a container in a completed pod; current phase is Pending`);
          head[i] = pods[0].metadata.name; argv = head.concat(tail);
        }
        if (verb === "exec" && tail.length === 2 && /^(\/bin\/)?(sh|bash)$/.test(tail[1])) {
          const pn = head.slice(1).find((x, k, arr) => !x.startsWith("-") && x !== "exec" && !/^(-n|--namespace|-c|--container)$/.test(arr[k - 1] || ""));
          const p = pn && E.find(c, "Pod", pn.replace(/^(po|pod|pods)\//, ""), ns);
          if (isAgent(p)) return { out: "", note: E.tx(W)("This simulator runs one command at a time inside the agent: <code>kubectl -n kube-system exec ds/cilium -- cilium-dbg status</code>. In a real cluster, <code>bash</code> works too.", "הסימולטור מריץ פקודה אחת בכל פעם בתוך ה-agent: <code>kubectl -n kube-system exec ds/cilium -- cilium-dbg status</code>. ב-cluster אמיתי גם <code>bash</code> עובד.") };
        }
      }
      if (verb === "get" && _[1] && !_[1].includes(",") && (!f.o || f.o === "wide") && !f.output && !f.l && !f.selector) {
        const [k, nm0] = _[1].split("/"); const d = E.kindOf(k), nm = nm0 || _[2];
        if (d && /^Cilium(Clusterwide)?NetworkPolicy$|^CiliumEndpoint$/.test(d.kind)) {
          const allNs = f.A || f["all-namespaces"];
          let objs = E.list(c, d.kind, d.nsd && !allNs ? ns : null); if (nm) objs = objs.filter(o => o.metadata.name === nm);
          if (!objs.length) return prev(argv, ctx);
          const age = (o) => E.age(W.now - o.metadata.creationTimestamp), nsH = allNs && d.nsd ? ["NAMESPACE"] : [], nsC = (o) => allNs && d.nsd ? [o.metadata.namespace] : [];
          if (d.kind === "CiliumEndpoint") return E.table(nsH.concat(["NAME", "SECURITY IDENTITY", "ENDPOINT STATE", "IPV4", "IPV6"]), objs.map(o => nsC(o).concat([o.metadata.name, E.get(o, "status.identity.id") || "", E.get(o, "status.state") || "waiting-for-identity", E.get(o, "status.networking.addressing.0.ipv4") || "", ""])));
          return E.table(nsH.concat(["NAME", "AGE", "VALID"]), objs.map(o => nsC(o).concat([o.metadata.name, age(o), cnpInvalid(o) ? "False" : "True"])));
        }
      }
      return prev(argv, ctx);
    };
  }
  C.kubectl = wrapK(C.kubectl);
  C.k = wrapK(C.k);

  // ---------------- task-check helpers ----------------
  E.queryExt.push(function (Q, W) {
    const cl = (name) => name ? W.clusters[name] : E.cluster(W) || Object.values(W.clusters || {})[0];
    if (Q.k && Q.k.curl) { const baseCurl = Q.k.curl; Q.k.curl = function () { W._cilQuiet = true; try { return baseCurl.apply(null, arguments); } finally { W._cilQuiet = false; } }; }
    Q.cil = {
      c: cl,
      on: (cname) => { const c = cl(cname); return !!cil(c); },
      flows: (pred, cname) => { const c = cl(cname); return cil(c) ? c.cilium.flows.filter(pred || (() => true)) : []; },
      // flows the student made (not the apps' background traffic)
      mine: (pred, cname) => Q.cil.flows(x => !x.bg && (!pred || pred(x)), cname),
      // flows the student has seen in hubble observe output
      shown: (pred, cname) => Q.cil.flows(x => W.cilShown[x.id] && (!pred || pred(x)), cname),
      relay: (cname) => { const c = cl(cname); return cil(c) && c.cilium.relay && relayReady(c); },
      // a quiet request (no flows recorded): would this work right now?
      req: (url, fromSel, ns, method, cname) => {
        const c = cl(cname); const u = E.parseUrl(url); const p = E.list(c, "Pod", ns || "default").filter(x => E.labelsMatch(x.metadata.labels, fromSel) && E.podReady(x) && !x.metadata.deletionTimestamp)[0];
        if (!p) return { err: "nopod" };
        W._cilQuiet = true; try { return E.connect(W, { kind: "pod", pod: p, cluster: c.name }, u.host, u.port, { method: method || "GET", path: u.path }); } finally { W._cilQuiet = false; }
      },
      cnp: (name, ns, cname) => { const c = cl(cname); return c && E.find(c, "CiliumNetworkPolicy", name, ns || "default"); },
      cnps: (ns, cname) => { const c = cl(cname); return c ? E.list(c, "CiliumNetworkPolicy", ns) : []; },
      valid: (o) => !!o && !cnpInvalid(o)
    };
  });

  // ---------------- teacher notes ----------------
  E.explain.push(function (argv, W, line) {
    const N = (key, en, he) => ({ key, en, he });
    if (argv[0] === "cilium" && argv[1] === "status") return N("cil-status", "<b>cilium status</b> is the first command on any Cilium page: agents (one per node, a DaemonSet), operator, Envoy and Hubble Relay. <b>Cluster Pods: X/Y managed</b> lower than expected means pods that started before Cilium and still use another CNI: restart them.", "<b>cilium status</b> היא הפקודה הראשונה בכל תקלה של Cilium: ה-agents (אחד לכל node, DaemonSet), ה-operator, Envoy ו-Hubble Relay. אם <b>Cluster Pods: X/Y managed</b> נמוך מהצפוי, יש Pod-ים שעלו לפני Cilium ועדיין משתמשים ב-CNI אחר: צריך להפעיל אותם מחדש.");
    if (argv[0] === "hubble" && argv[1] === "observe") return N("hub-observe", "Hubble reads flow events straight from the eBPF datapath on every node: who talked to whom, by <b>identity</b> (ID:12345), and what the policy said. <b>policy-verdict:none ... DENIED</b> means no rule allowed it; <b>DROPPED</b> without L7 looks like a timeout to the app.", "Hubble קורא אירועי flow ישירות מה-datapath של eBPF בכל node: מי דיבר עם מי, לפי <b>identity</b> (ID:12345), ומה ה-policy החליט. <b>policy-verdict:none ... DENIED</b> אומר שאף כלל לא התיר את זה; <b>DROPPED</b> בלי L7 נראה לאפליקציה כמו timeout.");
    if (argv.includes("cilium-dbg") && argv.includes("service")) return N("cil-svc", "This is the eBPF load-balancer map that replaces kube-proxy: every Service frontend (ClusterIP, NodePort) and its backends. A frontend with <b>no backends</b> is the same bug as empty Endpoints.", "זו מפת ה-load balancer של eBPF שמחליפה את kube-proxy: כל frontend של Service (ClusterIP, NodePort) וה-backends שלו. frontend <b>בלי backends</b> הוא אותו באג כמו Endpoints ריקים.");
    if (argv.includes("cilium-dbg") && argv.includes("endpoint")) return N("cil-ep", "Each pod on this node is an <b>endpoint</b> with a numeric <b>identity</b> computed from its labels and namespace. Policy is enforced per identity, so a new pod with the same labels gets the same rules instantly, whatever its IP.", "כל Pod על ה-node הזה הוא <b>endpoint</b> עם <b>identity</b> מספרי שמחושב מה-labels וה-namespace שלו. ה-policy נאכף לפי identity, אז Pod חדש עם אותם labels מקבל את אותם חוקים מיד, לא משנה מה ה-IP שלו.");
    if (argv.includes("cilium-dbg") && argv.includes("monitor")) return N("cil-mon", "<b>cilium-dbg monitor</b> prints raw datapath events on this node only. Hubble is the friendly, cluster-wide view of the same events; monitor is what you use when Hubble is off.", "<b>cilium-dbg monitor</b> מדפיס אירועים גולמיים מה-datapath, רק על ה-node הזה. Hubble הוא התצוגה הנוחה של אותם אירועים לכל ה-cluster; ב-monitor משתמשים כש-Hubble כבוי.");
  });
})();
