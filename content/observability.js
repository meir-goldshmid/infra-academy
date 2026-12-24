// Track: observability — metrics, logs, traces, golden signals, alerting, dashboards
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

window.INFRA.lessons.push({
  id: "obs-intro",
  track: "observability",
  order: 1,
  icon: "🔭",
  level: 1,
  minutes: 11,
  title: { en: "Monitoring vs Observability", he: "Monitoring מול Observability" },
  tldr: {
    en: "Monitoring answers questions you thought of in advance; observability lets you answer questions you never imagined, using metrics, logs, traces (and profiles/events).",
    he: "Monitoring עונה על שאלות שחשבת עליהן מראש; Observability מאפשר לענות על שאלות שלא דמיינת שתצטרך לשאול – בעזרת metrics, logs, traces (ו-profiles/events)."
  },
  intro: {
    en: `<p>A support ticket lands in your queue: "Checkout takes forever." You open the dashboards. CPU is fine, the error rate is fine, the disks have room, and not one alert has fired. Two more tickets arrive, and all three customers are in Germany, all on an iPhone.</p>
<p>Nothing in your setup is broken, and still you can't answer the only question that matters: why them? The charts in front of you answer the questions somebody thought of last year.</p>
<p>This lesson is about that gap. By the end you'll know what monitoring gives you and what observability adds, which signal to open for which question, and how the signals lead you from an alert to the exact line that failed.</p>`,
    he: `<p>פנייה מהתמיכה נוחתת אצלך: "ה-checkout לוקח נצח". אתה פותח את הדשבורדים. ה-CPU תקין, ה-error rate תקין, בדיסקים יש מקום, ואף alert לא קפץ. מגיעות עוד שתי פניות, ושלושת הלקוחות נמצאים בגרמניה, כולם עם אייפון.</p>
<p>שום דבר במערך שלך לא מקולקל, ובכל זאת אתה לא יכול לענות על השאלה היחידה שחשובה: למה דווקא הם? הגרפים שמולך עונים על שאלות שמישהו חשב עליהן בשנה שעברה.</p>
<p>השיעור הזה עוסק בפער הזה. בסופו תדע מה monitoring נותן ומה observability מוסיף, איזה סיגנל לפתוח לכל שאלה, ואיך הסיגנלים מובילים אותך מ-alert ועד השורה המדויקת שנכשלה.</p>`
  },
  analogy: {
    en: "Monitoring is your car's dashboard: a fuel gauge and a check-engine light for problems the engineers predicted. Observability is the mechanic plugging a diagnostic computer into the OBD port and asking 'why does it shudder only at 80 km/h going uphill when it rains?'. A doctor works the same way: vital signs (metrics) say something is wrong, the patient's story (logs) gives context, and the MRI (traces) shows exactly where it hurts.",
    he: "Monitoring זה לוח השעונים של האוטו: מד דלק ונורת check-engine – לבעיות שהמהנדסים צפו מראש. Observability זה המכונאי שמחבר מחשב דיאגנוסטיקה לשקע ה-OBD ושואל 'למה הוא רועד רק ב-80 קמ\"ש בעלייה כשיורד גשם?'. רופא עובד בדיוק ככה: מדדים חיוניים (metrics) אומרים שמשהו לא בסדר, הסיפור של המטופל (logs) נותן הקשר, וה-MRI (traces) מראה בדיוק איפה כואב."
  },
  sections: [
    {
      h: { en: "The questions you planned for, and the ones you didn't", he: "השאלות שתכננת, והשאלות שלא" },
      body: {
        en: `<p><strong>Monitoring</strong> means checking health signals that you defined in advance: "is CPU above 90%?", "is the error rate above 1%?", "is the disk 85% full?". It works very well for <em>known unknowns</em>: failures you already know can happen, where the only open question is <em>when</em>.</p>
<p>Our German customers don't fit there. Suppose the full truth is "checkout is slow only for iOS users in Germany who have more than 20 items in the cart". Nobody wrote an alert for that, and nobody ever would. It is an <em>unknown unknown</em>.</p>
<p><strong>Observability</strong> is what helps you here. It is a property of the system: how well you can understand its internal state from the outside, <em>without shipping new code</em>. In practice you take telemetry with high cardinality, meaning fields with a very large number of possible values (user, region, version, endpoint), and slice it interactively until the slow group stands out.</p>
<p>The two are not rivals. Monitoring tells you <strong>that</strong> something is broken, and observability helps you find <strong>why</strong>. When one request touches 15 services, the "why" is where 90% of the incident time goes.</p>
<blockquote>💡 Real world: a quick test for observability. During an incident, can you answer a brand-new question in under 5 minutes without deploying a debug log line? If the answer is "let's add a log and redeploy", you have monitoring, not observability.</blockquote>
<p>So what do you need to collect in order to ask such questions?</p>`,
        he: `<p><strong>Monitoring</strong> זו בדיקה של סימני בריאות שהגדרת מראש: "ה-CPU מעל 90%?", "ה-error rate מעל 1%?", "הדיסק מלא ב-85%?". זה עובד מצוין עבור <em>known unknowns</em>: תקלות שאתה כבר יודע שיכולות לקרות, והשאלה הפתוחה היחידה היא <em>מתי</em>.</p>
<p>הלקוחות שלנו מגרמניה לא נכנסים למשבצת הזאת. נניח שהאמת המלאה היא "ה-checkout איטי רק למשתמשי iOS בגרמניה שיש להם יותר מ-20 פריטים בעגלה". אף אחד לא כתב על זה alert, ואף אחד גם לא היה כותב. זה <em>unknown unknown</em>.</p>
<p>כאן נכנס <strong>observability</strong>. זו תכונה של המערכת: עד כמה אפשר להבין מבחוץ את המצב הפנימי שלה, <em>בלי לשחרר קוד חדש</em>. בפועל לוקחים telemetry עם high cardinality, כלומר שדות עם המון ערכים אפשריים (משתמש, אזור, גרסה, endpoint), וחותכים אותו בצורה אינטראקטיבית עד שהקבוצה האיטית בולטת לעין.</p>
<p>השניים לא מתחרים. Monitoring אומר לך <strong>ש</strong>משהו שבור, ו-observability עוזר לך להבין <strong>למה</strong>. כש-request אחד עובר ב-15 שירותים, על ה"למה" הולכים 90% מזמן התקלה.</p>
<blockquote>💡 מהשטח: מבחן מהיר ל-observability. באמצע תקלה, אתה מצליח לענות על שאלה חדשה לגמרי בפחות מ-5 דקות, בלי לעשות deploy לשורת לוג? אם התשובה היא "בוא נוסיף לוג ונעלה גרסה", יש לך monitoring, לא observability.</blockquote>
<p>אז מה צריך לאסוף כדי שאפשר יהיה לשאול שאלות כאלה?</p>`
      }
    },
    {
      h: { en: "Three pillars, plus two that people forget", he: "שלושה עמודים, ועוד שניים ששוכחים" },
      body: {
        en: `<p>Most descriptions start with three kinds of telemetry, "the three pillars". Each one is good at a different question, so read the list below with a question in mind: "how bad is it?", "what happened?", "where did the time go?".</p>
<ul>
<li><strong>Metrics</strong> are numbers over time, cheap and already aggregated: <code>http_requests_total{code="500"}</code>. They are great for alerting and for trends, and bad at "which user?".</li>
<li><strong>Logs</strong> are timestamped events with rich detail: <code>{"level":"error","msg":"payment declined","order":"A-981"}</code>. They give you the context, and they get expensive at scale.</li>
<li><strong>Traces</strong> show the path of one request across services, broken into timed spans. They answer "where did the 2 seconds go?".</li>
</ul>
<p>Two more signals deserve a place next to them:</p>
<ul>
<li><strong>Profiles</strong> (the "4th pillar") sample CPU and memory all the time, with tools such as Pyroscope, Parca or Datadog Profiler. They show <em>which function</em> burns the CPU, as flame graphs from production.</li>
<li><strong>Events</strong> are single changes: deploys, config flips, feature flags, autoscaling. Drawing "deploy v2.3.1" on top of a latency graph solves a surprising share of incidents.</li>
</ul>
<p>The real value comes from <strong>linking</strong> them. You see a spike in a metric, click an exemplar (a sample trace ID attached to that point), land in a trace, and from there open the logs with the same <code>trace_id</code>. Three disconnected tools are three haystacks. Linked, they are a map.</p>
<blockquote>⚠️ Production tip: always annotate deploys on your dashboards. "What changed?" is the #1 incident question, and the answer is usually "we deployed 12 minutes ago".</blockquote>
<p>Now that you know what to collect, let's see which products collect it.</p>`,
        he: `<p>רוב ההסברים מתחילים בשלושה סוגי telemetry, "שלושת העמודים". כל אחד מהם טוב בשאלה אחרת, אז קרא את הרשימה עם שאלה בראש: "כמה זה חמור?", "מה קרה?", "לאן הלך הזמן?".</p>
<ul>
<li><strong>Metrics</strong> הם מספרים לאורך זמן, זולים וכבר מאוגרגים: <code>http_requests_total{code="500"}</code>. הם מעולים ל-alerting ולמגמות, וגרועים בשאלה "איזה משתמש?".</li>
<li><strong>Logs</strong> הם אירועים עם timestamp והרבה פרטים: <code>{"level":"error","msg":"payment declined","order":"A-981"}</code>. הם נותנים את ההקשר, והם נהיים יקרים בסקייל.</li>
<li><strong>Traces</strong> מראים את המסלול של request בודד בין שירותים, מחולק ל-spans עם זמנים. הם עונים על השאלה "לאן הלכו ה-2 שניות?".</li>
</ul>
<p>לצידם יש עוד שני סיגנלים שמגיע להם מקום:</p>
<ul>
<li><strong>Profiles</strong> (ה"עמוד הרביעי") דוגמים CPU וזיכרון כל הזמן (continuous profiling), עם כלים כמו Pyroscope, Parca או Datadog Profiler. הם מראים <em>איזו פונקציה</em> שורפת את ה-CPU, בתור flame graphs מהפרודקשן.</li>
<li><strong>Events</strong> הם שינויים בודדים: deploys, שינויי קונפיג, feature flags, autoscaling. לסמן "deploy v2.3.1" על גרף ה-latency פותר כמות מפתיעה של תקלות.</li>
</ul>
<p>הערך האמיתי מגיע מה<strong>חיבור</strong> ביניהם. אתה רואה קפיצה ב-metric, לוחץ על exemplar (trace ID לדוגמה שמוצמד לנקודה הזאת), נוחת ב-trace, ומשם פותח את הלוגים עם אותו <code>trace_id</code>. שלושה כלים מנותקים הם שלוש ערימות שחת. מחוברים, הם מפה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תסמן deploys על הדשבורדים (annotations). "מה השתנה?" זו השאלה מספר 1 בתקלה, והתשובה בדרך כלל "עשינו deploy לפני 12 דקות".</blockquote>
<p>עכשיו, כשברור מה לאסוף, בוא נראה אילו מוצרים אוספים את זה.</p>`
      }
    },
    {
      h: { en: "Which tool does what", he: "איזה כלי עושה מה" },
      body: {
        en: `<p>The market looks crowded, but almost every product fits into one row of this table. Read it by row: the signal first, then the open source option, then the hosted one.</p>
<table>
<tr><th>Signal</th><th>Open source</th><th>SaaS / cloud-native</th></tr>
<tr><td>Metrics</td><td>Prometheus (+ Thanos/Mimir/VictoriaMetrics for long-term)</td><td>Datadog, New Relic, CloudWatch Metrics, Azure Monitor Metrics</td></tr>
<tr><td>Logs</td><td>Loki, ELK (Elasticsearch + Logstash + Kibana), OpenSearch</td><td>Datadog Logs, CloudWatch Logs, Azure Log Analytics (KQL), Splunk</td></tr>
<tr><td>Traces</td><td>Jaeger, Grafana Tempo, Zipkin</td><td>Datadog APM, New Relic, AWS X-Ray, Application Insights</td></tr>
<tr><td>Visualization</td><td>Grafana</td><td>Built into each vendor</td></tr>
<tr><td>Instrumentation</td><td colspan="2">OpenTelemetry — vendor-neutral SDKs + Collector, exports to all of the above</td></tr>
</table>
<p>The classic open source combination is called "LGTM": <strong>L</strong>oki for logs, <strong>G</strong>rafana for the screens, <strong>T</strong>empo for traces, <strong>M</strong>imir for metrics. You run it yourself, so you pay with your time.</p>
<p>SaaS products such as Datadog and New Relic turn that around: you pay money, operate nothing, and get great correlation out of the box. The cloud providers' own tools (CloudWatch, Azure Monitor) sit in between. They are "free to start" and already connected to your managed services, but they get pricey, and clumsy when you need one view across clouds.</p>
<p>You don't have to get this choice right on the first day, as long as the code that produces the telemetry doesn't depend on it. That is the job of the last row, OpenTelemetry.</p>
<blockquote>💡 Real world: instrument with OpenTelemetry whatever the backend is. Switching from Datadog to Grafana Cloud then becomes a config change in the Collector instead of a 6-month re-instrumentation project.</blockquote>`,
        he: `<p>השוק נראה צפוף, אבל כמעט כל מוצר נכנס לשורה אחת בטבלה הזאת. קרא אותה לפי שורות: קודם הסיגנל, אחר כך האפשרות בקוד פתוח, ואז השירות המנוהל.</p>
<table>
<tr><th>סיגנל</th><th>Open source</th><th>SaaS / cloud-native</th></tr>
<tr><td>Metrics</td><td>Prometheus (+ Thanos/Mimir/VictoriaMetrics לשמירה ארוכה)</td><td>Datadog, New Relic, CloudWatch Metrics, Azure Monitor Metrics</td></tr>
<tr><td>Logs</td><td>Loki, ELK (Elasticsearch + Logstash + Kibana), OpenSearch</td><td>Datadog Logs, CloudWatch Logs, Azure Log Analytics (KQL), Splunk</td></tr>
<tr><td>Traces</td><td>Jaeger, Grafana Tempo, Zipkin</td><td>Datadog APM, New Relic, AWS X-Ray, Application Insights</td></tr>
<tr><td>ויזואליזציה</td><td>Grafana</td><td>מובנה אצל כל ספק</td></tr>
<tr><td>Instrumentation</td><td colspan="2">OpenTelemetry – SDKs ו-Collector ניטרליים, מייצאים לכל מה שלמעלה</td></tr>
</table>
<p>השילוב הקלאסי בקוד פתוח נקרא "LGTM": <strong>L</strong>oki ללוגים, <strong>G</strong>rafana למסכים, <strong>T</strong>empo ל-traces, <strong>M</strong>imir ל-metrics. אתה מריץ אותו בעצמך, כלומר משלם בזמן שלך.</p>
<p>מוצרי SaaS כמו Datadog ו-New Relic הופכים את המשוואה: אתה משלם כסף, לא מתפעל כלום, ומקבל correlation מעולה מהקופסה. הכלים של ספקי הענן (CloudWatch, Azure Monitor) נמצאים באמצע. הם "חינמיים להתחלה" וכבר מחוברים לשירותים המנוהלים שלך, אבל הם נהיים יקרים, ומסורבלים כשצריך תמונה חוצת-עננים.</p>
<p>לא חייבים לפגוע בבחירה הנכונה ביום הראשון, כל עוד הקוד שמייצר את ה-telemetry לא תלוי בה. זה התפקיד של השורה האחרונה בטבלה, OpenTelemetry.</p>
<blockquote>💡 מהשטח: תעשה instrumentation עם OpenTelemetry לא משנה מה ה-backend. ככה מעבר מ-Datadog ל-Grafana Cloud הוא שינוי קונפיג ב-Collector, ולא פרויקט re-instrumentation של חצי שנה.</blockquote>`
      }
    },
    {
      h: { en: "One incident, from the alert to the cause", he: "תקלה אחת, מה-alert ועד הסיבה" },
      body: {
        en: `<p>Let's watch the signals work together. It's 3 AM and your phone rings. Notice how each step answers one question and hands a clue to the next.</p>
<ol>
<li><strong>Alert (metrics)</strong>: "checkout SLO burning 14x". You know that <em>something</em> is wrong, and how bad it is.</li>
<li><strong>Dashboard (metrics)</strong>: p99 latency jumped from 300ms to 4s at 02:47, only on <code>POST /checkout</code>, only on pods running v2.3.1. There is a deploy annotation at 02:45. Suspicious.</li>
<li><strong>Trace</strong>: you click an exemplar on the latency graph. The waterfall shows 3.8s spent inside one span, <code>SELECT * FROM coupons WHERE ...</code>.</li>
<li><strong>Logs</strong>: you filter by that <code>trace_id</code> and find <code>"slow query: 3812ms, rows_examined=4.1M"</code>. The new version dropped an index hint.</li>
<li><strong>Profile</strong> (optional): it confirms that the database CPU is busy with a full table scan.</li>
</ol>
<p>Metrics narrowed down <em>when and where</em>, the trace showed <em>which hop</em>, and the log explained <em>what exactly happened</em>. Each step made the search space 10-100x smaller, and nobody had to ship a line of code.</p>
<blockquote>💡 Real world: teams with linked telemetry routinely cut MTTR (mean time to recovery) from hours to minutes. The tooling usually costs less than one bad outage.</blockquote>
<p>Back to the three customers in Germany. If your requests carry fields such as region, device and cart size, their ticket is a five-minute query and not a week of guessing. So remember the split: monitoring for the failures you expect, observability for the rest, and shared IDs to connect the signals.</p>
<p>The next lesson takes the first pillar apart: <a href="#/lesson/obs-metrics">Metrics, PromQL and why averages lie</a>. If you'd rather see how one request is followed through many services, jump to <a href="#/lesson/obs-traces">Distributed Tracing</a>.</p>`,
        he: `<p>בוא נראה את הסיגנלים עובדים ביחד. השעה 3 לפנות בוקר והטלפון מצלצל. שים לב שכל שלב עונה על שאלה אחת ומעביר רמז לשלב הבא.</p>
<ol>
<li><strong>Alert (metrics)</strong>: "ה-SLO של checkout נשרף פי 14". אתה יודע ש<em>משהו</em> שבור וכמה זה חמור.</li>
<li><strong>דשבורד (metrics)</strong>: ה-p99 latency קפץ מ-300ms ל-4s ב-02:47, רק על <code>POST /checkout</code>, ורק ב-Pod-ים שמריצים v2.3.1. יש annotation של deploy ב-02:45. חשוד.</li>
<li><strong>Trace</strong>: אתה לוחץ על exemplar בגרף ה-latency. ה-waterfall מראה 3.8s בתוך span אחד, <code>SELECT * FROM coupons WHERE ...</code>.</li>
<li><strong>Logs</strong>: אתה מסנן לפי ה-<code>trace_id</code> ומוצא <code>"slow query: 3812ms, rows_examined=4.1M"</code>. הגרסה החדשה איבדה index hint.</li>
<li><strong>Profile</strong> (אופציונלי): מאשר שה-CPU של ה-DB עסוק ב-full table scan.</li>
</ol>
<p>ה-metrics צמצמו <em>מתי ואיפה</em>, ה-trace הראה <em>באיזה hop</em>, והלוג הסביר <em>מה בדיוק קרה</em>. כל שלב הקטין את מרחב החיפוש פי 10-100, ואף אחד לא היה צריך לשחרר שורת קוד.</p>
<blockquote>💡 מהשטח: צוותים עם telemetry מקושר מורידים את ה-MTTR (זמן ממוצע להתאוששות) משעות לדקות. עלות הכלים בדרך כלל קטנה מתקלה רצינית אחת.</blockquote>
<p>ובחזרה לשלושת הלקוחות מגרמניה. אם ה-requests שלך נושאים שדות כמו אזור, מכשיר וגודל עגלה, הפנייה שלהם היא שאילתה של חמש דקות ולא שבוע של ניחושים. אז זכור את החלוקה: monitoring לתקלות שאתה מצפה להן, observability לכל השאר, ומזהים משותפים שמחברים בין הסיגנלים.</p>
<p>השיעור הבא מפרק את העמוד הראשון: <a href="#/lesson/obs-metrics">metrics, שאילתות PromQL ולמה ממוצע משקר</a>. ואם מעניין אותך קודם לראות איך עוקבים אחרי request אחד בין הרבה שירותים, קפוץ אל <a href="#/lesson/obs-traces">השיעור על distributed tracing</a>.</p>`
      }
    }
  ],
  diagram: `  ALERT (metrics) -> DASHBOARD (when/where) -> TRACE (which hop) -> LOGS (what exactly)
       |                     |                         |                    |
   "it's broken"      "p99 up on /checkout"     "3.8s in coupons DB"  "rows_examined=4.1M"`,
  handsOn: [
    { cmd: "docker run -d --name prom -p 9090:9090 prom/prometheus", what: { en: "Start Prometheus; open http://localhost:9090 and query 'up' — it scrapes itself out of the box.", he: "מרימים Prometheus; פותחים http://localhost:9090 ומריצים את השאילתה 'up' – הוא עושה scrape לעצמו כבר מהקופסה." } },
    { cmd: "curl -s localhost:9090/metrics | head -40", what: { en: "See the raw text exposition format: HELP/TYPE lines and samples with labels. This is all a 'metric' really is.", he: "רואים את פורמט הטקסט הגולמי: שורות HELP/TYPE ודגימות עם labels. זה כל מה ש-metric באמת הוא." } },
    { cmd: "docker run -d --name grafana -p 3000:3000 grafana/grafana", what: { en: "Start Grafana (admin/admin), add Prometheus as a data source (http://host.docker.internal:9090) and build your first graph.", he: "מרימים Grafana (admin/admin), מוסיפים את Prometheus כ-data source (http://host.docker.internal:9090) ובונים את הגרף הראשון." } }
  ],
  mnemonic: {
    en: "\"Monitoring says THAT, observability says WHY.\" And the pillars, MLT-PE: Metrics alert, Logs explain, Traces locate, Profiles pinpoint, Events reveal what changed.",
    he: "\"Monitoring אומר ש-, Observability אומר למה.\" והעמודים, MLT-PE: Metrics מתריעים, Logs מסבירים, Traces ממקמים, Profiles מצביעים על הפונקציה, Events חושפים מה השתנה."
  },
  pitfalls: [
    { en: "Buying three tools that don't share IDs. If logs don't carry trace_id and metrics don't have exemplars, you're doing manual timestamp-matching across browser tabs at 3 AM.", he: "לקנות שלושה כלים שלא חולקים מזהים. אם בלוגים אין trace_id ול-metrics אין exemplars, אתה עושה התאמת timestamps ידנית בין טאבים ב-3 בלילה." },
    { en: "Thinking 'we have 400 dashboards, so we're observable'. Dashboards only answer the questions someone asked when building them.", he: "לחשוב 'יש לנו 400 דשבורדים אז יש לנו observability'. דשבורד עונה רק על השאלות שמישהו שאל כשהוא בנה אותו." },
    { en: "Logging everything 'just in case' instead of instrumenting properly — the log bill becomes larger than the compute bill.", he: "ללוגג הכל 'ליתר ביטחון' במקום לעשות instrumentation נכון – חשבון הלוגים נהיה גדול מחשבון ה-compute." }
  ],
  interview: [
    {
      q: { en: "What's the difference between monitoring and observability?", he: "מה ההבדל בין monitoring ל-observability?" },
      a: { en: "Monitoring is watching predefined signals for known failure modes (known unknowns) and alerting on them. Observability is the ability to ask arbitrary new questions about system state from its telemetry without changing code — essential for unknown unknowns in distributed systems. Monitoring is something you do; observability is a property the system has, achieved through rich, correlated, high-cardinality metrics, logs and traces.", he: "Monitoring זה מעקב אחרי סיגנלים מוגדרים מראש לתקלות מוכרות (known unknowns) והתרעה עליהן. Observability זו היכולת לשאול שאלות חדשות ושרירותיות על מצב המערכת מתוך ה-telemetry שלה בלי לשנות קוד – קריטי ל-unknown unknowns במערכות מבוזרות. Monitoring זה משהו שעושים; observability זו תכונה של המערכת, שמשיגים עם metrics, logs ו-traces עשירים, מקושרים ועם high cardinality." }
    },
    {
      q: { en: "When would you use a metric vs a log vs a trace?", he: "מתי תשתמש ב-metric, מתי בלוג ומתי ב-trace?" },
      a: { en: "Metrics for cheap aggregate trends and alerting (error rate, p99). Logs for detailed context of individual events (the exception, the payload ID). Traces to see latency breakdown and causality across services for a single request. In practice: metric fires the alert, trace locates the slow hop, log explains the failure.", he: "Metrics למגמות מאוגרגות זולות ול-alerting (error rate, p99). Logs להקשר מפורט של אירוע בודד (ה-exception, מזהה ה-payload). Traces כדי לראות פירוק latency וסיבתיות בין שירותים עבור request בודד. בפועל: ה-metric מקפיץ את ה-alert, ה-trace ממקם את ה-hop האיטי, הלוג מסביר את הכשל." }
    }
  ],
  quiz: [
    {
      q: { en: "Checkout is slow only for one customer segment nobody predicted. Which capability do you need most?", he: "ה-checkout איטי רק לסגמנט לקוחות אחד שאף אחד לא צפה. איזו יכולת הכי חסרה לך?" },
      options: [
        { en: "A new static threshold alert on average latency", he: "alert חדש עם סף קבוע על latency ממוצע" },
        { en: "Observability: slicing high-cardinality telemetry by arbitrary dimensions", he: "Observability: חיתוך telemetry עם high cardinality לפי מימדים שרירותיים" },
        { en: "A bigger CPU dashboard", he: "דשבורד CPU גדול יותר" },
        { en: "Higher log retention", he: "retention ארוך יותר ללוגים" }
      ],
      answer: 1,
      explain: { en: "It's an unknown unknown — no predefined alert covers it. You need to explore by user/region/version dimensions interactively.", he: "זה unknown unknown – אף alert מוגדר מראש לא מכסה את זה. צריך לחקור אינטראקטיבית לפי מימדים כמו משתמש/אזור/גרסה." }
    },
    {
      q: { en: "Which signal is best for answering 'which of 12 services added the 2 seconds?'", he: "איזה סיגנל הכי מתאים לשאלה 'איזה מ-12 השירותים הוסיף את ה-2 שניות?'" },
      options: [
        { en: "Metrics", he: "Metrics" },
        { en: "Logs", he: "Logs" },
        { en: "Traces", he: "Traces" },
        { en: "Events", he: "Events" }
      ],
      answer: 2,
      explain: { en: "A trace shows the timed span tree of one request across all services, so the slow hop is visible at a glance in the waterfall.", he: "Trace מראה את עץ ה-spans עם הזמנים של request אחד בכל השירותים, אז ה-hop האיטי קופץ לעין ב-waterfall." }
    },
    {
      q: { en: "What makes three observability tools far more useful together?", he: "מה הופך שלושה כלי observability להרבה יותר שימושיים ביחד?" },
      options: [
        { en: "Running them all on the same Kubernetes cluster", he: "להריץ את כולם על אותו cluster של Kubernetes" },
        { en: "Using the same color theme on every dashboard", he: "להשתמש באותה ערכת צבעים בכל הדשבורדים" },
        { en: "Buying them all from one vendor", he: "לקנות את כולם מאותו ספק" },
        { en: "Shared correlation IDs (trace_id in logs, exemplars on metrics)", he: "מזהי correlation משותפים (trace_id בלוגים, exemplars על metrics)" }
      ],
      answer: 3,
      explain: { en: "Correlation is what lets you jump from a metric spike to the exact trace and its logs. One vendor helps, but it's the shared IDs that do the work.", he: "Correlation זה מה שמאפשר לקפוץ מקפיצה ב-metric ל-trace המדויק וללוגים שלו. ספק אחד עוזר, אבל המזהים המשותפים הם שעושים את העבודה." }
    }
  ],
  related: ["obs-metrics", "obs-logs", "obs-traces", "obs-golden-signals"]
});

