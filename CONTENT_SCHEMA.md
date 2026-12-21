# Content schema

All content lives in `content/*.js` as plain (non-module) scripts loaded by `index.html` via `<script>` tags.
No build step, no imports, works from `file://` and GitHub Pages.

Every file starts with:

```js
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
```

and then pushes objects. Every user-facing string is bilingual: `{ en: "...", he: "..." }`.
Hebrew must be natural, written by a Hebrew-speaking engineer: keep technical terms in English
inside Hebrew text where Israeli engineers would (Pod, Deployment, Load Balancer, latency, SLO, Kafka...).

Mixed Hebrew/English direction (RTL/LTR) — applies to every lesson, glossary term, scenario and CS unit:
- Attach Hebrew prefixes/suffixes to an English term with a hyphen, never glued: "ב-kubectl", "ה-Pod", "Pod-ים", "כש-thread" (not "בkubectl", "Podים"). `tools/validate.js` fails on glued text.
- Write English terms, commands, paths and numbers naturally; `js/bidi.js` wraps every LTR run in Hebrew text in `<bdi dir="ltr">` at render time so ".NET", "C++", "/etc/fstab", "-o wide", "R+W>N", "99.9%" keep their order. Don't add `<bdi>` by hand except to force a long mixed phrase together.
- Put whole commands, YAML and code in `<code>`/`<pre>` (always LTR), not in running Hebrew text.
- Don't start or end a Hebrew sentence with a long English phrase when you can rephrase; keep sentence punctuation (. , :) after the English term, outside parentheses.
- Arrows in Hebrew text point the way Hebrew reads: ← ("דרישות ← ענן", also "SLO ← DR" when the sentence is Hebrew). Keep → only inside `<pre>`/`<code>`/`.formula`, in a tag that holds only English (`<td>kitten→sitting</td>`), and in `en` strings. `tools/validate.js` enforces it; `node tools/bidi-arrows.js --fix` auto-fixes.
- Before calling Hebrew content done, run the "RTL/BiDi check" in CLAUDE.md (validate, re-read, render in Hebrew).

## Lesson

```js
INFRA.lessons.push({
  id: "k8s-pods",               // unique, kebab-case
  track: "kubernetes",          // one of the track ids below
  order: 2,                     // order inside the track
  icon: "📦",                   // one emoji
  level: 1,                     // 1 = basics, 2 = working knowledge, 3 = senior/deep
  minutes: 7,                   // reading time estimate
  title:   { en: "Pods", he: "Pods – היחידה הקטנה ביותר" },
  tldr:    { en: "One sentence that sticks.", he: "..." },
  analogy: { en: "A memorable real-life analogy (2-4 sentences).", he: "..." },
  sections: [                   // 3-6 sections; the actual explanation
    { h: { en: "...", he: "..." }, body: { en: "<p>HTML</p>", he: "<p>HTML</p>" } }
  ],
  diagram: "client -> LB -> [pod1, pod2]",   // OPTIONAL plain-text ASCII diagram (language-neutral, monospace)
  handsOn: [                    // 2-5 things to actually type & try (docker, kubectl, linux, curl...)
    { cmd: "kubectl get pods -o wide", what: { en: "...", he: "..." } }
  ],
  mnemonic: { en: "A memory hook / acronym / rhyme", he: "..." },
  pitfalls: [ { en: "Common mistake + why", he: "..." } ],          // 2-4
  interview: [ { q: { en, he }, a: { en, he } } ],                  // 2-3 interview-style Q&A
  quiz: [                                                           // exactly 3-4 questions
    { q: { en, he }, options: [ { en, he }, { en, he }, { en, he }, { en, he } ], answer: 1,
      explain: { en, he } }
  ],
  playground: "lb",             // OPTIONAL id of an interactive simulator (see list below)
  related: ["k8s-services"]     // OPTIONAL ids of other lessons
});
```

