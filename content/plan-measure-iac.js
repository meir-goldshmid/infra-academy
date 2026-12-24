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
    analogy: T(
      "Think of a hospital. The board cares about one thing: patients leave healthier (the business outcome). Each ward has its own targets: ER wait under 30 minutes (service SLOs). Nurses watch pulse, blood pressure and temperature (golden signals). And the pharmacy tracks how many beds and oxygen tanks are left (saturation). A hospital that only counts oxygen tanks has no idea whether patients get better, and one that only watches the board report finds out about the oxygen shortage when it's too late. You need the whole chain, and you need to know which number feeds which.",
      "תחשוב על בית חולים. ההנהלה מתעניינת בדבר אחד: מטופלים יוצאים בריאים יותר (התוצאה העסקית). לכל מחלקה יש יעדים משלה, למשל המתנה במיון מתחת ל-30 דקות (ה-SLO-ים של השירותים). האחיות עוקבות אחרי דופק, לחץ דם וחום (golden signals). ובית המרקחת סופר כמה מיטות ובלוני חמצן נשארו (saturation). בית חולים שסופר רק בלוני חמצן לא יודע אם המטופלים מבריאים, ובית חולים שמסתכל רק על הדוח להנהלה יגלה את המחסור בחמצן מאוחר מדי. צריך את כל השרשרת, וצריך לדעת איזה מספר מזין איזה."
    ),
    sections: [
      {
        h: T("The metrics tree: from business outcome down to saturation", "עץ המדדים: מהתוצאה העסקית עד ה-saturation"),
        body: T(
          `<p>The point: every infra metric you collect should hang under a business outcome. If you cannot draw the line from a metric up to something the business cares about, it is a debugging signal, not a KPI. Debugging signals belong on dashboards, not in reviews.</p>
<pre>Business outcome     checkout conversion 3.1%, revenue/hour
   |
Service SLOs         checkout-api: 99.9% of requests &lt; 400 ms (28 days)
   |                 payments: 99.95% success
Golden signals       latency p99, traffic (RPS), errors (5xx ratio), saturation
   |   (RED per service, USE per resource)
Resource saturation  CPU throttling %, memory working set / limit,
                     DB connections used / max, disk time-to-full, queue lag</pre>
<p>Read it both ways. <strong>Top-down</strong> answers "what should we measure?": conversion depends on checkout latency, latency depends on the DB pool, so DB connection saturation earns a place on the tree. <strong>Bottom-up</strong> answers "does this alert matter?": a node at 85% CPU with checkout well inside its SLO is a capacity note, not a page.</p>
<p>This lesson builds on the method lessons: <em>Golden Signals, RED &amp; USE</em> (what to watch per service and resource), <em>SLI, SLO, SLA</em> (how to pick targets) and <em>SLOs as Code</em> (how to generate the rules). Here we look one level up: how to measure the infrastructure <strong>as a whole</strong> and the team that runs it.</p>
<blockquote>💡 Real world: draw the tree on one page and give every node an owner. Most teams discover two things: a third of their dashboards hang under nothing, and the node that matters most (for example "DB connection saturation") has no alert at all.</blockquote>`,
          `<p>השורה התחתונה: כל מדד תשתית שאתה אוסף צריך להיות תלוי מתחת לתוצאה עסקית. אם אי אפשר למתוח קו ממדד עד משהו שהעסק מתעניין בו, זה אות ל-debugging, לא KPI. אותות debugging שייכים ל-dashboards, לא לישיבות review.</p>
<pre>Business outcome     checkout conversion 3.1%, revenue/hour
   |
Service SLOs         checkout-api: 99.9% of requests &lt; 400 ms (28 days)
   |                 payments: 99.95% success
Golden signals       latency p99, traffic (RPS), errors (5xx ratio), saturation
   |   (RED per service, USE per resource)
Resource saturation  CPU throttling %, memory working set / limit,
                     DB connections used / max, disk time-to-full, queue lag</pre>
<p>קוראים את העץ בשני הכיוונים. <strong>מלמעלה למטה</strong> הוא עונה על "מה למדוד?": ה-conversion תלוי ב-latency של ה-checkout, ה-latency תלוי ב-pool של ה-DB, ולכן ה-saturation של חיבורי ה-DB מרוויח מקום בעץ. <strong>מלמטה למעלה</strong> הוא עונה על "האם ה-alert הזה חשוב?": node על 85% CPU כשה-checkout עמוק בתוך ה-SLO שלו הוא הערת capacity, לא page.</p>
<p>השיעור הזה נשען על שיעורי השיטה: <em>Golden Signals, RED &amp; USE</em> (מה לראות לכל שירות ומשאב), <em>SLI, SLO, SLA</em> (איך בוחרים יעדים) ו-<em>SLOs as Code</em> (איך מייצרים את ה-rules). כאן עולים רמה אחת: איך מודדים את התשתית <strong>כמכלול</strong> ואת הצוות שמפעיל אותה.</p>
<blockquote>💡 מהשטח: צייר את העץ בעמוד אחד ותן לכל צומת owner. רוב הצוותים מגלים שני דברים: שליש מה-dashboards שלהם לא תלויים מתחת לשום דבר, ולצומת הכי חשוב (למשל saturation של חיבורי DB) אין alert בכלל.</blockquote>`
        )
      },
      {
        h: T("Unit economics, and allocation vs real usage", "Unit economics, והקצאה מול שימוש אמיתי"),
        body: T(
          `<p>The point: "the cloud bill went up 20%" means nothing on its own. If traffic grew 40%, you got <strong>cheaper</strong>. Unit economics divides cost by a unit of business work, so growth and efficiency stop hiding each other.</p>
<table>
<tr><th>Unit</th><th>Formula</th><th>Example</th></tr>
<tr><td>Cost per 1k requests</td><td>monthly cost of the serving stack / (monthly requests / 1000)</td><td>$42,000 / 1.2B req = $0.035 per 1k</td></tr>
<tr><td>Cost per tenant</td><td>shared cost split by a usage key (requests, CPU-seconds, GB) + dedicated cost</td><td>tenant A: $1,900/month on $6,000 revenue</td></tr>
<tr><td>Cost per GB stored / ingested</td><td>storage + replication + backup / GB-month</td><td>logs: $0.38 per GB ingested all-in</td></tr>
</table>
<p>The second number every platform needs is <strong>allocation efficiency</strong>: Kubernetes bills you for what Pods <em>request</em>, not what they use. These PromQL queries (cAdvisor + kube-state-metrics) show the two gaps:</p>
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
<p>Typical first measurement: usage/requests around 0.25-0.40 and requests/allocatable around 0.70. That means you pay for nodes that are "full" on paper while CPUs idle. The fix is right-sizing requests (see <em>Measuring What a Service Really Needs</em>), not buying a cheaper instance type.</p>
<blockquote>⚠️ Production tip: a <code>tenant</code> label on a request metric is fine for 200 tenants and a cardinality disaster for 200,000. For long-tail tenants, compute cost per tenant from logs or billing exports in the warehouse, not in Prometheus.</blockquote>`,
          `<p>השורה התחתונה: "חשבון הענן עלה ב-20%" לא אומר כלום בפני עצמו. אם ה-traffic גדל ב-40%, נהיית <strong>זול יותר</strong>. Unit economics מחלק את העלות ביחידה של עבודה עסקית, כך שצמיחה ויעילות מפסיקות להסתיר זו את זו.</p>
<table>
<tr><th>יחידה</th><th>נוסחה</th><th>דוגמה</th></tr>
<tr><td>עלות ל-1,000 בקשות</td><td>עלות חודשית של ה-stack שמגיש ÷ (בקשות בחודש ÷ 1000)</td><td>$42,000 ÷ 1.2B בקשות = $0.035 ל-1,000</td></tr>
<tr><td>עלות ל-tenant</td><td>עלות משותפת שמחולקת לפי מפתח שימוש (בקשות, CPU-seconds, GB) ועוד עלות ייעודית</td><td>tenant A: $1,900 בחודש מול $6,000 הכנסה</td></tr>
<tr><td>עלות ל-GB שנשמר או נקלט</td><td>storage, replication ו-backup ÷ GB-month</td><td>לוגים: $0.38 ל-GB שנקלט, הכול כלול</td></tr>
</table>
<p>המספר השני שכל פלטפורמה צריכה הוא <strong>יעילות ההקצאה</strong>: Kubernetes מחייב אותך על מה שה-Pod-ים <em>מבקשים</em>, לא על מה שהם צורכים. השאילתות האלה ב-PromQL (מ-cAdvisor ו-kube-state-metrics) מראות את שני הפערים:</p>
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
<p>מדידה ראשונה טיפוסית: usage/requests בסביבות 0.25 עד 0.40, ו-requests/allocatable בסביבות 0.70. כלומר אתה משלם על nodes ש"מלאים" על הנייר בזמן שה-CPU-ים מחכים. הפתרון הוא right-sizing של ה-requests (ראה <em>Measuring What a Service Really Needs</em>), לא לקנות instance type זול יותר.</p>
<blockquote>⚠️ טיפ לפרודקשן: label בשם <code>tenant</code> על מדד בקשות זה בסדר ל-200 tenants, ואסון cardinality ל-200,000. ל-tenants בזנב הארוך, חשב עלות ל-tenant מלוגים או מ-billing export ב-warehouse, לא ב-Prometheus.</blockquote>`
        )
      },
      {
        h: T("Measuring the platform team itself", "למדוד את צוות הפלטפורמה עצמו"),
        body: T(
          `<p>The point: a platform team's output is other teams' speed and safety. Measure that, not how many tools you installed. Use a small basket, because any single number gets gamed.</p>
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
<p>DORA is covered in depth in <em>Measuring Delivery: DORA, SPACE and DevEx</em>; what matters here is its place in the basket. A platform can make lead time worse for a quarter (migration) while making change failure rate and toil much better, and DORA alone would call that a failure.</p>
<pre># platform SLO examples (PromQL)
# CI queue time p90 over 1h (histogram from your CI exporter)
histogram_quantile(0.9, sum by (le) (rate(ci_job_queue_seconds_bucket[1h])))

# deploy success rate over 7 days (Argo CD sync results)
sum(increase(argocd_app_sync_total{phase="Succeeded"}[7d]))
  / sum(increase(argocd_app_sync_total[7d]))</pre>
<blockquote>💡 Real world: adoption is the most honest platform metric when it is <strong>voluntary</strong>. If teams are forced onto the golden path, adoption is 100% and tells you nothing; then the survey and the time-to-first-deploy carry the signal.</blockquote>`,
          `<p>השורה התחתונה: התוצר של צוות פלטפורמה הוא המהירות והבטיחות של צוותים אחרים. את זה מודדים, לא כמה כלים התקנת. משתמשים בסל קטן של מדדים, כי כל מספר יחיד יעברו עליו.</p>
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
<p>על DORA יש שיעור שלם (<em>Measuring Delivery: DORA, SPACE and DevEx</em>); מה שחשוב כאן זה המקום שלו בסל. פלטפורמה יכולה להחמיר את ה-lead time לרבעון אחד (בגלל מיגרציה) ובאותו זמן לשפר מאוד את ה-change failure rate ואת ה-toil, ו-DORA לבד היה קורא לזה כישלון.</p>
<pre># platform SLO examples (PromQL)
# CI queue time p90 over 1h (histogram from your CI exporter)
histogram_quantile(0.9, sum by (le) (rate(ci_job_queue_seconds_bucket[1h])))

# deploy success rate over 7 days (Argo CD sync results)
sum(increase(argocd_app_sync_total{phase="Succeeded"}[7d]))
  / sum(increase(argocd_app_sync_total[7d]))</pre>
<blockquote>💡 מהשטח: אימוץ הוא מדד הפלטפורמה הכי כן כשהוא <strong>מרצון</strong>. אם מכריחים צוותים לעבור ל-golden path, האימוץ הוא 100% והוא לא אומר כלום; אז הסקר והזמן עד deploy ראשון נושאים את האות.</blockquote>`
        )
      },
      {
        h: T("Scorecards per service", "Scorecards לכל שירות"),
        body: T(
          `<p>The point: a scorecard turns "production readiness" from a meeting into a list of automated checks per service, visible in the catalog, with levels teams can climb. In Backstage this is done with plugins (the open-source Tech Insights plugin, or commercial ones such as Spotify's Soundcheck); other portals have the same idea built in.</p>
<table>
<tr><th>Level</th><th>Checks (each one automated)</th></tr>
<tr><td>Bronze</td><td>has an owner team in the catalog; alerts route to an on-call rotation; CPU/memory requests set on every container</td></tr>
<tr><td>Silver</td><td>an SLO is defined and was met in the last 28 days; runbook linked; PodDisruptionBudget present; base image younger than 30 days</td></tr>
<tr><td>Gold</td><td>no critical CVEs older than 14 days; DR restore tested this quarter; cost per 1k requests tracked; on the golden-path pipeline</td></tr>
</table>
<p>Each check is a query against a source you already have. Illustrative check definitions (the shape varies by tool):</p>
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
<p>Rules that keep scorecards useful: few checks (8-12), each with a link to "how to fix", a deadline per level agreed with teams, and a leaderboard by <em>team</em>, not by person. Roll the results up: "72% of tier-1 services are Silver or better" is a platform KPI the leadership understands.</p>
<blockquote>⚠️ Production tip: a check that fails for reasons the team cannot fix (the platform's base image is old) destroys trust in the whole scorecard. Fix the platform first, then turn the check on.</blockquote>`,
          `<p>השורה התחתונה: scorecard הופך "מוכנות לפרודקשן" מישיבה לרשימה של בדיקות אוטומטיות לכל שירות, שמופיעה ב-catalog, עם רמות שצוותים מטפסים בהן. ב-Backstage עושים את זה עם plugins (ה-plugin הפתוח Tech Insights, או מסחריים כמו Soundcheck של Spotify); בפורטלים אחרים אותו רעיון מובנה.</p>
<table>
<tr><th>רמה</th><th>בדיקות (כל אחת אוטומטית)</th></tr>
<tr><td>Bronze</td><td>יש צוות owner ב-catalog; ה-alerts מנותבים לרוטציית on-call; requests של CPU וזיכרון מוגדרים לכל container</td></tr>
<tr><td>Silver</td><td>מוגדר SLO והוא עמד ב-28 הימים האחרונים; יש קישור ל-runbook; קיים PodDisruptionBudget; ה-base image צעיר מ-30 יום</td></tr>
<tr><td>Gold</td><td>אין CVE קריטי שפתוח יותר מ-14 יום; שחזור DR נבדק ברבעון הזה; עוקבים אחרי עלות ל-1,000 בקשות; על ה-pipeline של ה-golden path</td></tr>
</table>
<p>כל בדיקה היא שאילתה מול מקור שכבר יש לך. הגדרות בדיקה לדוגמה (המבנה משתנה בין כלים):</p>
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
<p>כללים שמשאירים את ה-scorecards שימושיים: מעט בדיקות (8 עד 12), לכל אחת קישור ל"איך מתקנים", דדליין לכל רמה שסוכם עם הצוותים, ולוח תוצאות לפי <em>צוות</em>, לא לפי אדם. מסכמים כלפי מעלה: "72% משירותי tier-1 ב-Silver ומעלה" הוא KPI של פלטפורמה שההנהלה מבינה.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדיקה שנכשלת מסיבות שהצוות לא יכול לתקן (ה-base image של הפלטפורמה ישן) הורסת את האמון בכל ה-scorecard. קודם מתקנים את הפלטפורמה, ורק אז מדליקים את הבדיקה.</blockquote>`
        )
      },
      {
        h: T("Targets, baselines, Goodhart's law and counter-metrics", "יעדים, baselines, חוק Goodhart ו-counter-metrics"),
        body: T(
          `<p>The point: "when a measure becomes a target, it ceases to be a good measure" (Goodhart's law). You cannot avoid targets, so you defend them: measure a baseline first, set the target from the baseline and the business need, and pair every target with a <strong>counter-metric</strong> that gets worse if someone games it.</p>
<table>
<tr><th>Target</th><th>How it gets gamed</th><th>Counter-metric</th></tr>
<tr><td>CPU usage/requests ≥ 0.6</td><td>squeeze requests until Pods throttle</td><td>CPU throttling % and p99 latency</td></tr>
<tr><td>Cost per 1k requests −20%</td><td>drop replicas, skip a zone</td><td>SLO attainment, AZ spread</td></tr>
<tr><td>Deploy frequency ×2</td><td>split one change into ten trivial deploys</td><td>change failure rate, lead time</td></tr>
<tr><td>Ticket resolution time &lt; 1 day</td><td>close fast, reopen later</td><td>reopen rate, satisfaction</td></tr>
<tr><td>Alert count −50%</td><td>delete alerts</td><td>incidents detected by customers first</td></tr>
</table>
<p>How to set a target that holds:</p>
<ol>
<li><strong>Baseline</strong> 4-6 weeks of data, including one peak (month end, a campaign). One week lies.</li>
<li><strong>Distribution, not average</strong>: "p90 time to first deploy", "75% of services Silver". Averages hide the teams that struggle.</li>
<li><strong>Target from need</strong>: "unit cost must fall 15% so margin survives the new price plan" beats "industry says 0.7".</li>
<li><strong>Write the counter-metric next to it</strong>, with its own threshold: "usage/requests 0.6 <em>while</em> throttling &lt; 5% of periods".</li>
</ol>
<pre># the counter-metric for the efficiency target: throttled CFS periods ratio
sum by (namespace) (rate(container_cpu_cfs_throttled_periods_total{container!=""}[5m]))
  / sum by (namespace) (rate(container_cpu_cfs_periods_total{container!=""}[5m]))</pre>
<blockquote>💡 Real world: never put infra metrics into individual performance reviews. The day an engineer's bonus depends on "cost per request", someone deletes the staging DR replica, and you learn about it during the next region outage.</blockquote>`,
          `<p>השורה התחתונה: "כשמדד הופך ליעד, הוא מפסיק להיות מדד טוב" (חוק Goodhart). אי אפשר בלי יעדים, אז מגינים עליהם: קודם מודדים baseline, קובעים את היעד לפי ה-baseline והצורך העסקי, ולכל יעד מצמידים <strong>counter-metric</strong> שמחמיר אם מישהו משחק במדד.</p>
<table>
<tr><th>יעד</th><th>איך משחקים בו</th><th>Counter-metric</th></tr>
<tr><td>CPU usage/requests ≥ 0.6</td><td>לוחצים את ה-requests עד שה-Pod-ים נחנקים (throttling)</td><td>אחוז CPU throttling ו-latency של p99</td></tr>
<tr><td>עלות ל-1,000 בקשות −20%</td><td>מורידים replicas, מוותרים על zone</td><td>עמידה ב-SLO, פיזור בין AZ-ים</td></tr>
<tr><td>Deploy frequency פי 2</td><td>מפצלים שינוי אחד לעשרה deploys טריוויאליים</td><td>change failure rate ו-lead time</td></tr>
<tr><td>זמן סגירת ticket מתחת ליום</td><td>סוגרים מהר ופותחים מחדש אחר כך</td><td>אחוז פתיחה מחדש, שביעות רצון</td></tr>
<tr><td>כמות alerts −50%</td><td>מוחקים alerts</td><td>תקלות שלקוחות גילו לפנינו</td></tr>
</table>
<p>איך קובעים יעד שמחזיק:</p>
<ol>
<li><strong>Baseline</strong> של 4 עד 6 שבועות נתונים, כולל peak אחד (סוף חודש, קמפיין). שבוע אחד משקר.</li>
<li><strong>התפלגות, לא ממוצע</strong>: "p90 של זמן עד deploy ראשון", "75% מהשירותים ב-Silver". ממוצעים מסתירים את הצוותים שמתקשים.</li>
<li><strong>יעד מתוך צורך</strong>: "עלות היחידה חייבת לרדת ב-15% כדי שהמרווח ישרוד את תוכנית התמחור החדשה" עדיף על "בתעשייה אומרים 0.7".</li>
<li><strong>כותבים את ה-counter-metric לידו</strong>, עם סף משלו: "usage/requests של 0.6, <em>בתנאי</em> ש-throttling מתחת ל-5% מה-periods".</li>
</ol>
<pre># the counter-metric for the efficiency target: throttled CFS periods ratio
sum by (namespace) (rate(container_cpu_cfs_throttled_periods_total{container!=""}[5m]))
  / sum by (namespace) (rate(container_cpu_cfs_periods_total{container!=""}[5m]))</pre>
<blockquote>💡 מהשטח: אף פעם אל תכניס מדדי תשתית להערכת ביצועים אישית. ביום שהבונוס של מהנדס תלוי ב"עלות לבקשה", מישהו מוחק את ה-replica של ה-DR ב-staging, ואתה מגלה את זה בהשבתת ה-region הבאה.</blockquote>`
        )
      },
      {
        h: T("The review ritual: weekly, monthly, quarterly", "טקס ה-review: שבועי, חודשי, רבעוני"),
        body: T(
          `<p>The point: metrics change behaviour only when someone looks at them on a fixed rhythm and leaves with an owner and a date. Three cadences, each with a short fixed agenda:</p>
<table>
<tr><th>Cadence</th><th>Who, how long</th><th>Agenda</th></tr>
<tr><td>Weekly ops review</td><td>platform + on-call, 30 min</td><td>SLO burn per tier-1 service; incidents and their action items; top 3 toil sources; cost anomalies over 10% week over week</td></tr>
<tr><td>Monthly service review</td><td>platform + team leads, 45 min</td><td>scorecard movement; unit cost trend per service; capacity headroom vs forecast; the 2-3 services furthest from Silver</td></tr>
<tr><td>Quarterly business review</td><td>platform + engineering leadership + finance, 60 min</td><td>unit economics trend vs plan; adoption and survey results; DORA trend; what we stop, start, continue; next quarter's bets</td></tr>
</table>
<p>Make the weekly one cheap: a single dashboard with one row per tier-1 service, ordered by error-budget burn, so the meeting reads top to bottom. Every red cell either gets an owner and a date or an explicit "accepted, because...".</p>
<pre>Weekly ops review, 2026-12-07
service        SLO 28d   budget left   p99     cost/1k req   toil hrs
checkout-api   99.93%    30%           310 ms  $0.034        2
payments       99.97%    40%           180 ms  $0.051        0
search         99.71%    -190%  !!     820 ms  $0.012        11  !!
Actions: search -&gt; freeze feature deploys until budget &gt; 0 (owner: search lead, 12-14)
         search toil -&gt; automate index rebuild (owner: platform, 12-21)</pre>
<blockquote>💡 Real world: write the quarterly numbers into a short memo before the meeting and spend the meeting on decisions. A platform team that shows "cost per 1k requests fell from $0.049 to $0.035 while traffic doubled" gets its next headcount; one that shows a wall of Grafana panels does not.</blockquote>`,
          `<p>השורה התחתונה: מדדים משנים התנהגות רק כשמישהו מסתכל עליהם בקצב קבוע ויוצא עם owner ותאריך. שלושה קצבים, לכל אחד סדר יום קצר וקבוע:</p>
<table>
<tr><th>קצב</th><th>מי, כמה זמן</th><th>סדר יום</th></tr>
<tr><td>Ops review שבועי</td><td>פלטפורמה ו-on-call, 30 דקות</td><td>שריפת SLO לכל שירות tier-1; תקלות וה-action items שלהן; 3 מקורות ה-toil הגדולים; חריגות עלות של יותר מ-10% שבוע מול שבוע</td></tr>
<tr><td>Review חודשי לשירותים</td><td>פלטפורמה וראשי צוותים, 45 דקות</td><td>תזוזה ב-scorecard; מגמת עלות היחידה לכל שירות; headroom של capacity מול התחזית; 2 עד 3 השירותים הכי רחוקים מ-Silver</td></tr>
<tr><td>Business review רבעוני</td><td>פלטפורמה, הנהלת הנדסה וכספים, 60 דקות</td><td>מגמת unit economics מול התוכנית; אימוץ ותוצאות הסקר; מגמת DORA; מה מפסיקים, מתחילים, ממשיכים; ההימורים של הרבעון הבא</td></tr>
</table>
<p>תעשה את השבועי זול: dashboard אחד עם שורה לכל שירות tier-1, ממוין לפי שריפת ה-error budget, כך שקוראים את הישיבה מלמעלה למטה. כל תא אדום מקבל owner ותאריך, או "מקובל, כי..." מפורש.</p>
<pre>Weekly ops review, 2026-12-07
service        SLO 28d   budget left   p99     cost/1k req   toil hrs
checkout-api   99.93%    30%           310 ms  $0.034        2
payments       99.97%    40%           180 ms  $0.051        0
search         99.71%    -190%  !!     820 ms  $0.012        11  !!
Actions: search -&gt; freeze feature deploys until budget &gt; 0 (owner: search lead, 12-14)
         search toil -&gt; automate index rebuild (owner: platform, 12-21)</pre>
<blockquote>💡 מהשטח: כתוב את המספרים הרבעוניים במזכר קצר לפני הישיבה, ותקדיש את הישיבה להחלטות. צוות פלטפורמה שמראה "העלות ל-1,000 בקשות ירדה מ-$0.049 ל-$0.035 בזמן שה-traffic הוכפל" מקבל את התקן הבא; צוות שמראה קיר של פאנלים ב-Grafana לא מקבל.</blockquote>`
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
    analogy: T(
      "Planning infrastructure is like renovating a house you still live in. The architect's drawing (the blueprint) is one evening of work. The real plan is everything around it: what the family actually needs, what the walls are made of today, how many people will live there in three years, which work you hire out, which room is done first so you can still cook, what could go wrong with the plumbing, the budget, and the honest answer to 'can we also add a pool?': not this year.",
      "תכנון תשתית דומה לשיפוץ של בית שאתה עדיין גר בו. השרטוט של האדריכל (ה-blueprint) הוא ערב אחד של עבודה. התוכנית האמיתית היא כל מה שמסביב: מה המשפחה באמת צריכה, ממה הקירות עשויים היום, כמה אנשים יגורו שם בעוד שלוש שנים, איזו עבודה נותנים לקבלן, איזה חדר נגמר ראשון כדי שעדיין יהיה איפה לבשל, מה יכול להשתבש עם האינסטלציה, התקציב, והתשובה הכנה לשאלה 'אפשר גם בריכה?': לא השנה."
    ),
    sections: [
      {
        h: T("The process on one page, and the intake form", "התהליך בעמוד אחד, וטופס ה-intake"),
        body: T(
          `<p>The point: <em>Plan a Product's Infrastructure End to End</em> teaches <strong>which</strong> decisions to make (cloud, network, compute, data...). This lesson is the <strong>process</strong> that carries those decisions from a vague request to a roadmap people commit to.</p>
<pre>intake -&gt; current state -&gt; capacity forecast -&gt; options (build/buy/managed)
   -&gt; RFC (debate) -&gt; ADR (decision) -&gt; milestones + exit criteria
   -&gt; risk register + cost model -&gt; quarterly roadmap -&gt; review every quarter</pre>
<p>It starts with intake. Most bad plans come from a request like "we need Kubernetes" that nobody turned into requirements. A one-page form forces the requester to state the problem, not the solution:</p>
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
<p>Triage every intake in a weekly slot: accept into planning, merge with an existing item, or decline with a reason. An intake without a business driver or a decision owner goes back to the requester.</p>
<blockquote>💡 Real world: the "out of scope" line saves more time than any other. Writing "ML platform: not in this plan" in week one prevents three months of scope creep.</blockquote>`,
          `<p>השורה התחתונה: השיעור <em>Plan a Product's Infrastructure End to End</em> מלמד <strong>אילו</strong> החלטות לקבל (ענן, רשת, compute, data...). השיעור הזה הוא ה<strong>תהליך</strong> שמוביל את ההחלטות האלה מבקשה מעורפלת ועד roadmap שאנשים מתחייבים אליו.</p>
<pre>intake -&gt; current state -&gt; capacity forecast -&gt; options (build/buy/managed)
   -&gt; RFC (debate) -&gt; ADR (decision) -&gt; milestones + exit criteria
   -&gt; risk register + cost model -&gt; quarterly roadmap -&gt; review every quarter</pre>
<p>הכול מתחיל ב-intake. רוב התוכניות הגרועות מתחילות בבקשה כמו "אנחנו צריכים Kubernetes" שאף אחד לא הפך לדרישות. טופס של עמוד אחד מכריח את המבקש לנסח את הבעיה, לא את הפתרון:</p>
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
<p>עושים triage לכל intake במשבצת שבועית: מקבלים לתכנון, ממזגים עם פריט קיים, או דוחים עם סיבה. Intake בלי מניע עסקי או בלי בעל החלטה חוזר למבקש.</p>
<blockquote>💡 מהשטח: השורה "מחוץ ל-scope" חוסכת יותר זמן מכל שורה אחרת. לכתוב "ML platform: לא בתוכנית הזו" בשבוע הראשון מונע שלושה חודשים של scope creep.</blockquote>`
        )
      },
      {
        h: T("Current state and a capacity forecast you can defend", "מצב קיים ותחזית capacity שאפשר להגן עליה"),
        body: T(
          `<p>The point: plan from measured numbers, not from the architecture you wish you had. Two artefacts: a current-state inventory and a forecast.</p>
<p><strong>Current state</strong> in one table per component: what runs, where, owner, peak load, saturation at peak, monthly cost, known pain. Pull numbers from monitoring and the bill, not from memory.</p>
<p><strong>Forecast</strong>: pick the growth model that matches the business. Linear (+150 RPS per month) for mature products; compound (+8% per month) for growing ones. The difference after 12 months is large:</p>
<pre>today peak: 2,000 RPS
linear  +150/month : 2,000 + 12 x 150       = 3,800 RPS
compound +8%/month : 2,000 x 1.08^12 (2.52) = 5,040 RPS   &lt;- plan for this one, re-check quarterly

sizing per region (2 regions, active-active, each must survive the other failing):
  one pod measured at 400 RPS at 60% CPU (the headroom target)
  pods per region = 5,040 / 400 = 12.6 -&gt; 13, +1 for rolling deploys/AZ loss = 14
  normal day: each region carries ~2,520 RPS on 14 pods (~27% CPU); failover: ~54%</pre>
<p>Write the assumptions next to the numbers ("8% monthly growth from the sales plan; one pod = 400 RPS from the load test of 2026-10"), so the forecast can be challenged and updated instead of trusted blindly. How to measure the per-pod number is in <em>Measuring What a Service Really Needs</em>; why 60% and not 90% is in <em>Capacity Planning &amp; Load Testing</em>.</p>
<blockquote>⚠️ Production tip: put <strong>lead times</strong> in the forecast. Quota increases for large VM families or GPUs can take days to weeks, reserved capacity and savings plans are yearly commitments, and a second region needs network and compliance approvals. A forecast that ignores lead time finds the limit on the day you need it.</blockquote>`,
          `<p>השורה התחתונה: מתכננים ממספרים שנמדדו, לא מהארכיטקטורה שהיית רוצה שתהיה לך. שני תוצרים: מלאי של המצב הקיים ותחזית.</p>
<p><strong>מצב קיים</strong> בטבלה אחת לכל רכיב: מה רץ, איפה, owner, עומס בשיא, saturation בשיא, עלות חודשית וכאבים ידועים. את המספרים מושכים מה-monitoring ומהחשבון, לא מהזיכרון.</p>
<p><strong>תחזית</strong>: בוחרים את מודל הצמיחה שמתאים לעסק. ליניארי (150 RPS נוספים בחודש) למוצרים בוגרים; מצטבר (8% בחודש) למוצרים בצמיחה. ההבדל אחרי 12 חודשים גדול:</p>
<pre>today peak: 2,000 RPS
linear  +150/month : 2,000 + 12 x 150       = 3,800 RPS
compound +8%/month : 2,000 x 1.08^12 (2.52) = 5,040 RPS   &lt;- plan for this one, re-check quarterly

sizing per region (2 regions, active-active, each must survive the other failing):
  one pod measured at 400 RPS at 60% CPU (the headroom target)
  pods per region = 5,040 / 400 = 12.6 -&gt; 13, +1 for rolling deploys/AZ loss = 14
  normal day: each region carries ~2,520 RPS on 14 pods (~27% CPU); failover: ~54%</pre>
<p>כותבים את ההנחות ליד המספרים ("צמיחה של 8% בחודש מתוכנית המכירות; Pod אחד = 400 RPS מבדיקת העומס של 2026-10"), כדי שאפשר יהיה לערער על התחזית ולעדכן אותה במקום לסמוך עליה בעיניים עצומות. השיעור <em>Measuring What a Service Really Needs</em> מסביר איך מודדים את המספר ל-Pod, והשיעור <em>Capacity Planning &amp; Load Testing</em> מסביר למה 60% ולא 90%.</p>
<blockquote>⚠️ טיפ לפרודקשן: תכניס <strong>זמני המתנה</strong> לתחזית. הגדלת quota למשפחות VM גדולות או ל-GPU יכולה לקחת ימים עד שבועות, reserved capacity ו-savings plans הם התחייבויות שנתיות, ו-region שני צריך אישורי רשת ו-compliance. תחזית שמתעלמת מזמני המתנה פוגשת את הגבול ביום שבו אתה צריך אותו.</blockquote>`
        )
      },
      {
        h: T("Build vs buy vs managed, then RFC and ADR", "Build, buy או managed, ואחר כך RFC ו-ADR"),
        body: T(
          `<p>The point: for every big component, write down three options and score them on the same criteria. The cost you most often forget is <strong>people</strong>: operating a stateful system yourself takes a real share of an engineer, every year.</p>
<table>
<tr><th>Event streaming, 3 options</th><th>Build: Kafka on K8s (Strimzi)</th><th>Managed: Event Hubs (Kafka API)</th><th>Buy: Confluent Cloud</th></tr>
<tr><td>Infra cost / month (illustrative)</td><td>$3,500</td><td>$4,200</td><td>$6,800</td></tr>
<tr><td>People to operate</td><td>~0.5-1 FTE (upgrades, rebalancing, on-call)</td><td>~0.1 FTE</td><td>~0.1 FTE</td></tr>
<tr><td>Feature fit</td><td>full Kafka</td><td>Kafka protocol, some features differ (check what your clients use)</td><td>full Kafka + connectors</td></tr>
<tr><td>Lock-in / exit cost</td><td>low</td><td>medium</td><td>medium</td></tr>
<tr><td>Fits team skills</td><td>no Kafka operators today</td><td>yes</td><td>yes</td></tr>
</table>
<p>Add the FTE cost (one fully loaded engineer often costs more per month than the whole managed bill) and "build" usually loses, unless the system is your core competence or the scale is huge. The numbers above are illustrative; get real quotes.</p>
<p>Then put it in writing, in two documents with different jobs (details in <em>Design Docs, RFCs &amp; ADRs</em>):</p>
<ul>
<li><strong>RFC</strong>: the debate. Context, options, trade-offs, open questions. Reviewed by the teams who will live with it, with a decision date.</li>
<li><strong>ADR</strong>: the frozen outcome. One page: decision, why, consequences, and the <em>trigger to revisit</em> ("if throughput passes 200 MB/s, or the Kafka feature we need is still missing in Q4").</li>
</ul>
<blockquote>💡 Real world: a good rule is "RFC if the decision is expensive to reverse or crosses teams; ADR for every decision either way". Cheap, reversible choices (which log shipper) don't need an RFC; they need a line in the ADR log.</blockquote>`,
          `<p>השורה התחתונה: לכל רכיב גדול כותבים שלוש אופציות ומדרגים אותן לפי אותם קריטריונים. העלות ששוכחים הכי הרבה היא <strong>אנשים</strong>: להפעיל בעצמך מערכת stateful לוקח חלק אמיתי ממהנדס, כל שנה.</p>
<table>
<tr><th>Event streaming, שלוש אופציות</th><th>Build: Kafka על K8s (Strimzi)</th><th>Managed: Event Hubs (Kafka API)</th><th>Buy: Confluent Cloud</th></tr>
<tr><td>עלות תשתית לחודש (להמחשה)</td><td>$3,500</td><td>$4,200</td><td>$6,800</td></tr>
<tr><td>אנשים לתפעול</td><td>בערך 0.5 עד 1 FTE (שדרוגים, rebalancing, on-call)</td><td>בערך 0.1 FTE</td><td>בערך 0.1 FTE</td></tr>
<tr><td>התאמת יכולות</td><td>Kafka מלא</td><td>פרוטוקול Kafka, חלק מהיכולות שונות (בדוק במה ה-clients שלך משתמשים)</td><td>Kafka מלא ועוד connectors</td></tr>
<tr><td>Lock-in ועלות יציאה</td><td>נמוכה</td><td>בינונית</td><td>בינונית</td></tr>
<tr><td>מתאים לכישורי הצוות</td><td>אין היום מי שמתפעל Kafka</td><td>כן</td><td>כן</td></tr>
</table>
<p>תוסיף את עלות ה-FTE (מהנדס אחד, עם כל העלויות הנלוות, עולה לעתים קרובות יותר בחודש מכל החשבון של ה-managed), ו-build בדרך כלל מפסיד, אלא אם המערכת היא ליבת המומחיות שלך או שה-scale עצום. המספרים למעלה להמחשה; תביא הצעות מחיר אמיתיות.</p>
<p>ואז כותבים את זה בשני מסמכים עם תפקידים שונים (השיעור <em>Design Docs, RFCs &amp; ADRs</em> מפרט אותם):</p>
<ul>
<li><strong>RFC</strong>: הדיון. הקשר, אופציות, trade-offs, שאלות פתוחות. עובר review אצל הצוותים שיחיו איתו, עם תאריך החלטה.</li>
<li><strong>ADR</strong>: התוצאה המוקפאת. עמוד אחד: ההחלטה, למה, ההשלכות, וה-<em>trigger לבחינה מחדש</em> ("אם ה-throughput עובר 200 MB/s, או אם היכולת של Kafka שאנחנו צריכים עדיין חסרה ברבעון הרביעי").</li>
</ul>
<blockquote>💡 מהשטח: כלל טוב הוא "RFC אם ההחלטה יקרה לביטול או חוצה צוותים; ADR לכל החלטה בכל מקרה". בחירות זולות והפיכות (איזה כלי לשליחת לוגים) לא צריכות RFC; הן צריכות שורה ב-ADR log.</blockquote>`
        )
      },
      {
        h: T("Milestones with exit criteria, and a risk register", "Milestones עם תנאי יציאה, ו-risk register"),
        body: T(
          `<p>The point: a milestone is done when a <strong>measurable</strong> exit criterion is met, not when the work "feels finished". Each milestone should deliver something usable on its own, so the plan survives being cut in half.</p>
<table>
<tr><th>Milestone</th><th>Delivers</th><th>Exit criteria (all measurable)</th></tr>
<tr><td>M0 Foundations</td><td>landing zone, network, IaC pipeline</td><td>both regions' VNets and clusters created only from the pipeline; policy blocks public IPs; drift check green 7 days</td></tr>
<tr><td>M1 First tenant</td><td>one low-risk service on K8s in region A</td><td>runs 14 days within SLO; deploy &lt; 15 min from merge; runbook and alerts reviewed</td></tr>
<tr><td>M2 Golden path</td><td>template repo, chart, pipeline, dashboards</td><td>a new team goes from repo to prod in &lt; 1 day without platform help (tested with 2 teams)</td></tr>
<tr><td>M3 Region B + failover</td><td>active-active for tier-1</td><td>DR drill: region A drained, measured RTO &lt; 30 min, no data loss beyond RPO 5 min</td></tr>
<tr><td>M4 Migration wave</td><td>remaining services moved, old VMs off</td><td>80% of traffic on K8s; legacy cost down by $18k/month; old runbooks archived</td></tr>
</table>
<p>Next to it, a <strong>risk register</strong>: a living table reviewed every two weeks. A risk without an owner and a trigger is just a worry.</p>
<pre>ID  Risk                                   L  I  Owner      Mitigation                            Trigger to act
R1  Cross-region DB replication lag &gt; RPO   M  H  data lead  load-test replication in M1; alert;   lag p99 &gt; 60 s in test
                                                             fallback: single-writer region
R2  Team has no K8s on-call experience     H  M  EM         2 game days before M1; shadow on-call  first sev-2 in M1
R3  VM quota in region B                   M  H  platform   request now (lead time); alt SKU list  not approved by M2 start
R4  Inter-region egress underestimated     M  M  finops     model 3 traffic scenarios; tag flows   bill &gt; model by 20%
(L = likelihood, I = impact)</pre>
<blockquote>⚠️ Production tip: put the scariest risk in the earliest milestone you can. If cross-region replication may not meet the RPO, prove or disprove it in M1, not in M3 when everything depends on it.</blockquote>`,
          `<p>השורה התחתונה: milestone גמור כשתנאי יציאה <strong>מדיד</strong> מתקיים, לא כשהעבודה "מרגישה גמורה". כל milestone צריך לספק משהו שימושי בפני עצמו, כך שהתוכנית שורדת גם אם חותכים אותה בחצי.</p>
<table>
<tr><th>Milestone</th><th>מה הוא מספק</th><th>תנאי יציאה (כולם מדידים)</th></tr>
<tr><td>M0 Foundations</td><td>landing zone, רשת, pipeline של IaC</td><td>ה-VNets וה-clusters בשני ה-regions נוצרו רק מה-pipeline; policy חוסמת public IPs; בדיקת drift ירוקה 7 ימים</td></tr>
<tr><td>M1 First tenant</td><td>שירות אחד בסיכון נמוך על K8s ב-region A</td><td>רץ 14 יום בתוך ה-SLO; deploy תוך פחות מ-15 דקות מה-merge; ה-runbook וה-alerts עברו review</td></tr>
<tr><td>M2 Golden path</td><td>template repo, chart, pipeline, dashboards</td><td>צוות חדש עובר מ-repo ל-prod בפחות מיום בלי עזרה מהפלטפורמה (נבדק עם 2 צוותים)</td></tr>
<tr><td>M3 Region B + failover</td><td>active-active לשירותי tier-1</td><td>תרגיל DR: מרוקנים את region A, ה-RTO שנמדד מתחת ל-30 דקות, אין אובדן data מעבר ל-RPO של 5 דקות</td></tr>
<tr><td>M4 Migration wave</td><td>שאר השירותים עברו, ה-VMs הישנים כבויים</td><td>80% מה-traffic על K8s; עלות ה-legacy ירדה ב-$18k בחודש; ה-runbooks הישנים בארכיון</td></tr>
</table>
<p>לידה, <strong>risk register</strong>: טבלה חיה שעוברת review כל שבועיים. סיכון בלי owner ובלי trigger הוא סתם דאגה.</p>
<pre>ID  Risk                                   L  I  Owner      Mitigation                            Trigger to act
R1  Cross-region DB replication lag &gt; RPO   M  H  data lead  load-test replication in M1; alert;   lag p99 &gt; 60 s in test
                                                             fallback: single-writer region
R2  Team has no K8s on-call experience     H  M  EM         2 game days before M1; shadow on-call  first sev-2 in M1
R3  VM quota in region B                   M  H  platform   request now (lead time); alt SKU list  not approved by M2 start
R4  Inter-region egress underestimated     M  M  finops     model 3 traffic scenarios; tag flows   bill &gt; model by 20%
(L = likelihood, I = impact)</pre>
<blockquote>⚠️ טיפ לפרודקשן: תשים את הסיכון הכי מפחיד ב-milestone הכי מוקדם שאפשר. אם ה-replication בין ה-regions אולי לא יעמוד ב-RPO, תוכיח או תפריך את זה ב-M1, לא ב-M3 כשהכול כבר תלוי בזה.</blockquote>`
        )
      },
      {
        h: T("The cost model, the quarterly roadmap, and how to say no", "מודל העלויות, ה-roadmap הרבעוני, ואיך אומרים לא"),
        body: T(
          `<p>The point: a plan without a cost model is a wish, and a roadmap without a "not doing" list is a lie. Both are short documents.</p>
<p><strong>Cost model</strong>: one row per cost driver, a formula, and three scenarios (low, expected, high) so finance sees the range. Prices below are placeholders; use your own rates.</p>
<pre>driver                      formula                                   expected $/month
AKS app nodes, 2 regions    2 x 14 pods x 1 vCPU request -2 x 14 pods x 1 vCPU / 0.6 util -&gt; 2 x 3 D8s  ~ 9,800gt; 2 x 3 D8s    ~ 9,800
system pools + headroom     2 x 3 nodes                                   ~ 3,100
cross-region replication    1.2 TB/month x inter-region per-GB rate       ~   250
load balancers + NAT + IPs  per region                                    ~   900
observability (ingest)      600 GB logs/month + metrics                   ~ 2,400
managed DB (2 regions)      2 x general purpose 8 vCore                   ~ 5,600
                                                              total      ~22,050  (budget 25k)
low traffic: ~18k   high traffic: ~29k  -&gt; over budget in "high": get approval up front</pre>
<p><strong>Quarterly roadmap</strong>: Now (this quarter, committed), Next (next quarter, planned), Later (ideas, not committed). Reserve capacity for work that is not on the roadmap: in most infra teams 20-30% goes to keep-the-lights-on (KTLO), upgrades and interrupts. Plan only the rest.</p>
<p><strong>Saying no</strong> is a planning skill, not a mood. Use the plan as the argument:</p>
<ul>
<li>"Yes, and here is what moves out": show the roadmap and ask which committed item the new one replaces.</li>
<li>"Not now, here is when": put it in Next with the condition that would pull it in.</li>
<li>"No, because...": the intake fails a filter (no business driver, duplicates an existing capability, conflicts with an ADR).</li>
</ul>
<blockquote>💡 Real world: publish the "Not this quarter" list on the same page as the roadmap. It ends the side-channel requests ("can you just quickly add...") because everyone can see the trade-off already made.</blockquote>`,
          `<p>השורה התחתונה: תוכנית בלי מודל עלויות היא משאלה, ו-roadmap בלי רשימת "לא עושים" הוא שקר. שניהם מסמכים קצרים.</p>
<p><strong>מודל עלויות</strong>: שורה לכל גורם עלות, נוסחה, ושלושה תרחישים (נמוך, צפוי, גבוה) כדי שהכספים יראו את הטווח. המחירים כאן הם placeholders; תשתמש בתעריפים שלך.</p>
<pre>driver                      formula                                   expected $/month
AKS app nodes, 2 regions    2 x 14 pods x 1 vCPU request -2 x 14 pods x 1 vCPU / 0.6 util -&gt; 2 x 3 D8s  ~ 9,800gt; 2 x 3 D8s    ~ 9,800
system pools + headroom     2 x 3 nodes                                   ~ 3,100
cross-region replication    1.2 TB/month x inter-region per-GB rate       ~   250
load balancers + NAT + IPs  per region                                    ~   900
observability (ingest)      600 GB logs/month + metrics                   ~ 2,400
managed DB (2 regions)      2 x general purpose 8 vCore                   ~ 5,600
                                                              total      ~22,050  (budget 25k)
low traffic: ~18k   high traffic: ~29k  -&gt; over budget in "high": get approval up front</pre>
<p><strong>Roadmap רבעוני</strong>: Now (הרבעון הזה, מחויב), Next (הרבעון הבא, מתוכנן), Later (רעיונות, לא מחויב). שומרים capacity לעבודה שלא ב-roadmap: ברוב צוותי התשתית 20% עד 30% הולכים לתחזוקה שוטפת (KTLO), שדרוגים והפרעות. מתכננים רק את השאר.</p>
<p><strong>להגיד לא</strong> זו מיומנות תכנון, לא מצב רוח. משתמשים בתוכנית כטיעון:</p>
<ul>
<li>"כן, והנה מה שיוצא": מראים את ה-roadmap ושואלים איזה פריט מחויב הפריט החדש מחליף.</li>
<li>"לא עכשיו, הנה מתי": שמים אותו ב-Next עם התנאי שימשוך אותו פנימה.</li>
<li>"לא, כי...": ה-intake נכשל בסינון (אין מניע עסקי, משכפל יכולת קיימת, סותר ADR).</li>
</ul>
<blockquote>💡 מהשטח: תפרסם את רשימת "לא ברבעון הזה" באותו עמוד של ה-roadmap. זה מסיים את הבקשות מהצד ("אפשר רק להוסיף מהר...") כי כולם רואים את ה-trade-off שכבר נעשה.</blockquote>`
        )
      },
      {
        h: T("Worked example: a team moving to Kubernetes in two regions", "דוגמה מלאה: צוות שעובר ל-Kubernetes בשני regions"),
        body: T(
          `<p>The point: here is the whole process filled in for one realistic case, so you can copy the shape.</p>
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
<p>Notice what makes it credible: every number has a source, every decision has an ADR, every milestone ends in a measurement, the biggest risk is tested first, and the "not doing" list is explicit. The architecture itself (cluster layout, network, namespaces) comes from the planning series: <em>Environments, Accounts, Clusters and Namespaces</em> and <em>Designing for failure</em>.</p>
<blockquote>💡 Real world: re-forecast every quarter and say so in the plan. When real growth comes in at 4% a month instead of 8%, the honest move is to shrink region B's node pool, not to defend the old spreadsheet.</blockquote>`,
          `<p>השורה התחתונה: הנה כל התהליך ממולא למקרה מציאותי אחד, כדי שתוכל להעתיק את הצורה.</p>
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
<p>שים לב מה הופך את זה לאמין: לכל מספר יש מקור, לכל החלטה יש ADR, כל milestone נגמר במדידה, הסיכון הגדול נבדק ראשון, ורשימת ה"לא עושים" מפורשת. הארכיטקטורה עצמה (פריסת ה-clusters, הרשת, ה-namespaces) מגיעה מסדרת התכנון, בעיקר מהשיעורים <em>Environments, Accounts, Clusters and Namespaces</em> ו-<em>Designing for failure</em>, ולכן היא לא חוזרת כאן.</p>
<blockquote>💡 מהשטח: תעשה תחזית מחדש כל רבעון, ותכתוב את זה בתוכנית. כשהצמיחה האמיתית מגיעה ל-4% בחודש במקום 8%, הצעד הכן הוא להקטין את ה-node pool ב-region B, לא להגן על הגיליון הישן.</blockquote>`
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
    analogy: T(
      "A building's fire doors are inspected by someone who walks the corridors every month and pushes each door: the ones marked 'must stay shut' must not open, the emergency exits must open. They don't trust the floor plan, and they write the result on a clipboard so the next inspector can compare. Your connectivity matrix is that clipboard, the probe Pod is the inspector, and CI makes sure the walk happens every night, not once a year before the audit.",
      "את דלתות האש בבניין בודק מישהו שעובר במסדרונות כל חודש ודוחף כל דלת: אלה שמסומנות 'חייבת להישאר סגורה' לא אמורות להיפתח, ויציאות החירום חייבות להיפתח. הוא לא סומך על תוכנית הקומה, והוא רושם את התוצאה על לוח כדי שהבודק הבא יוכל להשוות. ה-connectivity matrix שלך הוא הלוח הזה, ה-Pod של ה-probe הוא הבודק, וה-CI מוודא שהסיבוב קורה כל לילה, לא פעם בשנה לפני הביקורת."
    ),
    sections: [
      {
        h: T("From a script to a suite: the matrix in YAML", "מסקריפט לחבילה: המטריצה ב-YAML"),
        body: T(
          `<p>The point: <em>Isolation step 8: prove it</em> ends with a small TSV matrix and a loop. That proves the idea. A suite that a team can live with for years needs more: named tests with owners, clear source identities, cloud-level rows next to cluster rows, and machine-readable output.</p>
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
<p>Rules for the matrix: every <strong>deny</strong> row has a <code>why</code> (otherwise someone "fixes" it), every row has an owner who gets the failure, and you keep the matrix in the same repo as the policies so a PR that changes a policy also changes the expected row.</p>
<blockquote>⚠️ Production tip: notice <code>netpol-role=checkout</code>, not <code>app=checkout</code>. A probe Pod with the label <code>app=checkout</code> also matches the checkout <strong>Service selector</strong>, joins its endpoints for a few seconds and receives real customer traffic it cannot serve. Select NetworkPolicies by a dedicated role label that Services don't use, and the probe can impersonate the source safely.</blockquote>`,
          `<p>השורה התחתונה: <em>Isolation step 8: prove it</em> נגמר במטריצת TSV קטנה ולולאה. זה מוכיח את הרעיון. חבילה שצוות יכול לחיות איתה שנים צריכה יותר: בדיקות עם שם ו-owner, זהות מקור ברורה, שורות ברמת הענן לצד שורות ברמת ה-cluster, ופלט שמכונה יכולה לקרוא.</p>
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
<p>כללים למטריצה: לכל שורת <strong>deny</strong> יש <code>why</code> (אחרת מישהו "יתקן" אותה), לכל שורה יש owner שמקבל את הכישלון, והמטריצה יושבת באותו repo של ה-policies, כך ש-PR שמשנה policy משנה גם את השורה הצפויה.</p>
<blockquote>⚠️ טיפ לפרודקשן: שים לב ל-<code>netpol-role=checkout</code> ולא ל-<code>app=checkout</code>. Pod של probe עם ה-label <code>app=checkout</code> מתאים גם ל-<strong>selector של ה-Service</strong> של checkout, מצטרף ל-endpoints שלו לכמה שניות ומקבל traffic אמיתי של לקוחות שהוא לא יודע לשרת. תבחר NetworkPolicies לפי label ייעודי של תפקיד שה-Services לא משתמשים בו, וה-probe יוכל להתחזות למקור בבטחה.</blockquote>`
        )
      },
      {
        h: T("The probe runner: four outcomes, not two", "ה-runner של ה-probes: ארבע תוצאות, לא שתיים"),
        body: T(
          `<p>The point: "connect failed" hides three different stories. A good runner classifies every probe:</p>
<table>
<tr><th>Outcome</th><th>What happened on the wire</th><th>Counts as</th></tr>
<tr><td>OPEN</td><td>TCP handshake completed</td><td>allow</td></tr>
<tr><td>REFUSED</td><td>a TCP RST came back: the packet reached the host (nothing listening, or a REJECT rule)</td><td>allow at network level (investigate if you expected deny)</td></tr>
<tr><td>TIMEOUT</td><td>no answer: a policy or firewall dropped the packet</td><td>deny</td></tr>
<tr><td>DNS_FAIL</td><td>the name did not resolve</td><td>test error: the test is broken, not passing</td></tr>
</table>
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
    echo "ok    $name ($res)"; cases="$cases&lt;testcase name=\"$name\"/&gt;"
  else
    echo "FAIL  $name expected=$expect got=$got ($res)"; fails=$((fails+1))
    cases="$cases&lt;testcase name=\"$name\"&gt;&lt;failure message=\"expected $expect got $got\"/&gt;&lt;/testcase&gt;"
  fi
done
echo "&lt;testsuite name=\"isolation\" tests=\"$n\" failures=\"$fails\"&gt;$cases&lt;/testsuite&gt;" &gt; junit.xml
[ "$fails" -eq 0 ]</pre>
<pre>ok    checkout-to-ledger (OPEN)
FAIL  marketing-to-ledger expected=deny got=allow (OPEN)
ok    checkout-to-imds (TIMEOUT)
FAIL  checkout-to-internet expected=deny got=error:DNS_FAIL (DNS_FAIL)</pre>
<p>Two different failures: the first is a real isolation regression; the second means the probe could not even resolve <code>example.org</code>, so the row proves nothing. Maybe that is fine (DNS egress is blocked too), but then make the row target an IP so it tests the firewall, not DNS.</p>
<blockquote>⚠️ Production tip: admission control may reject the probe. netshoot runs as root, which Pod Security <code>restricted</code> forbids. Either give the probe namespace label a documented exception, or use <code>--overrides</code> to set <code>runAsNonRoot</code> with an image that works as a non-root user. And keep the probes short-lived: <code>--rm</code> plus a timeout so a stuck run never leaves impostor Pods behind.</blockquote>`,
          `<p>השורה התחתונה: "החיבור נכשל" מסתיר שלושה סיפורים שונים. runner טוב מסווג כל probe:</p>
<table>
<tr><th>תוצאה</th><th>מה קרה על הקו</th><th>נחשב כ</th></tr>
<tr><td>OPEN</td><td>ה-TCP handshake הושלם</td><td>allow</td></tr>
<tr><td>REFUSED</td><td>חזר TCP RST: ה-packet הגיע ל-host (אף אחד לא מאזין, או חוק REJECT)</td><td>allow ברמת הרשת (תחקור אם ציפית ל-deny)</td></tr>
<tr><td>TIMEOUT</td><td>אין תשובה: policy או firewall זרקו את ה-packet</td><td>deny</td></tr>
<tr><td>DNS_FAIL</td><td>השם לא נפתר</td><td>שגיאת בדיקה: הבדיקה שבורה, לא עוברת</td></tr>
</table>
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
    echo "ok    $name ($res)"; cases="$cases&lt;testcase name=\"$name\"/&gt;"
  else
    echo "FAIL  $name expected=$expect got=$got ($res)"; fails=$((fails+1))
    cases="$cases&lt;testcase name=\"$name\"&gt;&lt;failure message=\"expected $expect got $got\"/&gt;&lt;/testcase&gt;"
  fi
done
echo "&lt;testsuite name=\"isolation\" tests=\"$n\" failures=\"$fails\"&gt;$cases&lt;/testsuite&gt;" &gt; junit.xml
[ "$fails" -eq 0 ]</pre>
<pre>ok    checkout-to-ledger (OPEN)
FAIL  marketing-to-ledger expected=deny got=allow (OPEN)
ok    checkout-to-imds (TIMEOUT)
FAIL  checkout-to-internet expected=deny got=error:DNS_FAIL (DNS_FAIL)</pre>
<p>שני כשלים שונים: הראשון הוא רגרסיה אמיתית בבידוד; השני אומר שה-probe בכלל לא הצליח לפתור את <code>example.org</code>, אז השורה לא מוכיחה כלום. אולי זה בסדר (גם יציאת DNS חסומה), אבל אז תכוון את השורה ל-IP כדי שהיא תבדוק את ה-firewall ולא את ה-DNS.</p>
<blockquote>⚠️ טיפ לפרודקשן: ה-admission control עלול לדחות את ה-probe. netshoot רץ כ-root, ו-Pod Security ברמת <code>restricted</code> אוסר את זה. או שתיתן ל-probe חריגה מתועדת, או שתשתמש ב-<code>--overrides</code> כדי להגדיר <code>runAsNonRoot</code> עם image שעובד כמשתמש שאינו root. ותשאיר את ה-probes קצרי חיים: <code>--rm</code> ועוד timeout, כדי שריצה תקועה לא תשאיר מאחור Pod-ים מתחזים.</blockquote>`
        )
      },
      {
        h: T("Static policy checks in the PR, before anything is deployed", "בדיקות policy סטטיות ב-PR, לפני שמשהו עולה"),
        body: T(
          `<p>The point: live probes tell you what the cluster does <em>now</em>. Static analysis tells you what a policy change <em>will</em> do, in the PR, with no cluster at all. Use both.</p>
<p><strong>Policy Assistant</strong> (in the <code>kubernetes-sigs/network-policy-api</code> repo, derived from the earlier Cyclonus project) reads NetworkPolicy, AdminNetworkPolicy and BaselineAdminNetworkPolicy from files or from a cluster and simulates verdicts for traffic you describe:</p>
<pre>$ policy-assistant analyze --mode explain --policy-path k8s/policies/
# a table: per subject (namespace/pod selector), ingress/egress, peers, ports, action

$ policy-assistant analyze --mode walkthrough --policy-path k8s/policies/ \\
    --traffic-path ci/traffic.json
| TRAFFIC                                        | VERDICT | INGRESS WALKTHROUGH                      |
| marketing/[netpol-role=web] -&gt; payments/...:8080 | Denied  | [NPv1] Dropped (payments/default-deny)   |
| shop/[netpol-role=checkout] -&gt; payments/...:8080 | Allowed | [NPv1] Allowed (payments/allow-checkout) |</pre>
<p>The walkthrough shows <em>which</em> policy decided, which is gold in code review: "this PR changes the verdict for marketing → ledger from Dropped to Allowed because of rule X". The project is young (early releases), so pin the version and treat it as an aid, not the only gate.</p>
<p>Two other layers worth knowing:</p>
<ul>
<li><strong>CNI conformance</strong>: the upstream Kubernetes e2e suite has NetworkPolicy tests (the <code>[sig-network] Netpol</code> group) that check whether your CNI enforces the API correctly. Run them when you change or upgrade the CNI, not nightly.</li>
<li><strong>CNI self-tests</strong>: on Cilium, <code>cilium connectivity test</code> deploys its own client/server Pods and checks connectivity and policy enforcement. Good after cluster upgrades.</li>
</ul>
<blockquote>💡 Real world: the static check catches "the YAML says allow"; the live probe catches "the CNI on three new nodes doesn't enforce anything because the agent crashed". Incidents come from both, so a mature pipeline runs static analysis on every PR and live probes nightly and after every deploy of network config.</blockquote>`,
          `<p>השורה התחתונה: probes חיים אומרים לך מה ה-cluster עושה <em>עכשיו</em>. ניתוח סטטי אומר לך מה שינוי policy <em>יעשה</em>, כבר ב-PR, בלי cluster בכלל. משתמשים בשניהם.</p>
<p><strong>Policy Assistant</strong> (ב-repo <code>kubernetes-sigs/network-policy-api</code>, נגזר מהפרויקט הקודם Cyclonus) קורא NetworkPolicy, AdminNetworkPolicy ו-BaselineAdminNetworkPolicy מקבצים או מ-cluster, ומדמה את ההחלטות עבור traffic שאתה מתאר:</p>
<pre>$ policy-assistant analyze --mode explain --policy-path k8s/policies/
# a table: per subject (namespace/pod selector), ingress/egress, peers, ports, action

$ policy-assistant analyze --mode walkthrough --policy-path k8s/policies/ \\
    --traffic-path ci/traffic.json
| TRAFFIC                                        | VERDICT | INGRESS WALKTHROUGH                      |
| marketing/[netpol-role=web] -&gt; payments/...:8080 | Denied  | [NPv1] Dropped (payments/default-deny)   |
| shop/[netpol-role=checkout] -&gt; payments/...:8080 | Allowed | [NPv1] Allowed (payments/allow-checkout) |</pre>
<p>ה-walkthrough מראה <em>איזה</em> policy החליט, וזה זהב ב-code review: "ה-PR הזה משנה את ההחלטה עבור marketing ← ledger מ-Dropped ל-Allowed בגלל חוק X". הפרויקט צעיר (גרסאות מוקדמות), אז תנעל גרסה ותתייחס אליו כעזר, לא כשער היחיד.</p>
<p>עוד שתי שכבות שכדאי להכיר:</p>
<ul>
<li><strong>Conformance של ה-CNI</strong>: חבילת ה-e2e של Kubernetes כוללת בדיקות NetworkPolicy (הקבוצה <code>[sig-network] Netpol</code>) שבודקות אם ה-CNI שלך אוכף את ה-API נכון. מריצים אותן כשמחליפים או משדרגים CNI, לא כל לילה.</li>
<li><strong>בדיקות עצמיות של ה-CNI</strong>: ב-Cilium, הפקודה <code>cilium connectivity test</code> מרימה Pod-י client ו-server משלה ובודקת connectivity ואכיפת policy. טוב אחרי שדרוג cluster.</li>
</ul>
<blockquote>💡 מהשטח: הבדיקה הסטטית תופסת "ה-YAML אומר allow"; ה-probe החי תופס "ה-CNI על שלושה nodes חדשים לא אוכף כלום כי ה-agent קרס". תקלות מגיעות משני הכיוונים, אז pipeline בוגר מריץ ניתוח סטטי בכל PR, ו-probes חיים כל לילה ואחרי כל deploy של הגדרות רשת.</blockquote>`
        )
      },
      {
        h: T("Cloud path checks from CI: AWS, Azure, GCP", "בדיקות נתיב בענן מתוך CI: AWS, Azure, GCP"),
        body: T(
          `<p>The point: some rows in the matrix live below Kubernetes (subnet to database, VNet peering, on-prem range to VPC). Each cloud has an API that answers "can A reach B on port P?", and all three can be scripted into the same CI job. They differ in <em>how</em> they answer:</p>
<table>
<tr><th>Cloud</th><th>Tool</th><th>How it decides</th><th>Result field</th></tr>
<tr><td>AWS</td><td>VPC Reachability Analyzer</td><td>static analysis of routes, SGs, NACLs, gateways; no packets sent</td><td><code>NetworkPathFound</code> true/false + <code>ExplanationCode</code></td></tr>
<tr><td>Azure</td><td>Network Watcher connection troubleshoot</td><td>real probes sent from the source VM (VM must be running)</td><td><code>connectionStatus</code> Reachable/Unreachable</td></tr>
<tr><td>GCP</td><td>Connectivity Tests (Network Intelligence Center)</td><td>configuration analysis, plus live data-plane checks for some paths</td><td><code>reachabilityDetails.result</code> REACHABLE/UNREACHABLE/AMBIGUOUS/UNDETERMINED</td></tr>
</table>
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
<p>In the runner, map each tool's answer onto the same allow/deny and compare with <code>expect</code>, exactly like the cluster rows. The AWS analysis takes from seconds to a few minutes, so poll <code>Status</code> until it leaves <code>running</code>. Reachability Analyzer and Connectivity Tests are billed per analysis/test, so test the 10-30 paths that matter, not every pair.</p>
<blockquote>💡 Real world: a static "reachable" and a live "timeout" on the same path is a valuable finding. It usually means something the analyzer can't see is dropping traffic: a host firewall (nftables, Windows Firewall), a third-party appliance, or the database's own allowlist.</blockquote>`,
          `<p>השורה התחתונה: חלק מהשורות במטריצה חיות מתחת ל-Kubernetes (subnet מול database, VNet peering, טווח on-prem מול VPC). לכל ענן יש API שעונה על השאלה "האם A מגיע ל-B ב-port P?", ואת שלושתם אפשר לכתוב כסקריפט באותו job של CI. ההבדל הוא <em>איך</em> הם עונים:</p>
<table>
<tr><th>ענן</th><th>כלי</th><th>איך הוא מחליט</th><th>שדה התוצאה</th></tr>
<tr><td>AWS</td><td>VPC Reachability Analyzer</td><td>ניתוח סטטי של routes, SGs, NACLs ו-gateways; לא נשלחים packets</td><td><code>NetworkPathFound</code> true/false ועוד <code>ExplanationCode</code></td></tr>
<tr><td>Azure</td><td>Network Watcher connection troubleshoot</td><td>probes אמיתיים שנשלחים מה-VM המקור (ה-VM חייב לרוץ)</td><td><code>connectionStatus</code> Reachable/Unreachable</td></tr>
<tr><td>GCP</td><td>Connectivity Tests (Network Intelligence Center)</td><td>ניתוח קונפיגורציה, ועוד בדיקות data plane חיות לחלק מהנתיבים</td><td><code>reachabilityDetails.result</code> REACHABLE/UNREACHABLE/AMBIGUOUS/UNDETERMINED</td></tr>
</table>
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
<p>ב-runner ממפים את התשובה של כל כלי לאותו allow/deny ומשווים ל-<code>expect</code>, בדיוק כמו בשורות של ה-cluster. הניתוח ב-AWS לוקח בין שניות לכמה דקות, אז עושים polling על <code>Status</code> עד שהוא יוצא מ-<code>running</code>. Reachability Analyzer ו-Connectivity Tests מחויבים לפי ניתוח או בדיקה, אז בודקים את 10 עד 30 הנתיבים שחשובים, לא כל זוג.</p>
<blockquote>💡 מהשטח: "reachable" סטטי ו-"timeout" חי על אותו נתיב הם ממצא בעל ערך. בדרך כלל זה אומר שמשהו שה-analyzer לא רואה זורק את ה-traffic: firewall על ה-host (nftables, Windows Firewall), appliance של צד שלישי, או ה-allowlist של ה-database עצמו.</blockquote>`
        )
      },
      {
        h: T("Wiring it into CI: nightly and after every network change", "לחבר את זה ל-CI: כל לילה ואחרי כל שינוי רשת"),
        body: T(
          `<p>The point: a test suite that runs when someone remembers is a document. Three triggers make it a control: a nightly schedule (catches drift and console changes), a push trigger on network paths (catches your own changes), and a run after every infra apply.</p>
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
<p>Operational rules that keep it trusted:</p>
<ul>
<li><strong>Retry policy is asymmetric.</strong> An expected <em>allow</em> that timed out may be a flake: retry once. An expected <em>deny</em> that came back <em>allow</em> is never a flake: fail and page the owner.</li>
<li><strong>Route failures to the row's owner</strong>, not to a shared channel nobody reads.</li>
<li><strong>Keep run time under 10 minutes</strong>: run rows in parallel per namespace, and reuse cloud paths instead of creating them each run.</li>
<li><strong>Test the test</strong>: once a quarter, deliberately open one deny row in staging and check that the suite goes red.</li>
</ul>
<blockquote>⚠️ Production tip: the runner needs RBAC to create Pods in every source namespace. Give its identity a narrow Role (create/delete Pods, pods/attach, nothing else) in those namespaces, not cluster-admin. A test identity with cluster-admin is a juicy target.</blockquote>`,
          `<p>השורה התחתונה: חבילת בדיקות שרצה כשמישהו נזכר היא מסמך. שלושה triggers הופכים אותה לבקרה: לוח זמנים לילי (תופס drift ושינויים מה-console), trigger על push לנתיבי רשת (תופס את השינויים שלך), והרצה אחרי כל apply של תשתית.</p>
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
<p>כללי תפעול ששומרים על אמון בחבילה:</p>
<ul>
<li><strong>מדיניות ה-retry לא סימטרית.</strong> <em>allow</em> צפוי שקיבל timeout אולי הוא flake: מנסים שוב פעם אחת. <em>deny</em> צפוי שחזר כ-<em>allow</em> אף פעם לא flake: נכשלים ומקפיצים את ה-owner.</li>
<li><strong>מנתבים כשלים ל-owner של השורה</strong>, לא לערוץ משותף שאף אחד לא קורא.</li>
<li><strong>זמן ריצה מתחת ל-10 דקות</strong>: מריצים שורות במקביל לפי namespace, ומשתמשים שוב ב-paths של הענן במקום ליצור אותם בכל ריצה.</li>
<li><strong>בודקים את הבדיקה</strong>: פעם ברבעון פותחים בכוונה שורת deny אחת ב-staging ובודקים שהחבילה מאדימה.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ה-runner צריך RBAC כדי ליצור Pod-ים בכל namespace מקור. תן לזהות שלו Role צר (create/delete ל-Pods, pods/attach, ולא יותר) ב-namespaces האלה, לא cluster-admin. זהות בדיקות עם cluster-admin היא מטרה עסיסית.</blockquote>`
        )
      },
      {
        h: T("Interpreting failures: what each red row usually means", "לפרש כשלים: מה כל שורה אדומה בדרך כלל אומרת"),
        body: T(
          `<p>The point: the suite only pays off if the person on call can turn a red row into a cause in minutes. Most failures fall into a handful of patterns:</p>
<table>
<tr><th>Symptom</th><th>Most likely cause</th><th>First check</th></tr>
<tr><td>expected deny, got allow (OPEN)</td><td>a new or widened policy, a policy deleted, a namespace missing its default-deny, or a CNI not enforcing on some nodes</td><td><code>git log -p k8s/policies/</code> since the last green run; <code>kubectl get netpol -n &lt;ns&gt;</code>; which node the probe ran on</td></tr>
<tr><td>expected deny, got REFUSED</td><td>the packet reached the host; something answered with RST (no listener, or a REJECT rule)</td><td>treat as allow at network level unless you know a REJECT is in the path</td></tr>
<tr><td>expected allow, got TIMEOUT</td><td>missing egress rule (often DNS: UDP and TCP 53 to kube-dns), labels on the probe don't match the policy, or a new cloud firewall rule</td><td>compare probe labels with the policy's <code>podSelector</code>; check the egress policy of the <em>source</em> namespace</td></tr>
<tr><td>DNS_FAIL</td><td>egress to DNS blocked for the probe, wrong name, or CoreDNS trouble</td><td>run the row against an IP; <code>kubectl -n kube-system logs deploy/coredns</code></td></tr>
<tr><td>flaky: passes on retry</td><td>policy just applied (enforcement takes a moment), or one node behaves differently</td><td>record the node name per probe; a pattern on one node points to the CNI agent there</td></tr>
<tr><td>cloud static says reachable, live probe says timeout</td><td>something outside the analyzer's model: host firewall, appliance, DB allowlist</td><td>flow logs on the destination subnet for REJECT/DROP</td></tr>
</table>
<p>Add the node name to every probe result (<code>kubectl get pod -o wide</code> before deletion, or <code>--overrides</code> with a nodeSelector for targeted runs). "Fails only on nodes from the new node pool" is a five-minute diagnosis; "fails sometimes" is a week.</p>
<blockquote>💡 Real world: keep a short history (the last 30 JUnit files). The question during an incident is never "is it red?" but "since when?", and the answer usually points straight at the change that did it.</blockquote>`,
          `<p>השורה התחתונה: החבילה משתלמת רק אם מי שב-on-call יכול להפוך שורה אדומה לסיבה תוך דקות. רוב הכשלים נופלים לכמה דפוסים:</p>
<table>
<tr><th>סימפטום</th><th>הסיבה הסבירה</th><th>בדיקה ראשונה</th></tr>
<tr><td>ציפינו ל-deny, קיבלנו allow (OPEN)</td><td>policy חדש או מורחב, policy שנמחק, namespace בלי default-deny, או CNI שלא אוכף על חלק מה-nodes</td><td><code>git log -p k8s/policies/</code> מאז הריצה הירוקה האחרונה; <code>kubectl get netpol -n &lt;ns&gt;</code>; על איזה node רץ ה-probe</td></tr>
<tr><td>ציפינו ל-deny, קיבלנו REFUSED</td><td>ה-packet הגיע ל-host; משהו ענה ב-RST (אין מאזין, או חוק REJECT)</td><td>מתייחסים לזה כ-allow ברמת הרשת, אלא אם ידוע שיש REJECT בדרך</td></tr>
<tr><td>ציפינו ל-allow, קיבלנו TIMEOUT</td><td>חסר חוק egress (הרבה פעמים DNS: UDP ו-TCP 53 ל-kube-dns), ה-labels של ה-probe לא תואמים ל-policy, או חוק firewall חדש בענן</td><td>משווים את ה-labels של ה-probe ל-<code>podSelector</code> של ה-policy; בודקים את ה-egress policy של ה-namespace <em>המקור</em></td></tr>
<tr><td>DNS_FAIL</td><td>יציאה ל-DNS חסומה ל-probe, שם שגוי, או בעיה ב-CoreDNS</td><td>מריצים את השורה מול IP; <code>kubectl -n kube-system logs deploy/coredns</code></td></tr>
<tr><td>לא יציב: עובר בניסיון חוזר</td><td>ה-policy בדיוק הוחל (האכיפה לוקחת רגע), או node אחד מתנהג אחרת</td><td>שומרים את שם ה-node לכל probe; דפוס על node אחד מצביע על ה-agent של ה-CNI שם</td></tr>
<tr><td>ניתוח סטטי בענן אומר reachable, probe חי אומר timeout</td><td>משהו מחוץ למודל של ה-analyzer: firewall על ה-host, appliance, allowlist של ה-DB</td><td>flow logs על ה-subnet של היעד, לחפש REJECT או DROP</td></tr>
</table>
<p>תוסיף את שם ה-node לכל תוצאת probe (<code>kubectl get pod -o wide</code> לפני המחיקה, או <code>--overrides</code> עם nodeSelector לריצות ממוקדות). "נכשל רק על nodes מה-node pool החדש" זה אבחון של חמש דקות; "נכשל לפעמים" זה שבוע.</p>
<blockquote>💡 מהשטח: תשמור היסטוריה קצרה (30 קבצי ה-JUnit האחרונים). השאלה בזמן תקלה היא אף פעם לא "האם זה אדום?" אלא "ממתי?", והתשובה בדרך כלל מצביעה ישר על השינוי שגרם לזה.</blockquote>`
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
    analogy: T(
      "Bicep is the recipe written by a chef for humans: short, readable, with notes. The ARM template is the same recipe printed as the factory's machine instructions: every gram, every step number, nothing implied. The factory (Azure Resource Manager) only reads the machine version. You'll write in the chef's language, but when the line stops at 3 AM, someone hands you the machine printout, and you need to read it.",
      "Bicep הוא המתכון שהשף כתב לבני אדם: קצר, קריא, עם הערות. ה-ARM template הוא אותו מתכון מודפס כהוראות מכונה של המפעל: כל גרם, כל מספר שלב, שום דבר לא משתמע. המפעל (Azure Resource Manager) קורא רק את גרסת המכונה. אתה תכתוב בשפה של השף, אבל כשקו הייצור נעצר ב-3 בלילה, מישהו יגיש לך את הדף של המכונה, ותצטרך לקרוא אותו."
    ),
    sections: [
      {
        h: T("Anatomy of a template: a storage account with parameters", "האנטומיה של template: storage account עם parameters"),
        body: T(
          `<p>The point: every ARM template has the same top-level shape. Learn the seven keys once and any template becomes readable.</p>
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
<table>
<tr><th>Key</th><th>What it holds</th></tr>
<tr><td><code>$schema</code>, <code>contentVersion</code></td><td>which template language (resource group scope here) and your own version string</td></tr>
<tr><td><code>parameters</code></td><td>inputs at deploy time, with type, defaults, allowed values, min/max</td></tr>
<tr><td><code>variables</code></td><td>values computed once from parameters (no <code>reference()</code> allowed here)</td></tr>
<tr><td><code>functions</code></td><td>optional user-defined functions</td></tr>
<tr><td><code>resources</code></td><td>what to create: type, apiVersion, name, location, properties</td></tr>
<tr><td><code>outputs</code></td><td>values returned after the deployment (never secrets)</td></tr>
</table>
<p>Limits worth knowing: 4 MB per template after expansion, 256 parameters, 512 variables, 800 resources (copy counts included), 64 outputs.</p>
<blockquote>💡 Real world: <code>uniqueString(resourceGroup().id)</code> returns the same 13 characters every time for the same resource group. That makes names globally unique <em>and</em> repeatable, which is why the prefix above is capped at 11 characters: storage account names max out at 24.</blockquote>`,
          `<p>השורה התחתונה: לכל ARM template יש אותו מבנה ברמה העליונה. לומדים את שבעת המפתחות פעם אחת, וכל template נהיה קריא.</p>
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
<table>
<tr><th>מפתח</th><th>מה הוא מחזיק</th></tr>
<tr><td><code>$schema</code>, <code>contentVersion</code></td><td>איזו שפת template (כאן scope של resource group) ומחרוזת גרסה משלך</td></tr>
<tr><td><code>parameters</code></td><td>קלטים בזמן ה-deploy, עם type, ברירות מחדל, ערכים מותרים, מינימום ומקסימום</td></tr>
<tr><td><code>variables</code></td><td>ערכים שמחושבים פעם אחת מה-parameters (אסור <code>reference()</code> כאן)</td></tr>
<tr><td><code>functions</code></td><td>פונקציות שהמשתמש מגדיר, אופציונלי</td></tr>
<tr><td><code>resources</code></td><td>מה ליצור: type, apiVersion, name, location, properties</td></tr>
<tr><td><code>outputs</code></td><td>ערכים שחוזרים אחרי ה-deployment (אף פעם לא סודות)</td></tr>
</table>
<p>מגבלות שכדאי להכיר: 4 MB ל-template אחרי הרחבה, 256 parameters, 512 variables, 800 resources (כולל copy), ו-64 outputs.</p>
<blockquote>💡 מהשטח: <code>uniqueString(resourceGroup().id)</code> מחזיר את אותם 13 תווים בכל פעם עבור אותו resource group. זה הופך שמות לייחודיים גלובלית <em>וגם</em> לחוזרים, ולכן ה-prefix למעלה מוגבל ל-11 תווים: שם של storage account מוגבל ל-24.</blockquote>`
        )
      },
      {
        h: T("Expressions and functions: resourceId, reference, copy, dependsOn", "ביטויים ופונקציות: resourceId, reference, copy ו-dependsOn"),
        body: T(
          `<p>The point: any string that starts with <code>[</code> and ends with <code>]</code> is an expression evaluated by Resource Manager. A handful of functions cover 90% of real templates.</p>
<table>
<tr><th>Function</th><th>Returns</th><th>Use it for</th></tr>
<tr><td><code>resourceId(type, name)</code></td><td>the full ID string, at template parse time</td><td>pointing at a resource (subnet ID for a NIC, dependsOn)</td></tr>
<tr><td><code>reference(name or id)</code></td><td>the <em>runtime</em> state of a deployed resource</td><td>reading endpoints, principal IDs; creates an implicit dependency</td></tr>
<tr><td><code>concat()</code>, <code>format()</code></td><td>joined strings</td><td>names: <code>format('vnet-{0}-{1}', env, region)</code></td></tr>
<tr><td><code>uniqueString()</code></td><td>13-char deterministic hash</td><td>globally unique, repeatable names</td></tr>
<tr><td><code>listKeys()</code></td><td>access keys of a resource</td><td>wiring a key into an app setting (prefer managed identity)</td></tr>
<tr><td><code>copyIndex()</code></td><td>current loop index</td><td>inside a <code>copy</code> loop</td></tr>
</table>
<p>Loops and dependencies:</p>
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
<p>Resource Manager deploys everything in <strong>parallel</strong> unless a dependency says otherwise. <code>reference()</code> and <code>listKeys()</code> add an implicit dependency; <code>resourceId()</code> does not, because it is just a string. A missing <code>dependsOn</code> shows up as an intermittent "resource not found" error, the classic ARM race.</p>
<blockquote>⚠️ Production tip: outputs and deployment history are readable by anyone with read access to the resource group. An output like <code>listKeys(...).keys[0].value</code> leaks a storage key into the history for months. Use <code>securestring</code> parameters for secrets and never output them.</blockquote>`,
          `<p>השורה התחתונה: כל מחרוזת שמתחילה ב-<code>[</code> ונגמרת ב-<code>]</code> היא ביטוי ש-Resource Manager מחשב. קומץ פונקציות מכסה 90% מה-templates האמיתיים.</p>
<table>
<tr><th>פונקציה</th><th>מחזירה</th><th>משתמשים בה ל</th></tr>
<tr><td><code>resourceId(type, name)</code></td><td>מחרוזת ה-ID המלאה, בזמן פענוח ה-template</td><td>הצבעה על משאב (ID של subnet ל-NIC, dependsOn)</td></tr>
<tr><td><code>reference(name or id)</code></td><td>המצב <em>בזמן ריצה</em> של משאב שכבר נפרס</td><td>קריאת endpoints ו-principal IDs; יוצרת תלות מרומזת</td></tr>
<tr><td><code>concat()</code>, <code>format()</code></td><td>מחרוזות מחוברות</td><td>שמות: <code>format('vnet-{0}-{1}', env, region)</code></td></tr>
<tr><td><code>uniqueString()</code></td><td>hash דטרמיניסטי של 13 תווים</td><td>שמות ייחודיים גלובלית וחוזרים</td></tr>
<tr><td><code>listKeys()</code></td><td>מפתחות הגישה של משאב</td><td>חיבור מפתח ל-app setting (עדיף managed identity)</td></tr>
<tr><td><code>copyIndex()</code></td><td>האינדקס הנוכחי בלולאה</td><td>בתוך לולאת <code>copy</code></td></tr>
</table>
<p>לולאות ותלויות:</p>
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
<p>Resource Manager פורס הכול <strong>במקביל</strong>, אלא אם תלות אומרת אחרת. <code>reference()</code> ו-<code>listKeys()</code> מוסיפות תלות מרומזת; <code>resourceId()</code> לא, כי היא רק מחרוזת. <code>dependsOn</code> חסר מופיע כשגיאת "resource not found" לסירוגין, ה-race הקלאסי של ARM.</p>
<blockquote>⚠️ טיפ לפרודקשן: את ה-outputs ואת היסטוריית ה-deployments יכול לקרוא כל מי שיש לו הרשאת קריאה על ה-resource group. output כמו <code>listKeys(...).keys[0].value</code> מדליף מפתח של storage להיסטוריה לחודשים. משתמשים ב-parameters מסוג <code>securestring</code> לסודות ואף פעם לא מוציאים אותם כ-output.</blockquote>`
        )
      },
      {
        h: T("Scopes and deployment history", "Scopes והיסטוריית ה-deployments"),
        body: T(
          `<p>The point: every ARM deployment is itself a resource (<code>Microsoft.Resources/deployments</code>) created at a scope. The scope decides what the template may create, and the deployment object stays in history as your audit trail.</p>
<table>
<tr><th>Scope</th><th>Command</th><th>Typical content</th></tr>
<tr><td>Resource group</td><td><code>az deployment group create -g rg-app ...</code></td><td>the workload: VNets, apps, databases</td></tr>
<tr><td>Subscription</td><td><code>az deployment sub create --location westeurope ...</code></td><td>resource groups, policy assignments, role assignments, budgets</td></tr>
<tr><td>Management group</td><td><code>az deployment mg create --management-group-id mg-platform ...</code></td><td>policy definitions and initiatives for many subscriptions</td></tr>
<tr><td>Tenant</td><td><code>az deployment tenant create --location westeurope ...</code></td><td>management groups themselves, rare and highly privileged</td></tr>
</table>
<p>Scopes are covered with Bicep syntax in <em>Bicep in Depth</em>; with ARM the schema URL changes per scope (for example <code>subscriptionDeploymentTemplate.json#</code>). What matters operationally is the <strong>history</strong>:</p>
<pre>$ az deployment group list -g rg-app \\
    --query "[].{name:name, state:properties.provisioningState, mode:properties.mode, at:properties.timestamp}" -o table
Name                     State      Mode         At
-----------------------  ---------  -----------  --------------------------
app-20261211-1412        Succeeded  Incremental  2026-12-11T14:12:09+00:00
app-20261210-0903        Succeeded  Incremental  2026-12-10T09:03:51+00:00

$ az deployment group export -g rg-app -n app-20261210-0903 &gt; last-good.json   # the exact template used
$ az deployment group create -g rg-app -f main.json --rollback-on-error        # on failure, redeploy last success</pre>
<p>A resource group keeps up to 800 deployments; Azure deletes the oldest automatically as you approach the limit. Name deployments meaningfully (pipeline run ID, commit SHA) so history answers "who changed what, from which commit".</p>
<blockquote>💡 Real world: <code>--rollback-on-error</code> redeploys the last successful template. It restores <em>configuration</em>; it cannot bring back data in a resource that was deleted. That distinction matters a lot in the next section.</blockquote>`,
          `<p>השורה התחתונה: כל deployment של ARM הוא בעצמו משאב (<code>Microsoft.Resources/deployments</code>) שנוצר ב-scope מסוים. ה-scope קובע מה ה-template רשאי ליצור, ואובייקט ה-deployment נשאר בהיסטוריה כ-audit trail שלך.</p>
<table>
<tr><th>Scope</th><th>פקודה</th><th>תוכן טיפוסי</th></tr>
<tr><td>Resource group</td><td><code>az deployment group create -g rg-app ...</code></td><td>ה-workload: VNets, אפליקציות, databases</td></tr>
<tr><td>Subscription</td><td><code>az deployment sub create --location westeurope ...</code></td><td>resource groups, policy assignments, role assignments, budgets</td></tr>
<tr><td>Management group</td><td><code>az deployment mg create --management-group-id mg-platform ...</code></td><td>הגדרות policy ו-initiatives להרבה subscriptions</td></tr>
<tr><td>Tenant</td><td><code>az deployment tenant create --location westeurope ...</code></td><td>ה-management groups עצמם, נדיר ובהרשאה גבוהה מאוד</td></tr>
</table>
<p>השיעור <em>Bicep in Depth</em> מסביר את ה-scopes בתחביר Bicep; ב-ARM כתובת ה-schema משתנה לפי scope (למשל <code>subscriptionDeploymentTemplate.json#</code>). מה שחשוב תפעולית זו <strong>ההיסטוריה</strong>:</p>
<pre>$ az deployment group list -g rg-app \\
    --query "[].{name:name, state:properties.provisioningState, mode:properties.mode, at:properties.timestamp}" -o table
Name                     State      Mode         At
-----------------------  ---------  -----------  --------------------------
app-20261211-1412        Succeeded  Incremental  2026-12-11T14:12:09+00:00
app-20261210-0903        Succeeded  Incremental  2026-12-10T09:03:51+00:00

$ az deployment group export -g rg-app -n app-20261210-0903 &gt; last-good.json   # the exact template used
$ az deployment group create -g rg-app -f main.json --rollback-on-error        # on failure, redeploy last success</pre>
<p>Resource group שומר עד 800 deployments; Azure מוחק אוטומטית את הישנים ביותר כשמתקרבים לגבול. תן ל-deployments שמות משמעותיים (מזהה ריצת pipeline, ה-SHA של ה-commit), כדי שההיסטוריה תענה על "מי שינה מה, ומאיזה commit".</p>
<blockquote>💡 מהשטח: <code>--rollback-on-error</code> פורס מחדש את ה-template המוצלח האחרון. הוא משחזר <em>קונפיגורציה</em>; הוא לא יכול להחזיר data ממשאב שנמחק. ההבחנה הזו חשובה מאוד בסעיף הבא.</blockquote>`
        )
      },
      {
        h: T("Incremental vs Complete mode, and what-if", "מצב Incremental מול Complete, ו-what-if"),
        body: T(
          `<p>The point: the deployment mode only decides what happens to resources that are in the resource group but <strong>not in the template</strong>. Incremental (the default) leaves them alone. Complete <strong>deletes</strong> them.</p>
<pre>Resource group today: A, B, C        Template: A, B, D
Incremental  -&gt; A, B, C, D           (C untouched, D added)
Complete     -&gt; A, B, D              (C DELETED)</pre>
<p>Facts about Complete mode from the Azure docs, each of which has caused an outage somewhere:</p>
<ul>
<li>Microsoft no longer recommends it and says it <strong>will be gradually deprecated</strong>; use deployment stacks when you want deletions.</li>
<li>Only root templates at <strong>resource group scope</strong> support it; subscription-level deployments and nested/linked templates don't, and the portal doesn't offer it.</li>
<li>A resource whose <code>condition</code> is false <strong>is deleted</strong> in Complete mode (with current API versions and the current CLI/PowerShell).</li>
<li>After a copy loop resolves, anything not produced by the loop is deleted, so a <code>count</code> that drops from 3 to 2 removes one.</li>
<li>If the resource group has a <strong>lock</strong>, Complete mode does not delete its resources.</li>
</ul>
<p>And a trap that bites even in Incremental: it is incremental at the <em>resource</em> level, not the property level. Redeploying a resource sets it to exactly what the template says. Tags added in the portal disappear; a VNet redeployed without its <code>subnets</code> array tries to remove the subnets.</p>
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
<blockquote>⚠️ Production tip: make the pipeline fail if what-if reports any <code>Delete</code> that the PR did not declare. That one check, plus Incremental as the only allowed mode, turns the worst ARM incident into a red build.</blockquote>`,
          `<p>השורה התחתונה: מצב ה-deployment קובע רק מה קורה למשאבים שנמצאים ב-resource group אבל <strong>לא ב-template</strong>. Incremental (ברירת המחדל) משאיר אותם. Complete <strong>מוחק</strong> אותם.</p>
<pre>Resource group today: A, B, C        Template: A, B, D
Incremental  -&gt; A, B, C, D           (C untouched, D added)
Complete     -&gt; A, B, D              (C DELETED)</pre>
<p>עובדות על Complete mode מהתיעוד של Azure, וכל אחת מהן כבר גרמה להשבתה איפשהו:</p>
<ul>
<li>Microsoft כבר לא ממליצה עליו ואומרת שהוא <strong>יוצא משימוש בהדרגה</strong>; כשרוצים מחיקות, משתמשים ב-deployment stacks.</li>
<li>רק templates ברמה העליונה ב-<strong>scope של resource group</strong> תומכים בו; deployments ברמת subscription ו-templates מקוננים או מקושרים לא תומכים, וה-portal לא מציע אותו.</li>
<li>משאב שה-<code>condition</code> שלו false <strong>נמחק</strong> ב-Complete (עם גרסאות ה-API העדכניות וה-CLI וה-PowerShell העדכניים).</li>
<li>אחרי שלולאת copy נפתרת, כל מה שהלולאה לא יצרה נמחק, אז <code>count</code> שיורד מ-3 ל-2 מוחק משאב אחד.</li>
<li>אם יש על ה-resource group <strong>lock</strong>, Complete לא מוחק את המשאבים שלו.</li>
</ul>
<p>ומלכודת שנושכת גם ב-Incremental: הוא incremental ברמת ה<em>משאב</em>, לא ברמת ה-property. פריסה מחדש של משאב מגדירה אותו בדיוק כמו שכתוב ב-template. tags שנוספו ב-portal נעלמים; VNet שנפרס מחדש בלי מערך ה-<code>subnets</code> מנסה להסיר את ה-subnets.</p>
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
<blockquote>⚠️ טיפ לפרודקשן: תגרום ל-pipeline להיכשל אם ה-what-if מדווח על <code>Delete</code> שה-PR לא הצהיר עליו. הבדיקה הזו, יחד עם Incremental כמצב היחיד המותר, הופכת את תקלת ה-ARM הכי גרועה ל-build אדום.</blockquote>`
        )
      },
      {
        h: T("Bicep compiles to ARM, and template specs", "Bicep מתקמפל ל-ARM, ו-template specs"),
        body: T(
          `<p>The point: Bicep is not a different engine. <code>az bicep build</code> turns a <code>.bicep</code> file into the ARM JSON above, and that JSON is what Resource Manager runs. The same storage account in Bicep:</p>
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
<pre>$ az bicep build --file main.bicep             # -&gt; main.json (ARM), with metadata._generator
$ az bicep decompile --file azuredeploy.json   # ARM -&gt; best-effort Bicep, review the warnings</pre>
<p>Notice what Bicep removed: no <code>[...]</code> strings, no <code>dependsOn</code> (references like <code>st.id</code> create dependencies), no <code>reference()</code> calls. Decompile is "best effort": loops, nested templates and odd expressions come back with warnings to fix by hand.</p>
<p><strong>Template specs</strong> store a versioned template as an Azure resource, shared with RBAC instead of SAS URLs. Users need only read access to deploy it:</p>
<pre>$ az ts create --name storageSpec --version "1.2.0" -g rg-templates \\
    --location westeurope --template-file main.json      # also accepts a .bicep file
$ id=$(az ts show --name storageSpec -g rg-templates --version "1.2.0" --query id -o tsv)
$ az deployment group create -g rg-app --template-spec "$id" --parameters namePrefix=acme</pre>
<blockquote>💡 Real world: many teams now publish shared modules to a Bicep registry (ACR) instead of template specs. Template specs still win when people deploy from the portal or from tools that only speak ARM, because a spec is just "deploy this resource ID".</blockquote>`,
          `<p>השורה התחתונה: Bicep הוא לא מנוע אחר. <code>az bicep build</code> הופך קובץ <code>.bicep</code> ל-ARM JSON שראית למעלה, וה-JSON הזה הוא מה ש-Resource Manager מריץ. אותו storage account ב-Bicep:</p>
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
<pre>$ az bicep build --file main.bicep             # -&gt; main.json (ARM), with metadata._generator
$ az bicep decompile --file azuredeploy.json   # ARM -&gt; best-effort Bicep, review the warnings</pre>
<p>שים לב מה Bicep הוריד: אין מחרוזות <code>[...]</code>, אין <code>dependsOn</code> (הפניות כמו <code>st.id</code> יוצרות תלות), אין קריאות <code>reference()</code>. ה-decompile הוא "best effort": לולאות, templates מקוננים וביטויים מוזרים חוזרים עם אזהרות שצריך לתקן ידנית.</p>
<p><strong>Template specs</strong> שומרים template עם גרסה כמשאב של Azure, ומשתפים אותו עם RBAC במקום כתובות SAS. כדי לפרוס מספיקה הרשאת קריאה:</p>
<pre>$ az ts create --name storageSpec --version "1.2.0" -g rg-templates \\
    --location westeurope --template-file main.json      # also accepts a .bicep file
$ id=$(az ts show --name storageSpec -g rg-templates --version "1.2.0" --query id -o tsv)
$ az deployment group create -g rg-app --template-spec "$id" --parameters namePrefix=acme</pre>
<blockquote>💡 מהשטח: הרבה צוותים מפרסמים היום מודולים משותפים ל-Bicep registry (ACR) במקום template specs. Template specs עדיין מנצחים כשאנשים פורסים מה-portal או מכלים שמדברים רק ARM, כי spec הוא פשוט "תפרוס את ה-resource ID הזה".</blockquote>`
        )
      },
      {
        h: T("Why you still meet ARM in 2026", "למה עדיין תפגוש ARM ב-2026"),
        body: T(
          `<p>The point: nobody should start a new project in hand-written ARM JSON, but ARM keeps showing up in places you can't avoid. Knowing where saves hours.</p>
<table>
<tr><th>Where</th><th>What you see</th><th>What to do</th></tr>
<tr><td>Portal "Export template" / <code>az group export</code></td><td>a large JSON of the current resources, full of read-only properties and hard-coded IDs</td><td>use it as a reference or decompile it; don't deploy it as is</td></tr>
<tr><td>Azure Marketplace and managed applications</td><td><code>mainTemplate.json</code> + <code>createUiDefinition.json</code> in the package</td><td>publish JSON (you can author in Bicep and build)</td></tr>
<tr><td>Azure Policy <code>deployIfNotExists</code></td><td>an embedded ARM template inside the policy's <code>deployment</code> block</td><td>read and test it like any template; it runs in Incremental mode</td></tr>
<tr><td>Quickstart templates, vendor docs, old repos</td><td><code>azuredeploy.json</code> with a "Deploy to Azure" button</td><td>decompile to Bicep when you take ownership</td></tr>
<tr><td>Deployment history and error messages</td><td>errors reference template line/expression of the compiled JSON</td><td>read the generated JSON to map the error back to Bicep</td></tr>
</table>
<p>Tooling notes: the ARM Tools extension for VS Code is deprecated; Microsoft points JSON authors to Bicep. To lint existing JSON there is the ARM template test toolkit (<code>Test-AzTemplate</code> in PowerShell), and <code>az deployment group validate</code> checks a template against the target without deploying.</p>
<blockquote>💡 Real world: when a Bicep deployment fails with an error like "InvalidTemplate ... line 1, column 2345", run <code>az bicep build</code> and open the JSON at that position. The error is always about the compiled ARM, not your Bicep line numbers.</blockquote>`,
          `<p>השורה התחתונה: אף אחד לא צריך להתחיל היום פרויקט חדש ב-ARM JSON שנכתב ידנית, אבל ARM ממשיך להופיע במקומות שאי אפשר להתחמק מהם. לדעת איפה חוסך שעות.</p>
<table>
<tr><th>איפה</th><th>מה רואים</th><th>מה עושים</th></tr>
<tr><td>"Export template" ב-portal או <code>az group export</code></td><td>JSON גדול של המשאבים הנוכחיים, מלא properties לקריאה בלבד ו-IDs קשיחים</td><td>משתמשים בו כרפרנס או עושים לו decompile; לא פורסים אותו כמו שהוא</td></tr>
<tr><td>Azure Marketplace ו-managed applications</td><td><code>mainTemplate.json</code> ו-<code>createUiDefinition.json</code> בחבילה</td><td>מפרסמים JSON (אפשר לכתוב ב-Bicep ולעשות build)</td></tr>
<tr><td>Azure Policy עם <code>deployIfNotExists</code></td><td>ARM template מוטמע בתוך בלוק ה-<code>deployment</code> של ה-policy</td><td>קוראים ובודקים אותו כמו כל template; הוא רץ במצב Incremental</td></tr>
<tr><td>Quickstart templates, תיעוד של ספקים, repos ישנים</td><td><code>azuredeploy.json</code> עם כפתור "Deploy to Azure"</td><td>עושים decompile ל-Bicep כשלוקחים בעלות</td></tr>
<tr><td>היסטוריית deployments והודעות שגיאה</td><td>השגיאות מפנות לשורה או לביטוי ב-JSON המקומפל</td><td>קוראים את ה-JSON שנוצר כדי למפות את השגיאה חזרה ל-Bicep</td></tr>
</table>
<p>הערות כלים: ה-extension של ARM Tools ל-VS Code יצא משימוש; Microsoft מפנה את מי שכותב JSON ל-Bicep. כדי לבדוק JSON קיים יש את ה-ARM template test toolkit (<code>Test-AzTemplate</code> ב-PowerShell), ו-<code>az deployment group validate</code> בודק template מול היעד בלי לפרוס.</p>
<blockquote>💡 מהשטח: כש-deployment של Bicep נכשל עם שגיאה כמו "InvalidTemplate ... line 1, column 2345", תריץ <code>az bicep build</code> ותפתח את ה-JSON במיקום הזה. השגיאה תמיד מתייחסת ל-ARM המקומפל, לא למספרי השורות של ה-Bicep שלך.</blockquote>`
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
    analogy: T(
      "Each cloud is a country with its own official notary. CloudFormation is AWS's notary: it keeps the original deed of every stack in its own vault. ARM is Azure's notary: it doesn't keep a copy of your deed, it just checks the land registry every time and writes a receipt. Google closed its own notary office and now tells you to use the international notary (Terraform) that it hosts for you. The international notary works in every country, but you carry the deed (the state file) yourself.",
      "כל ענן הוא מדינה עם נוטריון רשמי משלה. CloudFormation הוא הנוטריון של AWS: הוא שומר את שטר המקור של כל stack בכספת שלו. ARM הוא הנוטריון של Azure: הוא לא שומר עותק של השטר שלך, הוא פשוט בודק את רישום המקרקעין בכל פעם וכותב קבלה. Google סגרה את משרד הנוטריון שלה ועכשיו שולחת אותך לנוטריון הבינלאומי (Terraform) שהיא מארחת בשבילך. הנוטריון הבינלאומי עובד בכל מדינה, אבל את השטר (קובץ ה-state) אתה סוחב בעצמך."
    ),
    sections: [
      {
        h: T("The map: one native engine per cloud, one tool across all", "המפה: מנוע מקורי אחד לכל ענן, וכלי אחד לכולם"),
        body: T(
          `<p>The point: every cloud has a deployment engine that understands its own resources. Higher-level tools either compile to that engine or call the cloud APIs directly.</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>Google Cloud</th></tr>
<tr><td>Native engine</td><td>CloudFormation</td><td>Azure Resource Manager (ARM)</td><td>none any more (Deployment Manager is past end of support)</td></tr>
<tr><td>Authoring on top</td><td>YAML/JSON templates, AWS CDK (TypeScript, Python, Java, C#, Go) synthesizes to CloudFormation</td><td>Bicep, or ARM JSON</td><td>Terraform HCL</td></tr>
<tr><td>Managed runner</td><td>CloudFormation service</td><td>ARM service</td><td>Infrastructure Manager (runs Terraform via Cloud Build)</td></tr>
<tr><td>Unit of deployment</td><td>stack</td><td>deployment (optionally a deployment stack)</td><td>Infra Manager deployment</td></tr>
<tr><td>Multi-account / multi-region</td><td>StackSets</td><td>management-group and subscription scope deployments</td><td>Terraform modules per project</td></tr>
</table>
<p>Terraform and OpenTofu sit beside all of this: providers call the cloud APIs directly (<code>aws</code>, <code>azurerm</code>/<code>azapi</code>, <code>google</code>), plus thousands of SaaS providers. The authoring comparison (same stack in four tools) is in <em>Same Infra, Four Tools</em>; this lesson compares the <strong>native engines</strong> themselves: state, preview, drift, deletes and scale-out.</p>
<blockquote>💡 Real world: the IaC explorer at the end of this lesson shows the same resource in Terraform, Bicep, ARM JSON, CloudFormation and Pulumi, across AWS, Azure and GCP, with each tool's deploy lifecycle. Use it to see the same idea in five syntaxes side by side.</blockquote>`,
          `<p>השורה התחתונה: לכל ענן יש מנוע deployment שמבין את המשאבים שלו. כלים ברמה גבוהה יותר או מתקמפלים למנוע הזה, או קוראים ישירות ל-APIs של הענן.</p>
<table>
<tr><th></th><th>AWS</th><th>Azure</th><th>Google Cloud</th></tr>
<tr><td>מנוע מקורי</td><td>CloudFormation</td><td>Azure Resource Manager (ARM)</td><td>כבר אין (Deployment Manager עבר את סוף התמיכה)</td></tr>
<tr><td>שפת כתיבה מעליו</td><td>templates ב-YAML או JSON, ו-AWS CDK (TypeScript, Python, Java, C#, Go) שמסנתז ל-CloudFormation</td><td>Bicep, או ARM JSON</td><td>Terraform HCL</td></tr>
<tr><td>Runner מנוהל</td><td>שירות CloudFormation</td><td>שירות ARM</td><td>Infrastructure Manager (מריץ Terraform דרך Cloud Build)</td></tr>
<tr><td>יחידת deployment</td><td>stack</td><td>deployment (ואופציונלית deployment stack)</td><td>deployment של Infra Manager</td></tr>
<tr><td>הרבה accounts או regions</td><td>StackSets</td><td>deployments ב-scope של management group ו-subscription</td><td>מודולים של Terraform לכל project</td></tr>
</table>
<p>Terraform ו-OpenTofu יושבים לצד כל זה: ה-providers קוראים ישירות ל-APIs של הענן (<code>aws</code>, <code>azurerm</code>/<code>azapi</code>, <code>google</code>), ועוד אלפי providers של SaaS. השיעור <em>Same Infra, Four Tools</em> משווה את שפות הכתיבה (אותו stack בארבעה כלים); השיעור הזה משווה את <strong>המנועים המקוריים</strong> עצמם: ה-state, ה-preview, ה-drift, המחיקות והפריסה הרחבה.</p>
<blockquote>💡 מהשטח: ה-IaC explorer בסוף השיעור מראה את אותו משאב ב-Terraform, Bicep, ARM JSON, CloudFormation ו-Pulumi, על AWS, Azure ו-GCP, עם מחזור ה-deploy של כל כלי. השתמש בו כדי לראות את אותו רעיון בחמישה תחבירים זה לצד זה.</blockquote>`
        )
      },
      {
        h: T("AWS CloudFormation: stacks, change sets, drift, StackSets", "AWS CloudFormation: stacks, change sets, drift, StackSets"),
        body: T(
          `<p>The point: CloudFormation owns the state. A <strong>stack</strong> is the service's record of which physical resources belong to your template, and every update is a transaction that rolls back automatically if any resource fails.</p>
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
<ul>
<li><strong>Replacement column</strong>: <code>True</code> means CloudFormation will create a new resource and delete the old one. For a database, that is the line to stop on. Protect stateful resources with <code>DeletionPolicy: Retain</code> or <code>Snapshot</code> and <code>UpdateReplacePolicy</code>, and turn on termination protection for prod stacks.</li>
<li><strong>Drift-aware change sets</strong> (since November 2025): <code>create-change-set --deployment-mode REVERT_DRIFT</code> does a three-way diff (new template, last template, live state) and can bring drifted properties back to the template. A standard change set ignores drift.</li>
<li><strong>StackSets</strong> deploy one template to many accounts and regions; with the service-managed permission model and auto-deployment, every new account in an OU gets the baseline automatically.</li>
<li><strong>CDK</strong>: <code>cdk synth</code> produces the CloudFormation template, <code>cdk diff</code> previews, <code>cdk deploy</code> creates and executes a change set for you. The engine underneath is still CloudFormation.</li>
</ul>
<blockquote>⚠️ Production tip: CloudFormation's automatic rollback is a gift until a rollback itself fails (UPDATE_ROLLBACK_FAILED), usually because something was changed by hand. Then <code>continue-update-rollback</code>, possibly skipping resources, is the way out. Prevent it by blocking console changes to stack-managed resources.</blockquote>`,
          `<p>השורה התחתונה: CloudFormation הוא הבעלים של ה-state. <strong>Stack</strong> הוא הרישום של השירות לגבי אילו משאבים פיזיים שייכים ל-template שלך, וכל עדכון הוא טרנזקציה שמתגלגלת אחורה אוטומטית אם משאב כלשהו נכשל.</p>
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
<ul>
<li><strong>עמודת Replacement</strong>: <code>True</code> אומר ש-CloudFormation ייצור משאב חדש וימחק את הישן. ב-database זו השורה שבה עוצרים. מגנים על משאבים stateful עם <code>DeletionPolicy: Retain</code> או <code>Snapshot</code> ועם <code>UpdateReplacePolicy</code>, ומדליקים termination protection ל-stacks של prod.</li>
<li><strong>Drift-aware change sets</strong> (מנובמבר 2025): הפקודה <code>create-change-set --deployment-mode REVERT_DRIFT</code> עושה diff תלת-כיווני (ה-template החדש, הקודם והמצב החי) ויכולה להחזיר properties שזזו לערכים שב-template. change set רגיל מתעלם מ-drift.</li>
<li><strong>StackSets</strong> פורסים template אחד להרבה accounts ו-regions; עם מודל ההרשאות service-managed ו-auto-deployment, כל account חדש ב-OU מקבל את ה-baseline אוטומטית.</li>
<li><strong>CDK</strong>: <code>cdk synth</code> מייצר את ה-template של CloudFormation, <code>cdk diff</code> מציג תצוגה מקדימה, ו-<code>cdk deploy</code> יוצר ומריץ בשבילך change set. המנוע מתחת הוא עדיין CloudFormation.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ה-rollback האוטומטי של CloudFormation הוא מתנה, עד שה-rollback עצמו נכשל (UPDATE_ROLLBACK_FAILED), בדרך כלל כי מישהו שינה משהו ידנית. אז הדרך החוצה היא <code>continue-update-rollback</code>, לפעמים עם דילוג על משאבים. מונעים את זה על ידי חסימת שינויים מה-console במשאבים שה-stack מנהל.</blockquote>`
        )
      },
      {
        h: T("Azure ARM and Bicep: no state file, deployments, what-if, stacks", "Azure ARM ו-Bicep: בלי קובץ state, עם what-if ו-deployment stacks"),
        body: T(
          `<p>The point: ARM keeps no state file. Each deployment compares the template with what exists <em>right now</em> in Azure and makes reality match. That means nothing to lock or corrupt, but also that plain ARM doesn't know what it created last time, so removing a resource from the file doesn't delete it.</p>
<pre># preview
az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam
# deploy (Incremental by default)
az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam -n "app-$GITHUB_SHA"
# managed set with delete + drift protection
az stack group create --name app-prod -g rg-app-prod -f main.bicep -p prod.bicepparam \\
  --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete</pre>
<table>
<tr><th>Need</th><th>Plain deployment</th><th>Deployment stack</th></tr>
<tr><td>Delete what I removed from code</td><td>no (Complete mode only, deprecated)</td><td>yes, <code>--action-on-unmanage</code></td></tr>
<tr><td>Block portal changes</td><td>no</td><td>yes, deny settings</td></tr>
<tr><td>Track which resources belong together</td><td>deployment history only</td><td>yes, the stack's managed resource list</td></tr>
</table>
<p>The ARM JSON layer (structure, functions, modes) is in <em>ARM templates explained</em>, and Bicep syntax, modules and stacks in <em>Bicep in Depth</em>. Compared with CloudFormation: ARM has no automatic rollback of a half-failed deployment (successful resources stay; <code>--rollback-on-error</code> redeploys the last good template), and what-if is a prediction from the providers, so it can show noise for properties the API fills in.</p>
<blockquote>💡 Real world: "no state" is Azure's best and worst feature. Best: nobody ever spends a night fixing a corrupted state file. Worst: without stacks, orphaned resources pile up silently after every refactor. Turn on deployment stacks for anything you'd want cleaned up.</blockquote>`,
          `<p>השורה התחתונה: ARM לא שומר קובץ state. כל deployment משווה את ה-template למה שקיים ב-Azure <em>ברגע זה</em> ומיישר את המציאות. אין מה לנעול או להשחית, אבל זה גם אומר ש-ARM רגיל לא יודע מה הוא יצר בפעם הקודמת, ולכן הסרת משאב מהקובץ לא מוחקת אותו.</p>
<pre># preview
az deployment group what-if -g rg-app-prod -f main.bicep -p prod.bicepparam
# deploy (Incremental by default)
az deployment group create -g rg-app-prod -f main.bicep -p prod.bicepparam -n "app-$GITHUB_SHA"
# managed set with delete + drift protection
az stack group create --name app-prod -g rg-app-prod -f main.bicep -p prod.bicepparam \\
  --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete</pre>
<table>
<tr><th>צורך</th><th>Deployment רגיל</th><th>Deployment stack</th></tr>
<tr><td>למחוק את מה שהסרתי מהקוד</td><td>לא (רק Complete, שיוצא משימוש)</td><td>כן, <code>--action-on-unmanage</code></td></tr>
<tr><td>לחסום שינויים מה-portal</td><td>לא</td><td>כן, deny settings</td></tr>
<tr><td>לדעת אילו משאבים שייכים יחד</td><td>רק היסטוריית deployments</td><td>כן, רשימת המשאבים המנוהלים של ה-stack</td></tr>
</table>
<p>את שכבת ה-ARM JSON (מבנה, פונקציות, מצבים) מסביר השיעור <em>ARM templates explained</em>, ואת התחביר של Bicep, המודולים וה-stacks מסביר השיעור <em>Bicep in Depth</em> לעומק. בהשוואה ל-CloudFormation: ב-ARM אין rollback אוטומטי ל-deployment שנכשל באמצע (משאבים שהצליחו נשארים; <code>--rollback-on-error</code> פורס מחדש את ה-template הטוב האחרון), ו-what-if הוא תחזית של ה-providers, כך שהוא יכול להראות רעש ב-properties שה-API ממלא בעצמו.</p>
<blockquote>💡 מהשטח: "בלי state" זו התכונה הכי טובה והכי גרועה של Azure. הכי טובה: אף אחד לא מבלה לילה בתיקון קובץ state מושחת. הכי גרועה: בלי stacks, משאבים יתומים נערמים בשקט אחרי כל refactor. תדליק deployment stacks לכל דבר שהיית רוצה שינוקה.</blockquote>`
        )
      },
      {
        h: T("Google Cloud: Deployment Manager is gone, Infrastructure Manager runs Terraform", "Google Cloud: Deployment Manager יצא, ו-Infrastructure Manager מריץ Terraform"),
        body: T(
          `<p>The point: on GCP the native answer is now Terraform. Google's own timeline for Deployment Manager, from its deprecation page:</p>
<table>
<tr><th>Date</th><th>What happened</th></tr>
<tr><td>March 31, 2026</td><td>end of support (support discontinued from April 1, 2026; no new features, only blocker or migration tickets)</td></tr>
<tr><td>June 30, 2026</td><td>new customers can no longer enable the API or create a first deployment; they are redirected to Infra Manager</td></tr>
<tr><td>June 30, 2027</td><td>service turned down; console, CLI and API stop</td></tr>
</table>
<p>Existing resources keep working; only the management layer goes away. Google's migration path: convert configs with <strong>DM Convert</strong>, import the resources into Infra Manager, then abandon the old deployment so deleting it doesn't delete the resources.</p>
<p><strong>Infrastructure Manager</strong> is managed Terraform: you point it at a Git repo or a Cloud Storage object, it runs <code>terraform</code> in Cloud Build with a service account you provide, and it stores the state for you.</p>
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
<blockquote>⚠️ Production tip: check the Terraform version. Infra Manager's default when you don't set <code>--tf-version-constraint</code> is the free-tier version 1.5.7; newer Terraform versions must be set explicitly and are a paid option (see Google's supported-versions page). If your modules need features from newer Terraform releases, pin the version in every preview and apply, or run Terraform yourself in CI.</blockquote>`,
          `<p>השורה התחתונה: ב-GCP התשובה המקורית היא היום Terraform. לוח הזמנים של Google ל-Deployment Manager, מתוך עמוד ה-deprecation שלה:</p>
<table>
<tr><th>תאריך</th><th>מה קרה</th></tr>
<tr><td>31 במרץ 2026</td><td>סוף התמיכה (התמיכה הופסקה מ-1 באפריל 2026; אין יכולות חדשות, רק tickets חוסמים או של מיגרציה)</td></tr>
<tr><td>30 ביוני 2026</td><td>לקוחות חדשים כבר לא יכולים להפעיל את ה-API או ליצור deployment ראשון; הם מופנים ל-Infra Manager</td></tr>
<tr><td>30 ביוני 2027</td><td>השירות נסגר; ה-console, ה-CLI וה-API מפסיקים לעבוד</td></tr>
</table>
<p>המשאבים הקיימים ממשיכים לעבוד; רק שכבת הניהול נעלמת. מסלול המיגרציה של Google: ממירים את הקונפיגורציות עם <strong>DM Convert</strong>, מייבאים את המשאבים ל-Infra Manager, ואז עושים abandon ל-deployment הישן כדי שמחיקה שלו לא תמחק את המשאבים.</p>
<p><strong>Infrastructure Manager</strong> הוא Terraform מנוהל: מצביעים לו על repo ב-Git או על אובייקט ב-Cloud Storage, הוא מריץ <code>terraform</code> ב-Cloud Build עם service account שאתה מספק, והוא שומר את ה-state בשבילך.</p>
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
<blockquote>⚠️ טיפ לפרודקשן: תבדוק את גרסת ה-Terraform. ברירת המחדל של Infra Manager כשלא מגדירים <code>--tf-version-constraint</code> היא גרסת ה-free tier 1.5.7; גרסאות Terraform חדשות יותר צריך לציין במפורש, והן אופציה בתשלום (ראה את עמוד הגרסאות הנתמכות של Google). אם המודולים שלך צריכים יכולות מגרסאות Terraform חדשות יותר, נעל את הגרסה בכל preview ו-apply, או תריץ Terraform בעצמך ב-CI.</blockquote>`
        )
      },
      {
        h: T("State and preview, side by side", "State ו-preview, זה לצד זה"),
        body: T(
          `<p>The point: the deepest difference between these tools is where the truth about "what I manage" lives. Everything else (drift, deletes, recovery) follows from it.</p>
<table>
<tr><th>Tool</th><th>Where state lives</th><th>Lock/corruption risk</th><th>Removing from code deletes?</th></tr>
<tr><td>Terraform / OpenTofu</td><td>state file you store (S3, Azure Blob, GCS, HCP Terraform)</td><td>yes: you run locking, versioning, backups</td><td>yes, on next apply</td></tr>
<tr><td>CloudFormation (+ CDK)</td><td>managed by the service, per stack</td><td>no file to manage; stuck rollbacks instead</td><td>yes, on stack update</td></tr>
<tr><td>ARM / Bicep</td><td>no state; deployment history is a log, not state</td><td>none</td><td>no (only Complete mode, or a deployment stack)</td></tr>
<tr><td>Infrastructure Manager</td><td>Terraform state, stored by Google</td><td>managed; exportable</td><td>yes (it is Terraform)</td></tr>
</table>
<pre># the preview command in each tool
terraform plan -out=tfplan                                  # exact diff vs state + refresh
aws cloudformation create-change-set --stack-name app ...  # action + Replacement per resource
az deployment group what-if -g rg-app -f main.bicep         # predicted changes, may show noise
az stack group create ... (what-if supported for stacks)    # incl. resources a stack would delete
gcloud infra-manager previews create .../previews/pr-482    # terraform plan, run by Google
cdk diff                                                    # template diff before change set</pre>
<p>How honest is each preview? A saved Terraform plan is applied exactly as reviewed. A change set is also executed exactly as created. What-if is a prediction and the deployment re-evaluates at run time. That is why Terraform and CloudFormation teams review the plan or change set artefact, while Azure teams treat what-if as a strong hint and add guards (fail on unexpected Delete).</p>
<blockquote>💡 Real world: for drift, CloudFormation has detection built in (and drift-aware change sets to revert it), Terraform finds it with a nightly <code>terraform plan -detailed-exitcode</code> (exit code 2 = changes), and Azure prevents it with deployment stack deny settings rather than detecting it.</blockquote>`,
          `<p>השורה התחתונה: ההבדל הכי עמוק בין הכלים האלה הוא איפה חיה האמת לגבי "מה אני מנהל". כל השאר (drift, מחיקות, התאוששות) נגזר מזה.</p>
<table>
<tr><th>כלי</th><th>איפה ה-state חי</th><th>סיכון נעילה או השחתה</th><th>הסרה מהקוד מוחקת?</th></tr>
<tr><td>Terraform / OpenTofu</td><td>קובץ state שאתה שומר (S3, Azure Blob, GCS, HCP Terraform)</td><td>כן: אתה אחראי על locking, versioning ו-backups</td><td>כן, ב-apply הבא</td></tr>
<tr><td>CloudFormation (ו-CDK)</td><td>מנוהל על ידי השירות, לכל stack</td><td>אין קובץ לנהל; במקום זה rollbacks תקועים</td><td>כן, בעדכון ה-stack</td></tr>
<tr><td>ARM / Bicep</td><td>אין state; היסטוריית ה-deployments היא לוג, לא state</td><td>אין</td><td>לא (רק במצב Complete, או עם deployment stack)</td></tr>
<tr><td>Infrastructure Manager</td><td>state של Terraform ש-Google שומרת</td><td>מנוהל; אפשר לייצא</td><td>כן (זה Terraform)</td></tr>
</table>
<pre># the preview command in each tool
terraform plan -out=tfplan                                  # exact diff vs state + refresh
aws cloudformation create-change-set --stack-name app ...  # action + Replacement per resource
az deployment group what-if -g rg-app -f main.bicep         # predicted changes, may show noise
az stack group create ... (what-if supported for stacks)    # incl. resources a stack would delete
gcloud infra-manager previews create .../previews/pr-482    # terraform plan, run by Google
cdk diff                                                    # template diff before change set</pre>
<p>כמה כל preview כן? plan שמור של Terraform מוחל בדיוק כמו שעבר review. גם change set מורץ בדיוק כמו שנוצר. What-if הוא תחזית, וה-deployment מחשב מחדש בזמן הריצה. בגלל זה צוותי Terraform ו-CloudFormation עושים review לתוצר של ה-plan או ה-change set, בעוד שצוותי Azure מתייחסים ל-what-if כרמז חזק ומוסיפים שומרים (להיכשל על Delete לא צפוי).</p>
<blockquote>💡 מהשטח: לגבי drift, ב-CloudFormation הזיהוי מובנה (ויש drift-aware change sets שמחזירים אותו), Terraform מוצא אותו עם <code>terraform plan -detailed-exitcode</code> לילי (קוד יציאה 2 = יש שינויים), ו-Azure מונע אותו עם deny settings של deployment stacks במקום לזהות אותו.</blockquote>`
        )
      },
      {
        h: T("Decision table: native or Terraform?", "טבלת החלטה: מקורי או Terraform?"),
        body: T(
          `<p>The point: choose by where you run and who maintains it, not by syntax taste. Most organisations end up with one primary tool and a native exception or two.</p>
<table>
<tr><th>Situation</th><th>Pick</th><th>Why</th></tr>
<tr><td>AWS only, want AWS-supported tooling, org-wide baselines</td><td>CloudFormation / CDK (+ StackSets)</td><td>managed state, automatic rollback, StackSets auto-deploy to new accounts</td></tr>
<tr><td>Azure only, need day-0 resource support</td><td>Bicep (+ deployment stacks)</td><td>types generated from ARM API specs; no state to run</td></tr>
<tr><td>GCP</td><td>Terraform, self-run or via Infrastructure Manager</td><td>Deployment Manager is past end of support</td></tr>
<tr><td>Two or more clouds, or SaaS (DNS, CDN, monitoring, GitHub)</td><td>Terraform / OpenTofu</td><td>one workflow, one review process, thousands of providers</td></tr>
<tr><td>Developers want loops, types, tests in a real language</td><td>CDK (AWS) or Pulumi; Bicep on Azure is often enough</td><td>general-purpose code; CDKTF was archived in December 2025, so not for new work</td></tr>
<tr><td>Marketplace offer or policy remediation on Azure</td><td>ARM JSON (authored in Bicep)</td><td>those channels consume ARM</td></tr>
</table>
<p>Whatever you pick, the operating rules are the same: preview in the PR, apply from the pipeline with a workload identity, no console changes in prod, drift detection or prevention, and protection on stateful resources (DeletionPolicy, locks, <code>prevent_destroy</code>).</p>
<blockquote>💡 Real world: a common and healthy split is "Terraform for the shared platform (network, DNS, monitoring, identity) across clouds; native tool where a team lives entirely in one cloud". The cost is two review processes; write down which repo owns which resource so the two never fight over the same thing.</blockquote>`,
          `<p>השורה התחתונה: בוחרים לפי איפה רצים ומי מתחזק, לא לפי טעם בתחביר. רוב הארגונים מגיעים לכלי ראשי אחד ועוד חריג מקורי אחד או שניים.</p>
<table>
<tr><th>מצב</th><th>בחירה</th><th>למה</th></tr>
<tr><td>רק AWS, רוצים כלי שנתמך על ידי AWS, baselines לכל הארגון</td><td>CloudFormation / CDK (ועוד StackSets)</td><td>state מנוהל, rollback אוטומטי, ו-StackSets שנפרסים אוטומטית ל-accounts חדשים</td></tr>
<tr><td>רק Azure, צריך תמיכה במשאבים מהיום הראשון</td><td>Bicep (ועוד deployment stacks)</td><td>ה-types נוצרים מה-API specs של ARM; אין state להפעיל</td></tr>
<tr><td>GCP</td><td>Terraform, בהרצה עצמית או דרך Infrastructure Manager</td><td>Deployment Manager עבר את סוף התמיכה</td></tr>
<tr><td>שני עננים או יותר, או SaaS (DNS, CDN, monitoring, GitHub)</td><td>Terraform / OpenTofu</td><td>workflow אחד, תהליך review אחד, אלפי providers</td></tr>
<tr><td>מפתחים רוצים לולאות, types ובדיקות בשפה אמיתית</td><td>CDK (ב-AWS) או Pulumi; ב-Azure לרוב Bicep מספיק</td><td>קוד כללי; CDKTF הועבר לארכיון בדצמבר 2025, אז לא לעבודה חדשה</td></tr>
<tr><td>הצעה ב-Marketplace או remediation של policy ב-Azure</td><td>ARM JSON (שנכתב ב-Bicep)</td><td>הערוצים האלה צורכים ARM</td></tr>
</table>
<p>מה שלא תבחר, כללי התפעול זהים: preview ב-PR, apply מה-pipeline עם workload identity, בלי שינויים מה-console ב-prod, זיהוי או מניעה של drift, והגנה על משאבים stateful (DeletionPolicy, locks, <code>prevent_destroy</code>).</p>
<blockquote>💡 מהשטח: חלוקה נפוצה ובריאה היא "Terraform לפלטפורמה המשותפת (רשת, DNS, monitoring, זהות) בכל העננים; כלי מקורי כשצוות חי כולו בענן אחד". המחיר הוא שני תהליכי review; תכתוב איזה repo הוא הבעלים של איזה משאב, כדי ששניהם לא יילחמו על אותו דבר.</blockquote>`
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
