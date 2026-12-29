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
  intro:   { en: "<p>The situation that opens the article.</p>", he: "..." },   // see "Voice"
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

### Voice: a lesson is an article, not notes

Write the way a good tutorial site does: one person explaining something to another, from a problem to its solution. A reader should be able to
follow it from the first line to the last without already knowing the answer. (Model lessons: `api-vs-rest`, `app-layers`, `vue-deep`.)

- **Open with a situation** in `intro` (OPTIONAL `{ en, he }` HTML, 2-3 short paragraphs, shown after the tldr): a meeting, a bug, a task on the first
  day. End it by saying what the reader will be able to do. Use it in every new lesson.
- **Headings speak**: "The page that stopped updating", "So what does REST add?", not "Reactivity internals".
- **One step at a time**: say why we need the next thing, show it, then say what just happened. Every code sample gets a sentence before it (what to
  look for) and a paragraph after it (what the output means). Never leave a sample or a table without explanation.
- **Full sentences and short paragraphs** (2-4 sentences). Bullets only for real lists, tables only to compare. If four bullets each hold a separate
  idea, they are four paragraphs.
- **Connect the sections**: end with the question that the next one answers, and return to the opening situation in the last section, with what to
  remember and where to go next (links to lessons).
- **Talk to the reader** ("run it", "try to guess before you read on"), explain a term when it first appears, and admit costs and doubts.
- Stay exact: friendly is not vague. Keep the numbers, the real output and the limits. No hype, no jokes that need explaining, no filler such as
  "in today's world".
- Hebrew is written, not translated: say it the way you would explain it to a colleague.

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
| codedesign | Code Design: OOP & SOLID, from the first class to dependency injection, refactoring and runtime cost |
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
    // OPTIONAL practice: { href: "#/labs/<id>", label: { en, he } }   something to do after the stage: a lab, a sim, an on-call scenario or #/dojo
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

## Architecture map (`INFRA.archs`, in `content/arch.js`)

The parts of a system in rows, with arrows, in three modes: explore (tap a part), walk through, and rebuild from memory. Drawn by `js/arch.js`.
Keyed by design id, it replaces the ASCII diagram in step 6 of the case (the ASCII stays underneath as text, so `diagram` is still required).
In a lesson, use the same object as a visual: `INFRA.visuals["lesson-id"] = [{ kind: "arch", ... }]`. How to write a good one: the `/diagram` skill.

```js
INFRA.archs["sd-chat"] = {
  t: { en, he },
  rows: [["users"], ["lb"], ["gw", "sess"]],     // top to bottom, 1-3 parts in a row, 4-13 parts in all
  nodes: { gw: { k: "svc",                        // ext (outside your control) | svc | queue | data
                 n: "Gateways", s: { en, he },    // name (at most 26 characters) and 2-5 words; string or { en, he }
                 why: { en, he }, fail: { en, he } } },   // why it is there; what happens when it fails or is missing
  links: [["users", "lb", "both"], ["lb", "gw"], ["gw", "sess", "async"]],   // default: the caller waits. "async": it doesn't. "both": two-way
  steps: [{ at: ["users", "lb"], say: { en, he } }]   // 3 or more; the parts that light up, and the arrows between them
};
```

There are no coordinates. An arrow may join neighbours in a row, or parts in adjacent rows. If it skips a row, both ends must be first in their rows, or both last, so it can run along the side. The validator checks this.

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

# Katas (the Dojo, `#/dojo`)

`content/kata-<track>.js` pushes to `INFRA.katas`. Tracks: `go csharp python js postgres sqlserver mongodb k8s helm argo terraform bicep`. The reader edits real files and the real tools
check them in the browser (`js/dojo-worker.js`; the binaries are in `engines/`, built by `tools/engines/`). Grading is in `js/dojo-check.js`, the page in `js/dojo.js`.
Test with `node tools/test-dojo.js <track | kata id>`: the solution must pass every check, the starter must fail. One id prints the full transcript and the preview.

```js
{
  id: "go-errgroup-fanout", track: "go", level: 1-4, kind: "write" | "fix" | "refactor", minutes: 20,
  title, why, learn, task, after: { en, he },     // HTML. learn = mini lesson; after = what an expert adds, shown once it is solved
  files: { "fetch.go": "..." },                   // the starter: compiles or renders, but fails the checks
  open: "chart/templates/x.yaml",                 // optional: the file to open first
  given: { "chart/Chart.yaml": "..." },           // optional read-only files
  tests: { "fetch_test.go": "..." },              // go, csharp, python, js: visible, read-only
  setup: "CREATE TABLE ...",                      // postgres, sqlserver, mongodb: runs first, shown as a read-only tab
  checks: [{ t: { en, he }, run: async (T) => {} }],  // config tracks (and optional extra checks for code)
  preview: { cmd, run: async (T) => "text" },     // optional: what "Preview output" shows
  before: {}, lib: {},                            // optional, free form: the files that are deployed today, helpers for the checks
  solution: { "fetch.go": "..." }, hints: [{ en, he }], lessons: ["lesson-id"]
}
```