How a lesson is shown: by default the app plays it **step by step**, one screen per step: Overview (tldr + section list) → analogy →
each section → flow / diagram / playground → hands-on → memory hook + pitfalls → interview → quiz → finish (sources, notes, related).
A "Read all on one page" toggle shows the same steps as one page. So write each section as one self-contained idea with a clear
heading (the heading becomes the step's name), lead with the point, and keep it to roughly one screen.

Allowed HTML in `body`: `<p> <ul> <ol> <li> <strong> <em> <code> <pre> <table> <tr> <th> <td> <br> <blockquote>`.
Use `<blockquote>` for "💡 Real world" / "⚠️ Production tip" callouts. Use `<pre>` for YAML/config snippets.
Escape `<` and `>` inside `<pre>`/`<code>` as `&lt;` `&gt;`. Strings use JS double quotes or template literals — make sure the file parses (`node --check`).

### Official sources and "Updated" date (every lesson)

Every lesson needs 2-3 official sources in `content/refs.js`, keyed by lesson id. They render as "Go deeper: official sources".
Link titles stay in English (they are the page's real name), so `t` is a plain string, not `{en, he}`.

```js
INFRA.refs["k8s-pods"] = [
  { t: "Kubernetes docs: Pods", u: "https://kubernetes.io/docs/concepts/workloads/pods/" },
  { t: "Kubernetes docs: Pod Lifecycle", u: "https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/" }
];
```

Official docs, RFCs, man7.org, project docs, the SRE books or the original paper; the most specific page, not a homepage. No blogs, Medium, StackOverflow, YouTube or `example.com`.
`node tools/check-refs.js [id]` checks the links still answer; `node tools/validate.js` fails if a lesson has fewer than 2.

`content/lesson-dates.js` is generated by `node tools/lesson-dates.js` from git history (never edit it by hand). The lesson shows "Updated <month>",
and lessons untouched for 12+ months get a "may be outdated" banner. `/refresh <id>` re-checks a lesson against its sources.

## Glossary term

```js
INFRA.glossary.push({ term: "Pod", track: "kubernetes", def: { en: "One-line definition", he: "..." }, lesson: "k8s-pods" });
```

Optional `aliases: ["pods"]`: other spellings that should open the same hover/tap card in lessons, on-call and decision pages
(matching is case-insensitive, except for ALL-CAPS acronyms). Aliases for terms defined elsewhere go in `content/glossary-extra.js`.

## Incident scenario (on-call simulator, choose-your-own-adventure)

```js
INFRA.scenarios.push({
  id: "oom-crashloop",
  icon: "🔥",
  title: { en: "...", he: "..." },
  start: "s1",
  steps: {
    s1: { text: { en: "PagerDuty fires: ...", he: "..." },
          data: "OPTIONAL monospace snippet: logs/metrics/kubectl output",
          choices: [ { label: { en, he }, next: "s2", score: 10, feedback: { en, he } } ] },
    win: { text: { en, he }, end: "win" },
    lose: { text: { en, he }, end: "lose" }
  },
  lessons: ["k8s-resources"]
});
```

## Track ids

| id | name |
|---|---|
| foundations | Compute foundations: CPU, memory, disk/IO, processes, Linux, VMs |
| linux | Linux command line: files, permissions, text processing, processes, systemd, networking, disks, SSH, bash |
| containers | Docker & containers |
| kubernetes | Kubernetes |
| networking | Networking, DNS, LB, firewalls, isolation |
| architecture | Microservices, queues, brokers, caching, API gateways |
| data | Databases, replication, sharding, backups |
| observability | Metrics, logs, traces, alerting |
| reliability | SLI/SLO/SLA, incidents, HA, BCDR |
| cloud | Cloud models, IaC, CI/CD, IAM, security, FinOps |
| git | Git & code hosting: internals, branching/rebase, undo & rescue, bisect, monorepos, GitHub vs GitLab, repo security |
| staff | Senior & Staff+: distributed systems depth, platform/security at scale, design docs, strategy, migrations, leadership |
| flows | End-to-End Flows: one request followed hop by hop through every layer (lessons in this track must have a `flow`) |
| principal | Principal Engineer Playbook: requirements & questions, sizing, testing, validation, DB kinds, scaling, CAP/PACELC, clusters, integration, idempotency, queues, rate limiters, 3rd-party deps, SOLID, design patterns, singletons, concurrency, event loop, async/await, GC, HTTP versions, email/SMS/realtime protocols |
| ai | AI Infra & MLOps: LLM serving, AI gateways, agent runtimes & evals, RAG, GPUs, MLOps lifecycle (tracking, registry, training pipelines, serving, drift) |
| python | Python for Engineers: data model, iterators/generators/decorators, typing & validation, packaging (uv, pyproject, wheels), GIL & free-threading, asyncio, memory & profiling, Python services in production, infra automation |
| languages | Programming Languages: reading Go, JavaScript/TypeScript, Java, C# and Scala: types, errors, concurrency, memory, containers |
| web | Web & JavaScript: modern JS and yearly ECMAScript additions, the browser runtime, React, Angular, frontend in production |
| media | Video & Streaming: upload vs download, VOD (HLS/DASH, ABR, codecs, CDN), synchronized live streams, playback tracking |
| mastery | Expert Mindset: debugging method, monitoring that works, Kubernetes expert habits, mental models and judgment |
| agents | AI Agents & Assistants: how LLMs work (tokens, weights, sampling), prompting, local open models, custom bots, personal assistants, managing agents |
| security | Security & SecOps: EDR, SOC, SIEM/SOAR, detection engineering, vulnerability management, security for AI and AI for security |
| math | Everyday Infra Math: napkin estimation, growth forecasting, cost arithmetic, availability math, probability and statistics for ops, sorting in practice, scaling laws, storage and bandwidth math |
| azure | Azure Resources: one lesson per Azure resource (Storage Account, Key Vault, Cosmos DB, Event Hubs, Event Grid, Service Bus, IoT Hub, Functions/App Service, Monitor/Data Explorer...) |
| aws | AWS Resources: one lesson per AWS service (DynamoDB, SQS/SNS, Kinesis, EventBridge, Lambda, KMS/Secrets Manager, RDS/Aurora, IoT Core, CloudWatch, S3, IAM...) |
| gps | GPS & Navigation: GNSS basics, trilateration and the clock, coordinates/datums/projections, phone location (A-GPS, fused), errors and DOP, routing (Dijkstra, A*, CH/MLD), map matching/ETA/traffic, dead reckoning and Kalman filters, RTK/PPP, jamming/spoofing, GPS time (PPS, PTP, leap seconds), location platforms |
| gcp | Google Cloud Resources: one lesson per GCP service (Pub/Sub, Cloud Storage, BigQuery, Spanner, Firestore, Bigtable, Cloud Run, Secret Manager/KMS, Cloud SQL...) |

## Simulator ids (implemented in `js/sims.js`)

`lb` (load balancer), `resources` (CPU/memory requests & limits, throttling, OOMKill), `queue` (producer/consumer/backlog/DLQ),
`slo` (error budget calculator), `cidr` (subnet calculator), `firewall` (ordered rule tester), `scheduler` (k8s scheduling & node failure),
`dr` (RPO/RTO & DR strategy), `cache` (cache hit ratio & latency), `scaling` (autoscaling vs traffic), `terminal` (fake shell), `eviction` (FIFO vs LRU vs LFU cache eviction side by side),
`tcp` (TCP handshake, sliding window, loss & retransmission, FIN/TIME_WAIT vs UDP), `hashring` (consistent hashing ring & virtual nodes vs mod-N),
`lsm` (B-tree vs LSM writes, compaction, write amplification, bloom filters), `partition` (CAP: network partition, CP quorum vs AP with LWW/conflicts),
`livesync` (live stream vs video on demand: listeners joining at different times, shared live edge vs per-viewer progress, latency budget), `sampler` (next-token sampling: temperature, top-k, top-p and seed reshaping a probability distribution).
`iac` (IaC explorer: the same resource in Terraform, Bicep, ARM JSON, CloudFormation and Pulumi across AWS/Azure/GCP, with a cross-cloud service map and the deploy lifecycle of each tool).
`hostcfg` (static-hosting config translator: one goal such as SPA fallback, redirects, www→apex, security headers, caching, /api proxy, 404, clean URLs or protected previews, written for GitHub Pages, Cloudflare Pages/Workers, Netlify, Vercel, Azure Static Web Apps, Firebase Hosting and S3 + CloudFront side by side, with each host's gotchas and a "which host?" quiz),
`codes` (status & error code explorer: search HTTP, vendor HTTP, gRPC, HTTP/2, WebSocket, TCP states, errno, ICMP, DNS RCODE/EDE, Chrome net::ERR, SMTP and TLS alerts; a "which hop?" symptom guide and the same failure translated across layers).
`netpol` (Cilium network policy lab in `js/sims-netpol.js`: switch policies on and see which flows pass, time out or get 403).
`trilat`, `route`, `fusion` (GPS & navigation, in `js/sims-gps.js`: drag a receiver among satellite range circles with clock error, noise and DOP; Dijkstra vs A* vs over-eager A* on a city grid with a traffic jam; a car through a tunnel with GPS fixes, dead reckoning drift, a Kalman filter and outlier gating).
`hidden` (hidden text scanner in `js/sims-hidden.js`: paste text or HTML, see what a person sees, what a model receives and what was hidden).
`mathcalc` (everyday infra math calculators, in `js/sims-math.js`: napkin sizing, copy time & BDP, growth runway, commitment break-even and serverless crossover, USL scaling curve, Erlang C worker-pool sizing).

## Interview prep — system design case (`INFRA.designs`)

```js
window.INFRA.designs = window.INFRA.designs || [];
INFRA.designs.push({
  id: "sd-url-shortener", icon: "🔗", level: 1,            // 1 warm-up, 2 classic, 3 senior
  title:  { en, he },
  prompt: { en: "The interviewer's exact question", he },
  clarify: [ { en: "Question you should ask", he } ],          // 4-6
  functional:    [ { en, he } ],                               // 3-5
  nonFunctional: [ { en, he } ],                               // 3-5 (scale, latency, availability, consistency…)
  estimates: { en: "<p>HTML back-of-envelope math with real numbers</p>", he },
  api: "POST /api/v1/urls {long_url} -> 201 {short}\nGET /{code} -> 301",   // plain text, language-neutral
  dataModel: "urls(code PK, long_url, owner_id, created_at, expires_at)",  // plain text
  diagram: "ASCII architecture diagram",                       // plain text
  deepDives: [ { h: { en, he }, body: { en: "<p>HTML</p>", he } } ],   // 3-5: bottlenecks, scaling, data, caching, failure modes
  tradeoffs: [ { en, he } ],                                   // 3-5
  followUps: [ { q: { en, he }, a: { en, he } } ],             // 3-4 harder interviewer follow-ups
  related: ["arch-caching", "db-sharding"]                     // lesson ids
});
```

## Interview prep — coding problem (`INFRA.problems`)

```js
window.INFRA.problems = window.INFRA.problems || [];
INFRA.problems.push({
  id: "lru-cache", icon: "🧠", difficulty: "medium",           // easy | medium | hard
  tags: ["hashmap", "linked-list", "design"],
  leetcode: "146",                                             // OPTIONAL LeetCode number if a classic equivalent exists
  title: { en, he },
  statement: { en: "<p>HTML problem statement</p>", he },
  examples: "Input: ...\nOutput: ...",                         // plain text
  hints: [ { en, he } ],                                       // 2-3, progressive
  solution: "python code (clean, commented in English)",
  explain: { en: "<p>HTML walkthrough of the approach</p>", he },
  complexity: "Time O(1) per op, Space O(capacity)",
  whyInfra: { en: "Where this exact idea lives in real infrastructure", he },
  followUps: [ { q: { en, he }, a: { en, he } } ]              // 1-3
});
```

## Learning path (`INFRA.paths`, in `content/paths.js`)

Guided journeys across tracks. The app shows them at `#/paths`, puts a "next step" bar on lessons in the path the
learner follows, and lists them in each lesson's "Where this fits" box. Plain strings only (no HTML).

```js
INFRA.paths = INFRA.paths || [];
INFRA.paths.push({
  id: "principal", icon: "👑", color: "#5f3dc4",
  title: { en, he }, blurb: { en, he },     // blurb: what you can do at the end
  audience: { en, he },                      // who it's for / what to know first
  stages: [ {
    title: { en, he },                       // "Stage 1 · Think before you draw"
    intro: { en, he },                       // 2-3 sentences: why this stage, how it connects
    steps: [ { lesson: "pr-architect-questions", why: { en, he } } ]   // why: one sentence, why it comes now
  } ]
});
```

Every `lesson` must be an existing lesson id (`node tools/validate.js` checks it).
Lesson pages also link glossary terms automatically (first mention of each term, to the term's `lesson`), so give new glossary terms a `lesson`.

## End-to-end flow (`flow` field on a lesson)

Required for lessons in the `flows` track, optional elsewhere. The app renders it as an interactive stepper
(actors strip, one hop at a time with running time total, failure box, Play, full step list).

```js
flow: {
  actors: ["Browser", "DNS resolver", "CDN edge", "API service", "Postgres"],   // plain, short, language-neutral
  steps: [
    { from: 0, to: 1, ms: 20,                          // actor indexes; ms = time this hop adds (optional; any size, shown as ms/s/min/h/days)
      label:  { en: "Resolve api.shop.com", he: "..." },                     // plain text
      detail: { en: "<p>HTML: what happens, real config in <pre></p>", he },   // raw HTML: escape < > inside
      fail:   { en: "HTML: what breaks, symptom, detection, mitigation", he } } // optional, include on most steps
  ]
}
```
12-20 steps per flow. `node tools/validate.js` checks indexes, bilingual fields and that `flows` lessons have a flow.

## Visual explainer (`INFRA.visuals`, in `content/visuals*.js`)

Animated diagrams and interactive charts, drawn by `js/visuals.js`. They attach to a lesson by id, so adding one never touches the lesson file.
Each visual is its own step, right after the analogy, or after section N with `after: N` (1-based). All are listed on the Playground page.
Use one when the idea is a movement, a state change or a curve. Don't use one for a list.

```js
INFRA.visuals["k8s-services"] = [{
  kind: "scene", h: 330,                         // canvas is 720 wide; keep 20px between nodes
  t: { en, he }, intro: { en, he }, note: { en, he },          // intro, note and after are optional
  boxes: [[x, y, w, h, "Node 1"]],               // grouping frames
  nodes: { c: [x, y, "Client", "sub line", { w: 140, h: 50 }] },  // x, y = centre. Label and sub: string or { en, he }
  links: [["c", "k"]],                           // thin static lines
  steps: [{ go: "c>k>p",                         // the packet's path; an array sends several packets
            say: { en, he },                     // one or two sentences, HTML allowed
            pkt: "dst 10.96.0.42:80",            // optional code line, always LTR
            drop: true, dead: ["p"], hot: ["e"], // red packet, crossed-out nodes, highlighted nodes (this step only)
            set: { e: "A, B" } }]                // new sub line of a node, kept for the next steps
}];
```

- `kind: "line"`: `x`, `y` = `{ label, min, max, ticks, log, fmt }`, `series: [{ n, f: (x, p) => y }]` (at most 3), `params` = sliders `{ id, label, min, max, step, val }`, `refs: [{ x | y, label }]`, `table: [x values]`. One y axis only. Real formulas only: name the model in `note`.
- `kind: "lanes"`: who does what over time. `data(p)` returns `{ rows: [{ n, s: [[from, to, cls, tooltip?]] }], max, ticks, say }`; `legend: [[cls, label]]`, cls is `run`, `stop`, `wait`, `warm` or `alt`.
- `kind: "bars"`: `rows: [[label, value, note, valueText]]`. `log: true` draws dots on a log line.

The validator checks node names, overlaps, canvas edges and text that is too long for its node. Still look at it in both languages and on a narrow screen.

## Tags

Every lesson has 3-7 topic tags (`aws`, `dns`, `cost`, `debugging`…) that cut across tracks. They live in `content/tags.js`:
`INFRA.tagDefs` (id, icon, label `{ en, he }`) and `INFRA.lessonTags` (`lessonId: [tagIds]`).
Run `node tools/tags.js` after adding lessons: it tags new lessons from their title, tldr, headings, glossary and commands, and keeps
existing (possibly hand-edited) lists. `--all` re-tags everything. A lesson may also set `tags: ["aws"]` itself; those are always added.
To add a tag, add it to `TAGS` in `tools/tags.js` (id, icon, en, he, matching regex) and re-run.

## Labs (`INFRA.labs`, in `content/labs-*.js`)

Hands-on labs in a simulated terminal (`#/labs`). The world is real state: commands change it, and simulated time moves
(pods start, Karpenter launches nodes, Argo CD syncs). Engine: `js/labs-core.js` (shell, files, YAML, curl/dig, sessions),
`js/labs-k8s.js` (cluster, kubectl, Karpenter), `js/labs-docker.js`, `js/labs-net.js` (Linux hosts, ip/ss/iptables/ssh),
`js/labs-gitops.js` (git, helm, argocd). UI: `js/labs.js`. **Run `node tools/test-labs.js` after any change: it plays every
lab's `solution` through the engine (in English and Hebrew) and fails if a task stays undone or was done before the student acted.**

```js
INFRA.labs.push({
  id: "k8s-first-pod",            // unique kebab-case
  topic: "k8s",                   // docker | k8s | config | net | helm | gitops | karpenter | setup | cluster | terraform | bicep | python | go | sre
  level: 1,                       // 1 Junior · 2 Mid · 3 Senior · 4 Staff/Principal
  icon: "☸", minutes: 12,
  title: { en, he }, brief: { en, he },          // brief = the story and the mission, like an on-call page
  lessons: ["k8s-pods"],                         // related lesson ids (validated)
  commands: ["kubectl get pods", ...],           // shown by `help`: what this lab understands
  view: ["k8s"],                                 // live diagram panels: k8s | docker | net | git | argo
  setup(W, E) { ... },                           // build the starting world with engine builders (below)
  tasks: [{
    id, t: { en, he },                           // the instruction (HTML allowed)
    why: { en, he },                             // shown when the task passes: the teacher's explanation
    hints: [{ en, he }, ...],                    // progressive; the last one may give the exact command
    check: (Q, W) => bool                        // evaluated after every command, tick and save; done stays done
    // or a decision task instead of check:
    ask: { q, options: [{en,he}...], answer: 1, why: [{en,he}|null per option], explain: { en, he } }
  }],
  debrief: { en, he },                           // what you learned, in plain words
  tips: [{ en, he }, ...],                       // 3-6 pro tips: shortcuts, aliases, flags, safe habits ("Pro tips" box + `tips` command); content/labs-tips.js gives per-topic defaults
  followups: [{ level: 1-4, q: { en, he }, a: { en, he } }],  // interviewer follow-ups, junior to principal (>= 3)
  solution: ["kubectl ...", (Q, W) => "kubectl delete pod " + ..., { write: path, content }, { edit: path, replace: [[a, b]] }, { answer: "taskId" }]
});
```

Setup builders: `E.addCluster(W, name, {context, namespaces})`, `E.addNode(W, c, name, {type, zone, taints, labels})`,
`E.apply(W, c, [objects])`, `E.deployment(name, {image, replicas, ports, resources, env, ns, podSpec})`, `E.service(name, {...})`,
`E.addImage(W, repo, tag, profile)` (a lab image: `{port, mem, paths: {"/": body}, env: [required], crash, logs, size}`),
`E.addHost(W, name, {user, ip})`, `E.write(W, path, content, host)`; `I.labCluster(W, E, opts)` (in `content/labs-k8s.js`) makes a 2-node cluster.
Check helpers on `Q`: `Q.ran(/regex/)`, `Q.file(path, host)`, `Q.k.get(kind, name, ns)`, `Q.k.pods(labels, ns)`, `Q.k.readyPods`,
`Q.k.deployReady(name)`, `Q.k.endpoints(svc)`, `Q.k.events(/re/)`, `Q.k.curl(url, fromLabels)`, plus `Q.docker.*`, `Q.net.*`, `Q.git.*`, `Q.helm.*`, `Q.argo.*` from the plugins.
Terminal output stays English (it is what real tools print); every explanation, hint and question is bilingual.

Shell features every lab gets (in `js/labs-core.js`): `alias`/`unalias` (expanded at the start of each command; `Q.ran` matches both what was
typed and the expansion), `export`/`unset` and `$VAR`/`${VAR}` (only set variables expand), `VAR=x cmd` (the command sees `ctx.env`),
`!!` and `!$`, `source file` (runs each line; `source <(kubectl completion bash)` is accepted), `type`, `watch` (one frame), `kubectx`, `kubens`.
The UI (`js/labs.js`) adds readline keys (Ctrl+R/A/E/U/K/C, Alt+.), context-aware Tab completion, and an editor with line numbers,
auto-indent, Ctrl+/ comments, Ctrl+D, Alt+arrows, a YAML/JSON check on save and a side-by-side mode.
