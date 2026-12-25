// Staff+ platform & security track: service mesh, IDP, zero trust, supply chain, eBPF,
// Postgres at scale, zero-downtime migrations, Terraform at scale.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

(function () {
// Code snippets are language-neutral, so each lesson defines them once and reuses them in en + he.

// ---------------------------------------------------------------------------
// 10. Service mesh
// ---------------------------------------------------------------------------
{
const MESH_MODES = `<pre>SIDECAR (classic Istio, Linkerd)          AMBIENT (Istio, GA since 1.24)
+-----------------------------+            +----------------+   +----------------+
| Pod                         |            | Pod  (app only)|   | Pod  (app only)|
|  app  --&gt;  envoy (L4+L7)   |            +-------+--------+   +--------+-------+
+-----------------------------+                    |  node-level         |
  one proxy per pod                         ztunnel (L4: mTLS, authz, telemetry)
  ~0.2-0.5 vCPU / 1000 rps                          |   optional, per namespace/SA
  50-100 MiB RAM each                       waypoint (Envoy, L7: retries, routing, authz)</pre>`;

const MESH_AMBIENT = `<pre># Enroll a namespace in ambient: no pod restarts, no sidecar injection
istioctl install --set profile=ambient -y
kubectl label namespace shop istio.io/dataplane-mode=ambient

# L4 mTLS is now on. Need L7 (HTTP routing/retries/authz by path)? add a waypoint:
istioctl waypoint apply -n shop --enroll-namespace
kubectl get gateway -n shop
NAME       CLASS            ADDRESS        PROGRAMMED
waypoint   istio-waypoint   10.96.41.12    True

# Enforce strict mTLS mesh-wide (reject plaintext)
apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata: { name: default, namespace: istio-system }
spec:
  mtls: { mode: STRICT }</pre>`;

const MESH_SHIFT = `<pre>apiVersion: networking.istio.io/v1
kind: DestinationRule
metadata: { name: checkout, namespace: shop }
spec:
  host: checkout
  subsets:
  - { name: v1, labels: { version: v1 } }
  - { name: v2, labels: { version: v2 } }
  trafficPolicy:
    connectionPool: { http: { http2MaxRequests: 1000, maxRequestsPerConnection: 100 } }
    outlierDetection:            # passive circuit breaking: eject bad endpoints
      consecutive5xxErrors: 5
      interval: 10s
      baseEjectionTime: 30s
      maxEjectionPercent: 50
---
apiVersion: networking.istio.io/v1
kind: VirtualService
metadata: { name: checkout, namespace: shop }
spec:
  hosts: [checkout]
  http:
  - match: [{ headers: { x-canary: { exact: "1" } } }]   # internal testers always hit v2
    route: [{ destination: { host: checkout, subset: v2 } }]
  - route:
    - { destination: { host: checkout, subset: v1 }, weight: 95 }
    - { destination: { host: checkout, subset: v2 }, weight: 5 }
    timeout: 2s                  # total budget for the call, including retries
    retries:
      attempts: 2
      perTryTimeout: 600ms
      retryOn: connect-failure,refused-stream,unavailable,503</pre>`;

const MESH_GATEWAY_API = `<pre># Same 95/5 split with the vendor-neutral Gateway API (works for Istio, Linkerd, Cilium)
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: { name: checkout, namespace: shop }
spec:
  parentRefs: [{ group: "", kind: Service, name: checkout }]   # GAMMA: route attached to a Service
  rules:
  - backendRefs:
    - { name: checkout-v1, port: 8080, weight: 95 }
    - { name: checkout-v2, port: 8080, weight: 5 }</pre>`;

const MESH_RETRY_MATH = `<pre>3 tiers, each retries 2x (3 attempts):
  edge -&gt; api -&gt; orders -&gt; db
  worst case load on db per user request = 3 x 3 x 3 = 27 calls
  during a brownout that is a 27x amplification -&gt; outage

Rule: retry at ONE layer (usually the one closest to the caller),
      budget it (Envoy retry budget / Linkerd retryBudget ~20% extra load),
      perTryTimeout x attempts &lt; overall timeout,
      only retry idempotent requests (GET, or POST with an idempotency key).</pre>`;

INFRA.lessons.push({
  id: "staff-service-mesh",
  track: "staff",
  order: 10,
  icon: "🕸️",
  level: 3,
  minutes: 20,
  title: { en: "Service Mesh at Scale: Istio, Linkerd, Ambient & When Not To", he: "Service Mesh בקנה מידה: Istio, Linkerd, Ambient ומתי לא" },
  tldr: {
    en: "A mesh moves mTLS, retries, timeouts, traffic shifting and golden-signal telemetry out of app code into proxies. Ambient (ztunnel + optional waypoints) cut the per-pod sidecar tax; the real cost is still operational: another control plane, another upgrade train, another place for latency and outages to hide.",
    he: "Mesh מוציא mTLS, retries, timeouts, traffic shifting וטלמטריה של golden signals מקוד האפליקציה אל proxies. Ambient (ztunnel + waypoints אופציונליים) חתך את המס של sidecar לכל pod; המחיר האמיתי עדיין תפעולי: עוד control plane, עוד רכבת שדרוגים, ועוד מקום שבו latency ותקלות מתחבאים."
  },
  intro: {
    en: `<p>The security team wants encryption between all your services. The backend teams want canary releases. The on-call team wants the same latency graph for every service. In the planning meeting somebody says one sentence that seems to answer all three: "let's install a service mesh".</p>
<p>It may be the right answer. It's also a system in the path of every request, and somebody will have to upgrade it for years. We'll see what a mesh really gives you, shift traffic without causing a retry storm, and add up the bill. At the end you'll be able to say "yes", "only this part" or "not yet", and explain why.</p>`,
    he: `<p>צוות האבטחה רוצה הצפנה בין כל השירותים. צוותי ה-backend רוצים canary releases. ה-on-call רוצה את אותו גרף latency לכל שירות. ואז, בישיבת התכנון, מישהו אומר משפט אחד שנשמע כמו תשובה לשלושתם: "בוא נתקין service mesh".</p>
<p>ייתכן שזו התשובה הנכונה. זו גם מערכת שיושבת בנתיב של כל בקשה, ומישהו יצטרך לשדרג אותה במשך שנים. נראה מה mesh באמת נותן, נזיז איתו תעבורה בלי ליצור סערת retries, ואז נחשב את החשבון. בסוף תוכל להגיד "כן", "רק את החלק הזה" או "עוד לא", ולהסביר למה.</p>`
  },
  analogy: {
    en: "A sidecar mesh gives every employee a personal bodyguard who checks IDs, carries the phone and redials when a call drops — great protection, but you pay a salary per employee. Ambient replaces them with a security desk on every floor (ztunnel) for ID checks, and only hires a concierge (waypoint) for departments that need call routing. Both are pointless if your company is five people in one room.",
    he: "Mesh עם sidecars נותן לכל עובד שומר ראש אישי שבודק תעודות, מחזיק את הטלפון ומחייג שוב כשהשיחה נופלת – הגנה מעולה, אבל משלמים משכורת על כל עובד. Ambient מחליף אותם בעמדת אבטחה בכל קומה (ztunnel) לבדיקת תעודות, ושוכר קונסיירז' (waypoint) רק למחלקות שצריכות ניתוב שיחות. שניהם מיותרים אם החברה היא חמישה אנשים בחדר אחד."
  },
  sections: [
    {
      h: { en: "Four things you get, and four ways to run them", he: "ארבעה דברים שמקבלים, וארבע דרכים להריץ אותם" },
      body: {
        en: `<p>Take away the marketing, and a mesh gives you four things without touching application code:</p>
<ul>
<li><strong>Identity and mTLS</strong> between workloads. Each one gets a SPIFFE ID such as <code>spiffe://cluster.local/ns/shop/sa/checkout</code>, and a certificate that is rotated every ~24h.</li>
<li><strong>L7 traffic control</strong>: weighted routing, retries, timeouts and outlier detection.</li>
<li><strong>Authorization</strong> by workload identity, for example "only <code>sa/frontend</code> may <code>POST /orders</code>".</li>
<li><strong>Uniform telemetry</strong>: request rate, errors and latency for every pair of services, plus trace headers. One part stays with you: the app must still forward <code>traceparent</code> from the incoming request to the outgoing ones.</li>
</ul>
<p>All of this happens in proxies. The design question is where those proxies live, so compare the two sides of this drawing:</p>
${MESH_MODES}
<p>On the left is the classic model. <strong>Istio sidecar</strong> puts an Envoy in every pod, injected by a mutating webhook. It has the most features, and the highest cost per pod. Two old problems, "the app starts before the proxy" and "the Job never finishes", are largely gone since native sidecars (Kubernetes SidecarContainers, GA in 1.33).</p>
<p>On the right is <strong>Istio ambient</strong>. One <code>ztunnel</code> per node, written in Rust and working only at L4, does the mTLS. It carries traffic through the HBONE tunnel, which is HTTP CONNECT over mTLS on port 15008. L7 features need a <em>waypoint</em>, an Envoy that you deploy per namespace or service account and scale like a normal Deployment. You pay for L7 only where you use it.</p>
<p><strong>Linkerd</strong> also uses sidecars, but with a small Rust proxy built for this one job, so it has fewer features, lower overhead and simpler operations. Its licensing changed: since 2024 the open-source stable release artifacts come from Buoyant's distribution (free for small organizations, paid for larger ones), while edge releases stay open. Check the current terms before you standardise on it. <strong>Cilium service mesh</strong> has no sidecars at all. It uses eBPF for L3/L4 and one Envoy per node for L7, which is attractive if Cilium is already your CNI.</p>
<p>Here is a whole namespace joining an ambient mesh. Notice what's missing, which is any restart of the pods:</p>
${MESH_AMBIENT}
<p>After the label, traffic between the pods in <code>shop</code> is already encrypted. The waypoint is a separate and optional step, and <code>PROGRAMMED True</code> tells you that it's ready. The last object makes mTLS mandatory in the whole mesh, so keep it for the end, when no client still speaks plaintext.</p>
<p>Encryption is on. Now to the part that everyone is excited about: control over the traffic itself.</p>`,
        he: `<p>אם מורידים את השיווק, mesh נותן ארבעה דברים בלי לגעת בקוד של האפליקציה:</p>
<ul>
<li><strong>זהות ו-mTLS</strong> בין workloads. כל אחד מקבל SPIFFE ID, למשל <code>spiffe://cluster.local/ns/shop/sa/checkout</code>, ותעודה שמתחלפת בערך כל 24 שעות.</li>
<li><strong>שליטה בתעבורת L7</strong>: ניתוב משוקלל, retries, timeouts ו-outlier detection.</li>
<li><strong>הרשאות (authorization)</strong> לפי זהות ה-workload, למשל "רק <code>sa/frontend</code> רשאי לעשות <code>POST /orders</code>".</li>
<li><strong>טלמטריה אחידה</strong>: קצב בקשות, שגיאות ו-latency לכל זוג שירותים, וגם trace headers. חלק אחד נשאר אצלך: האפליקציה עדיין חייבת להעביר את <code>traceparent</code> מהבקשה הנכנסת לבקשות היוצאות.</li>
</ul>
<p>כל זה קורה בתוך proxies. שאלת התכנון הגדולה היא איפה הם יושבים, אז השווה בין שני הצדדים של השרטוט:</p>
${MESH_MODES}
<p>בצד שמאל נמצא המודל הקלאסי. <strong>Istio sidecar</strong> שם Envoy בכל pod, ומי שמזריק אותו הוא mutating webhook. יש לו הכי הרבה פיצ'רים, וגם העלות הגבוהה ביותר לכל pod. שתי בעיות ישנות, "האפליקציה עולה לפני ה-proxy" ו"ה-Job לא נגמר לעולם", כמעט נעלמו מאז native sidecars (ה-SidecarContainers של Kubernetes, GA בגרסה 1.33).</p>
<p>בצד ימין נמצא <strong>Istio ambient</strong>. <code>ztunnel</code> אחד לכל node, כתוב ב-Rust ועובד רק ב-L4, עושה את ה-mTLS. הוא מעביר את התעבורה במנהרת HBONE, שהיא HTTP CONNECT מעל mTLS בפורט 15008. בשביל פיצ'רים של L7 צריך <em>waypoint</em>: Envoy שפורסים לכל namespace או service account, ועושים לו scale כמו ל-Deployment רגיל. ככה משלמים על L7 רק איפה שמשתמשים בו.</p>
<p>גם <strong>Linkerd</strong> עובד עם sidecars, אבל עם proxy קטן ב-Rust שנבנה רק למשימה הזאת. לכן יש לו פחות פיצ'רים, overhead נמוך יותר באופן עקבי ותפעול פשוט יותר. הרישוי שלו השתנה: מאז 2024 ה-artifacts של גרסאות ה-stable בקוד פתוח מגיעים מההפצה של Buoyant (חינם לארגונים קטנים, בתשלום לגדולים), וגרסאות ה-edge נשארו פתוחות. בדוק את התנאים העדכניים לפני שאתה הופך אותו לסטנדרט. ב-<strong>Cilium service mesh</strong> אין sidecars בכלל. הוא משתמש ב-eBPF ל-L3/L4 וב-Envoy אחד לכל node ל-L7, וזה מושך אם Cilium כבר משמש אצלך כ-CNI.</p>
<p>הנה namespace שלם שמצטרף ל-mesh במצב ambient. שים לב למה שחסר כאן, וזה restart כלשהו ל-pods:</p>
${MESH_AMBIENT}
<p>אחרי ה-label, התעבורה בין ה-pods ב-<code>shop</code> כבר מוצפנת. ה-waypoint הוא צעד נפרד ואופציונלי, ו-<code>PROGRAMMED True</code> אומר שהוא מוכן. האובייקט האחרון הופך mTLS לחובה בכל ה-mesh, אז שמור אותו לסוף, כשאין יותר client שמדבר ב-plaintext.</p>
<p>ההצפנה פועלת. עכשיו נשתמש בחלק שכולם מתלהבים ממנו: השליטה בתעבורה עצמה.</p>`
      }
    },
    {
      h: { en: "Sending 5% to v2 without starting a retry storm", he: "לשלוח 5% ל-v2 בלי להתחיל סערת retries" },
      body: {
        en: `<p>A mesh makes progressive delivery cheap. You can send 5% of the real traffic to v2, let internal testers reach it with a header, and automatically eject hosts that return 5xx. Argo Rollouts and Flagger can move the weights for you, based on Prometheus analysis.</p>
<p>In Istio's own API this takes two objects. The DestinationRule describes the versions and when to eject a bad endpoint. The VirtualService decides who goes where:</p>
${MESH_SHIFT}
<p>Read the <code>http</code> list from the top. A request with the header <code>x-canary: 1</code> always goes to v2, and everything else is split 95/5. Below that is the part to copy with care: the whole call has 2 seconds, and that includes both retry attempts of 600ms each.</p>
<p>For new configuration, prefer the <strong>Gateway API</strong>. An HTTPRoute that is attached to a Service (the mesh profile called "GAMMA") works in Istio, Linkerd and Cilium, so replacing the mesh one day doesn't mean rewriting every route. The same split is shorter there:</p>
${MESH_GATEWAY_API}
<p>Now the dangerous part. Retries look like free reliability, and Istio already applies a <strong>default retry policy of 2 attempts</strong> to HTTP routes, even if you never configured one. But each tier that retries multiplies the load on the tier below it. Before you read the result, try to guess how many calls one user request can cause here:</p>
${MESH_RETRY_MATH}
<p>So a slow database gets 27 times the load, exactly when it can't handle it. Retry at one layer, with a budget, and only what is safe to repeat.</p>
<blockquote>⚠️ Production tip: write the timeout budget from the top down. If the edge SLO is p99 &lt; 1s, give the api 800ms, orders 500ms and db 200ms. A downstream timeout that is <em>longer</em> than its caller's is pure waste: the caller has already given up, and the callee keeps burning a thread and a DB connection.</blockquote>
<p>That's what a mesh does. Each of those proxies also costs something.</p>`,
        he: `<p>עם mesh, השקה הדרגתית (progressive delivery) נהיית זולה. אפשר לשלוח 5% מהתעבורה האמיתית ל-v2, לתת לבודקים פנימיים להגיע אליה עם header, ולהוציא אוטומטית hosts שמתחילים להחזיר 5xx. Argo Rollouts ו-Flagger יכולים להזיז את המשקלים בשבילך, לפי ניתוח של Prometheus.</p>
<p>ב-API המקורי של Istio צריך לזה שני אובייקטים. ה-DestinationRule מתאר את הגרסאות ומתי להוציא endpoint בעייתי. ה-VirtualService מחליט מי הולך לאן:</p>
${MESH_SHIFT}
<p>קרא את הרשימה <code>http</code> מלמעלה. בקשה עם ה-header <code>x-canary: 1</code> תמיד הולכת ל-v2, וכל השאר מתחלק ביחס 95/5. מתחת נמצא החלק שכדאי להעתיק בזהירות: לכל הקריאה יש 2 שניות, וזה כולל את שני ה-retries, של 600ms כל אחד.</p>
<p>לקונפיגורציה חדשה עדיף <strong>Gateway API</strong>. אובייקט HTTPRoute שמחובר ל-Service (פרופיל ה-mesh שנקרא "GAMMA") עובד ב-Istio, ב-Linkerd וב-Cilium, ולכן החלפה של ה-mesh יום אחד לא תחייב לשכתב כל route. אותו פיצול קצר יותר שם:</p>
${MESH_GATEWAY_API}
<p>ועכשיו לחלק המסוכן. Retries נראים כמו אמינות בחינם, ו-Istio כבר מפעיל <strong>retry policy ברירת מחדל של 2 ניסיונות</strong> על HTTP routes, גם אם מעולם לא הגדרת כזה. אבל כל שכבה שעושה retry מכפילה את העומס על השכבה שמתחתיה. לפני שאתה קורא את התוצאה, נסה לנחש כמה קריאות יכולה ליצור כאן בקשת משתמש אחת:</p>
${MESH_RETRY_MATH}
<p>כלומר, database איטי מקבל פי 27 עומס, בדיוק כשהוא לא יכול לעמוד בזה. לכן עושים retry בשכבה אחת, עם budget, ורק למה שבטוח לחזור עליו.</p>
<blockquote>⚠️ טיפ לפרודקשן: כתוב את ה-timeout budget מלמעלה למטה. אם ה-SLO ב-edge הוא p99 &lt; 1s, תן ל-api 800ms, ל-orders 500ms ול-db 200ms. timeout של שירות downstream ש<em>ארוך</em> משל מי שקרא לו הוא בזבוז נטו: הקורא כבר ויתר, והשירות שנקרא ממשיך לשרוף thread ו-connection ל-DB.</blockquote>
<p>זה מה ש-mesh עושה. כל אחד מה-proxies האלה גם עולה משהו.</p>`
      }
    },
    {
      h: { en: "The bill: CPU, memory, latency and your time", he: "החשבון: CPU, זיכרון, latency והזמן שלך" },
      body: {
        en: `<p>Keep these numbers in your head. They change with the version, the payload and the features you turn on, so measure your own cluster too:</p>
<table>
<tr><th>Cost</th><th>Sidecar (Envoy)</th><th>Ambient L4 (ztunnel)</th><th>Ambient + waypoint</th></tr>
<tr><td>CPU</td><td>~0.2-0.5 vCPU per 1000 rps per proxy, x2 hops per call</td><td>small, shared per node</td><td>waypoint scales with L7 traffic only</td></tr>
<tr><td>Memory</td><td>50-100 MiB per pod (more with big configs)</td><td>tens of MiB per node</td><td>per waypoint replica</td></tr>
<tr><td>Added latency</td><td>~1-3 ms p99 per hop (two proxies per call)</td><td>sub-ms</td><td>one extra L7 hop</td></tr>
</table>
<p>They look small until you multiply. 2,000 pods x 80 MiB is 160 GiB of RAM. With a typical request of 100m CPU for each sidecar, another 200 vCPU are reserved only for proxies. That is often 10-20% of a cluster, and it's exactly why ambient exists.</p>
<p>The costs that don't show up in the table matter more. The first is <strong>configuration size</strong>. By default every sidecar receives the configuration of every service in the mesh. In a cluster with 5,000 services that means hundreds of MiB per proxy, and slow pushes. The Istio <code>Sidecar</code> resource (or <code>discoverySelectors</code>) limits what each namespace sees.</p>
<p>The second is <strong>upgrades</strong>. The control plane supports a narrow window of versions, so plan an upgrade every quarter, and do it as a canary with revisions (labels such as <code>istio.io/rev=1-27</code>). Upgrading sidecars means restarting pods. Upgrading ztunnel in ambient restarts a DaemonSet that every pod on the node depends on.</p>
<p>The third is <strong>debugging</strong>. A 503 now has twice as many suspects. Two commands narrow it down, <code>istioctl proxy-status</code> and <code>istioctl analyze</code>, and Envoy's access log carries a short flag that names the reason: <code>UF</code> is an upstream failure, <code>UO</code> is overflow (the circuit is open), <code>NR</code> means no route, and <code>URX</code> means the retry limit was exceeded.</p>
<p>So the mesh costs hardware, but mostly it costs attention. When is it worth it?</p>`,
        he: `<p>כדאי שהמספרים האלה יהיו לך בראש. הם משתנים לפי הגרסה, גודל ה-payload והפיצ'רים שהפעלת, אז מדוד גם ב-cluster שלך:</p>
<table>
<tr><th>עלות</th><th>Sidecar (Envoy)</th><th>Ambient L4 (ztunnel)</th><th>Ambient + waypoint</th></tr>
<tr><td>CPU</td><td>בערך 0.2-0.5 vCPU לכל 1000 rps לכל proxy, כפול 2 hops לכל קריאה</td><td>קטן, משותף לכל node</td><td>ה-waypoint גדל רק עם תעבורת L7</td></tr>
<tr><td>זיכרון</td><td>50-100 MiB לכל pod (יותר עם קונפיג גדול)</td><td>עשרות MiB לכל node</td><td>לכל replica של waypoint</td></tr>
<tr><td>Latency נוסף</td><td>בערך 1-3 ms ב-p99 לכל hop (שני proxies לכל קריאה)</td><td>פחות ממילישנייה</td><td>hop נוסף של L7</td></tr>
</table>
<p>הם נראים קטנים עד שמכפילים. 2,000 pods כפול 80 MiB הם 160 GiB של זיכרון. עם request טיפוסי של 100m CPU לכל sidecar, עוד 200 vCPU שמורים רק ל-proxies. הרבה פעמים זה 10-20% מה-cluster, ובדיוק בגלל זה ambient קיים.</p>
<p>העלויות שלא מופיעות בטבלה חשובות יותר. הראשונה היא <strong>גודל הקונפיגורציה</strong>. כברירת מחדל כל sidecar מקבל את הקונפיגורציה של כל השירותים ב-mesh. ב-cluster עם 5,000 שירותים זה מאות MiB לכל proxy, ו-pushes איטיים. המשאב <code>Sidecar</code> של Istio (או <code>discoverySelectors</code>) מגביל מה כל namespace רואה.</p>
<p>השנייה היא <strong>שדרוגים</strong>. ה-control plane תומך בחלון גרסאות צר, אז תכנן שדרוג בכל רבעון, ועשה אותו כ-canary עם revisions (labels כמו <code>istio.io/rev=1-27</code>). שדרוג של sidecars מחייב restart ל-pods. שדרוג של ztunnel ב-ambient עושה restart ל-DaemonSet שכל pod על ה-node תלוי בו.</p>
<p>השלישית היא <strong>דיבאג</strong>. ל-503 יש עכשיו פי שניים חשודים. שתי פקודות מצמצמות את החיפוש, <code>istioctl proxy-status</code> ו-<code>istioctl analyze</code>, וב-access log של Envoy יש דגל קצר שאומר מה הסיבה: <code>UF</code> הוא כשל ב-upstream, <code>UO</code> הוא overflow (ה-circuit פתוח), <code>NR</code> אומר שאין route, ו-<code>URX</code> אומר שעברנו את מגבלת ה-retries.</p>
<p>אז mesh עולה בחומרה, אבל בעיקר הוא עולה בתשומת לב. מתי זה משתלם?</p>`
      }
    },
    {
      h: { en: "Back to the meeting: when not to run a mesh", he: "בחזרה לישיבה: מתי לא להריץ mesh" },
      body: {
        en: `<p>Your most useful answer in that meeting may be "not yet", with data. Ask which concrete problem the mesh should solve, and look for something cheaper first:</p>
<table>
<tr><th>Need</th><th>Cheaper alternative first</th></tr>
<tr><td>Encryption in transit (compliance)</td><td>Cilium/WireGuard transparent encryption, or cloud VPC encryption — no L7 needed</td></tr>
<tr><td>Who-can-talk-to-whom</td><td>NetworkPolicy / CiliumNetworkPolicy (L3/L4, even L7 HTTP in Cilium)</td></tr>
<tr><td>Canary releases</td><td>Argo Rollouts with ingress/Gateway API weights at the edge</td></tr>
<tr><td>Retries/timeouts</td><td>Well-configured client libraries (gRPC service config, resilience4j)</td></tr>
<tr><td>Golden signals per service</td><td>OpenTelemetry auto-instrumentation, or Hubble/Beyla (eBPF)</td></tr>
</table>
<p>Encryption, canaries and golden signals, the three wishes from the beginning, each have a row here. If you have only one of these needs, take the alternative.</p>
<p><strong>Adopt a mesh</strong> when several things are true at once: dozens of services or more in many languages, a zero-trust or mTLS mandate with authorization by identity, traffic between clusters, and a platform team that can own the mesh as a product. <strong>Don't adopt it</strong> when you have a handful of services, one language with a good RPC framework, or nobody to own the upgrades. The same goes for paths where every extra hop shows up in p99, such as trading and real-time bidding.</p>
<blockquote>💡 Real world: what works is a gradual start. Begin with ambient at L4, which gives you mTLS and telemetry with zero app restarts. Prove the value, and then add waypoints only for namespaces that need L7 policy or traffic shifting. Keep a way out as well: routes in Gateway API and documented authorization rules turn leaving the mesh into a migration, not a rewrite.</blockquote>
<p>So the answer to "let's install a service mesh" is a question: for which problem? Remember that you pay per hop, that the largest cost is the upgrades, and that retries belong in one layer only.</p>
<p>Many of the cheaper alternatives are built on eBPF, so continue with <a href="#/lesson/staff-ebpf-cilium">eBPF in production</a>. If identity is what brought you here, read <a href="#/lesson/staff-zero-trust-secrets">zero trust and workload identity</a>.</p>`,
        he: `<p>ייתכן שהתשובה הכי מועילה שלך בישיבה ההיא היא "עוד לא", עם נתונים. שאל איזו בעיה קונקרטית ה-mesh אמור לפתור, ובדוק אם משהו זול יותר פותר אותה קודם:</p>
<table>
<tr><th>צורך</th><th>חלופה זולה יותר שכדאי לבדוק קודם</th></tr>
<tr><td>הצפנה in transit (compliance)</td><td>הצפנה שקופה של Cilium/WireGuard, או הצפנת VPC של הענן – לא צריך L7</td></tr>
<tr><td>מי מדבר עם מי</td><td>NetworkPolicy / CiliumNetworkPolicy (L3/L4, ואפילו HTTP ב-L7 ב-Cilium)</td></tr>
<tr><td>Canary releases</td><td>Argo Rollouts עם משקלים ב-ingress/Gateway API ב-edge</td></tr>
<tr><td>Retries/timeouts</td><td>client libraries מוגדרות טוב (gRPC service config, resilience4j)</td></tr>
<tr><td>Golden signals לכל שירות</td><td>OpenTelemetry auto-instrumentation, או Hubble/Beyla (eBPF)</td></tr>
</table>
<p>לשלוש הבקשות מההתחלה, הצפנה, canary ו-golden signals, יש כאן שורה משלהן. אם יש לך רק אחד מהצרכים האלה, קח את החלופה.</p>
<p><strong>מאמצים mesh</strong> כשכמה דברים נכונים ביחד: עשרות שירותים ומעלה בהרבה שפות, דרישת zero-trust או mTLS עם הרשאות לפי זהות, תעבורה בין clusters, וצוות פלטפורמה שיכול להחזיק את ה-mesh כמוצר. <strong>לא מאמצים</strong> כשיש קומץ שירותים, שפה אחת עם RPC framework טוב, או כשאין מי שיהיה אחראי על השדרוגים. אותו דבר נכון לנתיבים שבהם כל hop נוסף מופיע ב-p99, כמו trading ו-real-time bidding.</p>
<blockquote>💡 מהשטח: מה שעובד הוא התחלה הדרגתית. מתחילים עם ambient ב-L4, שנותן mTLS וטלמטריה עם אפס restarts לאפליקציות. מוכיחים את הערך, ורק אז מוסיפים waypoints ל-namespaces שצריכים policy של L7 או הזזת תעבורה. שמור גם דרך החוצה: routes ב-Gateway API וכללי הרשאה מתועדים הופכים יציאה מה-mesh למיגרציה ולא לשכתוב.</blockquote>
<p>אז התשובה ל"בוא נתקין service mesh" היא שאלה: בשביל איזו בעיה? זכור שמשלמים על כל hop, שהעלות הגדולה ביותר היא השדרוגים, ושהמקום של retries הוא בשכבה אחת בלבד.</p>
<p>הרבה מהחלופות הזולות בנויות על eBPF, אז המשך אל השיעור על <a href="#/lesson/staff-ebpf-cilium">eBPF בפרודקשן</a>. אם הגעת לכאן בגלל נושא הזהות, המשך אל <a href="#/lesson/staff-zero-trust-secrets">zero trust ו-workload identity</a>.</p>`
      }
    }
  ],
  diagram: "client pod --(plaintext)--> ztunnel(node A) ==HBONE mTLS :15008==> [waypoint (L7: retry/route/authz)] ==> ztunnel(node B) --> server pod\nsidecar mode:  app -> envoy ==mTLS==> envoy -> app   (2 proxies per call)",
  handsOn: [
    { cmd: "istioctl x precheck && istioctl install --set profile=ambient -y && kubectl label ns shop istio.io/dataplane-mode=ambient", what: { en: "Install Istio ambient and enroll a namespace — pods get mTLS without restarting.", he: "מתקינים Istio ambient ומצרפים namespace – ה-pods מקבלים mTLS בלי restart." } },
    { cmd: "istioctl ztunnel-config workloads | grep shop", what: { en: "Confirm ztunnel sees the workloads and their protocol (HBONE = in mesh).", he: "מוודאים ש-ztunnel רואה את ה-workloads ואת הפרוטוקול שלהם (HBONE = בתוך ה-mesh)." } },
    { cmd: "kubectl exec deploy/frontend -c istio-proxy -- pilot-agent request GET stats | grep -E 'upstream_rq_retry|outlier'", what: { en: "In sidecar mode, read Envoy counters to see how many retries and ejections are actually happening.", he: "במצב sidecar, קוראים counters של Envoy כדי לראות כמה retries ו-ejections קורים בפועל." } },
    { cmd: "istioctl analyze -A && istioctl proxy-status", what: { en: "Find config errors and proxies that are out of sync with istiod (STALE).", he: "מוצאים שגיאות קונפיג ו-proxies שלא מסונכרנים עם istiod (STALE)." } }
  ],
  mnemonic: { en: "MESH = mTLS, Experiments (traffic shift), Signals (telemetry), Hops (you pay per hop). Retry at ONE layer.", he: "MESH = mTLS, Experiments (traffic shift), Signals (טלמטריה), Hops (משלמים על כל hop). Retry רק בשכבה אחת." },
  pitfalls: [
    { en: "Retries at every layer plus Istio's implicit 2-attempt default: a brownout becomes a 27x retry storm. Set retries explicitly, at one layer, with budgets.", he: "Retries בכל שכבה ועוד ברירת המחדל הסמויה של Istio של 2 ניסיונות: האטה הופכת לסערת retries של פי 27. מגדירים retries במפורש, בשכבה אחת, עם budget." },
    { en: "Turning on STRICT mTLS before every client is in the mesh — plaintext callers (CronJobs, legacy VMs, health checkers) get connection resets. Run PERMISSIVE, watch telemetry for plaintext traffic, then flip.", he: "להדליק STRICT mTLS לפני שכל ה-clients בתוך ה-mesh – קוראים ב-plaintext (CronJobs, VMs ישנים, health checkers) מקבלים connection reset. מריצים PERMISSIVE, מסתכלים בטלמטריה על תעבורת plaintext, ורק אז מחליפים." },
    { en: "Never scoping sidecar config: every proxy holds the whole mesh, memory grows with service count and config pushes take minutes.", he: "לא לצמצם את קונפיג ה-sidecar: כל proxy מחזיק את כל ה-mesh, הזיכרון גדל עם מספר השירותים ו-pushes של קונפיג לוקחים דקות." },
    { en: "Adopting a mesh to get 'observability' when the real gap is app instrumentation — the mesh sees request edges, not why the handler was slow.", he: "לאמץ mesh בשביל 'observability' כשהפער האמיתי הוא instrumentation באפליקציה – ה-mesh רואה את קצוות הבקשה, לא למה ה-handler היה איטי." }
  ],
  interview: [
    {
      q: { en: "Your org has 40 services, mostly Go with gRPC, and security asks for mTLS everywhere. Would you adopt Istio?", he: "בארגון 40 שירותים, רובם Go עם gRPC, והאבטחה מבקשת mTLS בכל מקום. היית מאמץ Istio?" },
      a: { en: "Separate the requirement from the tool. mTLS-everywhere alone can be met by Cilium transparent encryption or Istio ambient L4 only — no sidecars, no L7. gRPC already gives good retries/deadlines via service config. I'd propose ambient L4 (identity-based mTLS + telemetry, enroll namespace by namespace, no restarts), define success metrics (percent of traffic mTLS, p99 delta under 1ms, zero incidents from the mesh), assign an owning team and upgrade cadence, and defer waypoints until a concrete L7 need — canaries or path-level authz — appears. I'd reject full sidecar Istio as the first step: 40 services don't justify the operational surface.", he: "מפרידים בין הדרישה לכלי. mTLS בכל מקום לבד אפשר להשיג עם הצפנה שקופה של Cilium או Istio ambient ב-L4 בלבד – בלי sidecars, בלי L7. gRPC כבר נותן retries ו-deadlines טובים דרך service config. הייתי מציע ambient L4 (mTLS מבוסס זהות + טלמטריה, צירוף namespace אחרי namespace, בלי restarts), מגדיר מדדי הצלחה (אחוז תעבורה ב-mTLS, תוספת p99 מתחת ל-1ms, אפס תקלות בגלל ה-mesh), ממנה צוות בעלים וקצב שדרוגים, ודוחה waypoints עד שיש צורך L7 קונקרטי – canaries או authz לפי path. הייתי דוחה Istio מלא עם sidecars כצעד ראשון: 40 שירותים לא מצדיקים את המשטח התפעולי." }
    },
    {
      q: { en: "After enabling the mesh, p99 latency of a 6-hop request path rose by 15ms. How do you investigate?", he: "אחרי הפעלת ה-mesh, ה-p99 של נתיב בקשה עם 6 hops עלה ב-15ms. איך חוקרים?" },
      a: { en: "6 hops x 2 proxies = 12 proxy traversals; ~1ms each at p99 is plausible, so first quantify per hop with the mesh's own metrics (istio_request_duration_milliseconds on source vs destination reporter) and traces. Then look for amplifiers: proxy CPU throttling (sidecar CPU limits too low — check container_cpu_cfs_throttled), retries hiding failures (URX/retry counters), connection pool limits queueing (UO flags), TLS handshakes from no connection reuse, and huge xDS configs. Fixes: remove CPU limits on proxies or raise them, scope config, tune pools, collapse chatty hops, or move hot paths to ambient L4 where per-hop overhead is sub-millisecond.", he: "6 hops כפול 2 proxies = 12 מעברים דרך proxy; בערך 1ms לכל אחד ב-p99 זה סביר, אז קודם מכמתים לכל hop עם המטריקות של ה-mesh עצמו (istio_request_duration_milliseconds מצד ה-source מול ה-destination) ו-traces. אחר כך מחפשים מגבירים: CPU throttling של ה-proxy (limits נמוכים מדי ל-sidecar – בודקים container_cpu_cfs_throttled), retries שמסתירים כשלים (counters של URX/retry), מגבלות connection pool שגורמות לתור (flags של UO), TLS handshakes בגלל שאין reuse של connections, וקונפיגי xDS ענקיים. תיקונים: להוריד או להגדיל CPU limits ל-proxies, לצמצם קונפיג, לכוונן pools, לאחד hops פטפטניים, או להעביר נתיבים חמים ל-ambient L4 שבו ה-overhead לכל hop מתחת למילישנייה." }
    },
    {
      q: { en: "Sidecar vs ambient: what do you lose with ambient?", he: "Sidecar מול ambient: מה מפסידים ב-ambient?" },
      a: { en: "L7 is no longer co-located with the workload: it runs in a shared waypoint, so L7 policy is enforced at the destination side and the waypoint is a new scaling/availability unit (and shared fate for the namespace). ztunnel is a per-node shared component, so a ztunnel bug or upgrade affects all pods on that node — a different blast radius than per-pod sidecars. Some advanced Envoy features and EnvoyFilter customisations aren't equivalent, and multi-cluster and VM support matured later than in sidecar mode. You gain much lower resource cost, no pod restarts on mesh upgrades, and simpler onboarding.", he: "L7 כבר לא יושב ליד ה-workload: הוא רץ ב-waypoint משותף, כך ש-policy של L7 נאכף בצד היעד וה-waypoint הוא יחידת scale וזמינות חדשה (וגורל משותף לכל ה-namespace). ztunnel הוא רכיב משותף לכל node, אז באג או שדרוג שלו משפיעים על כל ה-pods ב-node – blast radius שונה מ-sidecar לכל pod. חלק מהפיצ'רים המתקדמים של Envoy והתאמות EnvoyFilter אינם שקולים, ותמיכה ב-multi-cluster וב-VMs הבשילה מאוחר יותר מאשר במצב sidecar. מרוויחים עלות משאבים נמוכה בהרבה, בלי restarts ל-pods בשדרוגי mesh, ו-onboarding פשוט יותר." }
    }
  ],
  quiz: [
    {
      q: { en: "In Istio ambient mode, which component provides L7 features such as HTTP retries and path-based authorization?", he: "במצב ambient של Istio, איזה רכיב מספק פיצ'רים של L7 כמו HTTP retries ו-authorization לפי path?" },
      options: [
        { en: "ztunnel", he: "ztunnel" },
        { en: "A waypoint proxy (Envoy) deployed per namespace or service account", he: "Waypoint proxy (Envoy) שנפרס לכל namespace או service account" },
        { en: "kube-proxy", he: "kube-proxy" },
        { en: "The istio-cni DaemonSet", he: "ה-DaemonSet של istio-cni" }
      ], answer: 1,
      explain: { en: "ztunnel is L4 only (mTLS, L4 authz, telemetry). L7 processing happens in an optional waypoint Envoy that you deploy where needed.", he: "ztunnel הוא L4 בלבד (mTLS, authz של L4, טלמטריה). עיבוד L7 קורה ב-waypoint Envoy אופציונלי שפורסים רק איפה שצריך." }
    },
    {
      q: { en: "Edge, api and orders each retry failed calls 2 times (3 attempts). During a DB brownout, how many DB calls can one user request generate in the worst case?", he: "edge, api ו-orders עושים כל אחד 2 retries (3 ניסיונות). בזמן האטה של ה-DB, כמה קריאות ל-DB יכולה ליצור בקשת משתמש אחת במקרה הגרוע?" },
      options: [
        { en: "3", he: "3" },
        { en: "6", he: "6" },
        { en: "9", he: "9" },
        { en: "27", he: "27" }
      ], answer: 3,
      explain: { en: "Retries multiply across tiers: 3 x 3 x 3 = 27. Retry at one layer with a budget.", he: "Retries מוכפלים בין שכבות: 3 x 3 x 3 = 27. עושים retry בשכבה אחת עם budget." }
    },
    {
      q: { en: "The only requirement is 'encrypt all pod-to-pod traffic'. What is usually the lowest-cost answer?", he: "הדרישה היחידה היא 'להצפין את כל התעבורה בין pods'. מה בדרך כלל התשובה הזולה ביותר?" },
      options: [
        { en: "Istio with sidecars everywhere", he: "Istio עם sidecars בכל מקום" },
        { en: "Transparent encryption (Cilium WireGuard) or an L4-only ambient mesh", he: "הצפנה שקופה (Cilium WireGuard) או ambient mesh ב-L4 בלבד" },
        { en: "Rewrite all services to use TLS libraries", he: "לשכתב את כל השירותים לשימוש בספריות TLS" },
        { en: "NetworkPolicy deny-all", he: "NetworkPolicy של deny-all" }
      ], answer: 1,
      explain: { en: "Encryption alone needs no L7 proxy. Node-level WireGuard or ztunnel gives it at a fraction of the sidecar cost. NetworkPolicy restricts but does not encrypt.", he: "הצפנה לבד לא צריכה proxy של L7. WireGuard ברמת node או ztunnel נותנים אותה בשבריר מעלות sidecar. NetworkPolicy מגביל אבל לא מצפין." }
    },
    {
      q: { en: "A client's timeout is 1s and its downstream service's timeout to the DB is 5s. What is the problem?", he: "ל-client יש timeout של 1s ולשירות ה-downstream שלו יש timeout של 5s מול ה-DB. מה הבעיה?" },
      options: [
        { en: "None, longer downstream timeouts are safer", he: "אין, timeouts ארוכים יותר ב-downstream בטוחים יותר" },
        { en: "Work continues for up to 4s after the caller gave up, wasting threads and connections", he: "העבודה ממשיכה עד 4s אחרי שהקורא ויתר, ומבזבזת threads ו-connections" },
        { en: "The mesh will reject the config", he: "ה-mesh ידחה את הקונפיג" },
        { en: "It disables mTLS", he: "זה מבטל את ה-mTLS" }
      ], answer: 1,
      explain: { en: "Timeouts should shrink as you go deeper. A downstream timeout longer than the caller's produces orphaned work that piles up during incidents.", he: "Timeouts צריכים להתקצר ככל שיורדים לעומק. timeout ב-downstream שארוך משל הקורא מייצר עבודה יתומה שנערמת בזמן תקלות." }
    }
  ],
  related: ["k8s-security-policy", "k8s-argo-rollouts", "arch-resilience", "net-isolation", "staff-ebpf-cilium", "staff-zero-trust-secrets"]
});
}

// ---------------------------------------------------------------------------
// 11. Platform engineering
// ---------------------------------------------------------------------------
{
const IDP_LAYERS = `<pre>  Developer interfaces   Backstage portal | CLI | PR-based (GitOps repo) | API
  -------------------------------------------------------------------------
  Golden paths           templates: "Go gRPC service", "Python worker", "static site"
                         = repo + CI + Dockerfile + Helm/Kustomize + dashboards + alerts + SLO
  -------------------------------------------------------------------------
  Platform APIs          Crossplane / Terraform modules / operators:
                         "give me a Postgres", "give me a queue", "give me a namespace"
  -------------------------------------------------------------------------
  Guardrails             admission policy, quotas, cost labels, workload identity, scanning
  -------------------------------------------------------------------------
  Infrastructure         clusters, networks, accounts, registries, secrets backends</pre>`;

const IDP_CATALOG = `<pre># catalog-info.yaml at the root of every repo: the service's identity card
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: payments-api
  description: Card authorisation and capture
  annotations:
    github.com/project-slug: acme/payments-api
    backstage.io/techdocs-ref: dir:.
    pagerduty.com/service-id: P1AB2CD
    argocd/app-name: payments-api-prod
  tags: [go, grpc, pci]
spec:
  type: service
  lifecycle: production
  owner: group:team-payments        # ownership is the most valuable field in the catalog
  system: payments
  providesApis: [payments-v1]
  dependsOn: [resource:payments-db, component:fraud-scoring]</pre>`;

const IDP_TEMPLATE = `<pre># Backstage Software Template (scaffolder): the golden path as code
apiVersion: scaffolder.backstage.io/v1beta3
kind: Template
metadata: { name: go-grpc-service, title: Go gRPC service (golden path) }
spec:
  owner: group:platform
  type: service
  parameters:
  - title: Service
    required: [name, owner]
    properties:
      name:  { type: string, pattern: '^[a-z][a-z0-9-]{2,30}$' }
      owner: { type: string, ui:field: OwnerPicker }
      tier:  { type: string, enum: [tier1, tier2, tier3], default: tier2 }
  steps:
  - id: fetch
    action: fetch:template
    input: { url: ./skeleton, values: { name: "\${{ parameters.name }}", owner: "\${{ parameters.owner }}" } }
  - id: publish
    action: publish:github
    input: { repoUrl: "github.com?owner=acme&amp;repo=\${{ parameters.name }}", defaultBranch: main }
  - id: register
    action: catalog:register
    input: { repoContentsUrl: "\${{ steps.publish.output.repoContentsUrl }}", catalogInfoPath: /catalog-info.yaml }</pre>`;

const IDP_TENANCY = `<pre># Namespace-as-a-service: what the platform stamps out per team (via template or operator)
apiVersion: v1
kind: ResourceQuota
metadata: { name: team-quota, namespace: team-payments }
spec:
  hard: { requests.cpu: "40", requests.memory: 80Gi, limits.memory: 120Gi, pods: "300",
          services.loadbalancers: "0", persistentvolumeclaims: "20" }
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny-ingress, namespace: team-payments }
spec: { podSelector: {}, policyTypes: [Ingress] }
---
# + LimitRange defaults, RoleBinding of the team's IdP group to "edit",
#   PSA label enforce=restricted, cost-center labels, Argo CD AppProject scoped to this namespace

# vcluster: a virtual control plane inside a host namespace
vcluster create team-ml --namespace vc-team-ml
vcluster connect team-ml      # kubeconfig now points at the virtual API server
kubectl get crds              # tenant can install its own CRDs/operators without touching the host</pre>`;

INFRA.lessons.push({
  id: "staff-platform-engineering",
  track: "staff",
  order: 11,
  icon: "🛤️",
  level: 3,
  minutes: 19,
  title: { en: "Platform Engineering: IDPs, Golden Paths & Multi-Tenancy", he: "Platform Engineering: IDP, Golden Paths ו-Multi-Tenancy" },
  tldr: {
    en: "An Internal Developer Platform is a product whose customers are your engineers: paved golden paths (repo + CI + deploy + observability in minutes), self-service APIs behind guardrails, a catalog that knows who owns what, and a tenancy model chosen per isolation need — measured by adoption and DORA, not by how many tools you installed.",
    he: "Internal Developer Platform הוא מוצר שהלקוחות שלו הם המהנדסים שלך: golden paths סלולים (repo + CI + deploy + observability תוך דקות), APIs של self-service מאחורי guardrails, catalog שיודע מי הבעלים של מה, ומודל tenancy שנבחר לפי צורך הבידוד – ונמדד ב-adoption וב-DORA, לא בכמה כלים התקנת."
  },
  intro: {
    en: `<p>A new developer joins the company and gets a simple first task: put a small Go service in production. The code takes two days. The rest takes three weeks. There is a ticket for the repo, a ticket for the database, a ticket for DNS, somebody's old Helm chart to copy, and a dashboard that nobody remembers how to create.</p>
<p>Platform engineering turns those three weeks into less than an hour, without giving every developer admin rights. We'll see what an internal platform is made of, build a golden path with Backstage, decide how teams share a cluster, and measure whether it helps. By the end you'll know where to start, and it's usually not with the portal.</p>`,
    he: `<p>מפתח חדש מצטרף לחברה ומקבל משימה ראשונה פשוטה: להעלות שירות Go קטן לפרודקשן. הקוד לוקח יומיים. כל השאר לוקח שלושה שבועות: ticket ל-repo, ticket ל-database, ticket ל-DNS, איזה Helm chart ישן להעתיק ממנו, ו-dashboard שאף אחד לא זוכר איך יוצרים.</p>
<p>Platform engineering הופכת את שלושת השבועות האלה לפחות משעה, בלי לתת לכל מפתח הרשאות admin. נראה ממה בנויה פלטפורמה פנימית, נבנה golden path עם Backstage, נחליט איך צוותים חולקים cluster, ונמדוד אם כל זה עוזר. בסוף תדע מאיפה להתחיל, ובדרך כלל זה לא מהפורטל.</p>`
  },
  analogy: {
    en: "A city planner doesn't forbid walking on the grass; she paves the paths people already walk, adds lights and signs, and the grass survives on its own. A golden path is the paved route: so much easier than the alternative that nobody needs a policy to force it. Ticket-ops is the opposite: a guard at every junction asking you to fill a form.",
    he: "מתכננת עיר לא אוסרת ללכת על הדשא; היא סוללת את השבילים שאנשים כבר הולכים בהם, מוסיפה תאורה ושילוט, והדשא שורד מעצמו. Golden path הוא השביל הסלול: כל כך יותר קל מהאלטרנטיבה שאף אחד לא צריך policy כדי להכריח אותו. Ticket-ops זה ההפך: שומר בכל צומת שמבקש למלא טופס."
  },
  sections: [
    {
      h: { en: "What the developer sees, and what's underneath", he: "מה המפתח רואה, ומה נמצא מתחת" },
      body: {
        en: `<p>An <strong>Internal Developer Platform</strong> (IDP) is all the tools, APIs and ready workflows that let a product team go from an idea to production, and operate the result, without filing tickets. It is <em>not</em> "we installed Backstage". A portal is one interface, and the value is in the layers below it. Read this drawing from the top down:</p>
${IDP_LAYERS}
<p>Our new developer touches only the top line. The three weeks were spent in the middle ones, because each layer had a different team and a different ticket queue.</p>
<p>The idea behind the layers comes from <em>Team Topologies</em>: a platform team exists to reduce the <strong>cognitive load</strong> of the product teams. If every team must understand Karpenter, IRSA, Argo CD sync waves and Prometheus recording rules to ship one service, you've built a toolbox and not a platform. Three terms will come back later:</p>
<ul>
<li>A <strong>golden path</strong> is a supported route, from start to finish, for a common case. Somebody has already made the choices. It's optional, but so convenient that 80%+ of new services choose it. A team may leave the path, and then it owns the extra support.</li>
<li><strong>Self-service with guardrails</strong> means that developers create a database or a namespace in minutes. That's safe because quotas, admission rules, cost labels and encryption defaults are enforced automatically and not by a reviewer.</li>
<li>The <strong>thinnest viable platform</strong> is the smallest thing that removes the pain. If a wiki page and a template repo do it, start there, and build abstractions only where you see the same toil again and again.</li>
</ul>
<blockquote>⚠️ Production tip: be careful with "our own abstraction over Kubernetes". A custom YAML with 30 fields that compiles into a Deployment hides nothing when the pod crashloops at 3 AM. Good abstractions hide <em>decisions</em> (which node pool, which IAM wiring, which dashboards) and not <em>debugging</em>.</blockquote>
<p>Now let's build the top layers, usually with Backstage. The order of the steps matters.</p>`,
        he: `<p><strong>Internal Developer Platform</strong> (או IDP) הוא כל הכלים, ה-APIs והתהליכים המוכנים שמאפשרים לצוות מוצר להגיע מרעיון לפרודקשן, ולתפעל את התוצאה, בלי לפתוח tickets. זה <em>לא</em> "התקנו Backstage". פורטל הוא ממשק אחד, והערך נמצא בשכבות שמתחתיו. קרא את השרטוט מלמעלה למטה:</p>
${IDP_LAYERS}
<p>המפתח החדש שלנו נוגע רק בשורה העליונה. שלושת השבועות התבזבזו באמצע, כי לכל שכבה היה צוות אחר ותור tickets אחר.</p>
<p>הרעיון שמאחורי השכבות מגיע מ-<em>Team Topologies</em>: צוות פלטפורמה קיים כדי להוריד את ה-<strong>cognitive load</strong> של צוותי המוצר. אם כל צוות חייב להבין Karpenter, IRSA, sync waves של Argo CD ו-recording rules של Prometheus כדי להעלות שירות אחד, בנית ארגז כלים ולא פלטפורמה. שלושה מושגים יחזרו בהמשך:</p>
<ul>
<li><strong>Golden path</strong> הוא מסלול נתמך, מההתחלה ועד הסוף, למקרה נפוץ. מישהו כבר קיבל בו את ההחלטות. הוא אופציונלי, אבל כל כך נוח ש-80%+ מהשירותים החדשים בוחרים בו. לצוות מותר לצאת מהמסלול, ואז התמיכה הנוספת עליו.</li>
<li><strong>Self-service עם guardrails</strong> אומר שמפתחים יוצרים database או namespace תוך דקות. זה בטוח כי quotas, חוקי admission, תוויות עלות והצפנה כברירת מחדל נאכפים אוטומטית, ולא ע״י reviewer.</li>
<li><strong>Thinnest viable platform</strong> הוא הדבר הקטן ביותר שמוריד את הכאב. אם דף wiki ו-template repo מספיקים, התחל שם, ובנה אבסטרקציות רק איפה שאותה עבודה ידנית חוזרת שוב ושוב.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: היזהר מ"אבסטרקציה משלנו מעל Kubernetes". קובץ YAML מותאם עם 30 שדות שהופך ל-Deployment לא מסתיר כלום כשה-pod עושה crashloop בשלוש בלילה. אבסטרקציות טובות מסתירות <em>החלטות</em> (איזה node pool, איזה חיווט IAM, אילו dashboards) ולא <em>דיבאג</em>.</blockquote>
<p>עכשיו נבנה את השכבות העליונות. רוב הצוותים עושים את זה עם Backstage, ויש חשיבות לסדר הצעדים.</p>`
      }
    },
    {
      h: { en: "Backstage: the catalog first, the button second", he: "Backstage: קודם ה-catalog, אחר כך הכפתור" },
      body: {
        en: `<p><strong>Backstage</strong> was created at Spotify and is a CNCF incubating project. It's a framework for building a developer portal, with four main parts: a <em>software catalog</em>, <em>software templates</em> (the scaffolder), <em>TechDocs</em> (docs-as-code), and plugins for Argo CD, PagerDuty, Kubernetes, cost and scorecards. Commercial products such as Port, Cortex, OpsLevel and Roadie (hosted Backstage) give you less flexibility and ask for much less engineering work.</p>
<p>Start with the catalog. Every repo gets one small file that says what this service is and who owns it:</p>
${IDP_CATALOG}
<p>The most valuable line is <code>owner</code>. Together with <code>dependsOn</code>, <code>providesApis</code> and the annotations, it connects ownership, dependencies, on-call and docs in one graph. During an incident you can now answer "who owns the service that calls <code>payments-db</code>?" without asking in five Slack channels.</p>
<p>Only then add the button that our new developer needed. A software template asks a few questions, and then creates everything the golden path includes:</p>
${IDP_TEMPLATE}
<p>Look at the three steps at the end. The template copies a ready skeleton, creates the GitHub repo, and registers the new service in the catalog. So each new service arrives with an owner.</p>
<blockquote>💡 Real world: Backstage is a React + Node.js application that you must build, upgrade (there are monthly releases) and staff. For a serious deployment expect at least 1-2 engineers, permanently. The teams that failed with it usually launched a portal with an empty or stale catalog. Collect <code>catalog-info.yaml</code> from all the repos automatically, fail CI when it's missing, and use scorecards (has an owner, has a runbook, has an SLO, is on the latest base image) to keep the catalog alive.</blockquote>
<p>The template also needs somewhere to deploy to. Does each team get a namespace, or a whole cluster?</p>`,
        he: `<p><strong>Backstage</strong> נוצר ב-Spotify, והוא פרויקט של CNCF בשלב incubating. זה framework לבניית פורטל למפתחים, עם ארבעה חלקים עיקריים: <em>software catalog</em>, <em>software templates</em> (ה-scaffolder), <em>TechDocs</em> (תיעוד כקוד), ו-plugins ל-Argo CD, ל-PagerDuty, ל-Kubernetes, לעלויות ול-scorecards. מוצרים מסחריים כמו Port, Cortex, OpsLevel ו-Roadie (Backstage מנוהל) נותנים פחות גמישות ודורשים הרבה פחות עבודת הנדסה.</p>
<p>התחל מה-catalog. כל repo מקבל קובץ קטן אחד שאומר מה השירות הזה ומי הבעלים שלו:</p>
${IDP_CATALOG}
<p>השורה הכי חשובה היא <code>owner</code>. ביחד עם <code>dependsOn</code>, <code>providesApis</code> וה-annotations, היא מחברת בעלות, תלויות, on-call ותיעוד לגרף אחד. עכשיו אפשר לענות בזמן תקלה על השאלה "מי הבעלים של השירות שקורא ל-<code>payments-db</code>?" בלי לשאול בחמישה ערוצי Slack.</p>
<p>רק אז מוסיפים את הכפתור שהמפתח החדש היה צריך. software template שואל כמה שאלות, ואז יוצר את כל מה שה-golden path כולל:</p>
${IDP_TEMPLATE}
<p>הסתכל על שלושת הצעדים בסוף. ה-template מעתיק שלד מוכן, יוצר את ה-repo ב-GitHub, ורושם את השירות החדש ב-catalog. ככה כל שירות חדש מגיע עם בעלים.</p>
<blockquote>💡 מהשטח: Backstage הוא אפליקציית React + Node.js שצריך לבנות, לשדרג (יש releases חודשיים) ולאייש. להטמעה רצינית צפה לפחות ל-1-2 מהנדסים, באופן קבוע. הצוותים שנכשלו איתו בדרך כלל השיקו פורטל עם catalog ריק או לא מעודכן. אסוף את <code>catalog-info.yaml</code> מכל ה-repos אוטומטית, הכשל את ה-CI כשהוא חסר, והשתמש ב-scorecards (יש owner, יש runbook, יש SLO, נמצא על ה-base image האחרון) כדי לשמור על ה-catalog חי.</blockquote>
<p>ה-template גם צריך לאן לעשות deploy. האם כל צוות מקבל namespace, או cluster שלם?</p>`
      }
    },
    {
      h: { en: "How much of a cluster does each team get?", he: "כמה מה-cluster מקבל כל צוות?" },
      body: {
        en: `<p>This decision is very expensive to reverse, so choose by the isolation you need and the trust you have in the tenants, not by fashion. There are three common models. A <strong>vcluster</strong>, the middle one, is a virtual cluster: a separate API server that runs inside a namespace of a real cluster.</p>
<table>
<tr><th></th><th>Namespace per tenant</th><th>vcluster (virtual cluster)</th><th>Cluster per tenant</th></tr>
<tr><td>Isolation</td><td>Soft: shared API server, CRDs, nodes, kernel</td><td>Own API server/etcd (or SQLite/k8s-backed), shared nodes &amp; kernel</td><td>Hard: separate control plane, nodes, often account</td></tr>
<tr><td>Tenant can install CRDs/operators</td><td>No (cluster-scoped)</td><td>Yes, inside the virtual cluster</td><td>Yes</td></tr>
<tr><td>Cost per tenant</td><td>~zero</td><td>a few hundred MiB + small CPU for the virtual control plane</td><td>control plane fee (EKS ~$73/month) + system add-ons per cluster</td></tr>
<tr><td>Ops burden</td><td>Lowest</td><td>Medium (sync quirks, version per vcluster)</td><td>Highest: N upgrades, N sets of add-ons — needs fleet tooling</td></tr>
<tr><td>Fits</td><td>Internal teams that trust each other</td><td>Dev/preview envs, CI, teams needing own CRDs</td><td>Untrusted/regulated tenants, noisy neighbours, per-customer SaaS isolation</td></tr>
</table>
<p>As you move to the right you get stronger isolation, and you pay with money and work. For internal teams that trust each other, namespaces are usually enough, if you add the protections yourself. The first half of this sample shows some of them, and the second half creates a vcluster:</p>
${IDP_TENANCY}
<p>A namespace alone isolates very little, and only the full kit makes the model work: ResourceQuota and LimitRange, a default-deny NetworkPolicy, PSA <code>restricted</code>, RBAC bound to the groups in your IdP, Argo CD AppProjects that limit the destinations, and dedicated node pools (with taints) for noisy or sensitive tenants.</p>
<p>One thing stays shared in both of the first two models, and that's the kernel. A container escape there is a breach across tenants. For code that is really hostile, add sandboxed runtimes (gVisor, Kata) or use separate clusters.</p>
<p>We have a path, a catalog and a place to run. Did it help?</p>`,
        he: `<p>זאת אחת ההחלטות שהכי יקר להתחרט עליהן, אז בחר לפי מידת הבידוד שאתה צריך ומידת האמון ב-tenants, ולא לפי אופנה. יש שלושה מודלים נפוצים. האמצעי, <strong>vcluster</strong>, הוא cluster וירטואלי: API server נפרד שרץ בתוך namespace של cluster אמיתי.</p>
<table>
<tr><th></th><th>Namespace לכל tenant</th><th>vcluster (cluster וירטואלי)</th><th>Cluster לכל tenant</th></tr>
<tr><td>בידוד</td><td>רך: API server, CRDs, nodes ו-kernel משותפים</td><td>API server/etcd משלו (או SQLite/מגובה k8s), nodes ו-kernel משותפים</td><td>קשיח: control plane, nodes ולרוב גם account נפרדים</td></tr>
<tr><td>ה-tenant יכול להתקין CRDs/operators</td><td>לא (cluster-scoped)</td><td>כן, בתוך ה-cluster הווירטואלי</td><td>כן</td></tr>
<tr><td>עלות לכל tenant</td><td>בערך אפס</td><td>כמה מאות MiB ו-CPU קטן ל-control plane הווירטואלי</td><td>תשלום על control plane (EKS בערך $73 לחודש) + system add-ons לכל cluster</td></tr>
<tr><td>עומס תפעולי</td><td>הכי נמוך</td><td>בינוני (quirks של sync, גרסה לכל vcluster)</td><td>הכי גבוה: N שדרוגים, N סטים של add-ons – צריך fleet tooling</td></tr>
<tr><td>מתאים ל</td><td>צוותים פנימיים שסומכים זה על זה</td><td>סביבות dev/preview, CI, צוותים שצריכים CRDs משלהם</td><td>tenants לא אמינים/רגולטוריים, noisy neighbours, בידוד לכל לקוח ב-SaaS</td></tr>
</table>
<p>ככל שמתקדמים בטבלה מהמודל הראשון לאחרון, הבידוד מתחזק, ומשלמים עליו בכסף ובעבודה. לצוותים פנימיים שסומכים זה על זה, המודל הראשון בדרך כלל מספיק, בתנאי שתוסיף את ההגנות בעצמך. החצי הראשון של הדוגמה מראה חלק מהן, והחצי השני יוצר vcluster:</p>
${IDP_TENANCY}
<p>namespace לבדו מבודד מעט מאוד, ורק הערכה המלאה גורמת למודל לעבוד: ResourceQuota ו-LimitRange, NetworkPolicy של default-deny, PSA <code>restricted</code>, RBAC שמחובר לקבוצות ב-IdP, AppProjects של Argo CD שמגבילים את היעדים, ו-node pools ייעודיים (עם taints) ל-tenants רועשים או רגישים.</p>
<p>דבר אחד נשאר משותף בשני המודלים הראשונים, וזה ה-kernel. container escape שם הוא פריצה מ-tenant אחד לאחר. לקוד שהוא באמת עוין, הוסף sandboxed runtimes (כמו gVisor או Kata) או השתמש ב-clusters נפרדים.</p>
<p>יש לנו מסלול, catalog ומקום לרוץ בו. האם זה עזר?</p>`
      }
    },
    {
      h: { en: "Did it help? Running the platform like a product", he: "אז זה עזר? להריץ את הפלטפורמה כמו מוצר" },
      body: {
        en: `<p>A platform without users is just a cost, so run it like a product. Watch a team ship its first service, publish a roadmap, set SLOs for the platform itself, and have a policy for retiring old parts. Then measure at three levels.</p>
<p>The first level is <strong>delivery outcomes, the DORA metrics</strong>: deployment frequency, lead time for changes (from commit to prod), change failure rate, and failed-deployment recovery time, which is the new name of MTTR. Recent DORA reports also follow the <em>rework rate</em>, meaning unplanned deploys that fix problems users see. Measure per team, and compare services on the golden path with services outside it.</p>
<p>The second is <strong>adoption</strong>. How many services (in %) are on the golden path, and how many are on the latest version of the template? How long does the first deploy of a new service take? The target is under a day, and ideally under an hour. Count the monthly tickets to the platform team too. That number should go <em>down</em>.</p>
<p>The third is <strong>experience</strong>: a survey of the developers every quarter (NPS, or satisfaction questions in the style of SPACE) and the top-3 friction points.</p>
<p>Here is an example, before and after:</p>
<pre>Before IDP                        After 9 months (golden path)
time to first prod deploy: 3 wks  -&gt; 45 min
platform tickets / month:  220    -&gt; 60
deploys / service / week:  1.5    -&gt; 9
change failure rate:       18%    -&gt; 7%  (standard canary + auto-rollback in template)
services on golden path:   0%     -&gt; 72%</pre>
<p>The first line is the story of our new developer. The fourth is often the one that convinces management: the template came with a standard canary and automatic rollback, so fewer changes failed, even with many more deploys.</p>
<blockquote>💡 Real world: mandates kill platforms. If you have to force teams onto the path, the path is worse than what they have. Win the next three teams one at a time, publish their before/after numbers, and let the results attract the others. Keep an "escape hatch" (raw Helm or Terraform), so that advanced users don't fork the platform out of frustration.</blockquote>
<p>So where do you start on the first day? Not with a portal. Follow one developer through those three weeks, find the longest wait, and remove it with the tools you already have. Remember the order: a real pain, one golden path, a catalog with owners, and only then a nice screen.</p>
<p>A golden path usually ends in a GitOps deploy, so continue with <a href="#/lesson/k8s-argocd">Argo CD</a>. For the "give me a Postgres" layer, read <a href="#/lesson/staff-terraform-at-scale">Terraform at scale</a>.</p>`,
        he: `<p>פלטפורמה בלי משתמשים היא רק הוצאה, אז הרץ אותה כמו מוצר. לווה צוות שמעלה את השירות הראשון שלו, פרסם roadmap, הגדר SLOs לפלטפורמה עצמה, וקבע מדיניות להוצאה משימוש של חלקים ישנים. אחר כך מדוד בשלוש רמות.</p>
<p>הרמה הראשונה היא <strong>תוצאות ה-delivery, כלומר מדדי DORA</strong>: deployment frequency, lead time for changes (מ-commit ועד פרודקשן), change failure rate, ו-failed-deployment recovery time, שהוא השם החדש של MTTR. דוחות DORA האחרונים עוקבים גם אחרי ה-<em>rework rate</em>, כלומר deploys לא מתוכננים שמתקנים בעיות שמשתמשים רואים. מדוד לכל צוות, והשווה בין שירותים על ה-golden path לשירותים מחוצה לו.</p>
<p>השנייה היא <strong>אימוץ</strong>. כמה מהשירותים (ב-%) נמצאים על ה-golden path, וכמה על הגרסה האחרונה של ה-template? כמה זמן לוקח ה-deploy הראשון של שירות חדש? היעד הוא פחות מיום, ובמצב אידיאלי פחות משעה. ספור גם את ה-tickets החודשיים לצוות הפלטפורמה. המספר הזה צריך <em>לרדת</em>.</p>
<p>השלישית היא <strong>חוויה</strong>: סקר מפתחים בכל רבעון (NPS, או שאלות שביעות רצון בסגנון SPACE) ושלוש נקודות החיכוך המובילות.</p>
<p>הנה דוגמה, לפני ואחרי:</p>
<pre>Before IDP                        After 9 months (golden path)
time to first prod deploy: 3 wks  -&gt; 45 min
platform tickets / month:  220    -&gt; 60
deploys / service / week:  1.5    -&gt; 9
change failure rate:       18%    -&gt; 7%  (standard canary + auto-rollback in template)
services on golden path:   0%     -&gt; 72%</pre>
<p>השורה הראשונה היא הסיפור של המפתח החדש שלנו. השורה שמשכנעת הנהלה היא הרבה פעמים הרביעית: ה-template הגיע עם canary סטנדרטי ו-rollback אוטומטי, ולכן פחות שינויים נכשלו, למרות שהיו הרבה יותר deploys.</p>
<blockquote>💡 מהשטח: כפייה הורגת פלטפורמות. אם צריך להכריח צוותים לעלות על המסלול, המסלול גרוע ממה שיש להם. שכנע את שלושת הצוותים הבאים אחד אחד, פרסם את מספרי הלפני והאחרי שלהם, ותן לתוצאות למשוך את השאר. השאר "escape hatch" (Helm או Terraform גולמי), כדי שמשתמשים מתקדמים לא יעשו fork לפלטפורמה מתוך תסכול.</blockquote>
<p>אז מאיפה מתחילים ביום הראשון? לא מפורטל. לווה מפתח אחד לאורך שלושת השבועות האלה, מצא את ההמתנה הארוכה ביותר, והורד אותה עם הכלים שכבר יש לך. זכור את הסדר: כאב אמיתי, golden path אחד, catalog עם בעלים, ורק אז מסך יפה.</p>
<p>בדרך כלל golden path נגמר ב-deploy של GitOps, אז המשך אל <a href="#/lesson/k8s-argocd">Argo CD</a>. בשביל השכבה של "תן לי Postgres", קרא את השיעור על <a href="#/lesson/staff-terraform-at-scale">Terraform בקנה מידה גדול</a>.</p>`
      }
    }
  ],
  diagram: "dev --(Backstage template)--> new repo [code + CI + Dockerfile + chart + catalog-info]\n   --> CI (build, scan, sign) --> GitOps repo --> Argo CD --> namespace (quota, netpol, PSA, IAM)\n   --> dashboards + alerts + SLO auto-created --> catalog shows owner/on-call/docs",
  handsOn: [
    { cmd: "npx @backstage/create-app@latest && cd my-portal && yarn start", what: { en: "Spin up a local Backstage instance and register a catalog-info.yaml from one of your repos.", he: "מרימים Backstage מקומי ורושמים catalog-info.yaml מאחד ה-repos שלך." } },
    { cmd: "vcluster create dev-alice -n vc-dev-alice && vcluster connect dev-alice -- kubectl get ns", what: { en: "Create a virtual cluster inside a host namespace and see it behaves like a full cluster.", he: "יוצרים cluster וירטואלי בתוך namespace של ה-host ורואים שהוא מתנהג כמו cluster מלא." } },
    { cmd: "kubectl describe resourcequota -n team-payments", what: { en: "See how much of the team's quota is used — the guardrail behind namespace self-service.", he: "רואים כמה מה-quota של הצוות בשימוש – ה-guardrail שמאחורי self-service של namespaces." } },
    { cmd: "gh api repos/acme/payments-api/deployments --paginate -q '.[].created_at' | cut -c1-10 | sort | uniq -c | tail", what: { en: "A quick-and-dirty deployment frequency count from GitHub deployments, a first DORA data point.", he: "ספירה מהירה ומלוכלכת של deployment frequency מתוך GitHub deployments – נקודת נתונים ראשונה ל-DORA." } }
  ],
  mnemonic: { en: "PAVE: Product mindset, Adoption over mandate, Visible ownership (catalog), Escape hatch.", he: "PAVE: Product mindset, Adoption ולא כפייה, Visible ownership (catalog), Escape hatch." },
  pitfalls: [
    { en: "Launching a portal before solving a real pain: a pretty Backstage with a stale catalog and no golden path gets abandoned in a quarter.", he: "להשיק פורטל לפני שפותרים כאב אמיתי: Backstage יפה עם catalog לא מעודכן ובלי golden path ננטש תוך רבעון." },
    { en: "Abstractions that hide debugging instead of decisions — developers end up learning both Kubernetes and your DSL.", he: "אבסטרקציות שמסתירות דיבאגינג במקום החלטות – המפתחים נאלצים ללמוד גם Kubernetes וגם את ה-DSL שלך." },
    { en: "Picking namespace tenancy for untrusted tenants: shared kernel, shared CRDs and shared API server limits make it soft isolation only.", he: "לבחור tenancy לפי namespace ל-tenants לא אמינים: kernel משותף, CRDs משותפים ו-API server משותף הופכים את זה לבידוד רך בלבד." },
    { en: "Golden path templates that are copied once and never updated: add a template version label and a scorecard so drift from the path is visible.", he: "Templates של golden path שמועתקים פעם אחת ולא מתעדכנים לעולם: מוסיפים label של גרסת template ו-scorecard כדי שסטייה מהמסלול תהיה גלויה." }
  ],
  interview: [
    {
      q: { en: "You're asked to build an IDP for 300 engineers. What do you do in the first 90 days?", he: "מבקשים ממך לבנות IDP ל-300 מהנדסים. מה עושים ב-90 הימים הראשונים?" },
      a: { en: "Weeks 1-3: discovery — interview 8-10 teams, shadow a new-service creation end to end, mine the ticket queue to find the top toil (usually: new service setup, environments, DB provisioning, access requests), and baseline DORA and time-to-first-deploy. Weeks 4-8: ship the thinnest slice of one golden path for the most common service type with a pilot team — template repo, CI, GitOps deploy, default dashboards/alerts — using existing tools. Weeks 9-12: measure the pilot vs baseline, fix friction, add a catalog with ownership auto-ingested, and publish a roadmap. I would explicitly not start by choosing a portal or building a custom abstraction layer.", he: "שבועות 1-3: discovery – ראיונות עם 8-10 צוותים, ליווי של יצירת שירות חדש מקצה לקצה, ניתוח תור ה-tickets כדי למצוא את ה-toil המוביל (בדרך כלל: הקמת שירות חדש, סביבות, הקצאת DB, בקשות גישה), ומדידת baseline של DORA ו-time-to-first-deploy. שבועות 4-8: מוציאים את הפרוסה הכי דקה של golden path אחד לסוג השירות הנפוץ ביותר עם צוות pilot – template repo, CI, deploy ב-GitOps, dashboards/alerts ברירת מחדל – עם כלים קיימים. שבועות 9-12: מודדים את ה-pilot מול ה-baseline, מתקנים חיכוכים, מוסיפים catalog עם ownership שנאסף אוטומטית, ומפרסמים roadmap. במפורש לא הייתי מתחיל מבחירת פורטל או מבניית שכבת אבסטרקציה מותאמת." }
    },
    {
      q: { en: "A SaaS company wants per-customer isolation on Kubernetes for 400 enterprise customers. Namespace, vcluster or cluster per customer?", he: "חברת SaaS רוצה בידוד לכל לקוח ב-Kubernetes ל-400 לקוחות enterprise. namespace, vcluster או cluster לכל לקוח?" },
      a: { en: "It depends on the threat model and contracts. 400 clusters means 400 control planes (~$29k/month on EKS just for control planes) plus 400 upgrade cycles — only viable with strong fleet automation (Cluster API, Argo CD ApplicationSets) and only if contracts demand hard isolation. A tiered model is common: namespace-per-customer on shared clusters with dedicated node pools, NetworkPolicy, per-tenant quotas and workload identity for the standard tier; vcluster when customers need their own CRDs/API semantics; dedicated clusters (or accounts) for regulated customers that pay for it. Also design cell-based sharding: many mid-size clusters each hosting N tenants, so blast radius is bounded and you can move a noisy tenant.", he: "תלוי ב-threat model ובחוזים. 400 clusters זה 400 control planes (בערך $29k לחודש ב-EKS רק על control planes) ועוד 400 מחזורי שדרוג – אפשרי רק עם אוטומציית fleet חזקה (Cluster API, ApplicationSets של Argo CD) ורק אם החוזים דורשים בידוד קשיח. מודל שכבות נפוץ: namespace לכל לקוח על clusters משותפים עם node pools ייעודיים, NetworkPolicy, quotas לכל tenant ו-workload identity לשכבה הסטנדרטית; vcluster כשלקוחות צריכים CRDs/סמנטיקת API משלהם; clusters (או accounts) ייעודיים ללקוחות רגולטוריים שמשלמים על זה. ובנוסף מתכננים sharding מבוסס cells: הרבה clusters בינוניים שכל אחד מארח N tenants, כך שה-blast radius חסום ואפשר להזיז tenant רועש." }
    },
    {
      q: { en: "How do you prove the platform team is worth its headcount?", he: "איך מוכיחים שצוות הפלטפורמה שווה את ה-headcount שלו?" },
      a: { en: "Translate platform metrics into business terms. Engineering hours saved: (old setup time - new setup time) x services created per year, plus ticket volume reduction x average handling time. Reliability: change failure rate and recovery time for golden-path vs off-path services. Cost: infra savings from standardised right-sizing and spot/consolidation defaults. Risk: % of services meeting security baselines (signed images, workload identity, no static keys). Pair numbers with developer survey trends. If a capability has low adoption after two quarters, deprecate it — showing you kill things is part of credibility.", he: "מתרגמים מדדי פלטפורמה למונחים עסקיים. שעות הנדסה שנחסכו: (זמן הקמה ישן פחות חדש) כפול שירותים שנוצרים בשנה, ועוד ירידה בנפח tickets כפול זמן טיפול ממוצע. אמינות: change failure rate ו-recovery time לשירותים על ה-golden path מול שירותים מחוצה לו. עלות: חיסכון בתשתית מ-right-sizing סטנדרטי וברירות מחדל של spot/consolidation. סיכון: % שירותים שעומדים ב-baseline אבטחה (images חתומים, workload identity, בלי מפתחות סטטיים). מצמידים למספרים את מגמות סקר המפתחים. ואם יכולת מסוימת עם adoption נמוך אחרי שני רבעונים – עושים לה deprecation; להראות שאתה גם הורג דברים זה חלק מהאמינות." }
    }
  ],
  quiz: [
    {
      q: { en: "What is the defining property of a good golden path?", he: "מה התכונה המגדירה של golden path טוב?" },
      options: [
        { en: "It is mandatory and enforced by admission policy", he: "הוא חובה ונאכף ע״י admission policy" },
        { en: "It is optional but so much easier that most teams choose it", he: "הוא אופציונלי, אבל כל כך יותר קל שרוב הצוותים בוחרים בו" },
        { en: "It hides Kubernetes completely", he: "הוא מסתיר את Kubernetes לגמרי" },
        { en: "It is implemented in Backstage", he: "הוא ממומש ב-Backstage" }
      ], answer: 1,
      explain: { en: "Golden paths win by convenience, not mandate. Guardrails (security, cost) are enforced everywhere; the path itself is the easy choice.", he: "Golden paths מנצחים בנוחות, לא בכפייה. ה-guardrails (אבטחה, עלות) נאכפים בכל מקום; המסלול עצמו הוא הבחירה הקלה." }
    },
    {
      q: { en: "A team needs to install its own operator with cluster-scoped CRDs, but you don't want to give them a whole cluster. Best fit?", he: "צוות צריך להתקין operator משלו עם CRDs ב-scope של cluster, אבל לא רוצים לתת לו cluster שלם. מה הכי מתאים?" },
      options: [
        { en: "A namespace with admin RoleBinding", he: "Namespace עם RoleBinding של admin" },
        { en: "A vcluster", he: "vcluster" },
        { en: "A dedicated node pool", he: "Node pool ייעודי" },
        { en: "A ResourceQuota exception", he: "חריגה ב-ResourceQuota" }
      ], answer: 1,
      explain: { en: "CRDs are cluster-scoped, so namespace-level admin can't install them. A vcluster gives the tenant its own API server where it can, while sharing host nodes.", he: "CRDs הם cluster-scoped, אז admin ברמת namespace לא יכול להתקין אותם. vcluster נותן ל-tenant API server משלו שבו הוא יכול, תוך שיתוף ה-nodes של ה-host." }
    },
    {
      q: { en: "Which is NOT one of the four classic DORA metrics?", he: "מה מהבאים אינו אחד מארבעת מדדי DORA הקלאסיים?" },
      options: [
        { en: "Deployment frequency", he: "Deployment frequency" },
        { en: "Lead time for changes", he: "Lead time for changes" },
        { en: "Code coverage", he: "Code coverage" },
        { en: "Change failure rate", he: "Change failure rate" }
      ], answer: 2,
      explain: { en: "The four are deployment frequency, lead time for changes, change failure rate and failed-deployment recovery time. Code coverage is not a delivery outcome.", he: "הארבעה הם deployment frequency, lead time for changes, change failure rate ו-failed-deployment recovery time. Code coverage אינו תוצאת delivery." }
    },
    {
      q: { en: "Ticket volume to the platform team grew 40% after launching the IDP. What is the most likely reading?", he: "נפח ה-tickets לצוות הפלטפורמה גדל ב-40% אחרי השקת ה-IDP. מה הפרשנות הסבירה ביותר?" },
      options: [
        { en: "Success — more people use the platform", he: "הצלחה – יותר אנשים משתמשים בפלטפורמה" },
        { en: "Self-service is leaking: the paths are incomplete or confusing, and humans fill the gaps", he: "ה-self-service דולף: המסלולים לא שלמים או מבלבלים, ובני אדם ממלאים את הפערים" },
        { en: "DORA metrics are wrong", he: "מדדי DORA שגויים" },
        { en: "Need more Backstage plugins", he: "צריך עוד plugins ל-Backstage" }
      ], answer: 1,
      explain: { en: "A working self-service platform reduces tickets. Rising tickets means humans are still in the loop; categorise them and turn the top categories into self-service.", he: "פלטפורמת self-service שעובדת מורידה tickets. עלייה אומרת שבני אדם עדיין בלולאה; מסווגים אותם והופכים את הקטגוריות המובילות ל-self-service." }
    }
  ],
  related: ["k8s-namespaces-rbac", "k8s-argocd", "k8s-helm-gitops", "cloud-cicd", "k8s-cost", "staff-terraform-at-scale"]
});
}

// ---------------------------------------------------------------------------
// 12. Zero trust, workload identity & secrets
// ---------------------------------------------------------------------------
{
const ZT_WI = `<pre># --- AWS: EKS Pod Identity (no OIDC provider per cluster, no SA annotation) ---
aws eks create-pod-identity-association --cluster-name prod \\
  --namespace payments --service-account payments-api \\
  --role-arn arn:aws:iam::111122223333:role/payments-api
# role trust policy principal: { "Service": "pods.eks.amazonaws.com" },
# actions sts:AssumeRole + sts:TagSession; session tags (cluster, namespace, SA)
# enable ABAC: one role, access scoped by aws:PrincipalTag/kubernetes-namespace

# --- AWS: IRSA (older, still everywhere; also works off-EKS with self-managed OIDC) ---
apiVersion: v1
kind: ServiceAccount
metadata:
  name: payments-api
  namespace: payments
  annotations:
    eks.amazonaws.com/role-arn: arn:aws:iam::111122223333:role/payments-api

# --- Azure: Workload Identity (federated credential on a managed identity) ---
az identity federated-credential create --name payments-api \\
  --identity-name id-payments --resource-group rg-prod \\
  --issuer "$(az aks show -g rg-prod -n prod --query oidcIssuerProfile.issuerUrl -o tsv)" \\
  --subject system:serviceaccount:payments:payments-api
# SA annotation azure.workload.identity/client-id: &lt;client-id&gt;
# pod label     azure.workload.identity/use: "true"

# --- GCP: Workload Identity Federation for GKE (grant the KSA directly, no GSA needed) ---
gcloud projects add-iam-policy-binding acme-prod --role roles/cloudsql.client \\
  --member "principal://iam.googleapis.com/projects/123456789/locations/global/workloadIdentityPools/acme-prod.svc.id.goog/subject/ns/payments/sa/payments-api"</pre>`;

const ZT_GHA = `<pre># .github/workflows/deploy.yml: no AWS keys stored anywhere
permissions:
  id-token: write          # allow the job to request a GitHub OIDC token
  contents: read
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: prod      # binds the token's sub claim to this environment
    steps:
    - uses: aws-actions/configure-aws-credentials@v4
      with:
        role-to-assume: arn:aws:iam::111122223333:role/gha-deploy-prod
        aws-region: eu-west-1
    - run: aws sts get-caller-identity     # temporary creds, ~1h

# Trust policy on gha-deploy-prod: the sub condition is the whole security model
{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:acme/payments-api:environment:prod"
    }
  }
}</pre>`;

const ZT_VAULT = `<pre># Vault database secrets engine: every pod gets its own short-lived Postgres user
vault secrets enable database
vault write database/config/orders \\
  plugin_name=postgresql-database-plugin \\
  connection_url="postgresql://{{username}}:{{password}}@orders-db:5432/orders" \\
  username=vault_admin password=... allowed_roles=orders-ro
vault write -force database/rotate-root/orders     # now only Vault knows the admin password

vault write database/roles/orders-ro db_name=orders default_ttl=1h max_ttl=24h \\
  creation_statements="CREATE ROLE \\"{{name}}\\" LOGIN PASSWORD '{{password}}' VALID UNTIL '{{expiration}}';
                       GRANT SELECT ON ALL TABLES IN SCHEMA public TO \\"{{name}}\\";"

$ vault read database/creds/orders-ro
Key                Value
lease_id           database/creds/orders-ro/7f3kQ2...
lease_duration     1h
lease_renewable    true
password           A1a-xQ9...
username           v-k8s-orders-ro-Xb12...

vault lease renew  database/creds/orders-ro/7f3kQ2...       # extend up to max_ttl
vault lease revoke -prefix database/creds/orders-ro/        # incident: kill every issued cred now

# Pods authenticate with their ServiceAccount token (no secret zero):
vault write auth/kubernetes/role/orders bound_service_account_names=orders \\
  bound_service_account_namespaces=shop token_policies=orders-ro token_ttl=20m</pre>`;

const ZT_ESO = `<pre>apiVersion: external-secrets.io/v1
kind: ClusterSecretStore
metadata: { name: aws-sm }
spec:
  provider:
    aws:
      service: SecretsManager
      region: eu-west-1
      auth: { jwt: { serviceAccountRef: { name: external-secrets, namespace: external-secrets } } }
---
apiVersion: external-secrets.io/v1
kind: ExternalSecret
metadata: { name: stripe, namespace: payments }
spec:
  refreshInterval: 1h                 # picks up rotations; also forceable via annotation
  secretStoreRef: { kind: ClusterSecretStore, name: aws-sm }
  target: { name: stripe, creationPolicy: Owner }
  data:
  - secretKey: STRIPE_API_KEY
    remoteRef: { key: prod/payments/stripe, property: api_key }</pre>`;

const ZT_SPIFFE = `<pre>SPIFFE ID:   spiffe://acme.internal/ns/payments/sa/payments-api
X.509-SVID:  short-lived cert (default ~1h in SPIRE) with that ID in the URI SAN
JWT-SVID:    signed JWT with sub = SPIFFE ID, for L7 / cross-cloud calls

SPIRE server (CA, registration entries) &lt;-- node attestation (AWS IID, k8s PSAT, TPM)
SPIRE agent  (per node)                 &lt;-- workload attestation (k8s ns/sa/pod labels, unix uid)
workload  --Workload API (unix socket)--&gt; gets SVID + trust bundle, auto-rotated</pre>`;

INFRA.lessons.push({
  id: "staff-zero-trust-secrets",
  track: "staff",
  order: 12,
  icon: "🔐",
  level: 3,
  minutes: 24,
  title: { en: "Zero Trust, Workload Identity & Secrets at Scale", he: "Zero Trust, Workload Identity וסודות בקנה מידה" },
  tldr: {
    en: "Stop distributing long-lived secrets. Give every workload a cryptographic identity (cloud workload identity, SPIFFE), exchange it for short-lived credentials (OIDC federation, Vault dynamic secrets), sync the few remaining static secrets from one store (ESO), and make rotation a non-event you rehearse.",
    he: "מפסיקים להפיץ סודות ארוכי-חיים. נותנים לכל workload זהות קריפטוגרפית (cloud workload identity, SPIFFE), מחליפים אותה ב-credentials קצרי-חיים (OIDC federation, Vault dynamic secrets), מסנכרנים את מעט הסודות הסטטיים שנשארו מ-store אחד (ESO), והופכים rotation לאירוע שגרתי שמתרגלים."
  },
  intro: {
    en: `<p>A security scanner sends a message on a Tuesday morning: an AWS access key of yours is in a public repository. Somebody pasted it into a test script two years ago. You open IAM to see what it can do, and it can do a lot. Then comes the question nobody can answer: who else uses this key? If you delete it now, what breaks?</p>
<p>The leak is not the real problem. The real problem is a key that was still valid after two years and belongs to nobody. In this lesson we'll remove such keys one place at a time: from the pods, from the CI, from the database, and finally from the few places where a static secret must stay. At the end you'll be able to plan the same cleanup for your own company.</p>`,
    he: `<p>סורק אבטחה שולח הודעה ביום שלישי בבוקר: access key שלכם ל-AWS נמצא ב-repository ציבורי. מישהו הדביק אותו בסקריפט בדיקה לפני שנתיים. אתה פותח את IAM כדי לראות מה הוא יכול לעשות, והוא יכול הרבה. ואז באה השאלה שאף אחד לא יודע לענות עליה: מי עוד משתמש במפתח הזה? אם תמחק אותו עכשיו, מה יישבר?</p>
<p>הדליפה היא לא הבעיה האמיתית. הבעיה האמיתית היא מפתח שעדיין תקף אחרי שנתיים ולא שייך לאף אחד. בשיעור הזה נסלק מפתחות כאלה, מקום אחרי מקום: מה-pods, מה-CI, מה-database, ובסוף מהמקומות המעטים שבהם סוד סטטי חייב להישאר. בסוף תוכל לתכנן את אותו ניקיון גם בחברה שלך.</p>`
  },
  analogy: {
    en: "Old security is a castle with one gate: once inside, you're trusted, and the master key is copied onto a hundred keychains. Zero trust is a hotel: your face is checked at the desk (identity), you get a key card that opens only your room and expires at checkout (short-lived, scoped credential), and losing it is a non-event — the desk just issues a new one and the old card dies.",
    he: "אבטחה ישנה היא טירה עם שער אחד: ברגע שאתה בפנים סומכים עליך, ומפתח המאסטר משוכפל למאה צרורות. Zero trust הוא מלון: בודקים את הפנים שלך בקבלה (identity), מקבלים כרטיס שפותח רק את החדר שלך ופג ב-checkout (credential קצר-חיים ומוגבל), ואיבוד שלו הוא לא אירוע – הקבלה מנפיקה חדש והכרטיס הישן מת."
  },
  sections: [
    {
      h: { en: "Zero trust in practice: identity is the new perimeter", he: "Zero trust בפועל: הזהות היא ה-perimeter החדש" },
      body: {
        en: `<p>The leaked key worked for everybody who had it, from any place in the world. Nothing checked who was asking. <strong>Zero trust</strong> (NIST SP 800-207) is the opposite idea: being inside the network gives you nothing. Every request is authenticated, authorized and encrypted based on <strong>identity + context</strong>, with least privilege, and this is checked continuously.</p>
<p>That sounds like a slide, so let's turn it into concrete controls for infrastructure:</p>
<ul>
<li><strong>Humans</strong> log in with SSO and phishing-resistant MFA (FIDO2/passkeys). An identity-aware proxy replaces the VPN (Google BeyondCorp/IAP, Cloudflare Access, Teleport, Tailscale). Elevated access is just-in-time: it expires and it's audited.</li>
<li><strong>Workloads</strong> each have their own identity (a Kubernetes SA mapped to a cloud role, or a SPIFFE ID). Services talk over mTLS, and authorization is by identity, not by IP.</li>
<li><strong>Machines and CI</strong> use OIDC federation. The CI proves who it is with a signed token, and the cloud trades it for credentials that live 15-60 minutes. There are no access keys in the CI secrets.</li>
<li><strong>Secrets</strong> that remain have short TTLs, one source of truth, automatic rotation, and an audit record for every read.</li>
</ul>
<p>How do you know you're making progress? Count the <strong>long-lived credentials that exist</strong>: IAM user access keys, SA JSON keys, static DB passwords, PATs. Track the number like a burn-down. Leaked static keys are still one of the most common root causes of cloud breaches, and a credential that expires in an hour is a much smaller prize.</p>
<blockquote>⚠️ Production tip: enforce it with org policy, not good intentions. An AWS SCP that denies <code>iam:CreateAccessKey</code>, the GCP org policy <code>iam.disableServiceAccountKeyCreation</code>, an Azure policy against client secrets on app registrations. Exceptions go through a reviewed allow-list with an expiry date.</blockquote>
<p>Let's start the burn-down with the biggest group, the pods. If a pod has no key, how does it prove who it is?</p>`,
        he: `<p>המפתח שדלף עבד לכל מי שהחזיק בו, מכל מקום בעולם. שום דבר לא בדק מי מבקש. <strong>Zero trust</strong> (NIST SP 800-207) הוא הרעיון ההפוך: העובדה שאתה בתוך הרשת לא נותנת לך כלום. כל בקשה עוברת authentication, authorization והצפנה לפי <strong>זהות + הקשר</strong>, עם least privilege, והבדיקה הזאת נמשכת כל הזמן.</p>
<p>זה נשמע כמו שקף במצגת, אז בוא נהפוך את זה לבקרות קונקרטיות בתשתיות:</p>
<ul>
<li><strong>בני אדם</strong> נכנסים עם SSO ו-MFA עמיד ל-phishing (FIDO2/passkeys). במקום VPN יש identity-aware proxy (Google BeyondCorp/IAP, Cloudflare Access, Teleport, Tailscale). גישה מוגברת ניתנת just-in-time: היא פגה, והיא עוברת audit.</li>
<li><strong>ל-Workloads</strong> יש זהות משלהם (SA של Kubernetes שממופה ל-role בענן, או SPIFFE ID). השירותים מדברים ב-mTLS, וההרשאה היא לפי זהות ולא לפי IP.</li>
<li><strong>מכונות ו-CI</strong> משתמשים ב-OIDC federation. ה-CI מוכיח מי הוא עם token חתום, והענן מחליף אותו ב-credentials שחיים 15-60 דקות. אין access keys ב-secrets של ה-CI.</li>
<li><strong>לסודות</strong> שנשארים יש TTL קצר, מקור אמת אחד, rotation אוטומטי, ורישום audit לכל קריאה.</li>
</ul>
<p>איך יודעים שמתקדמים? סופרים את <strong>ה-credentials ארוכי-החיים שקיימים</strong>: access keys של IAM users, מפתחות JSON של SA, סיסמאות DB סטטיות, PATs. עקוב אחרי המספר כמו אחרי burn-down. מפתחות סטטיים שדלפו הם עדיין אחד ה-root causes הנפוצים לפריצות ענן, ו-credential שפג תוך שעה הוא שלל קטן בהרבה.</p>
<blockquote>⚠️ טיפ לפרודקשן: אכוף את זה עם org policy, לא עם כוונות טובות. ב-AWS זה SCP שחוסם <code>iam:CreateAccessKey</code>, ב-GCP זה ה-org policy <code>iam.disableServiceAccountKeyCreation</code>, וב-Azure זה policy נגד client secrets על app registrations. חריגים עוברים דרך allow-list עם review ותאריך תפוגה.</blockquote>
<p>נתחיל את ה-burn-down בקבוצה הכי גדולה, ה-pods. אם ל-pod אין מפתח, איך הוא מוכיח מי הוא?</p>`
      }
    },
    {
      h: { en: "Workload identity on all three clouds", he: "Workload identity בשלושת העננים" },
      body: {
        en: `<p>Kubernetes already knows who each pod is: it runs with a ServiceAccount. All three clouds use this fact, and the idea is the same. The API server signs a projected ServiceAccount token, a short-lived JWT with <code>sub=system:serviceaccount:ns:sa</code> that is bound to one audience. The cloud trusts this issuer, and exchanges the JWT for temporary credentials.</p>
<p>Your code doesn't change. The default credential chain of the SDK finds the token by itself, from environment variables and a mounted file. What changes is the setup, and that differs per cloud. In each block, look for the place where a namespace and a ServiceAccount are tied to a cloud role:</p>
${ZT_WI}
<p>In all four you wrote the same sentence: "the ServiceAccount <code>payments-api</code> in the namespace <code>payments</code> may be this role". There's no secret in any of them, so you can commit all of it to git.</p>
<p>The differences start to matter when you have many clusters. Look at the last row of the table:</p>
<table>
<tr><th></th><th>EKS Pod Identity</th><th>IRSA</th><th>Azure WI</th><th>GKE WIF</th></tr>
<tr><td>Trust setup</td><td>association via EKS API + agent DaemonSet</td><td>IAM OIDC provider per cluster</td><td>federated credential per (issuer, subject)</td><td>built-in pool PROJECT.svc.id.goog</td></tr>
<tr><td>Scale limit to watch</td><td>associations per cluster</td><td>trust policy size; OIDC providers per account</td><td>federated credentials per identity (20)</td><td>IAM policy bindings size</td></tr>
<tr><td>Reuse a role across clusters</td><td>easy, no trust policy edit</td><td>edit trust policy per cluster</td><td>one credential per cluster issuer</td><td>same pool per project</td></tr>
</table>
<blockquote>💡 Real world: in a fleet of 50 clusters, IRSA makes you add the OIDC issuer of every new cluster to the trust policy of every role, until the trust policy hits its size limit. EKS Pod Identity removes exactly this pain. Migrate role by role, because both can live in the same cluster.</blockquote>
<p>The pods are clean now. But the leaked key was in a script, and scripts usually run in the CI.</p>`,
        he: `<p>Kubernetes כבר יודע מי כל pod: הוא רץ עם ServiceAccount. שלושת העננים משתמשים בעובדה הזאת, והרעיון זהה. ה-API server חותם על projected ServiceAccount token, כלומר JWT קצר-חיים עם <code>sub=system:serviceaccount:ns:sa</code> שמוגבל ל-audience אחד. הענן סומך על ה-issuer הזה, ומחליף את ה-JWT ב-credentials זמניים.</p>
<p>הקוד שלך לא משתנה. ה-default credential chain של ה-SDK מוצא את ה-token לבד, ממשתני סביבה ומקובץ שמחובר ל-pod. מה שמשתנה הוא ההגדרה, והיא שונה בכל ענן. בכל בלוק, חפש את המקום שבו namespace ו-ServiceAccount נקשרים ל-role בענן:</p>
${ZT_WI}
<p>בכל הארבעה כתבת את אותו משפט: "ה-ServiceAccount בשם <code>payments-api</code> ב-namespace בשם <code>payments</code> רשאי להיות ה-role הזה". באף אחד מהם אין סוד, ולכן אפשר לעשות commit להכול.</p>
<p>ההבדלים מתחילים להיות חשובים כשיש הרבה clusters. הסתכל על השורה האחרונה בטבלה:</p>
<table>
<tr><th></th><th>EKS Pod Identity</th><th>IRSA</th><th>Azure WI</th><th>GKE WIF</th></tr>
<tr><td>הקמת אמון</td><td>association דרך EKS API + agent DaemonSet</td><td>IAM OIDC provider לכל cluster</td><td>federated credential לכל (issuer, subject)</td><td>pool מובנה PROJECT.svc.id.goog</td></tr>
<tr><td>מגבלת scale לשים לב אליה</td><td>associations לכל cluster</td><td>גודל trust policy; OIDC providers לכל account</td><td>federated credentials לכל identity (20)</td><td>גודל IAM policy bindings</td></tr>
<tr><td>שימוש חוזר ב-role בין clusters</td><td>קל, בלי לערוך trust policy</td><td>עריכת trust policy לכל cluster</td><td>credential אחד לכל issuer של cluster</td><td>אותו pool לכל project</td></tr>
</table>
<blockquote>💡 מהשטח: ב-fleet של 50 clusters, השיטה של IRSA מכריחה אותך להוסיף את ה-OIDC issuer של כל cluster חדש ל-trust policy של כל role, עד שה-trust policy מגיע למגבלת הגודל. בדיוק את הכאב הזה EKS Pod Identity מסלק. העבר role אחרי role, כי שניהם יכולים לחיות באותו cluster.</blockquote>
<p>ה-pods נקיים עכשיו. אבל המפתח שדלף היה בסקריפט, וסקריפטים רצים בדרך כלל ב-CI.</p>`
      }
    },
    {
      h: { en: "OIDC federation from CI: kill the deploy keys", he: "OIDC federation מה-CI: להרוג את מפתחות ה-deploy" },
      body: {
        en: `<p>The CI is the best place to steal a key from. It can deploy to production, and many people can change what it runs. The good news is that the same trick works here: GitHub Actions, GitLab CI, Buildkite, CircleCI and Azure DevOps can all mint an OIDC token for each job. The cloud checks the signature, the issuer and the claims, and gives credentials to that one job.</p>
<p>The sample has two halves, the workflow and the trust policy. Follow the word <code>prod</code> from the first to the second:</p>
${ZT_GHA}
<p>The workflow asks for a token with <code>id-token: write</code> and says that it runs in the environment <code>prod</code>. GitHub writes this into the <code>sub</code> claim, and AWS accepts only that exact <code>sub</code>. So the <code>sub</code> condition <em>is</em> the security boundary. Everything else in the policy only says "a real GitHub token".</p>
<p>That's why the two common mistakes are both about it:</p>
<ul>
<li><code>StringLike "repo:acme/*"</code>. Now any repo in the org can deploy to production, including the test repo that an intern opened yesterday.</li>
<li>Matching on a branch while workflows of PRs from forks can run.</li>
</ul>
<p>Bind production roles to a GitHub <strong>environment</strong> with required reviewers and branch protection. Then a token for <code>environment:prod</code> can be minted only after somebody approved.</p>
<p>The other clouds follow the same pattern. GCP has Workload Identity Federation pools with an attribute condition such as <code>assertion.repository_owner=='acme'</code>, and Azure has federated credentials on an app registration or a managed identity.</p>
<p>So far everything we replaced talks to a cloud API. Your database password doesn't, and neither does the key of your payment provider. What do we do with those?</p>`,
        he: `<p>ה-CI הוא המקום הכי טוב לגנוב ממנו מפתח. הוא יכול לעשות deploy לפרודקשן, והרבה אנשים יכולים לשנות את מה שהוא מריץ. החדשות הטובות הן שאותו טריק עובד גם כאן: GitHub Actions, GitLab CI, Buildkite, CircleCI ו-Azure DevOps יודעים להנפיק OIDC token לכל job. הענן בודק את החתימה, את ה-issuer ואת ה-claims, ונותן credentials לאותו job בלבד.</p>
<p>בדוגמה יש שני חצאים, ה-workflow וה-trust policy. עקוב אחרי המילה <code>prod</code> מהראשון אל השני:</p>
${ZT_GHA}
<p>ה-workflow מבקש token עם <code>id-token: write</code> ואומר שהוא רץ ב-environment בשם <code>prod</code>. GitHub כותב את זה ב-claim שנקרא <code>sub</code>, ו-AWS מקבל רק את ה-<code>sub</code> המדויק הזה. לכן התנאי על <code>sub</code> <em>הוא</em> גבול האבטחה. כל השאר ב-policy אומר רק "זה token אמיתי של GitHub".</p>
<p>לכן גם שתי הטעויות הנפוצות קשורות אליו:</p>
<ul>
<li><code>StringLike "repo:acme/*"</code>. עכשיו כל repo בארגון יכול לעשות deploy לפרודקשן, כולל repo הבדיקות שמתמחה פתח אתמול.</li>
<li>התאמה לפי branch, כשאפשר להריץ workflows של PRs מ-forks.</li>
</ul>
<p>קשור roles של פרודקשן ל-<strong>environment</strong> ב-GitHub עם required reviewers ו-branch protection. ככה token של <code>environment:prod</code> יונפק רק אחרי שמישהו אישר.</p>
<p>בעננים האחרים התבנית זהה. ב-GCP יש Workload Identity Federation pools עם attribute condition כמו <code>assertion.repository_owner=='acme'</code>, וב-Azure יש federated credentials על app registration או על managed identity.</p>
<p>עד עכשיו כל מה שהחלפנו מדבר עם API של ענן. הסיסמה של ה-database שלך לא, וגם לא המפתח של ספק התשלומים. מה עושים איתם?</p>`
      }
    },
    {
      h: { en: "Vault, External Secrets Operator and SPIFFE/SPIRE", he: "Vault, External Secrets Operator ו-SPIFFE/SPIRE" },
      body: {
        en: `<p>For the database there's a surprising answer: don't store the password, create one when it's needed. This is what <strong>HashiCorp Vault</strong> does best (BSL-licensed since 2023, now part of IBM; <strong>OpenBao</strong> is the open-source fork under the Linux Foundation). Its <em>dynamic secrets</em> are credentials created on demand, unique to each consumer, with a <strong>lease</strong> that expires or can be revoked.</p>
<p>Read the sample as a story. Vault gets the admin password once and replaces it, it learns how to create a user, and then a pod asks for one:</p>
${ZT_VAULT}
<p>The username belongs to one pod only, so the audit log of the database tells you exactly which pod ran a query. And if something leaks, the whole incident response is one <code>revoke -prefix</code>. Compare that with our Tuesday morning.</p>
<p>The price is that Vault is now tier-0. Run it HA (integrated Raft storage, 3 or 5 nodes), auto-unseal it with the cloud KMS, and plan for "Vault is down": apps with a cached lease continue to run, but new pods can't start.</p>
<p>Some secrets can't be dynamic. The API key of a third party is a static string that they gave you. For these, the <strong>External Secrets Operator</strong> is the pragmatic bridge. The source of truth stays in AWS Secrets Manager, Azure Key Vault, GCP Secret Manager or Vault, and ESO copies it into a Kubernetes Secret on a schedule. The first object says where the store is, and the second says which secret to bring:</p>
${ZT_ESO}
<p>ESO itself logs in to AWS with workload identity, so we didn't add a new key in order to protect the old ones. And <code>refreshInterval</code> means that a rotated key reaches the cluster within an hour.</p>
<p>What about workloads outside Kubernetes, or in several clouds? <strong>SPIFFE/SPIRE</strong> gives them one identity format that doesn't depend on the platform. It's useful when the CA inside your mesh isn't enough: multi-cluster, VMs, federation between organizations. Istio and Linkerd already issue IDs in SPIFFE format, and SPIRE is the standalone implementation. Here is how a workload gets its identity, from top to bottom:</p>
${ZT_SPIFFE}
<p>Again the workload never holds a long-lived secret. The agent checks what it is, and gives it a certificate for about an hour.</p>
<p>For everything that still rotates, design each consumer to accept <strong>two valid credentials at once</strong> (dual secrets, an overlap window). Reload without a restart, by watching the file or with Stakater's Reloader, which rolls the pods when a Secret changes. And rehearse it, because a rotation you've never done is a future outage.</p>
<p>Now return to the message from the scanner. The script uses OIDC, so there is no key to paste. The pods have identities. The database users live for an hour. The Stripe key can still leak, but you know where it's kept, who reads it and how to replace it, because you practised last month. And "who else uses this key?" has an answer.</p>
<p>What to remember: the best secret is the one that doesn't exist, and the second best expires soon. To check that the code running with these identities is really yours, continue with <a href="#/lesson/staff-supply-chain">the software supply chain</a>. For identity between services, read <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`,
        he: `<p>ל-database יש תשובה מפתיעה: אל תשמור את הסיסמה, צור אחת כשצריך אותה. את זה <strong>HashiCorp Vault</strong> עושה הכי טוב (ברישיון BSL מאז 2023, היום חלק מ-IBM; <strong>OpenBao</strong> הוא ה-fork הפתוח תחת Linux Foundation). ה-<em>dynamic secrets</em> שלו הם credentials שנוצרים לפי דרישה, ייחודיים לכל צרכן, עם <strong>lease</strong> שפג או שאפשר לבטל.</p>
<p>קרא את הדוגמה כמו סיפור. Vault מקבל את סיסמת האדמין פעם אחת ומחליף אותה, לומד איך יוצרים משתמש, ואז pod מבקש אחד:</p>
${ZT_VAULT}
<p>שם המשתמש שייך ל-pod אחד בלבד, ולכן ה-audit log של ה-database מספר בדיוק איזה pod הריץ שאילתה. ואם משהו דולף, כל התגובה לאירוע היא <code>revoke -prefix</code> אחד. השווה את זה ליום שלישי בבוקר שלנו.</p>
<p>המחיר הוא ש-Vault הוא עכשיו tier-0. הרץ אותו ב-HA (עם Raft storage מובנה, 3 או 5 nodes), עשה auto-unseal עם ה-KMS של הענן, ותכנן מה קורה כש-Vault למטה: אפליקציות עם lease שמור ממשיכות לרוץ, אבל pods חדשים לא יכולים לעלות.</p>
<p>יש סודות שלא יכולים להיות דינמיים. ה-API key של צד שלישי הוא מחרוזת סטטית שהם נתנו לך. בשבילם, <strong>External Secrets Operator</strong> הוא הגשר הפרגמטי. מקור האמת נשאר ב-AWS Secrets Manager, ב-Azure Key Vault, ב-GCP Secret Manager או ב-Vault, ו-ESO מעתיק אותו ל-Secret של Kubernetes לפי לוח זמנים. האובייקט הראשון אומר איפה ה-store, והשני אומר איזה סוד להביא:</p>
${ZT_ESO}
<p>גם ESO עצמו נכנס ל-AWS עם workload identity, כך שלא הוספנו מפתח חדש כדי להגן על הישנים. ו-<code>refreshInterval</code> אומר שמפתח שהוחלף מגיע ל-cluster תוך שעה.</p>
<p>ומה עם workloads מחוץ ל-Kubernetes, או בכמה עננים? <strong>SPIFFE/SPIRE</strong> נותן להם פורמט זהות אחד שלא תלוי בפלטפורמה. הוא שימושי כשה-CA שבתוך ה-mesh לא מספיק: כמה clusters, או VMs, או federation בין ארגונים. Istio ו-Linkerd כבר מנפיקים IDs בפורמט של SPIFFE, ו-SPIRE הוא המימוש העצמאי. ככה workload מקבל את הזהות שלו, מלמעלה למטה:</p>
${ZT_SPIFFE}
<p>גם כאן ה-workload אף פעם לא מחזיק סוד ארוך-חיים. ה-agent בודק מה הוא, ונותן לו תעודה לשעה בערך.</p>
<p>בכל מה שעדיין עובר rotation, תכנן כל צרכן כך שיקבל <strong>שני credentials תקפים במקביל</strong> (dual secrets, חלון חפיפה). עשה reload בלי restart, עם watch על הקובץ או עם Reloader של Stakater, שמגלגל את ה-pods כשה-Secret משתנה. ותתרגל את זה, כי rotation שמעולם לא עשית הוא outage עתידי.</p>
<p>עכשיו חזור להודעה מהסורק. הסקריפט משתמש ב-OIDC, ולכן אין מפתח להדביק. ל-pods יש זהויות. המשתמשים ב-database חיים שעה. המפתח של Stripe עדיין יכול לדלוף, אבל אתה יודע איפה הוא נשמר, מי קורא אותו ואיך מחליפים אותו, כי תרגלת את זה בחודש שעבר. ולשאלה "מי עוד משתמש במפתח הזה?" יש תשובה.</p>
<p>מה לזכור: הסוד הכי טוב הוא זה שלא קיים, והשני הכי טוב הוא זה שפג בקרוב. כדי לוודא שהקוד שרץ עם הזהויות האלה הוא באמת שלך, המשך אל השיעור על <a href="#/lesson/staff-supply-chain">software supply chain</a>. על זהות בין שירותים, קרא את השיעור על <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`
      }
    }
  ],
  diagram: "pod (SA token, JWT, aud=sts) --> cloud STS: verify issuer/sub --> temp creds (1h)\nGitHub job (OIDC token, sub=repo:acme/api:environment:prod) --> AssumeRoleWithWebIdentity --> deploy\npod --k8s auth--> Vault --> dynamic DB user (lease 1h) --> Postgres (revoke on incident)",
  handsOn: [
    { cmd: "kubectl exec deploy/payments-api -- sh -c 'cat /var/run/secrets/eks.amazonaws.com/serviceaccount/token | cut -d. -f2 | base64 -d 2>/dev/null; echo'", what: { en: "Decode the projected token's payload (IRSA path) — check iss, sub, aud and exp.", he: "מפענחים את ה-payload של ה-projected token (נתיב IRSA) – בודקים iss, sub, aud ו-exp." } },
    { cmd: "aws iam list-users --query 'Users[].UserName' --output text | xargs -n1 aws iam list-access-keys --user-name", what: { en: "Inventory long-lived IAM access keys — the burn-down list for zero trust.", he: "מלאי של IAM access keys ארוכי-חיים – רשימת ה-burn-down ל-zero trust." } },
    { cmd: "vault read database/creds/orders-ro && vault list sys/leases/lookup/database/creds/orders-ro", what: { en: "Issue a dynamic DB credential and list active leases for the role.", he: "מנפיקים credential דינמי ל-DB ומציגים את ה-leases הפעילים של ה-role." } },
    { cmd: "kubectl get externalsecret -A -o custom-columns=NS:.metadata.namespace,NAME:.metadata.name,READY:.status.conditions[0].status,REFRESHED:.status.refreshTime", what: { en: "Find ExternalSecrets that failed to sync before an app restarts with a stale secret.", he: "מוצאים ExternalSecrets שנכשלו בסנכרון לפני שאפליקציה עולה מחדש עם סוד ישן." } }
  ],
  mnemonic: { en: "WISE: Who are you (identity), Issue short-lived, Single source of truth, Exercise rotation.", he: "WISE: Who are you (זהות), Issue קצר-חיים, Single source of truth, Exercise rotation (לתרגל)." },
  pitfalls: [
    { en: "OIDC trust with a wildcard sub (repo:acme/*) — any repo or fork workflow in the org can assume the production role.", he: "אמון OIDC עם sub עם wildcard (repo:acme/*) – כל repo או workflow מ-fork בארגון יכולים לקחת את ה-role של פרודקשן." },
    { en: "Putting secrets in Git 'encrypted' with base64 Kubernetes Secrets — base64 is encoding, not encryption. Use ESO/Sealed Secrets/SOPS and enable etcd encryption with KMS.", he: "לשים סודות ב-Git 'מוצפנים' כ-Secrets של Kubernetes ב-base64 – base64 זה קידוד, לא הצפנה. משתמשים ב-ESO/Sealed Secrets/SOPS ומפעילים הצפנת etcd עם KMS." },
    { en: "Vault as a single point of failure with 24h leases and no caching plan: when Vault is down at lease expiry, everything fails at once.", he: "Vault כ-single point of failure עם leases של 24 שעות ובלי תוכנית caching: כש-Vault למטה בזמן תפוגת ה-lease, הכל נופל בבת אחת." },
    { en: "Rotating a secret that apps read only at startup: the new value sits in the Secret, pods keep the old one until the old one is revoked — then they all fail.", he: "לעשות rotation לסוד שאפליקציות קוראות רק בעלייה: הערך החדש יושב ב-Secret, ה-pods ממשיכים עם הישן עד שהישן מבוטל – ואז כולם נופלים." }
  ],
  interview: [
    {
      q: { en: "A static AWS access key with admin rights leaked to a public repo 20 minutes ago. Walk through your response and the long-term fix.", he: "Access key סטטי של AWS עם הרשאות admin דלף ל-repo ציבורי לפני 20 דקות. עבור על התגובה ועל התיקון לטווח ארוך." },
      a: { en: "Contain first: deactivate the key (not delete — keep it for forensics), attach an explicit deny-all policy to the user, and revoke active sessions (deny on aws:TokenIssueTime older than now for roles it may have assumed). Investigate with CloudTrail by access key ID across all regions: new IAM users/keys/roles, EC2 in odd regions (crypto mining), S3 GetObject bursts, changes to CloudTrail itself. Eradicate any persistence found. Long term: remove IAM users with keys entirely — CI via OIDC federation, humans via SSO with short sessions, workloads via Pod Identity; SCP denying access-key creation; secret scanning with push protection; and a metric of remaining static credentials reported monthly.", he: "קודם מכילים: מבטלים את המפתח (deactivate, לא delete – שומרים לפורנזיקה), מצמידים ל-user policy של deny-all מפורש, ומבטלים sessions פעילים (deny על aws:TokenIssueTime ישן מעכשיו ל-roles שאולי הוא לקח). חוקרים ב-CloudTrail לפי access key ID בכל ה-regions: IAM users/keys/roles חדשים, EC2 ב-regions מוזרים (כריית קריפטו), פרצי S3 GetObject, שינויים ב-CloudTrail עצמו. מנקים כל persistence שנמצא. לטווח ארוך: מעלימים IAM users עם מפתחות לגמרי – CI דרך OIDC federation, בני אדם דרך SSO עם sessions קצרים, workloads דרך Pod Identity; SCP שחוסם יצירת access keys; secret scanning עם push protection; ומדד של credentials סטטיים שנשארו שמדווח כל חודש." }
    },
    {
      q: { en: "Vault dynamic secrets vs External Secrets Operator syncing from a cloud secret manager — how do you choose?", he: "Vault dynamic secrets מול External Secrets Operator שמסנכרן מ-secret manager של הענן – איך בוחרים?" },
      a: { en: "They solve different problems. If the target system supports it (databases, cloud IAM, PKI), dynamic secrets beat any static secret: unique per consumer, short TTL, instant revocation. But Vault is a tier-0 system you must run, scale and secure, and apps need lease renewal logic or an agent. ESO + a managed secret manager is cheap to operate and fits third-party API keys that can't be dynamic, with rotation done by the provider (e.g. Secrets Manager rotation Lambdas). Many orgs run both: managed store + ESO by default, Vault (or OpenBao) for DB credentials and internal PKI where the risk justifies it. And for cloud resources, prefer workload identity — no secret at all beats any secret.", he: "הם פותרים בעיות שונות. אם מערכת היעד תומכת (databases, cloud IAM, PKI), dynamic secrets עדיפים על כל סוד סטטי: ייחודי לכל צרכן, TTL קצר, ביטול מיידי. אבל Vault הוא מערכת tier-0 שצריך להריץ, להגדיל ולאבטח, ואפליקציות צריכות לוגיקה של חידוש lease או agent. ESO + secret manager מנוהל זול לתפעול ומתאים ל-API keys של צד שלישי שלא יכולים להיות דינמיים, עם rotation שהספק עושה (למשל Lambdas של rotation ב-Secrets Manager). הרבה ארגונים מריצים את שניהם: store מנוהל + ESO כברירת מחדל, Vault (או OpenBao) ל-credentials של DB ול-PKI פנימי איפה שהסיכון מצדיק. ולמשאבי ענן מעדיפים workload identity – אין סוד בכלל עדיף על כל סוד." }
    },
    {
      q: { en: "Design secret rotation for a DB password used by 30 services without downtime.", he: "תכנן rotation לסיסמת DB שמשמשת 30 שירותים בלי downtime." },
      a: { en: "First question why 30 services share one password — split into per-service roles, ideally dynamic. For the rotation itself use the two-credential pattern: create user_b (or a second password slot), publish it to the secret store, let ESO/agents sync and apps hot-reload or roll (track which pods use which credential via pg_stat_activity.usename), wait until all connections use the new one, then revoke the old one. Automate it, make it periodic (e.g. every 30 days), and alert when any consumer still uses the old credential before revocation. Connection pools must recycle connections (max lifetime) or old sessions survive revocation.", he: "קודם שואלים למה 30 שירותים חולקים סיסמה אחת – מפצלים ל-roles לכל שירות, באידיאל דינמיים. ל-rotation עצמו משתמשים בתבנית שני ה-credentials: יוצרים user_b (או slot שני לסיסמה), מפרסמים ל-secret store, נותנים ל-ESO/agents לסנכרן ולאפליקציות לעשות hot-reload או roll (עוקבים איזה pod משתמש באיזה credential דרך pg_stat_activity.usename), מחכים שכל ה-connections על החדש, ורק אז מבטלים את הישן. עושים את זה אוטומטי ומחזורי (למשל כל 30 יום), ומתריעים כשצרכן כלשהו עדיין משתמש בישן לפני הביטול. Connection pools חייבים למחזר connections (max lifetime), אחרת sessions ישנים שורדים את הביטול." }
    }
  ],
  quiz: [
    {
      q: { en: "In a GitHub Actions → AWS OIDC trust policy, which condition prevents other repositories from assuming the role?", he: "ב-trust policy של OIDC מ-GitHub Actions ל-AWS, איזה תנאי מונע מ-repos אחרים לקחת את ה-role?" },
      options: [
        { en: "aud = sts.amazonaws.com", he: "aud = sts.amazonaws.com" },
        { en: "sub = repo:acme/payments-api:environment:prod", he: "sub = repo:acme/payments-api:environment:prod" },
        { en: "The OIDC provider thumbprint", he: "ה-thumbprint של ה-OIDC provider" },
        { en: "permissions: id-token: write", he: "permissions: id-token: write" }
      ], answer: 1,
      explain: { en: "aud is the same for every GitHub workflow targeting AWS. The sub claim identifies repo + ref/environment and is the actual authorization boundary.", he: "aud זהה לכל workflow של GitHub שפונה ל-AWS. ה-claim של sub מזהה repo + ref/environment והוא גבול ה-authorization האמיתי." }
    },
    {
      q: { en: "What makes a Vault dynamic database secret safer than a static password in a secret manager?", he: "מה הופך dynamic database secret של Vault לבטוח יותר מסיסמה סטטית ב-secret manager?" },
      options: [
        { en: "It is encrypted with AES-256", he: "הוא מוצפן ב-AES-256" },
        { en: "It is unique per consumer, expires with its lease and can be revoked instantly", he: "הוא ייחודי לכל צרכן, פג עם ה-lease שלו ואפשר לבטל אותו מיד" },
        { en: "It never needs network access", he: "הוא אף פעם לא צריך גישת רשת" },
        { en: "Kubernetes can't read it", he: "Kubernetes לא יכול לקרוא אותו" }
      ], answer: 1,
      explain: { en: "Uniqueness gives attribution, TTL limits the value of a leak, and lease revocation gives a one-command incident response.", he: "ייחודיות נותנת שיוך, TTL מגביל את ערך הדליפה, וביטול lease נותן תגובה לאירוע בפקודה אחת." }
    },
    {
      q: { en: "Your fleet is 60 EKS clusters and IRSA trust policies keep hitting size limits. What is the natural fix?", he: "ה-fleet שלך הוא 60 clusters של EKS ו-trust policies של IRSA כל הזמן נתקעים במגבלות גודל. מה התיקון הטבעי?" },
      options: [
        { en: "Create one IAM user per cluster", he: "ליצור IAM user לכל cluster" },
        { en: "Move to EKS Pod Identity associations, which don't need per-cluster OIDC entries in trust policies", he: "לעבור ל-associations של EKS Pod Identity, שלא צריכים רשומת OIDC לכל cluster ב-trust policies" },
        { en: "Use node instance roles for all pods", he: "להשתמש ב-instance roles של ה-nodes לכל ה-pods" },
        { en: "Store access keys in ExternalSecrets", he: "לשמור access keys ב-ExternalSecrets" }
      ], answer: 1,
      explain: { en: "Pod Identity trusts the pods.eks.amazonaws.com service principal; associations live in the EKS API, so roles are reusable across clusters without trust policy edits. Node roles would give every pod the union of permissions.", he: "Pod Identity סומך על ה-service principal של pods.eks.amazonaws.com; ה-associations חיים ב-EKS API, אז roles ניתנים לשימוש חוזר בין clusters בלי לערוך trust policy. Node roles היו נותנים לכל pod את איחוד ההרשאות." }
    },
    {
      q: { en: "What is a SPIFFE ID?", he: "מה זה SPIFFE ID?" },
      options: [
        { en: "A Kubernetes ServiceAccount token", he: "Token של ServiceAccount ב-Kubernetes" },
        { en: "A URI like spiffe://trust-domain/path identifying a workload, carried in an X.509 or JWT SVID", he: "URI כמו spiffe://trust-domain/path שמזהה workload, ונישא ב-SVID מסוג X.509 או JWT" },
        { en: "A Vault lease identifier", he: "מזהה של lease ב-Vault" },
        { en: "An AWS IAM role ARN", he: "ARN של IAM role ב-AWS" }
      ], answer: 1,
      explain: { en: "SPIFFE standardises workload identity as a URI inside short-lived SVIDs; SPIRE, Istio and Linkerd issue them.", he: "SPIFFE מתקנן workload identity כ-URI בתוך SVIDs קצרי-חיים; SPIRE, Istio ו-Linkerd מנפיקים אותם." }
    }
  ],
  related: ["cloud-iam-security", "k8s-security-policy", "k8s-config", "cloud-cicd", "staff-supply-chain", "staff-service-mesh"]
});
}

// ---------------------------------------------------------------------------
// 13. Software supply chain security
// ---------------------------------------------------------------------------
{
const SC_FLOW = `<pre>source ──► build ──► artifact ──► registry ──► deploy (admission) ──► runtime
  │          │          │             │              │
  │          │          ├─ SBOM (syft)│              ├─ verify signature identity
  │          │          ├─ scan (trivy/grype)        ├─ verify provenance (SLSA)
  │          ├─ provenance: who/what/how built       ├─ verify SBOM/vuln attestation
  │          └─ ephemeral, isolated runner           └─ reject tags, require digests
  └─ signed commits, branch protection, 2-person review, pinned deps</pre>`;

const SC_SBOM = `<pre># SBOM: what is inside the image (packages, versions, licenses, PURLs)
syft ghcr.io/acme/api@sha256:9b2f... -o spdx-json=sbom.spdx.json -o cyclonedx-json=sbom.cdx.json

# Scan the image (or the SBOM) and fail CI on fixable HIGH/CRITICAL
trivy image --severity HIGH,CRITICAL --ignore-unfixed --exit-code 1 ghcr.io/acme/api@sha256:9b2f...
grype sbom:./sbom.spdx.json --fail-on high --only-fixed

ghcr.io/acme/api (debian 12.7)
Total: 3 (HIGH: 2, CRITICAL: 1)
| Library   | Vulnerability  | Severity | Installed | Fixed     |
| libssl3   | CVE-2024-XXXXX | CRITICAL | 3.0.14-1  | 3.0.15-1  |
...

# Triage tooling: VEX statements mark CVEs "not_affected" (e.g. vulnerable code not reachable)
trivy image --vex ./vex.openvex.json ghcr.io/acme/api@sha256:9b2f...</pre>`;

const SC_SIGN = `<pre># .github/workflows/release.yml: keyless signing, SBOM + provenance attestations
permissions: { id-token: write, contents: read, packages: write, attestations: write }
steps:
- id: build
  uses: docker/build-push-action@v6
  with: { push: true, tags: "ghcr.io/acme/api:\${{ github.ref_name }}" }
- uses: sigstore/cosign-installer@v3
- run: |
    IMG=ghcr.io/acme/api@\${{ steps.build.outputs.digest }}
    cosign sign --yes "$IMG"                         # Fulcio cert from the job's OIDC identity, logged in Rekor
    syft "$IMG" -o spdx-json=sbom.json
    cosign attest --yes --type spdxjson --predicate sbom.json "$IMG"
- uses: actions/attest-build-provenance@v2          # SLSA provenance via GitHub artifact attestations
  with: { subject-name: ghcr.io/acme/api, subject-digest: "\${{ steps.build.outputs.digest }}", push-to-registry: true }

# Verify: pin WHO signed (workflow identity) and WHICH issuer, not just "is signed"
cosign verify ghcr.io/acme/api@sha256:9b2f... \\
  --certificate-oidc-issuer https://token.actions.githubusercontent.com \\
  --certificate-identity-regexp '^https://github.com/acme/api/\\.github/workflows/release\\.yml@refs/tags/v[0-9.]+$'

gh attestation verify oci://ghcr.io/acme/api@sha256:9b2f... --owner acme</pre>`;

const SC_KYVERNO = `<pre>apiVersion: policies.kyverno.io/v1
kind: ImageValidatingPolicy
metadata: { name: verify-acme-images }
spec:
  validationActions: [Deny]             # start with [Audit]
  webhookConfiguration: { timeoutSeconds: 15 }
  matchConstraints:
    resourceRules:
    - { apiGroups: [""], apiVersions: [v1], operations: [CREATE, UPDATE], resources: [pods] }
  matchImageReferences:
  - glob: "ghcr.io/acme/*"
  validationConfigurations:
    mutateDigest: true                  # rewrite tag -&gt; digest in the admitted pod
    verifyDigest: true
  attestors:
  - name: release
    cosign:
      keyless:
        identities:
        - issuer: https://token.actions.githubusercontent.com
          subjectRegExp: '^https://github.com/acme/.+/\\.github/workflows/release\\.yml@refs/tags/v.*$'
      ctlog: { url: https://rekor.sigstore.dev }
  attestations:
  - name: provenance
    intoto: { type: https://slsa.dev/provenance/v1 }
  validations:
  - message: "Image must be signed by our release workflow."
    expression: >-
      images.containers.map(image, verifyImageSignatures(image, [attestors.release])).all(e, e &gt; 0)
  - message: "Image must have signed SLSA provenance."
    expression: >-
      images.containers.map(image,
        verifyAttestationSignatures(image, attestations.provenance, [attestors.release])).all(e, e &gt; 0)
  - message: "Image must be built from a repository of ours."
    expression: >-
      images.containers.map(image, extractPayload(image, attestations.provenance)
        .predicate.buildDefinition.externalParameters.workflow.repository
        .startsWith('https://github.com/acme/')).all(e, e)</pre>`;

const SC_PIN = `<pre># Dockerfile: base image pinned by digest (tag kept as a comment for humans/Renovate)
FROM golang:1.25@sha256:2c8b...a91f AS build
FROM gcr.io/distroless/static-debian13@sha256:7e5c...0d3a

# GitHub Actions: pin third-party actions to a full commit SHA (tags are mutable)
- uses: tj-actions/changed-files@a1b2c3d4e5f60718293a4b5c6d7e8f9012345678  # v46.0.1

# Lockfiles + hash checking
pip install --require-hashes -r requirements.txt
npm ci            # fails if package-lock.json and package.json disagree
go mod verify     # checks module hashes against go.sum</pre>`;

INFRA.lessons.push({
  id: "staff-supply-chain",
  track: "staff",
  order: 13,
  icon: "⛓️",
  level: 3,
  minutes: 24,
  title: { en: "Software Supply Chain: SBOM, Signing, SLSA & Admission", he: "Software Supply Chain: SBOM, חתימות, SLSA ו-Admission" },
  tldr: {
    en: "Know what's in it (SBOM), know it's not vulnerable (scan + VEX), know who built it and how (signed SLSA provenance), and refuse to run anything that can't prove all three (image verification at admission, on digests). Pin every dependency by digest or hash — tags are mutable promises.",
    he: "יודעים מה יש בפנים (SBOM), יודעים שזה לא פגיע (סריקה + VEX), יודעים מי בנה ואיך (SLSA provenance חתום), ומסרבים להריץ כל דבר שלא מוכיח את שלושתם (אימות images ב-admission, לפי digests). מצמידים כל תלות לפי digest או hash – tags הם הבטחות שאפשר לשנות."
  },
  intro: {
    en: `<p>Nobody attacked your servers. Your code was reviewed, the tests passed and the deploy was green. But one step in the pipeline uses a popular GitHub Action, written as <code>@v45</code>. Last night somebody took over that action and moved the tag to a different commit. This morning your CI ran it, and printed its own secrets to the build log.</p>
<p>You didn't change a line. You only trusted a name that somebody else can move. In this lesson we'll walk the whole road from source to the running pod and ask one question at each step: how do I know this is what I think it is? By the end, the cluster itself will refuse an image that can't answer.</p>`,
    he: `<p>אף אחד לא תקף את השרתים שלך. הקוד עבר review, הטסטים עברו וה-deploy היה ירוק. אבל צעד אחד ב-pipeline משתמש ב-GitHub Action פופולרי, שכתוב אצלך בתור <code>@v45</code>. אתמול בלילה מישהו השתלט על ה-action והזיז את ה-tag ל-commit אחר. הבוקר ה-CI שלך הריץ אותו, והדפיס את הסודות של עצמו ללוג של ה-build.</p>
<p>לא שינית שורה. רק סמכת על שם שמישהו אחר יכול להזיז. בשיעור הזה נלך לאורך כל הדרך, מה-source ועד ל-pod שרץ, ובכל צעד נשאל שאלה אחת: איך אני יודע שזה מה שאני חושב שזה? בסוף, ה-cluster עצמו יסרב ל-image שלא יודע לענות.</p>`
  },
  analogy: {
    en: "Food safety. The ingredients label is the SBOM. The health inspection is the vulnerability scan. The sealed packaging with a tamper-evident sticker from a certified factory is the signature plus provenance. And the supermarket that refuses any delivery without the seal and certificate is your admission controller. A label alone doesn't stop someone from swapping the contents in the truck.",
    he: "בטיחות מזון. רשימת הרכיבים היא ה-SBOM. ביקורת משרד הבריאות היא סריקת הפגיעויות. האריזה האטומה עם מדבקת \"נפתח = נפגע\" ממפעל מוסמך היא החתימה וה-provenance. והסופר שמסרב לכל משלוח בלי חותם ותעודה הוא ה-admission controller. תווית לבד לא מונעת ממישהו להחליף את התכולה במשאית."
  },
  sections: [
    {
      h: { en: "The threat model: every arrow is an attack surface", he: "ה-threat model: כל חץ הוא משטח תקיפה" },
      body: {
        en: `<p>The story above really happened, to <code>tj-actions/changed-files</code> in 2025. It's one of a family. Supply chain attacks hit the steps between what the developer meant and what runs in production:</p>
<ul>
<li><strong>Compromised dependencies:</strong> event-stream, the backdoor in xz-utils in 2024, malicious typosquats on npm and PyPI.</li>
<li><strong>Compromised build systems:</strong> SolarWinds, and the bash uploader of Codecov.</li>
<li><strong>Hijacked CI actions:</strong> tags moved to a commit that dumped the CI secrets.</li>
<li><strong>Registry tampering:</strong> an image tag that was moved to a malicious image.</li>
</ul>
<p>Put them on a map and each one lands on an arrow. In this drawing the top line is the road, and under each station are the controls that protect it:</p>
${SC_FLOW}
<p>Each control answers a different question. SBOM and scanning tell you <em>what's inside</em>. Signing tells you it's <em>intact, and who made it</em>. Provenance tells you <em>how it was built and from which source</em>. Admission is the <em>enforcement</em>, and pinning gives you <em>immutability</em>.</p>
<p>You need them together, because each one alone is weak. An image that was built from a poisoned dependency and then signed is still poisoned, just with a nice signature. So let's go one by one, and start with the simplest question: what is actually in this image?</p>`,
        he: `<p>הסיפור למעלה באמת קרה, ל-<code>tj-actions/changed-files</code> ב-2025. הוא אחד ממשפחה. מתקפות supply chain פוגעות בצעדים שבין מה שהמפתח התכוון למה שרץ בפרודקשן:</p>
<ul>
<li><strong>תלויות שנפרצו:</strong> event-stream, ה-backdoor ב-xz-utils ב-2024, וגם typosquats זדוניים ב-npm וב-PyPI.</li>
<li><strong>מערכות build שנפרצו:</strong> SolarWinds, וה-bash uploader של Codecov.</li>
<li><strong>CI actions שנחטפו:</strong> tags שהוזזו ל-commit שהדפיס את סודות ה-CI.</li>
<li><strong>שינוי ב-registry:</strong> tag של image שהוזז ל-image זדוני.</li>
</ul>
<p>שים אותן על מפה, וכל אחת נופלת על חץ. בציור הזה השורה העליונה היא הדרך, ומתחת לכל תחנה נמצאות הבקרות ששומרות עליה:</p>
${SC_FLOW}
<p>כל בקרה עונה על שאלה אחרת. SBOM וסריקה אומרים <em>מה יש בפנים</em>. חתימה אומרת שזה <em>שלם, ומי עשה את זה</em>. provenance אומר <em>איך זה נבנה ומאיזה source</em>. admission הוא ה<em>אכיפה</em>, ו-pinning נותן <em>immutability</em>.</p>
<p>צריך את כולן ביחד, כי כל אחת לבד חלשה. image שנבנה מתלות מורעלת ואז נחתם הוא עדיין מורעל, רק עם חתימה יפה. אז נעבור אחת אחת, ונתחיל בשאלה הכי פשוטה: מה בעצם נמצא ב-image הזה?</p>`
      }
    },
    {
      h: { en: "SBOMs and vulnerability scanning without drowning", he: "SBOMs וסריקת פגיעויות בלי לטבוע" },
      body: {
        en: `<p>Remember the day of Log4Shell? Everybody asked the same thing, "do we have it?", and many companies needed a week of grepping to answer. An <strong>SBOM</strong> (in SPDX or CycloneDX format) is a list of every component in the image, each with a package URL such as <code>pkg:deb/debian/libssl3@3.0.14-1</code>. If you store one per image, "which running images contain log4j-core 2.14?" becomes a query.</p>
<p>The same list can go into a vulnerability scanner. Follow the sample from top to bottom: create the list, scan, and then record a decision about a CVE that isn't relevant.</p>
${SC_SBOM}
<p>Turning on a scanner is easy. The hard part is that on the first day it finds hundreds of CVEs, and in the second week somebody turns it off. This policy is one that teams can live with:</p>
<ul>
<li><strong>Block only what can be fixed.</strong> In CI, fail on <strong>fixable</strong> HIGH/CRITICAL in <em>new</em> images, and report the rest. Blocking on CVEs without a fix teaches people to disable the scanner.</li>
<li><strong>Rescan what is running.</strong> An image that's clean today has CVEs next month. Trivy Operator does this, or the scanner of your registry (ECR enhanced scanning, Artifact Registry, ACR with Defender).</li>
<li><strong>Ship less.</strong> Minimal base images in the style of distroless, chiseled or Wolfi routinely take the CVE count from hundreds to almost zero. The cheapest vulnerability to handle is in the package you didn't ship.</li>
<li><strong>Write decisions down with VEX</strong> ("not_affected: vulnerable_code_not_in_execute_path"), so the same CVE isn't discussed again in every repo.</li>
<li><strong>Set an SLA by severity</strong>, for example fixable CRITICAL within 7 days and HIGH within 30, and track it as a metric.</li>
</ul>
<p>Now you know what's in the image you scanned. But is it the image that will run? Somebody could replace it on the way.</p>`,
        he: `<p>זוכר את היום של Log4Shell? כולם שאלו אותו דבר, "יש לנו את זה?", והרבה חברות היו צריכות שבוע של grep כדי לענות. <strong>SBOM</strong> (בפורמט SPDX או CycloneDX) הוא רשימה של כל הרכיבים ב-image, כל אחד עם package URL כמו <code>pkg:deb/debian/libssl3@3.0.14-1</code>. אם שומרים אחד לכל image, השאלה "אילו images שרצים מכילים log4j-core 2.14?" הופכת לשאילתה.</p>
<p>את אותה רשימה אפשר לתת לסורק פגיעויות. עקוב אחרי הדוגמה מלמעלה למטה: יוצרים את הרשימה, סורקים, ואז מתעדים החלטה על CVE שלא רלוונטי.</p>
${SC_SBOM}
<p>להפעיל סורק זה קל. החלק הקשה הוא שביום הראשון הוא מוצא מאות CVEs, ובשבוע השני מישהו מכבה אותו. זאת מדיניות שצוותים יכולים לחיות איתה:</p>
<ul>
<li><strong>חסום רק מה שאפשר לתקן.</strong> ב-CI, היכשל על HIGH/CRITICAL <strong>שיש להם תיקון</strong> ב-images <em>חדשים</em>, ודווח על השאר. חסימה על CVEs בלי תיקון מלמדת אנשים לכבות את הסורק.</li>
<li><strong>סרוק שוב את מה שרץ.</strong> image שנקי היום יקבל CVEs בחודש הבא. Trivy Operator עושה את זה, או הסורק של ה-registry שלך (ECR enhanced scanning, Artifact Registry, ACR עם Defender).</li>
<li><strong>שלח פחות.</strong> base images מינימליים בסגנון distroless, chiseled או Wolfi מורידים באופן שגרתי את מספר ה-CVEs ממאות לכמעט אפס. הפגיעות הכי זולה לטיפול היא בחבילה שלא שלחת.</li>
<li><strong>תעד החלטות עם VEX</strong> (<code>not_affected: vulnerable_code_not_in_execute_path</code>), כדי שלא ידונו שוב באותו CVE בכל repo.</li>
<li><strong>קבע SLA לפי חומרה</strong>, למשל CRITICAL עם תיקון תוך 7 ימים ו-HIGH תוך 30, ועקוב אחריו כמדד.</li>
</ul>
<p>עכשיו אתה יודע מה יש ב-image שסרקת. אבל האם זה ה-image שירוץ? מישהו יכול להחליף אותו בדרך.</p>`
      }
    },
    {
      h: { en: "Signing with Sigstore (keyless) and SLSA provenance", he: "חתימה עם Sigstore (keyless) ו-SLSA provenance" },
      body: {
        en: `<p>A signature solves that, and for years most teams didn't sign, because of the key. Where do you keep it, who can use it, and what do you do when it leaks? <strong>Keyless signing</strong> with Sigstore removes the question. It goes like this:</p>
<ol>
<li>cosign creates a key pair for this one signature.</li>
<li>It proves the OIDC identity of the CI job to <strong>Fulcio</strong>, which issues a certificate for about 10 minutes. The certificate ties the key to the identity, for example the workflow file and the ref.</li>
<li>cosign signs the digest of the image and records everything in <strong>Rekor</strong>, a public transparency log.</li>
<li>The private key is thrown away. Later, verification relies on the identity in the certificate and on the log.</li>
</ol>
<p>In the workflow it's a few lines after the build. Pay attention to the last part, the verification, and to how much it asks for:</p>
${SC_SIGN}
<p>It doesn't ask only "is it signed?". It asks "was it signed by the file <code>release.yml</code> in our repo, on a version tag?". That's the whole point.</p>
<blockquote>⚠️ Production tip: "verify that it's signed" means nothing with keyless, because anyone with a GitHub account can sign anything. Always verify the <em>identity</em> (the exact workflow path and the ref pattern) and the <em>issuer</em>.</blockquote>
<p>The sample also created <strong>provenance</strong>: a signed statement of how the image was built and from which source. How much can you trust that statement? <strong>SLSA</strong> (Supply-chain Levels for Software Artifacts) v1.x answers with the levels of its Build track:</p>
<table>
<tr><th>Level</th><th>Requirement</th><th>Stops</th></tr>
<tr><td>Build L1</td><td>Provenance exists (how it was built)</td><td>Mistakes, unknown origin</td></tr>
<tr><td>Build L2</td><td>Hosted build platform generates and signs provenance</td><td>Tampering after the build</td></tr>
<tr><td>Build L3</td><td>Hardened platform: isolated, ephemeral builds; signing keys unreachable from user build steps</td><td>Tampering during the build, forged provenance</td></tr>
</table>
<p>Each level stops an attacker who is a bit closer to your build. With GitHub artifact attestations on GitHub-hosted runners, or with the SLSA GitHub generator (reusable workflows), you get to L2-L3 quickly. Later versions of SLSA add a Source track (branch protection, review requirements), so check the current spec for the exact names of the levels.</p>
<p>We now have images with a signature, an SBOM and provenance. And the cluster still runs anything you give it.</p>`,
        he: `<p>חתימה פותרת את זה, ובמשך שנים רוב הצוותים לא חתמו, בגלל המפתח. איפה שומרים אותו, מי יכול להשתמש בו, ומה עושים כשהוא דולף? <strong>Keyless signing</strong> עם Sigstore מסלק את השאלה. זה הולך ככה:</p>
<ol>
<li>הכלי cosign יוצר זוג מפתחות לחתימה האחת הזאת.</li>
<li>הוא מוכיח את זהות ה-OIDC של ה-job ל-<strong>Fulcio</strong>, שמנפיק תעודה ל-10 דקות בערך. התעודה קושרת את המפתח לזהות, למשל לקובץ ה-workflow ול-ref.</li>
<li>הוא חותם על ה-digest של ה-image ורושם הכול ב-<strong>Rekor</strong>, שהוא transparency log ציבורי.</li>
<li>ה-private key נזרק. אחר כך האימות נשען על הזהות שבתעודה ועל ה-log.</li>
</ol>
<p>ב-workflow אלה כמה שורות אחרי ה-build. שים לב לחלק האחרון, האימות, ולכמה הוא דורש:</p>
${SC_SIGN}
<p>הוא לא שואל רק "זה חתום?". הוא שואל "זה נחתם על ידי הקובץ <code>release.yml</code> ב-repo שלנו, על tag של גרסה?". זה כל העניין.</p>
<blockquote>⚠️ טיפ לפרודקשן: "לוודא שזה חתום" לא אומר כלום ב-keyless, כי כל מי שיש לו חשבון GitHub יכול לחתום על כל דבר. אמת תמיד את ה-<em>identity</em> (נתיב ה-workflow המדויק ותבנית ה-ref) ואת ה-<em>issuer</em>.</blockquote>
<p>הדוגמה יצרה גם <strong>provenance</strong>: הצהרה חתומה על איך ה-image נבנה ומאיזה source. כמה אפשר לסמוך על ההצהרה הזאת? <strong>SLSA</strong> (Supply-chain Levels for Software Artifacts) בגרסה v1.x עונה עם הרמות של ה-Build track:</p>
<table>
<tr><th>רמה</th><th>דרישה</th><th>מה זה עוצר</th></tr>
<tr><td>Build L1</td><td>קיים provenance (איך זה נבנה)</td><td>טעויות, מקור לא ידוע</td></tr>
<tr><td>Build L2</td><td>פלטפורמת build מנוהלת מייצרת וחותמת על ה-provenance</td><td>שינוי אחרי ה-build</td></tr>
<tr><td>Build L3</td><td>פלטפורמה מוקשחת: builds מבודדים וזמניים; מפתחות החתימה לא נגישים מצעדי ה-build של המשתמש</td><td>שינוי בזמן ה-build, provenance מזויף</td></tr>
</table>
<p>כל רמה עוצרת תוקף שקרוב קצת יותר ל-build שלך. עם GitHub artifact attestations על runners מנוהלים של GitHub, או עם ה-SLSA GitHub generator (reusable workflows), מגיעים מהר ל-L2 או ל-L3. גרסאות מאוחרות יותר של SLSA מוסיפות Source track (branch protection, דרישות review), אז בדוק ב-spec העדכני את השמות המדויקים של הרמות.</p>
<p>עכשיו יש לנו images עם חתימה, SBOM ו-provenance. וה-cluster עדיין מריץ כל דבר שנותנים לו.</p>`
      }
    },
    {
      h: { en: "Enforcement at admission and pinning by digest", he: "אכיפה ב-admission ו-pinning לפי digest" },
      body: {
        en: `<p>Signatures that nobody checks are decoration. The check belongs at the entrance to the cluster, at admission. You can do it with Kyverno's <code>ImageValidatingPolicy</code>, with the policy-controller of Sigstore, or with OPA Gatekeeper and an external data provider such as Ratify.</p>
<p>This Kyverno policy has three checks at the end. Read those first, and then go up to see who the attestor <code>release</code> is:</p>
${SC_KYVERNO}
<p>An image from our registry gets in only if our release workflow signed it, the provenance is signed too, and the provenance says that it was built from one of our repositories. <code>mutateDigest</code> adds one more thing: it replaces the tag with the digest that was just verified. So what runs is exactly what was checked, even if somebody moves the tag a second later.</p>
<blockquote>⚠️ If you know the older form, a <code>ClusterPolicy</code> with <code>verifyImages</code> rules: Kyverno 1.20 removed it, and such policies no longer run. Migrate them to <code>ImageValidatingPolicy</code> before you upgrade.</blockquote>
<p>Roll it out like any admission policy. Start with <code>Audit</code>, build a dashboard of violations by namespace, fix the pipelines, and then move to <code>Deny</code>, one namespace after another. Choose <code>timeoutSeconds</code> with care: verification calls registries and Rekor, and a slow webhook delays the creation of every pod. And keep a documented break-glass for incidents, such as a labelled namespace that is excluded and audited.</p>
<p>That protects your images. The Action from the opening story isn't an image, though. The answer there is to <strong>pin everything to a reference that can't move</strong>. Tags, branches and "latest" can all be repointed. Here are the three places to do it:</p>
${SC_PIN}
<p>With a full commit SHA, the attacker who moved the tag changes nothing for you. But pinning without updating also freezes the vulnerabilities in place. So add Renovate or Dependabot, which bump the digest and the SHA in a PR with a changelog, and let your CI (scan and tests) guard the merge.</p>
<p>One door is still open: the packages your code installs during the build.</p>`,
        he: `<p>חתימות שאף אחד לא בודק הן קישוט. המקום של הבדיקה הוא בכניסה ל-cluster, ב-admission. אפשר לעשות אותה עם <code>ImageValidatingPolicy</code> של Kyverno, עם ה-policy-controller של Sigstore, או עם OPA Gatekeeper ו-external data provider כמו Ratify.</p>
<p>ב-policy הזה של Kyverno יש שלוש בדיקות בסוף. קרא קודם אותן, ואז עלה למעלה כדי לראות מי זה ה-attestor בשם <code>release</code>:</p>
${SC_KYVERNO}
<p>image מה-registry שלנו נכנס רק אם ה-release workflow שלנו חתם עליו, אם גם ה-provenance חתום, ואם ה-provenance אומר שהוא נבנה מ-repository שלנו. השדה <code>mutateDigest</code> מוסיף עוד דבר: הוא מחליף את ה-tag ב-digest שאומת הרגע. ככה מה שרץ הוא בדיוק מה שנבדק, גם אם מישהו מזיז את ה-tag שנייה אחר כך.</p>
<blockquote>⚠️ אם אתה מכיר את הצורה הישנה, <code>ClusterPolicy</code> עם חוקי <code>verifyImages</code>: היא הוסרה ב-Kyverno 1.20, ו-policies כאלה כבר לא רצים. העבר אותם ל-<code>ImageValidatingPolicy</code> לפני השדרוג.</blockquote>
<p>הכנס את זה לשימוש כמו כל admission policy. התחל ב-<code>Audit</code>, בנה dashboard של הפרות לפי namespace, תקן את ה-pipelines, ואז עבור ל-<code>Deny</code>, namespace אחרי namespace. בחר את <code>timeoutSeconds</code> בזהירות: האימות פונה ל-registries ול-Rekor, ו-webhook איטי מעכב את היצירה של כל pod. ושמור break-glass מתועד לזמן תקלה, למשל namespace עם label שמוחרג ועובר audit.</p>
<p>זה מגן על ה-images שלך. אבל ה-Action מהסיפור בפתיחה הוא לא image. שם התשובה היא <strong>להצמיד הכול ל-reference שלא יכול לזוז</strong>. את כל אלה אפשר להזיז: tags, וגם branches, וגם "latest". הנה שלושת המקומות שבהם עושים את זה:</p>
${SC_PIN}
<p>עם commit SHA מלא, התוקף שהזיז את ה-tag לא משנה אצלך כלום. אבל pinning בלי עדכונים מקפיא במקום גם את הפגיעויות. לכן הוסף Renovate או Dependabot, שמעלים את ה-digest ואת ה-SHA ב-PR עם changelog, ותן ל-CI שלך (סריקה וטסטים) לשמור על ה-merge.</p>
<p>דלת אחת עדיין פתוחה: ה-packages שהקוד שלך מתקין בזמן ה-build.</p>`
      }
    },
    {
      h: { en: "Dependency confusion, in-toto, Scorecard and SSDF", he: "Dependency confusion, in-toto, Scorecard ו-SSDF" },
      body: {
        en: `<p>Your code imports an internal package, let's say <code>acme-billing</code>. An attacker finds the name and publishes <code>acme-billing</code> to the public registry (npm, PyPI), with a higher version. If your build looks in both registries and takes the highest version, it installs the attacker's package and runs its install script inside your CI. This is <strong>dependency confusion</strong>. In 2021 a researcher got code running inside dozens of large companies this way. The defenses are mostly about where names are looked up:</p>
<ul>
<li>Use a <strong>scope or namespace that you own</strong> (<code>@acme/billing</code> on npm), and map it to your private registry only.</li>
<li>Send all installs through <strong>one proxy registry</strong> (Artifactory, Nexus, CodeArtifact) that never falls back to the public registry for internal names.</li>
<li>In pip, never use <code>--extra-index-url</code> for private packages, because it merges the indexes. Use <code>--index-url</code> with the proxy, and <code>--require-hashes</code> with a lock file.</li>
<li>Commit the lock files and install with <code>npm ci</code>, so the CI never chooses versions by itself.</li>
</ul>
<p>Three more names will come up when you work on this, so here is what each one gives you.</p>
<p><strong>in-toto</strong> is the framework under SLSA provenance. It defines a signed <em>layout</em> (which steps must happen, and by whom) and signed <em>links</em> (what each step really consumed and produced), so a verifier can prove that the artifact came out of exactly that chain. Today you mostly meet it as a format: the JSON that <code>cosign attest</code> stores is an in-toto statement with a predicate, which can be SLSA provenance, an SBOM or a scan result.</p>
<p><strong>OpenSSF Scorecard</strong> helps before you adopt a dependency. It grades an open-source repo on about 18 automated checks: branch protection, code review, pinned dependencies, dangerous workflow patterns, signed releases, and whether anyone maintains it. Run it on candidates and on your own repos (<code>scorecard --repo=github.com/org/repo</code>), and set a minimum score for new dependencies.</p>
<p><strong>NIST SSDF (SP 800-218)</strong> is the checklist that regulators and big customers refer to: prepare the organization, protect the software, produce well-secured software, respond to vulnerabilities. Suppliers of the US federal government attest to it, and the EU Cyber Resilience Act asks for similar practices plus SBOMs. Map your controls to its practice IDs once, and the mapping answers most security questionnaires from customers.</p>
<p>Let's run last night's attack again. The tag of the Action moves, and your workflow doesn't notice, because it uses a SHA. Suppose that something bad got into another repo's build anyway. Its image isn't signed by a release workflow of yours, so the cluster refuses it. And if a bad package did get into a signed image, the SBOMs tell you in a minute where it runs.</p>
<p>What to remember: names can move and digests can't, and a signature is worth something only when somebody checks who signed. The OIDC identity that made keyless signing possible is explained in <a href="#/lesson/staff-zero-trust-secrets">zero trust and secrets</a>. For more admission policies, see <a href="#/lesson/k8s-security-policy">Kubernetes security policy</a>.</p>`,
        he: `<p>הקוד שלך מייבא package פנימי, נגיד <code>acme-billing</code>. תוקף מגלה את השם ומפרסם package באותו שם ב-registry הציבורי (npm, PyPI), עם גרסה גבוהה יותר. אם ה-build שלך מחפש בשני ה-registries ולוקח את הגרסה הגבוהה, הוא מתקין את ה-package של התוקף ומריץ את ה-install script שלו בתוך ה-CI שלך. זה <strong>dependency confusion</strong>. ב-2021 חוקר הצליח להריץ קוד בתוך עשרות חברות גדולות בדרך הזאת. ההגנות עוסקות בעיקר בשאלה איפה מחפשים שמות:</p>
<ul>
<li>השתמש ב-<strong>scope או namespace שבבעלותך</strong> (<code>@acme/billing</code> ב-npm), ומפה אותו רק ל-registry הפרטי.</li>
<li>העבר כל התקנה דרך <strong>proxy registry אחד</strong> (Artifactory, Nexus, CodeArtifact) שאף פעם לא פונה ל-registry הציבורי בשביל שמות פנימיים.</li>
<li>ב-pip, אף פעם אל תשתמש ב-<code>--extra-index-url</code> בשביל packages פרטיים, כי הוא ממזג את ה-indexes. השתמש ב-<code>--index-url</code> עם ה-proxy, וב-<code>--require-hashes</code> עם lock file.</li>
<li>עשה commit ל-lock files והתקן עם <code>npm ci</code>, כדי שה-CI אף פעם לא יבחר גרסאות בעצמו.</li>
</ul>
<p>עוד שלושה שמות יעלו כשתעבוד על זה, אז הנה מה שכל אחד נותן לך.</p>
<p><strong>in-toto</strong> הוא ה-framework שמתחת ל-SLSA provenance. הוא מגדיר <em>layout</em> חתום (אילו צעדים חייבים לקרות, ומי מבצע אותם) ו-<em>links</em> חתומים (מה כל צעד באמת קיבל והוציא), וככה מי שמאמת יכול להוכיח שה-artifact יצא בדיוק מהשרשרת הזאת. היום פוגשים אותו בעיקר כפורמט: ה-JSON ש-<code>cosign attest</code> שומר הוא in-toto statement עם predicate, שיכול להיות SLSA provenance, או SBOM, או תוצאת סריקה.</p>
<p><strong>OpenSSF Scorecard</strong> עוזר לפני שמאמצים תלות. הוא נותן ציון ל-repo של קוד פתוח לפי כ-18 בדיקות אוטומטיות: branch protection, code review, וגם dependencies מוצמדים, דפוסי workflow מסוכנים, releases חתומים, והאם מישהו מתחזק אותו. הרץ אותו על מועמדים ועל ה-repos שלך (<code>scorecard --repo=github.com/org/repo</code>), וקבע ציון מינימום לתלות חדשה.</p>
<p><strong><bdi dir="ltr">NIST SSDF (SP 800-218)</bdi></strong> היא רשימת התיוג שרגולטורים ולקוחות גדולים מפנים אליה: להכין את הארגון, להגן על התוכנה, לייצר תוכנה מאובטחת ולהגיב לפגיעויות. ספקים של ממשל ארה״ב מצהירים עליה, וה-Cyber Resilience Act של האיחוד האירופי דורש פרקטיקות דומות ועוד SBOM. מפה פעם אחת את הבקרות שלך למזהי הפרקטיקות שלה, והמיפוי יענה על רוב שאלוני האבטחה של לקוחות.</p>
<p>בוא נריץ שוב את המתקפה של אתמול בלילה. ה-tag של ה-Action זז, וה-workflow שלך לא שם לב, כי הוא משתמש ב-SHA. נניח שמשהו רע בכל זאת נכנס ל-build של repo אחר. ה-image שלו לא חתום על ידי release workflow שלך, ולכן ה-cluster מסרב לו. ואם package רע כן נכנס ל-image חתום, ה-SBOMs יגידו לך תוך דקה איפה הוא רץ.</p>
<p>מה לזכור: שמות יכולים לזוז ו-digests לא, וחתימה שווה משהו רק כשמישהו בודק מי חתם. את זהות ה-OIDC שמאפשרת keyless signing תמצא בשיעור על <a href="#/lesson/staff-zero-trust-secrets">zero trust וסודות</a>. לעוד policies של admission, קרא את השיעור על <a href="#/lesson/k8s-security-policy">אבטחה ו-policy ב-Kubernetes</a>.</p>`
      }
    }
  ],
  diagram: "git (signed, reviewed) -> CI (ephemeral runner, OIDC) -> image@sha256 -> [cosign sign | SBOM attest | SLSA provenance] -> Rekor log\nkubectl apply -> Kyverno image policy (identity+issuer+provenance) -> mutate tag->digest -> admitted | denied",
  handsOn: [
    { cmd: "syft nginx:1.27 -o table | head -20 && trivy image --severity CRITICAL,HIGH --ignore-unfixed nginx:1.27", what: { en: "See what's inside a popular image and which fixable HIGH/CRITICAL CVEs it carries.", he: "רואים מה יש בתוך image פופולרי ואילו CVEs ב-HIGH/CRITICAL עם תיקון הוא נושא." } },
    { cmd: "cosign verify ghcr.io/sigstore/cosign/cosign:latest --certificate-oidc-issuer https://token.actions.githubusercontent.com --certificate-identity-regexp '^https://github.com/sigstore/cosign/' | jq '.[0].optional'", what: { en: "Verify a real keyless signature and inspect the identity claims inside the certificate.", he: "מאמתים חתימת keyless אמיתית ובוחנים את ה-claims של הזהות בתוך התעודה." } },
    { cmd: "crane digest nginx:1.27 && docker buildx imagetools inspect nginx:1.27", what: { en: "Resolve a tag to its immutable digest (and per-platform manifests) for pinning.", he: "מתרגמים tag ל-digest הקבוע שלו (ול-manifests לכל פלטפורמה) בשביל pinning." } },
    { cmd: "kubectl get policyreport -A -o custom-columns=NS:.metadata.namespace,PASS:.summary.pass,FAIL:.summary.fail", what: { en: "During Audit rollout, see which namespaces would be blocked by the image policy.", he: "בזמן rollout במצב Audit, רואים אילו namespaces היו נחסמים על ידי ה-image policy." } }
  ],
  mnemonic: { en: "Know it, Sign it, Prove it, Gate it, Pin it.", he: "לדעת (SBOM), לחתום, להוכיח (provenance), לחסום (admission), להצמיד (digest)." },
  pitfalls: [
    { en: "Verifying only that a signature exists: with keyless, any GitHub user can sign. Pin issuer + exact workflow identity.", he: "לאמת רק שקיימת חתימה: ב-keyless כל משתמש GitHub יכול לחתום. מצמידים issuer + זהות workflow מדויקת." },
    { en: "Signing the tag instead of the digest, or deploying by tag after verifying: a repointed tag bypasses everything. Sign and deploy digests.", he: "לחתום על ה-tag במקום על ה-digest, או לעשות deploy לפי tag אחרי האימות: tag שהוזז עוקף הכל. חותמים ועושים deploy ל-digests." },
    { en: "Failing builds on every CVE including unfixable ones: teams add --exit-code 0 and the program dies. Gate on fixable, track the rest with SLAs.", he: "להכשיל builds על כל CVE כולל כאלה בלי תיקון: צוותים מוסיפים --exit-code 0 והתוכנית מתה. חוסמים על מה שניתן לתיקון, ועוקבים אחרי השאר עם SLAs." },
    { en: "Pinning third-party GitHub Actions by tag (@v4): tags are mutable, and a hijacked action runs with your CI secrets.", he: "להצמיד GitHub Actions של צד שלישי לפי tag (@v4): tags ניתנים לשינוי, ו-action שנחטף רץ עם סודות ה-CI שלך." }
  ],
  interview: [
    {
      q: { en: "Leadership asks: 'Are we SLSA L3?' after an industry incident. How do you assess and plan?", he: "ההנהלה שואלת אחרי אירוע בתעשייה: 'אנחנו ב-SLSA L3?'. איך מעריכים ומתכננים?" },
      a: { en: "Inventory build paths first — usually there are many (GitHub Actions, a Jenkins box, developers pushing from laptops). Score each against Build L1-L3: does provenance exist, is it generated and signed by the platform, are builds ephemeral and isolated with signing material out of reach of user steps. Typical plan: (1) block pushes to prod registries except from CI identities, (2) move builds to hosted ephemeral runners with OIDC, (3) generate signed provenance (GitHub attestations or SLSA generator) — quick L2/L3 for most repos, (4) enforce at admission in Audit then Enforce, (5) then the source side: branch protection, required reviews, pinned actions. Report % of production images with verified provenance as the KPI, not a binary yes/no.", he: "קודם עושים מלאי של נתיבי build – בדרך כלל יש הרבה (GitHub Actions, שרת Jenkins, מפתחים שדוחפים מהלפטופ). מדרגים כל אחד מול Build L1-L3: האם יש provenance, האם הפלטפורמה מייצרת וחותמת אותו, האם ה-builds זמניים ומבודדים עם חומר החתימה מחוץ להישג של צעדי המשתמש. תוכנית טיפוסית: (1) לחסום push ל-registries של פרודקשן חוץ מזהויות CI, (2) להעביר builds ל-runners מנוהלים וזמניים עם OIDC, (3) לייצר provenance חתום (GitHub attestations או SLSA generator) – L2/L3 מהיר לרוב ה-repos, (4) לאכוף ב-admission במצב Audit ואז Enforce, (5) ואז צד ה-source: branch protection, reviews חובה, actions מוצמדים. מדווחים כ-KPI את % ה-images בפרודקשן עם provenance מאומת, לא כן/לא בינארי." }
    },
    {
      q: { en: "A critical CVE in a base library is announced. How do you find out within an hour what is affected in production?", he: "מתפרסם CVE קריטי בספרייה בסיסית. איך יודעים תוך שעה מה מושפע בפרודקשן?" },
      a: { en: "Get the set of running image digests from the clusters (kubectl get pods -A -o jsonpath on .status.containerStatuses[*].imageID, or from an inventory like Trivy Operator / the registry). Join those digests with stored SBOMs (attested in the registry or in a DB like Dependency-Track/GUAC) and query for the package PURL and vulnerable version range. Output: list of services, owners from the catalog, and whether a fixed base image exists. Then: rebuild via automated base-image bump PRs, prioritise internet-facing services, and use admission policy to block new deploys of the vulnerable digests. Without SBOMs, you are rescanning every image under pressure.", he: "לוקחים את רשימת ה-image digests שרצים מה-clusters (kubectl get pods -A -o jsonpath על .status.containerStatuses[*].imageID, או ממלאי כמו Trivy Operator / ה-registry). מצליבים את ה-digests עם SBOMs שמורים (attested ב-registry או ב-DB כמו Dependency-Track/GUAC) ומחפשים את ה-PURL של החבילה וטווח הגרסאות הפגיע. התוצר: רשימת שירותים, בעלים מה-catalog, והאם קיים base image מתוקן. אחר כך: build מחדש דרך PRs אוטומטיים של העלאת base image, עדיפות לשירותים שחשופים לאינטרנט, ו-admission policy שחוסם deploys חדשים של ה-digests הפגיעים. בלי SBOMs, סורקים מחדש כל image תחת לחץ." }
    },
    {
      q: { en: "Kyverno or Sigstore policy-controller or Gatekeeper for image verification?", he: "Kyverno, policy-controller של Sigstore או Gatekeeper לאימות images?" },
      a: { en: "If Kyverno is already your policy engine, use its ImageValidatingPolicy: one engine, policy reports, digest mutation and CEL conditions on attestations. Sigstore policy-controller is purpose-built and minimal — good if you want only signature policy without a general engine. Gatekeeper needs an external data provider such as Ratify for signatures, which adds a moving part; choose it if Rego/OPA is your org standard. Whatever you choose: HA replicas, PDB, sensible failurePolicy and timeouts, exclusions for kube-system, caching of verification results, and an audit-first rollout.", he: "אם Kyverno כבר מנוע ה-policy שלך, משתמשים ב-ImageValidatingPolicy שלו: מנוע אחד, policy reports, מוטציה ל-digest ותנאי CEL על attestations. ה-policy-controller של Sigstore בנוי ייעודית ומינימלי – טוב אם רוצים רק policy של חתימות בלי מנוע כללי. Gatekeeper צריך external data provider כמו Ratify לחתימות, וזה עוד חלק נע; בוחרים בו אם Rego/OPA הוא הסטנדרט הארגוני. מה שלא תבחר: replicas ל-HA, PDB, failurePolicy ו-timeouts הגיוניים, החרגה ל-kube-system, caching של תוצאות אימות, ו-rollout שמתחיל ב-audit." }
    }
  ],
  quiz: [
    {
      q: { en: "In keyless cosign signing, what binds the signature to the CI workflow?", he: "בחתימת keyless של cosign, מה קושר את החתימה ל-workflow של ה-CI?" },
      options: [
        { en: "A long-lived private key stored in GitHub secrets", he: "Private key ארוך-חיים ששמור ב-GitHub secrets" },
        { en: "A short-lived Fulcio certificate issued for the job's OIDC identity, recorded in Rekor", he: "תעודת Fulcio קצרת-חיים שהונפקה לזהות ה-OIDC של ה-job ונרשמה ב-Rekor" },
        { en: "The image tag", he: "ה-tag של ה-image" },
        { en: "The SBOM", he: "ה-SBOM" }
      ], answer: 1,
      explain: { en: "Fulcio issues a ~10-minute cert containing the OIDC identity; the signature and cert go to the Rekor transparency log, so verification checks identity, not a stored key.", he: "Fulcio מנפיק תעודה לכ-10 דקות שמכילה את זהות ה-OIDC; החתימה והתעודה נכנסות ל-transparency log של Rekor, כך שהאימות בודק זהות ולא מפתח שמור." }
    },
    {
      q: { en: "Which SLSA Build level first requires that the hosted build platform generates and signs provenance?", he: "איזו רמת SLSA Build היא הראשונה שדורשת שפלטפורמת build מנוהלת תייצר ותחתום על ה-provenance?" },
      options: [
        { en: "L0", he: "L0" },
        { en: "L1", he: "L1" },
        { en: "L2", he: "L2" },
        { en: "L4", he: "L4" }
      ], answer: 2,
      explain: { en: "L1: provenance exists. L2: hosted platform, signed provenance. L3: hardened, isolated builds. SLSA v1.0 dropped the old L4.", he: "L1: יש provenance. L2: פלטפורמה מנוהלת, provenance חתום. L3: builds מוקשחים ומבודדים. SLSA v1.0 הוריד את L4 הישן." }
    },
    {
      q: { en: "Why pin a third-party GitHub Action to a full commit SHA rather than @v4?", he: "למה להצמיד GitHub Action של צד שלישי ל-SHA מלא של commit ולא ל-@v4?" },
      options: [
        { en: "SHAs run faster", he: "SHAs רצים מהר יותר" },
        { en: "Tags can be repointed to malicious code; a SHA is immutable", he: "אפשר להזיז tags לקוד זדוני; SHA לא משתנה" },
        { en: "GitHub requires it", he: "GitHub דורש את זה" },
        { en: "It enables OIDC", he: "זה מפעיל OIDC" }
      ], answer: 1,
      explain: { en: "Mutable tags were exactly the vector in the tj-actions/changed-files compromise. Pin SHAs and let Renovate/Dependabot bump them.", he: "Tags שניתנים לשינוי היו בדיוק הווקטור בפריצה של tj-actions/changed-files. מצמידים SHAs ונותנים ל-Renovate/Dependabot לעדכן אותם." }
    },
    {
      q: { en: "A team's CI fails daily on unfixable CVEs in their base image. Best policy change?", he: "ה-CI של צוות נכשל כל יום על CVEs בלי תיקון ב-base image שלו. מה שינוי המדיניות הנכון?" },
      options: [
        { en: "Disable scanning for that team", he: "לכבות סריקה לצוות הזה" },
        { en: "Gate only on fixable HIGH/CRITICAL, track others with SLAs/VEX, and move to a minimal base image", he: "לחסום רק על HIGH/CRITICAL עם תיקון, לעקוב אחרי השאר עם SLAs/VEX, ולעבור ל-base image מינימלי" },
        { en: "Block on all severities to force the issue", he: "לחסום על כל החומרות כדי לכפות" },
        { en: "Scan only once a quarter", he: "לסרוק רק פעם ברבעון" }
      ], answer: 1,
      explain: { en: "Blocking on things teams can't fix destroys trust in the gate. Gate on actionable findings, shrink the surface, and track residual risk.", he: "חסימה על דברים שצוותים לא יכולים לתקן הורסת את האמון ב-gate. חוסמים על ממצאים שאפשר לפעול עליהם, מקטינים את המשטח ועוקבים אחרי הסיכון שנשאר." }
    }
  ],
  related: ["k8s-security-policy", "container-security", "docker-images", "cloud-cicd", "staff-zero-trust-secrets"]
});
}

// ---------------------------------------------------------------------------
// 14. eBPF, Cilium, runtime security, perf tracing
// ---------------------------------------------------------------------------
{
const EB_MODEL = `<pre>user space                         kernel
-----------                        ------------------------------------------------
bpftrace / cilium / tetragon       verifier: bounded loops, no bad memory access,
   | load bytecode (bpf syscall)   ---&gt;      program must terminate  -&gt;  JIT to native
   |                                attach to a hook:
   |                                  kprobe/kretprobe   any kernel function
   |                                  tracepoint         stable kernel events (syscalls, sched)
   |                                  uprobe             user-space function (libssl, JVM)
   |                                  XDP                NIC driver, before sk_buff (DDoS drop)
   |                                  tc / cgroup        packet in/out per pod (Cilium datapath)
   |                                  LSM                security decisions (deny exec/open)
   &lt;--- read results via BPF maps (hash, array, ring buffer) / perf events</pre>`;

const EB_KPR = `<pre># Cilium as CNI with kube-proxy replacement (Helm values)
kubeProxyReplacement: true
k8sServiceHost: api.prod.internal     # must reach the API server without kube-proxy
k8sServicePort: 443
routingMode: native                    # no VXLAN overlay, pod IPs routable in the VPC
bpf: { masquerade: true }
hubble: { relay: { enabled: true }, ui: { enabled: true } }
encryption: { enabled: true, type: wireguard }   # optional transparent node-to-node encryption

$ cilium status | grep -E 'KubeProxyReplacement|Encryption'
KubeProxyReplacement:    True   [eth0 10.0.12.34 (Direct Routing)]
Encryption:              Wireguard   [NodeEncryption: Disabled, cilium_wg0 (Pubkey: ..., Port: 51871, Peers: 41)]

# kube-proxy (iptables): service lookup walks chains, cost grows with Services x endpoints;
#   full rule resyncs at 10k+ Services take seconds and burn CPU on every node.
# eBPF: O(1) hash-map lookup per connection, socket-level LB (connect() rewritten to the
#   backend, no per-packet NAT for in-cluster traffic), incremental map updates.</pre>`;

const EB_POLICY = `<pre>apiVersion: cilium.io/v2
kind: CiliumNetworkPolicy
metadata: { name: orders-api-l7, namespace: shop }
spec:
  endpointSelector: { matchLabels: { app: orders-api } }
  ingress:
  - fromEndpoints: [{ matchLabels: { app: frontend } }]
    toPorts:
    - ports: [{ port: "8080", protocol: TCP }]
      rules:
        http:
        - { method: GET,  path: "/orders/.*" }
        - { method: POST, path: "/orders" }      # DELETE /orders/42 from frontend -&gt; 403
  egress:
  - toFQDNs: [{ matchName: api.stripe.com }]    # DNS-aware egress allow-list
    toPorts: [{ ports: [{ port: "443", protocol: TCP }] }]
  - toEndpoints: [{ matchLabels: { "k8s:io.kubernetes.pod.namespace": kube-system, k8s-app: kube-dns } }]
    toPorts: [{ ports: [{ port: "53", protocol: ANY }], rules: { dns: [{ matchPattern: "*" }] } }]

$ hubble observe -n shop --verdict DROPPED --last 5
Nov 12 09:14:02.118: shop/frontend-7d9 (ID:4211) -&gt; shop/orders-api-5c8 (ID:9921) http-request DROPPED (HTTP/1.1 DELETE http://orders-api:8080/orders/42)
Nov 12 09:14:05.402: shop/orders-api-5c8 (ID:9921) &lt;&gt; 52.1.2.3:443 policy-verdict:none EGRESS DENIED (TCP Flags: SYN)</pre>`;

const EB_RUNTIME = `<pre># Tetragon TracingPolicy: kill any process in a container that writes to /etc
apiVersion: cilium.io/v1alpha1
kind: TracingPolicy
metadata: { name: block-etc-writes }
spec:
  kprobes:
  - call: security_file_permission
    syscall: false
    args: [{ index: 0, type: file }, { index: 1, type: int }]
    selectors:
    - matchArgs:
      - { index: 0, operator: Prefix, values: ["/etc/"] }
      - { index: 1, operator: Equal, values: ["2"] }        # MAY_WRITE
      matchActions: [{ action: Sigkill }]                   # enforced in-kernel, synchronously

# Falco rule: detect (alert), don't block
- rule: Shell in container
  desc: interactive shell spawned inside a container
  condition: spawned_process and container and proc.name in (bash, sh, zsh) and proc.tty != 0
  output: "shell in container (user=%user.name pod=%k8s.pod.name ns=%k8s.ns.name cmd=%proc.cmdline)"
  priority: WARNING</pre>`;

const EB_PERF = `<pre># BCC tools (package bpfcc-tools on Ubuntu: names end in -bpfcc)
execsnoop        # every exec(): catches short-lived processes top never shows
opensnoop -p 4242   # files a process opens (missing config? wrong path?)
biolatency -D 10 1  # block I/O latency histogram per disk
runqlat 10 1        # CPU run-queue latency: are threads waiting for a CPU?
tcpretrans          # TCP retransmits with addresses: network loss, not app slowness
tcplife             # TCP sessions with duration and bytes
offcputime -p 4242 10   # where threads block (locks, I/O) instead of running

# bpftrace one-liners
bpftrace -e 'tracepoint:syscalls:sys_enter_openat { @[comm] = count(); }'
bpftrace -e 'kprobe:vfs_read { @start[tid] = nsecs; }
             kretprobe:vfs_read /@start[tid]/ { @us = hist((nsecs - @start[tid]) / 1000); delete(@start[tid]); }'
bpftrace -e 'profile:hz:99 /pid == 4242/ { @[ustack] = count(); }'   # on-CPU flame graph input

$ runqlat 10 1
     usecs        : count  distribution
       0 -&gt; 1     : 2112   |*****                       |
       2 -&gt; 3     : 9801   |************************    |
      ...
    4096 -&gt; 8191  : 3420   |********                    |   &lt;- 4-8 ms waits: CPU saturation / throttling</pre>`;

INFRA.lessons.push({
  id: "staff-ebpf-cilium",
  track: "staff",
  order: 14,
  icon: "🐝",
  level: 3,
  minutes: 23,
  title: { en: "eBPF in Production: Cilium, Runtime Security & Perf Tracing", he: "eBPF בפרודקשן: Cilium, Runtime Security ו-Perf Tracing" },
  tldr: {
    en: "eBPF runs verified, sandboxed programs inside the Linux kernel at hooks (syscalls, network, functions) with near-native speed. It powers Cilium's kube-proxy-free networking and L7 policy with Hubble flow visibility, Tetragon/Falco runtime security, and bpftrace/BCC tools that answer 'why is it slow?' on a live production box without restarts.",
    he: "eBPF מריץ תוכניות מאומתות ומבודדות בתוך ה-kernel של Linux על hooks (syscalls, רשת, פונקציות) במהירות כמעט native. הוא מניע את הרשת בלי kube-proxy ואת ה-policy ב-L7 של Cilium עם נראות flows של Hubble, את ה-runtime security של Tetragon/Falco, ואת כלי bpftrace/BCC שעונים על 'למה זה איטי?' על מכונת פרודקשן חיה בלי restarts."
  },
  intro: {
    en: `<p>The dashboard says that p99 doubled an hour ago. The application logs show nothing unusual. CPU looks fine, the network looks fine, and the team that owns the service says "it's the infrastructure". You log in to the node, run <code>top</code>, and it also looks fine. Something under the application is slow, and none of your tools looks there.</p>
<p>The kernel knows the answer. It sees every packet, every disk write and every thread that waits. eBPF is the way to ask it, on a live production machine, without a restart. In this lesson we'll see how it works, and then three things that were built on it: a network for Kubernetes, a security guard, and a set of tools that will find our slow service.</p>`,
    he: `<p>ה-dashboard אומר שה-p99 הוכפל לפני שעה. בלוגים של האפליקציה אין שום דבר חריג. ה-CPU נראה בסדר, הרשת נראית בסדר, והצוות שאחראי על השירות אומר "זה התשתית". אתה נכנס ל-node, מריץ <code>top</code>, וגם שם הכול נראה בסדר. משהו מתחת לאפליקציה איטי, ואף אחד מהכלים שלך לא מסתכל לשם.</p>
<p>ה-kernel יודע את התשובה. הוא רואה כל packet, כל כתיבה לדיסק וכל thread שמחכה. eBPF הוא הדרך לשאול אותו, על מכונת פרודקשן חיה, בלי restart. בשיעור הזה נראה איך הוא עובד, ואז שלושה דברים שנבנו עליו: רשת ל-Kubernetes, שומר אבטחה, וסט כלים שימצא את השירות האיטי שלנו.</p>`
  },
  analogy: {
    en: "The kernel is a busy highway. Before eBPF, to watch traffic you either rebuilt the road (kernel modules — one bug crashes everything) or stood outside reading the news (logs). eBPF lets you install certified smart cameras and toll gates at any junction: an inspector (the verifier) checks each device can't block or damage the road before it's bolted on, and the devices report to a dashboard (maps) or close a lane instantly.",
    he: "ה-kernel הוא כביש מהיר עמוס. לפני eBPF, כדי לצפות בתנועה או שבנית מחדש את הכביש (kernel modules – באג אחד מפיל הכל) או שעמדת בחוץ וקראת חדשות (logs). eBPF מאפשר להתקין מצלמות חכמות ושערי אגרה מאושרים בכל צומת: מפקח (ה-verifier) בודק שכל מכשיר לא יכול לחסום או להזיק לכביש לפני שמבריגים אותו, והמכשירים מדווחים ל-dashboard (maps) או סוגרים נתיב מיד."
  },
  sections: [
    {
      h: { en: "What eBPF is, mechanically", he: "מה זה eBPF, מכנית" },
      body: {
        en: `<p>In the past, if you wanted your own code inside the kernel, you wrote a kernel module, and one bug in it could take the whole node down. eBPF programs are different. They're small bytecode programs that you load with the <code>bpf()</code> syscall, and before one runs, the <strong>verifier</strong> must prove that it terminates and touches only memory it's allowed to touch. Only then is it compiled to native code (JIT) and attached to a hook.</p>
<p>The right side of the drawing shows this path, and then the list of hooks. As you read the list, think which one would see a slow disk and which one would see a dropped packet:</p>
${EB_MODEL}
<p>The answers are probes on kernel functions or tracepoints for the disk, and XDP or tc for the packet. The results return to user space through <strong>maps</strong>, which are data structures that both sides can read. And <strong>CO-RE</strong> (compile once, run everywhere), together with the <strong>BTF</strong> type information of the kernel, lets one binary run on different kernel versions.</p>
<p>Before you load anything in production, know three things:</p>
<ul>
<li><strong>It's safe, but not free.</strong> A buggy program is rejected when it loads, instead of panicking the node. There is still some risk: bugs in the verifier, and the CPU cost of a hook that fires very often.</li>
<li><strong>The kernel version matters</strong>, because features arrive with kernel releases. Use a modern LTS kernel (5.15+/6.x) and check the minimum that your CNI documents. Managed node images (Bottlerocket, AL2023, COS, Ubuntu) are fine. Old kernels from the days of RHEL 7 are not.</li>
<li><strong>It needs strong privileges:</strong> <code>CAP_BPF</code> with <code>CAP_PERFMON</code> or <code>CAP_NET_ADMIN</code>, or root. A pod that can load eBPF can see everything on the node, so treat eBPF agents as privileged, trusted components.</li>
</ul>
<p>So we can run our own code at the point where packets enter and leave each pod. What if we built the whole network of the cluster there?</p>`,
        he: `<p>פעם, אם רצית קוד משלך בתוך ה-kernel, כתבת kernel module, ובאג אחד בו יכול היה להפיל את כל ה-node. תוכניות eBPF שונות. אלה תוכניות bytecode קטנות שטוענים עם ה-syscall <code>bpf()</code>, ולפני שאחת מהן רצה, ה-<strong>verifier</strong> חייב להוכיח שהיא מסתיימת ושהיא נוגעת רק בזיכרון שמותר לה. רק אז היא עוברת קומפילציה לקוד native (JIT) ומתחברת ל-hook.</p>
<p>בצד ימין של הציור רואים את המסלול הזה, ואז את רשימת ה-hooks. כשאתה קורא את הרשימה, חשוב איזה מהם יראה דיסק איטי ואיזה יראה packet שנזרק:</p>
${EB_MODEL}
<p>התשובות הן probes על פונקציות kernel או tracepoints בשביל הדיסק, ו-XDP או tc בשביל ה-packet. התוצאות חוזרות ל-user space דרך <strong>maps</strong>, שהם מבני נתונים ששני הצדדים יכולים לקרוא. ו-<strong>CO-RE</strong> (compile once, run everywhere), ביחד עם מידע הטיפוסים <strong>BTF</strong> של ה-kernel, מאפשר לבינארי אחד לרוץ על גרסאות kernel שונות.</p>
<p>לפני שאתה טוען משהו בפרודקשן, דע שלושה דברים:</p>
<ul>
<li><strong>זה בטוח, אבל לא בחינם.</strong> תוכנית עם באג נדחית בזמן הטעינה, במקום להפיל את ה-node ב-panic. עדיין יש קצת סיכון: באגים ב-verifier, ועלות ה-CPU של hook שמופעל לעיתים קרובות מאוד.</li>
<li><strong>גרסת ה-kernel חשובה</strong>, כי פיצ'רים מגיעים עם גרסאות kernel. השתמש ב-kernel LTS מודרני (5.15+/6.x) ובדוק מה המינימום שה-CNI שלך מתעד. images מנוהלים ל-nodes (Bottlerocket, AL2023, COS, Ubuntu) הם בסדר. kernels ישנים מהימים של RHEL 7 לא.</li>
<li><strong>זה דורש הרשאות חזקות:</strong> <code>CAP_BPF</code> עם <code>CAP_PERFMON</code> או <code>CAP_NET_ADMIN</code>, או root. כל pod שיכול לטעון eBPF רואה הכול על ה-node, אז התייחס ל-agents של eBPF כרכיבים privileged שסומכים עליהם.</li>
</ul>
<p>אז אפשר להריץ קוד משלנו בנקודה שבה packets נכנסים ויוצאים מכל pod. מה אם נבנה שם את כל הרשת של ה-cluster?</p>`
      }
    },
    {
      h: { en: "Cilium: kube-proxy replacement, L7 policy and Hubble", he: "Cilium: החלפת kube-proxy, policy ב-L7 ו-Hubble" },
      body: {
        en: `<p>This is what <strong>Cilium</strong> (CNCF graduated) did. It's the CNI that was built on eBPF from the start, the dataplane behind GKE Dataplane V2 and Azure CNI Powered by Cilium, and a common choice on EKS and on clusters you manage yourself.</p>
<p>Its first big change is that it can replace kube-proxy. The sample shows the Helm values, a check that it's active, and in the comments at the end the reason for doing it:</p>
${EB_KPR}
<p>With iptables the kernel walks a list of rules to find a Service, and the list grows with the cluster. With eBPF it's one lookup in a hash map. At a small scale you won't feel a difference, and kube-proxy (iptables, or the newer nftables mode, GA in Kubernetes 1.33) is fine. With thousands of Services the eBPF path wins on update latency, node CPU and connection setup.</p>
<p>The second change is about security. Pod IPs change all the time, so a policy written with IPs is always late. Cilium gives each set of labels a numeric <strong>security identity</strong>, and the policy speaks about identities. It can also look inside HTTP and DNS. In this sample, try to answer before you reach the output: what happens when the frontend sends a DELETE?</p>
${EB_POLICY}
<p>It's dropped, and Hubble shows it with the method and the path. The second line in the output is a different case: the pod tried to leave the cluster to an address that isn't on the list.</p>
<p>These two kinds of rules cost differently. L3/L4 rules are enforced only in eBPF. L7 rules (HTTP, gRPC, DNS) send the matching traffic through one Envoy per node, which adds the latency and CPU of a proxy, but only to the flows you selected.</p>
<p><strong>Hubble</strong> is worth having even without policies. <code>hubble observe</code> is the fastest answer to "is a NetworkPolicy dropping my traffic?", and its metrics give golden signals for each service without touching the application.</p>
<blockquote>⚠️ Production tip: replacing the CNI of a live cluster is the riskiest part. Prefer to build a new node pool or cluster with Cilium and move the workloads, or use the per-node migration mode that Cilium documents. Remove kube-proxy only after you've verified <code>KubeProxyReplacement: True</code> on every node, and put the behaviour of NodePort, HostPort and externalTrafficPolicy in the test plan.</blockquote>
<p>Cilium watches what pods say to each other. It doesn't see what a process does inside its own container.</p>`,
        he: `<p>את זה <strong>Cilium</strong> (CNCF graduated) עשה. זה ה-CNI שנבנה על eBPF מההתחלה, ה-dataplane שמאחורי GKE Dataplane V2 ו-Azure CNI Powered by Cilium, ובחירה נפוצה ב-EKS וב-clusters בניהול עצמי.</p>
<p>השינוי הגדול הראשון שלו הוא שהוא יכול להחליף את kube-proxy. בדוגמה יש את ה-Helm values, בדיקה שזה פעיל, ובהערות שבסוף את הסיבה לעשות את זה:</p>
${EB_KPR}
<p>עם iptables ה-kernel עובר על רשימת חוקים כדי למצוא Service, והרשימה גדלה עם ה-cluster. עם eBPF זה חיפוש אחד ב-hash map. בקנה מידה קטן לא תרגיש הבדל, ו-kube-proxy (עם iptables, או עם מצב nftables החדש יותר, GA ב-Kubernetes 1.33) הוא בסדר גמור. עם אלפי Services, המסלול של eBPF מנצח ב-latency של עדכונים, ב-CPU של ה-node ובהקמת connections.</p>
<p>השינוי השני הוא באבטחה. כתובות IP של pods משתנות כל הזמן, ולכן policy שכתוב עם כתובות IP תמיד מאחר. Cilium נותן לכל סט של labels <strong>security identity</strong> מספרית, וה-policy מדבר על זהויות. הוא גם יודע להסתכל בתוך HTTP ו-DNS. בדוגמה הזאת, נסה לענות לפני שאתה מגיע לפלט: מה קורה כשה-frontend שולח DELETE?</p>
${EB_POLICY}
<p>הבקשה נזרקת, ו-Hubble מראה אותה עם ה-method וה-path. השורה השנייה בפלט היא מקרה אחר: ה-pod ניסה לצאת מה-cluster לכתובת שלא נמצאת ברשימה.</p>
<p>לשני סוגי החוקים יש מחיר שונה. חוקי L3/L4 נאכפים כולם ב-eBPF. חוקי L7 (HTTP, gRPC, DNS) מעבירים את התעבורה המתאימה דרך Envoy אחד לכל node, וזה מוסיף latency ו-CPU של proxy, אבל רק ל-flows שבחרת.</p>
<p>כדאי להחזיק את <strong>Hubble</strong> גם בלי policies. הפקודה <code>hubble observe</code> היא התשובה הכי מהירה לשאלה "האם NetworkPolicy זורק לי תעבורה?", והמטריקות שלו נותנות golden signals לכל שירות בלי לגעת באפליקציה.</p>
<blockquote>⚠️ טיפ לפרודקשן: החלפת ה-CNI ב-cluster חי היא החלק הכי מסוכן. עדיף לבנות node pool או cluster חדש עם Cilium ולהעביר את ה-workloads, או להשתמש במצב ה-migration לכל node ש-Cilium מתעד. הסר את kube-proxy רק אחרי שווידאת <code>KubeProxyReplacement: True</code> בכל node, והכנס לתוכנית הבדיקות את ההתנהגות של NodePort, של HostPort ושל externalTrafficPolicy.</blockquote>
<p>Cilium רואה מה pods אומרים זה לזה. הוא לא רואה מה תהליך עושה בתוך ה-container שלו.</p>`
      }
    },
    {
      h: { en: "Runtime security: Tetragon vs Falco", he: "Runtime security: Tetragon מול Falco" },
      body: {
        en: `<p>Admission control decides what may start. After that, somebody can open a shell in the container, and nobody will know. <strong>Runtime security</strong> watches what the process really does. Two tools lead here, and both hook syscalls and kernel functions with eBPF and add the Kubernetes details to each event (pod, namespace, labels, image).</p>
<p>They don't do the same thing with what they see. Compare the last action in the first policy with the last lines of the second rule:</p>
${EB_RUNTIME}
<p><strong>Tetragon</strong> stops the process, inside the kernel, at the moment it tries to write. <strong>Falco</strong> writes an alert, and a person decides. The table puts the two side by side:</p>
<table>
<tr><th></th><th>Falco (CNCF graduated)</th><th>Tetragon (Cilium project)</th></tr>
<tr><td>Main mode</td><td>Detection: rules over a syscall event stream, rich default ruleset</td><td>Observability + <em>enforcement</em>: filtering and actions (Sigkill, override return) in-kernel</td></tr>
<tr><td>Output</td><td>Alerts to Falcosidekick → Slack, SIEM, PagerDuty</td><td>JSON events (process exec tree, network, file), export to SIEM</td></tr>
<tr><td>Strength</td><td>Mature rules for common attack patterns</td><td>Low overhead filtering in kernel, can stop the action synchronously</td></tr>
</table>
<p>It's tempting to go straight to enforcement, because it stops the attack. It also stops you. A policy that's too broad kills the package manager in the middle of a debug session, or a legitimate init script. So run detection for a few weeks, learn what's normal for each workload, and then enforce something narrow, such as "no writes to /etc, and no shells in the payment pods".</p>
<p>We have a network and a guard. The slow service from the beginning is still slow.</p>`,
        he: `<p>Admission control מחליט מה מותר להתחיל. אחרי זה, מישהו יכול לפתוח shell ב-container, ואף אחד לא יידע. <strong>Runtime security</strong> מסתכל על מה שהתהליך באמת עושה. שני כלים מובילים כאן, ושניהם מתחברים ל-syscalls ולפונקציות kernel עם eBPF ומוסיפים לכל אירוע את הפרטים מ-Kubernetes (pod, namespace, labels, image).</p>
<p>הם לא עושים את אותו דבר עם מה שהם רואים. השווה בין ה-action האחרון ב-policy הראשון לשורות האחרונות של החוק השני:</p>
${EB_RUNTIME}
<p>הכלי <strong>Tetragon</strong> עוצר את התהליך, בתוך ה-kernel, ברגע שהוא מנסה לכתוב. לעומתו, <strong>Falco</strong> כותב התראה, ואדם מחליט. הטבלה שמה את השניים זה ליד זה:</p>
<table>
<tr><th></th><th>Falco (CNCF graduated)</th><th>Tetragon (פרויקט של Cilium)</th></tr>
<tr><td>מצב עיקרי</td><td>זיהוי: חוקים על זרם אירועי syscalls, סט חוקים ברירת מחדל עשיר</td><td>Observability + <em>אכיפה</em>: סינון ופעולות (Sigkill, override return) בתוך ה-kernel</td></tr>
<tr><td>פלט</td><td>Alerts ל-Falcosidekick ← Slack, SIEM, PagerDuty</td><td>אירועי JSON (עץ exec של תהליכים, רשת, קבצים), ייצוא ל-SIEM</td></tr>
<tr><td>חוזקה</td><td>חוקים בשלים לדפוסי תקיפה נפוצים</td><td>סינון ב-kernel עם overhead נמוך, יכול לעצור את הפעולה באופן סינכרוני</td></tr>
</table>
<p>מפתה לעבור ישר לאכיפה, כי היא עוצרת את המתקפה. היא עוצרת גם אותך. policy רחב מדי הורג את ה-package manager באמצע דיבאג, או init script לגיטימי. לכן הרץ זיהוי כמה שבועות, למד מה נורמלי לכל workload, ואז אכוף משהו צר, למשל "בלי כתיבה ל-<code>/etc</code>, ובלי shell ב-pods של payments".</p>
<p>יש לנו רשת ויש לנו שומר. השירות האיטי מההתחלה עדיין איטי.</p>`
      }
    },
    {
      h: { en: "Performance debugging with BCC and bpftrace", he: "דיבאג ביצועים עם BCC ו-bpftrace" },
      body: {
        en: `<p>Metrics told us that p99 is up, but not why. eBPF tools show what happens in the kernel on the live machine, and their overhead is usually a few percent. Measure it first if you plan to put a probe on something that runs very often.</p>
<p>Brendan Gregg's workflow is a good habit: start with the 60-second checklist (uptime, vmstat, iostat, sar), and only then take a tool with a specific question. Each line in the first part of this sample is one such question. Read the comments, and choose the two you'd run for our slow service:</p>
${EB_PERF}
<p>The histogram at the end is a nice example. An average would hide it, but here you see a second hill at 4-8 ms: threads that are ready to run and wait for a CPU.</p>
<p>In Kubernetes, run these from a privileged debug pod on the node: <code>kubectl debug node/ip-10-0-1-5 -it --image=quay.io/iovisor/bpftrace --profile=sysadmin</code>, or with an image that has bcc. Inspektor Gadget wraps them as <code>kubectl gadget</code> commands with filters by pod and namespace. And continuous profilers (Parca, Pyroscope, Grafana Beyla/OTel eBPF profiler) use the same mechanism all the time, so you have flame graphs of the whole fleet for a few percent of CPU.</p>
<p>Which two would you choose? I would take <code>offcputime</code>, to see where the threads wait, and <code>biolatency</code>, to see the disk.</p>
<blockquote>💡 Real world: a classic find. p99 of a Java service spikes every 30s. <code>offcputime</code> shows threads blocked in <code>futex</code> on a logging lock, and <code>biolatency</code> shows writes of 200ms when the logs are flushed to an EBS volume that hits its IOPS limit.</blockquote>
<p>This could be our service. The application waited for a lock, the lock waited for a log line, and the log line waited for a disk. Every dashboard looked fine because no application metric measures that chain. The kernel saw all of it.</p>
<p>What to remember: eBPF lets you ask the kernel a question safely, and Cilium, Tetragon and bpftrace are different questions to the same place. To practise the first minute of such an investigation, continue with <a href="#/lesson/linux-performance-60s">Linux performance in 60 seconds</a>. For another way to get L7 policy and identity, compare with <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`,
        he: `<p>המטריקות אמרו לנו שה-p99 עלה, אבל לא למה. כלי eBPF מראים מה קורה ב-kernel על המכונה החיה, וה-overhead שלהם הוא בדרך כלל אחוזים בודדים. מדוד אותו קודם אם אתה מתכנן לשים probe על משהו שרץ לעיתים קרובות מאוד.</p>
<p>ה-workflow של Brendan Gregg הוא הרגל טוב: התחל בצ'קליסט של 60 השניות (uptime, vmstat, iostat, sar), ורק אז קח כלי עם שאלה מסוימת. כל שורה בחלק הראשון של הדוגמה היא שאלה כזאת. קרא את ההערות, ובחר את השתיים שהיית מריץ בשביל השירות האיטי שלנו:</p>
${EB_PERF}
<p>ההיסטוגרמה בסוף היא דוגמה יפה. ממוצע היה מסתיר את זה, אבל כאן רואים גבעה שנייה באזור 4-8 ms, כלומר threads שמוכנים לרוץ ומחכים ל-CPU.</p>
<p>ב-Kubernetes, הרץ אותם מ-debug pod עם הרשאות על ה-node: <code>kubectl debug node/ip-10-0-1-5 -it --image=quay.io/iovisor/bpftrace --profile=sysadmin</code>, או עם image שיש בו bcc. הכלי Inspektor Gadget עוטף אותם כפקודות <code>kubectl gadget</code> עם סינון לפי pod ו-namespace. ויש גם continuous profilers (Parca, Pyroscope, Grafana Beyla/OTel eBPF profiler) שמשתמשים באותו מנגנון כל הזמן, וככה יש לך flame graphs של כל ה-fleet בכמה אחוזי CPU.</p>
<p>באילו שתיים היית בוחר? אני הייתי לוקח את <code>offcputime</code>, כדי לראות איפה ה-threads מחכים, ואת <code>biolatency</code>, כדי לראות את הדיסק.</p>
<blockquote>💡 מהשטח: ממצא קלאסי. ה-p99 של שירות Java קופץ כל 30 שניות. הכלי <code>offcputime</code> מראה threads שחסומים ב-<code>futex</code> על lock של logging, והכלי <code>biolatency</code> מראה כתיבות של 200ms כשהלוגים נכתבים ל-volume של EBS שמגיע למגבלת ה-IOPS שלו.</blockquote>
<p>זה יכול להיות השירות שלנו. האפליקציה חיכתה ל-lock, ה-lock חיכה לשורת לוג, ושורת הלוג חיכתה לדיסק. כל ה-dashboards נראו בסדר, כי שום מטריקה של האפליקציה לא מודדת את השרשרת הזאת. ה-kernel ראה את כולה.</p>
<p>מה לזכור: eBPF מאפשר לשאול את ה-kernel שאלה בצורה בטוחה, והכלים Cilium, Tetragon ו-bpftrace הם שאלות שונות לאותו מקום. כדי לתרגל את הדקה הראשונה של חקירה כזאת, המשך אל השיעור על <a href="#/lesson/linux-performance-60s">ביצועים ב-Linux ב-60 שניות</a>. לדרך אחרת לקבל policy ב-L7 וזהות, השווה עם השיעור על <a href="#/lesson/staff-service-mesh">service mesh</a>.</p>`
      }
    }
  ],
  diagram: "pod A --connect()--> [eBPF sock LB: svc VIP -> backend IP, O(1) map] --> tc/eBPF policy (identity 4211 -> 9921 allowed?) --> [L7 rule? -> node Envoy] --> pod B\n                                   \\--> Hubble flow log (verdict, L7 method/path)",
  handsOn: [
    { cmd: "cilium status --wait && cilium connectivity test --test-namespace cilium-test", what: { en: "Check Cilium health and run the built-in end-to-end connectivity and policy test suite.", he: "בודקים את בריאות Cilium ומריצים את חבילת בדיקות ה-connectivity וה-policy המובנית." } },
    { cmd: "hubble observe -n shop --verdict DROPPED -f", what: { en: "Stream dropped flows live while you reproduce a 'connection timed out' — see which policy direction blocks it.", he: "צופים ב-flows שנדחו בזמן אמת בזמן שמשחזרים 'connection timed out' – רואים איזה כיוון policy חוסם." } },
    { cmd: "sudo bpftrace -e 'tracepoint:syscalls:sys_enter_execve { printf(\"%s -> %s\\n\", comm, str(args->filename)); }'", what: { en: "Print every exec on the node — find the cron job or sidecar spawning thousands of short processes.", he: "מדפיסים כל exec על ה-node – מוצאים את ה-cron job או ה-sidecar שמוליד אלפי תהליכים קצרים." } },
    { cmd: "sudo bpftool prog show | head -20 && sudo bpftool map show | head", what: { en: "List eBPF programs and maps loaded on the node (Cilium, Tetragon, profilers) — know what runs in your kernel.", he: "מציגים את תוכניות וה-maps של eBPF שטעונים על ה-node (Cilium, Tetragon, profilers) – לדעת מה רץ לך ב-kernel." } }
  ],
  mnemonic: { en: "eBPF = Verify, JIT, Hook, Map. Cilium = see (Hubble), route (no kube-proxy), guard (identity policy).", he: "eBPF = Verify, JIT, Hook, Map. וב-Cilium: לראות (Hubble), לנתב (בלי kube-proxy), לשמור (policy מבוסס זהות)." },
  pitfalls: [
    { en: "Assuming any kernel works: missing BTF or old kernels silently disable features or force fallbacks. Pin node images and test kernel upgrades with your CNI.", he: "להניח שכל kernel עובד: BTF חסר או kernels ישנים מבטלים פיצ'רים בשקט או מכריחים fallbacks. מצמידים node images ובודקים שדרוגי kernel יחד עם ה-CNI." },
    { en: "Turning on L7 policy everywhere: every L7-matched flow goes through a node Envoy, adding latency and CPU. Use L7 only where you need path/method control.", he: "להפעיל policy של L7 בכל מקום: כל flow שתואם L7 עובר דרך Envoy של ה-node, ומוסיף latency ו-CPU. משתמשים ב-L7 רק איפה שצריך שליטה לפי path/method." },
    { en: "Enforcing Tetragon kill policies without a baseline: you will kill legitimate processes in production.", he: "לאכוף policies של הריגה ב-Tetragon בלי baseline: תהרוג תהליכים לגיטימיים בפרודקשן." },
    { en: "Running high-frequency kprobes on hot kernel functions on a loaded box: the tracing itself becomes the latency problem.", he: "להריץ kprobes בתדירות גבוהה על פונקציות kernel חמות במכונה עמוסה: ה-tracing עצמו הופך לבעיית ה-latency." }
  ],
  interview: [
    {
      q: { en: "Should we replace kube-proxy with Cilium's eBPF datapath on our 300-node cluster with 4,000 Services?", he: "האם להחליף את kube-proxy ב-datapath של eBPF של Cilium ב-cluster שלנו עם 300 nodes ו-4,000 Services?" },
      a: { en: "Gather evidence first: iptables rule count per node (iptables-save | wc -l), kube-proxy sync latency metrics, node CPU spent in kube-proxy, connection setup latency. At 4,000 Services with many endpoints these are often measurably bad, and eBPF gives O(1) lookups, socket-level LB and faster updates — plus Hubble and identity policy as a bonus. Costs: CNI migration risk, team skills, kernel requirements, and a new tier-0 component. I'd also evaluate kube-proxy nftables mode as a lower-risk improvement. If going Cilium: new node pools with Cilium, canary workloads, a tested rollback, and an explicit test matrix for NodePort, externalTrafficPolicy, hostNetwork pods and DNS.", he: "קודם אוספים ראיות: מספר חוקי iptables לכל node (iptables-save | wc -l), מטריקות sync latency של kube-proxy, CPU של ה-node שהולך על kube-proxy, latency של הקמת connections. ב-4,000 Services עם הרבה endpoints אלה לרוב גרועים באופן מדיד, ו-eBPF נותן lookups ב-O(1), LB ברמת socket ועדכונים מהירים יותר – ועוד Hubble ו-policy מבוסס זהות כבונוס. עלויות: סיכון מיגרציית CNI, ידע בצוות, דרישות kernel, ורכיב tier-0 חדש. הייתי בודק גם את מצב nftables של kube-proxy כשיפור עם סיכון נמוך יותר. אם הולכים על Cilium: node pools חדשים עם Cilium, workloads ב-canary, rollback שנבדק, ומטריצת בדיקות מפורשת ל-NodePort, externalTrafficPolicy, pods עם hostNetwork ו-DNS." }
    },
    {
      q: { en: "A service's p99 doubled but CPU and memory look normal. How would eBPF tools help?", he: "ה-p99 של שירות הוכפל אבל ה-CPU והזיכרון נראים תקינים. איך כלי eBPF יעזרו?" },
      a: { en: "'CPU looks normal' as an average hides scheduling delay: runqlat shows if threads wait for a CPU (noisy neighbours, CFS throttling). offcputime shows where threads block — locks, I/O, network. biolatency/biosnoop reveal slow disks; tcpretrans and tcp connect latency reveal packet loss or SYN backlog issues; execsnoop catches unexpected process storms; and a profile of user stacks shows if GC or a hot function changed. Each tool narrows the layer — CPU scheduling, storage, network, or the app — in minutes, without redeploying anything.", he: "'CPU נראה תקין' כממוצע מסתיר עיכוב scheduling: runqlat מראה אם threads מחכים ל-CPU (noisy neighbours, CFS throttling). offcputime מראה איפה threads נחסמים – locks, I/O, רשת. biolatency/biosnoop חושפים דיסקים איטיים; tcpretrans ו-latency של tcp connect חושפים איבוד packets או בעיות ב-SYN backlog; execsnoop תופס סערות תהליכים לא צפויות; ו-profile של user stacks מראה אם GC או פונקציה חמה השתנו. כל כלי מצמצם את השכבה – scheduling של CPU, אחסון, רשת או האפליקציה – תוך דקות, בלי deploy מחדש." }
    },
    {
      q: { en: "Is eBPF-based observability a replacement for OpenTelemetry instrumentation?", he: "האם observability מבוסס eBPF מחליף instrumentation של OpenTelemetry?" },
      a: { en: "It's a strong complement, not a full replacement. eBPF gives zero-code coverage: L4/L7 golden signals per service pair, DNS, TCP health, profiles, even HTTP spans by parsing protocols (Beyla, Pixie, Hubble). It struggles with business context (tenant, order id), encrypted traffic unless hooking TLS libraries via uprobes, async context propagation across queues, and custom spans inside a request. Use eBPF for baseline coverage across every workload on day one, and OTel SDKs where you need business semantics and deep traces.", he: "זו השלמה חזקה, לא החלפה מלאה. eBPF נותן כיסוי בלי קוד: golden signals של L4/L7 לכל זוג שירותים, DNS, בריאות TCP, profiles, ואפילו spans של HTTP ע״י פענוח פרוטוקולים (Beyla, Pixie, Hubble). הוא מתקשה עם הקשר עסקי (tenant, order id), תעבורה מוצפנת אלא אם מתחברים לספריות TLS דרך uprobes, העברת context אסינכרונית דרך תורים, ו-spans מותאמים בתוך בקשה. משתמשים ב-eBPF לכיסוי בסיס של כל workload מהיום הראשון, וב-SDKs של OTel איפה שצריך סמנטיקה עסקית ו-traces עמוקים." }
    }
  ],
  quiz: [
    {
      q: { en: "What prevents a buggy eBPF program from crashing the kernel?", he: "מה מונע מתוכנית eBPF עם באג להפיל את ה-kernel?" },
      options: [
        { en: "It runs in user space", he: "היא רצה ב-user space" },
        { en: "The in-kernel verifier rejects unsafe programs at load time", he: "ה-verifier בתוך ה-kernel דוחה תוכניות לא בטוחות בזמן הטעינה" },
        { en: "Containers isolate it", he: "קונטיינרים מבודדים אותה" },
        { en: "It's interpreted by bpftrace", he: "bpftrace מפרש אותה" }
      ], answer: 1,
      explain: { en: "The verifier checks termination, memory safety and allowed helpers before the program is JIT-compiled and attached.", he: "ה-verifier בודק סיום, בטיחות זיכרון ו-helpers מותרים לפני שהתוכנית עוברת JIT ומחוברת." }
    },
    {
      q: { en: "In Cilium, which rules cause traffic to pass through the node's Envoy proxy?", he: "ב-Cilium, אילו חוקים גורמים לתעבורה לעבור דרך ה-Envoy של ה-node?" },
      options: [
        { en: "All L3/L4 NetworkPolicies", he: "כל ה-NetworkPolicies של L3/L4" },
        { en: "L7 rules such as HTTP method/path or DNS/FQDN matching", he: "חוקי L7 כמו HTTP method/path או התאמת DNS/FQDN" },
        { en: "kube-proxy replacement", he: "החלפת kube-proxy" },
        { en: "WireGuard encryption", he: "הצפנת WireGuard" }
      ], answer: 1,
      explain: { en: "L3/L4 enforcement is pure eBPF. L7 rules redirect the selected flows to a proxy (Envoy; DNS rules go through Cilium's DNS proxy).", he: "אכיפת L3/L4 היא eBPF טהור. חוקי L7 מפנים את ה-flows שנבחרו ל-proxy (Envoy; חוקי DNS עוברים דרך ה-DNS proxy של Cilium)." }
    },
    {
      q: { en: "Which tool shows how long threads wait for a CPU after becoming runnable?", he: "איזה כלי מראה כמה זמן threads מחכים ל-CPU אחרי שהם הופכים ל-runnable?" },
      options: [
        { en: "biolatency", he: "biolatency" },
        { en: "runqlat", he: "runqlat" },
        { en: "tcpretrans", he: "tcpretrans" },
        { en: "opensnoop", he: "opensnoop" }
      ], answer: 1,
      explain: { en: "runqlat histograms scheduler run-queue latency — the direct signal of CPU saturation or contention.", he: "runqlat מציג היסטוגרמה של run-queue latency של ה-scheduler – האות הישיר ל-CPU saturation או תחרות." }
    },
    {
      q: { en: "Main difference between Falco and Tetragon?", he: "מה ההבדל העיקרי בין Falco ל-Tetragon?" },
      options: [
        { en: "Falco only works on VMs", he: "Falco עובד רק על VMs" },
        { en: "Falco focuses on detection/alerting; Tetragon can also enforce in-kernel (e.g. Sigkill)", he: "Falco מתמקד בזיהוי/התראות; Tetragon יכול גם לאכוף בתוך ה-kernel (למשל Sigkill)" },
        { en: "Tetragon doesn't use eBPF", he: "Tetragon לא משתמש ב-eBPF" },
        { en: "They are identical", he: "הם זהים" }
      ], answer: 1,
      explain: { en: "Both use eBPF for visibility; Tetragon's selectors and actions can block or kill synchronously in the kernel, while Falco is primarily a detection engine.", he: "שניהם משתמשים ב-eBPF לנראות; ה-selectors וה-actions של Tetragon יכולים לחסום או להרוג באופן סינכרוני ב-kernel, בעוד Falco הוא בעיקר מנוע זיהוי." }
    }
  ],
  related: ["k8s-security-policy", "net-isolation", "linux-performance-60s", "staff-service-mesh", "k8s-troubleshooting-playbook"]
});
}

// ---------------------------------------------------------------------------
// 15. PostgreSQL at scale
// ---------------------------------------------------------------------------
{
const PG_MVCC = `<pre>UPDATE orders SET status='paid' WHERE id=42;   -- in txid 9001

heap page:
  (xmin=8000, xmax=9001)  id=42 status=new    &lt;- old version, now dead once 9001 commits
  (xmin=9001, xmax=0)     id=42 status=paid   &lt;- new version (new tuple, index entries too unless HOT)

A snapshot taken by a txn that started before 9001 still sees status=new.
The dead tuple can only be removed when NO running txn could still see it:
  oldest xmin horizon = min(oldest running txn, replication slots, hot_standby_feedback)
One idle-in-transaction session open for 6 hours = 6 hours of garbage nobody can vacuum.</pre>`;

const PG_VACUUM = `<pre>-- Who needs vacuum, and is autovacuum keeping up?
SELECT relname, n_live_tup, n_dead_tup,
       round(100.0*n_dead_tup/nullif(n_live_tup+n_dead_tup,0),1) AS dead_pct,
       last_autovacuum, autovacuum_count
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 5;

  relname | n_live_tup | n_dead_tup | dead_pct |       last_autovacuum
 ---------+------------+------------+----------+------------------------------
  events  |  412000000 |   61000000 |     12.9 | 2026-11-09 03:12:44+00
  orders  |   38000000 |     900000 |      2.3 | 2026-11-12 08:55:01+00

-- Default trigger: dead &gt; 50 + 0.2 * live  -&gt; events waits for ~82M dead rows. Tune per table:
ALTER TABLE events SET (autovacuum_vacuum_scale_factor = 0.01,
                        autovacuum_vacuum_insert_scale_factor = 0.01,  -- insert-only tables (PG13+)
                        autovacuum_vacuum_cost_limit = 2000);

-- Global knobs commonly raised on big boxes (postgresql.conf)
autovacuum_max_workers = 6            # default 3
autovacuum_vacuum_cost_limit = 2000   # default -1 =&gt; vacuum_cost_limit 200: very gentle
maintenance_work_mem / autovacuum_work_mem = 1GB
idle_in_transaction_session_timeout = '5min'   # kill the horizon-holders</pre>`;

const PG_WRAP = `<pre>-- XIDs are 32-bit: ~2.1 billion "in the past" visible at any time. Freezing marks old rows as
-- visible-to-all so their xid can be reused. Watch the age:
SELECT datname, age(datfrozenxid) AS xid_age,
       round(100.0*age(datfrozenxid)/2147483647, 1) AS pct_to_wraparound
FROM pg_database ORDER BY 2 DESC;

  datname | xid_age    | pct_to_wraparound
  app     | 1480000000 | 68.9            &lt;- page someone NOW

SELECT c.oid::regclass, age(c.relfrozenxid), pg_size_pretty(pg_total_relation_size(c.oid))
FROM pg_class c WHERE c.relkind IN ('r','m','t') ORDER BY 2 DESC LIMIT 5;

milestones:
  200M  autovacuum_freeze_max_age: anti-wraparound autovacuum starts (can't be cancelled by locks)
  1.6B  vacuum_failsafe_age (PG14+): vacuum drops cost delay and skips index cleanup to finish
  ~40M left: WARNING in logs on every txn
  ~3M left:  database stops assigning new XIDs -&gt; writes fail until a manual VACUUM completes</pre>`;

const PG_POOL = `<pre># pgbouncer.ini
[databases]
app = host=10.0.3.10 port=5432 dbname=app
[pgbouncer]
pool_mode = transaction        # server conn returned to pool at COMMIT/ROLLBACK
max_client_conn = 10000        # cheap: client sockets
default_pool_size = 40         # expensive: real Postgres backends per (db,user)
reserve_pool_size = 10
server_lifetime = 3600
max_prepared_statements = 200  # PgBouncer 1.21+: protocol-level prepared stmts in txn mode

-- Breaks in transaction mode (state lives on a server conn you no longer own):
--   SET search_path / SET statement_timeout (use SET LOCAL or role/db defaults)
--   session advisory locks (pg_advisory_lock), LISTEN/NOTIFY, temp tables across txns,
--   WITH HOLD cursors

$ psql -p 6432 pgbouncer -c 'SHOW POOLS;'
 database | cl_active | cl_waiting | sv_active | sv_idle | maxwait
 app      |      1850 |        240 |        40 |       0 |       3   &lt;- clients queueing 3s: pool too small or slow queries</pre>`;

const PG_REPL = `<pre>-- On the primary
SELECT application_name, client_addr, state, sync_state,
       pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)) AS replay_gap,
       write_lag, flush_lag, replay_lag
FROM pg_stat_replication;

-- On a replica
SELECT now() - pg_last_xact_replay_timestamp() AS replay_delay;   -- misleading when primary is idle

-- Slots retain WAL until consumed: an abandoned slot fills the primary's disk
SELECT slot_name, active, pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), restart_lsn)) AS retained
FROM pg_replication_slots;
-- PG13+: max_slot_wal_keep_size = '100GB' caps it (slot gets invalidated instead of disk full)</pre>`;

const PG_LOCKS = `<pre>-- Who blocks whom, right now
SELECT a.pid, pg_blocking_pids(a.pid) AS blocked_by, a.wait_event_type, a.state,
       now() - a.xact_start AS xact_age, left(a.query, 70) AS query
FROM pg_stat_activity a
WHERE cardinality(pg_blocking_pids(a.pid)) &gt; 0 OR a.state = 'idle in transaction'
ORDER BY xact_age DESC;

-- The classic outage: a "fast" DDL queues behind a long SELECT, and every query queues behind the DDL
-- session 1: long report        SELECT ... FROM orders ...           (AccessShareLock, 20 min)
-- session 2: migration          ALTER TABLE orders ADD COLUMN x int; (wants AccessExclusiveLock -&gt; waits)
-- sessions 3..N: app traffic    SELECT * FROM orders WHERE id=...    (queue behind session 2!)
-- Fix: always
SET lock_timeout = '3s';   -- fail fast and retry instead of freezing the table
SET statement_timeout = '15min';

-- Top queries by total time (pg_stat_statements must be in shared_preload_libraries)
SELECT queryid, calls, round(total_exec_time) AS total_ms, round(mean_exec_time, 2) AS mean_ms,
       rows, round(100.0*shared_blks_hit/nullif(shared_blks_hit+shared_blks_read,0),1) AS hit_pct,
       left(query, 60)
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;</pre>`;

const PG_EXPLAIN = `<pre>EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 7731 AND status = 'open';

Seq Scan on orders  (cost=0.00..912345.00 rows=12 width=96) (actual time=0.041..2873.112 rows=9 loops=1)
  Filter: ((customer_id = 7731) AND (status = 'open'))
  Rows Removed by Filter: 37999991
  Buffers: shared hit=40211 read=402113          &lt;- ~3.4 GB touched for 9 rows
Planning Time: 0.120 ms
Execution Time: 2873.201 ms

CREATE INDEX CONCURRENTLY orders_customer_open_idx ON orders (customer_id) WHERE status = 'open';

Index Scan using orders_customer_open_idx on orders (actual time=0.031..0.058 rows=9 loops=1)
  Index Cond: (customer_id = 7731)
  Buffers: shared hit=5
Execution Time: 0.081 ms
-- Read: estimated vs actual rows (bad stats -&gt; ANALYZE / extended statistics),
--       loops x time for nested loops, Buffers read (disk) vs hit (cache), Sort Method: external merge (work_mem).</pre>`;

INFRA.lessons.push({
  id: "staff-postgres-at-scale",
  track: "staff",
  order: 15,
  icon: "🐘",
  level: 3,
  minutes: 25,
  title: { en: "PostgreSQL at Scale: MVCC, Vacuum, Pooling, Replication & Locks", he: "PostgreSQL בקנה מידה: MVCC, Vacuum, Pooling, Replication ו-Locks" },
  tldr: {
    en: "Postgres never updates in place: every UPDATE writes a new row version, and vacuum must clean up — unless a long transaction pins the horizon. Most large-scale Postgres incidents are one of five things: bloat/autovacuum lag, XID wraparound, connection exhaustion, replication lag/slots, or a lock queue behind DDL. Know the queries that detect each.",
    he: "Postgres אף פעם לא מעדכן במקום: כל UPDATE כותב גרסת שורה חדשה, ו-vacuum צריך לנקות – אלא אם טרנזקציה ארוכה מקבעת את ה-horizon. רוב התקלות של Postgres בקנה מידה גדול הן אחד מחמישה: bloat או פיגור של autovacuum, XID wraparound, מיצוי connections, replication lag/slots, או תור locks מאחורי DDL. הכר את השאילתות שמזהות כל אחד."
  },
  intro: {
    en: `<p>The product is two years old and Postgres never gave you trouble. Then in one month everything happens. A table with 40 GB of data takes 200 GB on disk. After a deploy that added more pods, the database answers "too many connections". On Thursday a migration that took 50 ms in staging blocks the whole application for twenty minutes.</p>
<p>It looks like three unlucky accidents. In fact large Postgres systems nearly always fail in the same few ways: bloat, transaction ID wraparound, connections, replicas and locks. In this lesson we'll go through them, and for each one you'll get the query that shows it coming.</p>`,
    he: `<p>המוצר בן שנתיים, ו-Postgres אף פעם לא עשה לך בעיות. ואז בחודש אחד הכול קורה. טבלה עם 40 GB של דאטה תופסת 200 GB בדיסק. אחרי deploy שהוסיף pods, ה-database עונה "too many connections". וביום חמישי מיגרציה שלקחה 50 ms ב-staging חוסמת את כל האפליקציה לעשרים דקות.</p>
<p>זה נראה כמו שלוש תאונות של חוסר מזל. בפועל, מערכות Postgres גדולות נכשלות כמעט תמיד באותן דרכים בודדות: bloat, או transaction ID wraparound, או connections, או replicas, או locks. בשיעור הזה נעבור עליהן, ולכל אחת תקבל את השאילתה שמראה שהיא מתקרבת.</p>`
  },
  analogy: {
    en: "MVCC is a library that never erases a book: every edit prints a new edition and shelves it next to the old one, so readers who started with the old edition can finish. Vacuum is the librarian who removes editions nobody can still be reading. One reader who fell asleep in the reading room for six hours (an idle transaction) blocks the librarian from clearing anything newer than his book — and the shelves overflow.",
    he: "MVCC זו ספרייה שאף פעם לא מוחקת ספר: כל עריכה מדפיסה מהדורה חדשה ומניחה אותה ליד הישנה, כדי שקוראים שהתחילו עם הישנה יוכלו לסיים. Vacuum הוא הספרן שמוציא מהדורות שאף אחד כבר לא יכול לקרוא. קורא אחד שנרדם באולם הקריאה לשש שעות (טרנזקציה idle) מונע מהספרן לפנות כל דבר חדש יותר מהספר שלו – והמדפים עולים על גדותיהם."
  },
  sections: [
    {
      h: { en: "MVCC, vacuum and bloat", he: "MVCC, vacuum ו-bloat" },
      body: {
        en: `<p>Start with the table that takes 200 GB. To understand it, you need one fact: Postgres never updates a row in place. An UPDATE writes a <em>new version</em> of the row and marks the old one as dead. Each version carries <code>xmin</code>, the transaction that created it, and <code>xmax</code>, the one that deleted or replaced it. A reader takes a snapshot and decides by these numbers what it can see. That's MVCC, and it's why readers never block writers.</p>
<p>Follow one row through one UPDATE:</p>
${PG_MVCC}
<p>The old version can't go away while anybody might still need it. That's the last line of the sample, and it's the most common reason for a table that grows: one session that was left "idle in transaction".</p>
<p>The new version usually needs new index entries as well. The exception is a <strong>HOT</strong> update, when no indexed column changed and there is free space on the same page. On hot tables with many updates, set <code>fillfactor=80-90</code> to leave that space.</p>
<p>Who cleans up? <strong>Autovacuum</strong>. It makes dead tuples available for reuse (it doesn't shrink the files), updates the visibility map, which makes index-only scans possible, and freezes old rows. By default it starts when 20% of the table is dead. That's fine for 10k rows and terrible for 400M. This query shows who is waiting, and below it are the settings to change:</p>
${PG_VACUUM}
<p>Look at <code>events</code>: 61 million dead rows, and autovacuum isn't even planning to start until about 82 million. With a scale factor of 0.01 it runs often, and each run is small.</p>
<p>The space held by dead tuples and emptied pages is called <strong>bloat</strong>. You pay for it in I/O, in cache misses and in the size of backups. A plain VACUUM lets Postgres reuse the space. To give it back to the OS you need <code>VACUUM FULL</code>, which rewrites the table under an AccessExclusive lock (an outage on a big table), or <strong>pg_repack</strong>/pg_squeeze, which work online. It's better not to get there: tune autovacuum per table, keep transactions short, and use partitions, so you can drop an old partition instead of running DELETE.</p>
<p>Vacuum has one more job, freezing old rows. Skip it, and the price is much higher than disk space.</p>`,
        he: `<p>נתחיל בטבלה שתופסת 200 GB. כדי להבין אותה צריך עובדה אחת: Postgres אף פעם לא מעדכן שורה במקום. UPDATE כותב <em>גרסה חדשה</em> של השורה ומסמן את הישנה כמתה. כל גרסה נושאת <code>xmin</code>, הטרנזקציה שיצרה אותה, ו-<code>xmax</code>, זאת שמחקה או החליפה אותה. מי שקורא לוקח snapshot ומחליט לפי המספרים האלה מה הוא רואה. זה MVCC, ובגללו קוראים אף פעם לא חוסמים כותבים.</p>
<p>עקוב אחרי שורה אחת לאורך UPDATE אחד:</p>
${PG_MVCC}
<p>הגרסה הישנה לא יכולה להיעלם כל עוד מישהו אולי צריך אותה. זאת השורה האחרונה בדוגמה, וזאת הסיבה הנפוצה ביותר לטבלה שגדלה: session אחד שנשאר "idle in transaction".</p>
<p>בדרך כלל הגרסה החדשה צריכה גם רשומות אינדקס חדשות. היוצא מן הכלל הוא עדכון <strong>HOT</strong>, כשאף עמודה מאונדקסת לא השתנתה ויש מקום פנוי באותו page. בטבלאות חמות עם הרבה updates, הגדר <code>fillfactor=80-90</code> כדי להשאיר את המקום הזה.</p>
<p>מי מנקה? <strong>Autovacuum</strong>. הוא משחרר dead tuples לשימוש חוזר (הוא לא מקטין את הקבצים), מעדכן את ה-visibility map, שמאפשר index-only scans, ועושה freeze לשורות ישנות. כברירת מחדל הוא מתחיל כש-20% מהטבלה מתים. זה בסדר ל-10k שורות ונוראי ל-400M. השאילתה הזאת מראה מי מחכה, ומתחתיה ההגדרות שכדאי לשנות:</p>
${PG_VACUUM}
<p>הסתכל על <code>events</code>: יש בה 61 מיליון שורות מתות, ו-autovacuum אפילו לא מתכנן להתחיל עד 82 מיליון בערך. עם scale factor של 0.01 הוא רץ הרבה, וכל ריצה קטנה.</p>
<p>המקום שמוחזק על ידי dead tuples ו-pages שהתרוקנו נקרא <strong>bloat</strong>. משלמים עליו ב-I/O, ב-cache misses ובגודל הגיבויים. VACUUM רגיל מאפשר ל-Postgres להשתמש שוב במקום. כדי להחזיר אותו למערכת ההפעלה צריך <code>VACUUM FULL</code>, שכותב את הטבלה מחדש תחת lock מסוג AccessExclusive (זה outage בטבלה גדולה), או <strong>pg_repack</strong>/pg_squeeze, שעובדים אונליין. עדיף לא להגיע לשם: כוון autovacuum לכל טבלה, שמור על טרנזקציות קצרות, והשתמש ב-partitions, כדי שתוכל לעשות drop ל-partition ישן במקום להריץ DELETE.</p>
<p>ל-vacuum יש עוד תפקיד, freeze לשורות ישנות. אם מדלגים עליו, המחיר גבוה הרבה יותר ממקום בדיסק.</p>`
      }
    },
    {
      h: { en: "Transaction ID wraparound: the slow-motion outage", he: "Transaction ID wraparound: ה-outage בהילוך איטי" },
      body: {
        en: `<p>Transaction IDs have 32 bits, and Postgres compares them in a circle (modulo 2^32). So at any moment only about 2.1 billion transactions can be "in the past". A row that's older than that would suddenly look like it comes from the future. It would become invisible, which for you means data loss. To prevent it, vacuum <strong>freezes</strong> old rows, and marks them as visible to everybody forever.</p>
<p>If freezing falls behind, Postgres protects itself in stages, and in the last one it refuses to write. The first query shows how close you are:</p>
${PG_WRAP}
<p>This isn't a theoretical number. A system that burns 5,000 txid/s uses 432M XIDs per day. If freezing is stuck, you have days, not months.</p>
<p>What makes it stuck? Mostly the same things that keep dead rows alive: a long transaction or a forgotten prepared transaction, an inactive replication slot, or <code>hot_standby_feedback</code> from a replica with long queries. Another cause is an autovacuum that's too throttled to finish a table of several TB.</p>
<blockquote>⚠️ Production tip: alert when <code>age(datfrozenxid)</code> passes ~40-50% of 2^31. That's well past the routine trigger at 200M, and still early enough to act calmly. Alert also on the age of the oldest transaction in <code>pg_stat_activity</code>. If you're near the edge, kill whatever holds the horizon, drop dead slots, and run a manual <code>VACUUM (FREEZE, VERBOSE)</code> on the oldest tables, without <code>FULL</code>.</blockquote>
<p>That failure takes weeks to arrive. The next one arrives in the minute you scale out.</p>`,
        he: `<p>ל-transaction IDs יש 32 ביט, ו-Postgres משווה אותם במעגל (מודולו <bdi dir="ltr">2^32</bdi>). לכן בכל רגע רק 2.1 מיליארד טרנזקציות בערך יכולות להיות "בעבר". שורה ישנה יותר מזה הייתה נראית פתאום כאילו היא מהעתיד. היא הייתה הופכת לבלתי נראית, ומבחינתך זה אובדן מידע. כדי למנוע את זה, vacuum עושה <strong>freeze</strong> לשורות ישנות, ומסמן אותן כגלויות לכולם לתמיד.</p>
<p>אם ה-freeze מפגר, Postgres מגן על עצמו בשלבים, ובאחרון הוא מסרב לכתוב. השאילתה הראשונה מראה כמה אתה קרוב:</p>
${PG_WRAP}
<p>זה לא מספר תאורטי. מערכת ששורפת 5,000 txid בשנייה משתמשת ב-432M XIDs ביום. אם ה-freeze תקוע, יש לך ימים, לא חודשים.</p>
<p>מה תוקע אותו? בעיקר אותם דברים שמשאירים שורות מתות בחיים: טרנזקציה ארוכה או prepared transaction שנשכחה, replication slot לא פעיל, או <code>hot_standby_feedback</code> מ-replica עם שאילתות ארוכות. סיבה נוספת היא autovacuum שמוגבל מדי בשביל לסיים טבלה של כמה TB.</p>
<blockquote>⚠️ טיפ לפרודקשן: הגדר התראה כש-<code>age(datfrozenxid)</code> עובר 40-50% מ-<bdi dir="ltr">2^31</bdi> בערך. זה הרבה אחרי הטריגר השגרתי ב-200M, ועדיין מוקדם מספיק כדי לפעול ברוגע. הגדר התראה גם על הגיל של הטרנזקציה הכי ישנה ב-<code>pg_stat_activity</code>. אם אתה קרוב לקצה, הרוג את מי שמחזיק את ה-horizon, מחק slots מתים, והרץ ידנית <code>VACUUM (FREEZE, VERBOSE)</code> על הטבלאות הכי ישנות, בלי <code>FULL</code>.</blockquote>
<p>לתקלה הזאת לוקח שבועות להגיע. הבאה מגיעה באותה דקה שבה עושים scale out.</p>`
      }
    },
    {
      h: { en: "Connections and pooling (PgBouncer)", he: "Connections ו-pooling (PgBouncer)" },
      body: {
        en: `<p>Now "too many connections". In Postgres every connection is a separate process of the operating system with its own memory: a few MB when idle, and much more with big <code>work_mem</code> sorts or many cached plans. Do the math for our deploy: 200 pods with a pool of 20 connections each are already 4,000 processes. Memory gets tight, and they compete over snapshots and the lock manager long before the CPU is busy.</p>
<p>But most of these connections do nothing at any given moment. Throughput usually peaks when the number of <em>active</em> queries is a small multiple of the CPU cores. So put a pooler in the middle, which gives thousands of clients a few real connections. In the config, compare the two sizes, and then look at the output at the bottom:</p>
${PG_POOL}
<p>10,000 clients may connect, and only 40 backends exist. In the output, <code>cl_waiting</code> is 240 and <code>maxwait</code> is 3 seconds. That's how a pool that is too small, or queries that are too slow, looks from here.</p>
<p>How can 40 serve so many? It depends on when a client gives its connection back:</p>
<table>
<tr><th>pool_mode</th><th>Server conn held for</th><th>Multiplexing</th><th>Caveat</th></tr>
<tr><td>session</td><td>whole client session</td><td>none (just reuse)</td><td>fully compatible</td></tr>
<tr><td>transaction</td><td>one transaction</td><td>high: 10,000 clients → 40 backends</td><td>no session state (SET, advisory locks, LISTEN)</td></tr>
<tr><td>statement</td><td>one statement</td><td>highest</td><td>multi-statement transactions forbidden</td></tr>
</table>
<p><code>transaction</code> is the mode most people need, and the caveat column is the bug you'll meet. Two transactions of the same client may run on two different backends, so anything you set on the session is lost, or worse, stays there for somebody else.</p>
<p>If you don't want to run PgBouncer yourself, there are RDS Proxy, the built-in PgBouncer of Azure Flexible Server and the managed connection pooling of Cloud SQL. PgCat, Odyssey and Supavisor add sharding or multi-tenant pooling. You can place PgBouncer near the application (sidecar or per node), or as a central HA tier behind a Service. The central tier makes a global limit easier.</p>
<p>When one server isn't enough for the reads, people add replicas. That brings a new kind of surprise.</p>`,
        he: `<p>עכשיו "too many connections". ב-Postgres כל connection הוא תהליך נפרד של מערכת ההפעלה עם זיכרון משלו: כמה MB כשהוא idle, והרבה יותר עם sorts גדולים של <code>work_mem</code> או עם הרבה plans ב-cache. עשה את החשבון ל-deploy שלנו: 200 pods עם pool של 20 connections כל אחד הם כבר 4,000 תהליכים. הזיכרון נהיה צפוף, והם מתחרים על snapshots ועל ה-lock manager הרבה לפני שה-CPU עסוק.</p>
<p>אבל רוב ה-connections האלה לא עושים כלום ברגע נתון. ה-throughput מגיע בדרך כלל לשיא כשמספר השאילתות <em>הפעילות</em> הוא כפולה קטנה של מספר ה-cores. לכן שמים באמצע pooler, שנותן לאלפי לקוחות מעט connections אמיתיים. בקונפיג, השווה בין שני הגדלים, ואז הסתכל על הפלט למטה:</p>
${PG_POOL}
<p>עד 10,000 לקוחות יכולים להתחבר, וקיימים רק 40 backends. בפלט, <code>cl_waiting</code> הוא 240 ו-<code>maxwait</code> הוא 3 שניות. ככה נראים מכאן pool קטן מדי, או שאילתות איטיות מדי.</p>
<p>איך 40 יכולים לשרת כל כך הרבה? זה תלוי מתי הלקוח מחזיר את ה-connection שלו:</p>
<table>
<tr><th>pool_mode</th><th>ה-connection לשרת מוחזק למשך</th><th>Multiplexing</th><th>הסתייגות</th></tr>
<tr><td>session</td><td>כל ה-session של ה-client</td><td>אין (רק reuse)</td><td>תואם לחלוטין</td></tr>
<tr><td>transaction</td><td>טרנזקציה אחת</td><td>גבוה: 10,000 clients ← 40 backends</td><td>בלי session state (SET, advisory locks, LISTEN)</td></tr>
<tr><td>statement</td><td>statement אחד</td><td>הכי גבוה</td><td>טרנזקציות עם כמה statements אסורות</td></tr>
</table>
<p>המצב <code>transaction</code> הוא מה שרוב האנשים צריכים, ועמודת המגבלות היא הבאג שתפגוש. שתי טרנזקציות של אותו לקוח יכולות לרוץ על שני backends שונים, ולכן כל מה שהגדרת על ה-session הולך לאיבוד, או גרוע יותר, נשאר שם בשביל מישהו אחר.</p>
<p>אם אתה לא רוצה להריץ PgBouncer בעצמך, יש את RDS Proxy, את ה-PgBouncer המובנה של Azure Flexible Server ואת ה-managed connection pooling של Cloud SQL. הכלים PgCat, Odyssey ו-Supavisor מוסיפים sharding או pooling ל-multi-tenant. אפשר לשים את PgBouncer קרוב לאפליקציה (sidecar או אחד לכל node), או כשכבה מרכזית ב-HA מאחורי Service. בשכבה מרכזית קל יותר להגדיר מגבלה גלובלית.</p>
<p>כששרת אחד לא מספיק לקריאות, מוסיפים replicas. זה מביא סוג חדש של הפתעה.</p>`
      }
    },
    {
      h: { en: "Replicas, replication lag and lock contention", he: "Replicas, replication lag ותחרות על locks" },
      body: {
        en: `<p>A user saves a new profile picture, the page reloads, and the old one is there. The write went to the primary, and the read went to a replica that hadn't received it yet. Streaming replicas apply the WAL asynchronously by default, so reads from them are <strong>eventually consistent</strong>.</p>
<p>There are two common fixes. After a write, send the reads of that user to the primary for N seconds. Or wait until the replica passes the LSN of the write (<code>pg_last_wal_replay_lsn()</code> &gt;= the LSN of the commit). In both cases you need to know how far behind the replicas are:</p>
${PG_REPL}
<p>Don't skip the third query. A replication slot keeps WAL until somebody reads it, so a slot that everybody forgot fills the disk of the primary.</p>
<p>A replica has a second problem. A long query there may need rows that vacuum already removed on the primary. After <code>max_standby_streaming_delay</code> (30s by default) Postgres cancels it: <em>"canceling statement due to conflict with recovery"</em>. You can set <code>hot_standby_feedback=on</code>, and the cancellations stop, but now the long queries of the replica hold back vacuum on the primary, and the bloat moves there. The clean solution is separate replicas for OLTP and for analytics, or logical replication / CDC into a warehouse.</p>
<p>Which leaves us with Thursday, and the 50 ms migration that blocked everybody for 20 minutes. The reason is in the <strong>lock</strong> queue, which is FIFO. The first query below shows who blocks whom. Then read the three sessions in the comments, slowly:</p>
${PG_LOCKS}
<p>The ALTER wasn't slow. It <em>waited</em> for a long report, and while it waited, every new SELECT stood in line behind it. With <code>lock_timeout = '3s'</code> the migration would have failed after three seconds, and you'd run it again later.</p>
<p>The last query in that sample tells you which statements take the most time in total. When you have a suspect, don't guess. Look at its plan with real numbers. Compare the <code>Buffers</code> line before and after the index:</p>
${PG_EXPLAIN}
<p>From 3.4 GB to 5 pages for the same 9 rows. The two comments at the end are what to look for in any plan.</p>
<p>So the month in the opening wasn't bad luck. A forgotten transaction kept the garbage, the pods opened more processes than the server could carry, and the ALTER had no <code>lock_timeout</code>. Each of them was visible earlier: in <code>pg_stat_user_tables</code>, in <code>SHOW POOLS</code>, in <code>pg_blocking_pids</code>.</p>
<p>What to remember: keep transactions short. A long one blocks vacuum, brings wraparound closer and makes the lock queue longer, so it's behind most of this lesson. To change a schema without a Thursday like ours, continue with <a href="#/lesson/staff-zero-downtime-migrations">zero-downtime migrations</a>. For more on replicas, read <a href="#/lesson/db-replication">database replication</a>.</p>`,
        he: `<p>משתמש שומר תמונת פרופיל חדשה, הדף נטען מחדש, והתמונה הישנה עדיין שם. הכתיבה הלכה ל-primary, והקריאה הלכה ל-replica שעוד לא קיבל אותה. streaming replicas מחילים את ה-WAL באופן אסינכרוני כברירת מחדל, ולכן קריאות מהם הן <strong>eventually consistent</strong>.</p>
<p>יש שני תיקונים נפוצים. אחרי כתיבה, שלח את הקריאות של אותו משתמש ל-primary למשך N שניות. או חכה שה-replica יעבור את ה-LSN של הכתיבה (כלומר ש-<code>pg_last_wal_replay_lsn()</code> יגיע לפחות ל-LSN של ה-commit). בשני המקרים צריך לדעת כמה ה-replicas מפגרים:</p>
${PG_REPL}
<p>אל תדלג על השאילתה השלישית. replication slot שומר WAL עד שמישהו קורא אותו, ולכן slot שכולם שכחו ממלא את הדיסק של ה-primary.</p>
<p>ל-replica יש בעיה שנייה. שאילתה ארוכה שם אולי צריכה שורות ש-vacuum כבר מחק ב-primary. אחרי <code>max_standby_streaming_delay</code> (כברירת מחדל 30 שניות) Postgres מבטל אותה, עם ההודעה <em>"canceling statement due to conflict with recovery"</em>. אפשר להגדיר <code>hot_standby_feedback=on</code>, והביטולים נפסקים, אבל עכשיו השאילתות הארוכות של ה-replica מעכבות את ה-vacuum ב-primary, וה-bloat עובר לשם. הפתרון הנקי הוא replicas נפרדים ל-OLTP ולאנליטיקה, או logical replication / CDC לתוך warehouse.</p>
<p>נשאר לנו יום חמישי, והמיגרציה של 50 ms שחסמה את כולם ל-20 דקות. הסיבה נמצאת בתור של ה-<strong>locks</strong>, שהוא FIFO. השאילתה הראשונה כאן מראה מי חוסם את מי. אחריה קרא לאט את שלושת ה-sessions שבהערות:</p>
${PG_LOCKS}
<p>ה-ALTER לא היה איטי. הוא <em>חיכה</em> לדוח ארוך, ובזמן שהוא חיכה, כל SELECT חדש עמד בתור מאחוריו. עם <code>lock_timeout = '3s'</code> המיגרציה הייתה נכשלת אחרי שלוש שניות, והיית מריץ אותה שוב אחר כך.</p>
<p>השאילתה האחרונה בדוגמה אומרת אילו פקודות לוקחות הכי הרבה זמן בסך הכול. כשיש לך חשוד, אל תנחש. הסתכל על ה-plan שלו עם מספרים אמיתיים. השווה את השורה <code>Buffers</code> לפני האינדקס ואחריו:</p>
${PG_EXPLAIN}
<p>ירדנו מ-3.4 GB ל-5 pages בשביל אותן 9 שורות. שתי ההערות בסוף הן מה שכדאי לחפש בכל plan.</p>
<p>אז החודש מהפתיחה לא היה חוסר מזל. טרנזקציה שנשכחה שמרה את הזבל, ה-pods פתחו יותר תהליכים ממה שהשרת יכול לשאת, ול-ALTER לא היה <code>lock_timeout</code>. את כל אחד מהם אפשר היה לראות קודם: ב-<code>pg_stat_user_tables</code>, ב-<code>SHOW POOLS</code>, ב-<code>pg_blocking_pids</code>.</p>
<p>מה לזכור: שמור על טרנזקציות קצרות. טרנזקציה ארוכה חוסמת vacuum, מקרבת wraparound ומאריכה את תור ה-locks, ולכן היא עומדת מאחורי רוב השיעור הזה. כדי לשנות סכמה בלי יום חמישי כמו שלנו, המשך אל השיעור על <a href="#/lesson/staff-zero-downtime-migrations">מיגרציות בלי downtime</a>. לעוד על replicas, קרא את השיעור על <a href="#/lesson/db-replication">database replication</a>.</p>`
      }
    }
  ],
  diagram: "app pods (10k client conns) -> PgBouncer (txn mode, 40 server conns) -> primary --WAL--> replica-oltp (lag < 1s)\n                                                                          \\--WAL--> replica-analytics (hot_standby_feedback off)\nlong txn / idle-in-txn / stale slot -> holds xmin horizon -> vacuum can't clean -> bloat + XID age grows",
  handsOn: [
    { cmd: "psql -c \"SELECT pid, now()-xact_start AS age, state, left(query,50) FROM pg_stat_activity WHERE xact_start IS NOT NULL ORDER BY age DESC LIMIT 5;\"", what: { en: "Find the oldest open transactions — the usual cause of bloat and stuck freezing.", he: "מוצאים את הטרנזקציות הפתוחות הכי ישנות – הסיבה הרגילה ל-bloat ול-freeze תקוע." } },
    { cmd: "psql -c \"SELECT datname, age(datfrozenxid) FROM pg_database ORDER BY 2 DESC;\"", what: { en: "Check XID age per database; graph it and alert well before 1 billion.", he: "בודקים XID age לכל database; מציגים בגרף ומתריעים הרבה לפני מיליארד." } },
    { cmd: "psql -c \"CREATE EXTENSION IF NOT EXISTS pg_stat_statements;\" -c \"SELECT calls, round(mean_exec_time,1) mean_ms, left(query,60) FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;\"", what: { en: "Rank queries by total time — optimise the top 3 before buying a bigger instance.", he: "מדרגים שאילתות לפי זמן כולל – מייעלים את שלוש המובילות לפני שקונים instance גדול יותר." } },
    { cmd: "pgbench -i -s 50 bench && pgbench -c 200 -j 8 -T 60 -p 5432 bench; pgbench -c 200 -j 8 -T 60 -p 6432 bench", what: { en: "Compare TPS with 200 clients direct vs through PgBouncer in transaction mode.", he: "משווים TPS עם 200 clients ישירות מול דרך PgBouncer במצב transaction." } }
  ],
  mnemonic: { en: "The five Postgres fires: Bloat, Wraparound, Connections, Lag, Locks. Almost every one traces back to a long transaction.", he: "חמש השריפות של Postgres: Bloat, Wraparound, Connections, Lag, Locks. כמעט כולן מתחילות מטרנזקציה ארוכה." },
  pitfalls: [
    { en: "Leaving autovacuum defaults on 100M+ row tables: 20% scale factor means tens of millions of dead rows before it even starts, then a slow throttled run.", he: "להשאיר את ברירות המחדל של autovacuum בטבלאות של 100M+ שורות: scale factor של 20% אומר עשרות מיליוני שורות מתות לפני שהוא בכלל מתחיל, ואז ריצה איטית ומוגבלת." },
    { en: "Running DDL without lock_timeout: a blocked ALTER TABLE queues every subsequent query on that table behind it.", he: "להריץ DDL בלי lock_timeout: ALTER TABLE חסום מכניס כל שאילתה שבאה אחריו על הטבלה לתור מאחוריו." },
    { en: "Switching PgBouncer to transaction mode without auditing session state: SET search_path, advisory locks and LISTEN silently misbehave.", he: "להעביר PgBouncer למצב transaction בלי לבדוק session state: SET search_path, advisory locks ו-LISTEN מתנהגים לא נכון בשקט." },
    { en: "Forgotten logical replication slots (old CDC connector): WAL piles up until the primary's disk is full.", he: "Logical replication slots שנשכחו (CDC connector ישן): ה-WAL נערם עד שהדיסק של ה-primary מתמלא." }
  ],
  interview: [
    {
      q: { en: "Disk usage on a 2 TB Postgres primary grows 50 GB/day while row counts are flat. Diagnose.", he: "השימוש בדיסק ב-primary של Postgres בגודל 2TB גדל ב-50GB ביום, בזמן שמספר השורות קבוע. אבחן." },
      a: { en: "Flat rows + growing disk = either bloat or retained WAL. Check pg_replication_slots for inactive slots retaining WAL, and pg_wal size. Then dead tuples per table (pg_stat_user_tables) and what holds the xmin horizon: oldest xact_start in pg_stat_activity, idle in transaction sessions, pg_prepared_xacts, backend_xmin of replicas with hot_standby_feedback. Fix the holder first (timeouts, drop slot, cap with max_slot_wal_keep_size), let autovacuum catch up with per-table tuning and more workers/cost limit, then reclaim existing bloat online with pg_repack. Prevent with alerts on oldest transaction age and slot retention.", he: "שורות קבועות + דיסק שגדל = או bloat או WAL שנשמר. בודקים pg_replication_slots ל-slots לא פעילים שמחזיקים WAL, ואת הגודל של pg_wal. אחר כך dead tuples לכל טבלה (pg_stat_user_tables) ומה מחזיק את ה-xmin horizon: ה-xact_start הכי ישן ב-pg_stat_activity, sessions במצב idle in transaction, pg_prepared_xacts, ה-backend_xmin של replicas עם hot_standby_feedback. קודם מתקנים את המחזיק (timeouts, drop ל-slot, הגבלה עם max_slot_wal_keep_size), נותנים ל-autovacuum להדביק את הפער עם כוונון לכל טבלה ועוד workers/cost limit, ואז משחררים את ה-bloat הקיים אונליין עם pg_repack. מונעים עם התראות על גיל הטרנזקציה הכי ישנה ועל WAL שנשמר ב-slots." }
    },
    {
      q: { en: "Your app scales from 50 to 500 pods for a sale. What happens to Postgres and how do you design for it?", he: "האפליקציה עולה מ-50 ל-500 pods בשביל מבצע. מה קורה ל-Postgres ואיך מתכננים לזה?" },
      a: { en: "With per-pod pools of 10, connections go from 500 to 5,000 — beyond max_connections, or under it but with memory pressure and contention that cuts throughput. Design: a pooler tier (PgBouncer transaction mode or RDS Proxy) so client connections are decoupled from server connections sized to cores; small per-pod pools; HPA max tied to DB capacity, not just CPU; offload reads to replicas with read-your-writes handling; cache hot reads; and load test the sale with realistic connection counts. Also set statement_timeout and pool acquire timeouts so overload fails fast instead of queuing forever.", he: "עם pool של 10 לכל pod, ה-connections עולים מ-500 ל-5,000 – מעבר ל-max_connections, או מתחת אבל עם memory pressure ותחרות שמורידים את ה-throughput. תכנון: שכבת pooler (PgBouncer במצב transaction או RDS Proxy) כך ש-connections של clients מנותקים מ-connections לשרת שמוגדרים לפי מספר ה-cores; pools קטנים לכל pod; ה-max של HPA קשור לקיבולת ה-DB, לא רק ל-CPU; העברת קריאות ל-replicas עם טיפול ב-read-your-writes; cache לקריאות חמות; ו-load test למבצע עם מספרי connections מציאותיים. וגם statement_timeout ו-timeouts לקבלת connection מה-pool, כך שעומס יתר נכשל מהר במקום לחכות בתור לנצח." }
    },
    {
      q: { en: "When would you choose partitioning, and what does it cost?", he: "מתי היית בוחר ב-partitioning, ומה זה עולה?" },
      a: { en: "For very large, time-series-like tables (events, audit logs) where most queries filter by the partition key and retention is by age: dropping a monthly partition is instant and creates no bloat, vacuum and index maintenance work per partition, and partition pruning skips irrelevant data. Costs: queries without the partition key scan all partitions; unique constraints must include the partition key; too many partitions (thousands) slow planning; and you need automation (pg_partman) to create future partitions. It's not a substitute for indexes, and it doesn't scale writes beyond one node — that's sharding (Citus, app-level).", he: "לטבלאות גדולות מאוד בסגנון time-series (events, audit logs) שבהן רוב השאילתות מסננות לפי מפתח ה-partition וה-retention הוא לפי גיל: drop ל-partition חודשי הוא מיידי ולא יוצר bloat, עבודת vacuum ותחזוקת אינדקסים היא לכל partition, ו-partition pruning מדלג על מידע לא רלוונטי. עלויות: שאילתות בלי מפתח ה-partition סורקות את כל ה-partitions; unique constraints חייבים לכלול את מפתח ה-partition; יותר מדי partitions (אלפים) מאטים את ה-planning; וצריך אוטומציה (pg_partman) ליצירת partitions עתידיים. זה לא תחליף לאינדקסים, וזה לא מגדיל כתיבות מעבר ל-node אחד – בשביל זה יש sharding (Citus, ברמת האפליקציה)." }
    }
  ],
  quiz: [
    {
      q: { en: "Why can a single 'idle in transaction' session cause table bloat across the database?", he: "למה session אחד במצב 'idle in transaction' יכול לגרום ל-bloat בטבלאות בכל ה-database?" },
      options: [
        { en: "It holds an AccessExclusive lock", he: "הוא מחזיק lock מסוג AccessExclusive" },
        { en: "It pins the xmin horizon, so vacuum can't remove tuples that died after its snapshot", he: "הוא מקבע את ה-xmin horizon, כך ש-vacuum לא יכול להסיר tuples שמתו אחרי ה-snapshot שלו" },
        { en: "It consumes all connections", he: "הוא צורך את כל ה-connections" },
        { en: "It disables autovacuum", he: "הוא מכבה את autovacuum" }
      ], answer: 1,
      explain: { en: "Dead tuples are removable only if no running snapshot could see them. The oldest snapshot defines the horizon for every table.", he: "Dead tuples ניתנים להסרה רק אם אף snapshot רץ לא יכול לראות אותם. ה-snapshot הכי ישן מגדיר את ה-horizon לכל הטבלאות." }
    },
    {
      q: { en: "What happens when a database gets within a few million XIDs of wraparound?", he: "מה קורה כש-database מגיע למרחק של כמה מיליוני XIDs מ-wraparound?" },
      options: [
        { en: "Postgres silently wraps around and old rows disappear", he: "Postgres עושה wraparound בשקט ושורות ישנות נעלמות" },
        { en: "It stops assigning new transaction IDs: writes fail until vacuum freezes old rows", he: "הוא מפסיק להקצות transaction IDs חדשים: כתיבות נכשלות עד ש-vacuum עושה freeze לשורות ישנות" },
        { en: "It switches to 64-bit XIDs automatically", he: "הוא עובר אוטומטית ל-XIDs של 64-bit" },
        { en: "Replicas take over", he: "ה-replicas משתלטים" }
      ], answer: 1,
      explain: { en: "To protect data, Postgres refuses new XIDs near the limit. Recovery means a (possibly long) manual VACUUM of the oldest tables.", he: "כדי להגן על המידע, Postgres מסרב ל-XIDs חדשים ליד הגבול. ההתאוששות היא VACUUM ידני (שעלול להיות ארוך) לטבלאות הכי ישנות." }
    },
    {
      q: { en: "Which feature breaks under PgBouncer transaction pooling?", he: "איזה פיצ'ר נשבר תחת PgBouncer במצב transaction pooling?" },
      options: [
        { en: "Multi-statement transactions", he: "טרנזקציות עם כמה statements" },
        { en: "Session-level SET and pg_advisory_lock", he: "SET ברמת session ו-pg_advisory_lock" },
        { en: "SELECT queries", he: "שאילתות SELECT" },
        { en: "COMMIT", he: "COMMIT" }
      ], answer: 1,
      explain: { en: "Your next transaction may run on a different server connection, so session state disappears. Use SET LOCAL, role/database defaults and transaction-level advisory locks.", he: "הטרנזקציה הבאה שלך עשויה לרוץ על connection אחר לשרת, כך ש-session state נעלם. משתמשים ב-SET LOCAL, ברירות מחדל לפי role/database ו-advisory locks ברמת טרנזקציה." }
    },
    {
      q: { en: "An ALTER TABLE ADD COLUMN (metadata-only) caused a 10-minute outage. Most likely cause?", he: "ALTER TABLE ADD COLUMN (שינוי metadata בלבד) גרם ל-outage של 10 דקות. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "It rewrote the whole table", he: "הוא כתב מחדש את כל הטבלה" },
        { en: "It waited for AccessExclusiveLock behind a long query, and all later queries queued behind it", he: "הוא חיכה ל-AccessExclusiveLock מאחורי שאילתה ארוכה, וכל השאילתות שאחריו נכנסו לתור מאחוריו" },
        { en: "Autovacuum was running", he: "Autovacuum רץ" },
        { en: "The replica lagged", he: "ה-replica פיגר" }
      ], answer: 1,
      explain: { en: "Lock requests queue FIFO. Use lock_timeout (a few seconds) and retry, so the DDL gives up instead of blocking the table.", he: "בקשות lock נכנסות לתור FIFO. משתמשים ב-lock_timeout (כמה שניות) ו-retry, כך שה-DDL מוותר במקום לחסום את הטבלה." }
    }
  ],
  related: ["db-operations", "db-replication", "db-indexes", "db-transactions", "staff-zero-downtime-migrations"]
});
}

// ---------------------------------------------------------------------------
// 16. Zero-downtime migrations
// ---------------------------------------------------------------------------
{
const ZD_PHASES = `<pre>Rename users.fullname -&gt; users.display_name, zero downtime:

 phase  schema                         app version                     reversible?
 1 EXPAND   ADD COLUMN display_name    v1 (ignores it)                 yes (drop column)
 2 DUAL     -                          v2 writes BOTH, reads fullname  yes (deploy v1)
 3 BACKFILL batch copy old -&gt; new      v2                              yes
 4 SWITCH   -                          v3 reads display_name (flag),   yes (flip flag back;
                                          still writes both            both columns current)
 5 STOP     -                          v4 writes only display_name     harder: fullname goes stale
 6 CONTRACT DROP COLUMN fullname       v4                              no (restore from backup)
        ^ days/weeks later, after v1-v3 can no longer be deployed anywhere</pre>`;

const ZD_PG = `<pre>-- Every DDL session in a migration tool should start with:
SET lock_timeout = '3s';            -- fail fast instead of queueing the table (retry with backoff)
SET statement_timeout = '0';        -- (only for long CONCURRENTLY/VALIDATE steps)

-- SAFE (metadata-only in PG11+): nullable column, or constant/non-volatile default
ALTER TABLE users ADD COLUMN display_name text;
ALTER TABLE users ADD COLUMN tier text NOT NULL DEFAULT 'free';

-- UNSAFE: full table rewrite + AccessExclusive for the duration
ALTER TABLE users ALTER COLUMN id TYPE bigint;            -- use new column + backfill + swap
ALTER TABLE users ADD COLUMN token uuid DEFAULT gen_random_uuid();  -- volatile default rewrites

-- NOT NULL without a long lock: constraint NOT VALID, validate (weaker lock), then SET NOT NULL
ALTER TABLE users ADD CONSTRAINT display_name_nn CHECK (display_name IS NOT NULL) NOT VALID;
ALTER TABLE users VALIDATE CONSTRAINT display_name_nn;    -- SHARE UPDATE EXCLUSIVE: reads+writes continue
ALTER TABLE users ALTER COLUMN display_name SET NOT NULL; -- PG12+: uses the valid CHECK, no scan
ALTER TABLE users DROP CONSTRAINT display_name_nn;

-- Foreign keys the same way
ALTER TABLE orders ADD CONSTRAINT orders_user_fk FOREIGN KEY (user_id) REFERENCES users(id) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT orders_user_fk;

-- Indexes: never plain CREATE INDEX on a hot table (blocks writes for the whole build)
CREATE INDEX CONCURRENTLY users_display_name_idx ON users (display_name);
-- cannot run inside a transaction block; takes ~2-3x longer; waits for old txns to finish.
-- On failure it leaves an INVALID index that still costs writes:
SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
DROP INDEX CONCURRENTLY users_display_name_idx;   -- then retry
-- Unique constraint without blocking: build unique index concurrently, then attach
ALTER TABLE users ADD CONSTRAINT users_email_uq UNIQUE USING INDEX users_email_uq_idx;</pre>`;

const ZD_BACKFILL = `<pre># Batched, resumable, throttled backfill (keyset pagination, not OFFSET)
last_id=0
while :; do
  last_id=$(psql -Atq -v ON_ERROR_STOP=1 -c "
    WITH batch AS (
      SELECT id FROM users
      WHERE id &gt; $last_id AND display_name IS NULL
      ORDER BY id LIMIT 5000)
    UPDATE users u SET display_name = u.fullname
    FROM batch WHERE u.id = batch.id
    RETURNING u.id" | sort -n | tail -1)
  [ -z "$last_id" ] &amp;&amp; break
  echo "up to id=$last_id"; sleep 0.2      # throttle: watch replica lag + p99 while it runs
done

guard rails while backfilling:
  - batch 1k-10k rows, each its own short transaction (vacuum can keep up, locks are brief)
  - pause automatically if replica lag &gt; 5s or DB CPU &gt; 70%
  - idempotent (WHERE display_name IS NULL), so it can be killed and resumed
  - for 100M+ rows estimate: 5,000 rows / 0.3 s  ~= 60M rows/hour</pre>`;

const ZD_MYSQL = `<pre># MySQL: many ALTERs are INSTANT/INPLACE in 8.0+, check first:
ALTER TABLE users ADD COLUMN display_name VARCHAR(255), ALGORITHM=INSTANT;   -- errors if not possible

# gh-ost: triggerless, copies rows + tails the binlog, cut-over via atomic rename
gh-ost --host=db-replica-1 --database=app --table=users \\
  --alter="MODIFY id BIGINT NOT NULL AUTO_INCREMENT" \\
  --chunk-size=2000 --max-load=Threads_running=25 --critical-load=Threads_running=60 \\
  --max-lag-millis=1500 --postpone-cut-over-flag-file=/tmp/ghost.postpone \\
  --allow-on-master --execute
# throttle/pause/resume live via its unix socket: echo throttle | nc -U /tmp/gh-ost.app.users.sock

# pt-online-schema-change: trigger-based copy, works where binlog access is hard; triggers add write load
pt-online-schema-change --alter "ADD INDEX idx_email (email)" D=app,t=users \\
  --max-load Threads_running=25 --critical-load Threads_running=60 --chunk-size 2000 --execute</pre>`;

const ZD_DUAL = `<pre>// Moving orders from the monolith DB to a new orders-service store
func (r *Repo) SaveOrder(ctx context.Context, o Order) error {
    if err := r.legacy.Save(ctx, o); err != nil {      // source of truth (phase 1-2)
        return err
    }
    if flags.Enabled(ctx, "orders.dual_write") {
        if err := r.next.Save(ctx, o); err != nil {
            metrics.Inc("orders_dual_write_errors")    // never fail the user request here
            outbox.Enqueue(ctx, "orders.resync", o.ID) // repair asynchronously
        }
    }
    return nil
}

func (r *Repo) GetOrder(ctx context.Context, id string) (Order, error) {
    o, err := r.legacy.Get(ctx, id)
    if flags.Enabled(ctx, "orders.shadow_read") {      // sample e.g. 5% of reads
        go func() {
            n, _ := r.next.Get(context.Background(), id)
            if !equal(o, n) { metrics.Inc("orders_shadow_mismatch"); log.Warn("diff", "id", id) }
        }()
    }
    return o, err
}
// Cut over when mismatch rate ~0 for days. Flip "orders.read_from_next" per tenant / percentage.</pre>`;

INFRA.lessons.push({
  id: "staff-zero-downtime-migrations",
  track: "staff",
  order: 16,
  icon: "🔀",
  level: 3,
  minutes: 22,
  title: { en: "Zero-Downtime Schema & Data Migrations", he: "מיגרציות סכמה ונתונים ב-Zero Downtime" },
  tldr: {
    en: "Never make a breaking change in one step. Expand the schema compatibly, make the code tolerate both shapes, backfill in small throttled batches, switch reads behind a flag, and contract only when no running or rollback-able version needs the old shape. Every step must be independently deployable and reversible — and every DDL needs a lock_timeout.",
    he: "אף פעם לא עושים שינוי שובר בצעד אחד. מרחיבים את הסכמה באופן תואם, גורמים לקוד לסבול את שתי הצורות, עושים backfill ב-batches קטנים ומווסתים, מעבירים קריאות מאחורי flag, ומכווצים רק כשאף גרסה שרצה או שאפשר לחזור אליה לא צריכה את הצורה הישנה. כל צעד חייב להיות ניתן ל-deploy ולהחזרה באופן עצמאי – ולכל DDL צריך lock_timeout."
  },
  intro: {
    en: `<p>The ticket says "rename <code>fullname</code> to <code>display_name</code>". One line of SQL, one small change in the code, and everything passes in staging. In production the migration runs, and then the rolling deploy starts. For the next six minutes half of the pods run the old code, and the old code asks for a column that no longer exists. Somebody clicks rollback. Now <em>all</em> the pods ask for a column that no longer exists.</p>
<p>The SQL was right and the code was right. What was wrong is the idea that they change together. In this lesson we'll do the same rename without one failed request, and then use the same method for bigger things: a table with 200 million rows, and a move to a different database.</p>`,
    he: `<p>ב-ticket כתוב "לשנות את השם של <code>fullname</code> ל-<code>display_name</code>". שורת SQL אחת, שינוי קטן בקוד, והכול עובר ב-staging. בפרודקשן המיגרציה רצה, ואז מתחיל ה-rolling deploy. בשש הדקות הבאות חצי מה-pods מריצים את הקוד הישן, והקוד הישן מבקש עמודה שכבר לא קיימת. מישהו לוחץ rollback. עכשיו <em>כל</em> ה-pods מבקשים עמודה שכבר לא קיימת.</p>
<p>ה-SQL היה נכון והקוד היה נכון. מה שלא היה נכון הוא הרעיון שהם משתנים ביחד. בשיעור הזה נעשה את אותו שינוי שם בלי בקשה אחת שנכשלת, ואז נשתמש באותה שיטה לדברים גדולים יותר: טבלה עם 200 מיליון שורות, ומעבר ל-database אחר.</p>`
  },
  analogy: {
    en: "Replacing a bridge on a busy highway. You don't close it and rebuild: you build the new bridge next to the old one (expand), open both and split traffic (dual write), move lanes over a few at a time while watching the traffic cameras (backfill + flagged reads), and only demolish the old bridge after weeks of nobody using it (contract). At every stage you can send cars back to the old bridge.",
    he: "החלפת גשר בכביש מהיר עמוס. לא סוגרים ובונים מחדש: בונים את הגשר החדש ליד הישן (expand), פותחים את שניהם ומפצלים תנועה (dual write), מעבירים נתיבים כמה בכל פעם תוך כדי צפייה במצלמות התנועה (backfill + קריאות מאחורי flag), והורסים את הגשר הישן רק אחרי שבועות שאף אחד לא משתמש בו (contract). בכל שלב אפשר להחזיר מכוניות לגשר הישן."
  },
  sections: [
    {
      h: { en: "Why one-step migrations break: rolling deploys and rollbacks", he: "למה מיגרציות בצעד אחד נשברות: rolling deploys ו-rollbacks" },
      body: {
        en: `<p>During a rolling deploy the old and the new version run <em>at the same time</em>, against one database. This lasts minutes, or days if you have canaries and several regions. And a rollback puts the old code on the new schema. So every state of the schema must work with at least two neighbouring versions of the application.</p>
<p>A rename in one step can't do that, because one of the two versions always has the wrong name. The way out is to have both columns for a while. Read the table by rows, and at each row ask: if I stop here for a week, does everything still work?</p>
${ZD_PHASES}
<p>The answer is yes in every row. That's the <strong>expand/contract</strong> pattern (also called parallel change). One risky change became six boring ones, and you can go back from almost all of them. Only the last step can't be undone, and by then nobody uses the old column.</p>
<p>A few rules make it work in daily life:</p>
<ul>
<li>Schema migrations run <em>separately</em> from the application deploy, as a pipeline step or a job before the rollout, and they're always compatible with the version that's running now.</li>
<li>Additions come first: new columns that are nullable or have a constant default, new tables, and new indexes built concurrently.</li>
<li>Destruction comes last, and late. Drop a column only when the code that used it is gone from every environment and the rollback window has passed. An ORM that does <code>SELECT *</code> into a strict struct can crash on a dropped column, so deploy "stop reading it" before "drop it".</li>
</ul>
<p>The plan is good. But the first step is an <code>ALTER TABLE</code> on a busy table, and that alone can take the site down.</p>`,
        he: `<p>במהלך rolling deploy הגרסה הישנה והחדשה רצות <em>באותו זמן</em>, מול database אחד. זה נמשך דקות, או ימים אם יש canaries וכמה regions. ו-rollback מחזיר את הקוד הישן על הסכמה החדשה. לכן כל מצב של הסכמה חייב לעבוד עם לפחות שתי גרסאות סמוכות של האפליקציה.</p>
<p>שינוי שם בצעד אחד לא יכול לעשות את זה, כי לאחת משתי הגרסאות תמיד יש את השם הלא נכון. הפתרון הוא להחזיק את שתי העמודות לזמן מה. קרא את הטבלה לפי שורות, ובכל שורה שאל: אם אני עוצר כאן לשבוע, הכול עדיין עובד?</p>
${ZD_PHASES}
<p>התשובה היא כן בכל שורה. זאת התבנית <strong>expand/contract</strong> (שנקראת גם parallel change). שינוי מסוכן אחד הפך לשישה משעממים, וכמעט מכולם אפשר לחזור. רק את הצעד האחרון אי אפשר לבטל, ועד אז אף אחד לא משתמש בעמודה הישנה.</p>
<p>כמה כללים גורמים לזה לעבוד ביום-יום:</p>
<ul>
<li>מיגרציות סכמה רצות <em>בנפרד</em> מה-deploy של האפליקציה, כצעד ב-pipeline או כ-job לפני ה-rollout, והן תמיד תואמות לגרסה שרצה עכשיו.</li>
<li>תוספות באות קודם: עמודות חדשות שהן nullable או עם default קבוע, טבלאות חדשות, ואינדקסים חדשים שנבנים ב-CONCURRENTLY.</li>
<li>מחיקות באות בסוף, ומאוחר. מחק עמודה רק כשהקוד שהשתמש בה נעלם מכל הסביבות וחלון ה-rollback עבר. ORM שעושה <code>SELECT *</code> לתוך struct קשיח יכול לקרוס על עמודה שנמחקה, אז עשה deploy של "להפסיק לקרוא אותה" לפני "למחוק אותה".</li>
</ul>
<p>התוכנית טובה. אבל הצעד הראשון הוא <code>ALTER TABLE</code> על טבלה עמוסה, וזה לבד יכול להפיל את האתר.</p>`
      }
    },
    {
      h: { en: "Safe DDL in PostgreSQL", he: "DDL בטוח ב-PostgreSQL" },
      body: {
        en: `<p>The danger in DDL is rarely the work itself. It's the lock. Most forms of <code>ALTER TABLE</code> take an <strong>AccessExclusiveLock</strong>, which conflicts even with SELECT. And the lock queue is FIFO, so one ALTER that waits freezes the table for everybody who comes after it.</p>
<p>So every DDL session starts with a <code>lock_timeout</code>. After that, the question is which commands only change metadata and which ones rewrite or scan the whole table. The sample goes through the common ones. Compare SAFE with UNSAFE, and then see how a dangerous command is split into two that aren't:</p>
${ZD_PG}
<p>The same trick appears three times. For NOT NULL, for a foreign key and for a unique constraint, you do the long work under a weak lock (<code>VALIDATE</code>, <code>CONCURRENTLY</code>), and take the strong lock only for a moment at the end. And remember that <code>CREATE INDEX CONCURRENTLY</code> can fail and leave an INVALID index behind, which still costs you on every write.</p>
<p>Nobody remembers this list reliably, so let a linter do it, as a required check in the CI: <strong>squawk</strong> for raw SQL, <code>strong_migrations</code> for Rails, <code>django-pg-zero-downtime-migrations</code>, or Atlas lint.</p>
<blockquote>⚠️ Production tip: run migrations against a copy with the size of production (a restored snapshot), and measure the time. "It took 40ms in staging" means nothing when staging has 10,000 rows and production has 400 million.</blockquote>
<p>The new column exists now, and it's empty. How do you fill 200 million rows without anybody noticing?</p>`,
        he: `<p>הסכנה ב-DDL היא כמעט אף פעם לא העבודה עצמה. היא ה-lock. רוב הצורות של <code>ALTER TABLE</code> לוקחות <strong>AccessExclusiveLock</strong>, שמתנגש אפילו עם SELECT. ותור ה-locks הוא FIFO, ולכן ALTER אחד שמחכה מקפיא את הטבלה לכל מי שבא אחריו.</p>
<p>לכן כל session של DDL מתחיל ב-<code>lock_timeout</code>. אחרי זה, השאלה היא אילו פקודות משנות רק metadata ואילו כותבות מחדש או סורקות את כל הטבלה. הדוגמה עוברת על הנפוצות. השווה בין SAFE ל-UNSAFE, ואז ראה איך פקודה מסוכנת מתפצלת לשתיים שלא:</p>
${ZD_PG}
<p>אותו טריק מופיע שלוש פעמים. בשביל NOT NULL, בשביל foreign key ובשביל unique constraint, עושים את העבודה הארוכה תחת lock חלש (<code>VALIDATE</code>, <code>CONCURRENTLY</code>), ולוקחים את ה-lock החזק רק לרגע בסוף. וזכור ש-<code>CREATE INDEX CONCURRENTLY</code> יכול להיכשל ולהשאיר מאחוריו אינדקס INVALID, שעדיין עולה לך בכל כתיבה.</p>
<p>אף אחד לא זוכר את הרשימה הזאת באופן אמין, אז תן ל-linter לעשות את זה, כ-check חובה ב-CI: <strong>squawk</strong> ל-SQL גולמי, <code>strong_migrations</code> ל-Rails, <code>django-pg-zero-downtime-migrations</code>, או Atlas lint.</p>
<blockquote>⚠️ טיפ לפרודקשן: הרץ מיגרציות מול עותק בגודל של פרודקשן (snapshot משוחזר), ומדוד את הזמן. "זה לקח 40ms ב-staging" לא אומר כלום כשב-staging יש 10,000 שורות ובפרודקשן 400 מיליון.</blockquote>
<p>העמודה החדשה קיימת עכשיו, והיא ריקה. איך ממלאים 200 מיליון שורות בלי שאף אחד ירגיש?</p>`
      }
    },
    {
      h: { en: "Backfills and online schema change tools", he: "Backfills וכלי online schema change" },
      body: {
        en: `<p>The obvious way is <code>UPDATE users SET display_name = fullname</code>. On 200M rows this is one transaction of several hours. It holds the row locks, writes so much WAL that every replica falls behind, doubles the size of the table with dead tuples, and doesn't let vacuum clean anything until it ends.</p>
<p>Do it in small batches instead. As you read the script, check what happens if you kill it in the middle and start again:</p>
${ZD_BACKFILL}
<p>Nothing bad happens. The condition <code>display_name IS NULL</code> skips the rows that are already done, so the script is idempotent. Each batch is a short transaction, and the <code>sleep</code> gives the replicas time to breathe. At the speed in the last line, 200 million rows take a bit more than three hours, and nobody feels it.</p>
<p>In MySQL many DDL commands used to copy the whole table. So first check whether INSTANT works for your change, and if not, use an online schema change tool. The sample shows all three options:</p>
${ZD_MYSQL}
<p>Both tools build a shadow copy of the table and swap the names at the end, so both need disk space for a full copy. At a large scale people usually prefer gh-ost. It doesn't use triggers, and you can throttle it, pause it and postpone the cut-over. pt-osc is simpler, and works where you can't read the binlog.</p>
<p>So far the old and the new shape were in the same database. What if the new one is somewhere else?</p>`,
        he: `<p>הדרך המתבקשת היא <code>UPDATE users SET display_name = fullname</code>. על 200M שורות זאת טרנזקציה אחת של כמה שעות. היא מחזיקה את ה-row locks, כותבת כל כך הרבה WAL שכל replica מתחיל לפגר, מכפילה את גודל הטבלה ב-dead tuples, ולא נותנת ל-vacuum לנקות כלום עד שהיא מסתיימת.</p>
<p>במקום זה, עשה את זה ב-batches קטנים. כשאתה קורא את הסקריפט, בדוק מה קורה אם הורגים אותו באמצע ומתחילים שוב:</p>
${ZD_BACKFILL}
<p>לא קורה שום דבר רע. התנאי <code>display_name IS NULL</code> מדלג על השורות שכבר טופלו, ולכן הסקריפט הוא idempotent. כל batch הוא טרנזקציה קצרה, וה-<code>sleep</code> נותן ל-replicas זמן לנשום. בקצב שבשורה האחרונה, 200 מיליון שורות לוקחות קצת יותר משלוש שעות, ואף אחד לא מרגיש.</p>
<p>ב-MySQL הרבה פקודות DDL היו מעתיקות את כל הטבלה. לכן בדוק קודם אם INSTANT עובד לשינוי שלך, ואם לא, השתמש בכלי online schema change. הדוגמה מראה את שלוש האפשרויות:</p>
${ZD_MYSQL}
<p>שני הכלים בונים עותק צל של הטבלה ומחליפים את השמות בסוף, ולכן שניהם צריכים מקום בדיסק לעותק מלא. בקנה מידה גדול מעדיפים בדרך כלל את gh-ost. הוא לא משתמש ב-triggers, ואפשר לווסת אותו, לעצור אותו ולדחות את ה-cut-over. הכלי pt-osc פשוט יותר, ועובד במקומות שבהם אי אפשר לקרוא את ה-binlog.</p>
<p>עד עכשיו הצורה הישנה והחדשה היו באותו database. מה אם החדשה נמצאת במקום אחר?</p>`
      }
    },
    {
      h: { en: "Data store moves: dual writes, shadow reads, flags and rollback plans", he: "העברת data store: dual writes, shadow reads, flags ותוכניות rollback" },
      body: {
        en: `<p>Moving orders out of the monolith's database, going from MySQL to Postgres, or from self-hosted to managed: all of these follow the same path of expand and contract. There's one addition in the middle, because now you must prove that the two stores say the same thing.</p>
<p>In this Go code, look at what happens when the <em>new</em> store fails:</p>
${ZD_DUAL}
<p>The user doesn't feel it. The old store is still the source of truth, and the new one is only a follower that gets repaired. From this code come four tools:</p>
<ul>
<li><strong>Dual writes</strong> aren't atomic across two stores, so one write can succeed while the other fails. Repair through an outbox or a queue. Better, use <strong>CDC</strong> (Debezium that reads the WAL or the binlog) to stream the changes. It keeps the order, and doesn't depend on every code path remembering to write twice.</li>
<li><strong>Shadow reads</strong> compare the results without returning them to the user. A dashboard of the mismatch rate is your go/no-go signal.</li>
<li><strong>Feature flags</strong> make the cut-over gradual (1% of tenants → 10% → 100%), and make the rollback a config change instead of a deploy.</li>
<li><strong>A rollback plan</strong> that's written before you start: for each phase, how you go back, how long it takes, and where the point of no return is. After the cut-over keep a reverse sync (new → old) for a while, so a rollback won't lose the writes that were made on the new store.</li>
</ul>
<blockquote>💡 Real world: the riskiest moment is the step you can't undo, when you drop the old column or stop the reverse sync. Put it in the calendar for some weeks later, behind a checklist: no reads of the old path in the metrics for 14 days, backups verified, sign-off from the owner.</blockquote>
<p>Now do the rename from the ticket again. You add <code>display_name</code> with a <code>lock_timeout</code>. You deploy code that writes both columns, fill the old rows over one afternoon, and move the reads with a flag. Halfway through, somebody clicks rollback for a different reason, and nothing happens, because the old code still finds its column. Three weeks later you drop <code>fullname</code>, and nobody notices.</p>
<p>What to remember: old and new code always run together, so never make them disagree about the schema. To understand the locks and the vacuum behind these rules, read <a href="#/lesson/staff-postgres-at-scale">Postgres at scale</a>. For the deploy side of the story, continue with <a href="#/lesson/rel-deployments">deployment strategies</a>.</p>`,
        he: `<p>להוציא את ההזמנות מה-database של המונוליט, לעבור מ-MySQL ל-Postgres, או מ-self-hosted למנוהל: כל אלה הולכים באותו מסלול של expand ו-contract. יש תוספת אחת באמצע, כי עכשיו צריך להוכיח ששני ה-stores אומרים אותו דבר.</p>
<p>בקוד ה-Go הזה, הסתכל מה קורה כשה-store <em>החדש</em> נכשל:</p>
${ZD_DUAL}
<p>המשתמש לא מרגיש. ה-store הישן הוא עדיין מקור האמת, והחדש הוא רק follower שמתקנים אותו. מהקוד הזה יוצאים ארבעה כלים:</p>
<ul>
<li><strong>Dual writes</strong> אינם אטומיים בין שני stores, ולכן כתיבה אחת יכולה להצליח בזמן שהשנייה נכשלת. תקן דרך outbox או תור. עדיף להשתמש ב-<strong>CDC</strong> (Debezium שקורא את ה-WAL או את ה-binlog) כדי להזרים את השינויים. הוא שומר על הסדר, ולא תלוי בכך שכל נתיב בקוד יזכור לכתוב פעמיים.</li>
<li><strong>Shadow reads</strong> משווים את התוצאות בלי להחזיר אותן למשתמש. dashboard של שיעור ה-mismatch הוא אות ה-go/no-go שלך.</li>
<li><strong>Feature flags</strong> הופכים את ה-cut-over להדרגתי (1% מה-tenants ← 10% ← 100%), ואת ה-rollback לשינוי קונפיג במקום deploy.</li>
<li><strong>תוכנית rollback</strong> שנכתבת לפני שמתחילים: לכל שלב, איך חוזרים, כמה זמן זה לוקח, ואיפה נקודת האל-חזור. אחרי ה-cut-over השאר reverse sync (מהחדש אל הישן) לזמן מה, כדי ש-rollback לא יאבד את הכתיבות שנעשו ב-store החדש.</li>
</ul>
<blockquote>💡 מהשטח: הרגע הכי מסוכן הוא הצעד שאי אפשר לבטל, כשמוחקים את העמודה הישנה או עוצרים את ה-reverse sync. שים אותו ביומן כמה שבועות אחר כך, מאחורי checklist: אין קריאות לנתיב הישן במטריקות כבר 14 יום, הגיבויים אומתו, וה-owner חתם.</blockquote>
<p>עכשיו עשה שוב את שינוי השם מה-ticket. אתה מוסיף את <code>display_name</code> עם <code>lock_timeout</code>. אתה עושה deploy לקוד שכותב לשתי העמודות, ממלא את השורות הישנות באחר צהריים אחד, ומעביר את הקריאות עם flag. באמצע מישהו לוחץ rollback מסיבה אחרת, ולא קורה כלום, כי הקוד הישן עדיין מוצא את העמודה שלו. שלושה שבועות אחר כך אתה מוחק את <code>fullname</code>, ואף אחד לא שם לב.</p>
<p>מה לזכור: קוד ישן וקוד חדש תמיד רצים ביחד, אז אף פעם אל תגרום להם לא להסכים על הסכמה. כדי להבין את ה-locks ואת ה-vacuum שמאחורי הכללים האלה, קרא את השיעור על <a href="#/lesson/staff-postgres-at-scale">Postgres בסקייל</a>. לצד של ה-deploy בסיפור, המשך אל השיעור על <a href="#/lesson/rel-deployments">אסטרטגיות deployment</a>.</p>`
      }
    }
  ],
  diagram: "expand (add col/table, CONCURRENTLY) -> dual write (old=truth) -> backfill (batches, throttled) -> shadow read (diff=0?)\n  -> flip read flag 1%..100% -> stop old writes -> [wait rollback window] -> contract (drop)\n  every arrow: deployable alone, reversible until the last one",
  handsOn: [
    { cmd: "psql -c \"SET lock_timeout='3s'; ALTER TABLE users ADD COLUMN display_name text;\"", what: { en: "Run a metadata-only DDL safely: if a long query holds the table, it fails in 3s instead of freezing traffic.", he: "מריצים DDL של metadata בלבד בבטחה: אם שאילתה ארוכה מחזיקה את הטבלה, הוא נכשל תוך 3 שניות במקום להקפיא תעבורה." } },
    { cmd: "psql -c \"CREATE INDEX CONCURRENTLY idx_users_dn ON users(display_name);\" && psql -c \"SELECT indexrelid::regclass, indisvalid FROM pg_index WHERE NOT indisvalid;\"", what: { en: "Build an index without blocking writes, then confirm no INVALID leftovers.", he: "בונים אינדקס בלי לחסום כתיבות, ואז מוודאים שלא נשארו שאריות INVALID." } },
    { cmd: "squawk migrations/*.sql", what: { en: "Lint SQL migrations for table rewrites, missing CONCURRENTLY and unsafe NOT NULL changes.", he: "עושים lint למיגרציות SQL על כתיבה מחדש של טבלאות, CONCURRENTLY חסר ושינויי NOT NULL לא בטוחים." } },
    { cmd: "psql -c \"SELECT pg_size_pretty(pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn)) FROM pg_stat_replication;\"", what: { en: "Watch replica lag while a backfill runs; pause the backfill when it climbs.", he: "צופים ב-replica lag בזמן שה-backfill רץ; עוצרים את ה-backfill כשהוא מטפס." } }
  ],
  mnemonic: { en: "Expand, Migrate, Contract — and 'add fast, drop slow'. No DDL without lock_timeout.", he: "Expand, Migrate, Contract – ו-'להוסיף מהר, למחוק לאט'. אין DDL בלי lock_timeout." },
  pitfalls: [
    { en: "Running migrations inside the app's startup (every pod races to migrate): use one job/pipeline step, with a lock, before the rollout.", he: "להריץ מיגרציות בעליית האפליקציה (כל pod מתחרה על המיגרציה): משתמשים ב-job או בצעד pipeline אחד, עם lock, לפני ה-rollout." },
    { en: "Plain CREATE INDEX on a hot table: it blocks writes for the whole build — minutes to hours.", he: "CREATE INDEX רגיל על טבלה חמה: הוא חוסם כתיבות לכל זמן הבנייה – דקות עד שעות." },
    { en: "Dropping a column in the same release that stops using it: the still-running old pods (and any rollback) crash.", he: "למחוק עמודה באותו release שמפסיק להשתמש בה: ה-pods הישנים שעדיין רצים (וכל rollback) קורסים." },
    { en: "One-shot backfill UPDATE of millions of rows: replica lag, WAL explosion, bloat and a horizon that blocks vacuum.", he: "UPDATE חד-פעמי של backfill על מיליוני שורות: replica lag, פיצוץ של WAL, bloat ו-horizon שחוסם את vacuum." }
  ],
  interview: [
    {
      q: { en: "Change orders.id from int to bigint on a 1.5-billion-row Postgres table that's at 75% of int max, with no downtime.", he: "לשנות את orders.id מ-int ל-bigint בטבלת Postgres של 1.5 מיליארד שורות שנמצאת ב-75% מהמקסימום של int, בלי downtime." },
      a: { en: "ALTER COLUMN TYPE rewrites the table under AccessExclusive — hours of outage — so: add id_new bigint (nullable, instant); a trigger copies id to id_new on insert/update; backfill existing rows in throttled keyset batches watching replica lag; build a unique index concurrently on id_new; also migrate every FK column referencing it (orders_items.order_id) the same way. Cut-over in one short transaction with lock_timeout: lock table, final sync check, rename columns, swap the sequence ownership and default, attach the PK using the prebuilt index, recreate FKs as NOT VALID then validate. App code must not care about the column type (use int64 already). Practise on a restored copy, have the rollback (rename back) scripted, and calculate runway: at the current insert rate, how many weeks until 2^31 — that sets the urgency.", he: "ALTER COLUMN TYPE כותב את הטבלה מחדש תחת AccessExclusive – שעות של outage – אז: מוסיפים id_new bigint (nullable, מיידי); trigger מעתיק את id ל-id_new ב-insert/update; backfill לשורות קיימות ב-batches של keyset מווסתים תוך מעקב אחרי replica lag; בונים unique index ב-CONCURRENTLY על id_new; וגם מעבירים כל עמודת FK שמפנה אליה (orders_items.order_id) באותה דרך. Cut-over בטרנזקציה קצרה אחת עם lock_timeout: lock על הטבלה, בדיקת סנכרון אחרונה, שינוי שמות עמודות, העברת הבעלות וה-default של ה-sequence, חיבור ה-PK עם האינדקס שנבנה מראש, ויצירת FKs מחדש כ-NOT VALID ואז validate. קוד האפליקציה לא צריך להיות תלוי בסוג העמודה (כבר להשתמש ב-int64). מתרגלים על עותק משוחזר, ה-rollback (rename בחזרה) כתוב כסקריפט, ומחשבים runway: בקצב ה-inserts הנוכחי, כמה שבועות עד 2^31 – זה קובע את הדחיפות." }
    },
    {
      q: { en: "You're moving the orders domain out of a shared monolith database into its own service and store. Outline the migration and the go/no-go criteria.", he: "מוציאים את ה-domain של orders מ-database משותף של מונוליט לשירות ו-store משלו. תאר את המיגרציה ואת קריטריוני ה-go/no-go." },
      a: { en: "First, own the interface: route all orders access in the monolith through one module/API, killing direct joins from other domains (often the longest step). Then stand up the new store, stream changes via CDC (Debezium) from the old tables so the new store is a continuously updated follower, and backfill history. Enable shadow reads from the new service and track mismatch rate and latency. Flip reads by tenant percentage behind a flag; then flip writes so the new service is the source of truth, with reverse CDC back to the old tables for rollback and for remaining legacy readers. Go/no-go per step: mismatch rate under an agreed threshold (ideally zero unexplained) for N days, p99 within SLO, error budget healthy, rollback rehearsed. Only after legacy readers are gone and the window passes: stop reverse sync and drop old tables.", he: "קודם משתלטים על הממשק: מנתבים כל גישה ל-orders במונוליט דרך מודול/API אחד, והורגים joins ישירים מ-domains אחרים (לרוב השלב הכי ארוך). אחר כך מקימים את ה-store החדש, מזרימים שינויים דרך CDC (Debezium) מהטבלאות הישנות כך שה-store החדש הוא follower שמתעדכן כל הזמן, ועושים backfill להיסטוריה. מפעילים shadow reads מהשירות החדש ועוקבים אחרי שיעור mismatch ו-latency. מעבירים קריאות לפי אחוז tenants מאחורי flag; אחר כך מעבירים כתיבות כך שהשירות החדש הוא מקור האמת, עם reverse CDC חזרה לטבלאות הישנות בשביל rollback ובשביל קוראי legacy שנשארו. Go/no-go לכל שלב: שיעור mismatch מתחת לסף מוסכם (באידיאל אפס בלי הסבר) במשך N ימים, p99 בתוך ה-SLO, error budget בריא, rollback שתורגל. רק אחרי שקוראי ה-legacy נעלמו והחלון עבר: עוצרים את ה-reverse sync ומוחקים את הטבלאות הישנות." }
    },
    {
      q: { en: "Should schema migrations run automatically on deploy?", he: "האם מיגרציות סכמה צריכות לרוץ אוטומטית ב-deploy?" },
      a: { en: "Additive, linted, backward-compatible migrations: yes, automatically, as a separate pipeline step (or Kubernetes Job / Argo CD PreSync hook) before the app rollout, with one runner holding a migration lock and lock_timeout set. That keeps environments consistent and avoids human error. Destructive or long-running changes (drops, type changes, large backfills, gh-ost runs) should be explicit, scheduled operations with a human owner, monitoring and a rollback plan — not something that happens as a side effect of merging a PR. Enforce the split with a migration linter that fails CI on destructive operations unless an explicit annotation and approval exist.", he: "מיגרציות שהן תוספות, עברו lint ותואמות לאחור: כן, אוטומטית, כצעד נפרד ב-pipeline (או Kubernetes Job / PreSync hook של Argo CD) לפני ה-rollout של האפליקציה, עם runner אחד שמחזיק migration lock ו-lock_timeout מוגדר. זה שומר על סביבות עקביות ומונע טעויות אנוש. שינויים הרסניים או ארוכים (drops, שינויי סוג, backfills גדולים, ריצות gh-ost) צריכים להיות פעולות מפורשות ומתוזמנות עם owner אנושי, ניטור ותוכנית rollback – לא משהו שקורה כתופעת לוואי של merge ל-PR. אוכפים את ההפרדה עם migration linter שמכשיל CI על פעולות הרסניות אלא אם יש annotation ואישור מפורשים." }
    }
  ],
  quiz: [
    {
      q: { en: "In expand/contract, when is it safe to drop the old column?", he: "ב-expand/contract, מתי בטוח למחוק את העמודה הישנה?" },
      options: [
        { en: "In the same release that adds the new column", he: "באותו release שמוסיף את העמודה החדשה" },
        { en: "As soon as the backfill finishes", he: "ברגע שה-backfill מסתיים" },
        { en: "After no running or rollback-able app version reads or writes it", he: "אחרי שאף גרסת אפליקציה שרצה או שאפשר לחזור אליה לא קוראת או כותבת אותה" },
        { en: "Never, columns are cheap", he: "אף פעם, עמודות זולות" }
      ], answer: 2,
      explain: { en: "Contract is last and delayed: old pods during a rolling deploy and rollbacks must still work.", he: "ה-contract הוא אחרון ובאיחור: pods ישנים בזמן rolling deploy ו-rollbacks חייבים להמשיך לעבוד." }
    },
    {
      q: { en: "Which statement is true about CREATE INDEX CONCURRENTLY in Postgres?", he: "איזו טענה נכונה לגבי CREATE INDEX CONCURRENTLY ב-Postgres?" },
      options: [
        { en: "It's faster than a normal CREATE INDEX", he: "הוא מהיר יותר מ-CREATE INDEX רגיל" },
        { en: "It can run inside a transaction with other DDL", he: "אפשר להריץ אותו בתוך טרנזקציה עם DDL אחר" },
        { en: "It doesn't block writes, but if it fails it leaves an INVALID index you must drop", he: "הוא לא חוסם כתיבות, אבל אם הוא נכשל הוא משאיר אינדקס INVALID שצריך למחוק" },
        { en: "It requires an AccessExclusive lock for its duration", he: "הוא דורש lock מסוג AccessExclusive לכל משך הריצה" }
      ], answer: 2,
      explain: { en: "CONCURRENTLY is slower, can't run in a transaction block, avoids blocking writes, and leaves an invalid index on failure.", he: "CONCURRENTLY איטי יותר, לא יכול לרוץ בתוך transaction block, נמנע מחסימת כתיבות, ומשאיר אינדקס invalid כשהוא נכשל." }
    },
    {
      q: { en: "How do you add NOT NULL to a large existing column with minimal locking (PG12+)?", he: "איך מוסיפים NOT NULL לעמודה קיימת גדולה עם מינימום locking (PG12+)?" },
      options: [
        { en: "ALTER COLUMN SET NOT NULL directly", he: "ALTER COLUMN SET NOT NULL ישירות" },
        { en: "Add CHECK (col IS NOT NULL) NOT VALID, VALIDATE it, then SET NOT NULL (uses the constraint, no full scan)", he: "להוסיף CHECK (col IS NOT NULL) NOT VALID, לעשות לו VALIDATE, ואז SET NOT NULL (משתמש ב-constraint, בלי סריקה מלאה)" },
        { en: "VACUUM FULL first", he: "קודם VACUUM FULL" },
        { en: "Recreate the table", he: "ליצור את הטבלה מחדש" }
      ], answer: 1,
      explain: { en: "VALIDATE takes a weaker lock that allows reads and writes; SET NOT NULL then skips the scan because a valid CHECK proves it.", he: "VALIDATE לוקח lock חלש יותר שמאפשר קריאות וכתיבות; SET NOT NULL אחר כך מדלג על הסריקה כי CHECK תקף מוכיח את זה." }
    },
    {
      q: { en: "Why is CDC often preferred over application-level dual writes when moving data to a new store?", he: "למה CDC מועדף לעיתים קרובות על פני dual writes ברמת האפליקציה בהעברת מידע ל-store חדש?" },
      options: [
        { en: "CDC is always cheaper", he: "CDC תמיד זול יותר" },
        { en: "It captures every committed change in order from the log, without relying on every code path to dual-write", he: "הוא תופס כל שינוי שעבר commit לפי הסדר מתוך ה-log, בלי להסתמך על כך שכל נתיב קוד יעשה dual write" },
        { en: "It makes writes atomic across both stores synchronously", he: "הוא הופך כתיבות לאטומיות בין שני ה-stores באופן סינכרוני" },
        { en: "It removes the need for backfill", he: "הוא מבטל את הצורך ב-backfill" }
      ], answer: 1,
      explain: { en: "Dual writes can partially fail and miss code paths (scripts, admin tools). CDC reads the WAL/binlog, so ordering and completeness come from the database itself; it's still asynchronous.", he: "Dual writes יכולים להיכשל חלקית ולפספס נתיבי קוד (סקריפטים, כלי admin). CDC קורא את ה-WAL/binlog, כך שהסדר והשלמות מגיעים מה-database עצמו; זה עדיין אסינכרוני." }
    }
  ],
  related: ["db-operations", "db-transactions", "rel-deployments", "k8s-argocd", "staff-postgres-at-scale"]
});
}

// ---------------------------------------------------------------------------
// 17. Terraform at scale
// ---------------------------------------------------------------------------
{
const TF_LAYOUT = `<pre>infra-live/                                   one state per (env x region x component)
  modules/ -&gt; separate repo(s), versioned        e.g. prod/eu-west-1/network/terraform.tfstate
  prod/
    eu-west-1/
      network/      backend.tf  main.tf          VPC, subnets, TGW      changes: rare,  risk: huge
      eks/          ...                          cluster, node pools    changes: monthly
      data/         ...                          RDS, ElastiCache       changes: rare, prevent_destroy
      apps/payments/ ...                         IAM roles, queues      changes: daily, risk: small
  staging/ ...

One monolithic state (2,000 resources):        Split states (~50-300 resources each):
  plan: 6-10 min, refresh hits API rate limits   plan: 20-60 s
  one lock: every team waits                     teams work in parallel
  a typo can plan destroy of the VPC             blast radius = one component</pre>`;

const TF_BACKEND = `<pre>terraform {
  required_version = "&gt;= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~&gt; 6.0" }   # lock file pins exact version + hashes
  }
  backend "s3" {
    bucket       = "acme-tfstate-prod"         # versioning ON, SSE-KMS, public access blocked
    key          = "prod/eu-west-1/network/terraform.tfstate"
    region       = "eu-west-1"
    use_lockfile = true                        # S3-native locking (1.10+); DynamoDB locking is deprecated
    encrypt      = true
  }
}

# Read another component's outputs instead of sharing state
data "terraform_remote_state" "network" {
  backend = "s3"
  config  = { bucket = "acme-tfstate-prod", key = "prod/eu-west-1/network/terraform.tfstate", region = "eu-west-1" }
}
# (looser coupling: publish IDs to SSM Parameter Store and read them with a data source)

# Consume modules by immutable version
module "vpc" {
  source  = "app.terraform.io/acme/vpc/aws"     # private registry
  version = "3.4.1"                             # or "~&gt; 3.4" in non-prod
}
module "queue" {
  source = "git::https://github.com/acme/tf-modules.git//sqs?ref=v2.7.0"
}</pre>`;

const TF_REFACTOR = `<pre># Adopt an existing resource (TF 1.5+): plan shows "will be imported", fully reviewable
import {
  to = aws_s3_bucket.logs
  id = "acme-prod-logs"
}
# terraform plan -generate-config-out=generated.tf   # draft HCL for it

# Rename / move into a module without destroy+create
moved {
  from = aws_security_group.web
  to   = module.web.aws_security_group.this
}

# Stop managing without destroying (TF 1.7+)
removed {
  from = aws_db_instance.legacy
  lifecycle { destroy = false }
}

resource "aws_db_instance" "orders" {
  # ...
  lifecycle {
    prevent_destroy = true                   # plan fails if anything would delete it
    ignore_changes  = [engine_version]       # managed by AWS minor auto-upgrades
  }
}</pre>`;

const TF_DRIFT = `<pre># Nightly drift detection per state (CI matrix over all root modules)
terraform plan -refresh-only -detailed-exitcode -lock=false -no-color &gt; drift.txt
# exit 0 = no changes, 1 = error, 2 = drift detected -&gt; open an issue / Slack the owning team

$ terraform plan -refresh-only
  # aws_security_group.web has changed
  ~ resource "aws_security_group" "web" {
      ~ ingress = [
          + { cidr_blocks = ["0.0.0.0/0"], from_port = 22, to_port = 22, protocol = "tcp" },  # clicked in console
        ]
    }</pre>`;

const TF_ATLANTIS = `<pre># atlantis.yaml (repo root)
version: 3
automerge: false
parallel_plan: true
projects:
- name: prod-network
  dir: prod/eu-west-1/network
  workspace: default
  autoplan: { when_modified: ["*.tf", "../../../modules/**/*.tf"], enabled: true }
  apply_requirements: [approved, mergeable, undiverged]
  workflow: prod
workflows:
  prod:
    plan:
      steps:
      - init
      - plan
      - run: terraform show -json $PLANFILE &gt; plan.json
      - run: conftest test --policy /policies plan.json      # OPA on the plan
      - run: checkov -f plan.json --framework terraform_plan --quiet

PR comment flow:
  push      -&gt; Atlantis: autoplan, posts plan output + policy results, holds the project lock
  reviewer  -&gt; approves (CODEOWNERS: network team for prod/*/network)
  author    -&gt; comments "atlantis apply -p prod-network"
  Atlantis  -&gt; applies the SAVED plan, comments result, then the PR is merged</pre>`;

const TF_POLICY = `<pre># policies/terraform.rego (conftest / OPA against terraform show -json)
package main
import rego.v1

deny contains msg if {
  rc := input.resource_changes[_]
  rc.type == "aws_s3_bucket_public_access_block"
  rc.change.after.block_public_acls == false
  msg := sprintf("%s: public ACLs must be blocked", [rc.address])
}

deny contains msg if {
  rc := input.resource_changes[_]
  "delete" in rc.change.actions
  startswith(rc.type, "aws_db_")
  msg := sprintf("%s: deleting a database requires the break-glass workflow", [rc.address])
}

warn contains msg if {
  rc := input.resource_changes[_]
  rc.change.after.tags != null
  not rc.change.after.tags["cost-center"]
  msg := sprintf("%s: missing cost-center tag", [rc.address])
}</pre>`;

INFRA.lessons.push({
  id: "staff-terraform-at-scale",
  track: "staff",
  order: 17,
  icon: "🏗️",
  level: 3,
  minutes: 24,
  title: { en: "Terraform at Scale: State, Modules, Drift, PR Workflows & Policy", he: "Terraform בקנה מידה: State, מודולים, Drift, PR Workflows ו-Policy" },
  tldr: {
    en: "At scale, Terraform problems are organisational: split state by blast radius and change rate, version modules like APIs, run every plan/apply through a PR workflow (Atlantis, HCP Terraform, Spacelift) with policy-as-code on the plan JSON, detect drift nightly, and refactor with import/moved/removed blocks instead of state surgery. OpenTofu is a drop-in-compatible fork worth evaluating.",
    he: "בקנה מידה, הבעיות של Terraform הן ארגוניות: מפצלים state לפי blast radius וקצב שינויים, מנהלים גרסאות למודולים כמו ל-APIs, מעבירים כל plan/apply דרך PR workflow (Atlantis, HCP Terraform, Spacelift) עם policy-as-code על ה-JSON של ה-plan, מזהים drift כל לילה, ועושים refactor עם בלוקים של import/moved/removed במקום ניתוחים ב-state. OpenTofu הוא fork תואם שכדאי לבחון."
  },
  intro: {
    en: `<p>You need to add one queue. You open a PR with eight lines of Terraform, and the plan takes nine minutes. When it finally ends, it says it will also change a security group you've never heard of. Somebody fixed it by hand in the console last month, and now your queue is going to undo the fix. You ask in the channel whether it's safe to apply. Another team answers that you'll have to wait anyway, because they hold the lock.</p>
<p>The Terraform code is fine. What doesn't fit any more is how twenty people work on it together. In this lesson we'll fix that in four steps: split the state, protect it, refactor it safely and catch manual changes, and at the end move <code>apply</code> from laptops into the PR.</p>`,
    he: `<p>אתה צריך להוסיף queue אחד. אתה פותח PR עם שמונה שורות Terraform, וה-plan לוקח תשע דקות. כשהוא סוף סוף נגמר, הוא אומר שהוא ישנה גם security group שמעולם לא שמעת עליו. מישהו תיקן אותו ביד בקונסול בחודש שעבר, ועכשיו ה-queue שלך עומד לבטל את התיקון. אתה שואל בערוץ אם בטוח לעשות apply. צוות אחר עונה שממילא תצטרך לחכות, כי ה-lock אצלם.</p>
<p>קוד ה-Terraform בסדר. מה שכבר לא מתאים הוא הדרך שבה עשרים אנשים עובדים עליו ביחד. בשיעור הזה נתקן את זה בארבעה צעדים: נפצל את ה-state, נגן עליו, נעשה refactor בטוח ונתפוס שינויים ידניים, ובסוף נעביר את ה-<code>apply</code> מהלפטופים אל ה-PR.</p>`
  },
  analogy: {
    en: "State files are the land registry of your cloud. One registry book for the whole country means every clerk waits for the same book and one coffee spill ruins everything. Split it per district (component/env) and clerks work in parallel, a spill ruins one district. The PR workflow is the notary: no change to the registry without a signed, reviewed deed (the saved plan), and the zoning laws (policy-as-code) are checked automatically before the stamp.",
    he: "קבצי state הם הטאבו של הענן שלך. ספר טאבו אחד לכל המדינה אומר שכל פקיד מחכה לאותו ספר, וכוס קפה אחת שנשפכת הורסת הכל. מפצלים לפי מחוז (component/env) והפקידים עובדים במקביל, ונזק הורס מחוז אחד. ה-PR workflow הוא הנוטריון: אין שינוי בטאבו בלי שטר חתום ונבדק (ה-plan השמור), וחוקי התכנון והבנייה (policy-as-code) נבדקים אוטומטית לפני החותמת."
  },
  sections: [
    {
      h: { en: "State layout and blast radius", he: "מבנה ה-state ו-blast radius" },
      body: {
        en: `<p>Every <code>terraform apply</code> can touch anything in its state. So the border of the state decides three things at once: what you can break by mistake, who waits for the lock, and how long a plan takes. Our nine minutes, the stranger's security group and the busy lock are one problem. Too much lives in one state.</p>
<p>Split it along three lines. By <strong>environment</strong>, because prod never shares a state with staging. By <strong>region</strong>. And by <strong>component, according to how often it changes and how risky it is</strong>: the network changes rarely and is a catastrophe to break, while application resources change every day. In the layout, read the right column, and then compare the two halves at the bottom:</p>
${TF_LAYOUT}
<p>With the split, your queue lives in <code>apps/payments</code>. Its plan takes less than a minute, and it can't touch the network even if you try. Some practical advice for the split:</p>
<ul>
<li>As a rule of thumb, aim for 50-300 resources per state. A plan of more than a few minutes kills the feedback in the PR and hits the API rate limits of the provider.</li>
<li>To separate prod, prefer a directory per environment over CLI workspaces. Workspaces share the backend config and the code, so "oops, wrong workspace" is too easy. They do fit identical, short-lived copies such as preview environments.</li>
<li>To pass data between states, use <code>terraform_remote_state</code>, or published outputs (SSM parameters, tags with data sources) for a looser coupling. Every link between states is a dependency in the deploy order, so keep the graph shallow.</li>
<li>Many root modules mean repetition. Terragrunt, HCP Terraform Stacks or Terramate reduce it, with a shared backend, ordering of dependencies and <code>run --all</code> over the components.</li>
</ul>
<p>Now you have dozens of state files instead of one, and each of them is a sensitive thing. Let's see how to hold them.</p>`,
        he: `<p>כל <code>terraform apply</code> יכול לגעת בכל דבר ב-state שלו. לכן הגבול של ה-state קובע שלושה דברים בבת אחת: מה אפשר לשבור בטעות, מי מחכה ל-lock, וכמה זמן לוקח plan. תשע הדקות שלנו, ה-security group הזר וה-lock התפוס הם בעיה אחת. יותר מדי דברים חיים ב-state אחד.</p>
<p>פצל אותו לאורך שלושה קווים. לפי <strong>סביבה</strong>, כי prod אף פעם לא חולק state עם staging. לפי <strong>region</strong>. ולפי <strong>רכיב, בהתאם לקצב השינוי ולסיכון שלו</strong>: הרשת משתנה לעיתים רחוקות וזאת קטסטרופה אם היא נשברת, ומשאבי האפליקציה משתנים כל יום. במבנה הזה, קרא את העמודה הימנית, ואז השווה בין שני החצאים שלמטה:</p>
${TF_LAYOUT}
<p>אחרי הפיצול, ה-queue שלך חי ב-<code>apps/payments</code>. ה-plan שלו לוקח פחות מדקה, והוא לא יכול לגעת ברשת גם אם תנסה. כמה עצות מעשיות לפיצול:</p>
<ul>
<li>ככלל אצבע, כוון ל-50-300 משאבים לכל state. ריצת plan של יותר מכמה דקות הורג את הפידבק ב-PR ונתקע ב-rate limits של ה-API של ה-provider.</li>
<li>כדי להפריד את prod, העדף תיקייה לכל סביבה על פני CLI workspaces. ה-workspaces חולקים את קונפיג ה-backend ואת הקוד, ולכן "אופס, workspace לא נכון" הוא קל מדי. הם כן מתאימים לעותקים זהים וקצרי-חיים, כמו סביבות preview.</li>
<li>כדי להעביר מידע בין states, השתמש ב-<code>terraform_remote_state</code>, או ב-outputs שמפורסמים (SSM parameters, tags עם data sources) לצימוד רופף יותר. כל קישור בין states הוא תלות בסדר ה-deploy, אז שמור על גרף רדוד.</li>
<li>הרבה root modules מביאים חזרות. הכלים Terragrunt, HCP Terraform Stacks ו-Terramate מצמצמים אותן, עם backend משותף, סדר של תלויות ו-<code>run --all</code> על כל הרכיבים.</li>
</ul>
<p>עכשיו יש לך עשרות קובצי state במקום אחד, וכל אחד מהם הוא דבר רגיש. בוא נראה איך מחזיקים אותם.</p>`
      }
    },
    {
      h: { en: "Remote state, locking and module versioning", he: "Remote state, locking וגרסאות למודולים" },
      body: {
        en: `<p>Open a state file once and you'll see why it needs protection. Database passwords and generated keys are there in plain text. It's also the only record of what Terraform owns. So treat it as tier-0 data: encrypted, versioned (so you can go back from a corrupted state), locked during writes, and readable only by the identity of the CI and one break-glass role.</p>
<p>The first block in the sample does all of that. The rest shows how to read the outputs of another component, and how to use a module by version:</p>
${TF_BACKEND}
<p>If you still use a DynamoDB table for locking, note the <code>use_lockfile</code> line. S3 can do it by itself now.</p>
<p>Why does the module have an exact version? Because a module is an API that other teams consume, so manage it like one: semantic versions, a CHANGELOG, and a major bump for a breaking change, with <code>moved</code> blocks as the migration path. Test it automatically with <code>terraform test</code> (<code>.tftest.hcl</code> files) or Terratest, which create real resources in a sandbox account. Prod pins exact versions, Renovate opens a PR to bump them, and the plan in that PR shows what will really happen.</p>
<blockquote>⚠️ Production tip: commit <code>.terraform.lock.hcl</code>, with hashes for every platform that your CI and engineers use (<code>terraform providers lock -platform=linux_amd64 -platform=darwin_arm64</code>). A provider that isn't pinned is how a plan on Monday morning suddenly wants to replace 40 resources.</blockquote>
<p>All this is easy in a new project. But you have one big state, in production, today. How do you split it without destroying anything?</p>`,
        he: `<p>פתח פעם אחת קובץ state ותראה למה צריך להגן עליו. סיסמאות של databases ומפתחות שנוצרו נמצאים שם ב-plain text. הוא גם הרישום היחיד של מה ש-Terraform מחזיק. לכן התייחס אליו כמידע tier-0: מוצפן, עם versioning (כדי שאפשר יהיה לחזור מ-state פגום), נעול בזמן כתיבה, ונגיש לקריאה רק לזהות של ה-CI ול-role אחד של break-glass.</p>
<p>הבלוק הראשון בדוגמה עושה את כל זה. השאר מראה איך קוראים את ה-outputs של רכיב אחר, ואיך משתמשים במודול לפי גרסה:</p>
${TF_BACKEND}
<p>אם אתה עדיין משתמש בטבלת DynamoDB בשביל locking, שים לב לשורה <code>use_lockfile</code>. היום S3 יודע לעשות את זה לבד.</p>
<p>למה למודול יש גרסה מדויקת? כי מודול הוא API שצוותים אחרים צורכים, אז נהל אותו בהתאם: semantic versions, קובץ CHANGELOG, והעלאת major לשינוי שובר, עם בלוקי <code>moved</code> כמסלול המיגרציה. בדוק אותו אוטומטית עם <code>terraform test</code> (קבצי <code>.tftest.hcl</code>) או Terratest, שיוצרים משאבים אמיתיים ב-sandbox account. ב-prod מצמידים גרסאות מדויקות, Renovate פותח PR כדי להעלות אותן, וה-plan באותו PR מראה מה באמת יקרה.</p>
<blockquote>⚠️ טיפ לפרודקשן: עשה commit ל-<code>.terraform.lock.hcl</code>, עם hashes לכל פלטפורמה שה-CI והמהנדסים משתמשים בה (<code>terraform providers lock -platform=linux_amd64 -platform=darwin_arm64</code>). provider שלא הוצמד הוא הדרך שבה plan של יום שני בבוקר רוצה פתאום להחליף 40 משאבים.</blockquote>
<p>כל זה קל בפרויקט חדש. אבל לך יש state אחד גדול, בפרודקשן, היום. איך מפצלים אותו בלי להרוס כלום?</p>`
      }
    },
    {
      h: { en: "Refactoring safely and detecting drift", he: "Refactor בטוח וזיהוי drift" },
      body: {
        en: `<p>For years the answer was to run <code>terraform state mv</code> by hand against prod and hold your breath. Today you can write the move as code, so it appears in the plan and somebody reviews it. There are three blocks for this, and one setting that protects the resources you can't afford to lose:</p>
${TF_REFACTOR}
<p>To split a state, combine two of them. In the new root module add <code>import</code> blocks for the resources, and in the old one add <code>removed { lifecycle { destroy = false } }</code>. Apply the new one first and then the old one. Both plans must show zero creates and zero destroys, apart from the import and the forget. If you see anything else, stop.</p>
<p>Now the stranger's security group. When reality changes outside Terraform, it's called <strong>drift</strong>: a hotfix in the console, another tool, a default that the provider changed. We found ours by accident, in a PR about a queue. It's better to look for it every night, in each state:</p>
${TF_DRIFT}
<p>The exit code 2 does the work here: it lets the CI open an issue for the team that owns the state. And look at what was found: SSH, open to the whole internet, with one click.</p>
<p>For every drift choose one of three. Put it in the code, if it was a legitimate hotfix. Revert it with an apply. Or give up the ownership of the field with <code>ignore_changes</code>, for example for the desired count that autoscaling changes. To have less of it, make the prod console read-only by default, with just-in-time elevation.</p>
<p>If people can't change prod from the console, should they be able to do it from their laptop?</p>`,
        he: `<p>במשך שנים התשובה הייתה להריץ <code>terraform state mv</code> ביד מול prod ולעצור את הנשימה. היום אפשר לכתוב את ההעברה כקוד, וככה היא מופיעה ב-plan ומישהו עושה לה review. יש לזה שלושה בלוקים, והגדרה אחת ששומרת על המשאבים שאסור לך לאבד:</p>
${TF_REFACTOR}
<p>כדי לפצל state, שלב שניים מהם. ב-root module החדש הוסף בלוקי <code>import</code> למשאבים, ובישן הוסף <code>removed { lifecycle { destroy = false } }</code>. עשה apply קודם לחדש ואז לישן. שני ה-plans חייבים להראות אפס creates ואפס destroys, חוץ מה-import ומה-forget. אם אתה רואה משהו אחר, עצור.</p>
<p>עכשיו ה-security group הזר. כשהמציאות משתנה מחוץ ל-Terraform, זה נקרא <strong>drift</strong>: תיקון חם בקונסול, כלי אחר, ברירת מחדל שה-provider שינה. את שלנו מצאנו במקרה, ב-PR על queue. עדיף לחפש אותו כל לילה, בכל state:</p>
${TF_DRIFT}
<p>ה-exit code 2 עושה כאן את העבודה: הוא מאפשר ל-CI לפתוח issue לצוות שה-state שייך לו. והסתכל מה נמצא: SSH, פתוח לכל האינטרנט, בקליק אחד.</p>
<p>לכל drift בחר אחת משלוש. הכנס אותו לקוד, אם זה היה hotfix לגיטימי. בטל אותו עם apply. או ותר על הבעלות על השדה עם <code>ignore_changes</code>, למשל ה-desired count ש-autoscaling משנה. כדי שיהיה פחות ממנו, הפוך את הקונסול של prod ל-read-only כברירת מחדל, עם הרשאות מוגברות just-in-time.</p>
<p>אם אנשים לא יכולים לשנות את prod מהקונסול, האם הם צריכים להיות מסוגלים לעשות את זה מהלפטופ?</p>`
      }
    },
    {
      h: { en: "PR workflows, policy-as-code and OpenTofu", he: "PR workflows, policy-as-code ו-OpenTofu" },
      body: {
        en: `<p>No. Nobody should run <code>terraform apply</code> against prod from a laptop. When it runs from the PR, somebody reviews the real plan, there is an audit trail, each project has its own lock, and the credentials exist only in the runner (through OIDC federation). This is how it looks with Atlantis. Follow the conversation at the end:</p>
${TF_ATLANTIS}
<p>The important word is SAVED. Atlantis applies exactly the plan that was approved, and not a new one that it calculated a minute ago.</p>
<p>Atlantis isn't the only choice. The main difference is who runs it and what comes built in:</p>
<table>
<tr><th></th><th>Atlantis</th><th>HCP Terraform (ex-Terraform Cloud)</th><th>Spacelift / env0 / Scalr</th></tr>
<tr><td>Model</td><td>Self-hosted, open source, PR comments</td><td>SaaS (or Terraform Enterprise), workspaces, VCS-driven runs</td><td>SaaS, stacks, multi-IaC (TF, OpenTofu, Pulumi, CFN)</td></tr>
<tr><td>Policy</td><td>bring your own (conftest, Checkov) in custom workflow steps</td><td>Sentinel or OPA policy sets, built in</td><td>OPA (Rego) built in at plan/approve/push stages</td></tr>
<tr><td>Trade-off</td><td>cheap, flexible, you run and secure it</td><td>managed, priced per managed resource; Terraform only</td><td>rich features (drift, stack dependencies), vendor cost</td></tr>
</table>
<p>A reviewer gets tired, and a policy doesn't. <strong>Policy-as-code</strong> checks the JSON of the plan, so it judges the <em>change</em> and not only the code: public buckets, deletion of databases, instance types that aren't on the allow-list, missing tags. Static scanners (Checkov, Trivy config, which now includes the tfsec rules) catch mistakes in the HCL even earlier. In this Rego file, two rules block and one only warns:</p>
${TF_POLICY}
<p>The rule about databases is the one to copy first. It doesn't say that nobody may ever delete a database. It says that it can't happen by accident, in a PR about something else.</p>
<p>One more decision will come up. <strong>OpenTofu</strong> forked from Terraform 1.5, after HashiCorp moved Terraform to the BSL in August 2023. It's under the Linux Foundation with an MPL license, and largely compatible with the configs and providers of Terraform. It has also added features of its own, such as client-side encryption of the state, early evaluation of variables in backend and module source blocks, and for_each on provider configurations. The two slowly move apart, so pick one per codebase. Reasons to switch are licensing or vendor neutrality, or that you want those features. Reasons to wait are that you depend on HCP Terraform, or on newer language features that only Terraform has.</p>
<p>Let's add the queue again. The PR changes eight lines in <code>apps/payments</code>. The plan is back in 40 seconds and shows one resource. There's no strange security group, because the nightly check found it a month ago and its owner put it in the code. Nobody holds your lock. A teammate approves, you comment <code>atlantis apply</code>, and it's done before lunch.</p>
<p>What to remember: at scale, the state is the border between teams, so draw it like one. To give teams all this without each of them learning Terraform, continue with <a href="#/lesson/staff-platform-engineering">platform engineering</a>. For the credentials of the runner, read <a href="#/lesson/staff-zero-trust-secrets">zero trust and secrets</a>.</p>`,
        he: `<p>לא. אף אחד לא אמור להריץ <code>terraform apply</code> מול prod מהלפטופ. כשזה רץ מה-PR, מישהו עושה review ל-plan האמיתי, יש audit trail, לכל project יש lock משלו, וה-credentials קיימים רק ב-runner (דרך OIDC federation). ככה זה נראה עם Atlantis. עקוב אחרי השיחה שבסוף:</p>
${TF_ATLANTIS}
<p>המילה החשובה היא SAVED. Atlantis מריץ בדיוק את ה-plan שאושר, ולא אחד חדש שהוא חישב לפני דקה.</p>
<p>Atlantis הוא לא האפשרות היחידה. ההבדל העיקרי הוא מי מריץ את הכלי ומה מגיע מובנה:</p>
<table>
<tr><th></th><th>Atlantis</th><th>HCP Terraform (לשעבר Terraform Cloud)</th><th>Spacelift / env0 / Scalr</th></tr>
<tr><td>מודל</td><td>Self-hosted, קוד פתוח, תגובות ב-PR</td><td>SaaS (או Terraform Enterprise), workspaces, ריצות מבוססות VCS</td><td>SaaS, stacks, multi-IaC (TF, OpenTofu, Pulumi, CFN)</td></tr>
<tr><td>Policy</td><td>מביאים לבד (conftest, Checkov) בצעדי workflow מותאמים</td><td>Sentinel או OPA policy sets, מובנה</td><td>OPA (Rego) מובנה בשלבי plan/approve/push</td></tr>
<tr><td>Trade-off</td><td>זול, גמיש, אתה מריץ ומאבטח</td><td>מנוהל, תמחור לפי משאב מנוהל; רק Terraform</td><td>פיצ'רים עשירים (drift, תלויות בין stacks), עלות ספק</td></tr>
</table>
<p>מי שעושה review מתעייף, ו-policy לא. <strong>Policy-as-code</strong> בודק את ה-JSON של ה-plan, ולכן הוא שופט את ה<em>שינוי</em> ולא רק את הקוד: buckets ציבוריים, מחיקה של databases, או instance types שלא נמצאים ב-allow-list, או tags חסרים. סורקים סטטיים (Checkov, וגם Trivy config, שכולל היום את החוקים של tfsec) תופסים טעויות ב-HCL עוד קודם. בקובץ ה-Rego הזה, שני חוקים חוסמים ואחד רק מזהיר:</p>
${TF_POLICY}
<p>החוק על ה-databases הוא הראשון שכדאי להעתיק. הוא לא אומר שאף פעם אסור למחוק database. הוא אומר שזה לא יכול לקרות בטעות, ב-PR על משהו אחר.</p>
<p>עוד החלטה אחת תעלה. <strong>OpenTofu</strong> הוא fork של Terraform 1.5, שנוצר אחרי ש-HashiCorp העבירה את Terraform ל-BSL באוגוסט 2023. הוא תחת Linux Foundation ברישיון MPL, ותואם ברובו לקונפיגים ול-providers של Terraform. הוא גם הוסיף פיצ'רים משלו, כמו הצפנה של ה-state בצד הלקוח, הערכה מוקדמת של משתנים בבלוקי backend ו-module source, ו-for_each על קונפיגורציות של providers. השניים מתרחקים לאט, אז בחר אחד לכל codebase. הסיבות לעבור הן רישוי או נייטרליות ספק, או רצון בפיצ'רים האלה. הסיבות לחכות הן תלות ב-HCP Terraform, או בפיצ'רי שפה חדשים שיש רק ב-Terraform.</p>
<p>בוא נוסיף שוב את ה-queue. ה-PR משנה שמונה שורות ב-<code>apps/payments</code>. ה-plan חוזר אחרי 40 שניות ומראה משאב אחד. אין security group זר, כי הבדיקה הלילית מצאה אותו לפני חודש וה-owner שלו הכניס אותו לקוד. אף אחד לא מחזיק את ה-lock שלך. חבר לצוות מאשר, אתה כותב בתגובה <code>atlantis apply</code>, וזה גמור לפני הצהריים.</p>
<p>מה לזכור: בסקייל, ה-state הוא הגבול בין צוותים, אז צייר אותו ככה. כדי לתת לצוותים את כל זה בלי שכל אחד מהם ילמד Terraform, המשך אל השיעור על <a href="#/lesson/staff-platform-engineering">platform engineering</a>. על ה-credentials של ה-runner, קרא את השיעור על <a href="#/lesson/staff-zero-trust-secrets">zero trust וסודות</a>.</p>`
      }
    }
  ],
  diagram: "PR (HCL change) -> CI: fmt/validate/tflint/checkov -> plan (OIDC creds) -> plan.json -> OPA/Sentinel -> plan comment\n  -> CODEOWNERS approve -> apply saved plan (project lock) -> merge\nnightly: plan -refresh-only -detailed-exitcode per state -> exit 2 -> drift issue to owning team",
  handsOn: [
    { cmd: "terraform state list | wc -l && time terraform plan -lock=false -refresh=true > /dev/null", what: { en: "Measure resources per state and plan time — the two numbers that tell you whether to split.", he: "מודדים משאבים לכל state וזמן plan – שני המספרים שאומרים אם צריך לפצל." } },
    { cmd: "terraform plan -refresh-only -detailed-exitcode; echo \"exit=$?\"", what: { en: "Detect drift without changing anything: exit 2 means reality differs from state.", he: "מזהים drift בלי לשנות כלום: exit 2 אומר שהמציאות שונה מה-state." } },
    { cmd: "terraform plan -out=tfplan && terraform show -json tfplan > plan.json && conftest test plan.json --policy policies/", what: { en: "Evaluate OPA policies against the actual planned changes.", he: "מריצים OPA policies מול השינויים המתוכננים בפועל." } },
    { cmd: "terraform plan -generate-config-out=generated.tf", what: { en: "With an import block in place, let Terraform draft the HCL for an existing click-ops resource.", he: "כשיש בלוק import, נותנים ל-Terraform לכתוב טיוטת HCL למשאב קיים שנוצר ב-click-ops." } }
  ],
  mnemonic: { en: "SLiM PaD: Split state, Lock it, Modules versioned, PR workflow, audit with policy, Drift nightly.", he: "SLiM PaD: Split state, Lock, Modules עם גרסאות, PR workflow, audit עם policy, Drift כל לילה." },
  pitfalls: [
    { en: "One giant state for everything: 10-minute plans, constant lock contention, and an innocent PR that can destroy the VPC.", he: "State ענק אחד לכל דבר: plans של 10 דקות, תחרות מתמדת על ה-lock, ו-PR תמים שיכול למחוק את ה-VPC." },
    { en: "Applying a fresh plan instead of the reviewed saved plan: what gets applied may differ from what was approved if anything changed in between.", he: "לעשות apply ל-plan חדש במקום ל-plan השמור שעבר review: מה שמוחל עלול להיות שונה ממה שאושר אם משהו השתנה בינתיים." },
    { en: "terraform state mv/rm by hand on prod: unreviewed, unrepeatable, easy to orphan resources. Use moved/import/removed blocks.", he: "terraform state mv/rm ידני על prod: בלי review, לא ניתן לשחזור, וקל להשאיר משאבים יתומים. משתמשים בבלוקי moved/import/removed." },
    { en: "Module consumers on 'main' branch refs: an upstream refactor silently changes every environment's next plan.", he: "צרכני מודולים שמפנים ל-branch של main: refactor ב-upstream משנה בשקט את ה-plan הבא של כל סביבה." }
  ],
  interview: [
    {
      q: { en: "You inherit one Terraform state with 3,000 resources across all environments; plans take 15 minutes and teams queue on the lock. Plan the fix.", he: "ירשת state אחד של Terraform עם 3,000 משאבים בכל הסביבות; plans לוקחים 15 דקות וצוותים מחכים בתור ל-lock. תכנן את התיקון." },
      a: { en: "Target layout first: env x region x component, sized by change rate and blast radius, with owners (CODEOWNERS) per directory. Freeze big changes, back up the state (bucket versioning plus a copy). Migrate one component at a time, starting with the most frequently changed (app resources) to relieve the lock fastest: new root module with import blocks for its resources, old module with removed{destroy=false}; both plans must show only imports/forgets. Replace in-state references with remote_state or published outputs. Put each new state behind the PR workflow with policy checks and nightly drift detection. Measure success: plan time per state under 1-2 minutes, lock wait near zero, change failure rate for infra PRs.", he: "קודם מבנה יעד: env x region x component, בגודל לפי קצב שינוי ו-blast radius, עם בעלים (CODEOWNERS) לכל תיקייה. מקפיאים שינויים גדולים, מגבים את ה-state (versioning ב-bucket ועוד עותק). מעבירים רכיב אחד בכל פעם, ומתחילים מזה שמשתנה הכי הרבה (משאבי אפליקציה) כדי לשחרר את ה-lock הכי מהר: root module חדש עם בלוקי import למשאבים שלו, ובמודול הישן removed{destroy=false}; שני ה-plans חייבים להראות רק imports/forgets. מחליפים הפניות בתוך ה-state ב-remote_state או ב-outputs מפורסמים. כל state חדש עובר דרך ה-PR workflow עם בדיקות policy וזיהוי drift לילי. מודדים הצלחה: זמן plan לכל state מתחת ל-1-2 דקות, המתנה ל-lock קרובה לאפס, change failure rate ל-PRs של תשתית." }
    },
    {
      q: { en: "Atlantis, HCP Terraform or Spacelift for a 150-engineer company — how do you decide?", he: "Atlantis, HCP Terraform או Spacelift לחברה של 150 מהנדסים – איך מחליטים?" },
      a: { en: "Criteria: who operates it (Atlantis is a stateful service you must run, secure and upgrade — it holds powerful cloud credentials), cost model (HCP Terraform prices per managed resource, which grows fast with many small resources; Spacelift/env0 per seat/worker), policy needs (built-in OPA/Sentinel vs bring your own), multi-IaC (OpenTofu, Pulumi, CloudFormation), drift detection and stack dependencies out of the box, private workers for network access to private APIs, and licensing stance on OpenTofu. For a 150-engineer org with a capable platform team and cost sensitivity, Atlantis + conftest + a nightly drift job is very workable; if the team is thin or compliance needs rich RBAC/audit, a managed product buys time. Either way, keep the repo layout and policies tool-agnostic so you can switch.", he: "קריטריונים: מי מתפעל (Atlantis הוא שירות stateful שצריך להריץ, לאבטח ולשדרג – והוא מחזיק credentials חזקים לענן), מודל עלות (HCP Terraform מתמחר לפי משאב מנוהל, שגדל מהר עם הרבה משאבים קטנים; Spacelift/env0 לפי seat/worker), צורכי policy (OPA/Sentinel מובנה מול להביא לבד), multi-IaC (OpenTofu, Pulumi, CloudFormation), זיהוי drift ותלויות בין stacks מהקופסה, private workers לגישת רשת ל-APIs פרטיים, ועמדת הרישוי לגבי OpenTofu. לארגון של 150 מהנדסים עם צוות פלטפורמה חזק ורגישות לעלות, Atlantis + conftest + job לילי של drift עובד מצוין; אם הצוות דליל או שה-compliance דורש RBAC/audit עשירים, מוצר מנוהל קונה זמן. בכל מקרה, שומרים את מבנה ה-repo וה-policies בלתי תלויים בכלי כדי שאפשר יהיה להחליף." }
    },
    {
      q: { en: "Should we migrate from Terraform to OpenTofu?", he: "האם לעבור מ-Terraform ל-OpenTofu?" },
      a: { en: "Frame it as risk and value, not ideology. Check: is the BSL a real legal or vendor-risk issue for us (it mostly restricts offering competing hosted services)? Do we depend on HCP Terraform features or Terraform-only language features released after the fork? Do we want OpenTofu-only features such as state encryption? Migration from a 1.5-1.6 era codebase is usually mechanical — swap the binary in CI, run plans that should show no changes, keep the provider lock files — but it's a one-way door as features diverge. I'd pilot on a few non-prod states, verify tooling (Atlantis, Renovate, linters, IDE) supports it, set a decision deadline, and pick one engine per repo rather than mixing.", he: "מסגרים את זה כסיכון וערך, לא כאידיאולוגיה. בודקים: האם ה-BSL הוא בעיה משפטית או סיכון ספק אמיתי אצלנו (הוא בעיקר מגביל הצעת שירותים מתחרים מנוהלים)? האם אנחנו תלויים בפיצ'רים של HCP Terraform או בפיצ'רי שפה שיצאו רק ב-Terraform אחרי ה-fork? האם אנחנו רוצים פיצ'רים שקיימים רק ב-OpenTofu כמו הצפנת state? מיגרציה מ-codebase מתקופת 1.5-1.6 היא בדרך כלל מכנית – מחליפים את הבינארי ב-CI, מריצים plans שאמורים להראות אפס שינויים, שומרים את ה-lock files של ה-providers – אבל זו דלת חד-כיוונית ככל שהפיצ'רים מתפצלים. הייתי עושה pilot על כמה states שאינם prod, מוודא שהכלים (Atlantis, Renovate, linters, IDE) תומכים, קובע דדליין להחלטה, ובוחר מנוע אחד לכל repo במקום לערבב." }
    }
  ],
  quiz: [
    {
      q: { en: "What does terraform plan -detailed-exitcode return when drift or changes are detected?", he: "מה מחזיר terraform plan -detailed-exitcode כשמזוהים drift או שינויים?" },
      options: [
        { en: "0", he: "0" },
        { en: "1", he: "1" },
        { en: "2", he: "2" },
        { en: "3", he: "3" }
      ], answer: 2,
      explain: { en: "0 = no changes, 1 = error, 2 = succeeded with changes. Drift jobs alert on 2.", he: "0 = אין שינויים, 1 = שגיאה, 2 = הצליח עם שינויים. Jobs של drift מתריעים על 2." }
    },
    {
      q: { en: "You want to move aws_security_group.web into module.web without destroying it. Best approach?", he: "רוצים להעביר את aws_security_group.web לתוך module.web בלי למחוק אותו. מה הגישה הטובה?" },
      options: [
        { en: "Delete and re-create it", he: "למחוק וליצור מחדש" },
        { en: "A moved block from the old address to the new one, reviewed in the plan", he: "בלוק moved מהכתובת הישנה לחדשה, שעובר review ב-plan" },
        { en: "terraform taint", he: "terraform taint" },
        { en: "Edit the state JSON by hand", he: "לערוך את ה-JSON של ה-state ידנית" }
      ], answer: 1,
      explain: { en: "moved blocks (TF 1.1+) refactor addresses declaratively; the plan shows the move with no destroy/create.", he: "בלוקי moved (TF 1.1+) עושים refactor לכתובות באופן דקלרטיבי; ה-plan מראה את ההעברה בלי destroy/create." }
    },
    {
      q: { en: "Why run OPA/Sentinel against the plan JSON rather than only scanning HCL?", he: "למה להריץ OPA/Sentinel מול ה-JSON של ה-plan ולא רק לסרוק HCL?" },
      options: [
        { en: "HCL can't be parsed", he: "אי אפשר לפרסר HCL" },
        { en: "The plan shows resolved values and actions (create/update/delete), so policies can judge the actual change", he: "ה-plan מראה ערכים פתורים ופעולות (create/update/delete), כך ש-policies יכולים לשפוט את השינוי בפועל" },
        { en: "It's faster", he: "זה מהיר יותר" },
        { en: "Plans don't contain secrets", he: "Plans לא מכילים סודות" }
      ], answer: 1,
      explain: { en: "Variables, module outputs and defaults are resolved in the plan, and actions like delete are explicit — e.g. 'no deletes of databases' is only checkable there.", he: "משתנים, outputs של מודולים וברירות מחדל פתורים ב-plan, ופעולות כמו delete מפורשות – למשל 'אין מחיקת databases' אפשר לבדוק רק שם." }
    },
    {
      q: { en: "Since Terraform 1.10, how can the S3 backend lock state without DynamoDB?", he: "מאז Terraform 1.10, איך ה-backend של S3 יכול לנעול state בלי DynamoDB?" },
      options: [
        { en: "It can't; DynamoDB is required", he: "הוא לא יכול; DynamoDB חובה" },
        { en: "use_lockfile = true, using S3 conditional writes for a lock object", he: "use_lockfile = true, שמשתמש ב-conditional writes של S3 לאובייקט lock" },
        { en: "By enabling bucket versioning", he: "ע״י הפעלת versioning ב-bucket" },
        { en: "With <code>-lock=false</code>", he: "עם <code>-lock=false</code>" }
      ], answer: 1,
      explain: { en: "S3-native locking writes a .tflock object with conditional writes; DynamoDB-based locking is deprecated. Versioning is for recovery, not locking.", he: "Locking native של S3 כותב אובייקט .tflock עם conditional writes; locking מבוסס DynamoDB הוא deprecated. Versioning נועד לשחזור, לא לנעילה." }
    }
  ],
  related: ["cloud-iac", "cloud-cicd", "cloud-iam-security", "staff-platform-engineering", "staff-zero-trust-secrets"]
});
}

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  ["Ambient mesh (ztunnel)", "Istio's sidecar-less data plane: a per-node ztunnel provides L4 mTLS and authz via HBONE tunnels, and optional per-namespace waypoint proxies add L7 features.", "ה-data plane של Istio בלי sidecars: ztunnel לכל node מספק mTLS ו-authz של L4 דרך מנהרות HBONE, ו-waypoint proxies אופציונליים לכל namespace מוסיפים פיצ'רים של L7.", "staff-service-mesh"],
  ["Internal Developer Platform (IDP)", "The self-service layer of tools, APIs and golden paths a platform team runs as a product so product teams can build, deploy and operate without tickets.", "שכבת ה-self-service של כלים, APIs ו-golden paths שצוות פלטפורמה מריץ כמוצר, כדי שצוותי מוצר יוכלו לבנות, לעשות deploy ולתפעל בלי tickets.", "staff-platform-engineering"],
  ["Golden path", "An opinionated, supported, end-to-end way to build and ship a common type of service — optional, but easier than any alternative.", "דרך דעתנית ונתמכת מקצה לקצה לבנות ולשלוח סוג נפוץ של שירות – אופציונלית, אבל קלה יותר מכל אלטרנטיבה.", "staff-platform-engineering"],
  ["vcluster", "A virtual Kubernetes cluster: its own API server and data store running inside a host namespace, syncing pods to the host's nodes.", "Cluster וירטואלי של Kubernetes: API server ו-data store משלו שרצים בתוך namespace של ה-host, ומסנכרנים pods ל-nodes של ה-host.", "staff-platform-engineering"],
  ["DORA metrics", "Delivery performance metrics: deployment frequency, lead time for changes, change failure rate and failed-deployment recovery time.", "מדדי ביצועי delivery: deployment frequency, lead time for changes, change failure rate ו-failed-deployment recovery time.", "staff-platform-engineering"],
  ["SPIFFE / SPIRE", "SPIFFE standardises workload identity as a URI (spiffe://domain/path) in short-lived X.509/JWT SVIDs; SPIRE is the server/agent implementation that attests and issues them.", "SPIFFE מתקנן זהות workload כ-URI (spiffe://domain/path) בתוך SVIDs קצרי-חיים מסוג X.509/JWT; SPIRE הוא מימוש ה-server/agent שמאמת ומנפיק אותם.", "staff-zero-trust-secrets"],
  ["Dynamic secret", "A credential generated on demand per consumer (e.g. by Vault) with a lease that expires or can be revoked, instead of a shared static password.", "Credential שנוצר לפי דרישה לכל צרכן (למשל ע״י Vault) עם lease שפג או שאפשר לבטל, במקום סיסמה סטטית משותפת.", "staff-zero-trust-secrets"],
  ["External Secrets Operator", "Kubernetes operator that syncs secrets from AWS/Azure/GCP secret managers or Vault into Kubernetes Secrets on a refresh interval.", "Operator של Kubernetes שמסנכרן סודות מ-secret managers של AWS/Azure/GCP או מ-Vault ל-Secrets של Kubernetes לפי refresh interval.", "staff-zero-trust-secrets"],
  ["SBOM", "Software Bill of Materials — a machine-readable list (SPDX/CycloneDX) of every component and version inside an artifact.", "Software Bill of Materials – רשימה קריאה למכונה (SPDX/CycloneDX) של כל רכיב וגרסה בתוך artifact.", "staff-supply-chain"],
  ["SLSA", "Supply-chain Levels for Software Artifacts — a framework whose Build levels (L1-L3) require increasingly trustworthy, signed provenance and hardened builds.", "Supply-chain Levels for Software Artifacts – framework שרמות ה-Build שלו (L1-L3) דורשות provenance חתום ואמין יותר ו-builds מוקשחים.", "staff-supply-chain"],
  ["Keyless signing", "Sigstore signing where an ephemeral key is certified by Fulcio for an OIDC identity and recorded in the Rekor transparency log, so no long-lived key exists.", "חתימה ב-Sigstore שבה מפתח זמני מקבל תעודה מ-Fulcio לזהות OIDC ונרשם ב-transparency log של Rekor, כך שאין מפתח ארוך-חיים.", "staff-supply-chain"],
  ["eBPF", "A Linux kernel technology for running verified, sandboxed programs at kernel hooks (syscalls, network, functions) for networking, security and tracing.", "טכנולוגיה ב-kernel של Linux להרצת תוכניות מאומתות ומבודדות על hooks של ה-kernel (syscalls, רשת, פונקציות) לרשת, אבטחה ו-tracing.", "staff-ebpf-cilium"],
  ["Transaction ID wraparound", "PostgreSQL's 32-bit XID limit: rows must be frozen by vacuum before ~2.1 billion transactions pass, or the database stops accepting writes.", "מגבלת ה-XID של 32-bit ב-PostgreSQL: vacuum חייב לעשות freeze לשורות לפני שעוברות כ-2.1 מיליארד טרנזקציות, אחרת ה-database מפסיק לקבל כתיבות.", "staff-postgres-at-scale"],
  ["gh-ost", "GitHub's triggerless online schema change tool for MySQL: copies rows into a shadow table, tails the binlog, then cuts over with an atomic rename.", "כלי online schema change של GitHub ל-MySQL בלי triggers: מעתיק שורות לטבלת צל, עוקב אחרי ה-binlog, ואז עושה cut-over עם rename אטומי.", "staff-zero-downtime-migrations"],
  ["moved block", "Terraform/OpenTofu HCL block that records an address change (rename, move into a module) so the plan moves state instead of destroying and recreating.", "בלוק HCL של Terraform/OpenTofu שמתעד שינוי כתובת (שינוי שם, העברה למודול) כך שה-plan מזיז state במקום למחוק וליצור מחדש.", "staff-terraform-at-scale"],
  ["OpenTofu", "Open-source (MPL) fork of Terraform under the Linux Foundation, created after Terraform's 2023 move to the BSL; largely config- and provider-compatible.", "Fork בקוד פתוח (MPL) של Terraform תחת Linux Foundation, שנוצר אחרי המעבר של Terraform ל-BSL ב-2023; תואם ברובו בקונפיג וב-providers.", "staff-terraform-at-scale"],
].forEach(function (g) {
  window.INFRA.glossary.push({ term: g[0], track: "staff", def: { en: g[1], he: g[2] }, lesson: g[3] });
});
})();