window.INFRA.lessons.push({
  id: "obs-metrics",
  track: "observability",
  order: 2,
  icon: "📈",
  level: 2,
  minutes: 17,
  title: { en: "Metrics, PromQL & Why Averages Lie", he: "Metrics, PromQL ולמה ממוצע משקר" },
  tldr: {
    en: "A metric is a named time series identified by labels; use counters + rate() for throughput, histograms for latency percentiles, and guard label cardinality with your life.",
    he: "Metric זו סדרת זמן עם שם שמזוהה לפי labels; משתמשים ב-counters עם rate() ל-throughput, ב-histograms לאחוזוני latency, ושומרים על ה-cardinality של ה-labels כמו על הנשמה."
  },
  intro: {
    en: `<p>The product manager forwards a complaint: "The site hangs for me at least once a day." You open the latency chart and see a calm line at 149 milliseconds, flat for the whole week. You send back a screenshot and write, "Looks healthy from our side."</p>
<p>Both of you are right. The chart shows an average, and the average hides the requests that took five seconds.</p>
<p>In this lesson we'll build up to the chart you should have sent. You'll see what a metric really is, which of the four types to pick, the few PromQL queries you'll use all the time, and how one harmless-looking label can take down the whole Prometheus server.</p>`,
    he: `<p>מנהלת המוצר מעבירה אליך תלונה: "האתר נתקע לי לפחות פעם ביום". אתה פותח את גרף ה-latency ורואה קו רגוע על 149 מילישניות, שטוח כל השבוע. אתה מחזיר צילום מסך וכותב: "אצלנו זה נראה בריא".</p>
<p>שניכם צודקים. הגרף מציג ממוצע, והממוצע מסתיר את ה-requests שלקחו חמש שניות.</p>
<p>בשיעור הזה נתקדם אל הגרף שהיה צריך לשלוח. נראה מה זה metric באמת, איזה מארבעת הסוגים לבחור, מה הן שאילתות ה-PromQL הבודדות שתשתמש בהן כל הזמן, ואיך label אחד שנראה תמים יכול להפיל את כל שרת ה-Prometheus.</p>`
  },
  analogy: {
    en: "A counter is your car's odometer: it only goes up, and the interesting number is how fast it's climbing (speed = rate). A gauge is the fuel needle: up and down, the current value matters. A histogram is a speed camera that sorts every passing car into buckets (<50, <90, <120 km/h) so you can say '99% of cars drove under 110'. Labels are the license plate details that let you split by make, color and city — and if you label by the driver's ID number, the camera's hard disk explodes.",
    he: "Counter זה מד הקילומטרים של האוטו: רק עולה, והמספר המעניין זה כמה מהר הוא מטפס (מהירות = rate). Gauge זה מחוג הדלק: עולה ויורד, מה שחשוב זה הערך הנוכחי. Histogram זו מצלמת מהירות שממיינת כל רכב לדליים (מתחת ל-50, ל-90, ל-120 קמ\"ש) כדי שתוכל להגיד '99% מהרכבים נסעו מתחת ל-110'. Labels הם הפרטים בלוחית הרישוי שמאפשרים לפצל לפי יצרן, צבע ועיר – ואם תעשה label לפי תעודת הזהות של הנהג, הדיסק של המצלמה מתפוצץ."
  },
  sections: [
    {
      h: { en: "What a metric really is", he: "מה זה metric באמת" },
      body: {
        en: `<p>Underneath every chart there is something very simple. One metric sample is just <code>(name, labels, timestamp, value)</code>. Every unique combination of a name and label values is its own <strong>time series</strong>:</p>
<pre>http_requests_total{service="checkout", method="POST", code="200"}  184223
http_requests_total{service="checkout", method="POST", code="500"}     312
http_requests_total{service="cart",     method="GET",  code="200"}  992011</pre>
<p>Those are three separate series, even though the first two share a name, because the <code>code</code> label differs. The labels are what makes the numbers useful: you can sum across all codes, filter by service or group by method, all from the same data.</p>
<p>Storage is cheap too. Prometheus keeps each series as a compressed stream of (timestamp, float64) pairs. Thanks to delta encoding in the style of Gorilla, a sample takes roughly 1-2 bytes on disk.</p>
<p>One convention will save you arguments later: names look like <code>&lt;namespace&gt;_&lt;what&gt;_&lt;unit&gt;</code>, in base units (seconds, bytes), and counters end with <code>_total</code>. So write <code>http_request_duration_seconds</code>, not <code>RequestLatencyMs</code>.</p>
<blockquote>💡 Real world: a metric is the cheapest signal you have. A counter incremented a billion times a day costs the same as one incremented once. It's one series, sampled every 15s.</blockquote>
<p>The three numbers above only ever grow. Not every metric behaves like that, and the type decides how you may read it.</p>`,
        he: `<p>מתחת לכל גרף יש משהו פשוט מאוד. דגימה אחת של metric היא בסך הכל <code>(name, labels, timestamp, value)</code>. כל צירוף ייחודי של שם וערכי labels הוא <strong>time series</strong> נפרד:</p>
<pre>http_requests_total{service="checkout", method="POST", code="200"}  184223
http_requests_total{service="checkout", method="POST", code="500"}     312
http_requests_total{service="cart",     method="GET",  code="200"}  992011</pre>
<p>אלה שלוש סדרות נפרדות, למרות שלשתי הראשונות יש אותו שם, כי ה-label <code>code</code> שונה. ה-labels הם מה שהופך את המספרים לשימושיים: אפשר לסכום על כל הקודים, לסנן לפי service או לקבץ לפי method, והכל מאותו מידע.</p>
<p>גם האחסון זול. Prometheus שומר כל סדרה כזרם דחוס של זוגות (timestamp, float64). בזכות delta encoding בסגנון Gorilla, דגימה תופסת בערך 1-2 בייט על הדיסק.</p>
<p>מוסכמה אחת תחסוך לך ויכוחים בהמשך: שמות נראים כמו <code>&lt;namespace&gt;_&lt;what&gt;_&lt;unit&gt;</code>, ביחידות בסיס (שניות, בייטים), ו-counters מסתיימים ב-<code>_total</code>. כלומר כותבים <code>http_request_duration_seconds</code>, ולא <code>RequestLatencyMs</code>.</p>
<blockquote>💡 מהשטח: metric הוא הסיגנל הכי זול שיש לך. Counter שמקודם מיליארד פעם ביום עולה בדיוק כמו counter שמקודם פעם אחת. זו סדרה אחת, שנדגמת כל 15 שניות.</blockquote>
<p>שלושת המספרים שלמעלה רק גדלים. לא כל metric מתנהג ככה, והסוג קובע איך מותר לקרוא אותו.</p>`
      }
    },
    {
      h: { en: "Four types: counter, gauge, histogram, summary", he: "ארבעה סוגים: counter, gauge, histogram, summary" },
      body: {
        en: `<p>Before you add a metric, ask one question: what does the number do over time? The answer picks the type, and the type picks the function you query it with.</p>
<table>
<tr><th>Type</th><th>Behaviour</th><th>Examples</th><th>Query with</th></tr>
<tr><td>Counter</td><td>Only goes up (resets to 0 on restart)</td><td>requests, errors, bytes sent</td><td><code>rate()</code>, <code>increase()</code></td></tr>
<tr><td>Gauge</td><td>Goes up and down</td><td>memory in use, queue depth, temperature</td><td>raw value, <code>avg_over_time()</code></td></tr>
<tr><td>Histogram</td><td>Counts observations into cumulative buckets (<code>le</code> = less-or-equal)</td><td>request latency, response size</td><td><code>histogram_quantile()</code></td></tr>
<tr><td>Summary</td><td>Client computes quantiles itself</td><td>latency in legacy libs</td><td>read <code>{quantile="0.99"}</code></td></tr>
</table>
<p>The first two are easy. The histogram needs a closer look, because it is the type that will answer our product manager.</p>
<p>A histogram exposes <code>_bucket{le="0.1"}</code>, <code>_bucket{le="0.5"}</code> and so on, plus <code>_sum</code> and <code>_count</code>. Each bucket is a plain counter that says "how many requests took this long or less". And because they are plain counters, you can <strong>sum them across 50 pods</strong> and only then compute one p99 for the whole fleet.</p>
<p>A summary can't do that. Each pod has already computed its own quantile, and averaging ten pods' p99 values is mathematically meaningless.</p>
<blockquote>⚠️ Production tip: prefer histograms over summaries. Pick buckets around your SLO. If the SLO is 300ms, have buckets at 0.1, 0.25, 0.3, 0.5 and 1. Percentiles are interpolated inside a bucket, so you are only as precise as the buckets around the value. Prometheus native histograms remove most of this pain.</blockquote>
<p>We have counters everywhere now, but a counter by itself says very little. We need to turn it into a speed.</p>`,
        he: `<p>לפני שאתה מוסיף metric, שאל שאלה אחת: מה המספר עושה לאורך זמן? התשובה בוחרת את הסוג, והסוג בוחר את הפונקציה שבה שואלים עליו.</p>
<table>
<tr><th>סוג</th><th>התנהגות</th><th>דוגמאות</th><th>שואלים עם</th></tr>
<tr><td>Counter</td><td>רק עולה (מתאפס ל-0 בריסטארט)</td><td>requests, errors, bytes sent</td><td><code>rate()</code>, <code>increase()</code></td></tr>
<tr><td>Gauge</td><td>עולה ויורד</td><td>זיכרון בשימוש, עומק תור, טמפרטורה</td><td>ערך גולמי, <code>avg_over_time()</code></td></tr>
<tr><td>Histogram</td><td>סופר תצפיות לדליים מצטברים (<code>le</code> = קטן-או-שווה)</td><td>latency של requests, גודל response</td><td><code>histogram_quantile()</code></td></tr>
<tr><td>Summary</td><td>הקליינט מחשב quantiles בעצמו</td><td>latency בספריות ישנות</td><td>קוראים <code>{quantile="0.99"}</code></td></tr>
</table>
<p>השניים הראשונים פשוטים. על histogram צריך להתעכב, כי זה הסוג שייתן תשובה למנהלת המוצר שלנו.</p>
<p>Histogram חושף <code>_bucket{le="0.1"}</code>, <code>_bucket{le="0.5"}</code> וכן הלאה, ועוד <code>_sum</code> ו-<code>_count</code>. כל bucket הוא counter רגיל שאומר "כמה requests לקחו עד הזמן הזה". ובגלל שאלה counters רגילים, אפשר <strong>לסכום אותם על 50 Pod-ים</strong> ורק אז לחשב p99 אחד לכל הצי.</p>
<p>עם summary זה לא עובד. כל Pod כבר חישב quantile משלו, וממוצע של ה-p99 של עשרה Pod-ים הוא חסר משמעות מתמטית.</p>
<blockquote>⚠️ טיפ לפרודקשן: תעדיף histograms על summaries. תבחר buckets סביב ה-SLO. אם ה-SLO הוא 300ms, שיהיו buckets ב-0.1, 0.25, 0.3, 0.5 ו-1. האחוזונים מחושבים באינטרפולציה בתוך ה-bucket, אז הדיוק שלך הוא כמו צפיפות ה-buckets סביב הערך. Native histograms של Prometheus פותרים את רוב הכאב הזה.</blockquote>
<p>עכשיו יש לנו counters בכל מקום, אבל counter לבדו כמעט לא אומר כלום. צריך להפוך אותו למהירות.</p>`
      }
    },
    {
      h: { en: "From a growing number to requests per second", he: "ממספר שרק גדל ל-requests לשנייה" },
      body: {
        en: `<p>A raw counter such as <code>184223</code> is useless on a graph, because it depends on when the process started. What you want is the <strong>rate per second</strong> over a window of time. That is what <code>rate()</code> does, and it also handles the reset to zero when a pod restarts.</p>
<p>Here are the five queries you'll actually use. Look for the same shape in most of them: <code>rate()</code> on the inside, an aggregation around it.</p>
<pre># Requests per second, per service (5-minute window)
sum by (service) (rate(http_requests_total[5m]))

# Error ratio (0.0 - 1.0) for checkout
sum(rate(http_requests_total{service="checkout", code=~"5.."}[5m]))
  /
sum(rate(http_requests_total{service="checkout"}[5m]))

# p99 latency across all pods
histogram_quantile(0.99,
  sum by (le) (rate(http_request_duration_seconds_bucket{service="checkout"}[5m])))

# Total requests in the last 24h
sum(increase(http_requests_total[24h]))

# Pods using more than 90% of their memory limit
container_memory_working_set_bytes / on(pod, container)
  kube_pod_container_resource_limits{resource="memory"} &gt; 0.9</pre>
<p>The first gives requests per second for each service. The second divides failed requests by all requests, so 0.01 means 1% errors. The third is the p99 we need: add up the buckets of all pods, keep <code>le</code>, and only then compute the quantile. The last two count a whole day and find pods that are close to their memory limit.</p>
<p>The golden rule is <strong>rate first, then sum</strong>. <code>sum(rate(x[5m]))</code> is right. <code>rate(sum(x)[5m])</code> is not: PromQL doesn't accept a range on an expression, and if you force it with a subquery, you lose the detection of counter resets. Also keep the window at least 4x the scrape interval, so with a scrape every 15s use <code>[1m]</code> or more.</p>
<blockquote>💡 Real world: <code>irate()</code> uses only the last two samples. It's spiky and great for debugging "right now", and terrible for alerts. Alerts use <code>rate()</code>.</blockquote>`,
        he: `<p>Counter גולמי כמו <code>184223</code> חסר תועלת על גרף, כי הוא תלוי בשעה שבה התהליך עלה. מה שאתה רוצה הוא <strong>קצב לשנייה</strong> לאורך חלון זמן. זה מה ש-<code>rate()</code> עושה, והוא גם מטפל באיפוס לאפס כש-Pod עושה ריסטארט.</p>
<p>אלה חמש השאילתות שבאמת תשתמש בהן. חפש את אותה צורה ברובן: <code>rate()</code> בפנים, ואגרגציה מסביב.</p>
<pre># Requests per second, per service (5-minute window)
sum by (service) (rate(http_requests_total[5m]))

# Error ratio (0.0 - 1.0) for checkout
sum(rate(http_requests_total{service="checkout", code=~"5.."}[5m]))
  /
sum(rate(http_requests_total{service="checkout"}[5m]))

# p99 latency across all pods
histogram_quantile(0.99,
  sum by (le) (rate(http_request_duration_seconds_bucket{service="checkout"}[5m])))

# Total requests in the last 24h
sum(increase(http_requests_total[24h]))

# Pods using more than 90% of their memory limit
container_memory_working_set_bytes / on(pod, container)
  kube_pod_container_resource_limits{resource="memory"} &gt; 0.9</pre>
<p>הראשונה נותנת requests לשנייה לכל שירות. השנייה מחלקת את ה-requests שנכשלו בכל ה-requests, כך ש-0.01 אומר 1% שגיאות. השלישית היא ה-p99 שאנחנו צריכים: מחברים את ה-buckets של כל ה-Pod-ים, שומרים על <code>le</code>, ורק אז מחשבים quantile. שתי האחרונות סופרות יממה שלמה ומוצאות Pod-ים שקרובים ל-limit של הזיכרון.</p>
<p>כלל הזהב הוא <strong>קודם rate, אחר כך sum</strong>. הביטוי <code>sum(rate(x[5m]))</code> נכון. הביטוי <code>rate(sum(x)[5m])</code> לא: PromQL לא מקבל טווח זמן על ביטוי, ואם מכריחים אותו עם subquery, מאבדים את הזיהוי של איפוס counters. חוץ מזה, שמור על חלון של לפחות פי 4 מה-scrape interval. כשה-scrape הוא כל 15 שניות, המינימום הוא <code>[1m]</code>.</p>
<blockquote>💡 מהשטח: <code>irate()</code> משתמש רק בשתי הדגימות האחרונות. הוא קופצני ומעולה לדיבאג של "עכשיו", וגרוע ל-alerts. ב-alerts משתמשים ב-<code>rate()</code>.</blockquote>`
      }
    },
    {
      h: { en: "Why the average lied to you", he: "למה הממוצע שיקר לך" },
      body: {
        en: `<p>Now we can go back to that calm line. Take 100 requests: 98 take 50ms and 2 take 5 seconds. The <strong>average is 149ms</strong>, which looks healthy. The <strong>p99 is 5s</strong>, because 1 in 50 users is staring at a spinner. The average mixed the slow tail into a pleasant number, and the slow tail is exactly where users give up and leave.</p>
<p>Percentiles keep the tail visible. Three of them matter:</p>
<ul>
<li><strong>p50</strong> (the median) is the typical experience.</li>
<li><strong>p95 / p99</strong> is the "bad but common" experience. Your SLO usually lives here.</li>
<li><strong>p99.9 / max</strong> shows the outliers: GC pauses, cold caches, retries.</li>
</ul>
<p>You might think that 1% slow calls is a small problem. Try to guess before you read on: a page makes 100 backend calls in parallel, and each has a 1% chance of being slow. How many page loads hit at least one slow call? The answer is <code>1 - 0.99^100 ≈ 63%</code>. The p99 of your service became the normal experience of your users.</p>
<p>One more trap: <strong>you can't average percentiles</strong>. The average of the p99 of pod A and the p99 of pod B is not the p99 of the service. Aggregate the histogram buckets first and compute the quantile afterwards, as in the query above.</p>
<blockquote>⚠️ Production tip: always graph p50, p95 and p99 together. A rising p99 with a flat p50 means "some requests" (one slow dependency, one bad node). Everything rising together means "the whole system" (saturation).</blockquote>`,
        he: `<p>עכשיו אפשר לחזור לקו הרגוע ההוא. קח 100 requests: 98 לוקחים 50ms ו-2 לוקחים 5 שניות. ה<strong>ממוצע הוא 149ms</strong>, וזה נראה בריא. ה-<strong>p99 הוא 5 שניות</strong>, כי משתמש אחד מכל 50 בוהה בספינר. הממוצע ערבב את הזנב האיטי לתוך מספר נעים, והזנב הזה הוא בדיוק המקום שבו משתמשים מתייאשים ועוזבים.</p>
<p>אחוזונים משאירים את הזנב גלוי. שלושה מהם חשובים:</p>
<ul>
<li><strong>p50</strong> (החציון) הוא החוויה הטיפוסית.</li>
<li><strong>p95 / p99</strong> הם החוויה ה"רעה אבל נפוצה". ה-SLO בדרך כלל יושב כאן.</li>
<li><strong>p99.9 / max</strong> מראים את החריגים: GC pauses, cache קר, retries.</li>
</ul>
<p>אולי נדמה לך ש-1% קריאות איטיות זו בעיה קטנה. נסה לנחש לפני שתמשיך לקרוא: דף עושה 100 קריאות backend במקביל, ולכל אחת יש סיכוי של 1% להיות איטית. כמה מטעינות הדף יפגשו לפחות קריאה איטית אחת? התשובה היא <code>1 - 0.99^100 ≈ 63%</code>. ה-p99 של השירות שלך הפך לחוויה הרגילה של המשתמשים.</p>
<p>ועוד מלכודת אחת: <strong>אי אפשר לעשות ממוצע לאחוזונים</strong>. ממוצע בין ה-p99 של Pod A לבין ה-p99 של Pod B הוא לא ה-p99 של השירות. קודם מאגרגים את ה-buckets של ה-histogram ורק אחר כך מחשבים quantile, כמו בשאילתה שלמעלה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תציג p50, p95 ו-p99 על אותו גרף. p99 שעולה כש-p50 שטוח אומר "חלק מה-requests" (dependency איטי אחד, node בעייתי אחד). אם הכל עולה ביחד, זו "כל המערכת" (saturation).</blockquote>`
      }
    },
    {
      h: { en: "The label that takes Prometheus down", he: "ה-label שמפיל את Prometheus" },
      body: {
        en: `<p>After a success like this, somebody always suggests: "Let's add the user ID as a label, and then we'll see exactly who is slow." It sounds reasonable. Let's do the math first.</p>
<p><strong>Cardinality</strong> is the number of unique time series, and it is the product of the label values. <code>5 endpoints × 4 methods × 6 status codes × 30 pods = 3,600 series</code> is fine. Now add <code>user_id</code> with 1M users, and you have <strong>3.6 billion</strong> potential series. Prometheus keeps active series in memory, a few KB each, so it runs out of memory and dies. On SaaS, where the price is often per custom metric or series, your bill grows another digit.</p>
<p>The dangerous labels are the ones without a limit on their values: <code>user_id</code>, <code>email</code>, <code>request_id</code>, <code>trace_id</code>, full URL paths (<code>/orders/98123</code>), raw error messages, timestamps. Labels from a small closed list are fine: <code>service</code>, the <code>route</code> template (<code>/orders/:id</code>), <code>method</code>, <code>status_class</code>, <code>region</code>, <code>version</code>.</p>
<p>If you suspect that it already happened to you, this query shows which metrics hold the most series:</p>
<pre># Find your top 10 metrics by series count
topk(10, count by (__name__) ({__name__=~".+"}))</pre>
<p>A metric that is far above the others in that list is your suspect. Look at its labels and find the one that has no limit.</p>
<blockquote>💡 Real world: detail per user belongs in logs and traces, because high cardinality is their job. Metrics are for aggregates. If you truly need analytics with high cardinality, use a tool built for it (Honeycomb, ClickHouse) rather than abusing Prometheus labels.</blockquote>`,
        he: `<p>אחרי הצלחה כזאת מישהו תמיד מציע: "בוא נוסיף את מזהה המשתמש כ-label, ואז נראה בדיוק למי איטי". זה נשמע הגיוני. בוא נעשה קודם את החשבון.</p>
<p><strong>Cardinality</strong> הוא מספר ה-time series הייחודיות, והוא המכפלה של ערכי ה-labels. <code>5 endpoints × 4 methods × 6 status codes × 30 pods = 3,600 series</code> זה בסדר גמור. עכשיו תוסיף <code>user_id</code> עם מיליון משתמשים, ויש לך <strong>3.6 מיליארד</strong> סדרות פוטנציאליות. Prometheus מחזיק את הסדרות הפעילות בזיכרון, כמה KB כל אחת, אז הוא חוטף OOM ונופל. ב-SaaS, שלרוב מתומחר לפי custom metric או series, החשבון מקבל עוד ספרה.</p>
<p>ה-labels המסוכנים הם אלה שאין גבול למספר הערכים שלהם: <code>user_id</code>, <code>email</code>, <code>request_id</code>, <code>trace_id</code>, נתיבי URL מלאים (<code>/orders/98123</code>), הודעות שגיאה גולמיות, timestamps. Labels מתוך רשימה קטנה וסגורה הם בסדר: <code>service</code>, תבנית ה-route (<code>/orders/:id</code>), <code>method</code>, <code>status_class</code>, <code>region</code>, <code>version</code>.</p>
<p>אם אתה חושד שזה כבר קרה אצלך, השאילתה הזאת מראה אילו metrics מחזיקים הכי הרבה סדרות:</p>
<pre># Find your top 10 metrics by series count
topk(10, count by (__name__) ({__name__=~".+"}))</pre>
<p>Metric שנמצא הרבה מעל האחרים ברשימה הוא החשוד שלך. הסתכל על ה-labels שלו ומצא את זה שאין לו גבול.</p>
<blockquote>💡 מהשטח: פירוט ברמת משתמש שייך ללוגים ול-traces, כי high cardinality זה התפקיד שלהם. Metrics הם לאגרגציות. אם באמת צריך אנליטיקה עם high cardinality, תשתמש בכלי שבנוי לזה (Honeycomb, ClickHouse) במקום להתעלל ב-labels של Prometheus.</blockquote>`
      }
    },
    {
      h: { en: "How the numbers get there: pull or push", he: "איך המספרים מגיעים לשם: pull או push" },
      body: {
        en: `<p>One question is still open: how do the numbers reach Prometheus? There are two answers, and they fail in different ways.</p>
<p><strong>Pull (Prometheus)</strong>: your app exposes <code>GET /metrics</code> as plain text. Prometheus finds the targets, for example Kubernetes pods through service discovery, and scrapes them every 15-30s. Here is a minimal config that scrapes every pod with the label <code>app=checkout</code>:</p>
<pre>scrape_configs:
  - job_name: checkout
    scrape_interval: 15s
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        regex: checkout
        action: keep</pre>
<p>Pull has a nice bonus. Prometheus creates a metric called <code>up</code> for every target, so you know at once when a target can't be scraped. "Is it down?" is answered for free.</p>
<p><strong>Push (StatsD, Datadog agent, OTLP, CloudWatch PutMetricData)</strong>: the app sends its metrics to a collector. This works through firewalls and NAT, and it fits short jobs and serverless, since a Lambda that lives 200ms can't wait to be scraped. Prometheus's answer for batch jobs is the Pushgateway. Use it only for jobs, never as a general push proxy.</p>
<blockquote>⚠️ Production tip: with pull you can detect absence (<code>up == 0</code>). With push, silence looks like "everything is fine". Add an <code>absent()</code> alert or a heartbeat metric for anything critical that pushes.</blockquote>
<p>Now you can send the product manager a better chart: p50, p95 and p99 together, computed from histogram buckets summed over all pods. If you remember three things, take these: rate before sum, percentiles instead of averages, and no label without a limit.</p>
<p>Next, decide <em>which</em> metrics every service should have in <a href="#/lesson/obs-golden-signals">Golden Signals, RED and USE</a>. To run Prometheus itself for real, continue to <a href="#/lesson/obs-prometheus-deep">Prometheus in Production</a>.</p>`,
        he: `<p>נשארה שאלה אחת פתוחה: איך המספרים מגיעים ל-Prometheus? יש שתי תשובות, וכל אחת מהן נכשלת בצורה אחרת.</p>
<p><strong>Pull (Prometheus)</strong>: האפליקציה חושפת <code>GET /metrics</code> בטקסט פשוט. Prometheus מוצא את ה-targets, למשל Pod-ים ב-Kubernetes דרך service discovery, ועושה להם scrape כל 15-30 שניות. זה קונפיג מינימלי שעושה scrape לכל Pod עם ה-label <code>app=checkout</code>:</p>
<pre>scrape_configs:
  - job_name: checkout
    scrape_interval: 15s
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      - source_labels: [__meta_kubernetes_pod_label_app]
        regex: checkout
        action: keep</pre>
<p>ל-pull יש בונוס נחמד. Prometheus יוצר לכל target מדד בשם <code>up</code>, אז אתה יודע מיד כשאי אפשר לעשות לו scrape. התשובה לשאלה "האם הוא למטה?" מגיעה בחינם.</p>
<p><strong>Push (StatsD, Datadog agent, OTLP, CloudWatch PutMetricData)</strong>: האפליקציה שולחת את ה-metrics ל-collector. זה עובד דרך firewalls ו-NAT, ומתאים ל-jobs קצרים ול-serverless, כי Lambda שחיה 200ms לא יכולה לחכות ל-scrape. הפתרון של Prometheus ל-batch jobs הוא Pushgateway. משתמשים בו רק ל-jobs, ואף פעם לא כ-proxy כללי ל-push.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-pull אפשר לזהות היעדר (<code>up == 0</code>). ב-push, שקט נראה כמו "הכל בסדר". תוסיף alert עם <code>absent()</code> או heartbeat metric לכל דבר קריטי שעושה push.</blockquote>
<p>עכשיו אתה יכול לשלוח למנהלת המוצר גרף טוב יותר: p50, p95 ו-p99 ביחד, מחושבים מ-buckets של histogram שסוכמו על כל ה-Pod-ים. אם זוכרים שלושה דברים, שיהיו אלה: קודם rate ואז sum, אחוזונים במקום ממוצעים, ואף label בלי גבול.</p>
<p>השלב הבא הוא להחליט <em>אילו</em> metrics צריכים להיות לכל שירות, בשיעור על <a href="#/lesson/obs-golden-signals">Golden Signals, RED ו-USE</a>. וכדי להריץ את Prometheus עצמו ברצינות, המשך אל <a href="#/lesson/obs-prometheus-deep">Prometheus בפרודקשן</a>.</p>`
      }
    }
  ],
  diagram: `Histogram buckets (cumulative)  for 100 requests:
  le=0.05  |##################################################  98
  le=0.1   |##################################################  98
  le=1     |##################################################  98
  le=5     |################################################### 100
  le=+Inf  |################################################### 100
  avg = 149ms (looks fine)        p99 = ~5s (users suffer)`,
  handsOn: [
    { cmd: "curl -s localhost:9090/metrics | grep -E '^# (HELP|TYPE)' | head -20", what: { en: "See metric types declared in the exposition format (counter, gauge, histogram, summary).", he: "רואים את סוגי ה-metrics שמוצהרים בפורמט החשיפה (counter, gauge, histogram, summary)." } },
    { cmd: "curl -s 'localhost:9090/api/v1/query' --data-urlencode 'query=sum by (code) (rate(prometheus_http_requests_total[5m]))'", what: { en: "Run a real rate() query through the HTTP API — the same API Grafana uses.", he: "מריצים שאילתת rate() אמיתית דרך ה-HTTP API – אותו API ש-Grafana משתמש בו." } },
    { cmd: "curl -s 'localhost:9090/api/v1/query' --data-urlencode 'query=histogram_quantile(0.99, sum by (le) (rate(prometheus_http_request_duration_seconds_bucket[5m])))'", what: { en: "Compute a p99 from histogram buckets on Prometheus's own HTTP handler.", he: "מחשבים p99 מתוך buckets של histogram על ה-HTTP handler של Prometheus עצמו." } },
    { cmd: "curl -s localhost:9090/api/v1/status/tsdb | head -c 1500", what: { en: "TSDB stats: number of series and the labels with the highest cardinality — your first stop when memory climbs.", he: "סטטיסטיקות TSDB: מספר הסדרות וה-labels עם ה-cardinality הכי גבוה – התחנה הראשונה כשהזיכרון מטפס." } }
  ],
  mnemonic: {
    en: "\"Counters Climb, Gauges Go both ways, Histograms Hold buckets.\" And for queries: \"Rate before you Sum, or your graph goes dumb.\" Never label by anything you'd find in a phone book.",
    he: "\"Counter רק מטפס, Gauge הולך לשני הכיוונים, Histogram מחזיק דליים.\" ולשאילתות: \"קודם rate ואז sum, אחרת הגרף מטומטם.\" לעולם אל תעשה label על משהו שהיית מוצא בספר טלפונים."
  },
  pitfalls: [
    { en: "Alerting on average latency. The average can stay flat while p99 goes from 300ms to 5s for 2% of users.", he: "לעשות alert על latency ממוצע. הממוצע יכול להישאר שטוח בזמן שה-p99 קופץ מ-300ms ל-5 שניות עבור 2% מהמשתמשים." },
    { en: "Putting user_id, request_id or raw URL paths in labels — cardinality explosion, Prometheus OOM, five-figure SaaS bill.", he: "לשים user_id, request_id או נתיבי URL גולמיים ב-labels – פיצוץ cardinality, OOM ל-Prometheus, וחשבון SaaS עם חמש ספרות." },
    { en: "Graphing a raw counter or doing rate(sum(...)) — you'll see sawtooth drops at every pod restart.", he: "להציג counter גולמי או לעשות rate(sum(...)) – תראה נפילות בצורת מסור בכל ריסטארט של פוד." },
    { en: "Averaging p99s across pods or regions. Aggregate buckets with sum by (le), then histogram_quantile.", he: "לעשות ממוצע ל-p99 בין פודים או אזורים. מאגרגים buckets עם sum by (le), ורק אז histogram_quantile." }
  ],
  interview: [
    {
      q: { en: "Why use a histogram rather than a summary for latency?", he: "למה להשתמש ב-histogram ולא ב-summary ל-latency?" },
      a: { en: "Histogram buckets are counters, so they can be aggregated across instances and the quantile computed server-side for any group (service, region). Summary quantiles are pre-computed per instance and can't be meaningfully combined. Trade-off: histogram quantiles are estimates interpolated within buckets, so buckets must be chosen around the SLO thresholds (or use native histograms).", he: "ה-buckets של histogram הם counters, אז אפשר לאגרג אותם בין instances ולחשב quantile בצד השרת לכל קבוצה (service, region). ה-quantiles של summary מחושבים מראש לכל instance ואי אפשר לשלב אותם בצורה משמעותית. ה-trade-off: quantiles של histogram הם הערכה עם אינטרפולציה בתוך ה-buckets, אז צריך לבחור buckets סביב ספי ה-SLO (או להשתמש ב-native histograms)." }
    },
    {
      q: { en: "Our Prometheus memory doubled overnight. What do you check?", he: "הזיכרון של Prometheus הוכפל בלילה. מה אתה בודק?" },
      a: { en: "Cardinality. Check /api/v1/status/tsdb or run topk(10, count by (__name__)({__name__=~\".+\"})) to find which metric and which label grew. Usual suspects: a new deploy added a label like user_id or an unbounded path, or pod churn (many short-lived pods each creating new series). Fix by dropping/relabeling the label with metric_relabel_configs and fixing the instrumentation.", he: "Cardinality. בודקים את /api/v1/status/tsdb או מריצים topk(10, count by (__name__)({__name__=~\".+\"})) כדי למצוא איזה metric ואיזה label גדלו. החשודים הרגילים: deploy חדש הוסיף label כמו user_id או path לא חסום, או churn של פודים (הרבה פודים קצרי חיים שכל אחד יוצר סדרות חדשות). מתקנים עם drop/relabel של ה-label דרך metric_relabel_configs ותיקון ה-instrumentation." }
    }
  ],
  quiz: [
    {
      q: { en: "98 requests take 50ms and 2 take 5s. What does the average (~149ms) hide?", he: "98 requests לוקחים 50ms ו-2 לוקחים 5 שניות. מה הממוצע (~149ms) מחביא?" },
      options: [
        { en: "Nothing — 149ms is an accurate summary", he: "כלום – 149ms זה סיכום מדויק" },
        { en: "That the p99 is about 5 seconds", he: "שה-p99 הוא בערך 5 שניות" },
        { en: "That the p50 is 5 seconds", he: "שה-p50 הוא 5 שניות" },
        { en: "That throughput dropped", he: "שה-throughput ירד" }
      ],
      answer: 1,
      explain: { en: "The average blends the slow tail into a healthy-looking number. The p99 shows that the slowest 1-2% wait 5s.", he: "הממוצע מערבב את הזנב האיטי למספר שנראה בריא. ה-p99 מראה שה-1-2% האיטיים מחכים 5 שניות." }
    },
    {
      q: { en: "Which PromQL correctly gives requests/sec across all pods?", he: "איזו שאילתת PromQL נותנת נכון requests לשנייה על כל הפודים?" },
      options: [
        { en: "rate(sum(http_requests_total)[5m])", he: "rate(sum(http_requests_total)[5m])" },
        { en: "sum(http_requests_total) / 300", he: "sum(http_requests_total) / 300" },
        { en: "sum(rate(http_requests_total[5m]))", he: "sum(rate(http_requests_total[5m]))" },
        { en: "avg(irate(http_requests_total[5m]))", he: "avg(irate(http_requests_total[5m]))" }
      ],
      answer: 2,
      explain: { en: "Rate each counter first (handling resets), then sum. rate(sum()) breaks reset detection; dividing the raw total gives lifetime totals; avg gives per-pod, not total.", he: "קודם rate לכל counter (כולל טיפול באיפוסים), ואז sum. rate(sum()) שובר זיהוי איפוסים; חלוקת הסכום הגולמי נותנת סך מאז העלייה; avg נותן ממוצע לפוד, לא סך הכל." }
    },
    {
      q: { en: "Which label is most likely to cause a cardinality explosion?", he: "איזה label הכי סביר שיגרום לפיצוץ cardinality?" },
      options: [
        { en: "status_code", he: "status_code" },
        { en: "region", he: "region" },
        { en: "route=\"/orders/:id\"", he: "route=\"/orders/:id\"" },
        { en: "session_id", he: "session_id" }
      ],
      answer: 3,
      explain: { en: "session_id is unbounded — every session creates new series. The others have a small, bounded set of values.", he: "session_id לא חסום – כל session יוצר סדרות חדשות. לאחרים יש קבוצה קטנה וחסומה של ערכים." }
    },
    {
      q: { en: "A nightly batch job runs 40 seconds. How should it report metrics to Prometheus?", he: "Batch job לילי רץ 40 שניות. איך הוא צריך לדווח metrics ל-Prometheus?" },
      options: [
        { en: "Push to a Pushgateway at the end of the run", he: "push ל-Pushgateway בסוף הריצה" },
        { en: "Expose /metrics and hope a scrape happens during the 40 seconds", he: "לחשוף /metrics ולקוות שיהיה scrape בתוך ה-40 שניות" },
        { en: "Write metrics to the application log only", he: "לכתוב את ה-metrics רק ללוג של האפליקציה" },
        { en: "Lower the global scrape interval to 1s", he: "להוריד את ה-scrape interval הגלובלי לשנייה אחת" }
      ],
      answer: 0,
      explain: { en: "Short-lived jobs may die before being scraped; Pushgateway holds their final metrics for Prometheus to scrape. A 1s global interval would multiply load for everything.", he: "Jobs קצרי חיים יכולים למות לפני שעושים להם scrape; Pushgateway מחזיק את ה-metrics הסופיים שלהם עד ש-Prometheus יבוא לקחת. Interval גלובלי של שנייה יכפיל את העומס על הכל." }
    }
  ],
  related: ["obs-golden-signals", "obs-traces", "obs-dashboards", "cpu", "memory"]
});

