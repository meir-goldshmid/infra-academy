window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* Principal Engineer Playbook — data & scale: DB landscape, kinds of scaling, CAP/PACELC, clusters */

INFRA.lessons.push({
  id: "pr-db-landscape",
  track: "principal",
  order: 10,
  icon: "🗃️",
  level: 3,
  minutes: 18,
  title: { en: "The Database Landscape: Every Kind of DB and When to Use It", he: "מפת מסדי הנתונים: כל סוג DB ומתי להשתמש בו" },
  tldr: {
    en: "Pick a database by its access pattern, not by hype: relational by default, then add a specialist (KV, document, wide-column, search, time-series, graph, vector, columnar) only when a concrete query shape demands it.",
    he: "בוחרים database לפי דפוס הגישה, לא לפי ההייפ: relational כברירת מחדל, ומוסיפים מומחה (KV, document, wide-column, search, time-series, graph, vector, columnar) רק כשצורת query קונקרטית דורשת את זה."
  },
  intro: {
    en: `<p>You're in a design review for a new product. The document names five databases: one for users, one for search, one for metrics, one "for scale", and one because somebody used it in a previous job. Each choice has a sentence that defends it. The team that will operate all five has three people.</p>
<p>You don't need to be an expert in each of those products to review the document. You need to know what each <em>kind</em> of database is built to do, what it pays for that, and which question decides between them.</p>
<p>This lesson gives you a map of the kinds, shows how a query looks in each, explains the two design choices underneath, and ends with a decision path and a list of questions. With these you can say which of the five should stay.</p>`,
    he: `<p>אתה ב-design review של מוצר חדש. במסמך מופיעים חמישה databases: אחד למשתמשים, אחד לחיפוש, אחד למטריקות, אחד "בשביל scale", ואחד כי מישהו עבד איתו במקום הקודם. לכל בחירה יש משפט שמגן עליה. בצוות שיתפעל את כל החמישה יש שלושה אנשים.</p>
<p>כדי לבדוק את המסמך אתה לא צריך להיות מומחה בכל אחד מהמוצרים. אתה צריך לדעת מה כל <em>סוג</em> של database בנוי לעשות, מה הוא משלם על זה, ואיזו שאלה מכריעה ביניהם.</p>
<p>השיעור נותן לך מפה של הסוגים, מראה איך נראית שאילתה בכל אחד, מסביר את שתי ההחלטות שמתחת למכסה, ומסתיים במסלול החלטה וברשימת שאלות. איתם תוכל להגיד מי מהחמישה צריך להישאר.</p>`
  },
  analogy: {
    en: "Databases are the tools in a workshop. Postgres is the Swiss-army knife — it does 80% of jobs well. Redis is a sticky-note wall: instant to read, but small and you'd better have a backup. Cassandra is a warehouse of numbered shelves: you can put away millions of boxes per second, but only if you know the shelf number. Elasticsearch is the library catalog: find any book by any word in it. ClickHouse is the accountant's spreadsheet: sum a billion rows in a second, but don't use it to update one cell. Neo4j is the family tree. A vector DB is 'find me songs that feel like this one'. A principal doesn't ask 'which DB is best?' — they ask 'what will I ask this data, how often, and how wrong may the answer be?'",
    he: "מסדי נתונים הם הכלים בסדנה. Postgres הוא האולר השוויצרי — עושה 80% מהעבודות טוב. Redis הוא קיר של פתקים דביקים: קריאה מיידית, אבל קטן — וכדאי שיהיה גיבוי. Cassandra הוא מחסן עם מדפים ממוספרים: אפשר לאחסן מיליוני קופסאות בשנייה, אבל רק אם יודעים את מספר המדף. Elasticsearch הוא קטלוג הספרייה: מוצאים כל ספר לפי כל מילה שבתוכו. ClickHouse הוא האקסל של רואה החשבון: סוכם מיליארד שורות בשנייה, אבל לא משתמשים בו כדי לעדכן תא אחד. Neo4j הוא עץ המשפחה. Vector DB זה 'תמצא לי שירים שמרגישים כמו השיר הזה'. Principal לא שואל 'איזה DB הכי טוב?' — הוא שואל 'מה אשאל את הדאטה הזה, כמה פעמים, וכמה מותר לתשובה לטעות?'"
  },
  sections: [
    {
      h: { en: "The map: 13 families at a glance", he: "המפה: 13 משפחות במבט אחד" },
      body: {
        en: `<p>There are hundreds of database products and about a dozen kinds. Products of the same kind have similar strengths, so it's enough to learn the kinds. Don't try to memorise this table. Read the last two columns, and look for the systems you already run:</p>
<table>
<tr><th>Family</th><th>Examples</th><th>Data model</th><th>Sweet spot</th><th>Don't use it for</th></tr>
<tr><td>Relational (OLTP)</td><td>Postgres, MySQL, SQL Server</td><td>Tables, rows, joins, constraints</td><td>Business data with invariants: orders, users, billing</td><td>10 TB of append-only telemetry; full-text search</td></tr>
<tr><td>Distributed SQL / NewSQL</td><td>Spanner, CockroachDB, YugabyteDB, TiDB</td><td>SQL tables auto-sharded + Raft/Paxos replicated</td><td>Global ACID, writes beyond one node, multi-region</td><td>Small apps (latency + cost tax); heavy analytics</td></tr>
<tr><td>Key-value</td><td>Redis, DynamoDB, Memcached, etcd</td><td>key → blob</td><td>Sessions, caches, counters, carts, feature flags, locks</td><td>Ad-hoc queries ("all users in Haifa")</td></tr>
<tr><td>Document</td><td>MongoDB, Couchbase, Firestore, Cosmos DB</td><td>JSON documents, nested</td><td>Aggregates read/written as a whole: product catalog, CMS, user profile</td><td>Many-to-many relations, cross-document transactions everywhere</td></tr>
<tr><td>Wide-column</td><td>Cassandra, ScyllaDB, Bigtable, HBase</td><td>partition key → sorted rows of columns</td><td>Massive write throughput, known access by key: messages, IoT, timelines</td><td>Unknown query patterns, joins, strong cross-row transactions</td></tr>
<tr><td>Graph</td><td>Neo4j, Neptune, Memgraph</td><td>Nodes + edges with properties</td><td>Multi-hop traversals: fraud rings, recommendations, IAM permission graphs</td><td>Simple CRUD; bulk aggregations</td></tr>
<tr><td>Time-series</td><td>Prometheus, TimescaleDB, InfluxDB, VictoriaMetrics</td><td>(series, timestamp) → value</td><td>Metrics, sensor data, downsampling, retention</td><td>High-cardinality per-user data (labels explode)</td></tr>
<tr><td>Search</td><td>Elasticsearch, OpenSearch, Solr, Meilisearch</td><td>Inverted index of documents</td><td>Full-text, fuzzy, facets, log search</td><td>Source of truth; transactional updates</td></tr>
<tr><td>Vector</td><td>pgvector, Pinecone, Milvus, Weaviate, Qdrant</td><td>Embedding vectors + ANN index (HNSW/IVF)</td><td>Semantic search, RAG, "similar items"</td><td>Exact lookups; anything a WHERE clause does</td></tr>
<tr><td>OLAP / columnar</td><td>ClickHouse, BigQuery, Snowflake, Redshift, DuckDB</td><td>Columns stored separately, compressed</td><td>Aggregations over billions of rows, dashboards, BI</td><td>Point updates, high-QPS single-row reads</td></tr>
<tr><td>Object store / lake</td><td>S3, GCS, Azure Blob + Parquet/Iceberg/Delta</td><td>Immutable files + table format</td><td>Cheap infinite storage, data lake, backups, ML datasets</td><td>Low-latency random reads/updates</td></tr>
<tr><td>Ledger / immutable</td><td>QLDB (retired), Postgres append-only + hash chain, TigerBeetle</td><td>Append-only, verifiable history</td><td>Money movements, audit trails</td><td>Mutable state that changes often</td></tr>
<tr><td>Embedded</td><td>SQLite, RocksDB, LevelDB, DuckDB</td><td>A library inside your process</td><td>Mobile/edge, local caches, storage engines inside other DBs</td><td>Many writers across machines</td></tr>
</table>
<p>Notice how often one family's "don't" is another family's sweet spot. Postgres isn't the place for full-text search over everything, and a search index isn't the place for the truth. That's why companies end up with more than one database, and also why each additional one needs a reason.</p>
<blockquote>💡 Real world: many successful companies run for years on Postgres, Redis, S3, a search index and a warehouse. Discord moved its messages from Cassandra to ScyllaDB only when it had trillions of them, and Uber, Shopify and GitHub stayed on MySQL far longer than the internet thought possible.</blockquote>
<p>A table of names stays abstract. What does working with each of them feel like?</p>`,
        he: `<p>יש מאות מוצרי database ובערך תריסר סוגים. למוצרים מאותו סוג יש חוזקות דומות, ולכן מספיק ללמוד את הסוגים. אל תנסה לשנן את הטבלה. קרא את שתי העמודות האחרונות, וחפש את המערכות שאתה כבר מריץ:</p>
<table>
<tr><th>משפחה</th><th>דוגמאות</th><th>מודל נתונים</th><th>איפה זה מצטיין</th><th>לא להשתמש בשביל</th></tr>
<tr><td>Relational (OLTP)</td><td>Postgres, MySQL, SQL Server</td><td>טבלאות, שורות, joins, constraints</td><td>דאטה עסקי עם invariants: הזמנות, משתמשים, חיובים</td><td>10 TB של טלמטריה append-only; full-text search</td></tr>
<tr><td>Distributed SQL / NewSQL</td><td>Spanner, CockroachDB, YugabyteDB, TiDB</td><td>טבלאות SQL עם sharding אוטומטי + שכפול Raft/Paxos</td><td>ACID גלובלי, כתיבות מעבר לשרת אחד, multi-region</td><td>אפליקציות קטנות (מס latency ועלות); אנליטיקה כבדה</td></tr>
<tr><td>Key-value</td><td>Redis, DynamoDB, Memcached, etcd</td><td>key → blob</td><td>Sessions, caches, מונים, עגלות, feature flags, locks</td><td>queries אד-הוק ("כל המשתמשים בחיפה")</td></tr>
<tr><td>Document</td><td>MongoDB, Couchbase, Firestore, Cosmos DB</td><td>מסמכי JSON מקוננים</td><td>Aggregates שנקראים ונכתבים כיחידה: קטלוג מוצרים, CMS, פרופיל משתמש</td><td>יחסי many-to-many, טרנזקציות בין מסמכים בכל מקום</td></tr>
<tr><td>Wide-column</td><td>Cassandra, ScyllaDB, Bigtable, HBase</td><td>partition key ← שורות ממוינות של עמודות</td><td>throughput כתיבה עצום, גישה ידועה לפי key: הודעות, IoT, timelines</td><td>דפוסי query לא ידועים, joins, טרנזקציות חזקות בין שורות</td></tr>
<tr><td>Graph</td><td>Neo4j, Neptune, Memgraph</td><td>Nodes + edges עם properties</td><td>מעברים בכמה קפיצות: טבעות הונאה, המלצות, גרף הרשאות IAM</td><td>CRUD פשוט; אגרגציות המוניות</td></tr>
<tr><td>Time-series</td><td>Prometheus, TimescaleDB, InfluxDB, VictoriaMetrics</td><td>(series, timestamp) → value</td><td>Metrics, חיישנים, downsampling, retention</td><td>דאטה per-user עם cardinality גבוה (ה-labels מתפוצצים)</td></tr>
<tr><td>Search</td><td>Elasticsearch, OpenSearch, Solr, Meilisearch</td><td>Inverted index של מסמכים</td><td>Full-text, חיפוש fuzzy, facets, חיפוש בלוגים</td><td>מקור אמת; עדכונים טרנזקציוניים</td></tr>
<tr><td>Vector</td><td>pgvector, Pinecone, Milvus, Weaviate, Qdrant</td><td>וקטורי embedding + אינדקס ANN (HNSW/IVF)</td><td>חיפוש סמנטי, RAG, "פריטים דומים"</td><td>lookups מדויקים; כל מה ש-WHERE עושה</td></tr>
<tr><td>OLAP / columnar</td><td>ClickHouse, BigQuery, Snowflake, Redshift, DuckDB</td><td>כל עמודה נשמרת בנפרד ודחוסה</td><td>אגרגציות על מיליארדי שורות, דשבורדים, BI</td><td>עדכוני שורה בודדת, קריאות נקודתיות ב-QPS גבוה</td></tr>
<tr><td>Object store / lake</td><td>S3, GCS, Azure Blob + Parquet/Iceberg/Delta</td><td>קבצים immutable + table format</td><td>אחסון זול ואינסופי, data lake, גיבויים, datasets ל-ML</td><td>קריאות/עדכונים אקראיים ב-latency נמוך</td></tr>
<tr><td>Ledger / immutable</td><td>QLDB (הופסק), Postgres append-only + hash chain, TigerBeetle</td><td>Append-only, היסטוריה ניתנת לאימות</td><td>תנועות כסף, audit trails</td><td>מצב שמשתנה כל הזמן</td></tr>
<tr><td>Embedded</td><td>SQLite, RocksDB, LevelDB, DuckDB</td><td>ספרייה בתוך ה-process</td><td>מובייל/edge, caches מקומיים, storage engines בתוך DBs אחרים</td><td>הרבה כותבים ממכונות שונות</td></tr>
</table>
<p>שים לב כמה פעמים ה"לא" של משפחה אחת הוא המקום שבו אחרת מצטיינת. Postgres הוא לא המקום ל-full-text search על הכול, ו-search index הוא לא המקום לאמת. לכן חברות מגיעות ליותר מ-database אחד, ולכן גם כל אחד נוסף צריך סיבה.</p>
<blockquote>💡 מהשטח: הרבה חברות מצליחות רצות שנים על Postgres, Redis, S3, search index ו-warehouse. Discord העבירה את ההודעות מ-Cassandra ל-ScyllaDB רק כשהיו לה טריליונים מהן, ואילו Uber, Shopify ו-GitHub נשארו על MySQL הרבה יותר זמן ממה שהאינטרנט חשב שאפשר.</blockquote>
<p>טבלה של שמות נשארת מופשטת. איך זה מרגיש לעבוד עם כל אחד מהם?</p>`
      }
    },
    {
      h: { en: "Same question, five databases (example queries)", he: "אותה שאלה, חמישה מסדי נתונים (queries לדוגמה)" },
      body: {
        en: `<p>The quickest way to feel the difference is to look at the query that each one was built for. Read these slowly, and with each one ask: what did I have to know in advance in order to write it?</p>
<pre>-- Relational (Postgres): invariants + joins
SELECT o.id, SUM(i.qty * i.price_cents) FROM orders o
JOIN order_items i ON i.order_id = o.id
WHERE o.customer_id = 42 GROUP BY o.id;

# Key-value (Redis): O(1) by key, nothing else
SET session:9f2c '{"user":42}' EX 1800
INCR ratelimit:42:2026-11-13T10:05

// Document (MongoDB): the aggregate in one read
db.products.find({ "category": "mugs", "price": { $lt: 50 } })

-- Wide-column (Cassandra CQL): design the table FOR the query
CREATE TABLE messages_by_channel (
  channel_id bigint, bucket int, message_id timeuuid, author bigint, body text,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
SELECT * FROM messages_by_channel WHERE channel_id=7 AND bucket=202611 LIMIT 50;

// Graph (Cypher): friends-of-friends who bought X
MATCH (me:User {id:42})-[:FRIEND]-&gt;()-[:FRIEND]-&gt;(f)-[:BOUGHT]-&gt;(p:Product {sku:'MUG-1'})
RETURN DISTINCT f LIMIT 20;

-- Time-series (PromQL): p99 latency per service, last 5 minutes
histogram_quantile(0.99, sum by (le, service) (rate(http_request_duration_seconds_bucket[5m])))

-- Vector (pgvector): 5 nearest documents by cosine distance
SELECT id, title FROM docs ORDER BY embedding &lt;=&gt; '[0.12, -0.03, ...]' LIMIT 5;

-- Columnar (ClickHouse): scan 2B rows, read only 2 columns
SELECT toStartOfHour(ts) h, count() FROM events WHERE ts &gt; now() - INTERVAL 1 DAY GROUP BY h;</pre>
<p>The Postgres query joins two tables that nobody designed for this question. The Redis commands need the exact key and can do nothing without it. MongoDB returns the whole product in one read, because it was stored whole.</p>
<p>The Cassandra example is the one to stop at. The table is called <code>messages_by_channel</code>, since it was created for one query only: the latest messages of a channel. The partition key says on which node the messages are, and the clustering order says that they're already sorted from new to old. Ask for "all the messages of an author", and this table can't help you. You'd write the data again to a second table.</p>
<p>The last ones ask questions that are hard to express in the others: how many hops away, what was the p99, what is similar, and how many per hour out of 2 billion.</p>
<blockquote>⚠️ Production tip: in Cassandra and DynamoDB you model the <em>queries first</em>, and duplicate the data for each access pattern. In a relational database you model the <em>entities first</em>, and the planner answers whatever you ask later. Mixing up the two mindsets is the most common reason for regretting NoSQL.</blockquote>
<p>Why can one engine sum two billion rows while another suffers? The answer is in how the bytes lie on the disk.</p>`,
        he: `<p>הדרך המהירה ביותר להרגיש את ההבדל היא להסתכל על השאילתה שכל אחד נבנה בשבילה. קרא לאט, ובכל אחת שאל: מה הייתי צריך לדעת מראש כדי לכתוב אותה?</p>
<pre>-- Relational (Postgres): invariants + joins
SELECT o.id, SUM(i.qty * i.price_cents) FROM orders o
JOIN order_items i ON i.order_id = o.id
WHERE o.customer_id = 42 GROUP BY o.id;

# Key-value (Redis): O(1) by key, nothing else
SET session:9f2c '{"user":42}' EX 1800
INCR ratelimit:42:2026-11-13T10:05

// Document (MongoDB): the aggregate in one read
db.products.find({ "category": "mugs", "price": { $lt: 50 } })

-- Wide-column (Cassandra CQL): design the table FOR the query
CREATE TABLE messages_by_channel (
  channel_id bigint, bucket int, message_id timeuuid, author bigint, body text,
  PRIMARY KEY ((channel_id, bucket), message_id)
) WITH CLUSTERING ORDER BY (message_id DESC);
SELECT * FROM messages_by_channel WHERE channel_id=7 AND bucket=202611 LIMIT 50;

// Graph (Cypher): friends-of-friends who bought X
MATCH (me:User {id:42})-[:FRIEND]-&gt;()-[:FRIEND]-&gt;(f)-[:BOUGHT]-&gt;(p:Product {sku:'MUG-1'})
RETURN DISTINCT f LIMIT 20;

-- Time-series (PromQL): p99 latency per service, last 5 minutes
histogram_quantile(0.99, sum by (le, service) (rate(http_request_duration_seconds_bucket[5m])))

-- Vector (pgvector): 5 nearest documents by cosine distance
SELECT id, title FROM docs ORDER BY embedding &lt;=&gt; '[0.12, -0.03, ...]' LIMIT 5;

-- Columnar (ClickHouse): scan 2B rows, read only 2 columns
SELECT toStartOfHour(ts) h, count() FROM events WHERE ts &gt; now() - INTERVAL 1 DAY GROUP BY h;</pre>
<p>השאילתה ב-Postgres מחברת שתי טבלאות שאף אחד לא תכנן במיוחד לשאלה הזאת. הפקודות של Redis צריכות את ה-key המדויק, ובלעדיו הן לא יכולות כלום. MongoDB מחזיר את כל המוצר בקריאה אחת, כי הוא נשמר שלם.</p>
<p>הדוגמה של Cassandra היא זאת שכדאי לעצור לידה. לטבלה קוראים <code>messages_by_channel</code>, כי היא נוצרה בשביל שאילתה אחת בלבד: ההודעות האחרונות של ערוץ. ה-partition key אומר על איזה node ההודעות נמצאות, וה-clustering order אומר שהן כבר ממוינות מהחדשה לישנה. אם תבקש "כל ההודעות של כותב מסוים", הטבלה הזאת לא תעזור. תצטרך לכתוב את הדאטה שוב לטבלה שנייה.</p>
<p>האחרונות שואלות שאלות שקשה לנסח בשאר: כמה קפיצות משם, מה היה ה-p99, מה דומה, וכמה היו בכל שעה מתוך 2 מיליארד.</p>
<blockquote>⚠️ טיפ מפרודקשן: ב-Cassandra וב-DynamoDB מתכננים <em>קודם את השאילתות</em>, ומשכפלים את הדאטה לכל דפוס גישה. ב-database רלציוני מתכננים <em>קודם את הישויות</em>, וה-planner עונה על מה שתשאל אחר כך. ערבוב בין שתי הגישות הוא הסיבה הנפוצה ביותר לחרטה על NoSQL.</blockquote>
<p>למה מנוע אחד מסכם שני מיליארד שורות בזמן שאחר סובל? התשובה היא באיך שה-bytes מונחים על הדיסק.</p>`
      }
    },
    {
      h: { en: "Under the hood: row vs column, B-tree vs LSM", he: "מתחת למכסה: שורה מול עמודה, B-tree מול LSM" },
      body: {
        en: `<p>Two decisions explain most of the behaviour. The first is what lies next to what, and the second is what happens on a write.</p>
<p><strong>Row storage</strong> (Postgres, MySQL) keeps all the fields of a row together on a page. It's perfect for "give me order 81 with everything in it", and for updating one row. For "the average price of 2 billion rows" it's terrible, since you read every column of every row only to use one of them.</p>
<p><strong>Column storage</strong> (ClickHouse, BigQuery, Parquet) keeps each column separately. Similar values sit next to each other and compress 5–20×. The average reads one column, and processes it in batches with SIMD instructions. The other side of the deal is that updating one row touches many files. So columnar systems like inserts in batches, and treat updates as something rare and heavy.</p>
<p>Now the write. A <strong>B-tree</strong> (Postgres, MySQL InnoDB, SQL Server) is a balanced tree of pages that are updated in place. Reads are predictable, 3–4 page hops for a billion rows. Random writes cause random I/O and page splits, so we call it <em>read-optimized</em>.</p>
<p>An <strong>LSM tree</strong> (Cassandra, ScyllaDB, RocksDB, HBase, and InfluxDB 1.x and 2.x) writes to a memtable in memory and to a commit log. The memtable is flushed to sorted files that never change (SSTables), and <em>compaction</em> merges them later. Writes are sequential and very fast. A read may check several files, with Bloom filters to skip some of them, and compaction uses CPU and disk in the background. It's <em>write-optimized</em>.</p>
<p>The same thing in four lines. Compare the length of the write path with the length of the read path:</p>
<pre>B-tree write:  find page -&gt; modify in place -&gt; WAL      (random I/O)
LSM write:     append WAL -&gt; memtable -&gt; flush SSTable   (sequential I/O)
LSM read:      memtable -&gt; bloom filter -&gt; SSTable L0..Ln
Amplification: B-tree pays on writes, LSM pays on reads + compaction (space amp ~1.1-2x)</pre>
<p>Nobody gets a free ride. The B-tree pays when you write, and the LSM tree pays when you read and in the background. There's more on this in <a href="#/lesson/infra-data-structures">the data structures inside infrastructure</a>.</p>
<blockquote>💡 Real world: when a Cassandra cluster "suddenly" becomes slow on reads, first check pending compactions and tombstones (<code>nodetool compactionstats</code>, <code>nodetool tablestats</code>). A delete in an LSM tree is a write, called a tombstone. That's why a table that behaves like a queue, with many deletes, is a classic Cassandra anti-pattern.</blockquote>
<p>You now know what each kind is good at, and why. How do you get from a requirement to a choice?</p>`,
        he: `<p>שתי החלטות מסבירות את רוב ההתנהגות. הראשונה היא מה מונח ליד מה, והשנייה היא מה קורה בכתיבה.</p>
<p><strong>אחסון לפי שורות</strong> (Postgres, MySQL) שומר את כל השדות של שורה ביחד על page. הוא מושלם ל"תן לי את הזמנה 81 עם כל מה שבה", ולעדכון של שורה אחת. ל"ממוצע המחיר של 2 מיליארד שורות" הוא גרוע, כי קוראים כל עמודה בכל שורה רק כדי להשתמש באחת מהן.</p>
<p><strong>אחסון לפי עמודות</strong> (ClickHouse, BigQuery, Parquet) שומר כל עמודה בנפרד. ערכים דומים יושבים זה ליד זה ונדחסים פי 5–20. חישוב הממוצע קורא עמודה אחת, ומעבד אותה בקבוצות עם הוראות SIMD. הצד השני של העסקה הוא שעדכון של שורה אחת נוגע בהרבה קבצים. לכן מערכות עמודתיות אוהבות inserts בקבוצות, ומתייחסות לעדכונים כמשהו נדיר וכבד.</p>
<p>ועכשיו הכתיבה. מבנה <strong>B-tree</strong> (Postgres, MySQL InnoDB, SQL Server) הוא עץ מאוזן של pages שמתעדכנים במקום. הקריאות צפויות, 3–4 קפיצות בין pages למיליארד שורות. כתיבות אקראיות גורמות ל-I/O אקראי ולפיצול של pages, ולכן אומרים שהוא <em>מותאם לקריאה</em>.</p>
<p>מבנה <strong>LSM tree</strong> (Cassandra, ScyllaDB, RocksDB, HBase, וגם InfluxDB בגרסאות 1.x ו-2.x) כותב ל-memtable בזיכרון ול-commit log. ה-memtable נשפך לקבצים ממוינים שלא משתנים (SSTables), וה-<em>compaction</em> ממזג אותם אחר כך. הכתיבות רציפות ומהירות מאוד. קריאה אולי צריכה לבדוק כמה קבצים, עם Bloom filters שעוזרים לדלג על חלקם, וה-compaction אוכל CPU ודיסק ברקע. הוא <em>מותאם לכתיבה</em>.</p>
<p>אותו דבר בארבע שורות. השווה את אורך המסלול של הכתיבה לאורך המסלול של הקריאה:</p>
<pre>B-tree write:  find page -&gt; modify in place -&gt; WAL      (random I/O)
LSM write:     append WAL -&gt; memtable -&gt; flush SSTable   (sequential I/O)
LSM read:      memtable -&gt; bloom filter -&gt; SSTable L0..Ln
Amplification: B-tree pays on writes, LSM pays on reads + compaction (space amp ~1.1-2x)</pre>
<p>אף אחד לא נוסע בחינם. ה-B-tree משלם כשכותבים, וה-LSM tree משלם כשקוראים וגם ברקע. יש על זה עוד בשיעור <a href="#/lesson/infra-data-structures">מבני נתונים בתוך תשתיות</a>.</p>
<blockquote>💡 מהשטח: כש-Cassandra cluster נהיה "פתאום" איטי בקריאות, בדוק קודם compactions שממתינים ו-tombstones (<code>nodetool compactionstats</code>, <code>nodetool tablestats</code>). מחיקה ב-LSM tree היא כתיבה, שנקראת tombstone. לכן טבלה שמתנהגת כמו תור, עם הרבה מחיקות, היא anti-pattern קלאסי ב-Cassandra.</blockquote>
<p>עכשיו אתה יודע במה כל סוג טוב, ולמה. איך מגיעים מדרישה לבחירה?</p>`
      }
    },
    {
      h: { en: "From a requirement to a database: the decision path", he: "מדרישה ל-database: מסלול ההחלטה" },
      body: {
        en: `<p>Ask these questions from the top, for each kind of data and not for the whole product. The first "yes" is usually your answer. If you answered "no" all the way down, take <strong>Postgres</strong>.</p>
<ol>
<li><strong>Is it money, or a rule that must never break</strong> (balance ≥ 0, one person per seat)? Take a relational database with transactions, or distributed SQL if one primary can't take the writes.</li>
<li><strong>Is it a cache, a session, a counter or a lock with a TTL?</strong> Redis or Memcached, and accept that the data can vanish.</li>
<li><strong>Do you need full-text search, typo tolerance or facets?</strong> A search index, fed from the source of truth through CDC.</li>
<li><strong>Is it metrics, or measurements with a timestamp, retention and downsampling?</strong> A time-series DB.</li>
<li><strong>Is it analytics over 100M+ rows</strong> (dashboards, "group by day")? A columnar warehouse such as ClickHouse, BigQuery or Snowflake. Never your OLTP primary.</li>
<li><strong>Is it more than 50k writes/s with a known key</strong> (chat, IoT, feeds)? Wide-column or DynamoDB.</li>
<li><strong>Do the queries walk 3+ hops of relationships?</strong> A graph DB, or recursive CTEs if it's occasional.</li>
<li><strong>Is the question "find something with a similar meaning"?</strong> A vector index. Start with pgvector, up to ~10–50M vectors.</li>
<li><strong>Is it large files, log archives or ML datasets?</strong> Object storage with Parquet or Iceberg.</li>
</ol>
<p>A real product says "yes" to several of these, for different data. Using several stores has a name, <strong>polyglot persistence</strong>, and it stays healthy as long as one rule is kept: there's one <em>source of truth</em>, and all the others are copies derived from it. In the drawing, check which way the arrows point:</p>
<pre>             writes
 API ───────────────▶ Postgres (source of truth)
                         │ WAL / CDC (Debezium)
                         ▼
                       Kafka ──▶ Elasticsearch (search)
                         │   ──▶ ClickHouse (analytics)
                         │   ──▶ Redis (hot read cache)
                         └──▶ S3/Iceberg (lake, ML)</pre>
<p>The API writes to Postgres only. Debezium reads the changes from its WAL and sends them to Kafka, and each consumer updates its own store. If the search index is lost or its schema changes, you rebuild it from the source. If the API wrote to all five on its own, sooner or later one of the writes would fail and the copies would disagree.</p>
<blockquote>⚠️ Production tip: every additional database is one more thing to back up, patch, secure, monitor, upgrade and be on-call for. A principal's default question is "can Postgres do this well enough for the next 2 years?". With pgvector, TimescaleDB, PostGIS, pg_partman and the built-in full-text search, the answer is often yes.</blockquote>
<p>Suppose that one of the answers isn't Postgres. What do you ask before you sign?</p>`,
        he: `<p>שאל את השאלות האלה מלמעלה למטה, על כל סוג של דאטה ולא על המוצר כולו. ה"כן" הראשון הוא בדרך כלל התשובה. אם ענית "לא" עד הסוף, קח <strong>Postgres</strong>.</p>
<ol>
<li><strong>האם זה כסף, או כלל שאסור שיישבר</strong> (יתרה ≥ 0, אדם אחד לכל מושב)? קח database רלציוני עם טרנזקציות, או distributed SQL אם primary אחד לא עומד בכתיבות.</li>
<li><strong>האם זה cache, session, מונה או lock עם TTL?</strong> Redis או Memcached, וקבל את זה שהדאטה יכול להיעלם.</li>
<li><strong>צריך full-text search, סובלנות לשגיאות כתיב או facets?</strong> search index, שמוזן ממקור האמת דרך CDC.</li>
<li><strong>האם אלה מטריקות, או מדידות עם timestamp, עם retention ו-downsampling?</strong> time-series DB.</li>
<li><strong>האם זאת אנליטיקה על 100M+ שורות</strong> (דשבורדים, "לקבץ לפי יום")? warehouse עמודתי כמו ClickHouse, BigQuery או Snowflake. אף פעם לא ה-primary של ה-OLTP.</li>
<li><strong>האם יש יותר מ-50k כתיבות בשנייה עם key ידוע</strong> (צ'אט, IoT, feeds)? wide-column או DynamoDB.</li>
<li><strong>האם השאילתות עוברות 3 קפיצות או יותר של קשרים?</strong> graph DB, או recursive CTEs אם זה קורה מדי פעם.</li>
<li><strong>האם השאלה היא "מצא משהו עם משמעות דומה"?</strong> vector index. התחל עם pgvector, עד ~10–50M וקטורים.</li>
<li><strong>האם אלה קבצים גדולים, ארכיון לוגים או datasets ל-ML?</strong> object storage עם Parquet או Iceberg.</li>
</ol>
<p>מוצר אמיתי עונה "כן" על כמה מהשאלות, על דאטה שונה. לשימוש בכמה stores יש שם, <strong>polyglot persistence</strong>, והוא נשאר בריא כל עוד שומרים על כלל אחד: יש <em>מקור אמת</em> אחד, וכל השאר הם עותקים שנגזרו ממנו. בשרטוט, בדוק לאיזה כיוון החצים מצביעים:</p>
<pre>             writes
 API ───────────────▶ Postgres (source of truth)
                         │ WAL / CDC (Debezium)
                         ▼
                       Kafka ──▶ Elasticsearch (search)
                         │   ──▶ ClickHouse (analytics)
                         │   ──▶ Redis (hot read cache)
                         └──▶ S3/Iceberg (lake, ML)</pre>
<p>ה-API כותב רק ל-Postgres. הכלי Debezium קורא את השינויים מה-WAL שלו ושולח אותם ל-Kafka, וכל consumer מעדכן את ה-store שלו. אם ה-search index אבד או שה-schema שלו השתנה, בונים אותו מחדש מהמקור. אם ה-API היה כותב לחמישתם בעצמו, במוקדם או במאוחר אחת הכתיבות הייתה נכשלת והעותקים לא היו מסכימים.</p>
<blockquote>⚠️ טיפ מפרודקשן: כל database נוסף הוא עוד דבר לגבות, לעדכן, לאבטח, לנטר, לשדרג ולהיות עליו on-call. שאלת ברירת המחדל של principal היא "האם Postgres יעשה את זה מספיק טוב בשנתיים הקרובות?". עם pgvector, TimescaleDB, PostGIS, pg_partman וה-full-text search המובנה, התשובה היא לא פעם כן.</blockquote>
<p>נניח שאחת התשובות היא לא Postgres. מה שואלים לפני שחותמים?</p>`
      }
    },
    {
      h: { en: "Seven questions before you commit, and who will run it", he: "שבע שאלות לפני שמתחייבים, ומי יתפעל את זה" },
      body: {
        en: `<p>Every database looks good in its own quick-start. Interview it as you would a candidate, and ask about the bad days:</p>
<ul>
<li><strong>Consistency:</strong> what does a read return right after a write? Are transactions per key or across keys? (<a href="#/lesson/pr-cap-pacelc">CAP and PACELC</a> gives you the vocabulary.)</li>
<li><strong>Unit of scaling:</strong> how do I add write capacity? Is resharding done online? How big can one partition, document or row be?</li>
<li><strong>Failure:</strong> when a node dies, how many seconds does the automatic failover take, and how much data is lost (RPO)?</li>
<li><strong>Operations:</strong> are there backups with point-in-time restore, major upgrades without downtime, and schema migrations that work on a 1 TB table?</li>
<li><strong>Cost model:</strong> do I pay per node, per GB or per request (RCU/WCU in DynamoDB, dollars per TB scanned in BigQuery)? One bad query on BigQuery can cost real money.</li>
<li><strong>Ecosystem:</strong> are there drivers, CDC support, observability, and people you can hire who know it?</li>
<li><strong>Exit:</strong> how hard is it to leave? DynamoDB, Firestore and Cosmos have APIs of their own, while Aurora, AlloyDB and Neon speak the Postgres protocol.</li>
</ul>
<p>The last decision is who operates it.</p>
<blockquote>💡 Real world: a managed service (RDS or Aurora, Cloud SQL, Atlas, Elastic Cloud) costs 20–60% more per vCPU than running it yourself on VMs, but the salary of one DBA buys a lot of managed instances. Host it yourself only when your scale makes the premium large, or when you need control that the provider won't give you.</blockquote>
<p>Back to the review, with five databases and three people. Users stay in Postgres. The search index stays if the product really needs fuzzy search, and it's fed through CDC. Metrics stay in a time-series DB, probably one the company already runs. The one "for scale" has to show its number of writes per second, and the one from the previous job has to answer the seven questions.</p>
<p>The rule to take with you: start with Postgres, and add a specialist when a specific query hurts, not when a trend appears. If what hurts is the load and not the shape of the query, a new database may not be the answer at all. That's the subject of <a href="#/lesson/pr-scaling-kinds">the kinds of scaling and their order</a>.</p>`,
        he: `<p>כל database נראה טוב ב-quick-start של עצמו. ראיין אותו כמו מועמד לעבודה, ושאל על הימים הרעים:</p>
<ul>
<li><strong>Consistency:</strong> מה מחזירה קריאה מיד אחרי כתיבה? הטרנזקציות הן על key אחד או על כמה? (את המילים לדיון הזה תמצא בשיעור <a href="#/lesson/pr-cap-pacelc">על CAP ו-PACELC</a>.)</li>
<li><strong>יחידת הסקיילינג:</strong> איך מוסיפים קיבולת כתיבה? האם resharding נעשה online? כמה גדולים יכולים להיות partition, מסמך או שורה?</li>
<li><strong>כשל:</strong> כש-node מת, כמה שניות לוקח ה-failover האוטומטי, וכמה דאטה הולך לאיבוד (RPO)?</li>
<li><strong>תפעול:</strong> האם יש גיבויים עם point-in-time restore, שדרוגי major בלי downtime, ו-schema migrations שעובדים על טבלה של 1 TB?</li>
<li><strong>מודל עלות:</strong> משלמים לפי node, לפי GB או לפי בקשה (RCU/WCU ב-DynamoDB, דולרים לכל TB שנסרק ב-BigQuery)? שאילתה גרועה אחת על BigQuery יכולה לעלות כסף אמיתי.</li>
<li><strong>אקוסיסטם:</strong> האם יש drivers, תמיכה ב-CDC, observability, ואנשים שמכירים אותו ואפשר לגייס?</li>
<li><strong>יציאה:</strong> כמה קשה לעזוב? ל-DynamoDB, Firestore ו-Cosmos יש API משלהם, ואילו Aurora, AlloyDB ו-Neon מדברים בפרוטוקול של Postgres.</li>
</ul>
<p>ההחלטה האחרונה היא מי מתפעל אותו.</p>
<blockquote>💡 מהשטח: שירות מנוהל (RDS או Aurora, Cloud SQL, Atlas, Elastic Cloud) עולה 20–60% יותר לכל vCPU מאשר להריץ לבד על VMs, אבל משכורת של DBA אחד קונה הרבה instances מנוהלים. הרץ בעצמך רק כשה-scale הופך את התוספת לגדולה, או כשצריך שליטה שהספק לא נותן.</blockquote>
<p>נחזור ל-review, עם חמישה databases ושלושה אנשים. המשתמשים נשארים ב-Postgres. ה-search index נשאר אם המוצר באמת צריך חיפוש fuzzy, והוא מוזן דרך CDC. המטריקות נשארות ב-time-series DB, וכנראה באחד שכבר רץ בחברה. זה שנבחר "בשביל scale" צריך להראות כמה כתיבות בשנייה יש לו, וזה שהגיע מהמקום הקודם צריך לענות על שבע השאלות.</p>
<p>הכלל לקחת איתך: מתחילים ב-Postgres, ומוסיפים מומחה כששאילתה מסוימת כואבת, לא כשמופיע טרנד. אם מה שכואב הוא העומס ולא הצורה של השאילתה, אולי database חדש הוא בכלל לא התשובה. על זה השיעור <a href="#/lesson/pr-scaling-kinds">כל סוגי הסקיילינג והסדר שלהם</a>.</p>`
      }
    }
  ],
  diagram: `                 Which database?
                       │
   money/invariants? ──┼── yes ─▶ Postgres/MySQL (one primary) ─▶ too many writes? ─▶ Spanner/CockroachDB
                       │
   cache/session/TTL? ─┼── yes ─▶ Redis / Memcached
   full-text search?  ─┼── yes ─▶ Elasticsearch/OpenSearch  (fed by CDC)
   metrics over time? ─┼── yes ─▶ Prometheus / TimescaleDB
   analytics 100M+?   ─┼── yes ─▶ ClickHouse / BigQuery / Snowflake
   huge writes by key?─┼── yes ─▶ Cassandra / ScyllaDB / DynamoDB
   multi-hop graph?   ─┼── yes ─▶ Neo4j
   semantic similarity?┼── yes ─▶ pgvector -> Milvus/Pinecone
   files / lake?      ─┼── yes ─▶ S3 + Parquet/Iceberg
                       └── none ─▶ Postgres`,
  handsOn: [
    { cmd: "docker run -d --name pg -e POSTGRES_PASSWORD=pw -p 5432:5432 pgvector/pgvector:pg16 && docker exec -it pg psql -U postgres -c \"CREATE EXTENSION vector;\"", what: { en: "Spin up Postgres with pgvector — one DB that covers relational, JSONB documents and vector search.", he: "מרימים Postgres עם pgvector — DB אחד שמכסה relational, מסמכי JSONB וחיפוש וקטורי." } },
    { cmd: "docker run -d --name ch -e CLICKHOUSE_PASSWORD=pw -p 8123:8123 clickhouse/clickhouse-server && sleep 5 && curl -u default:pw 'http://localhost:8123/?query=SELECT+sum(number)+FROM+numbers(1000000000)'", what: { en: "Feel columnar speed: ClickHouse sums a billion generated numbers in about a second.", he: "מרגישים מהירות עמודתית: ClickHouse סוכם מיליארד מספרים בערך בשנייה." } },
    { cmd: "docker run -d --name redis -p 6379:6379 redis:7 && docker exec -it redis redis-cli SET k v EX 10", what: { en: "Key-value with TTL: the key disappears after 10 seconds (check with TTL k).", he: "Key-value עם TTL: ה-key נעלם אחרי 10 שניות (בודקים עם TTL k)." } },
    { cmd: "psql -U postgres -c \"EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM pg_class WHERE relname = 'pg_type';\"", what: { en: "See how a row-store answers a point query: index scan, a few buffers.", he: "רואים איך row-store עונה על query נקודתי: index scan, מעט buffers." } }
  ],
  mnemonic: {
    en: "\"Postgres until it hurts, then the specialist that removes that exact pain.\" — and every specialist is fed FROM the source of truth, never the other way around.",
    he: "\"Postgres עד שזה כואב, ואז המומחה שמוריד בדיוק את הכאב הזה.\" — וכל מומחה ניזון ממקור האמת, אף פעם לא להפך."
  },
  pitfalls: [
    { en: "Choosing MongoDB/Cassandra 'for scale' at 100 req/s and then rebuilding joins and transactions in application code.", he: "לבחור MongoDB/Cassandra 'בשביל סקייל' ב-100 בקשות לשנייה, ואז לבנות מחדש joins וטרנזקציות בקוד האפליקציה." },
    { en: "Using Elasticsearch or Redis as the source of truth — both can lose acknowledged writes in some failure modes; keep the truth in a durable DB and rebuild derived stores.", he: "להשתמש ב-Elasticsearch או Redis כמקור אמת — שניהם יכולים לאבד כתיבות שאושרו בחלק מתרחישי הכשל; שומרים את האמת ב-DB עמיד ובונים מחדש את ה-stores הנגזרים." },
    { en: "Running analytics dashboards directly on the OLTP primary — one 'SELECT ... GROUP BY' over 500M rows and checkout latency spikes.", he: "להריץ דשבורדים אנליטיים ישירות על ה-primary של ה-OLTP — 'SELECT ... GROUP BY' אחד על 500M שורות וה-latency של ה-checkout קופץ." },
    { en: "High-cardinality labels (user_id, request_id) in a time-series DB — Prometheus memory explodes because every label combination is a new series.", he: "Labels עם cardinality גבוה (user_id, request_id) ב-time-series DB — הזיכרון של Prometheus מתפוצץ כי כל צירוף labels הוא series חדש." }
  ],
  interview: [
    {
      q: { en: "Design storage for a chat app with 1B messages/day. Which databases and why?", he: "תכנן אחסון לאפליקציית צ'אט עם מיליארד הודעות ביום. אילו מסדי נתונים ולמה?" },
      a: { en: "~12k writes/s average, ~50k peak, append-mostly, read by (channel, time desc). That's a wide-column shape: Cassandra/ScyllaDB with partition key (channel_id, time bucket) and clustering by message id desc, so one channel's history is a sequential slice and partitions stay bounded. Users, memberships and billing stay in Postgres (relational invariants). Message search goes to Elasticsearch fed by CDC/Kafka. Attachments in S3 with a CDN. Analytics in ClickHouse/BigQuery. Redis for presence and unread counters.", he: "בערך 12k כתיבות לשנייה בממוצע, ~50k בשיא, בעיקר append, נקרא לפי (channel, זמן יורד). זו צורה של wide-column: Cassandra/ScyllaDB עם partition key של (channel_id, time bucket) ו-clustering לפי message id יורד, כך שההיסטוריה של ערוץ היא פרוסה רציפה וה-partitions נשארים חסומים בגודלם. משתמשים, חברויות בערוצים וחיובים נשארים ב-Postgres (invariants רלציוניים). חיפוש בהודעות הולך ל-Elasticsearch שמוזן מ-CDC/Kafka. קבצים מצורפים ב-S3 עם CDN. אנליטיקה ב-ClickHouse/BigQuery. Redis ל-presence ומוני הודעות שלא נקראו." }
    },
    {
      q: { en: "When is an LSM-tree store a better choice than a B-tree store?", he: "מתי store מבוסס LSM-tree עדיף על store מבוסס B-tree?" },
      a: { en: "When the workload is write-heavy and mostly inserts (logs, metrics, messages, events): LSM turns random writes into sequential appends and compresses well. You pay with read amplification (multiple SSTables, mitigated by bloom filters) and background compaction CPU/IO, plus tombstone pain for deletes. Read-heavy, update-in-place, latency-predictable workloads favor B-trees.", he: "כשה-workload כבד בכתיבות ובעיקר inserts (לוגים, metrics, הודעות, events): LSM הופך כתיבות אקראיות ל-appends סדרתיים ונדחס טוב. משלמים ב-read amplification (כמה SSTables, מתמתן ע\"י bloom filters) וב-CPU/IO של compaction ברקע, ובכאב של tombstones במחיקות. workloads כבדי קריאה, עם עדכון במקום ו-latency צפוי, מעדיפים B-trees." }
    }
  ],
  quiz: [
    {
      q: { en: "Product wants 'search products by any word, with typos and filters by brand/price'. The source of truth is Postgres. Best addition?", he: "המוצר רוצה 'חיפוש מוצרים לפי כל מילה, עם שגיאות כתיב ופילטרים לפי מותג/מחיר'. מקור האמת הוא Postgres. מה הכי נכון להוסיף?" },
      options: [
        { en: "Move the catalog to Cassandra", he: "להעביר את הקטלוג ל-Cassandra" },
        { en: "Elasticsearch/OpenSearch index fed from Postgres via CDC", he: "אינדקס Elasticsearch/OpenSearch שמוזן מ-Postgres דרך CDC" },
        { en: "A Redis hash per product", he: "Redis hash לכל מוצר" },
        { en: "ClickHouse with LIKE '%word%'", he: "ClickHouse עם LIKE '%word%'" }
      ],
      answer: 1,
      explain: { en: "Full-text, fuzzy matching and facets are exactly what an inverted index is for; keep Postgres as truth and stream changes into the search index.", he: "Full-text, התאמה fuzzy ו-facets הם בדיוק מה ש-inverted index נועד לו; Postgres נשאר האמת ומזרימים שינויים לאינדקס החיפוש." }
    },
    {
      q: { en: "Why does a columnar warehouse answer 'SUM(price) over 2B rows' so much faster than Postgres?", he: "למה warehouse עמודתי עונה על 'SUM(price) על 2B שורות' הרבה יותר מהר מ-Postgres?" },
      options: [
        { en: "It caches every query result forever", he: "הוא שומר כל תוצאה ב-cache לנצח" },
        { en: "It reads only the price column, compressed, with vectorized execution", he: "הוא קורא רק את עמודת המחיר, דחוסה, עם הרצה וקטורית" },
        { en: "It skips transactions", he: "הוא מדלג על טרנזקציות" },
        { en: "It uses B-trees instead of heaps", he: "הוא משתמש ב-B-trees במקום heaps" }
      ],
      answer: 1,
      explain: { en: "Column layout means the query touches a tiny fraction of the bytes, compressed 5-20x, processed in SIMD batches.", he: "פריסה עמודתית אומרת שה-query נוגע בחלק זעיר מהבייטים, דחוסים פי 5-20, ומעובדים ב-batches של SIMD." }
    },
    {
      q: { en: "Which workload is the classic anti-pattern for Cassandra?", he: "איזה workload הוא ה-anti-pattern הקלאסי ל-Cassandra?" },
      options: [
        { en: "Time-ordered messages per channel", he: "הודעות ממוינות בזמן לכל ערוץ" },
        { en: "IoT sensor writes by device id", he: "כתיבות חיישני IoT לפי device id" },
        { en: "A work queue with constant inserts and deletes", he: "תור עבודה עם inserts ומחיקות כל הזמן" },
        { en: "User activity timeline", he: "Timeline של פעילות משתמש" }
      ],
      answer: 2,
      explain: { en: "Deletes create tombstones; a queue table accumulates them and reads must scan past thousands of tombstones until compaction — latency explodes.", he: "מחיקות יוצרות tombstones; טבלת תור צוברת אותם וקריאות צריכות לסרוק אלפי tombstones עד ה-compaction — ה-latency מתפוצץ." }
    },
    {
      q: { en: "You need semantic search over 2M documents and already run Postgres. Pragmatic first step?", he: "צריך חיפוש סמנטי על 2M מסמכים וכבר יש Postgres. מה הצעד הראשון הפרגמטי?" },
      options: [
        { en: "Buy a dedicated vector DB cluster", he: "לקנות קלאסטר vector DB ייעודי" },
        { en: "pgvector with an HNSW index", he: "pgvector עם אינדקס HNSW" },
        { en: "Store embeddings in Redis strings and scan them", he: "לשמור embeddings כ-strings ב-Redis ולסרוק" },
        { en: "Neo4j", he: "Neo4j" }
      ],
      answer: 1,
      explain: { en: "At a few million vectors pgvector + HNSW is fast enough, transactional with your data, and adds no new system to operate.", he: "בכמה מיליוני וקטורים pgvector + HNSW מספיק מהיר, טרנזקציוני יחד עם הדאטה שלך, ולא מוסיף מערכת חדשה לתפעל." }
    }
  ],
  related: ["db-sql-vs-nosql", "db-indexes", "db-sharding", "redis-deep", "staff-postgres-at-scale", "pr-cap-pacelc", "pr-scaling-kinds"]
});

