window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 1. Time-series databases
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-time-series",
  track: "data",
  order: 34,
  icon: "📈",
  level: 2,
  minutes: 15,
  title: { en: "Time-Series Databases", he: "Time-Series Databases – מסדי נתונים לסדרות זמן" },
  tldr: {
    en: "A TSDB stores (metric + labels, timestamp, value) points append-only, compresses them to ~1.3 bytes/sample and queries by time range — and the thing that kills it is not data volume but the number of unique label combinations (cardinality).",
    he: "TSDB שומר נקודות של (metric + labels, timestamp, value) ב-append-only, דוחס אותן לבערך 1.3 bytes ל-sample ומחפש לפי טווחי זמן — ומה שהורג אותו זה לא נפח ה-data אלא מספר הצירופים הייחודיים של labels (cardinality)."
  },
  intro: {
    en: `<p>A team wants to keep CPU and request metrics from all of its services, and they already run Postgres. So they add a table with four columns: name, labels, time and value. For two weeks it works well. Then the table reaches a few hundred gigabytes, the dashboard takes half a minute to open, and the nightly <code>DELETE</code> of old rows runs into the next morning.</p>
<p>Nothing is wrong with Postgres. Metrics are simply an unusual kind of data, and a time-series database (TSDB) is built around exactly what makes them unusual. We'll see how it fits a sample into about one byte, where metrics go when you need to keep them for years, and why one innocent label can bring the whole system down.</p>`,
    he: `<p>צוות רוצה לשמור metrics של CPU ושל בקשות מכל השירותים שלו, וכבר יש לו Postgres. אז מוסיפים טבלה עם ארבע עמודות: שם, labels, זמן וערך. שבועיים הכול עובד יפה. ואז הטבלה מגיעה לכמה מאות ג'יגה, ה-dashboard נפתח אחרי חצי דקה, וה-<code>DELETE</code> הלילי של שורות ישנות נמשך עד הבוקר.</p>
<p>אין שום בעיה ב-Postgres. פשוט metrics הם סוג לא רגיל של data, ו-time-series database (בקיצור TSDB) בנוי בדיוק סביב מה שמיוחד בהם. נראה איך הוא מכניס sample לבערך byte אחד, לאן עוברים metrics שצריך לשמור שנים, ואיך label תמים אחד יכול להפיל את כל המערכת.</p>`
  },
  analogy: {
    en: "A TSDB is a hospital heart monitor wall. Each patient (series) has its own strip of paper that only ever moves forward; nobody edits yesterday's strip, and nurses ask 'show me bed 12 for the last hour', never 'find every patient whose heartbeat was 72'. Add a new bed and you add a whole new strip printer — add a label like user_id and you just ordered a million printers.",
    he: "TSDB זה קיר המוניטורים בטיפול נמרץ. לכל מטופל (series) יש סרט נייר משלו שרק מתקדם קדימה; אף אחד לא עורך את הסרט של אתמול, והאחיות שואלות \"תראה לי את מיטה 12 בשעה האחרונה\", אף פעם לא \"מצא כל מטופל שהדופק שלו היה 72\". מוסיף מיטה — מוסיף מדפסת סרט שלמה. מוסיף label כמו user_id — הזמנת עכשיו מיליון מדפסות."
  },
  sections: [
    {
      h: { en: "What is so special about metrics?", he: "מה כל כך מיוחד ב-metrics?" },
      body: {
        en: `<p>Let's start with a single point. Every point is <strong>series identity + timestamp + value</strong>, and the identity is a metric name plus a set of labels (tags). Here is one in Prometheus notation:</p>
<pre>http_requests_total{service="checkout", method="POST", status="500", pod="checkout-7d9f-abc12"}  @1763130000  =&gt; 48213</pre>
<p>A <strong>series</strong> is one unique combination of name and labels. Change <code>pod</code> to another Pod, and you have a different series.</p>
<p>This data is used in an unusual way. There are millions of tiny writes per second, almost all of them for "now", and nobody updates them afterwards. Reads ask for a range (<code>last 6h</code>) and aggregate it (<code>rate</code>, <code>avg by service</code>). Old data is reduced to a lower resolution (downsampled), and later deleted.</p>
<p>A general-purpose row store fights this at every step. A row per sample costs ~50-100 bytes with its tuple header and index entries, against ~1.3 bytes in a TSDB. The B-tree index grows forever. A <code>DELETE</code> of old data leaves bloat and work for VACUUM. And there's no native <code>rate()</code> that understands a counter that was reset. At 1M samples/s, you'd be adding 86 billion rows per day. Side by side:</p>

<table><tr><th></th><th>OLTP DB</th><th>TSDB</th></tr>
<tr><td>Writes</td><td>random, updates</td><td>append-only, "now"</td></tr>
<tr><td>Storage/sample</td><td>~50-100 B</td><td>~1-2 B</td></tr>
<tr><td>Retention</td><td>DELETE (bloat)</td><td>drop whole block/chunk (free)</td></tr>
<tr><td>Query</td><td>point lookups, joins</td><td>range scans + aggregation</td></tr></table>
<p>How can a timestamp and a value, 16 bytes together, take less than two? Let's open Prometheus.</p>`,
        he: `<p>נתחיל מנקודה אחת. כל נקודה היא <strong>זהות series + timestamp + value</strong>, והזהות היא שם של metric ועוד קבוצה של labels (tags). כך היא נראית בכתיב של Prometheus:</p>
<pre>http_requests_total{service="checkout", method="POST", status="500", pod="checkout-7d9f-abc12"}  @1763130000  =&gt; 48213</pre>
<p><strong>Series</strong> הוא צירוף ייחודי אחד של שם ו-labels. החלף את <code>pod</code> ל-Pod אחר, וקיבלת series אחר.</p>
<p>גם השימוש ב-data כזה מיוחד. יש מיליוני כתיבות קטנטנות בשנייה, כמעט כולן ל"עכשיו", ואף אחד לא מעדכן אותן אחר כך. הקריאות מבקשות טווח (<code>last 6h</code>) ועושות עליו אגרגציה (<code>rate</code>, <code>avg by service</code>). data ישן עובר לרזולוציה נמוכה יותר (downsampling), ובהמשך נמחק.</p>
<p>Row store כללי נלחם בזה בכל צעד. שורה לכל sample עולה בערך 50-100 bytes יחד עם ה-tuple header וה-index entries, מול בערך 1.3 bytes ב-TSDB. ה-B-tree index גדל לנצח. <code>DELETE</code> של data ישן משאיר bloat ועבודה ל-VACUUM. ואין <code>rate()</code> מובנה שמבין שה-counter התאפס. ב-1M samples לשנייה היית מוסיף 86 מיליארד שורות ביום. זה מול זה:</p>

<table><tr><th></th><th>OLTP DB</th><th>TSDB</th></tr>
<tr><td>כתיבות</td><td>אקראיות, updates</td><td>append-only, "עכשיו"</td></tr>
<tr><td>Storage ל-sample</td><td>בערך 50-100 B</td><td>בערך 1-2 B</td></tr>
<tr><td>Retention</td><td>DELETE (bloat)</td><td>זורקים block/chunk שלם (בחינם)</td></tr>
<tr><td>Query</td><td>point lookups, joins</td><td>range scans + אגרגציה</td></tr></table>
<p>איך timestamp וערך, 16 bytes ביחד, תופסים פחות משניים? נפתח את Prometheus ונראה.</p>`
      }
    },
    {
      h: { en: "Inside Prometheus: how 16 bytes become 1.3", he: "בתוך Prometheus: איך 16 bytes הופכים ל-1.3" },
      body: {
        en: `<p>Follow one sample on its way in. First it's appended to the <strong>WAL</strong>, the <code>wal/</code> directory, in segments of 128 MB, so a crash loses nothing. After a restart Prometheus replays the WAL, and that's why a big Prometheus takes minutes to become ready.</p>
<p>At the same time the sample enters the <strong>head block</strong>, which keeps the last ~2-3 hours in memory. Each active series has its own chunk there. A chunk holds up to 120 samples (30 min at a 15s scrape), and then it's cut and memory-mapped to disk (<code>chunks_head/</code>).</p>
<p>Every 2h the head is compacted into a <strong>persistent block</strong>: a directory that never changes again. It holds <code>chunks/</code>, a <code>meta.json</code> and an <code>index</code>, which maps each label to the list of series IDs that have it (an inverted index, with posting lists).</p>
<p>In the background, <strong>compaction</strong> merges the 2h blocks into larger ones, up to 10% of the retention and at most 31 days. Retention is cheap too: old data is deleted as whole block directories, which is O(1) and leaves no bloat.</p>
<p>The small size comes from <strong>Gorilla compression</strong>, published by Facebook in 2015. It relies on neighbouring samples being alike:</p>
<ul><li><strong>Timestamps</strong> are stored as <em>delta-of-delta</em>. With a steady 15s scrape, the gap is always the same, so the difference between gaps is 0, and it's encoded in 1 bit.</li>
<li><strong>Values</strong> are XORed with the previous value. A gauge that changes slowly shares most of its bits with the last one, so only the few meaningful bits are written.</li></ul>
<p>The result is <strong>~1.3 bytes per sample</strong> instead of 16. With that number you can estimate the disk of a real server from the metrics that Prometheus reports about itself:</p>
<pre>prometheus_tsdb_head_series          1,840,221     # active series (THE number to watch)
prometheus_tsdb_head_samples_appended_total  rate =&gt; 122k/s
prometheus_tsdb_compactions_failed_total     0

disk ≈ retention_s × samples/s × 1.3 B
     = 15d (1,296,000 s) × 122,000 × 1.3 ≈ 205 GB</pre>
<p>Fifteen days of 122k samples a second fit in about 205 GB, which is an ordinary disk.</p>
<blockquote>💡 Real world: memory, not disk, is what tips Prometheus over. Budget roughly 3-4 KB of RAM per active head series (plus query overhead): 2M series ≈ 8 GB just for the head. That is why a cardinality spike shows up as OOMKilled Prometheus pods.</blockquote>
<p>So one server handles a lot. But it's still one server, and it remembers about two weeks.</p>`,
        he: `<p>נלווה sample אחד בדרך פנימה. קודם כול הוא נכתב בסוף ה-<strong>WAL</strong>, תיקיית <code>wal/</code>, ב-segments של 128 MB, ולכן crash לא מאבד כלום. אחרי restart מריצים את ה-WAL מחדש, ובגלל זה עוברות דקות עד ש-Prometheus גדול נהיה ready.</p>
<p>במקביל ה-sample נכנס ל-<strong>head block</strong>, ששומר בזיכרון את השעתיים-שלוש האחרונות. לכל series פעיל יש שם chunk משלו. chunk מחזיק עד 120 samples (30 דקות ב-scrape של 15s), ואז הוא נחתך וממופה לדיסק (<code>chunks_head/</code>).</p>
<p>כל שעתיים ה-head עובר compaction ל-<strong>block קבוע</strong>: תיקייה שלא תשתנה יותר. יש בה <code>chunks/</code>, קובץ <code>meta.json</code> ו-<code>index</code>, שממפה כל label לרשימה של ה-series IDs שיש להם אותו (inverted index עם posting lists).</p>
<p>ברקע, ה-<strong>compaction</strong> ממזג את הבלוקים של 2h לבלוקים גדולים יותר, עד 10% מה-retention ולכל היותר 31 יום. גם ה-retention זול: data ישן נמחק כתיקיות block שלמות, ב-O(1) ובלי bloat.</p>
<p>הגודל הקטן מגיע מ<strong>דחיסת Gorilla</strong>, שפורסמה ב-Facebook בשנת 2015. היא מסתמכת על כך ש-samples שכנים דומים זה לזה:</p>
<ul><li><strong>Timestamps</strong> נשמרים כ-<em>delta-of-delta</em>. ב-scrape קבוע של 15s המרווח תמיד זהה, אז ההפרש בין המרווחים הוא 0, והוא מקודד בביט אחד.</li>
<li><strong>ערכים</strong> עוברים XOR עם הערך הקודם. gauge שמשתנה לאט חולק עם הקודם את רוב הביטים, ולכן נכתבים רק המעטים שהשתנו.</li></ul>
<p>התוצאה היא <strong>בערך 1.3 bytes ל-sample</strong> במקום 16. עם המספר הזה אפשר להעריך כמה דיסק צריך שרת אמיתי, לפי ה-metrics ש-Prometheus מדווח על עצמו:</p>
<pre>prometheus_tsdb_head_series          1,840,221     # active series (THE number to watch)
prometheus_tsdb_head_samples_appended_total  rate =&gt; 122k/s
prometheus_tsdb_compactions_failed_total     0

disk ≈ retention_s × samples/s × 1.3 B
     = 15d (1,296,000 s) × 122,000 × 1.3 ≈ 205 GB</pre>
<p>חמישה-עשר ימים של 122k samples בשנייה נכנסים בערך ב-205 GB, כלומר בדיסק רגיל לגמרי.</p>
<blockquote>💡 מהשטח: הזיכרון, לא הדיסק, הוא מה שמפיל את Prometheus. תתקצב בערך 3-4 KB של RAM לכל series פעיל ב-head (ועוד overhead של queries): 2M series ≈ 8 GB רק ל-head. בגלל זה קפיצת cardinality נראית כמו Pods של Prometheus ב-OOMKilled.</blockquote>
<p>אז שרת אחד מספיק להרבה. אבל הוא עדיין שרת אחד, והוא זוכר בערך שבועיים.</p>`
      }
    },
    {
      h: { en: "Beyond one Prometheus: other databases and long-term storage", he: "מעבר ל-Prometheus אחד: databases אחרים ואחסון לטווח ארוך" },
      body: {
        en: `<p>Prometheus pulls metrics from your services. Two other databases you'll meet are built for different needs.</p>
<p><strong>InfluxDB</strong> is push-based: clients send it points in its own line protocol, with the measurement and tags first, then the fields, then the time in nanoseconds:</p>
<pre>cpu,host=web1,region=eu-west-1 usage_user=12.5,usage_system=3.1 1763130000000000000</pre>
<p>Versions 1.x/2.x use the TSM engine, which resembles an LSM tree. Its series index lives in memory and suffers at high cardinality. InfluxDB 3 was rewritten on Apache Arrow + DataFusion + Parquet in object storage, and aims at high cardinality and SQL.</p>
<p><strong>TimescaleDB</strong> is a Postgres extension, so you keep SQL, joins with your business tables, and the Postgres tools. A <strong>hypertable</strong> looks like one table, but it's partitioned automatically into <strong>chunks</strong> by time. Notice how everything that the team from the opening did by hand becomes a policy:</p>
<pre>CREATE TABLE metrics (time timestamptz NOT NULL, device_id int, temp double precision);
SELECT create_hypertable('metrics', by_range('time', INTERVAL '1 day'));

CREATE MATERIALIZED VIEW metrics_1h WITH (timescaledb.continuous) AS
  SELECT time_bucket('1 hour', time) AS bucket, device_id, avg(temp), max(temp)
  FROM metrics GROUP BY bucket, device_id;

SELECT add_continuous_aggregate_policy('metrics_1h',
  start_offset =&gt; INTERVAL '3 hours', end_offset =&gt; INTERVAL '1 hour',
  schedule_interval =&gt; INTERVAL '30 minutes');
ALTER TABLE metrics SET (timescaledb.compress, timescaledb.compress_segmentby = 'device_id');
SELECT add_compression_policy('metrics', INTERVAL '7 days');
SELECT add_retention_policy('metrics', INTERVAL '90 days');   -- drops chunks</pre>
<p>The <strong>continuous aggregate</strong> is a materialized view of hourly averages that's refreshed incrementally, here every 30 minutes. The last two lines turn chunks older than 7 days into compressed columnar storage (often 90%+ smaller), and drop whole chunks after 90 days.</p>
<p>And <strong>Prometheus</strong>? A single one is a node with a local disk and ~15 days of retention. For a year of metrics across 20 clusters, you add a layer on top of it:</p>
<ul><li><strong>Thanos</strong>: a sidecar uploads each 2h block to S3/GCS. The Store Gateway serves the old blocks, the Querier fans out to all the sources and removes the duplicates of HA pairs, and the Compactor downsamples (5m resolution after 40h, 1h after 10d).</li>
<li><strong>Grafana Mimir</strong>, the successor of Cortex: Prometheus sends the data with <code>remote_write</code> to a horizontally sharded cluster backed by object storage. It's multi-tenant and built for 100M+ series.</li>
<li><strong>VictoriaMetrics</strong>: a single binary or a cluster, very economical with RAM and disk. Its MetricsQL is compatible with PromQL, and it's a popular, cheaper drop-in replacement.</li></ul>
<p>Thanos keeps old data at a lower resolution, and something is lost on the way. What exactly?</p>`,
        he: `<p>Prometheus מושך metrics מהשירותים שלך. שני databases נוספים שתפגוש נבנו לצרכים אחרים.</p>
<p><strong>InfluxDB</strong> עובד ב-push: ה-clients שולחים אליו נקודות ב-line protocol משלו. קודם ה-measurement וה-tags, אחריהם ה-fields, ובסוף הזמן בננו-שניות:</p>
<pre>cpu,host=web1,region=eu-west-1 usage_user=12.5,usage_system=3.1 1763130000000000000</pre>
<p>גרסאות 1.x/2.x משתמשות במנוע TSM, שדומה ל-LSM tree. ה-series index שלו יושב בזיכרון וסובל ב-cardinality גבוה. InfluxDB 3 נכתב מחדש על Apache Arrow + DataFusion + Parquet ב-object storage, ומכוון ל-cardinality גבוה ול-SQL.</p>
<p><strong>TimescaleDB</strong> הוא extension של Postgres, ולכן נשארים לך SQL, joins עם הטבלאות העסקיות וכל הכלים של Postgres. <strong>Hypertable</strong> נראית כמו טבלה אחת, אבל היא מחולקת אוטומטית ל-<strong>chunks</strong> לפי זמן. שים לב איך כל מה שהצוות מההתחלה עשה ידנית הופך ל-policy:</p>
<pre>CREATE TABLE metrics (time timestamptz NOT NULL, device_id int, temp double precision);
SELECT create_hypertable('metrics', by_range('time', INTERVAL '1 day'));

CREATE MATERIALIZED VIEW metrics_1h WITH (timescaledb.continuous) AS
  SELECT time_bucket('1 hour', time) AS bucket, device_id, avg(temp), max(temp)
  FROM metrics GROUP BY bucket, device_id;

SELECT add_continuous_aggregate_policy('metrics_1h',
  start_offset =&gt; INTERVAL '3 hours', end_offset =&gt; INTERVAL '1 hour',
  schedule_interval =&gt; INTERVAL '30 minutes');
ALTER TABLE metrics SET (timescaledb.compress, timescaledb.compress_segmentby = 'device_id');
SELECT add_compression_policy('metrics', INTERVAL '7 days');
SELECT add_retention_policy('metrics', INTERVAL '90 days');   -- drops chunks</pre>
<p>ה-<strong>continuous aggregate</strong> הוא materialized view של ממוצעים שעתיים שמתרענן באופן incremental, כאן כל 30 דקות. שתי השורות האחרונות הופכות chunks בני יותר מ-7 ימים ל-storage עמודתי ודחוס (לרוב קטן ביותר מ-90%), וזורקות chunks שלמים אחרי 90 יום.</p>
<p>ומה עם <strong>Prometheus</strong>? Prometheus בודד הוא node עם דיסק מקומי ובערך 15 יום של retention. בשביל שנה של metrics מ-20 clusters מוסיפים מעליו שכבה:</p>
<ul><li><strong>Thanos</strong>: sidecar מעלה כל block של 2h ל-S3/GCS. ה-Store Gateway מגיש את הבלוקים הישנים, ה-Querier פונה לכל המקורות ומסיר כפילויות של זוגות HA, וה-Compactor עושה downsampling (רזולוציה של 5m אחרי 40h, ושל שעה אחרי 10 ימים).</li>
<li><strong>Grafana Mimir</strong>, היורש של Cortex: Prometheus שולח את ה-data עם <code>remote_write</code> ל-cluster שמחולק אופקית ונשען על object storage. הוא multi-tenant ובנוי ל-100M+ series.</li>
<li><strong>VictoriaMetrics</strong>: בינארי בודד או cluster, חסכוני מאוד ב-RAM ובדיסק. ה-MetricsQL שלו תואם ל-PromQL, והוא תחליף פופולרי וזול יותר.</li></ul>
<p>Thanos שומר data ישן ברזולוציה נמוכה יותר, ומשהו הולך לאיבוד בדרך. מה בדיוק?</p>`
      }
    },
    {
      h: { en: "Old data can be blurry", he: "data ישן יכול להיות מטושטש" },
      body: {
        en: `<p>Nobody needs a 15-second resolution from 11 months ago. So a typical policy keeps fewer points as the data gets older:</p>
<table><tr><th>Age</th><th>Resolution</th><th>Where</th></tr>
<tr><td>0-15 days</td><td>raw (15s)</td><td>Prometheus local / hot</td></tr>
<tr><td>15-90 days</td><td>5 min</td><td>object storage</td></tr>
<tr><td>90 days - 2 years</td><td>1 hour</td><td>object storage</td></tr></table>
<p>Downsampling doesn't simply throw points away. It keeps <em>aggregates</em> for each bucket. Thanos, for example, stores count, sum, min, max and counter for every 5m/1h window, so <code>avg</code>, <code>max</code> and <code>rate</code> still work.</p>
<p>What you do lose is the shape inside the bucket. A 20-second latency spike disappears inside a 1h average. That's fine for planning capacity, and wrong for alerting, so alerts should always read recent raw data.</p>
<p>The same idea helps with recent data, when a dashboard repeats a heavy calculation:</p>
<blockquote>⚠️ Production tip: recording rules are cheap downsampling you control. Precompute <code>job:http_requests:rate5m</code> instead of making every dashboard aggregate 400k raw series on load — dashboards go from 12s to 200ms.</blockquote>
<p>The number of samples, then, is the easy part. What really brings a TSDB down is the number of series.</p>`,
        he: `<p>אף אחד לא צריך רזולוציה של 15 שניות מלפני 11 חודשים. לכן מדיניות טיפוסית שומרת פחות נקודות ככל שה-data מתיישן:</p>
<table><tr><th>גיל</th><th>רזולוציה</th><th>איפה</th></tr>
<tr><td>0-15 ימים</td><td>raw (15s)</td><td>Prometheus מקומי / hot</td></tr>
<tr><td>15-90 ימים</td><td>5 דקות</td><td>object storage</td></tr>
<tr><td>90 ימים עד שנתיים</td><td>שעה</td><td>object storage</td></tr></table>
<p>Downsampling לא סתם זורק נקודות. הוא שומר <em>אגרגטים</em> לכל bucket. Thanos, למשל, שומר count, sum, min, max ו-counter לכל חלון של 5m/1h, ולכן <code>avg</code>, <code>max</code> ו-<code>rate</code> ממשיכים לעבוד.</p>
<p>מה שכן הולך לאיבוד הוא הצורה בתוך ה-bucket. קפיצת latency של 20 שניות נעלמת בתוך ממוצע של שעה. לתכנון capacity זה בסדר, אבל ל-alerting זה לא מתאים, ולכן alerts צריכים תמיד לקרוא data גולמי ועדכני.</p>
<p>אותו רעיון עוזר גם ב-data טרי, כש-dashboard חוזר שוב ושוב על אותו חישוב כבד:</p>
<blockquote>⚠️ טיפ לפרודקשן: recording rules הם downsampling זול שאתה שולט בו. תחשב מראש <code>job:http_requests:rate5m</code> במקום שכל dashboard יאגרג 400k series גולמיים בטעינה — dashboards יורדים מ-12 שניות ל-200ms.</blockquote>
<p>כמות ה-samples, אם כן, היא החלק הקל. מה שבאמת מפיל TSDB הוא מספר ה-series.</p>`
      }
    },
    {
      h: { en: "One label too many: the cardinality math", he: "label אחד יותר מדי: המתמטיקה של cardinality" },
      body: {
        en: `<p>Remember that every unique combination of labels is a series, with its own chunk in memory. So the number of series is the <strong>product</strong> of the label value counts, not their sum. Try to guess the total for this ordinary histogram before you read the last lines:</p>
<pre>http_request_duration_seconds_bucket
  service   20
  endpoint  50
  method     4
  status     8
  pod       30   (per service)
  le        12   (histogram buckets)

20 × 50 × 4 × 8 × 30 × 12 = 11,520,000 series   (already too many!)

add user_id (50,000 active users)  ×50,000  = 576 billion  → dead</pre>
<p>Six reasonable labels are already too many, and with <code>user_id</code> the number stops making sense.</p>
<p>The usual culprits are values that never repeat or keep changing: <code>user_id</code>, <code>request_id</code>, raw URL paths (<code>/orders/98123</code> instead of <code>/orders/:id</code>) and the text of error messages. Pod names join the list under fast autoscaling or a CrashLoop. Each new Pod creates new series, and the old ones stay in memory until the head is compacted.</p>
<p>When memory jumps, two queries find the label to blame. The first ranks metrics by number of series, and the second counts the values of one label on one metric:</p>
<pre># top 10 metrics by series count
topk(10, count by (__name__) ({__name__=~".+"}))

# which label is exploding on one metric
count(count by (path) (http_requests_total))</pre>
<p>Once you've found it, drop or relabel it at scrape time (<code>metric_relabel_configs</code> with <code>action: labeldrop</code>), and then normalize the paths in the instrumentation itself. Set a <code>sample_limit</code> on every scrape job, so one bad deploy can't take Prometheus down. Details with high cardinality belong in <strong>logs/traces</strong>, and exemplars can link a metric to them.</p>
<p>Which database to choose depends mostly on the source of the data:</p>
<ul><li>Infrastructure and k8s metrics → Prometheus + (Thanos | Mimir | VictoriaMetrics).</li>
<li>IoT or business time series that must join relational data → TimescaleDB.</li>
<li>Sensors and events in push, with SQL → InfluxDB 3 or ClickHouse.</li>
<li>You'd rather not run it yourself → Amazon Managed Prometheus, Grafana Cloud, Azure Monitor managed Prometheus.</li></ul>
<p>Back to the team with the four-column table. They can stay on Postgres and move to a hypertable, or leave the metrics to Prometheus. Either way, the slow <code>DELETE</code> becomes the dropping of a whole block or chunk. What no product will do for them is choose the labels.</p>
<p>Remember: samples are cheap, series are expensive, and labels multiply. Next, write metrics and queries of your own in <a href="#/lesson/obs-metrics">metrics</a>, or see why append-only writes are so fast in <a href="#/lesson/db-storage-engines">storage engines</a>.</p>`,
        he: `<p>זכור שכל צירוף ייחודי של labels הוא series, עם chunk משלו בזיכרון. לכן מספר ה-series הוא <strong>המכפלה</strong> של מספר הערכים בכל label, ולא הסכום. נסה לנחש מה יוצא ל-histogram הרגיל הזה לפני שאתה קורא את השורות האחרונות:</p>
<pre>http_request_duration_seconds_bucket
  service   20
  endpoint  50
  method     4
  status     8
  pod       30   (per service)
  le        12   (histogram buckets)

20 × 50 × 4 × 8 × 30 × 12 = 11,520,000 series   (already too many!)

add user_id (50,000 active users)  ×50,000  = 576 billion  → dead</pre>
<p>שישה labels סבירים הם כבר יותר מדי, ועם <code>user_id</code> המספר מפסיק להיות הגיוני.</p>
<p>האשמים הקבועים הם ערכים שלא חוזרים על עצמם או שמשתנים כל הזמן: <code>user_id</code>, <code>request_id</code>, נתיבי URL גולמיים (<code>/orders/98123</code> במקום <code>/orders/:id</code>) וטקסט של הודעות שגיאה. גם שמות של Pods מצטרפים לרשימה כשיש autoscaling מהיר או CrashLoop. כל Pod חדש יוצר series חדשים, והישנים נשארים בזיכרון עד ה-compaction של ה-head.</p>
<p>כשהזיכרון קופץ, שני queries מוצאים את ה-label האשם. הראשון מדרג metrics לפי מספר ה-series, והשני סופר את הערכים של label אחד ב-metric אחד:</p>
<pre># top 10 metrics by series count
topk(10, count by (__name__) ({__name__=~".+"}))

# which label is exploding on one metric
count(count by (path) (http_requests_total))</pre>
<p>אחרי שמצאת, זרוק את ה-label או עשה לו relabel כבר ב-scrape (<code>metric_relabel_configs</code> עם <code>action: labeldrop</code>), ובהמשך נרמל את הנתיבים ב-instrumentation עצמו. הגדר <code>sample_limit</code> לכל scrape job, כדי ש-deploy רע אחד לא יפיל את Prometheus. פרטים עם cardinality גבוה שייכים ל-<strong>logs/traces</strong>, ו-exemplars יכולים לקשר אליהם מתוך ה-metric.</p>
<p>הבחירה ב-database תלויה בעיקר במקור של ה-data:</p>
<ul><li>metrics של תשתית ושל k8s ← Prometheus + (Thanos | Mimir | VictoriaMetrics).</li>
<li>IoT או סדרות זמן עסקיות שצריכות join עם data רלציוני ← TimescaleDB.</li>
<li>חיישנים ואירועים ב-push, עם SQL ← InfluxDB 3 או ClickHouse.</li>
<li>אתה מעדיף לא להריץ את זה בעצמך ← Amazon Managed Prometheus, Grafana Cloud, Azure Monitor managed Prometheus.</li></ul>
<p>נחזור לצוות עם הטבלה של ארבע העמודות. הוא יכול להישאר ב-Postgres ולעבור ל-hypertable, או להעביר את ה-metrics ל-Prometheus. בשני המקרים ה-<code>DELETE</code> האיטי הופך לזריקה של block או chunk שלם. מה ששום מוצר לא יעשה בשבילו הוא לבחור את ה-labels.</p>
<p>זכור: samples הם זולים, series הם יקרים, ו-labels מכפילים. כדי לכתוב metrics ו-queries משלך, המשך לשיעור על <a href="#/lesson/obs-metrics">metrics</a>. כדי להבין מה זה LSM tree ולמה כתיבות append-only כל כך מהירות, עבור ל-<a href="#/lesson/db-storage-engines">storage engines</a>.</p>`
      }
    }
  ],
  diagram: `scrape / remote_write
        |
        v
  +-------------- Prometheus TSDB ---------------+
  |  WAL (128MB segments)  <- every sample first |
  |  HEAD (memory, ~2-3h) chunks of 120 samples  |
  |        | every 2h                            |
  |        v                                     |
  |  [block 2h][block 2h][block 2h] -> compaction|
  |  [ block 6h/18h/... up to 10% retention ]    |
  +-------------------|--------------------------+
                      | sidecar upload / remote_write
                      v
     S3 / GCS  (Thanos / Mimir / VictoriaMetrics)
     raw 15s -> 5m (after 40h) -> 1h (after 10d)

  series = 20 svc x 50 endpoint x 4 method x 8 status x 30 pod x 12 le = 11.5M`,
  handsOn: [
    { cmd: "curl -s localhost:9090/api/v1/status/tsdb | jq '.data.headStats, .data.seriesCountByMetricName[:5]'", what: { en: "Prometheus built-in cardinality report: head series count and the top metrics by series.", he: "דוח cardinality מובנה של Prometheus: מספר ה-series ב-head וה-metrics עם הכי הרבה series." } },
    { cmd: "promtool tsdb analyze /prometheus", what: { en: "Offline analysis of a TSDB directory: highest-cardinality labels, label pairs and churn.", he: "ניתוח offline של תיקיית TSDB: ה-labels עם ה-cardinality הכי גבוה, זוגות labels ו-churn." } },
    { cmd: "ls -lh /prometheus/ /prometheus/wal | head -30", what: { en: "See the real layout: ULID-named 2h block directories, chunks_head and WAL segments.", he: "תראה את המבנה האמיתי: תיקיות block של 2h עם שמות ULID, chunks_head ו-segments של ה-WAL." } },
    { cmd: "psql -c \"SELECT hypertable_name, chunk_name, range_start, is_compressed FROM timescaledb_information.chunks ORDER BY range_start DESC LIMIT 5;\"", what: { en: "TimescaleDB: list the newest chunks of your hypertables and whether they are compressed.", he: "TimescaleDB: מציג את ה-chunks החדשים ב-hypertables ואם הם דחוסים." } }
  ],
  mnemonic: {
    en: "\"Labels multiply, they don't add.\" Every label you add is a multiplication sign in front of your RAM bill. IDs go in logs, categories go in labels.",
    he: "\"Labels מכפילים, לא מחברים.\" כל label שאתה מוסיף הוא סימן כפל לפני חשבון ה-RAM שלך. מזהים הולכים ל-logs, קטגוריות הולכות ל-labels."
  },
  pitfalls: [
    { en: "Putting user_id, request_id or raw URL paths into labels — series count explodes and Prometheus OOMs within hours of the deploy.", he: "לשים user_id, request_id או נתיבי URL גולמיים ב-labels — מספר ה-series מתפוצץ ו-Prometheus נופל ל-OOM תוך שעות מה-deploy." },
    { en: "Treating one Prometheus as long-term storage by setting retention to 1 year on a local disk — one node, no HA, restarts replaying a huge WAL and queries over months that time out.", he: "להשתמש ב-Prometheus בודד כ-long-term storage עם retention של שנה על דיסק מקומי — node אחד, בלי HA, restarts שמריצים WAL ענק ו-queries על חודשים שנגמרים ב-timeout." },
    { en: "Alerting on downsampled data — a 1h average hides the 3-minute outage your SLO actually cares about. Alert on raw recent data.", he: "לעשות alerting על data אחרי downsampling — ממוצע של שעה מסתיר את ה-outage של 3 דקות שה-SLO באמת אכפת לו ממנו. Alerts רק על data גולמי ועדכני." },
    { en: "Storing metrics in a plain Postgres table with DELETE-based retention — constant bloat, autovacuum storms and a B-tree that never shrinks. Use partitions/hypertables and drop chunks.", he: "לשמור metrics בטבלת Postgres רגילה עם retention מבוסס DELETE — bloat קבוע, סערות autovacuum ו-B-tree שאף פעם לא קטן. תשתמש ב-partitions/hypertables ותזרוק chunks." }
  ],
  interview: [
    {
      q: { en: "Prometheus memory went from 6 GB to 28 GB after yesterday's deploy and it keeps getting OOMKilled. What do you do?", he: "הזיכרון של Prometheus עלה מ-6 GB ל-28 GB אחרי ה-deploy של אתמול והוא נופל ל-OOMKilled שוב ושוב. מה אתה עושה?" },
      a: {
        en: "It's cardinality until proven otherwise. Check prometheus_tsdb_head_series and /api/v1/status/tsdb (or promtool tsdb analyze on the data dir if it won't start) to find the metric and label that exploded — typically a new label like path or user_id. Immediate mitigation: metric_relabel_configs to drop the label or the metric for that job, plus sample_limit so it can't recur; temporarily raise memory so the WAL replay completes. Long term: fix the instrumentation (route templates, not raw paths), add a cardinality alert, and review new metrics in code review.",
        he: "זה cardinality עד שיוכח אחרת. בודקים prometheus_tsdb_head_series ו-/api/v1/status/tsdb (או promtool tsdb analyze על תיקיית ה-data אם הוא לא עולה) כדי למצוא איזה metric ו-label התפוצצו — בדרך כלל label חדש כמו path או user_id. מיטיגציה מיידית: metric_relabel_configs שזורק את ה-label או את ה-metric ל-job הזה, ועוד sample_limit כדי שזה לא יחזור; מעלים זיכרון זמנית כדי שה-replay של ה-WAL יסתיים. לטווח ארוך: מתקנים את ה-instrumentation (route templates, לא נתיבים גולמיים), מוסיפים alert על cardinality, ובודקים metrics חדשים ב-code review."
      }
    },
    {
      q: { en: "Why is a TSDB so much smaller on disk than storing the same samples in MySQL?", he: "למה TSDB קטן כל כך על הדיסק לעומת שמירת אותם samples ב-MySQL?" },
      a: {
        en: "Because it stores per-series columns of (timestamp, value) instead of rows. Series labels are stored once in an index, not per sample. Timestamps use delta-of-delta (regular scrapes compress to ~1 bit) and values use XOR encoding (Gorilla), giving ~1.3 bytes per sample vs ~50-100 bytes per row with tuple headers and secondary index entries. Retention is dropping whole files, so there is no fragmentation.",
        he: "כי הוא שומר עמודות של (timestamp, value) לכל series במקום שורות. ה-labels של ה-series נשמרים פעם אחת ב-index, לא בכל sample. Timestamps נשמרים ב-delta-of-delta (scrape קבוע נדחס לבערך ביט אחד) והערכים ב-XOR encoding (Gorilla), וזה נותן בערך 1.3 bytes ל-sample מול 50-100 bytes לשורה עם tuple headers ו-secondary index entries. ו-retention זה לזרוק קבצים שלמים, אז אין פרגמנטציה."
      }
    }
  ],
  quiz: [
    {
      q: { en: "A histogram metric has labels service(10), endpoint(40), status(5) and 10 buckets (le). How many series?", he: "ל-histogram יש labels של service(10), endpoint(40), status(5) ו-10 buckets (le). כמה series יש?" },
      options: [
        { en: "65", he: "65" },
        { en: "2,000", he: "2,000" },
        { en: "20,000", he: "20,000" },
        { en: "4,000,000", he: "4,000,000" }
      ],
      answer: 2,
      explain: { en: "Series multiply: 10 × 40 × 5 × 10 = 20,000 (and real histograms add _sum and _count series on top).", he: "Series מוכפלים: 10 × 40 × 5 × 10 = 20,000 (ובפועל histogram מוסיף גם series של _sum ו-_count)." }
    },
    {
      q: { en: "Why does deleting data past retention cost almost nothing in Prometheus or TimescaleDB?", he: "למה מחיקת data אחרי ה-retention כמעט לא עולה כלום ב-Prometheus או ב-TimescaleDB?" },
      options: [
        { en: "They run DELETE in a background thread", he: "הם מריצים DELETE ב-thread ברקע" },
        { en: "Data is partitioned by time, so whole blocks/chunks are dropped as files", he: "ה-data מחולק לפי זמן, אז זורקים blocks/chunks שלמים כקבצים" },
        { en: "Old data is compressed to zero bytes", he: "data ישן נדחס לאפס bytes" },
        { en: "They never delete data", he: "הם אף פעם לא מוחקים data" }
      ],
      answer: 1,
      explain: { en: "Time partitioning (2h blocks, hypertable chunks) turns retention into dropping a directory or a table — no row-by-row deletes, no bloat, no vacuum.", he: "חלוקה לפי זמן (בלוקים של 2h, chunks של hypertable) הופכת retention לזריקת תיקייה או טבלה — בלי מחיקה שורה-שורה, בלי bloat, בלי vacuum." }
    },
    {
      q: { en: "What does Gorilla compression exploit to store timestamps in about 1 bit?", he: "על מה דחיסת Gorilla מסתמכת כדי לשמור timestamps בבערך ביט אחד?" },
      options: [
        { en: "Timestamps are rounded to the nearest hour", he: "Timestamps מעוגלים לשעה הקרובה" },
        { en: "Regular scrape intervals make the delta-of-delta zero", he: "Scrape במרווחים קבועים הופך את ה-delta-of-delta לאפס" },
        { en: "Timestamps are not stored at all", he: "Timestamps לא נשמרים בכלל" },
        { en: "It uses gzip on every sample", he: "הוא עושה gzip לכל sample" }
      ],
      answer: 1,
      explain: { en: "With a steady 15s interval, deltas are all 15 and the delta-of-delta is 0, encoded as a single '0' bit. Values use XOR with the previous value.", he: "במרווח קבוע של 15s כל ה-deltas הם 15 וה-delta-of-delta הוא 0, שמקודד כביט '0' אחד. הערכים עוברים XOR עם הערך הקודם." }
    },
    {
      q: { en: "You need 2 years of metrics from 15 Kubernetes clusters with global queries. Best fit?", he: "צריך שנתיים של metrics מ-15 clusters של Kubernetes עם queries גלובליים. מה הכי מתאים?" },
      options: [
        { en: "One Prometheus per cluster with retention=730d", he: "Prometheus אחד לכל cluster עם retention=730d" },
        { en: "Prometheus + Thanos/Mimir/VictoriaMetrics on object storage with downsampling", he: "Prometheus + Thanos/Mimir/VictoriaMetrics על object storage עם downsampling" },
        { en: "A Postgres table per cluster", he: "טבלת Postgres לכל cluster" },
        { en: "Elasticsearch with one index per metric", he: "Elasticsearch עם index לכל metric" }
      ],
      answer: 1,
      explain: { en: "Long-term, global, HA metrics is exactly what Thanos/Mimir/VictoriaMetrics add: cheap object storage, downsampling, a global query layer and dedup.", he: "Metrics לטווח ארוך, גלובליים ועם HA זה בדיוק מה ש-Thanos/Mimir/VictoriaMetrics מוסיפים: object storage זול, downsampling, שכבת query גלובלית ו-dedup." }
    }
  ],
  related: ["obs-metrics", "db-sql-vs-nosql", "obs-dashboards", "db-storage-engines"]
});

