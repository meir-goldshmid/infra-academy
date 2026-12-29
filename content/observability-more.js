window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// Observability (more): Prometheus in production, logging pipelines,
// OpenTelemetry Collector & sampling, runbooks & on-call.
// ---------------------------------------------------------------------------

window.INFRA.lessons.push({
  id: "obs-prometheus-deep",
  track: "observability",
  order: 20,
  icon: "🔥",
  level: 3,
  minutes: 19,
  title: { en: "Prometheus in Production", he: "Prometheus בפרודקשן" },
  tldr: {
    en: "Prometheus pulls metrics from targets it discovers, keeps active series in RAM, and evaluates rules locally; in production you tame it with relabeling, recording rules, strict cardinality limits, an HA pair and remote storage (Thanos/Mimir/VictoriaMetrics) for the long term.",
    he: "Prometheus עושה pull ל-metrics מ-targets שהוא מגלה בעצמו, מחזיק את הסדרות הפעילות ב-RAM ומחשב rules מקומית; בפרודקשן מאלפים אותו עם relabeling, recording rules, גבולות cardinality קשוחים, זוג HA ו-remote storage (Thanos/Mimir/VictoriaMetrics) לטווח הארוך."
  },
  intro: {
    en: `<p>A team ships a small change on a Tuesday: one new label, <code>request_id</code>, on an HTTP metric. By the afternoon Prometheus is using twice its usual memory, and then it is killed. The second replica dies in the same minute. The dashboards are empty and no alert goes out, because the thing that sends alerts is the thing that broke.</p>
<p>In production you have to decide what Prometheus scrapes, what it may keep, who gets woken up, and where a year of history lives. By the end you'll be able to size a Prometheus server, find the metric that is eating its memory, and explain what an HA pair does and doesn't protect.</p>`,
    he: `<p>צוות משחרר ביום שלישי שינוי קטן: label חדש אחד, <code>request_id</code>, על metric של HTTP. אחר הצהריים Prometheus כבר תופס פי שניים זיכרון מהרגיל, ואז הוא נהרג. הרפליקה השנייה נופלת באותה דקה. ה-dashboards ריקים ואף alert לא יוצא, כי מי ששולח את ה-alerts הוא בדיוק מי שנשבר.</p>
<p>בפרודקשן צריך להחליט ממה Prometheus עושה scrape, מה מותר לו לשמור, את מי מעירים, ואיפה יושבת שנה של היסטוריה. בסוף השיעור תדע לתכנן את הגודל של שרת Prometheus, למצוא את ה-metric שאוכל לו את הזיכרון, ולהסביר על מה זוג HA מגן ועל מה לא.</p>`
  },
  analogy: {
    en: "Prometheus is a meter reader who walks the building every 15 seconds and writes down every meter he finds. Service discovery is the building directory telling him which apartments exist today; relabeling is the clipboard where he decides which meters to skip and how to name them. If a tenant installs a meter per lightbulb (cardinality), his notebook (RAM) fills up and he collapses in the stairwell, along with his twin brother who walks the exact same route (the HA pair).",
    he: "Prometheus הוא קורא מונים שעובר בבניין כל 15 שניות ורושם כל מונה שהוא מוצא. Service discovery זה לוח הדיירים שאומר לו אילו דירות קיימות היום; relabeling זה הלוח שעליו הוא מחליט על אילו מונים לדלג ואיך לקרוא להם. אם דייר מתקין מונה לכל נורה (cardinality), המחברת שלו (RAM) מתמלאת והוא קורס בחדר המדרגות, יחד עם אח התאום שלו שעובר בדיוק באותו מסלול (זוג ה-HA)."
  },
  sections: [
    {
      h: { en: "Deciding what to scrape: discovery and relabeling", he: "להחליט ממה עושים scrape: discovery ו-relabeling" },
      body: {
        en: `<p>Prometheus works by pulling. Every <code>scrape_interval</code> (typically 15-30s) it sends <code>GET /metrics</code> to each target, parses the text it gets back, and appends the samples to its head block in memory, with a WAL (write-ahead log) on disk for safety.</p>
<p>Pods come and go, so nobody can keep the list of targets by hand. That is the job of <strong>service discovery</strong>: <code>kubernetes_sd_configs</code> watches the API server and turns every pod, endpoint or node into a target. Each target arrives with a bag of labels named <code>__meta_kubernetes_*</code>, which hold everything Kubernetes knows about it.</p>
<p>You then get two chances to filter, and it's worth remembering which is which. <strong>relabel_configs</strong> run <em>before</em> the scrape and work on the target's labels: keep or drop a target, set its address and path, copy metadata into real labels. <strong>metric_relabel_configs</strong> run <em>after</em> the scrape, on every sample, and they are your last line of defense against expensive series.</p>
<p>The config below uses both. Read it from top to bottom:</p>
<pre>scrape_configs:
  - job_name: kubernetes-pods
    scrape_interval: 30s
    sample_limit: 50000          # whole scrape fails if a target exposes more
    label_limit: 30
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      # only pods annotated prometheus.io/scrape: "true"
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        regex: "true"
        action: keep
      # honor a custom port annotation
      - source_labels: [__address__, __meta_kubernetes_pod_annotation_prometheus_io_port]
        regex: ([^:]+)(?::\\d+)?;(\\d+)
        replacement: $1:$2
        target_label: __address__
      # turn metadata into queryable labels
      - source_labels: [__meta_kubernetes_namespace]
        target_label: namespace
      - source_labels: [__meta_kubernetes_pod_name]
        target_label: pod
    metric_relabel_configs:
      # drop a histogram nobody uses (saves ~12 series per label combo)
      - source_labels: [__name__]
        regex: go_gc_duration_seconds.*
        action: drop
      # strip a label that exploded
      - regex: request_id
        action: labeldrop</pre>
<p>A Pod without the <code>prometheus.io/scrape</code> annotation is dropped by the first rule. A Pod that passes gets the port from its annotation, and then two real labels, <code>namespace</code> and <code>pod</code>. Only after the scrape do the last two rules run: one drops a metric nobody uses, and the other removes the <code>request_id</code> label from our opening story.</p>
<blockquote>💡 Real world: labels that start with <code>__</code> are dropped after relabeling, so anything you want to query (namespace, pod, team) must be copied to a normal label explicitly. You can see the result at <code>/targets</code> and <code>/service-discovery</code> in the Prometheus UI, "before relabeling" next to "after".</blockquote>
<p>This file is fine for one team. With thirty teams, who edits it?</p>`,
        he: `<p>Prometheus עובד בשיטת pull. בכל <code>scrape_interval</code> (בדרך כלל 15-30 שניות) הוא שולח <code>GET /metrics</code> לכל target, מפרסר את הטקסט שחזר ומוסיף את הדגימות ל-head block בזיכרון. ליתר ביטחון הוא כותב אותן גם ל-WAL (קיצור של write-ahead log) על הדיסק.</p>
<p>ה-Pods מתחלפים כל הזמן, ולכן אף אחד לא יכול לתחזק את רשימת ה-targets ביד. זה התפקיד של <strong>service discovery</strong>: <code>kubernetes_sd_configs</code> עושה watch ל-API server והופך כל pod, endpoint או node ל-target. כל target מגיע עם שק של labels בשם <code>__meta_kubernetes_*</code>, ובהם כל מה ש-Kubernetes יודע עליו.</p>
<p>עכשיו יש לך שתי הזדמנויות לסנן, וכדאי לזכור איזו היא איזו. ה-<strong>relabel_configs</strong> רצים <em>לפני</em> ה-scrape ועובדים על ה-labels של ה-target: לשמור או להפיל target, לקבוע כתובת ו-path, להעתיק metadata ל-labels אמיתיים. ה-<strong>metric_relabel_configs</strong> רצים <em>אחרי</em> ה-scrape, על כל דגימה, והם קו ההגנה האחרון שלך מפני סדרות יקרות.</p>
<p>הקונפיגורציה הבאה משתמשת בשניהם. קרא אותה מלמעלה למטה:</p>
<pre>scrape_configs:
  - job_name: kubernetes-pods
    scrape_interval: 30s
    sample_limit: 50000          # whole scrape fails if a target exposes more
    label_limit: 30
    kubernetes_sd_configs:
      - role: pod
    relabel_configs:
      # only pods annotated prometheus.io/scrape: "true"
      - source_labels: [__meta_kubernetes_pod_annotation_prometheus_io_scrape]
        regex: "true"
        action: keep
      # honor a custom port annotation
      - source_labels: [__address__, __meta_kubernetes_pod_annotation_prometheus_io_port]
        regex: ([^:]+)(?::\\d+)?;(\\d+)
        replacement: $1:$2
        target_label: __address__
      # turn metadata into queryable labels
      - source_labels: [__meta_kubernetes_namespace]
        target_label: namespace
      - source_labels: [__meta_kubernetes_pod_name]
        target_label: pod
    metric_relabel_configs:
      # drop a histogram nobody uses (saves ~12 series per label combo)
      - source_labels: [__name__]
        regex: go_gc_duration_seconds.*
        action: drop
      # strip a label that exploded
      - regex: request_id
        action: labeldrop</pre>
<p>Pod בלי ה-annotation <code>prometheus.io/scrape</code> נופל כבר בחוק הראשון. Pod שעבר מקבל את ה-port מה-annotation שלו, ואחר כך שני labels אמיתיים, <code>namespace</code> ו-<code>pod</code>. רק אחרי ה-scrape רצים שני החוקים האחרונים: אחד מפיל metric שאף אחד לא משתמש בו, והשני מסיר את ה-label <code>request_id</code> מהסיפור שפתחנו בו.</p>
<blockquote>💡 מהשטח: labels שמתחילים ב-<code>__</code> נזרקים אחרי ה-relabeling, ולכן כל דבר שתרצה לשאול עליו (namespace, pod, team) חייב להיות מועתק במפורש ל-label רגיל. את התוצאה רואים ב-<code>/targets</code> וב-<code>/service-discovery</code> ב-UI של Prometheus, עם "before relabeling" ליד "after".</blockquote>
<p>קובץ כזה מספיק לצוות אחד. כשיש שלושים צוותים, מי עורך אותו?</p>`
      }
    },
    {
      h: { en: "Letting every team own its rules: prometheus-operator", he: "כל צוות מחזיק את החוקים שלו: prometheus-operator" },
      body: {
        en: `<p>In most clusters, nobody does. The <strong>prometheus-operator</strong> (shipped in kube-prometheus-stack) generates <code>prometheus.yml</code> from Kubernetes objects. A <code>ServiceMonitor</code> says "scrape the endpoints behind Services with these labels", and a <code>PrometheusRule</code> holds rules. Each team keeps its own monitoring next to its Deployment.</p>
<p>Here is what the checkout team writes. Two lines deserve attention, and both have comments:</p>
<pre>apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: checkout
  namespace: shop
  labels: { release: kube-prometheus-stack }   # must match Prometheus serviceMonitorSelector!
spec:
  selector:
    matchLabels: { app: checkout }
  endpoints:
    - port: http-metrics          # the *name* of the Service port
      interval: 30s
  sampleLimit: 20000</pre>
<p>Now to the rules. <strong>Recording rules</strong> compute an expensive query once per evaluation interval and store the result as a new, small series, so dashboards and alerts read 1 series instead of aggregating 40,000. By convention the names follow <code>level:metric:operations</code>.</p>
<p>In the next sample, see how the alert at the bottom reuses the recorded ratio instead of repeating the calculation:</p>
<pre>apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata: { name: checkout-rules, namespace: shop, labels: { release: kube-prometheus-stack } }
spec:
  groups:
    - name: checkout.recording
      interval: 30s
      rules:
        - record: job:http_requests:rate5m
          expr: sum by (job) (rate(http_requests_total[5m]))
        - record: job:http_errors:ratio_rate5m
          expr: |
            sum by (job) (rate(http_requests_total{code=~"5.."}[5m]))
              / sum by (job) (rate(http_requests_total[5m]))
    - name: checkout.alerts
      rules:
        - alert: CheckoutHighErrorRate
          expr: job:http_errors:ratio_rate5m{job="checkout"} &gt; 0.02
          for: 5m
          labels: { severity: critical, team: payments }
          annotations:
            summary: "checkout 5xx ratio {{ $value | humanizePercentage }}"
            runbook_url: https://runbooks.example.com/checkout/high-error-rate</pre>
<p>The alert fires only if more than 2% of checkout requests return a 5xx for five minutes in a row. The labels say how serious it is and who owns it.</p>
<blockquote>⚠️ Production tip: the #1 cause of "my ServiceMonitor does nothing" is a mismatch. The ServiceMonitor's labels must match the <code>serviceMonitorSelector</code> of the Prometheus CR, its namespace must be in <code>serviceMonitorNamespaceSelector</code>, and <code>port</code> is the <em>name</em> of the Service port, not its number. Validate rules in CI with <code>promtool check rules</code>.</blockquote>
<p>The rule decided that something is wrong. It did not decide whom to wake.</p>`,
        he: `<p>ברוב ה-clusters, אף אחד. ה-<strong>prometheus-operator</strong> (שמגיע עם kube-prometheus-stack) מייצר את <code>prometheus.yml</code> מתוך אובייקטים של Kubernetes. <code>ServiceMonitor</code> אומר "עשה scrape ל-endpoints שמאחורי Services עם ה-labels האלה", ו-<code>PrometheusRule</code> מחזיק rules. כל צוות מחזיק את ה-monitoring שלו ליד ה-Deployment שלו.</p>
<p>זה מה שצוות ה-checkout כותב. שתי שורות ראויות לתשומת לב, ולשתיהן יש הערה:</p>
<pre>apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata:
  name: checkout
  namespace: shop
  labels: { release: kube-prometheus-stack }   # must match Prometheus serviceMonitorSelector!
spec:
  selector:
    matchLabels: { app: checkout }
  endpoints:
    - port: http-metrics          # the *name* of the Service port
      interval: 30s
  sampleLimit: 20000</pre>
<p>ועכשיו ל-rules. ה-<strong>recording rules</strong> מחשבים שאילתה יקרה פעם אחת בכל evaluation interval ושומרים את התוצאה כסדרה חדשה וקטנה, כך ש-dashboards ו-alerts קוראים סדרה אחת במקום לאגרג 40,000. לפי הקונבנציה, השמות בנויים כך: <code>level:metric:operations</code>.</p>
<p>בדוגמה הבאה, שים לב איך ה-alert שלמטה משתמש ביחס שכבר חושב, במקום לחזור על החישוב:</p>
<pre>apiVersion: monitoring.coreos.com/v1
kind: PrometheusRule
metadata: { name: checkout-rules, namespace: shop, labels: { release: kube-prometheus-stack } }
spec:
  groups:
    - name: checkout.recording
      interval: 30s
      rules:
        - record: job:http_requests:rate5m
          expr: sum by (job) (rate(http_requests_total[5m]))
        - record: job:http_errors:ratio_rate5m
          expr: |
            sum by (job) (rate(http_requests_total{code=~"5.."}[5m]))
              / sum by (job) (rate(http_requests_total[5m]))
    - name: checkout.alerts
      rules:
        - alert: CheckoutHighErrorRate
          expr: job:http_errors:ratio_rate5m{job="checkout"} &gt; 0.02
          for: 5m
          labels: { severity: critical, team: payments }
          annotations:
            summary: "checkout 5xx ratio {{ $value | humanizePercentage }}"
            runbook_url: https://runbooks.example.com/checkout/high-error-rate</pre>
<p>ה-alert יורה רק אם יותר מ-2% מבקשות ה-checkout מחזירות 5xx במשך חמש דקות רצופות. ה-labels אומרים כמה זה חמור ומי הבעלים.</p>
<blockquote>⚠️ טיפ לפרודקשן: הסיבה מספר 1 ל"ה-ServiceMonitor שלי לא עושה כלום" היא חוסר התאמה. ה-labels של ה-ServiceMonitor חייבים להתאים ל-<code>serviceMonitorSelector</code> של ה-Prometheus CR, ה-namespace שלו חייב להיות ב-<code>serviceMonitorNamespaceSelector</code>, ו-<code>port</code> הוא <em>השם</em> של ה-port ב-Service, לא המספר. בדוק rules ב-CI עם <code>promtool check rules</code>.</blockquote>
<p>ה-rule החליט שמשהו לא בסדר. הוא לא החליט את מי להעיר.</p>`
      }
    },
    {
      h: { en: "From \"firing\" to one useful message: Alertmanager", he: "מ\"יורה\" להודעה אחת שימושית: Alertmanager" },
      body: {
        en: `<p>Prometheus only decides that an alert is <em>firing</em>. <strong>Alertmanager</strong> decides who hears about it, how often, and bundled with what. It walks a routing tree, where the first matching child wins unless you set <code>continue: true</code>. It groups alerts by labels, and it waits a little before sending, so 200 pods that fail together become one notification.</p>
<p>Try to follow a critical alert with <code>team="data"</code> through this tree:</p>
<pre>route:
  receiver: slack-default
  group_by: [alertname, cluster, namespace]
  group_wait: 30s        # wait for siblings before the first notification
  group_interval: 5m     # min gap before notifying about NEW alerts in a group
  repeat_interval: 4h    # re-notify if still firing
  routes:
    - matchers: [ severity="critical" ]
      receiver: pagerduty-payments
      routes:
        - matchers: [ team="data" ]
          receiver: pagerduty-data
    - matchers: [ severity="warning" ]
      receiver: jira-tickets

inhibit_rules:
  # if the whole cluster is unreachable, don't also page for every service in it
  - source_matchers: [ alertname="ClusterUnreachable" ]
    target_matchers: [ severity=~"warning|critical" ]
    equal: [ cluster ]</pre>
<p>It matches <code>severity="critical"</code> first, then goes one level deeper and lands at <code>pagerduty-data</code>. The three timers control the noise: 30 seconds to collect siblings, 5 minutes before telling you about new alerts in the group, and 4 hours before reminding you that it's still broken.</p>
<p><code>inhibit_rules</code> is a different tool. When <code>ClusterUnreachable</code> fires, all other alerts from the same cluster are suppressed, because they are symptoms of a cause you already know.</p>
<p>For planned maintenance you add a <strong>silence</strong>, which mutes matching alerts for a time window: <code>amtool silence add alertname=DiskFull instance=db-3 --duration=2h --comment="resize"</code>. Inhibition is automatic and based on rules; a silence is manual and ends by itself.</p>
<blockquote>💡 Real world: run Alertmanager as a 3-replica cluster (gossip on port 9094) and point <em>every</em> Prometheus replica at <em>all</em> the Alertmanagers. Both Prometheus replicas send the same alert, and Alertmanager deduplicates it. Never load-balance Prometheus → Alertmanager through a single Service VIP.</blockquote>
<p>All of this assumes that Prometheus is alive.</p>`,
        he: `<p>Prometheus רק מחליט שה-alert <em>יורה</em>. <strong>Alertmanager</strong> מחליט מי שומע עליו, כל כמה זמן, ובאיזו חבילה. הוא עובר על עץ routing, ובו ה-child הראשון שמתאים מנצח, אלא אם הגדרת <code>continue: true</code>. הוא מקבץ alerts לפי labels ומחכה קצת לפני השליחה, כך ש-200 Pods שנופלים ביחד הופכים להתראה אחת.</p>
<p>נסה לעקוב בעץ הזה אחרי alert קריטי עם <code>team="data"</code>:</p>
<pre>route:
  receiver: slack-default
  group_by: [alertname, cluster, namespace]
  group_wait: 30s        # wait for siblings before the first notification
  group_interval: 5m     # min gap before notifying about NEW alerts in a group
  repeat_interval: 4h    # re-notify if still firing
  routes:
    - matchers: [ severity="critical" ]
      receiver: pagerduty-payments
      routes:
        - matchers: [ team="data" ]
          receiver: pagerduty-data
    - matchers: [ severity="warning" ]
      receiver: jira-tickets

inhibit_rules:
  # if the whole cluster is unreachable, don't also page for every service in it
  - source_matchers: [ alertname="ClusterUnreachable" ]
    target_matchers: [ severity=~"warning|critical" ]
    equal: [ cluster ]</pre>
<p>קודם הוא מתאים ל-<code>severity="critical"</code>, אחר כך יורד רמה אחת ונוחת ב-<code>pagerduty-data</code>. שלושת הטיימרים שולטים ברעש: 30 שניות לאסוף אחים, 5 דקות לפני שמספרים לך על alerts חדשים בקבוצה, ו-4 שעות לפני תזכורת שזה עדיין שבור.</p>
<p>ה-<code>inhibit_rules</code> הם כלי אחר. כש-<code>ClusterUnreachable</code> יורה, כל שאר ה-alerts מאותו cluster מושתקים, כי הם סימפטומים של סיבה שאתה כבר מכיר.</p>
<p>לתחזוקה מתוכננת מוסיפים <strong>silence</strong>, שמשתיק alerts תואמים לחלון זמן: <code>amtool silence add alertname=DiskFull instance=db-3 --duration=2h --comment="resize"</code>. ה-inhibition אוטומטי ומבוסס על חוקים, וה-silence ידני ונגמר מעצמו.</p>
<blockquote>💡 מהשטח: הרץ Alertmanager כ-cluster של 3 רפליקות (gossip על port 9094) וכוון <em>כל</em> רפליקה של Prometheus אל <em>כל</em> ה-Alertmanagers. שתי הרפליקות של Prometheus שולחות את אותו alert, ו-Alertmanager עושה dedup. אף פעם אל תעשה load balancing מ-Prometheus ל-Alertmanager דרך VIP של Service אחד.</blockquote>
<p>כל זה מניח ש-Prometheus חי.</p>`
      }
    },
    {
      h: { en: "Why did it run out of memory? Cardinality and sizing", he: "למה נגמר הזיכרון? cardinality ותכנון גודל" },
      body: {
        en: `<p>Prometheus memory depends on the number of <strong>active series in the head block</strong> (the last ~2-3 hours), not on query load or retention. A series is one unique combination of metric name and label values, and the number of combinations is called cardinality. This is why <code>request_id</code> was fatal: every request created a new series.</p>
<p>For planning, count roughly <strong>4-8 KB of RAM per active series</strong>, including headroom for ingestion and queries. With 1M series that gives a working set of ~6-8 GB, so give the pod a 12-16 GB limit. Disk is cheap by comparison, at ~1.3-2 bytes per sample. 1M series at 30s is 33k samples/s ≈ 2.9B samples/day ≈ <strong>4-6 GB/day</strong>.</p>
<p>When memory climbs, these queries find the culprit. Start with the first one:</p>
<pre># total active series right now (and graph it over 7 days)
prometheus_tsdb_head_series

# top 10 metric names by series count  (expensive: run on a quiet replica)
topk(10, count by (__name__) ({__name__=~".+"}))

# which targets expose the most samples per scrape
topk(10, scrape_samples_scraped)

# which targets added the most NEW series last scrape (churn)
topk(10, scrape_series_added)

# how many distinct values does one label have?
count(count by (path) (http_requests_total{job="checkout"}))</pre>
<p>Even faster is the UI page <strong>Status → TSDB Status</strong> (API: <code>/api/v1/status/tsdb</code>). It lists the top metrics by series, the top labels by value count and the top label-value pairs by memory, and the culprit is usually visible in seconds. If the server is already down, <code>promtool tsdb analyze /prometheus</code> reads the files offline.</p>
<p>To stop it from happening again, from the most to the least preferred:</p>
<ul>
<li>Fix the instrumentation, for example record the route template instead of the raw path.</li>
<li>Drop the metric or the label with <code>metric_relabel_configs</code> (drop/labeldrop).</li>
<li>Set <code>sample_limit</code> / <code>label_limit</code> per scrape. The scrape of the bad target fails and its <code>up</code> goes to 0, and Prometheus survives.</li>
<li>Alert on growth, so you hear about it before the OOM:</li>
</ul>
<pre>- alert: PrometheusSeriesGrowth
  expr: prometheus_tsdb_head_series / (prometheus_tsdb_head_series offset 1d) &gt; 1.5
  for: 30m</pre>
<p>This one fires when there are 50% more series than at the same time yesterday, for half an hour.</p>
<blockquote>⚠️ Production tip: churn kills too. A Deployment that rolls 50 pods 20 times a day creates new series for every pod name in each rollout, and the old ones stay in the head block for hours. High churn together with a <code>pod</code> label on per-pod histograms is a classic slow OOM.</blockquote>
<p>You might still ask why the second replica didn't help.</p>`,
        he: `<p>הזיכרון של Prometheus נקבע לפי מספר <strong>הסדרות הפעילות ב-head block</strong> (בערך 2-3 השעות האחרונות), ולא לפי עומס השאילתות או ה-retention. סדרה היא צירוף ייחודי אחד של שם metric וערכי labels, ולמספר הצירופים קוראים cardinality. לכן <code>request_id</code> היה קטלני: כל בקשה יצרה סדרה חדשה.</p>
<p>בתכנון, חשב בערך <strong>4-8 KB של RAM לכל סדרה פעילה</strong>, כולל מרווח ל-ingestion ולשאילתות. עם מיליון סדרות (1M) מתקבל working set של בערך 6-8 GB, אז תן ל-Pod limit של 12-16 GB. הדיסק זול בהשוואה, בערך 1.3-2 בייט לדגימה. מיליון סדרות כל 30 שניות הן 33 אלף דגימות בשנייה ≈ 2.9 מיליארד דגימות ביום ≈ <strong>4-6 GB ביום</strong>.</p>
<p>כשהזיכרון מטפס, השאילתות האלה מוצאות את האשם. התחל בראשונה:</p>
<pre># total active series right now (and graph it over 7 days)
prometheus_tsdb_head_series

# top 10 metric names by series count  (expensive: run on a quiet replica)
topk(10, count by (__name__) ({__name__=~".+"}))

# which targets expose the most samples per scrape
topk(10, scrape_samples_scraped)

# which targets added the most NEW series last scrape (churn)
topk(10, scrape_series_added)

# how many distinct values does one label have?
count(count by (path) (http_requests_total{job="checkout"}))</pre>
<p>עוד יותר מהיר הוא הדף <code>Status → TSDB Status</code> ב-UI (ה-API הוא <code>/api/v1/status/tsdb</code>). הוא מציג את ה-metrics עם הכי הרבה סדרות, את ה-labels עם הכי הרבה ערכים ואת זוגות ה-label-value שתופסים הכי הרבה זיכרון, ובדרך כלל רואים את האשם תוך שניות. אם השרת כבר למטה, הפקודה <code>promtool tsdb analyze /prometheus</code> קוראת את הקבצים בלי שרת חי.</p>
<p>כדי למנוע את המקרה הבא, מהדרך המועדפת לפחות מועדפת:</p>
<ul>
<li>לתקן את ה-instrumentation, למשל לרשום את תבנית ה-route במקום ה-path הגולמי.</li>
<li>להפיל את ה-metric או את ה-label עם <code>metric_relabel_configs</code> (הפעולות drop ו-labeldrop).</li>
<li>להגדיר <code>sample_limit</code> / <code>label_limit</code> לכל scrape. ה-scrape של ה-target הבעייתי נכשל, ה-<code>up</code> שלו יורד ל-0, ו-Prometheus שורד.</li>
<li>להגדיר alert על גדילה, כדי לשמוע על זה לפני ה-OOM:</li>
</ul>
<pre>- alert: PrometheusSeriesGrowth
  expr: prometheus_tsdb_head_series / (prometheus_tsdb_head_series offset 1d) &gt; 1.5
  for: 30m</pre>
<p>הוא יורה כשיש 50% יותר סדרות מאשר אתמול באותה שעה, במשך חצי שעה.</p>
<blockquote>⚠️ טיפ לפרודקשן: גם churn הורג. Deployment שמגלגל 20 פעמים ביום 50 Pods יוצר בכל rollout סדרות חדשות לכל שם של Pod, והישנות נשארות ב-head block שעות. churn גבוה יחד עם label של <code>pod</code> על histograms לכל Pod הוא OOM איטי קלאסי.</blockquote>
<p>ועדיין אפשר לשאול למה הרפליקה השנייה לא עזרה.</p>`
      }
    },
    {
      h: { en: "Two copies and a long memory: HA, remote_write, federation", he: "שני עותקים וזיכרון ארוך: HA, remote_write ו-federation" },
      body: {
        en: `<p><strong>HA</strong> in Prometheus is simple, almost naive. You run two identical replicas that scrape the same targets independently and differ only in an external label (<code>replica: a</code> / <code>replica: b</code>). Each has a full copy. Alertmanager deduplicates the alerts, and the query layer deduplicates the series.</p>
<p>This covers a dead node or an upgrade. It does <em>not</em> cover a cardinality bomb: both replicas scrape the same bad target, so both run out of memory in the same minute.</p>
<p>The second limit is time. Local retention is usually 15d-30d on a single disk. For a view across clusters and a year of history, you add a long-term store:</p>
<table>
<tr><th>Option</th><th>How</th><th>Notes</th></tr>
<tr><td>Thanos</td><td>Sidecar uploads 2h blocks to S3/GCS; Querier fans out and dedups by <code>replica</code> label; Compactor downsamples (5m, 1h)</td><td>Keeps Prometheus as-is; many components to run</td></tr>
<tr><td>Grafana Mimir / Cortex</td><td><code>remote_write</code> to a horizontally-scaled, multi-tenant cluster; HA tracker dedups replica pairs</td><td>Scales to 1B+ series; you operate a distributed system (or buy Grafana Cloud)</td></tr>
<tr><td>VictoriaMetrics</td><td><code>remote_write</code> to single-node or cluster VM; PromQL-compatible (MetricsQL)</td><td>Very RAM/disk efficient; simplest to run</td></tr>
<tr><td>Managed</td><td>Amazon Managed Prometheus, Google Managed Prometheus, Azure Monitor managed Prometheus</td><td>Priced per samples ingested + queried: watch cardinality</td></tr>
</table>
<p>Thanos uploads finished blocks. Most of the others receive data through <code>remote_write</code>: Prometheus keeps scraping, and also pushes each sample out. In this config, note the external labels, which let the store tell the replicas apart, and the last block, which drops noisy metrics before they are sent:</p>
<pre>global:
  external_labels: { cluster: prod-eu-1, replica: a }
remote_write:
  - url: https://mimir.example.com/api/v1/push
    queue_config:
      capacity: 10000
      max_shards: 50
      max_samples_per_send: 2000
    write_relabel_configs:            # don't ship debug/high-churn metrics off-box
      - source_labels: [__name__]
        regex: "apiserver_request_duration_seconds_bucket|etcd_.*"
        action: drop</pre>
<p>The pipe can fall behind, so watch it. <code>prometheus_remote_storage_samples_pending</code> should stay low. Also compare <code>prometheus_remote_storage_queue_highest_timestamp_seconds</code> (before 3.7: <code>prometheus_remote_storage_highest_timestamp_in_seconds</code>) with <code>prometheus_remote_storage_queue_highest_sent_timestamp_seconds</code>. A growing gap means remote_write is lagging, and the WAL is your only buffer, ~2h.</p>
<p>An older way to get a global view is <strong>federation</strong>: a global Prometheus scrapes <code>/federate</code> on the leaf ones. It works only for <em>aggregated</em> series. If you federate <code>{__name__=~".+"}</code> you get one giant scrape that times out, a copy of every series, and all of the cardinality with none of the scalability. Restrict it to the results of recording rules:</p>
<pre>- job_name: federate
  honor_labels: true
  metrics_path: /federate
  params:
    'match[]': [ '{__name__=~"job:.*"}' ]   # only recording-rule outputs</pre>
<blockquote>💡 Real world: a common shape is "Prometheus per cluster (HA pair, 15d local) → remote_write to Mimir or VictoriaMetrics (13 months) → Grafana pointed at the global store". Alerting rules are still evaluated locally, so alerts keep working when the central store is down.</blockquote>
<p>Let's replay that Tuesday with everything in place. The new label reaches production, the scrape of that one service passes its <code>sample_limit</code> and fails, and the team gets an alert that its own <code>up</code> is 0. Prometheus, and everybody else's alerts, keep running.</p>
<p>Remember this much: RAM follows active series, disk follows samples, and a second replica protects you from a dead machine but not from bad data. To see how the same data can travel through a vendor-neutral pipeline, continue with the <a href="#/lesson/obs-otel-collector">OpenTelemetry Collector</a>. To decide which alerts deserve to wake someone, read <a href="#/lesson/rel-runbooks-oncall">runbooks and on-call</a>.</p>`,
        he: `<p><strong>HA</strong> ב-Prometheus הוא פשוט, כמעט נאיבי. מריצים שתי רפליקות זהות שעושות scrape לאותם targets באופן עצמאי, ונבדלות רק ב-external label (<code>replica: a</code> / <code>replica: b</code>). לכל אחת יש עותק מלא. Alertmanager עושה dedup ל-alerts, ושכבת השאילתות עושה dedup לסדרות.</p>
<p>זה מכסה node שמת או שדרוג. זה <em>לא</em> מכסה פצצת cardinality: שתי הרפליקות עושות scrape לאותו target בעייתי, ולשתיהן נגמר הזיכרון באותה דקה.</p>
<p>המגבלה השנייה היא זמן. ה-retention המקומי הוא בדרך כלל 15-30 יום על דיסק אחד. בשביל תמונה על פני כמה clusters ושנה של היסטוריה, מוסיפים store לטווח ארוך:</p>
<table>
<tr><th>אפשרות</th><th>איך</th><th>הערות</th></tr>
<tr><td>Thanos</td><td>Sidecar מעלה blocks של שעתיים ל-S3/GCS; ה-Querier פונה לכולם ועושה dedup לפי label של <code>replica</code>; ה-Compactor עושה downsampling (5m, 1h)</td><td>Prometheus נשאר כמו שהוא; הרבה רכיבים להריץ</td></tr>
<tr><td>Grafana Mimir / Cortex</td><td><code>remote_write</code> ל-cluster multi-tenant שגדל אופקית; HA tracker עושה dedup לזוגות רפליקות</td><td>מגיע ל-מיליארד+ סדרות; אתה מתפעל מערכת מבוזרת (או קונה Grafana Cloud)</td></tr>
<tr><td>VictoriaMetrics</td><td><code>remote_write</code> ל-VM בודד או cluster; תואם PromQL (MetricsQL)</td><td>מאוד חסכוני ב-RAM ודיסק; הכי פשוט להריץ</td></tr>
<tr><td>Managed</td><td>Amazon Managed Prometheus, Google Managed Prometheus, Azure Monitor managed Prometheus</td><td>מתומחר לפי דגימות שנכנסות ונשאלות: תשמור על ה-cardinality</td></tr>
</table>
<p>ב-Thanos מעלים blocks מוכנים. רוב האחרות מקבלות את הנתונים דרך <code>remote_write</code>: Prometheus ממשיך לעשות scrape, ובנוסף דוחף כל דגימה החוצה. בקונפיגורציה הזאת, שים לב ל-external labels, שמאפשרים ל-store להבחין בין הרפליקות, ולבלוק האחרון, שמפיל metrics רועשים לפני השליחה:</p>
<pre>global:
  external_labels: { cluster: prod-eu-1, replica: a }
remote_write:
  - url: https://mimir.example.com/api/v1/push
    queue_config:
      capacity: 10000
      max_shards: 50
      max_samples_per_send: 2000
    write_relabel_configs:            # don't ship debug/high-churn metrics off-box
      - source_labels: [__name__]
        regex: "apiserver_request_duration_seconds_bucket|etcd_.*"
        action: drop</pre>
<p>הצינור הזה יכול לפגר, אז עקוב אחריו. <code>prometheus_remote_storage_samples_pending</code> צריך להישאר נמוך. השווה גם בין <code>prometheus_remote_storage_queue_highest_timestamp_seconds</code> (לפני גרסה 3.7: <code>prometheus_remote_storage_highest_timestamp_in_seconds</code>) לבין <code>prometheus_remote_storage_queue_highest_sent_timestamp_seconds</code>. פער שגדל אומר ש-remote_write מפגר, וה-WAL הוא הבאפר היחיד שלך, בערך שעתיים.</p>
<p>דרך ישנה יותר לקבל תמונה גלובלית היא <strong>federation</strong>: Prometheus גלובלי עושה scrape ל-<code>/federate</code> של המקומיים. היא עובדת רק לסדרות <em>מאוגרגות</em>. אם תעשה federation ל-<code>{__name__=~".+"}</code> תקבל scrape ענק אחד שנופל ב-timeout, עותק של כל סדרה, ואת כל ה-cardinality בלי שום scalability. הגבל אותו לתוצאות של recording rules:</p>
<pre>- job_name: federate
  honor_labels: true
  metrics_path: /federate
  params:
    'match[]': [ '{__name__=~"job:.*"}' ]   # only recording-rule outputs</pre>
<blockquote>💡 מהשטח: מבנה נפוץ הוא "Prometheus לכל cluster (זוג HA עם 15 יום מקומי) ← remote_write ל-Mimir או VictoriaMetrics (13 חודשים) ← Grafana שמכוון ל-store הגלובלי". ה-alerting rules עדיין מחושבים מקומית, ולכן ה-alerts ממשיכים לעבוד גם כשה-store המרכזי למטה.</blockquote>
<p>בוא נריץ מחדש את יום שלישי ההוא כשהכול במקום. ה-label החדש מגיע לפרודקשן, ה-scrape של השירות האחד הזה עובר את ה-<code>sample_limit</code> ונכשל, והצוות מקבל alert שה-<code>up</code> שלו ירד ל-0. בינתיים Prometheus וה-alerts של כל השאר ממשיכים לעבוד.</p>
<p>זה מה שצריך לזכור: ה-RAM הולך אחרי סדרות פעילות, הדיסק הולך אחרי דגימות, ורפליקה שנייה מגנה עליך ממכונה שמתה אבל לא מנתונים גרועים. כדי לראות איך אותם נתונים עוברים ב-pipeline שלא תלוי ב-vendor, המשך אל השיעור על <a href="#/lesson/obs-otel-collector">ה-OpenTelemetry Collector</a>. כדי להחליט אילו alerts ראויים להעיר מישהו, קרא את השיעור על <a href="#/lesson/rel-runbooks-oncall">runbooks ו-on-call</a>.</p>`
      }
    }
  ],
  diagram: `  pods / nodes / exporters  (/metrics)
        ^  scrape every 15-30s (pull)
        |
  +-----+-------------+     +-----+-------------+
  | Prometheus  rep=a |     | Prometheus  rep=b |   identical HA pair
  | SD -> relabel ->  |     | SD -> relabel ->  |
  | head(RAM)+WAL+TSDB|     | head(RAM)+WAL+TSDB|
  | rules (rec/alert) |     | rules (rec/alert) |
  +---+----------+----+     +----+----------+---+
      | alerts   | remote_write  |          |
      v          v               v          v
  Alertmanager x3 (dedup, group, route) -> PagerDuty / Slack / Jira
                 Mimir / Thanos / VictoriaMetrics (13 months) -> Grafana`,
  handsOn: [
    { cmd: "kubectl -n monitoring port-forward svc/prometheus-operated 9090 & curl -s localhost:9090/api/v1/status/tsdb | jq '.data.seriesCountByMetricName[:10]'", what: { en: "Top 10 metrics by series count: the first thing to look at when Prometheus memory grows.", he: "10 ה-metrics עם הכי הרבה סדרות: הדבר הראשון שבודקים כשהזיכרון של Prometheus גדל." } },
    { cmd: "curl -s localhost:9090/api/v1/query --data-urlencode 'query=topk(10, scrape_samples_scraped)' | jq -r '.data.result[] | \"\\(.value[1])  \\(.metric.job) \\(.metric.instance)\"'", what: { en: "Which targets are the heaviest per scrape.", he: "אילו targets הכי כבדים בכל scrape." } },
    { cmd: "promtool check rules rules.yaml && promtool test rules tests.yaml", what: { en: "Lint and unit-test recording/alerting rules in CI before they reach the cluster.", he: "בודקים תקינות ומריצים unit tests ל-recording/alerting rules ב-CI לפני שהם מגיעים לקלאסטר." } },
    { cmd: "amtool --alertmanager.url=http://localhost:9093 config routes test severity=critical team=data", what: { en: "Ask Alertmanager which receiver a given label set would be routed to: test your routing tree without firing a real alert.", he: "שואלים את Alertmanager לאיזה receiver סט labels מסוים ינותב: בודקים את עץ ה-routing בלי להפעיל alert אמיתי." } }
  ],
  mnemonic: {
    en: "\"Discover, Relabel, Scrape, Record, Route.\" And: RAM follows series, disk follows samples, HA doubles both, and cardinality kills both twins at once.",
    he: "\"Discover, Relabel, Scrape, Record, Route.\" ועוד: RAM הולך אחרי סדרות, דיסק הולך אחרי דגימות, HA מכפיל את שניהם, ו-cardinality הורג את שני התאומים באותו רגע."
  },
  pitfalls: [
    { en: "Believing the HA pair protects you from cardinality explosions. Both replicas scrape the same bad target and OOM together.", he: "להאמין שזוג ה-HA מגן עליך מפיצוץ cardinality. שתי הרפליקות עושות scrape לאותו target בעייתי וחוטפות OOM ביחד." },
    { en: "Using relabel_configs to drop a metric. relabel_configs work on targets before the scrape; dropping series needs metric_relabel_configs.", he: "להשתמש ב-relabel_configs כדי להפיל metric. relabel_configs עובדים על targets לפני ה-scrape; כדי להפיל סדרות צריך metric_relabel_configs." },
    { en: "Federating everything into a global Prometheus. Federate only recording-rule aggregates, or use remote_write to a scalable store.", he: "לעשות federation להכל לתוך Prometheus גלובלי. עושים federation רק לאגרגציות של recording rules, או remote_write ל-store שגדל." },
    { en: "Evaluating alerts only in the central long-term store. When it's down or remote_write lags, you're blind exactly when you need alerts.", he: "לחשב alerts רק ב-store המרכזי. כשהוא למטה או ש-remote_write מפגר, אתה עיוור בדיוק כשאתה צריך alerts." }
  ],
  interview: [
    {
      q: { en: "How would you size Prometheus for a cluster with 400 nodes and 8,000 pods?", he: "איך היית עושה sizing ל-Prometheus בקלאסטר עם 400 nodes ו-8,000 פודים?" },
      a: { en: "Estimate active series: node-exporter ~1,000 series/node (400k), kubelet/cAdvisor ~200-400/pod (2-3M), kube-state-metrics ~50/pod (400k), app metrics maybe 300/pod (2.4M) → roughly 5-6M series. At 4-8 KB/series that's 30-45 GB RAM per replica, too big for one instance comfortably, so shard by function (infra vs apps) or use agent mode + remote_write to Mimir/VictoriaMetrics. Then cut: drop unused cAdvisor metrics, recording rules for dashboards, sample_limit per job, and alert on head_series growth.", he: "מעריכים סדרות פעילות: node-exporter בערך 1,000 סדרות ל-node (400 אלף), kubelet/cAdvisor בערך 200-400 לפוד (2-3 מיליון), kube-state-metrics בערך 50 לפוד (400 אלף), metrics של אפליקציות אולי 300 לפוד (2.4 מיליון) ← בערך 5-6 מיליון סדרות. ב-4-8 KB לסדרה זה 30-45 GB RAM לרפליקה, יותר מדי ל-instance אחד בנוחות, אז עושים sharding לפי תפקיד (תשתית מול אפליקציות) או agent mode + remote_write ל-Mimir/VictoriaMetrics. ואז מקצצים: drop ל-metrics לא בשימוש של cAdvisor, recording rules ל-dashboards, sample_limit לכל job, ו-alert על גדילה של head_series." }
    },
    {
      q: { en: "What's the difference between grouping and inhibition in Alertmanager?", he: "מה ההבדל בין grouping ל-inhibition ב-Alertmanager?" },
      a: { en: "Grouping bundles related alerts (same group_by labels) into a single notification, so 200 pod alerts become one message. Inhibition suppresses some alerts entirely while another alert is firing, e.g. mute all service alerts in a cluster when ClusterUnreachable fires for that cluster (matched by equal labels). Grouping reduces message count; inhibition removes symptoms of a known cause.", he: "Grouping מאגד alerts קשורים (אותם labels ב-group_by) להתראה אחת, כך ש-200 alerts של פודים הופכים להודעה אחת. Inhibition מדכא alerts מסוימים לגמרי בזמן ש-alert אחר יורה, למשל משתיק את כל ה-alerts של שירותים בקלאסטר כש-ClusterUnreachable יורה על אותו קלאסטר (התאמה לפי equal labels). Grouping מקטין את מספר ההודעות; inhibition מעלים סימפטומים של סיבה ידועה." }
    }
  ],
  quiz: [
    {
      q: { en: "You need to stop storing a metric that a target exposes. Where do you configure the drop?", he: "אתה צריך להפסיק לשמור metric ש-target חושף. איפה מגדירים את ה-drop?" },
      options: [
        { en: "relabel_configs", he: "relabel_configs" },
        { en: "metric_relabel_configs", he: "metric_relabel_configs" },
        { en: "Alertmanager inhibit_rules", he: "inhibit_rules של Alertmanager" },
        { en: "A recording rule", he: "Recording rule" }
      ],
      answer: 1,
      explain: { en: "metric_relabel_configs run after the scrape on every sample, so they can drop series or labels. relabel_configs run on target labels before the scrape.", he: "metric_relabel_configs רצים אחרי ה-scrape על כל דגימה, ולכן יכולים להפיל סדרות או labels. relabel_configs רצים על ה-labels של ה-target לפני ה-scrape." }
    },
    {
      q: { en: "What mainly determines Prometheus RAM usage?", he: "מה בעיקר קובע את צריכת ה-RAM של Prometheus?" },
      options: [
        { en: "Retention period on disk", he: "תקופת ה-retention על הדיסק" },
        { en: "Number of Grafana users", he: "מספר משתמשי Grafana" },
        { en: "Number of active series in the head block", he: "מספר הסדרות הפעילות ב-head block" },
        { en: "Number of alerting rules", he: "מספר ה-alerting rules" }
      ],
      answer: 2,
      explain: { en: "Active series (and their churn) dominate memory: roughly 4-8 KB each with headroom. Retention mostly affects disk.", he: "סדרות פעילות (וה-churn שלהן) שולטות בזיכרון: בערך 4-8 KB לכל אחת עם מרווח. Retention משפיע בעיקר על הדיסק." }
    },
    {
      q: { en: "Your global Prometheus federates {__name__=~\".+\"} from 12 clusters and keeps timing out. Best fix?", he: "ה-Prometheus הגלובלי שלך עושה federation ל-{__name__=~\".+\"} מ-12 קלאסטרים וכל הזמן נופל ב-timeout. מה התיקון הכי טוב?" },
      options: [
        { en: "Increase scrape_timeout to 5 minutes", he: "להגדיל את scrape_timeout ל-5 דקות" },
        { en: "Federate only recording-rule aggregates (e.g. job:.*) or remote_write to Thanos/Mimir/VictoriaMetrics", he: "לעשות federation רק לאגרגציות של recording rules (למשל job:.*) או remote_write ל-Thanos/Mimir/VictoriaMetrics" },
        { en: "Run the global Prometheus as an HA pair", he: "להריץ את ה-Prometheus הגלובלי כזוג HA" },
        { en: "Lower scrape_interval on the leaf Prometheus servers", he: "להוריד את ה-scrape_interval ב-Prometheus-ים המקומיים" }
      ],
      answer: 1,
      explain: { en: "Federation is for aggregated series only. For full-fidelity global queries use a long-term store built for it.", he: "Federation מיועד רק לסדרות מאוגרגות. לשאילתות גלובליות ברזולוציה מלאה משתמשים ב-store לטווח ארוך שבנוי לזה." }
    },
    {
      q: { en: "Why set sample_limit on a scrape job?", he: "למה להגדיר sample_limit על scrape job?" },
      options: [
        { en: "It makes scrapes faster", he: "זה מאיץ את ה-scrapes" },
        { en: "It compresses samples better on disk", he: "זה דוחס דגימות טוב יותר על הדיסק" },
        { en: "A target exceeding it fails the scrape (up=0) instead of flooding Prometheus with series and OOMing it", he: "target שעובר אותו מכשיל את ה-scrape (up=0) במקום להציף את Prometheus בסדרות ולהפיל אותו ב-OOM" },
        { en: "It limits how many alerts a target can fire", he: "זה מגביל כמה alerts target יכול להפעיל" }
      ],
      answer: 2,
      explain: { en: "sample_limit contains blast radius: one badly instrumented service loses its metrics (and you get an alert on up==0) rather than taking down monitoring for everyone.", he: "sample_limit מגביל את ה-blast radius: שירות אחד עם instrumentation גרוע מאבד את ה-metrics שלו (ואתה מקבל alert על up==0) במקום להפיל את ה-monitoring של כולם." }
    }
  ],
  related: ["obs-metrics", "obs-alerting", "k8s-cluster-observability", "obs-otel-collector", "rel-runbooks-oncall"]
});