INFRA.lessons.push({
  id: "pr-scaling-kinds",
  track: "principal",
  order: 11,
  icon: "📈",
  level: 3,
  minutes: 18,
  title: { en: "Every Kind of Scaling — and the Order to Apply Them", he: "כל סוגי הסקיילינג — ובאיזה סדר להפעיל אותם" },
  tldr: {
    en: "Scaling is a ladder, not a switch: make the app tier stateless, cache, add read replicas, go async, split by function, and only then partition the data — and know which axis (X clone, Y split, Z partition) each step climbs.",
    he: "סקיילינג הוא סולם, לא מתג: הופכים את שכבת האפליקציה ל-stateless, מוסיפים cache, read replicas, עוברים ל-async, מפצלים לפי פונקציה, ורק אז מחלקים את הדאטה — ויודעים על איזה ציר (X שכפול, Y פיצול, Z חלוקה) כל שלב מטפס."
  },
  intro: {
    en: `<p>Marketing has signed a big campaign, and the message from management is short: "in three months we'll have ten times the traffic, prepare the system". In the planning meeting one engineer suggests Kubernetes, another suggests sharding the database, and a third wants to split everything into microservices.</p>
<p>All three are ways to scale, and each solves a different problem. Do them in the wrong order, and you'll work for months on a part that wasn't slow, or turn a simple database into a distributed one for traffic that a cache would have absorbed.</p>
<p>In this lesson we'll sort the kinds of scaling, see what each one costs, and put them in an order. At the end you'll be able to look at a system, say which step it's on, and name the next one.</p>`,
    he: `<p>השיווק סגר קמפיין גדול, וההודעה מההנהלה קצרה: "בעוד שלושה חודשים תהיה לנו פי עשרה תנועה, תכינו את המערכת". בישיבת התכנון מהנדס אחד מציע Kubernetes, השני מציע לעשות sharding ל-database, והשלישי רוצה לפצל הכול ל-microservices.</p>
<p>שלושתם דרכים לעשות סקיילינג, וכל אחת פותרת בעיה אחרת. אם עושים אותן בסדר הלא נכון, עובדים חודשים על חלק שלא היה איטי, או הופכים database פשוט למבוזר בשביל תנועה ש-cache היה סופג.</p>
<p>בשיעור הזה נמיין את סוגי הסקיילינג, נראה כמה כל אחד עולה, ונסדר אותם לפי סדר. בסוף תוכל להסתכל על מערכת, להגיד באיזה שלב היא נמצאת, ולנקוב בשלב הבא.</p>`
  },
  analogy: {
    en: "A falafel stand gets popular. Vertical scaling: buy a bigger fryer (works until there is no bigger fryer). Horizontal X-axis: open three identical stands side by side, and a host at the entrance sends each customer to a free one (load balancer). Y-axis: split the work — one counter for falafel, one for drinks, one for payment (microservices). Z-axis: customers with names A–M go to stand 1, N–Z to stand 2 (sharding). Caching: pre-made pitas on the shelf for the most common order. Queue: the ticket machine — at lunch rush you take a number instead of crowding the counter. Cells: whole independent branches in different neighborhoods, so a fire in one doesn't close the chain.",
    he: "דוכן פלאפל נהיה פופולרי. סקיילינג אנכי: קונים מטגנת גדולה יותר (עובד עד שאין מטגנת גדולה יותר). אופקי בציר X: פותחים שלושה דוכנים זהים זה לצד זה, ומארח בכניסה שולח כל לקוח לדוכן פנוי (load balancer). ציר Y: מפצלים את העבודה — דלפק לפלאפל, דלפק לשתייה, דלפק לתשלום (microservices). ציר Z: לקוחות עם שמות א'–כ' לדוכן 1, ל'–ת' לדוכן 2 (sharding). Caching: פיתות מוכנות על המדף להזמנה הכי נפוצה. תור: מכונת המספרים — בעומס של הצהריים לוקחים מספר במקום להצטופף ליד הדלפק. Cells: סניפים עצמאיים לגמרי בשכונות שונות, כך ששריפה באחד לא סוגרת את הרשת."
  },
  sections: [
    {
      h: { en: "Vertical vs horizontal, and the scale cube", he: "אנכי מול אופקי, וקוביית הסקייל" },
      body: {
        en: `<p>The first choice is between a bigger machine and more machines.</p>
<p><strong>Vertical scaling</strong> (scale up) means a bigger machine. No code changes, strong consistency stays, and today it goes very far: one large cloud instance has hundreds of vCPUs and several TB of RAM, and a tuned Postgres on 64 vCPU handles tens of thousands of TPS. There are three limits. The ceiling is hard, the price grows faster than the size, and it's still one machine that can fail (and a resize means a restart).</p>
<p><strong>Horizontal scaling</strong> (scale out) means more machines. It's nearly unlimited and also gives you redundancy. In return, the application must not keep state in memory, something has to spread the load, and everything that does hold data becomes a distributed system.</p>
<p>"More machines" is still three different things. The <strong>AKF scale cube</strong> gives them names, one axis for each. As you read the table, look at the "Solves" column, because this is where the meeting got confused:</p>
<table>
<tr><th>Axis</th><th>What you do</th><th>Example</th><th>Solves</th><th>Costs</th></tr>
<tr><td><strong>X</strong> — clone</td><td>N identical copies behind an LB</td><td>20 API pods behind an ALB; read replicas</td><td>Throughput of stateless work, HA</td><td>Doesn't help write-heavy data or a huge dataset</td></tr>
<tr><td><strong>Y</strong> — functional split</td><td>Split by verb/noun into services</td><td>checkout, search, catalog as separate services + DBs</td><td>Team scaling, isolate hot features, different tech per job</td><td>Network calls, distributed transactions, ops overhead</td></tr>
<tr><td><strong>Z</strong> — data partition</td><td>Same code, each copy owns a slice of the data</td><td>Shard by tenant_id; per-country deployments</td><td>Dataset and write throughput beyond one node, blast radius</td><td>Cross-shard queries, rebalancing, hot keys</td></tr>
</table>
<p>Now you can translate the three suggestions. Kubernetes with more pods is X, microservices are Y, and sharding is Z. X handles requests, Y handles teams and features, and Z handles data. If the bottleneck is writes to the database, a hundred more pods (X) will only send it more work.</p>
<blockquote>💡 Real world: Stack Overflow served billions of page views per month for years on a handful of very large SQL Server machines, with vertical scaling and heavy caching. "Scale up first, scale out when you must" is a legitimate answer for a principal, when there are numbers behind it.</blockquote>
<p>Before any split, there's a set of tools that costs much less.</p>`,
        he: `<p>הבחירה הראשונה היא בין מכונה גדולה יותר לבין יותר מכונות.</p>
<p><strong>סקיילינג אנכי</strong> (scale up) הוא מכונה גדולה יותר. אין שינויי קוד, ה-consistency החזק נשאר, והיום זה מגיע רחוק מאוד: ל-instance גדול אחד בענן יש מאות vCPUs וכמה TB של RAM, ו-Postgres מכוונן על 64 vCPU עומד בעשרות אלפי TPS. יש שלוש מגבלות. התקרה קשיחה, המחיר גדל מהר יותר מהגודל, וזאת עדיין מכונה אחת שיכולה ליפול (ושינוי גודל אומר restart).</p>
<p><strong>סקיילינג אופקי</strong> (scale out) הוא יותר מכונות. הוא כמעט לא מוגבל ונותן גם יתירות. בתמורה, לאפליקציה אסור להחזיק state בזיכרון, משהו צריך לפזר את העומס, וכל מה שכן מחזיק דאטה הופך למערכת מבוזרת.</p>
<p>גם "יותר מכונות" הוא בעצם שלושה דברים שונים. <strong>קוביית הסקייל של AKF</strong> נותנת להם שמות, ציר לכל אחד. כשאתה קורא את הטבלה, הסתכל על העמודה "פותר", כי שם הישיבה הסתבכה:</p>
<table>
<tr><th>ציר</th><th>מה עושים</th><th>דוגמה</th><th>פותר</th><th>עולה</th></tr>
<tr><td><strong>X</strong> — שכפול</td><td>N עותקים זהים מאחורי LB</td><td>20 API pods מאחורי ALB; read replicas</td><td>Throughput לעבודה stateless, HA</td><td>לא עוזר לדאטה כבד-כתיבות או ל-dataset ענק</td></tr>
<tr><td><strong>Y</strong> — פיצול פונקציונלי</td><td>מפצלים לפי פעולה/ישות לשירותים</td><td>checkout, search, catalog כשירותים נפרדים + DBs</td><td>סקייל של צוותים, בידוד פיצ'רים חמים, טכנולוגיה שונה לכל עבודה</td><td>קריאות רשת, טרנזקציות מבוזרות, תקורת תפעול</td></tr>
<tr><td><strong>Z</strong> — חלוקת דאטה</td><td>אותו קוד, כל עותק אחראי על פרוסה של הדאטה</td><td>Shard לפי tenant_id; deployment לכל מדינה</td><td>Dataset ו-throughput כתיבה מעבר ל-node אחד, blast radius</td><td>Queries בין shards, rebalancing, hot keys</td></tr>
</table>
<p>עכשיו אפשר לתרגם את שלוש ההצעות. Kubernetes עם יותר pods הוא ציר X, microservices הם ציר Y, ו-sharding הוא ציר Z. הציר X מטפל בבקשות, Y מטפל בצוותים ובפיצ'רים, ו-Z מטפל בדאטה. אם צוואר הבקבוק הוא כתיבות ל-database, עוד מאה pods (ציר X) רק ישלחו אליו עוד עבודה.</p>
<blockquote>💡 מהשטח: Stack Overflow הגיש מיליארדי צפיות בחודש במשך שנים על קומץ מכונות SQL Server גדולות מאוד, עם סקיילינג אנכי והרבה caching. "קודם גדלים, ומתרחבים כשחייבים" היא תשובה לגיטימית ל-principal, כשיש מאחוריה מספרים.</blockquote>
<p>לפני כל פיצול יש ארגז כלים שעולה הרבה פחות.</p>`
      }
    },
    {
      h: { en: "The cheap steps first: stateless, cache, replicas, pools, queues", he: "קודם הצעדים הזולים: stateless, cache, replicas, pools, תורים" },
      body: {
        en: `<p>These six are in roughly the order in which you'd use them. Each removes work from the database, or lets something else share it.</p>
<p><strong>A stateless app tier</strong> comes first, because everything else depends on it. Sessions move from memory to Redis or to signed JWT cookies, and uploads go to S3. Now any pod can answer any request, so autoscaling and rolling deploys just work.</p>
<p><strong>Caching</strong> comes in layers, and the closer to the user the better. First the browser (<code>Cache-Control: max-age=60</code>), then the CDN for static files and for API GETs that may be cached, then a cache in the application (Redis, or an LRU in the process), and last the buffer pool of the DB itself. With a 95% hit ratio, only one read in twenty reaches the DB.</p>
<p><strong>Read replicas</strong> are copies of the primary that serve reads. They're asynchronous, with a typical lag of 10–500 ms. So a user who saved a profile and refreshed may see the old one. The usual answer is to send the reads of that user to the primary for a few seconds after a write.</p>
<p><strong>Connection pooling</strong> is what you discover on the day you add pods. Postgres starts a process for each connection, ~5–10 MB each. With 500 pods × 20 connections you get 10,000 connections and a dead DB. PgBouncer in transaction mode shares ~100 real connections among all of them. The two numbers at the end of this file are the whole trick:</p>
<pre># pgbouncer.ini — 10,000 client connections, 100 real ones
[databases]
app = host=10.0.1.5 port=5432 dbname=app
[pgbouncer]
pool_mode = transaction
max_client_conn = 10000
default_pool_size = 100</pre>
<p>Each client believes that it has a connection of its own, and gets a real one only for the length of a transaction.</p>
<p><strong>Queues</strong> take whatever the user doesn't have to wait for: emails, thumbnails, webhooks, reports. The queue absorbs the peak and the workers empty it at a steady rate, so you pay for the <em>average</em> load and not for the peak.</p>
<p><strong>Precomputing</strong> moves work from the moment of reading to an earlier one: materialized views, feeds that are written to every follower in advance, nightly summaries. You pay with storage and with data that's a bit less fresh.</p>
<blockquote>⚠️ Production tip: scaling reads and scaling writes are different problems. Reads get caches and replicas, which are cheap and nearly unlimited. Writes get batching, queues and fewer indexes, and only then partitioning, which is expensive and hard to undo. Always ask "are we limited by reads or by writes?" before choosing.</blockquote>
<p>If you've done all of these and the writes still don't fit in the biggest machine, it's time for the Z axis.</p>`,
        he: `<p>ששת אלה מסודרים בערך לפי הסדר שבו תשתמש בהם. כל אחד מוריד עבודה מה-database, או נותן למישהו אחר לחלוק אותה.</p>
<p><strong>שכבת אפליקציה stateless</strong> באה ראשונה, כי כל השאר תלוי בה. ה-sessions עוברים מהזיכרון ל-Redis או ל-JWT cookies חתומים, והעלאות הולכות ל-S3. עכשיו כל pod יכול לענות לכל בקשה, ולכן autoscaling ו-rolling deploys פשוט עובדים.</p>
<p><strong>Caching</strong> בא בשכבות, וכמה שיותר קרוב למשתמש יותר טוב. קודם הדפדפן (<code>Cache-Control: max-age=60</code>), אחריו ה-CDN לקבצים סטטיים ולקריאות GET שמותר לשמור, אחריו cache באפליקציה (Redis, או LRU בתוך התהליך), ואחרון ה-buffer pool של ה-DB עצמו. עם hit ratio של 95%, רק קריאה אחת מעשרים מגיעה ל-DB.</p>
<p><strong>Read replicas</strong> הן עותקים של ה-primary שמשרתים קריאות. הן אסינכרוניות, עם lag טיפוסי של 10 עד 500 ms. לכן משתמש ששמר פרופיל ורענן עלול לראות את הישן. התשובה המקובלת היא לשלוח את הקריאות של אותו משתמש ל-primary במשך כמה שניות אחרי כתיבה.</p>
<p><strong>Connection pooling</strong> מגלים ביום שמוסיפים pods. Postgres פותח process לכל connection, בערך 5 עד 10 MB לאחד. עם 500 pods × 20 connections מגיעים ל-10,000 connections ול-DB מת. PgBouncer ב-transaction mode מחלק ~100 connections אמיתיים בין כולם. שני המספרים בסוף הקובץ הזה הם כל הטריק:</p>
<pre># pgbouncer.ini — 10,000 client connections, 100 real ones
[databases]
app = host=10.0.1.5 port=5432 dbname=app
[pgbouncer]
pool_mode = transaction
max_client_conn = 10000
default_pool_size = 100</pre>
<p>כל client בטוח שיש לו connection משלו, ומקבל אחד אמיתי רק לאורך של טרנזקציה.</p>
<p><strong>תורים</strong> מקבלים את כל מה שהמשתמש לא חייב לחכות לו: מיילים, thumbnails, webhooks, דוחות. התור סופג את השיא וה-workers מרוקנים אותו בקצב קבוע, ולכן משלמים על העומס ה<em>ממוצע</em> ולא על השיא.</p>
<p><strong>חישוב מראש</strong> מזיז עבודה מרגע הקריאה לרגע מוקדם יותר: materialized views, feeds שנכתבים מראש לכל עוקב, סיכומים ליליים. משלמים באחסון ובדאטה קצת פחות טרי.</p>
<blockquote>⚠️ טיפ מפרודקשן: סקיילינג של קריאות וסקיילינג של כתיבות הן בעיות שונות. לקריאות יש caches ו-replicas, שהם זולים וכמעט לא מוגבלים. לכתיבות יש batching, תורים ופחות אינדקסים, ורק אחר כך partitioning, שהוא יקר וקשה לביטול. תמיד שאל "אנחנו מוגבלים בקריאות או בכתיבות?" לפני שאתה בוחר.</blockquote>
<p>אם עשית את כל אלה, והכתיבות עדיין לא נכנסות במכונה הגדולה ביותר, הגיע הזמן לציר Z.</p>`
      }
    },
    {
      h: { en: "Sharding: four ways to divide the data, and the key you'll live with", he: "Sharding: ארבע דרכים לחלק את הדאטה, וה-key שתחיה איתו" },
      body: {
        en: `<p>Sharding means that each database holds a part of the rows. The first question is how to decide which part. In this table read "Bad" before "Good", since these are the calls you'll get at night:</p>
<table>
<tr><th>Strategy</th><th>How</th><th>Good</th><th>Bad</th><th>Seen in</th></tr>
<tr><td>Range</td><td>user_id 1–1M → shard A, 1M–2M → B</td><td>Range scans, easy to split</td><td>Hot spots (time-ordered keys all hit the last shard)</td><td>HBase, Bigtable, CockroachDB ranges</td></tr>
<tr><td>Hash</td><td>shard = hash(key) mod N (or consistent hashing)</td><td>Even spread</td><td>Range queries scatter; resharding moves data (consistent hashing moves ~1/N)</td><td>Cassandra, DynamoDB, Redis Cluster</td></tr>
<tr><td>Directory / lookup</td><td>A table maps tenant → shard</td><td>Move one big tenant anywhere; flexible</td><td>The lookup is on the critical path — must be cached and HA</td><td>Many SaaS products</td></tr>
<tr><td>Geo</td><td>EU users → EU shard</td><td>Latency, data residency (GDPR)</td><td>Users who travel or move; uneven regions</td><td>Global SaaS, banks</td></tr>
</table>
<p>Hash is the common default when the access is by key, and range is for when you need scans. Directory is worth knowing even if you start with something else: it's the only one that lets you take one big customer and move them wherever you want.</p>
<p>The second question is <em>by what</em> to divide, and the answer, the <strong>shard key</strong>, stays with you for years. A good key has many different values that are evenly spread. It appears in almost every query, so that a query goes to one shard and not to all of them. And it follows the borders of your transactions, so that rows that change together live together.</p>
<p>In SaaS the classic choice is <code>tenant_id</code>. Look out for the "whales", customers so large that they need a shard of their own.</p>
<blockquote>💡 Real world: Notion sharded Postgres into 480 logical shards on 32 physical hosts, by workspace_id. With many more logical shards than hosts, you rebalance by moving a whole logical shard, and don't have to hash the rows again.</blockquote>
<p>All of this is capacity that you add once. But traffic changes by the hour, and a machine can fail at any time.</p>`,
        he: `<p>ב-sharding כל database מחזיק חלק מהשורות. השאלה הראשונה היא איך מחליטים איזה חלק. בטבלה הזאת קרא את "רע" לפני "טוב", כי על אלה יעירו אותך בלילה:</p>
<table>
<tr><th>אסטרטגיה</th><th>איך</th><th>טוב</th><th>רע</th><th>איפה רואים</th></tr>
<tr><td>Range</td><td>user_id 1–1M → shard A, 1M–2M → B</td><td>Range scans, קל לפצל</td><td>Hot spots (keys לפי זמן נוחתים כולם על ה-shard האחרון)</td><td>HBase, Bigtable, ranges ב-CockroachDB</td></tr>
<tr><td>Hash</td><td>shard = hash(key) mod N (או consistent hashing)</td><td>פיזור אחיד</td><td>Range queries מתפזרים; resharding מזיז דאטה (consistent hashing מזיז ~1/N)</td><td>Cassandra, DynamoDB, Redis Cluster</td></tr>
<tr><td>Directory / lookup</td><td>טבלה שממפה tenant ← shard</td><td>אפשר להזיז tenant גדול לכל מקום; גמיש</td><td>ה-lookup ב-critical path — חייב cache ו-HA</td><td>הרבה מוצרי SaaS</td></tr>
<tr><td>Geo</td><td>משתמשי EU ← shard ב-EU</td><td>Latency, data residency (GDPR)</td><td>משתמשים שנוסעים או עוברים; אזורים לא מאוזנים</td><td>SaaS גלובלי, בנקים</td></tr>
</table>
<p>Hash הוא ברירת המחדל הנפוצה כשהגישה היא לפי key, ו-range מתאים כשצריך scans. את directory כדאי להכיר גם אם מתחילים ממשהו אחר: רק הוא מאפשר לקחת לקוח גדול אחד ולהעביר אותו לאן שרוצים.</p>
<p>השאלה השנייה היא <em>לפי מה</em> לחלק, והתשובה, ה-<strong>shard key</strong>, נשארת איתך שנים. ל-key טוב יש הרבה ערכים שונים שמפוזרים באופן אחיד. הוא מופיע כמעט בכל שאילתה, ולכן שאילתה הולכת ל-shard אחד ולא לכולם. והוא הולך לפי הגבולות של הטרנזקציות, כך ששורות שמשתנות יחד גרות יחד.</p>
<p>ב-SaaS הבחירה הקלאסית היא <code>tenant_id</code>. שים לב ל"לווייתנים", לקוחות כל כך גדולים שהם צריכים shard משלהם.</p>
<blockquote>💡 מהשטח: Notion חילקה את Postgres ל-480 logical shards על 32 שרתים פיזיים, לפי workspace_id. כשיש הרבה יותר logical shards משרתים, עושים rebalancing בהזזה של logical shard שלם, ולא צריך לחשב hash מחדש לשורות.</blockquote>
<p>כל זה הוא קיבולת שמוסיפים פעם אחת. אבל התנועה משתנה משעה לשעה, ומכונה יכולה ליפול בכל רגע.</p>`
      }
    },
    {
      h: { en: "Autoscaling, cells and geography", he: "Autoscaling, cells וגאוגרפיה" },
      body: {
        en: `<p>Capacity that follows the traffic is called autoscaling, and there are three kinds.</p>
<p><strong>Reactive</strong> scaling adds machines when a metric crosses a target: CPU at 60%, requests per second per pod, or queue lag with KEDA. It's always late by 1–5 minutes, since the metric has to be collected, the pod has to start, and sometimes a node has to be created. So you keep headroom. <strong>Scheduled</strong> scaling is for peaks you know about, such as Black Friday, the login storm at 9:00 or end-of-month billing. You scale up at 08:45 and don't wait for the alarm. <strong>Predictive</strong> scaling learns from history (AWS has it, for example) and is good when every day looks alike.</p>
<p>Here is the reactive kind in Kubernetes. Compare the two blocks under <code>behavior</code>:</p>
<pre># Kubernetes HPA: scale on RPS per pod, fast up / slow down
spec:
  minReplicas: 6
  maxReplicas: 120
  metrics:
  - type: Pods
    pods: { metric: { name: http_requests_per_second }, target: { type: AverageValue, averageValue: "200" } }
  behavior:
    scaleUp:   { stabilizationWindowSeconds: 0,   policies: [{ type: Percent, value: 100, periodSeconds: 30 }] }
    scaleDown: { stabilizationWindowSeconds: 300, policies: [{ type: Percent, value: 10,  periodSeconds: 60 }] }</pre>
<p>Going up is allowed immediately, and may double the number of pods every 30 seconds. Going down waits 5 minutes and removes 10% a minute. The reason is that the two mistakes don't cost the same: extra pods cost a little money, and missing pods cost an outage. Note <code>maxReplicas</code> too. It protects the database behind, which doesn't autoscale.</p>
<p>The next two are about failure as much as about load. In a <strong>cell-based architecture</strong> you run N complete copies of the whole stack (app, DB and queue), and each one serves some of the customers, with a thin router in front. You grow by adding a cell. A bad deploy or one toxic customer hurts a single cell, say 1/20 of the customers, and not everybody.</p>
<p><strong>Geographic scaling</strong> puts the system in several regions. One reason is disaster, and the other is physics: light in fibre needs ~70 ms for a round trip over 7,000 km, and no server will fix that. The simplest form reads locally and writes to the home region. Writing in several regions requires you to resolve conflicts, which is the subject of <a href="#/lesson/pr-cap-pacelc">CAP and PACELC</a>.</p>
<p>You now have the whole toolbox. In what order does it open?</p>`,
        he: `<p>לקיבולת שהולכת אחרי התנועה קוראים autoscaling, ויש שלושה סוגים.</p>
<p>סקיילינג <strong>תגובתי (reactive)</strong> מוסיף מכונות כשמטריקה עוברת יעד: CPU ב-60%, בקשות בשנייה לכל pod, או queue lag עם KEDA. הוא תמיד מאחר בדקה עד 5 דקות, כי צריך לאסוף את המטריקה, להעלות את ה-pod, ולפעמים גם ליצור node. לכן משאירים מרווח. סקיילינג <strong>מתוזמן</strong> מיועד לשיאים שאתה יודע עליהם, כמו Black Friday, סערת ה-login של 9:00 או החיובים של סוף החודש. מגדילים ב-08:45 ולא מחכים להתראה. סקיילינג <strong>חזוי</strong> לומד מההיסטוריה (ב-AWS יש כזה, למשל), והוא טוב כשכל הימים דומים.</p>
<p>הנה הסוג התגובתי ב-Kubernetes. השווה את שני הבלוקים שמתחת ל-<code>behavior</code>:</p>
<pre># Kubernetes HPA: scale on RPS per pod, fast up / slow down
spec:
  minReplicas: 6
  maxReplicas: 120
  metrics:
  - type: Pods
    pods: { metric: { name: http_requests_per_second }, target: { type: AverageValue, averageValue: "200" } }
  behavior:
    scaleUp:   { stabilizationWindowSeconds: 0,   policies: [{ type: Percent, value: 100, periodSeconds: 30 }] }
    scaleDown: { stabilizationWindowSeconds: 300, policies: [{ type: Percent, value: 10,  periodSeconds: 60 }] }</pre>
<p>לגדול מותר מיד, ואפשר להכפיל את מספר ה-pods כל 30 שניות. לקטון מחכה 5 דקות ומוריד 10% בדקה. הסיבה היא ששתי הטעויות לא עולות אותו דבר: pods מיותרים עולים קצת כסף, ו-pods חסרים עולים בהשבתה. שים לב גם ל-<code>maxReplicas</code>. הוא מגן על ה-database שמאחור, שלא עושה autoscaling.</p>
<p>השניים הבאים עוסקים בכשל לא פחות מאשר בעומס. ב-<strong>cell-based architecture</strong> מריצים N עותקים שלמים של כל המערכת (אפליקציה, DB ותור), וכל אחד משרת חלק מהלקוחות, עם router דק מלפנים. גדלים בהוספה של cell. deploy גרוע או לקוח רעיל אחד פוגעים ב-cell בודד, נניח 1/20 מהלקוחות, ולא בכולם.</p>
<p><strong>סקיילינג גאוגרפי</strong> שם את המערכת בכמה regions. סיבה אחת היא אסון, והשנייה היא פיזיקה: אור בסיב צריך ~70 ms להלוך וחזור על 7,000 ק"מ, ואף שרת לא יתקן את זה. הצורה הפשוטה קוראת מקומית וכותבת ל-region הביתי. כתיבה בכמה regions מחייבת לפתור התנגשויות, ועל זה השיעור <a href="#/lesson/pr-cap-pacelc">על CAP ו-PACELC</a>.</p>
<p>עכשיו כל ארגז הכלים בידיים שלך. באיזה סדר פותחים אותו?</p>`
      }
    },
    {
      h: { en: "From one server to millions: the order of the steps", he: "משרת אחד למיליונים: סדר הצעדים" },
      body: {
        en: `<p>Here is the path of a typical system. The user numbers are only an order of magnitude. Find your own system in it, and look at what's in the next line:</p>
<pre>Stage 0  (~100 users)        [app + DB on one VM]
Stage 1  (~10k)              [app] --&gt; [DB]              split tiers, DB on its own box, backups
Stage 2  (~100k)     LB -&gt; [app x N] --&gt; [DB primary]    stateless app, sessions in Redis, CDN for static
Stage 3  (~1M)       LB -&gt; [app x N] -&gt; Redis -&gt; [primary] -&gt; [replica x2]   cache + replicas + PgBouncer
Stage 4  (~5M)       ... + queue -&gt; workers           async everything non-interactive, autoscaling
Stage 5  (~10M+)     Y-split: [checkout+DB] [search+ES] [feed+Cassandra]   functional split, polyglot
Stage 6  (~50M+)     Z-split: shard by tenant/user, logical shards &gt;&gt; physical hosts
Stage 7  (global)    cells x regions, router in front, data residency</pre>
<p>Each stage is an answer to a bottleneck that somebody <em>measured</em>. Stage 3 is where most reads disappear, stage 4 moves the peaks into queues, and only from stage 5 do you begin to split. Going up a stage without need means paying its price with no return.</p>
<p>There's also a limit that no stage removes. <strong>Amdahl's law</strong> says that if a part of the work has to be serial, such as a global lock, a single DB primary or one coordinator, that part sets the maximum. With 10% serial work, the best speedup is 10×, no matter how many servers you buy. The <strong>Universal Scalability Law</strong> adds the cost of nodes talking to each other: beyond some N, another node makes the throughput <em>go down</em>. Look at what happens in the first formula between 16 and 64 servers:</p>
<pre>Amdahl:  speedup(N) = 1 / (s + (1 - s)/N)        s = serial fraction
         s = 0.05  -&gt; N=16: 9.1x   N=64: 15.4x   N=inf: 20x
USL:     C(N) = N / (1 + a(N-1) + b*N(N-1))      a = contention, b = coherency</pre>
<p>Four times as many servers gave 15.4x instead of 9.1x, with only 5% serial work. That's why clusters that chat a lot and global locks kill scaling, and why removing a lock can be worth more than buying machines.</p>
<blockquote>💡 Real world: Instagram reached ~30M users with a tiny team, on Postgres, Redis, Memcached and horizontal Django servers, which is stages 2–4. Most systems never need stage 6. Doing it early buys years of complexity for traffic that you don't have.</blockquote>
<p>Back to the meeting about ten times the traffic. Nobody can choose yet, because nobody has said what's slow. So measure first: is it reads or writes, and which component is close to its limit? Then find your stage, and plan the next one. If you're at stage 2, then a cache, replicas and PgBouncer will probably carry the campaign, and sharding can wait.</p>
<p>What to remember: climb one step at a time, and only when a measurement pushes you. If you do reach the data itself, continue with <a href="#/lesson/db-sharding">partitioning and sharding</a>. For limiting how much breaks at once, read <a href="#/lesson/staff-cells-blast-radius">cells and blast radius</a>.</p>`,
        he: `<p>הנה המסלול של מערכת טיפוסית. מספרי המשתמשים הם סדר גודל בלבד. מצא בו את המערכת שלך, והסתכל מה כתוב בשורה הבאה:</p>
<pre>Stage 0  (~100 users)        [app + DB on one VM]
Stage 1  (~10k)              [app] --&gt; [DB]              split tiers, DB on its own box, backups
Stage 2  (~100k)     LB -&gt; [app x N] --&gt; [DB primary]    stateless app, sessions in Redis, CDN for static
Stage 3  (~1M)       LB -&gt; [app x N] -&gt; Redis -&gt; [primary] -&gt; [replica x2]   cache + replicas + PgBouncer
Stage 4  (~5M)       ... + queue -&gt; workers           async everything non-interactive, autoscaling
Stage 5  (~10M+)     Y-split: [checkout+DB] [search+ES] [feed+Cassandra]   functional split, polyglot
Stage 6  (~50M+)     Z-split: shard by tenant/user, logical shards &gt;&gt; physical hosts
Stage 7  (global)    cells x regions, router in front, data residency</pre>
<p>כל שלב הוא תשובה לצוואר בקבוק שמישהו <em>מדד</em>. בשלב 3 נעלמות רוב הקריאות, שלב 4 מעביר את השיאים לתורים, ורק משלב 5 מתחילים לפצל. מי שעולה שלב בלי צורך משלם את המחיר שלו ולא מקבל תמורה.</p>
<p>יש גם גבול שאף שלב לא מסיר. <strong>חוק Amdahl</strong> אומר שאם חלק מהעבודה חייב להיות סדרתי, כמו lock גלובלי, primary יחיד של DB או coordinator אחד, החלק הזה קובע את המקסימום. עם 10% עבודה סדרתית, ההאצה הטובה ביותר היא 10×, לא משנה כמה שרתים תקנה. <strong>Universal Scalability Law</strong> מוסיף את המחיר של nodes שמדברים ביניהם: מעבר ל-N מסוים, עוד node גורם ל-throughput <em>לרדת</em>. בנוסחה הראשונה, הסתכל מה קורה בין 16 שרתים ל-64:</p>
<pre>Amdahl:  speedup(N) = 1 / (s + (1 - s)/N)        s = serial fraction
         s = 0.05  -&gt; N=16: 9.1x   N=64: 15.4x   N=inf: 20x
USL:     C(N) = N / (1 + a(N-1) + b*N(N-1))      a = contention, b = coherency</pre>
<p>פי ארבעה שרתים נתנו 15.4x במקום 9.1x, עם 5% עבודה סדרתית בלבד. לכן clusters שמדברים הרבה ו-locks גלובליים הורגים סקיילינג, ולכן הסרה של lock יכולה להיות שווה יותר מקניית מכונות.</p>
<blockquote>💡 מהשטח: Instagram הגיעה ל-~30M משתמשים עם צוות זעיר, על Postgres, Redis, Memcached ושרתי Django אופקיים, כלומר שלבים 2–4. רוב המערכות לא יצטרכו לעולם את שלב 6. לעשות אותו מוקדם זה לקנות שנים של מורכבות בשביל תנועה שאין לך.</blockquote>
<p>נחזור לישיבה על התנועה שתגדל פי עשרה. עדיין אי אפשר לבחור, כי אף אחד לא אמר מה איטי. אז קודם מודדים: הבעיה היא קריאות או כתיבות, ואיזה רכיב קרוב לגבול שלו? אחר כך מוצאים את השלב הנוכחי ומתכננים את הבא. אם אתם בשלב 2, כנראה ש-cache, replicas ו-PgBouncer יחזיקו את הקמפיין, וה-sharding יכול לחכות.</p>
<p>מה לזכור: עולים מדרגה אחת בכל פעם, ורק כשמדידה דוחפת אותך. אם הגעת עד לדאטה עצמו, המשך לשיעור <a href="#/lesson/db-sharding">Partitioning ו-sharding</a>. כדי להגביל כמה נשבר בבת אחת, קרא על <a href="#/lesson/staff-cells-blast-radius">cells ו-blast radius</a>.</p>`
      }
    }
  ],
  diagram: `                    AKF Scale Cube
            Z: partition the data (shard by tenant / geo)
            ^
            |       +----------------+
            |      /|               /|
            |     / |   "infinite" / |
            |    +----------------+  |
            |    |  +-------------|--+
            |    | /              | /     Y: split by function
            |    |/               |/         (checkout | search | feed)
            |    +----------------+   ------->
            +------------------------> X: clone N identical copies behind an LB
   origin = one monolith on one server`,
  handsOn: [
    { cmd: "kubectl autoscale deployment api --cpu-percent=60 --min=3 --max=30 && kubectl get hpa -w", what: { en: "Reactive X-axis scaling: watch replicas follow CPU.", he: "סקיילינג ריאקטיבי בציר X: צופים ב-replicas עוקבים אחרי ה-CPU." } },
    { cmd: "psql -h replica -c \"SELECT now() - pg_last_xact_replay_timestamp() AS replica_lag;\"", what: { en: "Measure read-replica lag before routing 'read after write' traffic to it.", he: "מודדים lag של read replica לפני שמנתבים אליו טראפיק של 'קריאה אחרי כתיבה'." } },
    { cmd: "psql -c \"SELECT state, count(*) FROM pg_stat_activity GROUP BY state;\"", what: { en: "Count DB connections by state — the first sign you need PgBouncer.", he: "סופרים connections ל-DB לפי state — הסימן הראשון שצריך PgBouncer." } },
    { cmd: "hey -z 60s -c 200 https://staging.example.com/api/items", what: { en: "Load-test to find the knee of the throughput curve before production finds it for you.", he: "Load test כדי למצוא את נקודת השבירה של עקומת ה-throughput לפני שהפרודקשן ימצא אותה בשבילך." } }
  ],
  mnemonic: {
    en: "\"Up, Out, Cache, Copy, Queue, Split, Shard, Cell\" — climb the ladder one rung at a time, and only when a measured bottleneck pushes you.",
    he: "\"למעלה, החוצה, Cache, העתק, תור, פצל, Shard, Cell\" — מטפסים בסולם שלב אחד בכל פעם, ורק כשצוואר בקבוק שנמדד דוחף."
  },
  pitfalls: [
    { en: "Sharding before exhausting vertical scale, caching and replicas — you inherit cross-shard queries and rebalancing forever, for traffic you don't have.", he: "לעשות sharding לפני שמיצינו סקייל אנכי, caching ו-replicas — יורשים לנצח queries בין shards ו-rebalancing, בשביל טראפיק שאין." },
    { en: "Autoscaling the app tier without protecting the DB: 10× pods = 10× connections and queries, and the database (which doesn't autoscale) falls over.", he: "Autoscaling לשכבת האפליקציה בלי להגן על ה-DB: פי 10 pods = פי 10 connections ו-queries, וה-database (שלא עושה autoscale) קורס." },
    { en: "A monotonically increasing shard key (timestamp, auto-increment) with range sharding — every write hits the newest shard.", he: "Shard key שעולה באופן מונוטוני (timestamp, auto-increment) עם range sharding — כל כתיבה פוגעת ב-shard החדש ביותר." },
    { en: "Reading from replicas right after writing: the user saves a profile, refreshes, and sees old data — route read-your-writes to the primary.", he: "לקרוא מ-replicas מיד אחרי כתיבה: המשתמש שומר פרופיל, מרענן, ורואה דאטה ישן — מנתבים read-your-writes ל-primary." }
  ],
  interview: [
    {
      q: { en: "Your Postgres primary is at 85% CPU. Walk me through your options in order.", he: "ה-primary של Postgres על 85% CPU. תעבור איתי על האפשרויות לפי הסדר." },
      a: { en: "First measure: pg_stat_statements for top queries by total time — often one missing index or an N+1 is half the load. Then: cache hot reads, move read-only traffic and reports to replicas, add PgBouncer if connection churn burns CPU, push non-interactive writes through a queue and batch them. Then scale the instance up. Only if writes alone exceed the biggest box: functional split (move a table family to its own DB), shard by a key like tenant_id, or move to distributed SQL.", he: "קודם מודדים: pg_stat_statements ל-queries המובילים לפי זמן כולל — הרבה פעמים אינדקס חסר אחד או N+1 הם חצי מהעומס. אחר כך: cache לקריאות חמות, העברת טראפיק read-only ודוחות ל-replicas, PgBouncer אם churn של connections שורף CPU, כתיבות לא-אינטראקטיביות דרך תור עם batching. אחר כך scale up ל-instance. רק אם הכתיבות לבדן עוברות את המכונה הכי גדולה: פיצול פונקציונלי (משפחת טבלאות ל-DB משלה), sharding לפי key כמו tenant_id, או מעבר ל-distributed SQL." }
    },
    {
      q: { en: "What is a cell-based architecture and when is it worth it?", he: "מה זו ארכיטקטורה מבוססת cells ומתי היא שווה את זה?" },
      a: { en: "The whole stack is replicated into independent cells, each owning a subset of customers, with a thin routing layer mapping customer → cell. It caps blast radius (a bad deploy or noisy tenant affects one cell), gives a tested unit of scale (add a cell instead of growing a giant cluster), and enables per-cell staged rollouts. Worth it when outages are very expensive and you're past single-cluster limits; the cost is the router, cross-cell operations (migrating a customer, global reporting) and N copies to operate.", he: "כל ה-stack משוכפל ל-cells עצמאיים, כל אחד אחראי על תת-קבוצת לקוחות, עם שכבת ניתוב דקה שממפה לקוח ← cell. זה מגביל blast radius (deploy רע או tenant רועש פוגע ב-cell אחד), נותן יחידת סקייל בדוקה (מוסיפים cell במקום להגדיל קלאסטר ענק), ומאפשר rollout מדורג לפי cell. שווה כשהשבתות יקרות מאוד ועברת את הגבולות של קלאסטר יחיד; העלות היא ה-router, פעולות בין cells (העברת לקוח, דוחות גלובליים) ו-N עותקים לתפעל." }
    }
  ],
  quiz: [
    {
      q: { en: "Splitting a monolith into checkout, search and catalog services is which axis of the scale cube?", he: "פיצול מונולית לשירותי checkout, search ו-catalog הוא איזה ציר בקוביית הסקייל?" },
      options: [
        { en: "X — clone", he: "X — שכפול" },
        { en: "Y — functional split", he: "Y — פיצול פונקציונלי" },
        { en: "Z — data partition", he: "Z — חלוקת דאטה" },
        { en: "Vertical", he: "אנכי" }
      ],
      answer: 1,
      explain: { en: "Y-axis splits by function; X clones identical copies; Z splits the data among identical copies.", he: "ציר Y מפצל לפי פונקציה; X משכפל עותקים זהים; Z מחלק את הדאטה בין עותקים זהים." }
    },
    {
      q: { en: "15% of a job is serial. What's the maximum speedup with unlimited servers (Amdahl)?", he: "15% מהעבודה סדרתית. מה ה-speedup המקסימלי עם שרתים בלי הגבלה (Amdahl)?" },
      options: [
        { en: "About 6.7×", he: "בערך פי 6.7" },
        { en: "15×", he: "פי 15" },
        { en: "85×", he: "פי 85" },
        { en: "Unlimited", he: "בלי הגבלה" }
      ],
      answer: 0,
      explain: { en: "1 / 0.15 ≈ 6.7. The serial fraction caps the speedup — find and remove the serial part.", he: "1 / 0.15 ≈ 6.7. החלק הסדרתי מגביל את ה-speedup — מוצאים ומסירים את החלק הסדרתי." }
    },
    {
      q: { en: "After scaling API pods from 20 to 200, the database starts refusing connections. Best fix?", he: "אחרי הגדלת ה-API pods מ-20 ל-200, ה-database מתחיל לסרב ל-connections. מה התיקון הכי טוב?" },
      options: [
        { en: "Raise max_connections to 20,000", he: "להעלות את max_connections ל-20,000" },
        { en: "Put a connection pooler (PgBouncer/RDS Proxy) in front and cap per-pod pools", he: "לשים connection pooler (PgBouncer/RDS Proxy) מלפנים ולהגביל את ה-pool לכל pod" },
        { en: "Scale pods back to 20 forever", he: "להחזיר ל-20 pods לתמיד" },
        { en: "Add a read replica", he: "להוסיף read replica" }
      ],
      answer: 1,
      explain: { en: "Postgres connections are processes; thousands of them waste memory and CPU. A pooler multiplexes many clients onto ~100 server connections.", he: "Connections של Postgres הם processes; אלפים מהם מבזבזים זיכרון ו-CPU. Pooler מרכז הרבה clients על ~100 connections לשרת." }
    },
    {
      q: { en: "Which shard key is the worst choice for range sharding an orders table?", he: "איזה shard key הוא הבחירה הגרועה ביותר ל-range sharding של טבלת הזמנות?" },
      options: [
        { en: "tenant_id", he: "tenant_id" },
        { en: "hash(order_id)", he: "hash(order_id)" },
        { en: "created_at timestamp", he: "timestamp של created_at" },
        { en: "region + tenant_id", he: "region + tenant_id" }
      ],
      answer: 2,
      explain: { en: "Time-ordered keys send all new writes to the last range — a permanent hot shard.", he: "Keys לפי זמן שולחים את כל הכתיבות החדשות לטווח האחרון — shard חם לתמיד." }
    }
  ],
  playground: "scaling",
  related: ["arch-scaling", "db-replication", "db-sharding", "k8s-hpa-deep", "staff-cells-blast-radius", "pr-db-landscape", "pr-sizing", "pr-queue-kinds"]
});

