window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Data track (more, part 2): OLAP & columnar warehouses, DynamoDB & Cassandra,
   vector databases, MongoDB in production + glossary + on-call scenario
   ========================================================================= */

/* ------------------------------------------------------------------ 24 */
INFRA.lessons.push({
  id: "db-olap-columnar",
  track: "data",
  order: 24,
  icon: "📊",
  level: 2,
  minutes: 15,
  title: { en: "OLAP & Columnar Warehouses", he: "OLAP ו-Data Warehouses עמודתיים" },
  tldr: {
    en: "OLTP stores rows to touch a few records fast; OLAP stores columns to scan billions of values fast. ClickHouse, BigQuery, Snowflake and Redshift all win by reading only the columns you ask for, compressed, in vectorized batches — and they all bill you for scanning carelessly.",
    he: "OLTP שומר שורות כדי לגעת בכמה רשומות מהר; OLAP שומר עמודות כדי לסרוק מיליארדי ערכים מהר. ClickHouse, BigQuery, Snowflake ו-Redshift מנצחים כי הם קוראים רק את העמודות שביקשת, דחוסות, ב-batches וקטוריים — וכולם גם גובים ממך כסף על סריקה לא זהירה."
  },
  intro: {
    en: `<p>An analyst connects to the production Postgres and asks a fair question: how much did we sell in each country? One line of SQL. A minute later checkout is slow, the on-call engineer is searching for a deploy that never happened, and the analyst is still waiting for the answer.</p>
<p>The query wasn't wrong. It was sent to a database that was built for a different job. In this lesson we'll see why the same question takes a second in a columnar warehouse, get to know the four popular ones, and learn how to use them without a surprise at the end of the month, because here a careless query costs real money.</p>`,
    he: `<p>אנליסט מתחבר ל-Postgres של פרודקשן ושואל שאלה הוגנת: כמה מכרנו בכל מדינה? שורה אחת של SQL. דקה אחר כך ה-checkout איטי, מי שב-on-call מחפש deploy שלא היה, והאנליסט עדיין מחכה לתשובה.</p>
<p>ה-query לא היה שגוי. הוא נשלח ל-database שנבנה לעבודה אחרת. בשיעור הזה נראה למה אותה שאלה לוקחת שנייה ב-warehouse עמודתי, נכיר את ארבעת הפופולריים, ונלמד להשתמש בהם בלי הפתעה בסוף החודש, כי כאן query לא זהיר עולה כסף אמיתי.</p>`
  },
  analogy: {
    en: "A row store is a filing cabinet of customer folders: perfect when you need everything about customer #4521. A column store is a set of ledgers, one per field — one book of just prices, one of just dates. To answer 'total revenue in 2025' you open two ledgers and run your finger down them, instead of opening a billion folders to pull one sheet from each.",
    he: "Row store זה ארון תיקים של לקוחות: מושלם כשצריך הכל על לקוח 4521. Column store זה סט של פנקסים, אחד לכל שדה — פנקס רק של מחירים, פנקס רק של תאריכים. כדי לענות על 'סך ההכנסות ב-2025' אתה פותח שני פנקסים ומעביר אצבע לאורכם, במקום לפתוח מיליארד תיקים ולשלוף מכל אחד דף אחד."
  },
  sections: [
    {
      h: { en: "Two different jobs: OLTP and OLAP", he: "שתי עבודות שונות: OLTP ו-OLAP" },
      body: {
        en: `<p><strong>OLTP</strong> databases (Postgres, MySQL, DynamoDB) serve the product. They run thousands of small transactions per second, and each touches a handful of rows by key: "insert this order", "update this balance". The latency target is single-digit milliseconds.</p>
<p><strong>OLAP</strong> databases serve analysts, dashboards and ML. There are few queries, but each one scans millions to billions of rows and aggregates them: "revenue per country per week for 3 years". Here seconds are fine.</p>
<table><tr><th></th><th>OLTP</th><th>OLAP</th></tr>
<tr><td>Query shape</td><td>Point lookups, small writes</td><td>Big scans, GROUP BY, joins</td></tr>
<tr><td>Rows touched</td><td>1-100</td><td>10M-100B</td></tr>
<tr><td>Storage layout</td><td>Row-oriented + B-tree</td><td>Column-oriented, compressed</td></tr>
<tr><td>Writes</td><td>Single-row, transactional</td><td>Batch / append, bulk loads</td></tr>
<tr><td>Examples</td><td>Postgres, MySQL, Aurora</td><td>ClickHouse, BigQuery, Snowflake, Redshift</td></tr></table>
<p>Running analytics on your production Postgres works until it doesn't. One <code>SELECT country, sum(total) FROM orders GROUP BY 1</code> over 400M rows reads every page of the table, evicts your hot data from shared_buffers and spikes the p99 of checkout. That's what happened to our analyst, and that's the moment to get a warehouse.</p>
<p>The row that makes the difference in the table is the storage layout. Why does it matter so much?</p>`,
        he: `<p>databases מסוג <strong>OLTP</strong> (כמו Postgres, MySQL, DynamoDB) משרתים את המוצר. הם מריצים אלפי טרנזקציות קטנות בשנייה, וכל אחת נוגעת בכמה שורות לפי מפתח: "תכניס הזמנה", "תעדכן יתרה". יעד ה-latency הוא מילישניות בודדות.</p>
<p>databases מסוג <strong>OLAP</strong> משרתים אנליסטים, dashboards ו-ML. יש מעט queries, אבל כל אחד סורק מיליוני עד מיליארדי שורות ועושה עליהן אגרגציה: "הכנסות לפי מדינה לפי שבוע ב-3 שנים". כאן שניות זה בסדר.</p>
<table><tr><th></th><th>OLTP</th><th>OLAP</th></tr>
<tr><td>צורת query</td><td>שליפה לפי מפתח, כתיבות קטנות</td><td>סריקות גדולות, GROUP BY, joins</td></tr>
<tr><td>שורות שנוגעים בהן</td><td>1-100</td><td>מיליונים עד 100 מיליארד</td></tr>
<tr><td>מבנה אחסון</td><td>לפי שורות + B-tree</td><td>לפי עמודות, דחוס</td></tr>
<tr><td>כתיבות</td><td>שורה בודדת, טרנזקציונית</td><td>Batch / append, טעינות גדולות</td></tr>
<tr><td>דוגמאות</td><td>Postgres, MySQL, Aurora</td><td>ClickHouse, BigQuery, Snowflake, Redshift</td></tr></table>
<p>אנליטיקה על ה-Postgres של פרודקשן עובדת עד שהיא לא. <code>SELECT country, sum(total) FROM orders GROUP BY 1</code> אחד על 400M שורות קורא כל page בטבלה, מעיף את ה-data החם מ-shared_buffers ומקפיץ את ה-p99 של ה-checkout. זה מה שקרה לאנליסט שלנו, וזה הרגע להביא warehouse.</p>
<p>השורה בטבלה שעושה את ההבדל היא מבנה האחסון. למה הוא כל כך חשוב?</p>`
      }
    },
    {
      h: { en: "How a sum over a billion rows takes a second", he: "איך סכום על מיליארד שורות לוקח שנייה" },
      body: {
        en: `<p>Take an <code>events</code> table with 1B rows and 40 columns, ~200 bytes per row, so ~200 GB. The query <code>SELECT sum(amount) FROM events WHERE ts &gt;= '2025-01-01'</code> touches only 2 of the columns. Follow the numbers as five ideas shrink the work:</p>
<ul><li><strong>Read only what you need.</strong> A row store reads all 200 GB. A column store reads <code>amount</code> (8 B × 1B = 8 GB) and <code>ts</code> (8 GB), already 12× less I/O.</li>
<li><strong>Compress.</strong> Values in one column have the same type and are often similar. Sorted timestamps take a byte or two with delta encoding, a <code>country</code> column with 200 distinct values takes 1 byte with dictionary encoding, and run-length encoding collapses repeats. 5-10× is typical, so our 16 GB become ~2-3 GB on disk.</li>
<li><strong>Skip.</strong> Each block keeps its min/max (zone maps). A block whose latest <code>ts</code> is before 2025 is never read.</li>
<li><strong>Vectorized execution.</strong> Instead of interpreting one row at a time, the engine processes batches of thousands of values in tight loops. They stay in the CPU cache and use SIMD instructions (AVX2 sums 4-8 values per instruction).</li>
<li><strong>Parallelism.</strong> The column is split across cores and nodes (MPP). Each one sums its slice, and the partial sums are merged.</li></ul>
<p>There's a price. A single row now lives in 40 separate compressed files, so updating or deleting it is expensive. And <code>SELECT *</code> throws away the main advantage.</p>
<blockquote>💡 Real world: a single ClickHouse node routinely scans 1-2 billion rows per second for simple aggregations. The same query on a well-tuned Postgres takes minutes.</blockquote>
<p>ClickHouse is also the one you can install yourself, so it's a good place to see how these ideas look in a real table.</p>`,
        he: `<p>קח טבלת <code>events</code> עם מיליארד שורות ו-40 עמודות, בערך 200 בייט לשורה, כלומר בערך 200 GB. ה-query <code>SELECT sum(amount) FROM events WHERE ts &gt;= '2025-01-01'</code> נוגע רק ב-2 מהעמודות. עקוב אחרי המספרים בזמן שחמישה רעיונות מקטינים את העבודה:</p>
<ul><li><strong>קוראים רק מה שצריך.</strong> row store קורא את כל ה-200 GB. column store קורא את <code>amount</code> (8 בייט × מיליארד = 8 GB) ואת <code>ts</code> (8 GB), כבר פי 12 פחות I/O.</li>
<li><strong>דוחסים.</strong> ערכים באותה עמודה הם מאותו טיפוס ולרוב דומים. timestamps ממוינים תופסים בייט-שניים עם delta encoding, עמודת <code>country</code> עם 200 ערכים שונים תופסת בייט אחד עם dictionary encoding, ו-run-length encoding מכווץ חזרות. דחיסה פי 5-10 היא שגרה, אז ה-16 GB שלנו הופכים ל-2-3 GB בדיסק.</li>
<li><strong>מדלגים.</strong> כל בלוק שומר את ה-min/max שלו (zone maps). בלוק שה-<code>ts</code> האחרון בו לפני 2025 לא נקרא בכלל.</li>
<li><strong>Vectorized execution.</strong> במקום לפרש שורה אחרי שורה, המנוע מעבד batches של אלפי ערכים בלולאות הדוקות. הן נשארות ב-cache של ה-CPU ומשתמשות ב-SIMD (AVX2 מחבר 4-8 ערכים בפקודה אחת).</li>
<li><strong>מקביליות.</strong> העמודה מפוצלת בין cores ו-nodes (MPP). כל אחד מסכם את החלק שלו, ואז מאחדים את הסכומים החלקיים.</li></ul>
<p>יש לזה מחיר. שורה בודדת יושבת עכשיו ב-40 קבצים דחוסים נפרדים, ולכן יקר לעדכן או למחוק אותה. ו-<code>SELECT *</code> זורק לפח את היתרון העיקרי.</p>
<blockquote>💡 מהשטח: node בודד של ClickHouse סורק באופן שגרתי 1-2 מיליארד שורות בשנייה באגרגציות פשוטות. אותו query על Postgres מכויל היטב לוקח דקות.</blockquote>
<p>את ClickHouse אפשר גם להתקין לבד, ולכן זה מקום טוב לראות איך הרעיונות האלה נראים בטבלה אמיתית.</p>`
      }
    },
    {
      h: { en: "ClickHouse: the sort order is the design", he: "ClickHouse: סדר המיון הוא התכנון" },
      body: {
        en: `<p>ClickHouse is the open-source column store that you run yourself (or on ClickHouse Cloud). Most tables use the <strong>MergeTree</strong> engine. In this one, look at the last four lines, because that's where the decisions are:</p>
<pre>CREATE TABLE events
(
    ts          DateTime,
    tenant_id   UInt32,
    event_type  LowCardinality(String),
    user_id     UInt64,
    amount      Decimal(12,2)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(ts)
ORDER BY (tenant_id, event_type, ts)
TTL ts + INTERVAL 13 MONTH;</pre>
<p><strong>ORDER BY</strong> is the most important decision. The data on disk is sorted by it, and ClickHouse keeps a <em>sparse</em> primary index, with one entry per granule of 8,192 rows. A query that filters on <code>tenant_id = 42</code> jumps straight to the right granules. Put columns with low cardinality that you always filter on first, and the timestamp later.</p>
<p><strong>PARTITION BY</strong> is for managing data, not for speed. You can drop a month instantly with <code>ALTER TABLE events DROP PARTITION 202401</code>, or let the TTL do it. Too many partitions (by day for years, or by user) do harm.</p>
<p>Inserts have a rhythm of their own. Every INSERT creates an immutable <strong>part</strong>, and background merges combine the parts. So insert in batches (10k-1M rows, roughly one insert per second) or enable <code>async_insert=1</code>. Thousands of tiny inserts per second end with the famous <code>Too many parts (300)</code> error (the limit was 300 until version 23.6, and is 3,000 by default since).</p>
<p>Finally, <strong>materialized views</strong> here are insert triggers. Every block that's inserted into <code>events</code> is aggregated into a target table, often a <code>SummingMergeTree</code> or an <code>AggregatingMergeTree</code>:</p>
<pre>CREATE MATERIALIZED VIEW revenue_daily_mv TO revenue_daily AS
SELECT tenant_id, toDate(ts) AS day, sum(amount) AS revenue
FROM events GROUP BY tenant_id, day;</pre>
<p>The dashboard then reads 50k rows that were aggregated in advance, instead of 5B raw ones.</p>
<blockquote>⚠️ Production tip: <code>ALTER TABLE … UPDATE/DELETE</code> in ClickHouse are "mutations" that rewrite whole parts. (A lightweight <code>DELETE FROM</code> only marks the rows, and they are removed later.) Model data as append-only; for upserts use <code>ReplacingMergeTree</code> (dedup happens eventually at merge time, so query with <code>FINAL</code> or <code>argMax</code> when you need exact results).</blockquote>
<p>If you'd rather not look after merges and nodes, someone else will do it, for a price per byte or per hour.</p>`,
        he: `<p>ClickHouse הוא ה-column store בקוד פתוח שמריצים לבד (או ב-ClickHouse Cloud). רוב הטבלאות משתמשות במנוע <strong>MergeTree</strong>. הסתכל כאן על ארבע השורות האחרונות, כי שם נמצאות ההחלטות:</p>
<pre>CREATE TABLE events
(
    ts          DateTime,
    tenant_id   UInt32,
    event_type  LowCardinality(String),
    user_id     UInt64,
    amount      Decimal(12,2)
)
ENGINE = MergeTree
PARTITION BY toYYYYMM(ts)
ORDER BY (tenant_id, event_type, ts)
TTL ts + INTERVAL 13 MONTH;</pre>
<p><strong>ORDER BY</strong> היא ההחלטה הכי חשובה. ה-data בדיסק ממוין לפיה, ו-ClickHouse מחזיק primary index <em>דליל</em>, עם כניסה אחת לכל granule של 8,192 שורות. query שמסנן על <code>tenant_id = 42</code> קופץ ישר ל-granules הנכונים. שים קודם עמודות עם cardinality נמוך שתמיד מסננים עליהן, ואת ה-timestamp בסוף.</p>
<p><strong>PARTITION BY</strong> נועד לניהול של ה-data, לא למהירות. אפשר למחוק חודש ברגע עם <code>ALTER TABLE events DROP PARTITION 202401</code>, או לתת ל-TTL לעשות את זה. יותר מדי partitions (לפי יום לאורך שנים, או לפי משתמש) מזיקים.</p>
<p>ל-inserts יש קצב משלהם. כל INSERT יוצר <strong>part</strong> שלא משתנה, ו-merges ברקע מאחדים את ה-parts. לכן הכנס ב-batches (10k עד מיליון שורות, בערך insert אחד בשנייה) או הפעל <code>async_insert=1</code>. אלפי inserts זעירים בשנייה נגמרים בשגיאה המפורסמת <code>Too many parts (300)</code> (הסף היה 300 עד גרסה 23.6, ומאז הוא 3,000 כברירת מחדל).</p>
<p>ולבסוף, <strong>materialized views</strong> הם כאן triggers על insert. כל בלוק שנכנס ל-<code>events</code> עובר אגרגציה לטבלת יעד, לרוב <code>SummingMergeTree</code> או <code>AggregatingMergeTree</code>:</p>
<pre>CREATE MATERIALIZED VIEW revenue_daily_mv TO revenue_daily AS
SELECT tenant_id, toDate(ts) AS day, sum(amount) AS revenue
FROM events GROUP BY tenant_id, day;</pre>
<p>כך ה-dashboard קורא 50k שורות שסוכמו מראש, במקום 5 מיליארד שורות גולמיות.</p>
<blockquote>⚠️ טיפ לפרודקשן: הפקודות <code>ALTER TABLE … UPDATE/DELETE</code> ב-ClickHouse הן "mutations" שכותבות מחדש parts שלמים. (פקודת <code>DELETE FROM</code> קלה רק מסמנת את השורות, והן נמחקות אחר כך.) תמדל את ה-data כ-append-only; ל-upserts השתמש ב-<code>ReplacingMergeTree</code> (ה-dedup קורה בסוף, בזמן merge, אז תשתמש ב-<code>FINAL</code> או ב-<code>argMax</code> כשצריך תוצאה מדויקת).</blockquote>
<p>אם אתה מעדיף לא לטפל ב-merges וב-nodes, מישהו אחר יעשה את זה, במחיר לפי בייט או לפי שעה.</p>`
      }
    },
    {
      h: { en: "The managed trio: BigQuery, Snowflake, Redshift", he: "השלישייה המנוהלת: BigQuery, Snowflake, Redshift" },
      body: {
        en: `<p>The three do similar work. What differs is how they split the machines, and what you pay for.</p>
<p><strong>BigQuery</strong> (GCP) is serverless: there are no clusters, you just query. Compute is measured in <strong>slots</strong> (virtual CPU units), and there are two pricing models. <em>On-demand</em> costs ~$6.25 per TiB <strong>scanned</strong>, with the first 1 TiB/month free. With <em>capacity</em> (Editions) you buy slots with autoscaling and pay per slot-hour. In the first model, saving money means scanning less, and you prepare for it when you create the table:</p>
<pre>CREATE TABLE analytics.events
PARTITION BY DATE(ts)
CLUSTER BY tenant_id, event_type
OPTIONS (require_partition_filter = TRUE)
AS SELECT * FROM staging.events_raw;</pre>
<p>Partitioning lets a query skip whole days. Clustering (up to 4 columns) sorts the data inside each partition, so more blocks are skipped. The option in the fourth line refuses queries that forgot the partition filter. Before you run something heavy, <code>bq query --dry_run</code> tells you "This query will process X bytes".</p>
<p><strong>Snowflake</strong> separates storage from compute. The data sits in S3/GCS/Azure Blob as micro-partitions of 50-500 MB (before compression), and the compute runs in <strong>virtual warehouses</strong>. Each size doubles the previous one: XS = 1 credit/hour, S = 2, M = 4, L = 8 … 6XL = 512. Billing is per second (60 s minimum), and <code>AUTO_SUSPEND = 60</code> turns off an idle one.</p>
<p>The best part of this split is that ETL, BI and data science can get <em>separate</em> warehouses over the same data, so a heavy dbt run never slows down the CEO's dashboard. You also get zero-copy clones and Time Travel.</p>
<p><strong>Redshift</strong> (AWS) started as a classic MPP cluster, with a leader node and compute nodes. You choose a <code>DISTKEY</code>, which decides how rows spread across the nodes (pick the join key to avoid shuffles), and a <code>SORTKEY</code> for zone-map pruning. RA3 nodes move the storage out to managed storage backed by S3, Redshift Serverless bills in RPU-hours, and Spectrum queries Parquet in S3 directly.</p>
<blockquote>💡 Real world: rough rule of thumb — ClickHouse for real-time, user-facing analytics (sub-second dashboards on fresh events); BigQuery/Snowflake for the company warehouse where many teams run SQL; Redshift when you're deep in AWS and want it close to everything else.</blockquote>
<p>Whichever you choose, the data still has to get there and take a useful shape.</p>`,
        he: `<p>שלושתם עושים עבודה דומה. ההבדל הוא איך הם מחלקים את המכונות, ועל מה אתה משלם.</p>
<p><strong>BigQuery</strong> (GCP) הוא serverless: אין clusters, פשוט מריצים query. ה-compute נמדד ב-<strong>slots</strong> (יחידות CPU וירטואליות), ויש שני מודלים של תמחור. <em>on-demand</em> עולה בערך $6.25 לכל TiB <strong>שנסרק</strong>, כשה-TiB הראשון בחודש חינם. ב-<em>capacity</em> (כלומר Editions) קונים slots עם autoscaling ומשלמים לפי slot-hour. במודל הראשון לחסוך כסף פירושו לסרוק פחות, ולזה מתכוננים כבר ביצירת הטבלה:</p>
<pre>CREATE TABLE analytics.events
PARTITION BY DATE(ts)
CLUSTER BY tenant_id, event_type
OPTIONS (require_partition_filter = TRUE)
AS SELECT * FROM staging.events_raw;</pre>
<p>ה-partitioning מאפשר ל-query לדלג על ימים שלמים. ה-clustering (עד 4 עמודות) ממיין את ה-data בתוך כל partition, וכך מדלגים על עוד בלוקים. האופציה בשורה הרביעית דוחה queries ששכחו לסנן לפי partition. לפני שאתה מריץ משהו כבד, <code>bq query --dry_run</code> יגיד לך "This query will process X bytes".</p>
<p><strong>Snowflake</strong> מפריד בין storage ל-compute. ה-data יושב ב-S3/GCS/Azure Blob כ-micro-partitions של 50-500 MB (לפני דחיסה), וה-compute רץ ב-<strong>virtual warehouses</strong>. כל גודל מכפיל את הקודם: XS = קרדיט אחד לשעה, S = 2, M = 4, L = 8 … 6XL = 512. החיוב הוא לפי שנייה (מינימום 60 שניות), ו-<code>AUTO_SUSPEND = 60</code> מכבה warehouse שלא עובד.</p>
<p>הדבר הטוב ביותר בהפרדה הזאת הוא שה-ETL, ה-BI וה-data science יכולים לקבל warehouses <em>נפרדים</em> מעל אותו data, כך שריצת dbt כבדה אף פעם לא מאטה את ה-dashboard של המנכ"ל. בנוסף מקבלים zero-copy clones ו-Time Travel.</p>
<p><strong>Redshift</strong> (AWS) התחיל כ-cluster MPP קלאסי, עם leader node ו-compute nodes. בוחרים <code>DISTKEY</code>, שקובע איך השורות מתפזרות בין ה-nodes (בחר את מפתח ה-join כדי להימנע מ-shuffle), ו-<code>SORTKEY</code> בשביל pruning לפי zone maps. nodes מסוג RA3 מוציאים את ה-storage ל-managed storage שמגובה ב-S3, גרסת ה-Serverless מחייבת לפי RPU-hours, ו-Spectrum מריץ queries ישירות על Parquet ב-S3.</p>
<blockquote>💡 מהשטח: כלל אצבע גס — ClickHouse לאנליטיקה real-time מול משתמשים (dashboards בפחות משנייה על events טריים); BigQuery/Snowflake ל-warehouse של החברה שבו הרבה צוותים מריצים SQL; Redshift כשאתה עמוק ב-AWS ורוצה אותו קרוב לכל השאר.</blockquote>
<p>במה שלא תבחר, ה-data עדיין צריך להגיע לשם ולקבל צורה שימושית.</p>`
      }
    },
    {
      h: { en: "Getting the data in: ELT, dbt and the star schema", he: "להכניס את ה-data: ELT, dbt ו-star schema" },
      body: {
        en: `<p>In the past, warehouse compute was expensive, so the data was transformed on a separate server (Informatica, Spark jobs) before it was loaded. That's <strong>ETL</strong>: Extract → Transform → Load. Today that compute is elastic and cheap, and <strong>ELT</strong> flips the order. You load the raw data first (Fivetran/Airbyte/Debezium CDC → raw tables), and transform it <em>inside</em> the warehouse with SQL. Since the raw data stays, you can transform it again when the logic changes.</p>
<p>The standard tool for the "T" is <strong>dbt</strong>. Each model is a <code>SELECT</code> in a file, and dbt works out the dependency DAG from <code>ref()</code>. Then it builds tables, views or incremental models, and runs tests (<code>unique</code>, <code>not_null</code>, <code>relationships</code>). Here is an incremental model:</p>
<pre>-- models/marts/fct_orders.sql
{{ config(materialized='incremental', unique_key='order_id') }}
select o.order_id, o.customer_id, d.date_key, o.total_usd
from {{ ref('stg_orders') }} o
join {{ ref('dim_date') }} d on d.date = o.created_at::date
{% if is_incremental() %}
where o.updated_at &gt; (select max(updated_at) from {{ this }})
{% endif %}</pre>
<p>On the first run it builds the whole table. After that, the <code>is_incremental()</code> block leaves only the orders that were updated since the last run.</p>
<p>The name <code>fct_orders</code> comes from the classic way to model a warehouse, the <strong>star schema</strong>. In the center is a <em>fact</em> table of events and measures: <code>fct_orders</code> has one row per order, with numbers and foreign keys. Around it are <em>dimension</em> tables with descriptions: <code>dim_customer</code>, <code>dim_product</code>, <code>dim_date</code>. Analysts join the fact to the dimensions and GROUP BY their attributes. Columnar engines are also happy with one wide, denormalized table ("one big table"), which avoids joins entirely.</p>
<p>The data is in, and everybody is querying. Now comes the bill.</p>`,
        he: `<p>פעם ה-compute ב-warehouse היה יקר, ולכן עשו ל-data טרנספורמציה בשרת נפרד (Informatica, jobs של Spark) לפני הטעינה. זה <strong>ETL</strong>: כלומר Extract ← Transform ← Load. היום ה-compute הזה אלסטי וזול, ו-<strong>ELT</strong> הופך את הסדר. טוענים קודם את ה-data הגולמי (Fivetran/Airbyte/CDC עם Debezium ← טבלאות raw), ועושים לו טרנספורמציה <em>בתוך</em> ה-warehouse עם SQL. ה-data הגולמי נשאר, ולכן אפשר להריץ אותה מחדש כשהלוגיקה משתנה.</p>
<p>הכלי הסטנדרטי ל-"T" הוא <strong>dbt</strong>. כל model הוא <code>SELECT</code> בקובץ, ו-dbt מבין את ה-DAG של התלויות מתוך <code>ref()</code>. אחר כך הוא בונה טבלאות, views או incremental models, ומריץ טסטים (<code>unique</code>, <code>not_null</code>, <code>relationships</code>). הנה incremental model:</p>
<pre>-- models/marts/fct_orders.sql
{{ config(materialized='incremental', unique_key='order_id') }}
select o.order_id, o.customer_id, d.date_key, o.total_usd
from {{ ref('stg_orders') }} o
join {{ ref('dim_date') }} d on d.date = o.created_at::date
{% if is_incremental() %}
where o.updated_at &gt; (select max(updated_at) from {{ this }})
{% endif %}</pre>
<p>בריצה הראשונה הוא בונה את כל הטבלה. מכאן והלאה, הבלוק של <code>is_incremental()</code> משאיר רק את ההזמנות שהתעדכנו מאז הריצה הקודמת.</p>
<p>השם <code>fct_orders</code> מגיע מהדרך הקלאסית למדל warehouse, ה-<strong>star schema</strong>. במרכז יש טבלת <em>fact</em> של אירועים ומדדים: ב-<code>fct_orders</code> יש שורה להזמנה, עם מספרים ו-foreign keys. מסביבה יש טבלאות <em>dimension</em> עם תיאורים: <code>dim_customer</code>, <code>dim_product</code>, <code>dim_date</code>. אנליסטים עושים join מה-fact ל-dimensions ו-GROUP BY על המאפיינים שלהן. מנועים עמודתיים מסתדרים טוב גם עם טבלה אחת רחבה ו-denormalized ("one big table"), שחוסכת joins לגמרי.</p>
<p>ה-data בפנים, וכולם מריצים queries. עכשיו מגיע החשבון.</p>`
      }
    },
    {
      h: { en: "What surprises people on the bill", he: "מה מפתיע אנשים בחשבון" },
      body: {
        en: `<p>A slow query in Postgres costs patience. In a warehouse it costs dollars. These four mistakes account for many of the surprises:</p>
<ul><li><strong><code>SELECT *</code> on BigQuery.</strong> You pay for every column of every scanned partition. On a 50 TiB table that's ~$312 per run, and <strong><code>LIMIT 10</code> does not reduce the bytes scanned</strong>. Use the table preview, name the columns you need, and filter on the partition column.</li>
<li><strong>A dashboard that refreshes every minute.</strong> An on-demand query that scans 200 GB adds up to 288 TB/day ≈ $1,640/day. Aggregate in advance (materialized views, dbt marts), or use BI Engine or result caching.</li>
<li><strong>Snowflake warehouses that never suspend.</strong> A Large (8 credits/h) running 24/7 at ~$3/credit is ≈ $17,500/month. Set <code>AUTO_SUSPEND</code> and resource monitors.</li>
<li><strong>Functions on the partition column.</strong> <code>WHERE FORMAT_DATE('%Y', ts) = '2025'</code> can defeat the pruning. Filter on the column itself, with a range.</li></ul>
<p>You can't review every query, but you can set a ceiling. This one makes BigQuery fail the query when it would bill more than 100 GB:</p>
<pre>-- BigQuery guardrail: fail the query instead of billing a surprise
bq query --use_legacy_sql=false --maximum_bytes_billed=100000000000 'SELECT ...'</pre>
<blockquote>⚠️ Production tip: set per-user/per-project custom quotas in BigQuery (e.g. 10 TiB/day) and a billing alert on day one. The classic incident is a Looker explore or a scheduled notebook doing full scans every few minutes over a weekend.</blockquote>
<p>So what should we tell the analyst? The question was fine, and it now has a home: orders flow from Postgres to the warehouse, the sum reads two columns instead of the whole table, and checkout doesn't notice.</p>
<p>Remember: rows for one, columns for all, and LIMIT limits the rows, not the bill. For the pipelines around the warehouse, continue to <a href="#/lesson/pr-big-data">big data</a>. For choosing between database families, go to the <a href="#/lesson/pr-db-landscape">database landscape</a>.</p>`,
        he: `<p>query איטי ב-Postgres עולה בסבלנות. ב-warehouse הוא עולה בדולרים. ארבע הטעויות האלה אחראיות להרבה מההפתעות:</p>
<ul><li><strong><code>SELECT *</code> ב-BigQuery.</strong> משלמים על כל עמודה בכל partition שנסרק. על טבלה של 50 TiB זה בערך $312 לריצה, ו-<strong><code>LIMIT 10</code> לא מקטין את כמות הבייטים שנסרקים</strong>. השתמש ב-preview של הטבלה, בחר עמודות בשמן, וסנן על עמודת ה-partition.</li>
<li><strong>Dashboard שמתרענן כל דקה.</strong> query on-demand שסורק 200 GB מצטבר ל-288 TB ביום ≈ $1,640 ביום. סכם מראש (materialized views, marts של dbt), או השתמש ב-BI Engine או ב-cache של תוצאות.</li>
<li><strong>Warehouses ב-Snowflake שאף פעם לא נכבים.</strong> Large (8 קרדיטים לשעה) שרץ 24/7 בערך ב-$3 לקרדיט עולה ≈ $17,500 בחודש. הגדר <code>AUTO_SUSPEND</code> ו-resource monitors.</li>
<li><strong>פונקציות על עמודת ה-partition.</strong> התנאי <code>WHERE FORMAT_DATE('%Y', ts) = '2025'</code> יכול לבטל את ה-pruning. סנן על העמודה עצמה, עם טווח.</li></ul>
<p>אי אפשר לעבור על כל query, אבל אפשר לקבוע תקרה. כאן BigQuery יכשיל את ה-query אם הוא אמור לחייב על יותר מ-100 GB:</p>
<pre>-- BigQuery guardrail: fail the query instead of billing a surprise
bq query --use_legacy_sql=false --maximum_bytes_billed=100000000000 'SELECT ...'</pre>
<blockquote>⚠️ טיפ לפרודקשן: תגדיר custom quotas לכל משתמש/פרויקט ב-BigQuery (למשל 10 TiB ביום) ו-billing alert כבר ביום הראשון. התקלה הקלאסית היא explore של Looker או notebook מתוזמן שעושה full scan כל כמה דקות לאורך סוף שבוע.</blockquote>
<p>אז מה נגיד לאנליסט? השאלה הייתה בסדר גמור, ועכשיו יש לה בית: ההזמנות זורמות מ-Postgres ל-warehouse, הסכום קורא שתי עמודות במקום את כל הטבלה, וה-checkout לא מרגיש כלום.</p>
<p>זכור: שורות בשביל אחד, עמודות בשביל כולם, ו-LIMIT מגביל את השורות, לא את החשבון. על ה-pipelines שמסביב ל-warehouse המשך ל-<a href="#/lesson/pr-big-data">big data</a>. על הבחירה בין משפחות של databases עבור ל-<a href="#/lesson/pr-db-landscape">מפת ה-databases</a>.</p>`
      }
    }
  ],
  diagram: `ROW STORE (OLTP)                     COLUMN STORE (OLAP)
 page1: [id|ts|user|amount|...40]     ts.bin     [t1 t2 t3 t4 ...]  delta-encoded
 page2: [id|ts|user|amount|...40]     amount.bin [9.9 12 9.9 ...]   compressed
 SUM(amount) -> read ALL pages        user.bin   (not read)
                                      SUM(amount) -> read 1-2 files, skip blocks by min/max

  Postgres/MySQL --CDC/ELT--> raw tables --dbt--> stg_* --> fct_orders + dim_* --> BI dashboards`,
  handsOn: [
    { cmd: "clickhouse-client -q \"SELECT table, count() parts, formatReadableSize(sum(data_compressed_bytes)) c, formatReadableSize(sum(data_uncompressed_bytes)) u FROM system.parts WHERE active GROUP BY table\"", what: { en: "ClickHouse: see active parts per table and the real compression ratio.", he: "ClickHouse: רואים כמה parts פעילים יש לכל טבלה ומה יחס הדחיסה האמיתי." } },
    { cmd: "clickhouse-client -q \"EXPLAIN indexes = 1 SELECT count() FROM events WHERE tenant_id = 42\"", what: { en: "Check how many granules the primary index lets ClickHouse skip.", he: "בודקים על כמה granules ה-primary index נותן ל-ClickHouse לדלג." } },
    { cmd: "bq query --dry_run --use_legacy_sql=false 'SELECT tenant_id, SUM(amount) FROM analytics.events WHERE DATE(ts) = \"2025-11-01\" GROUP BY 1'", what: { en: "BigQuery: see bytes to be processed before paying — compare with and without the partition filter.", he: "BigQuery: רואים כמה בייטים ייסרקו לפני שמשלמים — השווה עם ובלי סינון על ה-partition." } },
    { cmd: "dbt build --select +fct_orders", what: { en: "dbt: build and test fct_orders and everything upstream of it.", he: "dbt: בונים ובודקים את fct_orders וכל מה שמעליו ב-DAG." } }
  ],
  mnemonic: {
    en: "\"Rows for one, columns for all.\" And the BigQuery rule: \"LIMIT limits rows, not the bill.\"",
    he: "\"שורות בשביל אחד, עמודות בשביל כולם.\" והכלל של BigQuery: \"LIMIT מגביל שורות, לא את החשבון.\""
  },
  pitfalls: [
    { en: "Running heavy analytics on the production OLTP primary (or even a replica that is also a failover target) — it evicts hot pages and can create replication lag.", he: "להריץ אנליטיקה כבדה על ה-primary של ה-OLTP בפרודקשן (או אפילו על replica שהוא גם יעד ל-failover) — זה מעיף pages חמים ויכול לייצר replication lag." },
    { en: "Choosing a ClickHouse ORDER BY that doesn't match the filters (e.g. timestamp first when every query filters by tenant) — the sparse index can't skip anything.", he: "לבחור ORDER BY ב-ClickHouse שלא תואם את הסינונים (למשל timestamp ראשון כשכל query מסנן לפי tenant) — ה-sparse index לא יכול לדלג על כלום." },
    { en: "Streaming single-row inserts into ClickHouse — leads to 'Too many parts' and merge storms. Batch or use async inserts / a Kafka engine table.", he: "להזרים inserts של שורה בודדת ל-ClickHouse — מוביל ל-'Too many parts' ולסערת merges. תעבוד ב-batches או עם async inserts / טבלת Kafka engine." },
    { en: "Assuming LIMIT or a WHERE on a non-partition column makes a BigQuery query cheap — billing is by bytes in the columns and partitions scanned.", he: "להניח ש-LIMIT או WHERE על עמודה שאינה ה-partition הופכים query ב-BigQuery לזול — החיוב הוא לפי הבייטים בעמודות וב-partitions שנסרקו." }
  ],
  interview: [
    {
      q: { en: "Why is a column store faster than a row store for analytics, and when is it worse?", he: "למה column store מהיר יותר מ-row store לאנליטיקה, ומתי הוא גרוע יותר?" },
      a: {
        en: "It reads only referenced columns, compresses them 5-10× because values are homogeneous, skips blocks via min/max stats, and processes values in vectorized SIMD batches across many cores. It's worse for point lookups of whole rows, frequent single-row updates/deletes, and high-rate small transactional writes — every row is spread across many column files.",
        he: "הוא קורא רק את העמודות שמופיעות ב-query, דוחס אותן פי 5-10 כי הערכים הומוגניים, מדלג על בלוקים לפי סטטיסטיקות min/max, ומעבד ערכים ב-batches וקטוריים עם SIMD על הרבה cores. הוא גרוע יותר בשליפה של שורות שלמות לפי מפתח, בעדכונים/מחיקות תכופים של שורה בודדת ובקצב גבוה של כתיבות טרנזקציוניות קטנות — כל שורה מפוזרת על פני הרבה קבצי עמודות."
      }
    },
    {
      q: { en: "A BigQuery bill tripled this month. How do you investigate and prevent it?", he: "החשבון של BigQuery שולש החודש. איך אתה חוקר ומונע את זה?" },
      a: {
        en: "Query INFORMATION_SCHEMA.JOBS_BY_PROJECT ordered by total_bytes_billed to find the top queries/users/service accounts (often a scheduled query or dashboard). Fix with partition + cluster, require_partition_filter, selecting only needed columns, pre-aggregated tables/materialized views. Prevent with maximum_bytes_billed, per-user custom quotas, billing alerts, or move steady workloads to capacity (slot) pricing.",
        he: "מריצים query על INFORMATION_SCHEMA.JOBS_BY_PROJECT ממוין לפי total_bytes_billed כדי למצוא את ה-queries/משתמשים/service accounts המובילים (הרבה פעמים scheduled query או dashboard). מתקנים עם partition ו-cluster, require_partition_filter, בחירה רק של העמודות הנחוצות, וטבלאות מסוכמות/materialized views. מונעים עם maximum_bytes_billed, custom quotas לכל משתמש, billing alerts, או מעבר של עומסים קבועים לתמחור capacity (slots)."
      }
    }
  ],
  quiz: [
    {
      q: { en: "SELECT sum(amount) FROM events over 1B rows and 40 columns. Why is a column store dramatically faster?", he: "SELECT sum(amount) FROM events על מיליארד שורות ו-40 עמודות. למה column store מהיר משמעותית?" },
      options: [
        { en: "It caches every query result in RAM", he: "הוא שומר כל תוצאת query ב-RAM" },
        { en: "It reads only the amount column, compressed, and sums it in vectorized batches", he: "הוא קורא רק את עמודת amount, דחוסה, ומסכם אותה ב-batches וקטוריים" },
        { en: "It uses a B-tree index on amount", he: "הוא משתמש ב-B-tree index על amount" },
        { en: "It skips transactions and locking", he: "הוא מדלג על טרנזקציות ונעילות" }
      ],
      answer: 1,
      explain: { en: "Reading 1 of 40 columns plus 5-10× compression cuts I/O by orders of magnitude, and SIMD over batches keeps the CPU efficient.", he: "קריאה של עמודה אחת מתוך 40 יחד עם דחיסה פי 5-10 חותכת את ה-I/O בסדרי גודל, ו-SIMD על batches שומר את ה-CPU יעיל." }
    },
    {
      q: { en: "On BigQuery on-demand, what happens to cost when you add LIMIT 10 to SELECT * FROM a 5 TiB table?", he: "ב-BigQuery on-demand, מה קורה לעלות כשמוסיפים LIMIT 10 ל-SELECT * על טבלה של 5 TiB?" },
      options: [
        { en: "It drops to almost zero", he: "היא יורדת כמעט לאפס" },
        { en: "It drops by half", he: "היא יורדת בחצי" },
        { en: "Nothing — you're still billed for all bytes in the scanned columns", he: "כלום — עדיין משלמים על כל הבייטים בעמודות שנסרקו" },
        { en: "It's free because results are cached", he: "זה חינם כי התוצאות ב-cache" }
      ],
      answer: 2,
      explain: { en: "Billing is by bytes read from the columns and partitions referenced. LIMIT is applied after the scan. Select fewer columns and filter on the partition column.", he: "החיוב הוא לפי הבייטים שנקראים מהעמודות וה-partitions שמופיעים ב-query. LIMIT מופעל אחרי הסריקה. תבחר פחות עמודות ותסנן על עמודת ה-partition." }
    },
    {
      q: { en: "In ClickHouse MergeTree, what does ORDER BY (tenant_id, ts) primarily control?", he: "ב-MergeTree של ClickHouse, על מה ORDER BY (tenant_id, ts) שולט בעיקר?" },
      options: [
        { en: "A uniqueness constraint on (tenant_id, ts)", he: "אילוץ ייחודיות על (tenant_id, ts)" },
        { en: "The physical sort order on disk and the sparse primary index used to skip granules", he: "סדר המיון הפיזי בדיסק וה-sparse primary index שמשמש לדילוג על granules" },
        { en: "How data is split into partitions for TTL", he: "איך ה-data מתחלק ל-partitions בשביל TTL" },
        { en: "The default order of query results", he: "סדר ברירת המחדל של תוצאות query" }
      ],
      answer: 1,
      explain: { en: "MergeTree has no uniqueness. ORDER BY sorts parts on disk and builds a sparse index (one mark per 8,192 rows), so filters on leading key columns skip most data. PARTITION BY is separate.", he: "ב-MergeTree אין ייחודיות. ORDER BY ממיין את ה-parts בדיסק ובונה sparse index (סימון אחד לכל 8,192 שורות), כך שסינון על עמודות המפתח הראשונות מדלג על רוב ה-data. PARTITION BY זה דבר נפרד." }
    },
    {
      q: { en: "What is Snowflake's main architectural advantage for a company where ETL and BI fight over resources?", he: "מה היתרון הארכיטקטוני המרכזי של Snowflake לחברה שבה ה-ETL וה-BI נלחמים על משאבים?" },
      options: [
        { en: "It stores data in rows for faster joins", he: "הוא שומר data בשורות בשביל joins מהירים יותר" },
        { en: "Separate virtual warehouses (compute) can run over the same shared storage without affecting each other", he: "Virtual warehouses נפרדים (compute) יכולים לרוץ מעל אותו storage משותף בלי להשפיע אחד על השני" },
        { en: "It has no per-second billing", he: "אין בו חיוב לפי שנייה" },
        { en: "It requires choosing a DISTKEY per table", he: "הוא מחייב לבחור DISTKEY לכל טבלה" }
      ],
      answer: 1,
      explain: { en: "Storage and compute are decoupled: give ETL an L warehouse and BI an S warehouse over the same tables; each scales and suspends independently.", he: "Storage ו-compute מופרדים: נותנים ל-ETL warehouse בגודל L ול-BI warehouse בגודל S מעל אותן טבלאות; כל אחד עושה scale ונכבה באופן עצמאי." }
    }
  ],
  related: ["pr-big-data", "pr-db-landscape", "pr-data-modeling", "db-indexes"]
});