window.INFRA.lessons.push({
  id: "obs-logs",
  track: "observability",
  order: 3,
  icon: "📜",
  level: 2,
  minutes: 15,
  title: { en: "Logs That Actually Help at 3 AM", he: "לוגים שבאמת עוזרים ב-3 בלילה" },
  tldr: {
    en: "Log structured JSON with a request/trace ID on every line, at the right level, without secrets or PII — and budget for it, because logs are the most expensive pillar.",
    he: "כותבים לוגים כ-JSON מובנה, עם request/trace ID בכל שורה, ברמה הנכונה, בלי סודות ובלי PII – ומתקצבים את זה, כי לוגים הם העמוד הכי יקר."
  },
  intro: {
    en: `<p>A customer was charged twice. Support needs an answer within the hour, so you open the logs of the checkout service and search for the order number. You find a line: <em>Payment failed for user 8812</em>. Then the payments service, and there the order number doesn't appear at all. The fraud check writes in a different format, in a different time zone. An hour later you have six tabs open and still no story.</p>
<p>The logs were all there. They just weren't written for the person who has to read them.</p>
<p>By the end of this lesson you'll be able to write logs that answer in one query, know what must never enter them, follow a line from the app to the search screen, and estimate the bill before it arrives.</p>`,
    he: `<p>לקוח חויב פעמיים. התמיכה צריכה תשובה תוך שעה, אז אתה פותח את הלוגים של שירות ה-checkout ומחפש את מספר ההזמנה. מצאת שורה: <em>Payment failed for user 8812</em>. אתה עובר לשירות התשלומים, ושם מספר ההזמנה לא מופיע בכלל. בדיקת ההונאות כותבת בפורמט אחר ובאזור זמן אחר. אחרי שעה יש לך שישה טאבים פתוחים, ועדיין אין סיפור.</p>
<p>כל הלוגים היו שם. הם פשוט לא נכתבו בשביל מי שצריך לקרוא אותם.</p>
<p>בסוף השיעור תדע לכתוב לוגים שעונים בשאילתה אחת, תדע מה אסור שייכנס אליהם, תוכל לעקוב אחרי שורה מהאפליקציה ועד מסך החיפוש, ותעריך את החשבון לפני שהוא מגיע.</p>`
  },
  analogy: {
    en: "Logs are an airplane's black box. Free-text logs are a pilot mumbling into a tape recorder: technically everything is there, but good luck finding 'the moment the left engine overheated'. Structured logs are a flight data recorder: every entry has the same labeled fields (time, altitude, engine_temp, flight_id), so investigators can query 'all entries where engine_temp > 900 on flight LY001' in seconds.",
    he: "לוגים הם הקופסה השחורה של המטוס. לוגים בטקסט חופשי זה טייס שממלמל לטייפ: טכנית הכל שם, אבל בהצלחה למצוא 'את הרגע שהמנוע השמאלי התחמם'. לוגים מובנים זה flight data recorder: לכל רשומה יש אותם שדות מתויגים (זמן, גובה, engine_temp, flight_id), אז החוקרים יכולים לשאול 'כל הרשומות שבהן engine_temp מעל 900 בטיסה LY001' תוך שניות."
  },
  sections: [
    {
      h: { en: "The same event, written twice", he: "אותו אירוע, כתוב פעמיים" },
      body: {
        en: `<p>Let's start with the line itself. Here is one failed payment, written in the way most of us began:</p>
<pre>2026-11-12 09:14:03 ERROR Payment failed for user 8812 order A-981 after 842ms (stripe: card_declined)</pre>
<p>And here is the same event again, this time as structured JSON:</p>
<pre>{"ts":"2026-11-12T09:14:03.512Z","level":"error","service":"checkout","version":"2.3.1",
 "trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","request_id":"req-7f3a",
 "msg":"payment failed","user_id":"u_8812","order_id":"A-981",
 "provider":"stripe","error_code":"card_declined","latency_ms":842}</pre>
<p>The first is written for a person reading one line. The second is written for a machine searching through millions. With JSON you can ask "count errors by <code>error_code</code> for <code>provider=stripe</code> in the last hour" and you don't need a fragile regex to dig the values out of a sentence.</p>
<p>Notice one more detail. The <code>msg</code> is constant ("payment failed") and everything that varies sits in its own field. That is what makes it possible to group by message. This is what such questions look like in two common tools:</p>
<pre># Loki (LogQL)
{service="checkout"} | json | level="error" | latency_ms &gt; 500

# CloudWatch Logs Insights
fields @timestamp, error_code | filter level="error" | stats count() by error_code</pre>
<p>The first query finds slow errors of one service. The second counts errors for each code. Both work only because the fields have names.</p>
<blockquote>💡 Real world: use your language's structured logger (zap/zerolog in Go, structlog in Python, pino in Node, the Logback JSON encoder in Java) and log to <strong>stdout</strong>. In containers the platform collects stdout, so never write log files inside the container.</blockquote>`,
        he: `<p>נתחיל מהשורה עצמה. זה תשלום אחד שנכשל, כתוב כמו שרובנו התחלנו לכתוב:</p>
<pre>2026-11-12 09:14:03 ERROR Payment failed for user 8812 order A-981 after 842ms (stripe: card_declined)</pre>
<p>וזה אותו אירוע בדיוק, הפעם כ-JSON מובנה:</p>
<pre>{"ts":"2026-11-12T09:14:03.512Z","level":"error","service":"checkout","version":"2.3.1",
 "trace_id":"4bf92f3577b34da6a3ce929d0e0e4736","request_id":"req-7f3a",
 "msg":"payment failed","user_id":"u_8812","order_id":"A-981",
 "provider":"stripe","error_code":"card_declined","latency_ms":842}</pre>
<p>הראשון כתוב לבן אדם שקורא שורה אחת. השני כתוב למכונה שמחפשת בתוך מיליונים. עם JSON אפשר לשאול "ספור errors לפי <code>error_code</code> עבור <code>provider=stripe</code> בשעה האחרונה", בלי regex שביר שחופר את הערכים מתוך משפט.</p>
<p>שים לב לעוד פרט. ה-<code>msg</code> קבוע ("payment failed"), וכל מה שמשתנה יושב בשדה משלו. זה מה שמאפשר לקבץ לפי הודעה. ככה נראות שאלות כאלה בשני כלים נפוצים:</p>
<pre># Loki (LogQL)
{service="checkout"} | json | level="error" | latency_ms &gt; 500

# CloudWatch Logs Insights
fields @timestamp, error_code | filter level="error" | stats count() by error_code</pre>
<p>השאילתה הראשונה מוצאת errors איטיים של שירות אחד. השנייה סופרת errors לכל קוד. שתיהן עובדות רק כי לשדות יש שמות.</p>
<blockquote>💡 מהשטח: תשתמש ב-structured logger של השפה (zap/zerolog ב-Go, structlog בפייתון, pino ב-Node, Logback JSON encoder ב-Java) ותכתוב ל-<strong>stdout</strong>. בקונטיינרים הפלטפורמה אוספת את ה-stdout, אז אף פעם לא כותבים קבצי לוג בתוך הקונטיינר.</blockquote>`
      }
    },
    {
      h: { en: "What to write, and what must never be there", he: "מה לכתוב, ומה אסור שיהיה שם" },
      body: {
        en: `<p>Now that the line has fields, two decisions remain: how loud it should be, and what goes into it. The level is a promise to the reader about how much attention the line deserves.</p>
<table>
<tr><th>Level</th><th>Meaning</th><th>Example</th></tr>
<tr><td>ERROR</td><td>A request/operation failed and someone may need to act</td><td>payment provider returned 500 after 3 retries</td></tr>
<tr><td>WARN</td><td>Unexpected but handled; might become an error</td><td>retry 1/3, cache miss storm, deprecated API used</td></tr>
<tr><td>INFO</td><td>Business-relevant milestones</td><td>order placed, server started on :8080</td></tr>
<tr><td>DEBUG</td><td>Developer detail, off in prod by default</td><td>SQL text, parsed config, branch decisions</td></tr>
</table>
<p>Test your own code against the first row. If nobody would ever act on an ERROR, it isn't one.</p>
<p>As for the content, <strong>do log</strong> what you'd ask about in an investigation: request or trace ID, user or tenant ID (pseudonymous), the operation, its outcome, the duration, the error type with a stack trace, and the version.</p>
<p>And <strong>never log</strong> secrets: passwords, tokens, API keys, <code>Authorization</code> headers, session cookies, full credit card numbers (PCI-DSS!). Avoid raw PII as well, such as emails, phone numbers, ID numbers and addresses. Under GDPR a log line can be personal data, with obligations about how long you keep it and how you delete it.</p>
<blockquote>⚠️ Production tip: the classic leak is <code>logger.info("request", req)</code>, which dumps the whole request object including its headers. Use an allow-list of fields or a redaction middleware, and add a CI check (for example gitleaks-style regexes) on sample log output.</blockquote>
<p>A clean line is good, but our customer's story was spread over several services. How do we put it back together?</p>`,
        he: `<p>עכשיו, כשלשורה יש שדות, נשארו שתי החלטות: כמה חזק היא צועקת, ומה נכנס אליה. הרמה היא הבטחה לקורא לגבי כמה תשומת לב מגיעה לשורה.</p>
<table>
<tr><th>רמה</th><th>משמעות</th><th>דוגמה</th></tr>
<tr><td>ERROR</td><td>request/פעולה נכשלה ואולי מישהו צריך לפעול</td><td>ספק התשלומים החזיר 500 אחרי 3 retries</td></tr>
<tr><td>WARN</td><td>לא צפוי אבל טופל; עלול להפוך ל-error</td><td>retry 1/3, סערת cache misses, שימוש ב-API שהוצא משימוש</td></tr>
<tr><td>INFO</td><td>אבני דרך עסקיות</td><td>הזמנה בוצעה, השרת עלה על 8080</td></tr>
<tr><td>DEBUG</td><td>פרטים למפתחים, כבוי בפרודקשן כברירת מחדל</td><td>טקסט SQL, קונפיג אחרי parsing, החלטות branch</td></tr>
</table>
<p>בדוק את הקוד שלך מול השורה הראשונה. אם אף אחד לא היה עושה כלום בעקבות ה-ERROR הזה, הוא לא ERROR.</p>
<p>לגבי התוכן, <strong>כן כותבים</strong> את מה שהיית שואל עליו בחקירה: request ID או trace ID, מזהה משתמש או tenant (פסאודונימי), הפעולה, התוצאה, המשך, סוג השגיאה עם stack trace, והגרסה.</p>
<p><strong>אף פעם לא כותבים</strong> סודות: סיסמאות, טוקנים, API keys, headers של <code>Authorization</code>, session cookies, מספרי כרטיס אשראי מלאים (PCI-DSS!). כדאי להימנע גם מ-PII גולמי, כמו מיילים, טלפונים, תעודות זהות וכתובות. לפי GDPR שורת לוג יכולה להיות מידע אישי, עם חובות לגבי retention ומחיקה.</p>
<blockquote>⚠️ טיפ לפרודקשן: הדליפה הקלאסית היא <code>logger.info("request", req)</code>, שזורק החוצה את כל אובייקט ה-request כולל ה-headers. תשתמש ב-allow-list של שדות או ב-middleware של redaction, ותוסיף בדיקה ב-CI (למשל regexes בסגנון gitleaks) על דוגמת פלט של לוגים.</blockquote>
<p>שורה נקייה זה טוב, אבל הסיפור של הלקוח שלנו היה מפוזר בין כמה שירותים. איך מחברים אותו בחזרה?</p>`
      }
    },
    {
      h: { en: "One ID that ties the story together", he: "מזהה אחד שתופר את הסיפור" },
      body: {
        en: `<p>Follow one click of that customer: API gateway → checkout → payments → fraud check → database. That's five services writing logs, mixed with thousands of other requests. Without a shared ID you match timestamps by eye, which is how you ended up with six tabs.</p>
<p>The fix is simple to describe. Generate an ID at the edge (or reuse the one that arrived), pass it in a header to every downstream call, and put it in <strong>every</strong> log line. Today the standard is the W3C <code>traceparent</code> header. Its trace ID also serves as the correlation ID, so logs and traces join for free.</p>
<p>Then the whole investigation is one line:</p>
<pre># one query → the whole journey across services
{namespace="prod"} | json | trace_id="4bf92f3577b34da6a3ce929d0e0e4736"</pre>
<p>You get the lines of all the services, in order, for this one request.</p>
<p>The part that usually fails is not the header but the discipline. Put the ID in a context that belongs to the request (Go <code>context.Context</code>, Java MDC, Python <code>contextvars</code>, Node <code>AsyncLocalStorage</code>) and let the logger add it by itself. If a developer has to remember to pass it, 30% of the log lines won't have it.</p>
<blockquote>💡 Real world: return the request ID to the client in a response header (<code>X-Request-Id</code>) and show it on error pages. When support gets "it broke!" with an ID attached, debugging takes 2 minutes instead of 2 days.</blockquote>`,
        he: `<p>בוא נעקוב אחרי קליק אחד של הלקוח ההוא: API gateway ← checkout ← payments ← fraud-check ← DB. אלה חמישה שירותים שכותבים לוגים, מעורבבים עם אלפי requests אחרים. בלי ID משותף אתה מתאים timestamps בעיניים, וככה הגעת לשישה טאבים.</p>
<p>את הפתרון קל לתאר. מייצרים ID בכניסה (או משתמשים בזה שהגיע), מעבירים אותו ב-header לכל קריאה downstream, ושמים אותו ב<strong>כל</strong> שורת לוג. היום הסטנדרט הוא ה-header של W3C בשם <code>traceparent</code>. ה-trace ID שבתוכו משמש גם כ-correlation ID, אז לוגים ו-traces מתחברים בחינם.</p>
<p>אחרי זה כל החקירה היא שורה אחת:</p>
<pre># one query → the whole journey across services
{namespace="prod"} | json | trace_id="4bf92f3577b34da6a3ce929d0e0e4736"</pre>
<p>אתה מקבל את השורות של כל השירותים, לפי הסדר, עבור ה-request הזה בלבד.</p>
<p>מה שבדרך כלל נכשל הוא לא ה-header אלא המשמעת. שים את ה-ID ב-context ששייך ל-request (ב-Go <code>context.Context</code>, ב-Java MDC, בפייתון <code>contextvars</code>, ב-Node <code>AsyncLocalStorage</code>) ותן ללוגר להוסיף אותו לבד. אם מפתח צריך לזכור להעביר אותו ידנית, ל-30% משורות הלוג לא יהיה אותו.</p>
<blockquote>💡 מהשטח: תחזיר את ה-request ID ללקוח ב-header של התשובה (<code>X-Request-Id</code>) ותציג אותו בדפי שגיאה. כשהתמיכה מקבלת "זה נשבר!" עם ID מצורף, הדיבאג לוקח 2 דקות במקום יומיים.</blockquote>`
      }
    },
    {
      h: { en: "The road from stdout to the search screen", he: "הדרך מ-stdout ועד מסך החיפוש" },
      body: {
        en: `<p>You wrote the line to stdout. Somebody still has to carry it to the place where you search. There are five stops on the way, and it's worth knowing them, because each one can lose your logs.</p>
<ol>
<li><strong>Emit</strong>: the app writes JSON to stdout, and the container runtime saves it to <code>/var/log/containers/*.log</code> on the node.</li>
<li><strong>Agent</strong> (a DaemonSet, one per node): Fluent Bit, Vector, Grafana Alloy (it replaced Promtail, which reached end of life on March 2, 2026), OTel Collector or Datadog Agent. It tails the files, adds Kubernetes metadata (pod, namespace, labels) and buffers.</li>
<li><strong>Collector / aggregator</strong> (optional): Logstash, Vector, OTel Collector, or Kafka as a buffer. This is where you parse, redact PII, drop noise, sample and route, for example errors to hot storage and debug to S3.</li>
<li><strong>Storage</strong>: Elasticsearch/OpenSearch, CloudWatch Logs, Azure Log Analytics or Loki.</li>
<li><strong>Query</strong>: Kibana or OpenSearch Dashboards, Grafana (LogQL), Logs Insights, KQL.</li>
</ol>
<p>The storage stop holds the biggest trade-off. Elasticsearch and OpenSearch build a full-text inverted index over everything, so search is fast and the cost is high. Loki indexes only the labels and keeps the text as chunks in object storage. It is cheap, and slower when you look for a needle in a haystack.</p>
<blockquote>⚠️ Production tip: the agent must have a disk buffer and backpressure. When the backend is down for 20 minutes, an agent that keeps logs only in memory either drops them or gets OOMKilled, exactly during the incident when you need them most.</blockquote>`,
        he: `<p>כתבת את השורה ל-stdout. עכשיו מישהו צריך לסחוב אותה למקום שבו מחפשים. יש בדרך חמש תחנות, וכדאי להכיר אותן, כי בכל אחת מהן אפשר לאבד לוגים.</p>
<ol>
<li><strong>Emit</strong>: האפליקציה כותבת JSON ל-stdout, וה-container runtime שומר אותו ב-<code>/var/log/containers/*.log</code> על ה-node.</li>
<li><strong>Agent</strong> (כ-DaemonSet, אחד לכל node): Fluent Bit, Vector, Grafana Alloy (שהחליף את Promtail, שהגיע ל-end of life ב-2 במרץ 2026), OTel Collector או Datadog Agent. הוא עושה tail לקבצים, מוסיף metadata של Kubernetes (pod, namespace, labels) ועושה buffering.</li>
<li><strong>Collector / aggregator</strong> (אופציונלי): Logstash, Vector, OTel Collector, או Kafka כבאפר. כאן עושים parsing, מסירים PII, זורקים רעש, עושים sampling ומנתבים, למשל errors ל-hot storage ו-debug ל-S3.</li>
<li><strong>Storage</strong>: Elasticsearch/OpenSearch, CloudWatch Logs, Azure Log Analytics או Loki.</li>
<li><strong>Query</strong>: Kibana או OpenSearch Dashboards, Grafana (LogQL), Logs Insights, KQL.</li>
</ol>
<p>בתחנת ה-storage נמצא ה-trade-off הגדול. Elasticsearch ו-OpenSearch בונים אינדקס הפוך (full-text) על הכל, אז החיפוש מהיר והעלות גבוהה. Loki מאנדקס רק labels ושומר את הטקסט כ-chunks ב-object storage. הוא זול, ואיטי יותר כשמחפשים מחט בערימת שחת.</p>
<blockquote>⚠️ טיפ לפרודקשן: ל-agent חייב להיות buffer על דיסק ו-backpressure. כשה-backend למטה 20 דקות, agent שמחזיק לוגים רק בזיכרון או זורק אותם או חוטף OOMKill, בדיוק באמצע התקלה, כשהכי צריך אותם.</blockquote>`
      }
    },
    {
      h: { en: "Do the math before the bill does", he: "לעשות את החשבון לפני החשבונית" },
      body: {
        en: `<p>Everything so far makes logs more useful, and useful logs tend to multiply. So calculate: 200 pods × 10 lines/s × 500 bytes = <strong>1 MB/s ≈ 86 GB/day ≈ 2.6 TB/month</strong>. At ~$0.50/GB for ingestion (CloudWatch Logs list price) that's ~$1,300/month, <em>before</em> storage and queries. Indexing in the style of Datadog or Splunk can cost several times more.</p>
<p>There are four ways to bring it down. They are ordered by impact, so start from the top.</p>
<ul>
<li><strong>Don't emit noise.</strong> Access logs of health checks (<code>GET /healthz 200</code> every 5s × 200 pods) are about 3.5M useless lines a day. Loops that log every item and DEBUG in prod belong here too.</li>
<li><strong>Tiered retention.</strong> Keep 7-14 days hot and searchable, 90 days in cheap object storage, and an archive of 1+ year only for audit and compliance logs.</li>
<li><strong>Sampling.</strong> Keep 100% of errors and warnings, and 1-10% of the INFO logs of successful requests. Sample by trace ID, so that you keep <em>whole</em> requests and not random fragments.</li>
<li><strong>Metrics instead of logs.</strong> If all you ever do with a log line is <code>count()</code> it, it should be a counter.</li>
</ul>
<blockquote>💡 Real world: a common surprise is that a single chatty library (an HTTP client logging every retry at INFO) produces 40% of the total volume. Run a "top log patterns by volume" query once a month.</blockquote>
<p>Now replay the double charge. Support sends the ID from the error page, you run one query on <code>trace_id</code>, and all five services tell their part in order, with an <code>error_code</code> you can count. Three habits made the difference: fields instead of sentences, one ID on every line, and nothing in the log that you'd be ashamed to leak.</p>
<p>From here you can see where that trace ID comes from in <a href="#/lesson/obs-traces">Distributed Tracing</a>, or build the road itself in <a href="#/lesson/obs-logging-pipeline">Logging Pipelines at Scale</a>.</p>`,
        he: `<p>כל מה שעשינו עד כאן הופך את הלוגים לשימושיים יותר, ולוגים שימושיים נוטים להתרבות. אז בוא נחשב: 200 Pod-ים × 10 שורות לשנייה × 500 בייט = <strong>1 MB/s ≈ 86 GB ליום ≈ 2.6 TB לחודש</strong>. במחיר של ~0.50$ ל-GB של ingestion (מחירון CloudWatch Logs) זה ~1,300$ לחודש, <em>לפני</em> אחסון ושאילתות. אינדוקס בסגנון Datadog או Splunk יכול לעלות פי כמה.</p>
<p>יש ארבע דרכים להוריד את זה. הן מסודרות לפי השפעה, אז התחל מלמעלה.</p>
<ul>
<li><strong>לא לייצר רעש.</strong> ה-access logs של health checks (<code>GET /healthz 200</code> כל 5 שניות × 200 Pod-ים) הם בערך 3.5 מיליון שורות מיותרות ביום. גם לולאות שכותבות לוג על כל פריט ו-DEBUG בפרודקשן שייכים לכאן.</li>
<li><strong>Retention בשכבות.</strong> שומרים 7-14 ימים hot וניתנים לחיפוש, 90 יום ב-object storage זול, וארכיון של שנה ומעלה רק ללוגים של audit ו-compliance.</li>
<li><strong>Sampling.</strong> שומרים 100% מה-errors וה-warnings, ו-1-10% מלוגי ה-INFO של requests מוצלחים. עושים sampling לפי trace ID, כדי לשמור requests <em>שלמים</em> ולא שברים אקראיים.</li>
<li><strong>Metrics במקום לוגים.</strong> אם כל מה שאתה עושה עם שורת לוג זה <code>count()</code>, היא צריכה להיות counter.</li>
</ul>
<blockquote>💡 מהשטח: הפתעה נפוצה היא שספרייה פטפטנית אחת (HTTP client שכותב לוג על כל retry ב-INFO) מייצרת 40% מכל הנפח. תריץ פעם בחודש שאילתת "top log patterns by volume".</blockquote>
<p>עכשיו נריץ מחדש את סיפור החיוב הכפול. התמיכה שולחת את ה-ID מדף השגיאה, אתה מריץ שאילתה אחת על <code>trace_id</code>, וחמשת השירותים מספרים את חלקם לפי הסדר, עם <code>error_code</code> שאפשר לספור. שלושה הרגלים עשו את ההבדל: שדות במקום משפטים, ID אחד בכל שורה, ושום דבר בלוג שהיית מתבייש שידלוף.</p>
<p>מכאן אפשר לראות מאיפה מגיע ה-trace ID הזה, בשיעור על <a href="#/lesson/obs-traces">distributed tracing</a>, או לבנות את הדרך עצמה בשיעור על <a href="#/lesson/obs-logging-pipeline">logging pipelines בסקייל</a>.</p>`
      }
    }
  ],
  diagram: `[app stdout JSON] -> /var/log/containers/*.log
        -> [agent: Fluent Bit / Vector / Alloy (DaemonSet, disk buffer)]
        -> [collector: parse, redact PII, sample, route]
        -> hot: Loki / OpenSearch (7-14d)  |  cold: S3 / Blob (90d+)
        -> query: Grafana (LogQL) / Kibana / Logs Insights / KQL`,
  handsOn: [
    { cmd: "kubectl logs deploy/checkout --since=10m | jq -c 'select(.level==\"error\") | {ts, msg, trace_id, error_code}'", what: { en: "Filter structured logs locally with jq — only works because they're JSON.", he: "מסננים לוגים מובנים מקומית עם jq – עובד רק כי הם JSON." } },
    { cmd: "kubectl logs deploy/checkout --since=1h | jq -r '.msg' | sort | uniq -c | sort -rn | head", what: { en: "Find your noisiest log messages — the first step of any log-cost diet.", he: "מוצאים את הודעות הלוג הכי רועשות – הצעד הראשון בכל דיאטת עלויות לוגים." } },
    { cmd: "curl -si -H 'X-Request-Id: test-123' http://localhost:8080/api/orders | grep -i request-id", what: { en: "Check your service echoes the request ID back — then grep your logs for 'test-123'.", he: "בודקים שהשירות מחזיר את ה-request ID – ואז מחפשים 'test-123' בלוגים." } }
  ],
  mnemonic: {
    en: "\"JSON, ID, no PII.\" Every log line: structured, correlated, clean. And for cost: \"If you only count it, make it a metric.\"",
    he: "\"JSON, ID, בלי PII.\" כל שורת לוג: מובנית, מקושרת, נקייה. ולעלויות: \"אם רק סופרים את זה – זה צריך להיות metric.\""
  },
  pitfalls: [
    { en: "Logging the whole request/response object — leaks Authorization headers, tokens and PII into a system with broad read access and long retention.", he: "ללוגג את כל אובייקט ה-request/response – מדליף headers של Authorization, טוקנים ו-PII למערכת שיש לה הרשאות קריאה רחבות ו-retention ארוך." },
    { en: "Putting variables inside the message string ('Payment failed for user 8812') — impossible to group or count by message.", he: "לשים משתנים בתוך ה-message ('Payment failed for user 8812') – אי אפשר לקבץ או לספור לפי הודעה." },
    { en: "Everything at ERROR. If 5,000 'errors' a minute are normal, nobody notices the one that matters.", he: "הכל ב-ERROR. אם 5,000 'שגיאות' בדקה זה נורמלי, אף אחד לא שם לב לזאת שחשובה." },
    { en: "Random per-line sampling — you keep the gateway log but drop the DB log of the same request. Sample per trace.", he: "Sampling אקראי לכל שורה – שומרים את הלוג של ה-gateway אבל זורקים את לוג ה-DB של אותו request. עושים sampling לפי trace." }
  ],
  interview: [
    {
      q: { en: "How would you reduce a $40k/month logging bill without losing debuggability?", he: "איך תוריד חשבון לוגים של 40 אלף דולר בחודש בלי לאבד יכולת דיבאג?" },
      a: { en: "Measure first: top patterns and services by volume. Then drop pure noise (health checks, debug), convert count-only logs to metrics, keep 100% errors but sample successful request logs per trace (1-10%), tier retention (hot 7-14d, cold object storage), and consider cheaper storage (Loki/object store) for high-volume low-value streams. Enforce it with collector-level rules so it doesn't regress.", he: "קודם מודדים: ה-patterns והשירותים הכי גדולים בנפח. אחר כך זורקים רעש טהור (health checks, debug), ממירים לוגים שרק סופרים ל-metrics, שומרים 100% errors אבל עושים sampling ללוגי requests מוצלחים לפי trace (1-10%), retention בשכבות (hot 7-14 יום, cold ב-object storage), ושוקלים אחסון זול יותר (Loki/object store) לזרמים עם הרבה נפח ומעט ערך. אוכפים את זה בחוקים ב-collector כדי שזה לא יחזור." }
    },
    {
      q: { en: "What's a correlation ID and how do you make sure it's everywhere?", he: "מה זה correlation ID ואיך מוודאים שהוא בכל מקום?" },
      a: { en: "A unique ID for one request, generated at the edge and propagated via headers (ideally W3C traceparent) to all downstream services and async messages. You guarantee coverage by storing it in request-scoped context and injecting it automatically through logging middleware/MDC and HTTP/queue client interceptors — never relying on developers to pass it manually.", he: "ID ייחודי ל-request אחד, שנוצר בכניסה ומועבר דרך headers (רצוי W3C traceparent) לכל השירותים downstream ולהודעות אסינכרוניות. מבטיחים כיסוי כששומרים אותו ב-context ברמת ה-request ומזריקים אותו אוטומטית דרך middleware של לוגים/MDC ו-interceptors של HTTP/queue clients – בלי להסתמך על כך שמפתחים יעבירו אותו ידנית." }
    }
  ],
  quiz: [
    {
      q: { en: "Which log line is best for production querying?", he: "איזו שורת לוג הכי טובה לשאילתות בפרודקשן?" },
      options: [
        { en: "ERROR: Payment failed for user 8812 after 842ms", he: "ERROR: Payment failed for user 8812 after 842ms" },
        { en: "{\"level\":\"error\",\"msg\":\"payment failed\",\"user_id\":\"u_8812\",\"latency_ms\":842,\"trace_id\":\"4bf9...\"}", he: "{\"level\":\"error\",\"msg\":\"payment failed\",\"user_id\":\"u_8812\",\"latency_ms\":842,\"trace_id\":\"4bf9...\"}" },
        { en: "{\"level\":\"error\",\"msg\":\"Payment failed for user 8812 after 842ms\"}", he: "{\"level\":\"error\",\"msg\":\"Payment failed for user 8812 after 842ms\"}" },
        { en: "{\"level\":\"error\",\"request\":{...full request with headers...}}", he: "{\"level\":\"error\",\"request\":{...full request with headers...}}" }
      ],
      answer: 1,
      explain: { en: "Constant message, variables as fields, and a trace_id. Option 3 is JSON but still buries data in the message; option 4 leaks headers.", he: "הודעה קבועה, משתנים כשדות, ו-trace_id. אופציה 3 היא JSON אבל עדיין קוברת מידע בתוך ההודעה; אופציה 4 מדליפה headers." }
    },
    {
      q: { en: "Your log agent keeps logs only in memory. The backend is down for 20 minutes. What happens?", he: "ה-log agent שלך מחזיק לוגים רק בזיכרון. ה-backend למטה 20 דקות. מה קורה?" },
      options: [
        { en: "Logs are dropped or the agent gets OOMKilled", he: "לוגים נזרקים או שה-agent חוטף OOMKill" },
        { en: "Kubernetes automatically re-sends them later", he: "Kubernetes שולח אותם מחדש אוטומטית אחר כך" },
        { en: "The app blocks until the backend is back", he: "האפליקציה נחסמת עד שה-backend חוזר" },
        { en: "Nothing — stdout is persisted forever on the node", he: "כלום – stdout נשמר לנצח על ה-node" }
      ],
      answer: 0,
      explain: { en: "Without a disk buffer the agent can't hold 20 minutes of logs. Node log files are rotated (often ~10MB per container), so they're not a long-term safety net either.", he: "בלי buffer על דיסק ה-agent לא יכול להחזיק 20 דקות של לוגים. קבצי הלוג על ה-node עוברים rotation (לרוב ~10MB לקונטיינר), אז גם הם לא רשת ביטחון לטווח ארוך." }
    },
    {
      q: { en: "You need to keep log costs down but still debug failures. Best sampling strategy?", he: "צריך להוריד עלויות לוגים אבל עדיין לדבג כשלים. מה אסטרטגיית ה-sampling הכי טובה?" },
      options: [
        { en: "Randomly keep 10% of all lines", he: "לשמור באקראי 10% מכל השורות" },
        { en: "Keep only ERROR lines, drop everything else forever", he: "לשמור רק שורות ERROR ולזרוק את כל השאר לתמיד" },
        { en: "Keep all errors/warnings, sample successful requests by trace ID", he: "לשמור את כל ה-errors/warnings, ולעשות sampling ל-requests מוצלחים לפי trace ID" },
        { en: "Lower retention to 1 day", he: "להוריד retention ליום אחד" }
      ],
      answer: 2,
      explain: { en: "Failures are rare and precious — keep them all. Sampling by trace ID keeps complete request stories instead of random fragments.", he: "כשלים נדירים ויקרים – שומרים את כולם. Sampling לפי trace ID שומר סיפורים שלמים של requests במקום שברים אקראיים." }
    }
  ],
  related: ["obs-traces", "obs-intro", "k8s-debugging", "rel-incident-management"]
});

