window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Measuring infra & platform teams, planning infra in practice, isolation tests as code,
   ARM templates, and each cloud's native IaC vs Terraform. */
(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 1. measure-infra-platform
  INFRA.lessons.push({
    id: "measure-infra-platform",
    track: "observability",
    order: 41,
    icon: "📏",
    level: 3,
    minutes: 16,
    title: T("Measuring infrastructure and a platform team: metrics tree, unit economics, scorecards", "איך מודדים תשתית וצוות פלטפורמה: עץ מדדים, unit economics ו-scorecards"),
    tldr: T(
      "Build a metrics tree: one business outcome at the top, service SLOs under it, golden signals and USE under those, resource saturation at the leaves. Add unit economics (cost per 1k requests, per tenant, per GB), allocation vs real usage, toil %, platform adoption and developer satisfaction, with DORA as one input. Pair every target with a counter-metric so nobody wins by gaming it, and review the numbers on a fixed weekly and quarterly rhythm.",
      "בונים עץ מדדים: תוצאה עסקית אחת למעלה, SLO-ים של שירותים מתחתיה, golden signals ו-USE מתחתם, ו-saturation של משאבים בעלים. מוסיפים unit economics (עלות ל-1,000 בקשות, ל-tenant, ל-GB), הקצאה מול שימוש אמיתי, אחוז toil, אימוץ של הפלטפורמה ושביעות רצון של מפתחים, כש-DORA הוא רק קלט אחד. לכל יעד מצמידים counter-metric כדי שאף אחד לא ינצח על ידי משחק במדד, ובוחנים את המספרים בקצב קבוע, שבועי ורבעוני."
    ),
    intro: T(
      `<p>You're in a quarterly meeting. The finance manager puts one slide on the screen: the cloud bill went up 20%. Then comes the question, politely: "What did we get for it, and how do we know the platform team is doing well?" You have dozens of dashboards with CPU, memory and latency, and not one of them answers.</p>
<p>The data isn't missing. What's missing is the line that connects a graph of CPU to something the business cares about.</p>
<p>In this lesson we'll draw that line. We'll build a tree of metrics, put a price on a unit of work, measure the platform team itself, and set targets that can't easily be cheated. By the end you'll have what you need for a one-page answer to that slide, and a meeting rhythm that keeps it true.</p>`,
      `<p>אתה בישיבה רבעונית. מנהלת הכספים מציגה שקף אחד: חשבון הענן עלה ב-20%. ואז מגיעה השאלה, בנימוס: "מה קיבלנו תמורת זה, ואיך יודעים שצוות הפלטפורמה עושה עבודה טובה?" יש לך עשרות dashboards עם CPU, זיכרון ו-latency, ואף אחד מהם לא עונה על זה.</p>
<p>הנתונים לא חסרים. חסר הקו שמחבר גרף של CPU למשהו שהעסק מתעניין בו.</p>
<p>בשיעור הזה נמתח את הקו הזה. נבנה עץ של מדדים, נשים מחיר על יחידת עבודה, נמדוד את צוות הפלטפורמה עצמו, ונקבע יעדים שקשה לרמות בהם. בסוף יהיה לך מה שצריך לתשובה של עמוד אחד לשקף ההוא, וגם קצב של ישיבות ששומר עליה נכונה.</p>`
    ),
    analogy: T(
      "Think of a hospital. The board cares about one thing: patients leave healthier (the business outcome). Each ward has its own targets: ER wait under 30 minutes (service SLOs). Nurses watch pulse, blood pressure and temperature (golden signals). And the pharmacy tracks how many beds and oxygen tanks are left (saturation). A hospital that only counts oxygen tanks has no idea whether patients get better, and one that only watches the board report finds out about the oxygen shortage when it's too late. You need the whole chain, and you need to know which number feeds which.",
      "תחשוב על בית חולים. ההנהלה מתעניינת בדבר אחד: מטופלים יוצאים בריאים יותר (התוצאה העסקית). לכל מחלקה יש יעדים משלה, למשל המתנה במיון מתחת ל-30 דקות (ה-SLO-ים של השירותים). האחיות עוקבות אחרי דופק, לחץ דם וחום (golden signals). ובית המרקחת סופר כמה מיטות ובלוני חמצן נשארו (saturation). בית חולים שסופר רק בלוני חמצן לא יודע אם המטופלים מבריאים, ובית חולים שמסתכל רק על הדוח להנהלה יגלה את המחסור בחמצן מאוחר מדי. צריך את כל השרשרת, וצריך לדעת איזה מספר מזין איזה."
    ),
    sections: [
      {
        h: T("The metrics tree: connect every graph to a reason", "עץ המדדים: לחבר כל גרף לסיבה"),
        body: T(
          `<p>Start from the top, with the thing the business wants, and ask what it depends on. Then ask the same about each answer. You get a tree, with a business outcome at the root and machine resources at the leaves. Here is one for a shop; follow a single path from top to bottom:</p>
<pre>Business outcome     checkout conversion 3.1%, revenue/hour
   |
Service SLOs         checkout-api: 99.9% of requests &lt; 400 ms (28 days)
   |                 payments: 99.95% success
Golden signals       latency p99, traffic (RPS), errors (5xx ratio), saturation
   |   (RED per service, USE per resource)
Resource saturation  CPU throttling %, memory working set / limit,
                     DB connections used / max, disk time-to-full, queue lag</pre>
<p>The tree can be read in both directions. From the <strong>top down</strong> it answers "what should we measure?". Conversion depends on checkout latency, and latency depends on the database connection pool, so the saturation of database connections (how close it is to full) earns a place. From the <strong>bottom up</strong> it answers "does this alert matter?". A node at 85% CPU, while checkout is well inside its SLO, is a note for capacity planning and not a reason to wake somebody.</p>
<p>What about a metric that you can't connect to anything above it? It may still be useful, but it's a debugging signal and not a KPI. It belongs on a dashboard, not in a management review.</p>
<p>Three other lessons explain the layers themselves: <a href="#/lesson/obs-golden-signals">golden signals, RED and USE</a>, <a href="#/lesson/rel-sli-slo-sla">SLI, SLO and SLA</a>, and <a href="#/lesson/obs-slo-as-code">SLOs as code</a>. Here we stay one level up, with the infrastructure <strong>as a whole</strong> and the team that runs it.</p>
<blockquote>💡 Real world: draw the tree on one page and give every node an owner. Teams often discover two things: many of their dashboards hang under nothing, and a node that matters a lot (for example "DB connection saturation") has no alert at all.</blockquote>
<p>The tree covers speed and reliability. The slide was about money, so where does cost come in?</p>`,
          `<p>מתחילים מלמעלה, מהדבר שהעסק רוצה, ושואלים במה הוא תלוי. אחר כך שואלים את אותו הדבר על כל תשובה. כך מתקבל עץ, עם תוצאה עסקית בשורש ומשאבים של מכונות בעלים. הנה עץ של חנות; עקוב אחרי מסלול אחד מלמעלה עד למטה:</p>
<pre>Business outcome     checkout conversion 3.1%, revenue/hour
   |
Service SLOs         checkout-api: 99.9% of requests &lt; 400 ms (28 days)
   |                 payments: 99.95% success
Golden signals       latency p99, traffic (RPS), errors (5xx ratio), saturation
   |   (RED per service, USE per resource)
Resource saturation  CPU throttling %, memory working set / limit,
                     DB connections used / max, disk time-to-full, queue lag</pre>
<p>אפשר לקרוא את העץ בשני הכיוונים. <strong>מלמעלה למטה</strong> הוא עונה על "מה למדוד?". ה-conversion תלוי ב-latency של ה-checkout, וה-latency תלוי ב-pool של חיבורי ה-database, ולכן ה-saturation של החיבורים (כמה הוא קרוב להתמלא) מרוויח מקום בעץ. <strong>מלמטה למעלה</strong> הוא עונה על "האם ה-alert הזה חשוב?". Node על 85% CPU, כשה-checkout עמוק בתוך ה-SLO שלו, הוא הערה לתכנון capacity ולא סיבה להעיר מישהו.</p>
<p>ומה עם מדד שאי אפשר לחבר לשום דבר מעליו? הוא עדיין יכול להיות שימושי, אבל הוא אות ל-debugging ולא KPI. המקום שלו ב-dashboard, לא ב-review של ההנהלה.</p>
<p>שלושה שיעורים אחרים מסבירים את השכבות עצמן: <a href="#/lesson/obs-golden-signals">golden signals, RED ו-USE</a>, אחריו <a href="#/lesson/rel-sli-slo-sla">SLI, SLO ו-SLA</a>, וגם <a href="#/lesson/obs-slo-as-code">SLOs as code</a>. כאן נישאר רמה אחת מעליהם, עם התשתית <strong>כמכלול</strong> ועם הצוות שמפעיל אותה.</p>
<blockquote>💡 מהשטח: צייר את העץ בעמוד אחד ותן לכל צומת owner. צוותים מגלים הרבה פעמים שני דברים: הרבה מה-dashboards שלהם לא תלויים מתחת לשום דבר, ולצומת חשוב מאוד (למשל saturation של חיבורי DB) אין alert בכלל.</blockquote>
<p>העץ מכסה מהירות ואמינות. השקף היה על כסף, אז איפה נכנסת העלות?</p>`
        )
      },
      {
        h: T("Was the 20% good or bad? The price of one unit of work", "ה-20% האלה, טוב או רע? המחיר של יחידת עבודה אחת"),
        body: T(
          `<p>"The bill went up 20%" means nothing on its own. If traffic grew by 40% in the same period, you became <strong>cheaper</strong>. To see that, divide the cost by a unit of business work. This is called <strong>unit economics</strong>, and it stops growth and efficiency from hiding each other. Choose the unit your business thinks in:</p>
<table>
<tr><th>Unit</th><th>Formula</th><th>Example</th></tr>
<tr><td>Cost per 1k requests</td><td>monthly cost of the serving stack / (monthly requests / 1000)</td><td>$42,000 / 1.2B req = $0.035 per 1k</td></tr>
<tr><td>Cost per tenant</td><td>shared cost split by a usage key (requests, CPU-seconds, GB) + dedicated cost</td><td>tenant A: $1,900/month on $6,000 revenue</td></tr>
<tr><td>Cost per GB stored / ingested</td><td>storage + replication + backup / GB-month</td><td>logs: $0.38 per GB ingested all-in</td></tr>
</table>
<p>The first row is the easiest to begin with, and it's already a better slide than the total. But it doesn't tell you where the waste is. For that, a Kubernetes platform needs a second number, <strong>allocation efficiency</strong>. You pay for the room that Pods <em>request</em>, not for what they use, so there are two gaps to look for: between usage and requests, and between requests and what the nodes offer. The first two queries measure them (the data comes from cAdvisor and kube-state-metrics):</p>
<pre># 1) usage / requests: how much of what Pods reserved they really burn
sum(rate(container_cpu_usage_seconds_total{container!=""}[5m]))
  / sum(kube_pod_container_resource_requests{resource="cpu"})

# 2) requests / allocatable: how full the nodes are, from the scheduler's view
sum(kube_pod_container_resource_requests{resource="cpu"})
  / sum(kube_node_status_allocatable{resource="cpu"})

# memory: working set vs requests, per namespace (team)
sum by (namespace) (container_memory_working_set_bytes{container!=""})
  / sum by (namespace) (kube_pod_container_resource_requests{resource="memory"})

# requests per tenant for the cost split (only if tenant is a bounded label!)
sum by (tenant) (increase(http_requests_total{job="api"}[30d]))</pre>
<p>A typical first measurement gives about 0.25-0.40 for the first and about 0.70 for the second. In words: the nodes are nearly full on paper, while most of the CPU is idle. A cheaper instance type won't repair that. Lowering the requests to what the Pods need will, and <a href="#/lesson/rel-measure-resource-needs">measuring what a service really needs</a> shows how.</p>
<blockquote>⚠️ Production tip: look at the last query before you copy it. A <code>tenant</code> label on a request metric is fine for 200 tenants and a cardinality disaster for 200,000, because each value creates new time series. For a long tail of tenants, compute the cost from logs or billing exports in the warehouse, not in Prometheus.</blockquote>
<p>That answers the first half of the question. The second half was about the team.</p>`,
          `<p>המשפט "החשבון עלה ב-20%" לא אומר כלום בפני עצמו. אם ה-traffic גדל ב-40% באותה תקופה, נהיית <strong>זול יותר</strong>. כדי לראות את זה, מחלקים את העלות ביחידה של עבודה עסקית. לזה קוראים <strong>unit economics</strong>, וזה מונע מצמיחה ומיעילות להסתיר זו את זו. בחר את היחידה שהעסק שלך חושב בה:</p>
<table>
<tr><th>יחידה</th><th>נוסחה</th><th>דוגמה</th></tr>
<tr><td>עלות ל-1,000 בקשות</td><td>עלות חודשית של ה-stack שמגיש ÷ (בקשות בחודש ÷ 1000)</td><td>$42,000 ÷ 1.2B בקשות = $0.035 ל-1,000</td></tr>
<tr><td>עלות ל-tenant</td><td>עלות משותפת שמחולקת לפי מפתח שימוש (בקשות, CPU-seconds, GB) ועוד עלות ייעודית</td><td>tenant A: $1,900 בחודש מול $6,000 הכנסה</td></tr>
<tr><td>עלות ל-GB שנשמר או נקלט</td><td>storage, replication ו-backup ÷ GB-month</td><td>לוגים: $0.38 ל-GB שנקלט, הכול כלול</td></tr>
</table>
<p>הכי קל להתחיל מהשורה הראשונה, והיא כבר שקף טוב יותר מהסכום הכולל. אבל היא לא אומרת איפה הבזבוז. בשביל זה פלטפורמה של Kubernetes צריכה מספר שני, <strong>יעילות ההקצאה</strong>. אתה משלם על המקום שה-Pod-ים <em>מבקשים</em>, לא על מה שהם צורכים, ולכן יש שני פערים לחפש: בין שימוש ל-requests, ובין requests למה שה-nodes מציעים. שתי השאילתות הראשונות מודדות אותם (הנתונים מגיעים מ-cAdvisor ומ-kube-state-metrics):</p>
<pre># 1) usage / requests: how much of what Pods reserved they really burn
sum(rate(container_cpu_usage_seconds_total{container!=""}[5m]))
  / sum(kube_pod_container_resource_requests{resource="cpu"})

# 2) requests / allocatable: how full the nodes are, from the scheduler's view
sum(kube_pod_container_resource_requests{resource="cpu"})
  / sum(kube_node_status_allocatable{resource="cpu"})

# memory: working set vs requests, per namespace (team)
sum by (namespace) (container_memory_working_set_bytes{container!=""})
  / sum by (namespace) (kube_pod_container_resource_requests{resource="memory"})

# requests per tenant for the cost split (only if tenant is a bounded label!)
sum by (tenant) (increase(http_requests_total{job="api"}[30d]))</pre>
<p>מדידה ראשונה טיפוסית נותנת בערך 0.25 עד 0.40 בראשונה, ובערך 0.70 בשנייה. במילים: ה-nodes כמעט מלאים על הנייר, ורוב ה-CPU מחכה. Instance type זול יותר לא יתקן את זה. מה שיתקן הוא להוריד את ה-requests למה שה-Pod-ים צריכים, ואיך עושים את זה לומדים <a href="#/lesson/rel-measure-resource-needs">בשיעור על מדידת הצרכים של שירות</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: הסתכל על השאילתה האחרונה לפני שאתה מעתיק אותה. Label בשם <code>tenant</code> על מדד בקשות הוא בסדר ל-200 tenants, ואסון cardinality ל-200,000, כי כל ערך יוצר time series חדשות. לזנב ארוך של tenants, חשב את העלות מלוגים או מ-billing exports ב-warehouse, לא ב-Prometheus.</blockquote>
<p>זה עונה על החצי הראשון של השאלה. החצי השני היה על הצוות.</p>`
        )
      },
      {
        h: T("Is the platform team doing well?", "צוות הפלטפורמה עושה עבודה טובה?"),
        body: T(
          `<p>A platform team produces the speed and safety of <em>other</em> teams. So that's what we measure, and not how many tools it installed. One number isn't enough, because any single number gets gamed. Use a small basket instead. For each row, notice the middle column: all of this can be collected from systems you already have, plus one survey:</p>
<table>
<tr><th>Metric</th><th>How to collect</th><th>Healthy direction</th></tr>
<tr><td>Toil %</td><td>on-call and ticket time tagged "manual, repetitive, automatable", sampled weekly</td><td>down; Google's SRE book caps toil at 50% of an SRE's time</td></tr>
<tr><td>Adoption</td><td>% of services on the golden path (standard chart, pipeline, base image), from the catalog</td><td>up, voluntarily</td></tr>
<tr><td>Time to first deploy</td><td>repo created → first prod deploy, from CI events</td><td>days → hours</td></tr>
<tr><td>Self-service ratio</td><td>changes done via platform API or PR / all infra requests (tickets + API)</td><td>up</td></tr>
<tr><td>Developer satisfaction</td><td>quarterly survey, 5-10 questions, plus "what slowed you down this month?"</td><td>up, and read the comments</td></tr>
<tr><td>DORA (one input)</td><td>deploy frequency, lead time, change failure rate, recovery time per team</td><td>trend, never per person</td></tr>
<tr><td>Platform reliability</td><td>SLOs of the platform itself: CI queue time p90, cluster API availability, deploy success rate</td><td>within SLO</td></tr>
</table>
<p>Two terms may be new. <strong>Toil</strong> is work that is manual, repetitive and could be automated. The <strong>golden path</strong> is the platform's recommended way to build and run a service.</p>
<p>Notice that <a href="#/lesson/dora-metrics">DORA</a> is only one row. A migration can make lead time worse for a quarter while it greatly improves the change failure rate and the toil. DORA's speed numbers alone would call that quarter a failure, and the basket shows both sides.</p>
<p>The last row is the one teams forget: the platform is a service too, so it deserves SLOs of its own. These queries measure two of them, the time a job waits in the CI queue and the share of deploys that succeed:</p>
<pre># platform SLO examples (PromQL)
# CI queue time p90 over 1h (histogram from your CI exporter)
histogram_quantile(0.9, sum by (le) (rate(ci_job_queue_seconds_bucket[1h])))

# deploy success rate over 7 days (Argo CD sync results)
sum(increase(argocd_app_sync_total{phase="Succeeded"}[7d]))
  / sum(increase(argocd_app_sync_total[7d]))</pre>
<p>The first gives the wait that nine out of ten jobs stay under. The second gives a ratio between 0 and 1 that you can hold against a target, like the success rate of any other service.</p>
<blockquote>💡 Real world: adoption is the most honest platform metric as long as it's <strong>voluntary</strong>. If teams are forced onto the golden path, adoption is 100% and tells you nothing. Then you have to rely on the survey and on the time to first deploy.</blockquote>
<p>The basket describes the platform as a whole. How do you help each of a hundred services get better?</p>`,
          `<p>התוצר של צוות פלטפורמה הוא המהירות והבטיחות של צוותים <em>אחרים</em>. לכן זה מה שמודדים, ולא כמה כלים הוא התקין. מספר אחד לא מספיק, כי בכל מספר יחיד מתחילים לשחק. עדיף סל קטן של מדדים. בכל שורה, שים לב לעמודה האמצעית: הכול נאסף ממערכות שכבר יש לך, ועוד סקר אחד:</p>
<table>
<tr><th>מדד</th><th>איך אוספים</th><th>כיוון בריא</th></tr>
<tr><td>אחוז toil</td><td>זמן on-call ו-tickets שמתויג "ידני, חוזר, אפשר לאוטומט", דגימה שבועית</td><td>יורד; ספר ה-SRE של Google מגביל toil ל-50% מהזמן של SRE</td></tr>
<tr><td>אימוץ</td><td>אחוז השירותים על ה-golden path (chart סטנדרטי, pipeline, base image), מתוך ה-catalog</td><td>עולה, מרצון</td></tr>
<tr><td>זמן עד deploy ראשון</td><td>מיצירת repo ועד deploy ראשון ל-prod, מאירועי CI</td><td>מימים לשעות</td></tr>
<tr><td>יחס self-service</td><td>שינויים דרך API או PR של הפלטפורמה, חלקי כל בקשות התשתית (tickets ו-API)</td><td>עולה</td></tr>
<tr><td>שביעות רצון מפתחים</td><td>סקר רבעוני, 5 עד 10 שאלות, ועוד "מה האט אותך החודש?"</td><td>עולה, וקוראים את ההערות</td></tr>
<tr><td>DORA (קלט אחד)</td><td>deploy frequency, lead time, change failure rate, recovery time לכל צוות</td><td>מגמה, אף פעם לא לפי אדם</td></tr>
<tr><td>אמינות הפלטפורמה</td><td>SLO-ים של הפלטפורמה עצמה: p90 של זמן המתנה ב-CI, זמינות ה-API של ה-cluster, אחוז deploy מוצלח</td><td>בתוך ה-SLO</td></tr>
</table>
<p>שני מונחים אולי חדשים לך. <strong>Toil</strong> הוא עבודה ידנית שחוזרת על עצמה ואפשר היה להפוך אותה לאוטומטית. <strong>Golden path</strong> הוא הדרך שהפלטפורמה ממליצה עליה לבנות ולהריץ שירות.</p>
<p>שים לב ש-<a href="#/lesson/dora-metrics">DORA</a> הוא רק שורה אחת. מיגרציה יכולה להחמיר את ה-lead time ברבעון אחד, ובאותו זמן לשפר מאוד את ה-change failure rate ואת ה-toil. מספרי המהירות של DORA לבדם היו קוראים לרבעון הזה כישלון, והסל מראה את שני הצדדים.</p>
<p>את השורה האחרונה נוטים לשכוח: גם הפלטפורמה היא שירות, ולכן מגיעים לה SLO-ים משלה. השאילתות האלה מודדות שניים מהם, את הזמן ש-job מחכה בתור ל-CI ואת השיעור של deploys מוצלחים:</p>
<pre># platform SLO examples (PromQL)
# CI queue time p90 over 1h (histogram from your CI exporter)
histogram_quantile(0.9, sum by (le) (rate(ci_job_queue_seconds_bucket[1h])))

# deploy success rate over 7 days (Argo CD sync results)
sum(increase(argocd_app_sync_total{phase="Succeeded"}[7d]))
  / sum(increase(argocd_app_sync_total[7d]))</pre>
<p>הראשונה נותנת את זמן ההמתנה שתשעה מכל עשרה jobs לא עוברים. השנייה נותנת יחס בין 0 ל-1 שאפשר להשוות ליעד, כמו אחוז ההצלחה של כל שירות אחר.</p>
<blockquote>💡 מהשטח: אימוץ הוא מדד הפלטפורמה הכי כן, כל עוד הוא <strong>מרצון</strong>. אם מכריחים צוותים לעבור ל-golden path, האימוץ הוא 100% והוא לא אומר כלום. אז נשארים עם הסקר ועם הזמן עד deploy ראשון.</blockquote>
<p>הסל מתאר את הפלטפורמה כמכלול. איך עוזרים לכל אחד ממאה שירותים להשתפר?</p>`
        )
      },
      {
        h: T("Scorecards: production readiness without a meeting", "Scorecards: מוכנות לפרודקשן בלי ישיבה"),
        body: T(
          `<p>"Is this service ready for production?" is usually a meeting with a checklist. A <strong>scorecard</strong> turns it into automated checks that appear next to the service in the catalog, with levels that a team can climb. In Backstage this is done with plugins (the open-source Tech Insights, or commercial ones such as Spotify's Soundcheck), and other portals have it built in. An example with three levels:</p>
<table>
<tr><th>Level</th><th>Checks (each one automated)</th></tr>
<tr><td>Bronze</td><td>has an owner team in the catalog; alerts route to an on-call rotation; CPU/memory requests set on every container</td></tr>
<tr><td>Silver</td><td>an SLO is defined and was met in the last 28 days; runbook linked; PodDisruptionBudget present; base image younger than 30 days</td></tr>
<tr><td>Gold</td><td>no critical CVEs older than 14 days; DR restore tested this quarter; cost per 1k requests tracked; on the golden-path pipeline</td></tr>
</table>
<p>The order isn't random. Bronze makes sure that somebody will answer when the service breaks. Silver says that the service keeps a promise. Gold adds security, recovery and cost.</p>
<p>Each check is a query against a source you already have. The exact format depends on the tool, but the idea looks like this:</p>
<pre>checks:
  - id: slo-met-28d
    source: prometheus
    query: |
      (sum(rate(http_requests_total{service="$SERVICE",code!~"5.."}[28d]))
       / sum(rate(http_requests_total{service="$SERVICE"}[28d]))) &gt;= 0.999
  - id: has-pdb
    source: kubernetes
    rule: count(PodDisruptionBudget selecting app=$SERVICE) &gt;= 1
  - id: requests-set
    source: kubernetes
    rule: every container has resources.requests.cpu and .memory
  - id: owner-and-oncall
    source: catalog
    rule: spec.owner is set AND annotation pagerduty.com/service-id is set</pre>
<p>Every check has a source and a rule with a yes or no answer, so nobody has to argue about it. A scorecard stays useful when it has few checks (8-12), each with a link to "how to fix this", and a deadline for each level that was agreed with the teams. Compare <em>teams</em>, never people. The results also add up nicely: "72% of tier-1 services are Silver or better" is a KPI that management understands.</p>
<blockquote>⚠️ Production tip: a check that fails for a reason the team can't fix, such as an old base image that belongs to the platform, destroys trust in the whole scorecard. Fix the platform first, and then turn the check on.</blockquote>
<p>A level to climb is already a kind of target. And targets have a well-known side effect.</p>`,
          `<p>השאלה "השירות הזה מוכן לפרודקשן?" היא בדרך כלל ישיבה עם checklist. <strong>Scorecard</strong> הופך אותה לבדיקות אוטומטיות שמופיעות ליד השירות ב-catalog, עם רמות שצוות יכול לטפס בהן. ב-Backstage עושים את זה עם plugins (הפתוח Tech Insights, או מסחריים כמו Soundcheck של Spotify), ובפורטלים אחרים זה מובנה. דוגמה עם שלוש רמות:</p>
<table>
<tr><th>רמה</th><th>בדיקות (כל אחת אוטומטית)</th></tr>
<tr><td>Bronze</td><td>יש צוות owner ב-catalog; ה-alerts מנותבים לרוטציית on-call; requests של CPU וזיכרון מוגדרים לכל container</td></tr>
<tr><td>Silver</td><td>מוגדר SLO והוא עמד ב-28 הימים האחרונים; יש קישור ל-runbook; קיים PodDisruptionBudget; ה-base image צעיר מ-30 יום</td></tr>
<tr><td>Gold</td><td>אין CVE קריטי שפתוח יותר מ-14 יום; שחזור DR נבדק ברבעון הזה; עוקבים אחרי עלות ל-1,000 בקשות; על ה-pipeline של ה-golden path</td></tr>
</table>
<p>הסדר לא מקרי. רמת Bronze מוודאת שמישהו יענה כשהשירות נשבר. רמת Silver אומרת שהשירות עומד בהבטחה. רמת Gold מוסיפה אבטחה, התאוששות ועלות.</p>
<p>כל בדיקה היא שאילתה מול מקור שכבר יש לך. המבנה המדויק תלוי בכלי, אבל הרעיון נראה כך:</p>
<pre>checks:
  - id: slo-met-28d
    source: prometheus
    query: |
      (sum(rate(http_requests_total{service="$SERVICE",code!~"5.."}[28d]))
       / sum(rate(http_requests_total{service="$SERVICE"}[28d]))) &gt;= 0.999
  - id: has-pdb
    source: kubernetes
    rule: count(PodDisruptionBudget selecting app=$SERVICE) &gt;= 1
  - id: requests-set
    source: kubernetes
    rule: every container has resources.requests.cpu and .memory
  - id: owner-and-oncall
    source: catalog
    rule: spec.owner is set AND annotation pagerduty.com/service-id is set</pre>
<p>לכל בדיקה יש מקור וכלל עם תשובה של כן או לא, ולכן אין על מה להתווכח. Scorecard נשאר שימושי כשיש בו מעט בדיקות (8 עד 12), לכל אחת קישור ל"איך מתקנים את זה", ודדליין לכל רמה שסוכם עם הצוותים. משווים בין <em>צוותים</em>, אף פעם לא בין אנשים. התוצאות גם מסתכמות יפה: "72% משירותי tier-1 ברמת Silver ומעלה" הוא KPI שההנהלה מבינה.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדיקה שנכשלת מסיבה שהצוות לא יכול לתקן, כמו base image ישן ששייך לפלטפורמה, הורסת את האמון בכל ה-scorecard. תקן קודם את הפלטפורמה, ורק אז הדלק את הבדיקה.</blockquote>
<p>רמה שצריך לטפס אליה היא כבר סוג של יעד. וליעדים יש תופעת לוואי מוכרת.</p>`
        )
      },
      {
        h: T("A target without a guard gets gamed", "ביעד בלי שומר מתחילים לשחק"),
        body: T(
          `<p>"When a measure becomes a target, it ceases to be a good measure." This is <strong>Goodhart's law</strong>, and it isn't about dishonest people. Everyone simply works on the number they're asked for. We can't manage without targets, so we give each one a guard: a <strong>counter-metric</strong>, which gets worse when somebody games the target. Cover the right column and try to guess it:</p>
<table>
<tr><th>Target</th><th>How it gets gamed</th><th>Counter-metric</th></tr>
<tr><td>CPU usage/requests ≥ 0.6</td><td>squeeze requests until Pods throttle</td><td>CPU throttling % and p99 latency</td></tr>
<tr><td>Cost per 1k requests −20%</td><td>drop replicas, skip a zone</td><td>SLO attainment, AZ spread</td></tr>
<tr><td>Deploy frequency ×2</td><td>split one change into ten trivial deploys</td><td>change failure rate, lead time</td></tr>
<tr><td>Ticket resolution time &lt; 1 day</td><td>close fast, reopen later</td><td>reopen rate, satisfaction</td></tr>
<tr><td>Alert count −50%</td><td>delete alerts</td><td>incidents detected by customers first</td></tr>
</table>
<p>The guard always watches the thing you'd sacrifice to reach the number. How do you choose the number itself? In four steps:</p>
<ol>
<li>Measure a <strong>baseline</strong> of 4-6 weeks, including one peak (end of month, a campaign). A single week lies.</li>
<li>Describe the <strong>distribution, not the average</strong>: "p90 time to first deploy", or "75% of services at Silver". Averages hide the teams that struggle.</li>
<li>Take the target <strong>from a need</strong>. "Unit cost must fall 15% so that the margin survives the new price plan" is better than "the industry says 0.7".</li>
<li>Write the <strong>counter-metric next to it</strong>, with its own limit: "usage/requests of 0.6, <em>while</em> throttling stays under 5% of periods".</li>
</ol>
<p>Throttling is what happens when a container reaches its CPU limit and the kernel pauses it until the next period. This query gives the share of throttled periods for each namespace:</p>
<pre># the counter-metric for the efficiency target: throttled CFS periods ratio
sum by (namespace) (rate(container_cpu_cfs_throttled_periods_total{container!=""}[5m]))
  / sum by (namespace) (rate(container_cpu_cfs_periods_total{container!=""}[5m]))</pre>
<p>Put it on the same dashboard as the efficiency target. If efficiency rises and this rises with it, you haven't saved money, you've made the product slower.</p>
<blockquote>💡 Real world: never put infrastructure metrics into individual performance reviews. The day an engineer's bonus depends on "cost per request", someone deletes the staging DR replica, and you learn about it during the next region outage.</blockquote>
<p>We have the tree, the prices, the basket and the targets. None of them changes anything until people look at them together.</p>`,
          `<p>"כשמדד הופך ליעד, הוא מפסיק להיות מדד טוב." זה <strong>חוק Goodhart</strong>, והוא לא מדבר על אנשים לא ישרים. כל אחד פשוט עובד על המספר שמבקשים ממנו. אי אפשר לנהל בלי יעדים, ולכן נותנים לכל יעד שומר: <strong>counter-metric</strong>, מדד שמחמיר כשמישהו משחק ביעד. כסה את העמודה האחרונה ונסה לנחש אותה:</p>
<table>
<tr><th>יעד</th><th>איך משחקים בו</th><th>Counter-metric</th></tr>
<tr><td>CPU usage/requests ≥ 0.6</td><td>לוחצים את ה-requests עד שה-Pod-ים נחנקים (throttling)</td><td>אחוז CPU throttling ו-latency של p99</td></tr>
<tr><td>עלות ל-1,000 בקשות −20%</td><td>מורידים replicas, מוותרים על zone</td><td>עמידה ב-SLO, פיזור בין AZ-ים</td></tr>
<tr><td>Deploy frequency פי 2</td><td>מפצלים שינוי אחד לעשרה deploys טריוויאליים</td><td>change failure rate ו-lead time</td></tr>
<tr><td>זמן סגירת ticket מתחת ליום</td><td>סוגרים מהר ופותחים מחדש אחר כך</td><td>אחוז פתיחה מחדש, שביעות רצון</td></tr>
<tr><td>כמות alerts −50%</td><td>מוחקים alerts</td><td>תקלות שלקוחות גילו לפנינו</td></tr>
</table>
<p>השומר תמיד מסתכל על הדבר שהיית מקריב כדי להגיע למספר. ואיך בוחרים את המספר עצמו? בארבעה צעדים:</p>
<ol>
<li>מודדים <strong>baseline</strong> של 4 עד 6 שבועות, כולל peak אחד (סוף חודש, קמפיין). שבוע אחד משקר.</li>
<li>מתארים <strong>התפלגות, לא ממוצע</strong>: "p90 של זמן עד deploy ראשון", או "75% מהשירותים ברמת Silver". ממוצעים מסתירים את הצוותים שמתקשים.</li>
<li>לוקחים את היעד <strong>מתוך צורך</strong>. "עלות היחידה חייבת לרדת ב-15% כדי שהמרווח ישרוד את תוכנית התמחור החדשה" עדיף על "בתעשייה אומרים 0.7".</li>
<li>כותבים <strong>לידו את ה-counter-metric</strong>, עם גבול משלו: "usage/requests של 0.6, <em>בתנאי</em> שה-throttling נשאר מתחת ל-5% מה-periods".</li>
</ol>
<p>Throttling קורה כשקונטיינר מגיע ל-CPU limit שלו, וה-kernel עוצר אותו עד ה-period הבא. השאילתה הבאה נותנת את שיעור ה-periods שנעצרו בכל namespace:</p>
<pre># the counter-metric for the efficiency target: throttled CFS periods ratio
sum by (namespace) (rate(container_cpu_cfs_throttled_periods_total{container!=""}[5m]))
  / sum by (namespace) (rate(container_cpu_cfs_periods_total{container!=""}[5m]))</pre>
<p>שים אותה באותו dashboard עם יעד היעילות. אם היעילות עולה וגם המספר הזה עולה, לא חסכת כסף, האטת את המוצר.</p>
<blockquote>💡 מהשטח: אף פעם אל תכניס מדדי תשתית להערכת ביצועים אישית. ביום שהבונוס של מהנדס תלוי ב"עלות לבקשה", מישהו מוחק את ה-replica של ה-DR ב-staging, ואתה מגלה את זה בהשבתת ה-region הבאה.</blockquote>
<p>יש לנו עץ, מחירים, סל ויעדים. אף אחד מהם לא משנה כלום עד שאנשים מסתכלים עליהם יחד.</p>`
        )
      },
      {
        h: T("The rhythm that turns numbers into decisions", "הקצב שהופך מספרים להחלטות"),
        body: T(
          `<p>Metrics change behavior only when somebody looks at them at a fixed time and leaves with an owner and a date. Three meetings are enough, and each has its own distance from the details:</p>
<table>
<tr><th>Cadence</th><th>Who, how long</th><th>Agenda</th></tr>
<tr><td>Weekly ops review</td><td>platform + on-call, 30 min</td><td>SLO burn per tier-1 service; incidents and their action items; top 3 toil sources; cost anomalies over 10% week over week</td></tr>
<tr><td>Monthly service review</td><td>platform + team leads, 45 min</td><td>scorecard movement; unit cost trend per service; capacity headroom vs forecast; the 2-3 services furthest from Silver</td></tr>
<tr><td>Quarterly business review</td><td>platform + engineering leadership + finance, 60 min</td><td>unit economics trend vs plan; adoption and survey results; DORA trend; what we stop, start, continue; next quarter's bets</td></tr>
</table>
<p>The weekly one decides whether the habit survives, so make it cheap: one dashboard, one row per tier-1 service. A meeting then sounds like this. Look for the row that needs attention, and at what the team wrote under it:</p>
<pre>Weekly ops review, 2026-12-07
service        SLO 28d   budget left   p99     cost/1k req   toil hrs
checkout-api   99.93%    30%           310 ms  $0.034        2
payments       99.97%    40%           180 ms  $0.051        0
search         99.71%    -190%  !!     820 ms  $0.012        11  !!
Actions: search -&gt; freeze feature deploys until budget &gt; 0 (owner: search lead, 12-14)
         search toil -&gt; automate index rebuild (owner: platform, 12-21)</pre>
<p>Search has spent its whole error budget and almost twice as much again, and it also costs 11 hours of toil. The meeting ends with two actions, each with an owner and a date. Do the same for every red cell, or write an explicit "accepted, because...".</p>
<blockquote>💡 Real world: write the quarterly numbers in a short memo before the meeting, and use the meeting for decisions. A platform team that shows "cost per 1k requests fell from $0.049 to $0.035 while traffic doubled" has a strong case for its next hire. A wall of Grafana panels isn't a case.</blockquote>
<p>That sentence is also the answer to the slide from the beginning. The bill went up, the price of a unit went down, the SLOs held, and more teams chose the platform. Start small: draw the tree on one page this week and compute one unit cost. When you want to turn these numbers into next quarter's work, continue to <a href="#/lesson/plan-infra-roadmap">planning an infrastructure roadmap</a>.</p>`,
          `<p>מדדים משנים התנהגות רק כשמישהו מסתכל עליהם בזמן קבוע ויוצא עם owner ותאריך. שלוש ישיבות מספיקות, וכל אחת מסתכלת ממרחק אחר:</p>
<table>
<tr><th>קצב</th><th>מי, כמה זמן</th><th>סדר יום</th></tr>
<tr><td>Ops review שבועי</td><td>פלטפורמה ו-on-call, 30 דקות</td><td>שריפת SLO לכל שירות tier-1; תקלות וה-action items שלהן; 3 מקורות ה-toil הגדולים; חריגות עלות של יותר מ-10% שבוע מול שבוע</td></tr>
<tr><td>Review חודשי לשירותים</td><td>פלטפורמה וראשי צוותים, 45 דקות</td><td>תזוזה ב-scorecard; מגמת עלות היחידה לכל שירות; headroom של capacity מול התחזית; 2 עד 3 השירותים הכי רחוקים מ-Silver</td></tr>
<tr><td>Business review רבעוני</td><td>פלטפורמה, הנהלת הנדסה וכספים, 60 דקות</td><td>מגמת unit economics מול התוכנית; אימוץ ותוצאות הסקר; מגמת DORA; מה מפסיקים, מתחילים, ממשיכים; ההימורים של הרבעון הבא</td></tr>
</table>
<p>הישיבה השבועית קובעת אם ההרגל ישרוד, אז עשה אותה זולה: dashboard אחד, שורה לכל שירות tier-1. סיכום של ישיבה כזאת נראה כך. חפש את השורה שדורשת תשומת לב, ומה הצוות כתב מתחתיה:</p>
<pre>Weekly ops review, 2026-12-07
service        SLO 28d   budget left   p99     cost/1k req   toil hrs
checkout-api   99.93%    30%           310 ms  $0.034        2
payments       99.97%    40%           180 ms  $0.051        0
search         99.71%    -190%  !!     820 ms  $0.012        11  !!
Actions: search -&gt; freeze feature deploys until budget &gt; 0 (owner: search lead, 12-14)
         search toil -&gt; automate index rebuild (owner: platform, 12-21)</pre>
<p>השירות search שרף את כל ה-error budget שלו ועוד כמעט פי שניים, והוא עולה גם 11 שעות של toil. הישיבה נגמרת בשתי פעולות, לכל אחת owner ותאריך. עשה את זה לכל תא אדום, או כתוב במפורש "מקובל, כי...".</p>
<blockquote>💡 מהשטח: כתוב את המספרים הרבעוניים במזכר קצר לפני הישיבה, והקדש את הישיבה להחלטות. לצוות פלטפורמה שמראה "העלות ל-1,000 בקשות ירדה מ-$0.049 ל-$0.035 בזמן שה-traffic הוכפל" יש טיעון חזק לתקן הבא. קיר של פאנלים ב-Grafana הוא לא טיעון.</blockquote>
<p>המשפט הזה הוא גם התשובה לשקף מההתחלה. החשבון עלה, המחיר ליחידה ירד, ה-SLO-ים נשמרו, ויותר צוותים בחרו בפלטפורמה. התחל בקטן: צייר השבוע את העץ בעמוד אחד וחשב עלות יחידה אחת. כשתרצה להפוך את המספרים לעבודה של הרבעון הבא, המשך <a href="#/lesson/plan-infra-roadmap">לשיעור על תכנון roadmap לתשתית</a>.</p>`
        )
      }
    ],
    diagram:
`              [ Business outcome ]  conversion, revenue/hour
                       |
        +--------------+--------------+
        |                             |
 [ SLO checkout-api ]          [ SLO payments ]       <- service level
        |                             |
  latency/traffic/errors/saturation  (RED, golden signals)
        |
  CPU throttling, mem/limit, DB pool, queue lag (USE)   <- resource level
        |
  cost per 1k req = cost / (requests/1000)              <- unit economics
  counter-metric next to every target                   <- anti-Goodhart`,
    handsOn: [
      { cmd: "curl -sG http://localhost:9090/api/v1/query --data-urlencode 'query=sum(rate(container_cpu_usage_seconds_total{container!=\"\"}[5m])) / sum(kube_pod_container_resource_requests{resource=\"cpu\"})' | jq '.data.result[0].value[1]'", what: T("Measure your cluster's CPU usage/requests ratio through the Prometheus HTTP API (port-forward Prometheus to 9090 first). Below 0.4 means you are paying for reserved, idle CPU.", "מודדים את היחס usage/requests של ה-CPU ב-cluster דרך ה-HTTP API של Prometheus (קודם עושים port-forward ל-Prometheus על 9090). מתחת ל-0.4 אומר שאתה משלם על CPU שמוזמן ויושב בטל.") },
      { cmd: "kubectl top pods -A --sort-by=cpu | head -20", what: T("See the biggest CPU consumers right now, then compare with their requests (kubectl get pod -o yaml) to find the worst over-requesters.", "רואים מי הצרכנים הכי גדולים של CPU עכשיו, ואז משווים ל-requests שלהם (kubectl get pod -o yaml) כדי למצוא את מי שמבקש הכי הרבה מעבר לצורך.") },
      { cmd: "curl -sG http://localhost:9090/api/v1/query --data-urlencode 'query=topk(5, sum by (namespace) (rate(container_cpu_cfs_throttled_periods_total{container!=\"\"}[5m])) / sum by (namespace) (rate(container_cpu_cfs_periods_total{container!=\"\"}[5m])))' | jq -r '.data.result[] | \"\\(.metric.namespace) \\(.value[1])\"'", what: T("The counter-metric: the five namespaces with the highest CPU throttling ratio. Check it before you celebrate an efficiency gain.", "ה-counter-metric: חמשת ה-namespaces עם יחס ה-CPU throttling הכי גבוה. תבדוק אותו לפני שאתה חוגג שיפור ביעילות.") },
      { cmd: "echo 'scale=4; 42000 / (1200000000 / 1000)' | bc", what: T("Unit economics on the back of an envelope: monthly cost divided by thousands of requests gives cost per 1k requests ($0.035 here). Track it monthly next to traffic.", "Unit economics על גב המעטפה: עלות חודשית חלקי אלפי בקשות נותנת עלות ל-1,000 בקשות ($0.035 כאן). עוקבים אחריה כל חודש ליד ה-traffic.") }
    ],
    mnemonic: T(
      "Tree, Unit, Basket, Counter, Ritual: hang every metric on the tree, divide cost by a unit, measure the team with a basket, pair every target with a counter, and look at it on a ritual.",
      "עץ, יחידה, סל, נגד, טקס: תולים כל מדד על העץ, מחלקים עלות ביחידה, מודדים צוות עם סל, מצמידים לכל יעד counter, ומסתכלים בטקס קבוע."
    ),
    pitfalls: [
      T("Reporting total cloud cost without a unit. A 20% bill increase during 40% traffic growth is an efficiency win that looks like a failure.", "לדווח עלות ענן כוללת בלי יחידה. עלייה של 20% בחשבון בזמן צמיחה של 40% ב-traffic היא שיפור ביעילות שנראה כמו כישלון."),
      T("Measuring utilization from node CPU only. Kubernetes nodes look full on requests while real usage is 30%; you need both usage/requests and requests/allocatable.", "למדוד ניצולת רק לפי CPU של ה-node. ב-Kubernetes ה-nodes נראים מלאים לפי requests בזמן שהשימוש האמיתי הוא 30%; צריך גם usage/requests וגם requests/allocatable."),
      T("Setting a target with no counter-metric. Efficiency targets without a throttling or latency guard end with squeezed Pods and a slower product.", "לקבוע יעד בלי counter-metric. יעדי יעילות בלי שמירה על throttling או latency נגמרים ב-Pod-ים חנוקים ומוצר איטי יותר."),
      T("Turning DORA or scorecards into individual rankings. People optimise the number, not the system, and you lose the honest data you built the system for.", "להפוך את DORA או את ה-scorecards לדירוג אישי. אנשים מייעלים את המספר, לא את המערכת, ואתה מאבד את הנתונים הכנים שבשבילם בנית את כל זה.")
    ],
    interview: [
      {
        q: T("Your VP asks: 'How do we know the platform team is worth its cost?' What do you show?", "ה-VP שואל: 'איך נדע שצוות הפלטפורמה שווה את העלות שלו?' מה אתה מראה?"),
        a: T("A small basket tied to business outcomes: unit cost trend (cost per 1k requests fell from X to Y while traffic grew), SLO attainment of tier-1 services, voluntary adoption of the golden path, time to first deploy for new services, toil hours trend, and the developer survey. DORA trend per team as one input. Each with its counter-metric, so the story can't be gamed. I would show the trend over 3-4 quarters, not a snapshot.", "סל קטן שקשור לתוצאות עסקיות: מגמת עלות היחידה (עלות ל-1,000 בקשות ירדה מ-X ל-Y בזמן שה-traffic גדל), עמידה ב-SLO של שירותי tier-1, אימוץ מרצון של ה-golden path, זמן עד deploy ראשון לשירותים חדשים, מגמת שעות toil, וסקר המפתחים. מגמת DORA לכל צוות כקלט אחד. לכל אחד ה-counter-metric שלו, כך שאי אפשר לשחק בסיפור. הייתי מראה מגמה על פני 3 עד 4 רבעונים, לא תמונת מצב.")
      },
      {
        q: T("Utilization is 30% and finance wants 70%. How do you get there safely?", "הניצולת היא 30% והכספים רוצים 70%. איך מגיעים לשם בבטחה?"),
        a: T("First split the number: usage/requests (over-requesting) vs requests/allocatable (bin-packing). Right-size requests from p95 usage per container over a few weeks (VPA in recommendation mode helps), then let the autoscaler remove nodes. Set the target as 'usage/requests ≥ 0.6 while CPU throttling < 5% and p99 latency within SLO', roll out per namespace, and keep N+1 zone headroom out of the efficiency math. 70% cluster-wide is often unrealistic once you reserve failover capacity.", "קודם מפרקים את המספר: usage/requests (בקשה מעבר לצורך) מול requests/allocatable (bin-packing). עושים right-sizing ל-requests לפי p95 של שימוש לכל container על פני כמה שבועות (VPA במצב המלצה עוזר), ואז נותנים ל-autoscaler להוריד nodes. קובעים את היעד כ-'usage/requests ≥ 0.6 בתנאי ש-CPU throttling מתחת ל-5% ו-p99 בתוך ה-SLO', מגלגלים לפי namespace, ומוציאים את ה-headroom של N+1 zones מחישוב היעילות. 70% על כל ה-cluster הוא לרוב לא מציאותי ברגע ששומרים capacity ל-failover.")
      }
    ],
    quiz: [
      {
        q: T("The bill grew 15% this quarter and requests grew 35%. What happened to cost per 1k requests?", "החשבון גדל ב-15% ברבעון והבקשות גדלו ב-35%. מה קרה לעלות ל-1,000 בקשות?"),
        options: [T("It rose about 15%", "עלתה בערך ב-15%"), T("It fell about 15%", "ירדה בערך ב-15%"), T("It stayed the same", "נשארה אותו דבר"), T("Can't tell without the node count", "אי אפשר לדעת בלי מספר ה-nodes")],
        answer: 1,
        explain: T("1.15 / 1.35 ≈ 0.85, so the unit cost fell about 15%. That is why total cost alone is misleading.", "1.15 חלקי 1.35 ≈ 0.85, כלומר עלות היחידה ירדה בערך ב-15%. בגלל זה עלות כוללת לבד מטעה.")
      },
      {
        q: T("requests/allocatable is 0.75 but usage/requests is 0.28. What is the main problem?", "requests/allocatable הוא 0.75 אבל usage/requests הוא 0.28. מה הבעיה המרכזית?"),
        options: [T("Nodes are too small", "ה-nodes קטנים מדי"), T("The scheduler is broken", "ה-scheduler שבור"), T("Pods request far more CPU than they use", "ה-Pod-ים מבקשים הרבה יותר CPU ממה שהם צורכים"), T("Too many DaemonSets", "יותר מדי DaemonSets")],
        answer: 2,
        explain: T("The nodes are well packed by requests, but Pods burn only 28% of what they reserved. Right-size requests; the scheduler and autoscaler then free nodes.", "ה-nodes ארוזים היטב לפי requests, אבל ה-Pod-ים שורפים רק 28% ממה שהזמינו. עושים right-sizing ל-requests, ואז ה-scheduler וה-autoscaler משחררים nodes.")
      },
      {
        q: T("Which counter-metric best guards a target of 'CPU usage/requests ≥ 0.6'?", "איזה counter-metric הכי טוב שומר על יעד של 'CPU usage/requests ≥ 0.6'?"),
        options: [T("Deployment frequency", "Deployment frequency"), T("Number of namespaces", "מספר ה-namespaces"), T("Cost per GB stored", "עלות ל-GB שנשמר"), T("CPU throttling ratio and p99 latency", "יחס CPU throttling ו-latency של p99")],
        answer: 3,
        explain: T("The way to game the efficiency target is to squeeze requests and limits; throttling and p99 latency get worse exactly when that happens.", "הדרך לשחק ביעד היעילות היא ללחוץ את ה-requests וה-limits; throttling ו-p99 מחמירים בדיוק כשזה קורה.")
      },
      {
        q: T("Why is voluntary adoption a stronger platform metric than mandated adoption?", "למה אימוץ מרצון הוא מדד פלטפורמה חזק יותר מאימוץ בכפייה?"),
        options: [T("Mandated adoption is 100% by definition and says nothing about whether the platform helps", "אימוץ בכפייה הוא 100% מעצם הגדרתו ולא אומר כלום על האם הפלטפורמה עוזרת"), T("Voluntary adoption is easier to measure", "קל יותר למדוד אימוץ מרצון"), T("Mandated adoption breaks DORA", "אימוץ בכפייה שובר את DORA"), T("It isn't; they are equal", "הוא לא; הם שווים")],
        answer: 0,
        explain: T("When teams choose the golden path, adoption reflects value. When they are forced, you need the survey and time-to-first-deploy to learn anything.", "כשצוותים בוחרים ב-golden path, האימוץ משקף ערך. כשמכריחים אותם, צריך את הסקר ואת הזמן עד deploy ראשון כדי ללמוד משהו.")
      }
    ],
    related: ["obs-golden-signals", "rel-sli-slo-sla", "obs-slo-as-code", "dora-metrics", "cloud-finops", "rel-measure-resource-needs", "staff-platform-engineering", "obs-metrics"]
  });
})();