/* ------------------------------------------------------------------ 25 */
INFRA.lessons.push({
  id: "db-wide-column-kv",
  track: "data",
  order: 25,
  icon: "🗝️",
  level: 3,
  minutes: 16,
  title: { en: "DynamoDB & Cassandra in Practice", he: "DynamoDB ו-Cassandra בפרקטיקה" },
  tldr: {
    en: "In DynamoDB and Cassandra the partition key decides which machine serves a request, so you design keys around your access patterns before writing any code — get it right and you scale linearly; get it wrong and one hot key throttles the whole table.",
    he: "ב-DynamoDB וב-Cassandra ה-partition key קובע איזו מכונה משרתת בקשה, אז מתכננים את המפתחות סביב ה-access patterns לפני שכותבים שורת קוד — אם תעשה את זה נכון, תקבל scale ליניארי; אם תטעה, מפתח חם אחד יעשה throttle לכל הטבלה."
  },
  intro: {
    en: `<p>A developer who knows SQL well creates a first DynamoDB table. Orders get a key, the code is written in a day, and everything takes a few milliseconds. Then the operations team asks for a page with all the pending orders. In Postgres that would be one <code>WHERE</code>. Here it reads the entire table, and the bill shows it.</p>
<p>DynamoDB and Cassandra make a deal with you: they scale almost without limit, if you tell them in advance how you'll read the data. In this lesson we'll choose keys for a small shop, calculate what they cost, see why one popular key can choke a huge table, and learn what's special about Cassandra: consistency that you choose per query, and deletes that wait ten days.</p>`,
    he: `<p>מפתח שמכיר היטב SQL יוצר טבלת DynamoDB ראשונה. ההזמנות מקבלות מפתח, הקוד נכתב ביום אחד, והכול לוקח כמה מילישניות. ואז צוות התפעול מבקש עמוד עם כל ההזמנות הממתינות. ב-Postgres זה היה <code>WHERE</code> אחד. כאן זה קורא את כל הטבלה, ורואים את זה בחשבון.</p>
<p>עם DynamoDB ו-Cassandra אתה עושה עסקה: הם גדלים כמעט בלי גבול, אם תגיד להם מראש איך תקרא את ה-data. בשיעור הזה נבחר מפתחות לחנות קטנה, נחשב כמה הם עולים, נראה למה מפתח פופולרי אחד יכול לחנוק טבלה ענקית, ונלמד מה מיוחד ב-Cassandra: consistency שבוחרים לכל query, ומחיקות שמחכות עשרה ימים.</p>`
  },
  analogy: {
    en: "Think of a huge post office with hundreds of sorting windows. The partition key is the ZIP code: it decides which window handles your letter, and each window has a fixed speed. If every letter in the country is addressed to the same ZIP code, one clerk drowns while 299 sit idle — no matter how many windows you open.",
    he: "תחשוב על סניף דואר ענק עם מאות אשנבים. ה-partition key הוא המיקוד: הוא קובע איזה אשנב מטפל במכתב, ולכל אשנב יש קצב קבוע. אם כל המכתבים בארץ ממוענים לאותו מיקוד, פקיד אחד טובע ו-299 יושבים בטל — לא משנה כמה אשנבים תפתח."
  },
  sections: [
    {
      h: { en: "Two keys, two fast operations", he: "שני מפתחות, שתי פעולות מהירות" },
      body: {
        en: `<p>Both systems hash the <strong>partition key</strong> to decide which partition or node holds the data. Inside a partition, items are kept sorted by a second key: the <strong>sort key</strong> in DynamoDB, the <strong>clustering columns</strong> in Cassandra. This structure gives you exactly two efficient operations:</p>
<ul><li><strong>Get by full key</strong>: <code>PK = 'USER#42' AND SK = 'PROFILE'</code>. O(1), single-digit ms.</li>
<li><strong>Range query inside one partition</strong>: <code>PK = 'USER#42' AND SK BETWEEN 'ORDER#2025-01' AND 'ORDER#2025-12'</code>. Sorted and paginated (DynamoDB returns max 1 MB per page).</li></ul>
<p>Anything else, such as a filter on a non-key attribute or a query across partitions, needs a secondary index or a <strong>Scan</strong>, which reads the whole table and pays for every byte. A <code>FilterExpression</code> in DynamoDB doesn't help. It's applied <em>after</em> the read, so you pay RCUs (read units) for the items it throws away too. That's what happened to the page of pending orders.</p>
<p>There are also hard limits worth memorizing. In DynamoDB an item can be up to 400 KB, and a physical partition serves up to <strong>3,000 RCU and 1,000 WCU</strong> per second and holds ~10 GB. In Cassandra, keep partitions under ~100 MB and ~100k rows, or reads, compaction and repair suffer.</p>
<p>With only two cheap operations, you can't choose the keys first and think about queries later.</p>`,
        he: `<p>שתי המערכות מפעילות hash על ה-<strong>partition key</strong> כדי להחליט איזה partition או node מחזיק את ה-data. בתוך partition, ה-items שמורים ממוינים לפי מפתח שני: ה-<strong>sort key</strong> ב-DynamoDB, ה-<strong>clustering columns</strong> ב-Cassandra. המבנה הזה נותן לך בדיוק שתי פעולות יעילות:</p>
<ul><li><strong>שליפה לפי מפתח מלא</strong>: <code>PK = 'USER#42' AND SK = 'PROFILE'</code>. פעולה של O(1), מילישניות בודדות.</li>
<li><strong>Range query בתוך partition אחד</strong>: <code>PK = 'USER#42' AND SK BETWEEN 'ORDER#2025-01' AND 'ORDER#2025-12'</code>. ממוין ועם pagination (DynamoDB מחזיר לכל היותר 1 MB לעמוד).</li></ul>
<p>כל דבר אחר, כמו סינון לפי attribute שאינו מפתח או query על פני partitions, דורש secondary index או <strong>Scan</strong>, שקורא את כל הטבלה ומשלם על כל בייט. <code>FilterExpression</code> ב-DynamoDB לא עוזר. הוא מופעל <em>אחרי</em> הקריאה, ולכן אתה משלם RCUs (יחידות קריאה) גם על ה-items שהוא זורק. זה מה שקרה לעמוד של ההזמנות הממתינות.</p>
<p>יש גם מגבלות קשיחות ששווה לזכור. ב-DynamoDB item יכול להגיע עד 400 KB, ו-partition פיזי משרת עד <strong>3,000 RCU ו-1,000 WCU</strong> בשנייה ומחזיק בערך 10 GB. ב-Cassandra שמור על partitions מתחת ל-100 MB ובערך 100k שורות, אחרת הקריאות, ה-compaction וה-repair סובלים.</p>
<p>כשיש רק שתי פעולות זולות, אי אפשר לבחור מפתחות קודם ולחשוב על ה-queries אחר כך.</p>`
      }
    },
    {
      h: { en: "Write the questions first, then the keys", he: "קודם כותבים את השאלות, אחר כך את המפתחות" },
      body: {
        en: `<p>In SQL you normalize, and work out the queries later. Here it's the other way around: <strong>list every access pattern first</strong>, with its frequency, and then design the keys so that each pattern is one Query. For our shop, the list and the keys look like this:</p>
<pre>Access patterns (e-commerce):
 1. Get customer profile              PK=CUST#c1        SK=PROFILE
 2. List customer's orders, newest    PK=CUST#c1        SK begins_with ORDER#   (ScanIndexForward=false)
 3. Get order + its line items        PK=ORDER#o9       SK begins_with (ITEM# | META)
 4. Orders by status (ops dashboard)  GSI1PK=STATUS#PENDING#&lt;shard&gt;  GSI1SK=2025-11-14T10:00Z</pre>
<p>Try to match each question with the two fast operations. The profile is a get by full key. The orders of a customer are a range inside one partition, read backwards to get the newest first. The page of pending orders, number 4, gets its own index (GSI), and you'll see in the next section why its key ends with a shard number.</p>
<p>Notice that customers and orders share one table, with generic <code>PK</code>/<code>SK</code> attributes and a prefix for each type. This is <strong>single-table design</strong>. Related items share a partition, so one Query returns a customer and their recent orders, "pre-joined". You save round trips, and have one table to provision and monitor. On the other hand, it's harder to read, harder to change when new access patterns appear, and analytics need an export (S3 export, or Streams to a warehouse). Many teams use a few tables per bounded context instead. It's a tool, not a religion.</p>
<p>Cassandra's version is "one table per query". You deliberately duplicate the data into <code>orders_by_customer</code> and <code>orders_by_status</code> and write to both, often with a logged <code>BATCH</code> for atomicity across the tables.</p>
<p>The keys are ready. Will they hold the load, and at what price?</p>`,
        he: `<p>ב-SQL עושים נרמול, ומבינים את ה-queries אחר כך. כאן זה הפוך: <strong>קודם רושמים כל access pattern</strong>, עם התדירות שלו, ואז מתכננים את המפתחות כך שכל pattern יהיה Query אחד. בחנות שלנו, הרשימה והמפתחות נראים כך:</p>
<pre>Access patterns (e-commerce):
 1. Get customer profile              PK=CUST#c1        SK=PROFILE
 2. List customer's orders, newest    PK=CUST#c1        SK begins_with ORDER#   (ScanIndexForward=false)
 3. Get order + its line items        PK=ORDER#o9       SK begins_with (ITEM# | META)
 4. Orders by status (ops dashboard)  GSI1PK=STATUS#PENDING#&lt;shard&gt;  GSI1SK=2025-11-14T10:00Z</pre>
<p>נסה להתאים כל שאלה לאחת משתי הפעולות המהירות. הפרופיל הוא שליפה לפי מפתח מלא. ההזמנות של לקוח הן טווח בתוך partition אחד, שנקרא מהסוף כדי לקבל קודם את החדשות. העמוד של ההזמנות הממתינות, מספר 4, מקבל index משלו (GSI), ובחלק הבא תראה למה המפתח שלו נגמר במספר shard.</p>
<p>שים לב שהלקוחות וההזמנות חולקים טבלה אחת, עם attributes גנריים <code>PK</code>/<code>SK</code> ו-prefix לכל סוג. זה <strong>single-table design</strong>. ישויות קשורות חולקות partition, ולכן Query אחד מחזיר לקוח ואת ההזמנות האחרונות שלו, "pre-joined". חוסכים round trips, ויש טבלה אחת לעשות לה provisioning ומוניטורינג. מצד שני, קשה יותר לקרוא אותה, קשה יותר לשנות אותה כשמופיעים access patterns חדשים, ואנליטיקה דורשת export (S3 export, או Streams ל-warehouse). הרבה צוותים מעדיפים כמה טבלאות לכל bounded context. זה כלי, לא דת.</p>
<p>הגרסה של Cassandra היא "טבלה לכל query". משכפלים את ה-data בכוונה ל-<code>orders_by_customer</code> ול-<code>orders_by_status</code> וכותבים לשתיהן, לרוב עם <code>BATCH</code> מסוג logged בשביל אטומיות בין הטבלאות.</p>
<p>המפתחות מוכנים. האם הם יעמדו בעומס, ובאיזה מחיר?</p>`
      }
    },
    {
      h: { en: "What it costs, and the key that got too popular", he: "כמה זה עולה, והמפתח שנהיה פופולרי מדי" },
      body: {
        en: `<p>DynamoDB sells capacity in units. <strong>1 WCU</strong> is one write/s of up to 1 KB. <strong>1 RCU</strong> is one strongly consistent read/s of up to 4 KB, or two eventually consistent ones. Transactional reads and writes cost 2×, and sizes round up. The rounding is easy to miss, so follow it in the first line:</p>
<pre>500 writes/s of 2.5 KB items      -&gt; 500 x ceil(2.5/1) = 1,500 WCU
2,000 eventually-consistent reads/s of 6 KB -&gt; 2,000 x ceil(6/4) / 2 = 2,000 RCU
On-demand (us-east-1, ~$0.625 per million WRU / ~$0.125 per million RRU):
  1,500 WRU/s x 2.6M s/month = 3.9B WRU -&gt; ~$2,440/month for writes
Provisioned at ~$0.00065 per WCU-hour: 1,500 x 730 h -&gt; ~$712/month (before autoscaling headroom)</pre>
<p>The same writes cost more than three times as much on-demand as provisioned. So use on-demand for spiky or unknown traffic and for new tables, and provisioned with autoscaling (target 70%) for a steady load.</p>
<p>But capacity that you paid for can still be out of reach. The capacity of a table is spread across its partitions, and one key can never exceed 3,000 RCU / 1,000 WCU. This is a <strong>hot partition</strong>. <strong>Adaptive capacity</strong> helps: it instantly lends unused capacity to hot partitions, and can move a hot item to a partition of its own ("split for heat"). But a <em>single</em> item key that needs 5,000 writes/s is still throttled.</p>
<p>The fix is <strong>write sharding</strong>: split the key into several, as in <code>PK = 'COUNTER#likes#' + random(0..9)</code>, and sum the 10 on read. To find out which key is hot, use <strong>CloudWatch Contributor Insights</strong>.</p>
<p>The same care applies to <strong>secondary indexes</strong>, which come in two kinds:</p>
<ul><li>A <strong>GSI</strong> can have any partition and sort key and can be created anytime. It's eventually consistent only, and has its own capacity (20 per table by default). If a GSI is throttled, <em>writes to the base table are throttled too</em> (back-pressure). A key with low cardinality, such as <code>status</code>, is a hot partition waiting to happen, and that's why our pending orders got a shard number.</li>
<li>An <strong>LSI</strong> has the same partition key and a different sort key, and must be defined when the table is created. It supports strong reads. You can have max 5, and each item collection is capped at 10 GB.</li></ul>
<p>One more feature is worth knowing. <strong>DynamoDB Streams</strong> is a change log, ordered per item and kept for 24 hours. It can trigger a Lambda that publishes events (outbox), maintain aggregates, replicate to OpenSearch, or feed Global Tables.</p>
<p>In DynamoDB, AWS runs the machines. Cassandra shows you what happens underneath.</p>`,
        he: `<p>DynamoDB מוכר capacity ביחידות. <strong>1 WCU</strong> הוא כתיבה אחת בשנייה של עד 1 KB. <strong>1 RCU</strong> הוא קריאה strongly consistent אחת בשנייה של עד 4 KB, או שתי קריאות eventually consistent. קריאות וכתיבות טרנזקציוניות עולות פי 2, והגדלים מעוגלים כלפי מעלה. את העיגול קל לפספס, אז עקוב אחריו בשורה הראשונה:</p>
<pre>500 writes/s of 2.5 KB items      -&gt; 500 x ceil(2.5/1) = 1,500 WCU
2,000 eventually-consistent reads/s of 6 KB -&gt; 2,000 x ceil(6/4) / 2 = 2,000 RCU
On-demand (us-east-1, ~$0.625 per million WRU / ~$0.125 per million RRU):
  1,500 WRU/s x 2.6M s/month = 3.9B WRU -&gt; ~$2,440/month for writes
Provisioned at ~$0.00065 per WCU-hour: 1,500 x 730 h -&gt; ~$712/month (before autoscaling headroom)</pre>
<p>אותן כתיבות עולות ב-on-demand יותר מפי שלושה מאשר ב-provisioned. לכן השתמש ב-on-demand לתעבורה קופצנית או לא ידועה ולטבלאות חדשות, וב-provisioned עם autoscaling (יעד 70%) לעומס יציב.</p>
<p>אבל גם capacity ששילמת עליו יכול להיות מחוץ להישג יד. ה-capacity של הטבלה מתחלק בין ה-partitions, ומפתח אחד אף פעם לא יעבור 3,000 RCU / 1,000 WCU. זה <strong>hot partition</strong>. <strong>Adaptive capacity</strong> עוזר: הוא מלווה מיד capacity לא מנוצל ל-partitions חמים, ויכול להעביר item חם ל-partition משלו ("split for heat"). אבל מפתח של item <em>בודד</em> שצריך 5,000 כתיבות בשנייה עדיין יקבל throttle.</p>
<p>הפתרון הוא <strong>write sharding</strong>: מפצלים את המפתח לכמה מפתחות, כמו <code>PK = 'COUNTER#likes#' + random(0..9)</code>, ובקריאה מסכמים את ה-10. כדי לגלות איזה מפתח חם, השתמש ב-<strong>CloudWatch Contributor Insights</strong>.</p>
<p>אותה זהירות נדרשת גם ב-<strong>secondary indexes</strong>, שמגיעים בשני סוגים:</p>
<ul><li>ל-<strong>GSI</strong> יכולים להיות כל partition key ו-sort key שתרצה, ואפשר ליצור אותו בכל זמן. הוא רק eventually consistent, ויש לו capacity משלו (20 לטבלה כברירת מחדל). אם GSI מקבל throttle, <em>גם הכתיבות לטבלת הבסיס מקבלות throttle</em> (back-pressure). מפתח עם cardinality נמוך, כמו <code>status</code>, הוא hot partition שמחכה לקרות, ובגלל זה ההזמנות הממתינות שלנו קיבלו מספר shard.</li>
<li>ל-<strong>LSI</strong> יש אותו partition key ו-sort key אחר, וחייבים להגדיר אותו ביצירת הטבלה. הוא תומך בקריאות strong. אפשר עד 5 כאלה, וכל item collection מוגבל ל-10 GB.</li></ul>
<p>כדאי להכיר עוד יכולת אחת. <strong>DynamoDB Streams</strong> הוא change log, מסודר לכל item ונשמר 24 שעות. הוא יכול להפעיל Lambda שמפרסמת events (outbox), לתחזק אגרגציות, לשכפל ל-OpenSearch או להזין Global Tables.</p>
<p>את המכונות של DynamoDB מריצה AWS. ב-Cassandra רואים מה קורה מתחת למכסה.</p>`
      }
    },
    {
      h: { en: "Cassandra: no master, and you choose the consistency", he: "Cassandra: אין master, ואת ה-consistency בוחר אתה" },
      body: {
        en: `<p>In Cassandra every node is equal. The nodes sit on a <strong>token ring</strong> with consistent hashing (and vnodes, <code>num_tokens: 16</code> by default in 4.x). The partition key is hashed (Murmur3) to a token, and the next <strong>RF</strong> nodes clockwise hold the replicas. With <code>NetworkTopologyStrategy</code> they're chosen across racks and data centers. Any node can be the <strong>coordinator</strong> of a request. The number of replicas is set per keyspace:</p>
<pre>CREATE KEYSPACE shop WITH replication =
  {'class': 'NetworkTopologyStrategy', 'eu-west': 3, 'us-east': 3};</pre>
<p>Six copies of every row, three in each region. How many of them must answer before a read or a write succeeds? You decide <strong>per query</strong>:</p>
<table><tr><th>Level</th><th>Replicas that must answer (RF=3)</th><th>Use</th></tr>
<tr><td>ONE</td><td>1</td><td>Fast, may read stale data</td></tr>
<tr><td>QUORUM</td><td>⌊ΣRF/2⌋+1 across all DCs (4 of 6)</td><td>Strong, but pays cross-DC latency</td></tr>
<tr><td>LOCAL_QUORUM</td><td>2 of 3 in the local DC</td><td>The production default for multi-DC</td></tr>
<tr><td>ALL</td><td>3</td><td>Any one node down = failure. Avoid.</td></tr></table>
<p>The rule behind the table: if <strong>R + W &gt; N</strong>, a read is guaranteed to meet at least one replica with the latest acknowledged write. With RF=3, LOCAL_QUORUM reads and LOCAL_QUORUM writes give 2 + 2 &gt; 3, and you survive one node down per DC. Write ONE and read ONE (1 + 1 ≤ 3), and you get eventual consistency.</p>
<p>What about a replica that was down and missed writes? The coordinator keeps <strong>hints</strong> for it (<code>max_hint_window</code> is 3 h by default) and replays them when it returns. Read repair fixes the differences that reads come across. Everything else needs <strong>anti-entropy repair</strong>, and skipping that one has a strange consequence.</p>`,
        he: `<p>ב-Cassandra כל ה-nodes שווים. הם יושבים על <strong>token ring</strong> עם consistent hashing (ועם vnodes, <code>num_tokens: 16</code> כברירת מחדל ב-4.x). ה-partition key עובר hash (Murmur3) ל-token, ו-<strong>RF</strong> ה-nodes הבאים עם כיוון השעון מחזיקים את ה-replicas. עם <code>NetworkTopologyStrategy</code> הם נבחרים כך שיתפזרו בין racks ו-data centers. כל node יכול להיות ה-<strong>coordinator</strong> של בקשה. את מספר ה-replicas קובעים לכל keyspace:</p>
<pre>CREATE KEYSPACE shop WITH replication =
  {'class': 'NetworkTopologyStrategy', 'eu-west': 3, 'us-east': 3};</pre>
<p>שישה עותקים של כל שורה, שלושה בכל אזור. כמה מהם צריכים לענות כדי שקריאה או כתיבה תצליח? את זה מחליטים <strong>לכל query</strong>:</p>
<table><tr><th>Level</th><th>כמה replicas חייבים לענות (RF=3)</th><th>שימוש</th></tr>
<tr><td>ONE</td><td>1</td><td>מהיר, עלול לקרוא data ישן</td></tr>
<tr><td>QUORUM</td><td><code>⌊ΣRF/2⌋+1</code> על פני כל ה-DCs (4 מתוך 6)</td><td>חזק, אבל משלם latency בין DCs</td></tr>
<tr><td>LOCAL_QUORUM</td><td>2 מתוך 3 ב-DC המקומי</td><td>ברירת המחדל בפרודקשן ל-multi-DC</td></tr>
<tr><td>ALL</td><td>3</td><td>node אחד למטה = כישלון. להימנע.</td></tr></table>
<p>הכלל שמאחורי הטבלה: אם <strong>R + W &gt; N</strong>, מובטח שקריאה תפגוש לפחות replica אחד עם הכתיבה האחרונה שאושרה. עם RF=3, קריאות LOCAL_QUORUM וכתיבות LOCAL_QUORUM נותנות <code>2 + 2 &gt; 3</code>, ואתה שורד node אחד למטה בכל DC. כתיבה ב-ONE וקריאה ב-ONE (<code>1 + 1 ≤ 3</code>) נותנות eventual consistency.</p>
<p>ומה עם replica שהיה למטה ופספס כתיבות? ה-coordinator שומר בשבילו <strong>hints</strong> (<code>max_hint_window</code> הוא 3 שעות כברירת מחדל) ומריץ אותם כשהוא חוזר. read repair מתקן הבדלים שקריאות נתקלות בהם. כל השאר דורש <strong>anti-entropy repair</strong>, ולדילוג עליו יש תוצאה מוזרה.</p>`
      }
    },
    {
      h: { en: "Deletes that come back from the dead", he: "מחיקות שקמות לתחייה" },
      body: {
        en: `<p>Cassandra stores data in an LSM tree of immutable SSTables, so a DELETE can't erase anything in place. It writes a marker, a <strong>tombstone</strong>. Compaction removes tombstones only after <code>gc_grace_seconds</code> (default 864000 = <strong>10 days</strong>).</p>
<p>Why wait? Suppose a replica was down during the delete and missed the tombstone. If the others purge it too early, nobody remembers the delete, and the stale replica brings the old row back to life (<strong>zombie data</strong>). Hence the iron rule: <strong>run a full repair on every node within gc_grace_seconds</strong>, with Cassandra Reaper, or with <code>nodetool repair -pr</code> on each node on a schedule.</p>
<p>Tombstones also slow down reads. A table that's used as a queue (insert, process, delete), or a wide partition with frequent deletes, makes each read scan thousands of them. First come warnings such as <code>Read 120 live rows and 45000 tombstone cells</code> (the threshold is 1,000). Past 100,000 you get <code>TombstoneOverwhelmingException</code>, and the query fails. Tombstones have less obvious sources too: inserting <code>null</code> columns writes them, and a TTL becomes one when it expires.</p>
<p>The fix is in the model. Use time-bucketed partitions that you drop whole, TWCS compaction for time series with a TTL, and never use Cassandra as a queue.</p>
<p>For daily operations, start with <code>nodetool status</code>. Which line needs your attention?</p>
<pre>$ nodetool status shop
Datacenter: eu-west
--  Address     Load      Tokens  Owns   Host ID   Rack
UN  10.0.1.11   412 GiB   16      33.4%  9f3c...   1a
UN  10.0.2.12   405 GiB   16      33.2%  1b7e...   1b
DN  10.0.3.13   398 GiB   16      33.4%  c2d1...   1c   &lt;- Down/Normal</pre>
<p>UN means Up/Normal. The last node is DN, down. The others collect hints for it, but only for 3 hours. After that it will need a repair.</p>
<blockquote>⚠️ Production tip: after adding nodes, run <code>nodetool cleanup</code> on the old nodes to drop data they no longer own. Watch <code>nodetool tablehistograms</code> for partition size outliers and <code>nodetool compactionstats</code> for pending compactions — a growing backlog means disk and read latency trouble ahead.</blockquote>
<p>Back to the developer and the page of pending orders. The question needed its own access pattern: a GSI with a sharded key in DynamoDB, or an <code>orders_by_status</code> table in Cassandra. The work moved from the query to the design.</p>
<p>Remember: write the questions first, spread the hot keys, and repair before gc_grace. To see what an LSM tree is and why deletes work this way, continue to <a href="#/lesson/db-storage-engines">storage engines</a>. If you're still not sure that you need NoSQL, read <a href="#/lesson/db-sql-vs-nosql">SQL vs NoSQL</a>.</p>`,
        he: `<p>Cassandra שומרת data ב-LSM tree של SSTables שלא משתנים, ולכן DELETE לא יכול למחוק שום דבר במקום. הוא כותב סימון, <strong>tombstone</strong>. ה-compaction מסיר tombstones רק אחרי <code>gc_grace_seconds</code> (ברירת מחדל 864000 = <strong>10 ימים</strong>).</p>
<p>למה לחכות? נניח ש-replica היה למטה בזמן המחיקה ופספס את ה-tombstone. אם האחרים ינקו אותו מוקדם מדי, אף אחד לא יזכור את המחיקה, וה-replica המיושן יחזיר לחיים את השורה הישנה (<strong>zombie data</strong>). מכאן כלל הברזל: <strong>הרץ full repair על כל node בתוך gc_grace_seconds</strong>, עם Cassandra Reaper, או עם <code>nodetool repair -pr</code> על כל node לפי לו"ז.</p>
<p>tombstones גם מאטים קריאות. טבלה שמתנהגת כמו queue (insert, עיבוד, delete), או partition רחב עם מחיקות תכופות, גורמים לכל קריאה לסרוק אלפים מהם. קודם באות אזהרות כמו <code>Read 120 live rows and 45000 tombstone cells</code> (הסף הוא 1,000). מעל 100,000 מקבלים <code>TombstoneOverwhelmingException</code>, וה-query נכשל. יש להם גם מקורות פחות ברורים: insert של עמודות <code>null</code> כותב אותם, ו-TTL הופך לכזה כשהוא פג.</p>
<p>הפתרון נמצא במודל. השתמש ב-partitions לפי חלון זמן שמוחקים בשלמותם, ב-compaction מסוג TWCS ל-time series עם TTL, ולעולם אל תשתמש ב-Cassandra כ-queue.</p>
<p>בתפעול היומיומי התחל מ-<code>nodetool status</code>. איזו שורה צריכה את תשומת הלב שלך?</p>
<pre>$ nodetool status shop
Datacenter: eu-west
--  Address     Load      Tokens  Owns   Host ID   Rack
UN  10.0.1.11   412 GiB   16      33.4%  9f3c...   1a
UN  10.0.2.12   405 GiB   16      33.2%  1b7e...   1b
DN  10.0.3.13   398 GiB   16      33.4%  c2d1...   1c   &lt;- Down/Normal</pre>
<p>UN פירושו Up/Normal. ה-node האחרון הוא DN: הוא למטה, ונאספים בשבילו hints, אבל רק במשך 3 שעות. אחרי זה הוא יצטרך repair.</p>
<blockquote>⚠️ טיפ לפרודקשן: אחרי שמוסיפים nodes, תריץ <code>nodetool cleanup</code> על ה-nodes הישנים כדי למחוק data שכבר לא שייך להם. תעקוב אחרי <code>nodetool tablehistograms</code> בשביל partitions חריגים בגודלם ואחרי <code>nodetool compactionstats</code> בשביל compactions ממתינים — backlog שגדל אומר שבעיות דיסק ו-latency בקריאות בדרך.</blockquote>
<p>נחזור למפתח ולעמוד של ההזמנות הממתינות. השאלה הזאת הייתה צריכה access pattern משלה: GSI עם מפתח שמחולק ל-shards ב-DynamoDB, או טבלת <code>orders_by_status</code> ב-Cassandra. העבודה עברה מה-query לתכנון.</p>
<p>זכור: קודם כותבים את השאלות, מפזרים את המפתחות החמים, ועושים repair לפני gc_grace. כדי לראות מה זה LSM tree ולמה מחיקות עובדות ככה, המשך ל-<a href="#/lesson/db-storage-engines">storage engines</a>. אם אתה עדיין לא בטוח שאתה צריך NoSQL, קרא את <a href="#/lesson/db-sql-vs-nosql">SQL מול NoSQL</a>.</p>`
      }
    }
  ],
  diagram: `DynamoDB                                   Cassandra ring (RF=3)
 hash(PK) -> partition                          N1
 +-----------+ +-----------+ +-----------+    /    \\
 | P1 3k RCU | | P2 HOT!!  | | P3        |  N6      N2   <- key K: hash -> token between N1,N2
 | 1k WCU    | | throttled | |           |  |        |      replicas = N2, N3, N4
 +-----------+ +-----------+ +-----------+  N5      N3
   items sorted by SK inside a partition      \\    /
                                                N4
 R + W > N  ->  LOCAL_QUORUM(2) + LOCAL_QUORUM(2) > 3`,
  handsOn: [
    { cmd: "aws dynamodb query --table-name shop --key-condition-expression \"PK = :pk AND begins_with(SK, :o)\" --expression-attribute-values '{\":pk\":{\"S\":\"CUST#c1\"},\":o\":{\"S\":\"ORDER#\"}}' --no-scan-index-forward --return-consumed-capacity TOTAL", what: { en: "Query a customer's orders newest-first and see how many RCUs it consumed.", he: "Query על ההזמנות של לקוח מהחדשה לישנה, ולראות כמה RCUs זה צרך." } },
    { cmd: "aws dynamodb update-contributor-insights --table-name shop --contributor-insights-action ENABLE", what: { en: "Turn on Contributor Insights to see the most accessed and most throttled partition keys.", he: "מפעילים Contributor Insights כדי לראות את ה-partition keys הכי נגישים והכי מקבלים throttle." } },
    { cmd: "nodetool status && nodetool tablestats shop.orders | grep -Ei 'partition maximum|tombstones'", what: { en: "Cassandra: node states (UN/DN), max partition size and tombstones per read slice.", he: "Cassandra: מצב ה-nodes (UN/DN), גודל ה-partition המקסימלי ו-tombstones לכל קריאה." } },
    { cmd: "cqlsh -e \"CONSISTENCY LOCAL_QUORUM; TRACING ON; SELECT * FROM shop.orders_by_customer WHERE customer_id = 42 LIMIT 20;\"", what: { en: "Run a query with LOCAL_QUORUM and tracing to see which replicas answered and how long each step took.", he: "מריצים query עם LOCAL_QUORUM ו-tracing כדי לראות אילו replicas ענו וכמה זמן לקח כל שלב." } }
  ],
  mnemonic: {
    en: "\"Patterns before tables, keys before code.\" For Cassandra: \"R + W > N, or you'll read it again.\" And \"Repair before ten\" — repair within gc_grace (10 days) or the dead come back.",
    he: "\"Patterns לפני טבלאות, מפתחות לפני קוד.\" ל-Cassandra: \"R + W > N, אחרת תקרא ישן.\" ו-\"Repair לפני עשר\" — repair בתוך gc_grace (10 ימים), אחרת המתים חוזרים."
  },
  pitfalls: [
    { en: "Low-cardinality partition keys (date, status, country, a single tenant that's 80% of traffic) — all traffic lands on a few partitions and throttles despite plenty of table capacity.", he: "Partition keys עם cardinality נמוך (תאריך, status, מדינה, tenant אחד שהוא 80% מהתעבורה) — כל התעבורה נוחתת על כמה partitions ומקבלת throttle למרות שיש המון capacity בטבלה." },
    { en: "Using Scan + FilterExpression in a request path — it reads (and bills) the whole table and gets slower as data grows.", he: "להשתמש ב-Scan עם FilterExpression בנתיב של בקשה — זה קורא (ומחייב על) כל הטבלה ונהיה איטי יותר ככל שה-data גדל." },
    { en: "Under-provisioning a GSI: when the GSI throttles, base-table writes are throttled too.", he: "לתת ל-GSI פחות מדי capacity: כשה-GSI מקבל throttle, גם הכתיבות לטבלת הבסיס מקבלות throttle." },
    { en: "Never running Cassandra repair, or running it less often than gc_grace_seconds — deleted data comes back from the dead.", he: "לא להריץ repair ב-Cassandra, או להריץ אותו בתדירות נמוכה מ-gc_grace_seconds — data שנמחק חוזר מהמתים." }
  ],
  interview: [
    {
      q: { en: "How would you model a 'like counter' for a viral post that gets 20,000 likes per second in DynamoDB?", he: "איך תמדל ב-DynamoDB 'מונה לייקים' לפוסט ויראלי שמקבל 20,000 לייקים בשנייה?" },
      a: {
        en: "A single item caps at 1,000 WCU, so shard the counter: N items like POST#p1#COUNT#0..49 (50 × 1,000 > 20k, with headroom), increment a random shard with UpdateItem ADD, and read by BatchGetItem-ing all shards and summing (cache the total for a few seconds). Alternatively buffer in a stream/queue and apply aggregated increments every second. Dedupe who-liked separately in a PK=POST#p1, SK=USER#u item with a conditional put.",
        he: "item בודד מוגבל ל-1,000 WCU, אז עושים sharding למונה: N items כמו POST#p1#COUNT#0..49 (50 × 1,000 > 20k, עם מרווח), מעלים shard אקראי עם UpdateItem ADD, וקוראים עם BatchGetItem על כל ה-shards ומסכמים (עם cache לסכום לכמה שניות). חלופה: לאגור ב-stream/queue ולהחיל increments מסוכמים כל שנייה. את ה-dedupe של מי עשה לייק שומרים בנפרד ב-item של PK=POST#p1, SK=USER#u עם conditional put."
      }
    },
    {
      q: { en: "In Cassandra with RF=3 in two DCs, which consistency levels would you use and why?", he: "ב-Cassandra עם RF=3 בשני DCs, באילו consistency levels תשתמש ולמה?" },
      a: {
        en: "LOCAL_QUORUM for both reads and writes: 2 + 2 > 3 gives read-your-writes within the DC, tolerates one node down per DC, and avoids cross-DC round trips on the request path. Cross-DC replication still happens asynchronously. Use EACH_QUORUM or QUORUM only where you truly need cross-DC strong consistency and accept the latency; avoid ALL.",
        he: "LOCAL_QUORUM גם לקריאות וגם לכתיבות: 2 + 2 > 3 נותן read-your-writes בתוך ה-DC, סובל node אחד למטה בכל DC, ונמנע מ-round trips בין DCs בנתיב הבקשה. השכפול בין ה-DCs עדיין קורה אסינכרונית. EACH_QUORUM או QUORUM רק איפה שבאמת צריך consistency חזק בין DCs ומוכנים לשלם ב-latency; להימנע מ-ALL."
      }
    }
  ],
  quiz: [
    {
      q: { en: "A DynamoDB table has 40,000 WCU provisioned but throttles at ~1,000 writes/s. Most likely cause?", he: "לטבלת DynamoDB יש 40,000 WCU אבל היא מקבלת throttle בערך ב-1,000 כתיבות בשנייה. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "The table needs to be on-demand", he: "הטבלה צריכה לעבור ל-on-demand" },
        { en: "Writes concentrate on one partition key, which caps at ~1,000 WCU", he: "הכתיבות מתרכזות ב-partition key אחד, שמוגבל לבערך 1,000 WCU" },
        { en: "Items are larger than 400 KB", he: "ה-items גדולים מ-400 KB" },
        { en: "Streams are enabled", he: "Streams מופעלים" }
      ],
      answer: 1,
      explain: { en: "A single partition key can't exceed 1,000 WCU / 3,000 RCU regardless of table capacity. Find it with Contributor Insights and spread writes (write sharding, better key).", he: "Partition key בודד לא יכול לעבור 1,000 WCU / 3,000 RCU בלי קשר ל-capacity של הטבלה. מוצאים אותו עם Contributor Insights ומפזרים את הכתיבות (write sharding, מפתח טוב יותר)." }
    },
    {
      q: { en: "How many WCU do 300 writes/s of 3.5 KB items need (standard, non-transactional)?", he: "כמה WCU צריך בשביל 300 כתיבות בשנייה של items בגודל 3.5 KB (רגיל, לא טרנזקציוני)?" },
      options: [
        { en: "300", he: "300" },
        { en: "1,050", he: "1,050" },
        { en: "1,200", he: "1,200" },
        { en: "2,400", he: "2,400" }
      ],
      answer: 2,
      explain: { en: "Each write rounds up to 1 KB units: ceil(3.5) = 4 WCU per write × 300 = 1,200 WCU. Transactional would be 2,400.", he: "כל כתיבה מעוגלת ליחידות של 1 KB: ceil(3.5) = 4 WCU לכתיבה × 300 = 1,200 WCU. טרנזקציוני היה 2,400." }
    },
    {
      q: { en: "Cassandra, RF=3. Which combination guarantees reads see the latest acknowledged write?", he: "Cassandra, RF=3. איזה שילוב מבטיח שקריאות יראו את הכתיבה האחרונה שאושרה?" },
      options: [
        { en: "Write ONE, read ONE", he: "כתיבה ב-ONE, קריאה ב-ONE" },
        { en: "Write ONE, read QUORUM", he: "כתיבה ב-ONE, קריאה ב-QUORUM" },
        { en: "Write QUORUM, read QUORUM", he: "כתיבה ב-QUORUM, קריאה ב-QUORUM" },
        { en: "Write ANY, read ONE", he: "כתיבה ב-ANY, קריאה ב-ONE" }
      ],
      answer: 2,
      explain: { en: "R + W > N: 2 + 2 = 4 > 3, so the read set always overlaps the write set. ONE + QUORUM = 1 + 2 = 3, not > 3.", he: "R + W > N: 2 + 2 = 4 > 3, כך שקבוצת הקריאה תמיד חופפת לקבוצת הכתיבה. ONE + QUORUM = 1 + 2 = 3, לא גדול מ-3." }
    },
    {
      q: { en: "Why must Cassandra repair complete within gc_grace_seconds?", he: "למה repair ב-Cassandra חייב להסתיים בתוך gc_grace_seconds?" },
      options: [
        { en: "Otherwise SSTables can't be compacted at all", he: "אחרת אי אפשר לעשות compaction ל-SSTables בכלל" },
        { en: "A replica that missed a delete may resurrect the data after other replicas purge the tombstone", he: "Replica שפספס מחיקה עלול להחיות את ה-data אחרי שה-replicas האחרים מחקו את ה-tombstone" },
        { en: "Hints expire and the node is removed from the ring", he: "ה-hints פגים וה-node מוצא מה-ring" },
        { en: "The commit log fills the disk", he: "ה-commit log ממלא את הדיסק" }
      ],
      answer: 1,
      explain: { en: "Repair propagates tombstones to all replicas before they become purgeable; skipping it causes zombie data.", he: "Repair מפיץ את ה-tombstones לכל ה-replicas לפני שמותר למחוק אותם; לדלג עליו גורם ל-zombie data." }
    }
  ],
  related: ["db-sharding", "db-cap", "db-sql-vs-nosql", "pr-db-landscape", "pr-data-modeling"]
});

