window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 1. Every kind of index
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-index-kinds",
  track: "data",
  order: 30,
  icon: "🗂️",
  level: 3,
  minutes: 18,
  title: { en: "Every Kind of Index (and When Indexes Hurt)", he: "כל סוגי ה-indexes (ומתי index מזיק)" },
  tldr: {
    en: "B-tree is the default for a reason, but GIN, GiST, BRIN, partial, covering and expression indexes each solve a query shape B-tree can't — and every index you add is a tax on every write, so measure usage and build them CONCURRENTLY.",
    he: "B-tree הוא ברירת המחדל מסיבה טובה, אבל GIN, GiST, BRIN, partial, covering ו-expression indexes פותרים כל אחד צורת query ש-B-tree לא יודע לפתור — וכל index שאתה מוסיף הוא מס על כל כתיבה, אז מודדים שימוש ובונים CONCURRENTLY."
  },
  intro: {
    en: `<p>Your slow query has an index. You checked, and it's there. But the search is <code>LIKE '%cohen%'</code>, or it looks inside a jsonb column, or it asks for free rooms between two dates, and the plan still says Seq Scan.</p>
<p>A regular B-tree sorts values, and these questions aren't about order. Postgres has other kinds of index for them, plus a few ways to make an ordinary index a hundred times smaller. We'll match each question to its index, see how MySQL and MongoDB do the same, and finish with the other side: the indexes that nobody uses, and how to build a new one without stopping writes.</p>`,
    he: `<p>ל-query האיטי שלך יש index. בדקת, והוא שם. אבל החיפוש הוא <code>LIKE '%cohen%'</code>, או שהוא מחפש בתוך עמודת jsonb, או שהוא שואל על חדרים פנויים בין שני תאריכים, וה-plan עדיין אומר Seq Scan.</p>
<p>B-tree רגיל ממיין ערכים, והשאלות האלה לא עוסקות בסדר. ל-Postgres יש בשבילן סוגים אחרים של index, ועוד כמה דרכים להקטין index רגיל פי מאה. נתאים לכל שאלה את ה-index שלה, נראה איך MySQL ו-MongoDB עושים את אותו דבר, ונסיים בצד השני: ה-indexes שאף אחד לא משתמש בהם, ואיך בונים אחד חדש בלי לעצור כתיבות.</p>`
  },
  analogy: {
    en: "A library has many catalogs. The alphabetical card catalog (B-tree) finds any title or range of titles. The back-of-book index listing every page a word appears on (GIN) finds 'all books mentioning Kafka'. The map with shelves drawn as areas (GiST) answers 'what's near me'. And the sign on each aisle saying 'books from 1990-1995 here' (BRIN) is one line per aisle but lets you skip 95% of the building — as long as books were shelved in order.",
    he: "בספרייה יש כמה קטלוגים. קטלוג הכרטיסים האלפביתי (B-tree) מוצא כל כותר או טווח כותרים. המפתח בסוף הספר, שמפרט כל עמוד שבו מילה מופיעה (GIN), מוצא \"כל הספרים שמזכירים Kafka\". המפה שבה המדפים מצוירים כאזורים (GiST) עונה על \"מה קרוב אליי\". והשלט בכל מעבר שאומר \"כאן ספרים מ-1990 עד 1995\" (BRIN) הוא שורה אחת לכל מעבר, אבל נותן לך לדלג על 95% מהבניין — בתנאי שהספרים סודרו לפי הסדר."
  },
  sections: [
    {
      h: { en: "B-tree, a little deeper, and Hash", he: "B-tree, קצת יותר לעומק, ו-Hash" },
      body: {
        en: `<p>The lesson <a href="#/lesson/db-indexes"><code>db-indexes</code></a> covered how a B-tree works and the leftmost-prefix rule. Let's take the order of columns one step further. An index on <code>(tenant_id, status, created_at)</code> is <em>one</em> sorted list. Equality on the leading columns narrows it to a contiguous slice. The first <strong>range</strong> column ends the "seek", and every column after it is only a filter, checked while scanning.</p>
<p>Take the condition <code>WHERE tenant_id = 7 AND created_at &gt; now() - interval '1 day' AND status = 'open'</code>. With an index on <code>(tenant_id, created_at, status)</code>, Postgres reads all the rows of tenant 7 from the last day and filters by status. With <code>(tenant_id, status, created_at)</code> it goes straight to the exact slice. <code>EXPLAIN</code> shows the difference: <code>Index Cond</code> was used for seeking, <code>Filter</code> was checked after reading.</p>
<p>Two more details matter in production:</p>
<ul><li><strong>Sort direction.</strong> A B-tree can be scanned backwards, so <code>ORDER BY created_at DESC</code> works on an ascending index. A mixed order such as <code>ORDER BY a ASC, b DESC</code> needs an index declared <code>(a ASC, b DESC)</code>.</li>
<li><strong>Deduplication</strong> (Postgres 13+) stores repeated keys once, so an index on a low-cardinality column can be 3x smaller than in PG 12.</li></ul>
<p>The other simple type is the <strong>hash index</strong>. It stores a 32-bit hash of the key, and so it supports equality only: no ranges, no sorting, no multi-column, no uniqueness. Until <strong>version 10</strong> Postgres didn't write hash indexes to the WAL, so they didn't survive a crash and weren't replicated. That's why old blog posts say "never use them". Today they make sense for long keys (URLs, tokens) that you look up only with <code>=</code>:</p>
<pre>-- same query, two index types on a 40M-row table of 120-byte URLs
CREATE INDEX idx_url_btree ON links USING btree (url);   -- 5.1 GB
CREATE INDEX idx_url_hash  ON links USING hash  (url);   -- 1.3 GB
-- WHERE url = $1 uses either; WHERE url LIKE 'https://a%' only the btree</pre>
<p>The hash index is about a quarter of the size here, but it can't serve the <code>LIKE</code>. The win is usually more modest than this, so B-tree remains the default.</p>
<p>Neither of them can look <em>inside</em> a value. For that we need the specialists.</p>`,
        he: `<p>השיעור <a href="#/lesson/db-indexes"><code>db-indexes</code></a> הסביר איך B-tree עובד ואת חוק ה-leftmost prefix. ניקח את סדר העמודות צעד אחד קדימה. index על <code>(tenant_id, status, created_at)</code> הוא רשימה ממוינת <em>אחת</em>. שוויון על העמודות המובילות מצמצם אותה לפרוסה רציפה. עמודת ה<strong>טווח</strong> הראשונה מסיימת את ה-"seek", וכל עמודה שאחריה היא רק filter, שנבדק תוך כדי הסריקה.</p>
<p>קח את התנאי <code>WHERE tenant_id = 7 AND created_at &gt; now() - interval '1 day' AND status = 'open'</code>. עם index על <code>(tenant_id, created_at, status)</code>, Postgres קורא את כל השורות של tenant 7 מהיום האחרון ומסנן לפי status. עם <code>(tenant_id, status, created_at)</code> הוא קופץ ישר לפרוסה המדויקת. ב-<code>EXPLAIN</code> רואים את ההבדל: <code>Index Cond</code> שימש ל-seek, ו-<code>Filter</code> נבדק אחרי הקריאה.</p>
<p>עוד שני פרטים חשובים בפרודקשן:</p>
<ul><li><strong>כיוון המיון.</strong> אפשר לסרוק B-tree אחורה, ולכן <code>ORDER BY created_at DESC</code> עובד על index עולה. סדר מעורב כמו <code>ORDER BY a ASC, b DESC</code> צריך index שהוגדר <code>(a ASC, b DESC)</code>.</li>
<li><strong>Deduplication</strong> (Postgres 13+) שומר keys חוזרים פעם אחת, כך ש-index על עמודה עם cardinality נמוך יכול להיות קטן פי 3 מאשר ב-PG 12.</li></ul>
<p>הסוג הפשוט השני הוא <strong>hash index</strong>. הוא שומר hash של 32 ביט של ה-key, ולכן תומך רק בשוויון: בלי טווחים, בלי מיון, בלי כמה עמודות, בלי unique. עד <strong>גרסה 10</strong> Postgres לא כתב hash indexes ל-WAL, ולכן הם לא שרדו crash ולא שוכפלו ל-replicas. בגלל זה פוסטים ישנים אומרים "אף פעם אל תשתמש בהם". היום הם הגיוניים ל-keys ארוכים (URLs, tokens) שמחפשים רק עם <code>=</code>:</p>
<pre>-- same query, two index types on a 40M-row table of 120-byte URLs
CREATE INDEX idx_url_btree ON links USING btree (url);   -- 5.1 GB
CREATE INDEX idx_url_hash  ON links USING hash  (url);   -- 1.3 GB
-- WHERE url = $1 uses either; WHERE url LIKE 'https://a%' only the btree</pre>
<p>ה-hash index שוקל כאן בערך רבע, אבל הוא לא יכול לשרת את ה-<code>LIKE</code>. בדרך כלל הרווח צנוע יותר, ולכן B-tree נשאר ברירת המחדל.</p>
<p>אף אחד מהשניים לא יודע להסתכל <em>בתוך</em> ערך. בשביל זה צריך את המומחים.</p>`
      }
    },
    {
      h: { en: "The specialists: GIN, GiST, SP-GiST and BRIN", he: "המומחים: GIN, GiST, SP-GiST ו-BRIN" },
      body: {
        en: `<p><strong>GIN (Generalized Inverted Index)</strong> answers "which rows contain this?". It maps each <em>element</em> (a key/value in jsonb, an item in an array, a word) to the list of rows that contain it. The sample shows four uses, and the last one solves the <code>LIKE</code> from the opening:</p>
<pre>CREATE INDEX idx_ev_payload ON events USING gin (payload jsonb_path_ops);
SELECT * FROM events WHERE payload @&gt; '{"type":"refund","country":"IL"}';

CREATE INDEX idx_posts_tags ON posts USING gin (tags);          -- text[]
SELECT * FROM posts WHERE tags &amp;&amp; ARRAY['k8s','postgres'];      -- overlap

CREATE INDEX idx_doc_fts ON docs USING gin (to_tsvector('english', body));
SELECT * FROM docs WHERE to_tsvector('english', body) @@ to_tsquery('vacuum &amp; bloat');

CREATE EXTENSION pg_trgm;                                        -- LIKE '%abc%'
CREATE INDEX idx_users_name_trgm ON users USING gin (name gin_trgm_ops);</pre>
<p>For jsonb you choose between two variants. <code>jsonb_path_ops</code> supports only <code>@&gt;</code>, but it's typically 2-3x smaller than the default <code>jsonb_ops</code>, which also supports the key-exists operators <code>?</code>, <code>?|</code>, <code>?&amp;</code>.</p>
<p>GIN is expensive to write, because one row can produce dozens of entries. Postgres therefore collects them in a <em>pending list</em> (<code>fastupdate</code>), which is flushed at <code>gin_pending_list_limit</code> = 4 MB or by vacuum. Inserts become cheap, but once in a while a random insert or query pays for the whole flush. It's a classic source of p99 spikes.</p>
<p><strong>GiST</strong> answers "what overlaps this, and what's near it?". It's a balanced tree of <em>bounding boxes</em> instead of sorted keys. It's used by PostGIS geometry, by range types, and by <strong>exclusion constraints</strong>, such as "no two bookings of the same room overlap":</p>
<pre>CREATE EXTENSION btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (room_id WITH =, during WITH &amp;&amp;);       -- during is tstzrange
SELECT * FROM shops ORDER BY geom &lt;-&gt; ST_MakePoint(34.78, 32.08) LIMIT 5;  -- KNN</pre>
<p>The database itself now rejects a double booking, even when two requests arrive together. The last line finds the 5 shops nearest to a point.</p>
<p><strong>SP-GiST</strong> (space-partitioned) builds unbalanced structures such as quadtrees, k-d trees and radix tries. It suits data that clusters unevenly: points, IP ranges (<code>inet</code>) and text prefixes.</p>
<p><strong>BRIN (Block Range INdex)</strong> is the smallest of all. It stores only the <em>min/max</em> of each range of pages (by default <code>pages_per_range = 128</code>, 1 MB of table). Think of a 2 TB append-only <code>events</code> table, where <code>created_at</code> grows together with the physical position. A B-tree on it is ~40 GB. A BRIN is a few MB, and a query over 1 hour still skips all but a handful of block ranges.</p>
<p>The condition is that the column is <strong>physically correlated</strong> with the order of the rows. Check with <code>SELECT correlation FROM pg_stats WHERE tablename='events' AND attname='created_at';</code>. Near 1.0 is great, and near 0 makes BRIN useless. Updates that move rows, or a bulk backfill of old dates, destroy the correlation.</p>
<p>These types serve special questions. Most of the time, though, you'll gain more by shaping an ordinary B-tree.</p>`,
        he: `<p><strong>GIN (Generalized Inverted Index)</strong> עונה על "אילו שורות מכילות את זה?". הוא ממפה כל <em>אלמנט</em> (key/value ב-jsonb, איבר במערך, מילה) לרשימת השורות שמכילות אותו. בדוגמה יש ארבעה שימושים, והאחרון פותר את ה-<code>LIKE</code> מההתחלה:</p>
<pre>CREATE INDEX idx_ev_payload ON events USING gin (payload jsonb_path_ops);
SELECT * FROM events WHERE payload @&gt; '{"type":"refund","country":"IL"}';

CREATE INDEX idx_posts_tags ON posts USING gin (tags);          -- text[]
SELECT * FROM posts WHERE tags &amp;&amp; ARRAY['k8s','postgres'];      -- overlap

CREATE INDEX idx_doc_fts ON docs USING gin (to_tsvector('english', body));
SELECT * FROM docs WHERE to_tsvector('english', body) @@ to_tsquery('vacuum &amp; bloat');

CREATE EXTENSION pg_trgm;                                        -- LIKE '%abc%'
CREATE INDEX idx_users_name_trgm ON users USING gin (name gin_trgm_ops);</pre>
<p>ב-jsonb בוחרים בין שתי גרסאות. <code>jsonb_path_ops</code> תומך רק ב-<code>@&gt;</code>, אבל בדרך כלל קטן פי 2-3 מ-<code>jsonb_ops</code> הדיפולטי, שתומך גם באופרטורים של קיום key: <code>?</code>, <code>?|</code>, <code>?&amp;</code>.</p>
<p>יקר לכתוב ל-GIN, כי שורה אחת יכולה לייצר עשרות entries. לכן Postgres צובר אותם ב-<em>pending list</em> (<code>fastupdate</code>), שמתרוקן ב-<code>gin_pending_list_limit</code> = 4 MB או על ידי vacuum. ה-inserts נהיים זולים, אבל מדי פעם insert או query אקראי משלם על כל ה-flush. זה מקור קלאסי ל-spikes ב-p99.</p>
<p><strong>GiST</strong> עונה על "מה חופף לזה, ומה קרוב אליו?". הוא עץ מאוזן של <em>bounding boxes</em> במקום keys ממוינים. משתמשים בו בגיאומטריה של PostGIS, ב-range types וב-<strong>exclusion constraints</strong>, כמו "אין שתי הזמנות חופפות של אותו חדר":</p>
<pre>CREATE EXTENSION btree_gist;
ALTER TABLE bookings ADD CONSTRAINT no_overlap
  EXCLUDE USING gist (room_id WITH =, during WITH &amp;&amp;);       -- during is tstzrange
SELECT * FROM shops ORDER BY geom &lt;-&gt; ST_MakePoint(34.78, 32.08) LIMIT 5;  -- KNN</pre>
<p>עכשיו ה-database עצמו דוחה הזמנה כפולה, גם כששתי בקשות מגיעות ביחד. השורה האחרונה מוצאת את 5 החנויות הקרובות לנקודה.</p>
<p><strong>SP-GiST</strong> (space-partitioned) בונה מבנים לא מאוזנים כמו quadtrees, k-d trees ו-radix tries. הוא מתאים ל-data שמתקבץ בצורה לא אחידה: נקודות, טווחי IP (<code>inet</code>) ו-prefixes של טקסט.</p>
<p><strong>BRIN (Block Range INdex)</strong> הוא הקטן מכולם. הוא שומר רק את ה-<em>min/max</em> של כל טווח דפים (כברירת מחדל <code>pages_per_range = 128</code>, שהם 1 MB מהטבלה). חשוב על טבלת <code>events</code> של 2 TB שהיא append-only, שבה <code>created_at</code> גדל יחד עם המיקום הפיזי. B-tree עליו שוקל בערך 40 GB. BRIN שוקל כמה MB, ו-query על שעה אחת עדיין מדלג על כל טווחי הבלוקים חוץ מקומץ.</p>
<p>התנאי הוא שהעמודה <strong>מתואמת פיזית</strong> עם סדר השורות. בודקים עם <code>SELECT correlation FROM pg_stats WHERE tablename='events' AND attname='created_at';</code>. קרוב ל-1.0 זה מצוין, וקרוב ל-0 אומר ש-BRIN חסר תועלת. updates שמזיזים שורות, או backfill גדול של תאריכים ישנים, הורסים את ה-correlation.</p>
<p>הסוגים האלה משרתים שאלות מיוחדות. אבל ברוב המקרים תרוויח יותר מהתאמה של B-tree רגיל.</p>`
      }
    },
    {
      h: { en: "Shaping an ordinary index to the query", he: "לתפור index רגיל לפי ה-query" },
      body: {
        en: `<p>Partial, covering and expression aren't separate <em>types</em>. They're options, mostly on B-trees, and experienced engineers gain the most from them. Read the comments in this sample, they hold the point of each:</p>
<pre>-- PARTIAL: index only the rows the hot query touches
CREATE INDEX idx_jobs_pending ON jobs (run_at) WHERE status = 'pending';
-- 200M jobs, 30k pending -&gt; a 1 MB index instead of 6 GB.
-- The query must repeat the predicate: WHERE status = 'pending' AND run_at &lt; now()

-- PARTIAL UNIQUE: soft deletes without breaking uniqueness
CREATE UNIQUE INDEX uq_users_email_live ON users (lower(email)) WHERE deleted_at IS NULL;

-- COVERING (PG 11+): carry extra columns in the leaf, not in the key
CREATE INDEX idx_orders_cust ON orders (customer_id, created_at DESC) INCLUDE (total, status);
-- SELECT created_at,total,status ... WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 20
--   -&gt; Index Only Scan ... Heap Fetches: 0

-- EXPRESSION: index the result of an IMMUTABLE function
CREATE INDEX idx_users_email_lower ON users (lower(email));
CREATE INDEX idx_ev_type ON events ((payload-&gt;&gt;'type'));       -- double parens required</pre>
<p>The partial index is tiny because it holds only the rows that the hot query needs. The covering index lets the query finish without touching the table. The expression index makes <code>lower(email)</code> searchable. Each has a detail that people get wrong:</p>
<ul><li>An <strong>Index Only Scan</strong> still visits the heap for every page that isn't marked all-visible in the <em>visibility map</em>. If <code>Heap Fetches</code> in <code>EXPLAIN ANALYZE</code> is high, vacuum isn't keeping up, and the "covering" index isn't covering.</li>
<li>Columns in <code>INCLUDE</code> can't be used for seeking or sorting. On the other hand they don't make the key wider, so the internal pages stay dense. Putting <code>total</code> in the key would work too, but it bloats every level of the tree.</li>
<li>An expression index matches only if the query uses the <em>exact same expression</em>. An index on <code>lower(email)</code> doesn't help <code>WHERE email ILIKE $1</code>. As a bonus, the expression gets its own statistics after <code>ANALYZE</code>.</li>
<li>A unique index treats NULLs as distinct by default, so many rows with <code>NULL</code> are allowed. Postgres 15 added <code>UNIQUE NULLS NOT DISTINCT</code>.</li></ul>
<blockquote>💡 Real world: A job queue table polled every 100 ms by 50 workers (<code>SELECT ... WHERE status='pending' ORDER BY run_at LIMIT 10 FOR UPDATE SKIP LOCKED</code>) went from 180 ms to 0.3 ms per poll by replacing an index on <code>(status, run_at)</code> with a partial index on <code>(run_at) WHERE status='pending'</code>. The full index was mostly dead entries from finished jobs.</blockquote>
<p>All these indexes point to a row somewhere. Where the row really lives depends on the database, and it changes the price of a lookup.</p>`,
        he: `<p>partial, covering ו-expression הם לא <em>סוגים</em> נפרדים. אלה אפשרויות, בעיקר על B-trees, ומהנדסים מנוסים מרוויחים מהן הכי הרבה. קרא את ההערות בדוגמה, בהן נמצא העיקר של כל אחת:</p>
<pre>-- PARTIAL: index only the rows the hot query touches
CREATE INDEX idx_jobs_pending ON jobs (run_at) WHERE status = 'pending';
-- 200M jobs, 30k pending -&gt; a 1 MB index instead of 6 GB.
-- The query must repeat the predicate: WHERE status = 'pending' AND run_at &lt; now()

-- PARTIAL UNIQUE: soft deletes without breaking uniqueness
CREATE UNIQUE INDEX uq_users_email_live ON users (lower(email)) WHERE deleted_at IS NULL;

-- COVERING (PG 11+): carry extra columns in the leaf, not in the key
CREATE INDEX idx_orders_cust ON orders (customer_id, created_at DESC) INCLUDE (total, status);
-- SELECT created_at,total,status ... WHERE customer_id=$1 ORDER BY created_at DESC LIMIT 20
--   -&gt; Index Only Scan ... Heap Fetches: 0

-- EXPRESSION: index the result of an IMMUTABLE function
CREATE INDEX idx_users_email_lower ON users (lower(email));
CREATE INDEX idx_ev_type ON events ((payload-&gt;&gt;'type'));       -- double parens required</pre>
<p>ה-partial index קטנטן כי הוא מחזיק רק את השורות שה-query החם צריך. ה-covering index מאפשר ל-query לסיים בלי לגעת בטבלה. ה-expression index מאפשר לחפש לפי <code>lower(email)</code>. לכל אחד יש פרט שמפספסים:</p>
<ul><li><strong>Index Only Scan</strong> עדיין ניגש ל-heap בכל דף שלא מסומן all-visible ב-<em>visibility map</em>. אם <code>Heap Fetches</code> ב-<code>EXPLAIN ANALYZE</code> גבוה, ה-vacuum לא עומד בקצב, וה-index ה"מכסה" לא באמת מכסה.</li>
<li>עמודות ב-<code>INCLUDE</code> לא משמשות ל-seek או למיון. מצד שני הן לא מרחיבות את ה-key, ולכן הדפים הפנימיים נשארים דחוסים. לשים את <code>total</code> בתוך ה-key גם יעבוד, אבל ינפח כל רמה בעץ.</li>
<li>expression index מתאים רק אם ה-query משתמש <em>בדיוק באותו ביטוי</em>. index על <code>lower(email)</code> לא עוזר ל-<code>WHERE email ILIKE $1</code>. כבונוס, הביטוי מקבל סטטיסטיקות משלו אחרי <code>ANALYZE</code>.</li>
<li>unique index מתייחס ל-NULLs כשונים כברירת מחדל, ולכן מותרות הרבה שורות עם <code>NULL</code>. ב-Postgres 15 נוסף <code>UNIQUE NULLS NOT DISTINCT</code>.</li></ul>
<blockquote>💡 מהשטח: טבלת job queue ש-50 workers עושים לה poll כל 100 ms (<code>SELECT ... WHERE status='pending' ORDER BY run_at LIMIT 10 FOR UPDATE SKIP LOCKED</code>) ירדה מ-180 ms ל-0.3 ms ל-poll, רק מהחלפת index על <code>(status, run_at)</code> ב-partial index על <code>(run_at) WHERE status='pending'</code>. ה-index המלא היה ברובו entries מתים של jobs שכבר הסתיימו.</blockquote>
<p>כל ה-indexes האלה מצביעים לשורה שנמצאת איפשהו. המקום שבו השורה באמת יושבת תלוי ב-database, והוא משנה את המחיר של חיפוש.</p>`
      }
    },
    {
      h: { en: "Where the row lives: Postgres, MySQL and MongoDB", he: "איפה השורה יושבת: Postgres, MySQL ו-MongoDB" },
      body: {
        en: `<p><strong>InnoDB is clustered.</strong> The table <em>is</em> a B+tree ordered by the primary key, with the full rows in its leaves. A secondary index stores the <em>value of the PK</em>, so a lookup through it descends two trees (secondary → PK → row). A fat PK, such as a UUID stored as a 36-char string, is copied into every secondary index. A <strong>random</strong> PK (UUIDv4) lands in random leaf pages, and causes page splits, ~50%-full pages, and a working set that no longer fits the buffer pool. Sequential keys (auto-increment, UUIDv7) append at the right edge.</p>
<p><strong>Postgres uses a heap.</strong> Rows live wherever there's free space, and <em>every</em> index, including the PK, points to a physical location (<code>ctid</code>). A range scan on an index that isn't correlated with that order jumps all around the heap. <code>CLUSTER orders USING idx_orders_cust</code> reorders the table once, but it takes an <code>ACCESS EXCLUSIVE</code> lock for the whole rewrite and isn't maintained afterwards. <code>pg_repack</code> does it online.</p>
<p>To soften the jumping, Postgres has a middle way between an index scan and a seq scan: the <strong>Bitmap Index Scan</strong>. It collects the matching TIDs, sorts them by page, and reads each heap page once, in physical order. It can also <em>combine</em> two indexes. Read this plan from the bottom up:</p>
<pre>Bitmap Heap Scan on orders  (actual rows=8120 loops=1)
  Recheck Cond: ((status = 'open') AND (region = 'eu'))
  Heap Blocks: exact=6210
  -&gt;  BitmapAnd
        -&gt;  Bitmap Index Scan on idx_orders_status  (actual rows=91233)
        -&gt;  Bitmap Index Scan on idx_orders_region  (actual rows=402118)</pre>
<p>Two indexes gave 91,233 and 402,118 candidates, and only 8,120 rows are in both. This works, but one composite index is usually faster. If the bitmap grows beyond <code>work_mem</code> it becomes <em>lossy</em> (<code>Heap Blocks: exact=... lossy=...</code>): it remembers only pages, and every row on them is checked again.</p>
<p>If you work with more than one database, this table translates the names:</p>
<table><tr><th>Need</th><th>Postgres</th><th>MySQL (InnoDB)</th><th>MongoDB</th></tr>
<tr><td>Default</td><td>B-tree</td><td>B+tree (clustered PK)</td><td>B-tree; compound follows ESR</td></tr>
<tr><td>Arrays / docs</td><td>GIN</td><td>multi-valued index on JSON arrays (8.0.17+)</td><td>multikey (automatic on arrays), wildcard</td></tr>
<tr><td>Full text</td><td>GIN + tsvector</td><td>FULLTEXT</td><td>text index / Atlas Search</td></tr>
<tr><td>Geo</td><td>GiST (PostGIS)</td><td>SPATIAL (R-tree)</td><td>2dsphere</td></tr>
<tr><td>Partial</td><td>WHERE clause</td><td>not supported</td><td>partialFilterExpression</td></tr>
<tr><td>Expression</td><td>yes</td><td>functional index (8.0.13+)</td><td>no (store a computed field)</td></tr>
<tr><td>Hash</td><td>hash</td><td>only internal Adaptive Hash Index</td><td>hashed (also for hashed sharding)</td></tr></table>
<p>Each also has a trick worth knowing. MySQL 8 has <strong>invisible indexes</strong> (<code>ALTER TABLE t ALTER INDEX idx INVISIBLE</code>). The optimizer ignores the index but it's still maintained, so you can test life without it, and go back instantly. MongoDB has <strong>TTL indexes</strong>, which delete expired documents in the background.</p>
<p>Why would you want to live without an index? Because of its price.</p>`,
        he: `<p><strong>InnoDB הוא clustered.</strong> הטבלה <em>היא</em> B+tree שממוין לפי ה-primary key, עם השורות המלאות בעלים. secondary index שומר את <em>הערך של ה-PK</em>, ולכן חיפוש דרכו יורד בשני עצים (secondary ← PK ← שורה). PK שמן, כמו UUID שנשמר כמחרוזת של 36 תווים, מועתק לכל secondary index. PK <strong>אקראי</strong> (UUIDv4) נוחת בדפי עלים אקראיים, וגורם ל-page splits, לדפים מלאים רק ב-50% בערך, ול-working set שכבר לא נכנס ל-buffer pool. keys סדרתיים (auto-increment, UUIDv7) נכתבים בקצה הימני.</p>
<p><strong>Postgres משתמש ב-heap.</strong> שורות יושבות איפה שיש מקום פנוי, ו<em>כל</em> index, כולל ה-PK, מצביע למיקום פיזי (<code>ctid</code>). סריקת טווח על index שלא מתואם עם הסדר הזה קופצת בכל ה-heap. <code>CLUSTER orders USING idx_orders_cust</code> מסדר את הטבלה פעם אחת, אבל לוקח lock מסוג <code>ACCESS EXCLUSIVE</code> לכל זמן הכתיבה מחדש, והסדר לא נשמר אחר כך. <code>pg_repack</code> עושה את זה online.</p>
<p>כדי לרכך את הקפיצות, ל-Postgres יש דרך ביניים בין index scan ל-seq scan: <strong>Bitmap Index Scan</strong>. הוא אוסף את ה-TIDs המתאימים, ממיין אותם לפי דף, וקורא כל דף ב-heap פעם אחת, לפי הסדר הפיזי. הוא יכול גם <em>לשלב</em> שני indexes. קרא את ה-plan הזה מלמטה למעלה:</p>
<pre>Bitmap Heap Scan on orders  (actual rows=8120 loops=1)
  Recheck Cond: ((status = 'open') AND (region = 'eu'))
  Heap Blocks: exact=6210
  -&gt;  BitmapAnd
        -&gt;  Bitmap Index Scan on idx_orders_status  (actual rows=91233)
        -&gt;  Bitmap Index Scan on idx_orders_region  (actual rows=402118)</pre>
<p>שני indexes נתנו 91,233 ו-402,118 מועמדים, ורק 8,120 שורות נמצאות בשניהם. זה עובד, אבל composite index אחד בדרך כלל מהיר יותר. אם ה-bitmap גדל מעבר ל-<code>work_mem</code> הוא הופך ל-<em>lossy</em> (<code>Heap Blocks: exact=... lossy=...</code>): הוא זוכר רק דפים, וכל שורה בהם נבדקת שוב.</p>
<p>אם אתה עובד עם יותר מ-database אחד, הטבלה הזאת מתרגמת את השמות:</p>
<table><tr><th>צורך</th><th>Postgres</th><th>MySQL (InnoDB)</th><th>MongoDB</th></tr>
<tr><td>ברירת מחדל</td><td>B-tree</td><td>B+tree (PK clustered)</td><td>B-tree; compound לפי ESR</td></tr>
<tr><td>מערכים / מסמכים</td><td>GIN</td><td>multi-valued index על מערכי JSON (8.0.17+)</td><td>multikey (אוטומטי על מערכים), wildcard</td></tr>
<tr><td>Full text</td><td>GIN + tsvector</td><td>FULLTEXT</td><td>text index / Atlas Search</td></tr>
<tr><td>גיאו</td><td>GiST (PostGIS)</td><td>SPATIAL (R-tree)</td><td>2dsphere</td></tr>
<tr><td>Partial</td><td>סעיף WHERE</td><td>לא נתמך</td><td>partialFilterExpression</td></tr>
<tr><td>Expression</td><td>כן</td><td>functional index (8.0.13+)</td><td>לא (שומרים שדה מחושב)</td></tr>
<tr><td>Hash</td><td>hash</td><td>רק Adaptive Hash Index פנימי</td><td>hashed (גם ל-hashed sharding)</td></tr></table>
<p>לכל אחד יש גם טריק ששווה להכיר. ב-MySQL 8 יש <strong>invisible indexes</strong> (<code>ALTER TABLE t ALTER INDEX idx INVISIBLE</code>). ה-optimizer מתעלם מה-index אבל הוא עדיין מתוחזק, ולכן אפשר לבדוק איך החיים בלעדיו ולחזור מיד. ב-MongoDB יש <strong>TTL indexes</strong>, שמוחקים ברקע מסמכים שפג תוקפם.</p>
<p>ולמה שתרצה לחיות בלי index? בגלל המחיר שלו.</p>`
      }
    },
    {
      h: { en: "The price, and building one without an outage", he: "המחיר, ואיך בונים index בלי outage" },
      body: {
        en: `<p>Every index costs on every <code>INSERT</code>, on <code>DELETE</code> (vacuum must clean it), and on every <code>UPDATE</code> that isn't <strong>HOT</strong>. A HOT (heap-only tuple) update skips the indexes, but it's possible only when <em>no indexed column changes</em> and the new version fits on the same page. So one new index on a column that's updated all the time (<code>last_seen_at</code>) can silently turn 95% HOT updates into 0%, and multiply the WAL volume and the replica lag. Compare <code>n_tup_hot_upd / n_tup_upd</code> in <code>pg_stat_user_tables</code> before and after.</p>
<p>The first saving is to find what nobody uses. This query lists indexes with zero scans, biggest first:</p>
<pre>-- Unused and oversized indexes (reset time matters: see pg_stat_database.stats_reset)
SELECT s.relname AS table, s.indexrelname AS index, s.idx_scan,
       pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM pg_stat_user_indexes s
JOIN pg_index i ON i.indexrelid = s.indexrelid
WHERE s.idx_scan = 0 AND NOT i.indisunique
ORDER BY pg_relation_size(s.indexrelid) DESC LIMIT 10;

 table  |        index         | idx_scan |  size
--------+----------------------+----------+--------
 events | idx_events_session   |        0 | 38 GB
 orders | idx_orders_coupon    |        0 | 4120 MB</pre>
<p>38 GB that every insert into <code>events</code> pays for, and no query has read. Before you drop it, check two things. The statistics are <strong>per node</strong>, so an index with 0 scans on the primary may serve every report on a replica. And unique indexes enforce a constraint even with 0 scans, so never drop them by this query alone.</p>
<p>The second risk is in <strong>building</strong>. A plain <code>CREATE INDEX</code> takes a <code>SHARE</code> lock: reads continue, and all writes are blocked for the whole build, minutes to hours. <code>CREATE INDEX CONCURRENTLY</code> doesn't block them. It scans the table twice and waits for every transaction that could see old snapshots, so it takes 2-3x longer.</p>
<p>It also can't run inside a transaction block, which is what most migration frameworks open by default. And if it fails or is cancelled, it leaves an <strong>INVALID</strong> index that no query uses and every write still updates. Look for these leftovers and clean them up:</p>
<pre>SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
DROP INDEX CONCURRENTLY idx_orders_coupon;          -- then retry the build
REINDEX INDEX CONCURRENTLY idx_orders_cust;         -- PG 12+: rebuild a bloated index online</pre>
<blockquote>⚠️ Production tip: <code>CREATE INDEX CONCURRENTLY</code> waits for <em>all</em> older transactions to finish — one session stuck "idle in transaction" for 3 hours makes your index build hang for 3 hours. MySQL's equivalent is online DDL (<code>ALGORITHM=INPLACE, LOCK=NONE</code>) or gh-ost / pt-online-schema-change; MongoDB 4.2+ index builds hold an exclusive lock only briefly at the start and end.</blockquote>
<p>Back to the three queries from the opening. <code>LIKE '%cohen%'</code> needs GIN with trigrams, the search inside jsonb needs GIN too, and the free rooms need GiST. None of them needed a bigger server.</p>
<p>Remember: start from the shape of the question, index only the rows and columns it needs, and build with <code>CONCURRENTLY</code>. To find which query deserves all this, continue to <a href="#/lesson/db-query-debugging">query debugging</a>. When the table is so big that even its indexes are a burden, go to <a href="#/lesson/db-partitioning">partitioning</a>.</p>`,
        he: `<p>כל index עולה על כל <code>INSERT</code>, על <code>DELETE</code> (ה-vacuum צריך לנקות אותו), ועל כל <code>UPDATE</code> שאינו <strong>HOT</strong>. עדכון HOT (heap-only tuple) מדלג על ה-indexes, אבל הוא אפשרי רק כש<em>אף עמודה מאונדקסת לא משתנה</em> והגרסה החדשה נכנסת באותו דף. לכן index חדש אחד על עמודה שמתעדכנת כל הזמן (<code>last_seen_at</code>) יכול בשקט להפוך 95% עדכוני HOT ל-0%, ולהכפיל את נפח ה-WAL ואת ה-replica lag. השווה את <code>n_tup_hot_upd / n_tup_upd</code> ב-<code>pg_stat_user_tables</code> לפני ואחרי.</p>
<p>החיסכון הראשון הוא למצוא את מה שאף אחד לא משתמש בו. ה-query הזה מציג indexes עם אפס scans, מהגדול לקטן:</p>
<pre>-- Unused and oversized indexes (reset time matters: see pg_stat_database.stats_reset)
SELECT s.relname AS table, s.indexrelname AS index, s.idx_scan,
       pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM pg_stat_user_indexes s
JOIN pg_index i ON i.indexrelid = s.indexrelid
WHERE s.idx_scan = 0 AND NOT i.indisunique
ORDER BY pg_relation_size(s.indexrelid) DESC LIMIT 10;

 table  |        index         | idx_scan |  size
--------+----------------------+----------+--------
 events | idx_events_session   |        0 | 38 GB
 orders | idx_orders_coupon    |        0 | 4120 MB</pre>
<p>38 GB שכל insert ל-<code>events</code> משלם עליהם, ואף query לא קרא. לפני שאתה מוחק, בדוק שני דברים. הסטטיסטיקות הן <strong>לכל node בנפרד</strong>, ולכן index עם 0 scans על ה-primary יכול לשרת כל דוח על replica. ו-unique indexes אוכפים constraint גם עם 0 scans, אז אף פעם אל תמחק אותם רק לפי ה-query הזה.</p>
<p>הסיכון השני הוא ב<strong>בנייה</strong>. <code>CREATE INDEX</code> רגיל לוקח lock מסוג <code>SHARE</code>: קריאות ממשיכות, וכל הכתיבות חסומות לכל זמן הבנייה, דקות עד שעות. <code>CREATE INDEX CONCURRENTLY</code> לא חוסם אותן. הוא סורק את הטבלה פעמיים ומחכה לכל transaction שיכולה לראות snapshots ישנים, ולכן לוקח פי 2-3 יותר זמן.</p>
<p>הוא גם לא יכול לרוץ בתוך transaction block, וזה מה שרוב כלי ה-migrations פותחים כברירת מחדל. ואם הוא נכשל או בוטל, הוא משאיר index <strong>INVALID</strong> שאף query לא משתמש בו וכל כתיבה עדיין מעדכנת. חפש שאריות כאלה ונקה אותן:</p>
<pre>SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;
DROP INDEX CONCURRENTLY idx_orders_coupon;          -- then retry the build
REINDEX INDEX CONCURRENTLY idx_orders_cust;         -- PG 12+: rebuild a bloated index online</pre>
<blockquote>⚠️ טיפ לפרודקשן: <code>CREATE INDEX CONCURRENTLY</code> מחכה ש<em>כל</em> ה-transactions הישנות יותר יסתיימו — session אחד שתקוע "idle in transaction" שלוש שעות יגרום לבניית ה-index שלך להיתקע שלוש שעות. המקבילה ב-MySQL היא online DDL (<code>ALGORITHM=INPLACE, LOCK=NONE</code>) או gh-ost / pt-online-schema-change; ב-MongoDB 4.2+ בניית index מחזיקה lock בלעדי רק לרגע בהתחלה ובסוף.</blockquote>
<p>נחזור לשלושת ה-queries מההתחלה. <code>LIKE '%cohen%'</code> צריך GIN עם trigrams, גם החיפוש בתוך jsonb צריך GIN, והחדרים הפנויים צריכים GiST. אף אחד מהם לא היה צריך שרת גדול יותר.</p>
<p>זכור: מתחילים מהצורה של השאלה, מאנדקסים רק את השורות והעמודות שהיא צריכה, ובונים עם <code>CONCURRENTLY</code>. כדי לגלות לאיזה query מגיע כל זה, המשך ל-<a href="#/lesson/db-query-debugging">דיבוג queries</a>. כשהטבלה כל כך גדולה שגם ה-indexes שלה הם נטל, עבור ל-<a href="#/lesson/db-partitioning">partitioning</a>.</p>`
      }
    }
  ],
  diagram: `Which index?                         query shape
  =, <, >, BETWEEN, ORDER BY, LIKE 'a%'  -> B-tree (composite: equality first, range last)
  = only, long keys                      -> Hash (PG 10+ crash-safe)
  jsonb @>, array &&, full-text @@       -> GIN   (fast reads, heavy writes, pending list)
  overlap, nearest, geo, ranges          -> GiST / SP-GiST (exclusion constraints)
  huge append-only, time-correlated      -> BRIN  (MBs instead of tens of GB)
  hot subset of rows                     -> partial   ... WHERE status='pending'
  avoid heap visits                      -> covering  ... INCLUDE (cols)
  lower(email), payload->>'type'         -> expression index

 InnoDB:   PK B+tree [ rows in leaves ]  <- secondary idx stores PK
 Postgres: heap [ rows anywhere ]        <- every idx (incl. PK) stores ctid`,
  handsOn: [
    { cmd: "psql -c \"SELECT indexrelname, idx_scan, pg_size_pretty(pg_relation_size(indexrelid)) FROM pg_stat_user_indexes ORDER BY idx_scan, pg_relation_size(indexrelid) DESC LIMIT 15;\"", what: { en: "List the least-used, biggest indexes. Check replicas and stats_reset before dropping anything.", he: "מציג את ה-indexes הכי פחות בשימוש והכי גדולים. בדוק replicas ו-stats_reset לפני שאתה מוחק משהו." } },
    { cmd: "psql -c \"SELECT relname, n_tup_upd, n_tup_hot_upd, round(100.0*n_tup_hot_upd/nullif(n_tup_upd,0),1) AS hot_pct FROM pg_stat_user_tables ORDER BY n_tup_upd DESC LIMIT 10;\"", what: { en: "See which hot tables still get HOT updates — a new index on an updated column drops hot_pct.", he: "רואים אילו טבלאות חמות עדיין מקבלות HOT updates — index חדש על עמודה שמתעדכנת מוריד את hot_pct." } },
    { cmd: "psql -c \"SELECT attname, n_distinct, correlation FROM pg_stats WHERE tablename = 'events';\"", what: { en: "Check physical correlation before choosing BRIN (want close to 1 or -1).", he: "בודקים correlation פיזי לפני שבוחרים BRIN (רוצים קרוב ל-1 או ל-1-)." } },
    { cmd: "psql -c \"CREATE INDEX CONCURRENTLY idx_jobs_pending ON jobs (run_at) WHERE status = 'pending';\" && psql -c \"SELECT indexrelid::regclass FROM pg_index WHERE NOT indisvalid;\"", what: { en: "Build a partial index online, then verify nothing was left INVALID.", he: "בונים partial index online, ואז מוודאים שלא נשאר שום index במצב INVALID." } }
  ],
  mnemonic: {
    en: "\"Tree for order, GIN for contains, GiST for near, BRIN for time — and every index is a write tax.\"",
    he: "\"עץ לסדר, GIN ל'מכיל', GiST ל'קרוב', BRIN לזמן — וכל index הוא מס על כתיבה.\""
  },
  pitfalls: [
    { en: "Adding an index on a frequently updated column kills HOT updates: every update now writes to every index, WAL doubles and replicas lag. Check hot_pct before and after.", he: "index על עמודה שמתעדכנת הרבה הורג HOT updates: כל update כותב עכשיו לכל index, ה-WAL מוכפל וה-replicas מפגרים. בדוק את hot_pct לפני ואחרי." },
    { en: "A cancelled CREATE INDEX CONCURRENTLY leaves an INVALID index that is maintained on every write but never used for reads. Find it in pg_index (indisvalid = false) and drop it.", he: "CREATE INDEX CONCURRENTLY שבוטל משאיר index במצב INVALID שמתוחזק בכל כתיבה אבל אף פעם לא משמש לקריאה. מוצאים אותו ב-pg_index (indisvalid = false) ומוחקים." },
    { en: "BRIN on a column that isn't physically ordered (or after a big backfill of old dates) gives every block range a min/max spanning everything, so nothing is skipped.", he: "BRIN על עמודה שלא מסודרת פיזית (או אחרי backfill גדול של תאריכים ישנים) נותן לכל טווח בלוקים min/max שמכסה הכול, ואז לא מדלגים על כלום." },
    { en: "Random UUIDv4 primary keys in InnoDB scatter inserts across the clustered index: page splits, half-empty pages and a buffer pool that stops fitting the working set. Use UUIDv7 or a bigint.", he: "Primary key מסוג UUIDv4 אקראי ב-InnoDB מפזר inserts על כל ה-clustered index: page splits, דפים חצי ריקים ו-buffer pool שכבר לא מכיל את ה-working set. השתמש ב-UUIDv7 או ב-bigint." }
  ],
  interview: [
    {
      q: { en: "You need fast lookups of events by a key inside a jsonb column and also by 'last 1 hour' on a 3 TB append-only table. Which indexes?", he: "צריך חיפוש מהיר של events לפי key בתוך עמודת jsonb וגם לפי \"השעה האחרונה\" בטבלה append-only של 3 TB. אילו indexes?" },
      a: {
        en: "For a specific known key, an expression B-tree on (payload->>'key') is smallest and fastest; for arbitrary containment queries, GIN with jsonb_path_ops. For the time range, BRIN on created_at (MBs, works because rows are appended in time order — verify correlation in pg_stats) or partition by time. I'd avoid a B-tree on created_at at 3 TB unless queries need exact ordering with small LIMITs.",
        he: "ל-key ספציפי וידוע, expression B-tree על (payload->>'key') הוא הכי קטן ומהיר; ל-queries כלליים של הכלה, GIN עם jsonb_path_ops. לטווח הזמן, BRIN על created_at (כמה MB, עובד כי שורות נכתבות לפי סדר זמן — מאמתים correlation ב-pg_stats) או partitioning לפי זמן. הייתי נמנע מ-B-tree על created_at ב-3 TB, אלא אם ה-queries צריכים סדר מדויק עם LIMIT קטן."
      }
    },
    {
      q: { en: "Explain clustered vs heap tables and one practical consequence of each.", he: "הסבר טבלאות clustered מול heap ותן השלכה מעשית אחת לכל אחת." },
      a: {
        en: "InnoDB stores rows in the PK B+tree, so PK range scans are sequential and secondary indexes hold the PK (fat PKs bloat every index; random PKs cause page splits). Postgres stores rows in an unordered heap and all indexes point to ctids, so PK choice matters less for layout, but range scans on uncorrelated indexes do random heap I/O and updates create new tuple versions that indexes must point to unless they're HOT.",
        he: "InnoDB שומר שורות בתוך ה-B+tree של ה-PK, אז סריקת טווח על ה-PK רציפה ו-secondary indexes מחזיקים את ה-PK (PK שמן מנפח כל index; PK אקראי גורם ל-page splits). Postgres שומר שורות ב-heap לא ממוין וכל ה-indexes מצביעים ל-ctid, אז בחירת ה-PK פחות משנה לפריסה, אבל סריקת טווח על index לא מתואם עושה I/O אקראי ל-heap, ו-updates יוצרים גרסאות שורה חדשות שה-indexes חייבים להצביע עליהן, אלא אם זה HOT."
      }
    },
    {
      q: { en: "How do you safely decide to drop an index?", he: "איך מחליטים בבטחה למחוק index?" },
      a: {
        en: "Check idx_scan in pg_stat_user_indexes on the primary AND every replica, over a window that includes month-end jobs (check stats_reset). Exclude unique/constraint indexes. Look for redundant prefixes. In MySQL make it INVISIBLE first; in Postgres there's no invisible flag, so drop with DROP INDEX CONCURRENTLY and keep the CREATE statement ready to rebuild concurrently.",
        he: "בודקים idx_scan ב-pg_stat_user_indexes על ה-primary וגם על כל replica, לאורך חלון שכולל jobs של סוף חודש (בודקים stats_reset). מוציאים indexes של unique/constraints. מחפשים prefixes כפולים. ב-MySQL קודם הופכים ל-INVISIBLE; ב-Postgres אין דגל כזה, אז מוחקים עם DROP INDEX CONCURRENTLY ומחזיקים את פקודת ה-CREATE מוכנה לבנייה מחדש ב-CONCURRENTLY."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Which index lets WHERE tags && ARRAY['a','b'] (array overlap) avoid a seq scan in Postgres?", he: "איזה index מאפשר ל-WHERE tags && ARRAY['a','b'] (חפיפת מערכים) להימנע מ-seq scan ב-Postgres?" },
      options: [
        { en: "B-tree on tags", he: "B-tree על tags" },
        { en: "GIN on tags", he: "GIN על tags" },
        { en: "BRIN on tags", he: "BRIN על tags" },
        { en: "Hash on tags", he: "Hash על tags" }
      ],
      answer: 1,
      explain: { en: "GIN indexes each array element and supports @>, <@ and && for arrays. B-tree and hash compare whole values; BRIN stores min/max per block range.", he: "GIN מאנדקס כל איבר במערך ותומך ב-@>, <@ ו-&& על מערכים. B-tree ו-hash משווים ערכים שלמים; BRIN שומר min/max לכל טווח בלוקים." }
    },
    {
      q: { en: "Your Index Only Scan shows 'Heap Fetches: 480000'. Most likely cause?", he: "ה-Index Only Scan שלך מראה 'Heap Fetches: 480000'. מה הסיבה הסבירה?" },
      options: [
        { en: "The INCLUDE columns are in the wrong order", he: "עמודות ה-INCLUDE בסדר הלא נכון" },
        { en: "The visibility map is stale because vacuum isn't keeping up", he: "ה-visibility map לא מעודכן כי ה-vacuum לא עומד בקצב" },
        { en: "work_mem is too small", he: "work_mem קטן מדי" },
        { en: "The index is a hash index", he: "ה-index הוא hash" }
      ],
      answer: 1,
      explain: { en: "Index Only Scans skip the heap only for pages marked all-visible. Frequent updates plus lagging vacuum leave pages not-all-visible, forcing heap fetches.", he: "Index Only Scan מדלג על ה-heap רק בדפים שמסומנים all-visible. updates תכופים ו-vacuum שמפגר משאירים דפים לא all-visible, וזה מכריח heap fetches." }
    },
    {
      q: { en: "You cancel a CREATE INDEX CONCURRENTLY halfway. What's left?", he: "ביטלת CREATE INDEX CONCURRENTLY באמצע. מה נשאר?" },
      options: [
        { en: "Nothing — it rolls back cleanly", he: "כלום — הוא עושה rollback נקי" },
        { en: "A partial index usable for half the rows", he: "index חלקי ששמיש לחצי מהשורות" },
        { en: "An INVALID index that is still maintained on writes and must be dropped", he: "index במצב INVALID שעדיין מתוחזק בכתיבות וצריך למחוק אותו" },
        { en: "A table-level lock until the next restart", he: "lock ברמת הטבלה עד ה-restart הבא" }
      ],
      answer: 2,
      explain: { en: "CONCURRENTLY can't run in a transaction, so a failure leaves the catalog entry marked indisvalid = false. It costs write overhead until you DROP INDEX CONCURRENTLY and retry.", he: "CONCURRENTLY לא רץ בתוך transaction, אז כישלון משאיר רשומה בקטלוג עם indisvalid = false. היא עולה ב-overhead על כתיבות עד שעושים DROP INDEX CONCURRENTLY ומנסים שוב." }
    },
    {
      q: { en: "When is BRIN a great choice?", he: "מתי BRIN הוא בחירה מצוינת?" },
      options: [
        { en: "A users table looked up by random email", he: "טבלת users שמחפשים בה לפי email אקראי" },
        { en: "A 2 TB append-only log table queried by recent time ranges", he: "טבלת לוג append-only של 2 TB שמחפשים בה לפי טווחי זמן אחרונים" },
        { en: "A jsonb column queried with @>", he: "עמודת jsonb שמחפשים בה עם @>" },
        { en: "A small lookup table with 500 rows", he: "טבלת lookup קטנה עם 500 שורות" }
      ],
      answer: 1,
      explain: { en: "BRIN stores min/max per block range, so it shines when values correlate with physical order — like timestamps in an append-only table — and costs megabytes instead of tens of gigabytes.", he: "BRIN שומר min/max לכל טווח בלוקים, אז הוא מבריק כשהערכים מתואמים עם הסדר הפיזי — כמו timestamps בטבלה append-only — ועולה מגה-בייטים במקום עשרות גיגה." }
    }
  ],
  related: ["db-indexes", "db-query-debugging", "staff-postgres-at-scale", "db-partitioning", "pr-db-landscape"]
});

