/* Labs engine: Kubernetes. A small cluster that behaves like the real one:
   Deployment -> ReplicaSet -> Pods, the scheduler (requests, nodeSelector, taints), the kubelet (image pull, config,
   OOMKilled, probes, CrashLoopBackOff back-off), Services and endpoints, DaemonSets, PDBs and drain,
   NetworkPolicy, kubeconfig contexts, and Karpenter (NodePool -> NodeClaim -> Node, limits, consolidation).
   Output follows kubectl's real formats so what you learn here transfers to a real terminal. */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;

  // ---------------- kinds ----------------
  const KINDS = [
    ["Pod", "pods", ["po", "pod"], true, "v1"], ["Deployment", "deployments", ["deploy", "deployment"], true, "apps/v1"],
    ["ReplicaSet", "replicasets", ["rs", "replicaset"], true, "apps/v1"], ["DaemonSet", "daemonsets", ["ds", "daemonset"], true, "apps/v1"],
    ["Service", "services", ["svc", "service"], true, "v1"], ["Endpoints", "endpoints", ["ep"], true, "v1"],
    ["ConfigMap", "configmaps", ["cm", "configmap"], true, "v1"], ["Secret", "secrets", ["secret"], true, "v1"],
    ["Namespace", "namespaces", ["ns", "namespace"], false, "v1"], ["Node", "nodes", ["no", "node"], false, "v1"],
    ["Event", "events", ["ev", "event"], true, "v1"], ["PodDisruptionBudget", "poddisruptionbudgets", ["pdb"], true, "policy/v1"],
    ["NetworkPolicy", "networkpolicies", ["netpol", "networkpolicy"], true, "networking.k8s.io/v1"],
    ["HorizontalPodAutoscaler", "horizontalpodautoscalers", ["hpa"], true, "autoscaling/v2"],
    ["NodePool", "nodepools", ["nodepool"], false, "karpenter.sh/v1"], ["NodeClaim", "nodeclaims", ["nodeclaim"], false, "karpenter.sh/v1"],
    ["EC2NodeClass", "ec2nodeclasses", ["ec2nc", "ec2nodeclass"], false, "karpenter.k8s.aws/v1"],
    ["Application", "applications", ["app", "apps", "application"], true, "argoproj.io/v1alpha1"],
    ["ServiceAccount", "serviceaccounts", ["sa", "serviceaccount"], true, "v1"], ["Ingress", "ingresses", ["ing", "ingress"], true, "networking.k8s.io/v1"],
    ["Role", "roles", ["role"], true, "rbac.authorization.k8s.io/v1"], ["RoleBinding", "rolebindings", ["rolebinding"], true, "rbac.authorization.k8s.io/v1"],
    ["ClusterRole", "clusterroles", ["clusterrole"], false, "rbac.authorization.k8s.io/v1"], ["ClusterRoleBinding", "clusterrolebindings", ["clusterrolebinding"], false, "rbac.authorization.k8s.io/v1"],
    ["ResourceQuota", "resourcequotas", ["quota", "resourcequota"], true, "v1"], ["LimitRange", "limitranges", ["limits", "limitrange"], true, "v1"]
  ];
  const K = {}; KINDS.forEach(([kind, plural, short, nsd, api]) => { const d = { kind, plural, nsd, api }; K[kind.toLowerCase()] = d; K[plural] = d; short.forEach(s => K[s] = d); });
  E.kindOf = (s) => K[String(s || "").toLowerCase()] || K[String(s || "").toLowerCase().split(".")[0]];

  // ---------------- clusters ----------------
  E.inits.push(W => { W.clusters = {}; W.kube = { contexts: [], current: null }; });
  E.addCluster = function (W, name, o) {
    o = o || {};
    const c = { name, objs: [], events: [], ipSeq: 2, svcSeq: 10, server: o.server || `https://${name}.k8s.local:6443`, version: o.version || "v1.33.4", cloud: o.cloud || null, reachable: o.reachable !== false };
    W.clusters[name] = c;
    ["default", "kube-system"].concat(o.namespaces || []).forEach(n => E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name: n } }));
    W.kube.contexts.push({ name: o.context || name, cluster: name, namespace: o.namespace || "default", user: o.user || name + "-admin" });
    if (!W.kube.current) W.kube.current = o.context || name;
    // CoreDNS, so cluster DNS has something to show
    E.put(W, c, { apiVersion: "v1", kind: "Service", metadata: { name: "kube-dns", namespace: "kube-system", labels: { "k8s-app": "kube-dns" } }, spec: { clusterIP: "10.96.0.10", selector: { "k8s-app": "kube-dns" }, ports: [{ name: "dns", port: 53, protocol: "UDP", targetPort: 53 }] } });
    return c;
  };
  E.ctx = (W) => W.kube.contexts.find(x => x.name === W.kube.current);
  E.cluster = (W) => { const x = E.ctx(W); return x ? W.clusters[x.cluster] : null; };
  E.nsOf = (W) => (E.ctx(W) || {}).namespace || "default";

  E.list = (c, kind, ns) => c.objs.filter(o => o.kind === kind && (ns == null || o.metadata.namespace === ns));
  E.find = (c, kind, name, ns) => c.objs.find(o => o.kind === kind && o.metadata.name === name && (!E.kindOf(kind).nsd || o.metadata.namespace === (ns || "default")));
  E.put = function (W, c, o) {
    const d = E.kindOf(o.kind); if (!d) throw new Error("unknown kind " + o.kind);
    o.apiVersion = o.apiVersion || d.api;
    o.metadata = o.metadata || {}; if (d.nsd) o.metadata.namespace = o.metadata.namespace || "default"; else delete o.metadata.namespace;
    const old = E.find(c, o.kind, o.metadata.name, o.metadata.namespace);
    if (old) {
      o.metadata.uid = old.metadata.uid; o.metadata.creationTimestamp = old.metadata.creationTimestamp;
      const specChanged = JSON.stringify(old.spec) !== JSON.stringify(o.spec);
      o.metadata.generation = (old.metadata.generation || 1) + (specChanged ? 1 : 0);
      if (o.status == null) o.status = old.status; if (old._sim && !o._sim) o._sim = old._sim;
      // RBAC objects keep their content outside spec (rules, subjects, roleRef): compare those too
      const body = (x) => JSON.stringify(Object.keys(x).filter(k => !/^(metadata|status|spec|_sim|apiVersion|kind)$/.test(k)).sort().map(k => [k, x[k]]));
      c.objs[c.objs.indexOf(old)] = o; return { o, action: specChanged || JSON.stringify(old.metadata.labels) !== JSON.stringify(o.metadata.labels) || body(old) !== body(o) ? "configured" : "unchanged" };
    }
    o.metadata.uid = o.metadata.uid || E.hash(o.kind + o.metadata.name + W.seq++, 8) + "-" + E.hash(String(W.seq), 4);
    o.metadata.creationTimestamp = o.metadata.creationTimestamp != null ? o.metadata.creationTimestamp : W.now;
    o.metadata.generation = 1;
    if (o.kind === "Service") initSvc(c, o);
    if (o.kind === "Pod") initPod(W, c, o);
    c.objs.push(o); return { o, action: "created" };
  };
  E.del = (c, o) => { const i = c.objs.indexOf(o); if (i >= 0) c.objs.splice(i, 1); };
  E.event = function (W, c, obj, type, reason, msg, from) {
    const key = `${obj.kind}/${obj.metadata.namespace}/${obj.metadata.name}/${reason}/${msg}`;
    const ex = c.events.find(e => e.key === key);
    if (ex) { ex.count++; ex.last = W.now; return; }
    c.events.push({ key, ns: obj.metadata.namespace || "default", obj: `${obj.kind.toLowerCase()}/${obj.metadata.name}`, kind: obj.kind, name: obj.metadata.name, type, reason, msg, from: from || "", count: 1, first: W.now, last: W.now });
    if (c.events.length > 400) c.events.splice(0, 100);
  };

  // ---------------- images: what each one does when it runs ----------------
  // profile: { port, mem (MiB it needs), cpu, paths: {"/": body}, env: [required], logs: [...], crash: "message", startSec, size, ready:"/healthz" }
  E.inits.push(W => { W.images = Object.assign({}, E.baseImages); W.registry = {}; });
  E.baseImages = {
    "nginx": { port: 80, mem: 8, cpu: 2, size: 192, paths: { "/": "<!DOCTYPE html>\n<html><head><title>Welcome to nginx!</title></head>...</html>", "/healthz": "ok" }, logs: ["/docker-entrypoint.sh: Configuration complete; ready for start up", "2026/12/18 09:00:01 [notice] 1#1: nginx/1.30.9", "2026/12/18 09:00:01 [notice] 1#1: start worker processes"] },
    "busybox": { size: 4, exits: true, logs: [] }, "curlimages/curl": { size: 22, exits: true, logs: [] },
    "redis": { port: 6379, mem: 12, size: 117, tcp: true, logs: ["1:M 18 Dec 2026 09:00:01.002 * Ready to accept connections tcp"] },
    "postgres": { port: 5432, mem: 60, size: 438, tcp: true, env: ["POSTGRES_PASSWORD"], crash: "Error: Database is uninitialized and superuser password is not specified.\n       You must specify POSTGRES_PASSWORD to a non-empty value for the\n       superuser. For example, \"-e POSTGRES_PASSWORD=password\" on \"docker run\".", logs: ["PostgreSQL init process complete; ready for start up.", "LOG:  database system is ready to accept connections"] },
    "ghcr.io/stefanprodan/podinfo": { port: 9898, mem: 20, size: 30, paths: { "/": "{\n  \"hostname\": \"$HOSTNAME\",\n  \"version\": \"$VERSION\",\n  \"message\": \"greetings from podinfo v$VERSION\"\n}", "/healthz": "{\"status\":\"OK\"}", "/readyz": "{\"status\":\"OK\"}" }, logs: ["{\"level\":\"info\",\"msg\":\"Starting podinfo\",\"version\":\"$VERSION\"}", "{\"level\":\"info\",\"msg\":\"Starting HTTP Server.\",\"addr\":\":9898\"}"] },
    "registry.k8s.io/pause": { size: 1, logs: [] }
  };
  // tags that exist (anything else: "manifest unknown")
  E.baseTags = { nginx: ["1.30", "1.30.9", "1.30-alpine", "1.27", "1.27.3", "1.26", "latest", "alpine", "1.27-alpine"], busybox: ["1.36", "latest"], "curlimages/curl": ["8.11.1", "latest"], redis: ["7", "7.4", "latest"], postgres: ["16", "17", "latest"], "ghcr.io/stefanprodan/podinfo": ["6.7.0", "6.7.1", "6.8.0", "latest"], "registry.k8s.io/pause": ["3.10"] };
  E.parseImage = (ref) => { const m = String(ref || "").match(/^(.*?)(?::([^:/@]+))?(?:@sha256:[a-f0-9]+)?$/); let repo = m[1]; if (/^docker\.io\/(library\/)?/.test(repo)) repo = repo.replace(/^docker\.io\/(library\/)?/, ""); if (/^library\//.test(repo)) repo = repo.slice(8); return { repo, tag: m[2] || "latest" }; };
  // lab images live in W.images/W.registry: W.registry["shop/api"] = { "1.0": profile }
  E.imageProfile = function (W, ref) {
    const { repo, tag } = E.parseImage(ref);
    if (W.registry[repo] && W.registry[repo][tag]) return Object.assign({ tag, repo }, W.registry[repo][tag]);
    if (W.images[repo] && (!E.baseTags[repo] || E.baseTags[repo].includes(tag))) return Object.assign({ tag, repo }, W.images[repo], (W.images[repo].tags || {})[tag] || {});
    return null;
  };
  E.addImage = (W, repo, tag, profile) => { W.registry[repo] = W.registry[repo] || {}; W.registry[repo][tag] = profile; };
  const subst = (s, vars) => String(s).replace(/\$([A-Z_]+)/g, (m, k) => vars[k] != null ? vars[k] : m);

  // ---------------- services ----------------
  function initSvc(c, o) {
    o.spec = o.spec || {}; o.spec.type = o.spec.type || "ClusterIP";
    if (!o.spec.clusterIP && o.spec.clusterIP !== "None") o.spec.clusterIP = `10.96.${Math.floor(c.svcSeq / 250)}.${(c.svcSeq++ % 250) + 2}`;
    (o.spec.ports || []).forEach(p => { p.protocol = p.protocol || "TCP"; if (p.targetPort == null) p.targetPort = p.port; if ((o.spec.type === "NodePort" || o.spec.type === "LoadBalancer") && !p.nodePort) p.nodePort = 30000 + (c.svcSeq * 137) % 2767; });
    o.status = o.status || { loadBalancer: {} };
  }
  E.endpoints = function (W, c, svc) { // [{pod, ip, port}] ready pods behind a service
    const sel = (svc.spec || {}).selector; if (!sel) return [];
    const pods = E.list(c, "Pod", svc.metadata.namespace).filter(p => E.labelsMatch(p.metadata.labels, sel) && podReady(p) && !p.metadata.deletionTimestamp);
    const out = [];
    pods.forEach(p => (svc.spec.ports || []).forEach(sp => out.push({ pod: p, ip: p.status.podIP, port: targetPortOf(p, sp.targetPort), svcPort: sp.port })));
    return out;
  };
  function targetPortOf(pod, tp) { if (typeof tp === "number") return tp; let n = parseInt(tp, 10); if (!isNaN(n)) return n; for (const ct of pod.spec.containers || []) for (const p of ct.ports || []) if (p.name === tp) return p.containerPort; return null; }

  // ---------------- pods ----------------
  function initPod(W, c, p) {
    p.spec = p.spec || {}; p.spec.containers = p.spec.containers || [];
    p.spec.restartPolicy = p.spec.restartPolicy || "Always";
    p.metadata.labels = p.metadata.labels || {};
    p.status = { phase: "Pending", conditions: [], containerStatuses: p.spec.containers.map(ct => ({ name: ct.name, ready: false, restartCount: 0, image: ct.image, state: { waiting: { reason: "ContainerCreating" } } })), qosClass: qos(p) };
    p._sim = { stage: "pending", t: W.now, backoff: 0, nextStart: 0, logs: [], prevLogs: null, env: null };
    // spec.nodeName set by hand skips the scheduler: the kubelet on that node starts it directly
    if (p.spec.nodeName) { p._sim.stage = "creating"; const n = E.find(c, "Node", p.spec.nodeName); p.status.hostIP = n && n.status.addresses ? n.status.addresses[0].address : "10.0.1.10"; }
  }
  function qos(p) {
    const cs = p.spec.containers || []; let anyReq = false, guaranteed = cs.length > 0;
    cs.forEach(ct => { const r = ct.resources || {}, rq = r.requests || {}, lm = r.limits || {}; if (rq.cpu || rq.memory || lm.cpu || lm.memory) anyReq = true; if (!lm.cpu || !lm.memory || (rq.cpu && rq.cpu !== lm.cpu) || (rq.memory && rq.memory !== lm.memory)) guaranteed = false; });
    return guaranteed ? "Guaranteed" : anyReq ? "Burstable" : "BestEffort";
  }
  E.podRequests = (p) => (p.spec.containers || []).reduce((a, ct) => { const r = (ct.resources || {}), rq = r.requests || {}, lm = r.limits || {}; a.cpu += E.cpu(rq.cpu != null ? rq.cpu : lm.cpu || 0); a.mem += E.mem(rq.memory != null ? rq.memory : lm.memory || 0); return a; }, { cpu: 0, mem: 0 });
  function podReady(p) { return p.status.phase === "Running" && p.status.containerStatuses.every(s => s.ready); }
  E.podReady = podReady;
  // the STATUS column of kubectl get pods
  E.podStatus = function (p) {
    if (p.metadata.deletionTimestamp) return "Terminating";
    if (p.status.phase === "Succeeded") return "Completed";
    const st = p.status.containerStatuses;
    for (const s of st) { if (s.state.waiting && s.state.waiting.reason && s.state.waiting.reason !== "ContainerCreating") return s.state.waiting.reason; if (s.state.terminated) return s.state.terminated.reason; }
    if (p.status.phase === "Pending") return p.spec.nodeName ? "ContainerCreating" : "Pending";
    return p.status.phase;
  };
  E.podReadyStr = (p) => `${p.status.containerStatuses.filter(s => s.ready).length}/${p.status.containerStatuses.length}`;
  E.restarts = (p) => p.status.containerStatuses.reduce((a, s) => a + s.restartCount, 0);

  function tolOK(p, taint) { return (p.spec.tolerations || []).some(t => (!t.effect || t.effect === taint.effect) && ((t.operator === "Exists" && (!t.key || t.key === taint.key)) || (t.key === taint.key && String(t.value == null ? "" : t.value) === String(taint.value == null ? "" : taint.value)))); }
  function affinityOK(p, labels) {
    const terms = E.get(p.spec, "affinity.nodeAffinity.requiredDuringSchedulingIgnoredDuringExecution.nodeSelectorTerms"); if (!terms || !terms.length) return true;
    return terms.some(term => (term.matchExpressions || []).every(e => matchExpr(e, labels)));
  }
  function matchExpr(e, labels) { const v = labels[e.key]; switch (e.operator) { case "In": return e.values.map(String).includes(v); case "NotIn": return !e.values.map(String).includes(v); case "Exists": return v != null; case "DoesNotExist": return v == null; case "Gt": return +v > +e.values[0]; case "Lt": return +v < +e.values[0]; } return false; }
  E.matchExpr = matchExpr;
  E.nodeUsed = (c, node) => E.list(c, "Pod").filter(p => p.spec.nodeName === node.metadata.name && !["Succeeded", "Failed"].includes(p.status.phase)).reduce((a, p) => { const r = E.podRequests(p); a.cpu += r.cpu; a.mem += r.mem; a.pods++; return a; }, { cpu: 0, mem: 0, pods: 0 });
  E.nodeReady = (n) => (n.status.conditions || []).some(x => x.type === "Ready" && x.status === "True");
  // why can't this pod go on this node? null = it fits
  E.whyNot = function (c, p, n) {
    if (!E.nodeReady(n)) return "node(s) were not ready";
    if (n.spec.unschedulable) return "node(s) were unschedulable";
    const lab = n.metadata.labels || {};
    if (p.spec.nodeSelector && !E.labelsMatch(lab, p.spec.nodeSelector)) return "node(s) didn't match Pod's node affinity/selector";
    if (!affinityOK(p, lab)) return "node(s) didn't match Pod's node affinity/selector";
    const bad = (n.spec.taints || []).find(tt => (tt.effect === "NoSchedule" || tt.effect === "NoExecute") && !tolOK(p, tt));
    if (bad) return `node(s) had untolerated taint {${bad.key}: ${bad.value == null ? "" : bad.value}}`;
    const spread = E.spreadWhyNot ? E.spreadWhyNot(c, p, n) : null; if (spread) return spread;
    const u = E.nodeUsed(c, n), r = E.podRequests(p), a = n.status.allocatable;
    if (u.pods + 1 > +(a.pods || 110)) return "Too many pods";
    if (u.cpu + r.cpu > E.cpu(a.cpu)) return "Insufficient cpu";
    if (u.mem + r.mem > E.mem(a.memory)) return "Insufficient memory";
    return null;
  };
  function schedule(W, c, p) {
    const nodes = E.list(c, "Node"); const why = {};
    let best = null, bestScore = -1;
    nodes.forEach(n => {
      const w = E.whyNot(c, p, n);
      if (w) { why[w] = (why[w] || 0) + 1; return; }
      const u = E.nodeUsed(c, n), a = n.status.allocatable;
      const score = (1 - u.cpu / E.cpu(a.cpu)) + (1 - u.mem / E.mem(a.memory)); // LeastAllocated
      if (score > bestScore) { bestScore = score; best = n; }
    });
    if (best) { p.spec.nodeName = best.metadata.name; p._sim.stage = "creating"; p._sim.t = W.now; p.status.hostIP = best.status.addresses ? best.status.addresses[0].address : "10.0.1.10"; E.event(W, c, p, "Normal", "Scheduled", `Successfully assigned ${p.metadata.namespace}/${p.metadata.name} to ${best.metadata.name}`, "default-scheduler"); setCond(p, "PodScheduled", "True"); return true; }
    const n = nodes.length;
    const reasons = Object.entries(why).sort().map(([k, v]) => `${v} ${k}`).join(", ");
    const msg = `0/${n} nodes are available${reasons ? ": " + reasons : ""}. preemption: 0/${n} nodes are available: ${n} Preemption is not helpful for scheduling.`;
    p._sim.unschedulable = msg;
    setCond(p, "PodScheduled", "False", "Unschedulable", msg);
    if (!p._sim.lastFS || W.now - p._sim.lastFS >= 10) { p._sim.lastFS = W.now; E.event(W, c, p, "Warning", "FailedScheduling", msg, "default-scheduler"); }
    return false;
  }
  function setCond(p, type, status, reason, message) { const cs = p.status.conditions; const ex = cs.find(x => x.type === type); const v = { type, status, reason, message }; if (ex) Object.assign(ex, v); else cs.push(v); }

  // the environment and files a container sees (or the first missing reference)
  function resolveEnv(W, c, p, ct) {
    const ns = p.metadata.namespace, env = { HOSTNAME: p.metadata.name, KUBERNETES_SERVICE_HOST: "10.96.0.1", KUBERNETES_SERVICE_PORT: "443" };
    for (const ef of ct.envFrom || []) {
      if (ef.configMapRef) { const cm = E.find(c, "ConfigMap", ef.configMapRef.name, ns); if (!cm) { if (ef.configMapRef.optional) continue; return { miss: `configmap "${ef.configMapRef.name}" not found` }; } Object.assign(env, cm.data || {}); }
      if (ef.secretRef) { const s = E.find(c, "Secret", ef.secretRef.name, ns); if (!s) { if (ef.secretRef.optional) continue; return { miss: `secret "${ef.secretRef.name}" not found` }; } Object.entries(s.data || {}).forEach(([k, v]) => env[k] = E.unb64(v)); }
    }
    for (const e of ct.env || []) {
      if (e.value != null) { env[e.name] = String(e.value); continue; }
      const vf = e.valueFrom || {};
      if (vf.configMapKeyRef) { const r = vf.configMapKeyRef, cm = E.find(c, "ConfigMap", r.name, ns); if (!cm) { if (r.optional) continue; return { miss: `configmap "${r.name}" not found` }; } if (!(cm.data || {}).hasOwnProperty(r.key)) { if (r.optional) continue; return { miss: `couldn't find key ${r.key} in ConfigMap ${ns}/${r.name}` }; } env[e.name] = cm.data[r.key]; }
      else if (vf.secretKeyRef) { const r = vf.secretKeyRef, s = E.find(c, "Secret", r.name, ns); if (!s) { if (r.optional) continue; return { miss: `secret "${r.name}" not found` }; } if (!(s.data || {}).hasOwnProperty(r.key)) { if (r.optional) continue; return { miss: `couldn't find key ${r.key} in Secret ${ns}/${r.name}` }; } env[e.name] = E.unb64(s.data[r.key]); }
      else if (vf.fieldRef) env[e.name] = String(E.get(p, vf.fieldRef.fieldPath) || "");
    }
    return { env };
  }
  function mountMissing(c, p) {
    for (const v of p.spec.volumes || []) {
      if (v.configMap && !v.configMap.optional && !E.find(c, "ConfigMap", v.configMap.name, p.metadata.namespace)) return `MountVolume.SetUp failed for volume "${v.name}" : configmap "${v.configMap.name}" not found`;
      if (v.secret && !v.secret.optional && !E.find(c, "Secret", v.secret.secretName, p.metadata.namespace)) return `MountVolume.SetUp failed for volume "${v.name}" : secret "${v.secret.secretName}" not found`;
    }
    return null;
  }
  // files a container sees through configMap/secret volumes (configMap volumes refresh after ~60s, env never does)
  E.podFiles = function (W, c, p, ct) {
    const out = {};
    (ct.volumeMounts || []).forEach(m => {
      const v = (p.spec.volumes || []).find(x => x.name === m.name); if (!v) return;
      if (v.configMap) { const snap = (p._sim.cmSnap || {})[v.configMap.name] || {}; Object.entries(snap).forEach(([k, x]) => { if (!m.subPath || m.subPath === k) out[m.subPath ? m.mountPath : m.mountPath.replace(/\/$/, "") + "/" + k] = x; }); }
      if (v.secret) { const s = E.find(c, "Secret", v.secret.secretName, p.metadata.namespace); if (s) Object.entries(s.data || {}).forEach(([k, x]) => out[m.mountPath.replace(/\/$/, "") + "/" + k] = E.unb64(x)); }
    });
    return out;
  };
  function snapCMs(W, c, p) {
    p._sim.cmSnap = {}; p._sim.cmAt = W.now;
    (p.spec.volumes || []).forEach(v => { if (v.configMap) { const cm = E.find(c, "ConfigMap", v.configMap.name, p.metadata.namespace); if (cm) p._sim.cmSnap[v.configMap.name] = E.clone(cm.data || {}); } });
  }
  function probeOK(prof, pr, env) {
    if (!pr) return true; if (!prof) return false;
    const port = env && env.PORT ? +env.PORT : prof.port;
    if (pr.httpGet) { const pp = typeof pr.httpGet.port === "number" ? pr.httpGet.port : parseInt(pr.httpGet.port, 10); return pp === port && !!(prof.paths || {})[pr.httpGet.path || "/"]; }
    if (pr.tcpSocket) return +pr.tcpSocket.port === port;
    if (pr.exec) return true;
    return true;
  }
  function probeMsg(prof, pr, env) {
    const port = env && env.PORT ? +env.PORT : (prof || {}).port;
    if (pr.httpGet) { const pp = +pr.httpGet.port; if (pp !== port) return `Get "http://10.244.0.1:${pp}${pr.httpGet.path || "/"}": dial tcp 10.244.0.1:${pp}: connect: connection refused`; return `HTTP probe failed with statuscode: 404`; }
    if (pr.tcpSocket) return `dial tcp 10.244.0.1:${pr.tcpSocket.port}: connect: connection refused`;
    return "probe failed";
  }
  E.memNeed = (prof, env) => prof.memFn ? prof.memFn(env || {}) : (prof.mem || 10);

  function kubelet(W, c, p) {
    const s = p._sim, cs = p.status.containerStatuses, cts = p.spec.containers;
    if (p.metadata.deletionTimestamp) { if (W.now - p.metadata.deletionTimestamp >= (p.spec.terminationGracePeriodSeconds != null ? Math.min(p.spec.terminationGracePeriodSeconds, 5) : 2)) E.del(c, p); return; }
    if (!p.spec.nodeName) { schedule(W, c, p); return; }
    const node = E.find(c, "Node", p.spec.nodeName);
    if (!node) { E.del(c, p); return; }
    if (s.stage === "creating") {
      if (W.now - s.t < 2) return;
      const mm = mountMissing(c, p);
      if (mm) { if (!s.lastFM || W.now - s.lastFM >= 20) { s.lastFM = W.now; E.event(W, c, p, "Warning", "FailedMount", mm, "kubelet"); } return; }
      let allOK = true;
      cts.forEach((ct, i) => {
        const prof = E.imageProfile(W, ct.image), st = cs[i];
        if (!prof) {
          allOK = false;
          if (!s.pullAt || W.now >= s.pullAt) {
            const back = st.state.waiting && /ImagePull/.test(st.state.waiting.reason);
            st.state = { waiting: { reason: back ? "ImagePullBackOff" : "ErrImagePull", message: back ? `Back-off pulling image "${ct.image}"` : `rpc error: code = NotFound desc = failed to pull and unpack image "${fullRef(ct.image)}": failed to resolve reference "${fullRef(ct.image)}": ${fullRef(ct.image)}: not found` } };
            E.event(W, c, p, "Normal", "Pulling", `Pulling image "${ct.image}"`, "kubelet");
            E.event(W, c, p, "Warning", "Failed", `Failed to pull image "${ct.image}": rpc error: code = NotFound desc = failed to pull and unpack image "${fullRef(ct.image)}": not found`, "kubelet");
            if (back) E.event(W, c, p, "Normal", "BackOff", `Back-off pulling image "${ct.image}"`, "kubelet");
            s.pullBack = Math.min(300, (s.pullBack || 5) * 2); s.pullAt = W.now + s.pullBack;
          }
          return;
        }
        const r = resolveEnv(W, c, p, ct);
        if (r.miss) { allOK = false; st.state = { waiting: { reason: "CreateContainerConfigError", message: r.miss } }; if (!s.lastCfg || W.now - s.lastCfg >= 20) { s.lastCfg = W.now; E.event(W, c, p, "Warning", "Failed", "Error: " + r.miss, "kubelet"); } return; }
      });
      if (!allOK) return;
      cts.forEach((ct, i) => { const prof = E.imageProfile(W, ct.image); if (!s.pulledOnce) E.event(W, c, p, "Normal", "Pulled", `Successfully pulled image "${ct.image}" in 1.2s (1.2s including waiting). Image size: ${(prof.size || 50) * 1048576} bytes.`, "kubelet"); });
      s.pulledOnce = true;
      startContainers(W, c, p);
      return;
    }
    if (s.stage === "running") {
      // configMap volumes catch up after the kubelet sync period (~60s); env vars never change in a running container
      if (W.now - (s.cmAt || 0) >= 60) snapCMs(W, c, p);
      cts.forEach((ct, i) => {
        const st = cs[i]; if (!st.state.running) return;
        const prof = E.imageProfile(W, ct.image) || {}, env = s.env[i] || {}, up = W.now - st.state.running.at;
        const lim = E.mem(E.get(ct, "resources.limits.memory")), need = E.memNeed(prof, env);
        const fail = (reason, code, msg) => { st.ready = false; st.lastState = { terminated: { reason, exitCode: code, startedAt: E.iso(W, st.state.running.at), finishedAt: E.iso(W) } }; s.prevLogs = s.logs.slice(); st.restartCount++; s.backoff = Math.min(300, s.backoff ? s.backoff * 2 : 10); st.state = { waiting: { reason: "CrashLoopBackOff", message: `back-off ${s.backoff}s restarting failed container=${ct.name} pod=${p.metadata.name}` } }; s.nextStart = W.now + s.backoff; if (msg) E.event(W, c, p, "Warning", reason === "OOMKilled" ? "OOMKilling" : "BackOff", msg, "kubelet"); E.event(W, c, p, "Warning", "BackOff", `Back-off restarting failed container ${ct.name} in pod ${p.metadata.name}_${p.metadata.namespace}(${p.metadata.uid})`, "kubelet"); };
        // a utility image (busybox, curl) exits when its command ends, unless the command keeps it alive (sleep, while true, tail -f)
        const keepsAlive = /\bsleep\b|while true|tail -f|sleep infinity/.test([].concat(ct.command || [], ct.args || []).join(" "));
        if (prof.exits && !keepsAlive) { if (up >= 1) { if (p.spec.restartPolicy !== "Always") { st.ready = false; st.state = { terminated: { reason: "Completed", exitCode: 0 } }; p.status.phase = "Succeeded"; } else fail("Completed", 0); } return; }
        if (prof.exits) { if (!st.ready && up >= 1) st.ready = true; return; }
        const missEnv = (prof.env || []).find(k => !env[k]);
        if (missEnv && up >= 1) { s.logs.push(...String(subst(prof.crash || `error: required environment variable ${missEnv} is not set`, env)).split("\n")); fail("Error", 1); return; }
        if (prof.crashIf && up >= 1) { const m = prof.crashIf(env, files(W, c, p, ct)); if (m) { s.logs.push(...String(m).split("\n")); fail("Error", 1); return; } }
        if (lim && need > lim && up >= (prof.oomAfter || 4)) { s.logs.push(...(prof.oomLogs || [])); fail("OOMKilled", 137); return; }
        const rp = ct.readinessProbe, lp = ct.livenessProbe;
        const rDelay = rp ? (rp.initialDelaySeconds || 0) : 0;
        const ready = up >= Math.max(prof.startSec || 1, rDelay) && probeOK(prof, rp, env);
        if (rp && !probeOK(prof, rp, env) && up >= rDelay && (!s.lastRP || W.now - s.lastRP >= 10)) { s.lastRP = W.now; E.event(W, c, p, "Warning", "Unhealthy", "Readiness probe failed: " + probeMsg(prof, rp, env), "kubelet"); }
        st.ready = ready;
        if (lp && !probeOK(prof, lp, env)) {
          const lim2 = (lp.initialDelaySeconds || 0) + (lp.periodSeconds || 10) * (lp.failureThreshold || 3);
          if (up >= (lp.initialDelaySeconds || 0) && (!s.lastLP || W.now - s.lastLP >= (lp.periodSeconds || 10))) { s.lastLP = W.now; E.event(W, c, p, "Warning", "Unhealthy", "Liveness probe failed: " + probeMsg(prof, lp, env), "kubelet"); }
          if (up >= lim2) { E.event(W, c, p, "Normal", "Killing", `Container ${ct.name} failed liveness probe, will be restarted`, "kubelet"); fail("Error", 137); }
        }
      });
      // restart crashed containers after back-off
      cts.forEach((ct, i) => { const st = cs[i]; if (st.state.waiting && st.state.waiting.reason === "CrashLoopBackOff" && W.now >= s.nextStart) startOne(W, c, p, i); });
      p.status.phase = "Running";
      setCond(p, "Ready", podReady(p) ? "True" : "False");
    }
  }
  function files(W, c, p, ct) { return E.podFiles(W, c, p, ct); }
  const fullRef = (img) => { const { repo, tag } = E.parseImage(img); return (repo.includes("/") && repo.split("/")[0].includes(".") ? repo : "docker.io/" + (repo.includes("/") ? repo : "library/" + repo)) + ":" + tag; };
  function startContainers(W, c, p) {
    const s = p._sim; s.stage = "running"; s.env = []; snapCMs(W, c, p);
    p.status.phase = "Running"; p.status.podIP = p.status.podIP || `10.244.${(E.list(c, "Node").findIndex(n => n.metadata.name === p.spec.nodeName) + 1)}.${(c.ipSeq++ % 250) + 2}`; p.status.startTime = E.iso(W);
    p.spec.containers.forEach((ct, i) => startOne(W, c, p, i));
  }
  function startOne(W, c, p, i) {
    const s = p._sim, ct = p.spec.containers[i], st = p.status.containerStatuses[i], prof = E.imageProfile(W, ct.image) || {};
    const r = resolveEnv(W, c, p, ct); s.env[i] = r.env || {};
    const vars = Object.assign({ VERSION: prof.tag || "" }, s.env[i]);
    s.logs = (prof.logs || []).map(l => subst(l, vars));
    st.state = { running: { at: W.now, startedAt: E.iso(W) } }; st.ready = false;
    E.event(W, c, p, "Normal", st.restartCount ? "Started" : "Created", st.restartCount ? `Started container ${ct.name}` : `Created container: ${ct.name}`, "kubelet");
    if (!st.restartCount) E.event(W, c, p, "Normal", "Started", `Started container ${ct.name}`, "kubelet");
  }

  // ---------------- controllers ----------------
  const tmplHash = (tpl) => E.hash(JSON.stringify(tpl), 10);
  function ownerOf(o) { return (o.metadata.ownerReferences || [])[0]; }
  function owned(c, kind, owner) { return c.objs.filter(o => o.kind === kind && o.metadata.namespace === owner.metadata.namespace && (o.metadata.ownerReferences || []).some(r => r.uid === owner.metadata.uid)); }
  E.owned = owned;
  function newPod(W, c, owner, tpl, name, extraLabels) {
    const p = E.clone(tpl); p.apiVersion = "v1"; p.kind = "Pod";
    p.metadata = Object.assign({}, p.metadata || {}); p.metadata.name = name; p.metadata.namespace = owner.metadata.namespace;
    p.metadata.labels = Object.assign({}, p.metadata.labels || {}, extraLabels || {});
    p.metadata.ownerReferences = [{ apiVersion: owner.apiVersion, kind: owner.kind, name: owner.metadata.name, uid: owner.metadata.uid, controller: true }];
    // admission (LimitRange defaults, ResourceQuota): a rejected pod is never created, the controller records FailedCreate
    const deny = E.admitPod(W, c, p);
    if (deny) { const s = owner._sim = owner._sim || {}; if (!s.lastFC || W.now - s.lastFC >= 10) { s.lastFC = W.now; E.event(W, c, owner, "Warning", "FailedCreate", `Error creating: pods "${name}" is forbidden: ${deny}`, owner.kind === "ReplicaSet" ? "replicaset-controller" : "daemonset-controller"); } return null; }
    E.put(W, c, p); return p;
  }
  function rsController(W, c, rs) {
    const want = rs.spec.replicas == null ? 1 : rs.spec.replicas;
    let pods = owned(c, "Pod", rs).filter(p => !p.metadata.deletionTimestamp);
    // pods whose labels no longer match are orphaned (that is how you take a pod out for debugging)
    pods.filter(p => !E.labelsMatch(p.metadata.labels, rs.spec.selector.matchLabels)).forEach(p => { p.metadata.ownerReferences = []; });
    pods = pods.filter(p => E.labelsMatch(p.metadata.labels, rs.spec.selector.matchLabels));
    if (pods.length < want) for (let i = pods.length; i < want; i++) { const p = newPod(W, c, rs, rs.spec.template, rs.metadata.name + "-" + E.suffix(W, 5)); if (!p) break; E.event(W, c, rs, "Normal", "SuccessfulCreate", `Created pod: ${p.metadata.name}`, "replicaset-controller"); }
    if (pods.length > want) {
      // delete the least useful first: unscheduled, then not ready, then newest
      pods.sort((a, b) => (!!a.spec.nodeName - !!b.spec.nodeName) || (podReady(a) - podReady(b)) || (b.metadata.creationTimestamp - a.metadata.creationTimestamp));
      pods.slice(0, pods.length - want).forEach(p => { p.metadata.deletionTimestamp = W.now; E.event(W, c, rs, "Normal", "SuccessfulDelete", `Deleted pod: ${p.metadata.name}`, "replicaset-controller"); });
    }
    const live = owned(c, "Pod", rs).filter(p => !p.metadata.deletionTimestamp);
    rs.status = { replicas: live.length, readyReplicas: live.filter(podReady).length, availableReplicas: live.filter(podReady).length };
  }
  function deployController(W, c, d) {
    d.spec.replicas = d.spec.replicas == null ? 1 : d.spec.replicas;
    if (typeof d.spec.replicas !== "number") return;
    const tpl = d.spec.template, h = tmplHash(tpl);
    const rss = owned(c, "ReplicaSet", d);
    let nrs = rss.find(r => r.metadata.labels["pod-template-hash"] === h);
    const maxRev = Math.max(0, ...rss.map(r => +(r.metadata.annotations || {})["deployment.kubernetes.io/revision"] || 0));
    if (!nrs) {
      nrs = { apiVersion: "apps/v1", kind: "ReplicaSet", metadata: { name: `${d.metadata.name}-${h}`, namespace: d.metadata.namespace, labels: Object.assign({}, tpl.metadata.labels, { "pod-template-hash": h }), annotations: { "deployment.kubernetes.io/revision": String(maxRev + 1) }, ownerReferences: [{ apiVersion: "apps/v1", kind: "Deployment", name: d.metadata.name, uid: d.metadata.uid, controller: true }] }, spec: { replicas: 0, selector: { matchLabels: Object.assign({}, d.spec.selector.matchLabels, { "pod-template-hash": h }) }, template: E.merge(tpl, { metadata: { labels: { "pod-template-hash": h } } }) } };
      const cause = (d.metadata.annotations || {})["kubernetes.io/change-cause"]; if (cause) nrs.metadata.annotations["kubernetes.io/change-cause"] = cause;
      E.put(W, c, nrs);
      E.event(W, c, d, "Normal", "ScalingReplicaSet", `Scaled up replica set ${nrs.metadata.name} from 0 to ${Math.min(1, d.spec.replicas)}`, "deployment-controller");
      d._sim = { progressAt: W.now };
    } else if (+(nrs.metadata.annotations["deployment.kubernetes.io/revision"]) < maxRev && rss.some(r => r !== nrs && r.spec.replicas > 0)) {
      // rollback to an older template: it becomes the newest revision again
      nrs.metadata.annotations["deployment.kubernetes.io/revision"] = String(maxRev + 1); d._sim = { progressAt: W.now };
    }
    // the controller copies the Deployment's change-cause onto the newest ReplicaSet (that is what rollout history shows)
    { const cause = (d.metadata.annotations || {})["kubernetes.io/change-cause"]; if (cause) nrs.metadata.annotations["kubernetes.io/change-cause"] = cause; }
    const old = rss.filter(r => r !== nrs), want = d.spec.replicas;
    const strat = d.spec.strategy || {}, ru = strat.rollingUpdate || {};
    const pct = (v, dflt, up) => { if (v == null) v = dflt; if (typeof v === "string" && v.endsWith("%")) return up ? Math.ceil(want * parseInt(v, 10) / 100) : Math.floor(want * parseInt(v, 10) / 100); return +v; };
    let surge = pct(ru.maxSurge, "25%", true), unavail = pct(ru.maxUnavailable, "25%", false);
    if (surge === 0 && unavail === 0) unavail = 1;
    // like cleanupUnhealthyReplicas: when the surge budget is full, old ReplicaSets' pods that are not ready are scaled away first (a stuck earlier rollout must not block a new one)
    if (strat.type !== "Recreate" && old.reduce((a, r) => a + r.spec.replicas, 0) + nrs.spec.replicas >= want + surge)
      old.forEach(r => { const notReady = owned(c, "Pod", r).filter(p => !podReady(p) && !p.metadata.deletionTimestamp).length; const k = Math.min(r.spec.replicas, notReady); if (k > 0) { r.spec.replicas -= k; E.event(W, c, d, "Normal", "ScalingReplicaSet", `Scaled down replica set ${r.metadata.name} from ${r.spec.replicas + k} to ${r.spec.replicas}`, "deployment-controller"); } });
    const oldTotal = old.reduce((a, r) => a + r.spec.replicas, 0);
    if (strat.type === "Recreate") {
      old.forEach(r => r.spec.replicas = 0);
      if (old.every(r => owned(c, "Pod", r).length === 0)) nrs.spec.replicas = want;
    } else {
      const newUp = Math.max(nrs.spec.replicas, Math.min(want, want + surge - oldTotal));
      if (oldTotal === 0) nrs.spec.replicas = want; else nrs.spec.replicas = Math.min(newUp, want);
      // scale old down only as far as availability allows
      const readyAll = rss.reduce((a, r) => a + owned(c, "Pod", r).filter(p => podReady(p) && !p.metadata.deletionTimestamp).length, 0);
      let canKill = readyAll - (want - unavail);
      // old pods that are not ready can always go
      old.forEach(r => { const notReady = owned(c, "Pod", r).filter(p => !podReady(p)).length; const k = Math.min(r.spec.replicas, notReady); if (k > 0 && nrs.spec.replicas > 0) { r.spec.replicas -= k; } });
      old.sort((a, b) => (+a.metadata.annotations["deployment.kubernetes.io/revision"]) - (+b.metadata.annotations["deployment.kubernetes.io/revision"])).forEach(r => {
        if (canKill <= 0 || r.spec.replicas === 0) return;
        const k = Math.min(r.spec.replicas, canKill, Math.max(0, (oldTotal + nrs.spec.replicas) - want));
        if (k > 0) { r.spec.replicas -= k; canKill -= k; E.event(W, c, d, "Normal", "ScalingReplicaSet", `Scaled down replica set ${r.metadata.name} from ${r.spec.replicas + k} to ${r.spec.replicas}`, "deployment-controller"); }
      });
    }
    // keep revisionHistoryLimit old ReplicaSets
    const lim = d.spec.revisionHistoryLimit == null ? 10 : d.spec.revisionHistoryLimit;
    old.filter(r => r.spec.replicas === 0 && owned(c, "Pod", r).length === 0).sort((a, b) => (+b.metadata.annotations["deployment.kubernetes.io/revision"]) - (+a.metadata.annotations["deployment.kubernetes.io/revision"])).slice(lim).forEach(r => E.del(c, r));
    const all = owned(c, "ReplicaSet", d).flatMap(r => owned(c, "Pod", r)).filter(p => !p.metadata.deletionTimestamp);
    const newPods = owned(c, "Pod", nrs).filter(p => !p.metadata.deletionTimestamp);
    const ready = all.filter(podReady).length;
    const done = newPods.length === want && newPods.every(podReady) && all.length === want;
    d._sim = d._sim || { progressAt: 0 };
    if (done) d._sim.progressAt = W.now;
    const stalled = !done && W.now - d._sim.progressAt > (d.spec.progressDeadlineSeconds || 600);
    d.status = { observedGeneration: d.metadata.generation, replicas: all.length, updatedReplicas: newPods.length, readyReplicas: ready, availableReplicas: ready, unavailableReplicas: Math.max(0, want - ready),
      conditions: [{ type: "Available", status: ready >= want - unavail ? "True" : "False", reason: ready >= want - unavail ? "MinimumReplicasAvailable" : "MinimumReplicasUnavailable" }, { type: "Progressing", status: stalled ? "False" : "True", reason: stalled ? "ProgressDeadlineExceeded" : done ? "NewReplicaSetAvailable" : "ReplicaSetUpdated" }] };
  }
  function dsController(W, c, ds) {
    const tpl = ds.spec.template, pods = owned(c, "Pod", ds);
    E.list(c, "Node").forEach(n => {
      const p0 = { spec: Object.assign({}, tpl.spec), metadata: {} };
      const taintBad = (n.spec.taints || []).find(tt => tt.effect !== "PreferNoSchedule" && !tolOK(p0, tt));
      const sel = tpl.spec.nodeSelector && !E.labelsMatch(n.metadata.labels, tpl.spec.nodeSelector);
      const has = pods.find(p => p.spec.nodeName === n.metadata.name);
      if (!has && !taintBad && !sel) { const p = newPod(W, c, ds, tpl, ds.metadata.name + "-" + E.suffix(W, 5)); if (!p) return; p.spec.nodeName = n.metadata.name; p._sim.stage = "creating"; p._sim.t = W.now; }
    });
    pods.forEach(p => { if (!E.find(c, "Node", p.spec.nodeName)) E.del(c, p); });
    const live = owned(c, "Pod", ds);
    ds.status = { desiredNumberScheduled: live.length, numberReady: live.filter(podReady).length, currentNumberScheduled: live.length };
  }
  function nodeController(W, c, n) {
    const s = n._sim || {}; n._sim = s;
    if (s.readyAt != null && W.now >= s.readyAt && !E.nodeReady(n)) {
      n.status.conditions = [{ type: "Ready", status: "True", reason: "KubeletReady", message: "kubelet is posting ready status" }];
      (n.spec.taints || []).forEach((tt, i) => { if (tt.key === "node.kubernetes.io/not-ready") n.spec.taints.splice(i, 1); });
      E.event(W, c, n, "Normal", "NodeReady", `Node ${n.metadata.name} status is now: NodeReady`, "kubelet");
    }
  }
  // garbage collection: objects whose owner is gone
  function gc(W, c) {
    const uids = new Set(c.objs.map(o => o.metadata.uid));
    c.objs.filter(o => (o.metadata.ownerReferences || []).length && !o.metadata.ownerReferences.some(r => uids.has(r.uid))).forEach(o => { if (o.kind === "Pod") { if (!o.metadata.deletionTimestamp) o.metadata.deletionTimestamp = W.now; } else E.del(c, o); });
  }
  E.ticks.push(function k8sTick(W, dt) {
    Object.values(W.clusters).forEach(c => {
      E.list(c, "Node").forEach(n => nodeController(W, c, n));
      E.list(c, "Deployment").forEach(d => deployController(W, c, d));
      E.list(c, "ReplicaSet").forEach(r => rsController(W, c, r));
      E.list(c, "DaemonSet").forEach(d => dsController(W, c, d));
      E.list(c, "Pod").slice().sort((a, b) => a.metadata.creationTimestamp - b.metadata.creationTimestamp).forEach(p => kubelet(W, c, p));
      gc(W, c);
      (E.k8sHooks || []).forEach(f => f(W, c, dt));
      E.list(c, "Service").forEach(s => { if (s.spec.type === "LoadBalancer" && c.cloud && !E.get(s, "status.loadBalancer.ingress")) { s._sim = s._sim || { at: W.now }; if (W.now - s._sim.at > 20) s.status.loadBalancer = { ingress: [{ hostname: `a${E.hash(s.metadata.name, 8)}-${E.hash(s.metadata.uid, 6)}.elb.eu-west-1.amazonaws.com` }] }; } });
    });
  });
  E.k8sHooks = E.k8sHooks || [];
  // kubectl edit: saving the temp file applies it, like closing the editor
  E.onSave.push(function (W, path, content) {
    const ed = (W.editApply || {})[path]; if (!ed) return;
    const c = W.clusters[ed.cluster]; let o;
    try { o = E.yaml.parse(content.split("\n").filter(l => !/^\s*#/.test(l)).join("\n")); } catch (e) { return { err: true, out: `error: ${e.message}` }; }
    if (!o) return { out: "Edit cancelled, no changes made." };
    const ex = E.find(c, o.kind, (o.metadata || {}).name, o.metadata && o.metadata.namespace);
    if (ex) o.status = ex.status;
    const r = E.applyObj(W, c, o, ed.ns, path, "apply");
    if (r.err) return { err: true, out: r.err };
    delete W.editApply[path];
    return { out: r.out.replace(/configured$/, "edited").replace(/unchanged$/, "skipped (no change)") };
  });

  // ---------------- builders for lab setup ----------------
  const INSTANCES = {
    "t3.medium": { cpu: 2, mem: 4, od: 0.0416, cat: "t", gen: 3, arch: "amd64" }, "m5.large": { cpu: 2, mem: 8, od: 0.096, cat: "m", gen: 5, arch: "amd64" },
    "m5.xlarge": { cpu: 4, mem: 16, od: 0.192, cat: "m", gen: 5, arch: "amd64" }, "m5.2xlarge": { cpu: 8, mem: 32, od: 0.384, cat: "m", gen: 5, arch: "amd64" },
    "m6i.large": { cpu: 2, mem: 8, od: 0.096, cat: "m", gen: 6, arch: "amd64" }, "m6i.xlarge": { cpu: 4, mem: 16, od: 0.192, cat: "m", gen: 6, arch: "amd64" }, "m6i.2xlarge": { cpu: 8, mem: 32, od: 0.384, cat: "m", gen: 6, arch: "amd64" },
    "c6i.large": { cpu: 2, mem: 4, od: 0.085, cat: "c", gen: 6, arch: "amd64" }, "c6i.xlarge": { cpu: 4, mem: 8, od: 0.17, cat: "c", gen: 6, arch: "amd64" }, "c6i.2xlarge": { cpu: 8, mem: 16, od: 0.34, cat: "c", gen: 6, arch: "amd64" },
    "r6i.large": { cpu: 2, mem: 16, od: 0.126, cat: "r", gen: 6, arch: "amd64" }, "r6i.xlarge": { cpu: 4, mem: 32, od: 0.252, cat: "r", gen: 6, arch: "amd64" },
    "m7g.large": { cpu: 2, mem: 8, od: 0.0816, cat: "m", gen: 7, arch: "arm64" }, "m7g.xlarge": { cpu: 4, mem: 16, od: 0.1632, cat: "m", gen: 7, arch: "arm64" }, "c7g.xlarge": { cpu: 4, mem: 8, od: 0.145, cat: "c", gen: 7, arch: "arm64" },
    "g5.xlarge": { cpu: 4, mem: 16, od: 1.006, cat: "g", gen: 5, arch: "amd64", gpu: 1 }
  };
  E.instances = INSTANCES;
  // allocatable after kube-reserved and system-reserved, roughly what EKS gives you
  const alloc = (it) => ({ cpu: E.fmtCpu(it.cpu * 1000 - (it.cpu <= 2 ? 70 : 80)), memory: Math.round(it.mem * 1024 * 0.9 - 100) + "Mi", pods: String(it.cpu <= 2 ? 29 : 58) });
  E.addNode = function (W, c, name, o) {
    o = o || {}; const it = INSTANCES[o.type || "m5.large"] || INSTANCES["m5.large"];
    const n = { apiVersion: "v1", kind: "Node", metadata: { name, labels: Object.assign({ "kubernetes.io/hostname": name, "kubernetes.io/os": "linux", "kubernetes.io/arch": it.arch, "node.kubernetes.io/instance-type": o.type || "m5.large", "topology.kubernetes.io/zone": o.zone || "eu-west-1a" }, o.labels || {}), annotations: o.annotations || {} },
      spec: { taints: E.clone(o.taints || []), unschedulable: false, providerID: o.providerID },
      status: { capacity: { cpu: String(it.cpu), memory: it.mem * 1024 + "Mi", pods: alloc(it).pods }, allocatable: o.allocatable || alloc(it), addresses: [{ type: "InternalIP", address: o.ip || `10.0.${(Object.keys(c.objs).length % 3) + 1}.${10 + E.list(c, "Node").length * 7}` }], conditions: [{ type: "Ready", status: o.notReady ? "False" : "True", reason: o.notReady ? "KubeletNotReady" : "KubeletReady" }], nodeInfo: { kubeletVersion: c.version } } };
    n.metadata.creationTimestamp = o.created != null ? o.created : -86400 * 20;
    n._sim = {};
    if (o.readyAt != null) { n.status.conditions = [{ type: "Ready", status: "False", reason: "KubeletNotReady" }]; n._sim = { readyAt: o.readyAt }; }
    E.put(W, c, n); return n;
  };
  E.deployment = function (name, o) {
    o = o || {}; const labels = Object.assign({ app: name }, o.labels || {});
    const ct = Object.assign({ name: o.container || name, image: o.image || "nginx:1.30" }, o.ports ? { ports: o.ports.map(p => typeof p === "number" ? { containerPort: p } : p) } : {}, o.ct || {});
    if (o.resources) ct.resources = o.resources;
    if (o.env) ct.env = o.env;
    return { apiVersion: "apps/v1", kind: "Deployment", metadata: Object.assign({ name, namespace: o.ns || "default", labels: { app: name } }, o.meta || {}), spec: Object.assign({ replicas: o.replicas == null ? 1 : o.replicas, selector: { matchLabels: { app: name } }, template: { metadata: { labels }, spec: Object.assign({ containers: [ct] }, o.podSpec || {}) } }, o.spec || {}) };
  };
  E.service = (name, o) => { o = o || {}; return { apiVersion: "v1", kind: "Service", metadata: { name, namespace: o.ns || "default" }, spec: Object.assign({ type: o.type || "ClusterIP", selector: o.selector || { app: name }, ports: o.ports || [{ port: o.port || 80, targetPort: o.targetPort || o.port || 80, protocol: "TCP" }] }, o.spec || {}) }; };
  E.apply = (W, c, objs) => [].concat(objs).forEach(o => E.put(W, c, E.clone(o)));

  // ---------------- Karpenter ----------------
  // Karpenter v1 (karpenter.sh/v1 + karpenter.k8s.aws/v1). Simulated, in controller order:
  //  provisioner: pending pods -> the cheapest offering (instance type x capacity type x zone) that fits, bin-packed, within the NodePool's
  //    requirements and limits, the pods' selectors, tolerations and topology spread (zone, capacity type, hostname). NodeClaims that are
  //    still launching absorb new pending pods before Karpenter buys more.
  //  nodeclaim.lifecycle: launch (an InsufficientInstanceCapacity error fails it and caches the offering as unavailable for 3 min), register, initialize.
  //  interruption: spot notices from the SQS queue (fed in the labs by "aws fis start-experiment"): pre-spin a replacement, taint, drain
  //    while respecting PDBs, and the instance is reclaimed at the 2-minute mark whatever is left.
  //  disruption: drift (AMI, security groups, subnets, EC2NodeClass and NodePool hashes, requirements) replaces nodes with the replacement
  //    launched first; consolidation (empty / underutilized); budgets (nodes, reasons, schedule + duration); do-not-disrupt; PDBs.
  //  logs: JSON lines shaped like the real controller's (kubectl logs -n kube-system deploy/karpenter).
  const KP_ZONES = ["eu-west-1a", "eu-west-1b", "eu-west-1c"], KP_VER = "1.8.1", KP_AMI_LATEST = "v20241213";
  const kpDigits = (s, n, base) => { let out = ""; for (let i = 0; i < n; i++) { const h = E.hash(String(s) + "|" + i, 3); out += "0123456789abcdef"[(h.charCodeAt(0) * 7 + h.charCodeAt(1) * 3 + h.charCodeAt(2)) % base]; } return out; };
  const kpHex = (s, n) => kpDigits(s, n, 16);
  const kpDec = (s, n) => String(1 + (String(s).length % 9)) + kpDigits(s, n - 1, 10);
  const kpUid = (x) => { const h = kpHex(x, 32); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20, 32)}`; };
  function kpState(c) { return c._karp || (c._karp = { log: [], unavail: {}, ice: {}, queue: [], intr: [], waves: [], iceSeen: [], zi: 0, seq: 0 }); }
  E.kpState = kpState;
  function kpLog(W, c, level, controller, message, extra) {
    const s = kpState(c); s.seq++;
    const sec = Math.floor(W.now); s.ms = s.lastSec === sec ? Math.min(999, s.ms + 11 + (s.seq * 7) % 23) : 40 + (s.seq * 137) % 400; s.lastSec = sec;
    const o = { level, time: E.wall(W, sec).toISOString().replace(/\.\d{3}Z$/, "." + String(s.ms).padStart(3, "0") + "Z"), logger: "controller", message, commit: "1ad0d78" };
    if (controller) { o.controller = controller; if (controller !== "interruption") { o.namespace = ""; o.name = ""; o.reconcileID = kpUid(c.name + s.seq); } }
    s.log.push(JSON.stringify(Object.assign(o, extra || {})));
    if (s.log.length > 900) s.log.splice(0, 300);
  }
  E.kpLog = kpLog;
  // the controller itself, in kube-system on the system node group: its logs are the JSON lines above
  E.karpenterInstall = function (W, c) {
    E.addImage(W, "public.ecr.aws/karpenter/controller", KP_VER, { size: 61, logs: [] });
    const d = E.deployment("karpenter", { ns: "kube-system", container: "controller", image: `public.ecr.aws/karpenter/controller:${KP_VER}`, replicas: 1, ports: [8080, 8000],
      labels: { "app.kubernetes.io/name": "karpenter", "app.kubernetes.io/instance": "karpenter" }, resources: { requests: { cpu: "250m", memory: "256Mi" }, limits: { memory: "1Gi" } },
      podSpec: { tolerations: [{ key: "CriticalAddonsOnly", operator: "Exists" }], affinity: { nodeAffinity: { requiredDuringSchedulingIgnoredDuringExecution: { nodeSelectorTerms: [{ matchExpressions: [{ key: "karpenter.sh/nodepool", operator: "DoesNotExist" }] }] } } } } });
    d.metadata.labels = { "app.kubernetes.io/name": "karpenter", "app.kubernetes.io/instance": "karpenter" };
    E.apply(W, c, [d]);
    const s = kpState(c); s.queueName = c.name;
    kpLog(W, c, "INFO", null, "discovered karpenter version", { version: KP_VER });
    kpLog(W, c, "INFO", null, "attempting to acquire leader lease kube-system/karpenter-leader-election...");
    kpLog(W, c, "INFO", null, "successfully acquired lease kube-system/karpenter-leader-election");
    kpLog(W, c, "INFO", "interruption", "starting interruption controller", { queue: c.name });
  };
  function kpSyncLogs(c) {
    const s = c._karp; if (!s) return;
    E.list(c, "Pod", "kube-system").forEach(p => { if ((p.metadata.labels || {})["app.kubernetes.io/name"] === "karpenter" && p._sim && p._sim.stage === "running") p._sim.logs = s.log; });
  }

  function npRequirementsOK(np, it, name) {
    const reqs = E.get(np, "spec.template.spec.requirements") || [];
    const labels = { "karpenter.k8s.aws/instance-category": it.cat, "karpenter.k8s.aws/instance-generation": String(it.gen), "kubernetes.io/arch": it.arch, "node.kubernetes.io/instance-type": name, "karpenter.sh/capacity-type": null, "kubernetes.io/os": "linux" };
    return reqs.every(r => r.key === "karpenter.sh/capacity-type" || r.key === "topology.kubernetes.io/zone" || labels[r.key] === undefined || matchExpr(r, labels));
  }
  function capTypes(np) { const r = (E.get(np, "spec.template.spec.requirements") || []).find(x => x.key === "karpenter.sh/capacity-type"); if (!r) return ["on-demand"]; return r.operator === "In" ? r.values : ["on-demand"]; }
  function kpZones(np) { const r = (E.get(np, "spec.template.spec.requirements") || []).find(x => x.key === "topology.kubernetes.io/zone" && x.operator === "In"); return r ? KP_ZONES.filter(z => r.values.includes(z)) : KP_ZONES; }
  E.spotPrice = (it) => +(it.od * 0.32).toFixed(4);
  function npUsage(c, np) { return E.list(c, "Node").filter(n => (n.metadata.labels || {})["karpenter.sh/nodepool"] === np.metadata.name).reduce((a, n) => { a.cpu += E.cpu(n.status.capacity.cpu); a.mem += E.mem(n.status.capacity.memory); return a; }, { cpu: 0, mem: 0 }); }
  // a pod as it would look on a node from this NodePool: does it fit there at all?
  function podFitsPool(p, np, it) {
    const tpl = E.get(np, "spec.template") || {}, labels = Object.assign({ "karpenter.sh/nodepool": np.metadata.name, "kubernetes.io/arch": it.arch, "karpenter.k8s.aws/instance-category": it.cat }, E.get(tpl, "metadata.labels") || {});
    if (p.spec.nodeSelector && !Object.entries(p.spec.nodeSelector).every(([k, v]) => labels[k] === String(v) || (k === "karpenter.sh/capacity-type" && capTypes(np).includes(v)) || (k === "topology.kubernetes.io/zone" && kpZones(np).includes(v)) || (k === "node.kubernetes.io/instance-type"))) return false;
    if (!affinityOK(p, labels)) return false;
    if ((E.get(tpl, "spec.taints") || []).some(tt => !tolOK(p, tt))) return false;
    return true;
  }
  const isDaemon = (p) => (p.metadata.ownerReferences || []).some(r => r.kind === "DaemonSet");
  const kpMovable = (c, n) => E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name && !p.metadata.deletionTimestamp && !isDaemon(p));
  const kpDaemon = (c) => E.list(c, "DaemonSet").reduce((a, ds) => { const r = E.podRequests({ spec: ds.spec.template.spec }); a.cpu += r.cpu; a.mem += r.mem; return a; }, { cpu: 0, mem: 0 });
  const kpDND = (o) => String(((o.metadata || {}).annotations || {})["karpenter.sh/do-not-disrupt"]) === "true";

  // ---- EC2NodeClass: what it resolves to (AMI, security groups, subnets) and the hashes drift is measured against ----
  function kpAmi(ncl) {
    for (const t of E.get(ncl, "spec.amiSelectorTerms") || []) {
      if (t.id) return { id: t.id, name: t.id, ver: t.id };
      if (t.alias) {
        const m = String(t.alias).match(/^(al2023|al2|bottlerocket)@(latest|v\d{8})$/); if (!m) continue;
        const ver = m[2] === "latest" ? KP_AMI_LATEST : m[2];
        return { id: "ami-0" + kpHex("ami" + m[1] + ver, 16), name: m[1] === "al2023" ? `amazon-eks-node-al2023-x86_64-standard-1.33-${ver}` : `${m[1]}-1.33-${ver}`, ver };
      }
      if (t.name || t.tags) return { id: "ami-0" + kpHex(JSON.stringify(t), 16), name: t.name || "custom", ver: "custom" };
    }
    return null;
  }
  const kpSgKey = (ncl) => kpHex("sg" + JSON.stringify(E.get(ncl, "spec.securityGroupSelectorTerms") || []), 8);
  const kpSnKey = (ncl) => kpHex("sn" + JSON.stringify(E.get(ncl, "spec.subnetSelectorTerms") || []), 8);
  // static fields only; AMIs, subnets and security groups are compared by what they resolve to (like the real controller)
  const kpClassHash = (ncl) => kpDec(JSON.stringify(["role", "instanceProfile", "userData", "tags", "blockDeviceMappings", "metadataOptions", "kubelet", "detailedMonitoring", "associatePublicIPAddress", "instanceStorePolicy"].map(k => (ncl.spec || {})[k] == null ? null : ncl.spec[k])), 19);
  // the NodePool template minus requirements (requirements drift is checked against the node's labels instead)
  const kpPoolHash = (np) => { const t = E.get(np, "spec.template") || {}, s = t.spec || {}; return kpDec(JSON.stringify([t.metadata || {}, s.taints || [], s.startupTaints || [], s.expireAfter || null, s.terminationGracePeriod || null, s.nodeClassRef || null]), 19); };
  function kpClassStatus(W, c) {
    E.list(c, "EC2NodeClass").forEach(ncl => {
      const ami = kpAmi(ncl), sg = E.get(ncl, "spec.securityGroupSelectorTerms") || [], sn = E.get(ncl, "spec.subnetSelectorTerms") || [];
      const key = JSON.stringify([ami, sg, sn, (ncl.spec || {}).role]);
      ncl._sim = ncl._sim || {}; if (ncl._sim.key === key && ncl.status && ncl.status.conditions) return; ncl._sim.key = key;
      const T = (type, ok, reason, msg) => ({ type, status: ok ? "True" : "False", reason: ok ? type : reason, message: ok ? "" : msg, lastTransitionTime: E.iso(W) });
      ncl.status = {
        amis: ami ? [{ id: ami.id, name: ami.name, requirements: [{ key: "kubernetes.io/arch", operator: "In", values: ["amd64"] }] }] : [],
        securityGroups: sg.length ? [{ id: "sg-0" + kpHex("sg" + JSON.stringify(sg), 16), name: `eks-cluster-sg-${c.name}` }] : [],
        subnets: sn.length ? KP_ZONES.map((z, i) => ({ id: "subnet-0" + kpHex("sn" + JSON.stringify(sn) + z, 16), zone: z, zoneID: "euw1-az" + (i + 1) })) : [],
        instanceProfile: `${c.name}_${kpDec(((ncl.spec || {}).role || "") + c.name, 19)}`,
        conditions: [T("AMIsReady", !!ami, "AMINotFound", "AMISelector did not match any AMIs"), T("SubnetsReady", sn.length > 0, "SubnetsNotFound", "SubnetSelector did not match any Subnets"), T("SecurityGroupsReady", sg.length > 0, "SecurityGroupsNotFound", "SecurityGroupSelector did not match any SecurityGroups"), T("InstanceProfileReady", true), T("ValidationSucceeded", true), T("Ready", !!ami && sn.length > 0 && sg.length > 0, "UnhealthyDependents", !ami ? "AMIsReady=False" : "SubnetsReady=False")]
      };
    });
  }
  const kpClassReady = (ncl) => !!kpAmi(ncl) && (E.get(ncl, "spec.subnetSelectorTerms") || []).length > 0 && (E.get(ncl, "spec.securityGroupSelectorTerms") || []).length > 0;

  // ---- topology spread: the scheduler's rule, and the domain Karpenter picks when it buys a node ----
  const kpSpread = (p) => ((p.spec || {}).topologySpreadConstraints || []).filter(t => t.whenUnsatisfiable !== "ScheduleAnyway");
  E.spreadWhyNot = function (c, p, n) {
    for (const t of kpSpread(p)) {
      const key = t.topologyKey, val = (n.metadata.labels || {})[key];
      if (val == null) return "node(s) didn't match pod topology spread constraints (missing required label)";
      const sel = E.get(t, "labelSelector.matchLabels") || {};
      const nodes = E.list(c, "Node").filter(m => (m.metadata.labels || {})[key] != null && (!p.spec.nodeSelector || E.labelsMatch(m.metadata.labels, p.spec.nodeSelector)) && affinityOK(p, m.metadata.labels || {}));
      const cnt = {}; nodes.forEach(m => { cnt[m.metadata.labels[key]] = 0; });
      E.list(c, "Pod", p.metadata.namespace).forEach(q => { if (q.metadata.name === p.metadata.name || q.metadata.deletionTimestamp || !q.spec.nodeName || !E.labelsMatch(q.metadata.labels || {}, sel)) return; const m = nodes.find(x => x.metadata.name === q.spec.nodeName); if (m) cnt[m.metadata.labels[key]]++; });
      const min = Math.min.apply(null, Object.values(cnt));
      if ((cnt[val] || 0) + 1 - min > (t.maxSkew || 1)) return "node(s) didn't match pod topology spread constraints";
    }
    return null;
  };
  function kpClaimLabel(nc, key) { return key === "topology.kubernetes.io/zone" ? nc._sim.zone : key === "karpenter.sh/capacity-type" ? nc._sim.cap : key === "kubernetes.io/hostname" ? nc._sim.nodeName : (nc.metadata.labels || {})[key]; }
  // which zone / capacity type a new node for this pod should have (null = any)
  function kpDomain(c, p, np, assigned) {
    const dom = {}, sel0 = p.spec.nodeSelector || {};
    if (sel0["topology.kubernetes.io/zone"]) dom.zone = sel0["topology.kubernetes.io/zone"];
    if (sel0["karpenter.sh/capacity-type"]) dom.cap = sel0["karpenter.sh/capacity-type"];
    kpSpread(p).forEach(t => {
      const key = t.topologyKey;
      if (key === "kubernetes.io/hostname") { dom.host = p.metadata.name; return; }
      const field = key === "topology.kubernetes.io/zone" ? "zone" : key === "karpenter.sh/capacity-type" ? "cap" : null;
      if (!field || dom[field]) return;
      const values = field === "zone" ? kpZones(np) : capTypes(np), sel = E.get(t, "labelSelector.matchLabels") || {}, cnt = {};
      E.list(c, "Pod", p.metadata.namespace).forEach(q => {
        if (q.metadata.name === p.metadata.name || q.metadata.deletionTimestamp || !E.labelsMatch(q.metadata.labels || {}, sel)) return;
        let v = null;
        if (q.spec.nodeName) { const n = E.find(c, "Node", q.spec.nodeName); v = n && (n.metadata.labels || {})[key]; }
        else if (q._sim && q._sim.nominated) { const nc = E.find(c, "NodeClaim", q._sim.nominated); v = nc && kpClaimLabel(nc, key); }
        if (v != null) cnt[v] = (cnt[v] || 0) + 1;
      });
      (assigned || []).forEach(x => { if (x.ns === p.metadata.namespace && E.labelsMatch(x.labels, sel) && x.dom[key] != null) cnt[x.dom[key]] = (cnt[x.dom[key]] || 0) + 1; });
      dom[field] = values.slice().sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0))[0];
    });
    return dom;
  }

  // ---- buying nodes ----
  // the best instance for a batch of pods: most pods per node first, then the cheapest offering Karpenter still believes is available
  function kpBest(W, c, np, pods, dom, daemon) {
    const s = kpState(c);
    const caps = dom.cap ? capTypes(np).filter(x => x === dom.cap) : capTypes(np), zones = dom.zone ? [dom.zone] : kpZones(np);
    const cand = Object.entries(INSTANCES).filter(([nm, it]) => npRequirementsOK(np, it, nm) && pods.every(p => podFitsPool(p, np, it)));
    let best = null, anyFit = false;
    cand.forEach(([nm, it]) => {
      const a = alloc(it); let cpu = E.cpu(a.cpu) - daemon.cpu, mem = E.mem(a.memory) - daemon.mem; const take = [];
      pods.forEach(p => { const r = E.podRequests(p); if (r.cpu <= cpu && r.mem <= mem) { cpu -= r.cpu; mem -= r.mem; take.push(p); } });
      if (!take.length) return;
      anyFit = true;
      const offs = [];
      caps.forEach(cap => zones.forEach(z => { if (!(s.unavail[`${nm}/${cap}/${z}`] > W.now)) offs.push({ cap, zone: z, price: cap === "spot" ? E.spotPrice(it) : it.od }); }));
      if (!offs.length) return;
      const price = Math.min.apply(null, offs.map(o => o.price));
      if (!best || take.length > best.take.length || (take.length === best.take.length && price < best.price)) best = { nm, it, take, price, offs: offs.filter(o => o.price === price) };
    });
    if (!best) return { none: anyFit ? "offering" : "resources" };
    const off = best.offs[(s.zi++) % best.offs.length]; best.cap = off.cap; best.zone = off.zone;
    best.types = cand.slice().sort((a, b) => a[1].od - b[1].od).map(x => x[0]);
    return best;
  }
  const kpTypesStr = (t) => t.slice(0, 5).join(", ") + (t.length > 5 ? ` and ${t.length - 5} other(s)` : "");
  function kpCant(W, c, p, msg) {
    if (p._sim.lastKP && W.now - p._sim.lastKP <= 30) return; p._sim.lastKP = W.now;
    E.event(W, c, p, "Warning", "FailedScheduling", `Failed to schedule pod, ${msg}`, "karpenter");
    kpLog(W, c, "ERROR", "provisioner", "could not schedule pod", { Pod: { name: p.metadata.name, namespace: p.metadata.namespace }, error: msg });
  }
  function kpOverLimit(W, c, np, best) {
    const lim = (np.spec.limits || {}), used = npUsage(c, np);
    const inflight = E.list(c, "NodeClaim").filter(n => n.metadata.labels["karpenter.sh/nodepool"] === np.metadata.name && n._sim.phase !== "ready").reduce((a, n) => { const it = INSTANCES[n._sim.type]; a.cpu += it.cpu * 1000; a.mem += it.mem * 1024; return a; }, { cpu: 0, mem: 0 });
    if (!((lim.cpu && used.cpu + inflight.cpu + best.it.cpu * 1000 > E.cpu(lim.cpu)) || (lim.memory && used.mem + inflight.mem + best.it.mem * 1024 > E.mem(lim.memory)))) return false;
    if (!np._sim || W.now - (np._sim.lastLim || -99) > 30) { np._sim = np._sim || {}; np._sim.lastLim = W.now; E.event(W, c, np, "Warning", "LimitsExceeded", `all available instance types exceed limits for nodepool: "${np.metadata.name}"`, "karpenter"); best.take.forEach(p => { if (!p.spec.nodeName) E.event(W, c, p, "Warning", "FailedScheduling", `Failed to schedule pod, all available instance types exceed limits for nodepool: "${np.metadata.name}"`, "karpenter"); }); kpLog(W, c, "ERROR", "provisioner", "could not schedule pod", { error: `all available instance types exceed limits for nodepool: "${np.metadata.name}"` }); }
    return true;
  }
  function kpCreateClaim(W, c, np, best, pods, daemon, repl) {
    const name = `${np.metadata.name}-${E.suffix(W, 5)}`;
    const ncl = E.find(c, "EC2NodeClass", E.get(np, "spec.template.spec.nodeClassRef.name") || "default");
    const nc = { apiVersion: "karpenter.sh/v1", kind: "NodeClaim", metadata: { name, labels: Object.assign({ "karpenter.sh/nodepool": np.metadata.name, "node.kubernetes.io/instance-type": best.nm, "karpenter.sh/capacity-type": best.cap, "topology.kubernetes.io/zone": best.zone, "kubernetes.io/arch": best.it.arch, "karpenter.k8s.aws/instance-category": best.it.cat }, E.get(np, "spec.template.metadata.labels") || {}),
      annotations: Object.assign({ "karpenter.sh/nodepool-hash": kpPoolHash(np), "karpenter.sh/nodepool-hash-version": "v3" }, ncl ? { "karpenter.k8s.aws/ec2nodeclass-hash": kpClassHash(ncl), "karpenter.k8s.aws/ec2nodeclass-hash-version": "v4" } : {}),
      ownerReferences: [{ apiVersion: "karpenter.sh/v1", kind: "NodePool", name: np.metadata.name, uid: np.metadata.uid }] },
      spec: { requirements: E.get(np, "spec.template.spec.requirements") || [], nodeClassRef: E.get(np, "spec.template.spec.nodeClassRef"), expireAfter: E.get(np, "spec.template.spec.expireAfter") || "720h" }, status: { conditions: [] } };
    E.put(W, c, nc);
    const a = alloc(best.it), used = repl ? { cpu: 0, mem: 0 } : pods.reduce((x, p) => { const r = E.podRequests(p); x.cpu += r.cpu; x.mem += r.mem; return x; }, { cpu: 0, mem: 0 });
    nc._sim = { phase: "launching", t: W.now, type: best.nm, cap: best.cap, zone: best.zone, nodeName: `ip-10-0-${10 + E.list(c, "NodeClaim").length}-${Math.floor(W.rand() * 200) + 20}.eu-west-1.compute.internal`, price: best.price, types: best.types,
      free: { cpu: E.cpu(a.cpu) - daemon.cpu - used.cpu, mem: E.mem(a.memory) - daemon.mem - used.mem }, ami: ncl ? (kpAmi(ncl) || {}).id : null, sg: ncl ? kpSgKey(ncl) : null, sn: ncl ? kpSnKey(ncl) : null, repl: repl || null };
    E.event(W, c, nc, "Normal", "Launched", `Status condition transitioned, Type: Launched, Status: True`, "karpenter");
    pods.forEach(p => { if (!p.spec.nodeName) { p._sim.nominated = name; E.event(W, c, p, "Normal", "Nominated", `Pod should schedule on: nodeclaim/${name}`, "karpenter"); } });
    return nc;
  }
  const kpReq = (pods, daemon) => { const r = pods.reduce((x, p) => { const q = E.podRequests(p); x.cpu += q.cpu; x.mem += q.mem; return x; }, { cpu: daemon.cpu, mem: daemon.mem }); return { cpu: E.fmtCpu(r.cpu), memory: E.fmtMem(r.mem), pods: String(pods.length) }; };
  function kpLogCreated(W, c, made, daemon, controller) {
    if (!made.length) return;
    const pods = made.flatMap(m => m.pods);
    if (controller === "provisioner") kpLog(W, c, "INFO", "provisioner", "found provisionable pod(s)", { Pods: pods.slice(0, 5).map(p => p.metadata.namespace + "/" + p.metadata.name).join(", ") + (pods.length > 5 ? ` and ${pods.length - 5} other(s)` : ""), duration: `${(12 + (pods.length * 3.7)).toFixed(1)}ms` });
    kpLog(W, c, "INFO", controller, "computed new nodeclaim(s) to fit pod(s)", { nodeclaims: made.length, pods: pods.length });
    made.forEach(m => kpLog(W, c, "INFO", controller, "created nodeclaim", { NodePool: { name: m.nc.metadata.labels["karpenter.sh/nodepool"] }, NodeClaim: { name: m.nc.metadata.name }, requests: kpReq(m.pods, daemon), "instance-types": kpTypesStr(m.nc._sim.types) }));
  }
  // pack a set of pods into new NodeClaims for one NodePool and one topology domain; returns the claims, or null if some pods can't go anywhere
  function kpPack(W, c, np, pods, dom, daemon, repl, onStuck) {
    let todo = pods.slice(); const made = [];
    while (todo.length) {
      const best = kpBest(W, c, np, todo, dom, daemon);
      if (best.none) { if (onStuck) onStuck(todo, best.none); return { made, stuck: todo }; }
      if (kpOverLimit(W, c, np, best)) return { made, stuck: todo };
      made.push({ nc: kpCreateClaim(W, c, np, best, best.take, daemon, repl), pods: best.take });
      todo = todo.filter(p => !best.take.includes(p));
    }
    return { made, stuck: [] };
  }
  const kpStuckMsg = (np, p, why) => why === "offering" ? `incompatible with nodepool "${np.metadata.name}", no instance type which had enough resources and the required offering met the scheduling requirements` : `no instance type satisfied resources {"cpu":"${E.fmtCpu(E.podRequests(p).cpu)}","memory":"${E.fmtMem(E.podRequests(p).mem)}"} and requirements`;
  function kpProvision(W, c, pools) {
    const pending = E.list(c, "Pod").filter(p => !p.spec.nodeName && !p.metadata.deletionTimestamp && p._sim.unschedulable && !(p._sim.nominated && E.find(c, "NodeClaim", p._sim.nominated)));
    if (!pending.length) return;
    // 1) room on NodeClaims that are still launching: Karpenter counts it before buying more
    const inflight = E.list(c, "NodeClaim").filter(nc => nc._sim && nc._sim.phase !== "ready" && nc._sim.free);
    const left = pending.filter(p => {
      const r = E.podRequests(p);
      const nc = inflight.find(x => { const np = E.find(c, "NodePool", x.metadata.labels["karpenter.sh/nodepool"]); if (!np || !podFitsPool(p, np, INSTANCES[x._sim.type])) return false; if (r.cpu > x._sim.free.cpu || r.mem > x._sim.free.mem) return false; const d = kpDomain(c, p, np, []); return !d.host && (!d.zone || d.zone === x._sim.zone) && (!d.cap || d.cap === x._sim.cap); });
      if (!nc) return true;
      nc._sim.free.cpu -= r.cpu; nc._sim.free.mem -= r.mem; p._sim.nominated = nc.metadata.name;
      E.event(W, c, p, "Normal", "Nominated", `Pod should schedule on: nodeclaim/${nc.metadata.name}`, "karpenter");
      return false;
    });
    if (!left.length) return;
    // 2) the rest: per NodePool (by weight) and per topology domain
    const groups = new Map(), assigned = [], daemon = kpDaemon(c);
    const sorted = pools.slice().sort((a, b) => (b.spec.weight || 0) - (a.spec.weight || 0));
    left.forEach(p => {
      let placed = false;
      for (const np of sorted) {
        const nodeClass = E.get(np, "spec.template.spec.nodeClassRef.name"), ncl = nodeClass && E.find(c, "EC2NodeClass", nodeClass);
        if (nodeClass && !ncl) { E.event(W, c, np, "Warning", "NodeClassNotReady", `NodeClass "${nodeClass}" not found`, "karpenter"); continue; }
        if (ncl && !kpClassReady(ncl)) { E.event(W, c, np, "Warning", "NodeClassNotReady", `NodeClass "${nodeClass}" is not ready: ${ncl.status && ncl.status.conditions ? (ncl.status.conditions.find(x => x.type === "Ready") || {}).message : "AMIsReady=False"}`, "karpenter"); continue; }
        const fit = Object.entries(INSTANCES).filter(([nm, it]) => npRequirementsOK(np, it, nm) && podFitsPool(p, np, it));
        if (!fit.length) continue;
        const dom = kpDomain(c, p, np, assigned);
        assigned.push({ ns: p.metadata.namespace, labels: p.metadata.labels || {}, dom: { "topology.kubernetes.io/zone": dom.zone, "karpenter.sh/capacity-type": dom.cap } });
        const key = [np.metadata.name, dom.zone || "", dom.cap || "", dom.host || ""].join("|");
        const g = groups.get(key) || { np, dom, pods: [] }; g.pods.push(p); groups.set(key, g); placed = true; break;
      }
      if (!placed) kpCant(W, c, p, `incompatible with nodepool "${(pools[0] || { metadata: {} }).metadata.name}", ${pools.some(np => E.get(np, "spec.template.spec.taints")) ? "did not tolerate taint" : "no instance type satisfied resources and requirements"}`);
    });
    const made = [];
    groups.forEach(g => { const r = kpPack(W, c, g.np, g.pods, g.dom, daemon, null, (todo, why) => todo.forEach(p => kpCant(W, c, p, kpStuckMsg(g.np, p, why)))); made.push(...r.made); });
    kpLogCreated(W, c, made, daemon, "provisioner");
  }
  // replacements for pods that will have to move (spot interruption, drift): the new node is bought before the old one is drained
  function kpReplace(W, c, np, pods, controller) {
    const daemon = kpDaemon(c), groups = new Map(), assigned = [];
    pods.forEach(p => { const dom = kpDomain(c, p, np, assigned); assigned.push({ ns: p.metadata.namespace, labels: p.metadata.labels || {}, dom: { "topology.kubernetes.io/zone": dom.zone, "karpenter.sh/capacity-type": dom.cap } }); delete dom.host; const key = (dom.zone || "") + "|" + (dom.cap || ""); const g = groups.get(key) || { dom, pods: [] }; g.pods.push(p); groups.set(key, g); });
    const made = []; let stuck = false;
    groups.forEach(g => { const r = kpPack(W, c, np, g.pods, g.dom, daemon, controller); made.push(...r.made); if (r.stuck.length) stuck = true; });
    kpLogCreated(W, c, made, daemon, controller === "drift" ? "disruption" : "interruption");
    return { names: made.map(m => m.nc.metadata.name), stuck, made };
  }

  // ---- NodeClaim lifecycle: launch (or fail with ICE), register, initialize ----
  function kpLifecycle(W, c) {
    const s = kpState(c);
    E.list(c, "NodeClaim").forEach(nc => {
      const x = nc._sim; if (!x) return;
      const name = nc.metadata.name;
      if (x.phase === "launching" && !x.fleetOK && W.now - x.t >= 2) {
        if (s.ice[`${x.type}/${x.cap}`] > W.now) {
          KP_ZONES.forEach(z => { s.unavail[`${x.type}/${x.cap}/${z}`] = W.now + 180; });
          s.iceSeen.push({ at: W.now, type: x.type, cap: x.cap, zone: x.zone, claim: name });
          kpLog(W, c, "ERROR", "nodeclaim.lifecycle", "failed launching nodeclaim", { NodeClaim: { name }, error: `creating instance, insufficient capacity, with fleet error(s), InsufficientInstanceCapacity: We currently do not have sufficient ${x.type} capacity in the Availability Zone you requested (${x.zone}). Our system will be working on provisioning additional capacity. You can currently get ${x.type} capacity by not specifying an Availability Zone in your request or choosing ${KP_ZONES.filter(z => z !== x.zone).join(", ")}.` });
          E.event(W, c, nc, "Warning", "InsufficientCapacityError", `NodeClaim ${name} event: creating instance, insufficient capacity, all requested instance types were unavailable during launch`, "karpenter");
          E.list(c, "Pod").forEach(p => { if (p._sim && p._sim.nominated === name) p._sim.nominated = null; });
          E.del(c, nc);
          kpLog(W, c, "INFO", "nodeclaim.lifecycle", "deleted nodeclaim", { NodeClaim: { name }, Node: { name: "" }, "provider-id": "" });
          return;
        }
        x.fleetOK = true;
      }
      if (x.phase === "launching" && W.now - x.t >= 8) {
        x.phase = "registering"; nc.status.providerID = `aws:///${x.zone || "eu-west-1a"}/i-0${kpHex(name, 16)}`; if (x.ami) nc.status.imageID = x.ami; setCondNC(nc, "Launched");
        const it = INSTANCES[x.type], a = alloc(it);
        kpLog(W, c, "INFO", "nodeclaim.lifecycle", "launched nodeclaim", { NodeClaim: { name }, "provider-id": nc.status.providerID, "instance-type": x.type, zone: x.zone, "capacity-type": x.cap, allocatable: { cpu: a.cpu, "ephemeral-storage": "17Gi", memory: a.memory, pods: a.pods } });
      }
      if (x.phase === "registering" && W.now - x.t >= 30) {
        x.phase = "ready"; const np = E.find(c, "NodePool", nc.metadata.labels["karpenter.sh/nodepool"]);
        const n = E.addNode(W, c, x.nodeName, { type: x.type, zone: x.zone || "eu-west-1a", providerID: nc.status.providerID, labels: Object.assign({ "karpenter.sh/nodepool": nc.metadata.labels["karpenter.sh/nodepool"], "karpenter.sh/capacity-type": x.cap, "karpenter.k8s.aws/instance-category": INSTANCES[x.type].cat, "karpenter.k8s.aws/instance-generation": String(INSTANCES[x.type].gen), "karpenter.sh/registered": "true", "karpenter.sh/initialized": "true" }, E.get(np || {}, "spec.template.metadata.labels") || {}), taints: E.get(np || {}, "spec.template.spec.taints") || [], created: W.now });
        n.metadata.ownerReferences = [{ apiVersion: "karpenter.sh/v1", kind: "NodeClaim", name, uid: nc.metadata.uid }];
        nc.status.nodeName = n.metadata.name; nc.status.capacity = n.status.capacity; nc.status.allocatable = n.status.allocatable;
        setCondNC(nc, "Registered"); setCondNC(nc, "Initialized"); setCondNC(nc, "Ready");
        E.event(W, c, nc, "Normal", "Registered", `Status condition transitioned, Type: Registered, Status: True`, "karpenter");
        kpLog(W, c, "INFO", "nodeclaim.lifecycle", "registered nodeclaim", { NodeClaim: { name }, "provider-id": nc.status.providerID, Node: { name: n.metadata.name } });
        kpLog(W, c, "INFO", "nodeclaim.lifecycle", "initialized nodeclaim", { NodeClaim: { name }, "provider-id": nc.status.providerID, Node: { name: n.metadata.name }, allocatable: n.status.allocatable });
      }
    });
  }

  // ---- AWS FIS game days -> EC2 spot interruption notice -> the SQS interruption queue ----
  // A template: { id, name, description, nodepool, app (prefer the spot node running this app), dryPool (instance type whose spot pool runs dry, lab realism) }
  E.fisSetup = function (W, c, templates) { W.fis = { cluster: c.name, templates: [].concat(templates), exps: [] }; };
  function kpFis(W, c) {
    if (!W.fis || W.fis.cluster !== c.name) return;
    const s = kpState(c);
    W.fis.exps.forEach(ex => {
      if (ex.status === "initiating" && W.now - ex.at >= 2) {
        const tpl = W.fis.templates.find(t => t.id === ex.tpl) || {};
        const spot = E.list(c, "Node").filter(n => (n.metadata.labels || {})["karpenter.sh/capacity-type"] === "spot" && (!tpl.nodepool || n.metadata.labels["karpenter.sh/nodepool"] === tpl.nodepool) && E.nodeReady(n) && !(n._sim || {}).intr);
        const hosts = (n) => E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name && !p.metadata.deletionTimestamp && tpl.app && (p.metadata.labels || {}).app === tpl.app).length;
        const target = spot.slice().sort((a, b) => hosts(b) - hosts(a))[0];
        if (!target) { ex.status = "failed"; ex.reason = "Target resolution returned empty set"; ex.end = W.now; return; }
        ex.status = "running"; ex.target = target.metadata.name; ex.instance = String(target.spec.providerID || "").split("/").pop();
        target._sim.intr = { at: W.now, reclaimAt: W.now + 120, exp: ex.id };
        s.queue.push({ at: W.now, kind: "SpotInterruptionKind", node: target.metadata.name, instance: ex.instance });
        if (tpl.dryPool) s.ice[`${tpl.dryPool}/spot`] = W.now + 300;
        const svcs = E.list(c, "Service").filter(sv => sv.spec.selector && sv.metadata.namespace !== "kube-system" && E.endpoints(W, c, sv).length).map(sv => sv.metadata.namespace + "/" + sv.metadata.name);
        s.intr.push({ id: ex.id, node: target.metadata.name, at: W.now, svcs, outage: {}, closed: false });
      }
      if (ex.status === "running" && W.now - ex.at >= 122) { ex.status = "completed"; ex.end = W.now; }
    });
  }
  function kpTaint(W, c, n) {
    if ((n.spec.taints || []).some(t => t.key === "karpenter.sh/disrupted")) return;
    n.spec.taints = (n.spec.taints || []).concat([{ key: "karpenter.sh/disrupted", effect: "NoSchedule" }]);
    kpLog(W, c, "INFO", "node.termination", "tainted node", { Node: { name: n.metadata.name }, "taint.Key": "karpenter.sh/disrupted", "taint.Value": "", "taint.Effect": "NoSchedule" });
  }
  function kpInterruptions(W, c) {
    const s = kpState(c);
    s.queue = s.queue.filter(m => {
      if (W.now - m.at < 2) return true; // SQS long polling
      const n = E.find(c, "Node", m.node); if (!n) return false;
      const nc = E.list(c, "NodeClaim").find(x => x.status.nodeName === n.metadata.name), L = n.metadata.labels || {};
      kpLog(W, c, "INFO", "interruption", "initiating delete from interruption message", { queue: s.queueName || c.name, messageKind: m.kind, NodeClaim: { name: nc ? nc.metadata.name : "" }, action: "CordonAndDrain", Node: { name: n.metadata.name } });
      E.event(W, c, n, "Warning", "SpotInterrupted", "Spot interruption warning was triggered", "karpenter");
      if (nc) E.event(W, c, nc, "Warning", "SpotInterrupted", "Spot interruption warning was triggered", "karpenter");
      E.event(W, c, n, "Warning", "TerminatingOnInterruption", "Interruption triggered termination for the Node", "karpenter");
      s.unavail[`${L["node.kubernetes.io/instance-type"]}/spot/${L["topology.kubernetes.io/zone"]}`] = W.now + 180; // that spot pool is being reclaimed
      const np = E.find(c, "NodePool", L["karpenter.sh/nodepool"]), pods = kpMovable(c, n);
      if (np && pods.length) kpReplace(W, c, np, pods, "interruption");
      n._sim.disrupting = "Interrupted"; n._sim.drainAt = W.now; kpTaint(W, c, n);
      return false;
    });
  }
  function kpTerminate(W, c, n, forced) {
    const nc = E.list(c, "NodeClaim").find(z => z.status.nodeName === n.metadata.name);
    E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name).forEach(p => E.del(c, p));
    if (forced) E.event(W, c, n, "Warning", "InstanceTerminating", "Instance is terminating", "karpenter");
    kpLog(W, c, "INFO", "node.termination", "deleted node", { Node: { name: n.metadata.name }, NodeClaim: { name: nc ? nc.metadata.name : "" } });
    E.del(c, n);
    if (nc) { E.del(c, nc); kpLog(W, c, "INFO", "nodeclaim.termination", "deleted nodeclaim", { NodeClaim: { name: nc.metadata.name }, Node: { name: n.metadata.name }, "provider-id": nc.status.providerID }); }
  }
  const kpPdbFor = (c, p) => E.list(c, "PodDisruptionBudget", p.metadata.namespace).find(b => E.labelsMatch(p.metadata.labels || {}, E.get(b, "spec.selector.matchLabels") || {}));
  // nodes being replaced or interrupted: wait for the replacement, taint, evict (PDBs respected), delete
  function kpProgress(W, c) {
    const s = kpState(c);
    E.list(c, "Node").forEach(n => {
      const x = n._sim || {}, why = x.disrupting;
      if (why !== "Interrupted" && why !== "Drifted") return;
      if (x.intr && W.now >= x.intr.reclaimAt) { kpTerminate(W, c, n, true); return; } // EC2 takes the instance back, drained or not
      if (x.waitFor) {
        const cl = x.waitFor.map(nm => E.find(c, "NodeClaim", nm));
        if (cl.some(z => !z)) { x.waitFor = null; x.disrupting = null; x.waitEv = 0; kpLog(W, c, "ERROR", "disruption", "failed to disrupt nodes", { reason: "drifted", error: "replacement nodeclaim failed to launch" }); return; }
        if (!cl.every(z => z._sim.phase === "ready")) { if (!x.waitEv) { x.waitEv = 1; E.event(W, c, n, "Normal", "DisruptionWaitingReadiness", "Waiting on readiness to continue disruption", "karpenter"); } return; }
        x.waitFor = null; x.drainAt = W.now; kpTaint(W, c, n);
        E.event(W, c, n, "Normal", "DisruptionTerminating", "Disrupting Node: Drifted/Replace", "karpenter");
      }
      if (x.drainAt == null) return;
      const pods = kpMovable(c, n); let waiting = 0;
      pods.forEach(p => {
        const pdb = kpPdbFor(c, p);
        if (pdb && pdbAllowed(c, pdb) < 1) { waiting++; return; }
        p.metadata.deletionTimestamp = W.now; E.event(W, c, p, "Normal", "Evicted", `Evicted pod: ${why}`, "karpenter");
      });
      if (waiting && (!x.lastPdb || W.now - x.lastPdb > 30)) { x.lastPdb = W.now; E.event(W, c, n, "Warning", "FailedDraining", `Failed to drain node, ${waiting} pods are waiting to be evicted`, "karpenter"); }
      if (!E.list(c, "Pod").some(p => p.spec.nodeName === n.metadata.name && !isDaemon(p))) kpTerminate(W, c, n, false);
    });
    // lab bookkeeping: did a Service lose all its endpoints during an interruption?
    s.intr.forEach(r => {
      if (r.closed) return;
      let allUp = true;
      r.svcs.forEach(key => { const [ns, nm] = key.split("/"), sv = E.find(c, "Service", nm, ns); if (!sv) return; if (!E.endpoints(W, c, sv).length) { allUp = false; if (r.outage[nm] == null) r.outage[nm] = W.now; } });
      if ((!E.find(c, "Node", r.node) && allUp) || W.now - r.at > 900) { r.closed = true; r.closedAt = W.now; }
    });
  }

  // ---- drift ----
  function kpDriftReason(c, nc, np) {
    const ann = nc.metadata.annotations || {};
    if (ann["karpenter.sh/nodepool-hash"] && ann["karpenter.sh/nodepool-hash"] !== kpPoolHash(np)) return "NodePoolDrifted";
    const ncl = E.find(c, "EC2NodeClass", E.get(np, "spec.template.spec.nodeClassRef.name") || "default");
    if (ncl) {
      if (ann["karpenter.k8s.aws/ec2nodeclass-hash"] && ann["karpenter.k8s.aws/ec2nodeclass-hash"] !== kpClassHash(ncl)) return "NodeClassDrifted";
      const ami = kpAmi(ncl); if (ami && nc.status.imageID && ami.id !== nc.status.imageID) return "AMIDrift";
      if (nc._sim.sg && nc._sim.sg !== kpSgKey(ncl)) return "SecurityGroupDrift";
      if (nc._sim.sn && nc._sim.sn !== kpSnKey(ncl)) return "SubnetDrift";
    }
    const n = E.find(c, "Node", nc.status.nodeName), L = n ? n.metadata.labels || {} : nc.metadata.labels || {};
    if ((E.get(np, "spec.template.spec.requirements") || []).some(r => L[r.key] != null && !matchExpr(r, L))) return "RequirementsDrifted";
    return null;
  }
  function kpBlocked(c, n, pods) {
    if (kpDND(n)) return "node has karpenter.sh/do-not-disrupt";
    const dnd = pods.find(kpDND); if (dnd) return `pod ${dnd.metadata.name} has "karpenter.sh/do-not-disrupt" annotation`;
    return pdbBlocks(c, pods);
  }
  function kpDrift(W, c, pools) {
    const s = kpState(c);
    E.list(c, "NodeClaim").forEach(nc => {
      if (!nc._sim || nc._sim.phase !== "ready") return;
      const np = E.find(c, "NodePool", nc.metadata.labels["karpenter.sh/nodepool"]); if (!np) return;
      const r = kpDriftReason(c, nc, np), had = (nc.status.conditions || []).find(x => x.type === "Drifted");
      if (r && !had) {
        nc.status.conditions.push({ type: "Drifted", status: "True", reason: r, message: "", lastTransitionTime: E.iso(W) });
        const w = s.waves[s.waves.length - 1]; if (!w || w.done) s.waves.push({ at: W.now, reason: r, maxBusy: 0, replaced: 0, done: false });
      } else if (r && had) had.reason = r;
      else if (!r && had) nc.status.conditions = nc.status.conditions.filter(x => x.type !== "Drifted");
    });
    pools.forEach(np => {
      E.list(c, "Node").filter(n => n.metadata.labels["karpenter.sh/nodepool"] === np.metadata.name && E.nodeReady(n) && !n._sim.disrupting).forEach(n => {
        const nc = E.list(c, "NodeClaim").find(z => z.status.nodeName === n.metadata.name);
        if (!nc || !(nc.status.conditions || []).some(x => x.type === "Drifted")) return;
        const pods = kpMovable(c, n), blocked = kpBlocked(c, n, pods);
        nc._sim.blocked = !!blocked;
        if (blocked) { if (!n._sim.lastBlk || W.now - n._sim.lastBlk > 60) { n._sim.lastBlk = W.now; E.event(W, c, n, "Normal", "DisruptionBlocked", `Cannot disrupt Node: ${blocked}`, "karpenter"); } return; }
        if (budgetBlocks(c, np, "Drifted", W)) return;
        const L = n.metadata.labels, r = pods.length ? kpReplace(W, c, np, pods, "drift") : { names: [], made: [] };
        if (r.stuck) { r.names.forEach(nm => { const z = E.find(c, "NodeClaim", nm); if (z) E.del(c, z); }); return; }
        n._sim.disrupting = "Drifted"; n._sim.waitEv = 0;
        if (r.names.length) n._sim.waitFor = r.names; else { n._sim.drainAt = W.now; kpTaint(W, c, n); }
        const rc = r.made[0] ? r.made[0].nc._sim : null;
        kpLog(W, c, "INFO", "disruption", "disrupting node(s)", { reason: "drifted", decision: rc ? "replace" : "delete", "disrupted-node-count": 1, "replacement-node-count": r.names.length, "pod-count": pods.length,
          command: `drifted/${rc ? "replace" : "delete"}, terminating 1 nodes (${pods.length} pods) ${n.metadata.name}/${L["node.kubernetes.io/instance-type"]}/${L["karpenter.sh/capacity-type"]}${rc ? ` and replacing with ${rc.cap} node from types ${kpTypesStr(rc.types)}` : ""}` });
        E.event(W, c, n, "Normal", rc ? "DisruptionLaunching" : "DisruptionTerminating", rc ? "Launching NodeClaim: Drifted/Replace" : "Disrupting Node: Drifted/Delete", "karpenter");
        const w = s.waves[s.waves.length - 1]; if (w && !w.done) w.replaced++;
      });
    });
    const w = s.waves[s.waves.length - 1];
    if (w && !w.done) {
      const busy = E.list(c, "Node").filter(n => (n._sim || {}).disrupting === "Drifted").length;
      w.maxBusy = Math.max(w.maxBusy, busy);
      const open = E.list(c, "NodeClaim").filter(nc => (nc.status.conditions || []).some(x => x.type === "Drifted") && !nc._sim.blocked).length;
      if (!busy && !open) { w.done = true; w.doneAt = W.now; }
    }
  }

  function karpenter(W, c, dt) {
    kpClassStatus(W, c); kpSyncLogs(c);
    const pools = E.list(c, "NodePool"); if (!pools.length) return;
    kpLifecycle(W, c);
    kpFis(W, c); kpInterruptions(W, c);
    kpProvision(W, c, pools);
    kpProgress(W, c);
    kpDrift(W, c, pools);
    // consolidation of empty or underused nodes.
    // Like the real controller, don't consolidate while the cluster is still settling (pods waiting, nodes launching).
    const settling = E.list(c, "Pod").some(p => !p.spec.nodeName && !p.metadata.deletionTimestamp) || E.list(c, "NodeClaim").some(x => x._sim.phase !== "ready");
    if (settling) return;
    pools.forEach(np => {
      const dis = np.spec.disruption || {}, after = dis.consolidateAfter === "Never" ? Infinity : durSec(dis.consolidateAfter || "0s");
      const policy = dis.consolidationPolicy || "WhenEmptyOrUnderutilized";
      E.list(c, "Node").filter(n => n.metadata.labels["karpenter.sh/nodepool"] === np.metadata.name && E.nodeReady(n) && !n._sim.disrupting).forEach(n => {
        const pods = E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name && !p.metadata.deletionTimestamp);
        const real = pods.filter(p => !isDaemon(p));
        n._sim.since = real.length ? (n._sim.since && n._sim.podsKey === real.map(p => p.metadata.name).join() ? n._sim.since : W.now) : (n._sim.emptySince != null ? n._sim.emptySince : (n._sim.emptySince = W.now));
        if (real.length) { n._sim.emptySince = null; n._sim.podsKey = real.map(p => p.metadata.name).join(); }
        const blocked = kpBlocked(c, n, real);
        let reason = null;
        if (!real.length && W.now - n._sim.emptySince >= after) reason = "Empty";
        else if (policy === "WhenEmptyOrUnderutilized" && real.length && W.now - (n._sim.since || W.now) >= after && fitsElsewhere(c, n, real)) reason = "Underutilized";
        if (!reason) return;
        if (budgetBlocks(c, np, reason, W)) return;
        if (blocked) { if (!n._sim.lastBlk || W.now - n._sim.lastBlk > 60) { n._sim.lastBlk = W.now; E.event(W, c, n, "Normal", "DisruptionBlocked", `Cannot disrupt Node: ${blocked}`, "karpenter"); } return; }
        n._sim.disrupting = reason;
        const L = n.metadata.labels;
        kpLog(W, c, "INFO", "disruption", "disrupting node(s)", { reason: reason.toLowerCase(), decision: "delete", "disrupted-node-count": 1, "replacement-node-count": 0, "pod-count": real.length, command: `${reason.toLowerCase()}/delete, terminating 1 nodes (${real.length} pods) ${n.metadata.name}/${L["node.kubernetes.io/instance-type"]}/${L["karpenter.sh/capacity-type"]}` });
        E.event(W, c, n, "Normal", "DisruptionTerminating", `Disrupting Node: ${reason}/Delete`, "karpenter");
        kpTaint(W, c, n);
        real.forEach(p => { p.metadata.deletionTimestamp = W.now; E.event(W, c, p, "Normal", "Evicted", "Evicted pod: Underutilized", "karpenter"); });
        n._sim.goneAt = W.now + 8;
      });
      E.list(c, "Node").filter(n => n._sim && n._sim.goneAt && W.now >= n._sim.goneAt).forEach(n => kpTerminate(W, c, n, false));
    });
  }
  function setCondNC(nc, type) { nc.status.conditions = (nc.status.conditions || []).filter(x => x.type !== type).concat([{ type, status: "True" }]); }
  function durSec(s) { const m = String(s).match(/^(\d+)(s|m|h)?$/); if (!m) return 0; return +m[1] * ({ s: 1, m: 60, h: 3600 }[m[2] || "s"]); }
  E.durSec = durSec;
  const kpDur = (s) => { let t = 0; String(s || "").replace(/(\d+(?:\.\d+)?)(h|m|s)/g, (m0, n, u) => { t += +n * ({ h: 3600, m: 60, s: 1 }[u]); return m0; }); return t; };
  function fitsElsewhere(c, node, pods) {
    const others = E.list(c, "Node").filter(n => n !== node && E.nodeReady(n) && !n.spec.unschedulable && !(n._sim || {}).disrupting);
    const free = others.map(n => { const u = E.nodeUsed(c, n), a = n.status.allocatable; return { n, cpu: E.cpu(a.cpu) - u.cpu, mem: E.mem(a.memory) - u.mem }; });
    return pods.every(p => { const r = E.podRequests(p); const f = free.find(x => x.cpu >= r.cpu && x.mem >= r.mem && !E.whyNot(c, Object.assign({}, p, { spec: Object.assign({}, p.spec, { nodeName: undefined }) }), x.n) ); if (!f) return false; f.cpu -= r.cpu; f.mem -= r.mem; return true; });
  }
  // budgets: cron "schedule" (UTC) + "duration" make a window; percentages round up, like the real controller
  function kpCronMatch(expr, d) {
    const macro = { "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *", "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *" };
    const f = String(macro[expr] || expr).trim().split(/\s+/); if (f.length !== 5) return false;
    const NM = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
    const num = (x) => NM[String(x).toLowerCase()] != null ? NM[String(x).toLowerCase()] : parseInt(x, 10);
    const ok = (field, v, max) => field.split(",").some(part => { const [rng, st] = part.split("/"), step = st ? +st : 1; let lo, hi; if (rng === "*") { lo = 0; hi = max; } else if (rng.includes("-")) { [lo, hi] = rng.split("-").map(num); } else { lo = hi = num(rng); if (st) hi = max; } return v >= lo && v <= hi && (v - lo) % step === 0; });
    const dow = d.getUTCDay();
    return ok(f[0], d.getUTCMinutes(), 59) && ok(f[1], d.getUTCHours(), 23) && ok(f[2], d.getUTCDate(), 31) && ok(f[3], d.getUTCMonth() + 1, 12) && (ok(f[4], dow, 7) || (dow === 0 && ok(f[4], 7, 7)));
  }
  function kpCronActive(W, sched, dur) {
    const sec = Math.min(kpDur(dur), 7 * 86400); if (!sec || !sched) return false;
    const now = E.wall(W).getTime(), start = Math.floor(now / 60000) * 60000;
    for (let t = start; t > now - sec * 1000 - 60000; t -= 60000) if (kpCronMatch(sched, new Date(t))) return now < t + sec * 1000;
    return false;
  }
  E.kpCronActive = kpCronActive;
  function kpAllowed(c, np, reason, W) {
    const b = E.get(np, "spec.disruption.budgets") || [{ nodes: "10%" }];
    const total = E.list(c, "Node").filter(n => n.metadata.labels["karpenter.sh/nodepool"] === np.metadata.name).length;
    let allowed = Infinity;
    b.forEach(x => {
      if (x.reasons && !x.reasons.includes(reason)) return;
      if (x.schedule && !(W && kpCronActive(W, x.schedule, x.duration))) return;
      const v = String(x.nodes == null ? "10%" : x.nodes), n = v.endsWith("%") ? Math.ceil(total * parseInt(v, 10) / 100) : parseInt(v, 10);
      if (!isNaN(n)) allowed = Math.min(allowed, n);
    });
    return allowed;
  }
  E.kpAllowed = kpAllowed;
  function budgetBlocks(c, np, reason, W) {
    const busy = E.list(c, "Node").filter(n => n.metadata.labels["karpenter.sh/nodepool"] === np.metadata.name && (n._sim || {}).disrupting).length;
    return busy >= kpAllowed(c, np, reason, W);
  }
  function pdbBlocks(c, pods) {
    for (const pdb of E.list(c, "PodDisruptionBudget")) {
      const sel = E.get(pdb, "spec.selector.matchLabels"); const mine = pods.filter(p => p.metadata.namespace === pdb.metadata.namespace && E.labelsMatch(p.metadata.labels, sel)); if (!mine.length) continue;
      const allowed = pdbAllowed(c, pdb);
      if (allowed < mine.length) return `pdb ${pdb.metadata.namespace}/${pdb.metadata.name} prevents pod evictions`;
    }
    return null;
  }
  function pdbAllowed(c, pdb) {
    const sel = E.get(pdb, "spec.selector.matchLabels"), all = E.list(c, "Pod", pdb.metadata.namespace).filter(p => E.labelsMatch(p.metadata.labels, sel) && !p.metadata.deletionTimestamp);
    const healthy = all.filter(podReady).length, n = all.length;
    const val = (v, up) => typeof v === "string" && v.endsWith("%") ? (up ? Math.ceil(n * parseInt(v, 10) / 100) : Math.floor(n * parseInt(v, 10) / 100)) : +v;
    if (pdb.spec.minAvailable != null) return Math.max(0, healthy - val(pdb.spec.minAvailable, true));
    if (pdb.spec.maxUnavailable != null) return Math.max(0, val(pdb.spec.maxUnavailable, false) - (n - healthy));
    return n;
  }
  E.pdbAllowed = pdbAllowed;
  E.k8sHooks.push(karpenter);

  // kubectl describe for the Karpenter kinds: spec, then status (conditions show Drifted, AMIsReady...)
  E.describeExt = E.describeExt || {};
  E.describeExt.NodeClaim = (W, c, o) => ["Spec:", E.yaml.dump(o.spec || {}, 2).replace(/\n$/, ""), "Status:", E.yaml.dump(o.status || {}, 2).replace(/\n$/, "")].join("\n");
  E.describeExt.EC2NodeClass = E.describeExt.NodeClaim;
  E.kpGetRow = (W, c, o, wide) => {
    const dr = (o.status.conditions || []).find(x => x.type === "Drifted");
    return [o.metadata.name, o._sim.type, o._sim.cap, o._sim.zone || "eu-west-1a", o.status.nodeName || "", o._sim.phase === "ready" ? "True" : "Unknown", E.age(W.now - o.metadata.creationTimestamp)]
      .concat(wide ? [o.status.imageID || "", o.status.providerID || "", o.metadata.labels["karpenter.sh/nodepool"], E.get(o, "spec.nodeClassRef.name") || "default", dr ? dr.status : ""] : []);
  };

  // aws fis / aws sqs for the game-day labs (wraps whatever aws command another plugin brings)
  function kpAwsFis(W, a) {
    const F = W.fis, op = a[2], { f } = E.flags(a.slice(3), ["experiment-template-id", "id", "output", "query", "region", "queue-url", "attribute-names", "queue-name-prefix"]);
    const out = (v) => JSON.stringify(v, null, 4), er = (m, code) => ({ err: true, code: code || 254, out: m });
    const arn = (k, id) => `arn:aws:fis:eu-west-1:111122223333:${k}/${id}`, role = "arn:aws:iam::111122223333:role/fis-gameday";
    const tplDoc = (t) => ({ id: t.id, arn: arn("experiment-template", t.id), description: t.description, targets: { SpotInstances: { resourceType: "aws:ec2:spot-instance", resourceTags: { "karpenter.sh/nodepool": t.nodepool || "default" }, filters: [{ path: "State.Name", values: ["running"] }], selectionMode: "COUNT(1)" } }, actions: { interrupt: { actionId: "aws:ec2:send-spot-instance-interruptions", parameters: { durationBeforeInterruption: "PT2M" }, targets: { SpotInstances: "SpotInstances" } } }, stopConditions: [{ source: "none" }], creationTime: "2026-12-01T10:12:44.218000+00:00", lastUpdateTime: "2026-12-01T10:12:44.218000+00:00", roleArn: role, tags: { Name: t.name } });
    const exDoc = (x) => { const st = { initiating: "Experiment is initiating.", running: "Experiment is running.", completed: "Experiment completed.", failed: x.reason || "Experiment failed." }; return { id: x.id, arn: arn("experiment", x.id), experimentTemplateId: x.tpl, roleArn: role, state: { status: x.status, reason: st[x.status] }, targets: { SpotInstances: { resourceType: "aws:ec2:spot-instance", resourceArns: x.instance ? [`arn:aws:ec2:eu-west-1:111122223333:instance/${x.instance}`] : [], selectionMode: "COUNT(1)" } }, actions: { interrupt: { actionId: "aws:ec2:send-spot-instance-interruptions", parameters: { durationBeforeInterruption: "PT2M" }, state: { status: x.status === "completed" ? "completed" : x.status === "failed" ? "failed" : x.status === "running" ? "running" : "pending", reason: x.status === "running" ? "Interruption notice sent; waiting for durationBeforeInterruption." : x.status === "completed" ? "Action was completed." : "Initial state" } } }, startTime: E.wall(W, x.at).toISOString().replace("Z", "+00:00"), endTime: x.end != null ? E.wall(W, x.end).toISOString().replace("Z", "+00:00") : undefined, tags: {} }; };
    if (op === "list-experiment-templates") return out({ experimentTemplates: F.templates.map(t => ({ id: t.id, arn: arn("experiment-template", t.id), description: t.description, creationTime: "2026-12-01T10:12:44.218000+00:00", lastUpdateTime: "2026-12-01T10:12:44.218000+00:00", tags: { Name: t.name } })) });
    if (op === "get-experiment-template") { const t = F.templates.find(x => x.id === f.id); return t ? out({ experimentTemplate: tplDoc(t) }) : er(`\nAn error occurred (ResourceNotFoundException) when calling the GetExperimentTemplate operation: Experiment template not found.`); }
    if (op === "start-experiment") {
      const id = f["experiment-template-id"]; if (!id || id === true) return er("usage: aws [options] <command> <subcommand> [<subcommand> ...] [parameters]\naws: error: the following arguments are required: --experiment-template-id", 252);
      const t = F.templates.find(x => x.id === id); if (!t) return er(`\nAn error occurred (ResourceNotFoundException) when calling the StartExperiment operation: Experiment template not found.`);
      const x = { id: "EXP" + E.hash("exp" + W.now + F.exps.length, 14).toUpperCase().replace(/[^A-Z0-9]/g, "Q").slice(0, 14).replace(/(.)(.)/g, (m, p, q) => p + q.toLowerCase()), tpl: id, at: W.now, status: "initiating" };
      F.exps.push(x); return out({ experiment: exDoc(x) });
    }
    if (op === "get-experiment") { const x = F.exps.find(e => e.id === f.id); return x ? out({ experiment: exDoc(x) }) : er(`\nAn error occurred (ResourceNotFoundException) when calling the GetExperiment operation: Experiment not found.`); }
    if (op === "list-experiments") return out({ experiments: F.exps.map(x => { const d = exDoc(x); return { id: d.id, arn: d.arn, experimentTemplateId: d.experimentTemplateId, state: d.state, creationTime: d.startTime, tags: {} }; }) });
    return er("usage: aws fis <command>\nThis lab simulates: list-experiment-templates, get-experiment-template --id <id>, start-experiment --experiment-template-id <id>, get-experiment --id <id>, list-experiments", 252);
  }
  function kpAwsSqs(W, a) {
    const c = W.clusters[W.fis.cluster], s = kpState(c), op = a[2], url = `https://sqs.eu-west-1.amazonaws.com/111122223333/${s.queueName || c.name}`;
    if (op === "list-queues") return JSON.stringify({ QueueUrls: [url] }, null, 4);
    if (op === "get-queue-attributes") return JSON.stringify({ Attributes: { ApproximateNumberOfMessages: String(s.queue.length), ApproximateNumberOfMessagesNotVisible: "0", MessageRetentionPeriod: "300", QueueArn: `arn:aws:sqs:eu-west-1:111122223333:${s.queueName || c.name}` } }, null, 4);
    return { err: true, code: 252, out: "usage: aws sqs <command>\nThis lab simulates: list-queues, get-queue-attributes --queue-url <url> --attribute-names All" };
  }
  E.inits.push(function () {
    if (E._kpAws) return; E._kpAws = true;
    const prev = E.cmds.aws;
    E.cmds.aws = function (a, ctx) {
      const W = ctx.W;
      if (W.fis && a[1] === "fis") return kpAwsFis(W, a);
      if (W.fis && a[1] === "sqs") return kpAwsSqs(W, a);
      return prev ? prev(a, ctx) : { err: true, code: 253, out: "\nUnable to locate credentials. You can configure credentials by running \"aws configure\"." };
    };
  });
  // task-check helpers: Q.karp
  E.queryExt.push(function (Q, W) {
    const cl = () => E.cluster(W) || Object.values(W.clusters || {})[0];
    const st = () => { const c = cl(); return c ? kpState(c) : { log: [], intr: [], waves: [], iceSeen: [], unavail: {}, ice: {} }; };
    Q.karp = {
      state: st,
      intr: (i) => st().intr[i],
      wave: () => { const w = st().waves; return w[w.length - 1]; },
      ice: () => st().iceSeen,
      logs: (re) => st().log.filter(l => re.test(l)),
      after: (t, re) => t != null && W.hist.some(h => h.at >= t && re.test(h.cmd)),
      allowed: (pool, reason) => { const c = cl(), np = c && E.find(c, "NodePool", pool || "default"); return np ? kpAllowed(c, np, reason || "Drifted", W) : null; },
      drifted: () => { const c = cl(); return c ? E.list(c, "NodeClaim").filter(nc => (nc.status.conditions || []).some(x => x.type === "Drifted")) : []; },
      nodeOf: (pod) => { const c = cl(); return c && pod && pod.spec.nodeName ? E.find(c, "Node", pod.spec.nodeName) : null; },
      fis: () => (W.fis || { exps: [] }).exps
    };
  });
  // teacher's notes for the Karpenter commands
  E.explain.unshift(function (argv) {
    const N = (key, en, he) => ({ key, en, he }), k = argv[0] === "kubectl" || argv[0] === "k", line = argv.join(" ");
    if (argv[0] === "aws" && argv[1] === "fis" && argv[2] === "start-experiment") return N("kp-fis", "AWS FIS sends the instance a real <b>spot interruption notice</b> (2 minutes). EC2 puts it on EventBridge, a rule drops it into Karpenter's <b>SQS interruption queue</b>, and Karpenter reacts within seconds. Without the queue (<code>settings.interruptionQueue</code>), Karpenter never hears about it and the node just vanishes.", "AWS FIS שולח ל-instance <b>התראת spot interruption</b> אמיתית (2 דקות). EC2 שם אותה ב-EventBridge, חוק מעביר אותה ל-<b>SQS interruption queue</b> של Karpenter, ו-Karpenter מגיב תוך שניות. בלי התור (<code>settings.interruptionQueue</code>) הוא לא שומע על זה, וה-node פשוט נעלם.");
    if (k && argv[1] === "logs" && /karpenter/.test(line)) return N("kp-logs", "Karpenter logs one JSON object per line. Filter by <b>message</b> (<code>disrupting node(s)</code>, <code>created nodeclaim</code>, <code>could not schedule pod</code>) and by <b>level</b> (<code>ERROR</code>). With jq: <code>... | jq -r 'select(.level==\"ERROR\") | .message'</code>.", "Karpenter כותב אובייקט JSON אחד בכל שורה. סנן לפי <b>message</b> (<code>disrupting node(s)</code>, <code>created nodeclaim</code>, <code>could not schedule pod</code>) ולפי <b>level</b> (<code>ERROR</code>). עם jq: <code>... | jq -r 'select(.level==\"ERROR\") | .message'</code>.");
    if (k && argv[1] === "get" && /^nodeclaims?$/.test(argv[2] || "") && /wide/.test(line)) return N("kp-wide", "<b>-o wide</b> adds IMAGEID, the instance ID, the NodePool, the NodeClass and <b>DRIFTED</b>. A NodeClaim marked Drifted no longer matches its NodePool or EC2NodeClass; Karpenter will replace it as fast as the disruption budget allows.", "<b>-o wide</b> מוסיף IMAGEID, את ה-instance ID, את ה-NodePool, את ה-NodeClass ואת <b>DRIFTED</b>. NodeClaim שמסומן Drifted כבר לא תואם ל-NodePool או ל-EC2NodeClass שלו; Karpenter יחליף אותו כמה שה-disruption budget מרשה.");
  });

  // ---------------- NetworkPolicy ----------------
  function peerOK(c, peer, fromPod, toNs) {
    if (peer.ipBlock) return false;
    const nsSel = peer.namespaceSelector, podSel = peer.podSelector;
    if (!fromPod) return false;
    const fromNsObj = E.find(c, "Namespace", fromPod.metadata.namespace);
    const nsLabels = Object.assign({ "kubernetes.io/metadata.name": fromPod.metadata.namespace }, (fromNsObj && fromNsObj.metadata.labels) || {});
    const nsOK = nsSel ? E.labelsMatch(nsLabels, nsSel.matchLabels || {}) : fromPod.metadata.namespace === toNs;
    const podOK = podSel ? E.labelsMatch(fromPod.metadata.labels, podSel.matchLabels || {}) : true;
    return nsOK && podOK;
  }
  E.netAllowed = function (c, fromPod, toPod, port) {
    // ingress on the destination
    const ing = E.list(c, "NetworkPolicy", toPod.metadata.namespace).filter(np => E.labelsMatch(toPod.metadata.labels, E.get(np, "spec.podSelector.matchLabels") || {}) && (np.spec.policyTypes || ["Ingress"]).includes("Ingress"));
    if (ing.length && !ing.some(np => (np.spec.ingress || []).some(r => (!r.from || !r.from.length || r.from.some(pe => peerOK(c, pe, fromPod, toPod.metadata.namespace))) && (!r.ports || r.ports.some(pp => +pp.port === port || targetPortOf(toPod, pp.port) === port))))) return false;
    if (fromPod) {
      const eg = E.list(c, "NetworkPolicy", fromPod.metadata.namespace).filter(np => E.labelsMatch(fromPod.metadata.labels, E.get(np, "spec.podSelector.matchLabels") || {}) && (np.spec.policyTypes || []).includes("Egress"));
      if (eg.length && !eg.some(np => (np.spec.egress || []).some(r => (!r.to || !r.to.length || r.to.some(pe => peerOK(c, pe, toPod, fromPod.metadata.namespace))) && (!r.ports || r.ports.some(pp => +pp.port === port))))) return false;
    }
    return true;
  };
  E.dnsAllowed = function (c, fromPod) {
    if (!fromPod) return true;
    const eg = E.list(c, "NetworkPolicy", fromPod.metadata.namespace).filter(np => E.labelsMatch(fromPod.metadata.labels, E.get(np, "spec.podSelector.matchLabels") || {}) && (np.spec.policyTypes || []).includes("Egress"));
    return !eg.length || eg.some(np => (np.spec.egress || []).some(r => (r.ports || []).some(pp => +pp.port === 53) && (!r.to || !r.to.length || r.to.some(pe => pe.namespaceSelector))));
  };

  // ---------------- cluster DNS and connections ----------------
  function svcByName(c, name, ns) {
    const parts = name.replace(/\.$/, "").split(".");
    if (parts.length >= 2 && parts.slice(2).join(".").match(/^(svc(\.cluster\.local)?)?$/)) { const s = E.find(c, "Service", parts[0], parts[1]); if (s) return s; }
    if (parts.length === 1) return E.find(c, "Service", parts[0], ns);
    return null;
  }
  E.dns.push(function (W, from, name) {
    if (from.kind !== "pod") return;
    const c = W.clusters[from.cluster]; const p = from.pod;
    if (!E.dnsAllowed(c, p)) return { err: "timeout", server: "10.96.0.10" };
    const s = svcByName(c, name, p.metadata.namespace);
    if (s) return { ip: s.spec.clusterIP, fqdn: `${s.metadata.name}.${s.metadata.namespace}.svc.cluster.local`, server: "10.96.0.10", ttl: 30 };
    if (/\.(svc|cluster\.local)$/.test(name) || !name.includes(".")) return { err: "NXDOMAIN", server: "10.96.0.10" };
    const ext = (W.internet || {})[name]; if (ext) return { ip: ext.ip, server: "10.96.0.10" };
    return { err: "NXDOMAIN", server: "10.96.0.10" };
  });
  E.podServe = function (W, c, pod, port, req, fromPod) {
    if (!podReady(pod) && !(pod.status.phase === "Running")) return { err: "refused" };
    const ct = pod.spec.containers.find(ct2 => { const pr = E.imageProfile(W, ct2.image) || {}; const env = (pod._sim.env || [])[pod.spec.containers.indexOf(ct2)] || {}; return (env.PORT ? +env.PORT : pr.port) === port; });
    if (!ct) return { err: "refused", ip: pod.status.podIP };
    if (!E.netAllowed(c, fromPod, pod, port)) return { err: "timeout", ip: pod.status.podIP };
    const i = pod.spec.containers.indexOf(ct), prof = E.imageProfile(W, ct.image) || {}, env = Object.assign({ VERSION: prof.tag, HOSTNAME: pod.metadata.name }, (pod._sim.env || [])[i] || {});
    if (prof.tcp) return { status: 200, body: "", ip: pod.status.podIP };
    if (prof.serve) { const r = prof.serve(req, env, E.podFiles(W, c, pod, ct)); if (r) return Object.assign({ ip: pod.status.podIP }, r); }
    const body = (prof.paths || {})[req.path || "/"];
    if (body == null) return { status: 404, body: "404 page not found", ip: pod.status.podIP };
    return { status: 200, body: subst(typeof body === "function" ? body(env) : body, env), ip: pod.status.podIP, headers: { "content-type": body[0] === "{" ? "application/json; charset=utf-8" : "text/html" } };
  };
  E.conns.push(function (W, from, host, port, req) {
    if (from.kind !== "pod") return;
    const c = W.clusters[from.cluster], fp = from.pod;
    const r = E.resolve(W, from, host); if (r.err) return r.err === "timeout" ? { err: "dns" } : { err: "dns" };
    const svc = E.list(c, "Service").find(s => s.spec.clusterIP === r.ip);
    if (svc) {
      const sp = (svc.spec.ports || []).find(x => x.port === port);
      if (!sp) return { err: "timeout", ip: r.ip };
      const eps = E.endpoints(W, c, svc).filter(e => e.svcPort === port);
      if (!eps.length) return { err: "refused", ip: r.ip };
      const ep = eps[Math.floor(W.rand() * eps.length)];
      return E.podServe(W, c, ep.pod, ep.port, req, fp);
    }
    const pod = E.list(c, "Pod").find(p => p.status.podIP === r.ip);
    if (pod) return E.podServe(W, c, pod, port, req, fp);
    const ext = Object.values(W.internet || {}).find(x => x.ip === r.ip);
    if (ext) { if (fp && !egressExternalOK(c, fp)) return { err: "timeout", ip: r.ip }; return Object.assign({ ip: r.ip }, ext.serve ? ext.serve(req) : { status: 200, body: ext.body || "ok" }); }
  });
  function egressExternalOK(c, fp) { const eg = E.list(c, "NetworkPolicy", fp.metadata.namespace).filter(np => E.labelsMatch(fp.metadata.labels, E.get(np, "spec.podSelector.matchLabels") || {}) && (np.spec.policyTypes || []).includes("Egress")); return !eg.length || eg.some(np => (np.spec.egress || []).some(r => (r.to || []).some(pe => pe.ipBlock))); }
  // port-forward and LoadBalancer: reach the cluster from the laptop
  E.inits.push(W => { W.forwards = []; });
  E.conns.push(function (W, from, host, port, req) {
    if (from.kind !== "host") return;
    if (/^(localhost|127\.0\.0\.1)$/.test(host)) {
      const fw = W.forwards.find(f => f.local === port && f.host === from.host); if (!fw) return;
      const c = W.clusters[fw.cluster];
      if (fw.pod) { const p = E.find(c, "Pod", fw.pod, fw.ns); if (!p) return { err: "reset" }; return E.podServe(W, c, p, fw.remote, req, null); }
      const svc = E.find(c, "Service", fw.svc, fw.ns); if (!svc) return { err: "reset" };
      const sp = (svc.spec.ports || []).find(x => x.port === fw.remote) || {}; const eps = E.endpoints(W, c, svc).filter(e => e.svcPort === fw.remote);
      if (!eps.length) return { err: "reset" };
      return E.podServe(W, c, eps[0].pod, eps[0].port, req, null);
    }
    for (const c of Object.values(W.clusters)) {
      const svc = E.list(c, "Service").find(s => (E.get(s, "status.loadBalancer.ingress") || []).some(x => x.hostname === host || x.ip === host));
      if (svc) { const sp = (svc.spec.ports || []).find(x => x.port === port); if (!sp) return { err: "timeout" }; const eps = E.endpoints(W, c, svc).filter(e => e.svcPort === port); if (!eps.length) return { status: 503, body: "" }; return E.podServe(W, c, eps[0].pod, eps[0].port, req, null); }
    }
  });
  E.dns.push(function (W, from, name) {
    if (from.kind !== "host") return;
    for (const c of Object.values(W.clusters)) for (const s of E.list(c, "Service")) for (const x of (E.get(s, "status.loadBalancer.ingress") || [])) if (x.hostname === name) return { ip: "52.16." + (E.hash(name, 2).charCodeAt(0) % 200) + ".7" };
  });

  // ---------------- kubectl ----------------
  const TV = ["n", "namespace", "o", "output", "l", "selector", "f", "filename", "image", "replicas", "port", "target-port", "type", "name", "c", "container", "tail", "since", "from-literal", "from-file", "from-env-file", "to-revision", "p", "patch", "context", "cluster", "user", "sort-by", "field-selector", "env", "restart", "overrides", "grace-period", "timeout", "for", "request-timeout", "protocol", "cpu-percent", "min", "max", "docker-server", "docker-username", "docker-password", "type", "kustomize", "k", "labels", "command", "dry-run", "show-kind", "subresource", "selector", "address", "key", "cert", "values", "raw", "as", "as-group", "serviceaccount", "clusterrole", "role", "verb", "resource", "resource-name", "hard", "group", "duration", "types", "tcp", "L", "label-columns"];
  const err = (msg) => ({ err: true, out: msg });
  function nsFlag(W, f) { return f.$one("n", "namespace") || E.nsOf(W); }
  function kubeReach(W) {
    const c = E.cluster(W);
    if (!c) return err("error: current-context is not set\nerror: no context exists with the name: \"\"");
    if (!c.reachable) return err(`E1218 09:00:31.412  memcache.go:265] couldn't get current server API group list: Get "${c.server}/api?timeout=32s": dial tcp: lookup ${c.server.replace(/^https:\/\/|:\d+$/g, "")}: no such host\nUnable to connect to the server: dial tcp: lookup ${c.server.replace(/^https:\/\/|:\d+$/g, "")}: no such host`);
    return null;
  }
  // "deploy/web", "deploy web", "pods" -> {kind, name}
  function target(args) {
    if (!args.length) return null;
    if (args[0].includes("/")) { const [k, n] = args[0].split("/"); return { d: E.kindOf(k), name: n, rest: args.slice(1) }; }
    const d = E.kindOf(args[0].split(",")[0]); return { d, name: args[1], rest: args.slice(2), multi: args[0].includes(",") ? args[0].split(",").map(E.kindOf) : null };
  }
  function nf(d, name) { return err(`Error from server (NotFound): ${d.plural}${d.api.includes("/") && !d.api.startsWith("apps/") && d.api !== "v1" ? "." + d.api.split("/")[0] : d.api.startsWith("apps/") ? ".apps" : ""} "${name}" not found`); }
  E.nf = nf;
  // get: one table per kind, like kubectl
  function rowsFor(W, c, d, objs, wide, showNs, showLabels) {
    const age = (o) => E.age(W.now - o.metadata.creationTimestamp);
    const nsCol = (o) => showNs ? [o.metadata.namespace] : [];
    const nsH = showNs ? ["NAMESPACE"] : [];
    let head, rows;
    switch (d.kind) {
      case "Pod":
        head = nsH.concat(["NAME", "READY", "STATUS", "RESTARTS", "AGE"]).concat(wide ? ["IP", "NODE", "NOMINATED NODE", "READINESS GATES"] : []);
        rows = objs.map(p => { const rc = E.restarts(p); const last = p.status.containerStatuses.map(s => s.lastState && s.lastState.terminated && s.lastState.terminated.finishedAt).filter(Boolean)[0]; return nsCol(p).concat([p.metadata.name, E.podReadyStr(p), E.podStatus(p), rc ? `${rc}${last ? ` (${E.age(W.now - (Date.parse(last) - W.startWall) / 1000)} ago)` : ""}` : "0", age(p)]).concat(wide ? [p.status.podIP || "<none>", p.spec.nodeName || "<none>", p._sim.nominated ? "<none>" : "<none>", "<none>"] : []); });
        break;
      case "Deployment":
        head = nsH.concat(["NAME", "READY", "UP-TO-DATE", "AVAILABLE", "AGE"]).concat(wide ? ["CONTAINERS", "IMAGES", "SELECTOR"] : []);
        rows = objs.map(o => { const s = o.status || {}; return nsCol(o).concat([o.metadata.name, `${s.readyReplicas || 0}/${o.spec.replicas}`, s.updatedReplicas || 0, s.availableReplicas || 0, age(o)]).concat(wide ? [o.spec.template.spec.containers.map(x => x.name).join(","), o.spec.template.spec.containers.map(x => x.image).join(","), Object.entries(o.spec.selector.matchLabels).map(([k, v]) => k + "=" + v).join(",")] : []); });
        break;
      case "ReplicaSet":
        head = nsH.concat(["NAME", "DESIRED", "CURRENT", "READY", "AGE"]).concat(wide ? ["CONTAINERS", "IMAGES"] : []);
        rows = objs.map(o => nsCol(o).concat([o.metadata.name, o.spec.replicas, (o.status || {}).replicas || 0, (o.status || {}).readyReplicas || 0, age(o)]).concat(wide ? [o.spec.template.spec.containers.map(x => x.name).join(","), o.spec.template.spec.containers.map(x => x.image).join(",")] : []));
        break;
      case "DaemonSet":
        head = nsH.concat(["NAME", "DESIRED", "CURRENT", "READY", "UP-TO-DATE", "AVAILABLE", "NODE SELECTOR", "AGE"]);
        rows = objs.map(o => { const s = o.status || {}; return nsCol(o).concat([o.metadata.name, s.desiredNumberScheduled || 0, s.currentNumberScheduled || 0, s.numberReady || 0, s.currentNumberScheduled || 0, s.numberReady || 0, o.spec.template.spec.nodeSelector ? Object.entries(o.spec.template.spec.nodeSelector).map(([k, v]) => k + "=" + v).join(",") : "<none>", age(o)]); });
        break;
      case "Service":
        head = nsH.concat(["NAME", "TYPE", "CLUSTER-IP", "EXTERNAL-IP", "PORT(S)", "AGE"]).concat(wide ? ["SELECTOR"] : []);
        rows = objs.map(o => nsCol(o).concat([o.metadata.name, o.spec.type, o.spec.clusterIP, o.spec.type === "LoadBalancer" ? ((E.get(o, "status.loadBalancer.ingress") || [])[0] || {}).hostname || "<pending>" : "<none>", (o.spec.ports || []).map(p => `${p.port}${p.nodePort ? ":" + p.nodePort : ""}/${p.protocol || "TCP"}`).join(","), age(o)]).concat(wide ? [o.spec.selector ? Object.entries(o.spec.selector).map(([k, v]) => k + "=" + v).join(",") : "<none>"] : []));
        break;
      case "Endpoints":
        head = nsH.concat(["NAME", "ENDPOINTS", "AGE"]);
        rows = objs.map(o => { const eps = E.endpoints(W, c, o).map(e => `${e.ip}:${e.port}`); return nsCol(o).concat([o.metadata.name, eps.length ? eps.slice(0, 3).join(",") + (eps.length > 3 ? ` + ${eps.length - 3} more...` : "") : "<none>", age(o)]); });
        break;
      case "ConfigMap": head = nsH.concat(["NAME", "DATA", "AGE"]); rows = objs.map(o => nsCol(o).concat([o.metadata.name, Object.keys(o.data || {}).length, age(o)])); break;
      case "Secret": head = nsH.concat(["NAME", "TYPE", "DATA", "AGE"]); rows = objs.map(o => nsCol(o).concat([o.metadata.name, o.type || "Opaque", Object.keys(o.data || {}).length, age(o)])); break;
      case "Namespace": head = ["NAME", "STATUS", "AGE"]; rows = objs.map(o => [o.metadata.name, "Active", age(o)]); break;
      case "Node":
        head = ["NAME", "STATUS", "ROLES", "AGE", "VERSION"].concat(wide ? ["INTERNAL-IP", "OS-IMAGE"] : []);
        rows = objs.map(o => [o.metadata.name, (E.nodeReady(o) ? "Ready" : "NotReady") + (o.spec.unschedulable ? ",SchedulingDisabled" : ""), "<none>", age(o), o.status.nodeInfo.kubeletVersion].concat(wide ? [o.status.addresses[0].address, "Amazon Linux 2023.6.20241212"] : []));
        break;
      case "PodDisruptionBudget": head = nsH.concat(["NAME", "MIN AVAILABLE", "MAX UNAVAILABLE", "ALLOWED DISRUPTIONS", "AGE"]); rows = objs.map(o => nsCol(o).concat([o.metadata.name, o.spec.minAvailable != null ? o.spec.minAvailable : "N/A", o.spec.maxUnavailable != null ? o.spec.maxUnavailable : "N/A", pdbAllowed(c, o), age(o)])); break;
      case "NetworkPolicy": head = nsH.concat(["NAME", "POD-SELECTOR", "AGE"]); rows = objs.map(o => nsCol(o).concat([o.metadata.name, Object.entries(E.get(o, "spec.podSelector.matchLabels") || {}).map(([k, v]) => k + "=" + v).join(",") || "<none>", age(o)])); break;
      case "NodePool":
        head = ["NAME", "NODECLASS", "NODES", "READY", "AGE"];
        rows = objs.map(o => [o.metadata.name, E.get(o, "spec.template.spec.nodeClassRef.name") || "default", E.list(c, "Node").filter(n => n.metadata.labels["karpenter.sh/nodepool"] === o.metadata.name).length, E.get(o, "spec.template.spec.nodeClassRef.name") && !E.find(c, "EC2NodeClass", E.get(o, "spec.template.spec.nodeClassRef.name")) ? "False" : "True", age(o)]);
        break;
      case "NodeClaim":
        head = ["NAME", "TYPE", "CAPACITY", "ZONE", "NODE", "READY", "AGE"].concat(wide ? ["IMAGEID", "ID", "NODEPOOL", "NODECLASS", "DRIFTED"] : []);
        rows = objs.map(o => E.kpGetRow(W, c, o, wide));
        break;
      case "EC2NodeClass": head = ["NAME", "READY", "AGE"]; rows = objs.map(o => [o.metadata.name, ((E.get(o, "status.conditions") || []).find(x => x.type === "Ready") || { status: "True" }).status, age(o)]); break;
      case "Event": return eventsTable(W, objs, showNs);
      default:
        if (d.kind === "Application" && E.argoRow) { head = nsH.concat(["NAME", "SYNC STATUS", "HEALTH STATUS"]); rows = objs.map(o => nsCol(o).concat(E.argoRow(W, c, o))); break; }
        head = nsH.concat(["NAME", "AGE"]); rows = objs.map(o => nsCol(o).concat([o.metadata.name, age(o)]));
    }
    if (showLabels) { head = head.concat(["LABELS"]); rows = rows.map((r, i) => r.concat([Object.entries(objs[i].metadata.labels || {}).map(([k, v]) => k + "=" + v).join(",") || "<none>"])); }
    if (E._lcols) { head = head.concat(E._lcols.map(k => k.split("/").pop().toUpperCase())); rows = rows.map((r, i) => r.concat(E._lcols.map(k => (objs[i].metadata.labels || {})[k] || ""))); }
    return E.table(head, rows);
  }
  function eventsTable(W, evs, showNs) {
    return E.table((showNs ? ["NAMESPACE"] : []).concat(["LAST SEEN", "TYPE", "REASON", "OBJECT", "MESSAGE"]), evs.map(e => (showNs ? [e.ns] : []).concat([E.age(W.now - e.last), e.type, e.reason, e.obj, e.msg])));
  }
  function evsFor(c, o) { return c.events.filter(e => e.kind === o.kind && e.name === o.metadata.name && e.ns === (o.metadata.namespace || "default")); }
  E.evsFor = evsFor;
  function asYaml(W, o) {
    const x = E.clone(o); delete x._sim;
    if (x.metadata) { x.metadata.creationTimestamp = E.iso(W, o.metadata.creationTimestamp); if (x.metadata.deletionTimestamp != null) x.metadata.deletionTimestamp = E.iso(W, o.metadata.deletionTimestamp); }
    if (x.kind === "Pod" && x.status) x.status.containerStatuses = (x.status.containerStatuses || []).map(s => { const y = Object.assign({}, s); if (y.state && y.state.running) y.state = { running: { startedAt: y.state.running.startedAt } }; return y; });
    return x;
  }
  E.asYaml = asYaml;
  // ---------------- JSONPath, the way kubectl reads it ----------------
  // template: text and {expressions}: {.a.b}, {.items[*].metadata.name}, {.items[0]}, {.list[-1:]}, {..name},
  // {.conditions[?(@.type=="Ready")].status}, {.labels.app\.kubernetes\.io/name}, {.labels['app.kubernetes.io/name']},
  // {range .items[*]}...{end}, {"\n"} / {"\t"} literals
  function jpSteps(path) {
    const st = []; let i = 0; path = String(path).trim();
    if (path[0] === "$" || path[0] === "@") i = 1;
    const name = () => { let n = ""; while (i < path.length && !/[.\[\]\s]/.test(path[i])) { if (path[i] === "\\" && i + 1 < path.length) { n += path[i + 1]; i += 2; continue; } n += path[i++]; } return n; };
    const bracket = () => { let d = 0, q = null, j = i; for (; j < path.length; j++) { const ch = path[j]; if (q) { if (ch === q) q = null; continue; } if (ch === "'" || ch === '"') q = ch; else if (ch === "[" || ch === "(") d++; else if (ch === "]" || ch === ")") { d--; if (d === 0 && ch === "]") break; } } const inner = path.slice(i + 1, j); i = j + 1; return inner.trim(); };
    while (i < path.length) {
      if (path.startsWith("..", i)) { i += 2; if (path[i] === "*") { i++; st.push({ rec: "*" }); } else st.push({ rec: name() }); continue; }
      if (path[i] === ".") { i++; if (path[i] === "*") { i++; st.push({ wild: 1 }); } else if (path[i] === "[") continue; else { const n = name(); if (n) st.push({ field: n }); } continue; }
      if (path[i] === "[") {
        const inner = bracket(); let m;
        if (inner === "*") st.push({ wild: 1 });
        else if (/^\?\(/.test(inner)) st.push({ filter: inner.replace(/^\?\(/, "").replace(/\)$/, "") });
        else if (/^['"]/.test(inner)) st.push({ fields: inner.split(/\s*,\s*/).map(x => x.replace(/^['"]|['"]$/g, "")) });
        else if ((m = inner.match(/^(-?\d*)\s*:\s*(-?\d*)$/))) st.push({ slice: [m[1] === "" ? null : +m[1], m[2] === "" ? null : +m[2]] });
        else if (/^-?\d+(\s*,\s*-?\d+)*$/.test(inner)) st.push({ idx: inner.split(/\s*,\s*/).map(Number) });
        else st.push({ fields: [inner] });
        continue;
      }
      if (/\s/.test(path[i])) { i++; continue; }
      const n = name(); if (n) st.push({ field: n }); else i++;
    }
    return st;
  }
  function jpFilter(el, expr) {
    const m = String(expr).trim().match(/^(@[^<>=!]*?)\s*(==|!=|<=|>=|<|>)\s*(.+)$/);
    if (!m) { const v = jpEval(el, String(expr).trim()); return v.length > 0 && v[0] !== false && v[0] != null; }
    const left = jpEval(el, m[1]); if (!left.length) return false;
    let r = m[3].trim(); r = /^['"].*['"]$/.test(r) ? r.slice(1, -1) : r === "true" ? true : r === "false" ? false : isNaN(+r) ? r : +r;
    const l = left[0];
    switch (m[2]) { case "==": return String(l) === String(r); case "!=": return String(l) !== String(r); case "<": return +l < +r; case ">": return +l > +r; case "<=": return +l <= +r; case ">=": return +l >= +r; }
    return false;
  }
  function jpEval(root, path) {
    let cur = [root];
    const kids = (v) => Array.isArray(v) ? v : v && typeof v === "object" ? Object.values(v) : [];
    for (const s of jpSteps(path)) {
      const nx = [];
      cur.forEach(v => {
        if (v == null) return;
        if (s.field != null) { if (typeof v === "object" && !Array.isArray(v) && Object.prototype.hasOwnProperty.call(v, s.field)) nx.push(v[s.field]); }
        else if (s.fields) s.fields.forEach(f => { if (v && typeof v === "object" && Object.prototype.hasOwnProperty.call(v, f)) nx.push(v[f]); });
        else if (s.wild) nx.push(...kids(v));
        else if (s.idx) { if (Array.isArray(v)) s.idx.forEach(k => { const j = k < 0 ? v.length + k : k; if (j >= 0 && j < v.length) nx.push(v[j]); }); }
        else if (s.slice) { if (Array.isArray(v)) { let [a, b] = s.slice; a = a == null ? 0 : a < 0 ? Math.max(0, v.length + a) : a; b = b == null ? v.length : b < 0 ? v.length + b : b; nx.push(...v.slice(a, b)); } }
        else if (s.filter) { (Array.isArray(v) ? v : [v]).forEach(el => { if (jpFilter(el, s.filter)) nx.push(el); }); }
        else if (s.rec != null) { const walk = (x) => { if (x == null || typeof x !== "object") return; if (s.rec === "*") nx.push(...kids(x)); else if (!Array.isArray(x) && Object.prototype.hasOwnProperty.call(x, s.rec)) nx.push(x[s.rec]); kids(x).forEach(walk); }; walk(v); }
      });
      cur = nx;
    }
    return cur;
  }
  E.jpEval = jpEval;
  const jpFmt = (v) => v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  function jpParse(tpl) {
    const root = { body: [] }, stack = [root]; let i = 0, text = "";
    const flush = () => { if (text) stack[stack.length - 1].body.push({ text }); text = ""; };
    while (i < tpl.length) {
      if (tpl[i] !== "{") { text += tpl[i++]; continue; }
      let d = 0, q = null, j = i;
      for (; j < tpl.length; j++) { const ch = tpl[j]; if (q) { if (ch === "\\") { j++; continue; } if (ch === q) q = null; continue; } if (ch === '"' || ch === "'") q = ch; else if (ch === "{") d++; else if (ch === "}") { d--; if (!d) break; } }
      if (j >= tpl.length) throw new Error(`unclosed action`);
      flush(); const inner = tpl.slice(i + 1, j).trim(); i = j + 1;
      if (/^range\s/.test(inner)) { const n = { range: inner.slice(6).trim(), body: [] }; stack[stack.length - 1].body.push(n); stack.push(n); }
      else if (inner === "end") { if (stack.length < 2) throw new Error("not in range, nothing to end"); stack.pop(); }
      else if (/^".*"$/.test(inner) || /^'.*'$/.test(inner)) stack[stack.length - 1].body.push({ text: inner.slice(1, -1).replace(/\\n/g, "\n").replace(/\\t/g, "\t").replace(/\\"/g, '"') });
      else stack[stack.length - 1].body.push({ expr: inner });
    }
    flush(); if (stack.length > 1) throw new Error("unexpected EOF: range without end");
    return root.body;
  }
  function jpRender(nodes, obj) {
    return nodes.map(n => {
      if (n.text != null) return n.text;
      if (n.range != null) { let items = jpEval(obj, n.range); if (items.length === 1 && Array.isArray(items[0])) items = items[0]; return items.map(it => jpRender(n.body, it)).join(""); }
      return jpEval(obj, n.expr).map(jpFmt).join(" ");
    }).join("");
  }
  // kubectl -o jsonpath='{...}'  (also accepts a bare path, the way custom-columns writes it)
  function jp(obj, expr) {
    expr = String(expr); if (!expr.includes("{")) expr = "{" + expr + "}";
    return jpRender(jpParse(expr), obj);
  }
  E.jp = jp;

  function describePod(W, c, p) {
    const L = [];
    L.push(`Name:             ${p.metadata.name}`, `Namespace:        ${p.metadata.namespace}`, `Priority:         0`, `Service Account:  default`, `Node:             ${p.spec.nodeName ? p.spec.nodeName + "/" + (p.status.hostIP || "10.0.1.10") : "<none>"}`);
    L.push(`Start Time:       ${p.status.startTime ? E.wall(W, (Date.parse(p.status.startTime) - W.startWall) / 1000).toUTCString() : "<unset>"}`);
    L.push(`Labels:           ${Object.entries(p.metadata.labels || {}).map(([k, v]) => k + "=" + v).join("\n                  ") || "<none>"}`);
    L.push(`Annotations:      ${Object.entries(p.metadata.annotations || {}).map(([k, v]) => k + ": " + v).join("\n                  ") || "<none>"}`);
    L.push(`Status:           ${p.metadata.deletionTimestamp ? "Terminating" : p.status.phase}`, `IP:               ${p.status.podIP || ""}`);
    const own = ownerOf(p); L.push(`Controlled By:    ${own ? own.kind + "/" + own.name : "<none>"}`);
    L.push("Containers:");
    p.spec.containers.forEach((ct, i) => {
      const st = p.status.containerStatuses[i];
      L.push(`  ${ct.name}:`, `    Image:          ${ct.image}`, `    Port:           ${(ct.ports || []).map(x => x.containerPort + "/TCP").join(", ") || "<none>"}`);
      if (st.state.running) L.push(`    State:          Running`, `      Started:      ${E.wall(W, st.state.running.at).toUTCString()}`);
      else if (st.state.waiting) { L.push(`    State:          Waiting`, `      Reason:       ${st.state.waiting.reason}`); if (st.state.waiting.reason !== "ContainerCreating" && st.state.waiting.reason !== "CrashLoopBackOff" && st.state.waiting.message) L.push(`      Message:      ${st.state.waiting.message}`); }
      else if (st.state.terminated) L.push(`    State:          Terminated`, `      Reason:       ${st.state.terminated.reason}`, `      Exit Code:    ${st.state.terminated.exitCode}`);
      if (st.lastState && st.lastState.terminated) { const lt = st.lastState.terminated; L.push(`    Last State:     Terminated`, `      Reason:       ${lt.reason}`, `      Exit Code:    ${lt.exitCode}`, `      Started:      ${new Date(Date.parse(lt.startedAt)).toUTCString()}`, `      Finished:     ${new Date(Date.parse(lt.finishedAt)).toUTCString()}`); }
      L.push(`    Ready:          ${st.ready ? "True" : "False"}`, `    Restart Count:  ${st.restartCount}`);
      const r = ct.resources || {};
      if (r.limits) L.push("    Limits:", ...Object.entries(r.limits).map(([k, v]) => `      ${k}:     ${v}`));
      if (r.requests) L.push("    Requests:", ...Object.entries(r.requests).map(([k, v]) => `      ${k}:     ${v}`));
      const pr = (x, n) => { if (!x) return; const h = x.httpGet ? `http-get http://:${x.httpGet.port}${x.httpGet.path || "/"}` : x.tcpSocket ? `tcp-socket :${x.tcpSocket.port}` : "exec"; L.push(`    ${n}:${" ".repeat(Math.max(1, 15 - n.length))}${h} delay=${x.initialDelaySeconds || 0}s timeout=${x.timeoutSeconds || 1}s period=${x.periodSeconds || 10}s #success=1 #failure=${x.failureThreshold || 3}`); };
      pr(ct.livenessProbe, "Liveness"); pr(ct.readinessProbe, "Readiness");
      const envs = (ct.env || []).map(e => `      ${e.name}:  ${e.value != null ? e.value : e.valueFrom.configMapKeyRef ? `<set to the key '${e.valueFrom.configMapKeyRef.key}' of config map '${e.valueFrom.configMapKeyRef.name}'>${e.valueFrom.configMapKeyRef.optional ? "  Optional: true" : "  Optional: false"}` : e.valueFrom.secretKeyRef ? `<set to the key '${e.valueFrom.secretKeyRef.key}' in secret '${e.valueFrom.secretKeyRef.name}'>  Optional: false` : "<set from field>"}`);
      const ef = (ct.envFrom || []).map(x => x.configMapRef ? `      ${x.configMapRef.name}  ConfigMap  Optional: ${!!x.configMapRef.optional}` : `      ${x.secretRef.name}  Secret  Optional: ${!!x.secretRef.optional}`);
      if (ef.length) L.push("    Environment Variables from:", ...ef);
      L.push("    Environment:" + (envs.length ? "" : "    <none>"), ...envs);
      L.push("    Mounts:" + ((ct.volumeMounts || []).length ? "" : "         <none>"), ...(ct.volumeMounts || []).map(m => `      ${m.mountPath} from ${m.name} (ro)`));
    });
    L.push("Conditions:", "  Type              Status", ...["PodScheduled", "Initialized", "ContainersReady", "Ready"].map(tp => { const sch = !!p.spec.nodeName; const v = tp === "PodScheduled" ? sch : tp === "Initialized" ? sch : podReady(p); return `  ${E.pad(tp, 18)}${v ? "True" : "False"}`; }));
    if ((p.spec.volumes || []).length) { L.push("Volumes:"); p.spec.volumes.forEach(v => L.push(`  ${v.name}:`, `    Type:      ${v.configMap ? "ConfigMap (a volume populated by a ConfigMap)" : v.secret ? "Secret (a volume populated by a Secret)" : "EmptyDir (a temporary directory that shares a pod's lifetime)"}`, `    Name:      ${v.configMap ? v.configMap.name : v.secret ? v.secret.secretName : ""}`)); }
    L.push(`QoS Class:                   ${p.status.qosClass}`, `Node-Selectors:              ${p.spec.nodeSelector ? Object.entries(p.spec.nodeSelector).map(([k, v]) => k + "=" + v).join(",") : "<none>"}`);
    L.push(`Tolerations:                 ${(p.spec.tolerations || []).map(t => `${t.key || ""}${t.operator === "Exists" ? "" : "=" + t.value}:${t.effect || ""}`).concat(["node.kubernetes.io/not-ready:NoExecute op=Exists for 300s", "node.kubernetes.io/unreachable:NoExecute op=Exists for 300s"]).join("\n                             ")}`);
    L.push(...eventsBlock(W, evsFor(c, p)));
    return L.join("\n");
  }
  function eventsBlock(W, evs) {
    if (!evs.length) return ["Events:                      <none>"];
    return ["Events:", E.table(["  Type", "Reason", "Age", "From", "Message"], [["  ----", "------", "----", "----", "-------"]].concat(evs.slice(-12).map(e => ["  " + e.type, e.reason, e.count > 1 ? `${E.age(W.now - e.last)} (x${e.count} over ${E.age(W.now - e.first)})` : E.age(W.now - e.first), e.from, e.msg])))];
  }
  function describe(W, c, o) {
    if (o.kind === "Pod") return describePod(W, c, o);
    const L = [`Name:         ${o.metadata.name}`];
    if (o.metadata.namespace) L.push(`Namespace:    ${o.metadata.namespace}`);
    L.push(`Labels:       ${Object.entries(o.metadata.labels || {}).map(([k, v]) => k + "=" + v).join("\n              ") || "<none>"}`, `Annotations:  ${Object.entries(o.metadata.annotations || {}).map(([k, v]) => k + ": " + v).join("\n              ") || "<none>"}`);
    if (o.kind === "Deployment") {
      const s = o.status || {};
      L.push(`Selector:               ${Object.entries(o.spec.selector.matchLabels).map(([k, v]) => k + "=" + v).join(",")}`, `Replicas:               ${o.spec.replicas} desired | ${s.updatedReplicas || 0} updated | ${s.replicas || 0} total | ${s.availableReplicas || 0} available | ${s.unavailableReplicas || 0} unavailable`, `StrategyType:           ${(o.spec.strategy || {}).type || "RollingUpdate"}`);
      L.push("Pod Template:", "  Containers:", ...o.spec.template.spec.containers.flatMap(ct => [`   ${ct.name}:`, `    Image:      ${ct.image}`, `    Port:       ${(ct.ports || []).map(x => x.containerPort + "/TCP").join(", ") || "<none>"}`, `    Limits:     ${JSON.stringify((ct.resources || {}).limits || {})}`, `    Requests:   ${JSON.stringify((ct.resources || {}).requests || {})}`]));
      L.push("Conditions:", "  Type           Status  Reason", ...(s.conditions || []).map(x => `  ${E.pad(x.type, 15)}${E.pad(x.status, 8)}${x.reason}`));
      const rss = owned(c, "ReplicaSet", o); const h = tmplHash(o.spec.template);
      L.push(`OldReplicaSets:  ${rss.filter(r => r.metadata.labels["pod-template-hash"] !== h && r.spec.replicas > 0).map(r => `${r.metadata.name} (${r.status ? r.status.replicas : 0}/${r.spec.replicas} replicas created)`).join(", ") || "<none>"}`, `NewReplicaSet:   ${rss.filter(r => r.metadata.labels["pod-template-hash"] === h).map(r => `${r.metadata.name} (${(r.status || {}).replicas || 0}/${r.spec.replicas} replicas created)`).join("") || "<none>"}`);
    } else if (o.kind === "Service") {
      L.push(`Selector:          ${o.spec.selector ? Object.entries(o.spec.selector).map(([k, v]) => k + "=" + v).join(",") : "<none>"}`, `Type:              ${o.spec.type}`, `IP:                ${o.spec.clusterIP}`);
      (o.spec.ports || []).forEach(p => L.push(`Port:              ${p.name || "<unset>"}  ${p.port}/${p.protocol || "TCP"}`, `TargetPort:        ${p.targetPort}/${p.protocol || "TCP"}`, ...(p.nodePort ? [`NodePort:          ${p.name || "<unset>"}  ${p.nodePort}/TCP`] : [])));
      const eps = E.endpoints(W, c, o); L.push(`Endpoints:         ${eps.map(e => e.ip + ":" + e.port).join(",") || "<none>"}`);
      if (o.spec.type === "LoadBalancer") L.push(`LoadBalancer Ingress:     ${((E.get(o, "status.loadBalancer.ingress") || [])[0] || {}).hostname || ""}`);
    } else if (o.kind === "Node") {
      L.push(`Taints:             ${(o.spec.taints || []).map(t => `${t.key}${t.value != null ? "=" + t.value : ""}:${t.effect}`).join("\n                    ") || "<none>"}`, `Unschedulable:      ${!!o.spec.unschedulable}`);
      L.push("Capacity:", ...Object.entries(o.status.capacity).map(([k, v]) => `  ${E.pad(k + ":", 20)}${v}`), "Allocatable:", ...Object.entries(o.status.allocatable).map(([k, v]) => `  ${E.pad(k + ":", 20)}${v}`));
      const pods = E.list(c, "Pod").filter(p => p.spec.nodeName === o.metadata.name);
      L.push(`Non-terminated Pods:          (${pods.length} in total)`, E.table(["  Namespace", "Name", "CPU Requests", "Memory Requests"], pods.map(p => { const r = E.podRequests(p); return ["  " + p.metadata.namespace, p.metadata.name, E.fmtCpu(r.cpu), E.fmtMem(r.mem)]; })));
      const u = E.nodeUsed(c, o), a = o.status.allocatable;
      L.push("Allocated resources:", "  (Total limits may be over 100 percent, i.e., overcommitted.)", "  Resource           Requests", `  cpu                ${E.fmtCpu(u.cpu)} (${Math.round(100 * u.cpu / E.cpu(a.cpu))}%)`, `  memory             ${E.fmtMem(u.mem)} (${Math.round(100 * u.mem / E.mem(a.memory))}%)`);
    } else if (o.kind === "ConfigMap") {
      L.push("", "Data", "====", ...Object.entries(o.data || {}).flatMap(([k, v]) => [`${k}:`, "----", String(v), ""]));
    } else if (o.kind === "Secret") {
      L.push(`Type:  ${o.type || "Opaque"}`, "", "Data", "====", ...Object.entries(o.data || {}).map(([k, v]) => `${k}:  ${(E.unb64(v) || "").length} bytes`));
    } else if (o.kind === "PodDisruptionBudget") {
      L.push(`Min available:  ${o.spec.minAvailable != null ? o.spec.minAvailable : "N/A"}`, `Max unavailable: ${o.spec.maxUnavailable != null ? o.spec.maxUnavailable : "N/A"}`, `Selector:       ${Object.entries(E.get(o, "spec.selector.matchLabels") || {}).map(([k, v]) => k + "=" + v).join(",")}`, `Status:`, `    Allowed disruptions:  ${pdbAllowed(c, o)}`);
    } else if (o.kind === "NodePool") {
      L.push("Spec:", E.yaml.dump(o.spec, 2).replace(/\n$/, ""), "Status:", `  Resources:`, `    cpu:     ${E.fmtCpu(npUsage(c, o).cpu)}`, `    memory:  ${E.fmtMem(npUsage(c, o).mem)}`);
    } else if (E.describeExt && E.describeExt[o.kind]) L.push(E.describeExt[o.kind](W, c, o));
    else L.push("Spec:", E.yaml.dump(o.spec || o.data || {}, 2).replace(/\n$/, ""));
    L.push(...eventsBlock(W, evsFor(c, o)));
    return L.join("\n");
  }
  E.describe = describe;

  // read manifests from a file or a directory
  function manifests(W, f) {
    const files = [];
    f.$all("f").concat(f.$all("filename")).forEach(p => {
      if (p === "-") { if (!W._stdin) throw err("error: no objects passed to apply"); files.push(["STDIN", W._stdin]); return; }
      if (/^https?:\/\//.test(p)) { const r = (W.urls || {})[p]; if (r == null) throw err(`error: unable to read URL "${p}", server reported 404 Not Found, status code=404`); files.push([p, r]); return; }
      if (E.isDir(W, p)) { E.walk(W, p).filter(x => /\.ya?ml$/.test(x) && (f.R || f.recursive || x.slice(E.norm(W, p).length + 1).indexOf("/") < 0)).forEach(x => files.push([x, E.read(W, x)])); return; }
      const c = E.read(W, p); if (c == null) throw err(`error: the path "${p}" does not exist`); files.push([p, c]);
    });
    if (f.k || f.kustomize) throw err("error: kustomize is not part of this simulator: apply the files with -f");
    const objs = [];
    files.forEach(([p, text]) => { let docs; try { docs = E.yaml.parseAll(text); } catch (e) { throw err(`error: error parsing ${p}: error converting YAML to JSON: yaml: ${e.message}`); } docs.forEach(d => { if (d && d.kind === "List") (d.items || []).forEach(x => objs.push([p, x])); else if (d) objs.push([p, d]); }); });
    return objs;
  }
  // light schema checks: the classic mistakes a real API server rejects
  function validate(o, file) {
    if (!o.apiVersion || !o.kind) return `error: error validating "${file}": error validating data: [apiVersion not set, kind not set]; if you choose to ignore these errors, turn validation off with --validate=false`;
    const d = E.kindOf(o.kind); if (!d) return `error: resource mapping not found for name: "${(o.metadata || {}).name}" namespace: "" from "${file}": no matches for kind "${o.kind}" in version "${o.apiVersion}"\nensure CRDs are installed first`;
    if (d.api !== o.apiVersion && !(d.kind === "Deployment" && o.apiVersion === "apps/v1")) return `error: resource mapping not found for name: "${(o.metadata || {}).name}" namespace: "" from "${file}": no matches for kind "${o.kind}" in version "${o.apiVersion}"\nensure CRDs are installed first`;
    if (!o.metadata || !o.metadata.name) return `error: error when creating "${file}": ${o.kind} in version "${o.apiVersion.split("/").pop()}" cannot be handled as a ${o.kind}: metadata.name: Required value`;
    if (o.kind === "Deployment" || o.kind === "DaemonSet") {
      const sel = E.get(o, "spec.selector.matchLabels"), lab = E.get(o, "spec.template.metadata.labels") || {};
      if (o.spec && o.spec.replicas != null && typeof o.spec.replicas !== "number") return `The request is invalid: spec.replicas: Invalid value: "string": spec.replicas in body must be of type integer: "string"`;
      if (!sel) return `The ${o.kind} "${o.metadata.name}" is invalid: spec.selector: Required value`;
      if (!E.labelsMatch(lab, sel)) return `The ${o.kind} "${o.metadata.name}" is invalid: spec.template.metadata.labels: Invalid value: map[string]string{${Object.entries(lab).map(([k, v]) => `"${k}":"${v}"`).join(", ")}}: \`selector\` does not match template \`labels\``;
      const cts = E.get(o, "spec.template.spec.containers") || [];
      if (!cts.length) return `The ${o.kind} "${o.metadata.name}" is invalid: spec.template.spec.containers: Required value`;
      for (const ct of cts) {
        if (!ct.image) return `The ${o.kind} "${o.metadata.name}" is invalid: spec.template.spec.containers[0].image: Required value`;
        for (const k of ["requests", "limits"]) for (const [rk, rv] of Object.entries((ct.resources || {})[k] || {})) if (isNaN(rk === "cpu" ? E.cpu(rv) : E.mem(rv))) return `Error from server (BadRequest): error when creating "${file}": Deployment in version "v1" cannot be handled as a Deployment: quantities must match the regular expression '^([+-]?[0-9.]+)([eEinumkKMGTP]*[-+]?[0-9]*)$'`;
        const rq = (ct.resources || {}).requests || {}, lm = (ct.resources || {}).limits || {};
        if (rq.memory && lm.memory && E.mem(rq.memory) > E.mem(lm.memory)) return `The ${o.kind} "${o.metadata.name}" is invalid: spec.template.spec.containers[0].resources.requests: Invalid value: "${rq.memory}": must be less than or equal to memory limit of ${lm.memory}`;
        if (rq.cpu && lm.cpu && E.cpu(rq.cpu) > E.cpu(lm.cpu)) return `The ${o.kind} "${o.metadata.name}" is invalid: spec.template.spec.containers[0].resources.requests: Invalid value: "${rq.cpu}": must be less than or equal to cpu limit of ${lm.cpu}`;
      }
    }
    if (o.kind === "Service") for (const p of E.get(o, "spec.ports") || []) if (p.port == null) return `The Service "${o.metadata.name}" is invalid: spec.ports[0].port: Required value`;
    if (o.kind === "ConfigMap" && o.data) for (const [k, v] of Object.entries(o.data)) if (typeof v !== "string") return `Error from server (BadRequest): error when creating "${file}": ConfigMap in version "v1" cannot be handled as a ConfigMap: json: cannot unmarshal ${typeof v === "number" ? "number" : "bool"} into Go struct field ConfigMap.data of type string`;
    if (o.kind === "Secret" && o.data) for (const [k, v] of Object.entries(o.data)) if (E.unb64(String(v)) == null) return `Error from server (BadRequest): error when creating "${file}": Secret in version "v1" cannot be handled as a Secret: illegal base64 data at input byte 4`;
    return null;
  }
  E.validateObj = validate;
  E.applyObj = function (W, c, o, ns, file, mode) {
    const v = validate(o, file || "STDIN"); if (v) return { err: v };
    const d = E.kindOf(o.kind); o = E.clone(o);
    if (o.kind === "Secret" && o.stringData) { o.data = Object.assign({}, o.data || {}); Object.entries(o.stringData).forEach(([k, x]) => o.data[k] = E.b64(String(x))); delete o.stringData; }
    if (d.nsd) { o.metadata.namespace = o.metadata.namespace || ns; if (!E.find(c, "Namespace", o.metadata.namespace)) return { err: `Error from server (NotFound): error when creating "${file}": namespaces "${o.metadata.namespace}" not found` }; }
    const ex = E.find(c, o.kind, o.metadata.name, o.metadata.namespace);
    if (mode === "create" && ex) return { err: `Error from server (AlreadyExists): error when creating "${file}": ${d.plural}${d.api.startsWith("apps") ? ".apps" : ""} "${o.metadata.name}" already exists` };
    if (ex && (o.kind === "Deployment") && JSON.stringify(ex.spec.selector) !== JSON.stringify(o.spec.selector)) return { err: `The Deployment "${o.metadata.name}" is invalid: spec.selector: Invalid value: v1.LabelSelector{MatchLabels:map[string]string{${Object.entries(o.spec.selector.matchLabels).map(([k, x]) => `"${k}":"${x}"`).join(", ")}}}: field is immutable` };
    if (ex && ex.kind === "Service") { o.spec.clusterIP = ex.spec.clusterIP; o.spec.type = o.spec.type || ex.spec.type; (o.spec.ports || []).forEach((p, i) => { const op = (ex.spec.ports || [])[i]; if (op && op.nodePort && !p.nodePort) p.nodePort = op.nodePort; if (p.targetPort == null) p.targetPort = p.port; p.protocol = p.protocol || "TCP"; }); o.status = ex.status; }
    if (ex) { o.metadata.ownerReferences = o.metadata.ownerReferences || ex.metadata.ownerReferences; o.metadata.annotations = Object.assign({}, ex.metadata.annotations || {}, o.metadata.annotations || {}); }
    if (o.kind === "Pod" && ex) { if (JSON.stringify(ex.spec.containers.map(x => x.image)) === JSON.stringify(o.spec.containers.map(x => x.image)) && JSON.stringify(Object.assign({}, ex.spec, { nodeName: undefined })) !== JSON.stringify(Object.assign({}, o.spec, { nodeName: undefined }))) { /* only image may change */ } return { out: `pod/${o.metadata.name} ${JSON.stringify(ex.spec.containers.map(x => x.image)) !== JSON.stringify(o.spec.containers.map(x => x.image)) ? "configured" : "unchanged"}` }; }
    const r = E.put(W, c, o);
    return { out: `${d.kind.toLowerCase()}${d.api.includes("/") && !d.api.startsWith("apps/") ? "." + d.api.split("/")[0] : d.api.startsWith("apps/") ? ".apps" : ""}/${o.metadata.name} ${r.action}`, obj: r.o };
  };

  function findPod(W, c, ref, ns) {
    if (!ref) return null;
    if (/^(deploy|deployment|deployments)\//.test(ref)) { const d = E.find(c, "Deployment", ref.split("/")[1], ns); if (!d) return null; const pods = E.list(c, "Pod", ns).filter(p => E.labelsMatch(p.metadata.labels, d.spec.selector.matchLabels) && !p.metadata.deletionTimestamp); return pods.find(podReady) || pods[0] || null; }
    if (/^(svc|service)\//.test(ref)) { const s = E.find(c, "Service", ref.split("/")[1], ns); if (!s) return null; return E.endpoints(W, c, s).map(e => e.pod)[0] || null; }
    return E.find(c, "Pod", ref.replace(/^(po|pod|pods)\//, ""), ns);
  }

  C.kubectl = C.k = function (argv, ctx) {
    // global flags may come before the verb (kubectl --context prod get pods): move them after it
    { const lead = [], r = argv.slice(1); while (r.length && /^-/.test(r[0]) && r[0] !== "--") { const t = r.shift(); lead.push(t); if (/^(--context|--namespace|-n|--kubeconfig|--cluster|--user)$/.test(t) && r.length) lead.push(r.shift()); } if (lead.length && r.length) argv = [argv[0], r[0], ...lead, ...r.slice(1)]; }
    const W = ctx.W, a = argv.slice(1), verb = a[0];
    const { _, f, rest } = E.flags(a.slice(1), TV);
    if (!verb || verb === "help" || f.help) return "kubectl controls the Kubernetes cluster manager.\n\nBasic Commands: create expose run set get edit delete\nDeploy Commands: rollout scale autoscale\nCluster Management: top cordon uncordon drain taint\nTroubleshooting: describe logs exec port-forward debug events\nAdvanced: apply patch label annotate wait diff\nSettings: config\n\nUsage:\n  kubectl [flags] [options]";
    if (verb === "version") { const c = E.cluster(W); return `Client Version: v1.33.4\nKustomize Version: v5.6.0` + (c && c.reachable ? `\nServer Version: ${c.version}` : ""); }
    if (verb === "config") return kubeConfig(W, a.slice(1), f, _);
    if (f.context) { const cx = W.kube.contexts.find(x => x.name === f.context); if (!cx) return err(`error: context "${f.context}" does not exist`); const save = W.kube.current; W.kube.current = f.context; try { return C.kubectl(argv.filter((x, i) => !(x === "--context" || x.startsWith("--context=") || argv[i - 1] === "--context")), ctx); } finally { W.kube.current = save; } }
    const unreach = kubeReach(W); if (unreach) return unreach;
    const c = E.cluster(W), ns = nsFlag(W, f), allNs = f.A || f["all-namespaces"];
    const fn = VERBS[verb];
    if (!fn) return err(`error: unknown command "${verb}" for "kubectl"\n\nDid you mean this?\n\t${Object.keys(VERBS).find(k => k[0] === verb[0]) || "get"}`);
    const dry = f["dry-run"]; const x = { W, c, ns, allNs, f, _, rest, ctx, dry, verb, who: E.identity(W, f) };
    (W.kubeLog = W.kubeLog || []).push({ at: W.now, cluster: c.name, context: W.kube.current, ns, verb, line: argv.slice(1).join(" ") });
    if (x.who) { const deny = E.authorize(x); if (deny) return deny; }
    W._stdin = ctx.stdin; const out = fn(x); W._stdin = null;
    return out;
  };
  function kubeConfig(W, a, f, _) {
    const sub = a[0];
    if (sub === "get-contexts") return E.table(["CURRENT", "NAME", "CLUSTER", "AUTHINFO", "NAMESPACE"], W.kube.contexts.map(x => [x.name === W.kube.current ? "*" : "", x.name, x.cluster, x.user, x.namespace === "default" ? "" : x.namespace]));
    if (sub === "current-context") return W.kube.current || err("error: current-context is not set");
    if (sub === "use-context" || sub === "use") { const n = _[1] || a[1]; if (!W.kube.contexts.find(x => x.name === n)) return err(`error: no context exists with the name: "${n}"`); W.kube.current = n; return `Switched to context "${n}".`; }
    if (sub === "set-context") { const cx = f.current ? E.ctx(W) : W.kube.contexts.find(x => x.name === (_[1] || a[1])); if (!cx) return err(`error: context not found`); if (f.namespace) cx.namespace = f.namespace; return `Context "${cx.name}" modified.`; }
    if (sub === "get-clusters") return "NAME\n" + Object.keys(W.clusters).join("\n");
    if (sub === "view") {
      const cxs = f.minify ? [E.ctx(W)] : W.kube.contexts;
      return E.yaml.dump({ apiVersion: "v1", kind: "Config", clusters: cxs.map(x => ({ name: x.cluster, cluster: { server: W.clusters[x.cluster].server, "certificate-authority-data": "DATA+OMITTED" } })), contexts: cxs.map(x => ({ name: x.name, context: { cluster: x.cluster, namespace: x.namespace, user: x.user } })), "current-context": W.kube.current, users: cxs.map(x => ({ name: x.user, user: { exec: { apiVersion: "client.authentication.k8s.io/v1beta1", command: "aws", args: ["eks", "get-token", "--cluster-name", x.cluster] } } })) }).replace(/\n$/, "");
    }
    return err(`error: unknown config subcommand "${sub}"`);
  }
  function selFilter(objs, f) { const l = f.$one("l", "selector"); if (!l) return objs; const fns = E.parseSelector(l); return objs.filter(o => E.selMatch(o.metadata.labels, fns)); }
  function fieldFilter(objs, f) { const fs = f.$one("field-selector"); if (!fs) return objs; return objs.filter(o => fs.split(",").every(p => { const m = p.match(/^([^!=]+)(!=|==?)(.*)$/); if (!m) return true; const v = m[1] === "status.phase" ? o.status && o.status.phase : m[1] === "spec.nodeName" ? o.spec && o.spec.nodeName : m[1] === "metadata.name" ? o.metadata.name : m[1] === "metadata.namespace" ? o.metadata.namespace : E.get(o, m[1]); return m[2] === "!=" ? String(v) !== m[3] : String(v) === m[3]; })); }
  // -o yaml|json|name|jsonpath|custom-columns for a list of objects (null = print the table)
  function formatOut(W, d, objs, o, tg, _, toDoc) {
    if (!o || o === "wide") return null;
    const single = objs.length === 1 && (tg.name || (_.length > 1 && !tg.multi));
    const clean = (y) => { const z = Object.assign({}, y); delete z.__o; delete z._ev; return z; };
    if (o === "yaml" || o === "json") {
      const items = objs.map(ob => clean(toDoc(ob)));
      const doc = single ? items[0] : { apiVersion: "v1", items, kind: "List", metadata: { resourceVersion: "" } };
      return o === "yaml" ? E.yaml.dump(doc).replace(/\n$/, "") : JSON.stringify(doc, null, 2);
    }
    if (/^jsonpath(-as-json)?=/.test(o)) {
      const ex = o.replace(/^jsonpath(-as-json)?=/, "");
      const doc = single ? clean(toDoc(objs[0])) : { apiVersion: "v1", items: objs.map(ob => clean(toDoc(ob))), kind: "List", metadata: { resourceVersion: "" } };
      try { return jp(doc, ex); } catch (e) { return err(`error: error parsing jsonpath ${ex}, ${e.message}`); }
    }
    if (o === "jsonpath") return err("error: template format specified but no template given");
    if (o === "name") return objs.map(ob => `${d.kind.toLowerCase()}${apiGroup(d) ? "." + apiGroup(d) : ""}/${ob.metadata.name}`).join("\n");
    if (/^custom-columns=/.test(o)) {
      const cols = o.slice(15).split(/,(?![^\[]*\])/).map(cc => { const i = cc.indexOf(":"); return i < 0 ? null : [cc.slice(0, i), cc.slice(i + 1)]; });
      if (cols.some(cc => !cc)) return err(`error: custom-columns format specified but no custom columns given`);
      return E.table(cols.map(cc => cc[0]), objs.map(ob => { const y = clean(toDoc(ob)); return cols.map(cc => { const v = jpEval(y, cc[1].replace(/^\{|\}$/g, "")); return v.length ? v.map(jpFmt).join(",") : "<none>"; }); }));
    }
    if (o !== "wide") return err(`error: unable to match a printer suitable for the output format "${o}", allowed formats are: custom-columns,custom-columns-file,go-template,go-template-file,json,jsonpath,jsonpath-as-json,jsonpath-file,name,template,templatefile,wide,yaml`);
    return null;
  }
  const apiGroup = (d) => d.api.includes("/") ? d.api.split("/")[0] : "";
  E.apiGroup = apiGroup;
  // --sort-by: a JSONPath on each object; numbers and quantities sort by value
  function qtyNum(v) {
    if (typeof v === "number") return v; if (typeof v !== "string") return null;
    const m = v.match(/^(\d+(?:\.\d+)?)(m|k|M|G|T|Ki|Mi|Gi|Ti)?$/); if (!m) return null;
    return +m[1] * ({ "": 1, m: 0.001, k: 1e3, M: 1e6, G: 1e9, T: 1e12, Ki: 1024, Mi: 1048576, Gi: 1073741824, Ti: 1099511627776 }[m[2] || ""]);
  }
  function sortObjs(arr, expr) {
    let path = String(expr).replace(/^\{|\}$/g, ""); if (!/^[.\[]/.test(path)) path = "." + path; // kubectl relaxes "metadata.name" to "{.metadata.name}"
    const key = (o) => { const v = jpEval(o, path); return v.length ? v[0] : null; };
    const ks = new Map(arr.map(o => [o, key(o)]));
    arr.sort((a, b) => { const x = ks.get(a), y = ks.get(b); if (x == null && y == null) return 0; if (x == null) return -1; if (y == null) return 1; const nx = qtyNum(x), ny = qtyNum(y); if (nx != null && ny != null) return nx - ny; return String(x) < String(y) ? -1 : String(x) > String(y) ? 1 : 0; });
    return null;
  }
  // events as API objects, so -o yaml, jsonpath, --sort-by=.lastTimestamp and --field-selector work on them
  function evObj(W, e) {
    return { apiVersion: "v1", kind: "Event", count: e.count, firstTimestamp: E.iso(W, e.first), involvedObject: { kind: e.kind, name: e.name, namespace: e.ns }, lastTimestamp: E.iso(W, e.last), message: e.msg,
      metadata: { name: `${e.name}.${E.hash(e.key, 16).toLowerCase().replace(/[^a-z0-9]/g, "0")}`, namespace: e.ns, creationTimestamp: E.iso(W, e.first) }, reason: e.reason, reportingComponent: e.from, source: { component: e.from }, type: e.type, _ev: e };
  }
  // ---------------- kubectl explain: a slice of the real OpenAPI schema ----------------
  const META = ["ObjectMeta", "Standard object's metadata. More info:\nhttps://git.k8s.io/community/contributors/devel/sig-architecture/api-conventions.md#metadata"];
  const AV = ["string", "APIVersion defines the versioned schema of this representation of an object.\nServers should convert recognized schemas to the latest internal value, and\nmay reject unrecognized values."], KD = ["string", "Kind is a string value representing the REST resource this object\nrepresents. Servers may infer this from the endpoint the client submits\nrequests to. Cannot be updated. In CamelCase."];
  const topF = (spec, specDesc, extra) => Object.assign({ apiVersion: AV, kind: KD, metadata: META }, spec ? { spec: [spec, specDesc] } : {}, extra || {});
  const SCHEMA = {
    ObjectMeta: ["ObjectMeta is metadata that all persisted resources must have, which\nincludes all objects users must create.", { name: ["string", "Name must be unique within a namespace."], namespace: ["string", "Namespace defines the space within which each name must be unique."], labels: ["map[string]string", "Map of string keys and values that can be used to organize and categorize\n(scope and select) objects."], annotations: ["map[string]string", "Annotations is an unstructured key value map stored with a resource that\nmay be set by external tools to store and retrieve arbitrary metadata."], ownerReferences: ["[]OwnerReference", "List of objects depended by this object."], finalizers: ["[]string", "Must be empty before the object is deleted from the registry."] }],
    Pod: ["Pod is a collection of containers that can run on a host. This resource is\ncreated by clients and scheduled onto hosts.", topF("PodSpec", "Specification of the desired behavior of the pod.", { status: ["PodStatus", "Most recently observed status of the pod."] })],
    PodSpec: ["PodSpec is a description of a pod.", { containers: ["[]Container", "List of containers belonging to the pod. Containers cannot currently be\nadded or removed. There must be at least one container in a Pod.", "r"], initContainers: ["[]Container", "List of initialization containers belonging to the pod."], nodeSelector: ["map[string]string", "NodeSelector is a selector which must be true for the pod to fit on a node."], tolerations: ["[]Toleration", "If specified, the pod's tolerations."], affinity: ["Affinity", "If specified, the pod's scheduling constraints"], serviceAccountName: ["string", "ServiceAccountName is the name of the ServiceAccount to use to run this pod."], restartPolicy: ["string", "Restart policy for all containers within the pod. One of Always, OnFailure,\nNever. Default to Always.", "e:Always, Never, OnFailure"], terminationGracePeriodSeconds: ["integer", "Optional duration in seconds the pod needs to terminate gracefully."], volumes: ["[]Volume", "List of volumes that can be mounted by containers belonging to the pod."], priorityClassName: ["string", "If specified, indicates the pod's priority."] }],
    PodStatus: ["PodStatus represents information about the status of a pod.", { phase: ["string", "The phase of a Pod is a simple, high-level summary of where the Pod is in\nits lifecycle.", "e:Failed, Pending, Running, Succeeded, Unknown"], conditions: ["[]PodCondition", "Current service state of pod."], containerStatuses: ["[]ContainerStatus", "Statuses of containers in this pod."], podIP: ["string", "podIP address allocated to the pod."], qosClass: ["string", "The Quality of Service (QOS) classification assigned to the pod based on\nresource requirements.", "e:BestEffort, Burstable, Guaranteed"] }],
    Container: ["A single application container that you want to run within a pod.", { name: ["string", "Name of the container specified as a DNS_LABEL.", "r"], image: ["string", "Container image name."], command: ["[]string", "Entrypoint array. Not executed within a shell."], args: ["[]string", "Arguments to the entrypoint."], ports: ["[]ContainerPort", "List of ports to expose from the container."], env: ["[]EnvVar", "List of environment variables to set in the container. Cannot be updated."], envFrom: ["[]EnvFromSource", "List of sources to populate environment variables in the container."], resources: ["ResourceRequirements", "Compute Resources required by this container. Cannot be updated."], readinessProbe: ["Probe", "Periodic probe of container service readiness. Container will be removed\nfrom service endpoints if the probe fails."], livenessProbe: ["Probe", "Periodic probe of container liveness. Container will be restarted if the\nprobe fails."], startupProbe: ["Probe", "StartupProbe indicates that the Pod has successfully initialized."], volumeMounts: ["[]VolumeMount", "Pod volumes to mount into the container's filesystem."], imagePullPolicy: ["string", "Image pull policy. One of Always, Never, IfNotPresent.", "e:Always, IfNotPresent, Never"] }],
    ContainerPort: ["ContainerPort represents a network port in a single container.", { containerPort: ["integer", "Number of port to expose on the pod's IP address.", "r"], name: ["string", "If specified, this must be an IANA_SVC_NAME and unique within the pod."], protocol: ["string", "Protocol for port. Must be UDP, TCP, or SCTP. Defaults to \"TCP\".", "e:SCTP, TCP, UDP"] }],
    EnvVar: ["EnvVar represents an environment variable present in a Container.", { name: ["string", "Name of the environment variable.", "r"], value: ["string", "Variable references $(VAR_NAME) are expanded using the previously defined\nenvironment variables in the container."], valueFrom: ["EnvVarSource", "Source for the environment variable's value. Cannot be used if value is not\nempty."] }],
    EnvVarSource: ["EnvVarSource represents a source for the value of an EnvVar.", { configMapKeyRef: ["ConfigMapKeySelector", "Selects a key of a ConfigMap."], secretKeyRef: ["SecretKeySelector", "Selects a key of a secret in the pod's namespace"], fieldRef: ["ObjectFieldSelector", "Selects a field of the pod."] }],
    ConfigMapKeySelector: ["Selects a key from a ConfigMap.", { key: ["string", "The key to select.", "r"], name: ["string", "Name of the referent."], optional: ["boolean", "Specify whether the ConfigMap or its key must be defined"] }],
    SecretKeySelector: ["SecretKeySelector selects a key of a Secret.", { key: ["string", "The key of the secret to select from.  Must be a valid secret key.", "r"], name: ["string", "Name of the referent."], optional: ["boolean", "Specify whether the Secret or its key must be defined"] }],
    EnvFromSource: ["EnvFromSource represents the source of a set of ConfigMaps or Secrets", { configMapRef: ["ConfigMapEnvSource", "The ConfigMap to select from"], prefix: ["string", "Optional text to prepend to the name of each environment variable."], secretRef: ["SecretEnvSource", "The Secret to select from"] }],
    ConfigMapEnvSource: ["ConfigMapEnvSource selects a ConfigMap to populate the environment variables with.", { name: ["string", "Name of the referent."], optional: ["boolean", "Specify whether the ConfigMap must be defined"] }],
    SecretEnvSource: ["SecretEnvSource selects a Secret to populate the environment variables with.", { name: ["string", "Name of the referent."], optional: ["boolean", "Specify whether the Secret must be defined"] }],
    ResourceRequirements: ["ResourceRequirements describes the compute resource requirements.", { limits: ["map[string]Quantity", "Limits describes the maximum amount of compute resources allowed."], requests: ["map[string]Quantity", "Requests describes the minimum amount of compute resources required. If\nRequests is omitted for a container, it defaults to Limits if that is\nexplicitly specified, otherwise to an implementation-defined value."] }],
    Probe: ["Probe describes a health check to be performed against a container to\ndetermine whether it is alive or ready to receive traffic.", { httpGet: ["HTTPGetAction", "HTTPGet specifies an HTTP GET request to perform."], tcpSocket: ["TCPSocketAction", "TCPSocket specifies a connection to a TCP port."], exec: ["ExecAction", "Exec specifies a command to execute in the container."], initialDelaySeconds: ["integer", "Number of seconds after the container has started before liveness probes\nare initiated."], periodSeconds: ["integer", "How often (in seconds) to perform the probe. Default to 10 seconds."], timeoutSeconds: ["integer", "Number of seconds after which the probe times out. Defaults to 1 second."], failureThreshold: ["integer", "Minimum consecutive failures for the probe to be considered failed after\nhaving succeeded. Defaults to 3."], successThreshold: ["integer", "Minimum consecutive successes for the probe to be considered successful\nafter having failed. Defaults to 1."] }],
    HTTPGetAction: ["HTTPGetAction describes an action based on HTTP Get requests.", { path: ["string", "Path to access on the HTTP server."], port: ["IntOrString", "Name or number of the port to access on the container.", "r"], scheme: ["string", "Scheme to use for connecting to the host. Defaults to HTTP.", "e:HTTP, HTTPS"], httpHeaders: ["[]HTTPHeader", "Custom headers to set in the request."] }],
    TCPSocketAction: ["TCPSocketAction describes an action based on opening a socket", { port: ["IntOrString", "Number or name of the port to access on the container.", "r"], host: ["string", "Optional: Host name to connect to, defaults to the pod IP."] }],
    ExecAction: ["ExecAction describes a \"run in container\" action.", { command: ["[]string", "Command is the command line to execute inside the container."] }],
    Toleration: ["The pod this Toleration is attached to tolerates any taint that matches the\ntriple <key,value,effect> using the matching operator <operator>.", { effect: ["string", "Effect indicates the taint effect to match. Empty means match all taint\neffects.", "e:NoExecute, NoSchedule, PreferNoSchedule"], key: ["string", "Key is the taint key that the toleration applies to."], operator: ["string", "Operator represents a key's relationship to the value. Valid operators are\nExists and Equal. Defaults to Equal.", "e:Equal, Exists"], tolerationSeconds: ["integer", "TolerationSeconds represents the period of time the toleration (which must\nbe of effect NoExecute) tolerates the taint."], value: ["string", "Value is the taint value the toleration matches to."] }],
    Deployment: ["Deployment enables declarative updates for Pods and ReplicaSets.", topF("DeploymentSpec", "Specification of the desired behavior of the Deployment.", { status: ["DeploymentStatus", "Most recently observed status of the Deployment."] })],
    DeploymentSpec: ["DeploymentSpec is the specification of the desired behavior of the\nDeployment.", { replicas: ["integer", "Number of desired pods. Defaults to 1."], selector: ["LabelSelector", "Label selector for pods. It must match the pod template's labels.", "r"], template: ["PodTemplateSpec", "Template describes the pods that will be created.", "r"], strategy: ["DeploymentStrategy", "The deployment strategy to use to replace existing pods with new ones."], minReadySeconds: ["integer", "Minimum number of seconds for which a newly created pod should be ready\nwithout any of its container crashing, for it to be considered available."], revisionHistoryLimit: ["integer", "The number of old ReplicaSets to retain to allow rollback. Defaults to 10."], progressDeadlineSeconds: ["integer", "The maximum time in seconds for a deployment to make progress before it is\nconsidered to be failed. Defaults to 600s."], paused: ["boolean", "Indicates that the deployment is paused."] }],
    DeploymentStatus: ["DeploymentStatus is the most recently observed status of the Deployment.", { replicas: ["integer", "Total number of non-terminated pods targeted by this deployment."], readyReplicas: ["integer", "Total number of non-terminated pods targeted by this Deployment with a\nReady Condition."], availableReplicas: ["integer", "Total number of available non-terminated pods."], conditions: ["[]DeploymentCondition", "Represents the latest available observations of a deployment's current\nstate."] }],
    DeploymentStrategy: ["DeploymentStrategy describes how to replace existing pods with new ones.", { rollingUpdate: ["RollingUpdateDeployment", "Rolling update config params. Present only if DeploymentStrategyType =\nRollingUpdate."], type: ["string", "Type of deployment. Can be \"Recreate\" or \"RollingUpdate\". Default is\nRollingUpdate.", "e:Recreate, RollingUpdate"] }],
    RollingUpdateDeployment: ["Spec to control the desired behavior of rolling update.", { maxSurge: ["IntOrString", "The maximum number of pods that can be scheduled above the desired number\nof pods. Value can be an absolute number (ex: 5) or a percentage of desired\npods (ex: 10%). Defaults to 25%."], maxUnavailable: ["IntOrString", "The maximum number of pods that can be unavailable during the update. Value\ncan be an absolute number (ex: 5) or a percentage of desired pods (ex:\n10%). Defaults to 25%."] }],
    LabelSelector: ["A label selector is a label query over a set of resources.", { matchLabels: ["map[string]string", "matchLabels is a map of {key,value} pairs."], matchExpressions: ["[]LabelSelectorRequirement", "matchExpressions is a list of label selector requirements. The requirements\nare ANDed."] }],
    PodTemplateSpec: ["PodTemplateSpec describes the data a pod should have when created from a\ntemplate", { metadata: META, spec: ["PodSpec", "Specification of the desired behavior of the pod."] }],
    Service: ["Service is a named abstraction of software service (for example, mysql)\nconsisting of local port (for example 3306) that the proxy listens on, and\nthe selector that determines which pods will answer requests sent through\nthe proxy.", topF("ServiceSpec", "Spec defines the behavior of a service.")],
    ServiceSpec: ["ServiceSpec describes the attributes that a user creates on a service.", { selector: ["map[string]string", "Route service traffic to pods with label keys and values matching this\nselector."], ports: ["[]ServicePort", "The list of ports that are exposed by this service."], type: ["string", "type determines how the Service is exposed. Defaults to ClusterIP.", "e:ClusterIP, ExternalName, LoadBalancer, NodePort"], clusterIP: ["string", "clusterIP is the IP address of the service and is usually assigned randomly."] }],
    ServicePort: ["ServicePort contains information on service's port.", { name: ["string", "The name of this port within the service."], port: ["integer", "The port that will be exposed by this service.", "r"], targetPort: ["IntOrString", "Number or name of the port to access on the pods targeted by the service."], protocol: ["string", "The IP protocol for this port. Supports \"TCP\", \"UDP\", and \"SCTP\". Default\nis TCP.", "e:SCTP, TCP, UDP"], nodePort: ["integer", "The port on each node on which this service is exposed when type is\nNodePort or LoadBalancer."] }],
    NetworkPolicy: ["NetworkPolicy describes what network traffic is allowed for a set of Pods", topF("NetworkPolicySpec", "spec represents the specification of the desired behavior for this\nNetworkPolicy.")],
    NetworkPolicySpec: ["NetworkPolicySpec provides the specification of a NetworkPolicy", { podSelector: ["LabelSelector", "podSelector selects the pods to which this NetworkPolicy object applies. An\nempty podSelector matches all pods in this namespace."], policyTypes: ["[]string", "policyTypes is a list of rule types that the NetworkPolicy relates to.\nValid options are [\"Ingress\"], [\"Egress\"], or [\"Ingress\", \"Egress\"]."], ingress: ["[]NetworkPolicyIngressRule", "ingress is a list of ingress rules to be applied to the selected pods."], egress: ["[]NetworkPolicyEgressRule", "egress is a list of egress rules to be applied to the selected pods."] }],
    NetworkPolicyIngressRule: ["NetworkPolicyIngressRule describes a particular set of traffic that is\nallowed to the pods matched by a NetworkPolicySpec's podSelector.", { from: ["[]NetworkPolicyPeer", "from is a list of sources which should be able to access the pods selected\nfor this rule. Items in this list are combined using a logical OR operation."], ports: ["[]NetworkPolicyPort", "ports is a list of ports which should be made accessible on the pods\nselected for this rule."] }],
    NetworkPolicyEgressRule: ["NetworkPolicyEgressRule describes a particular set of traffic that is\nallowed out of pods matched by a NetworkPolicySpec's podSelector.", { to: ["[]NetworkPolicyPeer", "to is a list of destinations for outgoing traffic of pods selected for this\nrule."], ports: ["[]NetworkPolicyPort", "ports is a list of destination ports for outgoing traffic."] }],
    NetworkPolicyPeer: ["NetworkPolicyPeer describes a peer to allow traffic to/from. If both\nnamespaceSelector and podSelector are set, a pod must match both.", { ipBlock: ["IPBlock", "ipBlock defines policy on a particular IPBlock."], namespaceSelector: ["LabelSelector", "namespaceSelector selects namespaces using cluster-scoped labels."], podSelector: ["LabelSelector", "podSelector is a label selector which selects pods."] }],
    NetworkPolicyPort: ["NetworkPolicyPort describes a port to allow traffic on", { port: ["IntOrString", "port represents the port on the given protocol."], protocol: ["string", "protocol represents the protocol (TCP, UDP, or SCTP) which traffic must\nmatch. If not specified, this field defaults to TCP.", "e:SCTP, TCP, UDP"], endPort: ["integer", "endPort indicates that the range of ports from port to endPort if set,\ninclusive, should be allowed by the policy."] }],
    ResourceQuota: ["ResourceQuota sets aggregate quota restrictions enforced per namespace", topF("ResourceQuotaSpec", "Spec defines the desired quota.")],
    ResourceQuotaSpec: ["ResourceQuotaSpec defines the desired hard limits to enforce for Quota.", { hard: ["map[string]Quantity", "hard is the set of desired hard limits for each named resource."], scopes: ["[]string", "A collection of filters that must match each object tracked by a quota."] }],
    LimitRange: ["LimitRange sets resource usage limits for each kind of resource in a\nNamespace.", topF("LimitRangeSpec", "Spec defines the limits enforced.")],
    LimitRangeSpec: ["LimitRangeSpec defines a min/max usage limit for resources that match on\nkind.", { limits: ["[]LimitRangeItem", "Limits is the list of LimitRangeItem objects that are enforced.", "r"] }],
    LimitRangeItem: ["LimitRangeItem defines a min/max usage limit for any resource that matches\non kind.", { type: ["string", "Type of resource that this limit applies to.", "r"], default: ["map[string]Quantity", "Default resource requirement limit value by resource name if resource limit\nis omitted."], defaultRequest: ["map[string]Quantity", "DefaultRequest is the default resource requirement request value by\nresource name if resource request is omitted."], max: ["map[string]Quantity", "Max usage constraints on this kind by resource name."], min: ["map[string]Quantity", "Min usage constraints on this kind by resource name."] }],
    Role: ["Role is a namespaced, logical grouping of PolicyRules that can be referenced\nas a unit by a RoleBinding.", { apiVersion: AV, kind: KD, metadata: META, rules: ["[]PolicyRule", "Rules holds all the PolicyRules for this Role"] }],
    ClusterRole: ["ClusterRole is a cluster level, logical grouping of PolicyRules that can be\nreferenced as a unit by a RoleBinding or ClusterRoleBinding.", { apiVersion: AV, kind: KD, metadata: META, rules: ["[]PolicyRule", "Rules holds all the PolicyRules for this ClusterRole"], aggregationRule: ["AggregationRule", "AggregationRule is an optional field that describes how to build the Rules\nfor this ClusterRole."] }],
    PolicyRule: ["PolicyRule holds information that describes a policy rule, but does not\ncontain information about who the rule applies to or which namespace the\nrule applies to.", { apiGroups: ["[]string", "APIGroups is the name of the APIGroup that contains the resources. \"\"\nrepresents the core API group and \"*\" represents all API groups."], resources: ["[]string", "Resources is a list of resources this rule applies to. '*' represents all\nresources."], verbs: ["[]string", "Verbs is a list of Verbs that apply to ALL the ResourceKinds contained in\nthis rule. '*' represents all verbs.", "r"], resourceNames: ["[]string", "ResourceNames is an optional white list of names that the rule applies to."], nonResourceURLs: ["[]string", "NonResourceURLs is a set of partial urls that a user should have access to."] }],
    RoleBinding: ["RoleBinding references a role, but does not contain it. It can reference a\nRole in the same namespace or a ClusterRole in the global namespace.", { apiVersion: AV, kind: KD, metadata: META, roleRef: ["RoleRef", "RoleRef can reference a Role in the current namespace or a ClusterRole in\nthe global namespace. This field is immutable.", "r"], subjects: ["[]Subject", "Subjects holds references to the objects the role applies to."] }],
    ClusterRoleBinding: ["ClusterRoleBinding references a ClusterRole, but not contain it.", { apiVersion: AV, kind: KD, metadata: META, roleRef: ["RoleRef", "RoleRef can only reference a ClusterRole in the global namespace.", "r"], subjects: ["[]Subject", "Subjects holds references to the objects the role applies to."] }],
    RoleRef: ["RoleRef contains information that points to the role being used", { apiGroup: ["string", "APIGroup is the group for the resource being referenced", "r"], kind: ["string", "Kind is the type of resource being referenced", "r"], name: ["string", "Name is the name of resource being referenced", "r"] }],
    Subject: ["Subject contains a reference to the object or user identities a role\nbinding applies to.", { apiGroup: ["string", "APIGroup holds the API group of the referenced subject."], kind: ["string", "Kind of object being referenced. Values defined by this API group are\n\"User\", \"Group\", and \"ServiceAccount\".", "r"], name: ["string", "Name of the object being referenced.", "r"], namespace: ["string", "Namespace of the referenced object."] }],
    ServiceAccount: ["ServiceAccount binds together: * a name, understood by users, and perhaps\nby peripheral systems, for an identity * a principal that can be\nauthenticated and authorized * a set of secrets", { apiVersion: AV, kind: KD, metadata: META, automountServiceAccountToken: ["boolean", "AutomountServiceAccountToken indicates whether pods running as this service\naccount should have an API token automatically mounted."], imagePullSecrets: ["[]LocalObjectReference", "ImagePullSecrets is a list of references to secrets in the same namespace\nto use for pulling any images in pods that reference this ServiceAccount."] }],
    HorizontalPodAutoscaler: ["HorizontalPodAutoscaler is the configuration for a horizontal pod\nautoscaler, which automatically manages the replica count of any resource\nimplementing the scale subresource based on the metrics specified.", topF("HorizontalPodAutoscalerSpec", "spec is the specification for the behaviour of the autoscaler.")],
    HorizontalPodAutoscalerSpec: ["HorizontalPodAutoscalerSpec describes the desired functionality of the\nHorizontalPodAutoscaler.", { scaleTargetRef: ["CrossVersionObjectReference", "scaleTargetRef points to the target resource to scale.", "r"], minReplicas: ["integer", "minReplicas is the lower limit for the number of replicas to which the\nautoscaler can scale down. It defaults to 1 pod."], maxReplicas: ["integer", "maxReplicas is the upper limit for the number of replicas to which the\nautoscaler can scale up. It cannot be less that minReplicas.", "r"], metrics: ["[]MetricSpec", "metrics contains the specifications for which to use to calculate the\ndesired replica count."], behavior: ["HorizontalPodAutoscalerBehavior", "behavior configures the scaling behavior of the target in both Up and Down\ndirections."] }],
    PodDisruptionBudget: ["PodDisruptionBudget is an object to define the max disruption that can be\ncaused to a collection of pods", topF("PodDisruptionBudgetSpec", "Specification of the desired behavior of the PodDisruptionBudget.")],
    PodDisruptionBudgetSpec: ["PodDisruptionBudgetSpec is a description of a PodDisruptionBudget.", { minAvailable: ["IntOrString", "An eviction is allowed if at least \"minAvailable\" pods selected by\n\"selector\" will still be available after the eviction."], maxUnavailable: ["IntOrString", "An eviction is allowed if at most \"maxUnavailable\" pods selected by\n\"selector\" are unavailable after the eviction."], selector: ["LabelSelector", "Label query over pods whose evictions are managed by the disruption budget."], unhealthyPodEvictionPolicy: ["string", "UnhealthyPodEvictionPolicy defines the criteria for when unhealthy pods\nshould be considered for eviction.", "e:AlwaysAllow, IfHealthyBudget"] }],
    ConfigMap: ["ConfigMap holds configuration data for pods to consume.", { apiVersion: AV, kind: KD, metadata: META, data: ["map[string]string", "Data contains the configuration data."], binaryData: ["map[string]string", "BinaryData contains the binary data."], immutable: ["boolean", "Immutable, if set to true, ensures that data stored in the ConfigMap cannot\nbe updated (only object metadata can be modified)."] }],
    Secret: ["Secret holds secret data of a certain type. The total bytes of the values\nin the Data field must be less than MaxSecretSize bytes.", { apiVersion: AV, kind: KD, metadata: META, data: ["map[string]string", "Data contains the secret data. The serialized form of the secret data is a\nbase64 encoded string."], stringData: ["map[string]string", "stringData allows specifying non-binary secret data in string form. It is\nprovided as a write-only input field for convenience."], type: ["string", "Used to facilitate programmatic handling of secret data."], immutable: ["boolean", "Immutable, if set to true, ensures that data stored in the Secret cannot be\nupdated (only object metadata can be modified)."] }]
  };
  function explainCmd(x) {
    const { f, _ } = x; const p = String(_[0] || "");
    if (!p) return err("You must specify the type of resource to explain. Use \"kubectl api-resources\" for a complete list of supported resources.");
    const parts = p.split("."); const d = E.kindOf(parts[0]);
    if (!d) return err(`error: the server doesn't have a resource type "${parts[0]}"`);
    if (!SCHEMA[d.kind]) { const ex = (E.explainDocs || {})[p.toLowerCase()]; return ex || `KIND:       ${d.kind}\nVERSION:    ${d.api.split("/").pop()}\n\nDESCRIPTION:\n    (this simulator documents the core kinds only: Pod, Deployment, Service, NetworkPolicy, RBAC, quotas)`; }
    let type = d.kind, fieldName = null, fieldDesc = null;
    for (const seg of parts.slice(1)) {
      const t = SCHEMA[type.replace(/^\[\]/, "")]; const fl = t && t[1][seg];
      if (!fl) return err(`error: field "${seg}" does not exist`);
      type = fl[0]; fieldName = seg; fieldDesc = fl[1];
    }
    const grp = apiGroup(d), L = [];
    if (grp) L.push(`GROUP:      ${grp}`);
    L.push(`KIND:       ${d.kind}`, `VERSION:    ${d.api.split("/").pop()}`, "");
    const ind = (txt, n) => String(txt).split("\n").map(l => " ".repeat(n) + l).join("\n");
    if (fieldName) L.push(`FIELD: ${fieldName} <${type}>`, "");
    const base = type.replace(/^\[\]/, ""), T = SCHEMA[base];
    L.push("DESCRIPTION:", ind(fieldDesc ? fieldDesc + (T ? "\n" + T[0] : "") : (T ? T[0] : ""), 4), "    ");
    if (!T) return L.join("\n").replace(/\s+$/, "");
    L.push("FIELDS:");
    const flag = (fl) => (fl[2] === "r" ? " -required-" : "");
    const en = (fl, n) => fl[2] && fl[2].startsWith("e:") ? [" ".repeat(n) + "enum: " + fl[2].slice(2)] : [];
    if (f.recursive) {
      const rec = (tn, n, depth) => { const t2 = SCHEMA[tn.replace(/^\[\]/, "")]; if (!t2 || depth > 6) return; Object.entries(t2[1]).forEach(([k, fl]) => { L.push(" ".repeat(n) + `${k}\t<${fl[0]}>${flag(fl)}`, ...en(fl, n)); rec(fl[0], n + 2, depth + 1); }); };
      rec(base, 2, 0);
    } else Object.entries(T[1]).forEach(([k, fl]) => { L.push(`  ${k}\t<${fl[0]}>${flag(fl)}`, ...en(fl, 2), ind(fl[1], 4), ""); });
    return L.join("\n").replace(/\s+$/, "");
  }
  const VERBS = {
    get(x) {
      const { W, c, ns, allNs, f, _ } = x;
      if (!_.length) return err("You must specify the type of resource to get. Use \"kubectl api-resources\" for a complete list of supported resources.");
      if (_[0] === "all") _[0] = "pods,services,deployments,replicasets";
      const tg = target(_); const kinds = tg.multi || [tg.d];
      if (kinds.some(k => !k)) return err(`error: the server doesn't have a resource type "${_[0].split("/")[0]}"`);
      const o = f.$one("o", "output"), sortBy = f.$one("sort-by"); const outs = [];
      if (f.w || f.watch) x.ctx.session.tick(15);
      for (const d of kinds) {
        let objs;
        if (d.kind === "ClusterRole") E.rbacSeed(W, c);
        if (d.kind === "Event") {
          let evs = c.events.filter(e => allNs || e.ns === ns);
          if (f["for"]) { const [k, n] = String(f["for"]).split("/"); evs = evs.filter(e => e.kind === (E.kindOf(k) || {}).kind && e.name === n); }
          if (f.types) { const ts = String(f.types).split(","); evs = evs.filter(e => ts.includes(e.type)); }
          const eo = fieldFilter(evs.slice().sort((p, q) => p.last - q.last).map(e => evObj(W, e)), f);
          if (sortBy) sortObjs(eo, sortBy);
          if (!eo.length) { outs.push(allNs ? "No resources found" : `No events found in ${ns} namespace.`); continue; }
          const fo = formatOut(W, d, eo, o, tg, _, (ob) => ob); if (fo != null) { if (fo.err) return fo; outs.push(fo); continue; }
          outs.push(eventsTable(W, eo.map(e => e._ev), allNs)); continue;
        }
        if (tg.name || (_.length > 1 && !tg.multi)) {
          const names = tg.name ? [tg.name].concat(tg.rest || []) : _.slice(1);
          const k2 = d.kind === "Endpoints" ? "Service" : d.kind; // endpoints are computed live from each Service
          objs = []; for (const n of names) { const ob = E.find(c, k2, n, ns); if (!ob) return nf(d, n); objs.push(ob); }
        } else objs = c.objs.filter(ob => ob.kind === (d.kind === "Endpoints" ? "Service" : d.kind) && (!d.nsd || allNs || ob.metadata.namespace === ns));
        objs = fieldFilter(selFilter(objs, f), f);
        if (d.kind === "Pod") objs = objs.slice().sort((p, q) => p.metadata.name < q.metadata.name ? -1 : 1);
        if (allNs && d.nsd && !sortBy) objs = objs.slice().sort((p, q) => p.metadata.namespace < q.metadata.namespace ? -1 : p.metadata.namespace > q.metadata.namespace ? 1 : 0);
        if (sortBy) { const ys = objs.map(ob => Object.assign(asYaml(W, ob), { __o: ob })); const r = sortObjs(ys, sortBy); if (r) return r; objs = ys.map(y => y.__o); }
        const fo = formatOut(W, d, objs, o, tg, _, (ob) => asYaml(W, ob)); if (fo != null) { if (fo.err) return fo; outs.push(fo); continue; }
        if (!objs.length) { outs.push(d.nsd && !allNs ? `No resources found in ${ns} namespace.` : "No resources found"); continue; }
        const lcols = [].concat(f.L || [], f["label-columns"] || []).filter(v => typeof v === "string").flatMap(v => v.split(",")).filter(Boolean);
        E._lcols = lcols.length ? lcols : null; let t; try { t = rowsFor(W, c, d, objs, o === "wide", allNs && d.nsd, f["show-labels"]); } finally { E._lcols = null; }
        outs.push(kinds.length > 1 ? t.split("\n").map((l, i) => i === 0 ? l : l.replace(/^(\S+)/, m => (d.kind === "Pod" ? "pod/" : d.kind === "Service" ? "service/" : d.kind === "Deployment" ? "deployment.apps/" : d.kind === "ReplicaSet" ? "replicaset.apps/" : d.plural + "/") + m)).join("\n") : t);
      }
      return outs.join("\n\n");
    },
    describe(x) {
      const { W, c, ns, f, _ } = x; const tg = target(_);
      if (!tg || !tg.d) return err(`error: the server doesn't have a resource type "${(_[0] || "").split("/")[0]}"`);
      if (tg.d.kind === "Endpoints") tg.d = E.kindOf("svc");
      let objs = tg.name ? [E.find(c, tg.d.kind, tg.name, ns)] : selFilter(E.list(c, tg.d.kind, tg.d.nsd ? ns : null), f);
      if (tg.name && !objs[0]) { const pre = E.list(c, tg.d.kind, tg.d.nsd ? ns : null).filter(o => o.metadata.name.startsWith(tg.name)); if (pre.length) objs = pre; else return nf(tg.d, tg.name); }
      if (!objs.length) return `No resources found in ${ns} namespace.`;
      return objs.map(o => describe(W, c, o)).join("\n\n\n");
    },
    logs(x) {
      const { W, c, ns, f, _ } = x;
      let ref = _[0]; if (!ref) return err("error: expected 'logs [-f] [-p] (POD | TYPE/NAME) [-c CONTAINER]'.\nPOD or TYPE/NAME is a required argument for the logs command");
      let pods;
      if (f.l || f.selector) pods = selFilter(E.list(c, "Pod", ns), f); else { const p = findPod(W, c, ref, ns); if (!p) return /\//.test(ref) ? nf(E.kindOf(ref.split("/")[0]) || E.kindOf("pod"), ref.split("/")[1]) : err(`error: error from server (NotFound): pods "${ref}" not found in namespace "${ns}"`); pods = [p]; }
      if (f.f || f.follow) x.ctx.session.tick(10);
      return pods.map(p => {
        const cn = f.$one("c", "container"); const i = cn ? p.spec.containers.findIndex(ct => ct.name === cn) : 0;
        if (cn && i < 0) return `error: container ${cn} is not valid for pod ${p.metadata.name}`;
        if (p.spec.containers.length > 1 && !cn && !f["all-containers"]) return `Defaulted container "${p.spec.containers[0].name}" out of: ${p.spec.containers.map(x2 => x2.name).join(", ")}\n` + logsOf(p, f);
        const st = p.status.containerStatuses[i];
        if (f.p || f.previous) { if (!p._sim.prevLogs) return err(`Error from server (BadRequest): previous terminated container "${p.spec.containers[i].name}" in pod "${p.metadata.name}" not found`).out; return p._sim.prevLogs.join("\n"); }
        if (st.state.waiting && /ImagePull|ErrImage/.test(st.state.waiting.reason)) return `Error from server (BadRequest): container "${p.spec.containers[i].name}" in pod "${p.metadata.name}" is waiting to start: trying and failing to pull image`;
        if (st.state.waiting && st.state.waiting.reason === "ContainerCreating") return `Error from server (BadRequest): container "${p.spec.containers[i].name}" in pod "${p.metadata.name}" is waiting to start: ContainerCreating`;
        if (st.state.waiting && st.state.waiting.reason === "CreateContainerConfigError") return `Error from server (BadRequest): container "${p.spec.containers[i].name}" in pod "${p.metadata.name}" is waiting to start: CreateContainerConfigError`;
        if (!p.spec.nodeName) return "";
        return logsOf(p, f);
      }).join("\n");
    },
    apply(x) {
      const { W, c, ns, f, dry } = x; let objs; try { objs = manifests(W, f); } catch (e) { return e; }
      if (!objs.length) return err("error: no objects passed to apply");
      const out = [], errs = [];
      objs.forEach(([file, o]) => { const deny = x.who && objDeny(x, o, file, "apply"); if (deny) { errs.push(deny); return; } if (dry) { const v = validate(o, file); if (v) errs.push(v); else out.push(`${o.kind.toLowerCase()}/${(o.metadata || {}).name} ${E.find(c, o.kind, o.metadata.name, o.metadata.namespace || ns) ? "configured" : "created"} (${dry === true ? "client" : dry} dry run)`); return; } const r = E.applyObj(W, c, o, ns, file, "apply"); if (r.err) errs.push(r.err); else { out.push(r.out); if (E.onApply) E.onApply(W, c, r.obj); } });
      return errs.length ? { err: true, out: out.concat(errs).join("\n") } : out.join("\n");
    },
    create(x) {
      const { W, c, ns, f, _, rest } = x; const what = _[0];
      if (f.f || f.filename) { let objs; try { objs = manifests(W, f); } catch (e) { return e; } const out = [], errs = []; objs.forEach(([file, o]) => { const deny = x.who && objDeny(x, o, file, "create"); if (deny) { errs.push(deny); return; } const r = E.applyObj(W, c, o, ns, file, "create"); if (r.err) errs.push(r.err); else out.push(r.out.replace(/configured|unchanged/, "created")); }); return errs.length ? { err: true, out: out.concat(errs).join("\n") } : out.join("\n"); }
      const name = _[1];
      if (what === "namespace" || what === "ns") { if (x.dry) return dryOut(x, { apiVersion: "v1", kind: "Namespace", metadata: { creationTimestamp: null, name }, spec: {}, status: {} }, `namespace/${name}`); if (E.find(c, "Namespace", name)) return err(`Error from server (AlreadyExists): namespaces "${name}" already exists`); E.put(W, c, { apiVersion: "v1", kind: "Namespace", metadata: { name } }); return `namespace/${name} created`; }
      if (!E.find(c, "Namespace", ns)) return err(`error: failed to create ${what}: namespaces "${ns}" not found`);
      if (what === "deployment" || what === "deploy") {
        if (!f.image) return err("error: required flag(s) \"image\" not set");
        if (E.find(c, "Deployment", name, ns)) return err(`error: failed to create deployment: deployments.apps "${name}" already exists`);
        const d = E.deployment(name, { ns, image: f.image, replicas: f.replicas != null ? +f.replicas : 1, ports: f.port ? [+f.port] : null });
        d.spec.template.spec.containers[0].name = String(f.image).split("/").pop().split(":")[0].replace(/[^a-z0-9-]/g, "-");
        if (x.dry) { const ct = d.spec.template.spec.containers[0]; const ctr = Object.assign({ image: ct.image, name: ct.name }, ct.ports ? { ports: ct.ports } : {}, { resources: {} });
          const md = Object.assign({ creationTimestamp: null, labels: { app: name }, name }, f.$one("n", "namespace") ? { namespace: ns } : {});
          return dryOut(x, { apiVersion: "apps/v1", kind: "Deployment", metadata: md, spec: { replicas: d.spec.replicas, selector: { matchLabels: { app: name } }, strategy: {}, template: { metadata: { creationTimestamp: null, labels: { app: name } }, spec: { containers: [ctr] } } }, status: {} }, `deployment.apps/${name}`); }
        E.put(W, c, d); return `deployment.apps/${name} created`;
      }
      if (what === "configmap" || what === "cm") {
        if (!x.dry && E.find(c, "ConfigMap", name, ns)) return err(`error: failed to create configmap: configmaps "${name}" already exists`);
        const data = {};
        for (const kv of f.$all("from-literal")) { const i = String(kv).indexOf("="); if (i < 0) return err(`error: invalid literal source ${kv}, expected key=value`); data[kv.slice(0, i)] = kv.slice(i + 1); }
        for (const p of f.$all("from-file")) { const [k, path] = String(p).includes("=") ? p.split("=") : [String(p).split("/").pop(), p]; const v = E.read(W, path); if (v == null) return err(`error: error reading ${path}: no such file or directory`); data[k] = v; }
        for (const p of f.$all("from-env-file")) { const v = E.read(W, p); if (v == null) return err(`error: error reading ${p}: no such file or directory`); v.split("\n").forEach(l => { const m = l.match(/^\s*([A-Za-z_][A-Za-z0-9_.-]*)=(.*)$/); if (m) data[m[1]] = m[2]; }); }
        const o = { apiVersion: "v1", kind: "ConfigMap", metadata: { name, namespace: ns }, data };
        if (x.dry) return dryOut(x, { apiVersion: "v1", data, kind: "ConfigMap", metadata: Object.assign({ creationTimestamp: null, name }, f.$one("n", "namespace") ? { namespace: ns } : {}) }, `configmap/${name}`);
        E.put(W, c, o); return `configmap/${name} created`;
      }
      if (what === "secret") {
        const kind = _[1]; const nm = _[2];
        if (!["generic", "tls", "docker-registry"].includes(kind)) return err("error: must specify generic, tls or docker-registry");
        if (!x.dry && E.find(c, "Secret", nm, ns)) return err(`error: failed to create secret secrets "${nm}" already exists`);
        const data = {};
        for (const kv of f.$all("from-literal")) { const i = String(kv).indexOf("="); data[kv.slice(0, i)] = E.b64(kv.slice(i + 1)); }
        for (const p of f.$all("from-file")) { const [k, path] = String(p).includes("=") ? p.split("=") : [String(p).split("/").pop(), p]; const v = E.read(W, path); if (v == null) return err(`error: error reading ${path}: no such file or directory`); data[k] = E.b64(v); }
        if (kind === "docker-registry") data[".dockerconfigjson"] = E.b64(JSON.stringify({ auths: { [f["docker-server"] || "https://index.docker.io/v1/"]: { username: f["docker-username"], password: f["docker-password"] } } }));
        const o = { apiVersion: "v1", kind: "Secret", metadata: { name: nm, namespace: ns }, type: kind === "generic" ? "Opaque" : kind === "tls" ? "kubernetes.io/tls" : "kubernetes.io/dockerconfigjson", data };
        if (x.dry) return E.yaml.dump(o).replace(/\n$/, "");
        E.put(W, c, o); return `secret/${nm} created`;
      }
      if (what === "pdb" || what === "poddisruptionbudget") {
        const sel = {}; String(f.selector || "").split(",").forEach(p => { const [k, v] = p.split("="); if (k) sel[k] = v; });
        const o = { apiVersion: "policy/v1", kind: "PodDisruptionBudget", metadata: { name, namespace: ns }, spec: Object.assign({ selector: { matchLabels: sel } }, f["min-available"] != null ? { minAvailable: /%$/.test(f["min-available"]) ? f["min-available"] : +f["min-available"] } : {}, f["max-unavailable"] != null ? { maxUnavailable: /%$/.test(f["max-unavailable"]) ? f["max-unavailable"] : +f["max-unavailable"] } : {}) };
        E.put(W, c, o); return `poddisruptionbudget.policy/${name} created`;
      }
      return err(`error: this lab's kubectl can create: deployment, namespace, configmap, secret, pdb (or use -f)`);
    },
    delete(x) {
      const { W, c, ns, f, _ } = x;
      if (f.f || f.filename) { let objs; try { objs = manifests(W, f); } catch (e) { return e; } return objs.map(([file, o]) => { const deny = x.who && objDeny(x, o, file, "delete"); if (deny) return deny; const d = E.kindOf(o.kind), ob = E.find(c, o.kind, o.metadata.name, o.metadata.namespace || ns); if (!ob) return `Error from server (NotFound): ${d.plural} "${o.metadata.name}" not found`; delObj(W, c, ob); return `${d.kind.toLowerCase()}${d.api.startsWith("apps") ? ".apps" : ""} "${o.metadata.name}" deleted`; }).join("\n"); }
      const tg = target(_); if (!tg || !tg.d) return err("error: resource(s) were provided, but no name was specified");
      let names = tg.name ? [tg.name].concat(tg.rest || []) : _.slice(1);
      if (f.all) names = E.list(c, tg.d.kind, ns).map(o => o.metadata.name);
      if (f.l || f.selector) names = selFilter(E.list(c, tg.d.kind, ns), f).map(o => o.metadata.name);
      if (!names.length) return err("error: resource(s) were provided, but no name was specified");
      const out = []; let bad = false;
      // --force --grace-period=0 (the "$now" alias): the API object goes at once, without waiting for the kubelet
      const now = f.force && String(f["grace-period"]) === "0";
      if (now) out.push("Warning: Immediate deletion does not wait for confirmation that the running resource has been terminated. The resource may continue to run on the cluster indefinitely.");
      names.forEach(n => { const ob = E.find(c, tg.d.kind, n, ns); if (!ob) { bad = true; out.push(nf(tg.d, n).out); return; } if (now && ob.kind === "Pod") { E.del(c, ob); out.push(`pod "${n}" force deleted`); return; } delObj(W, c, ob); out.push(`${tg.d.kind.toLowerCase()}${tg.d.api.startsWith("apps") ? ".apps" : ""} "${n}" deleted`); });
      return bad ? { err: true, out: out.join("\n") } : out.join("\n");
    },
    run(x) {
      const { W, c, ns, f, _, rest } = x; const name = _[0];
      if (!name || !f.image) return err("error: required flag(s) \"image\" not set");
      if (E.find(c, "Pod", name, ns)) return err(`Error from server (AlreadyExists): pods "${name}" already exists`);
      const env = f.$all("env").map(kv => { const i = kv.indexOf("="); return { name: kv.slice(0, i), value: kv.slice(i + 1) }; });
      const p = { apiVersion: "v1", kind: "Pod", metadata: { name, namespace: ns, labels: Object.assign({ run: name }, labelsArg(f.labels)) }, spec: { containers: [Object.assign({ name, image: f.image }, f.port ? { ports: [{ containerPort: +f.port }] } : {}, env.length ? { env } : {})], restartPolicy: f.restart || "Always" } };
      if (x.dry) { const ct = p.spec.containers[0]; return dryOut(x, { apiVersion: "v1", kind: "Pod", metadata: Object.assign({ creationTimestamp: null, labels: p.metadata.labels, name }, f.$one("n", "namespace") ? { namespace: ns } : {}), spec: { containers: [Object.assign({}, ct.env ? { env: ct.env } : {}, { image: ct.image, name }, ct.ports ? { ports: ct.ports } : {}, rest && rest.length && !(f.rm || f.i || f.t) ? { command: rest } : {}, { resources: {} })], dnsPolicy: "ClusterFirst", restartPolicy: p.spec.restartPolicy }, status: {} }, `pod/${name}`); }
      if (rest && rest.length && !(f.rm || f.i || f.it || f.t)) p.spec.containers[0].command = rest;
      if (rest && rest.length && (f.rm || f.i || f.it || f.t)) {
        // a throwaway debug pod: run the command from inside the cluster, then clean up
        const tmp = Object.assign(E.clone(p), {}); E.put(W, c, tmp); tmp.spec.nodeName = (E.list(c, "Node").find(E.nodeReady) || { metadata: { name: "node" } }).metadata.name; tmp.status.phase = "Running"; tmp._sim.stage = "debug"; tmp.status.podIP = "10.244.9." + (c.ipSeq++ % 250 + 2);
        const r = x.ctx.exec(rest, { from: { kind: "pod", pod: tmp, cluster: c.name } });
        E.del(c, tmp);
        return { err: r.err, code: r.code, out: (r.out || "") + (f.rm ? `\npod "${name}" deleted from ${ns} namespace` : "") };
      }
      { const deny = E.admitPod(W, c, p); if (deny) return err(`Error from server (Forbidden): pods "${name}" is forbidden: ${deny}`); }
      E.put(W, c, p); return `pod/${name} created`;
    },
    exec(x) {
      const { W, c, ns, f, _, rest } = x; const p = findPod(W, c, _[0], ns);
      if (!p) return err(`Error from server (NotFound): pods "${_[0]}" not found`);
      if (!rest || !rest.length) return err("error: you must specify at least one command for the container");
      if (p.status.phase !== "Running" || !p.status.containerStatuses.some(s => s.state.running)) return err(`error: unable to upgrade connection: container not found ("${p.spec.containers[0].name}")`);
      const cn = f.$one("c", "container"); const ct = cn ? p.spec.containers.find(y => y.name === cn) : p.spec.containers[0];
      if (cn && !ct) return err(`error: unable to upgrade connection: container ${cn} not found in pod ${p.metadata.name}`);
      if (rest.length === 1 && /^(\/bin\/)?(sh|bash|ash)$/.test(rest[0])) {
        if (!(f.i || f.stdin)) return ""; // without -i the shell has no input and exits at once, like the real thing
        return E.enterPodShell(W, c, p, ct, p.spec.containers.length > 1 && !cn ? `Defaulted container "${ct.name}" out of: ${p.spec.containers.map(y => y.name).join(", ")}` : "");
      }
      return x.ctx.exec(rest, { from: { kind: "pod", pod: p, cluster: c.name, container: ct } });
    },
    expose(x) {
      const { W, c, ns, f, _ } = x; const tg = target(_);
      if (!tg || !tg.d) return err("error: You must provide one or more resources by argument or filename.");
      const ob = E.find(c, tg.d.kind, tg.name, ns); if (!ob) return nf(tg.d, tg.name);
      const name = f.name || tg.name; if (E.find(c, "Service", name, ns)) return err(`Error from server (AlreadyExists): services "${name}" already exists`);
      const sel = ob.kind === "Pod" ? ob.metadata.labels : E.get(ob, "spec.selector.matchLabels");
      const port = f.port || E.get(ob, ob.kind === "Pod" ? "spec.containers.0.ports.0.containerPort" : "spec.template.spec.containers.0.ports.0.containerPort");
      if (!port) return err(`error: couldn't find port via --port flag or introspection\nSee 'kubectl expose -h' for help and examples`);
      const tp = f["target-port"] ? (isNaN(+f["target-port"]) ? f["target-port"] : +f["target-port"]) : +port;
      const s = E.service(name, { ns, selector: E.clone(sel), type: f.type || "ClusterIP", ports: [{ port: +port, targetPort: tp, protocol: "TCP" }] });
      if (x.dry) return dryOut(x, { apiVersion: "v1", kind: "Service", metadata: { creationTimestamp: null, labels: E.clone(ob.metadata.labels || {}), name }, spec: { ports: [{ port: +port, protocol: "TCP", targetPort: tp }], selector: E.clone(sel), ...(f.type ? { type: f.type } : {}) }, status: { loadBalancer: {} } }, `service/${name}`);
      E.put(W, c, s); return `service/${name} exposed`;
    },
    scale(x) {
      const { W, c, ns, f, _ } = x; const tg = target(_); if (f.replicas == null) return err("error: required flag(s) \"replicas\" not set");
      const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return tg && tg.d ? nf(tg.d, tg.name) : err("error: resource(s) were provided, but no name was specified");
      if (E.onScale && E.onScale(W, c, ob)) {/* gitops note */}
      ob.spec.replicas = +f.replicas; ob.metadata.generation++; return `${ob.kind.toLowerCase()}.apps/${ob.metadata.name} scaled`;
    },
    set(x) {
      const { W, c, ns, f, _ } = x;
      if (_[0] === "image") {
        const tg = target(_.slice(1)); const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return tg && tg.d ? nf(tg.d, tg.name) : err("error: you must specify a resource");
        const pairs = (tg.rest || []).concat(tg.name && _[1].includes("/") ? _.slice(2) : _.slice(3)).filter(p => p.includes("="));
        if (!pairs.length) return err("error: at least one image update is required");
        for (const pr of pairs) { const [cn, img] = pr.split("="); const ct = ob.spec.template.spec.containers.find(y => y.name === cn || cn === "*"); if (!ct) return err(`error: unable to find container named "${cn}"`); ct.image = img; }
        if (f.record) { ob.metadata.annotations = ob.metadata.annotations || {}; ob.metadata.annotations["kubernetes.io/change-cause"] = `kubectl set image ${_.slice(1).join(" ")} --record=true`; }
        ob.metadata.generation++; return `${ob.kind.toLowerCase()}.apps/${ob.metadata.name} image updated`;
      }
      if (_[0] === "env") {
        const tg = target(_.slice(1)); const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return err("error: you must specify a resource");
        const pairs = _.slice(tg.name && _[1].includes("/") ? 2 : 3); const ct = ob.spec.template.spec.containers[0];
        pairs.forEach(pr => { if (pr.endsWith("-")) { ct.env = (ct.env || []).filter(e => e.name !== pr.slice(0, -1)); return; } const i = pr.indexOf("="); const k = pr.slice(0, i), v = pr.slice(i + 1); ct.env = (ct.env || []).filter(e => e.name !== k).concat([{ name: k, value: v }]); });
        if (f.from) { const [k, n] = String(f.from).split("/"); ct.envFrom = (ct.envFrom || []).concat([E.kindOf(k).kind === "Secret" ? { secretRef: { name: n } } : { configMapRef: { name: n } }]); }
        return `${ob.kind.toLowerCase()}.apps/${ob.metadata.name} env updated`;
      }
      if (_[0] === "resources") {
        const tg = target(_.slice(1)); const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return err("error: you must specify a resource");
        const ct = ob.spec.template.spec.containers[0]; ct.resources = ct.resources || {};
        const kv = (s) => { const o = {}; String(s || "").split(",").filter(Boolean).forEach(p => { const [k, v] = p.split("="); o[k] = v; }); return o; };
        if (f.requests) ct.resources.requests = Object.assign({}, ct.resources.requests || {}, kv(f.requests));
        if (f.limits) ct.resources.limits = Object.assign({}, ct.resources.limits || {}, kv(f.limits));
        const v = validate(ob, "STDIN"); if (v) return err(v);
        return `${ob.kind.toLowerCase()}.apps/${ob.metadata.name} resource requirements updated`;
      }
      return err("error: this lab's kubectl understands: set image, set env, set resources");
    },
    rollout(x) {
      const { W, c, ns, f, _ } = x; const sub = _[0], tg = target(_.slice(1));
      const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return tg && tg.d ? nf(tg.d, tg.name) : err("error: required resource not specified");
      const rss = owned(c, "ReplicaSet", ob).sort((a, b) => +a.metadata.annotations["deployment.kubernetes.io/revision"] - +b.metadata.annotations["deployment.kubernetes.io/revision"]);
      if (sub === "status") {
        const lines = []; const tmo = f.timeout ? E.durSec(String(f.timeout).replace(/s$/, "") + "s") : 90;
        for (let i = 0; i <= tmo; i += 5) {
          const s = ob.status || {}, want = ob.spec.replicas;
          const stalled = (s.conditions || []).some(cd => cd.reason === "ProgressDeadlineExceeded");
          if (stalled) { lines.push(`error: deployment "${ob.metadata.name}" exceeded its progress deadline`); return { err: true, out: lines.join("\n") }; }
          if ((s.updatedReplicas || 0) < want) lines.push(`Waiting for deployment "${ob.metadata.name}" rollout to finish: ${s.updatedReplicas || 0} out of ${want} new replicas have been updated...`);
          else if ((s.replicas || 0) > (s.updatedReplicas || 0)) lines.push(`Waiting for deployment "${ob.metadata.name}" rollout to finish: ${(s.replicas || 0) - (s.updatedReplicas || 0)} old replicas are pending termination...`);
          else if ((s.availableReplicas || 0) < want) lines.push(`Waiting for deployment "${ob.metadata.name}" rollout to finish: ${s.availableReplicas || 0} of ${want} updated replicas are available...`);
          else { lines.push(`deployment "${ob.metadata.name}" successfully rolled out`); return [...new Set(lines)].join("\n"); }
          x.ctx.session.tick(5);
        }
        return { err: true, out: [...new Set(lines)].join("\n") + `\nerror: timed out waiting for the condition` };
      }
      if (sub === "history") {
        if (f["revision"]) { const r = rss.find(y => y.metadata.annotations["deployment.kubernetes.io/revision"] === String(f.revision)); if (!r) return err(`error: unable to find the specified revision`); return `deployment.apps/${ob.metadata.name} with revision #${f.revision}\nPod Template:\n  Labels:\t${Object.entries(r.spec.template.metadata.labels).map(([k, v]) => k + "=" + v).join("\n\t")}\n  Containers:\n   ${r.spec.template.spec.containers[0].name}:\n    Image:\t${r.spec.template.spec.containers[0].image}`; }
        return `deployment.apps/${ob.metadata.name}\n` + E.table(["REVISION", "CHANGE-CAUSE"], rss.map(r => [r.metadata.annotations["deployment.kubernetes.io/revision"], r.metadata.annotations["kubernetes.io/change-cause"] || "<none>"]));
      }
      if (sub === "undo") {
        const cur = rss[rss.length - 1]; const want = f["to-revision"] ? rss.find(r => r.metadata.annotations["deployment.kubernetes.io/revision"] === String(f["to-revision"])) : rss[rss.length - 2];
        if (!want) return err(`error: no rollout history found for deployment "${ob.metadata.name}"`);
        const tpl = E.clone(want.spec.template); delete tpl.metadata.labels["pod-template-hash"]; ob.spec.template = tpl; ob.metadata.generation++;
        if (ob.metadata.annotations) delete ob.metadata.annotations["kubernetes.io/change-cause"];
        if (E.onScale) E.onScale(W, c, ob);
        return `deployment.apps/${ob.metadata.name} rolled back`;
      }
      if (sub === "restart") { ob.spec.template.metadata.annotations = Object.assign({}, ob.spec.template.metadata.annotations || {}, { "kubectl.kubernetes.io/restartedAt": E.iso(W) }); ob.metadata.generation++; return `deployment.apps/${ob.metadata.name} restarted`; }
      if (sub === "pause" || sub === "resume") return `deployment.apps/${ob.metadata.name} ${sub}d`;
      return err("error: unknown rollout subcommand (status, history, undo, restart)");
    },
    edit(x) {
      const { W, c, ns, _ } = x; const tg = target(_); const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return tg && tg.d ? nf(tg.d, tg.name) : err("error: you must specify a resource");
      const path = `/tmp/kubectl-edit-${ob.kind.toLowerCase()}-${ob.metadata.name}.yaml`; const y = asYaml(W, ob); delete y.status;
      const h = E.host(W); h.fs[path] = "# Please edit the object below. Lines beginning with a '#' will be ignored.\n# Save to apply the change (like closing the editor in a real kubectl edit).\n" + E.yaml.dump(y);
      W.editApply = W.editApply || {}; W.editApply[path] = { cluster: c.name, ns: ob.metadata.namespace };
      return { open: path, out: E.tx(W)(`(opened ${ob.kind.toLowerCase()}/${ob.metadata.name} in the editor: change it and press Save to apply)`, `(${ob.kind.toLowerCase()}/${ob.metadata.name} נפתח בעורך: שנה ולחץ Save כדי להחיל)`) };
    },
    patch(x) {
      const { W, c, ns, f, _ } = x; const tg = target(_); const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return tg && tg.d ? nf(tg.d, tg.name) : err("error: you must specify a resource");
      let p; try { p = JSON.parse(f.$one("p", "patch")); } catch (e) { try { p = E.yaml.parse(f.$one("p", "patch")); } catch (e2) { return err(`error: unable to parse "${f.p}": yaml: did not find expected node content`); } }
      if (f.type === "json") return err("error: this simulator supports merge patches only (no --type=json)");
      const n = E.merge(ob, p); const v = validate(n, "patch"); if (v) return err(v);
      const r = E.applyObj(W, c, Object.assign(n, { status: ob.status }), ns, "patch"); if (r.err) return err(r.err);
      return `${ob.kind.toLowerCase()}${E.kindOf(ob.kind).api.startsWith("apps") ? ".apps" : ""}/${ob.metadata.name} patched`;
    },
    label(x) { return labelOrAnn(x, "labels"); },
    annotate(x) { return labelOrAnn(x, "annotations"); },
    top(x) {
      const { W, c, ns, allNs, f, _ } = x; const what = E.kindOf(_[0]);
      if (!what || !/^(Pod|Node)$/.test(what.kind)) return err(`error: unknown command "${_[0] || ""}" for "kubectl top"\nAvailable Commands:\n  node        Display resource (CPU/memory) usage of nodes\n  pod         Display resource (CPU/memory) usage of pods`);
      const sb = f.$one("sort-by"); if (sb && !/^(cpu|memory)$/.test(sb)) return err(`error: --sort-by accepts only cpu or memory`);
      const order = (rows, ci, mi) => sb ? rows.sort((p, q) => sb === "cpu" ? q[ci] - p[ci] : q[mi] - p[mi]) : rows;
      if (what.kind === "Node") {
        let rows = selFilter(E.list(c, "Node"), f).filter(n => !_[1] || n.metadata.name === _[1]).map(n => { const u = usageOnNode(W, c, n); return [n.metadata.name, u.cpu, Math.round(100 * u.cpu / E.cpu(n.status.allocatable.cpu)), Math.round(u.mem), Math.round(100 * u.mem / E.mem(n.status.allocatable.memory))]; });
        rows = order(rows, 1, 3);
        return E.table(["NAME", "CPU(cores)", "CPU(%)", "MEMORY(bytes)", "MEMORY(%)"], rows.map(r => [r[0], r[1] + "m", r[2] + "%", r[3] + "Mi", r[4] + "%"]));
      }
      const pods = selFilter(E.list(c, "Pod", allNs ? null : ns), f).filter(p => p.status.phase === "Running" && (!_[1] || p.metadata.name === _[1]));
      if (_[1] && !pods.length) return err(`error: metrics not available yet`);
      if (!pods.length) return allNs ? "No resources found" : `No resources found in ${ns} namespace.`;
      if (f.containers) return E.table((allNs ? ["NAMESPACE"] : []).concat(["POD", "NAME", "CPU(cores)", "MEMORY(bytes)"]), pods.flatMap(p => p.spec.containers.map((ct, i) => { const u = podUsage(W, p, i); return (allNs ? [p.metadata.namespace] : []).concat([p.metadata.name, ct.name, u.cpu + "m", Math.round(u.mem) + "Mi"]); })));
      let rows = pods.map(p => { const u = podUsage(W, p); return [p.metadata.namespace, p.metadata.name, u.cpu, Math.round(u.mem)]; });
      rows = order(rows, 2, 3);
      return E.table((allNs ? ["NAMESPACE"] : []).concat(["NAME", "CPU(cores)", "MEMORY(bytes)"]), rows.map(r => (allNs ? [r[0]] : []).concat([r[1], r[2] + "m", r[3] + "Mi"])));
    },
    cordon(x) { const n = E.find(x.c, "Node", x._[0]); if (!n) return nf(E.kindOf("node"), x._[0]); n.spec.unschedulable = true; return `node/${n.metadata.name} cordoned`; },
    uncordon(x) { const n = E.find(x.c, "Node", x._[0]); if (!n) return nf(E.kindOf("node"), x._[0]); n.spec.unschedulable = false; return `node/${n.metadata.name} uncordoned`; },
    drain(x) {
      const { W, c, f, _ } = x; const n = E.find(c, "Node", _[0]); if (!n) return nf(E.kindOf("node"), _[0]);
      n.spec.unschedulable = true; const out = [`node/${n.metadata.name} cordoned`];
      const pods = E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name && !p.metadata.deletionTimestamp);
      const ds = pods.filter(p => (p.metadata.ownerReferences || []).some(r => r.kind === "DaemonSet"));
      const bare = pods.filter(p => !(p.metadata.ownerReferences || []).length);
      if (ds.length && !f["ignore-daemonsets"]) return { err: true, out: out.concat([`error: unable to drain node "${n.metadata.name}" due to error: cannot delete DaemonSet-managed Pods (use --ignore-daemonsets to ignore): ${ds.map(p => p.metadata.namespace + "/" + p.metadata.name).join(", ")}, continuing command...`, "There are pending nodes to be drained:", " " + n.metadata.name]).join("\n") };
      if (bare.length && !f.force) return { err: true, out: out.concat([`error: unable to drain node "${n.metadata.name}" due to error: cannot delete Pods that declare no controller (use --force to override): ${bare.map(p => p.metadata.namespace + "/" + p.metadata.name).join(", ")}, continuing command...`]).join("\n") };
      if (ds.length) out.push(`Warning: ignoring DaemonSet-managed Pods: ${ds.map(p => p.metadata.namespace + "/" + p.metadata.name).join(", ")}`);
      const todo = pods.filter(p => !ds.includes(p));
      let blocked = [];
      for (let round = 0; round < 6 && todo.length; round++) {
        blocked = [];
        todo.slice().forEach(p => {
          const pdb = E.list(c, "PodDisruptionBudget", p.metadata.namespace).find(b => E.labelsMatch(p.metadata.labels, E.get(b, "spec.selector.matchLabels")));
          if (pdb && pdbAllowed(c, pdb) < 1) { blocked.push(p); out.push(`error when evicting pods/"${p.metadata.name}" -n "${p.metadata.namespace}" (will retry after 5s): Cannot evict pod as it would violate the pod's disruption budget.`); return; }
          out.push(`evicting pod ${p.metadata.namespace}/${p.metadata.name}`); p.metadata.deletionTimestamp = W.now; todo.splice(todo.indexOf(p), 1);
          out.push(`pod/${p.metadata.name} evicted`);
        });
        if (!todo.length) break;
        x.ctx.session.tick(10);
      }
      if (blocked.length) { out.push(`There are pending pods in node "${n.metadata.name}" when an error occurred: [error when evicting pods/"${blocked[0].metadata.name}" -n "${blocked[0].metadata.namespace}": global timeout reached: 1m0s]`); return { err: true, out: out.join("\n") }; }
      out.push(`node/${n.metadata.name} drained`); return out.join("\n");
    },
    taint(x) {
      const { c, _ } = x; if (_[0] !== "nodes" && _[0] !== "node" && _[0] !== "no") return err("error: taint applies to nodes: kubectl taint nodes <name> key=value:Effect");
      const names = _[1] === "--all" ? E.list(c, "Node").map(n => n.metadata.name) : [_[1]];
      for (const nm of names) {
        const n = E.find(c, "Node", nm); if (!n) return nf(E.kindOf("node"), nm);
        for (const spec of _.slice(2)) {
          const rm = spec.endsWith("-"), s = rm ? spec.slice(0, -1) : spec; const m = s.match(/^([^=:]+)(?:=([^:]*))?(?::(NoSchedule|PreferNoSchedule|NoExecute))?$/);
          if (!m) return err(`error: invalid taint spec: ${spec}`);
          if (rm) { const before = (n.spec.taints || []).length; n.spec.taints = (n.spec.taints || []).filter(t => !(t.key === m[1] && (!m[3] || t.effect === m[3]))); if (before === n.spec.taints.length) return err(`error: taint "${s}" not found`); }
          else { if (!m[3]) return err("error: at least one taint update is required"); n.spec.taints = (n.spec.taints || []).filter(t => !(t.key === m[1] && t.effect === m[3])).concat([Object.assign({ key: m[1], effect: m[3] }, m[2] != null ? { value: m[2] } : {})]);
            if (m[3] === "NoExecute") E.list(c, "Pod").filter(p => p.spec.nodeName === nm && !tolOK(p, { key: m[1], value: m[2], effect: "NoExecute" })).forEach(p => { p.metadata.deletionTimestamp = x.W.now; }); }
        }
      }
      return names.map(n => `node/${n} ${_.slice(2).some(s => s.endsWith("-")) ? "untainted" : "tainted"}`).join("\n");
    },
    "port-forward"(x) {
      const { W, c, ns, _ } = x; const ref = _[0], spec = _[1]; if (!ref || !spec) return err("error: TYPE/NAME and list of ports are required for port-forward");
      const [l, r] = spec.includes(":") ? spec.split(":").map(Number) : [+spec, +spec];
      const fw = { local: l, remote: r, cluster: c.name, ns, host: W.at };
      if (/^(svc|service)\//.test(ref)) { const s = E.find(c, "Service", ref.split("/")[1], ns); if (!s) return nf(E.kindOf("svc"), ref.split("/")[1]); if (!(s.spec.ports || []).some(p => p.port === r)) return err(`error: Service ${s.metadata.name} does not have a service port ${r}`); if (!E.endpoints(W, c, s).length) return err(`error: unable to forward port because pod is not running. Current status=Pending`); fw.svc = s.metadata.name; }
      else { const p = findPod(W, c, ref, ns); if (!p) return err(`Error from server (NotFound): pods "${ref}" not found`); if (p.status.phase !== "Running") return err(`error: unable to forward port because pod is not running. Current status=${p.status.phase}`); fw.pod = p.metadata.name; }
      W.forwards = W.forwards.filter(y => y.local !== l); W.forwards.push(fw);
      return `Forwarding from 127.0.0.1:${l} -> ${r}\nForwarding from [::1]:${l} -> ${r}\n` + E.tx(W)(`(the simulator keeps this forward open in the background: try curl localhost:${l})`, `(הסימולטור משאיר את ה-forward פתוח ברקע: נסה curl localhost:${l})`);
    },
    "api-resources"(x) { return E.table(["NAME", "SHORTNAMES", "APIVERSION", "NAMESPACED", "KIND"], KINDS.map(([k, pl, sh, nsd, api]) => [pl, sh.filter(s => s.length < k.length).join(","), api, String(nsd), k])); },
    explain(x) { return explainCmd(x); },
    wait(x) { const { W, c, ns, f, _ } = x; const forC = String(f["for"] || ""); for (let i = 0; i < 24; i++) { const tg = target(_); const objs = tg.name ? [E.find(c, tg.d.kind, tg.name, ns)].filter(Boolean) : selFilter(E.list(c, tg.d.kind, ns), f); if (objs.length && objs.every(o => /condition=ready/i.test(forC) ? (o.kind === "Pod" ? podReady(o) : true) : /condition=available/i.test(forC) ? ((o.status || {}).availableReplicas || 0) >= o.spec.replicas : true)) return objs.map(o => `${o.kind.toLowerCase()}/${o.metadata.name} condition met`).join("\n"); x.ctx.session.tick(5); } return err("error: timed out waiting for the condition"); },
    events(x) { return VERBS.get(Object.assign({}, x, { _: ["events"] })); }, // kubectl events [--for kind/name] [--types=Warning]
    "cluster-info"(x) { return `Kubernetes control plane is running at ${x.c.server}\nCoreDNS is running at ${x.c.server}/api/v1/namespaces/kube-system/services/kube-dns:dns/proxy`; },
    diff(x) { const { W, c, ns, f } = x; let objs; try { objs = manifests(W, f); } catch (e) { return e; } const out = []; objs.forEach(([, o]) => { const ex = E.find(c, o.kind, o.metadata.name, o.metadata.namespace || ns); const a = ex ? E.yaml.dump({ spec: ex.spec, data: ex.data }).split("\n") : [], b = E.yaml.dump({ spec: o.spec, data: o.data }).split("\n"); const d = b.filter(l => !a.includes(l)).map(l => "+" + l).concat(a.filter(l => !b.includes(l)).map(l => "-" + l)); if (d.length) out.push(`diff -u -N /tmp/LIVE/${o.kind.toLowerCase()}.${o.metadata.name} /tmp/MERGED/${o.kind.toLowerCase()}.${o.metadata.name}`, ...d); }); return out.length ? { code: 1, out: out.join("\n") } : ""; },
    autoscale(x) { const { W, c, ns, f, _ } = x; const tg = target(_); const ob = tg && tg.d && E.find(c, tg.d.kind, tg.name, ns); if (!ob) return err("error: you must specify a resource"); E.put(W, c, { apiVersion: "autoscaling/v2", kind: "HorizontalPodAutoscaler", metadata: { name: ob.metadata.name, namespace: ns }, spec: { scaleTargetRef: { apiVersion: "apps/v1", kind: ob.kind, name: ob.metadata.name }, minReplicas: +(f.min || 1), maxReplicas: +f.max, metrics: [{ type: "Resource", resource: { name: "cpu", target: { type: "Utilization", averageUtilization: +(f["cpu-percent"] || 80) } } }] } }); return `horizontalpodautoscaler.autoscaling/${ob.metadata.name} autoscaled`; },
    debug(x) { return err("error: kubectl debug is not in this simulator: use kubectl exec, or kubectl run tmp --rm -it --image=busybox -- <command>"); }
  };
  function labelsArg(s) { const o = {}; String(s || "").split(",").filter(Boolean).forEach(p => { const [k, v] = p.split("="); o[k] = v; }); return o; }
  function labelOrAnn(x, field) {
    const { W, c, ns, f, _ } = x; const tg = target(_);
    if (!tg || !tg.d) return err("error: one or more resources must be specified as <resource> <name> or <resource>/<name>");
    let objs = tg.name ? [E.find(c, tg.d.kind, tg.name, ns)] : selFilter(E.list(c, tg.d.kind, tg.d.nsd ? ns : null), f);
    if (f.all) objs = E.list(c, tg.d.kind, tg.d.nsd ? ns : null);
    if (!objs[0]) return nf(tg.d, tg.name);
    const pairs = (tg.name && _[0].includes("/") ? _.slice(1) : _.slice(2)).filter(p => /=|-$/.test(p));
    for (const o of objs) {
      o.metadata[field] = Object.assign({}, o.metadata[field] || {});
      for (const pr of pairs) {
        if (pr.endsWith("-") && !pr.includes("=")) { delete o.metadata[field][pr.slice(0, -1)]; continue; }
        const i = pr.indexOf("="), k = pr.slice(0, i), v = pr.slice(i + 1);
        if (o.metadata[field][k] != null && o.metadata[field][k] !== v && !f.overwrite) return err(`error: '${k}' already has a value (${o.metadata[field][k]}), and --overwrite is false`);
        o.metadata[field][k] = v;
      }
    }
    return objs.map(o => `${o.kind.toLowerCase()}/${o.metadata.name} ${field === "labels" ? "labeled" : "annotated"}`).join("\n");
  }
  function delObj(W, c, ob) {
    if (ob.kind === "Pod") { ob.metadata.deletionTimestamp = W.now; return; }
    if (ob.kind === "Namespace") { c.objs.filter(o => o.metadata.namespace === ob.metadata.name).forEach(o => { if (o.kind === "Pod") o.metadata.deletionTimestamp = W.now; else E.del(c, o); }); }
    if (ob.kind === "Node") { E.list(c, "Pod").filter(p => p.spec.nodeName === ob.metadata.name).forEach(p => E.del(c, p)); const nc = E.list(c, "NodeClaim").find(x => x.status.nodeName === ob.metadata.name); if (nc) E.del(c, nc); }
    if (ob.kind === "NodeClaim") { const n = E.find(c, "Node", ob.status.nodeName); if (n) { E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name).forEach(p => E.del(c, p)); E.del(c, n); } }
    if (ob.kind === "NodePool") { E.list(c, "NodeClaim").filter(x => x.metadata.labels["karpenter.sh/nodepool"] === ob.metadata.name).forEach(x => delObj(W, c, x)); }
    if (E.onDelete) E.onDelete(W, c, ob);
    E.del(c, ob);
  }
  E.delObj = delObj;
  function logsOf(p, f) { let l = (p._sim.logs || []).slice(); if (f.tail != null && +f.tail >= 0) l = l.slice(-f.tail); return l.join("\n"); }
  function podUsage(W, p, only) {
    const out = { cpu: 0, mem: 0 };
    p.spec.containers.forEach((ct, i) => { if (only != null && i !== only) return; const st = p.status.containerStatuses[i]; if (!st.state.running) return; const prof = E.imageProfile(W, ct.image) || {}; const env = (p._sim.env || [])[i] || {}; const lim = E.mem(E.get(ct, "resources.limits.memory")); const need = E.memNeed(prof, env); const up = W.now - st.state.running.at; out.cpu += prof.cpu != null ? prof.cpu : 5; out.mem += lim && need > lim ? Math.min(lim - 1, need * Math.min(1, up / 4)) : need; });
    out.cpu = Math.round(out.cpu); return out;
  }
  E.podUsage = podUsage;
  function usageOnNode(W, c, n) { return E.list(c, "Pod").filter(p => p.spec.nodeName === n.metadata.name).reduce((a, p) => { const u = podUsage(W, p); a.cpu += u.cpu; a.mem += u.mem; return a; }, { cpu: 120, mem: 600 }); }

  // commands inside a pod: env, cat of mounted files, curl, nslookup (from the core, using the pod as "from")
  const inPod = (ctx) => ctx.from && ctx.from.kind === "pod" && ctx.from.pod.spec ? ctx.from : null;
  ["env", "printenv"].forEach(nm => { const base = C[nm]; C[nm] = (a, ctx) => { const fp = inPod(ctx); if (!fp) return base(a, ctx); const i = Math.max(0, fp.pod.spec.containers.indexOf(fp.container || fp.pod.spec.containers[0])); const env = Object.assign({ PATH: "/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin" }, (fp.pod._sim.env || [])[i] || {}); if (a[1]) return env[a[1]] != null ? env[a[1]] : { code: 1, out: "" }; return Object.entries(env).map(([k, v]) => `${k}=${v}`).join("\n"); }; });
  { const base = C.cat; C.cat = (a, ctx) => { const fp = inPod(ctx); if (!fp) return base(a, ctx); const c = ctx.W.clusters[fp.cluster]; const fl = E.podFiles(ctx.W, c, fp.pod, fp.container || fp.pod.spec.containers[0]); return a.slice(1).map(p => { if (fl[p] != null) return fl[p].replace(/\n$/, ""); if (p === "/etc/resolv.conf") return `search ${fp.pod.metadata.namespace}.svc.cluster.local svc.cluster.local cluster.local\nnameserver 10.96.0.10\noptions ndots:5`; if (p === "/etc/hostname") return fp.pod.metadata.name; throw { err: true, out: `cat: can't open '${p}': No such file or directory` }; }).join("\n"); }; }
  { const base = C.ls; C.ls = (a, ctx) => { const fp = inPod(ctx); if (!fp) return base(a, ctx); const c = ctx.W.clusters[fp.cluster]; const fl = E.podFiles(ctx.W, c, fp.pod, fp.container || fp.pod.spec.containers[0]); const d = (a.slice(1).find(x => !x.startsWith("-")) || "/").replace(/\/$/, ""); const names = [...new Set(Object.keys(fl).filter(k => k.startsWith(d + "/")).map(k => k.slice(d.length + 1).split("/")[0]))]; return names.length ? names.join("  ") : d === "" ? "bin  dev  etc  home  proc  root  sys  tmp  usr  var" : { err: true, out: `ls: ${d}: No such file or directory` }; }; }
  C.sh = C.bash = (a, ctx) => { const i = a.indexOf("-c"); if (i < 0) return { err: true, out: "(interactive shells are not simulated: use sh -c \"command\")" }; const line = a.slice(i + 1).join(" "); const toks = E.tokenize(line).filter(x => typeof x === "string"); return ctx.exec(toks, ctx); };
  C.exit = (a, ctx) => { if (E.host(ctx.W).parent) { const p = E.host(ctx.W).parent; E.host(ctx.W).parent = null; ctx.W.at = p; return "logout\nConnection to remote host closed."; } return ""; };

  // ======================================================================
  // RBAC: Roles, ClusterRoles, bindings, ServiceAccounts, and real authorization for --as
  // ======================================================================
  const RBAC_API = "rbac.authorization.k8s.io/v1";
  const VIEW_RES = [["", ["pods", "pods/log", "pods/status", "services", "endpoints", "configmaps", "serviceaccounts", "persistentvolumeclaims", "events", "namespaces", "resourcequotas", "limitranges", "replicationcontrollers"]], ["apps", ["deployments", "deployments/scale", "replicasets", "statefulsets", "daemonsets"]], ["autoscaling", ["horizontalpodautoscalers"]], ["batch", ["jobs", "cronjobs"]], ["policy", ["poddisruptionbudgets"]], ["networking.k8s.io", ["ingresses", "networkpolicies"]]];
  const EDIT_RES = [["", ["pods", "pods/exec", "pods/attach", "pods/portforward", "pods/eviction", "services", "configmaps", "secrets", "serviceaccounts", "serviceaccounts/token", "persistentvolumeclaims", "replicationcontrollers"]], ["apps", ["deployments", "deployments/scale", "deployments/rollback", "replicasets", "replicasets/scale", "statefulsets", "statefulsets/scale", "daemonsets"]], ["autoscaling", ["horizontalpodautoscalers"]], ["batch", ["jobs", "cronjobs"]], ["policy", ["poddisruptionbudgets"]], ["networking.k8s.io", ["ingresses", "networkpolicies"]]];
  const RO = ["get", "list", "watch"], RW = ["create", "delete", "deletecollection", "patch", "update"];
  const BUILTIN_CR = {
    "cluster-admin": [{ apiGroups: ["*"], resources: ["*"], verbs: ["*"] }, { nonResourceURLs: ["*"], verbs: ["*"] }],
    view: VIEW_RES.map(([g, r]) => ({ apiGroups: [g], resources: r, verbs: RO })),
    edit: VIEW_RES.map(([g, r]) => ({ apiGroups: [g], resources: r, verbs: RO })).concat([{ apiGroups: [""], resources: ["secrets"], verbs: RO }], EDIT_RES.map(([g, r]) => ({ apiGroups: [g], resources: r, verbs: RW }))),
    admin: null
  };
  BUILTIN_CR.admin = BUILTIN_CR.edit.concat([{ apiGroups: ["rbac.authorization.k8s.io"], resources: ["roles", "rolebindings"], verbs: RO.concat(RW) }]);
  // the default ClusterRoles every cluster ships with (added the first time a lab touches RBAC)
  E.rbacSeed = function (W, c) {
    if (c._rbac) return; c._rbac = true;
    Object.entries(BUILTIN_CR).forEach(([name, rules]) => { if (!E.find(c, "ClusterRole", name)) E.put(W, c, { apiVersion: RBAC_API, kind: "ClusterRole", metadata: { name, labels: { "kubernetes.io/bootstrapping": "rbac-defaults" }, annotations: { "rbac.authorization.kubernetes.io/autoupdate": "true" }, creationTimestamp: -86400 * 120 }, rules: E.clone(rules) }); });
    if (!E.find(c, "ClusterRoleBinding", "cluster-admin")) E.put(W, c, { apiVersion: RBAC_API, kind: "ClusterRoleBinding", metadata: { name: "cluster-admin", labels: { "kubernetes.io/bootstrapping": "rbac-defaults" }, annotations: { "rbac.authorization.kubernetes.io/autoupdate": "true" }, creationTimestamp: -86400 * 120 }, roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: "ClusterRole", name: "cluster-admin" }, subjects: [{ apiGroup: "rbac.authorization.k8s.io", kind: "Group", name: "system:masters" }] });
  };
  // who is asking: --as / --as-group (impersonation). null = the lab's admin user (system:masters)
  E.identity = function (W, f) {
    const as = f && f.$one("as"); if (!as || as === true) return null;
    const m = String(as).match(/^system:serviceaccount:([^:]+):([^:]+)$/);
    const groups = (m ? ["system:serviceaccounts", "system:serviceaccounts:" + m[1]] : []).concat(f.$all("as-group").map(String), ["system:authenticated"]);
    return { user: String(as), groups, sa: m ? { ns: m[1], name: m[2] } : null };
  };
  function rulesFor(c, who, ns) {
    const out = [];
    const subj = (subs, bns) => (subs || []).some(s => s.kind === "ServiceAccount" ? who.user === `system:serviceaccount:${s.namespace || bns}:${s.name}` : s.kind === "User" ? s.name === who.user : s.kind === "Group" ? who.groups.includes(s.name) : false);
    const roleRules = (ref, bns) => { if (!ref) return []; const r = ref.kind === "ClusterRole" ? E.find(c, "ClusterRole", ref.name) : E.find(c, "Role", ref.name, bns); return r ? (r.rules || []).map(x => Object.assign({ _from: `${ref.kind}/${ref.name}` }, x)) : []; };
    E.list(c, "ClusterRoleBinding").forEach(b => { if (subj(b.subjects)) out.push(...roleRules(b.roleRef)); });
    if (ns) E.list(c, "RoleBinding", ns).forEach(b => { if (subj(b.subjects, ns)) out.push(...roleRules(b.roleRef, ns)); });
    return out;
  }
  function ruleOK(r, verb, group, res, name) {
    if (!r.resources || !r.apiGroups) return false;
    const g = r.apiGroups.some(x => x === "*" || x === group);
    const rs = r.resources.some(x => x === "*" || x === res || (x.endsWith("/*") && res.startsWith(x.slice(0, -1))) || (x.startsWith("*/") && res.includes("/") && res.endsWith(x.slice(1))));
    const v = (r.verbs || []).some(x => x === "*" || x === verb);
    const n = !(r.resourceNames || []).length || (name && r.resourceNames.includes(name));
    return g && rs && v && n;
  }
  E.can = function (W, c, who, verb, group, res, ns, name) {
    if (!who || who.groups.includes("system:masters")) return true;
    E.rbacSeed(W, c);
    return rulesFor(c, who, ns).some(r => ruleOK(r, verb, group, res, name));
  };
  const forbidCore = (who, verb, d, sub, ns, name) => { const grp = apiGroup(d); return `${d.plural}${grp ? "." + grp : ""}${name ? ` "${name}"` : ""} is forbidden: User "${who.user}" cannot ${verb} resource "${d.plural}${sub ? "/" + sub : ""}" in API group "${grp}" ${ns ? `in the namespace "${ns}"` : "at the cluster scope"}`; };
  function logAuth(W, who, r, ok, via) { (W.authLog = W.authLog || []).push({ at: W.now, user: who.user, verb: r.v, group: apiGroup(r.d), resource: r.d.plural + (r.sub ? "/" + r.sub : ""), ns: r.ns, name: r.name, allowed: ok, via }); }
  // the API requests a kubectl command makes, in order
  function reqsFor(x) {
    const { W, c, ns, allNs, f, verb } = x; const _ = x._.slice(); const R = [];
    const K = (k) => E.kindOf(k);
    const add = (v, d, name, sub, nsO) => { if (!d) return; R.push({ v, d, name: name || null, sub: sub || null, ns: d.nsd ? (nsO !== undefined ? nsO : allNs ? null : ns) : null }); };
    if (_[0] === "all") _[0] = "pods,services,deployments,replicasets";
    const tg = _.length ? target(_) : null;
    switch (verb) {
      case "get": if (tg) (tg.multi || [tg.d]).forEach(d => { if (!d) return; const nm = tg.multi ? null : tg.name || _[1]; add(nm ? "get" : f.w || f.watch ? "watch" : "list", d.kind === "Endpoints" ? d : d, nm); }); break;
      case "describe": if (tg && tg.d) add(tg.name ? "get" : "list", tg.d, tg.name); break;
      case "events": add("list", K("events")); break;
      case "logs": case "exec": case "port-forward": case "attach": {
        const ref = _[0]; if (!ref) break; let podName = null;
        if (f.l || f.selector) { add("list", K("pods")); const p = selFilter(E.list(c, "Pod", ns), f)[0]; podName = p && p.metadata.name; }
        else if (/^(deploy|deployment|deployments|svc|service|services)\//.test(ref)) { const [k, n] = ref.split("/"); add("get", K(k), n); add("list", K("pods")); const p = findPod(W, c, ref, ns); podName = p ? p.metadata.name : null; }
        else { podName = ref.replace(/^(po|pod|pods)\//, ""); add("get", K("pods"), podName); }
        add(verb === "logs" ? "get" : "create", K("pods"), podName, verb === "logs" ? "log" : verb === "exec" ? "exec" : verb === "attach" ? "attach" : "portforward");
        break; }
      case "create": {
        if (f.f || f.filename) break;
        const what = _[0]; const map = { deployment: "deployments", deploy: "deployments", configmap: "configmaps", cm: "configmaps", secret: "secrets", namespace: "namespaces", ns: "namespaces", serviceaccount: "sa", sa: "sa", role: "roles", clusterrole: "clusterroles", rolebinding: "rolebindings", clusterrolebinding: "clusterrolebindings", quota: "quota", resourcequota: "quota", pdb: "pdb", poddisruptionbudget: "pdb", service: "svc", svc: "svc" };
        if (what === "token") add("create", K("sa"), _[1], "token"); else if (map[what]) add("create", K(map[what]));
        break; }
      case "delete": if (!(f.f || f.filename) && tg && tg.d) add("delete", tg.d, tg.name || _[1]); break;
      case "run": add("create", K("pods")); break;
      case "expose": if (tg && tg.d) { add("get", tg.d, tg.name); add("create", K("svc")); } break;
      case "scale": if (tg && tg.d) { add("get", tg.d, tg.name); add("patch", tg.d, tg.name, "scale"); } break;
      case "set": { const t2 = target(_.slice(1)); if (t2 && t2.d) { add("get", t2.d, t2.name); add("patch", t2.d, t2.name); } break; }
      case "rollout": { const t2 = target(_.slice(1)); if (!t2 || !t2.d) break; add("get", t2.d, t2.name); if (_[0] === "status") add("watch", t2.d, t2.name); if (_[0] === "history" || _[0] === "undo") add("list", K("rs")); if (/^(undo|restart|pause|resume)$/.test(_[0])) add("patch", t2.d, t2.name); break; }
      case "edit": if (tg && tg.d) { add("get", tg.d, tg.name); add("patch", tg.d, tg.name); } break;
      case "patch": case "label": case "annotate": if (tg && tg.d) add("patch", tg.d, tg.name || _[1]); break;
      case "top": { const node = (K(_[0] || "pods") || {}).kind === "Node"; add("list", { kind: "PodMetrics", plural: node ? "nodes" : "pods", nsd: !node, api: "metrics.k8s.io/v1beta1" }); break; }
      case "cordon": case "uncordon": add("patch", K("nodes"), _[0]); break;
      case "taint": add("patch", K("nodes"), _[1]); break;
      case "drain": add("get", K("nodes"), _[0]); add("patch", K("nodes"), _[0]); add("list", K("pods"), null, null, null); add("create", K("pods"), null, "eviction", null); break;
      case "autoscale": if (tg && tg.d) { add("get", tg.d, tg.name); add("create", K("hpa")); } break;
      case "wait": if (tg && tg.d) { add(tg.name ? "get" : "list", tg.d, tg.name); add("watch", tg.d, tg.name); } break;
    }
    return R;
  }
  E.authorize = function (x) {
    if (/^(auth|config|version|api-resources|explain|cluster-info|help|diff)$/.test(x.verb)) return null;
    for (const r of reqsFor(x)) {
      const ok = E.can(x.W, x.c, x.who, r.v, apiGroup(r.d), r.d.plural + (r.sub ? "/" + r.sub : ""), r.ns, r.name);
      logAuth(x.W, x.who, r, ok, "request");
      if (!ok) return err("Error from server (Forbidden): " + forbidCore(x.who, r.v, r.d, r.sub, r.ns, r.name));
    }
    return null;
  };
  // apply / create -f / delete -f / diff: one check per object in the file
  function objDeny(x, o, file, mode) {
    const d = E.kindOf((o || {}).kind); if (!d || !o.metadata || !o.metadata.name) return null;
    const ns = d.nsd ? o.metadata.namespace || x.ns : null, name = o.metadata.name, who = x.who, W = x.W, c = x.c;
    const chk = (v, nm) => { const ok = E.can(W, c, who, v, apiGroup(d), d.plural, ns, nm); logAuth(W, who, { v, d, name: nm, ns }, ok, "request"); return ok; };
    const gvk = `Resource: "${apiGroup(d)}/${d.api.split("/").pop()}, Resource=${d.plural}", GroupVersionKind: "${apiGroup(d)}/${d.api.split("/").pop()}, Kind=${d.kind}"\nName: "${name}", Namespace: "${ns || ""}"`;
    if (mode === "delete") return chk("delete", name) ? null : "Error from server (Forbidden): " + forbidCore(who, "delete", d, null, ns, name);
    if (mode === "create") return chk("create", null) ? null : `Error from server (Forbidden): error when creating "${file}": ` + forbidCore(who, "create", d, null, ns, null);
    if (!chk("get", name)) return `Error from server (Forbidden): error when retrieving current configuration of:\n${gvk}\nfrom server for: "${file}": ` + forbidCore(who, "get", d, null, ns, name);
    const exists = !!E.find(c, d.kind, name, ns);
    if (exists && !chk("patch", name)) return `Error from server (Forbidden): error when applying patch:\nto:\n${gvk}\nfor: "${file}": error when patching "${file}": ` + forbidCore(who, "patch", d, null, ns, name);
    if (!exists && !chk("create", null)) return `Error from server (Forbidden): error when creating "${file}": ` + forbidCore(who, "create", d, null, ns, null);
    return null;
  }
  // --dry-run=client [-o yaml|json]
  function dryOut(x, obj, label) {
    const o = x.f.$one("o", "output");
    if (o === "yaml") return E.yaml.dump(obj).replace(/\n$/, "");
    if (o === "json") return JSON.stringify(obj, null, 2);
    return `${label} created (${x.dry === "server" ? "server" : "client"} dry run)`;
  }

  // kubectl auth can-i / auth whoami
  VERBS.auth = function (x) {
    const { W, c, ns, allNs, f, _ } = x; const sub = _[0];
    const who = E.identity(W, f) || { user: "kubernetes-admin", groups: ["system:masters", "system:authenticated"], admin: true };
    if (sub === "whoami") return E.table(["ATTRIBUTE", "VALUE"], [["Username", who.user], ["Groups", "[" + who.groups.join(" ") + "]"]].concat(who.sa ? [["Extra: authentication.kubernetes.io/credential-id", "[JTI=" + E.hash(who.user, 8).toLowerCase() + "-" + E.hash(who.user + "x", 4).toLowerCase() + "]"]] : []));
    if (sub !== "can-i") return err(`error: unknown command "${sub || ""}" for "kubectl auth"\nAvailable Commands:\n  can-i       Check whether an action is allowed\n  reconcile   Reconciles rules for RBAC role, role binding, cluster role, and cluster role binding objects\n  whoami      Experimental: Check self subject attributes`);
    E.rbacSeed(W, c);
    const nsx = allNs ? null : ns;
    if (f.list) {
      const rows = new Map();
      const addRow = (resKey, names, verbs) => { const k = resKey + "|" + names.join(","); const r = rows.get(k) || { res: resKey, names, verbs: [] }; verbs.forEach(v => { if (!r.verbs.includes(v)) r.verbs.push(v); }); rows.set(k, r); };
      const rules = who.admin ? BUILTIN_CR["cluster-admin"] : rulesFor(c, who, nsx);
      rules.forEach(r => { if (!r.resources) return; (r.apiGroups || [""]).forEach(g => r.resources.forEach(res => addRow(res === "*" && g === "*" ? "*.*" : g ? `${res}.${g}` : res, r.resourceNames || [], r.verbs || []))); });
      const base = [["selfsubjectreviews.authentication.k8s.io", [], ["create"]], ["selfsubjectaccessreviews.authorization.k8s.io", [], ["create"]], ["selfsubjectrulesreviews.authorization.k8s.io", [], ["create"]]];
      const list = [...rows.values()].sort((a, b) => a.res === "*.*" ? -1 : b.res === "*.*" ? 1 : a.res < b.res ? -1 : 1);
      const urls = ["/.well-known/openid-configuration/", "/.well-known/openid-configuration", "/api/*", "/api", "/apis/*", "/apis", "/healthz", "/livez", "/openapi/*", "/openapi", "/readyz", "/version/", "/version"];
      return E.table(["Resources", "Non-Resource URLs", "Resource Names", "Verbs"], base.map(([r, n, v]) => [r, "[]", "[" + n.join(" ") + "]", "[" + v.join(" ") + "]"]).concat(list.map(r => [r.res, "[]", "[" + r.names.join(" ") + "]", "[" + r.verbs.join(" ") + "]"]), (who.admin ? ["*"] : urls).map(u => ["", "[" + u + "]", "[]", who.admin ? "[*]" : "[get]"])));
    }
    let verb = _[1], res = _[2];
    if (!verb || !res) return err("error: you must specify two arguments: verb resource or verb resource/resourceName.\nSee 'kubectl auth can-i -h' for help and examples");
    let name = null; if (res.includes("/")) { name = res.split("/").slice(1).join("/"); res = res.split("/")[0]; }
    let group = "", resource = res, warn = "";
    const gm = res.match(/^([^.]+)\.(.+)$/);
    const d = E.kindOf(gm ? gm[1] : res);
    if (res === "*") { resource = "*"; group = "*"; }
    else if (d) { resource = d.plural; group = gm ? gm[2] : apiGroup(d); }
    else warn = `Warning: the server doesn't have a resource type '${res}'\n\n`;
    const sr = f.subresource; if (sr && sr !== true) resource += "/" + sr;
    const scopeNs = d && !d.nsd ? null : nsx;
    const ok = who.admin || E.can(W, c, who, verb, group, resource, scopeNs, name);
    (W.authLog = W.authLog || []).push({ at: W.now, user: who.user, verb, group, resource, ns: scopeNs, name, allowed: ok, via: "can-i" });
    if (f.q || f.quiet) return ok ? "" : { code: 1, out: "" };
    return ok ? warn + "yes" : { code: 1, out: warn + "no" };
  };

  // kubectl create serviceaccount | role | clusterrole | rolebinding | clusterrolebinding | quota | token | service
  const VALID_VERBS = ["get", "list", "watch", "create", "update", "patch", "delete", "deletecollection", "use", "bind", "escalate", "impersonate", "*"];
  const create0 = VERBS.create;
  VERBS.create = function (x) {
    const { W, c, ns, f, _ } = x; const what = _[0], name = _[1];
    const nsMeta = (o) => Object.assign(o, f.$one("n", "namespace") ? { namespace: ns } : {});
    const done = (obj, label) => { if (x.dry) return dryOut(x, Object.assign({}, obj, { metadata: Object.assign({ creationTimestamp: null }, obj.metadata) }), label); const ex = E.find(c, obj.kind, obj.metadata.name, obj.metadata.namespace); if (ex) return err(`error: failed to create ${obj.kind.toLowerCase()}: ${E.kindOf(obj.kind).plural}${apiGroup(E.kindOf(obj.kind)) ? "." + apiGroup(E.kindOf(obj.kind)) : ""} "${obj.metadata.name}" already exists`); E.put(W, c, obj); return `${label} created`; };
    if (f.f || f.filename) return create0(x);
    const needName = /^(serviceaccount|sa|role|clusterrole|rolebinding|clusterrolebinding|quota|resourcequota|token)$/.test(what || "");
    if (needName && !name) return err(`error: exactly one NAME is required, got 0\nSee 'kubectl create ${what} -h' for help and examples`);
    if (needName && !/^(clusterrole|clusterrolebinding)$/.test(what) && !E.find(c, "Namespace", ns)) return err(`error: failed to create ${what}: namespaces "${ns}" not found`);
    if (what === "serviceaccount" || what === "sa") return done({ apiVersion: "v1", kind: "ServiceAccount", metadata: nsMeta({ name, namespace: ns }) }, `serviceaccount/${name}`);
    if (what === "role" || what === "clusterrole") {
      const verbs = f.$all("verb").flatMap(v => String(v).split(",")).filter(Boolean), resources = f.$all("resource").flatMap(v => String(v).split(",")).filter(Boolean), names = f.$all("resource-name").flatMap(v => String(v).split(",")).filter(Boolean);
      if (!verbs.length) return err("error: at least one verb must be specified");
      const bad = verbs.find(v => !VALID_VERBS.includes(v)); if (bad) return err(`error: invalid verb: '${bad}'`);
      if (!resources.length) return err("error: at least one resource must be specified");
      const groups = new Map();
      for (const r of resources) {
        const [base, subr] = r.split("/"); const gm = base.match(/^([^.]+)\.(.+)$/); const d = E.kindOf(gm ? gm[1] : base);
        if (!d && base !== "*") return err(`error: the server doesn't have a resource type "${base}"`);
        const g = base === "*" ? "*" : gm ? gm[2] : apiGroup(d), plural = base === "*" ? "*" : d.plural;
        const list = groups.get(g) || []; const full = plural + (subr ? "/" + subr : ""); if (!list.includes(full)) list.push(full); groups.set(g, list);
      }
      const rules = [...groups.entries()].map(([g, rs]) => Object.assign({ apiGroups: [g], resources: rs }, names.length ? { resourceNames: names } : {}, { verbs }));
      const kind = what === "role" ? "Role" : "ClusterRole";
      return done({ apiVersion: RBAC_API, kind, metadata: kind === "Role" ? nsMeta({ name, namespace: ns }) : { name }, rules }, `${what}.rbac.authorization.k8s.io/${name}`);
    }
    if (what === "rolebinding" || what === "clusterrolebinding") {
      const role = f.role, cr = f.clusterrole;
      if (what === "clusterrolebinding" && !cr) return err("error: required flag(s) \"clusterrole\" not set");
      if (what === "rolebinding" && !!role === !!cr) return err("error: exactly one of clusterrole or role must be specified");
      const subjects = [];
      f.$all("user").forEach(u => subjects.push({ apiGroup: "rbac.authorization.k8s.io", kind: "User", name: String(u) }));
      f.$all("group").forEach(g => subjects.push({ apiGroup: "rbac.authorization.k8s.io", kind: "Group", name: String(g) }));
      for (const s of f.$all("serviceaccount")) { const p = String(s).split(":"); if (p.length !== 2 || !p[0] || !p[1]) return err(`error: serviceaccount must be <namespace>:<name>`); subjects.push({ kind: "ServiceAccount", name: p[1], namespace: p[0] }); }
      const kind = what === "rolebinding" ? "RoleBinding" : "ClusterRoleBinding";
      const obj = { apiVersion: RBAC_API, kind, metadata: kind === "RoleBinding" ? nsMeta({ name, namespace: ns }) : { name }, roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: cr ? "ClusterRole" : "Role", name: String(cr || role) } };
      if (subjects.length) obj.subjects = subjects;
      return done(obj, `${what}.rbac.authorization.k8s.io/${name}`);
    }
    if (what === "quota" || what === "resourcequota") {
      const hard = {}; String(f.hard || "").split(",").filter(Boolean).forEach(p => { const i = p.indexOf("="); if (i > 0) hard[p.slice(0, i)] = p.slice(i + 1); });
      return done({ apiVersion: "v1", kind: "ResourceQuota", metadata: nsMeta({ name, namespace: ns }), spec: { hard } }, `resourcequota/${name}`);
    }
    if (what === "token") {
      if (!E.find(c, "ServiceAccount", name, ns)) return err(`error: failed to create token: serviceaccounts "${name}" not found`);
      const dur = E.durSec(String(f.duration || "1h").replace(/(\d+)h(\d+)m/, (m, h, mm) => (+h * 60 + +mm) + "m")) || 3600;
      const b64u = (o) => E.b64(JSON.stringify(o)).replace(/=+$/, "").replace(/\+/g, "-").replace(/\//g, "_");
      const iat = Math.floor((W.startWall / 1000) + W.now);
      const tok = b64u({ alg: "RS256", kid: E.hash(c.name, 12) }) + "." + b64u({ aud: ["https://kubernetes.default.svc"], exp: iat + dur, iat, iss: "https://kubernetes.default.svc", "kubernetes.io": { namespace: ns, serviceaccount: { name, uid: E.find(c, "ServiceAccount", name, ns).metadata.uid } }, sub: `system:serviceaccount:${ns}:${name}` }) + "." + E.hash(name + W.now, 43).replace(/[^A-Za-z0-9]/g, "x");
      (W.tokens = W.tokens || []).push({ at: W.now, sa: `${ns}/${name}`, exp: W.now + dur });
      return tok;
    }
    if (what === "service" || what === "svc") {
      const type = _[1], nm = _[2]; const tmap = { clusterip: "ClusterIP", nodeport: "NodePort", loadbalancer: "LoadBalancer" };
      if (!tmap[type] || !nm) return err("error: usage: kubectl create service clusterip|nodeport|loadbalancer NAME --tcp=<port>:<targetPort>");
      const ports = String(f.tcp || "").split(",").filter(Boolean).map(p => { const [a, b] = p.split(":"); return { name: `${a}-${b || a}`, port: +a, protocol: "TCP", targetPort: +(b || a) }; });
      if (!ports.length) return err("error: at least one tcp port specifier must be provided");
      return done({ apiVersion: "v1", kind: "Service", metadata: nsMeta({ labels: { app: nm }, name: nm, namespace: ns }), spec: { ports, selector: { app: nm }, type: tmap[type] } }, `service/${nm}`);
    }
    const r = create0(x);
    if (r && r.err && /this lab's kubectl can create/.test(r.out)) return err("error: this lab's kubectl can create: deployment, namespace, configmap, secret, serviceaccount, role, clusterrole, rolebinding, clusterrolebinding, quota, token, service, pdb (or use -f)");
    return r;
  };

  // kubectl diff -f: a real unified diff of live vs what apply would produce
  function udiff(a, b, la, lb) {
    const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    const ops = []; let i = 0, j = 0;
    while (i < n || j < m) { if (i < n && j < m && a[i] === b[j]) { ops.push([" ", a[i], i, j]); i++; j++; } else if (i < n && (j >= m || L[i + 1][j] >= L[i][j + 1])) { ops.push(["-", a[i], i, j]); i++; } else { ops.push(["+", b[j], i, j]); j++; } }
    if (!ops.some(o => o[0] !== " ")) return null;
    const out = [`--- ${la}\t2026-12-18 09:00:00.000000000 +0000`, `+++ ${lb}\t2026-12-18 09:00:00.000000000 +0000`];
    const ch = ops.map((o, k) => o[0] !== " " ? k : -1).filter(k => k >= 0);
    let k = 0;
    while (k < ch.length) {
      let s = Math.max(0, ch[k] - 3), e = ch[k];
      while (k + 1 < ch.length && ch[k + 1] - e <= 7) e = ch[++k];
      e = Math.min(ops.length - 1, e + 3); k++;
      const seg = ops.slice(s, e + 1), aS = seg[0][2] + 1, bS = seg[0][3] + 1;
      out.push(`@@ -${aS},${seg.filter(o => o[0] !== "+").length} +${bS},${seg.filter(o => o[0] !== "-").length} @@`, ...seg.map(o => o[0] + o[1]));
    }
    return out.join("\n");
  }
  VERBS.diff = function (x) {
    const { W, c, ns, f } = x; let objs; try { objs = manifests(W, f); } catch (e) { return e; }
    const out = [];
    for (const [file, o] of objs) {
      const v = validate(o, file); if (v) return err(v);
      if (x.who) { const deny = objDeny(x, o, file, "apply"); if (deny) return err(deny); }
      const d = E.kindOf(o.kind), ons = d.nsd ? o.metadata.namespace || ns : null, ex = E.find(c, o.kind, o.metadata.name, ons);
      const view = (ob, gen) => { const y = E.clone(ob); delete y.status; delete y._sim; y.metadata = { annotations: ob.metadata.annotations, generation: gen, labels: ob.metadata.labels, name: ob.metadata.name, namespace: ons || undefined }; Object.keys(y.metadata).forEach(k => y.metadata[k] == null && delete y.metadata[k]); return y; };
      const live = ex ? view(ex, ex.metadata.generation || 1) : null;
      const merged = ex ? E.merge(E.clone(live), view(o, null)) : view(o, null);
      if (ex) { merged.metadata.generation = JSON.stringify(live.spec) !== JSON.stringify(merged.spec) ? live.metadata.generation + 1 : live.metadata.generation; if (ex.spec && ex.spec.clusterIP) merged.spec.clusterIP = ex.spec.clusterIP; }
      const id = `${apiGroup(d) ? apiGroup(d) + "." : ""}${d.api.split("/").pop()}.${d.kind}.${ons ? ons + "." : ""}${o.metadata.name}`;
      const la = `/tmp/LIVE-${E.hash(id, 9).replace(/\D/g, "1").slice(0, 9)}/${id}`, lb = `/tmp/MERGED-${E.hash(id + "m", 9).replace(/\D/g, "2").slice(0, 9)}/${id}`;
      const dd = udiff(live ? E.yaml.dump(live).replace(/\n$/, "").split("\n") : [], E.yaml.dump(merged).replace(/\n$/, "").split("\n"), la, lb);
      if (dd) out.push(`diff -u -N ${la} ${lb}`, dd);
    }
    return out.length ? { code: 1, out: out.join("\n") } : "";
  };

  // describe for the new kinds
  E.describeExt = E.describeExt || {};
  const ruleTable = (rules) => { const rows = []; (rules || []).forEach(r => { if (r.nonResourceURLs) { rows.push(["", "[" + r.nonResourceURLs.join(" ") + "]", "[]", "[" + (r.verbs || []).join(" ") + "]"]); return; } (r.apiGroups || [""]).forEach(g => (r.resources || []).forEach(res => rows.push([res === "*" && g === "*" ? "*.*" : g ? `${res}.${g}` : res, "[]", "[" + (r.resourceNames || []).join(" ") + "]", "[" + (r.verbs || []).join(" ") + "]"]))); }); rows.sort((a, b) => a[0] < b[0] ? -1 : 1); return ["PolicyRule:", E.table(["  Resources", "Non-Resource URLs", "Resource Names", "Verbs"], [["  ---------", "-----------------", "--------------", "-----"]].concat(rows.map(r => ["  " + r[0]].concat(r.slice(1)))))].join("\n"); };
  E.describeExt.Role = (W, c, o) => ruleTable(o.rules);
  E.describeExt.ClusterRole = (W, c, o) => ruleTable(o.rules);
  const bindingDesc = (W, c, o) => ["Role:", `  Kind:  ${(o.roleRef || {}).kind}`, `  Name:  ${(o.roleRef || {}).name}`, "Subjects:", E.table(["  Kind", "Name", "Namespace"], [["  ----", "----", "---------"]].concat((o.subjects || []).map(s => ["  " + s.kind, s.name, s.namespace || ""])))].join("\n");
  E.describeExt.RoleBinding = bindingDesc; E.describeExt.ClusterRoleBinding = bindingDesc;
  E.describeExt.ServiceAccount = (W, c, o) => ["Image pull secrets:  <none>", "Mountable secrets:   <none>", "Tokens:              <none>"].join("\n");

  // ======================================================================
  // Admission: LimitRange defaults and limits, ResourceQuota
  // ======================================================================
  const QKEYS = ["requests.cpu", "requests.memory", "limits.cpu", "limits.memory", "cpu", "memory"];
  const qtyOf = (key, v) => /cpu$/.test(key) ? E.cpu(v) : /memory$/.test(key) ? E.mem(v) : +v;
  const fmtQ = (key, n) => /cpu$/.test(key) ? E.fmtCpu(Math.round(n)) : /memory$/.test(key) ? E.fmtMem(n) : String(n);
  function podQ(p) {
    const q = { pods: 1, "requests.cpu": 0, "requests.memory": 0, "limits.cpu": 0, "limits.memory": 0 };
    (p.spec.containers || []).forEach(ct => { const r = ct.resources || {}, rq = r.requests || {}, lm = r.limits || {}; q["requests.cpu"] += E.cpu(rq.cpu != null ? rq.cpu : lm.cpu || 0); q["requests.memory"] += E.mem(rq.memory != null ? rq.memory : lm.memory || 0); q["limits.cpu"] += E.cpu(lm.cpu || 0); q["limits.memory"] += E.mem(lm.memory || 0); });
    q.cpu = q["requests.cpu"]; q.memory = q["requests.memory"]; return q;
  }
  E.quotaUsed = function (c, ns, except) {
    const u = { pods: 0, "requests.cpu": 0, "requests.memory": 0, "limits.cpu": 0, "limits.memory": 0, cpu: 0, memory: 0 };
    E.list(c, "Pod", ns).filter(p => p !== except && !p.metadata.deletionTimestamp && !["Succeeded", "Failed"].includes(p.status.phase)).forEach(p => { const q = podQ(p); Object.keys(u).forEach(k => u[k] += q[k] || 0); });
    ["services", "configmaps", "secrets", "persistentvolumeclaims"].forEach(k => { const d = E.kindOf(k); u[k] = d ? E.list(c, d.kind, ns).length : 0; u["count/" + k] = u[k]; });
    u["count/deployments.apps"] = E.list(c, "Deployment", ns).length;
    return u;
  };
  E.admitPod = function (W, c, p) {
    const ns = p.metadata.namespace || "default";
    // LimitRanger: fill in defaults, then check min/max
    const set = [];
    for (const lr of E.list(c, "LimitRange", ns)) for (const it of E.get(lr, "spec.limits") || []) {
      if ((it.type || "Container") !== "Container") continue;
      for (const ct of p.spec.containers || []) {
        ct.resources = ct.resources || {};
        ["cpu", "memory"].forEach(res => {
          const lm = ct.resources.limits || {}, rq = ct.resources.requests || {};
          if (it.default && it.default[res] != null && lm[res] == null) { ct.resources.limits = Object.assign({}, lm, { [res]: it.default[res] }); set.push(`${res} limit for container ${ct.name}`); }
          const lm2 = ct.resources.limits || {};
          if (rq[res] == null && ((it.defaultRequest && it.defaultRequest[res] != null) || lm2[res] != null)) { ct.resources.requests = Object.assign({}, ct.resources.requests || {}, { [res]: (it.defaultRequest && it.defaultRequest[res] != null) ? it.defaultRequest[res] : lm2[res] }); set.push(`${res} request for container ${ct.name}`); }
          const q = (v) => res === "cpu" ? E.cpu(v) : E.mem(v);
          const L = (ct.resources.limits || {})[res], R = (ct.resources.requests || {})[res];
          if (it.max && it.max[res] != null && L != null && q(L) > q(it.max[res])) throw { lr: `maximum ${res} usage per Container is ${it.max[res]}, but limit is ${L}` };
          if (it.max && it.max[res] != null && L == null) throw { lr: `maximum ${res} usage per Container is ${it.max[res]}.  No limit is specified` };
          if (it.min && it.min[res] != null && R != null && q(R) < q(it.min[res])) throw { lr: `minimum ${res} usage per Container is ${it.min[res]}, but request is ${R}` };
        });
      }
    }
    if (set.length) { p.metadata.annotations = Object.assign({}, p.metadata.annotations || {}, { "kubernetes.io/limit-ranger": "LimitRanger plugin set: " + [...new Set(set)].join("; ") }); }
    // ResourceQuota
    const need = podQ(p);
    for (const q of E.list(c, "ResourceQuota", ns)) {
      const hard = E.get(q, "spec.hard") || {};
      const must = Object.keys(hard).filter(k => QKEYS.includes(k));
      const missing = must.filter(k => (p.spec.containers || []).some(ct => { const r = ct.resources || {}; const [kind, res] = k.includes(".") ? k.split(".") : ["requests", k]; return (r[kind] || {})[res] == null && !(kind === "requests" && (r.limits || {})[res] != null); }));
      if (missing.length) return `failed quota: ${q.metadata.name}: must specify ${missing.join(",")} for: ${(p.spec.containers || []).map(ct => ct.name).join(",")}`;
      const used = E.quotaUsed(c, ns, p), over = Object.keys(hard).filter(k => need[k] != null && used[k] + need[k] > qtyOf(k, hard[k]));
      if (over.length) return `exceeded quota: ${q.metadata.name}, requested: ${over.map(k => `${k}=${fmtQ(k, need[k])}`).join(",")}, used: ${over.map(k => `${k}=${fmtQ(k, used[k])}`).join(",")}, limited: ${over.map(k => `${k}=${hard[k]}`).join(",")}`;
    }
    return null;
  };
  { const admit0 = E.admitPod; E.admitPod = function (W, c, p) { try { return admit0(W, c, p); } catch (e) { if (e && e.lr) return e.lr; throw e; } }; }
  const quotaCols = (c, q) => { const hard = E.get(q, "spec.hard") || {}, used = E.quotaUsed(c, q.metadata.namespace); const ks = Object.keys(hard).sort(); const cell = (k) => `${k}: ${fmtQ(k, used[k] || 0)}/${hard[k]}`; return [ks.filter(k => !/^limits\./.test(k)).map(cell).join(", "), ks.filter(k => /^limits\./.test(k)).map(cell).join(", ")]; };
  E.describeExt.ResourceQuota = (W, c, q) => { const hard = E.get(q, "spec.hard") || {}, used = E.quotaUsed(c, q.metadata.namespace); return E.table(["Resource", "Used", "Hard"], [["--------", "----", "----"]].concat(Object.keys(hard).sort().map(k => [k, fmtQ(k, used[k] || 0), hard[k]]))); };
  E.describeExt.LimitRange = (W, c, o) => E.table(["Type", "Resource", "Min", "Max", "Default Request", "Default Limit", "Max Limit/Request Ratio"], [["----", "--------", "---", "---", "---------------", "-------------", "-----------------------"]].concat((E.get(o, "spec.limits") || []).flatMap(it => ["cpu", "memory"].filter(r => [it.min, it.max, it.default, it.defaultRequest].some(m => m && m[r] != null)).map(r => [it.type || "Container", r, (it.min || {})[r] || "-", (it.max || {})[r] || "-", (it.defaultRequest || {})[r] || (it.default || {})[r] || "-", (it.default || {})[r] || "-", "-"]))));
  // kubectl get for the new kinds: their real columns
  { const rows0 = rowsFor; rowsFor = function (W, c, d, objs, wide, showNs, showLabels) {
    const nsH = showNs ? ["NAMESPACE"] : [], nsC = (o) => showNs ? [o.metadata.namespace] : [], age = (o) => E.age(W.now - o.metadata.creationTimestamp);
    let head, rows;
    if (d.kind === "Role" || d.kind === "ClusterRole" || d.kind === "LimitRange") { head = nsH.concat(["NAME", "CREATED AT"]); rows = objs.map(o => nsC(o).concat([o.metadata.name, E.iso(W, o.metadata.creationTimestamp)])); }
    else if (d.kind === "RoleBinding" || d.kind === "ClusterRoleBinding") { head = nsH.concat(["NAME", "ROLE", "AGE"]).concat(wide ? ["USERS", "GROUPS", "SERVICEACCOUNTS"] : []); rows = objs.map(o => { const s = o.subjects || []; return nsC(o).concat([o.metadata.name, `${o.roleRef.kind}/${o.roleRef.name}`, age(o)]).concat(wide ? [s.filter(x => x.kind === "User").map(x => x.name).join(", "), s.filter(x => x.kind === "Group").map(x => x.name).join(", "), s.filter(x => x.kind === "ServiceAccount").map(x => `${x.namespace}/${x.name}`).join(", ")] : []); }); }
    else if (d.kind === "ServiceAccount") { head = nsH.concat(["NAME", "SECRETS", "AGE"]); rows = objs.map(o => nsC(o).concat([o.metadata.name, 0, age(o)])); }
    else if (d.kind === "ResourceQuota") { head = nsH.concat(["NAME", "AGE", "REQUEST", "LIMIT"]); rows = objs.map(o => nsC(o).concat([o.metadata.name, age(o)], quotaCols(c, o))); }
    else return rows0(W, c, d, objs, wide, showNs, showLabels);
    if (showLabels) { head = head.concat(["LABELS"]); rows = rows.map((r, i) => r.concat([Object.entries(objs[i].metadata.labels || {}).map(([k, v]) => k + "=" + v).join(",") || "<none>"])); }
    if (E._lcols) { head = head.concat(E._lcols.map(k => k.split("/").pop().toUpperCase())); rows = rows.map((r, i) => r.concat(E._lcols.map(k => (objs[i].metadata.labels || {})[k] || ""))); }
    return E.table(head, rows);
  }; }

  // ======================================================================
  // kubectl exec -it <pod> -- sh : an interactive shell inside the container
  // ======================================================================
  const POD_OK = ["env", "printenv", "cat", "ls", "curl", "wget", "nslookup", "dig", "host", "hostname", "echo", "printf", "grep", "head", "tail", "wc", "sort", "uniq", "sed", "base64", "sleep", "exit", "pwd", "cd", "whoami", "id", "date", "true", "false", "clear", "help", "hint", "tips", "tasks", "history", "sh", "bash", "which", "ps", "uname", "explain", "awk", "cut", "tr", "jq", "logout"];
  E.enterPodShell = function (W, c, p, ct, pre) {
    installPodShell();
    const key = "pod:" + c.name + "/" + p.metadata.namespace + "/" + p.metadata.name;
    W.hosts[key] = { name: p.metadata.name, user: "root", home: "/root", cwd: "/", fs: {}, dirs: ["/root", "/tmp"], sudo: false, parent: W.at, podShell: { cluster: c.name, ns: p.metadata.namespace, pod: p.metadata.name, container: ct.name } };
    W.at = key;
    const t = E.tx(W);
    return { out: pre || "", note: t(`You are inside container <b>${ct.name}</b> of pod <b>${p.metadata.name}</b>: same network, DNS and environment as the app. Try <code>env</code>, <code>cat /etc/resolv.conf</code>, <code>wget -qO- -T 3 http://&lt;service&gt;</code>, then <code>exit</code>.`, `אתה בתוך ה-container <b>${ct.name}</b> של ה-Pod <b>${p.metadata.name}</b>: אותה רשת, DNS ו-environment כמו האפליקציה. נסה <code>env</code>, <code>cat /etc/resolv.conf</code>, <code>wget -qO- -T 3 http://&lt;service&gt;</code>, ואז <code>exit</code>.`) };
  };
  function installPodShell() {
    if (E._podShell) return; E._podShell = true;
    const C2 = E.cmds;
    if (!C2.ps) C2.ps = () => ({ err: true, out: "ps: command not found" });
    if (!C2.id) C2.id = (a, ctx) => E.host(ctx.W).user === "root" ? "uid=0(root) gid=0(root) groups=0(root)" : "uid=1000(dev) gid=1000(dev) groups=1000(dev)";
    Object.keys(C2).forEach(name => {
      const base = C2[name];
      C2[name] = function (a, ctx) {
        const h = E.host(ctx.W), ps = h && h.podShell;
        if (!ps || ctx.from) return base(a, ctx);
        const W = ctx.W, c = W.clusters[ps.cluster], pod = c && E.find(c, "Pod", ps.pod, ps.ns);
        const leave = () => { delete W.hosts[W.at]; W.at = h.parent || "laptop"; };
        if (name === "exit" || name === "logout") { leave(); return ""; }
        if (!pod || pod.metadata.deletionTimestamp || !pod.status.containerStatuses.some(s => s.state.running)) { leave(); return { err: true, code: 137, out: "command terminated with exit code 137" }; }
        if (name === "ps") { const ct0 = pod.spec.containers.find(y => y.name === ps.container) || pod.spec.containers[0]; return `PID   USER     TIME  COMMAND\n    1 root      0:02 ${[].concat(ct0.command || ["/app/server"], ct0.args || []).join(" ")}\n   27 root      0:00 sh\n   33 root      0:00 ps`; }
        if (!POD_OK.includes(name)) return { err: true, code: 127, out: `sh: ${name}: not found` };
        const ct = pod.spec.containers.find(y => y.name === ps.container) || pod.spec.containers[0];
        return base(a, Object.assign({}, ctx, { from: { kind: "pod", pod, cluster: ps.cluster, container: ct } }));
      };
    });
  }

  // world bookkeeping used by task checks
  E.inits.push(W => { W.kubeLog = []; W.authLog = []; });
  E.queryExt.push(function (Q, W) {
    Q.k = Q.k || {};
    Q.k.ranOn = (cluster, re) => (W.kubeLog || []).some(x => x.cluster === cluster && re.test(x.verb + " " + x.line));
    Q.k.kube = (re) => (W.kubeLog || []).filter(x => re.test(x.line));
    Q.k.auth = (fn) => (W.authLog || []).filter(fn);
    Q.k.inPod = (re, podPrefix) => W.hist.some(h => /^pod:/.test(h.host || "") && (!podPrefix || h.host.split("/").pop().startsWith(podPrefix)) && re.test(h.cmd));
    Q.k.can = (who, verb, res, ns, cname) => { const c = Q.k.c(cname); const d = E.kindOf(res.split("/")[0]); const sub = res.split("/")[1]; const m = String(who).match(/^system:serviceaccount:([^:]+):/); return E.can(W, c, { user: who, groups: (m ? ["system:serviceaccounts", "system:serviceaccounts:" + m[1]] : []).concat(["system:authenticated"]) }, verb, apiGroup(d), d.plural + (sub ? "/" + sub : ""), d.nsd ? ns : null, null); };
    Q.k.canAs = (who, verb, res, ns, cname) => { const c = Q.k.c(cname); const d = E.kindOf(res.split("/")[0]); const sub = res.split("/")[1]; return E.can(W, c, who, verb, apiGroup(d), d.plural + (sub ? "/" + sub : ""), d.nsd ? ns : null, null); };
  });

  // ---------------- teacher notes for kubectl ----------------
  E.explain.push(function (argv, W, line) {
    if (argv[0] !== "kubectl" && argv[0] !== "k") return;
    const v = argv[1], rest = argv.slice(2).join(" ");
    const N = (key, en, he) => ({ key, en, he });
    if (v === "get" && /^(po|pod|pods)\b/.test(rest) && /-o wide/.test(rest)) return N("get-wide", "<b>-o wide</b> adds the pod IP and the NODE column. When several pods fail together, check whether they share a node: that points at the node, not the app.", "<b>-o wide</b> מוסיף את ה-IP של ה-Pod ואת עמודת NODE. כשכמה Pod-ים נופלים יחד, בדוק אם הם על אותו node: זה מצביע על ה-node ולא על האפליקציה.");
    if (v === "get" && /^(po|pod|pods)\b/.test(rest)) return N("get-pods", "Read a pod row left to right: <b>READY 1/1</b> means containers that passed readiness out of all containers. <b>STATUS</b> is the most interesting reason, not a phase. <b>RESTARTS</b> that keep growing mean the container starts and dies again and again.", "קרא שורה של Pod משמאל לימין: <b>READY 1/1</b> אומר כמה containers עברו readiness מתוך כמה. <b>STATUS</b> הוא הסיבה הכי מעניינת, לא שלב. <b>RESTARTS</b> שממשיך לעלות אומר שה-container עולה ומת שוב ושוב.");
    if (v === "describe" && /^(po|pod|pods)\b/.test(rest)) return N("describe-pod", "In <b>describe pod</b> read three places: <b>State / Last State</b> (why the container stopped, with its exit code), <b>Events</b> at the bottom (what the scheduler and kubelet tried), and <b>Limits / Requests</b>.", "ב-<b>describe pod</b> קרא שלושה מקומות: <b>State / Last State</b> (למה ה-container נעצר, עם exit code), <b>Events</b> בתחתית (מה ה-scheduler וה-kubelet ניסו), ו-<b>Limits / Requests</b>.");
    if (v === "logs" && /(-p\b|--previous)/.test(rest)) return N("logs-prev", "<b>--previous</b> shows the logs of the container that already died. Without it you see the new container, which may not have reached the error yet.", "<b>--previous</b> מציג את הלוגים של ה-container שכבר מת. בלי זה אתה רואה את ה-container החדש, שאולי עוד לא הגיע לשגיאה.");
    if (v === "logs") return N("logs", "<b>kubectl logs</b> shows the container's stdout and stderr. If the app writes logs to a file inside the container, you will see nothing here: that is why containers should log to stdout.", "<b>kubectl logs</b> מציג את ה-stdout וה-stderr של ה-container. אם האפליקציה כותבת לוג לקובץ בתוך ה-container, לא תראה כאן כלום: לכן containers צריכים לכתוב ל-stdout.");
    if (v === "get" && /^(ev|events)\b/.test(rest)) return N("events", "Events are the cluster's diary: the scheduler, the kubelet and controllers write what they tried and why it failed. They are kept for about one hour only, so look early.", "Events הם היומן של ה-cluster: ה-scheduler, ה-kubelet וה-controllers כותבים מה ניסו ולמה זה נכשל. הם נשמרים בערך שעה בלבד, אז הסתכל מוקדם.");
    if (v === "apply") return N("apply", "<b>apply</b> is declarative: you send the state you want and Kubernetes works out the difference. Running it twice is safe: the second time prints <b>unchanged</b>.", "<b>apply</b> הוא הצהרתי: אתה שולח את המצב שאתה רוצה ו-Kubernetes מחשב את ההבדל. מותר להריץ פעמיים: בפעם השנייה יודפס <b>unchanged</b>.");
    if (v === "scale") return N("scale", "<b>scale</b> changes spec.replicas. The ReplicaSet controller sees the gap between desired and actual and creates or deletes pods. If the YAML in Git says otherwise, the next deploy (or GitOps) will undo this.", "<b>scale</b> משנה את spec.replicas. ה-ReplicaSet controller רואה פער בין הרצוי למצוי ויוצר או מוחק Pod-ים. אם ה-YAML ב-Git אומר אחרת, ה-deploy הבא (או GitOps) יבטל את זה.");
    if (v === "rollout" && /undo/.test(rest)) return N("undo", "<b>rollout undo</b> copies the previous ReplicaSet's pod template back into the Deployment. It is the fastest way to stop the damage. The root cause still needs fixing in Git.", "<b>rollout undo</b> מעתיק בחזרה ל-Deployment את ה-template של ה-ReplicaSet הקודם. זו הדרך הכי מהירה לעצור נזק. את שורש הבעיה עדיין צריך לתקן ב-Git.");
    if (v === "expose") return N("expose", "A Service is a stable name and virtual IP in front of pods that come and go. It finds its pods by <b>label selector</b>, not by name: if the labels do not match, the Service has no endpoints.", "Service הוא שם קבוע ו-IP וירטואלי מול Pod-ים שבאים והולכים. הוא מוצא את ה-Pod-ים לפי <b>label selector</b>, לא לפי שם: אם ה-labels לא תואמים, ל-Service אין endpoints.");
    if (v === "get" && /^(ep|endpoints)\b/.test(rest)) return N("endpoints", "Endpoints are the list of <b>ready</b> pod IPs behind a Service. Empty endpoints answer most 'the Service doesn't work' tickets: either no pod matches the selector, or none is ready.", "Endpoints הם רשימת כתובות ה-IP של Pod-ים <b>מוכנים</b> מאחורי Service. endpoints ריקים עונים על רוב הקריאות של 'ה-Service לא עובד': או שאין Pod שמתאים ל-selector, או שאף אחד לא ready.");
    if (v === "exec") return N("exec", "<b>exec</b> runs a command inside a running container, with the container's own network, DNS and environment. It is how you test from the app's point of view.", "<b>exec</b> מריץ פקודה בתוך container רץ, עם הרשת, ה-DNS וה-environment שלו. ככה בודקים מנקודת המבט של האפליקציה.");
    if (v === "top") return N("top", "<b>top</b> shows real usage (from metrics-server), while <b>describe node</b> shows what was <b>requested</b>. The scheduler only looks at requests, so a node can be 'full' while top shows it idle.", "<b>top</b> מציג שימוש אמיתי (מ-metrics-server), ו-<b>describe node</b> מציג מה <b>ביקשו</b>. ה-scheduler מסתכל רק על requests, אז node יכול להיות 'מלא' כש-top מראה שהוא כמעט לא עובד.");
    if (v === "drain") return N("drain", "<b>drain</b> = cordon (no new pods) + evict every pod. Evictions respect PodDisruptionBudgets, which is why a drain can hang: it waits instead of breaking your availability.", "<b>drain</b> = cordon (בלי Pod-ים חדשים) + eviction לכל Pod. ה-eviction מכבד PodDisruptionBudget, ולכן drain יכול להיתקע: הוא מחכה במקום לפגוע בזמינות.");
    if (v === "config") return N("config", "kubectl reads <b>~/.kube/config</b>: clusters (where), users (who), and contexts (a cluster + user + default namespace). The current context decides where every command goes.", "kubectl קורא את <b>~/.kube/config</b>: clusters (לאן), users (מי), ו-contexts (cluster + user + namespace ברירת מחדל). ה-context הנוכחי קובע לאן כל פקודה הולכת.");
    if (v === "port-forward") return N("pf", "<b>port-forward</b> tunnels a local port through the API server to one pod. Great for debugging, never for production traffic: it is one connection through the control plane.", "<b>port-forward</b> מעביר port מקומי דרך ה-API server ל-Pod אחד. מצוין לדיבאג, אף פעם לא לתעבורת production: זה חיבור אחד דרך ה-control plane.");
    if (v === "get" && /nodepool|nodeclaim/.test(rest)) return N("karp-get", "A <b>NodePool</b> says what nodes Karpenter may create. A <b>NodeClaim</b> is one node Karpenter decided to launch: it exists before the EC2 instance is ready, so you can watch it go from launched to ready.", "<b>NodePool</b> אומר אילו nodes מותר ל-Karpenter ליצור. <b>NodeClaim</b> הוא node אחד ש-Karpenter החליט להרים: הוא קיים לפני שה-EC2 מוכן, אז אפשר לראות אותו עובר מ-launched ל-ready.");
  });

  // ---------------- task-check helpers ----------------
  E.queryExt.push(function (Q, W) {
    const cl = (name) => name ? W.clusters[name] : E.cluster(W) || Object.values(W.clusters)[0];
    Q.k = Object.assign(Q.k || {}, {
      c: cl,
      get: (kind, name, ns, cname) => { const c = cl(cname); return c && E.find(c, kind, name, ns || "default"); },
      list: (kind, ns, cname) => { const c = cl(cname); return c ? E.list(c, kind, ns) : []; },
      pods: (sel, ns, cname) => { const c = cl(cname); if (!c) return []; return E.list(c, "Pod", ns || "default").filter(p => !p.metadata.deletionTimestamp && E.labelsMatch(p.metadata.labels, sel)); },
      readyPods: (sel, ns, cname) => Q.k.pods(sel, ns, cname).filter(podReady),
      deployReady: (name, ns, cname) => { const d = Q.k.get("Deployment", name, ns, cname); if (!d || !d.status) return false; const want = d.spec.replicas; return d.status.readyReplicas === want && d.status.updatedReplicas === want && d.status.replicas === want; },
      endpoints: (svc, ns, cname) => { const c = cl(cname); const s = c && E.find(c, "Service", svc, ns || "default"); return s ? E.endpoints(W, c, s) : []; },
      status: (p) => E.podStatus(p),
      image: (dep, ns, cname) => { const d = Q.k.get("Deployment", dep, ns, cname); return d && d.spec.template.spec.containers[0].image; },
      nodes: (cname) => { const c = cl(cname); return c ? E.list(c, "Node") : []; },
      events: (re, cname) => { const c = cl(cname); return c ? c.events.filter(e => re.test(e.reason + " " + e.msg)) : []; },
      curl: (url, fromPodSel, ns, cname) => { const c = cl(cname); const u = E.parseUrl(url); const p = fromPodSel ? Q.k.readyPods(fromPodSel, ns, cname)[0] : null; const from = p ? { kind: "pod", pod: p, cluster: c.name } : { kind: "host", host: "laptop" }; return E.connect(W, from, u.host, u.port, { method: "GET", path: u.path }); }
    });
  });
})();