(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 2. plan-infra-roadmap
  INFRA.lessons.push({
    id: "plan-infra-roadmap",
    track: "principal",
    order: 187,
    icon: "🧭",
    level: 3,
    minutes: 17,
    title: T("Planning infrastructure in practice: from intake to a quarterly roadmap", "תכנון תשתית בפועל: מקליטת דרישות ועד roadmap רבעוני"),
    tldr: T(
      "The architecture is the easy part; the process decides whether it ships. Take requirements through an intake form, assess the current state with numbers, forecast capacity from a growth curve plus headroom, decide build vs buy vs managed in writing (RFC, then ADR), cut the work into milestones with measurable exit criteria, keep a risk register and a cost model, and publish a quarterly roadmap that says clearly what is not happening and why.",
      "הארכיטקטורה היא החלק הקל; התהליך קובע אם זה יגיע לפרודקשן. מעבירים דרישות דרך טופס intake, מעריכים את המצב הקיים עם מספרים, חוזים capacity מתוך עקומת צמיחה ועוד headroom, מחליטים build, buy או managed בכתב (RFC ואחריו ADR), חותכים את העבודה ל-milestones עם תנאי יציאה מדידים, מחזיקים risk register ומודל עלויות, ומפרסמים roadmap רבעוני שאומר במפורש מה לא קורה ולמה."
    ),
    intro: T(
      `<p>Your manager stops by your desk: "We need Kubernetes, in two regions. Can you put a plan together by next week?" You already have the diagram in your head. Two regions, two clusters, a load balancer in front. You could draw it this evening.</p>
<p>Then the questions start. Why two regions, and by when? What will it cost, and what stops while you build it? Who will answer at night when a cluster fails? The diagram answers none of them, and plans rarely fail because of the diagram.</p>
<p>In this lesson we'll take this one request through the whole process: from a clear problem, through a forecast and written decisions, to a quarterly roadmap that people can commit to. At the end you'll see the finished plan on one page, and you can copy its shape for your own.</p>`,
      `<p>המנהלת שלך עוצרת ליד השולחן: "אנחנו צריכים Kubernetes, בשני regions. תוכל להכין תוכנית עד שבוע הבא?" התרשים כבר נמצא לך בראש. שני regions, שני clusters, load balancer מלפנים. אפשר לצייר אותו עוד הערב.</p>
<p>ואז מתחילות השאלות. למה שני regions, ועד מתי? כמה זה יעלה, ומה נעצר בזמן שבונים? מי עונה בלילה כש-cluster נופל? התרשים לא עונה על אף אחת מהן, ותוכניות נכשלות רק לעתים רחוקות בגלל התרשים.</p>
<p>בשיעור הזה ניקח את הבקשה הזאת דרך כל התהליך: מבעיה ברורה, דרך תחזית והחלטות כתובות, ועד roadmap רבעוני שאנשים יכולים להתחייב אליו. בסוף תראה את התוכנית הגמורה בעמוד אחד, ותוכל להעתיק את הצורה שלה לתוכנית שלך.</p>`
    ),
    analogy: T(
      "Planning infrastructure is like renovating a house you still live in. The architect's drawing (the blueprint) is one evening of work. The real plan is everything around it: what the family actually needs, what the walls are made of today, how many people will live there in three years, which work you hire out, which room is done first so you can still cook, what could go wrong with the plumbing, the budget, and the honest answer to 'can we also add a pool?': not this year.",
      "תכנון תשתית דומה לשיפוץ של בית שאתה עדיין גר בו. השרטוט של האדריכל (ה-blueprint) הוא ערב אחד של עבודה. התוכנית האמיתית היא כל מה שמסביב: מה המשפחה באמת צריכה, ממה הקירות עשויים היום, כמה אנשים יגורו שם בעוד שלוש שנים, איזו עבודה נותנים לקבלן, איזה חדר נגמר ראשון כדי שעדיין יהיה איפה לבשל, מה יכול להשתבש עם האינסטלציה, התקציב, והתשובה הכנה לשאלה 'אפשר גם בריכה?': לא השנה."
    ),
    sections: [
      {
        h: T("\"We need Kubernetes\" is not a requirement", "\"אנחנו צריכים Kubernetes\" זו לא דרישה"),
        body: T(
          `<p>A different lesson, <a href="#/lesson/plan-product-infra-blueprint">planning a product's infrastructure end to end</a>, teaches <strong>which</strong> decisions to make: cloud, network, compute, data. This one is about the <strong>process</strong> that carries them from a vague request to a commitment. This is the whole route, and we'll walk it in order:</p>
<pre>intake -&gt; current state -&gt; capacity forecast -&gt; options (build/buy/managed)
   -&gt; RFC (debate) -&gt; ADR (decision) -&gt; milestones + exit criteria
   -&gt; risk register + cost model -&gt; quarterly roadmap -&gt; review every quarter</pre>
<p>The first stop is <strong>intake</strong>. "We need Kubernetes" is a solution, and nobody has said what the problem is. A form of one page makes the requester say it. Look at the first line, and at the second to last:</p>
<pre>INFRA INTAKE
Problem (not solution):  deploys take 2 days, one region, no DR
Who is affected:         12 product teams, ~140 engineers
Business driver/date:    EU enterprise customers need EU data residency by Q3
Non-functional:          99.95% for checkout; RPO 5 min / RTO 30 min; p99 &lt; 300 ms
Scale today / in 18 mo:  2,000 peak RPS / ? (forecast below)
Constraints:             Azure enterprise agreement; SOC 2; team of 5 platform engineers
Budget envelope:         +$25k/month infra, 1 extra hire
Out of scope:            data warehouse, ML platform
Decision owner:          VP Engineering</pre>
<p>Now there's something to plan. The problem is slow deploys, one region and no disaster recovery, and the date comes from customers who need their data in the EU. Kubernetes isn't mentioned at all, and it still has to prove that it's the right answer. RPO is how much data you may lose, and RTO is how long the recovery may take.</p>
<p>Go over new forms once a week. Accept each one into planning, merge it with an existing item, or decline it with a reason. A form without a business driver or a decision owner goes back to the requester.</p>
<blockquote>💡 Real world: the "out of scope" line saves more time than any other. Writing "ML platform: not in this plan" in week one prevents three months of scope creep.</blockquote>
<p>One line of the form still has a question mark: the scale in 18 months. How do you fill it in without guessing?</p>`,
          `<p>שיעור אחר, <a href="#/lesson/plan-product-infra-blueprint">תכנון התשתית של מוצר מקצה לקצה</a>, מלמד <strong>אילו</strong> החלטות לקבל: ענן, רשת, compute ו-data. השיעור הזה עוסק ב<strong>תהליך</strong> שמוביל אותן מבקשה מעורפלת ועד להתחייבות. זה כל המסלול, ונעבור עליו לפי הסדר:</p>
<pre>intake -&gt; current state -&gt; capacity forecast -&gt; options (build/buy/managed)
   -&gt; RFC (debate) -&gt; ADR (decision) -&gt; milestones + exit criteria
   -&gt; risk register + cost model -&gt; quarterly roadmap -&gt; review every quarter</pre>
<p>התחנה הראשונה היא <strong>intake</strong>. "אנחנו צריכים Kubernetes" זה פתרון, ואף אחד לא אמר מה הבעיה. טופס של עמוד אחד גורם למבקש להגיד אותה. הסתכל על השורה הראשונה, ועל השורה שלפני האחרונה:</p>
<pre>INFRA INTAKE
Problem (not solution):  deploys take 2 days, one region, no DR
Who is affected:         12 product teams, ~140 engineers
Business driver/date:    EU enterprise customers need EU data residency by Q3
Non-functional:          99.95% for checkout; RPO 5 min / RTO 30 min; p99 &lt; 300 ms
Scale today / in 18 mo:  2,000 peak RPS / ? (forecast below)
Constraints:             Azure enterprise agreement; SOC 2; team of 5 platform engineers
Budget envelope:         +$25k/month infra, 1 extra hire
Out of scope:            data warehouse, ML platform
Decision owner:          VP Engineering</pre>
<p>עכשיו יש מה לתכנן. הבעיה היא deploys איטיים, region אחד ואין התאוששות מאסון, והתאריך מגיע מלקוחות שצריכים שה-data שלהם יישב באיחוד האירופי. Kubernetes בכלל לא מוזכר, והוא עוד צריך להוכיח שהוא התשובה הנכונה. RPO הוא כמה data מותר לאבד, ו-RTO הוא כמה זמן ההתאוששות יכולה לקחת.</p>
<p>עבור על טפסים חדשים פעם בשבוע. קבל כל אחד לתכנון, מזג אותו עם פריט קיים, או דחה אותו עם סיבה. טופס בלי מניע עסקי או בלי בעל החלטה חוזר למבקש.</p>
<blockquote>💡 מהשטח: השורה "מחוץ ל-scope" חוסכת יותר זמן מכל שורה אחרת. לכתוב "ML platform: לא בתוכנית הזו" בשבוע הראשון מונע שלושה חודשים של scope creep.</blockquote>
<p>בשורה אחת בטופס נשאר סימן שאלה: ה-scale בעוד 18 חודשים. איך ממלאים אותה בלי לנחש?</p>`
        )
      },
      {
        h: T("How much will we need? A forecast you can defend", "כמה נצטרך? תחזית שאפשר להגן עליה"),
        body: T(
          `<p>First write down where you are. The <strong>current state</strong> is a table with one row per component: what runs, where, who owns it, peak load, saturation at peak, monthly cost and known pain. Take the numbers from the monitoring and the bill, not from memory.</p>
<p>Then choose a growth model that fits the business. A mature product often grows <strong>linearly</strong>, by the same number of requests every month. A growing one is <strong>compound</strong>: it grows by a percentage, so each month adds more than the last. Compare the first two results, and then see how the chosen one becomes a number of pods:</p>
<pre>today peak: 2,000 RPS
linear  +150/month : 2,000 + 12 x 150       = 3,800 RPS
compound +8%/month : 2,000 x 1.08^12 (2.52) = 5,040 RPS   &lt;- plan for this one, re-check quarterly

sizing per region (2 regions, active-active, each must survive the other failing):
  one pod measured at 400 RPS at 60% CPU (the headroom target)
  pods per region = 5,040 / 400 = 12.6 -&gt; 13, +1 for rolling deploys/AZ loss = 14
  normal day: each region carries ~2,520 RPS on 14 pods (~27% CPU); failover: ~54%</pre>
<p>From the same starting point, the two models end 1,240 RPS apart. The second half translates traffic into machines. One pod handles 400 RPS at 60% CPU, and each region must carry everything if the other one fails, so each needs 14 pods. On a normal day they look almost idle, at about 27%. That isn't waste, it's the price of surviving the loss of a region.</p>
<p>Write the assumptions next to the numbers: "8% monthly growth from the sales plan; one pod = 400 RPS from the load test of 2026-10". Then people can challenge the forecast and update it. How to measure one pod is in <a href="#/lesson/rel-measure-resource-needs">measuring what a service needs</a>, and why 60% and not 90% is in <a href="#/lesson/rel-capacity-planning">capacity planning</a>.</p>
<blockquote>⚠️ Production tip: put <strong>lead times</strong> in the forecast. Quota increases for large VM families or GPUs can take days to weeks, reserved capacity and savings plans are yearly commitments, and a second region needs network and compliance approvals. A forecast that ignores lead time finds the limit on the day you need it.</blockquote>
<p>Now we know how big the system should be. Who will run each part of it, us or the cloud provider?</p>`,
          `<p>קודם כותבים איפה נמצאים היום. ה<strong>מצב הקיים</strong> הוא טבלה עם שורה לכל רכיב: מה רץ, איפה, מי ה-owner, העומס בשיא, ה-saturation בשיא, העלות החודשית והכאבים הידועים. את המספרים לוקחים מה-monitoring ומהחשבון, לא מהזיכרון.</p>
<p>אחר כך בוחרים מודל צמיחה שמתאים לעסק. מוצר בוגר גדל הרבה פעמים באופן <strong>ליניארי</strong>, באותו מספר בקשות בכל חודש. מוצר בצמיחה גדל באופן <strong>מצטבר</strong>: באחוזים, כך שכל חודש מוסיף יותר מהקודם. השווה בין שתי התוצאות הראשונות, ואז ראה איך זו שנבחרה הופכת למספר של Pod-ים:</p>
<pre>today peak: 2,000 RPS
linear  +150/month : 2,000 + 12 x 150       = 3,800 RPS
compound +8%/month : 2,000 x 1.08^12 (2.52) = 5,040 RPS   &lt;- plan for this one, re-check quarterly

sizing per region (2 regions, active-active, each must survive the other failing):
  one pod measured at 400 RPS at 60% CPU (the headroom target)
  pods per region = 5,040 / 400 = 12.6 -&gt; 13, +1 for rolling deploys/AZ loss = 14
  normal day: each region carries ~2,520 RPS on 14 pods (~27% CPU); failover: ~54%</pre>
<p>מאותה נקודת התחלה, שני המודלים מסתיימים בהפרש של 1,240 RPS. החצי השני מתרגם תעבורה למכונות. Pod אחד מטפל ב-400 RPS על 60% CPU, וכל region חייב לשאת הכול אם השני נופל, ולכן כל אחד צריך 14 Pod-ים. ביום רגיל הם נראים כמעט לא עסוקים, על 27% בערך. זה לא בזבוז, זה המחיר של לשרוד אובדן של region.</p>
<p>כתוב את ההנחות ליד המספרים: "צמיחה של 8% בחודש מתוכנית המכירות; Pod אחד = 400 RPS מבדיקת העומס של 2026-10". ככה אנשים יכולים לערער על התחזית ולעדכן אותה. איך מודדים Pod אחד לומדים <a href="#/lesson/rel-measure-resource-needs">בשיעור על מדידת הצרכים של שירות</a>, ולמה 60% ולא 90% <a href="#/lesson/rel-capacity-planning">בשיעור על capacity planning</a>.</p>
<blockquote>⚠️ טיפ לפרודקשן: הכנס <strong>זמני המתנה</strong> לתחזית. הגדלת quota למשפחות VM גדולות או ל-GPU יכולה לקחת ימים עד שבועות, reserved capacity ו-savings plans הם התחייבויות שנתיות, ו-region שני צריך אישורי רשת ו-compliance. תחזית שמתעלמת מזמני המתנה פוגשת את הגבול ביום שבו אתה צריך אותו.</blockquote>
<p>עכשיו ברור כמה גדולה המערכת צריכה להיות. מי יפעיל כל חלק ממנה, אנחנו או ספק הענן?</p>`
        )
      },
      {
        h: T("Build it, buy it, or let somebody run it for you", "לבנות, לקנות, או לתת למישהו להפעיל בשבילך"),
        body: T(
          `<p>For every big component, write down three options and compare them by the same criteria. The cost that's forgotten most often is <strong>people</strong>. Running a stateful system yourself takes a real share of an engineer, every year. Here is the comparison for event streaming; read the first two rows together:</p>
<table>
<tr><th>Event streaming, 3 options</th><th>Build: Kafka on K8s (Strimzi)</th><th>Managed: Event Hubs (Kafka API)</th><th>Buy: Confluent Cloud</th></tr>
<tr><td>Infra cost / month (illustrative)</td><td>$3,500</td><td>$4,200</td><td>$6,800</td></tr>
<tr><td>People to operate</td><td>~0.5-1 FTE (upgrades, rebalancing, on-call)</td><td>~0.1 FTE</td><td>~0.1 FTE</td></tr>
<tr><td>Feature fit</td><td>full Kafka</td><td>Kafka protocol, some features differ (check what your clients use)</td><td>full Kafka + connectors</td></tr>
<tr><td>Lock-in / exit cost</td><td>low</td><td>medium</td><td>medium</td></tr>
<tr><td>Fits team skills</td><td>no Kafka operators today</td><td>yes</td><td>yes</td></tr>
</table>
<p>By the first row alone, building looks cheapest. Now add the people. (An FTE is one full-time employee.) One engineer, with all the costs around a salary, often costs more per month than the whole managed bill, so "build" usually loses. The exceptions are a system that is your core business, or a really huge scale. The prices here are only an illustration; get real quotes.</p>
<p>The next step is to write the decision down, in two documents with different jobs. An <strong>RFC</strong> is the debate: context, options, trade-offs, open questions, and a date for the decision. The teams who will live with the result review it. An <strong>ADR</strong> is the frozen outcome, on one page: what we decided, why, what follows from it, and the <em>trigger to revisit</em> it, such as "if throughput passes 200 MB/s, or the Kafka feature we need is still missing in Q4". More about both in <a href="#/lesson/staff-design-docs">design docs, RFCs and ADRs</a>.</p>
<blockquote>💡 Real world: a good rule is "an RFC if the decision is expensive to reverse or crosses teams, and an ADR in every case". Cheap, reversible choices (which log shipper) don't need an RFC. A line in the ADR log is enough.</blockquote>
<p>The decisions are made. A year of work lies ahead, and it has to be cut into pieces that can be finished.</p>`,
          `<p>לכל רכיב גדול, כתוב שלוש אופציות והשווה אותן לפי אותם קריטריונים. העלות ששוכחים הכי הרבה היא <strong>אנשים</strong>. להפעיל בעצמך מערכת stateful לוקח חלק אמיתי ממהנדס, בכל שנה. הנה ההשוואה ל-event streaming; קרא את שתי השורות הראשונות יחד:</p>
<table>
<tr><th>Event streaming, שלוש אופציות</th><th>Build: Kafka על K8s (Strimzi)</th><th>Managed: Event Hubs (Kafka API)</th><th>Buy: Confluent Cloud</th></tr>
<tr><td>עלות תשתית לחודש (להמחשה)</td><td>$3,500</td><td>$4,200</td><td>$6,800</td></tr>
<tr><td>אנשים לתפעול</td><td>בערך 0.5 עד 1 FTE (שדרוגים, rebalancing, on-call)</td><td>בערך 0.1 FTE</td><td>בערך 0.1 FTE</td></tr>
<tr><td>התאמת יכולות</td><td>Kafka מלא</td><td>פרוטוקול Kafka, חלק מהיכולות שונות (בדוק במה ה-clients שלך משתמשים)</td><td>Kafka מלא ועוד connectors</td></tr>
<tr><td>Lock-in ועלות יציאה</td><td>נמוכה</td><td>בינונית</td><td>בינונית</td></tr>
<tr><td>מתאים לכישורי הצוות</td><td>אין היום מי שמתפעל Kafka</td><td>כן</td><td>כן</td></tr>
</table>
<p>לפי השורה הראשונה לבדה, לבנות נראה הכי זול. עכשיו הוסף את האנשים. (FTE הוא עובד אחד במשרה מלאה.) מהנדס אחד, עם כל העלויות שמסביב למשכורת, עולה הרבה פעמים יותר בחודש מכל החשבון של ה-managed, ולכן "build" בדרך כלל מפסיד. היוצאים מהכלל הם מערכת שהיא ליבת העסק שלך, או scale באמת עצום. המחירים כאן הם רק להמחשה; הבא הצעות מחיר אמיתיות.</p>
<p>הצעד הבא הוא לכתוב את ההחלטה, בשני מסמכים עם תפקידים שונים. <strong>RFC</strong> הוא הדיון: הקשר, אופציות, trade-offs, שאלות פתוחות ותאריך להחלטה. הצוותים שיחיו עם התוצאה עושים לו review. <strong>ADR</strong> הוא התוצאה המוקפאת, בעמוד אחד: מה החלטנו, למה, מה נובע מזה, ומה ה-<em>trigger לבחינה מחדש</em>, למשל "אם ה-throughput עובר 200 MB/s, או אם היכולת של Kafka שאנחנו צריכים עדיין חסרה ברבעון הרביעי". עוד על שניהם <a href="#/lesson/staff-design-docs">בשיעור על design docs, RFCs ו-ADRs</a>.</p>
<blockquote>💡 מהשטח: כלל טוב הוא "RFC אם יקר לבטל את ההחלטה או שהיא חוצה צוותים, ו-ADR בכל מקרה". בחירות זולות והפיכות (איזה כלי לשליחת לוגים) לא צריכות RFC. מספיקה שורה ב-ADR log.</blockquote>
<p>ההחלטות התקבלו. לפנינו עבודה של שנה, וצריך לחתוך אותה לחלקים שאפשר לסיים.</p>`
        )
      },
      {
        h: T("When is a milestone really done, and what could go wrong?", "מתי milestone באמת גמור, ומה יכול להשתבש?"),
        body: T(
          `<p>"Set up monitoring" is never finished, because nobody can say when it's done. A milestone needs <strong>exit criteria</strong>: conditions that you can measure and answer with yes or no. Each milestone should also deliver something useful by itself, so the plan is worth something even if it's cut in half. For each row, ask how you'd check the right column:</p>
<table>
<tr><th>Milestone</th><th>Delivers</th><th>Exit criteria (all measurable)</th></tr>
<tr><td>M0 Foundations</td><td>landing zone, network, IaC pipeline</td><td>both regions' VNets and clusters created only from the pipeline; policy blocks public IPs; drift check green 7 days</td></tr>
<tr><td>M1 First tenant</td><td>one low-risk service on K8s in region A</td><td>runs 14 days within SLO; deploy &lt; 15 min from merge; runbook and alerts reviewed</td></tr>
<tr><td>M2 Golden path</td><td>template repo, chart, pipeline, dashboards</td><td>a new team goes from repo to prod in &lt; 1 day without platform help (tested with 2 teams)</td></tr>
<tr><td>M3 Region B + failover</td><td>active-active for tier-1</td><td>DR drill: region A drained, measured RTO &lt; 30 min, no data loss beyond RPO 5 min</td></tr>
<tr><td>M4 Migration wave</td><td>remaining services moved, old VMs off</td><td>80% of traffic on K8s; legacy cost down by $18k/month; old runbooks archived</td></tr>
</table>
<p>M3 is the clearest example. It doesn't say "failover works". It says that you empty region A and look at a stopwatch.</p>
<p>Next to the milestones keep a <strong>risk register</strong>, a table of what could go wrong, reviewed every two weeks. A risk without an owner and a trigger is just a worry. The last column is what makes the table useful, because it says in advance when to act:</p>
<pre>ID  Risk                                   L  I  Owner      Mitigation                            Trigger to act
R1  Cross-region DB replication lag &gt; RPO   M  H  data lead  load-test replication in M1; alert;   lag p99 &gt; 60 s in test
                                                             fallback: single-writer region
R2  Team has no K8s on-call experience     H  M  EM         2 game days before M1; shadow on-call  first sev-2 in M1
R3  VM quota in region B                   M  H  platform   request now (lead time); alt SKU list  not approved by M2 start
R4  Inter-region egress underestimated     M  M  finops     model 3 traffic scenarios; tag flows   bill &gt; model by 20%
(L = likelihood, I = impact)</pre>
<p>R1 is the dangerous one. The whole design depends on copying the database between regions fast enough, and nobody has proven yet that it's possible. Notice that the load test is planned for M1.</p>
<blockquote>⚠️ Production tip: put the scariest risk in the earliest milestone you can. If cross-region replication may not meet the RPO, prove or disprove it in M1, not in M3 when everything depends on it.</blockquote>
<p>Finance has been patient so far. It's time to talk about money, and about the things you won't do.</p>`,
          `<p>המשימה "להקים monitoring" אף פעם לא נגמרת, כי אף אחד לא יכול להגיד מתי היא גמורה. Milestone צריך <strong>תנאי יציאה</strong>: תנאים שאפשר למדוד ולענות עליהם בכן או לא. כל milestone צריך גם לתת משהו שימושי בפני עצמו, כדי שהתוכנית תהיה שווה משהו גם אם חותכים אותה בחצי. בכל שורה, שאל איך היית בודק את העמודה האחרונה:</p>
<table>
<tr><th>Milestone</th><th>מה הוא מספק</th><th>תנאי יציאה (כולם מדידים)</th></tr>
<tr><td>M0 Foundations</td><td>landing zone, רשת, pipeline של IaC</td><td>ה-VNets וה-clusters בשני ה-regions נוצרו רק מה-pipeline; policy חוסמת public IPs; בדיקת drift ירוקה 7 ימים</td></tr>
<tr><td>M1 First tenant</td><td>שירות אחד בסיכון נמוך על K8s ב-region A</td><td>רץ 14 יום בתוך ה-SLO; deploy תוך פחות מ-15 דקות מה-merge; ה-runbook וה-alerts עברו review</td></tr>
<tr><td>M2 Golden path</td><td>template repo, chart, pipeline, dashboards</td><td>צוות חדש עובר מ-repo ל-prod בפחות מיום בלי עזרה מהפלטפורמה (נבדק עם 2 צוותים)</td></tr>
<tr><td>M3 Region B + failover</td><td>active-active לשירותי tier-1</td><td>תרגיל DR: מרוקנים את region A, ה-RTO שנמדד מתחת ל-30 דקות, אין אובדן data מעבר ל-RPO של 5 דקות</td></tr>
<tr><td>M4 Migration wave</td><td>שאר השירותים עברו, ה-VMs הישנים כבויים</td><td>80% מה-traffic על K8s; עלות ה-legacy ירדה ב-$18k בחודש; ה-runbooks הישנים בארכיון</td></tr>
</table>
<p>M3 הוא הדוגמה הברורה ביותר. לא כתוב שם "ה-failover עובד". כתוב שמרוקנים את region A ומסתכלים על שעון עצר.</p>
<p>ליד ה-milestones מחזיקים <strong>risk register</strong>, טבלה של מה שיכול להשתבש, שעוברים עליה כל שבועיים. סיכון בלי owner ובלי trigger הוא סתם דאגה. העמודה האחרונה היא מה שהופך את הטבלה לשימושית, כי היא אומרת מראש מתי לפעול:</p>
<pre>ID  Risk                                   L  I  Owner      Mitigation                            Trigger to act
R1  Cross-region DB replication lag &gt; RPO   M  H  data lead  load-test replication in M1; alert;   lag p99 &gt; 60 s in test
                                                             fallback: single-writer region
R2  Team has no K8s on-call experience     H  M  EM         2 game days before M1; shadow on-call  first sev-2 in M1
R3  VM quota in region B                   M  H  platform   request now (lead time); alt SKU list  not approved by M2 start
R4  Inter-region egress underestimated     M  M  finops     model 3 traffic scenarios; tag flows   bill &gt; model by 20%
(L = likelihood, I = impact)</pre>
<p>R1 הוא הסיכון המסוכן. כל התכנון תלוי בהעתקה מהירה מספיק של ה-database בין ה-regions, ואף אחד עוד לא הוכיח שזה אפשרי. שים לב שבדיקת העומס מתוכננת כבר ל-M1.</p>
<blockquote>⚠️ טיפ לפרודקשן: שים את הסיכון הכי מפחיד ב-milestone הכי מוקדם שאפשר. אם ה-replication בין ה-regions אולי לא יעמוד ב-RPO, תוכיח או תפריך את זה ב-M1, לא ב-M3 כשהכול כבר תלוי בזה.</blockquote>
<p>אנשי הכספים היו סבלניים עד עכשיו. הגיע הזמן לדבר על כסף, ועל הדברים שלא תעשה.</p>`
        )
      },
      {
        h: T("What does it cost, and what are we not doing?", "כמה זה עולה, ומה אנחנו לא עושים?"),
        body: T(
          `<p>A plan without a cost model is a wish. The <strong>cost model</strong> has a row for each thing that costs money, with a formula, so that when the assumptions change the price changes with them. The prices here are placeholders, so use your own rates. Follow the first row back to the 14 pods of the forecast:</p>
<pre>driver                      formula                                   expected $/month
AKS app nodes, 2 regions    2 x 14 pods x 1 vCPU / 0.6 util -&gt; 2 x 3 D8s  ~ 9,800
system pools + headroom     2 x 3 nodes                                   ~ 3,100
cross-region replication    1.2 TB/month x inter-region per-GB rate       ~   250
load balancers + NAT + IPs  per region                                    ~   900
observability (ingest)      600 GB logs/month + metrics                   ~ 2,400
managed DB (2 regions)      2 x general purpose 8 vCore                   ~ 5,600
                                                              total      ~22,050  (budget 25k)
low traffic: ~18k   high traffic: ~29k  -&gt; over budget in "high": get approval up front</pre>
<p>The expected cost is within the budget of 25k. The last line is the one to show to finance: if traffic is high, the plan goes over budget, and it's much easier to get approval for that now than in the month it happens.</p>
<p>The <strong>quarterly roadmap</strong> has three columns. <em>Now</em> is this quarter, and you're committed to it. <em>Next</em> is planned for the following quarter. <em>Later</em> is ideas, with no promise. Don't fill the whole quarter: in most infrastructure teams 20-30% of the time goes to keeping the lights on (KTLO), upgrades and interruptions. Plan only the rest.</p>
<p>New requests will arrive in the middle of the quarter anyway. <strong>Saying no</strong> is a planning skill, and the plan is your argument. There are three useful answers:</p>
<ul>
<li>"Yes, and here is what moves out." Show the roadmap, and ask which committed item the new one replaces.</li>
<li>"Not now, and here is when." Put it in Next, with the condition that would pull it in.</li>
<li>"No, because..." The request has no business driver, repeats something that exists, or conflicts with an ADR.</li>
</ul>
<blockquote>💡 Real world: publish the "Not this quarter" list on the same page as the roadmap. It ends the side requests ("can you just quickly add...") because everyone can see the trade-off that was already made.</blockquote>
<p>All the parts are ready. Let's put them on one page.</p>`,
          `<p>תוכנית בלי מודל עלויות היא משאלה. ב<strong>מודל העלויות</strong> יש שורה לכל דבר שעולה כסף, עם נוסחה, כך שכשההנחות משתנות גם המחיר משתנה. המחירים כאן הם placeholders, אז השתמש בתעריפים שלך. עקוב מהשורה הראשונה בחזרה אל 14 ה-Pod-ים של התחזית:</p>
<pre>driver                      formula                                   expected $/month
AKS app nodes, 2 regions    2 x 14 pods x 1 vCPU / 0.6 util -&gt; 2 x 3 D8s  ~ 9,800
system pools + headroom     2 x 3 nodes                                   ~ 3,100
cross-region replication    1.2 TB/month x inter-region per-GB rate       ~   250
load balancers + NAT + IPs  per region                                    ~   900
observability (ingest)      600 GB logs/month + metrics                   ~ 2,400
managed DB (2 regions)      2 x general purpose 8 vCore                   ~ 5,600
                                                              total      ~22,050  (budget 25k)
low traffic: ~18k   high traffic: ~29k  -&gt; over budget in "high": get approval up front</pre>
<p>העלות הצפויה נמצאת בתוך התקציב של 25k. את השורה האחרונה כדאי להראות לאנשי הכספים: אם התעבורה גבוהה, התוכנית חורגת מהתקציב, והרבה יותר קל לקבל אישור לזה עכשיו מאשר בחודש שבו זה קורה.</p>
<p>ב-<strong>roadmap הרבעוני</strong> יש שלוש עמודות. <em>Now</em> היא הרבעון הזה, ואתה מחויב אליה. <em>Next</em> מתוכננת לרבעון הבא. <em>Later</em> היא רעיונות, בלי הבטחה. אל תמלא את כל הרבעון: ברוב צוותי התשתית 20% עד 30% מהזמן הולכים לתחזוקה שוטפת (KTLO), לשדרוגים ולהפרעות. תכנן רק את השאר.</p>
<p>בקשות חדשות יגיעו באמצע הרבעון בכל מקרה. <strong>להגיד לא</strong> זו מיומנות של תכנון, והתוכנית היא הטיעון שלך. יש שלוש תשובות שימושיות:</p>
<ul>
<li>"כן, והנה מה שיוצא." הראה את ה-roadmap, ושאל איזה פריט מחויב הפריט החדש מחליף.</li>
<li>"לא עכשיו, והנה מתי." שים אותו ב-Next, עם התנאי שימשוך אותו פנימה.</li>
<li>"לא, כי..." לבקשה אין מניע עסקי, היא משכפלת משהו קיים, או שהיא סותרת ADR.</li>
</ul>
<blockquote>💡 מהשטח: פרסם את רשימת "לא ברבעון הזה" באותו עמוד של ה-roadmap. זה מסיים את הבקשות מהצד ("אפשר רק להוסיף מהר...") כי כולם רואים את ה-trade-off שכבר נעשה.</blockquote>
<p>כל החלקים מוכנים. נשים אותם בעמוד אחד.</p>`
        )
      },
      {
        h: T("The finished plan, on one page", "התוכנית הגמורה, בעמוד אחד"),
        body: T(
          `<p>This is the answer to "can you put a plan together?". Try to read it as the person who asked, and check whether each line comes from somewhere we've been:</p>
<pre>PLAN: App platform on AKS, 2 regions (West Europe + North Europe)
Driver      EU residency for enterprise deals (Q3); deploys 2 days -&gt; &lt; 1 hour; DR
Today       28 services on 40 VMs, 1 region, 2,000 peak RPS, manual deploys, no DR
Forecast    5,040 peak RPS in 12 months (8%/mo); each region sized for 100% at 60% CPU
Decisions   ADR-014 AKS (managed) over self-managed K8s: team of 5, no etcd ops
            ADR-015 active-active for tier-1 (checkout, auth); pilot light for the rest
            ADR-016 Argo CD GitOps, one repo per env; Terraform for the platform
            ADR-017 Event Hubs (Kafka API) over self-run Kafka: ~0.7 FTE saved
Milestones  M0 Jan  M1 Feb  M2 Mar-Apr  M3 May  M4 Jun-Aug (exit criteria as above)
Top risks   R1 replication lag vs RPO (tested in M1)  R3 quota in North Europe (requested now)
Cost        ~22k/month expected (18-29k range); legacy -18k from M4: net ~+4k
Capacity    5 engineers: 70% roadmap, 30% KTLO/interrupts; +1 hire approved for M2
Not doing   service mesh (revisit after M4), multi-cloud, ML platform, self-hosted CI runners
Review      roadmap and risk register every 2 weeks; re-forecast each quarter</pre>
<p>What makes it credible isn't the architecture. Every number has a source, every decision has an ADR, every milestone ends with a measurement, the biggest risk is tested first, and the "not doing" list is there for all to see. And Kubernetes is now one decision with a reason: a managed cluster, because a team of five shouldn't be running etcd.</p>
<p>The architecture itself, meaning the clusters, the network and the namespaces, is in the planning series: start with <a href="#/lesson/plan-environments-namespaces">environments, accounts, clusters and namespaces</a>, and continue to <a href="#/lesson/plan-failure-sla">designing for failure</a>.</p>
<blockquote>💡 Real world: make a new forecast every quarter, and say so in the plan. When real growth is 4% a month instead of 8%, the honest move is to shrink region B's node pool, not to defend the old spreadsheet.</blockquote>
<p>If you remember one thing, let it be the first step. The next time somebody says "we need X", open the intake form before you open the drawing tool, and ask what the problem is.</p>`,
          `<p>זו התשובה ל"תוכל להכין תוכנית?". נסה לקרוא אותה בעיניים של מי שביקש, ובדוק שכל שורה מגיעה ממקום שכבר היינו בו:</p>
<pre>PLAN: App platform on AKS, 2 regions (West Europe + North Europe)
Driver      EU residency for enterprise deals (Q3); deploys 2 days -&gt; &lt; 1 hour; DR
Today       28 services on 40 VMs, 1 region, 2,000 peak RPS, manual deploys, no DR
Forecast    5,040 peak RPS in 12 months (8%/mo); each region sized for 100% at 60% CPU
Decisions   ADR-014 AKS (managed) over self-managed K8s: team of 5, no etcd ops
            ADR-015 active-active for tier-1 (checkout, auth); pilot light for the rest
            ADR-016 Argo CD GitOps, one repo per env; Terraform for the platform
            ADR-017 Event Hubs (Kafka API) over self-run Kafka: ~0.7 FTE saved
Milestones  M0 Jan  M1 Feb  M2 Mar-Apr  M3 May  M4 Jun-Aug (exit criteria as above)
Top risks   R1 replication lag vs RPO (tested in M1)  R3 quota in North Europe (requested now)
Cost        ~22k/month expected (18-29k range); legacy -18k from M4: net ~+4k
Capacity    5 engineers: 70% roadmap, 30% KTLO/interrupts; +1 hire approved for M2
Not doing   service mesh (revisit after M4), multi-cloud, ML platform, self-hosted CI runners
Review      roadmap and risk register every 2 weeks; re-forecast each quarter</pre>
<p>מה שהופך אותה לאמינה הוא לא הארכיטקטורה. לכל מספר יש מקור, לכל החלטה יש ADR, כל milestone נגמר במדידה, הסיכון הגדול נבדק ראשון, ורשימת ה"לא עושים" גלויה לכולם. ו-Kubernetes הוא עכשיו החלטה אחת עם סיבה: cluster מנוהל, כי צוות של חמישה לא צריך להפעיל etcd.</p>
<p>הארכיטקטורה עצמה, כלומר ה-clusters, הרשת וה-namespaces, נמצאת בסדרת התכנון: התחל <a href="#/lesson/plan-environments-namespaces">בשיעור על סביבות, חשבונות, clusters ו-namespaces</a>, והמשך <a href="#/lesson/plan-failure-sla">לשיעור על תכנון לכישלון</a>.</p>
<blockquote>💡 מהשטח: עשה תחזית חדשה בכל רבעון, וכתוב את זה בתוכנית. כשהצמיחה האמיתית היא 4% בחודש במקום 8%, הצעד הכן הוא להקטין את ה-node pool ב-region B, לא להגן על הגיליון הישן.</blockquote>
<p>אם תזכור דבר אחד, שיהיה זה הצעד הראשון. בפעם הבאה שמישהו אומר "אנחנו צריכים X", פתח את טופס ה-intake לפני שאתה פותח את כלי הציור, ושאל מה הבעיה.</p>`
        )
      }
    ],
    diagram:
`intake form --> triage (accept / merge / decline)
     |
current state (measured) --> forecast (growth curve + headroom + lead times)
     |
options: build | buy | managed  (+ people cost)
     |
RFC (debate, decision date) --> ADR (decision + trigger to revisit)
     |
M0 --> M1 --> M2 --> M3 --> M4    each ends with a measurable exit criterion
     |            ^
risk register ----+ (scariest risk tested earliest)
cost model (low / expected / high)
     |
quarterly roadmap: Now | Next | Later | NOT doing   (20-30% reserved for KTLO)`,
    handsOn: [
      { cmd: "python3 -c \"p=2000; print([round(p*1.08**m) for m in (3,6,12,18)])\"", what: T("Compound growth at 8% a month for 3, 6, 12 and 18 months from 2,000 RPS. Change the rate to the one your sales plan implies and see how fast the curve bends.", "צמיחה מצטברת של 8% בחודש ל-3, 6, 12 ו-18 חודשים מ-2,000 RPS. שנה את הקצב לזה שתוכנית המכירות שלך מרמזת ותראה כמה מהר העקומה מתכופפת.") },
      { cmd: "az vm list-usage --location northeurope -o table | grep -iE 'DSv5|Total Regional'", what: T("Check current vCPU quota and usage in the second region before the plan depends on it. Quota is a lead-time item: request it early.", "בודקים quota ושימוש נוכחיים של vCPU ב-region השני לפני שהתוכנית תלויה בזה. Quota הוא פריט עם זמן המתנה: מבקשים אותו מוקדם.") },
      { cmd: "aws service-quotas get-service-quota --service-code ec2 --quota-code L-1216C47A --query 'Quota.Value'", what: T("The AWS equivalent: the vCPU quota for running On-Demand Standard instances in the current region.", "המקבילה ב-AWS: ה-quota של vCPU ל-On-Demand Standard instances שרצים ב-region הנוכחי.") },
      { cmd: "mkdir -p docs/adr && printf '# ADR-014: AKS over self-managed Kubernetes\\n\\nStatus: accepted\\n\\n## Context\\n\\n## Decision\\n\\n## Consequences\\n\\n## Revisit when\\n' > docs/adr/0014-aks.md", what: T("Start an ADR log in the repo. Note the 'Revisit when' section: it is what keeps an ADR honest a year later.", "פותחים ADR log ב-repo. שים לב לסעיף 'Revisit when': הוא מה ששומר על ADR כן גם שנה אחר כך.") }
    ],
    mnemonic: T(
      "Ask, measure, predict, choose, write, cut, de-risk, price, publish: intake, current state, forecast, options, RFC/ADR, milestones, risks, cost, roadmap.",
      "שאל, מדוד, חזה, בחר, כתוב, חתוך, הורד סיכון, תמחר, פרסם: intake, מצב קיים, תחזית, אופציות, RFC ו-ADR, milestones, סיכונים, עלות, roadmap."
    ),
    pitfalls: [
      T("Starting from the solution ('we need Kubernetes') instead of the problem. Without a stated problem and driver you can't tell when you're done or what to cut.", "להתחיל מהפתרון ('צריך Kubernetes') במקום מהבעיה. בלי בעיה ומניע מנוסחים אי אפשר לדעת מתי סיימת או מה לחתוך."),
      T("Milestones made of activities instead of exit criteria ('set up monitoring'). Without a measurable 'done' they never finish, and nobody can tell if M3 is safe to start.", "Milestones של פעילויות במקום תנאי יציאה ('להקים monitoring'). בלי 'גמור' מדיד הם אף פעם לא נגמרים, ואף אחד לא יכול לדעת אם בטוח להתחיל את M3."),
      T("Comparing build vs managed on infra cost only. The people cost of operating a stateful system usually dwarfs the price difference.", "להשוות build מול managed רק לפי עלות תשתית. עלות האנשים שמתפעלים מערכת stateful בדרך כלל מגמדת את הפרש המחיר."),
      T("Planning 100% of team capacity on roadmap items. Upgrades, incidents and interrupts eat 20-30% anyway, so the roadmap slips every quarter and trust erodes.", "לתכנן 100% מה-capacity של הצוות על פריטי roadmap. שדרוגים, תקלות והפרעות אוכלים 20% עד 30% בכל מקרה, אז ה-roadmap מחליק כל רבעון והאמון נשחק.")
    ],
    interview: [
      {
        q: T("You're asked to plan a move to Kubernetes in two regions. Walk me through your first two weeks.", "מבקשים ממך לתכנן מעבר ל-Kubernetes בשני regions. תעביר אותי בשבועיים הראשונים שלך."),
        a: T("Week one: turn the request into an intake (problem, driver and date, NFRs, constraints, budget, decision owner, out of scope), inventory the current state with real numbers from monitoring and the bill, and request quota in the second region because of lead time. Week two: forecast with a growth curve and per-pod capacity from a load test, write options with people cost for the big components, open an RFC for the contentious ones, draft milestones with measurable exit criteria, start the risk register with the scariest risk placed in M1, and build a three-scenario cost model. Then a first roadmap with a 'not doing' list, for review.", "שבוע ראשון: הופך את הבקשה ל-intake (בעיה, מניע ותאריך, NFRs, אילוצים, תקציב, בעל החלטה, מחוץ ל-scope), עושה מלאי של המצב הקיים עם מספרים אמיתיים מה-monitoring ומהחשבון, ומבקש quota ב-region השני בגלל זמן ההמתנה. שבוע שני: תחזית עם עקומת צמיחה ו-capacity ל-Pod מבדיקת עומס, אופציות עם עלות אנשים לרכיבים הגדולים, RFC לנושאים השנויים במחלוקת, טיוטת milestones עם תנאי יציאה מדידים, risk register שבו הסיכון הכי מפחיד ממוקם ב-M1, ומודל עלויות עם שלושה תרחישים. ואז roadmap ראשון עם רשימת 'לא עושים', ל-review.")
      },
      {
        q: T("A senior stakeholder wants something added mid-quarter. How do you handle it?", "בעל עניין בכיר רוצה להוסיף משהו באמצע הרבעון. איך אתה מתמודד?"),
        a: T("Run it through the same intake and show the trade-off on the roadmap: which committed item moves out, or which risk grows, if this comes in. If it is urgent and worth it, swap explicitly and update the roadmap and stakeholders. If not, put it in Next with the trigger that would pull it in. The point is that the decision is visible and owned, not absorbed silently by the team.", "מעביר את זה באותו intake ומראה את ה-trade-off על ה-roadmap: איזה פריט מחויב יוצא, או איזה סיכון גדל, אם זה נכנס. אם זה דחוף ושווה, מחליפים במפורש ומעדכנים את ה-roadmap ואת בעלי העניין. אם לא, שמים את זה ב-Next עם ה-trigger שימשוך את זה פנימה. העיקר שההחלטה גלויה ויש לה owner, ולא נבלעת בשקט אצל הצוות.")
      }
    ],
    quiz: [
      {
        q: T("Peak is 2,000 RPS growing 8% a month. Roughly what is the peak after 12 months?", "השיא הוא 2,000 RPS עם צמיחה של 8% בחודש. בערך מה השיא אחרי 12 חודשים?"),
        options: [T("~2,960 RPS", "בערך 2,960 RPS"), T("~3,920 RPS", "בערך 3,920 RPS"), T("~5,040 RPS", "בערך 5,040 RPS"), T("~9,600 RPS", "בערך 9,600 RPS")],
        answer: 2,
        explain: T("Compound: 1.08^12 ≈ 2.52, so 2,000 × 2.52 ≈ 5,040. Treating 8% as linear (2,000 × 1.96 = 3,920) under-plans by more than a thousand RPS.", "מצטבר: 1.08 בחזקת 12 ≈ 2.52, ולכן 2,000 × 2.52 ≈ 5,040. אם מתייחסים ל-8% כליניארי (2,000 × 1.96 = 3,920) מתכננים בחסר של יותר מאלף RPS.")
      },
      {
        q: T("Which is a proper milestone exit criterion?", "מה מהבאים הוא תנאי יציאה תקין ל-milestone?"),
        options: [T("Set up monitoring for the cluster", "להקים monitoring ל-cluster"), T("A DR drill drains region A and the measured RTO is under 30 minutes", "תרגיל DR מרוקן את region A וה-RTO שנמדד מתחת ל-30 דקות"), T("Most services are migrated", "רוב השירותים הועברו"), T("The team feels confident", "הצוות מרגיש בטוח")],
        answer: 1,
        explain: T("An exit criterion is measurable and binary. 'Set up monitoring' is an activity; 'most' and 'feels' are not measurable.", "תנאי יציאה הוא מדיד ובינארי. 'להקים monitoring' זו פעילות; 'רוב' ו'מרגיש' לא מדידים.")
      },
      {
        q: T("What does an ADR have that an RFC usually doesn't?", "מה יש ב-ADR שבדרך כלל אין ב-RFC?"),
        options: [T("A frozen decision with its consequences and a trigger to revisit", "החלטה מוקפאת עם ההשלכות שלה ו-trigger לבחינה מחדש"), T("A list of open questions", "רשימת שאלות פתוחות"), T("Many reviewers' comments", "הערות של הרבה reviewers"), T("All options in full detail", "כל האופציות בפירוט מלא")],
        answer: 0,
        explain: T("The RFC is the debate; the ADR records the outcome in one page, including when to reconsider it.", "ה-RFC הוא הדיון; ה-ADR מתעד את התוצאה בעמוד אחד, כולל מתי לשקול אותה מחדש.")
      },
      {
        q: T("Why reserve 20-30% of team capacity outside the roadmap?", "למה לשמור 20% עד 30% מה-capacity של הצוות מחוץ ל-roadmap?"),
        options: [T("To leave time for training only", "כדי להשאיר זמן להדרכות בלבד"), T("Because managers like buffers", "כי מנהלים אוהבים מרווחים"), T("DORA requires it", "DORA דורש את זה"), T("Upgrades, incidents and interrupts consume it anyway; planning 100% guarantees slips", "שדרוגים, תקלות והפרעות צורכים את זה בכל מקרה; תכנון של 100% מבטיח החלקות")],
        answer: 3,
        explain: T("Keep-the-lights-on work is real and recurring. Planning for it makes the roadmap credible.", "עבודת תחזוקה שוטפת היא אמיתית וחוזרת. לתכנן אותה הופך את ה-roadmap לאמין.")
      }
    ],
    related: ["plan-product-infra-blueprint", "plan-environments-namespaces", "plan-failure-sla", "plan-cloud-selection", "rel-capacity-planning", "rel-measure-resource-needs", "staff-design-docs", "pr-validate-yourself"]
  });
})();