window.INFRA.lessons.push({
  id: "obs-traces",
  track: "observability",
  order: 4,
  icon: "🧵",
  level: 3,
  minutes: 18,
  title: { en: "Distributed Tracing & OpenTelemetry", he: "Distributed Tracing ו-OpenTelemetry" },
  tldr: {
    en: "A trace is a tree of timed spans for one request across services, stitched together by a propagated traceparent header; OpenTelemetry is the vendor-neutral standard to produce and ship them.",
    he: "Trace הוא עץ של spans עם זמנים עבור request אחד בין שירותים, שנתפר ביחד בעזרת header של traceparent שמועבר הלאה; OpenTelemetry הוא הסטנדרט הניטרלי לייצר ולשלוח אותם."
  },
  intro: {
    en: `<p>Checkout takes 2.4 seconds, and there is a meeting about it. The payments team shows a chart: their service is fast. The cart team shows a chart: theirs is fast too. The gateway team shrugs, "We only pass requests on." Everybody has data, everybody is innocent, and the customer is still waiting.</p>
<p>What's missing is one picture that follows a single request through all of them and shows where the time went. That picture is a trace.</p>
<p>In this lesson you'll read one, learn how a small header keeps it in one piece across services, choose which traces to keep, and set up OpenTelemetry so your own services produce them.</p>`,
    he: `<p>ה-checkout לוקח 2.4 שניות, ויש על זה פגישה. צוות ה-payments מציג גרף: השירות שלהם מהיר. צוות ה-cart מציג גרף: גם שלהם מהיר. בצוות ה-gateway מושכים בכתפיים: "אנחנו רק מעבירים הלאה". לכולם יש נתונים, כולם חפים מפשע, והלקוח עדיין מחכה.</p>
<p>מה שחסר הוא תמונה אחת שעוקבת אחרי request בודד דרך כולם ומראה לאן הלך הזמן. התמונה הזאת נקראת trace.</p>
<p>בשיעור הזה תקרא trace אחד כזה, תבין איך header קטן שומר עליו שלם בין שירותים, תבחר אילו traces לשמור, ותגדיר OpenTelemetry כדי שגם השירותים שלך ייצרו אותם.</p>`
  },
  analogy: {
    en: "A trace is a parcel tracking page. The package (request) gets one tracking number (trace ID). Every warehouse it passes (service) adds a scan with arrival and departure times (span). When the parcel is 3 days late you don't call every warehouse — you open the tracking page and see it sat in the Ashdod hub for 2.5 days. The traceparent header is the barcode sticker: if one warehouse peels it off, the trail goes cold.",
    he: "Trace זה דף מעקב משלוח. החבילה (request) מקבלת מספר מעקב אחד (trace ID). כל מחסן שהיא עוברת בו (service) מוסיף סריקה עם זמן הגעה ויציאה (span). כשהחבילה מאחרת ב-3 ימים לא מתקשרים לכל מחסן – פותחים את דף המעקב ורואים שהיא ישבה במרכז הלוגיסטי באשדוד יומיים וחצי. ה-header של traceparent הוא מדבקת הברקוד: אם מחסן אחד מקלף אותה, השובל נעלם."
  },
  sections: [
    {
      h: { en: "A trace is a tree of small pieces of work", he: "Trace הוא עץ של יחידות עבודה קטנות" },
      body: {
        en: `<p>Start from the smallest part. A <strong>span</strong> is one unit of work: it has a name, a start time, a duration, a status, some attributes, and a parent. A <strong>trace</strong> is all the spans that share one trace ID, and together they form a tree. This is the root of ours:</p>
<pre>span: name="POST /checkout"  service=api-gateway
      trace_id=4bf92f3577b34da6a3ce929d0e0e4736  span_id=00f067aa0ba902b7  parent=none
      start=09:14:03.100  duration=2.41s  status=OK
      attributes: http.request.method=POST, http.route=/checkout,
                  http.response.status_code=200, user.tier=gold</pre>
<p>Read it as a sentence: "the API gateway handled <code>POST /checkout</code>, it took 2.41 seconds, and nobody called it before me" (<code>parent=none</code>).</p>
<p>Every span also has a kind: <code>SERVER</code> for handling an incoming request, <code>CLIENT</code> for an outgoing call, <code>PRODUCER</code>/<code>CONSUMER</code> for messaging, and <code>INTERNAL</code>. One call between services produces two spans, a client span in service A and a server span in service B. The gap between them is network and queueing time, which neither team sees in its own chart.</p>
<p>A span can carry two more things. <strong>Events</strong> are notes with a timestamp, such as "exception thrown" with a stack trace. <strong>Links</strong> point to other traces, for example when a consumer processes a batch of 100 messages from 100 different traces.</p>
<blockquote>💡 Real world: attributes are where high cardinality is welcome: <code>user.id</code>, <code>order.id</code>, <code>tenant</code>, <code>feature_flag.variant</code>. That's exactly what lets you answer "is it slow only for tenant X?".</blockquote>
<p>But how does service B know that its span belongs to the same tree?</p>`,
        he: `<p>נתחיל מהחלק הקטן ביותר. <strong>Span</strong> הוא יחידת עבודה אחת: יש לו שם, זמן התחלה, משך, סטטוס, attributes ו-parent. <strong>Trace</strong> הוא כל ה-spans שחולקים trace ID אחד, וביחד הם יוצרים עץ. זה השורש של העץ שלנו:</p>
<pre>span: name="POST /checkout"  service=api-gateway
      trace_id=4bf92f3577b34da6a3ce929d0e0e4736  span_id=00f067aa0ba902b7  parent=none
      start=09:14:03.100  duration=2.41s  status=OK
      attributes: http.request.method=POST, http.route=/checkout,
                  http.response.status_code=200, user.tier=gold</pre>
<p>קרא אותו כמו משפט: "ה-API gateway טיפל ב-<code>POST /checkout</code>, זה לקח 2.41 שניות, ואף אחד לא קרא לו לפניי" (<code>parent=none</code>).</p>
<p>לכל span יש גם סוג: <code>SERVER</code> לטיפול ב-request נכנס, <code>CLIENT</code> לקריאה יוצאת, <code>PRODUCER</code>/<code>CONSUMER</code> ל-messaging, ו-<code>INTERNAL</code>. קריאה אחת בין שירותים מייצרת שני spans: client span בשירות A ו-server span בשירות B. הפער ביניהם הוא זמן רשת והמתנה בתור, ואותו אף צוות לא רואה בגרף שלו.</p>
<p>Span יכול לשאת עוד שני דברים. <strong>Events</strong> הם הערות עם timestamp, כמו "exception thrown" עם stack trace. <strong>Links</strong> מצביעים ל-traces אחרים, למשל כש-consumer מעבד batch של 100 הודעות שהגיעו מ-100 traces שונים.</p>
<blockquote>💡 מהשטח: ב-attributes high cardinality זה דבר מבורך: <code>user.id</code>, <code>order.id</code>, <code>tenant</code>, <code>feature_flag.variant</code>. זה בדיוק מה שמאפשר לענות על "זה איטי רק ל-tenant X?".</blockquote>
<p>אבל איך שירות B יודע שה-span שלו שייך לאותו עץ?</p>`
      }
    },
    {
      h: { en: "The small header that holds it together", he: "ה-header הקטן שמחזיק הכל ביחד" },
      body: {
        en: `<p>The caller tells it. Tracing works only if every hop passes the context along, and the W3C Trace Context standard defines how. Look at the four parts of the first line:</p>
<pre>traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             |  |                                |                '- flags (01 = sampled)
             |  |                                '- parent span id (16 hex)
             |  '- trace id (32 hex, same for the whole request)
             '- version
tracestate: vendor-specific key=values (optional)
baggage: tenant=acme,region=eu   (W3C Baggage: app-level key/values)</pre>
<p>Service A receives this header and creates a child span. When it calls service B it sends a <em>new</em> <code>traceparent</code>, with the same trace ID and its own span ID as the parent. That is the whole trick. The auto-instrumentation of OpenTelemetry does it for you, for HTTP and gRPC clients and servers.</p>
<p>It breaks where the request stops being a simple call. With Kafka, SQS or RabbitMQ the context has to be injected into the message headers or attributes. Thread pools and callbacks have to carry it over to the other thread. And a proxy or a legacy service that drops headers it doesn't know cuts the trace into two orphans.</p>
<blockquote>⚠️ Production tip: if your traces look "short" (a gateway span with no children), propagation is broken somewhere. Check that every service uses the same propagator (W3C tracecontext, not a mix of B3 and W3C).</blockquote>`,
        he: `<p>מי שקורא לו מספר לו. Tracing עובד רק אם כל hop מעביר את ה-context הלאה, והסטנדרט W3C Trace Context מגדיר איך. הסתכל על ארבעת החלקים של השורה הראשונה:</p>
<pre>traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01
             |  |                                |                '- flags (01 = sampled)
             |  |                                '- parent span id (16 hex)
             |  '- trace id (32 hex, same for the whole request)
             '- version
tracestate: vendor-specific key=values (optional)
baggage: tenant=acme,region=eu   (W3C Baggage: app-level key/values)</pre>
<p>שירות A מקבל את ה-header הזה ויוצר child span. כשהוא קורא לשירות B הוא שולח <code>traceparent</code> <em>חדש</em>, עם אותו trace ID ועם ה-span ID שלו בתור parent. זה כל הטריק. ה-auto-instrumentation של OpenTelemetry עושה את זה בשבילך, ל-HTTP ול-gRPC, בצד הלקוח ובצד השרת.</p>
<p>זה נשבר במקומות שבהם ה-request מפסיק להיות קריאה פשוטה. עם Kafka, SQS או RabbitMQ צריך להזריק את ה-context ל-headers או ל-attributes של ההודעה. Thread pools ו-callbacks צריכים להעביר אותו ל-thread השני. ו-proxy או שירות legacy שזורק headers שהוא לא מכיר חותך את ה-trace לשני יתומים.</p>
<blockquote>⚠️ טיפ לפרודקשן: אם ה-traces שלך נראים "קצרים" (span של gateway בלי ילדים), ה-propagation שבור איפשהו. תבדוק שכל השירותים משתמשים באותו propagator (W3C tracecontext, לא ערבוב של B3 ו-W3C).</blockquote>`
      }
    },
    {
      h: { en: "Who is guilty? Reading the waterfall", he: "מי אשם? קוראים את ה-waterfall" },
      body: {
        en: `<p>Now let's bring the trace to that meeting. Each row is a span, the indentation shows who called whom, and the bar shows when it started and how long it took. Before you read the explanation, try to find where the 2.4 seconds went.</p>
<pre>POST /checkout (gateway)          |==========================================| 2410ms
  auth.verify (auth)               |==|                                         80ms
  GET /cart (cart)                    |====|                                    150ms
    redis GET cart:u_8812               |=|                                      4ms
  POST /charge (payments)                  |==============================|   1900ms
    SELECT coupons (postgres)              |===========================|      1750ms  &lt;-- !
    stripe.charge (HTTP)                                               |==|    140ms
  kafka.produce order.created                                              |  12ms</pre>
<p>Start with the <strong>critical path</strong>, the chain of spans that decides the total time. Here it is gateway → payments → the coupons query. Speeding up anything outside this chain changes almost nothing.</p>
<p>Next, separate <strong>self time from child time</strong>. Payments took 1900ms, but 1750ms of that is the SQL query below it. The payments service itself is innocent, and so its chart was honest.</p>
<p>Then look at what runs <strong>in sequence and what runs in parallel</strong>. Auth and cart run one after the other. If they don't depend on each other, running them in parallel saves 80ms.</p>
<p>Two more shapes are worth recognizing:</p>
<ul>
<li><strong>Gaps</strong>: empty space inside a parent with no child span. It means work without instrumentation, a GC pause, or waiting for a lock or a connection pool.</li>
<li><strong>The N+1 pattern</strong>: 200 tiny identical DB spans in a row. It's a loop that runs one query per item.</li>
</ul>
<blockquote>💡 Real world: the most common finding in traces isn't an exotic bug. It's an N+1 query, or a chain of sequential calls that could have been parallel. Traces make them impossible to miss.</blockquote>`,
        he: `<p>עכשיו נביא את ה-trace לפגישה ההיא. כל שורה היא span, ההזחה מראה מי קרא למי, והפס מראה מתי הוא התחיל וכמה זמן לקח. לפני שאתה קורא את ההסבר, נסה למצוא לאן הלכו 2.4 השניות.</p>
<pre>POST /checkout (gateway)          |==========================================| 2410ms
  auth.verify (auth)               |==|                                         80ms
  GET /cart (cart)                    |====|                                    150ms
    redis GET cart:u_8812               |=|                                      4ms
  POST /charge (payments)                  |==============================|   1900ms
    SELECT coupons (postgres)              |===========================|      1750ms  &lt;-- !
    stripe.charge (HTTP)                                               |==|    140ms
  kafka.produce order.created                                              |  12ms</pre>
<p>מתחילים מה-<strong>critical path</strong>, שרשרת ה-spans שקובעת את הזמן הכולל. כאן זה gateway ← payments ← שאילתת ה-coupons. להאיץ משהו מחוץ לשרשרת הזאת כמעט לא ישנה כלום.</p>
<p>אחר כך מפרידים בין <strong>self time ל-child time</strong>. ה-payments לקח 1900ms, אבל 1750ms מתוכם הם שאילתת ה-SQL שמתחתיו. שירות ה-payments עצמו חף מפשע, ולכן הגרף שלו היה כן.</p>
<p>אז בודקים מה רץ <strong>בטור ומה במקביל</strong>. ה-auth וה-cart רצים אחד אחרי השני. אם הם לא תלויים זה בזה, הרצה במקביל חוסכת 80ms.</p>
<p>יש עוד שתי צורות שכדאי לזהות:</p>
<ul>
<li><strong>חורים</strong>: רווח ריק בתוך parent בלי child span. זה אומר עבודה בלי instrumentation, GC pause, או המתנה ל-lock או ל-connection pool.</li>
<li><strong>תבנית N+1</strong>: 200 spans קטנים וזהים של DB ברצף. זו לולאה שמריצה שאילתה לכל פריט.</li>
</ul>
<blockquote>💡 מהשטח: הממצא הכי נפוץ ב-traces הוא לא באג אקזוטי. זו שאילתת N+1, או שרשרת קריאות סדרתית שיכלה להיות מקבילית. עם traces אי אפשר לפספס אותן.</blockquote>`
      }
    },
    {
      h: { en: "You can't keep them all: head and tail sampling", he: "אי אפשר לשמור הכל: head ו-tail sampling" },
      body: {
        en: `<p>One trace solved the argument, so why not keep every trace? Because of the volume. At 10,000 req/s with 30 spans each, that's 300k spans/s, and it's expensive. So we sample, and the interesting question is <em>when</em> we decide.</p>
<p><strong>Head sampling</strong> decides at the root, when the trace starts. For example, keep 5% by the ratio of trace IDs, and pass the decision on through the <code>01</code> flag so that all services agree. It's cheap and simple, and it's blind. It decides <em>before</em> anyone knows whether the request will fail or be slow, so 95% of your errors are thrown away.</p>
<p><strong>Tail sampling</strong> keeps everything for a short time and decides <em>after</em> the trace is complete. The OTel Collector does it, with a list of policies:</p>
<pre>processors:
  tail_sampling:
    decision_wait: 10s
    policies:
      - name: keep-errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: keep-slow
        type: latency
        latency: { threshold_ms: 2000 }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }</pre>
<p>This configuration waits 10 seconds for all the spans to arrive. It then keeps every trace with an error, every trace slower than 2000ms, and 5% of the rest, so you also know what normal looks like.</p>
<p>The price is in the collector. It has to hold all the spans of a trace in memory, and all the spans of one trace must reach the <em>same</em> collector instance. For that you use a load-balancing exporter keyed by trace ID.</p>
<blockquote>⚠️ Production tip: compute RED metrics from spans <em>before</em> sampling (for example with the spanmetrics connector). Otherwise your request rates and error rates will be off by 20x.</blockquote>`,
        he: `<p>Trace אחד סגר את הוויכוח, אז למה לא לשמור את כולם? בגלל הנפח. ב-10,000 requests לשנייה עם 30 spans לכל אחד, אלה 300 אלף spans לשנייה, וזה יקר. אז עושים sampling, והשאלה המעניינת היא <em>מתי</em> מחליטים.</p>
<p><strong>Head sampling</strong> מחליט ב-root, כשה-trace מתחיל. למשל שומרים 5% לפי יחס של trace ID, ומעבירים את ההחלטה הלאה דרך ה-flag <code>01</code> כדי שכל השירותים יסכימו. זה זול ופשוט, וזה עיוור. ההחלטה מתקבלת <em>לפני</em> שמישהו יודע אם ה-request ייכשל או יהיה איטי, אז 95% מה-errors שלך נזרקים לפח.</p>
<p><strong>Tail sampling</strong> שומר הכל לזמן קצר ומחליט <em>אחרי</em> שה-trace הסתיים. ה-OTel Collector עושה את זה, לפי רשימה של policies:</p>
<pre>processors:
  tail_sampling:
    decision_wait: 10s
    policies:
      - name: keep-errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: keep-slow
        type: latency
        latency: { threshold_ms: 2000 }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }</pre>
<p>הקונפיג הזה מחכה 10 שניות שכל ה-spans יגיעו. אחר כך הוא שומר כל trace עם error, כל trace שלקח יותר מ-2000ms, ו-5% מהשאר, כדי שתדע גם איך נראה מצב רגיל.</p>
<p>המחיר נמצא ב-collector. הוא צריך להחזיק בזיכרון את כל ה-spans של trace, וכל ה-spans של trace אחד חייבים להגיע ל<em>אותו</em> instance של collector. בשביל זה משתמשים ב-load-balancing exporter לפי trace ID.</p>
<blockquote>⚠️ טיפ לפרודקשן: תחשב RED metrics מתוך ה-spans <em>לפני</em> ה-sampling (למשל עם ה-spanmetrics connector). אחרת ה-request rate וה-error rate שלך יהיו מוטים פי 20.</blockquote>`
      }
    },
    {
      h: { en: "Getting your own services to speak OpenTelemetry", he: "ללמד את השירותים שלך לדבר OpenTelemetry" },
      body: {
        en: `<p>So far the spans appeared by themselves. In practice something has to create them, and today that is <strong>OpenTelemetry (OTel)</strong>, the CNCF standard for producing traces, metrics and logs independently of the backend. It has four parts:</p>
<ul>
<li><strong>API + SDK</strong>: libraries for each language. <strong>Auto-instrumentation</strong> (Java agent, Python <code>opentelemetry-instrument</code>, .NET, Node) patches HTTP servers and clients, DB drivers and Kafka clients, so you get traces with zero code changes. You add manual spans for the business logic.</li>
<li><strong>OTLP</strong>: the wire protocol. gRPC on port <strong>4317</strong>, HTTP/protobuf on port <strong>4318</strong>.</li>
<li><strong>Collector</strong>: a pipeline of <em>receivers → processors → exporters</em>, usually an agent per node plus a gateway tier. It batches, retries, redacts, does the tail sampling, and sends the result to Tempo, Jaeger, Datadog or whatever you use.</li>
<li><strong>Semantic conventions</strong>: standard attribute names (<code>http.request.method</code>, <code>db.system.name</code>, <code>service.name</code>), so dashboards work across languages and vendors.</li>
</ul>
<p>Most of the setup is a few environment variables. Here a checkout service sends its traces to a collector and keeps 10% of them:</p>
<pre>export OTEL_SERVICE_NAME=checkout
export OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4317
export OTEL_TRACES_SAMPLER=parentbased_traceidratio
export OTEL_TRACES_SAMPLER_ARG=0.1
export OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=prod,service.version=2.3.1</pre>
<p>The first line is the one people forget, and without it the service has no useful name in the UI. The last line tells you later which environment and which version a span came from.</p>
<blockquote>💡 Real world: the <code>parentbased_*</code> samplers respect the decision that came from upstream. Without them each service flips its own coin, and you get traces with random holes in them.</blockquote>`,
        he: `<p>עד עכשיו ה-spans הופיעו מעצמם. בפועל משהו צריך ליצור אותם, והיום זה <strong>OpenTelemetry (OTel)</strong>, הסטנדרט של CNCF לייצור traces, metrics ולוגים בלי תלות ב-backend. יש לו ארבעה חלקים:</p>
<ul>
<li><strong>API + SDK</strong>: ספריות לכל שפה. <strong>Auto-instrumentation</strong> (Java agent, בפייתון <code>opentelemetry-instrument</code>, .NET, Node) מתלבש בזמן ריצה על שרתים ולקוחות HTTP, דרייברים של DB ולקוחות Kafka, כך שמקבלים traces בלי לשנות שורת קוד. ללוגיקה העסקית מוסיפים spans ידניים.</li>
<li><strong>OTLP</strong>: פרוטוקול התקשורת. gRPC בפורט <strong>4317</strong>, HTTP/protobuf בפורט <strong>4318</strong>.</li>
<li><strong>Collector</strong>: pipeline של receivers ← processors ← exporters, בדרך כלל agent על כל node ועוד שכבת gateway. הוא עושה batching, retries, redaction ו-tail sampling, ושולח את התוצאה ל-Tempo, Jaeger, Datadog או מה שיש אצלך.</li>
<li><strong>Semantic conventions</strong>: שמות attributes סטנדרטיים (<code>http.request.method</code>, <code>db.system.name</code>, <code>service.name</code>), כדי שדשבורדים יעבדו בין שפות וספקים.</li>
</ul>
<p>רוב ההגדרה היא כמה משתני סביבה. כאן שירות checkout שולח את ה-traces שלו ל-collector ושומר 10% מהם:</p>
<pre>export OTEL_SERVICE_NAME=checkout
export OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4317
export OTEL_TRACES_SAMPLER=parentbased_traceidratio
export OTEL_TRACES_SAMPLER_ARG=0.1
export OTEL_RESOURCE_ATTRIBUTES=deployment.environment.name=prod,service.version=2.3.1</pre>
<p>את השורה הראשונה נוטים לשכוח, ובלעדיה אין לשירות שם שימושי ב-UI. השורה האחרונה תגיד לך אחר כך מאיזו סביבה ומאיזו גרסה הגיע כל span.</p>
<blockquote>💡 מהשטח: samplers מסוג <code>parentbased_*</code> מכבדים את ההחלטה שהגיעה מ-upstream. בלעדיהם כל שירות מטיל מטבע משלו, ומקבלים traces עם חורים אקראיים.</blockquote>`
      }
    },
    {
      h: { en: "From a spike on a graph to the exact request", he: "מקפיצה בגרף ישר ל-request המדויק" },
      body: {
        en: `<p>One problem is left. Your metrics say "p99 jumped to 4s at 02:47", and you have thousands of traces from that hour. Which one should you open?</p>
<p><strong>Exemplars</strong> answer that. When the SDK records a latency observation into a histogram bucket, it attaches a sample trace ID to that bucket. In the raw metric it sits at the end of the line, after the <code>#</code>:</p>
<pre>http_request_duration_seconds_bucket{le="5",route="/checkout"} 10442 # {trace_id="4bf92f3577b34da6a3ce929d0e0e4736"} 3.81 1731402423.1</pre>
<p>This line says: 10442 requests took 5 seconds or less, and here is one real example of 3.81 seconds, with its trace ID. In Grafana exemplars appear as dots on the latency graph. Click a dot inside the spike and you're in Tempo or Jaeger, looking at a real request from that exact minute.</p>
<p>For this to work you need three things: the OpenMetrics exposition format, Prometheus started with <code>--enable-feature=exemplar-storage</code> (or a backend that supports exemplars, like Mimir), and an SDK that records exemplars when a span is active. OTel does it by default for sampled spans.</p>
<blockquote>💡 Real world: the full loop is metrics → (exemplar) → trace → (trace_id) → logs, plus trace → (span metrics) → metrics. Grafana calls this "correlations", and Datadog does it automatically. Once you've used it, grepping logs by timestamp feels like the stone age.</blockquote>
<p>Think again about the meeting from the beginning. With a waterfall on the screen it lasts five minutes, because the coupons query is there for everyone to see, and the discussion moves from "who" to "which index". Keep three points from this lesson: one trace ID passed from hand to hand, a critical path that tells you where to look, and tail sampling when you can't afford to lose errors.</p>
<p>Next, connect it to your log lines in <a href="#/lesson/obs-logs">Logs That Actually Help at 3 AM</a>, or see which numbers to watch for every service in <a href="#/lesson/obs-golden-signals">Golden Signals, RED and USE</a>.</p>`,
        he: `<p>נשארה בעיה אחת. ה-metrics אומרים לך "ה-p99 קפץ ל-4 שניות ב-02:47", ויש לך אלפי traces מאותה שעה. איזה מהם לפתוח?</p>
<p>על זה עונים ה-<strong>Exemplars</strong>. כשה-SDK רושם תצפית latency לתוך bucket של histogram, הוא מצמיד ל-bucket הזה trace ID לדוגמה. ב-metric הגולמי זה מופיע בסוף השורה, אחרי ה-<code>#</code>:</p>
<pre>http_request_duration_seconds_bucket{le="5",route="/checkout"} 10442 # {trace_id="4bf92f3577b34da6a3ce929d0e0e4736"} 3.81 1731402423.1</pre>
<p>השורה הזאת אומרת: 10442 requests לקחו 5 שניות או פחות, והנה דוגמה אמיתית אחת של 3.81 שניות, עם ה-trace ID שלה. ב-Grafana ה-exemplars מופיעים כנקודות על גרף ה-latency. לוחצים על נקודה בתוך הקפיצה, ואתה כבר ב-Tempo או ב-Jaeger, מסתכל על request אמיתי מאותה דקה בדיוק.</p>
<p>כדי שזה יעבוד צריך שלושה דברים: פורמט חשיפה OpenMetrics, שרת Prometheus שעלה עם <code>--enable-feature=exemplar-storage</code> (או backend שתומך ב-exemplars, כמו Mimir), ו-SDK שרושם exemplars כשיש span פעיל. OTel עושה את זה כברירת מחדל ל-spans שנבחרו ב-sampling.</p>
<blockquote>💡 מהשטח: הלולאה המלאה היא metrics ← (exemplar) ← trace ← (trace_id) ← logs, ועוד trace ← (span metrics) ← metrics. ב-Grafana זה נקרא "correlations", ו-Datadog עושה את זה אוטומטית. אחרי שמשתמשים בזה פעם אחת, לחפש בלוגים לפי timestamp מרגיש כמו תקופת האבן.</blockquote>
<p>חזור רגע לפגישה מההתחלה. עם waterfall על המסך היא נמשכת חמש דקות, כי שאילתת ה-coupons מונחת לפני כולם, והדיון עובר מ"מי אשם" ל"איזה אינדקס חסר". קח מהשיעור הזה שלוש נקודות: trace ID אחד שעובר מיד ליד, critical path שאומר לך איפה להסתכל, ו-tail sampling כשאי אפשר להרשות לעצמך לאבד errors.</p>
<p>בהמשך אפשר לחבר את זה לשורות הלוג שלך, בשיעור על <a href="#/lesson/obs-logs">לוגים שבאמת עוזרים ב-3 בלילה</a>, או לראות על אילו מספרים להסתכל בכל שירות, בשיעור על <a href="#/lesson/obs-golden-signals">Golden Signals, RED ו-USE</a>.</p>`
      }
    }
  ],
  diagram: `[svc A + OTel SDK] --traceparent--> [svc B + OTel SDK] --kafka hdr--> [svc C]
        |  OTLP :4317                |                              |
        v                            v                              v
   [OTel Collector agent per node] -> [Collector gateway: tail_sampling, batch]
                                            -> Tempo / Jaeger / Datadog
                                            -> spanmetrics -> Prometheus (exemplars -> trace)`,
  handsOn: [
    { cmd: "docker run -d --name jaeger -p 16686:16686 -p 4317:4317 -p 4318:4318 jaegertracing/jaeger:latest", what: { en: "Run Jaeger with an OTLP receiver; UI at http://localhost:16686.", he: "מריצים Jaeger עם OTLP receiver; ה-UI ב-http://localhost:16686." } },
    { cmd: "pip install opentelemetry-distro opentelemetry-exporter-otlp && opentelemetry-bootstrap -a install", what: { en: "Install Python OTel auto-instrumentation for whatever libraries (Flask, requests, psycopg) you have installed.", he: "מתקינים auto-instrumentation של OTel לפייתון לכל הספריות שמותקנות אצלך (Flask, requests, psycopg)." } },
    { cmd: "OTEL_SERVICE_NAME=demo OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317 opentelemetry-instrument python app.py", what: { en: "Run your app with zero code changes, hit a few endpoints, then find the traces in Jaeger.", he: "מריצים את האפליקציה בלי לשנות קוד, שולחים כמה requests, ומוצאים את ה-traces ב-Jaeger." } },
    { cmd: "curl -H 'traceparent: 00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01' http://localhost:5000/", what: { en: "Inject your own trace context and search Jaeger for trace ID 4bf92f... — proof that propagation works.", he: "מזריקים trace context משלך ומחפשים ב-Jaeger את ה-trace ID 4bf92f... – הוכחה שה-propagation עובד." } }
  ],
  mnemonic: {
    en: "\"One trace, many spans, one barcode passed hand to hand.\" traceparent = Version-Trace-Parent-Flags: \"Very Tired Parcels Fly.\" Head decides blind; Tail decides with hindsight.",
    he: "\"Trace אחד, הרבה spans, ברקוד אחד שעובר מיד ליד.\" traceparent = Version-Trace-Parent-Flags. Head מחליט בעיניים עצומות; Tail מחליט בדיעבד."
  },
  pitfalls: [
    { en: "Broken propagation across queues or a header-stripping proxy — you get two orphan traces instead of one story.", he: "Propagation שבור דרך תורים או proxy שמוריד headers – מקבלים שני traces יתומים במקום סיפור אחד." },
    { en: "Head sampling at 1% and then wondering why you can never find the trace of the failed request.", he: "Head sampling של 1% ואז לתהות למה אף פעם לא מוצאים את ה-trace של ה-request שנכשל." },
    { en: "Computing request/error rates from sampled traces — numbers are off by the sampling factor. Derive metrics before sampling.", he: "לחשב request/error rates מתוך traces אחרי sampling – המספרים מוטים לפי יחס ה-sampling. מפיקים metrics לפני ה-sampling." },
    { en: "Inconsistent service.name values ('checkout', 'checkout-svc', 'Checkout') splitting one service into three in the UI.", he: "ערכי service.name לא עקביים ('checkout', 'checkout-svc', 'Checkout') שמפצלים שירות אחד לשלושה ב-UI." }
  ],
  interview: [
    {
      q: { en: "Head vs tail sampling — trade-offs?", he: "Head מול tail sampling – מה ה-trade-offs?" },
      a: { en: "Head sampling decides at trace start, propagates the decision, and is cheap and stateless — but can't prefer errors or slow requests since the outcome is unknown. Tail sampling decides after the trace completes, so you can keep 100% of errors and slow traces plus a baseline — but the collector must buffer full traces in memory and route all spans of a trace to the same instance, which adds cost and complexity. Many teams combine: light head sampling to cap volume, tail sampling for smart selection.", he: "Head sampling מחליט בתחילת ה-trace, מעביר את ההחלטה הלאה, זול ו-stateless – אבל לא יכול להעדיף errors או requests איטיים כי התוצאה עוד לא ידועה. Tail sampling מחליט אחרי שה-trace הסתיים, אז אפשר לשמור 100% מה-errors וה-traces האיטיים ועוד baseline – אבל ה-collector צריך להחזיק traces שלמים בזיכרון ולנתב את כל ה-spans של trace לאותו instance, מה שמוסיף עלות ומורכבות. הרבה צוותים משלבים: head sampling קל כדי להגביל נפח, ו-tail sampling לבחירה חכמה." }
    },
    {
      q: { en: "How does a trace survive a hop through Kafka?", he: "איך trace שורד מעבר דרך Kafka?" },
      a: { en: "The producer's instrumentation injects the trace context (traceparent) into the Kafka record headers and creates a PRODUCER span. The consumer extracts it and creates a CONSUMER span — either as a child or, for batch consumption, with span links to each message's context. OTel's Kafka instrumentations do this automatically; custom consumers must call the propagator's extract explicitly.", he: "ה-instrumentation של ה-producer מזריק את ה-trace context (traceparent) ל-headers של רשומת Kafka ויוצר PRODUCER span. ה-consumer מחלץ אותו ויוצר CONSUMER span – כ-child, או במקרה של צריכה ב-batch, עם span links ל-context של כל הודעה. ה-instrumentations של OTel ל-Kafka עושים את זה אוטומטית; consumers מותאמים אישית חייבים לקרוא ל-extract של ה-propagator במפורש." }
    }
  ],
  quiz: [
    {
      q: { en: "In 'traceparent: 00-4bf92f...4736-00f067aa0ba902b7-01', what is 00f067aa0ba902b7?", he: "ב-'traceparent: 00-4bf92f...4736-00f067aa0ba902b7-01', מה זה 00f067aa0ba902b7?" },
      options: [
        { en: "The trace ID", he: "ה-trace ID" },
        { en: "The sampling flag", he: "ה-flag של ה-sampling" },
        { en: "The parent span ID of the caller", he: "ה-span ID של ה-parent (מי שקרא)" },
        { en: "The tenant ID from baggage", he: "ה-tenant ID מתוך ה-baggage" }
      ],
      answer: 2,
      explain: { en: "Format is version-traceid(32 hex)-parentid(16 hex)-flags. The 16-hex field is the caller's span ID.", he: "הפורמט הוא version-traceid(32 hex)-parentid(16 hex)-flags. השדה של 16 תווי hex הוא ה-span ID של מי שקרא." }
    },
    {
      q: { en: "You want to keep every error trace but only 5% of successful ones. What do you need?", he: "רוצים לשמור כל trace של error אבל רק 5% מהמוצלחים. מה צריך?" },
      options: [
        { en: "Head sampling at 5%", he: "Head sampling של 5%" },
        { en: "Tail sampling in the Collector", he: "Tail sampling ב-Collector" },
        { en: "A higher OTLP batch size", he: "Batch size גדול יותר ב-OTLP" },
        { en: "Exemplars", he: "Exemplars" }
      ],
      answer: 1,
      explain: { en: "Only tail sampling sees the outcome (status, latency) before deciding. Head sampling at 5% would discard 95% of errors too.", he: "רק tail sampling רואה את התוצאה (סטטוס, latency) לפני שהוא מחליט. Head sampling של 5% יזרוק גם 95% מה-errors." }
    },
    {
      q: { en: "A waterfall shows payments=1900ms with a 1750ms SELECT child span. Where should you focus?", he: "ה-waterfall מראה payments=1900ms עם child span של SELECT שלוקח 1750ms. במה כדאי להתמקד?" },
      options: [
        { en: "The SQL query (indexes, plan, locks)", he: "שאילתת ה-SQL (אינדקסים, plan, locks)" },
        { en: "Payments service CPU", he: "ה-CPU של שירות ה-payments" },
        { en: "The gateway's timeout settings", he: "הגדרות ה-timeout של ה-gateway" },
        { en: "Network between gateway and payments", he: "הרשת בין ה-gateway ל-payments" }
      ],
      answer: 0,
      explain: { en: "Payments' self time is only ~150ms; the critical path runs through the query. Fix the query, not the service.", he: "ה-self time של payments הוא רק ~150ms; ה-critical path עובר דרך השאילתה. מתקנים את השאילתה, לא את השירות." }
    },
    {
      q: { en: "What lets you click a dot on a latency graph and land on a specific trace?", he: "מה מאפשר ללחוץ על נקודה בגרף latency ולנחות על trace ספציפי?" },
      options: [
        { en: "Baggage", he: "Baggage" },
        { en: "Span links", he: "Span links" },
        { en: "Log correlation IDs", he: "Correlation IDs בלוגים" },
        { en: "Exemplars", he: "Exemplars" }
      ],
      answer: 3,
      explain: { en: "Exemplars attach sample trace IDs to histogram buckets, so metric points link directly to traces.", he: "Exemplars מצמידים trace IDs לדוגמה ל-buckets של histogram, כך שנקודות ב-metric מקושרות ישירות ל-traces." }
    }
  ],
  related: ["obs-logs", "obs-metrics", "obs-intro"]
});

