window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Load testing in depth (reliability) and running feature flags in
   practice (architecture).
   Lessons: load-testing-deep, feature-flags-operations
   Scenario: load-test-lies-closed-model
   ========================================================================= */
(function () {
  const T = (en, he) => ({ en, he });

  // Code / config snippets shared by the en and he bodies (always LTR in <pre>).
  const P = {
    types: `type        shape                       question it answers                 typical run
smoke       1-5 VUs, flat               does the script + env work at all?  1-2 min
load        ramp to expected peak       do we meet the SLO at peak?         30-60 min
stress      1.5-3x peak, then back      how do we fail, and do we recover?  20-40 min
spike       baseline -&gt; 10x in 30 s     autoscaling lag, cold pools?        10-20 min
soak        70-80% of peak, flat        leaks, slow growth, disk/log fill?  4-24 h
breakpoint  ramp until SLO breaks       where is the knee (max RPS)?        until fail`,

    closedMath: `Closed model (fixed VUs, each: request -&gt; wait -&gt; think -&gt; repeat)
  throughput X = N / (R + Z)          N = VUs, R = response time, Z = think time

  N = 3,000   Z = 1.4 s   R = 0.12 s  -&gt;  X = 3000 / 1.52 = 1,974 RPS   (looks great)
  system slows:           R = 1.0 s   -&gt;  X = 3000 / 2.40 = 1,250 RPS   (load DROPS 37%)
  system melts:           R = 5.0 s   -&gt;  X = 3000 / 6.40 =   469 RPS

Open model (arrivals independent of the system)
  offered rate stays 2,000 RPS whatever R does
  in-flight requests (Little's law L = X * R):
    R = 0.12 s -&gt;   240 in flight
    R = 1.0 s  -&gt; 2,000 in flight   &lt;- queues, timeouts, retries: the real failure`,

    replay: `# 1) Capture real traffic shape (GoReplay, on one prod node, read-only)
gor --input-raw :8080 --output-file requests.gor

# 2) Replay against staging at 2x the captured rate
gor --input-file "requests.gor|200%" --output-http "https://staging.shop.internal"

# 3) Or mirror live traffic with Istio (responses from the mirror are discarded)
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: catalog }
spec:
  hosts: [catalog]
  http:
  - route:
    - destination: { host: catalog, subset: v1 }
    mirror: { host: catalog, subset: v2 }
    mirrorPercentage: { value: 10.0 }`,

    k6: `// sale.js: open model, two scenarios, realistic data, hard thresholds
import http from "k6/http";
import { check, sleep } from "k6";
import { SharedArray } from "k6/data";

// 200k product ids sampled from 7 days of prod access logs (keeps the real skew)
const ids = new SharedArray("ids", () =&gt; open("./product_ids.txt").split("\\n"));

export const options = {
  scenarios: {
    browse: {
      executor: "ramping-arrival-rate",
      startRate: 200, timeUnit: "1s",
      preAllocatedVUs: 500, maxVUs: 4000,
      stages: [
        { target: 2400, duration: "10m" },   // ramp to 2x last sale peak
        { target: 2400, duration: "20m" },   // hold
        { target: 300,  duration: "5m" },    // back down: does it RECOVER?
      ],
      exec: "browse",
    },
    checkout: {
      executor: "constant-arrival-rate",
      rate: 120, timeUnit: "1s", duration: "35m",
      preAllocatedVUs: 200, maxVUs: 1000,
      exec: "checkout",
    },
  },
  thresholds: {
    "http_req_failed": ["rate&lt;0.005"],
    "http_req_duration{scenario:browse}":   ["p(95)&lt;250", "p(99)&lt;800"],
    "http_req_duration{scenario:checkout}": [
      { threshold: "p(95)&lt;600", abortOnFail: true, delayAbortEval: "2m" },
    ],
    "checks": ["rate&gt;0.99"],
    "dropped_iterations": ["count&lt;1"],   // generator kept the promised rate
  },
};

const BASE = __ENV.BASE;

export function browse() {
  const id = ids[Math.floor(Math.random() * ids.length)];
  const r = http.get(BASE + "/api/products/" + id, { tags: { name: "product" } });
  check(r, { "200": (x) =&gt; x.status === 200 });
}

export function checkout() {
  const r = http.post(BASE + "/api/checkout",
    JSON.stringify({ sku: ids[Math.floor(Math.random() * ids.length)], qty: 1 }),
    { headers: { "Content-Type": "application/json", "X-Synthetic": "loadtest" },
      tags: { name: "checkout" } });
  check(r, { "201": (x) =&gt; x.status === 201 });
  sleep(0.5);   // occupies the VU, does NOT lower the arrival rate
}`,

    locust: `# locustfile.py: a closed model; pace users, but know the limit
from locust import FastHttpUser, task, between
import random

IDS = open("product_ids.txt").read().split()

class Shopper(FastHttpUser):
    wait_time = between(1, 4)          # think time from real session data

    @task(10)
    def product(self):
        self.client.get(f"/api/products/{random.choice(IDS)}", name="/api/products/[id]")

    @task(1)
    def checkout(self):
        self.client.post("/api/checkout",
                         json={"sku": random.choice(IDS), "qty": 1},
                         headers={"X-Synthetic": "loadtest"})

# run headless: 3,000 users, spawn 100/s, 30 minutes
# locust -f locustfile.py --headless -u 3000 -r 100 -t 30m --host https://staging.shop.internal`,

    dist: `# k6 on Kubernetes: the k6 operator splits one test across N runner Pods
helm repo add grafana https://grafana.github.io/helm-charts
helm install k6-operator grafana/k6-operator -n k6-operator --create-namespace
kubectl create configmap sale-test --from-file=sale.js --from-file=product_ids.txt

apiVersion: k6.io/v1alpha1
kind: TestRun
metadata: { name: sale-load }
spec:
  parallelism: 6                 # 6 runner Pods; arrival rate is split between them
  script:
    configMap: { name: sale-test, file: sale.js }
  arguments: -e BASE=https://staging.shop.internal --tag testid=sale-2026-12
  runner:
    resources:
      requests: { cpu: "2", memory: 2Gi }
      limits:   { cpu: "2", memory: 2Gi }

# Locust: one master, N workers (one worker process per core)
locust -f locustfile.py --master --headless -u 3000 -r 100 -t 30m \\
       --expect-workers 8 --host https://staging.shop.internal
locust -f locustfile.py --worker --master-host 10.0.4.12      # on each worker box`,

    genCheck: `# On every load generator, DURING the run
mpstat 5                       # %idle below ~20-30% =&gt; generator is the bottleneck
sar -n DEV 5                   # NIC throughput vs instance bandwidth limit
ss -s                          # TCP: estab / timewait counts
sysctl net.ipv4.ip_local_port_range
# 32768  60999  =&gt; 28,232 source ports per (src IP, dst IP, dst port)
# no keep-alive + 60 s TIME_WAIT =&gt; ~470 new connections/s per destination, then
# "cannot assign requested address" (EADDRNOTAVAIL) on the generator, not the server`,

    knee: `offered RPS   achieved RPS   p50     p99     server CPU   DB pool wait
   500           500         38 ms   95 ms     22%          0 ms
 1,000         1,000         41 ms  120 ms     41%          0 ms
 1,500         1,497         55 ms  310 ms     63%          4 ms
 1,800         1,610        210 ms  2.4 s      71%        180 ms   &lt;- knee
 2,100         1,580        900 ms  timeout    70%        950 ms   (goodput falls)
=&gt; capacity per test env: ~1,500 RPS at SLO (p99 &lt; 500 ms); bottleneck = DB pool,
   not CPU. Little's law check at 1,500: 1,497 * 0.055 s ~= 82 in flight on average.`,

    ci: `# CI perf gate: small, fixed rate, same env size every run
k6 run --summary-export=perf.json -e BASE=$PREVIEW_URL ci-smoke-perf.js   # 50 RPS, 3 min
python tools/compare_perf.py perf.json baseline-main.json \\
    --max-regression "http_req_duration.p(95)=10%" --max-regression "http_req_failed.rate=0.002"
# baseline-main.json is refreshed only from main, by a reviewed PR`
  };

  const F = {
    node: `// npm i @openfeature/server-sdk @openfeature/flagd-provider
import { OpenFeature } from "@openfeature/server-sdk";
import { FlagdProvider } from "@openfeature/flagd-provider";

// 1) one provider for the app (swap for LaunchDarkly, Unleash, Flagsmith... without touching call sites)
await OpenFeature.setProviderAndWait(new FlagdProvider({ host: "flagd", port: 8013 }));

// 2) static context for the whole service, merged with per-request context
OpenFeature.setContext({ service: "checkout", region: process.env.REGION });

// 3) a hook: log every evaluation that fell back to the default
OpenFeature.addHooks({
  error(hookContext, err) {
    log.warn({ flag: hookContext.flagKey, err: String(err) }, "flag fell back to default");
  },
});

const client = OpenFeature.getClient("checkout");

export async function handler(req) {
  const ctx = { targetingKey: req.user.id, tenant: req.user.tenantId, plan: req.user.plan };
  const d = await client.getBooleanDetails("new-pricing-engine", false, ctx);  // false = safe default
  // d.value, d.variant ("on"), d.reason ("TARGETING_MATCH" | "DEFAULT" | "ERROR" ...), d.errorCode
  return d.value ? newPricing(req) : legacyPricing(req);
}`,

    go: `import (
    "context"
    flagd "github.com/open-feature/go-sdk-contrib/providers/flagd/pkg"
    "github.com/open-feature/go-sdk/openfeature"
)

// in-process resolver: the SDK syncs the whole flag set from flagd and evaluates locally
provider, err := flagd.NewProvider(flagd.WithInProcessResolver())
if err != nil { log.Fatal(err) }
openfeature.SetProviderAndWait(provider)
client := openfeature.NewClient("checkout")

evalCtx := openfeature.NewEvaluationContext(userID, map[string]any{"tenant": tenantID})
on, _ := client.BooleanValue(context.Background(), "new-pricing-engine", false, evalCtx)`,

    flagd: `{
  "$schema": "https://flagd.dev/schema/v0/flags.json",
  "flags": {
    "new-pricing-engine": {
      "state": "ENABLED",
      "variants": { "on": true, "off": false },
      "defaultVariant": "off",
      "metadata": { "owner": "team-pricing", "type": "release", "expires": "2027-02-01" },
      "targeting": {
        "if": [
          { "$ref": "internal-staff" }, "on",
          { "fractional": [
              { "cat": [ { "var": "$flagd.flagKey" }, { "var": "tenant" } ] },
              ["on", 10], ["off", 90]
          ] }
        ]
      }
    },
    "kill-recommendations": {
      "state": "ENABLED",
      "variants": { "killed": true, "live": false },
      "defaultVariant": "live",
      "metadata": { "owner": "team-discovery", "type": "ops", "expires": "never" }
    }
  },
  "$evaluators": {
    "internal-staff": { "ends_with": [ { "var": "email" }, "@shop.example" ] }
  }
}`,

    flagdRun: `docker run --rm -p 8013:8013 -p 8016:8016 -v "$PWD:/etc/flagd" \\
  ghcr.io/open-feature/flagd:latest start --uri file:/etc/flagd/flags.flagd.json

# flagd evaluation API (Connect protocol, plain JSON over HTTP)
curl -s -X POST localhost:8013/flagd.evaluation.v1.Service/ResolveBoolean \\
  -H 'Content-Type: application/json' \\
  -d '{"flagKey":"new-pricing-engine","context":{"targetingKey":"u-42","tenant":"acme"}}'
{"value":false,"reason":"TARGETING_MATCH","variant":"off","metadata":{...}}

# the same flag over OFREP (OpenFeature Remote Evaluation Protocol)
curl -s -X POST localhost:8016/ofrep/v1/evaluate/flags/new-pricing-engine \\
  -H 'Content-Type: application/json' -d '{"context":{"targetingKey":"u-42","tenant":"acme"}}'`,

    debt: `# .github/workflows/flag-hygiene.yml (idea): fail the build on expired release flags
jq -r '.flags | to_entries[]
       | select(.value.metadata.type=="release")
       | select(.value.metadata.expires &lt; (now|strftime("%Y-%m-%d")))
       | "\\(.key) owner=\\(.value.metadata.owner) expired=\\(.value.metadata.expires)"' \\
   flags.flagd.json | tee expired.txt
test ! -s expired.txt    # non-empty =&gt; red build, owner gets the ticket

# where is the flag still referenced?
git grep -n "new-pricing-engine" -- '*.ts' '*.go' '*.py'`,

    sticky: `weights 50/50, range buckets on hash(flagKey + userId) % 100:
  0-49 -&gt; A    50-99 -&gt; B
change to 70/30:
  0-69 -&gt; A    70-99 -&gt; B
  =&gt; users in buckets 50-69 (20% of everyone, 40% of B) silently move B -&gt; A
  =&gt; their experiment data is now polluted; their UI changed mid-session

fixes:
  - only ramp a single "on" percentage (monotonic: 10 -&gt; 25 keeps the first 10 in)
  - for experiments: persist the first assignment (sticky bucketing store) and
    read it before hashing; start a NEW experiment to change weights`,

    failModes: `failure                          what the SDK returns          your job
SDK can't reach service at boot  code default (after timeout)  default = safe/old path; init timeout ~1-3 s
service dies after init          last-known rules (in memory)  alert on stale age; nothing breaks
pod restarts while service down  code default again!           relay proxy / persisted cache / bootstrap file
flag deleted or typo in key      code default, FLAG_NOT_FOUND  hook + metric on reason=ERROR
wrong type (string vs bool)      code default, TYPE_MISMATCH   same; catch in CI with a flag manifest`
  };

  // ======================================================== load-testing-deep
  INFRA.lessons.push({
    id: "load-testing-deep",
    track: "reliability",
    order: 191,
    icon: "🏋️",
    level: 3,
    minutes: 22,
    title: T("Load testing in depth: workload models, realistic traffic, tools and tests that don't lie",
             "בדיקות עומס לעומק: מודלי עומס, traffic ריאלי, כלים ובדיקות שלא משקרות"),
    tldr: T(
      "A load test is only worth the number it can defend. Pick the test type by the question, drive load with an open (arrival-rate) model so a slow system can't quietly slow the test down, feed it real data and real cache behavior, make sure the generator is not the bottleneck, and read the knee, not the average. Then shrink it into a fixed-rate CI gate.",
      "בדיקת עומס שווה רק את המספר שהיא יכולה להגן עליו. בוחרים את סוג הבדיקה לפי השאלה, מייצרים עומס במודל פתוח (arrival rate) כדי שמערכת איטית לא תאט בשקט את הבדיקה עצמה, מאכילים אותה ב-data אמיתי ובהתנהגות cache אמיתית, מוודאים שה-generator הוא לא צוואר הבקבוק, וקוראים את ה-knee ולא את הממוצע. אחר כך מקטינים אותה ל-gate בקצב קבוע ב-CI."
    ),
    intro: {
      en: `<p>The big sale is on Sunday. On Wednesday the team ran a load test at 2,000 RPS, every graph was green, and the report said "passed". On Sunday the site falls over at 1,500 RPS. Nobody lied, and the tool worked. The test simply asked the system a much easier question than the customers did.</p>
<p>This happens a lot, and the reasons are few and well known: a test that slows down together with the server, fifty product IDs that all sit in the cache, or a load generator that ran out of CPU before the target did. By the end you'll be able to choose the right kind of test, check with a short formula whether the load was real, write one in k6 or Locust, and read the results to find the true limit. The basics are in <a href="#/lesson/pr-performance-testing">performance testing and profiling</a>. Here we make the test <strong>tell the truth</strong>.</p>`,
      he: `<p>המבצע הגדול ביום ראשון. ביום רביעי הצוות הריץ בדיקת עומס של 2,000 RPS, כל הגרפים היו ירוקים, ובדוח נכתב "עבר". ביום ראשון האתר נופל ב-1,500 RPS. אף אחד לא שיקר, והכלי עבד. הבדיקה פשוט שאלה את המערכת שאלה הרבה יותר קלה מזו ששאלו הלקוחות.</p>
<p>זה קורה הרבה, והסיבות מעטות ומוכרות: בדיקה שמאטה יחד עם השרת, חמישים מזהי מוצר שכולם יושבים ב-cache, או generator של עומס שנגמר לו ה-CPU לפני שנגמר ליעד. בסוף השיעור תדע לבחור את סוג הבדיקה הנכון, לבדוק עם נוסחה קצרה אם העומס היה אמיתי, לכתוב בדיקה ב-k6 או ב-Locust, ולקרוא את התוצאות כדי למצוא את הגבול האמיתי. הבסיס נמצא בשיעור על <a href="#/lesson/pr-performance-testing">בדיקות ביצועים ו-profiling</a>. כאן נגרום לבדיקה <strong>להגיד את האמת</strong>.</p>`
    },
    analogy: T(
      "Testing a new restaurant by sending 300 friends who each order, wait for the food, eat for 20 minutes, then order again. When the kitchen slows down, your friends politely order less, so the kitchen never drowns. On opening night real guests walk in at 8 pm whatever the kitchen is doing, they all order the same special that isn't prepped, and the host who seated your friends was too busy to seat anyone faster than the kitchen. The test measured your friends' manners, not the kitchen.",
      "בודקים מסעדה חדשה עם 300 חברים: כל אחד מזמין, מחכה לאוכל, אוכל 20 דקות, ורק אז מזמין שוב. כשהמטבח מאט, החברים מנומסים ומזמינים פחות, אז המטבח אף פעם לא טובע. בערב הפתיחה אורחים אמיתיים נכנסים ב-20:00 בלי קשר למה שקורה במטבח, כולם מזמינים את המנה המיוחדת שלא הוכנה מראש, והמארחת שהושיבה את החברים לא הספיקה להושיב אף אחד מהר יותר ממה שהמטבח עבד. הבדיקה מדדה את הנימוס של החברים, לא את המטבח."
    ),
    sections: [
      {
        h: T("Six test types, six different questions", "שישה סוגי בדיקות, שש שאלות שונות"),
        body: T(
          `<p>"Let's run a load test" isn't a plan yet, because there are six kinds of test and each one answers exactly one question. So start with the question. Find yours in the third column, and it will tell you the shape and the length of the run:</p>
<pre>${P.types}</pre>
<p><strong>Smoke</strong> comes first and runs on every script change. A broken login step that returns 401 in 3 ms makes every later number meaningless, and fast. <strong>Load</strong> needs a written target, such as "2,400 RPS of the sale mix, p95 under 250 ms, errors under 0.5%, for 20 minutes". Without one, nobody can say whether the test passed.</p>
<p><strong>Stress</strong> must include the way <em>down</em>. A system that fails at 2x and does not recover when load drops back to 1x is metastable, meaning that it stays stuck in the bad state, and that is the real finding. <strong>Spike</strong> tests everything that is cold: the autoscaler (often 2-4 minutes for new nodes), connection pools, JIT, CDN and cache misses.</p>
<p><strong>Soak</strong> runs for hours, to catch what grows slowly. And <strong>breakpoint</strong> gives you the knee, the point where more load stops giving more throughput. That is the number that capacity planning needs.</p>
<blockquote>💡 Real world: the most common "passed" load test is one that never reached its target rate. Always compare the <em>offered</em> rate (what you asked for) with the <em>achieved</em> rate (what the server saw in its own access logs).</blockquote>
<p>How can a test ask for 2,000 RPS and quietly send fewer? The answer is in how the virtual users behave.</p>`,
          `<p>"בואו נריץ בדיקת עומס" זו עוד לא תוכנית, כי יש שישה סוגי בדיקות, וכל אחד עונה בדיוק על שאלה אחת. לכן מתחילים מהשאלה. מצא את שלך בעמודה השלישית, והיא תגיד לך מה הצורה ומה האורך של הריצה:</p>
<pre>${P.types}</pre>
<p><strong>Smoke</strong> בא ראשון ורץ בכל שינוי בסקריפט. שלב login שבור שמחזיר 401 תוך 3 ms הופך כל מספר שאחריו למהיר ולחסר משמעות. <strong>Load</strong> צריך יעד כתוב, כמו "2,400 RPS בתמהיל של ה-sale, p95 מתחת ל-250 ms, שגיאות מתחת ל-0.5%, למשך 20 דקות". בלי יעד, אף אחד לא יכול להגיד אם הבדיקה עברה.</p>
<p><strong>Stress</strong> חייב לכלול גם את <em>הירידה</em>. מערכת שנופלת כשהעומס כפול, ולא מתאוששת כשהוא חוזר לרגיל, היא metastable, כלומר נשארת תקועה במצב הרע, וזה הממצא האמיתי. <strong>Spike</strong> בודק את כל מה שקר: ה-autoscaler (לרוב 2-4 דקות ל-nodes חדשים), connection pools, JIT, ו-misses ב-CDN וב-cache.</p>
<p><strong>Soak</strong> רץ שעות, כדי לתפוס מה שגדל לאט. ו-<strong>breakpoint</strong> נותן לך את ה-knee, הנקודה שבה עוד עומס כבר לא נותן עוד throughput. זה המספר ש-capacity planning צריך.</p>
<blockquote>💡 מהשטח: בדיקת העומס ה"עוברת" הכי נפוצה היא כזו שבכלל לא הגיעה לקצב היעד. תמיד השווה בין הקצב ה<em>מוצע</em> (מה שביקשת) לקצב ש<em>הושג</em> (מה שהשרת ראה ב-access logs שלו).</blockquote>
<p>איך בדיקה מבקשת 2,000 RPS ושולחת בשקט פחות? התשובה היא באיך שהמשתמשים הווירטואליים מתנהגים.</p>`
        )
      },
      {
        h: T("Closed vs open workload: the math that exposes a lying test", "מודל סגור מול פתוח: החשבון שחושף בדיקה משקרת"),
        body: T(
          `<p>There are two ways to generate load. In a <strong>closed</strong> model, a fixed number of virtual users (VUs) loop: send, wait for the answer, think, repeat. You don't set the throughput, it falls out of a formula. In an <strong>open</strong> model, requests arrive at a rate that you set, no matter how the system is doing. That is how a sale, a push notification or a cron storm behaves.</p>
<p>The difference is small while the server is fast. Follow X, the rate that reaches the server, as the response time R grows:</p>
<pre>${P.closedMath}</pre>
<p>There is the Wednesday test. The closed model starts at almost 2,000 RPS, and when the server slows to one second, the load <em>drops</em> to 1,250. The test backs off by exactly the amount the system slows down, so the queue never forms and p95 stays pretty. In the open model the same slowdown puts 2,000 requests in flight, and that is what Sunday looked like.</p>
<p>This has a name, <strong>coordinated omission</strong>: the requests that would have waited are never sent. It has a measurement side too. A tool that times a request from when it was <em>sent</em>, and not from when it was <em>due</em>, hides the waiting. wrk2 and tools based on HdrHistogram correct for it. The arrival-rate executors in k6 avoid it by scheduling iterations on a clock, and they report <code>dropped_iterations</code> when they couldn't keep up.</p>
<p>The closed model isn't wrong, it just describes different clients. The test is who decides when the next request is sent:</p>
<table>
<tr><th>Use closed when</th><th>Use open when</th></tr>
<tr><td>The client population really is fixed and waits: 400 call-center agents, a fleet of 5,000 devices with backoff, a pool of batch workers</td><td>Clients are independent people or systems: web and mobile users, webhooks, partner APIs, anything driven by a marketing email or a sale</td></tr>
</table>
<blockquote>⚠️ Production tip: long think time is the worst case. With <code>sleep(1.4)</code> per iteration, only a fraction of the VUs are really working at any moment, and adding VUs seems to "fix" capacity. Convert every closed test to an RPS number with <code>X = N / (R + Z)</code> before you believe it.</blockquote>
<p>An open model sends the right number of requests. They also have to be the right requests.</p>`,
          `<p>יש שתי דרכים לייצר עומס. במודל <strong>סגור</strong>, מספר קבוע של משתמשים וירטואליים (VUs) רץ בלולאה: שולח, מחכה לתשובה, חושב, וחוזר חלילה. את ה-throughput לא קובעים, הוא יוצא מנוסחה. במודל <strong>פתוח</strong>, הבקשות מגיעות בקצב שאתה קובע, בלי קשר למצב המערכת. ככה מתנהגים מבצע, push notification או סערת cron.</p>
<p>כל עוד השרת מהיר, ההבדל קטן. עקוב אחרי X, הקצב שמגיע לשרת, כשזמן התגובה R גדל:</p>
<pre>${P.closedMath}</pre>
<p>הנה הבדיקה של יום רביעי. המודל הסגור מתחיל בכמעט 2,000 RPS, וכשהשרת מאט לשנייה אחת, העומס <em>יורד</em> ל-1,250. הבדיקה נסוגה בדיוק בכמה שהמערכת מאטה, ולכן התור אף פעם לא נוצר וה-p95 נשאר יפה. במודל הפתוח אותה האטה שמה 2,000 בקשות באוויר, וככה נראה יום ראשון.</p>
<p>יש לזה שם, <strong>coordinated omission</strong>: הבקשות שהיו צריכות לחכות פשוט לא נשלחות. ויש לזה גם צד של מדידה. כלי שמודד בקשה מרגע ה<em>שליחה</em>, ולא מהרגע שהיא <em>הייתה אמורה</em> לצאת, מסתיר את ההמתנה. wrk2 וכלים שמבוססים על HdrHistogram מתקנים את זה. ב-k6, ה-executors של arrival rate נמנעים מזה כי הם מתזמנים iterations לפי שעון, ומדווחים <code>dropped_iterations</code> כשהם לא עמדו בקצב.</p>
<p>המודל הסגור לא שגוי, הוא פשוט מתאר לקוחות אחרים. המבחן הוא מי מחליט מתי נשלחת הבקשה הבאה:</p>
<table>
<tr><th>מודל סגור מתאים כש...</th><th>מודל פתוח מתאים כש...</th></tr>
<tr><td>אוכלוסיית הלקוחות באמת קבועה ומחכה: 400 נציגי מוקד, צי של 5,000 מכשירים עם backoff, pool של batch workers</td><td>הלקוחות הם אנשים או מערכות בלתי תלויים: משתמשי web ומובייל, webhooks, APIs של שותפים, כל מה שמונע ממייל שיווקי או מ-sale</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: המקרה הגרוע הוא think time ארוך. עם <code>sleep(1.4)</code> בכל iteration, רק חלק קטן מה-VUs באמת עובד בכל רגע, והוספת VUs נראית כאילו היא "מתקנת" את ה-capacity. המר כל בדיקה סגורה למספר RPS עם <code>X = N / (R + Z)</code> לפני שאתה מאמין לה.</blockquote>
<p>מודל פתוח שולח את מספר הבקשות הנכון. הן צריכות להיות גם הבקשות הנכונות.</p>`
        )
      },
      {
        h: T("Realistic traffic: the mix, the data, the cache, and replay", "איך נראה traffic ריאלי: תמהיל, data, cache ו-replay"),
        body: T(
          `<p>A perfect open-model test with fake traffic still lies. Four things make it real:</p>
<ul>
<li><strong>Mix</strong>: take the endpoint ratios from a peak hour of access logs (for example 78% product pages, 12% search, 6% cart, 4% checkout), not from guesses.</li>
<li><strong>Data variety</strong>: real traffic is skewed, with a few hot items and a long tail. Sample 100k-500k real IDs from the logs, so that you keep both. Fifty IDs in a CSV give you a 99% cache hit rate that the sale will never see.</li>
<li><strong>Cache warmth</strong>: decide on purpose. Run once from cold (as after a deploy, a cache flush, or in a new region) and once warm. Bypass the CDN or account for it, or you are load testing Cloudflare.</li>
<li><strong>Session shape</strong>: think time, login frequency, token refresh, payload sizes. In an open model it is the <em>session</em> arrival rate that is open, and the think time lives inside the session.</li>
</ul>
<p>That is a lot of modelling. You can also skip it and use the real thing. <strong>Replay</strong> records real traffic and plays it back, and <strong>shadowing</strong> copies live requests to another version. The sample shows both. Notice the <code>200%</code> in the second step, which doubles the captured rate, and the <code>mirrorPercentage</code> at the end:</p>
<pre>${P.replay}</pre>
<p>With replay you get the true mix, skew and session shape for free. With the Istio mirror, users see only the answers of v1, while v2 receives a copy of 10% of the requests.</p>
<blockquote>⚠️ Production tip: replayed or mirrored writes are real writes. Mirror only idempotent reads, or point the shadow at an isolated stack with its own database, and strip side effects (emails, payments, webhooks). Mirroring also loads shared dependencies: 10% mirrored traffic to v2 is 10% more traffic on the DB that both versions use.</blockquote>
<p>We have a model and we have data. Now let's write the test.</p>`,
          `<p>בדיקה מושלמת במודל פתוח עם traffic מזויף עדיין משקרת. ארבעה דברים הופכים אותה לאמיתית:</p>
<ul>
<li><strong>תמהיל</strong>: לוקחים את היחסים בין ה-endpoints משעת שיא ב-access logs (למשל 78% דפי מוצר, 12% חיפוש, 6% עגלה, 4% checkout), לא מניחושים.</li>
<li><strong>מגוון ב-data</strong>: ה-traffic האמיתי מוטה, עם מעט פריטים חמים וזנב ארוך. דגום 100k-500k מזהים אמיתיים מהלוגים, כדי לשמור על שניהם. חמישים מזהים בקובץ CSV נותנים hit rate של 99% ב-cache, שהמבצע לעולם לא יראה.</li>
<li><strong>חום ה-cache</strong>: מחליטים במודע. מריצים פעם אחת מקר (כמו אחרי deploy, אחרי flush ל-cache או ב-region חדש) ופעם אחת חם. עוקפים את ה-CDN או מביאים אותו בחשבון, אחרת אתה בודק את Cloudflare ולא את המערכת שלך.</li>
<li><strong>צורת ה-session</strong>: משך ה-think time, תדירות login, רענון tokens, גודל payloads. במודל פתוח, קצב ההגעה של ה-<em>sessions</em> הוא הפתוח, וה-think time חי בתוך ה-session.</li>
</ul>
<p>זה הרבה מידול. אפשר גם לדלג עליו ולהשתמש בדבר האמיתי. <strong>Replay</strong> מקליט traffic אמיתי ומנגן אותו שוב, ו-<strong>shadowing</strong> מעתיק בקשות חיות לגרסה אחרת. הדוגמה מראה את שניהם. שים לב ל-<code>200%</code> בשלב השני, שמכפיל את הקצב שהוקלט, ול-<code>mirrorPercentage</code> בסוף:</p>
<pre>${P.replay}</pre>
<p>עם replay מקבלים בחינם את התמהיל, ההטיה וצורת ה-session האמיתיים. עם ה-mirror של Istio, המשתמשים רואים רק את התשובות של v1, ו-v2 מקבלת עותק של 10% מהבקשות.</p>
<blockquote>⚠️ טיפ לפרודקשן: כתיבות שעוברות replay או mirror הן כתיבות אמיתיות. עשה mirror רק לקריאות idempotent, או כוון את ה-shadow ל-stack מבודד עם DB משלו, והורד side effects (מיילים, תשלומים, webhooks). גם mirroring מוסיף עומס על תלויות משותפות: 10% traffic שמשוכפל ל-v2 הם עוד 10% traffic על ה-DB ששתי הגרסאות משתמשות בו.</blockquote>
<p>יש לנו מודל ויש לנו data. עכשיו נכתוב את הבדיקה.</p>`
        )
      },
      {
        h: T("A production-grade k6 script, and the Locust equivalent", "סקריפט k6 ברמת פרודקשן, והמקבילה ב-Locust"),
        body: T(
          `<p>This is a k6 script for the sale. It looks long, but it has only two parts: <code>options</code> describes the load and the pass conditions, and the two functions at the bottom say what one user does. Browsing and checkout are separate scenarios, each with its own rate. Before you read the explanation, try to find where the load itself is set:</p>
<pre>${P.k6}</pre>
<p>The load is <code>rate</code> (and <code>target</code> in the stages). <code>preAllocatedVUs</code> and <code>maxVUs</code> are only a pool of workers that k6 draws from to keep that rate. The stages climb to 2,400, hold, and come back down, so the run also answers the recovery question from the first section.</p>
<p>The <code>thresholds</code> block turns the run into pass or fail. A threshold on <code>dropped_iterations</code> makes "the generator fell behind" a failed run instead of a footnote. <code>abortOnFail</code> with <code>delayAbortEval</code> stops a run that is clearly hurting the target. And each request carries a fixed <code>name</code> tag, so that 200k URLs don't become 200k metric series.</p>
<p>If your team lives in Python, Locust is pleasant for complex user journeys. It is also fundamentally <strong>closed</strong>: each user waits for its response. In this version of the same test, look for the setting that takes the place of <code>rate</code>:</p>
<pre>${P.locust}</pre>
<p>There isn't one. You set the number of users (<code>-u 3000</code>) and their think time, and the throughput is whatever comes out of the formula.</p>
<blockquote>💡 Real world: Locust's <code>constant_throughput(1)</code> paces each user to one task per second, but only while responses are faster than the pacing. Once the system slows past that, throughput drops as in any closed model. If the question is "what happens at 2,400 RPS no matter what", use an open-model tool, or give Locust far more users than you need and watch the achieved rate.</blockquote>
<p>These two aren't the only choices, and one machine may not be enough to run them.</p>`,
          `<p>זה סקריפט k6 למבצע. הוא נראה ארוך, אבל יש בו רק שני חלקים: <code>options</code> מתאר את העומס ואת תנאי המעבר, ושתי הפונקציות בתחתית אומרות מה עושה משתמש אחד. הגלישה וה-checkout הם scenarios נפרדים, לכל אחד קצב משלו. לפני שתקרא את ההסבר, נסה למצוא איפה נקבע העומס עצמו:</p>
<pre>${P.k6}</pre>
<p>העומס הוא <code>rate</code> (ובתוך ה-stages, <code>target</code>). <code>preAllocatedVUs</code> ו-<code>maxVUs</code> הם רק pool של עובדים ש-k6 לוקח ממנו כדי לשמור על הקצב הזה. ה-stages עולים ל-2,400, מחזיקים ויורדים חזרה, ולכן הריצה עונה גם על שאלת ההתאוששות מהסעיף הראשון.</p>
<p>הבלוק של <code>thresholds</code> הופך את הריצה לעבר או נכשל. הגדרת threshold על <code>dropped_iterations</code> הופכת את "ה-generator נשאר מאחור" לריצה שנכשלה, במקום להערת שוליים. <code>abortOnFail</code> יחד עם <code>delayAbortEval</code> עוצר ריצה שבבירור פוגעת ביעד. וכל בקשה נושאת tag קבוע של <code>name</code>, כדי ש-200k כתובות לא יהפכו ל-200k סדרות של מטריקות.</p>
<p>אם הצוות שלך חי ב-Python, אז Locust נוח למסעות משתמש מורכבים. הוא גם מודל <strong>סגור</strong> מיסודו: כל משתמש מחכה לתשובה שלו. בגרסה הזו של אותה בדיקה, חפש את ההגדרה שמחליפה את <code>rate</code>:</p>
<pre>${P.locust}</pre>
<p>אין כזו. קובעים את מספר המשתמשים (<code>-u 3000</code>) ואת ה-think time שלהם, וה-throughput הוא מה שיוצא מהנוסחה.</p>
<blockquote>💡 מהשטח: ב-Locust, <code>constant_throughput(1)</code> מקצב כל משתמש למשימה אחת בשנייה, אבל רק כל עוד התשובות מהירות מהקצב הזה. ברגע שהמערכת מאטה מעבר לזה, ה-throughput יורד כמו בכל מודל סגור. אם השאלה היא "מה קורה ב-2,400 RPS לא משנה מה", השתמש בכלי עם מודל פתוח, או תן ל-Locust הרבה יותר משתמשים ממה שצריך ועקוב אחרי הקצב שהושג.</blockquote>
<p>השניים האלה הם לא האפשרויות היחידות, וייתכן שמכונה אחת לא תספיק כדי להריץ אותם.</p>`
        )
      },
      {
        h: T("Tools compared, running distributed, and a saturated generator", "השוואת כלים, הרצה מבוזרת ו-generator רווי"),
        body: T(
          `<p>When you compare tools, the scripting language is what people argue about, but the "Load model" column matters more. It decides whether the tool can ask your question at all:</p>
<table>
<tr><th>Tool</th><th>Scripts in</th><th>Load model</th><th>Distributed</th><th>Good for</th></tr>
<tr><td>k6</td><td>JavaScript (Go engine)</td><td>both: VU executors and arrival-rate executors</td><td>k6 operator on Kubernetes; Grafana Cloud k6</td><td>CI gates, thresholds as code, API tests</td></tr>
<tr><td>Locust</td><td>Python</td><td>closed (users + wait_time)</td><td>built in: master + workers</td><td>complex Python-heavy journeys</td></tr>
<tr><td>Gatling</td><td>Java, Kotlin, Scala, JS/TS</td><td>both: open (<code>constantUsersPerSec</code>) and closed injection</td><td>Gatling Enterprise</td><td>JVM shops, very efficient generators, rich HTML reports</td></tr>
<tr><td>JMeter</td><td>GUI / XML test plans</td><td>closed thread groups; open model thread group since 5.5</td><td>remote engines; many hosted services run it</td><td>protocols beyond HTTP (JDBC, JMS, LDAP), legacy plans</td></tr>
<tr><td>Artillery</td><td>YAML + JS</td><td>open (<code>arrivalRate</code> phases)</td><td>runs on AWS Lambda / Fargate</td><td>quick scenario tests, Playwright browser load</td></tr>
<tr><td>vegeta, wrk2</td><td>CLI</td><td>open, constant rate; corrected latency</td><td>run many copies</td><td>one endpoint, exact rate, honest percentiles</td></tr>
<tr><td>Hosted</td><td>varies</td><td>tool's own</td><td>managed</td><td>Grafana Cloud k6, Azure Load Testing (JMeter and Locust), Distributed Load Testing on AWS (a solution you deploy), Gatling Enterprise, BlazeMeter</td></tr>
</table>
<p>For a large test you need several machines that act as one. In k6 this is done by an operator on Kubernetes, and in Locust by a master with workers. Look at <code>parallelism</code> in the first sample and at <code>--expect-workers</code> in the second:</p>
<pre>${P.dist}</pre>
<p>With k6, the arrival rate in the script is the total, and the operator splits it between the six runner Pods. With Locust, the master waits until all eight workers have joined before it starts, so the run doesn't begin with half the load.</p>
<p>Now the third reason from the opening. <strong>Check the generator before you trust the target's numbers.</strong> A generator that is out of CPU sends late, measures its own scheduling delay as latency, and caps the rate. Run these on it <em>during</em> the test:</p>
<pre>${P.genCheck}</pre>
<p>The last lines deserve attention. A source IP has 28,232 ports toward one destination, and without keep-alive each closed connection holds its port for 60 seconds. That is about 470 new connections per second, and then errors that look like a server problem and come from the generator.</p>
<blockquote>⚠️ Production tip: keep generators below about 70% CPU. Put them in the same region as the target, or measure the cross-region RTT and subtract it in your head. Use keep-alive, unless connection setup is what you are testing. And spread the load across several source IPs when the target is a single VIP.</blockquote>
<p>The load is real and the generator is healthy. What do the results say?</p>`,
          `<p>כשמשווים כלים, מתווכחים בדרך כלל על שפת הסקריפטים, אבל העמודה של מודל העומס חשובה יותר. היא קובעת אם הכלי בכלל מסוגל לשאול את השאלה שלך:</p>
<table>
<tr><th>כלי</th><th>כותבים ב-</th><th>מודל עומס</th><th>הרצה מבוזרת</th><th>טוב ל-</th></tr>
<tr><td>k6</td><td>JavaScript (מנוע Go)</td><td>שניהם: executors של VUs ושל arrival rate</td><td>ה-operator של k6 על Kubernetes, או ב-Grafana Cloud k6</td><td>בדיקות API, הגדרת thresholds כקוד, וחסימה ב-CI</td></tr>
<tr><td>Locust</td><td>Python</td><td>סגור (users עם wait_time)</td><td>מובנה: master ו-workers</td><td>מסעות משתמש מורכבים עם הרבה Python</td></tr>
<tr><td>Gatling</td><td>Java, Kotlin, Scala, JS/TS</td><td>שניהם: injection פתוח עם <code>constantUsersPerSec</code>, וגם סגור</td><td>Gatling Enterprise</td><td>צוותי JVM, generators יעילים מאוד, דוחות HTML עשירים</td></tr>
<tr><td>JMeter</td><td>קבצי XML של test plans, או דרך ה-GUI</td><td>סגור ב-thread groups רגילים. מגרסה 5.5 יש גם thread group למודל פתוח</td><td>remote engines, ורוב השירותים המנוהלים מריצים אותו</td><td>פרוטוקולים מעבר ל-HTTP (JDBC, JMS, LDAP), תוכניות ותיקות</td></tr>
<tr><td>Artillery</td><td>YAML ו-JS</td><td>פתוח, עם phases של <code>arrivalRate</code></td><td>רץ על AWS Lambda או Fargate</td><td>בדיקות scenario מהירות, עומס דפדפן עם Playwright</td></tr>
<tr><td>vegeta, wrk2</td><td>CLI</td><td>פתוח, קצב קבוע; latency מתוקן</td><td>מריצים הרבה עותקים</td><td>endpoint אחד, קצב מדויק, percentiles כנים</td></tr>
<tr><td>מנוהל</td><td>משתנה</td><td>לפי הכלי</td><td>מנוהל</td><td>Grafana Cloud k6<br>Azure Load Testing, שמריץ JMeter ו-Locust<br>Distributed Load Testing on AWS, פתרון שאתה פורס<br>Gatling Enterprise<br>BlazeMeter</td></tr>
</table>
<p>לבדיקה גדולה צריך כמה מכונות שפועלות כאחת. ב-k6 עושה את זה operator על Kubernetes, וב-Locust יש master עם workers. הסתכל על <code>parallelism</code> בדוגמה הראשונה ועל <code>--expect-workers</code> בשנייה:</p>
<pre>${P.dist}</pre>
<p>ב-k6, ה-arrival rate שבסקריפט הוא הסך הכולל, וה-operator מחלק אותו בין ששת ה-Pods של ה-runners. ב-Locust, ה-master מחכה שכל שמונת ה-workers יצטרפו לפני שהוא מתחיל, כדי שהריצה לא תתחיל בחצי עומס.</p>
<p>עכשיו הסיבה השלישית מהפתיחה. <strong>בודקים את ה-generator לפני שמאמינים למספרים של היעד.</strong> כשנגמר ל-generator ה-CPU, הוא שולח באיחור, מודד את עיכוב התזמון של עצמו כ-latency, ומגביל את הקצב. הרץ עליו את אלה <em>בזמן</em> הבדיקה:</p>
<pre>${P.genCheck}</pre>
<p>השורות האחרונות ראויות לתשומת לב. לכתובת IP אחת יש 28,232 ports מול יעד אחד, ובלי keep-alive כל חיבור שנסגר מחזיק את ה-port שלו 60 שניות. יוצא בערך 470 חיבורים חדשים בשנייה, ואחר כך שגיאות שנראות כמו בעיה בשרת ומגיעות מה-generator.</p>
<blockquote>⚠️ טיפ לפרודקשן: השאר את ה-generators מתחת לבערך 70% CPU. שים אותם באותו region כמו היעד, או מדוד את ה-RTT בין ה-regions והורד אותו בראש. השתמש ב-keep-alive, אלא אם הקמת חיבורים היא בדיוק מה שאתה בודק. ופזר את העומס על כמה כתובות IP מקור כשהיעד הוא VIP יחיד.</blockquote>
<p>העומס אמיתי וה-generator בריא. מה התוצאות אומרות?</p>`
        )
      },
      {
        h: T("Reading the results, guarding CI, and testing in production safely", "לקרוא את התוצאות, לשמור על ה-CI ולבדוק בפרודקשן בבטחה"),
        body: T(
          `<p>Read a breakpoint run as a table: the load you offered against what happened, next to the system's own metrics. In this one, find the first row where the two left columns stop matching:</p>
<pre>${P.knee}</pre>
<p>That row, at 1,800, is <strong>the knee</strong>: the achieved rate stops following the offered rate, and p99 bends upward. Capacity is the last row that still met the SLO, minus some headroom. At 2,100 the throughput even falls, because timeouts and retries waste the work.</p>
<p>What stopped it? Go over each resource (CPU, memory, DB pool, thread pool, disk, NIC) and check <strong>USE</strong>: Utilization, Saturation (a queue or a wait) and Errors. CPU at 71% says "fine". A DB pool wait of 180 ms says "this is it".</p>
<p>Before you publish the number, do one <strong>sanity check with Little's law</strong>: in-flight = throughput × latency. If the server shows 900 concurrent requests while the tool reports 1,500 RPS at 55 ms (82 in flight), the tool is not measuring what the server experiences.</p>
<p>A full run like this is too slow and noisy for every pull request. <strong>In CI</strong>, use a small fixed-rate test on an environment that has the same size every time, and compare it with a baseline:</p>
<pre>${P.ci}</pre>
<p>The important line is the last one. If the baseline updated itself, each small regression would become the new normal. (The k6 docs now recommend <code>handleSummary()</code> over <code>--summary-export</code>. The idea is the same.)</p>
<p><strong>Production</strong> is the only environment with real data, real caches and real neighbours, so some teams test there too, behind guard rails:</p>
<ul>
<li>a <em>synthetic tenant</em>, whose requests carry a header like <code>X-Synthetic</code> and are excluded from billing, analytics and emails;</li>
<li>a hard rate cap at the gateway, a slow ramp, and thresholds tied to the prod SLO with <code>abortOnFail</code>;</li>
<li>a <strong>kill switch</strong>, a flag that drops all synthetic traffic at the edge in seconds;</li>
<li>off-peak timing, with on-call told in advance.</li>
</ul>
<blockquote>💡 Real world: teams that load test in production usually run it first against one cell or region drained of most real users, so a mistake costs one cell, not the company.</blockquote>
<p>Back to the sale. The report that said "passed" would have looked different after three questions: did the load keep coming when the server slowed down, did the data look like real customers, and was the generator itself healthy? Remember it as one sentence: a test that slows down with the system is a polite friend, not a customer. You can practice this failure in the on-call scenario <a href="#/oncall/load-test-lies-closed-model">the load test that lied</a>, then turn the knee into a plan with <a href="#/lesson/rel-capacity-planning">capacity planning</a>, and see why systems get stuck after overload in <a href="#/lesson/staff-overload-metastable">overload and metastable failures</a>.</p>`,
          `<p>קוראים ריצת breakpoint כטבלה: העומס שהצעת מול מה שקרה, ליד המטריקות של המערכת עצמה. בטבלה הזו, מצא את השורה הראשונה שבה שתי העמודות השמאליות מפסיקות להתאים:</p>
<pre>${P.knee}</pre>
<p>השורה הזו, ב-1,800, היא <strong>ה-knee</strong>: הקצב שהושג מפסיק לעקוב אחרי הקצב המוצע, וה-p99 מתעקם למעלה. ה-capacity היא השורה האחרונה שעוד עמדה ב-SLO, פחות headroom. ב-2,100 ה-throughput אפילו יורד, כי timeouts ו-retries מבזבזים את העבודה.</p>
<p>מה עצר אותה? עבור על כל משאב (CPU, זיכרון, DB pool, thread pool, דיסק, NIC) ובדוק <strong>USE</strong>: Utilization, Saturation (תור או המתנה) ו-Errors. CPU של 71% אומר "בסדר". המתנה של 180 ms ל-DB pool אומרת "זה הוא".</p>
<p>לפני שמפרסמים את המספר, עושים <strong>בדיקת שפיות אחת עם Little's law</strong>: מספר הבקשות באוויר הוא throughput כפול latency. אם השרת מראה 900 בקשות במקביל, והכלי מדווח על 1,500 RPS ב-55 ms (כלומר 82 באוויר), הכלי לא מודד את מה שהשרת חווה.</p>
<p>ריצה מלאה כזו איטית ורועשת מדי לכל pull request. <strong>ב-CI</strong> משתמשים בבדיקה קטנה בקצב קבוע, על סביבה באותו גודל בכל פעם, ומשווים ל-baseline:</p>
<pre>${P.ci}</pre>
<p>השורה החשובה היא האחרונה. אם ה-baseline היה מתעדכן לבד, כל רגרסיה קטנה הייתה הופכת לנורמה החדשה. (התיעוד של k6 ממליץ היום על <code>handleSummary()</code> במקום <code>--summary-export</code>. הרעיון זהה.)</p>
<p><strong>פרודקשן</strong> היא הסביבה היחידה עם data אמיתי, caches אמיתיים ושכנים אמיתיים, ולכן יש צוותים שבודקים גם בה, מאחורי מעקות:</p>
<ul>
<li>יש <em>tenant סינתטי</em>, שהבקשות שלו נושאות header כמו <code>X-Synthetic</code> ולא נכנסות לחיוב, ל-analytics ולמיילים.</li>
<li>יש תקרת קצב קשיחה ב-gateway, עלייה איטית, ו-thresholds שמחוברים ל-SLO של פרודקשן עם <code>abortOnFail</code>.</li>
<li>יש <strong>kill switch</strong>, כלומר flag שמפיל את כל ה-traffic הסינתטי ב-edge תוך שניות.</li>
<li>מריצים מחוץ לשעות השיא, ומעדכנים מראש את ה-on-call.</li>
</ul>
<blockquote>💡 מהשטח: צוותים שבודקים עומס בפרודקשן מריצים את זה בדרך כלל קודם על cell או region אחד שרוקן מרוב המשתמשים האמיתיים, כך שטעות עולה cell אחד ולא את כל החברה.</blockquote>
<p>נחזור למבצע. הדוח שבו נכתב "עבר" היה נראה אחרת אחרי שלוש שאלות: האם העומס המשיך להגיע כשהשרת האט, האם ה-data נראה כמו לקוחות אמיתיים, והאם ה-generator עצמו היה בריא? המשפט לזכור: בדיקה שמאטה יחד עם המערכת היא חבר מנומס, לא לקוח. אפשר לתרגל את התקלה הזו בתרחיש ה-on-call על <a href="#/oncall/load-test-lies-closed-model">בדיקת העומס ששיקרה</a>. אחר כך הפוך את ה-knee לתוכנית בשיעור על <a href="#/lesson/rel-capacity-planning">תכנון קיבולת</a>, וראה למה מערכות נתקעות אחרי עומס יתר בשיעור על <a href="#/lesson/staff-overload-metastable">metastable failures</a>.</p>`
        )
      }
    ],
    diagram: `achieved
RPS  ^
     |                     knee
1600 |                  ____*_____  closed-model test never gets here:
     |               __/          \\__  it backs off as R grows
1200 |            __/                 \\  goodput falls
     |         __/                       (timeouts, retries)
 800 |      __/
     |   __/        open model: offered rate keeps coming
 400 |__/
     +----+----+----+----+----+----+----> offered RPS
         400  800 1200 1600 2000 2400

generator --(arrival rate, real IDs, cold+warm)--> LB --> app --> cache --> DB
   ^ watch CPU/NIC/ports here        watch USE here: CPU, pools, queues, errors`,
    handsOn: [
      { cmd: "k6 run --summary-trend-stats=\"p(50),p(95),p(99),max\" -e BASE=https://staging.shop.internal sale.js",
        what: T("Run the two-scenario open-model test; check achieved vs offered rate, dropped_iterations and the per-scenario thresholds in the summary.",
                "מריץ את בדיקת המודל הפתוח עם שני ה-scenarios. בדוק בסיכום את הקצב שהושג מול המוצע, את dropped_iterations ואת ה-thresholds של כל scenario.") },
      { cmd: "echo \"GET https://staging.shop.internal/api/products/42\" | vegeta attack -rate=500/s -duration=60s | vegeta report -type=\"hist[0,50ms,100ms,250ms,500ms,1s]\"",
        what: T("A constant-rate open-model attack on one endpoint with a latency histogram; raise the rate in steps to find the knee.",
                "התקפה בקצב קבוע במודל פתוח על endpoint אחד, עם histogram של latency. תעלה את הקצב בשלבים כדי למצוא את ה-knee.") },
      { cmd: "wrk -t4 -c200 -d60s -R2000 --latency https://staging.shop.internal/api/health",
        what: T("wrk2 (the fork that adds -R): a fixed 2,000 RPS with latency corrected for coordinated omission; compare it to plain wrk without -R.",
                "wrk2 (ה-fork שמוסיף את -R): קצב קבוע של 2,000 RPS עם latency שמתוקן ל-coordinated omission. תשווה לתוצאה של wrk רגיל בלי -R.") },
      { cmd: "mpstat 5 & ss -s; sysctl net.ipv4.ip_local_port_range",
        what: T("Run on the generator during a test: CPU idle, TCP state counts and the ephemeral port range tell you whether the generator is the bottleneck.",
                "מריצים על ה-generator בזמן בדיקה: ה-CPU הפנוי, ספירת מצבי TCP וטווח ה-ephemeral ports אומרים לך אם ה-generator הוא צוואר הבקבוק.") },
      { cmd: "kubectl apply -f testrun.yaml && kubectl get testrun sale-load -w",
        what: T("Start a distributed k6 run through the k6 operator and watch its stage; then kubectl top pods on the runner Pods to confirm they are not CPU-bound.",
                "מפעיל ריצה מבוזרת של k6 דרך ה-operator של k6 ועוקב אחרי השלב שלה. אחר כך kubectl top pods על ה-Pods של ה-runners, כדי לוודא שהם לא חסומים על CPU.") }
    ],
    mnemonic: T(
      "Open the tap, vary the data, cool the generator, find the knee. A test that slows down with the system is a polite friend, not a customer.",
      "לפתוח את הברז, לגוון את ה-data, לצנן את ה-generator, למצוא את ה-knee. בדיקה שמאטה יחד עם המערכת היא חבר מנומס, לא לקוח."
    ),
    pitfalls: [
      T("Closed model with long think time: throughput is N / (R + Z), so it collapses as soon as R grows and hides the overload you wanted to see. Use arrival-rate executors for independent users.",
        "מודל סגור עם think time ארוך: ה-throughput הוא N / (R + Z), אז הוא קורס ברגע ש-R גדל ומסתיר את העומס שרצית לראות. למשתמשים בלתי תלויים תשתמש ב-executors של arrival rate."),
      T("A handful of repeated IDs: the cache hit rate climbs to 99% and the database is never touched. Sample hundreds of thousands of real IDs with the production skew, and run a cold-cache pass.",
        "קומץ מזהים שחוזרים על עצמם: ה-hit rate ב-cache מטפס ל-99% וה-DB בכלל לא נוגע. תדגום מאות אלפי מזהים אמיתיים עם ההטיה של פרודקשן, ותריץ גם סבב עם cache קר."),
      T("A saturated generator: one VM at 97% CPU caps the rate and adds its own scheduling delay to latency. Watch generator CPU, NIC and ephemeral ports, and scale out with the k6 operator or Locust workers.",
        "ה-generator רווי: VM אחד ב-97% CPU מגביל את הקצב ומוסיף ל-latency את עיכוב התזמון שלו. תעקוב אחרי CPU, NIC ו-ephemeral ports של ה-generator, ותגדיל לרוחב עם ה-operator של k6 או עם workers של Locust."),
      T("Stopping at the peak: a stress test without the ramp back down never shows that the system stays broken at normal load (metastable failure).",
        "לעצור בשיא: בדיקת stress בלי ירידה חזרה לא תראה אף פעם שהמערכת נשארת שבורה גם בעומס רגיל (metastable failure).")
    ],
    interview: [
      { q: T("A load test passed at 2,000 RPS but production fell over at 1,500. How do you find out why the test lied?",
             "בדיקת עומס עברה ב-2,000 RPS אבל פרודקשן נפל ב-1,500. איך אתה מברר למה הבדיקה שיקרה?"),
        a: T("Compare the test to production on four axes. Workload model: was it closed VUs with think time, so throughput fell when latency rose? Recompute X = N / (R + Z). Data: how many distinct IDs, and what was the cache hit rate in the test vs prod? Generator: CPU, NIC and dropped_iterations during the run. Environment: data volume, instance sizes, dependencies stubbed out. Then rerun with an open model, sampled prod IDs, a cold-cache pass and enough generators, and check achieved vs offered rate on the server side.",
               "משווים את הבדיקה לפרודקשן בארבעה צירים. מודל עומס: האם זה היה VUs סגורים עם think time, כך שה-throughput ירד כשה-latency עלה? מחשבים מחדש X = N / (R + Z). ה-data: כמה מזהים שונים היו, ומה היה ה-hit rate ב-cache בבדיקה מול פרודקשן? ה-generator: לבדוק CPU, NIC ו-dropped_iterations בזמן הריצה. סביבה: נפח data, גודל instances, תלויות שהוחלפו ב-stub. אחר כך מריצים שוב עם מודל פתוח, מזהים שנדגמו מפרודקשן, סבב עם cache קר ומספיק generators, ובודקים בצד השרת את הקצב שהושג מול המוצע.") },
      { q: T("What is coordinated omission, on both the load side and the measurement side?",
             "מה זה coordinated omission, גם בצד העומס וגם בצד המדידה?"),
        a: T("Load side: a closed generator waits for each response, so when the system stalls it sends fewer requests and the queue never forms. Measurement side: if latency is timed from when a request was actually sent rather than when it was scheduled, the time spent waiting to be sent disappears from the percentiles. Fix with open-model, clock-scheduled load (k6 arrival-rate, wrk2 -R, vegeta) and latency recorded against the intended send time (HdrHistogram correction).",
               "בצד העומס: generator סגור מחכה לכל תשובה, אז כשהמערכת נתקעת הוא שולח פחות בקשות והתור אף פעם לא נוצר. בצד המדידה: אם מודדים latency מהרגע שבו הבקשה באמת נשלחה, ולא מהרגע שבו היא תוזמנה, הזמן שחיכתה לשליחה נעלם מה-percentiles. הפתרון: עומס במודל פתוח שמתוזמן לפי שעון (arrival rate ב-k6, wrk2 עם -R, vegeta), ו-latency שנמדד מול זמן השליחה המתוכנן (התיקון של HdrHistogram).") },
      { q: T("How would you run load tests against production without causing an incident?",
             "איך היית מריץ בדיקות עומס מול פרודקשן בלי לגרום ל-incident?"),
        a: T("Synthetic tenant with a marker header excluded from billing and analytics and with side effects stubbed; rate cap at the gateway; one cell or region first; slow ramp with thresholds tied to the prod SLO and abortOnFail; a kill switch flag that drops synthetic traffic at the edge; off-peak window; on-call informed; and a clear abort owner watching dashboards.",
               "מקימים tenant סינתטי עם header מסמן, שלא נכנס לחיוב ול-analytics ושה-side effects שלו מנוטרלים; תקרת קצב ב-gateway; cell או region אחד קודם; ramp איטי עם thresholds שמחוברים ל-SLO של פרודקשן ו-abortOnFail; וגם flag של kill switch שמפיל traffic סינתטי ב-edge; חלון מחוץ לשעות השיא; on-call מעודכן; ובעלים ברור לעצירה שצופה ב-dashboards.") }
    ],
    quiz: [
      { q: T("A closed test runs 3,000 VUs with 1.4 s think time. Response time grows from 0.12 s to 1.0 s. What happens to the load it sends?",
             "בדיקה סגורה מריצה 3,000 VUs עם think time של 1.4 שניות. זמן התגובה עולה מ-0.12 ל-1.0 שניות. מה קורה לעומס שהיא שולחת?"),
        options: [T("It stays at about 1,974 RPS", "הוא נשאר בערך 1,974 RPS"),
                  T("It rises, because VUs retry", "הוא עולה, כי ה-VUs עושים retry"),
                  T("It falls to about 1,250 RPS, hiding the overload", "הוא יורד לבערך 1,250 RPS ומסתיר את העומס"),
                  T("It falls to zero", "הוא יורד לאפס")],
        answer: 2,
        explain: T("X = N / (R + Z) = 3000 / 2.4 = 1,250. The test backs off exactly when the system struggles.",
                   "X = N / (R + Z) = 3000 / 2.4 = 1,250. הבדיקה נסוגה בדיוק כשהמערכת מתקשה.") },
      { q: T("Your k6 arrival-rate run reports dropped_iterations = 41,000. What does it mean?",
             "ריצת arrival rate ב-k6 מדווחת dropped_iterations = 41,000. מה זה אומר?"),
        options: [T("k6 could not start iterations on schedule (not enough VUs or a saturated generator), so the offered rate was not delivered", "k6 לא הצליח להתחיל iterations בזמן (אין מספיק VUs או generator רווי), כך שהקצב המוצע לא סופק"),
                  T("The server rejected 41,000 requests with 5xx", "השרת דחה 41,000 בקשות עם 5xx"),
                  T("41,000 checks failed", "41,000 checks נכשלו"),
                  T("The network dropped 41,000 packets", "הרשת הפילה 41,000 packets")],
        answer: 0,
        explain: T("Dropped iterations are load you asked for but never sent. Raise maxVUs, add generators, and make it a threshold.",
                   "ה-dropped iterations הם עומס שביקשת ולא נשלח. תעלה את maxVUs, תוסיף generators, ותהפוך את זה ל-threshold.") },
      { q: T("Which change most improves the realism of a test that hits /api/products/{id} with 50 IDs from a CSV?",
             "איזה שינוי הכי משפר את הריאליות של בדיקה שפונה ל-/api/products/{id} עם 50 מזהים מקובץ CSV?"),
        options: [T("Doubling the VU count", "להכפיל את מספר ה-VUs"),
                  T("Running for 4 hours instead of 30 minutes", "להריץ 4 שעות במקום 30 דקות"),
                  T("Switching from JSON to protobuf", "לעבור מ-JSON ל-protobuf"),
                  T("Sampling ~200k real IDs from prod logs with their skew, plus a cold-cache pass", "לדגום כ-200k מזהים אמיתיים מלוגים של פרודקשן עם ההטיה שלהם, ולהוסיף סבב עם cache קר")],
        answer: 3,
        explain: T("Fifty IDs means near-100% cache hits; production's long tail goes to the database.",
                   "חמישים מזהים זה כמעט 100% hits ב-cache. הזנב הארוך של פרודקשן הולך ל-DB.") },
      { q: T("During a test, the generator VM shows 3% idle CPU and the server shows 45% CPU with flat latency. What do you conclude?",
             "בזמן בדיקה, ל-VM של ה-generator יש 3% CPU פנוי, ולשרת יש 45% CPU עם latency יציב. מה המסקנה?"),
        options: [T("The server has 55% headroom, so capacity is double", "לשרת יש 55% headroom, אז ה-capacity כפולה"),
                  T("The generator is the bottleneck; the results say nothing about the server's limit", "ה-generator הוא צוואר הבקבוק, והתוצאות לא אומרות כלום על הגבול של השרת"),
                  T("The test is valid because the server is healthy", "הבדיקה תקפה כי השרת בריא"),
                  T("Reduce the server's CPU limit to match", "להוריד את מגבלת ה-CPU של השרת כדי שיתאים")],
        answer: 1,
        explain: T("A saturated generator caps the rate and adds its own delay. Scale out generators and keep them under ~70% CPU.",
                   "ה-generator הרווי מגביל את הקצב ומוסיף עיכוב משלו. תגדיל לרוחב את ה-generators ותשאיר אותם מתחת לבערך 70% CPU.") }
    ],
    related: ["pr-performance-testing", "rel-capacity-planning", "perf-throughput-capacity-latency", "staff-overload-metastable", "staff-queueing-tail-latency", "top-infra-capacity-planning", "regression-prevention"]
  });

  // ================================================== feature-flags-operations
  INFRA.lessons.push({
    id: "feature-flags-operations",
    track: "architecture",
    order: 102,
    icon: "🎛️",
    level: 3,
    minutes: 20,
    title: T("Running feature flags in production: OpenFeature, vendors, debt, safe defaults and audit",
             "להפעיל feature flags בפרודקשן: OpenFeature, ספקים, חוב, defaults בטוחים ו-audit"),
    tldr: T(
      "Code against OpenFeature so the vendor is a swappable provider, evaluate locally with streaming so the flag service is never on the request path, give every flag a type, owner and expiry that CI enforces, keep rollouts sticky, make the code default the safe state, and treat a flag flip like a deploy: reviewed, audited and visible in the incident timeline.",
      "כותבים מול OpenFeature כדי שהספק יהיה provider שאפשר להחליף, עושים evaluation מקומי עם streaming כדי ששירות ה-flags לעולם לא יהיה במסלול של הבקשה, נותנים לכל flag סוג, בעלים ותאריך תפוגה ש-CI אוכף, שומרים על rollouts יציבים למשתמש, קובעים שה-default בקוד הוא המצב הבטוח, ומתייחסים להפיכת flag כמו ל-deploy: עם review, עם audit, וגלוי ב-timeline של ה-incident."
    ),
    intro: {
      en: `<p>It's Tuesday noon, and the new pricing engine is live for 10% of the customers behind a feature flag. Then the flag vendor has an outage. Pods that are already running keep working. Pods that start now can't reach the service, fall back to the value written in the code, and the same customer sees two different prices on two refreshes. Someone asks who owns this flag. Nobody knows, and there are 340 others like it.</p>
<p>Adding a flag takes a minute. Running hundreds of them for years is an engineering job of its own. By the end you'll be able to put a standard API in front of any vendor, choose where flags are evaluated, clean up old flags automatically, decide what happens when the flag service is down, and treat a flag flip as the production change that it is. The concepts (release vs deploy, flag types, local evaluation) are in <a href="#/lesson/arch-feature-flags">feature flags and progressive delivery</a>.</p>`,
      he: `<p>יום שלישי בצהריים, ומנוע התמחור החדש חי אצל 10% מהלקוחות מאחורי feature flag. ואז לספק ה-flags יש תקלה. Pods שכבר רצים ממשיכים לעבוד. Pods שעולים עכשיו לא מגיעים לשירות, חוזרים לערך שכתוב בקוד, ואותו לקוח רואה שני מחירים שונים בשני רענונים. מישהו שואל מי הבעלים של ה-flag הזה. אף אחד לא יודע, ויש עוד 340 כאלה.</p>
<p>להוסיף flag לוקח דקה. להפעיל מאות מהם לאורך שנים זו כבר עבודה הנדסית בפני עצמה. בסוף השיעור תדע לשים API סטנדרטי לפני כל ספק, לבחור איפה ה-flags מחושבים, לנקות flags ישנים באוטומציה, להחליט מה קורה כששירות ה-flags למטה, ולהתייחס להפיכת flag כשינוי בפרודקשן, כי זה מה שהיא. הקונספטים (release מול deploy, סוגי flags, evaluation מקומי) נמצאים בשיעור על <a href="#/lesson/arch-feature-flags">feature flags ו-progressive delivery</a>.</p>`
    },
    analogy: T(
      "Flags are the circuit breakers in a building's electrical panel. A standard socket shape (OpenFeature) means you can change the panel brand without rewiring every room. Each breaker needs a label with who installed it and when it can be removed, or in five years nobody dares touch the panel. When the power company is down, breakers must fail to a known position, not a random one. And flipping a breaker in a hospital is logged and approved, because it is as real as rewiring the wall.",
      "Flags הם המפסקים בלוח החשמל של בניין. צורת שקע סטנדרטית (OpenFeature) אומרת שאפשר להחליף את יצרן הלוח בלי לחווט מחדש כל חדר. כל מפסק צריך מדבקה עם מי התקין אותו ומתי אפשר להוריד אותו, אחרת בעוד חמש שנים אף אחד לא יעז לגעת בלוח. כשחברת החשמל נופלת, המפסקים חייבים ליפול למצב ידוע, לא למצב אקראי. ובבית חולים, הורדת מפסק נרשמת ודורשת אישור, כי היא אמיתית בדיוק כמו לחווט מחדש את הקיר."
    ),
    sections: [
      {
        h: T("OpenFeature: one API, swappable providers", "OpenFeature: ממשק API אחד ו-providers שמתחלפים"),
        body: T(
          `<p>Start with the code. If a thousand places in it call the SDK of one vendor, that vendor is now part of your architecture. <strong>OpenFeature</strong> puts a standard in between. It is a vendor-neutral specification plus SDKs (Java, .NET, Go, JavaScript/Node, Python, PHP, Ruby, Kotlin, Swift and more). It joined the CNCF in June 2022 and has been an <strong>incubating</strong> project since November 2023. Your code calls the OpenFeature API, and a <strong>provider</strong> behind it connects to LaunchDarkly, Unleash, Flagsmith, flagd, AWS AppConfig or others.</p>
<p>In this Node.js example, count how many lines know which vendor is in use:</p>
<pre>${F.node}</pre>
<p>Only the import and the <code>setProviderAndWait</code> line. Everything below them would stay the same with another provider, and that is the point of the standard. The sample also shows the four ideas you'll meet in every OpenFeature SDK:</p>
<ul>
<li><strong>Evaluation context</strong>: a <code>targetingKey</code> plus attributes, which the rules look at. The context is merged from global (API) → transaction → client → invocation, and the more specific level wins.</li>
<li><strong>Hooks</strong> run at <code>before</code>, <code>after</code>, <code>error</code> and <code>finally</code>. Write OpenTelemetry spans, metrics per flag and variant, audit logging or validation once, and they work for every vendor.</li>
<li><strong>Evaluation details</strong> return the value plus <code>variant</code>, <code>reason</code> and <code>errorCode</code> (<code>FLAG_NOT_FOUND</code>, <code>TYPE_MISMATCH</code>, <code>PROVIDER_NOT_READY</code>...). An evaluation never throws, so alert on the error rate and not just on the value.</li>
<li><strong>Events</strong> (<code>PROVIDER_READY</code>, <code>PROVIDER_ERROR</code>, <code>PROVIDER_STALE</code>, <code>PROVIDER_CONFIGURATION_CHANGED</code>) let the app react to the provider's health.</li>
</ul>
<p>There is also a standard for the network side. <strong>OFREP</strong>, the OpenFeature Remote Evaluation Protocol, is an HTTP API for remote evaluation, so a thin client can talk to any flag service that supports it.</p>
<blockquote>💡 Real world: the payoff shows up in migrations. Moving from a home-grown flag table to a vendor, or from one vendor to another, becomes a provider swap plus a flag export, instead of touching thousands of call sites.</blockquote>
<p>The sample used a provider called flagd. It's the simplest one to look inside.</p>`,
          `<p>נתחיל מהקוד. אם אלף מקומות בו קוראים ל-SDK של ספק אחד, הספק הזה הוא כבר חלק מהארכיטקטורה שלך. <strong>OpenFeature</strong> שם סטנדרט באמצע. הוא מפרט ניטרלי לספקים, יחד עם SDKs (Java, .NET, Go, JavaScript/Node, Python, PHP, Ruby, Kotlin, Swift ועוד). הוא הצטרף ל-CNCF ביוני 2022, ומנובמבר 2023 הוא פרויקט בשלב <strong>incubating</strong>. הקוד שלך קורא ל-API של OpenFeature, ו-<strong>provider</strong> מאחוריו מתחבר ל-LaunchDarkly, Unleash, Flagsmith, flagd, AWS AppConfig או לאחרים.</p>
<p>בדוגמה הזו ב-Node.js, ספור כמה שורות יודעות מי הספק:</p>
<pre>${F.node}</pre>
<p>רק ה-import והשורה של <code>setProviderAndWait</code>. כל מה שמתחתיהן היה נשאר זהה עם provider אחר, וזו כל המטרה של הסטנדרט. הדוגמה מראה גם את ארבעת הרעיונות שתפגוש בכל SDK של OpenFeature:</p>
<ul>
<li><strong>Evaluation context</strong>: מזהה ב-<code>targetingKey</code> ועוד attributes, שהחוקים מסתכלים עליהם. ה-context מתמזג מהרמה הגלובלית (API) ← transaction ← client ← invocation, והרמה הספציפית יותר מנצחת.</li>
<li><strong>Hooks</strong> רצים בשלבים <code>before</code>, <code>after</code>, <code>error</code> ו-<code>finally</code>. כותבים פעם אחת spans של OpenTelemetry, מטריקות לכל flag ו-variant, audit logging או ולידציה, והם עובדים עם כל ספק.</li>
<li><strong>Evaluation details</strong> מחזירים את הערך יחד עם <code>variant</code>, <code>reason</code> ו-<code>errorCode</code> (<code>FLAG_NOT_FOUND</code>, <code>TYPE_MISMATCH</code>, <code>PROVIDER_NOT_READY</code> ועוד). ה-evaluation אף פעם לא זורק exception, ולכן התרע על קצב השגיאות ולא רק על הערך.</li>
<li><strong>Events</strong> (<code>PROVIDER_READY</code>, <code>PROVIDER_ERROR</code>, <code>PROVIDER_STALE</code>, <code>PROVIDER_CONFIGURATION_CHANGED</code>) מאפשרים לאפליקציה להגיב למצב הבריאות של ה-provider.</li>
</ul>
<p>יש סטנדרט גם לצד של הרשת. <strong>OFREP</strong>, ה-OpenFeature Remote Evaluation Protocol, הוא API ב-HTTP ל-evaluation מרוחק, כך ש-client דק יכול לדבר עם כל שירות flags שתומך בו.</p>
<blockquote>💡 מהשטח: התמורה מגיעה במיגרציות. מעבר מטבלת flags שכתבתם בעצמכם לספק, או מספק אחד לאחר, הופך להחלפת provider ולייצוא של ה-flags, במקום לגעת באלפי נקודות קריאה.</blockquote>
<p>הדוגמה השתמשה ב-provider בשם flagd. הוא הכי פשוט להציץ לתוכו.</p>`
        )
      },
      {
        h: T("flagd: flags as a JSON file you can review", "flagd: ה-flags כקובץ JSON שאפשר לעשות לו review"),
        body: T(
          `<p><strong>flagd</strong> is the OpenFeature project's own evaluation engine, and it has no UI and no database. The flags are JSON, from a file, a Kubernetes custom resource, or a sync over HTTP or gRPC. The targeting rules are JSON Logic plus a few custom operators (<code>fractional</code>, <code>sem_ver</code>, <code>starts_with</code>, <code>ends_with</code>), and shared rules live in <code>$evaluators</code>.</p>
<p>Here are two flags: our pricing engine and a kill switch. Read the <code>targeting</code> block of the first one as an if-else, and try to say who gets "on":</p>
<pre>${F.flagd}</pre>
<p>Staff always get the new engine. Everyone else goes to <code>fractional</code>, which gives it to 10% of the <em>tenants</em>, not of the users. The bucket is computed from <code>flagKey + tenant</code>, so a whole company sees one behavior. The <code>metadata</code> block carries the owner, type and expiry. If the team in the opening had it, they would know whom to call.</p>
<p>Run it locally and ask it a question. The same flag is asked twice here, first over flagd's own API and then over OFREP. Look at <code>reason</code> and <code>variant</code> in the answer:</p>
<pre>${F.flagdRun}</pre>
<p>Tenant acme fell in the other 90%, so the variant is <code>off</code>, and the reason says that a rule decided it and not the default.</p>
<p>In production there are three ways to run flagd. As a <strong>daemon</strong>, the SDK calls it over gRPC/HTTP, which is one hop per evaluation, usually to a sidecar or something on the same node. <strong>In-process</strong>, the SDK streams the whole flag set from a sync source and evaluates in memory. And for tests, a plain file is enough. In Go, in-process is one option on the provider:</p>
<pre>${F.go}</pre>
<p>After the first sync, <code>BooleanValue</code> doesn't touch the network at all.</p>
<blockquote>💡 Real world: because flagd flags are a file, they fit GitOps. A PR changes the rollout percentage, CI validates the JSON against the schema, and Argo CD or Flux ships the ConfigMap. Review and audit come for free from git.</blockquote>
<p>A file in git is great for engineers. When product managers want to flip flags themselves, you start looking at products.</p>`,
          `<p><strong>flagd</strong> הוא מנוע ה-evaluation של פרויקט OpenFeature עצמו, ואין לו UI ואין לו database. ה-flags הם JSON, מקובץ, מ-custom resource ב-Kubernetes, או מ-sync ב-HTTP או ב-gRPC. חוקי ה-targeting הם JSON Logic עם כמה אופרטורים נוספים (<code>fractional</code>, <code>sem_ver</code>, <code>starts_with</code>, <code>ends_with</code>), וחוקים משותפים יושבים ב-<code>$evaluators</code>.</p>
<p>הנה שני flags: מנוע התמחור שלנו ו-kill switch. קרא את הבלוק <code>targeting</code> של הראשון כמו if-else, ונסה להגיד מי מקבל "on":</p>
<pre>${F.flagd}</pre>
<p>עובדי החברה תמיד מקבלים את המנוע החדש. כל השאר מגיעים ל-<code>fractional</code>, שנותן אותו ל-10% מה-<em>tenants</em>, לא מהמשתמשים. ה-bucket מחושב מ-<code>flagKey + tenant</code>, ולכן חברה שלמה רואה התנהגות אחת. בלוק ה-<code>metadata</code> מחזיק בעלים, סוג ותפוגה. אם זה היה לצוות מהפתיחה, הוא היה יודע למי להתקשר.</p>
<p>הרץ אותו מקומית ושאל אותו שאלה. אותו flag נשאל כאן פעמיים, קודם דרך ה-API של flagd ואחר כך דרך OFREP. הסתכל בתשובה על <code>reason</code> ועל <code>variant</code>:</p>
<pre>${F.flagdRun}</pre>
<p>ה-tenant בשם acme נפל ב-90% האחרים, ולכן ה-variant הוא <code>off</code>, וה-reason אומר שחוק החליט על זה ולא ה-default.</p>
<p>בפרודקשן יש שלוש דרכים להריץ את flagd. בתור <strong>daemon</strong>, ה-SDK קורא לו ב-gRPC או ב-HTTP, וזה hop אחד לכל evaluation, בדרך כלל ל-sidecar או למשהו על אותו node. במצב <strong>in-process</strong>, ה-SDK מקבל stream של כל ה-flags ממקור sync ומחשב בזיכרון. ולבדיקות מספיק קובץ פשוט. ב-Go, מצב in-process הוא אפשרות אחת על ה-provider:</p>
<pre>${F.go}</pre>
<p>אחרי ה-sync הראשון, <code>BooleanValue</code> לא נוגע ברשת בכלל.</p>
<blockquote>💡 מהשטח: כיוון שה-flags של flagd הם קובץ, הם מתאימים ל-GitOps. ה-PR משנה את אחוז ה-rollout, ה-CI בודק את ה-JSON מול ה-schema, ו-Argo CD או Flux מוציאים את ה-ConfigMap. ה-review וה-audit מגיעים בחינם מ-git.</blockquote>
<p>קובץ ב-git מצוין למהנדסים. כשמנהלי מוצר רוצים להפוך flags בעצמם, מתחילים להסתכל על מוצרים.</p>`
        )
      },
      {
        h: T("Choosing a product: where evaluation runs and what you pay for", "לבחור מוצר: איפה ה-evaluation רץ ועל מה משלמים"),
        body: T(
          `<p>Every product on the market can turn a flag on and off. They differ in two columns that are easy to miss in a demo: where the evaluation happens on your servers, and what the bill counts. Start with those two:</p>
<table>
<tr><th>Product</th><th>Hosting</th><th>Server-side evaluation</th><th>Pricing shape</th><th>Stands out for</th></tr>
<tr><td>LaunchDarkly</td><td>SaaS (+ Relay Proxy you run)</td><td>local, streaming updates</td><td>by service connections and client-side MAU, tiers</td><td>breadth: guarded releases, approvals, experimentation, code references</td></tr>
<tr><td>Unleash</td><td>open source self-host, or cloud</td><td>local, polling; Unleash Edge to scale</td><td>OSS free; paid tiers per seat</td><td>self-hosting, strategies, change requests (paid)</td></tr>
<tr><td>Flagsmith</td><td>open source self-host, or cloud</td><td>remote by default; local-evaluation mode in server SDKs</td><td>OSS free; cloud by API request volume</td><td>flags + remote config, on-prem option</td></tr>
<tr><td>GrowthBook</td><td>open source self-host, or cloud</td><td>local (SDK downloads features JSON)</td><td>OSS core free; cloud per seat</td><td>warehouse-native experimentation and stats</td></tr>
<tr><td>Flipt</td><td>open source, self-hosted</td><td>server or client-side evaluation</td><td>free; commercial offering around it</td><td>single binary, flags in Git</td></tr>
<tr><td>ConfigCat</td><td>SaaS</td><td>local (SDK downloads config JSON from CDN, polling)</td><td>tiers by config downloads; seats not the meter</td><td>simple, predictable cost</td></tr>
<tr><td>AWS AppConfig</td><td>AWS managed</td><td>AppConfig Agent / Lambda extension caches and polls</td><td>per configuration request and per configuration received</td><td>deployment strategies with CloudWatch alarm rollback</td></tr>
<tr><td>Azure App Configuration</td><td>Azure managed</td><td>Microsoft.FeatureManagement libraries, cached with refresh</td><td>Free / Developer / Standard / Premium tiers</td><td>filters (percentage, time window, targeting), Key Vault refs</td></tr>
<tr><td>GCP App Lifecycle Manager flags</td><td>Google Cloud managed (preview in 2026)</td><td>OpenFeature SDK with the flagd provider</td><td>check the current pricing page</td><td>OpenFeature-native, rolled out with ALM rollouts</td></tr>
<tr><td>Firebase Remote Config</td><td>Google managed</td><td>client SDK fetch with cache; server templates via Admin SDK</td><td>no charge</td><td>mobile apps, conditions by app version and audience</td></tr>
</table>
<p>To choose, go through five questions in this order:</p>
<ol>
<li><strong>Where does evaluation run?</strong> Anything on the hot path must evaluate locally. A network call per check adds latency and a dependency.</li>
<li><strong>Who changes flags?</strong> Product people need a UI with approvals. Platform teams may prefer flags as code.</li>
<li><strong>Do you run experiments?</strong> A real statistics engine is a different product from a simple split.</li>
<li><strong>Are there data residency or self-hosting requirements?</strong></li>
<li><strong>What does the price count?</strong> Client-side flags that are priced by monthly active users (MAU) get expensive on large consumer apps.</li>
</ol>
<blockquote>⚠️ Production tip: plans, meters and limits change often. Verify the current pricing pages before you commit, and keep OpenFeature in front of whatever you pick, so that the next change is a provider swap.</blockquote>
<p>The product will store your flags. It won't stop them from piling up.</p>`,
          `<p>כל מוצר בשוק יודע להדליק ולכבות flag. ההבדל הוא בשתי עמודות שקל לפספס בהדגמה: איפה ה-evaluation קורה אצלך בשרתים, ומה נספר בחשבונית. התחל משתיהן:</p>
<table>
<tr><th>מוצר</th><th>אירוח</th><th>Evaluation בצד השרת</th><th>מבנה תמחור</th><th>בולט ב-</th></tr>
<tr><td>LaunchDarkly</td><td>SaaS (ועוד Relay Proxy שאתה מריץ)</td><td>מקומי, עדכונים ב-streaming</td><td>לפי service connections ו-MAU בצד הלקוח, בשכבות</td><td>רוחב: guarded releases, אישורים, experimentation, code references</td></tr>
<tr><td>Unleash</td><td>קוד פתוח: לארח בעצמך או להשתמש ב-cloud</td><td>מקומי, עם polling. ל-scale משתמשים ב-Unleash Edge</td><td>OSS חינם; שכבות בתשלום לפי משתמש</td><td>self-hosting, אסטרטגיות, change requests (בתשלום)</td></tr>
<tr><td>Flagsmith</td><td>קוד פתוח: לארח בעצמך או להשתמש ב-cloud</td><td>מרוחק כברירת מחדל; מצב local evaluation ב-SDKs של השרת</td><td>OSS חינם; ה-cloud לפי נפח בקשות API</td><td>flags יחד עם remote config, אפשרות on-prem</td></tr>
<tr><td>GrowthBook</td><td>קוד פתוח: לארח בעצמך או להשתמש ב-cloud</td><td>מקומי (ה-SDK מוריד JSON של features)</td><td>ליבת OSS חינם; ה-cloud לפי משתמש</td><td>experimentation וסטטיסטיקה ישירות מעל ה-warehouse</td></tr>
<tr><td>Flipt</td><td>קוד פתוח, self-hosted</td><td>evaluation בשרת או בצד הלקוח</td><td>חינם; יש הצעה מסחרית סביבו</td><td>binary יחיד, flags ב-Git</td></tr>
<tr><td>ConfigCat</td><td>SaaS</td><td>מקומי (ה-SDK מוריד JSON מ-CDN, ב-polling)</td><td>שכבות לפי הורדות config; לא לפי משתמשים</td><td>פשוט, עלות צפויה</td></tr>
<tr><td>AWS AppConfig</td><td>מנוהל ב-AWS</td><td>AppConfig Agent או Lambda extension ששומרים cache ועושים polling</td><td>לפי בקשות config ולפי config שהתקבל</td><td>deployment strategies עם rollback לפי CloudWatch alarm</td></tr>
<tr><td>Azure App Configuration</td><td>מנוהל ב-Azure</td><td>ספריות Microsoft.FeatureManagement, עם cache ו-refresh</td><td>ארבע שכבות, מ-Free ועד Premium</td><td>filters (אחוזים, חלון זמן, targeting), הפניות ל-Key Vault</td></tr>
<tr><td>GCP App Lifecycle Manager flags</td><td>מנוהל ב-Google Cloud (preview ב-2026)</td><td>OpenFeature SDK עם ה-provider של flagd</td><td>תבדוק את דף התמחור העדכני</td><td>מבוסס OpenFeature, יוצא לאוויר דרך rollouts של ALM</td></tr>
<tr><td>Firebase Remote Config</td><td>מנוהל ב-Google</td><td>ה-SDK של הלקוח עושה fetch עם cache. לשרת יש server templates דרך Admin SDK</td><td>ללא חיוב</td><td>אפליקציות מובייל, תנאים לפי גרסת אפליקציה וקהל</td></tr>
</table>
<p>כדי לבחור, עבור על חמש שאלות לפי הסדר:</p>
<ol>
<li><strong>איפה ה-evaluation רץ?</strong> כל מה שבמסלול החם חייב להיות מחושב מקומית. קריאת רשת לכל בדיקה מוסיפה latency ותלות.</li>
<li><strong>מי משנה flags?</strong> אנשי מוצר צריכים UI עם אישורים. צוותי platform אולי יעדיפו flags כקוד.</li>
<li><strong>האם אתה מריץ experiments?</strong> מנוע סטטיסטי אמיתי הוא מוצר אחר מחלוקה פשוטה.</li>
<li><strong>האם יש דרישות של data residency או self-hosting?</strong></li>
<li><strong>מה נמדד בתמחור?</strong> כשה-flags בצד הלקוח מתומחרים לפי משתמשים פעילים בחודש (MAU), הם נהיים יקרים באפליקציות צרכניות גדולות.</li>
</ol>
<blockquote>⚠️ טיפ לפרודקשן: תוכניות, מדדי חיוב ומגבלות משתנים הרבה. בדוק את דפי התמחור העדכניים לפני שאתה מתחייב, והשאר את OpenFeature לפני מה שתבחר, כדי שהשינוי הבא יהיה החלפת provider.</blockquote>
<p>המוצר ישמור את ה-flags שלך. הוא לא ימנע מהם להיערם.</p>`
        )
      },
      {
        h: T("340 flags and no owner: lifetimes, and debt you can automate away", "340 flags ואין בעלים: אורך חיים, וחוב שאפשר לנקות באוטומציה"),
        body: T(
          `<p>The team with 340 unknown flags didn't make one bad decision. It just never asked for three fields. Every flag should get them at creation, or not be created: a <strong>type</strong> (release, ops/kill switch, experiment or permission), an <strong>owner</strong> (a team, not a person who will leave), and an <strong>expiry</strong>. The type matters most, because it says how long the flag is supposed to live:</p>
<table>
<tr><th>Type</th><th>Expected life</th><th>Cleanup trigger</th></tr>
<tr><td>Release</td><td>2-6 weeks</td><td>at 100% for 14-30 days, or past expiry</td></tr>
<tr><td>Experiment</td><td>until the decision</td><td>decision recorded; losing variant code removed</td></tr>
<tr><td>Ops / kill switch</td><td>permanent by design</td><td>reviewed quarterly; must be tested (flip it in a game day)</td></tr>
<tr><td>Permission</td><td>as long as the plan exists</td><td>migrate to entitlements once stable</td></tr>
</table>
<p>So a flag that lives for years isn't always debt. A kill switch should. A release flag that has been at 100% since spring shouldn't.</p>
<p>With the fields in place, a machine can do the nagging. This CI step reads the metadata from the flagd file and fails when a release flag is past its date. The last command finds the code that still uses it:</p>
<pre>${F.debt}</pre>
<p>The script catches the flags that declared a date. To keep the whole collection healthy you need three habits:</p>
<ul>
<li><strong>Detect</strong>: flags at 100% (or 0%) for over 30 days, and flags with no evaluations in 7 days. Most platforms report both.</li>
<li><strong>Act</strong>: a bot opens a ticket or a PR to the owner. Tools like LaunchDarkly code references and Uber's open-source Piranha (automated stale-flag removal) find or rewrite the call sites.</li>
<li><strong>Test</strong>: you can't test 2^n combinations. Test the current production values, plus each new flag flipped on its own. Use pairwise only for flags that interact, and never let one flag's rule depend on another flag. OpenFeature SDKs ship an in-memory provider for unit tests.</li>
</ul>
<blockquote>⚠️ Production tip: removing a flag is a code deploy first (delete the dead branch), and only then a deletion in the flag service. Delete in the service first, and every running instance falls back to the code default, which may be the old path.</blockquote>
<p>That code default keeps coming back. It's time to look at it, together with the other thing users notice: a value that changes under them.</p>`,
          `<p>הצוות עם 340 ה-flags הלא מוכרים לא קיבל החלטה גרועה אחת. הוא פשוט אף פעם לא דרש שלושה שדות. כל flag צריך לקבל אותם ביצירה, אחרת הוא לא נוצר: <strong>סוג</strong> (אחד מארבעה: release, ops, experiment, permission), <strong>בעלים</strong> (צוות, לא אדם שיעזוב) ו<strong>תאריך תפוגה</strong>. הסוג הכי חשוב, כי הוא אומר כמה זמן ה-flag אמור לחיות:</p>
<table>
<tr><th>סוג</th><th>אורך חיים צפוי</th><th>מה מפעיל ניקוי</th></tr>
<tr><td>Release</td><td>2-6 שבועות</td><td>ב-100% במשך 14-30 יום, או אחרי התפוגה</td></tr>
<tr><td>Experiment</td><td>עד ההחלטה</td><td>ההחלטה נרשמה; הקוד של ה-variant המפסיד הוסר</td></tr>
<tr><td>Ops או kill switch</td><td>קבוע, בכוונה</td><td>review רבעוני; חייב להיבדק (להפוך אותו ב-game day)</td></tr>
<tr><td>Permission</td><td>כל עוד התוכנית קיימת</td><td>להעביר ל-entitlements כשזה מתייצב</td></tr>
</table>
<p>כלומר, לא כל flag שחי שנים הוא חוב. ל-kill switch מותר. ל-release flag שעומד על 100% מאז האביב אסור.</p>
<p>כשהשדות קיימים, מכונה יכולה לנדנד במקומך. שלב ה-CI הזה קורא את ה-metadata מהקובץ של flagd, ונכשל כש-release flag עבר את התאריך שלו. הפקודה האחרונה מוצאת את הקוד שעדיין משתמש בו:</p>
<pre>${F.debt}</pre>
<p>הסקריפט תופס את ה-flags שהצהירו על תאריך. כדי לשמור על כל האוסף בריא צריך שלושה הרגלים:</p>
<ul>
<li><strong>זיהוי</strong>: flags שעומדים על 100% (או 0%) יותר מ-30 יום, ו-flags שלא היה להם אף evaluation ב-7 ימים. רוב הפלטפורמות מדווחות על שניהם.</li>
<li><strong>פעולה</strong>: בוט פותח ticket או PR לבעלים. כלים כמו code references של LaunchDarkly ו-Piranha של Uber (קוד פתוח להסרה אוטומטית של flags ישנים) מוצאים או משכתבים את נקודות הקריאה.</li>
<li><strong>בדיקות</strong>: אי אפשר לבדוק <code>2^n</code> צירופים. בודקים את הערכים הנוכחיים בפרודקשן, ועוד כל flag חדש כשהוא הפוך לבד. משתמשים ב-pairwise רק ל-flags שמשפיעים זה על זה, ואף פעם לא נותנים לחוק של flag אחד להיות תלוי ב-flag אחר. ה-SDKs של OpenFeature כוללים in-memory provider לבדיקות יחידה.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: הסרת flag היא קודם כל deploy של קוד (מוחקים את הענף המת), ורק אחר כך מחיקה בשירות ה-flags. אם מוחקים קודם בשירות, כל instance שרץ חוזר ל-default שבקוד, שאולי הוא המסלול הישן.</blockquote>
<p>ה-default שבקוד חוזר שוב ושוב. הגיע הזמן להסתכל עליו, יחד עם הדבר השני שמשתמשים שמים לב אליו: ערך שמשתנה להם מתחת לידיים.</p>`
        )
      },
      {
        h: T("Users who jump between versions: sticky rollouts and safe defaults", "משתמשים שקופצים בין גרסאות: יציבות ב-rollout ו-defaults בטוחים"),
        body: T(
          `<p>A user should see the same variant on every request, and nobody wants a database of who got what. The trick is a hash. Hashing <code>flagKey + userId</code> (flagd uses murmur3) gives the user a stable bucket with no shared state. But it stays stable only while the <em>rules</em> stay the same. Watch what happens to buckets 50-69 when an experiment moves from 50/50 to 70/30:</p>
<pre>${F.sticky}</pre>
<p>The hash didn't change and the people still moved, because the ranges did. Ramping a single percentage is safe, since going from 10 to 25 only adds people. Changing the variant weights, the bucketing attribute or the flag key reshuffles them. This is why experimentation platforms offer <strong>sticky bucketing</strong>: store the first assignment and read it before hashing.</p>
<p>The second way to jump between versions is the one from the opening: the flag service is down. It will be, sooner or later, so go over the ways it can fail and look at what the SDK returns in each:</p>
<pre>${F.failModes}</pre>
<p>The third row is our Tuesday. A running Pod remembers the last rules, and a new Pod knows nothing, so it uses the code default. Three decisions prevent the damage:</p>
<ul>
<li><strong>Name flags so that the default is safe</strong>: <code>new-pricing-engine</code> defaults to <code>false</code> (old path). The kill switch <code>kill-recommendations</code> also defaults to <code>false</code> (feature live), so an outage never switches features off by surprise. Decide this for each flag, deliberately.</li>
<li><strong>Bound the initialization</strong>: wait for the provider for 1-3 s at startup, then serve with defaults and log loudly, instead of blocking Pods from becoming ready.</li>
<li><strong>Survive restarts</strong>: a relay proxy (LaunchDarkly Relay, Unleash Edge, flagd) or a bootstrap file keeps the last-known flags available when the SaaS is down and Pods are rescheduling.</li>
</ul>
<p>We've covered a flag that changes by accident. What about one that a person changes on purpose, in production, at noon?</p>`,
          `<p>משתמש צריך לראות את אותו variant בכל בקשה, ואף אחד לא רוצה database של מי קיבל מה. הטריק הוא hash. ה-hash של <code>flagKey + userId</code> (ב-flagd זה murmur3) נותן למשתמש bucket יציב בלי state משותף. אבל הוא נשאר יציב רק כל עוד ה<em>חוקים</em> לא משתנים. ראה מה קורה ל-buckets 50 עד 69 כש-experiment עובר מחלוקה של 50/50 ל-70/30:</p>
<pre>${F.sticky}</pre>
<p>ה-hash לא השתנה והאנשים בכל זאת זזו, כי הטווחים השתנו. העלאה של אחוז יחיד בטוחה, כי מעבר מ-10 ל-25 רק מוסיף אנשים. שינוי של משקלי variants, של ה-attribute שלפיו עושים bucketing או של מפתח ה-flag מערבב אותם מחדש. לכן פלטפורמות experimentation מציעות <strong>sticky bucketing</strong>: שומרים את השיוך הראשון וקוראים אותו לפני ה-hash.</p>
<p>הדרך השנייה לקפוץ בין גרסאות היא זו מהפתיחה: שירות ה-flags למטה. זה יקרה, במוקדם או במאוחר, אז עבור על הדרכים שבהן הוא יכול ליפול, וראה מה ה-SDK מחזיר בכל אחת:</p>
<pre>${F.failModes}</pre>
<p>השורה השלישית היא יום שלישי שלנו. Pod שכבר רץ זוכר את החוקים האחרונים, ו-Pod חדש לא יודע כלום, ולכן הוא משתמש ב-default שבקוד. שלוש החלטות מונעות את הנזק:</p>
<ul>
<li><strong>תן ל-flags שמות כך שה-default יהיה בטוח</strong>: ל-<code>new-pricing-engine</code> ה-default הוא <code>false</code> (המסלול הישן). גם ל-kill switch בשם <code>kill-recommendations</code> ה-default הוא <code>false</code> (הפיצ'ר פעיל), כך שתקלה אף פעם לא מכבה פיצ'רים בהפתעה. מחליטים על זה לכל flag, במודע.</li>
<li><strong>הגבל את זמן האתחול</strong>: מחכים ל-provider שנייה עד שלוש בעלייה, ואז מגישים עם defaults ורושמים ללוג בקול רם, במקום לחסום את ה-Pods מלהיות ready.</li>
<li><strong>שרוד restarts</strong>: עם relay proxy (LaunchDarkly Relay, Unleash Edge, flagd) או קובץ bootstrap, ה-flags האחרונים הידועים נשארים זמינים כשה-SaaS למטה וה-Pods עוברים schedule מחדש.</li>
</ul>
<p>עד כאן flag שמשתנה בטעות. מה לגבי flag שאדם משנה בכוונה, בפרודקשן, בצהרי היום?</p>`
        )
      },
      {
        h: T("A flag flip is a production change: review, audit, and Knight Capital", "הפיכת flag היא שינוי בפרודקשן: בקרה, audit והלקח של Knight Capital"),
        body: T(
          `<p>A flag flip can change more behavior than a deploy, in seconds, on every server at once. It deserves the same treatment, and that comes down to four controls:</p>
<ul>
<li><strong>Approvals for production environments</strong>: LaunchDarkly approvals, Unleash change requests, or flags as code where the PR is the approval (flagd, Flipt, AppConfig through Terraform).</li>
<li><strong>An audit log to your SIEM</strong>: who changed what, from which value, and when. Most platforms stream it or expose an API.</li>
<li><strong>Flag changes in the incident timeline</strong>: post every prod flag change to the deploy channel and as a dashboard annotation. "What changed?" must include flags.</li>
<li><strong>A gradual rollout of the config change itself</strong>: AWS AppConfig deployment strategies (for example linear 20% every 6 minutes) watch a CloudWatch alarm and roll back automatically.</li>
</ul>
<p>If this sounds like bureaucracy, read what happened at <strong>Knight Capital on 1 August 2012</strong>, according to the SEC order (Release 34-70694). Knight's order router, SMARS, still contained code called "Power Peg". It had been unused since 2003, and its share-counting logic had been moved in 2005 without retesting. New code for a retail liquidity program <strong>repurposed the flag that used to activate Power Peg</strong>.</p>
<p>During the staged deploy a technician did not copy the new code to one of eight servers, and no second person reviewed it. On the morning of the launch, orders carrying the repurposed flag reached the eighth server and woke Power Peg, which kept sending child orders without counting fills. 97 automated emails saying "Power Peg disabled" had arrived before the open, but nobody treated them as alerts.</p>
<p>Then the responders made it worse. They uninstalled the new code from the seven good servers, which made those servers run Power Peg too. In about 45 minutes, 212 parent orders produced over 4 million executions in 154 stocks. Knight lost over $460 million and was fined $12 million.</p>
<blockquote>💡 Real world: map each failure to a control. Never reuse a flag name (new behavior = new flag). Delete dead code behind retired flags. Verify that a deploy reached every host. Turn "impossible state" messages into real alerts. Have a kill switch for the <em>output</em> (stop sending orders), not just for the feature, and rehearse it.</blockquote>
<p>Back to the noon outage. With OpenFeature in front, a relay in the cluster, a default that means "old price", and an owner in the metadata, it would have been a line in the log and not two prices for one customer. Remember it like a breaker panel: a standard socket, a labelled breaker, a safe default, and a logged flip.</p>
<p>The same care for every other kind of config is in <a href="#/lesson/rel-safe-config-changes">safe config changes</a>, and shifting traffic between versions, without a flag in the code, is in <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>.</p>`,
          `<p>הפיכת flag יכולה לשנות יותר התנהגות מ-deploy, תוך שניות, בכל השרתים בבת אחת. מגיע לה אותו יחס, וזה מסתכם בארבע בקרות:</p>
<ul>
<li><strong>אישורים לסביבות פרודקשן</strong>: approvals ב-LaunchDarkly, change requests ב-Unleash, או flags כקוד שבהם ה-PR הוא האישור (flagd, Flipt, AppConfig דרך Terraform).</li>
<li><strong>שליחת audit log ל-SIEM</strong>: מי שינה מה, מאיזה ערך ומתי. רוב הפלטפורמות עושות לזה stream או חושפות API.</li>
<li><strong>שינויי flags ב-timeline של ה-incident</strong>: כל שינוי flag בפרודקשן נשלח לערוץ ה-deploys וגם כ-annotation ב-dashboards. השאלה "מה השתנה?" חייבת לכלול flags.</li>
<li><strong>rollout הדרגתי של שינוי ה-config עצמו</strong>: deployment strategies של AWS AppConfig (למשל linear של 20% כל 6 דקות) עוקבות אחרי CloudWatch alarm ועושות rollback אוטומטי.</li>
</ul>
<p>אם זה נשמע כמו בירוקרטיה, קרא מה קרה <strong>ב-Knight Capital ב-1 באוגוסט 2012</strong>, לפי צו ה-SEC מאוקטובר 2013. ב-order router של Knight, שנקרא SMARS, עדיין ישב קוד בשם "Power Peg". הוא לא היה בשימוש מאז 2003, ולוגיקת ספירת המניות שלו הוזזה ב-2005 בלי בדיקה חוזרת. קוד חדש לתוכנית נזילות לקמעונאים <strong>עשה שימוש חוזר ב-flag שפעם הפעיל את Power Peg</strong>.</p>
<p>בזמן ה-deploy המדורג, טכנאי לא העתיק את הקוד החדש לאחד משמונה השרתים, ואף אדם שני לא בדק. בבוקר ההשקה, פקודות עם ה-flag הממוחזר הגיעו לשרת השמיני והעירו את Power Peg, שהמשיך לשלוח פקודות בנות בלי לספור ביצועים. 97 מיילים אוטומטיים עם "Power Peg disabled" הגיעו לפני הפתיחה, אבל אף אחד לא התייחס אליהם כהתראות.</p>
<p>ואז הצוות החמיר את המצב. הוא הסיר את הקוד החדש משבעת השרתים התקינים, ובכך גרם גם להם להריץ את Power Peg. בתוך כ-45 דקות, 212 פקודות אם יצרו יותר מ-4 מיליון ביצועים ב-154 מניות. בסוף, Knight הפסידה יותר מ-460 מיליון דולר וקיבלה קנס של 12 מיליון דולר.</p>
<blockquote>💡 מהשטח: ממפים כל כשל לבקרה. אף פעם לא ממחזרים שם של flag (התנהגות חדשה = flag חדש). מוחקים קוד מת מאחורי flags שפרשו. מוודאים שה-deploy הגיע לכל host. הופכים הודעות של "מצב בלתי אפשרי" להתראות אמיתיות. מחזיקים kill switch ל<em>פלט</em> (להפסיק לשלוח פקודות), לא רק לפיצ'ר, ומתרגלים אותו.</blockquote>
<p>נחזור לתקלה של הצהריים. עם OpenFeature מלפנים, relay בתוך ה-cluster, default שמשמעותו "המחיר הישן" ובעלים ב-metadata, היא הייתה שורה בלוג ולא שני מחירים לאותו לקוח. זכור את זה כמו לוח חשמל: שקע סטנדרטי, מפסק עם מדבקה, default בטוח, והפיכה שנרשמת.</p>
<p>אותה זהירות לכל סוג אחר של config נמצאת בשיעור על <a href="#/lesson/rel-safe-config-changes">שינויי config בטוחים</a>, והעברת תעבורה בין גרסאות, בלי flag בקוד, נמצאת בשיעור על <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>.</p>`
        )
      }
    ],
    diagram: `             app code
   client.getBooleanValue("new-pricing-engine", false, ctx)
                   |
         OpenFeature SDK  --hooks: before/after/error/finally--> OTel, metrics, audit
                   |
               provider   (swap: flagd | LaunchDarkly | Unleash | Flagsmith | AppConfig ...)
                   |
     in-memory rules  <== streaming / polling ==  relay / flagd  <==  flag service or git
          |                                         (survives SaaS outage)
   evaluate locally: hash(flagKey + targetingKey) % 100 -> variant
          |
   value + variant + reason + errorCode   (ERROR -> code default = the safe path)`,
    handsOn: [
      { cmd: "docker run --rm -p 8013:8013 -p 8016:8016 -v \"$PWD:/etc/flagd\" ghcr.io/open-feature/flagd:latest start --uri file:/etc/flagd/flags.flagd.json",
        what: T("Run flagd locally with the flag file from this lesson; edit the file and watch flagd reload it.",
                "מריץ flagd מקומית עם קובץ ה-flags מהשיעור. תערוך את הקובץ ותראה איך flagd טוען אותו מחדש.") },
      { cmd: "curl -s -X POST localhost:8013/flagd.evaluation.v1.Service/ResolveBoolean -H 'Content-Type: application/json' -d '{\"flagKey\":\"new-pricing-engine\",\"context\":{\"targetingKey\":\"u-42\",\"tenant\":\"acme\",\"email\":\"qa@shop.example\"}}'",
        what: T("Evaluate a flag and read value, variant and reason; change tenant and email to see the targeting and the 10% fractional split.",
                "מחשב flag ומחזיר value, variant ו-reason. תשנה את ה-tenant ואת ה-email כדי לראות את ה-targeting ואת החלוקה של 10%.") },
      { cmd: "curl -s -X POST localhost:8016/ofrep/v1/evaluate/flags/new-pricing-engine -H 'Content-Type: application/json' -d '{\"context\":{\"targetingKey\":\"u-42\",\"tenant\":\"acme\"}}'",
        what: T("The same evaluation over OFREP, the vendor-neutral remote evaluation protocol.",
                "אותו evaluation דרך OFREP, פרוטוקול ה-evaluation המרוחק הניטרלי לספקים.") },
      { cmd: "jq -r '.flags | to_entries[] | select(.value.metadata.type==\"release\") | \"\\(.key) \\(.value.metadata.expires) \\(.value.metadata.owner)\"' flags.flagd.json",
        what: T("List release flags with expiry and owner: the input for a CI check that fails on expired flags.",
                "מציג את ה-release flags עם תאריך תפוגה ובעלים: הקלט לבדיקת CI שנכשלת על flags שפג תוקפם.") },
      { cmd: "aws appconfig list-deployment-strategies --query 'Items[].[Name,GrowthType,GrowthFactor,DeploymentDurationInMinutes,FinalBakeTimeInMinutes]' --output table",
        what: T("See the built-in gradual rollout strategies AWS AppConfig can use for a flag change, including bake time for alarm-based rollback.",
                "מציג את אסטרטגיות ה-rollout ההדרגתי המובנות ש-AWS AppConfig יכול להפעיל על שינוי flag, כולל bake time ל-rollback לפי alarm.") }
    ],
    mnemonic: T(
      "Standard socket, labelled breaker, safe default, logged flip. And never rewire an old breaker to a new room.",
      "שקע סטנדרטי, מפסק עם מדבקה, default בטוח, הפיכה שנרשמת. ואף פעם לא מחברים מפסק ישן לחדר חדש."
    ),
    pitfalls: [
      T("Reusing a retired flag name for new behavior: any host still running old code reads it with the old meaning (Knight Capital). New behavior gets a new flag.",
        "שימוש חוזר בשם של flag שפרש להתנהגות חדשה: כל host שעדיין מריץ קוד ישן קורא אותו במשמעות הישנה (Knight Capital). התנהגות חדשה מקבלת flag חדש."),
      T("Deleting a flag in the service before removing it from code: every instance falls back to the code default, which may silently revert users to the old path.",
        "למחוק flag בשירות לפני שהוסר מהקוד: כל instance חוזר ל-default שבקוד, ואולי מחזיר משתמשים בשקט למסלול הישן."),
      T("Changing experiment weights or the bucketing attribute mid-flight: range-based hashing reassigns users, polluting results and flipping UIs. Ramp one percentage, or use sticky bucketing and a new experiment.",
        "לשנות משקלי experiment או את ה-attribute של ה-bucketing באמצע: hashing מבוסס טווחים משייך משתמשים מחדש, מזהם את התוצאות ומחליף להם UI. תעלה אחוז יחיד, או תשתמש ב-sticky bucketing ו-experiment חדש."),
      T("No relay or persisted cache: when the SaaS is down and Pods restart, every flag falls back to code defaults at once, which can look like a mass rollback.",
        "בלי relay או cache שנשמר: כשה-SaaS למטה וה-Pods עולים מחדש, כל ה-flags חוזרים בבת אחת ל-default שבקוד, וזה יכול להיראות כמו rollback המוני.")
    ],
    interview: [
      { q: T("Why put OpenFeature in front of a flag vendor you are happy with?",
             "למה לשים OpenFeature לפני ספק flags שאתה מרוצה ממנו?"),
        a: T("It decouples thousands of call sites from one vendor SDK, so a migration or a second provider (for example flagd in CI, the vendor in prod) is a configuration change. It also gives one place for cross-cutting hooks (OpenTelemetry spans, per-flag metrics, audit, alerting on reason=ERROR) and a standard evaluation-details shape. The cost is a thin layer and sometimes waiting for vendor-specific features to be exposed through the provider.",
               "הוא מנתק אלפי נקודות קריאה מ-SDK של ספק אחד, כך שמיגרציה או provider נוסף (למשל flagd ב-CI והספק בפרודקשן) הם שינוי config. הוא גם נותן מקום אחד ל-hooks רוחביים (spans של OpenTelemetry, מטריקות לכל flag, audit, התראה על reason=ERROR) וצורה סטנדרטית ל-evaluation details. המחיר הוא שכבה דקה, ולפעמים לחכות שפיצ'רים ייחודיים של הספק ייחשפו דרך ה-provider.") },
      { q: T("Your flag SaaS has a 40-minute outage during a deploy. What happens to your services, and how should you have designed for it?",
             "ל-SaaS של ה-flags יש תקלה של 40 דקות בזמן deploy. מה קורה לשירותים שלך, ואיך היית צריך לתכנן לזה?"),
        a: T("Running Pods keep their in-memory last-known rules and are fine. New Pods from the deploy cannot initialize, so after the init timeout they serve code defaults, and users can flip between new and old behavior depending on which Pod they hit. Design: safe defaults per flag, a bounded init timeout, a relay proxy or flagd in-cluster with a persisted cache or bootstrap file so new Pods get last-known values, an alert on provider readiness and on reason=ERROR, and a freeze on deploys that depend on new flags while the provider is degraded.",
               "Pods שכבר רצים ממשיכים עם החוקים האחרונים שבזיכרון, והם בסדר. Pods חדשים מה-deploy לא מצליחים לאתחל, אז אחרי ה-timeout הם מגישים את ה-defaults שבקוד, ומשתמשים יכולים לקפוץ בין התנהגות חדשה לישנה לפי ה-Pod שהגיעו אליו. התכנון: default בטוח לכל flag, timeout מוגבל לאתחול, relay proxy או flagd בתוך ה-cluster עם cache שנשמר או קובץ bootstrap כדי ש-Pods חדשים יקבלו את הערכים האחרונים, התראה על readiness של ה-provider ועל reason=ERROR, והקפאה של deploys שתלויים ב-flags חדשים כל עוד ה-provider פגוע.") },
      { q: T("What does the Knight Capital incident teach about operating flags?",
             "מה האירוע של Knight Capital מלמד על הפעלת flags?"),
        a: T("Per the SEC order: a repurposed flag re-activated dead Power Peg code on the one of eight servers that missed the deploy, and the rollback of the new code made the other seven run it too. Lessons: never reuse flag names; delete dead code behind retired flags; verify deploys on every host with a second check; treat anomaly messages as alerts; have an output-level kill switch and an incident procedure, because over $460 million was lost in about 45 minutes.",
               "לפי צו ה-SEC, flag ממוחזר הפעיל מחדש קוד Power Peg מת בשרת האחד מתוך שמונה שפספס את ה-deploy, וה-rollback של הקוד החדש גרם גם לשבעה האחרים להריץ אותו. הלקחים: אף פעם לא ממחזרים שמות של flags; מוחקים קוד מת מאחורי flags שפרשו; מוודאים deploy בכל host עם בדיקה שנייה; מתייחסים להודעות חריגות כהתראות; מחזיקים kill switch ברמת הפלט ונוהל incident, כי יותר מ-460 מיליון דולר הלכו בתוך כ-45 דקות.") }
    ],
    quiz: [
      { q: T("In OpenFeature, a flag evaluation returns reason ERROR with errorCode FLAG_NOT_FOUND. What does the caller get?",
             "ב-OpenFeature, evaluation של flag מחזיר reason ERROR עם errorCode FLAG_NOT_FOUND. מה מקבל הקוד שקרא?"),
        options: [T("An exception that crashes the request", "נזרק exception שמפיל את הבקשה"),
                  T("A random variant", "מקבלים variant אקראי"),
                  T("The last value it saw yesterday", "הערך האחרון שהוא ראה אתמול"),
                  T("The default value passed in code", "ערך ה-default שהועבר בקוד")],
        answer: 3,
        explain: T("Evaluation never throws to the caller; it returns the code default with the error in the details. That is why the default must be the safe path.",
                   "ה-evaluation לא זורק exception לקוד שקרא; הוא מחזיר את ה-default מהקוד, עם השגיאה ב-details. בגלל זה ה-default חייב להיות המסלול הבטוח.") },
      { q: T("An A/B test runs 50/50 with range buckets on hash(flagKey + userId). You change it to 70/30. What happens?",
             "יש A/B test שרץ 50/50 עם buckets לפי טווחים על hash(flagKey + userId). אתה משנה ל-70/30. מה קורה?"),
        options: [T("Nothing; hashing is stable", "כלום, ה-hash יציב"),
                  T("Users in buckets 50-69 move from B to A, polluting results", "משתמשים ב-buckets 50-69 עוברים מ-B ל-A ומזהמים את התוצאות"),
                  T("All users are reassigned randomly", "כל המשתמשים משויכים מחדש באקראי"),
                  T("Only new users are affected", "רק משתמשים חדשים מושפעים")],
        answer: 1,
        explain: T("The hash is stable but the ranges moved. Use sticky bucketing (persisted assignment) or start a new experiment.",
                   "ה-hash יציב, אבל הטווחים זזו. תשתמש ב-sticky bucketing (שיוך שנשמר) או תתחיל experiment חדש.") },
      { q: T("What was the flag-related root of the Knight Capital loss in the SEC order?",
             "מה היה השורש שקשור ל-flags בהפסד של Knight Capital לפי צו ה-SEC?"),
        options: [T("A flag that once activated dead Power Peg code was repurposed, and one of eight servers still had the old code", "Flag שפעם הפעיל את קוד ה-Power Peg המת מוחזר לשימוש חדש, ובאחד משמונה השרתים עדיין היה הקוד הישן"),
                  T("The flag service went down and all flags defaulted to on", "שירות ה-flags נפל וכל ה-flags עברו ל-on"),
                  T("A percentage rollout hashed users unevenly", "ה-rollout באחוזים עשה hash לא אחיד למשתמשים"),
                  T("A client-side SDK leaked targeting rules", "SDK בצד הלקוח הדליף חוקי targeting")],
        answer: 0,
        explain: T("Repurposed flag + incomplete deploy + dead code still callable. The rollback of the new code then spread the problem to all servers.",
                   "Flag ממוחזר, deploy חלקי וקוד מת שעדיין אפשר לקרוא לו. ה-rollback של הקוד החדש פיזר אחר כך את הבעיה לכל השרתים.") },
      { q: T("Which order is right for retiring a release flag that has been at 100% for a month?",
             "מה הסדר הנכון להוציא משימוש release flag שעומד על 100% כבר חודש?"),
        options: [T("Delete it in the flag service, then clean the code later", "למחוק אותו בשירות ה-flags, ולנקות את הקוד אחר כך"),
                  T("Set it to 0% and wait", "להעביר ל-0% ולחכות"),
                  T("Deploy code with the old branch removed, confirm no evaluations, then delete it in the service", "לעשות deploy לקוד בלי הענף הישן, לוודא שאין evaluations, ואז למחוק בשירות"),
                  T("Rename it so nobody uses it", "לשנות לו שם כדי שאף אחד לא ישתמש בו")],
        answer: 2,
        explain: T("Deleting in the service first sends every instance to the code default, possibly the old path.",
                   "מחיקה בשירות קודם שולחת כל instance ל-default שבקוד, ואולי למסלול הישן.") }
    ],
    related: ["arch-feature-flags", "rel-safe-config-changes", "k8s-argo-rollouts", "breaking-api-change-rollout", "regression-prevention"]
  });

  // =============================================================== glossary
  INFRA.glossary.push(
    { term: "Coordinated omission", track: "reliability", lesson: "load-testing-deep",
      def: T("A load-test error where slow responses suppress the requests (or the waiting time) that would have revealed queueing, so measured latency looks far better than real users would see.",
             "טעות בבדיקת עומס שבה תשובות איטיות מדכאות את הבקשות (או את זמן ההמתנה) שהיו חושפות את התור, כך שה-latency הנמדד נראה הרבה יותר טוב ממה שמשתמשים אמיתיים יחוו.") },
    { term: "Open workload model", track: "reliability", lesson: "load-testing-deep", aliases: ["open model", "arrival-rate model"],
      def: T("Load where requests arrive at a set rate regardless of how fast the system answers (k6 arrival-rate executors, wrk2 -R, vegeta). Matches independent users and exposes queueing.",
             "עומס שבו בקשות מגיעות בקצב קבוע בלי קשר למהירות התשובה של המערכת (executors של arrival rate ב-k6, wrk2 עם -R, vegeta). מתאים למשתמשים בלתי תלויים וחושף תורים.") },
    { term: "Closed workload model", track: "reliability", lesson: "load-testing-deep", aliases: ["closed model"],
      def: T("Load from a fixed number of virtual users that each wait for a response and think before the next request; throughput = N / (R + Z), so it drops when the system slows.",
             "עומס ממספר קבוע של משתמשים וירטואליים שכל אחד מחכה לתשובה וחושב לפני הבקשה הבאה. ה-throughput הוא N / (R + Z), ולכן הוא יורד כשהמערכת מאטה.") },
    { term: "Traffic shadowing", track: "reliability", lesson: "load-testing-deep", aliases: ["traffic mirroring", "shadow traffic"],
      def: T("Copying live requests to a second version or stack whose responses are discarded, to test it with real traffic; safe only for side-effect-free requests or an isolated backend.",
             "שכפול בקשות חיות לגרסה או ל-stack נוסף שהתשובות שלו נזרקות, כדי לבדוק אותו עם traffic אמיתי. בטוח רק לבקשות בלי side effects או מול backend מבודד.") },
    { term: "OpenFeature", track: "architecture", lesson: "feature-flags-operations",
      def: T("A CNCF incubating, vendor-neutral specification and set of SDKs for feature flag evaluation; vendors and flagd plug in as providers, with hooks and a standard evaluation context.",
             "מפרט ניטרלי לספקים וסט SDKs ל-evaluation של feature flags, פרויקט incubating ב-CNCF. ספקים ו-flagd מתחברים כ-providers, עם hooks ו-evaluation context סטנדרטי.") },
    { term: "flagd", track: "architecture", lesson: "feature-flags-operations",
      def: T("OpenFeature's open-source flag evaluation engine: flags as JSON with JSON Logic targeting, run as a daemon or in-process in the SDK, with gRPC/HTTP and OFREP APIs.",
             "מנוע ה-evaluation בקוד פתוח של OpenFeature. ה-flags מוגדרים כ-JSON עם targeting ב-JSON Logic, והוא רץ כ-daemon או בתוך ה-SDK, עם APIs של gRPC, HTTP ו-OFREP.") },
    { term: "Flag debt", track: "architecture", lesson: "feature-flags-operations",
      def: T("The cost of flags that outlived their purpose: dead code paths, untested combinations and risky surprises. Controlled with an owner, type and expiry per flag plus automated cleanup.",
             "המחיר של flags שחיו יותר מהמטרה שלהם: מסלולי קוד מתים, צירופים שלא נבדקו והפתעות מסוכנות. שולטים בו עם בעלים, סוג ותפוגה לכל flag ועם ניקוי אוטומטי.") },
    { term: "Sticky bucketing", track: "architecture", lesson: "feature-flags-operations",
      def: T("Persisting a user's first variant assignment so it survives changes to rollout weights or rules, instead of recomputing it from the hash on every evaluation.",
             "שמירה של שיוך ה-variant הראשון של משתמש, כך שהוא שורד שינויים במשקלי ה-rollout או בחוקים, במקום לחשב אותו מחדש מה-hash בכל evaluation.") }
  );

  // =============================================================== scenario
  INFRA.scenarios.push({
    id: "load-test-lies-closed-model",
    icon: "🧪",
    title: T("The load test said 2,000 RPS. The sale said otherwise.", "בדיקת העומס אמרה 2,000 RPS. ה-sale אמר משהו אחר."),
    start: "s1",
    steps: {
      s1: {
        text: T("20:04, first hour of the winter sale. Pages fire for checkout and product pages. Last week's load test report says the stack passed at 2,000 RPS with p95 120 ms. Right now traffic is 1,500 RPS and the site is falling over.",
                "20:04, השעה הראשונה של ה-sale החורפי. pages נפתחים על checkout ועל דפי המוצר. הדוח של בדיקת העומס משבוע שעבר אומר שה-stack עבר ב-2,000 RPS עם p95 של 120 ms. כרגע ה-traffic הוא 1,500 RPS והאתר קורס."),
        data: "edge     rps=1,512   5xx=11.8%   p95=6.9s   p99=timeout(10s)\nproduct  cache_hit=68%   db_pool_wait_p95=2.4s   pool=40/40 in use\ncheckout p95=8.1s   errors=14%\napp CPU  avg 58%   (16 pods, HPA max 16)\nretries  client retry rate 2.3x normal",
        choices: [
          { label: T("Mitigate first: turn on the waiting room at the edge to cap admission at ~1,000 RPS, flip the kill switch for recommendations, and tell support", "קודם למתן: להפעיל את חדר ההמתנה ב-edge כדי להגביל כניסה לבערך 1,000 RPS, להפוך את ה-kill switch של ההמלצות, ולעדכן את התמיכה"),
            next: "s2", score: 10,
            feedback: T("Right. The pool is exhausted and retries amplify the load. Shedding load and cutting optional work stops the spiral; the root cause can wait 20 minutes.", "נכון. ה-pool מוצה וה-retries מגבירים את העומס. הורדת עומס וקיצוץ עבודה לא הכרחית עוצרים את הספירלה. שורש הבעיה יכול לחכות 20 דקות.") },
          { label: T("Re-run last week's load test against production to reproduce", "להריץ שוב את בדיקת העומס של שבוע שעבר מול פרודקשן כדי לשחזר"),
            next: "s1b", score: 0,
            feedback: T("You would add synthetic load to a system that is already drowning, using a test that does not reproduce the problem anyway.", "היית מוסיף עומס סינתטי למערכת שכבר טובעת, עם בדיקה שבכל מקרה לא משחזרת את הבעיה.") },
          { label: T("Raise HPA max to 40 pods", "להעלות את ה-HPA max ל-40 Pods"),
            next: "s1c", score: 2,
            feedback: T("CPU is 58%; the bottleneck is the DB pool. More pods means more connections against the same database.", "ה-CPU ב-58%. צוואר הבקבוק הוא ה-DB pool. יותר Pods זה יותר חיבורים מול אותו DB.") }
        ]
      },
      s1b: {
        text: T("20:15. The generator adds 1,900 RPS of closed-model load on top of real traffic. The DB hits max_connections, checkout errors reach 40%, and the incident commander asks who started the extra traffic.", "20:15. ה-generator מוסיף 1,900 RPS של עומס במודל סגור מעל ה-traffic האמיתי. ה-DB מגיע ל-max_connections, השגיאות ב-checkout מגיעות ל-40%, וה-incident commander שואל מי הפעיל את ה-traffic הנוסף."),
        choices: [
          { label: T("Stop the test immediately, then enable the waiting room and the recommendations kill switch", "לעצור את הבדיקה מיד, ואז להפעיל את חדר ההמתנה ואת ה-kill switch של ההמלצות"), next: "s2", score: 2,
            feedback: T("Stopped. Never load test a system that is mid-incident.", "נעצר. אף פעם לא בודקים עומס על מערכת באמצע incident.") }
        ]
      },
      s1c: {
        text: T("20:12. 40 pods × 20 connections each hit the DB's max_connections. New pods fail readiness, p99 worsens, and the DB CPU climbs to 95% from connection churn.", "20:12. 40 Pods כפול 20 חיבורים לכל אחד פוגעים ב-max_connections של ה-DB. Pods חדשים נכשלים ב-readiness, ה-p99 מחמיר, וה-CPU של ה-DB מטפס ל-95% בגלל תחלופת חיבורים."),
        choices: [
          { label: T("Scale back to 16, enable the waiting room and the recommendations kill switch", "לחזור ל-16, להפעיל את חדר ההמתנה ואת ה-kill switch של ההמלצות"), next: "s2", score: 3,
            feedback: T("Better. Scale the bottleneck, not the thing that looks busy.", "יותר טוב. מגדילים את צוואר הבקבוק, לא את מה שנראה עסוק.") }
        ]
      },
      s2: {
        text: T("21:10. Stable at ~1,000 admitted RPS. Next morning you open last week's test artifacts. What made the test lie?", "21:10. יציב על בערך 1,000 RPS שנכנסים. למחרת בבוקר אתה פותח את התוצרים של הבדיקה משבוע שעבר. מה גרם לבדיקה לשקר?"),
        data: "k6 script: executor=constant-vus  vus=3000  sleep(1.4) per iteration\nproduct ids: ids.csv (50 rows)\nhttp_reqs 1,968/s   p95 118ms   cache_hit (app metric) 99.6%\ngenerator: 1 VM, 4 vCPU, CPU 97%, 'Insufficient VUs' not applicable\nprod during sale: distinct product ids in 1h = 212,400, cache_hit 68%",
        choices: [
          { label: T("Three things together: a closed VU model with long think time, 50 hot IDs that kept the cache at 99.6%, and a CPU-bound single generator", "שלושה דברים ביחד: מודל VUs סגור עם think time ארוך, 50 מזהים חמים שהחזיקו את ה-cache על 99.6%, ו-generator יחיד שחסום על CPU"),
            next: "s3", score: 10,
            feedback: T("Exactly. Each alone inflates the result; together they tested a system that does not exist.", "בדיוק. כל אחד לבד מנפח את התוצאה. ביחד הם בדקו מערכת שלא קיימת.") },
          { label: T("Staging is smaller than production, so the results don't transfer", "ה-staging קטן מפרודקשן, אז התוצאות לא עוברות"),
            next: "s2b", score: 3,
            feedback: T("Possibly true, but a smaller staging would have failed sooner, not passed. Look at the test itself.", "אולי נכון, אבל staging קטן יותר היה נכשל מוקדם יותר, לא עובר. תסתכל על הבדיקה עצמה.") }
        ]
      },
      s2b: {
        text: T("You compare instance sizes: staging matches prod for app and DB. The difference must be in how the load was generated.", "אתה משווה גדלי instances: ה-staging זהה לפרודקשן באפליקציה וב-DB. ההבדל חייב להיות באופן שבו העומס נוצר."),
        choices: [
          { label: T("Re-read the script, the ID file and the generator metrics", "לקרוא שוב את הסקריפט, את קובץ המזהים ואת המטריקות של ה-generator"), next: "s3", score: 3,
            feedback: T("Closed model, 50 IDs, generator at 97% CPU. There it is.", "מודל סגור, 50 מזהים, generator ב-97% CPU. הנה זה.") }
        ]
      },
      s3: {
        text: T("Your manager asks: 'If the system slowed to 1 s responses, how much load would that test have been sending?'", "המנהל שלך שואל: 'אם המערכת הייתה מאטה לתשובות של שנייה, כמה עומס הבדיקה הזו הייתה שולחת?'"),
        choices: [
          { label: T("3000 / (1.0 + 1.4) ≈ 1,250 RPS: the test backs off by 37% exactly when the system struggles, so it can never show the collapse", "3000 / (1.0 + 1.4) ≈ 1,250 RPS: הבדיקה נסוגה ב-37% בדיוק כשהמערכת מתקשה, אז היא אף פעם לא יכולה להראות את הקריסה"),
            next: "s4", score: 10,
            feedback: T("Right: X = N / (R + Z). Production traffic does not back off; it retries.", "נכון: X = N / (R + Z). ה-traffic של פרודקשן לא נסוג, הוא עושה retry.") },
          { label: T("Still 2,000 RPS, because the VU count is fixed", "עדיין 2,000 RPS, כי מספר ה-VUs קבוע"),
            next: "s4", score: 0,
            feedback: T("The VU count is fixed; the rate is not. Each VU waits for the slow response before its next request.", "מספר ה-VUs קבוע, הקצב לא. כל VU מחכה לתשובה האיטית לפני הבקשה הבאה.") }
        ]
      },
      s4: {
        text: T("Design the test that must pass before the spring sale.", "תתכנן את הבדיקה שחייבת לעבור לפני ה-sale של האביב."),
        choices: [
          { label: T("ramping-arrival-rate to 3,000 RPS (2x peak) with the real endpoint mix, 200k IDs sampled from prod logs, a cold-cache pass, 6 generators via the k6 operator kept under 70% CPU, thresholds on p95/p99/errors and dropped_iterations = 0, a ramp back down to check recovery, and a weekly 50 RPS CI gate against baseline", "להשתמש ב-ramping-arrival-rate עד 3,000 RPS (פי 2 מהשיא) עם תמהיל ה-endpoints האמיתי, 200k מזהים שנדגמו מלוגים של פרודקשן, סבב עם cache קר, 6 generators דרך ה-operator של k6 מתחת ל-70% CPU, thresholds על p95, p99, שגיאות ו-dropped_iterations = 0, ירידה חזרה כדי לבדוק התאוששות, ו-gate שבועי של 50 RPS ב-CI מול baseline"),
            next: "win", score: 10,
            feedback: T("This test would have failed last week at about 1,500 RPS on DB pool wait, which is the whole point.", "הבדיקה הזו הייתה נכשלת בשבוע שעבר בסביבות 1,500 RPS על המתנה ל-DB pool, וזו בדיוק המטרה.") },
          { label: T("Same script with 6,000 VUs and a 2-hour duration", "אותו סקריפט עם 6,000 VUs ושעתיים של ריצה"),
            next: "lose", score: 0,
            feedback: T("Still closed, still 50 hot IDs, and now the single generator is even more saturated.", "עדיין סגור, עדיין 50 מזהים חמים, ועכשיו ה-generator היחיד רווי עוד יותר.") }
        ]
      },
      win: {
        text: T("The redesigned test fails at 1,520 RPS on DB pool wait. The team moves an external pricing call out of the DB transaction and adds a read replica for product pages; the knee moves to 3,300 RPS. The spring sale peaks at 2,100 RPS with p99 310 ms.", "הבדיקה החדשה נכשלת ב-1,520 RPS על המתנה ל-DB pool. הצוות מוציא קריאה חיצונית לתמחור מחוץ ל-transaction של ה-DB ומוסיף read replica לדפי המוצר; ה-knee זז ל-3,300 RPS. ה-sale של האביב מגיע לשיא של 2,100 RPS עם p99 של 310 ms."),
        end: "win"
      },
      lose: {
        text: T("The bigger closed test 'passes' at 2,300 RPS. The spring sale reaches 1,600 RPS and the DB pool is exhausted again. The postmortem's first action item: 'stop trusting the load test'.", "הבדיקה הסגורה הגדולה יותר 'עוברת' ב-2,300 RPS. ה-sale של האביב מגיע ל-1,600 RPS וה-DB pool מתמצה שוב. פעולת ההמשך הראשונה ב-postmortem: 'להפסיק לסמוך על בדיקת העומס'."),
        end: "lose"
      }
    },
    lessons: ["load-testing-deep", "pr-performance-testing", "staff-overload-metastable"]
  });
})();