/* ------------------------------------------------------------------ 26 */
INFRA.lessons.push({
  id: "db-vector",
  track: "data",
  order: 26,
  icon: "🧭",
  level: 3,
  minutes: 15,
  title: { en: "Vector Databases & Embeddings", he: "Vector Databases ו-Embeddings" },
  tldr: {
    en: "An embedding turns text or images into a vector where 'similar meaning' means 'close in space'; a vector DB finds the nearest vectors fast using approximate indexes like HNSW — trading a little recall for 100× lower latency — and your real problems will be memory sizing, metadata filters and re-embedding.",
    he: "Embedding הופך טקסט או תמונה לוקטור שבו 'משמעות דומה' = 'קרוב במרחב'; vector DB מוצא את הוקטורים הקרובים מהר בעזרת indexes משוערים כמו HNSW — מוותר על קצת recall בשביל latency נמוך פי 100 — והבעיות האמיתיות שלך יהיו חישובי זיכרון, סינון לפי metadata ו-re-embedding."
  },
  intro: {
    en: `<p>A customer types "how do I get my money back" into the help center and gets no results. The article exists, but it's called "Refund policy", and it doesn't share a single word with the question. A person would have found it immediately.</p>
<p>Search by meaning solves this, and it's also the retrieval step behind most chatbots that answer from your documents. We'll follow the question from text to vector, find its neighbors quickly among millions, do it inside the Postgres you already have, and then deal with what hurts in production: memory, filters, and the day you replace the model.</p>`,
    he: `<p>לקוח כותב במרכז העזרה "איך אני מקבל את הכסף בחזרה" ולא מקבל שום תוצאה. המאמר קיים, אבל קוראים לו "מדיניות החזרים", ואין לו אפילו מילה משותפת אחת עם השאלה. אדם היה מוצא אותו מיד.</p>
<p>חיפוש לפי משמעות פותר את זה, והוא גם שלב השליפה מאחורי רוב הצ'אטבוטים שעונים מתוך המסמכים שלך. נלווה את השאלה מטקסט לוקטור, נמצא מהר את השכנים שלה בין מיליונים, נעשה את זה בתוך ה-Postgres שכבר יש לך, ואז נטפל במה שכואב בפרודקשן: זיכרון, סינונים, והיום שבו מחליפים מודל.</p>`
  },
  analogy: {
    en: "Imagine a giant map where every document is a pin, placed so that documents about similar things sit near each other — all 'refund policy' pins in one neighborhood, 'Kubernetes networking' in another. A search drops a new pin for your question and asks 'who are my nearest neighbors?' HNSW is like a highway system: you take the motorway to the right city, then side streets to the exact block, instead of measuring the distance to every pin on the map.",
    he: "תדמיין מפה ענקית שבה כל מסמך הוא נעץ, ממוקם כך שמסמכים על נושאים דומים יושבים קרוב — כל הנעצים של 'מדיניות החזרים' בשכונה אחת, 'רשתות ב-Kubernetes' בשכונה אחרת. חיפוש נועץ נעץ חדש בשביל השאלה שלך ושואל 'מי השכנים הכי קרובים שלי?'. HNSW זה כמו מערכת כבישים: נוסעים בכביש מהיר לעיר הנכונה, ואז ברחובות צדדיים לבלוק המדויק, במקום למדוד את המרחק לכל נעץ במפה."
  },
  sections: [
    {
      h: { en: "Turning meaning into distance", he: "להפוך משמעות למרחק" },
      body: {
        en: `<p>An <strong>embedding model</strong> takes an input (a sentence, a chunk of code, an image) and returns a vector: a list of numbers with a fixed length. OpenAI's <code>text-embedding-3-small</code> returns 1536 of them, many open models (BGE, E5) return 1024, and <code>all-MiniLM-L6-v2</code> returns 384. The model is trained so that inputs with a similar meaning land close together. That's how "how do I get my money back" lands near "refund policy" with zero shared words.</p>
<p>"Close" can be measured in three ways. Use the one the model was trained for:</p>
<ul><li><strong>Cosine similarity</strong>: the angle between the vectors, ignoring their length. This is the default for text models.</li>
<li><strong>Dot product</strong> (inner product): angle × lengths. On <em>normalized</em> vectors (length 1) it equals cosine and is cheaper, and many providers return normalized vectors.</li>
<li><strong>L2 / Euclidean</strong>: the straight-line distance, common for image models and some classic ML.</li></ul>
<p>One rule has no exceptions: vectors from <strong>different models are not comparable</strong>, not even from two versions of the same model. If the documents were embedded with model A and the query with model B, you get garbage, and no error.</p>
<blockquote>💡 Real world: most "vector DB" workloads are RAG — chunk documents (e.g. 300-800 tokens with overlap), embed chunks, store vector + text + metadata, then at query time embed the question, retrieve top-k (5-20), optionally rerank, and send to the LLM.</blockquote>
<p>So search now means "find the vectors closest to this one". How do you do that without measuring the distance to all of them?</p>`,
        he: `<p><strong>מודל embedding</strong> מקבל קלט (משפט, קטע קוד, תמונה) ומחזיר וקטור: רשימת מספרים באורך קבוע. <code>text-embedding-3-small</code> של OpenAI מחזיר 1536 כאלה, הרבה מודלים פתוחים (BGE, E5) מחזירים 1024, ו-<code>all-MiniLM-L6-v2</code> מחזיר 384. המודל מאומן כך שקלטים עם משמעות דומה נוחתים קרוב זה לזה. ככה "איך אני מקבל את הכסף בחזרה" נוחת ליד "מדיניות החזרים" בלי אף מילה משותפת.</p>
<p>אפשר למדוד "קרוב" בשלוש דרכים. השתמש בזו שהמודל אומן עליה:</p>
<ul><li><strong>Cosine similarity</strong>: הזווית בין הוקטורים, בלי קשר לאורך שלהם. זו ברירת המחדל למודלי טקסט.</li>
<li><strong>Dot product</strong> (inner product): זווית × אורכים. על וקטורים <em>מנורמלים</em> (אורך 1) הוא שווה ל-cosine וזול יותר, והרבה ספקים מחזירים וקטורים מנורמלים.</li>
<li><strong>L2 / Euclidean</strong>: המרחק בקו ישר, נפוץ במודלי תמונה ובחלק מה-ML הקלאסי.</li></ul>
<p>יש כלל אחד בלי יוצאים מהכלל: וקטורים <strong>ממודלים שונים לא ברי השוואה</strong>, אפילו לא משתי גרסאות של אותו מודל. אם המסמכים עברו embedding במודל A וה-query במודל B, תקבל זבל, בלי שום שגיאה.</p>
<blockquote>💡 מהשטח: רוב העומסים של "vector DB" הם RAG — מחלקים מסמכים ל-chunks (למשל 300-800 tokens עם חפיפה), עושים embedding ל-chunks, שומרים וקטור + טקסט + metadata, ובזמן query עושים embedding לשאלה, שולפים top-k (5-20), אולי עושים rerank, ושולחים ל-LLM.</blockquote>
<p>אז חיפוש הוא עכשיו "מצא את הוקטורים הכי קרובים לזה". איך עושים את זה בלי למדוד את המרחק לכולם?</p>`
      }
    },
    {
      h: { en: "Almost the right answer, a hundred times faster", he: "כמעט התשובה הנכונה, מהר פי מאה" },
      body: {
        en: `<p>The simple way does measure them all. <strong>Exact kNN</strong> over 1M vectors of 1536 dimensions is ≈ 1.5 GFLOP per query. That's fine at 50k vectors, and too slow at 10M with hundreds of QPS. So we use an <strong>ANN</strong> index (approximate nearest neighbor), which returns "almost" the true top-k. How close it gets is measured by <strong>recall@k</strong>, the fraction of the true top-k that came back. 0.95-0.99 is a typical target.</p>
<p>The most common index is <strong>HNSW</strong> (Hierarchical Navigable Small World), a graph with several layers. The top layers are sparse "highways", and the bottom one contains every vector. A search starts at the top and walks down, always toward the query. Three parameters control it:</p>
<ul><li><code>M</code>: links per node (typ. 16-64). Higher means better recall and more memory.</li>
<li><code>ef_construction</code>: the size of the candidate list while building (typ. 64-400). Higher means a better graph and a slower build.</li>
<li><code>ef_search</code>: the size of the candidate list at query time (≥ k, typ. 40-200). This is the <strong>runtime knob</strong> between recall and latency.</li></ul>
<p>The last one is the one you'll actually turn. See what it buys:</p>
<pre>Typical shape (1M vectors, 768-1536 dims, one node):
 exact scan          recall 1.00   ~100-500 ms
 HNSW ef_search=40   recall ~0.95  ~1-3 ms
 HNSW ef_search=200  recall ~0.99  ~5-10 ms</pre>
<p>From 0.95 to 0.99 costs a few milliseconds, and both are far from the exact scan. The price of HNSW is elsewhere: it lives in RAM, builds slowly and handles deletes awkwardly.</p>
<p>When memory is the problem, there are other options. <strong>IVF</strong> (inverted file) clusters the vectors into <code>nlist</code> buckets with k-means, and a query scans only the closest <code>nprobe</code> buckets. It builds faster and takes less memory, with lower recall at the same speed.</p>
<p><strong>PQ</strong> (product quantization) compresses each vector, e.g. 1536 floats (6 KB) → 96 bytes, so that billions fit in RAM. The lost recall is usually recovered by re-scoring the top candidates with the full vectors. Simpler relatives are scalar quantization (float32 → int8, 4× smaller) and binary quantization (32×).</p>
<p>Enough theory. If you run Postgres, you can have this today.</p>`,
        he: `<p>הדרך הפשוטה כן מודדת את כולם. <strong>kNN מדויק</strong> על מיליון וקטורים של 1536 ממדים הוא ≈ 1.5 GFLOP ל-query. זה בסדר ב-50k וקטורים, ואיטי מדי ב-10M עם מאות QPS. לכן משתמשים ב-index של <strong>ANN</strong> (כלומר approximate nearest neighbor), שמחזיר "כמעט" את ה-top-k האמיתי. כמה הוא מתקרב מודדים ב-<strong>recall@k</strong>, החלק מה-top-k האמיתי שהוחזר. יעד נפוץ הוא 0.95-0.99.</p>
<p>ה-index הנפוץ ביותר הוא <strong>HNSW</strong> (ראשי תיבות של Hierarchical Navigable Small World), גרף עם כמה שכבות. השכבות העליונות הן "כבישים מהירים" דלילים, והתחתונה מכילה את כל הוקטורים. החיפוש מתחיל למעלה ויורד, תמיד לכיוון ה-query. שלושה פרמטרים שולטים בו:</p>
<ul><li><code>M</code>: מספר הקישורים לכל node (בדרך כלל 16-64). גבוה יותר נותן recall טוב יותר ולוקח יותר זיכרון.</li>
<li><code>ef_construction</code>: גודל רשימת המועמדים בזמן הבנייה (בדרך כלל 64-400). גבוה יותר נותן גרף טוב יותר ובנייה איטית יותר.</li>
<li><code>ef_search</code>: גודל רשימת המועמדים בזמן query (לפחות k, בדרך כלל 40-200). זה <strong>הכפתור בזמן ריצה</strong> בין recall ל-latency.</li></ul>
<p>את האחרון באמת תסובב. ראה מה הוא קונה:</p>
<pre>Typical shape (1M vectors, 768-1536 dims, one node):
 exact scan          recall 1.00   ~100-500 ms
 HNSW ef_search=40   recall ~0.95  ~1-3 ms
 HNSW ef_search=200  recall ~0.99  ~5-10 ms</pre>
<p>המעבר מ-0.95 ל-0.99 עולה כמה מילישניות, ושניהם רחוקים מאוד מהסריקה המדויקת. המחיר של HNSW נמצא במקום אחר: הוא יושב ב-RAM, נבנה לאט ומתמודד לא טוב עם מחיקות.</p>
<p>כשהבעיה היא זיכרון, יש אפשרויות אחרות. <strong>IVF</strong> (inverted file) מחלק את הוקטורים ל-<code>nlist</code> דליים בעזרת k-means, ו-query סורק רק את <code>nprobe</code> הדליים הקרובים. הוא נבנה מהר יותר ולוקח פחות זיכרון, עם recall נמוך יותר באותה מהירות.</p>
<p><strong>PQ</strong> (product quantization) דוחס כל וקטור, למשל 1536 floats (6 KB) ← 96 בייט, כך שמיליארדים נכנסים ל-RAM. את ה-recall שאבד מחזירים בדרך כלל עם re-scoring של המועמדים המובילים מול הוקטורים המלאים. קרובי משפחה פשוטים יותר הם scalar quantization (float32 ← int8, קטן פי 4) ו-binary quantization (פי 32).</p>
<p>מספיק תיאוריה. אם יש לך Postgres, אפשר לקבל את זה כבר היום.</p>`
      }
    },
    {
      h: { en: "Start with the Postgres you have: pgvector", he: "להתחיל מה-Postgres שיש לך: pgvector" },
      body: {
        en: `<p><strong>pgvector</strong> is usually the right first step. The vectors live next to your rows, and you get transactions, joins, backups and RLS for free. The sample has three parts: a table with an <code>embedding</code> column, an HNSW index, and the search itself:</p>
<pre>CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE doc_chunks (
  id          bigserial PRIMARY KEY,
  tenant_id   bigint NOT NULL,
  doc_id      bigint NOT NULL,
  content     text   NOT NULL,
  embedding   vector(1536) NOT NULL,
  model       text   NOT NULL DEFAULT 'text-embedding-3-small'
);

-- HNSW index for cosine distance (build can take a while: raise maintenance_work_mem)
SET maintenance_work_mem = '8GB';
CREATE INDEX CONCURRENTLY doc_chunks_emb_hnsw
  ON doc_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Query: top 10 nearest chunks for one tenant
SET hnsw.ef_search = 100;
SELECT id, content, 1 - (embedding &lt;=&gt; $1) AS cosine_similarity
FROM doc_chunks
WHERE tenant_id = 42
ORDER BY embedding &lt;=&gt; $1
LIMIT 10;</pre>
<p>The heart of it is <code>ORDER BY embedding &lt;=&gt; $1 LIMIT 10</code>: sort by distance from the question, and take the first ten. <code>&lt;=&gt;</code> is cosine distance, <code>&lt;-&gt;</code> is L2 distance and <code>&lt;#&gt;</code> is negative inner product. The <code>ORDER BY</code> must use the operator that matches the opclass of the index, together with a <code>LIMIT</code>, or the planner won't use the index.</p>
<p>There are two alternatives for special cases. <code>ivfflat</code> (<code>WITH (lists = 1000)</code>, tuned with <code>ivfflat.probes</code>) should be built <em>after</em> the data is loaded. <code>halfvec</code> (float16) takes half the memory, and it can be indexed up to 4,000 dims, while the <code>vector</code> type stops at 2,000.</p>
<blockquote>⚠️ Production tip: check <code>EXPLAIN ANALYZE</code> shows <code>Index Scan using doc_chunks_emb_hnsw</code>. Postgres works well up to roughly tens of millions of vectors per node; beyond that, or at very high QPS, dedicated engines with quantization and sharding pull ahead.</blockquote>
<p>How do you know when you're approaching that limit? You multiply three numbers.</p>`,
        he: `<p><strong>pgvector</strong> הוא בדרך כלל הצעד הראשון הנכון. הוקטורים יושבים ליד השורות שלך, ומקבלים בחינם טרנזקציות, joins, גיבויים ו-RLS. בדוגמה יש שלושה חלקים: טבלה עם עמודת <code>embedding</code>, HNSW index, והחיפוש עצמו:</p>
<pre>CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE doc_chunks (
  id          bigserial PRIMARY KEY,
  tenant_id   bigint NOT NULL,
  doc_id      bigint NOT NULL,
  content     text   NOT NULL,
  embedding   vector(1536) NOT NULL,
  model       text   NOT NULL DEFAULT 'text-embedding-3-small'
);

-- HNSW index for cosine distance (build can take a while: raise maintenance_work_mem)
SET maintenance_work_mem = '8GB';
CREATE INDEX CONCURRENTLY doc_chunks_emb_hnsw
  ON doc_chunks USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Query: top 10 nearest chunks for one tenant
SET hnsw.ef_search = 100;
SELECT id, content, 1 - (embedding &lt;=&gt; $1) AS cosine_similarity
FROM doc_chunks
WHERE tenant_id = 42
ORDER BY embedding &lt;=&gt; $1
LIMIT 10;</pre>
<p>הלב של זה הוא <code>ORDER BY embedding &lt;=&gt; $1 LIMIT 10</code>: מיין לפי המרחק מהשאלה, וקח את עשר הראשונות. <code>&lt;=&gt;</code> הוא מרחק cosine, <code>&lt;-&gt;</code> הוא מרחק L2 ו-<code>&lt;#&gt;</code> הוא inner product שלילי. ה-<code>ORDER BY</code> חייב להשתמש באופרטור שמתאים ל-opclass של ה-index, יחד עם <code>LIMIT</code>, אחרת ה-planner לא ישתמש ב-index.</p>
<p>יש שתי חלופות למקרים מיוחדים. את <code>ivfflat</code> (<code>WITH (lists = 1000)</code>, עם כוונון של <code>ivfflat.probes</code>) בונים <em>אחרי</em> טעינת ה-data. <code>halfvec</code> (float16) לוקח חצי מהזיכרון, ואפשר לבנות עליו index עד 4,000 ממדים, כשהטיפוס <code>vector</code> נעצר ב-2,000.</p>
<blockquote>⚠️ טיפ לפרודקשן: תבדוק ש-<code>EXPLAIN ANALYZE</code> מראה <code>Index Scan using doc_chunks_emb_hnsw</code>. Postgres עובד טוב עד בערך עשרות מיליוני וקטורים ל-node; מעבר לזה, או ב-QPS גבוה מאוד, מנועים ייעודיים עם quantization ו-sharding מתחילים להוביל.</blockquote>
<p>איך יודעים שמתקרבים לגבול הזה? מכפילים שלושה מספרים.</p>`
      }
    },
    {
      h: { en: "The memory bill, and the filter that returns two results", he: "חשבון הזיכרון, והסינון שמחזיר שתי תוצאות" },
      body: {
        en: `<p>An HNSW index should fit in RAM, so <strong>size the memory</strong> before you choose hardware. Vectors × dimensions × 4 bytes, and then some more:</p>
<pre>1M vectors x 1536 dims x 4 bytes (float32) = 6.14 GB raw
+ HNSW graph, M=16: ~2*M links x 4-8 B per vector  ~= 0.15-0.3 GB
+ metadata, payload, OS/page cache headroom
=&gt; plan ~10 GB RAM for 1M x 1536 in HNSW
10M vectors -&gt; ~61 GB raw; with int8 quantization ~15 GB; with binary ~2 GB (+ rescoring)</pre>
<p>One million is easy, ten million already needs a big machine or quantization. If you need more than one node of Postgres can give, these are the main dedicated engines:</p>
<ul><li><strong>Pinecone</strong>: fully managed, serverless.</li>
<li><strong>Qdrant</strong>: written in Rust, with strong filtering and quantization.</li>
<li><strong>Weaviate</strong>: built-in vectorizer modules and hybrid search.</li>
<li><strong>Milvus</strong>: distributed, with GPU indexes, for billions of vectors.</li>
<li><strong>OpenSearch/Elasticsearch kNN</strong>: HNSW via Lucene/FAISS, great if you already run it for keyword search and logs.</li></ul>
<p>Choose by scale, filtering needs, how much operations work you want, and whether you need keyword search in the same engine.</p>
<p>Whatever you choose, <strong>test your metadata filters</strong>, because that's the classic pitfall. The request sounds simple: the top 10 similar chunks <em>where tenant_id = 42</em>. With <strong>post-filtering</strong>, the index first returns its top <code>ef_search</code> candidates (say 100) from all tenants, and only then the filter drops the ones that don't match. If tenant 42 is 0.1% of the data, you get 2 results, or 0, instead of 10. This is exactly what pgvector does before 0.8. Since 0.8 you can add <code>SET hnsw.iterative_scan = relaxed_order</code>, and it keeps scanning.</p>
<p>Other engines (Qdrant, Weaviate, Pinecone, OpenSearch efficient filtering) apply the filter <em>during</em> the walk on the graph. That's better, although a very selective filter can still hurt latency or recall. For a multi-tenant SaaS, a <strong>partition, namespace or collection per tenant</strong>, or a partial index per big tenant, often beats a global filter.</p>
<p>The system works. Then a better embedding model comes out.</p>`,
        he: `<p>HNSW index צריך להיכנס ל-RAM, ולכן <strong>חשב את הזיכרון</strong> לפני שאתה בוחר חומרה. וקטורים × ממדים × 4 בייט, ועוד קצת:</p>
<pre>1M vectors x 1536 dims x 4 bytes (float32) = 6.14 GB raw
+ HNSW graph, M=16: ~2*M links x 4-8 B per vector  ~= 0.15-0.3 GB
+ metadata, payload, OS/page cache headroom
=&gt; plan ~10 GB RAM for 1M x 1536 in HNSW
10M vectors -&gt; ~61 GB raw; with int8 quantization ~15 GB; with binary ~2 GB (+ rescoring)</pre>
<p>מיליון זה קל, ועשרה מיליון כבר דורשים מכונה גדולה או quantization. אם צריך יותר ממה ש-node אחד של Postgres יכול לתת, אלה המנועים הייעודיים העיקריים:</p>
<ul><li><strong>Pinecone</strong>: מנוהל לגמרי, serverless.</li>
<li><strong>Qdrant</strong>: כתוב ב-Rust, עם סינון חזק ו-quantization.</li>
<li><strong>Weaviate</strong>: מודולים מובנים ל-vectorizing ו-hybrid search.</li>
<li><strong>Milvus</strong>: מבוזר, עם indexes על GPU, למיליארדי וקטורים.</li>
<li><strong>kNN של OpenSearch/Elasticsearch</strong>: HNSW דרך Lucene/FAISS, מעולה אם כבר מריצים אותו לחיפוש מילולי וללוגים.</li></ul>
<p>בוחרים לפי scale, צורכי סינון, כמה עבודת ops אתה מוכן לקחת, והאם צריך חיפוש מילולי באותו מנוע.</p>
<p>בכל מה שתבחר, <strong>בדוק את הסינון לפי metadata</strong>, כי זו המלכודת הקלאסית. הבקשה נשמעת פשוטה: 10 ה-chunks הכי דומים <em>where tenant_id = 42</em>. ב-<strong>post-filtering</strong>, ה-index מחזיר קודם את <code>ef_search</code> המועמדים המובילים שלו (נגיד 100) מכל ה-tenants, ורק אז הסינון זורק את מי שלא מתאים. אם tenant 42 הוא 0.1% מה-data, תקבל 2 תוצאות, או 0, במקום 10. זה בדיוק מה ש-pgvector עושה לפני 0.8. מ-0.8 אפשר להוסיף <code>SET hnsw.iterative_scan = relaxed_order</code>, והוא ממשיך לסרוק.</p>
<p>מנועים אחרים (Qdrant, Weaviate, Pinecone, ו-efficient filtering של OpenSearch) מפעילים את הסינון <em>תוך כדי</em> המעבר על הגרף. זה עדיף, אבל סינון מאוד סלקטיבי עדיין יכול לפגוע ב-latency או ב-recall. ב-SaaS מרובה tenants, <strong>partition, namespace או collection לכל tenant</strong>, או partial index לכל tenant גדול, הרבה פעמים עדיפים על סינון גלובלי.</p>
<p>המערכת עובדת. ואז יוצא מודל embedding טוב יותר.</p>`
      }
    },
    {
      h: { en: "A new model means new vectors, and words still matter", he: "מודל חדש אומר וקטורים חדשים, ומילים עדיין חשובות" },
      body: {
        en: `<p>As you saw, vectors from two models can't be compared. So <strong>changing the embedding model means re-embedding everything</strong>. Plan it like a schema migration:</p>
<ol><li>Store the <code>model</code> (name and version) on every row, and keep the source text, so you can re-embed without crawling again.</li>
<li>Add a new column or collection (<code>embedding_v2 vector(1024)</code>) and backfill it in batches, within the rate limits of the provider. 10M chunks × 500 tokens = 5B tokens. At ~$0.02 per 1M tokens that's only ~$100, but at 1M tokens/min it takes ~3.5 days.</li>
<li>Build the index, and evaluate recall and answer quality offline on a golden set. Then switch the reads with a flag, keep the old index for rollback, and finally drop it.</li></ol>
<p>A better model still won't fix one weakness. Vector search is poor at exact tokens: error codes (<code>ERR_7781</code>), SKUs, names, rare acronyms. Keyword search (BM25) finds those easily, but misses paraphrases. <strong>Hybrid search</strong> runs both and fuses the two ranked lists, commonly with <strong>Reciprocal Rank Fusion</strong>: <code>score(d) = Σ 1 / (60 + rank_i(d))</code>. A document that's high on either list gets a good score, and one that's high on both wins.</p>
<p>You can then run a cross-encoder <strong>reranker</strong> on the top 50 to pick the final 5-10. OpenSearch, Elasticsearch, Weaviate, Qdrant and Postgres (tsvector + pgvector) all support this.</p>
<blockquote>💡 Real world: in most RAG systems, better chunking, hybrid retrieval and a reranker improve answer quality far more than switching vector databases.</blockquote>
<p>So the customer who wants their money back now finds the refund policy by meaning, and the engineer who pastes <code>ERR_7781</code> finds it by the word. Both came from the same search box.</p>
<p>Remember: the same model on both sides, N × dims × 4 for the memory, and a test for your most selective filter. To build a whole answering system around this, continue to <a href="#/lesson/pr-ai-systems-design">AI systems design</a>. For the keyword half, go to <a href="#/lesson/db-search-engines">search engines</a>.</p>`,
        he: `<p>כמו שראית, אי אפשר להשוות וקטורים משני מודלים. לכן <strong>להחליף מודל embedding אומר לעשות re-embedding לכל ה-data</strong>. מתכננים את זה כמו schema migration:</p>
<ol><li>שומרים את ה-<code>model</code> (שם וגרסה) על כל שורה, וגם את טקסט המקור, כדי שאפשר יהיה לעשות re-embedding בלי לאסוף הכול מחדש.</li>
<li>מוסיפים עמודה או collection חדשים (<code>embedding_v2 vector(1024)</code>) וממלאים אותם ב-batches, בגבולות ה-rate limits של הספק. 10M chunks × 500 tokens = 5B tokens. בערך ב-$0.02 למיליון tokens זה רק בערך $100, אבל בקצב של מיליון tokens לדקה זה לוקח בערך 3.5 ימים.</li>
<li>בונים את ה-index, ומעריכים recall ואיכות תשובות offline על golden set. אחר כך מעבירים את הקריאות עם flag, משאירים את ה-index הישן ל-rollback, ובסוף מוחקים אותו.</li></ol>
<p>גם מודל טוב יותר לא יתקן חולשה אחת. חיפוש וקטורי חלש ב-tokens מדויקים: קודי שגיאה (<code>ERR_7781</code>), מק"טים, שמות, ראשי תיבות נדירים. חיפוש מילולי (BM25) מוצא אותם בקלות, אבל מפספס ניסוחים אחרים. <strong>Hybrid search</strong> מריץ את שניהם וממזג את שתי הרשימות המדורגות, לרוב עם <strong>Reciprocal Rank Fusion</strong>: <code>score(d) = Σ 1 / (60 + rank_i(d))</code>. מסמך שגבוה באחת הרשימות מקבל ניקוד טוב, ומסמך שגבוה בשתיהן מנצח.</p>
<p>אחר כך אפשר להפעיל <strong>reranker</strong> מסוג cross-encoder על 50 המובילים כדי לבחור את 5-10 הסופיים. OpenSearch, Elasticsearch, Weaviate, Qdrant ו-Postgres (tsvector + pgvector) תומכים בזה.</p>
<blockquote>💡 מהשטח: ברוב מערכות ה-RAG, chunking טוב יותר, hybrid retrieval ו-reranker משפרים את איכות התשובות הרבה יותר ממעבר ל-vector database אחר.</blockquote>
<p>אז הלקוח שרוצה את הכסף בחזרה מוצא עכשיו את מדיניות ההחזרים לפי המשמעות, והמהנדס שמדביק <code>ERR_7781</code> מוצא אותו לפי המילה. שניהם השתמשו באותה תיבת חיפוש.</p>
<p>זכור: אותו מודל בשני הצדדים, N × ממדים × 4 בשביל הזיכרון, ובדיקה לסינון הכי סלקטיבי שלך. כדי לבנות סביב זה מערכת שלמה שעונה על שאלות, המשך ל-<a href="#/lesson/pr-ai-systems-design">תכנון מערכות AI</a>. על החצי המילולי קרא בשיעור על <a href="#/lesson/db-search-engines">מנועי חיפוש</a>.</p>`
      }
    }
  ],
  diagram: `INGEST:  docs -> chunk (500 tok) -> embedding model -> [0.12, -0.03, ... x1536] -> vector DB (+ text, tenant_id, model)
QUERY:   question -> same model -> vector q
                     |-> ANN (HNSW, ef_search=100) top 50 --+
                     |-> BM25 keyword top 50 ---------------+--> RRF fuse -> rerank -> top 8 -> LLM

HNSW layers:   L2:  A ---------------- F            (few nodes, long jumps)
               L1:  A ----- C ----- F ----- H
               L0:  A-B-C-D-E-F-G-H-I-J-K ... all   (greedy walk to nearest)`,
  handsOn: [
    { cmd: "psql -c \"CREATE EXTENSION IF NOT EXISTS vector; SELECT extversion FROM pg_extension WHERE extname='vector';\"", what: { en: "Install pgvector and check its version (0.8+ has iterative index scans for filtered queries).", he: "מתקינים pgvector ובודקים גרסה (מ-0.8 יש iterative index scans ל-queries עם סינון)." } },
    { cmd: "psql -c \"SET hnsw.ef_search = 40; EXPLAIN ANALYZE SELECT id FROM doc_chunks ORDER BY embedding <=> (SELECT embedding FROM doc_chunks WHERE id = 1) LIMIT 10;\"", what: { en: "Confirm the HNSW index is used and measure latency; repeat with ef_search = 200 and compare.", he: "מוודאים שה-HNSW index בשימוש ומודדים latency; חוזרים עם ef_search = 200 ומשווים." } },
    { cmd: "psql -c \"SELECT pg_size_pretty(pg_relation_size('doc_chunks_emb_hnsw')) AS index_size, pg_size_pretty(pg_total_relation_size('doc_chunks')) AS table_total;\"", what: { en: "See how much space the vector index really takes versus your back-of-envelope math.", he: "רואים כמה מקום ה-index הוקטורי באמת תופס לעומת החישוב על דף הממחטה." } },
    { cmd: "curl -s localhost:6333/collections/docs/points/search -H 'Content-Type: application/json' -d '{\"vector\":[0.1,0.2,0.3,0.4],\"limit\":5,\"filter\":{\"must\":[{\"key\":\"tenant_id\",\"match\":{\"value\":42}}]},\"params\":{\"hnsw_ef\":128}}'", what: { en: "Qdrant: a filtered vector search with a per-query ef (use a real-dimension vector in practice).", he: "Qdrant: חיפוש וקטורי עם סינון ו-ef לכל query (בפועל שולחים וקטור בממד האמיתי)." } }
  ],
  mnemonic: {
    en: "\"Same model in, same model out.\" HNSW knobs: \"M for memory, ef for effort.\" And sizing: \"N × dims × 4, then add some more.\"",
    he: "\"אותו מודל נכנס, אותו מודל יוצא.\" הכפתורים של HNSW: \"M לזיכרון, ef למאמץ.\" וחישוב גודל: \"N × ממדים × 4, ועוד קצת.\""
  },
  pitfalls: [
    { en: "Mixing embeddings from different models or versions in one index — similarity scores become meaningless, with no error.", he: "לערבב embeddings ממודלים או גרסאות שונים באותו index — ציוני הדמיון הופכים לחסרי משמעות, בלי שום שגיאה." },
    { en: "Post-filtering a selective metadata filter (one tenant out of thousands) — queries return fewer than k results or the wrong ones.", he: "Post-filtering עם סינון metadata סלקטיבי (tenant אחד מתוך אלפים) — ה-queries מחזירים פחות מ-k תוצאות או תוצאות לא נכונות." },
    { en: "Sizing RAM from the raw vectors only and forgetting graph overhead, payloads, replicas and index build memory — the node OOMs or falls back to disk.", he: "לחשב RAM רק לפי הוקטורים הגולמיים ולשכוח את ה-overhead של הגרף, payloads, replicas והזיכרון של בניית ה-index — ה-node נופל ב-OOM או נופל לדיסק." },
    { en: "Using the wrong distance operator (L2 index, cosine query) — the planner skips the index and does a full scan.", he: "להשתמש באופרטור מרחק לא נכון (index של L2, query של cosine) — ה-planner מדלג על ה-index ועושה full scan." }
  ],
  interview: [
    {
      q: { en: "How would you size and choose infrastructure for 50M document chunks with 1024-dim embeddings at 200 QPS?", he: "איך תחשב ותבחר תשתית ל-50M chunks עם embeddings של 1024 ממדים ב-200 QPS?" },
      a: {
        en: "Raw: 50M × 1024 × 4 B ≈ 205 GB, plus HNSW graph (~10-15 GB at M=16) and payloads. That's beyond a comfortable single Postgres node, so either a dedicated engine (Qdrant/Milvus/OpenSearch) sharded across 3-4 nodes with replicas, or quantization (int8 ≈ 51 GB, or binary + rescoring). Benchmark recall@10 vs p99 on real queries while tuning ef_search; design tenant filtering up front (namespaces or filter-aware HNSW); store model version for future re-embedding.",
        he: "גולמי: 50M × 1024 × 4 בייט ≈ 205 GB, ועוד גרף HNSW (בערך 10-15 GB ב-M=16) ו-payloads. זה מעבר ל-node בודד ונוח של Postgres, אז או מנוע ייעודי (Qdrant/Milvus/OpenSearch) עם sharding על 3-4 nodes ו-replicas, או quantization (int8 ≈ 51 GB, או binary + rescoring). מריצים benchmark של recall@10 מול p99 על queries אמיתיים תוך כדי כיוונון ef_search; מתכננים מראש סינון לפי tenant (namespaces או HNSW שמודע לסינון); ושומרים את גרסת המודל בשביל re-embedding עתידי."
      }
    },
    {
      q: { en: "Users complain RAG answers miss exact error codes. What do you change?", he: "משתמשים מתלוננים שתשובות ה-RAG מפספסות קודי שגיאה מדויקים. מה אתה משנה?" },
      a: {
        en: "Add hybrid retrieval: BM25/keyword search alongside vectors, fused with RRF, then a cross-encoder reranker. Also check chunking (codes split across chunks?), and that queries and docs use the same embedding model. Measure with a labeled eval set (recall@k, answer accuracy) before and after.",
        he: "מוסיפים hybrid retrieval: חיפוש BM25/מילולי לצד הוקטורים, ממוזגים עם RRF, ואז reranker מסוג cross-encoder. בנוסף בודקים את ה-chunking (קודים נחתכים בין chunks?), ושה-queries והמסמכים עוברים embedding באותו מודל. מודדים עם eval set מתויג (recall@k, דיוק תשובות) לפני ואחרי."
      }
    }
  ],
  quiz: [
    {
      q: { en: "How much raw memory do 1M float32 embeddings of 1536 dimensions take?", he: "כמה זיכרון גולמי תופסים מיליון embeddings מסוג float32 עם 1536 ממדים?" },
      options: [
        { en: "~1.5 GB", he: "בערך 1.5 GB" },
        { en: "~6 GB", he: "בערך 6 GB" },
        { en: "~24 GB", he: "בערך 24 GB" },
        { en: "~600 MB", he: "בערך 600 MB" }
      ],
      answer: 1,
      explain: { en: "1,000,000 × 1536 × 4 bytes = 6.14 GB, before index graph overhead and payloads.", he: "1,000,000 × 1536 × 4 בייט = 6.14 GB, לפני ה-overhead של גרף ה-index וה-payloads." }
    },
    {
      q: { en: "Which HNSW parameter can you tune per query to trade latency for recall?", he: "איזה פרמטר של HNSW אפשר לכוונן לכל query כדי להחליף latency ב-recall?" },
      options: [
        { en: "M", he: "M" },
        { en: "ef_construction", he: "ef_construction" },
        { en: "ef_search", he: "ef_search" },
        { en: "The vector dimension", he: "ממד הוקטור" }
      ],
      answer: 2,
      explain: { en: "M and ef_construction are fixed at build time. ef_search (hnsw.ef_search in pgvector, hnsw_ef in Qdrant) controls the candidate list at query time.", he: "M ו-ef_construction נקבעים בזמן הבנייה. ef_search (hnsw.ef_search ב-pgvector, hnsw_ef ב-Qdrant) שולט ברשימת המועמדים בזמן ה-query." }
    },
    {
      q: { en: "A filtered vector query (WHERE tenant_id = 42) returns only 2 results instead of 10. Most likely reason?", he: "query וקטורי עם סינון (WHERE tenant_id = 42) מחזיר רק 2 תוצאות במקום 10. מה הסיבה הסבירה ביותר?" },
      options: [
        { en: "The embedding model is down", he: "מודל ה-embedding למטה" },
        { en: "Post-filtering: the ANN returned its top candidates, and most belonged to other tenants", he: "Post-filtering: ה-ANN החזיר את המועמדים המובילים שלו, ורובם שייכים ל-tenants אחרים" },
        { en: "Cosine similarity can't be used with filters", he: "אי אפשר להשתמש ב-cosine similarity עם סינונים" },
        { en: "The table needs VACUUM", he: "הטבלה צריכה VACUUM" }
      ],
      answer: 1,
      explain: { en: "The index finds ~ef_search nearest candidates globally, then the filter removes non-matching rows. Use filter-aware search, iterative scans (pgvector 0.8+), or per-tenant partitions/indexes.", he: "ה-index מוצא בערך ef_search מועמדים קרובים באופן גלובלי, ואז הסינון מוחק את השורות שלא מתאימות. השתמש בחיפוש שמודע לסינון, ב-iterative scans (pgvector 0.8+), או ב-partitions/indexes לכל tenant." }
    },
    {
      q: { en: "You upgrade from embedding model v1 to v2. What must happen to existing vectors?", he: "שדרגת ממודל embedding גרסה 1 לגרסה 2. מה חייב לקרות לוקטורים הקיימים?" },
      options: [
        { en: "Nothing, vectors are model-independent", he: "כלום, הוקטורים לא תלויים במודל" },
        { en: "Only the index needs a REINDEX", he: "רק ה-index צריך REINDEX" },
        { en: "All documents must be re-embedded with v2 before queries embedded with v2 are compared to them", he: "כל המסמכים חייבים לעבור re-embedding עם v2 לפני שמשווים אליהם queries שעברו embedding ב-v2" },
        { en: "Normalize the old vectors and keep them", he: "לנרמל את הוקטורים הישנים ולהשאיר אותם" }
      ],
      answer: 2,
      explain: { en: "Different models define different vector spaces. Backfill v2 embeddings side by side, evaluate, switch reads, then drop v1.", he: "מודלים שונים מגדירים מרחבים וקטוריים שונים. עושים backfill ל-embeddings של v2 במקביל, מעריכים, מעבירים את הקריאות, ואז מוחקים את v1." }
    }
  ],
  related: ["pr-ai-systems-design", "db-indexes", "pr-db-landscape", "db-sql-vs-nosql"]
});