window.INFRA.lessons.push({
  id: "obs-golden-signals",
  track: "observability",
  order: 5,
  icon: "🥇",
  level: 2,
  minutes: 14,
  title: { en: "Golden Signals, RED & USE", he: "Golden Signals, RED ו-USE" },
  tldr: {
    en: "For any user-facing service watch Latency, Traffic, Errors and Saturation; use RED (Rate, Errors, Duration) for services and USE (Utilization, Saturation, Errors) for resources.",
    he: "לכל שירות שפונה למשתמשים עוקבים אחרי Latency, Traffic, Errors ו-Saturation; משתמשים ב-RED (Rate, Errors, Duration) לשירותים וב-USE (Utilization, Saturation, Errors) למשאבים."
  },
  intro: {
    en: `<p>You've been given a new service to look after, and nobody left you a dashboard. You open the metrics browser to build one, start typing, and it offers you 1,400 metric names. Threads, heap regions, file descriptors, something called <code>mce</code>. Which of them would tell you that a customer is having a bad day?</p>
<p>People have run into this wall before you, and they left three short checklists: golden signals, RED and USE. Each is only three or four words long.</p>
<p>In this lesson you'll see what every word measures, which checklist belongs to services and which to resources, and how to use them one after another to get from "users are hurting" to "this is what ran out".</p>`,
    he: `<p>קיבלת שירות חדש לטפל בו, ואף אחד לא השאיר לך דשבורד. אתה פותח את רשימת ה-metrics כדי לבנות אחד, מתחיל להקליד, ומקבל 1,400 שמות. Threads, אזורים ב-heap, file descriptors, משהו בשם <code>mce</code>. מי מהם יגיד לך שללקוח יש יום רע?</p>
<p>אנשים כבר נתקעו בקיר הזה לפניך, והם השאירו שלושה צ'קליסטים קצרים: golden signals, RED ו-USE. בכל אחד מהם יש רק שלוש או ארבע מילים.</p>
<p>בשיעור הזה תראה מה כל מילה מודדת, איזה צ'קליסט שייך לשירותים ואיזה למשאבים, ואיך משתמשים בהם אחד אחרי השני כדי להגיע מ"המשתמשים סובלים" ל"זה מה שנגמר".</p>`
  },
  analogy: {
    en: "Think of a restaurant. Latency: how long until food reaches the table. Traffic: how many customers walk in per hour. Errors: how many dishes are sent back. Saturation: how full the kitchen is — when every burner is on and orders pile up on the rail, latency is about to explode even though nothing has 'failed' yet. RED is the waiter's view (orders, complaints, wait time); USE is the chef's view of each burner and oven.",
    he: "תחשוב על מסעדה. Latency: כמה זמן עד שהאוכל מגיע לשולחן. Traffic: כמה לקוחות נכנסים בשעה. Errors: כמה מנות חוזרות למטבח. Saturation: כמה המטבח מלא – כשכל הלהבות דולקות וההזמנות נערמות על המסילה, ה-latency עומד להתפוצץ למרות שעוד כלום לא 'נכשל'. RED זו נקודת המבט של המלצר (הזמנות, תלונות, זמן המתנה); USE זו נקודת המבט של השף על כל להבה ותנור."
  },
  sections: [
    {
      h: { en: "Four numbers, if you can only have four", he: "ארבעה מספרים, אם מותר רק ארבעה" },
      body: {
        en: `<p>The first list comes from Google's SRE book. It says: if you can measure only four things about a system that users touch, measure these.</p>
<ul>
<li><strong>Latency</strong> is the time to serve a request, as percentiles (p50/p95/p99). Separate successful requests from failed ones. A 500 that returns in 2ms makes your latency look <em>better</em> while users suffer.</li>
<li><strong>Traffic</strong> is the demand: requests/s, messages/s, concurrent sessions, transactions/s. It gives context to everything else, because errors at 10 req/s are not the same as errors at 10k req/s.</li>
<li><strong>Errors</strong> are the rate of failed requests. Some are explicit (5xx), some implicit (a 200 with the wrong content), and some fail by policy (it succeeded, but took more than 1s, and your SLO calls that a failure).</li>
<li><strong>Saturation</strong> is how "full" the most limited resource is: CPU throttling, memory near its limit, use of a thread or connection pool, queue depth, disk I/O wait.</li>
</ul>
<p>The last one is the <em>leading</em> indicator. It rises before latency and errors do, so it's the only one of the four that can warn you in advance.</p>
<blockquote>💡 Real world: most incidents show up first in saturation (a pool at 100%, a growing queue), then in latency, and only at the end in errors. If you watch only errors, you're always the last to know.</blockquote>
<p>These four describe a whole system. When it's built from dozens of services, you want something even shorter for each of them.</p>`,
        he: `<p>הרשימה הראשונה מגיעה מספר ה-SRE של Google. היא אומרת: אם אפשר למדוד רק ארבעה דברים במערכת שמשתמשים נוגעים בה, תמדוד את אלה.</p>
<ul>
<li><strong>Latency</strong> הוא זמן הטיפול ב-request, באחוזונים (p50/p95/p99). מפרידים בין requests שהצליחו לכאלה שנכשלו. 500 שחוזר תוך 2ms גורם ל-latency להיראות <em>טוב יותר</em> בזמן שהמשתמשים סובלים.</li>
<li><strong>Traffic</strong> הוא הביקוש: requests לשנייה, הודעות לשנייה, sessions במקביל, טרנזקציות לשנייה. הוא נותן הקשר לכל השאר, כי errors ב-10 req/s זה לא כמו errors ב-10 אלף.</li>
<li><strong>Errors</strong> הם קצב ה-requests שנכשלו. חלקם מפורשים (5xx), חלקם מרומזים (200 עם תוכן שגוי), וחלקם נכשלים לפי מדיניות (הצליח, אבל לקח יותר משנייה, ולפי ה-SLO זה כשל).</li>
<li><strong>Saturation</strong> הוא כמה "מלא" המשאב הכי מוגבל: CPU throttling, זיכרון קרוב ל-limit, ניצולת של thread pool או connection pool, עומק תור, I/O wait בדיסק.</li>
</ul>
<p>האחרון הוא ה-indicator ה<em>מקדים</em>. הוא עולה לפני ש-latency ו-errors עולים, ולכן הוא היחיד מבין הארבעה שיכול להזהיר אותך מראש.</p>
<blockquote>💡 מהשטח: רוב התקלות מופיעות קודם ב-saturation (pool ב-100%, תור שגדל), אחר כך ב-latency, ורק בסוף ב-errors. מי שמסתכל רק על errors תמיד יודע אחרון.</blockquote>
<p>הארבעה האלה מתארים מערכת שלמה. כשהיא בנויה מעשרות שירותים, רוצים משהו קצר עוד יותר לכל אחד מהם.</p>`
      }
    },
    {
      h: { en: "RED: the same three panels for every service", he: "שיטת RED: אותם שלושה פאנלים לכל שירות" },
      body: {
        en: `<p><strong>RED</strong>, by Tom Wilkie, is the golden signals trimmed for microservices that answer requests: <strong>R</strong>ate, <strong>E</strong>rrors, <strong>D</strong>uration. The benefit is less in the three words than in the uniformity. Every service gets the same three panels, so any engineer can read the dashboard of any service, including one they've never seen.</p>
<p>Here are the three queries for a checkout service. Notice that they are the same <code>rate()</code> pattern each time, with a different question around it:</p>
<pre># Rate: requests per second per route
sum by (route) (rate(http_requests_total{service="checkout"}[5m]))

# Errors: fraction of 5xx
sum(rate(http_requests_total{service="checkout", code=~"5.."}[5m]))
  / sum(rate(http_requests_total{service="checkout"}[5m]))

# Duration: p99 per route
histogram_quantile(0.99, sum by (le, route)
  (rate(http_request_duration_seconds_bucket{service="checkout"}[5m])))</pre>
<p>The first tells you how much work arrives, for each route. The second gives a fraction, so 0.02 means that 2% of the requests fail. The third gives the p99 for each route, so one slow route can't hide behind the fast ones.</p>
<p>RED fits anything shaped like a request: HTTP, gRPC, and also a Kafka consumer. There, rate is messages processed per second, errors are messages that failed or went to the DLQ, and duration is the processing time of one message. For consumers add <strong>lag</strong>, which is their saturation.</p>
<blockquote>⚠️ Production tip: 4xx are usually the client's fault and shouldn't page you. But a sudden spike of 401/403 after a deploy is very much your fault. Track 4xx separately rather than ignoring them.</blockquote>
<p>RED tells you <em>which</em> service is slow. It doesn't tell you why.</p>`,
        he: `<p><strong>RED</strong>, של Tom Wilkie, הוא golden signals מצומצם ל-microservices שעונים על requests: <strong>R</strong>ate, <strong>E</strong>rrors, <strong>D</strong>uration. היתרון הוא פחות בשלוש המילים ויותר באחידות. כל שירות מקבל את אותם שלושה פאנלים, אז כל מהנדס יכול לקרוא את הדשבורד של כל שירות, גם של אחד שהוא רואה בפעם הראשונה.</p>
<p>אלה שלוש השאילתות לשירות checkout. שים לב שזו אותה תבנית <code>rate()</code> בכל פעם, עם שאלה אחרת מסביב:</p>
<pre># Rate: requests per second per route
sum by (route) (rate(http_requests_total{service="checkout"}[5m]))

# Errors: fraction of 5xx
sum(rate(http_requests_total{service="checkout", code=~"5.."}[5m]))
  / sum(rate(http_requests_total{service="checkout"}[5m]))

# Duration: p99 per route
histogram_quantile(0.99, sum by (le, route)
  (rate(http_request_duration_seconds_bucket{service="checkout"}[5m])))</pre>
<p>הראשונה אומרת כמה עבודה מגיעה, לכל route. השנייה נותנת יחס, כך ש-0.02 אומר ש-2% מה-requests נכשלים. השלישית נותנת p99 לכל route, כדי ש-route איטי אחד לא יתחבא מאחורי המהירים.</p>
<p>RED מתאים לכל דבר בצורת request: HTTP, gRPC, וגם Kafka consumer. שם rate הוא הודעות שעובדו לשנייה, errors הם הודעות שנכשלו או הלכו ל-DLQ, ו-duration הוא זמן העיבוד של הודעה אחת. ל-consumers מוסיפים <strong>lag</strong>, שהוא ה-saturation שלהם.</p>
<blockquote>⚠️ טיפ לפרודקשן: 4xx הם בדרך כלל אשמת הלקוח ולא צריכים להעיר אותך. אבל קפיצה פתאומית של 401/403 אחרי deploy היא בהחלט אשמתך. תעקוב אחרי 4xx בנפרד במקום להתעלם מהם.</blockquote>
<p>RED אומר לך <em>איזה</em> שירות איטי. הוא לא אומר למה.</p>`
      }
    },
    {
      h: { en: "USE: what ran out?", he: "שיטת USE: מה נגמר?" },
      body: {
        en: `<p>For the "why" you go one level down, to the resources behind the service. <strong>USE</strong>, by Brendan Gregg, asks three questions about every resource (CPU, memory, disk, network, connection pools): <strong>U</strong>tilization, how busy is it? <strong>S</strong>aturation, how much work is waiting that it can't serve yet? <strong>E</strong>rrors, is it failing?</p>
<p>The table is a checklist. Go over it row by row, and don't skip the last row, because a DB pool is a resource just like a disk:</p>
<table>
<tr><th>Resource</th><th>Utilization</th><th>Saturation</th><th>Errors</th></tr>
<tr><td>CPU</td><td><code>1 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))</code></td><td>run-queue / load per core, PSI, container throttling</td><td>rare (MCE)</td></tr>
<tr><td>Memory</td><td>working set / limit</td><td>swapping, major page faults, OOMKills</td><td>OOM events</td></tr>
<tr><td>Disk</td><td><code>rate(node_disk_io_time_seconds_total[5m])</code></td><td>I/O queue length, iowait</td><td>device errors</td></tr>
<tr><td>Network</td><td>bytes/s vs link speed</td><td>drops, retransmits</td><td>interface errors</td></tr>
<tr><td>DB pool</td><td>active / max connections</td><td>threads waiting for a connection</td><td>acquire timeouts</td></tr>
</table>
<p>The middle column is the one that people skip, and it deserves a real example. This query shows what part of the time a container was stopped by its CPU limit:</p>
<pre># Container CPU throttling ratio (saturation that "100% CPU" never shows)
sum by (pod) (rate(container_cpu_cfs_throttled_periods_total[5m]))
  / sum by (pod) (rate(container_cpu_cfs_periods_total[5m]))</pre>
<p>A result of 0.3 means that the container was held back in 30% of its periods. A CPU chart won't show you that.</p>
<blockquote>💡 Real world: utilization can lie. A pod at 40% average CPU can be throttled 30% of the time, because it bursts within 100ms CFS periods. Saturation metrics (throttling, PSI) catch what utilization averages smooth away.</blockquote>`,
        he: `<p>בשביל ה"למה" יורדים רמה אחת, אל המשאבים שמאחורי השירות. <strong>USE</strong>, של Brendan Gregg, שואל שלוש שאלות על כל משאב (CPU, זיכרון, דיסק, רשת, connection pools): <strong>U</strong>tilization, כמה הוא עסוק? <strong>S</strong>aturation, כמה עבודה ממתינה בתור ועוד לא קיבלה שירות? <strong>E</strong>rrors, האם הוא נכשל?</p>
<p>הטבלה היא צ'קליסט. עבור עליה שורה אחרי שורה, ואל תדלג על השורה האחרונה, כי DB pool הוא משאב בדיוק כמו דיסק:</p>
<table>
<tr><th>משאב</th><th>Utilization</th><th>Saturation</th><th>Errors</th></tr>
<tr><td>CPU</td><td><code>1 - avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))</code></td><td>run-queue / load לכל core, PSI, throttling של קונטיינרים</td><td>נדיר (MCE)</td></tr>
<tr><td>זיכרון</td><td>working set / limit</td><td>swap, major page faults, OOMKills</td><td>אירועי OOM</td></tr>
<tr><td>דיסק</td><td><code>rate(node_disk_io_time_seconds_total[5m])</code></td><td>אורך תור I/O, iowait</td><td>שגיאות התקן</td></tr>
<tr><td>רשת</td><td>bytes/s מול מהירות הקו</td><td>drops, retransmits</td><td>שגיאות interface</td></tr>
<tr><td>DB pool</td><td>חיבורים פעילים / מקסימום</td><td>threads שמחכים לחיבור</td><td>acquire timeouts</td></tr>
</table>
<p>העמודה האמצעית היא זו שמדלגים עליה, ומגיעה לה דוגמה אמיתית. השאילתה הזאת מראה בכמה מהזמן ה-CPU limit עצר את הקונטיינר:</p>
<pre># Container CPU throttling ratio (saturation that "100% CPU" never shows)
sum by (pod) (rate(container_cpu_cfs_throttled_periods_total[5m]))
  / sum by (pod) (rate(container_cpu_cfs_periods_total[5m]))</pre>
<p>תוצאה של 0.3 אומרת שהקונטיינר נעצר ב-30% מהתקופות שלו. גרף CPU לא יראה לך את זה.</p>
<blockquote>💡 מהשטח: utilization יכול לשקר. Pod עם 40% CPU בממוצע יכול להיות ב-throttling ב-30% מהזמן, כי הוא עושה bursts בתוך תקופות CFS של 100ms. מדדי saturation (throttling, PSI) תופסים את מה שהממוצעים של utilization מחליקים.</blockquote>`
      }
    },
    {
      h: { en: "Three questions, from the top down", he: "שלוש שאלות, מלמעלה למטה" },
      body: {
        en: `<p>You now have three lists, and the order in which you use them is what makes them useful. Go from the user inwards:</p>
<ol>
<li><strong>Golden signals / SLO</strong> at the edge (load balancer, API gateway): "are users hurting?" This is the level that pages people.</li>
<li><strong>RED per service</strong>: "which service is hurting, and on which route?"</li>
<li><strong>USE per resource</strong> behind that service: "why, what is exhausted?" CPU throttling, DB pool, disk, the rate limit of a dependency.</li>
</ol>
<p>Let's walk through one case. The p99 of <code>/checkout</code> jumps, and that's the golden level. RED shows that the duration of <code>payments</code> went up while its rate is flat, so this isn't a traffic spike. USE on payments shows the DB connection pool at 50/50 with 120 threads waiting, which is saturation. The root cause is a slow query that holds connections for longer. Three hops, five minutes.</p>
<blockquote>⚠️ Production tip: watch traffic and latency together. When latency rises with traffic, it's a capacity problem (scale). When latency rises and traffic is <em>flat</em>, something got slower (a deploy, a dependency, data growth), and scaling out may make it worse by adding more DB connections.</blockquote>
<p>So what do you do with 1,400 metric names? Ignore almost all of them. Start with three RED panels, add a USE row for the resources the service leans on, and put a user-facing signal at the top. The rest can wait until an investigation asks for it.</p>
<p>To arrange these panels on a screen, continue to <a href="#/lesson/obs-dashboards">Designing and Reading Dashboards</a>. To decide which of them may wake someone up, go to <a href="#/lesson/obs-alerting">Alerting Without Burning Out</a>.</p>`,
        he: `<p>יש לך עכשיו שלוש רשימות, ומה שהופך אותן לשימושיות הוא הסדר. הולכים מהמשתמש פנימה:</p>
<ol>
<li><strong>Golden signals / SLO</strong> בקצה (load balancer, API gateway): "המשתמשים סובלים?" זו הרמה שמעירה אנשים.</li>
<li><strong>RED לכל שירות</strong>: "איזה שירות סובל, ובאיזה route?"</li>
<li><strong>USE לכל משאב</strong> מאחורי השירות: "למה, מה נגמר?" CPU throttling, DB pool, דיסק, rate limit של dependency.</li>
</ol>
<p>בוא נעבור על מקרה אחד. ה-p99 של <code>/checkout</code> קופץ, וזו רמת ה-golden signals. RED מראה שה-duration של <code>payments</code> עלה וה-rate שלו שטוח, כלומר זו לא קפיצת traffic. USE על payments מראה שה-connection pool ל-DB עומד על 50/50, עם 120 threads שמחכים, וזו saturation. סיבת השורש היא שאילתה איטית שמחזיקה חיבורים יותר זמן. שלושה צעדים, חמש דקות.</p>
<blockquote>⚠️ טיפ לפרודקשן: תסתכל על traffic ו-latency ביחד. Latency שעולה יחד עם ה-traffic זו בעיית קיבולת (scale). Latency שעולה כשה-traffic <em>שטוח</em> אומר שמשהו נהיה איטי (deploy, dependency, גידול בדאטה), ו-scale out עלול רק להחמיר, כי הוא מוסיף עוד חיבורים ל-DB.</blockquote>
<p>אז מה עושים עם 1,400 שמות? מתעלמים כמעט מכולם. מתחילים בשלושה פאנלים של RED, מוסיפים שורת USE למשאבים שהשירות נשען עליהם, ושמים בראש סיגנל שהמשתמש מרגיש. כל השאר יכול לחכות עד שחקירה תבקש אותו.</p>
<p>כדי לסדר את הפאנלים האלה על מסך, המשך לשיעור על <a href="#/lesson/obs-dashboards">עיצוב וקריאה של דשבורדים</a>. וכדי להחליט מי מהם רשאי להעיר מישהו, עבור אל <a href="#/lesson/obs-alerting">alerting בלי לשרוף את הצוות</a>.</p>`
      }
    }
  ],
  diagram: `          USERS
            |
   [Golden signals @ edge: Latency, Traffic, Errors, Saturation]  <- pages
            |
   [RED per service: Rate, Errors, Duration]                       <- which service/route
            |
   [USE per resource: Utilization, Saturation, Errors]             <- why (CPU, pool, disk)`,
  handsOn: [
    { cmd: "docker run -d --name node-exporter -p 9100:9100 prom/node-exporter", what: { en: "Run node_exporter to get USE metrics for your machine (node_cpu_seconds_total, node_disk_*, node_pressure_*).", he: "מריצים node_exporter כדי לקבל מדדי USE למכונה (node_cpu_seconds_total, node_disk_*, node_pressure_*)." } },
    { cmd: "curl -s localhost:9100/metrics | grep -E '^node_(load1|pressure_cpu)'", what: { en: "See load average and PSI (pressure stall information) — direct saturation signals.", he: "רואים load average ו-PSI (pressure stall information) – סיגנלים ישירים של saturation." } },
    { cmd: "kubectl top pods -n prod --sort-by=cpu", what: { en: "Quick utilization view per pod; compare with throttling metrics to see where 'low CPU' still means saturated.", he: "מבט מהיר על utilization לכל פוד; משווים עם מדדי throttling כדי לראות איפה 'CPU נמוך' עדיין אומר saturation." } }
  ],
  mnemonic: {
    en: "Golden signals = \"LETS\" go: Latency, Errors, Traffic, Saturation. Services are RED (Rate, Errors, Duration); resources get USEd (Utilization, Saturation, Errors). RED for the waiter, USE for the kitchen.",
    he: "Golden signals = \"LETS\" go: Latency, Errors, Traffic, Saturation. שירותים הם RED (Rate, Errors, Duration); משאבים עושים בהם USE (Utilization, Saturation, Errors). RED למלצר, USE למטבח."
  },
  pitfalls: [
    { en: "Mixing failed and successful latency — fast errors make p99 look better during an outage.", he: "לערבב latency של הצלחות וכשלונות – errors מהירים גורמים ל-p99 להיראות טוב יותר באמצע תקלה." },
    { en: "Watching CPU utilization only. Throttling, pool exhaustion and queue depth are saturation signals that utilization hides.", he: "להסתכל רק על CPU utilization. Throttling, מיצוי pool ועומק תור הם סיגנלים של saturation ש-utilization מסתיר." },
    { en: "Reading error rate without traffic: 50% errors on 2 requests at 4 AM is not the same incident as 5% on 10k req/s.", he: "לקרוא error rate בלי traffic: 50% errors על 2 requests ב-4 לפנות בוקר זו לא אותה תקלה כמו 5% על 10 אלף req/s." }
  ],
  interview: [
    {
      q: { en: "What's the difference between RED and USE, and when do you use each?", he: "מה ההבדל בין RED ל-USE, ומתי משתמשים בכל אחת?" },
      a: { en: "RED (Rate, Errors, Duration) describes a request-driven service from the caller's perspective — what users experience. USE (Utilization, Saturation, Errors) describes a resource (CPU, disk, pool) — whether it's the bottleneck. Use RED to find which service is unhealthy, then USE on that service's resources to find why.", he: "RED (Rate, Errors, Duration) מתאר שירות מבוסס requests מנקודת המבט של מי שקורא לו – מה המשתמשים חווים. USE (Utilization, Saturation, Errors) מתאר משאב (CPU, דיסק, pool) – האם הוא צוואר הבקבוק. משתמשים ב-RED כדי למצוא איזה שירות לא בריא, ואז ב-USE על המשאבים של השירות הזה כדי להבין למה." }
    },
    {
      q: { en: "Why is saturation called a leading indicator?", he: "למה saturation נקרא indicator מקדים?" },
      a: { en: "Because queues fill before requests fail. When a pool, CPU or queue nears capacity, work starts waiting — latency rises first, and errors (timeouts) come later. Alerting or autoscaling on saturation buys time to act before users see errors.", he: "כי תורים מתמלאים לפני ש-requests נכשלים. כש-pool, CPU או תור מתקרבים לקיבולת, עבודה מתחילה לחכות – קודם עולה ה-latency, וה-errors (timeouts) מגיעים אחר כך. Alerting או autoscaling על saturation קונה זמן לפעול לפני שמשתמשים רואים errors." }
    }
  ],
  quiz: [
    {
      q: { en: "Which is NOT one of the four golden signals?", he: "מה מהבאים הוא לא אחד מארבעת ה-golden signals?" },
      options: [
        { en: "Saturation", he: "Saturation" },
        { en: "Traffic", he: "Traffic" },
        { en: "Availability", he: "Availability" },
        { en: "Latency", he: "Latency" }
      ],
      answer: 2,
      explain: { en: "The four are Latency, Traffic, Errors, Saturation. Availability is derived from errors (and usually expressed as an SLO).", he: "הארבעה הם Latency, Traffic, Errors, Saturation. Availability נגזר מה-errors (ובדרך כלל מבוטא כ-SLO)." }
    },
    {
      q: { en: "A pod shows 40% average CPU but p99 latency is bad. Which USE signal should you check?", he: "פוד מראה 40% CPU בממוצע אבל ה-p99 latency גרוע. איזה סיגנל USE לבדוק?" },
      options: [
        { en: "CPU throttling ratio (saturation)", he: "יחס CPU throttling (saturation)" },
        { en: "Disk utilization", he: "Disk utilization" },
        { en: "Network interface errors", he: "שגיאות interface ברשת" },
        { en: "Request rate", he: "Request rate" }
      ],
      answer: 0,
      explain: { en: "Bursty workloads hit the CFS quota within 100ms periods; average utilization hides it, throttling reveals it.", he: "עומסים עם bursts נתקעים ב-CFS quota בתוך תקופות של 100ms; ה-utilization הממוצע מסתיר את זה, ה-throttling חושף." }
    },
    {
      q: { en: "Latency rises while traffic is flat. Most likely?", he: "ה-latency עולה בזמן שה-traffic שטוח. מה הכי סביר?" },
      options: [
        { en: "Need to scale out — more traffic than capacity", he: "צריך scale out – יש יותר traffic מקיבולת" },
        { en: "The monitoring system is broken", he: "מערכת הניטור שבורה" },
        { en: "Users have a slower internet connection", he: "למשתמשים יש אינטרנט איטי יותר" },
        { en: "Something got slower: a deploy, a dependency, or data growth", he: "משהו נהיה איטי: deploy, dependency, או גידול בדאטה" }
      ],
      answer: 3,
      explain: { en: "Same demand, slower service = a change in the system, not in load. Scaling out may not help and can overload shared dependencies.", he: "אותו ביקוש, שירות איטי יותר = שינוי במערכת, לא בעומס. Scale out עלול לא לעזור ואפילו להעמיס dependencies משותפים." }
    }
  ],
  related: ["obs-metrics", "obs-alerting", "obs-dashboards", "cpu", "memory", "rel-sli-slo-sla"]
});