// ---------------------------------------------------------------------------
// 2. Restore runbook
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-restore-runbook",
  track: "data",
  order: 35,
  icon: "🛟",
  level: 3,
  minutes: 17,
  title: { en: "Restoring from Backup: the Runbook", he: "שחזור מ-Backup: ה-Runbook" },
  tldr: {
    en: "Restore side-by-side into a NEW target, never over prod; replay logs to a precise, timezone-explicit point; verify with counts, checksums and a smoke test; then cut over (swap endpoint or merge rows back) — and write down how long it really took.",
    he: "משחזרים side-by-side ל-target חדש, אף פעם לא על פרודקשן; מריצים logs לנקודה מדויקת עם timezone מפורש; מאמתים עם ספירות, checksums ו-smoke test; ואז עושים cutover (מחליפים endpoint או ממזגים שורות חזרה) — ורושמים כמה זמן זה באמת לקח."
  },
  intro: {
    en: `<p>At 12:32 a cleanup job deleted the wrong rows from <code>orders</code>. Support is already getting calls. There's a backup from two in the morning, the logs since then are archived, and someone in the channel writes: "so let's just restore it".</p>
<p>That sentence hides a dozen decisions. Restore where? To which second? What about the orders that customers have placed since 12:32? A hurried answer to any of them can turn an hour of trouble into permanent data loss.</p>
<p>This lesson is the runbook for that moment. By the end, you'll be able to restore Postgres, MySQL, a managed database, S3 objects or a Kubernetes namespace next to production, prove that the result is right, and bring the data back without losing what was written since.</p>`,
    he: `<p>ב-12:32 job של ניקיון מחק את השורות הלא נכונות מ-<code>orders</code>. התמיכה כבר מקבלת טלפונים. יש backup משתיים בלילה, ה-logs שנכתבו מאז נמצאים בארכיון, ומישהו כותב בערוץ: "אז בוא פשוט נשחזר".</p>
<p>המשפט הזה מסתיר תריסר החלטות. לשחזר לאן? לאיזו שנייה? ומה עם ההזמנות שלקוחות ביצעו מאז 12:32? תשובה נמהרת לכל אחת מהשאלות האלה יכולה להפוך שעה של בעיות לאובדן data לתמיד.</p>
<p>השיעור הזה הוא ה-runbook לרגע הזה. בסופו תדע לשחזר Postgres, MySQL, DB מנוהל, אובייקטים ב-S3 או namespace של Kubernetes ליד פרודקשן, להוכיח שהתוצאה נכונה, ולהחזיר את ה-data בלי לאבד את מה שנכתב מאז.</p>`
  },
  analogy: {
    en: "Restoring is like a surgeon re-attaching a finger: you don't operate on the patient while running to the fridge. You prepare a clean table next to him (side-by-side target), check the finger is the right one and still alive (verify), and only then connect it (cutover). Operating directly on prod with an untested backup is surgery with your eyes closed.",
    he: "שחזור זה כמו מנתח שמחבר אצבע: לא מנתחים את המטופל תוך כדי ריצה למקרר. מכינים שולחן נקי לידו (target ב-side-by-side), בודקים שזו האצבע הנכונה ושהיא עוד חיה (verify), ורק אז מחברים (cutover). לשחזר ישירות על פרודקשן עם backup שלא נבדק זה ניתוח בעיניים עצומות."
  },
  sections: [
    {
      h: { en: "Before any command: stop the bleeding and pick a target", he: "לפני כל פקודה: לעצור את הדימום ולבחור target" },
      body: {
        en: `<p>The first minutes contain no restore command at all. Work through these five steps in order:</p>
<ol><li><strong>Stop the damage.</strong> Disable the bad job, the feature flag or the migration. There's no point in restoring while the bug still writes.</li>
<li><strong>Find the exact bad moment.</strong> Look in the application logs, <code>pg_stat_statements</code> and the audit log, or decode the binlog/WAL. Write the time in <strong>UTC with an explicit offset</strong>: <code>2026-11-14 12:31:59+00</code>.</li>
<li><strong>Choose the target, and never the production instance.</strong> Restore <em>side-by-side</em>, into a new instance or database. Production may still hold good data that was written after the incident, and a failed restore on top of it turns a partial outage into a total loss.</li>
<li><strong>Pick the cutover strategy now.</strong> With a <em>swap</em>, you point the applications at the restored instance, and either lose the writes made after the incident or replay them. With a <em>merge</em>, you copy only the damaged rows or tables back into production. A small blast radius (one table, some rows) calls for a merge. A database that is corrupted as a whole, or ransomware, calls for a swap.</li>
<li><strong>Start a timer and open an incident channel.</strong> The real RTO, the time it took to recover, is a number you'll want in the postmortem.</li></ol>
<p>In our story one table was hit and the shop is still selling, so we already know the plan: a new instance, and then a merge. One more thing can't wait, though:</p>
<blockquote>⚠️ Production tip: also pause anything that deletes backups or WAL — lifecycle rules, <code>pgbackrest expire</code>, binlog purge (<code>binlog_expire_logs_seconds</code>). The segment you need tomorrow may be scheduled for deletion tonight.</blockquote>
<p>Now we can restore. We'll start with Postgres.</p>`,
        he: `<p>בדקות הראשונות אין אפילו פקודת שחזור אחת. עבור על חמשת הצעדים האלה לפי הסדר:</p>
<ol><li><strong>עצור את הנזק.</strong> כבה את ה-job הרע, את ה-feature flag או את ה-migration. אין טעם לשחזר כשהבאג עדיין כותב.</li>
<li><strong>מצא את הרגע הרע המדויק.</strong> חפש ב-logs של האפליקציה, ב-<code>pg_stat_statements</code> וב-audit log, או פענח את ה-binlog/WAL. כתוב את הזמן ב-<strong>UTC עם offset מפורש</strong>: <code>2026-11-14 12:31:59+00</code>.</li>
<li><strong>בחר target, ואף פעם לא את ה-instance של פרודקשן.</strong> משחזרים <em>side-by-side</em>, ל-instance או DB חדש. ייתכן שבפרודקשן עדיין יש data טוב שנכתב אחרי האירוע, ושחזור כושל מעליו הופך outage חלקי לאובדן מוחלט.</li>
<li><strong>בחר כבר עכשיו אסטרטגיית cutover.</strong> ב-<em>swap</em> מפנים את האפליקציות ל-instance המשוחזר, ואז מאבדים את הכתיבות שאחרי האירוע או מריצים אותן מחדש. ב-<em>merge</em> מעתיקים חזרה לפרודקשן רק את השורות או הטבלאות שנפגעו. Blast radius קטן (טבלה אחת, כמה שורות) מתאים ל-merge. DB שכולו פגוע, או ransomware, מתאים ל-swap.</li>
<li><strong>הפעל טיימר ופתח ערוץ אירוע.</strong> ה-RTO האמיתי, כלומר כמה זמן לקח להתאושש, הוא מספר שתרצה ב-postmortem.</li></ol>
<p>בסיפור שלנו נפגעה טבלה אחת והחנות ממשיכה למכור, אז התוכנית כבר ברורה: instance חדש, ואחריו merge. אבל יש עוד דבר אחד שלא יכול לחכות:</p>
<blockquote>⚠️ טיפ לפרודקשן: תעצור גם כל דבר שמוחק backups או WAL — lifecycle rules, <code>pgbackrest expire</code>, purge של binlog (<code>binlog_expire_logs_seconds</code>). ה-segment שתצטרך מחר אולי מתוזמן למחיקה הלילה.</blockquote>
<p>עכשיו אפשר לשחזר. נתחיל ב-Postgres.</p>`
      }
    },
    {
      h: { en: "Postgres: from a dump, or to an exact second", he: "Postgres: מתוך dump, או לשנייה מדויקת" },
      body: {
        en: `<p>Postgres has two kinds of backup, and each has its own restore. A <strong>logical dump</strong> is the simple one. It suits a small database, a single table, or a move between versions:</p>
<pre># roles/grants are NOT in pg_dump - restore globals first
psql -h restore-host -f globals.sql            # from: pg_dumpall --globals-only
createdb -h restore-host shop_restore
pg_restore -h restore-host -d shop_restore -j 8 --no-owner shop_2026-11-14.dump

# only one table, data only, into an existing schema
pg_restore -d shop_restore -t orders --data-only shop_2026-11-14.dump</pre>
<p>Notice the first command. <code>pg_dump</code> doesn't include roles, so without the globals every <code>GRANT</code> in the restore would fail.</p>
<p>A dump, however, can only take you to the moment it was made. In our story that's two in the morning, ten hours too early. To reach 12:31:59 you need <strong>physical backup + PITR</strong> (point-in-time recovery, here for Postgres 12+). You restore the base backup into an empty data directory on a new host, tell Postgres how to fetch the WAL and where to stop, and it replays history up to that point:</p>
<pre># 1. lay down the base backup (pg_basebackup -Ft -z output, or pgbackrest/wal-g)
mkdir -p /var/lib/postgresql/16/main &amp;&amp; cd /var/lib/postgresql/16/main
tar xzf /backups/base_2026-11-14_0200/base.tar.gz
tar xzf /backups/base_2026-11-14_0200/pg_wal.tar.gz -C pg_wal

# 2. postgresql.auto.conf
restore_command        = 'cp /wal_archive/%f %p'      # or: wal-g wal-fetch %f %p
recovery_target_time   = '2026-11-14 12:31:59+00'     # ALWAYS with offset
recovery_target_inclusive = false
recovery_target_action = 'pause'                       # inspect before promoting

# 3. signal recovery and start
touch recovery.signal
pg_ctl -D /var/lib/postgresql/16/main start
tail -f log/postgresql-*.log</pre>

<pre>LOG:  starting point-in-time recovery to 2026-11-14 12:31:59+00
LOG:  restored log file "000000010000004A00000016" from archive
LOG:  recovery stopping before commit of transaction 9182231, time 2026-11-14 12:32:04.118+00
LOG:  pausing at the end of recovery
HINT: Execute pg_wal_replay_resume() to promote.</pre>
<p>Read the third line. Recovery stopped just before a transaction that committed at 12:32:04, and that's our <code>DELETE</code>.</p>
<p>The <code>pause</code> is your chance to check. Connect read-only and look at the data. If the target was too early, stop, change <code>recovery_target_time</code> and start again. You can move forward but not backward: to go earlier, you have to restore the base backup again. When you're happy, <code>SELECT pg_wal_replay_resume();</code> promotes the server.</p>
<blockquote>💡 Real world: with pgBackRest the whole thing is one command — <code>pgbackrest --stanza=main --type=time --target="2026-11-14 12:31:59+00" --target-action=pause --delta restore</code>. Know both: the tool hides the mechanics until the mechanics break.</blockquote>
<p>MySQL follows the same idea with other names, and in the cloud most of the steps are done for you. Most, not all.</p>`,
        he: `<p>ל-Postgres יש שני סוגי backup, ולכל אחד שחזור משלו. <strong>dump לוגי</strong> הוא הפשוט מביניהם. הוא מתאים ל-DB קטן, לטבלה בודדת או למעבר בין גרסאות:</p>
<pre># roles/grants are NOT in pg_dump - restore globals first
psql -h restore-host -f globals.sql            # from: pg_dumpall --globals-only
createdb -h restore-host shop_restore
pg_restore -h restore-host -d shop_restore -j 8 --no-owner shop_2026-11-14.dump

# only one table, data only, into an existing schema
pg_restore -d shop_restore -t orders --data-only shop_2026-11-14.dump</pre>
<p>שים לב לפקודה הראשונה. <code>pg_dump</code> לא כולל roles, ולכן בלי ה-globals כל <code>GRANT</code> בשחזור היה נכשל.</p>
<p>אבל dump יכול להחזיר אותך רק לרגע שבו הוא נוצר. בסיפור שלנו זה שתיים בלילה, עשר שעות מוקדם מדי. כדי להגיע ל-12:31:59 צריך <strong>backup פיזי + PITR</strong> (ראשי תיבות של point-in-time recovery, כאן ל-Postgres 12+). משחזרים את ה-base backup לתיקיית data ריקה ב-host חדש, אומרים ל-Postgres מאיפה להביא WAL ואיפה לעצור, והוא מריץ את ההיסטוריה עד הנקודה הזאת:</p>
<pre># 1. lay down the base backup (pg_basebackup -Ft -z output, or pgbackrest/wal-g)
mkdir -p /var/lib/postgresql/16/main &amp;&amp; cd /var/lib/postgresql/16/main
tar xzf /backups/base_2026-11-14_0200/base.tar.gz
tar xzf /backups/base_2026-11-14_0200/pg_wal.tar.gz -C pg_wal

# 2. postgresql.auto.conf
restore_command        = 'cp /wal_archive/%f %p'      # or: wal-g wal-fetch %f %p
recovery_target_time   = '2026-11-14 12:31:59+00'     # ALWAYS with offset
recovery_target_inclusive = false
recovery_target_action = 'pause'                       # inspect before promoting

# 3. signal recovery and start
touch recovery.signal
pg_ctl -D /var/lib/postgresql/16/main start
tail -f log/postgresql-*.log</pre>

<pre>LOG:  starting point-in-time recovery to 2026-11-14 12:31:59+00
LOG:  restored log file "000000010000004A00000016" from archive
LOG:  recovery stopping before commit of transaction 9182231, time 2026-11-14 12:32:04.118+00
LOG:  pausing at the end of recovery
HINT: Execute pg_wal_replay_resume() to promote.</pre>
<p>קרא את השורה השלישית. ה-recovery עצר רגע לפני טרנזקציה שעשתה commit ב-12:32:04, וזה בדיוק ה-<code>DELETE</code> שלנו.</p>
<p>ה-<code>pause</code> הוא ההזדמנות שלך לבדוק. התחבר ב-read-only והסתכל על ה-data. אם ה-target היה מוקדם מדי, עצור, שנה את <code>recovery_target_time</code> והפעל מחדש. אפשר להתקדם קדימה אבל לא לחזור אחורה: כדי להגיע לזמן מוקדם יותר צריך לשחזר שוב את ה-base backup. כשאתה מרוצה, <code>SELECT pg_wal_replay_resume();</code> עושה promote לשרת.</p>
<blockquote>💡 מהשטח: עם pgBackRest כל זה פקודה אחת — <code>pgbackrest --stanza=main --type=time --target="2026-11-14 12:31:59+00" --target-action=pause --delta restore</code>. תכיר את שתי הדרכים: הכלי מסתיר את המכניקה עד שהמכניקה נשברת.</blockquote>
<p>MySQL פועל לפי אותו רעיון בשמות אחרים, ובענן רוב הצעדים נעשים בשבילך. רובם, לא כולם.</p>`
      }
    },
    {
      h: { en: "MySQL by hand, and the cloud with one command", he: "MySQL ביד, והענן בפקודה אחת" },
      body: {
        en: `<p>In MySQL the base backup usually comes from XtraBackup, and the log that you replay is the binlog:</p>
<pre># 1. prepare (apply redo log) and copy back on the NEW server, mysqld stopped
xtrabackup --prepare   --target-dir=/backups/full_2026-11-14
xtrabackup --copy-back --target-dir=/backups/full_2026-11-14 --datadir=/var/lib/mysql
chown -R mysql:mysql /var/lib/mysql &amp;&amp; systemctl start mysqld

# 2. where did the backup end?
cat /backups/full_2026-11-14/xtrabackup_binlog_info
binlog.000411   73422189

# 3. find the bad statement's position
mysqlbinlog --base64-output=decode-rows -vv binlog.000412 | grep -n -B5 "DELETE FROM \`orders\`"
# at 18833102  ... #261114 12:32:04 server id 1  end_log_pos 18833391

# 4. replay up to (not including) it
mysqlbinlog --start-position=73422189 binlog.000411 binlog.000412 \\
  --stop-position=18833102 | mysql -u root -p</pre>
<p>The backup ended at position 73422189 of file 411, and the <code>DELETE</code> starts at 18833102 of file 412. The replay covers exactly that range. <code>--start-position</code> applies to the first file and <code>--stop-position</code> to the last. Prefer positions to <code>--stop-datetime</code>, whose granularity is one second. A busy server commits many transactions in one second, and you want all of them but one.</p>
<p>In the cloud, all of this is a single command. But <strong>managed PITR always creates a new instance</strong>, and everything around that instance is still your job:</p>
<pre># AWS RDS - specify network &amp; params, or you get defaults!
aws rds restore-db-instance-to-point-in-time \\
  --source-db-instance-identifier shop-prod \\
  --target-db-instance-identifier shop-restore-1114 \\
  --restore-time 2026-11-14T12:31:59Z \\
  --db-subnet-group-name prod-db-subnets \\
  --vpc-security-group-ids sg-0a1b2c3d \\
  --db-parameter-group-name shop-pg16
aws rds wait db-instance-available --db-instance-identifier shop-restore-1114
# Aurora: restore-db-cluster-to-point-in-time creates a cluster with NO instances -
#         then create-db-instance --db-cluster-identifier ... to add a writer

# Azure Database for PostgreSQL flexible server
az postgres flexible-server restore -g rg-prod --name shop-restore-1114 \\
  --source-server shop-prod --restore-time "2026-11-14T12:31:59Z"

# Google Cloud SQL
gcloud sql instances clone shop-prod shop-restore-1114 \\
  --point-in-time '2026-11-14T12:31:59Z'</pre>
<p>Look at the first comment. If you leave out the subnet group, the security groups and the parameter group, RDS uses the defaults, and you get a healthy database that nobody can reach.</p>
<p>When you choose to swap, you cut over by updating the DNS CNAME, the secret or the connection string to the new endpoint, or by renaming the instances. A private CNAME such as <code>db.shop.internal</code> makes it a one-line change. Then re-create what PITR doesn't copy: alarms, read replicas, IAM auth mappings, deletion protection, backup retention and tags.</p>
<p>We chose a merge, though. How do you take a few rows out of the restored copy?</p>`,
        he: `<p>ב-MySQL ה-base backup מגיע בדרך כלל מ-XtraBackup, וה-log שמריצים הוא ה-binlog:</p>
<pre># 1. prepare (apply redo log) and copy back on the NEW server, mysqld stopped
xtrabackup --prepare   --target-dir=/backups/full_2026-11-14
xtrabackup --copy-back --target-dir=/backups/full_2026-11-14 --datadir=/var/lib/mysql
chown -R mysql:mysql /var/lib/mysql &amp;&amp; systemctl start mysqld

# 2. where did the backup end?
cat /backups/full_2026-11-14/xtrabackup_binlog_info
binlog.000411   73422189

# 3. find the bad statement's position
mysqlbinlog --base64-output=decode-rows -vv binlog.000412 | grep -n -B5 "DELETE FROM \`orders\`"
# at 18833102  ... #261114 12:32:04 server id 1  end_log_pos 18833391

# 4. replay up to (not including) it
mysqlbinlog --start-position=73422189 binlog.000411 binlog.000412 \\
  --stop-position=18833102 | mysql -u root -p</pre>
<p>ה-backup נגמר ב-position 73422189 של קובץ 411, וה-<code>DELETE</code> מתחיל ב-18833102 של קובץ 412. ה-replay מכסה בדיוק את הטווח הזה. <code>--start-position</code> חל על הקובץ הראשון ו-<code>--stop-position</code> על האחרון. העדף positions על פני <code>--stop-datetime</code>, שהרזולוציה שלו היא שנייה. שרת עמוס עושה commit להרבה טרנזקציות בשנייה אחת, ואתה רוצה את כולן חוץ מאחת.</p>
<p>בענן כל זה הוא פקודה אחת. אבל <strong>PITR מנוהל תמיד יוצר instance חדש</strong>, וכל מה שמסביב ל-instance הזה עדיין עליך:</p>
<pre># AWS RDS - specify network &amp; params, or you get defaults!
aws rds restore-db-instance-to-point-in-time \\
  --source-db-instance-identifier shop-prod \\
  --target-db-instance-identifier shop-restore-1114 \\
  --restore-time 2026-11-14T12:31:59Z \\
  --db-subnet-group-name prod-db-subnets \\
  --vpc-security-group-ids sg-0a1b2c3d \\
  --db-parameter-group-name shop-pg16
aws rds wait db-instance-available --db-instance-identifier shop-restore-1114
# Aurora: restore-db-cluster-to-point-in-time creates a cluster with NO instances -
#         then create-db-instance --db-cluster-identifier ... to add a writer

# Azure Database for PostgreSQL flexible server
az postgres flexible-server restore -g rg-prod --name shop-restore-1114 \\
  --source-server shop-prod --restore-time "2026-11-14T12:31:59Z"

# Google Cloud SQL
gcloud sql instances clone shop-prod shop-restore-1114 \\
  --point-in-time '2026-11-14T12:31:59Z'</pre>
<p>הסתכל על ההערה הראשונה. אם תשמיט את ה-subnet group, את ה-security groups ואת ה-parameter group, המערכת תשתמש בברירות המחדל, ותקבל DB בריא שאף אחד לא יכול להגיע אליו.</p>
<p>כשבוחרים ב-swap, ה-cutover הוא עדכון של ה-DNS CNAME, של ה-secret או של ה-connection string ל-endpoint החדש, או rename ל-instances. CNAME פרטי כמו <code>db.shop.internal</code> הופך את זה לשינוי של שורה אחת. אחר כך יוצרים מחדש את מה ש-PITR לא מעתיק: alarms, read replicas, מיפויי IAM auth, deletion protection, backup retention ו-tags.</p>
<p>אבל אנחנו בחרנו ב-merge. אז איך מוציאים כמה שורות מהעותק המשוחזר?</p>`
      }
    },
    {
      h: { en: "Bringing back only what was lost: rows, S3 objects, a namespace", he: "להחזיר רק את מה שאבד: שורות, אובייקטים ב-S3, namespace" },
      body: {
        en: `<p><strong>Merging a few rows back</strong> is the most common restore in real life. You never pour the whole restored database over production. You copy only what was damaged, and take care not to overwrite newer writes. In Postgres, <code>postgres_fdw</code> lets production query the restored copy as if it were a local schema:</p>
<pre>-- on prod: attach the restored copy
CREATE EXTENSION IF NOT EXISTS postgres_fdw;
CREATE SERVER restore_srv FOREIGN DATA WRAPPER postgres_fdw
  OPTIONS (host 'shop-restore-1114.internal', dbname 'shop');
CREATE USER MAPPING FOR CURRENT_USER SERVER restore_srv OPTIONS (user 'restore_ro', password '...');
IMPORT FOREIGN SCHEMA public LIMIT TO (orders) FROM SERVER restore_srv INTO restore;

BEGIN;
INSERT INTO public.orders SELECT * FROM restore.orders
  WHERE created_at &lt; '2026-11-14 12:32:00+00'
ON CONFLICT (id) DO NOTHING;          -- keep anything written after the incident
-- check the count matches what you expect, THEN:
COMMIT;</pre>
<p>Two lines protect you here. <code>ON CONFLICT (id) DO NOTHING</code> leaves alone any row that already exists, and the open transaction lets you compare the row count with what you expected before the <code>COMMIT</code>.</p>
<p><strong>S3</strong> has its own way back, but only if versioning was enabled <em>before</em> the incident. In a versioned bucket, a "deleted" object is just hidden behind a delete marker:</p>
<pre>aws s3api list-object-versions --bucket invoices-prod --prefix 2026/11/inv-8812.pdf
# remove the delete marker -&gt; previous version is current again
aws s3api delete-object --bucket invoices-prod --key 2026/11/inv-8812.pdf --version-id "DM_VERSION_ID"
# or restore an overwritten object to an older version
aws s3api copy-object --bucket invoices-prod --key 2026/11/inv-8812.pdf \\
  --copy-source "invoices-prod/2026/11/inv-8812.pdf?versionId=OLD_VERSION_ID"
# Glacier Flexible: Expedited 1-5 min, Standard 3-5 h; Deep Archive: Standard up to 12 h, Bulk up to 48 h
aws s3api restore-object --bucket archive --key db/base.tar.gz \\
  --restore-request '{"Days":3,"GlacierJobParameters":{"Tier":"Standard"}}'</pre>
<p>The last command is for archived data, and its comment matters for your RTO: from Deep Archive you may wait up to 48 h. For a mass deletion, write a script over <code>list-object-versions</code> or use S3 Batch Operations, and tell people that restoring millions of objects takes hours.</p>
<p><strong>Kubernetes with Velero</strong> follows the same rule as a database: restore into a new namespace first.</p>
<pre>velero backup get
velero restore create shop-1114 --from-backup nightly-20261114020000 \\
  --include-namespaces shop --namespace-mappings shop:shop-restore
velero restore describe shop-1114 --details      # warnings/errors per resource
kubectl -n shop-restore get pvc,pods</pre>
<p>Velero restores manifests. The data in the volumes comes back only if the backup included CSI snapshots or a file-system backup (Kopia). Also, objects that already exist are skipped by default and not overwritten. A restore over the live namespace may therefore finish and change nothing, which is one more reason to map to a new one.</p>
<p>The rows are back. Are they the right rows?</p>`,
        he: `<p><strong>למזג כמה שורות חזרה</strong> זה השחזור הכי נפוץ במציאות. אף פעם לא שופכים את כל ה-DB המשוחזר על פרודקשן. מעתיקים רק את מה שנפגע, ונזהרים לא לדרוס כתיבות חדשות יותר. ב-Postgres, <code>postgres_fdw</code> מאפשר לפרודקשן לתשאל את העותק המשוחזר כאילו היה schema מקומי:</p>
<pre>-- on prod: attach the restored copy
CREATE EXTENSION IF NOT EXISTS postgres_fdw;
CREATE SERVER restore_srv FOREIGN DATA WRAPPER postgres_fdw
  OPTIONS (host 'shop-restore-1114.internal', dbname 'shop');
CREATE USER MAPPING FOR CURRENT_USER SERVER restore_srv OPTIONS (user 'restore_ro', password '...');
IMPORT FOREIGN SCHEMA public LIMIT TO (orders) FROM SERVER restore_srv INTO restore;

BEGIN;
INSERT INTO public.orders SELECT * FROM restore.orders
  WHERE created_at &lt; '2026-11-14 12:32:00+00'
ON CONFLICT (id) DO NOTHING;          -- keep anything written after the incident
-- check the count matches what you expect, THEN:
COMMIT;</pre>
<p>שתי שורות מגינות עליך כאן. <code>ON CONFLICT (id) DO NOTHING</code> לא נוגע בשורה שכבר קיימת, והטרנזקציה הפתוחה מאפשרת לך להשוות את מספר השורות למה שציפית לפני ה-<code>COMMIT</code>.</p>
<p>ל-<strong>S3</strong> יש דרך חזרה משלו, אבל רק אם ה-versioning הופעל <em>לפני</em> האירוע. ב-bucket עם versioning, אובייקט "מחוק" פשוט מוסתר מאחורי delete marker:</p>
<pre>aws s3api list-object-versions --bucket invoices-prod --prefix 2026/11/inv-8812.pdf
# remove the delete marker -&gt; previous version is current again
aws s3api delete-object --bucket invoices-prod --key 2026/11/inv-8812.pdf --version-id "DM_VERSION_ID"
# or restore an overwritten object to an older version
aws s3api copy-object --bucket invoices-prod --key 2026/11/inv-8812.pdf \\
  --copy-source "invoices-prod/2026/11/inv-8812.pdf?versionId=OLD_VERSION_ID"
# Glacier Flexible: Expedited 1-5 min, Standard 3-5 h; Deep Archive: Standard up to 12 h, Bulk up to 48 h
aws s3api restore-object --bucket archive --key db/base.tar.gz \\
  --restore-request '{"Days":3,"GlacierJobParameters":{"Tier":"Standard"}}'</pre>
<p>הפקודה האחרונה מיועדת ל-data בארכיון, וההערה שמעליה חשובה ל-RTO שלך: מ-Deep Archive אולי תחכה עד 48 שעות. במחיקה המונית כתוב סקריפט מעל <code>list-object-versions</code> או השתמש ב-S3 Batch Operations, ואמור לאנשים ששחזור של מיליוני אובייקטים לוקח שעות.</p>
<p><strong>Kubernetes עם Velero</strong> פועל לפי אותו כלל כמו DB: קודם משחזרים ל-namespace חדש.</p>
<pre>velero backup get
velero restore create shop-1114 --from-backup nightly-20261114020000 \\
  --include-namespaces shop --namespace-mappings shop:shop-restore
velero restore describe shop-1114 --details      # warnings/errors per resource
kubectl -n shop-restore get pvc,pods</pre>
<p>Velero משחזר manifests. ה-data של ה-volumes חוזר רק אם ה-backup כלל CSI snapshots או file-system backup (Kopia). חוץ מזה, על אובייקטים שכבר קיימים הוא מדלג כברירת מחדל ולא דורס אותם. לכן שחזור על ה-namespace החי יכול להסתיים בלי לשנות כלום, וזו עוד סיבה למפות ל-namespace חדש.</p>
<p>השורות חזרו. אבל האם אלה השורות הנכונות?</p>`
      }
    },
    {
      h: { en: "Prove it, cut over, and write down how long it took", he: "להוכיח, לעבור, ולרשום כמה זמן זה לקח" },
      body: {
        en: `<p>"The restore command exited 0" proves nothing. Check in layers, from the silliest mistake to the subtlest:</p>
<pre>-- 1. are you even in the right database?  (restores into 'postgres' are a classic)
SELECT current_database(), pg_is_in_recovery(), now();

-- 2. counts and freshness vs expectations / prod
SELECT count(*), max(created_at) FROM orders;        -- 1,284,331 | 2026-11-14 12:31:58+00
SELECT relname, n_live_tup FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 10;

-- 3. integrity
-- pg_amcheck --all -j 4      (B-tree / heap corruption checks)

-- 4. content checksum of a critical table, compare with a known-good source
SELECT md5(string_agg(id::text || ':' || total::text, ',' ORDER BY id)) FROM orders WHERE id &lt; 100000;</pre>
<p>The number to like here is <code>max(created_at)</code>: 12:31:58, one second before the target.</p>
<p>Then run an <strong>application smoke test</strong> against the restored instance. Log in, load an order, place a test order in a sandbox tenant. This finds what SQL checks miss: extensions (<code>postgis</code>, <code>pg_trgm</code>), roles, grants, scheduled jobs, and sequences, which need a <code>setval</code> after a data-only load.</p>
<p>Now the <strong>cutover</strong>. Freeze writes (maintenance mode), and do the final merge or swap the endpoint. Flush the connection pools with <code>RECONNECT</code> in PgBouncer or a rolling restart, and watch the error rate and latency for 30 minutes. Keep the old production instance <em>untouched</em> for a few days, as evidence and as a fallback.</p>
<p>All this time, <strong>communicate</strong>. Every 30 min, write in the incident channel what is lost (the data window), the ETA, and what users see. Afterwards, record the real RTO in parts: "fetch base backup 38 min, WAL replay 1h52m, verify 25 min, cutover 12 min = 3h07m".Compare it to the RTO you promised.</p>
<p>When a restore does go wrong, it's usually one of these:</p>
<ul><li><strong>A missing WAL segment</strong>: <code>could not open file "...4A00000017"</code>. There's a gap in the archive, and recovery can't continue past it. Check <code>pg_stat_archiver.failed_count</code>. The file may still be in the <code>pg_wal/</code> of production.</li>
<li><strong>The wrong timezone.</strong> A target without an offset is read in the <code>TimeZone</code> of the server. "14:31" Israel time that's read as UTC lands 2 hours <em>after</em> the DELETE, and your restore faithfully contains it.</li>
<li><strong>It succeeds but it's empty.</strong> You restored into the wrong database, the dump was of the wrong one, or a backup job has been producing 0-byte files for months.</li>
<li><strong>The encryption key is lost.</strong> The backups were encrypted with a KMS key that was scheduled for deletion, or with a GPG passphrase that only one person knew.</li>
<li><strong>Missing extensions or roles</strong>: <code>ERROR: role "app_rw" does not exist</code>, <code>type "geometry" does not exist</code>. Restore the globals and install the extensions first.</li></ul>
<p>So "let's just restore it" turned out to mean: stop the job, restore next to production to 12:31:59, check, merge the deleted rows back, and keep the orders that came in since.</p>
<p>Remember: a new target, UTC with an offset, proof before cutover, and a clock that runs the whole time. Then practise it once before you need it. Next: the backups that make this possible, in <a href="#/lesson/db-backups">database backups</a>, and the plan for losing a whole region, in <a href="#/lesson/rel-bcdr">disaster recovery</a>.</p>`,
        he: `<p>"פקודת השחזור החזירה 0" לא מוכיחה כלום. בודקים בשכבות, מהטעות הכי טיפשית עד הכי עדינה:</p>
<pre>-- 1. are you even in the right database?  (restores into 'postgres' are a classic)
SELECT current_database(), pg_is_in_recovery(), now();

-- 2. counts and freshness vs expectations / prod
SELECT count(*), max(created_at) FROM orders;        -- 1,284,331 | 2026-11-14 12:31:58+00
SELECT relname, n_live_tup FROM pg_stat_user_tables ORDER BY n_live_tup DESC LIMIT 10;

-- 3. integrity
-- pg_amcheck --all -j 4      (B-tree / heap corruption checks)

-- 4. content checksum of a critical table, compare with a known-good source
SELECT md5(string_agg(id::text || ':' || total::text, ',' ORDER BY id)) FROM orders WHERE id &lt; 100000;</pre>
<p>המספר שמשמח לראות כאן הוא <code>max(created_at)</code>: 12:31:58, שנייה לפני ה-target.</p>
<p>אחר כך הרץ <strong>smoke test של האפליקציה</strong> מול ה-instance המשוחזר. עשה login, טען הזמנה, בצע הזמנת בדיקה ב-tenant של sandbox. כך מוצאים את מה שבדיקות SQL מפספסות: extensions (<code>postgis</code>, <code>pg_trgm</code>), roles, grants, jobs מתוזמנים, ו-sequences, שצריכים <code>setval</code> אחרי טעינה של data-only.</p>
<p>עכשיו ה-<strong>cutover</strong>. מקפיאים כתיבות (maintenance mode), ועושים את ה-merge האחרון או מחליפים endpoint. מרעננים את ה-connection pools עם <code>RECONNECT</code> ב-PgBouncer או ב-rolling restart, ועוקבים אחרי error rate ו-latency במשך 30 דקות. את ה-instance הישן של פרודקשן משאירים <em>בלי לגעת בו</em> כמה ימים, כראיה וכ-fallback.</p>
<p>כל הזמן הזה, <strong>תקשר</strong>. כל 30 דקות כתוב בערוץ האירוע מה אבד (חלון ה-data), מה ה-ETA ומה המשתמשים רואים. אחרי שהכול נגמר, רשום את ה-RTO האמיתי מפורק לחלקים: "הבאת base backup 38 דקות, WAL replay שעה ו-52 דקות, אימות 25 דקות, cutover 12 דקות = 3:07 שעות".השווה אותו ל-RTO שהבטחת.</p>
<p>כששחזור בכל זאת משתבש, זה בדרך כלל אחד מאלה:</p>
<ul><li><strong>WAL segment חסר</strong>: <code>could not open file "...4A00000017"</code>. יש חור בארכיון, וה-recovery לא יכול להמשיך אחריו. בדוק את <code>pg_stat_archiver.failed_count</code>. ייתכן שהקובץ עדיין נמצא ב-<code>pg_wal/</code> של פרודקשן.</li>
<li><strong>Timezone שגוי.</strong> target בלי offset נקרא לפי ה-<code>TimeZone</code> של השרת. "14:31" שעון ישראל שנקרא כ-UTC נוחת שעתיים <em>אחרי</em> ה-DELETE, והשחזור שלך מכיל אותו בנאמנות.</li>
<li><strong>השחזור הצליח אבל ריק.</strong> שחזרת ל-database הלא נכון, ה-dump נלקח מה-DB הלא נכון, או ש-job של backup מייצר כבר חודשים קבצים של 0 bytes.</li>
<li><strong>מפתח ההצפנה אבד.</strong> ה-backups הוצפנו עם KMS key שתוזמן למחיקה, או עם passphrase של GPG שרק אדם אחד ידע.</li>
<li><strong>חסרים extensions או roles</strong>: <code>ERROR: role "app_rw" does not exist</code>, <code>type "geometry" does not exist</code>. קודם משחזרים globals ומתקינים extensions.</li></ul>
<p>אז "בוא פשוט נשחזר" התברר כך: לעצור את ה-job, לשחזר ליד פרודקשן עד 12:31:59, לבדוק, למזג חזרה את השורות שנמחקו, ולשמור על ההזמנות שנכנסו מאז.</p>
<p>זכור: target חדש, UTC עם offset, הוכחה לפני cutover, ושעון שרץ לכל אורך הדרך. ותרגל את זה פעם אחת לפני שתצטרך. על ה-backups שמאפשרים את כל זה קרא בשיעור על <a href="#/lesson/db-backups">גיבויים של DB</a>. לתוכנית הרחבה יותר, כשאזור שלם נעלם, המשך ל-<a href="#/lesson/rel-bcdr">המשכיות עסקית והתאוששות מאסון</a>.</p>`
      }
    }
  ],
  diagram: `  incident 12:32:04 UTC  (DELETE FROM orders)
        |
  [0] stop the job / feature flag     start timer, open #inc channel
        |
  [1] new target  ---------------------------------  prod (keep running, don't touch)
      base backup 02:00 + WAL replay -> stop 12:31:59+00, pause
        |
  [2] verify: current_database(), count(*), max(created_at), pg_amcheck, smoke test
        |
  [3] cutover:
      small blast radius -> MERGE rows back into prod (ON CONFLICT DO NOTHING)
      whole DB bad       -> SWAP endpoint (CNAME db.shop.internal -> restore)
        |
  [4] measure real RTO, keep old instance for forensics, postmortem`,
  handsOn: [
    { cmd: "psql -c \"SELECT archived_count, failed_count, last_archived_wal, last_failed_wal FROM pg_stat_archiver;\"", what: { en: "Before you need PITR: confirm there is no gap in WAL archiving (failed_count, last_failed_wal).", he: "לפני שאתה צריך PITR: מוודא שאין חור בארכוב ה-WAL (failed_count, last_failed_wal)." } },
    { cmd: "pg_restore -l shop.dump | grep -E 'TABLE DATA|EXTENSION' | head", what: { en: "Peek inside a dump: is the table data there and which extensions it expects — before a 2-hour restore.", he: "מציץ לתוך dump: האם ה-data של הטבלה שם ואילו extensions הוא מצפה להם — לפני שחזור של שעתיים." } },
    { cmd: "mysqlbinlog --base64-output=decode-rows -vv --start-datetime='2026-11-14 12:30:00' binlog.000412 | less", what: { en: "Decode row-based binlog events around the incident to find the exact bad position.", he: "מפענח אירועי binlog מבוססי row סביב האירוע כדי למצוא את ה-position הרע המדויק." } },
    { cmd: "aws s3api list-object-versions --bucket invoices-prod --prefix 2026/11/ --query 'DeleteMarkers[?IsLatest].[Key,VersionId]' --output text | head", what: { en: "Find objects hidden by a delete marker — removing the marker restores them.", he: "מוצא אובייקטים שמוסתרים על ידי delete marker — הסרת ה-marker משחזרת אותם." } },
    { cmd: "velero restore create --from-backup nightly-20261114020000 --include-namespaces shop --namespace-mappings shop:shop-restore", what: { en: "Restore a namespace side-by-side into a new namespace instead of over the live one.", he: "משחזר namespace בצורת side-by-side ל-namespace חדש במקום על החי." } }
  ],
  mnemonic: {
    en: "\"STOP - SIDE - STAMP - CHECK - SWAP\": stop the damage, restore side-by-side, stamp the target in UTC with offset, check (counts, checksums, smoke test), swap or merge — and time every step.",
    he: "\"עצור - לצד - חותמת - בדוק - החלף\": עוצרים את הנזק, משחזרים side-by-side, חותמת זמן ב-UTC עם offset, בודקים (ספירות, checksums, smoke test), מחליפים או ממזגים — ומודדים כל שלב."
  },
  pitfalls: [
    { en: "Restoring over the production instance. If the restore fails or targets the wrong time, you just destroyed the only copy that had the post-incident writes.", he: "לשחזר על ה-instance של פרודקשן. אם השחזור נכשל או מכוון לזמן הלא נכון, הרגע השמדת את העותק היחיד שהיו בו הכתיבות מאחרי האירוע." },
    { en: "recovery_target_time without a UTC offset — interpreted in the server's TimeZone, often landing hours after the bad statement.", he: "recovery_target_time בלי offset של UTC — מתפרש לפי ה-TimeZone של השרת, ולרוב נוחת שעות אחרי הפקודה הרעה." },
    { en: "Forgetting what managed PITR does not carry over: security groups, parameter groups, replicas, alarms, deletion protection — the restored instance is reachable by nobody or by everybody.", he: "לשכוח מה PITR מנוהל לא מעביר: security groups, parameter groups, replicas, alarms, deletion protection — ה-instance המשוחזר נגיש לאף אחד או לכולם." },
    { en: "Failing over to a replica to 'undo' a bad DELETE — replicas replicated the DELETE milliseconds later. Only a backup + log replay goes back in time.", he: "לעשות failover ל-replica כדי \"לבטל\" DELETE רע — ה-replicas שכפלו את ה-DELETE כמה מילישניות אחרי. רק backup + replay של logs חוזרים אחורה בזמן." }
  ],
  interview: [
    {
      q: { en: "A migration dropped a column in prod 40 minutes ago; the app has been writing new orders since. How do you restore without losing those orders?", he: "Migration מחקה עמודה בפרודקשן לפני 40 דקות; האפליקציה כותבת הזמנות חדשות מאז. איך אתה משחזר בלי לאבד את ההזמנות האלה?" },
      a: {
        en: "Stop the migration path and anything depending on the column. PITR into a new instance just before the migration's commit (find it in the logs, express it in UTC with offset, use pause). Verify the column and counts. Don't swap — that would lose 40 minutes of orders. Instead re-add the column in prod (nullable), then backfill it from the restored copy via postgres_fdw joined on primary key; rows created after the drop get the default or are fixed by the app. Verify, then keep the restored instance for a few days and run a postmortem on why the migration wasn't expand/contract.",
        he: "עוצרים את ה-migration וכל מה שתלוי בעמודה. PITR ל-instance חדש ממש לפני ה-commit של ה-migration (מוצאים ב-logs, כותבים ב-UTC עם offset, משתמשים ב-pause). מאמתים את העמודה והספירות. לא עושים swap — זה יאבד 40 דקות של הזמנות. במקום זה מוסיפים מחדש את העמודה בפרודקשן (nullable), ואז ממלאים אותה מהעותק המשוחזר דרך postgres_fdw עם join על ה-primary key; שורות שנוצרו אחרי המחיקה מקבלות default או מתוקנות על ידי האפליקציה. מאמתים, משאירים את ה-instance המשוחזר כמה ימים ועושים postmortem למה ה-migration לא היה expand/contract."
      }
    },
    {
      q: { en: "Your PITR restore stops with 'could not open file 000000010000004A00000017'. What happened and what are your options?", he: "ה-PITR שלך נעצר עם 'could not open file 000000010000004A00000017'. מה קרה ומה האפשרויות?" },
      a: {
        en: "There's a gap in the WAL archive — archive_command failed for that segment (full bucket, expired credentials) or a lifecycle rule deleted it. Options: check pg_stat_archiver on prod and look for the file in prod's pg_wal or on a replica, copy it into the archive and resume; otherwise you can only recover up to the last consistent point before the gap (data loss), or start from a newer base backup taken after the gap if one exists and is still before the target. Then fix archiving alerts.",
        he: "יש חור בארכיון ה-WAL — ה-archive_command נכשל על ה-segment הזה (bucket מלא, credentials שפגו) או ש-lifecycle rule מחק אותו. אפשרויות: לבדוק pg_stat_archiver בפרודקשן ולחפש את הקובץ ב-pg_wal של פרודקשן או על replica, להעתיק לארכיון ולהמשיך; אחרת אפשר לשחזר רק עד הנקודה העקבית האחרונה לפני החור (אובדן data), או להתחיל מ-base backup חדש יותר שנלקח אחרי החור אם יש כזה והוא עדיין לפני ה-target. ואחר כך לתקן alerts על הארכוב."
      }
    }
  ],
  quiz: [
    {
      q: { en: "A bad DELETE hit one table 20 minutes ago; the rest of the DB is fine and still taking writes. Best cutover?", he: "DELETE רע פגע בטבלה אחת לפני 20 דקות; שאר ה-DB תקין ועדיין מקבל כתיבות. מה ה-cutover הכי טוב?" },
      options: [
        { en: "Restore the whole DB over prod from last night's backup", he: "לשחזר את כל ה-DB על פרודקשן מה-backup של אתמול בלילה" },
        { en: "PITR to a new instance and swap the endpoint", he: "PITR ל-instance חדש ולהחליף endpoint" },
        { en: "PITR to a new instance and merge the deleted rows back into prod", he: "PITR ל-instance חדש ולמזג את השורות שנמחקו חזרה לפרודקשן" },
        { en: "Fail over to the read replica", he: "לעשות failover ל-read replica" }
      ],
      answer: 2,
      explain: { en: "Small blast radius → merge. Swapping loses 20 minutes of legitimate writes in every other table; the replica already has the DELETE.", he: "Blast radius קטן ← merge. Swap מאבד 20 דקות של כתיבות לגיטימיות בכל שאר הטבלאות; ב-replica כבר יש את ה-DELETE." }
    },
    {
      q: { en: "Server TimeZone is UTC. The DELETE ran at 14:32 Israel time (UTC+2). You set recovery_target_time = '2026-11-14 14:31:00'. Result?", he: "ה-TimeZone של השרת הוא UTC. ה-DELETE רץ ב-14:32 שעון ישראל (UTC+2). הגדרת recovery_target_time = '2026-11-14 14:31:00'. מה התוצאה?" },
      options: [
        { en: "Perfect restore one minute before the DELETE", he: "שחזור מושלם דקה לפני ה-DELETE" },
        { en: "Recovery goes to 14:31 UTC, two hours after the DELETE — the data is still gone", he: "ה-recovery מגיע ל-14:31 UTC, שעתיים אחרי ה-DELETE — ה-data עדיין חסר" },
        { en: "Postgres rejects the setting", he: "Postgres דוחה את ההגדרה" },
        { en: "It restores to 12:31 UTC automatically", he: "הוא משחזר אוטומטית ל-12:31 UTC" }
      ],
      answer: 1,
      explain: { en: "Without an offset the time is read in the server's TimeZone (UTC). 14:31 UTC = 16:31 Israel, after the DELETE at 12:32 UTC. Always write '2026-11-14 12:31:00+00'.", he: "בלי offset הזמן נקרא לפי ה-TimeZone של השרת (UTC). 14:31 UTC = 16:31 בישראל, אחרי ה-DELETE שהיה ב-12:32 UTC. תמיד לכתוב '2026-11-14 12:31:00+00'." }
    },
    {
      q: { en: "You run aws rds restore-db-instance-to-point-in-time. What does it NOT do for you?", he: "הרצת aws rds restore-db-instance-to-point-in-time. מה זה לא עושה בשבילך?" },
      options: [
        { en: "Replay transaction logs to the requested second", he: "להריץ transaction logs עד השנייה המבוקשת" },
        { en: "Create a new DB instance", he: "ליצור DB instance חדש" },
        { en: "Repoint your applications to the new endpoint", he: "להפנות את האפליקציות ל-endpoint החדש" },
        { en: "Use the automated backups of the source instance", he: "להשתמש ב-automated backups של ה-instance המקורי" }
      ],
      answer: 2,
      explain: { en: "Managed PITR always produces a new instance with a new endpoint. Repointing apps (CNAME, secret, config), and re-creating replicas/alarms, is your runbook's job.", he: "PITR מנוהל תמיד יוצר instance חדש עם endpoint חדש. להפנות את האפליקציות (CNAME, secret, config) וליצור מחדש replicas/alarms — זה התפקיד של ה-runbook שלך." }
    },
    {
      q: { en: "pg_restore finished without errors but the app shows no data. Most likely first check?", he: "pg_restore הסתיים בלי שגיאות אבל האפליקציה לא מציגה data. מה הבדיקה הראשונה הכי סבירה?" },
      options: [
        { en: "Run VACUUM FULL", he: "להריץ VACUUM FULL" },
        { en: "Check current_database() and the connection string — you may have restored into another database", he: "לבדוק current_database() ואת ה-connection string — ייתכן ששחזרת ל-database אחר" },
        { en: "Increase shared_buffers", he: "להגדיל את shared_buffers" },
        { en: "Rebuild all indexes", he: "לבנות מחדש את כל ה-indexes" }
      ],
      answer: 1,
      explain: { en: "'Succeeds but empty' is usually the wrong target DB (e.g. restored into 'postgres') or the app pointing elsewhere. Then check counts and whether the dump itself had data (pg_restore -l).", he: "\"מצליח אבל ריק\" זה בדרך כלל DB יעד שגוי (למשל שוחזר ל-'postgres') או אפליקציה שמצביעה למקום אחר. אחר כך בודקים ספירות והאם ב-dump עצמו היה data (pg_restore -l)." }
    }
  ],
  playground: "dr",
  related: ["db-backups", "pr-backups-strategy", "rel-bcdr", "db-replication", "db-operations"]
});