/* ------------------------------------------------------------------ 27 */
INFRA.lessons.push({
  id: "db-mongodb",
  track: "data",
  order: 27,
  icon: "🍃",
  level: 2,
  minutes: 16,
  title: { en: "MongoDB in Production", he: "MongoDB בפרודקשן" },
  tldr: {
    en: "MongoDB stores JSON-like documents shaped around how your app reads them; in production you live by replica sets (elections, oplog window), write/read concerns, explain() and indexes, bounded document design, and a shard key you can't easily take back.",
    he: "MongoDB שומר מסמכים דמויי JSON בצורה שמתאימה לאיך שהאפליקציה קוראת אותם; בפרודקשן אתה חי לפי replica sets (בחירות, oplog window), write/read concerns, explain() ו-indexes, תכנון מסמכים חסומים בגודל, ו-shard key שקשה מאוד לחזור ממנו."
  },
  intro: {
    en: `<p>Six months ago a team chose MongoDB, and development flew: no migrations, and the JSON from the API goes straight into the database. Now they have eight million orders. A page that was instant takes seven seconds. During last night's maintenance, writes failed for ten seconds. And someone has asked if the last order before a crash can disappear.</p>
<p>These aren't signs of a bad database. They're the questions that production asks and the tutorial didn't. We'll go through them one at a time: what belongs in a document, what happens when the primary dies, when a write is really safe, how to find the missing index, and when to shard (later than you think).</p>`,
    he: `<p>לפני חצי שנה צוות בחר ב-MongoDB, והפיתוח טס: אין migrations, וה-JSON מה-API נכנס ישר ל-database. עכשיו יש להם שמונה מיליון הזמנות. עמוד שהיה מיידי לוקח שבע שניות. בתחזוקה של אתמול בלילה כתיבות נכשלו במשך עשר שניות. ומישהו שאל אם ההזמנה האחרונה לפני crash יכולה להיעלם.</p>
<p>אלה לא סימנים ל-database גרוע. אלה השאלות שפרודקשן שואל וה-tutorial לא שאל. נעבור עליהן אחת אחת: מה שייך למסמך, מה קורה כשה-primary מת, מתי כתיבה באמת בטוחה, איך מוצאים את ה-index החסר, ומתי עושים sharding (מאוחר יותר ממה שאתה חושב).</p>`
  },
  analogy: {
    en: "A relational database is IKEA: every part in its own labeled bin, and you assemble the furniture (JOIN) every time someone wants to sit. MongoDB ships the chair already assembled — great when people always want the whole chair, painful when someone asks 'give me every left leg in the warehouse' or the chair keeps growing new legs forever.",
    he: "Database רלציוני זה איקאה: כל חלק בתא משלו עם תווית, ומרכיבים את הרהיט (JOIN) כל פעם שמישהו רוצה לשבת. MongoDB שולח את הכיסא כבר מורכב — מעולה כשאנשים תמיד רוצים את כל הכיסא, כואב כשמישהו מבקש 'תביא לי את כל הרגליים השמאליות במחסן' או כשלכיסא צומחות רגליים חדשות בלי סוף."
  },
  sections: [
    {
      h: { en: "One order, one document", he: "הזמנה אחת, מסמך אחד" },
      body: {
        en: `<p>MongoDB stores <strong>BSON documents</strong> in collections. A document looks like JSON, and can hold nested objects and arrays. Here is an order. In a relational database, how many tables would you need for it?</p>
<pre>{
  _id: ObjectId("6553..."),
  customerId: 4521,
  status: "PAID",
  createdAt: ISODate("2025-11-14T10:02:11Z"),
  shipping: { city: "Tel Aviv", zip: "6100000" },
  items: [ { sku: "KB-01", qty: 1, price: 349 }, { sku: "MS-07", qty: 2, price: 99 } ],
  total: 547
}</pre>
<p>Probably three: orders, addresses and order lines, with a JOIN on every read. Here one read returns everything. There's no fixed schema, although you can enforce one with <code>$jsonSchema</code> validation.</p>
<p>The document is also the unit of atomicity. An update to a single document is atomic, even across nested fields. ACID transactions over several documents exist (since 4.0, and on sharded clusters since 4.2), but they're slower and limited to 60 s by default.</p>
<p>This tells you when the model <strong>fits well</strong>: when something is read and written as a unit. Think of an order with its lines, a product catalog where each category has other attributes, user profiles, CMS content, or event payloads whose shape evolves.</p>
<p>It <strong>fits badly</strong> when you have many many-to-many relationships, ad-hoc joins and reports across entities, or strict rules that involve several entities (ledgers). <code>$lookup</code> exists, but if every query needs it, you're writing a relational application in the wrong database.</p>
<p>Orders fit. So let's see what keeps them alive when a machine dies.</p>`,
        he: `<p>MongoDB שומר <strong>מסמכי BSON</strong> בתוך collections. מסמך נראה כמו JSON, ויכול להכיל אובייקטים ומערכים מקוננים. הנה הזמנה. כמה טבלאות היית צריך בשבילה ב-database רלציוני?</p>
<pre>{
  _id: ObjectId("6553..."),
  customerId: 4521,
  status: "PAID",
  createdAt: ISODate("2025-11-14T10:02:11Z"),
  shipping: { city: "Tel Aviv", zip: "6100000" },
  items: [ { sku: "KB-01", qty: 1, price: 349 }, { sku: "MS-07", qty: 2, price: 99 } ],
  total: 547
}</pre>
<p>כנראה שלוש: הזמנות, כתובות ושורות הזמנה, עם JOIN בכל קריאה. כאן קריאה אחת מחזירה הכול. אין schema קבוע, אבל אפשר לאכוף אחד עם ולידציה של <code>$jsonSchema</code>.</p>
<p>המסמך הוא גם יחידת האטומיות. עדכון של מסמך בודד הוא אטומי, גם על פני שדות מקוננים. יש טרנזקציות ACID על כמה מסמכים (מ-4.0, וב-clusters עם sharding מ-4.2), אבל הן איטיות יותר ומוגבלות ל-60 שניות כברירת מחדל.</p>
<p>מכאן ברור מתי המודל <strong>מתאים טוב</strong>: כשמשהו נקרא ונכתב כיחידה אחת. למשל הזמנה עם השורות שלה, קטלוג מוצרים שבו לכל קטגוריה מאפיינים אחרים, פרופילי משתמשים, תוכן CMS, או payloads של events שהמבנה שלהם מתפתח.</p>
<p>הוא <strong>מתאים רע</strong> כשיש הרבה קשרי many-to-many, joins ודוחות אד-הוק על פני ישויות, או כללים קשיחים שנוגעים לכמה ישויות (ledgers). <code>$lookup</code> קיים, אבל אם כל query צריך אותו, אתה כותב אפליקציה רלציונית ב-database הלא נכון.</p>
<p>הזמנות מתאימות. אז בוא נראה מה שומר עליהן כשמכונה מתה.</p>`
      }
    },
    {
      h: { en: "When the primary dies: elections and the oplog", he: "כשה-primary מת: בחירות וה-oplog" },
      body: {
        en: `<p>In production MongoDB runs as a <strong>replica set</strong>. One primary takes all the writes, and secondaries replicate it, typically 3 data-bearing members across 3 AZs. The primary records every write in the <strong>oplog</strong> (<code>local.oplog.rs</code>, a capped collection), and the secondaries follow it and apply the same writes.</p>
<p>The members send each other a heartbeat every 2 s. If the primary is unreachable for <code>electionTimeoutMillis</code> (10 s by default), a secondary calls a Raft-style <strong>election</strong>, and needs the votes of a <strong>majority</strong>. A typical failover takes ~10-15 s, and writes fail in the meantime. Drivers with <code>retryWrites=true</code> (the default) retry once on the new primary. This is what the team saw during the maintenance.</p>
<p>The majority also dictates the layout. With 2 data nodes you need an arbiter, or better, a third data node. And if the members are split between 2 data centers, losing the bigger one leaves you without a primary.</p>
<p>The oplog has a fixed size, so it covers a limited stretch of time: the <strong>oplog window</strong>. A secondary that was offline for longer than that can't catch up, because the entries it needs are gone. It must do a full <strong>initial sync</strong>, a copy of the entire data set, which takes hours for TBs. Two commands show how much time you have:</p>
<pre>rs0:PRIMARY&gt; rs.printReplicationInfo()
configured oplog size:   51200 MB
log length start to end: 38.6 hrs
oplog first event time:  Thu Nov 13 2025 07:12:44
oplog last event time:   Fri Nov 14 2025 21:48:30

rs0:PRIMARY&gt; rs.printSecondaryReplicationInfo()
source: mongo-2:27017
  syncedTo: Fri Nov 14 2025 21:48:29
  1 secs (0 hrs) behind the primary</pre>
<p>In this set, a secondary can be away for 38.6 hours. The second command shows that it's 1 second behind right now.</p>
<blockquote>⚠️ Production tip: keep the oplog window comfortably longer than your longest maintenance (24-72 h is common). A bulk migration that rewrites millions of docs can shrink a 2-day window to 2 hours. Resize online with <code>db.adminCommand({replSetResizeOplog: 1, size: 102400})</code> (MB).</blockquote>
<p>A new primary takes over. But does it have the last order?</p>`,
        he: `<p>בפרודקשן MongoDB רץ כ-<strong>replica set</strong>. primary אחד מקבל את כל הכתיבות, ו-secondaries משכפלים אותו, בדרך כלל 3 חברים עם data על פני 3 AZs. ה-primary רושם כל כתיבה ב-<strong>oplog</strong> (<code>local.oplog.rs</code>, שהוא capped collection), וה-secondaries עוקבים אחריו ומחילים את אותן כתיבות.</p>
<p>החברים שולחים זה לזה heartbeat כל 2 שניות. אם ה-primary לא זמין במשך <code>electionTimeoutMillis</code> (10 שניות כברירת מחדל), secondary יוזם <strong>בחירות</strong> בסגנון Raft, וצריך קולות של <strong>רוב</strong>. failover טיפוסי לוקח בערך 10-15 שניות, ובינתיים כתיבות נכשלות. drivers עם <code>retryWrites=true</code> (ברירת המחדל) מנסים שוב פעם אחת על ה-primary החדש. זה מה שהצוות ראה בזמן התחזוקה.</p>
<p>הרוב קובע גם את הפריסה. עם 2 nodes של data צריך arbiter, או עדיף, node שלישי עם data. ואם החברים מחולקים בין 2 data centers, נפילה של הגדול מביניהם משאירה אותך בלי primary.</p>
<p>ל-oplog יש גודל קבוע, ולכן הוא מכסה פרק זמן מוגבל: ה-<strong>oplog window</strong>. secondary שהיה מנותק יותר מזה לא יכול להשלים את הפער, כי הרשומות שהוא צריך כבר נמחקו. הוא חייב לעשות <strong>initial sync</strong> מלא, העתקה של כל ה-data, שלוקחת שעות כשמדובר ב-TBs. שתי פקודות מראות כמה זמן יש לך:</p>
<pre>rs0:PRIMARY&gt; rs.printReplicationInfo()
configured oplog size:   51200 MB
log length start to end: 38.6 hrs
oplog first event time:  Thu Nov 13 2025 07:12:44
oplog last event time:   Fri Nov 14 2025 21:48:30

rs0:PRIMARY&gt; rs.printSecondaryReplicationInfo()
source: mongo-2:27017
  syncedTo: Fri Nov 14 2025 21:48:29
  1 secs (0 hrs) behind the primary</pre>
<p>ב-set הזה, secondary יכול להיעדר 38.6 שעות. הפקודה השנייה מראה שכרגע הוא מפגר בשנייה אחת.</p>
<blockquote>⚠️ טיפ לפרודקשן: תשמור על oplog window ארוך בהרבה מהתחזוקה הכי ארוכה שלך (24-72 שעות זה נפוץ). migration גדול שכותב מחדש מיליוני מסמכים יכול לכווץ window של יומיים לשעתיים. משנים גודל online עם <code>db.adminCommand({replSetResizeOplog: 1, size: 102400})</code> (ב-MB).</blockquote>
<p>primary חדש נכנס לתפקיד. אבל האם יש לו את ההזמנה האחרונה?</p>`
      }
    },
    {
      h: { en: "Can the last order disappear?", he: "האם ההזמנה האחרונה יכולה להיעלם?" },
      body: {
        en: `<p>It depends on three settings. You can choose them per operation, per collection or in the connection string.</p>
<p><strong>Write concern</strong> decides when a write is acknowledged. With <code>w:1</code>, the primary has it in memory. If the primary dies before replicating, the write is lost, and it's <em>rolled back</em> when the old primary rejoins. With <code>w:"majority"</code>, the default since 5.0, a majority of the members have it, and it survives a failover. <code>j:true</code> waits until it's journaled to disk, and <code>wtimeout</code> limits the wait.</p>
<p><strong>Read concern</strong> decides what data a read may see. <code>local</code>, the default, may return data that's later rolled back. <code>majority</code> returns only data that a majority has. <code>linearizable</code> reflects all the majority writes that came before it, but runs on the primary only and is slow. <code>snapshot</code> is for transactions.</p>
<p><strong>Read preference</strong> decides which member answers: <code>primary</code> (default), <code>primaryPreferred</code>, <code>secondary</code>, <code>secondaryPreferred</code> or <code>nearest</code>. Add <code>maxStalenessSeconds</code> (≥ 90) to skip secondaries that lag.</p>
<p>For orders, a safe connection string looks like this:</p>
<pre>mongodb://app:***@mongo-1,mongo-2,mongo-3/shop?replicaSet=rs0
  &amp;w=majority&amp;readConcernLevel=majority&amp;retryWrites=true
  &amp;readPreference=primary&amp;maxPoolSize=100</pre>
<p>With <code>w=majority</code>, an order that was confirmed to the customer is still there after a failover.</p>
<p>It's tempting to send reads to the secondaries, to "use" them. But they lag, so you may not see what you just wrote. They also apply all the writes of the primary, so their capacity isn't free. Use them for analytics and reports, or use <code>nearest</code> for geo-local reads that tolerate stale data. If you need to read your own writes on any member, causally consistent sessions give you that, together with majority concerns.</p>
<p>The data is safe. The orders page still takes seven seconds.</p>`,
        he: `<p>זה תלוי בשלוש הגדרות. אפשר לבחור אותן לכל פעולה, לכל collection או ב-connection string.</p>
<p><strong>Write concern</strong> קובע מתי כתיבה מאושרת. עם <code>w:1</code>, ל-primary יש אותה בזיכרון. אם הוא מת לפני השכפול, הכתיבה אבודה, והיא עוברת <em>rollback</em> כשה-primary הישן חוזר. עם <code>w:"majority"</code>, ברירת המחדל מ-5.0, לרוב החברים יש אותה, והיא שורדת failover. <code>j:true</code> מחכה עד שהיא נכתבת ל-journal בדיסק, ו-<code>wtimeout</code> מגביל את ההמתנה.</p>
<p><strong>Read concern</strong> קובע איזה data קריאה רשאית לראות. <code>local</code>, ברירת המחדל, עלול להחזיר data שיעבור אחר כך rollback. <code>majority</code> מחזיר רק data שנמצא אצל רוב החברים. <code>linearizable</code> משקף את כל כתיבות ה-majority שקדמו לו, אבל רץ רק על ה-primary ואיטי. <code>snapshot</code> מיועד לטרנזקציות.</p>
<p><strong>Read preference</strong> קובע איזה חבר עונה: <code>primary</code> (ברירת מחדל), <code>primaryPreferred</code>, <code>secondary</code>, <code>secondaryPreferred</code> או <code>nearest</code>. מוסיפים <code>maxStalenessSeconds</code> (לפחות 90) כדי לדלג על secondaries שמפגרים.</p>
<p>להזמנות, connection string בטוח נראה כך:</p>
<pre>mongodb://app:***@mongo-1,mongo-2,mongo-3/shop?replicaSet=rs0
  &amp;w=majority&amp;readConcernLevel=majority&amp;retryWrites=true
  &amp;readPreference=primary&amp;maxPoolSize=100</pre>
<p>עם <code>w=majority</code>, הזמנה שאושרה ללקוח עדיין שם אחרי failover.</p>
<p>מפתה לשלוח קריאות ל-secondaries, כדי "לנצל" אותם. אבל הם מפגרים, ולכן ייתכן שלא תראה את מה שהרגע כתבת. הם גם מחילים את כל הכתיבות של ה-primary, אז ה-capacity שלהם לא בחינם. השתמש בהם לאנליטיקה ולדוחות, או ב-<code>nearest</code> לקריאות מקומיות גיאוגרפית שסובלות data קצת ישן. אם אתה צריך לקרוא את הכתיבות של עצמך מכל חבר, causally consistent sessions נותנים את זה, יחד עם majority concerns.</p>
<p>ה-data בטוח. עמוד ההזמנות עדיין לוקח שבע שניות.</p>`
      }
    },
    {
      h: { en: "Seven seconds to one millisecond: indexes and schema", he: "משבע שניות למילישנייה אחת: indexes ו-schema" },
      body: {
        en: `<p>Without an index, a query is a <strong>COLLSCAN</strong>: every document is read. To check, run <code>explain("executionStats")</code> and compare <code>nReturned</code> with <code>totalKeysExamined</code> and <code>totalDocsExamined</code>. The ideal ratio is ≈ 1:1:1. Here is the orders page, before and after:</p>
<pre>db.orders.find({ customerId: 4521, status: "PAID" })
         .sort({ createdAt: -1 }).limit(20)
         .explain("executionStats")
// before: stage COLLSCAN, totalDocsExamined: 8,412,330, nReturned: 20, 6,900 ms
db.orders.createIndex({ customerId: 1, status: 1, createdAt: -1 })
// after:  stage IXSCAN -&gt; FETCH, totalKeysExamined: 20, totalDocsExamined: 20, 1 ms</pre>
<p>Before, MongoDB read 8.4 million documents to return 20. With the index it reads exactly 20, already in the right order.</p>
<p>Why this order of fields? It follows the <strong>ESR rule</strong>: <strong>E</strong>quality fields first, then <strong>S</strong>ort fields, then <strong>R</strong>ange fields. If you see a <code>SORT</code> stage in the plan, the sort is done in memory, with a 100 MB limit before it spills or fails.</p>
<p>Indexes aren't free. Each one takes RAM from the WiredTiger cache (by default 50% of (RAM − 1 GB)) and adds work to every write, so find the unused ones with <code>$indexStats</code> and drop them.</p>
<p>The other half of performance is the shape of the document, and the question is always whether to <strong>embed or reference</strong>:</p>
<ul><li><strong>Embed</strong> data that's read together, owned by the parent and bounded (order lines, addresses).</li>
<li><strong>Reference</strong> data that's shared, large, updated on its own, or unbounded (comments on a viral post, events of a device).</li></ul>
<p>"Bounded" is the important word. The hard limit is <strong>16 MB per document</strong>, but <strong>unbounded arrays</strong> hurt long before that. Every push rewrites a growing document, multikey indexes explode, and the working set bloats. For such data use the <em>bucket pattern</em> (one document per device per hour, with ≤ 200 readings) or a separate collection.</p>
<p>With good indexes and bounded documents, one replica set goes a long way. What comes after it?</p>`,
        he: `<p>בלי index, query הוא <strong>COLLSCAN</strong>: כל מסמך נקרא. כדי לבדוק, הרץ <code>explain("executionStats")</code> והשווה את <code>nReturned</code> ל-<code>totalKeysExamined</code> ול-<code>totalDocsExamined</code>. היחס האידיאלי הוא ≈ 1:1:1. הנה עמוד ההזמנות, לפני ואחרי:</p>
<pre>db.orders.find({ customerId: 4521, status: "PAID" })
         .sort({ createdAt: -1 }).limit(20)
         .explain("executionStats")
// before: stage COLLSCAN, totalDocsExamined: 8,412,330, nReturned: 20, 6,900 ms
db.orders.createIndex({ customerId: 1, status: 1, createdAt: -1 })
// after:  stage IXSCAN -&gt; FETCH, totalKeysExamined: 20, totalDocsExamined: 20, 1 ms</pre>
<p>קודם MongoDB קרא 8.4 מיליון מסמכים כדי להחזיר 20. עם ה-index הוא קורא בדיוק 20, שכבר נמצאים בסדר הנכון.</p>
<p>למה דווקא הסדר הזה של שדות? זה <strong>כלל ESR</strong>: קודם שדות <strong>E</strong>quality, אחר כך שדות <strong>S</strong>ort, ובסוף שדות <strong>R</strong>ange. אם אתה רואה ב-plan שלב <code>SORT</code>, המיון נעשה בזיכרון, עם מגבלה של 100 MB לפני שהוא גולש לדיסק או נכשל.</p>
<p>indexes הם לא בחינם. כל אחד תופס RAM מה-WiredTiger cache (כברירת מחדל 50% מ-(RAM פחות 1 GB)) ומוסיף עבודה לכל כתיבה, אז מצא את אלה שלא בשימוש עם <code>$indexStats</code> ומחק אותם.</p>
<p>החצי השני של הביצועים הוא צורת המסמך, והשאלה היא תמיד <strong>embed או reference</strong>:</p>
<ul><li><strong>Embed</strong> ל-data שנקרא ביחד, שייך להורה וחסום בגודל (שורות הזמנה, כתובות).</li>
<li><strong>Reference</strong> ל-data משותף, גדול, שמתעדכן בנפרד או לא חסום (תגובות על פוסט ויראלי, events של מכשיר).</li></ul>
<p>המילה החשובה היא "חסום". המגבלה הקשיחה היא <strong>16 MB למסמך</strong>, אבל <strong>מערכים לא חסומים</strong> כואבים הרבה לפני זה. כל push כותב מחדש מסמך שהולך וגדל, multikey indexes מתפוצצים, וה-working set מתנפח. ל-data כזה השתמש ב-<em>bucket pattern</em> (מסמך אחד לכל מכשיר לכל שעה, עם עד 200 מדידות) או ב-collection נפרד.</p>
<p>עם indexes טובים ומסמכים חסומים, replica set אחד מספיק להרבה מאוד. מה בא אחריו?</p>`
      }
    },
    {
      h: { en: "Sharding, and a key that's hard to take back", he: "Sharding, ומפתח שקשה לחזור ממנו" },
      body: {
        en: `<p>A sharded cluster spreads one collection over several replica sets, the <strong>shards</strong>. <strong>mongos</strong> routers receive the queries, and a <strong>config server</strong> replica set keeps the metadata. The <strong>shard key</strong> splits the data into <strong>chunks</strong>, which are ranges of the key (max 128 MB by default since 6.0), and the <strong>balancer</strong> moves chunks between the shards to even them out. You choose the key when you shard the collection:</p>
<pre>sh.enableSharding("shop")
sh.shardCollection("shop.orders", { customerId: "hashed" })   // even writes, no range scans on key
// or ranged compound:
sh.shardCollection("shop.events", { tenantId: 1, ts: 1 })     // targeted per-tenant ranges</pre>
<p>The hashed key spreads writes evenly, but you can't scan a range of it. The compound one keeps the events of each tenant together, so a query for one tenant can go to the right place.</p>
<p>A good shard key has <strong>high cardinality</strong> and <strong>even frequency</strong>, and is <strong>not monotonically increasing</strong>. An <code>ObjectId</code> or a timestamp alone sends every insert to the "last" chunk, on one shard. It should also appear in most queries, so that mongos can <em>target</em> one shard. Otherwise it asks all of them, which is called <strong>scatter-gather</strong>.</p>
<p>What if one value is too popular? Say that <code>tenantId: "acme"</code> has 40% of the data. Its chunk outgrows the limit, but a single value can't be split, so the balancer can't move it, and that shard fills up. This is a <strong>jumbo chunk</strong>. You can refine the key with a suffix (<code>refineCollectionShardKey</code> to <code>{tenantId: 1, orderId: 1}</code>, 4.4+). Or use <code>reshardCollection</code> (5.0+), which works online but takes hours, and needs on every shard free space of twice the collection and its indexes, divided by the number of shards.</p>
<blockquote>💡 Real world: shard later than you think. A single replica set on good NVMe handles several TB and tens of thousands of ops/s. When you do shard, pick the key from your top 3 queries — changing it later is a multi-hour, I/O-heavy operation.</blockquote>
<p>That's the design. What will actually wake you up at night is more ordinary.</p>`,
        he: `<p>sharded cluster מפזר collection אחד על כמה replica sets, ה-<strong>shards</strong>. נתבי <strong>mongos</strong> מקבלים את ה-queries, ו-replica set של <strong>config servers</strong> שומר את ה-metadata. ה-<strong>shard key</strong> מחלק את ה-data ל-<strong>chunks</strong>, שהם טווחים של המפתח (מקסימום 128 MB כברירת מחדל מ-6.0), וה-<strong>balancer</strong> מזיז chunks בין ה-shards כדי לאזן. את המפתח בוחרים כשעושים sharding ל-collection:</p>
<pre>sh.enableSharding("shop")
sh.shardCollection("shop.orders", { customerId: "hashed" })   // even writes, no range scans on key
// or ranged compound:
sh.shardCollection("shop.events", { tenantId: 1, ts: 1 })     // targeted per-tenant ranges</pre>
<p>המפתח ה-hashed מפזר את הכתיבות באופן אחיד, אבל אי אפשר לסרוק טווח שלו. המפתח המורכב שומר את ה-events של כל tenant יחד, ולכן query על tenant אחד יכול ללכת למקום הנכון.</p>
<p>ל-shard key טוב יש <strong>cardinality גבוה</strong> ו<strong>תדירות אחידה</strong>, והוא <strong>לא עולה באופן מונוטוני</strong>. <code>ObjectId</code> או timestamp לבד שולחים כל insert ל-chunk ה"אחרון", על shard אחד. הוא גם צריך להופיע ברוב ה-queries, כדי ש-mongos יוכל <em>לכוון</em> ל-shard אחד. אחרת הוא שואל את כולם, וזה נקרא <strong>scatter-gather</strong>.</p>
<p>ומה אם ערך אחד פופולרי מדי? נניח של-<code>tenantId: "acme"</code> יש 40% מה-data. ה-chunk שלו עובר את המגבלה, אבל ערך בודד אי אפשר לפצל, ולכן ה-balancer לא יכול להזיז אותו, וה-shard הזה מתמלא. זה <strong>jumbo chunk</strong>. אפשר לעדן את המפתח עם סיומת (<code>refineCollectionShardKey</code> ל-<code>{tenantId: 1, orderId: 1}</code>, מ-4.4). או להשתמש ב-<code>reshardCollection</code> (מ-5.0), שעובד online אבל לוקח שעות, וצריך בכל shard מקום פנוי של פעמיים ה-collection וה-indexes שלו, חלקי מספר ה-shards.</p>
<blockquote>💡 מהשטח: תעשה sharding מאוחר יותר ממה שאתה חושב. replica set בודד על NVMe טוב מחזיק כמה TB ועשרות אלפי פעולות בשנייה. כשכבר עושים sharding, בוחרים את המפתח מתוך 3 ה-queries המובילים — לשנות אותו אחר כך זו פעולה של שעות עם הרבה I/O.</blockquote>
<p>זה התכנון. מה שבאמת יעיר אותך בלילה הוא שגרתי יותר.</p>`
      }
    },
    {
      h: { en: "What breaks in real life", he: "מה נשבר במציאות" },
      body: {
        en: `<p>Most MongoDB incidents are one of these six. Read them as symptom, cause and first step:</p>
<ul><li><strong>A missing index after a feature launch.</strong> CPU is at 100% and the slow query log is full of <code>COLLSCAN</code>. Find the query with the profiler (<code>db.setProfilingLevel(1, { slowms: 100 })</code>) or with Atlas Performance Advisor. Index builds don't block since 4.2, but they're heavy on I/O, so run them off-peak.</li>
<li><strong>The working set is bigger than RAM.</strong> WiredTiger evicts from its cache, disk reads spike, and latency jumps from 2 ms to 200 ms. Check <code>db.serverStatus().wiredTiger.cache</code> ("bytes currently in the cache" against the maximum, and pages read into cache).</li>
<li><strong>A connection storm.</strong> 200 pods × <code>maxPoolSize=100</code> = 20,000 connections, at ~1 MB each on the server. Cap the pool size per pod, and remember that Atlas tiers have hard connection limits.</li>
<li><strong>Replication lag</strong>, from bulk writes or a slow disk on a secondary. With <code>w:"majority"</code> you see it as slow writes. With <code>w:1</code> you see stale reads from secondaries, and risk a rollback.</li>
<li><strong>Elections during deploys or maintenance.</strong> Applications without retryable writes, or with old drivers, throw errors for 10-15 s. Use <code>rs.stepDown()</code> for planned switchovers, and test that the clients ride through.</li>
<li><strong>Long <code>$regex</code>/<code>$where</code> queries.</strong> Find them with <code>db.currentOp()</code>, stop them with <code>db.killOp(opid)</code>, and set <code>maxTimeMS</code> on the queries of the application.</li></ul>
<p>And the team from the opening? One compound index fixed the page. Retryable writes and a planned <code>rs.stepDown()</code> hide the next maintenance. <code>w:"majority"</code> keeps the last order. No shards were needed.</p>
<p>Remember: shape documents by how they're read, keep them bounded, write to a majority, and shard late. For what happens inside replication in general, continue to <a href="#/lesson/db-replication">replication</a>. For the choice between document and relational models, read <a href="#/lesson/db-sql-vs-nosql">SQL vs NoSQL</a>.</p>`,
        he: `<p>רוב התקלות ב-MongoDB הן אחת משש אלה. קרא אותן כתסמין, סיבה וצעד ראשון:</p>
<ul><li><strong>Index חסר אחרי השקת פיצ'ר.</strong> ה-CPU על 100% וה-slow query log מלא ב-<code>COLLSCAN</code>. מצא את ה-query עם ה-profiler (<code>db.setProfilingLevel(1, { slowms: 100 })</code>) או עם Performance Advisor של Atlas. בניית indexes לא חוסמת מ-4.2, אבל היא כבדה ב-I/O, אז הרץ אותה מחוץ לשעות השיא.</li>
<li><strong>ה-working set גדול מה-RAM.</strong> WiredTiger מפנה דפים מה-cache, קריאות הדיסק קופצות, וה-latency עולה מ-2 ms ל-200 ms. בדוק את <code>db.serverStatus().wiredTiger.cache</code> ("bytes currently in the cache" מול המקסימום, ו-pages read into cache).</li>
<li><strong>סערת connections.</strong> 200 pods × <code>maxPoolSize=100</code> = 20,000 connections, בערך 1 MB כל אחד בשרת. הגבל את גודל ה-pool לכל pod, וזכור של-tiers של Atlas יש מגבלות connections קשיחות.</li>
<li><strong>Replication lag</strong>, בגלל כתיבות bulk או דיסק איטי ב-secondary. עם <code>w:"majority"</code> זה נראה ככתיבות איטיות. עם <code>w:1</code> רואים קריאות ישנות מ-secondaries, ומסתכנים ב-rollback.</li>
<li><strong>בחירות בזמן deploys או תחזוקה.</strong> אפליקציות בלי retryable writes, או עם drivers ישנים, זורקות שגיאות במשך 10-15 שניות. השתמש ב-<code>rs.stepDown()</code> ל-switchover מתוכנן, ובדוק שה-clients עוברים את זה בשלום.</li>
<li><strong>Queries ארוכים של <code>$regex</code>/<code>$where</code>.</strong> מצא אותם עם <code>db.currentOp()</code>, עצור אותם עם <code>db.killOp(opid)</code>, והגדר <code>maxTimeMS</code> על ה-queries של האפליקציה.</li></ul>
<p>והצוות מההתחלה? compound index אחד תיקן את העמוד. retryable writes ו-<code>rs.stepDown()</code> מתוכנן יסתירו את התחזוקה הבאה. <code>w:"majority"</code> שומר על ההזמנה האחרונה. לא היה צריך אפילו shard אחד.</p>
<p>זכור: תכנן מסמכים לפי איך שקוראים אותם, שמור שיהיו חסומים, כתוב לרוב, ועשה sharding מאוחר. על מה שקורה בתוך שכפול באופן כללי, המשך ל-<a href="#/lesson/db-replication">replication</a>. על הבחירה בין מודל של מסמכים למודל רלציוני, קרא את <a href="#/lesson/db-sql-vs-nosql">SQL מול NoSQL</a>.</p>`
      }
    }
  ],
  diagram: `            app (driver: w=majority, retryWrites)
                  |
          +-------+--------+                        sharded:
          v                v                        app -> mongos -> config RS (chunk map)
   [ PRIMARY ] --oplog--> [ SECONDARY ] (AZ-b)                 |--> shard A (RS)  chunks [minKey..c100)
   (AZ-a)      \\--oplog--> [ SECONDARY ] (AZ-c)               |--> shard B (RS)  chunks [c100..c900)
        heartbeat 2s; no primary for 10s -> election (majority)  \\-> shard C (RS)  chunks [c900..maxKey]
        oplog window = time covered by the capped oplog            balancer moves chunks; jumbo can't move`,
  handsOn: [
    { cmd: "mongosh --eval 'rs.status().members.map(m => ({name: m.name, state: m.stateStr, health: m.health, lagSec: m.optimeDate ? Math.round((new Date() - m.optimeDate)/1000) : null}))'", what: { en: "See every replica set member, its state (PRIMARY/SECONDARY) and roughly how far behind it is.", he: "רואים כל חבר ב-replica set, את המצב שלו (PRIMARY/SECONDARY) ובערך כמה הוא מפגר." } },
    { cmd: "mongosh --eval 'rs.printReplicationInfo()'", what: { en: "Check the oplog size and window ('log length start to end').", he: "בודקים את הגודל וה-window של ה-oplog ('log length start to end')." } },
    { cmd: "mongosh shop --eval 'db.orders.find({customerId: 4521}).sort({createdAt: -1}).limit(20).explain(\"executionStats\").executionStats'", what: { en: "Compare nReturned vs totalKeysExamined vs totalDocsExamined; look for COLLSCAN.", he: "משווים nReturned מול totalKeysExamined מול totalDocsExamined; מחפשים COLLSCAN." } },
    { cmd: "mongosh --eval 'sh.status(); db.getSiblingDB(\"shop\").orders.getShardDistribution()'", what: { en: "On mongos: see chunk distribution per shard, balancer state and jumbo chunks.", he: "על mongos: רואים את חלוקת ה-chunks לכל shard, מצב ה-balancer ו-jumbo chunks." } }
  ],
  mnemonic: {
    en: "\"Majority or it didn't happen.\" Index order: \"ESR — Equality, Sort, Range.\" Shard key: \"High, even, not rising.\"",
    he: "\"Majority, אחרת זה לא קרה.\" סדר ב-index: \"ESR — Equality, Sort, Range.\" ו-shard key: \"גבוה, אחיד, לא עולה\" (cardinality גבוה, תדירות אחידה, לא מונוטוני)."
  },
  pitfalls: [
    { en: "Using w:1 for important writes — on failover, writes not yet replicated are rolled back and lost from the application's point of view.", he: "להשתמש ב-w:1 לכתיבות חשובות — ב-failover, כתיבות שעוד לא שוכפלו עוברות rollback והולכות לאיבוד מבחינת האפליקציה." },
    { en: "Unbounded arrays inside a document (all comments, all events) — documents grow toward 16 MB, updates slow down and multikey indexes bloat.", he: "מערכים לא חסומים בתוך מסמך (כל התגובות, כל ה-events) — מסמכים גדלים לכיוון 16 MB, עדכונים מאטים ו-multikey indexes מתנפחים." },
    { en: "Sharding on a monotonically increasing key (ObjectId, timestamp) — all inserts hit one shard; or on a low-cardinality key — jumbo chunks that can't be balanced.", he: "Sharding על מפתח שעולה באופן מונוטוני (ObjectId, timestamp) — כל ה-inserts פוגעים ב-shard אחד; או על מפתח עם cardinality נמוך — jumbo chunks שאי אפשר לאזן." },
    { en: "An oplog window shorter than your longest planned maintenance — a secondary down for a night needs a full initial sync.", he: "oplog window קצר מהתחזוקה המתוכננת הכי ארוכה — secondary שהיה למטה לילה אחד צריך initial sync מלא." }
  ],
  interview: [
    {
      q: { en: "What happens to a write acknowledged with w:1 if the primary crashes right after?", he: "מה קורה לכתיבה שאושרה עם w:1 אם ה-primary קורס מיד אחרי?" },
      a: {
        en: "If no secondary replicated it, a secondary without that write is elected. When the old primary rejoins, it rolls back writes that the new primary doesn't have, writing them to a rollback directory. The client was told 'success' but the data is effectively lost. w:'majority' prevents this because a majority-acknowledged write survives any election.",
        he: "אם אף secondary לא שכפל אותה, נבחר secondary שאין לו את הכתיבה. כשה-primary הישן חוזר, הוא עושה rollback לכתיבות שאין ל-primary החדש, וכותב אותן לתיקיית rollback. ה-client קיבל 'הצלחה' אבל ה-data בפועל אבד. w:'majority' מונע את זה כי כתיבה שאושרה ע\"י רוב שורדת כל בחירות."
      }
    },
    {
      q: { en: "How do you choose a shard key for a multi-tenant SaaS 'events' collection?", he: "איך תבחר shard key ל-collection של 'events' ב-SaaS מרובה tenants?" },
      a: {
        en: "Start from the queries: almost all filter by tenant and time range. {tenantId: 1, ts: 1} targets one shard per tenant query, but a huge tenant or the monotonically increasing ts within a tenant can create hot/jumbo chunks. Better: {tenantId: 1, bucket/hashed suffix or eventId: 1} for even distribution while keeping tenant targeting, or hashed tenantId if tenants are similar size. Validate with cardinality/frequency analysis (analyzeShardKey in 7.0+) before committing.",
        he: "מתחילים מה-queries: כמעט כולם מסננים לפי tenant וטווח זמן. {tenantId: 1, ts: 1} מכוון ל-shard אחד לכל query של tenant, אבל tenant ענק או ts שעולה מונוטונית בתוך tenant יכולים ליצור chunks חמים/jumbo. עדיף: {tenantId: 1, bucket/סיומת hashed או eventId: 1} לפיזור אחיד תוך שמירה על כיוון לפי tenant, או tenantId מסוג hashed אם ה-tenants בגודל דומה. מאמתים עם ניתוח cardinality ותדירות (analyzeShardKey מ-7.0) לפני שמתחייבים."
      }
    }
  ],
  quiz: [
    {
      q: { en: "A secondary was offline for 20 hours. rs.printReplicationInfo() shows 'log length start to end: 9 hrs'. What happens when it returns?", he: "Secondary היה מנותק 20 שעות. rs.printReplicationInfo() מראה 'log length start to end: 9 hrs'. מה קורה כשהוא חוזר?" },
      options: [
        { en: "It catches up from the oplog in a few minutes", he: "הוא משלים מה-oplog תוך כמה דקות" },
        { en: "It becomes primary", he: "הוא הופך ל-primary" },
        { en: "It needs a full initial sync because the oplog no longer has the entries it missed", he: "הוא צריך initial sync מלא כי ב-oplog כבר אין את הרשומות שהוא פספס" },
        { en: "It rolls back the primary", he: "הוא עושה rollback ל-primary" }
      ],
      answer: 2,
      explain: { en: "The oplog window (9 h) is shorter than the outage (20 h), so the secondary is 'too stale' and must resync all data. Size the oplog for your longest expected outage.", he: "ה-oplog window (9 שעות) קצר מזמן הנפילה (20 שעות), אז ה-secondary 'ישן מדי' וחייב לסנכרן את כל ה-data מחדש. תגדיר את ה-oplog לפי הנפילה הארוכה ביותר שאתה מצפה לה." }
    },
    {
      q: { en: "Which write concern guarantees an acknowledged write survives a primary failover?", he: "איזה write concern מבטיח שכתיבה שאושרה תשרוד failover של ה-primary?" },
      options: [
        { en: "w: 0", he: "w: 0" },
        { en: "w: 1", he: "w: 1" },
        { en: "w: \"majority\"", he: "w: \"majority\"" },
        { en: "j: false", he: "j: false" }
      ],
      answer: 2,
      explain: { en: "Only a majority-acknowledged write is guaranteed to be on any member that can win an election.", he: "רק כתיבה שאושרה ע\"י רוב מובטחת להימצא על כל חבר שיכול לנצח בבחירות." }
    },
    {
      q: { en: "Query: find({status: 'PAID', customerId: 7}).sort({createdAt: -1}) plus a range on total. Best compound index by ESR?", he: "Query: find({status: 'PAID', customerId: 7}).sort({createdAt: -1}) ועוד טווח על total. מה ה-compound index הכי טוב לפי ESR?" },
      options: [
        { en: "{ total: 1, createdAt: -1, customerId: 1, status: 1 }", he: "{ total: 1, createdAt: -1, customerId: 1, status: 1 }" },
        { en: "{ customerId: 1, status: 1, createdAt: -1, total: 1 }", he: "{ customerId: 1, status: 1, createdAt: -1, total: 1 }" },
        { en: "{ createdAt: -1, customerId: 1, status: 1, total: 1 }", he: "{ createdAt: -1, customerId: 1, status: 1, total: 1 }" },
        { en: "{ total: 1 }", he: "{ total: 1 }" }
      ],
      answer: 1,
      explain: { en: "Equality fields (customerId, status) first, then the Sort field (createdAt), then the Range field (total) — avoids an in-memory sort and keeps the scan tight.", he: "קודם שדות ה-Equality (customerId, status), אחר כך שדה ה-Sort (createdAt), ובסוף שדה ה-Range (total) — נמנעים מ-sort בזיכרון ושומרים על סריקה הדוקה." }
    },
    {
      q: { en: "Why is sharding on { createdAt: 1 } a bad idea for a write-heavy collection?", he: "למה sharding על { createdAt: 1 } הוא רעיון רע ל-collection עם הרבה כתיבות?" },
      options: [
        { en: "Dates can't be shard keys", he: "אי אפשר להשתמש בתאריכים כ-shard key" },
        { en: "Monotonically increasing values send every new insert to the last chunk on a single shard", he: "ערכים שעולים מונוטונית שולחים כל insert חדש ל-chunk האחרון על shard בודד" },
        { en: "It creates too many chunks", he: "זה יוצר יותר מדי chunks" },
        { en: "Range queries on createdAt become impossible", he: "Range queries על createdAt הופכים לבלתי אפשריים" }
      ],
      answer: 1,
      explain: { en: "All new values fall in the [last, maxKey) range, so one shard takes all inserts while the balancer keeps moving old chunks. Use a hashed key or a compound key with a high-cardinality prefix.", he: "כל הערכים החדשים נופלים בטווח [האחרון, maxKey), כך ש-shard אחד מקבל את כל ה-inserts בזמן שה-balancer מזיז chunks ישנים. השתמש במפתח hashed או במפתח מורכב עם prefix בעל cardinality גבוה." }
    }
  ],
  related: ["db-replication", "db-sharding", "db-indexes", "db-sql-vs-nosql", "pr-data-modeling"]
});

