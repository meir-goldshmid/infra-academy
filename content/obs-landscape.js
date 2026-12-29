window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "obs-landscape",
  track: "observability",
  order: 8,
  icon: "🗺️",
  level: 2,
  minutes: 23,
  title: {
    en: "The Observability Landscape: Every Tool, Its Alternatives, and When to Pick Which",
    he: "מפת ה-observability: כל כלי, החלופות שלו, ומתי לבחור במה"
  },
  tldr: {
    en: "Every observability stack is the same four layers (instrument, collect, store, query) times five signals (metrics, logs, traces, profiles, plus the agents that move them). Instrument with OpenTelemetry and ship through a Collector, and the backend becomes a choice you can change: SaaS (Datadog, New Relic, Dynatrace) for zero ops, LGTM (Loki, Grafana, Tempo, Mimir) for open source at scale, ClickHouse-based (SigNoz, ClickStack) for cheap high-cardinality SQL, or your cloud's managed services for a small team on one cloud.",
    he: "כל stack של observability בנוי מאותן ארבע שכבות (instrumentation, איסוף, אחסון, תשאול) כפול חמישה סיגנלים (metrics, logs, traces, profiles, ועוד ה-agents שמזיזים אותם). תעשה instrumentation עם OpenTelemetry ותשלח הכול דרך Collector, וה-backend הופך לבחירה שאפשר לשנות: SaaS כמו Datadog, New Relic או Dynatrace בשביל אפס ops, ה-LGTM stack (Loki, Grafana, Tempo, Mimir) בשביל open source בקנה מידה, פתרון מבוסס ClickHouse כמו SigNoz או ClickStack בשביל SQL זול על cardinality גבוה, או השירותים המנוהלים של הענן שלך לצוות קטן על ענן אחד."
  },
  intro: {
    en: `<p>You join a company and ask where the logs are. One team says Datadog, another says Loki, and the security team says Splunk. Metrics are in Prometheus, except for the ones in CloudWatch. Somebody has just proposed SigNoz, and on Thursday there's a meeting to "choose one observability tool". The list of names is long, and most of them seem to do the same thing.</p>
<p>It gets easier once you stop comparing names and start asking which job each tool does. This lesson is a map: what every tool is, what it costs you, and when to pick it, with a link to the lesson that goes deep. By the end you'll be able to go into that meeting with four questions and a recommendation, and with one rule that keeps the choice reversible.</p>`,
    he: `<p>אתה מצטרף לחברה ושואל איפה הלוגים. צוות אחד אומר Datadog, צוות אחר אומר Loki, וצוות ה-security אומר Splunk. ה-metrics נמצאים ב-Prometheus, חוץ מאלה שב-CloudWatch. מישהו הציע עכשיו את SigNoz, וביום חמישי יש ישיבה כדי "לבחור כלי observability אחד". רשימת השמות ארוכה, ונראה שרובם עושים אותו דבר.</p>
<p>זה נעשה קל יותר כשמפסיקים להשוות שמות ומתחילים לשאול איזה תפקיד כל כלי ממלא. השיעור הזה הוא מפה: מה כל כלי עושה, כמה הוא עולה לך ומתי לבחור בו, עם קישור לשיעור שנכנס לעומק. בסוף תוכל להגיע לישיבה הזאת עם ארבע שאלות והמלצה, ועם כלל אחד שמשאיר את הבחירה הפיכה.</p>`
  },
  analogy: {
    en: "Think of a city's water system. Pipes in every building (SDKs) feed street mains (agents and Collectors) that lead to reservoirs (backends) and a control room (Grafana or a vendor UI). You can swap a reservoir without re-plumbing every building, as long as the pipes use a standard fitting. OpenTelemetry is that standard fitting. Most of this lesson is a catalogue of reservoirs and mains, and the advice to never weld a building directly to one reservoir.",
    he: "תחשוב על מערכת המים של עיר. צינורות בכל בניין (SDKs) מזינים את הקווים הראשיים ברחוב (agents ו-Collectors), שמובילים למאגרים (backends) ולחדר בקרה (Grafana או ה-UI של ה-vendor). אפשר להחליף מאגר בלי להחליף את הצנרת בכל בניין, כל עוד הצינורות משתמשים במחבר סטנדרטי. OpenTelemetry הוא המחבר הסטנדרטי הזה. רוב השיעור הזה הוא קטלוג של מאגרים וקווים ראשיים, ועצה אחת: אף פעם אל תלחים בניין ישירות למאגר אחד."
  },
  sections: [
    {
      h: { en: "Four layers, and one rule that keeps you free", he: "ארבע שכבות, וכלל אחד ששומר עליך חופשי" },
      body: {
        en: `<p>Every observability stack, whatever its logo, does four jobs. It instruments the apps, collects the data, stores it, and lets you query it and act on it:</p>
<table>
<tr><th>Layer</th><th>What lives there</th><th>Deep lesson</th></tr>
<tr><td>Instrument</td><td>OTel SDKs, vendor tracers, eBPF auto-instrumentation, Prometheus client libraries</td><td><a href="#/lesson/obs-traces">Distributed Tracing &amp; OpenTelemetry</a>, <a href="#/lesson/ebpf-ecosystem">The eBPF Ecosystem in Practice</a></td></tr>
<tr><td>Collect</td><td>OTel Collector, Grafana Alloy, Fluent Bit, Vector, vendor agents</td><td><a href="#/lesson/obs-otel-collector">OpenTelemetry Collector &amp; Sampling</a>, <a href="#/lesson/obs-logging-pipeline">Logging Pipelines at Scale</a></td></tr>
<tr><td>Store</td><td>TSDBs, log stores, trace stores, profile stores</td><td><a href="#/lesson/obs-prometheus-deep">Prometheus in Production</a>, <a href="#/lesson/db-time-series">Time-Series Databases</a></td></tr>
<tr><td>Query and act</td><td>Grafana or vendor UI, alerting, SLOs</td><td><a href="#/lesson/obs-slo-as-code">SLOs as Code</a>, <a href="#/lesson/k8s-cluster-observability">Cluster Observability</a></td></tr>
</table>
<p>Place each name from the opening story in a row, and the picture clears up. Loki and Splunk compete with each other, while an OTel SDK and Grafana don't compete at all. If a signal itself is new to you, start with the basics of <a href="#/lesson/obs-metrics">metrics</a>, <a href="#/lesson/obs-logs">logs</a> and <a href="#/lesson/obs-traces">traces</a>.</p>
<p><strong>The one rule that keeps you portable:</strong> instrument with OpenTelemetry SDKs (or eBPF), send OTLP to a Collector you own, and let the Collector talk to the backend. This is what it looks like while you run two backends side by side:</p>
<pre>exporters:
  otlp_http/selfhosted:              # LGTM or ClickHouse-based gateway
    endpoint: http://otel-gateway.observability:4318
  datadog:                          # contrib exporter, during a dual run
    api:
      key: \${env:DD_API_KEY}
      site: datadoghq.eu
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp_http/selfhosted, datadog]
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp_http/selfhosted, datadog]</pre>
<p>Each pipeline has two exporters, so both backends receive the same data. Switching or adding a backend is a change in the <code>exporters</code> block, not a code change in 200 services. That lowers the stakes of everything below: you're choosing a backend for now, not forever.</p>
<p>Let's go through the store layer, one signal at a time, starting with metrics.</p>`,
        he: `<p>כל stack של observability, לא משנה איזה לוגו יש עליו, עושה ארבע עבודות. הוא מוסיף instrumentation לאפליקציות, אוסף את הנתונים, שומר אותם, ומאפשר לתשאל אותם ולפעול לפיהם:</p>
<table>
<tr><th>שכבה</th><th>מה יושב בה</th><th>שיעור לעומק</th></tr>
<tr><td>Instrumentation</td><td>SDKs של OTel, tracers של vendors, instrumentation אוטומטי עם eBPF, ספריות client של Prometheus</td><td><a href="#/lesson/obs-traces">Distributed Tracing ו-OpenTelemetry</a>, <a href="#/lesson/ebpf-ecosystem">The eBPF Ecosystem in Practice</a></td></tr>
<tr><td>איסוף</td><td>OTel Collector, Grafana Alloy, Fluent Bit, Vector, agents של vendors</td><td><a href="#/lesson/obs-otel-collector">OpenTelemetry Collector ו-sampling</a>, <a href="#/lesson/obs-logging-pipeline">Logging Pipelines at Scale</a></td></tr>
<tr><td>אחסון</td><td>TSDBs, אחסון ל-logs, ל-traces ול-profiles</td><td><a href="#/lesson/obs-prometheus-deep">Prometheus בפרודקשן</a>, <a href="#/lesson/db-time-series">Time-Series Databases</a></td></tr>
<tr><td>תשאול ופעולה</td><td>Grafana או UI של vendor, alerting ו-SLOs</td><td><a href="#/lesson/obs-slo-as-code">SLOs as Code</a>, <a href="#/lesson/k8s-cluster-observability">Cluster Observability</a></td></tr>
</table>
<p>שים כל שם מהסיפור שפתח את השיעור בשורה שלו, והתמונה מתבהרת. Loki ו-Splunk מתחרים זה בזה, אבל SDK של OTel ו-Grafana בכלל לא מתחרים. אם אחד הסיגנלים חדש לך, התחל מהיסודות של <a href="#/lesson/obs-metrics">metrics</a>, של <a href="#/lesson/obs-logs">לוגים</a> ושל <a href="#/lesson/obs-traces">traces</a>.</p>
<p><strong>הכלל האחד ששומר עליך נייד:</strong> עשה instrumentation עם ה-SDKs של OpenTelemetry (או עם eBPF), שלח OTLP ל-Collector שבבעלותך, ותן ל-Collector לדבר עם ה-backend. כך זה נראה כשמריצים שני backends זה לצד זה:</p>
<pre>exporters:
  otlp_http/selfhosted:              # LGTM or ClickHouse-based gateway
    endpoint: http://otel-gateway.observability:4318
  datadog:                          # contrib exporter, during a dual run
    api:
      key: \${env:DD_API_KEY}
      site: datadoghq.eu
service:
  pipelines:
    traces:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp_http/selfhosted, datadog]
    metrics:
      receivers: [otlp]
      processors: [memory_limiter, batch]
      exporters: [otlp_http/selfhosted, datadog]</pre>
<p>בכל pipeline יש שני exporters, ולכן שני ה-backends מקבלים את אותם נתונים. החלפה או הוספה של backend היא שינוי בבלוק ה-<code>exporters</code>, ולא שינוי קוד ב-200 services. זה מוריד את הלחץ מכל מה שבא בהמשך: אתה בוחר backend לעכשיו, לא לנצח.</p>
<p>נעבור על שכבת האחסון, סיגנל אחרי סיגנל, ונתחיל ב-metrics.</p>`
      }
    },
    {
      h: { en: "Where do metrics go?", he: "לאן הולכים ה-metrics?" },
      body: {
        en: `<p>Almost everything here speaks Prometheus, so your queries and dashboards mostly survive a move. The first question is whether you run the storage yourself. If you do, these are the <strong>self-hosted, Prometheus-compatible</strong> options, which all speak PromQL or a superset of it:</p>
<table>
<tr><th>Tool</th><th>What it is</th><th>Ops burden</th><th>Pick it when</th></tr>
<tr><td>Prometheus</td><td>Pull scraper, local TSDB, rules. Agent mode (<code>--agent</code>) only scrapes and remote_writes</td><td>Low, but one node, local disk</td><td>Every cluster starts here; Agent mode at the edge when storage lives elsewhere</td></tr>
<tr><td>Thanos</td><td>Sidecar or Receive, object storage, global querier, compactor</td><td>Medium-high</td><td>You already run many Prometheus servers and want a global view and cheap long retention</td></tr>
<tr><td>Grafana Mimir</td><td>Multi-tenant, horizontally scalable TSDB on object storage; 3.0 made Kafka-based ingest storage the preferred architecture</td><td>High (many components)</td><td>A large multi-tenant metrics platform in a Grafana-centric org</td></tr>
<tr><td>Cortex</td><td>The project Mimir forked from; still a CNCF incubating project with releases</td><td>High</td><td>You already run it; new builds usually pick Mimir or VictoriaMetrics</td></tr>
<tr><td>VictoriaMetrics</td><td>Single binary or a cluster (vminsert, vmselect, vmstorage); MetricsQL</td><td>Low</td><td>High cardinality on a budget with a small team</td></tr>
</table>
<p>Read the ops column before the last one. Every cluster starts with a plain Prometheus, and the other rows answer one question: what do you do when one node and one disk are no longer enough? How to run it in production is in <a href="#/lesson/obs-prometheus-deep">Prometheus in production</a>.</p>
<p>If you'd rather not run storage at all, there are <strong>managed and SaaS</strong> options:</p>
<table>
<tr><th>Option</th><th>What it is</th><th>Pick it when</th></tr>
<tr><td>Amazon Managed Service for Prometheus</td><td>Managed remote_write target and PromQL API, billed on samples ingested, query samples and storage</td><td>You are on AWS and don't want to run a TSDB</td></tr>
<tr><td>Azure Monitor managed service for Prometheus</td><td>Stores in an Azure Monitor workspace; AKS add-on collects; Azure Managed Grafana on top</td><td>AKS shops</td></tr>
<tr><td>Google Cloud Managed Service for Prometheus</td><td>PromQL on Google's Monarch backend, with managed collection on GKE</td><td>GKE shops</td></tr>
<tr><td>Datadog, New Relic, Dynatrace</td><td>All-in-one SaaS: metrics, logs, APM, RUM in one correlated UI</td><td>No platform team and APM matters more than metric cost</td></tr>
<tr><td>Chronosphere</td><td>SaaS built for very high metric volume with strong aggregation and cost controls; part of Palo Alto Networks since January 2026</td><td>Huge metric volume, you want managed and want to cut series before they are stored</td></tr>
</table>
<blockquote>💡 Real world: the managed Prometheus services remove the storage on-call, not the cardinality problem. They bill per sample, so a <code>pod</code> label on a histogram costs you there too.</blockquote>
<p>With metrics the choice is mostly about scale. With logs it's about how you search.</p>`,
        he: `<p>כמעט כל מה שכאן מדבר Prometheus, ולכן השאילתות וה-dashboards שלך ברובם שורדים מעבר. השאלה הראשונה היא אם אתה מריץ את האחסון בעצמך. אם כן, אלה האפשרויות ב-<strong>self-hosted שתואמות Prometheus</strong>, וכולן מדברות PromQL או superset שלו:</p>
<table>
<tr><th>כלי</th><th>מה זה</th><th>עומס ops</th><th>מתי לבחור</th></tr>
<tr><td>Prometheus</td><td>Scraper במודל pull, TSDB מקומי ו-rules. ב-Agent mode (<code>--agent</code>) הוא רק עושה scrape ו-remote_write</td><td>נמוך, אבל node אחד ודיסק מקומי</td><td>כל cluster מתחיל כאן. Agent mode בקצה, כשהאחסון יושב במקום אחר</td></tr>
<tr><td>Thanos</td><td>Sidecar או Receive, object storage, querier גלובלי ו-compactor</td><td>בינוני-גבוה</td><td>כבר יש לך הרבה שרתי Prometheus ואתה רוצה view גלובלי ו-retention ארוך וזול</td></tr>
<tr><td>Grafana Mimir</td><td>TSDB עם multi-tenancy ו-scale אופקי על object storage. בגרסה 3.0 ה-ingest storage מבוסס Kafka הפך לארכיטקטורה המועדפת</td><td>גבוה (הרבה רכיבים)</td><td>Platform גדול של metrics עם multi-tenancy, בארגון שמרוכז סביב Grafana</td></tr>
<tr><td>Cortex</td><td>הפרויקט ש-Mimir התפצל ממנו. עדיין פרויקט incubating ב-CNCF ועדיין מוציא גרסאות</td><td>גבוה</td><td>כבר יש לך אותו. בהקמה חדשה בדרך כלל בוחרים Mimir או VictoriaMetrics</td></tr>
<tr><td>VictoriaMetrics</td><td>Binary אחד או cluster (vminsert, vmselect, vmstorage), עם MetricsQL</td><td>נמוך</td><td>Cardinality גבוה בתקציב נמוך ועם צוות קטן</td></tr>
</table>
<p>קרא את העמודה של עומס ה-ops לפני האחרונה. כל cluster מתחיל עם Prometheus רגיל, ושאר השורות עונות על שאלה אחת: מה עושים כש-node אחד ודיסק אחד כבר לא מספיקים? איך מריצים אותו בפרודקשן תמצא בשיעור על <a href="#/lesson/obs-prometheus-deep">Prometheus בפרודקשן</a>.</p>
<p>אם אתה מעדיף לא להריץ אחסון בכלל, יש אפשרויות של <strong>שירות מנוהל ו-SaaS</strong>:</p>
<table>
<tr><th>אפשרות</th><th>מה זה</th><th>מתי לבחור</th></tr>
<tr><td>Amazon Managed Service for Prometheus</td><td>יעד מנוהל ל-remote_write ו-API של PromQL. החיוב לפי samples שנקלטו, samples שנסרקו בשאילתות, ואחסון</td><td>אתה ב-AWS ולא רוצה להריץ TSDB</td></tr>
<tr><td>Azure Monitor managed service for Prometheus</td><td>שומר ב-Azure Monitor workspace, add-on של AKS אוסף, ו-Azure Managed Grafana מעל</td><td>ארגונים שרצים על AKS</td></tr>
<tr><td>Google Cloud Managed Service for Prometheus</td><td>PromQL מעל Monarch, ה-backend של Google, עם איסוף מנוהל ב-GKE</td><td>ארגונים שרצים על GKE</td></tr>
<tr><td>Datadog, New Relic, Dynatrace</td><td>SaaS שעושה הכול: metrics, logs, APM ו-RUM ב-UI אחד מקושר</td><td>אין לך צוות platform, ו-APM חשוב לך יותר מהעלות של metrics</td></tr>
<tr><td>Chronosphere</td><td>SaaS שנבנה לנפחי metrics עצומים, עם aggregation ובקרת עלויות חזקים. חלק מ-Palo Alto Networks מינואר 2026</td><td>נפח metrics עצום, אתה רוצה שירות מנוהל ורוצה לחתוך series לפני שהם נשמרים</td></tr>
</table>
<blockquote>💡 מהשטח: שירותי ה-Prometheus המנוהלים מורידים ממך את ה-on-call של האחסון, לא את בעיית ה-cardinality. החיוב הוא לפי sample, ולכן label של <code>pod</code> על histogram יעלה לך כסף גם שם.</blockquote>
<p>ב-metrics הבחירה היא בעיקר עניין של קנה מידה. בלוגים היא עניין של איך מחפשים.</p>`
      }
    },
    {
      h: { en: "Where do logs go?", he: "לאן הולכים הלוגים?" },
      body: {
        en: `<p>The big split is what gets indexed. Some stores index only labels, which is cheap but needs good labels. Others index every word, which gives fast search at a high price. Columnar stores such as ClickHouse are a third way:</p>
<table>
<tr><th>Tool</th><th>What it is</th><th>Cost and ops</th><th>Pick it when</th></tr>
<tr><td>Grafana Loki</td><td>Indexes labels only; compressed chunks in object storage; LogQL</td><td>Cheap storage; slow on needle-in-haystack search over huge ranges</td><td>Kubernetes logs, Grafana stack, cost first</td></tr>
<tr><td>Elasticsearch / OpenSearch</td><td>Full-text inverted index; OpenSearch is the Apache 2.0 fork, now under the Linux Foundation</td><td>RAM and disk heavy; shard and index lifecycle ops</td><td>Full-text search, security analytics, a team that already knows it</td></tr>
<tr><td>SigNoz, ClickStack</td><td>Columnar ClickHouse storage. SigNoz is OTel-native for all signals; ClickStack (formerly HyperDX) is ClickHouse + the HyperDX UI + an OTel Collector</td><td>Excellent compression; you run ClickHouse or buy it managed</td><td>High volume, high-cardinality fields, SQL access</td></tr>
<tr><td>Splunk</td><td>Enterprise search, SPL, SIEM; owned by Cisco</td><td>The most expensive per GB</td><td>Security and compliance already standardised on it</td></tr>
<tr><td>CloudWatch Logs, Azure Log Analytics, Cloud Logging</td><td>The cloud's built-in log store with its own query language (Logs Insights, KQL, Log Analytics SQL)</td><td>Zero ops; ingestion per GB adds up</td><td>Small team on one cloud, or cloud audit logs</td></tr>
</table>
<p>This explains the three answers in the opening story. The app team searches by service and time, which suits Loki. The security team searches for one string across everything, which suits Splunk. Neither is wrong. How to build the pipeline in front of any of them is in <a href="#/lesson/obs-logging-pipeline">logging pipelines</a>.</p>
<p>You may also run into <strong>Quickwit</strong>, a Rust search engine on object storage. Datadog acquired it in January 2025. The team now builds Datadog products, and the open-source engine was promised an Apache 2.0 relicense. If you already run it, that's fine, but it's a risky foundation for a new platform.</p>
<p>Logs tell you what one service said. To follow a request across services, you need the next signal.</p>`,
        he: `<p>הפיצול הגדול הוא מה מאונדקס. יש כלים שמאנדקסים רק labels, וזה זול אבל דורש labels טובים. אחרים מאנדקסים כל מילה, וזה נותן חיפוש מהיר במחיר גבוה. אחסון עמודתי כמו ClickHouse הוא דרך שלישית:</p>
<table>
<tr><th>כלי</th><th>מה זה</th><th>עלות ו-ops</th><th>מתי לבחור</th></tr>
<tr><td>Grafana Loki</td><td>מאנדקס רק labels, שומר chunks דחוסים ב-object storage, ושפת השאילתות היא LogQL</td><td>אחסון זול. איטי בחיפוש מחט בערימת שחת על טווחים ענקיים</td><td>Logs של Kubernetes, ה-stack של Grafana, כשהעלות קודמת לכול</td></tr>
<tr><td>Elasticsearch / OpenSearch</td><td>Inverted index ל-full-text. OpenSearch הוא ה-fork ברישיון Apache 2.0, היום תחת ה-Linux Foundation</td><td>כבד ב-RAM ובדיסק, ודורש ops של shards ו-index lifecycle</td><td>חיפוש full-text, security analytics, צוות שכבר מכיר אותו</td></tr>
<tr><td>SigNoz, ClickStack</td><td>אחסון עמודתי ב-ClickHouse. SigNoz בנוי סביב OTel לכל הסיגנלים. ClickStack (לשעבר HyperDX) הוא ClickHouse, ה-UI של HyperDX ו-OTel Collector</td><td>דחיסה מצוינת. אתה מריץ ClickHouse או קונה אותו מנוהל</td><td>נפח גבוה, שדות עם cardinality גבוה, גישה ב-SQL</td></tr>
<tr><td>Splunk</td><td>חיפוש ארגוני, SPL ו-SIEM, בבעלות Cisco</td><td>היקר ביותר לכל GB</td><td>ה-security וה-compliance כבר סטנדרטיים עליו</td></tr>
<tr><td>CloudWatch Logs, Azure Log Analytics, Cloud Logging</td><td>אחסון הלוגים המובנה של הענן, עם שפת שאילתות משלו (Logs Insights, KQL, ו-SQL ב-Log Analytics של Google)</td><td>אפס ops, אבל ה-ingestion לפי GB מצטבר</td><td>צוות קטן על ענן אחד, או audit logs של הענן</td></tr>
</table>
<p>זה מסביר את שלוש התשובות בסיפור שפתח את השיעור. צוות האפליקציה מחפש לפי שירות וזמן, ולזה Loki מתאים. צוות ה-security מחפש מחרוזת אחת בתוך הכול, ולזה Splunk מתאים. אף אחד מהם לא טועה. איך בונים את ה-pipeline שלפני כל אחד מהם תמצא בשיעור על <a href="#/lesson/obs-logging-pipeline">logging pipelines</a>.</p>
<p>אולי תיתקל גם ב-<strong>Quickwit</strong>, מנוע חיפוש ב-Rust מעל object storage. חברת Datadog רכשה אותו בינואר 2025. הצוות בונה היום מוצרים של Datadog, והובטח שהמנוע ב-open source יעבור לרישיון Apache 2.0. אם הוא כבר רץ אצלך, אין בעיה, אבל כבסיס ל-platform חדש זה סיכון.</p>
<p>לוגים מספרים מה שירות אחד אמר. כדי לעקוב אחרי בקשה בין שירותים, צריך את הסיגנל הבא.</p>`
      }
    },
    {
      h: { en: "Following a request, then a function: traces and profiles", he: "לעקוב אחרי בקשה, ואז אחרי פונקציה: traces ו-profiles" },
      body: {
        en: `<p>A <strong>trace</strong> shows where a request spent its time across services. The stores differ in how they let you find the interesting ones:</p>
<table>
<tr><th>Tool</th><th>What it is</th><th>Pick it when</th></tr>
<tr><td>Grafana Tempo</td><td>Trace store on object storage, lookup by trace id plus TraceQL; links to Loki and Mimir via exemplars</td><td>LGTM stack, lots of traces, low cost</td></tr>
<tr><td>Jaeger v2</td><td>Rebuilt on the OTel Collector framework (receivers, processors, exporters); pluggable storage such as Elasticsearch/OpenSearch or Cassandra. Jaeger v1 reached end of life on December 31, 2025</td><td>CNCF open source tracing with a familiar UI; migrate any v1 install</td></tr>
<tr><td>Zipkin</td><td>The original open-source tracer; B3 headers came from it</td><td>Only where it already runs; new work uses OTel and W3C Trace Context</td></tr>
<tr><td>Vendor APM (Datadog, New Relic, Dynatrace, Splunk, Elastic)</td><td>Service maps, code-level views, correlation with logs and metrics</td><td>You pay for on-call speed; watch per-host and per-span billing</td></tr>
<tr><td>Honeycomb</td><td>Query engine for wide, high-cardinality events; billed on events</td><td>Debugging unknown-unknowns in a team that emits rich spans</td></tr>
</table>
<p>If you still run Jaeger v1 or Zipkin, plan the move, because new instrumentation speaks OTel. The concepts, and how to sample, are in <a href="#/lesson/obs-traces">distributed tracing</a>.</p>
<p>A trace stops at the border of a function. <strong>Profiles</strong> continue from there, and show where CPU and memory go, per function, all the time:</p>
<table>
<tr><th>Tool</th><th>What it is</th><th>Pick it when</th></tr>
<tr><td>Grafana Pyroscope</td><td>Continuous profiling database; SDKs or eBPF collection through Alloy; flame graphs in Grafana</td><td>You already run Grafana</td></tr>
<tr><td>Parca</td><td>Open-source continuous profiler with an eBPF agent, by Polar Signals</td><td>Zero-instrumentation profiling of a whole node</td></tr>
<tr><td>OTel Profiles</td><td>The fourth OTel signal, public Alpha since March 2026; the eBPF profiler runs as a Collector receiver</td><td>To experiment; not for critical production while it is Alpha</td></tr>
</table>
<p>This is the youngest signal of the four, and the last row shows it: try OTel Profiles, but don't build production on an Alpha.</p>
<p>You now know where the data can live. Something still has to carry it there.</p>`,
        he: `<p>ה-<strong>trace</strong> מראה איפה בקשה בילתה את הזמן שלה בין השירותים. הכלים נבדלים בדרך שבה הם מאפשרים למצוא את ה-traces המעניינים:</p>
<table>
<tr><th>כלי</th><th>מה זה</th><th>מתי לבחור</th></tr>
<tr><td>Grafana Tempo</td><td>אחסון traces על object storage, חיפוש לפי trace id ו-TraceQL. מקושר ל-Loki ול-Mimir דרך exemplars</td><td>LGTM stack, הרבה traces, עלות נמוכה</td></tr>
<tr><td>Jaeger v2</td><td>נבנה מחדש על ה-framework של OTel Collector (receivers, processors, exporters), עם אחסון נשלף כמו Elasticsearch, OpenSearch או Cassandra. ל-Jaeger v1 נגמרה התמיכה ב-31 בדצמבר 2025</td><td>Tracing של CNCF ב-open source עם UI מוכר. כל התקנה של v1 צריכה מיגרציה</td></tr>
<tr><td>Zipkin</td><td>ה-tracer המקורי ב-open source, וממנו הגיעו ה-headers של B3</td><td>רק איפה שהוא כבר רץ. עבודה חדשה הולכת ל-OTel ול-W3C Trace Context</td></tr>
<tr><td>APM של vendor (Datadog, New Relic, Dynatrace, Splunk, Elastic)</td><td>Service maps, תצוגה ברמת הקוד, קורלציה עם logs ו-metrics</td><td>אתה משלם על מהירות ה-on-call. שים לב לחיוב לפי host ולפי span</td></tr>
<tr><td>Honeycomb</td><td>מנוע שאילתות ל-events רחבים עם cardinality גבוה, והחיוב לפי events</td><td>דיבאג של unknown-unknowns בצוות ששולח spans עשירים</td></tr>
</table>
<p>אם עדיין רצים אצלך Jaeger v1 או Zipkin, תכנן את המעבר, כי instrumentation חדש מדבר OTel. המושגים, ואיך עושים sampling, נמצאים בשיעור על <a href="#/lesson/obs-traces">distributed tracing</a>.</p>
<p>ה-trace נעצר בגבול של הפונקציה. ה-<strong>profiles</strong> ממשיכים משם, ומראים לאן הולכים ה-CPU והזיכרון, לפי פונקציה, כל הזמן:</p>
<table>
<tr><th>כלי</th><th>מה זה</th><th>מתי לבחור</th></tr>
<tr><td>Grafana Pyroscope</td><td>Database ל-continuous profiling. איסוף דרך SDKs או eBPF עם Alloy, ו-flame graphs ב-Grafana</td><td>כבר יש לך Grafana</td></tr>
<tr><td>Parca</td><td>Continuous profiler ב-open source עם agent מבוסס eBPF, של Polar Signals</td><td>Profiling של node שלם בלי לגעת בקוד</td></tr>
<tr><td>OTel Profiles</td><td>הסיגנל הרביעי של OTel, ב-public Alpha ממרץ 2026. ה-eBPF profiler רץ כ-receiver בתוך ה-Collector</td><td>לניסויים. לא ל-production קריטי כל עוד הוא ב-Alpha</td></tr>
</table>
<p>זה הסיגנל הצעיר מבין הארבעה, והשורה האחרונה מראה את זה: נסה את OTel Profiles, אבל אל תבנה production על Alpha.</p>
<p>עכשיו אתה יודע איפה הנתונים יכולים לגור. משהו עוד צריך להביא אותם לשם.</p>`
      }
    },
    {
      h: { en: "What carries the data: collectors and agents", he: "מה נושא את הנתונים: collectors ו-agents" },
      body: {
        en: `<p>You'll touch this layer less often than the dashboards, but it decides how portable you are. An agent that speaks only one vendor's language ties you to that vendor, whatever your SDKs do:</p>
<table>
<tr><th>Agent</th><th>What it is</th><th>Pick it when</th></tr>
<tr><td>OTel Collector</td><td>Vendor-neutral receivers, processors, exporters. Core and contrib builds, vendor distros (ADOT, EDOT and others), or your own build with the builder (ocb)</td><td>Default for all signals</td></tr>
<tr><td>Grafana Alloy</td><td>Grafana's OTel Collector distribution with native Prometheus and Loki pipelines; replaced Grafana Agent (EOL November 1, 2025) and Promtail</td><td>Any LGTM or Grafana Cloud setup</td></tr>
<tr><td>Fluent Bit</td><td>Tiny C agent, CNCF graduated; logs first, also metrics and traces</td><td>Node log agent with a small footprint</td></tr>
<tr><td>Fluentd</td><td>Ruby, huge plugin ecosystem; still released, with LTS packages</td><td>Keep as an aggregator if you have it; new node agents use Fluent Bit</td></tr>
<tr><td>Vector</td><td>Rust pipeline by Datadog with the VRL transform language</td><td>Heavy log routing, parsing and redaction</td></tr>
<tr><td>Promtail</td><td>Loki's old agent: <strong>end of life since March 2, 2026</strong></td><td>Never for new work; migrate with <code>alloy convert</code></td></tr>
<tr><td>Datadog Agent</td><td>Required for Datadog-only features; accepts OTLP</td><td>You are on Datadog</td></tr>
</table>
<p>For new work the choice is short. Take the OTel Collector by default, Alloy if you live in the Grafana world, and Fluent Bit when you only need a small log agent. Two names in the table are warnings: Grafana Agent and Promtail are both past end of life. The <a href="#/lesson/obs-otel-collector">OpenTelemetry Collector lesson</a> shows how to configure and scale one.</p>
<p>Two newer developments are worth knowing.</p>
<p><strong>eBPF auto-instrumentation</strong> collects telemetry from the kernel, without touching the app. Grafana donated Beyla to OpenTelemetry in 2025 as <strong>OpenTelemetry eBPF Instrumentation (OBI)</strong>, which has reached v1.0, and Beyla continues as Grafana's distribution of it. You get RED metrics and spans for HTTP and gRPC with no code change, but no business attributes from inside the process. Use it for coverage on day one, and add SDKs where you need depth. More in <a href="#/lesson/ebpf-ecosystem">the eBPF ecosystem</a>.</p>
<p><strong>OpAMP</strong> (Open Agent Management Protocol, spec in Beta) manages a fleet of Collectors: remote config, health and upgrades, through an OpAMP extension or supervisor. Grafana's Fleet Management speaks it. It's worth the effort once you run hundreds of agents.</p>
<p>You have all the parts. Do you buy them assembled, or build?</p>`,
        he: `<p>בשכבה הזאת תיגע פחות מאשר ב-dashboards, אבל היא קובעת כמה אתה נייד. agent שמדבר רק בשפה של vendor אחד קושר אותך אליו, לא משנה מה ה-SDKs שלך עושים:</p>
<table>
<tr><th>Agent</th><th>מה זה</th><th>מתי לבחור</th></tr>
<tr><td>OTel Collector</td><td>Receivers, processors ו-exporters בלי תלות ב-vendor. יש build של core ושל contrib, הפצות של vendors (ADOT, EDOT ועוד), או build משלך עם ה-builder (ocb)</td><td>ברירת המחדל לכל הסיגנלים</td></tr>
<tr><td>Grafana Alloy</td><td>ההפצה של Grafana ל-OTel Collector, עם pipelines מובנים ל-Prometheus ול-Loki. החליף את Grafana Agent (שה-EOL שלו היה ב-1 בנובמבר 2025) ואת Promtail</td><td>כל setup של LGTM או Grafana Cloud</td></tr>
<tr><td>Fluent Bit</td><td>Agent זעיר ב-C, פרויקט graduated ב-CNCF. בעיקר logs, אבל גם metrics ו-traces</td><td>Agent ללוגים על כל node עם footprint קטן</td></tr>
<tr><td>Fluentd</td><td>כתוב ב-Ruby, עם אקוסיסטם ענק של plugins. עדיין מוציא גרסאות, כולל חבילות LTS</td><td>תשאיר אותו כ-aggregator אם כבר יש לך. agents חדשים על ה-nodes הם Fluent Bit</td></tr>
<tr><td>Vector</td><td>Pipeline ב-Rust של Datadog, עם שפת ה-transforms שנקראת VRL</td><td>הרבה routing, parsing ו-redaction של לוגים</td></tr>
<tr><td>Promtail</td><td>ה-agent הישן של Loki: <strong>הגיע ל-end of life ב-2 במרץ 2026</strong></td><td>אף פעם לא בעבודה חדשה. מיגרציה עם <code>alloy convert</code></td></tr>
<tr><td>Datadog Agent</td><td>חובה בשביל פיצ'רים שקיימים רק ב-Datadog, ומקבל OTLP</td><td>אתה על Datadog</td></tr>
</table>
<p>בעבודה חדשה הבחירה קצרה. קח את ה-OTel Collector כברירת מחדל, את Alloy אם אתה חי בעולם של Grafana, ואת Fluent Bit כשצריך רק agent קטן ללוגים. שני שמות בטבלה הם אזהרה: Grafana Agent ו-Promtail כבר אחרי end of life. איך מגדירים Collector ואיך מגדילים אותו תמצא בשיעור על <a href="#/lesson/obs-otel-collector">ה-OpenTelemetry Collector</a>.</p>
<p>שני חידושים ששווה להכיר.</p>
<p><strong>Instrumentation אוטומטי עם eBPF</strong> אוסף telemetry מה-kernel, בלי לגעת באפליקציה. חברת Grafana תרמה ב-2025 את Beyla ל-OpenTelemetry בשם <strong>OpenTelemetry eBPF Instrumentation (OBI)</strong>, והוא כבר הגיע לגרסה 1.0. הפרויקט Beyla ממשיך כהפצה של Grafana ל-OBI. מקבלים RED metrics ו-spans ל-HTTP ול-gRPC בלי לשנות קוד, אבל בלי attributes עסקיים מתוך התהליך. השתמש בו לכיסוי מהיום הראשון, והוסף SDKs איפה שצריך עומק. עוד על זה בשיעור על <a href="#/lesson/ebpf-ecosystem">האקוסיסטם של eBPF</a>.</p>
<p><strong>OpAMP</strong> (Open Agent Management Protocol, ה-spec ב-Beta) מנהל צי של Collectors: קונפיגורציה מרחוק, health ו-upgrades, דרך extension או supervisor של OpAMP. ה-Fleet Management של Grafana מדבר בפרוטוקול הזה. זה שווה את המאמץ כשאתה מריץ מאות agents.</p>
<p>יש לך את כל החלקים. לקנות אותם מורכבים, או לבנות?</p>`
      }
    },
    {
      h: { en: "Buy it or run it? The real trade", he: "לקנות או להריץ? על מה באמת מתווכחים" },
      body: {
        en: `<p>This is what Thursday's meeting is really about. There are three families, and you pay for each of them in a different currency:</p>
<table>
<tr><th>Option</th><th>You pay with</th><th>Best for</th><th>Watch out</th></tr>
<tr><td>All-in-one SaaS (Datadog, New Relic, Dynatrace, Grafana Cloud, Honeycomb)</td><td>Money: hosts, series, GB, spans</td><td>Small and mid teams with no observability platform team</td><td>Bills grow with cardinality and log volume; data leaves your network</td></tr>
<tr><td>LGTM self-hosted (Loki, Grafana, Tempo, Mimir, plus Pyroscope and Alloy)</td><td>Engineers: on-call for the stack, upgrades, capacity</td><td>Platform teams at scale, multi-tenant, object storage budgets</td><td>Four or five distributed systems to run; needs good labels</td></tr>
<tr><td>ClickHouse-based (SigNoz, ClickStack)</td><td>Engineers, or a managed ClickHouse bill</td><td>High-volume, high-cardinality data, SQL-minded teams</td><td>You become a ClickHouse operator: schemas, TTLs, merges</td></tr>
</table>
<p>No row is free. With SaaS you pay in money, and with the other two mostly in engineers. Four questions usually decide it:</p>
<ul>
<li><strong>How big is the team?</strong> With fewer than about 3 people who could own a stack, buy it. A TSDB and a log store each need an on-call.</li>
<li><strong>How much data do you have?</strong> At TBs of logs a day and millions of active series, SaaS list prices hurt, and self-hosting pays for its engineers.</li>
<li><strong>What does the budget look like?</strong> SaaS is opex that scales with usage. Self-hosted is mostly headcount plus object storage.</li>
<li><strong>Where must the data stay?</strong> Regulated or air-gapped data usually means self-hosted, or a vendor region and BYOC option (the vendor's software in your own cloud account) that you have checked with legal.</li>
</ul>
<p>You also don't have to choose one family for everything. Hybrids are normal: APM in a vendor, infra metrics and bulk logs self-hosted, and Grafana or the vendor UI on top. The OTel Collector is what makes a hybrid cheap to run.</p>
<p>Now let's turn the four answers into a recommendation.</p>`,
        he: `<p>על זה באמת מדברת הישיבה של יום חמישי. יש שלוש משפחות, ובכל אחת משלמים במטבע אחר:</p>
<table>
<tr><th>אפשרות</th><th>במה משלמים</th><th>למי זה מתאים</th><th>שים לב</th></tr>
<tr><td>SaaS שעושה הכול (Datadog, New Relic, Dynatrace, Grafana Cloud, Honeycomb)</td><td>כסף: hosts, series, GB ו-spans</td><td>צוותים קטנים ובינוניים בלי צוות platform ל-observability</td><td>החשבון גדל עם ה-cardinality ונפח הלוגים, וה-data יוצא מהרשת שלך</td></tr>
<tr><td>LGTM ב-self-hosted (Loki, Grafana, Tempo, Mimir, ועוד Pyroscope ו-Alloy)</td><td>מהנדסים: on-call ל-stack, upgrades, capacity</td><td>צוותי platform בקנה מידה, multi-tenancy, תקציב של object storage</td><td>ארבע או חמש מערכות מבוזרות להריץ, וצריך labels טובים</td></tr>
<tr><td>מבוסס ClickHouse (SigNoz, ClickStack)</td><td>מהנדסים, או חשבון על ClickHouse מנוהל</td><td>נפח גבוה, data עם cardinality גבוה, צוותים שחושבים ב-SQL</td><td>אתה הופך למפעיל של ClickHouse: schemas, TTLs ו-merges</td></tr>
</table>
<p>אף שורה לא בחינם. ב-SaaS משלמים בכסף, ובשתי האחרות בעיקר במהנדסים. בדרך כלל ארבע שאלות מכריעות:</p>
<ul>
<li><strong>כמה גדול הצוות?</strong> אם יש פחות מבערך 3 אנשים שיכולים להחזיק stack, קנה אותו. גם TSDB וגם אחסון לוגים צריכים on-call משלהם.</li>
<li><strong>כמה data יש לך?</strong> ב-TBs של לוגים ביום ובמיליוני active series, המחירון של SaaS כואב, ו-self-hosting מחזיר את עלות המהנדסים.</li>
<li><strong>איך נראה התקציב?</strong> SaaS הוא opex שגדל עם השימוש. self-hosted הוא בעיקר כוח אדם ועוד object storage.</li>
<li><strong>איפה ה-data חייב להישאר?</strong> data רגולטורי או מנותק מהרשת בדרך כלל אומר self-hosted, או region ואפשרות BYOC (התוכנה של ה-vendor בתוך חשבון הענן שלך) שבדקת מול המחלקה המשפטית.</li>
</ul>
<p>גם לא חייבים לבחור משפחה אחת לכול. hybrid הוא נורמלי: APM אצל vendor, metrics של תשתית ורוב הלוגים ב-self-hosted, ו-Grafana או ה-UI של ה-vendor מעל. ה-OTel Collector הוא מה שהופך hybrid לזול להרצה.</p>
<p>עכשיו נהפוך את ארבע התשובות להמלצה.</p>`
      }
    },
    {
      h: { en: "Your recommendation for Thursday", he: "ההמלצה שלך ליום חמישי" },
      body: {
        en: `<p>Find the row that is closest to you. It isn't a law, but it's a good first proposal to argue with:</p>
<table>
<tr><th>You are</th><th>Pick</th><th>Why</th></tr>
<tr><td>A small team on one cloud</td><td>The cloud's managed Prometheus and log service, or one SaaS; OTel SDKs plus a Collector</td><td>No backend to run; the Collector keeps the exit open</td></tr>
<tr><td>A platform team with 50 clusters</td><td>Alloy or OTel Collectors per cluster, Mimir or a VictoriaMetrics cluster, Loki, Tempo, Grafana; OpAMP or fleet management for the agents</td><td>Multi-tenant, object storage, cost per tenant you can show</td></tr>
<tr><td>Regulated or on-prem</td><td>Self-hosted LGTM or SigNoz/ClickStack; Elasticsearch/OpenSearch or Splunk if security shares the logs</td><td>Data never leaves; audit and SIEM needs drive the log choice</td></tr>
<tr><td>Facing a heavy Datadog bill</td><td>Keep APM where it pays; move infra metrics to VictoriaMetrics or Mimir and bulk logs to Loki or ClickHouse; fan out from the Collector during a dual run</td><td>Most of the bill is cardinality and indexed logs, not APM</td></tr>
<tr><td>A startup with no ops time</td><td>A single SaaS with a free or startup tier, OTel instrumentation from day one</td><td>Spend engineers on product; the instrumentation survives a later move</td></tr>
</table>
<p>Look at what repeats in the middle column. The backends change from row to row, and OTel instrumentation with a Collector in front stays. That's the rule from the first section, and it's also the safest thing to propose in the meeting, because it's right whichever backend wins.</p>
<p>So for the company with three log tools, "choose one tool" may be the wrong goal. A better first step is one way to instrument and one Collector layer, and then moving each signal to the backend that fits it, at its own pace. Before you compare prices, measure your own active series and GB of logs per day, because list prices mean little without them.</p>
<p>If the bill is the reason for the meeting, the full plan (inventory, dual run, alert parity) is in <a href="#/lesson/obs-datadog-victoriametrics">Datadog vs VictoriaMetrics</a>. To keep your SLOs portable across backends too, continue with <a href="#/lesson/obs-slo-as-code">SLOs as code</a>.</p>`,
        he: `<p>מצא את השורה הכי קרובה אליך. היא לא חוק, אבל היא הצעה ראשונה טובה להתווכח עליה:</p>
<table>
<tr><th>אתה</th><th>תבחר</th><th>למה</th></tr>
<tr><td>צוות קטן על ענן אחד</td><td>ה-Prometheus המנוהל ושירות הלוגים של הענן, או SaaS אחד. SDKs של OTel ו-Collector</td><td>אין backend להריץ, וה-Collector משאיר את הדלת פתוחה ליציאה</td></tr>
<tr><td>צוות platform עם 50 clusters</td><td>Alloy או OTel Collectors בכל cluster, Mimir או cluster של VictoriaMetrics, Loki, Tempo ו-Grafana. OpAMP או fleet management ל-agents</td><td>Multi-tenancy, object storage, ועלות לכל tenant שאפשר להציג</td></tr>
<tr><td>ארגון רגולטורי או on-prem</td><td>LGTM ב-self-hosted או SigNoz ו-ClickStack. Elasticsearch, OpenSearch או Splunk אם ה-security משתמש באותם לוגים</td><td>ה-data לא יוצא החוצה, ודרישות audit ו-SIEM מכתיבות את בחירת הלוגים</td></tr>
<tr><td>מול חשבון כבד של Datadog</td><td>תשאיר APM איפה שהוא מחזיר את עצמו. תעביר metrics של תשתית ל-VictoriaMetrics או ל-Mimir ואת רוב הלוגים ל-Loki או ל-ClickHouse. בזמן הריצה הכפולה תעשה fan-out מה-Collector</td><td>רוב החשבון הוא cardinality ולוגים מאונדקסים, לא APM</td></tr>
<tr><td>סטארטאפ בלי זמן ל-ops</td><td>SaaS אחד עם free tier או מסלול לסטארטאפים, ו-instrumentation של OTel מהיום הראשון</td><td>המהנדסים עובדים על המוצר, וה-instrumentation שורד מעבר בעתיד</td></tr>
</table>
<p>הסתכל מה חוזר בעמודה האמצעית. ה-backends משתנים משורה לשורה, ו-instrumentation של OTel עם Collector מקדימה נשאר. זה הכלל מהחלק הראשון, וזה גם הדבר הבטוח ביותר להציע בישיבה, כי הוא נכון לא משנה איזה backend ינצח.</p>
<p>לכן, בחברה עם שלושה כלי לוגים, "לבחור כלי אחד" היא אולי המטרה הלא נכונה. צעד ראשון טוב יותר הוא דרך אחת לעשות instrumentation ושכבת Collector אחת, ואז להעביר כל סיגנל ל-backend שמתאים לו, בקצב שלו. לפני שאתה משווה מחירים, מדוד כמה active series וכמה GB של לוגים ביום יש לך, כי בלי זה המחירון לא אומר הרבה.</p>
<p>אם החשבון הוא הסיבה לישיבה, התוכנית המלאה (מיפוי, ריצה כפולה, alert parity) נמצאת בשיעור על <a href="#/lesson/obs-datadog-victoriametrics">Datadog מול VictoriaMetrics</a>. כדי שגם ה-SLOs שלך יהיו ניידים בין backends, המשך אל <a href="#/lesson/obs-slo-as-code">SLOs as code</a>.</p>`
      }
    }
  ],
  diagram: "apps (OTel SDK / eBPF OBI)          nodes (logs, kubelet, host)\n        |  OTLP                              |\n        v                                    v\n   +--------------- OTel Collector / Alloy (agent + gateway) ---------------+\n   |  receivers -> processors (memory_limiter, batch, filter) -> exporters  |\n   +------------------------------------------------------------------------+\n        |                 |                   |                    |\n   metrics            logs               traces              profiles\n Mimir / VM / AMP   Loki / ClickHouse   Tempo / Jaeger v2   Pyroscope / Parca\n        \\                 |                   |                    /\n         +------------- Grafana  (or a SaaS: Datadog, New Relic) -+",
  handsOn: [
    { cmd: "kubectl get ds -A -o custom-columns=NS:.metadata.namespace,NAME:.metadata.name,IMAGE:.spec.template.spec.containers[*].image | grep -Ei 'promtail|fluent|vector|alloy|otel|datadog|beyla'", what: { en: "Inventory every node agent in the cluster. Two log agents on one node, or a Promtail image, is the first thing to fix.", he: "מיפוי של כל ה-agents על ה-nodes ב-cluster. שני agents של לוגים על אותו node, או image של Promtail, זה הדבר הראשון לתקן." } },
    { cmd: "alloy convert --source-format=promtail --output=config.alloy promtail.yaml", what: { en: "Convert an existing Promtail config to Alloy syntax; review the output, then run Alloy with it.", he: "להמיר קונפיגורציה קיימת של Promtail לתחביר של Alloy. תעבור על הפלט, ואז תריץ איתו את Alloy." } },
    { cmd: "otelcol-contrib validate --config=collector.yaml", what: { en: "Check a Collector config with a fan-out to two exporters before you roll it out.", he: "לבדוק קונפיגורציה של Collector עם fan-out לשני exporters לפני ה-rollout." } },
    { cmd: "curl -s localhost:9090/api/v1/status/tsdb | jq '.data.headStats, .data.seriesCountByMetricName[:10]'", what: { en: "Active series and the top metrics by series count: the number every metrics backend prices or sizes on. Measure it before you compare vendors.", he: "מספר ה-active series וה-metrics המובילים לפי מספר series: המספר שכל backend של metrics מתמחר או מתכנן לפיו. תמדוד אותו לפני שאתה משווה vendors." } },
    { cmd: "prometheus --agent --config.file=prometheus.yml", what: { en: "Prometheus in Agent mode: scrape and remote_write only, no local querying. The edge collector for Mimir, VictoriaMetrics or a managed Prometheus.", he: "Prometheus ב-Agent mode: רק scrape ו-remote_write, בלי שאילתות מקומיות. ה-collector בקצה בשביל Mimir, VictoriaMetrics או Prometheus מנוהל." } }
  ],
  mnemonic: {
    en: "\"Instrument once, store anywhere\": OTel in the code, a Collector in the middle, and the backend is just an exporter line.",
    he: "\"מכשירים פעם אחת, שומרים איפה שרוצים\": OTel בקוד, Collector באמצע, וה-backend הוא רק שורה של exporter."
  },
  pitfalls: [
    { en: "Instrumenting with a vendor's proprietary SDK everywhere: leaving that vendor later means touching every service. Use OTel SDKs and point them at a Collector.", he: "לעשות instrumentation עם SDK קנייני של vendor בכל מקום: לעזוב את ה-vendor אחר כך אומר לגעת בכל service. תשתמש ב-SDKs של OTel ותכוון אותם ל-Collector." },
    { en: "Starting a new Loki setup with Promtail or Grafana Agent because an old blog post said so: both are end of life. Use Alloy, Fluent Bit or the OTel Collector.", he: "להקים Loki חדש עם Promtail או Grafana Agent כי ככה כתוב בפוסט ישן: לשניהם נגמרה התמיכה. תשתמש ב-Alloy, ב-Fluent Bit או ב-OTel Collector." },
    { en: "Comparing backends on list price without measuring your own active series and GB of logs per day: the cheapest option at 100k series can be the most expensive at 10 million.", he: "להשוות backends לפי מחירון בלי למדוד את ה-active series ואת נפח הלוגים היומי שלך ב-GB: האפשרות הזולה ב-100 אלף series יכולה להיות היקרה ביותר ב-10 מיליון." },
    { en: "Self-hosting the full LGTM stack with a team of two: you just signed up for four distributed systems on-call. Buy first, self-host when volume justifies the headcount.", he: "להריץ את כל ה-LGTM stack ב-self-hosted עם צוות של שניים: הרגע התחייבת ל-on-call על ארבע מערכות מבוזרות. תקנה קודם, ותעבור ל-self-hosted כשהנפח מצדיק את כוח האדם." }
  ],
  interview: [
    {
      q: { en: "We want to leave our observability vendor in a year without a big-bang migration. What do you set up now?", he: "אנחנו רוצים לעזוב את ה-vendor של ה-observability בעוד שנה, בלי מיגרציה של big-bang. מה אתה מקים עכשיו?" },
      a: { en: "Move instrumentation to OpenTelemetry SDKs (or eBPF via OBI where code changes are hard) and route all telemetry through OTel Collectors we own: an agent per node plus a gateway tier. Keep resource attributes consistent (service.name, deployment.environment, service.version) so correlation works in any backend. Point the gateway at the current vendor; when the new backend is ready, add a second exporter and dual-write for a few weeks, port alerts and dashboards with shadow-mode checks, then drop the old exporter. The switch becomes a config change, not 200 code changes.", he: "להעביר את ה-instrumentation ל-SDKs של OpenTelemetry (או ל-eBPF עם OBI איפה שקשה לשנות קוד), ולנתב את כל הטלמטריה דרך OTel Collectors שבבעלותנו: agent על כל node ועוד שכבת gateway. לשמור על resource attributes עקביים (service.name, deployment.environment, service.version) כדי שהקורלציה תעבוד בכל backend. ה-gateway שולח ל-vendor הנוכחי. כשה-backend החדש מוכן, מוסיפים exporter שני וכותבים לשניהם כמה שבועות, מעבירים alerts ו-dashboards עם בדיקות ב-shadow mode, ואז מורידים את ה-exporter הישן. המעבר הופך לשינוי קונפיגורציה ולא ל-200 שינויי קוד." }
    },
    {
      q: { en: "Loki, Elasticsearch or a ClickHouse-based store for logs: how do you choose?", he: "Loki, Elasticsearch או אחסון מבוסס ClickHouse ללוגים: איך אתה בוחר?" },
      a: { en: "By the query pattern and the volume. Loki indexes only labels, so it is the cheapest when people filter by service, namespace and time and then grep; it is slow for full-text search across weeks with no label filter. Elasticsearch/OpenSearch index every term, which makes free-text and security investigations fast but costs RAM, disk and shard management. ClickHouse-based stores (SigNoz, ClickStack) keep logs in columns, compress very well and answer aggregations over high-cardinality fields in SQL fast, at the price of running ClickHouse. If security shares the data, the SIEM's needs usually decide.", he: "לפי דפוס השאילתות והנפח. Loki מאנדקס רק labels, ולכן הוא הכי זול כשאנשים מסננים לפי service, namespace וזמן ואז עושים grep. הוא איטי בחיפוש full-text על שבועות בלי סינון לפי label. Elasticsearch ו-OpenSearch מאנדקסים כל מילה, מה שהופך חיפוש חופשי וחקירות security למהירים, אבל עולה ב-RAM, בדיסק ובניהול shards. אחסון מבוסס ClickHouse (SigNoz, ClickStack) שומר לוגים בעמודות, דוחס טוב מאוד ועונה מהר ב-SQL על aggregations על שדות עם cardinality גבוה, במחיר של להריץ ClickHouse. אם ה-security משתמש באותו data, בדרך כלל הדרישות של ה-SIEM מכריעות." }
    },
    {
      q: { en: "What is eBPF auto-instrumentation good for, and where does it stop?", he: "למה instrumentation אוטומטי עם eBPF טוב, ואיפה הוא נעצר?" },
      a: { en: "OBI (the OpenTelemetry project that grew from Grafana Beyla) hooks the kernel and language runtimes to produce RED metrics and spans for HTTP, gRPC and some database protocols with no code change or restart of the app. It gives full coverage on day one, including legacy services nobody wants to touch. It stops at the process boundary: no business attributes like tenant or order id, limited custom spans, and context propagation that is weaker than an SDK in some runtimes. Use it as the floor, then add OTel SDKs to the services that need depth.", he: "OBI (פרויקט ה-OpenTelemetry שצמח מ-Grafana Beyla) מתחבר ל-kernel ול-runtimes של השפות ומייצר RED metrics ו-spans ל-HTTP, ל-gRPC ולחלק מהפרוטוקולים של databases, בלי שינוי קוד ובלי restart לאפליקציה. הוא נותן כיסוי מלא מהיום הראשון, כולל services ישנים שאף אחד לא רוצה לגעת בהם. הוא נעצר בגבול התהליך: אין attributes עסקיים כמו tenant או order id, יש מעט spans מותאמים, וה-context propagation חלש יותר מ-SDK בחלק מה-runtimes. תשתמש בו כרצפה, ותוסיף SDKs של OTel ל-services שצריכים עומק." }
    }
  ],
  quiz: [
    {
      q: { en: "What replaces Promtail for shipping logs to Loki?", he: "מה מחליף את Promtail בשליחת לוגים ל-Loki?" },
      options: [
        { en: "Grafana Agent", he: "Grafana Agent" },
        { en: "Grafana Alloy", he: "Grafana Alloy" },
        { en: "Jaeger v2", he: "Jaeger v2" },
        { en: "Thanos Receive", he: "Thanos Receive" }
      ],
      answer: 1,
      explain: { en: "Promtail reached end of life on March 2, 2026, and Grafana Agent before it; Alloy is Grafana's agent now, and Fluent Bit or the OTel Collector also work.", he: "Promtail הגיע ל-end of life ב-2 במרץ 2026, ו-Grafana Agent עוד לפניו. Alloy הוא ה-agent של Grafana היום, וגם Fluent Bit או ה-OTel Collector עובדים." }
    },
    {
      q: { en: "Which design choice makes swapping observability backends a config change?", he: "איזו החלטת תכנון הופכת החלפת backend של observability לשינוי קונפיגורציה?" },
      options: [
        { en: "Using the vendor's SDK in every service", he: "להשתמש ב-SDK של ה-vendor בכל service" },
        { en: "OTel SDKs sending OTLP to a Collector you own, with backends as exporters", he: "SDKs של OTel ששולחים OTLP ל-Collector שבבעלותך, וה-backends הם exporters" },
        { en: "Writing logs only to local files", he: "לכתוב לוגים רק לקבצים מקומיים" },
        { en: "Running Prometheus without remote_write", he: "להריץ Prometheus בלי remote_write" }
      ],
      answer: 1,
      explain: { en: "The Collector decouples producers from backends: add an exporter to dual-write, remove one to finish the move.", he: "ה-Collector מפריד בין מי שמייצר טלמטריה לבין ה-backends: מוסיפים exporter כדי לכתוב לשניים, ומורידים אחד כדי לסיים את המעבר." }
    },
    {
      q: { en: "What is Jaeger v2 built on?", he: "על מה Jaeger v2 בנוי?" },
      options: [
        { en: "The Zipkin server", he: "השרת של Zipkin" },
        { en: "Grafana Tempo", he: "Grafana Tempo" },
        { en: "The OpenTelemetry Collector framework", he: "ה-framework של OpenTelemetry Collector" },
        { en: "Elasticsearch ingest nodes", he: "ה-ingest nodes של Elasticsearch" }
      ],
      answer: 2,
      explain: { en: "Jaeger v2 reuses the Collector's receivers, processors and exporters; Jaeger v1 reached end of life on December 31, 2025.", he: "Jaeger v2 משתמש ב-receivers, ב-processors וב-exporters של ה-Collector. ל-Jaeger v1 נגמרה התמיכה ב-31 בדצמבר 2025." }
    },
    {
      q: { en: "A two-person platform team on one cloud needs metrics and logs for 3 clusters. Best first choice?", he: "צוות platform של שני אנשים על ענן אחד צריך metrics ולוגים ל-3 clusters. מה הבחירה הראשונה הנכונה?" },
      options: [
        { en: "Self-hosted Mimir, Loki and Tempo in microservices mode", he: "Mimir, Loki ו-Tempo ב-self-hosted ב-microservices mode" },
        { en: "The cloud's managed Prometheus and log service (or one SaaS), fed by OTel Collectors", he: "ה-Prometheus המנוהל ושירות הלוגים של הענן (או SaaS אחד), עם OTel Collectors שמזינים אותם" },
        { en: "Splunk for everything", he: "Splunk לכל דבר" },
        { en: "Zipkin plus Fluentd", he: "Zipkin ועוד Fluentd" }
      ],
      answer: 1,
      explain: { en: "Two people can't carry the on-call for several distributed backends. Managed services remove that, and the Collector keeps the exit open.", he: "שני אנשים לא יכולים להחזיק on-call לכמה backends מבוזרים. שירותים מנוהלים מורידים את זה מהם, וה-Collector משאיר את הדלת פתוחה ליציאה." }
    },
    {
      q: { en: "What is the status of the OpenTelemetry Profiles signal at the end of 2026?", he: "מה הסטטוס של הסיגנל Profiles ב-OpenTelemetry בסוף 2026?" },
      options: [
        { en: "Stable, recommended for all production use", he: "Stable, מומלץ לכל שימוש ב-production" },
        { en: "Public Alpha since March 2026; not for critical production", he: "Public Alpha ממרץ 2026, לא ל-production קריטי" },
        { en: "Cancelled in favour of Pyroscope", he: "בוטל לטובת Pyroscope" },
        { en: "Only available in Jaeger", he: "זמין רק ב-Jaeger" }
      ],
      answer: 1,
      explain: { en: "Profiles entered public Alpha in March 2026, with the eBPF profiler running as a Collector receiver; breaking changes are still allowed.", he: "Profiles נכנס ל-public Alpha במרץ 2026, עם ה-eBPF profiler שרץ כ-receiver ב-Collector. שינויים שוברים עדיין מותרים." }
    }
  ],
  related: ["obs-prometheus-deep", "obs-otel-collector", "obs-traces", "obs-logging-pipeline", "obs-datadog-victoriametrics", "obs-metrics", "obs-logs", "k8s-cluster-observability", "obs-slo-as-code", "db-time-series", "ebpf-ecosystem"]
});