window.INFRA.lessons.push({
  id: "obs-logging-pipeline",
  track: "observability",
  order: 21,
  icon: "🪵",
  level: 3,
  minutes: 17,
  title: { en: "Logging Pipelines at Scale", he: "Logging pipelines בסקייל" },
  tldr: {
    en: "A node agent (Fluent Bit, Vector or OTel Collector) tails container logs, parses and enriches them, buffers through backend hiccups and ships them to Loki, Elasticsearch/OpenSearch or a cloud service; at scale the real work is controlling volume and cost: drop, sample, redact, tier and archive.",
    he: "Agent על כל node (Fluent Bit, Vector או OTel Collector) קורא את הלוגים של הקונטיינרים, מפרסר ומעשיר אותם, עושה buffering כשה-backend מגמגם ושולח ל-Loki, Elasticsearch/OpenSearch או שירות ענן; בסקייל העבודה האמיתית היא שליטה בנפח ובעלות: drop, sampling, redaction, tiers וארכוב."
  },
  intro: {
    en: `<p>Finance sends you a screenshot: the logging bill doubled in a month, and nobody launched anything new. The same week, a developer asks for the logs of a failed payment from last Thursday, and they aren't there. So you're paying for more logs than ever, and the one that mattered is missing.</p>
<p>Both problems start in the same place, the path a log line takes from <code>stdout</code> to the place where you search for it. We'll walk that path one station at a time. By the end you'll know where lines get lost, which backend fits which kind of search, and how to cut the volume before it reaches the bill.</p>`,
    he: `<p>ממחלקת הכספים מגיע צילום מסך: החשבון על הלוגים הוכפל בחודש, ואף אחד לא השיק שום דבר חדש. באותו שבוע מפתח מבקש את הלוגים של תשלום שנכשל ביום חמישי שעבר, והם לא שם. כלומר, אתה משלם על יותר לוגים מאי פעם, ודווקא זה שהיה חשוב חסר.</p>
<p>שתי הבעיות מתחילות באותו מקום: הדרך ששורת לוג עוברת מ-<code>stdout</code> ועד המקום שבו מחפשים אותה. נעבור על הדרך הזאת תחנה אחרי תחנה. בסוף תדע איפה שורות הולכות לאיבוד, איזה backend מתאים לאיזה סוג חיפוש, ואיך לחתוך את הנפח לפני שהוא מגיע לחשבון.</p>`
  },
  analogy: {
    en: "A logging pipeline is a city's mail system. Every building has a mailroom clerk (the DaemonSet agent) who collects envelopes, stamps the address (Kubernetes metadata), staples multi-page letters together (multiline), and keeps a storage room for when the trucks are late (buffer). Loki is a warehouse that only labels boxes by street and building, and you open boxes to search; Elasticsearch reads and indexes every word of every letter, so it finds anything instantly but needs a building ten times bigger. Junk mail goes in the shredder before it ever reaches the warehouse.",
    he: "Logging pipeline זה מערכת הדואר של עיר. בכל בניין יש פקיד בחדר הדואר (ה-agent ב-DaemonSet) שאוסף מעטפות, מטביע כתובת (metadata של Kubernetes), מהדק מכתבים של כמה עמודים (multiline), ומחזיק מחסן למקרה שהמשאיות מאחרות (buffer). Loki הוא מחסן שמסמן ארגזים רק לפי רחוב ובניין, וכדי לחפש פותחים ארגזים; Elasticsearch קורא ומאנדקס כל מילה בכל מכתב, אז הוא מוצא הכל מיד אבל צריך בניין גדול פי עשרה. דואר זבל הולך לגורסה לפני שהוא בכלל מגיע למחסן."
  },
  sections: [
    {
      h: { en: "The journey of a log line: from stdout to the backend", he: "המסע של שורת לוג: מ-stdout ועד ה-backend" },
      body: {
        en: `<p>In Kubernetes, an app just writes to stdout/stderr. The container runtime takes each line and writes it to <code>/var/log/pods/&lt;ns&gt;_&lt;pod&gt;_&lt;uid&gt;/&lt;container&gt;/0.log</code> (symlinked from <code>/var/log/containers/</code>) in CRI format: <code>2026-11-14T09:12:03.512Z stdout F {"level":"info",...}</code>.</p>
<p>These files don't stay long. The kubelet rotates them at <code>containerLogMaxSize</code> (default 10Mi) and keeps <code>containerLogMaxFiles</code> (default 5). Remember these two numbers, because they set the deadline for everyone who comes next.</p>
<p>A <strong>DaemonSet agent</strong> runs on every node, tails those files, adds Kubernetes metadata (namespace, pod, labels) from the API server, and ships the result. Three agents are common:</p>
<table>
<tr><th>Agent</th><th>Written in</th><th>Typical footprint</th><th>Strengths</th></tr>
<tr><td>Fluent Bit</td><td>C</td><td>~20-60 MB RAM</td><td>The default in EKS/AKS/GKE add-ons, huge plugin set</td></tr>
<tr><td>Vector</td><td>Rust</td><td>~50-150 MB</td><td>VRL transform language, strong buffering, also works as aggregator</td></tr>
<tr><td>OTel Collector</td><td>Go</td><td>~100-200 MB</td><td>One agent for logs, metrics and traces; OTLP end to end</td></tr>
</table>
<p>This is what the job looks like in Fluent Bit. The <code>[INPUT]</code> block reads the files, and the <code>[FILTER]</code> block adds the metadata:</p>
<pre>[INPUT]
    Name              tail
    Path              /var/log/containers/*.log
    Exclude_Path      /var/log/containers/*_kube-system_*.log
    multiline.parser  cri
    Tag               kube.*
    DB                /var/fluent-bit/state/flb_kube.db   # remembers file offsets across restarts
    Mem_Buf_Limit     50MB
    storage.type      filesystem

[FILTER]
    Name                kubernetes
    Match               kube.*
    Merge_Log           On          # parse JSON log body into fields
    Keep_Log            Off
    Labels              On
    Annotations         Off</pre>
<p>At higher volumes, teams add an <strong>aggregator tier</strong> between the agents and the backend: a Vector or OTel Collector Deployment, or Kafka. It absorbs backend outages, keeps the redaction and routing rules in one place, and leaves the agents on the nodes thin.</p>
<blockquote>💡 Real world: the agent has to remember how far it read in each file. That state (<code>DB</code> in Fluent Bit, <code>data_dir</code> in Vector, the <code>storage</code> extension for the OTel file_log receiver) must live on a hostPath. Without it, every agent restart either ships the last 50 MB of every file again (duplicates) or skips to the end (loss).</blockquote>
<p>The agent now has lines of text. What it needs is events.</p>`,
        he: `<p>ב-Kubernetes האפליקציה פשוט כותבת ל-stdout/stderr. ה-container runtime לוקח כל שורה וכותב אותה אל <code>/var/log/pods/&lt;ns&gt;_&lt;pod&gt;_&lt;uid&gt;/&lt;container&gt;/0.log</code> (עם symlink מ-<code>/var/log/containers/</code>) בפורמט CRI: <code>2026-11-14T09:12:03.512Z stdout F {"level":"info",...}</code>.</p>
<p>הקבצים האלה לא נשארים הרבה זמן. ה-kubelet עושה להם rotation ב-<code>containerLogMaxSize</code> (ברירת מחדל 10Mi) ושומר <code>containerLogMaxFiles</code> (ברירת מחדל 5). זכור את שני המספרים האלה, כי הם קובעים את הדדליין לכל מי שבא אחר כך.</p>
<p><strong>Agent ב-DaemonSet</strong> רץ על כל node, קורא את הקבצים, מוסיף metadata של Kubernetes (namespace, pod, labels) מה-API server ושולח את התוצאה. שלושה agents נפוצים:</p>
<table>
<tr><th>Agent</th><th>כתוב ב-</th><th>צריכה טיפוסית</th><th>חוזקות</th></tr>
<tr><td>Fluent Bit</td><td>C</td><td>בערך 20-60 MB RAM</td><td>ברירת המחדל ב-add-ons של EKS/AKS/GKE, המון plugins</td></tr>
<tr><td>Vector</td><td>Rust</td><td>בערך 50-150 MB</td><td>שפת ה-transform VRL, buffering חזק, עובד גם כ-aggregator</td></tr>
<tr><td>OTel Collector</td><td>Go</td><td>בערך 100-200 MB</td><td>Agent אחד ללוגים, metrics ו-traces; OTLP מקצה לקצה</td></tr>
</table>
<p>כך העבודה הזאת נראית ב-Fluent Bit. הבלוק <code>[INPUT]</code> קורא את הקבצים, והבלוק <code>[FILTER]</code> מוסיף את ה-metadata:</p>
<pre>[INPUT]
    Name              tail
    Path              /var/log/containers/*.log
    Exclude_Path      /var/log/containers/*_kube-system_*.log
    multiline.parser  cri
    Tag               kube.*
    DB                /var/fluent-bit/state/flb_kube.db   # remembers file offsets across restarts
    Mem_Buf_Limit     50MB
    storage.type      filesystem

[FILTER]
    Name                kubernetes
    Match               kube.*
    Merge_Log           On          # parse JSON log body into fields
    Keep_Log            Off
    Labels              On
    Annotations         Off</pre>
<p>בנפחים גבוהים מוסיפים <strong>שכבת aggregator</strong> בין ה-agents ל-backend: Deployment של Vector או של OTel Collector, או Kafka. היא סופגת נפילות של ה-backend, מרכזת במקום אחד את חוקי ה-redaction וה-routing, ומשאירה את ה-agents על ה-nodes רזים.</p>
<blockquote>💡 מהשטח: ה-agent חייב לזכור עד איפה הוא קרא בכל קובץ. ה-state הזה (<code>DB</code> ב-Fluent Bit, <code>data_dir</code> ב-Vector, ה-extension של <code>storage</code> ל-file_log receiver של OTel) חייב לשבת על hostPath. בלעדיו, כל ריסטארט של ה-agent שולח מחדש את ה-50 MB האחרונים של כל קובץ (כפילויות) או קופץ לסוף (אובדן).</blockquote>
<p>ל-agent יש עכשיו שורות טקסט. מה שהוא צריך זה אירועים.</p>`
      }
    },
    {
      h: { en: "One event, forty lines: parsing and multiline", he: "אירוע אחד, ארבעים שורות: parsing ו-multiline" },
      body: {
        en: `<p>The cheapest parsing is the parsing you don't do. If the app <strong>emits JSON</strong> (<code>{"ts":"...","level":"error","msg":"...","trace_id":"..."}</code>), the agent only has to merge fields. If it writes free text, somebody has to run regular expressions, and at 50k lines/s that burns real CPU on every node.</p>
<p>Then there is <strong>multiline</strong>. A Java stack trace is 40 lines on stdout, but it is one event. Without special handling each line becomes a log record of its own. A search for the exception finds a fragment, and the line count (and the bill) explodes.</p>
<p>An agent can glue the lines back together if you tell it what a first line looks like. In this Fluent Bit parser, a record starts with a timestamp, and lines that begin with "at ..." or "Caused by" continue it:</p>
<pre>[MULTILINE_PARSER]
    name          java_stack
    type          regex
    flush_timeout 1000
    # a new record starts with a timestamp; "at ..." / "Caused by" lines continue it
    rule  "start_state"  "/^\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}/"  "cont"
    rule  "cont"         "/^\\s+(at|\\.{3})\\s|^Caused by:/"         "cont"

[FILTER]
    Name                  multiline
    Match                 kube.*
    multiline.key_content log
    multiline.parser      java_stack, go, python</pre>
<p>Other agents have the same idea under another name. In Vector it's a <code>reduce</code> transform, or the <code>multiline</code> option on the <code>file</code>/<code>kubernetes_logs</code> source. In the OTel Collector it's <code>multiline: { line_start_pattern: '^\\d{4}-' }</code> on the file_log receiver.</p>
<blockquote>⚠️ Production tip: the best multiline fix is in the app: a JSON logger puts the whole stack trace into one <code>"stack"</code> field. Multiline in the agent is a regex guess that breaks the day someone changes the log format.</blockquote>
<p>The events are clean now. What happens to them when the backend isn't ready to take them?</p>`,
        he: `<p>ה-parsing הכי זול הוא זה שלא עושים. אם האפליקציה <strong>מוציאה JSON</strong> (<code>{"ts":"...","level":"error","msg":"...","trace_id":"..."}</code>), ה-agent צריך רק למזג שדות. אם היא כותבת טקסט חופשי, מישהו צריך להריץ regex, וב-50 אלף שורות בשנייה זה שורף CPU אמיתי על כל node.</p>
<p>ויש גם <strong>multiline</strong>. stack trace של Java הוא 40 שורות ב-stdout, אבל הוא אירוע אחד. בלי טיפול מיוחד, כל שורה הופכת לרשומת לוג נפרדת. חיפוש של ה-exception מוצא חתיכה, ומספר השורות (והחשבון) מתפוצץ.</p>
<p>ה-agent יכול להדביק את השורות בחזרה, אם תגיד לו איך נראית שורה ראשונה. ב-parser הזה של Fluent Bit רשומה מתחילה ב-timestamp, ושורות שמתחילות ב-"at ..." או ב-"Caused by" ממשיכות אותה:</p>
<pre>[MULTILINE_PARSER]
    name          java_stack
    type          regex
    flush_timeout 1000
    # a new record starts with a timestamp; "at ..." / "Caused by" lines continue it
    rule  "start_state"  "/^\\d{4}-\\d{2}-\\d{2}[ T]\\d{2}:\\d{2}/"  "cont"
    rule  "cont"         "/^\\s+(at|\\.{3})\\s|^Caused by:/"         "cont"

[FILTER]
    Name                  multiline
    Match                 kube.*
    multiline.key_content log
    multiline.parser      java_stack, go, python</pre>
<p>ב-agents אחרים יש אותו רעיון בשם אחר. ב-Vector זה transform של <code>reduce</code>, או האפשרות <code>multiline</code> על ה-source של <code>file</code>/<code>kubernetes_logs</code>. ב-OTel Collector זה <code>multiline: { line_start_pattern: '^\\d{4}-' }</code> על ה-file_log receiver.</p>
<blockquote>⚠️ טיפ לפרודקשן: התיקון הכי טוב ל-multiline הוא באפליקציה: JSON logger מכניס את כל ה-stack trace לשדה <code>"stack"</code> אחד. ה-multiline ב-agent הוא ניחוש עם regex, והוא נשבר ביום שמישהו משנה את פורמט הלוג.</blockquote>
<p>האירועים נקיים עכשיו. מה קורה להם כשה-backend לא מוכן לקבל אותם?</p>`
      }
    },
    {
      h: { en: "When the backend is slow: buffers and backpressure", he: "כשה-backend איטי: buffers ו-backpressure" },
      body: {
        en: `<p>Every backend has bad moments. Elasticsearch rejects bulk requests with <code>429 es_rejected_execution_exception</code>, Loki returns <code>429 rate limit exceeded</code> per tenant, and CloudWatch throttles <code>PutLogEvents</code>. The agent then has to hold the data somewhere and slow down its own inputs. This is called <strong>backpressure</strong>, and the choice you make is what gives way.</p>
<ul>
<li><strong>Memory buffer only</strong> is fast, but it's small and it is lost when the agent restarts. Fluent Bit with <code>Mem_Buf_Limit 50MB</code> <em>pauses</em> the tail input when the buffer is full.</li>
<li><strong>A filesystem buffer</strong> survives restarts and holds hours of logs. In Fluent Bit it is <code>storage.type filesystem</code> + <code>storage.total_limit_size 5G</code> per output.</li>
<li><strong>When the buffer is full</strong> you either block or drop. Blocking means the agent stops reading, and lines are lost if the kubelet rotates the file away in the meantime. Dropping means it keeps reading and throws away the oldest or newest lines.</li>
</ul>
<p>Vector makes the choice explicit. Look at <code>when_full</code>:</p>
<pre>sinks:
  loki:
    type: loki
    inputs: [redact]
    endpoint: http://loki-gateway.logging:80
    labels: { namespace: "{{ kubernetes.pod_namespace }}", app: "{{ kubernetes.pod_labels.app }}" }
    encoding: { codec: json }
    buffer:
      type: disk
      max_size: 5368709120     # 5 GiB on the node
      when_full: block         # or drop_newest for non-critical streams
    request:
      retry_max_duration_secs: 3600</pre>
<p>How much time does this buy? A node that writes 2 MB/s of logs fills a 5 GiB buffer in ~43 minutes of backend outage. After that, "block" leaves you with the kubelet's files only. For a pod that writes 10 MB/min, 5 x 10Mi files are just ~5 minutes before unread data is deleted. This is one way last Thursday's payment log can disappear without a single error in the app.</p>
<blockquote>💡 Real world: when losing logs is not acceptable, put Kafka (or Kinesis/Event Hubs) between the agents and the indexer. The agent only needs Kafka to be up, the indexers consume at their own pace, and you can replay after an Elasticsearch outage.</blockquote>
<p>So far "the backend" was a box with a name. Its choice decides both what you can search and what you pay.</p>`,
        he: `<p>לכל backend יש רגעים רעים. Elasticsearch דוחה bulk requests עם <code>429 es_rejected_execution_exception</code>, Loki מחזיר <code>429 rate limit exceeded</code> לכל tenant, ו-CloudWatch עושה throttling ל-<code>PutLogEvents</code>. ה-agent צריך להחזיק את המידע איפשהו ולהאט את ה-inputs שלו. לזה קוראים <strong>backpressure</strong>, ואתה בוחר על מה מוותרים.</p>
<ul>
<li><strong>Buffer רק בזיכרון</strong> הוא מהיר, אבל הוא קטן והולך לאיבוד בריסטארט של ה-agent. Fluent Bit עם <code>Mem_Buf_Limit 50MB</code> <em>עוצר</em> את ה-tail input כשה-buffer מלא.</li>
<li><strong>Buffer על הדיסק</strong> שורד ריסטארטים ומחזיק שעות של לוגים. ב-Fluent Bit זה <code>storage.type filesystem</code> + <code>storage.total_limit_size 5G</code> לכל output.</li>
<li><strong>כשה-buffer מלא</strong> בוחרים בין block ל-drop. ב-block ה-agent מפסיק לקרוא, ושורות הולכות לאיבוד אם ה-kubelet עושה בינתיים rotation לקובץ. ב-drop הוא ממשיך לקרוא וזורק את השורות הישנות או החדשות.</li>
</ul>
<p>ב-Vector הבחירה מפורשת. הסתכל על <code>when_full</code>:</p>
<pre>sinks:
  loki:
    type: loki
    inputs: [redact]
    endpoint: http://loki-gateway.logging:80
    labels: { namespace: "{{ kubernetes.pod_namespace }}", app: "{{ kubernetes.pod_labels.app }}" }
    encoding: { codec: json }
    buffer:
      type: disk
      max_size: 5368709120     # 5 GiB on the node
      when_full: block         # or drop_newest for non-critical streams
    request:
      retry_max_duration_secs: 3600</pre>
<p>כמה זמן זה קונה לך? node שכותב 2 MB/s של לוגים ממלא buffer של 5 GiB תוך בערך 43 דקות של נפילת backend. אחרי זה, "block" משאיר אותך רק עם הקבצים של ה-kubelet. ל-Pod שכותב 10 MB לדקה, 5 קבצים של 10Mi הם רק בערך 5 דקות עד שמידע שלא נקרא נמחק. זאת אחת הדרכים שבהן הלוג של התשלום מיום חמישי נעלם בלי שום שגיאה באפליקציה.</p>
<blockquote>💡 מהשטח: כשאובדן לוגים לא מקובל, שים Kafka (או Kinesis/Event Hubs) בין ה-agents ל-indexer. ה-agent צריך רק ש-Kafka יהיה למעלה, ה-indexers צורכים בקצב שלהם, ואפשר לעשות replay אחרי נפילה של Elasticsearch.</blockquote>
<p>עד עכשיו "ה-backend" היה קופסה עם שם. הבחירה בו קובעת גם מה תוכל לחפש וגם כמה תשלם.</p>`
      }
    },
    {
      h: { en: "Index the labels or index every word? Choosing a backend", he: "לאנדקס labels או כל מילה? בחירת backend" },
      body: {
        en: `<p>The big difference between backends is what they index. <strong>Loki</strong> indexes only a small set of <em>labels</em> per stream (namespace, app, level) and keeps compressed chunks of the raw lines in object storage. A query picks streams by label and then greps their chunks in parallel. You can see both steps in LogQL, the labels in braces and the filters after them:</p>
<pre># LogQL: errors in checkout in the last hour, parsed as JSON, slow ones only
{namespace="shop", app="checkout"} |= "error" | json | duration_ms &gt; 500

# metric from logs: 5xx per second per route
sum by (route) (rate({app="checkout"} | json | status &gt;= 500 [5m]))</pre>
<p>Ingest and storage are cheap this way. The price is paid in searches such as "find this string across all apps for 30 days", which are slow and expensive.</p>
<p>Loki's rule #1 follows from this: <strong>labels are for low-cardinality routing, content is for filtering</strong>. Never make <code>user_id</code>, <code>trace_id</code> or a <code>pod</code> IP a label, because each unique combination is a separate stream with its own chunks and index entries. Aim for streams in the thousands to tens of thousands, not millions.</p>
<p><strong>Elasticsearch/OpenSearch</strong> takes the opposite approach and builds an inverted index of every token. You get arbitrary full-text search in milliseconds and aggregations on any field. In return, indexing costs CPU, and the index takes roughly 1-1.5x the raw size (more with replicas), on fast disks, with JVM heaps to tune. ILM/ISM policies roll the data hot → warm → cold → delete.</p>
<p>The table puts these next to the cloud services:</p>
<table>
<tr><th>Option</th><th>Indexes</th><th>Rough list price (verify, varies by region/contract)</th><th>Best for</th></tr>
<tr><td>Loki (self-hosted on S3)</td><td>Labels only</td><td>S3 ~$0.023/GB-month + compute; often &lt; $0.10 per GB ingested all-in</td><td>Kubernetes app logs, high volume, label-driven debugging</td></tr>
<tr><td>Elasticsearch / OpenSearch</td><td>Every token</td><td>Mostly compute + SSD; self-managed commonly $0.50-$1.50 per GB ingested at 30d retention</td><td>Security analytics, full-text search, ad-hoc aggregations</td></tr>
<tr><td>AWS CloudWatch Logs</td><td>Full-text scan (Logs Insights)</td><td>$0.50/GB ingest (Standard), $0.25/GB (Infrequent Access), $0.03/GB-month storage, $0.005/GB scanned</td><td>AWS-native, low ops, moderate volume</td></tr>
<tr><td>Azure Log Analytics</td><td>KQL over columnar store</td><td>Analytics logs ~$2.30/GB pay-as-you-go (31 days included), Basic/Auxiliary tiers much cheaper with query fees; commitment tiers discount</td><td>Azure-native, Sentinel</td></tr>
</table>
<blockquote>⚠️ Production tip: the bill is almost always <em>ingest volume</em>, not storage. 1 TB/day into the Analytics tier of Log Analytics at list price is ~$70k/month, and the same into CloudWatch Standard is ~$15k/month. Cutting 40% of debug and health-check noise in the agent is worth more than any backend tuning.</blockquote>
<p>That brings us back to the screenshot from Finance.</p>`,
        he: `<p>ההבדל הגדול בין backends הוא מה הם מאנדקסים. <strong>Loki</strong> מאנדקס רק סט קטן של <em>labels</em> לכל stream (namespace, app, level), ושומר chunks דחוסים של השורות הגולמיות ב-object storage. שאילתה בוחרת streams לפי labels ואז עושה grep על ה-chunks שלהם במקביל. ב-LogQL רואים את שני השלבים, ה-labels בסוגריים המסולסלים והמסננים אחריהם:</p>
<pre># LogQL: errors in checkout in the last hour, parsed as JSON, slow ones only
{namespace="shop", app="checkout"} |= "error" | json | duration_ms &gt; 500

# metric from logs: 5xx per second per route
sum by (route) (rate({app="checkout"} | json | status &gt;= 500 [5m]))</pre>
<p>ככה ה-ingest והאחסון זולים. את המחיר משלמים בחיפושים כמו "מצא את המחרוזת הזאת בכל האפליקציות ב-30 הימים האחרונים", שהם איטיים ויקרים.</p>
<p>מכאן נובע חוק מספר 1 של Loki: <strong>labels הם ל-routing עם cardinality נמוך, התוכן הוא לסינון</strong>. אף פעם אל תהפוך <code>user_id</code>, <code>trace_id</code> או IP של <code>pod</code> ל-label, כי כל צירוף ייחודי הוא stream נפרד עם chunks ורשומות index משלו. כוון לאלפים עד עשרות אלפי streams, לא למיליונים.</p>
<p><strong>Elasticsearch/OpenSearch</strong> הולך בכיוון ההפוך ובונה inverted index לכל token. אתה מקבל חיפוש full-text חופשי במילישניות ואגרגציות על כל שדה. בתמורה, האינדוקס עולה CPU, וה-index תופס בערך 1-1.5 מהגודל הגולמי (יותר עם רפליקות), על דיסקים מהירים ועם JVM heaps לכוונן. מדיניות ILM/ISM מגלגלת את הנתונים hot ← warm ← cold ← delete.</p>
<p>הטבלה שמה אותם ליד שירותי הענן:</p>
<table>
<tr><th>אפשרות</th><th>מה מאונדקס</th><th>מחיר מחירון בערך (תבדוק, משתנה לפי region וחוזה)</th><th>הכי מתאים ל-</th></tr>
<tr><td>Loki (self-hosted על S3)</td><td>רק labels</td><td>S3 בערך $0.023 ל-GB לחודש + compute; לרוב פחות מ-$0.10 ל-GB שנכנס, הכל כלול</td><td>לוגים של אפליקציות ב-Kubernetes, נפח גבוה, דיבאג לפי labels</td></tr>
<tr><td>Elasticsearch / OpenSearch</td><td>כל token</td><td>בעיקר compute + SSD; self-managed בדרך כלל $0.50-$1.50 ל-GB שנכנס עם retention של 30 יום</td><td>Security analytics, חיפוש full-text, אגרגציות אד-הוק</td></tr>
<tr><td>AWS CloudWatch Logs</td><td>סריקת full-text (Logs Insights)</td><td>$0.50 ל-GB ingest (Standard), $0.25 ל-GB (Infrequent Access), $0.03 ל-GB לחודש אחסון, $0.005 ל-GB שנסרק</td><td>AWS-native, מעט תפעול, נפח בינוני</td></tr>
<tr><td>Azure Log Analytics</td><td>KQL על store עמודתי</td><td>Analytics logs בערך $2.30 ל-GB ב-pay-as-you-go (31 יום כלולים), tiers של Basic/Auxiliary הרבה יותר זולים עם תשלום על שאילתות; commitment tiers נותנים הנחה</td><td>Azure-native, Sentinel</td></tr>
</table>
<blockquote>⚠️ טיפ לפרודקשן: החשבון הוא כמעט תמיד <em>נפח ה-ingest</em>, לא האחסון. 1 TB ביום ל-Analytics tier של Log Analytics במחיר מחירון עולה בערך $70k לחודש, ואותו נפח ל-CloudWatch Standard עולה בערך $15k לחודש. לחתוך ב-agent 40% מרעש ה-debug וה-health checks שווה יותר מכל כוונון של ה-backend.</blockquote>
<p>וזה מחזיר אותנו לצילום המסך ממחלקת הכספים.</p>`
      }
    },
    {
      h: { en: "Paying less without losing what matters", he: "לשלם פחות בלי לאבד את מה שחשוב" },
      body: {
        en: `<p>The earlier in the pipeline you cut, the less you pay, so do it in the agent if you can. The order matters:</p>
<ol>
<li><strong>Drop</strong> what nobody reads: DEBUG in prod, kube-probe health checks, access logs of successful <code>GET /healthz</code>. This typically saves 30-60% of the volume.</li>
<li><strong>Sample</strong> INFO that is high in volume and low in value. Keep 1 in 10 successful access logs, but 100% of WARN/ERROR.</li>
<li><strong>Redact</strong> PII and secrets before the data leaves the node. Once an email or a card number sits in 3 replicas and an S3 archive, deleting it for a GDPR request is a project.</li>
<li><strong>Route</strong> by type to different backends and retentions.</li>
</ol>
<p>Here are the first three as Vector transforms. Each one takes the previous one as its input:</p>
<pre>transforms:
  drop_noise:
    type: filter
    inputs: [k8s]
    condition: '.level != "debug" &amp;&amp; !match(string(.message) ?? "", r"kube-probe|GET /healthz")'
  sample_access:
    type: sample
    inputs: [drop_noise]
    rate: 10                          # keep 1 in 10 ...
    exclude: '.level == "error" || .level == "warn" || (.status ?? 0) &gt;= 500'
  redact:
    type: remap
    inputs: [sample_access]
    source: |
      .message = redact(string!(.message), filters: [r'\\b[\\w.+-]+@[\\w-]+\\.[\\w.]+\\b', r'\\b(?:\\d[ -]?){13,16}\\b'])
      del(.authorization)</pre>
<p>The <code>exclude</code> line is the important one: errors, warnings and 5xx responses skip the sampling and are always kept.</p>
<p>What remains doesn't have to be equally expensive forever. That is the idea of <strong>retention tiers</strong>. Keep logs hot and searchable for 7-14 days, where 95% of queries land, and in a cheaper warm tier for 30-90 days. Then archive them compressed to S3 (gzip/zstd shrinks JSON logs 8-15x), with a lifecycle to Glacier Instant/Flexible Retrieval for 1-7 years. If an investigation needs them, you rehydrate on demand (Athena over S3, or a Loki/Elastic restore).</p>
<p><strong>Audit logs are different.</strong> Kubernetes API audit, CloudTrail, database access and admin actions get a separate pipeline that is <em>never</em> sampled or dropped. It writes to an append-only destination (S3 Object Lock in compliance mode, in a separate account). Regulation sets the retention (SOC 2, PCI DSS: 1 year with 3 months immediately available), and only security has access.</p>
<blockquote>💡 Real world: show every team a dashboard of bytes/day per namespace, built from the agent's own metrics (<code>fluentbit_output_proc_bytes_total</code> or <code>vector_component_sent_event_bytes_total</code>). Showback ends the "one service logs every request body at INFO" problem faster than any policy.</blockquote>
<p>Now you can answer both messages. For the bill, that dashboard names the namespace that grew, and a <code>filter</code> in the agent cuts it. For the missing payment log, check three things: whether the agent paused or dropped, whether its offsets survived the last restart, and whether a sampling rule was too wide.</p>
<p>In short: tail, tag, trim, tier, and do the trimming at the edge. Next, see how one agent can carry logs, metrics and traces together in the <a href="#/lesson/obs-otel-collector">OpenTelemetry Collector</a>, or go back to the basics of good log lines in <a href="#/lesson/obs-logs">Logs</a>.</p>`,
        he: `<p>ככל שחותכים מוקדם יותר ב-pipeline, משלמים פחות, אז עשה את זה ב-agent אם אפשר. הסדר חשוב:</p>
<ol>
<li><strong>Drop</strong> למה שאף אחד לא קורא: DEBUG בפרודקשן, health checks של kube-probe, access logs של <code>GET /healthz</code> מוצלחים. החיסכון הטיפוסי הוא 30-60% מהנפח.</li>
<li><strong>Sampling</strong> ל-INFO שהנפח שלו גבוה והערך שלו נמוך. שמור 1 מכל 10 access logs מוצלחים, אבל 100% מה-WARN/ERROR.</li>
<li><strong>Redaction</strong> ל-PII ולסודות לפני שהמידע יוצא מה-node. ברגע שמייל או מספר כרטיס יושבים ב-3 רפליקות ובארכיון ב-S3, למחוק אותם בגלל בקשת GDPR זה פרויקט.</li>
<li><strong>Routing</strong> לפי סוג, ל-backends ול-retentions שונים.</li>
</ol>
<p>הנה שלושת הראשונים כ-transforms של Vector. כל אחד מקבל את הקודם כ-input:</p>
<pre>transforms:
  drop_noise:
    type: filter
    inputs: [k8s]
    condition: '.level != "debug" &amp;&amp; !match(string(.message) ?? "", r"kube-probe|GET /healthz")'
  sample_access:
    type: sample
    inputs: [drop_noise]
    rate: 10                          # keep 1 in 10 ...
    exclude: '.level == "error" || .level == "warn" || (.status ?? 0) &gt;= 500'
  redact:
    type: remap
    inputs: [sample_access]
    source: |
      .message = redact(string!(.message), filters: [r'\\b[\\w.+-]+@[\\w-]+\\.[\\w.]+\\b', r'\\b(?:\\d[ -]?){13,16}\\b'])
      del(.authorization)</pre>
<p>השורה החשובה היא <code>exclude</code>: שגיאות, אזהרות ותשובות 5xx מדלגות על ה-sampling ותמיד נשמרות.</p>
<p>מה שנשאר לא חייב להיות יקר באותה מידה לנצח. זה הרעיון של <strong>retention tiers</strong>. שמור לוגים ב-hot, זמינים לחיפוש, 7-14 יום (שם נוחתות 95% מהשאילתות), וב-warm הזול יותר 30-90 יום. אחר כך ארכב אותם דחוסים ל-S3 (gzip/zstd מכווצים לוגים ב-JSON פי 8-15), עם lifecycle ל-Glacier Instant/Flexible Retrieval ל-1-7 שנים. אם חקירה צריכה אותם, מחזירים לפי דרישה (Athena על S3, או restore ב-Loki/Elastic).</p>
<p><strong>Audit logs הם סיפור אחר.</strong> Kubernetes API audit, CloudTrail, גישה ל-DB ופעולות admin מקבלים pipeline נפרד, <em>אף פעם</em> בלי sampling או drop. הוא כותב ליעד append-only (S3 Object Lock ב-compliance mode, ב-account נפרד). הרגולציה קובעת את ה-retention (SOC 2, PCI DSS: שנה, מתוכה 3 חודשים זמינים מיד), ורק לצוות ה-security יש גישה.</p>
<blockquote>💡 מהשטח: הראה לכל צוות dashboard של בייטים ביום לפי namespace, מתוך ה-metrics של ה-agent עצמו (<code>fluentbit_output_proc_bytes_total</code> או <code>vector_component_sent_event_bytes_total</code>). showback פותר את הבעיה של "שירות אחד כותב ללוג כל request body ב-INFO" מהר יותר מכל policy.</blockquote>
<p>עכשיו אתה יכול לענות על שתי ההודעות. בעניין החשבון, ה-dashboard הזה מראה איזה namespace גדל, ו-<code>filter</code> ב-agent חותך אותו. בעניין הלוג החסר של התשלום, בדוק שלושה דברים: אם ה-agent עצר או זרק שורות, אם ה-offsets שלו שרדו את הריסטארט האחרון, ואם חוק sampling היה רחב מדי.</p>
<p>בקצרה: קוראים, מתייגים, מקצצים ומחלקים ל-tiers, ואת הקיצוץ עושים בקצה. בהמשך תוכל לראות איך agent אחד נושא ביחד לוגים, metrics ו-traces בשיעור על <a href="#/lesson/obs-otel-collector">ה-OpenTelemetry Collector</a>, או לחזור ליסודות של שורת לוג טובה בשיעור על <a href="#/lesson/obs-logs">לוגים</a>.</p>`
      }
    }
  ],
  diagram: `  node 1..N
  [app pods] -> stdout -> /var/log/containers/*.log  (kubelet rotates 10Mi x5)
                                 |
                       DaemonSet agent (Fluent Bit / Vector / OTel)
                       tail -> parse/multiline -> k8s metadata
                       -> drop debug -> sample -> redact PII
                       -> disk buffer (backpressure)
                                 |
                  (optional) Kafka / aggregator tier
            +--------------------+--------------------+------------------+
            v                    v                    v                  v
      Loki (labels,        Elasticsearch/        CloudWatch /       Audit pipeline
      chunks on S3)        OpenSearch (FTS)      Log Analytics      (no sampling,
            |                    |                                   S3 Object Lock)
            +---- hot 7-14d -> warm 30-90d -> S3 archive / Glacier 1-7y`,
  handsOn: [
    { cmd: "kubectl -n logging logs ds/fluent-bit --tail=50 | grep -Ei 'retry|error|pause|chunk'", what: { en: "Look for retries, paused inputs and buffer overflow messages: the first signs of backpressure.", he: "מחפשים retries, inputs שנעצרו והודעות על buffer מלא: הסימנים הראשונים ל-backpressure." } },
    { cmd: "kubectl -n logging port-forward ds/fluent-bit 2020 & curl -s localhost:2020/api/v1/metrics/prometheus | grep -E 'output_(retries|dropped|errors)'", what: { en: "Fluent Bit's own metrics: retries_failed and dropped_records tell you whether logs are being lost.", he: "ה-metrics של Fluent Bit עצמו: retries_failed ו-dropped_records אומרים לך אם לוגים הולכים לאיבוד." } },
    { cmd: "logcli query '{namespace=\"shop\", app=\"checkout\"} |= \"error\" | json | status >= 500' --since=1h --limit=20", what: { en: "Run a LogQL query from the terminal against Loki.", he: "מריצים שאילתת LogQL מהטרמינל מול Loki." } },
    { cmd: "logcli series '{namespace=\"shop\"}' --analyze-labels --since=1h", what: { en: "See how many streams each label creates in Loki: catch a high-cardinality label before it hurts.", he: "רואים כמה streams כל label יוצר ב-Loki: תופסים label עם cardinality גבוה לפני שהוא כואב." } }
  ],
  mnemonic: {
    en: "\"Tail, Tag, Trim, Tier.\" Tail the files, tag with metadata, trim (drop, sample, redact) at the edge, tier the storage. In Loki: labels route, content filters.",
    he: "\"Tail, Tag, Trim, Tier.\" קוראים את הקבצים, מתייגים עם metadata, מקצצים (drop, sampling, redaction) בקצה, ומחלקים את האחסון ל-tiers. ב-Loki: labels מנתבים, התוכן מסנן."
  },
  pitfalls: [
    { en: "Putting trace_id, user_id or pod IP as Loki labels. Millions of tiny streams, a bloated index and 429s from the ingesters.", he: "לשים trace_id, user_id או IP של פוד כ-labels ב-Loki. מיליוני streams קטנטנים, index נפוח ו-429 מה-ingesters." },
    { en: "Memory-only buffers with no offset DB on hostPath. Every agent restart or backend outage silently loses or duplicates logs.", he: "Buffers רק בזיכרון בלי DB של offsets על hostPath. כל ריסטארט של ה-agent או נפילה של ה-backend מאבדים או משכפלים לוגים בשקט." },
    { en: "Sampling or dropping audit logs together with app logs. Audit needs its own unsampled, immutable pipeline.", he: "לעשות sampling או drop ל-audit logs יחד עם לוגים של אפליקציות. Audit צריך pipeline משלו, בלי sampling ובלתי ניתן לשינוי." },
    { en: "Redacting PII only in the backend UI (masking at query time). The raw data is still stored, replicated and archived.", he: "לעשות redaction ל-PII רק ב-UI של ה-backend (masking בזמן שאילתה). המידע הגולמי עדיין שמור, משוכפל ומאורכב." }
  ],
  interview: [
    {
      q: { en: "Your logging bill doubled in a month. How do you approach it?", he: "החשבון על לוגים הוכפל בחודש. איך אתה ניגש לזה?" },
      a: { en: "Measure first: bytes/day by namespace, app and level from the agent's metrics or the backend's usage tables. Usually 3-5 sources make 80% of volume (debug left on, access logs for health checks, request bodies logged, a crash loop spamming stack traces). Then fix at the edge: drop debug and probe noise in the agent, sample successful access logs, fix the chatty apps, move rarely queried streams to a cheaper tier (CloudWatch Infrequent Access, Log Analytics Basic), shorten hot retention and archive to S3. Add per-team showback and an alert on daily volume growth.", he: "קודם מודדים: בייטים ביום לפי namespace, אפליקציה ו-level מה-metrics של ה-agent או מטבלאות השימוש של ה-backend. בדרך כלל 3-5 מקורות מייצרים 80% מהנפח (debug שנשאר דלוק, access logs של health checks, request bodies בלוג, crash loop שמציף stack traces). ואז מתקנים בקצה: drop ל-debug ולרעש של probes ב-agent, sampling ל-access logs מוצלחים, תיקון האפליקציות הפטפטניות, העברת streams שכמעט לא נשאלים ל-tier זול (CloudWatch Infrequent Access, Log Analytics Basic), קיצור ה-hot retention וארכוב ל-S3. מוסיפים showback לכל צוות ו-alert על גדילה בנפח היומי." }
    },
    {
      q: { en: "Loki or Elasticsearch for Kubernetes application logs?", he: "Loki או Elasticsearch ללוגים של אפליקציות ב-Kubernetes?" },
      a: { en: "Default to Loki (or a managed equivalent) when debugging is label-driven ('show me checkout errors in prod-eu in the last hour') and volume is high: it's an order of magnitude cheaper because it only indexes labels and stores chunks in object storage. Choose Elasticsearch/OpenSearch when you need fast full-text search across everything, rich aggregations on arbitrary fields, or a SIEM use case. Many orgs run both: Loki for app logs, OpenSearch/SIEM for security and audit.", he: "ברירת המחדל היא Loki (או מקבילה managed) כשהדיבאג מונחה labels ('תראה לי שגיאות של checkout ב-prod-eu בשעה האחרונה') והנפח גבוה: זה זול בסדר גודל כי הוא מאנדקס רק labels ושומר chunks ב-object storage. בוחרים Elasticsearch/OpenSearch כשצריך חיפוש full-text מהיר על הכל, אגרגציות עשירות על שדות שרירותיים, או use case של SIEM. הרבה ארגונים מריצים את שניהם: Loki ללוגים של אפליקציות, OpenSearch/SIEM ל-security ו-audit." }
    }
  ],
  quiz: [
    {
      q: { en: "Which field is a good Loki label?", he: "איזה שדה הוא label טוב ב-Loki?" },
      options: [
        { en: "trace_id", he: "trace_id" },
        { en: "namespace", he: "namespace" },
        { en: "user_id", he: "user_id" },
        { en: "request path with IDs, e.g. /orders/98123", he: "request path עם IDs, למשל /orders/98123" }
      ],
      answer: 1,
      explain: { en: "Labels define streams and must be low-cardinality. High-cardinality values belong in the log content and are filtered with |= or | json.", he: "Labels מגדירים streams וחייבים להיות עם cardinality נמוך. ערכים עם cardinality גבוה שייכים לתוכן הלוג ומסננים אותם עם |= או | json." }
    },
    {
      q: { en: "Elasticsearch is returning 429s for 30 minutes. With a memory-only buffer and Mem_Buf_Limit, what does Fluent Bit do?", he: "Elasticsearch מחזיר 429 כבר 30 דקות. עם buffer רק בזיכרון ו-Mem_Buf_Limit, מה Fluent Bit עושה?" },
      options: [
        { en: "Writes the overflow to /tmp automatically", he: "כותב את העודף ל-/tmp אוטומטית" },
        { en: "Pauses the tail input when the limit is hit; if kubelet rotates files away meanwhile, those lines are lost", he: "עוצר את ה-tail input כשמגיעים ל-limit; אם ה-kubelet עושה rotation לקבצים בינתיים, השורות האלה הולכות לאיבוד" },
        { en: "Switches to Loki", he: "עובר ל-Loki" },
        { en: "Nothing, Elasticsearch buffers on its side", he: "כלום, Elasticsearch עושה buffering בצד שלו" }
      ],
      answer: 1,
      explain: { en: "That's backpressure with a memory buffer: input pauses, and kubelet log rotation (10Mi x 5 by default) eventually deletes unread data. Use a filesystem buffer and/or Kafka for durability.", he: "זה backpressure עם buffer בזיכרון: ה-input נעצר, וה-rotation של ה-kubelet (ברירת מחדל 10Mi x 5) בסוף מוחק מידע שלא נקרא. משתמשים ב-buffer על דיסק ו/או Kafka בשביל עמידות." }
    },
    {
      q: { en: "Where should PII redaction happen?", he: "איפה צריך לקרות ה-redaction של PII?" },
      options: [
        { en: "In the Grafana/Kibana UI at query time", he: "ב-UI של Grafana/Kibana בזמן השאילתה" },
        { en: "Only in the S3 archive", he: "רק בארכיון ב-S3" },
        { en: "As early as possible: in the app or the node agent, before data is shipped and replicated", he: "כמה שיותר מוקדם: באפליקציה או ב-agent על ה-node, לפני שהמידע נשלח ומשוכפל" },
        { en: "It isn't needed if the backend is encrypted at rest", he: "לא צריך אם ה-backend מוצפן at rest" }
      ],
      answer: 2,
      explain: { en: "Once PII is stored, it's replicated, backed up and archived. Encryption at rest doesn't stop anyone with query access from reading it.", he: "ברגע ש-PII נשמר, הוא משוכפל, מגובה ומאורכב. הצפנה at rest לא מונעת ממי שיש לו גישת שאילתה לקרוא אותו." }
    },
    {
      q: { en: "What usually dominates a managed logging bill (CloudWatch, Log Analytics, Datadog)?", he: "מה בדרך כלל שולט בחשבון של שירות לוגים managed (CloudWatch, Log Analytics, Datadog)?" },
      options: [
        { en: "Ingested GB", he: "כמות ה-GB שנכנסת (ingest)" },
        { en: "Number of dashboards", he: "מספר ה-dashboards" },
        { en: "Long-term S3 archive", he: "הארכיון לטווח ארוך ב-S3" },
        { en: "Number of agents", he: "מספר ה-agents" }
      ],
      answer: 0,
      explain: { en: "Ingest pricing (e.g. $0.50/GB CloudWatch Standard, ~$2.30/GB Log Analytics Analytics) dwarfs storage ($0.03/GB-month) and S3 archive. Reduce volume at the source.", he: "תמחור ה-ingest (למשל $0.50 ל-GB ב-CloudWatch Standard, בערך $2.30 ל-GB ב-Log Analytics Analytics) מגמד את האחסון ($0.03 ל-GB לחודש) ואת הארכיון ב-S3. מקטינים נפח במקור." }
    }
  ],
  related: ["obs-logs", "obs-otel-collector", "obs-traces", "pr-privacy", "cloud-finops"]
});