window.INFRA.lessons.push({
  id: "obs-alerting",
  track: "observability",
  order: 6,
  icon: "🚨",
  level: 3,
  minutes: 18,
  title: { en: "Alerting Without Burning Out", he: "Alerting בלי לשרוף את הצוות" },
  tldr: {
    en: "Page only on user-visible symptoms that need a human now (ideally SLO burn rate), route everything else to tickets, attach a runbook to every alert, and treat alert noise as a bug.",
    he: "מעירים רק על סימפטומים שהמשתמשים רואים ושדורשים בן אדם עכשיו (רצוי SLO burn rate), כל השאר הולך לטיקטים, לכל alert מצמידים runbook, ומתייחסים לרעש ב-alerts כמו לבאג."
  },
  intro: {
    en: `<p>Ask someone on an overloaded team to show you their phone after a week on call. Forty notifications: CPU above 80%, a pod restarted, disk at 75%, CPU again. They acknowledged most of them without opening a laptop, and by Thursday they stopped reading the text at all.</p>
<p>On Friday one of those messages was real. It looked like all the others, and it took a customer's phone call to notice that orders had stopped.</p>
<p>More alerts would not have helped this team. In this lesson you'll learn which alerts deserve to wake a person, how to write one that measures the damage to users, how Alertmanager turns a storm into a single message, and what keeps the people behind the phone healthy.</p>`,
    he: `<p>בקש ממישהו בצוות עמוס להראות לך את הטלפון אחרי שבוע של on-call. ארבעים התראות: CPU מעל 80%, Pod עשה ריסטארט, דיסק ב-75%, שוב CPU. את רובן הוא אישר בלי לפתוח מחשב, ומיום חמישי הוא כבר הפסיק לקרוא את הטקסט.</p>
<p>ביום שישי אחת ההודעות האלה הייתה אמיתית. היא נראתה כמו כל האחרות, ורק טלפון מלקוח גילה שההזמנות נעצרו.</p>
<p>עוד alerts לא היו עוזרים לצוות הזה. בשיעור הזה תלמד אילו alerts מצדיקים להעיר בן אדם, איך כותבים אחד שמודד את הפגיעה במשתמשים, איך Alertmanager הופך סערה להודעה אחת, ומה שומר על האנשים שמאחורי הטלפון.</p>`
  },
  analogy: {
    en: "A good alert is a smoke detector: it goes off when there's actual smoke in the room, not when the oven is warm. A bad alerting setup is a car alarm in a parking lot — it goes off so often that everyone ignores it, including on the day someone actually steals the car. And a page without a runbook is a fire alarm in a building with no exit signs.",
    he: "Alert טוב הוא גלאי עשן: הוא מצפצף כשיש עשן אמיתי בחדר, לא כשהתנור חם. מערך alerting גרוע הוא אזעקת רכב בחניון – היא מצפצפת כל כך הרבה שכולם מתעלמים, כולל ביום שבאמת גונבים את האוטו. ו-page בלי runbook זו אזעקת אש בבניין בלי שלטי יציאה."
  },
  sections: [
    {
      h: { en: "Alert on the pain, not on the suspect", he: "התראה על הכאב, לא על החשוד" },
      body: {
        en: `<p>Look at what woke that team. "CPU > 80%", "pod restarted", "disk 75%", "replica lag > 5s": all of these are <strong>causes</strong>, things that might hurt someone. Alerts on causes fire constantly while users are fine, and they stay silent when something breaks in a way that nobody predicted.</p>
<p>A <strong>symptom</strong> is what the user feels. "The checkout error rate is eating the error budget", "p99 of /search > 1s for 10 minutes", "no orders processed in 15 minutes". Alerts like these fire when <em>users</em> are hurting, whatever the cause is, including causes you never imagined. The third one would have saved that Friday.</p>
<p>Causes still matter. They belong on <strong>dashboard panels and in tickets</strong>, and they are your path of investigation after a symptom fires.</p>
<p>A few causes do deserve an alert of their own, because they predict an outage long before anyone feels it: the disk will be full in 4 hours (<code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600) &lt; 0</code>), a TLS certificate expires in 14 days, the backups failed.</p>
<blockquote>💡 Real world: teams that delete most of their cause-based pages and replace them with SLO alerts typically see <em>fewer</em> pages and <em>faster</em> detection of real incidents. Noise doesn't make you safer. It makes you slower.</blockquote>`,
        he: `<p>הסתכל על מה שהעיר את הצוות ההוא. "CPU מעל 80%", "Pod עשה ריסטארט", "דיסק ב-75%", "replica lag מעל 5 שניות": כל אלה <strong>סיבות</strong>, דברים שאולי יפגעו במישהו. Alerts על סיבות קופצים כל הזמן כשלמשתמשים הכל בסדר, ושותקים כשמשהו נשבר בדרך שאף אחד לא צפה.</p>
<p><strong>סימפטום</strong> הוא מה שהמשתמש מרגיש. "ה-error rate של checkout אוכל את ה-error budget", "p99 של /search מעל שנייה במשך 10 דקות", "אף הזמנה לא עובדה ב-15 דקות". Alerts כאלה קופצים כש<em>המשתמשים</em> סובלים, לא משנה מה הסיבה, כולל סיבות שלא דמיינת. השלישי היה מציל את יום שישי ההוא.</p>
<p>הסיבות עדיין חשובות. המקום שלהן הוא <strong>פאנלים בדשבורד וטיקטים</strong>, והן מסלול החקירה שלך אחרי שסימפטום קפץ.</p>
<p>כמה סיבות כן מצדיקות alert משלהן, כי הן חוזות תקלה הרבה לפני שמישהו מרגיש אותה: הדיסק יתמלא בעוד 4 שעות (<code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600) &lt; 0</code>), תעודת TLS פגה בעוד 14 יום, הגיבויים נכשלו.</p>
<blockquote>💡 מהשטח: צוותים שמוחקים את רוב ה-pages מבוססי הסיבה ומחליפים אותם ב-SLO alerts בדרך כלל רואים <em>פחות</em> pages וזיהוי <em>מהיר</em> יותר של תקלות אמיתיות. רעש לא הופך אותך לבטוח יותר. הוא הופך אותך לאיטי יותר.</blockquote>`
      }
    },
    {
      h: { en: "Wake someone, open a ticket, or stay quiet?", he: "להעיר מישהו, לפתוח טיקט, או לשתוק?" },
      body: {
        en: `<p>Even a good symptom doesn't always justify a phone call at night. Pass every alert through one test: <strong>is it urgent, actionable, and does it affect users?</strong> The answer puts it in one of three groups.</p>
<ul>
<li><strong>Page</strong> (PagerDuty/Opsgenie, wakes a human): users are affected now or will be within hours, and a person must act. Aim for fewer than ~2 pages per on-call shift.</li>
<li><strong>Ticket</strong> (Jira or a Slack channel, next business day): a slow budget burn, a certificate that expires in 14 days, one replica down out of three.</li>
<li><strong>Nothing, or a dashboard only</strong>: information. If nobody acts on it, delete the alert.</li>
</ul>
<p>If you use Opsgenie today, plan a move: Atlassian no longer sells it, and it shuts down on December 15, 2027.</p>
<p>What happened to our team has a name, <strong>alert fatigue</strong>. People get so many alerts with nothing to do about them that they ack without reading, and that is how real incidents get missed. You can measure it: pages per week, the % of pages with no action taken, and the % that resolved themselves within 5 minutes (flapping).</p>
<p>Now think about the person who does wake up. Every page needs a <strong>runbook link</strong>: what this alert means, which dashboard to open, the first 3 checks, how to mitigate (rollback, scale, failover) and who to escalate to. In Prometheus it sits in the annotations of the rule:</p>
<pre>annotations:
  summary: "checkout is burning its 30d error budget 14x faster than allowed"
  runbook_url: "https://wiki.example.com/runbooks/checkout-slo-burn"
  dashboard: "https://grafana.example.com/d/checkout-slo"</pre>
<p>The summary is written for a sleepy reader. It says who is hurting and how badly, not which expression crossed a threshold.</p>
<blockquote>⚠️ Production tip: hold a weekly alert review of 15 minutes. For each page ask "was it actionable?" If not, tune it, downgrade it to a ticket, or delete it. Alerts rot like code.</blockquote>
<p>That summary says "14x faster than allowed". Where does the 14 come from?</p>`,
        he: `<p>גם סימפטום טוב לא תמיד מצדיק טלפון בלילה. העבר כל alert במבחן אחד: <strong>האם הוא דחוף, ניתן לפעולה, ומשפיע על משתמשים?</strong> התשובה שמה אותו באחת משלוש קבוצות.</p>
<ul>
<li><strong>Page</strong> (PagerDuty/Opsgenie, מעיר בן אדם): משתמשים מושפעים עכשיו או יושפעו תוך שעות, ובן אדם חייב לפעול. היעד הוא פחות מ-~2 pages למשמרת on-call.</li>
<li><strong>טיקט</strong> (Jira או ערוץ Slack, יום העבודה הבא): שריפת budget איטית, תעודה שפגה בעוד 14 יום, replica אחת למטה מתוך שלוש.</li>
<li><strong>כלום, או רק דשבורד</strong>: מידע. אם אף אחד לא פועל בעקבותיו, מוחקים את ה-alert.</li>
</ul>
<p>אם אתה משתמש היום ב-Opsgenie, תתכנן מעבר: Atlassian כבר לא מוכרת אותו, והוא נסגר ב-15 בדצמבר 2027.</p>
<p>למה שקרה לצוות שלנו יש שם, <strong>alert fatigue</strong>. אנשים מקבלים כל כך הרבה alerts שאין מה לעשות איתם, עד שהם עושים ack בלי לקרוא, וככה מפספסים תקלות אמיתיות. אפשר למדוד את זה: pages בשבוע, אחוז ה-pages שלא נעשתה בעקבותיהם שום פעולה, ואחוז אלה שנפתרו לבד תוך 5 דקות (flapping).</p>
<p>עכשיו חשוב על מי שכן מתעורר. לכל page צריך <strong>קישור ל-runbook</strong>: מה ה-alert אומר, איזה דשבורד לפתוח, 3 הבדיקות הראשונות, איך עושים mitigation (rollback, scale, failover), ולמי עושים escalation. ב-Prometheus זה יושב ב-annotations של החוק:</p>
<pre>annotations:
  summary: "checkout is burning its 30d error budget 14x faster than allowed"
  runbook_url: "https://wiki.example.com/runbooks/checkout-slo-burn"
  dashboard: "https://grafana.example.com/d/checkout-slo"</pre>
<p>ה-summary כתוב לקורא ישנוני. הוא אומר מי סובל ועד כמה, ולא איזה ביטוי עבר סף.</p>
<blockquote>⚠️ טיפ לפרודקשן: תקיים סקירת alerts שבועית של 15 דקות. על כל page שואלים "היה אפשר לפעול בעקבותיו?" אם לא, מכווננים אותו, מורידים לטיקט, או מוחקים. Alerts נרקבים כמו קוד.</blockquote>
<p>ב-summary כתוב "14x faster than allowed". מאיפה מגיע ה-14 הזה?</p>`
      }
    },
    {
      h: { en: "How fast are you spending the error budget?", he: "כמה מהר אתה שורף את ה-error budget?" },
      body: {
        en: `<p>Let's calculate it. An SLO of 99.9% over 30 days leaves an error budget of 0.1% of the requests, which equals ~43 minutes of full outage. The <strong>burn rate</strong> is how fast you spend that budget. A burn rate of 1 uses exactly the whole budget in 30 days. A burn rate of 14.4 uses <strong>2% of the monthly budget in 1 hour</strong> (14.4 × 1h / 720h).</p>
<p>So instead of "errors are above 1%" you can say "at this speed the month is lost", and pick the reaction by speed:</p>
<table>
<tr><th>Severity</th><th>Burn rate</th><th>Long window</th><th>Short window</th><th>Budget consumed</th></tr>
<tr><td>Page</td><td>14.4</td><td>1h</td><td>5m</td><td>2%</td></tr>
<tr><td>Page</td><td>6</td><td>6h</td><td>30m</td><td>5%</td></tr>
<tr><td>Ticket</td><td>1</td><td>3d</td><td>6h</td><td>10%</td></tr>
</table>
<p>Why does every row have two windows? The <strong>long window</strong> proves that the problem is significant, so nobody is paged for a 30-second blip. The <strong>short window</strong> proves that it's <em>still happening</em>, so the alert resets soon after you fix the problem and doesn't keep firing for another hour.</p>
<p>Here is the first row of the table as a Prometheus rule. Look for the two halves joined by <code>and</code>:</p>
<pre>- alert: CheckoutErrorBudgetFastBurn
  expr: |
    (
      sum(rate(http_requests_total{service="checkout",code=~"5.."}[1h]))
        / sum(rate(http_requests_total{service="checkout"}[1h])) &gt; (14.4 * 0.001)
    )
    and
    (
      sum(rate(http_requests_total{service="checkout",code=~"5.."}[5m]))
        / sum(rate(http_requests_total{service="checkout"}[5m])) &gt; (14.4 * 0.001)
    )
  for: 2m
  labels:
    severity: page
    team: payments</pre>
<p>The number 0.001 is the budget (0.1%), and 14.4 is the speed. When the share of errors is above 1.44% in both the last hour and the last 5 minutes, and that lasts for 2 minutes, someone gets a page.</p>
<blockquote>💡 Real world: tools like Sloth or Pyrra generate these rules (with recording rules for efficiency) from a short SLO spec. Don't write 12 PromQL expressions per service by hand.</blockquote>
<p>The rule has fired. Now something has to decide whose phone rings.</p>`,
        he: `<p>בוא נחשב. SLO של 99.9% על 30 יום משאיר error budget של 0.1% מה-requests, ששווה ל-~43 דקות של השבתה מלאה. ה-<strong>burn rate</strong> הוא כמה מהר אתה שורף את ה-budget הזה. Burn rate של 1 מנצל בדיוק את כולו ב-30 יום. Burn rate של 14.4 מנצל <strong>2% מה-budget החודשי בשעה אחת</strong> (14.4 × 1h / 720h).</p>
<p>אז במקום "השגיאות מעל 1%" אפשר להגיד "בקצב הזה החודש אבוד", ולבחור תגובה לפי המהירות:</p>
<table>
<tr><th>חומרה</th><th>Burn rate</th><th>חלון ארוך</th><th>חלון קצר</th><th>Budget שנוצל</th></tr>
<tr><td>Page</td><td>14.4</td><td>1h</td><td>5m</td><td>2%</td></tr>
<tr><td>Page</td><td>6</td><td>6h</td><td>30m</td><td>5%</td></tr>
<tr><td>טיקט</td><td>1</td><td>3d</td><td>6h</td><td>10%</td></tr>
</table>
<p>למה בכל שורה יש שני חלונות? ה<strong>חלון הארוך</strong> מוכיח שהבעיה משמעותית, אז לא מעירים אף אחד על blip של 30 שניות. ה<strong>חלון הקצר</strong> מוכיח שזה <em>עדיין קורה</em>, אז ה-alert מתאפס זמן קצר אחרי התיקון ולא ממשיך לצפצף עוד שעה.</p>
<p>זו השורה הראשונה בטבלה, כתובה כחוק של Prometheus. חפש את שני החצאים שמחוברים ב-<code>and</code>:</p>
<pre>- alert: CheckoutErrorBudgetFastBurn
  expr: |
    (
      sum(rate(http_requests_total{service="checkout",code=~"5.."}[1h]))
        / sum(rate(http_requests_total{service="checkout"}[1h])) &gt; (14.4 * 0.001)
    )
    and
    (
      sum(rate(http_requests_total{service="checkout",code=~"5.."}[5m]))
        / sum(rate(http_requests_total{service="checkout"}[5m])) &gt; (14.4 * 0.001)
    )
  for: 2m
  labels:
    severity: page
    team: payments</pre>
<p>המספר 0.001 הוא ה-budget (0.1%), ו-14.4 הוא המהירות. כששיעור השגיאות מעל 1.44% גם בשעה האחרונה וגם ב-5 הדקות האחרונות, וזה נמשך 2 דקות, מישהו מקבל page.</p>
<blockquote>💡 מהשטח: כלים כמו Sloth או Pyrra מייצרים את החוקים האלה (כולל recording rules ליעילות) מתוך הגדרת SLO קצרה. אל תכתוב ידנית 12 ביטויי PromQL לכל שירות.</blockquote>
<p>החוק קפץ. עכשיו משהו צריך להחליט איזה טלפון מצלצל.</p>`
      }
    },
    {
      h: { en: "Alertmanager: from a storm to one message", he: "Alertmanager: מסערה להודעה אחת" },
      body: {
        en: `<p>Prometheus only evaluates the rules. <strong>Alertmanager</strong> decides who is told, how, and how often. The configuration reads like a decision tree: everything enters at the top, and the first matching route takes it.</p>
<pre>route:
  receiver: slack-default
  group_by: [alertname, service]
  group_wait: 30s        # wait to batch related alerts into one notification
  group_interval: 5m     # min time between updates for the same group
  repeat_interval: 4h    # re-notify if still firing
  routes:
    - matchers: [severity="page"]
      receiver: pagerduty-oncall
    - matchers: [team="data"]
      receiver: slack-data-team

inhibit_rules:
  - source_matchers: [alertname="ClusterUnreachable"]
    target_matchers: [severity=~"warning|page"]
    equal: [cluster]</pre>
<p>Three mechanisms here protect your sleep, and each one solves a different kind of noise.</p>
<p><strong>Grouping</strong> handles many copies of the same problem. If 200 pods fail, you get one notification, "200 alerts for service=checkout", and not 200 phone calls.</p>
<p><strong>Inhibition</strong> handles the consequences of one big problem. If the whole cluster is unreachable, the 300 alerts it caused are suppressed, and only the source remains.</p>
<p><strong>Silences</strong> handle what you already know about, such as planned maintenance: <code>amtool silence add service=checkout --duration=2h --comment="DB migration, ticket OPS-412"</code>. Always set an expiry and a comment.</p>
<blockquote>⚠️ Production tip: Alertmanager itself can fail silently. Add a "Watchdog" (a dead man's switch): an alert that always fires and goes to an external service (e.g. healthchecks.io, PagerDuty heartbeat), which pages you when it <em>stops</em> arriving.</blockquote>`,
        he: `<p>Prometheus רק מעריך את החוקים. <strong>Alertmanager</strong> מחליט למי להודיע, איך, וכמה פעמים. הקונפיג נקרא כמו עץ החלטות: הכל נכנס מלמעלה, וה-route הראשון שמתאים לוקח את זה.</p>
<pre>route:
  receiver: slack-default
  group_by: [alertname, service]
  group_wait: 30s        # wait to batch related alerts into one notification
  group_interval: 5m     # min time between updates for the same group
  repeat_interval: 4h    # re-notify if still firing
  routes:
    - matchers: [severity="page"]
      receiver: pagerduty-oncall
    - matchers: [team="data"]
      receiver: slack-data-team

inhibit_rules:
  - source_matchers: [alertname="ClusterUnreachable"]
    target_matchers: [severity=~"warning|page"]
    equal: [cluster]</pre>
<p>שלושה מנגנונים כאן שומרים על השינה שלך, וכל אחד פותר סוג אחר של רעש.</p>
<p><strong>Grouping</strong> מטפל בהרבה עותקים של אותה בעיה. אם 200 Pod-ים נופלים, מקבלים הודעה אחת, "200 alerts עבור service=checkout", ולא 200 שיחות טלפון.</p>
<p><strong>Inhibition</strong> מטפל בתוצאות של בעיה גדולה אחת. אם כל ה-cluster לא נגיש, 300 ה-alerts שנגרמו בעקבותיו מושתקים, ורק המקור נשאר.</p>
<p><strong>Silences</strong> מטפלים במה שאתה כבר יודע עליו, כמו תחזוקה מתוכננת: <code>amtool silence add service=checkout --duration=2h --comment="DB migration, ticket OPS-412"</code>. תמיד עם תפוגה ועם הערה.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם Alertmanager יכול ליפול בשקט. תוסיף "Watchdog" (dead man's switch): alert שתמיד דולק ונשלח לשירות חיצוני (למשל healthchecks.io, PagerDuty heartbeat), שמעיר אותך כשהוא <em>מפסיק</em> להגיע.</blockquote>`
      }
    },
    {
      h: { en: "Take care of the person who gets paged", he: "לשמור על מי שמתעורר" },
      body: {
        en: `<p>All of this ends with a human and a phone. The best rules in the world won't help if that person is exhausted, so treat the rotation as part of the system.</p>
<p>Start with <strong>a rotation people can live with</strong>: at least 6-8 engineers, so that each one is on call ~1 week in 6-8. Follow the sun across time zones if you can. Nobody should be paged at 3 AM every week.</p>
<p>Make the <strong>escalation</strong> clear: primary → secondary after 5-10 minutes without an ack → team lead or incident commander. And at the end of each shift write a short <strong>handoff</strong>: what fired, what's still open, which silences are active.</p>
<p><strong>Every page gets a follow-up.</strong> Fix the root cause, improve the runbook, or tune the alert. The goal is that the same page never surprises anyone twice.</p>
<p><strong>Protect the on-call person</strong>: a lighter sprint, comp time after a bad night, and a blameless postmortem for anything significant.</p>
<p>Finally, <strong>test the pipeline</strong>. Regularly send a synthetic page from end to end. Finding out during a real outage that your PagerDuty integration key expired is a classic.</p>
<blockquote>💡 Real world: Google's SRE guideline is at most ~2 incidents per 12-hour shift. Beyond that, the quality of the response drops and burnout climbs. If your rotation exceeds it, reducing alerts is a top-priority engineering task, not a "nice to have".</blockquote>
<p>Now imagine that team's phone a month later. The CPU and disk messages are dashboard panels, the certificates are tickets, and the phone rings only when users are losing something. On that Friday it would have rung once, with a runbook link, a few minutes after the orders stopped.</p>
<p>To see where the 99.9% comes from, read <a href="#/lesson/rel-sli-slo-sla">SLI vs SLO vs SLA</a> and <a href="#/lesson/rel-error-budgets">Error Budgets and Burn Rate</a>. For what to do once you're awake, continue to <a href="#/lesson/rel-incident-management">Incident Management</a>.</p>`,
        he: `<p>בסוף כל זה יש בן אדם וטלפון. החוקים הכי טובים בעולם לא יעזרו אם הוא מותש, אז תתייחס לרוטציה כאל חלק מהמערכת.</p>
<p>התחל מ<strong>רוטציה שאפשר לחיות איתה</strong>: לפחות 6-8 מהנדסים, כך שכל אחד נמצא ב-on-call בערך שבוע מתוך 6-8. אם אפשר, follow-the-sun בין אזורי זמן. אף אחד לא אמור לקום ב-3 בלילה כל שבוע.</p>
<p>הגדר <strong>escalation</strong> ברור: primary ← secondary אחרי 5-10 דקות בלי ack ← ראש צוות או incident commander. ובסוף כל משמרת כתוב <strong>handoff</strong> קצר: מה קפץ, מה עדיין פתוח, אילו silences פעילים.</p>
<p><strong>כל page מקבל follow-up.</strong> מתקנים את סיבת השורש, משפרים את ה-runbook, או מכווננים את ה-alert. המטרה היא שאותו page לא יפתיע אף אחד פעמיים.</p>
<p><strong>שומרים על מי שב-on-call</strong>: ספרינט קל יותר, יום חופש אחרי לילה רע, ו-postmortem בלי האשמות (blameless) על כל דבר משמעותי.</p>
<p>ולבסוף, <strong>בודקים את ה-pipeline</strong>. מדי פעם שולחים page סינתטי מקצה לקצה. לגלות באמצע השבתה אמיתית שה-integration key של PagerDuty פג, זו קלאסיקה.</p>
<blockquote>💡 מהשטח: ההנחיה של Google SRE היא לכל היותר ~2 תקלות למשמרת של 12 שעות. מעבר לזה איכות התגובה יורדת וה-burnout מטפס. אם הרוטציה שלך מעל זה, הפחתת alerts היא משימת הנדסה בעדיפות עליונה, לא "nice to have".</blockquote>
<p>עכשיו דמיין את הטלפון של הצוות ההוא אחרי חודש. הודעות ה-CPU והדיסק הן פאנלים בדשבורד, התעודות הן טיקטים, והטלפון מצלצל רק כשמשתמשים מפסידים משהו. ביום שישי ההוא הוא היה מצלצל פעם אחת, עם קישור ל-runbook, כמה דקות אחרי שההזמנות נעצרו.</p>
<p>כדי להבין מאיפה מגיע ה-99.9%, קרא את <a href="#/lesson/rel-sli-slo-sla">השיעור על SLI, SLO ו-SLA</a> ואת השיעור על <a href="#/lesson/rel-error-budgets">error budgets ו-burn rate</a>. ומה עושים אחרי שהתעוררת? על זה בשיעור על <a href="#/lesson/rel-incident-management">ניהול אירועים</a>.</p>`
      }
    }
  ],
  diagram: `Prometheus rules --firing--> Alertmanager
                               |-- group_by [alertname, service]
                               |-- inhibit (ClusterUnreachable mutes downstream)
                               |-- silences (maintenance, with expiry)
                               |-- route severity=page --> PagerDuty --> on-call (runbook link)
                               '-- route default      --> Slack / ticket`,
  handsOn: [
    { cmd: "promtool check rules slo-alerts.yaml", what: { en: "Validate alert rule syntax before deploying — broken rules fail silently otherwise.", he: "מאמתים את התחביר של חוקי ה-alert לפני deploy – אחרת חוקים שבורים נכשלים בשקט." } },
    { cmd: "amtool config routes test --config.file=alertmanager.yml severity=page team=payments service=checkout", what: { en: "See which receiver an alert with these labels would reach — test routing without waking anyone.", he: "רואים לאיזה receiver יגיע alert עם ה-labels האלה – בודקים routing בלי להעיר אף אחד." } },
    { cmd: "amtool silence add service=checkout --duration=2h --comment='DB migration OPS-412' --alertmanager.url=http://localhost:9093", what: { en: "Create a silence with an expiry and a reason; list them with 'amtool silence query'.", he: "יוצרים silence עם תפוגה וסיבה; רואים את כולם עם 'amtool silence query'." } },
    { cmd: "curl -s localhost:9090/api/v1/alerts | jq '.data.alerts[] | {name: .labels.alertname, state}'", what: { en: "List currently pending/firing alerts straight from Prometheus.", he: "רשימת ה-alerts שכרגע pending/firing ישירות מ-Prometheus." } }
  ],
  mnemonic: {
    en: "Page only if it's \"UAU\": Urgent, Actionable, User-impacting. Burn-rate cheat sheet: \"14.4 in an hour, 6 in six, 1 in three days — page, page, ticket.\" No runbook, no page.",
    he: "מעירים רק אם זה \"דנ\"מ\": דחוף, ניתן לפעולה, משפיע על משתמשים. שליף burn rate: \"14.4 בשעה, 6 בשש, 1 בשלושה ימים – page, page, טיקט.\" אין runbook – אין page."
  },
  pitfalls: [
    { en: "Paging on CPU > 80% or single pod restarts — fires constantly while users are fine, trains people to ignore pages.", he: "להעיר על CPU מעל 80% או ריסטארט של פוד בודד – קופץ כל הזמן כשלמשתמשים הכל בסדר, ומלמד אנשים להתעלם מ-pages." },
    { en: "Static thresholds with no 'for:' duration — every 20-second blip pages someone, then auto-resolves (flapping).", he: "ספים קבועים בלי 'for:' – כל blip של 20 שניות מעיר מישהו ואז נפתר לבד (flapping)." },
    { en: "Silences without expiry — the 'temporary' mute from March is still hiding a real outage in November.", he: "Silences בלי תפוגה – ההשתקה ה'זמנית' ממרץ עדיין מסתירה השבתה אמיתית בנובמבר." },
    { en: "No dead man's switch — when Prometheus or Alertmanager is down, silence looks like health.", he: "בלי dead man's switch – כש-Prometheus או Alertmanager למטה, שקט נראה כמו בריאות." }
  ],
  interview: [
    {
      q: { en: "Explain multi-window multi-burn-rate alerting.", he: "תסביר alerting עם multi-window multi-burn-rate." },
      a: { en: "You alert on how fast the error budget is being consumed rather than on a raw error threshold. Several tiers: e.g. 14.4x over 1h (2% of a 30-day budget) and 6x over 6h page; 1x over 3d opens a ticket. Each tier requires both a long window (significance, avoids blips) and a short window ~1/12 of it (still happening, fast reset). This gives fast detection of severe outages, catches slow burns, and drastically cuts false pages.", he: "עושים alert על כמה מהר ה-error budget נשרף במקום על סף error גולמי. כמה דרגות: למשל 14.4x על שעה (2% מ-budget של 30 יום) ו-6x על 6 שעות מעירים; 1x על 3 ימים פותח טיקט. כל דרגה דורשת גם חלון ארוך (משמעותיות, מונע blips) וגם חלון קצר של ~1/12 ממנו (עדיין קורה, איפוס מהיר). זה נותן זיהוי מהיר של השבתות חמורות, תופס שריפות איטיות, ומוריד דרמטית pages שקריים." }
    },
    {
      q: { en: "Your team gets 40 pages a week. What do you do?", he: "הצוות שלך מקבל 40 pages בשבוע. מה עושים?" },
      a: { en: "Pull the page history and classify each: actionable or not, user impact or not, duplicate/flapping. Delete or downgrade non-actionable ones to tickets, add 'for' durations and grouping/inhibition for storms, replace cause-based pages with SLO burn-rate alerts, and fix the top recurring root causes. Make it a tracked engineering goal (e.g. under 2 pages per shift) with a weekly alert review.", he: "מושכים את היסטוריית ה-pages ומסווגים כל אחד: ניתן לפעולה או לא, השפעה על משתמשים או לא, כפול/flapping. מוחקים או מורידים לטיקט את מה שלא ניתן לפעולה, מוסיפים 'for' ו-grouping/inhibition לסערות, מחליפים pages מבוססי סיבה ב-SLO burn-rate alerts, ומתקנים את סיבות השורש החוזרות הכי נפוצות. הופכים את זה ליעד הנדסי במעקב (למשל פחות מ-2 pages למשמרת) עם סקירת alerts שבועית." }
    }
  ],
  quiz: [
    {
      q: { en: "Which alert should page the on-call engineer at 3 AM?", he: "איזה alert צריך להעיר את התורן ב-3 בלילה?" },
      options: [
        { en: "Node CPU above 85% for 5 minutes", he: "CPU של node מעל 85% במשך 5 דקות" },
        { en: "One of 12 replicas restarted", he: "אחת מ-12 ה-replicas עשתה ריסטארט" },
        { en: "Checkout error budget burning at 14x over 1h and 5m", he: "ה-error budget של checkout נשרף פי 14 בחלון של שעה ו-5 דקות" },
        { en: "TLS certificate expires in 14 days", he: "תעודת TLS פגה בעוד 14 יום" }
      ],
      answer: 2,
      explain: { en: "Only the burn-rate alert is urgent, actionable and user-impacting. The cert is a ticket; CPU and one restart are causes that may not hurt anyone.", he: "רק ה-burn-rate alert דחוף, ניתן לפעולה ומשפיע על משתמשים. התעודה זה טיקט; CPU וריסטארט בודד הם סיבות שאולי לא פוגעות באף אחד." }
    },
    {
      q: { en: "With a 99.9% 30-day SLO, burn rate 14.4 sustained for 1 hour consumes roughly how much of the budget?", he: "עם SLO של 99.9% על 30 יום, burn rate של 14.4 לאורך שעה צורך בערך כמה מה-budget?" },
      options: [
        { en: "2%", he: "2%" },
        { en: "14.4%", he: "14.4%" },
        { en: "0.1%", he: "0.1%" },
        { en: "50%", he: "50%" }
      ],
      answer: 0,
      explain: { en: "14.4 × 1h / 720h ≈ 0.02 = 2% of the monthly budget.", he: "14.4 × 1h / 720h ≈ 0.02 = 2% מה-budget החודשי." }
    },
    {
      q: { en: "Why does a burn-rate alert use a short window in addition to the long one?", he: "למה burn-rate alert משתמש גם בחלון קצר בנוסף לארוך?" },
      options: [
        { en: "To reduce Prometheus CPU usage", he: "כדי להוריד את צריכת ה-CPU של Prometheus" },
        { en: "To confirm the problem is still ongoing so the alert resets quickly after a fix", he: "כדי לוודא שהבעיה עדיין קורה כך שה-alert יתאפס מהר אחרי תיקון" },
        { en: "To page twice as often", he: "כדי להעיר פי שניים" },
        { en: "Because the long window can't detect errors", he: "כי החלון הארוך לא מסוגל לזהות errors" }
      ],
      answer: 1,
      explain: { en: "The long window would keep firing for up to an hour after recovery; the short window stops the alert once errors actually stop.", he: "החלון הארוך היה ממשיך לצפצף עד שעה אחרי ההתאוששות; החלון הקצר מפסיק את ה-alert ברגע שה-errors באמת נעצרים." }
    },
    {
      q: { en: "The whole cluster is unreachable and 300 service alerts fire. Which Alertmanager feature should prevent the storm?", he: "כל ה-cluster לא נגיש ו-300 alerts של שירותים קופצים. איזה פיצ'ר של Alertmanager אמור למנוע את הסערה?" },
      options: [
        { en: "repeat_interval", he: "repeat_interval" },
        { en: "Silences", he: "Silences" },
        { en: "Receivers", he: "Receivers" },
        { en: "Inhibition rules", he: "Inhibition rules" }
      ],
      answer: 3,
      explain: { en: "Inhibition suppresses dependent alerts while a higher-level source alert (ClusterUnreachable) is firing. Silences are manual and time-boxed.", he: "Inhibition משתיק alerts תלויים כל עוד alert מקור ברמה גבוהה יותר (ClusterUnreachable) פעיל. Silences הם ידניים ומוגבלים בזמן." }
    }
  ],
  playground: "slo",
  related: ["rel-sli-slo-sla", "rel-error-budgets", "rel-incident-management", "obs-golden-signals", "obs-dashboards"]
});