// ---------------------------------------------------------------------------
// 3. Storage engines
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-storage-engines",
  track: "data",
  order: 36,
  icon: "⚙️",
  level: 3,
  minutes: 15,
  playground: "lsm",
  title: { en: "Storage Engines: B-tree vs LSM", he: "Storage Engines: B-tree מול LSM" },
  tldr: {
    en: "B-trees update pages in place (great reads, random writes); LSM trees append to a memtable and merge sorted files later (great writes, compaction debt) — and amplification (write, read, space) explains most 'mysterious' database behavior in production.",
    he: "B-trees מעדכנים דפים במקום (קריאות מעולות, כתיבות אקראיות); LSM trees כותבים ל-memtable וממזגים קבצים ממוינים אחר כך (כתיבות מעולות, חוב של compaction) — ו-amplification (כתיבה, קריאה, מקום) מסביר את רוב ההתנהגויות ה\"מסתוריות\" של DBs בפרודקשן."
  },
  intro: {
    en: `<p>Two teams complain in the same week. One moved its MySQL table to UUID keys, and inserts became several times slower. The other runs Cassandra, its disks are only 55% full, and the on-call engineer is already asking for bigger ones. Nobody changed a query in either place.</p>
<p>Both answers sit one floor below SQL, in the storage engine: the part that decides how a row reaches the disk. There are two main families, B-tree and LSM. Once you know what each one does on a write, you can explain both complaints, and guess where your own database will hurt.</p>`,
    he: `<p>שני צוותים מתלוננים באותו שבוע. אחד העביר טבלת MySQL למפתחות UUID, וה-inserts נהיו איטיים פי כמה. השני מריץ Cassandra, הדיסקים שלו מלאים רק ב-55%, ומי שב-on-call כבר מבקש דיסקים גדולים יותר. אף אחד מהם לא שינה query.</p>
<p>שתי התשובות נמצאות קומה אחת מתחת ל-SQL, ב-storage engine: החלק שמחליט איך שורה מגיעה לדיסק. יש שתי משפחות עיקריות, B-tree ו-LSM. כשתדע מה כל אחת עושה בזמן כתיבה, תוכל להסביר את שתי התלונות, וגם לנחש איפה יכאב ל-DB שלך.</p>`
  },
  analogy: {
    en: "A B-tree is a library where every new book is shelved in its exact alphabetical spot right away — finding is instant, but shelving means walking to a random aisle each time. An LSM tree is a library that throws new books into a returns bin, sorts the bin into a small pile every evening, and on weekends merges piles into big sorted shelves. Returning is instant; finding a book may mean checking the bin and several piles — unless a sign (bloom filter) tells you 'not in this pile'.",
    he: "B-tree זו ספרייה שבה כל ספר חדש מסודר מיד במקום האלפביתי המדויק שלו — מציאה מיידית, אבל סידור אומר ללכת למעבר אקראי כל פעם. LSM tree זו ספרייה שזורקת ספרים חדשים לסל החזרות, כל ערב ממיינת את הסל לערימה קטנה, ובסופי שבוע ממזגת ערימות למדפים גדולים וממוינים. החזרה מיידית; מציאת ספר אולי דורשת לבדוק את הסל וכמה ערימות — אלא אם שלט (bloom filter) אומר לך \"לא בערימה הזו\"."
  },
  sections: [
    {
      h: { en: "First the log, then the data", he: "קודם ה-log, אחר כך ה-data" },
      body: {
        en: `<p>Durable engines share one rule: <strong>write the intent to a sequential log and fsync it before acknowledging the commit</strong>. The log is called WAL in Postgres, redo log in InnoDB and commit log in Cassandra. The data files can be updated later, at leisure, because after a crash the log is replayed. (Cassandra bends the rule by default: it acknowledges first, syncs the commit log periodically, and relies on the other replicas.)</p>
<p><code>fsync()</code> is the expensive part, since it forces the OS page cache to stable storage. A cloud SSD does a few thousand fsyncs/s. A laptop NVMe with a volatile cache "does" 100k, by lying. That's why a commit takes ~0.5-2 ms on EBS gp3, and why <strong>group commit</strong>, where many transactions share one fsync, matters so much.</p>
<p>These are the settings that decide how strictly the rule is kept. Pay attention to the values 2 and 0:</p>
<pre># Postgres
synchronous_commit = on        # fsync WAL before COMMIT returns (default)
wal_sync_method = fdatasync
full_page_writes = on          # protect against torn 8KB pages

# MySQL InnoDB
innodb_flush_log_at_trx_commit = 1   # fsync redo per commit (durable)
                               # 2 = write per commit, fsync ~1/s (lose ~1s on OS crash)
                               # 0 = lose ~1s even on mysqld crash
sync_binlog = 1</pre>
<p>With 1, a commit survives anything. With 2 you may lose about a second of commits when the OS crashes, and with 0 even when only mysqld does. You gain speed by giving up part of the promise.</p>
<p>The data itself lives in fixed-size <strong>pages</strong>: 8 KB in Postgres, 16 KB in InnoDB. Hot pages are cached in the <strong>buffer pool</strong>. In Postgres it's <code>shared_buffers</code>, typically ~25% of RAM, with the rest left to the OS page cache. In InnoDB it's <code>innodb_buffer_pool_size</code>, 50-75% of RAM, because InnoDB bypasses the OS cache with O_DIRECT. A page that was modified ("dirty") is written back at a checkpoint, and until then the WAL covers it.</p>
<p>Up to here everyone agrees. The families part ways on the next question: where on disk does the new row go?</p>`,
        he: `<p>למנועים עמידים יש חוק משותף: <strong>לכתוב את הכוונה ל-log סדרתי ולעשות לו fsync לפני שמאשרים את ה-commit</strong>. ה-log נקרא WAL ב-Postgres, redo log ב-InnoDB ו-commit log ב-Cassandra. את קבצי ה-data אפשר לעדכן אחר כך, בנחת, כי אחרי crash מריצים את ה-log מחדש. (Cassandra מכופפת את החוק כברירת מחדל: היא מאשרת קודם, עושה sync ל-commit log מדי פעם, וסומכת על ה-replicas האחרים.)</p>
<p><code>fsync()</code> הוא החלק היקר, כי הוא מכריח את ה-page cache של מערכת ההפעלה להיכתב ל-storage יציב. SSD בענן עושה כמה אלפי fsyncs בשנייה. NVMe של לפטופ עם cache נדיף "עושה" 100k, כי הוא משקר. בגלל זה commit לוקח בערך 0.5-2ms על EBS gp3, ובגלל זה <strong>group commit</strong>, שבו הרבה טרנזקציות חולקות fsync אחד, כל כך חשוב.</p>
<p>אלה ההגדרות שקובעות כמה מקפידים על החוק. שים לב לערכים 2 ו-0:</p>
<pre># Postgres
synchronous_commit = on        # fsync WAL before COMMIT returns (default)
wal_sync_method = fdatasync
full_page_writes = on          # protect against torn 8KB pages

# MySQL InnoDB
innodb_flush_log_at_trx_commit = 1   # fsync redo per commit (durable)
                               # 2 = write per commit, fsync ~1/s (lose ~1s on OS crash)
                               # 0 = lose ~1s even on mysqld crash
sync_binlog = 1</pre>
<p>עם 1, ה-commit שורד הכול. עם 2 אפשר לאבד בערך שנייה של commits כשמערכת ההפעלה קורסת, ועם 0 גם כשרק mysqld קורס. מרוויחים מהירות ומוותרים על חלק מההבטחה.</p>
<p>ה-data עצמו יושב ב-<strong>דפים</strong> בגודל קבוע: 8 KB ב-Postgres, 16 KB ב-InnoDB. דפים חמים נשמרים ב-<strong>buffer pool</strong>. ב-Postgres זה <code>shared_buffers</code>, בדרך כלל בערך 25% מה-RAM, והשאר נשאר ל-page cache של מערכת ההפעלה. ב-InnoDB זה <code>innodb_buffer_pool_size</code>, בערך 50-75% מה-RAM, כי InnoDB עוקף את ה-cache של מערכת ההפעלה עם O_DIRECT. דף ששונה ("dirty") נכתב חזרה ב-checkpoint, ועד אז ה-WAL מכסה אותו.</p>
<p>עד כאן כולם מסכימים. המשפחות נפרדות בשאלה הבאה: איפה בדיסק שמים את השורה החדשה?</p>`
      }
    },
    {
      h: { en: "B-tree: every row goes straight to its place", he: "B-tree: כל שורה הולכת ישר למקום שלה" },
      body: {
        en: `<p>A B+tree keeps the keys sorted, in pages that are linked as a shallow tree. With ~300-500 keys per page, <strong>1 billion rows fit in 3-4 levels</strong>. The top levels are always in memory, so a lookup costs ~1 disk read. An insert finds the right leaf page and changes it <em>in place</em>, and a full page splits into two.</p>
<p>In <strong>InnoDB</strong> the table <em>is</em> such a tree, clustered on the primary key. Secondary indexes store the primary key, so a lookup through one of them walks two trees. This also explains our first team. A random key (UUIDv4) sends every insert to a random leaf page, and the result is constant page splits, half-empty pages and a buffer pool that never settles. Sequential keys (auto-increment, UUIDv7) are simply added at the right edge.</p>
<p>In <strong>Postgres</strong> the rows live in an unordered <em>heap</em>, and every index (B-tree by default) points to the location of a tuple (ctid). Because of MVCC, each UPDATE writes a new version of the tuple and leaves the old one for VACUUM. That's where bloat and the load of autovacuum come from. A HOT update avoids touching the indexes, when no indexed column changed and the page has free space (you can reserve some with <code>fillfactor</code>).</p>
<p>So reads are predictable (log N pages), and writes are <strong>random I/O</strong>. Changing 100 bytes dirties a whole 8/16 KB page, and the first change after a checkpoint also writes the full page image into the WAL. Writing 10-100x more than the application asked for, on a small row update, is normal. This ratio is called write amplification.</p>
<p>What if we refused to do random writes at all?</p>`,
        he: `<p>B+tree שומר את המפתחות ממוינים, בדפים שמחוברים לעץ רדוד. עם בערך 300-500 מפתחות לדף, <strong>מיליארד שורות נכנסות ב-3-4 רמות</strong>. הרמות העליונות תמיד בזיכרון, ולכן lookup עולה בערך קריאת דיסק אחת. insert מוצא את דף העלה המתאים ומשנה אותו <em>במקום</em>, ודף מלא מתפצל לשניים.</p>
<p>ב-<strong>InnoDB</strong> הטבלה <em>היא</em> עץ כזה, שמסודר (clustered) לפי ה-primary key. ה-secondary indexes שומרים את ה-primary key, ולכן lookup דרך אחד מהם עובר על שני עצים. זה מסביר גם את הצוות הראשון שלנו. מפתח אקראי (UUIDv4) שולח כל insert לדף עלה אקראי, והתוצאה היא page splits כל הזמן, דפים חצי ריקים ו-buffer pool שמתחלף בלי הפסקה. מפתחות סדרתיים (auto-increment, UUIDv7) פשוט מתווספים בקצה הימני.</p>
<p>ב-<strong>Postgres</strong> השורות יושבות ב-<em>heap</em> לא ממוין, וכל index (B-tree כברירת מחדל) מצביע על המיקום של tuple (ctid). בגלל MVCC, כל UPDATE כותב גרסה חדשה של ה-tuple ומשאיר את הישנה ל-VACUUM. משם מגיעים ה-bloat והעומס של autovacuum. HOT update נמנע מלגעת ב-indexes, אם אף עמודה עם index לא השתנתה ויש מקום פנוי בדף (אפשר לשמור מקום כזה עם <code>fillfactor</code>).</p>
<p>אז הקריאות צפויות (log N דפים), והכתיבות הן <strong>random I/O</strong>. שינוי של 100 bytes מלכלך דף שלם של 8/16 KB, והשינוי הראשון אחרי checkpoint כותב ל-WAL גם את תמונת הדף המלאה. לכתוב פי 10-100 ממה שהאפליקציה ביקשה, ב-update של שורה קטנה, זה נורמלי. היחס הזה נקרא write amplification.</p>
<p>ומה אם נסרב בכלל לעשות כתיבות אקראיות?</p>`
      }
    },
    {
      h: { en: "LSM: write now, sort later", he: "LSM: לכתוב עכשיו, לסדר אחר כך" },
      body: {
        en: `<p>An LSM tree never edits a file. Follow a write, and then a read:</p>
<ol><li>The write is appended to the commit log (WAL) and inserted into the <strong>memtable</strong>, a sorted structure in memory, usually a skiplist. Then it's acknowledged, with no random I/O at all.</li>
<li>When the memtable is full (e.g. 64 MB), it's frozen and flushed as an immutable, sorted file: an <strong>SSTable</strong>. Updates and deletes are just newer entries, and a delete writes a marker called a <strong>tombstone</strong>.</li>
<li>In the background, <strong>compaction</strong> merges SSTables (a merge-sort). It keeps the newest version of each key, and drops overwritten values and expired tombstones.</li>
<li>A read checks the memtable, and then the SSTables from newest to oldest. Each SSTable has a <strong>bloom filter</strong> (~10 bits/key gives ~1% false positives) that can answer "definitely not here" without a disk read, and a sparse index that says where in the file to look.</li></ol>
<p>The cost has moved to compaction, and you choose how to pay it. "Amp" in the table is amplification: how much extra is written, stored or read for each byte you care about.</p>
<table><tr><th>Strategy</th><th>How</th><th>Write amp</th><th>Space amp</th><th>Read amp</th></tr>
<tr><td><strong>Leveled</strong> (RocksDB default, Cassandra LCS)</td><td>L0 then L1..Ln, each level ~10x bigger, non-overlapping key ranges per level</td><td>high (10-30x)</td><td>low (~1.1x)</td><td>low (≈1 file per level)</td></tr>
<tr><td><strong>Size-tiered</strong> (Cassandra STCS default)</td><td>merge ~4 similar-size SSTables into one bigger</td><td>low</td><td>high: a big compaction temporarily needs as much free disk as its input (keep ~50% free)</td><td>higher (key may be in many files)</td></tr>
<tr><td><strong>Time-window</strong> (TWCS)</td><td>one bucket per time window, then never touched</td><td>very low</td><td>low</td><td>low for recent-time queries</td></tr></table>
<p>No row is good at everything, and that's not an accident. <strong>The RUM conjecture</strong> says that you can optimize two of Read, Update (write) and Memory/space amplification, never all three. A B-tree favors reads. Leveled LSM favors reads and space and pays with writes. Size-tiered favors writes.</p>
<p>Which of these are you running? You may not have been asked when you chose the database.</p>`,
        he: `<p>LSM tree אף פעם לא עורך קובץ. עקוב אחרי כתיבה, ואחריה קריאה:</p>
<ol><li>הכתיבה נוספת בסוף ה-commit log (WAL) ונכנסת ל-<strong>memtable</strong>, מבנה ממוין בזיכרון, בדרך כלל skiplist. ואז היא מאושרת, בלי שום random I/O.</li>
<li>כשה-memtable מלא (למשל 64 MB), הוא מוקפא ונכתב לדיסק כקובץ ממוין שלא משתנה: <strong>SSTable</strong>. updates ו-deletes הם פשוט רשומות חדשות יותר, ו-delete כותב סימון שנקרא <strong>tombstone</strong>.</li>
<li>ברקע, <strong>compaction</strong> ממזג SSTables (בעצם merge-sort). הוא שומר את הגרסה החדשה ביותר של כל מפתח, וזורק ערכים שנדרסו ו-tombstones שפג תוקפם.</li>
<li>קריאה בודקת את ה-memtable, ואז את ה-SSTables מהחדש לישן. לכל SSTable יש <strong>bloom filter</strong> (בערך 10 ביטים למפתח נותנים בערך 1% false positives) שיכול לענות "בטוח לא כאן" בלי קריאת דיסק, ו-sparse index שאומר איפה בקובץ לחפש.</li></ol>
<p>העלות עברה ל-compaction, ואתה בוחר איך לשלם אותה. "Amp" בטבלה הוא amplification: כמה כותבים, שומרים או קוראים מעבר ל-data שבאמת מעניין אותך.</p>
<table><tr><th>אסטרטגיה</th><th>איך</th><th>Write amp</th><th>Space amp</th><th>Read amp</th></tr>
<tr><td><strong>Leveled</strong> (ברירת המחדל של RocksDB, LCS ב-Cassandra)</td><td>L0 ואז L1..Ln, כל רמה גדולה פי 10 בערך, טווחי מפתחות לא חופפים בכל רמה</td><td>גבוה (פי 10-30)</td><td>נמוך (בערך 1.1)</td><td>נמוך (בערך קובץ אחד לרמה)</td></tr>
<tr><td><strong>Size-tiered</strong> (ברירת המחדל STCS ב-Cassandra)</td><td>ממזגים בערך 4 SSTables בגודל דומה לאחד גדול</td><td>נמוך</td><td>גבוה: compaction גדול צריך זמנית מקום פנוי כמו הקלט שלו (משאירים בערך 50% פנוי)</td><td>גבוה יותר (מפתח יכול להיות בהרבה קבצים)</td></tr>
<tr><td><strong>Time-window</strong> (TWCS)</td><td>bucket לכל חלון זמן, ואז לא נוגעים בו יותר</td><td>נמוך מאוד</td><td>נמוך</td><td>נמוך ל-queries על זמן אחרון</td></tr></table>
<p>אין שורה שטובה בהכול, וזה לא מקרי. <strong>ה-RUM conjecture</strong> אומר שאפשר לאפטם שניים מתוך Read, Update (כתיבה) ו-Memory/space amplification, אף פעם לא את שלושתם. B-tree מעדיף קריאות. LSM מסוג leveled מעדיף קריאות ומקום, ומשלם בכתיבות. size-tiered מעדיף כתיבות.</p>
<p>ומה מכל זה רץ אצלך? ייתכן שאף אחד לא שאל אותך כשבחרת את ה-DB.</p>`
      }
    },
    {
      h: { en: "Which engine are you already running?", he: "איזה מנוע כבר רץ אצלך?" },
      body: {
        en: `<p>Choosing a database means choosing its engine too. Find yours in the first column, and read the structure next to it:</p>
<table><tr><th>Engine</th><th>Structure</th><th>Notes</th></tr>
<tr><td>PostgreSQL</td><td>heap + B-tree indexes</td><td>MVCC in the heap → VACUUM; 8 KB pages</td></tr>
<tr><td>MySQL InnoDB</td><td>clustered B+tree</td><td>16 KB pages, undo log for MVCC, doublewrite buffer</td></tr>
<tr><td>SQLite, SQL Server, Oracle</td><td>B-tree</td><td>classic in-place engines</td></tr>
<tr><td>MongoDB WiredTiger</td><td>B-tree (LSM optional, rarely used)</td><td>document store on a B-tree</td></tr>
<tr><td>RocksDB / LevelDB</td><td>LSM (leveled)</td><td>embedded; under MyRocks, TiKV, Kafka Streams state stores; CockroachDB moved to Pebble, its Go RocksDB-like LSM</td></tr>
<tr><td>Cassandra</td><td>LSM</td><td>STCS default, LCS/TWCS options (UCS in 5.0)</td></tr>
<tr><td>ScyllaDB</td><td>LSM (C++ Cassandra rewrite)</td><td>shard-per-core, incremental compaction (ICS) to cut space amp</td></tr>
<tr><td>HBase, Bigtable</td><td>LSM</td><td>the original Bigtable paper design</td></tr></table>
<p>As a rule, the classic relational databases are B-trees, and the ones that were born for huge write volumes are LSM. RocksDB is worth remembering, because it hides inside many other products. With the structure in hand, strange behavior in production becomes easier to explain.</p>`,
        he: `<p>מי שבוחר DB בוחר גם את המנוע שלו. מצא את שלך בעמודה הראשונה, וקרא לידו את המבנה:</p>
<table><tr><th>מנוע</th><th>מבנה</th><th>הערות</th></tr>
<tr><td>PostgreSQL</td><td>heap + B-tree indexes</td><td>MVCC בתוך ה-heap ← VACUUM; דפים של 8 KB</td></tr>
<tr><td>MySQL InnoDB</td><td>clustered B+tree</td><td>דפים של 16 KB, undo log בשביל MVCC, doublewrite buffer</td></tr>
<tr><td>SQLite, SQL Server, Oracle</td><td>B-tree</td><td>מנועים קלאסיים שמעדכנים במקום</td></tr>
<tr><td>MongoDB WiredTiger</td><td>B-tree (LSM אופציונלי, כמעט לא בשימוש)</td><td>document store מעל B-tree</td></tr>
<tr><td>RocksDB / LevelDB</td><td>LSM (leveled)</td><td>embedded; מתחת ל-MyRocks, TiKV, state stores של Kafka Streams; CockroachDB עבר ל-Pebble, LSM דמוי RocksDB שכתוב ב-Go</td></tr>
<tr><td>Cassandra</td><td>LSM</td><td>STCS כברירת מחדל, אופציות LCS/TWCS (UCS בגרסה 5.0)</td></tr>
<tr><td>ScyllaDB</td><td>LSM (Cassandra שנכתב מחדש ב-C++)</td><td>shard-per-core, incremental compaction (ICS) כדי להוריד space amp</td></tr>
<tr><td>HBase, Bigtable</td><td>LSM</td><td>העיצוב המקורי ממאמר ה-Bigtable</td></tr></table>
<p>ככלל, ה-databases הרלציוניים הקלאסיים הם B-tree, ואלה שנולדו בשביל נפחי כתיבה עצומים הם LSM. את RocksDB כדאי לזכור, כי הוא מתחבא בתוך הרבה מוצרים אחרים. כשהמבנה ביד, קל יותר להסביר התנהגויות מוזרות בפרודקשן.</p>`
      }
    },
    {
      h: { en: "Six complaints, explained by the engine", he: "שש תלונות, וההסבר של המנוע" },
      body: {
        en: `<p>Here are six complaints that you may hear one day. Before you read each answer, ask yourself which engine it is and where the debt has piled up:</p>
<ul><li><strong>"The Cassandra disk is 55% full and the team panics."</strong> They're right. With STCS, a major compaction can temporarily double the space of the files it merges. If the disk runs out in the middle, compaction stops, the number of SSTables climbs and reads slow down: a death spiral.</li>
<li><strong>"Reads got slow but nothing changed."</strong> LSM compaction is falling behind (pending compactions are climbing), so each read touches more SSTables. Or the partition is full of tombstones. Cassandra warns at 1,000 tombstones scanned per query and aborts at 100,000 (<code>tombstone_failure_threshold</code>), and tombstones live for at least <code>gc_grace_seconds</code> (10 days by default).</li>
<li><strong>"RocksDB has write stalls."</strong> There are too many files in L0 (slowdown at 20, stop at 36 by default), because compaction can't keep up with the ingest. Latency rises in waves.</li>
<li><strong>"The Postgres table is 40 GB but holds 8 GB of data."</strong> These are the dead tuples of MVCC (bloat). They come from heavy updates, with an autovacuum that can't keep up or is blocked by a long-running transaction.</li>
<li><strong>"The MySQL insert rate collapsed after we switched to UUID keys."</strong> A clustered B+tree with random keys means page splits and buffer pool misses. UUIDv7 or a bigint primary key fixes it.</li>
<li><strong>"Commit latency doubled after moving to a different disk."</strong> It's the latency of fsync. Check <code>pg_stat_wal</code> (<code>wal_sync_time</code>; since Postgres 18 these columns are in <code>pg_stat_io</code>) or w_await in <code>iostat -x</code> on the WAL device.</li></ul>
<blockquote>💡 Real world: choose LSM for write-heavy, append-mostly, key-value-ish workloads (events, time series, messaging, counters) and B-tree for mixed OLTP with range scans, secondary indexes and transactions. Then size disk and IOPS for compaction, not only for data.</blockquote>
<p>So the two teams from the opening met the same law from both sides. A B-tree does the sorting while you write, and random keys make that expensive. An LSM tree postpones the sorting, and needs free disk for the day it catches up.</p>
<p>Remember: a B-tree pays at write time, LSM pays later with interest, and out of read, update and space you choose two. To see what a B-tree does for your queries, continue to <a href="#/lesson/db-indexes">indexes</a>. To work with an LSM database in practice, go to <a href="#/lesson/db-wide-column-kv">DynamoDB and Cassandra</a>.</p>`,
        he: `<p>הנה שש תלונות שאולי תשמע יום אחד. לפני שאתה קורא כל תשובה, שאל את עצמך איזה מנוע זה ואיפה נערם החוב:</p>
<ul><li><strong>"הדיסק של Cassandra ב-55% והצוות בפאניקה."</strong> הצוות צודק. עם STCS, compaction גדול יכול להכפיל זמנית את המקום של הקבצים שהוא ממזג. אם הדיסק נגמר באמצע, ה-compaction נעצר, מספר ה-SSTables עולה והקריאות מאטות: ספירלת מוות.</li>
<li><strong>"הקריאות האטו אבל כלום לא השתנה."</strong> ה-compaction של ה-LSM מפגר (ה-pending compactions עולים), ולכן כל קריאה נוגעת ביותר SSTables. או שה-partition מלא ב-tombstones. Cassandra מזהירה ב-1,000 tombstones שנסרקו ב-query ומבטלת ב-100,000 (<code>tombstone_failure_threshold</code>), ו-tombstones חיים לפחות <code>gc_grace_seconds</code> (10 ימים כברירת מחדל).</li>
<li><strong>"יש write stalls ב-RocksDB."</strong> יש יותר מדי קבצים ב-L0 (האטה ב-20, עצירה ב-36 כברירת מחדל), כי ה-compaction לא עומד בקצב ה-ingest. ה-latency קופץ בגלים.</li>
<li><strong>"טבלת Postgres שוקלת 40 GB אבל יש בה 8 GB של data."</strong> אלה ה-dead tuples של MVCC (bloat). הם מגיעים מהרבה updates, עם autovacuum שלא עומד בקצב או חסום על ידי טרנזקציה ארוכה.</li>
<li><strong>"קצב ה-inserts ב-MySQL קרס אחרי שעברנו למפתחות UUID."</strong> clustered B+tree עם מפתחות אקראיים פירושו page splits ו-misses ב-buffer pool. UUIDv7 או primary key מסוג bigint פותר את זה.</li>
<li><strong>"ה-latency של commit הוכפל אחרי מעבר לדיסק אחר."</strong> זה ה-latency של fsync. בדוק את <code>pg_stat_wal</code> (<code>wal_sync_time</code>; מאז Postgres 18 העמודות האלה נמצאות ב-<code>pg_stat_io</code>) או את w_await ב-<code>iostat -x</code> על דיסק ה-WAL.</li></ul>
<blockquote>💡 מהשטח: בוחרים LSM ל-workloads כבדי כתיבה, בעיקר append, בסגנון key-value (אירועים, time series, messaging, counters), ו-B-tree ל-OLTP מעורב עם range scans, secondary indexes וטרנזקציות. ואז מתכננים דיסק ו-IOPS גם ל-compaction, לא רק ל-data.</blockquote>
<p>אז שני הצוותים מההתחלה פגשו את אותו חוק משני הצדדים. B-tree ממיין בזמן הכתיבה, ומפתחות אקראיים מייקרים את זה. LSM tree דוחה את המיון, וצריך דיסק פנוי ליום שבו הוא משלים את הפער.</p>
<p>זכור: B-tree משלם בזמן הכתיבה, LSM משלם אחר כך עם ריבית, ומתוך קריאה, עדכון ומקום בוחרים שניים. כדי לראות מה B-tree עושה ל-queries שלך, המשך לשיעור על <a href="#/lesson/db-indexes">indexes</a>. כדי לעבוד עם LSM בפועל, עבור ל-<a href="#/lesson/db-wide-column-kv">DynamoDB ו-Cassandra</a>.</p>`
      }
    }
  ],
  diagram: `B-TREE (Postgres / InnoDB)                LSM TREE (RocksDB / Cassandra)
                                           write -> WAL (append) -> MEMTABLE (RAM, sorted)
            [root]                                                     | flush (64MB)
         /    |    \\                                                  v
     [int]  [int]  [int]      in-place      L0: [sst][sst][sst]   (overlapping)
     / | \\                    update of           | compaction
  [leaf][leaf][leaf] <- 8/16KB page         L1: [sst|sst|sst]          10x
                                            L2: [sst|sst|sst|sst|...]  10x
  read: 3-4 page hops                       read: memtable -> bloom? -> L0..Ln
  write: random page I/O + WAL              write: sequential, pays later in compaction

  RUM: pick 2 of  Read amp | Update(write) amp | Memory/space amp`,
  handsOn: [
    { cmd: "psql -c \"SELECT relname, n_live_tup, n_dead_tup, last_autovacuum FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 5;\"", what: { en: "See MVCC dead tuples (the B-tree/heap engine's debt) and whether autovacuum keeps up.", he: "רואה dead tuples של MVCC (החוב של מנוע ה-heap/B-tree) והאם autovacuum עומד בקצב." } },
    { cmd: "nodetool tablestats shop.events | grep -E 'SSTable count|Space used|Bloom filter false ratio|Tombstone'", what: { en: "Cassandra: SSTables per table, space, bloom filter false-positive ratio, tombstones scanned.", he: "Cassandra: כמה SSTables לכל טבלה, מקום, יחס false positives של bloom filter, tombstones שנסרקו." } },
    { cmd: "nodetool compactionstats -H", what: { en: "Pending compactions — the LSM debt counter. Climbing steadily means reads will degrade.", he: "Pending compactions — מונה החוב של ה-LSM. עלייה קבועה אומרת שהקריאות יידרדרו." } },
    { cmd: "mysql -e \"SHOW ENGINE INNODB STATUS\\G\" | grep -A12 'BUFFER POOL AND MEMORY'", what: { en: "InnoDB buffer pool size, free/dirty pages and hit rate.", he: "גודל ה-buffer pool של InnoDB, דפים פנויים/מלוכלכים ו-hit rate." } },
    { cmd: "iostat -x 1 5", what: { en: "Watch w_await and %util on the WAL/data disks — fsync latency is commit latency.", he: "עוקב אחרי w_await ו-%util על דיסקי ה-WAL וה-data — latency של fsync הוא latency של commit." } }
  ],
  mnemonic: {
    en: "\"B-tree pays at write time, LSM pays later with interest (compaction).\" And RUM: Read, Update, Memory — pick two.",
    he: "\"B-tree משלם בזמן הכתיבה, LSM משלם אחר כך עם ריבית (compaction).\" ו-RUM: Read, Update, Memory — בוחרים שניים."
  },
  pitfalls: [
    { en: "Running Cassandra/STCS disks above ~50-60% full — a big compaction has no room, compaction stops and reads degrade until the node falls over.", he: "להריץ דיסקים של Cassandra/STCS מעל בערך 50-60% — ל-compaction גדול אין מקום, ה-compaction נעצר והקריאות מידרדרות עד שה-node נופל." },
    { en: "Using deletes as a queue in an LSM store (insert, process, delete) — tombstones pile up and every read scans thousands of them.", he: "להשתמש ב-deletes כתור ב-LSM store (insert, עיבוד, delete) — tombstones נערמים וכל קריאה סורקת אלפים מהם." },
    { en: "Random UUIDv4 primary keys on InnoDB — clustered index page splits, larger indexes and much lower insert throughput than sequential keys.", he: "Primary keys מסוג UUIDv4 אקראי על InnoDB — page splits ב-clustered index, indexes גדולים יותר ו-throughput של inserts נמוך בהרבה ממפתחות סדרתיים." },
    { en: "Disabling fsync (fsync=off, innodb_flush_log_at_trx_commit=0) for a benchmark and forgetting it in prod — the first power loss corrupts or loses committed data.", he: "לכבות fsync (fsync=off, innodb_flush_log_at_trx_commit=0) בשביל benchmark ולשכוח את זה בפרודקשן — הנפילה הראשונה של חשמל משחיתה או מאבדת data שכבר עשה commit." }
  ],
  interview: [
    {
      q: { en: "Why do LSM trees handle writes better than B-trees, and what do they pay for it?", he: "למה LSM trees מתמודדים עם כתיבות טוב יותר מ-B-trees, ועל מה הם משלמים?" },
      a: {
        en: "LSM turns every write into a sequential WAL append plus an in-memory insert; disk writes happen as large sequential flushes, so no random page I/O at commit time. The bill comes later: compaction rewrites the data several times (write amplification 10-30x for leveled), reads may check several SSTables (mitigated by bloom filters and leveled compaction), and space amplification (obsolete versions, tombstones, compaction headroom). Compaction also competes for disk I/O with foreground traffic, causing latency waves.",
        he: "LSM הופך כל כתיבה ל-append סדרתי ל-WAL ועוד insert בזיכרון; כתיבות לדיסק קורות כ-flushes גדולים וסדרתיים, אז אין random page I/O בזמן commit. החשבון מגיע אחר כך: compaction כותב את ה-data מחדש כמה פעמים (write amplification של פי 10-30 ב-leveled), קריאות אולי בודקות כמה SSTables (מתמתן עם bloom filters ו-leveled compaction), ו-space amplification (גרסאות ישנות, tombstones, מרווח ל-compaction). ה-compaction גם מתחרה על I/O של הדיסק עם התעבורה הרגילה, וזה יוצר גלים של latency."
      }
    },
    {
      q: { en: "What does innodb_flush_log_at_trx_commit=2 trade, exactly?", he: "על מה בדיוק innodb_flush_log_at_trx_commit=2 מוותר?" },
      a: {
        en: "With 1, InnoDB writes and fsyncs the redo log on every commit — fully durable. With 2, it writes to the OS page cache on every commit but fsyncs about once per second: a mysqld crash loses nothing (the OS still has the data), but an OS crash or power loss can lose up to ~1 second of committed transactions. You gain much lower commit latency and higher throughput. Acceptable for some replicas or rebuildable data, usually not for a primary holding payments.",
        he: "עם 1, InnoDB כותב ועושה fsync ל-redo log בכל commit — עמיד לגמרי. עם 2, הוא כותב ל-page cache של ה-OS בכל commit אבל עושה fsync בערך פעם בשנייה: crash של mysqld לא מאבד כלום (ל-OS עדיין יש את ה-data), אבל crash של ה-OS או נפילת חשמל יכולים לאבד עד בערך שנייה של טרנזקציות שעשו commit. מרוויחים latency של commit נמוך בהרבה ו-throughput גבוה יותר. סביר ל-replicas מסוימים או ל-data שאפשר לבנות מחדש, בדרך כלל לא ל-primary שמחזיק תשלומים."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Which compaction strategy needs the most free disk headroom?", he: "איזו אסטרטגיית compaction צריכה הכי הרבה מרווח דיסק פנוי?" },
      options: [
        { en: "Leveled", he: "Leveled" },
        { en: "Size-tiered", he: "Size-tiered" },
        { en: "Time-window", he: "Time-window" },
        { en: "B-tree page splits", he: "Page splits של B-tree" }
      ],
      answer: 1,
      explain: { en: "Size-tiered merges large similar-sized SSTables into one; until the merge finishes both input and output exist, so a big compaction can temporarily need as much free space as its input — hence the ~50% free rule.", he: "Size-tiered ממזג SSTables גדולים בגודל דומה לאחד; עד שהמיזוג נגמר גם הקלט וגם הפלט קיימים, אז compaction גדול יכול לצטרך זמנית מקום פנוי כמו הקלט שלו — מכאן הכלל של בערך 50% פנוי." }
    },
    {
      q: { en: "What does a bloom filter on an SSTable tell you?", he: "מה bloom filter על SSTable אומר לך?" },
      options: [
        { en: "The exact offset of a key in the file", he: "את ה-offset המדויק של מפתח בקובץ" },
        { en: "That a key is definitely NOT in the file, or MAYBE is", he: "שמפתח בטוח לא בקובץ, או אולי כן" },
        { en: "That a key is definitely in the file", he: "שמפתח בטוח נמצא בקובץ" },
        { en: "How many versions of a key exist", he: "כמה גרסאות של מפתח קיימות" }
      ],
      answer: 1,
      explain: { en: "Bloom filters have no false negatives but some false positives (~1% at 10 bits/key), so they let reads skip SSTables that cannot contain the key.", he: "ל-bloom filters אין false negatives אבל יש קצת false positives (בערך 1% ב-10 ביטים למפתח), אז הם מאפשרים לקריאות לדלג על SSTables שלא יכולים להכיל את המפתח." }
    },
    {
      q: { en: "A Postgres table that gets millions of UPDATEs per hour keeps growing although the row count is stable. Why?", he: "טבלת Postgres שמקבלת מיליוני UPDATEs בשעה ממשיכה לגדול למרות שמספר השורות יציב. למה?" },
      options: [
        { en: "B-tree page splits", he: "Page splits של B-tree" },
        { en: "MVCC writes new tuple versions; dead tuples accumulate faster than (auto)vacuum reclaims them", he: "MVCC כותב גרסאות tuple חדשות; dead tuples מצטברים מהר יותר ממה ש-(auto)vacuum מפנה" },
        { en: "WAL files are stored inside the table", he: "קבצי WAL נשמרים בתוך הטבלה" },
        { en: "Compaction is falling behind", he: "ה-compaction מפגר" }
      ],
      answer: 1,
      explain: { en: "Postgres updates are delete+insert of tuple versions in the heap. If autovacuum is too slow or blocked by a long transaction, bloat grows. Compaction is an LSM concept.", he: "UPDATE ב-Postgres הוא delete+insert של גרסאות tuple ב-heap. אם autovacuum איטי מדי או חסום על ידי טרנזקציה ארוכה, ה-bloat גדל. Compaction זה מושג של LSM." }
    },
    {
      q: { en: "Why do InnoDB tables with random UUIDv4 primary keys insert slower than with auto-increment keys?", he: "למה טבלאות InnoDB עם primary keys מסוג UUIDv4 אקראי מכניסות שורות לאט יותר מאשר עם auto-increment?" },
      options: [
        { en: "UUIDs are longer strings to parse", he: "UUIDs הם מחרוזות ארוכות לפענוח" },
        { en: "The table is clustered on the PK, so random keys hit random leaf pages, causing page splits and cache misses", he: "הטבלה מסודרת (clustered) לפי ה-PK, אז מפתחות אקראיים פוגעים בדפי עלים אקראיים וגורמים ל-page splits ו-cache misses" },
        { en: "InnoDB fsyncs twice for UUIDs", he: "InnoDB עושה fsync פעמיים ל-UUIDs" },
        { en: "Bloom filters don't work with UUIDs", he: "Bloom filters לא עובדים עם UUIDs" }
      ],
      answer: 1,
      explain: { en: "Sequential keys append to the right-most leaf (hot in cache); random keys scatter writes across the whole B+tree. UUIDv7 keeps uniqueness while being time-ordered.", he: "מפתחות סדרתיים מוסיפים לעלה הימני ביותר (חם ב-cache); מפתחות אקראיים מפזרים כתיבות על כל ה-B+tree. UUIDv7 שומר על ייחודיות ובנוסף מסודר לפי זמן." }
    }
  ],
  related: ["db-indexes", "infra-data-structures", "db-replication", "pr-db-landscape", "db-sql-vs-nosql"]
});