(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 3. isolation-tests-as-code
  INFRA.lessons.push({
    id: "isolation-tests-as-code",
    track: "networking",
    order: 150,
    icon: "🧪",
    level: 3,
    minutes: 16,
    title: T("Isolation tests as code: an automated connectivity-matrix suite, step by step", "בדיקות בידוד כקוד: חבילת connectivity matrix אוטומטית, צעד אחר צעד"),
    tldr: T(
      "Turn the isolation matrix into a real test suite: rows in YAML (from, to, port, expect, owner), a runner that launches short-lived probe Pods with the source's namespace and labels and classifies each result as open, refused, timeout or DNS failure, static NetworkPolicy analysis in the PR (policy-assistant), cloud path checks from CI (Reachability Analyzer, Network Watcher, Connectivity Tests), JUnit output, and a schedule: nightly and after every network change. Then learn to read the four kinds of failure.",
      "הופכים את מטריצת הבידוד לחבילת בדיקות אמיתית: שורות ב-YAML (מאיפה, לאן, port, ציפייה, owner), runner שמרים Pod-י probe קצרים עם ה-namespace וה-labels של המקור ומסווג כל תוצאה כ-open, refused, timeout או כשל DNS, ניתוח סטטי של NetworkPolicy ב-PR (policy-assistant), בדיקות נתיב בענן מתוך CI (Reachability Analyzer, Network Watcher, Connectivity Tests), פלט JUnit, ולוח זמנים: כל לילה ואחרי כל שינוי רשת. ואז לומדים לקרוא את ארבעת סוגי הכשלים."
    ),
    intro: T(
      `<p>An auditor asks a short question: "Can the marketing service reach the payments ledger?" You answer no, because you wrote the NetworkPolicy yourself, last spring. "And how do you know that it's true today?" You open a terminal, start a test Pod, and the connection is refused, so you relax. Two answers in that story are weak, and by the end of this lesson you'll know why the second one is worse.</p>
<p>A policy file says what you meant. It doesn't say what the network does tonight, after a cluster upgrade, three new nodes and somebody's quick fix in the cloud console. The only way to know is to try the connection, regularly, and to write down the result.</p>
<p>We'll build a test suite that does that. It has a table of who may talk to whom, a runner that tries each row, checks on the pull request and in the cloud, and a nightly schedule. At the end you'll be able to look at a red row and know where to start.</p>`,
      `<p>מבקר אבטחה שואל שאלה קצרה: "השירות של marketing יכול להגיע ל-ledger של payments?" אתה עונה שלא, כי כתבת את ה-NetworkPolicy בעצמך, באביב האחרון. "ואיך אתה יודע שזה נכון היום?" אתה פותח terminal, מרים Pod לבדיקה, החיבור מקבל refused, ואתה נרגע. שתי התשובות בסיפור הזה חלשות, ובסוף השיעור תדע למה השנייה גרועה יותר.</p>
<p>קובץ policy אומר למה התכוונת. הוא לא אומר מה הרשת עושה הלילה, אחרי שדרוג cluster, שלושה nodes חדשים ותיקון מהיר של מישהו ב-console של הענן. הדרך היחידה לדעת היא לנסות להתחבר, באופן קבוע, ולרשום את התוצאה.</p>
<p>נבנה חבילת בדיקות שעושה בדיוק את זה. יהיו בה טבלה של מי מורשה לדבר עם מי, runner שמנסה כל שורה, בדיקות על ה-PR ובענן, ולוח זמנים לילי. בסוף תוכל להסתכל על שורה אדומה ולדעת מאיפה להתחיל.</p>`
    ),
    analogy: T(
      "A building's fire doors are inspected by someone who walks the corridors every month and pushes each door: the ones marked 'must stay shut' must not open, the emergency exits must open. They don't trust the floor plan, and they write the result on a clipboard so the next inspector can compare. Your connectivity matrix is that clipboard, the probe Pod is the inspector, and CI makes sure the walk happens every night, not once a year before the audit.",
      "את דלתות האש בבניין בודק מישהו שעובר במסדרונות כל חודש ודוחף כל דלת: אלה שמסומנות 'חייבת להישאר סגורה' לא אמורות להיפתח, ויציאות החירום חייבות להיפתח. הוא לא סומך על תוכנית הקומה, והוא רושם את התוצאה על לוח כדי שהבודק הבא יוכל להשוות. ה-connectivity matrix שלך הוא הלוח הזה, ה-Pod של ה-probe הוא הבודק, וה-CI מוודא שהסיבוב קורה כל לילה, לא פעם בשנה לפני הביקורת."
    ),
    sections: [
      {
        h: T("The table of who may talk to whom", "הטבלה של מי מורשה לדבר עם מי"),
        body: T(
          `<p>The lesson <a href="#/lesson/iso-8-prove-it">Isolation step 8: prove it</a> ends with a small table and a loop, and that's enough to prove the idea. A suite that a team lives with for years needs a bit more: tests with names and owners, a clear identity for each source, rows for the cloud next to rows for the cluster, and output that a machine can read.</p>
<p>So the table becomes a YAML file. Each row says who tries to connect, to where, and what should happen. As you read, compare the first two rows, because they go to the same place:</p>
<pre># matrix.yaml
defaults:
  timeoutSeconds: 3
  image: nicolaka/netshoot          # pin a tag or digest in real use
tests:
  - name: checkout-to-ledger
    from: { namespace: shop, labels: "netpol-role=checkout" }
    to:   { host: ledger.payments.svc.cluster.local, port: 8080 }
    expect: allow
    owner: payments
  - name: marketing-to-ledger
    from: { namespace: marketing, labels: "netpol-role=web" }
    to:   { host: ledger.payments.svc.cluster.local, port: 8080 }
    expect: deny
    owner: payments
    why: "PCI zone, only checkout may call ledger"
  - name: checkout-to-imds
    from: { namespace: shop, labels: "netpol-role=checkout" }
    to:   { host: 169.254.169.254, port: 80 }
    expect: deny
    owner: platform
  - name: checkout-to-internet
    from: { namespace: shop, labels: "netpol-role=checkout" }
    to:   { host: example.org, port: 443 }
    expect: deny
    owner: platform
cloud:
  - name: web-subnet-to-db-aws
    provider: aws
    source: eni-0a1b2c3d4e5f60718
    destination: eni-0f9e8d7c6b5a49382
    port: 5432
    expect: allow</pre>
<p>Checkout may call the ledger, and marketing may not. The third row makes sure that checkout can't reach the cloud's metadata address, where credentials live, and the fourth that it can't reach the internet. The <code>cloud</code> part tests a path below Kubernetes, from a subnet to a database.</p>
<p>Three rules keep such a file healthy. Give every <strong>deny</strong> row a <code>why</code>, or one day somebody will "fix" it. Give every row an owner, who receives the failure. And keep the file in the same repository as the policies, so a pull request that changes a policy also changes the row that describes it.</p>
<blockquote>⚠️ Production tip: notice <code>netpol-role=checkout</code>, and not <code>app=checkout</code>. A test Pod with the label <code>app=checkout</code> also matches the <strong>selector of the checkout Service</strong>. It joins the Service's endpoints for a few seconds and receives real customer traffic that it can't serve. Select NetworkPolicies by a dedicated role label that Services don't use, and the test Pod can safely impersonate the source.</blockquote>
<p>We have a list of expectations. Now something has to try them.</p>`,
          `<p>השיעור <a href="#/lesson/iso-8-prove-it">על הוכחת הבידוד</a> (צעד 8 בסדרת ה-Isolation) נגמר בטבלה קטנה ובלולאה, וזה מספיק כדי להוכיח את הרעיון. חבילה שצוות חי איתה שנים צריכה קצת יותר: בדיקות עם שם ו-owner, זהות ברורה לכל מקור, שורות של הענן לצד שורות של ה-cluster, ופלט שמכונה יכולה לקרוא.</p>
<p>לכן הטבלה הופכת לקובץ YAML. כל שורה אומרת מי מנסה להתחבר, לאן, ומה אמור לקרות. בזמן הקריאה, השווה בין שתי השורות הראשונות, כי הן הולכות לאותו מקום:</p>
<pre># matrix.yaml
defaults:
  timeoutSeconds: 3
  image: nicolaka/netshoot          # pin a tag or digest in real use
tests:
  - name: checkout-to-ledger
    from: { namespace: shop, labels: "netpol-role=checkout" }
    to:   { host: ledger.payments.svc.cluster.local, port: 8080 }
    expect: allow
    owner: payments
  - name: marketing-to-ledger
    from: { namespace: marketing, labels: "netpol-role=web" }
    to:   { host: ledger.payments.svc.cluster.local, port: 8080 }
    expect: deny
    owner: payments
    why: "PCI zone, only checkout may call ledger"
  - name: checkout-to-imds
    from: { namespace: shop, labels: "netpol-role=checkout" }
    to:   { host: 169.254.169.254, port: 80 }
    expect: deny
    owner: platform
  - name: checkout-to-internet
    from: { namespace: shop, labels: "netpol-role=checkout" }
    to:   { host: example.org, port: 443 }
    expect: deny
    owner: platform
cloud:
  - name: web-subnet-to-db-aws
    provider: aws
    source: eni-0a1b2c3d4e5f60718
    destination: eni-0f9e8d7c6b5a49382
    port: 5432
    expect: allow</pre>
<p>ל-checkout מותר לקרוא ל-ledger, ול-marketing אסור. השורה השלישית מוודאת ש-checkout לא מגיע לכתובת ה-metadata של הענן, שממנה אפשר לקבל credentials, והרביעית שהוא לא מגיע לאינטרנט. החלק <code>cloud</code> בודק נתיב שנמצא מתחת ל-Kubernetes, מ-subnet ל-database.</p>
<p>שלושה כללים שומרים על קובץ כזה בריא. תן לכל שורת <strong>deny</strong> שדה <code>why</code>, אחרת יום אחד מישהו "יתקן" אותה. תן לכל שורה owner, שמקבל את הכישלון. ושמור את הקובץ באותו repository של ה-policies, כך ש-PR שמשנה policy משנה גם את השורה שמתארת אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: שים לב ל-<code>netpol-role=checkout</code>, ולא ל-<code>app=checkout</code>. Pod בדיקה עם ה-label <code>app=checkout</code> מתאים גם ל-<strong>selector של ה-Service</strong> של checkout. הוא מצטרף ל-endpoints של ה-Service לכמה שניות ומקבל תעבורה אמיתית של לקוחות שהוא לא יודע לשרת. בחר NetworkPolicies לפי label ייעודי של תפקיד שה-Services לא משתמשים בו, ו-Pod הבדיקה יוכל להתחזות למקור בבטחה.</blockquote>
<p>יש לנו רשימה של ציפיות. עכשיו משהו צריך לנסות אותן.</p>`
        )
      },
      {
        h: T("Trying a row: four outcomes, not two", "לנסות שורה: ארבע תוצאות, לא שתיים"),
        body: T(
          `<p>For each row we start a short-lived Pod, a <strong>probe</strong>, with the namespace and labels of the source, and try to connect. It's tempting to record only "connected" or "failed". But "failed" hides three different stories, so a good runner separates them. Pay attention to the second row:</p>
<table>
<tr><th>Outcome</th><th>What happened on the wire</th><th>Counts as</th></tr>
<tr><td>OPEN</td><td>TCP handshake completed</td><td>allow</td></tr>
<tr><td>REFUSED</td><td>a TCP RST came back: the packet reached the host (nothing listening, or a REJECT rule)</td><td>allow at network level (investigate if you expected deny)</td></tr>
<tr><td>TIMEOUT</td><td>no answer: a policy or firewall dropped the packet</td><td>deny</td></tr>
<tr><td>DNS_FAIL</td><td>the name did not resolve</td><td>test error: the test is broken, not passing</td></tr>
</table>
<p>This is what went wrong with the auditor. "Refused" felt like a closed door, but somebody has to be there to refuse. The packet crossed the network and the host answered it, so the policy didn't block anything. Only silence, a timeout, is evidence of a policy that drops traffic.</p>
<p>Here is a runner that makes this distinction. It reads the YAML file, starts one probe for each row, and writes the results as JUnit, the format that CI systems show as test results. Look for the <code>PROBE</code> part, which decides between the four outcomes, and for the <code>case</code> line, which turns them into allow or deny:</p>
<pre>#!/usr/bin/env bash
# run-matrix.sh matrix.yaml   (needs kubectl + yq v4) -&gt; junit.xml, exit 1 on any mismatch
set -uo pipefail
M=$1; n=$(yq '.tests | length' "$M"); fails=0; cases=""
PROBE='h=$1; p=$2
getent hosts "$h" &gt;/dev/null 2&gt;&amp;1 || { echo DNS_FAIL; exit 0; }
if out=$(nc -zv -w 3 "$h" "$p" 2&gt;&amp;1); then echo OPEN
elif echo "$out" | grep -qi refused; then echo REFUSED
else echo TIMEOUT; fi'
for i in $(seq 0 $((n-1))); do
  name=$(yq ".tests[$i].name" "$M");      ns=$(yq ".tests[$i].from.namespace" "$M")
  labels=$(yq ".tests[$i].from.labels" "$M"); host=$(yq ".tests[$i].to.host" "$M")
  port=$(yq ".tests[$i].to.port" "$M");    expect=$(yq ".tests[$i].expect" "$M")
  res=$(kubectl run "netprobe-$i-$RANDOM" -n "$ns" --labels="$labels,netprobe=true" \\
          --image=nicolaka/netshoot --restart=Never --rm -i --quiet \\
          --pod-running-timeout=60s --command -- sh -c "$PROBE" probe "$host" "$port" \\
          2&gt;/dev/null | tail -1)
  case "$res" in OPEN|REFUSED) got=allow ;; TIMEOUT) got=deny ;; *) got="error:$res" ;; esac
  if [ "$got" = "$expect" ]; then
    echo "ok    $name ($res)"; cases="$cases&lt;testcase name=\\"$name\\"/&gt;"
  else
    echo "FAIL  $name expected=$expect got=$got ($res)"; fails=$((fails+1))
    cases="$cases&lt;testcase name=\\"$name\\"&gt;&lt;failure message=\\"expected $expect got $got\\"/&gt;&lt;/testcase&gt;"
  fi
done
echo "&lt;testsuite name=\\"isolation\\" tests=\\"$n\\" failures=\\"$fails\\"&gt;$cases&lt;/testsuite&gt;" &gt; junit.xml
[ "$fails" -eq 0 ]</pre>
<p>And a run against a cluster with some problems. Try to explain the two failures before you read on:</p>
<pre>ok    checkout-to-ledger (OPEN)
FAIL  marketing-to-ledger expected=deny got=allow (OPEN)
ok    checkout-to-imds (TIMEOUT)
FAIL  checkout-to-internet expected=deny got=error:DNS_FAIL (DNS_FAIL)</pre>
<p>The first is a real hole in the isolation: marketing reached the ledger. The second is a different thing. The probe couldn't resolve the name <code>example.org</code>, so it never tried to connect and the row proves nothing. Perhaps DNS is blocked on purpose, and that's fine, but then point the row at an IP address, so it tests the firewall and not DNS.</p>
<blockquote>⚠️ Production tip: admission control may reject the probe. The netshoot image runs as root, and the <code>restricted</code> level of Pod Security forbids that. Either document an exception for the probes, or use <code>--overrides</code> to set <code>runAsNonRoot</code> with an image that works without root. And keep probes short-lived: <code>--rm</code> and a timeout make sure that a stuck run doesn't leave impostor Pods behind.</blockquote>
<p>A probe finds a hole that's already open. Could we have seen it earlier, in the pull request that opened it?</p>`,
          `<p>לכל שורה מרימים Pod קצר חיים, <strong>probe</strong>, עם ה-namespace וה-labels של המקור, ומנסים להתחבר. מפתה לרשום רק "התחבר" או "נכשל". אבל "נכשל" מסתיר שלושה סיפורים שונים, ולכן runner טוב מפריד ביניהם. שים לב במיוחד לשורה השנייה:</p>
<table>
<tr><th>תוצאה</th><th>מה קרה על הקו</th><th>נחשב כ</th></tr>
<tr><td>OPEN</td><td>ה-TCP handshake הושלם</td><td>allow</td></tr>
<tr><td>REFUSED</td><td>חזר TCP RST: ה-packet הגיע ל-host (אף אחד לא מאזין, או חוק REJECT)</td><td>allow ברמת הרשת (תחקור אם ציפית ל-deny)</td></tr>
<tr><td>TIMEOUT</td><td>אין תשובה: policy או firewall זרקו את ה-packet</td><td>deny</td></tr>
<tr><td>DNS_FAIL</td><td>השם לא נפתר</td><td>שגיאת בדיקה: הבדיקה שבורה, לא עוברת</td></tr>
</table>
<p>זה מה שהשתבש מול המבקר. "Refused" הרגיש כמו דלת סגורה, אבל מישהו צריך להיות שם כדי לסרב. ה-packet עבר את הרשת וה-host ענה לו, כלומר ה-policy לא חסם כלום. רק שתיקה, timeout, היא ראיה ל-policy שזורק תעבורה.</p>
<p>הנה runner שמבחין בין המקרים. הוא קורא את קובץ ה-YAML, מרים probe אחד לכל שורה, וכותב את התוצאות כ-JUnit, הפורמט שמערכות CI מציגות כתוצאות בדיקה. חפש את החלק <code>PROBE</code>, שמכריע בין ארבע התוצאות, ואת שורת ה-<code>case</code>, שהופכת אותן ל-allow או ל-deny:</p>
<pre>#!/usr/bin/env bash
# run-matrix.sh matrix.yaml   (needs kubectl + yq v4) -&gt; junit.xml, exit 1 on any mismatch
set -uo pipefail
M=$1; n=$(yq '.tests | length' "$M"); fails=0; cases=""
PROBE='h=$1; p=$2
getent hosts "$h" &gt;/dev/null 2&gt;&amp;1 || { echo DNS_FAIL; exit 0; }
if out=$(nc -zv -w 3 "$h" "$p" 2&gt;&amp;1); then echo OPEN
elif echo "$out" | grep -qi refused; then echo REFUSED
else echo TIMEOUT; fi'
for i in $(seq 0 $((n-1))); do
  name=$(yq ".tests[$i].name" "$M");      ns=$(yq ".tests[$i].from.namespace" "$M")
  labels=$(yq ".tests[$i].from.labels" "$M"); host=$(yq ".tests[$i].to.host" "$M")
  port=$(yq ".tests[$i].to.port" "$M");    expect=$(yq ".tests[$i].expect" "$M")
  res=$(kubectl run "netprobe-$i-$RANDOM" -n "$ns" --labels="$labels,netprobe=true" \\
          --image=nicolaka/netshoot --restart=Never --rm -i --quiet \\
          --pod-running-timeout=60s --command -- sh -c "$PROBE" probe "$host" "$port" \\
          2&gt;/dev/null | tail -1)
  case "$res" in OPEN|REFUSED) got=allow ;; TIMEOUT) got=deny ;; *) got="error:$res" ;; esac
  if [ "$got" = "$expect" ]; then
    echo "ok    $name ($res)"; cases="$cases&lt;testcase name=\\"$name\\"/&gt;"
  else
    echo "FAIL  $name expected=$expect got=$got ($res)"; fails=$((fails+1))
    cases="$cases&lt;testcase name=\\"$name\\"&gt;&lt;failure message=\\"expected $expect got $got\\"/&gt;&lt;/testcase&gt;"
  fi
done
echo "&lt;testsuite name=\\"isolation\\" tests=\\"$n\\" failures=\\"$fails\\"&gt;$cases&lt;/testsuite&gt;" &gt; junit.xml
[ "$fails" -eq 0 ]</pre>
<p>והנה ריצה מול cluster שיש בו כמה בעיות. נסה להסביר את שני הכשלים לפני שאתה ממשיך:</p>
<pre>ok    checkout-to-ledger (OPEN)
FAIL  marketing-to-ledger expected=deny got=allow (OPEN)
ok    checkout-to-imds (TIMEOUT)
FAIL  checkout-to-internet expected=deny got=error:DNS_FAIL (DNS_FAIL)</pre>
<p>הראשון הוא חור אמיתי בבידוד: marketing הגיע ל-ledger. השני הוא דבר אחר. ה-probe לא הצליח לפתור את השם <code>example.org</code>, ולכן הוא אף פעם לא ניסה להתחבר והשורה לא מוכיחה כלום. אולי ה-DNS חסום בכוונה, וזה בסדר, אבל אז כוון את השורה לכתובת IP, כדי שהיא תבדוק את ה-firewall ולא את ה-DNS.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-admission control עלול לדחות את ה-probe. ה-image של netshoot רץ כ-root, והרמה <code>restricted</code> של Pod Security אוסרת את זה. או שתתעד חריגה ל-probes, או שתשתמש ב-<code>--overrides</code> כדי להגדיר <code>runAsNonRoot</code> עם image שעובד בלי root. ושמור על probes קצרי חיים: <code>--rm</code> ו-timeout דואגים שריצה תקועה לא תשאיר מאחור Pod-ים מתחזים.</blockquote>
<p>ה-probe מוצא חור שכבר פתוח. היה אפשר לראות אותו מוקדם יותר, ב-PR שפתח אותו?</p>`
        )
      },
      {
        h: T("Catching the hole in the pull request", "לתפוס את החור כבר ב-pull request"),
        body: T(
          `<p>A probe tells you what the cluster does <em>now</em>. <strong>Static analysis</strong> reads the policy files and tells you what a change <em>will</em> do, without any cluster. You want both.</p>
<p><strong>Policy Assistant</strong> is a tool for this. It lives in the <code>kubernetes-sigs/network-policy-api</code> repository, and comes from an earlier project called Cyclonus. It reads NetworkPolicy, AdminNetworkPolicy and BaselineAdminNetworkPolicy, from files or from a cluster, and simulates what happens to traffic that you describe. The second command here is the interesting one; look at its last column:</p>
<pre>$ policy-assistant analyze --mode explain --policy-path k8s/policies/
# a table: per subject (namespace/pod selector), ingress/egress, peers, ports, action

$ policy-assistant analyze --mode walkthrough --policy-path k8s/policies/ \\
    --traffic-path ci/traffic.json
| TRAFFIC                                        | VERDICT | INGRESS WALKTHROUGH                      |
| marketing/[netpol-role=web] -&gt; payments/...:8080 | Denied  | [NPv1] Dropped (payments/default-deny)   |
| shop/[netpol-role=checkout] -&gt; payments/...:8080 | Allowed | [NPv1] Allowed (payments/allow-checkout) |</pre>
<p>You don't only get "Denied". You also see <em>which</em> policy decided. In a code review that's very valuable: "this PR changes the verdict for marketing to ledger from Dropped to Allowed, because of rule X". The project is young, with early releases only, so pin the version and treat it as a helper, not as your only gate.</p>
<p>Both checks assume that your CNI, the network plugin of the cluster, enforces policies correctly. Two other suites test that assumption. The Kubernetes e2e suite has a group of NetworkPolicy tests, <code>[sig-network] Netpol</code>, which you run when you change or upgrade the CNI, and not every night. And on Cilium, <code>cilium connectivity test</code> starts its own client and server Pods and checks connectivity and enforcement, which is useful after a cluster upgrade.</p>
<blockquote>💡 Real world: the static check catches "the YAML says allow". The live probe catches "the CNI on three new nodes doesn't enforce anything because the agent crashed". Incidents come from both sides, so run static analysis on every PR, and live probes every night and after every change to the network configuration.</blockquote>
<p>Everything until now was inside Kubernetes. The database isn't, so who guards the way there?</p>`,
          `<p>ה-probe אומר לך מה ה-cluster עושה <em>עכשיו</em>. <strong>ניתוח סטטי</strong> קורא את קובצי ה-policy ואומר לך מה שינוי <em>יעשה</em>, בלי שום cluster. כדאי שיהיו לך שניהם.</p>
<p><strong>Policy Assistant</strong> הוא כלי שעושה את זה. הוא נמצא ב-repository בשם <code>kubernetes-sigs/network-policy-api</code>, והגיע מפרויקט קודם שנקרא Cyclonus. הוא קורא NetworkPolicy, AdminNetworkPolicy ו-BaselineAdminNetworkPolicy, מקבצים או מ-cluster, ומדמה מה קורה לתעבורה שאתה מתאר. הפקודה השנייה כאן היא המעניינת; הסתכל על העמודה האחרונה שלה:</p>
<pre>$ policy-assistant analyze --mode explain --policy-path k8s/policies/
# a table: per subject (namespace/pod selector), ingress/egress, peers, ports, action

$ policy-assistant analyze --mode walkthrough --policy-path k8s/policies/ \\
    --traffic-path ci/traffic.json
| TRAFFIC                                        | VERDICT | INGRESS WALKTHROUGH                      |
| marketing/[netpol-role=web] -&gt; payments/...:8080 | Denied  | [NPv1] Dropped (payments/default-deny)   |
| shop/[netpol-role=checkout] -&gt; payments/...:8080 | Allowed | [NPv1] Allowed (payments/allow-checkout) |</pre>
<p>אתה לא מקבל רק "Denied". אתה רואה גם <em>איזה</em> policy החליט. ב-code review זה שווה הרבה: "ה-PR הזה משנה את ההחלטה על תעבורה מ-marketing אל ledger מ-Dropped ל-Allowed, בגלל חוק X". הפרויקט צעיר, עם גרסאות מוקדמות בלבד, אז נעל גרסה והתייחס אליו כעזר, ולא כשער היחיד שלך.</p>
<p>שתי הבדיקות מניחות שה-CNI שלך, ה-plugin של הרשת ב-cluster, אוכף policies נכון. שתי חבילות אחרות בודקות את ההנחה הזאת. בחבילת ה-e2e של Kubernetes יש קבוצה של בדיקות NetworkPolicy בשם <code>[sig-network] Netpol</code>, שמריצים כשמחליפים או משדרגים CNI, ולא כל לילה. וב-Cilium, הפקודה <code>cilium connectivity test</code> מרימה Pod-ים משלה, client ו-server, ובודקת קישוריות ואכיפה, וזה שימושי אחרי שדרוג של cluster.</p>
<blockquote>💡 מהשטח: הבדיקה הסטטית תופסת "ה-YAML אומר allow". ה-probe החי תופס "ה-CNI על שלושה nodes חדשים לא אוכף כלום כי ה-agent קרס". תקלות מגיעות משני הכיוונים, אז הרץ ניתוח סטטי בכל PR, ו-probes חיים כל לילה ואחרי כל שינוי בהגדרות הרשת.</blockquote>
<p>כל מה שראינו עד עכשיו היה בתוך Kubernetes. ה-database לא נמצא שם, אז מי שומר על הדרך אליו?</p>`
        )
      },
      {
        h: T("The rows below Kubernetes: asking the cloud", "השורות שמתחת ל-Kubernetes: שואלים את הענן"),
        body: T(
          `<p>Some rows describe paths between networks: a subnet and a database, two peered VNets, an office range and a VPC. Each cloud has an API that answers "can A reach B on port P?", and all three fit in the same CI job. They don't answer in the same <em>way</em>, though. Look at the third column:</p>
<table>
<tr><th>Cloud</th><th>Tool</th><th>How it decides</th><th>Result field</th></tr>
<tr><td>AWS</td><td>VPC Reachability Analyzer</td><td>static analysis of routes, SGs, NACLs, gateways; no packets sent</td><td><code>NetworkPathFound</code> true/false + <code>ExplanationCode</code></td></tr>
<tr><td>Azure</td><td>Network Watcher connection troubleshoot</td><td>real probes sent from the source VM (VM must be running)</td><td><code>connectionStatus</code> Reachable/Unreachable</td></tr>
<tr><td>GCP</td><td>Connectivity Tests (Network Intelligence Center)</td><td>configuration analysis, plus live data-plane checks for some paths</td><td><code>reachabilityDetails.result</code> REACHABLE/UNREACHABLE/AMBIGUOUS/UNDETERMINED</td></tr>
</table>
<p>AWS reads the configuration and sends nothing. Azure sends real probes, so the source VM must be running. GCP analyzes the configuration and also tests some of the paths with real packets. Here is one check on each; look for the one-word answer at the end of each block:</p>
<pre># AWS: create the path once, re-analyze it every run
aws ec2 create-network-insights-path --source eni-0a1b2c3d4e5f60718 \\
  --destination eni-0f9e8d7c6b5a49382 --protocol tcp --destination-port 5432 \\
  --query NetworkInsightsPath.NetworkInsightsPathId --output text      # nip-...
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0abc123def456789 \\
  --query NetworkInsightsAnalysis.NetworkInsightsAnalysisId --output text   # nia-...
aws ec2 describe-network-insights-analyses --network-insights-analysis-ids nia-0abc123def456789 \\
  --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[0].ExplanationCode]' --output text
succeeded   False   ENI_SG_RULES_MISMATCH

# Azure: probe from a running VM
az network watcher test-connectivity -g rg-app --source-resource vm-web-01 \\
  --dest-address 10.20.2.4 --dest-port 5432 --protocol Tcp --query connectionStatus -o tsv
Unreachable

# GCP: create once, rerun every time
gcloud network-management connectivity-tests create web-to-db \\
  --source-instance=projects/acme-prod/zones/europe-west1-b/instances/web-1 \\
  --destination-ip-address=10.20.0.5 --destination-port=5432 --protocol=TCP
gcloud network-management connectivity-tests rerun web-to-db
gcloud network-management connectivity-tests describe web-to-db \\
  --format='value(reachabilityDetails.result)'
REACHABLE</pre>
<p>AWS even says why the path is closed: <code>ENI_SG_RULES_MISMATCH</code> means that a security group doesn't allow it. In the runner, translate each answer to the same allow or deny, and compare it with <code>expect</code> as in the cluster rows. An AWS analysis takes from seconds to a few minutes, so check <code>Status</code> until it's no longer <code>running</code>. Reachability Analyzer and Connectivity Tests are billed per analysis or test, so check the 10-30 paths that matter, and not every pair.</p>
<blockquote>💡 Real world: when the static answer is "reachable" and a live connection times out on the same path, you've found something. Usually the traffic is dropped by a thing that the analyzer can't see: a firewall on the host (nftables, Windows Firewall), a third-party appliance, or the database's own allowlist.</blockquote>
<p>All the parts work when you run them by hand. How do we make sure that they run when nobody is thinking about them?</p>`,
          `<p>חלק מהשורות מתארות נתיבים בין רשתות: subnet ו-database, שני VNets עם peering, טווח של המשרד ו-VPC. לכל ענן יש API שעונה על השאלה "האם A מגיע ל-B ב-port P?", ושלושתם נכנסים לאותו job של CI. אבל הם לא עונים באותה <em>דרך</em>. הסתכל על העמודה השלישית:</p>
<table>
<tr><th>ענן</th><th>כלי</th><th>איך הוא מחליט</th><th>שדה התוצאה</th></tr>
<tr><td>AWS</td><td>VPC Reachability Analyzer</td><td>ניתוח סטטי של routes, SGs, NACLs ו-gateways; לא נשלחים packets</td><td><code>NetworkPathFound</code> true/false ועוד <code>ExplanationCode</code></td></tr>
<tr><td>Azure</td><td>Network Watcher connection troubleshoot</td><td>probes אמיתיים שנשלחים מה-VM המקור (ה-VM חייב לרוץ)</td><td><code>connectionStatus</code> Reachable/Unreachable</td></tr>
<tr><td>GCP</td><td>Connectivity Tests (Network Intelligence Center)</td><td>ניתוח קונפיגורציה, ועוד בדיקות data plane חיות לחלק מהנתיבים</td><td><code>reachabilityDetails.result</code> REACHABLE/UNREACHABLE/AMBIGUOUS/UNDETERMINED</td></tr>
</table>
<p>AWS קורא את ההגדרות ולא שולח כלום. Azure שולח probes אמיתיים, ולכן ה-VM של המקור חייב לרוץ. GCP מנתח את ההגדרות, וגם בודק חלק מהנתיבים עם packets אמיתיים. הנה בדיקה אחת בכל ענן; חפש את התשובה הקצרה בסוף של כל בלוק:</p>
<pre># AWS: create the path once, re-analyze it every run
aws ec2 create-network-insights-path --source eni-0a1b2c3d4e5f60718 \\
  --destination eni-0f9e8d7c6b5a49382 --protocol tcp --destination-port 5432 \\
  --query NetworkInsightsPath.NetworkInsightsPathId --output text      # nip-...
aws ec2 start-network-insights-analysis --network-insights-path-id nip-0abc123def456789 \\
  --query NetworkInsightsAnalysis.NetworkInsightsAnalysisId --output text   # nia-...
aws ec2 describe-network-insights-analyses --network-insights-analysis-ids nia-0abc123def456789 \\
  --query 'NetworkInsightsAnalyses[0].[Status,NetworkPathFound,Explanations[0].ExplanationCode]' --output text
succeeded   False   ENI_SG_RULES_MISMATCH

# Azure: probe from a running VM
az network watcher test-connectivity -g rg-app --source-resource vm-web-01 \\
  --dest-address 10.20.2.4 --dest-port 5432 --protocol Tcp --query connectionStatus -o tsv
Unreachable

# GCP: create once, rerun every time
gcloud network-management connectivity-tests create web-to-db \\
  --source-instance=projects/acme-prod/zones/europe-west1-b/instances/web-1 \\
  --destination-ip-address=10.20.0.5 --destination-port=5432 --protocol=TCP
gcloud network-management connectivity-tests rerun web-to-db
gcloud network-management connectivity-tests describe web-to-db \\
  --format='value(reachabilityDetails.result)'
REACHABLE</pre>
<p>AWS אפילו אומר למה הנתיב סגור: <code>ENI_SG_RULES_MISMATCH</code> אומר ש-security group לא מרשה אותו. ב-runner, תרגם כל תשובה לאותו allow או deny, והשווה אותה ל-<code>expect</code> כמו בשורות של ה-cluster. ניתוח ב-AWS לוקח בין שניות לכמה דקות, אז בדוק את <code>Status</code> עד שהוא כבר לא <code>running</code>. על Reachability Analyzer ועל Connectivity Tests משלמים לפי ניתוח או בדיקה, אז בדוק את 10 עד 30 הנתיבים שחשובים, ולא כל זוג.</p>
<blockquote>💡 מהשטח: כשהתשובה הסטטית היא "reachable" וחיבור חי על אותו נתיב מקבל timeout, מצאת משהו. בדרך כלל זורק את התעבורה דבר שה-analyzer לא רואה: firewall על ה-host (כמו nftables או Windows Firewall), appliance של צד שלישי, או ה-allowlist של ה-database עצמו.</blockquote>
<p>כל החלקים עובדים כשמריצים אותם ידנית. איך דואגים שהם ירוצו כשאף אחד לא חושב עליהם?</p>`
        )
      },
      {
        h: T("Every night, and after every network change", "כל לילה, ואחרי כל שינוי ברשת"),
        body: T(
          `<p>A suite that runs when somebody remembers is only a document. Three triggers turn it into a control. A nightly schedule catches drift and changes made in the console. A push to the network files catches your own changes. And a run after every infrastructure apply catches what Terraform did. All three are in the <code>on</code> part of this workflow:</p>
<pre># .github/workflows/isolation-matrix.yml
name: isolation-matrix
on:
  schedule: [{ cron: "0 2 * * *" }]            # nightly, 02:00 UTC
  push:
    branches: [main]
    paths: ["k8s/policies/**", "network/**", "matrix.yaml"]
  workflow_run:
    workflows: ["terraform-apply"]
    types: [completed]
  workflow_dispatch: {}
permissions: { id-token: write, contents: read }  # OIDC to the cloud, no stored secrets
jobs:
  matrix:
    runs-on: [self-hosted, prod-network]       # must reach the API server and the VPCs
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: \${{ vars.AZ_CLIENT_ID }}
          tenant-id: \${{ vars.AZ_TENANT_ID }}
          subscription-id: \${{ vars.AZ_SUB_ID }}
      - run: az aks get-credentials -g rg-app -n aks-prod-weu --overwrite-existing
      - run: ./ci/run-matrix.sh matrix.yaml
      - run: ./ci/run-cloud-paths.sh matrix.yaml
      - uses: actions/upload-artifact@v4
        if: always()
        with: { name: isolation-junit, path: junit.xml }</pre>
<p>The job needs a self-hosted runner, because it must be able to reach the API server and the VPCs. The results are uploaded with <code>if: always()</code>, so you have them also when the suite fails, which is when you need them.</p>
<p>A suite like this lives as long as people believe it. Four habits help:</p>
<ul>
<li><strong>Don't retry everything the same way.</strong> An expected <em>allow</em> that timed out may be a passing problem, so retry it once. An expected <em>deny</em> that came back <em>allow</em> is never a passing problem: fail, and page the owner.</li>
<li><strong>Send each failure to the owner of the row</strong>, not to a shared channel that nobody reads.</li>
<li><strong>Stay under 10 minutes.</strong> Run rows in parallel per namespace, and reuse the cloud paths instead of creating them each time.</li>
<li><strong>Test the test.</strong> Once a quarter, open one deny row in staging on purpose, and check that the suite turns red.</li>
</ul>
<blockquote>⚠️ Production tip: the runner needs permission to create Pods in every source namespace. Give its identity a narrow Role there (create and delete Pods, pods/attach, nothing else), and not cluster-admin. A test identity with cluster-admin is an attractive target.</blockquote>
<p>So one morning there's a red row in your inbox. What now?</p>`,
          `<p>חבילה שרצה כשמישהו נזכר היא רק מסמך. שלושה triggers הופכים אותה לבקרה. לוח זמנים לילי תופס drift ושינויים שנעשו ב-console. Push לקבצים של הרשת תופס את השינויים שלך. והרצה אחרי כל apply של תשתית תופסת את מה ש-Terraform עשה. שלושתם נמצאים בחלק <code>on</code> של ה-workflow הזה:</p>
<pre># .github/workflows/isolation-matrix.yml
name: isolation-matrix
on:
  schedule: [{ cron: "0 2 * * *" }]            # nightly, 02:00 UTC
  push:
    branches: [main]
    paths: ["k8s/policies/**", "network/**", "matrix.yaml"]
  workflow_run:
    workflows: ["terraform-apply"]
    types: [completed]
  workflow_dispatch: {}
permissions: { id-token: write, contents: read }  # OIDC to the cloud, no stored secrets
jobs:
  matrix:
    runs-on: [self-hosted, prod-network]       # must reach the API server and the VPCs
    steps:
      - uses: actions/checkout@v4
      - uses: azure/login@v2
        with:
          client-id: \${{ vars.AZ_CLIENT_ID }}
          tenant-id: \${{ vars.AZ_TENANT_ID }}
          subscription-id: \${{ vars.AZ_SUB_ID }}
      - run: az aks get-credentials -g rg-app -n aks-prod-weu --overwrite-existing
      - run: ./ci/run-matrix.sh matrix.yaml
      - run: ./ci/run-cloud-paths.sh matrix.yaml
      - uses: actions/upload-artifact@v4
        if: always()
        with: { name: isolation-junit, path: junit.xml }</pre>
<p>ה-job צריך runner בניהול עצמי, כי הוא חייב להגיע ל-API server ול-VPCs. התוצאות עולות עם <code>if: always()</code>, כך שהן אצלך גם כשהחבילה נכשלת, ואז בדיוק צריך אותן.</p>
<p>חבילה כזאת חיה כל עוד מאמינים לה. ארבעה הרגלים עוזרים:</p>
<ul>
<li><strong>לא עושים retry להכול באותה צורה.</strong> <em>allow</em> צפוי שקיבל timeout אולי הוא בעיה חולפת, אז מנסים שוב פעם אחת. <em>deny</em> צפוי שחזר כ-<em>allow</em> הוא אף פעם לא בעיה חולפת: נכשלים, ומקפיצים את ה-owner.</li>
<li><strong>שולחים כל כישלון ל-owner של השורה</strong>, לא לערוץ משותף שאף אחד לא קורא.</li>
<li><strong>נשארים מתחת ל-10 דקות.</strong> מריצים שורות במקביל לפי namespace, ומשתמשים שוב בנתיבים של הענן במקום ליצור אותם בכל פעם.</li>
<li><strong>בודקים את הבדיקה.</strong> פעם ברבעון פותחים בכוונה שורת deny אחת ב-staging, ומוודאים שהחבילה נעשית אדומה.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ה-runner צריך הרשאה ליצור Pod-ים בכל namespace של מקור. תן לזהות שלו שם Role צר (create ו-delete ל-Pods, pods/attach, ולא יותר), ולא cluster-admin. זהות בדיקות עם cluster-admin היא מטרה מפתה.</blockquote>
<p>אז בוקר אחד מחכה לך שורה אדומה. מה עכשיו?</p>`
        )
      },
      {
        h: T("Reading a red row", "לקרוא שורה אדומה"),
        body: T(
          `<p>The suite is worth its cost only if the person on call can get from a red row to a cause within minutes. Most failures belong to a few patterns. Find yours in the first column, and begin with the check in the last one:</p>
<table>
<tr><th>Symptom</th><th>Most likely cause</th><th>First check</th></tr>
<tr><td>expected deny, got allow (OPEN)</td><td>a new or widened policy, a policy deleted, a namespace missing its default-deny, or a CNI not enforcing on some nodes</td><td><code>git log -p k8s/policies/</code> since the last green run; <code>kubectl get netpol -n &lt;ns&gt;</code>; which node the probe ran on</td></tr>
<tr><td>expected deny, got REFUSED</td><td>the packet reached the host; something answered with RST (no listener, or a REJECT rule)</td><td>treat as allow at network level unless you know a REJECT is in the path</td></tr>
<tr><td>expected allow, got TIMEOUT</td><td>missing egress rule (often DNS: UDP and TCP 53 to kube-dns), labels on the probe don't match the policy, or a new cloud firewall rule</td><td>compare probe labels with the policy's <code>podSelector</code>; check the egress policy of the <em>source</em> namespace</td></tr>
<tr><td>DNS_FAIL</td><td>egress to DNS blocked for the probe, wrong name, or CoreDNS trouble</td><td>run the row against an IP; <code>kubectl -n kube-system logs deploy/coredns</code></td></tr>
<tr><td>flaky: passes on retry</td><td>policy just applied (enforcement takes a moment), or one node behaves differently</td><td>record the node name per probe; a pattern on one node points to the CNI agent there</td></tr>
<tr><td>cloud static says reachable, live probe says timeout</td><td>something outside the analyzer's model: host firewall, appliance, DB allowlist</td><td>flow logs on the destination subnet for REJECT/DROP</td></tr>
</table>
<p>The first row of the table is the urgent one. An unexpected allow means that something can reach a place it shouldn't. An unexpected timeout is usually a broken service, which is annoying but not a hole.</p>
<p>One small addition makes diagnosis much faster: save the name of the node with every result (<code>kubectl get pod -o wide</code> before the Pod is deleted, or <code>--overrides</code> with a nodeSelector for a targeted run). "Fails only on nodes from the new node pool" takes five minutes to diagnose. "Fails sometimes" takes a week.</p>
<blockquote>💡 Real world: keep a short history, for example the last 30 JUnit files. During an incident the question isn't "is it red?" but "since when?", and the answer usually points straight at the change that caused it.</blockquote>
<p>Now imagine the auditor again. You no longer say "I wrote the policy". You open last night's report, show the row "marketing to ledger, expected deny, got a timeout", and the thirty nights before it. If you don't have such policies yet, start with <a href="#/lesson/iso-4-k8s-networkpolicy">Kubernetes NetworkPolicy</a>. If you do, write your first five rows today, and make at least three of them deny.</p>`,
          `<p>החבילה מצדיקה את עצמה רק אם מי שב-on-call יכול להגיע משורה אדומה לסיבה תוך דקות. רוב הכשלים שייכים לכמה דפוסים. מצא את שלך בעמודה הראשונה, והתחל מהבדיקה שבעמודה האחרונה:</p>
<table>
<tr><th>סימפטום</th><th>הסיבה הסבירה</th><th>בדיקה ראשונה</th></tr>
<tr><td>ציפינו ל-deny, קיבלנו allow (OPEN)</td><td>policy חדש או מורחב, policy שנמחק, namespace בלי default-deny, או CNI שלא אוכף על חלק מה-nodes</td><td><code>git log -p k8s/policies/</code> מאז הריצה הירוקה האחרונה; <code>kubectl get netpol -n &lt;ns&gt;</code>; על איזה node רץ ה-probe</td></tr>
<tr><td>ציפינו ל-deny, קיבלנו REFUSED</td><td>ה-packet הגיע ל-host; משהו ענה ב-RST (אין מאזין, או חוק REJECT)</td><td>מתייחסים לזה כ-allow ברמת הרשת, אלא אם ידוע שיש REJECT בדרך</td></tr>
<tr><td>ציפינו ל-allow, קיבלנו TIMEOUT</td><td>חסר חוק egress (הרבה פעמים DNS: UDP ו-TCP 53 ל-kube-dns), ה-labels של ה-probe לא תואמים ל-policy, או חוק firewall חדש בענן</td><td>משווים את ה-labels של ה-probe ל-<code>podSelector</code> של ה-policy; בודקים את ה-egress policy של ה-namespace <em>המקור</em></td></tr>
<tr><td>DNS_FAIL</td><td>יציאה ל-DNS חסומה ל-probe, שם שגוי, או בעיה ב-CoreDNS</td><td>מריצים את השורה מול IP; <code>kubectl -n kube-system logs deploy/coredns</code></td></tr>
<tr><td>לא יציב: עובר בניסיון חוזר</td><td>ה-policy בדיוק הוחל (האכיפה לוקחת רגע), או node אחד מתנהג אחרת</td><td>שומרים את שם ה-node לכל probe; דפוס על node אחד מצביע על ה-agent של ה-CNI שם</td></tr>
<tr><td>ניתוח סטטי בענן אומר reachable, probe חי אומר timeout</td><td>משהו מחוץ למודל של ה-analyzer: firewall על ה-host, appliance, allowlist של ה-DB</td><td>flow logs על ה-subnet של היעד, לחפש REJECT או DROP</td></tr>
</table>
<p>השורה הראשונה בטבלה היא הדחופה. allow לא צפוי אומר שמשהו יכול להגיע למקום שאסור לו. timeout לא צפוי הוא בדרך כלל שירות שבור, וזה מציק אבל זה לא חור.</p>
<p>תוספת קטנה אחת מזרזת מאוד את האבחון: שמור את שם ה-node עם כל תוצאה (<code>kubectl get pod -o wide</code> לפני שה-Pod נמחק, או <code>--overrides</code> עם nodeSelector לריצה ממוקדת). "נכשל רק על nodes מה-node pool החדש" זה אבחון של חמש דקות. "נכשל לפעמים" זה שבוע.</p>
<blockquote>💡 מהשטח: שמור היסטוריה קצרה, למשל את 30 קבצי ה-JUnit האחרונים. השאלה בזמן תקלה היא לא "האם זה אדום?" אלא "ממתי?", והתשובה בדרך כלל מצביעה ישר על השינוי שגרם לזה.</blockquote>
<p>עכשיו דמיין שוב את המבקר. אתה כבר לא אומר "כתבתי את ה-policy". אתה פותח את הדוח של הלילה האחרון, מראה את השורה של marketing אל ledger, שבה הציפייה היא deny והתוצאה timeout, ואת שלושים הלילות שלפניו. אם עדיין אין לך policies כאלה, התחל <a href="#/lesson/iso-4-k8s-networkpolicy">בשיעור על NetworkPolicy</a>. אם יש, כתוב היום את חמש השורות הראשונות שלך, ודאג שלפחות שלוש מהן יהיו deny.</p>`
        )
      }
    ],
    diagram:
`             matrix.yaml (from, to, port, expect, owner, why)
                    |
   +----------------+-----------------+---------------------+
   |                                  |                     |
 PR: static                     nightly + on change    nightly + on change
 policy-assistant walkthrough   probe Pods per row     cloud path checks
 (no cluster needed)            OPEN / REFUSED /       AWS Reachability Analyzer
                                TIMEOUT / DNS_FAIL     Azure test-connectivity
                                    |                  GCP Connectivity Tests
                                    +---------+-----------+
                                              |
                               compare with expect -> junit.xml
                               deny->allow = page owner (never retried)
                               allow->timeout = retry once, then fail`,
    handsOn: [
      { cmd: "kubectl run netprobe-1 -n marketing --labels=netpol-role=web,netprobe=true --image=nicolaka/netshoot --restart=Never --rm -i --quiet --command -- nc -zv -w 3 ledger.payments.svc.cluster.local 8080", what: T("One matrix row by hand: impersonate a marketing Pod and try the ledger. 'timed out' means deny, 'succeeded' or 'open' means allow, 'refused' means the packet arrived.", "שורה אחת מהמטריצה ידנית: מתחזים ל-Pod של marketing ומנסים את ה-ledger. 'timed out' אומר deny, 'succeeded' או 'open' אומר allow, ו-'refused' אומר שה-packet הגיע.") },
      { cmd: "yq '.tests[] | [.name, .from.namespace, .to.host, .to.port, .expect] | @tsv' matrix.yaml", what: T("List the matrix as a table to review it in a PR: every deny row should have a reason and an owner.", "מציגים את המטריצה כטבלה כדי לעבור עליה ב-PR: לכל שורת deny צריכה להיות סיבה ו-owner.") },
      { cmd: "policy-assistant analyze --mode walkthrough --policy-path k8s/policies/ --traffic-path ci/traffic.json", what: T("Simulate the verdicts for your flows from the policy files only, no cluster needed, and see which policy decided each one.", "מדמים את ההחלטות עבור הזרימות שלך רק מקבצי ה-policy, בלי cluster, ורואים איזה policy החליט בכל אחת.") },
      { cmd: "az network watcher test-connectivity -g rg-app --source-resource vm-web-01 --dest-address 10.20.2.4 --dest-port 5432 --protocol Tcp --query connectionStatus -o tsv", what: T("Azure path check from a running VM to the database port. Map Reachable/Unreachable onto allow/deny in the runner.", "בדיקת נתיב ב-Azure מ-VM שרץ אל ה-port של ה-database. ב-runner ממפים Reachable/Unreachable ל-allow/deny.") },
      { cmd: "gcloud network-management connectivity-tests rerun web-to-db && gcloud network-management connectivity-tests describe web-to-db --format='value(reachabilityDetails.result)'", what: T("Re-run an existing GCP Connectivity Test and print only the verdict (REACHABLE, UNREACHABLE, AMBIGUOUS or UNDETERMINED).", "מריצים מחדש Connectivity Test קיים ב-GCP ומדפיסים רק את ההכרעה (REACHABLE, UNREACHABLE, AMBIGUOUS או UNDETERMINED).") }
    ],
    mnemonic: T(
      "Open, Refused, Timeout, DNS: only Timeout is a deny, only DNS is a broken test. Static in the PR, live every night, and a deny that opens is never a flake.",
      "Open, Refused, Timeout, DNS: רק Timeout הוא deny, ורק DNS הוא בדיקה שבורה. סטטי ב-PR, חי כל לילה, ו-deny שנפתח אף פעם לא flake."
    ),
    pitfalls: [
      T("Treating 'connection refused' as blocked. A RST means the packet reached the host; the network allowed it. Only a timeout (drop) proves a deny.", "להתייחס ל-'connection refused' כחסום. RST אומר שה-packet הגיע ל-host; הרשת אפשרה אותו. רק timeout (drop) מוכיח deny."),
      T("Giving probe Pods the same labels the Service selects on. They join the Service's endpoints and receive real traffic for a few seconds; select policies by a dedicated role label instead.", "לתת ל-Pod-י ה-probe את אותם labels שה-Service בוחר לפיהם. הם מצטרפים ל-endpoints של ה-Service ומקבלים traffic אמיתי לכמה שניות; במקום זה בוחרים policies לפי label ייעודי של תפקיד."),
      T("Counting DNS failures as passes for deny rows. The row proved nothing about the firewall; target an IP or fix DNS egress so the test tests what it claims.", "לספור כשלי DNS כהצלחה בשורות deny. השורה לא הוכיחה כלום על ה-firewall; מכוונים ל-IP או מתקנים את יציאת ה-DNS, כדי שהבדיקה תבדוק את מה שהיא טוענת."),
      T("Auto-retrying every failure. Retrying an unexpected allow until it 'passes' hides intermittent enforcement, which is exactly the bug you most need to see.", "לעשות retry אוטומטי לכל כישלון. לנסות שוב allow לא צפוי עד שהוא 'עובר' מסתיר אכיפה לסירוגין, וזה בדיוק הבאג שהכי חשוב לך לראות.")
    ],
    interview: [
      {
        q: T("How would you continuously verify that NetworkPolicies still isolate the payments namespace?", "איך היית מוודא באופן רציף שה-NetworkPolicies עדיין מבודדים את ה-namespace של payments?"),
        a: T("Keep a connectivity matrix in Git next to the policies, with allow and deny rows and owners. In each PR, run static analysis (policy-assistant walkthrough) to see verdict changes. Nightly and after every network change, a runner launches short-lived probe Pods in each source namespace with the source's role labels, classifies OPEN/REFUSED/TIMEOUT/DNS_FAIL, compares with the expectation and publishes JUnit. A deny row that comes back allow pages the owner with no retry. Add cloud path checks for the database subnet, and record the node per probe to catch a CNI that isn't enforcing on some nodes.", "מחזיק connectivity matrix ב-Git ליד ה-policies, עם שורות allow ו-deny ו-owners. בכל PR מריץ ניתוח סטטי (walkthrough של policy-assistant) כדי לראות שינויים בהחלטות. כל לילה ואחרי כל שינוי רשת, runner מרים Pod-י probe קצרים בכל namespace מקור עם ה-labels של התפקיד, מסווג OPEN/REFUSED/TIMEOUT/DNS_FAIL, משווה לציפייה ומפרסם JUnit. שורת deny שחוזרת כ-allow מקפיצה את ה-owner בלי retry. מוסיף בדיקות נתיב בענן ל-subnet של ה-database, ושומר את ה-node לכל probe כדי לתפוס CNI שלא אוכף על חלק מה-nodes.")
      },
      {
        q: T("Reachability Analyzer says the path is reachable, but the app times out. What next?", "Reachability Analyzer אומר שהנתיב reachable, אבל האפליקציה מקבלת timeout. מה הלאה?"),
        a: T("The analyzer only models AWS network constructs (routes, SGs, NACLs, gateways). Something outside that model drops the traffic: an OS firewall on the target, a third-party appliance, the database's own allowlist, or the service simply not listening on that interface. Check VPC flow logs on the destination ENI (ACCEPT means the network delivered it), then the host: ss -lntp on the target, nftables/iptables rules, and the DB's network access config.", "ה-analyzer ממדל רק את רכיבי הרשת של AWS, כמו routes, SGs, NACLs ו-gateways, ולא שום דבר מעבר להם. משהו מחוץ למודל זורק את ה-traffic: firewall של מערכת ההפעלה ביעד, appliance של צד שלישי, ה-allowlist של ה-database עצמו, או שהשירות פשוט לא מאזין על ה-interface הזה. בודקים VPC flow logs על ה-ENI של היעד (ACCEPT אומר שהרשת מסרה), ואז את ה-host: ss -lntp ביעד, חוקי nftables/iptables, והגדרות הגישה ברשת של ה-DB.")
      }
    ],
    quiz: [
      {
        q: T("A deny row returns 'Connection refused'. What does that tell you?", "שורת deny מחזירה 'Connection refused'. מה זה אומר לך?"),
        options: [T("The policy dropped the packet, the test passed", "ה-policy זרק את ה-packet, הבדיקה עברה"), T("DNS is broken", "ה-DNS שבור"), T("The packet reached the host; the network did not block it", "ה-packet הגיע ל-host; הרשת לא חסמה אותו"), T("The probe Pod was rejected by admission", "ה-Pod של ה-probe נדחה ב-admission")],
        answer: 2,
        explain: T("A RST is an answer from the destination (or a REJECT rule). A policy drop looks like a timeout.", "RST הוא תשובה מהיעד (או מחוק REJECT). drop של policy נראה כמו timeout.")
      },
      {
        q: T("Why should NetworkPolicies select a dedicated label like netpol-role instead of app?", "למה NetworkPolicies צריכים לבחור label ייעודי כמו netpol-role במקום app?"),
        options: [T("Kubernetes forbids app in policies", "Kubernetes אוסר app ב-policies"), T("So probe Pods can impersonate a source without joining its Service endpoints", "כדי ש-Pod-י probe יוכלו להתחזות למקור בלי להצטרף ל-endpoints של ה-Service שלו"), T("It makes policies faster", "זה מאיץ את ה-policies"), T("Cilium requires it", "Cilium דורש את זה")],
        answer: 1,
        explain: T("A probe with app=checkout matches the checkout Service selector and receives real traffic. A role label used only by policies avoids that.", "probe עם app=checkout מתאים ל-selector של ה-Service של checkout ומקבל traffic אמיתי. label תפקיד שרק ה-policies משתמשים בו מונע את זה.")
      },
      {
        q: T("Which cloud tool sends real probes from a running source VM?", "איזה כלי ענן שולח probes אמיתיים מ-VM מקור שרץ?"),
        options: [T("Azure Network Watcher connection troubleshoot (az network watcher test-connectivity)", "Azure Network Watcher connection troubleshoot (az network watcher test-connectivity)"), T("AWS Reachability Analyzer", "AWS Reachability Analyzer"), T("policy-assistant", "policy-assistant"), T("AWS Config", "AWS Config")],
        answer: 0,
        explain: T("Azure's connection troubleshoot probes from the VM. Reachability Analyzer is pure static analysis, and policy-assistant simulates Kubernetes policies from files.", "ה-connection troubleshoot של Azure שולח probes מה-VM. Reachability Analyzer הוא ניתוח סטטי טהור, ו-policy-assistant מדמה policies של Kubernetes מקבצים.")
      },
      {
        q: T("What is the right retry policy for the suite?", "מה מדיניות ה-retry הנכונה לחבילה?"),
        options: [T("Retry every failure three times", "לנסות כל כישלון שלוש פעמים"), T("Never retry anything", "אף פעם לא לנסות שוב"), T("Retry only deny rows", "לנסות שוב רק שורות deny"), T("Retry an expected allow that timed out once; never retry a deny that came back allow", "לנסות פעם אחת allow צפוי שקיבל timeout; אף פעם לא לנסות שוב deny שחזר כ-allow")],
        answer: 3,
        explain: T("A timeout on an allowed path can be transient. An unexpected allow is a security finding, even if it only happens sometimes.", "timeout על נתיב מורשה יכול להיות זמני. allow לא צפוי הוא ממצא אבטחה, גם אם הוא קורה רק לפעמים.")
      }
    ],
    related: ["iso-8-prove-it", "iso-4-k8s-networkpolicy", "iso-0-map", "iso-3-l4-firewalls", "iso-7-egress", "terraform-production-workflow"]
  });
})();