window.INFRA.lessons.push({
  id: "obs-dashboards",
  track: "observability",
  order: 7,
  icon: "📊",
  level: 2,
  minutes: 14,
  title: { en: "Designing & Reading Dashboards", he: "לעצב ולקרוא דשבורדים" },
  tldr: {
    en: "A good dashboard tells a top-down story — SLO → golden signals → resources — answers one question per row, and gets you from 'something's wrong' to 'where' in under a minute.",
    he: "דשבורד טוב מספר סיפור מלמעלה למטה – SLO ← golden signals ← משאבים – עונה על שאלה אחת בכל שורה, ומביא אותך מ'משהו לא בסדר' ל'איפה' תוך פחות מדקה."
  },
  intro: {
    en: `<p>You join an incident call as the newest person on the team. Someone pastes a link: "It's all on the dashboard." You open it and scroll. Eighty panels, all of them moving, most of them named after an abbreviation. Somebody asks, "So, are users OK?" and nobody on the call can answer, although everyone is looking at the same screen.</p>
<p>A dashboard like that contains the answer and still doesn't give it. The difference lies in the order, in the type of chart, and in knowing how to read the shapes.</p>
<p>We'll build a dashboard that answers in five seconds, and then practice reading it: which pattern tells which story, and how not to blame the wrong graph.</p>`,
    he: `<p>אתה מצטרף לשיחת תקלה בתור האדם הכי חדש בצוות. מישהו מדביק קישור: "הכל נמצא בדשבורד". אתה פותח וגולל. שמונים פאנלים, כולם זזים, רובם קרויים על שם ראשי תיבות. מישהו שואל: "אז למשתמשים טוב?", ואף אחד בשיחה לא יודע לענות, למרות שכולם מסתכלים על אותו מסך.</p>
<p>דשבורד כזה מכיל את התשובה ועדיין לא נותן אותה. ההבדל נמצא בסדר, בסוג הגרף, ובידיעה איך לקרוא את הצורות.</p>
<p>נבנה דשבורד שעונה תוך חמש שניות, ואז נתרגל קריאה שלו: איזה דפוס מספר איזה סיפור, ואיך לא מאשימים את הגרף הלא נכון.</p>`
  },
  analogy: {
    en: "A dashboard is a newspaper front page, not a phone book. The headline (SLO: are users OK?) is huge at the top; below are the main stories (traffic, errors, latency); the small print (CPU per node, GC pauses) is on the inside pages you open only when a headline sends you there. A 'dashboard of dashboards' with 80 panels is a phone book: technically all the information is there, and nobody can find anything at 3 AM.",
    he: "דשבורד הוא עמוד ראשי של עיתון, לא ספר טלפונים. הכותרת הראשית (SLO: למשתמשים טוב?) ענקית למעלה; מתחתיה הכתבות המרכזיות (traffic, errors, latency); האותיות הקטנות (CPU לכל node, GC pauses) בעמודים הפנימיים שפותחים רק כשכותרת שולחת אותך לשם. 'דשבורד של דשבורדים' עם 80 פאנלים זה ספר טלפונים: טכנית כל המידע שם, ואף אחד לא מוצא כלום ב-3 בלילה."
  },
  sections: [
    {
      h: { en: "Four rows, always in the same order", he: "ארבע שורות, תמיד באותו סדר" },
      body: {
        en: `<p>Someone who opens a dashboard during an incident reads from top to bottom. So put the most important question at the top, and use the same order for every service. Then whoever knows one dashboard can read them all.</p>
<ol>
<li><strong>Row 1, "Are users OK?"</strong>: SLO compliance (99.94% vs the 99.9% target), error budget remaining (62%), and the current burn rate. Big stat panels, green or red.</li>
<li><strong>Row 2, golden signals / RED</strong>: traffic (req/s), error ratio, latency p50/p95/p99. All on the same time axis, with deploy annotations.</li>
<li><strong>Row 3, dependencies</strong>: RED of the downstream calls (DB, cache, payments API, Kafka lag).</li>
<li><strong>Row 4, resources (USE)</strong>: CPU and throttling, memory vs limit, pod restarts, connection pools, GC. Collapsed by default.</li>
</ol>
<p>Each row answers the question that the previous one raises: is there a problem, what does it look like, is it ours or a dependency's, and what ran out.</p>
<p>Build it once. With template variables (<code>$service</code>, <code>$env</code>, <code>$region</code>) one dashboard serves 40 services, instead of 40 copies that slowly drift apart. Keep it as code too (Grafana JSON in git, Jsonnet/Grafonnet, Terraform), so that it gets reviewed and can be restored.</p>
<blockquote>💡 Real world: the "5-second test". A new on-call engineer opens the dashboard and within 5 seconds can say "healthy" or "not healthy". If they need to scroll or interpret 12 panels to know, the top row is wrong.</blockquote>`,
        he: `<p>מי שפותח דשבורד באמצע תקלה קורא מלמעלה למטה. לכן שים את השאלה הכי חשובה למעלה, ושמור על אותו סדר בכל השירותים. ככה מי שמכיר דשבורד אחד יודע לקרוא את כולם.</p>
<ol>
<li><strong>שורה 1, "למשתמשים טוב?"</strong>: עמידה ב-SLO (99.94% מול יעד של 99.9%), כמה error budget נשאר (62%), וה-burn rate הנוכחי. פאנלים גדולים של stat, ירוק או אדום.</li>
<li><strong>שורה 2, golden signals / RED</strong>: traffic (req/s), יחס errors, latency p50/p95/p99. הכל על אותו ציר זמן, עם annotations של deploys.</li>
<li><strong>שורה 3, dependencies</strong>: RED של קריאות downstream (DB, cache, API של תשלומים, Kafka lag).</li>
<li><strong>שורה 4, משאבים (USE)</strong>: CPU ו-throttling, זיכרון מול limit, ריסטארטים של Pod-ים, connection pools, GC. מקופלת כברירת מחדל.</li>
</ol>
<p>כל שורה עונה על השאלה שהשורה הקודמת מעלה: יש בעיה? איך היא נראית? היא שלנו או של dependency? ומה נגמר?</p>
<p>בונים את זה פעם אחת. עם template variables (<code>$service</code>, <code>$env</code>, <code>$region</code>) דשבורד אחד משרת 40 שירותים, במקום 40 העתקים שמתרחקים לאט זה מזה. כדאי גם לשמור אותו כקוד (Grafana JSON ב-git, Jsonnet/Grafonnet, Terraform), כדי שיעבור review ויהיה אפשר לשחזר אותו.</p>
<blockquote>💡 מהשטח: "מבחן 5 השניות". מהנדס on-call חדש פותח את הדשבורד ותוך 5 שניות יכול להגיד "בריא" או "לא בריא". אם הוא צריך לגלול או לפרש 12 פאנלים כדי לדעת, השורה העליונה לא נכונה.</blockquote>`
      }
    },
    {
      h: { en: "Which chart answers which question", he: "איזה גרף עונה על איזו שאלה" },
      body: {
        en: `<p>The rows are set. Now each panel needs the right shape, and the shape follows from the question that you ask:</p>
<table>
<tr><th>Question</th><th>Panel</th></tr>
<tr><td>Is it OK right now?</td><td>Stat / gauge with thresholds (SLO %, budget left)</td></tr>
<tr><td>How does it change over time?</td><td>Time series (rates, ratios, percentiles)</td></tr>
<tr><td>What does the whole latency distribution look like?</td><td><strong>Heatmap</strong> of histogram buckets</td></tr>
<tr><td>Which pods/routes are worst?</td><td>Table or bar gauge with <code>topk(10, ...)</code></td></tr>
<tr><td>What happened and when?</td><td>Annotations (deploys, flags) + logs panel</td></tr>
</table>
<p>Most of these are familiar. The one people rarely use is the <strong>latency heatmap</strong>, and it's worth meeting. Time runs on the X axis, latency buckets on the Y axis, and the color is the number of requests.</p>
<p>It shows things that percentiles hide. One is a <strong>bimodal</strong> distribution: two bands, for example cache hits at 5ms and misses at 300ms. Another is a new band that appears after a deploy. A third is a slow "smear" upward while a pool saturates. In Grafana it takes one query, with the panel format set to Heatmap:</p>
<pre># Grafana heatmap query (format: Heatmap)
sum by (le) (increase(http_request_duration_seconds_bucket{service="$service"}[$__rate_interval]))</pre>
<p>You get one row of color for each bucket, and the eye does the rest.</p>
<blockquote>⚠️ Production tip: label the units and keep the Y axes honest. A graph auto-scaled from 99.95% to 100% makes a 0.01% wobble look like a cliff. Set the axis min/max for ratios, and always show the SLO threshold as a line.</blockquote>
<p>Once the panels are right, the shapes on them start telling stories.</p>`,
        he: `<p>השורות מסודרות. עכשיו כל פאנל צריך את הצורה הנכונה, והצורה נגזרת מהשאלה שאתה שואל:</p>
<table>
<tr><th>שאלה</th><th>פאנל</th></tr>
<tr><td>זה בסדר עכשיו?</td><td>Stat / gauge עם ספים (SLO %, budget שנשאר)</td></tr>
<tr><td>איך זה משתנה לאורך זמן?</td><td>Time series (rates, יחסים, אחוזונים)</td></tr>
<tr><td>איך נראית כל התפלגות ה-latency?</td><td><strong>Heatmap</strong> של buckets מה-histogram</td></tr>
<tr><td>אילו פודים/routes הכי גרועים?</td><td>טבלה או bar gauge עם <code>topk(10, ...)</code></td></tr>
<tr><td>מה קרה ומתי?</td><td>Annotations (deploys, flags) + פאנל לוגים</td></tr>
</table>
<p>רוב אלה מוכרים. מה שמשתמשים בו מעט מדי הוא <strong>heatmap של latency</strong>, וכדאי להכיר אותו. הזמן נמצא על ציר X, ה-buckets של ה-latency על ציר Y, והצבע הוא מספר ה-requests.</p>
<p>הוא מראה דברים שאחוזונים מסתירים. אחד מהם הוא התפלגות <strong>דו-שיאית</strong>: שתי רצועות, למשל cache hits ב-5ms ו-misses ב-300ms. דבר שני הוא רצועה חדשה שמופיעה אחרי deploy. דבר שלישי הוא "מריחה" איטית כלפי מעלה כש-pool מגיע ל-saturation. ב-Grafana מספיקה שאילתה אחת, כשהפורמט של הפאנל הוא Heatmap:</p>
<pre># Grafana heatmap query (format: Heatmap)
sum by (le) (increase(http_request_duration_seconds_bucket{service="$service"}[$__rate_interval]))</pre>
<p>מקבלים שורת צבע לכל bucket, והעין עושה את השאר.</p>
<blockquote>⚠️ טיפ לפרודקשן: תרשום יחידות ותשמור על צירי Y הוגנים. גרף עם auto-scale מ-99.95% ל-100% הופך תנודה של 0.01% למצוק. תקבע min/max לצירים של יחסים, ותמיד תציג את סף ה-SLO כקו.</blockquote>
<p>כשהפאנלים נכונים, הצורות שעליהם מתחילות לספר סיפורים.</p>`
      }
    },
    {
      h: { en: "Reading the shapes", he: "לקרוא את הצורות" },
      body: {
        en: `<p>People with experience look at two graphs and say "that's a pool". It isn't magic. A small number of patterns come back again and again. Cover the right column with your hand and try to guess each story:</p>
<table>
<tr><th>What you see</th><th>Likely story</th></tr>
<tr><td>Latency climbs slowly, then errors spike; traffic flat</td><td>Saturation: pool/queue filling until timeouts. Check USE on the service and its DB.</td></tr>
<tr><td>Latency and traffic rise together</td><td>Capacity: demand exceeds supply. Check autoscaling, limits.</td></tr>
<tr><td>Errors jump instantly, latency <em>drops</em></td><td>Fast-failing: bad deploy, dependency refusing connections, auth broken. Look at the deploy annotation.</td></tr>
<tr><td>Traffic drops sharply, errors 0</td><td>Requests aren't reaching you: DNS, LB, upstream outage. Silence is a symptom!</td></tr>
<tr><td>Sawtooth memory, restarts at each peak</td><td>Memory leak → OOMKill loop.</td></tr>
<tr><td>Spikes every hour on the hour</td><td>Cron job, cache expiry, batch import, or backups.</td></tr>
</table>
<p>Pay attention to the third and fourth rows, because they are against intuition. Latency that <em>drops</em> can be bad news, since a request that fails at once is a fast request. And zero errors can mean that nobody is able to reach you at all.</p>
<p>Every one of these patterns needs a baseline. "Is 3,000 req/s normal for a Tuesday at 10 AM?" can't be answered from today's data alone. Overlay the same hour of last week, with Grafana's time shift or with <code>offset 1w</code> in PromQL:</p>
<pre>sum(rate(http_requests_total{service="checkout"}[5m]))
sum(rate(http_requests_total{service="checkout"}[5m] offset 1w))</pre>
<p>Put both lines on the same panel. When they run together, today is an ordinary day, and when they separate, you know when it began.</p>
<blockquote>💡 Real world: "traffic dropped to zero and nothing alerted" is a famous outage pattern. Alerts on the error ratio are blind when there are no requests. Add an alert for low traffic compared to the same time last week.</blockquote>`,
        he: `<p>אנשים מנוסים מסתכלים על שני גרפים ואומרים "זה pool". זה לא קסם. מספר קטן של דפוסים חוזר שוב ושוב. כסה ביד את העמודה של הסיפור ונסה לנחש כל אחד מהם:</p>
<table>
<tr><th>מה רואים</th><th>הסיפור הסביר</th></tr>
<tr><td>Latency מטפס לאט, ואז errors קופצים; traffic שטוח</td><td>Saturation: pool/תור מתמלא עד timeouts. בודקים USE על השירות ועל ה-DB.</td></tr>
<tr><td>Latency ו-traffic עולים ביחד</td><td>קיבולת: הביקוש עולה על ההיצע. בודקים autoscaling ו-limits.</td></tr>
<tr><td>Errors קופצים מיד, latency <em>יורד</em></td><td>Fast-failing: deploy רע, dependency שמסרב לחיבורים, auth שבור. מסתכלים על ה-annotation של ה-deploy.</td></tr>
<tr><td>Traffic צונח בחדות, errors אפס</td><td>ה-requests לא מגיעים אליך: DNS, LB, תקלה ב-upstream. שקט הוא סימפטום!</td></tr>
<tr><td>זיכרון בצורת מסור, ריסטארט בכל שיא</td><td>Memory leak ← לולאת OOMKill.</td></tr>
<tr><td>קפיצות כל שעה עגולה</td><td>Cron job, תפוגת cache, batch import, או גיבויים.</td></tr>
</table>
<p>שים לב לשורה השלישית והרביעית, כי הן נגד האינטואיציה. Latency ש<em>יורד</em> יכול להיות חדשות רעות, כי request שנכשל מיד הוא request מהיר. ואפס errors יכול לומר שאף אחד בכלל לא מצליח להגיע אליך.</p>
<p>כל אחד מהדפוסים האלה צריך baseline. על השאלה "3,000 req/s זה נורמלי ליום שלישי ב-10 בבוקר?" אי אפשר לענות מהנתונים של היום בלבד. מלבישים על הגרף את אותה שעה בשבוע שעבר, עם ה-time shift של Grafana או עם <code>offset 1w</code> ב-PromQL:</p>
<pre>sum(rate(http_requests_total{service="checkout"}[5m]))
sum(rate(http_requests_total{service="checkout"}[5m] offset 1w))</pre>
<p>שים את שני הקווים על אותו פאנל. כשהם הולכים ביחד, היום הוא יום רגיל. כשהם נפרדים, אתה יודע מתי זה התחיל.</p>
<blockquote>💡 מהשטח: "ה-traffic ירד לאפס ושום דבר לא התריע" זה דפוס השבתה מפורסם. Alerts על יחס errors עיוורים כשאין requests. תוסיף alert על traffic נמוך בהשוואה לאותה שעה בשבוע שעבר.</blockquote>`
      }
    },
    {
      h: { en: "Everything moved together. Who started it?", he: "הכל זז ביחד. מי התחיל?" },
      body: {
        en: `<p>In a real incident you rarely see one clean pattern. <em>Everything</em> looks guilty: CPU is up, GC is up, the DB has more connections, the cache hit rate dropped. Most of these are <strong>effects</strong>, not causes.</p>
<p>Here is why. When requests slow down, more of them are in flight at once → more threads → more memory → more GC → more CPU. The graphs move together because they share one root cause, and the CPU chart is at the end of the chain, not at its start.</p>
<p>Four questions keep you from chasing ghosts:</p>
<ul>
<li><strong>Which moved first?</strong> Zoom into the minute it started. The earliest change is usually closer to the cause.</li>
<li><strong>What changed?</strong> Deploys, config, feature flags, the traffic mix, a dependency's status page.</li>
<li><strong>Is it everywhere, or in one slice?</strong> One AZ, one version, one tenant. Split by label to find out.</li>
<li><strong>Does the hypothesis hold?</strong> Roll back, shift traffic, disable the flag. If the symptom goes away, you've found it. If not, keep looking.</li>
</ul>
<blockquote>⚠️ Production tip: mitigate first, explain later. If the graphs line up with a deploy, roll back <em>before</em> you've proven causation. A rollback is cheap, and 40 minutes of debate during an outage are not.</blockquote>`,
        he: `<p>בתקלה אמיתית רק לעיתים רחוקות רואים דפוס אחד נקי. <em>הכל</em> נראה אשם: ה-CPU עלה, ה-GC עלה, ל-DB יש יותר חיבורים, ה-cache hit rate ירד. רוב אלה הם <strong>תוצאות</strong>, לא סיבות.</p>
<p>וזו הסיבה. כש-requests מאטים, יותר מהם נמצאים באוויר במקביל ← יותר threads ← יותר זיכרון ← יותר GC ← יותר CPU. הגרפים זזים ביחד כי יש להם סיבת שורש אחת משותפת, וגרף ה-CPU נמצא בסוף השרשרת ולא בתחילתה.</p>
<p>ארבע שאלות שומרות עליך מלרדוף אחרי רוחות:</p>
<ul>
<li><strong>מה זז ראשון?</strong> עושים zoom לדקה שבה זה התחיל. השינוי המוקדם ביותר בדרך כלל קרוב יותר לסיבה.</li>
<li><strong>מה השתנה?</strong> Deploys, קונפיג, feature flags, תמהיל ה-traffic, דף הסטטוס של dependency.</li>
<li><strong>זה בכל מקום או בפרוסה אחת?</strong> AZ אחד, גרסה אחת, tenant אחד. מפצלים לפי label כדי לגלות.</li>
<li><strong>ההשערה מחזיקה?</strong> עושים rollback, מסיטים traffic, מכבים את ה-flag. אם הסימפטום נעלם, מצאת. אם לא, ממשיכים לחפש.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: קודם mitigation, אחר כך הסברים. אם הגרפים מתיישרים עם deploy, עושים rollback <em>לפני</em> שהוכחת סיבתיות. Rollback הוא זול, ו-40 דקות של ויכוח באמצע השבתה הן לא.</blockquote>`
      }
    },
    {
      h: { en: "How a good dashboard goes bad", he: "איך דשבורד טוב מתקלקל" },
      body: {
        en: `<p>That screen with eighty panels didn't start that way. Someone added a panel after every incident, and nobody ever removed one. These are the ways it usually happens, so you can catch it early:</p>
<ul>
<li><strong>The wall of 80 panels</strong>: every metric anyone ever wanted, with no hierarchy. It loads slowly, hammers Prometheus, and nobody knows where to look. Split it into one overview and drill-down dashboards, connected by data links.</li>
<li><strong>Dashboard sprawl</strong>: 600 dashboards, 400 untouched for a year, five of them named "checkout-new-FINAL-v2". Use folders and ownership tags, and delete what's unused (Grafana shows view stats).</li>
<li><strong>Averages everywhere</strong>: "avg latency" and "avg CPU" across the fleet hide the one sick pod. Show percentiles and <code>topk</code>/<code>max</code>.</li>
<li><strong>Vanity metrics</strong>: total registered users, uptime counters. They feel good and don't help in an incident.</li>
<li><strong>Staring as monitoring</strong>: a dashboard on a TV is not an alert. If something matters, alert on it. Dashboards are for diagnosis.</li>
<li><strong>Hand-crafted snowflakes</strong>: edited in the UI, never saved to git, lost on the day the disk of the Grafana pod is gone.</li>
</ul>
<blockquote>💡 Real world: the best on-call teams have ~3 dashboards they actually use: a global service overview (one row per service, red or green), a RED template per service, and a USE view per cluster. Everything else is a drill-down.</blockquote>
<p>Go back to that call and to the question "are users OK?". With an SLO panel in the first row, the newest person on the team can answer it before anyone else has finished scrolling. Try it on your own main dashboard: open it, count to five, and say out loud whether the service is healthy.</p>
<p>If the first row is missing, start with <a href="#/lesson/rel-sli-slo-sla">SLI vs SLO vs SLA</a>. And to stop depending on someone looking at the screen, continue to <a href="#/lesson/obs-alerting">Alerting Without Burning Out</a>.</p>`,
        he: `<p>המסך עם שמונים הפאנלים לא נולד ככה. מישהו הוסיף פאנל אחרי כל תקלה, ואף אחד לא הסיר אף פעם. אלה הדרכים שבהן זה קורה בדרך כלל, כדי שתוכל לתפוס את זה מוקדם:</p>
<ul>
<li><strong>קיר של 80 פאנלים</strong>: כל metric שמישהו אי פעם רצה, בלי היררכיה. הוא נטען לאט, מפציץ את Prometheus, ואף אחד לא יודע לאן להסתכל. מפצלים לסקירה כללית אחת ולדשבורדי drill-down, שמחוברים ב-data links.</li>
<li><strong>Dashboard sprawl</strong>: 600 דשבורדים, 400 מהם לא נפתחו שנה, חמישה בשם "checkout-new-FINAL-v2". משתמשים בתיקיות ובתגיות בעלות, ומוחקים מה שלא בשימוש (Grafana מציג סטטיסטיקות צפייה).</li>
<li><strong>ממוצעים בכל מקום</strong>: "avg latency" ו-"avg CPU" על כל הצי מסתירים את ה-Pod החולה האחד. מציגים אחוזונים ו-<code>topk</code>/<code>max</code>.</li>
<li><strong>Vanity metrics</strong>: סך המשתמשים הרשומים, מוני uptime. הם נותנים הרגשה טובה ולא עוזרים בתקלה.</li>
<li><strong>בהייה במקום ניטור</strong>: דשבורד על מסך טלוויזיה הוא לא alert. אם משהו חשוב, עושים עליו alert. דשבורדים הם לאבחון.</li>
<li><strong>פתיתי שלג בעבודת יד</strong>: נערכו ב-UI, לא נשמרו ב-git, ונעלמו ביום שהדיסק של ה-Pod של Grafana הלך.</li>
</ul>
<blockquote>💡 מהשטח: לצוותי on-call הכי טובים יש ~3 דשבורדים שהם באמת משתמשים בהם: סקירה גלובלית של שירותים (שורה לכל שירות, אדום או ירוק), תבנית RED לכל שירות, ותצוגת USE לכל cluster. כל השאר זה drill-down.</blockquote>
<p>חזור לשיחה ההיא ולשאלה "למשתמשים טוב?". עם פאנל SLO בשורה הראשונה, האדם הכי חדש בצוות עונה עליה לפני שכל השאר סיימו לגלול. נסה את זה על הדשבורד הראשי שלך: פתח אותו, ספור עד חמש, ואמור בקול אם השירות בריא.</p>
<p>אם השורה הראשונה חסרה, התחל מהשיעור על <a href="#/lesson/rel-sli-slo-sla">SLI, SLO ו-SLA</a>. וכדי לא להיות תלוי במישהו שמסתכל על המסך, המשך אל <a href="#/lesson/obs-alerting">alerting בלי לשרוף את הצוות</a>.</p>`
      }
    }
  ],
  diagram: `+-------------------------------------------------------------+
| ROW 1  SLO 99.94% (target 99.9) | Budget left 62% | Burn 0.8x |  <- 5-second test
+-------------------------------------------------------------+
| ROW 2  req/s        | error %        | p50/p95/p99  (+deploys) |  <- RED / golden
+-------------------------------------------------------------+
| ROW 3  DB / cache / payments API / Kafka lag (RED)            |  <- dependencies
+-------------------------------------------------------------+
| ROW 4  [collapsed] CPU+throttle | mem/limit | pools | GC      |  <- USE
+-------------------------------------------------------------+`,
  handsOn: [
    { cmd: "docker run -d --name grafana -p 3000:3000 grafana/grafana", what: { en: "Start Grafana, then Dashboards → New → Import → ID 1860 ('Node Exporter Full') to see a big community dashboard — and notice how hard it is to read at a glance.", he: "מרימים Grafana, ואז Dashboards ← New ← Import ← ID 1860 ('Node Exporter Full') כדי לראות דשבורד קהילתי גדול – ולשים לב כמה קשה לקרוא אותו במבט אחד." } },
    { cmd: "curl -s -u admin:admin 'http://localhost:3000/api/search?type=dash-db' | jq '.[] | {title, uid}'", what: { en: "List dashboards via the API — the first step to exporting them into git as code.", he: "רשימת דשבורדים דרך ה-API – הצעד הראשון לייצא אותם ל-git כקוד." } },
    { cmd: "curl -s -u admin:admin http://localhost:3000/api/dashboards/uid/YOUR_UID | jq '.dashboard' > checkout-dashboard.json", what: { en: "Export a dashboard's JSON model so it can be reviewed and provisioned from git.", he: "מייצאים את ה-JSON של דשבורד כדי שיעבור review ויוקם מ-git." } }
  ],
  mnemonic: {
    en: "\"Headline, Story, Fine print\": SLO on top, golden signals in the middle, resources at the bottom. And during incidents: \"First mover, what changed, which slice, test it.\"",
    he: "\"כותרת, כתבה, אותיות קטנות\": SLO למעלה, golden signals באמצע, משאבים למטה. ובתקלה: \"מי זז ראשון, מה השתנה, איזו פרוסה, תבדוק.\""
  },
  pitfalls: [
    { en: "Auto-scaled Y axes on ratio panels — tiny wobbles look like disasters, real disasters look like wobbles.", he: "צירי Y עם auto-scale בפאנלים של יחסים – תנודות קטנטנות נראות כמו אסון, ואסונות אמיתיים נראים כמו תנודה." },
    { en: "Blaming the first scary graph you see (CPU, GC) — it's often an effect of the real cause upstream.", he: "להאשים את הגרף המפחיד הראשון שרואים (CPU, GC) – לרוב זו תוצאה של הסיבה האמיתית ב-upstream." },
    { en: "No deploy annotations — you lose the single most useful clue in most incidents.", he: "בלי annotations של deploys – מאבדים את הרמז הכי שימושי ברוב התקלות." },
    { en: "Treating a wall-mounted dashboard as alerting — nobody is watching it at 3 AM.", he: "להתייחס לדשבורד על הקיר כאל alerting – אף אחד לא מסתכל עליו ב-3 בלילה." }
  ],
  interview: [
    {
      q: { en: "How would you design a dashboard for a new service?", he: "איך היית מעצב דשבורד לשירות חדש?" },
      a: { en: "Top-down: first row answers 'are users OK?' with SLO compliance, error budget and burn rate. Second row is RED — request rate, error ratio, latency percentiles with deploy annotations. Third row covers dependencies. Last, collapsed, USE for resources (CPU and throttling, memory vs limit, pools). Templated by service/env, stored as code in git, with links to traces/logs and the runbook.", he: "מלמעלה למטה: השורה הראשונה עונה על 'למשתמשים טוב?' עם עמידה ב-SLO, error budget ו-burn rate. השורה השנייה היא RED – request rate, יחס errors, אחוזוני latency עם annotations של deploys. השורה השלישית מכסה dependencies. אחרונה ומקופלת – USE למשאבים (CPU ו-throttling, זיכרון מול limit, pools). עם template לפי service/env, שמור כקוד ב-git, עם קישורים ל-traces/לוגים ול-runbook." }
    },
    {
      q: { en: "Errors spiked but latency went down. What does that suggest?", he: "ה-errors קפצו אבל ה-latency ירד. מה זה מרמז?" },
      a: { en: "Requests are failing fast — e.g. a bad deploy throwing immediately, a dependency refusing connections, a circuit breaker open, or auth rejecting. Fast failures pull latency percentiles down. Check deploy annotations and split latency by success/failure.", he: "Requests נכשלים מהר – למשל deploy רע שזורק exception מיד, dependency שמסרב לחיבורים, circuit breaker פתוח, או auth שדוחה. כשלים מהירים מורידים את אחוזוני ה-latency. בודקים annotations של deploys ומפצלים latency לפי הצלחה/כשל." }
    }
  ],
  quiz: [
    {
      q: { en: "What belongs in the top row of a service dashboard?", he: "מה צריך להיות בשורה העליונה של דשבורד שירות?" },
      options: [
        { en: "CPU and memory per node", he: "CPU וזיכרון לכל node" },
        { en: "SLO compliance, error budget left and burn rate", he: "עמידה ב-SLO, error budget שנשאר ו-burn rate" },
        { en: "A list of all pods", he: "רשימה של כל הפודים" },
        { en: "Total registered users", he: "סך המשתמשים הרשומים" }
      ],
      answer: 1,
      explain: { en: "The top row should answer 'are users OK?' in 5 seconds. Resources go at the bottom; registered users is a vanity metric.", he: "השורה העליונה צריכה לענות על 'למשתמשים טוב?' תוך 5 שניות. משאבים הולכים למטה; משתמשים רשומים זה vanity metric." }
    },
    {
      q: { en: "A latency heatmap shows two distinct horizontal bands at ~5ms and ~300ms. Most likely?", he: "Heatmap של latency מראה שתי רצועות אופקיות נפרדות ב-~5ms וב-~300ms. מה הכי סביר?" },
      options: [
        { en: "The histogram buckets are misconfigured", he: "ה-buckets של ה-histogram מוגדרים לא נכון" },
        { en: "Network packet loss", he: "איבוד packets ברשת" },
        { en: "Cache hits vs cache misses (bimodal distribution)", he: "Cache hits מול cache misses (התפלגות דו-שיאית)" },
        { en: "Prometheus scrape failures", he: "כשלים ב-scrape של Prometheus" }
      ],
      answer: 2,
      explain: { en: "Two bands means two populations of requests; a fast path and a slow path, classically cache hit vs miss. Percentiles would blur this.", he: "שתי רצועות = שתי אוכלוסיות של requests; מסלול מהיר ומסלול איטי, קלאסית cache hit מול miss. אחוזונים היו מטשטשים את זה." }
    },
    {
      q: { en: "During an incident CPU, GC, memory and DB connections all rose together. Best next step?", he: "באמצע תקלה CPU, GC, זיכרון וחיבורי DB עלו כולם ביחד. מה הצעד הבא הכי טוב?" },
      options: [
        { en: "Find which moved first and what changed (deploys, flags) at that time", he: "למצוא מה זז ראשון ומה השתנה (deploys, flags) באותו זמן" },
        { en: "Double the CPU limits immediately", he: "להכפיל מיד את ה-CPU limits" },
        { en: "Tune GC settings", he: "לכוונן את הגדרות ה-GC" },
        { en: "Add more DB connections to the pool", he: "להוסיף עוד חיבורים ל-DB pool" }
      ],
      answer: 0,
      explain: { en: "Correlated metrics are often all effects of one cause. The earliest mover and the most recent change point to it; the other options treat symptoms.", he: "Metrics שזזים ביחד הם לרוב כולם תוצאות של סיבה אחת. מה שזז ראשון והשינוי האחרון מצביעים עליה; שאר האופציות מטפלות בסימפטומים." }
    }
  ],
  related: ["obs-golden-signals", "obs-alerting", "obs-metrics", "k8s-debugging", "rel-sli-slo-sla"]
});

