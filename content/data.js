window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// =====================================================================
// Track: data — databases, indexes, transactions, replication, sharding,
// CAP, backups, operations
// =====================================================================

INFRA.lessons.push({
  id: "db-sql-vs-nosql",
  track: "data",
  order: 1,
  icon: "🗄️",
  level: 1,
  minutes: 12,
  title: { en: "SQL vs NoSQL: Picking the Right Database", he: "SQL מול NoSQL: איך בוחרים database" },
  tldr: {
    en: "Start with Postgres unless your access pattern screams otherwise; every other database is a specialist that trades flexibility for one superpower.",
    he: "מתחילים עם Postgres, אלא אם ה-access pattern שלך צועק אחרת. כל database אחר הוא מומחה שמוותר על גמישות בשביל כוח-על אחד."
  },
  intro: {
    en: `<p>A new project, a blank page, and a design meeting. One developer wants MongoDB, because the data is JSON anyway. Another has read that you need Cassandra to scale. Somebody mentions Redis, somebody mentions a graph database, and an hour later the page has four logos on it and no decision.</p>
<p>The logos aren't really the question. Each of these databases is very good at one way of asking for data, so the question is how you're going to ask. In this lesson we'll see what each family is good at and what it gives up, and end with four questions that would have made that meeting shorter.</p>`,
    he: `<p>פרויקט חדש, דף ריק, וישיבת תכנון. מפתח אחד רוצה MongoDB, כי ה-data ממילא JSON. אחר קרא שצריך Cassandra כדי לעשות scale. מישהו מזכיר Redis, מישהו מזכיר graph database, ואחרי שעה יש על הדף ארבעה לוגואים ואין החלטה.</p>
<p>הלוגואים הם לא באמת השאלה. כל אחד מה-databases האלה טוב מאוד בדרך אחת לבקש data, ולכן השאלה היא איך אתה הולך לבקש. בשיעור הזה נראה במה כל משפחה טובה ועל מה היא מוותרת, ונסיים בארבע שאלות שהיו מקצרות את הישיבה הזו.</p>`
  },
  analogy: {
    en: "A relational DB is a Swiss Army knife: it does everything well enough. Redis is a scalpel, Cassandra is a conveyor belt, Neo4j is a spiderweb, Elasticsearch is a librarian with a photographic memory. You don't perform surgery with a Swiss Army knife — but you also don't open a can of beans with a scalpel.",
    he: "DB רלציוני הוא אולר שוויצרי: עושה הכול טוב מספיק. Redis הוא אזמל מנתחים, Cassandra היא מסוע במפעל, Neo4j היא קורי עכביש, ו-Elasticsearch היא ספרנית עם זיכרון צילומי. לא עושים ניתוח עם אולר — אבל גם לא פותחים קופסת שימורים עם אזמל."
  },
  sections: [
    {
      h: { en: "Start here: the relational database", he: "מתחילים כאן: ה-database הרלציוני" },
      body: {
        en: `<p><strong>PostgreSQL</strong> and <strong>MySQL</strong> keep data in tables with a fixed schema. They enforce relationships with foreign keys, and they give you <strong>ACID transactions</strong>, so a group of changes happens completely or not at all.</p>
<p>The feature that wins in the long run is SQL itself. With <code>JOIN</code>, <code>GROUP BY</code> and ad-hoc filters, you can ask a question that nobody thought of when the tables were designed. In a new product, those questions arrive every week.</p>
<p>Modern Postgres also covers much of the specialists' ground. It stores JSON (<code>jsonb</code> with GIN indexes), so our first developer can have documents too. It does full-text search, geospatial data (PostGIS) and even vectors (pgvector). One well-tuned server handles tens of thousands of transactions per second and several TB, which is more than most startups will ever need.</p>
<blockquote>💡 Real world: "We need NoSQL to scale" is said far more often than it's true. Many unicorns ran for years on a single primary Postgres with read replicas. Choose NoSQL for a specific access pattern, not for the mood.</blockquote>
<p>So when is a specialist worth it? When you know exactly how you'll ask, and you ask it a lot.</p>`,
        he: `<p><strong>PostgreSQL</strong> ו-<strong>MySQL</strong> שומרים data בטבלאות עם schema קבוע. הם אוכפים קשרים עם foreign keys, ונותנים <strong>ACID transactions</strong>, כך שקבוצת שינויים קורית במלואה או לא קורית בכלל.</p>
<p>מה שמנצח לאורך זמן הוא SQL עצמו. עם <code>JOIN</code>, <code>GROUP BY</code> ופילטרים אד-הוק אפשר לשאול שאלה שאף אחד לא חשב עליה כשתכננו את הטבלאות. במוצר חדש, שאלות כאלה מגיעות כל שבוע.</p>
<p>Postgres מודרני מכסה גם הרבה מהשטח של המומחים. הוא שומר JSON (<code>jsonb</code> עם GIN index), כך שגם המפתח הראשון שלנו יכול לקבל מסמכים. הוא עושה full-text search, גיאוגרפיה (PostGIS) ואפילו וקטורים (pgvector). שרת אחד מכוונן היטב מחזיק עשרות אלפי טרנזקציות בשנייה וכמה TB, יותר ממה שרוב הסטארטאפים יצטרכו אי פעם.</p>
<blockquote>💡 מהשטח: "אנחנו צריכים NoSQL כדי לעשות scale" נאמר הרבה יותר פעמים ממה שזה נכון. הרבה יוניקורנים רצו שנים על primary אחד של Postgres עם read replicas. בוחרים NoSQL בגלל access pattern ספציפי, לא בגלל vibe.</blockquote>
<p>אז מתי שווה לקחת מומחה? כשאתה יודע בדיוק איך תשאל, ושואל את זה הרבה.</p>`
      }
    },
    {
      h: { en: "\"I always ask for the whole thing, by its key\"", he: "\"אני תמיד מבקש את כל הדבר, לפי ה-key שלו\"" },
      body: {
        en: `<p>Some data is always read in one piece. An order with its lines is a good example: you open it, you see all of it. <strong>Document stores</strong> (MongoDB, Couchbase) keep such a thing as one JSON-like document. The schema is flexible, and that's a feature on day 1. On day 500, when you have 7 different shapes of "user", it's a debt.</p>
<p><strong>Key-value stores</strong> go further and do only one thing: <code>GET key</code> and <code>PUT key value</code>, extremely fast. Two of them are worth knowing well.</p>
<p><strong>Redis</strong> lives in memory. It answers in less than a millisecond, does roughly 100k+ operations a second per core, and adds useful structures: lists, sets, streams, TTLs and sorted sets, which are perfect for leaderboards. People use it for caching, sessions, rate limiting and locks.</p>
<p><strong>DynamoDB</strong> is managed and durable, and stays at single-digit milliseconds at any scale. The condition is that you design around your access patterns up front, with a partition key and a sort key. A question you didn't plan for becomes a scan of the whole table, and you pay for it.</p>
<blockquote>⚠️ Production tip: Redis isn't a primary database by default. With the default persistence settings, a crash can lose the last second(s) of writes. Treat it as a cache unless you've deliberately configured AOF and replication.</blockquote>
<p>What if your question isn't "by key" at all, but about connections, or time, or words?</p>`,
        he: `<p>יש data שתמיד קוראים בחתיכה אחת. הזמנה עם כל השורות שלה היא דוגמה טובה: פותחים אותה ורואים את כולה. <strong>Document stores</strong> (MongoDB, Couchbase) שומרים דבר כזה כמסמך אחד בסגנון JSON. ה-schema גמיש, וזה פיצ'ר ביום 1. ביום 500, כשיש לך 7 צורות שונות של "user", זה חוב.</p>
<p><strong>Key-value stores</strong> הולכים רחוק יותר ועושים רק דבר אחד: <code>GET key</code> ו-<code>PUT key value</code>, מהר מאוד. שניים מהם כדאי להכיר היטב.</p>
<p><strong>Redis</strong> יושב בזיכרון. הוא עונה בפחות ממילישנייה, עושה בערך 100k+ פעולות בשנייה לכל ליבה, ומוסיף מבני נתונים שימושיים: lists, sets, streams, TTL ו-sorted sets, שמתאימים בול לטבלאות ניקוד. משתמשים בו ל-cache, ל-sessions, ל-rate limiting ול-locks.</p>
<p><strong>DynamoDB</strong> הוא מנוהל ועמיד, ונשאר במילישניות בודדות בכל scale. התנאי הוא שמתכננים מראש סביב ה-access patterns, עם partition key ו-sort key. שאלה שלא תכננת הופכת ל-scan של כל הטבלה, ואתה משלם עליו.</p>
<blockquote>⚠️ טיפ לפרודקשן: Redis הוא לא database ראשי כברירת מחדל. עם הגדרות ה-persistence הדיפולטיות, קריסה יכולה לאבד את השנייה-שתיים האחרונות של כתיבות. התייחס אליו כ-cache, אלא אם הגדרת בכוונה AOF ו-replication.</blockquote>
<p>ומה אם השאלה שלך בכלל לא "לפי key", אלא על קשרים, על זמן או על מילים?</p>`
      }
    },
    {
      h: { en: "Four more ways to ask", he: "עוד ארבע דרכים לשאול" },
      body: {
        en: `<p><strong>"Just write it down, quickly, everywhere."</strong> That's the <strong>wide-column</strong> family: Cassandra, ScyllaDB, HBase and Bigtable. Cassandra and ScyllaDB have no master, and the family is built for <em>massive write throughput</em> over many nodes and data centers: IoT events, message inboxes, activity feeds. In return you give up joins and most ad-hoc queries, and you model one table for each query.</p>
<p><strong>"Who is connected to whom?"</strong> A <strong>graph</strong> database (Neo4j, Neptune) stores the relationships themselves. "Friends of friends who like jazz" takes several self-joins in SQL, and one short pattern in Cypher: <code>MATCH (me)-[:FRIEND*2]-&gt;(f)-[:LIKES]-&gt;(:Genre {name:'jazz'})</code>. Think of fraud rings, recommendations and permissions.</p>
<p><strong>"What happened between two and three o'clock?"</strong> A <strong>time-series</strong> database (InfluxDB, Prometheus TSDB, TimescaleDB) holds data that is mostly appended and always has a timestamp. It compresses heavily, reduces the resolution of old data (downsampling), and deletes it by a retention policy. Metrics and sensors live here.</p>
<p><strong>"Find me something like this."</strong> A <strong>search</strong> engine (Elasticsearch, OpenSearch) builds an inverted index for full-text search, fuzzy matching, relevance scoring and log analytics. Treat it as a <em>secondary</em> index, fed from your source of truth. It shouldn't hold your only copy of the data.</p>
<p>That's seven families. Let's put them next to each other.</p>`,
        he: `<p><strong>"רק תרשום את זה, מהר, ובכל מקום."</strong> זו משפחת ה-<strong>wide-column</strong>: Cassandra, ScyllaDB, HBase ו-Bigtable. ל-Cassandra ול-ScyllaDB אין master, והמשפחה כולה בנויה ל-<em>write throughput עצום</em> על פני הרבה nodes ו-data centers: אירועי IoT, תיבות הודעות, activity feeds. בתמורה מוותרים על joins ועל רוב השאילתות אד-הוק, וממדלים טבלה אחת לכל query.</p>
<p><strong>"מי מחובר למי?"</strong> מסד <strong>graph</strong> (Neo4j, Neptune) שומר את הקשרים עצמם. "חברים של חברים שאוהבים ג'אז" דורש כמה self-joins ב-SQL, ותבנית אחת קצרה ב-Cypher, שהיא traversal על הגרף: <code>MATCH (me)-[:FRIEND*2]-&gt;(f)-[:LIKES]-&gt;(:Genre {name:'jazz'})</code>. חשוב על טבעות הונאה, המלצות והרשאות.</p>
<p><strong>"מה קרה בין שתיים לשלוש?"</strong> מסד <strong>time-series</strong> (InfluxDB, Prometheus TSDB, TimescaleDB) מחזיק data שרובו append ותמיד יש לו timestamp. הוא דוחס חזק, מוריד את הרזולוציה של data ישן (downsampling), ומוחק אותו לפי retention policy. כאן גרים מטריקות וחיישנים.</p>
<p><strong>"תמצא לי משהו כזה."</strong> מנוע <strong>search</strong> (Elasticsearch, OpenSearch) בונה inverted index בשביל full-text search, התאמה מקורבת (fuzzy), דירוג רלוונטיות ו-log analytics. התייחס אליו כ-index <em>משני</em>, שמוזן מה-source of truth שלך. הוא לא צריך להחזיק את העותק היחיד של ה-data.</p>
<p>אלה שבע משפחות. בוא נשים אותן זו ליד זו.</p>`
      }
    },
    {
      h: { en: "Every superpower has a price", he: "לכל כוח-על יש מחיר" },
      body: {
        en: `<p>Read this table by the last column first. The superpowers are what the marketing page says. The weaknesses are what you'll meet in the second year:</p>
<table>
<tr><th>Type</th><th>Examples</th><th>Superpower</th><th>Weakness</th></tr>
<tr><td>Relational</td><td>Postgres, MySQL</td><td>Joins, ACID, ad-hoc queries</td><td>Horizontal write scaling is hard</td></tr>
<tr><td>Document</td><td>MongoDB</td><td>Flexible nested docs</td><td>Cross-doc joins/consistency</td></tr>
<tr><td>Key-value</td><td>Redis, DynamoDB</td><td>Ultra-fast lookups by key</td><td>Anything not by key</td></tr>
<tr><td>Wide-column</td><td>Cassandra</td><td>Huge write throughput, multi-DC</td><td>Query-first modeling, no joins</td></tr>
<tr><td>Graph</td><td>Neo4j</td><td>Deep relationship traversal</td><td>Bulk aggregations, sharding</td></tr>
<tr><td>Time-series</td><td>InfluxDB, Prometheus</td><td>Compression, time-window queries</td><td>Updates, high-cardinality labels</td></tr>
<tr><td>Search</td><td>Elasticsearch</td><td>Full-text, relevance, facets</td><td>Not a source of truth</td></tr>
</table>
<p>There's no row without a weakness, and that's why real systems are <strong>polyglot</strong>. A typical one has Postgres as the source of truth, Redis as a cache in front of it, Elasticsearch for the search box and Prometheus for metrics.</p>
<p>Polyglot has a price as well. Each extra database is one more thing to back up, monitor, upgrade and secure. The four logos from the meeting might all be justified in the end, but not on the first day, and not without a reason for each.</p>`,
        he: `<p>קרא את הטבלה הזו קודם לפי העמודה האחרונה. כוחות-העל הם מה שכתוב בעמוד השיווקי. החולשות הן מה שתפגוש בשנה השנייה:</p>
<table>
<tr><th>סוג</th><th>דוגמאות</th><th>כוח-על</th><th>חולשה</th></tr>
<tr><td>רלציוני</td><td>Postgres, MySQL</td><td>Joins, ACID, query אד-הוק</td><td>קשה לעשות scale אופקי לכתיבות</td></tr>
<tr><td>Document</td><td>MongoDB</td><td>מסמכים מקוננים וגמישים</td><td>Joins ועקביות בין מסמכים</td></tr>
<tr><td>Key-value</td><td>Redis, DynamoDB</td><td>שליפה לפי key במהירות שיא</td><td>כל מה שלא לפי key</td></tr>
<tr><td>Wide-column</td><td>Cassandra</td><td>Write throughput עצום, multi-DC</td><td>ממדלים לפי query, אין joins</td></tr>
<tr><td>Graph</td><td>Neo4j</td><td>Traversal עמוק על קשרים</td><td>אגרגציות גדולות, sharding</td></tr>
<tr><td>Time-series</td><td>InfluxDB, Prometheus</td><td>דחיסה, שאילתות על חלונות זמן</td><td>עדכונים, labels עם cardinality גבוה</td></tr>
<tr><td>Search</td><td>Elasticsearch</td><td>Full-text, רלוונטיות, facets</td><td>לא source of truth</td></tr>
</table>
<p>אין שורה בלי חולשה, ולכן מערכות אמיתיות הן <strong>polyglot</strong>. במערכת טיפוסית Postgres הוא ה-source of truth, לפניו עומד Redis בתור cache, Elasticsearch משרת את תיבת החיפוש, ו-Prometheus שומר מטריקות.</p>
<p>גם ל-polyglot יש מחיר. כל database נוסף הוא עוד דבר לגבות, לנטר, לשדרג ולאבטח. ייתכן שארבעת הלוגואים מהישיבה יהיו מוצדקים בסוף, אבל לא ביום הראשון, ולא בלי סיבה לכל אחד.</p>`
      }
    },
    {
      h: { en: "Four questions for the design meeting", he: "ארבע שאלות לישיבת התכנון" },
      body: {
        en: `<p>Let's hold that meeting again. Before anybody says a product name, answer these:</p>
<ol>
<li><strong>How will we ask for the data?</strong> If you know every query up front, key-value or wide-column is fine. If the product will ask new questions weekly, you want SQL.</li>
<li><strong>How bad is a wrong answer?</strong> Money, inventory and bookings need ACID transactions. For like counters and view counts, eventual consistency is enough.</li>
<li><strong>What shape is it, and how much of it?</strong> Relationships everywhere point to a relational or a graph database. A million (1M) append-only events a second point to Cassandra or a TSDB.</li>
<li><strong>Who will operate it?</strong> A managed Postgres that your team understands beats a self-hosted Cassandra cluster that nobody can debug at 3 AM.</li>
</ol>
<p>In a new project, the honest answer to the first question is usually "we don't know yet". That's an argument for Postgres, and it settles most of these meetings.</p>
<blockquote>💡 Real world: Discord moved its messages from MongoDB to Cassandra, and later to ScyllaDB. They had trillions of messages, written all the time and read by channel and time, which is a textbook wide-column pattern. Their user and guild metadata is still the kind of data that suits a relational database.</blockquote>
<p>Remember it as "Postgres first, specialists by proof". Once you've chosen it, the next question is why a query is slow, and that's the lesson on <a href="#/lesson/db-indexes">indexes</a>. If you're curious about what "eventual" costs you, continue to <a href="#/lesson/db-cap">CAP and consistency</a>.</p>`,
        he: `<p>בוא נקיים את הישיבה הזו שוב. לפני שמישהו אומר שם של מוצר, עונים על אלה:</p>
<ol>
<li><strong>איך נבקש את ה-data?</strong> אם כל query ידוע מראש, key-value (KV) או wide-column מתאימים. אם הפרודקט ישאל שאלות חדשות כל שבוע, אתה רוצה SQL.</li>
<li><strong>כמה גרועה תשובה שגויה?</strong> כסף, מלאי והזמנות צריכים ACID transactions. למוני לייקים וצפיות מספיק eventual consistency.</li>
<li><strong>מה הצורה, וכמה יש מזה?</strong> קשרים בכל מקום מובילים ל-database רלציוני או ל-graph. מיליון אירועי append-only בשנייה מובילים ל-Cassandra או ל-TSDB.</li>
<li><strong>מי יתפעל את זה?</strong> Postgres מנוהל שהצוות מבין עדיף על cluster של Cassandra ב-self-hosted שאף אחד לא יודע לדבג בשלוש לפנות בוקר.</li>
</ol>
<p>בפרויקט חדש, התשובה הכנה לשאלה הראשונה היא בדרך כלל "אנחנו עוד לא יודעים". זה טיעון בעד Postgres, והוא סוגר את רוב הישיבות האלה.</p>
<blockquote>💡 מהשטח: Discord העבירו את ההודעות שלהם מ-MongoDB ל-Cassandra, ואחר כך ל-ScyllaDB. היו להם טריליוני הודעות, שנכתבות כל הזמן (append-heavy) ונקראות לפי ערוץ וזמן, pattern קלאסי של wide-column. ה-metadata של המשתמשים והשרתים שלהם הוא עדיין מסוג ה-data שמתאים ל-database רלציוני.</blockquote>
<p>זכור את זה כ"Postgres קודם, מומחים רק עם הוכחה". אחרי שבחרת בו, השאלה הבאה היא למה query מסוים איטי, ועל זה השיעור על <a href="#/lesson/db-indexes">indexes</a>. אם מסקרן אותך כמה עולה ה-"eventual" הזה, המשך ל-<a href="#/lesson/db-cap">CAP ו-consistency</a>.</p>`
      }
    }
  ],
  diagram: `                  Need joins / ad-hoc queries / ACID?
                         /                  \\
                       yes                   no
                        |                     |
                 Postgres / MySQL     Known access pattern?
                                     /     |      |      \\
                                by key  by time  text  relationships
                                  |       |       |         |
                           Redis/Dynamo  TSDB   Elastic   Neo4j
                                  |
                     huge write volume, multi-DC? -> Cassandra`,
  handsOn: [
    { cmd: "docker run -d --name pg -e POSTGRES_PASSWORD=pw -p 5432:5432 postgres:16", what: { en: "Spin up a local Postgres to play with.", he: "מרימים Postgres מקומי לשחק איתו." } },
    { cmd: "docker run -d --name redis -p 6379:6379 redis:7 && docker exec -it redis redis-cli ZADD board 100 alice 250 bob && docker exec -it redis redis-cli ZREVRANGE board 0 -1 WITHSCORES", what: { en: "Build a leaderboard with a Redis sorted set in two commands.", he: "בונים leaderboard עם sorted set של Redis בשתי פקודות." } },
    { cmd: "docker exec -it pg psql -U postgres -c \"SELECT '{\\\"tags\\\":[\\\"a\\\",\\\"b\\\"]}'::jsonb -> 'tags' ->> 0;\"", what: { en: "See that Postgres speaks JSON natively with jsonb operators.", he: "רואים ש-Postgres מדבר JSON באופן טבעי עם אופרטורים של jsonb." } }
  ],
  mnemonic: {
    en: "\"Postgres first, specialists by proof.\" And the 7 types: Really Dull Kids Write Great Tiny Stories — Relational, Document, Key-value, Wide-column, Graph, Time-series, Search.",
    he: "\"Postgres קודם, מומחים רק עם הוכחה.\" ו-7 הסוגים לפי הסדר: RDKWGTS — Relational, Document, Key-value, Wide-column, Graph, Time-series, Search. באנגלית: Really Dull Kids Write Great Tiny Stories."
  },
  pitfalls: [
    { en: "Choosing MongoDB 'because schemaless is faster to build' and then reimplementing joins, transactions and schema validation in application code.", he: "לבחור ב-MongoDB \"כי בלי schema מפתחים מהר יותר\" ואז לממש מחדש joins, טרנזקציות ו-schema validation בקוד האפליקציה." },
    { en: "Using Elasticsearch as the only store of data. It's near-real-time, has no multi-document transactions, and reindexing is a pain — keep the truth elsewhere.", he: "להשתמש ב-Elasticsearch כמקום היחיד של ה-data. הוא near-real-time, אין לו טרנזקציות על כמה מסמכים, ו-reindex זה כאב ראש — ה-source of truth צריך לשבת במקום אחר." },
    { en: "Designing a DynamoDB or Cassandra table like a SQL table and discovering that every new screen needs a full scan or a new table.", he: "לתכנן טבלה ב-DynamoDB או Cassandra כמו טבלת SQL ולגלות שכל מסך חדש דורש full scan או טבלה חדשה." },
    { en: "Adding a new database for every feature. Each one is another thing to back up, monitor, upgrade and secure.", he: "להוסיף database חדש לכל פיצ'ר. כל אחד הוא עוד משהו לגבות, לנטר, לשדרג ולאבטח." }
  ],
  interview: [
    {
      q: { en: "When would you NOT choose a relational database?", he: "מתי לא היית בוחר database רלציוני?" },
      a: {
        en: "When the access pattern is narrow and known, and the scale or latency needs exceed what a single primary gives: e.g. massive append-only writes across regions (Cassandra), sub-ms key lookups (Redis), deep relationship traversal (graph), full-text relevance (Elasticsearch), or metrics with retention/downsampling (TSDB). Otherwise SQL's flexibility and ACID usually win.",
        he: "כשה-access pattern צר וידוע, וה-scale או ה-latency עוברים את מה ש-primary אחד נותן: למשל כתיבות append-only מסיביות על פני regions (Cassandra), שליפות key בתת-מילישנייה (Redis), traversal עמוק על קשרים (graph), רלוונטיות ב-full-text (Elasticsearch), או מטריקות עם retention ו-downsampling (TSDB). אחרת, הגמישות וה-ACID של SQL בדרך כלל מנצחים."
      }
    },
    {
      q: { en: "What does 'schemaless' really mean?", he: "מה באמת המשמעות של \"schemaless\"?" },
      a: {
        en: "Schema-on-read instead of schema-on-write. The schema still exists — it just lives implicitly in your application code, so the DB won't stop bad data. You trade enforcement for flexibility.",
        he: "Schema-on-read במקום schema-on-write. ה-schema עדיין קיים — הוא פשוט חי באופן מובלע בקוד האפליקציה, אז ה-DB לא יעצור data לא תקין. מחליפים אכיפה בגמישות."
      }
    }
  ],
  quiz: [
    {
      q: { en: "You need a real-time leaderboard of top 100 players updated thousands of times per second. Best fit?", he: "צריך leaderboard בזמן אמת של 100 השחקנים המובילים, שמתעדכן אלפי פעמים בשנייה. מה הכי מתאים?" },
      options: [
        { en: "Postgres with ORDER BY score LIMIT 100 on every request", he: "Postgres עם ORDER BY score LIMIT 100 בכל בקשה" },
        { en: "Redis sorted set (ZADD / ZREVRANGE)", he: "Redis sorted set (ZADD / ZREVRANGE)" },
        { en: "Elasticsearch with a score field", he: "Elasticsearch עם שדה score" },
        { en: "Neo4j with a SCORED relationship", he: "Neo4j עם קשר SCORED" }
      ],
      answer: 1,
      explain: { en: "Sorted sets keep members ordered by score in memory with O(log N) updates — a leaderboard is their poster child. Postgres can work at small scale but thousands of updates/sec plus sorts is wasteful.", he: "Sorted set שומר איברים ממוינים לפי score בזיכרון עם עדכון ב-O(log N) — leaderboard זה ה-use case הקלאסי שלו. Postgres יעבוד ב-scale קטן, אבל אלפי עדכונים בשנייה פלוס מיון זה בזבוז." }
    },
    {
      q: { en: "Why is Elasticsearch usually NOT your source of truth?", he: "למה Elasticsearch בדרך כלל לא ה-source of truth?" },
      options: [
        { en: "It can't store JSON", he: "הוא לא יודע לשמור JSON" },
        { en: "It's too slow for reads", he: "הוא איטי מדי בקריאות" },
        { en: "It's near-real-time, lacks multi-doc transactions, and is typically rebuilt from a primary store", he: "הוא near-real-time, אין לו טרנזקציות על כמה מסמכים, ובדרך כלל בונים אותו מחדש מ-store ראשי" },
        { en: "It only supports one node", he: "הוא תומך רק ב-node אחד" }
      ],
      answer: 2,
      explain: { en: "Search engines are optimized for querying, not for transactional guarantees. Treat them as a derived index fed via CDC or an outbox/queue.", he: "מנועי חיפוש מותאמים לשאילתות, לא להבטחות טרנזקציוניות. מתייחסים אליהם כ-index נגזר שמוזן דרך CDC או outbox/queue." }
    },
    {
      q: { en: "Biggest risk of designing a DynamoDB table without knowing access patterns?", he: "מה הסיכון הכי גדול בתכנון טבלת DynamoDB בלי לדעת את ה-access patterns?" },
      options: [
        { en: "Queries outside the key design become expensive full-table scans", he: "שאילתות מחוץ לתכנון ה-keys הופכות ל-full table scans יקרים" },
        { en: "DynamoDB will refuse to create the table", he: "DynamoDB יסרב ליצור את הטבלה" },
        { en: "Data will be lost on restart", he: "ה-data יימחק באתחול" },
        { en: "It will automatically convert to SQL", he: "הוא יומר אוטומטית ל-SQL" }
      ],
      answer: 0,
      explain: { en: "DynamoDB is fast only along partition key / sort key (and GSIs). Anything else is a Scan that reads (and bills) every item.", he: "DynamoDB מהיר רק לאורך partition key / sort key (ו-GSIs). כל השאר זה Scan שקורא (ומחייב על) כל item." }
    },
    {
      q: { en: "A fraud team asks: 'which accounts share a device with an account that shares a card with a known fraudster?' Most natural fit?", he: "צוות fraud שואל: \"אילו חשבונות חולקים מכשיר עם חשבון שחולק כרטיס עם נוכל ידוע?\" מה הכי טבעי?" },
      options: [
        { en: "Time-series DB", he: "Time-series DB" },
        { en: "Key-value store", he: "Key-value store" },
        { en: "Wide-column store", he: "Wide-column store" },
        { en: "Graph database", he: "Graph database" }
      ],
      answer: 3,
      explain: { en: "Multi-hop relationship questions are what graph DBs traverse efficiently; in SQL it's a chain of self-joins that gets slower with each hop.", he: "שאלות על קשרים בכמה קפיצות זה בדיוק מה ש-graph DB עושה traversal יעיל עליו; ב-SQL זו שרשרת self-joins שמאטה עם כל קפיצה." }
    }
  ],
  related: ["db-indexes", "db-cap", "arch-caching"]
});