(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 4. arm-templates-deep
  INFRA.lessons.push({
    id: "arm-templates-deep",
    track: "azure",
    order: 21,
    icon: "📜",
    level: 2,
    minutes: 15,
    title: T("ARM templates explained: structure, functions, scopes, deployment modes", "ARM templates לעומק: מבנה, פונקציות, scopes ומצבי deployment"),
    tldr: T(
      "An ARM template is the JSON that Azure Resource Manager actually executes: $schema, contentVersion, parameters, variables, functions, resources and outputs, with expressions in [brackets]. Bicep compiles to exactly this JSON. You still meet raw ARM in portal exports, Marketplace packages, Azure Policy and older repos, so learn to read it, know the Incremental vs Complete difference (Complete deletes what is not in the template and is being deprecated in favour of deployment stacks), and run what-if before every deploy.",
      "ARM template הוא ה-JSON ש-Azure Resource Manager באמת מריץ. יש בו שבעה מפתחות ($schema, contentVersion, parameters, variables, functions, resources ו-outputs) וביטויים בתוך סוגריים מרובעים. Bicep מתקמפל בדיוק ל-JSON הזה. עדיין תפגוש ARM גולמי ב-exports מה-portal, בחבילות Marketplace, ב-Azure Policy וב-repos ישנים, אז תלמד לקרוא אותו, תכיר את ההבדל בין Incremental ל-Complete (Complete מוחק את מה שלא בתבנית, והוא בתהליך הוצאה משימוש לטובת deployment stacks), ותריץ what-if לפני כל deploy."
    ),
    intro: T(
      `<p>You write your infrastructure in Bicep, and it's pleasant to read. Then a deployment fails with "InvalidTemplate ... line 1, column 2345". Your file has 60 lines, and line 1 is a comment. The same week a colleague sends you a file that they exported from the Azure portal: 900 lines of JSON, full of strings in square brackets.</p>
<p>Both are about the same thing, the <strong>ARM template</strong>. It's the only format that Azure Resource Manager really executes. Bicep is translated into it before every deployment, and the error speaks about the translation, not about your file.</p>
<p>In this lesson we'll learn to read that JSON. We'll take one template apart, see how it's evaluated and where Azure remembers it, and look closely at the one setting that can delete a whole resource group. By the end you'll know what to do with both the error and the 900 lines.</p>`,
      `<p>אתה כותב את התשתית ב-Bicep, וקל לקרוא אותה. ואז deployment נכשל עם "InvalidTemplate ... line 1, column 2345". בקובץ שלך יש 60 שורות, ושורה 1 היא הערה. באותו שבוע מישהו מהצוות שולח לך קובץ שיוצא מה-portal של Azure: 900 שורות של JSON, מלאות מחרוזות בסוגריים מרובעים.</p>
<p>שני המקרים עוסקים באותו דבר, ה-<strong>ARM template</strong>. זה הפורמט היחיד ש-Azure Resource Manager באמת מריץ. לפני כל deployment, ה-Bicep מתורגם אליו, והשגיאה מדברת על התרגום ולא על הקובץ שלך.</p>
<p>בשיעור הזה נלמד לקרוא את ה-JSON הזה. נפרק template אחד, נראה איך מחשבים אותו ואיפה Azure זוכר אותו, ונסתכל מקרוב על ההגדרה היחידה שיכולה למחוק resource group שלם. בסוף תדע מה לעשות גם עם השגיאה וגם עם 900 השורות.</p>`
    ),
    analogy: T(
      "Bicep is the recipe written by a chef for humans: short, readable, with notes. The ARM template is the same recipe printed as the factory's machine instructions: every gram, every step number, nothing implied. The factory (Azure Resource Manager) only reads the machine version. You'll write in the chef's language, but when the line stops at 3 AM, someone hands you the machine printout, and you need to read it.",
      "Bicep הוא המתכון שהשף כתב לבני אדם: קצר, קריא, עם הערות. ה-ARM template הוא אותו מתכון מודפס כהוראות מכונה של המפעל: כל גרם, כל מספר שלב, שום דבר לא משתמע. המפעל (Azure Resource Manager) קורא רק את גרסת המכונה. אתה תכתוב בשפה של השף, אבל כשקו הייצור נעצר ב-3 בלילה, מישהו יגיש לך את הדף של המכונה, ותצטרך לקרוא אותו."
    ),
    sections: [
      {
        h: T("Seven keys, and any template becomes readable", "שבעה מפתחות, וכל template נהיה קריא"),
        body: T(
          `<p>Every ARM template has the same shape at the top level, whether it has 40 lines or 900. Here is a complete one that creates a storage account. Don't read the details yet. Look only at the names of the outermost keys:</p>
<pre>{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "namePrefix": { "type": "string", "minLength": 3, "maxLength": 11,
                    "metadata": { "description": "Prefix for the storage account name" } },
    "location":   { "type": "string", "defaultValue": "[resourceGroup().location]" },
    "skuName":    { "type": "string", "defaultValue": "Standard_ZRS",
                    "allowedValues": [ "Standard_LRS", "Standard_ZRS", "Standard_GRS" ] }
  },
  "variables": {
    "storageName": "[toLower(concat(parameters('namePrefix'), uniqueString(resourceGroup().id)))]"
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2025-06-01",
      "name": "[variables('storageName')]",
      "location": "[parameters('location')]",
      "sku": { "name": "[parameters('skuName')]" },
      "kind": "StorageV2",
      "properties": {
        "minimumTlsVersion": "TLS1_2",
        "allowBlobPublicAccess": false,
        "supportsHttpsTrafficOnly": true
      }
    }
  ],
  "outputs": {
    "storageId":    { "type": "string",
                      "value": "[resourceId('Microsoft.Storage/storageAccounts', variables('storageName'))]" },
    "blobEndpoint": { "type": "string",
                      "value": "[reference(variables('storageName')).primaryEndpoints.blob]" }
  }
}</pre>
<p>You can already guess most of it: some inputs, a computed name, one resource, and two values that come back at the end. This is what each key holds:</p>
<table>
<tr><th>Key</th><th>What it holds</th></tr>
<tr><td><code>$schema</code>, <code>contentVersion</code></td><td>which template language (resource group scope here) and your own version string</td></tr>
<tr><td><code>parameters</code></td><td>inputs at deploy time, with type, defaults, allowed values, min/max</td></tr>
<tr><td><code>variables</code></td><td>values computed once from parameters (no <code>reference()</code> allowed here)</td></tr>
<tr><td><code>functions</code></td><td>optional user-defined functions</td></tr>
<tr><td><code>resources</code></td><td>what to create: type, apiVersion, name, location, properties</td></tr>
<tr><td><code>outputs</code></td><td>values returned after the deployment (never secrets)</td></tr>
</table>
<p>So when somebody sends you 900 lines, go straight to <code>resources</code> and read only the <code>type</code> of each one. That's the table of contents. A template also has limits: 4 MB after expansion, 256 parameters, 512 variables, 800 resources (including the ones that loops create) and 64 outputs.</p>
<blockquote>💡 Real world: <code>uniqueString(resourceGroup().id)</code> returns the same 13 characters every time for the same resource group. That makes a name globally unique <em>and</em> repeatable. It's also why the prefix is limited to 11 characters: the name of a storage account can have 24 at most.</blockquote>
<p>That function sat inside a string, between square brackets. What exactly happens to such strings?</p>`,
          `<p>לכל ARM template יש אותה צורה ברמה העליונה, בין אם יש בו 40 שורות או 900. הנה אחד שלם שיוצר storage account. אל תקרא עדיין את הפרטים. הסתכל רק על השמות של המפתחות החיצוניים:</p>
<pre>{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "namePrefix": { "type": "string", "minLength": 3, "maxLength": 11,
                    "metadata": { "description": "Prefix for the storage account name" } },
    "location":   { "type": "string", "defaultValue": "[resourceGroup().location]" },
    "skuName":    { "type": "string", "defaultValue": "Standard_ZRS",
                    "allowedValues": [ "Standard_LRS", "Standard_ZRS", "Standard_GRS" ] }
  },
  "variables": {
    "storageName": "[toLower(concat(parameters('namePrefix'), uniqueString(resourceGroup().id)))]"
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2025-06-01",
      "name": "[variables('storageName')]",
      "location": "[parameters('location')]",
      "sku": { "name": "[parameters('skuName')]" },
      "kind": "StorageV2",
      "properties": {
        "minimumTlsVersion": "TLS1_2",
        "allowBlobPublicAccess": false,
        "supportsHttpsTrafficOnly": true
      }
    }
  ],
  "outputs": {
    "storageId":    { "type": "string",
                      "value": "[resourceId('Microsoft.Storage/storageAccounts', variables('storageName'))]" },
    "blobEndpoint": { "type": "string",
                      "value": "[reference(variables('storageName')).primaryEndpoints.blob]" }
  }
}</pre>
<p>את רוב הדברים כבר אפשר לנחש: כמה קלטים, שם מחושב, משאב אחד, ושני ערכים שחוזרים בסוף. זה מה שכל מפתח מחזיק:</p>
<table>
<tr><th>מפתח</th><th>מה הוא מחזיק</th></tr>
<tr><td><code>$schema</code>, <code>contentVersion</code></td><td>איזו שפת template (כאן scope של resource group) ומחרוזת גרסה משלך</td></tr>
<tr><td><code>parameters</code></td><td>קלטים בזמן ה-deploy, עם type, ברירות מחדל, ערכים מותרים, מינימום ומקסימום</td></tr>
<tr><td><code>variables</code></td><td>ערכים שמחושבים פעם אחת מה-parameters (אסור <code>reference()</code> כאן)</td></tr>
<tr><td><code>functions</code></td><td>פונקציות שהמשתמש מגדיר, אופציונלי</td></tr>
<tr><td><code>resources</code></td><td>מה ליצור: type, apiVersion, name, location, properties</td></tr>
<tr><td><code>outputs</code></td><td>ערכים שחוזרים אחרי ה-deployment (אף פעם לא סודות)</td></tr>
</table>
<p>לכן כשמישהו שולח לך 900 שורות, לך ישר ל-<code>resources</code> וקרא רק את ה-<code>type</code> של כל אחד. זה תוכן העניינים. ל-template יש גם מגבלות: 4 MB אחרי הרחבה, 256 parameters, 512 variables, 800 resources (כולל אלה שלולאות יוצרות) ו-64 outputs.</p>
<blockquote>💡 מהשטח: הפונקציה <code>uniqueString(resourceGroup().id)</code> מחזירה את אותם 13 תווים בכל פעם לאותו resource group. כך השם ייחודי גלובלית <em>וגם</em> חוזר על עצמו. זו גם הסיבה שה-prefix מוגבל ל-11 תווים: בשם של storage account יכולים להיות 24 לכל היותר.</blockquote>
<p>הפונקציה הזאת ישבה בתוך מחרוזת, בין סוגריים מרובעים. מה בדיוק קורה למחרוזות כאלה?</p>`
        )
      },
      {
        h: T("Strings that are really code", "מחרוזות שהן בעצם קוד"),
        body: T(
          `<p>A string that begins with <code>[</code> and ends with <code>]</code> is an <strong>expression</strong>. Resource Manager calculates it and puts the result in its place. JSON has no variables and no functions of its own, so this is how they were added. A few functions cover most of the templates you'll meet:</p>
<table>
<tr><th>Function</th><th>Returns</th><th>Use it for</th></tr>
<tr><td><code>resourceId(type, name)</code></td><td>the full ID string, at template parse time</td><td>pointing at a resource (subnet ID for a NIC, dependsOn)</td></tr>
<tr><td><code>reference(name or id)</code></td><td>the <em>runtime</em> state of a deployed resource</td><td>reading endpoints, principal IDs; creates an implicit dependency</td></tr>
<tr><td><code>concat()</code>, <code>format()</code></td><td>joined strings</td><td>names: <code>format('vnet-{0}-{1}', env, region)</code></td></tr>
<tr><td><code>uniqueString()</code></td><td>13-char deterministic hash</td><td>globally unique, repeatable names</td></tr>
<tr><td><code>listKeys()</code></td><td>access keys of a resource</td><td>wiring a key into an app setting (prefer managed identity)</td></tr>
<tr><td><code>copyIndex()</code></td><td>current loop index</td><td>inside a <code>copy</code> loop</td></tr>
</table>
<p>The first two are easy to confuse, and the difference matters. <code>resourceId()</code> only builds a string, and it does that even if the resource doesn't exist. <code>reference()</code> asks for the real state of a resource that has been deployed, such as the address it received.</p>
<p>Why does it matter? Because Resource Manager deploys everything <strong>in parallel</strong> unless you tell it otherwise. In the next sample a loop creates several security groups, and the virtual network has to wait for them. Look for the name of the loop in both resources:</p>
<pre>{
  "type": "Microsoft.Network/networkSecurityGroups",
  "apiVersion": "2024-05-01",
  "name": "[format('nsg-{0}', parameters('tiers')[copyIndex()])]",
  "location": "[parameters('location')]",
  "copy": { "name": "nsgLoop", "count": "[length(parameters('tiers'))]",
            "mode": "Serial", "batchSize": 2 },
  "properties": { "securityRules": [] }
},
{
  "type": "Microsoft.Network/virtualNetworks",
  "apiVersion": "2024-05-01",
  "name": "[variables('vnetName')]",
  "location": "[parameters('location')]",
  "dependsOn": [ "nsgLoop" ],
  "properties": { ... }
}</pre>
<p><code>copy</code> creates one security group for each item in <code>tiers</code>, two at a time, and <code>dependsOn</code> makes the network wait for the whole loop. <code>reference()</code> and <code>listKeys()</code> add such a dependency by themselves. <code>resourceId()</code> doesn't, because it's just a string. If you forget a <code>dependsOn</code>, you get "resource not found" on some runs and not on others, depending on which resource was ready first.</p>
<blockquote>⚠️ Production tip: anyone with read access to the resource group can read the outputs and the deployment history. An output such as <code>listKeys(...).keys[0].value</code> leaves a storage key there for months. Pass secrets in <code>securestring</code> parameters, and never output them.</blockquote>
<p>The history, then, remembers more than people expect. Where is it, and what is it good for?</p>`,
          `<p>מחרוזת שמתחילה ב-<code>[</code> ונגמרת ב-<code>]</code> היא <strong>ביטוי</strong>. Resource Manager מחשב אותו ושם את התוצאה במקומו. ל-JSON אין משתנים ופונקציות משלו, וככה הוסיפו לו אותם. כמה פונקציות מכסות את רוב ה-templates שתפגוש:</p>
<table>
<tr><th>פונקציה</th><th>מחזירה</th><th>משתמשים בה ל</th></tr>
<tr><td><code>resourceId(type, name)</code></td><td>מחרוזת ה-ID המלאה, בזמן פענוח ה-template</td><td>הצבעה על משאב (ID של subnet ל-NIC, dependsOn)</td></tr>
<tr><td><code>reference(name or id)</code></td><td>המצב <em>בזמן ריצה</em> של משאב שכבר נפרס</td><td>קריאת endpoints ו-principal IDs; יוצרת תלות מרומזת</td></tr>
<tr><td><code>concat()</code>, <code>format()</code></td><td>מחרוזות מחוברות</td><td>שמות: <code>format('vnet-{0}-{1}', env, region)</code></td></tr>
<tr><td><code>uniqueString()</code></td><td>hash דטרמיניסטי של 13 תווים</td><td>שמות ייחודיים גלובלית וחוזרים</td></tr>
<tr><td><code>listKeys()</code></td><td>מפתחות הגישה של משאב</td><td>חיבור מפתח ל-app setting (עדיף managed identity)</td></tr>
<tr><td><code>copyIndex()</code></td><td>האינדקס הנוכחי בלולאה</td><td>בתוך לולאת <code>copy</code></td></tr>
</table>
<p>קל לבלבל בין שתי הראשונות, וההבדל חשוב. <code>resourceId()</code> רק בונה מחרוזת, והיא עושה את זה גם אם המשאב לא קיים. <code>reference()</code> מבקשת את המצב האמיתי של משאב שכבר נפרס, למשל הכתובת שהוא קיבל.</p>
<p>למה זה חשוב? כי Resource Manager פורס הכול <strong>במקביל</strong>, אלא אם אמרת לו אחרת. בדוגמה הבאה לולאה יוצרת כמה security groups, והרשת הווירטואלית צריכה לחכות להם. חפש את שם הלולאה בשני המשאבים:</p>
<pre>{
  "type": "Microsoft.Network/networkSecurityGroups",
  "apiVersion": "2024-05-01",
  "name": "[format('nsg-{0}', parameters('tiers')[copyIndex()])]",
  "location": "[parameters('location')]",
  "copy": { "name": "nsgLoop", "count": "[length(parameters('tiers'))]",
            "mode": "Serial", "batchSize": 2 },
  "properties": { "securityRules": [] }
},
{
  "type": "Microsoft.Network/virtualNetworks",
  "apiVersion": "2024-05-01",
  "name": "[variables('vnetName')]",
  "location": "[parameters('location')]",
  "dependsOn": [ "nsgLoop" ],
  "properties": { ... }
}</pre>
<p>ה-<code>copy</code> יוצר security group אחד לכל פריט ב-<code>tiers</code>, שניים בכל פעם, ו-<code>dependsOn</code> גורם לרשת לחכות לכל הלולאה. הפונקציות <code>reference()</code> ו-<code>listKeys()</code> מוסיפות תלות כזאת בעצמן. <code>resourceId()</code> לא, כי היא רק מחרוזת. אם שכחת <code>dependsOn</code>, תקבל "resource not found" בחלק מהריצות ובאחרות לא, תלוי איזה משאב היה מוכן קודם.</p>
<blockquote>⚠️ טיפ לפרודקשן: כל מי שיש לו הרשאת קריאה על ה-resource group יכול לקרוא את ה-outputs ואת היסטוריית ה-deployments. Output כמו <code>listKeys(...).keys[0].value</code> משאיר שם מפתח של storage לחודשים. העבר סודות ב-parameters מסוג <code>securestring</code>, ואף פעם אל תוציא אותם כ-output.</blockquote>
<p>כלומר ההיסטוריה זוכרת יותר ממה שמצפים. איפה היא נמצאת, ולמה היא טובה?</p>`
        )
      },
      {
        h: T("Every deployment leaves a record", "כל deployment משאיר רישום"),
        body: T(
          `<p>In Azure a deployment is itself a resource, of type <code>Microsoft.Resources/deployments</code>. It's created at a certain level, called the <strong>scope</strong>, and the scope decides what the template is allowed to create. There are four, from the narrowest to the widest:</p>
<table>
<tr><th>Scope</th><th>Command</th><th>Typical content</th></tr>
<tr><td>Resource group</td><td><code>az deployment group create -g rg-app ...</code></td><td>the workload: VNets, apps, databases</td></tr>
<tr><td>Subscription</td><td><code>az deployment sub create --location westeurope ...</code></td><td>resource groups, policy assignments, role assignments, budgets</td></tr>
<tr><td>Management group</td><td><code>az deployment mg create --management-group-id mg-platform ...</code></td><td>policy definitions and initiatives for many subscriptions</td></tr>
<tr><td>Tenant</td><td><code>az deployment tenant create --location westeurope ...</code></td><td>management groups themselves, rare and highly privileged</td></tr>
</table>
<p>Most of your work will be in the first. The JSON shows its scope in the schema address, for example <code>subscriptionDeploymentTemplate.json#</code>. How to write each scope is easier to see in <a href="#/lesson/bicep-deep">Bicep in depth</a>.</p>
<p>In daily work the more useful half is the <strong>history</strong>. The first command lists the past deployments of a resource group, the second downloads the exact template that one of them used, and the third goes back automatically when a deployment fails:</p>
<pre>$ az deployment group list -g rg-app \\
    --query "[].{name:name, state:properties.provisioningState, mode:properties.mode, at:properties.timestamp}" -o table
Name                     State      Mode         At
-----------------------  ---------  -----------  --------------------------
app-20261211-1412        Succeeded  Incremental  2026-12-11T14:12:09+00:00
app-20261210-0903        Succeeded  Incremental  2026-12-10T09:03:51+00:00

$ az deployment group export -g rg-app -n app-20261210-0903 &gt; last-good.json   # the exact template used
$ az deployment group create -g rg-app -f main.json --rollback-on-error        # on failure, redeploy last success</pre>
<p>So "what did this look like yesterday?" has a real answer, even if nobody kept the file. A resource group keeps up to 800 deployments, and Azure deletes the oldest when you get near the limit. Give deployments a meaningful name, such as the pipeline run ID or the commit SHA, and the history will also say who changed what and from which commit.</p>
<blockquote>💡 Real world: <code>--rollback-on-error</code> deploys the last successful template again. It restores the <em>configuration</em>. It can't bring back the data of a resource that was deleted.</blockquote>
<p>Notice the <code>Mode</code> column in that list. Both rows say Incremental. If you ever see the other value there, on a resource group that several teams share, it's worth asking about it today.</p>`,
          `<p>ב-Azure, גם deployment הוא משאב, מסוג <code>Microsoft.Resources/deployments</code>. הוא נוצר ברמה מסוימת, שנקראת <strong>scope</strong>, וה-scope קובע מה ה-template רשאי ליצור. יש ארבעה, מהצר לרחב:</p>
<table>
<tr><th>Scope</th><th>פקודה</th><th>תוכן טיפוסי</th></tr>
<tr><td>Resource group</td><td><code>az deployment group create -g rg-app ...</code></td><td>ה-workload: VNets, אפליקציות, databases</td></tr>
<tr><td>Subscription</td><td><code>az deployment sub create --location westeurope ...</code></td><td>resource groups, policy assignments, role assignments, budgets</td></tr>
<tr><td>Management group</td><td><code>az deployment mg create --management-group-id mg-platform ...</code></td><td>הגדרות policy ו-initiatives להרבה subscriptions</td></tr>
<tr><td>Tenant</td><td><code>az deployment tenant create --location westeurope ...</code></td><td>ה-management groups עצמם, נדיר ובהרשאה גבוהה מאוד</td></tr>
</table>
<p>רוב העבודה שלך תהיה בראשון. ב-JSON רואים את ה-scope בכתובת ה-schema, למשל <code>subscriptionDeploymentTemplate.json#</code>. איך כותבים כל scope קל יותר לראות <a href="#/lesson/bicep-deep">בשיעור Bicep לעומק</a>.</p>
<p>ביום-יום החצי השימושי יותר הוא <strong>ההיסטוריה</strong>. הפקודה הראשונה מציגה את ה-deployments הקודמים של resource group, השנייה מורידה את ה-template המדויק שאחד מהם השתמש בו, והשלישית חוזרת אחורה אוטומטית כש-deployment נכשל:</p>
<pre>$ az deployment group list -g rg-app \\
    --query "[].{name:name, state:properties.provisioningState, mode:properties.mode, at:properties.timestamp}" -o table
Name                     State      Mode         At
-----------------------  ---------  -----------  --------------------------
app-20261211-1412        Succeeded  Incremental  2026-12-11T14:12:09+00:00
app-20261210-0903        Succeeded  Incremental  2026-12-10T09:03:51+00:00

$ az deployment group export -g rg-app -n app-20261210-0903 &gt; last-good.json   # the exact template used
$ az deployment group create -g rg-app -f main.json --rollback-on-error        # on failure, redeploy last success</pre>
<p>אז לשאלה "איך זה נראה אתמול?" יש תשובה אמיתית, גם אם אף אחד לא שמר את הקובץ. Resource group שומר עד 800 deployments, ו-Azure מוחק את הישנים ביותר כשמתקרבים לגבול. תן ל-deployments שם עם משמעות, כמו מזהה ריצת ה-pipeline או ה-SHA של ה-commit, וההיסטוריה תגיד גם מי שינה מה ומאיזה commit.</p>
<blockquote>💡 מהשטח: האפשרות <code>--rollback-on-error</code> פורסת שוב את ה-template המוצלח האחרון. היא משחזרת את ה<em>קונפיגורציה</em>. היא לא יכולה להחזיר data של משאב שנמחק.</blockquote>
<p>שים לב לעמודה <code>Mode</code> ברשימה הזאת. בשתי השורות כתוב Incremental. אם תראה שם אי פעם את הערך השני, על resource group שכמה צוותים חולקים, כדאי לברר את זה עוד היום.</p>`
        )
      },
      {
        h: T("The mode that deletes what you forgot to mention", "המצב שמוחק את מה ששכחת להזכיר"),
        body: T(
          `<p>A template lists some resources. The resource group may hold others, created by a different team or a different file. The <strong>deployment mode</strong> decides only one thing: what happens to those others. <strong>Incremental</strong>, the default, leaves them alone. <strong>Complete</strong> deletes them. In this picture follow resource C:</p>
<pre>Resource group today: A, B, C        Template: A, B, D
Incremental  -&gt; A, B, C, D           (C untouched, D added)
Complete     -&gt; A, B, D              (C DELETED)</pre>
<p>C was never mentioned, and that was enough to delete it. Microsoft no longer recommends Complete mode and says that it <strong>will be gradually deprecated</strong>. When you do want deletions, use <strong>deployment stacks</strong>, which delete only what they created. Until it's gone, these are the details that surprise people:</p>
<ul>
<li>It works only for root templates at <strong>resource group scope</strong>. Subscription-level deployments and nested or linked templates don't support it, and the portal doesn't offer it.</li>
<li>A resource whose <code>condition</code> is false <strong>is deleted</strong> (with current API versions and the current CLI and PowerShell).</li>
<li>Whatever a copy loop no longer produces is deleted too, so a <code>count</code> that drops from 3 to 2 removes one resource.</li>
<li>If the resource group has a <strong>lock</strong>, its resources aren't deleted.</li>
</ul>
<p>Incremental has a trap of its own. It's incremental for <em>resources</em>, not for properties. When a resource is in the template, it's set to exactly what the template says. A tag that somebody added in the portal disappears, and a virtual network that's deployed again without its <code>subnets</code> array tries to remove the subnets.</p>
<p>The protection against all of this is one command. <strong>What-if</strong> shows what a deployment would do, without doing it. Look for the minus signs:</p>
<pre>$ az deployment group what-if -g rg-shared -f main.json --mode Complete
Resource and property changes are indicated with these symbols:
  - Delete
  + Create
  ~ Modify
  = Nochange

  - Microsoft.KeyVault/vaults/kv-shared-prod
  - Microsoft.Storage/storageAccounts/stsharedprod01
  + Microsoft.Web/sites/func-orders-prod

Resource changes: 2 to delete, 1 to create.</pre>
<p>Somebody wanted to add one function app, and would have deleted a Key Vault and a storage account.</p>
<blockquote>⚠️ Production tip: make the pipeline fail if what-if reports any <code>Delete</code> that the PR didn't declare. This check, together with Incremental as the only allowed mode, turns the worst ARM incident into a red build.</blockquote>
<p>Now we can read a template and deploy it safely. What does the same file look like in the language you actually write?</p>`,
          `<p>ב-template רשומים כמה משאבים. ב-resource group יכולים להיות אחרים, שצוות אחר או קובץ אחר יצרו. <strong>מצב ה-deployment</strong> קובע רק דבר אחד: מה קורה לאחרים האלה. <strong>Incremental</strong>, ברירת המחדל, משאיר אותם. <strong>Complete</strong> מוחק אותם. בתרשים הזה, עקוב אחרי משאב C:</p>
<pre>Resource group today: A, B, C        Template: A, B, D
Incremental  -&gt; A, B, C, D           (C untouched, D added)
Complete     -&gt; A, B, D              (C DELETED)</pre>
<p>אף אחד לא הזכיר את C, וזה הספיק כדי למחוק אותו. Microsoft כבר לא ממליצה על Complete ואומרת שהוא <strong>יוצא משימוש בהדרגה</strong>. כשאתה כן רוצה מחיקות, השתמש ב-<strong>deployment stacks</strong>, שמוחקים רק את מה שהם יצרו. עד שהוא ייעלם, אלה הפרטים שמפתיעים אנשים:</p>
<ul>
<li>הוא עובד רק ל-templates ברמה העליונה ב-<strong>scope של resource group</strong>. ב-deployments ברמת subscription וב-templates מקוננים או מקושרים הוא לא נתמך, וה-portal לא מציע אותו.</li>
<li>משאב שה-<code>condition</code> שלו false <strong>נמחק</strong> (עם גרסאות ה-API העדכניות, ועם ה-CLI וה-PowerShell העדכניים).</li>
<li>גם מה שלולאת copy כבר לא יוצרת נמחק, אז <code>count</code> שיורד מ-3 ל-2 מוחק משאב אחד.</li>
<li>אם יש <strong>lock</strong> על ה-resource group, המשאבים שלו לא נמחקים.</li>
</ul>
<p>גם ל-Incremental יש מלכודת משלו. הוא incremental לגבי <em>משאבים</em>, לא לגבי properties. כשמשאב נמצא ב-template, הוא מוגדר בדיוק כמו שכתוב שם. Tag שמישהו הוסיף ב-portal נעלם, ורשת וירטואלית שנפרסת שוב בלי מערך ה-<code>subnets</code> מנסה להסיר את ה-subnets.</p>
<p>ההגנה מפני כל זה היא פקודה אחת. <strong>What-if</strong> מראה מה deployment היה עושה, בלי לעשות את זה. חפש את סימני המינוס:</p>
<pre>$ az deployment group what-if -g rg-shared -f main.json --mode Complete
Resource and property changes are indicated with these symbols:
  - Delete
  + Create
  ~ Modify
  = Nochange

  - Microsoft.KeyVault/vaults/kv-shared-prod
  - Microsoft.Storage/storageAccounts/stsharedprod01
  + Microsoft.Web/sites/func-orders-prod

Resource changes: 2 to delete, 1 to create.</pre>
<p>מישהו רצה להוסיף function app אחת, והיה מוחק Key Vault ו-storage account.</p>
<blockquote>⚠️ טיפ לפרודקשן: דאג שה-pipeline ייכשל אם what-if מדווח על <code>Delete</code> שה-PR לא הצהיר עליו. הבדיקה הזאת, יחד עם Incremental כמצב היחיד המותר, הופכת את תקלת ה-ARM הגרועה ביותר ל-build אדום.</blockquote>
<p>עכשיו אפשר לקרוא template ולפרוס אותו בבטחה. איך נראה אותו קובץ בשפה שאתה באמת כותב בה?</p>`
        )
      },
      {
        h: T("The same template in Bicep, and how to share it", "אותו template ב-Bicep, ואיך משתפים אותו"),
        body: T(
          `<p>Bicep isn't a different engine. The command <code>az bicep build</code> turns a <code>.bicep</code> file into ARM JSON like the one above, and that JSON is what Resource Manager runs. Here is our storage account again. Try to match each part to one of the seven keys:</p>
<pre>@minLength(3)
@maxLength(11)
@description('Prefix for the storage account name')
param namePrefix string
param location string = resourceGroup().location
@allowed([ 'Standard_LRS', 'Standard_ZRS', 'Standard_GRS' ])
param skuName string = 'Standard_ZRS'

var storageName = toLower('\${namePrefix}\${uniqueString(resourceGroup().id)}')

resource st 'Microsoft.Storage/storageAccounts@2025-06-01' = {
  name: storageName
  location: location
  sku: { name: skuName }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

output storageId string = st.id
output blobEndpoint string = st.properties.primaryEndpoints.blob</pre>
<p>The parameters, the variable, the resource and the outputs are all there. What disappeared is the noise: the strings in brackets, the <code>dependsOn</code> (a reference such as <code>st.id</code> creates the dependency) and the calls to <code>reference()</code>. You can translate in both directions:</p>
<pre>$ az bicep build --file main.bicep             # -&gt; main.json (ARM), with metadata._generator
$ az bicep decompile --file azuredeploy.json   # ARM -&gt; best-effort Bicep, review the warnings</pre>
<p>The way back is only "best effort". Loops, nested templates and unusual expressions return with warnings that you repair by hand. Still, this is the right first step for your colleague's 900 lines.</p>
<p>To let other people deploy a finished template there are <strong>template specs</strong>. A spec keeps a template, with a version, as a resource in Azure. Access is by RBAC and not by SAS links, and read permission is enough to deploy it:</p>
<pre>$ az ts create --name storageSpec --version "1.2.0" -g rg-templates \\
    --location westeurope --template-file main.json      # also accepts a .bicep file
$ id=$(az ts show --name storageSpec -g rg-templates --version "1.2.0" --query id -o tsv)
$ az deployment group create -g rg-app --template-spec "$id" --parameters namePrefix=acme</pre>
<p>The last command has no file at all. It deploys version 1.2.0 by its resource ID.</p>
<blockquote>💡 Real world: many teams now publish shared modules to a Bicep registry (ACR) instead. Template specs are still better when people deploy from the portal, or from tools that understand only ARM.</blockquote>
<p>If Bicep is so much nicer, will you ever have to open the JSON?</p>`,
          `<p>Bicep הוא לא מנוע אחר. הפקודה <code>az bicep build</code> הופכת קובץ <code>.bicep</code> ל-ARM JSON כמו זה שלמעלה, וה-JSON הזה הוא מה ש-Resource Manager מריץ. הנה שוב ה-storage account שלנו. נסה להתאים כל חלק לאחד משבעת המפתחות:</p>
<pre>@minLength(3)
@maxLength(11)
@description('Prefix for the storage account name')
param namePrefix string
param location string = resourceGroup().location
@allowed([ 'Standard_LRS', 'Standard_ZRS', 'Standard_GRS' ])
param skuName string = 'Standard_ZRS'

var storageName = toLower('\${namePrefix}\${uniqueString(resourceGroup().id)}')

resource st 'Microsoft.Storage/storageAccounts@2025-06-01' = {
  name: storageName
  location: location
  sku: { name: skuName }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

output storageId string = st.id
output blobEndpoint string = st.properties.primaryEndpoints.blob</pre>
<p>ה-parameters, המשתנה, המשאב וה-outputs כולם שם. מה שנעלם הוא הרעש: המחרוזות בסוגריים, ה-<code>dependsOn</code> (הפניה כמו <code>st.id</code> יוצרת את התלות) והקריאות ל-<code>reference()</code>. אפשר לתרגם בשני הכיוונים:</p>
<pre>$ az bicep build --file main.bicep             # -&gt; main.json (ARM), with metadata._generator
$ az bicep decompile --file azuredeploy.json   # ARM -&gt; best-effort Bicep, review the warnings</pre>
<p>הדרך חזרה היא רק "best effort". לולאות, templates מקוננים וביטויים לא רגילים חוזרים עם אזהרות שצריך לתקן ידנית. ובכל זאת, זה הצעד הראשון הנכון ל-900 השורות שקיבלת.</p>
<p>כדי לאפשר לאחרים לפרוס template מוכן יש <strong>template specs</strong>. ה-spec שומר template, עם גרסה, כמשאב ב-Azure. הגישה היא לפי RBAC ולא דרך קישורי SAS, והרשאת קריאה מספיקה כדי לפרוס אותו:</p>
<pre>$ az ts create --name storageSpec --version "1.2.0" -g rg-templates \\
    --location westeurope --template-file main.json      # also accepts a .bicep file
$ id=$(az ts show --name storageSpec -g rg-templates --version "1.2.0" --query id -o tsv)
$ az deployment group create -g rg-app --template-spec "$id" --parameters namePrefix=acme</pre>
<p>בפקודה האחרונה אין בכלל קובץ. היא פורסת את גרסה 1.2.0 לפי ה-resource ID שלה.</p>
<blockquote>💡 מהשטח: הרבה צוותים מפרסמים היום מודולים משותפים ל-Bicep registry (ACR) במקום זה. Template specs עדיין עדיפים כשאנשים פורסים מה-portal, או מכלים שמבינים רק ARM.</blockquote>
<p>אם Bicep נעים כל כך, האם בכלל תצטרך לפתוח את ה-JSON?</p>`
        )
      },
      {
        h: T("Where you'll still meet the JSON, and what to do there", "איפה עדיין תפגוש את ה-JSON, ומה לעשות שם"),
        body: T(
          `<p>Nobody should start a new project in hand-written ARM JSON today. But you'll keep meeting it in places you can't avoid, and in each place the right reaction is different:</p>
<table>
<tr><th>Where</th><th>What you see</th><th>What to do</th></tr>
<tr><td>Portal "Export template" / <code>az group export</code></td><td>a large JSON of the current resources, full of read-only properties and hard-coded IDs</td><td>use it as a reference or decompile it; don't deploy it as is</td></tr>
<tr><td>Azure Marketplace and managed applications</td><td><code>mainTemplate.json</code> + <code>createUiDefinition.json</code> in the package</td><td>publish JSON (you can author in Bicep and build)</td></tr>
<tr><td>Azure Policy <code>deployIfNotExists</code></td><td>an embedded ARM template inside the policy's <code>deployment</code> block</td><td>read and test it like any template; it runs in Incremental mode</td></tr>
<tr><td>Quickstart templates, vendor docs, old repos</td><td><code>azuredeploy.json</code> with a "Deploy to Azure" button</td><td>decompile to Bicep when you take ownership</td></tr>
<tr><td>Deployment history and error messages</td><td>errors reference template line/expression of the compiled JSON</td><td>read the generated JSON to map the error back to Bicep</td></tr>
</table>
<p>Now both cases from the beginning have an answer. The 900 lines are a portal export, the first row. It's full of read-only properties and fixed IDs, so don't deploy it. Decompile it, clean it, and use it as a starting point. The error is the last row. "Line 1, column 2345" is a position in the compiled JSON, so run <code>az bicep build</code>, open the result at that position, and look for the resource around it.</p>
<p>A word on tools. The ARM Tools extension for VS Code is deprecated, and Microsoft sends JSON authors to Bicep. For JSON that already exists there's the ARM template test toolkit (<code>Test-AzTemplate</code> in PowerShell), and <code>az deployment group validate</code> checks a template against the target without deploying it.</p>
<blockquote>💡 Real world: when a Bicep deployment fails with a strange position, don't search your Bicep file for that line number. The error is about the compiled ARM.</blockquote>
<p>Two things to keep: Resource Manager runs only ARM, and what-if comes before every deployment. To write your next template comfortably, continue to <a href="#/lesson/bicep-deep">Bicep in depth</a>. To see how the same idea looks on AWS and Google Cloud, read <a href="#/lesson/iac-native-tools-compare">native IaC tools compared</a>.</p>`,
          `<p>אף אחד לא צריך להתחיל היום פרויקט חדש ב-ARM JSON שנכתב ידנית. אבל תמשיך לפגוש אותו במקומות שאי אפשר להתחמק מהם, ובכל מקום התגובה הנכונה אחרת:</p>
<table>
<tr><th>איפה</th><th>מה רואים</th><th>מה עושים</th></tr>
<tr><td>"Export template" ב-portal או <code>az group export</code></td><td>JSON גדול של המשאבים הנוכחיים, מלא properties לקריאה בלבד ו-IDs קשיחים</td><td>משתמשים בו כרפרנס או עושים לו decompile; לא פורסים אותו כמו שהוא</td></tr>
<tr><td>Azure Marketplace ו-managed applications</td><td><code>mainTemplate.json</code> ו-<code>createUiDefinition.json</code> בחבילה</td><td>מפרסמים JSON (אפשר לכתוב ב-Bicep ולעשות build)</td></tr>
<tr><td>Azure Policy עם <code>deployIfNotExists</code></td><td>ARM template מוטמע בתוך בלוק ה-<code>deployment</code> של ה-policy</td><td>קוראים ובודקים אותו כמו כל template; הוא רץ במצב Incremental</td></tr>
<tr><td>Quickstart templates, תיעוד של ספקים, repos ישנים</td><td><code>azuredeploy.json</code> עם כפתור "Deploy to Azure"</td><td>עושים decompile ל-Bicep כשלוקחים בעלות</td></tr>
<tr><td>היסטוריית deployments והודעות שגיאה</td><td>השגיאות מפנות לשורה או לביטוי ב-JSON המקומפל</td><td>קוראים את ה-JSON שנוצר כדי למפות את השגיאה חזרה ל-Bicep</td></tr>
</table>
<p>עכשיו יש תשובה לשני המקרים מההתחלה. 900 השורות הן export מה-portal, השורה הראשונה. הקובץ מלא properties לקריאה בלבד ו-IDs קבועים, אז אל תפרוס אותו. עשה לו decompile, נקה אותו, והשתמש בו כנקודת התחלה. השגיאה היא השורה האחרונה. "Line 1, column 2345" הוא מיקום ב-JSON המקומפל, אז הרץ <code>az bicep build</code>, פתח את התוצאה במיקום הזה, וחפש את המשאב שסביבו.</p>
<p>מילה על כלים. ה-extension של ARM Tools ל-VS Code יצא משימוש, ו-Microsoft מפנה את מי שכותב JSON ל-Bicep. ל-JSON שכבר קיים יש את ה-ARM template test toolkit (הפקודה <code>Test-AzTemplate</code> ב-PowerShell), ו-<code>az deployment group validate</code> בודקת template מול היעד בלי לפרוס אותו.</p>
<blockquote>💡 מהשטח: כש-deployment של Bicep נכשל עם מיקום מוזר, אל תחפש את מספר השורה הזה בקובץ ה-Bicep שלך. השגיאה מתייחסת ל-ARM המקומפל.</blockquote>
<p>שני דברים לזכור: Resource Manager מריץ רק ARM, ו-what-if בא לפני כל deployment. כדי לכתוב את ה-template הבא שלך בנוחות, המשך <a href="#/lesson/bicep-deep">לשיעור Bicep לעומק</a>. כדי לראות איך אותו רעיון נראה ב-AWS וב-Google Cloud, קרא את <a href="#/lesson/iac-native-tools-compare">ההשוואה בין כלי ה-IaC של העננים</a>.</p>`
        )
      }
    ],
    diagram:
`main.bicep --(az bicep build)--> main.json (ARM) --> Azure Resource Manager
     ^                               |                  |
     +----(az bicep decompile)-------+                  +--> deployment object in history
                                                        |    (up to 800 per RG)
template sections:                                      |
 $schema | contentVersion | parameters | variables      +--> mode:
 functions | resources | outputs                             Incremental: extra resources kept
                                                             Complete:    extra resources DELETED
scopes: resourceGroup < subscription < managementGroup < tenant
safety: what-if before deploy, locks on shared RGs, deployment stacks for deletes`,
    handsOn: [
      { cmd: "az bicep build --file main.bicep --stdout | jq '{schema: .[\"$schema\"], generator: .metadata._generator, resources: [.resources[] | .type]}'", what: T("Compile Bicep to ARM and look at what Resource Manager will actually receive: the schema, the Bicep version that generated it, and the resource types.", "מקמפלים Bicep ל-ARM ומסתכלים על מה ש-Resource Manager יקבל בפועל: ה-schema, גרסת ה-Bicep שייצרה אותו, וסוגי המשאבים.") },
      { cmd: "az deployment group what-if -g rg-app -f main.json -p namePrefix=acme --result-format ResourceIdOnly", what: T("Preview a deployment, listing only which resources are created, modified or deleted. Run it with --mode Complete once in a sandbox to see how much would vanish.", "תצוגה מקדימה של deployment, שמציגה רק אילו משאבים נוצרים, משתנים או נמחקים. תריץ את זה פעם אחת עם --mode Complete ב-sandbox כדי לראות כמה היה נעלם.") },
      { cmd: "az deployment group list -g rg-app --query \"[].{name:name, state:properties.provisioningState, mode:properties.mode, at:properties.timestamp}\" -o table", what: T("Read the deployment history: who deployed what, when, and in which mode. A Complete in this list on a shared resource group is a red flag.", "קוראים את היסטוריית ה-deployments: מי פרס מה, מתי ובאיזה מצב. Complete ברשימה הזו על resource group משותף הוא דגל אדום.") },
      { cmd: "az group export -g rg-app > exported.json && az bicep decompile --file exported.json", what: T("Export what exists today as ARM and decompile it to Bicep. Expect hard-coded IDs and read-only properties to clean up: a starting point, not a template.", "מייצאים את מה שקיים היום כ-ARM ועושים לו decompile ל-Bicep. צפה ל-IDs קשיחים ו-properties לקריאה בלבד שצריך לנקות: נקודת התחלה, לא template.") }
    ],
    mnemonic: T(
      "Seven keys (schema, version, params, vars, functions, resources, outputs), four scopes (RG, sub, MG, tenant), two modes: Incremental keeps, Complete kills.",
      "שבעה מפתחות (schema, version, params, vars, functions, resources, outputs), ארבעה scopes (RG, sub, MG, tenant), ושני מצבים: Incremental שומר, Complete מוחק."
    ),
    pitfalls: [
      T("Deploying in Complete mode to a resource group shared with other teams or other templates. Everything not in your file is deleted, and it is being deprecated for exactly that reason.", "לפרוס במצב Complete ל-resource group שמשותף עם צוותים אחרים או templates אחרים. כל מה שלא בקובץ שלך נמחק, ובדיוק בגלל זה הוא יוצא משימוש."),
      T("Assuming Incremental merges properties. It replaces the resource's full definition, so portal-added tags, network rules or subnets missing from the template are reset.", "להניח ש-Incremental ממזג properties. הוא מחליף את ההגדרה המלאה של המשאב, אז tags שנוספו ב-portal, חוקי רשת או subnets שחסרים ב-template מתאפסים."),
      T("Putting secrets in outputs or plain string parameters. Deployment history keeps them readable to anyone with reader access on the resource group.", "לשים סודות ב-outputs או ב-parameters רגילים מסוג string. היסטוריית ה-deployments שומרת אותם קריאים לכל מי שיש לו הרשאת reader על ה-resource group."),
      T("Deploying a portal export as is. It contains read-only properties and hard-coded IDs, fails or recreates things unexpectedly; decompile and clean it first.", "לפרוס export מה-portal כמו שהוא. יש בו properties לקריאה בלבד ו-IDs קשיחים, והוא נכשל או יוצר דברים מחדש בהפתעה; קודם עושים decompile ומנקים.")
    ],
    interview: [
      {
        q: T("What is the relationship between Bicep and ARM templates?", "מה הקשר בין Bicep ל-ARM templates?"),
        a: T("Bicep is a domain-specific language that transpiles to ARM JSON; Resource Manager only ever executes ARM. Anything ARM can deploy, Bicep can express, with types available on day 0 because both come from the same API specs. Bicep removes the bracket expressions, infers dependsOn from references, and adds modules, loops and a linter. You still need to read ARM for portal exports, Marketplace packages, Policy deployIfNotExists and to map compile-level error positions.", "Bicep היא שפה ייעודית שמתורגמת ל-ARM JSON; Resource Manager מריץ תמיד רק ARM. כל מה ש-ARM יכול לפרוס, Bicep יכול לבטא, עם types שזמינים מהיום הראשון כי שניהם נגזרים מאותם API specs. Bicep מוריד את ביטויי הסוגריים, מסיק dependsOn מתוך הפניות, ומוסיף מודולים, לולאות ו-linter. עדיין צריך לקרוא ARM בשביל exports מה-portal, חבילות Marketplace, deployIfNotExists של Policy, וכדי למפות מיקומי שגיאות מה-JSON המקומפל.")
      },
      {
        q: T("Explain Incremental vs Complete deployment mode and when you'd use each.", "תסביר את ההבדל בין Incremental ל-Complete ומתי היית משתמש בכל אחד."),
        a: T("Both create or update everything in the template to exactly its definition. They differ on resources in the resource group that are not in the template: Incremental leaves them, Complete deletes them (including resources with a false condition, and extras after a copy loop). Complete only works at resource group scope for root templates, a lock prevents its deletes, and Microsoft now recommends deployment stacks instead because Complete is being deprecated. So: Incremental always; for 'remove what I deleted from code', use a deployment stack with actionOnUnmanage, and run what-if in the PR either way.", "שניהם יוצרים או מעדכנים כל מה שב-template בדיוק לפי ההגדרה. ההבדל הוא במשאבים שב-resource group ולא ב-template: Incremental משאיר אותם, Complete מוחק אותם (כולל משאבים עם condition שהוא false, ועודפים אחרי לולאת copy). Complete עובד רק ב-scope של resource group ל-templates ברמה העליונה, lock מונע את המחיקות שלו, ו-Microsoft ממליצה היום על deployment stacks במקומו כי הוא יוצא משימוש. אז: תמיד Incremental; בשביל 'תמחק את מה שהסרתי מהקוד' משתמשים ב-deployment stack עם actionOnUnmanage, ובכל מקרה מריצים what-if ב-PR.")
      }
    ],
    quiz: [
      {
        q: T("A resource group has A, B, C. You deploy a template with A and D in Complete mode. What remains?", "ב-resource group יש A, B, C. פורסים template עם A ו-D במצב Complete. מה נשאר?"),
        options: [T("A, B, C, D", "A, B, C, D"), T("A, D", "A, D"), T("A, B, D", "A, B, D"), T("D only", "רק D")],
        answer: 1,
        explain: T("Complete deletes everything in the resource group that is not in the template: B and C go, D is created.", "Complete מוחק כל מה שב-resource group ולא ב-template: B ו-C נמחקים, D נוצר.")
      },
      {
        q: T("Which function reads the runtime state of a deployed resource and adds an implicit dependency?", "איזו פונקציה קוראת את המצב בזמן ריצה של משאב שנפרס ומוסיפה תלות מרומזת?"),
        options: [T("resourceId()", "resourceId()"), T("uniqueString()", "uniqueString()"), T("concat()", "concat()"), T("reference()", "reference()")],
        answer: 3,
        explain: T("reference() returns runtime properties such as endpoints and creates a dependency. resourceId() is only a computed string.", "reference() מחזירה properties בזמן ריצה כמו endpoints ויוצרת תלות. resourceId() היא רק מחרוזת מחושבת.")
      },
      {
        q: T("You redeploy a storage account in Incremental mode. Someone had added a 'costCenter' tag in the portal that is not in the template. What happens to the tag?", "פורסים מחדש storage account במצב Incremental. מישהו הוסיף ב-portal תג 'costCenter' שלא קיים ב-template. מה קורה לתג?"),
        options: [T("It is removed: the template's definition replaces the resource's configuration", "הוא נמחק: ההגדרה ב-template מחליפה את הקונפיגורציה של המשאב"), T("It is kept, Incremental merges properties", "הוא נשמר, Incremental ממזג properties"), T("The deployment fails", "ה-deployment נכשל"), T("Only Complete mode would remove it", "רק Complete היה מוחק אותו")],
        answer: 0,
        explain: T("Incremental is incremental per resource, not per property. A redeployed resource matches the template exactly.", "Incremental הוא incremental לפי משאב, לא לפי property. משאב שנפרס מחדש תואם בדיוק ל-template.")
      },
      {
        q: T("What does Microsoft recommend instead of Complete mode when you want resources removed from the template to be deleted?", "מה Microsoft ממליצה במקום Complete כשרוצים שמשאבים שהוסרו מה-template יימחקו?"),
        options: [T("Template specs", "Template specs"), T("Subscription-scope deployments", "Deployments ב-scope של subscription"), T("Deployment stacks", "Deployment stacks"), T("az group export", "az group export")],
        answer: 2,
        explain: T("Deployment stacks track the resources they manage and delete only those when removed from the file (actionOnUnmanage), with optional deny settings.", "Deployment stacks עוקבים אחרי המשאבים שהם מנהלים ומוחקים רק אותם כשהם מוסרים מהקובץ (actionOnUnmanage), עם deny settings אופציונליים.")
      }
    ],
    related: ["bicep-deep", "iac-side-by-side", "iac-landscape", "cloud-iac", "terraform-production-workflow", "cloud-big3-services-compare"]
  });
})();

