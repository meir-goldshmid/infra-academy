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
  intro: t(
`<p>The shop is opening in a second region, and the orders database is one large primary that is already busy at noon. Somebody suggests Spanner: "it's SQL, it scales, and it survives losing a region". You migrate the orders table in a test project, keep the old <code>AUTO_INCREMENT</code> id, and start the load test. Inserts stop growing after a while. You add nodes, and nothing changes.</p>
<p>Spanner did scale. The key sent every insert to the same place. In this lesson we'll see how Spanner divides data between servers, why the primary key decides whether adding nodes helps, and what you pay for surviving a region. By the end you'll be able to choose a configuration, design a schema that spreads writes, and say when a regular Postgres is the better answer.</p>`,
`<p>החנות נפתחת ב-region שני, וה-database של ההזמנות הוא primary אחד גדול שכבר עמוס בצהריים. מישהו מציע Spanner: "זה SQL, זה גדל, וזה שורד אובדן של region". אתה מעביר את טבלת ההזמנות לפרויקט בדיקה, משאיר את ה-id הישן מסוג <code>AUTO_INCREMENT</code>, ומריץ load test. קצב ה-inserts מפסיק לגדול אחרי זמן מה. אתה מוסיף nodes, ושום דבר לא משתנה.</p>
<p>Spanner דווקא גדל. ה-key שלח כל insert לאותו מקום. בשיעור הזה נראה איך Spanner מחלק מידע בין שרתים, למה ה-primary key קובע אם הוספת nodes תעזור, ומה המחיר של לשרוד אובדן של region. בסוף תדע לבחור קונפיגורציה, לתכנן schema שמפזר כתיבות, ולהגיד מתי Postgres רגיל הוא התשובה הטובה יותר.</p>`
  ),
  analogy: t(
    "Spanner is a national bank with branches in several cities that all keep the same ledger. Every account lives in one drawer (a split), and each drawer has copies in several branches that vote before a change counts. The branches' clocks are GPS-synced and the bank knows exactly how wrong they can be, so it simply waits out that tiny doubt before stamping a deposit: anyone who looks afterwards, anywhere, sees it. The catch: if you number every new account 1, 2, 3, all new accounts land in the last drawer and one clerk does all the work.",
    "Spanner הוא בנק ארצי עם סניפים בכמה ערים שכולם מחזיקים את אותו ספר חשבונות. כל חשבון נמצא במגירה אחת (split), ולכל מגירה יש עותקים בכמה סניפים שמצביעים לפני ששינוי נחשב. השעונים בסניפים מסונכרנים ל-GPS והבנק יודע בדיוק בכמה הם יכולים לטעות, אז הוא פשוט מחכה את הספק הקטן הזה לפני שהוא מחתים הפקדה: כל מי שמסתכל אחרי זה, מכל מקום, רואה אותה. הקאץ': אם תמספר כל חשבון חדש 1, 2, 3, כל החשבונות החדשים נוחתים במגירה האחרונה ופקיד אחד עושה את כל העבודה."
  ),
  sections: [
    {
      h: t("SQL that shards itself", "SQL שמבצע sharding לעצמו"),
      body: t(
`<p>Spanner is Google's distributed SQL database. You get tables, schemas, joins, secondary indexes and ACID transactions. Underneath, the rows are cut into <strong>splits</strong>, which are continuous ranges of keys, and the splits move between servers as load and size change. Each split has replicas in several zones or regions, and they agree on every write with an algorithm called Paxos.</p>
<p>That design gives you three things. The first is <strong>external consistency</strong>, also called strict serializability. If transaction T1 commits before T2 starts, every reader in every region sees T1 before T2. You never write something and then fail to read it from a replica. How Google does this with synchronized clocks (TrueTime and commit wait) is explained in <a href="#/lesson/staff-time-ordering">Time & Ordering</a>.</p>
<p>The second is <strong>consistent snapshots without locks</strong>. A read-only transaction reads the whole database as it was at one moment and doesn't block writers, so backups, exports and analytics see a true point in time. The third is <strong>growth with SQL</strong>. You add compute and the splits spread out, with no resharding project and no map of shards in your code.</p>
<p>Use it when relational data and transactions outgrow one primary, in write throughput or with storage in the tens of TB. Use it also when you need failover across zones or regions with no lost data (RPO 0). Payments, ledgers, inventory, the user accounts of a global app and gaming state are typical.</p>
<p>Don't use it when one Cloud SQL or AlloyDB primary will be enough for years. That's cheaper, and it comes with all the Postgres extensions. Analytics belongs in BigQuery, a huge append-only time series in Bigtable, and a mobile app that needs offline sync in Firestore.</p>
<blockquote>💡 One line: pick Cloud SQL/AlloyDB instead when one writer is enough; pick Spanner when you need SQL plus horizontal write scale or regional failover with zero data loss.</blockquote>
<p>Suppose you do need it. The first screen asks for a configuration, and it can multiply the price.</p>`,
`<p>Spanner הוא ה-database המבוזר של Google שמדבר SQL. אתה מקבל טבלאות, schemas, joins, secondary indexes וטרנזקציות ACID. מתחת לפני השטח השורות נחתכות ל-<strong>splits</strong>, שהם טווחים רציפים של keys, וה-splits עוברים בין שרתים כשהעומס והגודל משתנים. לכל split יש replicas בכמה zones או regions, והם מסכימים על כל כתיבה בעזרת אלגוריתם בשם Paxos.</p>
<p>העיצוב הזה נותן לך שלושה דברים. הראשון הוא <strong>external consistency</strong>, שנקרא גם strict serializability. אם טרנזקציה T1 עשתה commit לפני ש-T2 התחילה, כל מי שקורא בכל region רואה את T1 לפני T2. לא יקרה שכתבת משהו ולא הצלחת לקרוא אותו מ-replica. איך Google עושה את זה עם שעונים מסונכרנים (TrueTime ו-commit wait) מוסבר בשיעור <a href="#/lesson/staff-time-ordering">זמן וסדר</a>.</p>
<p>השני הוא <strong>snapshots עקביים בלי locks</strong>. טרנזקציית read-only קוראת את כל ה-database כמו שהוא היה ברגע אחד ולא חוסמת כותבים, ולכן גיבויים, exports ו-analytics רואים נקודת זמן אמיתית. השלישי הוא <strong>גדילה עם SQL</strong>. מוסיפים compute וה-splits מתפזרים, בלי פרויקט של resharding ובלי מפה של shards בקוד שלך.</p>
<p>השתמש בו כשמידע רלציוני וטרנזקציות כבר לא נכנסים ב-primary אחד, מבחינת קצב כתיבה או כשהאחסון מגיע לעשרות TB. השתמש בו גם כשצריך failover בין zones או regions בלי לאבד מידע (RPO 0). תשלומים, ספרי חשבונות, מלאי, חשבונות משתמשים של אפליקציה גלובלית ו-state של משחקים הם שימושים טיפוסיים.</p>
<p>אל תשתמש בו כש-primary אחד של Cloud SQL או AlloyDB יספיק לשנים. זה זול יותר, ומגיע עם כל ה-extensions של Postgres. Analytics שייך ל-BigQuery, time series ענק של הוספות בלבד שייך ל-Bigtable, ואפליקציית מובייל שצריכה סנכרון offline שייכת ל-Firestore.</p>
<blockquote>💡 בשורה אחת: אם writer אחד מספיק, תבחר Cloud SQL או AlloyDB; אם צריך SQL עם write scale אופקי או failover בין regions בלי לאבד דאטה, תבחר Spanner.</blockquote>
<p>נניח שאתה באמת צריך אותו. המסך הראשון מבקש configuration, והוא יכול להכפיל את המחיר כמה פעמים.</p>`
      )
    },
    {
      h: t("What you buy: a configuration, compute and an edition", "מה קונים: configuration, compute ו-edition"),
      body: t(
`<p>An <strong>instance</strong> holds two things, the configuration (where the replicas live) and the compute, and up to 100 databases share it. Read the configurations as answers to one question, what may fail without stopping us:</p>
<table>
<tr><th>Instance config</th><th>Replicas</th><th>SLA (as of 2026)</th><th>Typical use</th></tr>
<tr><td>Regional (e.g. <code>regional-europe-west1</code>)</td><td>3 read-write replicas in 3 zones of one region</td><td>99.99%</td><td>Most apps; lowest write latency (a few ms)</td></tr>
<tr><td>Dual-region</td><td>Replicas in 2 regions of the same country</td><td>99.999%</td><td>Data residency plus regional failover</td></tr>
<tr><td>Multi-region (e.g. <code>nam6</code>, <code>eur5</code>, <code>nam-eur-asia1</code>)</td><td>Read-write replicas in 2 regions + a witness region, optional read-only replicas</td><td>99.999%</td><td>Survive a region loss with RPO 0; writes pay a cross-region quorum</td></tr>
</table>
<p>Each step down the table survives more, and pays for it on every write. In a multi-region setup, a write waits until replicas in different regions agree.</p>
<p><strong>Compute</strong> is bought in processing units (PU), and 1 node is 1,000 PU. Below one node you buy steps of 100, and above it steps of 1,000. Compute also limits storage: 1,024 GiB per 100 PU below one node, 10 TiB per node above. Keep the CPU of high-priority work under <strong>65% in a regional instance</strong> and under <strong>45% per region in a multi-region one</strong>. The unused part is what absorbs the load when a zone or a region is lost.</p>
<p>Then comes the <strong>edition</strong>. As of 2026 the choice is mostly made by the configuration you need, so look at the middle column:</p>
<table>
<tr><th>Edition</th><th>Configs</th><th>Adds</th></tr>
<tr><td>Standard</td><td>Regional only</td><td>GoogleSQL + PostgreSQL dialects, backups, 7-day PITR, open-source autoscaler</td></tr>
<tr><td>Enterprise</td><td>Regional + read-only replicas</td><td>Managed autoscaler, Spanner Graph, full-text and vector search, incremental backups, tiered storage, columnar engine</td></tr>
<tr><td>Enterprise Plus</td><td>Regional, dual-region, multi-region</td><td>Everything above + geo-partitioning; the only edition with the 99.999% configs</td></tr>
</table>
<p>If you need 99.999%, you need Enterprise Plus. If you need the managed autoscaler, start from Enterprise.</p>
<p>A few limits shape the way you write code. The first one catches almost everybody:</p>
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
<p>The 80,000 counts <em>cells</em>, and it counts them again for the indexes. Updating 4 columns in 5,000 rows, on a table with 3 indexes on those columns, is far more than 5,000. Large backfills use <strong>Partitioned DML</strong>, which runs separately on each split. It has no global limit, but it isn't atomic as a whole.</p>
<p>None of this explains the load test yet. For that we have to look at the key.</p>`,
`<p><strong>Instance</strong> מחזיק שני דברים, את ה-configuration (איפה ה-replicas נמצאים) ואת ה-compute, ועד 100 databases חולקים אותו. קרא את ה-configurations כתשובות לשאלה אחת, מה יכול ליפול בלי לעצור אותנו:</p>
<table>
<tr><th>Instance config</th><th>Replicas</th><th>SLA (נכון ל-2026)</th><th>שימוש טיפוסי</th></tr>
<tr><td>Regional (למשל <code>regional-europe-west1</code>)</td><td>3 replicas של read-write ב-3 zones של region אחד</td><td>99.99%</td><td>רוב האפליקציות; ה-write latency הכי נמוך (ms בודדות)</td></tr>
<tr><td>Dual-region</td><td>Replicas ב-2 regions באותה מדינה</td><td>99.999%</td><td>Data residency יחד עם failover בין regions</td></tr>
<tr><td>Multi-region (למשל <code>nam6</code>, <code>eur5</code>, <code>nam-eur-asia1</code>)</td><td>Replicas של read-write ב-2 regions ועוד witness region, ו-read-only replicas לפי בחירה</td><td>99.999%</td><td>שורד אובדן region עם RPO 0; כתיבות משלמות quorum בין regions</td></tr>
</table>
<p>כל צעד למטה בטבלה שורד יותר, ומשלם על זה בכל כתיבה. ב-multi-region כתיבה מחכה עד ש-replicas ב-regions שונים מסכימים.</p>
<p><strong>Compute</strong> קונים ב-processing units (PU), ו-node אחד הוא 1,000 PU. מתחת ל-node אחד קונים בצעדים של 100, ומעליו בצעדים של 1,000. ה-compute גם מגביל את האחסון: 1,024 GiB לכל 100 PU מתחת ל-node אחד, ו-10 TiB לכל node מעליו. שמור על ה-CPU של עבודה בעדיפות גבוהה מתחת ל-<strong>65% ב-instance אזורי</strong>, ומתחת ל-<strong>45% בכל region ב-multi-region</strong>. החלק הפנוי הוא מה שסופג את העומס כש-zone או region נופלים.</p>
<p>אחר כך מגיע ה-<strong>edition</strong>. נכון ל-2026, הבחירה נקבעת בעיקר לפי ה-configuration שאתה צריך, ולכן הסתכל על העמודה האמצעית:</p>
<table>
<tr><th>Edition</th><th>Configs</th><th>מה מוסיף</th></tr>
<tr><td>Standard</td><td>Regional בלבד</td><td>הדיאלקטים GoogleSQL ו-PostgreSQL, גיבויים, PITR של 7 ימים, autoscaler בקוד פתוח</td></tr>
<tr><td>Enterprise</td><td>Regional ועוד read-only replicas</td><td>Managed autoscaler, Spanner Graph, חיפוש full-text ו-vector, incremental backups, tiered storage, columnar engine</td></tr>
<tr><td>Enterprise Plus</td><td>Regional, dual-region, multi-region</td><td>כל מה שלמעלה ועוד geo-partitioning; ה-edition היחיד עם ה-configs של 99.999%</td></tr>
</table>
<p>אם צריך 99.999%, צריך Enterprise Plus. אם צריך את ה-managed autoscaler, מתחילים מ-Enterprise.</p>
<p>כמה מגבלות משפיעות על הדרך שבה כותבים קוד. הראשונה תופסת כמעט את כולם:</p>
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
<p>המספר 80,000 סופר <em>cells</em>, וסופר אותם שוב בשביל ה-indexes. עדכון של 4 עמודות ב-5,000 שורות, בטבלה עם 3 indexes על העמודות האלה, הוא הרבה יותר מ-5,000. Backfills גדולים משתמשים ב-<strong>Partitioned DML</strong>, שרץ בנפרד על כל split. אין לו מגבלה כוללת, אבל הוא לא אטומי כמכלול.</p>
<p>כל זה עוד לא מסביר את ה-load test. בשביל זה צריך להסתכל על ה-key.</p>`
      )
    },
    {
      h: t("The key decides where a write goes", "ה-key קובע לאן כתיבה הולכת"),
      body: t(
`<p>Rows are stored sorted by primary key and cut into ranges, so <strong>the primary key is your sharding key</strong>. A key that always grows, such as an auto-increment number, a timestamp or a Snowflake-style id that starts with the time, puts every new row at the end. The end is one split, served by one server, which reaches 100% while the others idle. That's our load test. New nodes had nothing to do.</p>
<p>The fix is a key that jumps around. There are three good ways:</p>
<ul>
<li><strong>UUIDv4</strong> (<code>GENERATE_UUID()</code>) in a <code>STRING(36)</code>. Not UUIDv7, which is ordered by time on purpose.</li>
<li><strong>A bit-reversed sequence</strong>, when you need <code>INT64</code> ids. The sequence counts up, but the stored value has its bits reversed, so neighbours land far apart.</li>
<li><strong>A natural prefix with many values</strong>, such as <code>CustomerId</code>, when you always read by it.</li>
</ul>
<p>An <strong>index</strong> is also a table, sorted by its own columns, so it follows the same rule. An index on <code>CreatedAt</code> alone is a hotspot. Put <code>CustomerId</code> before <code>CreatedAt</code>, or add a shard column.</p>
<p>Here is a schema for the shop. Find the UUID, the sequence and the line that begins with <code>INTERLEAVE</code>:</p>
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
<p>Customers are spread by UUID, and each order's key starts with its customer. <strong>Interleaving</strong> goes one step further and stores the orders physically next to the customer's row. "A customer with all orders" becomes one local read, and a transaction on one customer touches one split. Use it only when the child is almost always read through its parent.</p>
<p>You also choose a <strong>dialect</strong> per database, GoogleSQL or PostgreSQL, and it can't be changed. The PostgreSQL dialect speaks Postgres syntax and works with Postgres drivers through PGAdapter. It isn't Postgres, though: there are no extensions and no triggers, and the locking is Spanner's own.</p>
<p>Reading has choices too, and they decide how far a read travels:</p>
<table>
<tr><th>Mode</th><th>What you get</th><th>Use for</th></tr>
<tr><td>Read-write transaction</td><td>Locks, serializable, may abort and retry</td><td>Read-then-write logic; keep it short</td></tr>
<tr><td>Read-only transaction / strong read</td><td>Latest data, no locks; may wait for the leader</td><td>Reads that must see the last commit</td></tr>
<tr><td>Stale read (exact or bounded staleness, e.g. 15 s)</td><td>Served by the nearest replica, no leader round trip</td><td>Dashboards, feeds, global reads in multi-region</td></tr>
<tr><td>Data Boost</td><td>Separate serverless compute for big scans</td><td>Analytics and exports without hurting OLTP</td></tr>
</table>
<p>The third row is the most useful in a multi-region instance. If a screen may show data that's 15 seconds old, the nearest replica can answer it.</p>
<p>Finally, <strong>change streams</strong> record every insert, update and delete, and keep them for 1 to 30 days (7 by default). You read them with the Dataflow connector or the Debezium-based Kafka connector. That's the standard way to feed BigQuery, a cache or events without writing twice from your code.</p>
<p>Let's create all of this.</p>`,
`<p>השורות נשמרות ממוינות לפי primary key ונחתכות לטווחים, ולכן <strong>ה-primary key הוא ה-sharding key שלך</strong>. Key שתמיד גדל, כמו מספר auto-increment, timestamp או id בסגנון Snowflake שמתחיל בזמן, שם כל שורה חדשה בסוף. הסוף הוא split אחד, ששרת אחד מגיש, והוא מגיע ל-100% בזמן שהאחרים בטלים. זה ה-load test שלנו. ל-nodes החדשים לא היה מה לעשות.</p>
<p>התיקון הוא key שקופץ ממקום למקום. יש שלוש דרכים טובות:</p>
<ul>
<li><strong>UUIDv4</strong> (<code>GENERATE_UUID()</code>) בתוך <code>STRING(36)</code>. לא UUIDv7, שמסודר לפי זמן בכוונה.</li>
<li><strong>Bit-reversed sequence</strong>, כשצריך ids מסוג <code>INT64</code>. ה-sequence סופר כלפי מעלה, אבל הביטים של הערך שנשמר הפוכים, ולכן שכנים נוחתים רחוק זה מזה.</li>
<li><strong>Prefix טבעי עם הרבה ערכים</strong>, כמו <code>CustomerId</code>, כשתמיד קוראים לפיו.</li>
</ul>
<p>גם <strong>index</strong> הוא טבלה, ממוינת לפי העמודות שלו, ולכן אותו כלל חל עליו. Index על <code>CreatedAt</code> לבד הוא hotspot. שים את <code>CustomerId</code> לפני <code>CreatedAt</code>, או הוסף עמודת shard.</p>
<p>הנה schema לחנות. מצא את ה-UUID, את ה-sequence ואת השורה שמתחילה ב-<code>INTERLEAVE</code>:</p>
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
<p>הלקוחות מפוזרים לפי UUID, וה-key של כל הזמנה מתחיל בלקוח שלה. <strong>Interleaving</strong> הולך צעד נוסף ושומר את ההזמנות פיזית ליד השורה של הלקוח. "לקוח עם כל ההזמנות" הופך לקריאה מקומית אחת, וטרנזקציה על לקוח אחד נוגעת ב-split אחד. השתמש בזה רק כשקוראים את הטבלה הבת כמעט תמיד דרך ההורה.</p>
<p>לכל database בוחרים גם <strong>דיאלקט</strong>, GoogleSQL או PostgreSQL, ואי אפשר לשנות אותו. הדיאלקט של PostgreSQL מבין syntax של Postgres ועובד עם drivers של Postgres דרך PGAdapter. אבל זה לא Postgres: אין extensions ואין triggers, וה-locking הוא של Spanner.</p>
<p>גם בקריאה יש בחירות, והן קובעות כמה רחוק הקריאה נוסעת:</p>
<table>
<tr><th>מצב</th><th>מה מקבלים</th><th>למה זה טוב</th></tr>
<tr><td>טרנזקציית read-write</td><td>Locks, serializable, יכולה לקבל abort ו-retry</td><td>לוגיקה של קריאה ואז כתיבה; תשמור אותה קצרה</td></tr>
<tr><td>טרנזקציית read-only או strong read</td><td>הדאטה האחרון, בלי locks; לפעמים מחכה ל-leader</td><td>קריאות שחייבות לראות את ה-commit האחרון</td></tr>
<tr><td>Stale read (exact או bounded staleness, למשל 15 שניות)</td><td>מוגש מה-replica הקרוב, בלי סיבוב ל-leader</td><td>Dashboards, פידים, קריאות גלובליות ב-multi-region</td></tr>
<tr><td>Data Boost</td><td>Compute נפרד ו-serverless לסריקות גדולות</td><td>אנליטיקה ו-exports בלי לפגוע ב-OLTP</td></tr>
</table>
<p>השורה השלישית היא השימושית ביותר ב-multi-region. אם מסך יכול להראות מידע בן 15 שניות, ה-replica הקרוב יכול לענות.</p>
<p>ולבסוף, <strong>change streams</strong> רושמים כל insert, update ו-delete, ושומרים אותם בין יום אחד ל-30 יום (7 כברירת מחדל). קוראים אותם עם ה-connector של Dataflow או עם ה-Kafka connector שמבוסס על Debezium. זאת הדרך המקובלת להזין את BigQuery, cache או events בלי לכתוב פעמיים מהקוד שלך.</p>
<p>בוא ניצור את כל זה.</p>`
      )
    },
    {
      h: t("From an empty project to a payment", "מפרויקט ריק ועד תשלום"),
      body: t(
`<p>We'll start small, with 300 PU in one region. Follow the order of the commands: an instance, a database from a schema file, a query, a longer history, a backup:</p>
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
<p><code>version_retention_period</code> is the setting to copy into every production database. The default history is one hour, and most mistakes are discovered later than that.</p>
<p>In production the instance should come from code. This Terraform version moves to the Enterprise edition, because the managed autoscaler requires it. Note the 65 in the targets, the limit from the previous section:</p>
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
<p>Now the application. The code moves money in a read-write transaction and then does a stale read. As you read <code>pay</code>, ask what would happen if it ran twice:</p>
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
    top = list(snap.execute_sql("SELECT CustomerId, Total FROM Orders ORDER BY Total DESC LIMIT 10"))</pre>
<p>It may well run twice. When two transactions conflict, one gets <code>ABORTED</code> and the client library runs the function again. The database part is safe, because the first attempt was rolled back. A call to a payment provider inside that function would not be, so keep side effects out of it. The last lines read the top orders as they were 15 seconds ago, without locks and without going to the leader.</p>
<p>The code works. The next questions are who may run it, and what happens when something breaks.</p>`,
`<p>נתחיל בקטן, עם 300 PU ב-region אחד. עקוב אחרי סדר הפקודות: instance, database מקובץ schema, query, היסטוריה ארוכה יותר, גיבוי:</p>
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
<p>את <code>version_retention_period</code> כדאי להעתיק לכל database בפרודקשן. ההיסטוריה כברירת מחדל היא שעה, ורוב הטעויות מתגלות מאוחר יותר.</p>
<p>בפרודקשן ה-instance צריך להגיע מקוד. הגרסה הזאת ב-Terraform עוברת ל-edition בשם Enterprise, כי ה-managed autoscaler דורש אותו. שים לב ל-65 ב-targets, המגבלה מהחלק הקודם:</p>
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
<p>עכשיו האפליקציה. הקוד מעביר כסף בטרנזקציית read-write ואחר כך עושה stale read. כשאתה קורא את <code>pay</code>, שאל את עצמך מה יקרה אם היא תרוץ פעמיים:</p>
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
    top = list(snap.execute_sql("SELECT CustomerId, Total FROM Orders ORDER BY Total DESC LIMIT 10"))</pre>
<p>יש סיכוי טוב שהיא באמת תרוץ פעמיים. כששתי טרנזקציות מתנגשות, אחת מקבלת <code>ABORTED</code> וה-client library מריצה את הפונקציה שוב. החלק של ה-database בטוח, כי הניסיון הראשון בוטל ב-rollback. קריאה לספק תשלומים מתוך הפונקציה לא הייתה בטוחה, ולכן השאר side effects מחוץ לה. השורות האחרונות קוראות את ההזמנות הגדולות כמו שהיו לפני 15 שניות, בלי locks ובלי לפנות ל-leader.</p>
<p>הקוד עובד. השאלות הבאות הן מי רשאי להריץ אותו, ומה קורה כשמשהו נשבר.</p>`
      )
    },
    {
      h: t("Access, recovery and the bill", "גישה, שחזור והחשבון"),
      body: t(
`<p>There are no database passwords. The application authenticates with a service account (Workload Identity on GKE, the attached account on Cloud Run), and an IAM role decides what it may do: <code>roles/spanner.databaseUser</code> to read and write, <code>databaseReader</code> only to read. Grant them on the <em>database</em> and not on the project. When several teams share a database, <strong>fine-grained access control</strong> adds database roles with <code>GRANT</code> per table and column.</p>
<p>Spanner is a Google API (<code>spanner.googleapis.com</code>) and not an IP in your VPC. Reach it privately through Private Google Access or a Private Service Connect endpoint, and put the project in a <strong>VPC Service Controls</strong> perimeter so that stolen credentials can't export data from outside. Data is encrypted by default. CMEK (a Cloud KMS key per database, one per region in multi-region) is there for compliance. Turn on Data Access audit logs for sensitive databases.</p>
<p>For scaling, splits move by themselves and you add compute. The <strong>managed autoscaler</strong> (Enterprise and up) moves PU between a minimum and a maximum, by high-priority CPU and storage. On Standard you can run the open-source autoscaler. Scaling up is fast, but prepare for launches anyway, and remember that more nodes don't fix a hot key.</p>
<p>Two kinds of failure need two kinds of protection. The loss of a zone, or of a region in the larger configurations, is handled by the configuration itself, with RPO 0 and no failover command. <em>Your own</em> mistakes need history. PITR goes back up to 7 days and lets you read or export the database as it was. Backups last up to 1 year, can be scheduled, and can be copied to another region for DR. A restore always creates a new database.</p>
<p>In the bill, compute (PU-hours, priced by edition and configuration) is usually the largest part. Then come storage per GB-month, backups and egress between regions. Committed use discounts give 20% for 1 year and 40% for 3 years. These surprises repeat:</p>
<ul>
<li>A development instance runs on 1 node 24/7, when 100 PU would do.</li>
<li>Multi-region is chosen "for safety". It costs several times the compute of regional, and writes are slower.</li>
<li>The instance is sized for the peak, because nobody turned on autoscaling.</li>
<li>Every secondary index and change stream adds storage and work on each write.</li>
</ul>
<p>Set alerts on high-priority CPU (65% regional, 45% per region in multi-region), on storage against the compute limit, on p99 latency per API method, on lock waits and aborted transactions, and on failed backups. When you suspect a hot key, open Key Visualizer and the lock and transaction statistics tables. In our load test, that would have been the first screen to open.</p>`,
`<p>אין סיסמאות ל-database. האפליקציה מזדהה עם service account (ב-GKE דרך Workload Identity, ב-Cloud Run דרך החשבון המחובר), ו-IAM role קובע מה מותר לה: <code>roles/spanner.databaseUser</code> לקריאה וכתיבה, <code>databaseReader</code> רק לקריאה. תן אותם על ה-<em>database</em> ולא על הפרויקט. כשכמה צוותים חולקים database, <strong>fine-grained access control</strong> מוסיף database roles עם <code>GRANT</code> לכל טבלה ועמודה.</p>
<p>Spanner הוא Google API (<code>spanner.googleapis.com</code>) ולא IP בתוך ה-VPC שלך. גש אליו באופן פרטי דרך Private Google Access או endpoint של Private Service Connect, ושים את הפרויקט ב-perimeter של <strong>VPC Service Controls</strong> כדי ש-credentials גנובים לא יוכלו לייצא מידע מבחוץ. המידע מוצפן כברירת מחדל. CMEK (מפתח Cloud KMS לכל database, ואחד לכל region ב-multi-region) קיים בשביל compliance. הדלק Data Access audit logs ל-databases רגישים.</p>
<p>ב-scaling, ה-splits זזים לבד ואתה מוסיף compute. ה-<strong>managed autoscaler</strong> (מ-Enterprise ומעלה) מזיז PU בין מינימום למקסימום, לפי CPU בעדיפות גבוהה ולפי אחסון. ב-Standard אפשר להריץ את ה-autoscaler בקוד פתוח. ההגדלה מהירה, אבל התכונן להשקות בכל זאת, וזכור שעוד nodes לא מתקנים key חם.</p>
<p>שני סוגי כשל צריכים שני סוגי הגנה. באובדן של zone, או של region ב-configurations הגדולים, מטפל ה-configuration עצמו, עם RPO 0 ובלי פקודת failover. הטעויות <em>שלך</em> צריכות היסטוריה. PITR חוזר עד 7 ימים אחורה ומאפשר לקרוא או לייצא את ה-database כמו שהיה. גיבויים נשמרים עד שנה, אפשר לתזמן אותם, ואפשר להעתיק אותם ל-region אחר בשביל DR. שחזור תמיד יוצר database חדש.</p>
<p>בחשבון, ה-compute (שעות של PU, במחיר לפי edition ו-configuration) הוא בדרך כלל החלק הגדול. אחריו מגיעים אחסון לכל GB בחודש, גיבויים ו-egress בין regions. Committed use discounts נותנים 20% לשנה ו-40% ל-3 שנים. ההפתעות האלה חוזרות:</p>
<ul>
<li>Instance של פיתוח רץ על node אחד 24/7, כשהיו מספיקים 100 PU.</li>
<li>בוחרים multi-region "ליתר ביטחון". זה עולה פי כמה ב-compute לעומת regional, והכתיבות איטיות יותר.</li>
<li>ה-instance בגודל שמתאים לשיא, כי אף אחד לא הדליק autoscaling.</li>
<li>כל secondary index ו-change stream מוסיף אחסון ועבודה בכל כתיבה.</li>
</ul>
<p>הגדר התראות על CPU בעדיפות גבוהה (65% ב-regional, 45% לכל region ב-multi-region), על האחסון מול המגבלה של ה-compute, על p99 latency לכל method של ה-API, על המתנה ל-locks וטרנזקציות שבוטלו, ועל גיבויים שנכשלו. כשאתה חושד ב-key חם, פתח את Key Visualizer ואת טבלאות הסטטיסטיקה של locks וטרנזקציות. ב-load test שלנו זה היה צריך להיות המסך הראשון לפתוח.</p>`
      )
    },
    {
      h: t("Is it worth the move?", "האם המעבר שווה את זה?"),
      body: t(
`<p>Few products do the same thing. When you compare them, ask how many writers each one has:</p>
<table>
<tr><th>Cloud</th><th>Closest service</th><th>Key difference from Spanner</th></tr>
<tr><td>AWS</td><td>Aurora DSQL</td><td>Serverless distributed SQL, PostgreSQL-compatible, active-active multi-region; optimistic concurrency (conflicts fail at commit) and a Postgres feature subset. Aurora (non-DSQL) has one writer.</td></tr>
<tr><td>Azure</td><td>No direct match: Cosmos DB (strong consistency option) or Azure SQL Hyperscale</td><td>Cosmos DB is NoSQL with per-partition transactions; Hyperscale is SQL Server with one writer.</td></tr>
<tr><td>Self-managed / multi-cloud</td><td>CockroachDB, YugabyteDB, TiDB</td><td>Same idea (ranges + Raft) on hybrid logical clocks instead of TrueTime, so they bound clock skew with a max offset rather than commit wait.</td></tr>
</table>
<p>If your cloud is AWS, Aurora DSQL is the closest. If you want to run it yourself, or on several clouds, CockroachDB and its relatives follow the same idea without special clocks.</p>
<p><strong>Migrating from MySQL or Postgres</strong> has good tools: Spanner Migration Tool for the schema and the data, and Datastream for the changes that keep arriving during the cut-over. The work that remains is in three places. Auto-increment keys become bit-reversed sequences or UUIDs. Stored procedures and triggers, which aren't supported, become application code. Large batch updates are split to fit the 80,000-mutation limit, or move to Partitioned DML. If your team and drivers already use Postgres, pick the PostgreSQL dialect.</p>
<p>So the load test failed because of one column, not because of Spanner. Change the id to a bit-reversed sequence, or start the key with <code>CustomerId</code>, and new nodes begin to help. Remember this order when you design: first the key, then the configuration, and only then the size.</p>
<p>If one primary is really enough, read <a href="#/lesson/gcp-cloud-sql">Cloud SQL in Depth</a> before you decide. If you're moving forward, <a href="#/lesson/staff-multi-region-data">Multi-Region Data</a> puts the price of a cross-region quorum in context.</p>`,
`<p>מעט מוצרים עושים את אותו הדבר. כשאתה משווה ביניהם, שאל כמה writers יש לכל אחד:</p>
<table>
<tr><th>ענן</th><th>השירות הכי קרוב</th><th>ההבדל המרכזי מ-Spanner</th></tr>
<tr><td>AWS</td><td>Aurora DSQL</td><td>SQL מבוזר ו-serverless, תואם PostgreSQL, active-active בין regions; optimistic concurrency (התנגשויות נכשלות ב-commit) ותת-קבוצה של יכולות Postgres. ב-Aurora הרגיל יש writer אחד.</td></tr>
<tr><td>Azure</td><td>אין מקביל ישיר: Cosmos DB (עם strong consistency) או Azure SQL Hyperscale</td><td>Cosmos DB הוא NoSQL עם טרנזקציות בתוך partition; Hyperscale הוא SQL Server עם writer אחד.</td></tr>
<tr><td>Self-managed או multi-cloud</td><td>CockroachDB, YugabyteDB, TiDB</td><td>אותו רעיון (ranges ועוד Raft) עם hybrid logical clocks במקום TrueTime, אז הם מגבילים clock skew עם max offset במקום commit wait.</td></tr>
</table>
<p>אם הענן שלך הוא AWS, הכי קרוב הוא Aurora DSQL. אם אתה רוצה להריץ בעצמך, או על כמה עננים, CockroachDB והדומים לו עובדים לפי אותו רעיון בלי שעונים מיוחדים.</p>
<p><strong>למעבר מ-MySQL או מ-Postgres</strong> יש כלים טובים: Spanner Migration Tool ל-schema ולמידע, ו-Datastream לשינויים שממשיכים להגיע בזמן ה-cut-over. העבודה שנשארת היא בשלושה מקומות. Keys מסוג auto-increment הופכים ל-bit-reversed sequences או ל-UUIDs. Stored procedures ו-triggers, שלא נתמכים, הופכים לקוד באפליקציה. עדכוני batch גדולים מתפצלים כדי להיכנס במגבלה של 80,000 mutations, או עוברים ל-Partitioned DML. אם הצוות וה-drivers שלך כבר עובדים עם Postgres, בחר בדיאלקט של PostgreSQL.</p>
<p>אז ה-load test נכשל בגלל עמודה אחת, לא בגלל Spanner. החלף את ה-id ב-bit-reversed sequence, או התחל את ה-key ב-<code>CustomerId</code>, ו-nodes חדשים יתחילו לעזור. זכור את הסדר הזה בתכנון: קודם ה-key, אחר כך ה-configuration, ורק אז הגודל.</p>
<p>אם primary אחד באמת מספיק, קרא את <a href="#/lesson/gcp-cloud-sql">Cloud SQL לעומק</a> לפני שאתה מחליט. אם אתה ממשיך עם Spanner, השיעור על <a href="#/lesson/staff-multi-region-data">מידע ב-multi-region</a> שם בהקשר את המחיר של quorum בין regions.</p>`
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
  intro: t(
`<p>You're building a shop app on your own. There's no backend team, and you want the cart to update on two phones at once and to work in the metro. Firestore gives you all of that in an afternoon: the app talks to the database directly, listens to changes, and keeps working offline. Two months later the app has 50,000 daily users, and the bill says $4,500 for a catalog that changes once a week.</p>
<p>The same feature that made the start easy produced the bill. In this lesson we'll see how Firestore stores and finds documents, why every screen has a price in reads, and who protects the data when there's no server in the middle. By the end you'll be able to model your data, calculate what a screen costs, and write rules that really protect it.</p>`,
`<p>אתה בונה אפליקציית חנות לבד. אין צוות backend, ואתה רוצה שהעגלה תתעדכן בשני טלפונים בו-זמנית ותעבוד גם ברכבת התחתית. Firestore נותן לך את כל זה באחר צהריים אחד: האפליקציה מדברת ישירות עם ה-database, מאזינה לשינויים, וממשיכה לעבוד offline. חודשיים אחר כך יש 50,000 משתמשים ביום, והחשבון הוא $4,500 על קטלוג שמשתנה פעם בשבוע.</p>
<p>אותו פיצ'ר שהפך את ההתחלה לקלה יצר את החשבון. בשיעור הזה נראה איך Firestore שומר ומוצא מסמכים, למה לכל מסך יש מחיר בקריאות, ומי מגן על המידע כשאין שרת באמצע. בסוף תדע לבנות מודל למידע שלך, לחשב כמה מסך עולה, ולכתוב rules שבאמת מגינים.</p>`
  ),
  analogy: t(
    "Firestore is a huge filing cabinet where every folder (document) has a strict size limit and the clerk only answers questions that already have an index card. Mobile apps get a personal photocopy of the folders they watch, kept up to date automatically, even while offline. The clerk charges per page photocopied, so asking to 'watch the whole drawer' from every phone means paying for every page, every time a phone reconnects.",
    "Firestore הוא ארון תיקים ענק שבו לכל תיקייה (document) יש מגבלת גודל קשיחה, והפקיד עונה רק על שאלות שכבר יש להן כרטיס אינדקס. אפליקציות מובייל מקבלות צילום אישי של התיקיות שהן עוקבות אחריהן, שמתעדכן אוטומטית, גם כשאין חיבור. הפקיד גובה לפי עמוד מצולם, אז לבקש 'לעקוב אחרי כל המגירה' מכל טלפון זה לשלם על כל עמוד, בכל פעם שטלפון מתחבר מחדש."
  ),
  sections: [
    {
      h: t("A database your app can call directly", "database שהאפליקציה פונה אליו ישירות"),
      body: t(
`<p>Firestore is Google's serverless document database, shared by Google Cloud and Firebase. There are no instances and no capacity to plan. You create a database in a location and pay per operation and per GB. What makes it different from other document stores is the <strong>client side</strong>. Mobile and web SDKs talk to it directly, listen to queries in real time, cache data offline and sync when the device reconnects. <strong>Security rules</strong> decide what each signed-in user may touch.</p>
<p>Before you create one, you choose a mode, and it's fixed from then on. Look at the second row, because it decides whether phones can use the database at all:</p>
<table>
<tr><th></th><th>Native mode</th><th>Datastore mode</th><th>MongoDB compatibility</th></tr>
<tr><td>Edition</td><td>Standard or Enterprise</td><td>Standard</td><td>Enterprise only (GA since August 2025)</td></tr>
<tr><td>Real-time listeners, offline SDKs, security rules</td><td>Yes</td><td>No (server-side API)</td><td>Works with MongoDB drivers; Firebase SDK support for real-time and offline</td></tr>
<tr><td>Typical use</td><td>Mobile/web apps, new server apps</td><td>Existing App Engine / Datastore apps</td><td>Lift MongoDB apps onto a serverless backend</td></tr>
</table>
<p>For a new app the answer is nearly always Native mode. Datastore mode is there for older server applications, and MongoDB compatibility is for moving existing MongoDB code.</p>
<p>There's also an edition. <strong>Standard</strong> bills per document and needs an index for every query, with single-field indexes created automatically. <strong>Enterprise</strong> bills by the amount of bytes read and written, in fixed-size tranches. It has a richer query engine, with aggregations and pipeline stages that work with or without an index, and its indexes are optional, including unique and sparse ones. In this lesson we use Standard.</p>
<p>Firestore fits user profiles, carts, chat, shared app state and IoT device configuration: documents that you read by key or with simple filters, when you want no operations work and direct client access.</p>
<p>It doesn't fit joins and free analytics (export to BigQuery), heavy time series or millions of writes per second to a narrow range of keys (Bigtable), or relations between many entities at scale (Spanner or Cloud SQL). It's also the wrong place for one counter that is updated hundreds of times per second.</p>
<blockquote>💡 One line: pick Spanner instead when you need SQL and cross-entity transactions at scale; pick Bigtable instead for high-volume time series and scans.</blockquote>
<p>So the app will talk to it directly. What does it find there?</p>`,
`<p>Firestore הוא document database שהוא serverless, משותף ל-Google Cloud ול-Firebase. אין instances ואין קיבולת לתכנן. יוצרים database ב-location ומשלמים לפי פעולה ולפי GB. מה שמבדיל אותו ממאגרי מסמכים אחרים הוא <strong>צד הלקוח</strong>. ה-SDKs למובייל ולווב מדברים איתו ישירות, מאזינים לשאילתות בזמן אמת, שומרים cache כשאין רשת ומסנכרנים כשהמכשיר מתחבר מחדש. <strong>Security rules</strong> קובעים במה כל משתמש מחובר רשאי לגעת.</p>
<p>לפני שיוצרים database בוחרים mode, ומאותו רגע הוא קבוע. הסתכל על השורה השנייה, כי היא קובעת אם טלפונים בכלל יכולים להשתמש ב-database:</p>
<table>
<tr><th></th><th>Native mode</th><th>Datastore mode</th><th>MongoDB compatibility</th></tr>
<tr><td>Edition</td><td>Standard או Enterprise</td><td>Standard</td><td>Enterprise בלבד (GA מאוגוסט 2025)</td></tr>
<tr><td>Listeners בזמן אמת, SDKs עם offline, security rules</td><td>כן</td><td>לא (API לשרתים)</td><td>עובד עם drivers של MongoDB; תמיכה ב-SDK של Firebase לזמן אמת ול-offline</td></tr>
<tr><td>שימוש טיפוסי</td><td>אפליקציות מובייל ווב, אפליקציות שרת חדשות</td><td>אפליקציות קיימות של App Engine או Datastore</td><td>להעביר אפליקציות MongoDB ל-backend שהוא serverless</td></tr>
</table>
<p>לאפליקציה חדשה התשובה היא כמעט תמיד Native mode. ה-Datastore mode קיים בשביל אפליקציות שרת ישנות, ו-MongoDB compatibility בשביל העברה של קוד MongoDB קיים.</p>
<p>יש גם edition. <strong>Standard</strong> מחייב לפי מסמך ודורש index לכל שאילתה, כש-indexes על שדה בודד נוצרים אוטומטית. <strong>Enterprise</strong> מחייב לפי כמות ה-bytes שנקראו ונכתבו, במנות בגודל קבוע. יש לו מנוע שאילתות עשיר יותר, עם aggregations ושלבי pipeline שעובדים עם index או בלעדיו, וה-indexes שלו הם רשות, כולל unique ו-sparse. בשיעור הזה נעבוד עם Standard.</p>
<p>Firestore מתאים לפרופילים של משתמשים, עגלות, צ'אט, state משותף של אפליקציה והגדרות של מכשירי IoT: מסמכים שקוראים לפי key או עם פילטרים פשוטים, כשלא רוצים עבודת תפעול וכן רוצים גישה ישירה מהלקוח.</p>
<p>הוא לא מתאים ל-joins ול-analytics חופשי (לייצא ל-BigQuery), ל-time series כבד או למיליוני כתיבות בשנייה לטווח צר של keys (Bigtable), או לקשרים בין הרבה ישויות ב-scale (Spanner או Cloud SQL). הוא גם המקום הלא נכון למונה אחד שמתעדכן מאות פעמים בשנייה.</p>
<blockquote>💡 בשורה אחת: אם צריך SQL וטרנזקציות בין ישויות ב-scale, תבחר Spanner; ל-time series בנפח גבוה ולסריקות, תבחר Bigtable.</blockquote>
<p>אז האפליקציה תדבר איתו ישירות. מה היא מוצאת שם?</p>`
      )
    },
    {
      h: t("Documents, and collections inside documents", "מסמכים, ו-collections בתוך מסמכים"),
      body: t(
`<p>A <strong>document</strong> is a set of typed fields (strings, numbers, timestamps, maps, arrays, geo points, references) with an ID, and it lives in a <strong>collection</strong>. A document can have collections of its own, called <strong>subcollections</strong>. The path <code>users/u42/orders/o981</code> is an order inside the <code>orders</code> subcollection of user <code>u42</code>. When you need the orders of all users, a <strong>collection group</strong> query searches every collection named <code>orders</code>, at any depth.</p>
<p>How do you decide what goes in one document? Remember that a document is the unit of everything: you read it whole, write to it, pay for it and compete for it. Keep it small. A list that grows without a limit, such as orders, messages or events, goes into a subcollection and not into an array field.</p>
<p>The limits show the same idea in numbers. The first row is the one that growing arrays run into:</p>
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
<p>You also choose a <strong>location</strong>, and it can't be changed later. A regional one (such as <code>europe-west1</code>) has a 99.99% SLA, and a multi-region (<code>nam5</code>, <code>eur3</code>) has 99.999%. Moving means an export and an import into a new database. A project can hold several named databases next to <code>(default)</code>, which helps to separate tenants or environments.</p>
<p>Subcollections have one surprise that costs money:</p>
<blockquote>⚠️ Deleting a document does <em>not</em> delete its subcollections. <code>users/u42</code> can vanish while <code>users/u42/orders/*</code> lives on and keeps costing storage. Delete recursively (<code>firebase firestore:delete --recursive</code> or the Admin SDK's recursive delete).</blockquote>
<p>We know where the data sits. Next, how does Firestore find 20 products out of a million?</p>`,
`<p><strong>מסמך</strong> (document) הוא קבוצה של שדות עם סוגים (מחרוזות, מספרים, timestamps, maps, arrays, נקודות geo, references) ועם ID, והוא יושב בתוך <strong>collection</strong>. למסמך יכולים להיות collections משלו, שנקראים <strong>subcollections</strong>. הנתיב <code>users/u42/orders/o981</code> הוא הזמנה בתוך ה-subcollection בשם <code>orders</code> של המשתמש <code>u42</code>. כשצריך את ההזמנות של כל המשתמשים, שאילתת <strong>collection group</strong> מחפשת בכל collection בשם <code>orders</code>, בכל עומק.</p>
<p>איך מחליטים מה נכנס למסמך אחד? זכור שמסמך הוא היחידה של הכול: קוראים אותו שלם, כותבים אליו, משלמים עליו ומתחרים עליו. שמור אותו קטן. רשימה שגדלה בלי גבול, כמו הזמנות, הודעות או events, נכנסת ל-subcollection ולא לשדה array.</p>
<p>המגבלות מראות את אותו רעיון במספרים. בשורה הראשונה נתקעים arrays שגדלים:</p>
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
<p>בוחרים גם <strong>location</strong>, ואי אפשר לשנות אותו אחר כך. ל-location אזורי (כמו <code>europe-west1</code>) יש SLA של 99.99%, ול-multi-region (<code>nam5</code>, <code>eur3</code>) יש 99.999%. מעבר פירושו export ו-import ל-database חדש. פרויקט יכול להחזיק כמה databases עם שם, ליד <code>(default)</code>, וזה עוזר להפריד בין tenants או סביבות.</p>
<p>ל-subcollections יש הפתעה אחת שעולה כסף:</p>
<blockquote>⚠️ מחיקת document <em>לא</em> מוחקת את ה-subcollections שלו. <code>users/u42</code> יכול להיעלם בזמן ש-<code>users/u42/orders/*</code> ממשיך לחיות ולעלות כסף על storage. תמחק רקורסיבית (<code>firebase firestore:delete --recursive</code> או ה-recursive delete של ה-Admin SDK).</blockquote>
<p>אנחנו יודעים איפה המידע יושב. איך Firestore מוצא 20 מוצרים מתוך מיליון?</p>`
      )
    },
    {
      h: t("Every query is an index scan", "כל שאילתה היא סריקה של index"),
      body: t(
`<p>In Standard edition Firestore never scans a collection. It creates indexes for every field by itself (ascending, descending and array-contains). When you filter or sort on more than one field, you need a <strong>composite index</strong>, and the error message contains a link that creates it. This has a pleasant result: the cost of a query depends on the size of the <em>answer</em>, not of the collection. Fetching 20 documents out of 100 million costs 20 reads.</p>
<p>The price is in what's missing. There are no joins and no full-text search, so you copy the author's name into each post, or use a search service. For totals there are <code>count()</code>, <code>sum()</code> and <code>average()</code>, billed by index entries scanned, about one read per 1,000 entries. That's far cheaper than downloading the documents. Large fields that you never filter on should be <strong>exempted from indexing</strong>, because each indexed field costs storage and write latency, and counts toward the 40,000 entries.</p>
<p>Because indexes are sorted, they also create <strong>hotspots</strong>. Firestore splits data by ranges of keys, so values that always grow all arrive at the same place. Watch for four cases:</p>
<ul>
<li><strong>Document IDs</strong> that increase, such as <code>order-000001</code> or a timestamp. Use the random IDs that Firestore generates.</li>
<li><strong>An indexed field that increases</strong>, such as <code>createdAt</code>. It limits the collection to about <strong>500 writes/s</strong>. Exempt the field if you don't query it, or add a shard field.</li>
<li><strong>One document that everybody updates.</strong> The old docs gave a hard limit, "1 sustained write per second per document". Today they say that the maximum rate "depends highly on the workload". The lesson is the same: many clients on one document compete. For likes and view counts use a <strong>distributed counter</strong>, which is N shard documents that you sum when reading.</li>
<li><strong>A new collection</strong> under sudden load. Raise the traffic gradually. Throughput can double every few minutes, as Firestore splits.</li>
</ul>
<p>Some changes must happen together. A <strong>transaction</strong> reads and then writes atomically, with all the reads before any write, and it's retried when others touch the same documents. So keep side effects out of it. Server libraries lock the documents they read. Mobile and web SDKs retry optimistically, and their transactions don't work offline. A <strong>batched write</strong> is a group of writes with no reads that commits atomically, which is good for updating many copies at once.</p>
<p>And here is the feature from the opening. <code>onSnapshot</code> sends the first result in full, and after it only the changes. Mobile SDKs keep a local cache by default (on the web you turn it on with <code>persistentLocalCache</code>). Writes made offline wait in a queue and sync later, and for each field the last write wins. Keep the words "the first result in full" in mind when we get to the bill.</p>
<p>First, let's create the database.</p>`,
`<p>ב-Standard edition, Firestore אף פעם לא סורק collection. הוא יוצר לבד indexes לכל שדה (ascending, descending ו-array-contains). כשמסננים או ממיינים לפי יותר משדה אחד צריך <strong>composite index</strong>, והודעת השגיאה מכילה קישור שיוצר אותו. לזה יש תוצאה נעימה: העלות של שאילתה תלויה בגודל <em>התשובה</em>, לא בגודל ה-collection. שליפה של 20 מסמכים מתוך 100 מיליון עולה 20 קריאות.</p>
<p>המחיר הוא במה שחסר. אין joins ואין חיפוש full-text, ולכן מעתיקים את שם המחבר לכל פוסט, או משתמשים בשירות חיפוש. לסיכומים יש <code>count()</code>, <code>sum()</code> ו-<code>average()</code>, שמחויבים לפי רשומות index שנסרקו, בערך קריאה אחת לכל 1,000 רשומות. זה זול בהרבה מהורדה של המסמכים. שדות גדולים שאף פעם לא מסננים לפיהם כדאי <strong>להחריג מה-indexing</strong>, כי כל שדה עם index עולה באחסון וב-write latency, ונספר בתוך ה-40,000 רשומות.</p>
<p>מכיוון ש-indexes ממוינים, הם גם יוצרים <strong>hotspots</strong>. Firestore מפצל מידע לפי טווחי keys, ולכן ערכים שתמיד גדלים מגיעים כולם לאותו מקום. שים לב לארבעה מקרים:</p>
<ul>
<li><strong>IDs של מסמכים</strong> שעולים, כמו <code>order-000001</code> או timestamp. השתמש ב-IDs האקראיים ש-Firestore מייצר.</li>
<li><strong>שדה עולה עם index</strong>, כמו <code>createdAt</code>. הוא מגביל את ה-collection לבערך <strong>500 כתיבות בשנייה</strong>. החרג את השדה אם לא שואלים לפיו, או הוסף שדה shard.</li>
<li><strong>מסמך אחד שכולם מעדכנים.</strong> ב-docs הישנים הייתה מגבלה קשיחה, "1 sustained write per second per document". היום כתוב בהם שהקצב המקסימלי תלוי מאוד ב-workload. הלקח נשאר: הרבה לקוחות על מסמך אחד מתחרים ביניהם. ללייקים ולספירת צפיות השתמש ב-<strong>distributed counter</strong>, כלומר N מסמכי shard שמסכמים בזמן הקריאה.</li>
<li><strong>Collection חדש</strong> תחת עומס פתאומי. העלה את התעבורה בהדרגה. ה-throughput יכול להכפיל את עצמו כל כמה דקות, ככל ש-Firestore מפצל.</li>
</ul>
<p>יש שינויים שחייבים לקרות ביחד. <strong>טרנזקציה</strong> קוראת ואז כותבת באופן אטומי, כשכל הקריאות לפני כל כתיבה, והיא מנסה שוב כשאחרים נוגעים באותם מסמכים. לכן השאר side effects מחוץ לה. הספריות לשרתים נועלות את המסמכים שהן קוראות. ה-SDKs למובייל ולווב מנסים שוב באופן אופטימי, והטרנזקציות שלהם לא עובדות offline. <strong>Batched write</strong> הוא קבוצת כתיבות בלי קריאות שנכנסת באופן אטומי, וזה טוב לעדכון של הרבה עותקים בבת אחת.</p>
<p>והנה הפיצ'ר מהפתיחה. <code>onSnapshot</code> שולח את התוצאה הראשונה במלואה, ואחריה רק את השינויים. ה-SDKs למובייל שומרים cache מקומי כברירת מחדל (בווב מדליקים אותו עם <code>persistentLocalCache</code>). כתיבות שנעשו offline מחכות בתור ומסתנכרנות אחר כך, ובכל שדה הכתיבה האחרונה מנצחת. זכור את המילים "התוצאה הראשונה במלואה" כשנגיע לחשבון.</p>
<p>קודם ניצור את ה-database.</p>`
      )
    },
    {
      h: t("Building the shop: database, rules and a purchase", "בונים את החנות: database, rules וקנייה"),
      body: t(
`<p>We'll create a named database and then protect it from mistakes. Notice how each command after the first answers a need from earlier: a query on two fields, sessions that expire, and recovery:</p>
<pre>gcloud firestore databases create --database=shop --location=eur3 --type=firestore-native

gcloud firestore indexes composite create --database=shop \\
  --collection-group=orders --query-scope=COLLECTION \\
  --field-config=field-path=status,order=ascending \\
  --field-config=field-path=createdAt,order=descending

gcloud firestore fields ttls update expireAt --database=shop \\
  --collection-group=sessions --enable-ttl

gcloud firestore databases update --database=shop --enable-pitr

gcloud firestore export gs://shop-firestore-backups --database=shop</pre>
<p>The composite index serves "orders with this status, newest first". The TTL deletes old sessions for you. PITR and the export are for the day when somebody writes wrong data.</p>
<p>In Terraform it looks like this. The last line of the first resource is worth copying, because it blocks an accidental delete:</p>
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
<p>Now the rules, which stand where a backend usually stands. Read them as sentences: who may read, who may create, and what the new document must contain:</p>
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
<p>A user reads and creates only under their own <code>uid</code>, the total must be a number, and nobody can change an order from the app. Changing one is the server's job.</p>
<p>This is that server side, in Python. It reserves stock in a transaction, so that two buyers can't take the last item:</p>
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

reserve(db.transaction(), db.collection("products").document("sku-42"), 2)</pre>
<p>The read, the check and the update happen as one step. If another buyer changes <code>sku-42</code> in the middle, the function runs again with the new stock.</p>
<p>There was no rule here about who may call this code. Servers follow a different system.</p>`,
`<p>ניצור database עם שם ואחר כך נגן עליו מטעויות. שים לב שכל פקודה אחרי הראשונה עונה על צורך שראינו: שאילתה על שני שדות, sessions שפגים, ושחזור:</p>
<pre>gcloud firestore databases create --database=shop --location=eur3 --type=firestore-native

gcloud firestore indexes composite create --database=shop \\
  --collection-group=orders --query-scope=COLLECTION \\
  --field-config=field-path=status,order=ascending \\
  --field-config=field-path=createdAt,order=descending

gcloud firestore fields ttls update expireAt --database=shop \\
  --collection-group=sessions --enable-ttl

gcloud firestore databases update --database=shop --enable-pitr

gcloud firestore export gs://shop-firestore-backups --database=shop</pre>
<p>ה-composite index משרת את "הזמנות בסטטוס הזה, מהחדשה לישנה". ה-TTL מוחק בשבילך sessions ישנים. PITR וה-export הם ליום שבו מישהו יכתוב מידע שגוי.</p>
<p>ב-Terraform זה נראה ככה. את השורה האחרונה של ה-resource הראשון כדאי להעתיק, כי היא חוסמת מחיקה בטעות:</p>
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
<p>עכשיו ה-rules, שעומדים במקום שבו עומד בדרך כלל backend. קרא אותם כמו משפטים: מי רשאי לקרוא, מי רשאי ליצור, ומה חייב להיות במסמך החדש:</p>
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
<p>משתמש קורא ויוצר רק מתחת ל-<code>uid</code> שלו, הסכום חייב להיות מספר, ואף אחד לא יכול לשנות הזמנה מהאפליקציה. לשנות הזמנה זה התפקיד של השרת.</p>
<p>זה צד השרת הזה, ב-Python. הוא שומר מלאי בתוך טרנזקציה, כדי ששני קונים לא ייקחו את הפריט האחרון:</p>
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

reserve(db.transaction(), db.collection("products").document("sku-42"), 2)</pre>
<p>הקריאה, הבדיקה והעדכון קורים כצעד אחד. אם קונה אחר משנה את <code>sku-42</code> באמצע, הפונקציה רצה שוב עם המלאי החדש.</p>
<p>לא היה כאן rule שקובע מי רשאי לקרוא לקוד הזה. שרתים עובדים לפי מערכת אחרת.</p>`
      )
    },
    {
      h: t("Two doors to the data, and a bill per document", "שתי דלתות למידע, וחשבון לפי מסמך"),
      body: t(
`<p><strong>Clients</strong> and <strong>servers</strong> enter through different doors. A phone or a browser signs in with Firebase Authentication, and <strong>security rules</strong> check each request. Add <strong>App Check</strong>, so that only your real app can call the database. A server (Cloud Run, GKE, Functions) uses a service account, and <strong>IAM</strong> decides, with <code>roles/datastore.user</code> or <code>roles/datastore.viewer</code>. Server libraries <em>bypass</em> the security rules completely. A leaked service-account key therefore opens everything, and it must never be inside a mobile app.</p>
<p>Most leaks come from the first door. A tutorial's <code>allow read, write: if true</code> stays in production, or its test-mode rules expire and the app breaks. A rule checks <code>request.auth != null</code> but not <em>which</em> user it is, so every signed-in user reads everybody's data. Or the rules trust a <code>role</code> or <code>price</code> that the client sent. Against data leaving through the server side there's VPC Service Controls, and CMEK is available for compliance.</p>
<p>For <strong>reliability</strong>, replication between zones or regions is built in. Against bad writes you have PITR, with 7 days of versions that you can read or export at a past minute, and <strong>scheduled backups</strong>, daily or weekly, which restore into a new database. <code>gcloud firestore export</code> writes to Cloud Storage, for longer retention or for loading into BigQuery. <strong>TTL policies</strong> delete a document typically within 24 hours of its expiry, and each deletion is billed like any other.</p>
<p>Now the <strong>price</strong>. In Standard edition, as of 2026 in a US region, it's about <strong>$0.03 per 100K reads</strong>, <strong>$0.09 per 100K writes</strong> and <strong>$0.01 per 100K deletes</strong>, plus storage per GiB-month, which includes the index entries. Multi-region and other locations cost more, so check the pricing page. A query costs at least one read even when it finds nothing.</p>
<p>These numbers look tiny, so let's calculate the catalog. The home screen listens to <code>products</code>, which has 2,000 documents. Each time the app opens with a cold cache, it gets the first result in full, and that's 2,000 reads. The offline cache helps only when the listener reconnects within 30 minutes. 50,000 daily users × 5 opens × 2,000 documents is 500M reads a day, or about <strong>$150/day, $4,500/month</strong>.</p>
<p>The fix is to stop asking for everything. Show a page with <code>limit()</code>. Or listen to one small "catalog version" document and fetch the products only when it changes. Or serve the catalog from an API with a CDN in front, because data that changes once a week doesn't need a real-time database.</p>
<p>To catch the next case early, alert on reads, writes and deletes per minute. Also watch the errors by code (<code>RESOURCE_EXHAUSTED</code>, and <code>ABORTED</code>, which means contention), the denies of security rules, p99 latency and the number of active snapshot listeners.</p>`,
`<p><strong>לקוחות</strong> ו<strong>שרתים</strong> נכנסים בדלתות שונות. טלפון או דפדפן מתחבר עם Firebase Authentication, ו-<strong>security rules</strong> בודקים כל בקשה. הוסף <strong>App Check</strong>, כדי שרק האפליקציה האמיתית שלך תוכל לפנות ל-database. שרת (Cloud Run, GKE, Functions) משתמש ב-service account, ו-<strong>IAM</strong> מחליט, עם <code>roles/datastore.user</code> או <code>roles/datastore.viewer</code>. הספריות לשרתים <em>עוקפות</em> לגמרי את ה-security rules. לכן key של service account שדלף פותח הכול, ואסור שהוא יהיה בתוך אפליקציית מובייל.</p>
<p>רוב הדליפות מגיעות מהדלת הראשונה. השורה <code>allow read, write: if true</code> ממדריך נשארת בפרודקשן, או ש-rules של test mode פגים והאפליקציה נשברת. Rule בודק <code>request.auth != null</code> אבל לא <em>איזה</em> משתמש זה, ואז כל משתמש מחובר קורא את המידע של כולם. או שה-rules סומכים על <code>role</code> או <code>price</code> שהלקוח שלח. נגד מידע שיוצא דרך צד השרת יש VPC Service Controls, ו-CMEK זמין בשביל compliance.</p>
<p>מצד ה<strong>אמינות</strong>, הרפליקציה בין zones או regions מובנית. נגד כתיבות שגויות יש לך PITR, עם 7 ימים של גרסאות שאפשר לקרוא או לייצא לפי דקה בעבר, ו-<strong>scheduled backups</strong>, יומיים או שבועיים, שמשוחזרים ל-database חדש. הפקודה <code>gcloud firestore export</code> כותבת ל-Cloud Storage, לשמירה ארוכה יותר או לטעינה ל-BigQuery. <strong>TTL policies</strong> מוחקים מסמך בדרך כלל תוך 24 שעות מהתפוגה שלו, וכל מחיקה כזאת מחויבת כמו כל מחיקה.</p>
<p>עכשיו ה<strong>מחיר</strong>. ב-Standard edition, נכון ל-2026 ב-region בארה"ב, הוא בערך <strong>$0.03 לכל 100K קריאות</strong>, <strong>$0.09 לכל 100K כתיבות</strong> ו-<strong>$0.01 לכל 100K מחיקות</strong>, ועוד אחסון לכל GiB בחודש, שכולל את רשומות ה-index. Multi-region ו-locations אחרים עולים יותר, אז בדוק בדף המחירים. שאילתה עולה לפחות קריאה אחת גם כשהיא לא מוצאת כלום.</p>
<p>המספרים האלה נראים זעירים, אז בוא נחשב את הקטלוג. מסך הבית מאזין ל-<code>products</code>, שיש בו 2,000 מסמכים. בכל פעם שהאפליקציה נפתחת עם cache קר היא מקבלת את התוצאה הראשונה במלואה, ואלה 2,000 קריאות. ה-cache המקומי עוזר רק כשה-listener מתחבר מחדש תוך 30 דקות. 50,000 משתמשים ביום, כפול 5 פתיחות, כפול 2,000 מסמכים, הם 500M קריאות ביום, כלומר בערך <strong>$150 ליום, או $4,500 לחודש</strong>.</p>
<p>התיקון הוא להפסיק לבקש הכול. הצג עמוד עם <code>limit()</code>. או האזן למסמך קטן אחד של "גרסת הקטלוג", והבא את המוצרים רק כשהוא משתנה. או הגש את הקטלוג מ-API עם CDN לפניו, כי מידע שמשתנה פעם בשבוע לא צריך database בזמן אמת.</p>
<p>כדי לתפוס את המקרה הבא מוקדם, הגדר התראות על קריאות, כתיבות ומחיקות בדקה. עקוב גם אחרי השגיאות לפי קוד (<code>RESOURCE_EXHAUSTED</code>, ו-<code>ABORTED</code> שמעיד על contention), אחרי דחיות של security rules, אחרי p99 latency ואחרי מספר ה-snapshot listeners הפעילים.</p>`
      )
    },
    {
      h: t("If you know DynamoDB, Cosmos DB or MongoDB", "אם אתה מכיר DynamoDB, Cosmos DB או MongoDB"),
      body: t(
`<p>All of these store documents or items, so the useful comparison is the last column, and especially what each one offers to a client without a server:</p>
<table>
<tr><th>Cloud</th><th>Closest service</th><th>Key difference from Firestore</th></tr>
<tr><td>AWS</td><td>DynamoDB (+ AppSync / Amplify for client sync)</td><td>Key-value + sort key with provisioned or on-demand capacity; you design partition keys explicitly. Real-time client sync and offline need AppSync/Amplify on top.</td></tr>
<tr><td>Azure</td><td>Cosmos DB for NoSQL</td><td>Documents up to 2 MB, priced in RU/s; five consistency levels; change feed instead of client listeners; no direct-from-browser security rules model.</td></tr>
<tr><td>Google (older)</td><td>Firebase Realtime Database</td><td>One big JSON tree, cheap per-connection pricing, weaker queries; still fine for presence and tiny low-latency state.</td></tr>
<tr><td>Self-managed / SaaS</td><td>MongoDB Atlas</td><td>Richer queries and aggregations, 16 MB documents, cluster sizing; Firestore Enterprise with MongoDB compatibility is the serverless middle ground.</td></tr>
</table>
<p>Direct access from the app, with rules, is what the others don't have out of the box. If you don't need it, DynamoDB or Cosmos DB are equally good candidates.</p>
<p><strong>From MongoDB</strong>, start with Firestore in MongoDB compatibility (Enterprise edition). It accepts MongoDB drivers and most of the query language, so test the operators that you really use. <strong>From DynamoDB</strong>, a single-table design with overloaded <code>PK</code> and <code>SK</code> doesn't translate well. Model each entity as a collection with subcollections, and replace GSIs with composite indexes. <strong>From Datastore</strong>, existing databases keep working as they are, and new apps should start in Native mode.</p>
<p>Back to the $4,500. Nothing was broken, and nobody attacked the app. A listener on a whole collection did exactly what it was asked to do, 250,000 times a day. Before you ship a screen, multiply three numbers: users, opens, and documents in the first result. Then check that each rule names a user, and not just "somebody who signed in".</p>
<p>To go deeper, <a href="#/lesson/sd-counters-and-hot-keys">Counting at Scale and Hot Keys</a> builds the distributed counter, and <a href="#/lesson/db-sql-vs-nosql">SQL vs NoSQL</a> helps you check that documents are the right shape for your data.</p>`,
`<p>כולם שומרים מסמכים או items, ולכן ההשוואה המועילה היא בעמודה האחרונה, ובמיוחד מה כל אחד מציע ללקוח שאין לו שרת:</p>
<table>
<tr><th>ענן</th><th>השירות הכי קרוב</th><th>ההבדל המרכזי מ-Firestore</th></tr>
<tr><td>AWS</td><td>DynamoDB (ועוד AppSync או Amplify לסנכרון לקוחות)</td><td>Key-value עם sort key ו-capacity מסוג provisioned או on-demand; מתכננים partition keys במפורש. סנכרון בזמן אמת ו-offline ללקוחות דורשים AppSync או Amplify מעל.</td></tr>
<tr><td>Azure</td><td>Cosmos DB for NoSQL</td><td>מסמכים עד 2 MB, תמחור ב-RU/s; חמש רמות consistency; change feed במקום listeners בצד הלקוח; אין מודל של security rules לגישה ישירה מהדפדפן.</td></tr>
<tr><td>Google (הישן)</td><td>Firebase Realtime Database</td><td>עץ JSON אחד גדול, תמחור זול לפי חיבור, שאילתות חלשות יותר; עדיין מתאים ל-presence ול-state קטן עם latency נמוך.</td></tr>
<tr><td>Self-managed או SaaS</td><td>MongoDB Atlas</td><td>שאילתות ו-aggregations עשירים יותר, מסמכים עד 16 MB, צריך לקבוע גודל cluster; Firestore Enterprise עם MongoDB compatibility הוא דרך ביניים שהיא serverless.</td></tr>
</table>
<p>גישה ישירה מהאפליקציה, עם rules, היא מה שאין לאחרים מהקופסה. אם אתה לא צריך אותה, DynamoDB או Cosmos DB הם מועמדים טובים באותה מידה.</p>
<p><strong>מ-MongoDB</strong>, התחל עם Firestore במצב MongoDB compatibility (ב-Enterprise edition). הוא מקבל drivers של MongoDB ואת רוב שפת השאילתות, אז בדוק את האופרטורים שאתה באמת משתמש בהם. <strong>מ-DynamoDB</strong>, עיצוב של טבלה אחת עם <code>PK</code> ו-<code>SK</code> שמשמשים לכמה ישויות לא עובר טוב. בנה כל ישות כ-collection עם subcollections, והחלף GSIs ב-composite indexes. <strong>מ-Datastore</strong>, databases קיימים ממשיכים לעבוד כמו שהם, ואפליקציות חדשות צריכות להתחיל ב-Native mode.</p>
<p>נחזור ל-$4,500. שום דבר לא היה שבור, ואף אחד לא תקף את האפליקציה. Listener על collection שלם עשה בדיוק את מה שביקשו ממנו, 250,000 פעמים ביום. לפני שמסך יוצא לאוויר, הכפל שלושה מספרים: משתמשים, פתיחות, ומסמכים בתוצאה הראשונה. אחר כך בדוק שכל rule מזהה משתמש מסוים, ולא סתם "מישהו שהתחבר".</p>
<p>כדי להעמיק, השיעור על <a href="#/lesson/sd-counters-and-hot-keys">ספירה ב-scale ו-keys חמים</a> בונה את ה-distributed counter, והשיעור <a href="#/lesson/db-sql-vs-nosql">SQL מול NoSQL</a> עוזר לבדוק שמסמכים הם הצורה הנכונה למידע שלך.</p>`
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
  intro: t(
`<p>Your company collects readings from sensors, thousands of them every second, and the app has to show the last ten readings of any sensor at once. The first design feels natural: the row key is the time, followed by the sensor's id, so that the data is in order. The load test goes badly. One node is at 100% and the others are nearly idle, and adding nodes doesn't help.</p>
<p>Bigtable is made for exactly this kind of data, but it asks for one decision that no setting can fix later: the row key. In this lesson we'll build that key step by step, see what a node can carry, and connect a second cluster for availability. By the end you'll be able to turn a list of queries into a key, and to recognise a hot key on a graph.</p>`,
`<p>החברה שלך אוספת קריאות מחיישנים, אלפים בכל שנייה, והאפליקציה צריכה להראות מיד את עשר הקריאות האחרונות של כל חיישן. התכנון הראשון מרגיש טבעי: ה-row key הוא הזמן ואחריו ה-id של החיישן, כדי שהמידע יהיה מסודר. ה-load test הולך רע. Node אחד נמצא ב-100% והאחרים כמעט בטלים, והוספת nodes לא עוזרת.</p>
<p>Bigtable נבנה בדיוק לסוג המידע הזה, אבל הוא דורש החלטה אחת ששום הגדרה לא תתקן אחר כך: ה-row key. בשיעור הזה נבנה את ה-key צעד אחר צעד, נראה כמה node יכול לסחוב, ונחבר cluster שני בשביל זמינות. בסוף תדע להפוך רשימה של שאילתות ל-key, ולזהות key חם על גרף.</p>`
  ),
  analogy: t(
    "Bigtable is an enormous phone book printed in strict alphabetical order and cut into volumes, each volume handed to a clerk. Looking up one name or reading every name that starts with 'Cohen' is instant. Asking 'who lives on Herzl Street?' means reading every volume. And if every new entry starts with today's date, all new entries go into the last volume and one clerk writes them all while the others sit idle.",
    "Bigtable הוא ספר טלפונים ענק שמודפס בסדר א-ב קפדני ומחולק לכרכים, וכל כרך מועבר לפקיד. לחפש שם אחד או לקרוא את כל השמות שמתחילים ב-'כהן' זה מיידי. לשאול 'מי גר ברחוב הרצל?' זה לקרוא את כל הכרכים. ואם כל רשומה חדשה מתחילה בתאריך של היום, כל הרשומות החדשות נכנסות לכרך האחרון ופקיד אחד כותב את כולן בזמן שהשאר בטלים."
  ),
  sections: [
    {
      h: t("One huge sorted table", "טבלה אחת ענקית וממוינת"),
      body: t(
`<p>Bigtable is the managed version of the system that Google described in its 2006 Bigtable paper. HBase was built from the same design, and the engine under it is an LSM tree (see <a href="#/lesson/db-storage-engines">Storage Engines</a>). Think of it as <strong>one table sorted by key</strong>, which gives massive throughput with latency of a few milliseconds. It holds terabytes to petabytes and serves millions of operations per second, as long as you read by row key or by a range of keys.</p>
<p>That's the condition: you must know the key, or the beginning of the key, of whatever you want to read. When you do, it fits time series and IoT telemetry, ad-tech and recommendation features, the event history of users, fraud signals, financial ticks, ML feature serving, and large graphs stored as adjacency rows.</p>
<p>When you don't, it's a poor choice. It has no free queries over any column, no joins and no transactions over several rows. It's also wasteful for small data: under about 1 TB, nodes that are always on cost more than they give. This table shows where to go instead:</p>
<table>
<tr><th>Need</th><th>Pick</th><th>Why not Bigtable</th></tr>
<tr><td>Millions of writes/s, key or prefix reads, time series</td><td><strong>Bigtable</strong></td><td>-</td></tr>
<tr><td>Ad-hoc SQL analytics over billions of rows</td><td>BigQuery</td><td>Bigtable scans everything without the key; BigQuery is columnar and serverless</td></tr>
<tr><td>Relational data, multi-row ACID transactions, strong consistency</td><td>Spanner</td><td>Bigtable is atomic per row only; replicas are eventually consistent</td></tr>
<tr><td>Mobile/web app documents, real-time sync, zero ops</td><td>Firestore</td><td>Bigtable has no client SDKs, no security rules, and a node minimum</td></tr>
<tr><td>A normal OLTP app that fits one server</td><td>Cloud SQL / AlloyDB</td><td>You'd give up SQL and secondary indexes for scale you don't need</td></tr>
</table>
<p>Many systems use two of these together. Bigtable serves the hot path, such as the latest values of a device in milliseconds, and BigQuery analyzes the history, which it gets through a change stream, Dataflow or federated queries.</p>
<p>Our sensors pass the test, because the app always knows which sensor it's asking about. So what does a row look like?</p>`,
`<p>Bigtable הוא הגרסה המנוהלת של המערכת ש-Google תיארה במאמר Bigtable מ-2006. גם HBase נבנה לפי אותו עיצוב, והמנוע שמתחת הוא עץ LSM (ראה <a href="#/lesson/db-storage-engines">מנועי אחסון</a>). חשוב עליו כעל <strong>טבלה אחת שממוינת לפי key</strong>, שנותנת throughput עצום עם latency של מילישניות בודדות. היא מחזיקה מ-terabytes ועד petabytes ומגישה מיליוני פעולות בשנייה, כל עוד קוראים לפי row key או לפי טווח של keys.</p>
<p>זה התנאי: אתה חייב לדעת את ה-key, או את ההתחלה שלו, של מה שאתה רוצה לקרוא. כשהוא מתקיים, זה מתאים ל-time series ולטלמטריה של IoT, לפיצ'רים של ad-tech והמלצות, להיסטוריית events של משתמשים, לסימנים של הונאה, ל-ticks פיננסיים, להגשת פיצ'רים ל-ML, ולגרפים גדולים שנשמרים כשורות של שכנים.</p>
<p>כשהוא לא מתקיים, זאת בחירה גרועה. אין שאילתות חופשיות על כל עמודה, אין joins ואין טרנזקציות על כמה שורות. זה גם בזבזני למידע קטן: מתחת לבערך 1 TB, nodes שתמיד דולקים עולים יותר ממה שהם נותנים. הטבלה הזאת מראה לאן ללכת במקום:</p>
<table>
<tr><th>צורך</th><th>הבחירה</th><th>למה לא Bigtable</th></tr>
<tr><td>מיליוני כתיבות בשנייה, קריאה לפי מפתח או prefix, time series</td><td><strong>Bigtable</strong></td><td>-</td></tr>
<tr><td>אנליטיקת SQL אד-הוק על מיליארדי שורות</td><td>BigQuery</td><td>Bigtable סורק הכל כשאין מפתח; BigQuery הוא columnar ו-serverless</td></tr>
<tr><td>דאטה רלציוני, טרנזקציות ACID על כמה שורות, strong consistency</td><td>Spanner</td><td>ב-Bigtable האטומיות היא רק ברמת שורה; ה-replicas הם eventually consistent</td></tr>
<tr><td>מסמכים של אפליקציית מובייל או ווב, סנכרון בזמן אמת, אפס ops</td><td>Firestore</td><td>ל-Bigtable אין SDKs ללקוחות, אין security rules, ויש מינימום של nodes</td></tr>
<tr><td>אפליקציית OLTP רגילה שנכנסת בשרת אחד</td><td>Cloud SQL או AlloyDB</td><td>היית מוותר על SQL ועל secondary indexes בשביל scale שאתה לא צריך</td></tr>
</table>
<p>הרבה מערכות משתמשות בשניים מהם ביחד. Bigtable מגיש את הנתיב החם, למשל הערכים האחרונים של מכשיר תוך מילישניות, ו-BigQuery מנתח את ההיסטוריה, שמגיעה אליו דרך change stream, Dataflow או federated queries.</p>
<p>החיישנים שלנו עוברים את המבחן, כי האפליקציה תמיד יודעת על איזה חיישן היא שואלת. אז איך נראית שורה?</p>`
      )
    },
    {
      h: t("What a row holds, and what a node carries", "מה שורה מחזיקה, וכמה node סוחב"),
      body: t(
`<p>A row has a key, and its values sit in <strong>cells</strong>. To reach a cell you name a <strong>column family</strong>, then a <strong>column qualifier</strong>, and each cell can keep several versions with timestamps. Families are declared in the schema, and they hold the rule for deleting old data. Qualifiers are free: you create one by writing to it, so every row can have different columns, and an empty cell costs nothing. Rows are sorted by the bytes of the key, from left to right.</p>
<p>The sorted table is cut into <strong>tablets</strong>, which are ranges of keys, and nodes serve them. An <strong>instance</strong> has one or more <strong>clusters</strong>, each in one zone (up to 8 regions), and each cluster has <strong>nodes</strong>. The data itself lives on Colossus and not on the nodes. Adding a node moves only the <em>ownership</em> of tablets, so rebalancing takes minutes and not hours.</p>
<p>Here are the limits. For time series, the row size in the third line is the one to watch:</p>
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
<p>How many nodes do you need? Google publishes starting estimates per node, for rows of 1 KB and a load of only reads or only writes. Compare the two storage types on reads:</p>
<table>
<tr><th>Storage</th><th>Reads</th><th>Writes</th><th>Scans</th></tr>
<tr><td>SSD</td><td>up to 17,000 rows/s</td><td>up to 14,000 rows/s</td><td>up to 220 MBps</td></tr>
<tr><td>HDD</td><td>up to 500 rows/s</td><td>up to 10,000 rows/s</td><td>up to 180 MBps</td></tr>
</table>
<p>SSD reads are 34 times faster in rows per second, so HDD makes sense only for a large archive that you rarely read, and mostly by scanning. The storage type of a cluster can't be changed. When you plan, aim for about <strong>60% CPU for latency-sensitive work</strong>, up to 90% for batch work, and 60-70% of the storage per node.</p>
<p>Two <strong>editions</strong> exist since April 2026, and older instances became Enterprise. <strong>Enterprise</strong> includes autoscaling, replication, Data Boost, continuous materialized views and tiered storage. <strong>Enterprise Plus</strong> adds an in-memory tier for reads under a millisecond, hotspot mitigation and longer backup retention.</p>
<p>All these numbers assume that the load is spread between the nodes. In our load test it wasn't, and the reason is the key.</p>`,
`<p>לשורה יש key, והערכים שלה יושבים ב-<strong>cells</strong>. כדי להגיע ל-cell נותנים שם של <strong>column family</strong>, אחר כך <strong>column qualifier</strong>, וכל cell יכול לשמור כמה גרסאות עם timestamps. ה-families מוגדרים ב-schema, והם מחזיקים את הכלל למחיקת מידע ישן. ה-qualifiers חופשיים: יוצרים אחד כשכותבים אליו, ולכן לכל שורה יכולות להיות עמודות אחרות, ו-cell ריק לא עולה כלום. השורות ממוינות לפי ה-bytes של ה-key, משמאל לימין.</p>
<p>הטבלה הממוינת נחתכת ל-<strong>tablets</strong>, שהם טווחים של keys, ו-nodes מגישים אותם. ל-<strong>instance</strong> יש <strong>cluster</strong> אחד או יותר, כל אחד ב-zone אחד (עד 8 regions), ולכל cluster יש <strong>nodes</strong>. המידע עצמו יושב על Colossus ולא על ה-nodes. הוספת node מעבירה רק את <em>הבעלות</em> על tablets, ולכן האיזון מחדש לוקח דקות ולא שעות.</p>
<p>אלה המגבלות. ב-time series, השורה לעקוב אחריה היא השלישית, גודל השורה:</p>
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
<p>כמה nodes צריך? Google מפרסמת הערכות התחלתיות לכל node, לשורות של 1 KB ולעומס של קריאות בלבד או כתיבות בלבד. השווה את שני סוגי האחסון בקריאות:</p>
<table>
<tr><th>Storage</th><th>קריאות</th><th>כתיבות</th><th>סריקות</th></tr>
<tr><td>SSD</td><td>עד 17,000 שורות בשנייה</td><td>עד 14,000 שורות בשנייה</td><td>עד 220 MBps</td></tr>
<tr><td>HDD</td><td>עד 500 שורות בשנייה</td><td>עד 10,000 שורות בשנייה</td><td>עד 180 MBps</td></tr>
</table>
<p>SSD קורא פי 34 יותר שורות בשנייה, ולכן HDD הגיוני רק לארכיון גדול שקוראים לעיתים רחוקות, ובעיקר בסריקה. אי אפשר לשנות את סוג האחסון של cluster. בתכנון, כוון לבערך <strong>60% CPU לעבודה שרגישה ל-latency</strong>, עד 90% לעבודת batch, ובין 60% ל-70% מהאחסון של כל node.</p>
<p>מאפריל 2026 יש שני <strong>editions</strong>, ו-instances ישנים הפכו ל-Enterprise. <strong>Enterprise</strong> כולל autoscaling, רפליקציה, Data Boost, continuous materialized views ו-tiered storage. <strong>Enterprise Plus</strong> מוסיף שכבת זיכרון לקריאות בפחות ממילישנייה, טיפול ב-hotspots ושמירה ארוכה יותר של גיבויים.</p>
<p>כל המספרים האלה מניחים שהעומס מפוזר בין ה-nodes. ב-load test שלנו הוא לא היה, והסיבה היא ה-key.</p>`
      )
    },
    {
      h: t("Building the row key from the questions", "בונים את ה-row key מתוך השאלות"),
      body: t(
`<p><strong>The row key is the only index.</strong> So don't start from the data. Start from the questions, and build a key that turns each one into a single row or one continuous range.</p>
<p>Our main question is "the last ten readings of sensor a17". The key that starts with the time fails twice. All new readings have almost the same time, so they all go to the last tablet, on one node. And the readings of a17 are scattered among those of every other sensor. <strong>Never lead with a timestamp or a sequential id.</strong> Lead with a field that has many values and spreads evenly, such as a device, a user or a tenant. Moving the fields you search by into the key is called <strong>field promotion</strong>, and it goes from the most general field to the most specific.</p>
<p>Now all the readings of a17 sit together, but the oldest come first. A <strong>reverse timestamp</strong>, <code>Long.MAX_VALUE - epochMillis</code> with leading zeros, turns the order around. The full key is <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code>, and "the last ten" is a scan from the prefix with <code>limit=10</code>.</p>
<p>A few more tools help in special cases. <strong>Salting</strong> puts <code>hash(id) % N</code> in front of a key that has no field that spreads naturally. It spreads the writes, but one range scan becomes N scans, so use it only when you must. For web pages, a <strong>reversed domain name</strong> (<code>com.example.www</code>) keeps the pages of a site together. And always keep keys short, because they're stored with every cell. Separate the parts with <code>#</code>, and pad numbers so that sorting as text gives the same order as sorting as numbers.</p>
<p>The next temptation is one row per device that keeps growing. It would reach the 100 MB guidance and become a hotspot of its own. For time series, <strong>tall and narrow beats short and wide</strong>: one row per device per time bucket, or one per event.</p>
<p><strong>Column families</strong> group columns that you read together and that expire together, because the garbage-collection (GC) policy belongs to the family. It can be <code>maxversions=1</code>, <code>maxage=30d</code>, or a union or intersection of the two. GC runs in the background and can take up to a week. Until then expired cells may still appear, so add a timestamp filter, or a "latest N cells" filter, where it matters.</p>
<p><strong>Transactions</strong> have one simple boundary, the row. All the changes to one row in one request are atomic, and nothing larger is. <code>CheckAndMutate</code> (write if a condition holds) and <code>ReadModifyWrite</code> (increment or append) also work on one row, and they need an app profile with single-cluster routing, which we'll meet soon. So whatever must change together should live in one row.</p>
<p>Time to try the key.</p>`,
`<p><strong>ה-row key הוא ה-index היחיד.</strong> לכן אל תתחיל מהמידע. התחל מהשאלות, ובנה key שהופך כל אחת מהן לשורה בודדת או לטווח רציף אחד.</p>
<p>השאלה העיקרית שלנו היא "עשר הקריאות האחרונות של חיישן a17". ה-key שמתחיל בזמן נכשל פעמיים. לכל הקריאות החדשות יש כמעט אותו זמן, ולכן כולן הולכות ל-tablet האחרון, על node אחד. והקריאות של a17 מפוזרות בין אלה של כל שאר החיישנים. <strong>אף פעם אל תתחיל ב-timestamp או ב-id עוקב.</strong> התחל בשדה שיש לו הרבה ערכים והוא מתפזר באופן שווה, כמו מכשיר, משתמש או tenant. להעברה של שדות החיפוש לתוך ה-key קוראים <strong>field promotion</strong>, והיא הולכת מהשדה הכללי ביותר לספציפי ביותר.</p>
<p>עכשיו כל הקריאות של a17 יושבות ביחד, אבל הישנות מופיעות ראשונות. <strong>Reverse timestamp</strong>, כלומר <code>Long.MAX_VALUE - epochMillis</code> עם אפסים מובילים, הופך את הסדר. ה-key המלא הוא <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code>, ו"עשר האחרונות" היא סריקה מה-prefix עם <code>limit=10</code>.</p>
<p>עוד כמה כלים עוזרים במקרים מיוחדים. <strong>Salting</strong> שם <code>hash(id) % N</code> לפני key שאין לו שדה שמתפזר באופן טבעי. זה מפזר את הכתיבות, אבל סריקת טווח אחת הופכת ל-N סריקות, אז השתמש בזה רק כשאין ברירה. לדפי אינטרנט, <strong>שם domain הפוך</strong> (<code>com.example.www</code>) שומר את הדפים של אתר אחד ביחד. ותמיד שמור על keys קצרים, כי הם נשמרים עם כל cell. הפרד בין החלקים עם <code>#</code>, ורפד מספרים באפסים כדי שמיון כטקסט ייתן אותו סדר כמו מיון כמספרים.</p>
<p>הפיתוי הבא הוא שורה אחת לכל מכשיר, שממשיכה לגדול. היא תגיע להמלצה של 100 MB ותהפוך ל-hotspot בעצמה. ב-time series, <strong>גבוה וצר עדיף על נמוך ורחב</strong>: שורה לכל מכשיר ולכל חלון זמן, או שורה לכל event.</p>
<p><strong>Column families</strong> מקבצים עמודות שקוראים ביחד ושפגות ביחד, כי מדיניות ה-garbage collection (GC) שייכת ל-family. היא יכולה להיות <code>maxversions=1</code>, <code>maxage=30d</code>, או איחוד או חיתוך של השתיים. ה-GC רץ ברקע ויכול לקחת עד שבוע. עד אז cells שפגו עוד עלולים להופיע, אז הוסף פילטר של timestamp, או פילטר שמחזיר רק את ה-cells האחרונים, איפה שזה חשוב.</p>
<p>ל<strong>טרנזקציות</strong> יש גבול פשוט אחד, השורה. כל השינויים בשורה אחת בבקשה אחת הם אטומיים, ושום דבר גדול יותר לא. גם <code>CheckAndMutate</code> (לכתוב אם מתקיים תנאי) ו-<code>ReadModifyWrite</code> (להגדיל או להוסיף לסוף) עובדים על שורה אחת, והם צריכים app profile עם single-cluster routing, שנפגוש עוד מעט. לכן מה שחייב להשתנות ביחד צריך לחיות בשורה אחת.</p>
<p>הגיע הזמן לנסות את ה-key.</p>`
      )
    },
    {
      h: t("Writing a reading and getting the last ten", "כותבים קריאה ומקבלים את עשר האחרונות"),
      body: t(
`<p><code>gcloud</code> creates the instance, and <code>cbt</code> is the small command-line tool that works with tables. Look at the last two commands, where the key is written and then read by its prefix:</p>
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
<p>The cluster grows between 1 and 10 nodes to hold 60% CPU. The two families have different lifetimes: <code>stats</code> lives 30 days and <code>raw</code> keeps one version. The read names only the prefix <code>device#a17#</code>, and Bigtable goes straight to that part of the table.</p>
<p>The same in Terraform. Note that the GC policy is a resource of its own:</p>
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
<p>In the application you build the key in code. Look at how <code>rev</code> is calculated and at the end of the range:</p>
<pre>import sys, time
from google.cloud import bigtable

table = bigtable.Client(project="my-proj").instance("telemetry").table("events")

rev = sys.maxsize - int(time.time() * 1000)
row = table.direct_row(f"device#a17#{rev:019d}".encode())
row.set_cell("stats", b"temp", b"21.5")
row.commit()

for r in table.read_rows(start_key=b"device#a17#", end_key=b"device#a17$", limit=10):
    print(r.row_key, r.cells["stats"][b"temp"][0].value)</pre>
<p><code>rev</code> gets smaller as time passes, so the newest row sorts first. The end key replaces the last <code>#</code> with <code>$</code>, which is the next byte, and so the range covers every key that starts with <code>device#a17#</code> and nothing else.</p>
<p>This runs on one cluster in one zone. What if that zone fails?</p>`,
`<p><code>gcloud</code> יוצר את ה-instance, ו-<code>cbt</code> הוא כלי שורת הפקודה הקטן שעובד עם טבלאות. הסתכל על שתי הפקודות האחרונות, שבהן ה-key נכתב ואז נקרא לפי ה-prefix שלו:</p>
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
<p>ה-cluster גדל בין node אחד ל-10 כדי להחזיק 60% CPU. לשני ה-families יש אורך חיים שונה: <code>stats</code> חי 30 יום ו-<code>raw</code> שומר גרסה אחת. הקריאה נותנת רק את ה-prefix <code>device#a17#</code>, ו-Bigtable הולך ישר לחלק הזה של הטבלה.</p>
<p>אותו דבר ב-Terraform. שים לב שמדיניות ה-GC היא resource נפרד:</p>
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
<p>באפליקציה בונים את ה-key בקוד. הסתכל איך מחושב <code>rev</code> ואיפה הטווח נגמר:</p>
<pre>import sys, time
from google.cloud import bigtable

table = bigtable.Client(project="my-proj").instance("telemetry").table("events")

rev = sys.maxsize - int(time.time() * 1000)
row = table.direct_row(f"device#a17#{rev:019d}".encode())
row.set_cell("stats", b"temp", b"21.5")
row.commit()

for r in table.read_rows(start_key=b"device#a17#", end_key=b"device#a17$", limit=10):
    print(r.row_key, r.cells["stats"][b"temp"][0].value)</pre>
<p>הערך של <code>rev</code> קטן ככל שהזמן עובר, ולכן השורה החדשה ביותר ממוינת ראשונה. ה-key של הסוף מחליף את ה-<code>#</code> האחרון ב-<code>$</code>, שהוא ה-byte הבא, וכך הטווח מכסה כל key שמתחיל ב-<code>device#a17#</code> ושום דבר אחר.</p>
<p>כל זה רץ על cluster אחד ב-zone אחד. מה אם ה-zone הזה נופל?</p>`
      )
    },
    {
      h: t("A second cluster, and finding the hot key", "cluster שני, ואיך מוצאים את ה-key החם"),
      body: t(
`<p>Add a cluster in another zone or region, and Bigtable copies every table between them. The copy is asynchronous and <strong>eventually consistent</strong>, usually seconds behind. Which cluster answers a request depends on the <strong>app profile</strong> that the client uses. In the table, notice what you give up for automatic failover:</p>
<table>
<tr><th>App profile routing</th><th>Behavior</th><th>Use for</th></tr>
<tr><td>Single-cluster</td><td>All requests go to one cluster; read-your-writes; single-row transactions allowed; failover is manual (change the profile)</td><td>Writers needing CheckAndMutate/ReadModifyWrite; isolating batch jobs on their own cluster</td></tr>
<tr><td>Multi-cluster</td><td>Nearest available cluster, automatic failover; no single-row transactions; a read can miss a write just made via another cluster</td><td>Serving reads with the highest availability</td></tr>
</table>
<p>You don't choose one for the whole company. A common layout has an <code>ingest</code> profile that goes to cluster A and allows transactions, a <code>serving</code> profile with multi-cluster routing, and a <code>batch</code> profile fixed to cluster B, so that analytics doesn't slow down the app (Data Boost is another way to do batch reads). Separate profiles also show you who creates the load. As of 2026, the SLA is 99.9% for one cluster or single-cluster routing. With multi-cluster routing it's 99.99% across fewer than 3 regions, and 99.999% across 3 or more.</p>
<p><strong>Security</strong> is IAM with service accounts, <code>roles/bigtable.user</code> for read and write and <code>roles/bigtable.reader</code> for reading, and you can grant them per table. Bigtable is a Google API endpoint, so use Private Google Access or Private Service Connect, with VPC Service Controls around it. CMEK is set per cluster, for compliance.</p>
<p><strong>Scaling</strong> follows a CPU target and storage, per cluster. New nodes take load within minutes, but after a sudden spike the rebalancing can need up to about 20 minutes to help fully. Scale before a peak that you know about.</p>
<p>And when more nodes don't help, as in our load test, open <strong>Key Visualizer</strong>. It's a heatmap of key ranges over time. A bright diagonal means sequential keys, because the hot point moves along with the clock. A bright horizontal line means one hot row.</p>
<p><strong>The cost</strong> is node-hours first. Nodes are always on, in every cluster, so replication multiplies them. Then come storage per GB-month (SSD costs several times more than HDD), replication traffic between regions, and backups by their size. Common surprises are a development environment with 3 clusters, an autoscaling maximum that a hot key pushes up without any benefit, and a batch job that scans a whole table on the serving cluster.</p>
<p><strong>Alert on</strong> the CPU of the hottest node and not on the average, because the average is what hid our problem. Add storage per node, p99 server latency, replication latency, and the server error rate per app profile.</p>`,
`<p>הוסף cluster ב-zone או ב-region אחר, ו-Bigtable יעתיק ביניהם כל טבלה. ההעתקה אסינכרונית ו-<strong>eventually consistent</strong>, בדרך כלל בפיגור של שניות. איזה cluster עונה לבקשה תלוי ב-<strong>app profile</strong> שהלקוח משתמש בו. בטבלה, שים לב על מה מוותרים בשביל failover אוטומטי:</p>
<table>
<tr><th>Routing של app profile</th><th>התנהגות</th><th>שימוש</th></tr>
<tr><td>Single-cluster</td><td>כל הבקשות הולכות ל-cluster אחד; read-your-writes; טרנזקציות של שורה אחת מותרות; failover ידני (משנים את ה-profile)</td><td>כותבים שצריכים CheckAndMutate או ReadModifyWrite; בידוד של batch jobs על cluster משלהם</td></tr>
<tr><td>Multi-cluster</td><td>ה-cluster הזמין הקרוב, failover אוטומטי; אין טרנזקציות של שורה אחת; קריאה יכולה לפספס כתיבה שנעשתה הרגע דרך cluster אחר</td><td>הגשת קריאות עם הזמינות הכי גבוהה</td></tr>
</table>
<p>לא בוחרים אחד לכל החברה. מבנה מקובל כולל profile בשם <code>ingest</code> שהולך ל-cluster A ומרשה טרנזקציות, profile בשם <code>serving</code> עם multi-cluster routing, ו-profile בשם <code>batch</code> שקבוע על cluster B, כדי ש-analytics לא יאט את האפליקציה (Data Boost הוא דרך נוספת לקריאות batch). Profiles נפרדים גם מראים לך מי יוצר את העומס. נכון ל-2026, ה-SLA הוא 99.9% ל-cluster אחד או ל-single-cluster routing. עם multi-cluster routing הוא 99.99% בפחות מ-3 regions, ו-99.999% ב-3 או יותר.</p>
<p><strong>האבטחה</strong> היא IAM עם service accounts, <code>roles/bigtable.user</code> לקריאה וכתיבה ו-<code>roles/bigtable.reader</code> לקריאה, ואפשר לתת אותם לכל טבלה. Bigtable הוא endpoint של Google API, אז השתמש ב-Private Google Access או ב-Private Service Connect, עם VPC Service Controls סביבו. CMEK מוגדר לכל cluster, בשביל compliance.</p>
<p><strong>ה-scaling</strong> עובד לפי יעד CPU ולפי אחסון, לכל cluster. Nodes חדשים מקבלים עומס תוך דקות, אבל אחרי קפיצה פתאומית האיזון מחדש עשוי לקחת עד בערך 20 דקות עד שהוא עוזר במלואו. הגדל לפני שיא שאתה יודע עליו.</p>
<p>וכשעוד nodes לא עוזרים, כמו ב-load test שלנו, פתח את <strong>Key Visualizer</strong>. זאת מפת חום של טווחי keys לאורך זמן. אלכסון בהיר אומר keys עוקבים, כי הנקודה החמה זזה יחד עם השעון. קו אופקי בהיר אומר שורה חמה אחת.</p>
<p><strong>העלות</strong> היא קודם כול שעות של nodes. הם תמיד דולקים, בכל cluster, ולכן רפליקציה מכפילה אותם. אחר כך באים אחסון לכל GB בחודש (SSD עולה פי כמה מ-HDD), תעבורת רפליקציה בין regions, וגיבויים לפי הגודל שלהם. הפתעות נפוצות הן סביבת פיתוח עם 3 clusters, מקסימום autoscaling ש-key חם דוחף למעלה בלי שום תועלת, ו-batch job שסורק טבלה שלמה על ה-cluster של ה-serving.</p>
<p><strong>הגדר התראות</strong> על ה-CPU של ה-node הכי חם ולא על הממוצע, כי הממוצע הוא מה שהסתיר את הבעיה שלנו. הוסף אחסון לכל node, p99 server latency, replication latency, ושיעור שגיאות שרת לכל app profile.</p>`
      )
    },
    {
      h: t("Moving from HBase or Cassandra", "מעבר מ-HBase או מ-Cassandra"),
      body: t(
`<p>The products below look alike from outside, with rows, families and huge scale. The difference is in how they distribute keys, so read the last column for the words "hash" and "sort":</p>
<table>
<tr><th>Cloud</th><th>Closest service</th><th>Key difference from Bigtable</th></tr>
<tr><td>AWS</td><td>Amazon Keyspaces (Cassandra) or DynamoDB; HBase on EMR</td><td>Hash-partitioned by partition key with sorting only inside a partition, versus Bigtable's single global sort order; serverless capacity instead of nodes</td></tr>
<tr><td>Azure</td><td>Cosmos DB for Apache Cassandra, Azure Managed Instance for Apache Cassandra</td><td>Cassandra model (hash partitions, tunable consistency, multi-row batches in a partition), RU/s or VM-based sizing</td></tr>
<tr><td>Self-managed</td><td>Apache HBase, Cassandra, ScyllaDB</td><td>HBase is the closest model and API; you run region servers, HDFS and compactions yourself</td></tr>
</table>
<p><strong>From HBase</strong> the move is short. Bigtable speaks the HBase API through its HBase client for Java, so most code changes only the connection, and HBase snapshots can be imported. Coprocessors, custom filters, namespaces as security boundaries and some admin calls aren't supported.</p>
<p><strong>From Cassandra</strong> you have to rethink the keys. Cassandra hashes the partition key, so a clustering column that starts with time was fine there. In Bigtable the whole key is sorted globally, and the same layout becomes a hotspot unless the key begins with the partition field.</p>
<p>That was the mistake in our load test. The key began with the time, so the whole company wrote to one tablet, and new nodes had nothing to take over. With <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code> the writes spread between sensors, and the last ten readings are the first ten rows of a prefix. If you remember one sentence, let it be this: write down the questions first, and the key will follow.</p>
<p>Compare this design with <a href="#/lesson/db-wide-column-kv">DynamoDB & Cassandra in Practice</a>, and see <a href="#/lesson/db-time-series">Time-Series Databases</a> for cases where a dedicated product is simpler.</p>`,
`<p>המוצרים כאן נראים דומים מבחוץ, עם שורות, families ו-scale ענק. ההבדל הוא באיך הם מחלקים keys, אז חפש בעמודה האחרונה את ההבדל בין חלוקה ב-hash למיון:</p>
<table>
<tr><th>ענן</th><th>השירות הכי קרוב</th><th>ההבדל המרכזי מ-Bigtable</th></tr>
<tr><td>AWS</td><td>Amazon Keyspaces (Cassandra) או DynamoDB; HBase על EMR</td><td>חלוקה ב-hash לפי partition key עם מיון רק בתוך partition, לעומת סדר מיון גלובלי אחד ב-Bigtable; capacity שהוא serverless במקום nodes</td></tr>
<tr><td>Azure</td><td>Cosmos DB for Apache Cassandra, Azure Managed Instance for Apache Cassandra</td><td>המודל של Cassandra (partitions לפי hash, consistency שאפשר לכוונן, batches של כמה שורות בתוך partition), גודל לפי RU/s או לפי VMs</td></tr>
<tr><td>Self-managed</td><td>Apache HBase, Cassandra, ScyllaDB</td><td>HBase הוא המודל וה-API הכי קרובים; את ה-region servers, HDFS וה-compactions אתה מריץ בעצמך</td></tr>
</table>
<p><strong>מ-HBase</strong> המעבר קצר. Bigtable מדבר את ה-HBase API דרך ה-HBase client שלו ל-Java, ולכן ברוב הקוד משתנה רק החיבור, ואפשר לייבא snapshots של HBase. אין תמיכה ב-coprocessors, בפילטרים מותאמים, ב-namespaces כגבול אבטחה ובחלק מקריאות ה-admin.</p>
<p><strong>מ-Cassandra</strong> צריך לחשוב מחדש על ה-keys. Cassandra עושה hash ל-partition key, ולכן clustering column שמתחיל בזמן היה שם בסדר. ב-Bigtable כל ה-key ממוין באופן גלובלי, ואותו מבנה הופך ל-hotspot אלא אם ה-key מתחיל בשדה של ה-partition.</p>
<p>זאת הייתה הטעות ב-load test שלנו. ה-key התחיל בזמן, ולכן כל החברה כתבה ל-tablet אחד, ול-nodes חדשים לא היה מה לקחת. עם <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code> הכתיבות מתפזרות בין החיישנים, ועשר הקריאות האחרונות הן עשר השורות הראשונות של prefix. אם תזכור משפט אחד, שיהיה זה: כתוב קודם את השאלות, וה-key יבוא אחריהן.</p>
<p>השווה את העיצוב הזה ל-<a href="#/lesson/db-wide-column-kv">DynamoDB ו-Cassandra בפועל</a>, וראה ב-<a href="#/lesson/db-time-series">databases של time series</a> מתי מוצר ייעודי פשוט יותר.</p>`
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
      a: t("Load is 200,000 writes/s, about 15 SSD nodes at full speed, so plan roughly 24 to stay near 60% CPU. Key: <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code>: writes spread across all devices, the last hour of one device is a prefix scan of 360 rows, newest first. The daily report doesn't need a time-first key (that would be a hotspot); run it as a batch scan with Data Boost or on a separate cluster via its own app profile, filtering by timestamp, or export to BigQuery and report there. Put readings in one family with maxage=90d, and keep a separate 'latest' row or table per device if the dashboard only needs current values.", "העומס הוא 200,000 כתיבות בשנייה, בערך 15 nodes של SSD בניצולת מלאה, ולכן מתכננים בערך 24 כדי להישאר סביב 60% CPU. המפתח: <code>device#&lt;deviceId&gt;#&lt;reverseTs&gt;</code>: הכתיבות מתפזרות על כל המכשירים, והשעה האחרונה של מכשיר היא prefix scan של 360 שורות, מהחדשה לישנה. הדוח היומי לא צריך מפתח שמתחיל בזמן (זה היה hotspot); מריצים אותו כ-batch scan עם Data Boost או על cluster נפרד דרך app profile משלו, עם filter לפי timestamp, או עושים export ל-BigQuery ומפיקים את הדוח שם. את הקריאות שמים ב-family אחד עם maxage=90d, ושומרים שורה או טבלת 'latest' נפרדת לכל מכשיר אם ה-dashboard צריך רק ערכים נוכחיים.") },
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
