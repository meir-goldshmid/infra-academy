/* Sizing a service: how much one Pod handles, when to add Pods and when to make them bigger. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
INFRA.visuals = INFRA.visuals || {};
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he, aliases) => INFRA.glossary.push({ term, track, lesson, def: b(en, he), ...(aliases ? { aliases } : {}) });

const PC_LIMITS = pre(`
Service: 8 ms of CPU per request, 120 ms total latency, 200 KB response
Pod:     1 CPU, 1 GiB, a pool of 10 DB connections held 50 ms each

CPU       1 core / 0.008 s               = 125 req/s   <- the smallest wins
DB pool   10 connections / 0.050 s       = 200 req/s
Memory    (1024 - 300 base) MiB / 4 MiB  = 181 requests at once
            / 0.120 s                    = 1,500 req/s
Network   1 Gbit/s fair share / 1.6 Mbit = 625 req/s

Theoretical limit: 125 req/s.   Safe target at 65%: about 80 req/s.
`);
const PC_ART = pre(`
# step.yml: 5-minute steps against ONE Pod
config:
  target: http://orders-loadtest.perf.svc:8080
  phases:
    - { duration: 300, arrivalRate: 25,  name: "25/s" }
    - { duration: 300, arrivalRate: 50,  name: "50/s" }
    - { duration: 300, arrivalRate: 100, name: "100/s" }
    - { duration: 300, arrivalRate: 150, name: "150/s" }
  plugins:
    ensure:
      thresholds:
        - http.response_time.p99: 300    # ms, otherwise the run exits with an error
scenarios:
  - flow:
      - get: { url: "/orders/{{ $randomNumber(1, 100000) }}" }
`);
const PC_COUNT = pre(`
Peak traffic                 2,000 req/s     (the busiest minute, not the daily average)
Safe load per Pod               80 req/s
Pods for the peak       2,000 / 80 = 25
Survive losing 1 of 3 zones  25 x 1.5 = 38

HPA  minReplicas: 6     2 per zone, enough for the night
     maxReplicas: 60    above the peak, still a limit
     target:      65% CPU, or 80 req/s per Pod

Check what is shared:
  DB connections   60 Pods x 10      = 600     Postgres default max_connections is 100!
  CPU to buy       60 x 1 CPU        = 60 CPU  node pool maximum? cloud quota?
  Network          2,000 x 200 KB    = 400 MB/s = 3.2 Gbit/s  load balancer? NAT? egress cost?
`);
INFRA.lessons.push({
  id: "k8s-pod-capacity", track: "kubernetes", order: 22, icon: "🧮", level: 2, minutes: 17,
  title: b("How Many Requests per Pod? More Pods or Bigger Pods", "כמה בקשות לכל Pod? עוד Pods או Pods גדולים יותר"),
  tldr: b("Load one Pod in steps until latency bends, and take about 65-70% of that as its safe load. Peak traffic divided by safe load gives the Pod count, plus enough to lose a zone. Add Pods when work grows with traffic; make Pods bigger when a single Pod can't do its job even with little traffic.",
          "מעמיסים על Pod אחד בצעדים עד שה-latency מתכופף, ולוקחים בערך 65-70% מזה כעומס הבטוח שלו. תעבורת השיא חלקי העומס הבטוח נותנת את מספר ה-Pods, ועוד רזרבה לאובדן zone. מוסיפים Pods כשהעבודה גדלה עם ה-traffic, ומגדילים Pods כש-Pod אחד לא מצליח לעשות את העבודה גם כשיש מעט traffic."),
  analogy: b("A supermarket cashier handles 20 customers an hour calmly and 30 in a panic, and you plan with the calm number. When the line grows, you open another register (more Pods). Giving one cashier a bigger desk (a bigger Pod) doesn't shorten the line, unless the desk is so small that a full cart doesn't fit on it.",
             "קופאי בסופר מטפל ב-20 לקוחות בשעה ברוגע וב-30 בלחץ, ומתכננים לפי המספר הרגוע. כשהתור גדל פותחים עוד קופה (עוד Pods). שולחן גדול יותר לקופאי אחד (Pod גדול יותר) לא מקצר את התור, אלא אם השולחן כל כך קטן שעגלה מלאה לא נכנסת עליו."),
  sections: [
    sec("What limits one Pod?", "מה מגביל Pod אחד?",
      `<p>A Pod has several ceilings at the same time. Its capacity is the <strong>lowest</strong> one.</p>${PC_LIMITS}<ul><li><strong>CPU:</strong> cores divided by CPU seconds per request.</li><li><strong>Concurrency:</strong> Little's Law, requests in progress = rate × latency. It covers threads, workers and connection pools.</li><li><strong>Memory:</strong> a fixed base, plus an amount for each request in progress.</li><li><strong>Network:</strong> response size × rate. All Pods on a node share its bandwidth, and "up to 12.5 Gbit/s" on a cloud machine is usually a burst, not a promise.</li></ul><p>This calculation tells you where to look. The real number comes from a test.</p>`,
      `<p>ל-Pod יש כמה תקרות בו זמנית. הקיבולת שלו היא ה<strong>נמוכה</strong> מביניהן.</p>${PC_LIMITS}<ul><li><strong>CPU:</strong> מספר הליבות חלקי שניות CPU לבקשה.</li><li><strong>מקביליות:</strong> לפי Little's Law, מספר הבקשות בטיפול = קצב × latency. זה נכון ל-threads, ל-workers ול-connection pools.</li><li><strong>זיכרון:</strong> בסיס קבוע, ועוד כמות לכל בקשה שנמצאת בטיפול.</li><li><strong>רשת:</strong> גודל התשובה × קצב. כל ה-Pods על ה-node חולקים את רוחב הפס שלו, ו-"up to 12.5 Gbit/s" במכונת ענן הוא בדרך כלל burst ולא הבטחה.</li></ul><p>החישוב הזה אומר לך איפה לחפש. המספר האמיתי מגיע מבדיקה.</p>`),
    sec("Measure it: one Pod, in steps", "למדוד: Pod אחד, בצעדים",
      `<ol><li>Run <strong>one</strong> replica with production requests and limits, and HPA off.</li><li>Use realistic data and a realistic mix of requests. A test that always reads the same row measures your cache.</li><li>Raise the rate in steps of about 5 minutes. Use an <em>open</em> model (arrivals per second), so a slow server doesn't slow the test down.</li><li>At each step write down p50, p99, errors, CPU, throttling, memory and pool usage.</li><li>Stop at the <strong>knee</strong>: throughput stops growing and p99 shoots up. Note <em>which</em> resource was full.</li></ol>${PC_ART}<p><code>arrivalRate</code> in Artillery is new virtual users per second, and here each one sends a single request. k6 does the same with <code>ramping-arrival-rate</code>, and Locust is comfortable if the team writes Python. Run the generator inside the cluster, on other nodes. Don't push load through <code>kubectl port-forward</code>: you'd be measuring the tunnel.</p><blockquote>💡 Real world: then repeat with 3 Pods. If three don't handle close to three times the load, the bottleneck is shared (database, lock, NAT), and more Pods won't help.</blockquote>`,
      `<ol><li>הרץ replica <strong>אחד</strong> עם ה-requests וה-limits של production, ובלי HPA.</li><li>השתמש בנתונים ובתמהיל בקשות מציאותיים. בדיקה שתמיד קוראת את אותה שורה מודדת את ה-cache שלך.</li><li>העלה את הקצב בצעדים של 5 דקות בערך. השתמש במודל <em>פתוח</em> (הגעות בשנייה), כדי ששרת איטי לא יאט את הבדיקה.</li><li>בכל צעד רשום p50, p99, שגיאות, CPU, throttling, זיכרון וניצול של ה-pools.</li><li>עצור ב<strong>ברך</strong> (knee): ה-throughput מפסיק לגדול וה-p99 קופץ. רשום <em>איזה</em> משאב התמלא.</li></ol>${PC_ART}<p>הערך <code>arrivalRate</code> ב-Artillery הוא מספר המשתמשים הווירטואליים החדשים בשנייה, וכאן כל אחד שולח בקשה אחת. ב-k6 עושים את זה עם <code>ramping-arrival-rate</code>, ו-Locust נוח אם הצוות כותב Python. הרץ את מחולל העומס בתוך ה-cluster, על nodes אחרים. אל תעביר עומס דרך <code>kubectl port-forward</code>: ככה אתה מודד את ה-tunnel.</p><blockquote>💡 מהשטח: אחר כך חזור על הבדיקה עם 3 Pods. אם שלושה לא מחזיקים קרוב לפי שלושה, צוואר הבקבוק משותף (database, lock או NAT), ועוד Pods לא יעזרו.</blockquote>`),
    sec("From one Pod to a Pod count", "מ-Pod אחד למספר Pods",
      `${PC_COUNT}<p><strong>Why 65% and not 95%?</strong> Two reasons. Latency rises sharply near the top. And a new Pod takes time: HPA checks every 15 seconds, then the Pod starts and warms up, and if there's no free node you add a minute or more. During all that time the existing Pods carry the growth. If traffic can rise 40% before help arrives, the target can't be above 1 / 1.4 = 71%.</p><p>HPA then does simple arithmetic: <code>desired = ceil(current × actual / target)</code>. Ten Pods at 91% with a 65% target become 14.</p>`,
      `${PC_COUNT}<p><strong>למה 65% ולא 95%?</strong> משתי סיבות. ה-latency עולה בחדות קרוב לקצה. וגם, ל-Pod חדש לוקח זמן: ה-HPA בודק כל 15 שניות, ואז ה-Pod עולה ומתחמם, ואם אין node פנוי מתווספת דקה או יותר. כל הזמן הזה ה-Pods הקיימים סוחבים את הגידול. אם ה-traffic יכול לעלות ב-40% לפני שמגיעה עזרה, היעד לא יכול להיות מעל <code>1 / 1.4 = 71%</code>.</p><p>משם ה-HPA עושה חשבון פשוט: <code>desired = ceil(current × actual / target)</code>. עשרה Pods ב-91% עם יעד של 65% הופכים ל-14.</p>`),
    sec("Another Pod, or a bigger one?", "עוד Pod, או Pod גדול יותר?",
      `<table><tr><th>What you see</th><th>Do this</th><th>Why</th></tr><tr><td>CPU climbs together with traffic</td><td><strong>More Pods</strong> (HPA)</td><td>The work divides well</td></tr><tr><td>A queue grows</td><td><strong>More Pods</strong> (KEDA on queue length)</td><td>CPU may stay low while work waits</td></tr><tr><td>Memory is high even with no traffic</td><td><strong>Bigger Pod</strong></td><td>It's the base: every new Pod would carry it too</td></tr><tr><td>One large request kills the Pod (OOM)</td><td><strong>Bigger Pod</strong>, or stream the data</td><td>Ten small Pods would each fail the same way</td></tr><tr><td>Throttling at low traffic or at startup</td><td><strong>Bigger CPU limit</strong></td><td>A single request needs a short burst</td></tr><tr><td>p99 is high and CPU is low</td><td><strong>Neither</strong></td><td>It waits for something: database, lock, pool, another service</td></tr><tr><td>Memory grows for days, never drops</td><td><strong>Neither</strong></td><td>A leak. A bigger Pod only fails later</td></tr></table>`,
      `<table><tr><th>מה רואים</th><th>מה עושים</th><th>למה</th></tr><tr><td>ה-CPU עולה יחד עם ה-traffic</td><td><strong>עוד Pods</strong> (HPA)</td><td>העבודה מתחלקת טוב</td></tr><tr><td>תור שגדל</td><td><strong>עוד Pods</strong> (KEDA לפי אורך התור)</td><td>ה-CPU יכול להישאר נמוך בזמן שעבודה מחכה</td></tr><tr><td>הזיכרון גבוה גם בלי traffic</td><td><strong>Pod גדול יותר</strong></td><td>זה הבסיס: כל Pod חדש יסחב גם אותו</td></tr><tr><td>בקשה אחת גדולה הורגת את ה-Pod (OOM)</td><td><strong>Pod גדול יותר</strong>, או streaming של הנתונים</td><td>עשרה Pods קטנים ייפלו כולם באותה צורה</td></tr><tr><td>throttling ב-traffic נמוך או בעלייה</td><td><strong>limit גבוה יותר ל-CPU</strong></td><td>בקשה אחת צריכה burst קצר</td></tr><tr><td>ה-p99 גבוה וה-CPU נמוך</td><td><strong>אף אחד מהם</strong></td><td>הוא מחכה למשהו: database, lock, pool, שירות אחר</td></tr><tr><td>הזיכרון גדל במשך ימים ולא יורד</td><td><strong>אף אחד מהם</strong></td><td>זו דליפה. Pod גדול יותר רק ייפול מאוחר יותר</td></tr></table>`),
    sec("Why not just use VPA?", "למה לא פשוט VPA?",
      `<table><tr><th></th><th>HPA: more Pods</th><th>VPA: bigger Pods</th></tr><tr><td>Reacts in</td><td>Seconds to minutes</td><td>Hours to days. It learns from history, not from the current spike</td></tr><tr><td>Ceiling</td><td>Many nodes</td><td>The largest node, and what one process can use</td></tr><tr><td>When one Pod dies</td><td>You lose a small part</td><td>You may lose everything</td></tr><tr><td>Changing it</td><td>Doesn't touch running Pods</td><td>May restart Pods. In-place resize avoids most of that, but only if the node has room</td></tr><tr><td>Right for</td><td>Stateless services, workers</td><td>Finding the correct request; databases and other single-instance services</td></tr></table><p>The second row surprises people. A Node.js process runs JavaScript on one core, and so does ordinary Python with the GIL. Give such a Pod 4 CPUs and three stay idle, unless it runs several worker processes. Go and the JVM do use the extra cores.</p><p><strong>The good combination:</strong> VPA in <code>Off</code> mode tells you the right <em>size</em> of a Pod, once in a while. HPA decides the <em>number</em>, all day. Don't let both act on the same CPU or memory metric.</p><h4>So what size should one Pod be?</h4><ul><li>Not tiny: the base (runtime, sidecar, caches) repeats in every Pod. A 300 MiB base in 100 Pods is 30 GiB of nothing.</li><li>Not huge: it should fit several times on a node, start quickly, and be a small loss.</li><li>Common starting points: 0.5-1 CPU for Node.js and Python, 1-4 CPU for Go and Java. At least 2-3 replicas, always.</li></ul>`,
      `<table><tr><th></th><th>HPA: עוד Pods</th><th>VPA: Pods גדולים יותר</th></tr><tr><td>מגיב תוך</td><td>שניות עד דקות</td><td>שעות עד ימים. הוא לומד מהיסטוריה, לא מהקפיצה הנוכחית</td></tr><tr><td>התקרה</td><td>הרבה nodes</td><td>ה-node הגדול ביותר, ומה שתהליך אחד מסוגל לנצל</td></tr><tr><td>כש-Pod אחד נופל</td><td>מאבדים חלק קטן</td><td>אולי מאבדים הכול</td></tr><tr><td>השינוי עצמו</td><td>לא נוגע ב-Pods שרצים</td><td>עלול לעשות restart ל-Pods. in-place resize חוסך את רוב זה, אבל רק אם יש מקום ב-node</td></tr><tr><td>מתאים ל</td><td>שירותים stateless, workers</td><td>מציאת ה-request הנכון, databases ושירותים אחרים עם instance יחיד</td></tr></table><p>השורה השנייה מפתיעה אנשים. תהליך Node.js מריץ JavaScript על ליבה אחת, וכך גם Python רגיל עם ה-GIL. תן ל-Pod כזה 4 CPU ושלושה יישארו בטלים, אלא אם הוא מריץ כמה תהליכי worker. Go וה-JVM כן מנצלים את הליבות הנוספות.</p><p><strong>השילוב הטוב:</strong> VPA במצב <code>Off</code> אומר לך מה ה<em>גודל</em> הנכון של Pod, פעם בכמה זמן. ה-HPA מחליט על ה<em>כמות</em>, כל היום. אל תיתן לשניהם לפעול על אותה מטריקה של CPU או זיכרון.</p><h4>אז באיזה גודל צריך להיות Pod?</h4><ul><li>לא זעיר: הבסיס (סביבת ריצה, sidecar, caches) חוזר בכל Pod. בסיס של 300 MiB ב-100 Pods הוא 30 GiB של כלום.</li><li>לא ענק: הוא צריך להיכנס כמה פעמים ב-node, לעלות מהר, ולהיות אובדן קטן.</li><li>נקודות התחלה נפוצות: 0.5-1 CPU ל-Node.js ול-Python, ו-1-4 CPU ל-Go ול-Java. תמיד לפחות 2-3 replicas.</li></ul>`),
    sec("Sizing review: one page before launch", "סקירת sizing: עמוד אחד לפני השקה",
      `<table><tr><th>Ask</th><th>A good answer looks like</th></tr><tr><td>Peak traffic, now and in a year</td><td>2,000 req/s, growing 5% a month, sales day ×3</td></tr><tr><td>CPU per request</td><td>8 ms, measured on version 4.2</td></tr><tr><td>Memory: base and per request</td><td>300 MiB + 4 MiB, flat after a 12-hour soak test</td></tr><tr><td>Network in and out</td><td>400 MB/s out at peak, 70% through the CDN</td></tr><tr><td>Safe load per Pod, and what fills first</td><td>80 req/s, CPU</td></tr><tr><td>min, max, target</td><td>6, 60, 65%</td></tr><tr><td>Time from spike to a ready Pod</td><td>40 s with a free node, 2 min without</td></tr><tr><td>Shared limits at max</td><td>Database connections, third-party rate limits, quota, subnet IPs</td></tr><tr><td>What happens above the maximum?</td><td>We shed load with 429, we don't collapse</td></tr></table><p>Measure CPU per request in production as well, for every release. If it goes from 8 ms to 12 ms, each Pod just lost a third of its capacity, and nobody changed the traffic.</p>`,
      `<table><tr><th>שאלה</th><th>איך נראית תשובה טובה</th></tr><tr><td>תעבורת שיא, היום ובעוד שנה</td><td>2,000 בקשות בשנייה, גידול של 5% בחודש, ופי 3 ביום מבצעים</td></tr><tr><td>CPU לבקשה</td><td>8 ms, נמדד על גרסה 4.2</td></tr><tr><td>זיכרון: בסיס ולכל בקשה</td><td>300 MiB ועוד 4 MiB, יציב אחרי soak test של 12 שעות</td></tr><tr><td>רשת, נכנסת ויוצאת</td><td>400 MB/s יוצא בשיא, 70% דרך ה-CDN</td></tr><tr><td>עומס בטוח ל-Pod, ומה מתמלא קודם</td><td>80 בקשות בשנייה, CPU</td></tr><tr><td>מינימום, מקסימום, יעד</td><td>6, 60, 65%</td></tr><tr><td>זמן מהקפיצה ועד Pod מוכן</td><td>40 שניות עם node פנוי, 2 דקות בלי</td></tr><tr><td>מגבלות משותפות במקסימום</td><td>חיבורים ל-database, rate limits של צד שלישי, quota, כתובות ב-subnet</td></tr><tr><td>מה קורה מעל המקסימום?</td><td>דוחים בקשות עם 429 ולא קורסים</td></tr></table><p>מדוד CPU לבקשה גם ב-production, בכל גרסה. אם הוא עלה מ-8 ms ל-12 ms, כל Pod איבד עכשיו שליש מהקיבולת שלו, ואף אחד לא שינה את ה-traffic.</p>`)
  ],
  handsOn: [
    { cmd: "npx artillery@latest run step.yml --output result.json", what: b("Run the step test above. Find the last step where p99 is still flat.", "הרץ את בדיקת הצעדים שלמעלה. מצא את הצעד האחרון שבו ה-p99 עדיין יציב.") },
    { cmd: "sum(rate(container_cpu_usage_seconds_total{pod=~\"orders-.*\",container=\"app\"}[5m])) / sum(rate(http_requests_total{app=\"orders\"}[5m]))", what: b("PromQL: CPU seconds per request, from production.", "שאילתת PromQL: שניות CPU לבקשה, מתוך production.") },
    { cmd: "sum(rate(container_network_transmit_bytes_total{pod=~\"orders-.*\"}[5m])) * 8 / 1e6", what: b("PromQL: outgoing traffic of the service in Mbit/s.", "שאילתת PromQL: התעבורה היוצאת של השירות ב-Mbit/s.") },
    { cmd: "kubectl get hpa orders --watch", what: b("During a load test: current against target, and how long until replicas grow.", "בזמן בדיקת עומס: המצב הנוכחי מול היעד, וכמה זמן עובר עד שנוספים replicas.") }
  ],
  mnemonic: b("Find the knee, take two thirds, divide the peak, add a zone.", "מצא את הברך, קח שני שלישים, חלק את השיא, הוסף zone."),
  pitfalls: [
    b("<strong>Planning with the average.</strong> 50 million requests a day is 580 per second on average, and maybe 2,000 at the peak minute.", "<strong>לתכנן לפי הממוצע.</strong> 50 מיליון בקשות ביום הן 580 בשנייה בממוצע, ואולי 2,000 בדקת השיא."),
    b("<strong>HPA on memory.</strong> Many runtimes don't return memory after a spike, so the Pods go up and never come down.", "<strong>HPA לפי זיכרון.</strong> הרבה סביבות ריצה לא מחזירות זיכרון אחרי קפיצה, אז ה-Pods עולים ולא יורדים."),
    b("<strong>Scaling the app and drowning the database.</strong> Every new Pod opens more connections. Check the shared limits at <code>maxReplicas</code>.", "<strong>להגדיל את האפליקציה ולהטביע את ה-database.</strong> כל Pod חדש פותח עוד חיבורים. בדוק את המגבלות המשותפות ב-<code>maxReplicas</code>."),
    b("<strong>Using HPA on CPU for a service that waits.</strong> If requests wait on I/O, CPU stays at 20% while users time out. Scale on requests in progress or requests per second.", "<strong>HPA לפי CPU בשירות שמחכה.</strong> אם הבקשות מחכות ל-I/O, ה-CPU נשאר ב-20% בזמן שמשתמשים מקבלים timeout. השתמש במספר הבקשות בטיפול או בבקשות בשנייה.")
  ],
  interview: [
    { q: b("How do you decide how many requests a Pod should handle?", "איך מחליטים כמה בקשות Pod צריך לטפל?"), a: b("I measure one Pod with production limits, raising an open-model load in steps until p99 leaves the SLO or throughput stops growing. I record which resource filled first. The safe number is about two thirds of that knee, less if traffic jumps fast or Pods start slowly. Then replicas are peak divided by safe load, plus capacity for a lost zone, and I check the shared dependencies at the maximum. I re-measure CPU per request on every release, because the number ages.", "מודד Pod אחד עם ה-limits של production, ומעלה עומס במודל פתוח בצעדים עד שה-p99 יוצא מה-SLO או שה-throughput מפסיק לגדול. רושם איזה משאב התמלא קודם. המספר הבטוח הוא בערך שני שלישים מהברך, ופחות אם ה-traffic קופץ מהר או שה-Pods עולים לאט. מספר ה-replicas הוא השיא חלקי העומס הבטוח, ועוד קיבולת לאובדן zone, ואז בודק את התלויות המשותפות במקסימום. בכל גרסה מודד שוב CPU לבקשה, כי המספר מתיישן.") },
    { q: b("CPU is at 30%, p99 is three times the SLO. HPA does nothing. What now?", "ה-CPU ב-30%, ה-p99 פי שלושה מה-SLO, וה-HPA לא עושה כלום. מה עכשיו?"), a: b("The Pods are waiting, not working. I look at traces for where the time goes, and at pool usage, event-loop lag and CPU throttling, since a low average can hide short bursts above the limit. If the connection pool is full, adding Pods may help for a moment or may finish off the database. Fix the dependency first, and then scale on concurrency instead of CPU.", "ה-Pods מחכים, לא עובדים. מסתכל ב-traces לאן הולך הזמן, ובודק ניצול של pools, event-loop lag ו-CPU throttling, כי ממוצע נמוך יכול להסתיר bursts קצרים מעל ה-limit. אם ה-connection pool מלא, הוספת Pods אולי תעזור לרגע ואולי תגמור את ה-database. קודם מתקנים את התלות, ואז עושים scaling לפי מקביליות במקום CPU.") }
  ],
  quiz: [
    { q: b("A request uses 20 ms of CPU. The Pod has 1 CPU. What is the theoretical limit?", "בקשה צורכת 20 ms של CPU. ל-Pod יש 1 CPU. מה הגבול התאורטי?"), options: [b("20 req/s", "20 בקשות בשנייה"), b("50 req/s", "50 בקשות בשנייה"), b("200 req/s", "200 בקשות בשנייה"), b("It depends only on memory", "זה תלוי רק בזיכרון")], answer: 1, explain: b("1 / 0.020 = 50. Plan with about 33.", "החישוב: <code>1 / 0.020 = 50</code>. תכנן לפי 33 בערך.") },
    { q: b("A Node.js Pod with one process uses 100% of one core. You raise it from 1 to 4 CPU. What happens?", "Pod של Node.js עם תהליך אחד מנצל 100% מליבה אחת. העלית אותו מ-1 ל-4 CPU. מה קורה?"), options: [b("Four times the throughput", "throughput פי ארבעה"), b("Almost nothing: JavaScript runs on one core", "כמעט כלום: ה-JavaScript רץ על ליבה אחת"), b("It gets OOMKilled", "הוא מקבל OOMKilled"), b("HPA adds Pods faster", "ה-HPA מוסיף Pods מהר יותר")], answer: 1, explain: b("Add Pods, or run several worker processes. The HPA percentage even drops, because the request grew.", "הוסף Pods, או הרץ כמה תהליכי worker. האחוז שה-HPA רואה אפילו יורד, כי ה-request גדל.") },
    { q: b("A report export with 800 MB of data kills a 512 MiB Pod. Average memory is 200 MiB. What fits?", "ייצוא של דוח עם 800 MB נתונים הורג Pod של 512 MiB. הזיכרון הממוצע הוא 200 MiB. מה מתאים?"), options: [b("More replicas", "עוד replicas"), b("Stream the export, or give that job a bigger Pod", "streaming של הייצוא, או Pod גדול יותר לעבודה הזאת"), b("HPA on memory", "HPA לפי זיכרון"), b("A smaller CPU request", "request קטן יותר ל-CPU")], answer: 1, explain: b("One request doesn't fit in one Pod. More Pods of the same size fail the same way.", "בקשה אחת לא נכנסת ב-Pod אחד. עוד Pods באותו גודל ייפלו באותה צורה.") },
    { q: b("HPA target is 50%, 8 Pods run at 75%. How many will HPA ask for?", "היעד של ה-HPA הוא 50%, ו-8 Pods רצים ב-75%. כמה ה-HPA יבקש?"), options: [b("9", "9"), b("10", "10"), b("12", "12"), b("16", "16")], answer: 2, explain: b("ceil(8 × 75 / 50) = 12.", "החישוב: <code>ceil(8 × 75 / 50) = 12</code>.") }
  ],
  playground: "scaling",
  related: ["load-testing-deep", "k8s-hpa-deep", "k8s-scaling-together", "rel-capacity-planning", "k8s-cluster-rightsizing"]
});
// M/M/c average response time, as a multiple of the service time
const mmc = (c, rho) => { if (rho >= .999) return 1e9; const a = c * rho; let sum = 0, t = 1; for (let k = 0; k < c; k++) { sum += t; t = t * a / (k + 1); } const pw = t / (1 - rho) / (sum + t / (1 - rho)); return 1 + pw / (c * (1 - rho)); };
(INFRA.visuals["k8s-pod-capacity"] = INFRA.visuals["k8s-pod-capacity"] || []).push({
  kind: "line", after: 2,
  t: b("Find the knee of one Pod", "למצוא את הברך של Pod אחד"),
  intro: b("Response time as one Pod gets more traffic. Besides CPU, each request waits 40 ms for a database. Change the code (CPU per request) or the Pod (cores).", "זמן התגובה כש-Pod אחד מקבל יותר traffic. חוץ מ-CPU, כל בקשה מחכה 40 ms ל-database. שנה את הקוד (CPU לבקשה) או את ה-Pod (ליבות)."),
  params: [{ id: "ms", label: b("CPU per request (ms)", "CPU לבקשה (ms)"), min: 4, max: 40, step: 1, val: 8 }, { id: "c", label: b("Cores the app can use", "ליבות שהאפליקציה מנצלת"), min: 1, max: 4, step: 1, val: 1 }],
  x: { label: b("Requests per second to one Pod", "בקשות בשנייה ל-Pod אחד"), min: 0, max: 500, ticks: [0, 100, 200, 300, 400, 500], fmt: (x) => String(Math.round(x)) },
  y: { label: b("Average response time (ms)", "זמן תגובה ממוצע (ms)"), min: 0, max: 200, ticks: [0, 50, 100, 150, 200], fmt: (x) => x > 1e5 ? "∞" : String(Math.round(x)) },
  refs: [{ x: (p) => .65 * p.c * 1000 / p.ms, label: b("safe load, 65%", "עומס בטוח, 65%") }],
  series: [{ n: b("Response time", "זמן תגובה"), f: (r, p) => 40 + p.ms * mmc(p.c, r * p.ms / 1000 / p.c) }],
  table: [20, 50, 80, 100, 120, 200],
  note: b("A simple queueing model (M/M/c). It shows why the curve bends, not your exact numbers: those come from the step test.", "מודל תורים פשוט (M/M/c). הוא מראה למה העקומה מתכופפת, ולא את המספרים המדויקים שלך: אותם מקבלים מבדיקת הצעדים.")
});

G("Knee", "kubernetes", "k8s-pod-capacity", "The load at which latency starts to shoot up while throughput stops growing. Plan well below it.", "העומס שבו ה-latency מתחיל לקפוץ וה-throughput מפסיק לגדול. מתכננים הרבה מתחתיו.", ["saturation point"]);
G("Artillery", "reliability", "k8s-pod-capacity", "An open-source load testing tool for Node.js with YAML scenarios. arrivalRate sets new virtual users per second.", "כלי קוד פתוח לבדיקות עומס על Node.js, עם תרחישים ב-YAML. הערך arrivalRate קובע כמה משתמשים וירטואליים חדשים מגיעים בשנייה.");
})();