// ---------------------------------------------------------------------------
// 2. Debugging slow queries & locks
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-query-debugging",
  track: "data",
  order: 31,
  icon: "🔬",
  level: 3,
  minutes: 19,
  title: { en: "Debugging Slow Queries & Locks", he: "דיבאג של queries איטיים ו-locks" },
  tldr: {
    en: "Find the query that eats the most total time (pg_stat_statements), read its real plan with EXPLAIN (ANALYZE, BUFFERS) looking for estimate-vs-actual gaps, and when everything is slow at once, it's usually not a query but a lock — find the blocker with pg_blocking_pids before you restart anything.",
    he: "מוצאים את ה-query שאוכל הכי הרבה זמן כולל (pg_stat_statements), קוראים את ה-plan האמיתי שלו עם EXPLAIN (ANALYZE, BUFFERS) ומחפשים פערים בין הערכה למציאות, וכשהכול איטי בבת אחת — זה בדרך כלל לא query אלא lock: מוצאים את החוסם עם pg_blocking_pids לפני שעושים restart למשהו."
  },
  intro: {
    en: `<p>"The DB is slow." The message arrives without a query, without a time and without a table name. Someone suggests a restart. Someone else suggests a bigger instance.</p>
<p>There are two very different situations behind this sentence. In one, a few expensive queries eat the machine. In the other, the machine is almost idle, and everyone is waiting in line behind a single forgotten session. A restart hides both and explains neither. In this lesson you'll learn to tell them apart in a minute, find the query that matters, read its real plan, and find the session at the head of the line.</p>`,
    he: `<p>"ה-DB איטי". ההודעה מגיעה בלי query, בלי שעה ובלי שם של טבלה. מישהו מציע restart. מישהו אחר מציע instance גדול יותר.</p>
<p>מאחורי המשפט הזה יש שני מצבים שונים מאוד. באחד, כמה queries יקרים אוכלים את המכונה. בשני, המכונה כמעט לא עובדת, וכולם עומדים בתור מאחורי session אחד שנשכח. restart מסתיר את שניהם ולא מסביר אף אחד. בשיעור הזה תלמד להבדיל ביניהם בדקה, למצוא את ה-query שבאמת חשוב, לקרוא את ה-plan האמיתי שלו, ולמצוא את ה-session שעומד בראש התור.</p>`
  },
  analogy: {
    en: "A traffic jam on the highway. One slow truck (a bad query) slows its own lane; you find it by watching which lane moves least. But when every lane stops dead at once, it's not a slow car — it's a single car stopped at the toll booth with its driver gone for coffee (idle in transaction), and a tow truck (ALTER TABLE) waiting behind it that won't let anyone pass. You don't fix that by adding lanes; you find the abandoned car.",
    he: "פקק בכביש המהיר. משאית אחת איטית (query גרוע) מאטה את הנתיב שלה; מוצאים אותה לפי הנתיב שזז הכי לאט. אבל כשכל הנתיבים נעצרים בבת אחת — זו לא מכונית איטית, זו מכונית אחת שעומדת בתא האגרה והנהג שלה הלך לקנות קפה (idle in transaction), ומאחוריה גרר (ALTER TABLE) שמחכה ולא נותן לאף אחד לעבור. את זה לא פותרים בהוספת נתיבים; מוצאים את המכונית הנטושה."
  },
  sections: [
    {
      h: { en: "Step 1: find the query that matters", he: "שלב 1: מוצאים את ה-query שבאמת חשוב" },
      body: {
        en: `<p>Postgres can tell you where its time goes. The <code>pg_stat_statements</code> extension groups queries by shape (literals become <code>$1</code>) and adds up their cost. It needs <code>shared_preload_libraries = 'pg_stat_statements'</code>, which means a restart (on RDS, Cloud SQL and Azure it's preloaded by default), and <code>CREATE EXTENSION pg_stat_statements;</code>. Sort by <strong>total</strong> time, not by the mean. Before you read on, decide which row you'd fix first:</p>
<pre>SELECT round(total_exec_time/1000) AS total_s, calls,
       round(mean_exec_time::numeric,2) AS mean_ms, rows,
       round(100.0*shared_blks_hit/nullif(shared_blks_hit+shared_blks_read,0),1) AS hit_pct,
       left(query,70) AS query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;

 total_s |  calls   | mean_ms |   rows    | hit_pct |                 query
---------+----------+---------+-----------+---------+---------------------------------------
   41230 | 18200331 |    2.27 |  18200331 |    99.9 | SELECT * FROM carts WHERE user_id = $1
   29977 |     1204 | 24898.0 |      1204 |    61.3 | SELECT date_trunc($1, created_at), sum
   11506 |  9100883 |    1.26 | 455044150 |    99.8 | SELECT * FROM cart_items WHERE cart_id
    6020 |   402118 |   14.97 |    402118 |    92.0 | UPDATE inventory SET qty = qty - $1 WH</pre>
<ul><li><strong>Row 1</strong> is cheap per call but was called 18M times. Shave 1 ms and you save 5 hours of DB time per day, with a cache or with fewer calls.</li>
<li><strong>Row 2</strong> is a 25 s report with 61% buffer hits, so it reads from disk. Move it to a replica, or fix its plan.</li>
<li><strong>Row 3</strong> returns 50 rows per call (455M / 9.1M). Look for N+1 around it.</li></ul>
<p>After a fix, run <code>SELECT pg_stat_statements_reset();</code> to measure from a clean start.</p>
<p>The <strong>N+1 signature</strong> is worth learning by heart: one query shape with huge <code>calls</code> and tiny <code>mean_ms</code>, whose number of calls moves together with the rows of another query. In a trace it's a waterfall of 50 identical spans. The fix is in the ORM (eager loading, or <code>WHERE id = ANY($1)</code>), not in the database.</p>
<p>Sometimes a query is slow only at 3 in the morning, and you can't reproduce it. <strong>auto_explain</strong> logs the plan of every statement above a threshold:</p>
<pre>session_preload_libraries = 'auto_explain'     # or shared_preload_libraries
auto_explain.log_min_duration = '500ms'
auto_explain.log_analyze = on                  # real row counts (adds timing overhead)
auto_explain.log_buffers = on
auto_explain.log_timing = off                  # keep row counts, drop most of the overhead
auto_explain.sample_rate = 0.1                 # explain 10% of qualifying statements</pre>
<p>Turning off the timing keeps the row counts, which are what you need most, and drops most of the overhead. Now you have a plan in your hands. How do you read it?</p>`,
        he: `<p>Postgres יכול לספר לך לאן הולך הזמן שלו. ה-extension שנקרא <code>pg_stat_statements</code> מאגד queries לפי צורה (ערכים קבועים הופכים ל-<code>$1</code>) ומסכם את העלות שלהם. הוא צריך <code>shared_preload_libraries = 'pg_stat_statements'</code>, כלומר restart (ב-RDS, Cloud SQL ו-Azure הוא טעון כברירת מחדל), ו-<code>CREATE EXTENSION pg_stat_statements;</code>. ממיינים לפי זמן <strong>כולל</strong>, לא לפי הממוצע. לפני שאתה ממשיך לקרוא, החלט איזו שורה היית מתקן קודם:</p>
<pre>SELECT round(total_exec_time/1000) AS total_s, calls,
       round(mean_exec_time::numeric,2) AS mean_ms, rows,
       round(100.0*shared_blks_hit/nullif(shared_blks_hit+shared_blks_read,0),1) AS hit_pct,
       left(query,70) AS query
FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 5;

 total_s |  calls   | mean_ms |   rows    | hit_pct |                 query
---------+----------+---------+-----------+---------+---------------------------------------
   41230 | 18200331 |    2.27 |  18200331 |    99.9 | SELECT * FROM carts WHERE user_id = $1
   29977 |     1204 | 24898.0 |      1204 |    61.3 | SELECT date_trunc($1, created_at), sum
   11506 |  9100883 |    1.26 | 455044150 |    99.8 | SELECT * FROM cart_items WHERE cart_id
    6020 |   402118 |   14.97 |    402118 |    92.0 | UPDATE inventory SET qty = qty - $1 WH</pre>
<ul><li><strong>שורה 1</strong> זולה לכל קריאה אבל נקראה 18 מיליון פעם. הורד 1 ms ותחסוך 5 שעות של זמן DB ביום, עם cache או עם פחות קריאות.</li>
<li><strong>שורה 2</strong> היא דוח של 25 שניות עם 61% buffer hits, כלומר הוא קורא מהדיסק. העבר אותו ל-replica, או תקן את ה-plan.</li>
<li><strong>שורה 3</strong> מחזירה 50 שורות לקריאה (455M / 9.1M). חפש N+1 סביבה.</li></ul>
<p>אחרי תיקון הרץ <code>SELECT pg_stat_statements_reset();</code> כדי למדוד מהתחלה נקייה.</p>
<p>את <strong>החתימה של N+1</strong> כדאי לזכור בעל פה: צורת query אחת עם <code>calls</code> ענק ו-<code>mean_ms</code> זעיר, שמספר הקריאות שלה זז יחד עם מספר השורות של query אחר. ב-trace זה מפל של 50 spans זהים. התיקון הוא ב-ORM (eager loading, או <code>WHERE id = ANY($1)</code>), לא ב-database.</p>
<p>לפעמים query איטי רק ב-3 לפנות בוקר, ואתה לא מצליח לשחזר אותו. <strong>auto_explain</strong> כותב ללוג את ה-plan של כל statement מעל סף:</p>
<pre>session_preload_libraries = 'auto_explain'     # or shared_preload_libraries
auto_explain.log_min_duration = '500ms'
auto_explain.log_analyze = on                  # real row counts (adds timing overhead)
auto_explain.log_buffers = on
auto_explain.log_timing = off                  # keep row counts, drop most of the overhead
auto_explain.sample_rate = 0.1                 # explain 10% of qualifying statements</pre>
<p>כיבוי ה-timing משאיר את ספירת השורות, שהיא מה שהכי צריך, ומוריד את רוב ה-overhead. עכשיו יש לך plan ביד. איך קוראים אותו?</p>`
      }
    },
    {
      h: { en: "Step 2: compare what was expected with what happened", he: "שלב 2: להשוות בין מה שציפו למה שקרה" },
      body: {
        en: `<p>Every node in a plan shows <code>rows=</code> twice: the planner's <em>estimate</em>, and the <em>actual</em> number. The most useful skill is to spot where they differ by 10x or more, because every bad join above that node follows from it. Also remember that <code>actual time</code> and <code>rows</code> are <strong>per loop</strong>, so multiply them by <code>loops</code>. Look for the gap here:</p>
<pre>EXPLAIN (ANALYZE, BUFFERS)
SELECT o.id, c.email FROM orders o JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'pending' AND o.region = 'eu';

Nested Loop  (cost=1.13..58.40 rows=3 width=40)
             (actual time=0.05..41822.7 rows=48210 loops=1)
  Buffers: shared hit=190330 read=151204
  -&gt;  Index Scan using idx_orders_status on orders o
        (cost=0.56..24.1 rows=3 width=16) (actual time=0.03..2210.4 rows=48210 loops=1)
        Index Cond: (status = 'pending')
        Filter: (region = 'eu')
        Rows Removed by Filter: 912044
  -&gt;  Index Scan using customers_pkey on customers c
        (cost=0.56..8.58 rows=1 width=32) (actual time=0.81..0.82 rows=1 loops=48210)
Planning Time: 0.4 ms
Execution Time: 41860.1 ms</pre>
<p>The planner expected <strong>3</strong> pending orders in the EU and got <strong>48,210</strong>, a 16,000x miss. For 3 rows, a Nested Loop with 3 lookups by PK is perfect. For 48k rows it's 48k random lookups at 0.82 ms each, with 151k pages read from disk. Had it known, it would have chosen a Hash Join.</p>
<p>The miss has two separate causes. The statistics of <code>status</code> are stale, since a backlog of pending orders built up after the last ANALYZE. And <code>status</code> and <code>region</code> are <em>correlated</em>, while the planner multiplies their selectivities as if they were independent.</p>
<p>Four more signs to look for in a plan:</p>
<ul><li><code>Rows Removed by Filter</code> is much larger than the rows returned → an index is missing, or its columns are in the wrong order.</li>
<li><code>Sort Method: external merge Disk: 812MB</code> → the sort spilled to disk. Raise <code>work_mem</code> for that session, or add an index that provides the order.</li>
<li><code>Buffers: read=</code> is high compared to <code>hit=</code> → cold data from disk, or a working set larger than RAM.</li>
<li><code>Planning Time</code> is huge → too many partitions that weren't pruned, or a giant <code>IN</code> list.</li></ul>
<blockquote>⚠️ Production tip: <code>EXPLAIN ANALYZE</code> <em>executes</em> the statement. For an <code>UPDATE</code>/<code>DELETE</code>, wrap it: <code>BEGIN; EXPLAIN ANALYZE UPDATE ...; ROLLBACK;</code> — and remember it still takes row locks while it runs. Paste big plans into explain.dalibo.com or explain.depesz.com to find the expensive node fast.</blockquote>
<p>So a wrong estimate caused a slow query. Where do estimates come from?</p>`,
        he: `<p>כל node ב-plan מראה <code>rows=</code> פעמיים: את ה<em>הערכה</em> של ה-planner, ואת המספר <em>בפועל</em>. המיומנות הכי שימושית היא לזהות איפה הם מתרחקים פי 10 ויותר, כי כל join גרוע מעל אותו node נובע מזה. זכור גם ש-<code>actual time</code> ו-<code>rows</code> הם <strong>לכל loop</strong>, אז הכפל אותם ב-<code>loops</code>. חפש כאן את הפער:</p>
<pre>EXPLAIN (ANALYZE, BUFFERS)
SELECT o.id, c.email FROM orders o JOIN customers c ON c.id = o.customer_id
WHERE o.status = 'pending' AND o.region = 'eu';

Nested Loop  (cost=1.13..58.40 rows=3 width=40)
             (actual time=0.05..41822.7 rows=48210 loops=1)
  Buffers: shared hit=190330 read=151204
  -&gt;  Index Scan using idx_orders_status on orders o
        (cost=0.56..24.1 rows=3 width=16) (actual time=0.03..2210.4 rows=48210 loops=1)
        Index Cond: (status = 'pending')
        Filter: (region = 'eu')
        Rows Removed by Filter: 912044
  -&gt;  Index Scan using customers_pkey on customers c
        (cost=0.56..8.58 rows=1 width=32) (actual time=0.81..0.82 rows=1 loops=48210)
Planning Time: 0.4 ms
Execution Time: 41860.1 ms</pre>
<p>ה-planner ציפה ל-<strong>3</strong> הזמנות pending באירופה וקיבל <strong>48,210</strong>, פספוס של פי 16,000. ל-3 שורות, Nested Loop עם שלושה חיפושי PK הוא מושלם. ל-48 אלף שורות זה 48 אלף קפיצות אקראיות, 0.82 ms כל אחת, עם 151 אלף דפים מהדיסק. אילו ידע, היה בוחר Hash Join.</p>
<p>לפספוס יש שתי סיבות נפרדות. הסטטיסטיקות של <code>status</code> ישנות, כי הצטבר backlog של הזמנות pending אחרי ה-ANALYZE האחרון. ו-<code>status</code> ו-<code>region</code> <em>מתואמות</em>, בזמן שה-planner מכפיל את ה-selectivity שלהן כאילו אין ביניהן קשר.</p>
<p>עוד ארבעה סימנים שכדאי לחפש ב-plan:</p>
<ul><li><code>Rows Removed by Filter</code> הרבה יותר גדול מהשורות שחזרו ← חסר index, או שהעמודות שלו בסדר לא נכון.</li>
<li><code>Sort Method: external merge Disk: 812MB</code> ← המיון גלש לדיסק. הגדל <code>work_mem</code> ל-session הזה, או הוסף index שנותן את הסדר.</li>
<li><code>Buffers: read=</code> גבוה ביחס ל-<code>hit=</code> ← data קר מהדיסק, או working set גדול מה-RAM.</li>
<li><code>Planning Time</code> ענק ← יותר מדי partitions שלא עברו pruning, או רשימת <code>IN</code> ענקית.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: <code>EXPLAIN ANALYZE</code> <em>מריץ</em> את ה-statement. עבור <code>UPDATE</code>/<code>DELETE</code> עוטפים: <code>BEGIN; EXPLAIN ANALYZE UPDATE ...; ROLLBACK;</code> — וזכור שהוא עדיין לוקח row locks בזמן הריצה. plans גדולים מדביקים ב-explain.dalibo.com או explain.depesz.com כדי למצוא מהר את ה-node היקר.</blockquote>
<p>אז הערכה שגויה גרמה ל-query איטי. מאיפה מגיעות ההערכות?</p>`
      }
    },
    {
      h: { en: "The planner is only as smart as its statistics", he: "ה-planner חכם בדיוק כמו הסטטיסטיקות שלו" },
      body: {
        en: `<p>The planner doesn't look at your table. It looks at a summary in <code>pg_statistic</code> (you can read it through <code>pg_stats</code>): the fraction of NULLs, the number of distinct values, the most common values with their frequencies, and a histogram. The summary comes from a sample of <code>300 × default_statistics_target</code> rows (100 → 30,000 rows).</p>
<p>Autovacuum analyzes a table again after <code>autovacuum_analyze_scale_factor</code> (10%) of its rows change. On a 500M-row table that's 50M changes, which may take days. Meanwhile "pending" can go from 0.001% to 5% of the rows, and the planner doesn't know. Here is how to see what it believes, and how to teach it better:</p>
<pre>-- what the planner believes
SELECT most_common_vals, most_common_freqs, n_distinct
FROM pg_stats WHERE tablename = 'orders' AND attname = 'status';
SELECT last_analyze, last_autoanalyze, n_mod_since_analyze
FROM pg_stat_user_tables WHERE relname = 'orders';

ANALYZE orders;                                          -- seconds, takes no blocking lock
ALTER TABLE orders ALTER COLUMN status SET STATISTICS 1000;  -- bigger sample for skewed cols
ALTER TABLE orders SET (autovacuum_analyze_scale_factor = 0.01);  -- re-analyze every 1%

-- teach it that columns are correlated (PG 10+; mcv in 12+)
CREATE STATISTICS orders_status_region (dependencies, mcv) ON status, region FROM orders;
ANALYZE orders;</pre>
<p>The two problems of our slow query are both solved here: <code>ANALYZE</code> refreshes the stale numbers, and <code>CREATE STATISTICS</code> teaches the planner that status and region go together.</p>
<p>There are three moments when statistics tend to fail you:</p>
<ul><li><strong>After a big load or a restore.</strong> After <code>pg_restore</code> there are no statistics at all, so always run <code>ANALYZE</code> or <code>vacuumdb --analyze-in-stages</code>. The same goes for a major upgrade with <code>pg_upgrade</code>, which doesn't carry the stats over before PG 18.</li>
<li><strong>With values that "move".</strong> In <code>created_at &gt; now() - '5 min'</code>, the newest values are past the end of the histogram.</li>
<li><strong>With parameterized queries.</strong> After 5 executions they can switch to a <strong>generic plan</strong> (<code>plan_cache_mode</code>). That's fine for uniform data and terrible for skewed tenants.</li></ul>
<blockquote>💡 Real world: "The query got slow overnight with no deploy" is very often a plan flip: data crossed a threshold, stats changed, and the planner switched Hash Join → Nested Loop. Compare the plan now vs the one auto_explain logged yesterday; the fix is usually better stats, not a hint.</blockquote>
<p>This covers the busy database. What about the other situation, where nothing is running and everything is stuck?</p>`,
        he: `<p>ה-planner לא מסתכל על הטבלה שלך. הוא מסתכל על סיכום ב-<code>pg_statistic</code> (אפשר לקרוא אותו דרך <code>pg_stats</code>): אחוז ה-NULLs, מספר הערכים השונים, הערכים הנפוצים והתדירות שלהם, ו-histogram. הסיכום מגיע מדגימה של <code>300 × default_statistics_target</code> שורות (100 ← 30,000 שורות).</p>
<p>Autovacuum עושה שוב analyze לטבלה אחרי ש-<code>autovacuum_analyze_scale_factor</code> (10%) מהשורות שלה השתנו. בטבלה של 500 מיליון שורות אלה 50 מיליון שינויים, וזה יכול לקחת ימים. בינתיים "pending" יכול לעבור מ-0.001% ל-5% מהשורות, וה-planner לא יודע. כך רואים מה הוא חושב, וכך מלמדים אותו טוב יותר:</p>
<pre>-- what the planner believes
SELECT most_common_vals, most_common_freqs, n_distinct
FROM pg_stats WHERE tablename = 'orders' AND attname = 'status';
SELECT last_analyze, last_autoanalyze, n_mod_since_analyze
FROM pg_stat_user_tables WHERE relname = 'orders';

ANALYZE orders;                                          -- seconds, takes no blocking lock
ALTER TABLE orders ALTER COLUMN status SET STATISTICS 1000;  -- bigger sample for skewed cols
ALTER TABLE orders SET (autovacuum_analyze_scale_factor = 0.01);  -- re-analyze every 1%

-- teach it that columns are correlated (PG 10+; mcv in 12+)
CREATE STATISTICS orders_status_region (dependencies, mcv) ON status, region FROM orders;
ANALYZE orders;</pre>
<p>שתי הבעיות של ה-query האיטי שלנו נפתרות כאן: <code>ANALYZE</code> מרענן את המספרים הישנים, ו-<code>CREATE STATISTICS</code> מלמד את ה-planner ש-status ו-region הולכים יחד.</p>
<p>יש שלושה רגעים שבהם הסטטיסטיקות נוטות להכשיל אותך:</p>
<ul><li><strong>אחרי טעינה גדולה או restore.</strong> אחרי <code>pg_restore</code> אין סטטיסטיקות בכלל, אז תמיד הרץ <code>ANALYZE</code> או <code>vacuumdb --analyze-in-stages</code>. כך גם אחרי major upgrade עם <code>pg_upgrade</code>, שלא מעביר את הסטטיסטיקות לפני PG 18.</li>
<li><strong>עם ערכים ש"זזים".</strong> בתנאי <code>created_at &gt; now() - '5 min'</code>, הערכים החדשים נמצאים מעבר לקצה ה-histogram.</li>
<li><strong>עם queries שמקבלים פרמטרים.</strong> אחרי 5 הרצות הם יכולים לעבור ל-<strong>generic plan</strong> (<code>plan_cache_mode</code>). זה בסדר ל-data אחיד, ונוראי ל-tenants מוטים.</li></ul>
<blockquote>💡 מהשטח: "ה-query נהיה איטי בלילה בלי deploy" הוא הרבה פעמים plan flip: ה-data עבר סף, הסטטיסטיקות השתנו, וה-planner החליף Hash Join ב-Nested Loop. משווים את ה-plan של עכשיו לזה ש-auto_explain כתב אתמול; התיקון הוא בדרך כלל סטטיסטיקות טובות יותר, לא hint.</blockquote>
<p>זה מכסה את ה-database העמוס. ומה עם המצב השני, שבו כלום לא רץ והכול תקוע?</p>`
      }
    },
    {
      h: { en: "When everything stops at once: find the head of the line", he: "כשהכול נעצר בבת אחת: למצוא את ראש התור" },
      body: {
        en: `<p>A lock pile-up has a clear signature. The CPU of the database <em>drops</em>, active connections climb to the pool limit, and every query that touches one table times out. This query shows who is blocking whom:</p>
<pre>SELECT pid, pg_blocking_pids(pid) AS blocked_by, state,
       wait_event_type || ':' || wait_event AS waiting_on,
       now() - xact_start AS xact_age, left(query, 60) AS query
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) &gt; 0
   OR pid IN (SELECT unnest(pg_blocking_pids(pid)) FROM pg_stat_activity)
ORDER BY xact_start;

  pid  | blocked_by |        state        |   waiting_on    | xact_age |                 query
-------+------------+---------------------+-----------------+----------+--------------------------------------
 18211 | {}         | idle in transaction | Client:ClientRead | 00:47:12 | SELECT * FROM orders WHERE id = 991
 20544 | {18211}    | active              | Lock:relation   | 00:02:03 | ALTER TABLE orders ADD COLUMN note text
 20561 | {20544}    | active              | Lock:relation   | 00:02:01 | SELECT * FROM orders WHERE customer_id
 20577 | {20544}    | active              | Lock:relation   | 00:02:01 | UPDATE orders SET status = $1 WHERE id
   ... 380 more rows blocked_by {20544}</pre>
<p>Read it from the bottom up. Hundreds of ordinary queries are blocked by <strong>20544</strong>, the <code>ALTER TABLE</code>. The ALTER needs <code>ACCESS EXCLUSIVE</code>, and it's blocked by <strong>18211</strong>. That session ran a <code>SELECT</code> 47 minutes ago inside a transaction, never committed, and still holds <code>ACCESS SHARE</code>.</p>
<p>But why would a <code>SELECT</code> wait for an ALTER that hasn't even started? Because the lock queue of Postgres is <strong>fair</strong>. Once the ALTER is waiting, every new request that conflicts with it gets in line <em>behind</em> it. So a 1 ms change of metadata and one forgotten transaction add up to a full outage. Two commands release it:</p>
<pre>SELECT pg_cancel_backend(20544);     -- cancel the ALTER: queue drains instantly
SELECT pg_terminate_backend(18211);  -- kill the idle-in-transaction root (rolls it back)</pre>
<p>The first is enough to bring the site back. The second removes the root cause. To prevent the next one, set timeouts, per role or in the migration session:</p>
<pre>SET lock_timeout = '3s';                        -- DDL gives up instead of queueing everyone
SET statement_timeout = '15min';                -- cap runaway queries
ALTER ROLE app SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app SET statement_timeout = '30s';</pre>
<p>With <code>lock_timeout</code>, the DDL gives up after 3 seconds, and the line behind it drains. Run it again in a loop with backoff, until it gets its lock in a quiet moment.</p>
<p>There's a smaller version of the same problem at the level of a row. <code>UPDATE</code>s of one hot row (a counter, an inventory row) wait for each other on <code>Lock:transactionid</code>. The fix there is in the design, such as sharded counters or a queue, not in timeouts.</p>
<p>All that's left is MySQL, and an order of work for 3 AM.</p>`,
        he: `<p>להצטברות של locks יש חתימה ברורה. ה-CPU של ה-database <em>יורד</em>, ה-connections הפעילים מטפסים עד גבול ה-pool, וכל query שנוגע בטבלה אחת נופל על timeout. ה-query הזה מראה מי חוסם את מי:</p>
<pre>SELECT pid, pg_blocking_pids(pid) AS blocked_by, state,
       wait_event_type || ':' || wait_event AS waiting_on,
       now() - xact_start AS xact_age, left(query, 60) AS query
FROM pg_stat_activity
WHERE cardinality(pg_blocking_pids(pid)) &gt; 0
   OR pid IN (SELECT unnest(pg_blocking_pids(pid)) FROM pg_stat_activity)
ORDER BY xact_start;

  pid  | blocked_by |        state        |   waiting_on    | xact_age |                 query
-------+------------+---------------------+-----------------+----------+--------------------------------------
 18211 | {}         | idle in transaction | Client:ClientRead | 00:47:12 | SELECT * FROM orders WHERE id = 991
 20544 | {18211}    | active              | Lock:relation   | 00:02:03 | ALTER TABLE orders ADD COLUMN note text
 20561 | {20544}    | active              | Lock:relation   | 00:02:01 | SELECT * FROM orders WHERE customer_id
 20577 | {20544}    | active              | Lock:relation   | 00:02:01 | UPDATE orders SET status = $1 WHERE id
   ... 380 more rows blocked_by {20544}</pre>
<p>קרא מלמטה למעלה. מאות queries רגילים חסומים על ידי <strong>20544</strong>, ה-<code>ALTER TABLE</code>. ה-ALTER צריך <code>ACCESS EXCLUSIVE</code>, והוא חסום על ידי <strong>18211</strong>. ה-session הזה הריץ <code>SELECT</code> לפני 47 דקות בתוך transaction, אף פעם לא עשה commit, ועדיין מחזיק <code>ACCESS SHARE</code>.</p>
<p>אבל למה ש-<code>SELECT</code> יחכה ל-ALTER שעוד לא התחיל? כי תור ה-locks של Postgres הוא <strong>הוגן</strong>. ברגע שה-ALTER מחכה, כל בקשה חדשה שמתנגשת איתו נעמדת בתור <em>מאחוריו</em>. לכן שינוי metadata של 1 ms ו-transaction אחת שנשכחה מצטברים ל-outage מלא. שתי פקודות משחררות אותו:</p>
<pre>SELECT pg_cancel_backend(20544);     -- cancel the ALTER: queue drains instantly
SELECT pg_terminate_backend(18211);  -- kill the idle-in-transaction root (rolls it back)</pre>
<p>הראשונה מספיקה כדי להחזיר את האתר. השנייה מסירה את שורש הבעיה. כדי למנוע את הפעם הבאה, מגדירים timeouts, לכל role או ב-session של ה-migration:</p>
<pre>SET lock_timeout = '3s';                        -- DDL gives up instead of queueing everyone
SET statement_timeout = '15min';                -- cap runaway queries
ALTER ROLE app SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app SET statement_timeout = '30s';</pre>
<p>עם <code>lock_timeout</code>, ה-DDL מוותר אחרי 3 שניות, והתור שמאחוריו מתפנה. מריצים אותו שוב בלולאה עם backoff, עד שהוא תופס את ה-lock ברגע שקט.</p>
<p>יש גרסה קטנה יותר של אותה בעיה ברמת השורה. פקודות <code>UPDATE</code> על שורה חמה אחת (counter, שורת מלאי) מחכים זה לזה על <code>Lock:transactionid</code>. שם הפתרון הוא בתכנון, כמו sharded counters או תור, לא ב-timeouts.</p>
<p>נשארו רק MySQL, וסדר עבודה ל-3 לפנות בוקר.</p>`
      }
    },
    {
      h: { en: "The same in MySQL, and a playbook for 3 AM", he: "אותו דבר ב-MySQL, ו-playbook ל-3 לפנות בוקר" },
      body: {
        en: `<p>MySQL has the same ideas under other names. This block goes in the same order as the lesson: the slow log, the top statements, and the locks:</p>
<pre># slow log (my.cnf or SET GLOBAL)
slow_query_log = ON
long_query_time = 0.25
log_queries_not_using_indexes = ON     # noisy; enable briefly
$ pt-query-digest /var/log/mysql/slow.log | head -40   # aggregate like pg_stat_statements

-- top statements by total latency (performance_schema / sys)
SELECT digest_text, count_star, round(sum_timer_wait/1e12) AS total_s
FROM performance_schema.events_statements_summary_by_digest
ORDER BY sum_timer_wait DESC LIMIT 5;

SELECT * FROM sys.innodb_lock_waits\\G       -- row-lock waits: who blocks whom
SHOW ENGINE INNODB STATUS\\G                 -- LATEST DETECTED DEADLOCK, TRANSACTIONS
SHOW PROCESSLIST;  -- "Waiting for table metadata lock" = the ALTER pile-up, MySQL edition
SELECT * FROM sys.schema_unused_indexes;</pre>
<p>One default deserves attention. Waiting for a row lock times out after <code>innodb_lock_wait_timeout</code> = <strong>50 s</strong>. Waiting for a metadata lock uses <code>lock_wait_timeout</code>, and its default is <strong>31,536,000 s (one year)</strong>. So in migration sessions, set it to a few seconds. For plans, <code>EXPLAIN ANALYZE</code> exists since 8.0.18, and <code>EXPLAIN FORMAT=TREE</code> gives output that resembles Postgres.</p>
<p>And now the whole lesson as <strong>one playbook</strong>, for the next time someone writes "the DB is slow":</p>
<ol><li><strong>Is it everyone or one query?</strong> High DB CPU → expensive queries. Low CPU with maxed connections → locks or an exhausted pool. IOPS at the cap → the disk (look at Performance Insights / wait events).</li>
<li><strong>Locks first</strong>, because they're the fastest to fix. Run the blocker query, and cancel the DDL or terminate the idle-in-transaction root. Don't restart the DB: it kills everything and comes back with a cold cache.</li>
<li><strong>Top queries.</strong> Sort <code>pg_stat_statements</code> by total time and compare it with a baseline snapshot. A new entry at the top → a recent deploy, so roll back. The same query with a higher mean → a plan flip, or more data.</li>
<li><strong>The plan.</strong> Run <code>EXPLAIN (ANALYZE, BUFFERS)</code> on a replica or in a transaction that you roll back, and find the first estimate that misses by 10x.</li>
<li><strong>Fix the cause</strong>: <code>ANALYZE</code> or extended statistics, an index built <code>CONCURRENTLY</code>, a rewrite, or an N+1 fix in the code.</li>
<li><strong>Prevent the next one</strong>: timeouts per role, auto_explain on, a migration linter (squawk, strong_migrations) that rejects DDL without <code>lock_timeout</code>, and an alert on <code>max(now() - xact_start)</code>.</li></ol>
<p>So when the next "the DB is slow" arrives, you have a first question to ask instead of a restart: is the CPU high or low?</p>
<p>Remember: total time finds the query, the gap between estimate and actual explains it, and a quiet database with full connections means locks. To run schema changes that never create such a line, continue to <a href="#/lesson/db-migrations-zero-downtime">zero-downtime migrations</a>. To choose the right index for the query you've found, go to <a href="#/lesson/db-index-kinds">every kind of index</a>.</p>`,
        he: `<p>ב-MySQL יש את אותם רעיונות בשמות אחרים. הבלוק הזה הולך באותו סדר כמו השיעור: ה-slow log, ה-statements המובילים, וה-locks:</p>
<pre># slow log (my.cnf or SET GLOBAL)
slow_query_log = ON
long_query_time = 0.25
log_queries_not_using_indexes = ON     # noisy; enable briefly
$ pt-query-digest /var/log/mysql/slow.log | head -40   # aggregate like pg_stat_statements

-- top statements by total latency (performance_schema / sys)
SELECT digest_text, count_star, round(sum_timer_wait/1e12) AS total_s
FROM performance_schema.events_statements_summary_by_digest
ORDER BY sum_timer_wait DESC LIMIT 5;

SELECT * FROM sys.innodb_lock_waits\\G       -- row-lock waits: who blocks whom
SHOW ENGINE INNODB STATUS\\G                 -- LATEST DETECTED DEADLOCK, TRANSACTIONS
SHOW PROCESSLIST;  -- "Waiting for table metadata lock" = the ALTER pile-up, MySQL edition
SELECT * FROM sys.schema_unused_indexes;</pre>
<p>ברירת מחדל אחת ראויה לתשומת לב. המתנה ל-row lock נופלת אחרי <code>innodb_lock_wait_timeout</code> = <strong>50 שניות</strong>. המתנה ל-metadata lock משתמשת ב-<code>lock_wait_timeout</code>, וברירת המחדל שלו היא <strong>31,536,000 שניות (שנה!)</strong>. לכן ב-sessions של migrations קבע אותו לכמה שניות. בשביל plans, <code>EXPLAIN ANALYZE</code> קיים מאז 8.0.18, ו-<code>EXPLAIN FORMAT=TREE</code> נותן פלט שדומה ל-Postgres.</p>
<p>ועכשיו כל השיעור כ-<strong>playbook אחד</strong>, לפעם הבאה שמישהו כותב "ה-DB איטי":</p>
<ol><li><strong>זה כולם או query אחד?</strong> CPU גבוה ב-DB ← queries יקרים. CPU נמוך ו-connections בתקרה ← locks או pool שהתמלא. IOPS בתקרה ← הדיסק (הסתכל ב-Performance Insights / wait events).</li>
<li><strong>קודם locks</strong>, כי אותם הכי מהיר לתקן. הרץ את ה-query של החוסמים, ובטל את ה-DDL או הרוג את ה-root שתקוע idle in transaction. אל תעשה restart ל-DB: זה הורג הכול וחוזר עם cache קר.</li>
<li><strong>Top queries.</strong> מיין את <code>pg_stat_statements</code> לפי זמן כולל והשווה ל-snapshot של baseline. רשומה חדשה בראש ← deploy אחרון, אז עשה rollback. אותו query עם ממוצע גבוה יותר ← plan flip, או יותר data.</li>
<li><strong>ה-plan.</strong> הרץ <code>EXPLAIN (ANALYZE, BUFFERS)</code> על replica או בתוך transaction שתעשה לה rollback, ומצא את ההערכה הראשונה שמפספסת פי 10.</li>
<li><strong>תקן את הסיבה</strong>: <code>ANALYZE</code> או extended statistics, index שנבנה <code>CONCURRENTLY</code>, שכתוב, או תיקון N+1 בקוד.</li>
<li><strong>מנע את הפעם הבאה</strong>: timeouts לכל role, auto_explain דולק, migration linter (squawk, strong_migrations) שדוחה DDL בלי <code>lock_timeout</code>, ו-alert על <code>max(now() - xact_start)</code>.</li></ol>
<p>אז כשיגיע ה-"DB איטי" הבא, יש לך שאלה ראשונה לשאול במקום לעשות restart: ה-CPU גבוה או נמוך?</p>
<p>זכור: הזמן הכולל מוצא את ה-query, הפער בין ההערכה למציאות מסביר אותו, ו-database שקט עם connections מלאים אומר locks. כדי להריץ שינויי schema שלא יוצרים תור כזה, המשך ל-<a href="#/lesson/db-migrations-zero-downtime">migrations בלי downtime</a>. כדי לבחור את ה-index הנכון ל-query שמצאת, עבור ל-<a href="#/lesson/db-index-kinds">כל סוגי ה-indexes</a>.</p>`
      }
    }
  ],
  diagram: `"The DB is slow"
   |
   +-- CPU low, conns maxed, one table frozen?  --> LOCKS
   |      pg_stat_activity + pg_blocking_pids
   |      [idle in tx 47min] <- [ALTER waits ACCESS EXCLUSIVE] <- [380 queries queued]
   |      cancel ALTER / terminate root -> lock_timeout + retry, idle_in_tx timeout
   |
   +-- CPU high / IO high?                      --> QUERIES
          pg_stat_statements ORDER BY total_exec_time
          EXPLAIN (ANALYZE, BUFFERS): est rows=3 vs actual rows=48210 -> stats!
          ANALYZE / CREATE STATISTICS / index CONCURRENTLY / fix N+1`,
  handsOn: [
    { cmd: "psql -c \"SELECT pid, pg_blocking_pids(pid) AS blocked_by, state, wait_event_type, now()-xact_start AS age, left(query,50) FROM pg_stat_activity WHERE state <> 'idle' ORDER BY xact_start NULLS LAST;\"", what: { en: "See every non-idle session, oldest transaction first, with who blocks it.", he: "רואים כל session שאינו idle, ה-transaction הכי ישנה ראשונה, ומי חוסם אותו." } },
    { cmd: "psql -c \"SELECT calls, round(total_exec_time) AS total_ms, round(mean_exec_time::numeric,2) AS mean_ms, left(query,60) FROM pg_stat_statements ORDER BY total_exec_time DESC LIMIT 10;\"", what: { en: "Top 10 query shapes by total DB time.", he: "10 צורות ה-query המובילות לפי זמן DB כולל." } },
    { cmd: "psql -c \"BEGIN; EXPLAIN (ANALYZE, BUFFERS) UPDATE orders SET status='x' WHERE id=1; ROLLBACK;\"", what: { en: "Get a real plan for a write without keeping its effect.", he: "מקבלים plan אמיתי לכתיבה בלי להשאיר את התוצאה שלה." } },
    { cmd: "psql -c \"SET lock_timeout='3s'; ALTER TABLE orders ADD COLUMN note text;\"", what: { en: "The safe-DDL habit: fail in 3 s instead of freezing the table.", he: "ההרגל של DDL בטוח: נכשל תוך 3 שניות במקום להקפיא את הטבלה." } },
    { cmd: "mysql -e \"SELECT * FROM sys.innodb_lock_waits\\G; SHOW ENGINE INNODB STATUS\\G\" | less", what: { en: "MySQL: current row-lock waits and the last detected deadlock.", he: "MySQL: המתנות ל-row locks כרגע וה-deadlock האחרון שזוהה." } }
  ],
  mnemonic: {
    en: "\"Total, not mean. Actual, not estimate. Blocker, not victim.\"",
    he: "\"כולל, לא ממוצע. מציאות, לא הערכה. החוסם, לא הקורבן.\""
  },
  pitfalls: [
    { en: "Killing the hundreds of waiting queries instead of the one blocker — they just reconnect and queue again behind the same ALTER.", he: "להרוג את מאות ה-queries שמחכים במקום את החוסם האחד — הם פשוט מתחברים שוב ונעמדים שוב בתור מאחורי אותו ALTER." },
    { en: "Running EXPLAIN ANALYZE on a heavy DELETE in production 'just to see the plan' — it actually deletes. Use plain EXPLAIN, or BEGIN ... ROLLBACK.", he: "להריץ EXPLAIN ANALYZE על DELETE כבד בפרודקשן \"רק כדי לראות את ה-plan\" — הוא באמת מוחק. השתמש ב-EXPLAIN רגיל, או ב-BEGIN ... ROLLBACK." },
    { en: "Sorting pg_stat_statements by mean time: you optimize a nightly 30 s report while a 2 ms query called 20M times a day eats 10x more DB time.", he: "למיין את pg_stat_statements לפי זמן ממוצע: אתה מייעל דוח לילי של 30 שניות בזמן ש-query של 2 ms שנקרא 20 מיליון פעם ביום אוכל פי 10 יותר זמן DB." },
    { en: "Forgetting ANALYZE after pg_restore, a bulk load or a major upgrade: the planner runs blind and picks nested loops over millions of rows.", he: "לשכוח ANALYZE אחרי pg_restore, bulk load או major upgrade: ה-planner עובד עיוור ובוחר nested loops על מיליוני שורות." }
  ],
  interview: [
    {
      q: { en: "All API endpoints touching the orders table time out, DB CPU is 15%. Walk me through the first five minutes.", he: "כל ה-endpoints שנוגעים בטבלת orders נופלים על timeout, ה-CPU של ה-DB ב-15%. תעביר אותי דרך חמש הדקות הראשונות." },
      a: {
        en: "Low CPU plus timeouts on one table smells like a lock queue, not load. Query pg_stat_activity with pg_blocking_pids to build the blocking tree. Typically an ALTER TABLE waiting for ACCESS EXCLUSIVE behind a long or idle-in-transaction session, with everything else queued behind the ALTER. Cancel the ALTER (instant relief), terminate the root if it's stuck, then rerun the migration with lock_timeout and retries, and set idle_in_transaction_session_timeout so it can't recur.",
        he: "CPU נמוך ו-timeouts על טבלה אחת מריח כמו תור locks, לא עומס. מריצים query על pg_stat_activity עם pg_blocking_pids ובונים את עץ החסימות. בדרך כלל זה ALTER TABLE שמחכה ל-ACCESS EXCLUSIVE מאחורי session ארוך או idle in transaction, וכל השאר בתור מאחורי ה-ALTER. מבטלים את ה-ALTER (הקלה מיידית), הורגים את ה-root אם הוא תקוע, ואז מריצים את ה-migration שוב עם lock_timeout ו-retries, ומגדירים idle_in_transaction_session_timeout כדי שזה לא יחזור."
      }
    },
    {
      q: { en: "An EXPLAIN ANALYZE shows a Nested Loop with estimated rows=5 and actual rows=200000. What happened and how do you fix it?", he: "EXPLAIN ANALYZE מראה Nested Loop עם הערכה של rows=5 ובפועל rows=200000. מה קרה ואיך מתקנים?" },
      a: {
        en: "The planner underestimated the outer side, so it chose a nested loop that's ideal for 5 rows and disastrous for 200k. Causes: stale stats (run ANALYZE, lower the analyze scale factor), skewed values needing a higher statistics target, or correlated predicates (CREATE STATISTICS with dependencies/mcv). Verify by re-running EXPLAIN after the fix; the plan should switch to a hash join.",
        he: "ה-planner העריך בחסר את הצד החיצוני, אז בחר nested loop שאידיאלי ל-5 שורות והרסני ל-200 אלף. סיבות: סטטיסטיקות ישנות (ANALYZE, להוריד את ה-analyze scale factor), ערכים מוטים שצריכים statistics target גבוה יותר, או תנאים מתואמים (CREATE STATISTICS עם dependencies/mcv). מאמתים בהרצה חוזרת של EXPLAIN אחרי התיקון; ה-plan אמור לעבור ל-hash join."
      }
    }
  ],
  quiz: [
    {
      q: { en: "An ALTER TABLE ADD COLUMN (metadata-only, 1 ms) caused a 10-minute outage. The most likely mechanism?", he: "ALTER TABLE ADD COLUMN (metadata בלבד, 1 ms) גרם ל-outage של 10 דקות. מה המנגנון הסביר?" },
      options: [
        { en: "It rewrote the whole table", he: "הוא כתב מחדש את כל הטבלה" },
        { en: "It waited for ACCESS EXCLUSIVE behind a long transaction, and all new queries queued behind it", he: "הוא חיכה ל-ACCESS EXCLUSIVE מאחורי transaction ארוכה, וכל ה-queries החדשים נעמדו בתור מאחוריו" },
        { en: "It filled the WAL disk", he: "הוא מילא את דיסק ה-WAL" },
        { en: "Autovacuum blocked it", he: "Autovacuum חסם אותו" }
      ],
      answer: 1,
      explain: { en: "Postgres lock queues are FIFO for conflicting requests: the waiting ALTER blocks every later SELECT/UPDATE on the table. lock_timeout makes it give up fast.", he: "תורי ה-locks ב-Postgres הם FIFO לבקשות מתנגשות: ה-ALTER שמחכה חוסם כל SELECT/UPDATE מאוחר יותר על הטבלה. lock_timeout גורם לו לוותר מהר." }
    },
    {
      q: { en: "In pg_stat_statements, which query should you usually optimize first?", he: "ב-pg_stat_statements, איזה query בדרך כלל כדאי לייעל ראשון?" },
      options: [
        { en: "The one with the highest mean_exec_time", he: "זה עם ה-mean_exec_time הכי גבוה" },
        { en: "The one with the highest total_exec_time", he: "זה עם ה-total_exec_time הכי גבוה" },
        { en: "The one with the most rows", he: "זה עם הכי הרבה rows" },
        { en: "The most recent one", he: "האחרון שרץ" }
      ],
      answer: 1,
      explain: { en: "Total time = calls × mean: it's the share of DB capacity the query consumes. A cheap query called millions of times often dominates.", he: "זמן כולל = calls × mean: זה החלק מקיבולת ה-DB שה-query צורך. query זול שנקרא מיליוני פעמים בדרך כלל שולט." }
    },
    {
      q: { en: "Which session state is a common hidden root blocker?", he: "איזה state של session הוא חוסם שורש נסתר נפוץ?" },
      options: [
        { en: "idle", he: "idle" },
        { en: "active", he: "active" },
        { en: "idle in transaction", he: "idle in transaction" },
        { en: "disabled", he: "disabled" }
      ],
      answer: 2,
      explain: { en: "An open transaction keeps every lock it took (and holds back vacuum) while doing nothing. idle_in_transaction_session_timeout kills such sessions automatically.", he: "transaction פתוחה מחזיקה כל lock שהיא לקחה (ומעכבת את ה-vacuum) בלי לעשות כלום. idle_in_transaction_session_timeout הורג sessions כאלה אוטומטית." }
    },
    {
      q: { en: "In MySQL, why does an online-schema migration sometimes hang for a very long time without erroring?", he: "ב-MySQL, למה migration של schema לפעמים נתקע לזמן ארוך מאוד בלי שגיאה?" },
      options: [
        { en: "innodb_lock_wait_timeout is infinite", he: "innodb_lock_wait_timeout אינסופי" },
        { en: "Metadata-lock waits use lock_wait_timeout, which defaults to one year", he: "המתנה ל-metadata lock משתמשת ב-lock_wait_timeout, שברירת המחדל שלו היא שנה" },
        { en: "The slow log is full", he: "ה-slow log מלא" },
        { en: "performance_schema is disabled", he: "performance_schema כבוי" }
      ],
      answer: 1,
      explain: { en: "lock_wait_timeout (MDL) defaults to 31,536,000 seconds. Set it to a few seconds in migration sessions; innodb_lock_wait_timeout (50 s) only covers row locks.", he: "lock_wait_timeout (MDL) ברירת המחדל שלו 31,536,000 שניות. קובעים אותו לכמה שניות ב-sessions של migrations; innodb_lock_wait_timeout (50 שניות) מכסה רק row locks." }
    }
  ],
  related: ["db-indexes", "db-index-kinds", "db-transactions", "db-operations", "staff-postgres-at-scale", "staff-zero-downtime-migrations"]
});

