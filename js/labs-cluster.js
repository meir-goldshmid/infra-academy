/* Labs engine: the control plane of a kubeadm cluster, seen from the node (ssh cp-1).
   - Static pods: the kubelet on the control-plane host watches /etc/kubernetes/manifests (etcd, kube-apiserver,
     kube-controller-manager, kube-scheduler). Saving a manifest makes a new pod; a bad YAML, an unknown flag or a
     missing cert path makes the container fail, like the real thing. crictl shows the containers; journalctl -u kubelet
     shows the kubelet's side.
   - kubectl goes through the API server for real: no API server = "connection refused"; expired certs = x509 or
     Unauthorized; a missing ~/.kube/config = localhost:8080.
   - etcdctl (TLS flags required), etcdutl snapshot status/restore, kubeadm certs / upgrade plan, openssl x509, crictl.
   - Worker hosts: kubelet + containerd units, swap; the Node goes NotReady when its kubelet stops posting status.
   World: W.cp = { cluster, host, node, ip, comps: {name: {key, phase, pod, ctrs, gen, ...}}, gens: {gen: notAfter ms},
                   certGen, dataDirs: {dir: objs[]}, snaps: {id: {...}}, okCalls, seen, etcdOk, plan }. */
(function () {
  "use strict";
  const root = typeof window !== "undefined" ? window : globalThis;
  const E = root.INFRA.labEngine;
  const C = E.cmds;
  const err = (out, code) => ({ err: true, code: code == null ? 1 : code, out });
  const tx = (ctx) => E.tx(ctx.W);
  const COMPS = ["etcd", "kube-apiserver", "kube-controller-manager", "kube-scheduler"];
  const MDIR = "/etc/kubernetes/manifests";
  const PKI = "/etc/kubernetes/pki";
  const VER = "v1.33.4", ETCDV = "3.5.21";
  const IMG = { etcd: "registry.k8s.io/etcd:3.5.21-0", "kube-apiserver": "registry.k8s.io/kube-apiserver:" + VER, "kube-controller-manager": "registry.k8s.io/kube-controller-manager:" + VER, "kube-scheduler": "registry.k8s.io/kube-scheduler:" + VER };
  const IMGID = { etcd: "499038711c081", "kube-apiserver": "6ba9545b2183e", "kube-controller-manager": "8d72586a76469", "kube-scheduler": "1d579cb6d6967", "kube-proxy": "f1184a0bd7fe5", coredns: "1cf5f116067c6", pause: "873ed75102791" };
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  E.inits.push(W => { W.cp = null; });
  const hx = (str, n) => { let out = ""; for (let i = 0; out.length < n; i++) { let h = 2166136261 ^ i; const t = str + "#" + i; for (let j = 0; j < t.length; j++) { h ^= t.charCodeAt(j); h = Math.imul(h, 16777619); } out += (h >>> 0).toString(16).padStart(8, "0"); } return out.slice(0, n); };
  const hexOf = (W, n) => { let s = ""; for (let i = 0; i < n; i++) s += "0123456789abcdef"[Math.floor(W.rand() * 16)]; return s; };
  const wallMs = (W) => E.wall(W).getTime();
  const sslDate = (ms) => { const d = new Date(ms); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, " ")} ${d.toISOString().slice(11, 19)} ${d.getUTCFullYear()} GMT`; };
  const kaDate = (ms) => { const d = new Date(ms); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, "0")}, ${d.getUTCFullYear()} ${d.toISOString().slice(11, 16)} UTC`; };
  const isoS = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, "Z");
  const klog = (W, lvl, file, msg) => { const d = E.wall(W); const us = String(Math.floor(W.rand() * 1e6)).padStart(6, "0"); return `${lvl}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")} ${d.toISOString().slice(11, 19)}.${us}       1 ${file}] ${msg}`; };
  const jlog = (W, lvl, caller, msg, extra) => JSON.stringify(Object.assign({ level: lvl, ts: E.wall(W).toISOString().replace("Z", "+0000").replace(/\.(\d{3})/, ".$1"), caller, msg }, extra || {}));
  const isRoot = (ctx) => E.host(ctx.W).user === "root" || !!ctx.sudo;
  const base = (p) => String(p).split("/").pop();
  const humanAgo = (sec) => { sec = Math.max(0, Math.floor(sec)); if (sec < 1) return "Less than a second ago"; if (sec === 1) return "1 second ago"; if (sec < 60) return sec + " seconds ago"; if (sec < 120) return "About a minute ago"; if (sec < 3600) return Math.floor(sec / 60) + " minutes ago"; if (sec < 7200) return "About an hour ago"; if (sec < 172800) return Math.floor(sec / 3600) + " hours ago"; return Math.floor(sec / 86400) + " days ago"; };
  const crTable = (head, rows) => { const all = [head].concat(rows); const w = head.map((_, i) => Math.max(17, ...all.map(r => String(r[i]).length))); return all.map(r => r.map((x, i) => i === r.length - 1 ? String(x) : E.pad(x, w[i] + 3).slice(0, w[i] + 3)).join("").replace(/\s+$/, "")).join("\n"); };
  const boxTable = (head, rows, right) => { const all = [head].concat(rows); const w = head.map((_, i) => Math.max(...all.map(r => String(r[i]).length))); const line = "+" + w.map(n => "-".repeat(n + 2)).join("+") + "+"; const cell = (x, i, hd) => { x = String(x); if (hd) { const l = Math.floor((w[i] - x.length) / 2); return " " + " ".repeat(w[i] - x.length - l) + x + " ".repeat(l) + " "; } return (right || []).includes(i) ? " " + x.padStart(w[i]) + " " : " " + x.padEnd(w[i]) + " "; }; return [line, "|" + head.map((x, i) => cell(x, i, true)).join("|") + "|", line].concat(rows.map(r => "|" + r.map((x, i) => cell(x, i)).join("|") + "|"), line).join("\n"); };
  const mb = (bytes) => (bytes / 1e6).toFixed(1) + " MB";

  // ---------------- certificates ----------------
  // a PEM whose body is JSON, so openssl (js/labs-net.js and the wrapper below) can show its dates
  E.k8sCert = (o) => { const body = E.b64(JSON.stringify({ cn: o.cn, sans: o.sans || [o.cn], issuer: o.issuer, notBefore: sslDate(o.from), notAfter: sslDate(o.to), selfSigned: !!o.ca, expired: false, k8s: 1, gen: o.gen || 0, ca: !!o.ca, ms: o.to })); return "-----BEGIN CERTIFICATE-----\n" + (body.match(/.{1,64}/g) || []).join("\n") + "\n-----END CERTIFICATE-----\n"; };
  const certOf = (pem) => { const m = String(pem || "").match(/-----BEGIN CERTIFICATE-----\n([\s\S]*?)\n-----END CERTIFICATE-----/); if (!m) return null; try { return JSON.parse(E.unb64(m[1].replace(/\n/g, ""))); } catch (e) { return null; } };
  const keyPem = (name) => `-----BEGIN RSA PRIVATE KEY-----\nMIIEowIBAAKCAQEA${E.b64(name).replace(/=+$/, "")}x7kQnZ3pT0aC9u2wq8hJvL1sYbR4eKdF6mN0tGcV\n-----END RSA PRIVATE KEY-----\n`;
  // every leaf cert kubeadm makes: [file (under pki), cn, issuer, kubeadm name]
  const LEAVES = [
    ["apiserver", "kube-apiserver", "kubernetes", "apiserver"], ["apiserver-etcd-client", "kube-apiserver-etcd-client", "etcd-ca", "apiserver-etcd-client"],
    ["apiserver-kubelet-client", "kube-apiserver-kubelet-client", "kubernetes", "apiserver-kubelet-client"], ["front-proxy-client", "front-proxy-client", "front-proxy-ca", "front-proxy-client"],
    ["etcd/server", "cp-1", "etcd-ca", "etcd-server"], ["etcd/peer", "cp-1", "etcd-ca", "etcd-peer"], ["etcd/healthcheck-client", "kube-etcd-healthcheck-client", "etcd-ca", "etcd-healthcheck-client"]
  ];
  const KCONFS = [["admin.conf", "kubernetes-admin", "kubernetes-admin"], ["super-admin.conf", "kubernetes-super-admin", "kubernetes-super-admin"], ["controller-manager.conf", "system:kube-controller-manager", "system:kube-controller-manager"], ["scheduler.conf", "system:kube-scheduler", "system:kube-scheduler"]];
  function kubeconfig(cp, user, gen) {
    const ca = E.b64(E.k8sCert({ cn: "kubernetes", issuer: "kubernetes", from: cp.caFrom, to: cp.caTo, ca: true }));
    const crt = E.b64(E.k8sCert({ cn: user, issuer: "kubernetes", from: cp.gens[gen].from, to: cp.gens[gen].to, gen }));
    return `apiVersion: v1\nclusters:\n- cluster:\n    certificate-authority-data: ${ca}\n    server: https://${cp.ip}:6443\n  name: kubernetes\ncontexts:\n- context:\n    cluster: kubernetes\n    user: ${user}\n  name: ${user}@kubernetes\ncurrent-context: ${user}@kubernetes\nkind: Config\npreferences: {}\nusers:\n- name: ${user}\n  user:\n    client-certificate-data: ${crt}\n    client-key-data: ${E.b64(keyPem(user + gen))}\n`;
  }
  function writeCerts(W, cp, gen) {
    const h = W.hosts[cp.host], g = cp.gens[gen];
    const sans = { apiserver: ["kubernetes", "kubernetes.default", "kubernetes.default.svc", "kubernetes.default.svc.cluster.local", cp.node, "10.96.0.1", cp.ip], "etcd/server": [cp.node, "localhost", "127.0.0.1", cp.ip, "::1"], "etcd/peer": [cp.node, "localhost", "127.0.0.1", cp.ip, "::1"] };
    LEAVES.forEach(([f, cn, iss]) => { E.write(W, `${PKI}/${f}.crt`, E.k8sCert({ cn, issuer: iss, from: g.from, to: g.to, gen, sans: sans[f] }), h); E.write(W, `${PKI}/${f}.key`, keyPem(f + gen), h); secret(h, `${PKI}/${f}.key`); });
    KCONFS.forEach(([f, user]) => { E.write(W, `/etc/kubernetes/${f}`, kubeconfig(cp, user, gen), h); secret(h, `/etc/kubernetes/${f}`); });
  }
  function secret(h, p) { h.modes = h.modes || {}; h.modes[p] = "600"; h.owners = h.owners || {}; h.owners[p] = "root"; }
  const expired = (W, gen) => { const g = W.cp.gens[gen]; return !g || g.to <= wallMs(W); };

  // ---------------- manifests (what kubeadm 1.33 writes) ----------------
  const vol = (name, path, type, ro) => ({ name, path, type, ro });
  function podYaml(cp, comp, cmd, o) {
    const vols = o.vols;
    const probe = (port, path, host, scheme, extra) => `      failureThreshold: ${extra || 8}\n      httpGet:\n        host: ${host}\n        path: ${path}\n        port: ${port}\n        scheme: ${scheme}\n      initialDelaySeconds: 10\n      periodSeconds: 10\n      timeoutSeconds: 15\n`;
    return `apiVersion: v1\nkind: Pod\nmetadata:\n` + (o.ann ? `  annotations:\n    ${o.ann}\n` : "") + `  creationTimestamp: null\n  labels:\n    component: ${comp}\n    tier: control-plane\n  name: ${comp}\n  namespace: kube-system\nspec:\n  containers:\n  - command:\n` +
      cmd.map(x => `    - ${x}\n`).join("") + `    image: ${IMG[comp]}\n    imagePullPolicy: IfNotPresent\n    livenessProbe:\n` + probe(o.probe[0], o.probe[1], o.probe[2], o.probe[3]) + `    name: ${comp}\n` +
      (o.ports ? `    ports:\n    - containerPort: 6443\n      name: probe-port\n      protocol: TCP\n` : "") +
      `    resources:\n      requests:\n        cpu: ${o.cpu}\n` + (o.mem ? `        memory: ${o.mem}\n` : "") +
      `    volumeMounts:\n` + vols.map(v => `    - mountPath: ${v.path}\n      name: ${v.name}\n` + (v.ro ? "      readOnly: true\n" : "")).join("") +
      `  hostNetwork: true\n  priority: 2000001000\n  priorityClassName: system-node-critical\n  securityContext:\n    seccompProfile:\n      type: RuntimeDefault\n  volumes:\n` +
      vols.map(v => `  - hostPath:\n      path: ${v.host || v.path}\n      type: ${v.type}\n    name: ${v.name}\n`).join("") + `status: {}\n`;
  }
  const CERTVOLS = [vol("ca-certs", "/etc/ssl/certs", "DirectoryOrCreate", true), vol("etc-ca-certificates", "/etc/ca-certificates", "DirectoryOrCreate", true), vol("k8s-certs", PKI, "DirectoryOrCreate", true), vol("usr-local-share-ca-certificates", "/usr/local/share/ca-certificates", "DirectoryOrCreate", true), vol("usr-share-ca-certificates", "/usr/share/ca-certificates", "DirectoryOrCreate", true)];
  E.kubeadmManifest = function (cp, comp) {
    const ip = cp.ip, n = cp.node;
    if (comp === "etcd") return podYaml(cp, comp, ["etcd", `--advertise-client-urls=https://${ip}:2379`, `--cert-file=${PKI}/etcd/server.crt`, "--client-cert-auth=true", "--data-dir=/var/lib/etcd", "--experimental-initial-corrupt-check=true", "--experimental-watch-progress-notify-interval=5s", `--initial-advertise-peer-urls=https://${ip}:2380`, `--initial-cluster=${n}=https://${ip}:2380`, `--key-file=${PKI}/etcd/server.key`, `--listen-client-urls=https://127.0.0.1:2379,https://${ip}:2379`, "--listen-metrics-urls=http://127.0.0.1:2381", `--listen-peer-urls=https://${ip}:2380`, `--name=${n}`, `--peer-cert-file=${PKI}/etcd/peer.crt`, "--peer-client-cert-auth=true", `--peer-key-file=${PKI}/etcd/peer.key`, `--peer-trusted-ca-file=${PKI}/etcd/ca.crt`, "--snapshot-count=10000", `--trusted-ca-file=${PKI}/etcd/ca.crt`],
      { ann: `kubeadm.kubernetes.io/etcd.advertise-client-urls: https://${ip}:2379`, probe: [2381, "/livez", "127.0.0.1", "HTTP"], cpu: "100m", mem: "100Mi", vols: [vol("etcd-data", "/var/lib/etcd", "DirectoryOrCreate"), vol("etcd-certs", PKI + "/etcd", "DirectoryOrCreate")] });
    if (comp === "kube-apiserver") return podYaml(cp, comp, ["kube-apiserver", `--advertise-address=${ip}`, "--allow-privileged=true", "--authorization-mode=Node,RBAC", `--client-ca-file=${PKI}/ca.crt`, "--enable-admission-plugins=NodeRestriction", "--enable-bootstrap-token-auth=true", `--etcd-cafile=${PKI}/etcd/ca.crt`, `--etcd-certfile=${PKI}/apiserver-etcd-client.crt`, `--etcd-keyfile=${PKI}/apiserver-etcd-client.key`, "--etcd-servers=https://127.0.0.1:2379", `--kubelet-client-certificate=${PKI}/apiserver-kubelet-client.crt`, `--kubelet-client-key=${PKI}/apiserver-kubelet-client.key`, "--kubelet-preferred-address-types=InternalIP,ExternalIP,Hostname", `--proxy-client-cert-file=${PKI}/front-proxy-client.crt`, `--proxy-client-key-file=${PKI}/front-proxy-client.key`, "--requestheader-allowed-names=front-proxy-client", `--requestheader-client-ca-file=${PKI}/front-proxy-ca.crt`, "--requestheader-extra-headers-prefix=X-Remote-Extra-", "--requestheader-group-headers=X-Remote-Group", "--requestheader-username-headers=X-Remote-User", "--secure-port=6443", "--service-account-issuer=https://kubernetes.default.svc.cluster.local", `--service-account-key-file=${PKI}/sa.pub`, `--service-account-signing-key-file=${PKI}/sa.key`, "--service-cluster-ip-range=10.96.0.0/12", `--tls-cert-file=${PKI}/apiserver.crt`, `--tls-private-key-file=${PKI}/apiserver.key`],
      { ann: `kubeadm.kubernetes.io/kube-apiserver.advertise-address.endpoint: ${ip}:6443`, probe: ["probe-port", "/livez", ip, "HTTPS"], ports: true, cpu: "250m", vols: CERTVOLS });
    if (comp === "kube-controller-manager") return podYaml(cp, comp, ["kube-controller-manager", "--allocate-node-cidrs=true", "--authentication-kubeconfig=/etc/kubernetes/controller-manager.conf", "--authorization-kubeconfig=/etc/kubernetes/controller-manager.conf", "--bind-address=127.0.0.1", `--client-ca-file=${PKI}/ca.crt`, "--cluster-cidr=10.244.0.0/16", "--cluster-name=kubernetes", `--cluster-signing-cert-file=${PKI}/ca.crt`, `--cluster-signing-key-file=${PKI}/ca.key`, "--controllers=*,bootstrapsigner,tokencleaner", "--kubeconfig=/etc/kubernetes/controller-manager.conf", "--leader-elect=true", `--requestheader-client-ca-file=${PKI}/front-proxy-ca.crt`, `--root-ca-file=${PKI}/ca.crt`, `--service-account-private-key-file=${PKI}/sa.key`, "--service-cluster-ip-range=10.96.0.0/12", "--use-service-account-credentials=true"],
      { probe: [10257, "/healthz", "127.0.0.1", "HTTPS"], cpu: "200m", vols: CERTVOLS.slice(0, 2).concat([vol("flexvolume-dir", "/usr/libexec/kubernetes/kubelet-plugins/volume/exec", "DirectoryOrCreate"), vol("k8s-certs", PKI, "DirectoryOrCreate", true), vol("kubeconfig", "/etc/kubernetes/controller-manager.conf", "FileOrCreate", true)], CERTVOLS.slice(3)) });
    return podYaml(cp, comp, ["kube-scheduler", "--authentication-kubeconfig=/etc/kubernetes/scheduler.conf", "--authorization-kubeconfig=/etc/kubernetes/scheduler.conf", "--bind-address=127.0.0.1", "--kubeconfig=/etc/kubernetes/scheduler.conf", "--leader-elect=true"],
      { probe: [10259, "/livez", "127.0.0.1", "HTTPS"], cpu: "100m", vols: [vol("kubeconfig", "/etc/kubernetes/scheduler.conf", "FileOrCreate", true)] });
  };
  const flagsOf = (spec) => { const out = {}; ((((spec.spec || {}).containers || [])[0] || {}).command || []).slice(1).concat((((spec.spec || {}).containers || [])[0] || {}).args || []).forEach(x => { const m = String(x).match(/^--([^=]+)(?:=(.*))?$/); if (m) out[m[1]] = m[2] == null ? "true" : m[2]; else out["?" + x] = x; }); return out; };
  // container path -> host path through the pod's hostPath volumes (null = not mounted)
  function hostPathOf(spec, p) {
    const ct = ((spec.spec || {}).containers || [])[0] || {}, vols = (spec.spec || {}).volumes || [];
    const ms = (ct.volumeMounts || []).slice().sort((a, b) => String(b.mountPath).length - String(a.mountPath).length);
    for (const m of ms) { const mp = String(m.mountPath).replace(/\/$/, ""); if (p === mp || p.startsWith(mp + "/")) { const v = vols.find(x => x.name === m.name); if (!v || !v.hostPath) return null; return String(v.hostPath.path).replace(/\/$/, "") + p.slice(mp.length); } }
    return null;
  }
  const KNOWN = {};
  ["kube-apiserver", "etcd", "kube-controller-manager", "kube-scheduler"].forEach(c => { KNOWN[c] = new Set(); });
  const EXTRA = { "kube-apiserver": ["audit-log-path", "audit-policy-file", "audit-log-maxage", "audit-log-maxbackup", "audit-log-maxsize", "encryption-provider-config", "v", "profiling", "anonymous-auth", "oidc-issuer-url", "oidc-client-id", "feature-gates", "event-ttl", "max-requests-inflight", "max-mutating-requests-inflight", "runtime-config", "default-not-ready-toleration-seconds", "default-unreachable-toleration-seconds", "tls-min-version", "tls-cipher-suites", "kubelet-certificate-authority", "service-node-port-range", "bind-address", "etcd-compaction-interval", "goaway-chance"], etcd: ["quota-backend-bytes", "auto-compaction-retention", "auto-compaction-mode", "log-level", "initial-cluster-state", "initial-cluster-token", "heartbeat-interval", "election-timeout", "max-request-bytes", "listen-metrics-urls", "cipher-suites", "experimental-compact-hash-check-enabled"], "kube-controller-manager": ["v", "node-monitor-grace-period", "terminated-pod-gc-threshold", "feature-gates", "profiling", "cluster-signing-duration", "concurrent-deployment-syncs"], "kube-scheduler": ["v", "config", "profiling", "feature-gates"] };
  function known(comp) { if (!KNOWN[comp].size) { const sp = E.yaml.parse(E.kubeadmManifest({ ip: "10.0.0.10", node: "cp-1" }, comp)); Object.keys(flagsOf(sp)).forEach(k => KNOWN[comp].add(k)); (EXTRA[comp] || []).forEach(k => KNOWN[comp].add(k)); } return KNOWN[comp]; }

  // ---------------- building a kubeadm cluster for a lab ----------------
  // o: { certFrom, certTo (ms), workers: [names], laptopKubeconfig (default true) }
  E.kubeadmCluster = function (W, o) {
    o = o || {};
    const cp = W.cp = { cluster: "kubernetes", host: "cp-1", node: "cp-1", ip: "10.0.0.10", comps: {}, gens: {}, certGen: 1, dataDirs: {}, liveDir: "/var/lib/etcd", snaps: {}, okCalls: [], seen: {}, etcdOk: [], logsSeen: {}, plan: [], ctrSeq: 0, memberId: "8e9e05c52164694d", clusterId: "cdf818194e3a8c32", restores: [], renewedAt: null };
    const day = 86400000, now = wallMs(W);
    cp.gens[1] = { from: o.certFrom || now - 280 * day, to: o.certTo || (o.certFrom || now - 280 * day) + 365 * day };
    cp.caFrom = cp.gens[1].from; cp.caTo = cp.caFrom + 3650 * day;
    const workers = o.workers || ["worker-1", "worker-2"];
    const hostsMap = { "cp-1": "10.0.0.10" }; workers.forEach((w, i) => { hostsMap[w] = "10.0.0." + (11 + i); });
    // hosts: the laptop and the nodes
    E.netHost(W, "laptop", { ip: "10.0.8.23", prefix: 16, hosts: hostsMap });
    const lap = W.hosts.laptop;
    E.write(W, lap.home + "/.ssh/id_ed25519", E.sshKey("sre-key"), lap); lap.modes = lap.modes || {}; lap.modes[lap.home + "/.ssh/id_ed25519"] = "600";
    E.write(W, lap.home + "/.ssh/config", `Host cp-1 ${workers.join(" ")}\n    User sre\n    IdentityFile ~/.ssh/id_ed25519\n`, lap);
    const mk = (name, ip, role) => {
      const h = E.netHost(W, name, { user: "sre", ip, prefix: 16, hosts: hostsMap, sshUsers: { sre: ["sre-key"] }, os: "Ubuntu 24.04.1 LTS", kernel: "6.8.0-51-generic" });
      h.kube = { role, node: name, swap: false, units: { kubelet: { enabled: true, want: true, active: true, since: -86400 * 3, pid: 1100 + Math.floor(W.rand() * 300), restarts: 0, lastTry: -999 }, containerd: { enabled: true, want: true, active: true, since: -86400 * 3, pid: 700 + Math.floor(W.rand() * 200), restarts: 0, lastTry: -999 } }, upSince: -86400 * 3, downSince: null };
      E.write(W, "/etc/fstab", "# /etc/fstab: static file system information.\n/dev/disk/by-uuid/5c1b6f0e-2b44-4a8e-9a43-0c1f4c1f0b6e / ext4 defaults 0 1\n/dev/disk/by-uuid/A1B2-C3D4 /boot/efi vfat defaults 0 1\n/swap.img\tnone\tswap\tsw\t0\t0\n", h);
      E.write(W, "/proc/swaps", "Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n", h);
      E.write(W, "/var/lib/kubelet/config.yaml", `apiVersion: kubelet.config.k8s.io/v1beta1\nauthentication:\n  anonymous:\n    enabled: false\n  webhook:\n    cacheTTL: 0s\n    enabled: true\n  x509:\n    clientCAFile: ${PKI}/ca.crt\nauthorization:\n  mode: Webhook\ncgroupDriver: systemd\nclusterDNS:\n- 10.96.0.10\nclusterDomain: cluster.local\ncontainerRuntimeEndpoint: unix:///run/containerd/containerd.sock\nfailSwapOn: true\nkind: KubeletConfiguration\nrotateCertificates: true\nstaticPodPath: ${MDIR}\nstreamingConnectionIdleTimeout: 0s\nsyncFrequency: 0s\n`, h);
      E.write(W, "/etc/kubernetes/kubelet.conf", `apiVersion: v1\nclusters:\n- cluster:\n    certificate-authority-data: DATA+OMITTED\n    server: https://${cp.ip}:6443\n  name: kubernetes\ncontexts:\n- context:\n    cluster: kubernetes\n    user: system:node:${name}\n  name: system:node:${name}@kubernetes\ncurrent-context: system:node:${name}@kubernetes\nkind: Config\nusers:\n- name: system:node:${name}\n  user:\n    client-certificate: /var/lib/kubelet/pki/kubelet-client-current.pem\n    client-key: /var/lib/kubelet/pki/kubelet-client-current.pem\n`, h); secret(h, "/etc/kubernetes/kubelet.conf");
      E.write(W, PKI + "/ca.crt", E.k8sCert({ cn: "kubernetes", issuer: "kubernetes", from: cp.caFrom, to: cp.caTo, ca: true }), h);
      h.dirs.push(MDIR, "/var/lib/kubelet/pki", "/run/containerd", "/tmp", "/root");
      // a journal from the last reboot, 3 days ago
      const u = h.kube.units.kubelet, ts = (s) => `Dec 15 09:00:${String(s).padStart(2, "0")} ${name}`;
      h.journal = (h.journal || []).concat([[0, "systemd[1]", "Started kubelet.service - kubelet: The Kubernetes Node Agent."], [1, `kubelet[${u.pid}]`, `I1215 09:00:01.204119    ${u.pid} server.go:530] "Kubelet version" kubeletVersion="${VER}"`], [1, `kubelet[${u.pid}]`, `I1215 09:00:01.388912    ${u.pid} server.go:956] "Client rotation is on, will bootstrap in background"`], [2, `kubelet[${u.pid}]`, `I1215 09:00:02.011733    ${u.pid} kubelet.go:2446] "SyncLoop ADD" source="api" pods=[]`], [9, `kubelet[${u.pid}]`, `I1215 09:00:09.512044    ${u.pid} kubelet_node_status.go:78] "Successfully registered node" node="${name}"`]].map(([s, proc, msg]) => ({ t: -259200 + s, unit: "kubelet.service", line: `${ts(s)} ${proc}: ${msg}` })));
      h.services = h.services || {};
      h.services.kubelet = { name: "kubelet", kind: "kube", desc: "kubelet: The Kubernetes Node Agent", active: true, enabled: true, failed: false, unitPath: "/usr/lib/systemd/system/kubelet.service" };
      h.services.containerd = { name: "containerd", kind: "kube", desc: "containerd container runtime", active: true, enabled: true, failed: false, unitPath: "/usr/lib/systemd/system/containerd.service" };
      return h;
    };
    const h = mk("cp-1", cp.ip, "control-plane");
    workers.forEach(w => mk(w, hostsMap[w], "worker"));
    // the cluster objects
    const c = E.addCluster(W, "kubernetes", { context: "kubernetes-admin@kubernetes", user: "kubernetes-admin", server: `https://${cp.ip}:6443`, namespaces: ["kube-public", "kube-node-lease"] });
    c.version = VER; c.kubeadm = true;
    E.put(W, c, { apiVersion: "v1", kind: "Service", metadata: { name: "kubernetes", namespace: "default", labels: { component: "apiserver", provider: "kubernetes" } }, spec: { clusterIP: "10.96.0.1", ports: [{ name: "https", port: 443, protocol: "TCP", targetPort: 6443 }] } });
    E.addNode(W, c, "cp-1", { type: "m5.xlarge", ip: cp.ip, created: -86400 * 280, labels: { "node-role.kubernetes.io/control-plane": "" }, taints: [{ key: "node-role.kubernetes.io/control-plane", effect: "NoSchedule" }] });
    workers.forEach(w => E.addNode(W, c, w, { type: "m5.xlarge", ip: hostsMap[w], created: -86400 * 280 }));
    E.list(c, "Node").forEach(n => { n.status.nodeInfo = Object.assign(n.status.nodeInfo || {}, { kubeletVersion: VER, containerRuntimeVersion: "containerd://1.7.24", osImage: "Ubuntu 24.04.1 LTS", kernelVersion: "6.8.0-51-generic" }); delete n.metadata.labels["node.kubernetes.io/instance-type"]; delete n.metadata.labels["topology.kubernetes.io/zone"]; });
    E.addImage(W, "registry.k8s.io/coredns/coredns", "v1.12.0", { port: 53, mem: 20, size: 21, logs: [".:53", "[INFO] plugin/reload: Running configuration SHA512 = 1b226df79860026c6a52e67daa10d7f0d57ec5b023288ec00c5e05f93523c894564e15b91770d3a07ae1cfbe861d15b37d4a0027e69c546ab112970993a3b03b", "CoreDNS-1.12.0", "linux/amd64, go1.23.3, 51e11f1"] });
    E.addImage(W, "registry.k8s.io/kube-proxy", VER, { mem: 20, size: 30, logs: [klog(W, "I", "server_linux.go:66", "\"Using iptables proxy\""), klog(W, "I", "server.go:516", `"Version info" version="${VER}"`), klog(W, "I", "proxier.go:244", "\"Setting route_localnet=1 to allow node-ports on localhost\"")] });
    E.apply(W, c, [
      Object.assign(E.deployment("coredns", { ns: "kube-system", image: "registry.k8s.io/coredns/coredns:v1.12.0", replicas: 2, labels: { "k8s-app": "kube-dns" }, ports: [53], podSpec: { tolerations: [{ key: "node-role.kubernetes.io/control-plane", effect: "NoSchedule" }], priorityClassName: "system-cluster-critical" } }), {}),
      { apiVersion: "apps/v1", kind: "DaemonSet", metadata: { name: "kube-proxy", namespace: "kube-system", labels: { "k8s-app": "kube-proxy" } }, spec: { selector: { matchLabels: { "k8s-app": "kube-proxy" } }, template: { metadata: { labels: { "k8s-app": "kube-proxy" } }, spec: { containers: [{ name: "kube-proxy", image: "registry.k8s.io/kube-proxy:" + VER }], tolerations: [{ operator: "Exists" }], priorityClassName: "system-node-critical", hostNetwork: true } } } }
    ]);
    // files on the control-plane host
    ["ca", "front-proxy-ca", "etcd/ca"].forEach(f => { E.write(W, `${PKI}/${f}.crt`, E.k8sCert({ cn: f === "etcd/ca" ? "etcd-ca" : f === "ca" ? "kubernetes" : "front-proxy-ca", issuer: f === "etcd/ca" ? "etcd-ca" : f === "ca" ? "kubernetes" : "front-proxy-ca", from: cp.caFrom, to: cp.caTo, ca: true }), h); E.write(W, `${PKI}/${f}.key`, keyPem(f), h); secret(h, `${PKI}/${f}.key`); });
    E.write(W, PKI + "/sa.key", keyPem("sa"), h); secret(h, PKI + "/sa.key"); E.write(W, PKI + "/sa.pub", "-----BEGIN PUBLIC KEY-----\nMIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAx1Yd0k3pZ\n-----END PUBLIC KEY-----\n", h);
    writeCerts(W, cp, 1); cp.firstApiCrt = E.read(W, PKI + "/apiserver.crt", h);
    COMPS.forEach(comp => { E.write(W, `${MDIR}/${comp}.yaml`, E.kubeadmManifest(cp, comp), h); secret(h, `${MDIR}/${comp}.yaml`); });
    h.dirs.push("/var/lib/etcd", "/var/lib/etcd/member", "/var/backups/etcd");
    E.write(W, "/var/lib/etcd/member/snap/db", "(bbolt database)\n", h); secret(h, "/var/lib/etcd/member/snap/db");
    cp.dataDirs["/var/lib/etcd"] = c.objs;
    // the user's kubeconfig (a copy of admin.conf, made the day the cluster was built), and the laptop's
    E.write(W, "/home/sre/.kube/config", kubeconfig(cp, "kubernetes-admin", 1), h);
    if (o.laptopKubeconfig !== false) E.write(W, lap.home + "/.kube/config", kubeconfig(cp, "kubernetes-admin", 1), lap);
    // the static pods are already running (since the last reboot, 3 days ago)
    COMPS.forEach(comp => {
      const st = cp.comps[comp] = { comp, key: null, phase: "nopod", pod: null, ctrs: [], gen: 1, attempt: 0, backoff: 0, startedAt: null };
      const txt = E.read(W, `${MDIR}/${comp}.yaml`, h);
      st.key = "ok:" + E.hash(txt, 12); st.spec = E.yaml.parse(txt);
      st.pod = { id: hexOf(W, 64), uid: hexOf(W, 32), created: -86400 * 3 };
      const ct = { id: hexOf(W, 64), comp, podId: st.pod.id, attempt: 0, created: -86400 * 3 + 2, state: "Running", exitCode: 0, logs: startLogs(W, comp, st.spec), gen: 1 };
      st.ctrs.push(ct); st.phase = "running"; st.startedAt = -86400 * 3 + 2; st.attempt = 1;
    });
    W.at = "laptop";
    return { c, cp, host: h };
  };
  // things that happen on their own at a set time (a snapshot at night, someone deleting a namespace)
  E.cpPlan = (W, item) => { W.cp.plan.push(item); };

  // ---------------- the kubelet on the control-plane host ----------------
  const H = (W) => W.hosts[W.cp.host];
  const unit = (h, n) => h.kube && h.kube.units[n];
  const jt = (W) => { const d = E.wall(W); return `${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, " ")} ${d.toISOString().slice(11, 19)}`; };
  function journal(W, h, u, proc, msg) { h.journal = h.journal || []; h.journal.push({ t: W.now, unit: u + ".service", line: `${jt(W)} ${h.name} ${proc}: ${msg}` }); if (h.journal.length > 600) h.journal.splice(0, 150); }
  const kjournal = (W, h, lvl, file, msg) => { const u = unit(h, "kubelet"); journal(W, h, "kubelet", `kubelet[${u.pid}]`, klog(W, lvl, file, msg).replace(/^(\S+ \S+)\s+1 /, `$1    ${u.pid} `)); };
  const podName = (W, comp) => `${comp}-${W.cp.node}`;
  const curCtr = (st) => st.ctrs[st.ctrs.length - 1];

  function startLogs(W, comp, spec) {
    const f = flagsOf(spec);
    if (comp === "kube-apiserver") return [klog(W, "I", "options.go:249", `external host was not specified, using ${W.cp.ip}`), klog(W, "I", "server.go:147", `Version: ${VER}`), klog(W, "I", "server.go:149", `"Golang settings" GOGC="" GOMAXPROCS="" GOTRACEBACK=""`), klog(W, "I", "shared_informer.go:350", `"Waiting for caches to sync" controller="node_authorizer"`), klog(W, "I", "secure_serving.go:211", "Serving securely on [::]:6443"), klog(W, "I", "controller.go:615", "quota admission added evaluator for: leases.coordination.k8s.io")];
    if (comp === "etcd") return [jlog(W, "info", "etcdmain/etcd.go:73", "Running: ", { args: ((spec.spec.containers[0] || {}).command || []) }), jlog(W, "info", "embed/etcd.go:311", "starting an etcd server", { "etcd-version": ETCDV, "data-dir": f["data-dir"] || "default.etcd", name: f.name || "default" }), jlog(W, "info", "embed/serve.go:250", "serving client traffic securely", { "traffic": "grpc+http", address: "127.0.0.1:2379" }), jlog(W, "info", "etcdserver/server.go:2140", "published local member to cluster through raft", { "local-member-attributes": `{Name:${f.name || "default"} ClientURLs:[https://${W.cp.ip}:2379]}` }), jlog(W, "info", "embed/serve.go:103", "ready to serve client requests")];
    if (comp === "kube-scheduler") return [klog(W, "I", "serving.go:386", "Generated self-signed cert in-memory"), klog(W, "I", "server.go:166", `"Starting Kubernetes Scheduler" version="${VER}"`), klog(W, "I", "leaderelection.go:257", "attempting to acquire leader lease kube-system/kube-scheduler..."), klog(W, "I", "leaderelection.go:271", "successfully acquired lease kube-system/kube-scheduler")];
    return [klog(W, "I", "serving.go:386", "Generated self-signed cert in-memory"), klog(W, "I", "controllermanager.go:203", `"Starting" version="${VER}"`), klog(W, "I", "leaderelection.go:257", "attempting to acquire leader lease kube-system/kube-controller-manager..."), klog(W, "I", "leaderelection.go:271", "successfully acquired lease kube-system/kube-controller-manager")];
  }
  // where etcd keeps its data on the host: --data-dir, through the etcd-data hostPath
  function etcdDir(spec) { const f = flagsOf(spec); const d = f["data-dir"] || "/default.etcd"; return hostPathOf(spec, d) || "container:" + d; }
  // can this component start with this manifest? {fail: [log lines]} or {}
  function startCheck(W, comp, spec) {
    const cp = W.cp, h = H(W), f = flagsOf(spec);
    const bad = Object.keys(f).find(k => k.startsWith("?") || !known(comp).has(k));
    if (bad) return { fail: comp === "etcd" ? [`flag provided but not defined: -${bad.replace(/^\?/, "")}`, "Usage:", "", "  etcd [flags]", "    Start an etcd server."] : [`Error: unknown flag: --${bad.replace(/^\?/, "")}`, "Usage:", `  ${comp} [flags]`, "", "Generic flags:", "", "      --advertise-address ip ..."] };
    const fileFlags = Object.keys(f).filter(k => /^(\/|)/.test(f[k]) && String(f[k]).startsWith("/etc/kubernetes"));
    for (const k of fileFlags) {
      const hp = hostPathOf(spec, f[k]);
      if (!hp || E.read(W, hp, h) == null) return { fail: comp === "etcd" ? [jlog(W, "fatal", "etcdmain/etcd.go:204", "discovery failed", { error: `open ${f[k]}: no such file or directory` })] : [klog(W, "E", "run.go:72", `"command failed" err="open ${f[k]}: no such file or directory"`)] };
    }
    if (comp === "kube-apiserver") {
      const eps = String(f["etcd-servers"] || "").split(",");
      const good = eps.some(u => /^https:\/\/(127\.0\.0\.1|localhost|10\.0\.0\.10):2379$/.test(u));
      const ca = certOf(E.read(W, hostPathOf(spec, f["etcd-cafile"] || "") || "", h)), cl = certOf(E.read(W, hostPathOf(spec, f["etcd-certfile"] || "") || "", h));
      const addr = (eps[0] || "").replace(/^\w+:\/\//, "");
      const dial = (why) => ({ fail: [klog(W, "I", "options.go:249", `external host was not specified, using ${cp.ip}`), klog(W, "I", "server.go:147", `Version: ${VER}`), klog(W, "W", "logging.go:55", `[core] [Channel #1 SubChannel #2]grpc: addrConn.createTransport failed to connect to {Addr: "${addr}", ServerName: "${addr}", }. Err: connection error: desc = "${why}"`), klog(W, "W", "logging.go:55", `[core] [Channel #1 SubChannel #2]grpc: addrConn.createTransport failed to connect to {Addr: "${addr}", ServerName: "${addr}", }. Err: connection error: desc = "${why}"`), klog(W, "F", "instance.go:226", "Error creating leases: error creating storage factory: context deadline exceeded")] });
      if (!good) return dial(/:2380$/.test(addr) ? "transport: authentication handshake failed: remote error: tls: bad certificate" : /^http:/.test(eps[0] || "") ? "error reading server preface: EOF" : `transport: Error while dialing: dial tcp ${addr}: connect: connection refused`);
      if (!ca || ca.cn !== "etcd-ca") return dial("transport: authentication handshake failed: tls: failed to verify certificate: x509: certificate signed by unknown authority");
      if (!cl || cl.issuer !== "etcd-ca") return dial("transport: authentication handshake failed: remote error: tls: bad certificate");
      if (!running(W, "etcd")) return dial("transport: Error while dialing: dial tcp 127.0.0.1:2379: connect: connection refused");
    }
    return {};
  }
  const running = (W, comp) => { const st = W.cp.comps[comp]; return st.phase === "running" && curCtr(st) && curCtr(st).state === "Running"; };
  E.cpRunning = running;
  // a fresh, empty etcd: what the API server writes on first start (namespaces, the kubernetes Service), plus the nodes registering again
  function freshData(c) { return E.clone(c.objs.filter(o => (o.kind === "Namespace" && ["default", "kube-system", "kube-public", "kube-node-lease"].includes(o.metadata.name)) || o.kind === "Node" || (o.kind === "Service" && ["kubernetes", "kube-dns"].includes(o.metadata.name)))); }
  function launch(W, comp) {
    const cp = W.cp, st = cp.comps[comp], h = H(W);
    const ct = { id: hexOf(W, 64), comp, podId: st.pod.id, attempt: st.attempt, created: W.now, state: "Running", exitCode: 0, logs: [], gen: cp.certGen };
    st.attempt++;
    const r = startCheck(W, comp, st.spec);
    st.ctrs.push(ct); if (st.ctrs.length > 2) st.ctrs.splice(0, st.ctrs.length - 2);
    if (r.fail) {
      ct.state = "Exited"; ct.exitCode = 1; ct.logs = r.fail; ct.finished = W.now + 1;
      st.backoff = Math.min(40, st.backoff ? st.backoff * 2 : 10); st.phase = "crashloop"; st.nextAt = W.now + st.backoff;
      kjournal(W, h, "E", "pod_workers.go:1301", `"Error syncing pod, skipping" err="failed to \\"StartContainer\\" for \\"${comp}\\" with CrashLoopBackOff: \\"back-off ${st.backoff}s restarting failed container=${comp} pod=${podName(W, comp)}_kube-system(${st.pod.uid})\\"" pod="kube-system/${podName(W, comp)}" podUID="${st.pod.uid}"`);
      return;
    }
    ct.logs = startLogs(W, comp, st.spec);
    st.phase = "running"; st.gen = cp.certGen; st.startedAt = W.now; st.backoff = 0;
    if (comp === "etcd") {
      const c = W.clusters[cp.cluster], dir = etcdDir(st.spec);
      let data = cp.dataDirs[dir];
      if (data !== c.objs) {
        if (!data) { data = freshData(c); if (!dir.startsWith("container:")) { h.dirs.push(dir, dir + "/member"); E.write(W, dir + "/member/snap/db", "(bbolt database)\n", h); } ct.logs.splice(1, 0, jlog(W, "info", "etcdserver/raft.go:530", "starting local member", { "local-member-id": cp.memberId, "cluster-id": cp.clusterId })); }
        // the old dir keeps what was live; the live array keeps its identity and now holds the new dir's data
        Object.keys(cp.dataDirs).forEach(k => { if (cp.dataDirs[k] === c.objs) cp.dataDirs[k] = E.clone(c.objs); });
        c.objs.splice(0, c.objs.length, ...data); cp.dataDirs[dir] = c.objs;
        cp.liveDir = dir; cp.swappedAt = W.now;
        // the API server's watch cache now points at revisions that no longer exist: it restarts
        const api = cp.comps["kube-apiserver"];
        if (running(W, "kube-apiserver")) { const ac = curCtr(api); ac.state = "Exited"; ac.exitCode = 1; ac.finished = W.now; ac.logs.push(klog(W, "W", "watcher.go:338", `watch chan error: etcdserver: mvcc: required revision has been compacted`), klog(W, "E", "reflector.go:166", `"Unhandled Error" err="storage/cacher.go:/pods: Failed to watch *core.Pod: the server has asked for the client to provide credentials"`), klog(W, "F", "hooks.go:204", "PostStartHook \"start-service-ip-repair-controllers\" failed: unable to perform initial IP and Port allocation check")); api.phase = "crashloop"; api.backoff = 10; api.nextAt = W.now + 10; }
      }
      cp.liveDir = dir;
    }
    kjournal(W, h, "I", "kubelet.go:2554", `"SyncLoop (PLEG): event for pod" pod="kube-system/${podName(W, comp)}" event={"ID":"${st.pod.uid}","Type":"ContainerStarted","Data":"${ct.id}"}`);
  }
  function killCtr(W, comp, code) { const st = W.cp.comps[comp], ct = curCtr(st); if (ct && ct.state === "Running") { ct.state = "Exited"; ct.exitCode = code == null ? 0 : code; ct.finished = W.now; } }
  function kubeletSync(W) {
    const cp = W.cp, h = H(W);
    const ku = unit(h, "kubelet"), cd = unit(h, "containerd");
    if (!ku.active || !cd.active) return;
    // non-hidden files directly in the folder (the kubelet reads every one, .bak or not)
    const files = Object.keys(h.fs).filter(k => k.startsWith(MDIR + "/") && !k.slice(MDIR.length + 1).includes("/") && !base(k).startsWith(".")).sort();
    const defs = {}, errs = {};
    files.forEach(f => {
      const txt = h.fs[f]; let o;
      try { o = E.yaml.parse(txt); } catch (e) { errs[f] = `yaml: ${String(e.message).replace(/^line (\d+): .*/, "line $1: did not find expected key")}`; return; }
      if (!o || typeof o !== "object" || !o.kind) { errs[f] = "Object 'Kind' is missing in '" + String(txt).slice(0, 40).replace(/\n/g, " ") + "...'"; return; }
      if (o.kind !== "Pod" || !o.metadata || !o.metadata.name || !o.spec || !Array.isArray(o.spec.containers) || !o.spec.containers.length || !Array.isArray(o.spec.containers[0].command)) { errs[f] = "invalid pod: spec.containers[0].command: Required value"; return; }
      const n = o.metadata.name;
      if (defs[n]) { if (!cp.dupLogged || cp.dupLogged !== f) { cp.dupLogged = f; kjournal(W, h, "W", "config.go:420", `"Pod failed validation, ignoring" pod="kube-system/${n}-${cp.node}" source="file" path="${f}" err="metadata.name: Duplicate value: \\"${n}\\""`); } return; }
      defs[n] = { f, txt, o };
    });
    COMPS.forEach(comp => {
      const st = cp.comps[comp]; const def = defs[comp];
      let key = "none", ef = null;
      if (def) key = "ok:" + E.hash(def.txt, 12);
      else { ef = Object.keys(errs).find(f => base(f).startsWith(comp)); if (ef) key = "err:" + E.hash(h.fs[ef], 12); }
      if (key !== st.key) {
        const had = !!st.pod;
        if (had) { killCtr(W, comp, 0); kjournal(W, h, "I", "kubelet.go:2462", `"SyncLoop REMOVE" source="file" pods=["kube-system/${podName(W, comp)}"]`); }
        st.key = key; st.pod = null; st.spec = null; st.attempt = 0; st.backoff = 0;
        if (def) { st.spec = def.o; st.pod = { id: hexOf(W, 64), uid: hexOf(W, 32), created: W.now }; st.phase = "starting"; st.nextAt = W.now + 3; kjournal(W, h, "I", "kubelet.go:2446", `"SyncLoop ADD" source="file" pods=["kube-system/${podName(W, comp)}"]`); }
        else { st.phase = "nopod"; if (!had) st.ctrs = st.ctrs; }
        st.errAt = -999;
      }
      if (ef && W.now - (st.errAt || -999) >= 20) { st.errAt = W.now; kjournal(W, h, "E", "file.go:187", `"Could not process manifest file" err="${ef}: couldn't parse as pod(${errs[ef].replace(/"/g, '\\"')}), please check config file" path="${ef}"`); }
      if ((st.phase === "starting" || st.phase === "crashloop") && W.now >= st.nextAt) launch(W, comp);
      if (st.phase === "running" && curCtr(st) && curCtr(st).state !== "Running") { st.phase = "starting"; st.nextAt = W.now + 2; }
    });
    // the API server's liveness probe checks etcd: no etcd for a while = the kubelet kills it
    const api = cp.comps["kube-apiserver"];
    if (running(W, "kube-apiserver")) {
      if (!running(W, "etcd")) { api.noEtcd = api.noEtcd == null ? W.now : api.noEtcd; if (W.now - api.noEtcd >= 8) { const ac = curCtr(api); ac.logs.push(klog(W, "W", "logging.go:55", `[core] [Channel #5 SubChannel #6]grpc: addrConn.createTransport failed to connect to {Addr: "127.0.0.1:2379", ServerName: "127.0.0.1:2379", }. Err: connection error: desc = "transport: Error while dialing: dial tcp 127.0.0.1:2379: connect: connection refused"`), klog(W, "E", "status.go:71", `"Unhandled Error" err="apiserver received an error that is not an metav1.Status: &errors.errorString{s:\\"context deadline exceeded\\"}: context deadline exceeded"`)); killCtr(W, "kube-apiserver", 137); api.phase = "crashloop"; api.backoff = 10; api.nextAt = W.now + 10; api.noEtcd = null; kjournal(W, h, "I", "kuberuntime_container.go:808", `"Killing container with a grace period" pod="kube-system/${podName(W, "kube-apiserver")}" containerName="kube-apiserver" reason="Container kube-apiserver failed liveness probe, will be restarted" gracePeriod=30`); } }
      else api.noEtcd = null;
    }
    // runtime noise: what each running component complains about right now
    if (W.now - (cp.noiseAt || -999) >= 10) {
      cp.noiseAt = W.now;
      const exp = (comp) => running(W, comp) && expired(W, curCtr(cp.comps[comp]).gen);
      const now = isoS(wallMs(W));
      if (running(W, "kube-apiserver") && (exp("kube-apiserver") || exp("etcd"))) { const g = cp.gens[curCtr(cp.comps[exp("etcd") ? "etcd" : "kube-apiserver"]).gen]; curCtr(api).logs.push(klog(W, "W", "logging.go:55", `[core] [Channel #3 SubChannel #4]grpc: addrConn.createTransport failed to connect to {Addr: "127.0.0.1:2379", ServerName: "127.0.0.1:2379", }. Err: connection error: desc = "transport: authentication handshake failed: tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time ${now} is after ${isoS(g.to)}"`), klog(W, "E", "authentication.go:73", `"Unable to authenticate the request" err="[x509: certificate has expired or is not yet valid: current time ${now} is after ${isoS(g.to)}, verifying certificate SN=7105432210993721245, SKID=, AKID=8F:2E:11:90 failed: x509: certificate has expired or is not yet valid: current time ${now} is after ${isoS(g.to)}]"`)); }
      ["kube-scheduler", "kube-controller-manager"].forEach(comp => {
        if (!running(W, comp)) return; const ct = curCtr(cp.comps[comp]); const lease = `https://${cp.ip}:6443/apis/coordination.k8s.io/v1/namespaces/kube-system/leases/${comp}?timeout=5s`;
        if (!running(W, "kube-apiserver")) ct.logs.push(klog(W, "E", "leaderelection.go:436", `error retrieving resource lock kube-system/${comp}: Get "${lease}": dial tcp ${cp.ip}:6443: connect: connection refused`));
        else if (expired(W, ct.gen) || exp("kube-apiserver")) ct.logs.push(klog(W, "E", "leaderelection.go:436", `error retrieving resource lock kube-system/${comp}: ${exp("kube-apiserver") ? `Get "${lease}": tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time ${now} is after ${isoS(cp.gens[curCtr(api).gen].to)}` : "Unauthorized"}`));
      });
      COMPS.forEach(comp => { const ct = curCtr(cp.comps[comp]); if (ct && ct.logs.length > 60) ct.logs.splice(6, ct.logs.length - 60); });
      if (!running(W, "kube-apiserver")) kjournal(W, h, "E", "kubelet_node_status.go:548", `"Error updating node status, will retry" err="error getting node \\"${cp.node}\\": Get \\"https://${cp.ip}:6443/api/v1/nodes/${cp.node}?timeout=10s\\": dial tcp ${cp.ip}:6443: connect: connection refused"`);
    }
  }

  // ---------------- systemd units on kube hosts: kubelet, containerd ----------------
  function kubeletFail(W, h) {
    if (h.kube.swap) return `"command failed" err="failed to run Kubelet: running with swap on is not supported, please disable swap or set --fail-swap-on flag to false"`;
    if (!unit(h, "containerd").active) return `"command failed" err="failed to run Kubelet: validate service connection: validate CRI v1 runtime API for endpoint \\"unix:///run/containerd/containerd.sock\\": rpc error: code = Unavailable desc = connection error: desc = \\"transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: no such file or directory\\""`;
    try { const o = E.yaml.parse(E.read(W, "/var/lib/kubelet/config.yaml", h) || ""); if (!o || o.kind !== "KubeletConfiguration") throw new Error("kind"); } catch (e) { return `"command failed" err="failed to load kubelet config file, path: /var/lib/kubelet/config.yaml, error: failed to load Kubelet config file /var/lib/kubelet/config.yaml, error failed to decode: yaml: ${e.message}"`; }
    return null;
  }
  function tryKubelet(W, h, auto) {
    const u = unit(h, "kubelet"); u.lastTry = W.now; u.pid = 2000 + Math.floor(W.rand() * 7000);
    if (auto) { u.restarts++; journal(W, h, "kubelet", "systemd[1]", `kubelet.service: Scheduled restart job, restart counter is at ${u.restarts}.`); }
    journal(W, h, "kubelet", "systemd[1]", "Started kubelet.service - kubelet: The Kubernetes Node Agent.");
    kjournal(W, h, "I", "server.go:530", `"Kubelet version" kubeletVersion="${VER}"`);
    const why = kubeletFail(W, h);
    if (why) { kjournal(W, h, "E", "run.go:72", why); journal(W, h, "kubelet", "systemd[1]", "kubelet.service: Main process exited, code=exited, status=1/FAILURE"); journal(W, h, "kubelet", "systemd[1]", "kubelet.service: Failed with result 'exit-code'."); u.active = false; u.failedAt = W.now; return false; }
    kjournal(W, h, "I", "server.go:956", `"Client rotation is on, will bootstrap in background"`); kjournal(W, h, "I", "kubelet_node_status.go:75", `"Attempting to register node" node="${h.kube.node}"`);
    u.active = true; u.since = W.now; h.kube.upSince = W.now; return true;
  }
  function unitsTick(W, h) {
    const ku = unit(h, "kubelet");
    if (ku.want && !ku.active && W.now - ku.lastTry >= 10) tryKubelet(W, h, true);
    if (ku.active && kubeletFail(W, h) && !unit(h, "containerd").active) { // containerd stopped under a running kubelet
      if (W.now - (ku.criAt || -999) >= 10) { ku.criAt = W.now; kjournal(W, h, "E", "remote_runtime.go:633", `"Status from runtime service failed" err="rpc error: code = Unavailable desc = connection error: desc = \\"transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: no such file or directory\\""`); }
    }
    Object.keys(h.kube.units).forEach(n => { const s = h.services && h.services[n], u = h.kube.units[n]; if (s) { s.active = u.active; s.enabled = u.enabled; s.failed = !u.active && u.want; } });
  }
  function nodeTick(W, c, h) {
    const n = E.find(c, "Node", h.kube.node); if (!n) return;
    const up = unit(h, "kubelet").active && unit(h, "containerd").active;
    const k = h.kube;
    if (up) {
      k.downSince = null;
      if (!E.nodeReady(n) && W.now - (k.upSince == null ? -999 : k.upSince) >= 6) {
        n.status.conditions = [["MemoryPressure", "False", "KubeletHasSufficientMemory", "kubelet has sufficient memory available"], ["DiskPressure", "False", "KubeletHasNoDiskPressure", "kubelet has no disk pressure"], ["PIDPressure", "False", "KubeletHasSufficientPID", "kubelet has sufficient PID available"], ["Ready", "True", "KubeletReady", "kubelet is posting ready status"]].map(([type, status, reason, message]) => ({ type, status, reason, message, lastHeartbeatTime: E.iso(W), lastTransitionTime: E.iso(W) }));
        n.spec.taints = (n.spec.taints || []).filter(t => !/node\.kubernetes\.io\/(unreachable|not-ready)/.test(t.key));
        E.event(W, c, n, "Normal", "NodeReady", `Node ${n.metadata.name} status is now: NodeReady`, "kubelet");
      }
    } else {
      if (k.downSince == null) k.downSince = W.now;
      if (E.nodeReady(n) && W.now - k.downSince >= 40) markUnknown(W, c, n, k.downSince);
    }
  }
  function markUnknown(W, c, n, since) {
    const hb = E.iso(W, since);
    n.status.conditions = ["MemoryPressure", "DiskPressure", "PIDPressure", "Ready"].map(type => ({ type, status: "Unknown", reason: "NodeStatusUnknown", message: "Kubelet stopped posting node status.", lastHeartbeatTime: hb, lastTransitionTime: E.iso(W, since + 40) }));
    n.spec.taints = (n.spec.taints || []).filter(t => !/node\.kubernetes\.io\//.test(t.key)).concat([{ key: "node.kubernetes.io/unreachable", effect: "NoSchedule", timeAdded: E.iso(W, since + 40) }, { key: "node.kubernetes.io/unreachable", effect: "NoExecute", timeAdded: E.iso(W, since + 40) }]);
    E.event(W, c, n, "Normal", "NodeNotReady", `Node ${n.metadata.name} status is now: NodeNotReady`, "node-controller");
  }
  E.kubeNodeDown = function (W, name, o) { // a lab helper: this node's kubelet has been failing for a while
    const h = W.hosts[name]; o = o || {}; const c = W.clusters[W.cp.cluster], n = E.find(c, "Node", name);
    const ku = unit(h, "kubelet"); ku.active = false; ku.restarts = o.restarts || 0; ku.lastTry = -5; h.kube.downSince = o.since != null ? o.since : -3600; h.kube.upSince = null;
    if (o.swap) { h.kube.swap = true; E.write(W, "/proc/swaps", "Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n/swap.img                               file\t\t4194300\t\t0\t\t-2\n", h); }
    if (o.containerd === false) { const cd = unit(h, "containerd"); cd.active = false; cd.enabled = false; cd.want = false; cd.since = h.kube.downSince; }
    markUnknown(W, c, n, h.kube.downSince);
  };

  // ---------------- the tick ----------------
  function runPlan(W) {
    const cp = W.cp, c = W.clusters[cp.cluster];
    cp.plan.filter(p => !p.done && W.now >= p.at).forEach(p => {
      p.done = true;
      if (p.act === "snapshot") { const s = takeSnapshot(W, c); s.label = p.label; E.write(W, p.path, snapFile(s), W.hosts[cp.host]); secret(W.hosts[cp.host], p.path); s.path = p.path; s.setup = true; }
      if (p.act === "setImage") { const d = E.find(c, "Deployment", p.name, p.ns); if (d) { const n = E.clone(d); n.spec.template.spec.containers[0].image = p.image; E.put(W, c, n); } }
      if (p.act === "deleteNs") { const ns = E.find(c, "Namespace", p.ns); if (ns) { c.objs.filter(o => o.metadata.namespace === p.ns).forEach(o => { if (o.kind === "Pod") o.metadata.deletionTimestamp = W.now; else E.del(c, o); }); E.del(c, ns); } }
      if (p.act === "write") E.write(W, p.path, p.content, W.hosts[p.host || cp.host]);
    });
  }
  E.ticks.push(function cpTick(W, dt) {
    if (!W.cp) return;
    const c = W.clusters[W.cp.cluster];
    runPlan(W);
    Object.values(W.hosts).forEach(h => { if (h.kube) { unitsTick(W, h); if (c) nodeTick(W, c, h); } });
    kubeletSync(W);
  });
  // mirror pods: the API objects the kubelet posts for its static pods (named <pod>-<node>)
  E.k8sHooks = E.k8sHooks || [];
  E.k8sHooks.push(function (W, c) {
    const cp = W.cp; if (!cp || c.name !== cp.cluster) return;
    COMPS.forEach(comp => {
      const st = cp.comps[comp], name = podName(W, comp);
      let p = E.find(c, "Pod", name, "kube-system");
      if (!st.pod || !st.spec) { if (p) E.del(c, p); return; }
      if (p && p.metadata.deletionTimestamp && W.now - p.metadata.deletionTimestamp >= 1) { E.del(c, p); p = null; }
      if (!p || p._mirror !== st.pod.uid) {
        if (p) E.del(c, p);
        const ct0 = st.spec.spec.containers[0];
        p = E.put(W, c, { apiVersion: "v1", kind: "Pod", metadata: { name, namespace: "kube-system", labels: { component: comp, tier: "control-plane" }, annotations: { "kubernetes.io/config.hash": st.pod.uid, "kubernetes.io/config.mirror": st.pod.uid, "kubernetes.io/config.source": "file" } }, spec: { nodeName: cp.node, hostNetwork: true, priorityClassName: "system-node-critical", containers: [{ name: comp, image: ct0.image || IMG[comp], command: ct0.command, resources: ct0.resources }] } }).o;
        p._sim.stage = "static"; p._mirror = st.pod.uid; p.metadata.creationTimestamp = st.pod.created;
      }
      const ct = curCtr(st), run = st.phase === "running" && ct && ct.state === "Running";
      const cs = { name: comp, image: IMG[comp], restartCount: Math.max(0, st.attempt - 1), ready: run && W.now - st.startedAt >= 3, state: run ? { running: { at: st.startedAt, startedAt: E.iso(W, st.startedAt) } } : st.phase === "crashloop" ? { waiting: { reason: "CrashLoopBackOff", message: `back-off ${st.backoff}s restarting failed container=${comp} pod=${name}_kube-system(${st.pod.uid})` } } : { waiting: { reason: "ContainerCreating" } } };
      if (ct && ct.state === "Exited") cs.lastState = { terminated: { reason: "Error", exitCode: ct.exitCode, startedAt: E.iso(W, ct.created), finishedAt: E.iso(W, ct.finished || ct.created) } };
      p.status.phase = "Running"; p.status.podIP = cp.ip; p.status.hostIP = cp.ip; p.status.containerStatuses = [cs]; p.status.qosClass = "Burstable";
      p.status.conditions = [{ type: "Ready", status: cs.ready ? "True" : "False" }];
      p._sim.logs = ct ? ct.logs.slice() : []; const prev = st.ctrs.length > 1 ? st.ctrs[st.ctrs.length - 2] : null; p._sim.prevLogs = prev ? prev.logs.slice() : null;
    });
  });

  // ---------------- kubectl through the API server ----------------
  function apiGate(W, ctx, kc, args) {
    const cp = W.cp, h = E.host(W), asRoot = isRoot(ctx), home = asRoot ? "/root" : h.home;
    const env = E.envOf ? E.envOf(W) : {};
    const path = kc || (env.KUBECONFIG ? String(env.KUBECONFIG).split(":")[0] : home + "/.kube/config");
    const abs = E.norm(W, path, h); const txt = E.read(W, abs, h);
    const seen = (k) => { cp.seen[k] = cp.seen[k] || []; cp.seen[k].push({ at: W.now, host: W.at }); };
    if (txt == null) { if (kc || env.KUBECONFIG) return err(`error: stat ${path}: no such file or directory`); seen("localhost"); return err("E1218 09:00:31.412  memcache.go:265] couldn't get current server API group list: Get \"http://localhost:8080/api?timeout=32s\": dial tcp 127.0.0.1:8080: connect: connection refused\nThe connection to the server localhost:8080 was refused - did you specify the right host or port?"); }
    const owner = (h.owners || {})[abs], mode = (h.modes || {})[abs];
    if (!asRoot && owner === "root" && mode && !/[4-7]$/.test(mode)) { seen("perm"); return err(`error: error loading config file "${abs}": open ${abs}: permission denied`); }
    const server = ((txt.match(/server:\s*(\S+)/) || [])[1] || "").replace(/^https?:\/\//, "");
    const crt = certOf(E.unb64((txt.match(/client-certificate-data:\s*(\S+)/) || [])[1] || "") || "");
    if (server !== `${cp.ip}:6443`) { seen("refused"); return err(`The connection to the server ${server || "localhost:8080"} was refused - did you specify the right host or port?`); }
    const api = cp.comps["kube-apiserver"];
    if (!running(W, "kube-apiserver") || W.now - api.startedAt < 5) { seen("refused"); return err(`The connection to the server ${server} was refused - did you specify the right host or port?`); }
    const ag = curCtr(api).gen;
    if (expired(W, ag)) { seen("x509"); return err(`E1218 ${E.wall(W).toISOString().slice(11, 19)}.204   memcache.go:265] couldn't get current server API group list: Get "https://${server}/api?timeout=32s": tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time ${isoS(wallMs(W))} is after ${isoS(cp.gens[ag].to)}\nUnable to connect to the server: tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time ${isoS(wallMs(W))} is after ${isoS(cp.gens[ag].to)}`); }
    if (!crt || crt.ms <= wallMs(W)) { seen("unauth"); return err("error: You must be logged in to the server (Unauthorized)"); }
    if (!running(W, "etcd") || expired(W, curCtr(cp.comps.etcd).gen)) { seen("timeout"); return err(`Error from server (Timeout): the server was unable to return a response in the time allotted, but may still be processing the request (get ${args[2] || "nodes"})`); }
    return null;
  }
  E.cpGate = apiGate;
  const baseKubectl = C.kubectl;
  if (baseKubectl) C.kubectl = (a, ctx) => {
    const W = ctx.W, cp = W.cp, c = E.cluster ? E.cluster(W) : null;
    if (!cp || !c || c.name !== cp.cluster) return baseKubectl(a, ctx);
    let kc = null; const args = [];
    for (let i = 0; i < a.length; i++) { const m = String(a[i]).match(/^--kubeconfig(?:=(.*))?$/); if (m) { kc = m[1] != null ? m[1] : a[++i]; continue; } args.push(a[i]); }
    const verb = args.slice(1).find(x => !x.startsWith("-"));
    if (verb === "config" && args.includes("view")) { const h = E.host(W); const t = E.read(W, kc || (isRoot(ctx) ? "/root" : h.home) + "/.kube/config", h); if (t == null) return "apiVersion: v1\nclusters: null\ncontexts: null\ncurrent-context: \"\"\nkind: Config\npreferences: {}\nusers: null"; return args.includes("--raw") ? t.replace(/\n$/, "") : t.replace(/(certificate-authority-data|client-certificate-data): \S+/g, "$1: DATA+OMITTED").replace(/client-key-data: \S+/g, "client-key-data: DATA+OMITTED").replace(/\n$/, ""); }
    if (verb === "config" || (verb === "version" && args.includes("--client")) || args.includes("--help") || verb === "completion") return baseKubectl(args, ctx);
    const g = apiGate(W, ctx, kc, args); if (g) return g;
    const r = baseKubectl(args, ctx);
    if (!r || !r.err) cp.okCalls.push({ at: W.now, host: W.at, root: isRoot(ctx), cmd: args.join(" "), ready: E.list(c, "Node").filter(E.nodeReady).map(n => n.metadata.name) });
    return r;
  };

  // ---------------- crictl ----------------
  const CRI_DOWN = (sock) => `E1218 09:00:31.412412    4120 remote_runtime.go:633] "Status from runtime service failed" err="rpc error: code = Unavailable desc = connection error: desc = \\"transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: ${sock}\\""\nFATA[0000] validate service connection: validate CRI v1 runtime API for endpoint "unix:///run/containerd/containerd.sock": rpc error: code = Unavailable desc = connection error: desc = "transport: Error while dialing: dial unix /run/containerd/containerd.sock: connect: ${sock}"`;
  // every container on this host: the static pods (cp) and the pods the cluster put on this node
  function hostCtrs(W, h) {
    const out = [], cp = W.cp;
    if (h.name === cp.host) COMPS.forEach(comp => { const st = cp.comps[comp]; st.ctrs.forEach(ct => { if (!st.pod || ct.podId !== st.pod.id) { if (ct.state === "Running") return; } out.push({ id: ct.id, image: IMGID[comp], created: ct.created, state: ct.state === "Running" ? "Running" : "Exited", name: comp, attempt: ct.attempt, podId: ct.podId, pod: podName(W, comp), ns: "kube-system", logs: ct.logs, ref: ct, comp }); }); });
    const c = W.clusters[cp.cluster];
    if (c) E.list(c, "Pod").filter(p => p.spec.nodeName === h.kube.node && !(p._sim && p._sim.stage === "static")).forEach(p => (p.status.containerStatuses || []).forEach((s, i) => {
      if (!s.state.running && !(s.lastState && s.lastState.terminated)) return;
      const cn = p.spec.containers[i].name, img = p.spec.containers[i].image;
      out.push({ id: hx(p.metadata.uid + cn + s.restartCount, 64), image: IMGID[cn] || hx(img, 13), created: s.state.running ? s.state.running.at : p.metadata.creationTimestamp, state: s.state.running ? "Running" : "Exited", name: cn, attempt: s.restartCount, podId: hx(p.metadata.uid, 64), pod: p.metadata.name, ns: p.metadata.namespace, logs: (p._sim && p._sim.logs) || [] });
    }));
    return out;
  }
  C.crictl = (a, ctx) => {
    const W = ctx.W, h = E.host(W), cp = W.cp;
    if (!cp || !h.kube) return err("crictl: command not found", 127);
    const { _, f } = E.flags(a.slice(1), ["name", "state", "tail", "o", "output", "namespace", "pod", "label", "r", "runtime-endpoint"]);
    const sub = _[0];
    if (sub === "--version" || sub === "version" || f.version) return sub === "version" ? "Version:  0.1.0\nRuntimeName:  containerd\nRuntimeVersion:  v1.7.24\nRuntimeApiVersion:  v1" : "crictl version v1.33.0";
    if (!isRoot(ctx)) return err(CRI_DOWN("permission denied"));
    if (!unit(h, "containerd").active) return err(CRI_DOWN("no such file or directory"));
    const list = hostCtrs(W, h);
    const rx = (s) => { try { return new RegExp(s); } catch (e) { return new RegExp(String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); } };
    if (sub === "ps") {
      let rows = list.filter(x => f.a || f.all || x.state === "Running");
      if (f.name) rows = rows.filter(x => rx(f.name).test(x.name));
      if (f.state) rows = rows.filter(x => x.state.toLowerCase() === String(f.state).toLowerCase());
      if (f.pod) rows = rows.filter(x => x.podId.startsWith(f.pod));
      rows.sort((x, y) => y.created - x.created);
      if (f.q || f.quiet) return rows.map(x => x.id).join("\n");
      return crTable(["CONTAINER", "IMAGE", "CREATED", "STATE", "NAME", "ATTEMPT", "POD ID", "POD", "NAMESPACE"], rows.map(x => [x.id.slice(0, 13), x.image, humanAgo(W.now - x.created), x.state, x.name, x.attempt, x.podId.slice(0, 13), x.pod, x.ns]));
    }
    if (sub === "pods") {
      const seen = {}; let rows = [];
      list.forEach(x => { if (seen[x.podId]) return; seen[x.podId] = 1; const live = x.comp ? cp.comps[x.comp].pod && cp.comps[x.comp].pod.id === x.podId : true; rows.push([x.podId.slice(0, 13), humanAgo(W.now - (x.comp ? cp.comps[x.comp].pod ? cp.comps[x.comp].pod.created : x.created : x.created)), live ? "Ready" : "NotReady", x.pod, x.ns, 0, "(default)"]); });
      if (f.name) rows = rows.filter(r => rx(f.name).test(r[3]));
      if (f.q || f.quiet) return rows.map(r => r[0]).join("\n");
      return crTable(["POD ID", "CREATED", "STATE", "NAME", "NAMESPACE", "ATTEMPT", "RUNTIME"], rows);
    }
    const byId = (id) => { if (!id) return { e: err(`crictl ${sub}: ID cannot be empty`) }; const m = list.filter(x => x.id.startsWith(id)); if (!m.length) return { e: err(`E1218 09:00:31.412412    4121 remote_runtime.go:432] "ContainerStatus from runtime service failed" err="rpc error: code = NotFound desc = an error occurred when try to find container \\"${id}\\": not found" containerID="${id}"\nFATA[0000] rpc error: code = NotFound desc = an error occurred when try to find container "${id}": not found`) }; return { x: m[0] }; };
    if (sub === "logs") {
      const r = byId(_[1]); if (r.e) return r.e;
      if (r.x.comp) { cp.logsSeen[r.x.comp] = cp.logsSeen[r.x.comp] || []; cp.logsSeen[r.x.comp].push({ at: W.now, state: r.x.state, exit: r.x.ref ? r.x.ref.exitCode : 0 }); }
      let l = r.x.logs.slice(); if (f.tail != null) l = l.slice(-(+f.tail)); return l.join("\n");
    }
    if (sub === "stop" || sub === "rm") {
      const ids = _.slice(1); if (!ids.length) return err(`crictl ${sub}: ID cannot be empty`);
      const out = [];
      for (const id of ids) {
        const r = byId(id); if (r.e) return r.e;
        if (sub === "rm" && r.x.state === "Running" && !f.f && !f.force) return err(`E1218 09:00:31.412412    4122 remote_runtime.go:360] "RemoveContainer from runtime service failed" err="rpc error: code = Unknown desc = failed to remove container \\"${r.x.id}\\": container is running, stop it first"\nFATA[0000] removing container: rpc error: code = Unknown desc = failed to remove container "${r.x.id}": container is running, stop it first`);
        if (r.x.ref && r.x.state === "Running") { r.x.ref.state = "Exited"; r.x.ref.exitCode = 0; r.x.ref.finished = W.now; cp.stops = (cp.stops || []).concat({ at: W.now, comp: r.x.comp }); }
        if (sub === "rm" && r.x.ref) { const st = cp.comps[r.x.comp]; st.ctrs = st.ctrs.filter(y => y !== r.x.ref || st.ctrs.length === 1); }
        out.push(id);
      }
      return out.join("\n");
    }
    if (sub === "inspect") {
      const r = byId(_[1]); if (r.e) return r.e; const x = r.x;
      return JSON.stringify({ status: { id: x.id, metadata: { attempt: x.attempt, name: x.name }, state: x.state === "Running" ? "CONTAINER_RUNNING" : "CONTAINER_EXITED", createdAt: E.wall(W, x.created).toISOString(), exitCode: x.ref ? x.ref.exitCode : 0, image: { image: x.comp ? IMG[x.comp] : x.image }, labels: { "io.kubernetes.container.name": x.name, "io.kubernetes.pod.name": x.pod, "io.kubernetes.pod.namespace": x.ns }, logPath: `/var/log/pods/${x.ns}_${x.pod}_${x.podId.slice(0, 32)}/${x.name}/${x.attempt}.log` }, info: { pid: x.state === "Running" ? 3000 + x.attempt : 0 } }, null, 2);
    }
    if (sub === "images") return crTable(["IMAGE", "TAG", "IMAGE ID", "SIZE"], [["registry.k8s.io/coredns/coredns", "v1.12.0", IMGID.coredns, "20.9MB"], ["registry.k8s.io/etcd", "3.5.21-0", IMGID.etcd, "58.9MB"], ["registry.k8s.io/kube-apiserver", VER, IMGID["kube-apiserver"], "30.1MB"], ["registry.k8s.io/kube-controller-manager", VER, IMGID["kube-controller-manager"], "27.6MB"], ["registry.k8s.io/kube-proxy", VER, IMGID["kube-proxy"], "31.9MB"], ["registry.k8s.io/kube-scheduler", VER, IMGID["kube-scheduler"], "21.8MB"], ["registry.k8s.io/pause", "3.10", IMGID.pause, "320kB"]].filter(r => h.kube.role === "control-plane" || !/apiserver|controller|scheduler|etcd/.test(r[0])));
    return err(`crictl: this lab understands: crictl ps [-a] [--name <regex>] [-q], crictl pods, crictl logs [--tail N] <id>, crictl stop <id>, crictl inspect <id>, crictl images`);
  };

  // ---------------- etcdctl / etcdutl ----------------
  const etcdKey = (o) => { const d = E.kindOf(o.kind); const ns = o.metadata.namespace; if (o.kind === "Node") return [`/registry/minions/${o.metadata.name}`]; if (o.kind === "Service") return [`/registry/services/specs/${ns}/${o.metadata.name}`, `/registry/services/endpoints/${ns}/${o.metadata.name}`]; if (o.kind === "Ingress") return [`/registry/ingress/${ns}/${o.metadata.name}`]; if (!d) return []; return [`/registry/${d.plural}/${ns ? ns + "/" : ""}${o.metadata.name}`]; };
  const FIXED = ["/registry/apiregistration.k8s.io/apiservices/v1.", "/registry/apiregistration.k8s.io/apiservices/v1.apps", "/registry/clusterrolebindings/cluster-admin", "/registry/clusterrolebindings/kubeadm:cluster-admins", "/registry/clusterrolebindings/system:kube-controller-manager", "/registry/clusterrolebindings/system:kube-scheduler", "/registry/clusterroles/admin", "/registry/clusterroles/cluster-admin", "/registry/clusterroles/edit", "/registry/clusterroles/view", "/registry/configmaps/kube-system/kubeadm-config", "/registry/configmaps/kube-system/kubelet-config", "/registry/configmaps/kube-system/kube-proxy", "/registry/leases/kube-system/kube-controller-manager", "/registry/leases/kube-system/kube-scheduler", "/registry/priorityclasses/system-cluster-critical", "/registry/priorityclasses/system-node-critical", "/registry/ranges/serviceips", "/registry/ranges/servicenodeports"];
  function etcdKeys(objs) {
    const ks = new Set(FIXED);
    objs.forEach(o => { if (o.kind === "Event") return; etcdKey(o).forEach(k => ks.add(k)); if (o.kind === "Namespace") { ks.add(`/registry/serviceaccounts/${o.metadata.name}/default`); ks.add(`/registry/configmaps/${o.metadata.name}/kube-root-ca.crt`); } if (o.kind === "Node") ks.add(`/registry/leases/kube-node-lease/${o.metadata.name}`); });
    return [...ks].sort();
  }
  const keyCountExtra = 612; // RBAC, CRDs, events, leases... the keys nobody looks at
  function takeSnapshot(W, c) {
    const cp = W.cp; cp.snapSeq = (cp.snapSeq || 0) + 1;
    const objs = E.clone(c.objs);
    const keys = etcdKeys(objs).length + keyCountExtra;
    const s = { id: "s" + cp.snapSeq + "-" + E.hash(String(W.now) + cp.snapSeq, 6), objs, rev: 48000 + W.seq * 3, keys, size: Math.round(keys * 6150 + 1.1e6), hash: E.hash("h" + W.now + cp.snapSeq, 8).replace(/[^0-9a-f]/g, x => "0123456789abcdef"[x.charCodeAt(0) % 16]), at: W.now, host: W.at };
    cp.snaps[s.id] = s; return s;
  }
  const snapFile = (s) => `SQLite format 3 is not this: this is a bbolt database (etcd snapshot). Do not edit.\netcd-snapshot-id: ${s.id}\n`;
  const snapOf = (W, txt) => { const m = String(txt || "").match(/etcd-snapshot-id: (\S+)/); return m ? W.cp.snaps[m[1]] : null; };
  E.cpSnapshotFrom = (W, path, host) => snapOf(W, E.read(W, path, W.hosts[host || W.cp.host]));
  const ETCD_FLAGS = ["endpoints", "cacert", "cert", "key", "w", "write-out", "command-timeout", "dial-timeout", "user", "password", "data-dir", "name", "initial-cluster", "initial-cluster-token", "initial-advertise-peer-urls", "limit", "wal-dir"];
  const now9 = (W) => E.wall(W).toISOString().replace("Z", "Z");
  const warnLine = (W, e) => jlog(W, "warn", "v3@v3.5.21/retry_interceptor.go:63", "retrying of unary invoker failed", { logger: "etcd-client", target: "etcd-endpoints://0xc0004a2000/127.0.0.1:2379", attempt: 0, error: `rpc error: code = DeadlineExceeded desc = latest balancer error: last connection error: connection error: desc = "${e}"` });
  // connect with TLS like the real client; returns null (ok) or an error string
  function etcdConnect(W, ctx, o) {
    const cp = W.cp, h = E.host(W), env = E.envOf ? E.envOf(W) : {};
    const eps = String(o.endpoints || env.ETCDCTL_ENDPOINTS || "127.0.0.1:2379").split(",");
    const cacert = o.cacert || env.ETCDCTL_CACERT, cert = o.cert || env.ETCDCTL_CERT, key = o.key || env.ETCDCTL_KEY;
    for (const p of [cacert, cert, key]) { if (!p) continue; const abs = E.norm(W, p, h); if (E.read(W, abs, h) == null) return { fatal: `Error: open ${p}: no such file or directory` }; if ((h.owners || {})[abs] === "root" && !isRoot(ctx)) return { fatal: `Error: open ${p}: permission denied` }; }
    const ep = eps[0], scheme = (ep.match(/^(\w+):\/\//) || [])[1], hp = ep.replace(/^\w+:\/\//, "");
    const tls = scheme === "https" || (!scheme && !!cacert);
    if (h.name !== cp.host && /^(127\.0\.0\.1|localhost)/.test(hp)) return { dl: `transport: Error while dialing: dial tcp ${hp}: connect: connection refused` };
    if (!/^(127\.0\.0\.1|localhost|10\.0\.0\.10):2379$/.test(hp)) return { dl: /:2380$/.test(hp) ? "transport: authentication handshake failed: remote error: tls: bad certificate" : `transport: Error while dialing: dial tcp ${hp}: connect: connection refused` };
    if (!running(W, "etcd")) return { dl: `transport: Error while dialing: dial tcp ${hp}: connect: connection refused` };
    if (!tls) return { dl: "error reading server preface: EOF", eof: true };
    const ca = certOf(cacert ? E.read(W, cacert, h) : null);
    if (!cacert) return { dl: "transport: authentication handshake failed: tls: failed to verify certificate: x509: certificate signed by unknown authority" };
    if (!ca || ca.cn !== "etcd-ca") return { dl: "transport: authentication handshake failed: tls: failed to verify certificate: x509: certificate signed by unknown authority (possibly because of \\\"crypto/rsa: verification error\\\" while trying to verify candidate authority certificate \\\"etcd-ca\\\")" };
    const eg = curCtr(cp.comps.etcd).gen;
    if (expired(W, eg)) return { dl: `transport: authentication handshake failed: tls: failed to verify certificate: x509: certificate has expired or is not yet valid: current time ${isoS(wallMs(W))} is after ${isoS(cp.gens[eg].to)}` };
    if (!cert || !key) return { dl: "transport: authentication handshake failed: remote error: tls: certificate required" };
    const cl = certOf(E.read(W, cert, h));
    if (!cl || cl.issuer !== "etcd-ca") return { dl: "transport: authentication handshake failed: remote error: tls: unknown certificate authority" };
    if (base(cert).replace(/\.crt$/, "") !== base(key).replace(/\.key$/, "")) return { fatal: "Error: tls: private key does not match public key" };
    if (cl.ms <= wallMs(W)) return { dl: "transport: authentication handshake failed: remote error: tls: expired certificate" };
    return null;
  }
  const deadline = (W, ctx, r, what) => { ctx.session.tick(5); return err(warnLine(W, r.dl) + "\n" + (what || "Error: context deadline exceeded")); };
  C.etcdctl = (a, ctx) => {
    const W = ctx.W, h = E.host(W), cp = W.cp;
    if (!cp || h.name !== cp.host) return err("etcdctl: command not found", 127);
    const { _, f } = E.flags(a.slice(1), ETCD_FLAGS);
    const sub = _[0], wo = f.w || f["write-out"] || "simple", t = tx(ctx);
    if (!sub || sub === "help" || f.help) return "NAME:\n\tetcdctl - A simple command line client for etcd3.\n\nUSAGE:\n\tetcdctl [flags]\n\nVERSION:\n\t3.5.21\n\nAPI VERSION:\n\t3.5\n\nCOMMANDS:\n\tendpoint health\t\tChecks the healthiness of endpoints specified in `--endpoints` flag\n\tendpoint status\t\tPrints out the status of endpoints specified in `--endpoints` flag\n\tget\t\t\tGets the key or a range of keys\n\tmember list\t\tLists all members in the cluster\n\tsnapshot save\t\tStores an etcd node backend snapshot to a given file\n\nOPTIONS:\n      --cacert=\"\"\tverify certificates of TLS-enabled secure servers using this CA bundle\n      --cert=\"\"\t\tidentify secure client using this TLS certificate file\n      --endpoints=[127.0.0.1:2379]\tgRPC endpoints\n      --key=\"\"\t\tidentify secure client using this TLS key file\n  -w, --write-out=\"simple\"\tset the output format (fields, json, protobuf, simple, table)";
    if (sub === "version") return "etcdctl version: 3.5.21\nAPI version: 3.5";
    const rec = (s) => cp.etcdOk.push({ at: W.now, sub: s, host: W.at, line: a.join(" ") });
    if (sub === "snapshot" && (_[1] === "status" || _[1] === "restore")) { const r = C.etcdutl(["etcdutl"].concat(a.slice(1)), ctx); const dep = `Deprecated: Use \`etcdutl snapshot ${_[1]}\` instead.\n\n`; return r && r.err ? Object.assign({}, r, { out: dep + r.out }) : dep + (typeof r === "string" ? r : r.out); }
    const cn = etcdConnect(W, ctx, f);
    if (cn && cn.fatal) return err(cn.fatal);
    const eps = String(f.endpoints || (E.envOf ? E.envOf(W).ETCDCTL_ENDPOINTS : "") || "127.0.0.1:2379").split(",");
    const c = W.clusters[cp.cluster];
    const dbSize = () => Math.round((etcdKeys(c.objs).length + keyCountExtra) * 6150 + 1.1e6);
    if (sub === "endpoint" && _[1] === "health") {
      if (cn) { ctx.session.tick(5); const rows = eps.map(ep => `${ep} is unhealthy: failed to commit proposal: context deadline exceeded`); return err(warnLine(W, cn.dl) + "\n" + rows.join("\n") + "\nError: unhealthy cluster"); }
      rec("health"); const took = (8 + W.rand() * 6).toFixed(6) + "ms";
      if (wo === "table") return boxTable(["ENDPOINT", "HEALTH", "TOOK", "ERROR"], eps.map(ep => [ep, "true", took, ""]), [1]);
      return eps.map(ep => `${ep} is healthy: successfully committed proposal: took = ${took}`).join("\n");
    }
    if (cn) return deadline(W, ctx, cn, sub === "endpoint" ? `Failed to get the status of endpoint ${eps[0]} (context deadline exceeded)` : null);
    const mem = cp.liveMember || { name: cp.node, peer: `https://${cp.ip}:2380` };
    if (sub === "member" && _[1] === "list") {
      rec("member"); const row = [cp.memberId, "started", mem.name, mem.peer, `https://${cp.ip}:2379`, "false"];
      if (wo === "table") return boxTable(["ID", "STATUS", "NAME", "PEER ADDRS", "CLIENT ADDRS", "IS LEARNER"], [row], [5]);
      if (wo === "json") return JSON.stringify({ header: { cluster_id: parseInt(cp.clusterId.slice(0, 8), 16), member_id: parseInt(cp.memberId.slice(0, 8), 16), raft_term: 4 }, members: [{ ID: parseInt(cp.memberId.slice(0, 8), 16), name: mem.name, peerURLs: [mem.peer], clientURLs: [`https://${cp.ip}:2379`] }] });
      return row.join(", ");
    }
    if (sub === "endpoint" && _[1] === "status") {
      rec("status"); const rev = 48000 + W.seq * 3;
      const rows = eps.map(ep => [ep, cp.memberId, ETCDV, mb(dbSize()), "true", "false", "4", String(rev + 211), String(rev + 211), ""]);
      if (wo === "table") return boxTable(["ENDPOINT", "ID", "VERSION", "DB SIZE", "IS LEADER", "IS LEARNER", "RAFT TERM", "RAFT INDEX", "RAFT APPLIED INDEX", "ERRORS"], rows, [4, 5, 6, 7, 8]);
      return rows.map(r => r.slice(0, 9).join(", ")).join("\n");
    }
    if (sub === "get") {
      const k = _[1]; if (!k) return err("Error: get command needs one argument as key and an optional argument as range_end");
      const keys = etcdKeys(c.objs).filter(x => f.prefix ? x.startsWith(k) : x === k);
      rec("get"); cp.lastGet = { key: k, n: keys.length, at: W.now }; cp.gets = (cp.gets || []).concat({ key: k, n: keys.length, at: W.now, prefix: !!f.prefix, keysOnly: !!f["keys-only"] });
      if (f["count-only"]) return wo === "json" ? JSON.stringify({ header: { revision: 48000 + W.seq * 3 }, count: keys.length }) : "";
      const lim = f.limit ? +f.limit : keys.length; const sel = keys.slice(0, lim);
      if (f["keys-only"]) return sel.map(x => x + "\n").join("").replace(/\n$/, "");
      return sel.map(x => { const kind = x.split("/")[2]; return `${x}\nk8s\u0000\n\u0002v1\u0012\t${kind}...(protobuf, ${180 + x.length * 7} bytes)`.replace(/[\u0000-\u0008\u0012]/g, ""); }).join("\n");
    }
    if (sub === "snapshot" && _[1] === "save") {
      const file = _[2]; if (!file) return err("Error: snapshot save expects one argument");
      const abs = E.norm(W, file, h);
      if (!isRoot(ctx) && !abs.startsWith(h.home) && !abs.startsWith("/tmp")) return err(`${jlog(W, "info", "snapshot/v3_snapshot.go:65", "created temporary db file", { path: abs + ".part" })}\nError: could not open ${abs}.part (open ${abs}.part: permission denied)`);
      const dir = abs.replace(/\/[^/]+$/, "");
      if (dir && !E.isDir(W, dir, h)) return err(`Error: could not open ${abs}.part (open ${abs}.part: no such file or directory)`);
      const s = takeSnapshot(W, c); s.path = abs; s.host = h.name;
      E.write(W, abs, snapFile(s), h); if (isRoot(ctx) && h.user !== "root") secret(h, abs); (ctx.session.onWrite || (() => {}))(abs);
      rec("save"); ctx.session.tick(1);
      return [jlog(W, "info", "snapshot/v3_snapshot.go:65", "created temporary db file", { path: abs + ".part" }), jlog(W, "info", "v3@v3.5.21/maintenance.go:212", "opened snapshot stream; downloading"), jlog(W, "info", "snapshot/v3_snapshot.go:73", "fetching snapshot", { endpoint: eps[0] }), jlog(W, "info", "v3@v3.5.21/maintenance.go:220", "completed snapshot read; closing"), jlog(W, "info", "snapshot/v3_snapshot.go:88", "fetched snapshot", { endpoint: eps[0], size: mb(s.size), took: "now" }), jlog(W, "info", "snapshot/v3_snapshot.go:97", "saved", { path: abs }), `Snapshot saved at ${abs}`].join("\n");
    }
    if (sub === "alarm" && _[1] === "list") { rec("alarm"); return ""; }
    if (sub === "defrag") { rec("defrag"); return eps.map(ep => `Finished defragmenting etcd member[${ep}]`).join("\n"); }
    if (sub === "put" || sub === "del") return err(t("Error: this lab does not let you write keys into the cluster's etcd by hand: change objects through kubectl (the API server validates them).", "Error: במעבדה הזאת אי אפשר לכתוב מפתחות ל-etcd ביד: משנים אובייקטים דרך kubectl (ה-API server בודק אותם)."));
    return err(`Error: unknown command "${_.join(" ")}" for "etcdctl"\nRun 'etcdctl --help' for usage.`);
  };
  C.etcdutl = (a, ctx) => {
    const W = ctx.W, h = E.host(W), cp = W.cp;
    if (!cp || h.name !== cp.host) return err("etcdutl: command not found", 127);
    const { _, f } = E.flags(a.slice(1), ETCD_FLAGS);
    if (_[0] === "version") return "etcdutl version: 3.5.21\nAPI version: 3.5";
    if (_[0] !== "snapshot" || !["status", "restore"].includes(_[1])) return err(`Error: unknown command "${_.join(" ")}" for "etcdutl"\nRun 'etcdutl --help' for usage.`);
    const file = _[2]; if (!file) return err(`Error: snapshot ${_[1]} requires exactly one argument`);
    const txt = E.read(W, file, h);
    if (txt == null) return err(`Error: stat ${file}: no such file or directory`);
    if ((h.owners || {})[E.norm(W, file, h)] === "root" && !isRoot(ctx)) return err(`Error: open ${file}: permission denied`);
    const s = snapOf(W, txt); if (!s) return err(`Error: snapshot file integrity check failed. 2 errors found.\npanic: invalid database`);
    if (_[1] === "status") {
      const wo = f.w || f["write-out"] || "simple"; cp.statusSeen = (cp.statusSeen || []).concat({ at: W.now, id: s.id, setup: !!s.setup, path: E.norm(W, file, h) });
      const row = [s.hash, String(s.rev), String(s.keys), mb(s.size), ETCDV.replace(/\.\d+$/, ".0")];
      if (wo === "table") return boxTable(["HASH", "REVISION", "TOTAL KEYS", "TOTAL SIZE", "VERSION"], [row], [1, 2]);
      if (wo === "json") return JSON.stringify({ hash: parseInt(s.hash, 16), revision: s.rev, totalKey: s.keys, totalSize: s.size, version: "3.5.0" });
      return row.join(", ");
    }
    const dir = f["data-dir"] ? E.norm(W, f["data-dir"], h) : E.norm(W, (f.name || "default") + ".etcd", h);
    if (!isRoot(ctx) && !dir.startsWith(h.home) && !dir.startsWith("/tmp")) return err(`Error: mkdir ${dir}: permission denied`);
    if (cp.dataDirs[dir] || E.isDir(W, dir, h)) return err(`Error: data-dir "${dir}" exists`);
    const ts = now9(W);
    const peer = f["initial-advertise-peer-urls"] || "http://localhost:2380", name = f.name || "default";
    cp.dataDirs[dir] = E.clone(s.objs); cp.restores.push({ at: W.now, id: s.id, dir, name, peer, snap: s });
    cp.members = cp.members || {}; cp.members[dir] = { name, peer };
    h.dirs.push(dir, dir + "/member", dir + "/member/snap", dir + "/member/wal");
    E.write(W, dir + "/member/snap/db", "(bbolt database)\n", h); E.write(W, dir + "/member/wal/0000000000000000-0000000000000000.wal", "(etcd write-ahead log)\n", h); secret(h, dir + "/member/snap/db");
    ctx.session.tick(1);
    return [`${ts}\tinfo\tsnapshot/v3_snapshot.go:265\trestoring snapshot\t{"path": "${E.norm(W, file, h)}", "wal-dir": "${dir}/member/wal", "data-dir": "${dir}", "snap-dir": "${dir}/member/snap"}`, `${ts}\tinfo\tmembership/store.go:141\tTrimming membership information from the backend...`, `${ts}\tinfo\tmembership/cluster.go:421\tadded member\t{"cluster-id": "${cp.clusterId}", "local-member-id": "0", "added-peer-id": "${cp.memberId}", "added-peer-peer-urls": ["${peer}"]}`, `${ts}\tinfo\tsnapshot/v3_snapshot.go:293\trestored snapshot\t{"path": "${E.norm(W, file, h)}", "wal-dir": "${dir}/member/wal", "data-dir": "${dir}", "snap-dir": "${dir}/member/snap"}`].join("\n");
  };
  // the member name etcd reports comes from the data dir it runs on
  E.ticks.push(function (W) { const cp = W.cp; if (!cp) return; cp.liveMember = (cp.members || {})[cp.liveDir] || null; });

  // ---------------- kubeadm ----------------
  const CERTROWS = [["admin.conf", "ca"], ["apiserver", "ca"], ["apiserver-etcd-client", "etcd-ca"], ["apiserver-kubelet-client", "ca"], ["controller-manager.conf", "ca"], ["etcd-healthcheck-client", "etcd-ca"], ["etcd-peer", "etcd-ca"], ["etcd-server", "etcd-ca"], ["front-proxy-client", "front-proxy-ca"], ["scheduler.conf", "ca"], ["super-admin.conf", "ca"]];
  const residual = (ms, now) => { if (ms <= now) return "<invalid>"; const d = Math.floor((ms - now) / 86400000); if (d >= 365) return Math.floor(d / 365) + "y"; if (d >= 1) return d + "d"; return Math.floor((ms - now) / 3600000) + "h"; };
  C.kubeadm = (a, ctx) => {
    const W = ctx.W, h = E.host(W), cp = W.cp;
    if (!cp || !h.kube) return err("kubeadm: command not found", 127);
    const args = a.slice(1).filter(x => !/^--v=/.test(x)), sub = args[0], op = args[1];
    if (sub === "version") return `kubeadm version: &version.Info{Major:"1", Minor:"33", EmulationMajor:"", EmulationMinor:"", MinCompatibilityMajor:"", MinCompatibilityMinor:"", GitVersion:"${VER}", GitCommit:"74cdb4d2e8e8a4e4c0d3e8f9d5c0e0d6a0b9e2f1", GitTreeState:"clean", BuildDate:"2025-08-12T17:40:08Z", GoVersion:"go1.24.5", Compiler:"gc", Platform:"linux/amd64"}`;
    if (!isRoot(ctx)) return err(sub === "certs" ? `error: failed to load existing certificate apiserver-etcd-client: open ${PKI}/apiserver-etcd-client.key: permission denied\nTo see the stack trace of this error execute with --v=5 or higher` : "[preflight] Running pre-flight checks.\nerror execution phase preflight: [preflight] Some fatal errors occurred:\n\t[ERROR IsPrivilegedUser]: user is not running as root\n[preflight] If you know what you are doing, you can make a check non-fatal with `--ignore-preflight-errors=...`\nTo see the stack trace of this error execute with --v=5 or higher");
    if (h.name !== cp.host) return err(`error: couldn't load the certificate file ${PKI}/apiserver.crt: open ${PKI}/apiserver.crt: no such file or directory\nTo see the stack trace of this error execute with --v=5 or higher`);
    const reachable = running(W, "kube-apiserver") && !expired(W, curCtr(cp.comps["kube-apiserver"]).gen) && running(W, "etcd") && !expired(W, curCtr(cp.comps.etcd).gen);
    const cfgLine = (tag) => reachable ? `[${tag}] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[${tag}] Use 'kubeadm init phase upload-config --config your-config.yaml' to re-upload it.\n` : `[${tag}] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[${tag}] Error reading configuration from the Cluster. Falling back to default configuration\n`;
    const now = wallMs(W);
    const certMs = (name) => { const file = name.endsWith(".conf") ? null : PKI + "/" + name.replace(/^etcd-(server|peer|healthcheck-client)$/, "etcd/$1") + ".crt"; if (file) { const ct = certOf(E.read(W, file, h)); return ct ? ct.ms : 0; } const t = E.read(W, "/etc/kubernetes/" + name, h) || ""; const ct = certOf(E.unb64((t.match(/client-certificate-data:\s*(\S+)/) || [])[1] || "") || ""); return ct ? ct.ms : 0; };
    if (sub === "certs" && op === "check-expiration") {
      cp.checkedExp = (cp.checkedExp || []).concat(W.now);
      const rows = CERTROWS.map(([n, ca]) => [n, kaDate(certMs(n)), residual(certMs(n), now), ca, "no"]);
      const cas = [["ca", cp.caTo], ["etcd-ca", cp.caTo], ["front-proxy-ca", cp.caTo]].map(([n, ms]) => [n, kaDate(ms), residual(ms, now), "no"]);
      return cfgLine("check-expiration") + "\n" + E.table(["CERTIFICATE", "EXPIRES", "RESIDUAL TIME", "CERTIFICATE AUTHORITY", "EXTERNALLY MANAGED"], rows) + "\n\n" + E.table(["CERTIFICATE AUTHORITY", "EXPIRES", "RESIDUAL TIME", "EXTERNALLY MANAGED"], cas);
    }
    if (sub === "certs" && op === "renew") {
      const what = args[2]; const desc = { "admin.conf": "certificate embedded in the kubeconfig file for the admin to use and for kubeadm itself", apiserver: "certificate for serving the Kubernetes API", "apiserver-etcd-client": "certificate the apiserver uses to access etcd", "apiserver-kubelet-client": "certificate for the API server to connect to kubelet", "controller-manager.conf": "certificate embedded in the kubeconfig file for the controller manager to use", "etcd-healthcheck-client": "certificate for liveness probes to healthcheck etcd", "etcd-peer": "certificate for etcd nodes to communicate with each other", "etcd-server": "certificate for serving etcd", "front-proxy-client": "certificate for the front proxy client", "scheduler.conf": "certificate embedded in the kubeconfig file for the scheduler manager to use", "super-admin.conf": "certificate embedded in the kubeconfig file for the super-admin" };
      if (!what) return err("Error: missing subcommand; \"renew\" is not meant to be run on its own\nTo see the stack trace of this error execute with --v=5 or higher");
      if (what !== "all") return err(`error: this lab renews everything at once: run kubeadm certs renew all`);
      const gen = cp.certGen + 1; cp.gens[gen] = { from: now - 60000, to: now - 60000 + 365 * 86400000 }; cp.certGen = gen; cp.renewedAt = W.now;
      writeCerts(W, cp, gen);
      return cfgLine("renew") + "\n" + CERTROWS.map(([n]) => `${desc[n]} renewed`).join("\n") + "\n\nDone renewing certificates. You must restart the kube-apiserver, kube-controller-manager, kube-scheduler and etcd, so that they can use the new certificates.";
    }
    if (sub === "upgrade" && op === "plan") {
      cp.planned = (cp.planned || []).concat(W.now);
      if (!reachable) return err(`[preflight] Running pre-flight checks.\n[upgrade/config] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[upgrade/config] FATAL: failed to get config map: Get "https://${cp.ip}:6443/api/v1/namespaces/kube-system/configmaps/kubeadm-config?timeout=10s": dial tcp ${cp.ip}:6443: connect: connection refused\nTo see the stack trace of this error execute with --v=5 or higher`);
      const c = W.clusters[cp.cluster]; const nodes = E.list(c, "Node").map(n => n.metadata.name);
      return `[preflight] Running pre-flight checks.\n[upgrade/config] Reading configuration from the "kubeadm-config" ConfigMap in namespace "kube-system"...\n[upgrade/config] Use 'kubeadm init phase upload-config --config your-config.yaml' to re-upload it.\n[upgrade] Running cluster health checks\n[upgrade] Fetching available versions to upgrade to\n[upgrade/versions] Cluster version: ${VER.slice(1)}\n[upgrade/versions] kubeadm version: ${VER}\n[upgrade/versions] Target version: v1.33.7\n[upgrade/versions] Latest version in the v1.33 series: v1.33.7\n\nComponents that must be upgraded manually after you have upgraded the control plane with 'kubeadm upgrade apply':\n` +
        E.table(["COMPONENT", "NODE", "CURRENT", "TARGET"], nodes.map(n => ["kubelet", n, VER, "v1.33.7"])) + `\n\nUpgrade to the latest version in the v1.33 series:\n\n` +
        E.table(["COMPONENT", "NODE", "CURRENT", "TARGET"], [["kube-apiserver", cp.node, VER, "v1.33.7"], ["kube-controller-manager", cp.node, VER, "v1.33.7"], ["kube-scheduler", cp.node, VER, "v1.33.7"], ["kube-proxy", "", VER.slice(1), "v1.33.7"], ["CoreDNS", "", "v1.12.0", "v1.12.0"], ["etcd", cp.node, "3.5.21-0", "3.5.21-0"]]) +
        `\n\nYou can now apply the upgrade by executing the following command:\n\n\tkubeadm upgrade apply v1.33.7\n\n_____________________________________________________________________\n\n\nThe table below shows the current state of component configs as understood by this version of kubeadm.\nConfigs that have a "yes" mark in the "MANUAL UPGRADE REQUIRED" column require manual config upgrade or\nresetting to kubeadm defaults before a successful upgrade can be performed. The version to manually\nupgrade to is denoted in the "PREFERRED VERSION" column.\n\n` + E.table(["API GROUP", "CURRENT VERSION", "PREFERRED VERSION", "MANUAL UPGRADE REQUIRED"], [["kubeproxy.config.k8s.io", "v1alpha1", "v1alpha1", "no"], ["kubelet.config.k8s.io", "v1beta1", "v1beta1", "no"]]) + "\n_____________________________________________________________________";
    }
    if (sub === "upgrade" && op === "apply") return err(tx(ctx)("This lab stops before the upgrade itself: the job today is a safe backup and a plan.", "המעבדה עוצרת לפני השדרוג עצמו: המשימה היום היא גיבוי בטוח ותוכנית."));
    return err(`kubeadm: this lab understands: kubeadm certs check-expiration, kubeadm certs renew all, kubeadm upgrade plan, kubeadm version`);
  };

  // ---------------- openssl x509 for the cluster's certs ----------------
  const baseOpenssl = C.openssl;
  C.openssl = (a, ctx) => {
    const W = ctx.W, h = E.host(W);
    if (a[1] !== "x509") return baseOpenssl ? baseOpenssl(a, ctx) : err("openssl: this lab understands openssl x509 -in <file> -noout -enddate");
    const i = a.indexOf("-in"); const src = i >= 0 ? E.read(W, a[i + 1], h) : ctx.stdin;
    const ct = certOf(src);
    if (!ct || !ct.k8s) return baseOpenssl ? baseOpenssl(a, ctx) : err("Could not read certificate");
    if (i >= 0 && (h.owners || {})[E.norm(W, a[i + 1], h)] === "root" && !isRoot(ctx)) return err(`Could not open file or uri for loading certificate from ${a[i + 1]}: Permission denied`);
    W.cp && (W.cp.sslSeen = (W.cp.sslSeen || []).concat({ at: W.now, file: i >= 0 ? E.norm(W, a[i + 1], h) : "stdin", ms: ct.ms }));
    const out = [], iss = `CN = ${ct.issuer}`;
    const ce = a.indexOf("-checkend"); if (ce >= 0) { const s = +(a[ce + 1] || 0); return ct.ms <= wallMs(W) + s * 1000 ? { code: 1, out: "Certificate will expire" } : "Certificate will not expire"; }
    if (a.includes("-subject") || a.includes("-text")) out.push(`subject=CN = ${ct.cn}`);
    if (a.includes("-issuer") || a.includes("-text")) out.push(`issuer=${iss}`);
    if (a.includes("-startdate") || a.includes("-dates")) out.push(`notBefore=${ct.notBefore}`);
    if (a.includes("-enddate") || a.includes("-dates") || a.includes("-text")) out.push(`notAfter=${ct.notAfter}`);
    if (a.includes("-text") || (a.includes("-ext") && /subjectAltName/.test(a.join(" ")))) out.push("X509v3 Subject Alternative Name: ", "    " + (ct.sans || []).map(n => /^[\d.:]+$/.test(n) ? "IP Address:" + n : "DNS:" + n).join(", "));
    return out.join("\n") || src.replace(/\n$/, "");
  };

  // ---------------- swap, memory ----------------
  C.swapon = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.kube) return err("swapon: command not found", 127);
    if (a.includes("--show") || a.length === 1) return h.kube.swap ? "NAME      TYPE SIZE USED PRIO\n/swap.img file   4G   0B   -2" : "";
    if (a.includes("-a")) { if (!isRoot(ctx)) return err("swapon: /swap.img: swapon failed: Operation not permitted"); if (/^\/swap\.img/m.test(E.read(W, "/etc/fstab", h) || "")) { h.kube.swap = true; E.write(W, "/proc/swaps", "Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n/swap.img                               file\t\t4194300\t\t0\t\t-2\n", h); } return ""; }
    return err("swapon: this lab understands swapon --show and swapon -a");
  };
  C.swapoff = (a, ctx) => {
    const W = ctx.W, h = E.host(W); if (!h.kube) return err("swapoff: command not found", 127);
    if (!isRoot(ctx)) return err("swapoff: /swap.img: swapoff failed: Operation not permitted");
    h.kube.swap = false; E.write(W, "/proc/swaps", "Filename\t\t\t\tType\t\tSize\t\tUsed\t\tPriority\n", h); return "";
  };
  C.free = (a, ctx) => {
    const h = E.host(ctx.W); if (!h.kube) return err("free: command not found", 127);
    const sw = h.kube.swap ? ["4.0Gi", "0B", "4.0Gi"] : ["0B", "0B", "0B"];
    return `               total        used        free      shared  buff/cache   available\nMem:            15Gi       2.1Gi        10Gi       3.2Mi       3.1Gi        13Gi\nSwap:          ${sw[0].padStart(5)}       ${sw[1].padStart(5)}       ${sw[2].padStart(5)}`;
  };

  // ---------------- systemctl for kubelet and containerd ----------------
  const baseSystemctl = C.systemctl;
  const since = (W, t) => { const d = E.wall(W, t); const ago = W.now - t; return `${d.toUTCString().slice(0, 3)} ${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} UTC; ${ago < 60 ? Math.max(1, Math.floor(ago)) + "s" : ago < 3600 ? Math.floor(ago / 60) + "min " + Math.floor(ago % 60) + "s" : ago < 86400 ? Math.floor(ago / 3600) + "h " + Math.floor(ago % 3600 / 60) + "min" : Math.floor(ago / 86400) + " days"} ago`; };
  function unitStatus(W, h, n) {
    const u = unit(h, n), kl = n === "kubelet";
    const L = [];
    const desc = kl ? "kubelet: The Kubernetes Node Agent" : "containerd container runtime";
    const state = u.active ? "active (running)" : u.want ? "activating (auto-restart) (Result: exit-code)" : "inactive (dead)";
    L.push(`${u.active ? "●" : u.want ? "●" : "○"} ${n}.service - ${desc}`, `     Loaded: loaded (/usr/lib/systemd/system/${n}.service; ${u.enabled ? "enabled" : "disabled"}; preset: enabled)`);
    if (kl) L.push("    Drop-In: /usr/lib/systemd/system/kubelet.service.d", "             └─10-kubeadm.conf");
    L.push(`     Active: ${state}${u.active ? " since " + since(W, u.since) : u.want ? " since " + since(W, u.failedAt != null ? u.failedAt : u.lastTry) : (u.since != null && u.since > -86400 ? " since " + since(W, u.since) : "")}`, `       Docs: ${kl ? "https://kubernetes.io/docs/" : "https://containerd.io"}`);
    if (u.active) L.push(`   Main PID: ${u.pid} (${n})`, `      Tasks: ${kl ? 15 : 112} (limit: 18995)`, `     Memory: ${kl ? "61.4M (peak: 64.0M)" : "1.2G (peak: 1.3G)"}`, `        CPU: ${kl ? "4min 12.331s" : "38min 2.104s"}`, `     CGroup: /system.slice/${n}.service`, kl ? `             └─${u.pid} /usr/bin/kubelet --bootstrap-kubeconfig=/etc/kubernetes/bootstrap-kubelet.conf --kubeconfig=/etc/kubernetes/kubelet.conf --config=/var/lib/kubelet/config.yaml --container-runtime-endpoint=unix:///run/containerd/containerd.sock --pod-infra-container-image=registry.k8s.io/pause:3.10` : `             └─${u.pid} /usr/bin/containerd`);
    else if (u.want) L.push(`    Process: ${u.pid} ExecStart=/usr/bin/kubelet $KUBELET_KUBECONFIG_ARGS $KUBELET_CONFIG_ARGS $KUBELET_KUBEADM_ARGS $KUBELET_EXTRA_ARGS (code=exited, status=1/FAILURE)`, `   Main PID: ${u.pid} (code=exited, status=1/FAILURE)`, "        CPU: 96ms");
    const j = (h.journal || []).filter(x => x.unit === n + ".service").slice(-6).map(x => x.line);
    if (j.length) L.push("", ...j);
    return L.join("\n");
  }
  if (baseSystemctl) C.systemctl = (a, ctx) => {
    const W = ctx.W, h = E.host(W);
    const args = a.slice(1).filter(x => !x.startsWith("-")), verb = args[0], names = args.slice(1).map(x => String(x).replace(/\.service$/, ""));
    if (!h.kube || !names.length || !names.every(n => n === "kubelet" || n === "containerd")) return baseSystemctl(a, ctx);
    const now = a.includes("--now");
    if (verb === "status") return { out: names.map(n => unitStatus(W, h, n)).join("\n\n"), code: names.every(n => unit(h, n).active) ? 0 : 3 };
    if (verb === "is-active") return names.map(n => unit(h, n).active ? "active" : unit(h, n).want ? "activating" : "inactive").join("\n");
    if (verb === "is-enabled") return names.map(n => unit(h, n).enabled ? "enabled" : "disabled").join("\n");
    if (!["start", "stop", "restart", "enable", "disable", "reload-or-restart", "try-restart"].includes(verb)) return baseSystemctl(a, ctx);
    if (!isRoot(ctx)) return err(`Failed to ${verb} ${names[0]}.service: Interactive authentication required.\nSee system logs and 'systemctl status ${names[0]}.service' for details.`);
    const out = [];
    for (const n of names) {
      const u = unit(h, n);
      if (verb === "enable" || verb === "disable") { u.enabled = verb === "enable"; out.push(verb === "enable" ? `Created symlink /etc/systemd/system/multi-user.target.wants/${n}.service → /usr/lib/systemd/system/${n}.service.` : `Removed "/etc/systemd/system/multi-user.target.wants/${n}.service".`); if (!now) continue; }
      const stop = verb === "stop" || (verb === "disable" && now);
      const start = verb === "start" || verb === "restart" || verb === "reload-or-restart" || verb === "try-restart" || (verb === "enable" && now);
      if (stop) { if (u.active) journal(W, h, n, "systemd[1]", `Stopping ${n}.service...`); u.active = false; u.want = false; u.since = W.now; journal(W, h, n, "systemd[1]", `Stopped ${n}.service.`); continue; }
      if (start) {
        if (n === "containerd") { if (!u.active || verb !== "start") { u.active = true; u.want = true; u.since = W.now; u.pid = 600 + Math.floor(W.rand() * 300); journal(W, h, n, "systemd[1]", "Starting containerd.service - containerd container runtime..."); journal(W, h, n, `containerd[${u.pid}]`, `time="${E.iso(W)}" level=info msg="containerd successfully booted in 0.081s"`); journal(W, h, n, "systemd[1]", "Started containerd.service - containerd container runtime."); } continue; }
        if (verb === "start" && u.active) continue;
        if (u.active) { journal(W, h, n, "systemd[1]", "Stopping kubelet.service - kubelet: The Kubernetes Node Agent..."); journal(W, h, n, "systemd[1]", "kubelet.service: Deactivated successfully."); }
        u.want = true; u.active = false;
        if (!tryKubelet(W, h, false)) { /* systemd reports start success for Type=simple; the crash shows in status */ }
      }
    }
    unitsTick(W, h);
    return out.join("\n");
  };

  // ---------------- sudo -i, cp/mv with directories, chown, root-only files ----------------
  const baseSudo = C.sudo;
  C.sudo = (a, ctx) => {
    let args = a.slice(1);
    while (args.length && /^-[EHnSk]+$/.test(args[0])) args = args.slice(1);
    if (args[0] === "-u" && args[1] === "root") args = args.slice(2);
    const h = E.host(ctx.W);
    if ((args.length === 1 && /^-(i|s)$/.test(args[0])) || (args[0] === "su" && (args.length === 1 || (args.length === 2 && args[1] === "-")))) {
      if (!h.sudo) return err(`${h.user} is not in the sudoers file.  This incident will be reported.`);
      if (h.user === "root") return "";
      h._sudoFrom = { user: h.user, home: h.home, cwd: h.cwd }; h.user = "root"; h.home = "/root"; h.cwd = "/root"; if (!h.dirs.includes("/root")) h.dirs.push("/root");
      return "";
    }
    if (args[0] === "-i" || args[0] === "-s") args = args.slice(1);
    return baseSudo(["sudo"].concat(args), ctx);
  };
  const baseExit = C.exit;
  C.exit = C.logout = (a, ctx) => { const h = E.host(ctx.W); if (h._sudoFrom) { Object.assign(h, h._sudoFrom); h._sudoFrom = null; return "logout"; } return baseExit ? baseExit(a, ctx) : ""; };
  const canRead = (ctx, h, abs) => isRoot(ctx) || (h.owners || {})[abs] !== "root" || /[4-7]$/.test((h.modes || {})[abs] || "644");
  const canWrite = (ctx, h, abs) => isRoot(ctx) || abs.startsWith(h.home + "/") || abs.startsWith("/tmp/") || abs === h.home;
  const globs = (W, h, list) => { const out = []; list.forEach(p => { if (!/[*?]/.test(p)) { out.push(p); return; } const abs = E.norm(W, p, h), dir = abs.replace(/\/[^/]*$/, "") || "/", pat = new RegExp("^" + base(abs).replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$"); const m = E.ls(W, dir, h).filter(x => pat.test(x.name)).map(x => dir.replace(/\/$/, "") + "/" + x.name); if (m.length) out.push(...m); else out.push(p); }); return out; };
  function copyMove(a, ctx, move) {
    const W = ctx.W, h = E.host(W), cmd = move ? "mv" : "cp";
    const fl = a.slice(1).filter(x => /^-/.test(x)).join(""), recursive = move || /[rRa]/.test(fl);
    const args = globs(W, h, a.slice(1).filter(x => !/^-/.test(x)));
    if (args.length < 2) return err(`${cmd}: missing destination file operand after '${args[0] || ""}'\nTry '${cmd} --help' for more information.`);
    const dst = args[args.length - 1], dAbs = E.norm(W, dst, h), dIsDir = E.isDir(W, dAbs, h) || /\/$/.test(dst);
    const srcs = args.slice(0, -1);
    if (srcs.length > 1 && !dIsDir) return err(`${cmd}: target '${dst}' is not a directory`);
    for (const s of srcs) {
      const sAbs = E.norm(W, s, h);
      if (E.read(W, sAbs, h) != null) {
        const tgt = dIsDir ? dAbs.replace(/\/$/, "") + "/" + base(sAbs) : dAbs;
        if (!canRead(ctx, h, sAbs)) return err(`${cmd}: cannot open '${s}' for reading: Permission denied`);
        if (!canWrite(ctx, h, tgt)) return err(`${cmd}: cannot ${move ? "move" : "create regular file"} '${move ? s + "' to '" + tgt : tgt}'${move ? "" : ""}: Permission denied`);
        if (move && !canWrite(ctx, h, sAbs)) return err(`mv: cannot move '${s}' to '${tgt}': Permission denied`);
        h.fs[tgt] = h.fs[sAbs]; carry(ctx, h, sAbs, tgt, move); if (move) delete h.fs[sAbs];
        (ctx.session.onWrite || (() => {}))(tgt);
        continue;
      }
      if (E.isDir(W, sAbs, h)) {
        if (!recursive) return err(`cp: -r not specified; omitting directory '${s}'`);
        const tgt = dIsDir ? dAbs.replace(/\/$/, "") + "/" + base(sAbs) : dAbs;
        if (!canWrite(ctx, h, tgt) || (move && !canWrite(ctx, h, sAbs))) return err(move ? `mv: cannot move '${s}' to '${tgt}': Permission denied` : `cp: cannot create directory '${tgt}': Permission denied`);
        const files = Object.keys(h.fs).filter(k => k.startsWith(sAbs + "/"));
        for (const k of files) { if (!canRead(ctx, h, k)) return err(`cp: cannot open '${k}' for reading: Permission denied`); }
        files.forEach(k => { const t = tgt + k.slice(sAbs.length); h.fs[t] = h.fs[k]; carry(ctx, h, k, t, move); if (move) delete h.fs[k]; });
        const dirs = (h.dirs || []).filter(d => d === sAbs || d.startsWith(sAbs + "/"));
        dirs.forEach(d => h.dirs.push(tgt + d.slice(sAbs.length))); if (!dirs.length) h.dirs.push(tgt);
        if (move) h.dirs = h.dirs.filter(d => !(d === sAbs || d.startsWith(sAbs + "/")));
        // etcd data dirs move with their folder
        const cp = W.cp; if (cp && move && h.name === cp.host) Object.keys(cp.dataDirs).forEach(dd => { if (dd === sAbs || dd.startsWith(sAbs + "/")) { cp.dataDirs[tgt + dd.slice(sAbs.length)] = cp.dataDirs[dd]; delete cp.dataDirs[dd]; } });
        if (cp && !move && h.name === cp.host) Object.keys(cp.dataDirs).forEach(dd => { if (dd === sAbs) cp.dataDirs[tgt] = E.clone(cp.dataDirs[dd]); });
        (ctx.session.onWrite || (() => {}))(tgt);
        continue;
      }
      return err(`${cmd}: cannot stat '${s}': No such file or directory`);
    }
    return "";
  }
  function carry(ctx, h, from, to, move) {
    h.modes = h.modes || {}; h.owners = h.owners || {};
    if (h.modes[from]) h.modes[to] = h.modes[from]; else delete h.modes[to];
    const asRoot = isRoot(ctx);
    if (move) { if (h.owners[from]) h.owners[to] = h.owners[from]; else delete h.owners[to]; delete h.owners[from]; delete h.modes[from]; }
    else if (asRoot && h.user !== "root") h.owners[to] = "root"; else if (h.user === "root") h.owners[to] = "root"; else delete h.owners[to];
  }
  const baseCp = C.cp, baseMv = C.mv;
  // only on this plugin's hosts (the kubeadm labs): other labs keep the core's simpler cp/mv
  C.cp = (a, ctx) => ctx.W.cp ? copyMove(a, ctx, false) : baseCp(a, ctx);
  C.mv = (a, ctx) => ctx.W.cp ? copyMove(a, ctx, true) : baseMv(a, ctx);
  C.chown = (a, ctx) => {
    const W = ctx.W, h = E.host(W); const args = a.slice(1).filter(x => !/^-[Rhfv]+$/.test(x));
    // "$(id -u):$(id -g)" arrives as several words: everything up to the last word is the owner spec
    const files = [args[args.length - 1]], spec = args.slice(0, -1).join(" ");
    if (!spec || !files[0]) return err("chown: missing operand\nTry 'chown --help' for more information.");
    if (!isRoot(ctx)) return err(`chown: changing ownership of '${files[0]}': Operation not permitted`);
    const who = /\$\(id -u\)|^\d+:/.test(spec) ? (h._sudoFrom ? h._sudoFrom.user : h.user) : spec.split(":")[0];
    const R = /-[a-zA-Z]*R/.test(a.join(" "));
    files.forEach(f => { const abs = E.norm(W, f, h); h.owners = h.owners || {}; const all = [abs].concat(R ? Object.keys(h.fs).filter(k => k.startsWith(abs + "/")) : []); all.forEach(k => { if (who === "root") h.owners[k] = "root"; else delete h.owners[k]; }); });
    return "";
  };
  ["cat", "head", "tail", "grep", "less", "base64"].forEach(name => {
    const prev = C[name]; if (!prev) return;
    C[name] = (a, ctx) => {
      const W = ctx.W, h = E.host(W);
      if (h.owners) for (const x of a.slice(1)) { if (x.startsWith("-")) continue; const abs = E.norm(W, x, h); if (E.read(W, abs, h) != null && !canRead(ctx, h, abs)) return err(`${name}: ${x}: Permission denied`); }
      return prev(a, ctx);
    };
  });
  // tail -20 / head -20 (the short form): the core reads only -n N
  ["tail", "head"].forEach(name => { const prev = C[name]; if (!prev) return; C[name] = (a, ctx) => prev(a.reduce((o, x, i) => i > 0 && /^-\d+$/.test(x) ? o.concat(["-n", x.slice(1)]) : o.concat([x]), []), ctx); });
  { const prevLs = C.ls; C.ls = (a, ctx) => { const r = prevLs(a, ctx); const W = ctx.W, h = E.host(W); if (!W.cp || !h.owners || typeof r !== "string" || !/^[-d][rwx-]{9} /m.test(r)) return r; const target = a.slice(1).find(x => !x.startsWith("-")) || "."; const dir = E.norm(W, target, h); return r.split("\n").map(l => { const nm = l.split(" ").pop().replace(/\/$/, ""); const p = E.read(W, dir, h) != null ? dir : dir.replace(/\/$/, "") + "/" + nm; return h.owners[p] === "root" ? l.replace(` ${h.user} ${h.user} `, " root root ") : l; }).join("\n"); }; }
  if (!C.less) C.less = (a, ctx) => C.cat(["cat"].concat(a.slice(1).filter(x => !x.startsWith("-"))), ctx);
  // nano/vi on a root-owned file without sudo: the editor opens, but saving fails (core rule: outside home needs sudo)
  { const baseRm = C.rm; C.rm = (a, ctx) => { const W = ctx.W, h = E.host(W), cp = W.cp; if (!cp) return baseRm(a, ctx); const t = a.slice(1).filter(x => !x.startsWith("-")); for (const p of t) { const abs = E.norm(W, p, h); if (!canWrite(ctx, h, abs) && (E.read(W, abs, h) != null || E.isDir(W, abs, h))) return err(`rm: cannot remove '${p}': Permission denied`); } const r = baseRm(a, ctx); t.forEach(p => { const abs = E.norm(W, p, h); h.dirs = (h.dirs || []).filter(d => !(d === abs || d.startsWith(abs + "/"))); if (cp && h.name === cp.host) Object.keys(cp.dataDirs).forEach(dd => { if (dd === abs || dd.startsWith(abs + "/")) delete cp.dataDirs[dd]; }); }); return r; }; }

  // ---------------- task-check helpers ----------------
  E.queryExt.push(function (Q, W) {
    const cp = () => W.cp;
    Q.cp = {
      comp: (n) => cp() && cp().comps[n],
      running: (n) => !!cp() && running(W, n),
      apiUp: () => !!cp() && running(W, "kube-apiserver") && W.now - cp().comps["kube-apiserver"].startedAt >= 5 && running(W, "etcd"),
      ok: (re, since, host) => !!cp() && cp().okCalls.some(x => re.test(x.cmd) && x.at >= (since == null ? -1e9 : since) && (!host || x.host === host)),
      okBy: (re, since, host, root) => !!cp() && cp().okCalls.some(x => re.test(x.cmd) && x.at >= (since == null ? -1e9 : since) && (!host || x.host === host) && x.root === root),
      seen: (k, since) => !!cp() && (cp().seen[k] || []).some(x => x.at >= (since == null ? -1e9 : since)),
      etcd: (sub, since) => !!cp() && cp().etcdOk.some(x => x.sub === sub && x.at >= (since == null ? -1e9 : since)),
      lastGet: () => cp() && cp().lastGet,
      snaps: () => cp() ? Object.values(cp().snaps).filter(s => !s.setup) : [],
      statusSeen: (setup) => !!cp() && (cp().statusSeen || []).some(x => setup == null || x.setup === setup),
      gets: (re) => !!cp() && (cp().gets || []).some(x => re.test(x.key) && x.n > 0),
      okReady: (re, node) => !!cp() && cp().okCalls.some(x => re.test(x.cmd) && (x.ready || []).includes(node)),
      okNotReady: (re, node) => !!cp() && cp().okCalls.some(x => re.test(x.cmd) && !(x.ready || []).includes(node)),
      pkiBackup: () => { const c0 = cp(); if (!c0) return false; const h = W.hosts[c0.host]; return Object.keys(h.fs).some(k => !k.startsWith(PKI + "/") && k.endsWith("/apiserver.crt") && h.fs[k] === c0.firstApiCrt); },
      manifestBackup: (comp) => { const c0 = cp(); if (!c0) return false; const h = W.hosts[c0.host]; return Object.keys(h.fs).some(k => !k.startsWith(MDIR + "/") && /\.ya?ml(\.\w+)?$/.test(k) && new RegExp("name: " + comp + "\\n").test(h.fs[k] || "")); },
      restores: () => cp() ? cp().restores : [],
      liveDir: () => cp() && cp().liveDir,
      swappedAt: () => cp() && cp().swappedAt,
      logsSeen: (comp, since) => !!cp() && (cp().logsSeen[comp] || []).some(x => x.at >= (since == null ? -1e9 : since)),
      manifestOk: (comp) => !!cp() && String(cp().comps[comp].key).startsWith("ok:"),
      flags: (comp) => { const st = cp() && cp().comps[comp]; return st && st.spec ? flagsOf(st.spec) : {}; },
      certGen: () => cp() ? cp().certGen : 0,
      renewedAt: () => cp() && cp().renewedAt,
      loadedGen: (comp) => { const st = cp() && cp().comps[comp]; return st && running(W, comp) ? curCtr(st).gen : 0; },
      checkedExp: () => !!cp() && (cp().checkedExp || []).length > 0,
      planned: () => !!cp() && (cp().planned || []).length > 0,
      ssl: (re) => !!cp() && (cp().sslSeen || []).some(x => re.test(x.file)),
      unit: (host, n) => { const h = W.hosts[host]; return h && h.kube ? h.kube.units[n] : null; },
      swap: (host) => { const h = W.hosts[host]; return !!(h && h.kube && h.kube.swap); },
      nodeReady: (name) => { const c = cp() && W.clusters[cp().cluster]; const n = c && E.find(c, "Node", name); return !!n && E.nodeReady(n); },
      readable: (host, path, asUser) => { const h = W.hosts[host]; return !!h && (h.owners || {})[path] !== "root"; },
      kubeconfigGen: (host, path) => { const h = W.hosts[host]; const t = E.read(W, path, h) || ""; const ct = certOf(E.unb64((t.match(/client-certificate-data:\s*(\S+)/) || [])[1] || "") || ""); return ct ? ct.gen : 0; }
    };
  });

  // ---------------- teacher's notes ----------------
  E.explain.push(function (argv, W) {
    if (!W.cp) return;
    const a = argv[0] === "sudo" ? argv.slice(1).filter(x => !/^-/.test(x)) : argv;
    const N = (key, en, he) => ({ key: "cp-" + key, en, he });
    if (a[0] === "crictl") return N("crictl", "<b>crictl</b> talks to the container runtime (containerd) directly, through its socket, so it works when the API server is dead. That is why it needs sudo. <code>crictl ps -a</code> also shows <b>exited</b> containers: a control plane container that keeps exiting is your clue.", "<b>crictl</b> מדבר ישירות עם ה-container runtime (containerd) דרך ה-socket שלו, ולכן הוא עובד גם כשה-API server מת. בגלל זה הוא צריך sudo. <code>crictl ps -a</code> מציג גם containers שיצאו (<b>Exited</b>): container של ה-control plane שיוצא שוב ושוב הוא הרמז שלך.");
    if (a[0] === "etcdctl") return N("etcdctl", "etcd only talks TLS with <b>client certificates</b>: every etcdctl call needs the CA (<code>--cacert</code>), a client cert and its key. Without them you get <i>context deadline exceeded</i>, which looks like a network problem but is really a TLS one.", "etcd מדבר רק TLS עם <b>client certificates</b>: כל קריאה של etcdctl צריכה את ה-CA (<code>--cacert</code>), תעודת client והמפתח שלה. בלעדיהם תקבל <i>context deadline exceeded</i>, שנראה כמו בעיית רשת אבל הוא בעצם בעיית TLS.");
    if (a[0] === "etcdutl") return N("etcdutl", "<b>etcdutl</b> works on etcd's files offline (snapshot status, restore, defrag of a stopped member). <b>etcdctl</b> talks to a running etcd over the network. Since etcd 3.5 the offline snapshot commands moved from etcdctl to etcdutl.", "<b>etcdutl</b> עובד על הקבצים של etcd בלי שרת (snapshot status, restore, defrag ל-member שעצר). <b>etcdctl</b> מדבר עם etcd רץ דרך הרשת. מ-etcd 3.5 פקודות ה-snapshot שלא צריכות שרת עברו מ-etcdctl ל-etcdutl.");
    if (a[0] === "kubeadm" && a[1] === "certs") return N("kubeadm-certs", "kubeadm signs the control plane's certificates for <b>one year</b>. The CAs last 10 years. <code>kubeadm upgrade apply</code> renews them all, so a cluster that is upgraded at least once a year never sees them expire.", "kubeadm חותם את התעודות של ה-control plane ל-<b>שנה אחת</b>. ה-CA-ים מחזיקים 10 שנים. <code>kubeadm upgrade apply</code> מחדש את כולן, אז cluster שמשדרגים לפחות פעם בשנה לא רואה אותן פגות.");
    if (a[0] === "journalctl" && a.join(" ").includes("kubelet")) return N("journal-kubelet", "The kubelet is a normal systemd service, not a pod. When the API server is down, its journal is where you see what happens to the static pods: parse errors in the manifests, CrashLoopBackOff, failed node status updates.", "ה-kubelet הוא service רגיל של systemd, לא Pod. כשה-API server למטה, ה-journal שלו הוא המקום לראות מה קורה ל-static pods: שגיאות parse ב-manifests, CrashLoopBackOff, ועדכוני node status שנכשלים.");
    if ((a[0] === "ls" || a[0] === "cat" || a[0] === "grep") && a.join(" ").includes("/etc/kubernetes/manifests")) return N("manifests", "These are <b>static pods</b>: the kubelet runs every file in this folder by itself, with no scheduler and no API server. Save a file here and the pod is recreated within seconds. The API shows a read-only <i>mirror pod</i> named <code>&lt;pod&gt;-&lt;node&gt;</code>.", "אלה <b>static pods</b>: ה-kubelet מריץ לבד כל קובץ בתיקייה הזאת, בלי scheduler ובלי API server. שומרים כאן קובץ וה-Pod נוצר מחדש תוך שניות. ב-API רואים <i>mirror pod</i> לקריאה בלבד בשם <code>&lt;pod&gt;-&lt;node&gt;</code>.");
  });
})();