INFRA.lessons.push({
  id: "db-indexes",
  track: "data",
  order: 2,
  icon: "📇",
  level: 2,
  minutes: 14,
  title: { en: "Indexes: Making Queries Fast", he: "Indexes: איך שאילתות נהיות מהירות" },
  tldr: {
    en: "An index is a sorted copy of some columns pointing back to rows; it turns a full table scan (O(n)) into a tree lookup (O(log n)) — and charges you on every write.",
    he: "Index הוא עותק ממוין של כמה עמודות שמצביע חזרה לשורות; הוא הופך full table scan (O(n)) לחיפוש בעץ (O(log n)) — וגובה מחיר על כל כתיבה."
  },
  intro: {
    en: `<p>The orders page took 20 milliseconds when it was written. Today it takes almost a second, and nobody has touched the code. The only thing that changed is the table, which had a thousand rows on the developer's laptop and now has ten million.</p>
<p>The query asks for the orders of one customer. There are eleven. To find them, the database reads all ten million, on every request. In this lesson we'll teach it to go straight to the eleven, learn to ask the database what it's doing instead of guessing, and see why the answer to every slow page isn't "add another index".</p>`,
    he: `<p>עמוד ההזמנות לקח 20 מילישניות כשכתבו אותו. היום הוא לוקח כמעט שנייה, ואף אחד לא נגע בקוד. הדבר היחיד שהשתנה הוא הטבלה, שהיו בה אלף שורות על הלפטופ של המפתח ויש בה עכשיו עשרה מיליון.</p>
<p>ה-query מבקש את ההזמנות של לקוח אחד. יש לו אחת-עשרה. כדי למצוא אותן, ה-database קורא את כל עשרת המיליון, בכל בקשה. בשיעור הזה נלמד אותו ללכת ישר לאחת-עשרה, נלמד לשאול את ה-database מה הוא עושה במקום לנחש, ונראה למה התשובה לכל עמוד איטי היא לא "עוד index".</p>`
  },
  analogy: {
    en: "A phone book sorted by (last name, first name). Finding 'Cohen, Dana' is instant. Finding everyone named 'Dana' regardless of last name? You're reading the whole book. That's composite index column order in one sentence.",
    he: "ספר טלפונים ממוין לפי (שם משפחה, שם פרטי). למצוא את \"כהן, דנה\" — מיידי. למצוא את כל ה\"דנה\" בלי קשר לשם המשפחה? קוראים את כל הספר. זה כל הסיפור של סדר עמודות ב-composite index במשפט אחד."
  },
  sections: [
    {
      h: { en: "A sorted copy with pointers", he: "עותק ממוין עם מצביעים" },
      body: {
        en: `<p>To find a word in a dictionary, you don't read it from the start. The words are sorted, so you open it near the right place and get there in a few steps. An index does the same for a table: it's a sorted copy of one or more columns, and each entry points to its row.</p>
<p>In most databases (Postgres, MySQL InnoDB), the index is a <strong>B-tree</strong>, a wide and balanced tree. Each node is a disk page (8 KB in Postgres, 16 KB in InnoDB) and holds hundreds of sorted keys. Because every step narrows the search by hundreds, 100 million rows need only ~3-4 levels. A lookup reads about 4 pages instead of millions.</p>
<p>At the bottom, each entry has the key and a pointer to the row: a TID in Postgres, or the primary key in secondary indexes of InnoDB.</p>
<p>The sorting explains what an index can do. It serves <code>=</code>, <code>&lt;</code>, <code>&gt;</code>, <code>BETWEEN</code>, <code>ORDER BY</code> and <code>LIKE 'abc%'</code>. It can't serve <code>LIKE '%abc'</code>, just as a dictionary can't help you find words by their ending.</p>
<p>For special cases there are other types: <strong>Hash</strong> for equality only, <strong>GIN</strong> for jsonb, arrays and full-text, <strong>GiST</strong> for geography and ranges, and <strong>BRIN</strong> for huge tables that are naturally ordered, such as append-only logs.</p>
<p>An index on one column is simple. With several columns, the order suddenly matters.</p>`,
        he: `<p>כדי למצוא מילה במילון לא קוראים אותו מההתחלה. המילים ממוינות, אז פותחים קרוב למקום הנכון ומגיעים בכמה צעדים. index עושה אותו דבר לטבלה: הוא עותק ממוין של עמודה אחת או יותר, וכל רשומה בו מצביעה לשורה שלה.</p>
<p>ברוב ה-databases (Postgres, MySQL InnoDB) ה-index הוא <strong>B-tree</strong>, עץ רחב ומאוזן. כל node הוא דף בדיסק (8 KB ב-Postgres, 16 KB ב-InnoDB) ומחזיק מאות keys ממוינים. כל צעד מצמצם את החיפוש פי מאות (זה ה-fan-out), ולכן ל-100 מיליון שורות מספיקות 3-4 רמות. חיפוש קורא בערך 4 דפים במקום מיליונים.</p>
<p>בתחתית, בכל רשומה יש key ומצביע לשורה: TID ב-Postgres, או ה-primary key ב-secondary indexes של InnoDB.</p>
<p>המיון מסביר מה index יודע לעשות. הוא משרת <code>=</code>, <code>&lt;</code>, <code>&gt;</code>, <code>BETWEEN</code>, <code>ORDER BY</code> ו-<code>LIKE 'abc%'</code>, כלומר prefix. הוא לא יכול לשרת <code>LIKE '%abc'</code>, בדיוק כמו שמילון לא עוזר למצוא מילים לפי הסיומת שלהן.</p>
<p>למקרים מיוחדים יש סוגים אחרים: <strong>Hash</strong> לשוויון בלבד, <strong>GIN</strong> ל-jsonb, למערכים ול-full-text, וגם <strong>GiST</strong> לגיאוגרפיה ולטווחים, ו-<strong>BRIN</strong> לטבלאות ענקיות שממוינות באופן טבעי, כמו לוגים שהם append-only.</p>
<p>index על עמודה אחת הוא פשוט. כשיש כמה עמודות, פתאום הסדר חשוב.</p>`
      }
    },
    {
      h: { en: "With several columns, order is everything", he: "כשיש כמה עמודות, הסדר הוא הכול" },
      body: {
        en: `<p>Take an index on <code>(tenant_id, status, created_at)</code>. It's sorted by tenant, inside each tenant by status, and inside each status by time. Before you look at the marks, try to guess which of these queries it can help:</p>
<ul><li><code>WHERE tenant_id = 7</code> ✅</li><li><code>WHERE tenant_id = 7 AND status = 'open'</code> ✅</li><li><code>WHERE tenant_id = 7 AND status = 'open' ORDER BY created_at DESC LIMIT 20</code> ✅ (no sort needed!)</li><li><code>WHERE status = 'open'</code> ❌ — skips the leftmost column</li></ul>
<p>The last one fails because it skips the leftmost column. Open orders are scattered among all the tenants, so there's no single place to open the "dictionary" at. This is the <strong>leftmost prefix rule</strong>. The third one is the nicest: the rows are already in the right order, so the database reads 20 entries and stops, without sorting anything.</p>
<p>To choose the order, put the columns you compare with <strong>equality</strong> first, and start with the one that appears in every query. The column with a <strong>range or a sort</strong> goes last, because after a range condition such as <code>created_at &gt; ...</code>, the index can't be used efficiently for the columns that follow.</p>
<blockquote>💡 Real world: a <strong>covering index</strong> holds every column that the query needs (in Postgres: <code>CREATE INDEX ... INCLUDE (amount)</code>). The database can then do an <em>Index Only Scan</em> and never touch the table. On hot queries, that's often a 10x win.</blockquote>
<p>All this is theory until the database agrees. Luckily, you can ask it.</p>`,
        he: `<p>קח index על <code>(tenant_id, status, created_at)</code>. הוא ממוין לפי tenant, בתוך כל tenant לפי status, ובתוך כל status לפי זמן. לפני שאתה מסתכל על הסימנים, נסה לנחש לאילו queries הוא יכול לעזור:</p>
<ul><li><code>WHERE tenant_id = 7</code> ✅</li><li><code>WHERE tenant_id = 7 AND status = 'open'</code> ✅</li><li><code>WHERE tenant_id = 7 AND status = 'open' ORDER BY created_at DESC LIMIT 20</code> ✅ (בלי מיון בכלל!)</li><li><code>WHERE status = 'open'</code> ❌ — מדלג על העמודה השמאלית</li></ul>
<p>האחרון נכשל כי הוא מדלג על העמודה השמאלית. הזמנות פתוחות מפוזרות בין כל ה-tenants, ואין מקום אחד לפתוח בו את ה"מילון". זה <strong>חוק ה-leftmost prefix</strong>. השלישי הוא היפה מכולם: השורות כבר בסדר הנכון, ולכן ה-database קורא 20 רשומות ועוצר, בלי למיין כלום.</p>
<p>כדי לבחור את הסדר, שמים קודם את העמודות שמשווים ב<strong>שוויון</strong>, ומתחילים בזו שמופיעה בכל query. עמודת ה<strong>טווח או המיון</strong> באה בסוף, כי אחרי תנאי טווח כמו <code>created_at &gt; ...</code> אי אפשר להשתמש ב-index ביעילות לעמודות שבאות אחריה.</p>
<blockquote>💡 מהשטח: <strong>Covering index</strong> מחזיק את כל העמודות שה-query צריך (ב-Postgres: <code>CREATE INDEX ... INCLUDE (amount)</code>). ה-database יכול אז לעשות <em>Index Only Scan</em> ולא לגעת בטבלה בכלל. ב-queries חמים זה הרבה פעמים שיפור של פי 10.</blockquote>
<p>כל זה תיאוריה עד שה-database מסכים. למזלנו, אפשר לשאול אותו.</p>`
      }
    },
    {
      h: { en: "Ask the database, don't guess", he: "תשאל את ה-database, אל תנחש" },
      body: {
        en: `<p><code>EXPLAIN ANALYZE</code> runs a query and shows what the planner really did, with timings. Here is our slow page. Look for two things: how the table was read, and how many rows were thrown away:</p>
<pre>EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 42;

Seq Scan on orders  (cost=0.00..185432.00 rows=12 width=96)
                    (actual time=0.03..812.4 rows=11 loops=1)
  Filter: (customer_id = 42)
  Rows Removed by Filter: 9999989
Execution Time: 812.6 ms</pre>
<p>"Seq Scan" means the table was read from beginning to end. "Rows Removed by Filter: 9999989" means that 9,999,989 rows were read and discarded. That's ten million (10M) rows of work for a result of 11.</p>
<p>Now add the index with <code>CREATE INDEX CONCURRENTLY idx_orders_customer ON orders(customer_id);</code> and ask again. The plan says <code>Index Scan using idx_orders_customer ... Execution Time: 0.08 ms</code>. From 812 ms to 0.08 is about 10,000x.</p>
<p>Don't conclude that a Seq Scan is always bad. When a query returns a large part of the table, reading it in order is cheaper than millions of random jumps through an index, and the planner knows it.</p>
<p>One more line deserves a look: the estimate (<code>rows=12</code>) against the actual number (11). Here they agree. When they are wildly different, the planner is working with old statistics and may choose a bad plan. Run <code>ANALYZE</code> to refresh them.</p>
<p>With this tool you can fix one slow query. Sometimes, though, every query is fast and the page is still slow.</p>`,
        he: `<p><code>EXPLAIN ANALYZE</code> מריץ query ומראה מה ה-planner באמת עשה, עם זמנים. הנה העמוד האיטי שלנו. חפש שני דברים: איך קראו את הטבלה, וכמה שורות נזרקו:</p>
<pre>EXPLAIN (ANALYZE, BUFFERS)
SELECT * FROM orders WHERE customer_id = 42;

Seq Scan on orders  (cost=0.00..185432.00 rows=12 width=96)
                    (actual time=0.03..812.4 rows=11 loops=1)
  Filter: (customer_id = 42)
  Rows Removed by Filter: 9999989
Execution Time: 812.6 ms</pre>
<p>"Seq Scan" אומר שהטבלה נקראה מההתחלה עד הסוף. "Rows Removed by Filter: 9999989" אומר ש-9,999,989 שורות נקראו ונזרקו. זו עבודה של 10 מיליון שורות בשביל תוצאה של 11.</p>
<p>עכשיו מוסיפים את ה-index עם <code>CREATE INDEX CONCURRENTLY idx_orders_customer ON orders(customer_id);</code> ושואלים שוב. ה-plan אומר <code>Index Scan using idx_orders_customer ... Execution Time: 0.08 ms</code>. מ-812 ms ל-0.08 זה בערך פי 10,000.</p>
<p>אל תסיק מזה ש-Seq Scan תמיד רע. כש-query מחזיר חלק גדול מהטבלה, קריאה לפי הסדר זולה יותר ממיליוני קפיצות אקראיות דרך index, וה-planner יודע את זה.</p>
<p>עוד פרט שווה מבט: ההערכה (<code>rows=12</code>) מול המספר בפועל (11). כאן הם מסכימים. כשהם רחוקים מאוד זה מזה, ה-planner עובד עם סטטיסטיקות ישנות ועלול לבחור plan גרוע. הרץ <code>ANALYZE</code> כדי לרענן אותן.</p>
<p>עם הכלי הזה אפשר לתקן query איטי אחד. אבל לפעמים כל query מהיר, והעמוד עדיין איטי.</p>`
      }
    },
    {
      h: { en: "Fifty-one fast queries make a slow page", he: "חמישים ואחד queries מהירים עושים עמוד איטי" },
      body: {
        en: `<p>Suppose a page shows 50 posts with the name of each author. The ORM loads the posts with 1 query, and then, one at a time, it loads each author: 50 more. This is the <strong>N+1 problem</strong>. Each query takes 1 ms, but 51 round trips over the network, at ~0.5-1 ms each plus overhead, turn into 100 ms+.</p>
<p>No index will help, because no query is slow. The fix is to ask once: <code>SELECT * FROM users WHERE id = ANY($1)</code>, or the eager loading of your ORM (<code>includes</code>, <code>select_related</code>, <code>JOIN FETCH</code>).</p>
<p>How do you find such things in production? The <strong>slow query log</strong> records anything above a limit you set. In Postgres it's <code>log_min_duration_statement = 250</code> (in ms), and in MySQL <code>slow_query_log=ON, long_query_time=0.25</code>.</p>
<p>But the log misses the fast queries that run too often. For those, Postgres has <code>pg_stat_statements</code>, which groups queries by their shape. Sort by <em>total</em> time and not by the slowest. A 2 ms query that runs 5M times a day usually matters more than a report that takes 3 s and runs once.</p>
<blockquote>⚠️ Production tip: on a busy table, a plain <code>CREATE INDEX</code> blocks writes for the whole build. Use <code>CREATE INDEX CONCURRENTLY</code> in Postgres, or online DDL with <code>ALGORITHM=INPLACE, LOCK=NONE</code> in MySQL.</blockquote>
<p>Adding an index is so easy that it's tempting to add one for every column. What would that cost?</p>`,
        he: `<p>נניח שעמוד מציג 50 פוסטים עם השם של כל כותב. ה-ORM טוען את הפוסטים ב-query אחד, ואז טוען את הכותבים אחד-אחד (lazy): עוד 50. זו <strong>בעיית N+1</strong>. כל query לוקח 1 ms, אבל 51 הלוך-חזור ברשת, חצי מילישנייה עד מילישנייה כל אחד ועוד overhead, הופכים ל-100 ms ומעלה.</p>
<p>שום index לא יעזור, כי שום query לא איטי. הפתרון הוא לשאול פעם אחת, כלומר batching: <code>SELECT * FROM users WHERE id = ANY($1)</code>, או ה-eager loading של ה-ORM שלך (<code>includes</code>, <code>select_related</code>, <code>JOIN FETCH</code>).</p>
<p>איך מוצאים דברים כאלה בפרודקשן? ה-<strong>slow query log</strong> רושם כל מה שעובר סף שקבעת. ב-Postgres זה <code>log_min_duration_statement = 250</code> (ב-ms), וב-MySQL זה <code>slow_query_log=ON, long_query_time=0.25</code>.</p>
<p>אבל הלוג מפספס queries מהירים שרצים יותר מדי פעמים. בשבילם יש ב-Postgres את <code>pg_stat_statements</code>, שמאגד queries לפי הצורה שלהם. ממיינים לפי הזמן ה<em>כולל</em> ולא לפי האיטי ביותר. query של 2 ms שרץ 5 מיליון פעם ביום חשוב בדרך כלל יותר מדוח של 3 שניות שרץ פעם אחת.</p>
<blockquote>⚠️ טיפ לפרודקשן: על טבלה עמוסה, <code>CREATE INDEX</code> רגיל חוסם כתיבות לאורך כל הבנייה. השתמש ב-<code>CREATE INDEX CONCURRENTLY</code> ב-Postgres, או ב-online DDL עם <code>ALGORITHM=INPLACE, LOCK=NONE</code> ב-MySQL.</blockquote>
<p>להוסיף index כל כך קל, שמתחשק להוסיף אחד לכל עמודה. כמה זה יעלה?</p>`
      }
    },
    {
      h: { en: "Every index is paid for by the writes", he: "על כל index משלמים בכתיבות" },
      body: {
        en: `<p>An index is a copy, and copies have to be kept up to date. Every <code>INSERT</code> updates <em>every</em> index on the table. An <code>UPDATE</code> of an indexed column does too, and in Postgres any update that can't be HOT touches all of them. With 12 indexes, writes can become several times slower. The indexes also take disk, and they push useful data out of RAM, so in the end reads get slower as well.</p>
<p>A few habits keep the number under control:</p>
<ul>
<li>Find indexes that nobody uses: <code>SELECT indexrelname, idx_scan FROM pg_stat_user_indexes WHERE idx_scan = 0;</code>. Check the replicas too before you drop anything, because their reads are counted separately.</li>
<li>Remove duplicates. An index on <code>(a)</code> is redundant if <code>(a, b)</code> exists.</li>
<li>When only a small part of the rows is interesting, use a <strong>partial index</strong>: <code>CREATE INDEX ON jobs(created_at) WHERE status = 'pending';</code>. It's tiny, and it's exactly what a job queue needs.</li>
<li>Don't index a column that has only a few values (low cardinality), such as the boolean <code>is_active</code>, on its own. It rarely helps.</li>
</ul>
<p>Our orders page needed one index on one column, and it went from almost a second back to nothing. The way we found it matters more than the index: look at the plan, find the wasted work, add what's missing, and look again.</p>
<p>Remember: equality first, range last, and every index taxes the write. To practise reading harder plans, continue to <a href="#/lesson/db-query-debugging">query debugging</a>. To see what happens when two of those writes meet on the same row, go to <a href="#/lesson/db-transactions">transactions</a>.</p>`,
        he: `<p>index הוא עותק, ועותקים צריך לעדכן. כל <code>INSERT</code> מעדכן <em>כל</em> index על הטבלה. גם <code>UPDATE</code> של עמודה מאונדקסת, וב-Postgres כל update שלא יכול להיות HOT נוגע בכולם. עם 12 indexes, הכתיבות יכולות להיות איטיות פי כמה. ה-indexes גם תופסים דיסק, ודוחפים data שימושי (את ה-working set) החוצה מה-RAM, כך שבסוף גם הקריאות מאטות.</p>
<p>כמה הרגלים שומרים על המספר בשליטה:</p>
<ul>
<li>מצא indexes שאף אחד לא משתמש בהם: <code>SELECT indexrelname, idx_scan FROM pg_stat_user_indexes WHERE idx_scan = 0;</code>. לפני שמוחקים משהו בודקים גם את ה-replicas, כי הקריאות שלהם נספרות בנפרד.</li>
<li>הסר כפילויות. index על <code>(a)</code> מיותר אם קיים <code>(a, b)</code>.</li>
<li>כשרק חלק קטן מהשורות מעניין, השתמש ב-<strong>partial index</strong>: <code>CREATE INDEX ON jobs(created_at) WHERE status = 'pending';</code>. הוא קטנטן, וזה בדיוק מה שתור משימות של worker (queue) צריך.</li>
<li>אל תאנדקס לבדה עמודה שיש בה רק כמה ערכים (cardinality נמוך), כמו ה-boolean <code>is_active</code>. זה כמעט אף פעם לא עוזר.</li>
</ul>
<p>עמוד ההזמנות שלנו היה צריך index אחד על עמודה אחת, וחזר מכמעט שנייה לכמעט אפס. הדרך שבה מצאנו אותו חשובה יותר מה-index עצמו: מסתכלים על ה-plan, מוצאים את העבודה המבוזבזת, מוסיפים את מה שחסר, ומסתכלים שוב.</p>
<p>זכור: שוויון בהתחלה, טווח בסוף, וכל index גובה מס על כתיבה. כדי לתרגל קריאה של plans קשים יותר, המשך לשיעור על <a href="#/lesson/db-query-debugging">דיבוג queries</a>. כדי לראות מה קורה כששתי כתיבות כאלה נפגשות על אותה שורה, עבור ל-<a href="#/lesson/db-transactions">טרנזקציות</a>.</p>`
      }
    }
  ],
  diagram: `               B-tree index on orders(customer_id)
                       [ 500 | 1000 ]                <- root (1 page)
                 /           |            \\
        [100|250|400]  [600|750|900]  [1200|1500]    <- internal pages
          /   |                 \\
   [..41,42,43..]  ...      [..1499,1500..]         <- leaf pages (sorted keys)
        |
        +--> row pointer --> heap page #88231 (the actual row)

   10M rows -> ~3-4 page reads per lookup, vs ~185,000 pages for a Seq Scan`,
  handsOn: [
    { cmd: "psql -c \"CREATE TABLE t AS SELECT g AS id, (random()*100000)::int AS customer_id FROM generate_series(1,5000000) g; ANALYZE t;\"", what: { en: "Create a 5M-row test table.", he: "יוצרים טבלת בדיקה עם 5 מיליון שורות." } },
    { cmd: "psql -c \"EXPLAIN ANALYZE SELECT * FROM t WHERE customer_id = 42;\"", what: { en: "See the Seq Scan and its timing.", he: "רואים את ה-Seq Scan ואת הזמן שלו." } },
    { cmd: "psql -c \"CREATE INDEX CONCURRENTLY ON t(customer_id);\" && psql -c \"EXPLAIN ANALYZE SELECT * FROM t WHERE customer_id = 42;\"", what: { en: "Add the index and watch it flip to an Index/Bitmap scan, orders of magnitude faster.", he: "מוסיפים index ורואים שזה מתחלף ל-Index/Bitmap scan, מהיר בסדרי גודל." } },
    { cmd: "psql -c \"SELECT calls, round(total_exec_time) total_ms, query FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;\"", what: { en: "Find the queries eating the most total DB time (needs the pg_stat_statements extension).", he: "מוצאים את ה-queries שאוכלים הכי הרבה זמן DB מצטבר (צריך את ה-extension pg_stat_statements)." } }
  ],
  mnemonic: {
    en: "\"Equality first, range last, every index taxes the write.\" Or: ESR — Equality, Sort, Range — the order for composite index columns.",
    he: "\"שוויון בהתחלה, טווח בסוף, וכל index גובה מס על כתיבה.\" או: ESR — Equality, Sort, Range — הסדר של עמודות ב-composite index."
  },
  pitfalls: [
    { en: "Wrapping an indexed column in a function: WHERE lower(email) = 'x' or WHERE created_at::date = '2024-01-01' can't use a plain index on that column. Use an expression index or rewrite as a range.", he: "לעטוף עמודה מאונדקסת בפונקציה: WHERE lower(email) = 'x' או WHERE created_at::date = '2024-01-01' לא יכולים להשתמש ב-index רגיל על העמודה. משתמשים ב-expression index או כותבים מחדש כטווח." },
    { en: "Implicit type casts: comparing a varchar column to a number (WHERE phone = 0501234567 in MySQL) silently disables the index.", he: "המרות טיפוס מובלעות: השוואה של עמודת varchar למספר (WHERE phone = 0501234567 ב-MySQL) מנטרלת את ה-index בשקט." },
    { en: "Indexing every column 'just in case' — writes crawl and most of those indexes are never used.", he: "לאנדקס כל עמודה \"ליתר ביטחון\" — הכתיבות זוחלות ורוב ה-indexes האלה לא נמצאים בשימוש אף פעם." },
    { en: "Testing on a 1,000-row dev DB where everything is fast, then shipping a query that seq-scans 50M rows in production.", he: "לבדוק על DB של פיתוח עם 1,000 שורות שבו הכול מהיר, ואז לשחרר query שעושה seq scan על 50 מיליון שורות בפרודקשן." }
  ],
  interview: [
    {
      q: { en: "You have an index on (a, b). Will WHERE b = 5 use it?", he: "יש index על (a, b). האם WHERE b = 5 ישתמש בו?" },
      a: {
        en: "Generally not efficiently — the index is sorted by a first, so b values are scattered. Some engines can do a full index scan or a 'skip scan' (MySQL 8, Oracle, newer Postgres) when a has few distinct values, but you shouldn't rely on it. Create an index leading with b if that query matters.",
        he: "בדרך כלל לא ביעילות — ה-index ממוין קודם לפי a, אז ערכי b מפוזרים. מנועים מסוימים יכולים לעשות full index scan או \"skip scan\" (MySQL 8, Oracle, גרסאות Postgres חדשות) כשיש ל-a מעט ערכים שונים, אבל לא כדאי לסמוך על זה. אם ה-query חשוב, יוצרים index שמתחיל ב-b."
      }
    },
    {
      q: { en: "A query got slow overnight with no code change. What do you check?", he: "query נהיה איטי בין לילה בלי שינוי קוד. מה בודקים?" },
      a: {
        en: "EXPLAIN ANALYZE to see if the plan changed (e.g. index scan → seq scan), stale statistics (run ANALYZE), data growth crossing a planner threshold, table/index bloat (vacuum), lock contention (pg_stat_activity / pg_locks), and resource saturation — CPU, IOPS, a cold cache after a restart or failover.",
        he: "EXPLAIN ANALYZE כדי לראות אם ה-plan השתנה (למשל index scan ← seq scan), סטטיסטיקות ישנות (להריץ ANALYZE), גידול ב-data שעבר סף של ה-planner, bloat בטבלה או ב-index (vacuum), תחרות על locks (pg_stat_activity / pg_locks), ורוויה של משאבים — CPU, IOPS, cache קר אחרי restart או failover."
      }
    },
    {
      q: { en: "How do you fix an N+1 problem?", he: "איך פותרים בעיית N+1?" },
      a: {
        en: "Batch the child lookups into one query (WHERE id IN (...) / = ANY), use a JOIN, or use the ORM's eager loading. Detect it with query counting in tests, APM traces showing repeated identical queries, or tools like Bullet (Rails) / nplusone (Django).",
        he: "מאגדים את השליפות של הילדים ל-query אחד (WHERE id IN (...) / = ANY), משתמשים ב-JOIN, או ב-eager loading של ה-ORM. מזהים את זה עם ספירת queries בטסטים, traces ב-APM שמראים queries זהים חוזרים, או כלים כמו Bullet (Rails) / nplusone (Django)."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Index on (tenant_id, created_at). Which query benefits MOST?", he: "Index על (tenant_id, created_at). איזה query נהנה הכי הרבה?" },
      options: [
        { en: "WHERE created_at > now() - interval '1 day'", he: "WHERE created_at > now() - interval '1 day'" },
        { en: "WHERE tenant_id = 9 ORDER BY created_at DESC LIMIT 50", he: "WHERE tenant_id = 9 ORDER BY created_at DESC LIMIT 50" },
        { en: "WHERE tenant_id <> 9", he: "WHERE tenant_id <> 9" },
        { en: "WHERE lower(name) = 'acme'", he: "WHERE lower(name) = 'acme'" }
      ],
      answer: 1,
      explain: { en: "Equality on the leading column plus ORDER BY the second column: the DB walks the index backwards and stops after 50 rows — no sort, no scan.", he: "שוויון על העמודה הראשונה ועוד ORDER BY על השנייה: ה-DB הולך על ה-index אחורה ועוצר אחרי 50 שורות — בלי מיון ובלי scan." }
    },
    {
      q: { en: "EXPLAIN shows 'Seq Scan' on a 20-row lookup table. What should you do?", he: "EXPLAIN מראה 'Seq Scan' על טבלת lookup של 20 שורות. מה עושים?" },
      options: [
        { en: "Add an index immediately", he: "מוסיפים index מיד" },
        { en: "Force index usage with a hint", he: "מכריחים שימוש ב-index עם hint" },
        { en: "Nothing — the whole table fits in one page; a scan is the cheapest plan", he: "כלום — כל הטבלה נכנסת בדף אחד; scan זה ה-plan הכי זול" },
        { en: "Partition the table", he: "עושים partitioning לטבלה" }
      ],
      answer: 2,
      explain: { en: "Seq scans on tiny tables (or queries returning a large fraction of rows) are correct. Worry when 'Rows Removed by Filter' is huge relative to rows returned.", he: "Seq scan על טבלאות קטנטנות (או queries שמחזירים חלק גדול מהשורות) זה נכון. דואגים כש-'Rows Removed by Filter' עצום ביחס לשורות שחזרו." }
    },
    {
      q: { en: "A page makes 1 query for 100 orders, then 100 queries for each order's customer. Best fix?", he: "דף עושה query אחד ל-100 הזמנות, ואז 100 queries ללקוח של כל הזמנה. מה התיקון הכי טוב?" },
      options: [
        { en: "Add an index on customers.id", he: "להוסיף index על customers.id" },
        { en: "Increase the DB connection pool size", he: "להגדיל את ה-connection pool" },
        { en: "Add a read replica", he: "להוסיף read replica" },
        { en: "Fetch all customers in one query (IN / JOIN / eager load)", he: "לשלוף את כל הלקוחות ב-query אחד (IN / JOIN / eager load)" }
      ],
      answer: 3,
      explain: { en: "This is N+1. customers.id is already the PK (indexed); the cost is 100 round trips. Batching collapses it to 2 queries.", he: "זה N+1. customers.id כבר PK (מאונדקס); המחיר הוא 100 הלוך-חזור. Batching מצמצם את זה ל-2 queries." }
    },
    {
      q: { en: "Why might adding a 9th index to a hot table hurt overall performance?", he: "למה index תשיעי על טבלה חמה יכול לפגוע בביצועים הכוללים?" },
      options: [
        { en: "Every insert/update must maintain it, adding write I/O and memory pressure", he: "כל insert/update צריך לתחזק אותו, וזה מוסיף write I/O ולחץ על הזיכרון" },
        { en: "Databases support at most 8 indexes per table", he: "Databases תומכים בעד 8 indexes לטבלה" },
        { en: "Indexes make SELECTs slower", he: "Indexes מאטים SELECTs" },
        { en: "Indexes disable transactions", he: "Indexes מבטלים טרנזקציות" }
      ],
      answer: 0,
      explain: { en: "Indexes are a read optimization paid for by writes, disk and buffer cache. Keep only the ones your workload uses.", he: "Indexes הם אופטימיזציה לקריאה שמשלמים עליה בכתיבות, בדיסק וב-buffer cache. שומרים רק את אלה שה-workload באמת משתמש בהם." }
    }
  ],
  related: ["db-sql-vs-nosql", "db-transactions", "storage-io", "db-operations"]
});

INFRA.lessons.push({
  id: "db-transactions",
  track: "data",
  order: 3,
  icon: "🔒",
  level: 2,
  minutes: 15,
  title: { en: "Transactions, Isolation & Locks", he: "טרנזקציות, isolation ו-locks" },
  tldr: {
    en: "A transaction makes a group of changes all-or-nothing; the isolation level decides how much concurrent transactions can see of each other's mess.",
    he: "טרנזקציה הופכת קבוצת שינויים ל\"הכול או כלום\"; ה-isolation level קובע כמה טרנזקציות במקביל רואות מהבלגן אחת של השנייה."
  },
  intro: {
    en: `<p>A support ticket: "I had 100 in my account, I got two transfers of 10, and I now have 110." You check the code. It reads the balance, adds the amount and writes it back. You run it ten times, and it's correct ten times.</p>
<p>The bug appears only when the two transfers run at the same moment. Each part of the code is right, and the combination is wrong. In this lesson we'll see what a transaction protects you from and, just as important, what it doesn't protect you from by default. By the end you'll know three ways to fix that ticket, and when each one fits.</p>`,
    he: `<p>טיקט מהתמיכה: "היו לי 100 בחשבון, קיבלתי שתי העברות של 10, ועכשיו יש לי 110". אתה בודק את הקוד. הוא קורא את היתרה, מוסיף את הסכום וכותב בחזרה. אתה מריץ אותו עשר פעמים, ועשר פעמים הוא נכון.</p>
<p>הבאג מופיע רק כששתי ההעברות רצות באותו רגע. כל חלק בקוד נכון, והשילוב שגוי. בשיעור הזה נראה מפני מה טרנזקציה מגינה עליך, וחשוב לא פחות, מפני מה היא לא מגינה כברירת מחדל. בסוף תכיר שלוש דרכים לתקן את הטיקט הזה, ותדע מתי כל אחת מתאימה.</p>`
  },
  analogy: {
    en: "A bank transfer is a magic trick: money leaves account A and appears in account B, and the audience must never see the moment when it's in neither. Isolation levels decide how thick the curtain is — a cheap curtain lets people peek mid-trick.",
    he: "העברה בנקאית היא קסם: הכסף יוצא מחשבון A ומופיע בחשבון B, והקהל אסור שיראה את הרגע שבו הוא לא נמצא באף אחד מהם. ה-isolation level קובע כמה עבה הווילון — וילון זול נותן לאנשים להציץ באמצע הטריק."
  },
  sections: [
    {
      h: { en: "The four promises", he: "ארבע ההבטחות" },
      body: {
        en: `<p>Moving money takes two updates: take from one account, add to another. If the server crashes between them, the money is gone. A transaction ties them together:</p>
<pre>BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;   -- or ROLLBACK;</pre>
<p>From <code>BEGIN</code> to <code>COMMIT</code> this is a single unit, and <code>ROLLBACK</code> cancels all of it. The database makes four promises about it, known by their initials, ACID.</p>
<p><strong>Atomicity</strong>: all the statements commit, or none do. A crash in the middle of the transfer rolls it back. <strong>Consistency</strong>: the constraints (foreign keys, CHECK, UNIQUE) hold before and after. This one is mostly <em>your</em> job, because you design the schema. <strong>Durability</strong>: once COMMIT returns, the change survives a crash, since it was first written to a log (the write-ahead log, or WAL) and flushed to disk with <code>fsync</code>.</p>
<p><strong>Isolation</strong> is the promise that concurrent transactions behave as if each one were alone. It's also the one you're expected to tune, and our ticket comes from how it's set.</p>
<blockquote>💡 Real world: durability can be relaxed too. Postgres <code>synchronous_commit = off</code> or MySQL <code>innodb_flush_log_at_trx_commit = 2</code> risk up to ~1 s of committed writes in a crash, in exchange for much higher throughput. Fine for analytics events, terrible for payments.</blockquote>
<p>What exactly can go wrong between two transactions?</p>`,
        he: `<p>העברת כסף היא שני updates: להוריד מחשבון אחד ולהוסיף לאחר. אם השרת קורס ביניהם, הכסף נעלם. טרנזקציה קושרת אותם:</p>
<pre>BEGIN;
UPDATE accounts SET balance = balance - 100 WHERE id = 1;
UPDATE accounts SET balance = balance + 100 WHERE id = 2;
COMMIT;   -- or ROLLBACK;</pre>
<p>מ-<code>BEGIN</code> עד <code>COMMIT</code> זו יחידה אחת, ו-<code>ROLLBACK</code> מבטל את כולה. ה-database מבטיח לגביה ארבעה דברים, שמוכרים בראשי התיבות ACID.</p>
<p><strong>Atomicity</strong>: כל הפקודות עושות commit, או אף אחת. קריסה באמצע ההעברה גורמת ל-rollback. <strong>Consistency</strong>: האילוצים (FK, CHECK, UNIQUE) מתקיימים לפני ואחרי. זו בעיקר <em>האחריות שלך</em>, כי אתה מתכנן את ה-schema. <strong>Durability</strong>: ברגע ש-COMMIT חזר, השינוי שורד קריסה, כי הוא נכתב קודם ל-log (ה-write-ahead log, או WAL) ונשמר לדיסק עם <code>fsync</code>.</p>
<p><strong>Isolation</strong> היא ההבטחה שטרנזקציות במקביל מתנהגות כאילו כל אחת לבדה. היא גם זו שמצפים ממך לכוונן, והטיקט שלנו נולד מהדרך שבה היא מכוונת.</p>
<blockquote>💡 מהשטח: גם את ה-durability אפשר להרפות. <code>synchronous_commit = off</code> ב-Postgres או <code>innodb_flush_log_at_trx_commit = 2</code> ב-MySQL מסכנים עד כשנייה של כתיבות שכבר אושרו במקרה של קריסה, תמורת throughput גבוה בהרבה. בסדר לאירועי אנליטיקס, נורא לתשלומים.</blockquote>
<p>מה בדיוק יכול להשתבש בין שתי טרנזקציות?</p>`
      }
    },
    {
      h: { en: "Five ways to get in each other's way", he: "חמש דרכים להפריע זה לזה" },
      body: {
        en: `<p>Call the two transactions T1 and T2. The problems have names, and it helps to see each one as a tiny story:</p>
<ul>
<li><strong>Dirty read</strong>: T1 reads a change that T2 <em>hasn't committed</em>. T2 rolls back, and T1 has acted on data that never existed.</li>
<li><strong>Non-repeatable read</strong>: T1 reads row X and gets 100. T2 commits X = 50. T1 reads the same row again and gets 50.</li>
<li><strong>Phantom read</strong>: T1 runs <code>SELECT count(*) WHERE status='open'</code> and gets 10. T2 inserts a new open row. T1 asks again and gets 11.</li>
<li><strong>Lost update</strong>: both read a balance of 100, both calculate 100 + 10, both write. The result is 110 and not 120.</li>
<li><strong>Write skew</strong>: two doctors who are on call each check "are at least 2 of us on call?", both see yes, and both go off call. Now there are zero. They wrote to different rows, so nothing collided.</li>
</ul>
<p>The fourth story is our ticket. It's the one developers meet most, because reading, calculating in the application and writing back is such a natural way to code.</p>
<p>There are three ways out. Let the database do the arithmetic in one atomic statement (<code>SET balance = balance + 10</code>), which is the best choice when it's possible. When you must calculate in the application, lock the row while you do, with <code>SELECT ... FOR UPDATE</code>. Or don't lock, and check at the end that nobody was faster (<code>WHERE version = 7</code>), which is called optimistic locking and fits when collisions are rare.</p>
<p>Those are fixes for one place in the code. Could we tell the database to prevent such things everywhere?</p>`,
        he: `<p>נקרא לשתי הטרנזקציות T1 ו-T2. לבעיות יש שמות, וכדאי לראות כל אחת כסיפור קטן:</p>
<ul>
<li><strong>Dirty read</strong>: הטרנזקציה T1 קוראת שינוי ש-T2 <em>עוד לא עשתה לו commit</em>. T2 עושה rollback, ו-T1 פעלה לפי data שמעולם לא היה קיים.</li>
<li><strong>Non-repeatable read</strong>: הטרנזקציה T1 קוראת את שורה X ומקבלת 100. T2 עושה commit ל-X = 50. T1 קוראת שוב את אותה שורה ומקבלת 50.</li>
<li><strong>Phantom read</strong>: הטרנזקציה T1 מריצה <code>SELECT count(*) WHERE status='open'</code> ומקבלת 10. T2 מכניסה שורה פתוחה חדשה. T1 שואלת שוב ומקבלת 11.</li>
<li><strong>Lost update</strong>: שתיהן קוראות balance של 100, שתיהן מחשבות 100 + 10, שתיהן כותבות. התוצאה היא 110 ולא 120.</li>
<li><strong>Write skew</strong>: שני רופאים שהם on-call בודקים "יש לפחות 2 מאיתנו ב-on-call?", שניהם רואים שכן, ושניהם יוצאים. עכשיו יש אפס. הם כתבו לשורות שונות, ולכן שום דבר לא התנגש.</li>
</ul>
<p>הסיפור הרביעי הוא הטיקט שלנו. מפתחים פוגשים אותו הכי הרבה, כי לקרוא, לחשב באפליקציה ולכתוב בחזרה (read-modify-write) זו דרך טבעית כל כך לכתוב קוד.</p>
<p>יש שלוש דרכים החוצה. לתת ל-database לעשות את החשבון ב-update אטומי אחד (<code>SET balance = balance + 10</code>), וזו הבחירה הטובה ביותר כשאפשר. כשחייבים לחשב באפליקציה, נועלים את השורה בינתיים עם <code>SELECT ... FOR UPDATE</code>. או שלא נועלים, ובודקים בסוף שאף אחד לא הקדים אותנו (<code>WHERE version = 7</code>). לזה קוראים optimistic locking, וזה מתאים כשהתנגשויות נדירות.</p>
<p>אלה תיקונים למקום אחד בקוד. אפשר להגיד ל-database למנוע דברים כאלה בכל מקום?</p>`
      }
    },
    {
      h: { en: "How much should they see of each other?", he: "כמה הן צריכות לראות זו מזו?" },
      body: {
        en: `<p>The setting is called the <strong>isolation level</strong>. Each level down the table closes one more hole:</p>
<table>
<tr><th>Level</th><th>Dirty</th><th>Non-repeatable</th><th>Phantom</th></tr>
<tr><td>Read Uncommitted</td><td>possible</td><td>possible</td><td>possible</td></tr>
<tr><td>Read Committed</td><td>no</td><td>possible</td><td>possible</td></tr>
<tr><td>Repeatable Read</td><td>no</td><td>no</td><td>possible*</td></tr>
<tr><td>Serializable</td><td>no</td><td>no</td><td>no</td></tr>
</table>
<p>Check where your database stands, because you've probably never set it. The default in <strong>Postgres is Read Committed</strong>, and in <strong>MySQL InnoDB it's Repeatable Read</strong>. Under Read Committed, the bug from our ticket is allowed.</p>
<p>The asterisk is a warning that the same name doesn't mean the same behaviour. In Postgres, Repeatable Read (snapshot isolation) blocks phantoms as well. InnoDB uses gap and next-key locks to prevent many of them. Neither one prevents write skew. Only Serializable does.</p>
<p>So why not use Serializable everywhere? Because it has to say no sometimes. Postgres watches for dangerous combinations (the mechanism is called SSI) and aborts one of the transactions with <code>ERROR: could not serialize access</code> (SQLSTATE 40001). Your code <strong>must retry</strong>. That's the deal: you get correctness, and you pay with retries.</p>
<p>The table hides one thing. Even at the lowest levels, two writers can't change the same row at once. Something makes the second one wait.</p>`,
        he: `<p>ההגדרה הזו נקראת <strong>isolation level</strong>. כל רמה נוספת בטבלה סוגרת עוד חור:</p>
<table>
<tr><th>Level</th><th>Dirty</th><th>Non-repeatable</th><th>Phantom</th></tr>
<tr><td>Read Uncommitted</td><td>אפשרי</td><td>אפשרי</td><td>אפשרי</td></tr>
<tr><td>Read Committed</td><td>לא</td><td>אפשרי</td><td>אפשרי</td></tr>
<tr><td>Repeatable Read</td><td>לא</td><td>לא</td><td>אפשרי*</td></tr>
<tr><td>Serializable</td><td>לא</td><td>לא</td><td>לא</td></tr>
</table>
<p>בדוק איפה ה-database שלך עומד, כי כנראה אף פעם לא הגדרת את זה. ברירת המחדל ב-<strong>Postgres היא Read Committed</strong>, וב-<strong>MySQL InnoDB היא Repeatable Read</strong>. תחת Read Committed, הבאג מהטיקט שלנו מותר.</p>
<p>הכוכבית היא אזהרה שאותו שם לא אומר אותה התנהגות. ב-Postgres, גם phantoms נחסמים ב-Repeatable Read (שהוא snapshot isolation). InnoDB משתמש ב-gap/next-key locks כדי למנוע הרבה מהם. אף אחד מהם לא מונע write skew. רק Serializable מונע.</p>
<p>אז למה לא להשתמש ב-Serializable בכל מקום? כי לפעמים הוא חייב להגיד לא. Postgres מחפש צירופים מסוכנים (המנגנון נקרא SSI) ועושה abort לאחת הטרנזקציות עם <code>ERROR: could not serialize access</code> (SQLSTATE 40001). הקוד שלך <strong>חייב לעשות retry</strong>. זה הדיל: מקבלים נכונות, ומשלמים ב-retries.</p>
<p>הטבלה מסתירה דבר אחד. גם ברמות הנמוכות, שני כותבים לא יכולים לשנות את אותה שורה בבת אחת. משהו גורם לשני לחכות.</p>`
      }
    },
    {
      h: { en: "Waiting, and waiting forever", he: "לחכות, ולחכות לנצח" },
      body: {
        en: `<p>That something is a <strong>row lock</strong>. The first writer takes it, and the second waits until the first commits. <code>SELECT ... FOR UPDATE</code> takes the lock explicitly, before you write. A useful variation is <code>FOR UPDATE SKIP LOCKED</code>: workers that take jobs from a table skip the rows that others hold, instead of queueing behind them. That's how you build a job queue on Postgres.</p>
<p>Waiting is fine as long as somebody finishes. Now let T1 lock row A and ask for B, while T2 locks B and asks for A. Each waits for the other, and neither will ever finish. This is a <strong>deadlock</strong>. The database finds the circle (Postgres checks after <code>deadlock_timeout</code> = 1 s) and kills one of them with <code>ERROR: deadlock detected</code>.</p>
<p>To prevent it, <strong>lock in a consistent order</strong>, for example always the lower account id first. If everyone goes in the same direction, no circle can form. Keep transactions short as well, and never hold one open while you call an external API.</p>
<blockquote>⚠️ Production tip: in Postgres, set <code>lock_timeout</code> (e.g. 5s) and <code>idle_in_transaction_session_timeout</code>. One forgotten session that is "idle in transaction" can hold locks for hours, and it blocks the cleanup by VACUUM, which causes bloat in the whole database.</blockquote>
<p>Notice that we've only spoken about writers. What about someone who just reads a row that is locked?</p>`,
        he: `<p>המשהו הזה הוא <strong>row lock</strong>. הכותב הראשון לוקח אותו, והשני מחכה עד שהראשון עושה commit. <code>SELECT ... FOR UPDATE</code> לוקח את ה-lock במפורש, עוד לפני הכתיבה. וריאציה שימושית היא <code>FOR UPDATE SKIP LOCKED</code>: עובדים (workers) שלוקחים משימות מטבלה מדלגים על שורות שאחרים מחזיקים, במקום לעמוד מאחוריהם בתור. ככה בונים job queue מעל Postgres.</p>
<p>לחכות זה בסדר כל עוד מישהו מסיים. עכשיו תן ל-T1 לנעול את שורה A ולבקש את B, בזמן ש-T2 נועלת את B ומבקשת את A. כל אחת מחכה לשנייה, ואף אחת לא תסיים לעולם. זה <strong>deadlock</strong>. ה-database מוצא את המעגל (Postgres בודק אחרי <code>deadlock_timeout</code> = שנייה) והורג אחת מהן עם <code>ERROR: deadlock detected</code>.</p>
<p>כדי למנוע את זה <strong>נועלים בסדר עקבי</strong>, למשל תמיד את החשבון עם ה-id הנמוך קודם. אם כולם הולכים באותו כיוון, לא יכול להיווצר מעגל. שומרים גם על טרנזקציות קצרות, ואף פעם לא מחזיקים טרנזקציה פתוחה בזמן קריאה ל-API חיצוני.</p>
<blockquote>⚠️ טיפ לפרודקשן: ב-Postgres הגדר <code>lock_timeout</code> (למשל 5s) ו-<code>idle_in_transaction_session_timeout</code>. session אחד שנשכח במצב "idle in transaction" יכול להחזיק locks שעות, והוא חוסם את הניקוי של VACUUM, מה שגורם ל-bloat בכל ה-database.</blockquote>
<p>שים לב שדיברנו רק על כותבים. מה עם מי שרק קורא שורה נעולה?</p>`
      }
    },
    {
      h: { en: "Why readers don't wait", he: "למה קוראים לא מחכים" },
      body: {
        en: `<p>They don't wait at all, and the reason is a clever idea called <strong>Multi-Version Concurrency Control</strong> (MVCC), used by Postgres, MySQL InnoDB and Oracle. An UPDATE doesn't erase the old row. It creates a new <em>version</em> next to it. Each transaction reads from a <strong>snapshot</strong>: the versions that were committed when it started (Repeatable Read), or when the current statement started (Read Committed).</p>
<p>So a long report sees one consistent picture while writers carry on, and nobody blocks anybody. It also explains our ticket: both transfers read from a snapshot in which the balance was still 100.</p>
<p>The bill comes later, because old versions pile up. Postgres clears them with <strong>VACUUM</strong> (usually autovacuum), and InnoDB purges its undo log. But a version can be removed only when no snapshot needs it. A transaction that stays open for 6 hours pins everything newer than itself: dead tuples accumulate, and queries slow down. In Postgres, vacuum also prevents <em>transaction ID wraparound</em>, which in the worst case makes the database refuse writes until it's vacuumed.</p>
<p>Back to the ticket for the last time. The fix is one line: <code>balance = balance + 10</code> instead of read, add and write. The two transfers now queue on the row lock, and the second adds its 10 to 110.</p>
<p>Take three things with you. Transactions protect you from crashes by default, but not from each other. When you calculate from a value you've read, ask who else might be reading it. And keep transactions short, for the sake of the locks and the vacuum. Next comes what happens to a commit after it leaves the server, in <a href="#/lesson/db-replication">replication</a>.</p>`,
        he: `<p>הם לא מחכים בכלל, והסיבה היא רעיון חכם שנקרא <strong>Multi-Version Concurrency Control</strong> (בקיצור MVCC), שבו משתמשים Postgres, MySQL InnoDB ו-Oracle. UPDATE לא מוחק את השורה הישנה. הוא יוצר לידה <em>גרסה</em> חדשה. כל טרנזקציה קוראת מ-<strong>snapshot</strong>: הגרסאות שעברו commit כשהיא התחילה (Repeatable Read), או כשה-statement הנוכחי התחיל (Read Committed).</p>
<p>כך דוח ארוך רואה תמונה אחת עקבית בזמן שהכותבים ממשיכים, ואף אחד לא חוסם אף אחד. זה גם מסביר את הטיקט: שתי ההעברות קראו מ-snapshot שבו היתרה עדיין הייתה 100.</p>
<p>החשבון מגיע אחר כך, כי גרסאות ישנות נערמות. Postgres מנקה אותן עם <strong>VACUUM</strong> (בדרך כלל autovacuum), ו-InnoDB עושה purge ל-undo log. אבל אפשר למחוק גרסה רק כשאף snapshot לא צריך אותה. טרנזקציה שנשארת פתוחה 6 שעות מונעת ניקוי של כל מה שחדש ממנה: dead tuples נערמים, וה-queries מאטים. ב-Postgres ה-vacuum מונע גם <em>transaction ID wraparound</em>, שבמקרה הגרוע גורם ל-database לסרב לכתיבות עד שעושים vacuum.</p>
<p>חזרה לטיקט בפעם האחרונה. התיקון הוא שורה אחת: <code>balance = balance + 10</code> במקום לקרוא, לחבר ולכתוב. שתי ההעברות עומדות עכשיו בתור על ה-row lock, והשנייה מוסיפה את ה-10 שלה ל-110.</p>
<p>קח איתך שלושה דברים. טרנזקציות מגינות עליך מקריסות כברירת מחדל, אבל לא זו מפני זו. כשאתה מחשב לפי ערך שקראת, שאל מי עוד אולי קורא אותו עכשיו. ושמור על טרנזקציות קצרות, גם בשביל ה-locks וגם בשביל ה-vacuum. בשיעור הבא נראה מה קורה ל-commit אחרי שהוא יוצא מהשרת: <a href="#/lesson/db-replication">replication</a>.</p>`
      }
    }
  ],
  diagram: `  Deadlock:
     T1: LOCK row A ----------> wants row B  (waits for T2)
                                    ^   |
                                    |   v
     T2: LOCK row B ----------> wants row A  (waits for T1)
     => cycle detected -> DB aborts one: "ERROR: deadlock detected"

  MVCC:
     row id=1:  v1 (balance=100, xmin=500)  <- snapshot taken at xid 510 sees this
                v2 (balance= 50, xmin=520)  <- snapshot taken at xid 530 sees this
     VACUUM removes v1 once no snapshot older than 520 exists`,
  handsOn: [
    { cmd: "psql -c \"SHOW default_transaction_isolation;\"", what: { en: "Check your DB's default isolation level (Postgres: read committed).", he: "בודקים את ה-isolation level הדיפולטי (ב-Postgres: read committed)." } },
    { cmd: "# Terminal 1: BEGIN; UPDATE accounts SET balance=0 WHERE id=1;\n# Terminal 2: SELECT balance FROM accounts WHERE id=1;   -- old value, no dirty read\n# Terminal 2: UPDATE accounts SET balance=5 WHERE id=1;  -- blocks until T1 commits", what: { en: "Open two psql sessions and watch MVCC (read sees old version) and row locks (writer waits).", he: "פותחים שני sessions של psql ורואים MVCC (קריאה רואה גרסה ישנה) ו-row locks (כותב מחכה)." } },
    { cmd: "psql -c \"SELECT pid, state, now()-xact_start AS age, query FROM pg_stat_activity WHERE state <> 'idle' ORDER BY age DESC;\"", what: { en: "Find long-running and idle-in-transaction sessions — the usual suspects for lock pileups and bloat.", he: "מוצאים sessions ארוכים ו-idle in transaction — החשודים הרגילים בהצטברות locks וב-bloat." } }
  ],
  mnemonic: {
    en: "Anomalies by severity: \"Dirty, Non-repeat, Phantom\" = \"DNP: Do Not Peek\". Each isolation level removes one more peek, left to right.",
    he: "האנומליות לפי חומרה: \"Dirty, Non-repeat, Phantom\" = \"DNP: Do Not Peek\" — אל תציץ. כל isolation level מוריד עוד הצצה אחת, משמאל לימין."
  },
  pitfalls: [
    { en: "Read-modify-write in application code (read balance, add in Python, write back) under Read Committed → lost updates. Use atomic SQL or FOR UPDATE.", he: "Read-modify-write בקוד האפליקציה (קוראים balance, מחברים ב-Python, כותבים חזרה) תחת Read Committed ← lost updates. משתמשים ב-SQL אטומי או FOR UPDATE." },
    { en: "Calling an HTTP API inside a DB transaction: the API takes 30 s, your row locks are held for 30 s, and everything queues behind them.", he: "לקרוא ל-HTTP API בתוך טרנזקציה: ה-API לוקח 30 שניות, ה-row locks מוחזקים 30 שניות, והכול נערם מאחוריהם." },
    { en: "Switching to SERIALIZABLE without adding retry logic — users now see random 40001 errors.", he: "לעבור ל-SERIALIZABLE בלי להוסיף retry — עכשיו המשתמשים רואים שגיאות 40001 אקראיות." },
    { en: "Assuming the same isolation level name means the same behavior across Postgres and MySQL. It doesn't — read the docs for your engine.", he: "להניח שאותו שם של isolation level אומר אותה התנהגות ב-Postgres וב-MySQL. זה לא — קרא את התיעוד של המנוע שלך." }
  ],
  interview: [
    {
      q: { en: "How would you prevent two users from booking the last seat?", he: "איך מונעים משני משתמשים להזמין את המושב האחרון?" },
      a: {
        en: "Make the check-and-write atomic: a conditional update (UPDATE seats SET booked_by = $1 WHERE id = $2 AND booked_by IS NULL, then check rows affected = 1), or SELECT ... FOR UPDATE in a transaction, or a UNIQUE constraint on (flight, seat) in the bookings table so the DB rejects the duplicate. Optimistic locking with a version column also works.",
        he: "הופכים את ה\"בדוק-וכתוב\" לאטומי: update מותנה (UPDATE seats SET booked_by = $1 WHERE id = $2 AND booked_by IS NULL, ובודקים ש-rows affected = 1), או SELECT ... FOR UPDATE בתוך טרנזקציה, או UNIQUE constraint על (flight, seat) בטבלת ההזמנות כך שה-DB ידחה את הכפילות. גם optimistic locking עם עמודת version עובד."
      }
    },
    {
      q: { en: "What is MVCC and what's its main operational cost?", he: "מה זה MVCC ומה המחיר התפעולי העיקרי שלו?" },
      a: {
        en: "Each write creates a new row version; readers use snapshots so they don't block writers. The cost is garbage: dead versions must be vacuumed/purged, and long-running transactions prevent cleanup, causing bloat and slower queries.",
        he: "כל כתיבה יוצרת גרסה חדשה של השורה; קוראים משתמשים ב-snapshots ולכן לא חוסמים כותבים. המחיר הוא זבל: צריך לעשות vacuum/purge לגרסאות מתות, וטרנזקציות ארוכות מונעות ניקוי — מה שגורם ל-bloat ול-queries איטיים יותר."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Two requests each run: SELECT stock → 1; UPDATE SET stock = 0; both succeed and two units are sold. Which anomaly?", he: "שתי בקשות מריצות: SELECT stock ← 1; UPDATE SET stock = 0; שתיהן מצליחות ונמכרו שתי יחידות. איזו אנומליה?" },
      options: [
        { en: "Dirty read", he: "Dirty read" },
        { en: "Lost update", he: "Lost update" },
        { en: "Phantom read", he: "Phantom read" },
        { en: "Deadlock", he: "Deadlock" }
      ],
      answer: 1,
      explain: { en: "Classic read-modify-write race: both read the same value and overwrite. Use UPDATE ... SET stock = stock - 1 WHERE stock > 0.", he: "מרוץ read-modify-write קלאסי: שתיהן קוראות אותו ערך ודורסות. משתמשים ב-UPDATE ... SET stock = stock - 1 WHERE stock > 0." }
    },
    {
      q: { en: "Default isolation level in PostgreSQL?", he: "מה ה-isolation level הדיפולטי ב-PostgreSQL?" },
      options: [
        { en: "Serializable", he: "Serializable" },
        { en: "Repeatable Read", he: "Repeatable Read" },
        { en: "Read Committed", he: "Read Committed" },
        { en: "Read Uncommitted", he: "Read Uncommitted" }
      ],
      answer: 2,
      explain: { en: "Postgres defaults to Read Committed; MySQL InnoDB defaults to Repeatable Read. (Postgres treats Read Uncommitted as Read Committed anyway.)", he: "Postgres דיפולטי ב-Read Committed; MySQL InnoDB ב-Repeatable Read. (Postgres ממילא מתייחס ל-Read Uncommitted כמו ל-Read Committed.)" }
    },
    {
      q: { en: "Best way to reduce deadlocks between transfer transactions?", he: "מה הדרך הכי טובה לצמצם deadlocks בין טרנזקציות של העברות?" },
      options: [
        { en: "Always lock accounts in a consistent order (e.g. by id)", he: "תמיד לנעול חשבונות בסדר עקבי (למשל לפי id)" },
        { en: "Increase deadlock_timeout to 60 s", he: "להגדיל את deadlock_timeout ל-60 שניות" },
        { en: "Use Read Uncommitted", he: "להשתמש ב-Read Uncommitted" },
        { en: "Add more indexes", he: "להוסיף עוד indexes" }
      ],
      answer: 0,
      explain: { en: "Deadlocks need a cycle; a global lock order makes cycles impossible. A longer timeout just makes deadlocks hurt longer.", he: "Deadlock צריך מעגל; סדר נעילה גלובלי הופך מעגל לבלתי אפשרי. timeout ארוך יותר רק גורם ל-deadlock לכאוב יותר זמן." }
    },
    {
      q: { en: "Your Postgres tables keep bloating despite autovacuum. Most likely cause?", he: "הטבלאות ב-Postgres ממשיכות להתנפח למרות autovacuum. מה הסיבה הכי סבירה?" },
      options: [
        { en: "Too many indexes", he: "יותר מדי indexes" },
        { en: "Isolation level is Read Committed", he: "ה-isolation level הוא Read Committed" },
        { en: "Disk is SSD instead of HDD", he: "הדיסק SSD ולא HDD" },
        { en: "A long-running or idle-in-transaction session is holding an old snapshot", he: "session ארוך או idle in transaction מחזיק snapshot ישן" }
      ],
      answer: 3,
      explain: { en: "Vacuum can't remove versions that an old snapshot might still need. Find it in pg_stat_activity and kill it; set idle_in_transaction_session_timeout.", he: "Vacuum לא יכול למחוק גרסאות ש-snapshot ישן עוד עלול להצטרך. מוצאים אותו ב-pg_stat_activity והורגים; מגדירים idle_in_transaction_session_timeout." }
    }
  ],
  related: ["db-indexes", "db-replication", "db-cap"]
});

INFRA.lessons.push({
  id: "db-replication",
  track: "data",
  order: 4,
  icon: "🪞",
  level: 2,
  minutes: 14,
  title: { en: "Replication: Primaries, Replicas & Lag", he: "Replication: primary, replicas ו-lag" },
  tldr: {
    en: "Replication copies every write from a primary to replicas for read scaling and failover; the price is lag (async) or latency (sync), and failover is where the dragons live.",
    he: "Replication מעתיק כל כתיבה מה-primary ל-replicas בשביל scale של קריאות ו-failover; המחיר הוא lag (async) או latency (sync), ו-failover זה המקום שבו גרים הדרקונים."
  },
  intro: {
    en: `<p>A customer changes their name in the profile page and clicks Save. The page reloads and shows the old name. They save again, and this time it works. By the time support opens the ticket, everything looks fine, and the developer closes it as "can't reproduce".</p>
<p>There's no bug in the save. The write went to one server and the read came from another, which was half a second behind. As soon as you keep your data on more than one machine, this kind of thing becomes part of your life. In this lesson we'll see how the copies are made, what "committed" means when there are several, and what happens on the day when the main server dies.</p>`,
    he: `<p>לקוח משנה את השם שלו בעמוד הפרופיל ולוחץ "שמור". הדף נטען מחדש ומציג את השם הישן. הוא שומר שוב, והפעם זה עובד. עד שהתמיכה פותחת את הטיקט הכול נראה תקין, והמפתח סוגר אותו עם "לא מצליח לשחזר".</p>
<p>אין באג בשמירה. הכתיבה הלכה לשרת אחד, והקריאה הגיעה משרת אחר, שהיה חצי שנייה מאחור. ברגע שמחזיקים את ה-data על יותר ממכונה אחת, דברים כאלה הם חלק מהחיים. בשיעור הזה נראה איך נוצרים העותקים, מה אומר "committed" כשיש כמה מהם, ומה קורה ביום שבו השרת הראשי מת.</p>`
  },
  analogy: {
    en: "The primary is a teacher writing on the board; replicas are students copying into notebooks. Ask a student a question and they might be one line behind. If the teacher faints, a student takes over — but if two students both think they're the new teacher, the class gets two contradicting lessons. That's split brain.",
    he: "ה-primary הוא מורה שכותבת על הלוח; ה-replicas הם תלמידים שמעתיקים למחברת. שואלים תלמיד — הוא אולי שורה אחת מאחור. אם המורה מתעלפת, תלמיד מחליף אותה — אבל אם שני תלמידים חושבים שהם המורה החדשה, הכיתה מקבלת שני שיעורים סותרים. זה split brain."
  },
  sections: [
    {
      h: { en: "Copying the diary, not the house", he: "מעתיקים את היומן, לא את הבית" },
      body: {
        en: `<p>How do you keep a second database identical to the first? You could copy the files again and again, but there's a better source. Every write is recorded in a log before anything else happens. In Postgres it's the <strong>WAL</strong>, in MySQL the <strong>binlog</strong>, and in MongoDB the <strong>oplog</strong>. The server that accepts the writes is the <strong>primary</strong>. The others, the <strong>replicas</strong>, read its log as a stream and repeat every step, so they end up with the same data.</p>
<p>Postgres can do this in two ways. <em>Physical</em> streaming replication sends the WAL byte by byte, so the replica is an exact, read-only copy. <em>Logical</em> replication sends row changes. It's more flexible: the two sides can run different major versions, you can copy only some of the tables, or send the changes to Kafka (CDC, with a tool such as Debezium).</p>
<p>The copies give you four things:</p>
<ul>
<li><strong>High availability</strong>: if the primary dies, you promote a replica.</li>
<li><strong>Read scaling</strong>: reports, search indexing and read-heavy endpoints move to the replicas.</li>
<li><strong>Closer data</strong>: a replica in eu-west answers European reads in 5 ms instead of 90 ms.</li>
<li><strong>Backups</strong> that don't load the primary.</li>
</ul>
<p>What they don't give you is more <em>writes</em>. Every replica still has to apply every single write.</p>
<p>Now a small question with large consequences: when the primary says "saved", who has the data?</p>`,
        he: `<p>איך שומרים על database שני זהה לראשון? אפשר להעתיק את הקבצים שוב ושוב, אבל יש מקור טוב יותר. כל כתיבה נרשמת ב-log לפני כל דבר אחר. ב-Postgres זה ה-<strong>WAL</strong>, ב-MySQL זה ה-<strong>binlog</strong>, וב-MongoDB זה ה-<strong>oplog</strong>. השרת שמקבל את הכתיבות הוא ה-<strong>primary</strong>. האחרים, ה-<strong>replicas</strong>, קוראים את ה-log שלו כזרם וחוזרים על כל צעד, וכך מגיעים לאותו data.</p>
<p>Postgres יודע לעשות את זה בשתי דרכים. Streaming replication <em>פיזי</em> שולח את ה-WAL בייט אחרי בייט, ולכן ה-replica הוא עותק מדויק, read-only. replication <em>לוגי</em> שולח שינויים של שורות. הוא גמיש יותר: שני הצדדים יכולים להריץ major versions שונות, אפשר להעתיק רק חלק מהטבלאות, או לשלוח את השינויים ל-Kafka (מה שנקרא CDC, עם כלי כמו Debezium).</p>
<p>העותקים נותנים ארבעה דברים:</p>
<ul>
<li><strong>High availability</strong>: אם ה-primary מת, עושים promote ל-replica.</li>
<li><strong>Scale לקריאות</strong>: דוחות, אינדוקס לחיפוש ו-endpoints כבדי קריאה עוברים ל-replicas.</li>
<li><strong>קרבה גיאוגרפית</strong>: replica ב-eu-west עונה על קריאות מאירופה ב-5 ms במקום 90 ms.</li>
<li><strong>גיבויים</strong> (backup) בלי להעמיס על ה-primary.</li>
</ul>
<p>מה שהם לא נותנים הוא יותר <em>כתיבות</em>. כל replica עדיין צריך להריץ כל כתיבה.</p>
<p>ועכשיו שאלה קטנה עם השלכות גדולות: כשה-primary אומר "נשמר", אצל מי ה-data נמצא?</p>`
      }
    },
    {
      h: { en: "Who has the data when you hear \"saved\"?", he: "אצל מי ה-data כשאומרים לך \"נשמר\"?" },
      body: {
        en: `<p>In <strong>asynchronous</strong> replication, which is the default in Postgres and MySQL, the answer is "only the primary". It commits locally, answers the client immediately, and the replicas catch up a moment later. It's fast. But if the primary dies in that moment, writes that the user saw as committed are <strong>lost</strong> after the failover. In the language of disaster recovery, RPO > 0.</p>
<p>In <strong>synchronous</strong> replication, the primary waits until at least one replica confirms, and only then answers. A failover to that replica loses nothing. You pay for it on every commit with a network round trip: ~0.5-2 ms inside a region, 30-100 ms across regions. And if the only synchronous replica is down, writes <em>stall</em>. That's why Postgres lets you name two and wait for either, with <code>synchronous_standby_names = 'ANY 1 (r1, r2)'</code>.</p>
<p>MySQL has a middle ground called <strong>semi-sync</strong>. It waits until a replica <em>receives</em> the event, but not until it applies it.</p>
<blockquote>💡 Real world: AWS sells both kinds. RDS Multi-AZ replicates synchronously to a standby in another AZ, which is why a failover loses no committed data. RDS read replicas are asynchronous. They are two features for two jobs.</blockquote>
<p>Most of the replicas you'll read from are asynchronous, then. Let's return to the customer whose name went back.</p>`,
        he: `<p>ב-replication <strong>אסינכרוני</strong> (asynchronous), שהוא ברירת המחדל ב-Postgres וב-MySQL, התשובה היא "רק אצל ה-primary". הוא עושה commit מקומי, עונה ללקוח מיד, וה-replicas משלימים רגע אחר כך. זה מהיר. אבל אם ה-primary מת ברגע הזה, כתיבות שהמשתמש כבר ראה כמאושרות <strong>הולכות לאיבוד</strong> אחרי ה-failover. בשפה של disaster recovery: RPO > 0.</p>
<p>ב-replication <strong>סינכרוני</strong> (synchronous), ה-primary מחכה עד שלפחות replica אחד מאשר, ורק אז עונה ל-COMMIT. ב-failover ל-replica הזה לא מאבדים כלום. משלמים על זה בכל commit, בהלוך-חזור ברשת: 0.5-2 ms בתוך region, ו-30-100 ms בין regions. ואם ה-replica הסינכרוני היחיד למטה, הכתיבות <em>נתקעות</em>. לכן Postgres מאפשר לרשום שניים ולחכות לאחד מהם, עם <code>synchronous_standby_names = 'ANY 1 (r1, r2)'</code>.</p>
<p>ב-MySQL יש דרך אמצע שנקראת <strong>semi-sync</strong>. היא מחכה שה-replica <em>יקבל</em> את האירוע, אבל לא שיריץ אותו.</p>
<blockquote>💡 מהשטח: AWS מוכרים את שני הסוגים. RDS Multi-AZ משכפל באופן סינכרוני ל-standby ב-AZ אחר, ולכן failover לא מאבד data שאושר. ה-read replicas של RDS הם אסינכרוניים (async). אלה שני פיצ'רים לשתי משימות.</blockquote>
<p>כלומר, רוב ה-replicas שתקרא מהם הם אסינכרוניים. בוא נחזור ללקוח שהשם שלו חזר אחורה.</p>`
      }
    },
    {
      h: { en: "The name that went back in time", he: "השם שחזר אחורה בזמן" },
      body: {
        en: `<p>The distance between a replica and its primary is called <strong>replication lag</strong>. Usually it's a few milliseconds. A big batch update, a long query on the replica or a slow disk can stretch it to seconds or minutes. The customer's write went to the primary, the reload was served by a replica, and the replica hadn't reached that write yet.</p>
<p>What the customer expects has a name: <strong>read-your-writes consistency</strong>. Everyone else may see the new name a second later, but the person who changed it must see it immediately. There are three common ways to provide it:</p>
<ul>
<li>After a user writes, send that user's reads to the primary for N seconds (sticky-to-primary). It's the simplest.</li>
<li>Remember the position of the write in the log (LSN in Postgres, GTID in MySQL), and read only from a replica that has passed it. It's more precise and more work.</li>
<li>Read the things that must never be stale, such as balances and permissions, from the primary always.</li>
</ul>
<p>Whichever you choose, measure the lag. In Postgres, run <code>SELECT now() - pg_last_xact_replay_timestamp();</code> on the replica, or look at <code>pg_stat_replication.replay_lag</code> on the primary. In MySQL, <code>SHOW REPLICA STATUS</code> has a field called <code>Seconds_Behind_Source</code>. Alert when it passes what your product can tolerate, for example > 30 s.</p>
<p>Lag is a daily annoyance. The next problem comes once a year, usually at night.</p>`,
        he: `<p>המרחק בין replica ל-primary שלו נקרא <strong>replication lag</strong>. בדרך כלל הוא כמה מילישניות. batch update גדול, query ארוך על ה-replica או דיסק איטי יכולים למתוח אותו לשניות או לדקות. הכתיבה של הלקוח הלכה ל-primary, הטעינה מחדש הגיעה מ-replica, וה-replica עוד לא הגיע לכתיבה הזו.</p>
<p>למה שהלקוח מצפה לו יש שם: <strong>read-your-writes consistency</strong>. כל האחרים יכולים לראות את השם החדש שנייה אחר כך, אבל מי ששינה אותו חייב לראות אותו מיד. יש שלוש דרכים נפוצות לתת את זה:</p>
<ul>
<li>אחרי שמשתמש כותב, שולחים את הקריאות שלו ל-primary למשך N שניות (sticky-to-primary). זו הדרך הפשוטה ביותר.</li>
<li>זוכרים את המיקום של הכתיבה ב-log (ב-Postgres זה LSN, וב-MySQL זה GTID), וקוראים רק מ-replica שכבר עבר אותו. זה מדויק יותר, ודורש יותר עבודה.</li>
<li>דברים שאסור שיהיו ישנים, כמו יתרות והרשאות, קוראים תמיד מה-primary.</li>
</ul>
<p>בכל מקרה, מודדים את ה-lag. ב-Postgres מריצים <code>SELECT now() - pg_last_xact_replay_timestamp();</code> על ה-replica, או מסתכלים על <code>pg_stat_replication.replay_lag</code> ב-primary. ב-MySQL יש בפלט של <code>SHOW REPLICA STATUS</code> שדה בשם <code>Seconds_Behind_Source</code>. מתריעים כשהוא עובר את מה שהמוצר יכול לסבול, למשל > 30 שניות.</p>
<p>ה-lag הוא מטרד יומיומי. הבעיה הבאה מגיעה פעם בשנה, בדרך כלל בלילה.</p>`
      }
    },
    {
      h: { en: "Is it really dead?", he: "הוא באמת מת?" },
      body: {
        en: `<p>When the primary dies, something has to take its place. A <strong>failover</strong> has five steps: notice that the primary is dead → pick the replica that is most up to date → promote it → point the clients at it (DNS, a virtual IP (VIP) or a proxy) → make sure the old one can't come back as a primary, which is called fencing. Patroni does it for Postgres, using etcd or Consul to elect a leader. MySQL has Orchestrator and Group Replication. In the cloud, RDS Multi-AZ does it for you, typically in 60-120 s.</p>
<p>The hard step is the first one. When a server doesn't answer, is it dead, or is the network between you cut? From the outside, a <strong>network partition</strong> makes a healthy primary look dead. Promote a replica while the old primary still accepts writes, and you have <strong>split brain</strong>: two primaries, two versions of the truth, and somebody who has to merge them by hand.</p>
<p>Three defenses work together. <strong>Quorum</strong>: a leader needs a majority of 3 or 5 votes, so only one side of a cut can win. An odd number of voters keeps that majority clear. <strong>Fencing</strong>, also called STONITH ("shoot the other node in the head"): before the new primary starts, the old one is cut off from its power or storage, or it demotes itself when its lease expires.</p>
<blockquote>⚠️ Production tip: practise failover on a game day. The first time you run it shouldn't be in a real outage at 3 AM. Measure also how long the applications take to reconnect, not only how long the promotion takes.</blockquote>
<p>All this trouble comes from having one primary. So why not have two?</p>`,
        he: `<p>כשה-primary מת, משהו צריך לתפוס את מקומו. ל-<strong>failover</strong> יש חמישה צעדים: שמים לב שה-primary מת ← בוחרים את ה-replica הכי מעודכן ← עושים לו promote ← מפנים אליו את הלקוחות (DNS, כתובת וירטואלית כלומר VIP, או proxy) ← מוודאים שהישן לא יכול לחזור כ-primary, מה שנקרא fencing. ל-Postgres עושה את זה Patroni, עם etcd או Consul לבחירת leader. ל-MySQL יש את Orchestrator ואת Group Replication. בענן, RDS Multi-AZ עושה את זה בשבילך, בדרך כלל תוך 60-120 שניות.</p>
<p>הצעד הקשה הוא הראשון. כששרת לא עונה, הוא מת, או שהרשת ביניכם נקטעה? מבחוץ, <strong>network partition</strong> גורם ל-primary בריא להיראות מת. אם עושים promote ל-replica בזמן שה-primary הישן עדיין מקבל כתיבות, מקבלים <strong>split brain</strong>: שני primaries, שתי גרסאות של האמת, ומישהו שצריך לעשות merge ביד.</p>
<p>שלוש הגנות עובדות ביחד. <strong>Quorum</strong> (או consensus): כדי להיות leader צריך רוב של 3 או 5 קולות, ולכן רק צד אחד של הקטיעה יכול לנצח. מספר אי-זוגי של מצביעים שומר על הרוב ברור. <strong>Fencing</strong>, שנקרא גם STONITH ("Shoot The Other Node In The Head"): לפני שה-primary החדש מתחיל, מנתקים את הישן מהחשמל או מה-storage, או שהוא עושה לעצמו demote כשה-lease שלו פג.</p>
<blockquote>⚠️ טיפ לפרודקשן: תרגל failover ב-game day. הפעם הראשונה שאתה מריץ אותו לא צריכה להיות בתקלה אמיתית בשלוש לפנות בוקר. מדוד גם כמה זמן לוקח לאפליקציות להתחבר מחדש, לא רק כמה זמן לוקח ה-promote.</blockquote>
<p>כל הצרות האלה נובעות מכך שיש primary אחד. אז למה לא שניים?</p>`
      }
    },
    {
      h: { en: "Two primaries on purpose", he: "שני primaries, בכוונה" },
      body: {
        en: `<p><strong>Multi-primary</strong> (multi-master) lets several nodes accept writes, for example one in each region, so that every user writes to a server nearby. It's tempting until you ask one question: a user changes their email in Tel Aviv and in Frankfurt at the same moment. Which one is right?</p>
<p>This is a <strong>write conflict</strong>, and there are three ways to live with it:</p>
<ul>
<li><strong>Last-write-wins</strong> takes the later timestamp. It's simple, but it throws away a write in silence, and clocks drift.</li>
<li><strong>CRDTs</strong> are data types that always merge to the same result, such as counters and sets. They are great where they fit.</li>
<li><strong>Avoiding conflicts</strong> means giving each user or tenant a "home" region, so that every row has one writer.</li>
</ul>
<p>You'll meet these ideas in MySQL Group Replication (in multi-primary mode), Galera, and the global tables of Cassandra and DynamoDB (LWW, last-write-wins). CockroachDB and Spanner take another road. They run a consensus for every range of data, stay strongly consistent, and pay in latency. The rule: use a single primary unless you have a concrete, measured reason not to.</p>
<p>And our "can't reproduce" ticket? Now you can reproduce it: write to the primary, and read from a replica before it catches up. Sending that user's reads to the primary for a few seconds closes it.</p>
<p>Remember that async is fast and forgetful, and sync is slow and faithful. Also remember that a replica copies mistakes as faithfully as data, so a <code>DROP TABLE</code> reaches all of them in milliseconds. What saves you then is a <a href="#/lesson/db-backups">backup</a>. For the theory behind the choice we've been making all along, continue to <a href="#/lesson/db-cap">CAP and consistency</a>.</p>`,
        he: `<p><strong>Multi-primary</strong> (multi-master) מאפשר לכמה nodes לקבל כתיבות, למשל אחד בכל region, כך שכל משתמש כותב לשרת קרוב עם latency נמוך. זה מפתה, עד ששואלים שאלה אחת: משתמש משנה את האימייל שלו בתל אביב ובפרנקפורט באותו רגע. מה נכון?</p>
<p>זה <strong>קונפליקט בכתיבה</strong>, ויש שלוש דרכים לחיות איתו:</p>
<ul>
<li><strong>Last-write-wins</strong> לוקח את ה-timestamp המאוחר. זה פשוט, אבל כתיבה אחת נזרקת בשקט, והשעונים זזים.</li>
<li><strong>CRDTs</strong> הם טיפוסי נתונים שתמיד מתמזגים לאותה תוצאה, כמו מונים וסטים. מעולה איפה שזה מתאים.</li>
<li><strong>להימנע מקונפליקטים</strong> אומר לתת לכל user או tenant ל-region "בית", כך שלכל שורה יש כותב אחד.</li>
</ul>
<p>תפגוש את הרעיונות האלה ב-MySQL Group Replication (במצב multi-primary), ב-Galera, וב-global tables של Cassandra ו-DynamoDB (בשיטת LWW, כלומר last-write-wins). CockroachDB ו-Spanner הולכים בדרך אחרת. הם מריצים consensus לכל range של data, נשארים strongly consistent, ומשלמים ב-latency. הכלל: single-primary, אלא אם יש לך סיבה קונקרטית ומדודה.</p>
<p>ומה עם הטיקט של "לא מצליח לשחזר"? עכשיו אפשר לשחזר אותו: כותבים ל-primary, וקוראים מ-replica לפני שהוא מספיק להשלים. אם שולחים את הקריאות של אותו משתמש ל-primary לכמה שניות, הטיקט נסגר.</p>
<p>זכור ש-async מהיר ושכחן, ו-sync איטי ונאמן. וזכור גם ש-replica מעתיק טעויות באותה נאמנות כמו data, ולכן <code>DROP TABLE</code> מגיע לכולם תוך מילישניות. מה שיציל אותך אז הוא <a href="#/lesson/db-backups">backup</a>. לתיאוריה שמאחורי הבחירה שעשינו לאורך כל השיעור, המשך ל-<a href="#/lesson/db-cap">CAP ו-consistency</a>.</p>`
      }
    }
  ],
  diagram: `          writes                          reads
  app ------------> [ PRIMARY ] ---WAL stream---> [ replica 1 ]  <--- reports
                        |       \\
                        |        \\--WAL stream--> [ replica 2 ]  <--- API reads
                        |
                  sync? waits for ACK          async? returns immediately
                                                  (lag = data at risk)

  Failover:  primary X  ->  leader election (etcd/quorum)  ->  promote replica 1
             -> fence old primary (STONITH)  ->  repoint DNS/proxy`,
  handsOn: [
    { cmd: "psql -c \"SELECT client_addr, state, sync_state, replay_lag FROM pg_stat_replication;\"", what: { en: "On the primary: list replicas, sync/async mode and how far behind they are.", he: "על ה-primary: רשימת replicas, מצב sync/async וכמה הם מפגרים." } },
    { cmd: "psql -h replica -c \"SELECT pg_is_in_recovery(), now() - pg_last_xact_replay_timestamp() AS lag;\"", what: { en: "On a replica: confirm it's a replica and measure lag in time.", he: "על replica: מוודאים שזה replica ומודדים lag בזמן." } },
    { cmd: "mysql -e 'SHOW REPLICA STATUS\\G' | grep -E 'Running|Seconds_Behind'", what: { en: "MySQL: check replication threads are running and the lag.", he: "MySQL: בודקים שה-threads של ה-replication רצים ומה ה-lag." } },
    { cmd: "patronictl -c /etc/patroni.yml list && patronictl -c /etc/patroni.yml switchover", what: { en: "With Patroni: view the cluster and perform a planned, graceful switchover.", he: "עם Patroni: רואים את ה-cluster ומבצעים switchover מתוכנן ומסודר." } }
  ],
  mnemonic: {
    en: "\"Async is fast and forgetful; sync is slow and faithful.\" And for failover: \"Elect, Promote, Fence, Repoint\" — EPFR, \"Every Primary Fears Replacement\".",
    he: "\"Async מהיר ושכחן; sync איטי ונאמן.\" ול-failover: \"Elect, Promote, Fence, Repoint\" — EPFR, \"Every Primary Fears Replacement\" — כל primary מפחד שיחליפו אותו."
  },
  pitfalls: [
    { en: "Sending all reads to replicas without handling lag — users see their own changes 'disappear'.", he: "לשלוח את כל הקריאות ל-replicas בלי לטפל ב-lag — משתמשים רואים את השינויים שלהם \"נעלמים\"." },
    { en: "Treating a replica as a backup. A DROP TABLE replicates to every replica within milliseconds. Replication protects against hardware failure, not human error.", he: "להתייחס ל-replica כאל backup. DROP TABLE משוכפל לכל ה-replicas תוך מילישניות. Replication מגן מפני כשל חומרה, לא מפני טעות אנוש." },
    { en: "Using a single synchronous replica: when it goes down, all writes on the primary hang.", he: "replica סינכרוני יחיד: כשהוא נופל, כל הכתיבות ב-primary נתקעות." },
    { en: "Apps caching the primary's IP or holding stale connections, so they keep hitting the dead/demoted node long after failover.", he: "אפליקציות ששומרות את ה-IP של ה-primary או מחזיקות connections ישנים, וממשיכות לפנות ל-node המת או ה-demoted הרבה אחרי ה-failover." }
  ],
  interview: [
    {
      q: { en: "What's the difference in RPO impact between sync and async replication?", he: "מה ההבדל בהשפעה על RPO בין replication סינכרוני לאסינכרוני?" },
      a: {
        en: "Sync: a commit is acknowledged only after a replica has it, so failover to that replica loses nothing (RPO ≈ 0), at the cost of commit latency and availability coupling. Async: commits return immediately; anything not yet shipped when the primary dies is lost (RPO = current lag).",
        he: "Sync: commit מאושר רק אחרי שה-replica קיבל אותו, אז failover ל-replica הזה לא מאבד כלום (RPO ≈ 0), במחיר של latency ב-commit ותלות בזמינות ה-replica. Async: commits חוזרים מיד; כל מה שלא נשלח כשה-primary מת הולך לאיבוד (RPO = ה-lag הנוכחי)."
      }
    },
    {
      q: { en: "How do you prevent split brain?", he: "איך מונעים split brain?" },
      a: {
        en: "Use quorum-based leader election (etcd/Consul/Raft with an odd number of voters) so only the majority side can elect a primary; use leases so a primary that loses contact with the quorum demotes itself; and fence the old primary (STONITH, revoke network/storage) before promoting a new one.",
        he: "בחירת leader מבוססת quorum (etcd/Consul/Raft עם מספר אי-זוגי של מצביעים) כך שרק צד הרוב יכול לבחור primary; leases כך ש-primary שמאבד קשר עם ה-quorum עושה לעצמו demote; ו-fencing ל-primary הישן (STONITH, ניתוק רשת/storage) לפני promote של חדש."
      }
    }
  ],
  quiz: [
    {
      q: { en: "A user saves a setting and immediately sees the old value. Writes go to the primary, reads to an async replica. What's this?", he: "משתמש שומר הגדרה ומיד רואה את הערך הישן. כתיבות ל-primary, קריאות ל-replica אסינכרוני. מה זה?" },
      options: [
        { en: "A deadlock", he: "Deadlock" },
        { en: "Split brain", he: "Split brain" },
        { en: "Replication lag violating read-your-writes", he: "Replication lag שמפר read-your-writes" },
        { en: "A dirty read", he: "Dirty read" }
      ],
      answer: 2,
      explain: { en: "The replica hasn't replayed the write yet. Route that user's reads to the primary briefly, or wait for the replica to reach the write's LSN/GTID.", he: "ה-replica עוד לא הריץ את הכתיבה. מנתבים את הקריאות של המשתמש ל-primary לזמן קצר, או מחכים שה-replica יגיע ל-LSN/GTID של הכתיבה." }
    },
    {
      q: { en: "Someone runs DELETE FROM orders without WHERE on the primary. What do the replicas give you?", he: "מישהו מריץ DELETE FROM orders בלי WHERE על ה-primary. מה ה-replicas נותנים לך?" },
      options: [
        { en: "Nothing — they replicated the delete within milliseconds", he: "כלום — הם שכפלו את ה-delete תוך מילישניות" },
        { en: "A full copy of the orders you can restore from", he: "עותק מלא של ההזמנות שאפשר לשחזר ממנו" },
        { en: "Automatic rollback of the delete", he: "Rollback אוטומטי של ה-delete" },
        { en: "Protection, because replicas are read-only", he: "הגנה, כי replicas הם read-only" }
      ],
      answer: 0,
      explain: { en: "Replicas faithfully copy mistakes. You need backups + PITR (or a deliberately delayed replica, e.g. recovery_min_apply_delay = '1h').", he: "Replicas מעתיקים טעויות בנאמנות. צריך backups + PITR (או replica מושהה בכוונה, למשל recovery_min_apply_delay = '1h')." }
    },
    {
      q: { en: "Why do HA clusters use 3 (not 2) nodes for leader election?", he: "למה clusters של HA משתמשים ב-3 nodes (ולא 2) לבחירת leader?" },
      options: [
        { en: "To triple read throughput", he: "כדי לשלש את ה-throughput של הקריאות" },
        { en: "So a majority (2 of 3) can still decide during a partition, avoiding split brain", he: "כדי שרוב (2 מתוך 3) עדיין יוכל להחליט בזמן partition, וכך להימנע מ-split brain" },
        { en: "Because Postgres requires exactly 3 replicas", he: "כי Postgres דורש בדיוק 3 replicas" },
        { en: "To make synchronous replication faster", he: "כדי להאיץ replication סינכרוני" }
      ],
      answer: 1,
      explain: { en: "With 2 nodes, a partition leaves 1 vs 1 — no majority, or worse, both promote. With 3, only the side with 2 can win.", he: "עם 2 nodes, partition משאיר 1 מול 1 — אין רוב, או גרוע יותר, שניהם עושים promote. עם 3, רק הצד עם 2 יכול לנצח." }
    },
    {
      q: { en: "Your only synchronous replica crashes. What happens to writes on the primary (strict sync mode)?", he: "ה-replica הסינכרוני היחיד קורס. מה קורה לכתיבות ב-primary (במצב sync קשיח)?" },
      options: [
        { en: "They speed up", he: "הן מואצות" },
        { en: "They're silently dropped", he: "הן נזרקות בשקט" },
        { en: "They go to the replica's disk directly", he: "הן נכתבות ישירות לדיסק של ה-replica" },
        { en: "COMMITs hang waiting for an acknowledgement that never comes", he: "COMMITs נתקעים בהמתנה לאישור שלא מגיע" }
      ],
      answer: 3,
      explain: { en: "That's the availability cost of sync replication. Use 'ANY 1 (r1, r2)' with two candidates so one failure doesn't freeze writes.", he: "זה מחיר הזמינות של replication סינכרוני. משתמשים ב-'ANY 1 (r1, r2)' עם שני מועמדים כך שכשל אחד לא מקפיא כתיבות." }
    }
  ],
  playground: "dr",
  related: ["db-transactions", "db-cap", "db-backups", "rel-bcdr"]
});

INFRA.lessons.push({
  id: "db-sharding",
  track: "data",
  order: 5,
  icon: "🧩",
  level: 3,
  minutes: 15,
  playground: "hashring",
  title: { en: "Partitioning & Sharding", he: "Partitioning ו-sharding" },
  tldr: {
    en: "Sharding splits one dataset across many database servers by a shard key; it scales writes and storage, but a bad key creates hot shards and cross-shard queries, and resharding is open-heart surgery.",
    he: "Sharding מפצל dataset אחד על פני הרבה שרתי DB לפי shard key; זה עושה scale לכתיבות ול-storage, אבל key גרוע יוצר hot shards ו-queries בין shards, ו-resharding זה ניתוח לב פתוח."
  },
  intro: {
    en: `<p>The database server is the biggest one the cloud provider sells. It runs at 90% CPU, almost all of it writes, so read replicas won't help. The disk will be full by summer. In the planning meeting somebody finally says the word: sharding.</p>
<p>It's a real solution, and it's also one that every future feature will pay for. So this lesson does two things. It shows how to split data between servers without creating a new problem, and it shows what to try first, because the best sharding project is often the one you manage to postpone.</p>`,
    he: `<p>שרת ה-database הוא הגדול ביותר שספק הענן מוכר. הוא רץ על 90% CPU, כמעט הכול כתיבות, ולכן read replicas לא יעזרו. הדיסק יתמלא עד הקיץ. בישיבת התכנון מישהו סוף סוף אומר את המילה: sharding.</p>
<p>זה פתרון אמיתי, וזה גם פתרון שכל פיצ'ר עתידי ישלם עליו. לכן השיעור הזה עושה שני דברים. הוא מראה איך לפצל data בין שרתים בלי ליצור בעיה חדשה, והוא מראה מה לנסות קודם, כי פרויקט ה-sharding הטוב ביותר הוא הרבה פעמים זה שהצלחת לדחות.</p>`
  },
  analogy: {
    en: "One post office can't handle the whole country, so you open branches by ZIP code. Mail for a ZIP goes to exactly one branch — fast. But if one ZIP is Tel Aviv's busiest office tower, that branch drowns while the others nap (hot shard). And 'count all letters nationwide' means calling every branch (scatter-gather).",
    he: "סניף דואר אחד לא יכול לשרת את כל המדינה, אז פותחים סניפים לפי מיקוד. דואר למיקוד מסוים הולך לסניף אחד בדיוק — מהיר. אבל אם מיקוד אחד הוא מגדל המשרדים הכי עמוס בתל אביב, הסניף הזה טובע בזמן שהאחרים מנמנמים (hot shard). ו\"תספרו את כל המכתבים בארץ\" אומר להתקשר לכל הסניפים (scatter-gather)."
  },
  sections: [
    {
      h: { en: "First, split the table and not the server", he: "קודם מפצלים את הטבלה, לא את השרת" },
      body: {
        en: `<p>A lot of the pain of a big table can be solved on one machine. <strong>Partitioning</strong> splits a table into pieces <em>inside one database server</em>. Here is an events table in Postgres, with a partition for each month:</p>
<pre>CREATE TABLE events (id bigint, created_at timestamptz, payload jsonb)
  PARTITION BY RANGE (created_at);
CREATE TABLE events_2025_06 PARTITION OF events
  FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');</pre>
<p>To the application it's still one table. A query that filters by date touches only the partitions it needs (<em>partition pruning</em>). And deleting old data becomes <code>DROP TABLE events_2024_01</code>, which is instant, instead of a <code>DELETE</code> of 200M rows that bloats everything. If your disk is filling up with history, this may be all you need.</p>
<p><strong>Sharding</strong> puts different rows on <em>different servers</em>. Now writes, storage and memory can grow beyond one box. In return you lose things you've been taking for granted: JOINs and transactions across shards (unless you add 2PC), unique constraints over all the data, and simple backups.</p>
<blockquote>💡 Real world: before sharding, use up the cheaper options: a bigger instance (64 vCPUs and 512 GB can do a great deal), read replicas, caching, archiving old data, partitioning. Sharding is a one-way door, and it adds complexity to every feature that follows.</blockquote>
<p>Our team has already bought the biggest server, and the load is writes. They'll go through the door. The first decision behind it is also the most important one.</p>`,
        he: `<p>הרבה מהכאב של טבלה גדולה אפשר לפתור על מכונה אחת. <strong>Partitioning</strong> מפצל טבלה לחלקים <em>בתוך שרת DB אחד</em>. הנה טבלת events ב-Postgres, עם partition לכל חודש:</p>
<pre>CREATE TABLE events (id bigint, created_at timestamptz, payload jsonb)
  PARTITION BY RANGE (created_at);
CREATE TABLE events_2025_06 PARTITION OF events
  FOR VALUES FROM ('2025-06-01') TO ('2025-07-01');</pre>
<p>מבחינת האפליקציה זו עדיין טבלה אחת. query שמסנן לפי תאריך נוגע רק ב-partitions שהוא צריך (<em>partition pruning</em>). ומחיקת data ישן (retention) הופכת ל-<code>DROP TABLE events_2024_01</code>, שהיא מיידית, במקום <code>DELETE</code> של 200 מיליון שורות שמנפח הכול. אם הדיסק שלך מתמלא בהיסטוריה, אולי זה כל מה שצריך.</p>
<p><strong>Sharding</strong> שם שורות שונות על <em>שרתים שונים</em>. עכשיו הכתיבות, ה-storage והזיכרון יכולים לגדול מעבר למכונה אחת (scale). בתמורה מאבדים דברים שהיו מובנים מאליהם: JOINs וטרנזקציות בין shards (אלא אם מוסיפים 2PC), unique constraints על כל ה-data, וגיבויים פשוטים.</p>
<blockquote>💡 מהשטח: לפני sharding ממצים את האפשרויות הזולות: instance גדול יותר (64 vCPU ו-512 GB זה המון), read replicas, caching, ארכוב של data ישן, partitioning. Sharding הוא דלת חד-כיוונית, והוא מוסיף מורכבות לכל פיצ'ר שיבוא אחריו.</blockquote>
<p>הצוות שלנו כבר קנה את השרת הגדול ביותר, והעומס הוא כתיבות. הוא יעבור בדלת. ההחלטה הראשונה שמחכה מאחוריה היא גם החשובה ביותר.</p>`
      }
    },
    {
      h: { en: "The key that decides everything", he: "ה-key שקובע הכול" },
      body: {
        en: `<p>Every row has to live on exactly one shard, and the <strong>shard key</strong> is the column that says which. It's hard to change later, so test a candidate against three demands:</p>
<ul>
<li><strong>High cardinality</strong>: millions of distinct values, not 5.</li>
<li><strong>Even spread</strong>, of the data <em>and of the traffic</em>.</li>
<li><strong>Locality</strong>: most queries include the key, so each goes to one shard.</li>
</ul>
<p>In B2B SaaS, the classic answer is <code>tenant_id</code>. All the data of one customer sits together, so joins inside a tenant still work. The danger is the whale: one customer with 40% of the traffic turns its shard into a <strong>hot shard</strong>. Give such customers a shard of their own, or use a compound key (<code>tenant_id, user_id</code>).</p>
<p>It's just as useful to see why other keys fail. <code>country</code> has few values, and some countries are much bigger than others. <code>created_at</code>, when shards hold ranges, sends every new write to the newest shard. Even <code>user_id</code> fails in a social feed when the user is a celebrity, which is known as the "Justin Bieber problem".</p>
<blockquote>⚠️ Production tip: monitor QPS, CPU and size for each shard, not only the average of the cluster. An average of 30% CPU can hide one shard at 98%.</blockquote>
<p>Suppose we've chosen <code>tenant_id</code>. How do we get from "tenant 42" to a server?</p>`,
        he: `<p>כל שורה צריכה לגור ב-shard אחד בדיוק, וה-<strong>shard key</strong> הוא העמודה שאומרת באיזה. קשה לשנות אותו אחר כך, ולכן בודקים כל מועמד מול שלוש דרישות:</p>
<ul>
<li><strong>Cardinality גבוה</strong>: מיליוני ערכים שונים, לא 5.</li>
<li><strong>פיזור אחיד</strong>, של ה-data <em>וגם של ה-traffic</em>.</li>
<li><strong>Query locality</strong>: רוב ה-queries כוללים את ה-key, ולכן כל אחד הולך ל-shard אחד.</li>
</ul>
<p>ב-SaaS של B2B, התשובה הקלאסית היא <code>tenant_id</code>. כל ה-data של לקוח אחד יושב יחד, ולכן joins בתוך tenant עדיין עובדים. הסכנה היא הלווייתן: לקוח אחד עם 40% מה-traffic הופך את ה-shard שלו ל-<strong>hot shard</strong>. ללקוחות כאלה נותנים shards ייעודיים, או משתמשים ב-key מורכב (<code>tenant_id, user_id</code>).</p>
<p>מועיל לא פחות לראות למה keys אחרים נכשלים. ל-<code>country</code> יש מעט ערכים, ויש מדינות גדולות בהרבה מאחרות. <code>created_at</code>, כשה-shards מחזיקים טווחים (range sharding), שולח כל כתיבה חדשה ל-shard החדש ביותר. אפילו <code>user_id</code> נכשל בפיד חברתי כשהמשתמש הוא סלב, מה שמוכר בשם "בעיית ג'סטין ביבר".</p>
<blockquote>⚠️ טיפ לפרודקשן: נטר QPS, CPU וגודל של כל shard, לא רק את הממוצע של ה-cluster. ממוצע של 30% CPU יכול להסתיר shard אחד על 98%.</blockquote>
<p>נניח שבחרנו ב-<code>tenant_id</code>. איך מגיעים מ-"tenant 42" לשרת?</p>`
      }
    },
    {
      h: { en: "From a key to a server: three ways", he: "מ-key לשרת: שלוש דרכים" },
      body: {
        en: `<p><strong>By range.</strong> Shard 1 holds keys A-F, shard 2 holds G-M, and so on. Scans over a range are efficient (<code>WHERE id BETWEEN ...</code> reaches one or two shards), and a range that grows hot can be split. But keys that only grow, such as timestamps and auto-increment ids, send all the new writes to the last shard. HBase, Bigtable, CockroachDB and MongoDB (ranged sharding) work this way.</p>
<p><strong>By hash.</strong> <code>shard = hash(key) % N</code> scatters the writes evenly, even when the keys are sequential. The price is that a range query has to ask every shard. There's also a trap inside that <code>% N</code>. Go from 4 shards to 5, and about <strong>80% of the keys move</strong> to another server. Cassandra (with consistent hashing, which we're about to see), DynamoDB and Redis Cluster (16,384 hash slots) belong to the hash family.</p>
<p><strong>By a directory.</strong> A table simply says "tenant 42 → shard 7". Nothing is more flexible, because you can move one tenant at a time. In return, every request needs a lookup, and the service that holds the directory becomes critical. Vitess and many in-house SaaS systems use some version of this.</p>
<p>For our team, with a few thousand tenants and several whales, a directory is a good match. But when there are too many keys to list, you want a hash that doesn't move 80% of them.</p>`,
        he: `<p><strong>לפי טווח (range).</strong> shard 1 מחזיק keys A-F, shard 2 מחזיק G-M, וכן הלאה. סריקות על טווח יעילות (<code>WHERE id BETWEEN ...</code> מגיע ל-shard אחד או שניים), ואפשר לפצל טווח שהתחמם. אבל keys שרק גדלים, כמו timestamps ו-auto-increment, שולחים את כל הכתיבות החדשות ל-shard האחרון. ככה עובדים HBase, Bigtable, CockroachDB ו-MongoDB (ranged sharding).</p>
<p><strong>לפי hash.</strong> <code>shard = hash(key) % N</code> מפזר את הכתיבות באופן אחיד, גם כשה-keys רציפים. המחיר הוא ש-range queries חייבים לשאול את כל ה-shards. ויש מלכודת בתוך ה-<code>% N</code> הזה. אם עוברים מ-4 shards ל-5, בערך <strong>80% מה-keys זזים</strong> לשרת אחר. למשפחת ה-hash שייכים Cassandra (עם consistent hashing, שתכף נראה), DynamoDB ו-Redis Cluster (16,384 hash slots).</p>
<p><strong>לפי מדריך (directory/lookup).</strong> טבלה פשוט אומרת "tenant 42 ← shard 7". אין גמיש מזה, כי אפשר להזיז tenant אחד בכל פעם. בתמורה, כל בקשה צריכה lookup, והשירות שמחזיק את ה-metadata הזה הופך לקריטי. Vitess והרבה מערכות SaaS פנימיות משתמשים בגרסה כלשהי של זה.</p>
<p>לצוות שלנו, עם כמה אלפי tenants וכמה לווייתנים, directory מתאים היטב. אבל כשיש יותר מדי keys בשביל לרשום אותם, רוצים hash שלא מזיז 80% מהם.</p>`
      }
    },
    {
      h: { en: "A ring, so that little moves", he: "טבעת, כדי שמעט יזוז" },
      body: {
        en: `<p>Picture a ring of hash values from 0 to 2^32. Each server is placed at several points on it, called <strong>virtual nodes</strong>, for example 256 per server. To find the owner of a key, hash the key onto the ring and walk clockwise. The first server you meet is the owner. This is <strong>consistent hashing</strong>.</p>
<p>Now add a 5th server. It takes only the arcs right before its own points, so about <strong>1/5 of the keys move</strong>, compared with ~80% under modulo. Remove a server, and only its keys move, to the next neighbors on the ring. In general, about 1/N moves.</p>
<p>Why so many points for each server? With one point each, the arcs would be very unequal. Hundreds of points even them out, and a stronger machine can simply be given more of them.</p>
<p>You'll meet the ring in many places outside databases: Cassandra, DynamoDB and Riak, memcached client libraries (ketama), load balancers that keep a client on the same backend (Envoy's ring hash and Maglev), and CDNs that map objects to cache servers.</p>
<p>The ring reduces how much data moves. Moving it, while customers are working, is still the hard part.</p>`,
        he: `<p>דמיין טבעת של ערכי hash מ-0 עד 2^32. כל שרת ממוקם בכמה נקודות עליה, שנקראות <strong>virtual nodes</strong>, למשל 256 לכל שרת. כדי למצוא למי שייך key, עושים לו hash לנקודה על הטבעת והולכים עם כיוון השעון. השרת הראשון שפוגשים הוא הבעלים. זה <strong>consistent hashing</strong>.</p>
<p>עכשיו מוסיפים שרת חמישי. הוא לוקח רק את הקשתות שממש לפני הנקודות שלו, ולכן בערך <strong>1/5 מה-keys זזים</strong>, לעומת 80% עם modulo. אם מורידים שרת, רק ה-keys שלו זזים, לשכנים הבאים על הטבעת. באופן כללי זז בערך 1/N.</p>
<p>למה כל כך הרבה נקודות לכל node? עם נקודה אחת לכל אחד, הקשתות היו מאוד לא שוות. מאות נקודות מאזנות אותן, ולמכונה חזקה יותר אפשר פשוט לתת יותר נקודות.</p>
<p>תפגוש את הטבעת בהרבה מקומות, גם מחוץ ל-databases: ב-partitioning של Cassandra, DynamoDB ו-Riak, בספריות client של memcached (ketama), ב-load balancers ששומרים לקוח על אותו backend (ניתוב sticky, עם ring hash ו-Maglev ב-Envoy), וב-CDNs שממפים אובייקטים לשרתי cache.</p>
<p>הטבעת מקטינה את כמות ה-data שזז. להזיז אותו בזמן שלקוחות עובדים זה עדיין החלק הקשה.</p>`
      }
    },
    {
      h: { en: "Moving house while people live in it", he: "לעבור דירה בזמן שגרים בה" },
      body: {
        en: `<p><strong>Resharding</strong> is moving data to a new shard while the application keeps running, and it's the hardest operation in this lesson. A typical plan has five steps:</p>
<ol>
<li>Start copying a range of keys to the new shard.</li>
<li>Stream the changes that happen meanwhile (CDC or logical replication).</li>
<li>Verify counts and checksums.</li>
<li>Block writes to that range for a moment, and flip the routing.</li>
<li>Delete the old copy, later.</li>
</ol>
<p>Vitess (<code>MoveTables</code>, <code>Reshard</code>), the Citus rebalancer and MongoDB's balancer automate this. Teams that write their own usually spend quarters on it.</p>
<p>Two more things change on the day you shard. <strong>Queries across shards</strong> such as "top 10 products across all tenants" have to <em>scatter-gather</em>: ask every shard, then merge, and wait for the slowest. It's better to send the data to a warehouse (with CDC) for global questions, and keep the daily OLTP work on a single shard. <strong>IDs</strong> need a new scheme too, because auto-increment on each shard will produce the same number twice. Use UUIDv7, ULID or Snowflake-style IDs (timestamp + shard + sequence).</p>
<p>So what should our team do before summer? Partition by month and drop old data, which takes care of the disk. Then shard by <code>tenant_id</code> through a directory, with a shard of their own for the whales.</p>
<p>The rule in one line: shard last, shard once, and shard by whoever is asking. For partitions in practice, continue to <a href="#/lesson/db-partitioning">table partitioning</a>. Every shard still needs copies of itself, so <a href="#/lesson/db-replication">replication</a> applies to each of them.</p>`,
        he: `<p><strong>Resharding</strong> הוא להעביר data ל-shard חדש בזמן שהאפליקציה ממשיכה לרוץ, וזו הפעולה הקשה ביותר בשיעור. לתוכנית טיפוסית יש חמישה צעדים:</p>
<ol>
<li>מתחילים להעתיק טווח של keys ל-shard החדש.</li>
<li>מזרימים את השינויים שקורים בינתיים (CDC או logical replication).</li>
<li>מאמתים ספירות ו-checksums.</li>
<li>חוסמים לרגע כתיבות לטווח הזה, ומחליפים את הניתוב.</li>
<li>מוחקים את העותק הישן, מאוחר יותר.</li>
</ol>
<p>הכלים של Vitess (<code>MoveTables</code>, <code>Reshard</code>), ה-rebalancer של Citus וה-balancer של MongoDB עושים את זה אוטומטית. צוותים שכותבים פתרון משלהם משקיעים בזה בדרך כלל רבעונים.</p>
<p>עוד שני דברים משתנים ביום שעושים sharding. <strong>Queries בין shards</strong>, כמו "10 המוצרים המובילים בכל ה-tenants", חייבים לעשות <em>scatter-gather</em>: לשאול כל shard, למזג, ולחכות לאיטי ביותר (הוא קובע את ה-latency). עדיף לשלוח את ה-data ל-warehouse (עם CDC) בשביל שאלות גלובליות, ולשמור את עבודת ה-OLTP היומיומית על shard יחיד. גם ה-<strong>IDs</strong> צריכים שיטה חדשה, כי auto-increment בכל shard ייצר את אותו מספר פעמיים. משתמשים ב-UUIDv7, ב-ULID או ב-IDs בסגנון Snowflake (timestamp + shard + sequence).</p>
<p>אז מה הצוות שלנו צריך לעשות עד הקיץ? לעשות partitioning לפי חודש ולמחוק data ישן, וזה פותר את הדיסק. אחר כך sharding לפי <code>tenant_id</code> דרך directory, עם shard משלהם ללווייתנים.</p>
<p>הכלל בשורה אחת: עושים shard אחרון, פעם אחת, ולפי מי ששואל. ל-partitions בפועל, המשך לשיעור על <a href="#/lesson/db-partitioning">partitioning של טבלאות</a>. כל shard עדיין צריך עותקים של עצמו, ולכן <a href="#/lesson/db-replication">replication</a> חל על כל אחד מהם.</p>`
      }
    }
  ],
  diagram: `  Consistent hashing ring (4 nodes, keys walk clockwise):

                 0 / 2^32
                    |
            D  .----+----.  A
              /           \\        key k1 -> hashes here -> walks to B
             |             |   *k1
              \\           /
            C  '----+----'  B

  Add node E between A and B -> only keys in arc (A..E] move to E (~1/N)
  With hash % N, changing N from 4 to 5 moves ~80% of all keys`,
  handsOn: [
    { cmd: "node -e \"const h=s=>[...s].reduce((a,c)=>(a*31+c.charCodeAt(0))>>>0,7);let m=0;for(let i=0;i<100000;i++){const k='user'+i;if(h(k)%4!==h(k)%5)m++}console.log((m/1000).toFixed(1)+'% of keys move going 4->5 shards with modulo')\"", what: { en: "Prove to yourself how many keys move with naive modulo sharding.", he: "תוכיח לעצמך כמה keys זזים עם modulo sharding נאיבי." } },
    { cmd: "psql -c \"EXPLAIN SELECT count(*) FROM events WHERE created_at >= '2025-06-01' AND created_at < '2025-07-01';\"", what: { en: "On a partitioned table, see partition pruning: only one partition appears in the plan.", he: "על טבלה עם partitions, רואים partition pruning: רק partition אחד מופיע ב-plan." } },
    { cmd: "redis-cli -c CLUSTER KEYSLOT user:42 && redis-cli -c CLUSTER KEYSLOT '{user:42}:cart'", what: { en: "Redis Cluster: see which of 16,384 slots a key maps to; hash tags {...} force related keys into the same slot.", he: "Redis Cluster: רואים לאיזה slot מתוך 16,384 key ממופה; hash tags {...} מכריחים keys קשורים לאותו slot." } }
  ],
  mnemonic: {
    en: "Good shard key = \"CEL\": Cardinality high, Even spread, Locality of queries. And: \"Shard last, shard once, shard by who-asks.\"",
    he: "Shard key טוב = \"CEL\": Cardinality גבוה, Even — פיזור אחיד, Locality של queries. ו: \"עושים shard אחרון, פעם אחת, ולפי מי ששואל.\""
  },
  pitfalls: [
    { en: "Sharding by timestamp or auto-increment with range sharding → every write hits the newest shard.", he: "Sharding לפי timestamp או auto-increment עם range sharding ← כל כתיבה פוגעת ב-shard החדש ביותר." },
    { en: "Picking a shard key most queries don't include → nearly every request becomes a scatter-gather across all shards.", he: "לבחור shard key שרוב ה-queries לא כוללים ← כמעט כל בקשה הופכת ל-scatter-gather על כל ה-shards." },
    { en: "Using hash % N and then needing to add shards: a near-total data reshuffle.", he: "להשתמש ב-hash % N ואז להצטרך להוסיף shards: ערבוב כמעט מוחלט של כל ה-data." },
    { en: "Sharding prematurely at 50 GB because 'we'll need it eventually' — paying complexity tax for years before it pays off.", he: "לעשות sharding מוקדם מדי ב-50 GB כי \"בסוף נצטרך\" — משלמים מס מורכבות שנים לפני שזה מחזיר את עצמו." }
  ],
  interview: [
    {
      q: { en: "How would you shard a multi-tenant SaaS database, and what about one huge tenant?", he: "איך היית עושה sharding ל-DB של SaaS מרובה tenants, ומה עם tenant ענק אחד?" },
      a: {
        en: "Shard by tenant_id via a directory (tenant → shard map) so most queries are single-shard and tenants can be moved individually. Put whales on dedicated shards, or sub-shard them by a second key (tenant_id, user_id). Use global IDs (UUIDv7/Snowflake), and keep cross-tenant analytics in a warehouse fed by CDC.",
        he: "Sharding לפי tenant_id דרך directory (מיפוי tenant ← shard) כך שרוב ה-queries הם על shard יחיד ואפשר להזיז tenants אחד-אחד. לווייתנים מקבלים shards ייעודיים, או sub-sharding לפי key שני (tenant_id, user_id). IDs גלובליים (UUIDv7/Snowflake), ואנליטיקס בין tenants ב-warehouse שמוזן מ-CDC."
      }
    },
    {
      q: { en: "Explain consistent hashing and why virtual nodes exist.", he: "הסבר consistent hashing ולמה יש virtual nodes." },
      a: {
        en: "Nodes and keys hash onto a ring; each key belongs to the next node clockwise. Adding/removing a node moves only the keys in its adjacent arc (~1/N). With few physical points, arcs are uneven; virtual nodes place each server at many points, evening out load and allowing weighting by capacity.",
        he: "Nodes ו-keys עוברים hash לטבעת; כל key שייך ל-node הבא עם כיוון השעון. הוספה/הסרה של node מזיזה רק את ה-keys בקשת הסמוכה (~1/N). עם מעט נקודות פיזיות, הקשתות לא שוות; virtual nodes ממקמים כל שרת בהרבה נקודות, מאזנים את העומס ומאפשרים משקל לפי קיבולת."
      }
    }
  ],
  quiz: [
    {
      q: { en: "You range-shard an events table by created_at. What happens?", he: "עשית range sharding לטבלת events לפי created_at. מה קורה?" },
      options: [
        { en: "Writes spread evenly across all shards", he: "הכתיבות מתפזרות באופן אחיד על כל ה-shards" },
        { en: "All new writes land on the newest shard — a hot shard", he: "כל הכתיבות החדשות נוחתות על ה-shard החדש — hot shard" },
        { en: "Queries by time must scatter to all shards", he: "Queries לפי זמן חייבים לפנות לכל ה-shards" },
        { en: "Resharding becomes unnecessary", he: "Resharding נהיה מיותר" }
      ],
      answer: 1,
      explain: { en: "Monotonic keys plus range sharding concentrate writes at the tail. Time queries are actually efficient here — it's write balance that suffers.", he: "Keys מונוטוניים עם range sharding מרכזים כתיבות בזנב. דווקא queries לפי זמן יעילים פה — מה שנפגע זה איזון הכתיבות." }
    },
    {
      q: { en: "With consistent hashing and 10 nodes, adding an 11th moves roughly what share of keys?", he: "עם consistent hashing ו-10 nodes, הוספת node 11 מזיזה בערך איזה חלק מה-keys?" },
      options: [
        { en: "~91%", he: "~91%" },
        { en: "~50%", he: "~50%" },
        { en: "~9%", he: "~9%" },
        { en: "0% — keys never move", he: "0% — keys אף פעם לא זזים" }
      ],
      answer: 2,
      explain: { en: "The new node takes ~1/11 of the ring. With modulo hashing, ~10/11 ≈ 91% would move — that's the whole point.", he: "ה-node החדש לוקח בערך 1/11 מהטבעת. עם modulo hashing, ~10/11 ≈ 91% היו זזים — וזה כל הרעיון." }
    },
    {
      q: { en: "What does partitioning (single server) give you that's especially useful for time-series retention?", he: "מה partitioning (בשרת יחיד) נותן שמועיל במיוחד ל-retention של time-series?" },
      options: [
        { en: "Dropping a whole old partition instantly instead of a massive DELETE", he: "מחיקה מיידית של partition ישן שלם במקום DELETE ענק" },
        { en: "Cross-server write scaling", he: "Scale לכתיבות בין שרתים" },
        { en: "Automatic replication to other regions", he: "Replication אוטומטי ל-regions אחרים" },
        { en: "Global unique IDs", he: "IDs גלובליים ייחודיים" }
      ],
      answer: 0,
      explain: { en: "DROP/DETACH PARTITION is a metadata operation; DELETE of hundreds of millions of rows generates huge WAL and bloat.", he: "DROP/DETACH PARTITION זו פעולת metadata; DELETE של מאות מיליוני שורות מייצר המון WAL ו-bloat." }
    },
    {
      q: { en: "Cluster CPU averages 35%, but p99 latency is terrible for some customers. Likely culprit?", he: "ממוצע ה-CPU ב-cluster הוא 35%, אבל ה-p99 latency נורא אצל חלק מהלקוחות. מה החשוד?" },
      options: [
        { en: "Too many shards", he: "יותר מדי shards" },
        { en: "Consistent hashing is enabled", he: "Consistent hashing מופעל" },
        { en: "Missing global IDs", he: "חסרים IDs גלובליים" },
        { en: "A hot shard — one shard is saturated while others idle", he: "Hot shard — shard אחד ברוויה בזמן שהשאר בטלים" }
      ],
      answer: 3,
      explain: { en: "Averages hide skew. Look at per-shard metrics; move or split the hot tenant/key range.", he: "ממוצעים מסתירים הטיה. מסתכלים על מטריקות לכל shard; מזיזים או מפצלים את ה-tenant או טווח ה-keys החם." }
    }
  ],
  related: ["db-replication", "db-cap", "db-sql-vs-nosql"]
});

INFRA.lessons.push({
  id: "db-cap",
  track: "data",
  order: 6,
  icon: "⚖️",
  level: 3,
  minutes: 13,
  playground: "partition",
  title: { en: "CAP, PACELC & Consistency", he: "CAP, PACELC ו-consistency" },
  tldr: {
    en: "When the network splits, a distributed DB must choose: refuse some requests (consistency) or answer with possibly stale data (availability). And even when the network is fine, it trades latency for consistency.",
    he: "כשהרשת מתפצלת, DB מבוזר חייב לבחור: לסרב לחלק מהבקשות (consistency) או לענות עם data שאולי לא עדכני (availability). וגם כשהרשת תקינה, הוא מחליף latency ב-consistency."
  },
  intro: {
    en: `<p>You run the same shop in two regions, and each has a copy of the database. One evening the link between them goes down. Both sides are healthy and full of customers, but neither can hear the other. There's one last concert ticket in stock, and a customer in each region is pressing "Buy".</p>
<p>You can refuse one of them, or you can risk selling the same ticket twice. There's no clever third option, and it's better to decide this now than at the moment it happens. In this lesson we'll give the dilemma its proper name, see that a quieter version of it exists every day, and learn how to choose for each feature separately.</p>`,
    he: `<p>אתה מפעיל את אותה חנות בשני regions, ולכל אחד יש עותק של ה-database. ערב אחד הקו ביניהם נופל. שני הצדדים בריאים ומלאים בלקוחות, אבל אף אחד לא שומע את השני. נשאר כרטיס אחד אחרון להופעה, ובכל region לקוח אחד לוחץ על "קנה".</p>
<p>אפשר לסרב לאחד מהם, ואפשר להסתכן ולמכור את אותו כרטיס פעמיים. אין אפשרות שלישית מתוחכמת, ועדיף להחליט על זה עכשיו ולא ברגע שזה קורה. בשיעור הזה ניתן לדילמה את השם הנכון שלה, נראה שיש לה גרסה שקטה יותר שקיימת כל יום, ונלמד לבחור לכל פיצ'ר בנפרד.</p>`
  },
  analogy: {
    en: "Two bank branches share a ledger by phone. The phone line goes dead. A customer wants to withdraw. The branch says either 'Sorry, can't verify your balance right now' (CP) or 'Sure, here's cash' and risks an overdraft when the line comes back (AP). There's no third option where the phone magically works.",
    he: "שני סניפי בנק מסנכרנים פנקס בטלפון. הקו נופל. לקוח רוצה למשוך כסף. הסניף אומר או \"סליחה, אני לא יכול לאמת את היתרה כרגע\" (CP) או \"בטח, הנה מזומן\" ומסתכן במשיכת יתר כשהקו יחזור (AP). אין אפשרות שלישית שבה הטלפון עובד בנס."
  },
  sections: [
    {
      h: { en: "When the line goes dead", he: "כשהקו מת" },
      body: {
        en: `<p>The dilemma has three letters. <strong>C, consistency</strong> (precisely, linearizability): every read sees the latest committed write, as if there were only one copy. <strong>A, availability</strong>: every request to a node that hasn't failed gets an answer, and not an error. <strong>P, partition tolerance</strong>: the system keeps working when messages between nodes are lost.</p>
<p>You've probably heard "pick 2 of 3". It's misleading, because you don't get to pick P. In a distributed system, partitions <em>will</em> happen: a switch fails, an AZ is cut off, a GC pause makes a healthy node look dead. What the CAP theorem really says is this: <strong>during a partition, choose C or A</strong>.</p>
<p>Real systems have made that choice for you, at least by default:</p>
<ul>
<li><strong>CP</strong> systems refuse on the side that has the minority. etcd, ZooKeeper, Consul, Spanner, a Postgres cluster with quorum-based failover, and MongoDB with majority concerns.</li>
<li><strong>AP</strong> systems keep answering on both sides and settle the differences later. Cassandra and DynamoDB in their default modes, DNS and CouchDB.</li>
</ul>
<p>In our shop, a CP database sells the ticket on one side and shows an error on the other. An AP database sells it twice, and leaves you to write an apology.</p>
<p>The line will be back in an hour. Does the dilemma end then?</p>`,
        he: `<p>לדילמה יש שלוש אותיות. <strong>C, consistency</strong> (ליתר דיוק, linearizability): כל קריאה רואה את הכתיבה האחרונה שעשתה commit, כאילו יש רק עותק אחד. <strong>A, availability</strong>: כל בקשה ל-node שלא קרס מקבלת תשובה, ולא שגיאה. <strong>P, partition tolerance</strong>: המערכת ממשיכה לעבוד כשהודעות בין nodes הולכות לאיבוד.</p>
<p>כנראה שמעת את "בחר 2 מתוך 3". זה מטעה, כי על P לא בוחרים. במערכת מבוזרת partitions <em>יקרו</em>: switch נופל, AZ מנותק, GC pause גורם ל-node בריא להיראות מת. מה שמשפט CAP באמת אומר הוא: <strong>בזמן partition, בוחרים C או A</strong>.</p>
<p>מערכות אמיתיות כבר בחרו בשבילך, לפחות כברירת מחדל:</p>
<ul>
<li>מערכות <strong>CP</strong> מסרבות בצד שבו נמצא המיעוט. לכאן שייכים etcd, ZooKeeper, Consul, Spanner, וגם cluster של Postgres עם failover מבוסס quorum ו-MongoDB עם majority concerns.</li>
<li>מערכות <strong>AP</strong> ממשיכות לענות בשני הצדדים ומיישבות את ההבדלים אחר כך. לכאן שייכים Cassandra ו-DynamoDB במצב הדיפולטי, DNS ו-CouchDB.</li>
</ul>
<p>בחנות שלנו, database מסוג CP מוכר את הכרטיס בצד אחד ומציג שגיאה בצד השני. database מסוג AP מוכר אותו פעמיים, ומשאיר לך לכתוב מכתב התנצלות.</p>
<p>הקו יחזור תוך שעה. האם הדילמה נגמרת אז?</p>`
      }
    },
    {
      h: { en: "The other 99.99% of the time", he: "שאר 99.99% מהזמן" },
      body: {
        en: `<p>It doesn't end, it changes. Partitions are rare, but copies always need to agree, and agreeing takes time. <strong>PACELC</strong> adds the missing half: <em>if there's a Partition, choose Availability or Consistency; Else, choose Latency or Consistency.</em></p>
<p>Even on a healthy network, strong consistency means that replicas talk to each other before anyone answers you. You wait for a quorum, or for a leader in another AZ or region, and across regions that costs 50-150 ms for each operation. With eventual consistency, the nearest replica answers immediately, and the answer may be slightly old.</p>
<p>Read each row as two choices, the first for a bad day and the second for a normal one:</p>
<table>
<tr><th>System</th><th>PACELC</th></tr>
<tr><td>DynamoDB / Cassandra (default)</td><td>PA/EL — available and fast, eventually consistent</td></tr>
<tr><td>Spanner / CockroachDB</td><td>PC/EC — consistent always, pays latency</td></tr>
<tr><td>MongoDB (majority writes)</td><td>Roughly PC/EC, tunable</td></tr>
<tr><td>Postgres primary + async replicas</td><td>Reads on primary: consistent; on replicas: EL</td></tr>
</table>
<p>PA/EL means that the system prefers to be available and fast. PC/EC means it prefers to be right, always, and pays in latency. The last row is probably your own setup: reading from the Postgres primary is consistent, and reading from an async replica trades that for speed.</p>
<blockquote>💡 Real world: many systems let you <em>choose for each request</em>. DynamoDB accepts <code>ConsistentRead=true</code> for 2x the read cost, and Cassandra lets you pick <code>CONSISTENCY QUORUM</code> or <code>ONE</code> for every query.</blockquote>
<p>If you can choose per request, the question becomes a product question.</p>`,
        he: `<p>היא לא נגמרת, היא משתנה. partitions הם נדירים, אבל העותקים תמיד צריכים להסכים, והסכמה לוקחת זמן. <strong>PACELC</strong> מוסיף את החצי החסר: <em>אם יש Partition, בוחרים Availability או Consistency. אחרת (Else), בוחרים Latency או Consistency.</em></p>
<p>גם ברשת תקינה, strong consistency אומר שה-replicas מדברים ביניהם לפני שמישהו עונה לך. מחכים ל-quorum, או ל-leader ב-AZ או ב-region אחר, ובין regions זה עולה 50-150 ms לכל פעולה. עם eventual consistency, ה-replica הקרוב עונה מיד, והתשובה יכולה להיות קצת ישנה.</p>
<p>קרא כל שורה כשתי בחירות, הראשונה ליום רע והשנייה ליום רגיל:</p>
<table>
<tr><th>מערכת</th><th>PACELC</th></tr>
<tr><td>DynamoDB / Cassandra (דיפולט)</td><td>PA/EL — זמין ומהיר, eventually consistent</td></tr>
<tr><td>Spanner / CockroachDB</td><td>PC/EC — עקבי תמיד, משלם ב-latency</td></tr>
<tr><td>MongoDB (majority writes)</td><td>בערך PC/EC, ניתן לכיוונון</td></tr>
<tr><td>Postgres primary + async replicas</td><td>קריאה מה-primary: עקבית; מה-replicas: EL</td></tr>
</table>
<p>PA/EL אומר שהמערכת מעדיפה להיות זמינה ומהירה. PC/EC אומר שהיא מעדיפה להיות צודקת, תמיד, ומשלמת ב-latency. השורה האחרונה היא כנראה המערכת שלך: קריאה מה-primary של Postgres היא עקבית, וקריאה מ-replica אסינכרוני מוותרת על זה תמורת מהירות.</p>
<blockquote>💡 מהשטח: הרבה מערכות נותנות <em>לבחור לכל בקשה</em>. DynamoDB מקבל <code>ConsistentRead=true</code> תמורת פי 2 בעלות הקריאה, ו-Cassandra נותן לבחור <code>CONSISTENCY QUORUM</code> או <code>ONE</code> לכל query.</blockquote>
<p>אם אפשר לבחור לכל בקשה, השאלה הופכת לשאלת מוצר.</p>`
      }
    },
    {
      h: { en: "How old may the answer be?", he: "כמה ישנה יכולה להיות התשובה?" },
      body: {
        en: `<p><strong>Strong consistency</strong> says that once a write is acknowledged, every reader sees it. You need it for account balances, for reducing inventory, for claiming a unique username, for distributed locks and for leader election. In all of these, two people acting on an old value cause real damage.</p>
<p><strong>Eventual consistency</strong> says that if writes stop, all the replicas <em>eventually</em> reach the same value. Usually it takes milliseconds, but nobody promises an upper limit. It's fine for like counts, view counters, recommendation feeds, a cached product catalog and DNS.</p>
<p>Between the two ends there are models that are often good enough, and cheaper than strong:</p>
<ul>
<li><strong>Read-your-writes</strong>: you always see your own updates.</li>
<li><strong>Monotonic reads</strong>: time never goes backwards for you. Pinning a user to one replica gives you that.</li>
<li><strong>Causal consistency</strong>: if B happened because of A, such as a reply to a comment, everybody sees A before B.</li>
</ul>
<p>To choose, ask one question: "What's the worst thing that happens if a user sees data that is 2 seconds old?" For a view counter the answer is "nothing", so don't pay for strong. For our last ticket, the answer is two angry people at the same seat.</p>
<p>Suppose you do need the strong kind. How can several copies behave like one?</p>`,
        he: `<p><strong>Strong consistency</strong> אומר שאחרי שכתיבה אושרה, כל הקוראים רואים אותה. צריך את זה ליתרות חשבון, להורדת מלאי, לתפיסת username ייחודי, ל-distributed locks ולבחירת leader. בכל אלה, שני אנשים שפועלים לפי ערך ישן גורמים נזק אמיתי.</p>
<p><strong>Eventual consistency</strong> אומר שאם הכתיבות נעצרות, כל ה-replicas מגיעים <em>בסוף</em> לאותו ערך. בדרך כלל זה לוקח מילישניות, אבל אף אחד לא מבטיח גבול עליון. זה בסדר לספירת לייקים, למוני צפיות, לפידים של המלצות, ל-cache של קטלוג מוצרים ול-DNS.</p>
<p>בין שני הקצוות יש מודלים שהרבה פעמים מספיקים, וזולים יותר מ-strong:</p>
<ul>
<li><strong>Read-your-writes</strong>: תמיד רואים את העדכונים של עצמך.</li>
<li><strong>Monotonic reads</strong>: הזמן אף פעם לא חוזר אחורה. מקבלים את זה אם מצמידים משתמש ל-replica אחד.</li>
<li><strong>Causal consistency</strong>: אם B קרה בגלל A, כמו תשובה לתגובה, כולם רואים את A לפני B.</li>
</ul>
<p>כדי לבחור שואלים שאלה אחת: "מה הדבר הכי גרוע שקורה אם משתמש רואה data בן 2 שניות?" למונה צפיות התשובה היא "כלום", ולכן לא משלמים על strong. לכרטיס האחרון שלנו, התשובה היא שני אנשים כועסים על אותו כיסא.</p>
<p>נניח שאתה כן צריך את הסוג החזק. איך כמה עותקים מתנהגים כמו אחד?</p>`
      }
    },
    {
      h: { en: "Making the groups overlap", he: "לגרום לקבוצות לחפוף" },
      body: {
        en: `<p>Some systems have no leader at all: Cassandra, Riak and other stores in the style of Dynamo. There, each key is kept on <strong>N</strong> replicas. A write succeeds when <strong>W</strong> of them confirm it. A read asks <strong>R</strong> of them and takes the newest version.</p>
<p>Now a bit of counting. If <strong>R + W > N</strong>, the group you read from and the group you wrote to must share at least one replica. That one has the latest acknowledged write, so the read finds it (assuming no sloppy quorums, and correct conflict resolution). Try it with three replicas:</p>
<ul>
<li>N=3, W=2, R=2 → 4 > 3 ✅ This is the classic QUORUM/QUORUM. One node can be down, and both reads and writes still work.</li>
<li>N=3, W=1, R=1 → 2 ≤ 3 ❌ The fastest, but a read may miss the latest write.</li>
<li>N=3, W=3, R=1 → Reads are fast and correct, but one node down blocks all writes.</li>
</ul>
<p>In Cassandra with several data centers (DC), use <code>CONSISTENCY LOCAL_QUORUM;</code>. It keeps the quorum inside the local data center, and saves a trip across regions on every request.</p>
<blockquote>⚠️ Production tip: R+W>N promises <em>overlap</em>, and nothing more. With last-write-wins by clock, one of two concurrent writes can still disappear. If two writers race for the same key, use conditional writes (LWT in Cassandra, ConditionExpression in DynamoDB) or a single writer.</blockquote>
<p>That warning is about our ticket. Two customers racing for one seat need a conditional write, "mark it as sold only if it's still free", on a system that chose consistency. During the partition one of them sees an error, and that's the correct result. The view counter on the same page can happily stay eventual.</p>
<p>So don't ask whether your <em>system</em> is CP or AP. Ask it for each feature. To see how a single-leader database deals with the same tension, return to <a href="#/lesson/db-replication">replication</a>. To make the check and the write one step, see <a href="#/lesson/db-transactions">transactions</a>.</p>`,
        he: `<p>יש מערכות בלי leader בכלל: Cassandra, Riak ו-stores אחרים בסגנון Dynamo. שם כל key נשמר על <strong>N</strong> replicas. כתיבה מצליחה כש-<strong>W</strong> מהם מאשרים. קריאה שואלת <strong>R</strong> מהם ולוקחת את הגרסה החדשה ביותר.</p>
<p>עכשיו קצת ספירה. אם <strong>R + W > N</strong>, הקבוצה שקראת ממנה והקבוצה שכתבת אליה חייבות לחלוק לפחות replica אחד. אצלו נמצאת הכתיבה האחרונה שאושרה, ולכן הקריאה מוצאת אותה (בהנחה שאין sloppy quorum, ושיישוב הקונפליקטים נכון). נסה את זה עם שלושה replicas:</p>
<ul>
<li>N=3, W=2, R=2 ← 4 > 3 ✅ זה ה-QUORUM/QUORUM הקלאסי. node אחד יכול להיות למטה, וגם הקריאות וגם הכתיבות עדיין עובדות.</li>
<li>N=3, W=1, R=1 ← 2 ≤ 3 ❌ הכי מהיר, אבל קריאה עלולה לפספס את הכתיבה האחרונה.</li>
<li>N=3, W=3, R=1 ← הקריאות מהירות ונכונות, אבל node אחד שנופל חוסם את כל הכתיבות.</li>
</ul>
<p>ב-Cassandra עם כמה data centers, השתמש ב-<code>CONSISTENCY LOCAL_QUORUM;</code>. הוא שומר את ה-quorum בתוך ה-DC המקומי, וחוסך latency בין regions בכל בקשה.</p>
<blockquote>⚠️ טיפ לפרודקשן: R+W>N מבטיח <em>חפיפה</em>, ולא יותר מזה. עם last-write-wins לפי שעון, אחת משתי כתיבות מקבילות עדיין יכולה להיעלם. אם שני כותבים מתחרים על אותו key, השתמש ב-conditional writes (ב-Cassandra זה LWT, וב-DynamoDB זה ConditionExpression) או בכותב יחיד.</blockquote>
<p>האזהרה הזו מדברת על הכרטיס שלנו. שני לקוחות שמתחרים על כיסא אחד צריכים conditional write, "סמן כנמכר רק אם הוא עדיין פנוי", במערכת שבחרה ב-consistency. בזמן ה-partition אחד מהם יראה שגיאה, וזו התוצאה הנכונה. מונה הצפיות באותו עמוד יכול להישאר eventual בלי בעיה.</p>
<p>לכן אל תשאל אם ה<em>מערכת</em> שלך היא CP או AP. שאל את זה על כל פיצ'ר. כדי לראות איך database עם leader יחיד מתמודד עם אותו מתח, חזור ל-<a href="#/lesson/db-replication">replication</a>. כדי להפוך את הבדיקה והכתיבה לצעד אחד, ראה <a href="#/lesson/db-transactions">טרנזקציות</a>.</p>`
      }
    }
  ],
  diagram: `  N = 3 replicas of key "cart:42"

     write W=2:   [R1 new]  [R2 new]  [R3 old]   (R3 missed it)
     read  R=2:             [R2 new]  [R3 old]
                               ^
                    overlap guaranteed since R + W = 4 > N = 3
                    -> newest version (from R2) wins

  PACELC:   Partition?  -- yes -->  Availability  vs  Consistency
                        -- no  -->  Latency       vs  Consistency`,
  handsOn: [
    { cmd: "cqlsh -e \"CONSISTENCY QUORUM; SELECT * FROM shop.carts WHERE user_id = 42;\"", what: { en: "Cassandra: run a query at QUORUM consistency (try ONE vs ALL and compare behavior while stopping a node).", he: "Cassandra: מריצים query ב-QUORUM (נסה ONE מול ALL ותשווה התנהגות תוך כדי שעוצרים node)." } },
    { cmd: "aws dynamodb get-item --table-name Orders --key '{\"pk\":{\"S\":\"order#1\"}}' --consistent-read", what: { en: "DynamoDB: force a strongly consistent read (costs 2x read capacity).", he: "DynamoDB: מכריחים קריאה strongly consistent (עולה פי 2 ב-read capacity)." } },
    { cmd: "etcdctl endpoint status --cluster -w table", what: { en: "See a CP system: etcd shows the leader and raft term; stop 2 of 3 members and writes are refused.", he: "רואים מערכת CP: etcd מציג את ה-leader וה-raft term; עוצרים 2 מתוך 3 חברים והכתיבות נדחות." } }
  ],
  mnemonic: {
    en: "\"If Partitioned: Available or Consistent; Else: Latency or Consistent\" — PAC-ELC, \"Pac-Man ELeCts\": even Pac-Man must choose between eating fast and eating right. Quorum: \"Readers + Writers must outnumber the Nodes.\"",
    he: "\"אם יש Partition — Available או Consistent; אחרת (Else) — Latency או Consistent\" — PAC-ELC, \"פקמן בוחר\": אפילו פקמן צריך לבחור בין לאכול מהר לבין לאכול נכון. Quorum: \"קוראים + כותבים חייבים להיות יותר מה-Nodes.\""
  },
  pitfalls: [
    { en: "Saying 'we chose CA' for a distributed system. Partitions aren't a choice; a 'CA' system just behaves undefined when one happens.", he: "להגיד \"בחרנו CA\" על מערכת מבוזרת. Partitions זה לא בחירה; מערכת \"CA\" פשוט מתנהגת באופן לא מוגדר כשזה קורה." },
    { en: "Using eventual consistency for something that must be unique or never negative (usernames, inventory, balances).", he: "להשתמש ב-eventual consistency למשהו שחייב להיות ייחודי או לא שלילי לעולם (usernames, מלאי, יתרות)." },
    { en: "Setting QUORUM across regions in Cassandra and wondering why every request takes 100 ms. Use LOCAL_QUORUM.", he: "להגדיר QUORUM בין regions ב-Cassandra ולתהות למה כל בקשה לוקחת 100 ms. משתמשים ב-LOCAL_QUORUM." },
    { en: "Confusing CAP's C (linearizability) with ACID's C (constraints hold). Same letter, different idea.", he: "לבלבל בין ה-C של CAP (linearizability) ל-C של ACID (אילוצים מתקיימים). אותה אות, רעיון אחר." }
  ],
  interview: [
    {
      q: { en: "Is MongoDB CP or AP?", he: "MongoDB זה CP או AP?" },
      a: {
        en: "It depends on configuration — which is the real lesson. With a single primary per replica set, majority write concern and majority/linearizable read concern, it behaves CP (the minority side can't elect a primary). With w:1 and reads from secondaries, you get AP-like behavior with possible stale reads and rollback of unreplicated writes.",
        he: "תלוי בקונפיגורציה — וזה השיעור האמיתי. עם primary יחיד לכל replica set, write concern של majority ו-read concern של majority/linearizable, הוא מתנהג CP (הצד של המיעוט לא יכול לבחור primary). עם w:1 וקריאות מ-secondaries, מקבלים התנהגות כמו AP עם קריאות ישנות אפשריות ו-rollback של כתיבות שלא שוכפלו."
      }
    },
    {
      q: { en: "N=5. Pick R and W for fast reads while staying consistent.", he: "N=5. בחר R ו-W לקריאות מהירות תוך שמירה על consistency." },
      a: {
        en: "Need R + W > 5. For the fastest reads, R=1 and W=5 — but one node down blocks writes. A balanced choice is W=4, R=2 (tolerates 1 down for writes, 3 for reads) or the symmetric W=3, R=3 tolerating 2 down for both.",
        he: "צריך R + W > 5. לקריאות הכי מהירות, R=1 ו-W=5 — אבל node אחד שנופל חוסם כתיבות. בחירה מאוזנת היא W=4, R=2 (שורד 1 למטה בכתיבות, 3 בקריאות) או הסימטרי W=3, R=3 ששורד 2 למטה בשניהם."
      }
    }
  ],
  quiz: [
    {
      q: { en: "N=3, W=1, R=1. What do you get?", he: "N=3, W=1, R=1. מה מקבלים?" },
      options: [
        { en: "Strong consistency", he: "Strong consistency" },
        { en: "Lowest latency, but reads may be stale", he: "Latency הכי נמוך, אבל קריאות עלולות להיות ישנות" },
        { en: "Writes fail if any node is down", he: "כתיבות נכשלות אם node כלשהו למטה" },
        { en: "Split brain is impossible", he: "Split brain בלתי אפשרי" }
      ],
      answer: 1,
      explain: { en: "R+W = 2, not > 3, so read and write sets may not overlap. Fast and available, eventually consistent.", he: "R+W = 2, לא גדול מ-3, אז קבוצות הקריאה והכתיבה לא בהכרח חופפות. מהיר וזמין, eventually consistent." }
    },
    {
      q: { en: "During a network partition, etcd's minority side rejects writes. etcd is choosing...", he: "בזמן network partition, הצד של המיעוט ב-etcd דוחה כתיבות. etcd בוחר ב..." },
      options: [
        { en: "Consistency over availability (CP)", he: "Consistency על פני availability (CP)" },
        { en: "Availability over consistency (AP)", he: "Availability על פני consistency (AP)" },
        { en: "Latency over consistency (EL)", he: "Latency על פני consistency (EL)" },
        { en: "CA — no trade-off", he: "CA — בלי trade-off" }
      ],
      answer: 0,
      explain: { en: "Raft requires a majority. The minority would rather fail than risk two leaders and divergent data — exactly what you want for Kubernetes state.", he: "Raft דורש רוב. המיעוט מעדיף להיכשל מאשר להסתכן בשני leaders ו-data מתפצל — בדיוק מה שרוצים ל-state של Kubernetes." }
    },
    {
      q: { en: "What does the 'ELC' in PACELC describe?", he: "מה ה-'ELC' ב-PACELC מתאר?" },
      options: [
        { en: "Error, Leader, Commit phases", he: "שלבי Error, Leader, Commit" },
        { en: "Eventual Log Compaction", he: "Eventual Log Compaction" },
        { en: "Else (no partition): trade Latency vs Consistency", he: "Else (אין partition): trade-off בין Latency ל-Consistency" },
        { en: "Elastic Load Capacity", he: "Elastic Load Capacity" }
      ],
      answer: 2,
      explain: { en: "In normal operation, strong consistency needs coordination round trips; skipping them is faster but may return stale data.", he: "בפעולה רגילה, strong consistency דורש סבבי תיאום ברשת; לוותר עליהם מהיר יותר אבל עלול להחזיר data ישן." }
    },
    {
      q: { en: "Which feature most needs strong consistency?", he: "איזה פיצ'ר הכי צריך strong consistency?" },
      options: [
        { en: "Video view counter", he: "מונה צפיות בסרטון" },
        { en: "'People also bought' recommendations", he: "המלצות \"אנשים קנו גם\"" },
        { en: "Product description cache", he: "Cache של תיאור מוצר" },
        { en: "Claiming a unique username at signup", he: "תפיסת username ייחודי בהרשמה" }
      ],
      answer: 3,
      explain: { en: "Two users must never both get 'dana'. The others tolerate a few seconds of staleness without harm.", he: "אסור ששני משתמשים יקבלו את 'dana'. האחרים סובלים כמה שניות של חוסר עדכניות בלי נזק." }
    }
  ],
  related: ["db-replication", "db-sharding", "db-transactions", "db-sql-vs-nosql"]
});

INFRA.lessons.push({
  id: "db-backups",
  track: "data",
  order: 7,
  icon: "💾",
  level: 2,
  minutes: 14,
  title: { en: "Backups, PITR & Restores", he: "Backups, PITR ושחזורים" },
  tldr: {
    en: "Backups only exist if restores work: combine full backups with continuous WAL/binlog archiving for point-in-time recovery, keep 3-2-1 copies with one immutable, and test restores on a schedule.",
    he: "Backups קיימים רק אם השחזור עובד: משלבים full backups עם ארכוב רציף של WAL/binlog בשביל point-in-time recovery, שומרים 3-2-1 עותקים כשאחד immutable, ובודקים שחזורים לפי לוח זמנים."
  },
  intro: {
    en: `<p>At 14:32 somebody runs a DELETE on production and forgets the WHERE. They notice within seconds. "It's fine," a colleague says, "we have replicas." They look, and the rows are gone there too. "Then we have last night's backup." That one exists, but nobody has ever restored it, and it doesn't contain the orders that came in today.</p>
<p>A backup is worth only what you can get back from it. In this lesson we'll see which kinds of backup exist, how to return to 14:31:59 and lose almost nothing, how to keep an attacker from deleting your copies, and how to know, before the bad day, that a restore works.</p>`,
    he: `<p>ב-14:32 מישהו מריץ DELETE בפרודקשן ושוכח את ה-WHERE. הוא שם לב תוך שניות. "זה בסדר", אומר חבר לצוות, "יש לנו replicas". הם בודקים, והשורות נעלמו גם שם. "אז יש את ה-backup מאתמול בלילה". הוא באמת קיים, אבל אף אחד אף פעם לא שחזר אותו, ואין בו את ההזמנות שנכנסו היום.</p>
<p>backup שווה רק את מה שאפשר להחזיר ממנו. בשיעור הזה נראה אילו סוגים של backup יש, איך חוזרים ל-14:31:59 וכמעט לא מאבדים כלום, איך מונעים מתוקף למחוק את העותקים, ואיך יודעים, לפני היום הרע, שהשחזור עובד.</p>`
  },
  analogy: {
    en: "A full backup is a photo of your apartment. The WAL is a security camera recording every change since the photo. PITR = 'take the photo, then fast-forward the tape to 14:31:59, one second before the toddler drew on the wall'. A replica is a twin apartment — great if yours burns down, useless if the toddler draws in both at once.",
    he: "Full backup הוא תמונה של הדירה. ה-WAL הוא מצלמת אבטחה שמקליטה כל שינוי מאז התמונה. PITR = \"לוקחים את התמונה ומריצים את הסרט קדימה עד 14:31:59, שנייה לפני שהפעוט צייר על הקיר\". Replica היא דירת תאומה — מעולה אם שלך נשרפת, חסרת תועלת אם הפעוט מצייר בשתיהן באותו רגע."
  },
  sections: [
    {
      h: { en: "What goes into a backup?", he: "מה נכנס ל-backup?" },
      body: {
        en: `<p>There are two independent choices here. The first is how much to copy each time:</p>
<ul>
<li><strong>Full</strong>: everything, every time. The restore is simple, the backup is slow and large. For a 2 TB database, every night costs 2 TB.</li>
<li><strong>Incremental</strong>: only what changed since the <em>last backup of any kind</em>. It's the smallest and fastest to take. To restore, you need the full one and every incremental after it, in order, and one broken link breaks the chain.</li>
<li><strong>Differential</strong>: what changed since the <em>last full</em> one. It grows during the week, but a restore needs only two pieces, the full and the latest differential.</li>
</ul>
<p>The second choice is what you copy. A <strong>logical</strong> backup (<code>pg_dump</code>, <code>mysqldump</code>) exports SQL. It can move between versions, and it's great for a single table or a migration. At TB scale it's slow to restore, because rebuilding the indexes takes hours. A <strong>physical</strong> backup (<code>pg_basebackup</code>, pgBackRest, Percona XtraBackup) copies the data files. It restores quickly, but only to the same major version.</p>
<p><strong>Storage snapshots</strong> (EBS, Azure Disk, LVM, ZFS) are a third way. They are almost instant and copy only changed blocks. For a database, a snapshot must be at least <em>crash-consistent</em>, as if the power had been cut. Postgres and InnoDB recover from that with their WAL. If the data and the WAL are on different disks, take the snapshot of all volumes atomically.</p>
<p>None of these helps with today's orders. The backup is from last night, and the DELETE is from 14:32. What happened in between?</p>`,
        he: `<p>יש כאן שתי בחירות נפרדות. הראשונה היא כמה להעתיק בכל פעם:</p>
<ul>
<li><strong>Full</strong>: הכול, כל פעם. השחזור פשוט, וה-backup איטי וגדול. ל-database של 2 TB, כל לילה עולה 2 TB.</li>
<li><strong>Incremental</strong>: רק מה שהשתנה מאז <em>ה-backup האחרון מכל סוג</em>. הוא הקטן והמהיר ביותר לייצור. כדי לשחזר צריך את ה-full ואת כל ה-incrementals שאחריו, לפי הסדר, וחוליה שבורה אחת שוברת את השרשרת.</li>
<li><strong>Differential</strong>: מה שהשתנה מאז <em>ה-full האחרון</em>. הוא גדל במהלך השבוע, אבל לשחזור צריך רק שני חלקים, את ה-full ואת ה-differential האחרון.</li>
</ul>
<p>הבחירה השנייה היא מה מעתיקים. backup <strong>לוגי</strong> (<code>pg_dump</code>, <code>mysqldump</code>) מייצא SQL. הוא עובר בין גרסאות, ומעולה לטבלה בודדת או למיגרציה. ב-scale של TB הוא איטי בשחזור, כי בנייה מחדש של ה-indexes לוקחת שעות. backup <strong>פיזי</strong> (<code>pg_basebackup</code>, pgBackRest, Percona XtraBackup) מעתיק את קבצי ה-data. הוא משוחזר מהר, אבל רק לאותה major version.</p>
<p><strong>Storage snapshots</strong> (EBS, Azure Disk, LVM, ZFS) הם דרך שלישית. הם כמעט מיידיים ומעתיקים רק בלוקים שהשתנו (copy-on-write). ל-database, ה-snapshot חייב להיות לפחות <em>crash-consistent</em>, כאילו מישהו ניתק את החשמל. Postgres ו-InnoDB מתאוששים מזה בעזרת ה-WAL שלהם (WAL recovery). אם ה-data וה-WAL על דיסקים שונים, עושים snapshot אטומי לכל ה-volumes.</p>
<p>אף אחד מאלה לא עוזר להזמנות של היום. ה-backup הוא מאתמול בלילה, וה-DELETE הוא מ-14:32. מה קרה באמצע?</p>`
      }
    },
    {
      h: { en: "Rewinding to 14:31:59", he: "מחזירים את הסרט ל-14:31:59" },
      body: {
        en: `<p>The database itself wrote it down. Every change goes into the transaction log: WAL in Postgres, binlog in MySQL. If you archive that log continuously, you can restore the last base backup and replay the log up to any moment you like, such as the second before the bad <code>DELETE</code>. This is <strong>point-in-time recovery</strong>, or PITR.</p>
<p>In both databases, the command has to name the moment:</p>
<pre># Postgres (pgBackRest) - restore to just before the incident
pgbackrest --stanza=main --type=time \\
  --target="2025-06-12 14:31:59+00" --target-action=promote restore

# MySQL - replay binlog up to a moment
mysqlbinlog --stop-datetime="2025-06-12 14:31:59" binlog.000412 | mysql</pre>
<p>In the first command, look at <code>--target</code>. pgBackRest restores the files, replays the WAL up to 14:31:59, and then <code>promote</code> opens the database for writes. In MySQL, <code>mysqlbinlog</code> turns the log back into statements, stops at the given time, and pipes them into the server.</p>
<p>Two numbers describe how good this is. Your <strong>RPO</strong>, how much you may lose, is no longer "since last night" but "how often the WAL is archived": seconds, up to about a minute with <code>archive_timeout = 60</code>. Your <strong>RTO</strong>, how long it takes, is the time to fetch the base backup and replay everything since. A week of WAL can take hours to replay, which is why you keep taking fulls or differentials regularly.</p>
<blockquote>💡 Real world: in managed databases, PITR is a checkbox. RDS keeps 1-35 days, and restores to any second into a <em>new</em> instance. That means a new endpoint, so your runbook has to say how the applications are pointed to it.</blockquote>
<p>We can survive a mistake. What about someone who does it on purpose?</p>`,
        he: `<p>ה-database עצמו רשם את זה. כל שינוי נכנס ל-transaction log: ב-Postgres זה WAL, וב-MySQL זה binlog. אם מארכבים את ה-log הזה ברציפות, אפשר לשחזר את ה-base backup האחרון ולהריץ את ה-log עד איזה רגע שרוצים, למשל שנייה לפני ה-<code>DELETE</code> הרע. זה <strong>point-in-time recovery</strong>, בקיצור PITR.</p>
<p>בשני ה-databases, הפקודה צריכה לציין את הרגע:</p>
<pre># Postgres (pgBackRest) - restore to just before the incident
pgbackrest --stanza=main --type=time \\
  --target="2025-06-12 14:31:59+00" --target-action=promote restore

# MySQL - replay binlog up to a moment
mysqlbinlog --stop-datetime="2025-06-12 14:31:59" binlog.000412 | mysql</pre>
<p>בפקודה הראשונה הסתכל על <code>--target</code>. הכלי pgBackRest משחזר את הקבצים, מריץ את ה-WAL עד 14:31:59, ואז <code>promote</code> פותח את ה-database לכתיבות. ב-MySQL, הפקודה <code>mysqlbinlog</code> הופכת את ה-log בחזרה לפקודות, עוצרת בזמן שביקשת, ומעבירה אותן לשרת.</p>
<p>שני מספרים מתארים כמה זה טוב. ה-<strong>RPO</strong>, כמה אפשר לאבד, הוא כבר לא "מאז אתמול בלילה" אלא "כל כמה זמן ה-WAL מאורכב": שניות, ועד דקה עם <code>archive_timeout = 60</code>. ה-<strong>RTO</strong>, כמה זמן זה לוקח, הוא הזמן להביא את ה-base backup ולהריץ את כל מה שאחריו. הרצה של שבוע WAL יכולה לקחת שעות, ולכן ממשיכים לקחת fulls או differentials באופן קבוע.</p>
<blockquote>💡 מהשטח: ב-databases מנוהלים, PITR הוא checkbox. RDS שומר 1-35 ימים (retention), ומשחזר לכל שנייה לתוך instance <em>חדש</em>. זה אומר endpoint חדש, ולכן ה-runbook חייב להסביר איך מפנים אליו את האפליקציות.</blockquote>
<p>מטעות אפשר להתאושש. ומה עם מישהו שעושה את זה בכוונה?</p>`
      }
    },
    {
      h: { en: "Copies that nobody can delete", he: "עותקים שאף אחד לא יכול למחוק" },
      body: {
        en: `<p>An old rule says how many copies to keep: <strong>3-2-1</strong>. Keep <strong>3</strong> copies of the data, on <strong>2</strong> different types of storage, with <strong>1</strong> off-site, meaning in another region or account. The modern version is <strong>3-2-1-1-0</strong>. It adds <strong>1</strong> copy that is immutable or offline, and <strong>0</strong> errors when you verify a restore.</p>
<p>Why the extra copy? Because ransomware gangs go for the backups <em>first</em>, and so might an angry insider or a buggy script. If the admin credentials that can drop the database can also delete the backups, you don't have three copies. You have one.</p>
<p>So put a wall between them:</p>
<ul>
<li><strong>Object Lock (WORM)</strong>: S3 Object Lock in <em>compliance mode</em>, Azure immutable blob storage or GCS bucket lock. Until the retention period ends, nobody can delete the copy, not even root.</li>
<li><strong>A separate account</strong>: a "vault" account or subscription with different credentials (for example with AWS Backup Vault Lock).</li>
<li><strong>Encryption</strong> with keys you can still reach if the main account is compromised.</li>
</ul>
<blockquote>⚠️ Production tip: your backups contain all your PII. Encrypt them, restrict access, and apply the same retention and deletion duties. GDPR's "right to be forgotten" is a real headache with backups that are kept for long, so write your policy down.</blockquote>
<p>Now we have copies that survive an accident and an attack. One question is left, and it's the one our team couldn't answer at 14:32.</p>`,
        he: `<p>כלל ישן אומר כמה עותקים לשמור: <strong>3-2-1</strong>. שומרים <strong>3</strong> עותקים של ה-data, על <strong>2</strong> סוגי storage שונים, כש-<strong>1</strong> מהם מחוץ לאתר, כלומר ב-region או ב-account אחר. הגרסה המודרנית היא <strong>3-2-1-1-0</strong>. היא מוסיפה עותק <strong>1</strong> שהוא immutable או offline, ו-<strong>0</strong> שגיאות באימות השחזור.</p>
<p>למה צריך את העותק הנוסף? כי כנופיות ransomware הולכות <em>קודם כל</em> על ה-backups, וככה יכולים לעשות גם עובד כועס או סקריפט עם באג. אם ה-credentials של ה-admin שיכולים למחוק את ה-database יכולים גם למחוק את ה-backups, אין לך שלושה עותקים. יש לך אחד.</p>
<p>לכן שמים קיר ביניהם:</p>
<ul>
<li><strong>Object Lock (WORM)</strong>: שירותי S3 Object Lock ב-<em>compliance mode</em>, Azure immutable blob storage או GCS bucket lock. עד שתקופת ה-retention נגמרת, אף אחד לא יכול למחוק את העותק, אפילו לא root.</li>
<li><strong>Account נפרד</strong>: account או subscription של "כספת" עם credentials אחרים (למשל עם AWS Backup Vault Lock).</li>
<li><strong>הצפנה</strong> עם מפתחות שעדיין נגישים לך אם ה-account הראשי נפרץ.</li>
</ul>
<blockquote>⚠️ טיפ לפרודקשן: ב-backups נמצא כל ה-PII שלך. הצפן אותם, הגבל גישה, והחל עליהם את אותן חובות של retention ומחיקה. ה"זכות להישכח" של GDPR היא כאב ראש אמיתי ב-backups שנשמרים הרבה זמן, ולכן תעד את המדיניות שלך.</blockquote>
<p>עכשיו יש לנו עותקים ששורדים תאונה והתקפה. נשארה שאלה אחת, וזו השאלה שהצוות שלנו לא ידע לענות עליה ב-14:32.</p>`
      }
    },
    {
      h: { en: "Have you ever restored it?", he: "שחזרת אותו פעם?" },
      body: {
        en: `<p>The horror stories resemble each other. The backups "ran successfully" for months, and then turned out to be empty, or corrupt, or missing a tablespace, or encrypted with a key that was lost, or so slow to restore that the RTO was measured in days.</p>
<p>The best known is GitLab's, from 2017. An engineer deleted the production database directory by mistake. The company had five backup and replication mechanisms, and <em>none</em> of them worked cleanly. They restored from a 6-hour-old staging snapshot, a copy that existed by luck.</p>
<p>Make the restore a boring routine:</p>
<ul>
<li><strong>Automate it.</strong> A weekly job restores the latest backup to a scratch instance, runs a few sanity queries (row counts, the latest <code>created_at</code>), records how long it took, and destroys the instance.</li>
<li><strong>Measure the RTO for real.</strong> "Restoring 2 TB took 3h40m" is a number you can put in an SLO. "We have backups" isn't.</li>
<li><strong>Alert on what didn't happen</strong>: a missing backup, or a failure to archive WAL (<code>pg_stat_archiver.failed_count</code>).</li>
<li><strong>Practise restoring one table.</strong> The most common real request is "bring back just the <code>invoices</code> rows that a bug deleted yesterday".</li>
</ul>
<p>Now replay our afternoon with all this in place. The WAL is archived every minute. The team restores to 14:31:59 into a new instance, copies the deleted rows back into production, and keeps every order that came in after the mistake. They know roughly how long it will take, because the weekly test told them.</p>
<p>Remember the difference: a replica protects you from a broken machine, and a backup protects you from yourself. To turn this into a document that someone can follow at night, continue to <a href="#/lesson/db-restore-runbook">the restore runbook</a>. For the business side of RPO and RTO, see <a href="#/lesson/rel-bcdr">disaster recovery</a>.</p>`,
        he: `<p>סיפורי האימה דומים זה לזה. ה-backups "רצו בהצלחה" חודשים, ואז התברר שהם ריקים, או פגומים, או בלי tablespace, או מוצפנים עם מפתח שאבד, או כל כך איטיים לשחזור שה-RTO נמדד בימים.</p>
<p>הסיפור המוכר ביותר הוא של GitLab, מ-2017. מהנדס מחק בטעות את תיקיית ה-database של הפרודקשן. לחברה היו חמישה מנגנוני backup ו-replication, ו<em>אף אחד</em> מהם לא עבד נקי. הם שחזרו מ-snapshot של staging בן 6 שעות, עותק שהיה קיים במקרה.</p>
<p>הפוך את השחזור לשגרה משעממת:</p>
<ul>
<li><strong>אוטומציה.</strong> job שבועי משחזר את ה-backup האחרון ל-instance זמני, מריץ כמה queries לבדיקת שפיות (ספירת שורות, ה-<code>created_at</code> האחרון), רושם כמה זמן זה לקח, ומשמיד את ה-instance.</li>
<li><strong>מודדים RTO אמיתי.</strong> "שחזור של 2 TB לקח 3:40 שעות" הוא מספר שאפשר להכניס ל-SLO. "יש לנו backups" הוא לא.</li>
<li><strong>מתריעים על מה שלא קרה</strong>: backup חסר, או כישלון בארכוב WAL (<code>pg_stat_archiver.failed_count</code>).</li>
<li><strong>מתרגלים שחזור של טבלה אחת.</strong> הבקשה האמיתית הנפוצה ביותר היא "תחזירו רק את שורות ה-<code>invoices</code> שבאג מחק אתמול".</li>
</ul>
<p>עכשיו נריץ שוב את אחר הצהריים שלנו, כשכל זה קיים. ה-WAL מאורכב כל דקה. הצוות משחזר ל-14:31:59 לתוך instance חדש, מעתיק את השורות שנמחקו בחזרה לפרודקשן, ושומר כל הזמנה שנכנסה אחרי הטעות. הוא יודע בערך כמה זמן זה ייקח, כי הבדיקה השבועית סיפרה לו.</p>
<p>זכור את ההבדל: replica מגן עליך ממכונה שבורה, ו-backup מגן עליך מעצמך. כדי להפוך את זה למסמך שמישהו יכול לעקוב אחריו בלילה, המשך ל-<a href="#/lesson/db-restore-runbook">runbook של שחזור</a>. לצד העסקי של RPO ו-RTO, ראה <a href="#/lesson/rel-bcdr">disaster recovery</a>.</p>`
      }
    }
  ],
  diagram: `  Sun        Mon   Tue   Wed   Thu   Fri   Sat
  [FULL]     [i]   [i]   [i]   [i]   [i]   [i]     incremental: restore = FULL+Mon+...+day
  [FULL]     [d1]  [d2]  [d3]  [d4]  [d5]  [d6]    differential: restore = FULL + latest d

  PITR:
  [base backup 02:00] --WAL--WAL--WAL--WAL--X(14:32 DROP TABLE)
                       replay ----------> stop at 14:31:59, promote

  3-2-1-1-0:  3 copies | 2 media | 1 off-site | 1 immutable | 0 restore errors`,
  handsOn: [
    { cmd: "pg_dump -Fc -d shop -f shop.dump && pg_restore -l shop.dump | head", what: { en: "Take a compressed logical backup and list its contents.", he: "לוקחים backup לוגי דחוס ומציגים את התוכן שלו." } },
    { cmd: "pg_restore -d shop_restore -t invoices shop.dump", what: { en: "Restore a single table from a logical dump into a scratch DB — the most common real-life restore.", he: "משחזרים טבלה בודדת מ-dump לוגי ל-DB זמני — השחזור הכי נפוץ בחיים האמיתיים." } },
    { cmd: "psql -c \"SELECT archived_count, failed_count, last_archived_time, last_failed_time FROM pg_stat_archiver;\"", what: { en: "Check that WAL archiving (the backbone of PITR) is actually working.", he: "בודקים שארכוב ה-WAL (עמוד השדרה של PITR) באמת עובד." } },
    { cmd: "aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier prod --target-db-instance-identifier prod-restore --restore-time 2025-06-12T14:31:59Z", what: { en: "RDS PITR: restore to an exact second into a new instance.", he: "PITR ב-RDS: שחזור לשנייה מדויקת לתוך instance חדש." } }
  ],
  mnemonic: {
    en: "\"3-2-1-1-0: three copies, two media, one far away, one locked away, zero surprises.\" And the golden rule: \"Schrödinger's backup — it's both working and broken until you restore it.\"",
    he: "\"3-2-1-1-0: שלושה עותקים, שתי מדיות, אחד רחוק, אחד נעול, אפס הפתעות.\" וחוק הזהב: \"ה-backup של שרדינגר — הוא גם עובד וגם שבור, עד שמשחזרים אותו.\""
  },
  pitfalls: [
    { en: "Counting replicas or RAID as backups. They faithfully replicate DROP TABLE and ransomware encryption.", he: "לספור replicas או RAID כ-backups. הם משכפלים בנאמנות DROP TABLE והצפנה של ransomware." },
    { en: "Backups stored in the same account/region with the same credentials as production — one compromise or one region outage takes both.", he: "Backups באותו account/region עם אותם credentials כמו פרודקשן — פריצה אחת או נפילת region אחת לוקחת את שניהם." },
    { en: "WAL archiving silently failing for weeks (full bucket, expired credentials) — PITR window is actually zero.", he: "ארכוב WAL שנכשל בשקט שבועות (bucket מלא, credentials שפגו) — חלון ה-PITR בפועל הוא אפס." },
    { en: "Never timing a restore, then discovering during an incident that 4 TB from cold storage takes 14 hours.", he: "אף פעם לא למדוד שחזור, ואז לגלות באמצע אירוע ש-4 TB מ-cold storage לוקחים 14 שעות." }
  ],
  interview: [
    {
      q: { en: "Someone ran a bad UPDATE at 14:32 that corrupted a column in prod. Walk through recovery.", he: "מישהו הריץ UPDATE רע ב-14:32 שהשחית עמודה בפרודקשן. תעבור על השחזור." },
      a: {
        en: "Stop the bleeding (disable the job/feature). Don't overwrite prod. PITR-restore to a new instance at 14:31:59. Extract the affected column/rows from the restored copy, and carefully merge them back into prod (UPDATE ... FROM restored data), preserving legitimate writes made after 14:32. Verify, then post-mortem: why could this UPDATE run unreviewed?",
        he: "עוצרים את הדימום (מכבים את ה-job או הפיצ'ר). לא דורסים את פרודקשן. עושים PITR ל-instance חדש ל-14:31:59. מחלצים את העמודה או השורות שנפגעו מהעותק המשוחזר, וממזגים בזהירות חזרה לפרודקשן (UPDATE ... FROM מה-data המשוחזר), תוך שמירה על כתיבות לגיטימיות אחרי 14:32. מאמתים, ואז post-mortem: איך ה-UPDATE הזה רץ בלי review?"
      }
    },
    {
      q: { en: "How do you protect backups from ransomware?", he: "איך מגינים על backups מ-ransomware?" },
      a: {
        en: "Immutable storage (S3 Object Lock compliance mode / Vault Lock), copies in a separate account with separate credentials and MFA, least-privilege so prod roles can write but not delete backups, an offline/air-gapped copy for crown jewels, and regular restore tests to prove they're usable.",
        he: "Storage שלא ניתן לשינוי (S3 Object Lock ב-compliance mode / Vault Lock), עותקים ב-account נפרד עם credentials ו-MFA נפרדים, least-privilege כך שתפקידי פרודקשן יכולים לכתוב אבל לא למחוק backups, עותק offline/air-gapped ל\"יהלומי הכתר\", וטסטים קבועים לשחזור שמוכיחים שהם שמישים."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Nightly full backup at 02:00 plus continuous WAL archiving. Bad DELETE at 15:00. Best possible recovery point?", he: "Full backup כל לילה ב-02:00 ועוד ארכוב WAL רציף. DELETE רע ב-15:00. מה נקודת השחזור הכי טובה?" },
      options: [
        { en: "02:00 today", he: "02:00 היום" },
        { en: "02:00 yesterday", he: "02:00 אתמול" },
        { en: "Just before 15:00, via PITR", he: "ממש לפני 15:00, עם PITR" },
        { en: "Only the latest replica state", he: "רק המצב האחרון של ה-replica" }
      ],
      answer: 2,
      explain: { en: "Base backup + WAL replay lets you stop at any moment up to the last archived WAL — seconds before the incident.", he: "Base backup ועוד הרצת WAL מאפשרים לעצור בכל רגע עד ה-WAL האחרון שאורכב — שניות לפני האירוע." }
    },
    {
      q: { en: "Restore from a differential backup requires...", he: "שחזור מ-differential backup דורש..." },
      options: [
        { en: "The last full + every differential since", he: "ה-full האחרון ועוד כל ה-differentials מאז" },
        { en: "The last full + the latest differential only", he: "ה-full האחרון ועוד ה-differential האחרון בלבד" },
        { en: "Only the latest differential", he: "רק ה-differential האחרון" },
        { en: "Every incremental since the beginning of time", he: "כל ה-incrementals מתחילת הזמן" }
      ],
      answer: 1,
      explain: { en: "Each differential contains all changes since the last full, so only the newest is needed. Incrementals need the whole chain.", he: "כל differential מכיל את כל השינויים מאז ה-full האחרון, אז צריך רק את החדש ביותר. incrementals צריכים את כל השרשרת." }
    },
    {
      q: { en: "Which control best defends backups against an attacker with stolen prod admin credentials?", he: "איזה מנגנון הכי מגן על backups מתוקף עם credentials גנובים של admin בפרודקשן?" },
      options: [
        { en: "Taking backups more often", he: "לקחת backups יותר תכוף" },
        { en: "Storing backups on faster SSDs", he: "לשמור backups על SSD מהיר יותר" },
        { en: "Adding more read replicas", he: "להוסיף עוד read replicas" },
        { en: "Immutable (Object Lock) copies in a separate account", he: "עותקים immutable (Object Lock) ב-account נפרד" }
      ],
      answer: 3,
      explain: { en: "If the attacker's credentials can't delete or modify the copies, and retention can't be shortened, the backups survive.", he: "אם ה-credentials של התוקף לא יכולים למחוק או לשנות את העותקים, ואי אפשר לקצר את ה-retention, ה-backups שורדים." }
    }
  ],
  playground: "dr",
  related: ["rel-bcdr", "db-replication", "storage-io", "k8s-storage"]
});

INFRA.lessons.push({
  id: "db-operations",
  track: "data",
  order: 8,
  icon: "🛠️",
  level: 2,
  minutes: 15,
  title: { en: "Running Databases in Production", he: "להריץ databases בפרודקשן" },
  tldr: {
    en: "Most DB outages are self-inflicted: connection storms, locking migrations, full disks. Pool connections, migrate with expand/contract, prefer managed DBs, and watch a handful of key metrics.",
    he: "רוב ה-outages של DB הם עבודה עצמית: סערות connections, migrations שנועלים, דיסקים מלאים. עושים pooling ל-connections, migrations עם expand/contract, מעדיפים DB מנוהל, ומנטרים חופן מטריקות מפתח."
  },
  intro: {
    en: `<p>The feature is small: rename a column, <code>name</code> to <code>full_name</code>. The migration takes a fraction of a second on staging. In production, at noon, it's started during a normal deploy. Within a minute the site is down. The old pods ask for a column that no longer exists, requests pile up, and the database begins to refuse new connections.</p>
<p>Nothing here is exotic, and that's the point. Most database outages are something we did to ourselves: too many connections, a migration that locks, a disk that filled up. In this lesson we'll go through these one by one, rename that column without anybody noticing, and pick the few metrics that warn you in time.</p>`,
    he: `<p>הפיצ'ר קטן: לשנות שם של עמודה, מ-<code>name</code> ל-<code>full_name</code>. ה-migration לוקח חלקיק שנייה ב-staging. בפרודקשן, בצהריים, מריצים אותו בתוך deploy רגיל. תוך דקה האתר למטה. ה-pods הישנים מבקשים עמודה שכבר לא קיימת, הבקשות נערמות, וה-database מתחיל לסרב ל-connections חדשים.</p>
<p>אין כאן שום דבר אקזוטי, וזו הנקודה. רוב התקלות ב-databases הן משהו שעשינו לעצמנו: migration שנועל, דיסק שהתמלא או יותר מדי connections. בשיעור הזה נעבור עליהן אחת אחת, נשנה את שם העמודה בלי שאף אחד ישים לב, ונבחר את המטריקות המעטות שמזהירות בזמן.</p>`
  },
  analogy: {
    en: "A database is a popular restaurant kitchen. Connections are seats: give every passer-by their own chair and the room jams (pooling = a host seating people efficiently). Migrations are renovating while serving dinner: build the new counter first, move people over, then tear down the old one — never knock out the wall mid-service.",
    he: "Database הוא מטבח של מסעדה פופולרית. Connections הם כיסאות: תן לכל עובר אורח כיסא משלו והחדר נתקע (pooling = מארחת שמושיבה אנשים ביעילות). Migrations זה שיפוץ תוך כדי הגשת ארוחת ערב: בונים קודם את הדלפק החדש, מעבירים אנשים, ורק אז מפרקים את הישן — אף פעם לא שוברים קיר באמצע משמרת."
  },
  sections: [
    {
      h: { en: "Why does it refuse connections?", he: "למה הוא מסרב ל-connections?" },
      body: {
        en: `<p>In Postgres, a connection isn't cheap. Each one is a separate process of the operating system, with ~5-10 MB of RAM and more for each query (<code>work_mem</code>). That's why <code>max_connections</code> is only 100 by default.</p>
<p>Now multiply. 40 Kubernetes pods, each with a pool of 20, may open <strong>800 connections</strong>. During a deploy it's worse, because old and new pods live side by side. The database spends its time switching between processes, memory runs out, and new pods are told <code>FATAL: sorry, too many clients already</code>.</p>
<p>The fix has two layers. In the application, keep a <strong>modest pool</strong> (HikariCP, SQLAlchemy, pgx). In front of the database, put a <strong>pooler</strong> such as <strong>PgBouncer</strong> (or RDS Proxy, pgcat, and ProxySQL for MySQL). Thousands of clients connect to it, and it passes their work over a few dozen real connections. With <code>pool_mode = transaction</code>, a real connection is borrowed only while a transaction runs.</p>
<p>How many real connections do you need? Far fewer than people expect. A good start is <strong>connections ≈ (CPU cores × 2) + effective disk spindles</strong>, so about 20-30 for a database with 16 vCPUs. Beyond that, active connections only stand in line inside the database, and make everyone slower.</p>
<blockquote>⚠️ Production tip: PgBouncer in transaction mode breaks anything that belongs to a session: <code>SET</code> variables, advisory locks, <code>LISTEN</code>, and (before PgBouncer 1.21) named prepared statements. Check your driver settings before you turn it on.</blockquote>
<p>That explains the refused connections. What about the pods that asked for a missing column?</p>`,
        he: `<p>connection ב-Postgres הוא לא דבר זול. כל אחד הוא process נפרד של מערכת ההפעלה, עם 5-10 MB RAM ועוד זיכרון לכל query (<code>work_mem</code>). לכן ברירת המחדל של <code>max_connections</code> היא רק 100.</p>
<p>עכשיו נכפיל. 40 pods ב-Kubernetes, לכל אחד pool של 20, יכולים לפתוח <strong>800 connections</strong>. בזמן deploy זה גרוע יותר, כי pods ישנים וחדשים חיים זה לצד זה. ה-database מבזבז את הזמן על מעבר בין processes (context switching), הזיכרון נגמר, ו-pods חדשים מקבלים <code>FATAL: sorry, too many clients already</code>.</p>
<p>לתיקון יש שתי שכבות. באפליקציה שומרים על <strong>pool צנוע</strong> (HikariCP, SQLAlchemy, pgx). לפני ה-database שמים <strong>pooler</strong> כמו <strong>PgBouncer</strong> (או RDS Proxy, pgcat, ו-ProxySQL ל-MySQL). אלפי לקוחות מתחברים אליו, והוא מעביר את העבודה שלהם על כמה עשרות connections אמיתיים. עם <code>pool_mode = transaction</code>, ה-connection האמיתי מושאל רק בזמן שטרנזקציה רצה.</p>
<p>כמה connections אמיתיים צריך? הרבה פחות ממה שאנשים מצפים. נקודת התחלה טובה היא <strong>connections ≈ (ליבות CPU × 2) + מספר הדיסקים האפקטיבי</strong>, כלומר בערך 20-30 ל-database עם 16 vCPU. מעבר לזה, connections פעילים רק עומדים בתור בתוך ה-database, ומאטים את כולם (overhead).</p>
<blockquote>⚠️ טיפ לפרודקשן: PgBouncer ב-transaction mode שובר כל דבר ששייך ל-session (ה-state שלו): משתני <code>SET</code>, advisory locks, <code>LISTEN</code>, ו-(לפני PgBouncer 1.21) prepared statements עם שם. בדוק את הגדרות ה-driver לפני שאתה מדליק את זה.</blockquote>
<p>זה מסביר את ה-connections שנדחו. מה עם ה-pods שביקשו עמודה שלא קיימת?</p>`
      }
    },
    {
      h: { en: "Renaming a column without anyone noticing", he: "לשנות שם של עמודה בלי שאף אחד ישים לב" },
      body: {
        en: `<p>During a rolling deploy, the old and the new version of the application run <em>at the same time</em>, against the same schema. A migration must therefore suit both of them. Renaming <code>users.name</code> to <code>full_name</code> in one step suits only the new one. The way around it is called <strong>expand / contract</strong>: first add, much later remove.</p>
<ol>
<li><strong>Expand.</strong> Add <code>full_name</code> (nullable), and deploy code that writes to both columns.</li>
<li><strong>Backfill.</strong> Copy the old rows in small batches, for example 5,000 rows per transaction with a pause between them, so that locks stay short and the replicas keep up (no replication lag).</li>
<li><strong>Switch reads.</strong> Deploy code that reads from <code>full_name</code>.</li>
<li><strong>Contract.</strong> Stop writing <code>name</code>, and drop it in a later release.</li>
</ol>
<p>At every step the previous version of the code still works, so you can also roll back at every step.</p>
<p>There's a second trap, in the lock. In Postgres, even an <code>ALTER TABLE</code> that takes a millisecond needs an <code>ACCESS EXCLUSIVE</code> lock on the table. If a long report is reading it, the ALTER waits, and every query that comes later waits behind the ALTER. A fast migration has just stopped the site. So always run <code>SET lock_timeout = '3s';</code> before DDL, let it fail, and retry.</p>
<p>For the heavier changes, use the tools that don't lock for long: <code>CREATE INDEX CONCURRENTLY</code> for indexes, and for constraints, add them as <code>NOT VALID</code> and run <code>VALIDATE CONSTRAINT</code> separately. For huge MySQL tables there are gh-ost and pt-online-schema-change.</p>
<p>If all this sounds like a lot of work, you may wonder whether someone else could do it.</p>`,
        he: `<p>בזמן rolling deploy, הגרסה הישנה והחדשה של האפליקציה רצות <em>במקביל</em>, מול אותו schema. לכן migration חייב להתאים לשתיהן. לשנות את <code>users.name</code> ל-<code>full_name</code> בצעד אחד מתאים רק לחדשה. הדרך לעקוף את זה נקראת <strong>expand / contract</strong>: קודם מוסיפים, ורק הרבה אחר כך מוחקים.</p>
<ol>
<li><strong>Expand.</strong> מוסיפים את <code>full_name</code> (nullable), ועושים deploy לקוד שכותב לשתי העמודות.</li>
<li><strong>Backfill.</strong> מעתיקים את השורות הישנות ב-batches קטנים, למשל 5,000 שורות לטרנזקציה עם הפסקה ביניהן, כדי שה-locks יהיו קצרים ולא יצטבר replication lag.</li>
<li><strong>מחליפים קריאות.</strong> עושים deploy לקוד שקורא מ-<code>full_name</code>.</li>
<li><strong>Contract.</strong> מפסיקים לכתוב ל-<code>name</code>, ומוחקים אותה ב-release מאוחר יותר.</li>
</ol>
<p>בכל צעד הגרסה הקודמת של הקוד עדיין עובדת, ולכן בכל צעד אפשר גם לעשות rollback.</p>
<p>יש מלכודת שנייה, ב-lock. ב-Postgres, גם <code>ALTER TABLE</code> שלוקח מילישנייה צריך lock מסוג <code>ACCESS EXCLUSIVE</code> על הטבלה. אם דוח ארוך קורא ממנה, ה-ALTER מחכה, וכל query שמגיע אחר כך מחכה מאחורי ה-ALTER. migration מהיר עצר הרגע את האתר. לכן תמיד מריצים <code>SET lock_timeout = '3s';</code> לפני DDL, נותנים לו להיכשל, ועושים retry.</p>
<p>לשינויים הכבדים יותר יש כלים שלא נועלים לאורך זמן: <code>CREATE INDEX CONCURRENTLY</code> ל-indexes, ול-constraints מוסיפים אותם כ-<code>NOT VALID</code> ומריצים <code>VALIDATE CONSTRAINT</code> בנפרד. לטבלאות MySQL ענקיות יש את gh-ost ואת pt-online-schema-change.</p>
<p>אם כל זה נשמע כמו הרבה עבודה, אולי תשאל אם מישהו אחר יכול לעשות אותה.</p>`
      }
    },
    {
      h: { en: "Should you run it yourself?", he: "האם להפעיל אותו בעצמך?" },
      body: {
        en: `<p>Part of the work can be bought. A <strong>managed</strong> service (AWS RDS and Aurora, Google Cloud SQL and AlloyDB, Azure SQL Database and Azure Database for PostgreSQL) takes care of provisioning, patching, automatic backups with PITR, Multi-AZ failover, monitoring and growing the storage. You give up superuser access, some extensions and kernel tuning, and you pay roughly 1.5-3x the price of the bare VM.</p>
<p><strong>Self-hosted</strong> means VMs, or Kubernetes with an operator such as CloudNativePG, Zalando or Percona. You get full control and a lower bill. You also get the failover, the backups, the upgrades, the security patches and the 3 AM pages, and on Kubernetes the storage as well (PVs, StorageClass, volume expansion).</p>
<table>
<tr><th></th><th>Managed</th><th>Self-hosted</th></tr>
<tr><td>Time to production</td><td>Minutes</td><td>Days-weeks</td></tr>
<tr><td>Backups/PITR/failover</td><td>Built in</td><td>You build &amp; test</td></tr>
<tr><td>Control / extensions</td><td>Limited</td><td>Full</td></tr>
<tr><td>Cost at large scale</td><td>Higher</td><td>Lower (+ people cost)</td></tr>
</table>
<p>The last row holds the argument. The VM is cheaper, and the people aren't.</p>
<blockquote>💡 Real world: for most teams, the DBA hours saved make managed the cheaper option. Run it yourself when you have database expertise in-house and a concrete need: cost at very large scale, an extension that isn't supported, or a strict on-prem requirement.</blockquote>
<p>Notice what isn't on the managed list. Nobody at your cloud provider will fix your connection pool or your migrations. Those stay with you, and so does knowing that something is about to break.</p>`,
        he: `<p>חלק מהעבודה אפשר לקנות. שירות <strong>מנוהל</strong> (AWS RDS ו-Aurora, Google Cloud SQL ו-AlloyDB, Azure SQL Database ו-Azure Database for PostgreSQL) מטפל ב-provisioning, ב-patching, ב-backups אוטומטיים עם PITR, ב-failover של Multi-AZ, בניטור ובהגדלת ה-storage (autoscaling). מוותרים על superuser, על חלק מה-extensions ועל כיוונון kernel, ומשלמים בערך פי 1.5-3 ממחיר ה-VM לבדו.</p>
<p><strong>Self-hosted</strong> אומר VMs, או Kubernetes עם operators כמו CloudNativePG, Zalando או Percona. מקבלים שליטה מלאה וחשבון נמוך יותר. מקבלים גם את ה-failover, ה-backups, השדרוגים, ה-security patches וההתראות בשלוש לפנות בוקר, וב-Kubernetes גם את ה-storage (PVs, StorageClass, הגדלת volume).</p>
<table>
<tr><th></th><th>מנוהל</th><th>Self-hosted</th></tr>
<tr><td>זמן עד פרודקשן</td><td>דקות</td><td>ימים-שבועות</td></tr>
<tr><td>Backups/PITR/failover</td><td>מובנה</td><td>אתה בונה ובודק</td></tr>
<tr><td>שליטה / extensions</td><td>מוגבל</td><td>מלא</td></tr>
<tr><td>עלות ב-scale גדול</td><td>גבוהה יותר</td><td>נמוכה יותר (+ עלות אנשים)</td></tr>
</table>
<p>הטיעון כולו בשורה האחרונה. ה-VM זול יותר, והאנשים לא.</p>
<blockquote>💡 מהשטח: לרוב הצוותים, שעות ה-DBA שנחסכות הופכות את המנוהל לאפשרות הזולה יותר. עושים self-host כשיש מומחיות database בבית וצורך קונקרטי: עלות ב-scale מאוד גדול, extension שלא נתמך, או דרישת on-prem קשיחה.</blockquote>
<p>שים לב מה לא נמצא ברשימה של המנוהל. אף אחד אצל ספק הענן לא יתקן את ה-connection pool או את ה-migrations שלך. הם נשארים אצלך, וגם הידיעה שמשהו עומד להישבר.</p>`
      }
    },
    {
      h: { en: "What to put on the dashboard", he: "מה לשים ב-dashboard" },
      body: {
        en: `<p>A database exports hundreds of metrics. These few answer the questions that matter, starting from what users feel:</p>
<ul>
<li><strong>Is it slow?</strong> Query latency p50/p95/p99 and throughput (QPS/TPS), from <code>pg_stat_statements</code> or from the database spans in your application.</li>
<li><strong>Is it running out of connections?</strong> Active, idle and maximum. In PgBouncer, watch the clients that wait (<code>cl_waiting</code>). That number rises before the errors begin.</li>
<li><strong>Is the machine at its limit?</strong> CPU, memory, IOPS, disk throughput and latency. In the cloud, watch <em>burst credits</em> too: gp2 volumes and burstable instances fall off a cliff when the credits reach 0.</li>
<li><strong>Is the disk filling up?</strong> A full disk stops writes at once. Alert at 80%, and also on the <em>growth trend</em> (<code>predict_linear</code> in Prometheus).</li>
<li><strong>Is the data in memory?</strong> The cache hit ratio in Postgres should be > 99% for OLTP: <code>sum(blks_hit) / sum(blks_hit + blks_read)</code> from <code>pg_stat_database</code>.</li>
<li><strong>Is something growing quietly?</strong> Replication lag, locks waiting and deadlocks, long-running transactions, dead tuples and bloat, and the age of the transaction ID (to stay away from wraparound).</li>
</ul>
<p>To collect them, use postgres_exporter or mysqld_exporter with Prometheus, or CloudWatch and Performance Insights on RDS.</p>
<p>Let's run that noon deploy once more. This time the release only adds <code>full_name</code>, with a <code>lock_timeout</code>, and writes to both columns. A pooler absorbs the extra pods. Somebody looks at <code>cl_waiting</code> and at p99 for a few minutes, and goes to lunch. The old column is dropped two weeks later.</p>
<p>That's the whole lesson: pool the connections, expand before you contract, and watch the few numbers that move first. For more migration recipes, continue to <a href="#/lesson/db-migrations-zero-downtime">zero-downtime migrations</a>. For the pool arithmetic in depth, see <a href="#/lesson/db-connections">database connections</a>.</p>`,
        he: `<p>database מייצא מאות מטריקות. המעטות האלה עונות על השאלות החשובות, החל ממה שהמשתמשים מרגישים:</p>
<ul>
<li><strong>הוא איטי?</strong> Query latency p50/p95/p99 ו-throughput (QPS/TPS), מ-<code>pg_stat_statements</code> או מה-spans של ה-database באפליקציה.</li>
<li><strong>נגמרים לו ה-connections?</strong> פעילים, idle ומקסימום (max). ב-PgBouncer מסתכלים על הלקוחות שמחכים (<code>cl_waiting</code>). המספר הזה עולה לפני שהשגיאות מתחילות.</li>
<li><strong>המכונה בקצה?</strong> CPU, זיכרון, IOPS, throughput ו-latency של הדיסק. בענן מסתכלים גם על <em>burst credits</em>: volumes מסוג gp2 ו-instances מסוג burstable נופלים מצוק כשה-credits מגיעים ל-0.</li>
<li><strong>הדיסק מתמלא?</strong> דיסק מלא עוצר כתיבות בבת אחת. מתריעים ב-80%, וגם על <em>מגמת הגידול</em> (<code>predict_linear</code> ב-Prometheus).</li>
<li><strong>ה-data בזיכרון?</strong> ה-cache hit ratio ב-Postgres (ה-buffer hits) צריך להיות > 99% ב-OLTP: <code>sum(blks_hit) / sum(blks_hit + blks_read)</code> מ-<code>pg_stat_database</code>.</li>
<li><strong>משהו גדל בשקט?</strong> Replication lag, המתנות ל-locks ו-deadlocks, טרנזקציות ארוכות, dead tuples ו-bloat, והגיל של ה-transaction ID (כדי להתרחק מ-wraparound).</li>
</ul>
<p>כדי לאסוף אותן משתמשים ב-postgres_exporter או ב-mysqld_exporter עם Prometheus, או ב-CloudWatch וב-Performance Insights ב-RDS.</p>
<p>בוא נריץ את ה-deploy של הצהריים פעם נוספת. הפעם ה-release רק מוסיף את <code>full_name</code>, עם <code>lock_timeout</code>, וכותב לשתי העמודות. pooler סופג את ה-pods הנוספים. מישהו מסתכל כמה דקות על <code>cl_waiting</code> ועל p99, והולך לאכול. העמודה הישנה נמחקת אחרי שבועיים.</p>
<p>זה כל השיעור: pooling ל-connections, קודם expand ורק אחר כך contract, ועין על המספרים המעטים שזזים ראשונים. לעוד מתכונים של migrations, המשך ל-<a href="#/lesson/db-migrations-zero-downtime">migrations בלי downtime</a>. לחשבון של ה-pool לעומק, ראה <a href="#/lesson/db-connections">connections ל-database</a>.</p>`
      }
    }
  ],
  diagram: `  Without pooler:                       With PgBouncer (transaction mode):
  40 pods x 20 conns = 800  --->  DB    40 pods x 20 = 800 --> [PgBouncer] --25--> DB
  (800 processes, RAM gone)            (800 cheap client conns)   (25 real backends)

  Expand / contract rename name -> full_name:
  v1: [name]            v2: [name, full_name]  write both   backfill in batches
  v3: read full_name    v4: stop writing name               v5: DROP COLUMN name`,
  handsOn: [
    { cmd: "psql -c \"SELECT state, count(*) FROM pg_stat_activity GROUP BY state;\"", what: { en: "See how many connections are active vs idle vs idle-in-transaction right now.", he: "רואים כמה connections פעילים, idle או idle in transaction כרגע." } },
    { cmd: "psql -p 6432 -U pgbouncer pgbouncer -c 'SHOW POOLS;'", what: { en: "PgBouncer admin console: watch cl_active, cl_waiting and sv_active per pool.", he: "קונסולת הניהול של PgBouncer: מסתכלים על cl_active, cl_waiting ו-sv_active לכל pool." } },
    { cmd: "psql -c \"SET lock_timeout = '3s'; ALTER TABLE users ADD COLUMN full_name text;\"", what: { en: "Safe DDL habit: fail fast instead of queueing every query behind your ALTER.", he: "הרגל DDL בטוח: נכשלים מהר במקום לתקוע כל query מאחורי ה-ALTER." } },
    { cmd: "psql -c \"SELECT datname, round(100.0*blks_hit/nullif(blks_hit+blks_read,0),2) AS hit_pct, xact_commit, deadlocks FROM pg_stat_database;\"", what: { en: "Quick health check: cache hit ratio, commits and deadlocks per database.", he: "בדיקת בריאות מהירה: cache hit ratio, commits ו-deadlocks לכל database." } }
  ],
  mnemonic: {
    en: "\"Pool it, Expand it, Contract it, Watch it.\" And for pool size: \"Cores times two, plus the disks — more than that just adds the risks.\"",
    he: "\"Pool, Expand, Contract, Watch.\" ולגודל ה-pool: \"ליבות כפול שתיים, ועוד הדיסקים — יותר מזה זה רק סיכונים.\""
  },
  pitfalls: [
    { en: "Scaling app pods without thinking about DB connections: autoscaler goes 10 → 60 pods and the DB hits max_connections exactly during the traffic spike.", he: "לעשות scale ל-pods בלי לחשוב על connections ל-DB: ה-autoscaler עולה מ-10 ל-60 pods וה-DB מגיע ל-max_connections בדיוק בזמן ה-spike." },
    { en: "Running a migration that rewrites a big table (changing a column type, adding a column with a volatile default) during business hours — table locked for 40 minutes.", he: "להריץ migration שכותב מחדש טבלה גדולה (שינוי טיפוס עמודה, הוספת עמודה עם default וולטילי) בשעות פעילות — הטבלה נעולה 40 דקות." },
    { en: "Backfilling 50M rows in one UPDATE: huge lock duration, WAL spike, replicas lagging by minutes.", he: "Backfill של 50 מיליון שורות ב-UPDATE אחד: lock ארוך, קפיצה ב-WAL, replicas עם lag של דקות." },
    { en: "Alerting on disk at 95% only — by the time anyone wakes up, the DB is read-only.", he: "להתריע על דיסק רק ב-95% — עד שמישהו מתעורר, ה-DB כבר read-only." }
  ],
  interview: [
    {
      q: { en: "Your app gets 'too many connections' during deploys. Diagnose and fix.", he: "האפליקציה מקבלת 'too many connections' בזמן deploys. תאבחן ותתקן." },
      a: {
        en: "During a rolling deploy, old and new pods coexist, temporarily doubling connections (pods × pool size). Fix: put PgBouncer/RDS Proxy in front, shrink per-pod pools, set maxSurge sensibly, make sure old pods close pools on SIGTERM, and size max_connections for the pooler, not for every client.",
        he: "בזמן rolling deploy, pods ישנים וחדשים חיים יחד, וזה מכפיל זמנית את ה-connections (pods × גודל pool). התיקון: PgBouncer/RDS Proxy מלפנים, הקטנת ה-pool לכל pod, maxSurge הגיוני, לוודא ש-pods ישנים סוגרים את ה-pool ב-SIGTERM, ולתכנן את max_connections ל-pooler ולא לכל לקוח."
      }
    },
    {
      q: { en: "How do you rename a column with zero downtime?", he: "איך משנים שם של עמודה בלי downtime?" },
      a: {
        en: "Expand/contract: add the new column, dual-write, backfill in batches, switch reads, stop writing the old column, drop it in a later release. Each step is backward compatible with the previous app version, so rolling deploys and rollbacks are safe.",
        he: "Expand/contract: מוסיפים עמודה חדשה, כותבים לשתיהן, backfill ב-batches, מחליפים קריאות, מפסיקים לכתוב לישנה, ומוחקים אותה ב-release מאוחר יותר. כל שלב תואם לאחור לגרסת האפליקציה הקודמת, כך ש-rolling deploys ו-rollbacks בטוחים."
      }
    },
    {
      q: { en: "Which 5 DB metrics would you put on the first dashboard?", he: "אילו 5 מטריקות DB היית שם ב-dashboard הראשון?" },
      a: {
        en: "Query latency p99 (plus top queries by total time), connections used vs max (and pooler wait queue), CPU/IOPS saturation, free disk with growth trend, and replication lag. Close runners-up: lock waits/deadlocks and oldest transaction age.",
        he: "Query latency p99 (ועוד ה-queries המובילים לפי זמן כולל), connections בשימוש מול max (ותור ההמתנה ב-pooler), רוויה של CPU/IOPS, מקום פנוי בדיסק עם מגמת גידול, ו-replication lag. מקומות קרובים: המתנות ל-locks / deadlocks וגיל הטרנזקציה הכי ישנה."
      }
    }
  ],
  quiz: [
    {
      q: { en: "50 pods, each with a pool of 20, against Postgres with max_connections=200. What happens at full load?", he: "50 pods, לכל אחד pool של 20, מול Postgres עם max_connections=200. מה קורה בעומס מלא?" },
      options: [
        { en: "Postgres queues the extra 800 connections automatically", he: "Postgres שם אוטומטית בתור את 800 ה-connections העודפים" },
        { en: "Connections beyond 200 are refused with 'too many clients'", he: "Connections מעבר ל-200 נדחים עם 'too many clients'" },
        { en: "Postgres raises max_connections dynamically", he: "Postgres מעלה את max_connections באופן דינמי" },
        { en: "Nothing — idle connections don't count", he: "כלום — connections idle לא נספרים" }
      ],
      answer: 1,
      explain: { en: "1,000 potential connections vs a hard limit of 200 (idle ones count too). A pooler like PgBouncer is the standard fix.", he: "1,000 connections אפשריים מול גבול קשיח של 200 (גם idle נספרים). Pooler כמו PgBouncer הוא הפתרון הסטנדרטי." }
    },
    {
      q: { en: "First step of an expand/contract migration to rename a column?", he: "מה הצעד הראשון ב-migration של expand/contract לשינוי שם עמודה?" },
      options: [
        { en: "ALTER TABLE ... RENAME COLUMN", he: "ALTER TABLE ... RENAME COLUMN" },
        { en: "Drop the old column", he: "למחוק את העמודה הישנה" },
        { en: "Add the new column and dual-write to both", he: "להוסיף עמודה חדשה ולכתוב לשתיהן" },
        { en: "Take the site down for maintenance", he: "להוריד את האתר ל-maintenance" }
      ],
      answer: 2,
      explain: { en: "Expand first so old and new code both work. RENAME in one step breaks old pods still running during the rollout.", he: "קודם expand, כך שגם הקוד הישן וגם החדש עובדים. RENAME בצעד אחד שובר pods ישנים שעדיין רצים בזמן ה-rollout." }
    },
    {
      q: { en: "An ALTER TABLE is waiting for a lock behind a 20-minute report query, and now all app queries on that table are stuck. Best prevention?", he: "ALTER TABLE מחכה ל-lock מאחורי query של דוח שרץ 20 דקות, ועכשיו כל ה-queries של האפליקציה על הטבלה תקועים. מה המניעה הכי טובה?" },
      options: [
        { en: "SET lock_timeout before DDL so it fails fast and retries", he: "SET lock_timeout לפני DDL כך שהוא ייכשל מהר ויעשה retry" },
        { en: "Increase max_connections", he: "להגדיל את max_connections" },
        { en: "Use Read Uncommitted isolation", he: "להשתמש ב-isolation של Read Uncommitted" },
        { en: "Add an index on the table first", he: "להוסיף קודם index לטבלה" }
      ],
      answer: 0,
      explain: { en: "The waiting ACCESS EXCLUSIVE request blocks everyone queued behind it. lock_timeout makes the ALTER give up quickly instead of causing an outage.", he: "בקשת ה-ACCESS EXCLUSIVE הממתינה חוסמת את כל מי שבתור אחריה. lock_timeout גורם ל-ALTER לוותר מהר במקום לגרום ל-outage." }
    },
    {
      q: { en: "Which is the strongest reason to pick a managed DB like RDS over self-hosting?", he: "מה הסיבה החזקה ביותר לבחור DB מנוהל כמו RDS על פני self-hosting?" },
      options: [
        { en: "It's always cheaper per vCPU", he: "הוא תמיד זול יותר לכל vCPU" },
        { en: "It gives you superuser and any extension", he: "הוא נותן superuser וכל extension" },
        { en: "It never has downtime", he: "אין לו אף פעם downtime" },
        { en: "Backups, PITR, patching and failover come built in and tested", he: "Backups, PITR, patching ו-failover מגיעים מובנים ובדוקים" }
      ],
      answer: 3,
      explain: { en: "Managed DBs cost more per vCPU and restrict superuser, and they still have maintenance windows and failovers. What you buy is the operational toil.", he: "DBs מנוהלים עולים יותר לכל vCPU ומגבילים superuser, ועדיין יש להם חלונות תחזוקה ו-failovers. מה שקונים זה את העבודה התפעולית." }
    }
  ],
  related: ["db-indexes", "db-transactions", "obs-metrics", "k8s-storage", "storage-io"]
});

// ---------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------
[
  ["ACID", "Atomicity, Consistency, Isolation, Durability — the guarantees of a database transaction.", "Atomicity, Consistency, Isolation, Durability — ההבטחות של טרנזקציה ב-database.", "db-transactions"],
  ["OLTP vs OLAP", "OLTP = many small transactional reads/writes (orders, logins); OLAP = big analytical scans and aggregations (warehouses).", "OLTP = הרבה קריאות/כתיבות טרנזקציוניות קטנות (הזמנות, התחברויות); OLAP = סריקות ואגרגציות אנליטיות גדולות (warehouses).", "db-sql-vs-nosql"],
  ["Wide-column store", "A NoSQL model (Cassandra, Bigtable) storing rows by partition key across many nodes, optimized for massive writes and query-first modeling.", "מודל NoSQL (Cassandra, Bigtable) ששומר שורות לפי partition key על הרבה nodes, מותאם לכתיבות מסיביות ולמידול לפי query.", "db-sql-vs-nosql"],
  ["Time-series database", "A DB optimized for timestamped, append-mostly data with compression, downsampling and retention (Prometheus TSDB, InfluxDB).", "DB שמותאם ל-data עם timestamp שרובו append, עם דחיסה, downsampling ו-retention (Prometheus TSDB, InfluxDB).", "db-sql-vs-nosql"],
  ["B-tree index", "A balanced, sorted tree of keys pointing to rows; turns lookups and range scans into ~log(n) page reads.", "עץ מאוזן וממוין של keys שמצביעים לשורות; הופך חיפושים ו-range scans לבערך log(n) קריאות דף.", "db-indexes"],
  ["Composite index", "An index on several columns; usable only for a leftmost prefix of its columns (equality first, range last).", "Index על כמה עמודות; שמיש רק ל-prefix שמאלי של העמודות (שוויון קודם, טווח בסוף).", "db-indexes"],
  ["Covering index", "An index containing every column a query needs, enabling an index-only scan without touching the table.", "Index שמכיל את כל העמודות שה-query צריך, ומאפשר index-only scan בלי לגעת בטבלה.", "db-indexes"],
  ["EXPLAIN ANALYZE", "Runs a query and shows the actual execution plan, row counts and timings — the first tool for slow queries.", "מריץ query ומציג את ה-execution plan בפועל, ספירות שורות וזמנים — הכלי הראשון ל-queries איטיים.", "db-indexes"],
  ["N+1 query", "Loading a list with 1 query then each item's relation with N more queries; fixed by batching or eager loading.", "טעינת רשימה ב-query אחד ואז של הקשר של כל פריט ב-N queries נוספים; פותרים עם batching או eager loading.", "db-indexes"],
  ["Isolation level", "How much concurrent transactions see of each other: Read Uncommitted, Read Committed, Repeatable Read, Serializable.", "כמה טרנזקציות במקביל רואות אחת את השנייה: Read Uncommitted, Read Committed, Repeatable Read, Serializable.", "db-transactions"],
  ["Deadlock", "Two transactions each waiting for a lock the other holds; the DB detects the cycle and aborts one.", "שתי טרנזקציות שכל אחת מחכה ל-lock שהשנייה מחזיקה; ה-DB מזהה את המעגל ועושה abort לאחת.", "db-transactions"],
  ["MVCC", "Multi-Version Concurrency Control: writes create new row versions so readers use snapshots and don't block writers; old versions need vacuum.", "Multi-Version Concurrency Control: כתיבות יוצרות גרסאות חדשות של שורות כך שקוראים משתמשים ב-snapshots ולא חוסמים כותבים; גרסאות ישנות צריכות vacuum.", "db-transactions"],
  ["WAL", "Write-Ahead Log: every change is logged durably before data files change; used for crash recovery, replication and PITR (MySQL: binlog/redo log).", "Write-Ahead Log: כל שינוי נרשם באופן עמיד לפני שקבצי ה-data משתנים; משמש ל-crash recovery, replication ו-PITR (ב-MySQL: binlog/redo log).", "db-replication"],
  ["Read replica", "A copy of the primary that applies its log and serves read-only queries; usually asynchronous.", "עותק של ה-primary שמריץ את ה-log שלו ומשרת queries לקריאה בלבד; בדרך כלל אסינכרוני.", "db-replication"],
  ["Replication lag", "How far a replica is behind the primary, in time or bytes; causes stale reads.", "כמה replica מפגר אחרי ה-primary, בזמן או בבייטים; גורם לקריאות ישנות.", "db-replication"],
  ["Failover", "Promoting a replica to primary when the primary fails, then repointing clients.", "Promote של replica ל-primary כשה-primary נופל, ואז הפניית הלקוחות מחדש.", "db-replication"],
  ["Split brain", "Two nodes both believing they are primary and accepting writes, causing divergent data; prevented by quorum and fencing.", "שני nodes שחושבים ששניהם primary ומקבלים כתיבות, מה שגורם ל-data מתפצל; מונעים עם quorum ו-fencing.", "db-replication"],
  ["Sharding", "Splitting a dataset across multiple database servers by a shard key to scale writes and storage.", "פיצול dataset על פני כמה שרתי DB לפי shard key כדי לעשות scale לכתיבות ול-storage.", "db-sharding"],
  ["Shard key", "The attribute that decides which shard owns a row; needs high cardinality, even spread and query locality.", "התכונה שקובעת איזה shard מחזיק שורה; צריך cardinality גבוה, פיזור אחיד ו-locality של queries.", "db-sharding"],
  ["Hot shard", "A shard receiving disproportionate traffic or data because of a skewed key, bottlenecking the cluster.", "Shard שמקבל traffic או data באופן לא פרופורציונלי בגלל key מוטה, והופך לצוואר בקבוק של ה-cluster.", "db-sharding"],
  ["Consistent hashing", "Mapping keys and nodes onto a hash ring so adding/removing a node moves only ~1/N of keys.", "מיפוי keys ו-nodes על טבעת hash כך שהוספה/הסרה של node מזיזה רק בערך 1/N מה-keys.", "db-sharding"],
  ["CAP theorem", "During a network partition, a distributed system must choose consistency or availability.", "בזמן network partition, מערכת מבוזרת חייבת לבחור בין consistency ל-availability.", "db-cap"],
  ["PACELC", "Extends CAP: if Partition, choose A or C; Else, choose Latency or Consistency.", "הרחבה של CAP: אם יש Partition, בוחרים A או C; אחרת (Else), בוחרים Latency או Consistency.", "db-cap"],
  ["Eventual consistency", "Replicas converge to the same value if writes stop, but reads may be stale meanwhile.", "Replicas מתכנסים לאותו ערך אם הכתיבות נעצרות, אבל בינתיים קריאות עלולות להיות ישנות.", "db-cap"],
  ["Quorum (R + W > N)", "With N replicas, reading R and writing W where R + W > N guarantees reads overlap the latest write.", "עם N replicas, קריאה מ-R וכתיבה ל-W כש-R + W > N מבטיחות שקריאות חופפות לכתיבה האחרונה.", "db-cap"],
  ["PITR", "Point-in-time recovery: restore a base backup and replay the WAL/binlog up to an exact moment.", "Point-in-time recovery: משחזרים base backup ומריצים את ה-WAL/binlog עד רגע מדויק.", "db-backups"],
  ["3-2-1 rule", "3 copies of data, on 2 media types, 1 off-site; modern form 3-2-1-1-0 adds one immutable copy and zero restore errors.", "3 עותקים של data, על 2 סוגי מדיה, 1 מחוץ לאתר; הגרסה המודרנית 3-2-1-1-0 מוסיפה עותק immutable אחד ואפס שגיאות שחזור.", "db-backups"],
  ["Immutable backup", "A backup that cannot be modified or deleted until retention expires (S3 Object Lock, WORM), protecting against ransomware.", "Backup שאי אפשר לשנות או למחוק עד שה-retention נגמר (S3 Object Lock, WORM), ומגן מפני ransomware.", "db-backups"],
  ["PgBouncer", "A lightweight Postgres connection pooler that multiplexes many client connections onto few server connections.", "Connection pooler קליל ל-Postgres שממלטפלקס הרבה connections של לקוחות על מעט connections לשרת.", "db-operations"],
  ["Expand/contract migration", "Zero-downtime schema change: add new structure, dual-write, backfill, switch reads, then remove the old structure.", "שינוי schema בלי downtime: מוסיפים מבנה חדש, כותבים לשניהם, backfill, מחליפים קריאות, ואז מסירים את הישן.", "db-operations"]
].forEach(([term, en, he, lesson]) => INFRA.glossary.push({ term, track: "data", def: { en, he }, lesson }));