// ---------------------------------------------------------------------------
// 3. Table partitioning
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-partitioning",
  track: "data",
  order: 32,
  icon: "🗃️",
  level: 3,
  minutes: 16,
  title: { en: "Table Partitioning (vs Sharding)", he: "Partitioning של טבלאות (מול sharding)" },
  tldr: {
    en: "Partitioning splits one big table into many smaller tables on the same server so queries prune irrelevant partitions and retention becomes DROP instead of DELETE; it doesn't add capacity like sharding does, and the partition key must appear in your queries and in every unique constraint.",
    he: "Partitioning מפצל טבלה אחת גדולה להרבה טבלאות קטנות על אותו שרת, כך ש-queries עושים pruning ל-partitions לא רלוונטיים ו-retention הופך ל-DROP במקום DELETE; זה לא מוסיף קיבולת כמו sharding, וה-partition key חייב להופיע ב-queries שלך ובכל unique constraint."
  },
  intro: {
    en: `<p>The rule is simple: keep events for 90 days. So a job runs every night and deletes the old ones. In the first year it took two minutes. Now it runs for six hours, the replicas fall behind until morning, and the strangest part is that the table on disk doesn't get any smaller.</p>
<p>Deleting row by row is the expensive way to forget. If the table were built from separate pieces, one per day, forgetting a day would mean throwing away one piece. That's partitioning. We'll build such a table, see which queries benefit and which get slower, and move a live 2 TB table to the new structure. First, one confusion to clear up.</p>`,
    he: `<p>הכלל פשוט: שומרים events במשך 90 יום. אז בכל לילה רץ job שמוחק את הישנים. בשנה הראשונה זה לקח שתי דקות. עכשיו הוא רץ שש שעות, ה-replicas מפגרים עד הבוקר, והכי מוזר, הטבלה בדיסק בכלל לא קטנה.</p>
<p>למחוק שורה-שורה זו הדרך היקרה לשכוח. אילו הטבלה הייתה בנויה מחלקים נפרדים, אחד לכל יום, לשכוח יום היה אומר לזרוק חלק אחד. זה partitioning. נבנה טבלה כזאת, נראה אילו queries מרוויחים ואילו נהיים איטיים יותר, ונעביר טבלה חיה של 2 TB למבנה החדש. אבל קודם צריך לנקות בלבול אחד.</p>`
  },
  analogy: {
    en: "An accounting firm keeps one giant binder of all invoices since 2015. Splitting it into one binder per month — on the same shelf — makes 'show March 2026' fast and lets you shred 2015 by throwing out whole binders. But it's still one shelf in one office: if the office is too small, you need a second office (sharding). And a question like 'all invoices for client X' still means opening every binder, unless client is how you split.",
    he: "משרד רואי חשבון מחזיק קלסר ענק אחד של כל החשבוניות מאז 2015. לפצל אותו לקלסר לכל חודש — על אותו מדף — הופך את \"תראה לי את מרץ 2026\" למהיר ונותן לגרוס את 2015 ע״י זריקת קלסרים שלמים. אבל זה עדיין מדף אחד במשרד אחד: אם המשרד קטן מדי, צריך משרד שני (sharding). ושאלה כמו \"כל החשבוניות של לקוח X\" עדיין אומרת לפתוח כל קלסר — אלא אם פיצלת לפי לקוח."
  },
  sections: [
    {
      h: { en: "Partitioning isn't sharding", he: "partitioning הוא לא sharding" },
      body: {
        en: `<p>Both split a big table, and that's why people mix them up. The difference is where the pieces live. (Sharding has its own lesson: <a href="#/lesson/db-sharding"><code>db-sharding</code></a>.)</p>
<table><tr><th></th><th>Partitioning</th><th>Sharding</th></tr>
<tr><td>Where</td><td>One database server, one catalog</td><td>Many servers, each owns a subset</td></tr>
<tr><td>Adds CPU/RAM/IOPS?</td><td>No — same machine</td><td>Yes — that's the point</td></tr>
<tr><td>Transactions, FKs, JOINs</td><td>Normal, ACID across partitions</td><td>Cross-shard = distributed (2PC / sagas)</td></tr>
<tr><td>Routing</td><td>The planner, automatically</td><td>App, proxy (Vitess) or extension (Citus)</td></tr>
<tr><td>Main wins</td><td>Pruning, cheap retention, smaller indexes, per-partition maintenance</td><td>Write throughput, storage beyond one box</td></tr></table>
<p>The second row is the one to remember. Partitioning solves <strong>manageability</strong> problems: a 4 TB table whose vacuum takes 30 hours, whose indexes don't fit in RAM, and whose daily retention <code>DELETE</code> creates 200M dead tuples. It doesn't make a CPU-bound primary faster. The two also work together. Citus shards a table across workers, and each shard can itself be partitioned by time.</p>
<blockquote>💡 Real world: The usual trigger isn't query speed — it's retention and vacuum. "We must keep 90 days of events and the nightly DELETE runs for 6 hours and bloats the table" is the textbook case for monthly or daily partitions.</blockquote>
<p>That's exactly our table. Let's build it properly.</p>`,
        he: `<p>שניהם מפצלים טבלה גדולה, ולכן מתבלבלים ביניהם. ההבדל הוא איפה החלקים יושבים. (ל-sharding יש שיעור משלו: <a href="#/lesson/db-sharding"><code>db-sharding</code></a>.)</p>
<table><tr><th></th><th>Partitioning</th><th>Sharding</th></tr>
<tr><td>איפה</td><td>שרת DB אחד, catalog אחד</td><td>הרבה שרתים, כל אחד מחזיק חלק</td></tr>
<tr><td>מוסיף CPU/RAM/IOPS?</td><td>לא — אותה מכונה</td><td>כן — זה כל העניין</td></tr>
<tr><td>Transactions, FKs, JOINs</td><td>רגיל, ACID בין partitions</td><td>בין shards = מבוזר (2PC / sagas)</td></tr>
<tr><td>ניתוב</td><td>ה-planner, אוטומטית</td><td>האפליקציה, proxy (Vitess) או extension (Citus)</td></tr>
<tr><td>הרווח העיקרי</td><td>Pruning, retention זול, indexes קטנים, תחזוקה לכל partition</td><td>throughput של כתיבה, storage מעבר לקופסה אחת</td></tr></table>
<p>השורה השנייה היא זו שכדאי לזכור. partitioning פותר בעיות <strong>ניהול</strong>: טבלה של 4 TB שה-vacuum שלה לוקח 30 שעות, שה-indexes שלה לא נכנסים ל-RAM, ושה-<code>DELETE</code> היומי של ה-retention שלה יוצר 200 מיליון dead tuples. הוא לא הופך primary שחסום על CPU למהיר יותר. השניים גם משתלבים. Citus עושה sharding לטבלה על פני workers, וכל shard יכול בעצמו להיות מחולק ל-partitions לפי זמן.</p>
<blockquote>💡 מהשטח: הטריגר הרגיל הוא לא מהירות queries — זה retention ו-vacuum. "אנחנו חייבים לשמור 90 יום של events וה-DELETE הלילי רץ 6 שעות ומנפח את הטבלה" זה מקרה ספר הלימוד ל-partitions חודשיים או יומיים.</blockquote>
<p>זו בדיוק הטבלה שלנו. בוא נבנה אותה כמו שצריך.</p>`
      }
    },
    {
      h: { en: "Three ways to cut: range, list and hash", he: "שלוש דרכים לחתוך: range, list ו-hash" },
      body: {
        en: `<p>Declarative partitioning exists since Postgres 10. (Hash partitioning, default partitions and PKs on partitioned tables came in 11.) The parent table holds no data, and each partition is a real table. The first example is our events table. Notice its primary key:</p>
<pre>-- RANGE: time series, the 90% case
CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id  int         NOT NULL,
  created_at timestamptz NOT NULL,
  payload    jsonb,
  PRIMARY KEY (id, created_at)              -- must include the partition key!
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_11 PARTITION OF events
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');   -- lower inclusive, upper exclusive
CREATE TABLE events_default PARTITION OF events DEFAULT; -- catches strays (keep it empty!)

CREATE INDEX ON events (tenant_id, created_at);  -- creates a matching index on every partition

-- LIST: discrete values (region, tier)
CREATE TABLE accounts (...) PARTITION BY LIST (region);
CREATE TABLE accounts_eu PARTITION OF accounts FOR VALUES IN ('eu-west','eu-central');

-- HASH: spread evenly when there's no natural range (PG 11+)
CREATE TABLE sessions (...) PARTITION BY HASH (user_id);
CREATE TABLE sessions_p0 PARTITION OF sessions FOR VALUES WITH (MODULUS 16, REMAINDER 0);
-- ... p1..p15</pre>
<p><strong>Range</strong> fits anything that grows with time, and that's the common case. <strong>List</strong> fits a small set of known values. <strong>Hash</strong> spreads rows evenly when there's no natural range. It's good for spreading I/O and vacuum work, not for pruning by range, and changing the modulus later means rewriting everything. It's the closest thing to hash sharding on a single node.</p>
<p>You can also partition a partition (by month, and then by a hash of the tenant), but every level multiplies the number of partitions.</p>
<p>What happens to a row that has no matching partition? The insert fails with <code>ERROR: no partition of relation "events" found for row</code>. So future partitions must be created in advance. A <code>DEFAULT</code> partition prevents the error, but it has a trap. When you later create a partition for some range, Postgres must scan the default one to make sure that no row belongs to the new range, and it does so under a lock.</p>
<p>The table is cut into pieces. Which queries will notice?</p>`,
        he: `<p>declarative partitioning קיים מאז Postgres 10. (hash partitioning, default partitions ו-PK על טבלאות מחולקות הגיעו ב-11.) טבלת ה-parent לא מחזיקה data, וכל partition הוא טבלה אמיתית. הדוגמה הראשונה היא טבלת ה-events שלנו. שים לב ל-primary key שלה:</p>
<pre>-- RANGE: time series, the 90% case
CREATE TABLE events (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id  int         NOT NULL,
  created_at timestamptz NOT NULL,
  payload    jsonb,
  PRIMARY KEY (id, created_at)              -- must include the partition key!
) PARTITION BY RANGE (created_at);

CREATE TABLE events_2026_11 PARTITION OF events
  FOR VALUES FROM ('2026-11-01') TO ('2026-12-01');   -- lower inclusive, upper exclusive
CREATE TABLE events_default PARTITION OF events DEFAULT; -- catches strays (keep it empty!)

CREATE INDEX ON events (tenant_id, created_at);  -- creates a matching index on every partition

-- LIST: discrete values (region, tier)
CREATE TABLE accounts (...) PARTITION BY LIST (region);
CREATE TABLE accounts_eu PARTITION OF accounts FOR VALUES IN ('eu-west','eu-central');

-- HASH: spread evenly when there's no natural range (PG 11+)
CREATE TABLE sessions (...) PARTITION BY HASH (user_id);
CREATE TABLE sessions_p0 PARTITION OF sessions FOR VALUES WITH (MODULUS 16, REMAINDER 0);
-- ... p1..p15</pre>
<p><strong>Range</strong> מתאים לכל מה שגדל עם הזמן, וזה המקרה הנפוץ. <strong>List</strong> מתאים לקבוצה קטנה של ערכים ידועים. <strong>Hash</strong> מפזר שורות באופן אחיד כשאין טווח טבעי. הוא טוב לפיזור I/O ועבודת vacuum, לא ל-pruning לפי טווח, ולשנות את ה-modulus אחר כך אומר לכתוב הכול מחדש. על node אחד זה הדבר הכי קרוב ל-hash sharding.</p>
<p>אפשר גם לחלק partition ל-partitions (לפי חודש, ואז לפי hash של ה-tenant), אבל כל רמה מכפילה את מספר ה-partitions.</p>
<p>מה קורה לשורה שאין לה partition מתאים? ה-insert נכשל עם <code>ERROR: no partition of relation "events" found for row</code>. לכן חייבים ליצור partitions עתידיים מראש. partition מסוג <code>DEFAULT</code> מונע את השגיאה, אבל יש בו מלכודת. כשתיצור אחר כך partition לטווח כלשהו, Postgres חייב לסרוק את ה-default כדי לוודא שאין בו שורות ששייכות לטווח החדש, והוא עושה את זה תחת lock.</p>
<p>הטבלה חתוכה לחלקים. אילו queries ירגישו בזה?</p>`
      }
    },
    {
      h: { en: "Fast queries, slow queries, and a problem with uniqueness", he: "queries מהירים, queries איטיים, ובעיה עם uniqueness" },
      body: {
        en: `<p>The gain for reads is <strong>partition pruning</strong>: Postgres skips the partitions that can't match. It does so at plan time for constants, and at execution time (PG 11+) for parameters and stable functions such as <code>now()</code>. In the plan it looks like this:</p>
<pre>EXPLAIN SELECT count(*) FROM events WHERE created_at &gt;= now() - interval '1 day';
 Aggregate
   -&gt;  Append
         Subplans Removed: 34                       &lt;-- runtime pruning worked
         -&gt;  Index Only Scan using events_2026_11_created_at_idx on events_2026_11</pre>
<p>"Subplans Removed: 34" means that 34 partitions weren't touched. If you don't see pruning in the plan of a hot query, look for one of these reasons:</p>
<ul><li>The query doesn't filter on the partition key. <code>WHERE tenant_id = 7</code> on a table partitioned by time goes through all 36 partitions: 36 index lookups, and 36x the planning work.</li>
<li>The key is wrapped in an expression: <code>WHERE date_trunc('day', created_at) = '2026-11-14'</code> or <code>WHERE created_at::date = ...</code>. Rewrite it as a range: <code>created_at &gt;= '2026-11-14' AND created_at &lt; '2026-11-15'</code>.</li>
<li><code>enable_partition_pruning</code> is off, or a type mismatch puts a cast on the column (timestamptz compared with a text parameter).</li>
<li>The filter comes from a join (<code>JOIN dates d ON e.created_at = d.day WHERE d.flag</code>). Runtime pruning works for the parameters of a nested loop, not for hash joins.</li></ul>
<p><strong>Partition-wise joins and aggregates</strong> are a bonus for analytics. If two tables are partitioned identically (same key, same bounds) and joined on that key, Postgres can join them piece by piece instead of building one giant hash table. Both <code>enable_partitionwise_join</code> and <code>enable_partitionwise_aggregate</code> are <strong>off by default</strong>, because they increase planning time. Turn them on per session.</p>
<p>And there's a real cost: <strong>uniqueness</strong>. Postgres has no global indexes. Each partition enforces a <code>PRIMARY KEY</code> or <code>UNIQUE</code> constraint only for itself, so the constraint must include all the columns of the partition key. If <code>users</code> is partitioned by <code>created_at</code>, "email is unique across all users" can't be enforced.</p>
<p>You have three ways out. Partition by the unique key instead. Keep a small non-partitioned lookup table (<code>user_emails(email PRIMARY KEY, user_id)</code>). Or rely on ids that are globally unique when generated (identity/UUIDv7), and accept <code>(id, created_at)</code> as the PK. Foreign keys that <em>reference</em> a partitioned table are supported since PG 12, but they need that composite key too.</p>
<blockquote>⚠️ Production tip: Count the cost of unpruned queries. A query that touches 1,000 partitions has to plan and lock all 1,000 (each partition and each of its indexes needs a lock), which overflows the per-backend fast-path lock slots and causes <code>LWLock:LockManager</code> contention at high QPS. Keep partitions in the hundreds, not tens of thousands, and make every hot query filter on the key.</blockquote>
<p>The reads are clear. Now for the reason we came: forgetting old data.</p>`,
        he: `<p>הרווח לקריאות הוא <strong>partition pruning</strong>: Postgres מדלג על partitions שלא יכולים להתאים. הוא עושה את זה בזמן ה-planning לקבועים, ובזמן הריצה (PG 11+) לפרמטרים ולפונקציות stable כמו <code>now()</code>. ב-plan זה נראה כך:</p>
<pre>EXPLAIN SELECT count(*) FROM events WHERE created_at &gt;= now() - interval '1 day';
 Aggregate
   -&gt;  Append
         Subplans Removed: 34                       &lt;-- runtime pruning worked
         -&gt;  Index Only Scan using events_2026_11_created_at_idx on events_2026_11</pre>
<p>"Subplans Removed: 34" אומר שב-34 partitions לא נגעו. אם אתה לא רואה pruning ב-plan של query חם, חפש אחת מהסיבות האלה:</p>
<ul><li>ה-query לא מסנן לפי ה-partition key. <code>WHERE tenant_id = 7</code> על טבלה שמחולקת לפי זמן עובר על כל 36 ה-partitions, כלומר עושה 36 חיפושים ב-index ופי 36 עבודת planning.</li>
<li>ה-key עטוף בביטוי: <code>WHERE date_trunc('day', created_at) = '2026-11-14'</code> או <code>WHERE created_at::date = ...</code>. כתוב אותו מחדש כטווח: <code>created_at &gt;= '2026-11-14' AND created_at &lt; '2026-11-15'</code>.</li>
<li><code>enable_partition_pruning</code> כבוי, או שאי-התאמה של טיפוסים מכניסה cast על העמודה (timestamptz מול פרמטר טקסט).</li>
<li>הסינון מגיע מ-join (<code>JOIN dates d ON e.created_at = d.day WHERE d.flag</code>). runtime pruning עובד לפרמטרים של nested loop, לא ל-hash joins.</li></ul>
<p><strong>Partition-wise joins ו-aggregates</strong> הם בונוס ל-analytics. אם שתי טבלאות מחולקות באופן זהה (אותו key, אותם גבולות) ומחוברות לפי ה-key הזה, Postgres יכול לחבר אותן חלק מול חלק במקום לבנות hash table ענק אחד. גם <code>enable_partitionwise_join</code> וגם <code>enable_partitionwise_aggregate</code> <strong>כבויים כברירת מחדל</strong>, כי הם מגדילים את זמן ה-planning. מדליקים אותם לכל session בנפרד.</p>
<p>ויש גם מחיר אמיתי: <strong>uniqueness</strong>. ב-Postgres אין global indexes. כל partition אוכף <code>PRIMARY KEY</code> או <code>UNIQUE</code> רק אצלו, ולכן ה-constraint חייב לכלול את כל העמודות של ה-partition key. אם <code>users</code> מחולקת לפי <code>created_at</code>, אי אפשר לאכוף "email ייחודי בין כל המשתמשים".</p>
<p>יש שלוש דרכים לצאת מזה. לחלק לפי ה-key הייחודי. להחזיק טבלת lookup קטנה ולא מחולקת (<code>user_emails(email PRIMARY KEY, user_id)</code>). או לסמוך על ids שנוצרים ייחודיים גלובלית (identity/UUIDv7), ולקבל את <code>(id, created_at)</code> כ-PK. foreign keys ש<em>מצביעים</em> לטבלה מחולקת נתמכים מאז PG 12, אבל גם הם צריכים את ה-key המורכב הזה.</p>
<blockquote>⚠️ טיפ לפרודקשן: תחשב את המחיר של queries בלי pruning. query שנוגע ב-1,000 partitions צריך לתכנן ולנעול את כל ה-1,000 (כל partition וכל index שלו צריכים lock), וזה גולש מעבר ל-slots של fast-path locks לכל backend וגורם לתחרות על <code>LWLock:LockManager</code> ב-QPS גבוה. תחזיק partitions במאות, לא בעשרות אלפים, ותדאג שכל query חם יסנן לפי ה-key.</blockquote>
<p>הקריאות ברורות. עכשיו לסיבה שבגללה באנו: לשכוח data ישן.</p>`
      }
    },
    {
      h: { en: "From six hours to milliseconds: retention by DROP", he: "משש שעות למילישניות: retention עם DROP" },
      body: {
        en: `<p>Deleting 30 days from a 3B-row table (~250M rows) writes 250M dead tuples and tens of GB of WAL, so the replicas lag. Then vacuum cleans the bloat for hours, and the table still doesn't shrink on disk. That's our nightly job. Dropping a partition only changes the catalog. It takes milliseconds, writes no WAL for the data, and returns the disk space immediately:</p>
<pre>ALTER TABLE events DETACH PARTITION events_2026_08 CONCURRENTLY;  -- PG 14+, no long lock on parent
DROP TABLE events_2026_08;            -- or: pg_dump it to S3 first, then drop</pre>
<p>There's one catch. <code>DETACH ... CONCURRENTLY</code> isn't allowed while the table has a <code>DEFAULT</code> partition, like the one in our first example. In that case use a plain <code>DETACH</code> with a short <code>lock_timeout</code>, or do without the default.</p>
<p>Nobody should create tomorrow's partition by hand. <strong>pg_partman</strong> creates future partitions and drops old ones (this is the v5 syntax):</p>
<pre>CREATE EXTENSION pg_partman SCHEMA partman;
SELECT partman.create_parent(
  p_parent_table =&gt; 'public.events',
  p_control      =&gt; 'created_at',
  p_interval     =&gt; '1 day',
  p_premake      =&gt; 7);              -- always keep 7 future partitions ready
UPDATE partman.part_config
   SET retention = '90 days', retention_keep_table = false
 WHERE parent_table = 'public.events';
-- run maintenance hourly: pg_partman_bgw background worker, or pg_cron:
SELECT cron.schedule('@hourly', $$CALL partman.run_maintenance_proc()$$);</pre>
<p>From here on, seven days are always ready in advance, and anything older than 90 days disappears. Monitor it, though. If the maintenance silently stops, inserts start failing with "no partition found" on the day the premade partitions run out. Alert on "newest partition upper bound - now() &lt; 2 days".</p>
<p>Two choices remain, and both are hard to change later. <strong>The key</strong> must be (1) in the <code>WHERE</code> of your hot queries, (2) the axis on which data expires, and (3) immutable, because updating it moves the row to another partition (a delete + insert). <code>created_at</code> fits almost every table of events, logs or audit.</p>
<p><strong>The size</strong> should be roughly a few GB to ~50 GB per partition, with a total in the tens to low hundreds. For 1 TB/month choose daily partitions (~33 GB each), and for 20 GB/month choose monthly. With thousands of tiny daily partitions, planning takes longer than the scan you saved.</p>
<p>All this assumed a new table. Yours probably already exists, and it's full.</p>`,
        he: `<p>מחיקה של 30 יום מטבלה של 3 מיליארד שורות (בערך 250 מיליון שורות) כותבת 250 מיליון dead tuples ועשרות GB של WAL, ולכן ה-replicas מפגרים. אחר כך ה-vacuum מנקה את ה-bloat במשך שעות, והטבלה עדיין לא מתכווצת בדיסק. זה ה-job הלילי שלנו. מחיקה של partition משנה רק את ה-catalog. היא לוקחת מילישניות, לא כותבת WAL ל-data, ומחזירה את המקום בדיסק מיד:</p>
<pre>ALTER TABLE events DETACH PARTITION events_2026_08 CONCURRENTLY;  -- PG 14+, no long lock on parent
DROP TABLE events_2026_08;            -- or: pg_dump it to S3 first, then drop</pre>
<p>יש מלכוד אחד. <code>DETACH ... CONCURRENTLY</code> אסור כל עוד יש לטבלה partition מסוג <code>DEFAULT</code>, כמו בדוגמה הראשונה שלנו. במקרה כזה השתמש ב-<code>DETACH</code> רגיל עם <code>lock_timeout</code> קצר, או ותר על ה-default.</p>
<p>אף אחד לא אמור ליצור ביד את ה-partition של מחר. <strong>pg_partman</strong> יוצר partitions עתידיים ומוחק ישנים (זה התחביר של v5):</p>
<pre>CREATE EXTENSION pg_partman SCHEMA partman;
SELECT partman.create_parent(
  p_parent_table =&gt; 'public.events',
  p_control      =&gt; 'created_at',
  p_interval     =&gt; '1 day',
  p_premake      =&gt; 7);              -- always keep 7 future partitions ready
UPDATE partman.part_config
   SET retention = '90 days', retention_keep_table = false
 WHERE parent_table = 'public.events';
-- run maintenance hourly: pg_partman_bgw background worker, or pg_cron:
SELECT cron.schedule('@hourly', $$CALL partman.run_maintenance_proc()$$);</pre>
<p>מכאן והלאה, שבעה ימים תמיד מוכנים מראש, וכל מה שישן מ-90 יום נעלם. אבל נטר את זה. אם ה-maintenance מפסיק בשקט, inserts יתחילו להיכשל עם "no partition found" ביום שבו ה-partitions המוכנים נגמרים. הגדר alert על "הגבול העליון של ה-partition החדש ביותר פחות <code>now()</code> קטן מיומיים".</p>
<p>נשארו שתי בחירות, ואת שתיהן קשה לשנות אחר כך. <strong>ה-key</strong> חייב להיות (1) ב-<code>WHERE</code> של ה-queries החמים, (2) הציר שלפיו ה-data פג תוקף, ו-(3) קבוע, כי עדכון שלו מעביר את השורה ל-partition אחר (delete + insert). <code>created_at</code> מתאים כמעט לכל טבלה של events, לוגים או audit.</p>
<p><strong>הגודל</strong> צריך להיות בערך כמה GB עד 50 GB ל-partition, עם מספר כולל של עשרות עד מאות בודדות. ל-1 TB לחודש בחר partitions יומיים (בערך 33 GB כל אחד), ול-20 GB לחודש בחר חודשיים. עם אלפי partitions יומיים קטנטנים, ה-planning לוקח יותר זמן מהסריקה שחסכת.</p>
<p>כל זה הניח טבלה חדשה. שלך כנראה כבר קיימת, והיא מלאה.</p>`
      }
    },
    {
      h: { en: "Other databases, and moving a live 2 TB table", he: "databases אחרים, ולהעביר טבלה חיה של 2 TB" },
      body: {
        en: `<p>First, a short look around, because the word "partition" means slightly different things elsewhere.</p>
<p><strong>MySQL</strong> supports <code>RANGE</code>, <code>LIST</code>, <code>HASH</code> and <code>KEY</code>, up to 8,192 partitions. Its uniqueness rule is stricter: <em>every</em> unique key, including the PK, must include all the partitioning columns, and partitioned InnoDB tables can't have foreign keys at all. Retention is <code>ALTER TABLE logs DROP PARTITION p2026_08;</code>. <code>EXCHANGE PARTITION</code> swaps a partition with a plain table instantly, which is great for bulk loads and archiving.</p>
<p><strong>BigQuery</strong> partitions by a DATE/TIMESTAMP column, by ingestion time or by an integer range (up to 10,000 partitions per table), and <em>clusters</em> inside a partition by up to 4 columns. Since you pay per byte scanned, pruning saves money. Set <code>require_partition_filter = true</code>, and a query without a date filter fails instead of scanning 40 TB (~$250 at on-demand pricing).</p>
<p>In <strong>ClickHouse</strong>, <code>PARTITION BY toYYYYMM(ts)</code> is for managing data (drop, move to cold storage, TTL), and it's the <code>ORDER BY</code> sorting key that makes queries fast. Partitioning too finely, e.g. by user id, creates many small parts and ends in <code>Too many parts</code> errors. Monthly or daily is the norm.</p>
<p>Now to <strong>our existing 2 TB table</strong> in Postgres. You can't run <code>ALTER TABLE ... PARTITION BY</code> on it in place. The trick is to turn the whole old table into one big partition of a new one, and the slow part, checking that its rows fit the range, is done in advance without blocking anyone:</p>
<pre>-- 1. Prove the old data fits one range without a long lock
ALTER TABLE events ADD CONSTRAINT events_legacy_range
  CHECK (created_at &gt;= '2015-01-01' AND created_at &lt; '2026-12-01') NOT VALID;
ALTER TABLE events VALIDATE CONSTRAINT events_legacy_range;  -- scans, but allows reads+writes

-- 2. Swap in one short transaction (with lock_timeout + retry)
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE events RENAME TO events_legacy;
CREATE TABLE events (LIKE events_legacy INCLUDING DEFAULTS) PARTITION BY RANGE (created_at);
ALTER TABLE events ATTACH PARTITION events_legacy
  FOR VALUES FROM ('2015-01-01') TO ('2026-12-01');   -- skips the scan: CHECK already proves it
CREATE TABLE events_2026_12 PARTITION OF events FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
COMMIT;
-- 3. New rows land in new partitions; the legacy one ages out and is dropped
--    after the retention window (or is moved out in batches into proper partitions).</pre>
<p>Step 1 scans the table, but allows reads and writes. Step 2 takes a moment, because the constraint already proves that the old rows fit. From then on, new rows go to new partitions.</p>
<p>Watch the details. Create the indexes and the PK on the parent (the matching indexes of the legacy partition get attached), include <code>created_at</code> in the PK, and make sure that the sequence or identity keeps working. The alternatives are logical replication into a new partitioned table with a cutover, or copying in batches with triggers. They take longer, but don't leave you with one giant legacy partition.</p>
<p>After the retention window passes, that legacy partition is dropped too, and the nightly six-hour job is gone. In its place there's a <code>DROP</code> that nobody notices.</p>
<p>Remember: partition for retention and maintenance, filter every hot query by the key, and keep the count in the hundreds. If one machine really isn't enough, continue to <a href="#/lesson/db-sharding">sharding</a>. For the locks behind such a swap, go to <a href="#/lesson/db-migrations-zero-downtime">zero-downtime migrations</a>.</p>`,
        he: `<p>קודם מבט קצר מסביב, כי המילה "partition" אומרת במקומות אחרים דברים קצת שונים.</p>
<p><strong>MySQL</strong> תומך ב-<code>RANGE</code>, <code>LIST</code>, <code>HASH</code> ו-<code>KEY</code>, עד 8,192 partitions. חוק ה-uniqueness שלו קשוח יותר: <em>כל</em> unique key, כולל ה-PK, חייב לכלול את כל עמודות ה-partitioning, וטבלאות InnoDB מחולקות לא יכולות להחזיק foreign keys בכלל. ה-retention הוא <code>ALTER TABLE logs DROP PARTITION p2026_08;</code>. הפקודה <code>EXCHANGE PARTITION</code> מחליפה partition בטבלה רגילה באופן מיידי, וזה מצוין ל-bulk loads ולארכוב.</p>
<p><strong>BigQuery</strong> מחלק לפי עמודת DATE/TIMESTAMP, לפי זמן ingestion או לפי טווח של integer (עד 10,000 partitions לטבלה), ועושה <em>clustering</em> בתוך partition לפי עד 4 עמודות. משלמים לפי bytes שנסרקו, ולכן pruning חוסך כסף. הגדר <code>require_partition_filter = true</code>, ו-query בלי סינון תאריך ייכשל במקום לסרוק 40 TB (בערך $250 במחיר on-demand).</p>
<p>ב-<strong>ClickHouse</strong>, <code>PARTITION BY toYYYYMM(ts)</code> נועד לניהול ה-data (מחיקה, העברה ל-cold storage, TTL), ומי שהופך queries למהירים הוא ה-sorting key ב-<code>ORDER BY</code>. חלוקה דקה מדי, למשל לפי user id, יוצרת הרבה parts קטנים ונגמרת בשגיאות <code>Too many parts</code>. חודשי או יומי זה הנורמה.</p>
<p>ועכשיו ל<strong>טבלה הקיימת שלנו, 2 TB</strong> ב-Postgres. אי אפשר להריץ עליה <code>ALTER TABLE ... PARTITION BY</code> במקום. הטריק הוא להפוך את כל הטבלה הישנה ל-partition אחד גדול של טבלה חדשה. את החלק האיטי, הבדיקה שהשורות שלה נכנסות לטווח, עושים מראש ובלי לחסום אף אחד:</p>
<pre>-- 1. Prove the old data fits one range without a long lock
ALTER TABLE events ADD CONSTRAINT events_legacy_range
  CHECK (created_at &gt;= '2015-01-01' AND created_at &lt; '2026-12-01') NOT VALID;
ALTER TABLE events VALIDATE CONSTRAINT events_legacy_range;  -- scans, but allows reads+writes

-- 2. Swap in one short transaction (with lock_timeout + retry)
BEGIN;
SET LOCAL lock_timeout = '3s';
ALTER TABLE events RENAME TO events_legacy;
CREATE TABLE events (LIKE events_legacy INCLUDING DEFAULTS) PARTITION BY RANGE (created_at);
ALTER TABLE events ATTACH PARTITION events_legacy
  FOR VALUES FROM ('2015-01-01') TO ('2026-12-01');   -- skips the scan: CHECK already proves it
CREATE TABLE events_2026_12 PARTITION OF events FOR VALUES FROM ('2026-12-01') TO ('2027-01-01');
COMMIT;
-- 3. New rows land in new partitions; the legacy one ages out and is dropped
--    after the retention window (or is moved out in batches into proper partitions).</pre>
<p>צעד 1 סורק את הטבלה, אבל מאפשר קריאות וכתיבות. צעד 2 לוקח רגע, כי ה-constraint כבר מוכיח שהשורות הישנות נכנסות לטווח. מכאן והלאה שורות חדשות נכנסות ל-partitions חדשים.</p>
<p>שים לב לפרטים. צור את ה-indexes ואת ה-PK על ה-parent (ה-indexes התואמים של ה-partition הישן מצורפים אליהם), כלול את <code>created_at</code> ב-PK, וודא שה-sequence או ה-identity ממשיכים לעבוד. החלופות הן logical replication לטבלה מחולקת חדשה עם cutover, או העתקה ב-batches עם triggers. הן לוקחות יותר זמן, אבל לא משאירות לך partition ישן אחד ענק.</p>
<p>אחרי שחלון ה-retention עובר, מוחקים גם את ה-partition הישן, וה-job הלילי של שש השעות נעלם. במקומו יש <code>DROP</code> שאף אחד לא מרגיש.</p>
<p>זכור: מחלקים בשביל retention ותחזוקה, מסננים כל query חם לפי ה-key, ושומרים על מאות partitions ולא יותר. אם מכונה אחת באמת לא מספיקה, המשך ל-<a href="#/lesson/db-sharding">sharding</a>. על ה-locks שמאחורי החלפה כזאת, עבור ל-<a href="#/lesson/db-migrations-zero-downtime">migrations בלי downtime</a>.</p>`
      }
    }
  ],
  diagram: `                 events  (parent, PARTITION BY RANGE created_at, no data)
   +---------------+---------------+---------------+---------------+
   | events_2026_08| events_2026_09| events_2026_10| events_2026_11|  + premade 12, 01 ...
   |   DROP  <--   |               |               |   hot, in RAM |
   +---------------+---------------+---------------+---------------+
   WHERE created_at >= now()-'1 day'  -> Subplans Removed: 3 (pruned)
   WHERE tenant_id = 7                -> scans all partitions (no pruning)

 Partitioning: 1 server, N tables     Sharding: N servers (see db-sharding)
   [ PG primary: p1 p2 p3 p4 ]          [PG A: t1-t100] [PG B: t101-t200] ...`,
  handsOn: [
    { cmd: "psql -c \"SELECT inhrelid::regclass AS partition, pg_size_pretty(pg_total_relation_size(inhrelid)) AS size FROM pg_inherits WHERE inhparent = 'events'::regclass ORDER BY 1;\"", what: { en: "List all partitions of a table with their sizes.", he: "מציג את כל ה-partitions של טבלה עם הגדלים שלהם." } },
    { cmd: "psql -c \"EXPLAIN SELECT count(*) FROM events WHERE created_at >= now() - interval '1 day';\"", what: { en: "Confirm pruning: look for 'Subplans Removed' or only recent partitions in the plan.", he: "מוודאים pruning: מחפשים 'Subplans Removed' או רק partitions אחרונים ב-plan." } },
    { cmd: "psql -c \"EXPLAIN SELECT count(*) FROM events WHERE created_at::date = current_date;\"", what: { en: "See pruning fail when the key is wrapped in a cast — every partition appears.", he: "רואים את ה-pruning נכשל כשה-key עטוף ב-cast — כל ה-partitions מופיעים." } },
    { cmd: "psql -c \"SELECT parent_table, partition_interval, premake, retention FROM partman.part_config;\"", what: { en: "Check pg_partman's configuration for each managed table.", he: "בודקים את התצורה של pg_partman לכל טבלה מנוהלת." } }
  ],
  mnemonic: {
    en: "\"Partition to forget, shard to grow.\" Partitions make old data cheap to drop; shards make the system bigger.",
    he: "\"Partition כדי לשכוח, shard כדי לגדול.\" Partitions הופכים data ישן לזול למחיקה; shards הופכים את המערכת לגדולה יותר."
  },
  pitfalls: [
    { en: "Partitioning by time when most queries filter by tenant_id: nothing prunes, every query hits every partition, and things get slower than the unpartitioned table.", he: "לחלק לפי זמן כשרוב ה-queries מסננים לפי tenant_id: שום דבר לא נחתך, כל query פוגע בכל partition, והכול נהיה איטי יותר מהטבלה הלא מחולקת." },
    { en: "Forgetting to pre-create future partitions (or pg_partman maintenance silently stopping): at midnight on the 1st, every insert fails with 'no partition of relation found for row'.", he: "לשכוח ליצור מראש partitions עתידיים (או ש-maintenance של pg_partman מפסיק בשקט): בחצות ב-1 לחודש, כל insert נכשל עם 'no partition of relation found for row'." },
    { en: "Expecting a global UNIQUE (email, order_number) on a table partitioned by date — Postgres requires the partition key in every unique constraint.", he: "לצפות ל-UNIQUE גלובלי (email, order_number) בטבלה שמחולקת לפי תאריך — Postgres דורש את ה-partition key בכל unique constraint." },
    { en: "Creating thousands of tiny partitions: planning time and lock-manager overhead exceed what pruning saves.", he: "ליצור אלפי partitions זעירים: זמן ה-planning וה-overhead של ה-lock manager עולים על מה שה-pruning חוסך." }
  ],
  interview: [
    {
      q: { en: "When would you partition rather than shard, and vice versa?", he: "מתי תעשה partitioning ולא sharding, ולהפך?" },
      a: {
        en: "Partition when one server still has enough CPU/RAM/IOPS but the table is unmanageable: slow vacuum, expensive retention deletes, indexes too big, queries naturally filtered by time. Shard when a single primary can't handle the write rate or storage, or for tenant isolation across machines. Partitioning keeps ACID and JOINs for free; sharding costs cross-shard transactions and resharding complexity, so partition first and shard only when forced.",
        he: "Partitioning כשלשרת אחד עדיין יש מספיק CPU/RAM/IOPS אבל הטבלה בלתי ניתנת לניהול: vacuum איטי, מחיקות retention יקרות, indexes גדולים מדי, queries שמסננים באופן טבעי לפי זמן. Sharding כש-primary אחד לא עומד בקצב הכתיבה או ב-storage, או לבידוד tenants בין מכונות. Partitioning שומר ACID ו-JOINs בחינם; sharding עולה ב-transactions בין shards ובמורכבות של resharding, אז קודם partitioning, ו-sharding רק כשאין ברירה."
      }
    },
    {
      q: { en: "How do you convert a live 2 TB Postgres table to a partitioned one with minimal downtime?", he: "איך הופכים טבלת Postgres חיה של 2 TB לטבלה מחולקת עם downtime מינימלי?" },
      a: {
        en: "Add a NOT VALID CHECK constraint covering the existing date range and VALIDATE it online. Then in a short transaction with lock_timeout: rename the old table, create the partitioned parent, ATTACH the old table as one partition (the CHECK lets Postgres skip the validation scan), and create future partitions. New data flows into proper partitions; the legacy partition expires by retention or is split off in batches. Alternatively, logical replication into a new partitioned table and a quick cutover.",
        he: "מוסיפים CHECK constraint מסוג NOT VALID שמכסה את טווח התאריכים הקיים ועושים לו VALIDATE online. אחר כך ב-transaction קצרה עם lock_timeout: משנים את שם הטבלה הישנה, יוצרים parent מחולק, עושים ATTACH לטבלה הישנה כ-partition אחד (ה-CHECK נותן ל-Postgres לדלג על סריקת האימות), ויוצרים partitions עתידיים. data חדש זורם ל-partitions הנכונים; ה-partition הישן פג תוקף לפי retention או מפוצל ב-batches. חלופה: logical replication לטבלה מחולקת חדשה ו-cutover מהיר."
      }
    }
  ],
  quiz: [
    {
      q: { en: "Which query will NOT get partition pruning on a table partitioned by RANGE (created_at)?", he: "איזה query לא יקבל partition pruning בטבלה שמחולקת לפי RANGE (created_at)?" },
      options: [
        { en: "WHERE created_at >= '2026-11-01' AND created_at &lt; '2026-11-02'", he: "WHERE created_at >= '2026-11-01' AND created_at &lt; '2026-11-02'" },
        { en: "WHERE created_at >= now() - interval '1 hour'", he: "WHERE created_at >= now() - interval '1 hour'" },
        { en: "WHERE date_trunc('day', created_at) = '2026-11-01'", he: "WHERE date_trunc('day', created_at) = '2026-11-01'" },
        { en: "WHERE created_at = $1 (prepared statement)", he: "WHERE created_at = $1 (prepared statement)" }
      ],
      answer: 2,
      explain: { en: "Wrapping the partition key in a function hides it from the pruning logic. now() and parameters are pruned at execution time (PG 11+); rewrite the function as a range.", he: "עטיפה של ה-partition key בפונקציה מסתירה אותו מלוגיקת ה-pruning. now() ופרמטרים נחתכים בזמן ריצה (PG 11+); כותבים מחדש את הפונקציה כטווח." }
    },
    {
      q: { en: "Why is DROP of a partition better than DELETE for retention?", he: "למה DROP של partition עדיף על DELETE ל-retention?" },
      options: [
        { en: "DELETE is not transactional", he: "DELETE לא טרנזקציוני" },
        { en: "DROP is a catalog operation: no dead tuples, little WAL, disk freed immediately", he: "DROP היא פעולת catalog: בלי dead tuples, מעט WAL, הדיסק משתחרר מיד" },
        { en: "DELETE can't use indexes", he: "DELETE לא יכול להשתמש ב-indexes" },
        { en: "DROP also compresses the remaining partitions", he: "DROP גם דוחס את ה-partitions שנשארו" }
      ],
      answer: 1,
      explain: { en: "A big DELETE creates millions of dead tuples, floods WAL and replicas, and leaves bloat for vacuum. Dropping a partition removes the files in milliseconds.", he: "DELETE גדול יוצר מיליוני dead tuples, מציף את ה-WAL וה-replicas, ומשאיר bloat ל-vacuum. מחיקת partition מסירה את הקבצים במילישניות." }
    },
    {
      q: { en: "What does partitioning NOT give you, compared to sharding?", he: "מה partitioning לא נותן לך, בהשוואה ל-sharding?" },
      options: [
        { en: "Smaller per-partition indexes", he: "indexes קטנים יותר לכל partition" },
        { en: "Cheap retention", he: "retention זול" },
        { en: "More CPU, RAM and IOPS for writes", he: "יותר CPU, RAM ו-IOPS לכתיבות" },
        { en: "Pruning for queries on the key", he: "Pruning ל-queries לפי ה-key" }
      ],
      answer: 2,
      explain: { en: "All partitions live on the same server, so total capacity is unchanged. Only sharding spreads load across machines.", he: "כל ה-partitions יושבים על אותו שרת, אז הקיבולת הכוללת לא משתנה. רק sharding מפזר עומס בין מכונות." }
    }
  ],
  related: ["db-sharding", "db-index-kinds", "db-query-debugging", "staff-postgres-at-scale", "db-operations"]
});