INFRA.lessons.push({
  id: "pr-cap-pacelc",
  track: "principal",
  order: 12,
  icon: "⚖️",
  level: 3,
  minutes: 17,
  title: { en: "CAP, PACELC and the Consistency Ladder — Choosing per Feature", he: "CAP, PACELC וסולם ה-Consistency — בחירה לפי פיצ'ר" },
  tldr: {
    en: "Partitions will happen, so CAP really asks 'during a partition, refuse (CP) or answer possibly stale (AP)?'; PACELC adds the everyday question 'when healthy, pay latency for consistency or not?' — and you answer it per feature, not per company.",
    he: "Partitions יקרו, אז CAP בעצם שואל 'בזמן partition — לסרב (CP) או לענות עם מידע אולי ישן (AP)?'; PACELC מוסיף את השאלה היומיומית 'כשהכול תקין — לשלם latency בשביל consistency או לא?' — ועונים עליה לפי פיצ'ר, לא לפי חברה."
  },
  intro: {
    en: `<p>The architecture document says one line about data: "we'll use an AP database, because availability is important to us". Two pages later there's a wallet with a balance that must never go below zero. Nobody noticed that the two sentences contradict each other.</p>
<p>It happens because CAP is usually learned as a triangle with the instruction "pick two", and that isn't a choice anyone really makes. The useful question is smaller: when two servers can't talk to each other, should <em>this feature</em> refuse, or answer with something that may be old? And on a normal day, should the user wait for all the copies to agree?</p>
<p>By the end of the lesson you'll be able to phrase that question for any feature, know the names of the levels between "always correct" and "correct eventually", and choose one for the wallet and another for the likes.</p>`,
    he: `<p>במסמך הארכיטקטורה יש שורה אחת על הדאטה: "נשתמש ב-database מסוג AP, כי זמינות חשובה לנו". שני עמודים אחר כך מופיע ארנק עם יתרה שאסור שתרד מתחת לאפס. אף אחד לא שם לב ששני המשפטים סותרים זה את זה.</p>
<p>זה קורה כי את CAP לומדים בדרך כלל כמשולש עם ההוראה "בחר שניים", וזאת לא בחירה שמישהו באמת עושה. השאלה השימושית קטנה יותר: כששני שרתים לא מצליחים לדבר ביניהם, האם <em>הפיצ'ר הזה</em> צריך לסרב, או לענות עם משהו שאולי ישן? וביום רגיל, האם המשתמש צריך לחכות עד שכל העותקים יסכימו?</p>
<p>בסוף השיעור תדע לנסח את השאלה הזאת לכל פיצ'ר, תכיר את השמות של הרמות שבין "תמיד נכון" לבין "נכון בסוף", ותבחר אחת לארנק ואחרת ללייקים.</p>`
  },
  analogy: {
    en: "Two bank branches share one ledger over a phone line. The line is cut (partition). A customer asks branch B to withdraw ₪1,000. CP branch: 'Sorry, I can't confirm your balance with headquarters — come back later.' (correct but unavailable). AP branch: 'Sure, here's the cash' (available, but if the same customer withdraws at branch A too, the account goes negative). PACELC is the normal day: even with the line working, calling HQ before every withdrawal takes 2 minutes — do you wait (consistency) or trust the local copy (latency)? Likes on a post: trust the local copy. Account balance: call HQ.",
    he: "שני סניפי בנק חולקים ספר חשבונות אחד דרך קו טלפון. הקו נקטע (partition). לקוח מבקש בסניף B למשוך ₪1,000. סניף CP: 'מצטער, אני לא יכול לאמת את היתרה מול ההנהלה — תחזור אחר כך.' (נכון אבל לא זמין). סניף AP: 'בטח, הנה הכסף' (זמין, אבל אם אותו לקוח מושך גם בסניף A, החשבון נכנס למינוס). PACELC זה יום רגיל: גם כשהקו עובד, להתקשר להנהלה לפני כל משיכה לוקח 2 דקות — מחכים (consistency) או סומכים על העותק המקומי (latency)? לייקים על פוסט: סומכים על העותק המקומי. יתרת חשבון: מתקשרים להנהלה."
  },
  sections: [
    {
      h: { en: "What CAP really says", he: "מה CAP באמת אומר" },
      body: {
        en: `<p>Start with one copy of the data on one server. A read always sees the last write, because there's nowhere else to look. Now add a second copy in another data center, and cut the line between them. That cut is a <strong>network partition (P)</strong>.</p>
<p>A write arrives at one side. The other side doesn't know about it, and gets a request to read. It has only two options. It can refuse, and keep <strong>consistency (C)</strong>: every read sees the latest write, a property called linearizability. Or it can answer from what it has, and keep <strong>availability (A)</strong>: every request to a node that hasn't failed gets an answer that isn't an error. CAP says that during a partition you can't have both.</p>
<p>This is why <strong>"pick 2 of 3" is misleading</strong>. Switches fail, links between AZs flap, and a long GC pause looks from outside exactly like a cut line. You can't give up partitions, so the real choice is <em>CP or AP when P happens</em>, and "CA" exists only on a single node.</p>
<p>In a <strong>CP</strong> system the minority side refuses writes, and often reads too. Such are etcd, ZooKeeper, Consul, Spanner, CockroachDB, HBase, and MongoDB with majority concerns. In an <strong>AP</strong> system every side keeps answering, and they reconcile later, with last-write-wins, vector clocks or CRDTs (data types that can always be merged). Such are Cassandra, ScyllaDB and DynamoDB at their default settings, Riak, CouchDB and DNS.</p>
<p>Take the labels with care. The C and the A of CAP are <em>very strict</em> definitions. Most real systems are neither perfectly C nor perfectly A, and many let you choose per operation.</p>
<blockquote>💡 Real world: when one node of a 3-node etcd cluster is isolated, the other two are a majority and keep working, and the isolated one rejects writes. That's CP in action. It's also why the Kubernetes API server can't write anything when etcd loses its quorum.</blockquote>
<p>Partitions are rare, though. What does consistency cost on all the other days?</p>`,
        he: `<p>נתחיל מעותק אחד של הדאטה על שרת אחד. קריאה תמיד רואה את הכתיבה האחרונה, כי אין מקום אחר להסתכל בו. עכשיו הוסף עותק שני ב-data center אחר, ונתק את הקו ביניהם. הניתוק הזה הוא <strong>network partition (P)</strong>.</p>
<p>כתיבה מגיעה לצד אחד. הצד השני לא יודע עליה, ומקבל בקשת קריאה. יש לו רק שתי אפשרויות. הוא יכול לסרב, ולשמור על <strong>consistency (C)</strong>: כל קריאה רואה את הכתיבה האחרונה, תכונה שנקראת linearizability. או שהוא יכול לענות ממה שיש לו, ולשמור על <strong>availability (A)</strong>: כל בקשה ל-node שלא נפל מקבלת תשובה שאינה שגיאה. CAP אומר שבזמן partition אי אפשר לקבל את שניהם.</p>
<p>לכן <strong>"בחר 2 מתוך 3" מטעה</strong>. יש switches שנופלים, קווים בין AZs מהבהבים, ו-GC pause ארוך נראה מבחוץ בדיוק כמו קו מנותק. אי אפשר לוותר על partitions, ולכן הבחירה האמיתית היא <em>CP או AP כש-P קורה</em>, ו-"CA" קיים רק על node בודד.</p>
<p>במערכת <strong>CP</strong> צד המיעוט מסרב לכתיבות, והרבה פעמים גם לקריאות. כאלה הם etcd, ZooKeeper, Consul, Spanner, CockroachDB, HBase, וגם MongoDB עם majority concerns. במערכת <strong>AP</strong> כל צד ממשיך לענות, ואחר כך מיישבים את ההבדלים, עם last-write-wins, עם vector clocks או עם CRDTs (טיפוסי נתונים שתמיד אפשר למזג). כאלה הם Cassandra, ScyllaDB ו-DynamoDB בהגדרות ברירת המחדל, וגם Riak, CouchDB ו-DNS.</p>
<p>התייחס לתוויות בזהירות. ההגדרות של C ושל A ב-CAP <em>קפדניות מאוד</em>. רוב המערכות האמיתיות הן לא C מושלם ולא A מושלם, והרבה מהן נותנות לבחור לפי פעולה.</p>
<blockquote>💡 מהשטח: כש-node אחד ב-etcd cluster של 3 מבודד, השניים האחרים הם רוב וממשיכים לעבוד, והמבודד דוחה כתיבות. זה CP בפעולה. זאת גם הסיבה שה-API server של Kubernetes לא יכול לכתוב כלום כש-etcd מאבד quorum.</blockquote>
<p>אבל partitions הם נדירים. כמה עולה consistency בכל שאר הימים?</p>`
      }
    },
    {
      h: { en: "PACELC: the price you pay on a normal day", he: "PACELC: המחיר שמשלמים ביום רגיל" },
      body: {
        en: `<p>It costs time. For the copies to agree before you answer, a write or a read waits for a round trip to other replicas. Between regions that may be 60–150 ms, on every operation, with a perfectly healthy network.</p>
<p><strong>PACELC</strong> adds this to CAP, and reads as one sentence. If there's a <strong>P</strong>artition, choose <strong>A</strong> or <strong>C</strong>; <strong>E</strong>lse, in normal operation, choose <strong>L</strong>atency or <strong>C</strong>onsistency.</p>
<p>Here are common systems by that classification. Look for the row that doesn't fit into one clean label:</p>
<table>
<tr><th>System</th><th>On Partition</th><th>Else</th><th>Class</th></tr>
<tr><td>Cassandra / ScyllaDB (default ONE or LOCAL_ONE)</td><td>A</td><td>L</td><td>PA/EL</td></tr>
<tr><td>DynamoDB (eventually consistent reads)</td><td>A</td><td>L</td><td>PA/EL</td></tr>
<tr><td>MongoDB (majority write/read concern)</td><td>C</td><td>C</td><td>PC/EC</td></tr>
<tr><td>Spanner, CockroachDB, YugabyteDB</td><td>C</td><td>C</td><td>PC/EC</td></tr>
<tr><td>etcd, ZooKeeper, Consul</td><td>C</td><td>C</td><td>PC/EC</td></tr>
<tr><td>Postgres primary + async replicas</td><td>C on primary (failover may lose recent writes)</td><td>L for replica reads</td><td>PC/EL-ish</td></tr>
<tr><td>Redis Cluster (async replication)</td><td>A-ish (may lose acked writes)</td><td>L</td><td>PA/EL</td></tr>
</table>
<p>It's Postgres with asynchronous replicas: consistent on the primary, fast and possibly old on a replica. What you classify is a configuration and a way of using it, more than a product.</p>
<blockquote>⚠️ Production tip: "strongly consistent across regions" sounds great, until the product sees +120 ms on every write of a checkout. Spanner hides some of it with TrueTime and by placing leaders close to the users, and you still pay for the physics. Ask whether <em>this</em> feature needs it.</blockquote>
<p>So far we have two ends: consistent and slow, or fast and possibly old. Between them there are several levels, and most features need one of those.</p>`,
        he: `<p>הוא עולה זמן. כדי שהעותקים יסכימו לפני שעונים, כתיבה או קריאה מחכה ל-round trip אל replicas אחרות. בין regions זה יכול להיות 60 עד 150 ms, בכל פעולה, כשהרשת בריאה לגמרי.</p>
<p><strong>PACELC</strong> מוסיף את זה ל-CAP, ונקרא כמשפט אחד. אם יש <strong>P</strong>artition, בחר <strong>A</strong> או <strong>C</strong>. אחרת (<strong>E</strong>lse), בפעולה רגילה, בחר <strong>L</strong>atency או <strong>C</strong>onsistency.</p>
<p>הנה מערכות נפוצות לפי הסיווג הזה. חפש את השורה שלא נכנסת לתווית אחת נקייה:</p>
<table>
<tr><th>מערכת</th><th>ב-Partition</th><th>אחרת</th><th>סיווג</th></tr>
<tr><td>Cassandra / ScyllaDB (ברירת המחדל היא ONE או LOCAL_ONE)</td><td>A</td><td>L</td><td>PA/EL</td></tr>
<tr><td>DynamoDB (קריאות eventually consistent)</td><td>A</td><td>L</td><td>PA/EL</td></tr>
<tr><td>MongoDB (majority write/read concern)</td><td>C</td><td>C</td><td>PC/EC</td></tr>
<tr><td>Spanner, CockroachDB, YugabyteDB</td><td>C</td><td>C</td><td>PC/EC</td></tr>
<tr><td>etcd, ZooKeeper, Consul</td><td>C</td><td>C</td><td>PC/EC</td></tr>
<tr><td>Postgres primary + async replicas</td><td>C על ה-primary (failover עלול לאבד כתיבות אחרונות)</td><td>L לקריאות מ-replica</td><td>בערך PC/EL</td></tr>
<tr><td>Redis Cluster (שכפול אסינכרוני)</td><td>בערך A (עלול לאבד כתיבות שאושרו)</td><td>L</td><td>PA/EL</td></tr>
</table>
<p>זאת השורה של Postgres עם replicas אסינכרוניות: עקבי על ה-primary, מהיר ואולי ישן על replica. מה שמסווגים הוא קונפיגורציה ודרך שימוש, יותר מאשר מוצר.</p>
<blockquote>⚠️ טיפ מפרודקשן: "strongly consistent בין regions" נשמע נהדר, עד שהמוצר רואה תוספת של 120 ms לכל כתיבה ב-checkout. Spanner מסתיר חלק מזה עם TrueTime ועם מיקום של leaders קרוב למשתמשים, ועדיין משלמים על הפיזיקה. שאל אם <em>הפיצ'ר הזה</em> צריך את זה.</blockquote>
<p>עד כאן יש לנו שני קצוות: עקבי ואיטי, או מהיר ואולי ישן. ביניהם יש כמה רמות, ורוב הפיצ'רים צריכים אחת מהן.</p>`
      }
    },
    {
      h: { en: "The consistency ladder: six levels, from a whiteboard to gossip", he: "סולם ה-consistency: שש רמות, מלוח מחיק ועד רכילות" },
      body: {
        en: `<p>Picture a ladder. At the top the system behaves as if there's one copy, and it's the slowest and the least available. Every step down gives up a promise, and gets speed and availability for it. As you read, for each row think of a bug that a user would report if the promise was missing:</p>
<table>
<tr><th>Model</th><th>Guarantee</th><th>Analogy</th><th>Needed for</th></tr>
<tr><td><strong>Linearizable</strong></td><td>Behaves like one copy; once a write is acked, every later read anywhere sees it</td><td>One whiteboard in one room</td><td>Locks, leader election, unique usernames, balances</td></tr>
<tr><td><strong>Sequential</strong></td><td>Everyone sees the same order of operations, not necessarily real-time</td><td>A TV broadcast with a delay — same show, same order, a few seconds late</td><td>Replicated logs</td></tr>
<tr><td><strong>Causal</strong></td><td>Cause before effect: you never see a reply before the question</td><td>WhatsApp group: replies always appear after the message they quote</td><td>Comments, chat, collaborative apps</td></tr>
<tr><td><strong>Read-your-writes</strong></td><td>You always see your own updates</td><td>You change your profile photo and immediately see the new one (others may lag)</td><td>Profile edits, settings, posting</td></tr>
<tr><td><strong>Monotonic reads</strong></td><td>You never go back in time</td><td>The scoreboard never shows 2–1 after you saw 3–1</td><td>Feeds, dashboards behind load-balanced replicas</td></tr>
<tr><td><strong>Eventual</strong></td><td>If writes stop, replicas converge</td><td>Gossip in a village — everyone will know by tomorrow</td><td>Likes, view counters, DNS, recommendations</td></tr>
</table>
<p>The rows in the middle are the ones worth learning, because "strong or eventual?" skips over them. Most of the complaints we get as "the site shows old data" are really a missing <strong>read-your-writes</strong>: a person saved something and didn't see it.</p>
<p>Read-your-writes and monotonic reads are called <em>session guarantees</em>, since they promise something to one user and not to the world. That makes them cheap. You can keep a session on the same replica, send the user's reads to the primary for N seconds after a write, or carry a token with the version (the LSN) that a replica must reach before it answers.</p>
<p>For the higher steps, replicas have to agree among themselves. How many of them have to answer?</p>`,
        he: `<p>דמיין סולם. למעלה המערכת מתנהגת כאילו יש עותק אחד, והיא הכי איטית והכי פחות זמינה. כל שלב למטה מוותר על הבטחה, ומקבל תמורתה מהירות וזמינות. כשאתה קורא, חשוב בכל שורה על ה-bug שמשתמש היה מדווח אם ההבטחה הייתה חסרה:</p>
<table>
<tr><th>מודל</th><th>הבטחה</th><th>אנלוגיה</th><th>צריך בשביל</th></tr>
<tr><td><strong>Linearizable</strong></td><td>מתנהג כמו עותק אחד; ברגע שכתיבה אושרה, כל קריאה אחריה בכל מקום רואה אותה</td><td>לוח מחיק אחד בחדר אחד</td><td>Locks, leader election, שמות משתמש ייחודיים, יתרות</td></tr>
<tr><td><strong>Sequential</strong></td><td>כולם רואים את אותו סדר פעולות, לא בהכרח בזמן אמת</td><td>שידור טלוויזיה בהשהיה — אותה תוכנית, אותו סדר, כמה שניות באיחור</td><td>לוגים משוכפלים</td></tr>
<tr><td><strong>Causal</strong></td><td>סיבה לפני תוצאה: אף פעם לא רואים תשובה לפני השאלה</td><td>קבוצת WhatsApp: תגובות תמיד מופיעות אחרי ההודעה שהן מצטטות</td><td>תגובות, צ'אט, אפליקציות שיתופיות</td></tr>
<tr><td><strong>Read-your-writes</strong></td><td>אתה תמיד רואה את העדכונים של עצמך</td><td>מחליפים תמונת פרופיל ומיד רואים את החדשה (אחרים אולי באיחור)</td><td>עריכת פרופיל, הגדרות, פרסום</td></tr>
<tr><td><strong>Monotonic reads</strong></td><td>אף פעם לא חוזרים אחורה בזמן</td><td>לוח התוצאות לא מראה 2–1 אחרי שראית 3–1</td><td>Feeds, דשבורדים מאחורי replicas עם load balancing</td></tr>
<tr><td><strong>Eventual</strong></td><td>אם הכתיבות נעצרות, ה-replicas מתכנסים</td><td>רכילות בכפר — עד מחר כולם יידעו</td><td>לייקים, מוני צפיות, DNS, המלצות</td></tr>
</table>
<p>השורות שבאמצע הן אלה ששווה ללמוד, כי השאלה "strong או eventual?" מדלגת עליהן. רוב התלונות שמגיעות כ"האתר מציג דאטה ישן" הן בעצם <strong>read-your-writes</strong> חסר: מישהו שמר משהו ולא ראה אותו.</p>
<p>גם read-your-writes וגם monotonic reads נקראות <em>session guarantees</em>, כי הן מבטיחות משהו למשתמש אחד ולא לעולם כולו. זה מה שהופך אותן לזולות. אפשר להשאיר session על אותה replica, לשלוח את הקריאות של המשתמש ל-primary במשך N שניות אחרי כתיבה, או להעביר token עם הגרסה (ה-LSN) ש-replica חייבת להגיע אליה לפני שהיא עונה.</p>
<p>בשלבים הגבוהים יותר, ה-replicas צריכות להסכים ביניהן. כמה מהן צריכות לענות?</p>`
      }
    },
    {
      h: { en: "Quorums: how many replicas have to answer", he: "Quorums: כמה replicas צריכות לענות" },
      body: {
        en: `<p>Say there are <strong>N</strong> replicas. A write waits for <strong>W</strong> of them to confirm, and a read asks <strong>R</strong> of them. If <strong>R + W &gt; N</strong>, any group that you read from shares at least one replica with any group that was written to, so the read meets the latest write.</p>
<p>Try it with three replicas before looking at the table. If you write to two and read from two, can you miss the new value?</p>
<table>
<tr><th>N</th><th>W</th><th>R</th><th>Overlap?</th><th>Behavior</th></tr>
<tr><td>3</td><td>2</td><td>2</td><td>yes (4 &gt; 3)</td><td>Classic QUORUM/QUORUM: consistent, tolerates 1 node down for both reads and writes</td></tr>
<tr><td>3</td><td>3</td><td>1</td><td>yes</td><td>Fast reads, but any one node down blocks writes</td></tr>
<tr><td>3</td><td>1</td><td>1</td><td>no</td><td>Fastest, most available, may read stale data</td></tr>
<tr><td>5</td><td>3</td><td>3</td><td>yes</td><td>Tolerates 2 nodes down</td></tr>
</table>
<p>You can't, since 2 + 2 is more than 3. This row is popular for one more reason: both reads and writes survive the loss of a node. In the second row reads are faster, and every node that goes down blocks all the writes. The third row gives up the overlap, which is fine for a counter of likes.</p>
<p>The rule has exceptions that are good to know. With sloppy quorums, with concurrent writes, or when conflicts are decided by clocks, an overlap alone doesn't guarantee that you'll get the right value.</p>
<p>In some databases you choose this in each query. See how the same Cassandra gives two different promises:</p>
<pre>-- Cassandra: consistency is chosen per query
CONSISTENCY LOCAL_QUORUM;
UPDATE accounts SET plan = 'pro' WHERE id = 42;       -- waits for 2 of 3 in local DC
CONSISTENCY ONE;
SELECT likes FROM post_stats WHERE post_id = 9;       -- any replica, fastest

# DynamoDB: per read
aws dynamodb get-item --table-name Accounts --key '{"id":{"S":"42"}}' --consistent-read</pre>
<p>The account update waits for 2 of the 3 replicas in the local data center, and the likes come from whichever replica answers first. In DynamoDB it's a flag on the read.</p>
<blockquote>💡 Real world: in Cassandra over several data centers, LOCAL_QUORUM is the usual compromise. It's fairly strong inside the region, and nobody waits for an ocean. With EACH_QUORUM every write waits for a majority in every data center, which is correct and painfully slow.</blockquote>
<p>All of this was about copies of one value. When an operation touches several rows, there's a second kind of correctness, and it confusingly uses the same letter.</p>`,
        he: `<p>נניח שיש <strong>N</strong> replicas. כתיבה מחכה לאישור מ-<strong>W</strong> מהן, וקריאה שואלת <strong>R</strong> מהן. אם <strong>R + W &gt; N</strong>, לכל קבוצה שקוראים ממנה יש לפחות replica אחת משותפת עם כל קבוצה שכתבו אליה, ולכן הקריאה פוגשת את הכתיבה האחרונה.</p>
<p>נסה את זה עם שלוש replicas לפני שאתה מסתכל בטבלה. אם כותבים לשתיים וקוראים משתיים, אפשר לפספס את הערך החדש?</p>
<table>
<tr><th>N</th><th>W</th><th>R</th><th>חפיפה?</th><th>התנהגות</th></tr>
<tr><td>3</td><td>2</td><td>2</td><td>כן (4 &gt; 3)</td><td>QUORUM/QUORUM קלאסי: עקבי, שורד node אחד למטה גם לקריאה וגם לכתיבה</td></tr>
<tr><td>3</td><td>3</td><td>1</td><td>כן</td><td>קריאות מהירות, אבל כל node אחד שנופל חוסם כתיבות</td></tr>
<tr><td>3</td><td>1</td><td>1</td><td>לא</td><td>הכי מהיר, הכי זמין, עלול לקרוא דאטה ישן</td></tr>
<tr><td>5</td><td>3</td><td>3</td><td>כן</td><td>שורד 2 nodes למטה</td></tr>
</table>
<p>אי אפשר, כי 2 + 2 גדול מ-3. השורה הזאת פופולרית מעוד סיבה: גם קריאות וגם כתיבות שורדות אובדן של node אחד. בשורה השנייה הקריאות מהירות יותר, וכל node שנופל חוסם את כל הכתיבות. השורה השלישית מוותרת על החפיפה, ולמונה לייקים זה בסדר.</p>
<p>לכלל יש חריגים שטוב להכיר. עם sloppy quorums, עם כתיבות במקביל, או כשמכריעים התנגשויות לפי שעונים, החפיפה לבדה לא מבטיחה שתקבל את הערך הנכון.</p>
<p>יש databases שבהם בוחרים את זה בכל שאילתה. ראה איך אותו Cassandra נותן שתי הבטחות שונות:</p>
<pre>-- Cassandra: consistency is chosen per query
CONSISTENCY LOCAL_QUORUM;
UPDATE accounts SET plan = 'pro' WHERE id = 42;       -- waits for 2 of 3 in local DC
CONSISTENCY ONE;
SELECT likes FROM post_stats WHERE post_id = 9;       -- any replica, fastest

# DynamoDB: per read
aws dynamodb get-item --table-name Accounts --key '{"id":{"S":"42"}}' --consistent-read</pre>
<p>עדכון החשבון מחכה ל-2 מתוך 3 ה-replicas ב-data center המקומי, והלייקים מגיעים מה-replica שענתה ראשונה. ב-DynamoDB זה flag על הקריאה.</p>
<blockquote>💡 מהשטח: ב-Cassandra על כמה data centers, הפשרה המקובלת היא LOCAL_QUORUM. היא חזקה יחסית בתוך ה-region, ואף אחד לא מחכה לאוקיינוס. עם EACH_QUORUM כל כתיבה מחכה לרוב בכל data center, וזה נכון ואיטי עד כאב.</blockquote>
<p>כל זה היה על עותקים של ערך אחד. כשפעולה נוגעת בכמה שורות יש סוג שני של נכונות, ולמרבה הבלבול הוא משתמש באותה אות.</p>`
      }
    },
    {
      h: { en: "ACID, isolation levels, and choosing per feature", he: "ACID, רמות isolation, ובחירה לפי פיצ'ר" },
      body: {
        en: `<p><strong>ACID</strong> (Atomic, Consistent, Isolated, Durable) describes transactions in one database. Its C means that your rules hold, for example that a balance isn't negative. It is <em>not</em> the C of CAP, which speaks about copies. <strong>BASE</strong> (Basically Available, Soft state, Eventually consistent) is the name for the AP way of thinking.</p>
<p>The letter that causes bugs in practice is the I. Two transactions that run together can disturb each other, and the isolation level says how much. Check the last column for your own database, since that's the level you get if nobody chose one:</p>
<table>
<tr><th>Isolation level</th><th>Prevents</th><th>Still allows</th><th>Default in</th></tr>
<tr><td>Read committed</td><td>Dirty reads</td><td>Non-repeatable reads, lost updates, write skew</td><td>Postgres, SQL Server, Oracle</td></tr>
<tr><td>Repeatable read / snapshot</td><td>+ non-repeatable reads (Postgres: + lost updates)</td><td>Write skew (two doctors both go off-call)</td><td>MySQL InnoDB</td></tr>
<tr><td>Serializable</td><td>Everything — as if one at a time</td><td>Nothing, but you must retry serialization failures</td><td>CockroachDB, Spanner</td></tr>
</table>
<p>The famous case in the second row is <strong>write skew</strong>. Two doctors are on call, and the rule is that at least one must stay. Each checks that the other is there, and both leave. Each transaction was correct alone, and together they broke the rule. Serializable prevents it, and in return your code has to retry when the database reports a serialization failure.</p>
<p>Now we can put everything together. Here is one product with six features, and look how different the needs are:</p>
<table>
<tr><th>Feature</th><th>Need</th><th>Implementation</th></tr>
<tr><td>Bank balance / payment</td><td>Linearizable + serializable</td><td>Single-primary SQL, <code>SELECT ... FOR UPDATE</code> or serializable tx, idempotency keys</td></tr>
<tr><td>Inventory "last item"</td><td>Strong on the counter</td><td>Conditional update: <code>UPDATE stock SET n=n-1 WHERE sku=? AND n&gt;0</code></td></tr>
<tr><td>Shopping cart</td><td>Available, merge conflicts</td><td>AP store, union-merge (Dynamo paper), read-your-writes for the user</td></tr>
<tr><td>Likes / views counter</td><td>Eventual</td><td>Redis INCR or CRDT counter, async rollups</td></tr>
<tr><td>Username uniqueness</td><td>Linearizable</td><td>Unique constraint on one primary or a consensus store</td></tr>
<tr><td>Social feed</td><td>Causal / monotonic</td><td>Fan-out with versioning, sticky reads</td></tr>
</table>
<p>The document from the beginning went wrong by making this choice once, for the whole company. The wallet needs a single primary and a serializable transaction or a lock on the row. During a partition it should refuse, because an error is better than money that doesn't exist. The likes can live in an AP store, and nobody will notice.</p>
<p>So replace the line "we'll use an AP database" with a table like this one. For each feature, ask two questions: when the line is cut, refuse or guess? When the line is fine, wait or guess? To see how nodes reach agreement at all, continue with <a href="#/lesson/staff-consensus-consistency">consistency models and consensus</a>. For write skew and locks in detail, read <a href="#/lesson/db-transactions">transactions and isolation</a>.</p>`,
        he: `<p><strong>ACID</strong> (ראשי תיבות של Atomic, Consistent, Isolated, Durable) מתאר טרנזקציות ב-database אחד. ה-C שלו אומר שהכללים שלך נשמרים, למשל שיתרה לא שלילית. זה <em>לא</em> ה-C של CAP, שמדבר על עותקים. <strong>BASE</strong> (ראשי תיבות של Basically Available, Soft state, Eventually consistent) הוא השם של דרך החשיבה של AP.</p>
<p>האות שגורמת ל-bugs בפועל היא I. שתי טרנזקציות שרצות ביחד יכולות להפריע זו לזו, ורמת ה-isolation קובעת כמה. בדוק בעמודה האחרונה את ה-database שלך, כי זאת הרמה שתקבל אם אף אחד לא בחר:</p>
<table>
<tr><th>רמת isolation</th><th>מונעת</th><th>עדיין מאפשרת</th><th>ברירת מחדל ב-</th></tr>
<tr><td>Read committed</td><td>Dirty reads</td><td>Non-repeatable reads, lost updates, write skew</td><td>Postgres, SQL Server, Oracle</td></tr>
<tr><td>Repeatable read / snapshot</td><td>+ non-repeatable reads (ב-Postgres: + lost updates)</td><td>Write skew (שני רופאים מפסיקים יחד להיות on-call)</td><td>MySQL InnoDB</td></tr>
<tr><td>Serializable</td><td>הכול — כאילו אחד אחרי השני</td><td>כלום, אבל חייבים retry על serialization failures</td><td>CockroachDB, Spanner</td></tr>
</table>
<p>המקרה המפורסם בשורה השנייה הוא <strong>write skew</strong>. שני רופאים on-call, והכלל הוא שלפחות אחד חייב להישאר. כל אחד בודק שהשני שם, ושניהם הולכים. כל טרנזקציה הייתה נכונה לבדה, וביחד הן שברו את הכלל. Serializable מונע את זה, ובתמורה הקוד שלך צריך לעשות retry כשה-database מדווח על serialization failure.</p>
<p>עכשיו אפשר לחבר הכול. הנה מוצר אחד עם שישה פיצ'רים, וראה כמה הצרכים שונים:</p>
<table>
<tr><th>פיצ'ר</th><th>צורך</th><th>מימוש</th></tr>
<tr><td>יתרת חשבון / תשלום</td><td>Linearizable + serializable</td><td>SQL עם primary יחיד, <code>SELECT ... FOR UPDATE</code> או tx serializable, idempotency keys</td></tr>
<tr><td>מלאי "הפריט האחרון"</td><td>חזק על המונה</td><td>עדכון מותנה: <code>UPDATE stock SET n=n-1 WHERE sku=? AND n&gt;0</code></td></tr>
<tr><td>עגלת קניות</td><td>זמין, מיזוג קונפליקטים</td><td>Store AP, מיזוג union (מאמר Dynamo), read-your-writes למשתמש</td></tr>
<tr><td>מונה לייקים / צפיות</td><td>Eventual</td><td>Redis INCR או CRDT counter, rollups אסינכרוניים</td></tr>
<tr><td>ייחודיות שם משתמש</td><td>Linearizable</td><td>Unique constraint על primary אחד או store של קונצנזוס</td></tr>
<tr><td>Feed חברתי</td><td>Causal / monotonic</td><td>Fan-out עם versioning, קריאות sticky</td></tr>
</table>
<p>המסמך מההתחלה טעה כי הוא עשה את הבחירה הזאת פעם אחת, לכל החברה. הארנק צריך primary יחיד וטרנזקציה serializable, או lock על השורה. בזמן partition הוא צריך לסרב, כי שגיאה עדיפה על כסף שלא קיים. הלייקים יכולים לחיות ב-store מסוג AP, ואף אחד לא ישים לב.</p>
<p>אז במקום השורה "נשתמש ב-database מסוג AP" כתוב טבלה כזאת. על כל פיצ'ר שאל שתי שאלות: כשהקו מנותק, לסרב או לנחש? כשהקו תקין, לחכות או לנחש? כדי לראות איך nodes בכלל מגיעים להסכמה, המשך לשיעור על <a href="#/lesson/staff-consensus-consistency">מודלי עקביות ו-consensus</a>. ל-write skew ול-locks בפירוט, קרא את <a href="#/lesson/db-transactions">טרנזקציות ו-isolation</a>.</p>`
      }
    }
  ],
  diagram: `        partition between DC-A and DC-B
   clients ─▶ [A1 A2]   ╳╳╳╳╳   [B1]  ◀─ clients
              majority           minority
   CP: A side serves; B1 returns errors (or read-only)
   AP: both sides serve; conflicts merged later (LWW / vector clocks / CRDT)

   PACELC:   Partition? ── yes ─▶ A or C
                 └──── no (Else) ─▶ Latency or Consistency

   quorum overlap N=3, W=2, R=2:   write {r1,r2}   read {r2,r3}  -> r2 has the latest`,
  handsOn: [
    { cmd: "docker run -d --name c1 cassandra:5 && docker exec -it c1 cqlsh -e \"CONSISTENCY;\"", what: { en: "Start Cassandra and see the session consistency level; switch with CONSISTENCY QUORUM.", he: "מרימים Cassandra ורואים את רמת ה-consistency של ה-session; מחליפים עם CONSISTENCY QUORUM." } },
    { cmd: "aws dynamodb get-item --table-name Accounts --key '{\"id\":{\"S\":\"42\"}}' --consistent-read", what: { en: "Strongly consistent DynamoDB read — costs 2× the read capacity of an eventual read.", he: "קריאה strongly consistent ב-DynamoDB — עולה פי 2 read capacity מקריאה eventual." } },
    { cmd: "psql -c \"SHOW default_transaction_isolation;\" -c \"BEGIN ISOLATION LEVEL SERIALIZABLE; SELECT 1; COMMIT;\"", what: { en: "Check Postgres' default isolation and run a serializable transaction.", he: "בודקים את ה-isolation ברירת המחדל של Postgres ומריצים טרנזקציה serializable." } },
    { cmd: "etcdctl endpoint status --cluster -w table", what: { en: "See leader, raft term and index on a CP store — the minority side can't make progress.", he: "רואים leader, raft term ו-index ב-store מסוג CP — הצד של המיעוט לא יכול להתקדם." } }
  ],
  mnemonic: {
    en: "\"When the line is cut: refuse or guess (C or A). When the line is fine: wait or guess (C or L).\" Money waits; likes guess.",
    he: "\"כשהקו נקטע: לסרב או לנחש (C או A). כשהקו תקין: לחכות או לנחש (C או L).\" כסף מחכה; לייקים מנחשים."
  },
  pitfalls: [
    { en: "Saying 'we chose CA' for a distributed system — partitions aren't optional; you only choose behavior during them.", he: "להגיד 'בחרנו CA' למערכת מבוזרת — partitions הם לא אופציונליים; בוחרים רק את ההתנהגות בזמנם." },
    { en: "Assuming Postgres 'is ACID so it's consistent' while reading from async replicas — those reads are eventually consistent.", he: "להניח ש-Postgres 'הוא ACID ולכן consistent' בזמן שקוראים מ-replicas אסינכרוניים — הקריאות האלה eventually consistent." },
    { en: "Using last-write-wins with wall clocks across nodes: clock skew silently discards newer writes.", he: "להשתמש ב-last-write-wins עם שעוני קיר בין nodes: clock skew זורק בשקט כתיבות חדשות יותר." },
    { en: "Picking one consistency level for the whole product instead of per feature — either everything is slow or money is wrong.", he: "לבחור רמת consistency אחת לכל המוצר במקום לפי פיצ'ר — או שהכול איטי או שהכסף לא נכון." }
  ],
  interview: [
    {
      q: { en: "Is DynamoDB CP or AP?", he: "DynamoDB הוא CP או AP?" },
      a: { en: "It's tunable, so the honest answer is 'per operation'. Default reads are eventually consistent (PA/EL). Strongly consistent reads and conditional writes/transactions within a region behave CP — during a partition they may fail rather than return stale data. Global tables by default (MREC mode) replicate asynchronously with last-writer-wins, so cross-region it's AP; the newer MRSC mode gives strongly consistent reads across regions, for higher write latency. Then pick per feature.", he: "הוא ניתן לכוונון, אז התשובה הכנה היא 'לפי פעולה'. קריאות ברירת המחדל eventually consistent (PA/EL). קריאות strongly consistent וכתיבות מותנות/טרנזקציות בתוך region מתנהגות CP — ב-partition הן עלולות להיכשל במקום להחזיר דאטה ישן. Global tables משכפלות כברירת מחדל (מצב MREC) אסינכרונית עם last-writer-wins, אז בין regions זה AP; המצב החדש יותר, MRSC, נותן קריאות strongly consistent בין regions, במחיר של latency גבוה יותר בכתיבה. ואז בוחרים לפי פיצ'ר." }
    },
    {
      q: { en: "A user updates their address and the next page shows the old one. Explain and fix.", he: "משתמש מעדכן כתובת והעמוד הבא מראה את הישנה. הסבר ותקן." },
      a: { en: "A read-your-writes violation: the write went to the primary, the next read hit an async replica that's behind. Fixes: route that user's reads to the primary for a few seconds after a write (session flag/cookie), or pass the commit LSN and have the replica wait until it has replayed it, or read critical profile data from the primary. Don't make all reads go to the primary — that kills the scaling benefit.", he: "הפרה של read-your-writes: הכתיבה הלכה ל-primary, והקריאה הבאה הגיעה ל-replica אסינכרוני שמפגר. תיקונים: לנתב את הקריאות של המשתמש ל-primary לכמה שניות אחרי כתיבה (flag/cookie ב-session), או להעביר את ה-LSN של ה-commit ולגרום ל-replica לחכות עד שהוא עשה לו replay, או לקרוא דאטה קריטי של פרופיל מה-primary. לא מעבירים את כל הקריאות ל-primary — זה הורג את יתרון הסקייל." }
    }
  ],
  quiz: [
    {
      q: { en: "N=3 replicas. Which (W, R) gives strongly consistent quorum reads while tolerating one node down for both reads and writes?", he: "N=3 replicas. איזה (W, R) נותן קריאות quorum עקביות ושורד node אחד למטה גם לקריאה וגם לכתיבה?" },
      options: [
        { en: "W=1, R=1", he: "W=1, R=1" },
        { en: "W=2, R=2", he: "W=2, R=2" },
        { en: "W=3, R=1", he: "W=3, R=1" },
        { en: "W=1, R=2", he: "W=1, R=2" }
      ],
      answer: 1,
      explain: { en: "2+2 > 3 guarantees overlap, and each needs only 2 of 3 nodes. W=3 blocks writes when any node is down.", he: "2+2 > 3 מבטיח חפיפה, וכל אחד צריך רק 2 מתוך 3. W=3 חוסם כתיבות כשכל node נופל." }
    },
    {
      q: { en: "What does the 'ELC' in PACELC describe?", he: "מה מתאר ה-'ELC' ב-PACELC?" },
      options: [
        { en: "Error, Logging, Cost", he: "Error, Logging, Cost" },
        { en: "Else (no partition): trade Latency vs Consistency", he: "אחרת (בלי partition): טרייד-אוף בין Latency ל-Consistency" },
        { en: "Eventual, Linear, Causal consistency", he: "Eventual, Linear, Causal consistency" },
        { en: "Elastic Load Control", he: "Elastic Load Control" }
      ],
      answer: 1,
      explain: { en: "Even with a healthy network, stronger consistency means waiting for more replicas — higher latency.", he: "גם כשהרשת תקינה, consistency חזק יותר אומר לחכות ליותר replicas — latency גבוה יותר." }
    },
    {
      q: { en: "Two on-call doctors each check 'is someone else on call?' and both go off-call. Which anomaly, and which isolation prevents it?", he: "שני רופאים הם on-call. כל אחד בודק 'יש עוד מישהו on-call?', ושניהם יוצאים. איזו אנומליה, ואיזה isolation מונע אותה?" },
      options: [
        { en: "Dirty read; read committed", he: "Dirty read; read committed" },
        { en: "Write skew; serializable", he: "Write skew; serializable" },
        { en: "Lost update; read uncommitted", he: "Lost update; read uncommitted" },
        { en: "Phantom; none can", he: "Phantom; אף אחד לא יכול" }
      ],
      answer: 1,
      explain: { en: "Both read the same snapshot and write different rows — write skew. Snapshot isolation allows it; serializable (or explicit locking) prevents it.", he: "שניהם קוראים את אותו snapshot וכותבים שורות שונות — write skew. Snapshot isolation מאפשר את זה; serializable (או locking מפורש) מונע." }
    },
    {
      q: { en: "Which feature can safely use eventual consistency?", he: "איזה פיצ'ר יכול להשתמש בבטחה ב-eventual consistency?" },
      options: [
        { en: "Wallet balance before a withdrawal", he: "יתרת ארנק לפני משיכה" },
        { en: "Unique username registration", he: "רישום שם משתמש ייחודי" },
        { en: "View counter on a video", he: "מונה צפיות על סרטון" },
        { en: "Distributed lock for a cron job", he: "Lock מבוזר ל-cron job" }
      ],
      answer: 2,
      explain: { en: "A view count that's a few seconds behind harms nobody; the other three break correctness if stale.", he: "מונה צפיות שמפגר בכמה שניות לא מזיק לאף אחד; שלושת האחרים נשברים אם הם ישנים." }
    }
  ],
  related: ["db-cap", "db-transactions", "db-replication", "staff-consensus-consistency", "staff-multi-region-data", "pr-clusters", "pr-db-landscape", "pr-idempotency"]
});