(function () {
  const T = (en, he) => ({ en, he });

  // ------------------------------------------------------------------ 5. iac-native-tools-compare
  INFRA.lessons.push({
    id: "iac-native-tools-compare",
    track: "cloud",
    order: 151,
    icon: "🏗️",
    level: 2,
    minutes: 15,
    title: T("Each cloud's native IaC vs Terraform: CloudFormation, ARM/Bicep, Infrastructure Manager", "ה-IaC המקורי של כל ענן מול Terraform: CloudFormation, ARM/Bicep ו-Infrastructure Manager בהשוואה"),
    tldr: T(
      "AWS runs CloudFormation (stacks, change sets, drift detection, StackSets; CDK synthesizes to it). Azure runs ARM (deployments, what-if, deployment stacks; Bicep compiles to it). Google retired its native tool: Deployment Manager support ended on March 31, 2026 and the service is turned down on June 30, 2027, and the replacement, Infrastructure Manager, runs Terraform as a managed service. Terraform/OpenTofu covers all three plus SaaS. The real differences are where state lives, how honest the preview is, and how deletes and drift are handled.",
      "ב-AWS רץ CloudFormation (stacks, change sets, זיהוי drift, StackSets; CDK מסנתז אליו). ב-Azure רץ ARM (deployments, what-if, deployment stacks; Bicep מתקמפל אליו). Google פרשה מהכלי המקורי שלה: התמיכה ב-Deployment Manager הסתיימה ב-31 במרץ 2026 והשירות נסגר ב-30 ביוני 2027, והמחליף, Infrastructure Manager, מריץ Terraform כשירות מנוהל. Terraform ו-OpenTofu מכסים את שלושתם ועוד SaaS. ההבדלים האמיתיים הם איפה ה-state חי, כמה ה-preview כן, ואיך מטפלים במחיקות וב-drift."
    ),
    intro: T(
      `<p>Your company runs on AWS with Terraform. Then it buys a smaller company, and you're asked to look after their systems too. Their main product is on Azure and written in Bicep, and a data team there deploys to Google Cloud with something called Deployment Manager. "It's all infrastructure as code," says your manager. "How different can it be?"</p>
<p>The syntax is the easy difference. The hard ones appear on a bad day. Where is it written down what the tool manages? Does the preview tell the truth? If I delete a block from the file, is the resource deleted too?</p>
<p>In this lesson we'll ask these questions about each cloud's own tool, one after another, and then put the answers side by side with Terraform. By the end you'll be able to review a change in any of them, and to say which one you'd choose for new work and why.</p>`,
      `<p>החברה שלך רצה על AWS עם Terraform. ואז היא קונה חברה קטנה יותר, ומבקשים ממך לטפל גם במערכות שלה. המוצר הראשי שם נמצא ב-Azure וכתוב ב-Bicep, וצוות data עושה deploy ל-Google Cloud עם משהו שנקרא Deployment Manager. "הכול כתוב כקוד," אומרת המנהלת שלך. "כמה שונה זה כבר יכול להיות?"</p>
<p>התחביר הוא ההבדל הקל. ההבדלים הקשים מופיעים ביום רע. איפה כתוב מה הכלי מנהל? האם ה-preview אומר את האמת? אם אמחק בלוק מהקובץ, גם המשאב יימחק?</p>
<p>בשיעור הזה נשאל את השאלות האלה על הכלי המקורי של כל ענן, אחד אחרי השני, ואז נשים את התשובות ליד אלה של Terraform. בסוף תוכל לעשות review לשינוי בכל אחד מהם, ולהגיד במה היית בוחר לעבודה חדשה ולמה.</p>`
    ),
    analogy: T(
      "Each cloud is a country with its own official notary. CloudFormation is AWS's notary: it keeps the original deed of every stack in its own vault. ARM is Azure's notary: it doesn't keep a copy of your deed, it just checks the land registry every time and writes a receipt. Google closed its own notary office and now tells you to use the international notary (Terraform) that it hosts for you. The international notary works in every country, but you carry the deed (the state file) yourself.",
      "כל ענן הוא מדינה עם נוטריון רשמי משלה. CloudFormation הוא הנוטריון של AWS: הוא שומר את שטר המקור של כל stack בכספת שלו. ARM הוא הנוטריון של Azure: הוא לא שומר עותק של השטר שלך, הוא פשוט בודק את רישום המקרקעין בכל פעם וכותב קבלה. Google סגרה את משרד הנוטריון שלה ועכשיו שולחת אותך לנוטריון הבינלאומי (Terraform) שהיא מארחת בשבילך. הנוטריון הבינלאומי עובד בכל מדינה, אבל את השטר (קובץ ה-state) אתה סוחב בעצמך."
    ),
    sections: [
      {
        h: T("Who really runs your template?", "מי באמת מריץ את ה-template שלך?"),
        body: T(
          `<p>AWS and Azure each have a <strong>deployment engine</strong>: a service that receives a description of resources and creates them. It understands only its own cloud. The tools you write in either translate to such an engine, or skip it and call the cloud's APIs directly. In the table, notice the last column, because Google's story is different:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>Google Cloud</th></tr>
<tr><td>Native engine</td><td>CloudFormation</td><td>Azure Resource Manager (ARM)</td><td>none any more (Deployment Manager is past end of support)</td></tr>
<tr><td>Authoring on top</td><td>YAML/JSON templates, AWS CDK (TypeScript, Python, Java, C#, Go) synthesizes to CloudFormation</td><td>Bicep, or ARM JSON</td><td>Terraform HCL</td></tr>
<tr><td>Managed runner</td><td>CloudFormation service</td><td>ARM service</td><td>Infrastructure Manager (runs Terraform via Cloud Build)</td></tr>
<tr><td>Unit of deployment</td><td>stack</td><td>deployment (optionally a deployment stack)</td><td>Infra Manager deployment</td></tr>
<tr><td>Multi-account / multi-region</td><td>StackSets</td><td>management-group and subscription scope deployments</td><td>Terraform modules per project</td></tr>
</table>
<p>So Bicep and AWS CDK are ways to <em>write</em>, and ARM and CloudFormation are what <em>runs</em>. When something fails in production, the error comes from the engine.</p>
<p>Terraform and its open-source fork OpenTofu stand beside all of this. Their providers call the APIs directly (<code>aws</code>, <code>azurerm</code> or <code>azapi</code>, <code>google</code>), and there are thousands more for SaaS products. How the same stack is written in four tools is in <a href="#/lesson/iac-side-by-side">same infra, four tools</a>. Here we compare the <strong>native engines</strong>: state, preview, drift (when reality no longer matches the code) and deletes.</p>
<blockquote>💡 Real world: the IaC explorer at the end of this lesson shows one resource in Terraform, Bicep, ARM JSON, CloudFormation and Pulumi, on AWS, Azure and GCP, with each tool's deploy lifecycle. Use it to see one idea in five syntaxes.</blockquote>
<p>Let's begin with AWS, whose engine takes the most responsibility on itself.</p>`,
          `<p>ל-AWS ול-Azure יש <strong>מנוע deployment</strong> משלהם: שירות שמקבל תיאור של משאבים ויוצר אותם. הוא מבין רק את הענן שלו. הכלים שאתה כותב בהם מתורגמים למנוע כזה, או מדלגים עליו וקוראים ישירות ל-APIs של הענן. בטבלה, שים לב לעמודה האחרונה, כי הסיפור של Google שונה:</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>Google Cloud</th></tr>
<tr><td>מנוע מקורי</td><td>CloudFormation</td><td>Azure Resource Manager (ARM)</td><td>כבר אין (Deployment Manager עבר את סוף התמיכה)</td></tr>
<tr><td>שפת כתיבה מעליו</td><td>templates ב-YAML או JSON, ו-AWS CDK (TypeScript, Python, Java, C#, Go) שמסנתז ל-CloudFormation</td><td>Bicep, או ARM JSON</td><td>Terraform HCL</td></tr>
<tr><td>Runner מנוהל</td><td>שירות CloudFormation</td><td>שירות ARM</td><td>Infrastructure Manager (מריץ Terraform דרך Cloud Build)</td></tr>
<tr><td>יחידת deployment</td><td>stack</td><td>deployment (ואופציונלית deployment stack)</td><td>deployment של Infra Manager</td></tr>
<tr><td>הרבה accounts או regions</td><td>StackSets</td><td>deployments ב-scope של management group ו-subscription</td><td>מודולים של Terraform לכל project</td></tr>
</table>
<p>כלומר Bicep ו-AWS CDK הם דרכים <em>לכתוב</em>, ו-ARM ו-CloudFormation הם מה <em>שרץ</em>. כשמשהו נכשל בפרודקשן, השגיאה מגיעה מהמנוע.</p>
<p>Terraform, וה-fork הפתוח שלו OpenTofu, עומדים לצד כל זה. ה-providers שלהם קוראים ישירות ל-APIs (<code>aws</code>, <code>azurerm</code> או <code>azapi</code>, <code>google</code>), ויש עוד אלפים למוצרי SaaS. איך כותבים את אותו stack בארבעה כלים רואים <a href="#/lesson/iac-side-by-side">בשיעור על אותה תשתית בארבעה כלים</a>. כאן משווים את <strong>המנועים המקוריים</strong>: ה-state, ה-preview, ה-drift (כשהמציאות כבר לא תואמת לקוד) והמחיקות.</p>
<blockquote>💡 מהשטח: ה-IaC explorer בסוף השיעור מראה משאב אחד ב-Terraform, Bicep, ARM JSON, CloudFormation ו-Pulumi, על AWS, Azure ו-GCP, עם מחזור ה-deploy של כל כלי. השתמש בו כדי לראות רעיון אחד בחמישה תחבירים.</blockquote>
<p>נתחיל ב-AWS, שהמנוע שלו לוקח על עצמו הכי הרבה אחריות.</p>`
        )
      },
      {
        h: T("AWS CloudFormation: the service remembers for you", "AWS CloudFormation: השירות זוכר בשבילך"),
        body: T(
          `<p>CloudFormation keeps the state itself. A <strong>stack</strong> is its record of which real resources belong to your template, and you never see a state file. Each update is a transaction: if one resource fails, everything is rolled back automatically.</p>
<p>The preview is called a <strong>change set</strong>. You create it, read it, and nothing happens until you execute it. In the output, look at the last column of the table, and stop at the third row:</p>
<pre># preview = change set (does nothing until executed)
aws cloudformation create-change-set --stack-name app-prod --change-set-name pr-482 \\
  --template-body file://template.yaml --capabilities CAPABILITY_NAMED_IAM \\
  --parameters ParameterKey=Env,ParameterValue=prod
aws cloudformation describe-change-set --stack-name app-prod --change-set-name pr-482 \\
  --query 'Changes[].ResourceChange.[Action,LogicalResourceId,ResourceType,Replacement]' --output table
|  Modify |  OrdersTable   |  AWS::DynamoDB::Table      |  False  |
|  Modify |  ApiFunction   |  AWS::Lambda::Function     |  False  |
|  Modify |  DbInstance    |  AWS::RDS::DBInstance      |  True   |   &lt;- replacement = new DB!
aws cloudformation execute-change-set --stack-name app-prod --change-set-name pr-482

# drift: compare real resources with the stack's template
aws cloudformation detect-stack-drift --stack-name app-prod
aws cloudformation describe-stack-resource-drifts --stack-name app-prod \\
  --stack-resource-drift-status-filters MODIFIED DELETED</pre>
<p>All three rows say "Modify", but the database has <code>True</code> under <strong>Replacement</strong>. CloudFormation would create a new, empty database and delete the old one. This is the line to look for in every review. Protect resources that hold data with <code>DeletionPolicy: Retain</code> or <code>Snapshot</code> and with <code>UpdateReplacePolicy</code>, and turn on termination protection for production stacks.</p>
<p>The last two commands look for <strong>drift</strong>. A regular change set ignores it. Since November 2025 there are also drift-aware change sets: <code>create-change-set --deployment-mode REVERT_DRIFT</code> compares the new template, the previous one and the live state, and can return changed properties to what the template says.</p>
<p>Two more names belong to this family. <strong>StackSets</strong> deploy one template to many accounts and regions. With service-managed permissions and auto-deployment, every new account in an organizational unit (OU) gets the baseline by itself. <strong>CDK</strong> lets you write in a programming language: <code>cdk synth</code> produces the template, <code>cdk diff</code> shows a preview, and <code>cdk deploy</code> creates a change set and executes it. The engine below is still CloudFormation.</p>
<blockquote>⚠️ Production tip: automatic rollback is a gift until the rollback itself fails (UPDATE_ROLLBACK_FAILED), usually because somebody changed something by hand. The way out is <code>continue-update-rollback</code>, sometimes while skipping resources. To prevent it, block console changes to resources that a stack manages.</blockquote>
<p>So AWS remembers everything. Azure made the opposite choice.</p>`,
          `<p>CloudFormation שומר את ה-state בעצמו. ה-<strong>stack</strong> הוא הרישום שלו של אילו משאבים אמיתיים שייכים ל-template שלך, ואתה אף פעם לא רואה קובץ state. כל עדכון הוא טרנזקציה: אם משאב אחד נכשל, הכול חוזר אחורה אוטומטית.</p>
<p>ה-preview נקרא <strong>change set</strong>. יוצרים אותו, קוראים אותו, ושום דבר לא קורה עד שמריצים אותו. בפלט, הסתכל על העמודה האחרונה של הטבלה, ועצור בשורה השלישית:</p>
<pre># preview = change set (does nothing until executed)
aws cloudformation create-change-set --stack-name app-prod --change-set-name pr-482 \\
  --template-body file://template.yaml --capabilities CAPABILITY_NAMED_IAM \\
  --parameters ParameterKey=Env,ParameterValue=prod
aws cloudformation describe-change-set --stack-name app-prod --change-set-name pr-482 \\
  --query 'Changes[].ResourceChange.[Action,LogicalResourceId,ResourceType,Replacement]' --output table
|  Modify |  OrdersTable   |  AWS::DynamoDB::Table      |  False  |
|  Modify |  ApiFunction   |  AWS::Lambda::Function     |  False  |
|  Modify |  DbInstance    |  AWS::RDS::DBInstance      |  True   |   &lt;- replacement = new DB!
aws cloudformation execute-change-set --stack-name app-prod --change-set-name pr-482

# drift: compare real resources with the stack's template
aws cloudformation detect-stack-drift --stack-name app-prod
aws cloudformation describe-stack-resource-drifts --stack-name app-prod \\
  --stack-resource-drift-status-filters MODIFIED DELETED</pre>
<p>בכל שלוש השורות כתוב "Modify", אבל ל-database יש <code>True</code> בעמודת <strong>Replacement</strong>. CloudFormation היה יוצר database חדש וריק ומוחק את הישן. את השורה הזאת מחפשים בכל review. הגן על משאבים שמחזיקים data עם <code>DeletionPolicy: Retain</code> או <code>Snapshot</code> ועם <code>UpdateReplacePolicy</code>, והדלק termination protection ל-stacks של פרודקשן.</p>
<p>שתי הפקודות האחרונות מחפשות <strong>drift</strong>. Change set רגיל מתעלם ממנו. מנובמבר 2025 יש גם drift-aware change sets: הפקודה <code>create-change-set --deployment-mode REVERT_DRIFT</code> משווה בין ה-template החדש, הקודם והמצב החי, ויכולה להחזיר properties שהשתנו למה שכתוב ב-template.</p>
<p>עוד שני שמות שייכים למשפחה הזאת. <strong>StackSets</strong> פורסים template אחד להרבה accounts ו-regions. עם הרשאות service-managed ו-auto-deployment, כל account חדש ב-organizational unit (כלומר OU) מקבל את ה-baseline לבד. <strong>CDK</strong> מאפשר לכתוב בשפת תכנות: <code>cdk synth</code> מייצר את ה-template, <code>cdk diff</code> מציג preview, ו-<code>cdk deploy</code> יוצר change set ומריץ אותו. המנוע מתחת הוא עדיין CloudFormation.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-rollback האוטומטי הוא מתנה, עד שה-rollback עצמו נכשל (UPDATE_ROLLBACK_FAILED), בדרך כלל כי מישהו שינה משהו ידנית. הדרך החוצה היא <code>continue-update-rollback</code>, לפעמים עם דילוג על משאבים. כדי למנוע את זה, חסום שינויים מה-console במשאבים ש-stack מנהל.</blockquote>
<p>כלומר AWS זוכר הכול. Azure בחר בדרך ההפוכה.</p>`
        )
      },
      {
        h: T("Azure: nothing to remember, and what that costs", "Azure: אין מה לזכור, ומה זה עולה"),
        body: T(
          `<p>Azure Resource Manager (ARM) has no state file. Each deployment compares the template with what exists in Azure <em>right now</em>, and changes reality to match. There's nothing to lock and nothing to corrupt. But it also means that a plain deployment doesn't know what it created last time, so when you remove a resource from the file, the resource stays.</p>
<p>The fix is an optional layer called a <strong>deployment stack</strong>, which does remember. Here are the preview, a plain deployment, and then the stack; look at the two extra options in the last command:</p>
<pre># preview
az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam
# deploy (Incremental by default)
az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam -n "app-$GITHUB_SHA"
# managed set with delete + drift protection
az stack group create --name app-prod -g rg-app-prod -f main.bicep -p prod.bicepparam \\
  --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete</pre>
<p><code>--action-on-unmanage</code> says what to do with a resource that left the file, and <code>--deny-settings-mode</code> stops people from changing the managed resources in the portal. Side by side:</p>
<table>
<tr><th>Need</th><th>Plain deployment</th><th>Deployment stack</th></tr>
<tr><td>Delete what I removed from code</td><td>no (Complete mode only, deprecated)</td><td>yes, <code>--action-on-unmanage</code></td></tr>
<tr><td>Block portal changes</td><td>no</td><td>yes, deny settings</td></tr>
<tr><td>Track which resources belong together</td><td>deployment history only</td><td>yes, the stack's managed resource list</td></tr>
</table>
<p>There are two more differences from CloudFormation. A deployment that fails in the middle isn't rolled back: the resources that succeeded stay (<code>--rollback-on-error</code> deploys the last good template again). And what-if is a prediction, so it sometimes shows noise for properties that the API fills in by itself. The JSON below Bicep is explained in <a href="#/lesson/arm-templates-deep">ARM templates explained</a>, and modules and stacks in <a href="#/lesson/bicep-deep">Bicep in depth</a>.</p>
<blockquote>💡 Real world: "no state" is Azure's best and worst feature. The best, because nobody spends a night repairing a corrupted state file. The worst, because without stacks, orphaned resources pile up silently after every refactor. Use deployment stacks for anything you'd want cleaned up.</blockquote>
<p>That's the main product of the new company. What about the data team and its Deployment Manager?</p>`,
          `<p>ל-Azure Resource Manager (בקיצור ARM) אין קובץ state. כל deployment משווה את ה-template למה שקיים ב-Azure <em>ברגע זה</em>, ומשנה את המציאות כך שתתאים. אין מה לנעול ואין מה להשחית. אבל זה גם אומר ש-deployment רגיל לא יודע מה הוא יצר בפעם הקודמת, ולכן כשמסירים משאב מהקובץ, המשאב נשאר.</p>
<p>הפתרון הוא שכבה אופציונלית שנקראת <strong>deployment stack</strong>, והיא כן זוכרת. הנה ה-preview, deployment רגיל, ואחריהם ה-stack; הסתכל על שתי האפשרויות הנוספות בפקודה האחרונה:</p>
<pre># preview
az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam
# deploy (Incremental by default)
az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam -n "app-$GITHUB_SHA"
# managed set with delete + drift protection
az stack group create --name app-prod -g rg-app-prod -f main.bicep -p prod.bicepparam \\
  --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete</pre>
<p>האפשרות <code>--action-on-unmanage</code> אומרת מה לעשות עם משאב שיצא מהקובץ, ו-<code>--deny-settings-mode</code> מונעת מאנשים לשנות ב-portal את המשאבים המנוהלים. זה לצד זה:</p>
<table>
<tr><th>צורך</th><th>Deployment רגיל</th><th>Deployment stack</th></tr>
<tr><td>למחוק את מה שהסרתי מהקוד</td><td>לא (רק Complete, שיוצא משימוש)</td><td>כן, <code>--action-on-unmanage</code></td></tr>
<tr><td>לחסום שינויים מה-portal</td><td>לא</td><td>כן, deny settings</td></tr>
<tr><td>לדעת אילו משאבים שייכים יחד</td><td>רק היסטוריית deployments</td><td>כן, רשימת המשאבים המנוהלים של ה-stack</td></tr>
</table>
<p>יש עוד שני הבדלים לעומת CloudFormation. Deployment שנכשל באמצע לא חוזר אחורה: המשאבים שהצליחו נשארים (האפשרות <code>--rollback-on-error</code> פורסת שוב את ה-template הטוב האחרון). ו-what-if הוא תחזית, ולכן הוא מראה לפעמים רעש ב-properties שה-API ממלא בעצמו. על ה-JSON שמתחת ל-Bicep קוראים <a href="#/lesson/arm-templates-deep">בשיעור על ARM templates</a>, ועל מודולים ו-stacks <a href="#/lesson/bicep-deep">בשיעור Bicep לעומק</a>.</p>
<blockquote>💡 מהשטח: "בלי state" זו התכונה הכי טובה והכי גרועה של Azure. הכי טובה, כי אף אחד לא מבלה לילה בתיקון קובץ state מושחת. הכי גרועה, כי בלי stacks, משאבים יתומים נערמים בשקט אחרי כל refactor. השתמש ב-deployment stacks לכל דבר שהיית רוצה שינוקה.</blockquote>
<p>זה המוצר הראשי של החברה החדשה. ומה עם צוות ה-data וה-Deployment Manager שלו?</p>`
        )
      },
      {
        h: T("Google Cloud: the native tool is now Terraform", "Google Cloud: הכלי המקורי הוא היום Terraform"),
        body: T(
          `<p>Here you have news for the data team, and it has a deadline. Google has retired Deployment Manager. These are the dates from its deprecation page:</p>
<table>
<tr><th>Date</th><th>What happened</th></tr>
<tr><td>March 31, 2026</td><td>end of support (support discontinued from April 1, 2026; no new features, only blocker or migration tickets)</td></tr>
<tr><td>June 30, 2026</td><td>new customers can no longer enable the API or create a first deployment; they are redirected to Infra Manager</td></tr>
<tr><td>June 30, 2027</td><td>service turned down; console, CLI and API stop</td></tr>
</table>
<p>Their resources will keep working. What disappears is the layer that manages them. Google's migration path has three steps: convert the configurations with <strong>DM Convert</strong>, import the resources into the new tool, and then <em>abandon</em> the old deployment. Abandoning matters, because otherwise deleting the old deployment would delete the resources too.</p>
<p>The new tool is <strong>Infrastructure Manager</strong>, and it's managed Terraform. You point it at a Git repository or an object in Cloud Storage, it runs <code>terraform</code> in Cloud Build with a service account that you give it, and it stores the state for you. Below are a preview, an apply, and the command that takes the state out if you ever leave:</p>
<pre># preview (= terraform plan, run by Google)
gcloud infra-manager previews create projects/acme-prod/locations/europe-west1/previews/pr-482 \\
  --service-account=projects/acme-prod/serviceAccounts/infra@acme-prod.iam.gserviceaccount.com \\
  --git-source-repo=https://github.com/acme/infra --git-source-directory=envs/prod \\
  --git-source-ref=pr-482 --input-values=region=europe-west1 --tf-version-constraint=1.5.7
gcloud infra-manager previews export projects/acme-prod/locations/europe-west1/previews/pr-482

# apply
gcloud infra-manager deployments apply projects/acme-prod/locations/europe-west1/deployments/app-prod \\
  --service-account=projects/acme-prod/serviceAccounts/infra@acme-prod.iam.gserviceaccount.com \\
  --git-source-repo=https://github.com/acme/infra --git-source-directory=envs/prod --git-source-ref=main

# get the state back if you ever leave
gcloud infra-manager deployments export-statefile \\
  projects/acme-prod/locations/europe-west1/deployments/app-prod</pre>
<p>If you know <code>terraform plan</code> and <code>terraform apply</code>, there's little new here. The preview reads the pull request's branch, and the apply reads <code>main</code>.</p>
<blockquote>⚠️ Production tip: check the Terraform version. When you don't set <code>--tf-version-constraint</code>, Infra Manager uses 1.5.7, the free-tier version. Newer versions must be requested explicitly and are a paid option (see Google's page on supported versions). If your modules need newer features, pin the version in every preview and apply, or run Terraform yourself in CI.</blockquote>
<p>We've met all the engines. Now let's put the three questions from the beginning to all of them at once.</p>`,
          `<p>כאן יש לך חדשות לצוות ה-data, ויש להן תאריך יעד. Google הוציאה את Deployment Manager משימוש. אלה התאריכים מעמוד ה-deprecation שלה:</p>
<table>
<tr><th>תאריך</th><th>מה קרה</th></tr>
<tr><td>31 במרץ 2026</td><td>סוף התמיכה (התמיכה הופסקה מ-1 באפריל 2026; אין יכולות חדשות, רק tickets חוסמים או של מיגרציה)</td></tr>
<tr><td>30 ביוני 2026</td><td>לקוחות חדשים כבר לא יכולים להפעיל את ה-API או ליצור deployment ראשון; הם מופנים ל-Infra Manager</td></tr>
<tr><td>30 ביוני 2027</td><td>השירות נסגר; ה-console, ה-CLI וה-API מפסיקים לעבוד</td></tr>
</table>
<p>המשאבים שלהם ימשיכו לעבוד. מה שנעלם הוא השכבה שמנהלת אותם. במסלול המעבר של Google יש שלושה צעדים: ממירים את הקונפיגורציות עם <strong>DM Convert</strong>, מייבאים את המשאבים לכלי החדש, ואז עושים <em>abandon</em> ל-deployment הישן. הצעד הזה חשוב, כי אחרת מחיקה של ה-deployment הישן הייתה מוחקת גם את המשאבים.</p>
<p>הכלי החדש הוא <strong>Infrastructure Manager</strong>, והוא Terraform מנוהל. מצביעים לו על repository ב-Git או על אובייקט ב-Cloud Storage, הוא מריץ <code>terraform</code> ב-Cloud Build עם service account שנתת לו, ושומר את ה-state בשבילך. למטה יש preview, אחריו apply, והפקודה שמוציאה את ה-state אם תרצה פעם לעזוב:</p>
<pre># preview (= terraform plan, run by Google)
gcloud infra-manager previews create projects/acme-prod/locations/europe-west1/previews/pr-482 \\
  --service-account=projects/acme-prod/serviceAccounts/infra@acme-prod.iam.gserviceaccount.com \\
  --git-source-repo=https://github.com/acme/infra --git-source-directory=envs/prod \\
  --git-source-ref=pr-482 --input-values=region=europe-west1 --tf-version-constraint=1.5.7
gcloud infra-manager previews export projects/acme-prod/locations/europe-west1/previews/pr-482

# apply
gcloud infra-manager deployments apply projects/acme-prod/locations/europe-west1/deployments/app-prod \\
  --service-account=projects/acme-prod/serviceAccounts/infra@acme-prod.iam.gserviceaccount.com \\
  --git-source-repo=https://github.com/acme/infra --git-source-directory=envs/prod --git-source-ref=main

# get the state back if you ever leave
gcloud infra-manager deployments export-statefile \\
  projects/acme-prod/locations/europe-west1/deployments/app-prod</pre>
<p>אם אתה מכיר את <code>terraform plan</code> ואת <code>terraform apply</code>, אין כאן הרבה חדש. ה-preview קורא את ה-branch של ה-PR, וה-apply קורא את <code>main</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדוק את גרסת ה-Terraform. כשלא מגדירים <code>--tf-version-constraint</code>, ה-Infra Manager משתמש ב-1.5.7, הגרסה של ה-free tier. גרסאות חדשות יותר צריך לבקש במפורש, והן אופציה בתשלום (ראה את העמוד של Google על גרסאות נתמכות). אם המודולים שלך צריכים יכולות חדשות יותר, נעל את הגרסה בכל preview ו-apply, או הרץ Terraform בעצמך ב-CI.</blockquote>
<p>הכרנו את כל המנועים. עכשיו נשאל את כולם בבת אחת את שלוש השאלות מההתחלה.</p>`
        )
      },
      {
        h: T("Three questions, four answers", "שלוש שאלות, ארבע תשובות"),
        body: T(
          `<p>The deepest difference between these tools is where the truth about "what do I manage" lives. Most of the rest follows from it: who can damage it, and whether removing code removes the resource. Read each row from left to right as one story:</p>
<table>
<tr><th>Tool</th><th>Where state lives</th><th>Lock/corruption risk</th><th>Removing from code deletes?</th></tr>
<tr><td>Terraform / OpenTofu</td><td>state file you store (S3, Azure Blob, GCS, HCP Terraform)</td><td>yes: you run locking, versioning, backups</td><td>yes, on next apply</td></tr>
<tr><td>CloudFormation (+ CDK)</td><td>managed by the service, per stack</td><td>no file to manage; stuck rollbacks instead</td><td>yes, on stack update</td></tr>
<tr><td>ARM / Bicep</td><td>no state; deployment history is a log, not state</td><td>none</td><td>no (only Complete mode, or a deployment stack)</td></tr>
<tr><td>Infrastructure Manager</td><td>Terraform state, stored by Google</td><td>managed; exportable</td><td>yes (it is Terraform)</td></tr>
</table>
<p>There's no free choice here. With Terraform you own a file, so you must lock it, version it and back it up. With CloudFormation there's no file, but a rollback can get stuck. With ARM nothing can break, and nothing is cleaned up either.</p>
<p>The second question was whether the preview tells the truth. This is the command in each tool:</p>
<pre># the preview command in each tool
terraform plan -out=tfplan                                  # exact diff vs state + refresh
aws cloudformation create-change-set --stack-name app ...  # action + Replacement per resource
az deployment group what-if -g rg-app -f main.bicep         # predicted changes, may show noise
az stack group create ... (what-if supported for stacks)    # incl. resources a stack would delete
gcloud infra-manager previews create .../previews/pr-482    # terraform plan, run by Google
cdk diff                                                    # template diff before change set</pre>
<p>A saved Terraform plan is applied exactly as it was reviewed, and a change set is executed exactly as it was created. What-if is different: it's a prediction, and the deployment calculates again when it runs. So on AWS or with Terraform, the plan or the change set is the thing to approve. On Azure, treat what-if as a strong hint and add a guard, such as a pipeline that fails on an unexpected Delete.</p>
<blockquote>💡 Real world: each tool also has its own way with drift. CloudFormation has detection built in, and drift-aware change sets to revert it. Terraform finds it with a nightly <code>terraform plan -detailed-exitcode</code> (exit code 2 means that there are changes). Azure prefers to prevent it, with the deny settings of deployment stacks.</blockquote>
<p>With these answers you can look after the systems you inherited. What about the next one, that you build yourself?</p>`,
          `<p>ההבדל העמוק ביותר בין הכלים האלה הוא איפה נמצאת האמת על "מה אני מנהל". רוב השאר נובע מזה: מי יכול להזיק לה, והאם הסרה של קוד מסירה גם את המשאב. קרא כל שורה מההתחלה עד הסוף כסיפור אחד:</p>
<table>
<tr><th>כלי</th><th>איפה ה-state חי</th><th>סיכון נעילה או השחתה</th><th>הסרה מהקוד מוחקת?</th></tr>
<tr><td>Terraform / OpenTofu</td><td>קובץ state שאתה שומר (S3, Azure Blob, GCS, HCP Terraform)</td><td>כן: אתה אחראי על locking, versioning ו-backups</td><td>כן, ב-apply הבא</td></tr>
<tr><td>CloudFormation (ו-CDK)</td><td>מנוהל על ידי השירות, לכל stack</td><td>אין קובץ לנהל; במקום זה rollbacks תקועים</td><td>כן, בעדכון ה-stack</td></tr>
<tr><td>ARM / Bicep</td><td>אין state; היסטוריית ה-deployments היא לוג, לא state</td><td>אין</td><td>לא (רק במצב Complete, או עם deployment stack)</td></tr>
<tr><td>Infrastructure Manager</td><td>state של Terraform ש-Google שומרת</td><td>מנוהל; אפשר לייצא</td><td>כן (זה Terraform)</td></tr>
</table>
<p>אין כאן בחירה בחינם. עם Terraform יש לך קובץ, ולכן אתה חייב לנעול אותו, לשמור גרסאות ולגבות אותו. עם CloudFormation אין קובץ, אבל rollback יכול להיתקע. עם ARM שום דבר לא יכול להישבר, ושום דבר גם לא מתנקה.</p>
<p>השאלה השנייה הייתה אם ה-preview אומר את האמת. זו הפקודה בכל כלי:</p>
<pre># the preview command in each tool
terraform plan -out=tfplan                                  # exact diff vs state + refresh
aws cloudformation create-change-set --stack-name app ...  # action + Replacement per resource
az deployment group what-if -g rg-app -f main.bicep         # predicted changes, may show noise
az stack group create ... (what-if supported for stacks)    # incl. resources a stack would delete
gcloud infra-manager previews create .../previews/pr-482    # terraform plan, run by Google
cdk diff                                                    # template diff before change set</pre>
<p>Plan שמור של Terraform מוחל בדיוק כמו שעבר review, ו-change set מורץ בדיוק כמו שנוצר. ה-what-if שונה: הוא תחזית, וה-deployment מחשב מחדש כשהוא רץ. לכן ב-AWS או עם Terraform, הדבר שמאשרים הוא ה-plan או ה-change set. ב-Azure, התייחס ל-what-if כרמז חזק והוסף שומר, למשל pipeline שנכשל על Delete לא צפוי.</p>
<blockquote>💡 מהשטח: לכל כלי יש גם דרך משלו לטפל ב-drift. ב-CloudFormation הזיהוי מובנה, ויש drift-aware change sets שמחזירים אותו. Terraform מוצא אותו עם <code>terraform plan -detailed-exitcode</code> שרץ כל לילה (קוד יציאה 2 אומר שיש שינויים). Azure מעדיף למנוע אותו, עם ה-deny settings של deployment stacks.</blockquote>
<p>עם התשובות האלה אתה יכול לטפל במערכות שירשת. ומה עם המערכת הבאה, זו שתבנה בעצמך?</p>`
        )
      },
      {
        h: T("So which one would you choose?", "אז במה היית בוחר?"),
        body: T(
          `<p>Choose by where you run and by who will maintain it, not by which syntax you like. Most organizations end up with one main tool and one or two native exceptions. Find the row that sounds like you:</p>
<table>
<tr><th>Situation</th><th>Pick</th><th>Why</th></tr>
<tr><td>AWS only, want AWS-supported tooling, org-wide baselines</td><td>CloudFormation / CDK (+ StackSets)</td><td>managed state, automatic rollback, StackSets auto-deploy to new accounts</td></tr>
<tr><td>Azure only, need day-0 resource support</td><td>Bicep (+ deployment stacks)</td><td>types generated from ARM API specs; no state to run</td></tr>
<tr><td>GCP</td><td>Terraform, self-run or via Infrastructure Manager</td><td>Deployment Manager is past end of support</td></tr>
<tr><td>Two or more clouds, or SaaS (DNS, CDN, monitoring, GitHub)</td><td>Terraform / OpenTofu</td><td>one workflow, one review process, thousands of providers</td></tr>
<tr><td>Developers want loops, types, tests in a real language</td><td>CDK (AWS) or Pulumi; Bicep on Azure is often enough</td><td>general-purpose code; CDKTF was archived in December 2025, so not for new work</td></tr>
<tr><td>Marketplace offer or policy remediation on Azure</td><td>ARM JSON (authored in Bicep)</td><td>those channels consume ARM</td></tr>
</table>
<p>For the company in our story it's the fourth row. There are three clouds now, and Terraform is already known, so new shared work goes there. The Azure product can stay in Bicep, because its team lives entirely in one cloud. Deployment Manager is the only thing that has to move, and it moves to Terraform.</p>
<p>Whatever you choose, the working rules are the same. Preview in the pull request. Apply from the pipeline, with a workload identity. No changes from the console in production. Detect drift or prevent it. And protect resources that hold data (DeletionPolicy, locks, <code>prevent_destroy</code>).</p>
<blockquote>💡 Real world: a common and healthy split is "Terraform for the shared platform (network, DNS, monitoring, identity) across clouds, and the native tool where a team lives entirely in one cloud". The price is two review processes. Write down which repository owns which resource, so that the two never fight over the same thing.</blockquote>
<p>And when you open a tool you've never seen, ask the same three questions: where is the state, can I trust the preview, and what happens when I delete a block? If your answer is Terraform and it's growing, continue to <a href="#/lesson/staff-terraform-at-scale">Terraform at scale</a>. For the pipeline around it, read <a href="#/lesson/terraform-production-workflow">the production workflow</a>.</p>`,
          `<p>בחר לפי איפה אתה רץ ומי יתחזק את זה, לא לפי התחביר שאתה אוהב. רוב הארגונים מגיעים לכלי ראשי אחד ועוד חריג מקורי אחד או שניים. מצא את השורה שמתארת אותך:</p>
<table>
<tr><th>מצב</th><th>בחירה</th><th>למה</th></tr>
<tr><td>רק AWS, רוצים כלי שנתמך על ידי AWS, baselines לכל הארגון</td><td>CloudFormation / CDK (ועוד StackSets)</td><td>state מנוהל, rollback אוטומטי, ו-StackSets שנפרסים אוטומטית ל-accounts חדשים</td></tr>
<tr><td>רק Azure, צריך תמיכה במשאבים מהיום הראשון</td><td>Bicep (ועוד deployment stacks)</td><td>ה-types נוצרים מה-API specs של ARM; אין state להפעיל</td></tr>
<tr><td>GCP</td><td>Terraform, בהרצה עצמית או דרך Infrastructure Manager</td><td>Deployment Manager עבר את סוף התמיכה</td></tr>
<tr><td>שני עננים או יותר, או SaaS (DNS, CDN, monitoring, GitHub)</td><td>Terraform / OpenTofu</td><td>workflow אחד, תהליך review אחד, אלפי providers</td></tr>
<tr><td>מפתחים רוצים לולאות, types ובדיקות בשפה אמיתית</td><td>CDK (ב-AWS) או Pulumi; ב-Azure לרוב Bicep מספיק</td><td>קוד כללי; CDKTF הועבר לארכיון בדצמבר 2025, אז לא לעבודה חדשה</td></tr>
<tr><td>הצעה ב-Marketplace או remediation של policy ב-Azure</td><td>ARM JSON (שנכתב ב-Bicep)</td><td>הערוצים האלה צורכים ARM</td></tr>
</table>
<p>לחברה בסיפור שלנו מתאימה השורה הרביעית. יש עכשיו שלושה עננים, ואת Terraform כבר מכירים, ולכן עבודה משותפת חדשה נכנסת לשם. המוצר ב-Azure יכול להישאר ב-Bicep, כי הצוות שלו חי כולו בענן אחד. רק Deployment Manager חייב לעבור, והוא עובר ל-Terraform.</p>
<p>בכל בחירה, כללי העבודה זהים. עושים preview ב-PR. עושים apply מה-pipeline, עם workload identity. אין שינויים מה-console בפרודקשן. מזהים drift או מונעים אותו. ומגינים על משאבים שמחזיקים data (עם DeletionPolicy, עם locks או עם <code>prevent_destroy</code>).</p>
<blockquote>💡 מהשטח: חלוקה נפוצה ובריאה היא "Terraform לפלטפורמה המשותפת (רשת, DNS, monitoring, זהות) בכל העננים, וכלי מקורי כשצוות חי כולו בענן אחד". המחיר הוא שני תהליכי review. כתוב איזה repository הוא הבעלים של איזה משאב, כדי שהשניים לא יילחמו על אותו דבר.</blockquote>
<p>וכשתפתח כלי שלא ראית אף פעם, שאל את אותן שלוש שאלות: איפה ה-state, האם אפשר לסמוך על ה-preview, ומה קורה כשמוחקים בלוק? אם התשובה שלך היא Terraform והוא גדל, המשך <a href="#/lesson/staff-terraform-at-scale">לשיעור על Terraform בקנה מידה גדול</a>. על ה-pipeline שמסביבו קרא <a href="#/lesson/terraform-production-workflow">בשיעור על workflow לפרודקשן</a>.</p>`
        )
      }
    ],
    diagram:
`            AWS                     Azure                       Google Cloud
  CDK --synth--> CloudFormation   Bicep --build--> ARM        (Deployment Manager: support ended
  YAML/JSON ---> (stack = state)  ARM JSON ------> (no state)  2026-03-31, turned down 2027-06-30)
  preview: change set             preview: what-if            Infrastructure Manager
  drift: detect / REVERT_DRIFT    drift: stack deny settings   = managed Terraform (Cloud Build)
  scale: StackSets                deletes: deployment stacks   preview: previews create

  Terraform / OpenTofu ----providers----> AWS API | ARM API | Google APIs | SaaS
  state file you own (S3 / Blob / GCS / HCP)     preview: terraform plan (saved plan applied exactly)`,
    handsOn: [
      { cmd: "aws cloudformation describe-change-set --stack-name app-prod --change-set-name pr-482 --query 'Changes[].ResourceChange.[Action,LogicalResourceId,Replacement]' --output table", what: T("Review a CloudFormation change set the way a reviewer should: action and Replacement per resource. Any True on a stateful resource stops the merge.", "עוברים על change set של CloudFormation כמו ש-reviewer צריך: פעולה ו-Replacement לכל משאב. כל True על משאב stateful עוצר את ה-merge.") },
      { cmd: "aws cloudformation detect-stack-drift --stack-name app-prod && aws cloudformation describe-stack-resource-drifts --stack-name app-prod --stack-resource-drift-status-filters MODIFIED DELETED", what: T("Start drift detection on a stack and list resources whose live configuration differs from the template (detection runs asynchronously; re-run the second command after a few seconds).", "מפעילים זיהוי drift על stack ומציגים משאבים שהקונפיגורציה החיה שלהם שונה מה-template (הזיהוי רץ אסינכרונית; מריצים את הפקודה השנייה שוב אחרי כמה שניות).") },
      { cmd: "az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam", what: T("The Azure preview. Compare its output shape with the change set above: a prediction per resource and property, no saved artefact to apply.", "ה-preview של Azure. תשווה את צורת הפלט ל-change set שלמעלה: תחזית לכל משאב ו-property, בלי תוצר שמור שמוחלים.") },
      { cmd: "gcloud infra-manager deployments list --location=europe-west1 --format='table(name.basename(), state, latestRevision.basename())'", what: T("List Infrastructure Manager deployments in a region with their state and latest revision. Each revision is one managed Terraform apply.", "מציגים את ה-deployments של Infrastructure Manager ב-region עם המצב והגרסה האחרונה שלהם. כל revision הוא apply מנוהל אחד של Terraform.") },
      { cmd: "terraform plan -detailed-exitcode -out=tfplan; echo \"exit=$?\"", what: T("Terraform's drift and change check: exit 0 = no changes, 1 = error, 2 = changes present. Run it nightly per state to detect drift.", "בדיקת ה-drift והשינויים של Terraform: יציאה 0 = אין שינויים, 1 = שגיאה, 2 = יש שינויים. מריצים כל לילה לכל state כדי לזהות drift.") }
    ],
    mnemonic: T(
      "AWS keeps the deed (stack), Azure checks the registry (no state), Google hired Terraform (Infra Manager), Terraform carries its own deed everywhere (state file).",
      "AWS שומר את השטר (stack), Azure בודק ברישום (בלי state), Google שכרה את Terraform (Infra Manager), ו-Terraform סוחב את השטר שלו לכל מקום (קובץ state)."
    ),
    pitfalls: [
      T("Starting new GCP work on Deployment Manager because an old tutorial uses it. Support ended March 31, 2026 and the service shuts down on June 30, 2027; use Terraform (or Infra Manager).", "להתחיל עבודה חדשה ב-GCP על Deployment Manager כי מדריך ישן משתמש בו. התמיכה הסתיימה ב-31 במרץ 2026 והשירות נסגר ב-30 ביוני 2027; משתמשים ב-Terraform (או ב-Infra Manager)."),
      T("Expecting plain ARM/Bicep deployments to delete resources removed from the file. They don't; use deployment stacks (not Complete mode) when you want that.", "לצפות ש-deployments רגילים של ARM או Bicep ימחקו משאבים שהוסרו מהקובץ. הם לא; כשרוצים את זה משתמשים ב-deployment stacks (לא במצב Complete)."),
      T("Ignoring the Replacement column in a CloudFormation change set. 'Modify' with Replacement=True on a database means a new, empty database.", "להתעלם מעמודת Replacement ב-change set של CloudFormation. 'Modify' עם Replacement=True על database אומר database חדש וריק."),
      T("Managing the same resource from two tools (Terraform and a native stack). Each will 'fix' the other's changes; give every resource exactly one owner.", "לנהל את אותו משאב משני כלים (Terraform ו-stack מקורי). כל אחד 'יתקן' את השינויים של השני; לכל משאב צריך להיות בדיוק owner אחד.")
    ],
    interview: [
      {
        q: T("Compare how Terraform, CloudFormation and ARM keep track of what they manage.", "תשווה איך Terraform, CloudFormation ו-ARM עוקבים אחרי מה שהם מנהלים."),
        a: T("Terraform keeps a state file you store and lock yourself; it maps addresses to real IDs, so removing code destroys the resource and a lost or corrupt state is a real incident. CloudFormation keeps the state inside the service per stack, updates are transactional with automatic rollback, and drift detection is built in. ARM keeps no state at all: each deployment converges reality to the template and history is just a log, so nothing to corrupt, but removed resources are not deleted unless you use a deployment stack (or the deprecated Complete mode). Infra Manager on GCP is Terraform with Google storing the state.", "Terraform מחזיק קובץ state שאתה שומר ונועל בעצמך; הוא ממפה כתובות ל-IDs אמיתיים, אז הסרת קוד הורסת את המשאב, ו-state שאבד או הושחת הוא תקלה אמיתית. CloudFormation מחזיק את ה-state בתוך השירות לכל stack, העדכונים טרנזקציוניים עם rollback אוטומטי, וזיהוי drift מובנה. ARM לא מחזיק state בכלל: כל deployment מיישר את המציאות ל-template וההיסטוריה היא רק לוג, אז אין מה להשחית, אבל משאבים שהוסרו לא נמחקים אלא אם משתמשים ב-deployment stack (או במצב Complete שיוצא משימוש). Infra Manager ב-GCP הוא Terraform ש-Google שומרת לו את ה-state.")
      },
      {
        q: T("A team on GCP still uses Deployment Manager. What do you tell them?", "צוות ב-GCP עדיין משתמש ב-Deployment Manager. מה אתה אומר להם?"),
        a: T("Support ended on March 31, 2026 and the service is turned down on June 30, 2027, so they need a migration plan now. Their resources keep running, but the management layer goes away. Follow Google's path: convert configs with DM Convert to Terraform, import the resources into Infrastructure Manager or a self-run Terraform state, verify a clean plan with no changes, then abandon the DM deployment so deleting it doesn't delete resources. Pin the Terraform version, because Infra Manager defaults to 1.5.7 unless told otherwise.", "התמיכה הסתיימה ב-31 במרץ 2026 והשירות נסגר ב-30 ביוני 2027, אז הם צריכים תוכנית מיגרציה עכשיו. המשאבים ממשיכים לרוץ, אבל שכבת הניהול נעלמת. הולכים לפי המסלול של Google: ממירים את הקונפיגורציות עם DM Convert ל-Terraform, מייבאים את המשאבים ל-Infrastructure Manager או ל-state של Terraform בהרצה עצמית, מוודאים plan נקי בלי שינויים, ואז עושים abandon ל-deployment של DM כדי שמחיקה שלו לא תמחק משאבים. נועלים את גרסת ה-Terraform, כי Infra Manager משתמש ב-1.5.7 כברירת מחדל אם לא אומרים לו אחרת.")
      }
    ],
    quiz: [
      {
        q: T("Which tool keeps no state file and converges to the template on each deployment?", "איזה כלי לא מחזיק קובץ state ומיישר למצב ה-template בכל deployment?"),
        options: [T("Terraform", "Terraform"), T("Azure Resource Manager (ARM/Bicep)", "Azure Resource Manager (ARM/Bicep)"), T("CloudFormation", "CloudFormation"), T("Infrastructure Manager", "Infrastructure Manager")],
        answer: 1,
        explain: T("ARM is stateless; deployment history is a log. CloudFormation keeps stack state in the service, Terraform and Infra Manager keep a Terraform state.", "ARM הוא stateless; היסטוריית ה-deployments היא לוג. CloudFormation שומר את ה-state של ה-stack בשירות, ו-Terraform ו-Infra Manager שומרים state של Terraform.")
      },
      {
        q: T("What is Google's replacement for Deployment Manager?", "מה המחליף של Google ל-Deployment Manager?"),
        options: [T("Config Connector only", "רק Config Connector"), T("Cloud Build triggers", "Cloud Build triggers"), T("Infrastructure Manager, which runs Terraform as a managed service", "Infrastructure Manager, שמריץ Terraform כשירות מנוהל"), T("Anthos Config Management", "Anthos Config Management")],
        answer: 2,
        explain: T("Google points Deployment Manager users to Infrastructure Manager (Terraform-based), with DM Convert to translate configurations.", "Google מפנה את משתמשי Deployment Manager ל-Infrastructure Manager (מבוסס Terraform), עם DM Convert לתרגום הקונפיגורציות.")
      },
      {
        q: T("A CloudFormation change set shows 'Modify, Replacement: True' on an RDS instance. What will happen if you execute it?", "change set של CloudFormation מראה 'Modify, Replacement: True' על RDS instance. מה יקרה אם תריץ אותו?"),
        options: [T("A new DB instance is created and the old one deleted (subject to DeletionPolicy/UpdateReplacePolicy)", "ייווצר DB instance חדש והישן יימחק (בכפוף ל-DeletionPolicy ו-UpdateReplacePolicy)"), T("The DB is modified in place with no downtime", "ה-DB ישתנה במקום בלי השבתה"), T("Nothing, change sets are informational", "כלום, change sets הם רק מידע"), T("Drift detection starts", "זיהוי drift מתחיל")],
        answer: 0,
        explain: T("Replacement=True means create new, then delete old. For stateful resources that is data loss unless a snapshot/retain policy protects you.", "Replacement=True אומר ליצור חדש ואז למחוק את הישן. במשאבים stateful זה אובדן data, אלא אם מדיניות snapshot או retain מגינה עליך.")
      },
      {
        q: T("Which preview is a prediction re-evaluated at deploy time, rather than an artefact applied exactly as reviewed?", "איזה preview הוא תחזית שמחושבת מחדש בזמן ה-deploy, ולא תוצר שמוחל בדיוק כמו שעבר review?"),
        options: [T("terraform plan -out=tfplan", "terraform plan -out=tfplan"), T("A CloudFormation change set", "change set של CloudFormation"), T("cdk synth output", "הפלט של cdk synth"), T("az deployment group what-if", "az deployment group what-if")],
        answer: 3,
        explain: T("What-if predicts; the deployment itself recomputes. A saved Terraform plan and a change set are executed exactly as created.", "What-if חוזה; ה-deployment עצמו מחשב מחדש. plan שמור של Terraform ו-change set מורצים בדיוק כמו שנוצרו.")
      }
    ],
    playground: "iac",
    related: ["iac-side-by-side", "iac-landscape", "arm-templates-deep", "bicep-deep", "terraform-production-workflow", "cloud-iac", "staff-terraform-at-scale", "cloud-big3-services-compare"]
  });

  // ------------------------------------------------------------------ scenario
  INFRA.scenarios.push({
    id: "arm-complete-mode-deletion",
    icon: "🧨",
    title: T("A Bicep deploy in Complete mode wiped a shared resource group", "deploy של Bicep במצב Complete מחק resource group משותף"),
    start: "s1",
    steps: {
      s1: {
        text: T(
          "14:07. Alerts from three teams at once: the orders API returns 500, the reporting job can't read its storage, and the support portal can't fetch secrets. All three live in the shared resource group rg-shared-prod. Ten minutes ago a new pipeline for a small Functions app went green. What do you do first?",
          "14:07. alerts משלושה צוותים בבת אחת: ה-API של ההזמנות מחזיר 500, ה-job של הדוחות לא מצליח לקרוא מה-storage שלו, ופורטל התמיכה לא מצליח להביא secrets. שלושתם חיים ב-resource group המשותף rg-shared-prod. לפני עשר דקות pipeline חדש של אפליקציית Functions קטנה עבר בירוק. מה אתה עושה קודם?"
        ),
        data: `$ az monitor activity-log list -g rg-shared-prod --offset 30m \\
    --query "[?operationName.value=='Microsoft.Resources/deployments/write' || contains(operationName.value,'delete')].{op:operationName.value, caller:caller, at:eventTimestamp}" -o table
Op                                                   Caller                                  At
---------------------------------------------------  --------------------------------------  -------------------
Microsoft.Resources/deployments/write                sp-func-orders-pipeline                 2026-12-11T13:56:40
Microsoft.KeyVault/vaults/delete                     sp-func-orders-pipeline                 2026-12-11T13:57:02
Microsoft.Storage/storageAccounts/delete             sp-func-orders-pipeline                 2026-12-11T13:57:05
Microsoft.Web/sites/delete                           sp-func-orders-pipeline                 2026-12-11T13:57:09
Microsoft.Web/serverfarms/delete                     sp-func-orders-pipeline                 2026-12-11T13:57:31`,
        choices: [
          { label: T("Look at the deployment the pipeline just ran: its mode and what it contained", "להסתכל על ה-deployment שה-pipeline הריץ הרגע: באיזה מצב ומה היה בו"), next: "s2", score: 10, feedback: T("Right. The activity log points at one deployment; confirm what it did before touching anything.", "נכון. ה-activity log מצביע על deployment אחד; קודם מוודאים מה הוא עשה, לפני שנוגעים במשהו.") },
          { label: T("Re-run the pipeline: maybe the deployment was half-finished", "להריץ שוב את ה-pipeline: אולי ה-deployment נעצר באמצע"), next: "lose", score: -20, feedback: T("Re-running the same template in the same mode deletes again whatever survived or was restored.", "הרצה חוזרת של אותו template באותו מצב מוחקת שוב את כל מה ששרד או שוחזר.") },
          { label: T("Start restoring everything from backups immediately", "להתחיל מיד לשחזר הכול מ-backups"), next: "s2", score: 0, feedback: T("Understandable, but you don't yet know what was deleted, why, or whether it will happen again on the next merge.", "מובן, אבל עדיין אתה לא יודע מה נמחק, למה, ואם זה יקרה שוב ב-merge הבא.") }
        ]
      },
      s2: {
        text: T(
          "The deployment history shows mode Complete. The template contained only the new Function App, its plan and its storage. Everything else in rg-shared-prod was deleted: the Key Vault, the reporting storage account, the orders web app and its App Service plan. The pipeline also runs on every merge to main, and two PRs are about to merge. What now?",
          "היסטוריית ה-deployments מראה מצב Complete. ה-template הכיל רק את ה-Function App החדשה, ה-plan שלה וה-storage שלה. כל השאר ב-rg-shared-prod נמחק: ה-Key Vault, ה-storage account של הדוחות, ה-web app של ההזמנות וה-App Service plan שלו. ה-pipeline גם רץ על כל merge ל-main, ושני PRs עומדים להתמזג. מה עכשיו?"
        ),
        data: `$ az deployment group show -g rg-shared-prod -n func-orders-20261211-1356 \\
    --query "{mode:properties.mode, state:properties.provisioningState, resources:properties.outputResources[].id}"
{
  "mode": "Complete",
  "state": "Succeeded",
  "resources": [
    ".../providers/Microsoft.Web/serverfarms/plan-func-orders",
    ".../providers/Microsoft.Web/sites/func-orders-prod",
    ".../providers/Microsoft.Storage/storageAccounts/stfuncorders01"
  ]
}
# pipeline yaml:  az deployment group create --mode Complete -g rg-shared-prod -f main.bicep`,
        choices: [
          { label: T("Stop the bleeding: disable the pipeline and put a CanNotDelete lock on rg-shared-prod, then recover", "לעצור את הדימום: לבטל את ה-pipeline ולשים lock מסוג CanNotDelete על rg-shared-prod, ואז לשחזר"), next: "s3", score: 15, feedback: T("Yes. A resource group lock also stops Complete mode from deleting, so even a missed pipeline run can't repeat the damage.", "כן. lock על ה-resource group גם מונע מ-Complete למחוק, אז אפילו ריצת pipeline שפספסת לא תחזור על הנזק.") },
          { label: T("Fix the pipeline to Incremental in a PR and merge it quickly", "לתקן את ה-pipeline ל-Incremental ב-PR ולמזג מהר"), next: "s3", score: 5, feedback: T("Good direction, but it races with the two PRs already queued that still run the old pipeline. Disable and lock first.", "כיוון טוב, אבל זה מתחרה בשני ה-PRs שכבר בתור ועדיין מריצים את ה-pipeline הישן. קודם לבטל ולנעול.") },
          { label: T("Deploy the old team templates on top to recreate everything", "לפרוס מעל את ה-templates הישנים של הצוותים כדי ליצור הכול מחדש"), next: "s3", score: -5, feedback: T("Redeploying recreates empty resources. For the Key Vault that even blocks recovery: a soft-deleted vault's name stays reserved, so creating a new one with that name fails, and you lose the secrets.", "פריסה מחדש יוצרת משאבים ריקים. ב-Key Vault זה אפילו חוסם שחזור: השם של vault שנמחק ב-soft delete נשאר שמור, אז יצירה של vault חדש באותו שם נכשלת, ואתה מאבד את ה-secrets.") }
        ]
      },
      s3: {
        text: T(
          "Pipeline disabled, lock in place. Now recovery. Which order do you restore in?",
          "ה-pipeline מבוטל, ה-lock במקום. עכשיו שחזור. באיזה סדר אתה משחזר?"
        ),
        data: `$ az keyvault list-deleted --query "[].{name:name, deleted:properties.deletionDate, purge:properties.scheduledPurgeDate}" -o table
Name             Deleted                    Purge
---------------  -------------------------  -------------------------
kv-shared-prod   2026-12-11T13:57:02+00:00  2027-03-11T13:57:02+00:00

$ az webapp deleted list --query "[?name=='orders-api-prod'].{name:name, id:deletedSiteId, deleted:deletedTimestamp}" -o table
Name             Id       Deleted
---------------  -------  -------------------
orders-api-prod  1187340  2026-12-11T13:57:09

storage account streportingprod01: recoverable from the portal (Restore deleted account) within 14 days,
if no account with the same name was created since`,
        choices: [
          { label: T("Key Vault first (az keyvault recover), then the storage account, then recreate the App Service plan from IaC and restore the web app into it (az webapp deleted restore), then verify each service", "קודם ה-Key Vault (az keyvault recover), אחר כך ה-storage account, ואז יוצרים מחדש את ה-App Service plan מה-IaC ומשחזרים לתוכו את ה-web app (az webapp deleted restore), ואז אימות לכל שירות"), next: "s4", score: 15, feedback: T("Correct order: secrets are a dependency of everything else, and soft-delete recovery keeps the same vault, secrets and access settings.", "סדר נכון: ה-secrets הם תלות של כל השאר, ושחזור מ-soft delete שומר את אותו vault, אותם secrets ואותן הגדרות גישה.") },
          { label: T("Web app first, customers are waiting", "קודם ה-web app, הלקוחות מחכים"), next: "s4", score: 0, feedback: T("The app comes back but can't read its secrets or storage, so it still returns 500. Dependencies first.", "האפליקציה חוזרת אבל לא מצליחה לקרוא את ה-secrets או את ה-storage, אז היא עדיין מחזירה 500. קודם התלויות.") },
          { label: T("Purge the soft-deleted vault and create a clean one from the template", "לעשות purge ל-vault שנמחק ב-soft delete וליצור אחד נקי מה-template"), next: "lose", score: -25, feedback: T("Purge is permanent. Every secret, key and certificate is gone, and every app that used them breaks until someone recreates and rotates them.", "Purge הוא סופי. כל secret, מפתח ותעודה נעלמים, וכל אפליקציה שהשתמשה בהם נשברת עד שמישהו ייצור ויסובב אותם מחדש.") }
        ]
      },
      s4: {
        text: T(
          "16:40. All services are back and verified. In the postmortem, the team asks what to change so this cannot happen again. Which set of actions do you push for?",
          "16:40. כל השירותים חזרו ואומתו. ב-postmortem הצוות שואל מה לשנות כדי שזה לא יוכל לקרות שוב. על איזה סט פעולות אתה דוחף?"
        ),
        data: `Timeline
13:56  pipeline (new, copied from a sandbox repo) deploys with --mode Complete to rg-shared-prod
13:57  4 resources deleted, deployment "Succeeded"
14:07  first alerts
14:21  pipeline disabled, CanNotDelete lock on rg-shared-prod
15:05  Key Vault recovered; 15:30 storage restored; 16:10 plan + web app restored
16:40  all services verified
No what-if step in the pipeline; no lock on the resource group; the pipeline identity had Contributor on it.`,
        choices: [
          { label: T("Incremental only (policy check in CI that rejects --mode Complete), what-if in every PR that fails on undeclared Deletes, CanNotDelete locks on shared resource groups, one resource group per app, and deployment stacks with deny settings where deletes are wanted", "רק Incremental (בדיקה ב-CI שדוחה את מצב Complete), what-if בכל PR שנכשל על Delete שלא הוצהר, locks מסוג CanNotDelete על resource groups משותפים, resource group לכל אפליקציה, ו-deployment stacks עם deny settings איפה שרוצים מחיקות"), next: "win", score: 20, feedback: T("Defense in depth: the bad mode can't merge, the preview would have shown four deletes, the lock blocks deletion even if both fail, and shared groups stop being shared.", "Defense in depth: המצב המסוכן לא יכול להתמזג, ה-preview היה מראה ארבע מחיקות, ה-lock חוסם מחיקה גם אם שניהם נכשלים, וקבוצות משותפות מפסיקות להיות משותפות.") },
          { label: T("Tell engineers to be more careful with deployment flags", "להגיד למהנדסים להיזהר יותר עם דגלי deployment"), next: "lose", score: -10, feedback: T("A reminder is not a control. The same copy-paste will happen again in another repo.", "תזכורת היא לא בקרה. אותו copy-paste יקרה שוב ב-repo אחר.") },
          { label: T("Remove the pipeline identity's access to production", "להסיר לזהות של ה-pipeline את הגישה ל-production"), next: "win", score: 5, feedback: T("It reduces blast radius, but pipelines must deploy to prod. Without mode checks, what-if and locks, the next pipeline with access does the same.", "זה מקטין את ה-blast radius, אבל pipelines חייבים לפרוס ל-prod. בלי בדיקת מצב, what-if ו-locks, ה-pipeline הבא עם גישה יעשה אותו דבר.") }
        ]
      },
      win: {
        text: T(
          "Recovered in under three hours with no data loss, thanks to soft delete on Key Vault, App Service and storage. The postmortem lands real controls: Complete mode is blocked in CI, what-if fails PRs with unexpected deletes, shared resource groups are locked and being split per app, and teams that want deletions use deployment stacks.",
          "השחזור הסתיים בפחות משלוש שעות בלי אובדן data, בזכות soft delete ב-Key Vault, ב-App Service וב-storage. ה-postmortem מוביל לבקרות אמיתיות: מצב Complete חסום ב-CI, what-if מכשיל PRs עם מחיקות לא צפויות, ה-resource groups המשותפים נעולים ומפוצלים לפי אפליקציה, וצוותים שרוצים מחיקות משתמשים ב-deployment stacks."
        ),
        end: "win"
      },
      lose: {
        text: T(
          "The outage gets longer or the damage permanent: either the same template deleted things again, or secrets were purged and every dependent app had to be re-keyed by hand. Lesson: stop the trigger first, lock the resource group, recover soft-deleted resources in dependency order, and never purge during an incident.",
          "ההשבתה מתארכת או שהנזק נהיה סופי: או שאותו template מחק שוב, או שה-secrets עברו purge וכל אפליקציה תלויה הייתה צריכה מפתחות חדשים ידנית. הלקח: קודם עוצרים את ה-trigger, נועלים את ה-resource group, משחזרים משאבים מ-soft delete לפי סדר התלויות, ואף פעם לא עושים purge בזמן תקלה."
        ),
        end: "lose"
      }
    },
    lessons: ["arm-templates-deep", "bicep-deep"]
  });

  // ------------------------------------------------------------------ glossary
  INFRA.glossary.push(
    { term: "ARM template", track: "cloud", def: T("The JSON document Azure Resource Manager executes: $schema, contentVersion, parameters, variables, functions, resources, outputs. Bicep compiles to it.", "מסמך ה-JSON ש-Azure Resource Manager מריץ, עם parameters, variables, resources ו-outputs. גם Bicep מתקמפל אליו."), lesson: "arm-templates-deep" },
    { term: "Complete mode", track: "cloud", aliases: ["complete deployment mode"], def: T("ARM deployment mode that deletes resources in the resource group that are not in the template. Not recommended and being deprecated; use deployment stacks for deletions.", "מצב deployment של ARM שמוחק משאבים ב-resource group שלא נמצאים ב-template. לא מומלץ ויוצא משימוש; למחיקות משתמשים ב-deployment stacks."), lesson: "arm-templates-deep" },
    { term: "Template spec", track: "cloud", def: T("An Azure resource that stores a versioned ARM template (or Bicep) so others can deploy it with read access via RBAC, instead of sharing files or SAS URLs.", "משאב של Azure ששומר ARM template (או Bicep) עם גרסה, כך שאחרים יכולים לפרוס אותו עם הרשאת קריאה דרך RBAC, במקום לשתף קבצים או כתובות SAS."), lesson: "arm-templates-deep" },
    { term: "Change set", track: "cloud", def: T("CloudFormation's preview: the list of actions (Add, Modify, Remove) and Replacement per resource that an update will perform; nothing changes until it is executed.", "ה-preview של CloudFormation: רשימת הפעולות (Add, Modify, Remove) וה-Replacement לכל משאב שעדכון יבצע; שום דבר לא משתנה עד שמריצים אותו."), lesson: "iac-native-tools-compare" },
    { term: "Infrastructure Manager", track: "cloud", aliases: ["Infra Manager"], def: T("Google Cloud's managed Terraform service: runs plan (previews) and apply in Cloud Build and stores the state; the replacement for Deployment Manager.", "שירות ה-Terraform המנוהל של Google Cloud: מריץ plan (previews) ו-apply ב-Cloud Build ושומר את ה-state; המחליף של Deployment Manager."), lesson: "iac-native-tools-compare" },
    { term: "Unit economics", track: "observability", def: T("Cost divided by a unit of business work (per 1k requests, per tenant, per GB), so growth and efficiency can be told apart.", "עלות חלקי יחידה של עבודה עסקית (ל-1,000 בקשות, ל-tenant, ל-GB), כדי שאפשר יהיה להבדיל בין צמיחה ליעילות."), lesson: "measure-infra-platform" },
    { term: "Counter-metric", track: "observability", def: T("A metric paired with a target that gets worse if the target is gamed, such as CPU throttling next to a utilization target.", "מדד שמוצמד ליעד ומחמיר אם משחקים ביעד, למשל CPU throttling לצד יעד ניצולת."), lesson: "measure-infra-platform" }
  );
})();