// ---------------- Glossary ----------------
[
  ["Observability", "The ability to understand a system's internal state from its external outputs (telemetry) and answer new questions without shipping new code.", "היכולת להבין את המצב הפנימי של מערכת מתוך הפלטים החיצוניים שלה (telemetry) ולענות על שאלות חדשות בלי לשחרר קוד חדש.", "obs-intro"],
  ["Monitoring", "Watching predefined signals and thresholds for known failure modes, and alerting on them.", "מעקב אחרי סיגנלים וספים מוגדרים מראש לתקלות מוכרות, והתרעה עליהן.", "obs-intro"],
  ["Continuous profiling", "Always-on, low-overhead sampling of CPU/memory usage by function in production, shown as flame graphs.", "דגימה רציפה ובתקורה נמוכה של שימוש ב-CPU/זיכרון לפי פונקציה בפרודקשן, מוצגת כ-flame graphs.", "obs-intro"],
  ["Time series", "A sequence of (timestamp, value) samples identified by a metric name plus a unique set of label values.", "רצף של דגימות (timestamp, value) שמזוהה לפי שם metric ועוד צירוף ייחודי של ערכי labels.", "obs-metrics"],
  ["Counter", "A metric that only increases (resetting on restart); query it with rate() or increase().", "Metric שרק עולה (ומתאפס בריסטארט); שואלים עליו עם rate() או increase().", "obs-metrics"],
  ["Gauge", "A metric whose value can go up and down, like memory in use or queue depth.", "Metric שהערך שלו יכול לעלות ולרדת, כמו זיכרון בשימוש או עומק תור.", "obs-metrics"],
  ["Histogram", "A metric that counts observations into cumulative buckets, allowing aggregatable percentile estimates via histogram_quantile().", "Metric שסופר תצפיות לתוך buckets מצטברים, ומאפשר הערכת אחוזונים שניתנת לאגרגציה עם histogram_quantile().", "obs-metrics"],
  ["Percentile (p99)", "The value below which a given percentage of observations fall; p99 latency = 99% of requests were faster.", "הערך שמתחתיו נמצא אחוז מסוים מהתצפיות; p99 latency = 99% מה-requests היו מהירים יותר.", "obs-metrics"],
  ["Cardinality", "The number of unique time series a metric produces — the product of its label values. High cardinality kills metric backends.", "מספר ה-time series הייחודיות ש-metric מייצר – המכפלה של ערכי ה-labels. High cardinality הורג backends של metrics.", "obs-metrics"],
  ["PromQL", "Prometheus's query language for selecting and aggregating time series, e.g. sum(rate(http_requests_total[5m])).", "שפת השאילתות של Prometheus לבחירה ואגרגציה של time series, למשל sum(rate(http_requests_total[5m])).", "obs-metrics"],
  ["Structured logging", "Emitting logs as machine-parseable key/value records (usually JSON) instead of free text.", "כתיבת לוגים כרשומות key/value שמכונה יכולה לפרסר (בדרך כלל JSON) במקום טקסט חופשי.", "obs-logs"],
  ["Correlation ID", "A unique ID attached to one request and propagated to all services and log lines so its full journey can be reconstructed.", "מזהה ייחודי שמוצמד ל-request אחד ומועבר לכל השירותים ושורות הלוג כדי שאפשר יהיה לשחזר את כל המסלול שלו.", "obs-logs"],
  ["Log retention", "How long logs are kept in each storage tier (hot, cold, archive); a major cost and compliance lever.", "כמה זמן שומרים לוגים בכל שכבת אחסון (hot, cold, archive); מנוף מרכזי לעלויות ול-compliance.", "obs-logs"],
  ["Span", "One timed unit of work in a trace, with a name, duration, status, attributes and parent span.", "יחידת עבודה אחת עם זמן בתוך trace, עם שם, משך, סטטוס, attributes ו-parent span.", "obs-traces"],
  ["Trace", "The tree of spans sharing one trace ID, representing a single request's path through a distributed system.", "עץ ה-spans שחולקים trace ID אחד, ומייצג את המסלול של request בודד במערכת מבוזרת.", "obs-traces"],
  ["traceparent", "The W3C Trace Context HTTP header carrying version, trace ID, parent span ID and sampling flags between services.", "ה-header של W3C Trace Context שמעביר בין שירותים את הגרסה, ה-trace ID, ה-parent span ID ו-flags של sampling.", "obs-traces"],
  ["Tail sampling", "Deciding which traces to keep after they complete (e.g. all errors and slow traces), usually in the OTel Collector.", "החלטה אילו traces לשמור אחרי שהם הסתיימו (למשל כל ה-errors וה-traces האיטיים), בדרך כלל ב-OTel Collector.", "obs-traces"],
  ["Head sampling", "Deciding at the start of a trace whether to record it, then propagating that decision downstream.", "החלטה בתחילת ה-trace האם להקליט אותו, והעברת ההחלטה הלאה downstream.", "obs-traces"],
  ["OpenTelemetry", "The CNCF vendor-neutral standard (APIs, SDKs, Collector, OTLP) for generating and exporting traces, metrics and logs.", "הסטנדרט הניטרלי של CNCF (APIs, SDKs, Collector, OTLP) לייצור וייצוא של traces, metrics ולוגים.", "obs-traces"],
  ["OTLP", "OpenTelemetry Protocol for shipping telemetry; gRPC on port 4317, HTTP on 4318.", "הפרוטוקול של OpenTelemetry לשליחת telemetry; gRPC בפורט 4317, HTTP בפורט 4318.", "obs-traces"],
  ["Exemplar", "A sample trace ID attached to a metric data point (e.g. a histogram bucket), linking metrics directly to traces.", "Trace ID לדוגמה שמוצמד לנקודת מידע של metric (למשל bucket של histogram), ומקשר metrics ישירות ל-traces.", "obs-traces"],
  ["Golden signals", "Latency, Traffic, Errors and Saturation — the four key signals for user-facing systems (Google SRE).", "Latency, Traffic, Errors ו-Saturation – ארבעת הסיגנלים המרכזיים למערכות שפונות למשתמשים (Google SRE).", "obs-golden-signals"],
  ["RED method", "Rate, Errors, Duration — the standard three metrics for every request-driven service.", "Rate, Errors, Duration – שלושת ה-metrics הסטנדרטיים לכל שירות שמונע על ידי requests.", "obs-golden-signals"],
  ["USE method", "Utilization, Saturation, Errors — a checklist for every resource (CPU, memory, disk, network, pools).", "Utilization, Saturation, Errors – צ'קליסט לכל משאב (CPU, זיכרון, דיסק, רשת, pools).", "obs-golden-signals"],
  ["Saturation", "How full a resource is, typically visible as queued or waiting work; a leading indicator of latency and errors.", "כמה משאב מלא, בדרך כלל נראה כעבודה שממתינה בתור; indicator מקדים של latency ו-errors.", "obs-golden-signals"],
  ["Burn rate", "How fast an error budget is being consumed relative to the SLO; 1 = exactly on budget, 14.4 = 2% of a 30-day budget per hour.", "כמה מהר ה-error budget נשרף ביחס ל-SLO; 1 = בדיוק לפי התקציב, 14.4 = 2% מ-budget של 30 יום בשעה.", "obs-alerting"],
  ["Alert fatigue", "Desensitization caused by too many noisy or non-actionable alerts, leading responders to miss real incidents.", "קהות חושים שנגרמת מיותר מדי alerts רועשים או לא ניתנים לפעולה, שגורמת לתורנים לפספס תקלות אמיתיות.", "obs-alerting"],
  ["Runbook", "A document linked from an alert explaining what it means, how to diagnose it and how to mitigate it.", "מסמך שמקושר מ-alert ומסביר מה הוא אומר, איך מאבחנים ואיך עושים mitigation.", "obs-alerting"],
  ["Alertmanager", "Prometheus component that deduplicates, groups, routes, inhibits and silences alerts before notifying receivers.", "רכיב של Prometheus שעושה dedup, grouping, routing, inhibition ו-silencing ל-alerts לפני שליחה ל-receivers.", "obs-alerting"],
  ["Heatmap", "A panel showing the full latency distribution over time (time × bucket, color = count), revealing bimodal patterns percentiles hide.", "פאנל שמציג את כל התפלגות ה-latency לאורך זמן (זמן × bucket, צבע = כמות), וחושף דפוסים דו-שיאיים שאחוזונים מסתירים.", "obs-dashboards"]
].forEach(([term, en, he, lesson]) =>
  window.INFRA.glossary.push({ term, track: "observability", def: { en, he }, lesson }));