INFRA.lessons.push({
  id: "pr-clusters",
  track: "principal",
  order: 13,
  icon: "🕸️",
  level: 3,
  minutes: 17,
  title: { en: "Clusters: Kinds, Membership, Quorum, Split Brain and Fencing", he: "קלאסטרים: סוגים, חברות, Quorum, Split Brain ו-Fencing" },
  tldr: {
    en: "A cluster is a group of machines pretending to be one: decide who leads (election), who is alive (failure detection), who may write (quorum + fencing), and how data is split and copied (shards + replicas) — and always run an odd number of voters.",
    he: "קלאסטר הוא קבוצת מכונות שמעמידות פנים שהן אחת: מחליטים מי מוביל (election), מי חי (failure detection), למי מותר לכתוב (quorum + fencing), ואיך הדאטה מחולק ומשוכפל (shards + replicas) — ותמיד מריצים מספר אי-זוגי של מצביעים."
  },
  intro: {
    en: `<p>At 03:10 the link between two data centers drops for a minute. The monitoring script in the second one sees that the primary database doesn't answer, and promotes the standby. The primary was fine all along. By morning both have accepted orders, and somebody has to decide by hand which version of each row is right.</p>
<p>The script did what it was told. What was missing was an agreement: who is allowed to decide that a machine is dead, and what stops a "dead" machine from writing.</p>
<p>Every cluster has to answer these questions, whether it's Kafka, etcd or two Postgres servers. After this lesson you'll be able to look at one and say how it detects failure, how many machines it can lose, and what protects it from a night like this.</p>`,
    he: `<p>ב-03:10 הקו בין שני data centers נופל לדקה. סקריפט הניטור בשני רואה שה-database הראשי לא עונה, ומקדם את ה-standby. ה-primary היה תקין כל הזמן. עד הבוקר שניהם קיבלו הזמנות, ומישהו צריך להחליט ידנית איזו גרסה של כל שורה היא הנכונה.</p>
<p>הסקריפט עשה מה שאמרו לו. מה שחסר היה הסכם: למי מותר להחליט שמכונה מתה, ומה עוצר מכונה "מתה" מלכתוב.</p>
<p>כל cluster צריך לענות על השאלות האלה, בין אם זה Kafka, etcd או שני שרתי Postgres. אחרי השיעור תוכל להסתכל על אחד כזה ולהגיד איך הוא מזהה כשל, כמה מכונות הוא יכול לאבד, ומה מגן עליו מלילה כמו זה.</p>`
  },
  analogy: {
    en: "A cluster is a band on tour. Active-passive: the lead singer performs, the understudy waits backstage and jumps in if the singer collapses. Active-active: three singers share the songs. Leader election: the band votes who calls the setlist tonight — majority wins, and with 4 members a 2–2 tie means no setlist, so bands keep an odd number of voters. Heartbeats: everyone glances at each other every few seconds; if the drummer hasn't moved for 10 seconds, he's 'suspected dead'. Split brain: the stage is split by a curtain and both halves elect a lead singer — two shows on one stage. Fencing: the sound engineer cuts the mic of the old lead singer the moment a new one is elected.",
    he: "קלאסטר הוא להקה בסיבוב הופעות. Active-passive: הזמר הראשי מופיע, המחליף מחכה מאחורי הקלעים וקופץ פנימה אם הזמר מתמוטט. Active-active: שלושה זמרים מתחלקים בשירים. Leader election: הלהקה מצביעה מי קובע את רשימת השירים הערב — הרוב מנצח, ועם 4 חברים תיקו של 2–2 אומר שאין רשימה, אז להקות שומרות על מספר אי-זוגי של מצביעים. Heartbeats: כולם מעיפים מבט אחד על השני כל כמה שניות; אם המתופף לא זז 10 שניות, הוא 'חשוד כמת'. Split brain: הבמה מחולקת בווילון ושני החצאים בוחרים זמר ראשי — שתי הופעות על במה אחת. Fencing: איש הסאונד מנתק את המיקרופון של הזמר הקודם ברגע שנבחר חדש."
  },
  sections: [
    {
      h: { en: "What do you mean by \"cluster\"?", he: "למה מתכוונים כשאומרים \"cluster\"?" },
      body: {
        en: `<p>The word covers very different things. A group of API servers behind a load balancer is a cluster, and so is a Kafka installation, and they fail in completely different ways. So first ask what the group is <em>for</em>:</p>
<table>
<tr><th>Kind</th><th>Goal</th><th>How</th><th>Examples</th></tr>
<tr><td><strong>HA, active-passive</strong></td><td>Survive a node failure</td><td>One node serves, a standby takes over (VIP move, DNS flip, promotion)</td><td>Postgres primary + standby with Patroni, Pacemaker/Corosync, RDS Multi-AZ</td></tr>
<tr><td><strong>HA, active-active</strong></td><td>Availability + capacity</td><td>All nodes serve; state is shared or partitioned</td><td>Stateless API pods, Cassandra, Galera (careful), CDN POPs</td></tr>
<tr><td><strong>Load-balanced</strong></td><td>Throughput</td><td>An LB spreads stateless requests</td><td>Nginx/ALB in front of app servers, Node.js cluster/PM2</td></tr>
<tr><td><strong>Compute / HPC / batch</strong></td><td>Run many jobs or one huge parallel job</td><td>A scheduler places work on nodes</td><td>Kubernetes, Slurm, Spark, Ray, GPU training clusters</td></tr>
<tr><td><strong>Storage / data</strong></td><td>Hold more data than one disk, durably</td><td>Sharding + replication</td><td>Ceph, HDFS, Kafka, Elasticsearch, Redis Cluster</td></tr>
<tr><td><strong>Coordination</strong></td><td>Small, strongly consistent metadata</td><td>Consensus (Raft/ZAB/Paxos)</td><td>etcd, ZooKeeper, Consul</td></tr>
</table>
<p>One system can be several of these at once. Kubernetes is a compute cluster that keeps its state in a coordination cluster (etcd). The rows without data are the easy ones: if an API pod dies, another takes the request. The difficulties begin when the machines hold data, because then copies have to agree.</p>
<p>For data clusters, ask one more question: who accepts writes?</p>
<ul>
<li><strong>A single leader</strong> (leader/follower): all writes go to one node, and followers copy its log. It's simple and consistent on the leader, and the hard part is failover. This is Postgres, MySQL, MongoDB replica sets, Kafka partitions and Redis.</li>
<li><strong>Several leaders</strong> (multi-leader): several nodes accept writes, often one per region, and exchange the changes. Conflicts are unavoidable. This is MySQL Group Replication in multi-primary mode, CouchDB, and active-active setups over several regions.</li>
<li><strong>No leader</strong> (leaderless): the client writes to several replicas and a quorum decides (R + W &gt; N). Read repair and anti-entropy fix what drifted. This is Cassandra, ScyllaDB, Riak and the original Dynamo.</li>
</ul>
<p>In all three, the group must know which of its members are alive. That's harder than it sounds.</p>`,
        he: `<p>המילה מכסה דברים שונים מאוד. קבוצה של שרתי API מאחורי load balancer היא cluster, וגם התקנה של Kafka היא cluster, והן נופלות בדרכים שונות לגמרי. לכן שאל קודם <em>בשביל מה</em> הקבוצה קיימת:</p>
<table>
<tr><th>סוג</th><th>מטרה</th><th>איך</th><th>דוגמאות</th></tr>
<tr><td><strong>HA, active-passive</strong></td><td>לשרוד נפילת node</td><td>Node אחד משרת, standby לוקח פיקוד (העברת VIP, החלפת DNS, promotion)</td><td>Postgres primary + standby עם Patroni, Pacemaker/Corosync, RDS Multi-AZ</td></tr>
<tr><td><strong>HA, active-active</strong></td><td>זמינות + קיבולת</td><td>כל ה-nodes משרתים; ה-state משותף או מחולק</td><td>API pods ללא state, Cassandra, Galera (בזהירות), POPs של CDN</td></tr>
<tr><td><strong>Load-balanced</strong></td><td>Throughput</td><td>LB מפזר בקשות stateless</td><td>Nginx/ALB מול שרתי אפליקציה, Node.js cluster/PM2</td></tr>
<tr><td><strong>Compute / HPC / batch</strong></td><td>להריץ הרבה jobs או job מקבילי ענק אחד</td><td>Scheduler ממקם עבודה על nodes</td><td>Kubernetes, Slurm, Spark, Ray, קלאסטרי GPU לאימון</td></tr>
<tr><td><strong>Storage / data</strong></td><td>להחזיק יותר דאטה מדיסק אחד, באופן עמיד</td><td>Sharding + replication</td><td>Ceph, HDFS, Kafka, Elasticsearch, Redis Cluster</td></tr>
<tr><td><strong>Coordination</strong></td><td>מטא-דאטה קטן ועקבי מאוד</td><td>קונצנזוס (Raft/ZAB/Paxos)</td><td>etcd, ZooKeeper, Consul</td></tr>
</table>
<p>מערכת אחת יכולה להיות כמה מאלה ביחד. Kubernetes הוא cluster של compute, ששומר את ה-state שלו ב-cluster של coordination (etcd). השורות בלי דאטה הן הקלות: אם API pod מת, אחר לוקח את הבקשה. הקשיים מתחילים כשהמכונות מחזיקות דאטה, כי אז העותקים צריכים להסכים.</p>
<p>ב-clusters של דאטה שאל עוד שאלה: מי מקבל כתיבות?</p>
<ul>
<li><strong>leader יחיד</strong> (leader/follower): כל הכתיבות הולכות ל-node אחד, וה-followers מעתיקים את ה-log שלו. זה פשוט ועקבי על ה-leader, והחלק הקשה הוא ה-failover. כאלה הם Postgres, MySQL, MongoDB replica sets, partitions של Kafka וגם Redis.</li>
<li><strong>כמה leaders</strong> (multi-leader): כמה nodes מקבלים כתיבות, הרבה פעמים אחד לכל region, ומחליפים ביניהם את השינויים. התנגשויות הן בלתי נמנעות. כאלה הם MySQL Group Replication במצב multi-primary, CouchDB, ומערכות active-active על כמה regions.</li>
<li><strong>בלי leader</strong> (leaderless): ה-client כותב לכמה replicas, ו-quorum מחליט (R + W &gt; N). תהליכי read repair ו-anti-entropy מתקנים את מה שהתרחק. כאלה הם Cassandra, ScyllaDB, Riak ו-Dynamo המקורי.</li>
</ul>
<p>בכל השלושה הקבוצה חייבת לדעת מי מהחברים שלה חי. זה קשה יותר ממה שזה נשמע.</p>`
      }
    },
    {
      h: { en: "Is it dead, or only slow?", he: "הוא מת, או רק איטי?" },
      body: {
        en: `<p>From outside you can't tell. A node that crashed, a node in the middle of a long GC pause and a node whose network was cut all look the same: silence. That was the script's mistake. So every failure detector is a guess, and trades speed against false alarms.</p>
<p>The simplest is <strong>a heartbeat with a timeout</strong>: no heartbeat for 10 s, therefore dead. A short timeout gives a fast failover, and also healthy nodes that are declared dead again and again (flapping). A long one gives slow recovery. Kubernetes chose the patient side, and marks a node NotReady after ~50 s without a sign from its kubelet.</p>
<p>If everybody pings everybody, a big cluster drowns in heartbeats. With <strong>gossip</strong> (the SWIM protocol), each node pings a few random peers every second and passes on what it heard, the way a rumour spreads. The news reaches everyone in O(log N) rounds, even with thousands of nodes. Cassandra, Consul (Serf), memberlist and the Redis Cluster bus work this way.</p>
<p>A fixed timeout also doesn't fit every network. The <strong>phi accrual detector</strong> doesn't answer yes or no. It returns a level of suspicion, φ, calculated from the history of the intervals between heartbeats, so on a jittery network it becomes more patient by itself. Cassandra uses it (<code>phi_convict_threshold: 8</code>), and so does Akka.</p>
<p>The last method changes sides, and puts the responsibility on the node itself. With a <strong>lease</strong>, the node holds a permission for a limited time (say 15 s) in a CP store, and has to renew it. If it can't, it must stop acting as leader <em>before</em> the lease expires.</p>
<blockquote>⚠️ Production tip: a "leader" in a 30-second stop-the-world GC pause can't be distinguished from a dead one. When it wakes up it still believes that it's the leader. That's why timeouts aren't enough, and you need fencing, which comes two sections from now.</blockquote>
<p>Suppose that some nodes suspect the leader is dead. Who is allowed to choose a new one?</p>`,
        he: `<p>מבחוץ אי אפשר לדעת. node שקרס, node באמצע GC pause ארוך ו-node שהרשת שלו נותקה נראים אותו דבר: שתיקה. זאת הייתה הטעות של הסקריפט. לכן כל מנגנון לזיהוי כשל הוא ניחוש, שמחליף בין מהירות לבין אזעקות שווא.</p>
<p>הפשוט ביותר הוא <strong>heartbeat עם timeout</strong>: אין heartbeat במשך 10 שניות, כלומר מת. timeout קצר נותן failover מהיר, וגם nodes בריאים שמוכרזים מתים שוב ושוב (flapping). timeout ארוך נותן התאוששות איטית. Kubernetes בחר בצד הסבלני, ומסמן node כ-NotReady אחרי ~50 שניות בלי סימן חיים מה-kubelet.</p>
<p>אם כולם שולחים ping לכולם, cluster גדול טובע ב-heartbeats. עם <strong>gossip</strong> (פרוטוקול SWIM), כל node שולח בכל שנייה ping לכמה שכנים אקראיים ומעביר הלאה מה ששמע, כמו שמועה. החדשות מגיעות לכולם ב-O(log N) סיבובים, גם עם אלפי nodes. כך עובדים Cassandra, Consul (Serf), memberlist וה-bus של Redis Cluster.</p>
<p>גם timeout קבוע לא מתאים לכל רשת. ה-<strong>phi accrual detector</strong> לא עונה כן או לא. הוא מחזיר רמת חשד, φ, שמחושבת מההיסטוריה של המרווחים בין heartbeats, ולכן ברשת לא יציבה הוא נהיה סבלני יותר מעצמו. Cassandra משתמש בו (<code>phi_convict_threshold: 8</code>), וגם Akka.</p>
<p>השיטה האחרונה עוברת צד, ומטילה את האחריות על ה-node עצמו. עם <strong>lease</strong>, ה-node מחזיק אישור לזמן מוגבל (נניח 15 שניות) ב-store מסוג CP, וצריך לחדש אותו. אם הוא לא מצליח, הוא חייב להפסיק להתנהג כ-leader <em>לפני</em> שה-lease פג.</p>
<blockquote>⚠️ טיפ מפרודקשן: אי אפשר להבחין בין "leader" שנמצא ב-GC pause של 30 שניות (stop-the-world) לבין אחד מת. כשהוא מתעורר הוא עדיין מאמין שהוא ה-leader. לכן timeouts לא מספיקים, וצריך fencing, שיגיע בעוד שני חלקים.</blockquote>
<p>נניח שכמה nodes חושדים שה-leader מת. למי מותר לבחור חדש?</p>`
      }
    },
    {
      h: { en: "Quorum: why the majority decides, and why the number is odd", he: "Quorum: למה הרוב מחליט, ולמה המספר אי-זוגי" },
      body: {
        en: `<p>Only a majority. A <strong>quorum</strong> is ⌊N/2⌋ + 1 members, and any two majorities share at least one. That one votes only once per term (a numbered round of leadership), so two leaders can't both win the same term. This is the core of <strong>Raft</strong>, used by etcd, Consul, CockroachDB and Kafka's KRaft, and of ZAB in ZooKeeper.</p>
<p>In the table, compare each even number with the odd number just before it:</p>
<table>
<tr><th>Voters (N)</th><th>Quorum</th><th>Failures tolerated</th><th>Note</th></tr>
<tr><td>1</td><td>1</td><td>0</td><td>Dev only</td></tr>
<tr><td>2</td><td>2</td><td>0</td><td>Worse than 1: twice the chance of failure, same tolerance</td></tr>
<tr><td>3</td><td>2</td><td>1</td><td>Standard production minimum</td></tr>
<tr><td>4</td><td>3</td><td>1</td><td>No better than 3, slower writes</td></tr>
<tr><td>5</td><td>3</td><td>2</td><td>Survive a failure during maintenance</td></tr>
<tr><td>7</td><td>4</td><td>3</td><td>Rarely worth it — every write waits for 4</td></tr>
</table>
<p>The fourth member raised the quorum from 2 to 3, and bought nothing: you can still lose only one, and every write waits for one more confirmation. Two members are even worse than one, because now either of two machines can stop you. So voters are 3 or 5.</p>
<p>An election in Raft goes like this. Followers wait for a heartbeat, each with its own random timeout (150–300 ms in the Raft paper). The first to run out becomes a candidate, increases the <em>term</em>, votes for itself and asks the others. A node votes once per term, and only for a candidate whose log is at least as up to date as its own. Whoever gets a majority is the leader, and its heartbeats prevent further elections. After that, a write is committed when a majority has it in their log.</p>
<p>Where you put the voters matters as much as how many there are. Three etcd members in 3 AZs survive the loss of an AZ. The same three in 2 AZs (2+1) stop working if the AZ with two of them goes down. With only two data centers, put a tie-breaker (a witness or an arbiter) in a third place.</p>
<blockquote>💡 Real world: Kubernetes control planes run 3 or 5 etcd members, never 2 or 4. MongoDB replica sets can use an arbiter as a cheap tie-breaker, and Redis Sentinel needs a quorum of sentinels (run 3) to agree before a failover.</blockquote>
<p>The majority has a new leader. But the old one may be alive, and nobody has told it.</p>`,
        he: `<p>רק לרוב. <strong>Quorum</strong> הוא ⌊N/2⌋ + 1 חברים, ולכל שני רובים יש לפחות חבר אחד משותף. הוא מצביע רק פעם אחת בכל term (סיבוב ממוספר של הנהגה), ולכן שני leaders לא יכולים לנצח באותו term. זה הלב של <strong>Raft</strong>, שבו משתמשים etcd, Consul, CockroachDB ו-KRaft של Kafka, וגם של ZAB ב-ZooKeeper.</p>
<p>בטבלה, השווה כל מספר זוגי למספר האי-זוגי שממש לפניו:</p>
<table>
<tr><th>מצביעים (N)</th><th>Quorum</th><th>כשלים שנסבלים</th><th>הערה</th></tr>
<tr><td>1</td><td>1</td><td>0</td><td>רק לפיתוח</td></tr>
<tr><td>2</td><td>2</td><td>0</td><td>גרוע מ-1: פי 2 סיכוי לכשל, אותה סבילות</td></tr>
<tr><td>3</td><td>2</td><td>1</td><td>המינימום הסטנדרטי לפרודקשן</td></tr>
<tr><td>4</td><td>3</td><td>1</td><td>לא טוב יותר מ-3, כתיבות איטיות יותר</td></tr>
<tr><td>5</td><td>3</td><td>2</td><td>שורד כשל בזמן תחזוקה</td></tr>
<tr><td>7</td><td>4</td><td>3</td><td>לעתים רחוקות שווה — כל כתיבה מחכה ל-4</td></tr>
</table>
<p>החבר הרביעי העלה את ה-quorum מ-2 ל-3 ולא קנה כלום: עדיין אפשר לאבד רק אחד, וכל כתיבה מחכה לעוד אישור. שני חברים גרועים אפילו מאחד, כי עכשיו כל אחת משתי מכונות יכולה לעצור אותך. לכן יש 3 מצביעים או 5.</p>
<p>בחירות ב-Raft נראות כך. ה-followers מחכים ל-heartbeat, כל אחד עם timeout אקראי משלו (במאמר של Raft זה 150 עד 300 ms). הראשון שהזמן שלו נגמר הופך למועמד, מגדיל את ה-<em>term</em>, מצביע לעצמו ומבקש מהאחרים. node מצביע פעם אחת בכל term, ורק למועמד שה-log שלו מעודכן לפחות כמו שלו. מי שמקבל רוב הוא ה-leader, וה-heartbeats שלו מונעים בחירות נוספות. מכאן והלאה, כתיבה היא committed כשהיא נמצאת ב-log של הרוב.</p>
<p>איפה שמים את המצביעים חשוב לא פחות מכמה יש. שלושה חברי etcd ב-3 AZs שורדים אובדן של AZ. אותם שלושה ב-2 AZs (2+1) מפסיקים לעבוד אם נופל ה-AZ שיש בו שניים. עם שני data centers בלבד, שים שובר שוויון (witness או arbiter) במקום שלישי.</p>
<blockquote>💡 מהשטח: control planes של Kubernetes מריצים 3 או 5 חברי etcd, אף פעם לא 2 או 4. ב-MongoDB replica sets אפשר להשתמש ב-arbiter כשובר שוויון זול, ו-Redis Sentinel צריך quorum של sentinels (הרץ 3) שיסכים לפני failover.</blockquote>
<p>לרוב יש leader חדש. אבל הישן אולי חי, ואף אחד לא סיפר לו.</p>`
      }
    },
    {
      h: { en: "Split brain: two leaders, and how to stop the old one", he: "Split brain: שני leaders, ואיך עוצרים את הישן" },
      body: {
        en: `<p>This is what happened at 03:10. <strong>Split brain</strong> means that two nodes both believe they're the leader and both accept writes. The data goes in two directions, and somebody has to reconcile it by hand, or lose part of it. It starts with a partition and no quorum rule, with a script that promotes a standby while the primary is only slow, or with a paused leader that wakes up.</p>
<p>There are four defences, and good systems combine them:</p>
<ul>
<li><strong>Quorum:</strong> only the side with the majority may elect and serve. This prevents most cases.</li>
<li><strong>STONITH</strong> ("Shoot The Other Node In The Head"): before the promotion, cut the power of the old primary through IPMI or the cloud API. Brutal and effective, and it's how Pacemaker works.</li>
<li><strong>Fencing tokens:</strong> every new leader gets a number that only goes up (a Raft term, a ZooKeeper zxid, an etcd revision). The storage refuses a write with a number lower than the highest it has seen.</li>
<li><strong>Leases with a safety margin:</strong> the leader stops serving a little before the lease expires, to allow for clocks that drift.</li>
</ul>
<p>The fencing token is the one people skip, so let's follow it. Client A gets a lock and falls asleep; watch what happens to its write when it wakes up:</p>
<pre>Lock service grants:   client A token=33 ... A pauses (GC 40s) ... lease expires
                       client B token=34 -&gt; storage.write(x, token=34)   OK, max=34
A wakes up:            storage.write(y, token=33)  -&gt; REJECTED (33 &lt; 34)</pre>
<p>A was sure that it still held the lock, and nothing it could check on its own side would have told it otherwise. What stopped it is the storage, which remembered that it had already seen 34. This is the important point: the protection sits with whoever receives the write, not with whoever sends it.</p>
<blockquote>⚠️ Production tip: a lock based on Redis, even Redlock, gives you a lease and no fencing token by default. That's fine for efficiency ("don't run the cron twice, usually") and unsafe for correctness ("never charge twice"). For correctness use etcd, ZooKeeper or row locks in the database, with fencing.</blockquote>
<p>You now have all the parts. Let's see how real systems put them together.</p>`,
        he: `<p>זה מה שקרה ב-03:10. <strong>Split brain</strong> הוא מצב ששני nodes מאמינים שהם ה-leader, ושניהם מקבלים כתיבות. הדאטה הולך לשני כיוונים, ומישהו צריך ליישב אותו ידנית או לאבד חלק ממנו. זה מתחיל ב-partition בלי כלל של quorum, בסקריפט שמקדם standby כשה-primary רק איטי, או ב-leader שקפא ומתעורר.</p>
<p>יש ארבע הגנות, ומערכות טובות משלבות ביניהן:</p>
<ul>
<li><strong>Quorum:</strong> רק לצד שיש בו רוב מותר לבחור ולשרת. זה מונע את רוב המקרים.</li>
<li><strong>STONITH</strong> (קיצור של "Shoot The Other Node In The Head"): לפני הקידום מנתקים את החשמל של ה-primary הישן דרך IPMI או דרך ה-API של הענן. ברוטלי ויעיל, וכך עובד Pacemaker.</li>
<li><strong>Fencing tokens:</strong> כל leader חדש מקבל מספר שרק עולה (term ב-Raft, zxid ב-ZooKeeper, revision ב-etcd). ה-storage מסרב לכתיבה עם מספר נמוך מהגבוה ביותר שראה.</li>
<li><strong>Leases עם מרווח ביטחון:</strong> ה-leader מפסיק לשרת קצת לפני שה-lease פג, כדי להשאיר מקום לשעונים שזזים.</li>
</ul>
<p>על ה-fencing token אנשים מדלגים, אז בוא נעקוב אחריו. client A מקבל lock ונרדם. ראה מה קורה לכתיבה שלו כשהוא מתעורר:</p>
<pre>Lock service grants:   client A token=33 ... A pauses (GC 40s) ... lease expires
                       client B token=34 -&gt; storage.write(x, token=34)   OK, max=34
A wakes up:            storage.write(y, token=33)  -&gt; REJECTED (33 &lt; 34)</pre>
<p>A היה בטוח שה-lock עדיין אצלו, ושום בדיקה בצד שלו לא הייתה מגלה לו אחרת. מי שעצר אותו הוא ה-storage, שזכר שכבר ראה את 34. זאת הנקודה החשובה: ההגנה נמצאת אצל מי שמקבל את הכתיבה, לא אצל מי ששולח אותה.</p>
<blockquote>⚠️ טיפ מפרודקשן: lock שמבוסס על Redis, אפילו Redlock, נותן lease ובלי fencing token כברירת מחדל. זה בסדר בשביל יעילות ("בדרך כלל לא להריץ את ה-cron פעמיים") ולא בטוח בשביל נכונות ("לעולם לא לחייב פעמיים"). בשביל נכונות השתמש ב-etcd, ב-ZooKeeper או ב-row locks ב-database, עם fencing.</blockquote>
<p>עכשיו כל החלקים אצלך. בוא נראה איך מערכות אמיתיות מחברות אותם.</p>`
      }
    },
    {
      h: { en: "Six real clusters, and the same questions", he: "שישה clusters אמיתיים, ואותן שאלות" },
      body: {
        en: `<p>A data cluster splits the data (shards) and copies each part (replicas). For any system you meet, ask how it splits, how it copies, who decides about a failover, and what will surprise you. Here are the answers for six of them; the last column is worth reading twice:</p>
<table>
<tr><th>System</th><th>Split unit</th><th>Replication</th><th>Who decides</th><th>Gotcha</th></tr>
<tr><td>Redis Cluster</td><td>16,384 hash slots: <code>CRC16(key) mod 16384</code></td><td>Async primary → replica per slot range</td><td>Gossip bus + majority of primaries vote failover</td><td>Multi-key ops need <code>{hash tags}</code>; acked writes can be lost on failover</td></tr>
<tr><td>Kafka</td><td>Topic partitions</td><td>Leader + followers; ISR (in-sync replicas)</td><td>Controller (KRaft quorum)</td><td><code>acks=all</code> + <code>min.insync.replicas=2</code> with RF=3, or you can lose data</td></tr>
<tr><td>Elasticsearch</td><td>Primary shards (fixed at index creation)</td><td>Replica shards on other nodes</td><td>Elected master (3 master-eligible nodes)</td><td>Too many small shards kill the heap; aim ~10–50 GB/shard</td></tr>
<tr><td>Cassandra</td><td>Token ranges on a hash ring (vnodes)</td><td>RF per keyspace, per DC</td><td>Leaderless, gossip</td><td>Wide partitions &gt; 100 MB hurt; run repairs</td></tr>
<tr><td>Kubernetes</td><td>Nodes run pods</td><td>ReplicaSets for workloads; etcd for state</td><td>etcd Raft, controllers with leader-election leases</td><td>etcd needs fast disks (fsync latency &lt; 10 ms)</td></tr>
<tr><td>Node.js cluster / PM2</td><td>Processes on one machine</td><td>None — stateless workers</td><td>Primary process forks one worker per core</td><td>In-memory sessions/caches aren't shared between workers</td></tr>
</table>
<p>Two patterns repeat. Where replication is asynchronous, as in Redis Cluster, a write that was confirmed can be lost in a failover. And where you can choose, as in Kafka, safety is a combination of settings: <code>acks=all</code> alone isn't enough without <code>min.insync.replicas=2</code>.</p>
<p>The last row is the smallest cluster there is, one machine with one process per core. Look at who restarts a process that died:</p>
<pre># Node.js: use all 8 cores on one box (a "cluster" in miniature)
const cluster = require('node:cluster'); const os = require('node:os');
if (cluster.isPrimary) { os.cpus().forEach(() =&gt; cluster.fork());
  cluster.on('exit', () =&gt; cluster.fork()); }        // self-healing
else { require('./server'); }                       // all workers share port 3000
# or simply:  pm2 start server.js -i max</pre>
<p>The primary process forks a worker for each core, they all share the port, and when one exits another is forked. It's a cluster with failure detection and recovery, and no shared memory. A session kept in one worker doesn't exist in the others, just as with separate servers.</p>
<p>Now you can repair the night we started with. The standby must not decide alone. A manager such as Patroni keeps the leader's key in etcd with a lease. A primary that can't renew it steps down by itself, and the standby is promoted only once it holds the key. The third voter lives in a third location, so a cut between the two data centers leaves one clear majority.</p>
<p>What to remember: an odd number of voters, the majority decides, and the old leader has to be stopped by somebody else. For how the agreement itself works, read <a href="#/lesson/staff-consensus-consistency">consensus and consistency models</a>. For what you give up during a partition, read <a href="#/lesson/pr-cap-pacelc">CAP and PACELC</a>.</p>`,
        he: `<p>cluster של דאטה מחלק את הדאטה (shards) ומעתיק כל חלק (replicas). על כל מערכת שתפגוש שאל איך היא מחלקת, איך היא מעתיקה, מי מחליט על failover, ומה יפתיע אותך. הנה התשובות לשש מהן, ואת העמודה האחרונה כדאי לקרוא פעמיים:</p>
<table>
<tr><th>מערכת</th><th>יחידת חלוקה</th><th>שכפול</th><th>מי מחליט</th><th>מלכודת</th></tr>
<tr><td>Redis Cluster</td><td>16,384 hash slots: <code>CRC16(key) mod 16384</code></td><td>אסינכרוני primary ← replica לכל טווח slots</td><td>Gossip bus + רוב ה-primaries מצביעים על failover</td><td>פעולות על כמה keys צריכות <code>{hash tags}</code>; כתיבות שאושרו עלולות ללכת לאיבוד ב-failover</td></tr>
<tr><td>Kafka</td><td>Partitions של topic</td><td>Leader + followers; ISR (in-sync replicas)</td><td>Controller (quorum של KRaft)</td><td><code>acks=all</code> + <code>min.insync.replicas=2</code> עם RF=3, אחרת אפשר לאבד דאטה</td></tr>
<tr><td>Elasticsearch</td><td>Primary shards (קבוע ביצירת האינדקס)</td><td>Replica shards על nodes אחרים</td><td>Master נבחר (3 nodes שמתאימים ל-master)</td><td>יותר מדי shards קטנים הורגים את ה-heap; מכוונים ל-~10–50 GB ל-shard</td></tr>
<tr><td>Cassandra</td><td>טווחי tokens על hash ring (vnodes)</td><td>RF לכל keyspace, לכל DC</td><td>Leaderless, gossip</td><td>Partitions רחבים מעל 100 MB כואבים; מריצים repairs</td></tr>
<tr><td>Kubernetes</td><td>Nodes מריצים pods</td><td>ReplicaSets ל-workloads; etcd ל-state</td><td>Raft של etcd, controllers עם leases של leader election</td><td>etcd צריך דיסקים מהירים (latency של fsync מתחת ל-10 ms)</td></tr>
<tr><td>Node.js cluster / PM2</td><td>Processes על מכונה אחת</td><td>אין — workers ללא state</td><td>ה-process הראשי מפצל worker לכל core</td><td>Sessions/caches בזיכרון לא משותפים בין workers</td></tr>
</table>
<p>שני דפוסים חוזרים. כשה-replication אסינכרוני, כמו ב-Redis Cluster, כתיבה שאושרה יכולה ללכת לאיבוד ב-failover. וכשאפשר לבחור, כמו ב-Kafka, הבטיחות היא שילוב של הגדרות: <code>acks=all</code> לבד לא מספיק בלי <code>min.insync.replicas=2</code>.</p>
<p>השורה האחרונה היא ה-cluster הקטן ביותר שיש, מכונה אחת עם process לכל core. הסתכל מי מרים מחדש process שמת:</p>
<pre># Node.js: use all 8 cores on one box (a "cluster" in miniature)
const cluster = require('node:cluster'); const os = require('node:os');
if (cluster.isPrimary) { os.cpus().forEach(() =&gt; cluster.fork());
  cluster.on('exit', () =&gt; cluster.fork()); }        // self-healing
else { require('./server'); }                       // all workers share port 3000
# or simply:  pm2 start server.js -i max</pre>
<p>ה-process הראשי יוצר worker לכל core, כולם חולקים את ה-port, וכשאחד יוצא נוצר אחר במקומו. זה cluster עם זיהוי כשל והתאוששות, ובלי זיכרון משותף. session שנשמר ב-worker אחד לא קיים באחרים, בדיוק כמו בשרתים נפרדים.</p>
<p>עכשיו אפשר לתקן את הלילה שהתחלנו ממנו. ל-standby אסור להחליט לבד. מנהל כמו Patroni שומר את ה-key של ה-leader ב-etcd עם lease. primary שלא מצליח לחדש אותו יורד מעצמו, וה-standby מקודם רק כשה-key אצלו. המצביע השלישי נמצא במקום שלישי, ולכן ניתוק בין שני ה-data centers משאיר רוב ברור אחד.</p>
<p>מה לזכור: מספר אי-זוגי של מצביעים, הרוב מחליט, ואת ה-leader הישן צריך לעצור מישהו אחר. כדי להבין איך ההסכמה עצמה עובדת, קרא על <a href="#/lesson/staff-consensus-consistency">מודלי עקביות ו-consensus</a>. כדי להבין על מה מוותרים בזמן partition, קרא <a href="#/lesson/pr-cap-pacelc">על CAP ו-PACELC</a>.</p>`
      }
    }
  ],
  diagram: `   AZ-a              AZ-b              AZ-c
 [etcd-1 L] <────> [etcd-2 F] <────> [etcd-3 F]      quorum = 2 of 3, survives 1 AZ loss
     │ term=7, heartbeats every 100ms
     ▼
 partition isolates etcd-1:
 [etcd-1 (old L, minority)]   ╳   [etcd-2 L term=8] <─> [etcd-3 F]
   writes rejected (no quorum)      majority elects new leader
 storage accepts only fencing token >= 8  ->  old leader's late writes refused`,
  handsOn: [
    { cmd: "etcdctl --endpoints=$EPS endpoint status -w table && etcdctl --endpoints=$EPS member list -w table", what: { en: "See which member is leader, the raft term, and DB size per member.", he: "רואים מי ה-leader, ה-raft term וגודל ה-DB לכל member." } },
    { cmd: "redis-cli -c -p 7000 cluster info && redis-cli -p 7000 cluster keyslot user:{42}:cart", what: { en: "Check Redis Cluster health and which hash slot a key lands in (hash tags keep related keys together).", he: "בודקים בריאות Redis Cluster ולאיזה hash slot key נוחת (hash tags שומרים keys קשורים יחד)." } },
    { cmd: "kafka-topics.sh --bootstrap-server localhost:9092 --describe --under-replicated-partitions", what: { en: "Find Kafka partitions whose followers fell out of the ISR — your durability is degraded there.", he: "מוצאים partitions ב-Kafka שה-followers שלהם נפלו מה-ISR — שם העמידות שלך נפגעה." } },
    { cmd: "curl -s localhost:9200/_cluster/health?pretty && curl -s 'localhost:9200/_cat/shards?v&s=store:desc' | head", what: { en: "Elasticsearch cluster status (green/yellow/red) and the biggest shards.", he: "סטטוס קלאסטר Elasticsearch (green/yellow/red) וה-shards הכי גדולים." } },
    { cmd: "nodetool status && nodetool describecluster", what: { en: "Cassandra ring view: UN = Up/Normal, ownership per node, schema agreement.", he: "תמונת ה-ring של Cassandra: UN = Up/Normal, בעלות לכל node, הסכמה על ה-schema." } }
  ],
  mnemonic: {
    en: "\"Odd voters, majority rules, fence the old king.\" 3 survive 1, 5 survive 2 — and a paused leader is a zombie until a fencing token proves otherwise.",
    he: "\"מצביעים אי-זוגיים, הרוב קובע, מגדרים את המלך הישן.\" 3 שורדים 1, 5 שורדים 2 — ו-leader מושהה הוא זומבי עד ש-fencing token מוכיח אחרת."
  },
  pitfalls: [
    { en: "Running 2 or 4 consensus members — you pay for extra nodes and get no extra fault tolerance (and 2 is worse than 1).", he: "להריץ 2 או 4 חברי קונצנזוס — משלמים על nodes נוספים ולא מקבלים סבילות נוספת (ו-2 גרוע מ-1)." },
    { en: "Automatic failover based only on a timeout, with no fencing — a slow primary plus a promoted standby equals split brain and divergent writes.", he: "Failover אוטומטי שמבוסס רק על timeout, בלי fencing — primary איטי ועוד standby שקודם שווה split brain וכתיבות שמתפצלות." },
    { en: "Placing all 3 quorum members in two AZs (2+1) — losing the wrong AZ loses quorum.", he: "למקם את 3 חברי ה-quorum בשני AZs (2+1) — נפילה של ה-AZ הלא נכון מאבדת quorum." },
    { en: "Treating Node.js cluster workers as sharing memory: rate-limit counters or sessions kept in-process are per worker, not per server.", he: "להתייחס ל-workers של Node.js cluster כאילו הם חולקים זיכרון: מוני rate-limit או sessions בתוך ה-process הם לכל worker, לא לכל שרת." }
  ],
  interview: [
    {
      q: { en: "Why do consensus clusters use an odd number of nodes?", he: "למה קלאסטרי קונצנזוס משתמשים במספר אי-זוגי של nodes?" },
      a: { en: "Quorum is a strict majority (N/2 + 1). Going from 3 to 4 raises the quorum from 2 to 3, so you still tolerate only 1 failure while adding a node that can fail and making every write wait for one more ack. Odd sizes maximize fault tolerance per node. An odd number also avoids a symmetric split (2–2) in which neither side has a majority.", he: "Quorum הוא רוב מוחלט (N/2 + 1). מעבר מ-3 ל-4 מעלה את ה-quorum מ-2 ל-3, כך שעדיין סובלים רק כשל אחד, ומוסיפים node שיכול ליפול וגורמים לכל כתיבה לחכות לעוד אישור. גדלים אי-זוגיים ממקסמים סבילות לכל node. מספר אי-זוגי גם מונע פיצול סימטרי (2–2) שבו לאף צד אין רוב." }
    },
    {
      q: { en: "How do you prevent split brain in a Postgres primary/standby setup?", he: "איך מונעים split brain בהקמה של Postgres primary/standby?" },
      a: { en: "Never let failover be decided by the two DB nodes alone. Use a manager like Patroni that holds the leader key in a consensus store (etcd/Consul) with a TTL lease: the primary must keep renewing it, and if it can't (it's partitioned from the majority) it demotes itself to read-only. The standby is promoted only after acquiring the key. Add fencing — the old primary is stopped or its VIP/endpoint removed (STONITH or the cloud API), and clients connect via a service endpoint that follows the leader key. Use synchronous replication for zero data loss if the latency is acceptable.", he: "לא נותנים לשני ה-nodes של ה-DB להחליט על failover לבד. משתמשים במנהל כמו Patroni שמחזיק את ה-leader key ב-store של קונצנזוס (etcd/Consul) עם lease ו-TTL: ה-primary חייב לחדש אותו כל הזמן, ואם הוא לא מצליח (הוא מנותק מהרוב) הוא מוריד את עצמו ל-read-only. ה-standby מקודם רק אחרי שהשיג את ה-key. מוסיפים fencing — ה-primary הישן נעצר או שה-VIP/endpoint שלו מוסר (STONITH או API של הענן), וה-clients מתחברים דרך service endpoint שעוקב אחרי ה-leader key. שכפול סינכרוני לאפס איבוד דאטה, אם ה-latency מקובל." }
    }
  ],
  quiz: [
    {
      q: { en: "A 5-member etcd cluster. How many members can fail while it still accepts writes?", he: "קלאסטר etcd עם 5 חברים. כמה חברים יכולים ליפול והוא עדיין מקבל כתיבות?" },
      options: [
        { en: "1", he: "1" },
        { en: "2", he: "2" },
        { en: "3", he: "3" },
        { en: "4", he: "4" }
      ],
      answer: 1,
      explain: { en: "Quorum is 3 of 5, so 2 can be down.", he: "ה-quorum הוא 3 מתוך 5, אז 2 יכולים להיות למטה." }
    },
    {
      q: { en: "An old leader wakes from a 40 s GC pause and tries to write. What reliably stops it?", he: "Leader ישן מתעורר מ-GC pause של 40 שניות ומנסה לכתוב. מה עוצר אותו באמינות?" },
      options: [
        { en: "A longer heartbeat timeout", he: "Heartbeat timeout ארוך יותר" },
        { en: "A fencing token checked by the storage layer", he: "Fencing token שנבדק בשכבת האחסון" },
        { en: "Retrying the write", he: "Retry לכתיבה" },
        { en: "Adding a fourth node", he: "הוספת node רביעי" }
      ],
      answer: 1,
      explain: { en: "The storage rejects writes whose token is lower than the newest it has seen, regardless of what the zombie leader believes.", he: "האחסון דוחה כתיבות עם token נמוך מהחדש ביותר שראה, לא משנה מה ה-leader הזומבי חושב." }
    },
    {
      q: { en: "Which replication topology does Cassandra use?", he: "באיזו טופולוגיית שכפול Cassandra משתמש?" },
      options: [
        { en: "Single-leader", he: "Single-leader" },
        { en: "Multi-leader per region", he: "Multi-leader לכל region" },
        { en: "Leaderless with quorums", he: "Leaderless עם quorums" },
        { en: "Primary with synchronous standby", he: "Primary עם standby סינכרוני" }
      ],
      answer: 2,
      explain: { en: "Any replica accepts the write; consistency comes from R/W quorums, read repair and anti-entropy repair.", he: "כל replica מקבל את הכתיבה; ה-consistency מגיע מ-quorums של R/W, read repair ו-anti-entropy repair." }
    },
    {
      q: { en: "Why does Redis Cluster need {hash tags} for MULTI or MGET on several keys?", he: "למה Redis Cluster צריך {hash tags} ל-MULTI או MGET על כמה keys?" },
      options: [
        { en: "Hash tags encrypt the keys", he: "Hash tags מצפינים את ה-keys" },
        { en: "Multi-key operations must hit one hash slot; tags force related keys into the same slot", he: "פעולות על כמה keys חייבות לפגוע ב-hash slot אחד; tags מכריחים keys קשורים לאותו slot" },
        { en: "They increase the TTL", he: "הם מאריכים את ה-TTL" },
        { en: "They enable synchronous replication", he: "הם מפעילים שכפול סינכרוני" }
      ],
      answer: 1,
      explain: { en: "Only the part inside {} is hashed, so user:{42}:cart and user:{42}:profile share a slot and node.", he: "רק החלק בתוך {} עובר hash, כך ש-user:{42}:cart ו-user:{42}:profile חולקים slot ו-node." }
    }
  ],
  related: ["staff-consensus-consistency", "db-replication", "rel-ha", "staff-kafka-deep", "redis-deep", "k8s-architecture", "pr-cap-pacelc", "pr-scaling-kinds", "pr-singletons"]
});

