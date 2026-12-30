// Topics D: System design patterns catalog, Windows Server & Active Directory for infra engineers
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// 1. System Design Patterns Catalog
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "sd-patterns-catalog",
  track: "principal",
  order: 170,
  icon: "🧱",
  level: 3,
  minutes: 18,
  title: { en: "System Design Patterns Catalog", he: "קטלוג ה-patterns של System Design" },
  tldr: {
    en: "Every interview design is a remix of ~18 building blocks. Know each one's trigger (when it fits), its price (the trade-off you accept) and the designs where it shows up — then a new question becomes \"which blocks, and why\" instead of a blank whiteboard.",
    he: "כל שאלת design בראיון היא רמיקס של בערך 18 אבני בניין. אם אתה מכיר לכל אחת את הטריגר (מתי היא מתאימה), את המחיר (ה-trade-off שאתה מקבל על עצמך) ובאילו designs היא מופיעה — שאלה חדשה הופכת ל\"אילו אבנים ולמה\" במקום ללוח ריק."
  },
  intro: {
    en: `<p>The interviewer says: "Design ticket sales for a big concert. Everyone arrives in the same minute, nobody may be charged twice, and no seat may be sold twice." Then they hand you the marker. The whiteboard is empty, and the first name that comes to mind is Kafka.</p>
<p>That sentence already contains three hints, and each points to a known building block: a queue for the rush, an idempotency key for the charge, a unique constraint for the seat. Most designs combine about 18 such blocks. By the end of this lesson you'll be able to hear the hint, name the block, and say what it costs.</p>`,
    he: `<p>המראיין אומר: "תכנן מכירת כרטיסים להופעה גדולה. כולם מגיעים באותה דקה, אסור לחייב אף אחד פעמיים, ואסור למכור מושב פעמיים." ואז הוא נותן לך את הטוש. הלוח ריק, והשם הראשון שעולה לך בראש הוא Kafka.</p>
<p>במשפט הזה כבר יש שלושה רמזים, וכל אחד מצביע על אבן בניין מוכרת: תור בשביל העומס, idempotency key בשביל החיוב, ו-unique constraint בשביל המושב. רוב ה-designs משלבים בערך 18 אבנים כאלה. בסוף השיעור תוכל לשמוע את הרמז, לקרוא לאבן בשמה, ולהגיד כמה היא עולה.</p>`
  },
  analogy: {
    en: "A chess master doesn't calculate every move from scratch — they recognize openings and tactics (fork, pin, skewer) and spend their thinking time on what's unique in this position. Patterns are your openings: \"celebrity user → hybrid fan-out\", \"double-charge risk → idempotency key\", \"flash sale → queue + waiting room\". The interview rewards recognizing them fast and then arguing the trade-off out loud.",
    he: "שחמטאי אמן לא מחשב כל מהלך מאפס — הוא מזהה פתיחות וטקטיקות (מזלג, ריתוק) ומשקיע את זמן החשיבה במה שייחודי בעמדה הזאת. ה-patterns הם הפתיחות שלך: \"משתמש סלבריטי ← fan-out היברידי\", \"סכנת חיוב כפול ← idempotency key\", \"מבצע בזק ← תור + חדר המתנה\". הראיון מתגמל זיהוי מהיר ואז הסבר בקול של ה-trade-off."
  },
  sections: [
    {
      h: { en: "How to use this catalog", he: "איך להשתמש בקטלוג הזה" },
      body: {
        en: `<p>This lesson is a toolbox and doesn't teach the process. The process (clarify, requirements, estimates, API, data model, high-level design, deep dives) lives in the design case <code>sd-framework</code>. You reach into the toolbox during the <strong>high-level design</strong> and <strong>deep dive</strong> steps.</p>
<p>For each pattern, look for three things:</p>
<ul>
<li><strong>Trigger</strong>: the requirement or number that should make you think of it ("read:write 100:1", "must never double-charge", "one key gets 30% of traffic").</li>
<li><strong>Price</strong>: extra latency, extra storage, eventual consistency, operational complexity. Naming the price is what separates a senior answer from a list of buzzwords.</li>
<li><strong>Where it shows up</strong>: the design cases in this app that lean on it.</li>
</ul>
<blockquote>💡 Real world: interviewers rarely ask "do you know CQRS?". They give you a symptom, such as "the balance query is slow and locks the ledger table", and wait to see if you reach for the right block and say what it costs.</blockquote>
<p>We'll go in the order most designs need them: first how data is read and written fast, then how it stays correct, then what happens at the edges and at large scale.</p>`,
        he: `<p>השיעור הזה הוא ארגז כלים, והוא לא מלמד את התהליך. התהליך (הבהרה, דרישות, הערכות, API, מודל נתונים, high-level design, deep dives) נמצא ב-design case <code>sd-framework</code>. מהארגז שולפים בשלבי ה-<strong>high-level design</strong> וה-<strong>deep dive</strong>.</p>
<p>בכל pattern חפש שלושה דברים:</p>
<ul>
<li><strong>טריגר</strong>: הדרישה או המספר שאמורים להזכיר לך אותו ("יחס read:write של 100:1", "אסור לחייב פעמיים אף פעם", "key אחד מקבל 30% מהתנועה").</li>
<li><strong>מחיר</strong>: עוד latency, עוד אחסון, eventual consistency, מורכבות תפעולית. מי שקורא למחיר בשמו נותן תשובה של senior, ולא רשימה של buzzwords.</li>
<li><strong>איפה זה מופיע</strong>: ה-design cases באפליקציה שנשענים עליו.</li>
</ul>
<blockquote>💡 מהשטח: מראיינים כמעט אף פעם לא שואלים "אתה מכיר CQRS?". הם נותנים סימפטום, למשל "ה-query של היתרה איטי ונועל את טבלת ה-ledger", ומחכים לראות אם תשלוף את האבן הנכונה ותגיד כמה היא עולה.</blockquote>
<p>נעבור עליהם לפי הסדר שבו רוב ה-designs צריכים אותם: קודם איך קוראים וכותבים מהר, אחר כך איך הנתונים נשארים נכונים, ולבסוף מה קורה בקצוות ובסקייל גדול.</p>`
      }
    },
    {
      h: { en: "Moving data fast: do the work at write time or at read time?", he: "להזיז נתונים מהר: לעבוד בזמן הכתיבה או בזמן הקריאה?" },
      body: {
        en: `<p>Most of these patterns answer one question: who pays, the writer or the reader? Fan-out, caches and precomputation do work early so that reads are cheap. Sharding and consistent hashing spread the work when one node isn't enough. Read each row as "if I hear the trigger, I accept the price":</p>
<table>
<tr><th>Pattern</th><th>Trigger</th><th>Price</th></tr>
<tr><td><strong>Fan-out on write</strong> (push: write each post into every follower's inbox)</td><td>Read-heavy timelines; reads must be ~10 ms; most users have &lt; 10k followers</td><td>Write amplification: one post by a 50M-follower account = 50M inbox writes. Wasted work for inactive followers</td></tr>
<tr><td><strong>Fan-out on read</strong> (pull: merge followees' posts at read time)</td><td>Celebrities, rarely-read feeds, cheap writes matter</td><td>Read latency = merge of N sources; hot read path</td></tr>
<tr><td><strong>Hybrid</strong></td><td>Real social graphs (power-law follower counts)</td><td>Two code paths. Typical cutoff: push below ~10k-100k followers, pull above</td></tr>
<tr><td><strong>Cache-aside</strong> (app reads cache, on miss reads DB and fills)</td><td>Read:write ≥ 10:1, tolerates seconds of staleness</td><td>Stale reads until TTL/invalidation; thundering herd on hot-key expiry (use request coalescing / jittered TTL)</td></tr>
<tr><td><strong>Write-through / write-behind</strong></td><td>Cache must never be stale (write-through) or writes must be absorbed fast (write-behind)</td><td>Write-through adds write latency; write-behind can lose acknowledged writes on cache crash</td></tr>
<tr><td><strong>Sharding by key</strong></td><td>Data or write QPS exceeds one node (e.g. &gt; ~2-5 TB or &gt; ~10k writes/s on one Postgres)</td><td>Cross-shard queries and transactions get hard; key choice is a one-way door</td></tr>
<tr><td><strong>Consistent hashing</strong> (+ virtual nodes)</td><td>Nodes join/leave often; you want to move only ~1/N of keys on change</td><td>More complex than <code>hash % N</code>; still needs vnodes (100-256 per node) for balance</td></tr>
<tr><td><strong>Precomputation / materialized views</strong></td><td>The same expensive aggregate is read far more than its inputs change (top-K, leaderboards, rollups)</td><td>Freshness lag; storage; a pipeline to keep views correct and rebuildable</td></tr>
</table>
<p>The row that's hardest to undo is sharding, because of the key. Pick one that appears in the WHERE clause of your hottest query (so it hits one shard), has high cardinality, and spreads writes evenly over time. <code>user_id</code> is usually good. <code>created_at</code> is a classic trap, since all writes go to the newest shard, and <code>country</code> is too coarse.</p>
<p>Even a good key can turn <strong>hot</strong>: a celebrity, a flash-sale SKU, one Kafka partition key. Cache it in-process, route it to a dedicated shard, or split it (<code>sku#0..sku#15</code>) and sum on read. Here is the split for a view counter; see which side pays:</p>
<pre>hot-key split for a counter:
  write: INCR views:{video_id}:{rand(0..15)}
  read:  SUM(GET views:{video_id}:0 .. views:{video_id}:15)   -- 16x read cost, 16x write spread</pre>
<p>The writes now land on 16 keys and the reader does 16 GETs. That's a good deal for a counter that is written far more than it is read.</p>
<blockquote>⚠️ Production tip: consistent hashing moves ~1/N of the keys when one of N nodes changes. With <code>hash % N</code>, going from 10 to 11 nodes remaps ~91% of them, a cache cold start that can take your DB down. Try it in the <code>hashring</code> simulator.</blockquote>
<p>Fast is no use if the customer is charged twice. The next group is about being right.</p>`,
        he: `<p>רוב ה-patterns האלה עונים על שאלה אחת: מי משלם, הכותב או הקורא? Fan-out, caches וחישוב מראש עושים עבודה מוקדם כדי שהקריאות יהיו זולות. Sharding ו-consistent hashing מפזרים את העבודה כש-node אחד לא מספיק. קרא כל שורה כך: "אם אני שומע את הטריגר, אני מקבל את המחיר":</p>
<table>
<tr><th>Pattern</th><th>טריגר</th><th>מחיר</th></tr>
<tr><td><strong>Fan-out on write</strong> (push: כותבים כל פוסט ל-inbox של כל follower)</td><td>Timelines עם הרבה קריאות; קריאה צריכה להיות ~10ms; לרוב המשתמשים פחות מ-10k followers</td><td>Write amplification: פוסט אחד של חשבון עם 50M followers זה 50M כתיבות ל-inbox. עבודה מבוזבזת על followers לא פעילים</td></tr>
<tr><td><strong>Fan-out on read</strong> (pull: ממזגים את הפוסטים בזמן הקריאה)</td><td>סלבריטאים, feeds שכמעט לא נקראים, כשכתיבה זולה חשובה</td><td>Latency של קריאה = מיזוג של N מקורות; מסלול קריאה חם</td></tr>
<tr><td><strong>היברידי</strong></td><td>גרפים חברתיים אמיתיים (התפלגות power-law של followers)</td><td>שני מסלולי קוד. סף טיפוסי: push מתחת ל-10k-100k followers בערך, pull מעל</td></tr>
<tr><td><strong>Cache-aside</strong> (האפליקציה קוראת מה-cache, ב-miss קוראת מה-DB וממלאת)</td><td>יחס read:write של 10:1 ומעלה, אפשר לסבול כמה שניות של מידע ישן</td><td>קריאות ישנות עד TTL או invalidation; thundering herd כש-key חם פג (פתרון: request coalescing או TTL עם jitter)</td></tr>
<tr><td><strong>Write-through / write-behind</strong></td><td>ה-cache אסור שיהיה ישן (write-through) או שצריך לספוג כתיבות מהר (write-behind)</td><td>Write-through מוסיף latency לכתיבה; write-behind יכול לאבד כתיבות שכבר אושרו אם ה-cache נופל</td></tr>
<tr><td><strong>Sharding לפי key</strong></td><td>הנתונים או ה-QPS של הכתיבות גדולים מ-node אחד (למשל יותר מ-2-5TB או יותר מ-10k כתיבות בשנייה על Postgres אחד)</td><td>Queries ו-transactions בין shard-ים נהיים קשים; בחירת ה-key היא one-way door</td></tr>
<tr><td><strong>Consistent hashing</strong> (+ virtual nodes)</td><td>Nodes מצטרפים ועוזבים הרבה; רוצים להזיז רק בערך 1/N מה-keys בכל שינוי</td><td>מורכב יותר מ-<code>hash % N</code>; עדיין צריך vnodes (100-256 לכל node) בשביל איזון</td></tr>
<tr><td><strong>חישוב מראש / materialized views</strong></td><td>אותו aggregate יקר נקרא הרבה יותר ממה שהקלט שלו משתנה (top-K, leaderboards, rollups)</td><td>פיגור ב-freshness; אחסון; pipeline שישמור על ה-views נכונים וניתנים לבנייה מחדש</td></tr>
</table>
<p>השורה שהכי קשה לחזור ממנה היא sharding, בגלל ה-key. בחר key שמופיע ב-WHERE של ה-query הכי חם שלך (כדי שיפגע ב-shard אחד), עם cardinality גבוה, שמפזר כתיבות באופן אחיד לאורך זמן. <code>user_id</code> הוא בדרך כלל בחירה טובה. <code>created_at</code> הוא מלכודת קלאסית, כי כל הכתיבות הולכות ל-shard הכי חדש, ו-<code>country</code> גס מדי.</p>
<p>גם key טוב יכול להפוך ל<strong>חם</strong>: סלבריטי, SKU במבצע בזק, partition key אחד ב-Kafka. אפשר לשמור אותו ב-cache בתוך התהליך, לנתב אותו ל-shard ייעודי, או לפצל אותו (<code>sku#0..sku#15</code>) ולסכום בקריאה. הנה הפיצול של מונה צפיות. ראה איזה צד משלם:</p>
<pre>hot-key split for a counter:
  write: INCR views:{video_id}:{rand(0..15)}
  read:  SUM(GET views:{video_id}:0 .. views:{video_id}:15)   -- 16x read cost, 16x write spread</pre>
<p>הכתיבות נוחתות עכשיו על 16 keys, והקורא עושה 16 פעולות GET. זאת עסקה טובה למונה שכותבים אליו הרבה יותר ממה שקוראים אותו.</p>
<blockquote>⚠️ טיפ לפרודקשן: consistent hashing מזיז בערך 1/N מה-keys כש-node אחד מתוך N משתנה. עם <code>hash % N</code>, מעבר מ-10 ל-11 nodes ממפה מחדש בערך 91% מהם, וזה cold start של ה-cache שיכול להפיל לך את ה-DB. נסה את זה בסימולטור <code>hashring</code>.</blockquote>
<p>מהירות לא עוזרת אם הלקוח חויב פעמיים. הקבוצה הבאה עוסקת בנכונות.</p>`
      }
    },
    {
      h: { en: "Staying correct when things run twice or stop halfway", he: "להישאר נכון כשדברים רצים פעמיים או נעצרים באמצע" },
      body: {
        en: `<p>Follow one ticket purchase through the system, and each problem on the way brings its own pattern.</p>
<p>The client pays, the network drops, and the client tries again. <strong>Idempotency keys</strong> are for any retried operation that isn't safe to repeat: payments, bookings, sends. The client sends <code>Idempotency-Key: 8f1c…</code>, and the server stores <code>(key, request_hash, response)</code> under a unique constraint for 24 h-7 days and replays the stored response. The price is a storage lookup on every write, and a decision about what "same request" means.</p>
<p>The payment is saved, and other services must hear about it. Writing to the DB <em>and</em> publishing an event is the dual-write problem: a crash between the two loses the event. A <strong>transactional outbox</strong> puts both in one local transaction:</p>
<pre>-- outbox in one transaction (Postgres)
BEGIN;
  INSERT INTO payments(id, account_id, amount_cents, status) VALUES ($1, $2, 4999, 'captured');
  INSERT INTO outbox(id, aggregate_id, type, payload) VALUES (gen_random_uuid(), $1, 'PaymentCaptured', $3);
COMMIT;
-- Debezium connector reads the WAL and publishes outbox rows to Kafka topic payments.events</pre>
<p>Either both rows exist or neither does. A relay, or Debezium reading the WAL (<strong>CDC</strong>, change data capture), publishes the outbox row afterwards. You pay with one more component to operate, ~100 ms to seconds of lag, and at-least-once delivery, so consumers must dedupe.</p>
<p>The purchase also spans services that each own a DB: reserve seat → charge card → issue ticket. A <strong>saga</strong> gives each step a compensating action (release seat, refund), run by a coordinator such as a Temporal workflow (orchestrated) or by events (choreographed). There is no isolation, so others see the intermediate states, and compensations can fail and need retries too.</p>
<p>Sending the confirmation is slow, and buyers arrive in 10x spikes. <strong>Queue-based load leveling</strong> lets a queue absorb the burst while consumers drain it at a steady rate. It fits any slow or flaky downstream (transcoding, email providers, webhooks). The user gets 202 Accepted instead of the result, and you now need DLQs, retries and lag alerts.</p>
<p>Some jobs must run in exactly one place: the 09:00 cron, the owner of a partition, the assigner of IDs. <strong>Leader election</strong> uses a lease in etcd/ZooKeeper/Consul or a DB row lock. Pass a <strong>fencing token</strong> (the monotonic lease epoch) to the storage layer, so an ex-leader that was paused can't write. You accept a failover gap equal to the lease TTL (typically 10-15 s), and the throughput of one node per key range.</p>
<p>Finally, reports want the data in a different shape. <strong>CQRS</strong> separates the write model (normalized, transactional) from read models (denormalized, searchable, aggregated), which events or CDC build in Elasticsearch, Redis or a balance table. It also fits when the two sides scale 100x differently. Reads lag behind writes, so plan "read your own writes": route the writer to the primary for a few seconds, or return the new state in the command response.</p>
<blockquote>💡 Real world: outbox + idempotent consumer is how most "exactly-once" claims really work: at-least-once delivery, deduplicated by an event id on the consumer side. Say it that way in the interview.</blockquote>
<p>All this assumes the load is something you can handle. What if it isn't?</p>`,
        he: `<p>עקוב אחרי רכישה אחת של כרטיס דרך המערכת. כל בעיה בדרך מביאה איתה pattern משלה.</p>
<p>הלקוח משלם, הרשת נופלת, והלקוח מנסה שוב. <strong>Idempotency keys</strong> מיועדים לכל פעולה שעושים לה retry ולא בטוח לחזור עליה: תשלומים, הזמנות, שליחות. הלקוח שולח <code>Idempotency-Key: 8f1c…</code>, והשרת שומר <code>(key, request_hash, response)</code> עם unique constraint, לפרק זמן שבין 24 שעות ל-7 ימים, ומחזיר שוב את התשובה השמורה. המחיר הוא lookup באחסון על כל כתיבה, והחלטה מה זה "אותה בקשה".</p>
<p>התשלום נשמר, ושירותים אחרים צריכים לשמוע עליו. לכתוב ל-DB <em>וגם</em> לפרסם event זאת בעיית ה-dual write: קריסה בין שתי הפעולות מאבדת את ה-event. <strong>Transactional outbox</strong> שם את שתיהן ב-transaction מקומית אחת:</p>
<pre>-- outbox in one transaction (Postgres)
BEGIN;
  INSERT INTO payments(id, account_id, amount_cents, status) VALUES ($1, $2, 4999, 'captured');
  INSERT INTO outbox(id, aggregate_id, type, payload) VALUES (gen_random_uuid(), $1, 'PaymentCaptured', $3);
COMMIT;
-- Debezium connector reads the WAL and publishes outbox rows to Kafka topic payments.events</pre>
<p>או ששתי השורות קיימות, או שאף אחת מהן לא. אחר כך relay, או Debezium שקורא את ה-WAL (שיטה שנקראת <strong>CDC</strong>, קיצור של change data capture), מפרסם את שורת ה-outbox. המחיר הוא עוד רכיב לתפעל, lag שנע בין 100 ms לכמה שניות, ו-delivery של at-least-once, ולכן ה-consumers חייבים לעשות dedupe.</p>
<p>הרכישה גם עוברת בכמה שירותים שלכל אחד DB משלו: שמירת מושב ← חיוב האשראי ← הנפקת כרטיס. <strong>Saga</strong> נותנת לכל שלב פעולה מפצה (שחרור המושב, החזר כספי), ומריץ אותה מתאם כמו workflow ב-Temporal (הגישה הזאת נקראת orchestrated) או events (הגישה נקראת choreographed). אין isolation, ולכן אחרים רואים מצבי ביניים, וגם פעולות מפצות יכולות להיכשל וצריכות retries.</p>
<p>שליחת האישור איטית, והקונים מגיעים בקפיצות של פי 10. ב-<strong>queue-based load leveling</strong> תור סופג את ההתפרצות, וה-consumers מרוקנים אותו בקצב קבוע. זה מתאים לכל downstream איטי או לא יציב (transcoding, ספקי מייל, webhooks). המשתמש מקבל 202 Accepted ולא את התוצאה, ועכשיו צריך DLQ, retries והתראות על lag.</p>
<p>יש עבודות שחייבות לרוץ במקום אחד בדיוק: ה-cron של 09:00, הבעלים של partition, מי שמקצה IDs. <strong>Leader election</strong> משתמש ב-lease ב-etcd, ב-ZooKeeper או ב-Consul, או ב-row lock ב-DB. העבר <strong>fencing token</strong> (ה-epoch העולה של ה-lease) לשכבת האחסון, כדי ש-leader קודם שנתקע לא יוכל לכתוב. המחיר הוא חור ב-failover באורך ה-TTL של ה-lease (בדרך כלל בין 10 ל-15 שניות), ו-throughput של node אחד לכל טווח keys.</p>
<p>ולבסוף, הדוחות רוצים את הנתונים בצורה אחרת. <strong>CQRS</strong> מפריד בין מודל הכתיבה (מנורמל, טרנזקציוני) לבין מודלים לקריאה (denormalized, ניתנים לחיפוש, מסוכמים), ש-events או CDC בונים ב-Elasticsearch, ב-Redis או בטבלת יתרות. הוא מתאים גם כשצד אחד גדל פי 100 מהשני. הקריאות מפגרות אחרי הכתיבות, אז תכנן "read your own writes": נתב את הכותב ל-primary לכמה שניות, או החזר את המצב החדש בתשובה ל-command.</p>
<blockquote>💡 מהשטח: outbox יחד עם consumer שהוא idempotent זה איך שרוב הטענות על "exactly-once" באמת עובדות: delivery של at-least-once, עם dedupe לפי event id בצד ה-consumer. אמור את זה ככה בראיון.</blockquote>
<p>כל זה מניח שאתה עומד בעומס. מה אם לא?</p>`
      }
    },
    {
      h: { en: "At the edges: huge counts, big files, too much load, lost regions", he: "בקצוות: ספירות ענק, קבצים גדולים, עומס יתר, regions שנופלים" },
      body: {
        en: `<p>The first three patterns avoid work that you don't have to do.</p>
<p><strong>Approximate counting</strong> fits when nobody needs the exact number. <em>HyperLogLog</em> counts distinct items (unique visitors, IPs) in ~12 KB per counter with ~0.81% standard error, and the sketches merge, so minutes roll up to days. <em>Count-Min Sketch</em> estimates how often each item appears in fixed memory. It only over-counts, and with a min-heap it gives you the top-K. A <em>Bloom filter</em> answers "have I seen this URL?" with no false negatives. None of them is fit for billing.</p>
<p><strong>Presigned direct-to-storage uploads</strong> keep gigabytes away from your API servers. The API signs a short-lived URL (5-15 min) for one object key, the client PUTs the bytes straight to S3/GCS, and an object-created event starts the processing. In exchange you validate only after the upload (size, type, malware scan), use multipart for &gt; 100 MB, and clean up abandoned uploads with a lifecycle rule. Look at the expiry in the URL, and at the duplicate <code>user:2</code> in the HyperLogLog:</p>
<pre># presigned upload (AWS CLI shown; SDKs do the same for PUT)
aws s3 presign s3://uploads-prod/u/42/video.mp4 --expires-in 900
https://uploads-prod.s3.eu-west-1.amazonaws.com/u/42/video.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&amp;X-Amz-Expires=900&amp;X-Amz-Signature=…

# HyperLogLog in Redis
127.0.0.1:6379&gt; PFADD uv:2026-11-14 user:1 user:2 user:3 user:2
(integer) 1
127.0.0.1:6379&gt; PFCOUNT uv:2026-11-14
(integer) 3</pre>
<p>The URL stops working after 900 seconds, and four adds gave a count of 3 because one user repeated. (The CLI signs a GET; SDKs sign the PUT the same way.)</p>
<p><strong>Geo indexing</strong> turns 2-D lat/lng into 1-D cells that an index understands: geohash (prefix = area; 6 chars ≈ 1.2 km × 0.6 km), Google S2, Uber H3 (hexagons, uniform neighbors), or a quadtree in memory. You query your cell and its 8 neighbors, then filter by exact distance. Cell size needs tuning, since a dense city wants finer cells than a desert, and moving objects (drivers every 4 s) need an in-memory index rather than a B-tree.</p>
<p>The next two protect you when there is simply too much. <strong>Rate limiting</strong> stops one user, API key or IP at the gateway, with a token bucket (bursts allowed) or a sliding window (smooth). The counter is shared (Redis + Lua) at the cost of a hop, or local with approximate sync. Decide in advance whether you fail open or closed when its store is down. <strong>Backpressure &amp; load shedding</strong> work inside: every queue has a bound, and when it fills you slow the producer (TCP window, Kafka consumer pause, HTTP 429 with <code>Retry-After</code>) or drop the least valuable work first (prefetch, analytics). Some requests fail on purpose. An unbounded queue would only turn the overload into latency and OOM.</p>
<p>The last two limit the damage of a failure. In <strong>active-passive multi-region</strong> one region takes the writes and replicates asynchronously: RPO is the replication lag (seconds), RTO is minutes of failover. In <strong>active-active</strong> both take writes, so you need conflict handling (per-key home region, CRDTs, LWW) and pay ~2x. Any synchronous cross-region step costs 60-150 ms in both. <strong>Cells</strong> split the whole stack into N identical copies behind a thin router, each serving a slice of customers, so a bad deploy or a poison tenant hurts 1/N of users. You take on the router, capacity planning per cell, and harder cross-cell features (global search, admin views).</p>
<p>That completes the toolbox. Seeing the blocks inside real designs is what makes them stick.</p>`,
        he: `<p>שלושת ה-patterns הראשונים חוסכים עבודה שלא חייבים לעשות.</p>
<p><strong>ספירה מקורבת</strong> מתאימה כשאף אחד לא צריך את המספר המדויק. <em>HyperLogLog</em> סופר פריטים ייחודיים (מבקרים, IPs) בכ-12 KB לכל מונה, עם שגיאת תקן של כ-0.81%, וה-sketches מתמזגים, כך שדקות מצטברות לימים. <em>Count-Min Sketch</em> מעריך כמה פעמים כל פריט מופיע, בזיכרון קבוע. הוא טועה רק כלפי מעלה, ובשילוב עם min-heap הוא נותן את ה-top-K. <em>Bloom filter</em> עונה על "ראיתי כבר את ה-URL הזה?" בלי false negatives. אף אחד מהם לא מתאים ל-billing.</p>
<p><strong>Presigned uploads ישירות לאחסון</strong> מרחיקים את הג'יגה-בייטים משרתי ה-API שלך. ה-API חותם על URL קצר מועד (בין 5 ל-15 דקות) ל-object key אחד, הלקוח עושה PUT לבייטים ישר ל-S3 או ל-GCS, ו-event של object-created מתחיל את העיבוד. בתמורה, הבדיקה (גודל, סוג, סריקת malware) מגיעה רק אחרי ההעלאה, מעל 100 MB משתמשים ב-multipart, והעלאות נטושות מנקים עם lifecycle rule. הסתכל על התפוגה ב-URL, ועל <code>user:2</code> שחוזר פעמיים ב-HyperLogLog:</p>
<pre># presigned upload (AWS CLI shown; SDKs do the same for PUT)
aws s3 presign s3://uploads-prod/u/42/video.mp4 --expires-in 900
https://uploads-prod.s3.eu-west-1.amazonaws.com/u/42/video.mp4?X-Amz-Algorithm=AWS4-HMAC-SHA256&amp;X-Amz-Expires=900&amp;X-Amz-Signature=…

# HyperLogLog in Redis
127.0.0.1:6379&gt; PFADD uv:2026-11-14 user:1 user:2 user:3 user:2
(integer) 1
127.0.0.1:6379&gt; PFCOUNT uv:2026-11-14
(integer) 3</pre>
<p>ה-URL מפסיק לעבוד אחרי 900 שניות, וארבע הוספות נתנו ספירה של 3 כי משתמש אחד חזר פעמיים. (ה-CLI חותם על GET, ו-SDKs חותמים על ה-PUT באותה דרך.)</p>
<p><strong>אינדקס גיאוגרפי</strong> הופך lat/lng דו-ממדי לתאים חד-ממדיים שאינדקס מבין: geohash (ה-prefix הוא האזור, ו-6 תווים הם בערך 1.2 על 0.6 ק"מ), S2 של Google או H3 של Uber (משושים, שכנים אחידים), או quadtree בזיכרון. שואלים על התא שלך ועל 8 השכנים שלו, ואז מסננים לפי מרחק מדויק. צריך לכוון את גודל התא, כי עיר צפופה רוצה תאים קטנים יותר ממדבר, ואובייקטים זזים (נהגים כל 4 שניות) צריכים אינדקס בזיכרון ולא B-tree.</p>
<p>שני הבאים מגינים עליך כשיש פשוט יותר מדי. <strong>Rate limiting</strong> עוצר משתמש, API key או IP אחד ב-gateway, עם token bucket (מאפשר bursts) או עם sliding window (חלק). המונה משותף (Redis + Lua) במחיר של hop נוסף, או מקומי עם סנכרון מקורב. החלט מראש אם fail-open או fail-closed כשה-store שלו למטה. <strong>Backpressure ו-load shedding</strong> עובדים בפנים: לכל תור יש גבול, וכשהוא מתמלא מאטים את ה-producer (TCP window, או pause ל-consumer של Kafka, או HTTP 429 עם <code>Retry-After</code>), או זורקים קודם את העבודה הכי פחות חשובה (prefetch, analytics). חלק מהבקשות נכשלות בכוונה. תור בלי גבול רק היה הופך את העומס ל-latency ול-OOM.</p>
<p>שני האחרונים מגבילים את הנזק של כשל. ב-<strong>multi-region מסוג active-passive</strong> region אחד מקבל את הכתיבות ומשכפל אסינכרונית: ה-RPO הוא ה-lag של ה-replication (שניות), וה-RTO הוא דקות של failover. ב-<strong>active-active</strong> שניהם מקבלים כתיבות, ולכן צריך טיפול בקונפליקטים (home region לכל key, או CRDTs, או LWW) ומשלמים בערך פי 2. בשניהם, כל שלב סינכרוני בין regions עולה בין 60 ל-150 ms. <strong>Cells</strong> מפצלים את כל ה-stack ל-N עותקים זהים מאחורי router דק, וכל אחד משרת פלח של לקוחות, כך ש-deploy גרוע או tenant בעייתי פוגעים ב-1/N מהמשתמשים. המחיר הוא ה-router, תכנון capacity לכל cell, ופיצ'רים שחוצים cells (חיפוש גלובלי, מסכי admin) שנהיים קשים יותר.</p>
<p>בזה ארגז הכלים מלא. כדי שהאבנים ייתפסו בזיכרון, כדאי לראות אותן בתוך designs אמיתיים.</p>`
      }
    },
    {
      h: { en: "The big map: which design uses which pattern", he: "המפה הגדולה: איזה design משתמש באיזה pattern" },
      body: {
        en: `<p>Use this table for practice. Pick a pattern you're unsure about, open one of its cases, and try to find the trigger before the case names it:</p>
<table>
<tr><th>Pattern</th><th>Design cases (Interview → System design)</th></tr>
<tr><td>Fan-out on write / read / hybrid</td><td><code>sd-news-feed</code>, <code>sd-chat</code> (group delivery), <code>sd-notification-system</code>, <code>sd-webhook-delivery</code></td></tr>
<tr><td>Cache-aside / write-through</td><td><code>sd-url-shortener</code>, <code>sd-distributed-cache</code>, <code>sd-news-feed</code>, <code>sd-feature-flags-config</code>, <code>sd-typeahead</code>, <code>sd-cdn</code></td></tr>
<tr><td>Sharding key &amp; hot keys</td><td><code>sd-kv-store</code>, <code>sd-chat</code>, <code>sd-message-queue</code>, <code>sd-metrics-platform</code>, <code>sd-leaderboard</code>, <code>sd-ticket-booking</code></td></tr>
<tr><td>Consistent hashing</td><td><code>sd-distributed-cache</code>, <code>sd-kv-store</code>, <code>sd-object-storage</code>, <code>sd-cdn</code>, <code>sd-web-crawler</code> (host → worker)</td></tr>
<tr><td>Leader election / single writer</td><td><code>sd-distributed-job-scheduler</code>, <code>sd-message-queue</code>, <code>sd-kv-store</code>, <code>sd-id-generator</code>, <code>sd-collab-docs</code></td></tr>
<tr><td>Queue-based load leveling</td><td><code>sd-notification-system</code>, <code>sd-logging-pipeline</code>, <code>sd-video-streaming</code>, <code>sd-web-crawler</code>, <code>sd-webhook-delivery</code>, <code>sd-ci-cd-platform</code></td></tr>
<tr><td>Outbox / CDC</td><td><code>sd-payments-ledger</code>, <code>sd-search-service</code>, <code>sd-notification-system</code>, <code>sd-webhook-delivery</code></td></tr>
<tr><td>Idempotency keys</td><td><code>sd-payments-ledger</code>, <code>sd-ticket-booking</code>, <code>sd-webhook-delivery</code>, <code>sd-notification-system</code>, <code>sd-file-sync</code></td></tr>
<tr><td>Sagas</td><td><code>sd-payments-ledger</code>, <code>sd-ticket-booking</code></td></tr>
<tr><td>CQRS</td><td><code>sd-search-service</code>, <code>sd-payments-ledger</code>, <code>sd-news-feed</code>, <code>sd-ad-click-aggregation</code></td></tr>
<tr><td>Precomputation / materialized views</td><td><code>sd-news-feed</code>, <code>sd-top-k-trending</code>, <code>sd-leaderboard</code>, <code>sd-typeahead</code>, <code>sd-metrics-platform</code>, <code>sd-ad-click-aggregation</code></td></tr>
<tr><td>Approximate counting (HLL, Count-Min, Bloom)</td><td><code>sd-top-k-trending</code>, <code>sd-ad-click-aggregation</code>, <code>sd-web-crawler</code>, <code>sd-observability-at-scale</code></td></tr>
<tr><td>Geo indexing</td><td><code>sd-proximity-service</code></td></tr>
<tr><td>Presigned direct uploads</td><td><code>sd-video-streaming</code>, <code>sd-file-sync</code>, <code>sd-object-storage</code>, <code>sd-chat</code> (media), <code>sd-git-hosting</code> (LFS)</td></tr>
<tr><td>Rate limiting</td><td><code>sd-rate-limiter</code>, <code>sd-ai-chat-platform</code> (token budgets), <code>sd-web-crawler</code> (politeness), <code>sd-auth-sso</code> (login throttling), <code>sd-webhook-delivery</code></td></tr>
<tr><td>Backpressure &amp; load shedding</td><td><code>sd-message-queue</code>, <code>sd-logging-pipeline</code>, <code>sd-observability-at-scale</code>, <code>sd-ai-chat-platform</code>, <code>sd-ticket-booking</code> (waiting room), <code>sd-slow-sync-requests</code></td></tr>
<tr><td>Multi-region active-active / passive</td><td><code>sd-multi-region</code>, <code>sd-payments-ledger</code>, <code>sd-auth-sso</code>, <code>sd-secrets-manager</code>, <code>sd-kv-store</code></td></tr>
<tr><td>Cells</td><td><code>sd-k8s-platform</code>, <code>sd-ai-chat-platform</code>, <code>sd-multi-region</code>, <code>sd-observability-at-scale</code></td></tr>
</table>
<p>Read it the other way, too. <code>sd-payments-ledger</code> alone uses outbox, idempotency, sagas, CQRS and active-passive, which is why it's a senior question. And our concert, <code>sd-ticket-booking</code>, appears in the rows for hot keys, idempotency, sagas and load shedding.</p>
<p>In an interview nobody shows you the table. How do you get from a vague question to the right row?</p>`,
        he: `<p>השתמש בטבלה הזאת לתרגול. בחר pattern שאתה לא בטוח בו, פתח אחד מה-cases שלו, ונסה למצוא את הטריגר לפני שה-case קורא לו בשם:</p>
<table>
<tr><th>Pattern</th><th>Design cases (Interview ← System design)</th></tr>
<tr><td>Fan-out on write / read / היברידי</td><td><code>sd-news-feed</code>, <code>sd-chat</code> (שליחה לקבוצות), <code>sd-notification-system</code>, <code>sd-webhook-delivery</code></td></tr>
<tr><td>Cache-aside / write-through</td><td><code>sd-url-shortener</code>, <code>sd-distributed-cache</code>, <code>sd-news-feed</code>, <code>sd-feature-flags-config</code>, <code>sd-typeahead</code>, <code>sd-cdn</code></td></tr>
<tr><td>מפתח sharding ו-hot keys</td><td><code>sd-kv-store</code>, <code>sd-chat</code>, <code>sd-message-queue</code>, <code>sd-metrics-platform</code>, <code>sd-leaderboard</code>, <code>sd-ticket-booking</code></td></tr>
<tr><td>Consistent hashing</td><td><code>sd-distributed-cache</code>, <code>sd-kv-store</code>, <code>sd-object-storage</code>, <code>sd-cdn</code>, <code>sd-web-crawler</code> (host ← worker)</td></tr>
<tr><td>Leader election / single writer</td><td><code>sd-distributed-job-scheduler</code>, <code>sd-message-queue</code>, <code>sd-kv-store</code>, <code>sd-id-generator</code>, <code>sd-collab-docs</code></td></tr>
<tr><td>Queue-based load leveling</td><td><code>sd-notification-system</code>, <code>sd-logging-pipeline</code>, <code>sd-video-streaming</code>, <code>sd-web-crawler</code>, <code>sd-webhook-delivery</code>, <code>sd-ci-cd-platform</code></td></tr>
<tr><td>Outbox / CDC</td><td><code>sd-payments-ledger</code>, <code>sd-search-service</code>, <code>sd-notification-system</code>, <code>sd-webhook-delivery</code></td></tr>
<tr><td>Idempotency keys</td><td><code>sd-payments-ledger</code>, <code>sd-ticket-booking</code>, <code>sd-webhook-delivery</code>, <code>sd-notification-system</code>, <code>sd-file-sync</code></td></tr>
<tr><td>Sagas</td><td><code>sd-payments-ledger</code>, <code>sd-ticket-booking</code></td></tr>
<tr><td>CQRS</td><td><code>sd-search-service</code>, <code>sd-payments-ledger</code>, <code>sd-news-feed</code>, <code>sd-ad-click-aggregation</code></td></tr>
<tr><td>חישוב מראש / materialized views</td><td><code>sd-news-feed</code>, <code>sd-top-k-trending</code>, <code>sd-leaderboard</code>, <code>sd-typeahead</code>, <code>sd-metrics-platform</code>, <code>sd-ad-click-aggregation</code></td></tr>
<tr><td>ספירה מקורבת (HLL, Count-Min, Bloom)</td><td><code>sd-top-k-trending</code>, <code>sd-ad-click-aggregation</code>, <code>sd-web-crawler</code>, <code>sd-observability-at-scale</code></td></tr>
<tr><td>אינדקס גיאוגרפי</td><td><code>sd-proximity-service</code></td></tr>
<tr><td>Presigned uploads ישירים</td><td><code>sd-video-streaming</code>, <code>sd-file-sync</code>, <code>sd-object-storage</code>, <code>sd-chat</code> (מדיה), <code>sd-git-hosting</code> (LFS)</td></tr>
<tr><td>Rate limiting</td><td><code>sd-rate-limiter</code>, <code>sd-ai-chat-platform</code> (תקציבי tokens), <code>sd-web-crawler</code> (politeness), <code>sd-auth-sso</code> (הגבלת ניסיונות login), <code>sd-webhook-delivery</code></td></tr>
<tr><td>Backpressure ו-load shedding</td><td><code>sd-message-queue</code>, <code>sd-logging-pipeline</code>, <code>sd-observability-at-scale</code>, <code>sd-ai-chat-platform</code>, <code>sd-ticket-booking</code> (חדר המתנה), <code>sd-slow-sync-requests</code></td></tr>
<tr><td>Multi-region active-active / passive</td><td><code>sd-multi-region</code>, <code>sd-payments-ledger</code>, <code>sd-auth-sso</code>, <code>sd-secrets-manager</code>, <code>sd-kv-store</code></td></tr>
<tr><td>Cells</td><td><code>sd-k8s-platform</code>, <code>sd-ai-chat-platform</code>, <code>sd-multi-region</code>, <code>sd-observability-at-scale</code></td></tr>
</table>
<p>קרא את הטבלה גם בכיוון ההפוך. <code>sd-payments-ledger</code> לבדו משתמש ב-outbox, ב-idempotency, ב-sagas, ב-CQRS וב-active-passive, ולכן זאת שאלה של senior. וההופעה שלנו, <code>sd-ticket-booking</code>, מופיעה בשורות של hot keys, של idempotency, של sagas ושל load shedding.</p>
<p>בראיון אף אחד לא מראה לך את הטבלה. איך מגיעים משאלה מעורפלת לשורה הנכונה?</p>`
      }
    },
    {
      h: { en: "Ten questions that lead you to the pattern", he: "עשר שאלות שמובילות אל ה-pattern" },
      body: {
        en: `<p>You ask. Each question here has an answer that rules patterns in or out, so the interviewer's reply does half the work. Cover the right column and try to fill it in yourself:</p>
<table>
<tr><th>Ask</th><th>If the answer is…</th><th>Reach for</th></tr>
<tr><td>What's the read:write ratio?</td><td>≥ 10:1 and staleness OK</td><td>Cache-aside, read replicas, precomputed views, fan-out on write</td></tr>
<tr><td>Is the access skewed? Who is the biggest key?</td><td>Top key &gt; ~1% of traffic</td><td>Hot-key splitting, local cache, hybrid fan-out, dedicated shard</td></tr>
<tr><td>Can the user wait for the result?</td><td>Yes (seconds-minutes)</td><td>Queue-based load leveling, 202 + status endpoint / webhook</td></tr>
<tr><td>What happens if this runs twice?</td><td>Money moves, a seat is double-sold, a message is sent twice</td><td>Idempotency keys, unique constraints, dedupe by event id</td></tr>
<tr><td>Does one action touch several databases/services?</td><td>Yes</td><td>Outbox/CDC for events; saga with compensations for the business flow</td></tr>
<tr><td>Must exactly one thing do it?</td><td>Yes (cron, partition owner, ID ranges)</td><td>Leader election with lease + fencing token</td></tr>
<tr><td>Is an exact answer required?</td><td>No (dashboards, trending, uniques)</td><td>HLL, Count-Min + heap, Bloom filter, sampling</td></tr>
<tr><td>Are the bytes big (&gt; 1 MB)?</td><td>Yes</td><td>Presigned direct-to-storage, multipart, CDN in front</td></tr>
<tr><td>What happens at 10x load?</td><td>Something queues unbounded or melts</td><td>Rate limits at the edge, bounded queues, load shedding by priority</td></tr>
<tr><td>What's the RPO/RTO and blast-radius budget?</td><td>RPO seconds, RTO minutes / "one bad deploy may hit ≤ 5% of users"</td><td>Active-passive multi-region / cells (and only then active-active)</td></tr>
</table>
<p>Now go back to the empty whiteboard. "What happens if this runs twice?" brings the idempotency key and the unique constraint on the seat. "What happens at 10x load?" brings bounded queues and a waiting room. "Does one action touch several services?" brings a saga. The design grew out of three questions, and Kafka may not even be in it.</p>
<blockquote>⚠️ Production tip: every pattern you add is a moving part someone pages on. A strong answer names the pattern <em>and</em> the simpler thing it beat: "one Postgres with read replicas carries us to ~50k reads/s; we shard only when writes pass ~10k/s".</blockquote>
<p>Remember the order: trigger, pattern, price. If you can't name the price, you haven't chosen the pattern yet. To go deeper on the two blocks you'll use most, continue to <a href="#/lesson/pr-idempotency">idempotency</a> and <a href="#/lesson/caching-deep">caching in depth</a>.</p>`,
        he: `<p>שואלים. לכל שאלה כאן יש תשובה שמכניסה patterns או פוסלת אותם, כך שהתשובה של המראיין עושה חצי מהעבודה. כסה את העמודה השלישית ונסה למלא אותה בעצמך:</p>
<table>
<tr><th>תשאל</th><th>אם התשובה היא…</th><th>תשלוף</th></tr>
<tr><td>מה יחס ה-read:write?</td><td>10:1 ומעלה ומידע ישן זה בסדר</td><td>Cache-aside, read replicas, views מחושבים מראש, fan-out on write</td></tr>
<tr><td>הגישה מוטה? מי ה-key הכי גדול?</td><td>ה-key המוביל מקבל יותר מ-1% מהתנועה</td><td>פיצול hot key, cache מקומי, fan-out היברידי, shard ייעודי</td></tr>
<tr><td>המשתמש יכול לחכות לתוצאה?</td><td>כן (שניות עד דקות)</td><td>Queue-based load leveling, 202 עם endpoint של סטטוס או webhook</td></tr>
<tr><td>מה קורה אם זה רץ פעמיים?</td><td>כסף זז, מושב נמכר פעמיים, הודעה נשלחת פעמיים</td><td>Idempotency keys, unique constraints, dedupe לפי event id</td></tr>
<tr><td>פעולה אחת נוגעת בכמה DBs או שירותים?</td><td>כן</td><td>Outbox/CDC בשביל ה-events; saga עם פעולות מפצות בשביל התהליך העסקי</td></tr>
<tr><td>בדיוק דבר אחד צריך לעשות את זה?</td><td>כן (cron, בעלים של partition, טווחי IDs)</td><td>Leader election עם lease ו-fencing token</td></tr>
<tr><td>צריך תשובה מדויקת?</td><td>לא (dashboards, trending, ייחודיים)</td><td>HLL, Count-Min עם heap, Bloom filter, sampling</td></tr>
<tr><td>הבייטים גדולים (מעל 1MB)?</td><td>כן</td><td>Presigned ישירות לאחסון, multipart, CDN מלפנים</td></tr>
<tr><td>מה קורה בעומס פי 10?</td><td>משהו נכנס לתור בלי גבול או נמס</td><td>Rate limits ב-edge, תורים חסומים, load shedding לפי עדיפות</td></tr>
<tr><td>מה ה-RPO/RTO ומה תקציב ה-blast radius?</td><td>RPO של שניות, RTO של דקות / "deploy גרוע יפגע לכל היותר ב-5% מהמשתמשים"</td><td>Multi-region active-passive / cells (ורק אחר כך active-active)</td></tr>
</table>
<p>עכשיו חזור ללוח הריק. "מה קורה אם זה רץ פעמיים?" מביאה את ה-idempotency key ואת ה-unique constraint על המושב. "מה קורה בעומס פי 10?" מביאה תורים חסומים וחדר המתנה. "פעולה אחת נוגעת בכמה שירותים?" מביאה saga. ה-design צמח משלוש שאלות, וייתכן ש-Kafka בכלל לא נמצא בו.</p>
<blockquote>⚠️ טיפ לפרודקשן: כל pattern שאתה מוסיף הוא עוד חלק זז שמישהו יקבל עליו page. תשובה חזקה נותנת שם ל-pattern <em>וגם</em> לפתרון הפשוט יותר שהוא ניצח: "Postgres אחד עם read replicas מחזיק אותנו עד בערך 50k קריאות בשנייה, ועושים sharding רק כשהכתיבות עוברות בערך 10k בשנייה".</blockquote>
<p>זכור את הסדר: טריגר, pattern, מחיר. אם אתה לא יודע להגיד את המחיר, עוד לא בחרת את ה-pattern. כדי להעמיק בשתי האבנים שתשתמש בהן הכי הרבה, המשך אל השיעור על <a href="#/lesson/pr-idempotency">אידמפוטנטיות</a> ואל השיעור על <a href="#/lesson/caching-deep">caching לעומק</a>.</p>`
      }
    }
  ],
  diagram: `             requirement / number                 pattern
  read:write 100:1, staleness ok     ->  cache-aside + read replicas
  power-law followers                ->  hybrid fan-out
  "never charge twice"               ->  idempotency key + unique constraint
  DB write + publish event           ->  transactional outbox / CDC
  spans 3 services                   ->  saga (+ compensations)
  10x bursts, slow downstream        ->  queue-based load leveling
  "how many unique / top-K"          ->  HyperLogLog / Count-Min + heap
  big files                          ->  presigned direct-to-storage
  overload                           ->  rate limit + bounded queues + shed
  blast radius <= 1/N                ->  cells`,
  handsOn: [
    { cmd: "redis-cli PFADD uv:today u1 u2 u3 u2 && redis-cli PFCOUNT uv:today && redis-cli MEMORY USAGE uv:today",
      what: { en: "HyperLogLog: count distinct users; the key stays tiny even with millions of members (dense encoding is ~12 KB).", he: "HyperLogLog: ספירת משתמשים ייחודיים; ה-key נשאר קטן גם עם מיליוני איברים (בקידוד dense זה בערך 12KB)." } },
    { cmd: "aws s3 presign s3://my-bucket/uploads/test.bin --expires-in 300",
      what: { en: "Generate a presigned URL (GET by default with the CLI) and look at the X-Amz-Expires and signature query parameters.", he: "ליצור presigned URL (ב-CLI ברירת המחדל היא GET) ולהסתכל על הפרמטרים X-Amz-Expires והחתימה." } },
    { cmd: "psql -c \"CREATE TABLE idem(key text PRIMARY KEY, req_hash text, response jsonb, created_at timestamptz default now()); INSERT INTO idem(key, req_hash) VALUES ('k1','h1') ON CONFLICT (key) DO NOTHING RETURNING key;\"",
      what: { en: "The core of an idempotency store: the second INSERT with the same key returns no row, so you replay the stored response instead of re-executing.", he: "הלב של store ל-idempotency: ה-INSERT השני עם אותו key לא מחזיר שורה, אז מחזירים את התשובה השמורה במקום להריץ שוב." } },
    { cmd: "python3 -c \"import geohash2 as g; print(g.encode(32.0853, 34.7818, precision=6))\"",
      what: { en: "Geohash for Tel Aviv at precision 6 (pip install geohash2). Nearby points share the prefix — that's what you index.", he: "Geohash של תל אביב ברמת דיוק 6 (pip install geohash2). נקודות קרובות חולקות את ה-prefix — את זה מאנדקסים." } }
  ],
  mnemonic: {
    en: "Trigger → Pattern → Price. If you can't name the price, you haven't chosen the pattern — you've just said its name.",
    he: "טריגר ← Pattern ← מחיר. אם אתה לא יכול להגיד את המחיר, לא בחרת pattern — רק אמרת את השם שלו."
  },
  pitfalls: [
    { en: "Pattern stuffing: drawing Kafka, CQRS, sagas and cells for a 1,000 QPS CRUD app. Interviewers read it as not understanding cost. Start simple, add a pattern only when a number forces it.",
      he: "דחיסת patterns: לצייר Kafka, CQRS, sagas ו-cells לאפליקציית CRUD של 1,000 QPS. מראיינים קוראים את זה כחוסר הבנה של עלות. תתחיל פשוט, ותוסיף pattern רק כשמספר מכריח אותך." },
    { en: "Choosing a shard key by what's convenient to write (timestamp, auto-increment id) instead of what the hottest read filters on — every query becomes scatter-gather.",
      he: "לבחור shard key לפי מה שנוח לכתוב (timestamp, id עולה) במקום לפי מה שה-read הכי חם מסנן עליו — כל query הופך ל-scatter-gather." },
    { en: "Saying \"exactly-once\" about a queue. Delivery is at-least-once; effects are made once by idempotent consumers. Interviewers probe this.",
      he: "להגיד \"exactly-once\" על תור. ה-delivery הוא at-least-once; האפקט קורה פעם אחת בזכות consumers שהם idempotent. מראיינים בודקים את זה." },
    { en: "Leader election without fencing: a GC-paused leader wakes up after its lease expired and still writes. The lease alone doesn't protect storage.",
      he: "Leader election בלי fencing: leader שנתקע ב-GC מתעורר אחרי שה-lease שלו פג ועדיין כותב. ה-lease לבד לא מגן על האחסון." }
  ],
  interview: [
    { q: { en: "Design a timeline for 300M users where some accounts have 100M followers. How do you deliver posts?", he: "תתכנן timeline ל-300M משתמשים שחלק מהחשבונות שלהם עם 100M followers. איך אתה מעביר פוסטים?" },
      a: { en: "Hybrid fan-out. Normal accounts: fan-out on write into per-user inbox lists in Redis (cap ~800 ids each) via a queue of fan-out workers, so reads are one list fetch. Accounts above a threshold (~100k followers) are not pushed; at read time I merge the inbox with recent posts of the celebrities you follow (a small, cached set). Skip inactive users (no login in 30 days) during push and rebuild their inbox lazily. Price: two code paths and a merge step, but it caps write amplification and keeps p99 read latency flat.",
           he: "Fan-out היברידי. חשבונות רגילים: fan-out on write לרשימות inbox לכל משתמש ב-Redis (עד בערך 800 ids לכל אחד) דרך תור של fan-out workers, כך שקריאה היא שליפה של רשימה אחת. חשבונות מעל סף (בערך 100k followers) לא נדחפים; בזמן הקריאה אני ממזג את ה-inbox עם הפוסטים האחרונים של הסלבריטאים שאתה עוקב אחריהם (קבוצה קטנה שנמצאת ב-cache). משתמשים לא פעילים (בלי login ב-30 יום) מדלגים עליהם ב-push ובונים להם inbox מחדש בעצלות. מחיר: שני מסלולי קוד ושלב מיזוג, אבל זה מגביל את ה-write amplification ושומר על p99 קריאה שטוח." } },
    { q: { en: "Your order service writes to Postgres and publishes OrderCreated to Kafka. Sometimes the event is missing. Why, and how do you fix it?", he: "שירות ההזמנות שלך כותב ל-Postgres ומפרסם OrderCreated ל-Kafka. לפעמים ה-event חסר. למה, ואיך מתקנים?" },
      a: { en: "Dual write: the process can crash (or Kafka can time out) after COMMIT and before publish, or publish succeeds and the transaction rolls back. Fix with a transactional outbox: insert the event row in the same transaction, and have a relay or Debezium (reading the WAL) publish it. Delivery becomes at-least-once, so consumers dedupe by event id. Monitor relay lag and replication slot size.",
           he: "Dual write: התהליך יכול ליפול (או ש-Kafka יעשה timeout) אחרי ה-COMMIT ולפני הפרסום, או שהפרסום מצליח וה-transaction עושה rollback. התיקון: transactional outbox — מכניסים את שורת ה-event באותה transaction, ו-relay או Debezium (שקורא את ה-WAL) מפרסם אותה. ה-delivery נהיה at-least-once, אז ה-consumers עושים dedupe לפי event id. מנטרים את ה-lag של ה-relay ואת הגודל של ה-replication slot." } },
    { q: { en: "When would you choose active-passive over active-active multi-region?", he: "מתי תבחר multi-region של active-passive על פני active-active?" },
      a: { en: "When the data needs a single source of truth (balances, inventory, unique usernames) and the business accepts an RPO of seconds and an RTO of minutes. Active-active only pays off if writes must be local in every region and you can resolve conflicts (per-key home region, CRDTs) — it roughly doubles cost and complexity. Many systems go active-active for stateless reads and keep writes active-passive per partition.",
           he: "כשהנתונים צריכים מקור אמת יחיד (יתרות, מלאי, שמות משתמש ייחודיים) והעסק מקבל RPO של שניות ו-RTO של דקות. Active-active משתלם רק אם הכתיבות חייבות להיות מקומיות בכל אזור ואתה יודע לפתור קונפליקטים (home region לכל key, CRDTs) — זה בערך מכפיל את העלות והמורכבות. הרבה מערכות עושות active-active לקריאות stateless ומשאירות את הכתיבות active-passive לכל partition." } }
  ],
  quiz: [
    { q: { en: "A counter for one viral video gets 200k increments/s and melts its Redis shard. Best first fix?", he: "מונה של סרטון ויראלי אחד מקבל 200k הגדלות בשנייה ומפיל את ה-shard שלו ב-Redis. מה התיקון הראשון הכי טוב?" },
      options: [
        { en: "Move the counter to Postgres with SERIALIZABLE isolation", he: "להעביר את המונה ל-Postgres עם isolation של SERIALIZABLE" },
        { en: "Split the key into N sub-keys, write to a random one, sum on read", he: "לפצל את ה-key ל-N תתי-keys, לכתוב לאחד אקראי ולסכום בקריאה" },
        { en: "Switch from consistent hashing to hash % N", he: "לעבור מ-consistent hashing ל-hash % N" },
        { en: "Add a read replica to the shard", he: "להוסיף read replica ל-shard" }
      ],
      answer: 1,
      explain: { en: "It's a hot write key. Splitting spreads writes over N shards at the cost of N reads (or a periodic rollup). Replicas don't help writes; rehashing still sends one key to one node.", he: "זה hot key של כתיבה. פיצול מפזר את הכתיבות על N shard-ים במחיר של N קריאות (או rollup תקופתי). Replicas לא עוזרים לכתיבות; שינוי ה-hashing עדיין שולח key אחד ל-node אחד." } },
    { q: { en: "You need daily unique visitors per page for 50M pages, approximate is fine. What fits?", he: "צריך מבקרים ייחודיים יומיים לכל עמוד, ל-50M עמודים, ומספיק בקירוב. מה מתאים?" },
      options: [
        { en: "A SET of user ids per page in Redis", he: "SET של user ids לכל עמוד ב-Redis" },
        { en: "Count-Min Sketch per page", he: "Count-Min Sketch לכל עמוד" },
        { en: "HyperLogLog per page per day", he: "HyperLogLog לכל עמוד לכל יום" },
        { en: "A Bloom filter per page", he: "Bloom filter לכל עמוד" }
      ],
      answer: 2,
      explain: { en: "HLL counts distinct elements in ≤ 12 KB with ~0.81% error and merges across days. A SET grows with every user; Count-Min estimates frequency, not cardinality; a Bloom filter answers membership.", he: "HLL סופר איברים ייחודיים בפחות מ-12KB עם שגיאה של כ-0.81%, ומתמזג בין ימים. SET גדל עם כל משתמש; Count-Min מעריך תדירות ולא cardinality; Bloom filter עונה על שייכות." } },
    { q: { en: "Booking a trip reserves a flight (service A), a hotel (service B) and charges a card (service C), each with its own DB. Which pattern coordinates it?", he: "הזמנת טיול שומרת טיסה (שירות A), מלון (שירות B) ומחייבת כרטיס (שירות C), לכל אחד DB משלו. איזה pattern מתאם את זה?" },
      options: [
        { en: "A distributed 2PC transaction across the three databases", he: "Transaction מבוזרת של 2PC על שלושת ה-DBs" },
        { en: "A saga with compensating actions (cancel flight, release hotel, refund)", he: "Saga עם פעולות מפצות (ביטול טיסה, שחרור מלון, החזר כספי)" },
        { en: "Cache-aside in front of each service", he: "Cache-aside לפני כל שירות" },
        { en: "Consistent hashing of the booking id", he: "Consistent hashing של ה-booking id" }
      ],
      answer: 1,
      explain: { en: "Independent services and third parties rarely support 2PC, and it blocks on coordinator failure. A saga runs local steps and compensates on failure, accepting visible intermediate states.", he: "שירותים עצמאיים וצדדים שלישיים כמעט אף פעם לא תומכים ב-2PC, והוא נתקע כשהמתאם נופל. Saga מריצה צעדים מקומיים ומפצה בכישלון, ומקבלת על עצמה מצבי ביניים גלויים." } },
    { q: { en: "Why do presigned uploads matter for a video platform?", he: "למה presigned uploads חשובים לפלטפורמת וידאו?" },
      options: [
        { en: "They encrypt the video end to end", he: "הם מצפינים את הווידאו מקצה לקצה" },
        { en: "They make uploads idempotent automatically", he: "הם הופכים העלאות ל-idempotent אוטומטית" },
        { en: "Clients send bytes straight to object storage, so API servers don't proxy gigabytes", he: "הלקוחות שולחים את הבייטים ישר ל-object storage, כך ששרתי ה-API לא מעבירים דרכם ג'יגה-בייטים" },
        { en: "They remove the need for a CDN", he: "הם מבטלים את הצורך ב-CDN" }
      ],
      answer: 2,
      explain: { en: "The API only signs a short-lived, single-key URL; storage absorbs the bandwidth. You still validate after upload and use a CDN for playback.", he: "ה-API רק חותם על URL קצר-מועד ל-key אחד; האחסון סופג את רוחב הפס. עדיין בודקים אחרי ההעלאה, ומשתמשים ב-CDN לצפייה." } }
  ],
  playground: "hashring",
  related: ["arch-caching", "caching-deep", "db-sharding", "db-partitioning", "pr-idempotency", "data-cdc-debezium", "pr-rate-limiters", "staff-overload-metastable", "staff-cells-blast-radius", "staff-multi-region-data", "staff-exactly-once", "pr-cloud-patterns", "arch-queues"]
});