// ---------------------------------------------------------------------------
// 4. Search engines
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-search-engines",
  track: "data",
  order: 37,
  icon: "🔎",
  level: 2,
  minutes: 16,
  title: { en: "Search Engines: Elasticsearch & OpenSearch", he: "מנועי חיפוש: Elasticsearch ו-OpenSearch" },
  tldr: {
    en: "Elasticsearch/OpenSearch is an inverted index split into Lucene segments across shards: size shards at 10-50 GB, control mappings, understand that writes become searchable only after refresh (~1s), and keep it a derived copy fed from your real database.",
    he: "Elasticsearch/OpenSearch הוא inverted index שמחולק ל-segments של Lucene על פני shards: מכוונים shards ל-10-50 GB, שולטים ב-mappings, מבינים שכתיבות נהיות ניתנות לחיפוש רק אחרי refresh (בערך שנייה), ומשאירים אותו עותק נגזר שמוזן מה-DB האמיתי."
  },
  intro: {
    en: `<p>The shop's search box runs <code>LIKE '%running shoes%'</code> on the products table. It's slow, it doesn't find "run" or "shoe", and the best match appears on page three. Someone suggests Elasticsearch, and a week later search is fast and smart.</p>
<p>Then the questions begin. A product was added, and the search doesn't find it. The cluster turned yellow, and nobody knows if that's bad. And now that all the products are in there, do we still need Postgres? We'll answer all three, by looking at how a search engine stores text, how it spreads it over machines, and how it keeps up with the real database.</p>`,
    he: `<p>תיבת החיפוש של החנות מריצה <code>LIKE '%running shoes%'</code> על טבלת המוצרים. היא איטית, לא מוצאת "run" או "shoe", וההתאמה הטובה ביותר מופיעה בעמוד השלישי. מישהו מציע Elasticsearch, ושבוע אחר כך החיפוש מהיר וחכם.</p>
<p>ואז מתחילות השאלות. הוסיפו מוצר, והחיפוש לא מוצא אותו. ה-cluster נהיה צהוב, ואף אחד לא יודע אם זה רע. ואם כל המוצרים כבר שם, האם עדיין צריך Postgres? נענה על שלושתן, דרך השאלות איך מנוע חיפוש שומר טקסט, איך הוא מפזר אותו בין מכונות, ואיך הוא מתעדכן מה-DB האמיתי.</p>`
  },
  analogy: {
    en: "An inverted index is the index at the back of a textbook: instead of reading every page to find 'Kubernetes', you look up the word and get page numbers 12, 87, 203. Lucene segments are printed appendices — you never edit a printed one, you print a new one and occasionally rebind several into one volume (merge).",
    he: "Inverted index זה האינדקס בסוף ספר לימוד: במקום לקרוא כל עמוד כדי למצוא 'Kubernetes', מחפשים את המילה ומקבלים עמודים 12, 87, 203. Segments של Lucene הם נספחים מודפסים — אף פעם לא עורכים נספח מודפס, מדפיסים חדש ומדי פעם כורכים כמה מהם לכרך אחד (merge)."
  },
  sections: [
    {
      h: { en: "From words to documents: the inverted index", he: "ממילים למסמכים: ה-inverted index" },
      body: {
        en: `<p>A relational index maps row → value. An <strong>inverted index</strong> turns this around and maps each <strong>term → posting list</strong>: the documents that contain it, how often and where. Two tiny documents are enough to see it:</p>
<pre>doc1: "Pod stuck in CrashLoopBackOff"
doc2: "Pod pending: insufficient cpu"

term              postings
pod           -&gt;  [1, 2]
stuck         -&gt;  [1]
crashloopbackoff -&gt; [1]
pending       -&gt;  [2]
insufficient  -&gt;  [2]
cpu           -&gt;  [2]</pre>
<p>To find "pod", the engine reads one line of this list. It never opens the documents themselves.</p>
<p>The terms come from an <strong>analyzer</strong>, which works in stages: character filters (strip HTML) → a <strong>tokenizer</strong> (split into tokens) → token filters (lowercase, stop words, stemming "running"→"run", synonyms). The same analyzer runs on the query, and so "PODS" matches "pod".</p>
<p>The schema of an index is called a <strong>mapping</strong>, and one choice in it matters more than the others. A <code>text</code> field is analyzed for full-text search. A <code>keyword</code> field is stored as one exact term, for filters, aggregations and sorting (it's backed by doc values on disk). In the next sample, notice that <code>title</code> gets both:</p>
<pre>PUT orders
{ "settings": { "number_of_shards": 3, "number_of_replicas": 1, "refresh_interval": "1s" },
  "mappings": {
    "dynamic": "strict",
    "properties": {
      "title":    { "type": "text", "analyzer": "english",
                    "fields": { "raw": { "type": "keyword" } } },
      "status":   { "type": "keyword" },
      "total":    { "type": "scaled_float", "scaling_factor": 100 },
      "created":  { "type": "date" },
      "attrs":    { "type": "flattened" }
  } } }</pre>
<p>You search in <code>title</code> and sort by <code>title.raw</code>. Swap the two types by mistake, and either the search or the aggregations break.</p>
<p>The setting <code>"dynamic": "strict"</code> is there for a reason. With dynamic mapping on, every new JSON key becomes a field in the cluster state. Log lines with keys that users invent (<code>headers.x-custom-123</code>) create thousands of fields. This is a <strong>mapping explosion</strong>: at the default <code>index.mapping.total_fields.limit</code> = 1000, documents are rejected, and the huge cluster state slows the master. Use <code>"dynamic": "strict"</code> (or <code>false</code>), and the <code>flattened</code> type for arbitrary key/value bags.</p>
<p>Think about types in advance, because changing one requires a <strong>reindex</strong> into a new index (behind an alias). And now to the product that was added and can't be found.</p>`,
        he: `<p>index רלציוני ממפה שורה ← ערך. <strong>Inverted index</strong> הופך את זה, וממפה כל <strong>term → posting list</strong>: המסמכים שמכילים אותו, כמה פעמים ואיפה. מספיקים שני מסמכים קטנטנים כדי לראות את זה:</p>
<pre>doc1: "Pod stuck in CrashLoopBackOff"
doc2: "Pod pending: insufficient cpu"

term              postings
pod           -&gt;  [1, 2]
stuck         -&gt;  [1]
crashloopbackoff -&gt; [1]
pending       -&gt;  [2]
insufficient  -&gt;  [2]
cpu           -&gt;  [2]</pre>
<p>כדי למצוא "pod", המנוע קורא שורה אחת מהרשימה הזאת. את המסמכים עצמם הוא בכלל לא פותח.</p>
<p>ה-terms מגיעים מ-<strong>analyzer</strong>, שעובד בשלבים: character filters (מורידים HTML) ← <strong>tokenizer</strong> (פיצול ל-tokens) ← token filters (lowercase, stop words, stemming של "running"←"run", synonyms). אותו analyzer רץ גם על ה-query, ולכן "PODS" תואם ל-"pod".</p>
<p>ה-schema של index נקרא <strong>mapping</strong>, ובחירה אחת בו חשובה מהאחרות. שדה <code>text</code> עובר ניתוח בשביל full-text search. שדה <code>keyword</code> נשמר כ-term מדויק אחד, בשביל filters, aggregations ומיון (הוא מגובה ב-doc values על הדיסק). שים לב בדוגמה הבאה ש-<code>title</code> מקבל את שניהם:</p>
<pre>PUT orders
{ "settings": { "number_of_shards": 3, "number_of_replicas": 1, "refresh_interval": "1s" },
  "mappings": {
    "dynamic": "strict",
    "properties": {
      "title":    { "type": "text", "analyzer": "english",
                    "fields": { "raw": { "type": "keyword" } } },
      "status":   { "type": "keyword" },
      "total":    { "type": "scaled_float", "scaling_factor": 100 },
      "created":  { "type": "date" },
      "attrs":    { "type": "flattened" }
  } } }</pre>
<p>מחפשים ב-<code>title</code> וממיינים לפי <code>title.raw</code>. אם מתבלבלים בין שני הטיפוסים, או החיפוש או ה-aggregations נשברים.</p>
<p>ההגדרה <code>"dynamic": "strict"</code> לא נמצאת שם במקרה. כש-dynamic mapping דלוק, כל מפתח JSON חדש הופך לשדה ב-cluster state. שורות log עם מפתחות שמשתמשים ממציאים (<code>headers.x-custom-123</code>) יוצרות אלפי שדות. זה <strong>mapping explosion</strong>: ב-limit הדיפולטי, <code>index.mapping.total_fields.limit</code> = 1000, מסמכים נדחים, וה-cluster state הענק מאט את ה-master. השתמש ב-<code>"dynamic": "strict"</code> (או <code>false</code>), ובטיפוס <code>flattened</code> לאוספים שרירותיים של key/value.</p>
<p>חשוב על הטיפוסים מראש, כי שינוי של אחד מהם דורש <strong>reindex</strong> ל-index חדש (מאחורי alias). ועכשיו למוצר שהוסיפו ולא מוצאים.</p>`
      }
    },
    {
      h: { en: "I indexed it, so why can't I find it?", he: "עשיתי לו index, אז למה הוא לא נמצא?" },
      body: {
        en: `<p>Elasticsearch stores data in shards, and each shard is a Lucene index made of <strong>segments</strong>: small files that never change after they're written. A new document goes through four stages:</p>
<ol><li>It enters an indexing buffer in memory, and is appended to the <strong>translog</strong>. This is the durability log, and by default it's fsynced on every request (<code>index.translog.durability: request</code>).</li>
<li>A <strong>refresh</strong>, every 1s by default, writes the buffer as a small new segment into the OS cache and opens it for search. Until then the document is safe but invisible. That's why ES is called <em>near-real-time</em>. (An index that nobody has searched for 30s skips the scheduled refreshes: <code>index.search.idle.after</code>.)</li>
<li>A <strong>flush</strong> is a Lucene commit: it fsyncs the segments to disk and trims the translog.</li>
<li><strong>Merges</strong> combine many small segments into bigger ones in the background. Deletes and updates only mark documents as deleted (an update is a delete and a new document), and the space is reclaimed at merge time.</li></ol>
<p>So the missing product was simply waiting for the next refresh. Refreshes also cost work, and when you load a lot of data it pays to turn them off for a while:</p>
<pre># bulk load 2 billion docs faster: no refreshes, no replicas, then restore
PUT logs-reindex/_settings { "index": { "refresh_interval": "-1", "number_of_replicas": 0 } }
# ... _bulk in 5-15 MB batches ...
PUT logs-reindex/_settings { "index": { "refresh_interval": "1s", "number_of_replicas": 1 } }

# read-only old index: merge down to 1 segment (never on indices still being written)
POST logs-2026.10/_forcemerge?max_num_segments=1</pre>
<p>The last command merges an old index into one segment, which makes it smaller and faster to search. Do it only on an index that's no longer written to.</p>
<blockquote>⚠️ Production tip: "I indexed it but GET-search returns nothing" in a test is refresh, not a bug. In tests use <code>?refresh=wait_for</code>; in production don't set <code>refresh=true</code> on every write — it creates a tiny segment per request and merges eat your CPU.</blockquote>
<p>All of this happens inside one shard. How many of them should you have?</p>`,
        he: `<p>Elasticsearch שומר data ב-shards, וכל shard הוא Lucene index שבנוי מ-<strong>segments</strong>: קבצים קטנים שלא משתנים אחרי שנכתבו. מסמך חדש עובר ארבעה שלבים:</p>
<ol><li>הוא נכנס ל-indexing buffer בזיכרון, ונוסף ל-<strong>translog</strong>. זה ה-log שמבטיח עמידות, וכברירת מחדל עושים לו fsync בכל request (<code>index.translog.durability: request</code>).</li>
<li><strong>Refresh</strong>, כברירת מחדל כל שנייה, כותב את ה-buffer כ-segment קטן וחדש ל-cache של מערכת ההפעלה ופותח אותו לחיפוש. עד אז המסמך בטוח אבל לא נראה. בגלל זה אומרים ש-ES הוא <em>near-real-time</em>. (index שלא חיפשו בו 30 שניות מדלג על ה-refreshes המתוזמנים: <code>index.search.idle.after</code>.)</li>
<li><strong>Flush</strong> הוא commit של Lucene: הוא עושה fsync ל-segments בדיסק ומקצץ את ה-translog.</li>
<li><strong>Merges</strong> מאחדים ברקע הרבה segments קטנים לגדולים יותר. deletes ו-updates רק מסמנים מסמכים כמחוקים (update הוא delete ועוד מסמך חדש), והמקום מתפנה בזמן ה-merge.</li></ol>
<p>אז המוצר החסר פשוט חיכה ל-refresh הבא. גם ה-refreshes עצמם עולים בעבודה, וכשטוענים הרבה data משתלם לכבות אותם לזמן מה:</p>
<pre># bulk load 2 billion docs faster: no refreshes, no replicas, then restore
PUT logs-reindex/_settings { "index": { "refresh_interval": "-1", "number_of_replicas": 0 } }
# ... _bulk in 5-15 MB batches ...
PUT logs-reindex/_settings { "index": { "refresh_interval": "1s", "number_of_replicas": 1 } }

# read-only old index: merge down to 1 segment (never on indices still being written)
POST logs-2026.10/_forcemerge?max_num_segments=1</pre>
<p>הפקודה האחרונה ממזגת index ישן ל-segment אחד, וכך הוא קטן יותר ומהיר יותר לחיפוש. עשה את זה רק ב-index שכבר לא כותבים אליו.</p>
<blockquote>⚠️ טיפ לפרודקשן: "עשיתי index אבל החיפוש לא מחזיר כלום" בטסט זה refresh, לא באג. בטסטים משתמשים ב-<code>?refresh=wait_for</code>; בפרודקשן לא שמים <code>refresh=true</code> על כל כתיבה — זה יוצר segment קטנטן לכל request וה-merges אוכלים לך את ה-CPU.</blockquote>
<p>כל זה קורה בתוך shard אחד. כמה כאלה כדאי שיהיו?</p>`
      }
    },
    {
      h: { en: "How many shards?", he: "כמה shards?" },
      body: {
        en: `<p>An index is split into <strong>primary shards</strong>. Their number is fixed at creation, and you can change it only with <code>_split</code>, <code>_shrink</code> or a reindex. Each primary has N <strong>replicas</strong> on other nodes, for high availability and for read throughput.</p>
<p>It's tempting to create many shards, just in case. But every shard costs heap, file handles and entries in the cluster state, and every search goes out to one copy of every shard. Three rules keep the number sane:</p>
<ul><li><strong>Target 10-50 GB per shard</strong> (the lower end for heavy search, up to 50 GB for logs), and under ~200M documents per shard.</li>
<li>Avoid <strong>oversharding</strong>, the most common ES performance problem: thousands of tiny shards, such as daily indices × 5 shards × 3 years. The older rule of thumb is at most ~20 shards per GB of JVM heap.</li>
<li>Keep the JVM heap ≤ 50% of RAM, since the rest serves as OS cache for the segments, and below ~31 GB, to keep compressed object pointers.</li></ul>
<p>Here is the whole calculation for a real log cluster. Follow it once, and then replace the first line with your own numbers:</p>
<pre>Sizing example: 200 GB/day of logs, 30 days hot, 1 replica
  primary data:  200 GB × 30 = 6 TB      × 2 (replica) = 12 TB on disk
  + ~15% overhead, keep disk under the 85% watermark  → ~16 TB raw disk
  shards: 200 GB/day ÷ 40 GB ≈ 5 primaries per daily index (or rollover at 40 GB)
          5 × 30 days × 2 copies = 300 shards  → fine for 6-8 data nodes</pre>
<p>Notice that 6 TB of logs turned into 16 TB of disk. The replica doubles it, and the free space isn't waste: as you'll see now, the cluster changes its behavior when a disk fills up.</p>`,
        he: `<p>index מחולק ל-<strong>primary shards</strong>. המספר שלהם נקבע ביצירה, ואפשר לשנות אותו רק עם <code>_split</code>, <code>_shrink</code> או reindex. לכל primary יש N <strong>replicas</strong> על nodes אחרים, בשביל HA ובשביל throughput של קריאות.</p>
<p>מפתה ליצור הרבה shards, ליתר ביטחון. אבל כל shard עולה heap, file handles ורשומות ב-cluster state, וכל חיפוש יוצא לעותק אחד של כל shard. שלושה כללים שומרים על מספר הגיוני:</p>
<ul><li><strong>היעד הוא 10-50 GB ל-shard</strong> (הקצה הנמוך כשיש הרבה חיפושים, עד 50 GB ל-logs), ופחות מבערך 200M מסמכים ל-shard.</li>
<li>הימנע מ-<strong>oversharding</strong>, בעיית הביצועים הכי נפוצה ב-ES: אלפי shards קטנטנים, למשל indices יומיים × 5 shards × 3 שנים. כלל האצבע הישן הוא לכל היותר בערך 20 shards לכל GB של JVM heap.</li>
<li>השאר את ה-JVM heap עד 50% מה-RAM, כי השאר משמש כ-OS cache ל-segments, ומתחת לבערך 31 GB, כדי לשמור על compressed object pointers.</li></ul>
<p>הנה כל החישוב ל-cluster אמיתי של logs. עבור עליו פעם אחת, ואז החלף את השורה הראשונה במספרים שלך:</p>
<pre>Sizing example: 200 GB/day of logs, 30 days hot, 1 replica
  primary data:  200 GB × 30 = 6 TB      × 2 (replica) = 12 TB on disk
  + ~15% overhead, keep disk under the 85% watermark  → ~16 TB raw disk
  shards: 200 GB/day ÷ 40 GB ≈ 5 primaries per daily index (or rollover at 40 GB)
          5 × 30 days × 2 copies = 300 shards  → fine for 6-8 data nodes</pre>
<p>שים לב ש-6 TB של logs הפכו ל-16 TB של דיסק. ה-replica מכפיל, והמקום הפנוי הוא לא בזבוז: כמו שתראה עכשיו, ה-cluster משנה את ההתנהגות שלו כשדיסק מתמלא.</p>`
      }
    },
    {
      h: { en: "The cluster is yellow. Is that bad?", he: "ה-cluster צהוב. זה רע?" },
      body: {
        en: `<p>The color tells you one thing only: whether every shard has found a node to live on.</p>
<table><tr><th>Status</th><th>Meaning</th><th>Impact</th></tr>
<tr><td>🟢 green</td><td>all primaries and replicas assigned</td><td>none</td></tr>
<tr><td>🟡 yellow</td><td>all primaries assigned, ≥1 replica unassigned</td><td>search/write work, but reduced redundancy</td></tr>
<tr><td>🔴 red</td><td>≥1 primary unassigned</td><td>data in that shard unavailable; writes to it fail</td></tr></table>
<p>So yellow means "all the data is here, but a spare copy is missing". Red means that part of the data is missing. In both cases, start with these four commands, and read the third one carefully, because it usually gives you the answer:</p>
<pre>GET _cluster/health?filter_path=status,unassigned_shards,number_of_nodes
GET _cat/shards?v&amp;h=index,shard,prirep,state,node,unassigned.reason&amp;s=state
GET _cluster/allocation/explain          # THE command: tells you why, in English
GET _cat/allocation?v                    # disk per node vs watermarks</pre>
<p><strong>Yellow</strong> usually has one of these causes:</p>
<ul><li>A single-node cluster with <code>number_of_replicas: 1</code>. A replica can never sit on the same node as its primary. Add a node, or set the replicas to 0 (in dev only).</li>
<li>Disk <strong>watermarks</strong>. At 85% (low) the node gets no new shards. At 90% (high) shards are moved away from it. At 95% (flood stage) the indices with a shard there become read-only: <code>index.blocks.read_only_allow_delete</code>. Since 7.4 this is released automatically once usage drops below the high watermark. Free some disk, delete old indices or add nodes.</li>
<li>A node restarted. The replicas recover by themselves after <code>index.unassigned.node_left.delayed_timeout</code> (1m), so just watch.</li></ul>
<p><strong>Red</strong> needs you right away:</p>
<ul><li>The node that holds the only copy of a primary is down → bring it back, and the data returns with it.</li>
<li>Allocation failed after retries (corruption, or max_retries was reached) → fix the cause, and then run <code>POST _cluster/reroute?retry_failed=true</code>.</li>
<li>All the copies are truly lost → restore that index from a snapshot (<code>POST _snapshot/repo/snap/_restore</code>). The last resort is <code>allocate_stale_primary</code> / <code>allocate_empty_primary</code>, through reroute with <code>accept_data_loss: true</code>. The name is honest: you lose data, so try snapshots first.</li></ul>
<p>An index that you can rebuild makes this last case much less scary. That brings us to the third question.</p>`,
        he: `<p>הצבע אומר לך דבר אחד בלבד: האם לכל shard נמצא node לגור בו.</p>
<table><tr><th>סטטוס</th><th>משמעות</th><th>השפעה</th></tr>
<tr><td>🟢 green</td><td>כל ה-primaries וה-replicas מוקצים</td><td>אין</td></tr>
<tr><td>🟡 yellow</td><td>כל ה-primaries מוקצים, לפחות replica אחד לא מוקצה</td><td>חיפוש וכתיבה עובדים, אבל פחות redundancy</td></tr>
<tr><td>🔴 red</td><td>לפחות primary אחד לא מוקצה</td><td>ה-data ב-shard הזה לא זמין; כתיבות אליו נכשלות</td></tr></table>
<p>אז צהוב אומר "כל ה-data כאן, אבל חסר עותק רזרבי". אדום אומר שחלק מה-data חסר. בשני המקרים התחל מארבע הפקודות האלה, וקרא היטב את השלישית, כי בדרך כלל היא נותנת לך את התשובה:</p>
<pre>GET _cluster/health?filter_path=status,unassigned_shards,number_of_nodes
GET _cat/shards?v&amp;h=index,shard,prirep,state,node,unassigned.reason&amp;s=state
GET _cluster/allocation/explain          # THE command: tells you why, in English
GET _cat/allocation?v                    # disk per node vs watermarks</pre>
<p>ל-<strong>yellow</strong> יש בדרך כלל אחת מהסיבות האלה:</p>
<ul><li>cluster של node אחד עם <code>number_of_replicas: 1</code>. replica אף פעם לא יכול לשבת על אותו node כמו ה-primary שלו. הוסף node, או קבע 0 replicas (רק ב-dev).</li>
<li><strong>Watermarks</strong> של דיסק. ב-85% (low) ה-node לא מקבל shards חדשים. ב-90% (high) מזיזים ממנו shards. ב-95% (flood stage) ה-indices שיש להם שם shard נהיים read-only: <code>index.blocks.read_only_allow_delete</code>. מאז 7.4 זה משתחרר אוטומטית כשהשימוש יורד מתחת ל-high watermark. פנה דיסק, מחק indices ישנים או הוסף nodes.</li>
<li>node עשה restart. ה-replicas מתאוששים לבד אחרי <code>index.unassigned.node_left.delayed_timeout</code> (דקה), אז פשוט עקוב.</li></ul>
<p><strong>Red</strong> דורש אותך מיד:</p>
<ul><li>ה-node שמחזיק את העותק היחיד של primary נפל ← החזר אותו, וה-data חוזר איתו.</li>
<li>ההקצאה נכשלה אחרי retries (corruption, או שהגיעו ל-max_retries) ← תקן את הסיבה, ואז הרץ <code>POST _cluster/reroute?retry_failed=true</code>.</li>
<li>כל העותקים באמת אבדו ← שחזר את ה-index מ-snapshot (<code>POST _snapshot/repo/snap/_restore</code>). המוצא האחרון הוא <code>allocate_stale_primary</code> / <code>allocate_empty_primary</code>, דרך reroute עם <code>accept_data_loss: true</code>. השם ישר: מאבדים data, ולכן קודם מנסים snapshots.</li></ul>
<p>index שאפשר לבנות מחדש הופך את המקרה האחרון להרבה פחות מפחיד. וזה מביא אותנו לשאלה השלישית.</p>`
      }
    },
    {
      h: { en: "Good ranking, old logs, and why Postgres stays", he: "דירוג טוב, logs ישנים, ולמה Postgres נשאר" },
      body: {
        en: `<p>First, why does the best match now come first? Search results are scored with <strong>BM25</strong> (the default since ES 5 / Lucene 6), which combines three ideas for each term in the query:</p>
<ul><li><em>Term frequency</em>, with saturation: the 10th "kubernetes" in a document adds little (<code>k1 = 1.2</code>).</li>
<li><em>Inverse document frequency</em>: rare terms weigh more than "the".</li>
<li><em>Field length normalization</em>: a match in a 5-word title beats one in a 5,000-word body (<code>b = 0.75</code>).</li></ul>
<p>You can tune the result with field boosts (<code>title^3</code>) or <code>function_score</code> (recency, popularity), and <code>_explain</code> shows why a document ranked where it did. Put exact conditions in <code>bool.filter</code> and not in <code>must</code>, since filters don't compute a score and are cached.</p>
<p>For logs the problem isn't ranking but age. <strong>ILM</strong> (Index Lifecycle Management; OpenSearch calls it ISM) moves time-based indices through phases, together with a data stream:</p>
<pre>PUT _ilm/policy/logs
{ "policy": { "phases": {
  "hot":    { "actions": { "rollover": { "max_primary_shard_size": "50gb", "max_age": "1d" } } },
  "warm":   { "min_age": "7d",  "actions": { "shrink": { "number_of_shards": 1 }, "forcemerge": { "max_num_segments": 1 } } },
  "cold":   { "min_age": "30d", "actions": { "searchable_snapshot": { "snapshot_repository": "s3-repo" } } },
  "delete": { "min_age": "90d", "actions": { "delete": {} } } } } }</pre>
<p>New data is written to the hot nodes, with fast NVMe. After 7 days it moves to warm nodes, with bigger, cheaper disks, and becomes read-only. Cold and frozen data is backed by snapshots in S3, slow but cheap, and after 90 days the index is deleted.</p>
<p>And do we still need Postgres? Yes. A search engine is <strong>not a primary database</strong>. It has no multi-document transactions, new data is visible only after a refresh, a mapping change needs a reindex, and in edge cases a red cluster can lose writes that were already acknowledged. Treat it as a <em>derived projection that you can rebuild</em>. There are two good ways to feed it, and a safety net:</p>
<ul><li><strong>CDC</strong>: Postgres/MySQL → Debezium → Kafka → sink connector / consumer → ES. The upserts are idempotent, by primary key. Pass the version from the source with <code>version_type=external</code>, so a late event can't overwrite a newer one.</li>
<li><strong>Transactional outbox</strong>: write the row and an outbox event in one DB transaction. A relay publishes the event, and an indexer updates ES. Never "write to the DB, then write to ES" inside the request. One day the second write will fail, and the two will drift apart.</li>
<li>A <strong>full reindex</strong> path, from the DB into a new index, followed by a flip of the alias. It's both your recovery plan and your way to change mappings.</li></ul>
<p>So here are the answers for the shop. The new product appears within a second, after the refresh. Yellow means a spare copy is missing. And Postgres stays the source of truth.</p>
<p>Remember: the search engine is a mirror, not the source. To see how the event pipeline that feeds it works, continue to <a href="#/lesson/arch-event-driven">event-driven architecture</a>. If your search should also understand meaning and not only words, go to <a href="#/lesson/db-vector">vector databases</a>.</p>`,
        he: `<p>קודם כול, למה ההתאמה הטובה ביותר מופיעה עכשיו ראשונה? התוצאות מקבלות ניקוד לפי <strong>BM25</strong> (ברירת המחדל מאז ES 5 / Lucene 6), שמשלב שלושה רעיונות לכל term ב-query:</p>
<ul><li><em>Term frequency</em>, עם רוויה: ה-"kubernetes" העשירי במסמך מוסיף מעט (<code>k1 = 1.2</code>).</li>
<li><em>Inverse document frequency</em>: terms נדירים שוקלים יותר מ-"the".</li>
<li><em>נרמול לפי אורך השדה</em>: התאמה בכותרת של 5 מילים מנצחת התאמה בגוף של 5,000 מילים (<code>b = 0.75</code>).</li></ul>
<p>אפשר לכוונן את התוצאה עם boosts לשדות (<code>title^3</code>) או עם <code>function_score</code> (עדכניות, פופולריות), ו-<code>_explain</code> מראה למה מסמך דורג איפה שדורג. תנאים מדויקים שמים ב-<code>bool.filter</code> ולא ב-<code>must</code>, כי filters לא מחשבים ניקוד ונשמרים ב-cache.</p>
<p>ב-logs הבעיה היא לא דירוג אלא גיל. <strong>ILM</strong> (כלומר Index Lifecycle Management; ב-OpenSearch זה נקרא ISM) מעביר indices מבוססי זמן בין שלבים, יחד עם data stream:</p>
<pre>PUT _ilm/policy/logs
{ "policy": { "phases": {
  "hot":    { "actions": { "rollover": { "max_primary_shard_size": "50gb", "max_age": "1d" } } },
  "warm":   { "min_age": "7d",  "actions": { "shrink": { "number_of_shards": 1 }, "forcemerge": { "max_num_segments": 1 } } },
  "cold":   { "min_age": "30d", "actions": { "searchable_snapshot": { "snapshot_repository": "s3-repo" } } },
  "delete": { "min_age": "90d", "actions": { "delete": {} } } } } }</pre>
<p>data חדש נכתב ל-hot nodes, עם NVMe מהיר. אחרי 7 ימים הוא עובר ל-warm nodes, עם דיסקים גדולים וזולים יותר, ונהיה read-only. data במצב cold או frozen מגובה ב-snapshots ב-S3, איטי אבל זול, ואחרי 90 יום ה-index נמחק.</p>
<p>והאם עדיין צריך Postgres? כן. מנוע חיפוש הוא <strong>לא DB ראשי</strong>. אין בו טרנזקציות על כמה מסמכים, data חדש נראה רק אחרי refresh, שינוי mapping דורש reindex, ובמקרי קצה cluster אדום יכול לאבד כתיבות שכבר אושרו. התייחס אליו כ-<em>projection נגזר שאפשר לבנות מחדש</em>. יש שתי דרכים טובות להזין אותו, ורשת ביטחון אחת:</p>
<ul><li><strong>CDC</strong>: Postgres/MySQL ← Debezium ← Kafka ← sink connector / consumer ← ES. ה-upserts אידמפוטנטיים, לפי primary key. העבר את הגרסה מהמקור עם <code>version_type=external</code>, כדי שאירוע שהגיע באיחור לא ידרוס חדש ממנו.</li>
<li><strong>Transactional outbox</strong>: כותבים את השורה ואירוע outbox באותה טרנזקציה ב-DB. relay מפרסם את האירוע, ו-indexer מעדכן את ES. אף פעם לא "כותבים ל-DB ואז כותבים ל-ES" בתוך ה-request. יום אחד הכתיבה השנייה תיכשל, והשניים יתרחקו זה מזה.</li>
<li>מסלול של <strong>reindex מלא</strong>, מה-DB ל-index חדש, ואחריו העברה של ה-alias. זו גם תוכנית ההתאוששות שלך וגם הדרך לשנות mappings.</li></ul>
<p>אז אלה התשובות לחנות. המוצר החדש מופיע תוך שנייה, אחרי ה-refresh. צהוב אומר שחסר עותק רזרבי. ו-Postgres נשאר מקור האמת.</p>
<p>זכור: מנוע החיפוש הוא מראה, לא המקור. כדי לראות איך עובד ה-pipeline של אירועים שמזין אותו, המשך ל-<a href="#/lesson/arch-event-driven">event-driven architecture</a>. אם החיפוש שלך צריך להבין גם משמעות ולא רק מילים, עבור ל-<a href="#/lesson/db-vector">vector databases</a>.</p>`
      }
    }
  ],
  diagram: `  Postgres --(WAL)--> Debezium --> Kafka --> indexer --> Elasticsearch (alias: orders)
                                                              |
         index "orders-v3"  =  3 primary shards  x  1 replica
         node A: P0 R1       node B: P1 R2       node C: P2 R0
                    |
         each shard = Lucene index:
         write -> buffer + translog --refresh 1s--> new segment (searchable)
                                    --flush-------> fsync segments, trim translog
         [seg][seg][seg][seg] --merge--> [  big seg  ]   (deletes purged here)

  health: green = all assigned | yellow = replica missing | red = PRIMARY missing`,
  handsOn: [
    { cmd: "curl -s 'localhost:9200/_cluster/health?pretty'", what: { en: "Cluster status, active/unassigned shards, nodes — your first look during an incident.", he: "סטטוס ה-cluster, shards פעילים/לא מוקצים, nodes — המבט הראשון באירוע." } },
    { cmd: "curl -s 'localhost:9200/_cluster/allocation/explain?pretty'", what: { en: "Ask the cluster why a shard is unassigned (disk watermark, same-node replica, failed allocation...).", he: "שואל את ה-cluster למה shard לא מוקצה (watermark של דיסק, replica על אותו node, הקצאה שנכשלה...)." } },
    { cmd: "curl -s 'localhost:9200/_cat/indices?v&s=store.size:desc&h=index,health,pri,rep,docs.count,store.size' | head", what: { en: "Biggest indices with shard counts — spot oversharding or a 300 GB single shard.", he: "ה-indices הכי גדולים עם מספר ה-shards — מזהה oversharding או shard בודד של 300 GB." } },
    { cmd: "curl -s -XPOST 'localhost:9200/_analyze?pretty' -H 'Content-Type: application/json' -d '{\"analyzer\":\"english\",\"text\":\"Pods are Running again\"}'", what: { en: "See exactly which tokens an analyzer produces — the root of most 'why doesn't it match' questions.", he: "רואה בדיוק אילו tokens ה-analyzer מייצר — השורש של רוב שאלות ה\"למה זה לא תואם\"." } },
    { cmd: "curl -s 'localhost:9200/_cat/segments/orders?v' | head", what: { en: "Lucene segments per shard: count, size, deleted docs waiting for a merge.", he: "Segments של Lucene לכל shard: כמות, גודל, מסמכים מחוקים שמחכים ל-merge." } }
  ],
  mnemonic: {
    en: "\"Search is a mirror, not the source.\" And the colors: green = all good, yellow = a backup copy is missing, red = real data is missing.",
    he: "\"מנוע חיפוש הוא מראה, לא המקור.\" והצבעים: ירוק = הכול טוב, צהוב = עותק גיבוי חסר, אדום = data אמיתי חסר."
  },
  pitfalls: [
    { en: "Oversharding: daily indices with 5 shards each for 3 years = thousands of tiny shards that waste heap and slow every search. Use rollover by size (~40-50 GB).", he: "Oversharding: indices יומיים עם 5 shards כל אחד במשך 3 שנים = אלפי shards קטנטנים שמבזבזים heap ומאטים כל חיפוש. תשתמש ב-rollover לפי גודל (בערך 40-50 GB)." },
    { en: "Leaving dynamic mapping on for logs with arbitrary keys — mapping explosion, rejected documents at 1000 fields, a bloated cluster state.", he: "להשאיר dynamic mapping דלוק ל-logs עם מפתחות שרירותיים — mapping explosion, מסמכים נדחים ב-1000 שדות, cluster state נפוח." },
    { en: "Using Elasticsearch as the system of record with dual writes from the app — it drifts from the DB and there is no clean way to rebuild it.", he: "להשתמש ב-Elasticsearch כ-system of record עם dual writes מהאפליקציה — הוא מתרחק מה-DB ואין דרך נקייה לבנות אותו מחדש." },
    { en: "Ignoring disk watermarks: at 95% indices go read-only and ingestion silently backs up in Logstash/Kafka.", he: "להתעלם מ-watermarks של דיסק: ב-95% ה-indices נהיים read-only וה-ingestion נערם בשקט ב-Logstash/Kafka." }
  ],
  interview: [
    {
      q: { en: "The cluster is red at 3 AM. Walk me through it.", he: "ה-cluster אדום ב-3 בלילה. תעבור איתי על זה." },
      a: {
        en: "Red means at least one primary shard is unassigned, so part of the data is unavailable. GET _cluster/health to see how many, _cat/shards filtered on UNASSIGNED to see which indices, then _cluster/allocation/explain for the reason. If a node left, get it back (its disk has the data) — replicas will heal. If allocation failed after max retries, fix the cause (disk, corruption) and reroute?retry_failed=true. If the index is a daily log index and all copies are gone, decide with the owner: restore from snapshot, or accept loss for that index. Only then consider allocate_stale_primary with accept_data_loss. Afterwards: why was there no replica on another node/AZ?",
        he: "אדום אומר שלפחות primary shard אחד לא מוקצה, אז חלק מה-data לא זמין. GET _cluster/health כדי לראות כמה, _cat/shards עם סינון על UNASSIGNED כדי לראות אילו indices, ואז _cluster/allocation/explain בשביל הסיבה. אם node נפל — מחזירים אותו (ה-data בדיסק שלו) וה-replicas יתאוששו. אם ההקצאה נכשלה אחרי max retries — מתקנים את הסיבה (דיסק, corruption) ו-reroute?retry_failed=true. אם זה index יומי של logs וכל העותקים אבדו, מחליטים עם הבעלים: שחזור מ-snapshot, או קבלת האובדן ל-index הזה. רק אז שוקלים allocate_stale_primary עם accept_data_loss. אחר כך: למה לא היה replica על node/AZ אחר?"
      }
    },
    {
      q: { en: "How do you keep product search in Elasticsearch in sync with Postgres?", he: "איך שומרים חיפוש מוצרים ב-Elasticsearch מסונכרן עם Postgres?" },
      a: {
        en: "Postgres is the source of truth. Use CDC (Debezium reading the WAL into Kafka) or a transactional outbox; an indexer consumes events and upserts documents by product ID with external versioning so reordering can't overwrite newer data. Deletes become delete events. Monitor lag (Kafka consumer lag, and doc counts vs DB). Keep a full reindex job that builds a new index from Postgres and flips an alias — used for mapping changes and to recover from drift.",
        he: "Postgres הוא מקור האמת. משתמשים ב-CDC (Debezium שקורא את ה-WAL ל-Kafka) או ב-transactional outbox; indexer צורך אירועים ועושה upsert למסמכים לפי product ID עם external versioning, כדי ששינוי סדר לא ידרוס data חדש יותר. Deletes הופכים לאירועי delete. מנטרים lag (consumer lag ב-Kafka, וספירת מסמכים מול ה-DB). שומרים job של reindex מלא שבונה index חדש מ-Postgres ומעביר alias — משמש לשינויי mapping ולהתאוששות מסטייה."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Your cluster is yellow. What is true?", he: "ה-cluster שלך צהוב. מה נכון?" },
      options: [
        { en: "Some data is unavailable for search", he: "חלק מה-data לא זמין לחיפוש" },
        { en: "All primaries are assigned but at least one replica is not", he: "כל ה-primaries מוקצים אבל לפחות replica אחד לא" },
        { en: "The master node is down", he: "ה-master node נפל" },
        { en: "Indexing is blocked", he: "ה-indexing חסום" }
      ],
      answer: 1,
      explain: { en: "Yellow = full data available, reduced redundancy. Red is the one where a primary (real data) is missing.", he: "צהוב = כל ה-data זמין, פחות redundancy. אדום זה המצב שבו primary (data אמיתי) חסר." }
    },
    {
      q: { en: "A test indexes a document and immediately searches for it — sometimes it's not found. Why?", he: "טסט עושה index למסמך ומיד מחפש אותו — לפעמים הוא לא נמצא. למה?" },
      options: [
        { en: "The translog was not fsynced", he: "לא נעשה fsync ל-translog" },
        { en: "The document becomes searchable only after the next refresh (default 1s)", he: "המסמך נהיה ניתן לחיפוש רק אחרי ה-refresh הבא (ברירת מחדל שנייה)" },
        { en: "The replica wasn't assigned", he: "ה-replica לא הוקצה" },
        { en: "BM25 gave it a score of zero", he: "BM25 נתן לו ניקוד אפס" }
      ],
      answer: 1,
      explain: { en: "Elasticsearch is near-real-time: refresh opens new segments for search. Use ?refresh=wait_for in tests instead of forcing refresh on every production write.", he: "Elasticsearch הוא near-real-time: ה-refresh פותח segments חדשים לחיפוש. בטסטים משתמשים ב-?refresh=wait_for במקום לכפות refresh על כל כתיבה בפרודקשן." }
    },
    {
      q: { en: "You ingest 120 GB/day of logs. Which daily index layout is most sensible?", he: "אתה מכניס 120 GB של logs ביום. איזה מבנה index יומי הכי הגיוני?" },
      options: [
        { en: "1 primary shard of 120 GB", he: "Primary shard אחד של 120 GB" },
        { en: "3 primaries (~40 GB each) or rollover at ~40-50 GB per shard", he: "3 primaries (בערך 40 GB כל אחד) או rollover בבערך 40-50 GB ל-shard" },
        { en: "120 primaries of 1 GB", he: "120 primaries של GB אחד" },
        { en: "Number of shards doesn't matter", he: "מספר ה-shards לא משנה" }
      ],
      answer: 1,
      explain: { en: "Aim for 10-50 GB per shard. 120 GB shards recover and rebalance slowly; 1 GB shards waste heap and slow searches (oversharding).", he: "היעד הוא 10-50 GB ל-shard. Shards של 120 GB מתאוששים ומתאזנים לאט; shards של GB אחד מבזבזים heap ומאטים חיפושים (oversharding)." }
    },
    {
      q: { en: "Why should a 'status' field used for filters and aggregations be mapped as keyword rather than text?", he: "למה שדה 'status' שמשמש ל-filters ול-aggregations צריך להיות ממופה כ-keyword ולא כ-text?" },
      options: [
        { en: "keyword fields are analyzed into many tokens", he: "שדות keyword מנותחים להרבה tokens" },
        { en: "keyword stores the exact value as one term with doc values, ideal for exact filters, aggregations and sorting", he: "keyword שומר את הערך המדויק כ-term אחד עם doc values, אידיאלי ל-filters מדויקים, aggregations ומיון" },
        { en: "text fields cannot be stored", he: "שדות text לא יכולים להישמר" },
        { en: "keyword fields use BM25 scoring", he: "שדות keyword משתמשים בניקוד BM25" }
      ],
      answer: 1,
      explain: { en: "text is analyzed (split, lowercased) for full-text search and has no doc values by default; keyword keeps 'PAYMENT_FAILED' intact for term filters and terms aggregations.", he: "text עובר ניתוח (פיצול, lowercase) בשביל full-text search ואין לו doc values כברירת מחדל; keyword שומר את 'PAYMENT_FAILED' שלם בשביל term filters ו-terms aggregations." }
    }
  ],
  related: ["db-indexes", "db-storage-engines", "arch-event-driven", "staff-exactly-once", "obs-logs"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  ["Head block", "Prometheus' in-memory block holding the most recent ~2-3 hours of samples, protected by the WAL and compacted into a persistent 2h block.", "ה-block בזיכרון של Prometheus שמחזיק את השעתיים-שלוש האחרונות של samples, מוגן על ידי ה-WAL ועובר compaction ל-block קבוע של 2h.", "db-time-series"],
  ["Downsampling", "Reducing old time-series data to coarser resolution (e.g. 5m, 1h aggregates) to cut storage and speed up long-range queries, at the cost of short spikes.", "הורדת רזולוציה של data ישן בסדרות זמן (למשל אגרגטים של 5m או שעה) כדי לחסוך storage ולהאיץ queries על טווחים ארוכים, במחיר של spikes קצרים.", "db-time-series"],
  ["Hypertable", "TimescaleDB table that is automatically partitioned by time into chunks, so retention and compression work per chunk.", "טבלה של TimescaleDB שמחולקת אוטומטית לפי זמן ל-chunks, כך ש-retention ודחיסה עובדים לכל chunk.", "db-time-series"],
  ["Side-by-side restore", "Restoring a backup into a new instance or database next to production instead of over it, so prod stays intact for comparison, merge-back and fallback.", "שחזור backup ל-instance או DB חדש ליד פרודקשן במקום עליו, כך שפרודקשן נשאר שלם להשוואה, למיזוג חזרה ול-fallback.", "db-restore-runbook"],
  ["recovery_target_time", "Postgres setting that tells point-in-time recovery when to stop replaying WAL; always specify it with an explicit UTC offset.", "הגדרה של Postgres שאומרת ל-point-in-time recovery מתי להפסיק להריץ WAL; תמיד מגדירים אותה עם offset מפורש של UTC.", "db-restore-runbook"],
  ["Binlog position", "Byte offset inside a MySQL binary log file; replaying with mysqlbinlog --stop-position stops exactly before a bad statement.", "Offset בבתים בתוך קובץ binary log של MySQL; replay עם mysqlbinlog --stop-position עוצר בדיוק לפני פקודה רעה.", "db-restore-runbook"],
  ["Write amplification", "Bytes physically written to disk divided by bytes the application wrote; caused by page rewrites (B-tree) or compaction (LSM).", "כמות הבתים שנכתבה פיזית לדיסק חלקי כמות הבתים שהאפליקציה כתבה; נגרם משכתוב דפים (B-tree) או מ-compaction (LSM).", "db-storage-engines"],
  ["SSTable", "Sorted String Table: an immutable, sorted on-disk file produced by flushing an LSM memtable and later merged by compaction.", "Sorted String Table: קובץ ממוין שלא משתנה על הדיסק, שנוצר מ-flush של memtable ב-LSM ואחר כך ממוזג ב-compaction.", "db-storage-engines"],
  ["Buffer pool", "The database's in-memory cache of data pages (shared_buffers in Postgres, innodb_buffer_pool_size in InnoDB).", "ה-cache בזיכרון של ה-DB לדפי data (shared_buffers ב-Postgres, innodb_buffer_pool_size ב-InnoDB).", "db-storage-engines"],
  ["Inverted index", "Index that maps each term to the list of documents containing it — the core data structure of full-text search engines.", "Index שממפה כל term לרשימת המסמכים שמכילים אותו — מבנה הנתונים המרכזי של מנועי full-text search.", "db-search-engines"],
  ["Lucene segment", "Immutable mini-index inside an Elasticsearch/OpenSearch shard; created on refresh and merged in the background.", "מיני-index שלא משתנה בתוך shard של Elasticsearch/OpenSearch; נוצר ב-refresh וממוזג ברקע.", "db-search-engines"],
  ["BM25", "Default relevance scoring in Lucene: term frequency with saturation, inverse document frequency and field-length normalization.", "אלגוריתם הניקוד הדיפולטי ב-Lucene: term frequency עם רוויה, inverse document frequency ונרמול לפי אורך השדה.", "db-search-engines"]
].forEach(([term, en, he, lesson]) => INFRA.glossary.push({ term, track: "data", def: { en, he }, lesson }));

// ---------------------------------------------------------------------------
// On-call scenario
// ---------------------------------------------------------------------------
(function () {
  const t = (en, he) => ({ en, he });
  const c = (en, he, next, score, fen, fhe) => ({ label: t(en, he), next, score, feedback: t(fen, fhe) });
  INFRA.scenarios.push({
    id: "restore-gone-wrong",
    icon: "🛟",
    title: t("The restore that almost made it worse", "השחזור שכמעט החמיר את המצב"),
    start: "s1",
    steps: {
      s1: {
        text: t("14:41 Israel time. A support engineer ran a cleanup script against prod instead of staging. The orders table is empty. Checkout still works and new orders are being written. Postgres 16 on a VM, nightly base backups at 02:00 UTC, WAL archived to S3.",
                "14:41 שעון ישראל. מהנדס support הריץ סקריפט ניקוי על פרודקשן במקום על staging. טבלת orders ריקה. ה-checkout עדיין עובד והזמנות חדשות נכתבות. Postgres 16 על VM, base backups כל לילה ב-02:00 UTC, WAL מאורכב ל-S3."),
        data: `shop=# SELECT count(*) FROM orders;
 count
-------
    37
psql log: 2026-11-14 12:32:04.118 UTC [88231] LOG: statement: DELETE FROM orders;
replica lag: 0.2s`,
        choices: [
          c("Stop the script, then PITR-restore into a NEW instance side-by-side", "לעצור את הסקריפט, ואז PITR ל-instance חדש בצורת side-by-side", "s2", 20,
            "Right: stop the damage, keep prod (it has the 37 new orders), restore next to it.",
            "נכון: עוצרים את הנזק, משאירים את פרודקשן (יש בו את 37 ההזמנות החדשות), ומשחזרים לידו."),
          c("Fail over to the replica — it should still have the data", "לעשות failover ל-replica — אמור להיות לו עדיין את ה-data", "lose", -20,
            "Replica lag is 0.2s. The replica deleted the rows 0.2 seconds after the primary. Replicas are not backups.",
            "ה-replica lag הוא 0.2 שניות. ה-replica מחק את השורות 0.2 שניות אחרי ה-primary. Replicas הם לא backups."),
          c("Stop Postgres on prod and restore last night's backup over it", "לעצור את Postgres בפרודקשן ולשחזר עליו את ה-backup של אתמול בלילה", "lose", -25,
            "You just took checkout down and wiped the new orders and every other table's writes since 02:00 UTC. Never restore over prod.",
            "הרגע הפלת את ה-checkout ומחקת את ההזמנות החדשות ואת כל הכתיבות לשאר הטבלאות מאז 02:00 UTC. אף פעם לא משחזרים על פרודקשן.")
        ]
      },
      s2: {
        text: t("New VM is up with the 02:00 UTC base backup laid down. You write postgresql.auto.conf. The restore host's TimeZone is UTC. Which recovery target?",
                "VM חדש למעלה עם ה-base backup של 02:00 UTC פרוש. אתה כותב את postgresql.auto.conf. ה-TimeZone של שרת השחזור הוא UTC. איזה recovery target?"),
        data: `restore_command = 'wal-g wal-fetch %f %p'
recovery_target_action = 'pause'
recovery_target_time = ???`,
        choices: [
          c("'2026-11-14 12:32:00+00'", "'2026-11-14 12:32:00+00'", "s3", 20,
            "Explicit UTC offset, four seconds before the DELETE at 12:32:04 UTC. And 'pause' lets you inspect before promoting.",
            "Offset מפורש של UTC, ארבע שניות לפני ה-DELETE שהיה ב-12:32:04 UTC. ו-'pause' מאפשר לבדוק לפני promote."),
          c("'2026-11-14 14:32:00' (the time on everyone's clock)", "'2026-11-14 14:32:00' (השעה שעל השעון של כולם)", "s2b", -10,
            "No offset → read in the server's TimeZone (UTC). 14:32 UTC is two hours AFTER the DELETE.",
            "בלי offset ← נקרא לפי ה-TimeZone של השרת (UTC). 14:32 UTC זה שעתיים אחרי ה-DELETE.")
        ]
      },
      s2b: {
        text: t("Recovery pauses. You check: SELECT count(*) FROM orders returns 12. The DELETE was replayed. Since you used 'pause', nothing was promoted.",
                "ה-recovery נעצר. אתה בודק: SELECT count(*) FROM orders מחזיר 12. ה-DELETE הורץ. בגלל שהשתמשת ב-'pause', כלום לא עבר promote."),
        choices: [
          c("Re-lay the base backup and restart with '2026-11-14 12:32:00+00'", "לפרוש מחדש את ה-base backup ולהתחיל שוב עם '2026-11-14 12:32:00+00'", "s3", 5,
            "Correct fix. Recovery can't go backward, so you restart from the base backup. It cost you 40 minutes.",
            "התיקון הנכון. Recovery לא יכול ללכת אחורה, אז מתחילים שוב מה-base backup. זה עלה לך 40 דקות.")
        ]
      },
      s3: {
        text: t("Recovery stops early with an error.", "ה-recovery נעצר מוקדם עם שגיאה."),
        data: `LOG:  restored log file "000000010000004A00000016" from archive
ERROR: wal-g: archive object 000000010000004A00000017 not found
LOG:  redo done at 4A/16FFFF28 system usage: ...
FATAL: recovery ended before configured recovery target was reached`,
        choices: [
          c("Check pg_stat_archiver on prod and look for the segment in prod's pg_wal/", "לבדוק pg_stat_archiver בפרודקשן ולחפש את ה-segment ב-pg_wal/ של פרודקשן", "s4", 20,
            "pg_stat_archiver shows failed_count=3 for that segment (S3 credentials rotated at 09:00). The file is still in prod's pg_wal because Postgres keeps WAL until it's archived. You upload it and restart recovery.",
            "pg_stat_archiver מראה failed_count=3 על ה-segment הזה (ה-credentials של S3 הוחלפו ב-09:00). הקובץ עדיין ב-pg_wal של פרודקשן כי Postgres שומר WAL עד שהוא מאורכב. אתה מעלה אותו ומתחיל את ה-recovery שוב."),
          c("Promote what you have — it's close enough", "לעשות promote למה שיש — זה מספיק קרוב", "lose", -15,
            "The gap starts at 09:14 UTC. You'd lose 3+ hours of every table's writes and still not have the orders between 09:14 and 12:32.",
            "החור מתחיל ב-09:14 UTC. היית מאבד יותר מ-3 שעות של כתיבות בכל הטבלאות, ועדיין לא היו לך ההזמנות בין 09:14 ל-12:32.")
        ]
      },
      s4: {
        text: t("Recovery paused at the target. You connect and check.", "ה-recovery נעצר ב-target. אתה מתחבר ובודק."),
        data: `$ psql -h restore-vm -U postgres
postgres=# SELECT count(*) FROM orders;
ERROR:  relation "orders" does not exist
postgres=# SELECT current_database();
 current_database
------------------
 postgres`,
        choices: [
          c("Connect to the right database: \\c shop and re-check", "להתחבר ל-database הנכון: \\c shop ולבדוק שוב", "s5", 15,
            "You were in the default 'postgres' DB. In shop: count = 1,284,331, max(created_at) = 12:31:58 UTC. The data is there.",
            "היית ב-DB הדיפולטי 'postgres'. ב-shop: count = 1,284,331, max(created_at) = 12:31:58 UTC. ה-data שם."),
          c("Declare the backup broken and escalate to the vendor", "להכריז שה-backup שבור ולהסלים לספק", "lose", -10,
            "Classic 'restore succeeds but looks empty'. Always check current_database() before panicking.",
            "המקרה הקלאסי של \"השחזור הצליח אבל נראה ריק\". תמיד בודקים current_database() לפני פאניקה.")
        ]
      },
      s5: {
        text: t("Restored data verified. Prod now has 412 new orders written since the incident. How do you bring the data back?",
                "ה-data המשוחזר אומת. בפרודקשן יש עכשיו 412 הזמנות חדשות שנכתבו מאז האירוע. איך מחזירים את ה-data?"),
        choices: [
          c("Merge: postgres_fdw from prod, INSERT ... SELECT ... ON CONFLICT (id) DO NOTHING in one transaction, check counts, then COMMIT",
            "Merge: postgres_fdw מפרודקשן, INSERT ... SELECT ... ON CONFLICT (id) DO NOTHING בטרנזקציה אחת, לבדוק ספירות, ואז COMMIT", "s6", 20,
            "Only the damaged table, no clobbering. 1,284,331 rows inserted, 412 new orders untouched. Don't forget to check the orders_id_seq is ahead of max(id).",
            "רק הטבלה שנפגעה, בלי לדרוס. 1,284,331 שורות נכנסו, 412 ההזמנות החדשות לא נגעו בהן. לא לשכוח לבדוק ש-orders_id_seq גבוה מ-max(id)."),
          c("Promote the restore and swap the app's connection string to it", "לעשות promote לשחזור ולהחליף את ה-connection string של האפליקציה אליו", "lose", -10,
            "You lose the 412 new orders and every write to every other table since 12:32. Swap is for when the whole DB is bad, not one table.",
            "מאבדים את 412 ההזמנות החדשות ואת כל הכתיבות לשאר הטבלאות מאז 12:32. Swap מתאים כשכל ה-DB פגוע, לא טבלה אחת.")
        ]
      },
      s6: {
        text: t("Orders are back and checkout is healthy. It's 17:58. What do you do before closing the incident?",
                "ההזמנות חזרו וה-checkout בריא. השעה 17:58. מה אתה עושה לפני שסוגר את האירוע?"),
        choices: [
          c("Post a summary with real RTO (3h17m) and data impact, keep the restore VM for a few days, open action items: archiving alert, prod/staging credential separation, restore drills",
            "לפרסם סיכום עם RTO אמיתי (3:17 שעות) והשפעה על ה-data, להשאיר את ה-VM של השחזור כמה ימים, לפתוח action items: alert על ארכוב, הפרדת credentials בין prod ל-staging, תרגולי שחזור", "win", 15,
            "That's how incidents turn into fixes: the WAL-archiving gap and the 40-minute timezone detour would both have been caught by a monthly restore drill.",
            "ככה אירועים הופכים לתיקונים: החור בארכוב ה-WAL והעיכוב של 40 דקות בגלל ה-timezone היו נתפסים בתרגול שחזור חודשי."),
          c("Delete the restore VM to save cost and go home", "למחוק את ה-VM של השחזור כדי לחסוך כסף וללכת הביתה", "s6b", -5,
            "The fix holds, but you threw away forensic evidence and learned nothing for next time.",
            "התיקון מחזיק, אבל זרקת ראיות פורנזיות ולא למדת כלום לפעם הבאה.")
        ]
      },
      s6b: {
        text: t("Two days later finance finds 3 orders with wrong totals and asks to compare against the pre-incident state. The restore VM is gone.",
                "יומיים אחר כך הכספים מוצאים 3 הזמנות עם סכומים שגויים ומבקשים להשוות למצב שלפני האירוע. ה-VM של השחזור כבר לא קיים."),
        choices: [
          c("Restore again to the same target and write the postmortem properly this time", "לשחזר שוב לאותו target ולכתוב את ה-postmortem כמו שצריך הפעם", "win", 5,
            "Recovered, at the cost of another 3 hours. Keep restored copies until the incident is fully closed.",
            "התאוששת, במחיר של עוד 3 שעות. שומרים עותקים משוחזרים עד שהאירוע נסגר לגמרי.")
        ]
      },
      win: {
        text: t("Incident resolved: zero orders lost, prod never touched by the restore, and the action items fix the real causes (archiving gap, shared credentials, no restore drills).",
                "האירוע נפתר: אפס הזמנות אבדו, השחזור לא נגע בפרודקשן אף פעם, וה-action items מתקנים את הסיבות האמיתיות (חור בארכוב, credentials משותפים, אין תרגולי שחזור)."),
        end: "win"
      },
      lose: {
        text: t("The recovery made things worse: more data lost or a longer outage. Remember: stop the damage, restore side-by-side, explicit UTC target, verify, then merge or swap.",
                "השחזור החמיר את המצב: יותר data אבד או outage ארוך יותר. תזכור: עוצרים את הנזק, משחזרים side-by-side, target ב-UTC מפורש, מאמתים, ואז merge או swap."),
        end: "lose"
      }
    },
    lessons: ["db-restore-runbook", "db-backups", "pr-backups-strategy"]
  });
})();