window.INFRA.lessons.push({
  id: "obs-otel-collector",
  track: "observability",
  order: 22,
  icon: "🛰️",
  level: 3,
  minutes: 17,
  title: { en: "OpenTelemetry Collector & Sampling", he: "OpenTelemetry Collector ו-sampling" },
  tldr: {
    en: "The OTel Collector is a vendor-neutral telemetry router: receivers → processors → exporters per signal; run it as a node agent for local enrichment and as a gateway for tail sampling, auth and fan-out, always with memory_limiter first and batch near the end.",
    he: "ה-OTel Collector הוא router ל-telemetry שלא קשור לאף vendor: receivers ← processors ← exporters לכל סוג סיגנל; מריצים אותו כ-agent על כל node להעשרה מקומית וכ-gateway ל-tail sampling, אימות ו-fan-out, ותמיד עם memory_limiter ראשון ו-batch קרוב לסוף."
  },
  intro: {
    en: `<p>Your company has 200 services, and all of them send telemetry straight to one vendor through that vendor's SDK. Then the contract comes up for renewal and somebody asks a simple question: "What if we send the traces somewhere else?" The honest answer is that 200 services would need a code change.</p>
<p>The OpenTelemetry Collector exists so that the answer can be "we change one config file". It sits between the apps and the backends. In this lesson we'll build its config, decide where to run it, keep it alive during a traffic spike, and choose which traces are worth keeping. By the end you'll also be able to explain why a sampling setup that looks correct throws away half of a trace.</p>`,
    he: `<p>לחברה שלך יש 200 שירותים, וכולם שולחים telemetry ישירות ל-vendor אחד דרך ה-SDK שלו. מגיע מועד חידוש החוזה, ומישהו שואל שאלה פשוטה: "מה אם נשלח את ה-traces למקום אחר?" התשובה הכנה היא שצריך לשנות קוד ב-200 שירותים.</p>
<p>ה-OpenTelemetry Collector קיים כדי שהתשובה תהיה "נשנה קובץ קונפיגורציה אחד". הוא יושב בין האפליקציות ל-backends. בשיעור הזה נבנה את הקונפיגורציה שלו, נחליט איפה להריץ אותו, נשמור שיישאר חי כשהתעבורה קופצת, ונבחר אילו traces שווה לשמור. בסוף גם תוכל להסביר למה הגדרת sampling שנראית נכונה זורקת חצי trace.</p>`
  },
  analogy: {
    en: "The Collector is an airport hub. Receivers are the arrival gates (OTLP, Prometheus, file_log), processors are security, passport control and baggage tagging (memory_limiter, k8s_attributes, batch), exporters are departure gates to any airline (Tempo, Datadog, Jaeger, S3). Tail sampling is the customs officer who waits until the whole family has landed before deciding who gets a closer look: which only works if the whole family lands at the same hub.",
    he: "ה-Collector הוא שדה תעופה מרכזי. Receivers הם שערי הנחיתה (OTLP, Prometheus, file_log), processors הם הביטחון, ביקורת הדרכונים ותיוג המזוודות (memory_limiter, k8s_attributes, batch), ו-exporters הם שערי היציאה לכל חברת תעופה (Tempo, Datadog, Jaeger, S3). Tail sampling זה איש המכס שמחכה שכל המשפחה תנחת לפני שהוא מחליט את מי לבדוק יותר לעומק: וזה עובד רק אם כל המשפחה נוחתת באותו שדה."
  },
  sections: [
    {
      h: { en: "One config, three kinds of parts", he: "קונפיגורציה אחת, שלושה סוגי חלקים" },
      body: {
        en: `<p>A Collector config first declares components and then connects them. <strong>Receivers</strong> take data in, <strong>processors</strong> change it, and <strong>exporters</strong> send it out. You wire them into <strong>pipelines</strong>, one per signal (traces, metrics, logs).</p>
<p>Read the config below from the end. The <code>service.pipelines</code> part is the actual flow, and a component that isn't listed there doesn't run, even if it's declared above:</p>
<pre>receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
  prometheus:
    config:
      scrape_configs:
        - job_name: app
          kubernetes_sd_configs: [ { role: pod } ]

processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80, spike_limit_percentage: 25 }
  k8s_attributes: {}
  resource_detection: { detectors: [env, eks, ec2, system], timeout: 2s }
  batch: { send_batch_size: 8192, send_batch_max_size: 10000, timeout: 200ms }

connectors:
  span_metrics: {}          # RED metrics computed from 100% of spans

exporters:
  otlp_grpc/tempo: { endpoint: tempo-distributor.observability:4317, tls: { insecure: true } }
  prometheusremotewrite: { endpoint: http://mimir.observability/api/v1/push }
  otlp_http/vendor:
    endpoint: https://otlp.vendor.example
    headers: { api-key: "\${env:VENDOR_API_KEY}" }
    sending_queue: { enabled: true, num_consumers: 10, queue_size: 5000 }
    retry_on_failure: { enabled: true, max_elapsed_time: 300s }

service:
  pipelines:
    traces:
      receivers:  [otlp]
      processors: [memory_limiter, k8s_attributes, resource_detection, batch]
      exporters:  [otlp_grpc/tempo, span_metrics]
    metrics:
      receivers:  [otlp, prometheus, span_metrics]
      processors: [memory_limiter, k8s_attributes, batch]
      exporters:  [prometheusremotewrite]</pre>
<p>Follow the traces: they come in through <code>otlp</code>, pass four processors, and leave for Tempo. They also leave for <code>span_metrics</code>, which is a <strong>connector</strong>: an exporter of one pipeline and a receiver of another. It computes request rates, errors and durations from the spans, and the metrics pipeline picks them up as if they came from an app.</p>
<p>Some of these components are not in the core <code>otelcol</code> build, for example k8s_attributes, tail_sampling and most vendor exporters. Use the <code>otelcol-contrib</code> distribution, or build a slim one with <code>ocb</code>, the OpenTelemetry Collector Builder. Components were renamed to snake_case, so older configs and posts say <code>k8sattributes</code>, <code>filelog</code>, <code>otlphttp</code> or plain <code>otlp</code> for the gRPC exporter. New releases still accept those names as deprecated aliases. An old Collector knows only the old names, so if it answers <code>unknown type</code>, check its version first.</p>
<blockquote>💡 Real world: the Collector exposes its own metrics on <code>:8888</code>. Alert on <code>otelcol_exporter_send_failed_spans</code>, on <code>otelcol_exporter_queue_size</code> approaching <code>otelcol_exporter_queue_capacity</code>, and on <code>otelcol_processor_refused_spans</code> (memory_limiter pushing back).</blockquote>
<p>We have a config. On which machine should it run?</p>`,
        he: `<p>קונפיגורציה של Collector קודם מצהירה על רכיבים ואחר כך מחברת אותם. <strong>Receivers</strong> מכניסים מידע, <strong>processors</strong> משנים אותו, ו-<strong>exporters</strong> שולחים אותו החוצה. מחברים אותם ל-<strong>pipelines</strong>, אחד לכל סוג סיגנל (traces, metrics, logs).</p>
<p>קרא את הקונפיגורציה הבאה מהסוף. החלק <code>service.pipelines</code> הוא הזרימה עצמה, ורכיב שלא מופיע שם לא רץ, גם אם הוא מוצהר למעלה:</p>
<pre>receivers:
  otlp:
    protocols:
      grpc: { endpoint: 0.0.0.0:4317 }
      http: { endpoint: 0.0.0.0:4318 }
  prometheus:
    config:
      scrape_configs:
        - job_name: app
          kubernetes_sd_configs: [ { role: pod } ]

processors:
  memory_limiter: { check_interval: 1s, limit_percentage: 80, spike_limit_percentage: 25 }
  k8s_attributes: {}
  resource_detection: { detectors: [env, eks, ec2, system], timeout: 2s }
  batch: { send_batch_size: 8192, send_batch_max_size: 10000, timeout: 200ms }

connectors:
  span_metrics: {}          # RED metrics computed from 100% of spans

exporters:
  otlp_grpc/tempo: { endpoint: tempo-distributor.observability:4317, tls: { insecure: true } }
  prometheusremotewrite: { endpoint: http://mimir.observability/api/v1/push }
  otlp_http/vendor:
    endpoint: https://otlp.vendor.example
    headers: { api-key: "\${env:VENDOR_API_KEY}" }
    sending_queue: { enabled: true, num_consumers: 10, queue_size: 5000 }
    retry_on_failure: { enabled: true, max_elapsed_time: 300s }

service:
  pipelines:
    traces:
      receivers:  [otlp]
      processors: [memory_limiter, k8s_attributes, resource_detection, batch]
      exporters:  [otlp_grpc/tempo, span_metrics]
    metrics:
      receivers:  [otlp, prometheus, span_metrics]
      processors: [memory_limiter, k8s_attributes, batch]
      exporters:  [prometheusremotewrite]</pre>
<p>עקוב אחרי ה-traces: הם נכנסים דרך <code>otlp</code>, עוברים ארבעה processors ויוצאים ל-Tempo. הם יוצאים גם ל-<code>span_metrics</code>, שהוא <strong>connector</strong>: גם exporter של pipeline אחד וגם receiver של אחר. הוא מחשב מתוך ה-spans את קצב הבקשות, השגיאות וה-duration, וה-pipeline של ה-metrics קולט אותם כאילו הגיעו מאפליקציה.</p>
<p>חלק מהרכיבים האלה לא נמצאים ב-build הבסיסי, <code>otelcol</code>, למשל k8s_attributes, tail_sampling ורוב ה-exporters של vendors. השתמש בהפצה <code>otelcol-contrib</code>, או בנה הפצה רזה עם <code>ocb</code>, ה-OpenTelemetry Collector Builder. שמות הרכיבים השתנו ל-snake_case, ולכן בהגדרות ובפוסטים ישנים תראה <code>k8sattributes</code>, <code>filelog</code>, <code>otlphttp</code>, או סתם <code>otlp</code> בשביל ה-exporter של gRPC. גרסאות חדשות עדיין מקבלות את השמות האלה כ-aliases שהם deprecated. Collector ישן מכיר רק את השמות הישנים, ולכן אם הוא עונה <code>unknown type</code>, בדוק קודם את הגרסה שלו.</p>
<blockquote>💡 מהשטח: ה-Collector חושף metrics משלו על <code>:8888</code>. הגדר alert על <code>otelcol_exporter_send_failed_spans</code>, על <code>otelcol_exporter_queue_size</code> שמתקרב ל-<code>otelcol_exporter_queue_capacity</code>, ועל <code>otelcol_processor_refused_spans</code> (ה-memory_limiter דוחף אחורה).</blockquote>
<p>יש לנו קונפיגורציה. על איזו מכונה היא צריכה לרוץ?</p>`
      }
    },
    {
      h: { en: "Next to the app or in the middle? Agent and gateway", he: "ליד האפליקציה או באמצע? agent ו-gateway" },
      body: {
        en: `<p>There are two places to run a Collector, and many teams end up with both. An <strong>agent</strong> runs on every node, close to the apps. A <strong>gateway</strong> is a central pool that everything passes through:</p>
<table>
<tr><th></th><th>Agent (DaemonSet / sidecar)</th><th>Gateway (Deployment + HPA)</th></tr>
<tr><td>Where</td><td>One per node, apps send to the node IP (<code>status.hostIP</code>:4317)</td><td>Central pool behind a Service, per cluster or region</td></tr>
<tr><td>Jobs</td><td>Receive OTLP locally, host_metrics, file_log, kubelet stats, k8s_attributes enrichment, first batching</td><td>Tail sampling, auth/API keys, redaction, routing and fan-out to multiple backends, cross-cluster aggregation</td></tr>
<tr><td>Why</td><td>Cheap hop (no cross-AZ), apps offload quickly, node-level context</td><td>One place for secrets and policy; enough memory to hold traces for sampling decisions</td></tr>
</table>
<p>For the app, the agent is just an address. It learns the IP of its own node from Kubernetes and sends there:</p>
<pre># app Deployment: send to the node-local agent
env:
  - name: NODE_IP
    valueFrom: { fieldRef: { fieldPath: status.hostIP } }
  - name: OTEL_EXPORTER_OTLP_ENDPOINT
    value: http://$(NODE_IP):4317
  - name: OTEL_SERVICE_NAME
    value: checkout
  - name: OTEL_RESOURCE_ATTRIBUTES
    value: deployment.environment=prod,service.version=1.42.0</pre>
<p>Nothing in this Deployment names a vendor. The last two variables describe the service itself, and we'll meet them again at the end.</p>
<p>If you'd rather not manage all this YAML by hand, the <strong>OpenTelemetry Operator</strong> handles <code>OpenTelemetryCollector</code> CRs (mode: daemonset / deployment / statefulset / sidecar). It can also inject SDKs automatically, with the <code>Instrumentation</code> CR and an annotation like <code>instrumentation.opentelemetry.io/inject-java: "true"</code>.</p>
<blockquote>⚠️ Production tip: a gateway behind a normal Kubernetes Service breaks tail sampling, because the spans of one trace land on different replicas and each one sees only fragments. Use two tiers. Tier 1 runs the <code>loadbalancing</code> exporter (<code>routing_key: traceID</code>, resolver: k8s or DNS on a headless Service) and sends each trace to one replica of tier 2, where <code>tail_sampling</code> runs.</blockquote>
<p>Everything now flows through the Collector, so it must not fall over when you need it most.</p>`,
        he: `<p>יש שני מקומות להריץ בהם Collector, והרבה צוותים מגיעים לשניהם. <strong>Agent</strong> רץ על כל node, קרוב לאפליקציות. <strong>Gateway</strong> הוא pool מרכזי שהכול עובר דרכו:</p>
<table>
<tr><th></th><th>Agent (DaemonSet / sidecar)</th><th>Gateway (Deployment + HPA)</th></tr>
<tr><td>איפה</td><td>אחד לכל node, האפליקציות שולחות ל-IP של ה-node (<code>status.hostIP</code>:4317)</td><td>Pool מרכזי מאחורי Service, לכל cluster או region</td></tr>
<tr><td>תפקידים</td><td>קבלת OTLP מקומית, host_metrics, file_log, kubelet stats, העשרה עם k8s_attributes, batching ראשוני</td><td>Tail sampling, אימות ו-API keys, redaction, routing ו-fan-out לכמה backends, אגרגציה בין קלאסטרים</td></tr>
<tr><td>למה</td><td>Hop זול (בלי cross-AZ), האפליקציות מתפנות מהר, הקשר ברמת ה-node</td><td>מקום אחד לסודות ול-policy; מספיק זיכרון להחזיק traces עד החלטת ה-sampling</td></tr>
</table>
<p>מבחינת האפליקציה, ה-agent הוא רק כתובת. היא מקבלת מ-Kubernetes את ה-IP של ה-node שלה ושולחת לשם:</p>
<pre># app Deployment: send to the node-local agent
env:
  - name: NODE_IP
    valueFrom: { fieldRef: { fieldPath: status.hostIP } }
  - name: OTEL_EXPORTER_OTLP_ENDPOINT
    value: http://$(NODE_IP):4317
  - name: OTEL_SERVICE_NAME
    value: checkout
  - name: OTEL_RESOURCE_ATTRIBUTES
    value: deployment.environment=prod,service.version=1.42.0</pre>
<p>שום דבר ב-Deployment הזה לא מזכיר vendor. שני המשתנים האחרונים מתארים את השירות עצמו, ונפגוש אותם שוב בסוף.</p>
<p>אם אתה מעדיף לא לנהל את כל ה-YAML הזה ביד, ה-<strong>OpenTelemetry Operator</strong> מנהל CRs של <code>OpenTelemetryCollector</code> (mode: daemonset / deployment / statefulset / sidecar). הוא גם יודע להזריק SDKs אוטומטית, עם ה-CR <code>Instrumentation</code> ו-annotation כמו <code>instrumentation.opentelemetry.io/inject-java: "true"</code>.</p>
<blockquote>⚠️ טיפ לפרודקשן: gateway מאחורי Service רגיל של Kubernetes שובר tail sampling, כי ה-spans של trace אחד נוחתים על רפליקות שונות וכל אחת רואה רק חתיכות. השתמש בשתי שכבות. שכבה 1 מריצה את ה-exporter של <code>loadbalancing</code> (<code>routing_key: traceID</code>, עם resolver של k8s או DNS על headless Service) ושולחת כל trace לרפליקה אחת בשכבה 2, ושם רץ <code>tail_sampling</code>.</blockquote>
<p>הכול זורם עכשיו דרך ה-Collector, ולכן אסור לו ליפול דווקא כשאתה הכי צריך אותו.</p>`
      }
    },
    {
      h: { en: "Surviving a spike: memory_limiter, batch and queues", he: "לשרוד spike: memory_limiter, batch ותורים" },
      body: {
        en: `<p>Traffic triples, spans pile up in memory, and the kernel kills the Collector. <strong>memory_limiter</strong> prevents this, and it must be the <em>first</em> processor in every pipeline. It checks heap usage every <code>check_interval</code>. Above the soft limit (<code>limit - spike_limit</code>) it refuses new data: receivers return errors / gRPC <code>RESOURCE_EXHAUSTED</code>, and the SDKs retry. Above the hard limit it forces a garbage collection.</p>
<p>With <code>limit_percentage: 80</code> and <code>spike_limit_percentage: 25</code> in a 2 GiB container, the soft limit is ≈ 1.1 GiB and the hard one ≈ 1.6 GiB. Also set <code>GOMEMLIMIT</code> to ~80% of the container limit, so that Go's GC works harder before the kernel steps in.</p>
<p><strong>batch</strong> goes near the end, <em>after</em> filtering and sampling, because there's no point in batching what you're about to drop. It sends 8192 spans per export instead of thousands of tiny RPCs, and <code>timeout: 200ms</code> bounds the latency it adds.</p>
<p>Then the backend goes down for a minute. Every exporter has a <strong>sending_queue</strong> and <strong>retry_on_failure</strong> with exponential backoff, but the queue is in memory by default, so a restart empties it. To make it survive, back it with the <code>file_storage</code> extension:</p>
<pre>extensions:
  file_storage: { directory: /var/lib/otelcol/queue }
exporters:
  otlp_grpc/tempo:
    endpoint: tempo:4317
    sending_queue: { enabled: true, storage: file_storage, queue_size: 10000 }
service:
  extensions: [file_storage]</pre>
<blockquote>💡 Real world: the recommended processor order is <code>memory_limiter → (k8s_attributes, resource_detection) → (filter, transform, redaction) → (tail_sampling) → batch</code>. With memory_limiter last or missing, a traffic spike becomes a crash-looping Collector, and you lose telemetry during exactly the incident you need it for.</blockquote>
<p>The Collector is safe. The next problem is the amount: do we really need every trace?</p>`,
        he: `<p>התעבורה גדלה פי שלושה, ה-spans נערמים בזיכרון, וה-kernel הורג את ה-Collector. <strong>memory_limiter</strong> מונע את זה, והוא חייב להיות ה-processor <em>הראשון</em> בכל pipeline. הוא בודק את ה-heap בכל <code>check_interval</code>. מעל ה-soft limit (<code>limit - spike_limit</code>) הוא מסרב לקבל מידע חדש: ה-receivers מחזירים שגיאות / gRPC <code>RESOURCE_EXHAUSTED</code>, וה-SDKs עושים retry. מעל ה-hard limit הוא מכריח garbage collection.</p>
<p>עם <code>limit_percentage: 80</code> ו-<code>spike_limit_percentage: 25</code> בקונטיינר של 2 GiB, ה-soft limit הוא ≈ 1.1 GiB וה-hard ≈ 1.6 GiB. הגדר גם <code>GOMEMLIMIT</code> לבערך 80% מה-limit של הקונטיינר, כדי שה-GC של Go יעבוד קשה יותר לפני שה-kernel מתערב.</p>
<p>ה-<strong>batch</strong> בא קרוב לסוף, <em>אחרי</em> סינון ו-sampling, כי אין טעם לארוז מה שאתה עומד לזרוק. הוא שולח 8192 spans בכל export במקום אלפי RPCs קטנים, ו-<code>timeout: 200ms</code> מגביל את ה-latency שהוא מוסיף.</p>
<p>ואז ה-backend נופל לדקה. לכל exporter יש <strong>sending_queue</strong> ו-<strong>retry_on_failure</strong> עם exponential backoff, אבל כברירת מחדל התור יושב בזיכרון, וריסטארט מרוקן אותו. כדי שהוא ישרוד, גבה אותו עם ה-extension של <code>file_storage</code>:</p>
<pre>extensions:
  file_storage: { directory: /var/lib/otelcol/queue }
exporters:
  otlp_grpc/tempo:
    endpoint: tempo:4317
    sending_queue: { enabled: true, storage: file_storage, queue_size: 10000 }
service:
  extensions: [file_storage]</pre>
<blockquote>💡 מהשטח: הסדר המומלץ של ה-processors הוא <code>memory_limiter → (k8s_attributes, resource_detection) → (filter, transform, redaction) → (tail_sampling) → batch</code>. כש-memory_limiter אחרון או חסר, spike בתעבורה הופך ל-Collector ב-crash loop, ואתה מאבד telemetry בדיוק באינסידנט שבשבילו אתה צריך אותו.</blockquote>
<p>ה-Collector בטוח. הבעיה הבאה היא הכמות: האם באמת צריך כל trace?</p>`
      }
    },
    {
      h: { en: "Which traces to keep: head and tail sampling", he: "אילו traces לשמור: head sampling ו-tail sampling" },
      body: {
        en: `<p>Most traces are boring: a request came in, everything worked. Sampling keeps some and drops the rest, and the question is <em>when</em> you decide.</p>
<p><strong>Head sampling</strong> decides at the root span, before anything is known about the outcome, and passes the decision on in the <code>sampled</code> flag of <code>traceparent</code>. It's cheap, stateless and consistent across services, and two environment variables turn it on:</p>
<pre># SDK env vars: sample 10% of new traces, respect the parent's decision
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1</pre>
<p>It is also blind. If you sample 5% of the traces, you keep only 5% of your errors too.</p>
<p><strong>Tail sampling</strong> waits. The Collector buffers all spans of a trace for <code>decision_wait</code> and then decides with full knowledge. The policies below keep every error, every slow trace, every trace of a big customer, and a small random slice of the rest:</p>
<pre>processors:
  tail_sampling:
    decision_wait: 10s          # wait for late spans of the trace
    num_traces: 200000          # traces held in memory at once
    expected_new_traces_per_sec: 5000
    policies:
      - name: errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow
        type: latency
        latency: { threshold_ms: 500 }
      - name: vip-tenants
        type: string_attribute
        string_attribute: { key: tenant.tier, values: [enterprise] }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }</pre>
<p>The policies are OR-ed: a trace is kept if any of them says "sample" (for more complex logic there are <code>and</code> / <code>composite</code> policies). Waiting has a price in memory: 5,000 new traces/s × 10s wait × ~20 spans × ~1 KB ≈ <strong>1 GB</strong> of buffered spans, per replica if the traffic is not split. Size the replicas accordingly.</p>
<blockquote>⚠️ Production tip: compute RED metrics (rate, errors, duration) <em>before</em> sampling, for example with the <code>span_metrics</code> connector on the agent or in tier 1. Metrics derived after a 5% sample are wrong by design. Many teams combine the two methods: head sampling at 25-50% in the SDKs to cap the volume, then tail sampling in the gateway.</blockquote>
<p>You kept the right trace. Can you tell which Pod it came from?</p>`,
        he: `<p>רוב ה-traces משעממים: בקשה נכנסה, הכול עבד, אין מה לראות. sampling שומר חלק וזורק את השאר, והשאלה היא <em>מתי</em> מחליטים.</p>
<p>ה-<strong>head sampling</strong> מחליט ב-root span, לפני שיודעים משהו על התוצאה, ומעביר את ההחלטה הלאה בדגל <code>sampled</code> של <code>traceparent</code>. הוא זול, בלי state ועקבי בין שירותים, ושני משתני סביבה מפעילים אותו:</p>
<pre># SDK env vars: sample 10% of new traces, respect the parent's decision
OTEL_TRACES_SAMPLER=parentbased_traceidratio
OTEL_TRACES_SAMPLER_ARG=0.1</pre>
<p>הוא גם עיוור. אם אתה שומר 5% מה-traces, אתה שומר גם רק 5% מהשגיאות.</p>
<p>ה-<strong>tail sampling</strong> מחכה. ה-Collector מחזיק את כל ה-spans של trace למשך <code>decision_wait</code> ואז מחליט עם כל המידע. ה-policies הבאים שומרים כל שגיאה, כל trace איטי, כל trace של לקוח גדול, ופרוסה אקראית קטנה מהשאר:</p>
<pre>processors:
  tail_sampling:
    decision_wait: 10s          # wait for late spans of the trace
    num_traces: 200000          # traces held in memory at once
    expected_new_traces_per_sec: 5000
    policies:
      - name: errors
        type: status_code
        status_code: { status_codes: [ERROR] }
      - name: slow
        type: latency
        latency: { threshold_ms: 500 }
      - name: vip-tenants
        type: string_attribute
        string_attribute: { key: tenant.tier, values: [enterprise] }
      - name: baseline
        type: probabilistic
        probabilistic: { sampling_percentage: 5 }</pre>
<p>בין ה-policies יש OR: כל trace נשמר אם אחד מהם אומר "sample" (ללוגיקה מורכבת יותר יש policies של <code>and</code> / <code>composite</code>). להמתנה יש מחיר בזיכרון: 5,000 traces חדשים בשנייה × 10 שניות המתנה × בערך 20 spans × בערך 1 KB ≈ <strong>1 GB</strong> של spans בבאפר, לכל רפליקה אם התעבורה לא מפוצלת. תכנן את גודל הרפליקות בהתאם.</p>
<blockquote>⚠️ טיפ לפרודקשן: חשב RED metrics (rate, errors, duration) <em>לפני</em> ה-sampling, למשל עם ה-connector של <code>span_metrics</code> ב-agent או בשכבה 1. כל metric שנגזר אחרי sampling של 5% שגוי מעצם ההגדרה. הרבה צוותים משלבים את שתי השיטות: head sampling של 25-50% ב-SDKs כדי להגביל את הנפח, ואז tail sampling ב-gateway.</blockquote>
<p>שמרת את ה-trace הנכון. האם אתה יודע מאיזה Pod הוא הגיע?</p>`
      }
    },
    {
      h: { en: "Where did this span come from? Context, exemplars and freedom to move", he: "מאיפה הגיע ה-span הזה? הקשר, exemplars וחופש לעבור" },
      body: {
        en: `<p>Telemetry is useful only if you can tell <em>where</em> it came from. Two processors add that. <strong>resource_detection</strong> adds cloud and host attributes (<code>cloud.provider</code>, <code>cloud.region</code>, <code>host.id</code>, <code>k8s.cluster.name</code> on EKS/GKE/AKS). <strong>k8s_attributes</strong> asks the API server which Pod has the sender's IP (or <code>k8s.pod.uid</code>), and attaches the Pod's metadata:</p>
<pre>processors:
  k8s_attributes:
    auth_type: serviceAccount
    passthrough: false
    filter: { node_from_env_var: K8S_NODE_NAME }   # agent: only watch pods on this node
    extract:
      metadata: [k8s.namespace.name, k8s.pod.name, k8s.deployment.name, k8s.node.name, container.image.tag]
      labels:
        - { tag_name: team, key: team, from: pod }
    pod_association:
      - sources: [ { from: resource_attribute, name: k8s.pod.ip } ]
      - sources: [ { from: connection } ]</pre>
<p>It needs a ClusterRole with <code>get/watch/list</code> on pods, namespaces and replicasets. Mind the place where it runs. In a gateway behind an agent, the connection IP is the agent's, so the agent must do the enrichment (or set <code>passthrough: true</code> on the agent, to forward the pod IP).</p>
<p>The next link is between metrics and traces. An <strong>exemplar</strong> attaches a trace ID to a metric sample, so a spike on a latency histogram leads to a real slow trace. In the OpenMetrics format it is the part after the <code>#</code>:</p>
<pre>http_request_duration_seconds_bucket{le="0.5"} 9381 # {trace_id="4bf92f3577b34da6a3ce929d0e0e4736"} 0.47 1731571200.123</pre>
<p>This says that among the requests under 0.5 seconds there was one of 0.47, and gives its trace ID. To store exemplars, run Prometheus with <code>--enable-feature=exemplar-storage</code> (and scrape with OpenMetrics negotiation), or let span_metrics/OTLP carry them to Mimir. In Grafana, turn exemplars on in the panel and link the data source to Tempo/Jaeger. Now a click on a dot in the p99 graph opens that trace.</p>
<p>And so we're back at the contract renewal. <strong>Vendor neutrality</strong> means the apps speak OTLP to the Collector and never to a vendor SDK. Moving from Datadog to Grafana Cloud or Honeycomb, or sending to both during a migration, is one more exporter in one config, not a code change across 200 services.</p>
<blockquote>💡 Real world: semantic conventions matter as much as the pipe. Agree on <code>service.name</code>, <code>service.version</code> and <code>deployment.environment</code> (<code>deployment.environment.name</code> in newer conventions) everywhere. They are the join keys between metrics, logs and traces in every backend.</blockquote>
<p>What to remember: memory_limiter first and batch near the end, all the spans of a trace on one replica before tail sampling, and metrics computed before you sample. For the traces themselves, read <a href="#/lesson/obs-traces">distributed tracing</a>. To compare the backends you're now free to choose from, see <a href="#/lesson/obs-landscape">the observability landscape</a>.</p>`,
        he: `<p>telemetry שימושי רק אם אפשר לדעת <em>מאיפה</em> הוא הגיע. שני processors מוסיפים את זה. ה-<strong>resource_detection</strong> מוסיף attributes של ענן ו-host (<code>cloud.provider</code>, <code>cloud.region</code>, <code>host.id</code>, ו-<code>k8s.cluster.name</code> ב-EKS/GKE/AKS). ה-<strong>k8s_attributes</strong> שואל את ה-API server לאיזה Pod שייך ה-IP של השולח (או <code>k8s.pod.uid</code>), ומצמיד את ה-metadata של ה-Pod:</p>
<pre>processors:
  k8s_attributes:
    auth_type: serviceAccount
    passthrough: false
    filter: { node_from_env_var: K8S_NODE_NAME }   # agent: only watch pods on this node
    extract:
      metadata: [k8s.namespace.name, k8s.pod.name, k8s.deployment.name, k8s.node.name, container.image.tag]
      labels:
        - { tag_name: team, key: team, from: pod }
    pod_association:
      - sources: [ { from: resource_attribute, name: k8s.pod.ip } ]
      - sources: [ { from: connection } ]</pre>
<p>הוא צריך ClusterRole עם <code>get/watch/list</code> על pods, namespaces ו-replicasets. שים לב איפה הוא רץ. ב-gateway שמאחורי agent, ה-IP של החיבור הוא של ה-agent, ולכן ה-agent צריך לעשות את ההעשרה (או שמגדירים בו <code>passthrough: true</code>, כדי להעביר הלאה את ה-IP של ה-Pod).</p>
<p>הקישור הבא הוא בין metrics ל-traces. <strong>exemplar</strong> מצמיד trace ID לדגימה של metric, כך ש-spike ב-histogram של latency מוביל ל-trace איטי אמיתי. בפורמט OpenMetrics זה החלק שאחרי ה-<code>#</code>:</p>
<pre>http_request_duration_seconds_bucket{le="0.5"} 9381 # {trace_id="4bf92f3577b34da6a3ce929d0e0e4736"} 0.47 1731571200.123</pre>
<p>השורה אומרת שבין הבקשות שמתחת ל-0.5 שניות הייתה אחת של 0.47, ונותנת את ה-trace ID שלה. כדי לשמור exemplars, הרץ את Prometheus עם <code>--enable-feature=exemplar-storage</code> (ו-scrape עם OpenMetrics), או תן ל-span_metrics/OTLP להעביר אותם ל-Mimir. ב-Grafana הדלק exemplars בפאנל וקשר את ה-data source ל-Tempo/Jaeger. עכשיו לחיצה על נקודה בגרף ה-p99 פותחת את ה-trace הזה.</p>
<p>וכך חזרנו לחידוש החוזה. המשמעות של <strong>vendor neutrality</strong> היא שהאפליקציות מדברות OTLP עם ה-Collector, ואף פעם לא עם SDK של vendor. מעבר מ-Datadog ל-Grafana Cloud או ל-Honeycomb, או שליחה לשניהם בזמן מיגרציה, הוא עוד exporter בקונפיגורציה אחת, ולא שינוי קוד ב-200 שירותים.</p>
<blockquote>💡 מהשטח: ה-semantic conventions חשובים כמו הצנרת. הסכימו על <code>service.name</code>, <code>service.version</code> ו-<code>deployment.environment</code> (בגרסאות חדשות של התקן: <code>deployment.environment.name</code>) בכל מקום. הם מפתחות ה-join בין metrics, לוגים ו-traces בכל backend.</blockquote>
<p>מה לזכור: memory_limiter ראשון ו-batch קרוב לסוף, כל ה-spans של trace על רפליקה אחת לפני tail sampling, ו-metrics שמחושבים לפני שעושים sampling. על ה-traces עצמם קרא בשיעור על <a href="#/lesson/obs-traces">distributed tracing</a>. כדי להשוות בין ה-backends שעכשיו אתה חופשי לבחור מהם, עבור אל <a href="#/lesson/obs-landscape">מפת ה-observability</a>.</p>`
      }
    }
  ],
  diagram: `  app pods (OTel SDK, OTLP)          node: host_metrics, file_log
        |  -> $(NODE_IP):4317               |
        v                                   v
  +------------------- AGENT (DaemonSet) -------------------+
  | memory_limiter -> k8s_attributes -> resource_detection  |
  | -> span_metrics (RED from 100% of spans) -> batch       |
  +-----------------------------+---------------------------+
                                | OTLP
        GATEWAY tier 1: loadbalancing exporter (routing_key: traceID)
                                |  all spans of a trace -> same replica
        GATEWAY tier 2: memory_limiter -> tail_sampling
                        (errors | latency>500ms | 5% baseline) -> batch
                 +--------------+--------------+
                 v              v              v
              Tempo         Mimir/Prom      Vendor (Datadog, Honeycomb...)
  Grafana: p99 panel --exemplar trace_id--> Tempo trace view`,
  handsOn: [
    { cmd: "otelcol-contrib validate --config=collector.yaml", what: { en: "Validate a Collector config (unknown components, unwired pipelines) before deploying it.", he: "בודקים קונפיג של Collector (רכיבים לא מוכרים, pipelines לא מחוברים) לפני שפורסים אותו." } },
    { cmd: "kubectl -n observability port-forward ds/otel-agent 8888 & curl -s localhost:8888/metrics | grep -E 'otelcol_(exporter_(send_failed|queue_size)|processor_refused)'", what: { en: "Collector self-metrics: failed sends, queue fill and memory_limiter refusals.", he: "ה-metrics של ה-Collector עצמו: שליחות שנכשלו, מילוי התור וסירובים של ה-memory_limiter." } },
    { cmd: "kubectl -n observability port-forward deploy/otel-gateway 55679 & curl -s localhost:55679/debug/tracez | head -40", what: { en: "zpages extension: live view of pipelines and recent spans inside the Collector (enable the zpages extension first).", he: "ה-extension של zpages: תצוגה חיה של ה-pipelines וה-spans האחרונים בתוך ה-Collector (צריך להפעיל קודם את zpages)." } },
    { cmd: "OTEL_TRACES_SAMPLER=parentbased_traceidratio OTEL_TRACES_SAMPLER_ARG=0.1 OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4317 java -javaagent:opentelemetry-javaagent.jar -jar app.jar", what: { en: "Run a Java app with the auto-instrumentation agent and 10% head sampling.", he: "מריצים אפליקציית Java עם ה-agent של auto-instrumentation ו-head sampling של 10%." } }
  ],
  mnemonic: {
    en: "\"Receive, Protect, Enrich, Decide, Batch, Export.\" Memory_limiter first, batch last. Tail sampling needs the whole trace in one place, and metrics must be counted before you sample.",
    he: "\"Receive, Protect, Enrich, Decide, Batch, Export.\" memory_limiter ראשון, batch אחרון. Tail sampling צריך את כל ה-trace במקום אחד, ואת ה-metrics סופרים לפני שעושים sampling."
  },
  pitfalls: [
    { en: "Running tail_sampling on a gateway Deployment behind a plain Service. Spans of one trace hit different replicas and decisions are made on fragments.", he: "להריץ tail_sampling על Deployment של gateway מאחורי Service רגיל. ה-spans של trace אחד מגיעים לרפליקות שונות וההחלטות מתקבלות על חתיכות." },
    { en: "Putting memory_limiter last or omitting it. A spike OOM-kills the Collector, and with in-memory queues all buffered telemetry is gone.", he: "לשים את memory_limiter אחרון או לוותר עליו. Spike הורג את ה-Collector ב-OOM, ועם תורים בזיכרון כל ה-telemetry שבבאפר נעלם." },
    { en: "Deriving error rates and latency from sampled traces. Use span_metrics before sampling or app-side metrics.", he: "לגזור error rates ו-latency מ-traces אחרי sampling. משתמשים ב-span_metrics לפני ה-sampling או ב-metrics מהאפליקציה." },
    { en: "Running k8s_attributes only in a gateway that receives from agents: every span gets the agent pod's metadata instead of the app's.", he: "להריץ k8s_attributes רק ב-gateway שמקבל מ-agents: כל span מקבל את ה-metadata של הפוד של ה-agent במקום של האפליקציה." }
  ],
  interview: [
    {
      q: { en: "Design trace sampling for 50k requests/s where you must keep all errors and slow requests.", he: "תתכנן trace sampling ל-50 אלף requests בשנייה כשחייבים לשמור את כל השגיאות וה-requests האיטיים." },
      a: { en: "Head sampling alone can't guarantee errors are kept, so use tail sampling in a gateway. Agents (DaemonSet) receive OTLP, enrich with k8s_attributes and compute span_metrics on 100% of spans for accurate RED metrics. They export to tier-1 gateways running the loadbalancing exporter keyed on traceID, so all spans of a trace reach the same tier-2 replica. Tier 2 runs memory_limiter → tail_sampling (status_code ERROR, latency > SLO threshold, 1-5% probabilistic) → batch → backend. Size tier 2 for traces/s × decision_wait × spans × bytes, autoscale on CPU/memory, and optionally add 50% head sampling in SDKs if cost requires it (accepting you'd then keep only half the errors).", he: "Head sampling לבד לא יכול להבטיח ששגיאות יישמרו, אז משתמשים ב-tail sampling ב-gateway. ה-agents (DaemonSet) מקבלים OTLP, מעשירים עם k8s_attributes ומחשבים span_metrics על 100% מה-spans בשביל RED metrics מדויקים. הם שולחים ל-gateways בשכבה 1 שמריצים את ה-exporter של loadbalancing לפי traceID, כך שכל ה-spans של trace מגיעים לאותה רפליקה בשכבה 2. שכבה 2 מריצה memory_limiter ← tail_sampling (status_code ERROR, latency מעל סף ה-SLO, 1-5% probabilistic) ← batch ← backend. עושים sizing לשכבה 2 לפי traces בשנייה × decision_wait × spans × bytes, autoscaling לפי CPU/זיכרון, ואופציונלית head sampling של 50% ב-SDKs אם העלות מחייבת (בידיעה שאז נשמרות רק חצי מהשגיאות)." }
    },
    {
      q: { en: "Why put a Collector between apps and the vendor instead of using the vendor's agent/SDK directly?", he: "למה לשים Collector בין האפליקציות ל-vendor במקום להשתמש ישירות ב-agent או ב-SDK של ה-vendor?" },
      a: { en: "Vendor neutrality (switch or dual-ship by config), central policy (redaction, attribute filtering, sampling, cost control), secrets kept out of apps, retries and buffering offloaded from app processes, consistent enrichment (k8s/cloud attributes), and one standard (OTLP + semantic conventions) across languages. The cost is another component to operate and monitor.", he: "Vendor neutrality (להחליף או לשלוח לשניים דרך קונפיג), policy מרכזי (redaction, סינון attributes, sampling, שליטה בעלות), סודות שלא יושבים באפליקציות, retries ו-buffering שיורדים מתהליכי האפליקציה, העשרה עקבית (attributes של k8s וענן), ותקן אחד (OTLP + semantic conventions) בכל השפות. המחיר: עוד רכיב לתפעל ולנטר." }
    }
  ],
  quiz: [
    {
      q: { en: "Which processor should come first in every Collector pipeline?", he: "איזה processor צריך להיות ראשון בכל pipeline של Collector?" },
      options: [
        { en: "batch", he: "batch" },
        { en: "tail_sampling", he: "tail_sampling" },
        { en: "memory_limiter", he: "memory_limiter" },
        { en: "k8s_attributes", he: "k8s_attributes" }
      ],
      answer: 2,
      explain: { en: "memory_limiter must see data first so it can refuse ingestion before the process runs out of memory. batch goes near the end.", he: "memory_limiter חייב לראות את המידע ראשון כדי שיוכל לסרב לקבל אותו לפני שלתהליך נגמר הזיכרון. batch בא קרוב לסוף." }
    },
    {
      q: { en: "With head sampling at 5%, what fraction of error traces do you keep?", he: "עם head sampling של 5%, איזה חלק מה-traces עם שגיאות נשמר?" },
      options: [
        { en: "100%, errors are always kept", he: "100%, שגיאות תמיד נשמרות" },
        { en: "About 5%, the decision is made before the outcome is known", he: "בערך 5%, ההחלטה מתקבלת לפני שהתוצאה ידועה" },
        { en: "0%", he: "0%" },
        { en: "50%", he: "50%" }
      ],
      answer: 1,
      explain: { en: "Head sampling decides at the root span, so it's blind to errors and latency. Tail sampling is how you keep all errors.", he: "Head sampling מחליט ב-root span, אז הוא עיוור לשגיאות ול-latency. Tail sampling זו הדרך לשמור את כל השגיאות." }
    },
    {
      q: { en: "Your tail-sampling gateway has 6 replicas behind a ClusterIP Service and traces look broken. Fix?", he: "ל-gateway של ה-tail sampling יש 6 רפליקות מאחורי Service מסוג ClusterIP, וה-traces נראים שבורים. מה התיקון?" },
      options: [
        { en: "Increase decision_wait to 60s", he: "להגדיל את decision_wait ל-60 שניות" },
        { en: "Scale down to 1 replica permanently", he: "לרדת לרפליקה אחת לתמיד" },
        { en: "Add a tier using the loadbalancing exporter with routing_key traceID in front of the sampling replicas", he: "להוסיף שכבה עם ה-exporter של loadbalancing עם routing_key של traceID לפני רפליקות ה-sampling" },
        { en: "Switch the Service to NodePort", he: "להחליף את ה-Service ל-NodePort" }
      ],
      answer: 2,
      explain: { en: "All spans of a trace must reach the same replica. The loadbalancing exporter hashes traceID over the sampling replicas (discovered via a headless Service or k8s resolver).", he: "כל ה-spans של trace חייבים להגיע לאותה רפליקה. ה-exporter של loadbalancing עושה hash ל-traceID על רפליקות ה-sampling (שמתגלות דרך headless Service או resolver של k8s)." }
    },
    {
      q: { en: "What does an exemplar give you?", he: "מה exemplar נותן לך?" },
      options: [
        { en: "A trace ID attached to a metric sample, so you can jump from a latency spike to a real trace", he: "Trace ID שמוצמד לדגימה של metric, כך שאפשר לקפוץ מ-spike של latency ל-trace אמיתי" },
        { en: "A compressed copy of all logs", he: "עותק דחוס של כל הלוגים" },
        { en: "A sampling policy", he: "Policy של sampling" },
        { en: "A template for dashboards", he: "תבנית ל-dashboards" }
      ],
      answer: 0,
      explain: { en: "Exemplars link metrics to traces: a dot on a histogram panel carries the trace_id of one request that fell in that bucket.", he: "Exemplars מקשרים metrics ל-traces: נקודה בפאנל של histogram נושאת את ה-trace_id של request אחד שנפל ב-bucket הזה." }
    }
  ],
  related: ["obs-traces", "obs-metrics", "obs-logging-pipeline", "obs-prometheus-deep", "k8s-cluster-observability"]
});