// ---------------------------------------------------------------------------
// 2. Windows Server & Active Directory for Infra Engineers
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "windows-active-directory",
  track: "foundations",
  order: 50,
  icon: "🪟",
  level: 2,
  minutes: 18,
  title: { en: "Windows Server & Active Directory for Infra Engineers", he: "Windows Server ו-Active Directory למהנדסי תשתיות" },
  tldr: {
    en: "Active Directory is a replicated LDAP directory + Kerberos KDC + DNS that holds every user, computer and policy in a Windows shop. If DNS, time or replication break, authentication breaks — and whoever owns a domain controller owns the company.",
    he: "Active Directory הוא directory של LDAP משוכפל + KDC של Kerberos + DNS, שמחזיק כל משתמש, מחשב ו-policy בארגון Windows. אם ה-DNS, השעון או ה-replication נשברים, ה-authentication נשבר — ומי שמחזיק domain controller מחזיק את כל החברה."
  },
  intro: {
    en: `<p>Monday, nine in the morning. Nobody in the office can log on to Windows, the file shares ask for a password and refuse it, and the internal apps answer with <code>KRB_AP_ERR_SKEW</code>. The Windows admin is on vacation. Over the weekend the domain controllers moved to a new virtualization host, and you're "the infra person", with years of Linux and no Active Directory.</p>
<p>Active Directory (AD) looks like a world of its own, but it's made of parts you know: a replicated database, DNS, a ticket service and clocks. We'll put them together one by one, and look at the attacks that aim at them. By the end you'll know what to check first on such a morning, and why whoever owns a domain controller owns the company.</p>`,
    he: `<p>יום ראשון, תשע בבוקר. אף אחד במשרד לא מצליח להתחבר ל-Windows, ה-file shares מבקשים סיסמה ודוחים אותה, והאפליקציות הפנימיות עונות <code>KRB_AP_ERR_SKEW</code>. מנהל ה-Windows בחופש. בסוף השבוע ה-domain controllers עברו ל-host וירטואליזציה חדש, ואתה "איש התשתיות", עם שנים של Linux ובלי שום ניסיון ב-Active Directory.</p>
<p>Active Directory (או בקיצור AD) נראה כמו עולם נפרד, אבל הוא בנוי מחלקים שאתה מכיר: DB משוכפל, DNS, שירות של tickets ושעונים. נרכיב אותם אחד אחרי השני, ונראה את ההתקפות שמכוונות אליהם. בסוף תדע מה לבדוק ראשון בבוקר כזה, ולמה מי ששולט ב-domain controller שולט בחברה.</p>`
  },
  analogy: {
    en: "AD is a country's passport office. The forest is the country (the real border), domains are states, OUs are the folders on the clerk's desk. Domain controllers are the offices — every office has a full copy of the citizen registry and can issue papers. Kerberos is the passport + visa system: you prove yourself once at the office and get a passport (TGT), then show it to get a visa (service ticket) for each building. Visas carry a timestamp, so if your watch is 6 minutes off, every guard turns you away.",
    he: "AD זה משרד הפנים של מדינה. ה-forest הוא המדינה (הגבול האמיתי), ה-domains הם מחוזות, ה-OUs הם התיקיות על השולחן של הפקיד. ה-domain controllers הם הלשכות — בכל לשכה יש עותק מלא של מרשם האוכלוסין והיא יכולה להנפיק מסמכים. Kerberos הוא מערכת הדרכון והוויזה: אתה מוכיח את עצמך פעם אחת בלשכה ומקבל דרכון (TGT), ואז מציג אותו כדי לקבל ויזה (service ticket) לכל בניין. על הוויזות יש חותמת זמן, אז אם השעון שלך זז ב-6 דקות, כל שומר מחזיר אותך."
  },
  sections: [
    {
      h: { en: "The building blocks, and why it all hangs on DNS", he: "אבני הבניין, ולמה הכול תלוי ב-DNS" },
      body: {
        en: `<p>AD is a directory of every user, computer and policy in the company. A server that holds a copy of it is a <strong>Domain Controller (DC)</strong>, a Windows Server running AD DS. Any DC accepts writes and replicates them to the others (multi-master), so run at least 2 per domain, and one in each site that needs local logons.</p>
<p>The data is organized in three levels:</p>
<ul>
<li>A <strong>forest</strong> is the security boundary. Its domains share one schema and one global catalog and trust each other transitively, so a compromised domain admin in any of them can usually reach the whole forest.</li>
<li>A <strong>domain</strong> (<code>corp.example.com</code>) is a partition for administration and replication, with its own password policy defaults and Domain Admins group.</li>
<li>An <strong>OU</strong> (Organizational Unit) is a container for delegating admin rights and linking Group Policy. It isn't a security principal: you can't grant permissions <em>to</em> an OU.</li>
</ul>
<p>A few operations can't be multi-master, because two DCs would hand out conflicting answers. Each belongs to one DC that holds a <strong>FSMO role</strong>. The third row is the one you'd feel first:</p>
<table>
<tr><th>Role</th><th>Scope</th><th>What breaks if it's down</th></tr>
<tr><td>Schema Master</td><td>Forest</td><td>Schema extensions (Exchange, Entra Connect prep) — rare</td></tr>
<tr><td>Domain Naming Master</td><td>Forest</td><td>Adding/removing domains — rare</td></tr>
<tr><td>PDC Emulator</td><td>Domain</td><td>Domain <strong>time source</strong>, password-change urgency, account lockout processing, default GPO editing target — you notice within minutes</td></tr>
<tr><td>RID Master</td><td>Domain</td><td>DCs hand out SIDs from 500-RID pools; when a DC's pool runs out, new users/computers fail</td></tr>
<tr><td>Infrastructure Master</td><td>Domain</td><td>Cross-domain group membership references go stale</td></tr>
</table>
<p>How does a client find any of these servers? Through DNS, <strong>AD's nervous system</strong>. DCs register SRV records such as <code>_ldap._tcp.dc._msdcs.corp.example.com</code> and <code>_kerberos._tcp.corp.example.com</code> in AD-integrated zones. Every domain member must therefore use the DCs' DNS servers, or ones that forward to them. Pointing a member at <code>8.8.8.8</code> is the #1 cause of "domain not found"; resolve external names with forwarders or conditional forwarders instead.</p>
<p>Two commands show who holds the roles, and which DC this machine found:</p>
<pre>PS&gt; netdom query fsmo
Schema master               DC01.corp.example.com
Domain naming master        DC01.corp.example.com
PDC                         DC01.corp.example.com
RID pool manager            DC02.corp.example.com
Infrastructure master       DC02.corp.example.com
The command completed successfully.

PS&gt; nltest /dsgetdc:corp.example.com
           DC: \\\\DC02.corp.example.com
      Address: \\\\10.0.1.11
     Dom Name: corp.example.com
  Forest Name: corp.example.com
 Dc Site Name: TLV
Our Site Name: TLV
        Flags: GC DS LDAP KDC TIMESERV WRITABLE DNS_DC DNS_DOMAIN DNS_FOREST CLOSE_SITE FULL_SECRET WS DS_8 DS_9 DS_10</pre>
<p>This machine is in site TLV and got a DC in the same site. The flags say what that DC offers: KDC means Kerberos, TIMESERV means time, GC means global catalog. If discovery works and logons still fail, check the ports between members and DCs: DNS 53, Kerberos 88 (TCP/UDP), RPC endpoint mapper 135 + dynamic 49152-65535, LDAP 389, SMB 445 (SYSVOL/GPO), kpasswd 464, LDAPS 636, Global Catalog 3268/3269, NTP 123/UDP.</p>
<p>So the client has found a DC. What do they say to each other?</p>`,
        he: `<p>AD הוא ספרייה של כל משתמש, מחשב ו-policy בחברה. שרת שמחזיק עותק שלה נקרא <strong>Domain Controller (DC)</strong>, והוא Windows Server שמריץ AD DS. כל DC מקבל כתיבות ומשכפל אותן לאחרים (multi-master), אז הרץ לפחות 2 לכל domain, ואחד בכל site שצריך בו login מקומי.</p>
<p>הנתונים מאורגנים בשלוש רמות:</p>
<ul>
<li>ה-<strong>forest</strong> הוא גבול האבטחה. ה-domains שלו חולקים schema אחד ו-global catalog אחד, ויש ביניהם trust טרנזיטיבי, ולכן domain admin שנפרץ באחד מהם יכול בדרך כלל להגיע לכל ה-forest.</li>
<li>ה-<strong>domain</strong> (<code>corp.example.com</code>) הוא מחיצה לניהול ול-replication, עם ברירות מחדל משלו למדיניות סיסמאות וקבוצת Domain Admins משלו.</li>
<li>ה-<strong>OU</strong> (קיצור של Organizational Unit) הוא מכל להאצלת הרשאות admin ולקישור Group Policy. הוא לא security principal: אי אפשר לתת הרשאות ל-OU עצמו.</li>
</ul>
<p>יש כמה פעולות שלא יכולות להיות multi-master, כי שני DCs היו נותנים תשובות סותרות. כל אחת שייכת ל-DC אחד שמחזיק <strong>תפקיד FSMO</strong>. את השורה השלישית תרגיש ראשונה:</p>
<table>
<tr><th>תפקיד</th><th>Scope</th><th>מה נשבר אם הוא למטה</th></tr>
<tr><td>Schema Master</td><td>Forest</td><td>הרחבות schema (Exchange, הכנה ל-Entra Connect) — נדיר</td></tr>
<tr><td>Domain Naming Master</td><td>Forest</td><td>הוספה או הסרה של domains — נדיר</td></tr>
<tr><td>PDC Emulator</td><td>Domain</td><td><strong>מקור הזמן</strong> של ה-domain, דחיפות בשינויי סיסמה, עיבוד account lockout, יעד ברירת המחדל לעריכת GPO — מרגישים את זה תוך דקות</td></tr>
<tr><td>RID Master</td><td>Domain</td><td>ה-DCs מחלקים SIDs מתוך pools של 500 RIDs; כשה-pool של DC נגמר, יצירת משתמשים ומחשבים חדשים נכשלת</td></tr>
<tr><td>Infrastructure Master</td><td>Domain</td><td>הפניות לחברות בקבוצות בין domains נהיות לא מעודכנות</td></tr>
</table>
<p>איך לקוח מוצא את השרתים האלה? דרך DNS, <strong>מערכת העצבים של AD</strong>. ה-DCs רושמים רשומות SRV כמו <code>_ldap._tcp.dc._msdcs.corp.example.com</code> ו-<code>_kerberos._tcp.corp.example.com</code> ב-zones שמשולבים ב-AD. לכן כל מחשב ב-domain חייב להשתמש בשרתי ה-DNS של ה-DCs, או בכאלה שמעבירים אליהם. להפנות מחשב ל-<code>8.8.8.8</code> זאת הסיבה מספר 1 ל-"domain not found". לשמות חיצוניים משתמשים ב-forwarders או ב-conditional forwarders.</p>
<p>שתי פקודות מראות מי מחזיק בתפקידים, ואיזה DC המחשב הזה מצא:</p>
<pre>PS&gt; netdom query fsmo
Schema master               DC01.corp.example.com
Domain naming master        DC01.corp.example.com
PDC                         DC01.corp.example.com
RID pool manager            DC02.corp.example.com
Infrastructure master       DC02.corp.example.com
The command completed successfully.

PS&gt; nltest /dsgetdc:corp.example.com
           DC: \\\\DC02.corp.example.com
      Address: \\\\10.0.1.11
     Dom Name: corp.example.com
  Forest Name: corp.example.com
 Dc Site Name: TLV
Our Site Name: TLV
        Flags: GC DS LDAP KDC TIMESERV WRITABLE DNS_DC DNS_DOMAIN DNS_FOREST CLOSE_SITE FULL_SECRET WS DS_8 DS_9 DS_10</pre>
<p>המחשב הזה נמצא ב-site בשם TLV, וקיבל DC מאותו site. ה-flags אומרים מה ה-DC הזה מציע: הסימון KDC פירושו Kerberos, הסימון TIMESERV פירושו זמן, ו-GC פירושו global catalog. אם הגילוי עובד וה-login עדיין נכשל, בדוק את הפורטים בין המחשבים ל-DCs: פורט 53 ל-DNS, פורט 88 ל-Kerberos (גם TCP וגם UDP), פורט 135 ל-RPC endpoint mapper ועוד הטווח הדינמי 49152-65535, פורט 389 ל-LDAP, פורט 445 ל-SMB (בשביל SYSVOL ו-GPO), פורט 464 ל-kpasswd, פורט 636 ל-LDAPS, הפורטים 3268 ו-3269 ל-Global Catalog, ופורט 123 ב-UDP ל-NTP.</p>
<p>הלקוח מצא DC. מה הם אומרים זה לזה?</p>`
      }
    },
    {
      h: { en: "Logging on: Kerberos, the clock, and the old NTLM", he: "ה-login: Kerberos, השעון, ו-NTLM הישן" },
      body: {
        en: `<p>The default since Windows 2000 is <strong>Kerberos</strong>. You prove who you are once, and from then on you show tickets:</p>
<ol>
<li><strong>AS-REQ/AS-REP</strong>: at logon the client proves it knows the password by encrypting a timestamp with a key derived from it (pre-auth). It gets a <strong>TGT</strong>, encrypted with the key of the <code>krbtgt</code> account, valid for 10 h by default and renewable for 7 days.</li>
<li><strong>TGS-REQ/TGS-REP</strong>: to reach <code>HTTP/intranet.corp.example.com</code> the client shows the TGT and gets a <strong>service ticket</strong>, encrypted with the key of the service account (found by its SPN, the service's registered name).</li>
<li><strong>AP-REQ</strong>: the client hands that ticket to the service, which decrypts it locally, with no trip to the DC. Mutual authentication is possible.</li>
</ol>
<p>Every step carries a timestamp, and by default the clocks may differ by at most <strong>5 minutes</strong>. Beyond that you get <code>KRB_AP_ERR_SKEW</code> and mass logon failures, which is exactly our Monday. Kerberos also needs <em>names</em>: connect by IP address and Windows falls back to NTLM.</p>
<p><strong>NTLM</strong> is the older challenge-response protocol, where the server asks the DC to verify each response (pass-through). It has no mutual authentication, its NT hash is as good as the password (pass-the-hash), and it can be relayed to LDAP/SMB/AD CS. Microsoft declared all versions <strong>deprecated in 2024</strong>. NTLMv1 is removed in Windows 11 24H2 and Windows Server 2025, and features like IAKerb and a local KDC are meant to cover the remaining fallbacks. Before you block anything, enable the "Network security: Restrict NTLM: Audit" policies and watch event 8004 on the DCs to see who still uses it.</p>
<p>Applications often skip both and query the directory over <strong>LDAP</strong>. On port 389 a simple bind sends the password in clear text, so use <strong>LDAPS</strong> (636, with a TLS cert on each DC) or StartTLS. Enforce LDAP signing + channel binding; new Windows Server 2025 deployments require signing by default. Give each app a dedicated read-only account, and use the Global Catalog (3268/3269) for forest-wide searches. Here is such a query, and then the ticket cache of a logged-on user:</p>
<pre>$ ldapsearch -H ldaps://dc01.corp.example.com -D "svc-ldap@corp.example.com" -W \\
    -b "DC=corp,DC=example,DC=com" "(sAMAccountName=alice)" memberOf
dn: CN=Alice Levi,OU=Engineering,OU=Users,DC=corp,DC=example,DC=com
memberOf: CN=sg-k8s-admins,OU=Groups,DC=corp,DC=example,DC=com

PS&gt; klist
Cached Tickets: (2)
#0&gt;  Client: alice @ CORP.EXAMPLE.COM
     Server: krbtgt/CORP.EXAMPLE.COM @ CORP.EXAMPLE.COM
     KerbTicket Encryption Type: AES-256-CTS-HMAC-SHA1-96
     Start Time: 11/14/2026 8:01:12 (local)
     End Time:   11/14/2026 18:01:12 (local)
     Renew Time: 11/21/2026 8:01:12 (local)</pre>
<p>The first command shows that alice is in <code>sg-k8s-admins</code>, the kind of group an app checks. The second shows her TGT: issued at 8:01, expired at 18:01, renewable for a week, just as the defaults say.</p>
<p>Alice changes her password only now and then. Who changes the password of a service, and how do settings reach a thousand machines?</p>`,
        he: `<p>ברירת המחדל מאז Windows 2000 היא <strong>Kerberos</strong>. מוכיחים פעם אחת מי אתה, ומשם והלאה מציגים tickets:</p>
<ol>
<li><strong>AS-REQ/AS-REP</strong>: ב-logon הלקוח מוכיח שהוא יודע את הסיסמה, בכך שהוא מצפין חותמת זמן במפתח שנגזר ממנה (pre-auth). הוא מקבל <strong>TGT</strong> שמוצפן במפתח של החשבון <code>krbtgt</code>, בתוקף ל-10 שעות כברירת מחדל, עם חידוש עד 7 ימים.</li>
<li><strong>TGS-REQ/TGS-REP</strong>: כדי להגיע ל-<code>HTTP/intranet.corp.example.com</code> הלקוח מציג את ה-TGT ומקבל <strong>service ticket</strong>, שמוצפן במפתח של חשבון השירות (מוצאים אותו לפי ה-SPN, השם הרשום של השירות).</li>
<li><strong>AP-REQ</strong>: הלקוח מעביר את ה-ticket הזה לשירות, שמפענח אותו מקומית בלי לפנות ל-DC. אפשר גם mutual authentication.</li>
</ol>
<p>בכל שלב יש חותמת זמן, וכברירת מחדל מותר לשעונים להיות שונים בלא יותר מ-<strong>5 דקות</strong>. מעבר לזה מקבלים <code>KRB_AP_ERR_SKEW</code> וכשלי login המוניים, וזה בדיוק הבוקר שלנו. Kerberos צריך גם <em>שמות</em>: אם מתחברים לפי כתובת IP, מערכת Windows נופלת חזרה ל-NTLM.</p>
<p><strong>NTLM</strong> הוא פרוטוקול challenge-response ישן יותר, שבו השרת מבקש מה-DC לאמת כל תשובה (pass-through). אין בו mutual authentication, ה-NT hash שלו שווה לסיסמה עצמה (pass-the-hash), ואפשר לעשות לו relay ל-LDAP, ל-SMB או ל-AD CS. מיקרוסופט הכריזה על כל הגרסאות כ-<strong>deprecated ב-2024</strong>. את NTLMv1 כבר הסירו ב-Windows 11 24H2 וב-Windows Server 2025, ופיצ'רים כמו IAKerb ו-local KDC אמורים לכסות את ה-fallbacks שנשארו. לפני שאתה חוסם משהו, הפעל את ה-policies של "Network security: Restrict NTLM: Audit" ועקוב אחרי event 8004 ב-DCs, כדי לראות מי עוד משתמש בו.</p>
<p>אפליקציות מדלגות לא פעם על שניהם ושואלות את הספרייה ב-<strong>LDAP</strong>. הפעולה simple bind בפורט 389 שולחת את הסיסמה בטקסט גלוי, אז השתמש ב-<strong>LDAPS</strong> (פורט 636, עם תעודת TLS על כל DC) או ב-StartTLS. אכוף LDAP signing ו-channel binding. התקנות חדשות של Windows Server 2025 כבר דורשות signing כברירת מחדל. תן לכל אפליקציה חשבון read-only משלה, ולחיפושים על כל ה-forest השתמש ב-Global Catalog (הפורטים 3268 ו-3269). הנה שאילתה כזאת, ואחריה ה-ticket cache של משתמשת מחוברת:</p>
<pre>$ ldapsearch -H ldaps://dc01.corp.example.com -D "svc-ldap@corp.example.com" -W \\
    -b "DC=corp,DC=example,DC=com" "(sAMAccountName=alice)" memberOf
dn: CN=Alice Levi,OU=Engineering,OU=Users,DC=corp,DC=example,DC=com
memberOf: CN=sg-k8s-admins,OU=Groups,DC=corp,DC=example,DC=com

PS&gt; klist
Cached Tickets: (2)
#0&gt;  Client: alice @ CORP.EXAMPLE.COM
     Server: krbtgt/CORP.EXAMPLE.COM @ CORP.EXAMPLE.COM
     KerbTicket Encryption Type: AES-256-CTS-HMAC-SHA1-96
     Start Time: 11/14/2026 8:01:12 (local)
     End Time:   11/14/2026 18:01:12 (local)
     Renew Time: 11/21/2026 8:01:12 (local)</pre>
<p>הפקודה הראשונה מראה ש-alice נמצאת ב-<code>sg-k8s-admins</code>, קבוצה מהסוג שאפליקציות בודקות. השנייה מראה את ה-TGT שלה: הונפק ב-8:01, פג ב-18:01, וניתן לחידוש במשך שבוע, בדיוק לפי ברירות המחדל.</p>
<p>alice מחליפה סיסמה רק מדי פעם. מי מחליף את הסיסמה של שירות, ואיך הגדרות מגיעות לאלף מחשבים?</p>`
      }
    },
    {
      h: { en: "Keeping it running: policies, service accounts, replication", he: "התפעול השוטף: policies, חשבונות שירות, replication" },
      body: {
        en: `<p>Settings travel through <strong>Group Policy</strong>: security baselines, drive maps, firewall, LAPS. A policy (GPO) is an object in AD plus files in <code>SYSVOL</code>, a folder that all DCs share. Several GPOs can apply to one machine, in the order <strong>LSDOU</strong>: Local → Site → Domain → OU, nested OUs last. The last one wins, unless a link is marked <em>Enforced</em>. <em>Block Inheritance</em> on an OU stops the parents' links, except enforced ones. Members refresh every 90 min plus a random offset of up to 30 min, and DCs every 5 min. When a setting doesn't arrive, run <code>gpresult /h report.html</code> to see which GPO won, and <code>gpupdate /force</code> to refresh now.</p>
<p><strong>Service accounts</strong> are where shortcuts pile up. The classic: a user account <code>svc-sql</code>, in Domain Admins, whose password was set in 2014 and never expires. Use a <strong>gMSA</strong> (group Managed Service Account) instead. AD generates a 240-byte random password and rotates it every 30 days by default, and no human ever sees it. It works for services, scheduled tasks, IIS app pools and Windows containers on AKS. Notice who is allowed to fetch the password:</p>
<pre>PS&gt; Add-KdsRootKey -EffectiveImmediately          # once per forest; wait ~10 h for replication before use
PS&gt; New-ADServiceAccount -Name gmsa-web -DNSHostName gmsa-web.corp.example.com \`
      -PrincipalsAllowedToRetrieveManagedPassword "sg-web-servers"
PS&gt; Install-ADServiceAccount gmsa-web             # on each web server
PS&gt; Test-ADServiceAccount gmsa-web
True
# configure the service to log on as CORP\\gmsa-web$ with an empty password</pre>
<p>Only computers in <code>sg-web-servers</code> can retrieve it, through <code>PrincipalsAllowedToRetrieveManagedPassword</code>. <code>True</code> from the test means this server is one of them.</p>
<p>All of this data must reach every DC. In AD <strong>replication</strong>, each change gets an <strong>USN</strong> (a sequence number) and is copied per attribute. <em>Sites</em> map subnets to physical locations, so that clients find a nearby DC and replication respects WAN links. Inside a site changes are notified within ~15 s. Between sites they follow a schedule, every 180 min by default and 15 at the least. The KCC builds the topology, and SYSVOL replicates separately, with DFSR. One command shows the health of it all:</p>
<pre>PS&gt; repadmin /replsummary
Source DSA          largest delta    fails/total %   error
 DC01                     08m:12s    0 /  10    0
 DC02                     07m:55s    0 /  10    0
 DC03-LON              02h:41m:03s    5 /   5  100  (1722) The RPC server is unavailable.</pre>
<p>DC03-LON fails 5 out of 5 times, and the error says that RPC is unavailable: a firewall, or a DC that is down. It can't stay like that. Deleted objects are remembered as tombstones for 180 days, and a DC that was offline longer must not come back, or it will revive them (lingering objects). For a similar reason, never restore a DC from a VM snapshot without VM-GenerationID support. It would reuse old sequence numbers, a silent divergence called <strong>USN rollback</strong>.</p>
<p>That's the office network. What about SaaS apps, Azure and your Linux servers?</p>`,
        he: `<p>הגדרות עוברות דרך <strong>Group Policy</strong>: security baselines, מיפוי כוננים, firewall, LAPS. כל policy (נקרא GPO) הוא אובייקט ב-AD ועוד קבצים ב-<code>SYSVOL</code>, תיקייה שמשותפת לכל ה-DCs. על מחשב אחד יכולים לחול כמה GPOs, לפי הסדר <strong>LSDOU</strong>: Local ← Site ← Domain ← OU, כש-OUs מקוננים אחרונים. האחרון מנצח, אלא אם link מסומן <em>Enforced</em>. <em>Block Inheritance</em> על OU עוצר links מההורים, חוץ מ-links שהם enforced. מחשבים מתרעננים כל 90 דקות ועוד היסט אקראי של עד 30 דקות, ו-DCs כל 5 דקות. כשהגדרה לא מגיעה, הרץ <code>gpresult /h report.html</code> כדי לראות איזה GPO ניצח, ו-<code>gpupdate /force</code> כדי לרענן עכשיו.</p>
<p><strong>חשבונות שירות</strong> הם המקום שבו נערמים קיצורי הדרך. הקלאסי: חשבון משתמש בשם <code>svc-sql</code>, בתוך Domain Admins, עם סיסמה שהוגדרה ב-2014 ולא פגה אף פעם. במקומו השתמש ב-<strong>gMSA</strong> (קיצור של group Managed Service Account). ה-AD מייצר סיסמה אקראית של 240 בייטים ומחליף אותה כל 30 יום כברירת מחדל, ואף אדם לא רואה אותה. זה עובד לשירותים, ל-scheduled tasks, ל-app pools של IIS ול-Windows containers ב-AKS. שים לב למי מותר לשלוף את הסיסמה:</p>
<pre>PS&gt; Add-KdsRootKey -EffectiveImmediately          # once per forest; wait ~10 h for replication before use
PS&gt; New-ADServiceAccount -Name gmsa-web -DNSHostName gmsa-web.corp.example.com \`
      -PrincipalsAllowedToRetrieveManagedPassword "sg-web-servers"
PS&gt; Install-ADServiceAccount gmsa-web             # on each web server
PS&gt; Test-ADServiceAccount gmsa-web
True
# configure the service to log on as CORP\\gmsa-web$ with an empty password</pre>
<p>רק מחשבים שבקבוצה <code>sg-web-servers</code> יכולים לשלוף אותה, דרך <code>PrincipalsAllowedToRetrieveManagedPassword</code>. התשובה <code>True</code> בבדיקה אומרת שהשרת הזה הוא אחד מהם.</p>
<p>כל הנתונים האלה צריכים להגיע לכל DC. ב-<strong>replication</strong> של AD, כל שינוי מקבל <strong>USN</strong> (מספר רצף) ומועתק ברמת ה-attribute. <em>Sites</em> ממפים subnets למיקומים פיזיים, כדי שלקוחות ימצאו DC קרוב וה-replication יתחשב בקווי ה-WAN. בתוך site מודיעים על שינויים תוך 15 שניות בערך. בין sites עובדים לפי לוח זמנים, כל 180 דקות כברירת מחדל ו-15 לכל הפחות. ה-KCC בונה את הטופולוגיה, ו-SYSVOL משוכפל בנפרד, עם DFSR. פקודה אחת מראה את הבריאות של כל זה:</p>
<pre>PS&gt; repadmin /replsummary
Source DSA          largest delta    fails/total %   error
 DC01                     08m:12s    0 /  10    0
 DC02                     07m:55s    0 /  10    0
 DC03-LON              02h:41m:03s    5 /   5  100  (1722) The RPC server is unavailable.</pre>
<p>DC03-LON נכשל 5 פעמים מתוך 5, והשגיאה אומרת ש-RPC לא זמין: firewall, או DC שלמטה. אי אפשר להשאיר את זה ככה. אובייקטים שנמחקו נזכרים כ-tombstones במשך 180 יום, ו-DC שהיה offline יותר מזה אסור שיחזור, כי הוא יחיה אותם מחדש (lingering objects). מסיבה דומה, אף פעם אל תשחזר DC מ-snapshot של VM בלי תמיכה ב-VM-GenerationID. הוא ישתמש שוב במספרי רצף ישנים, וזאת סטייה שקטה שנקראת <strong>USN rollback</strong>.</p>
<p>זאת הרשת של המשרד. מה עם אפליקציות SaaS, עם Azure ועם שרתי ה-Linux שלך?</p>`
      }
    },
    {
      h: { en: "Beyond the office: Entra ID, hybrid identity, and Linux", he: "מחוץ למשרד: Entra ID, זהות היברידית, ו-Linux" },
      body: {
        en: `<p>For the cloud Microsoft has a different product with a confusingly similar old name, Azure AD, now Entra ID. Compare the protocols row first, because the rest follows from it:</p>
<table>
<tr><th></th><th>AD DS (on-prem)</th><th>Microsoft Entra ID (formerly Azure AD)</th></tr>
<tr><td>Protocols</td><td>Kerberos, NTLM, LDAP</td><td>OIDC, OAuth 2.0, SAML, SCIM</td></tr>
<tr><td>Structure</td><td>Forest / domains / OUs</td><td>Flat tenant; administrative units, groups</td></tr>
<tr><td>Device policy</td><td>Group Policy</td><td>Intune (MDM), Conditional Access</td></tr>
<tr><td>Where it lives</td><td>Your DCs</td><td>Microsoft-run SaaS</td></tr>
<tr><td>Good for</td><td>File shares, legacy apps, Windows logon on LAN</td><td>SaaS SSO, MFA, cloud apps, Azure RBAC</td></tr>
</table>
<p>So Entra ID is <em>not</em> "AD in the cloud": no LDAP, no Kerberos for arbitrary servers, no GPO. If you need those in Azure, run DCs on VMs or use Entra Domain Services (managed, limited).</p>
<p>Most companies have both and connect them, which is called <strong>hybrid</strong> identity. <em>Entra Connect Sync</em> copies users and groups from AD to Entra ID every 30 min, and <em>Entra Cloud Sync</em> is the lighter alternative. Then you choose where the password is checked:</p>
<ul>
<li><strong>Password Hash Sync</strong>: a hash of the NT hash is synced to Entra ID. It's the simplest, it works when on-prem is down, and it's Microsoft's recommendation.</li>
<li><strong>Pass-through Authentication</strong>: agents validate against the on-prem DCs.</li>
<li><strong>Federation</strong> with AD FS: the most complex, and many orgs are migrating off it.</li>
</ul>
<p>The Entra Connect server holds powerful sync credentials, so protect it like a DC.</p>
<p><strong>Linux servers</strong> can join AD itself, with realmd and SSSD (RHEL/Ubuntu; the install line below is for RHEL). Follow it from discovery to a user that Linux recognizes:</p>
<pre>$ sudo dnf install -y realmd sssd adcli krb5-workstation oddjob-mkhomedir samba-common-tools
$ realm discover corp.example.com
corp.example.com
  type: kerberos
  realm-name: CORP.EXAMPLE.COM
  domain-name: corp.example.com
  configured: no
  server-software: active-directory
  client-software: sssd
$ sudo realm join -U admin.alice corp.example.com
$ sudo realm permit -g sg-linux-admins@corp.example.com
$ id alice@corp.example.com
uid=1286401103(alice@corp.example.com) gid=1286400513(domain users@corp.example.com) groups=...,1286412104(sg-linux-admins@corp.example.com)

# /etc/sssd/sssd.conf (excerpt)
[domain/corp.example.com]
id_provider = ad
access_provider = ad
use_fully_qualified_names = False
fallback_homedir = /home/%u
ad_gpo_access_control = enforcing</pre>
<p><code>realm discover</code> found the domain through DNS alone, <code>realm permit</code> limited logons to one AD group, and <code>id</code> shows that alice now has a Linux uid and her AD groups. The SSSD settings then allow short user names and apply GPO-based access control.</p>
<blockquote>💡 Real world: Linux joined to AD needs the same three things Windows does: DC DNS (<code>dig SRV _ldap._tcp.corp.example.com</code> must answer), synced time (chrony), and Kerberos ports open. Most "realm join failed" tickets are one of those.</blockquote>
<p>One directory now opens Windows, Linux and the cloud. Attackers know that too.</p>`,
        he: `<p>לענן יש למיקרוסופט מוצר אחר, עם שם ישן ומבלבל, Azure AD, שנקרא היום Entra ID. השווה קודם את שורת הפרוטוקולים, כי כל השאר נובע ממנה:</p>
<table>
<tr><th></th><th>AD DS (מקומי)</th><th>Microsoft Entra ID (לשעבר Azure AD)</th></tr>
<tr><td>פרוטוקולים</td><td>Kerberos, NTLM, LDAP</td><td>OIDC, OAuth 2.0, SAML, SCIM</td></tr>
<tr><td>מבנה</td><td>Forest / domains / OUs</td><td>Tenant שטוח; administrative units, קבוצות</td></tr>
<tr><td>מדיניות מכשירים</td><td>Group Policy</td><td>Intune (MDM), Conditional Access</td></tr>
<tr><td>איפה זה רץ</td><td>ה-DCs שלך</td><td>SaaS שמיקרוסופט מריצה</td></tr>
<tr><td>טוב בשביל</td><td>File shares, אפליקציות legacy, login ל-Windows ברשת המקומית</td><td>SSO ל-SaaS, MFA, אפליקציות ענן, Azure RBAC</td></tr>
</table>
<p>כלומר, Entra ID הוא <em>לא</em> "AD בענן": אין LDAP, אין Kerberos לשרתים שרירותיים, אין GPO. אם אתה צריך אותם ב-Azure, הרץ DCs על VMs או השתמש ב-Entra Domain Services (מנוהל, מוגבל).</p>
<p>ברוב החברות יש את שניהם ומחברים ביניהם, ולזה קוראים זהות <strong>היברידית</strong>. <em>Entra Connect Sync</em> מעתיק משתמשים וקבוצות מ-AD ל-Entra ID כל 30 דקות, ו-<em>Entra Cloud Sync</em> הוא החלופה הקלה יותר. אחר כך בוחרים איפה בודקים את הסיסמה:</p>
<ul>
<li><strong>Password Hash Sync</strong>: מסנכרנים ל-Entra ID hash של ה-NT hash. זה הכי פשוט, עובד גם כשהצד המקומי למטה, וזאת ההמלצה של מיקרוסופט.</li>
<li><strong>Pass-through Authentication</strong>: agents מאמתים מול ה-DCs המקומיים.</li>
<li><strong>Federation</strong> עם AD FS: הכי מורכב, והרבה ארגונים עוזבים אותו.</li>
</ul>
<p>שרת ה-Entra Connect מחזיק credentials חזקים של סנכרון, אז הגן עליו כמו על DC.</p>
<p><strong>שרתי Linux</strong> יכולים להצטרף ל-AD עצמו, עם realmd ו-SSSD (גם ב-RHEL וגם ב-Ubuntu; שורת ההתקנה כאן היא של RHEL). עקוב מהגילוי ועד למשתמש ש-Linux מזהה:</p>
<pre>$ sudo dnf install -y realmd sssd adcli krb5-workstation oddjob-mkhomedir samba-common-tools
$ realm discover corp.example.com
corp.example.com
  type: kerberos
  realm-name: CORP.EXAMPLE.COM
  domain-name: corp.example.com
  configured: no
  server-software: active-directory
  client-software: sssd
$ sudo realm join -U admin.alice corp.example.com
$ sudo realm permit -g sg-linux-admins@corp.example.com
$ id alice@corp.example.com
uid=1286401103(alice@corp.example.com) gid=1286400513(domain users@corp.example.com) groups=...,1286412104(sg-linux-admins@corp.example.com)

# /etc/sssd/sssd.conf (excerpt)
[domain/corp.example.com]
id_provider = ad
access_provider = ad
use_fully_qualified_names = False
fallback_homedir = /home/%u
ad_gpo_access_control = enforcing</pre>
<p>הפקודה <code>realm discover</code> מצאה את ה-domain רק דרך DNS, <code>realm permit</code> הגבילה את ה-login לקבוצת AD אחת, ו-<code>id</code> מראה שעכשיו יש למשתמשת alice uid ב-Linux, ואיתו קבוצות ה-AD שלה. ההגדרות של SSSD מאפשרות שמות משתמש קצרים ומפעילות בקרת גישה לפי GPO.</p>
<blockquote>💡 מהשטח: Linux שמצורף ל-AD צריך את אותם שלושה דברים ש-Windows צריך: DNS של ה-DCs (הפקודה <code>dig SRV _ldap._tcp.corp.example.com</code> חייבת להחזיר תשובה), שעון מסונכרן (chrony), ופורטים פתוחים של Kerberos. רוב הטיקטים על "realm join failed" הם אחד מהשלושה.</blockquote>
<p>ספרייה אחת פותחת עכשיו את Windows, את Linux ואת הענן. גם התוקפים יודעים את זה.</p>`
      }
    },
    {
      h: { en: "Attacks, admin tiers, and the commands for Monday morning", he: "התקפות, רמות admin, והפקודות לבוקר של התקלה" },
      body: {
        en: `<p>Each of the three famous attacks uses something we've already seen. Try to connect every row to its cause: the service ticket, the NT hash, the <code>krbtgt</code> key.</p>
<table>
<tr><th>Attack</th><th>How it works</th><th>Defense</th></tr>
<tr><td><strong>Kerberoasting</strong></td><td>Any domain user can request a service ticket for any SPN; the ticket is encrypted with the service account's password hash → crack it offline (RC4 tickets crack fast)</td><td>gMSA (240-byte random passwords), 25+ char passwords on remaining accounts, disable RC4 / require AES, alert on bursts of event 4769 with encryption type 0x17</td></tr>
<tr><td><strong>Pass-the-hash</strong></td><td>Steal an NT hash from LSASS memory, authenticate with NTLM without ever knowing the password; move laterally with the same local admin password everywhere</td><td>Windows LAPS (unique local admin passwords), Credential Guard, Protected Users group, restrict NTLM, no Domain Admin logons to workstations</td></tr>
<tr><td><strong>Golden ticket</strong></td><td>With the <code>krbtgt</code> hash (via DCSync or DC compromise) forge TGTs for anyone, valid for years</td><td>Protect Tier 0; detect DCSync (replication requests from non-DCs); after compromise reset <code>krbtgt</code> <strong>twice</strong>, ~10 h+ apart</td></tr>
</table>
<p>On Kerberoasting, Microsoft has already moved: DCs with the July 2026 updates assume AES when an account has no explicit encryption setting. Accounts that were explicitly set to allow RC4 stay exposed, so look for those.</p>
<p>All three get worse when a strong admin logs on to a weak machine and leaves credentials there. The <strong>tiering model</strong> (Microsoft's Enterprise Access Model) forbids it. Tier 0 is the identity control plane: DCs, AD CS, Entra Connect and their admins. Tier 1 is servers and apps, and Tier 2 is workstations. Credentials from a higher tier never touch a lower-tier machine, so admins get a separate account per tier and Privileged Access Workstations.</p>
<p>For daily work, these are the <strong>PowerShell essentials</strong> (RSAT ActiveDirectory module). The first half asks about accounts, the second about health:</p>
<pre>Get-ADUser alice -Properties LastLogonDate,PasswordLastSet,LockedOut,memberOf
Search-ADAccount -LockedOut | Select-Object Name,LastLogonDate
Unlock-ADAccount alice
Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties ServicePrincipalName   # kerberoastable list
Get-ADComputer -Filter 'OperatingSystem -like "*2012*"' | Measure-Object               # EOL servers
Get-ADGroupMember "Domain Admins" -Recursive
dcdiag /v /c /e /q              # all DCs, errors only
repadmin /showrepl DC03-LON
nltest /sc_verify:corp.example.com      # computer's secure channel to the domain
Test-ComputerSecureChannel -Repair      # fix "trust relationship ... failed"
w32tm /query /status            # time source and offset</pre>
<p>The <code>ServicePrincipalName</code> query lists what a Kerberoasting attacker would list, so run it before they do. <code>Test-ComputerSecureChannel -Repair</code> fixes a machine whose own account password no longer matches AD.</p>
<p><strong>Windows containers</strong> bring AD into Kubernetes. The base images are <code>mcr.microsoft.com/windows/servercore:ltsc2022</code> (~1.5 GB compressed) and <code>nanoserver:ltsc2022</code> (~120 MB, no PowerShell/.NET Framework). With process isolation, the only mode on AKS, the container's OS build must match the host's; elsewhere Hyper-V isolation relaxes that. On AKS, Windows runs in additional node pools (the system pool must be Linux) with names of ≤ 6 chars, and you pin workloads with <code>nodeSelector: kubernetes.io/os: windows</code>. The Pods can use a gMSA, via a credential spec, to reach SQL Server or file shares.</p>
<blockquote>⚠️ Production tip: check your AKS Windows node pools before an upgrade. Windows Server 2019 has been unsupported since March 1, 2026, and its node images are removed on April 1, 2027. Windows Server 2022 doesn't run on Kubernetes 1.37 and later. Plan the move to 2025, and rebuild images on the matching LTSC base.</blockquote>
<p>Back to Monday morning. Go through DNS, time, replication, in that order. <code>nltest /dsgetdc</code> finds a DC, so DNS works. <code>w32tm /query /status</code> on the PDC Emulator shows that it takes its time from the new virtualization host, whose clock is more than 5 minutes off. Turn off the hypervisor's time sync for the DCs, point the PDC Emulator at an external NTP source, and logons return as the clocks converge.</p>
<p>Remember those three, and that Tier 0 is worth protecting above everything else. To see how a login continues into web apps, read <a href="#/lesson/flow-login-sso">the SSO login flow</a>. For why clocks drift in the first place, continue to <a href="#/lesson/pr-time-timestamps">time and timestamps</a>.</p>`,
        he: `<p>כל אחת משלוש ההתקפות המפורסמות משתמשת במשהו שכבר ראינו. נסה לחבר כל שורה לסיבה שלה: ה-service ticket, ה-NT hash, או המפתח של <code>krbtgt</code>.</p>
<table>
<tr><th>התקפה</th><th>איך זה עובד</th><th>הגנה</th></tr>
<tr><td><strong>Kerberoasting</strong></td><td>כל משתמש ב-domain יכול לבקש service ticket לכל SPN; ה-ticket מוצפן ב-hash של הסיסמה של חשבון השירות ← שוברים אותו offline (tickets של RC4 נשברים מהר)</td><td>gMSA (סיסמאות אקראיות של 240 בייטים), סיסמאות של 25 תווים ומעלה לחשבונות שנשארו, ביטול RC4 ודרישת AES, התראה על התפרצויות של event 4769 עם encryption type 0x17</td></tr>
<tr><td><strong>Pass-the-hash</strong></td><td>גונבים NT hash מהזיכרון של LSASS, עושים authentication עם NTLM בלי לדעת את הסיסמה; זזים לרוחב עם אותה סיסמת local admin בכל המחשבים</td><td>Windows LAPS (סיסמת local admin ייחודית לכל מחשב), Credential Guard, קבוצת Protected Users, הגבלת NTLM, אין login של Domain Admin לתחנות עבודה</td></tr>
<tr><td><strong>Golden ticket</strong></td><td>עם ה-hash של <code>krbtgt</code> (דרך DCSync או פריצה ל-DC) מזייפים TGT לכל אחד, שתקף לשנים</td><td>להגן על Tier 0; לזהות DCSync (בקשות replication ממחשבים שאינם DCs); אחרי פריצה לאפס את <code>krbtgt</code> <strong>פעמיים</strong>, בהפרש של 10 שעות ומעלה</td></tr>
</table>
<p>בנושא Kerberoasting, מיקרוסופט כבר זזה: DCs עם העדכונים של יולי 2026 מניחים AES כשאין לחשבון הגדרת הצפנה מפורשת. חשבונות שהוגדר להם במפורש לאפשר RC4 נשארים חשופים, אז חפש אותם.</p>
<p>שלושתן מחמירות כש-admin חזק מתחבר למכונה חלשה ומשאיר בה credentials. <strong>מודל ה-tiering</strong> (ה-Enterprise Access Model של מיקרוסופט) אוסר את זה. Tier 0 הוא מישור השליטה של הזהויות: DCs, AD CS, Entra Connect וה-admins שלהם. Tier 1 הוא שרתים ואפליקציות, ו-Tier 2 הוא תחנות עבודה. Credentials מ-tier גבוה אף פעם לא נוגעים במכונה של tier נמוך יותר, ולכן ל-admins יש חשבון נפרד לכל tier ו-Privileged Access Workstations.</p>
<p>לעבודה היומיומית, אלה <strong>פקודות ה-PowerShell הבסיסיות</strong> (מהמודול ActiveDirectory של RSAT). החצי הראשון שואל על חשבונות, והשני על בריאות המערכת:</p>
<pre>Get-ADUser alice -Properties LastLogonDate,PasswordLastSet,LockedOut,memberOf
Search-ADAccount -LockedOut | Select-Object Name,LastLogonDate
Unlock-ADAccount alice
Get-ADUser -Filter 'ServicePrincipalName -like "*"' -Properties ServicePrincipalName   # kerberoastable list
Get-ADComputer -Filter 'OperatingSystem -like "*2012*"' | Measure-Object               # EOL servers
Get-ADGroupMember "Domain Admins" -Recursive
dcdiag /v /c /e /q              # all DCs, errors only
repadmin /showrepl DC03-LON
nltest /sc_verify:corp.example.com      # computer's secure channel to the domain
Test-ComputerSecureChannel -Repair      # fix "trust relationship ... failed"
w32tm /query /status            # time source and offset</pre>
<p>השאילתה על <code>ServicePrincipalName</code> מציגה את מה שתוקף Kerberoasting היה מציג, אז הרץ אותה לפניו. הפקודה <code>Test-ComputerSecureChannel -Repair</code> מתקנת מחשב שהסיסמה של החשבון שלו כבר לא תואמת לזו שב-AD.</p>
<p><strong>Windows containers</strong> מביאים את AD לתוך Kubernetes. ה-base images הם <code>mcr.microsoft.com/windows/servercore:ltsc2022</code> (בערך 1.5 GB דחוס) ו-<code>nanoserver:ltsc2022</code> (בערך 120 MB, בלי PowerShell ובלי .NET Framework). ב-process isolation, המצב היחיד ב-AKS, ה-build של מערכת ההפעלה בקונטיינר חייב להתאים ל-host. במקומות אחרים Hyper-V isolation מקל על זה. ב-AKS מריצים Windows ב-node pools נוספים (ה-system pool חייב להיות Linux) עם שמות של עד 6 תווים, ומצמידים אליהם workloads עם <code>nodeSelector: kubernetes.io/os: windows</code>. ה-Pod-ים יכולים להשתמש ב-gMSA, דרך credential spec, כדי להגיע ל-SQL Server או ל-file shares.</p>
<blockquote>⚠️ טיפ לפרודקשן: בדוק את ה-node pools של Windows ב-AKS לפני upgrade. Windows Server 2019 לא נתמך מאז 1 במרץ 2026, וה-node images שלו יוסרו ב-1 באפריל 2027. Windows Server 2022 לא רץ על Kubernetes 1.37 ומעלה. תכנן מעבר ל-2025, ובנה מחדש את ה-images על בסיס ה-LTSC המתאים.</blockquote>
<p>נחזור לבוקר של התקלה. עבור על DNS, על הזמן ועל ה-replication, בסדר הזה. <code>nltest /dsgetdc</code> מוצאת DC, כלומר ה-DNS עובד. <code>w32tm /query /status</code> על ה-PDC Emulator מראה שהוא לוקח את הזמן מ-host הווירטואליזציה החדש, שהשעון שלו סוטה ביותר מ-5 דקות. כבה את סנכרון הזמן של ה-hypervisor עבור ה-DCs, הפנה את ה-PDC Emulator למקור NTP חיצוני, וה-login יחזור לעבוד כשהשעונים יתיישרו.</p>
<p>זכור את השלושה האלה, ואת זה שעל Tier 0 מגינים לפני כל דבר אחר. כדי לראות איך login ממשיך אל אפליקציות web, קרא את השיעור על <a href="#/lesson/flow-login-sso">תהליך ה-login ב-SSO</a>. כדי להבין למה שעונים סוטים מלכתחילה, המשך אל השיעור על <a href="#/lesson/pr-time-timestamps">זמן ו-timestamps</a>.</p>`
      }
    }
  ],
  diagram: `        forest: corp.example.com  (security boundary)
        +-------------------------------------------------+
        | domain corp.example.com                         |
        |   DC01 (PDC, Schema, DomNaming) <-> DC02 (RID)  |   site TLV
        |        ^  AD-integrated DNS, SYSVOL (DFSR)       |
        |        |  inter-site replication (180 min)      |
        |   DC03-LON ------------------------------------  |   site LON
        |   OUs: Users / Servers / Workstations (GPO links)|
        +-------------------------------------------------+
  client --AS-REQ--> KDC (any DC) --TGT--> client --TGS-REQ--> KDC --ticket--> client --AP-REQ--> service
  AD --Entra Connect (every 30 min)--> Entra ID --OIDC/SAML--> SaaS apps`,
  handsOn: [
    { cmd: "nltest /dsgetdc:corp.example.com",
      what: { en: "Which DC did this machine locate, in which site, and does it hold KDC/TIMESERV/GC flags.", he: "איזה DC המחשב הזה מצא, באיזה site, והאם יש לו את הדגלים KDC/TIMESERV/GC." } },
    { cmd: "w32tm /query /source && w32tm /stripchart /computer:dc01.corp.example.com /samples:5 /dataonly",
      what: { en: "Where this machine gets time from, and its live offset to a DC. Anything near 300 s is a Kerberos outage waiting to happen.", he: "מאיפה המחשב הזה מקבל זמן, ומה ה-offset החי שלו מול DC. כל דבר שמתקרב ל-300 שניות הוא תקלת Kerberos שמחכה לקרות." } },
    { cmd: "repadmin /replsummary && dcdiag /e /q",
      what: { en: "Forest-wide replication health and DC diagnostics, errors only. Run it weekly, not just during incidents.", he: "בריאות ה-replication בכל ה-forest ודיאגנוסטיקה של ה-DCs, רק שגיאות. תריץ את זה כל שבוע, לא רק בתקלות." } },
    { cmd: "realm discover corp.example.com && kinit alice@CORP.EXAMPLE.COM && klist",
      what: { en: "From a Linux box: discover the domain via DNS SRV records and get a real Kerberos TGT from AD.", he: "ממכונת Linux: לגלות את ה-domain דרך רשומות DNS SRV ולקבל TGT אמיתי של Kerberos מ-AD." } }
  ],
  mnemonic: {
    en: "AD lives on DNS, Time and Replication — \"DTR\": if logons break, check DNS, then Time (5 minutes), then Replication. And Tier 0 is the crown jewels.",
    he: "AD חי על DNS, Time ו-Replication (\"DTR\"): כש-logins נשברים, תבדוק DNS, אחר כך שעון (5 דקות), ואחר כך replication. ו-Tier 0 הם יהלומי הכתר."
  },
  pitfalls: [
    { en: "Pointing domain members (or DCs themselves) at public DNS. SRV lookups fail, logons fall back to cached credentials, GPOs stop applying — and nothing looks obviously broken until a password change.",
      he: "להפנות מחשבים ב-domain (או את ה-DCs עצמם) ל-DNS ציבורי. חיפושי ה-SRV נכשלים, ה-logins נופלים ל-credentials שמורים, ה-GPOs מפסיקים לחול — ושום דבר לא נראה שבור באופן ברור עד שינוי הסיסמה הבא." },
    { en: "Letting the hypervisor set DC time (Hyper-V/VMware time sync) instead of the PDC Emulator → external NTP hierarchy. A host move or bad host clock shifts the DC by minutes and Kerberos fails domain-wide.",
      he: "לתת ל-hypervisor לקבוע את השעון של ה-DC (time sync של Hyper-V/VMware) במקום ההיררכיה של PDC Emulator ← NTP חיצוני. מעבר host או שעון host שגוי מזיזים את ה-DC בדקות ו-Kerberos נכשל בכל ה-domain." },
    { en: "Restoring a DC from a VM snapshot or cloning one. Without VM-GenerationID safeguards this causes USN rollback — silent, permanent replication divergence. Restore AD via system-state backup or rebuild the DC.",
      he: "לשחזר DC מ-snapshot של VM או לשכפל אחד. בלי ההגנות של VM-GenerationID זה גורם ל-USN rollback — פיצול שקט וקבוע ב-replication. משחזרים AD מגיבוי system state, או בונים את ה-DC מחדש." },
    { en: "Service accounts with SPNs, old passwords and admin rights. They are the first thing Kerberoasting finds. Move them to gMSA or at least long random passwords with AES only.",
      he: "חשבונות שירות עם SPNs, סיסמאות ישנות והרשאות admin. הם הדבר הראשון ש-Kerberoasting מוצא. תעביר אותם ל-gMSA, או לפחות לסיסמאות אקראיות ארוכות עם AES בלבד." }
  ],
  interview: [
    { q: { en: "Users report \"The trust relationship between this workstation and the primary domain failed\". What happened and how do you fix it?", he: "משתמשים מדווחים \"The trust relationship between this workstation and the primary domain failed\". מה קרה ואיך מתקנים?" },
      a: { en: "The computer account's password (rotated by the machine every 30 days) no longer matches what AD has — typically after restoring the VM from an old snapshot, reimaging with the same name, or an object deleted/reset in AD. Verify with nltest /sc_verify:corp.example.com. Fix by logging in with a local admin and running Test-ComputerSecureChannel -Repair -Credential (or Reset-ComputerMachinePassword), or rejoin as a last resort. Prevent it by not reverting domain members to old snapshots.",
           he: "הסיסמה של חשבון המחשב (שהמחשב מחליף כל 30 יום) כבר לא תואמת למה שיש ב-AD — בדרך כלל אחרי שחזור VM מ-snapshot ישן, התקנה מחדש עם אותו שם, או אובייקט שנמחק או אופס ב-AD. מאמתים עם nltest /sc_verify:corp.example.com. מתקנים ב-login עם local admin והרצה של Test-ComputerSecureChannel -Repair -Credential (או Reset-ComputerMachinePassword), או צירוף מחדש כמוצא אחרון. מונעים את זה בכך שלא מחזירים מחשבים ב-domain ל-snapshots ישנים." } },
    { q: { en: "Why is NTLM being deprecated, and how would you get rid of it in a 5,000-machine domain?", he: "למה NTLM יוצא משימוש, ואיך היית נפטר ממנו ב-domain של 5,000 מחשבים?" },
      a: { en: "NTLM has no mutual authentication, its hashes are password-equivalent (pass-the-hash), and it can be relayed to LDAP/SMB/AD CS. Plan: enable NTLM auditing on DCs and servers (event 8004 etc.), collect to a SIEM, group by source and target, fix root causes (access by IP or CNAME without SPN, apps hard-coded to NTLM, non-domain devices), kill NTLMv1 first, then restrict NTLM per server with exceptions lists, and finally deny domain-wide. Enforce SMB and LDAP signing meanwhile to blunt relay.",
           he: "ל-NTLM אין mutual authentication, ה-hashes שלו שקולים לסיסמה (pass-the-hash), ואפשר לעשות לו relay ל-LDAP/SMB/AD CS. תוכנית: להפעיל audit של NTLM על ה-DCs והשרתים (event 8004 וכו'), לאסוף ל-SIEM, לקבץ לפי מקור ויעד, לתקן שורשים (גישה לפי IP או CNAME בלי SPN, אפליקציות שמקודדות ל-NTLM, מכשירים שלא ב-domain), להרוג קודם את NTLMv1, אחר כך להגביל NTLM לכל שרת עם רשימת חריגים, ובסוף לחסום בכל ה-domain. בינתיים לאכוף SMB signing ו-LDAP signing כדי לנטרל relay." } },
    { q: { en: "What's the difference between Entra ID and Active Directory, and how do they connect?", he: "מה ההבדל בין Entra ID ל-Active Directory, ואיך הם מתחברים?" },
      a: { en: "AD DS is an on-prem directory with Kerberos/NTLM/LDAP, OUs and Group Policy. Entra ID is a cloud identity provider speaking OIDC/OAuth/SAML, with Conditional Access and Intune instead of GPO — no LDAP or Kerberos for your servers. Entra Connect Sync (or Cloud Sync) synchronizes users and groups from AD to Entra, with Password Hash Sync, Pass-through Auth or federation for sign-in. PHS is simplest and keeps cloud sign-in working when on-prem is down.",
           he: "AD DS הוא directory מקומי עם Kerberos/NTLM/LDAP, OUs ו-Group Policy. Entra ID הוא identity provider בענן שמדבר OIDC/OAuth/SAML, עם Conditional Access ו-Intune במקום GPO — בלי LDAP ובלי Kerberos לשרתים שלך. Entra Connect Sync (או Cloud Sync) מסנכרן משתמשים וקבוצות מ-AD ל-Entra, עם Password Hash Sync, Pass-through Auth או federation ל-sign-in. PHS הכי פשוט ושומר על sign-in לענן גם כשהמקומי למטה." } }
  ],
  quiz: [
    { q: { en: "Which FSMO role is the authoritative time source for a domain?", he: "איזה תפקיד FSMO הוא מקור הזמן הסמכותי של domain?" },
      options: [
        { en: "RID Master", he: "RID Master" },
        { en: "PDC Emulator", he: "PDC Emulator" },
        { en: "Schema Master", he: "Schema Master" },
        { en: "Infrastructure Master", he: "Infrastructure Master" }
      ],
      answer: 1,
      explain: { en: "Members sync from DCs, DCs from the PDC Emulator of their domain, and the forest-root PDC Emulator syncs from external NTP. Keep hypervisor time sync away from DCs.", he: "המחשבים מסתנכרנים מה-DCs, ה-DCs מה-PDC Emulator של ה-domain שלהם, וה-PDC Emulator של ה-forest root מסתנכרן מ-NTP חיצוני. תרחיק את ה-time sync של ה-hypervisor מה-DCs." } },
    { q: { en: "What is the default maximum clock skew Kerberos tolerates in AD?", he: "מה ה-clock skew המקסימלי ש-Kerberos סובל כברירת מחדל ב-AD?" },
      options: [
        { en: "30 seconds", he: "30 שניות" },
        { en: "5 minutes", he: "5 דקות" },
        { en: "15 minutes", he: "15 דקות" },
        { en: "1 hour", he: "שעה" }
      ],
      answer: 1,
      explain: { en: "\"Maximum tolerance for computer clock synchronization\" defaults to 5 minutes. Beyond it, KDCs and services reject tickets with KRB_AP_ERR_SKEW.", he: "\"Maximum tolerance for computer clock synchronization\" הוא 5 דקות כברירת מחדל. מעבר לזה, ה-KDCs והשירותים דוחים tickets עם KRB_AP_ERR_SKEW." } },
    { q: { en: "An attacker with a normal domain user requests tickets for all accounts with SPNs and cracks them offline. What is this, and the best structural fix?", he: "תוקף עם משתמש domain רגיל מבקש tickets לכל החשבונות עם SPNs ושובר אותם offline. מה זה, ומה התיקון המבני הכי טוב?" },
      options: [
        { en: "Golden ticket; reset krbtgt", he: "Golden ticket; לאפס את krbtgt" },
        { en: "Pass-the-hash; enable LAPS", he: "Pass-the-hash; להפעיל LAPS" },
        { en: "Kerberoasting; move service accounts to gMSA and disable RC4", he: "Kerberoasting; להעביר חשבונות שירות ל-gMSA ולבטל RC4" },
        { en: "NTLM relay; enable LDAPS", he: "NTLM relay; להפעיל LDAPS" }
      ],
      answer: 2,
      explain: { en: "Kerberoasting abuses the fact that service tickets are encrypted with the service account's password-derived key. gMSA passwords are 240 random bytes — not crackable — and AES-only removes the fast RC4 path.", he: "Kerberoasting מנצל את זה ש-service tickets מוצפנים במפתח שנגזר מהסיסמה של חשבון השירות. הסיסמאות של gMSA הן 240 בייטים אקראיים — אי אפשר לשבור אותן — ו-AES בלבד מבטל את המסלול המהיר של RC4." } },
    { q: { en: "Which statement about Microsoft Entra ID is true?", he: "איזו טענה על Microsoft Entra ID נכונה?" },
      options: [
        { en: "It is AD DS hosted by Microsoft, with LDAP and Group Policy", he: "זה AD DS שמיקרוסופט מארחת, עם LDAP ו-Group Policy" },
        { en: "It uses OIDC/OAuth/SAML; Entra Connect syncs identities from on-prem AD", he: "הוא משתמש ב-OIDC/OAuth/SAML; Entra Connect מסנכרן זהויות מ-AD המקומי" },
        { en: "It requires AD FS federation to work with on-prem AD", he: "הוא חייב federation של AD FS כדי לעבוד עם AD מקומי" },
        { en: "Linux servers can join it with realm join", he: "שרתי Linux יכולים להצטרף אליו עם realm join" }
      ],
      answer: 1,
      explain: { en: "Entra ID is a cloud IdP, not a domain. Hybrid uses Entra Connect with PHS, PTA or federation (federation is optional). realm join targets AD DS (or Entra Domain Services), not Entra ID itself.", he: "Entra ID הוא IdP בענן, לא domain. היברידי משתמש ב-Entra Connect עם PHS, PTA או federation (federation זה אופציונלי). realm join מכוון ל-AD DS (או Entra Domain Services), לא ל-Entra ID עצמו." } }
  ],
  related: ["net-dns", "pr-auth", "flow-login-sso", "pr-time-timestamps", "staff-time-ordering", "cloud-iam-security", "staff-zero-trust-secrets", "linux-permissions-users", "vms", "pr-security-ops"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
INFRA.glossary.push(
  { term: "Fan-out on write", track: "principal",
    def: { en: "Push model: when an item is written, copy it into every recipient's inbox/timeline up front so reads are a single lookup. Cheap reads, expensive writes for users with many followers.",
           he: "מודל push: כשפריט נכתב, מעתיקים אותו מראש ל-inbox או ל-timeline של כל נמען, כך שקריאה היא lookup אחד. קריאות זולות, כתיבות יקרות למשתמשים עם הרבה followers." },
    lesson: "sd-patterns-catalog" },
  { term: "Geohash", track: "principal",
    def: { en: "Encodes latitude/longitude into a base-32 string where a shared prefix means a nearby area (6 chars ≈ 1.2 km × 0.6 km), so proximity search becomes a prefix/range query on the cell plus its 8 neighbors.",
           he: "מקודד lat/lng למחרוזת base-32 שבה prefix משותף אומר אזור קרוב (6 תווים ≈ 1.2 על 0.6 ק\"מ), כך שחיפוש קרבה הופך ל-query של prefix או טווח על התא ועל 8 השכנים שלו." },
    lesson: "sd-patterns-catalog" },
  { term: "Queue-based load leveling", track: "principal",
    def: { en: "Put a queue between bursty producers and a slower downstream so consumers drain at a steady, sustainable rate; spikes become backlog (and lag) instead of overload. Costs async responses, DLQs and lag monitoring.",
           he: "שמים תור בין producers עם התפרצויות לבין downstream איטי יותר, כך שה-consumers מרוקנים בקצב קבוע ובר-קיימא; קפיצות הופכות ל-backlog (ו-lag) במקום לעומס יתר. המחיר: תשובות אסינכרוניות, DLQ וניטור lag." },
    lesson: "sd-patterns-catalog" },
  { term: "Kerberos", track: "foundations",
    def: { en: "Ticket-based authentication protocol used by Active Directory: a KDC issues a TGT at logon and service tickets per SPN; services verify tickets locally. Requires clocks within 5 minutes and DNS names.",
           he: "פרוטוקול authentication מבוסס tickets ש-Active Directory משתמש בו: KDC מנפיק TGT ב-logon ו-service tickets לכל SPN; השירותים מאמתים את ה-tickets מקומית. דורש שעונים בטווח של 5 דקות ושמות DNS." },
    lesson: "windows-active-directory" },
  { term: "FSMO roles", track: "foundations",
    def: { en: "The five single-master operations in AD: Schema Master and Domain Naming Master (per forest), PDC Emulator, RID Master and Infrastructure Master (per domain). The PDC Emulator is also the domain's time source.",
           he: "חמש הפעולות ה-single-master ב-AD: Schema Master ו-Domain Naming Master (לכל forest), PDC Emulator, RID Master ו-Infrastructure Master (לכל domain). ה-PDC Emulator הוא גם מקור הזמן של ה-domain." },
    lesson: "windows-active-directory" },
  { term: "gMSA (group Managed Service Account)", track: "foundations",
    def: { en: "AD service account whose 240-byte random password is generated and rotated by AD (every 30 days by default) and retrievable only by allowed computers. Removes static service passwords and defeats Kerberoasting.",
           he: "חשבון שירות ב-AD שהסיסמה שלו (240 בייטים אקראיים) נוצרת ומוחלפת על ידי ה-AD (כל 30 יום כברירת מחדל), ורק מחשבים מורשים יכולים לשלוף אותה. מבטל סיסמאות שירות סטטיות ומנטרל Kerberoasting." },
    lesson: "windows-active-directory" }
);

// ---------------------------------------------------------------------------
// Scenario: Kerberos clock skew
// ---------------------------------------------------------------------------
INFRA.scenarios.push({
  id: "kerberos-clock-skew",
  icon: "🕰️",
  title: { en: "Nobody can log in: the 7-minute clock", he: "אף אחד לא מצליח להתחבר: השעון של 7 הדקות" },
  start: "s1",
  steps: {
    s1: {
      text: {
        en: "Monday 08:20. The helpdesk queue explodes: users in the TLV office can't map file shares, the intranet (IIS, Windows auth) prompts for passwords in a loop, and the SQL Server jobs that use AD service accounts are failing. Remote users on Entra-only SaaS apps are fine. Over the weekend the virtualization team moved VMs to new Hyper-V hosts. Where do you start?",
        he: "יום שני 08:20. התור של ה-helpdesk מתפוצץ: משתמשים במשרד בתל אביב לא מצליחים למפות file shares, ה-intranet (IIS עם Windows auth) מבקש סיסמה בלולאה, וה-jobs של SQL Server שמשתמשים בחשבונות שירות של AD נכשלים. משתמשים מרוחקים באפליקציות SaaS שעובדות רק עם Entra בסדר. בסוף השבוע צוות הווירטואליזציה העביר VMs ל-hosts חדשים של Hyper-V. מאיפה אתה מתחיל?"
      },
      data: `Helpdesk tickets (last 30 min): 142
  "\\\\fs01\\share is not accessible. The system cannot contact a domain controller..."
  intranet: HTTP 401 loop (Negotiate)
SQL Agent: Login failed for user 'CORP\\svc-etl'. Reason: ... (KDC error)
Change log (weekend): CHG-8812 "Live-migrate cluster HV-A -> HV-B (DC02, FS01, SQL01, 40 VMs)"`,
      choices: [
        { label: { en: "Check the DCs' health and the Security/System event logs on a failing client and on a DC", he: "לבדוק את הבריאות של ה-DCs ואת ה-event logs של Security ו-System על לקוח שנכשל ועל DC" }, next: "s2", score: 10,
          feedback: { en: "Good: auth is failing broadly, and the auth path runs through the DCs. Logs tell you which Kerberos error it is.", he: "טוב: ה-auth נכשל באופן רחב, ומסלול ה-auth עובר דרך ה-DCs. ה-logs יגידו לך איזו שגיאת Kerberos זו." } },
        { label: { en: "Reset the passwords of svc-etl and the affected users", he: "לאפס את הסיסמאות של svc-etl ושל המשתמשים שנפגעו" }, next: "s1b", score: -10,
          feedback: { en: "Hundreds of users don't forget their passwords at once. Resetting service passwords breaks every service that still has the old one cached.", he: "מאות משתמשים לא שוכחים את הסיסמה שלהם באותו רגע. איפוס סיסמאות שירות שובר כל שירות שעדיין מחזיק את הישנה." } },
        { label: { en: "Roll back the Hyper-V migration immediately", he: "להחזיר מיד את המיגרציה של Hyper-V אחורה" }, next: "s1b", score: -5,
          feedback: { en: "A suspicious change is a good lead, but a blind rollback of 40 VMs during business hours is risky and you don't yet know what broke.", he: "שינוי חשוד זה כיוון טוב, אבל rollback עיוור של 40 VMs בשעות העבודה מסוכן, ועוד אין לך מושג מה נשבר." } }
      ]
    },
    s1b: {
      text: {
        en: "30 minutes later nothing improved; now svc-etl is also locked out on some servers because they keep trying the old password. The CIO is on the bridge.",
        he: "אחרי 30 דקות שום דבר לא השתפר; עכשיו svc-etl גם נעול בחלק מהשרתים כי הם ממשיכים לנסות את הסיסמה הישנה. ה-CIO על ה-bridge."
      },
      choices: [
        { label: { en: "Stop guessing and read the event logs on a client and a DC", he: "להפסיק לנחש ולקרוא את ה-event logs על לקוח ועל DC" }, next: "s2", score: 0,
          feedback: { en: "Back on track, with an extra lockout to clean up later.", he: "חזרת למסלול, עם lockout נוסף שתצטרך לנקות אחר כך." } }
      ]
    },
    s2: {
      text: {
        en: "dcdiag shows no replication or DNS errors. On DC02 and on failing clients you find these events. What do they tell you?",
        he: "dcdiag לא מראה שגיאות replication או DNS. על DC02 ועל לקוחות שנכשלים אתה מוצא את ה-events האלה. מה הם אומרים לך?"
      },
      data: `DC02  Security  4771  Kerberos pre-authentication failed.
        Account Name: alice   Client Address: ::ffff:10.0.20.57
        Failure Code: 0x25    (KRB_AP_ERR_SKEW: clock skew too great)
CLIENT System  Kerberos  Event 4:  The Kerberos client received a KRB_AP_ERR_SKEW error ...
DC02  System  Microsoft-Windows-Time-Service  Event 37:
        The time provider NtpClient is currently receiving valid time data from VM IC Time Synchronization Provider
CLIENT> net time \\\\DC01   Current time at \\\\DC01 is 11/17/2026 8:23:10 AM
CLIENT> net time \\\\DC02   Current time at \\\\DC02 is 11/17/2026 8:30:14 AM`,
      choices: [
        { label: { en: "Kerberos is rejecting tickets because DC02's clock is ~7 minutes ahead (> 5-minute tolerance); compare time sources", he: "Kerberos דוחה tickets כי השעון של DC02 מקדים בערך ב-7 דקות (מעל הסבולת של 5 דקות); להשוות את מקורות הזמן" }, next: "s3", score: 10,
          feedback: { en: "Exactly. 0x25 = KRB_AP_ERR_SKEW. Users whose DC locator picks DC02 fail; those hitting DC01 mostly work.", he: "בדיוק. 0x25 = KRB_AP_ERR_SKEW. משתמשים שה-DC locator שלהם בוחר ב-DC02 נכשלים; אלה שמגיעים ל-DC01 ברובם עובדים." } },
        { label: { en: "It's a replication issue, force a full sync with repadmin /syncall /AdeP", he: "זו בעיית replication, לכפות סנכרון מלא עם repadmin /syncall /AdeP" }, next: "lose", score: -10,
          feedback: { en: "Replication was healthy, and syncing doesn't fix time. Meanwhile the outage continues.", he: "ה-replication היה תקין, וסנכרון לא מתקן שעון. בינתיים התקלה נמשכת." } }
      ]
    },
    s3: {
      text: {
        en: "You check the time configuration on both DCs and the Hyper-V hosts.",
        he: "אתה בודק את הגדרות הזמן על שני ה-DCs ועל ה-hosts של Hyper-V."
      },
      data: `DC01 (PDC Emulator)> w32tm /query /source
time.cloudflare.com,0x8
DC02> w32tm /query /source
VM IC Time Synchronization Provider
DC02> w32tm /stripchart /computer:DC01 /samples:3 /dataonly
08:31:02, -424.1180372s
08:31:04, -424.1192210s
08:31:06, -424.1201544s
HV-B07 (host of DC02)> w32tm /query /status
Source: Local CMOS Clock     Stratum: 1    Last Successful Sync Time: unspecified`,
      choices: [
        { label: { en: "Root cause: DC02 takes time from its new Hyper-V host, whose clock is wrong. Disable the VM IC time provider on DC02 and sync it from the domain hierarchy", he: "שורש הבעיה: DC02 לוקח זמן מה-host החדש של Hyper-V, שהשעון שלו שגוי. לבטל את ה-VM IC time provider על DC02 ולסנכרן אותו מההיררכיה של ה-domain" }, next: "s4", score: 10,
          feedback: { en: "Right. DCs must follow the PDC Emulator; the PDC follows external NTP. Hypervisor time sync on a DC overrides that silently.", he: "נכון. DCs חייבים ללכת אחרי ה-PDC Emulator; ה-PDC הולך אחרי NTP חיצוני. Time sync של hypervisor על DC עוקף את זה בשקט." } },
        { label: { en: "Set DC02's clock by hand with Set-Date and move on", he: "לכוון את השעון של DC02 ידנית עם Set-Date ולהמשיך הלאה" }, next: "s3b", score: -5,
          feedback: { en: "It helps for a few minutes — then the Hyper-V integration service pulls it back to the host's wrong time.", he: "זה עוזר לכמה דקות — ואז ה-integration service של Hyper-V מושך אותו חזרה לשעה השגויה של ה-host." } }
      ]
    },
    s3b: {
      text: {
        en: "Logons recover for 4 minutes, then fail again. w32tm on DC02 shows the offset is back to -424 s. The host keeps winning.",
        he: "ה-logins מתאוששים ל-4 דקות, ואז נכשלים שוב. w32tm על DC02 מראה שה-offset חזר ל-424- שניות. ה-host ממשיך לנצח."
      },
      choices: [
        { label: { en: "Disable the VM IC time provider on DC02 and resync from the domain hierarchy", he: "לבטל את ה-VM IC time provider על DC02 ולסנכרן מחדש מההיררכיה של ה-domain" }, next: "s4", score: 0,
          feedback: { en: "Now you're fixing the cause instead of the symptom.", he: "עכשיו אתה מתקן את הסיבה ולא את הסימפטום." } }
      ]
    },
    s4: {
      text: {
        en: "You run the fix on DC02. The offset drops to under 1 s. Logons on DC02 start succeeding, but some users still get password prompts and SQL jobs still fail for a few minutes. What now?",
        he: "אתה מריץ את התיקון על DC02. ה-offset יורד מתחת לשנייה. ה-logins מול DC02 מתחילים להצליח, אבל חלק מהמשתמשים עדיין מקבלים בקשת סיסמה וה-jobs של SQL עדיין נכשלים לכמה דקות. מה עכשיו?"
      },
      data: `DC02> reg add HKLM\\SYSTEM\\CurrentControlSet\\Services\\W32Time\\TimeProviders\\VMICTimeProvider /v Enabled /t REG_DWORD /d 0 /f
DC02> w32tm /config /syncfromflags:domhier /update
DC02> net stop w32time && net start w32time && w32tm /resync /rediscover
DC02> w32tm /query /source
DC01.corp.example.com
DC02> w32tm /stripchart /computer:DC01 /samples:2 /dataonly
08:44:40, +00.0021133s
08:44:42, +00.0019807s`,
      choices: [
        { label: { en: "Check member servers that also synced from the bad host (FS01, SQL01) and purge stale tickets: klist purge / restart affected services", he: "לבדוק שרתים שגם הם סונכרנו מה-host הבעייתי (FS01, SQL01) ולנקות tickets ישנים: klist purge או restart לשירותים שנפגעו" }, next: "s5", score: 10,
          feedback: { en: "Yes: other VMs on HV-B inherited the same wrong time, and clients hold failed/negative state until retry or ticket refresh.", he: "כן: VMs אחרים על HV-B ירשו את אותה שעה שגויה, ולקוחות מחזיקים מצב כשל עד retry או רענון ticket." } },
        { label: { en: "Declare the incident resolved — the DC is fixed", he: "להכריז שהתקלה נפתרה — ה-DC תוקן" }, next: "lose", score: -10,
          feedback: { en: "FS01 and SQL01 on the same hosts are still 7 minutes off; Kerberos to them keeps failing and users reopen tickets an hour later.", he: "FS01 ו-SQL01 על אותם hosts עדיין זזים ב-7 דקות; Kerberos מולם ממשיך להיכשל והמשתמשים פותחים טיקטים מחדש אחרי שעה." } }
      ]
    },
    s5: {
      text: {
        en: "FS01 and SQL01 were also 7 minutes ahead (domain members use the Hyper-V provider too, but they correct from the DC once DC02 is right). After w32tm /resync on them and klist purge on a few clients, everything works. How do you keep this from happening again?",
        he: "גם FS01 ו-SQL01 הקדימו ב-7 דקות (גם מחשבים ב-domain משתמשים ב-provider של Hyper-V, אבל הם מתקנים את עצמם מה-DC כש-DC02 תקין). אחרי w32tm /resync עליהם ו-klist purge על כמה לקוחות, הכל עובד. איך אתה מונע את זה בפעם הבאה?"
      },
      choices: [
        { label: { en: "GPO/WMI-filtered setting disabling VMIC time on all DCs, NTP on every Hyper-V host, an alert on |offset| > 60 s vs the PDC, and a time check in the host-migration runbook", he: "GPO עם WMI filter שמבטל את ה-VMIC time בכל ה-DCs, NTP על כל host של Hyper-V, התראה כש-offset מול ה-PDC עולה על 60 שניות, ובדיקת שעון ב-runbook של מיגרציית hosts" }, next: "win", score: 10,
          feedback: { en: "Fix the class of problem: config as policy, a monitor well below the 300 s cliff, and a change-process check.", he: "מתקנים את כל סוג הבעיה: הגדרה כ-policy, ניטור הרבה מתחת לצוק של 300 שניות, ובדיקה בתהליך השינויים." } },
        { label: { en: "Raise the Kerberos maximum clock skew to 30 minutes so this can't happen", he: "להעלות את ה-clock skew המקסימלי של Kerberos ל-30 דקות כדי שזה לא יקרה" }, next: "lose", score: -10,
          feedback: { en: "That widens the replay window for stolen tickets and only hides the next, bigger drift. Fix time, don't loosen security.", he: "זה מרחיב את חלון ה-replay ל-tickets גנובים ורק מסתיר את הסטייה הבאה, הגדולה יותר. מתקנים את השעון, לא מחלישים את האבטחה." } }
      ]
    },
    win: {
      text: {
        en: "Resolved in 35 minutes. The postmortem's action items: VMIC time disabled on all DCs via GPO, NTP configured on every Hyper-V host, a Prometheus/SCOM alert at 60 s offset, and \"verify w32tm offset on DCs\" added to the migration checklist. Root cause in one line: a DC took its time from a hypervisor with an unsynced CMOS clock.",
        he: "נפתר תוך 35 דקות. ה-action items מה-postmortem: VMIC time מבוטל בכל ה-DCs דרך GPO, NTP מוגדר על כל host של Hyper-V, התראה ב-Prometheus/SCOM על offset של 60 שניות, ו-\"לבדוק offset של w32tm על ה-DCs\" נוסף ל-checklist של מיגרציות. שורש הבעיה בשורה אחת: DC לקח את השעה שלו מ-hypervisor עם שעון CMOS לא מסונכרן."
      },
      end: "win"
    },
    lose: {
      text: {
        en: "The outage drags on past noon. Later analysis shows DC02 was 7 minutes ahead because it synced time from its new Hyper-V host — the Kerberos 5-minute tolerance did the rest. Lesson: when AD auth fails broadly, check DNS, then time (w32tm, event 4771 code 0x25), then replication.",
        he: "התקלה נמשכת עד אחרי הצהריים. בניתוח מאוחר יותר מתברר ש-DC02 הקדים ב-7 דקות כי הוא סנכרן את השעה מה-host החדש של Hyper-V — והסבולת של 5 דקות של Kerberos עשתה את השאר. הלקח: כש-auth של AD נכשל באופן רחב, בודקים DNS, אחר כך שעון (w32tm, event 4771 עם קוד 0x25), ואחר כך replication."
      },
      end: "lose"
    }
  },
  lessons: ["windows-active-directory", "pr-time-timestamps", "staff-time-ordering", "net-dns"]
});
