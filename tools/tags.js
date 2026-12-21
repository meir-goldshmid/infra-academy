// Generates content/tags.js: the tag vocabulary (id, icon, en/he label) and the tags of every lesson.
// Tags power the chips on each lesson, the #/tag/<id> pages, "Browse by tag" and search.
// Usage: node tools/tags.js          (tag lessons that have no tags yet; keeps hand-edited lists)
//        node tools/tags.js --all    (re-tag every lesson from the rules below)
// To hand-tune a lesson, edit its list in content/tags.js; it is kept on the next default run.
// A lesson may also set `tags: ["aws", ...]` itself; those are always included.
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");

// [id, icon, en, he, rule]  rule = regex over the lesson's English title/tldr/headings/glossary/commands
const TAGS = [
  ["aws", "🟧", "AWS", "AWS", /\b(aws|eks|ec2|s3|lambda|route ?53|cloudfront|dynamodb|fargate|cloudwatch|irsa|vpc cni)\b/i],
  ["azure", "🟦", "Azure", "Azure", /\b(azure|aks|bicep|entra|arm templates?|key vault)\b/i],
  ["gcp", "🟩", "Google Cloud", "Google Cloud", /\b(gcp|gke|google cloud|cloud run|bigquery)\b/i],
  ["kubernetes", "☸️", "Kubernetes", "Kubernetes", /\b(kubernetes|k8s|kubectl|pods?|kubelet|daemonsets?|statefulsets?|crds?|eks|aks|gke)\b/i],
  ["containers", "🐳", "Containers", "קונטיינרים", /\b(docker|containers?|container images?|dockerfile|oci|containerd|cgroups?|namespaces)\b/i],
  ["helm", "⛵", "Helm", "Helm", /\bhelm\b/i],
  ["terraform", "🏗️", "Terraform", "Terraform", /\b(terraform|opentofu|tfstate)\b/i],
  ["iac", "📜", "Infrastructure as Code", "Infrastructure as Code", /\b(infrastructure as code|iac|bicep|pulumi|cloudformation|crossplane|cdk|terraform|ansible)\b/i],
  ["gitops", "🔁", "GitOps", "GitOps", /\b(gitops|argo ?cd|flux|applicationsets?)\b/i],
  ["cicd", "🚦", "CI/CD", "CI/CD", /\b(ci\/cd|cicd|pipelines?|github actions|jenkins|gitlab ci|build systems?)\b/i],
  ["deployments", "🚀", "Deployments & releases", "Deploy ו-releases", /\b(deploy(ment)?s?|rollouts?|canary|blue.green|rollbacks?|releases?|feature flags?)\b/i],
  ["upgrades", "⬆️", "Upgrades & migrations", "שדרוגים ומיגרציות", /\b(upgrades?|migrations?|migrating|patching|deprecat\w*)\b/i],
  ["networking", "🌐", "Networking", "רשתות", /\b(vpcs?|vnets?|subnets?|cidr|routing|routes?|tcp|udp|bgp|nat|ip address(es)?|packets?|osi|network(ing)?)\b/i],
  ["dns", "📇", "DNS", "DNS", /\b(dns|resolvers?|coredns|route ?53|nameservers?|ttl)\b/i],
  ["tls", "🔐", "TLS & certificates", "TLS ותעודות", /\b(tls|ssl|https|certificates?|mtls|x\.509|pki|cert-manager)\b/i],
  ["load-balancing", "⚖️", "Load balancing & ingress", "Load balancing ו-ingress", /\b(load.balanc\w*|alb|nlb|ingress|gateway api|reverse prox\w*|anycast)\b/i],
  ["cdn", "🛰️", "CDN & edge", "CDN ו-edge", /\b(cdn|cloudfront|edge|front door|cloudflare)\b/i],
  ["isolation", "🧱", "Isolation & segmentation", "בידוד ו-segmentation", /\b(network isolation|tenant isolation|isolation step|isolating (tenants|networks?|workloads)|segmentation|networkpolic\w*|zero trust|private endpoints?|privatelink|firewalls?|security groups?|nsgs?|egress control|blast radius|sandbox\w*)\b/i],
  ["multi-tenancy", "🏘️", "Multi-tenancy", "Multi-tenancy", /\b(tenants?|multi.tenan\w*|noisy neighbou?rs?)\b/i],
  ["security", "🛡️", "Security", "אבטחה", /\b(security|secur(e|ing)|owasp|vulnerab\w*|threats?|attacks?|exploits?|waf|cves?|supply chain|hardening|injection|xss|csrf)\b/i],
  ["secops", "🚔", "SecOps: EDR, SOC & detection", "SecOps: EDR, SOC ו-detection", /\b(edr|xdr|mdr|soc|siem|soar|noc|detection engineering|threat hunt\w*|mitre att&ck|att&ck|sigma rules?|incident response|vulnerability management|epss|kev)\b/i],
  ["ai-security", "🧿", "AI security", "אבטחת AI", /\b(prompt injection|jailbreak\w*|owasp top 10 for llm|llm0\d|mitre atlas|ai red.team\w*|red.teaming|guardrails?|model supply chain|safetensors|ai-bom|ai governance|shadow ai|lethal trifecta)\b/i],
  ["testing", "🧪", "Testing & regressions", "בדיקות ו-regressions", /\b(regressions?|test pyramid|unit tests?|integration tests?|contract tests?|e2e tests?|flaky tests?|test suites?|golden tests?|snapshot tests?|load tests?|backward.compat\w*|forward.compat\w*)\b/i],
  ["iam", "🪪", "Identity & access", "זהות והרשאות", /\b(iam|identit(y|ies)|rbac|oauth|oidc|sso|saml|authn|authz|authori[sz]\w*|authenticat\w*|workload identity|service accounts?|jwt)\b/i],
  ["secrets", "🗝️", "Secrets & encryption", "סודות והצפנה", /\b(secrets?|vault|kms|encrypt\w*|crypto\w*|hashing|keys? management)\b/i],
  ["autoscaling", "📈", "Autoscaling", "Autoscaling", /\b(autoscal\w*|hpa|vpa|karpenter|keda|scale.to.zero|scaling)\b/i],
  ["cost", "💸", "Cost & FinOps", "עלויות ו-FinOps", /\b(costs?|finops|pricing|billing|bill|spot|savings plans?|rightsiz\w*|egress fees?)\b/i],
  ["performance", "⚡", "Performance & latency", "ביצועים ו-latency", /\b(latency|throughput|performance|profil\w*|p9[59]|tail latency|benchmark\w*|tuning)\b/i],
  ["observability", "🔭", "Observability", "Observability", /\b(observability|telemetry|opentelemetry|otel|monitoring|dashboards?)\b/i],
  ["metrics", "📊", "Metrics & Prometheus", "Metrics ו-Prometheus", /\b(metrics?|prometheus|grafana|promql|cardinality)\b/i],
  ["logging", "🧾", "Logging", "לוגים", /\b(logging|logs|log pipelines?|structured logs?|loki|elasticsearch|opensearch|journald|journalctl|fluent ?bit)\b/i],
  ["tracing", "🧵", "Tracing", "Tracing", /\b(tracing|traces|spans?|jaeger|tempo|traceparent)\b/i],
  ["alerting", "🚨", "Alerting", "התראות", /\b(alert\w*|paging|pagerduty|burn.rate)\b/i],
  ["slo", "🎯", "SLOs & error budgets", "SLO ו-error budgets", /\b(slos?|slis?|slas?|error budgets?)\b/i],
  ["incidents", "🚒", "Incidents & on-call", "תקלות ו-on-call", /\b(incidents?|postmortems?|on-?call|outages?|runbooks?|pager)\b/i],
  ["debugging", "🔍", "Debugging & troubleshooting", "דיבאג ופתרון תקלות", /\b(debug\w*|troubleshoot\w*|root cause|bisect|diagnos\w*|strace|tcpdump)\b/i],
  ["reliability", "🛟", "Reliability & HA", "אמינות ו-HA", /\b(reliab\w*|high availability|\bha\b|failover|redundan\w*|resilien\w*|circuit breakers?|retries|chaos)\b/i],
  ["backup-dr", "💾", "Backups & DR", "גיבויים ו-DR", /\b(disaster recovery|backups?|restores?|rpo|rto|bcdr|snapshots?)\b/i],
  ["databases", "🗄️", "Databases", "מסדי נתונים", /\b(databases?|sql|postgres\w*|mysql|nosql|mongodb|dynamodb|transactions?|indexes|query plans?|orm)\b/i],
  ["postgres", "🐘", "PostgreSQL", "PostgreSQL", /\b(postgres\w*|pg_\w+|psql|pgbouncer)\b/i],
  ["replication-sharding", "🧬", "Replication & sharding", "Replication ו-sharding", /\b(replicat\w*|shard\w*|partition\w*|consistent hashing)\b/i],
  ["caching", "🧠", "Caching", "Caching", /\b(cach\w*|redis|memcached?|eviction)\b/i],
  ["queues-streaming", "📨", "Queues & event streaming", "תורים ו-event streaming", /\b(queues?|kafka|pub.?sub|rabbitmq|sqs|sns|event.driven|message brokers?|consumer groups?|outbox|dlq)\b/i],
  ["data-pipelines", "🏭", "Data pipelines", "Data pipelines", /\b(etl|elt|spark|flink|warehouse|lakehouse|data lakes?|batch jobs?|stream processing|hadoop|parquet)\b/i],
  ["storage", "💽", "Storage", "אחסון", /\b(storage|disks?|ssd|nvme|raid|filesystems?|object stor\w*|block storage|volumes?|iops)\b/i],
  ["linux", "🐧", "Linux", "Linux", /\b(linux|bash|systemd|kernel|\/proc|shell|ssh|grep|awk|sed)\b/i],
  ["compute", "🧮", "CPU & memory", "CPU וזיכרון", /\b(cpus?|memory|ram|numa|processors?|oom\w*|page cache|swap)\b/i],
  ["vms", "🖥️", "VMs & bare metal", "VMs ו-bare metal", /\b(virtual machines?|vms?|hypervisors?|kvm|vsphere|bare metal|data ?centers?|hardware)\b/i],
  ["hardware", "🔩", "Hardware & cables", "חומרה וכבלים", /\b(motherboards?|pcie|usb|usb-c|thunderbolt|rj45|cat6a?|sfp\+?|poe|psus?|cables?)\b/i],
  ["games", "🎮", "Games & 3D graphics", "משחקים וגרפיקה תלת-ממדית", /\b(game engines?|game servers?|unity|unreal|godot|shaders?|ray tracing|rasteri\w*)\b/i],
  ["gps", "📍", "GPS & navigation", "GPS וניווט", /\b(gps|gnss|galileo|glonass|beidou|geohash|map matching|routing engines?|navigat\w*|dead reckoning|rtk|ntrip|spoofing|jamming|latitude|longitude|trilateration)\b/i],
  ["serverless", "⚡", "Serverless", "Serverless", /\b(serverless|lambda|azure functions|cloud run|faas|fargate|container apps)\b/i],
  ["concurrency", "🔀", "Concurrency & async", "Concurrency ו-async", /\b(concurren\w*|threads?|async\w*|await|event loop|parallel\w*|race conditions?|deadlocks?|mutex\w*|gil|goroutines?)\b/i],
  ["architecture", "🏛️", "Architecture & patterns", "ארכיטקטורה ו-patterns", /\b(microservices?|monolith\w*|architecture|design patterns?|solid|ddd|hexagonal|cell.based)\b/i],
  ["api-design", "🔌", "APIs", "APIs", /\b(api design|rest(ful)? apis?|grpc|graphql|webhooks?|pagination|idempoten\w*|openapi|rate limit\w*|api gateways?|api versioning)\b/i],
  ["distributed-systems", "🕸️", "Distributed systems", "מערכות מבוזרות", /\b(consensus|raft|paxos|cap|pacelc|consisten\w*|quorums?|distributed|clocks?|leader election)\b/i],
  ["service-mesh", "🕸️", "Service mesh", "Service mesh", /\b(service mesh|istio|linkerd|envoy|sidecars?|ambient)\b/i],
  ["realtime", "📡", "Real-time", "Real-time", /\b(websockets?|real.?time|sse|webrtc|mqtt|long polling|server.sent)\b/i],
  ["video-streaming", "🎬", "Video & audio streaming", "וידאו ואודיו", /\b(video|audio|hls|mpeg-dash|codecs?|live stream\w*|vod|bitrate|transcod\w*|ffmpeg)\b/i],
  ["ai-llm", "🤖", "AI & LLMs", "AI ו-LLM-ים", /\b(llms?|rag|prompts?|gpts?|claude|embeddings?|inference|agents?|generative|genai|ai|mcp)\b/i],
  ["ai-agents", "🦾", "AI agents & assistants", "סוכני AI ועוזרים אישיים", /\b(agents?|agentic|assistants?|chatbots?|bots?|subagents?|tool calling|function calling|mcp)\b/i],
  ["prompting", "💬", "Prompting & context", "Prompting ו-context", /\b(prompts?|prompting|few.shot|system prompt|context window|context engineering|temperature|top.p|sampling)\b/i],
  ["mlops", "🧪", "MLOps", "MLOps", /\b(mlops|model registr\w*|training|feature stores?|model serving|experiment tracking|drift)\b/i],
  ["gpu", "🎛️", "GPUs", "GPU-ים", /\b(gpus?|cuda|nvidia|accelerators?)\b/i],
  ["python", "🐍", "Python", "Python", /\b(python|pip|asyncio|pydantic|uv|pytest|fastapi|django)\b/i],
  ["golang", "🐹", "Go", "Go", /\b(golang|goroutines?|kubebuilder|controller-runtime|client-go|Go (language|code|runtime))\b/],
  ["jvm", "☕", "Java & JVM", "Java ו-JVM", /\b(java|jvm|scala|kotlin|spring boot)\b/i],
  ["dotnet", "🟪", "C# & .NET", "C# ו-.NET", /(\bC#|\.NET\b|\bdotnet\b|\bLINQ\b)/],
  ["javascript", "🟨", "JavaScript & Node.js", "JavaScript ו-Node.js", /\b(javascript|node\.?js|typescript|ecmascript|npm|nestjs|express|v8)\b/i],
  ["frontend", "🖼️", "Frontend", "Frontend", /\b(react|angular|vue|svelte|frontend|front-end|browsers?|web vitals|spa|ssr|hydration)\b/i],
  ["git", "🌿", "Git", "Git", /\b(git|github|gitlab|rebase|cherry-pick|merge requests?|pull requests?|monorepos?)\b/i],
  ["windows", "🪟", "Windows", "Windows", /\b(windows|active directory|powershell|ntfs)\b/i],
  ["system-design", "📐", "System design", "System design", /\b(system design|design a|design an|trade-?offs?|capacity planning|back.of.the.envelope|estimat\w*|scal(e|ing) to)\b/i],
  ["algorithms", "🧩", "Algorithms & data structures", "אלגוריתמים ומבני נתונים", /\b(algorithms?|big.o|time complexity|hash (map|table)s?|graph traversal|b-?trees?|binary search|heaps?|bloom filters?|data structures?|dynamic programming|tries?)\b/i],
  ["compliance", "📋", "Compliance & privacy", "Compliance ופרטיות", /\b(compliance|gdpr|privacy|pii|audit\w*|soc ?2|hipaa|pci|data residency)\b/i],
  ["leadership", "🧭", "Leadership & influence", "הובלה והשפעה", /\b(leadership|influence|stakeholders?|strategy|design docs?|mentor\w*|roadmaps?|org)\b/i],
  ["mindset", "🥋", "Expert mindset", "החשיבה של מומחה", /\b(mental models?|mindset|first principles|judg(e)?ment|learning|heuristics?)\b/i],
  ["end-to-end", "🔄", "End-to-end flows", "תהליכים מקצה לקצה", /\b(end to end|end-to-end|hop by hop)\b/i],
  ["interview", "🎤", "Interview prep", "הכנה לראיון", /\b(interviews?|leetcode)\b/i]
];
// tags every lesson of a track gets (plus whatever its text earns)
const TRACK_TAGS = {
  kubernetes: ["kubernetes"], containers: ["containers"], linux: ["linux"], git: ["git"], python: ["python"], web: ["javascript"],
  media: ["video-streaming"], ai: ["ai-llm"], agents: ["ai-llm"], observability: ["observability"], reliability: ["reliability"], data: ["databases"],
  networking: ["networking"], flows: ["end-to-end"], mastery: ["mindset"], staff: ["leadership"], foundations: ["compute"]
};
const MAX = 7, MIN = 3;

const sb = {}; sb.window = sb; vm.createContext(sb);
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
for (const m of html.matchAll(/<script src="(content\/[^"]+)"/g)) {
  if (/tags\.js$/.test(m[1])) continue;
  try { vm.runInContext(fs.readFileSync(path.join(root, m[1]), "utf8"), sb, { filename: m[1] }); } catch (e) { /* CS units need CQ; skip */ }
}
const I = sb.INFRA;
const tp = path.join(root, "content", "tags.js");
let old = {};
if (fs.existsSync(tp)) { const s2 = { window: {} }; s2.window = s2; vm.createContext(s2); vm.runInContext(fs.readFileSync(tp, "utf8"), s2); old = (s2.INFRA && s2.INFRA.lessonTags) || {}; }
const all = process.argv.includes("--all");
const strip = (h) => String(h || "").replace(/<[^>]+>/g, " ").replace(/&[a-z]+;/g, " ");
const glossBy = {}; (I.glossary || []).forEach(g => { if (g.lesson) (glossBy[g.lesson] = glossBy[g.lesson] || []).push(g.term); });
const count = (re, text) => (text.match(new RegExp(re.source, "gi")) || []).length;

const map = {};
let kept = 0, made = 0;
for (const l of I.lessons) {
  const own = Array.isArray(l.tags) ? l.tags : [];
  if (!all && old[l.id]) { map[l.id] = [...new Set([...old[l.id], ...own])]; kept++; continue; }
  const title = l.title.en, tldr = l.tldr.en, heads = (l.sections || []).map(s => s.h.en).join(" | ");
  const gl = (glossBy[l.id] || []).join(" | "), cmds = (l.handsOn || []).map(h => h.cmd).join(" | ");
  const body = strip((l.sections || []).map(s => s.body.en).join(" "));
  const scored = TAGS.map(([id, , , , re]) => {
    const s = 5 * Math.min(1, count(re, title)) + 2.5 * Math.min(2, count(re, tldr)) + 1.5 * Math.min(2, count(re, heads)) +
      1.5 * Math.min(2, count(re, gl)) + 1 * Math.min(1, count(re, cmds)) + Math.min(2.5, count(re, body) / 4);
    return { id, s };
  }).filter(x => x.s >= 3.5).sort((a, b) => b.s - a.s);
  const forced = [...new Set([...(TRACK_TAGS[l.track] || []), ...own])];
  let tags = [...forced, ...scored.map(x => x.id).filter(id => !forced.includes(id))].slice(0, MAX);
  if (tags.length < MIN) { // weak signal: take the next best even under the threshold
    const extra = TAGS.map(([id, , , , re]) => ({ id, s: count(re, title + " " + tldr + " " + heads + " " + body) })).filter(x => x.s && !tags.includes(x.id)).sort((a, b) => b.s - a.s);
    tags = tags.concat(extra.slice(0, MIN - tags.length).map(x => x.id));
  }
  if (["principal", "staff"].includes(l.track) && /interview/i.test(title + tldr) && !tags.includes("interview")) tags = tags.slice(0, MAX - 1).concat("interview");
  map[l.id] = tags; made++;
}
const q = JSON.stringify;
const out = `// Tags: vocabulary + the tags of each lesson. Generated by node tools/tags.js; hand-edits to a lesson's list are kept.
// Shown as chips on lessons, as #/tag/<id> pages, in "Browse by tag" and in search. Labels: { en, he }.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.tagDefs = [
${TAGS.map(([id, icon, en, he]) => `  { id: ${q(id)}, icon: ${q(icon)}, label: { en: ${q(en)}, he: ${q(he)} } }`).join(",\n")}
];
INFRA.lessonTags = {
${Object.entries(map).map(([id, tg]) => `  ${q(id)}: ${q(tg)}`).join(",\n")}
};
`;
fs.writeFileSync(tp, out);
const freq = {}; Object.values(map).flat().forEach(t => freq[t] = (freq[t] || 0) + 1);
console.log(`wrote content/tags.js (${Object.keys(map).length} lessons: ${made} tagged now, ${kept} kept)`);
console.log(TAGS.map(([id]) => `${id}:${freq[id] || 0}`).join("  "));