window.INFRA.lessons.push({
  id: "rel-runbooks-oncall",
  track: "reliability",
  order: 20,
  icon: "📟",
  level: 2,
  minutes: 16,
  title: { en: "Runbooks & On-Call That Works", he: "Runbooks ו-on-call שבאמת עובד" },
  tldr: {
    en: "Every page links to a runbook that tells a tired engineer at 3am what's broken, how bad it is, how to confirm it, how to stop the bleeding and whom to call; on-call stays sustainable when you design rotations, measure pages per shift, and keep turning runbook steps into scripts and safe automation.",
    he: "כל page מקושר ל-runbook שאומר למהנדס עייף ב-3 לפנות בוקר מה שבור, כמה זה חמור, איך לאמת, איך לעצור את הדימום ולמי להתקשר; on-call נשאר בר-קיימא כשמתכננים רוטציות, מודדים pages למשמרת, וכל הזמן הופכים צעדים ב-runbook לסקריפטים ולאוטומציה בטוחה."
  },
  intro: {
    en: `<p>It's your second week in the team and your first night on call. At 03:10 the phone rings: <code>CheckoutHighErrorRate</code>. You've never deployed this service, the person who built it is asleep, and the alert says only that the error rate is high. What do you do in the next five minutes?</p>
<p>The answer was decided long before the phone rang. Either somebody wrote down what to check and how to stop the damage, or you're on your own. In this lesson we'll read a complete runbook, decide which alerts have the right to wake anyone, and build a rotation people can live with. By the end you'll be able to write a runbook that works for a tired stranger, and to tell from the numbers whether your on-call is healthy.</p>`,
    he: `<p>זה השבוע השני שלך בצוות והלילה הראשון שלך ב-on-call. ב-03:10 הטלפון מצלצל: <code>CheckoutHighErrorRate</code>. אף פעם לא עשית deploy לשירות הזה, מי שבנה אותו ישן, וה-alert אומר רק ששיעור השגיאות גבוה. מה אתה עושה בחמש הדקות הבאות?</p>
<p>התשובה נקבעה הרבה לפני שהטלפון צלצל. או שמישהו כתב מה לבדוק ואיך לעצור את הנזק, או שאתה לבד. בשיעור הזה נקרא runbook שלם, נחליט לאילו alerts יש זכות להעיר מישהו, ונבנה רוטציה שאפשר לחיות איתה. בסוף תדע לכתוב runbook שעובד גם בשביל אדם זר ועייף, ולהבין מהמספרים אם ה-on-call שלכם בריא.</p>`
  },
  analogy: {
    en: "A runbook is the emergency card in an airplane cockpit. Pilots are experts, yet when an engine fails they don't improvise from memory: they pull the checklist for exactly that failure, run it step by step, and know when to declare an emergency to ATC (escalation). On-call is the crew roster: two pilots per flight (primary/secondary), mandatory rest between shifts, and a debrief after every incident that updates the cards.",
    he: "Runbook זה כרטיס החירום בתא הטייס. הטייסים מומחים, ובכל זאת כשמנוע נכשל הם לא מאלתרים מהזיכרון: הם שולפים את הצ'קליסט בדיוק לתקלה הזו, מריצים אותו צעד אחרי צעד, ויודעים מתי להכריז על מצב חירום מול הבקרה (escalation). On-call זה סידור הצוות: שני טייסים בכל טיסה (primary/secondary), מנוחה חובה בין משמרות, ותחקיר אחרי כל אירוע שמעדכן את הכרטיסים."
  },
  sections: [
    {
      h: { en: "What the phone should have given you: a complete runbook", he: "מה הטלפון היה צריך לתת לך: runbook שלם" },
      body: {
        en: `<p>A runbook is written for the <strong>least-context person who might be paged</strong>: a new hire, at 03:00, half asleep, who has never touched this service. In other words, for you, tonight. It isn't architecture documentation. It has fixed sections, commands you can copy, the output to expect, and clear decision points.</p>
<p>Here is a full one. Read it as if the phone has just rung, and see how quickly you know what to type:</p>
<pre># CheckoutHighErrorRate
Owner: payments-team   Last reviewed: 2026-10-02   Severity: critical (pages)
Dashboard: https://grafana.example.com/d/checkout   Alert rule: rules/checkout.yaml

## Symptom
5xx ratio on checkout-api &gt; 2% for 5 minutes (normal: &lt; 0.1%).

## Impact
Customers cannot pay. ~$1,800 revenue per minute at peak. Customer-facing: open
an incident in #inc and assign an Incident Commander if not resolved in 15 min.

## Diagnosis (in this order)
1. Did something change?   kubectl -n shop rollout history deploy/checkout-api
                           (also: #deploys channel, feature-flag audit log)
2. Which pods / AZs?       kubectl -n shop get pods -l app=checkout-api -o wide
3. Which error?            logcli query '{app="checkout-api"} | json | status &gt;= 500' --since=15m --limit=20
4. Dependencies?           Dashboard row "Dependencies": payment-gateway p99, postgres connections
   - payment-gateway 5xx too  -&gt; go to "Upstream provider down"
   - DB connections at max    -&gt; go to "Connection pool exhausted"

## Mitigation
A. Bad deploy in the last 2h:  kubectl -n shop rollout undo deploy/checkout-api
   Verify: error ratio &lt; 0.5% within 5 min on the dashboard.
B. One AZ bad: cordon its nodes: kubectl cordon -l topology.kubernetes.io/zone=eu-west-1b
C. Upstream provider down: enable fallback provider flag "payments.fallback=adyen"
D. Connection pool exhausted: scale down the batch job: kubectl -n shop scale deploy/reconciler --replicas=0

## Escalation
No improvement after 15 min, or data corruption suspected:
page payments secondary (PagerDuty "payments-escalation"), then the EM.
Provider issue: Adyen support +31-20-xxx, account ID in 1Password "Adyen prod".

## Rollback / undo
Undo B with kubectl uncordon. Undo C by setting the flag back after provider recovers.
Never run DB migrations backwards during the incident without the DB owner.

## History
2026-08-14 bad config map (INC-482), 2026-03-02 provider outage (INC-311)</pre>
<p>Look at what the sections do. Symptom and Impact tell you how worried to be. Diagnosis is a numbered list, and each finding sends you to a named mitigation. Most mitigations come with a way to verify or undo them. And Escalation gives you permission to stop trying alone after 15 minutes.</p>
<blockquote>💡 Real world: the most valuable line in most runbooks is "Did something change?" Roughly 70% of production incidents follow a change (deploy, config, flag, infra), so put the commands that show recent changes at step 1.</blockquote>
<p>A runbook helps only if you can find it, and only if the alert deserved to wake you.</p>`,
        he: `<p>Runbook נכתב עבור <strong>האדם עם הכי מעט הקשר שעלול לקבל page</strong>: עובד חדש, ב-03:00, חצי ישן, שמעולם לא נגע בשירות הזה. במילים אחרות, בשבילך, הלילה. הוא לא תיעוד ארכיטקטורה. יש בו סעיפים קבועים, פקודות שאפשר להעתיק, output צפוי ונקודות החלטה ברורות.</p>
<p>הנה אחד שלם. קרא אותו כאילו הטלפון צלצל עכשיו, ושים לב כמה מהר אתה יודע מה להקליד:</p>
<pre># CheckoutHighErrorRate
Owner: payments-team   Last reviewed: 2026-10-02   Severity: critical (pages)
Dashboard: https://grafana.example.com/d/checkout   Alert rule: rules/checkout.yaml

## Symptom
5xx ratio on checkout-api &gt; 2% for 5 minutes (normal: &lt; 0.1%).

## Impact
Customers cannot pay. ~$1,800 revenue per minute at peak. Customer-facing: open
an incident in #inc and assign an Incident Commander if not resolved in 15 min.

## Diagnosis (in this order)
1. Did something change?   kubectl -n shop rollout history deploy/checkout-api
                           (also: #deploys channel, feature-flag audit log)
2. Which pods / AZs?       kubectl -n shop get pods -l app=checkout-api -o wide
3. Which error?            logcli query '{app="checkout-api"} | json | status &gt;= 500' --since=15m --limit=20
4. Dependencies?           Dashboard row "Dependencies": payment-gateway p99, postgres connections
   - payment-gateway 5xx too  -&gt; go to "Upstream provider down"
   - DB connections at max    -&gt; go to "Connection pool exhausted"

## Mitigation
A. Bad deploy in the last 2h:  kubectl -n shop rollout undo deploy/checkout-api
   Verify: error ratio &lt; 0.5% within 5 min on the dashboard.
B. One AZ bad: cordon its nodes: kubectl cordon -l topology.kubernetes.io/zone=eu-west-1b
C. Upstream provider down: enable fallback provider flag "payments.fallback=adyen"
D. Connection pool exhausted: scale down the batch job: kubectl -n shop scale deploy/reconciler --replicas=0

## Escalation
No improvement after 15 min, or data corruption suspected:
page payments secondary (PagerDuty "payments-escalation"), then the EM.
Provider issue: Adyen support +31-20-xxx, account ID in 1Password "Adyen prod".

## Rollback / undo
Undo B with kubectl uncordon. Undo C by setting the flag back after provider recovers.
Never run DB migrations backwards during the incident without the DB owner.

## History
2026-08-14 bad config map (INC-482), 2026-03-02 provider outage (INC-311)</pre>
<p>הסתכל מה כל סעיף עושה. Symptom ו-Impact אומרים לך כמה לדאוג. Diagnosis היא רשימה ממוספרת, וכל ממצא שולח אותך ל-mitigation עם שם. לרוב ה-mitigations יש דרך לאמת או לבטל אותם. ו-Escalation נותן לך רשות להפסיק לנסות לבד אחרי 15 דקות.</p>
<blockquote>💡 מהשטח: השורה הכי שווה ברוב ה-runbooks היא "Did something change?". בערך 70% מהתקלות בפרודקשן באות אחרי שינוי (deploy, קונפיגורציה, flag, תשתית), אז שים בצעד 1 את הפקודות שמראות שינויים אחרונים.</blockquote>
<p>Runbook עוזר רק אם מוצאים אותו, ורק אם ה-alert היה ראוי להעיר אותך.</p>`
      }
    },
    {
      h: { en: "Which alerts may wake a person?", he: "לאילו alerts מותר להעיר אדם?" },
      body: {
        en: `<p>Start with a simple rule: <strong>no runbook, no page</strong>. The link goes into the alert itself, so it lands in PagerDuty/Opsgenie/Slack together with the message. The last command here runs in CI and prints every critical alert that has no <code>runbook_url</code>:</p>
<pre>annotations:
  summary: "checkout-api 5xx ratio {{ $value | humanizePercentage }} (&gt; 2%)"
  description: "Namespace {{ $labels.namespace }}, started firing 5m ago."
  runbook_url: "https://runbooks.example.com/payments/checkout-high-error-rate"
  dashboard: "https://grafana.example.com/d/checkout?var-ns={{ $labels.namespace }}"

# CI guard: fail if any critical alert lacks a runbook_url
yq '.spec.groups[].rules[] | select(.labels.severity == "critical" and .annotations.runbook_url == null) | .alert' rules/*.yaml</pre>
<p>Then decide what counts as a page. Wake a human only if the alert is <em>urgent</em> (users are hurting, or will be within hours), <em>actionable</em> (there's something a person can do now) and <em>real</em> (based on a symptom, not "CPU at 85%"). Everything else is a ticket or a line on a dashboard:</p>
<table>
<tr><th>Signal</th><th>Route</th><th>Example</th></tr>
<tr><td>SLO fast burn (e.g. 14.4x for 1h)</td><td>Page (critical)</td><td>Checkout availability burning 2% of monthly budget per hour</td></tr>
<tr><td>SLO slow burn (e.g. 1x over 3 days)</td><td>Ticket (next business day)</td><td>Latency budget slowly eroding</td></tr>
<tr><td>Disk 80% full, fills in 9 days</td><td>Ticket</td><td><code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600) &lt; 0</code> pages; 80% doesn't</td></tr>
<tr><td>Cause-based, no user impact</td><td>Dashboard / ticket</td><td>One pod restarted, a node's CPU high</td></tr>
</table>
<p>The disk row shows the difference well. "80% full" sounds alarming, but it's nine days away and can wait for the morning. The query <code>predict_linear</code> asks a better question: at this rate, will the disk be full in four hours?</p>
<blockquote>⚠️ Production tip: go over every page in a weekly on-call review: "Was it actionable? Did the runbook help? Should it be a ticket, automated, or deleted?" Pages that were ignored three times are training your team to ignore pages.</blockquote>
<p>The right alerts are in place. Now somebody has to answer them, every night of the year.</p>`,
        he: `<p>התחל מכלל פשוט: <strong>אין runbook, אין page</strong>. הלינק נכנס לתוך ה-alert עצמו, וכך הוא מגיע ל-PagerDuty/Opsgenie/Slack יחד עם ההודעה. הפקודה האחרונה כאן רצה ב-CI ומדפיסה כל alert קריטי שאין לו <code>runbook_url</code>:</p>
<pre>annotations:
  summary: "checkout-api 5xx ratio {{ $value | humanizePercentage }} (&gt; 2%)"
  description: "Namespace {{ $labels.namespace }}, started firing 5m ago."
  runbook_url: "https://runbooks.example.com/payments/checkout-high-error-rate"
  dashboard: "https://grafana.example.com/d/checkout?var-ns={{ $labels.namespace }}"

# CI guard: fail if any critical alert lacks a runbook_url
yq '.spec.groups[].rules[] | select(.labels.severity == "critical" and .annotations.runbook_url == null) | .alert' rules/*.yaml</pre>
<p>אחר כך מחליטים מה נחשב page. מעירים אדם רק אם ה-alert <em>דחוף</em> (משתמשים סובלים, או יסבלו תוך שעות), <em>ניתן לפעולה</em> (יש משהו שאדם יכול לעשות עכשיו) ו<em>אמיתי</em> (מבוסס על סימפטום, לא "CPU ב-85%"). כל השאר הוא ticket או שורה ב-dashboard:</p>
<table>
<tr><th>סיגנל</th><th>ניתוב</th><th>דוגמה</th></tr>
<tr><td>SLO fast burn (למשל 14.4x לשעה)</td><td>Page (critical)</td><td>ה-availability של checkout שורף 2% מהתקציב החודשי בשעה</td></tr>
<tr><td>SLO slow burn (למשל 1x על פני 3 ימים)</td><td>Ticket (יום העבודה הבא)</td><td>תקציב ה-latency נשחק לאט</td></tr>
<tr><td>דיסק מלא ב-80%, יתמלא בעוד 9 ימים</td><td>Ticket</td><td><code>predict_linear(node_filesystem_avail_bytes[6h], 4*3600) &lt; 0</code> מעיר; 80% לא</td></tr>
<tr><td>מבוסס סיבה, בלי השפעה על משתמשים</td><td>Dashboard / ticket</td><td>פוד אחד עשה ריסטארט, CPU גבוה על node</td></tr>
</table>
<p>השורה של הדיסק מדגימה את ההבדל. "80% מלא" נשמע מבהיל, אבל זה בעוד תשעה ימים ויכול לחכות לבוקר. השאילתה <code>predict_linear</code> שואלת שאלה טובה יותר: בקצב הזה, האם הדיסק יתמלא תוך ארבע שעות?</p>
<blockquote>⚠️ טיפ לפרודקשן: עבור על כל page ב-on-call review שבועי: "האם היה אפשר לפעול לפיו? האם ה-runbook עזר? האם צריך להפוך אותו ל-ticket, לאוטומציה, או למחוק?" pages שהתעלמו מהם שלוש פעמים מאמנים את הצוות להתעלם מ-pages.</blockquote>
<p>ה-alerts הנכונים במקום. עכשיו מישהו צריך לענות להם, בכל לילה בשנה.</p>`
      }
    },
    {
      h: { en: "Who answers? Rotation, handoff and escalation", he: "מי עונה? רוטציה, handoff ו-escalation" },
      body: {
        en: `<p>Most teams have two people on duty. The <strong>primary</strong> gets the page. The <strong>secondary</strong> is the backup if the primary doesn't acknowledge, and the second pair of hands in a big incident. A typical shift is one week, with a handoff on a weekday morning, never on Friday night or on Monday at 09:00 when deploys pile up.</p>
<p>Team size decides whether this is bearable. With a weekly rotation, 6-8 engineers means being primary every 6-8 weeks, which is sustainable. Fewer than 5 burns people out. Google SRE's guideline is at least 8 people for a single-site 24/7 rotation, or 6 per site for two sites.</p>
<p>With two or three sites you can go further and use <strong>follow-the-sun</strong>, where the sites split the day and nobody is paged at night. For example, Tel Aviv covers 07:00-19:00 IST and San Francisco 09:00-21:00 PT covers the rest. It needs real handoffs and similar skill on both sides, otherwise one site becomes the "real" on-call.</p>
<p>A handoff is a short note, posted at every shift change. This one takes two minutes to read:</p>
<pre>Handoff note (posted in #oncall at every shift change)
- Open incidents: INC-517 (checkout latency, mitigated, RCA pending, owner: Dana)
- Silences active: DiskFull db-3 until Thu 12:00 (resize in progress, JIRA OPS-221)
- Noisy alerts this week: KafkaConsumerLag on reconciler (7 pages, not actionable -&gt; OPS-230)
- Risky changes upcoming: Postgres 16 upgrade Wed 10:00
- Pages: 9 (2 at night). Toil: manual cert renewal for legacy LB.</pre>
<p>The person who takes over knows what is still open, what has been silenced and until when, and which change to worry about on Wednesday.</p>
<p>And if nobody answers the phone? The <strong>escalation policy</strong> in your paging tool (PagerDuty, or Opsgenie, which is being shut down) says who is notified next:</p>
<pre>Level 1: payments primary      -&gt; notify by push + SMS, then phone call after 2 min
         escalate if not acknowledged in 5 min
Level 2: payments secondary    -&gt; escalate if not acknowledged in 10 min
Level 3: engineering manager + incident-commander rotation
Repeat policy 2 times, then page the head of engineering</pre>
<blockquote>💡 Real world: escalation is also a <em>human</em> decision. Teach on-call to escalate by impact and time, not ego: "Customer-facing and no clear mitigation after 15-20 minutes → page the secondary / declare an incident." Nobody is ever blamed for escalating early.</blockquote>
<p>This looks good on paper. How would you know if it isn't working?</p>`,
        he: `<p>ברוב הצוותים יש שני אנשים בתורנות. ה-<strong>primary</strong> מקבל את ה-page. ה-<strong>secondary</strong> הוא הגיבוי אם ה-primary לא עושה ack, וזוג הידיים השני באינסידנט גדול. משמרת טיפוסית היא שבוע, עם handoff בבוקר של אמצע השבוע, אף פעם לא בשישי בלילה ולא בראשון ב-09:00 כשה-deploys נערמים.</p>
<p>גודל הצוות קובע אם אפשר לעמוד בזה. ברוטציה שבועית, 6-8 מהנדסים פירושם להיות primary פעם ב-6-8 שבועות, וזה בר-קיימא. פחות מ-5 שורף אנשים. ההנחיה של Google SRE היא לפחות 8 אנשים לרוטציה 24/7 באתר אחד, או 6 לכל אתר כשיש שניים.</p>
<p>עם שניים או שלושה אתרים אפשר לעשות <strong>follow-the-sun</strong>: האתרים מחלקים ביניהם את היממה, ואף אחד לא מקבל page בלילה. למשל, תל אביב מכסה 07:00-19:00 שעון ישראל, וסן פרנסיסקו 09:00-21:00 שעון פסיפיק מכסה את השאר. זה דורש handoffs אמיתיים ורמת ידע דומה בשני הצדדים, אחרת אתר אחד הופך ל-on-call ה"אמיתי".</p>
<p>ה-handoff הוא הודעה קצרה בכל החלפת משמרת. את זאת קוראים בשתי דקות:</p>
<pre>Handoff note (posted in #oncall at every shift change)
- Open incidents: INC-517 (checkout latency, mitigated, RCA pending, owner: Dana)
- Silences active: DiskFull db-3 until Thu 12:00 (resize in progress, JIRA OPS-221)
- Noisy alerts this week: KafkaConsumerLag on reconciler (7 pages, not actionable -&gt; OPS-230)
- Risky changes upcoming: Postgres 16 upgrade Wed 10:00
- Pages: 9 (2 at night). Toil: manual cert renewal for legacy LB.</pre>
<p>מי שנכנס למשמרת יודע מה עדיין פתוח, מה הושתק ועד מתי, ומאיזה שינוי לדאוג ביום רביעי.</p>
<p>ואם אף אחד לא עונה לטלפון? ה-<strong>escalation policy</strong> בכלי ה-paging שלכם (PagerDuty, או Opsgenie, שנמצא בתהליך סגירה) קובעת מי מקבל את ההתראה הבאה:</p>
<pre>Level 1: payments primary      -&gt; notify by push + SMS, then phone call after 2 min
         escalate if not acknowledged in 5 min
Level 2: payments secondary    -&gt; escalate if not acknowledged in 10 min
Level 3: engineering manager + incident-commander rotation
Repeat policy 2 times, then page the head of engineering</pre>
<blockquote>💡 מהשטח: escalation הוא גם החלטה <em>אנושית</em>. למד את ה-on-call לעשות escalation לפי השפעה וזמן, לא לפי אגו: "זה משפיע על לקוחות ואין mitigation ברור אחרי 15-20 דקות ← page ל-secondary / מכריזים על incident." אף אחד אף פעם לא מואשם על escalation מוקדם.</blockquote>
<p>על הנייר זה נראה טוב. איך תדע אם זה לא עובד?</p>`
      }
    },
    {
      h: { en: "Is this on-call healthy? Measure it", he: "האם ה-on-call הזה בריא? מודדים" },
      body: {
        en: `<p>What you don't measure becomes folklore ("on-call was fine this week"). A few numbers per rotation, checked every week, replace the feeling with facts:</p>
<table>
<tr><th>Metric</th><th>Healthy target</th><th>Why</th></tr>
<tr><td>Pages per shift (12h)</td><td>≤ 2 incidents (Google SRE guideline)</td><td>Each real incident needs time for mitigation, RCA and follow-up</td></tr>
<tr><td>Night pages (22:00-07:00)</td><td>~0-1 per week</td><td>Sleep loss directly degrades judgement and retention</td></tr>
<tr><td>% actionable pages</td><td>&gt; 80-90%</td><td>Non-actionable pages cause alert fatigue</td></tr>
<tr><td>MTTA (time to acknowledge)</td><td>&lt; 5 min</td><td>Shows paging works (phones, escalation)</td></tr>
<tr><td>Repeat offenders</td><td>Top 5 alerts by count, reviewed weekly</td><td>A handful of alerts usually cause most pages</td></tr>
<tr><td>Toil / interrupt time</td><td>&lt; 50% of on-call time (SRE cap)</td><td>The rest goes to fixing causes</td></tr>
</table>
<p>The numbers come from the analytics or API of PagerDuty/Opsgenie, and from Prometheus itself. The first query below ranks the alerts that fired most in the last week, and the second command lists last week's incidents for one service:</p>
<pre># Alerts that fired most over the last 7 days (from Prometheus' ALERTS series)
topk(10, sum by (alertname) (changes(ALERTS_FOR_STATE[7d])))

# PagerDuty: incidents for a service last week
curl -s -H "Authorization: Token token=$PD_TOKEN" \\
  "https://api.pagerduty.com/incidents?since=2026-11-07&amp;until=2026-11-14&amp;service_ids[]=PXXXXXX&amp;limit=100" \\
  | jq '[.incidents[] | {t: .created_at, title: .title, urgency: .urgency}]'</pre>
<p>Usually the top of that list is short. A handful of alerts causes most of the pages, so fixing two or three of them can change everyone's week.</p>
<blockquote>⚠️ Production tip: make on-call health a team-level SLO with consequences. If the rotation exceeds its page budget two weeks in a row, the next sprint's top priority is reducing pages, exactly like an error-budget policy for reliability.</blockquote>
<p>Fewer pages is one way to make nights easier. The other is less typing when a page does arrive.</p>`,
        he: `<p>מה שלא מודדים הופך לפולקלור ("ה-on-call היה בסדר השבוע"). כמה מספרים לכל רוטציה, בבדיקה שבועית, מחליפים את התחושה בעובדות:</p>
<table>
<tr><th>מדד</th><th>יעד בריא</th><th>למה</th></tr>
<tr><td>Pages למשמרת (12 שעות)</td><td>עד 2 incidents (ההנחיה של Google SRE)</td><td>כל incident אמיתי צריך זמן ל-mitigation, RCA ו-follow-up</td></tr>
<tr><td>Pages בלילה (22:00-07:00)</td><td>בערך 0-1 בשבוע</td><td>חוסר שינה פוגע ישירות בשיקול הדעת וב-retention של אנשים</td></tr>
<tr><td>% pages ניתנים לפעולה</td><td>מעל 80-90%</td><td>Pages שאי אפשר לפעול עליהם יוצרים alert fatigue</td></tr>
<tr><td>MTTA (זמן עד ack)</td><td>פחות מ-5 דקות</td><td>מראה שה-paging עובד (טלפונים, escalation)</td></tr>
<tr><td>עבריינים חוזרים</td><td>5 ה-alerts הכי נפוצים, נסקרים כל שבוע</td><td>קומץ alerts בדרך כלל אחראי לרוב ה-pages</td></tr>
<tr><td>Toil / זמן הפרעות</td><td>פחות מ-50% מזמן ה-on-call (התקרה של SRE)</td><td>השאר הולך לתיקון הסיבות</td></tr>
</table>
<p>המספרים מגיעים מה-analytics או מה-API של PagerDuty/Opsgenie, ומ-Prometheus עצמו. השאילתה הראשונה כאן מדרגת את ה-alerts שירו הכי הרבה בשבוע האחרון, והפקודה השנייה מציגה את ה-incidents של שירות אחד מהשבוע שעבר:</p>
<pre># Alerts that fired most over the last 7 days (from Prometheus' ALERTS series)
topk(10, sum by (alertname) (changes(ALERTS_FOR_STATE[7d])))

# PagerDuty: incidents for a service last week
curl -s -H "Authorization: Token token=$PD_TOKEN" \\
  "https://api.pagerduty.com/incidents?since=2026-11-07&amp;until=2026-11-14&amp;service_ids[]=PXXXXXX&amp;limit=100" \\
  | jq '[.incidents[] | {t: .created_at, title: .title, urgency: .urgency}]'</pre>
<p>בדרך כלל ראש הרשימה קצר. קומץ alerts אחראי לרוב ה-pages, ולכן תיקון של שניים-שלושה מהם יכול לשנות לכולם את השבוע.</p>
<blockquote>⚠️ טיפ לפרודקשן: הפוך את הבריאות של ה-on-call ל-SLO ברמת הצוות, עם השלכות. אם הרוטציה חורגת מתקציב ה-pages שבועיים ברצף, העדיפות הראשונה בספרינט הבא היא להוריד pages, בדיוק כמו error budget policy לאמינות.</blockquote>
<p>פחות pages זאת דרך אחת להקל על הלילות. הדרך השנייה היא פחות הקלדה כשה-page כבר מגיע.</p>`
      }
    },
    {
      h: { en: "From a document to a script to automatic repair", he: "ממסמך לסקריפט ולתיקון אוטומטי" },
      body: {
        en: `<p>Runbooks mature in levels, and each level removes some human typing at 3am:</p>
<ol>
<li><strong>Prose</strong>: "check whether the queue is backed up". It's better than nothing.</li>
<li><strong>Copy-paste commands</strong> with expected output and decision points, like the one we read.</li>
<li><strong>A script or a one-click action</strong>. <code>./runbooks/checkout/diagnose.sh</code> gathers rollout history, pod status, top errors and dependency health in one go. Rundeck, AWS Systems Manager Automation, Azure Automation or Slack-bot buttons run mitigations and keep an audit log.</li>
<li><strong>Auto-remediation</strong>: the alert triggers the action itself (Alertmanager webhook → automation, Kubernetes operators, StackStorm). For example, when a log volume passes 90%, rotate and compress the logs, and then notify.</li>
</ol>
<p>Here is level three for our checkout service. It only reads, so it's safe to run at any time, even by someone who is half asleep:</p>
<pre>#!/usr/bin/env bash
# runbooks/checkout/diagnose.sh: read-only, safe to run anytime
set -euo pipefail
NS=shop; APP=checkout-api
echo "== recent rollouts";   kubectl -n $NS rollout history deploy/$APP | tail -5
echo "== pods";              kubectl -n $NS get pods -l app=$APP -o wide
echo "== restarts / OOM";    kubectl -n $NS get pods -l app=$APP \\
  -o custom-columns=POD:.metadata.name,RESTARTS:.status.containerStatuses[0].restartCount,REASON:.status.containerStatuses[0].lastState.terminated.reason
echo "== top errors (15m)";  logcli query "{app=\\"$APP\\"} | json | status &gt;= 500" --since=15m --limit=200 -q \\
  | jq -r '.error // .msg' | sort | uniq -c | sort -rn | head</pre>
<p>Compare it with the Diagnosis section: it's the same steps, in one command.</p>
<p>Level four needs guardrails. Make the actions idempotent, limit the rate (max N runs per hour, then page a human), add a kill switch, and log every action to the incident channel. Also alert when the automation itself fires repeatedly, because auto-remediation hides chronic problems if nobody looks.</p>
<p>Whatever the level, runbooks go stale. Keep them in git next to the alert rules, so one PR changes both. Give each one an owner and a <code>Last reviewed</code> date, and review every quarter those older than 6 months. Make "update the runbook" a standard postmortem action item. And run game days where someone follows a runbook literally on staging, and every step that fails becomes a fix.</p>
<blockquote>💡 Real world: the best test of a runbook is to have the newest person on the team follow it during a game day, without help. Wherever they get stuck is exactly where the 3am engineer will get stuck.</blockquote>
<p>Back to 03:10. The alert opens with a link. The script shows a rollout from an hour ago, mitigation A undoes it, and the error ratio is under 0.5% within five minutes. You write two lines in the channel and go back to sleep.</p>
<p>If you remember one thing, let it be this: a page is a promise that a human can do something now, and the runbook says what. Next, see how a bigger event is run in <a href="#/lesson/rel-incident-management">incident management</a>, and how to choose symptoms worth alerting on in <a href="#/lesson/obs-alerting">alerting</a>.</p>`,
        he: `<p>Runbooks מתבגרים בשלבים, וכל שלב מוריד קצת הקלדה אנושית ב-3 לפנות בוקר:</p>
<ol>
<li><strong>פרוזה</strong>: "בדוק אם התור עמוס". עדיף מכלום.</li>
<li><strong>פקודות להעתקה</strong> עם output צפוי ונקודות החלטה, כמו ה-runbook שקראנו.</li>
<li><strong>סקריפט או פעולה בלחיצה</strong>. <code>./runbooks/checkout/diagnose.sh</code> אוסף בבת אחת את היסטוריית ה-rollouts, מצב ה-Pods, השגיאות הנפוצות ובריאות ה-dependencies. Rundeck, AWS Systems Manager Automation, Azure Automation או כפתורים של Slack bot מריצים mitigations ושומרים audit log.</li>
<li><strong>Auto-remediation</strong>: ה-alert מפעיל את הפעולה בעצמו (webhook של Alertmanager ← אוטומציה, Kubernetes operators, StackStorm). למשל, כש-volume של לוגים עובר 90%, עושים rotation ודחיסה ללוגים ואז שולחים התראה.</li>
</ol>
<p>הנה השלב השלישי לשירות ה-checkout שלנו. הסקריפט רק קורא, ולכן בטוח להריץ אותו בכל רגע, גם כשאתה חצי ישן:</p>
<pre>#!/usr/bin/env bash
# runbooks/checkout/diagnose.sh: read-only, safe to run anytime
set -euo pipefail
NS=shop; APP=checkout-api
echo "== recent rollouts";   kubectl -n $NS rollout history deploy/$APP | tail -5
echo "== pods";              kubectl -n $NS get pods -l app=$APP -o wide
echo "== restarts / OOM";    kubectl -n $NS get pods -l app=$APP \\
  -o custom-columns=POD:.metadata.name,RESTARTS:.status.containerStatuses[0].restartCount,REASON:.status.containerStatuses[0].lastState.terminated.reason
echo "== top errors (15m)";  logcli query "{app=\\"$APP\\"} | json | status &gt;= 500" --since=15m --limit=200 -q \\
  | jq -r '.error // .msg' | sort | uniq -c | sort -rn | head</pre>
<p>השווה אותו לסעיף Diagnosis: אלה אותם צעדים, בפקודה אחת.</p>
<p>השלב הרביעי צריך מעקות בטיחות. הפעולות צריכות להיות idempotent, עם rate limit (מקסימום N הרצות בשעה, ואז page לאדם), עם kill switch, וכל פעולה נרשמת בערוץ ה-incident. הגדר alert גם כשהאוטומציה עצמה יורה שוב ושוב, כי auto-remediation מחביא בעיות כרוניות אם אף אחד לא מסתכל.</p>
<p>בכל שלב, runbooks מתיישנים. שמור אותם ב-git ליד ה-alert rules, כך ש-PR אחד משנה את שניהם. תן לכל אחד owner ותאריך <code>Last reviewed</code>, ועשה סקירה רבעונית לאלה שלא נגעו בהם יותר מחצי שנה. הפוך את "לעדכן את ה-runbook" ל-action item קבוע בכל postmortem. וערוך game days שבהם מישהו מבצע runbook מילה במילה על staging, וכל צעד שנכשל הופך לתיקון.</p>
<blockquote>💡 מהשטח: המבחן הכי טוב ל-runbook הוא לתת לאדם הכי חדש בצוות לבצע אותו ב-game day, בלי עזרה. איפה שהוא נתקע זה בדיוק איפה שהמהנדס של 3 לפנות בוקר ייתקע.</blockquote>
<p>חזרה ל-03:10. ה-alert נפתח עם לינק. הסקריפט מראה rollout מלפני שעה, mitigation A מבטל אותו, ויחס השגיאות יורד מתחת ל-0.5% תוך חמש דקות. אתה כותב שתי שורות בערוץ וחוזר לישון.</p>
<p>אם תזכור דבר אחד, שיהיה זה: page הוא הבטחה שאדם יכול לעשות משהו עכשיו, וה-runbook אומר מה. בהמשך תוכל לראות איך מנהלים אירוע גדול יותר בשיעור על <a href="#/lesson/rel-incident-management">ניהול אינסידנטים</a>, ואיך בוחרים סימפטומים ששווה להתריע עליהם בשיעור על <a href="#/lesson/obs-alerting">alerting</a>.</p>`
      }
    }
  ],
  diagram: `  alert fires (symptom, SLO burn) --runbook_url--> RUNBOOK
        |                                            Symptom / Impact
        v                                            Diagnosis cmds
  Alertmanager -> PagerDuty escalation policy        Mitigation A/B/C
        |   L1 primary   (ack in 5 min?)  --no-->    Escalation
        |   L2 secondary (ack in 10 min?) --no-->    Rollback / undo
        |   L3 EM + Incident Commander
        v
  mitigate -> postmortem -> action items:
     update runbook | fix alert | script it | auto-remediate
  weekly on-call review: pages/shift, night pages, % actionable, top 5 noisy alerts`,
  handsOn: [
    { cmd: "yq '.spec.groups[].rules[] | select(.alert != null and .annotations.runbook_url == null) | .alert' manifests/rules/*.yaml", what: { en: "List every alert that has no runbook_url: make this a failing CI check.", he: "מציגים כל alert שאין לו runbook_url: תהפוך את זה לבדיקת CI שנכשלת." } },
    { cmd: "amtool --alertmanager.url=http://localhost:9093 alert query -o extended | head -20", what: { en: "See what is firing right now with all labels and annotations, including runbook links.", he: "רואים מה יורה עכשיו עם כל ה-labels וה-annotations, כולל הלינקים ל-runbooks." } },
    { cmd: "curl -s 'localhost:9090/api/v1/query' --data-urlencode 'query=topk(10, sum by (alertname) (changes(ALERTS_FOR_STATE[7d])))' | jq -r '.data.result[] | \"\\(.value[1])  \\(.metric.alertname)\"'", what: { en: "Rough top-10 noisiest alerts over the last week: start your on-call review here.", he: "הערכה גסה של 10 ה-alerts הכי רועשים בשבוע האחרון: תתחיל את ה-on-call review מכאן." } },
    { cmd: "git log --since='6 months ago' --name-only --format='' -- runbooks/ | sort -u > fresh.txt; ls runbooks/**/*.md | grep -vxFf fresh.txt", what: { en: "Find runbooks nobody touched in 6 months: candidates for the quarterly review (run with bash globstar on).", he: "מוצאים runbooks שאף אחד לא נגע בהם חצי שנה: מועמדים לסקירה הרבעונית (להריץ ב-bash עם globstar)." } }
  ],
  mnemonic: {
    en: "\"SIDMER\": Symptom, Impact, Diagnose, Mitigate, Escalate, Rollback. And: no runbook, no page; doc → script → automation.",
    he: "\"SIDMER\": Symptom, Impact, Diagnose, Mitigate, Escalate, Rollback. ועוד: אין runbook, אין page; מסמך ← סקריפט ← אוטומציה."
  },
  pitfalls: [
    { en: "Runbooks written as architecture docs (\"checkout is a Go service that...\"). At 3am you need commands and decisions, not history.", he: "Runbooks שנכתבים כמו תיעוד ארכיטקטורה (\"checkout הוא שירות ב-Go ש...\"). ב-3 לפנות בוקר צריך פקודות והחלטות, לא היסטוריה." },
    { en: "Paging on causes (CPU 85%, one pod restarted) instead of symptoms. Non-actionable pages train people to ignore the pager.", he: "להעיר על סיבות (CPU ב-85%, פוד אחד עשה ריסטארט) במקום על סימפטומים. Pages שאי אפשר לפעול עליהם מאמנים אנשים להתעלם מה-pager." },
    { en: "A rotation of 3-4 people for 24/7. They are on-call every 3-4 weeks plus covering vacations, and burn out within a year.", he: "רוטציה של 3-4 אנשים ל-24/7. הם ב-on-call כל 3-4 שבועות ועוד מכסים חופשות, ונשרפים תוך שנה." },
    { en: "Auto-remediation without rate limits or visibility. It silently restarts the same service 400 times a day and hides a real leak.", he: "Auto-remediation בלי rate limits ובלי נראות. היא עושה ריסטארט בשקט לאותו שירות 400 פעם ביום ומחביאה דליפה אמיתית." }
  ],
  interview: [
    {
      q: { en: "Your team gets 25 pages a week and people are burning out. What do you do?", he: "הצוות שלך מקבל 25 pages בשבוע ואנשים נשרפים. מה אתה עושה?" },
      a: { en: "Measure: export a month of pages, group by alert, mark actionable or not, and note night pages. Usually 3-5 alerts cause most of it. For each: delete if never actionable, downgrade to ticket if not urgent, convert cause-based alerts to SLO burn-rate alerts, tune thresholds/for durations, add grouping/inhibition, or automate the fix. Fix top recurring root causes as sprint work. Set a page budget (e.g. ≤ 2 per shift) reviewed weekly, ensure every remaining page has a runbook, and check rotation size and follow-the-sun options.", he: "מודדים: מוציאים חודש של pages, מקבצים לפי alert, מסמנים אם היה ניתן לפעולה, ורושמים pages בלילה. בדרך כלל 3-5 alerts אחראים לרוב. לכל אחד: מוחקים אם אף פעם לא היה ניתן לפעולה, מורידים ל-ticket אם לא דחוף, הופכים alerts מבוססי סיבה ל-SLO burn-rate alerts, מכווננים ספים ו-for, מוסיפים grouping/inhibition, או עושים אוטומציה לתיקון. מתקנים את ה-root causes החוזרים כעבודה בספרינט. קובעים תקציב pages (למשל עד 2 למשמרת) שנסקר כל שבוע, מוודאים שלכל page שנשאר יש runbook, ובודקים את גודל הרוטציה ואפשרויות follow-the-sun." }
    },
    {
      q: { en: "What makes a runbook good?", he: "מה הופך runbook לטוב?" },
      a: { en: "It's written for the least-context responder: clear symptom and user impact, ordered diagnosis steps with copy-pasteable commands and expected output, decision points leading to specific mitigations, explicit escalation criteria and contacts, how to undo each mitigation, links to dashboards and past incidents, plus an owner and last-reviewed date. It lives next to the alert, is updated after every incident, and parts of it are progressively scripted.", he: "הוא נכתב עבור מי שמגיע עם הכי מעט הקשר: סימפטום והשפעה על משתמשים ברורים, צעדי אבחון מסודרים עם פקודות להעתקה ו-output צפוי, נקודות החלטה שמובילות ל-mitigations ספציפיים, קריטריונים ואנשי קשר מפורשים ל-escalation, איך לבטל כל mitigation, לינקים ל-dashboards ולאירועי עבר, ו-owner ותאריך סקירה אחרון. הוא יושב ליד ה-alert, מתעדכן אחרי כל incident, וחלקים ממנו הופכים בהדרגה לסקריפטים." }
    }
  ],
  quiz: [
    {
      q: { en: "Which alert should page a human at night?", he: "איזה alert צריך להעיר בן אדם בלילה?" },
      options: [
        { en: "CPU on one node above 85% for 10 minutes", he: "CPU על node אחד מעל 85% במשך 10 דקות" },
        { en: "Checkout SLO burning error budget at 14x for the last hour", he: "ה-SLO של checkout שורף error budget בקצב 14x בשעה האחרונה" },
        { en: "Disk 75% full, projected to fill in 3 weeks", he: "דיסק מלא ב-75%, צפוי להתמלא בעוד 3 שבועות" },
        { en: "One pod restarted once", he: "פוד אחד עשה ריסטארט פעם אחת" }
      ],
      answer: 1,
      explain: { en: "Pages must be urgent, actionable and symptom-based. A fast SLO burn means users are hurting now; the others are tickets or dashboard items.", he: "Pages חייבים להיות דחופים, ניתנים לפעולה ומבוססי סימפטום. SLO fast burn אומר שמשתמשים סובלים עכשיו; השאר הם tickets או פריטים ב-dashboard." }
    },
    {
      q: { en: "What's the most useful first diagnosis step in most runbooks?", he: "מה צעד האבחון הראשון הכי שימושי ברוב ה-runbooks?" },
      options: [
        { en: "Restart all pods", he: "לעשות ריסטארט לכל הפודים" },
        { en: "Read the architecture doc", he: "לקרוא את מסמך הארכיטקטורה" },
        { en: "Check what changed recently (deploys, config, flags, infra)", he: "לבדוק מה השתנה לאחרונה (deploys, קונפיג, flags, תשתית)" },
        { en: "Open a vendor support ticket", he: "לפתוח ticket לתמיכה של ה-vendor" }
      ],
      answer: 2,
      explain: { en: "Most incidents follow a change, and rolling back that change is often the fastest mitigation.", he: "רוב התקלות באות אחרי שינוי, ו-rollback של השינוי הוא לרוב ה-mitigation הכי מהיר." }
    },
    {
      q: { en: "Google SRE's guideline for sustainable on-call load is roughly:", he: "ההנחיה של Google SRE לעומס on-call בר-קיימא היא בערך:" },
      options: [
        { en: "At most 2 incidents per 12-hour shift", he: "לכל היותר 2 incidents למשמרת של 12 שעות" },
        { en: "At most 20 pages per shift", he: "לכל היותר 20 pages למשמרת" },
        { en: "Zero pages ever", he: "אפס pages אף פעם" },
        { en: "As many as needed if they're acknowledged quickly", he: "כמה שצריך, כל עוד עושים ack מהר" }
      ],
      answer: 0,
      explain: { en: "Each real incident needs time for mitigation, root-cause analysis and follow-up; more than ~2 per shift means no time to fix causes.", he: "כל incident אמיתי צריך זמן ל-mitigation, לניתוח root cause ול-follow-up; יותר מבערך 2 למשמרת אומר שאין זמן לתקן סיבות." }
    },
    {
      q: { en: "Which is a must-have guardrail for auto-remediation?", he: "איזה מעקה בטיחות חובה ל-auto-remediation?" },
      options: [
        { en: "Running it only on Fridays", he: "להריץ אותה רק בימי שישי" },
        { en: "Rate limit plus a kill switch, with every action logged and repeated runs escalating to a human", he: "Rate limit ו-kill switch, כשכל פעולה נרשמת והרצות חוזרות מגיעות לבן אדם" },
        { en: "Disabling the related alert", he: "לכבות את ה-alert הקשור" },
        { en: "Giving it cluster-admin so it never fails", he: "לתת לה cluster-admin כדי שאף פעם לא תיכשל" }
      ],
      answer: 1,
      explain: { en: "Automation must be bounded and visible; otherwise it loops forever and hides chronic problems.", he: "אוטומציה חייבת להיות מוגבלת וגלויה; אחרת היא רצה בלולאה לנצח ומחביאה בעיות כרוניות." }
    }
  ],
  playground: "slo",
  related: ["obs-alerting", "rel-incident-management", "rel-error-budgets", "flow-alert-to-postmortem", "staff-large-incidents"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  ["Recording rule", "A Prometheus rule that precomputes an expensive PromQL expression on a schedule and stores the result as a new, cheap time series (e.g. job:http_requests:rate5m).", "Rule ב-Prometheus שמחשב מראש ביטוי PromQL יקר לפי לוח זמנים ושומר את התוצאה כ-time series חדש וזול (למשל job:http_requests:rate5m).", "obs-prometheus-deep"],
  ["ServiceMonitor", "A prometheus-operator CRD that tells Prometheus which Services' endpoints to scrape, on which port and interval.", "CRD של prometheus-operator שאומר ל-Prometheus ל-endpoints של אילו Services לעשות scrape, באיזה port ובאיזה interval.", "obs-prometheus-deep"],
  ["remote_write", "Prometheus feature that streams samples from its WAL to a remote store (Mimir, Thanos Receive, VictoriaMetrics, managed Prometheus) for long-term, global storage.", "יכולת של Prometheus להזרים דגימות מה-WAL שלו ל-store מרוחק (Mimir, Thanos Receive, VictoriaMetrics, Prometheus מנוהל) לאחסון גלובלי לטווח ארוך.", "obs-prometheus-deep"],
  ["Backpressure", "A downstream system signaling it can't keep up, forcing upstream to buffer, slow down or drop data instead of overwhelming it.", "מערכת downstream שמאותתת שהיא לא עומדת בקצב, ומכריחה את ה-upstream לעשות buffering, להאט או לזרוק מידע במקום להציף אותה.", "obs-logging-pipeline"],
  ["LogQL", "Grafana Loki's query language: a label selector picks streams, then filters and parsers (|=, | json) process lines, optionally turned into metrics with rate().", "שפת השאילתות של Grafana Loki: label selector בוחר streams, ואז filters ו-parsers (|=, | json) מעבדים שורות, ואפשר להפוך אותן ל-metrics עם rate().", "obs-logging-pipeline"],
  ["Fluent Bit", "Lightweight C log/metrics agent, usually run as a DaemonSet to tail container logs, enrich them with Kubernetes metadata and ship them.", "Agent קליל ב-C ללוגים ו-metrics, בדרך כלל רץ כ-DaemonSet כדי לקרוא לוגים של קונטיינרים, להעשיר אותם ב-metadata של Kubernetes ולשלוח אותם.", "obs-logging-pipeline"],
  ["OpenTelemetry Collector", "Vendor-neutral process that receives, processes and exports telemetry via configurable pipelines of receivers, processors and exporters.", "תהליך שלא קשור לאף vendor שמקבל, מעבד ושולח telemetry דרך pipelines של receivers, processors ו-exporters שניתנים להגדרה.", "obs-otel-collector"],
  ["memory_limiter", "OTel Collector processor that refuses incoming data and forces GC when memory crosses soft/hard limits; must be first in every pipeline.", "Processor ב-OTel Collector שמסרב לקבל מידע ומכריח GC כשהזיכרון עובר את ה-soft/hard limits; חייב להיות ראשון בכל pipeline.", "obs-otel-collector"],
  ["k8s_attributes processor", "OTel Collector processor that maps telemetry from a pod IP/UID to Kubernetes metadata (namespace, pod, deployment, labels) via the API server.", "Processor ב-OTel Collector שממפה telemetry מ-IP/UID של פוד ל-metadata של Kubernetes (namespace, pod, deployment, labels) דרך ה-API server.", "obs-otel-collector"],
  ["Escalation policy", "Ordered rules in a paging tool defining who is notified next, and after how long, if an alert isn't acknowledged.", "חוקים מסודרים בכלי ה-paging שמגדירים מי מקבל התראה הבאה, ואחרי כמה זמן, אם לא עושים ack ל-alert.", "rel-runbooks-oncall"],
  ["Follow-the-sun", "An on-call model where teams in different time zones cover their daytime hours, so nobody is paged at night.", "מודל on-call שבו צוותים באזורי זמן שונים מכסים את שעות היום שלהם, כך שאף אחד לא מקבל page בלילה.", "rel-runbooks-oncall"],
  ["Auto-remediation", "Automation triggered by an alert that performs a known fix (restart, scale, clean up) with guardrails like rate limits and a kill switch.", "אוטומציה שמופעלת על ידי alert ומבצעת תיקון ידוע (ריסטארט, scale, ניקוי) עם מעקות בטיחות כמו rate limits ו-kill switch.", "rel-runbooks-oncall"]
].forEach(([term, en, he, lesson]) =>
  window.INFRA.glossary.push({ term, track: lesson.startsWith("rel-") ? "reliability" : "observability", def: { en, he }, lesson }));

// ---------------------------------------------------------------------------
// Scenario: Prometheus OOM from a cardinality explosion
// ---------------------------------------------------------------------------
(function () {
  const t = (en, he) => ({ en, he });
  const c = (en, he, next, score, fen, fhe) => ({ label: { en, he }, next, score, feedback: { en: fen, he: fhe } });

  window.INFRA.scenarios.push({
    id: "prometheus-cardinality-oom",
    icon: "💥",
    title: t("Prometheus OOM: both replicas down", "Prometheus ב-OOM: שתי הרפליקות למטה"),
    start: "s1",
    steps: {
      s1: {
        text: t("16:40. The dead man's switch alert (Watchdog) stopped arriving and Grafana dashboards show 'No data'. Both Prometheus replicas look unhealthy. Your monitoring is blind.",
                "16:40. ה-alert של ה-dead man's switch (Watchdog) הפסיק להגיע וה-dashboards ב-Grafana מראים 'No data'. שתי הרפליקות של Prometheus נראות לא בריאות. ה-monitoring שלך עיוור."),
        data: `$ kubectl -n monitoring get pods -l app.kubernetes.io/name=prometheus
NAME                  READY   STATUS             RESTARTS      AGE
prometheus-k8s-0      1/2     CrashLoopBackOff   6 (40s ago)   21d
prometheus-k8s-1      1/2     CrashLoopBackOff   6 (55s ago)   21d

$ kubectl -n monitoring describe pod prometheus-k8s-0 | grep -A3 'Last State'
    Last State:     Terminated
      Reason:       OOMKilled
      Exit Code:    137`,
        choices: [
          c("Check what changed: series count history on the meta-monitoring Prometheus and recent deploys", "לבדוק מה השתנה: היסטוריית מספר הסדרות ב-Prometheus של ה-meta-monitoring ו-deploys אחרונים", "s2", 15,
            "Right. Two identical replicas dying together means the input changed, not the pods. Find what changed.",
            "נכון. שתי רפליקות זהות שמתות ביחד אומר שה-input השתנה, לא הפודים. תמצא מה השתנה."),
          c("Double the memory limit from 16Gi to 32Gi and see", "להכפיל את ה-memory limit מ-16Gi ל-32Gi ולראות", "s2", 5,
            "It may buy time, but you're treating the symptom. If series keep growing, 32Gi dies too, and you still don't know why.",
            "זה אולי יקנה זמן, אבל אתה מטפל בסימפטום. אם הסדרות ממשיכות לגדול, גם 32Gi ימות, ועדיין אין לך מושג למה."),
          c("Delete the PVCs so Prometheus starts clean", "למחוק את ה-PVCs כדי ש-Prometheus יעלה נקי", "lose", -20,
            "You just deleted 21 days of metrics on both replicas, and whatever is causing the growth is still there.",
            "הרגע מחקת 21 יום של metrics בשתי הרפליקות, ומה שגורם לגדילה עדיין שם.")
        ]
      },
      s2: {
        text: t("A small meta-monitoring Prometheus scrapes the main ones. Head series jumped sharply after 14:05. The #deploys channel shows payments-api v2.31 went out at 14:02.",
                "Prometheus קטן של meta-monitoring עושה scrape ל-Prometheus-ים הראשיים. ה-head series קפצו בחדות אחרי 14:05. בערוץ #deploys רואים ש-payments-api v2.31 עלה ב-14:02."),
        data: `prometheus_tsdb_head_series{pod="prometheus-k8s-0"}
  13:00   1,210,442
  14:00   1,224,901
  14:30   4,870,115
  15:30   8,932,660
  16:20   9,804,377   (last sample before OOM)

container_memory_working_set_bytes{pod="prometheus-k8s-0"}  15.8Gi / limit 16Gi`,
        choices: [
          c("Find which metric and label exploded (TSDB status / topk by __name__ on the meta replica, or the last good data)", "למצוא איזה metric ואיזה label התפוצצו (TSDB status / topk לפי __name__ ב-meta, או הנתונים האחרונים שעבדו)", "s3", 15,
            "Yes. You need the exact metric and label to drop it surgically.",
            "כן. אתה צריך את ה-metric וה-label המדויקים כדי להפיל אותם בצורה כירורגית."),
          c("Restart both Prometheus pods again", "לעשות ריסטארט לשתי הרפליקות שוב", "s2", -5,
            "They're already restarting every few minutes. Another restart changes nothing.",
            "הם כבר עושים ריסטארט כל כמה דקות. עוד ריסטארט לא משנה כלום.")
        ]
      },
      s3: {
        text: t("You bump one replica to 40Gi just long enough to query it. The culprit is obvious.",
                "אתה מעלה רפליקה אחת ל-40Gi רק מספיק זמן כדי לשאול אותה. האשם ברור."),
        data: `topk(5, count by (__name__) ({__name__=~".+"}))
  http_request_duration_seconds_bucket   7,104,220
  http_requests_total                      612,880
  container_memory_working_set_bytes        41,002
  ...

count(count by (path) (http_request_duration_seconds_bucket{job="payments-api"}))
  402,117

sample: http_request_duration_seconds_bucket{job="payments-api",
        path="/v1/payments/pi_3Q8x2LkT9vZ/confirm", le="0.25"}`,
        choices: [
          c("Add metric_relabel_configs (or ServiceMonitor metricRelabelings) to drop that metric for payments-api now, and open a P1 for the team to use the route template", "להוסיף metric_relabel_configs (או metricRelabelings ב-ServiceMonitor) כדי להפיל את ה-metric הזה ל-payments-api עכשיו, ולפתוח P1 לצוות לעבור לתבנית route", "s4", 15,
            "Fast, surgical and reversible. You lose one service's latency histogram for a few hours instead of all monitoring.",
            "מהיר, כירורגי והפיך. אתה מאבד histogram של latency לשירות אחד לכמה שעות במקום את כל ה-monitoring."),
          c("Ask the payments team to roll back v2.31", "לבקש מצוות payments לעשות rollback ל-v2.31", "s4", 10,
            "Valid, but it depends on another team and rolls back their features. The relabel fix is in your hands and immediate; do both if you can.",
            "לגיטימי, אבל זה תלוי בצוות אחר ומגלגל אחורה את הפיצ'רים שלהם. התיקון עם relabel בידיים שלך ומיידי; אם אפשר, תעשה את שניהם."),
          c("Drop all metrics from the payments namespace", "להפיל את כל ה-metrics מה-namespace של payments", "s4", -5,
            "Works, but you just blinded yourself on the payment system, including its SLO alerts. Way too wide.",
            "עובד, אבל הרגע עיוורת את עצמך על מערכת התשלומים, כולל ה-SLO alerts שלה. רחב מדי.")
        ]
      },
      s4: {
        text: t("The relabel config is live: new scrapes no longer ingest the bad series. But on restart with the 16Gi limit, the pods still OOM during startup.",
                "ה-relabel config באוויר: scrapes חדשים כבר לא מכניסים את הסדרות הבעייתיות. אבל בעלייה עם limit של 16Gi, הפודים עדיין חוטפים OOM בזמן ה-startup."),
        data: `$ kubectl -n monitoring logs prometheus-k8s-1 -c prometheus --previous | tail -3
ts=2026-11-14T15:12:44Z level=info component=tsdb msg="Replaying WAL, this may take a while"
ts=2026-11-14T15:13:31Z level=info component=tsdb msg="WAL segment loaded" segment=1184 maxSegment=1291
(no more output)

$ du -sh /prometheus/wal   # on the volume
11G`,
        choices: [
          c("Temporarily raise the memory limit so the WAL (which still contains the 9.8M series) can replay; the series will age out of the head after compaction, then lower it again", "להעלות זמנית את ה-memory limit כדי שה-WAL (שעדיין מכיל את 9.8 מיליון הסדרות) יוכל לעשות replay; הסדרות ייצאו מה-head אחרי compaction, ואז להוריד שוב", "s5", 15,
            "Correct: the WAL replays every series created in the last ~2-3h. Give it room once, it compacts, and memory drops back to normal.",
            "נכון: ה-WAL עושה replay לכל סדרה שנוצרה בשעתיים-שלוש האחרונות. נותנים לו מקום פעם אחת, הוא עושה compaction, והזיכרון חוזר לנורמלי."),
          c("Delete only the wal/ directory on one replica and keep the other's intact", "למחוק רק את תיקיית wal/ ברפליקה אחת ולהשאיר את השנייה שלמה", "s5", 5,
            "Acceptable trade-off under pressure: you lose ~2-3h of not-yet-compacted data on that replica, but the other replica (or remote_write) still has it. Not ideal, not a disaster.",
            "Trade-off סביר תחת לחץ: אתה מאבד בערך 2-3 שעות של מידע שעוד לא עבר compaction ברפליקה הזו, אבל לרפליקה השנייה (או ל-remote_write) עדיין יש אותו. לא אידיאלי, לא אסון."),
          c("Wipe both volumes completely", "למחוק את שני ה-volumes לגמרי", "lose", -20,
            "The cause is already fixed; wiping both replicas throws away three weeks of history for nothing.",
            "הסיבה כבר תוקנה; למחוק את שתי הרפליקות זה לזרוק שלושה שבועות של היסטוריה בשביל כלום.")
        ]
      },
      s5: {
        text: t("17:35. Both replicas are up, head series back to 1.23M, memory at 7Gi. Watchdog is flowing again. How do you make sure this never takes monitoring down again?",
                "17:35. שתי הרפליקות למעלה, ה-head series חזרו ל-1.23 מיליון, הזיכרון ב-7Gi. ה-Watchdog זורם שוב. איך אתה מוודא שזה לא יפיל את ה-monitoring שוב לעולם?"),
        data: `prometheus_tsdb_head_series            1,231,880
container_memory_working_set_bytes     7.1Gi / limit 16Gi
up{job="payments-api"}                 1`,
        choices: [
          c("Add sampleLimit/labelLimit per ServiceMonitor, an alert on head-series growth (>50%/day), a CI lint for unbounded labels, and a postmortem with a runbook for this alert", "להוסיף sampleLimit/labelLimit לכל ServiceMonitor, alert על גדילה של head series (מעל 50% ביום), lint ב-CI ל-labels לא חסומים, ו-postmortem עם runbook ל-alert הזה", "win", 20,
            "Defense in depth: a bad target now fails its own scrape (up=0) instead of killing Prometheus, and you get warned hours before an OOM.",
            "הגנה לעומק: target בעייתי עכשיו מכשיל רק את ה-scrape של עצמו (up=0) במקום להרוג את Prometheus, ואתה מקבל אזהרה שעות לפני OOM."),
          c("Just keep the memory limit at 40Gi permanently", "פשוט להשאיר את ה-memory limit על 40Gi לתמיד", "lose", -10,
            "That only raises the ceiling. The next unbounded label (or the next team) blows through 40Gi too, and you pay for idle RAM in the meantime.",
            "זה רק מעלה את התקרה. ה-label הלא חסום הבא (או הצוות הבא) יעבור גם את ה-40Gi, ובינתיים אתה משלם על RAM שעומד בטל.")
        ]
      },
      win: {
        text: t("Monitoring restored in under an hour with minimal data loss, the root cause (raw payment IDs in a path label) fixed by the team, and guardrails in place: sample limits, growth alerts, CI lint and a new runbook. The postmortem is blameless and short.",
                "ה-monitoring חזר תוך פחות משעה עם אובדן מידע מינימלי, ה-root cause (מזהי תשלום גולמיים ב-label של path) תוקן על ידי הצוות, ויש מעקות בטיחות: sample limits, alerts על גדילה, lint ב-CI ו-runbook חדש. ה-postmortem blameless וקצר."),
        end: "win"
      },
      lose: {
        text: t("Monitoring is either gone for weeks of history or will fall over again soon: the next cardinality bomb will hit both HA replicas at the same minute, exactly like today. Cardinality needs limits and alerts, not bigger pods or empty disks.",
                "או שה-monitoring איבד שבועות של היסטוריה, או שהוא ייפול שוב בקרוב: פצצת ה-cardinality הבאה תפגע בשתי רפליקות ה-HA באותה דקה, בדיוק כמו היום. Cardinality צריך limits ו-alerts, לא פודים גדולים יותר או דיסקים ריקים."),
        end: "lose"
      }
    },
    lessons: ["obs-prometheus-deep", "obs-metrics", "rel-runbooks-oncall"]
  });
})();