// ---------------------------------------------------------------------------
// 4. Managed databases in the cloud
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "db-managed-cloud",
  track: "data",
  order: 33,
  icon: "☁️",
  level: 3,
  minutes: 18,
  title: { en: "Managed Databases: RDS, Aurora, Cloud SQL, AlloyDB, Azure", he: "Databases מנוהלים: RDS, Aurora, Cloud SQL, AlloyDB, Azure" },
  tldr: {
    en: "Managed databases take over hardware, patching, backups and failover — not schema, queries, indexes, connection counts or cost. Know the architecture behind the brand (Aurora's 6-way quorum storage vs RDS's standby), the real failover times, and the bills nobody budgets for: IOPS, cross-AZ traffic, snapshots and extended support.",
    he: "Databases מנוהלים לוקחים על עצמם חומרה, patching, backups ו-failover — לא schema, queries, indexes, מספר connections או עלות. תכיר את הארכיטקטורה שמאחורי המותג (ה-storage עם quorum של 6 עותקים ב-Aurora מול ה-standby של RDS), את זמני ה-failover האמיתיים, ואת החשבונות שאף אחד לא מתקצב: IOPS, תעבורה בין AZs, snapshots ו-extended support."
  },
  intro: {
    en: `<p>The team moved its database to a managed service, and there was a small celebration: no more patching, no more backup scripts. Two months later the application was down for five minutes during a failover that should have taken one. A month after that, finance asked about a line in the bill called I/O.</p>
<p>The service did exactly what it promises. The team just didn't know where the promise ends. This lesson draws that line. We'll compare the five main Postgres services, look inside Aurora, go over the settings, upgrades and costs that remain yours, and finish with an honest question: when is it better to run the database yourself on Kubernetes?</p>`,
    he: `<p>הצוות העביר את ה-database לשירות מנוהל, והייתה חגיגה קטנה: אין יותר patching, אין יותר סקריפטים של backup. חודשיים אחר כך האפליקציה נפלה לחמש דקות, ב-failover שהיה אמור לקחת אחת. חודש אחרי זה שאלו מהכספים על שורה בחשבון שנקראת I/O.</p>
<p>השירות עשה בדיוק מה שהוא מבטיח. הצוות פשוט לא ידע איפה ההבטחה נגמרת. השיעור הזה מסמן את הקו. נשווה את חמשת שירותי ה-Postgres העיקריים, נציץ לתוך Aurora, נעבור על ההגדרות, השדרוגים והעלויות שנשארים אצלך, ונסיים בשאלה כנה: מתי עדיף להריץ את ה-database בעצמך על Kubernetes?</p>`
  },
  analogy: {
    en: "Renting a serviced apartment instead of owning a house. Cleaning, repairs and the building's backup generator are someone else's job. But the landlord doesn't tell you to stop leaving every light on (bad queries), won't stop you from inviting 2,000 guests into a 100-person flat (connections), and the minibar charges arrive at the end of the month (IOPS, transfer, snapshots).",
    he: "לשכור דירה עם שירותי מלון במקום להחזיק בית. ניקיון, תיקונים והגנרטור של הבניין הם בעיה של מישהו אחר. אבל בעל הבית לא יגיד לך להפסיק להשאיר את כל האורות דולקים (queries גרועים), לא ימנע ממך להזמין 2,000 אורחים לדירה של 100 (connections), והחיובים על המיני-בר מגיעים בסוף החודש (IOPS, תעבורה, snapshots)."
  },
  sections: [
    {
      h: { en: "Where the provider's job ends", he: "איפה נגמרת העבודה של הספק" },
      body: {
        en: `<p>Read this table by its right column. It's the list of things that will still wake you up:</p>
<table><tr><th>The provider does</th><th>You still own</th></tr>
<tr><td>Hardware, OS, DB engine install &amp; minor patches</td><td>Schema, indexes, query plans, migrations</td></tr>
<tr><td>Automated backups + PITR (retention 1-35 days on RDS)</td><td>Testing restores; cross-region/account copies; long-term retention</td></tr>
<tr><td>Standby + automatic failover</td><td>Apps that reconnect and retry; DNS TTL handling</td></tr>
<tr><td>Storage provisioning, autoscaling</td><td>Bloat, vacuum tuning, table growth, IOPS sizing</td></tr>
<tr><td>Metrics and dashboards</td><td>Alerts, connection limits, pooling, timeouts</td></tr>
<tr><td>Major-version upgrade <em>mechanism</em></td><td>Deciding when, testing, extension compatibility</td></tr></table>
<p>You also give up some control. There's no superuser (on RDS you get <code>rds_superuser</code>, not <code>postgres</code>) and no OS shell. Only allow-listed extensions can be installed, some parameters are locked, and you have limited control over the exact timing of failovers and upgrades.</p>
<p>The services themselves differ more than their names suggest. Here are the five Postgres offerings (RDS, Aurora, Cloud SQL and Azure also have MySQL variants). Pay attention to the failover column, and to who serves reads:</p>
<table><tr><th>Service</th><th>Architecture</th><th>HA failover (typical)</th><th>Read scaling</th></tr>
<tr><td>Amazon RDS for PostgreSQL</td><td>Postgres on EC2 + EBS. Multi-AZ instance = sync block-level standby (not readable)</td><td>~60-120 s</td><td>Up to 15 async read replicas (own storage each)</td></tr>
<tr><td>RDS Multi-AZ DB cluster</td><td>Writer + 2 readable standbys in 3 AZs, semi-sync, local NVMe for WAL</td><td>typically under 35 s</td><td>The 2 standbys serve reads</td></tr>
<tr><td>Amazon Aurora PostgreSQL</td><td>Compute separated from a shared, distributed log-structured storage layer</td><td>~30 s (often less with RDS Proxy / smart drivers)</td><td>Up to 15 replicas on the same storage, lag usually under 100 ms</td></tr>
<tr><td>Cloud SQL for PostgreSQL</td><td>VM + regional persistent disk replicated to a 2nd zone</td><td>~60 s; Enterprise Plus advertises sub-second maintenance downtime</td><td>Read replicas, cross-region replicas</td></tr>
<tr><td>AlloyDB</td><td>Disaggregated storage (Google's), Postgres compute + columnar engine for analytics</td><td>under 60 s</td><td>Read pool instances on shared storage</td></tr>
<tr><td>Azure Database for PostgreSQL Flexible Server</td><td>VM + managed disk; zone-redundant HA keeps a sync standby in another zone</td><td>~60-120 s</td><td>Up to 5 read replicas</td></tr></table>
<p>The most common surprise is in the first row. The standby of a regular Multi-AZ instance <em>doesn't</em> serve reads, it only waits.</p>
<blockquote>💡 Real world: Failover time is not just the database. After Multi-AZ promotes the standby, the endpoint's DNS record flips; an app with JVM DNS caching (<code>networkaddress.cache.ttl</code> unset/forever) or a pool that never validates connections keeps talking to the dead IP for minutes. Measure failover from the <em>client's</em> point of view by forcing one: <code>aws rds reboot-db-instance --force-failover</code>.</blockquote>
<p>That's what happened to our team: the database was back after a minute, and the application kept talking to a dead address. In the table one architecture stands out, where replicas share their storage. How does that work?</p>`,
        he: `<p>קרא את הטבלה הזאת לפי העמודה השנייה. זו רשימת הדברים שעדיין יעירו אותך:</p>
<table><tr><th>הספק עושה</th><th>אתה עדיין אחראי על</th></tr>
<tr><td>חומרה, OS, התקנת המנוע ו-patches קטנים</td><td>Schema, indexes, query plans, migrations</td></tr>
<tr><td>Backups אוטומטיים + PITR (retention של 1-35 ימים ב-RDS)</td><td>בדיקת restores; עותקים ל-region/account אחר; שמירה לטווח ארוך</td></tr>
<tr><td>Standby + failover אוטומטי</td><td>אפליקציות שמתחברות מחדש ועושות retry; טיפול ב-DNS TTL</td></tr>
<tr><td>הקצאת storage ו-autoscaling</td><td>Bloat, כיוונון vacuum, גידול טבלאות, תכנון IOPS</td></tr>
<tr><td>מטריקות ו-dashboards</td><td>Alerts, מגבלות connections, pooling, timeouts</td></tr>
<tr><td>ה<em>מנגנון</em> של major upgrade</td><td>להחליט מתי, לבדוק, תאימות של extensions</td></tr></table>
<p>אתה מוותר גם על קצת שליטה. אין superuser (ב-RDS אתה מקבל <code>rds_superuser</code>, לא <code>postgres</code>) ואין shell למערכת ההפעלה. אפשר להתקין רק extensions מרשימה מאושרת, חלק מהפרמטרים נעולים, והשליטה שלך בתזמון המדויק של failover ו-upgrades מוגבלת.</p>
<p>השירותים עצמם שונים זה מזה יותר ממה שהשמות מרמזים. הנה חמשת שירותי ה-Postgres (ל-RDS, Aurora, Cloud SQL ו-Azure יש גם גרסאות MySQL). שים לב לעמודת ה-failover, ולשאלה מי משרת קריאות:</p>
<table><tr><th>שירות</th><th>ארכיטקטורה</th><th>Failover טיפוסי</th><th>Scale לקריאות</th></tr>
<tr><td>Amazon RDS for PostgreSQL</td><td>Postgres על EC2 + EBS. Multi-AZ instance = standby סינכרוני ברמת הבלוק (לא קריא)</td><td>בערך 60-120 שניות</td><td>עד 15 read replicas אסינכרוניים (storage נפרד לכל אחד)</td></tr>
<tr><td>RDS Multi-AZ DB cluster</td><td>Writer ועוד 2 standbys קריאים ב-3 AZs, semi-sync, NVMe מקומי ל-WAL</td><td>בדרך כלל פחות מ-35 שניות</td><td>2 ה-standbys משרתים קריאות</td></tr>
<tr><td>Amazon Aurora PostgreSQL</td><td>Compute מופרד משכבת storage משותפת, מבוזרת ומבוססת log</td><td>בערך 30 שניות (לרוב פחות עם RDS Proxy / smart drivers)</td><td>עד 15 replicas על אותו storage, lag בדרך כלל מתחת ל-100 ms</td></tr>
<tr><td>Cloud SQL for PostgreSQL</td><td>VM + regional persistent disk משוכפל ל-zone שני</td><td>בערך 60 שניות; Enterprise Plus מבטיח downtime של פחות משנייה ב-maintenance</td><td>Read replicas, replicas בין regions</td></tr>
<tr><td>AlloyDB</td><td>Storage מופרד (של Google), compute של Postgres + columnar engine ל-analytics</td><td>פחות מ-60 שניות</td><td>Read pool instances על storage משותף</td></tr>
<tr><td>Azure Database for PostgreSQL Flexible Server</td><td>VM + managed disk; zone-redundant HA מחזיק standby סינכרוני ב-zone אחר</td><td>בערך 60-120 שניות</td><td>עד 5 read replicas</td></tr></table>
<p>ההפתעה הנפוצה ביותר נמצאת בשורה הראשונה. ה-standby של Multi-AZ instance רגיל <em>לא</em> משרת קריאות, הוא רק מחכה.</p>
<blockquote>💡 מהשטח: זמן failover זה לא רק ה-DB. אחרי ש-Multi-AZ מקדם את ה-standby, רשומת ה-DNS של ה-endpoint מתחלפת; אפליקציה עם DNS caching של JVM (<code>networkaddress.cache.ttl</code> לא מוגדר / לנצח) או pool שאף פעם לא בודק connections ממשיכה לדבר עם ה-IP המת דקות. מודדים failover מנקודת המבט של ה<em>client</em> ע״י הפעלה יזומה: <code>aws rds reboot-db-instance --force-failover</code>.</blockquote>
<p>זה מה שקרה לצוות שלנו: ה-database חזר אחרי דקה, והאפליקציה המשיכה לדבר עם כתובת מתה. בטבלה בולטת ארכיטקטורה אחת, שבה ה-replicas חולקים storage. איך זה עובד?</p>`
      }
    },
    {
      h: { en: "Aurora: the log is the database", he: "Aurora: ה-log הוא ה-database" },
      body: {
        en: `<p>An ordinary Postgres writes to the WAL, and later writes the data pages too. In Aurora, <strong>the log is the database</strong>. The writer ships only WAL/redo records to a distributed fleet of storage nodes, and these apply them to the pages on their own. The storage is split into 10 GB <em>protection groups</em>, and each is replicated <strong>6 times across 3 AZs</strong> (2 per AZ).</p>
<ul><li><strong>Write quorum 4/6.</strong> A commit is durable once 4 of the 6 copies acknowledge. Lose a whole AZ (2 copies), and writes continue.</li>
<li><strong>Read quorum 3/6.</strong> It's used for repair; normal reads go to one up-to-date copy. Lose an AZ <em>plus</em> one more node, and the data is still readable and repairable.</li>
<li>A lost segment is copied again from its peers in seconds, so the time with fewer copies is short.</li></ul>
<p>You feel this design in daily work. Replicas read the same storage, so adding one doesn't copy terabytes, and the lag is typically under 100 ms. The writer has no checkpoint or full-page-write I/O. A restart after a crash is fast, since there's no long WAL tail to replay. Storage grows automatically in 10 GB steps, up to 128 TiB or 256 TiB depending on the engine version, and you pay for what you use.</p>
<p><strong>Aurora Global Database</strong> extends the idea and replicates the storage to up to 10 secondary regions. The typical lag is under 1 s (RPO ≈ 1 s), and a managed failover takes ~1 min.</p>
<p>From the outside you see a cluster with members and two endpoints. This command shows who is the writer now:</p>
<pre>$ aws rds describe-db-clusters --db-cluster-identifier prod-pg \\
    --query 'DBClusters[0].DBClusterMembers[].[DBInstanceIdentifier,IsClusterWriter]' --output text
prod-pg-1   True
prod-pg-2   False
prod-pg-3   False
# Endpoints: prod-pg.cluster-xxxx...      -&gt; always the writer
#            prod-pg.cluster-ro-xxxx...   -&gt; load-balanced across readers (DNS round-robin)</pre>
<p>Send writes to the cluster endpoint, which follows the writer through a failover, and reads to the <code>-ro</code> one.</p>
<p>About the <strong>billing</strong>, and that line called I/O: Aurora Standard charges per I/O request, on the order of $0.20 per million in us-east-1. <strong>Aurora I/O-Optimized</strong> drops this charge in return for higher instance and storage prices, and usually wins once I/O is more than ~25% of the Aurora bill. <strong>Aurora Serverless v2</strong> scales compute in steps of 0.5 ACU (1 ACU ≈ 2 GiB RAM), and can pause at 0 ACU when idle. It's great for dev and spiky workloads, and more expensive than provisioned for a steady 24/7 load.</p>
<p>In regular RDS the disk is still a disk, and you choose it.</p>`,
        he: `<p>Postgres רגיל כותב ל-WAL, ואחר כך כותב גם את דפי ה-data. ב-Aurora <strong>ה-log הוא ה-database</strong>. ה-writer שולח רק רשומות WAL/redo לצי מבוזר של storage nodes, והם מחילים אותן על הדפים בעצמם. ה-storage מחולק ל-<em>protection groups</em> של 10 GB, וכל אחד משוכפל <strong>6 פעמים על פני 3 AZs</strong> (2 בכל AZ).</p>
<ul><li><strong>Write quorum של 4/6.</strong> ה-commit עמיד ברגע ש-4 מתוך 6 העותקים אישרו. אם נופל AZ שלם (2 עותקים), הכתיבות ממשיכות.</li>
<li><strong>Read quorum של 3/6.</strong> הוא משמש לתיקון; קריאות רגילות הולכות לעותק אחד מעודכן. אם נופל AZ <em>ועוד</em> node אחד, ה-data עדיין קריא וניתן לשחזור.</li>
<li>segment שאבד מועתק מחדש מהעמיתים שלו תוך שניות, ולכן הזמן עם פחות עותקים קצר.</li></ul>
<p>את התכנון הזה מרגישים ביומיום. ה-replicas קוראים את אותו storage, ולכן הוספת replica לא מעתיקה טרה-בייטים, וה-lag בדרך כלל מתחת ל-100 ms. ל-writer אין I/O של checkpoint או של full-page-writes. restart אחרי crash הוא מהיר, כי אין זנב ארוך של WAL להריץ מחדש. ה-storage גדל אוטומטית בצעדים של 10 GB, עד 128 TiB או 256 TiB לפי גרסת המנוע, ומשלמים על מה שבשימוש.</p>
<p><strong>Aurora Global Database</strong> מרחיב את הרעיון ומשכפל את ה-storage לעד 10 regions משניים. ה-lag הטיפוסי מתחת לשנייה (כלומר RPO של שנייה בערך), ו-failover מנוהל לוקח בערך דקה.</p>
<p>מבחוץ רואים cluster עם חברים ושני endpoints. הפקודה הזאת מראה מי ה-writer עכשיו:</p>
<pre>$ aws rds describe-db-clusters --db-cluster-identifier prod-pg \\
    --query 'DBClusters[0].DBClusterMembers[].[DBInstanceIdentifier,IsClusterWriter]' --output text
prod-pg-1   True
prod-pg-2   False
prod-pg-3   False
# Endpoints: prod-pg.cluster-xxxx...      -&gt; always the writer
#            prod-pg.cluster-ro-xxxx...   -&gt; load-balanced across readers (DNS round-robin)</pre>
<p>שלח כתיבות ל-cluster endpoint, שעוקב אחרי ה-writer גם ב-failover, וקריאות ל-endpoint של <code>-ro</code>.</p>
<p>לגבי ה<strong>חיוב</strong>, ואותה שורה שנקראת I/O: גרסת Aurora Standard גובה לפי בקשת I/O, בסדר גודל של $0.20 למיליון ב-us-east-1. <strong>Aurora I/O-Optimized</strong> מבטל את החיוב הזה תמורת מחיר גבוה יותר ל-instance ול-storage, ובדרך כלל משתלם כשה-I/O הוא יותר מבערך 25% מחשבון ה-Aurora. <strong>Aurora Serverless v2</strong> עושה scale ל-compute בצעדים של 0.5 ACU (כל ACU הוא בערך 2 GiB של זיכרון), ויכול להיעצר ב-0 ACU כשאין עבודה. הוא מצוין ל-dev ולעומסים קופצניים, ויקר יותר מ-provisioned לעומס יציב 24/7.</p>
<p>ב-RDS רגיל הדיסק הוא עדיין דיסק, ואתה בוחר אותו.</p>`
      }
    },
    {
      h: { en: "Settings, disks and the upgrade you can't avoid", he: "הגדרות, דיסקים והשדרוג שאי אפשר להתחמק ממנו" },
      body: {
        en: `<p><strong>Parameter groups</strong> replace <code>postgresql.conf</code> (on Cloud SQL they're called "flags", on Azure "server parameters"). <em>Dynamic</em> parameters apply immediately. <em>Static</em> ones (<code>shared_buffers</code>, <code>max_connections</code>, <code>shared_preload_libraries</code>) show <code>pending-reboot</code> until you restart.</p>
<p>The defaults are formulas. RDS sets <code>shared_buffers = {DBInstanceClassMemory/32768}</code>, in 8 KB pages, which is ~25% of RAM. <code>max_connections</code> also comes from the memory, so changing the instance class changes both. You can't rely on the <code>default.*</code> group for your own settings: create one of your own, and version it in Terraform.</p>
<p><strong>Storage on RDS</strong> (not Aurora) has a jump in the middle. <code>gp3</code> gives a baseline of 3,000 IOPS and 125 MiB/s at any size below 400 GiB. For Postgres/MySQL at 400 GiB and above, RDS stripes several volumes, and the baseline becomes 12,000 IOPS and 500 MiB/s. You can buy more, independently of the size. <code>io1</code>/<code>io2</code> provision IOPS explicitly (up to 256,000 on io2 for large instances). But the instance class has its own cap on EBS bandwidth, and a small instance can't use all the IOPS you paid for. Watch <code>ReadIOPS + WriteIOPS</code> against the limit, and <code>DiskQueueDepth</code>.</p>
<p><strong>Storage autoscaling</strong> grows the volume when free space is under 10% for 5 minutes. It adds at least 10% or 10 GiB, up to a maximum that you set, and only a few times a day. It works in one direction: a volume on RDS <strong>never shrinks</strong>. A one-off bloat of 2 TB stays on the bill until you migrate to a new instance.</p>
<p><strong>Maintenance windows</strong> are a weekly slot of 30 minutes, in which minor version patches and OS updates may be applied (with a failover on Multi-AZ). <strong>Major upgrades</strong> (PG 15 → 17) are your decision. In place, they run <code>pg_upgrade</code> with roughly 10-30+ minutes of downtime, depending on the number of objects, and the statistics must be rebuilt afterwards. The safer path is <strong>RDS Blue/Green Deployments</strong>, where you test the new version on a live copy:</p>
<pre>aws rds create-blue-green-deployment --blue-green-deployment-name pg17-upgrade \\
  --source arn:aws:rds:eu-west-1:123456789012:db:prod-pg \\
  --target-engine-version 17.2 --target-db-parameter-group-name prod-pg17
# green = copy kept in sync by logical replication; test it, ANALYZE it, then:
aws rds switchover-blue-green-deployment --blue-green-deployment-identifier bgd-xxxx \\
  --switchover-timeout 300
# switchover: blocks writes, waits for green to catch up, swaps endpoints -- usually under a minute</pre>
<p>The copy is kept in sync by logical replication, and that has limits. DDL isn't replicated, so freeze schema changes. Sequences are synced only at the switchover, and tables without a primary key are a problem. Cloud SQL and Azure have in-place upgrade flows of their own, and Cloud SQL Enterprise Plus and AlloyDB minimize the downtime of maintenance.</p>
<p>You can also postpone the upgrade, but not for free:</p>
<blockquote>⚠️ Production tip: AWS charges <strong>Extended Support</strong> when you stay on a major version after its end of standard support, on the order of $0.10 per vCPU-hour for the first two years (roughly doubling in year 3). For a 64-vCPU writer plus two replicas that's about $168k per year for doing nothing. Track engine EOL dates like certificate expiry.</blockquote>
<p>That was the first item on the bill. There are more.</p>`,
        he: `<p><strong>Parameter groups</strong> מחליפים את <code>postgresql.conf</code> (ב-Cloud SQL קוראים להם "flags", וב-Azure קוראים להם "server parameters"). פרמטרים <em>דינמיים</em> נכנסים לתוקף מיד. <em>סטטיים</em> (<code>shared_buffers</code>, <code>max_connections</code>, <code>shared_preload_libraries</code>) מראים <code>pending-reboot</code> עד שעושים restart.</p>
<p>ברירות המחדל הן נוסחאות. RDS קובע <code>shared_buffers = {DBInstanceClassMemory/32768}</code>, בדפים של 8 KB, וזה בערך 25% מה-RAM. גם <code>max_connections</code> נגזר מהזיכרון, ולכן שינוי של ה-instance class משנה את שניהם. אל תסמוך על ה-group מסוג <code>default.*</code> להגדרות שלך: צור אחד משלך, ונהל אותו ב-Terraform.</p>
<p>ל-<strong>storage ב-RDS</strong> (לא Aurora) יש קפיצה באמצע. <code>gp3</code> נותן baseline של 3,000 IOPS ו-125 MiB/s בכל גודל מתחת ל-400 GiB. ב-Postgres/MySQL מ-400 GiB ומעלה, RDS עושה striping לכמה volumes, וה-baseline הופך ל-12,000 IOPS ו-500 MiB/s. אפשר לקנות עוד, בנפרד מהגודל. <code>io1</code>/<code>io2</code> מקצים IOPS במפורש (עד 256,000 ב-io2 ל-instances גדולים). אבל ל-instance class יש תקרת רוחב פס EBS משלו, ו-instance קטן לא יכול לנצל את כל ה-IOPS ששילמת עליהם. עקוב אחרי <code>ReadIOPS + WriteIOPS</code> מול הגבול, ואחרי <code>DiskQueueDepth</code>.</p>
<p><strong>Storage autoscaling</strong> מגדיל את ה-volume כשהמקום הפנוי מתחת ל-10% במשך 5 דקות. הוא מוסיף לפחות 10% או 10 GiB, עד מקסימום שאתה קובע, ורק פעמים בודדות ביום. הוא עובד בכיוון אחד: volume ב-RDS <strong>אף פעם לא מתכווץ</strong>. bloat חד-פעמי של 2 TB נשאר בחשבון עד שאתה עובר ל-instance חדש.</p>
<p><strong>Maintenance windows</strong> הם חלון שבועי של 30 דקות, שבו patches של minor version ועדכוני OS יכולים להיכנס (עם failover ב-Multi-AZ). <strong>Major upgrades</strong> (PG 15 ← 17) הם החלטה שלך. במקום, הם מריצים <code>pg_upgrade</code> עם downtime של בערך 10-30 דקות ויותר, תלוי במספר האובייקטים, ואחר כך צריך לבנות מחדש סטטיסטיקות. הדרך הבטוחה יותר היא <strong>RDS Blue/Green Deployments</strong>, שבה בודקים את הגרסה החדשה על עותק חי:</p>
<pre>aws rds create-blue-green-deployment --blue-green-deployment-name pg17-upgrade \\
  --source arn:aws:rds:eu-west-1:123456789012:db:prod-pg \\
  --target-engine-version 17.2 --target-db-parameter-group-name prod-pg17
# green = copy kept in sync by logical replication; test it, ANALYZE it, then:
aws rds switchover-blue-green-deployment --blue-green-deployment-identifier bgd-xxxx \\
  --switchover-timeout 300
# switchover: blocks writes, waits for green to catch up, swaps endpoints -- usually under a minute</pre>
<p>העותק מסונכרן ב-logical replication, ויש לזה מגבלות. DDL לא משוכפל, אז הקפא שינויי schema. ה-sequences מסונכרנים רק ב-switchover, וטבלאות בלי primary key הן בעיה. ל-Cloud SQL ול-Azure יש תהליכי שדרוג במקום משלהם, ו-Cloud SQL Enterprise Plus ו-AlloyDB מצמצמים את ה-downtime של maintenance.</p>
<p>אפשר גם לדחות את השדרוג, אבל לא בחינם:</p>
<blockquote>⚠️ טיפ לפרודקשן: AWS גובה <strong>Extended Support</strong> כשנשארים על major version אחרי סוף ה-standard support, בסדר גודל של $0.10 ל-vCPU לשעה בשנתיים הראשונות (ובערך כפול בשנה השלישית). ל-writer של 64 vCPU ועוד שני replicas זה בערך $168k בשנה על כלום. עקוב אחרי תאריכי EOL של המנוע כמו אחרי תפוגת certificates.</blockquote>
<p>זה היה הסעיף הראשון בחשבון. יש עוד.</p>`
      }
    },
    {
      h: { en: "Connections, visibility and the bill", he: "connections, נראות והחשבון" },
      body: {
        en: `<p><strong>RDS Proxy</strong> is a managed connection pooler in front of RDS/Aurora. It puts thousands of client connections (Lambdas, many pods) onto a small pool, and integrates with IAM auth and Secrets Manager. During a failover it holds the client connections and reconnects to the new writer. AWS cites up to 66% faster failover for applications behind it, and our team could have used that.</p>
<p>It has two gotchas. The first is <strong>pinning</strong>. Session state (<code>SET</code> outside a transaction, temp tables, advisory locks, prepared statements in some drivers) ties a client to one backend connection, and silently cancels the benefit. Check the <code>DatabaseConnectionsCurrentlySessionPinned</code> metric. The second is the price, which is per vCPU (or ACU) of the database behind it, every hour. The free alternative is PgBouncer, on k8s or next to the application (see <a href="#/lesson/db-operations"><code>db-operations</code></a>). Cloud SQL now has managed connection pooling, and Azure Flexible Server ships with a built-in PgBouncer.</p>
<p>To see what the database is busy with, use <strong>Performance Insights</strong>, now part of CloudWatch Database Insights. It plots <strong>DB load in Average Active Sessions (AAS)</strong>, divided by wait event, SQL, user and host. Compare the AAS with the number of vCPUs. An AAS of 3 on 8 vCPUs is healthy. With an AAS of 40, look at the wait event, and it tells you which playbook to open: <code>Lock:relation</code>, <code>LWLock:BufferMapping</code> or <code>IO:DataFileRead</code>. Cloud SQL has Query Insights, and Azure has Query Store / Query Performance Insight. These tools complement <code>pg_stat_statements</code>, they don't replace it.</p>
<p>And here are the <strong>cost traps</strong> that nobody budgets for:</p>
<ul><li><strong>Cross-AZ traffic.</strong> Pods in AZ-a that talk to a writer in AZ-b pay ~$0.01/GB in each direction. A chatty service that moves 50 TB/month of query results pays ~$1,000/month for the transfer alone. The replication of Multi-AZ isn't billed, but your own cross-AZ replicas and clients are.</li>
<li><strong>IOPS.</strong> Provisioned io1/io2 IOPS are billed whether you use them or not. On Aurora Standard, the I/O of a workload with many scans can cost more than the instance.</li>
<li><strong>Snapshots.</strong> Automated backup storage is free up to 100% of the DB size per region. Manual snapshots are kept forever and billed, and cross-region copies are billed again, plus transfer.</li>
<li><strong>Idle replicas and oversized instances.</strong> A db.r6g.8xlarge replica that nobody reads from is ~$3.5k/month. Reserved Instances (or Database Savings Plans where offered) cut 30-60% for a steady load.</li>
<li><strong>Old versions and long history</strong>: extended support, from the previous section, and the long retention of Performance Insights (the free tier is 7 days).</li></ul>
<p>After seeing the bill, someone will surely ask: why don't we just run it ourselves?</p>`,
        he: `<p><strong>RDS Proxy</strong> הוא connection pooler מנוהל לפני RDS/Aurora. הוא מרכז אלפי connections של clients (Lambdas, הרבה pods) על pool קטן, ומשתלב עם IAM auth ועם Secrets Manager. בזמן failover הוא מחזיק את ה-connections של ה-clients ומתחבר מחדש ל-writer החדש. AWS מדברים על failover מהיר בעד 66% לאפליקציות שמאחוריו, ולצוות שלנו זה היה עוזר.</p>
<p>יש לו שתי מלכודות. הראשונה היא <strong>pinning</strong>. session state (<code>SET</code> מחוץ ל-transaction, temp tables, advisory locks, prepared statements בחלק מה-drivers) נועץ client ל-connection אחד מאחור, ומבטל בשקט את התועלת. בדוק את המטריקה <code>DatabaseConnectionsCurrentlySessionPinned</code>. השנייה היא המחיר, שנקבע לפי vCPU (או ACU) של ה-DB שמאחוריו, כל שעה. החלופה החינמית היא PgBouncer, על k8s או ליד האפליקציה (ראה <a href="#/lesson/db-operations"><code>db-operations</code></a>). ל-Cloud SQL יש היום managed connection pooling, ו-Azure Flexible Server מגיע עם PgBouncer מובנה.</p>
<p>כדי לראות במה ה-database עסוק, השתמש ב-<strong>Performance Insights</strong>, שהוא עכשיו חלק מ-CloudWatch Database Insights. הוא מציג <strong>DB load ב-Average Active Sessions (AAS)</strong>, מפולח לפי wait event, SQL, user ו-host. השווה את ה-AAS למספר ה-vCPUs. ערך AAS של 3 על 8 vCPUs הוא בריא. כשה-AAS הוא 40, הסתכל על ה-wait event, והוא יגיד לך איזה playbook לפתוח: <code>Lock:relation</code>, <code>LWLock:BufferMapping</code> או <code>IO:DataFileRead</code>. ב-Cloud SQL יש Query Insights, וב-Azure יש Query Store / Query Performance Insight. הכלים האלה משלימים את <code>pg_stat_statements</code>, לא מחליפים אותו.</p>
<p>ואלה <strong>מלכודות העלות</strong> שאף אחד לא מתקצב:</p>
<ul><li><strong>תעבורה בין AZs.</strong> pods ב-AZ-a שמדברים עם writer ב-AZ-b משלמים בערך $0.01 ל-GB בכל כיוון. שירות פטפטן שמעביר 50 TB בחודש של תוצאות queries משלם בערך $1,000 בחודש רק על התעבורה. השכפול של Multi-AZ לא מחויב, אבל ה-replicas וה-clients שלך בין AZs כן.</li>
<li><strong>IOPS.</strong> IOPS מוקצים ב-io1/io2 מחויבים בין אם משתמשים בהם או לא. ב-Aurora Standard, ה-I/O של עומס עם הרבה סריקות יכול לעלות יותר מה-instance.</li>
<li><strong>Snapshots.</strong> ה-storage של backups אוטומטיים חינם עד 100% מגודל ה-DB לכל region. snapshots ידניים נשמרים לנצח ומחויבים, ועותקים ל-region אחר מחויבים שוב, ועוד תעבורה.</li>
<li><strong>Replicas מיותרים ו-instances גדולים מדי.</strong> replica מסוג db.r6g.8xlarge שאף אחד לא קורא ממנו עולה בערך $3.5k בחודש. Reserved Instances (או Database Savings Plans איפה שזמין) חוסכים 30-60% לעומס יציב.</li>
<li><strong>גרסאות ישנות והיסטוריה ארוכה</strong>: extended support, מהחלק הקודם, ו-retention ארוך של Performance Insights (ה-free tier הוא 7 ימים).</li></ul>
<p>אחרי שרואים את החשבון, מישהו בטח ישאל: למה שלא פשוט נריץ את זה בעצמנו?</p>`
      }
    },
    {
      h: { en: "So why not run it ourselves on Kubernetes?", he: "אז למה לא להריץ את זה בעצמנו על Kubernetes?" },
      body: {
        en: `<p>Running Postgres yourself used to mean VMs that someone cared for by hand. Kubernetes operators changed that. <strong>CloudNativePG</strong> (a CNCF project), Zalando's postgres-operator, Crunchy PGO, and Percona's operators for MySQL/Mongo turn failover, backups and upgrades into a controller loop. A cluster with a primary, two replicas, continuous backup and a pooler fits on one screen:</p>
<pre>apiVersion: barmancloud.cnpg.io/v1     # needs the Barman Cloud plugin for CloudNativePG
kind: ObjectStore                      # base backups + continuous WAL archive to S3 = PITR
metadata: { name: orders-backups }
spec:
  configuration:
    destinationPath: s3://pg-backups/orders
    s3Credentials: { inheritFromIAMRole: true }
  retentionPolicy: "30d"
---
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata: { name: orders-pg }
spec:
  instances: 3                         # 1 primary + 2 streaming replicas, spread by anti-affinity
  imageName: ghcr.io/cloudnative-pg/postgresql:17.2
  storage: { size: 500Gi, storageClass: local-nvme }
  postgresql:
    parameters: { shared_buffers: "16GB", max_connections: "300" }
  plugins:
    - name: barman-cloud.cloudnative-pg.io
      isWALArchiver: true
      parameters: { barmanObjectName: orders-backups }
---
apiVersion: postgresql.cnpg.io/v1
kind: Pooler                           # managed PgBouncer in front of the cluster
metadata: { name: orders-pg-rw }
spec: { cluster: { name: orders-pg }, instances: 2, type: rw,
        pgbouncer: { poolMode: transaction } }</pre>
<p>The store archives the WAL continuously, and base backups still need a schedule (a <code>ScheduledBackup</code>). Older examples put <code>barmanObjectStore</code> inside the <code>Cluster</code>. This built-in form is deprecated in favor of the plugin, so don't start with it.</p>
<p>It looks easy, and on a good day it is. <strong>Self-host when</strong> one of these is true:</p>
<ul><li>The database dominates the bill and you have the skills. Managed is often 2-3x the cost of equivalent compute, and local NVMe gives IOPS that no EBS volume matches at that price.</li>
<li>You need superuser, custom extensions or specific versions.</li>
<li>You run on-prem, multi-cloud or air-gapped.</li>
<li>You need many small databases, one per tenant.</li></ul>
<p><strong>Stay managed when</strong> you don't have at least two people who can debug replication, WAL archiving and failover at 3 AM, when the database is a small part of the bill, or when compliance wants the certifications of the provider.</p>
<blockquote>⚠️ Production tip: An operator automates the happy path, not judgment. You still own: testing restores from object storage monthly, PodDisruptionBudgets so node drains don't take out the primary and replica at once, storage that survives node loss (local NVMe means the replica must re-clone if the node dies — size the network for it), and monitoring of WAL archive lag. "Operator installed" is not "DBA team replaced".</blockquote>
<p>What did our team do in the end? It stayed managed. It fixed the DNS cache and the pool, now forces a failover on staging to measure it, and has an alert on the I/O line. None of that was the provider's job.</p>
<p>Remember: they manage the box, and you manage the queries, the connections and the bill. For the daily work that stays with you, continue to <a href="#/lesson/db-operations">database operations</a>. To understand what an operator really does, go to <a href="#/lesson/k8s-operators-crds">operators and CRDs</a>.</p>`,
        he: `<p>להריץ Postgres בעצמך היה פעם אומר VMs שמישהו מטפל בהם ביד. ה-operators של Kubernetes שינו את זה. <strong>CloudNativePG</strong> (פרויקט CNCF), ה-postgres-operator של Zalando, Crunchy PGO, וה-operators של Percona ל-MySQL/Mongo הופכים failover, backups ו-upgrades ל-controller loop. cluster עם primary, שני replicas, backup רציף ו-pooler נכנס במסך אחד:</p>
<pre>apiVersion: barmancloud.cnpg.io/v1     # needs the Barman Cloud plugin for CloudNativePG
kind: ObjectStore                      # base backups + continuous WAL archive to S3 = PITR
metadata: { name: orders-backups }
spec:
  configuration:
    destinationPath: s3://pg-backups/orders
    s3Credentials: { inheritFromIAMRole: true }
  retentionPolicy: "30d"
---
apiVersion: postgresql.cnpg.io/v1
kind: Cluster
metadata: { name: orders-pg }
spec:
  instances: 3                         # 1 primary + 2 streaming replicas, spread by anti-affinity
  imageName: ghcr.io/cloudnative-pg/postgresql:17.2
  storage: { size: 500Gi, storageClass: local-nvme }
  postgresql:
    parameters: { shared_buffers: "16GB", max_connections: "300" }
  plugins:
    - name: barman-cloud.cloudnative-pg.io
      isWALArchiver: true
      parameters: { barmanObjectName: orders-backups }
---
apiVersion: postgresql.cnpg.io/v1
kind: Pooler                           # managed PgBouncer in front of the cluster
metadata: { name: orders-pg-rw }
spec: { cluster: { name: orders-pg }, instances: 2, type: rw,
        pgbouncer: { poolMode: transaction } }</pre>
<p>ה-store מארכב את ה-WAL באופן רציף, ול-base backups עדיין צריך לוח זמנים (<code>ScheduledBackup</code>). בדוגמאות ישנות תראה <code>barmanObjectStore</code> בתוך ה-<code>Cluster</code>. הצורה המובנית הזאת deprecated לטובת ה-plugin, אז אל תתחיל איתה.</p>
<p>זה נראה קל, וביום טוב זה באמת קל. <strong>עשה self-host כש</strong>אחד מאלה נכון:</p>
<ul><li>ה-database הוא החלק הגדול בחשבון ויש לך את הידע. שירות מנוהל עולה הרבה פעמים פי 2-3 מ-compute שווה ערך, ו-NVMe מקומי נותן IOPS שאף EBS volume לא מתקרב אליהם במחיר הזה.</li>
<li>אתה צריך superuser, extensions מותאמים או גרסאות ספציפיות.</li>
<li>אתה רץ on-prem, multi-cloud או air-gapped.</li>
<li>אתה צריך הרבה databases קטנים, אחד לכל tenant.</li></ul>
<p><strong>הישאר מנוהל כש</strong>אין לך לפחות שני אנשים שיודעים לדבג replication, WAL archiving ו-failover ב-3 בלילה, כשה-database הוא חלק קטן מהחשבון, או כשצוות ה-compliance רוצה את ההסמכות של הספק.</p>
<blockquote>⚠️ טיפ לפרודקשן: Operator עושה אוטומציה ל-happy path, לא לשיקול דעת. אתה עדיין אחראי על: בדיקת restores מה-object storage כל חודש, PodDisruptionBudgets כדי ש-drain של nodes לא יוריד את ה-primary וה-replica ביחד, storage ששורד נפילה של node (NVMe מקומי אומר שה-replica צריך לעשות re-clone אם ה-node מת — תכנן את הרשת בהתאם), וניטור של lag בארכוב ה-WAL. "התקנו operator" זה לא "החלפנו את צוות ה-DBA".</blockquote>
<p>ומה הצוות שלנו עשה בסוף? נשאר עם שירות מנוהל. הוא תיקן את ה-DNS cache ואת ה-pool, מפעיל עכשיו failover יזום על staging כדי למדוד אותו, ויש לו alert על שורת ה-I/O. שום דבר מזה לא היה העבודה של הספק.</p>
<p>זכור: הם מנהלים את הקופסה, ואתה מנהל את ה-queries, את ה-connections ואת החשבון. על העבודה היומיומית שנשארת אצלך, המשך ל-<a href="#/lesson/db-operations">תפעול של databases</a>. כדי להבין מה operator באמת עושה, עבור ל-<a href="#/lesson/k8s-operators-crds">operators ו-CRDs</a>.</p>`
      }
    }
  ],
  diagram: `RDS Multi-AZ (instance)                 Aurora
  AZ-a [primary]--sync EBS-->AZ-b [standby]   AZ-a [writer]  AZ-b [reader]  AZ-c [reader]
       (standby not readable)                         \\  redo log only  /
  failover ~60-120s, DNS flip              +------------------------------------+
                                           | shared storage, 10 GB groups x 6   |
                                           |  AZ-a: c1 c2  AZ-b: c3 c4  AZ-c: c5 c6 |
                                           |  write quorum 4/6, read quorum 3/6 |
                                           +------------------------------------+
                                            failover ~30s, readers lag < 100 ms`,
  handsOn: [
    { cmd: "aws rds describe-db-instances --query 'DBInstances[].[DBInstanceIdentifier,Engine,EngineVersion,DBInstanceClass,MultiAZ,StorageType,Iops,AllocatedStorage]' --output table", what: { en: "Inventory: engine versions (EOL risk), Multi-AZ, storage type and IOPS per instance.", he: "מלאי: גרסאות מנוע (סיכון EOL), Multi-AZ, סוג storage ו-IOPS לכל instance." } },
    { cmd: "aws rds describe-db-parameters --db-parameter-group-name prod-pg17 --query \"Parameters[?ApplyMethod=='pending-reboot' && Source=='user'].[ParameterName,ParameterValue]\" --output table", what: { en: "Find your customized static parameters that need a reboot to apply.", he: "מוצא את הפרמטרים הסטטיים שהגדרת ושצריכים reboot כדי להיכנס לתוקף." } },
    { cmd: "aws rds reboot-db-instance --db-instance-identifier staging-pg --force-failover", what: { en: "Force a Multi-AZ failover on staging and measure how long your app actually errors.", he: "מפעיל failover יזום של Multi-AZ על staging ומודד כמה זמן האפליקציה שלך באמת מחזירה שגיאות." } },
    { cmd: "kubectl cnpg status orders-pg", what: { en: "CloudNativePG plugin: primary, replicas, replication lag and WAL archiving status.", he: "ה-plugin של CloudNativePG: primary, replicas, replication lag ומצב ארכוב ה-WAL." } }
  ],
  mnemonic: {
    en: "\"They manage the box, you manage the queries — and the bill.\" Aurora: \"six copies, three zones, four to write.\"",
    he: "\"הם מנהלים את הקופסה, אתה מנהל את ה-queries — ואת החשבון.\" Aurora: \"שישה עותקים, שלושה zones, ארבעה לכתיבה.\""
  },
  pitfalls: [
    { en: "Assuming Multi-AZ standby (RDS instance) serves reads — it doesn't. You need read replicas or the Multi-AZ DB cluster / Aurora for readable standbys.", he: "להניח שה-standby של Multi-AZ (RDS instance) משרת קריאות — הוא לא. צריך read replicas או Multi-AZ DB cluster / Aurora בשביל standbys קריאים." },
    { en: "Upgrading the major version in place without testing extensions and without ANALYZE afterwards: 20 minutes of downtime, then an hour of terrible plans.", he: "לעשות major upgrade במקום בלי לבדוק extensions ובלי ANALYZE אחר כך: 20 דקות downtime, ואז שעה של plans נוראיים." },
    { en: "Letting storage autoscaling absorb a bloat or a runaway log table: RDS storage never shrinks, so you pay for the peak forever.", he: "לתת ל-storage autoscaling לבלוע bloat או טבלת לוג שיצאה משליטה: ב-RDS ה-storage אף פעם לא מתכווץ, אז אתה משלם על השיא לנצח." },
    { en: "Putting RDS Proxy in front of an ORM that sets session parameters on every connection: every client gets pinned and you pay for a proxy that doesn't pool.", he: "לשים RDS Proxy לפני ORM שמגדיר פרמטרים של session בכל connection: כל client ננעץ ואתה משלם על proxy שלא עושה pooling." }
  ],
  interview: [
    {
      q: { en: "Explain why Aurora survives an AZ outage without losing writes, and what still fails over.", he: "הסבר למה Aurora שורד נפילת AZ בלי לאבד כתיבות, ומה עדיין עושה failover." },
      a: {
        en: "Storage keeps 6 copies of each 10 GB segment, 2 per AZ, and a write commits at 4/6 acks — losing an AZ leaves 4 copies, so writes continue and no committed data is lost. But compute is a single writer instance: if it was in the failed AZ, Aurora promotes a reader in another AZ (typically ~30 s), and clients must reconnect to the cluster endpoint. Having at least one replica in a different AZ is what makes failover fast; without it Aurora must create a new instance.",
        he: "ה-storage מחזיק 6 עותקים של כל segment של 10 GB, 2 בכל AZ, וכתיבה עושה commit ב-4/6 אישורים — נפילת AZ משאירה 4 עותקים, אז הכתיבות ממשיכות ושום data שעשה commit לא אובד. אבל ה-compute הוא writer instance יחיד: אם הוא היה ב-AZ שנפל, Aurora מקדם reader ב-AZ אחר (בדרך כלל בערך 30 שניות), וה-clients חייבים להתחבר מחדש ל-cluster endpoint. מה שהופך את ה-failover למהיר זה לפחות replica אחד ב-AZ אחר; בלעדיו Aurora צריך ליצור instance חדש."
      }
    },
    {
      q: { en: "Your team asks to move from RDS to Postgres on Kubernetes to save money. What do you ask?", he: "הצוות שלך מבקש לעבור מ-RDS ל-Postgres על Kubernetes כדי לחסוך. מה אתה שואל?" },
      a: {
        en: "How big is the DB bill really versus the engineering time? Who is on-call for replication, WAL archive and failover issues, and have they done a restore drill? Which operator (CloudNativePG?), which storage (local NVMe vs network volumes) and what happens on node loss? How are backups tested and PITR proven? What are the RPO/RTO targets vs Multi-AZ today? And can we get most of the savings with right-sizing, Reserved Instances, gp3 instead of io1, and deleting idle replicas first?",
        he: "כמה באמת גדול החשבון על ה-DB מול זמן ההנדסה? מי on-call לבעיות של replication, ארכוב WAL ו-failover, והאם הם עשו תרגיל restore? איזה operator (CloudNativePG?), איזה storage (NVMe מקומי מול network volumes) ומה קורה כש-node נופל? איך בודקים backups ומוכיחים PITR? מה יעדי ה-RPO/RTO מול Multi-AZ היום? והאם אפשר להשיג את רוב החיסכון קודם עם right-sizing, Reserved Instances, gp3 במקום io1 ומחיקת replicas מיותרים?"
      }
    }
  ],
  quiz: [
    {
      q: { en: "In Aurora's storage layer, how many copies must acknowledge a write?", he: "בשכבת ה-storage של Aurora, כמה עותקים צריכים לאשר כתיבה?" },
      options: [
        { en: "2 of 3", he: "2 מתוך 3" },
        { en: "4 of 6", he: "4 מתוך 6" },
        { en: "3 of 6", he: "3 מתוך 6" },
        { en: "6 of 6", he: "6 מתוך 6" }
      ],
      answer: 1,
      explain: { en: "6 copies across 3 AZs, write quorum 4, read quorum 3. Losing a full AZ (2 copies) still leaves a write quorum.", he: "6 עותקים על פני 3 AZs, write quorum של 4, read quorum של 3. נפילת AZ שלם (2 עותקים) עדיין משאירה write quorum." }
    },
    {
      q: { en: "What's the safest way to do a Postgres major-version upgrade on RDS with minimal downtime?", he: "מה הדרך הבטוחה ביותר לעשות major upgrade ל-Postgres ב-RDS עם downtime מינימלי?" },
      options: [
        { en: "Modify the instance in place during the maintenance window", he: "לשנות את ה-instance במקום בחלון ה-maintenance" },
        { en: "Blue/Green Deployment: green on the new version synced by logical replication, test, then switchover", he: "Blue/Green Deployment: green על הגרסה החדשה שמסונכרן ב-logical replication, בדיקה, ואז switchover" },
        { en: "Restore a snapshot onto the new version and point the app at it", he: "לשחזר snapshot לגרסה החדשה ולהפנות אליו את האפליקציה" },
        { en: "Promote a read replica on the new version", he: "לקדם read replica על הגרסה החדשה" }
      ],
      answer: 1,
      explain: { en: "Blue/Green keeps a tested copy in sync and switches endpoints in about a minute. In-place runs pg_upgrade with longer downtime; a snapshot restore loses writes made after the snapshot.", he: "Blue/Green מחזיק עותק בדוק ומסונכרן ומחליף endpoints בערך בדקה. במקום מריץ pg_upgrade עם downtime ארוך יותר; שחזור snapshot מאבד כתיבות שקרו אחרי ה-snapshot." }
    },
    {
      q: { en: "Your RDS gp3 volume is 200 GiB. What's the baseline IOPS?", he: "ה-volume שלך ב-RDS הוא gp3 של 200 GiB. מה ה-baseline של IOPS?" },
      options: [
        { en: "600 (3 IOPS per GiB)", he: "600 (3 IOPS ל-GiB)" },
        { en: "3,000", he: "3,000" },
        { en: "12,000", he: "12,000" },
        { en: "Unlimited, it bursts", he: "ללא הגבלה, הוא עושה burst" }
      ],
      answer: 1,
      explain: { en: "gp3 gives 3,000 IOPS / 125 MiB/s baseline independent of size; on RDS Postgres/MySQL volumes of 400 GiB+ get 12,000 IOPS. 3 IOPS/GiB was gp2's model.", he: "gp3 נותן baseline של 3,000 IOPS ו-125 MiB/s בלי תלות בגודל; ב-RDS Postgres/MySQL, volumes של 400 GiB ומעלה מקבלים 12,000 IOPS. 3 IOPS ל-GiB זה המודל של gp2." }
    },
    {
      q: { en: "Why might RDS Proxy fail to reduce backend connections for your app?", he: "למה RDS Proxy עלול לא להוריד את מספר ה-connections מאחור עבור האפליקציה שלך?" },
      options: [
        { en: "It only works with MySQL", he: "הוא עובד רק עם MySQL" },
        { en: "Session state (SET, temp tables, advisory locks) pins clients to dedicated connections", he: "Session state (SET, temp tables, advisory locks) נועץ clients ל-connections ייעודיים" },
        { en: "It requires Aurora Serverless", he: "הוא דורש Aurora Serverless" },
        { en: "It disables TLS", he: "הוא מבטל TLS" }
      ],
      answer: 1,
      explain: { en: "Pinned sessions can't be multiplexed. Watch DatabaseConnectionsCurrentlySessionPinned and remove per-session SETs or move them inside transactions.", he: "Sessions נעוצים לא ניתנים לריבוב. עוקבים אחרי DatabaseConnectionsCurrentlySessionPinned ומורידים SETs ברמת session או מעבירים אותם לתוך transactions." }
    }
  ],
  playground: "dr",
  related: ["db-operations", "db-replication", "db-backups", "staff-postgres-at-scale", "k8s-operators-crds", "cloud-finops"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
INFRA.glossary.push(
  { term: "GIN index", track: "data", def: { en: "Inverted index mapping each element (jsonb key/value, array item, word) to the rows containing it; powers @>, && and full-text search in Postgres.", he: "Inverted index שממפה כל אלמנט (key/value ב-jsonb, איבר במערך, מילה) לשורות שמכילות אותו; מאחורי @>, && ו-full-text search ב-Postgres." }, lesson: "db-index-kinds" },
  { term: "BRIN index", track: "data", def: { en: "Block Range INdex: stores min/max per range of table pages; megabytes in size, effective only when values correlate with physical row order (e.g. timestamps in append-only tables).", he: "Block Range INdex: שומר min/max לכל טווח של דפים בטבלה; שוקל מגה-בייטים, ויעיל רק כשהערכים מתואמים עם הסדר הפיזי של השורות (למשל timestamps בטבלאות append-only)." }, lesson: "db-index-kinds" },
  { term: "Partial index", track: "data", def: { en: "An index with a WHERE clause covering only a subset of rows (e.g. status = 'pending'); tiny and fast, used only by queries that repeat the predicate.", he: "Index עם סעיף WHERE שמכסה רק חלק מהשורות (למשל status = 'pending'); קטנטן ומהיר, ומשמש רק queries שחוזרים על התנאי." }, lesson: "db-index-kinds" },
  { term: "pg_stat_statements", track: "data", def: { en: "Postgres extension that aggregates execution stats per normalized query shape (calls, total/mean time, rows, buffer hits) — the first stop for finding what eats DB time.", he: "Extension של Postgres שמאגד סטטיסטיקות ריצה לכל צורת query מנורמלת (calls, זמן כולל/ממוצע, rows, buffer hits) — התחנה הראשונה למצוא מה אוכל זמן DB." }, lesson: "db-query-debugging" },
  { term: "Idle in transaction", track: "data", def: { en: "A session that opened a transaction and is doing nothing while still holding its locks and snapshot; a classic hidden blocker. Capped by idle_in_transaction_session_timeout.", he: "Session שפתח transaction ולא עושה כלום, אבל עדיין מחזיק את ה-locks וה-snapshot שלו; חוסם נסתר קלאסי. מוגבל ע״י idle_in_transaction_session_timeout." }, lesson: "db-query-debugging" },
  { term: "lock_timeout", track: "data", def: { en: "Postgres setting that aborts a statement if it waits longer than N for a lock; set it before DDL so a waiting ALTER fails fast instead of queueing all traffic behind it.", he: "הגדרה ב-Postgres שמבטלת statement אם הוא מחכה ל-lock יותר מ-N; קובעים אותה לפני DDL כדי ש-ALTER שמחכה ייכשל מהר במקום לתקוע את כל התעבורה מאחוריו." }, lesson: "db-query-debugging" },
  { term: "Partition pruning", track: "data", def: { en: "The planner/executor skipping partitions that can't match the WHERE clause on the partition key; shown as fewer partitions or 'Subplans Removed' in EXPLAIN.", he: "ה-planner/executor מדלג על partitions שלא יכולים להתאים לסעיף ה-WHERE על ה-partition key; מופיע כפחות partitions או 'Subplans Removed' ב-EXPLAIN." }, lesson: "db-partitioning" },
  { term: "pg_partman", track: "data", def: { en: "Postgres extension that automates creating future partitions (premake) and dropping or detaching old ones by a retention policy.", he: "Extension של Postgres שעושה אוטומציה ליצירת partitions עתידיים (premake) ולמחיקה או ניתוק של ישנים לפי מדיניות retention." }, lesson: "db-partitioning" },
  { term: "Aurora", track: "data", def: { en: "AWS's MySQL/Postgres-compatible database with compute separated from a shared storage layer that keeps 6 copies across 3 AZs (write quorum 4/6).", he: "ה-database של AWS שתואם MySQL/Postgres, עם compute מופרד משכבת storage משותפת ששומרת 6 עותקים על פני 3 AZs (write quorum של 4/6)." }, lesson: "db-managed-cloud" },
  { term: "RDS Proxy", track: "data", def: { en: "Managed connection pooler for RDS/Aurora that multiplexes many client connections and holds them through failover; session state can pin clients and defeat pooling.", he: "Connection pooler מנוהל ל-RDS/Aurora שמרבב הרבה connections של clients ומחזיק אותם לאורך failover; session state יכול לנעוץ clients ולבטל את ה-pooling." }, lesson: "db-managed-cloud" },
  { term: "CloudNativePG", track: "data", def: { en: "Kubernetes operator (CNCF project) that runs Postgres clusters with automated failover, PgBouncer poolers and backups/PITR to object storage.", he: "Operator ל-Kubernetes (פרויקט CNCF) שמריץ clusters של Postgres עם failover אוטומטי, poolers של PgBouncer ו-backups/PITR ל-object storage." }, lesson: "db-managed-cloud" }
);

// ---------------------------------------------------------------------------
// Scenario: migration lock outage
// ---------------------------------------------------------------------------
INFRA.scenarios.push({
  id: "migration-lock-outage",
  icon: "🔒",
  title: { en: "A 1 ms migration took down checkout", he: "Migration של מילישנייה הפיל את ה-checkout" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "14:02. A deploy just started; its migration step adds a nullable column to orders. Two minutes later PagerDuty fires: checkout error rate 92%, p99 latency 30 s (the app's statement timeout). Every endpoint touching orders is failing; the rest of the site is fine.",
        he: "14:02. deploy בדיוק התחיל; שלב ה-migration שלו מוסיף עמודה nullable לטבלת orders. שתי דקות אחר כך PagerDuty מצלצל: error rate של ה-checkout ב-92%, p99 latency של 30 שניות (ה-statement timeout של האפליקציה). כל endpoint שנוגע ב-orders נכשל; שאר האתר בסדר."
      },
      data: "Grafana / RDS:\n  CPUUtilization        14%   (normal: 55%)\n  DatabaseConnections   498 / 500\n  ReadIOPS              low\napp logs:\n  ERROR canceling statement due to statement timeout\n  ERROR HikariPool-1 - Connection is not available, request timed out after 30000ms\ndeploy log:\n  [migrate] ALTER TABLE orders ADD COLUMN gift_note text;   ... (still running)",
      choices: [
        { label: { en: "Check pg_stat_activity for who is blocking whom", he: "לבדוק ב-pg_stat_activity מי חוסם את מי" }, next: "s2", score: 20, feedback: { en: "Right instinct: CPU dropped while connections maxed out on one table — that's a lock queue, not load.", he: "אינסטינקט נכון: ה-CPU ירד בזמן שה-connections בתקרה על טבלה אחת — זה תור locks, לא עומס." } },
        { label: { en: "Scale the DB to a bigger instance class", he: "להגדיל את ה-DB ל-instance class גדול יותר" }, next: "s1b", score: 0, feedback: { en: "CPU is at 14%. Resizing triggers a failover and doesn't remove whatever is holding the lock.", he: "ה-CPU ב-14%. שינוי גודל גורם ל-failover ולא מסיר את מה שמחזיק את ה-lock." } },
        { label: { en: "Restart all the app pods to free connections", he: "לעשות restart לכל ה-pods של האפליקציה כדי לשחרר connections" }, next: "s1b", score: 0, feedback: { en: "New pods open new connections that immediately queue behind the same lock.", he: "Pods חדשים פותחים connections חדשים שמיד נעמדים בתור מאחורי אותו lock." } }
      ]
    },
    s1b: {
      text: {
        en: "14:09. Things got worse. The resize/restart churned every connection, and within seconds the new ones were stuck again. Checkout has been down 7 minutes and the incident channel is filling up. You decide to actually look inside the database.",
        he: "14:09. המצב החמיר. ה-resize/restart ניער את כל ה-connections, ותוך שניות החדשים שוב נתקעו. ה-checkout למטה כבר 7 דקות וערוץ ה-incident מתמלא. אתה מחליט סוף סוף להסתכל בתוך ה-DB."
      },
      choices: [
        { label: { en: "Query pg_stat_activity with pg_blocking_pids", he: "להריץ query על pg_stat_activity עם pg_blocking_pids" }, next: "s2", score: 5, feedback: { en: "Better late than never — always look before you act.", he: "מוטב מאוחר מאשר אף פעם — תמיד מסתכלים לפני שפועלים." } },
        { label: { en: "Reboot the database", he: "לעשות reboot ל-DB" }, next: "lose", score: 0, feedback: { en: "A reboot kills everything, comes back with a cold cache, and the deploy pipeline retries the same migration into the same trap.", he: "Reboot הורג הכול, חוזר עם cache קר, וה-pipeline של ה-deploy מנסה שוב את אותו migration לתוך אותה מלכודת." } }
      ]
    },
    s2: {
      text: {
        en: "You run the blocking-tree query. The picture is clear.",
        he: "אתה מריץ את ה-query של עץ החסימות. התמונה ברורה."
      },
      data: "  pid  | blocked_by |        state        | wait_event      | xact_age | query\n-------+------------+---------------------+-----------------+----------+---------------------------------------------\n  7731 | {}         | idle in transaction | ClientRead      | 01:12:40 | SELECT o.*, c.* FROM orders o JOIN customers c ...\n  9120 | {7731}     | active              | Lock:relation   | 00:03:02 | ALTER TABLE orders ADD COLUMN gift_note text\n  9133 | {9120}     | active              | Lock:relation   | 00:02:59 | SELECT * FROM orders WHERE id = $1\n  9141 | {9120}     | active              | Lock:relation   | 00:02:58 | INSERT INTO orders (customer_id, total, ...)\n  ... 471 more rows with blocked_by = {9120}\n\nusename for 7731: analytics_ro   application_name: jupyter-notebook",
      choices: [
        { label: { en: "Cancel the ALTER (pid 9120) first to drain the queue", he: "קודם לבטל את ה-ALTER (pid 9120) כדי לרוקן את התור" }, next: "s3", score: 20, feedback: { en: "Fastest relief: the 471 queries aren't waiting for 7731 — they're waiting behind the ALTER. Cancel it and they all proceed.", he: "ההקלה הכי מהירה: 471 ה-queries לא מחכים ל-7731 — הם מחכים מאחורי ה-ALTER. מבטלים אותו וכולם ממשיכים." } },
        { label: { en: "Terminate the idle-in-transaction session (pid 7731)", he: "להרוג את ה-session שתקוע idle in transaction (pid 7731)" }, next: "s3b", score: 10, feedback: { en: "This also unblocks things — the ALTER gets its lock and runs in 1 ms — but you're letting a migration run mid-incident without understanding it. Cancelling the ALTER is the more controlled move.", he: "גם זה משחרר — ה-ALTER מקבל את ה-lock ורץ ב-1 ms — אבל אתה נותן ל-migration לרוץ באמצע incident בלי להבין אותו. ביטול ה-ALTER הוא המהלך המבוקר יותר." } },
        { label: { en: "Terminate all 471 waiting queries", he: "להרוג את כל 471 ה-queries שמחכים" }, next: "s1b", score: 0, feedback: { en: "They're victims, not the cause. The app reconnects and they queue behind the same ALTER within a second.", he: "הם קורבנות, לא הסיבה. האפליקציה מתחברת מחדש והם נעמדים בתור מאחורי אותו ALTER תוך שנייה." } }
      ]
    },
    s3: {
      text: {
        en: "SELECT pg_cancel_backend(9120); — within 2 seconds connections drop from 498 to 140 and checkout recovers. The deploy's migration step failed (good: the app version that needs the column didn't roll out). But pid 7731 is still idle in transaction, 72 minutes old.",
        he: "SELECT pg_cancel_backend(9120); — תוך 2 שניות ה-connections יורדים מ-498 ל-140 וה-checkout מתאושש. שלב ה-migration ב-deploy נכשל (טוב: גרסת האפליקציה שצריכה את העמודה לא עלתה). אבל pid 7731 עדיין idle in transaction, בן 72 דקות."
      },
      choices: [
        { label: { en: "Terminate 7731, tell the analyst, then retry the migration with lock_timeout and retries", he: "להרוג את 7731, לעדכן את האנליסט, ואז לנסות שוב את ה-migration עם lock_timeout ו-retries" }, next: "s4", score: 20, feedback: { en: "Remove the root cause, then make the migration safe to retry.", he: "מסירים את סיבת השורש, ואז הופכים את ה-migration לבטוח לניסיון חוזר." } },
        { label: { en: "Just re-run the deploy as-is now that the queue is empty", he: "פשוט להריץ שוב את ה-deploy כמו שהוא, עכשיו שהתור ריק" }, next: "lose", score: 0, feedback: { en: "7731 is still holding ACCESS SHARE. The ALTER queues behind it again and checkout goes down a second time.", he: "7731 עדיין מחזיק ACCESS SHARE. ה-ALTER שוב נעמד בתור מאחוריו וה-checkout נופל בפעם השנייה." } }
      ]
    },
    s3b: {
      text: {
        en: "SELECT pg_terminate_backend(7731); — the ALTER grabs its lock, finishes in 2 ms, and the queue drains. Checkout recovers at 14:06. It worked, but the deploy continues rolling out automatically while you're still investigating.",
        he: "SELECT pg_terminate_backend(7731); — ה-ALTER תופס את ה-lock, מסיים ב-2 ms, והתור מתרוקן. ה-checkout מתאושש ב-14:06. זה עבד, אבל ה-deploy ממשיך להתגלגל אוטומטית בזמן שאתה עדיין חוקר."
      },
      choices: [
        { label: { en: "Let it finish, then fix the process so it can't happen again", he: "לתת לו לסיים, ואז לתקן את התהליך כדי שזה לא יקרה שוב" }, next: "s4", score: 10, feedback: { en: "Fine outcome. Next time, cancel the DDL first so you choose when it runs.", he: "תוצאה סבירה. בפעם הבאה, קודם מבטלים את ה-DDL כדי שאתה תבחר מתי הוא ירוץ." } }
      ]
    },
    s4: {
      text: {
        en: "Service is healthy. Time to make sure this class of incident can't recur. What's the most important set of changes?",
        he: "השירות בריא. הזמן לוודא שסוג ה-incident הזה לא יחזור. מה סט השינויים הכי חשוב?"
      },
      data: "Postmortem timeline:\n  12:50  analyst opens notebook, runs SELECT in autocommit=off, goes to lunch\n  14:02  migration ALTER TABLE orders ... waits for ACCESS EXCLUSIVE\n  14:02+ every new query on orders queues behind the ALTER\n  14:05  ALTER cancelled -> recovery",
      choices: [
        { label: { en: "lock_timeout + retry in every migration, idle_in_transaction_session_timeout on all roles, analytics on a replica, a migration linter in CI", he: "lock_timeout + retry בכל migration, idle_in_transaction_session_timeout על כל ה-roles, analytics על replica, ו-migration linter ב-CI" }, next: "win", score: 20, feedback: { en: "Defense in depth: the DDL fails fast, forgotten transactions die automatically, humans stop touching the primary, and CI rejects unsafe migrations.", he: "הגנה בשכבות: ה-DDL נכשל מהר, transactions שנשכחו מתות אוטומטית, בני אדם מפסיקים לגעת ב-primary, וה-CI דוחה migrations לא בטוחים." } },
        { label: { en: "Only run migrations at 3 AM from now on", he: "מעכשיו להריץ migrations רק ב-3 בלילה" }, next: "lose", score: 0, feedback: { en: "A forgotten transaction or a nightly batch job holds locks at 3 AM too — and now nobody is awake to notice.", he: "Transaction שנשכחה או batch job לילי מחזיקים locks גם ב-3 בלילה — ועכשיו אף אחד לא ער כדי לשים לב." } },
        { label: { en: "Raise max_connections to 2000 so there's headroom", he: "להעלות את max_connections ל-2000 כדי שיהיה מרווח" }, next: "lose", score: 0, feedback: { en: "More connections just means more queries piled up behind the same lock, plus more memory pressure.", he: "יותר connections זה פשוט יותר queries שנערמים מאחורי אותו lock, ועוד לחץ על הזיכרון." } }
      ]
    },
    win: {
      text: {
        en: "Resolved in 3 minutes of impact. The migration was re-run with SET lock_timeout = '3s' in a retry loop and succeeded on the second attempt. idle_in_transaction_session_timeout = 60s is now set for every role, the analytics team uses a read replica, and squawk in CI blocks any migration without lock_timeout. Lesson: a fast DDL is only safe if it can't wait.",
        he: "נפתר עם 3 דקות השפעה. ה-migration הורץ שוב עם SET lock_timeout = '3s' בלולאת retry והצליח בניסיון השני. idle_in_transaction_session_timeout = 60s מוגדר עכשיו לכל role, צוות ה-analytics עובד על read replica, ו-squawk ב-CI חוסם כל migration בלי lock_timeout. הלקח: DDL מהיר בטוח רק אם הוא לא יכול לחכות."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "Checkout went down again (or never fully recovered). The root cause — a 70-minute idle-in-transaction session plus a DDL with no lock_timeout — is still in place. Lesson: in a lock pile-up, find the blocker tree first, cancel the waiting DDL, kill the idle root, and add timeouts so it can't recur.",
        he: "ה-checkout נפל שוב (או אף פעם לא התאושש לגמרי). סיבת השורש — session שתקוע idle in transaction 70 דקות ועוד DDL בלי lock_timeout — עדיין במקום. הלקח: בהצטברות locks, קודם מוצאים את עץ החוסמים, מבטלים את ה-DDL שמחכה, הורגים את ה-root שתקוע, ומוסיפים timeouts כדי שזה לא יחזור."
      },
      end: "lose"
    }
  },
  lessons: ["db-query-debugging", "db-operations", "staff-postgres-at-scale", "staff-zero-downtime-migrations"]
});
