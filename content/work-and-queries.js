/* The same questions in SQL, MongoDB and Elasticsearch side by side, and how tickets and product management work. */
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };
(function () {
const b = (en, he) => ({ en, he });
const pre = (s) => "<pre>" + s.trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;") + "</pre>";
const sec = (hEn, hHe, en, he) => ({ h: b(hEn, hHe), body: b(en, he) });
const G = (term, track, lesson, en, he) => INFRA.glossary.push({ term, track, lesson, def: b(en, he) });

const FILTER = pre(`
-- SQL
SELECT id, total FROM orders
WHERE status = 'paid' AND created_at >= '2026-12-01'
ORDER BY created_at DESC LIMIT 20;

// MongoDB
db.orders.find({ status: "paid", created_at: { $gte: ISODate("2026-12-01") } },
               { total: 1 }).sort({ created_at: -1 }).limit(20)

# Elasticsearch
GET orders/_search
{ "size": 20, "sort": [{ "created_at": "desc" }],
  "query": { "bool": { "filter": [
    { "term":  { "status": "paid" } },
    { "range": { "created_at": { "gte": "2026-12-01" } } } ] } } }`);
const INDEXES = pre(`
-- SQL
CREATE INDEX CONCURRENTLY orders_status_created ON orders (status, created_at DESC);

// MongoDB
db.orders.createIndex({ status: 1, created_at: -1 })

# Elasticsearch: every field is indexed when you define its type
PUT orders
{ "mappings": { "properties": {
    "status":     { "type": "keyword" },
    "created_at": { "type": "date" },
    "total":      { "type": "scaled_float", "scaling_factor": 100 },
    "note":       { "type": "text" } } } }`);
const LATEST = pre(`
-- SQL: the latest order of each customer
SELECT * FROM (
  SELECT o.*, ROW_NUMBER() OVER (PARTITION BY customer_id
                                 ORDER BY created_at DESC, id DESC) AS rn
  FROM orders o) t
WHERE rn = 1;

// MongoDB 5.0 and later
db.orders.aggregate([
  { $setWindowFields: { partitionBy: "$customer_id", sortBy: { created_at: -1 },
      output: { rn: { $documentNumber: {} } } } },
  { $match: { rn: 1 } } ])

# Elasticsearch
GET orders/_search
{ "query": { "match_all": {} }, "collapse": { "field": "customer_id" },
  "sort": [{ "created_at": "desc" }] }`);
const RANKS = pre(`
score   ROW_NUMBER   RANK   DENSE_RANK
 95         1          1        1
 90         2          2        2
 90         3          2        2
 80         4          4        3`);
const GROUP = pre(`
-- SQL
SELECT status, count(*), sum(total) FROM orders GROUP BY status;

// MongoDB
db.orders.aggregate([{ $group: { _id: "$status", n: { $sum: 1 }, sum: { $sum: "$total" } } }])

# Elasticsearch
GET orders/_search
{ "size": 0, "aggs": { "by_status": { "terms": { "field": "status" },
    "aggs": { "sum": { "sum": { "field": "total" } } } } } }`);

INFRA.lessons.push({
  id: "db-three-ways", track: "data", order: 73, icon: "🔀", level: 2, minutes: 12,
  title: b("One Question, Three Databases: SQL, MongoDB and Elasticsearch Side by Side", "שאלה אחת, שלושה DBs: SQL, MongoDB ו-Elasticsearch זה מול זה"),
  tldr: b("All three can filter, sort, group and take the latest row for each customer. They differ in what is easy: SQL joins and keeps money correct, MongoDB reads a whole nested object in one go, and Elasticsearch finds words and ranks them. Keep the truth in one of the first two, and feed Elasticsearch a copy.",
          "שלושתם יודעים לסנן, למיין, לקבץ ולקחת את השורה האחרונה של כל לקוח. ההבדל הוא במה שקל: SQL עושה joins ושומר על כסף נכון, MongoDB קורא אובייקט מקונן שלם בפעם אחת, ו-Elasticsearch מוצא מילים ומדרג אותן. שומרים את האמת באחד משני הראשונים, ומזינים ל-Elasticsearch עותק."),
  analogy: b("SQL is an accountant's ledger: each fact once, and everything adds up. MongoDB is a folder per customer with all the papers inside. Elasticsearch is the index at the end of a book: very quick to find a word, but the book is somewhere else.",
             "SQL הוא ספר חשבונות: כל עובדה פעם אחת, והכול מסתדר. MongoDB הוא תיקייה לכל לקוח עם כל הניירות בפנים. Elasticsearch הוא המפתח בסוף ספר: מוצא מילה מהר מאוד, אבל הספר עצמו במקום אחר."),
  sections: [
    sec("Filter, sort, take 20", "לסנן, למיין, לקחת 20",
      `${FILTER}<p>The idea is the same. In Elasticsearch use <code>filter</code> for yes-or-no conditions, as it can be cached and has no score. Use <code>must</code> with <code>match</code> for text that should be ranked.</p>`,
      `${FILTER}<p>הרעיון זהה. ב-Elasticsearch משתמשים ב-<code>filter</code> לתנאים של כן או לא, כי אפשר לשמור אותו ב-cache ואין לו ציון. לטקסט שצריך דירוג משתמשים ב-<code>must</code> עם <code>match</code>.</p>`),
    sec("The index that makes it fast", "האינדקס שהופך את זה למהיר",
      `${INDEXES}<p>The rule for column order works in SQL and in MongoDB: <strong>equality, sort, range</strong>. First the fields you compare with <code>=</code>, then the sort field, then ranges. Here the sort and the range are the same field, so two columns are enough.</p><table><tr><th>Query</th><th>Uses the index (status, created_at)?</th></tr><tr><td>status = and created_at &gt;</td><td>Yes, fully</td></tr><tr><td>status = only</td><td>Yes</td></tr><tr><td>created_at &gt; only</td><td>Poorly or not at all: the first column is missing</td></tr></table><table><tr><th></th><th>See what it did</th><th>Bad sign</th></tr><tr><td>Postgres</td><td><code>EXPLAIN (ANALYZE, BUFFERS)</code></td><td>Seq Scan on a large table for a few rows</td></tr><tr><td>MongoDB</td><td><code>.explain("executionStats")</code></td><td>COLLSCAN, or docsExamined far above nReturned</td></tr><tr><td>Elasticsearch</td><td><code>"profile": true</code></td><td>A leading wildcard such as <code>*abc</code></td></tr></table>`,
      `${INDEXES}<p>הכלל לסדר העמודות עובד גם ב-SQL וגם ב-MongoDB: <strong>שוויון, מיון, טווח</strong>. קודם השדות שמשווים עם <code>=</code>, אחר כך שדה המיון, ובסוף הטווחים. כאן המיון והטווח הם אותו שדה, ולכן שתי עמודות מספיקות.</p><table><tr><th>שאילתה</th><th>משתמשת באינדקס (status, created_at)?</th></tr><tr><td>status = וגם created_at &gt;</td><td>כן, במלואו</td></tr><tr><td>רק status =</td><td>כן</td></tr><tr><td>רק created_at &gt;</td><td>גרוע או בכלל לא: העמודה הראשונה חסרה</td></tr></table><table><tr><th></th><th>איך רואים מה קרה</th><th>סימן רע</th></tr><tr><td>Postgres</td><td><code>EXPLAIN (ANALYZE, BUFFERS)</code></td><td>Seq Scan על טבלה גדולה בשביל כמה שורות</td></tr><tr><td>MongoDB</td><td><code>.explain("executionStats")</code></td><td>COLLSCAN, או docsExamined הרבה מעל nReturned</td></tr><tr><td>Elasticsearch</td><td><code>"profile": true</code></td><td>wildcard בהתחלה, כמו <code>*abc</code></td></tr></table>`),
    sec("The latest row per customer: ROW_NUMBER and friends", "השורה האחרונה של כל לקוח: ROW_NUMBER וחבריו",
      `${LATEST}<p>The three ranking functions differ only when two rows tie:</p>${RANKS}<table><tr><th>You want</th><th>Use</th></tr><tr><td>Exactly one row for each group, or removing duplicates</td><td>ROW_NUMBER, with a tie-breaker such as the id</td></tr><tr><td>Places in a competition, with a gap after a tie</td><td>RANK</td></tr><tr><td>The three highest prices, with all products that have them</td><td>DENSE_RANK</td></tr><tr><td>The change from the previous row</td><td>LAG</td></tr></table><p>You can't write <code>WHERE rn = 1</code> in the same SELECT, as WHERE runs before window functions. That's why there is an outer query.</p>`,
      `${LATEST}<p>שלוש פונקציות הדירוג שונות רק כששתי שורות שוות:</p>${RANKS}<table><tr><th>מה רוצים</th><th>במה משתמשים</th></tr><tr><td>בדיוק שורה אחת לכל קבוצה, או הסרת כפילויות</td><td>ROW_NUMBER, עם שובר שוויון כמו ה-id</td></tr><tr><td>מקומות בתחרות, עם רווח אחרי תיקו</td><td>RANK</td></tr><tr><td>שלושת המחירים הגבוהים, עם כל המוצרים שיש להם אותם</td><td>DENSE_RANK</td></tr><tr><td>ההפרש מהשורה הקודמת</td><td>LAG</td></tr></table><p>אי אפשר לכתוב <code>WHERE rn = 1</code> באותו SELECT, כי WHERE רץ לפני ה-window functions. לכן יש שאילתה חיצונית.</p>`),
    sec("Group and count", "לקבץ ולספור",
      `${GROUP}<p>Be careful with Elasticsearch here. A <code>terms</code> aggregation returns the top 10 groups by default, and with several shards the counts may be approximate. Fine for a dashboard and wrong for an invoice.</p>`,
      `${GROUP}<p>צריך להיזהר כאן עם Elasticsearch. aggregation מסוג <code>terms</code> מחזיר כברירת מחדל את 10 הקבוצות הגדולות, ועם כמה shards הספירות יכולות להיות מקורבות. זה בסדר לדשבורד, ושגוי לחשבונית.</p>`),
    sec("Choose, and combine", "לבחור ולשלב",
      `<table><tr><th>Need</th><th>First choice</th></tr><tr><td>Orders, payments, anything with rules between tables</td><td>SQL</td></tr><tr><td>An object that is read whole and differs in shape, such as a product catalogue</td><td>MongoDB, or <code>jsonb</code> in Postgres</td></tr><tr><td>A search box, typos, ranking, searching logs</td><td>Elasticsearch or OpenSearch</td></tr><tr><td>Not sure</td><td>Postgres. It does a decent job of all three up to a good size.</td></tr></table>${pre(`
app -> Postgres  (the truth)
          |
          '-- CDC or outbox --> Kafka --> indexer --> Elasticsearch  (a copy, 1-2 s behind)`)}<p>Don't write to both from the app. One of the two writes will fail one day, and they'll drift apart with nobody noticing. With a copy you can always delete the index and build it again.</p>`,
      `<table><tr><th>צורך</th><th>בחירה ראשונה</th></tr><tr><td>הזמנות, תשלומים, כל דבר עם כללים בין טבלאות</td><td>SQL</td></tr><tr><td>אובייקט שנקרא בשלמותו ומשתנה במבנה, כמו קטלוג מוצרים</td><td>MongoDB, או <code>jsonb</code> ב-Postgres</td></tr><tr><td>תיבת חיפוש, שגיאות הקלדה, דירוג, חיפוש בלוגים</td><td>Elasticsearch או OpenSearch</td></tr><tr><td>לא בטוח</td><td>Postgres. הוא עושה עבודה סבירה בשלושתם עד גודל לא קטן.</td></tr></table>${pre(`
app -> Postgres  (the truth)
          |
          '-- CDC or outbox --> Kafka --> indexer --> Elasticsearch  (a copy, 1-2 s behind)`)}<p>לא כותבים לשניהם מהאפליקציה. יום אחד אחת משתי הכתיבות תיכשל, והם יתרחקו זה מזה בלי שאף אחד ישים לב. כשיש עותק, תמיד אפשר למחוק את האינדקס ולבנות אותו מחדש.</p>`)
  ],
  handsOn: [
    { cmd: "psql -c \"EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE status='paid' ORDER BY created_at DESC LIMIT 20\"", what: b("Index Scan without a Sort step means that the index also gives the order.", "Index Scan בלי שלב Sort אומר שהאינדקס נותן גם את הסדר.") },
    { cmd: "mongosh --eval 'db.orders.find({status:\"paid\"}).explain(\"executionStats\").executionStats'", what: b("Compare totalDocsExamined with nReturned.", "משווים את totalDocsExamined עם nReturned.") },
    { cmd: "curl -s 'localhost:9200/_cat/indices?v&s=store.size:desc'", what: b("Elasticsearch: health, documents and size of each index.", "ב-Elasticsearch: מצב, מספר מסמכים וגודל של כל אינדקס.") }
  ],
  mnemonic: b("Ledger, folder, book index. The truth lives in one.", "ספר חשבונות, תיקייה, מפתח של ספר. האמת גרה באחד."),
  pitfalls: [
    b("A <code>term</code> query on a <code>text</code> field. The text was split and lowercased, so \"Paid\" never matches. Use a <code>keyword</code> field for exact values.", "שאילתת <code>term</code> על שדה <code>text</code>. הטקסט פוצל והפך לאותיות קטנות, ולכן \"Paid\" אף פעם לא מתאים. לערכים מדויקים משתמשים בשדה <code>keyword</code>."),
    b("ROW_NUMBER without a tie-breaker. Two orders in the same second, and each run picks a different one.", "ROW_NUMBER בלי שובר שוויון. שתי הזמנות באותה שנייה, וכל הרצה בוחרת אחרת."),
    b("An array that grows forever in a MongoDB document. The limit is 16 MB, and it gets slow long before that. Use a separate collection.", "מערך שגדל לנצח בתוך מסמך של MongoDB. המגבלה היא 16 MB, והוא נעשה איטי הרבה לפני כן. משתמשים ב-collection נפרד."),
    b("An index for every column. Each write updates all of them.", "אינדקס לכל עמודה. כל כתיבה מעדכנת את כולם.")
  ],
  interview: [
    { q: b("Find the second highest salary in each department.", "מצא את המשכורת השנייה בגובהה בכל מחלקה."), a: b("DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC) in a subquery, then keep rank 2. DENSE_RANK, because with ties at the top ROW_NUMBER would return the highest salary again and RANK would skip 2. I'd ask what to return when a department has one salary only.", "משתמשים ב-<code>DENSE_RANK() OVER (PARTITION BY department_id ORDER BY salary DESC)</code> בשאילתה פנימית, ומשאירים דירוג 2. דווקא DENSE_RANK, כי כשיש תיקו בראש ROW_NUMBER היה מחזיר שוב את המשכורת הגבוהה ו-RANK היה מדלג על 2. כדאי לשאול מה להחזיר כשבמחלקה יש רק משכורת אחת.") },
    { q: b("Why not use Elasticsearch as the main database?", "למה לא להשתמש ב-Elasticsearch בתור ה-DB הראשי?"), a: b("It has no transactions across documents and no constraints, a new document is visible to search only after a refresh (one second by default), and changing a field's type needs a full reindex. It's built to be rebuilt from a source, so keep the source elsewhere.", "אין בו transactions בין מסמכים ואין constraints, מסמך חדש נראה בחיפוש רק אחרי refresh (שנייה כברירת מחדל), ושינוי סוג של שדה דורש reindex מלא. הוא בנוי כך שאפשר לבנות אותו מחדש ממקור, ולכן שומרים את המקור במקום אחר.") }
  ],
  quiz: [
    { q: b("Scores 90, 90, 80. What does RANK give to 80?", "הציונים 90, 90, 80. מה RANK נותן ל-80?"), options: [b("1", "1"), b("2", "2"), b("3", "3"), b("4", "4")], answer: 2, explain: b("Two rows share place 1, so the next place is 3. DENSE_RANK would give 2.", "שתי שורות חולקות את מקום 1, ולכן הבא הוא 3. DENSE_RANK היה נותן 2.") },
    { q: b("An index on (status, created_at). Which query can't use it well?", "אינדקס על (status, created_at). איזו שאילתה לא יכולה לנצל אותו טוב?"), options: [b("status = 'paid'", "status = 'paid'"), b("created_at > yesterday only", "רק created_at > אתמול"), b("status = 'paid' and created_at > yesterday", "status = 'paid' וגם created_at > אתמול"), b("status = 'paid' ordered by created_at", "status = 'paid' ממוין לפי created_at")], answer: 1, explain: b("The first column of the index is missing from the condition.", "העמודה הראשונה של האינדקס חסרה בתנאי.") },
    { q: b("How should Elasticsearch get its data?", "איך Elasticsearch צריך לקבל את הנתונים?"), options: [b("From changes in the main database", "מהשינויים ב-DB הראשי"), b("The app writes to both", "האפליקציה כותבת לשניהם"), b("Users upload it", "המשתמשים מעלים אותם"), b("From the cache", "מה-cache")], answer: 0, explain: b("One source of truth, and a copy that can be rebuilt.", "מקור אמת אחד, ועותק שאפשר לבנות מחדש.") }
  ],
  related: ["sql-window-functions", "db-indexes", "db-index-kinds", "db-mongodb", "db-search-engines", "algo-search-ranking"]
});

INFRA.lessons.push({
  id: "work-tickets-product", track: "mastery", order: 7, icon: "🎫", level: 1, minutes: 13,
  title: b("Tickets and Product Work: What a Product Manager Does and How to Write Work That Gets Done", "Tickets ועבודת מוצר: מה עושה product manager, ואיך כותבים משימה שבאמת נגמרת"),
  tldr: b("A product manager decides <em>what</em> is worth building and <em>why</em>. Engineering decides <em>how</em>, and says what it costs. A ticket is the contract between them: who has the problem, what will be different, and how we'll know that it's done. Most \"slow\" teams don't code slowly. Their tickets wait.",
          "product manager מחליט <em>מה</em> שווה לבנות ו<em>למה</em>. ההנדסה מחליטה <em>איך</em>, ואומרת כמה זה עולה. ticket הוא החוזה ביניהם: למי יש בעיה, מה ישתנה, ואיך נדע שזה גמור. רוב הצוותים ה\"איטיים\" לא כותבים קוד לאט. ה-tickets שלהם מחכים."),
  analogy: b("Building a house. The client says \"I want light in the morning\". The architect decides on a window in the east wall, and the builder says what it costs. If the request says only \"add a window\", you may get one that faces the neighbour's wall, exactly as ordered.",
             "בונים בית. הלקוח אומר \"אני רוצה אור בבוקר\". האדריכל מחליט על חלון בקיר המזרחי, והקבלן אומר כמה זה עולה. אם בבקשה כתוב רק \"להוסיף חלון\", אפשר לקבל חלון שפונה לקיר של השכן, בדיוק לפי ההזמנה."),
  sections: [
    sec("Who decides what", "מי מחליט מה",
      `<table><tr><th>Role</th><th>Owns</th><th>A typical question</th></tr><tr><td>Product manager (PM)</td><td>The problem, the priority, the result</td><td>\"Which customers lose money because of this?\"</td></tr><tr><td>Designer</td><td>How it feels to use</td><td>\"What does the user see when it fails?\"</td></tr><tr><td>Tech lead</td><td>The solution, the risks, the order of work</td><td>\"What can't we undo?\"</td></tr><tr><td>Engineering manager</td><td>People, and a pace they can keep</td><td>\"Who is overloaded?\"</td></tr><tr><td>Project or program manager</td><td>Dates and dependencies between teams</td><td>\"Who is waiting for whom?\"</td></tr></table><p>On a platform team the customers are other engineers, and often there's no PM. Then somebody on the team has to do that job: talk to users, say no, and measure adoption.</p>`,
      `<table><tr><th>תפקיד</th><th>על מה הוא אחראי</th><th>שאלה טיפוסית</th></tr><tr><td>Product manager (PM)</td><td>הבעיה, סדר העדיפויות, התוצאה</td><td>\"אילו לקוחות מפסידים כסף בגלל זה?\"</td></tr><tr><td>Designer</td><td>חוויית השימוש</td><td>\"מה המשתמש רואה כשזה נכשל?\"</td></tr><tr><td>Tech lead</td><td>הפתרון, הסיכונים, סדר העבודה</td><td>\"מה אי אפשר לבטל?\"</td></tr><tr><td>Engineering manager</td><td>אנשים, וקצב שאפשר להחזיק</td><td>\"מי עמוס מדי?\"</td></tr><tr><td>Project או program manager</td><td>תאריכים ותלויות בין צוותים</td><td>\"מי מחכה למי?\"</td></tr></table><p>בצוות platform הלקוחות הם מהנדסים אחרים, ולעיתים קרובות אין PM. אז מישהו בצוות צריך לעשות את העבודה הזו: לדבר עם משתמשים, להגיד לא, ולמדוד שימוש.</p>`),
    sec("A ticket that works", "ticket שעובד",
      `${pre(`
BAD    "Improve deploy performance"

GOOD   Deploys of the api service take 22 minutes, so teams batch changes
       and hotfixes are late (3 times in November).

       Result:  from merge to production in under 10 minutes, 95% of the time
       Done when:
         - the pipeline dashboard shows p95 < 10 min for 5 working days
         - a rollback still works, tested once
         - the runbook has the new steps
       Not included: other services, changing the CI vendor
       Notes: image build is 14 of the 22 minutes (link)`)}<p>Four parts: the problem with a number, the result, how we check it, and what's <strong>not</strong> included. The solution belongs in the notes, as a suggestion.</p><table><tr><th>Type</th><th>Meaning</th><th>Size</th></tr><tr><td>Epic</td><td>A goal with several tickets</td><td>Weeks</td></tr><tr><td>Story</td><td>Something that a user will notice</td><td>1–3 days</td></tr><tr><td>Task</td><td>Work that the user doesn't see</td><td>1–3 days</td></tr><tr><td>Bug</td><td>It worked or should have: steps, expected, actual</td><td>By severity</td></tr><tr><td>Spike</td><td>A question to answer, with a time limit</td><td>Up to 2 days, and the result is a decision</td></tr></table><p>If it takes over three days, split it by something that works on its own (\"for one customer first\") and not by layer (\"backend\", \"frontend\").</p>`,
      `${pre(`
BAD    "Improve deploy performance"

GOOD   Deploys of the api service take 22 minutes, so teams batch changes
       and hotfixes are late (3 times in November).

       Result:  from merge to production in under 10 minutes, 95% of the time
       Done when:
         - the pipeline dashboard shows p95 < 10 min for 5 working days
         - a rollback still works, tested once
         - the runbook has the new steps
       Not included: other services, changing the CI vendor
       Notes: image build is 14 of the 22 minutes (link)`)}<p>ארבעה חלקים: הבעיה עם מספר, התוצאה, איך בודקים אותה, ומה <strong>לא</strong> כלול. הפתרון שייך להערות, בתור הצעה.</p><table><tr><th>סוג</th><th>משמעות</th><th>גודל</th></tr><tr><td>Epic</td><td>מטרה עם כמה tickets</td><td>שבועות</td></tr><tr><td>Story</td><td>משהו שמשתמש ישים לב אליו</td><td>1–3 ימים</td></tr><tr><td>Task</td><td>עבודה שהמשתמש לא רואה</td><td>1–3 ימים</td></tr><tr><td>Bug</td><td>זה עבד או היה אמור לעבוד: צעדים, מה ציפינו, מה קרה</td><td>לפי חומרה</td></tr><tr><td>Spike</td><td>שאלה שצריך לענות עליה, עם מגבלת זמן</td><td>עד יומיים, והתוצאה היא החלטה</td></tr></table><p>אם זה לוקח יותר משלושה ימים, מפצלים לפי משהו שעובד בפני עצמו (\"קודם ללקוח אחד\") ולא לפי שכבה (\"backend\", \"frontend\").</p>`),
    sec("What comes first?", "מה קודם?",
      `<p><strong>RICE</strong> is a simple way to compare: reach × impact × confidence ÷ effort.</p><table><tr><th>Idea</th><th>Reach a month</th><th>Impact</th><th>Confidence</th><th>Effort, weeks</th><th>Score</th></tr><tr><td>Faster deploys</td><td>40 engineers</td><td>2</td><td>80%</td><td>2</td><td><strong>32</strong></td></tr><tr><td>New portal</td><td>60</td><td>2</td><td>50%</td><td>10</td><td><strong>6</strong></td></tr><tr><td>Fix flaky tests</td><td>40</td><td>1</td><td>100%</td><td>1</td><td><strong>40</strong></td></tr></table><p>The number isn't the truth. Its value is in the argument that it starts: \"why do you think that 60 people will use the portal?\" Deadlines by law, security holes and outages don't go through the table.</p><p>Severity and priority are different. <strong>Severity</strong> is how bad it is, and <strong>priority</strong> is when we fix it. A typo in the company name on the home page: low severity, high priority.</p>`,
      `<p><strong>RICE</strong> הוא דרך פשוטה להשוות: כמה אנשים × השפעה × ביטחון ÷ מאמץ.</p><table><tr><th>רעיון</th><th>אנשים בחודש</th><th>השפעה</th><th>ביטחון</th><th>מאמץ בשבועות</th><th>ציון</th></tr><tr><td>Deploy מהיר יותר</td><td>40 מהנדסים</td><td>2</td><td>80%</td><td>2</td><td><strong>32</strong></td></tr><tr><td>פורטל חדש</td><td>60</td><td>2</td><td>50%</td><td>10</td><td><strong>6</strong></td></tr><tr><td>תיקון טסטים לא יציבים</td><td>40</td><td>1</td><td>100%</td><td>1</td><td><strong>40</strong></td></tr></table><p>המספר הוא לא האמת. הערך שלו הוא בוויכוח שהוא פותח: \"למה אתה חושב ש-60 אנשים ישתמשו בפורטל?\" תאריכים שבחוק, חורי אבטחה והשבתות לא עוברים דרך הטבלה.</p><p>חומרה ועדיפות הן שני דברים. <strong>Severity</strong> היא כמה זה גרוע, ו-<strong>priority</strong> היא מתי מתקנים. שגיאת כתיב בשם החברה בדף הבית: חומרה נמוכה, עדיפות גבוהה.</p>`),
    sec("Scrum, Kanban, and where the time goes", "Scrum, Kanban, ולאן הולך הזמן",
      `<table><tr><th></th><th>Scrum</th><th>Kanban</th></tr><tr><td>Rhythm</td><td>Sprints, usually two weeks</td><td>Continuous</td></tr><tr><td>Limit</td><td>What fits in a sprint</td><td>The number of open items in each column (WIP)</td></tr><tr><td>Fits</td><td>Product features with a plan</td><td>Operations, support, platform: work that arrives by surprise</td></tr></table><p><strong>Little's Law</strong> explains why starting less finishes more:</p>${pre(`
average time per ticket = open tickets / tickets finished per day
12 open / 1.5 a day = 8 days
 6 open / 1.5 a day = 4 days        same people, same speed`)}<p>Measure a ticket from start to end. Often it's one day of work and six of waiting: for review, for an answer, for another team. Fix the waiting first.</p><p>A team with on-call should plan for about 70% of its time. The rest comes by itself.</p>`,
      `<table><tr><th></th><th>Scrum</th><th>Kanban</th></tr><tr><td>קצב</td><td>Sprints, בדרך כלל שבועיים</td><td>רציף</td></tr><tr><td>מגבלה</td><td>מה שנכנס ל-sprint</td><td>מספר הפריטים הפתוחים בכל עמודה (WIP)</td></tr><tr><td>מתאים ל</td><td>פיצ'רים במוצר עם תוכנית</td><td>Operations, תמיכה, platform: עבודה שמגיעה בהפתעה</td></tr></table><p><strong>חוק ליטל</strong> מסביר למה כשמתחילים פחות מסיימים יותר:</p>${pre(`
average time per ticket = open tickets / tickets finished per day
12 open / 1.5 a day = 8 days
 6 open / 1.5 a day = 4 days        same people, same speed`)}<p>מודדים ticket מההתחלה ועד הסוף. לעיתים קרובות זה יום אחד של עבודה ושישה של המתנה: ל-review, לתשובה, לצוות אחר. מתקנים קודם את ההמתנה.</p><p>צוות עם on-call צריך לתכנן בערך 70% מהזמן שלו. השאר מגיע לבד.</p>`),
    sec("Talking to a product manager", "לדבר עם product manager",
      `<table><tr><th>Instead of</th><th>Say</th></tr><tr><td>\"We have to refactor the queue.\"</td><td>\"Each month the queue stops for an hour and about 300 orders are late. Two weeks of work end that.\"</td></tr><tr><td>\"That's impossible.\"</td><td>\"In two weeks you can have A. With B it's six. Which one matters?\"</td></tr><tr><td>\"It'll take a month.\"</td><td>\"Between three and six weeks. The unknown is the vendor's API, and I'll know more on Thursday.\"</td></tr><tr><td>\"It's done.\"</td><td>\"It's live for 10% of users, and errors haven't changed.\"</td></tr></table><p>When a new request comes in the middle, don't just say yes or no. Show the list and ask: \"what goes out instead?\"</p>`,
      `<table><tr><th>במקום</th><th>אומרים</th></tr><tr><td>\"חייבים לעשות refactor לתור.\"</td><td>\"כל חודש התור נעצר לשעה, ובערך 300 הזמנות מתעכבות. שבועיים של עבודה מסיימים את זה.\"</td></tr><tr><td>\"זה בלתי אפשרי.\"</td><td>\"בשבועיים אפשר לקבל את A. עם B זה שישה. מה חשוב יותר?\"</td></tr><tr><td>\"זה ייקח חודש.\"</td><td>\"בין שלושה לשישה שבועות. מה שלא ידוע הוא ה-API של הספק, וביום חמישי אדע יותר.\"</td></tr><tr><td>\"זה גמור.\"</td><td>\"זה באוויר אצל 10% מהמשתמשים, וכמות השגיאות לא השתנתה.\"</td></tr></table><p>כשמגיעה בקשה חדשה באמצע, לא עונים רק כן או לא. מראים את הרשימה ושואלים: \"מה יוצא במקומה?\"</p>`)
  ],
  handsOn: [
    { cmd: "project = PLAT AND statusCategory = \"In Progress\" AND updated <= -5d ORDER BY updated ASC", what: b("Jira search (JQL): work that started and hasn't moved for five days.", "חיפוש ב-Jira (JQL): עבודה שהתחילה ולא זזה חמישה ימים.") },
    { cmd: "gh issue list --label bug --state open --json number,title,createdAt --jq 'sort_by(.createdAt)[:10][] | \"\\(.number) \\(.createdAt[:10]) \\(.title)\"'", what: b("The ten oldest open bugs in a GitHub repo. Fix them or close them honestly.", "עשרת הבאגים הפתוחים הישנים ביותר ב-repo של GitHub. מתקנים אותם, או סוגרים ביושר.") }
  ],
  mnemonic: b("Problem, result, proof, limits. Then the how.", "בעיה, תוצאה, הוכחה, גבולות. ורק אז איך."),
  pitfalls: [
    b("A backlog with 600 items. Nobody reads it. Close what hasn't moved for six months. If it matters, it'll come back.", "backlog עם 600 פריטים. אף אחד לא קורא אותו. סוגרים מה שלא זז חצי שנה. אם זה חשוב, זה יחזור."),
    b("Measuring people by story points. Points grow and work doesn't. Use them to plan inside one team only.", "למדוד אנשים לפי story points. הנקודות גדלות והעבודה לא. משתמשים בהן רק לתכנון בתוך צוות אחד."),
    b("\"Almost done\" for a week. Show something that works, even for one case, every two days.", "\"כמעט גמור\" במשך שבוע. מראים משהו שעובד, אפילו למקרה אחד, כל יומיים."),
    b("Decisions made in chat and not in the ticket. In a month nobody knows why.", "החלטות שמתקבלות בצ'אט ולא ב-ticket. אחרי חודש אף אחד לא יודע למה.")
  ],
  interview: [
    { q: b("The product manager wants a feature, and you know that the system needs stabilising first. What do you do?", "ה-product manager רוצה פיצ'ר, ואתה יודע שקודם צריך לייצב את המערכת. מה עושים?"), a: b("I bring numbers in their terms: how many incidents, how many hours and orders lost, and the chance that the new feature makes it worse. Then I offer options and not a veto: a small stabilising step first and the feature a week later, or both with a smaller scope. An SLO with an error budget agreed in advance makes this a rule and not an argument.", "מביאים מספרים במונחים שלו: כמה תקלות, כמה שעות והזמנות אבדו, ומה הסיכוי שהפיצ'ר יחמיר את המצב. אחר כך מציעים אפשרויות ולא וטו: קודם צעד ייצוב קטן והפיצ'ר שבוע אחר כך, או שניהם בהיקף קטן יותר. SLO עם error budget שסוכם מראש הופך את זה לכלל ולא לוויכוח.") },
    { q: b("How do you estimate something that you've never done?", "איך מעריכים משהו שאף פעם לא עשית?"), a: b("With a range and the reason for it. I split off the unknown part as a spike of a day or two, look at how long similar work really took, and give a new estimate after the spike. I also say early when the estimate changes.", "עם טווח והסיבה לו. מפרידים את החלק הלא ידוע ל-spike של יום או יומיים, בודקים כמה זמן עבודה דומה לקחה באמת, ונותנים הערכה חדשה אחרי ה-spike. וגם אומרים מוקדם כשההערכה משתנה.") }
  ],
  quiz: [
    { q: b("12 tickets are open and the team finishes 2 a day. How long does a ticket take on average?", "12 tickets פתוחים והצוות מסיים 2 ביום. כמה זמן לוקח ticket בממוצע?"), options: [b("2 days", "יומיים"), b("6 days", "6 ימים"), b("12 days", "12 ימים"), b("24 days", "24 ימים")], answer: 1, explain: b("12 / 2 = 6. With 6 open it would be 3.", "12 חלקי 2 הם 6. עם 6 פתוחים זה היה 3.") },
    { q: b("What's missing in \"Add a cache to the API\"?", "מה חסר ב-\"להוסיף cache ל-API\"?"), options: [b("The programming language", "שפת התכנות"), b("A due date", "תאריך יעד"), b("The name of the PM", "השם של ה-PM"), b("The problem and how we know that it's solved", "הבעיה, ואיך נדע שהיא נפתרה")], answer: 3, explain: b("It's a solution without a problem. Perhaps one missing index is the real fix.", "זה פתרון בלי בעיה. אולי התיקון האמיתי הוא אינדקס אחד שחסר.") },
    { q: b("What's the output of a spike?", "מה התוצר של spike?"), options: [b("A decision or an answer", "החלטה או תשובה"), b("Production code", "קוד לפרודקשן"), b("A new team", "צוות חדש"), b("A longer backlog", "backlog ארוך יותר")], answer: 0, explain: b("It buys knowledge in a limited time. The code is normally thrown away.", "הוא קונה ידע בזמן מוגבל. את הקוד בדרך כלל זורקים.") }
  ],
  related: ["rel-error-budgets", "staff-tech-strategy", "staff-design-docs", "flow-commit-to-prod"]
});

G("RICE", "mastery", "work-tickets-product", "A score for comparing ideas: reach × impact × confidence ÷ effort.", "ציון להשוואת רעיונות: כמה אנשים × השפעה × ביטחון ÷ מאמץ.");
G("WIP limit", "mastery", "work-tickets-product", "A maximum number of items in progress. Fewer open items finish sooner.", "מספר מקסימלי של פריטים בעבודה. פחות פריטים פתוחים מסתיימים מהר יותר.");
G("Spike", "mastery", "work-tickets-product", "A short, time-limited investigation that ends in a decision.", "בדיקה קצרה עם מגבלת זמן, שמסתיימת בהחלטה.");
G("Acceptance criteria", "mastery", "work-tickets-product", "The checks that say when a ticket is really done.", "הבדיקות שאומרות מתי ticket באמת גמור.");
})();