A check fails when it throws. `T.fail(msg)`, `T.ok(cond, msg)`, `T.eq(got, want, what)` give the message the reader sees (English, like a tool's output; say what was found and what is wanted).
`T.src(f)` is a file's text, `T.code(f)` the same without comments. Prefer checking behaviour (rendered output, plan, test) to matching source text.

| Track | Engine and limits | T helpers |
|---|---|---|
| go | Go 1.27, `package kata`, std and `golang.org/x/sync`; `go test -v`, then `go vet`. One thread, no `-race`, no sockets (`net/http/httptest.NewRecorder` works, servers don't). Use `testing/synctest` for time. | `T.run(extraFiles)` → `{ok, stage, out, tests:[{name, ok, error}]}` |
| csharp | .NET 10, C# 14, implicit usings, nullable on, warnings fail the solution. `[Fact]`, `[Theory]`, `[InlineData]`, `Assert.*` (small xunit look-alike in `tools/engines/dotnet/app/Xunit.cs`). One thread: never block with `.Result` or `.Wait()`; no EF Core, no ASP.NET. | `T.run(extraFiles)` |
| python | CPython 3.14, pytest, pydantic 2, PyYAML. `asyncio.run()` uses virtual time, so sleeps are free and exact. No threads, sockets or subprocesses. | `T.run(extraFiles)` |
| js | TypeScript 6 (strict) type-checks every file, then the browser runs them as ES modules. Files import each other with their extension: `./cart.ts`. Tests: `*.test.ts` with `node:test` and `node:assert/strict` look-alikes; also `node:events`, `node:timers/promises`, `node:util`. Timers and `Date.now()` are virtual: waiting is free and exact. No npm packages, DOM or sockets. | `T.run(extraFiles)` |
| postgres | The real PostgreSQL 19 (PGlite). One connection, so no lock or race katas; no server settings. `EXPLAIN (ANALYZE, COSTS OFF)` works: run `ANALYZE` in the setup so plans are stable. The kata's `.sql` files run in order after `setup`. | `await T.rows("SELECT ...")` → rows as objects (every statement must work); `await T.rows(["q1", "q2"])` → one array per query; `await T.rows()` → the last result of the student's own script; `await T.sql(after)` → `{ok, error, sets: [{cols, rows}], results: [{ok, error, code, rows, objects}]}` when an error is expected. Options `{files, before}` change the input, for example a second data set |
| sqlserver | Microsoft's T-SQL parser; a translator runs the program on PostgreSQL (`tools/engines/web/sql.js`, `dotnet/app/TsqlLab.cs`). Works: joins, APPLY, CTEs, window functions, MERGE, OUTPUT, temp tables, table variables, views, procedures, TRY/CATCH, transactions with savepoints, dynamic SQL. Not there (clear error): plans, locks, isolation levels, triggers, functions, cursors, PIVOT, FOR JSON, `sys` views. Errors have SQL Server numbers (2627, 547, 515, 2628, 8134...). | the same as postgres; an error has `number` |
| mongodb | A mongosh look-alike on `mingo` (`tools/engines/web/mongo.js`): CRUD, aggregation, unique, partial and sparse indexes, validators, `explain("executionStats")` from our own small planner, `withTransaction`. Synchronous like mongosh. The value of every top-level expression is printed. | `await T.value("return db.orders.countDocuments()")` (or an array of scripts) → plain JSON; `await T.mongo(after)` → `{ok, error, code, results: [{ok, value, error, code}]}` |
| k8s | Strict decoding, defaulting and validation of 1.37 for the `*.yaml` files. Admission: only Pod Security and ValidatingAdmissionPolicy (`T.admit`). | `T.k8s()`, `T.psa("restricted")`, `T.admit(objects, {nsLabels, operation, oldObject})`, `T.kustomize(dir)`, `T.get(r, kind, name)`, `T.all`, `T.find`, `T.pod(o)`, `T.container(o, name)`, `T.matches(selector, labels)`, `T.allowed(policies, from, to, port)` (port numbers, no named ports), `T.can(r, "ns/sa", verb, resource, ns, {group, name})` |
| helm | Helm 4 render and lint, then the k8s validation. The chart is in `chart/`. | `T.helm({set: ["a=1"], valuesObject, values: ["file.yaml"], release, namespace, upgrade: true, revision, kubeVersion, dir})` → `{ok, errors, objects, text, notes, lint}` |
| argo | Argo CD 3.6 and Rollouts 1.11 CRD schemas with their CEL rules. ApplicationSet generators: list, clusters, git files and directories, matrix, merge. | the k8s and helm helpers, `T.appset(file, {clusters})` |
| terraform | OpenTofu core with in-memory `aws`, `azurerm` and `random` providers (resources: `tools/engines/tofu/schema.json`) and `terraform_data`. Local modules only. `cloud` is what exists, by `"type/id"`. | `T.plan(o)`, `T.apply(o)`, `T.tf("validate" \| "eval" \| "fmt", o)` with `{files, state, cloud, vars, varFiles, targets, replace, destroy, refreshOnly, workspace}`; `T.changes(r)` → `[{addr, act, from, importing, before, after}]`, `T.planned(r, addr)`, `T.outputs(r)` |
| bicep | Bicep 0.50 and the ARM template engine. Types only for the providers in `engines/`, the two newest stable versions of each. | `T.bicep("main.bicep", {params, resourceGroup, location, files})` → `{ok, diags, template, resources, deployError}`, `T.res(r, type, name)` |

All: `T.errors(r)`, `T.valid(r)` (fails with the tool's own message), `T.invalid(r, /regex/, what)` (it must be rejected).

# Runnable samples and the code editor

A `<pre>` in a lesson gets a "Run and edit" button when `content/runnable.js` lists it. The list is generated: `node tools/runnable.js` runs every candidate block in the real engines
and keeps the ones that finish without an error and print something. To make a sample runnable, write a complete program (imports, a `Main` or top-level statements, data created in the sample itself).
Examples of the editor page (`#/code/<language>`): `content/code-examples.js`. The editor itself is `js/editor.js`, shared with the Dojo.
