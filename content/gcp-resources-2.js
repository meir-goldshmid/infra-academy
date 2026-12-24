window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* =========================================================================
   Google Cloud resources, part 2: the databases.
   Spanner, Firestore, Bigtable. Limits and SLAs checked against the
   official docs in December 2026.
   ========================================================================= */
(function () {
const t = (en, he) => ({ en, he });

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-spanner",
  track: "gcp",
  order: 4,
  icon: "🌐",
  level: 3,
  minutes: 20,
  title: t("Spanner: Global SQL with External Consistency", "Spanner: SQL גלובלי עם external consistency"),
  tldr: t(
    "Spanner is a relational database that shards itself across splits and replicates each split with Paxos, so you get SQL, ACID transactions and external consistency at any size. You pick an instance config (regional 99.99%, dual- or multi-region 99.999%), buy compute in processing units (1 node = 1,000 PU), and the one design decision you cannot skip is a primary key that spreads writes: no auto-increment, use UUIDv4 or a bit-reversed sequence.",
    "Spanner הוא database רלציוני שמבצע sharding לעצמו ל-splits ומשכפל כל split עם Paxos, אז אתה מקבל SQL, טרנזקציות ACID ו-external consistency בכל גודל. בוחרים instance config (regional עם 99.99%, dual-region או multi-region עם 99.999%), קונים compute ב-processing units (node אחד = 1,000 PU), וההחלטה היחידה שאי אפשר לדלג עליה היא primary key שמפזר כתיבות: בלי auto-increment, רק UUIDv4 או bit-reversed sequence."
  ),
  analogy: t(
    "Spanner is a national bank with branches in several cities that all keep the same ledger. Every account lives in one drawer (a split), and each drawer has copies in several branches that vote before a change counts. The branches' clocks are GPS-synced and the bank knows exactly how wrong they can be, so it simply waits out that tiny doubt before stamping a deposit: anyone who looks afterwards, anywhere, sees it. The catch: if you number every new account 1, 2, 3, all new accounts land in the last drawer and one clerk does all the work.",
    "Spanner הוא בנק ארצי עם סניפים בכמה ערים שכולם מחזיקים את אותו ספר חשבונות. כל חשבון נמצא במגירה אחת (split), ולכל מגירה יש עותקים בכמה סניפים שמצביעים לפני ששינוי נחשב. השעונים בסניפים מסונכרנים ל-GPS והבנק יודע בדיוק בכמה הם יכולים לטעות, אז הוא פשוט מחכה את הספק הקטן הזה לפני שהוא מחתים הפקדה: כל מי שמסתכל אחרי זה, מכל מקום, רואה אותה. הקאץ': אם תמספר כל חשבון חדש 1, 2, 3, כל החשבונות החדשים נוחתים במגירה האחרונה ופקיד אחד עושה את כל העבודה."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בו"),
      body: t(
`<p>Spanner is Google's distributed SQL database: tables, schemas, joins, secondary indexes and ACID transactions, but sharded automatically into <strong>splits</strong> (contiguous key ranges) that move between servers as load and size change. Each split is a Paxos group with replicas in several zones or regions. <strong>staff-time-ordering</strong> covers how TrueTime and commit wait work; here is what they buy you in practice:</p>
<ul>
<li><strong>External consistency</strong> (strict serializability): if transaction T1 commits before T2 starts, T2's commit timestamp is larger and every reader sees T1 before T2, in every region. No "read your own write from a replica" bugs, no causal anomalies.</li>
<li><strong>Lock-free consistent snapshots</strong>: a read-only transaction reads at one timestamp across the whole database without blocking writers. Backups, exports and analytics read a true point in time.</li>
<li><strong>Horizontal scale with SQL</strong>: add processing units and splits spread out. No resharding project, no application-side shard map.</li>
</ul>
<p><strong>Use it when</strong> you need relational data and transactions that outgrow one primary (write throughput, storage in the tens of TB), or need RPO 0 and automatic failover across zones or regions: payments, ledgers, inventory, user accounts for a global app, gaming state.</p>
<p><strong>Don't use it when</strong> a single Cloud SQL or AlloyDB primary will do for years (cheaper, full Postgres extensions), when the workload is analytics (BigQuery), huge append-only time series (Bigtable), or a mobile app that wants offline sync (Firestore).</p>
<blockquote>💡 One line: pick Cloud SQL/AlloyDB instead when one writer is enough; pick Spanner when you need SQL plus horizontal write scale or regional failover with zero data loss.</blockquote>`,
`<p>Spanner הוא ה-SQL database המבוזר של Google: טבלאות, schemas, joins, secondary indexes וטרנזקציות ACID, אבל עם sharding אוטומטי ל-<strong>splits</strong> (טווחי מפתחות רציפים) שזזים בין שרתים לפי עומס וגודל. כל split הוא Paxos group עם replicas בכמה zones או regions. השיעור <strong>staff-time-ordering</strong> מסביר איך TrueTime ו-commit wait עובדים; כאן נראה מה הם נותנים לך בפועל:</p>
<ul>
<li><strong>External consistency</strong> (strict serializability): אם טרנזקציה T1 עשתה commit לפני ש-T2 התחילה, ה-commit timestamp של T2 גדול יותר וכל קורא רואה את T1 לפני T2, בכל region. אין באגים של "לא רואה את הכתיבה של עצמי ב-replica", אין אנומליות סיבתיות.</li>
<li><strong>Snapshots עקביים בלי locks</strong>: טרנזקציה read-only קוראת ב-timestamp אחד על כל ה-database בלי לחסום כותבים. גיבויים, exports ואנליטיקה קוראים נקודת זמן אמיתית.</li>
<li><strong>Scale אופקי עם SQL</strong>: מוסיפים processing units וה-splits מתפזרים. אין פרויקט resharding ואין shard map בקוד.</li>
</ul>
<p><strong>מתי כן:</strong> כשיש לך דאטה רלציוני וטרנזקציות שגדלו מעבר ל-primary אחד (write throughput, עשרות TB של storage), או כשאתה צריך RPO 0 ו-failover אוטומטי בין zones או regions. למשל תשלומים, ledgers, מלאי, חשבונות משתמשים של אפליקציה גלובלית ו-state של משחקים.</p>
<p><strong>מתי לא:</strong> כש-primary יחיד של Cloud SQL או AlloyDB יספיק לשנים (זול יותר, כל ה-extensions של Postgres), כשמדובר באנליטיקה (BigQuery), ב-time series ענק של append בלבד (Bigtable), או באפליקציית מובייל שצריכה סנכרון offline (Firestore).</p>
<blockquote>💡 בשורה אחת: אם writer אחד מספיק, תבחר Cloud SQL או AlloyDB; אם צריך SQL עם write scale אופקי או failover בין regions בלי לאבד דאטה, תבחר Spanner.</blockquote>`
      )
    },
    {
      h: t("The core model: configs, compute, editions, limits", "מודל הליבה: configs, compute, editions ו-limits"),
      body: t(
`<p><strong>Instance → databases → tables.</strong> The instance holds the config (where replicas live) and the compute; up to 100 databases share it.</p>
<table>
<tr><th>Instance config</th><th>Replicas</th><th>SLA (as of 2026)</th><th>Typical use</th></tr>
<tr><td>Regional (e.g. <code>regional-europe-west1</code>)</td><td>3 read-write replicas in 3 zones of one region</td><td>99.99%</td><td>Most apps; lowest write latency (a few ms)</td></tr>
<tr><td>Dual-region</td><td>Replicas in 2 regions of the same country</td><td>99.999%</td><td>Data residency plus regional failover</td></tr>
<tr><td>Multi-region (e.g. <code>nam6</code>, <code>eur5</code>, <code>nam-eur-asia1</code>)</td><td>Read-write replicas in 2 regions + a witness region, optional read-only replicas</td><td>99.999%</td><td>Survive a region loss with RPO 0; writes pay a cross-region quorum</td></tr>
</table>
<p><strong>Compute</strong>: 1 node = 1,000 processing units (PU). Below 1,000 you buy PU in steps of 100, above in steps of 1,000. Compute also caps storage: 1,024 GiB per 100 PU below one node, 10 TiB per node above. Keep high-priority CPU under <strong>65% for regional</strong> and <strong>45% per region for multi-region</strong>, so the survivors can absorb a zone or region loss.</p>
<p><strong>Editions</strong> (as of 2026):</p>
<table>
<tr><th>Edition</th><th>Configs</th><th>Adds</th></tr>
<tr><td>Standard</td><td>Regional only</td><td>GoogleSQL + PostgreSQL dialects, backups, 7-day PITR, open-source autoscaler</td></tr>
<tr><td>Enterprise</td><td>Regional + read-only replicas</td><td>Managed autoscaler, Spanner Graph, full-text and vector search, incremental backups, tiered storage, columnar engine</td></tr>
<tr><td>Enterprise Plus</td><td>Regional, dual-region, multi-region</td><td>Everything above + geo-partitioning; the only edition with the 99.999% configs</td></tr>
</table>
<p><strong>Limits worth memorizing</strong> (verify on the quotas page):</p>
<table>
<tr><th>Limit</th><th>Value</th></tr>
<tr><td>Mutations per commit (incl. index entries)</td><td>80,000</td></tr>
<tr><td>Commit size (incl. indexes, change streams)</td><td>100 MiB</td></tr>
<tr><td>Primary key / index key size</td><td>8 KiB</td></tr>
<tr><td>Cell size</td><td>10 MiB</td></tr>
<tr><td>Columns per table / secondary indexes per table</td><td>1,024 / 128</td></tr>
<tr><td>Interleaving depth</td><td>7 levels</td></tr>
<tr><td>PITR window (<code>version_retention_period</code>)</td><td>1 hour default, up to 7 days</td></tr>
<tr><td>Backup retention</td><td>up to 1 year</td></tr>
</table>
<p>The 80,000 counts <em>cells</em> touched, multiplied by indexes: updating 4 columns in 5,000 rows of a table with 3 indexes on those columns is far more than 5,000. Big backfills use <strong>Partitioned DML</strong> (runs per split, no global limit, not atomic as a whole).</p>`,
`<p><strong>Instance ← databases ← tables.</strong> ה-instance מחזיק את ה-config (איפה ה-replicas יושבים) ואת ה-compute; עד 100 databases חולקים אותו.</p>
<table>
<tr><th>Instance config</th><th>Replicas</th><th>SLA (נכון ל-2026)</th><th>שימוש טיפוסי</th></tr>
<tr><td>Regional (למשל <code>regional-europe-west1</code>)</td><td>3 replicas של read-write ב-3 zones של region אחד</td><td>99.99%</td><td>רוב האפליקציות; ה-write latency הכי נמוך (ms בודדות)</td></tr>
<tr><td>Dual-region</td><td>Replicas ב-2 regions באותה מדינה</td><td>99.999%</td><td>Data residency יחד עם failover בין regions</td></tr>
<tr><td>Multi-region (למשל <code>nam6</code>, <code>eur5</code>, <code>nam-eur-asia1</code>)</td><td>Replicas של read-write ב-2 regions ועוד witness region, ו-read-only replicas לפי בחירה</td><td>99.999%</td><td>שורד אובדן region עם RPO 0; כתיבות משלמות quorum בין regions</td></tr>
</table>
<p><strong>Compute</strong>: node אחד = 1,000 processing units (PU). מתחת ל-1,000 קונים PU בקפיצות של 100, ומעל זה בקפיצות של 1,000. ה-compute גם מגביל storage: 1,024 GiB לכל 100 PU מתחת ל-node, ו-10 TiB לכל node מעל. תשמור את ה-CPU של high-priority מתחת ל-<strong>65% ב-regional</strong> ומתחת ל-<strong>45% לכל region ב-multi-region</strong>, כדי שמה שנשאר יוכל לספוג נפילה של zone או region.</p>
<p><strong>Editions</strong> (נכון ל-2026):</p>
<table>
<tr><th>Edition</th><th>Configs</th><th>מה מוסיף</th></tr>
<tr><td>Standard</td><td>Regional בלבד</td><td>הדיאלקטים GoogleSQL ו-PostgreSQL, גיבויים, PITR של 7 ימים, autoscaler בקוד פתוח</td></tr>
<tr><td>Enterprise</td><td>Regional ועוד read-only replicas</td><td>Managed autoscaler, Spanner Graph, חיפוש full-text ו-vector, incremental backups, tiered storage, columnar engine</td></tr>
<tr><td>Enterprise Plus</td><td>Regional, dual-region, multi-region</td><td>כל מה שלמעלה ועוד geo-partitioning; ה-edition היחיד עם ה-configs של 99.999%</td></tr>
</table>
<p><strong>Limits ששווה לזכור</strong> (תאמת בעמוד ה-quotas):</p>
<table>
<tr><th>Limit</th><th>ערך</th></tr>
<tr><td>Mutations ל-commit (כולל רשומות index)</td><td>80,000</td></tr>
<tr><td>גודל commit (כולל indexes ו-change streams)</td><td>100 MiB</td></tr>
<tr><td>גודל primary key או index key</td><td>8 KiB</td></tr>
<tr><td>גודל cell</td><td>10 MiB</td></tr>
<tr><td>עמודות לטבלה / secondary indexes לטבלה</td><td>1,024 / 128</td></tr>
<tr><td>עומק interleaving</td><td>7 רמות</td></tr>
<tr><td>חלון PITR (<code>version_retention_period</code>)</td><td>ברירת מחדל שעה, עד 7 ימים</td></tr>
<tr><td>Retention של backup</td><td>עד שנה</td></tr>
</table>
<p>ה-80,000 סופר <em>cells</em> שנגעת בהם, כפול ה-indexes: עדכון של 4 עמודות ב-5,000 שורות בטבלה עם 3 indexes על העמודות האלה הוא הרבה יותר מ-5,000. Backfills גדולים עושים עם <strong>Partitioned DML</strong> (רץ לכל split בנפרד, בלי limit גלובלי, ולא אטומי כמכלול).</p>`
      )
    },
    {
      h: t("Schema design, reads and transactions", "Schema design, קריאות וטרנזקציות"),
      body: t(
`<p><strong>The primary key is your sharding key.</strong> Rows are stored sorted by key and split into ranges. A monotonically increasing key (auto-increment, a timestamp, a Snowflake-style id that starts with time) sends every insert to the last split: one server at 100% while the rest idle. Use:</p>
<ul>
<li><strong>UUIDv4</strong> (<code>GENERATE_UUID()</code>) as a <code>STRING(36)</code>; not UUIDv7, which is time-ordered on purpose.</li>
<li><strong>Bit-reversed sequences</strong> when you need <code>INT64</code> ids: the sequence counts up but the stored value has its bits reversed, so neighbors land far apart.</li>
<li>A <strong>natural high-cardinality prefix</strong> (<code>CustomerId</code>) when you always access by it.</li>
</ul>
<p>The same rule applies to <strong>indexes</strong>: an index is a table keyed by its columns, so an index on <code>CreatedAt</code> alone is a hotspot. Prefix it (<code>CustomerId, CreatedAt</code>) or add a shard column.</p>
<pre>CREATE SEQUENCE OrderSeq OPTIONS (sequence_kind = 'bit_reversed_positive');

CREATE TABLE Customers (
  CustomerId STRING(36) NOT NULL DEFAULT (GENERATE_UUID()),
  Email      STRING(320) NOT NULL,
  CreatedAt  TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp = true),
) PRIMARY KEY (CustomerId);

CREATE TABLE Orders (
  CustomerId STRING(36) NOT NULL,
  OrderId    INT64 NOT NULL DEFAULT (GET_NEXT_SEQUENCE_VALUE(SEQUENCE OrderSeq)),
  Status     STRING(20) NOT NULL,
  Total      NUMERIC,
) PRIMARY KEY (CustomerId, OrderId),
  INTERLEAVE IN PARENT Customers ON DELETE CASCADE;

CREATE UNIQUE INDEX CustomersByEmail ON Customers(Email);
CREATE INDEX OrdersByStatus ON Orders(CustomerId, Status) STORING (Total),
  INTERLEAVE IN Customers;

CREATE CHANGE STREAM OrdersStream FOR Orders OPTIONS (retention_period = '7d');</pre>
<p><strong>Interleaving</strong> stores a customer's orders physically next to the customer row, so "customer + all orders" is one local read and a transaction on one customer touches one split. Only interleave when the child is almost always accessed through the parent.</p>
<p><strong>Dialects</strong>: GoogleSQL or PostgreSQL, chosen per database at creation and fixed. The PostgreSQL dialect speaks Postgres syntax and works with PGAdapter for drivers, but it is not Postgres: no extensions, no triggers, Spanner's own locking.</p>
<p><strong>Four ways to read</strong>:</p>
<table>
<tr><th>Mode</th><th>What you get</th><th>Use for</th></tr>
<tr><td>Read-write transaction</td><td>Locks, serializable, may abort and retry</td><td>Read-then-write logic; keep it short</td></tr>
<tr><td>Read-only transaction / strong read</td><td>Latest data, no locks; may wait for the leader</td><td>Reads that must see the last commit</td></tr>
<tr><td>Stale read (exact or bounded staleness, e.g. 15 s)</td><td>Served by the nearest replica, no leader round trip</td><td>Dashboards, feeds, global reads in multi-region</td></tr>
<tr><td>Data Boost</td><td>Separate serverless compute for big scans</td><td>Analytics and exports without hurting OLTP</td></tr>
</table>
<p><strong>Change streams</strong> record every insert, update and delete (retention 1 to 30 days, default 7) and are read through the Dataflow connector or the Debezium-based Kafka connector: the standard way to feed BigQuery, caches or events without dual writes.</p>`,
`<p><strong>ה-primary key הוא ה-sharding key שלך.</strong> השורות נשמרות ממוינות לפי מפתח ומחולקות לטווחים. מפתח שעולה מונוטונית (auto-increment, timestamp, או id בסגנון Snowflake שמתחיל בזמן) שולח כל insert ל-split האחרון: שרת אחד ב-100% וכל השאר בטלים. תשתמש ב:</p>
<ul>
<li><strong>UUIDv4</strong> (<code>GENERATE_UUID()</code>) בתור <code>STRING(36)</code>. לא UUIDv7, שהוא ממוין לפי זמן בכוונה.</li>
<li><strong>Bit-reversed sequences</strong> כשצריך ids מסוג <code>INT64</code>: ה-sequence עולה, אבל הערך שנשמר הוא עם ביטים הפוכים, אז ערכים שכנים נוחתים רחוק זה מזה.</li>
<li><strong>Prefix טבעי עם cardinality גבוה</strong> (<code>CustomerId</code>) כשתמיד ניגשים דרכו.</li>
</ul>
<p>אותו כלל חל על <strong>indexes</strong>: index הוא טבלה שהמפתח שלה הוא העמודות שלו, אז index על <code>CreatedAt</code> לבד הוא hotspot. תוסיף לו prefix (<code>CustomerId, CreatedAt</code>) או עמודת shard.</p>
<pre>CREATE SEQUENCE OrderSeq OPTIONS (sequence_kind = 'bit_reversed_positive');

CREATE TABLE Customers (
  CustomerId STRING(36) NOT NULL DEFAULT (GENERATE_UUID()),
  Email      STRING(320) NOT NULL,
  CreatedAt  TIMESTAMP NOT NULL OPTIONS (allow_commit_timestamp = true),
) PRIMARY KEY (CustomerId);

CREATE TABLE Orders (
  CustomerId STRING(36) NOT NULL,
  OrderId    INT64 NOT NULL DEFAULT (GET_NEXT_SEQUENCE_VALUE(SEQUENCE OrderSeq)),
  Status     STRING(20) NOT NULL,
  Total      NUMERIC,
) PRIMARY KEY (CustomerId, OrderId),
  INTERLEAVE IN PARENT Customers ON DELETE CASCADE;

CREATE UNIQUE INDEX CustomersByEmail ON Customers(Email);
CREATE INDEX OrdersByStatus ON Orders(CustomerId, Status) STORING (Total),
  INTERLEAVE IN Customers;

CREATE CHANGE STREAM OrdersStream FOR Orders OPTIONS (retention_period = '7d');</pre>
<p><strong>Interleaving</strong> שומר את ההזמנות של לקוח פיזית ליד השורה של הלקוח, אז "לקוח וכל ההזמנות שלו" זו קריאה מקומית אחת, וטרנזקציה על לקוח אחד נוגעת ב-split אחד. תעשה interleave רק כשניגשים לטבלת הילד כמעט תמיד דרך ההורה.</p>
<p><strong>דיאלקטים</strong>: GoogleSQL או PostgreSQL, נבחר לכל database ביצירה ולא משתנה. הדיאלקט של PostgreSQL מדבר בתחביר של Postgres ועובד עם PGAdapter ל-drivers, אבל הוא לא Postgres: אין extensions, אין triggers, וה-locking הוא של Spanner.</p>
<p><strong>ארבע דרכים לקרוא</strong>:</p>
<table>
<tr><th>מצב</th><th>מה מקבלים</th><th>למה זה טוב</th></tr>
<tr><td>טרנזקציית read-write</td><td>Locks, serializable, יכולה לקבל abort ו-retry</td><td>לוגיקה של קריאה ואז כתיבה; תשמור אותה קצרה</td></tr>
<tr><td>טרנזקציית read-only או strong read</td><td>הדאטה האחרון, בלי locks; לפעמים מחכה ל-leader</td><td>קריאות שחייבות לראות את ה-commit האחרון</td></tr>
<tr><td>Stale read (exact או bounded staleness, למשל 15 שניות)</td><td>מוגש מה-replica הקרוב, בלי סיבוב ל-leader</td><td>Dashboards, פידים, קריאות גלובליות ב-multi-region</td></tr>
<tr><td>Data Boost</td><td>Compute נפרד ו-serverless לסריקות גדולות</td><td>אנליטיקה ו-exports בלי לפגוע ב-OLTP</td></tr>
</table>
<p><strong>Change streams</strong> רושמים כל insert, update ו-delete (retention של 1 עד 30 ימים, ברירת מחדל 7) ונקראים דרך ה-connector של Dataflow או ה-connector של Kafka שמבוסס על Debezium. זו הדרך הסטנדרטית להזין BigQuery, caches או events בלי dual writes.</p>`
      )
    },
    {
      h: t("Hands-on: create and use it", "Hands-on: ליצור ולהשתמש"),
      body: t(
`<p><strong>gcloud</strong>: a small regional instance, a database from a DDL file, a query, a backup.</p>
<pre>gcloud spanner instances create shop-prod \\
  --config=regional-europe-west1 --description="Shop prod" \\
  --edition=STANDARD --processing-units=300

gcloud spanner databases create shop --instance=shop-prod --ddl-file=schema.sql

gcloud spanner databases execute-sql shop --instance=shop-prod \\
  --sql="SELECT Status, COUNT(*) AS n FROM Orders GROUP BY Status"

gcloud spanner databases ddl update shop --instance=shop-prod \\
  --ddl="ALTER DATABASE shop SET OPTIONS (version_retention_period = '7d')"

gcloud spanner backups create shop-2026-12-13 --instance=shop-prod \\
  --database=shop --retention-period=30d</pre>
<p><strong>Terraform</strong>: Enterprise edition with the managed autoscaler.</p>
<pre>resource "google_spanner_instance" "shop" {
  name         = "shop-prod"
  config       = "regional-europe-west1"
  display_name = "Shop prod"
  edition      = "ENTERPRISE"
  autoscaling_config {
    autoscaling_limits {
      min_processing_units = 1000
      max_processing_units = 5000
    }
    autoscaling_targets {
      high_priority_cpu_utilization_percent = 65
      storage_utilization_percent           = 90
    }
  }
}

resource "google_spanner_database" "shop" {
  instance                 = google_spanner_instance.shop.name
  name                     = "shop"
  version_retention_period = "7d"
  deletion_protection      = true
  ddl = [
    "CREATE TABLE Customers (CustomerId STRING(36) NOT NULL DEFAULT (GENERATE_UUID()), Email STRING(320) NOT NULL) PRIMARY KEY (CustomerId)",
  ]
}</pre>
<p><strong>Python</strong>: a read-write transaction (the client retries it on <code>ABORTED</code>, so keep side effects out of it) and a 15-second stale read.</p>
<pre>from datetime import timedelta
from google.cloud import spanner

db = spanner.Client().instance("shop-prod").database("shop")

def pay(txn, customer_id, amount):
    row = txn.execute_sql(
        "SELECT Balance FROM Wallets WHERE CustomerId = @c",
        params={"c": customer_id},
        param_types={"c": spanner.param_types.STRING}).one()
    if row[0] &lt; amount:
        raise ValueError("insufficient funds")
    txn.execute_update(
        "UPDATE Wallets SET Balance = Balance - @a WHERE CustomerId = @c",
        params={"a": amount, "c": customer_id},
        param_types={"a": spanner.param_types.NUMERIC, "c": spanner.param_types.STRING})

db.run_in_transaction(pay, "6f1c...", 40)

with db.snapshot(exact_staleness=timedelta(seconds=15)) as snap:
    top = list(snap.execute_sql("SELECT CustomerId, Total FROM Orders ORDER BY Total DESC LIMIT 10"))</pre>`,
`<p><strong>gcloud</strong>: instance רגיונלי קטן, database מקובץ DDL, שאילתה וגיבוי.</p>
<pre>gcloud spanner instances create shop-prod \\
  --config=regional-europe-west1 --description="Shop prod" \\
  --edition=STANDARD --processing-units=300

gcloud spanner databases create shop --instance=shop-prod --ddl-file=schema.sql

gcloud spanner databases execute-sql shop --instance=shop-prod \\
  --sql="SELECT Status, COUNT(*) AS n FROM Orders GROUP BY Status"

gcloud spanner databases ddl update shop --instance=shop-prod \\
  --ddl="ALTER DATABASE shop SET OPTIONS (version_retention_period = '7d')"

gcloud spanner backups create shop-2026-12-13 --instance=shop-prod \\
  --database=shop --retention-period=30d</pre>
<p><strong>Terraform</strong>: edition של Enterprise עם ה-managed autoscaler.</p>
<pre>resource "google_spanner_instance" "shop" {
  name         = "shop-prod"
  config       = "regional-europe-west1"
  display_name = "Shop prod"
  edition      = "ENTERPRISE"
  autoscaling_config {
    autoscaling_limits {
      min_processing_units = 1000
      max_processing_units = 5000
    }
    autoscaling_targets {
      high_priority_cpu_utilization_percent = 65
      storage_utilization_percent           = 90
    }
  }
}

resource "google_spanner_database" "shop" {
  instance                 = google_spanner_instance.shop.name
  name                     = "shop"
  version_retention_period = "7d"
  deletion_protection      = true
  ddl = [
    "CREATE TABLE Customers (CustomerId STRING(36) NOT NULL DEFAULT (GENERATE_UUID()), Email STRING(320) NOT NULL) PRIMARY KEY (CustomerId)",
  ]
}</pre>
<p><strong>Python</strong>: טרנזקציית read-write (ה-client עושה לה retry כשהיא מקבלת <code>ABORTED</code>, אז אל תשים בתוכה side effects) וקריאת stale של 15 שניות.</p>
<pre>from datetime import timedelta
from google.cloud import spanner

db = spanner.Client().instance("shop-prod").database("shop")

def pay(txn, customer_id, amount):
    row = txn.execute_sql(
        "SELECT Balance FROM Wallets WHERE CustomerId = @c",
        params={"c": customer_id},
        param_types={"c": spanner.param_types.STRING}).one()
    if row[0] &lt; amount:
        raise ValueError("insufficient funds")
    txn.execute_update(
        "UPDATE Wallets SET Balance = Balance - @a WHERE CustomerId = @c",
        params={"a": amount, "c": customer_id},
        param_types={"a": spanner.param_types.NUMERIC, "c": spanner.param_types.STRING})

db.run_in_transaction(pay, "6f1c...", 40)

with db.snapshot(exact_staleness=timedelta(seconds=15)) as snap:
    top = list(snap.execute_sql("SELECT CustomerId, Total FROM Orders ORDER BY Total DESC LIMIT 10"))</pre>`
      )
    },
    {
      h: t("Security, reliability and cost", "אבטחה, אמינות ועלות"),
      body: t(
`<p><strong>Identity</strong>: there are no database passwords. Apps authenticate with a service account (Workload Identity on GKE, the attached service account on Cloud Run) and IAM roles: <code>roles/spanner.databaseUser</code> for read-write, <code>databaseReader</code> for read-only, granted on the <em>database</em>, not the project. <strong>Fine-grained access control</strong> adds database roles with table- and column-level <code>GRANT</code>s for when one database serves several teams.</p>
<p><strong>Network and encryption</strong>: Spanner is a Google API (<code>spanner.googleapis.com</code>), not an IP in your VPC. Reach it privately with Private Google Access or a Private Service Connect endpoint for Google APIs, and wrap the project in a <strong>VPC Service Controls</strong> perimeter so stolen credentials can't export data from outside. Data is encrypted by default; CMEK (Cloud KMS key per database, one per region in multi-region) is for compliance. Turn on Data Access audit logs for sensitive databases.</p>
<p><strong>Scaling</strong>: splits move automatically; you add compute. The <strong>managed autoscaler</strong> (Enterprise and up) scales PU between a min and max on high-priority CPU and storage targets. On Standard, run the open-source autoscaler. Scaling up is fast; plan it before launches anyway, because a hot key won't be fixed by more nodes.</p>
<p><strong>Data protection</strong>: zone and region failover is built into the config (RPO 0, no failover command). Against <em>your</em> mistakes: PITR up to 7 days (read or export the database as of a past timestamp), backups up to 1 year, scheduled backups, and copy a backup to another region for DR. Restoring creates a new database.</p>
<p><strong>Cost levers</strong>: compute (PU-hours, priced by edition and config) is usually most of the bill, then storage (GB-month), backups and cross-region egress. Committed use discounts: 20% for 1 year, 40% for 3 years. Classic surprises:</p>
<ul>
<li>A dev instance left at 1 node 24/7 when 100 PU would do.</li>
<li>Choosing multi-region "for safety": several times the compute of regional, plus higher write latency.</li>
<li>Sizing for the peak because nobody turned on autoscaling.</li>
<li>Every secondary index and change stream adds storage and write work.</li>
</ul>
<p><strong>Alert on</strong>: high-priority CPU (above 65% regional or 45% per region multi-region), storage utilization against the compute limit, p99 latency per API method, lock wait time and aborted transactions, and failed backups. Use the Key Visualizer and the lock/transaction statistics tables to find hot keys.</p>`,
`<p><strong>Identity</strong>: אין סיסמאות ל-database. אפליקציות מזדהות עם service account (Workload Identity ב-GKE, ה-service account המחובר ב-Cloud Run) ועם תפקידי IAM: <code>roles/spanner.databaseUser</code> ל-read-write ו-<code>databaseReader</code> לקריאה בלבד, שניתנים על ה-<em>database</em> ולא על ה-project. <strong>Fine-grained access control</strong> מוסיף database roles עם <code>GRANT</code> ברמת טבלה ועמודה, למקרה ש-database אחד משרת כמה צוותים.</p>
<p><strong>רשת והצפנה</strong>: Spanner הוא API של Google (<code>spanner.googleapis.com</code>), לא כתובת IP ב-VPC שלך. מגיעים אליו באופן פרטי עם Private Google Access או עם endpoint של Private Service Connect ל-Google APIs, ועוטפים את ה-project ב-perimeter של <strong>VPC Service Controls</strong> כדי ש-credentials גנובים לא יוכלו להוציא דאטה מבחוץ. הדאטה מוצפן כברירת מחדל; CMEK (מפתח Cloud KMS לכל database, אחד לכל region ב-multi-region) מיועד ל-compliance. תדליק Data Access audit logs ל-databases רגישים.</p>
<p><strong>Scaling</strong>: ה-splits זזים לבד; אתה רק מוסיף compute. ה-<strong>managed autoscaler</strong> (מ-Enterprise ומעלה) מגדיל ומקטין PU בין מינימום למקסימום לפי יעדי CPU של high-priority ו-storage. ב-Standard מריצים את ה-autoscaler בקוד פתוח. הגדלה מהירה, אבל תתכנן אותה לפני השקות בכל מקרה, כי hot key לא נפתר עם עוד nodes.</p>
<p><strong>הגנה על דאטה</strong>: failover של zone ו-region מובנה ב-config (RPO 0, בלי פקודת failover). נגד הטעויות <em>שלך</em>: PITR עד 7 ימים (קריאה או export של ה-database כפי שהיה ב-timestamp בעבר), גיבויים עד שנה, scheduled backups, והעתקת backup ל-region אחר ל-DR. שחזור יוצר database חדש.</p>
<p><strong>מנופי עלות</strong>: ה-compute (שעות PU, לפי edition ו-config) הוא בדרך כלל רוב החשבון, אחריו storage (GB לחודש), גיבויים ו-egress בין regions. Committed use discounts: 20% לשנה, 40% לשלוש שנים. הפתעות קלאסיות:</p>
<ul>
<li>Instance של dev שנשאר על node שלם 24/7 כשמספיק 100 PU.</li>
<li>לבחור multi-region "ליתר ביטחון": כמה פעמים ה-compute של regional, ועוד write latency גבוה יותר.</li>
<li>להקצות לפי השיא כי אף אחד לא הדליק autoscaling.</li>
<li>כל secondary index וכל change stream מוסיפים storage ועבודת כתיבה.</li>
</ul>
<p><strong>Alerts על</strong>: CPU של high-priority (מעל 65% ב-regional או 45% לכל region ב-multi-region), ניצול storage ביחס ל-limit של ה-compute, p99 latency לכל API method, זמן המתנה ל-locks וטרנזקציות שקיבלו abort, וגיבויים שנכשלו. כדי למצוא hot keys משתמשים ב-Key Visualizer ובטבלאות הסטטיסטיקה של locks וטרנזקציות.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים האחרים"),
      body: t(
`<table>
<tr><th>Cloud</th><th>Closest service</th><th>Key difference from Spanner</th></tr>
<tr><td>AWS</td><td>Aurora DSQL</td><td>Serverless distributed SQL, PostgreSQL-compatible, active-active multi-region; optimistic concurrency (conflicts fail at commit) and a Postgres feature subset. Aurora (non-DSQL) has one writer.</td></tr>
<tr><td>Azure</td><td>No direct match: Cosmos DB (strong consistency option) or Azure SQL Hyperscale</td><td>Cosmos DB is NoSQL with per-partition transactions; Hyperscale is SQL Server with one writer.</td></tr>
<tr><td>Self-managed / multi-cloud</td><td>CockroachDB, YugabyteDB, TiDB</td><td>Same idea (ranges + Raft) on hybrid logical clocks instead of TrueTime, so they bound clock skew with a max offset rather than commit wait.</td></tr>
</table>
<p><strong>Migrating from MySQL or Postgres</strong>: use Spanner Migration Tool for schema and data, plus Datastream for change data capture during cut-over. Expect work in three places: replace auto-increment keys (bit-reversed sequences or UUIDs), rewrite stored procedures and triggers (not supported) into application code, and split large batch updates to fit the 80,000-mutation limit or move them to Partitioned DML. Pick the PostgreSQL dialect if your team and drivers are Postgres-native.</p>`,
`<table>
<tr><th>ענן</th><th>השירות הכי קרוב</th><th>ההבדל המרכזי מ-Spanner</th></tr>
<tr><td>AWS</td><td>Aurora DSQL</td><td>SQL מבוזר ו-serverless, תואם PostgreSQL, active-active בין regions; optimistic concurrency (התנגשויות נכשלות ב-commit) ותת-קבוצה של יכולות Postgres. ב-Aurora הרגיל יש writer אחד.</td></tr>
<tr><td>Azure</td><td>אין מקביל ישיר: Cosmos DB (עם strong consistency) או Azure SQL Hyperscale</td><td>Cosmos DB הוא NoSQL עם טרנזקציות בתוך partition; Hyperscale הוא SQL Server עם writer אחד.</td></tr>
<tr><td>Self-managed או multi-cloud</td><td>CockroachDB, YugabyteDB, TiDB</td><td>אותו רעיון (ranges ועוד Raft) עם hybrid logical clocks במקום TrueTime, אז הם מגבילים clock skew עם max offset במקום commit wait.</td></tr>
</table>
<p><strong>מיגרציה מ-MySQL או Postgres</strong>: משתמשים ב-Spanner Migration Tool ל-schema ולדאטה, וב-Datastream ל-change data capture בזמן המעבר. צפויה עבודה בשלושה מקומות: להחליף מפתחות auto-increment (bit-reversed sequences או UUIDs), לשכתב stored procedures ו-triggers (לא נתמכים) לקוד האפליקציה, ולפצל עדכוני batch גדולים כדי שיעמדו ב-limit של 80,000 mutations או להעביר אותם ל-Partitioned DML. אם הצוות וה-drivers שלך חיים ב-Postgres, תבחר בדיאלקט PostgreSQL.</p>`
      )
    }
  ],
  diagram:
` Instance shop-prod (config regional-europe-west1, 3,000 PU)
   Database shop (GoogleSQL)
     Customers (CustomerId)                  rows sorted by key, cut into splits
       Orders (CustomerId, OrderId)          interleaved: stored next to parent
         OrderItems (CustomerId, OrderId, ItemId)

   split A: keys 00..3f   -> Paxos group: zone b (leader), zone c, zone d
   split B: keys 40..7f   -> Paxos group: zone c (leader), zone b, zone d
   split C: keys 80..ff   -> ...

 write:  client -> split leader -> quorum of replicas -> commit wait (TrueTime eps) -> ack
 stale read (15 s): client -> nearest replica, no leader round trip

 auto-increment key:  1,2,3,4... -> all inserts hit the LAST split  (hotspot)
 UUIDv4 / bit-reversed: inserts spread across all splits`,
  handsOn: [
    { cmd: "gcloud spanner instance-configs list", what: t("List regional, dual-region and multi-region configs and note which regions hold read-write, read-only and witness replicas.", "מציג את ה-configs של regional, dual-region ו-multi-region; תשים לב איזה regions מחזיקים replicas של read-write, read-only ו-witness.") },
    { cmd: "gcloud spanner instances create sandbox --config=regional-us-central1 --description=sandbox --processing-units=100", what: t("Create the smallest instance (100 PU) for experiments, then delete it when done.", "יוצר את ה-instance הכי קטן (100 PU) לניסויים, ומוחקים אותו בסוף.") },
    { cmd: "gcloud spanner databases execute-sql shop --instance=shop-prod --sql=\"SELECT * FROM SPANNER_SYS.LOCK_STATS_TOP_MINUTE ORDER BY LOCK_WAIT_SECONDS DESC LIMIT 5\"", what: t("Find the row ranges with the most lock contention in the last minutes.", "מוצא את טווחי השורות עם הכי הרבה התנגשויות על locks בדקות האחרונות.") },
    { cmd: "gcloud spanner databases execute-sql shop --instance=shop-prod --sql=\"SELECT * FROM Orders\" --query-mode=PLAN", what: t("Show the query plan: look for a full table scan where you expected an index lookup.", "מציג את ה-query plan: תחפש full table scan במקום שציפית ל-index lookup.") },
    { cmd: "gcloud spanner databases ddl describe shop --instance=shop-prod", what: t("Dump the current schema, including sequences, interleaving and change streams.", "מוציא את ה-schema הנוכחי, כולל sequences, interleaving ו-change streams.") }
  ],
  mnemonic: t(
    "\"Splits by key, Paxos per split, TrueTime per commit.\" Keys: random, never rising. 1 node = 1,000 PU. 80K mutations. Regional 4 nines, multi 5 nines.",
    "\"Splits לפי מפתח, Paxos לכל split, TrueTime לכל commit.\" מפתחות: אקראיים, אף פעם לא עולים. node אחד = 1,000 PU. 80K mutations. Regional ארבע תשיעיות, multi חמש."
  ),
  pitfalls: [
    t("Porting an auto-increment or timestamp-first primary key from MySQL: every insert hits the last split and adding nodes doesn't help. Use UUIDv4 or a bit-reversed sequence.", "להעביר primary key של auto-increment או כזה שמתחיל ב-timestamp מ-MySQL: כל insert פוגע ב-split האחרון ותוספת nodes לא עוזרת. תשתמש ב-UUIDv4 או ב-bit-reversed sequence."),
    t("Putting HTTP calls or other side effects inside a read-write transaction function: the client retries it on ABORTED, so the side effect runs twice.", "לשים קריאות HTTP או side effects אחרים בתוך פונקציית טרנזקציה של read-write: ה-client מריץ אותה שוב כשמתקבל ABORTED, אז ה-side effect רץ פעמיים."),
    t("One giant UPDATE over millions of rows fails on the 80,000-mutation limit (indexes count too). Use Partitioned DML or batches.", "UPDATE ענק אחד על מיליוני שורות נכשל על ה-limit של 80,000 mutations (גם indexes נספרים). תשתמש ב-Partitioned DML או ב-batches."),
    t("Running a multi-region config at 70% CPU: when a region fails the survivors can't absorb the load. Keep it under 45% per region.", "להריץ config של multi-region ב-70% CPU: כש-region נופל, מה שנשאר לא יכול לספוג את העומס. תשמור מתחת ל-45% לכל region.")
  ],
  interview: [
    { q: t("You migrate an orders table with BIGINT AUTO_INCREMENT ids to Spanner and inserts top out at a few thousand per second no matter how many nodes you add. Why, and what do you change?", "אתה מעביר טבלת orders עם ids מסוג BIGINT AUTO_INCREMENT ל-Spanner, וה-inserts נתקעים על כמה אלפים בשנייה לא משנה כמה nodes תוסיף. למה, ומה תשנה?"),
      a: t("Spanner stores rows sorted by primary key and shards by key range, so monotonically increasing ids all land in the last split, served by one leader. More nodes add splits elsewhere but the hot range stays on one server. Fix: a bit-reversed sequence if you need INT64 ids (counts up, stored bit-reversed so neighbors scatter), or UUIDv4 strings, or prefix with a high-cardinality key like CustomerId. Check indexes too: an index on created_at alone is the same hotspot. Confirm with Key Visualizer.", "Spanner שומר שורות ממוינות לפי primary key ועושה sharding לפי טווח מפתחות, אז ids שעולים מונוטונית נוחתים כולם ב-split האחרון, שמשורת ע״י leader אחד. עוד nodes מוסיפים splits במקום אחר, אבל הטווח החם נשאר על שרת אחד. התיקון: bit-reversed sequence אם צריך ids מסוג INT64 (עולה, אבל נשמר עם ביטים הפוכים אז שכנים מתפזרים), או מחרוזות UUIDv4, או prefix עם מפתח בעל cardinality גבוה כמו CustomerId. תבדוק גם את ה-indexes: index על created_at לבד הוא אותו hotspot. מאמתים עם Key Visualizer.") },
    { q: t("Regional or multi-region Spanner for a payments service whose users are all in Europe?", "Spanner רגיונלי או multi-region לשירות תשלומים שכל המשתמשים שלו באירופה?"),
      a: t("Start from the requirement: regional (3 zones, 99.99%) survives a zone loss with RPO 0 and gives the lowest write latency. Multi-region (e.g. eur5, 99.999%, Enterprise Plus) survives a whole region and keeps RPO 0, but every write pays a cross-region quorum (tens of ms more) and compute costs several times more. If the business needs to keep taking payments through a regional outage, go multi-region with the leader region next to the app, keep CPU under 45% per region and use stale reads for read-heavy paths. Otherwise regional plus cross-region backup copies is the common answer.", "מתחילים מהדרישה: regional (3 zones, 99.99%) שורד אובדן zone עם RPO 0 ונותן את ה-write latency הכי נמוך. Multi-region (למשל eur5, 99.999%, Enterprise Plus) שורד אובדן של region שלם ושומר RPO 0, אבל כל כתיבה משלמת quorum בין regions (עוד עשרות ms) וה-compute עולה כמה פעמים יותר. אם העסק חייב להמשיך לקבל תשלומים בזמן נפילה של region, הולכים על multi-region עם ה-leader region ליד האפליקציה, שומרים CPU מתחת ל-45% לכל region ומשתמשים ב-stale reads בנתיבים עתירי קריאה. אחרת, regional עם העתקת backups ל-region אחר היא התשובה הנפוצה.") },
    { q: t("What does external consistency give an application developer that eventual consistency doesn't?", "מה external consistency נותן למפתח אפליקציה ש-eventual consistency לא נותן?"),
      a: t("If one transaction commits before another starts, every reader anywhere sees them in that order. So after a user's write is acknowledged, any later read in any region (a strong read) sees it; a read-only transaction gets a consistent snapshot across all tables without locks; and you can't observe effects before causes (e.g. a payment without its order). With eventual consistency you code around stale replicas yourself: sticky sessions, version checks, retries.", "אם טרנזקציה אחת עשתה commit לפני שאחרת התחילה, כל קורא בכל מקום רואה אותן בסדר הזה. אז אחרי שכתיבה של משתמש קיבלה ack, כל קריאה מאוחרת יותר בכל region (strong read) רואה אותה; טרנזקציית read-only מקבלת snapshot עקבי על כל הטבלאות בלי locks; ואי אפשר לראות תוצאה לפני הסיבה שלה (למשל תשלום בלי ההזמנה שלו). עם eventual consistency אתה עוקף replicas מיושנים בעצמך: sticky sessions, בדיקות גרסה, retries.") }
  ],
  quiz: [
    { q: t("How many processing units is one Spanner node, and what is the step size below one node?", "כמה processing units יש ב-node אחד של Spanner, ומה גודל הקפיצה מתחת ל-node?"),
      options: [t("100 PU; steps of 10", "100 PU; קפיצות של 10"), t("500 PU; steps of 50", "500 PU; קפיצות של 50"), t("1,000 PU; steps of 100", "1,000 PU; קפיצות של 100"), t("10,000 PU; steps of 1,000", "10,000 PU; קפיצות של 1,000")],
      answer: 2,
      explain: t("1 node = 1,000 PU. Below that you buy 100, 200, ... 900 PU; above it, multiples of 1,000. Storage scales with it: 1,024 GiB per 100 PU, 10 TiB per node.", "node אחד = 1,000 PU. מתחת לזה קונים 100, 200 עד 900 PU; מעל זה, כפולות של 1,000. ה-storage גדל יחד איתו: 1,024 GiB לכל 100 PU, ו-10 TiB לכל node.") },
    { q: t("Which primary key causes a write hotspot in Spanner?", "איזה primary key גורם ל-hotspot של כתיבות ב-Spanner?"),
      options: [t("An INT64 from an auto-increment counter", "INT64 שמגיע מ-counter של auto-increment"), t("A UUIDv4 string", "מחרוזת UUIDv4"), t("An INT64 from a bit-reversed sequence", "INT64 שמגיע מ-bit-reversed sequence"), t("(CustomerId, OrderId) where CustomerId is a UUID", "(CustomerId, OrderId) כש-CustomerId הוא UUID")],
      answer: 0,
      explain: t("Rows are sorted by key, so increasing values all go to the last split. Random UUIDs, bit-reversed sequences and high-cardinality prefixes spread inserts.", "השורות ממוינות לפי מפתח, אז ערכים עולים הולכים כולם ל-split האחרון. UUIDs אקראיים, bit-reversed sequences ו-prefixes עם cardinality גבוה מפזרים את ה-inserts.") },
    { q: t("A dashboard in a multi-region instance must not add latency to the leader region and can show data up to 15 seconds old. What do you use?", "Dashboard ב-instance של multi-region לא אמור להוסיף latency ל-leader region ויכול להציג דאטה בן עד 15 שניות. במה תשתמש?"),
      options: [t("A read-write transaction", "טרנזקציית read-write"), t("Partitioned DML", "Partitioned DML"), t("A strong read-only transaction", "טרנזקציית read-only עם strong read"), t("A stale read with 15 s exact or bounded staleness", "Stale read עם exact או bounded staleness של 15 שניות")],
      answer: 3,
      explain: t("Stale reads are served by the nearest replica at a past timestamp without contacting the leader. Strong reads may need a leader round trip; read-write transactions take locks.", "Stale reads מוגשים מה-replica הקרוב ב-timestamp מהעבר בלי לפנות ל-leader. Strong reads עלולים לדרוש סיבוב ל-leader; טרנזקציות read-write לוקחות locks.") },
    { q: t("Which Spanner edition do you need for a multi-region (99.999%) instance?", "איזה edition של Spanner צריך בשביל instance של multi-region (99.999%)?"),
      options: [t("Standard", "Standard"), t("Enterprise Plus", "Enterprise Plus"), t("Enterprise", "Enterprise"), t("Any edition, it's only a config choice", "כל edition, זו רק בחירת config")],
      answer: 1,
      explain: t("As of 2026 Standard is regional only, Enterprise adds read-only replicas and the managed autoscaler, and only Enterprise Plus offers dual-region and multi-region configs.", "נכון ל-2026, Standard הוא regional בלבד, Enterprise מוסיף read-only replicas ו-managed autoscaler, ורק Enterprise Plus מציע configs של dual-region ו-multi-region.") }
  ],
  related: ["staff-time-ordering", "staff-multi-region-data", "pr-cap-pacelc", "db-transactions", "db-sharding", "pr-ids-pagination", "sd-counters-and-hot-keys", "db-managed-cloud", "cloud-big3-services-compare", "gcp-cloud-sql", "gcp-firestore", "gcp-bigtable"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-firestore",
  track: "gcp",
  order: 5,
  icon: "🔥",
  level: 2,
  minutes: 18,
  title: t("Firestore: Serverless Documents, Real-time Sync and the Read Bill", "Firestore: מסמכים serverless, סנכרון בזמן אמת וחשבון הקריאות"),
  tldr: t(
    "Firestore is a serverless document database: documents up to 1 MiB in collections and subcollections, every query served from an index, real-time listeners and offline SDKs for mobile and web, security rules for client access and IAM for servers. You pay per document read, write and delete, so a listener that re-reads a big collection on every app open is the classic surprise bill; sequential IDs and indexed timestamps are the classic hotspot.",
    "Firestore הוא document database שהוא serverless: מסמכים עד 1 MiB בתוך collections ו-subcollections, כל שאילתה מוגשת מ-index, listeners בזמן אמת ו-SDKs עם offline למובייל ולווב, security rules לגישה מהלקוח ו-IAM לשרתים. משלמים לכל קריאה, כתיבה ומחיקה של מסמך, אז listener שקורא מחדש collection גדול בכל פתיחה של האפליקציה הוא הפתעת החשבון הקלאסית; IDs עוקבים ו-timestamps עם index הם ה-hotspot הקלאסי."
  ),
  analogy: t(
    "Firestore is a huge filing cabinet where every folder (document) has a strict size limit and the clerk only answers questions that already have an index card. Mobile apps get a personal photocopy of the folders they watch, kept up to date automatically, even while offline. The clerk charges per page photocopied, so asking to 'watch the whole drawer' from every phone means paying for every page, every time a phone reconnects.",
    "Firestore הוא ארון תיקים ענק שבו לכל תיקייה (document) יש מגבלת גודל קשיחה, והפקיד עונה רק על שאלות שכבר יש להן כרטיס אינדקס. אפליקציות מובייל מקבלות צילום אישי של התיקיות שהן עוקבות אחריהן, שמתעדכן אוטומטית, גם כשאין חיבור. הפקיד גובה לפי עמוד מצולם, אז לבקש 'לעקוב אחרי כל המגירה' מכל טלפון זה לשלם על כל עמוד, בכל פעם שטלפון מתחבר מחדש."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בו"),
      body: t(
`<p>Firestore is Google's serverless document database, shared by Google Cloud and Firebase. No instances, no capacity planning: you create a database in a location and pay per operation and per GB. What sets it apart from other document stores is the <strong>client story</strong>: mobile and web SDKs talk to it directly, listen to queries in real time, cache data offline and sync when the device reconnects, with <strong>security rules</strong> deciding what each signed-in user may touch.</p>
<p><strong>Modes and editions</strong> (the mode is fixed when the database is created):</p>
<table>
<tr><th></th><th>Native mode</th><th>Datastore mode</th><th>MongoDB compatibility</th></tr>
<tr><td>Edition</td><td>Standard or Enterprise</td><td>Standard</td><td>Enterprise only (GA since August 2025)</td></tr>
<tr><td>Real-time listeners, offline SDKs, security rules</td><td>Yes</td><td>No (server-side API)</td><td>Works with MongoDB drivers; Firebase SDK support for real-time and offline</td></tr>
<tr><td>Typical use</td><td>Mobile/web apps, new server apps</td><td>Existing App Engine / Datastore apps</td><td>Lift MongoDB apps onto a serverless backend</td></tr>
</table>
<p><strong>Standard vs Enterprise</strong>: Standard bills per document and requires an index for every query (single-field indexes are automatic). Enterprise bills per tranches of bytes read and written, has a richer query engine (aggregations and pipeline stages, with or without an index) and optional indexes, including unique and sparse ones.</p>
<p><strong>Use it for</strong>: user profiles, carts, chat, collaborative app state, IoT device config, anything shaped like "documents read by key or by simple filters" where you want zero ops and direct client access.</p>
<p><strong>Don't use it for</strong>: joins and ad-hoc analytics (export to BigQuery), heavy time series or millions of writes per second to a narrow key range (Bigtable), relational integrity across many entities at scale (Spanner or Cloud SQL), or a single counter updated hundreds of times per second.</p>
<blockquote>💡 One line: pick Spanner instead when you need SQL and cross-entity transactions at scale; pick Bigtable instead for high-volume time series and scans.</blockquote>`,
`<p>Firestore הוא ה-document database ה-serverless של Google, משותף ל-Google Cloud ול-Firebase. אין instances ואין capacity planning: יוצרים database ב-location ומשלמים לכל פעולה ולכל GB. מה שמבדיל אותו ממאגרי מסמכים אחרים הוא <strong>הצד של הלקוח</strong>: SDKs של מובייל ווב מדברים איתו ישירות, מאזינים לשאילתות בזמן אמת, שומרים דאטה ב-cache כשאין רשת ומסנכרנים כשהמכשיר מתחבר שוב. <strong>Security rules</strong> קובעים במה כל משתמש מחובר רשאי לגעת.</p>
<p><strong>Modes ו-editions</strong> (ה-mode נקבע ביצירת ה-database ולא משתנה):</p>
<table>
<tr><th></th><th>Native mode</th><th>Datastore mode</th><th>MongoDB compatibility</th></tr>
<tr><td>Edition</td><td>Standard או Enterprise</td><td>Standard</td><td>Enterprise בלבד (GA מאוגוסט 2025)</td></tr>
<tr><td>Listeners בזמן אמת, SDKs עם offline, security rules</td><td>כן</td><td>לא (API לשרתים)</td><td>עובד עם drivers של MongoDB; תמיכה ב-SDK של Firebase לזמן אמת ול-offline</td></tr>
<tr><td>שימוש טיפוסי</td><td>אפליקציות מובייל ווב, אפליקציות שרת חדשות</td><td>אפליקציות קיימות של App Engine או Datastore</td><td>להעביר אפליקציות MongoDB ל-backend שהוא serverless</td></tr>
</table>
<p><strong>Standard מול Enterprise</strong>: Standard מחייב לפי מסמך ודורש index לכל שאילתה (indexes של שדה בודד נוצרים אוטומטית). Enterprise מחייב לפי מנות של bytes שנקראו ונכתבו, יש לו מנוע שאילתות עשיר יותר (aggregations ו-pipeline stages, עם index או בלי) ו-indexes אופציונליים, כולל unique ו-sparse.</p>
<p><strong>מתי כן</strong>: פרופילי משתמשים, עגלות קניות, צ'אט, state של אפליקציה שיתופית, קונפיגורציה של מכשירי IoT. כל מה שנראה כמו "מסמכים שנקראים לפי מפתח או לפי פילטרים פשוטים", כשאתה רוצה אפס ops וגישה ישירה מהלקוח.</p>
<p><strong>מתי לא</strong>: joins ואנליטיקה אד-הוק (תעשה export ל-BigQuery), time series כבד או מיליוני כתיבות בשנייה לטווח מפתחות צר (Bigtable), שלמות רלציונית בין הרבה ישויות ב-scale (Spanner או Cloud SQL), או counter יחיד שמתעדכן מאות פעמים בשנייה.</p>
<blockquote>💡 בשורה אחת: אם צריך SQL וטרנזקציות בין ישויות ב-scale, תבחר Spanner; ל-time series בנפח גבוה ולסריקות, תבחר Bigtable.</blockquote>`
      )
    },
    {
      h: t("The core model: documents, collections, limits", "מודל הליבה: documents, collections ו-limits"),
      body: t(
`<p>A <strong>document</strong> is a set of typed fields (strings, numbers, timestamps, maps, arrays, geo points, references) with an ID, living in a <strong>collection</strong>. A document can own <strong>subcollections</strong>: <code>users/u42/orders/o981</code> is a document in the <code>orders</code> subcollection of user <code>u42</code>. A <strong>collection group</strong> query searches every <code>orders</code> collection at any depth.</p>
<p>Design rule: a document is the unit of read, write, billing and contention. Keep it small and focused; put lists that grow without bound (orders, messages, events) in a subcollection, not in an array field.</p>
<table>
<tr><th>Limit (as of 2026)</th><th>Value</th></tr>
<tr><td>Document size</td><td>1 MiB (1,048,576 bytes)</td></tr>
<tr><td>Document name (full path)</td><td>6 KiB</td></tr>
<tr><td>Index entries per document</td><td>40,000</td></tr>
<tr><td>Composite indexes per database</td><td>200 without billing, 1,000 with billing</td></tr>
<tr><td>Subcollection depth</td><td>100</td></tr>
<tr><td>Transaction time limit</td><td>270 s, 60 s idle expiration</td></tr>
<tr><td>API request size</td><td>10 MiB</td></tr>
<tr><td>Free tier per day (Standard)</td><td>50,000 reads, 20,000 writes, 20,000 deletes, plus 1 GiB stored</td></tr>
</table>
<p><strong>Locations</strong>: regional (e.g. <code>europe-west1</code>, 99.99% SLA) or multi-region (<code>nam5</code>, <code>eur3</code>, 99.999% SLA). The location can't be changed later; moving means export and import into a new database. A project can hold several named databases besides <code>(default)</code>, which is handy for separating tenants or environments.</p>
<blockquote>⚠️ Deleting a document does <em>not</em> delete its subcollections. <code>users/u42</code> can vanish while <code>users/u42/orders/*</code> lives on and keeps costing storage. Delete recursively (<code>firebase firestore:delete --recursive</code> or the Admin SDK's recursive delete).</blockquote>`,
`<p><strong>Document</strong> הוא אוסף של שדות עם טיפוסים (מחרוזות, מספרים, timestamps, maps, מערכים, נקודות geo, references) עם ID, שיושב בתוך <strong>collection</strong>. לכל document יכולות להיות <strong>subcollections</strong>: הנתיב <code>users/u42/orders/o981</code> הוא document ב-subcollection בשם <code>orders</code> של המשתמש <code>u42</code>. שאילתת <strong>collection group</strong> מחפשת בכל collection בשם <code>orders</code> בכל עומק.</p>
<p>כלל תכנון: ה-document הוא היחידה של קריאה, כתיבה, חיוב ו-contention. תשמור אותו קטן וממוקד; רשימות שגדלות בלי גבול (הזמנות, הודעות, events) שמים ב-subcollection, לא בשדה מסוג מערך.</p>
<table>
<tr><th>Limit (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>גודל document</td><td>1 MiB (1,048,576 bytes)</td></tr>
<tr><td>שם document (הנתיב המלא)</td><td>6 KiB</td></tr>
<tr><td>רשומות index ל-document</td><td>40,000</td></tr>
<tr><td>Composite indexes ל-database</td><td>200 בלי billing, 1,000 עם billing</td></tr>
<tr><td>עומק subcollections</td><td>100</td></tr>
<tr><td>זמן מקסימלי לטרנזקציה</td><td>270 שניות, ותפוגה אחרי 60 שניות בלי פעילות</td></tr>
<tr><td>גודל בקשת API</td><td>10 MiB</td></tr>
<tr><td>Free tier ליום (Standard)</td><td>50,000 קריאות, 20,000 כתיבות, 20,000 מחיקות, ועוד 1 GiB אחסון</td></tr>
</table>
<p><strong>Locations</strong>: רגיונלי (למשל <code>europe-west1</code>, SLA של 99.99%) או multi-region (<code>nam5</code>, <code>eur3</code>, SLA של 99.999%). אי אפשר לשנות location אחר כך; מעבר פירושו export ו-import ל-database חדש. ב-project אחד יכולים להיות כמה databases עם שם בנוסף ל-<code>(default)</code>, וזה נוח להפרדה בין tenants או סביבות.</p>
<blockquote>⚠️ מחיקת document <em>לא</em> מוחקת את ה-subcollections שלו. <code>users/u42</code> יכול להיעלם בזמן ש-<code>users/u42/orders/*</code> ממשיך לחיות ולעלות כסף על storage. תמחק רקורסיבית (<code>firebase firestore:delete --recursive</code> או ה-recursive delete של ה-Admin SDK).</blockquote>`
      )
    },
    {
      h: t("Indexes, queries, hotspots and transactions", "Indexes, שאילתות, hotspots וטרנזקציות"),
      body: t(
`<p><strong>Every query is an index scan.</strong> In Standard edition, Firestore creates ascending, descending and array-contains indexes for every field automatically. A query that filters or sorts on more than one field needs a <strong>composite index</strong>; the error message contains a console link that creates it. Query cost scales with the size of the <em>result</em>, not of the collection: fetching 20 documents out of 100 million costs 20 reads.</p>
<ul>
<li>No joins and no full-text search. Denormalize (copy the author's name into each post) or use a search service.</li>
<li><code>count()</code>, <code>sum()</code> and <code>average()</code> aggregations are billed by index entries scanned, about one read per 1,000 entries, which beats downloading the documents.</li>
<li>Large fields you never filter on (long text, big maps) should be <strong>exempted from indexing</strong>: each indexed field costs storage and write latency and counts toward the 40,000 entries.</li>
</ul>
<p><strong>Hotspots</strong>. Firestore splits data by key range like any range-sharded store:</p>
<ul>
<li><strong>Document IDs</strong>: don't use monotonically increasing IDs (<code>order-000001</code>, timestamps). Use the auto-generated random IDs.</li>
<li><strong>Indexed sequential fields</strong>: an indexed field that increases (<code>createdAt</code>) caps the collection at about <strong>500 writes/s</strong>, per the best-practices page. Exempt it if you don't query it, or add a shard field.</li>
<li><strong>One document</strong>: the old docs gave a hard "1 sustained write per second per document". Today's guidance says the maximum rate "depends highly on the workload", but the design lesson stands: one document updated by many clients contends. Use a <strong>distributed counter</strong> (N shard documents, sum on read) for likes and view counts.</li>
<li><strong>New collections</strong>: ramp traffic up gradually; throughput can double every few minutes as Firestore splits.</li>
</ul>
<p><strong>Transactions and batched writes</strong>: a <strong>transaction</strong> reads then writes atomically and is retried on contention (all reads before any write; keep side effects out). Server client libraries lock the documents they read; mobile and web SDKs use optimistic retries and don't work offline. A <strong>batched write</strong> is a set of writes with no reads that commits atomically; use it for fan-out updates.</p>
<p><strong>Real-time and offline</strong>: <code>onSnapshot</code> sends the initial result and then only changes. Mobile SDKs persist a local cache by default (web opts in with <code>persistentLocalCache</code>); writes made offline are queued and synced later, with last write wins per field.</p>`,
`<p><strong>כל שאילתה היא סריקת index.</strong> ב-Standard edition, Firestore יוצר אוטומטית indexes עולים, יורדים ו-array-contains לכל שדה. שאילתה שמסננת או ממיינת לפי יותר משדה אחד צריכה <strong>composite index</strong>; הודעת השגיאה כוללת קישור ל-console שיוצר אותו. העלות של שאילתה תלויה בגודל <em>התוצאה</em>, לא בגודל ה-collection: להביא 20 מסמכים מתוך 100 מיליון עולה 20 קריאות.</p>
<ul>
<li>אין joins ואין full-text search. עושים denormalization (מעתיקים את שם הכותב לכל פוסט) או משתמשים בשירות חיפוש.</li>
<li>Aggregations כמו <code>count()</code>, <code>sum()</code> ו-<code>average()</code> מחויבות לפי רשומות index שנסרקו, בערך קריאה אחת לכל 1,000 רשומות, וזה הרבה יותר זול מלהוריד את המסמכים.</li>
<li>שדות גדולים שאף פעם לא מסננים לפיהם (טקסט ארוך, maps גדולים) כדאי <strong>להוציא מה-indexing</strong>: כל שדה עם index עולה storage ו-write latency ונספר במסגרת 40,000 הרשומות.</li>
</ul>
<p><strong>Hotspots</strong>. Firestore מפצל דאטה לפי טווח מפתחות כמו כל מאגר עם range sharding:</p>
<ul>
<li><strong>IDs של מסמכים</strong>: לא להשתמש ב-IDs שעולים מונוטונית (<code>order-000001</code>, timestamps). תשתמש ב-IDs האקראיים שנוצרים אוטומטית.</li>
<li><strong>שדות עוקבים עם index</strong>: שדה עם index שהערך שלו עולה (<code>createdAt</code>) מגביל את ה-collection לבערך <strong>500 כתיבות בשנייה</strong>, לפי עמוד ה-best practices. אם לא מסננים לפיו, תוציא אותו מה-indexing, או תוסיף שדה shard.</li>
<li><strong>מסמך יחיד</strong>: התיעוד הישן נתן מספר קשיח של "כתיבה רציפה אחת בשנייה למסמך". ההנחיה היום אומרת שהקצב המקסימלי "תלוי מאוד ב-workload", אבל הלקח התכנוני נשאר: מסמך אחד שהרבה לקוחות מעדכנים נכנס ל-contention. ללייקים ולמוני צפיות תשתמש ב-<strong>distributed counter</strong> (N מסמכי shard, וסוכמים בקריאה).</li>
<li><strong>Collections חדשים</strong>: מעלים תעבורה בהדרגה; ה-throughput יכול להכפיל את עצמו כל כמה דקות כש-Firestore מפצל.</li>
</ul>
<p><strong>טרנזקציות ו-batched writes</strong>: <strong>טרנזקציה</strong> קוראת ואז כותבת באופן אטומי ומקבלת retry כשיש contention (כל הקריאות לפני כל כתיבה; בלי side effects בפנים). ספריות ה-client של השרת נועלות את המסמכים שהן קוראות; ה-SDKs של מובייל ווב עושים retries אופטימיים ולא עובדים offline. <strong>Batched write</strong> הוא סט כתיבות בלי קריאות שנכנס ב-commit אטומי; משתמשים בו לעדכוני fan-out.</p>
<p><strong>זמן אמת ו-offline</strong>: <code>onSnapshot</code> שולח את התוצאה ההתחלתית ואחר כך רק שינויים. ה-SDKs של מובייל שומרים cache מקומי כברירת מחדל (בווב מפעילים עם <code>persistentLocalCache</code>); כתיבות שנעשו בלי רשת נכנסות לתור ומסתנכרנות אחר כך, והכתיבה האחרונה מנצחת ברמת השדה.</p>`
      )
    },
    {
      h: t("Hands-on: create and use it", "Hands-on: ליצור ולהשתמש"),
      body: t(
`<p><strong>gcloud</strong>: a named Native-mode database in a multi-region, a composite index, TTL, PITR and an export.</p>
<pre>gcloud firestore databases create --database=shop --location=eur3 --type=firestore-native

gcloud firestore indexes composite create --database=shop \\
  --collection-group=orders --query-scope=COLLECTION \\
  --field-config=field-path=status,order=ascending \\
  --field-config=field-path=createdAt,order=descending

gcloud firestore fields ttls update expireAt --database=shop \\
  --collection-group=sessions --enable-ttl

gcloud firestore databases update --database=shop --enable-pitr

gcloud firestore export gs://shop-firestore-backups --database=shop</pre>
<p><strong>Terraform</strong>:</p>
<pre>resource "google_firestore_database" "shop" {
  name                              = "shop"
  location_id                       = "eur3"
  type                              = "FIRESTORE_NATIVE"
  point_in_time_recovery_enablement = "POINT_IN_TIME_RECOVERY_ENABLED"
  delete_protection_state           = "DELETE_PROTECTION_ENABLED"
}

resource "google_firestore_index" "orders_by_status" {
  database   = google_firestore_database.shop.name
  collection = "orders"
  fields {
    field_path = "status"
    order      = "ASCENDING"
  }
  fields {
    field_path = "createdAt"
    order      = "DESCENDING"
  }
}</pre>
<p><strong>Security rules</strong> (client access): users read and create only their own orders, and the total must be a number.</p>
<pre>rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/orders/{orderId} {
      allow read: if request.auth != null &amp;&amp; request.auth.uid == uid;
      allow create: if request.auth != null &amp;&amp; request.auth.uid == uid
                    &amp;&amp; request.resource.data.total is number;
      allow update, delete: if false;
    }
  }
}</pre>
<p><strong>Python</strong> (server, IAM-authenticated): a transaction that reserves stock.</p>
<pre>from google.cloud import firestore

db = firestore.Client(database="shop")

@firestore.transactional
def reserve(txn, ref, qty):
    snap = ref.get(transaction=txn)
    stock = snap.get("stock")
    if stock &lt; qty:
        raise ValueError("out of stock")
    txn.update(ref, {"stock": stock - qty,
                     "updatedAt": firestore.SERVER_TIMESTAMP})

reserve(db.transaction(), db.collection("products").document("sku-42"), 2)</pre>`,
`<p><strong>gcloud</strong>: database בשם במצב Native ב-multi-region, composite index, TTL, PITR ו-export.</p>
<pre>gcloud firestore databases create --database=shop --location=eur3 --type=firestore-native

gcloud firestore indexes composite create --database=shop \\
  --collection-group=orders --query-scope=COLLECTION \\
  --field-config=field-path=status,order=ascending \\
  --field-config=field-path=createdAt,order=descending

gcloud firestore fields ttls update expireAt --database=shop \\
  --collection-group=sessions --enable-ttl

gcloud firestore databases update --database=shop --enable-pitr

gcloud firestore export gs://shop-firestore-backups --database=shop</pre>
<p><strong>Terraform</strong>:</p>
<pre>resource "google_firestore_database" "shop" {
  name                              = "shop"
  location_id                       = "eur3"
  type                              = "FIRESTORE_NATIVE"
  point_in_time_recovery_enablement = "POINT_IN_TIME_RECOVERY_ENABLED"
  delete_protection_state           = "DELETE_PROTECTION_ENABLED"
}

resource "google_firestore_index" "orders_by_status" {
  database   = google_firestore_database.shop.name
  collection = "orders"
  fields {
    field_path = "status"
    order      = "ASCENDING"
  }
  fields {
    field_path = "createdAt"
    order      = "DESCENDING"
  }
}</pre>
<p><strong>Security rules</strong> (גישה מהלקוח): משתמש קורא ויוצר רק את ההזמנות של עצמו, וה-total חייב להיות מספר.</p>
<pre>rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/orders/{orderId} {
      allow read: if request.auth != null &amp;&amp; request.auth.uid == uid;
      allow create: if request.auth != null &amp;&amp; request.auth.uid == uid
                    &amp;&amp; request.resource.data.total is number;
      allow update, delete: if false;
    }
  }
}</pre>
<p><strong>Python</strong> (שרת שמזדהה עם IAM): טרנזקציה ששומרת מלאי.</p>
<pre>from google.cloud import firestore

db = firestore.Client(database="shop")

@firestore.transactional
def reserve(txn, ref, qty):
    snap = ref.get(transaction=txn)
    stock = snap.get("stock")
    if stock &lt; qty:
        raise ValueError("out of stock")
    txn.update(ref, {"stock": stock - qty,
                     "updatedAt": firestore.SERVER_TIMESTAMP})

reserve(db.transaction(), db.collection("products").document("sku-42"), 2)</pre>`
      )
    },
    {
      h: t("Security, reliability and cost", "אבטחה, אמינות ועלות"),
      body: t(
`<p><strong>Two access paths, two security models</strong>:</p>
<ul>
<li><strong>Clients</strong> (Firebase mobile/web SDKs): authenticated by Firebase Authentication and authorized by <strong>security rules</strong>, evaluated on every request. Add <strong>App Check</strong> so only your genuine app can call the database.</li>
<li><strong>Servers</strong> (Cloud Run, GKE, Functions using the server client libraries or Admin SDK): authenticated by a service account and authorized by <strong>IAM</strong> (<code>roles/datastore.user</code>, <code>roles/datastore.viewer</code>). Server libraries <em>bypass</em> security rules entirely, so a leaked service-account key is full access.</li>
</ul>
<p>Common misconfigurations: rules left at <code>allow read, write: if true</code> from a tutorial (or test-mode rules that expire and break the app), rules that check <code>request.auth != null</code> but not <em>which</em> user, trusting client-supplied fields like <code>role</code> or <code>price</code>, and service-account keys in mobile apps. For data exfiltration, use VPC Service Controls; CMEK is available for compliance.</p>
<p><strong>Reliability and data protection</strong>: zone and region replication is built in (99.99% regional, 99.999% multi-region). Against bad writes: <strong>PITR</strong> keeps 7 days of versions you can read or export at a past minute, <strong>scheduled backups</strong> (daily or weekly) restore into a new database, and <code>gcloud firestore export</code> writes to Cloud Storage for long retention or BigQuery loads. <strong>TTL policies</strong> delete documents whose timestamp field has passed, typically within 24 hours of expiry, and each TTL delete is billed like a delete.</p>
<p><strong>Pricing</strong> (Standard, as of 2026, a US region): about <strong>$0.03 per 100K reads</strong>, <strong>$0.09 per 100K writes</strong>, <strong>$0.01 per 100K deletes</strong>, plus storage per GiB-month (index entries count as storage). Multi-region and other locations cost more; check the pricing page. Every query bills at least one read even with no results.</p>
<p><strong>The classic listener bill</strong>: a home screen listens to <code>products</code> (2,000 documents). Each app open with a cold cache reads all 2,000; offline persistence helps only if the listener reconnects within 30 minutes. 50,000 daily users × 5 opens × 2,000 docs = 500M reads/day = about <strong>$150/day, $4,500/month</strong>, for a screen that changes once a week. Fixes: paginate with <code>limit()</code>, listen to a small "catalog version" document and fetch only on change, or serve the catalog from a CDN-cached API.</p>
<p><strong>Alert on</strong>: reads, writes and deletes per minute (billing anomaly), error rates by code (<code>RESOURCE_EXHAUSTED</code>, <code>ABORTED</code> contention), security-rules denies, p99 latency, and active snapshot listeners.</p>`,
`<p><strong>שני נתיבי גישה, שני מודלי אבטחה</strong>:</p>
<ul>
<li><strong>לקוחות</strong> (ה-SDKs של Firebase למובייל ולווב): מזדהים עם Firebase Authentication ומורשים לפי <strong>security rules</strong>, שנבדקים בכל בקשה. תוסיף <strong>App Check</strong> כדי שרק האפליקציה האמיתית שלך תוכל לפנות ל-database.</li>
<li><strong>שרתים</strong> (Cloud Run, GKE, Functions עם ספריות ה-client של השרת או ה-Admin SDK): מזדהים עם service account ומורשים לפי <strong>IAM</strong> (<code>roles/datastore.user</code>, <code>roles/datastore.viewer</code>). ספריות השרת <em>עוקפות</em> לגמרי את ה-security rules, אז מפתח של service account שדלף הוא גישה מלאה.</li>
</ul>
<p>טעויות קונפיגורציה נפוצות: rules שנשארו על <code>allow read, write: if true</code> מתוך tutorial (או rules של test mode שפגים ושוברים את האפליקציה), rules שבודקים <code>request.auth != null</code> אבל לא <em>איזה</em> משתמש, אמון בשדות שהלקוח שולח כמו <code>role</code> או <code>price</code>, ומפתחות של service account בתוך אפליקציות מובייל. נגד הוצאת דאטה משתמשים ב-VPC Service Controls; CMEK זמין ל-compliance.</p>
<p><strong>אמינות והגנה על דאטה</strong>: שכפול בין zones ו-regions מובנה (99.99% ב-regional, 99.999% ב-multi-region). נגד כתיבות שגויות: <strong>PITR</strong> שומר 7 ימים של גרסאות שאפשר לקרוא או לעשות להן export לפי דקה בעבר, <strong>scheduled backups</strong> (יומיים או שבועיים) משוחזרים ל-database חדש, ו-<code>gcloud firestore export</code> כותב ל-Cloud Storage בשביל retention ארוך או טעינה ל-BigQuery. <strong>מדיניות TTL</strong> מוחקת מסמכים ששדה ה-timestamp שלהם עבר, בדרך כלל תוך 24 שעות מהתפוגה, וכל מחיקת TTL מחויבת כמו מחיקה.</p>
<p><strong>תמחור</strong> (Standard, נכון ל-2026, region בארה״ב): בערך <strong>$0.03 ל-100K קריאות</strong>, <strong>$0.09 ל-100K כתיבות</strong>, <strong>$0.01 ל-100K מחיקות</strong>, ועוד storage לכל GiB לחודש (רשומות index נספרות כ-storage). Multi-region ו-locations אחרים יקרים יותר; תבדוק בעמוד התמחור. כל שאילתה מחויבת לפחות בקריאה אחת גם כשאין תוצאות.</p>
<p><strong>חשבון ה-listener הקלאסי</strong>: מסך הבית מאזין ל-<code>products</code> (2,000 מסמכים). כל פתיחה של האפליקציה עם cache קר קוראת את כל ה-2,000; offline persistence עוזר רק אם ה-listener מתחבר מחדש תוך 30 דקות. 50,000 משתמשים ביום × 5 פתיחות × 2,000 מסמכים = 500 מיליון קריאות ביום, כלומר בערך <strong>$150 ליום ו-$4,500 לחודש</strong>, על מסך שמשתנה פעם בשבוע. תיקונים: pagination עם <code>limit()</code>, האזנה למסמך קטן של "גרסת קטלוג" ושליפה רק כשהוא משתנה, או הגשת הקטלוג מ-API עם CDN cache.</p>
<p><strong>Alerts על</strong>: קריאות, כתיבות ומחיקות לדקה (חריגה בחשבון), שיעור שגיאות לפי קוד (<code>RESOURCE_EXHAUSTED</code>, ו-<code>ABORTED</code> שמעיד על contention), דחיות של security rules, p99 latency ומספר ה-snapshot listeners הפעילים.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים האחרים"),
      body: t(
`<table>
<tr><th>Cloud</th><th>Closest service</th><th>Key difference from Firestore</th></tr>
<tr><td>AWS</td><td>DynamoDB (+ AppSync / Amplify for client sync)</td><td>Key-value + sort key with provisioned or on-demand capacity; you design partition keys explicitly. Real-time client sync and offline need AppSync/Amplify on top.</td></tr>
<tr><td>Azure</td><td>Cosmos DB for NoSQL</td><td>Documents up to 2 MB, priced in RU/s; five consistency levels; change feed instead of client listeners; no direct-from-browser security rules model.</td></tr>
<tr><td>Google (older)</td><td>Firebase Realtime Database</td><td>One big JSON tree, cheap per-connection pricing, weaker queries; still fine for presence and tiny low-latency state.</td></tr>
<tr><td>Self-managed / SaaS</td><td>MongoDB Atlas</td><td>Richer queries and aggregations, 16 MB documents, cluster sizing; Firestore Enterprise with MongoDB compatibility is the serverless middle ground.</td></tr>
</table>
<p><strong>Migrating from MongoDB</strong>: Firestore with MongoDB compatibility (Enterprise edition) accepts MongoDB drivers and most of the query language, so start there and test the operators you actually use. <strong>From DynamoDB</strong>: single-table designs with overloaded <code>PK</code>/<code>SK</code> map poorly; model each entity as a collection with subcollections, and replace GSIs with composite indexes. <strong>From Datastore</strong>: existing Datastore-mode databases keep working as they are; new apps should start in Native mode.</p>`,
`<table>
<tr><th>ענן</th><th>השירות הכי קרוב</th><th>ההבדל המרכזי מ-Firestore</th></tr>
<tr><td>AWS</td><td>DynamoDB (ועוד AppSync או Amplify לסנכרון לקוחות)</td><td>Key-value עם sort key ו-capacity מסוג provisioned או on-demand; מתכננים partition keys במפורש. סנכרון בזמן אמת ו-offline ללקוחות דורשים AppSync או Amplify מעל.</td></tr>
<tr><td>Azure</td><td>Cosmos DB for NoSQL</td><td>מסמכים עד 2 MB, תמחור ב-RU/s; חמש רמות consistency; change feed במקום listeners בצד הלקוח; אין מודל של security rules לגישה ישירה מהדפדפן.</td></tr>
<tr><td>Google (הישן)</td><td>Firebase Realtime Database</td><td>עץ JSON אחד גדול, תמחור זול לפי חיבור, שאילתות חלשות יותר; עדיין מתאים ל-presence ול-state קטן עם latency נמוך.</td></tr>
<tr><td>Self-managed או SaaS</td><td>MongoDB Atlas</td><td>שאילתות ו-aggregations עשירים יותר, מסמכים עד 16 MB, צריך לקבוע גודל cluster; Firestore Enterprise עם MongoDB compatibility הוא דרך ביניים שהיא serverless.</td></tr>
</table>
<p><strong>מיגרציה מ-MongoDB</strong>: Firestore with MongoDB compatibility (Enterprise edition) מקבל drivers של MongoDB ואת רוב שפת השאילתות, אז מתחילים משם ובודקים את האופרטורים שאתה באמת משתמש בהם. <strong>מ-DynamoDB</strong>: תכנון single-table עם <code>PK</code> ו-<code>SK</code> עמוסים לא מתורגם טוב; תמדל כל ישות כ-collection עם subcollections, ותחליף GSIs ב-composite indexes. <strong>מ-Datastore</strong>: databases קיימים במצב Datastore ממשיכים לעבוד כמו שהם; אפליקציות חדשות כדאי להתחיל ב-Native mode.</p>`
      )
    }
  ],
  diagram:
` users (collection)
   u42 (document, <= 1 MiB)  { name, plan, createdAt }
     orders (subcollection)
       o981 { status:"paid", total: 42, createdAt }
       o982 { ... }

 client app --(Firebase Auth token)--> security rules --> Firestore
 server     --(service account, IAM)------------------> Firestore   (rules bypassed)

 query: orders WHERE status=="paid" ORDER BY createdAt DESC LIMIT 20
        -> composite index (status ASC, createdAt DESC) -> 20 reads billed

 listener: initial result (N reads) -> then 1 read per changed document`,
  handsOn: [
    { cmd: "gcloud firestore databases list", what: t("List the project's databases with their location, type (Native or Datastore) and PITR/delete-protection settings.", "מציג את ה-databases של ה-project עם ה-location, הסוג (Native או Datastore) וההגדרות של PITR ו-delete protection.") },
    { cmd: "gcloud firestore indexes composite list --database=shop", what: t("List composite indexes and their state; a query fails until its index is READY.", "מציג את ה-composite indexes והמצב שלהם; שאילתה נכשלת עד שה-index שלה במצב READY.") },
    { cmd: "gcloud firestore indexes fields update description --collection-group=products --database=shop --disable-indexes", what: t("Exempt a large text field from automatic indexing to save storage and write latency.", "מוציא שדה טקסט גדול מה-indexing האוטומטי כדי לחסוך storage ו-write latency.") },
    { cmd: "firebase emulators:start --only firestore", what: t("Run the local emulator and unit-test your security rules before deploying them.", "מריץ את האמולטור המקומי ובודק את ה-security rules ב-unit tests לפני ה-deploy.") },
    { cmd: "gcloud firestore fields ttls list --database=shop", what: t("Check which collection groups have a TTL policy and on which field.", "בודק לאילו collection groups יש מדיניות TTL ועל איזה שדה.") }
  ],
  mnemonic: t(
    "\"1 MiB doc, every query an index, pay per document touched.\" Rules for phones, IAM for servers. Random IDs, no rising indexed fields, shard the hot counter.",
    "\"מסמך עד 1 MiB, כל שאילתה היא index, משלמים לכל מסמך שנוגעים בו.\" Rules לטלפונים, IAM לשרתים. IDs אקראיים, בלי שדות עולים עם index, ו-counter חם מפצלים ל-shards."
  ),
  pitfalls: [
    t("A real-time listener on a whole collection from every client: each cold app open re-reads every document, and the read bill scales with users × opens × collection size.", "Listener בזמן אמת על collection שלם מכל לקוח: כל פתיחה של האפליקציה עם cache קר קוראת מחדש כל מסמך, וחשבון הקריאות גדל כמו משתמשים × פתיחות × גודל ה-collection."),
    t("Security rules that only check request.auth != null: any signed-in user can read everyone's data. Match the user's uid to the document path.", "Security rules שבודקים רק request.auth != null: כל משתמש מחובר יכול לקרוא את הדאטה של כולם. תשווה את ה-uid של המשתמש לנתיב המסמך."),
    t("A global counter or 'last updated' document written by every request: contention and ABORTED errors. Use distributed counters.", "Counter גלובלי או מסמך 'עודכן לאחרונה' שכל בקשה כותבת אליו: contention ושגיאות ABORTED. תשתמש ב-distributed counters."),
    t("Storing ever-growing arrays (messages, events) inside one document until it hits 1 MiB and every update rewrites the whole thing.", "לשמור מערכים שגדלים כל הזמן (הודעות, events) בתוך מסמך אחד עד שהוא מגיע ל-1 MiB וכל עדכון כותב את כולו מחדש.")
  ],
  interview: [
    { q: t("Your Firestore bill jumped from $50 to $4,000 a month after a release. Nothing changed in traffic. Where do you look?", "החשבון של Firestore קפץ מ-$50 ל-$4,000 בחודש אחרי release. התעבורה לא השתנתה. איפה אתה מחפש?"),
      a: t("Reads, almost always. Check the usage metrics by operation type, then look at new listeners or queries in the release: a listener on a whole collection instead of a limited query, a listener re-created on every render (each new listener re-reads the full result), offline persistence disabled so every reconnect is a full query, or a loop that reads documents one by one. Fix with limit() and pagination, one long-lived listener, listening to a small version document, or caching rarely-changing data behind an API. Add a billing alert on reads per minute.", "כמעט תמיד בקריאות. בודקים את מדדי השימוש לפי סוג פעולה, ואז מחפשים listeners או שאילתות חדשים ב-release: listener על collection שלם במקום שאילתה מוגבלת, listener שנוצר מחדש בכל render (כל listener חדש קורא שוב את כל התוצאה), offline persistence כבוי כך שכל התחברות מחדש היא שאילתה מלאה, או לולאה שקוראת מסמכים אחד-אחד. מתקנים עם limit() ו-pagination, listener אחד ארוך-טווח, האזנה למסמך גרסה קטן, או cache של דאטה שכמעט לא משתנה מאחורי API. מוסיפים billing alert על קריאות לדקה.") },
    { q: t("How do you count likes on a post that gets thousands of likes per second?", "איך סופרים לייקים לפוסט שמקבל אלפי לייקים בשנייה?"),
      a: t("Not with one counter document: every like contends on it. Use a distributed counter: N shard documents under posts/p1/shards/0..N-1, each like increments a random shard with FieldValue.increment, and the total is the sum of shards (or a count() aggregation). Pick N by peak rate; recompute a cached total periodically for display. For very high rates, buffer likes in Pub/Sub or Redis and write aggregates.", "לא עם מסמך counter יחיד: כל לייק נכנס עליו ל-contention. משתמשים ב-distributed counter: N מסמכי shard תחת posts/p1/shards/0..N-1, כל לייק מגדיל shard אקראי עם FieldValue.increment, והסכום הוא סכום ה-shards (או aggregation של count()). בוחרים N לפי קצב השיא, ומחשבים מחדש סכום שמור לתצוגה מדי פעם. בקצבים גבוהים מאוד, אוגרים לייקים ב-Pub/Sub או ב-Redis וכותבים סכומים.") },
    { q: t("When do security rules apply and when does IAM apply?", "מתי חלים security rules ומתי חל IAM?"),
      a: t("Security rules apply to requests from the Firebase client SDKs (mobile, web), authenticated with Firebase Auth. IAM applies to the server client libraries and Admin SDK, authenticated with a service account, and those bypass rules completely. So server code must enforce its own authorization, and service-account credentials must never ship in a client app.", "Security rules חלים על בקשות מה-SDKs של Firebase ללקוחות (מובייל, ווב), שמזדהים עם Firebase Auth. IAM חל על ספריות ה-client של השרת ועל ה-Admin SDK, שמזדהים עם service account ועוקפים את ה-rules לגמרי. לכן קוד השרת חייב לאכוף הרשאות בעצמו, ו-credentials של service account לעולם לא נכנסים לאפליקציית לקוח.") }
  ],
  quiz: [
    { q: t("What is the maximum size of a Firestore document?", "מה הגודל המקסימלי של document ב-Firestore?"),
      options: [t("400 KB", "400 KB"), t("1 MiB", "1 MiB"), t("2 MB", "2 MB"), t("16 MB", "16 MB")],
      answer: 1,
      explain: t("1 MiB (1,048,576 bytes). 400 KB is DynamoDB's item limit, 2 MB is Cosmos DB's, 16 MB is MongoDB's.", "1 MiB (1,048,576 bytes). 400 KB זה ה-limit של item ב-DynamoDB, 2 MB של Cosmos DB, ו-16 MB של MongoDB.") },
    { q: t("A backend on Cloud Run uses the Python server client library. Which controls its access?", "Backend ב-Cloud Run משתמש בספריית ה-client של Python לשרת. מה שולט בגישה שלו?"),
      options: [t("Security rules", "Security rules"), t("App Check", "App Check"), t("Firebase Authentication custom claims", "Custom claims של Firebase Authentication"), t("IAM roles on its service account", "תפקידי IAM על ה-service account שלו")],
      answer: 3,
      explain: t("Server client libraries authenticate with a service account and are authorized by IAM; they bypass security rules.", "ספריות client של שרת מזדהות עם service account ומורשות לפי IAM; הן עוקפות את ה-security rules.") },
    { q: t("Inserts into a logs collection plateau around 500 writes per second. The most likely cause?", "Inserts ל-collection של logs נתקעים בסביבות 500 כתיבות בשנייה. מה הסיבה הסבירה ביותר?"),
      options: [t("An indexed, monotonically increasing timestamp field", "שדה timestamp עם index שעולה מונוטונית"), t("Documents are larger than 1 KB", "המסמכים גדולים מ-1 KB"), t("The database is in a multi-region location", "ה-database נמצא ב-location של multi-region"), t("Too many composite indexes on other collections", "יותר מדי composite indexes על collections אחרים")],
      answer: 0,
      explain: t("A sequentially increasing indexed field makes every write hit the same index range; the docs cap that at about 500 writes/s. Exempt the field or add a shard prefix.", "שדה עם index שעולה ברצף גורם לכל כתיבה לפגוע באותו טווח ב-index; התיעוד מגביל את זה לבערך 500 כתיבות בשנייה. תוציא את השדה מה-indexing או תוסיף prefix של shard.") },
    { q: t("Which Firestore option lets you keep using MongoDB drivers?", "איזו אפשרות של Firestore מאפשרת להמשיך להשתמש ב-drivers של MongoDB?"),
      options: [t("Datastore mode", "Datastore mode"), t("Standard edition with a composite index", "Standard edition עם composite index"), t("Enterprise edition with MongoDB compatibility", "Enterprise edition עם MongoDB compatibility"), t("Native mode with offline persistence", "Native mode עם offline persistence")],
      answer: 2,
      explain: t("Firestore with MongoDB compatibility is GA (since August 2025) and is available only in Enterprise edition.", "Firestore with MongoDB compatibility הוא GA (מאוגוסט 2025) וזמין רק ב-Enterprise edition.") }
  ],
  related: ["db-mongodb", "db-wide-column-kv", "db-sql-vs-nosql", "sd-counters-and-hot-keys", "pr-ids-pagination", "db-indexes", "cloud-iam-security", "cloud-big3-services-compare", "gcp-spanner", "gcp-bigtable"]
});

/* ---------------------------------------------------------------------- */
INFRA.lessons.push({
  id: "gcp-bigtable",
  track: "gcp",
  order: 6,
  icon: "📊",
  level: 3,
  minutes: 19,
  title: t("Bigtable: Row Keys, Column Families and Replication", "Bigtable: row keys, column families ו-replication"),
  tldr: t(
    "Bigtable is a wide-column store: one sorted map of row key to column families to versioned cells, sharded into tablets by key range and served by nodes you scale (SSD: up to about 14,000 writes or 17,000 reads per second per node). The row key is the only index, so its design (field promotion, reverse timestamps, no leading timestamps) decides everything; transactions are single-row only, and replication across clusters is eventually consistent, with app profiles choosing single-cluster or multi-cluster routing.",
    "Bigtable הוא wide-column store: מפה ממוינת אחת מ-row key ל-column families ול-cells עם גרסאות, מחולקת ל-tablets לפי טווח מפתחות ומוגשת ע״י nodes שאתה מגדיל (SSD: עד בערך 14,000 כתיבות או 17,000 קריאות בשנייה ל-node). ה-row key הוא ה-index היחיד, אז התכנון שלו (field promotion, reverse timestamps, בלי timestamp בהתחלה) קובע הכל; טרנזקציות הן ברמת שורה אחת בלבד, ו-replication בין clusters הוא eventually consistent, כש-app profiles בוחרים בין single-cluster routing ל-multi-cluster routing."
  ),
  analogy: t(
    "Bigtable is an enormous phone book printed in strict alphabetical order and cut into volumes, each volume handed to a clerk. Looking up one name or reading every name that starts with 'Cohen' is instant. Asking 'who lives on Herzl Street?' means reading every volume. And if every new entry starts with today's date, all new entries go into the last volume and one clerk writes them all while the others sit idle.",
    "Bigtable הוא ספר טלפונים ענק שמודפס בסדר א-ב קפדני ומחולק לכרכים, וכל כרך מועבר לפקיד. לחפש שם אחד או לקרוא את כל השמות שמתחילים ב-'כהן' זה מיידי. לשאול 'מי גר ברחוב הרצל?' זה לקרוא את כל הכרכים. ואם כל רשומה חדשה מתחילה בתאריך של היום, כל הרשומות החדשות נכנסות לכרך האחרון ופקיד אחד כותב את כולן בזמן שהשאר בטלים."
  ),
  sections: [
    {
      h: t("What it is and when to use it", "מה זה ומתי להשתמש בו"),
      body: t(
`<p>Bigtable is the managed version of the system described in Google's 2006 Bigtable paper (the design behind HBase, and an LSM engine, see <strong>db-storage-engines</strong>). It is built for <strong>massive throughput at single-digit-millisecond latency on a key-sorted table</strong>: terabytes to petabytes, millions of operations per second, with point reads and range scans by row key.</p>
<p><strong>Use it for</strong>: time series and IoT telemetry, ad-tech and recommendation features, user event history, fraud signals, financial ticks, ML feature serving, large graphs stored as adjacency rows. Anything where you know the key (or the key prefix) of what you read.</p>
<p><strong>Don't use it for</strong>: ad-hoc queries over arbitrary columns, joins, multi-row transactions, or small datasets (under about 1 TB the always-on nodes cost more than the value).</p>
<table>
<tr><th>Need</th><th>Pick</th><th>Why not Bigtable</th></tr>
<tr><td>Millions of writes/s, key or prefix reads, time series</td><td><strong>Bigtable</strong></td><td>-</td></tr>
<tr><td>Ad-hoc SQL analytics over billions of rows</td><td>BigQuery</td><td>Bigtable scans everything without the key; BigQuery is columnar and serverless</td></tr>
<tr><td>Relational data, multi-row ACID transactions, strong consistency</td><td>Spanner</td><td>Bigtable is atomic per row only; replicas are eventually consistent</td></tr>
<tr><td>Mobile/web app documents, real-time sync, zero ops</td><td>Firestore</td><td>Bigtable has no client SDKs, no security rules, and a node minimum</td></tr>
<tr><td>A normal OLTP app that fits one server</td><td>Cloud SQL / AlloyDB</td><td>You'd give up SQL and secondary indexes for scale you don't need</td></tr>
</table>
<p>A common pattern uses two: Bigtable serves the hot path (latest values per device in ms), BigQuery analyzes the history (via a change stream, Dataflow, or federated queries).</p>`,
`<p>Bigtable הוא הגרסה המנוהלת של המערכת שתוארה במאמר ה-Bigtable של Google מ-2006 (העיצוב שמאחורי HBase, ומנוע LSM, ראה <strong>db-storage-engines</strong>). הוא בנוי ל-<strong>throughput עצום ב-latency של מילישניות בודדות על טבלה ממוינת לפי מפתח</strong>: מ-terabytes עד petabytes, מיליוני פעולות בשנייה, עם קריאות נקודתיות ו-range scans לפי row key.</p>
<p><strong>מתי כן</strong>: time series ו-telemetry של IoT, ad-tech ו-features של המלצות, היסטוריית events של משתמשים, סיגנלים של fraud, ticks פיננסיים, ML feature serving, וגרפים גדולים שנשמרים כשורות שכנות. כל מקום שבו אתה יודע את המפתח (או ה-prefix שלו) של מה שאתה קורא.</p>
<p><strong>מתי לא</strong>: שאילתות אד-הוק על עמודות שרירותיות, joins, טרנזקציות על כמה שורות, או datasets קטנים (מתחת לבערך 1 TB, ה-nodes שרצים כל הזמן עולים יותר ממה שהם שווים).</p>
<table>
<tr><th>צורך</th><th>הבחירה</th><th>למה לא Bigtable</th></tr>
<tr><td>מיליוני כתיבות בשנייה, קריאה לפי מפתח או prefix, time series</td><td><strong>Bigtable</strong></td><td>-</td></tr>
<tr><td>אנליטיקת SQL אד-הוק על מיליארדי שורות</td><td>BigQuery</td><td>Bigtable סורק הכל כשאין מפתח; BigQuery הוא columnar ו-serverless</td></tr>
<tr><td>דאטה רלציוני, טרנזקציות ACID על כמה שורות, strong consistency</td><td>Spanner</td><td>ב-Bigtable האטומיות היא רק ברמת שורה; ה-replicas הם eventually consistent</td></tr>
<tr><td>מסמכים של אפליקציית מובייל או ווב, סנכרון בזמן אמת, אפס ops</td><td>Firestore</td><td>ל-Bigtable אין SDKs ללקוחות, אין security rules, ויש מינימום של nodes</td></tr>
<tr><td>אפליקציית OLTP רגילה שנכנסת בשרת אחד</td><td>Cloud SQL או AlloyDB</td><td>היית מוותר על SQL ועל secondary indexes בשביל scale שאתה לא צריך</td></tr>
</table>
<p>דפוס נפוץ משתמש בשניים: Bigtable משרת את הנתיב החם (הערכים האחרונים לכל מכשיר תוך ms), ו-BigQuery מנתח את ההיסטוריה (דרך change stream, Dataflow, או federated queries).</p>`
      )
    },
    {
      h: t("The core model: rows, families, cells, nodes", "מודל הליבה: שורות, families, cells ו-nodes"),
      body: t(
`<p><strong>Instance → clusters → nodes</strong>. An instance has one or more clusters (each in one zone, up to 8 regions); each cluster has nodes that serve tablets. Data lives on Colossus, not on the nodes, so adding a node moves <em>tablet ownership</em>, not data, and rebalancing takes minutes rather than hours.</p>
<p><strong>Table → row → column family → column qualifier → cell (with timestamp)</strong>. Rows are sorted lexicographically by row key (bytes). Column families are declared in the schema and hold the GC policy; qualifiers are free-form and created on write, so each row can have different columns (sparse: empty cells cost nothing). Every cell can hold several timestamped versions.</p>
<table>
<tr><th>Limit / guidance (as of 2026)</th><th>Value</th></tr>
<tr><td>Row key</td><td>4 KB hard limit (keep it much shorter)</td></tr>
<tr><td>Cell value</td><td>10 MB recommended, 100 MB hard</td></tr>
<tr><td>Row (all cells)</td><td>100 MB recommended, 256 MB hard</td></tr>
<tr><td>Column families per table</td><td>about 100 (recommended)</td></tr>
<tr><td>Tables per instance</td><td>1,000</td></tr>
<tr><td>Mutations per batch request</td><td>100,000</td></tr>
<tr><td>Storage per node</td><td>SSD 5 TB, HDD 16 TB (more with tiered storage)</td></tr>
</table>
<p><strong>Per-node throughput</strong> (Google's starting estimates, 1 KB rows, read-only or write-only load):</p>
<table>
<tr><th>Storage</th><th>Reads</th><th>Writes</th><th>Scans</th></tr>
<tr><td>SSD</td><td>up to 17,000 rows/s</td><td>up to 14,000 rows/s</td><td>up to 220 MBps</td></tr>
<tr><td>HDD</td><td>up to 500 rows/s</td><td>up to 10,000 rows/s</td><td>up to 180 MBps</td></tr>
</table>
<p>Target CPU about <strong>60% for latency-sensitive</strong> and up to 90% for throughput (batch) workloads, and storage per node at 60-70%. HDD only makes sense for large, rarely-read, scan-mostly archives; the storage type is fixed per cluster.</p>
<p><strong>Editions</strong> (launched April 2026; existing instances became Enterprise): <strong>Enterprise</strong> includes autoscaling, replication, Data Boost, continuous materialized views and tiered storage; <strong>Enterprise Plus</strong> adds an in-memory tier for sub-millisecond reads, hotspot mitigation and longer backup retention.</p>`,
`<p><strong>Instance ← clusters ← nodes</strong>. ל-instance יש cluster אחד או יותר (כל אחד ב-zone אחד, עד 8 regions); לכל cluster יש nodes שמשרתים tablets. הדאטה יושב ב-Colossus ולא על ה-nodes, אז הוספת node מעבירה <em>בעלות על tablets</em> ולא דאטה, וה-rebalancing לוקח דקות ולא שעות.</p>
<p><strong>Table ← row ← column family ← column qualifier ← cell (עם timestamp)</strong>. השורות ממוינות לקסיקוגרפית לפי ה-row key (bytes). Column families מוגדרים ב-schema ומחזיקים את מדיניות ה-GC; qualifiers חופשיים ונוצרים בכתיבה, אז לכל שורה יכולות להיות עמודות שונות (sparse: cells ריקים לא עולים כלום). כל cell יכול להחזיק כמה גרסאות עם timestamp.</p>
<table>
<tr><th>Limit או המלצה (נכון ל-2026)</th><th>ערך</th></tr>
<tr><td>Row key</td><td>4 KB כ-limit קשיח (תשמור אותו הרבה יותר קצר)</td></tr>
<tr><td>ערך של cell</td><td>מומלץ עד 10 MB, קשיח 100 MB</td></tr>
<tr><td>שורה (כל ה-cells)</td><td>מומלץ עד 100 MB, קשיח 256 MB</td></tr>
<tr><td>Column families לטבלה</td><td>בערך 100 (המלצה)</td></tr>
<tr><td>טבלאות ל-instance</td><td>1,000</td></tr>
<tr><td>Mutations לבקשת batch</td><td>100,000</td></tr>
<tr><td>Storage ל-node</td><td>SSD 5 TB, HDD 16 TB (יותר עם tiered storage)</td></tr>
</table>
<p><strong>Throughput ל-node</strong> (הערכות פתיחה של Google, שורות של 1 KB, עומס של קריאה בלבד או כתיבה בלבד):</p>
<table>
<tr><th>Storage</th><th>קריאות</th><th>כתיבות</th><th>סריקות</th></tr>
<tr><td>SSD</td><td>עד 17,000 שורות בשנייה</td><td>עד 14,000 שורות בשנייה</td><td>עד 220 MBps</td></tr>
<tr><td>HDD</td><td>עד 500 שורות בשנייה</td><td>עד 10,000 שורות בשנייה</td><td>עד 180 MBps</td></tr>
</table>
<p>יעד CPU של בערך <strong>60% ל-workloads רגישים ל-latency</strong> ועד 90% ל-workloads של throughput (batch), ו-storage ל-node של 60-70%. HDD הגיוני רק לארכיונים גדולים שכמעט לא קוראים מהם ובעיקר סורקים; סוג ה-storage קבוע לכל cluster.</p>
<p><strong>Editions</strong> (הושקו באפריל 2026; instances קיימים הפכו ל-Enterprise): <strong>Enterprise</strong> כולל autoscaling, replication, Data Boost, continuous materialized views ו-tiered storage; <strong>Enterprise Plus</strong> מוסיף שכבת in-memory לקריאות מתחת למילישנייה, hotspot mitigation ו-retention ארוך יותר לגיבויים.</p>`
      )
    },
    {
      h: t("Row key design, GC policies and single-row atomicity", "תכנון row key, מדיניות GC ואטומיות של שורה אחת"),
      body: t(
`<p><strong>The row key is the only index.</strong> Start from the queries, then build the key so each query is a single-row get or a contiguous range scan.</p>
<ul>
<li><strong>Field promotion</strong>: move the fields you query by into the key, most general first: <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code> lets you read one device's recent history as one prefix scan.</li>
<li><strong>Reverse timestamps</strong>: <code>Long.MAX_VALUE - epochMillis</code>, zero-padded, so the newest rows sort first and "last 10 readings" is a scan from the prefix with <code>limit=10</code>.</li>
<li><strong>Never lead with a timestamp or a sequential id</strong>: all current writes hit the last tablet. Lead with a high-cardinality, evenly-spread field (device, user, tenant).</li>
<li><strong>Salting</strong> (prefix with <code>hash(id) % N</code>) spreads a hot sequential key but turns one range scan into N scans; use it only when there's no natural spreading field.</li>
<li><strong>Reverse domain names</strong> (<code>com.example.www</code>) so all pages of a site are adjacent.</li>
<li>Keep keys short (they're stored with every cell), use separators (<code>#</code>), and pad numbers so lexicographic order matches numeric order.</li>
</ul>
<p><strong>Tall and narrow beats short and wide</strong> for time series: one row per device per time bucket (or per event) instead of one ever-growing row per device, which would hit the 100 MB row guidance and become a hotspot.</p>
<p><strong>Column families and GC</strong>: group columns that are read together and expire together. GC policies are per family: <code>maxversions=1</code>, <code>maxage=30d</code>, or a union/intersection of both. Garbage collection is asynchronous (it can take up to a week), so expired cells may still show up: add a timestamp or "latest N cells" filter to reads that care.</p>
<p><strong>Transactions</strong>: all mutations to one row in one request are atomic, and that's it. No multi-row transactions. Conditional writes (<code>CheckAndMutate</code>) and atomic increments/appends (<code>ReadModifyWrite</code>) are single-row transactions, and they require an app profile with single-cluster routing. Design so that whatever must change together lives in one row.</p>`,
`<p><strong>ה-row key הוא ה-index היחיד.</strong> מתחילים מהשאילתות, ואז בונים את המפתח כך שכל שאילתה היא get של שורה אחת או range scan רציף.</p>
<ul>
<li><strong>Field promotion</strong>: מעבירים למפתח את השדות שמסננים לפיהם, מהכללי לפרטני: <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code> מאפשר לקרוא את ההיסטוריה האחרונה של מכשיר אחד ב-prefix scan אחד.</li>
<li><strong>Reverse timestamps</strong>: <code>Long.MAX_VALUE - epochMillis</code> עם ריפוד באפסים, כך שהשורות החדשות ממוינות ראשונות, ו-"10 הקריאות האחרונות" זה scan מה-prefix עם <code>limit=10</code>.</li>
<li><strong>אף פעם לא להתחיל ב-timestamp או ב-id עוקב</strong>: כל הכתיבות הנוכחיות פוגעות ב-tablet האחרון. מתחילים בשדה עם cardinality גבוה שמתפזר באופן אחיד (מכשיר, משתמש, tenant).</li>
<li><strong>Salting</strong> (prefix של <code>hash(id) % N</code>) מפזר מפתח עוקב חם, אבל הופך range scan אחד ל-N סריקות; תשתמש בו רק כשאין שדה טבעי שמפזר.</li>
<li><strong>שמות domain הפוכים</strong> (<code>com.example.www</code>) כדי שכל הדפים של אתר יהיו צמודים.</li>
<li>תשמור מפתחות קצרים (הם נשמרים עם כל cell), תשתמש במפרידים (<code>#</code>), ותרפד מספרים כדי שהסדר הלקסיקוגרפי יתאים לסדר המספרי.</li>
</ul>
<p><strong>Tall and narrow עדיף על short and wide</strong> ב-time series: שורה אחת לכל מכשיר לכל דלי זמן (או לכל event) במקום שורה אחת שגדלה כל הזמן לכל מכשיר, שתעבור את ההמלצה של 100 MB לשורה ותהפוך ל-hotspot.</p>
<p><strong>Column families ו-GC</strong>: מקבצים עמודות שנקראות יחד ופגות יחד. מדיניות GC היא לכל family: <code>maxversions=1</code>, <code>maxage=30d</code>, או איחוד או חיתוך של שתיהן. ה-garbage collection הוא אסינכרוני (יכול לקחת עד שבוע), אז cells שפג תוקפם עדיין יכולים להופיע: תוסיף filter של timestamp או של "N ה-cells האחרונים" לקריאות שזה חשוב להן.</p>
<p><strong>טרנזקציות</strong>: כל ה-mutations לשורה אחת בבקשה אחת הן אטומיות, וזהו. אין טרנזקציות על כמה שורות. כתיבות מותנות (<code>CheckAndMutate</code>) והגדלות או הוספות אטומיות (<code>ReadModifyWrite</code>) הן טרנזקציות של שורה אחת, והן דורשות app profile עם single-cluster routing. תתכנן כך שכל מה שחייב להשתנות יחד יושב באותה שורה.</p>`
      )
    },
    {
      h: t("Hands-on: create and use it", "Hands-on: ליצור ולהשתמש"),
      body: t(
`<p><strong>gcloud + cbt</strong>: an autoscaled SSD cluster, a table with two families and GC policies, a write and a prefix read.</p>
<pre>gcloud bigtable instances create telemetry --display-name="Telemetry" \\
  --cluster-storage-type=SSD \\
  --cluster-config=id=telemetry-c1,zone=europe-west1-b,autoscaling-min-nodes=1,autoscaling-max-nodes=10,autoscaling-cpu-target=60

cbt -instance=telemetry createtable events
cbt -instance=telemetry createfamily events stats
cbt -instance=telemetry createfamily events raw
cbt -instance=telemetry setgcpolicy events stats maxage=30d
cbt -instance=telemetry setgcpolicy events raw maxversions=1

cbt -instance=telemetry set events "device#a17#9223370271010000000" stats:temp=21.5 stats:hum=40
cbt -instance=telemetry read events prefix="device#a17#" count=10</pre>
<p><strong>Terraform</strong>:</p>
<pre>resource "google_bigtable_instance" "telemetry" {
  name                = "telemetry"
  deletion_protection = true
  cluster {
    cluster_id   = "telemetry-c1"
    zone         = "europe-west1-b"
    storage_type = "SSD"
    autoscaling_config {
      min_nodes  = 1
      max_nodes  = 10
      cpu_target = 60
    }
  }
}

resource "google_bigtable_table" "events" {
  name          = "events"
  instance_name = google_bigtable_instance.telemetry.name
  column_family { family = "stats" }
}

resource "google_bigtable_gc_policy" "stats_30d" {
  instance_name = google_bigtable_instance.telemetry.name
  table         = google_bigtable_table.events.name
  column_family = "stats"
  max_age { duration = "720h" }
}</pre>
<p><strong>Python</strong>: write with a reverse timestamp, then read the latest 10 rows for one device. The end key replaces the last <code>#</code> with <code>$</code>, the next byte, to cover the whole prefix.</p>
<pre>import sys, time
from google.cloud import bigtable

table = bigtable.Client(project="my-proj").instance("telemetry").table("events")

rev = sys.maxsize - int(time.time() * 1000)
row = table.direct_row(f"device#a17#{rev:019d}".encode())
row.set_cell("stats", b"temp", b"21.5")
row.commit()

for r in table.read_rows(start_key=b"device#a17#", end_key=b"device#a17$", limit=10):
    print(r.row_key, r.cells["stats"][b"temp"][0].value)</pre>`,
`<p><strong>gcloud ו-cbt</strong>: cluster של SSD עם autoscaling, טבלה עם שני families ומדיניות GC, כתיבה וקריאה לפי prefix.</p>
<pre>gcloud bigtable instances create telemetry --display-name="Telemetry" \\
  --cluster-storage-type=SSD \\
  --cluster-config=id=telemetry-c1,zone=europe-west1-b,autoscaling-min-nodes=1,autoscaling-max-nodes=10,autoscaling-cpu-target=60

cbt -instance=telemetry createtable events
cbt -instance=telemetry createfamily events stats
cbt -instance=telemetry createfamily events raw
cbt -instance=telemetry setgcpolicy events stats maxage=30d
cbt -instance=telemetry setgcpolicy events raw maxversions=1

cbt -instance=telemetry set events "device#a17#9223370271010000000" stats:temp=21.5 stats:hum=40
cbt -instance=telemetry read events prefix="device#a17#" count=10</pre>
<p><strong>Terraform</strong>:</p>
<pre>resource "google_bigtable_instance" "telemetry" {
  name                = "telemetry"
  deletion_protection = true
  cluster {
    cluster_id   = "telemetry-c1"
    zone         = "europe-west1-b"
    storage_type = "SSD"
    autoscaling_config {
      min_nodes  = 1
      max_nodes  = 10
      cpu_target = 60
    }
  }
}

resource "google_bigtable_table" "events" {
  name          = "events"
  instance_name = google_bigtable_instance.telemetry.name
  column_family { family = "stats" }
}

resource "google_bigtable_gc_policy" "stats_30d" {
  instance_name = google_bigtable_instance.telemetry.name
  table         = google_bigtable_table.events.name
  column_family = "stats"
  max_age { duration = "720h" }
}</pre>
<p><strong>Python</strong>: כתיבה עם reverse timestamp, ואז קריאה של 10 השורות האחרונות של מכשיר אחד. מפתח הסיום מחליף את ה-<code>#</code> האחרון ב-<code>$</code>, ה-byte הבא, כדי לכסות את כל ה-prefix.</p>
<pre>import sys, time
from google.cloud import bigtable

table = bigtable.Client(project="my-proj").instance("telemetry").table("events")

rev = sys.maxsize - int(time.time() * 1000)
row = table.direct_row(f"device#a17#{rev:019d}".encode())
row.set_cell("stats", b"temp", b"21.5")
row.commit()

for r in table.read_rows(start_key=b"device#a17#", end_key=b"device#a17$", limit=10):
    print(r.row_key, r.cells["stats"][b"temp"][0].value)</pre>`
      )
    },
    {
      h: t("Replication, security, scale and cost", "Replication, אבטחה, scale ועלות"),
      body: t(
`<p><strong>Replication</strong>: add clusters in other zones or regions and Bigtable replicates every table between them, asynchronously and <strong>eventually consistent</strong> (usually seconds behind). Which cluster serves a request is decided by the <strong>app profile</strong> the client uses:</p>
<table>
<tr><th>App profile routing</th><th>Behavior</th><th>Use for</th></tr>
<tr><td>Single-cluster</td><td>All requests go to one cluster; read-your-writes; single-row transactions allowed; failover is manual (change the profile)</td><td>Writers needing CheckAndMutate/ReadModifyWrite; isolating batch jobs on their own cluster</td></tr>
<tr><td>Multi-cluster</td><td>Nearest available cluster, automatic failover; no single-row transactions; a read can miss a write just made via another cluster</td><td>Serving reads with the highest availability</td></tr>
</table>
<p>SLA (as of 2026): one cluster or single-cluster routing 99.9%; multi-cluster routing 99.99% across fewer than 3 regions, 99.999% across 3 or more. A common layout: an <code>ingest</code> profile routed to cluster A with transactional writes, a <code>serving</code> multi-cluster profile, and a <code>batch</code> profile pinned to cluster B so analytics never touch serving latency (or use Data Boost for batch reads).</p>
<p><strong>Security</strong>: IAM with service accounts (<code>roles/bigtable.user</code> for read-write, <code>roles/bigtable.reader</code>), grantable per table. Bigtable is a Google API endpoint: use Private Google Access or Private Service Connect for Google APIs, plus VPC Service Controls. CMEK per cluster for compliance. Never use one app profile for everyone: profiles are how you see who's generating load.</p>
<p><strong>Scaling</strong>: autoscaling adjusts nodes per cluster to a CPU target (and storage). New nodes take load within minutes, but under a sudden spike it can take up to about 20 minutes for rebalancing to fully help, so pre-scale before known peaks. More nodes don't fix a hot row or a hot key range: open <strong>Key Visualizer</strong> (a heatmap of key ranges over time) and look for a bright diagonal (sequential keys) or a bright horizontal line (one hot row).</p>
<p><strong>Cost</strong>: node-hours (always on, per cluster: replication multiplies it), storage per GB-month (SSD costs several times HDD), and inter-region replication traffic. Backups are billed by storage. Surprises: a 3-cluster replicated instance for a dev environment, autoscaling max set high with a hot key (more nodes, same bottleneck), and full-table scans from a batch job on the serving cluster.</p>
<p><strong>Alert on</strong>: CPU utilization of the hottest node (not the average), storage utilization per node, p99 server latency, replication latency, and server error rate per app profile.</p>`,
`<p><strong>Replication</strong>: מוסיפים clusters ב-zones או ב-regions אחרים ו-Bigtable משכפל כל טבלה ביניהם, באופן אסינכרוני ו-<strong>eventually consistent</strong> (בדרך כלל באיחור של שניות). איזה cluster משרת בקשה נקבע לפי ה-<strong>app profile</strong> שה-client משתמש בו:</p>
<table>
<tr><th>Routing של app profile</th><th>התנהגות</th><th>שימוש</th></tr>
<tr><td>Single-cluster</td><td>כל הבקשות הולכות ל-cluster אחד; read-your-writes; טרנזקציות של שורה אחת מותרות; failover ידני (משנים את ה-profile)</td><td>כותבים שצריכים CheckAndMutate או ReadModifyWrite; בידוד של batch jobs על cluster משלהם</td></tr>
<tr><td>Multi-cluster</td><td>ה-cluster הזמין הקרוב, failover אוטומטי; אין טרנזקציות של שורה אחת; קריאה יכולה לפספס כתיבה שנעשתה הרגע דרך cluster אחר</td><td>הגשת קריאות עם הזמינות הכי גבוהה</td></tr>
</table>
<p>SLA (נכון ל-2026): cluster אחד או single-cluster routing 99.9%; multi-cluster routing על פחות מ-3 regions 99.99%, ועל 3 regions ומעלה 99.999%. פריסה נפוצה: profile בשם <code>ingest</code> שמנותב ל-cluster A עם transactional writes, profile מסוג multi-cluster בשם <code>serving</code>, ו-profile בשם <code>batch</code> שמוצמד ל-cluster B כדי שאנליטיקה לא תיגע אף פעם ב-latency של ה-serving (או Data Boost לקריאות batch).</p>
<p><strong>אבטחה</strong>: IAM עם service accounts (<code>roles/bigtable.user</code> ל-read-write, <code>roles/bigtable.reader</code>), שאפשר לתת גם ברמת טבלה. Bigtable הוא endpoint של Google API: משתמשים ב-Private Google Access או ב-Private Service Connect ל-Google APIs, ועוד VPC Service Controls. CMEK לכל cluster בשביל compliance. אל תשתמש ב-app profile אחד לכולם: profiles הם הדרך לראות מי מייצר את העומס.</p>
<p><strong>Scaling</strong>: ה-autoscaling מכוונן nodes לכל cluster לפי יעד CPU (וגם storage). Nodes חדשים מתחילים לקבל עומס תוך דקות, אבל בקפיצה פתאומית יכול לקחת עד בערך 20 דקות עד שה-rebalancing עוזר לגמרי, אז מגדילים מראש לפני שיאים ידועים. עוד nodes לא מתקנים שורה חמה או טווח מפתחות חם: תפתח את <strong>Key Visualizer</strong> (heatmap של טווחי מפתחות לאורך זמן) ותחפש אלכסון בהיר (מפתחות עוקבים) או קו אופקי בהיר (שורה חמה אחת).</p>
<p><strong>עלות</strong>: שעות node (רצים כל הזמן, לכל cluster: replication מכפיל את זה), storage לכל GB לחודש (SSD עולה כמה פעמים יותר מ-HDD), ותעבורת replication בין regions. גיבויים מחויבים לפי storage. הפתעות: instance משוכפל עם 3 clusters לסביבת dev, מקסימום autoscaling גבוה כשיש hot key (יותר nodes, אותו צוואר בקבוק), וסריקות של טבלה שלמה מ-batch job על ה-cluster שמשרת.</p>
<p><strong>Alerts על</strong>: ניצול CPU של ה-node הכי חם (לא הממוצע), ניצול storage ל-node, p99 server latency, replication latency, ושיעור שגיאות שרת לכל app profile.</p>`
      )
    },
    {
      h: t("Equivalents in other clouds", "המקבילים בעננים האחרים"),
      body: t(
`<table>
<tr><th>Cloud</th><th>Closest service</th><th>Key difference from Bigtable</th></tr>
<tr><td>AWS</td><td>Amazon Keyspaces (Cassandra) or DynamoDB; HBase on EMR</td><td>Hash-partitioned by partition key with sorting only inside a partition, versus Bigtable's single global sort order; serverless capacity instead of nodes</td></tr>
<tr><td>Azure</td><td>Cosmos DB for Apache Cassandra, Azure Managed Instance for Apache Cassandra</td><td>Cassandra model (hash partitions, tunable consistency, multi-row batches in a partition), RU/s or VM-based sizing</td></tr>
<tr><td>Self-managed</td><td>Apache HBase, Cassandra, ScyllaDB</td><td>HBase is the closest model and API; you run region servers, HDFS and compactions yourself</td></tr>
</table>
<p><strong>Migrating from HBase</strong>: Bigtable speaks the HBase API through the Bigtable HBase client for Java, so most code needs a connection change only, and HBase snapshots can be imported. Not supported: coprocessors, custom filters, namespaces as security boundaries and some admin calls. <strong>From Cassandra</strong>: rethink keys. Cassandra hashes the partition key, so a time-first clustering column was fine there; in Bigtable the whole key is globally sorted, so the same layout becomes a hotspot unless the key starts with the partition field.</p>`,
`<table>
<tr><th>ענן</th><th>השירות הכי קרוב</th><th>ההבדל המרכזי מ-Bigtable</th></tr>
<tr><td>AWS</td><td>Amazon Keyspaces (Cassandra) או DynamoDB; HBase על EMR</td><td>חלוקה ב-hash לפי partition key עם מיון רק בתוך partition, לעומת סדר מיון גלובלי אחד ב-Bigtable; capacity שהוא serverless במקום nodes</td></tr>
<tr><td>Azure</td><td>Cosmos DB for Apache Cassandra, Azure Managed Instance for Apache Cassandra</td><td>המודל של Cassandra (partitions לפי hash, consistency שאפשר לכוונן, batches של כמה שורות בתוך partition), גודל לפי RU/s או לפי VMs</td></tr>
<tr><td>Self-managed</td><td>Apache HBase, Cassandra, ScyllaDB</td><td>HBase הוא המודל וה-API הכי קרובים; את ה-region servers, HDFS וה-compactions אתה מריץ בעצמך</td></tr>
</table>
<p><strong>מיגרציה מ-HBase</strong>: Bigtable מדבר את ה-API של HBase דרך ה-client של Bigtable HBase ל-Java, אז ברוב הקוד צריך לשנות רק את החיבור, ואפשר לייבא snapshots של HBase. לא נתמכים: coprocessors, filters מותאמים, namespaces כגבול אבטחה וחלק מפקודות ה-admin. <strong>מ-Cassandra</strong>: תחשוב מחדש על המפתחות. Cassandra מבצע hash ל-partition key, אז clustering column שמתחיל בזמן היה בסדר שם; ב-Bigtable כל המפתח ממוין גלובלית, אז אותו layout הופך ל-hotspot אלא אם המפתח מתחיל בשדה ה-partition.</p>`
      )
    }
  ],
  diagram:
` Instance telemetry
   cluster c1 (europe-west1-b, SSD, 3 nodes)  <== async replication ==>  cluster c2 (europe-west4-a)
   app profiles: ingest -> c1 (single-cluster, transactional writes)
                 serving -> any (multi-cluster, auto failover)

 Table events (rows sorted by key, split into tablets)
   row key                          | stats:temp | stats:hum | raw:payload
   device#a17#9223370271010000000   | 21.5 @t3   | 40 @t3    |
   device#a17#9223370271010060000   | 21.4 @t2   | 41 @t2    | {...}
   device#b02#9223370271010000000   | 19.0 @t3   |           |
        ^ field promotion   ^ reverse timestamp: newest first

 tablet 1: device#a..   tablet 2: device#b..   tablet 3: device#c..   (each served by one node)
 BAD key:  2026-12-13T10:00#device#a17  -> every write hits the last tablet`,
  handsOn: [
    { cmd: "cbt -instance=telemetry ls events", what: t("List the column families of a table and their garbage-collection policies.", "מציג את ה-column families של טבלה ואת מדיניות ה-garbage collection שלהם.") },
    { cmd: "cbt -instance=telemetry count events", what: t("Count rows (a full scan: run it on a small table or a batch cluster, not on serving).", "סופר שורות (סריקה מלאה: תריץ על טבלה קטנה או על cluster של batch, לא על ה-serving).") },
    { cmd: "gcloud bigtable app-profiles create ingest --instance=telemetry --route-to=telemetry-c1 --transactional-writes", what: t("Create a single-cluster profile that allows CheckAndMutate and ReadModifyWrite.", "יוצר profile מסוג single-cluster שמאפשר CheckAndMutate ו-ReadModifyWrite.") },
    { cmd: "gcloud bigtable clusters create telemetry-c2 --instance=telemetry --zone=europe-west4-a --autoscaling-min-nodes=1 --autoscaling-max-nodes=10 --autoscaling-cpu-target=60", what: t("Add a second cluster in another region to turn on replication.", "מוסיף cluster שני ב-region אחר כדי להפעיל replication.") },
    { cmd: "gcloud bigtable clusters list --instances=telemetry", what: t("Check node counts, storage type and zones of every cluster before and after a load test.", "בודק את מספר ה-nodes, סוג ה-storage וה-zones של כל cluster לפני ואחרי load test.") }
  ],
  mnemonic: t(
    "\"The key is the query.\" Promote fields, reverse time, never lead with time. One row is atomic, nothing else. Single-cluster for transactions, multi-cluster for availability.",
    "\"המפתח הוא השאילתה.\" Field promotion, זמן הפוך, אף פעם לא להתחיל בזמן. שורה אחת אטומית, ושום דבר מעבר. Single-cluster לטרנזקציות, multi-cluster לזמינות."
  ),
  pitfalls: [
    t("A row key that starts with a timestamp or sequential id: all writes land on one tablet and one node, whatever the cluster size. Key Visualizer shows it as a bright diagonal.", "Row key שמתחיל ב-timestamp או ב-id עוקב: כל הכתיבות נוחתות על tablet אחד ו-node אחד, לא משנה כמה גדול ה-cluster. ב-Key Visualizer זה נראה כאלכסון בהיר."),
    t("Using a multi-cluster app profile for read-after-write flows or for CheckAndMutate: replication is eventual and single-row transactions are refused. Route those through a single-cluster profile.", "להשתמש ב-app profile מסוג multi-cluster לזרימות של read-after-write או ל-CheckAndMutate: ה-replication הוא eventual וטרנזקציות של שורה אחת נדחות. תנתב אותן דרך profile מסוג single-cluster."),
    t("Expecting GC policies to hide old data immediately: garbage collection is asynchronous, so add timestamp or cells-per-column filters to reads.", "לצפות שמדיניות GC תסתיר דאטה ישן מיד: ה-garbage collection אסינכרוני, אז תוסיף לקריאות filters של timestamp או של מספר cells לעמודה."),
    t("Choosing Bigtable for a few GB of data or ad-hoc queries: you pay for nodes 24/7 and still can't query by anything but the key.", "לבחור Bigtable בשביל כמה GB של דאטה או לשאילתות אד-הוק: משלמים על nodes 24/7 ועדיין אי אפשר לשאול לפי שום דבר חוץ מהמפתח.")
  ],
  interview: [
    { q: t("Design the Bigtable row key for 2 million IoT devices sending a reading every 10 seconds, where the app shows the last hour of one device and a daily report scans all devices for one day.", "תתכנן row key ב-Bigtable ל-2 מיליון מכשירי IoT ששולחים קריאה כל 10 שניות, כשהאפליקציה מציגה את השעה האחרונה של מכשיר אחד ודוח יומי סורק את כל המכשירים ליום אחד."),
      a: t("Load is 200,000 writes/s, roughly 15-20 SSD nodes at 60% CPU. Key: <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code>: writes spread across all devices, the last hour of one device is a prefix scan of 360 rows, newest first. The daily report doesn't need a time-first key (that would be a hotspot); run it as a batch scan with Data Boost or on a separate cluster via its own app profile, filtering by timestamp, or export to BigQuery and report there. Put readings in one family with maxage=90d, and keep a separate 'latest' row or table per device if the dashboard only needs current values.", "העומס הוא 200,000 כתיבות בשנייה, בערך 15-20 nodes של SSD ב-60% CPU. המפתח: <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code>: הכתיבות מתפזרות על כל המכשירים, והשעה האחרונה של מכשיר היא prefix scan של 360 שורות, מהחדשה לישנה. הדוח היומי לא צריך מפתח שמתחיל בזמן (זה היה hotspot); מריצים אותו כ-batch scan עם Data Boost או על cluster נפרד דרך app profile משלו, עם filter לפי timestamp, או עושים export ל-BigQuery ומפיקים את הדוח שם. את הקריאות שמים ב-family אחד עם maxage=90d, ושומרים שורה או טבלת 'latest' נפרדת לכל מכשיר אם ה-dashboard צריך רק ערכים נוכחיים.") },
    { q: t("Your Bigtable cluster shows 30% average CPU but p99 latency is terrible. What's going on?", "ב-cluster של Bigtable שלך ה-CPU הממוצע הוא 30% אבל ה-p99 latency נוראי. מה קורה?"),
      a: t("Average hides a hot node. Check the 'CPU utilization of the hottest node' metric and Key Visualizer: a hot key range (sequential keys, a popular row, a tenant much bigger than others) is pinned to one node. Also check for large rows (scans of 100 MB+ rows), many cell versions without GC, or a batch job scanning on the serving cluster. Fix the key design or split the hot row, isolate batch traffic with app profiles or Data Boost; adding nodes alone won't help.", "הממוצע מסתיר node חם. בודקים את המדד 'CPU utilization of the hottest node' ואת Key Visualizer: טווח מפתחות חם (מפתחות עוקבים, שורה פופולרית, tenant שגדול בהרבה מהשאר) נעוץ ב-node אחד. בודקים גם שורות גדולות (סריקות של שורות מעל 100 MB), הרבה גרסאות של cells בלי GC, או batch job שסורק על ה-cluster שמשרת. מתקנים את תכנון המפתח או מפצלים את השורה החמה, ומבודדים תעבורת batch עם app profiles או Data Boost; הוספת nodes לבד לא תעזור.") },
    { q: t("When would you pick Bigtable over Spanner, given both scale horizontally?", "מתי תבחר Bigtable על פני Spanner, כששניהם עושים scale אופקי?"),
      a: t("Bigtable when the workload is very high-volume key or range access without relational needs: time series, events, features, where you want the lowest cost per operation, sparse wide rows, and can live with single-row atomicity and eventually consistent replicas. Spanner when you need SQL, secondary indexes, joins, multi-row ACID transactions and strong consistency across regions, and can pay more per operation for it.", "Bigtable כשה-workload הוא גישה בנפח גבוה מאוד לפי מפתח או טווח בלי צרכים רלציוניים: time series, events, features, כשאתה רוצה את העלות הנמוכה ביותר לפעולה, שורות רחבות ודלילות, ויכול לחיות עם אטומיות של שורה אחת ו-replicas שהם eventually consistent. Spanner כשצריך SQL, secondary indexes, joins, טרנזקציות ACID על כמה שורות ו-strong consistency בין regions, ומוכן לשלם על זה יותר לכל פעולה.") }
  ],
  quiz: [
    { q: t("Which row key causes a write hotspot for sensor data?", "איזה row key גורם ל-hotspot של כתיבות בדאטה של חיישנים?"),
      options: [t("<code>sensor#&lt;sensorId&gt;#&lt;reverseTs&gt;</code>", "<code>sensor#&lt;sensorId&gt;#&lt;reverseTs&gt;</code>"), t("<code>&lt;hash(sensorId) % 8&gt;#sensor#&lt;sensorId&gt;#&lt;ts&gt;</code>", "<code>&lt;hash(sensorId) % 8&gt;#sensor#&lt;sensorId&gt;#&lt;ts&gt;</code>"), t("<code>tenant#&lt;tenantId&gt;#sensor#&lt;sensorId&gt;#&lt;reverseTs&gt;</code>", "<code>tenant#&lt;tenantId&gt;#sensor#&lt;sensorId&gt;#&lt;reverseTs&gt;</code>"), t("<code>&lt;timestamp&gt;#sensor#&lt;sensorId&gt;</code>", "<code>&lt;timestamp&gt;#sensor#&lt;sensorId&gt;</code>")],
      answer: 3,
      explain: t("Rows are globally sorted by key, so a key that starts with the current time sends every write to the last tablet. Lead with a spread-out field.", "השורות ממוינות גלובלית לפי מפתח, אז מפתח שמתחיל בזמן הנוכחי שולח כל כתיבה ל-tablet האחרון. תתחיל בשדה שמתפזר.") },
    { q: t("A service uses CheckAndMutate through a multi-cluster app profile. What happens?", "שירות משתמש ב-CheckAndMutate דרך app profile מסוג multi-cluster. מה קורה?"),
      options: [t("It works but with higher latency", "זה עובד, אבל עם latency גבוה יותר"), t("It's rejected: single-row transactions need single-cluster routing", "זה נדחה: טרנזקציות של שורה אחת דורשות single-cluster routing"), t("It becomes a multi-row transaction", "זה הופך לטרנזקציה על כמה שורות"), t("It's applied on every cluster synchronously", "זה מבוצע בכל ה-clusters באופן סינכרוני")],
      answer: 1,
      explain: t("Single-row transactions are never allowed with multi-cluster routing; create a single-cluster profile with transactional writes enabled.", "טרנזקציות של שורה אחת אף פעם לא מותרות עם multi-cluster routing; יוצרים profile מסוג single-cluster עם transactional writes.") },
    { q: t("Roughly how many 1 KB row writes per second does one SSD Bigtable node handle, per Google's starting estimate?", "בערך כמה כתיבות של שורות בגודל 1 KB בשנייה node אחד של SSD ב-Bigtable מטפל, לפי הערכת הפתיחה של Google?"),
      options: [t("500", "500"), t("1,000", "1,000"), t("up to 14,000", "עד 14,000"), t("1,000,000", "1,000,000")],
      answer: 2,
      explain: t("As of 2026: SSD up to 14,000 writes or 17,000 reads per second per node; HDD reads are only about 500/s. Treat these as starting points and load test.", "נכון ל-2026: SSD עד 14,000 כתיבות או 17,000 קריאות בשנייה ל-node; ב-HDD הקריאות הן רק בערך 500 בשנייה. אלה נקודות פתיחה, ותריץ load test.") },
    { q: t("You need ad-hoc SQL over a year of events with filters on any column. Best fit?", "אתה צריך SQL אד-הוק על שנה של events עם filters על כל עמודה. מה הכי מתאים?"),
      options: [t("BigQuery", "BigQuery"), t("Bigtable with more column families", "Bigtable עם יותר column families"), t("Firestore with composite indexes", "Firestore עם composite indexes"), t("Bigtable with HDD storage", "Bigtable עם HDD storage")],
      answer: 0,
      explain: t("Bigtable can only seek by row key; arbitrary filters mean full scans. BigQuery is the columnar, serverless engine for ad-hoc analytics.", "Bigtable יכול לחפש רק לפי row key; פילטרים שרירותיים פירושם סריקות מלאות. BigQuery הוא המנוע ה-columnar וה-serverless לאנליטיקה אד-הוק.") }
  ],
  related: ["db-wide-column-kv", "db-storage-engines", "db-time-series", "db-olap-columnar", "sd-counters-and-hot-keys", "db-sharding", "db-replication", "cloud-big3-services-compare", "gcp-spanner", "gcp-firestore"]
});

})();