/* ---------------------------------------------------------------- glossary */
INFRA.glossary.push(
  { term: "OLAP", track: "data", def: { en: "Online Analytical Processing: workloads that scan and aggregate large volumes of data (dashboards, reports), served by columnar warehouses.", he: "Online Analytical Processing: עומסים שסורקים ומסכמים כמויות גדולות של data (dashboards, דוחות), ומשורתים ע\"י warehouses עמודתיים." }, lesson: "db-olap-columnar" },
  { term: "MergeTree", track: "data", def: { en: "ClickHouse's core table engine: immutable sorted parts merged in the background, with a sparse primary index defined by ORDER BY.", he: "מנוע הטבלאות המרכזי של ClickHouse: parts ממוינים שלא משתנים ומתמזגים ברקע, עם sparse primary index שמוגדר ע\"י ORDER BY." }, lesson: "db-olap-columnar" },
  { term: "Star schema", track: "data", def: { en: "Warehouse model with a central fact table of measures joined to surrounding dimension tables of descriptive attributes.", he: "מודל warehouse עם טבלת fact מרכזית של מדדים שמתחברת לטבלאות dimension מסביב עם מאפיינים תיאוריים." }, lesson: "db-olap-columnar" },
  { term: "Hot partition", track: "data", def: { en: "A partition key receiving a disproportionate share of traffic, hitting per-partition limits (DynamoDB: 1,000 WCU / 3,000 RCU) while the rest of the cluster is idle.", he: "Partition key שמקבל חלק לא פרופורציונלי מהתעבורה ונתקע במגבלות ל-partition (ב-DynamoDB: 1,000 WCU / 3,000 RCU) בזמן ששאר ה-cluster בטל." }, lesson: "db-wide-column-kv" },
  { term: "Tombstone", track: "data", def: { en: "A deletion marker in LSM-based stores like Cassandra; purged only after gc_grace_seconds, and expensive to read past in large numbers.", he: "סימון מחיקה במערכות מבוססות LSM כמו Cassandra; נמחק רק אחרי gc_grace_seconds, ויקר לקרוא דרך הרבה כאלה." }, lesson: "db-wide-column-kv" },
  { term: "GSI (Global Secondary Index)", track: "data", def: { en: "A DynamoDB index with its own partition/sort key and capacity, eventually consistent; if it throttles, base-table writes throttle too.", he: "Index ב-DynamoDB עם partition/sort key ו-capacity משלו, eventually consistent; אם הוא מקבל throttle, גם הכתיבות לטבלת הבסיס מקבלות throttle." }, lesson: "db-wide-column-kv" },
  { term: "HNSW", track: "data", def: { en: "Hierarchical Navigable Small World: a layered graph index for approximate nearest-neighbor vector search, tuned with M, ef_construction and ef_search.", he: "Hierarchical Navigable Small World: index מבוסס גרף רב-שכבתי לחיפוש וקטורי approximate nearest-neighbor, מכוונן עם M, ef_construction ו-ef_search." }, lesson: "db-vector" },
  { term: "ANN (Approximate Nearest Neighbor)", track: "data", def: { en: "Vector search that returns almost the true nearest neighbors, trading a bit of recall for orders-of-magnitude lower latency than exact kNN.", he: "חיפוש וקטורי שמחזיר כמעט את השכנים הקרובים האמיתיים, ומוותר על קצת recall בשביל latency נמוך בסדרי גודל לעומת kNN מדויק." }, lesson: "db-vector" },
  { term: "Recall@k", track: "data", def: { en: "The fraction of the true top-k results that a search returns in its top k; the main quality metric for ANN indexes and retrieval.", he: "החלק מתוך ה-top-k האמיתי שהחיפוש מחזיר ב-k התוצאות שלו; מדד האיכות המרכזי ל-indexes של ANN ול-retrieval." }, lesson: "db-vector" },
  { term: "Oplog", track: "data", def: { en: "MongoDB's capped operations log on the primary that secondaries tail to replicate; its time span is the oplog window.", he: "ה-log המוגבל בגודל של פעולות ב-primary של MongoDB, שה-secondaries קוראים כדי לשכפל; טווח הזמן שהוא מכסה הוא ה-oplog window." }, lesson: "db-mongodb" },
  { term: "Write concern", track: "data", def: { en: "MongoDB setting for when a write is acknowledged: w:1 (primary only) or w:'majority' (survives failover), optionally j:true for journaling.", he: "הגדרה ב-MongoDB שקובעת מתי כתיבה מאושרת: w:1 (רק ה-primary) או w:'majority' (שורדת failover), ואופציונלית j:true לכתיבה ל-journal." }, lesson: "db-mongodb" },
  { term: "Jumbo chunk", track: "data", def: { en: "A MongoDB chunk larger than the max chunk size that can't be split (single shard-key value) and so can't be moved by the balancer.", he: "Chunk ב-MongoDB שגדול מגודל ה-chunk המקסימלי ואי אפשר לפצל אותו (ערך shard key יחיד), ולכן ה-balancer לא יכול להזיז אותו." }, lesson: "db-mongodb" }
);