INFRA.glossary.push(
  { term: "LSM tree", track: "principal", def: { en: "Write-optimized storage: writes go to an in-memory memtable and are flushed as immutable sorted files merged by compaction (Cassandra, RocksDB).", he: "אחסון מותאם לכתיבה: כתיבות נכנסות ל-memtable בזיכרון ונשפכות לקבצים ממוינים immutable שמתמזגים ב-compaction (Cassandra, RocksDB)." }, lesson: "pr-db-landscape" },
  { term: "Columnar storage", track: "principal", def: { en: "Each column is stored and compressed separately, so analytics read only the columns they need (ClickHouse, BigQuery, Parquet).", he: "כל עמודה נשמרת ונדחסת בנפרד, כך שאנליטיקה קוראת רק את העמודות שהיא צריכה (ClickHouse, BigQuery, Parquet)." }, lesson: "pr-db-landscape" },
  { term: "Polyglot persistence", track: "principal", def: { en: "Using different databases for different jobs, with one source of truth feeding derived stores (search, cache, warehouse) via CDC.", he: "שימוש ב-databases שונים לעבודות שונות, עם מקור אמת אחד שמזין stores נגזרים (חיפוש, cache, warehouse) דרך CDC." }, lesson: "pr-db-landscape" },
  { term: "Scale cube (AKF)", track: "principal", def: { en: "Three axes of scaling: X = clone identical copies, Y = split by function, Z = partition the data.", he: "שלושה צירי סקיילינג: X = שכפול עותקים זהים, Y = פיצול לפי פונקציה, Z = חלוקת הדאטה." }, lesson: "pr-scaling-kinds" },
  { term: "Amdahl's law", track: "principal", def: { en: "Max speedup from parallelism is limited by the serial fraction: 1 / serial share (10% serial → at most 10×).", he: "ה-speedup המקסימלי ממקביליות מוגבל ע\"י החלק הסדרתי: 1 / החלק הסדרתי (10% סדרתי ← לכל היותר פי 10)." }, lesson: "pr-scaling-kinds" },
  { term: "PACELC", track: "principal", def: { en: "If Partition: Availability vs Consistency; Else: Latency vs Consistency — CAP extended to normal operation.", he: "אם יש Partition: Availability מול Consistency; אחרת: Latency מול Consistency — הרחבה של CAP לפעולה רגילה." }, lesson: "pr-cap-pacelc" },
  { term: "Read-your-writes", track: "principal", def: { en: "Session guarantee that a user always sees their own updates, even when reads go to lagging replicas.", he: "הבטחת session שמשתמש תמיד רואה את העדכונים של עצמו, גם כשקריאות הולכות ל-replicas שמפגרים." }, lesson: "pr-cap-pacelc" },
  { term: "Write skew", track: "principal", def: { en: "Anomaly where two transactions read the same data and write different rows, together breaking an invariant; prevented by serializable isolation.", he: "אנומליה שבה שתי טרנזקציות קוראות את אותו דאטה וכותבות שורות שונות, ויחד שוברות invariant; serializable isolation מונע אותה." }, lesson: "pr-cap-pacelc" },
  { term: "Fencing token", track: "principal", def: { en: "A monotonically increasing number given to each new leader/lock holder; storage rejects writes with an older token, stopping zombie leaders.", he: "מספר שעולה מונוטונית שניתן לכל leader/מחזיק lock חדש; האחסון דוחה כתיבות עם token ישן יותר, וכך עוצר leaders זומביים." }, lesson: "pr-clusters" },
  { term: "Gossip protocol", track: "principal", def: { en: "Nodes periodically exchange membership/state with random peers so information spreads epidemically in O(log N) rounds (Cassandra, Consul).", he: "Nodes מחליפים מדי פעם מידע על חברות/state עם peers אקראיים, כך שהמידע מתפשט כמו מגפה ב-O(log N) סבבים (Cassandra, Consul)." }, lesson: "pr-clusters" }
);
