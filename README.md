# 🛰️ Infra Academy

Learn infrastructure & cloud like you'll be on-call tomorrow — in **Hebrew and English**.

Kubernetes · Docker · VMs · CPU & memory · Linux · networking · DNS · TLS · load balancers · VPCs · firewalls & network isolation ·
microservices · queues & message brokers · caching · databases · replication & sharding · backups · metrics, logs & traces ·
alerting · SLI/SLO/SLA · error budgets · HA · BCDR (RPO/RTO) · incident management · deployments · Terraform · CI/CD · IAM · FinOps ·
Senior & Staff+: consensus, Kafka internals, tail latency, overload & metastable failures, cells, service mesh, zero trust, supply chain, eBPF, Postgres at scale, design docs, tech strategy, migrations at scale.

## What's inside

| | |
|---|---|
| 🎓 **CS Degree** | 13 units / 90 Duolingo-style lessons (logic, bits, proofs, logs, Big-O, probability, data structures, algorithms, graphs, calculus, linear algebra, theory of computation) with 10 interactive labs and mistake review — merged from CS Degree Quest |
| 🥋 **Dojo** | 129 katas in Go, C#, Python, JavaScript/TypeScript, PostgreSQL, SQL Server, MongoDB, Kubernetes, Helm, Argo, Terraform and Bicep, from basics to expert. You write real code and config, and the real tools check it **inside the browser** (WebAssembly): the Go compiler, Roslyn, CPython, Helm, the Kubernetes API validation, the OpenTofu core, the Bicep compiler, PostgreSQL. (SQL Server and MongoDB are honest stand-ins: see the engines README.) Solved katas come back at growing gaps; each track ends with a timed exam. |
| ⌨ **Code editor** | Write and run TypeScript, Python, C#, Go, PostgreSQL, T-SQL, MongoDB, Terraform, Bicep and Kubernetes YAML in the browser, with completion and sample data. Code samples in lessons that are whole programs have a "Run and edit" button. |
| 🎯 **Interview prep** | Top 50 Senior→Principal questions reported at big tech (with what they test + answer outlines), system design cases, LeetCode-style coding problems for infra roles, timed mock interviews, question bank, behavioral prep |
| 🔄 **End-to-end flows** | 10 real flows stepped through hop by hop with running latency, failure modes and what to monitor: URL to page, SSO login, checkout & payment, file upload, LLM/RAG request, commit to prod, kubectl apply to traffic, event pipeline, tenant onboarding, alert to postmortem |
| 🗓 **My plan** | Pick a role (15, from beginner to Staff) or only topics, your experience, depth and hours a week. You get an ordered lesson list and a progress page: to do, in progress, done, skip, weekly goal and finish date. Saved in the browser. |
| 🧭 **Learning paths** | 7 guided journeys (Zero → Ops, Backend → Senior, SRE on-call, K8s platform, Security, End-to-end, Path to Principal); every step says why it comes now. Lessons show where they fit (track position, prerequisites, what they lead to, lessons that build on them), a next-step bar for your path, tappable glossary terms, and "pick up where you left off" on the home page |
| 👑 **Principal Engineer Playbook** | 65 lessons, incl. OWASP Top 10:2025, OWASP API & LLM Top 10, threat modeling, security ops, crypto/PKI, network & tenant isolation in depth, data security, unit/integration/performance testing, code review, input validation, API design, error handling, enterprise integrations, and on the head knowledge: questions to ask before designing, goals vs non-goals, sizing, network plan, test strategy, self-validation, monitoring/logging plan; DB kinds, scaling kinds, CAP/PACELC, clusters; idempotency, integration styles, queue kinds, rate limiters, 3rd-party dependencies; SOLID, design patterns, singletons, cloud patterns; concurrency vs parallelism vs multiprocessing, event loop, async/await, GC; HTTP/1.1→2→3, email/SMS, realtime protocols; Node vs other platforms, big data/Hadoop, backups, privacy; time & timestamps, auth, IDs & pagination, multi-tenancy, OWASP, race conditions & deadlocks (code + DB), React/Vue/Angular, checksums & hashing, bitwise, encoding |
| 📚 **Lessons** | Played **step by step**, one idea per screen (progress stepper, Back/Continue, ← → keys, resumes where you stopped), or all on one page: TL;DR → analogy → real explanation → diagram → hands-on commands → memory hook → pitfalls → interview Q&A → quiz |
| 🗺️ **Topic areas** | Tracks grouped into Foundations · Build · Run · Grow, incl. Web & JavaScript, Video & Streaming and Expert Mindset; step-by-step paths for network isolation layer by layer, DNS & traffic managers, JS/React/Angular, video & live streaming, IaC + AI ops, and the expert mindset |
| 🎮 **Playground** | 12 simulators: cache eviction (LRU vs LFU vs FIFO), load balancer, requests/limits & OOMKill, queues & DLQ, SLO/error budget, CIDR, firewall rules, k8s scheduler, DR (RPO/RTO), cache hit ratio, autoscaling, debug terminal |
| 📟 **On-call simulator** | Choose-your-own-adventure incidents (OOM crashloop, DNS, queue backlog, expired cert, region down, cost spike…) |
| 🃏 **Flashcards** | Spaced repetition (Leitner) built from the glossary and interview questions |
| ⌨️ **Command cookbook** | Every command from every lesson, searchable |
| 🔎 **Search** | Press `/` anywhere |
| 📲 **App** | Install it from the browser (PWA); after the first visit everything works offline |
| 🔥 **Progress** | XP, ranks, daily streak, notes per lesson (stored in your browser; export/import from the home page) |

## Run it

No build, no dependencies. Open `index.html` in a browser, or:

```bash
python -m http.server 8000   # then http://localhost:8000
```

## Use Claude Code as your tutor (instead of a chat or Google)

Open Claude Code in this folder (`claude`). `CLAUDE.md` turns it into an infra tutor, and these skills are included:

- `/explain <question>` — Academy-style answer: analogy, mechanics, production example, commands, pitfalls, memory hook.
- `/teach <topic>` — writes a new bilingual lesson into `content/my-lessons.js` and validates it.
- `/quiz-me <track>` — a mock interview, one question at a time, graded.
- `/publish` — validate, commit, push → GitHub Pages updates.

## Add content by hand

See [`CONTENT_SCHEMA.md`](CONTENT_SCHEMA.md), then run `node tools/validate.js`.
Dojo katas: `node tools/test-dojo.js` grades every reference solution with the real engines. How the engines are built, and their licences: [`tools/engines/README.md`](tools/engines/README.md).
CS Degree units live in `content/cs/<id>.js` (English, `CQ.unit`) with Hebrew translations in `content/cs-he/<id>.js` (`CQ.unitHe`, identical structure); validate with `node tools/validate-cs.js`.