/* ---------------------------------------------------------------- scenario */
(function () {
  function t(en, he) { return { en: en, he: he }; }
  function c(enLabel, heLabel, next, score, enFb, heFb) {
    return { label: t(enLabel, heLabel), next: next, score: score, feedback: t(enFb, heFb) };
  }

  INFRA.scenarios.push({
    id: "dynamodb-hot-partition",
    icon: "🌡️",
    title: t("Black Friday: DynamoDB throttles with capacity to spare", "Black Friday: DynamoDB עושה throttle כשיש capacity בשפע"),
    start: "s1",
    steps: {
      s1: {
        text: t("Black Friday, 10:03. PagerDuty: 'order-service 5xx &gt; 8%'. Logs are full of ProvisionedThroughputExceededException from the orders table. Someone in Slack says 'just bump the WCU'. You open CloudWatch.",
                "Black Friday, 10:03. PagerDuty: 'order-service 5xx &gt; 8%'. הלוגים מלאים ב-ProvisionedThroughputExceededException מטבלת orders. מישהו ב-Slack כותב 'פשוט תעלו WCU'. אתה פותח את CloudWatch."),
        data: `Table: orders   (provisioned, autoscaling target 70%)
Metric (1-min)                    10:00    10:01    10:02    10:03
ProvisionedWriteCapacityUnits     10,000   10,000   10,000   10,000
ConsumedWriteCapacityUnits         1,180    1,210    1,195    1,204
WriteThrottleEvents                3,912    6,480    7,233    7,810
SuccessfulRequestLatency PutItem   6 ms     9 ms     11 ms    12 ms`,
        choices: [
          c("Raise provisioned WCU to 40,000 right away", "להעלות מיד את ה-WCU ל-40,000", "s2b", -5,
            "The table is using 12% of its capacity and still throttling. More table capacity won't help a single overloaded partition — and it costs money.",
            "הטבלה משתמשת ב-12% מה-capacity שלה ועדיין מקבלת throttle. עוד capacity לטבלה לא יעזור ל-partition בודד שעמוס — וזה עולה כסף."),
          c("Consumed is ~12% of provisioned yet throttling — suspect a hot partition and look at Contributor Insights", "Consumed הוא בערך 12% מה-provisioned ועדיין יש throttle — לחשוד ב-hot partition ולהסתכל ב-Contributor Insights", "s2", 15,
            "Exactly. Throttling far below table capacity is the signature of a hot key: ~1,000-1,200 WCU is right at the per-partition limit.",
            "בדיוק. Throttle הרבה מתחת ל-capacity של הטבלה הוא החתימה של מפתח חם: 1,000-1,200 WCU זה בדיוק המגבלה ל-partition."),
          c("Restart the order-service pods", "לעשות restart לפודים של order-service", "s2b", -10,
            "The pods are healthy; DynamoDB is rejecting their writes. Restarting drops in-flight orders and changes nothing.",
            "הפודים בריאים; DynamoDB דוחה את הכתיבות שלהם. restart מפיל הזמנות באמצע ולא משנה כלום.")
        ]
      },
      s2b: {
        text: t("10:09. Nothing improved. Throttle events keep climbing and the checkout error rate is now 11%. The incident commander asks what's really going on.",
                "10:09. שום דבר לא השתפר. ה-throttle events ממשיכים לעלות ושיעור השגיאות ב-checkout הוא עכשיו 11%. ה-incident commander שואל מה באמת קורה."),
        data: `ProvisionedWriteCapacityUnits   40,000
ConsumedWriteCapacityUnits       1,221
WriteThrottleEvents              8,904
order-service: "ProvisionedThroughputExceededException: Throughput exceeds the current capacity for one or more partitions"`,
        choices: [
          c("Read the error carefully: 'one or more partitions'. Enable Contributor Insights and find the key", "לקרוא את השגיאה בעיון: 'one or more partitions'. להפעיל Contributor Insights ולמצוא את המפתח", "s2", 5,
            "Better late than never. The error message literally says partitions, not table.",
            "עדיף מאוחר מאשר אף פעם. הודעת השגיאה אומרת במפורש partitions, לא table."),
          c("Switch the table to on-demand and go back to sleep", "להעביר את הטבלה ל-on-demand ולחזור לישון", "lose", -15,
            "On-demand has the same per-partition limits. The hot key keeps throttling and orders keep failing.",
            "ל-on-demand יש את אותן מגבלות ל-partition. המפתח החם ממשיך לקבל throttle וההזמנות ממשיכות להיכשל.")
        ]
      },
      s2: {
        text: t("Contributor Insights shows the top partition keys for writes. The table key design is PK = ORDERDAY#&lt;date&gt;, SK = &lt;orderId&gt; — chosen so the ops team could 'list today's orders' with one Query.",
                "Contributor Insights מראה את ה-partition keys המובילים בכתיבות. תכנון המפתח של הטבלה הוא PK = ORDERDAY#&lt;date&gt;, SK = &lt;orderId&gt; — נבחר כדי שצוות ה-ops יוכל 'להציג את ההזמנות של היום' עם Query אחד."),
        data: `Contributor Insights — DynamoDBContributorInsights-PKC-orders (throttled + consumed writes)
Rank  Partition key              Share of writes   Throttled
1     ORDERDAY#2026-11-27        96.8%             7,744 /min
2     ORDERDAY#2026-11-26         2.1%                 0
3     ORDERDAY#2026-11-25         0.4%                 0`,
        choices: [
          c("Write-shard the key: PK = ORDERDAY#&lt;date&gt;#&lt;0..19&gt; chosen by hash(orderId) % 20; reads query all 20 shards in parallel", "לעשות write sharding למפתח: PK = ORDERDAY#&lt;date&gt;#&lt;0..19&gt; לפי hash(orderId) % 20; קריאות עושות Query על כל 20 ה-shards במקביל", "s3", 15,
            "Right fix. 20 shards × 1,000 WCU = up to 20,000 WCU of headroom for the day. Deterministic suffix from orderId lets you still GetItem by order.",
            "הפתרון הנכון. 20 shards × 1,000 WCU = עד 20,000 WCU של מרווח ליום. סיומת דטרמיניסטית מ-orderId מאפשרת עדיין GetItem לפי הזמנה."),
          c("Put a Redis cache in front of DynamoDB", "לשים Redis cache לפני DynamoDB", "s2c", -5,
            "A cache helps reads. This is a write hot spot — every order still has to be written.",
            "Cache עוזר לקריאות. זה hot spot של כתיבות — כל הזמנה עדיין חייבת להיכתב."),
          c("Wait for adaptive capacity to fix it automatically", "לחכות ש-adaptive capacity יתקן את זה לבד", "s2c", -5,
            "Adaptive capacity can split a hot partition by sort-key range, but every new orderId for today lands in the same partition key; at peak you're still far above what one key can sustain, and you're losing orders while hoping.",
            "Adaptive capacity יכול לפצל partition חם לפי טווחי sort key, אבל כל orderId חדש של היום נוחת באותו partition key; בשיא אתה עדיין הרבה מעל מה שמפתח אחד יכול להחזיק, ואתה מאבד הזמנות בזמן שאתה מקווה.")
        ]
      },
      s2c: {
        text: t("10:20. Still throttling, and the CFO is now in the incident channel. You need a change that actually spreads the writes.",
                "10:20. עדיין יש throttle, וה-CFO כבר בערוץ של התקלה. אתה צריך שינוי שבאמת מפזר את הכתיבות."),
        choices: [
          c("Ship the write-sharded key behind a feature flag (new writes only)", "להעלות את המפתח עם ה-write sharding מאחורי feature flag (רק לכתיבות חדשות)", "s3", 5,
            "Good. New writes spread across 20 partition keys; the read path queries both old and new formats for today.",
            "טוב. כתיבות חדשות מתפזרות על 20 partition keys; נתיב הקריאה עושה Query גם על הפורמט הישן וגם על החדש להיום."),
          c("Drop the ORDERDAY key and Scan the table for the ops dashboard", "לוותר על מפתח ה-ORDERDAY ולעשות Scan לטבלה בשביל ה-dashboard של ops", "lose", -15,
            "Scanning a multi-hundred-GB table every refresh burns read capacity, slows to minutes and throttles the reads checkout depends on.",
            "Scan לטבלה של מאות GB בכל רענון שורף read capacity, לוקח דקות ועושה throttle לקריאות שה-checkout תלוי בהן.")
        ]
      },
      s3: {
        text: t("10:31. The sharded key is live. Base-table WriteThrottleEvents drop to almost zero... then climb again. CloudWatch now shows a different resource.",
                "10:31. המפתח עם ה-sharding באוויר. ה-WriteThrottleEvents של טבלת הבסיס יורדים כמעט לאפס... ואז עולים שוב. CloudWatch מראה עכשיו resource אחר."),
        data: `Metric (1-min)                              10:30    10:31    10:32    10:33
orders  WriteThrottleEvents                 7,620      140      910    2,480
GSI by-status  ConsumedWriteCapacityUnits     998    1,004    1,001      999
GSI by-status  WriteThrottleEvents          4,100    6,900    7,400    7,950
GSI key: GSI1PK = status   (values: PENDING | PAID | SHIPPED)`,
        choices: [
          c("The GSI keyed on status is a 3-value hot partition and back-pressures base writes — shard the GSI key too (STATUS#PAID#&lt;0..19&gt;)", "ה-GSI שממופתח לפי status הוא hot partition עם 3 ערכים ועושה back-pressure לכתיבות לבסיס — לעשות sharding גם למפתח ה-GSI (STATUS#PAID#&lt;0..19&gt;)", "s4", 15,
            "Spot on. A throttled GSI throttles base-table writes. A low-cardinality GSI key is the same bug in another place.",
            "בול. GSI שמקבל throttle עושה throttle לכתיבות של טבלת הבסיס. מפתח GSI עם cardinality נמוך הוא אותו באג במקום אחר."),
          c("Increase the GSI's provisioned WCU", "להעלות את ה-WCU של ה-GSI", "s3b", 0,
            "The GSI is consuming ~1,000 WCU — the single-partition ceiling. More GSI capacity won't help one hot key, same as before.",
            "ה-GSI צורך בערך 1,000 WCU — התקרה של partition בודד. עוד capacity ל-GSI לא יעזור למפתח חם אחד, בדיוק כמו קודם."),
          c("Ignore it — GSIs are async so they can't affect writes", "להתעלם — GSIs הם async אז הם לא יכולים להשפיע על כתיבות", "lose", -15,
            "Wrong: when a GSI can't keep up, DynamoDB throttles writes on the base table to protect it. Orders start failing again.",
            "לא נכון: כש-GSI לא עומד בקצב, DynamoDB עושה throttle לכתיבות בטבלת הבסיס כדי להגן עליו. ההזמנות מתחילות להיכשל שוב.")
        ]
      },
      s3b: {
        text: t("10:38. GSI capacity is at 20,000 WCU, consumption is still pinned at ~1,000 and base writes are still throttled.",
                "10:38. ה-capacity של ה-GSI על 20,000 WCU, הצריכה עדיין תקועה על בערך 1,000 והכתיבות לבסיס עדיין מקבלות throttle."),
        choices: [
          c("Shard the GSI partition key as well, and write the ops 'pending orders' view against 20 shards", "לעשות sharding גם ל-partition key של ה-GSI, ולכתוב את התצוגה של 'הזמנות ממתינות' ל-ops מול 20 shards", "s4", 5,
            "Yes — same pattern, same fix.",
            "כן — אותו דפוס, אותו פתרון."),
          c("Delete the GSI permanently in the middle of the peak", "למחוק את ה-GSI לצמיתות באמצע השיא", "s4", -5,
            "It stops the throttling, but the ops team just lost their fulfillment view during the busiest day. Works, at a real cost — and recreating a GSI on a big table takes hours.",
            "זה עוצר את ה-throttle, אבל צוות ה-ops איבד את תצוגת ה-fulfillment ביום הכי עמוס. עובד, במחיר אמיתי — ויצירה מחדש של GSI על טבלה גדולה לוקחת שעות.")
        ]
      },
      s4: {
        text: t("10:52. Throttling is gone, 5xx back under 0.1%. Orders are flowing at 9,000 writes/s. Time to make sure this never happens again.",
                "10:52. ה-throttle נעלם, ה-5xx חזר מתחת ל-0.1%. הזמנות זורמות ב-9,000 כתיבות בשנייה. הגיע הזמן לוודא שזה לא יקרה שוב."),
        data: `orders  WriteThrottleEvents  0
GSI by-status WriteThrottleEvents  0
Top partition key share (Contributor Insights): 5.3% (ORDERDAY#2026-11-27#14)`,
        choices: [
          c("Postmortem: key-design review for every table/GSI against peak traffic, CloudWatch alarm on throttle events + Contributor Insights always on, load test with Black Friday volume", "Postmortem: סקירת תכנון מפתחות לכל טבלה ו-GSI מול תעבורת שיא, CloudWatch alarm על throttle events ו-Contributor Insights תמיד פעיל, load test בנפח של Black Friday", "win", 15,
            "That's how an incident turns into a better system: fix the class of bug, add detection, and rehearse the peak.",
            "ככה תקלה הופכת למערכת טובה יותר: מתקנים את סוג הבאג, מוסיפים זיהוי, ומתרגלים את השיא."),
          c("Close the incident — it's fixed", "לסגור את התקלה — זה תוקן", "win", 0,
            "It's fixed today. Without a review, the next low-cardinality key will page someone else next year.",
            "זה תוקן היום. בלי סקירה, המפתח הבא עם cardinality נמוך יעיר מישהו אחר בשנה הבאה.")
        ]
      },
      win: {
        text: t("Incident resolved. You recognized the hot-partition signature (throttling far below table capacity), spread writes with write sharding, caught the low-cardinality GSI back-pressure, and turned it into lasting guardrails.",
                "התקלה נפתרה. זיהית את החתימה של hot partition (throttle הרבה מתחת ל-capacity של הטבלה), פיזרת את הכתיבות עם write sharding, תפסת את ה-back-pressure של GSI עם cardinality נמוך, והפכת את זה ל-guardrails קבועים."),
        end: "win"
      },
      lose: {
        text: t("Orders kept failing through the peak hour. Lesson: per-partition limits (1,000 WCU / 3,000 RCU) apply in both provisioned and on-demand modes, and to GSIs too. Throttling with spare table capacity means a hot key — fix the key design, not the capacity number.",
                "הזמנות המשיכו להיכשל לאורך שעת השיא. הלקח: המגבלות ל-partition (1,000 WCU / 3,000 RCU) חלות גם ב-provisioned וגם ב-on-demand, וגם על GSIs. Throttle כשיש capacity פנוי בטבלה אומר מפתח חם — מתקנים את תכנון המפתח, לא את מספר ה-capacity."),
        end: "lose"
      }
    },
    lessons: ["db-wide-column-kv", "db-sharding"]
  });
})();
