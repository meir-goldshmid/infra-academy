// Caching & Redis deep dives: Redis internals, caching algorithms & consistency, data structures inside infra.
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

// ---------------------------------------------------------------------------
// Lesson: Redis in depth
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "redis-deep",
  track: "data",
  order: 20,
  icon: "🟥",
  level: 3,
  minutes: 18,
  title: { en: "Redis in Depth: Internals, Data Structures, HA & Locks", he: "Redis לעומק: internals, מבני נתונים, HA ו-locks" },
  tldr: {
    en: "Redis is a single-threaded in-memory data-structure server: pick the right structure, bound memory with an eviction policy, choose persistence and HA deliberately, and never let one hot or big key block the event loop.",
    he: "Redis הוא שרת מבני נתונים in-memory עם thread יחיד שמריץ פקודות: בוחרים את המבנה הנכון, מגבילים זיכרון עם eviction policy, בוחרים persistence ו-HA בכוונה, ולא נותנים לאף hot key או big key לחסום את ה-event loop."
  },
  intro: {
    en: `<p>It's Tuesday noon, and every service that talks to Redis starts timing out together. CPU on the Redis machine is fine except for one core, the network is fine, nothing was deployed. After ten minutes someone in the channel admits that they connected to production and typed <code>KEYS *</code>, just to see what was in there.</p>
<p>How can one harmless-looking read stop a whole company? The answer sits in the way Redis is built, and the same design explains almost everything else about it: why it's so fast, why its counters are never wrong, and why it sometimes loses data.</p>
<p>By the end of this lesson you'll be able to choose the right data structure, set a memory limit that doesn't surprise you, decide how much data you can afford to lose, and say honestly what a Redis lock does and doesn't protect.</p>`,
    he: `<p>יום שלישי בצהריים, וכל השירותים שמדברים עם Redis מתחילים ליפול על timeout ביחד. ה-CPU במכונה של Redis תקין חוץ מ-core אחד, הרשת תקינה, ולא היה שום deploy. אחרי עשר דקות מישהו מודה בערוץ שהתחבר לפרודקשן והקליד <code>KEYS *</code>, רק כדי לראות מה יש שם.</p>
<p>איך קריאה אחת שנראית תמימה עוצרת חברה שלמה? התשובה נמצאת בדרך שבה Redis בנוי, ואותו מבנה מסביר כמעט כל דבר אחר בו: למה הוא כל כך מהיר, למה ה-counters שלו אף פעם לא טועים, ולמה לפעמים הוא מאבד דאטה.</p>
<p>בסוף השיעור תדע לבחור את מבנה הנתונים הנכון, להגדיר מגבלת זיכרון שלא תפתיע אותך, להחליט כמה דאטה אתה מוכן לאבד, ולהגיד ביושר על מה lock של Redis מגן ועל מה לא.</p>`
  },
  analogy: {
    en: "Redis is a single, extremely fast barista with a counter full of specialised tools — a scale (counters), a ranked display shelf (sorted sets), a ticket rail (streams). One barista means no two orders ever collide, so every order is atomic. But if one customer orders 'a coffee for each of my 2 million friends' (a big key, a KEYS *), the entire queue waits behind him.",
    he: "Redis זה בריסטה אחד, מהיר בטירוף, עם דלפק מלא כלים ייעודיים — משקל (counters), מדף מדורג (sorted sets), מסילת פתקים (streams). בריסטה אחד אומר ששתי הזמנות אף פעם לא מתנגשות, אז כל הזמנה היא atomic. אבל אם לקוח אחד מזמין 'קפה לכל 2 מיליון החברים שלי' (big key, או KEYS *), כל התור מחכה מאחוריו."
  },
  sections: [
    {
      h: { en: "The event loop: why single-threaded is fast (and where it hurts)", he: "ה-event loop: למה thread יחיד זה מהיר (ואיפה זה כואב)" },
      body: {
        en: `<p>Redis executes commands on <strong>one main thread</strong>, driven by an event loop (<code>epoll</code> on Linux): it takes a command from a socket that is ready, runs it to the end, and moves to the next one. That sounds like a limit, but the data is in RAM and most commands are O(1) or O(log N). A single core gets through roughly 100k-200k simple operations per second, with no locks, no context switches and no fight over cache lines.</p>
<p>You also get something you rely on every day: <strong>every single command is atomic</strong>. Two clients that send <code>INCR</code> at the same moment never lose an update, because the two commands never run at the same moment.</p>
<p>The price is that a slow command makes <em>everyone</em> wait. <code>KEYS *</code> on 50M keys, <code>HGETALL</code> on a hash with 2M fields, <code>DEL</code> of a 1 GB set or a long Lua script all mean seconds of p99 latency for all the clients. That was our Tuesday.</p>
<p>Redis does have other threads, and it's worth knowing what they can't do. <strong>I/O threads</strong> (<code>io-threads 4</code>, since Redis 6) read and parse the sockets and write the replies, which helps when you have many clients and the network work is the bottleneck. Valkey 8 reworked this part for higher throughput per node. The <em>execution</em> of commands still happens on one thread. <strong>Background threads</strong> free memory after <code>UNLINK</code>, run the fsync of the AOF file and close files, and <code>BGSAVE</code> works in a child process created with <code>fork()</code>.</p>
<p>So when latency jumps, the first question is which command is holding the thread. These four commands answer it; the first one is where I'd start:</p>
<pre>redis-cli SLOWLOG GET 10            # commands slower than slowlog-log-slower-than (default 10000 µs)
redis-cli CONFIG SET latency-monitor-threshold 100
redis-cli LATENCY DOCTOR            # human-readable analysis of latency spikes
redis-cli --latency -i 1            # live PING round-trip</pre>
<p><code>SLOWLOG</code> lists the commands that ran longer than the threshold, with their arguments, so a <code>KEYS *</code> shows up by name. <code>LATENCY DOCTOR</code> explains the spikes that Redis recorded, once you set a threshold for it. The last command measures what a client sees, including the network.</p>
<blockquote>⚠️ Production tip: use <code>SCAN</code>, which walks the keys in small batches with a cursor, instead of <code>KEYS</code>. For big values use <code>UNLINK</code> instead of <code>DEL</code>, because it frees the memory in a background thread. In production, rename <code>KEYS</code>, <code>FLUSHALL</code> and <code>DEBUG</code>, or deny them with ACLs.</blockquote>
<p>If commands have to be short, the data has to be stored in a shape that makes them short. That's the job of the data structures.</p>`,
        he: `<p>Redis מריץ פקודות על <strong>main thread אחד</strong>, שמונע על ידי event loop (<code>epoll</code> ב-Linux): הוא לוקח פקודה מ-socket שמוכן, מריץ אותה עד הסוף ועובר לבאה. זה נשמע כמו מגבלה, אבל הדאטה נמצא ב-RAM ורוב הפקודות הן O(1) או O(log N). לכן core יחיד מספיק בערך 100k-200k פעולות פשוטות בשנייה, בלי locks, בלי context switches ובלי מאבק על cache lines.</p>
<p>בדרך אתה מקבל משהו שאתה נשען עליו כל יום: <strong>כל פקודה בודדת היא atomic</strong>. שני clients ששולחים <code>INCR</code> באותו רגע לא יאבדו עדכון, כי שתי הפקודות אף פעם לא רצות באותו רגע.</p>
<p>המחיר הוא שפקודה איטית גורמת ל<em>כולם</em> לחכות. <code>KEYS *</code> על 50M keys, <code>HGETALL</code> על hash עם 2M שדות, <code>DEL</code> של set בגודל 1 GB או סקריפט Lua ארוך: כל אחד מהם הוא שניות של p99 latency לכל ה-clients. זה מה שקרה לנו ביום שלישי.</p>
<p>יש ל-Redis גם threads אחרים, וכדאי לדעת מה הם לא עושים. <strong>I/O threads</strong> (<code>io-threads 4</code>, החל מ-Redis 6) קוראים מה-sockets, עושים parsing וכותבים את התשובות. זה עוזר כשיש הרבה clients וצוואר הבקבוק הוא עבודת הרשת, וב-Valkey 8 שכתבו את החלק הזה מחדש בשביל throughput גבוה יותר לכל node. ה<em>ביצוע</em> של הפקודות עדיין קורה על thread אחד. <strong>Background threads</strong> משחררים זיכרון אחרי <code>UNLINK</code>, מריצים את ה-fsync של קובץ ה-AOF וסוגרים קבצים, ו-<code>BGSAVE</code> עובד בתוך child process שנוצר עם <code>fork()</code>.</p>
<p>לכן כשה-latency קופץ, השאלה הראשונה היא איזו פקודה תופסת את ה-thread. ארבע הפקודות האלה עונות עליה, והייתי מתחיל מהראשונה:</p>
<pre>redis-cli SLOWLOG GET 10            # commands slower than slowlog-log-slower-than (default 10000 µs)
redis-cli CONFIG SET latency-monitor-threshold 100
redis-cli LATENCY DOCTOR            # human-readable analysis of latency spikes
redis-cli --latency -i 1            # live PING round-trip</pre>
<p><code>SLOWLOG</code> מציג את הפקודות שרצו מעבר לסף, כולל הארגומנטים, אז <code>KEYS *</code> יופיע שם בשמו. <code>LATENCY DOCTOR</code> מסביר את הקפיצות ש-Redis רשם, אחרי שהגדרת לו סף. הפקודה האחרונה מודדת מה ש-client רואה, כולל הרשת.</p>
<blockquote>⚠️ טיפ מפרודקשן: במקום <code>KEYS</code> השתמש ב-<code>SCAN</code>, שעובר על ה-keys בקבוצות קטנות עם cursor. לערכים גדולים השתמש ב-<code>UNLINK</code> במקום <code>DEL</code>, כי הוא משחרר את הזיכרון ב-background thread. את <code>KEYS</code>, <code>FLUSHALL</code> ו-<code>DEBUG</code> כדאי בפרודקשן לשנות בשם או לחסום עם ACL.</blockquote>
<p>אם הפקודות חייבות להיות קצרות, הדאטה צריך להישמר בצורה שמאפשרת את זה. זה התפקיד של מבני הנתונים.</p>`
      }
    },
    {
      h: { en: "Data structures and what they're really for", he: "מבני הנתונים ולמה הם באמת טובים" },
      body: {
        en: `<p>Many teams use Redis as a big dictionary of JSON strings. It works, but to add one to a field you read the whole blob, change it and write it back, and two clients doing that together overwrite each other. With the right type the same change is one short, atomic command. As you go over the table, look for the row that matches something you store as JSON today:</p>
<table>
<tr><th>Type</th><th>Real use</th><th>Key commands</th></tr>
<tr><td>String</td><td>Cached blobs, counters, flags, locks</td><td><code>SET k v EX 60 NX</code>, <code>INCRBY</code>, <code>GETEX</code></td></tr>
<tr><td>Hash</td><td>An object with fields (session, user profile) — update one field without rewriting the blob</td><td><code>HSET</code>, <code>HINCRBY</code>, <code>HMGET</code></td></tr>
<tr><td>List</td><td>Simple queues, recent-N timelines</td><td><code>LPUSH</code>+<code>LTRIM</code>, <code>BLMOVE</code> (reliable queue)</td></tr>
<tr><td>Set</td><td>Unique membership, tags, "who's online"</td><td><code>SADD</code>, <code>SISMEMBER</code>, <code>SINTER</code></td></tr>
<tr><td>Sorted set</td><td>Leaderboards, priority queues, sliding-window rate limits, time indexes</td><td><code>ZADD</code>, <code>ZINCRBY</code>, <code>ZRANGE ... REV</code>, <code>ZREMRANGEBYSCORE</code></td></tr>
<tr><td>Stream</td><td>Durable append-only event log with consumer groups and acks</td><td><code>XADD</code>, <code>XREADGROUP</code>, <code>XACK</code>, <code>XAUTOCLAIM</code></td></tr>
<tr><td>HyperLogLog</td><td>Approximate count-distinct (unique visitors) in 12 KB, ~0.81% error</td><td><code>PFADD</code>, <code>PFCOUNT</code>, <code>PFMERGE</code></td></tr>
<tr><td>Bitmap</td><td>One bit per user id: daily actives, feature flags; 100M users = 12.5 MB</td><td><code>SETBIT</code>, <code>BITCOUNT</code>, <code>BITOP AND</code></td></tr>
<tr><td>Geo</td><td>"Drivers within 2 km" (a sorted set of geohashes underneath)</td><td><code>GEOADD</code>, <code>GEOSEARCH ... BYRADIUS</code></td></tr>
</table>
<p>Two rows deserve a closer look, because people often confuse a Stream with Pub/Sub, which isn't a data type at all. <strong>Pub/Sub is fire-and-forget</strong>: if a subscriber is disconnected, the message is gone, and there is no history. It suits short-lived fan-out, such as cache-invalidation pings and live dashboards.</p>
<p>A <strong>Stream</strong> keeps its entries. It supports consumer groups, like a small Kafka, and holds a Pending Entries List of messages that were delivered and not acknowledged. When a consumer crashes, another one can claim its messages with <code>XAUTOCLAIM</code>. Use it when losing a message matters.</p>
<p>The other row is the sorted set, which solves more problems than its name suggests. Here it is as a sliding-window rate limiter: every request is a member, and its score is the timestamp. Follow what happens to requests older than a minute:</p>
<pre>MULTI
ZREMRANGEBYSCORE rl:user:42 0 (now_ms-60000)   # drop entries older than 60 s
ZADD rl:user:42 now_ms req-uuid
ZCARD rl:user:42                                # &gt; 100 ? reject
EXPIRE rl:user:42 60
EXEC</pre>
<p>The first command drops everything that left the window, the second records the current request, and <code>ZCARD</code> counts what remains. If the count is above 100, reject. The <code>EXPIRE</code> cleans up after users who stopped coming. Note that a rejected request was already added, so it counts too.</p>
<blockquote>💡 Real world: small hashes, sets and sorted sets are stored in a compact encoding called <strong>listpack</strong>. For hashes the default limit is <code>hash-max-listpack-entries 512</code>. Splitting 10M flat string keys into hashes of ~100 fields can cut memory by more than half, and <code>OBJECT ENCODING key</code> shows which encoding you got.</blockquote>
<p>Compact or not, it all lives in RAM, and RAM runs out. What does Redis do then?</p>`,
        he: `<p>הרבה צוותים משתמשים ב-Redis כמו מילון גדול של מחרוזות JSON. זה עובד, אבל כדי להוסיף אחד לשדה צריך לקרוא את כל ה-blob, לשנות ולכתוב בחזרה, ושני clients שעושים את זה ביחד דורסים אחד את השני. עם ה-type הנכון אותו שינוי הוא פקודה אחת, קצרה ו-atomic. כשאתה עובר על הטבלה, חפש את השורה שמתאימה למשהו שאתה שומר היום כ-JSON:</p>
<table>
<tr><th>Type</th><th>שימוש אמיתי</th><th>פקודות עיקריות</th></tr>
<tr><td>String</td><td>blobs ב-cache, counters, flags, locks</td><td><code>SET k v EX 60 NX</code>, <code>INCRBY</code>, <code>GETEX</code></td></tr>
<tr><td>Hash</td><td>אובייקט עם שדות (session, פרופיל משתמש) — מעדכנים שדה אחד בלי לכתוב מחדש את כל ה-blob</td><td><code>HSET</code>, <code>HINCRBY</code>, <code>HMGET</code></td></tr>
<tr><td>List</td><td>תורים פשוטים, timeline של N האחרונים</td><td><code>LPUSH</code>+<code>LTRIM</code>, <code>BLMOVE</code> (reliable queue)</td></tr>
<tr><td>Set</td><td>חברות ייחודית, tags, "מי online"</td><td><code>SADD</code>, <code>SISMEMBER</code>, <code>SINTER</code></td></tr>
<tr><td>Sorted set</td><td>Leaderboards, תורי עדיפויות, rate limit בחלון נע, אינדקסים לפי זמן</td><td><code>ZADD</code>, <code>ZINCRBY</code>, <code>ZRANGE ... REV</code>, <code>ZREMRANGEBYSCORE</code></td></tr>
<tr><td>Stream</td><td>Event log עמיד, append-only, עם consumer groups ו-acks</td><td><code>XADD</code>, <code>XREADGROUP</code>, <code>XACK</code>, <code>XAUTOCLAIM</code></td></tr>
<tr><td>HyperLogLog</td><td>ספירת ערכים ייחודיים בקירוב (unique visitors) ב-12 KB, שגיאה של ~0.81%</td><td><code>PFADD</code>, <code>PFCOUNT</code>, <code>PFMERGE</code></td></tr>
<tr><td>Bitmap</td><td>ביט אחד לכל user id: DAU, feature flags; 100M משתמשים = 12.5 MB</td><td><code>SETBIT</code>, <code>BITCOUNT</code>, <code>BITOP AND</code></td></tr>
<tr><td>Geo</td><td>"נהגים ברדיוס 2 ק"מ" (מתחת למכסה זה sorted set של geohashes)</td><td><code>GEOADD</code>, <code>GEOSEARCH ... BYRADIUS</code></td></tr>
</table>
<p>שתי שורות דורשות מבט נוסף. הראשונה היא Stream, שהרבה פעמים מבלבלים עם Pub/Sub, שבכלל לא מבנה נתונים. <strong>Pub/Sub הוא fire-and-forget</strong>: אם subscriber מנותק, ההודעה הלכה, ואין היסטוריה. הוא מתאים ל-fan-out חולף, כמו פינג של cache invalidation או דשבורדים חיים.</p>
<p>לעומתו, <strong>Stream</strong> שומר את ה-entries שלו. הוא תומך ב-consumer groups, כמו Kafka קטן, ומחזיק Pending Entries List של הודעות שנמסרו ועוד לא קיבלו ack. כש-consumer קורס, אחר יכול לקחת את ההודעות שלו עם <code>XAUTOCLAIM</code>. השתמש בו כשאיבוד של הודעה הוא בעיה.</p>
<p>השורה השנייה היא sorted set, שפותר יותר בעיות ממה שהשם שלו מרמז. הנה הוא בתור rate limiter עם חלון נע: כל בקשה היא איבר, וה-score שלה הוא ה-timestamp. עקוב אחרי מה שקורה לבקשות בנות יותר מדקה:</p>
<pre>MULTI
ZREMRANGEBYSCORE rl:user:42 0 (now_ms-60000)   # drop entries older than 60 s
ZADD rl:user:42 now_ms req-uuid
ZCARD rl:user:42                                # &gt; 100 ? reject
EXPIRE rl:user:42 60
EXEC</pre>
<p>הפקודה הראשונה מוחקת את כל מה שיצא מהחלון, השנייה רושמת את הבקשה הנוכחית, ו-<code>ZCARD</code> סופר מה נשאר. אם יצא יותר מ-100, דוחים. ה-<code>EXPIRE</code> מנקה אחרי משתמשים שהפסיקו להגיע. שים לב שגם בקשה שנדחתה כבר נוספה, ולכן היא נספרת.</p>
<blockquote>💡 מהשטח: hashes, sets וגם sorted sets קטנים נשמרים ב-encoding קומפקטי שנקרא <strong>listpack</strong>. ל-hashes מגבלת ברירת המחדל היא <code>hash-max-listpack-entries 512</code>. פיצול של 10M string keys שטוחים ל-hashes של ~100 שדות יכול לחתוך את הזיכרון ביותר מחצי, ו-<code>OBJECT ENCODING key</code> מראה איזה encoding קיבלת.</blockquote>
<p>קומפקטי או לא, הכול נמצא ב-RAM, ו-RAM נגמר. מה Redis עושה אז?</p>`
      }
    },
    {
      h: { en: "Memory: TTL expiry, maxmemory and eviction policies", he: "זיכרון: TTL expiry, maxmemory ו-eviction policies" },
      body: {
        en: `<p>Keys leave memory in two different ways, and it helps to keep them apart. <strong>Expiry</strong> removes keys whose TTL has passed. <strong>Eviction</strong> removes keys that are still valid, because there is no room.</p>
<p>Expiry itself works through two mechanisms. The <strong>lazy</strong> one runs when a client touches a key: Redis checks the TTL, and deletes the key if it has passed. That leaves the keys nobody touches, so there is also <strong>active sampling</strong>. About 10 times a second (<code>hz 10</code>) Redis samples ~20 random keys <em>that have a TTL</em>, deletes the expired ones, and repeats immediately if more than ~10% of them were expired, up to a cap on CPU time. Memory therefore comes back statistically, not at the exact second.</p>
<p>When <code>used_memory</code> reaches <code>maxmemory</code>, eviction begins. The setting <code>maxmemory-policy</code> decides what happens on the next write, and the last column says when each policy fits:</p>
<table>
<tr><th>Policy</th><th>Evicts</th><th>Use when</th></tr>
<tr><td><code>allkeys-lru</code></td><td>Least recently used, any key</td><td>Pure cache, recency matters — the safe default</td></tr>
<tr><td><code>allkeys-lfu</code></td><td>Least frequently used (with decay)</td><td>Pure cache with a stable hot set; resists one-off scans</td></tr>
<tr><td><code>volatile-lru</code> / <code>volatile-lfu</code> / <code>volatile-ttl</code></td><td>Only keys that have a TTL</td><td>Mixed cache + must-keep data in one instance (better: split instances)</td></tr>
<tr><td><code>noeviction</code></td><td>Nothing — writes return OOM errors</td><td>Redis as a primary store, queues, locks</td></tr>
</table>
<p>Pay attention to the last row. On a cache, <code>noeviction</code> means that writes begin to fail on the day it fills up. On an instance that holds queues or locks it's exactly what you want, since any other policy may throw your lock away. That's a good reason to keep cache and state in separate instances.</p>
<p><strong>The LRU here is an approximation.</strong> An exact one needs a global linked list, which costs memory and pointer updates on every access. Redis stores a 24-bit clock on each key instead. When it has to evict, it samples <code>maxmemory-samples</code> keys (5 by default) and removes the best candidate from a small pool. Raising the number to 10 gets closer to true LRU for some CPU.</p>
<p><strong>LFU</strong> uses the same 24 bits differently: an 8-bit logarithmic counter (Morris-style) plus a timestamp for decay. You tune it with <code>lfu-log-factor</code> and <code>lfu-decay-time</code>.</p>
<p>To see where you stand, run these and compare two things: how close the used memory is to the maximum, and whether <code>evicted_keys</code> is rising.</p>
<pre>redis-cli INFO memory | grep -E "used_memory_human|maxmemory_human|mem_fragmentation_ratio"
redis-cli INFO stats  | grep -E "evicted_keys|expired_keys"
redis-cli MEMORY USAGE user:42           # bytes incl. overhead
redis-cli MEMORY DOCTOR</pre>
<p>Expired keys are normal life. Evicted keys on a cache are normal too, as long as the hit rate holds. Evicted keys on an instance that holds state are data loss.</p>
<blockquote>⚠️ Production tip: set <code>maxmemory</code> to ~70-80% of the memory of the machine or container. <code>BGSAVE</code> and AOF rewrite use <code>fork()</code>, and copy-on-write can duplicate every page that changes during the snapshot. A write-heavy 10 GB instance with no headroom gets OOM-killed in the middle of a save. A <code>mem_fragmentation_ratio</code> well above 1.5 means fragmentation, and <code>activedefrag yes</code> helps.</blockquote>
<p>That tip mentions snapshots. RAM is empty after a restart, so what is kept on disk, and who takes over when the machine dies?</p>`,
        he: `<p>יש שתי דרכים שונות שבהן keys יוצאים מהזיכרון, וכדאי להפריד ביניהן. <strong>Expiry</strong> מסיר keys שה-TTL שלהם עבר. <strong>Eviction</strong> מסיר keys שעדיין בתוקף, כי אין מקום.</p>
<p>ה-expiry עצמו עובד בשני מנגנונים. הראשון <strong>עצל (lazy)</strong>, ופועל כש-client נוגע ב-key: Redis בודק את ה-TTL, ואם הוא עבר מוחק את ה-key. נשארים ה-keys שאף אחד לא נוגע בהם, ולכן יש גם <strong>דגימה אקטיבית</strong>. בערך 10 פעמים בשנייה (<code>hz 10</code>) Redis דוגם ~20 keys אקראיים <em>שיש להם TTL</em>, מוחק את אלה שפגו, וחוזר על זה מיד אם יותר מ-~10% מהם פגו, עד תקרה של זמן CPU. כלומר הזיכרון מתפנה סטטיסטית, לא בשנייה המדויקת.</p>
<p>כש-<code>used_memory</code> מגיע ל-<code>maxmemory</code> מתחיל ה-eviction. ההגדרה <code>maxmemory-policy</code> קובעת מה יקרה בכתיבה הבאה, והעמודה האחרונה אומרת מתי כל policy מתאים:</p>
<table>
<tr><th>Policy</th><th>מה נזרק</th><th>מתי</th></tr>
<tr><td><code>allkeys-lru</code></td><td>Least recently used, כל key</td><td>Cache טהור, recency חשוב — ברירת המחדל הבטוחה</td></tr>
<tr><td><code>allkeys-lfu</code></td><td>Least frequently used (עם decay)</td><td>Cache טהור עם hot set יציב; עמיד ל-scans חד-פעמיים</td></tr>
<tr><td><code>volatile-lru</code> / <code>volatile-lfu</code> / <code>volatile-ttl</code></td><td>רק keys עם TTL</td><td>Cache מעורב עם דאטה שחייב להישאר באותו instance (עדיף: לפצל instances)</td></tr>
<tr><td><code>noeviction</code></td><td>כלום — כתיבות מחזירות OOM error</td><td>Redis כ-primary store, תורים, locks</td></tr>
</table>
<p>שים לב לשורה האחרונה. ב-cache, המשמעות של <code>noeviction</code> היא שכתיבות מתחילות להיכשל ביום שהוא מתמלא. ב-instance שמחזיק תורים או locks זה בדיוק מה שאתה רוצה, כי כל policy אחר עלול לזרוק לך את ה-lock. זאת סיבה טובה להחזיק cache ו-state ב-instances נפרדים.</p>
<p><strong>ה-LRU כאן הוא קירוב.</strong> LRU מדויק צריך linked list גלובלית, שעולה זיכרון ועדכון pointers בכל גישה. במקום זה Redis שומר על כל key שעון של 24 ביט. כשהוא צריך לפנות מקום, הוא דוגם <code>maxmemory-samples</code> keys (ברירת המחדל היא 5) ומסיר את המועמד הטוב ביותר מתוך pool קטן. העלאה ל-10 מתקרבת ל-LRU אמיתי במחיר של קצת CPU.</p>
<p><strong>LFU</strong> משתמש באותם 24 ביט אחרת: counter לוגריתמי של 8 ביט (בסגנון Morris) ועוד timestamp בשביל ה-decay. מכווננים אותו עם <code>lfu-log-factor</code> ועם <code>lfu-decay-time</code>.</p>
<p>כדי לדעת מה המצב אצלך, הרץ את הפקודות האלה ובדוק שני דברים: כמה הזיכרון שבשימוש קרוב למקסימום, והאם <code>evicted_keys</code> עולה.</p>
<pre>redis-cli INFO memory | grep -E "used_memory_human|maxmemory_human|mem_fragmentation_ratio"
redis-cli INFO stats  | grep -E "evicted_keys|expired_keys"
redis-cli MEMORY USAGE user:42           # bytes incl. overhead
redis-cli MEMORY DOCTOR</pre>
<p>זה ש-keys פגים הוא חיים רגילים. גם eviction ב-cache הוא רגיל, כל עוד ה-hit rate מחזיק. אבל eviction ב-instance שמחזיק state הוא איבוד דאטה.</p>
<blockquote>⚠️ טיפ מפרודקשן: הגדר <code>maxmemory</code> על ~70-80% מהזיכרון של המכונה או של ה-container. גם <code>BGSAVE</code> וגם AOF rewrite עושים <code>fork()</code>, ו-copy-on-write יכול לשכפל כל page שמשתנה בזמן ה-snapshot. instance של 10 GB עם הרבה כתיבות ובלי מרווח יחטוף OOM kill באמצע save. ערך של <code>mem_fragmentation_ratio</code> הרבה מעל 1.5 אומר פרגמנטציה, ו-<code>activedefrag yes</code> עוזר.</blockquote>
<p>הטיפ הזה הזכיר snapshots. ה-RAM ריק אחרי restart, אז מה נשמר בדיסק, ומי מחליף את המכונה כשהיא מתה?</p>`
      }
    },
    {
      h: { en: "Persistence, replication, Sentinel vs Cluster", he: "Persistence, replication, Sentinel מול Cluster" },
      body: {
        en: `<p>Start with the disk. Redis has two ways to write there, and they differ in how much you lose.</p>
<p><strong>RDB</strong> is a snapshot of one moment, written by a forked child (<code>BGSAVE</code>). The file is compact and restarts are fast, but everything written since the last snapshot is lost. <strong>AOF</strong> appends every write command to a log, and <code>appendfsync</code> sets how often the log really reaches the disk. The usual choice, <code>everysec</code>, loses about a second of writes at most. <code>always</code> does an fsync for every write and is slow, and <code>no</code> leaves the timing to the operating system.</p>
<p>The AOF is rewritten from time to time so that it doesn't grow forever, and with <code>aof-use-rdb-preamble yes</code> the new file starts with an RDB snapshot. For a pure cache, many teams turn persistence off entirely and accept a cold start.</p>
<p>A disk doesn't help while the machine is down, so you add replicas. A new replica does one full sync, meaning a transfer of the whole RDB, and then receives a stream of commands. After a short disconnect it continues with <code>PSYNC</code>, if the gap still fits in <code>repl-backlog-size</code>. If it doesn't fit, you pay for another full sync.</p>
<p>The important word is that <strong>replication is asynchronous</strong>. The primary answers "OK" before the replica has the write, so a write that was acknowledged can disappear in a failover. <code>WAIT 1 100</code> blocks until one replica confirms, or until 100 ms pass. It makes the loss less likely, and doesn't rule it out.</p>
<p>Someone also has to notice that the primary died and promote a replica. There are two ways, and the first row of the table is the whole difference between them:</p>
<table>
<tr><th></th><th>Sentinel</th><th>Cluster</th></tr>
<tr><td>Solves</td><td>HA for one primary + replicas</td><td>HA <em>and</em> horizontal sharding</td></tr>
<tr><td>How</td><td>≥3 Sentinel processes monitor, agree by quorum, promote a replica; clients ask Sentinel "who is primary?"</td><td>Keyspace split into <strong>16384 hash slots</strong>: <code>slot = CRC16(key) mod 16384</code>; each primary owns a range; nodes gossip; replicas auto-promote</td></tr>
<tr><td>Client</td><td>Sentinel-aware client</td><td>Cluster-aware client follows <code>MOVED</code>/<code>ASK</code> redirects and caches the slot map</td></tr>
<tr><td>Limits</td><td>Write capacity = one node</td><td>Multi-key ops only within one slot; only DB 0 (in Redis)</td></tr>
</table>
<p>In short: if the data and the writes fit in one node, Sentinel is enough. If they don't, you need Cluster, and you accept its limit on operations that touch several keys.</p>
<p><strong>Hash tags</strong> are how you live with that limit. When a key has a part inside <code>{}</code>, only that part is hashed, so <code>cart:{user42}</code> and <code>orders:{user42}</code> land in the same slot and can share one <code>MULTI</code> or one Lua script. If you overdo it, with something like <code>{global}</code>, you have rebuilt a single hot shard.</p>
<p>You can check all of this from the command line. The middle command is the one to try on your own key names:</p>
<pre>redis-cli -c -h node1 CLUSTER INFO | head -3        # cluster_state:ok, slots assigned
redis-cli -c CLUSTER KEYSLOT "cart:{user42}"        # same as KEYSLOT user42
redis-cli -p 26379 SENTINEL get-master-addr-by-name mymaster</pre>
<p>The first command says whether the cluster is healthy and all the slots are assigned. The second returns the slot number, the same one you'd get for <code>user42</code> alone. The last asks a Sentinel who the primary is right now.</p>
<p>Cluster spreads the keys over many nodes. It can't spread one key, and that's where the next problems come from.</p>`,
        he: `<p>נתחיל מהדיסק. ל-Redis יש שתי דרכים לכתוב אליו, וההבדל הוא כמה מאבדים.</p>
<p><strong>RDB</strong> הוא snapshot של רגע אחד, שכותב child שנוצר ב-fork (<code>BGSAVE</code>). הקובץ קומפקטי וה-restart מהיר, אבל כל מה שנכתב מאז ה-snapshot האחרון הולך לאיבוד. <strong>AOF</strong> מוסיף כל פקודת כתיבה ל-log, ו-<code>appendfsync</code> קובע כל כמה זמן ה-log באמת מגיע לדיסק. הבחירה הנפוצה, <code>everysec</code>, מאבדת לכל היותר בערך שנייה של כתיבות. <code>always</code> עושה fsync לכל כתיבה והוא איטי, ו-<code>no</code> משאיר את התזמון למערכת ההפעלה.</p>
<p>ה-AOF נכתב מחדש מדי פעם כדי שלא יגדל לנצח, ועם <code>aof-use-rdb-preamble yes</code> הקובץ החדש מתחיל ב-snapshot של RDB. ל-cache טהור הרבה צוותים מכבים persistence לגמרי ומקבלים cold start.</p>
<p>דיסק לא עוזר בזמן שהמכונה למטה, ולכן מוסיפים replicas. replica חדשה עושה full sync אחד, כלומר מקבלת את כל ה-RDB, ואחריו stream של פקודות. אחרי ניתוק קצר היא ממשיכה עם <code>PSYNC</code>, אם הפער עדיין נכנס ב-<code>repl-backlog-size</code>. אם הוא לא נכנס, משלמים על עוד full sync.</p>
<p>המילה החשובה היא ש<strong>ה-replication אסינכרוני</strong>. ה-primary עונה "OK" לפני שהכתיבה הגיעה ל-replica, ולכן כתיבה שקיבלה ack יכולה להיעלם ב-failover. הפקודה <code>WAIT 1 100</code> חוסמת עד ש-replica אחת מאשרת, או עד שעוברות 100 ms. היא מקטינה את הסיכוי לאיבוד, ולא מבטלת אותו.</p>
<p>מישהו צריך גם לשים לב שה-primary מת ולקדם replica במקומו. יש לזה שתי דרכים, והשורה הראשונה בטבלה היא כל ההבדל ביניהן:</p>
<table>
<tr><th></th><th>Sentinel</th><th>Cluster</th></tr>
<tr><td>פותר</td><td>HA ל-primary אחד + replicas</td><td>HA <em>וגם</em> sharding אופקי</td></tr>
<tr><td>איך</td><td>לפחות 3 תהליכי Sentinel מנטרים, מסכימים לפי quorum, מקדמים replica; ה-clients שואלים את Sentinel "מי ה-primary?"</td><td>ה-keyspace מחולק ל-<strong>16384 hash slots</strong>: <code>slot = CRC16(key) mod 16384</code>; כל primary מחזיק טווח; ה-nodes מדברים ב-gossip; replicas מקודמות אוטומטית</td></tr>
<tr><td>Client</td><td>Client שמכיר Sentinel</td><td>Client שמכיר Cluster, עוקב אחרי redirects של <code>MOVED</code>/<code>ASK</code> ושומר את מפת ה-slots</td></tr>
<tr><td>מגבלות</td><td>קיבולת כתיבה = node אחד</td><td>פעולות multi-key רק בתוך slot אחד; רק DB 0 (ב-Redis)</td></tr>
</table>
<p>בקיצור: אם הדאטה והכתיבות נכנסים ב-node אחד, מספיק Sentinel. אם לא, צריך Cluster, ומקבלים את המגבלה שלו על פעולות שנוגעות בכמה keys.</p>
<p><strong>Hash tags</strong> הם הדרך לחיות עם המגבלה הזאת. כשיש ב-key חלק בתוך <code>{}</code>, רק הוא עובר hash. לכן <code>cart:{user42}</code> וגם <code>orders:{user42}</code> נוחתים באותו slot, ואפשר לכלול אותם ב-<code>MULTI</code> אחד או בסקריפט Lua אחד. אם מגזימים, עם משהו כמו <code>{global}</code>, בונים מחדש shard חם אחד.</p>
<p>את כל זה אפשר לבדוק משורת הפקודה. הפקודה האמצעית היא זאת שכדאי לנסות על שמות ה-keys שלך:</p>
<pre>redis-cli -c -h node1 CLUSTER INFO | head -3        # cluster_state:ok, slots assigned
redis-cli -c CLUSTER KEYSLOT "cart:{user42}"        # same as KEYSLOT user42
redis-cli -p 26379 SENTINEL get-master-addr-by-name mymaster</pre>
<p>הפקודה הראשונה אומרת אם ה-cluster תקין וכל ה-slots מוקצים. השנייה מחזירה את מספר ה-slot, אותו מספר שתקבל עבור <code>user42</code> לבד. האחרונה שואלת את Sentinel מי ה-primary כרגע.</p>
<p>ב-Cluster ה-keys מתפזרים על הרבה nodes. key אחד הוא לא יכול לפזר, ומשם מגיעות הבעיות הבאות.</p>`
      }
    },
    {
      h: { en: "Hot keys, big keys, atomicity and distributed locks", he: "Hot keys, big keys, אטומיות ו-distributed locks" },
      body: {
        en: `<p>Two kinds of keys cause most of the trouble. A <strong>big key</strong> is a single value of many MB, or one with millions of elements. Reading it fills the network card, deleting it blocks the loop, and moving its slot in Cluster stalls. You find it with <code>redis-cli --bigkeys</code> or <code>--memkeys</code>, which use SCAN and are fairly safe. You fix it by splitting (<code>feed:42:page:3</code>) or by capping its length (<code>LTRIM</code>).</p>
<p>A <strong>hot key</strong> can be tiny. When one key gets 100k req/s, it pins the single thread of one shard while the rest of the cluster is idle. More shards don't help, because a key lives in exactly one slot. You find it with <code>redis-cli --hotkeys</code>, which requires an LFU policy, or with metrics on the client side. The fixes are a small L1 cache inside the application process, reads from replicas, or splitting the key into N copies (<code>hot:{1..8}</code>).</p>
<p>The next trouble is logic that needs more than one command. Each command is atomic, but two in a row aren't. <code>MULTI/EXEC</code> queues commands and runs them back to back. There is <em>no rollback</em>, and you can't branch on a value that you read inside; for that you add <code>WATCH</code>, which gives an optimistic check-and-set. <strong>Lua</strong> (<code>EVAL</code>, or Functions since Redis 7) runs a whole script with its logic atomically. Keep it to milliseconds, since it blocks everybody.</p>
<p>A distributed lock needs both ideas. One command takes the lock only if it's free and gives it an expiry time. A script releases it only if it's still yours. Look at the random token, which appears in both:</p>
<pre>SET lock:invoice:77 &lt;random-token&gt; NX PX 30000     # acquire, auto-expire 30 s
# release ONLY if we still own it (Lua compare-and-delete):
EVAL "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end" 1 lock:invoice:77 &lt;random-token&gt;</pre>
<p>The expiry protects you from a client that crashed while holding the lock. The token protects you from deleting a lock that has already expired and now belongs to someone else.</p>
<p>Can you trust it with money? Try to find the hole before reading on. Client A takes the lock and then freezes for more than 30 seconds, because of GC or a stalled VM. The lock expires, and client B takes it. Then A wakes up, still sure that the lock is its own, and both of them write.</p>
<p><strong>Redlock</strong>, which takes the lock on a majority of N=5 independent masters, improves availability. Martin Kleppmann's critique from 2016 showed that it still depends on assumptions about timing and can't prevent this scenario. The real fix is a <strong>fencing token</strong>: a number that only goes up, issued together with the lock (for example with <code>INCR</code>). The protected resource checks it and refuses a number older than the last one it saw.</p>
<p>So ask what the lock is for. If it's for <em>efficiency</em>, to avoid doing the same work twice, Redis is fine. If it's for <em>correctness</em>, such as never charging a customer twice, use fencing, or etcd/ZooKeeper, or a constraint in the database.</p>
<p>All of this is yours to handle on your own servers. How much of it goes away with a managed service?</p>`,
        he: `<p>שני סוגים של keys גורמים לרוב הצרות. <strong>Big key</strong> הוא ערך בודד של הרבה MB, או כזה עם מיליוני איברים. קריאה שלו חונקת את כרטיס הרשת, מחיקה שלו חוסמת את ה-loop, והעברת ה-slot שלו ב-Cluster נתקעת. מוצאים אותו עם <code>redis-cli --bigkeys</code> או עם <code>--memkeys</code>, שמשתמשים ב-SCAN ולכן בטוחים יחסית. מתקנים בפיצול (<code>feed:42:page:3</code>) או בהגבלת האורך (<code>LTRIM</code>).</p>
<p><strong>Hot key</strong> יכול להיות זעיר. כש-key אחד מקבל 100k req/s, הוא תופס את ה-thread היחיד של shard אחד בזמן ששאר ה-cluster משועמם. עוד shards לא יעזרו, כי key חי בדיוק ב-slot אחד. מוצאים אותו עם <code>redis-cli --hotkeys</code>, שדורש LFU policy, או עם מטריקות בצד ה-client. התיקונים הם L1 cache קטן בתוך התהליך של האפליקציה, קריאה מ-replicas, או פיצול ה-key ל-N עותקים (<code>hot:{1..8}</code>).</p>
<p>הצרה הבאה היא לוגיקה שצריכה יותר מפקודה אחת. כל פקודה היא atomic, אבל שתיים ברצף כבר לא. <code>MULTI/EXEC</code> שם פקודות בתור ומריץ אותן אחת אחרי השנייה. <em>אין rollback</em>, ואי אפשר להסתעף לפי ערך שקראת בפנים. בשביל זה מוסיפים <code>WATCH</code>, שנותן check-and-set אופטימי. <strong>Lua</strong> (<code>EVAL</code>, או Functions החל מ-Redis 7) מריץ סקריפט שלם עם הלוגיקה שלו בצורה אטומית. דאג שייקח מילישניות, כי הוא חוסם את כולם.</p>
<p>ל-distributed lock צריך את שני הרעיונות. פקודה אחת לוקחת את ה-lock רק אם הוא פנוי, ונותנת לו זמן תפוגה. סקריפט משחרר אותו רק אם הוא עדיין שלך. הסתכל על ה-token האקראי, שמופיע בשניהם:</p>
<pre>SET lock:invoice:77 &lt;random-token&gt; NX PX 30000     # acquire, auto-expire 30 s
# release ONLY if we still own it (Lua compare-and-delete):
EVAL "if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('del',KEYS[1]) else return 0 end" 1 lock:invoice:77 &lt;random-token&gt;</pre>
<p>התפוגה מגינה עליך מפני client שקרס כשה-lock אצלו. ה-token מגן עליך ממחיקה של lock שכבר פג, ועכשיו שייך למישהו אחר.</p>
<p>אפשר לסמוך על זה עם כסף? נסה למצוא את החור לפני שאתה ממשיך. client A לוקח את ה-lock ואז קופא ליותר מ-30 שניות, בגלל GC או VM שנתקע. ה-lock פג, ו-client B לוקח אותו. ואז A מתעורר, עדיין בטוח שה-lock אצלו, ושניהם כותבים.</p>
<p><strong>Redlock</strong>, שלוקח את ה-lock על רוב מתוך N=5 masters בלתי תלויים, משפר את הזמינות. הביקורת של Martin Kleppmann מ-2016 הראתה שהוא עדיין תלוי בהנחות על תזמון ולא יכול למנוע את התרחיש הזה. התיקון האמיתי הוא <strong>fencing token</strong>: מספר שרק עולה, ומונפק יחד עם ה-lock (למשל עם <code>INCR</code>). המשאב המוגן בודק אותו, ודוחה מספר ישן מהאחרון שראה.</p>
<p>אז שאל בשביל מה ה-lock. אם הוא בשביל <em>יעילות</em>, כדי לא לעשות אותה עבודה פעמיים, Redis מצוין. אם הוא בשביל <em>נכונות</em>, למשל לא לחייב לקוח פעמיים, השתמש ב-fencing, או ב-etcd/ZooKeeper, או ב-constraint ב-DB.</p>
<p>בכל זה אתה מטפל לבד כשהשרתים שלך. כמה מזה נעלם בשירות מנוהל?</p>`
      }
    },
    {
      h: { en: "Managed Redis, and why there is also Valkey", he: "Redis מנוהל, ולמה יש גם Valkey" },
      body: {
        en: `<p>When you open a cloud console you'll meet two names, so first a little history. Redis had a BSD licence for ~15 years. In March 2024 Redis Inc. moved the new versions (7.4 and later) to a dual RSALv2/SSPLv1 licence, which is source-available and not open source. Within weeks, maintainers backed by AWS, Google, Oracle and others forked the last BSD release (7.2.4) as <strong>Valkey</strong>, under the Linux Foundation. In 2025, with Redis 8, Redis added <strong>AGPLv3</strong> as another option.</p>
<p>In practice the two stay compatible in protocol and commands for the vast majority of workloads: the same clients, the same <code>redis-cli</code>. They are drifting apart in new features, though, so read the documentation of the exact version that you run. For example, Cluster in Redis has only DB 0, while Valkey 9 lets you enable several databases.</p>
<p>Now the clouds. In the notes column, look for one question: does an acknowledged write survive a failover?</p>
<table>
<tr><th>Cloud</th><th>Offerings</th><th>Notes</th></tr>
<tr><td>AWS</td><td>ElastiCache (Valkey, Redis OSS, Memcached; node-based or Serverless), MemoryDB</td><td>ElastiCache = cache, async replication. MemoryDB = durable primary store with a multi-AZ transaction log; writes are slower but acked writes survive failover. AWS prices Valkey lower than Redis OSS.</td></tr>
<tr><td>Azure</td><td>Azure Managed Redis (built on Redis Enterprise), Azure Cache for Redis</td><td>Start new work on Azure Managed Redis. Azure Cache for Redis is being retired: the Enterprise tiers on March 31, 2027, and Basic, Standard and Premium on September 30, 2028.</td></tr>
<tr><td>GCP</td><td>Memorystore for Redis, Memorystore for Redis Cluster, Memorystore for Valkey</td><td>Cluster variants give sharding without running it yourself.</td></tr>
</table>
<p>Most of these are caches with asynchronous replication, so they can lose the last writes. MemoryDB is the one in the table that promises not to, and you pay for it in write latency and in money.</p>
<blockquote>💡 Real world: "managed" doesn't change the physics. You still choose the eviction policy, you still get a failover blip of a few seconds, with possible lost writes on tiers that aren't durable, and your clients still need proper timeouts and reconnect logic. The hot keys and the big keys are still yours.</blockquote>
<p>Back to Tuesday. A managed service wouldn't have saved us, because <code>KEYS *</code> holds the one thread there too. What would have saved us is an ACL that blocks the command, and a habit of using <code>SCAN</code>.</p>
<p>If you remember one thing, make it the thread: there is one, everybody shares it, and most of the rules here exist to keep it free. What to do when the cached data goes stale, or when everyone misses at once, is the subject of <a href="#/lesson/caching-deep">caching algorithms and consistency</a>. How the structures themselves work inside is in <a href="#/lesson/infra-data-structures">data structures inside infrastructure</a>.</p>`,
        he: `<p>כשתפתח console של ענן תפגוש שני שמות, אז קודם קצת היסטוריה. Redis היה ברישיון BSD במשך ~15 שנה. במרץ 2024 העבירה Redis Inc. את הגרסאות החדשות (7.4 והלאה) לרישיון כפול, RSALv2/SSPLv1, שהוא source-available ולא קוד פתוח. תוך שבועות עשו maintainers, בגיבוי של AWS, Google, Oracle ואחרים, fork לגרסת ה-BSD האחרונה (7.2.4) וקראו לו <strong>Valkey</strong>, תחת ה-Linux Foundation. ב-2025, עם Redis 8, נוסף ל-Redis גם הרישיון <strong>AGPLv3</strong> כאפשרות נוספת.</p>
<p>בפועל השניים נשארים תואמים בפרוטוקול ובפקודות לרוב המוחלט של ה-workloads: אותם clients ואותו <code>redis-cli</code>. בפיצ'רים חדשים הם כבר מתרחקים, אז קרא את התיעוד של הגרסה המדויקת שאתה מריץ. לדוגמה, ב-Cluster של Redis יש רק DB 0, ואילו Valkey 9 מאפשר להפעיל כמה databases.</p>
<p>ועכשיו העננים. בעמודת ההערות חפש שאלה אחת: האם כתיבה שקיבלה ack שורדת failover?</p>
<table>
<tr><th>ענן</th><th>שירותים</th><th>הערות</th></tr>
<tr><td>AWS</td><td>ElastiCache (Valkey, Redis OSS, Memcached; מבוסס nodes או Serverless), MemoryDB</td><td>ElastiCache הוא cache עם replication אסינכרוני. MemoryDB הוא primary store עמיד עם transaction log multi-AZ: הכתיבות איטיות יותר, אבל כתיבה שקיבלה ack שורדת failover. ב-AWS ה-Valkey זול יותר מ-Redis OSS.</td></tr>
<tr><td>Azure</td><td>Azure Managed Redis (בנוי על Redis Enterprise), Azure Cache for Redis</td><td>פרויקט חדש מתחילים על Azure Managed Redis. השירות Azure Cache for Redis יורד: שכבות ה-Enterprise ב-31 במרץ 2027, והשכבות Basic, Standard ו-Premium ב-30 בספטמבר 2028.</td></tr>
<tr><td>GCP</td><td>Memorystore for Redis, Memorystore for Redis Cluster, Memorystore for Valkey</td><td>גרסאות ה-Cluster נותנות sharding בלי להריץ אותו בעצמך.</td></tr>
</table>
<p>רוב השירותים האלה הם caches עם replication אסינכרוני, ולכן הם עלולים לאבד את הכתיבות האחרונות. MemoryDB הוא זה שבטבלה שמבטיח שלא, ומשלמים על כך ב-latency של הכתיבה ובכסף.</p>
<blockquote>💡 מהשטח: "מנוהל" לא משנה את הפיזיקה. עדיין אתה בוחר eviction policy, עדיין יש קפיצה של כמה שניות ב-failover, עם אפשרות לאיבוד כתיבות ב-tiers שאינם עמידים, וה-clients שלך עדיין צריכים timeouts ולוגיקת reconnect נכונה. גם ה-hot keys וה-big keys נשארים שלך.</blockquote>
<p>נחזור ליום שלישי. שירות מנוהל לא היה מציל אותנו, כי גם שם <code>KEYS *</code> תופס את ה-thread היחיד. מה שהיה מציל אותנו הוא ACL שחוסם את הפקודה, והרגל להשתמש ב-<code>SCAN</code>.</p>
<p>אם תזכור דבר אחד, שיהיה זה ה-thread: יש אחד, כולם חולקים אותו, ורוב הכללים כאן קיימים כדי שיישאר פנוי. מה עושים כשהדאטה ב-cache מתיישן, או כשכולם מפספסים ביחד? על זה השיעור <a href="#/lesson/caching-deep">אלגוריתמים ועקביות ב-caching</a>. איך המבנים עצמם עובדים מבפנים תמצא בשיעור <a href="#/lesson/infra-data-structures">מבני נתונים בתוך תשתיות</a>.</p>`
      }
    }
  ],
  diagram: ` clients ──► [I/O threads: read/parse] ──► MAIN THREAD (event loop, executes ONE command at a time)
                                              │  ├─ keyspace in RAM (dict + listpack/skiplist/...)
                                              │  ├─ expiry: lazy on access + active sample 20 keys @10Hz
                                              │  └─ maxmemory hit → evict (sample 5 keys, approx LRU/LFU)
                                              ├─► AOF buffer ──fsync everysec──► appendonly.aof
                                              ├─► fork() child ──► dump.rdb   (copy-on-write!)
                                              └─► replication stream (async) ──► replica(s)

 Redis Cluster: CRC16(key) mod 16384
   slots 0-5460 ─► primary A (+replica A')     "cart:{u42}" & "orders:{u42}" → same slot
   slots 5461-10922 ─► primary B (+replica B')  wrong node? → -MOVED 3999 10.0.0.2:6379
   slots 10923-16383 ─► primary C (+replica C')`,
  handsOn: [
    { cmd: "docker run -d --name vk -p 6379:6379 valkey/valkey:8 && redis-cli INFO server | head -5", what: { en: "Start a local Valkey (any redis-cli works against it) and check the server version.", he: "מרימים Valkey מקומי (כל redis-cli עובד מולו) ובודקים את גרסת השרת." } },
    { cmd: "redis-cli ZADD lb 1500 alice 2300 bob 1800 carol && redis-cli ZRANGE lb 0 2 REV WITHSCORES", what: { en: "Build a leaderboard with a sorted set and read the top 3 in descending order.", he: "בונים leaderboard עם sorted set וקוראים את ה-top 3 בסדר יורד." } },
    { cmd: "redis-cli --bigkeys && redis-cli --memkeys", what: { en: "Scan the keyspace (via SCAN, non-blocking) for the largest keys per type and by memory.", he: "סורקים את ה-keyspace (דרך SCAN, בלי לחסום) ומוצאים את ה-keys הגדולים לפי type ולפי זיכרון." } },
    { cmd: "redis-cli CONFIG SET maxmemory-policy allkeys-lfu && redis-cli --hotkeys", what: { en: "Hot-key detection needs an LFU policy; this lists keys with the highest access frequency counters.", he: "זיהוי hot keys דורש LFU policy; זה מציג את ה-keys עם מוני הגישה הגבוהים ביותר." } },
    { cmd: "redis-cli INFO memory | grep -E 'used_memory_human|maxmemory_policy|mem_fragmentation_ratio' ; redis-cli SLOWLOG GET 5 ; redis-cli LATENCY DOCTOR", what: { en: "The 30-second health check: memory and policy, the slowest recent commands, and latency spike analysis.", he: "בדיקת בריאות של 30 שניות: זיכרון ו-policy, הפקודות האיטיות האחרונות, וניתוח קפיצות latency." } }
  ],
  mnemonic: {
    en: "\"One thread, nine shapes, four exits\": one thread (never block it), nine data structures (pick the right one), four ways keys leave — lazy expiry, active expiry, eviction, delete (use UNLINK).",
    he: "\"thread אחד, תשע צורות, ארבע יציאות\": thread אחד (לא חוסמים אותו), תשעה מבני נתונים (בוחרים את הנכון), ארבע דרכים ש-key יוצא — lazy expiry, active expiry, eviction, delete (עם UNLINK)."
  },
  pitfalls: [
    { en: "Running KEYS *, HGETALL/SMEMBERS on huge collections, or DEL on a multi-GB key in production — the single thread stalls and every client times out. Use SCAN/HSCAN, pagination and UNLINK.", he: "להריץ KEYS *, HGETALL/SMEMBERS על collections ענקיים, או DEL על key של כמה GB בפרודקשן — ה-thread היחיד נתקע וכל ה-clients נופלים על timeout. SCAN/HSCAN, pagination ו-UNLINK." },
    { en: "Leaving maxmemory unset (or equal to container memory) with persistence on: fork + copy-on-write during BGSAVE pushes RSS past the limit and the kernel OOM-kills Redis.", he: "להשאיר maxmemory לא מוגדר (או שווה לזיכרון ה-container) עם persistence דלוק: fork + copy-on-write בזמן BGSAVE דוחף את ה-RSS מעל הגבול וה-kernel הורג את Redis ב-OOM." },
    { en: "Using noeviction on a cache (writes start failing when full) or allkeys-lru on an instance that also holds queues/locks (your locks get evicted). Separate cache and state into different instances.", he: "noeviction על cache (כתיבות מתחילות להיכשל כשמתמלא) או allkeys-lru על instance שמחזיק גם תורים/locks (ה-locks שלך נזרקים). מפרידים cache ו-state ל-instances שונים." },
    { en: "Treating a SET NX lock as a correctness guarantee for money or exactly-once work. Without fencing tokens, a paused client can act after its lock expired.", he: "להתייחס ל-lock של SET NX כאל הבטחת נכונות לכסף או לעבודת exactly-once. בלי fencing tokens, client שנתקע יכול לפעול אחרי שה-lock שלו כבר פג." }
  ],
  interview: [
    {
      q: { en: "Our Redis Cluster has 6 shards, but p99 latency spikes and only one shard is at 100% CPU. What's going on and how do you fix it?", he: "ל-Redis Cluster שלנו יש 6 shards, אבל ה-p99 latency קופץ ורק shard אחד ב-100% CPU. מה קורה ואיך מתקנים?" },
      a: { en: "Classic hot key (or hot hash tag): a key lives in exactly one slot, so one shard's single command thread is saturated no matter how many shards exist. Confirm with redis-cli --hotkeys (LFU policy) or MONITOR sampled briefly / client metrics, and check --bigkeys too — a big key read often also saturates the NIC. Fixes, cheapest first: an in-process L1 cache with a 1-5 s TTL in front of Redis (absorbs most reads); read from replicas for that key; split the key into N copies (key:{0..N-1}) and read a random one / write all; check for an overly broad hash tag like {global} that piles unrelated keys into one slot. Enabling io-threads helps only if the bottleneck is socket I/O, not command execution.", he: "Hot key קלאסי (או hash tag חם): key חי בדיוק ב-slot אחד, אז ה-thread היחיד של shard אחד רווי, לא משנה כמה shards יש. מאמתים עם redis-cli --hotkeys (עם LFU policy) או מטריקות client, ובודקים גם --bigkeys — קריאה של big key הרבה פעמים גם חונקת את ה-NIC. תיקונים, מהזול ליקר: L1 cache בתוך התהליך עם TTL של 1-5 שניות לפני Redis (סופג את רוב הקריאות); קריאה מ-replicas ל-key הזה; פיצול ה-key ל-N עותקים (key:{0..N-1}), קוראים אחד אקראי וכותבים לכולם; ולבדוק שאין hash tag רחב מדי כמו {global} שמערם keys לא קשורים על slot אחד. io-threads יעזור רק אם צוואר הבקבוק הוא socket I/O ולא ביצוע הפקודות." }
    },
    {
      q: { en: "Is Redis a good choice for a distributed lock that prevents charging a customer twice?", he: "האם Redis טוב בשביל distributed lock שמונע חיוב כפול של לקוח?" },
      a: { en: "Not on its own. SET key token NX PX gives a lease, but replication is async (a failover can lose the lock) and a client paused longer than the TTL can still act after another client acquired it. Redlock reduces the failover issue but still relies on bounded pauses and clock drift, as Kleppmann's critique argues. For correctness I'd make the side effect itself safe: an idempotency key with a unique constraint in the payment DB, or a fencing token the payment service checks (reject token &lt;= last seen). Redis locks remain great for efficiency — avoiding duplicate cron runs or cache rebuilds — where an occasional double execution is harmless.", he: "לא לבד. SET key token NX PX נותן lease, אבל ה-replication אסינכרוני (failover יכול לאבד את ה-lock) ו-client שנתקע יותר מה-TTL עדיין יכול לפעול אחרי ש-client אחר לקח את ה-lock. Redlock מקטין את בעיית ה-failover אבל עדיין נשען על עצירות חסומות בזמן ועל clock drift, כמו שהביקורת של Kleppmann טוענת. בשביל נכונות הייתי הופך את ה-side effect עצמו לבטוח: idempotency key עם unique constraint ב-DB של התשלומים, או fencing token שהשירות בודק (דוחה token &lt;= האחרון שראה). Locks של Redis מצוינים ליעילות — למנוע הרצה כפולה של cron או בנייה כפולה של cache — כשהרצה כפולה מדי פעם לא מזיקה." }
    },
    {
      q: { en: "When would you choose MemoryDB (or Redis with AOF always) over ElastiCache, and what do you pay?", he: "מתי תבחר ב-MemoryDB (או Redis עם AOF always) על פני ElastiCache, ומה המחיר?" },
      a: { en: "When Redis is the system of record — session state you can't rebuild, a leaderboard or counter that is the source of truth, a stream used as a queue — and losing acknowledged writes on failover is unacceptable. MemoryDB commits writes to a multi-AZ durable log before acking, so write latency rises from sub-ms to single-digit ms and cost is higher; reads stay in-memory fast. If the data can be rebuilt from a database, ElastiCache/Valkey with async replication (or no persistence at all) is cheaper and faster, and you design for a cold cache instead.", he: "כש-Redis הוא ה-system of record — session state שאי אפשר לבנות מחדש, leaderboard או counter שהם מקור האמת, stream שמשמש כתור — ואיבוד כתיבות שקיבלו ack ב-failover לא מקובל. MemoryDB מבצע commit לכתיבות ב-log עמיד multi-AZ לפני ה-ack, אז ה-write latency עולה מתת-מילישנייה לכמה מילישניות והעלות גבוהה יותר; הקריאות נשארות מהירות מהזיכרון. אם אפשר לבנות את הדאטה מחדש מ-DB, ElastiCache/Valkey עם replication אסינכרוני (או בלי persistence בכלל) זול ומהיר יותר, ומתכננים ל-cache קר במקום." }
    }
  ],
  quiz: [
    {
      q: { en: "How many hash slots does Redis Cluster use, and what does a hash tag do?", he: "כמה hash slots יש ב-Redis Cluster, ומה עושה hash tag?" },
      options: [
        { en: "1024 slots; a hash tag sets the key's TTL", he: "1024 slots; hash tag קובע את ה-TTL של ה-key" },
        { en: "16384 slots; only the substring inside {} is hashed, so related keys share a slot", he: "16384 slots; רק החלק שבתוך {} עובר hash, אז keys קשורים חולקים slot" },
        { en: "65536 slots; a hash tag pins a key to a replica", he: "65536 slots; hash tag מצמיד key ל-replica" },
        { en: "It uses a consistent hash ring, not slots", he: "הוא משתמש ב-consistent hash ring, לא ב-slots" }
      ],
      answer: 1,
      explain: { en: "slot = CRC16(key) mod 16384. With {user42} only 'user42' is hashed, enabling multi-key commands across those keys — at the risk of hot slots if overused.", he: "slot = CRC16(key) mod 16384. עם {user42} רק 'user42' עובר hash, מה שמאפשר פקודות multi-key על ה-keys האלה — עם סיכון ל-slots חמים אם מגזימים." }
    },
    {
      q: { en: "A pure-cache Redis hits maxmemory and writes start failing with OOM errors. Most likely cause?", he: "Redis שמשמש כ-cache טהור מגיע ל-maxmemory וכתיבות מתחילות להיכשל עם OOM. הסיבה הסבירה?" },
      options: [
        { en: "maxmemory-samples is too low", he: "maxmemory-samples נמוך מדי" },
        { en: "The policy is noeviction (or volatile-* while most keys have no TTL)", he: "ה-policy הוא noeviction (או volatile-* כשלרוב ה-keys אין TTL)" },
        { en: "AOF is set to everysec", he: "AOF מוגדר ל-everysec" },
        { en: "io-threads is disabled", he: "io-threads כבוי" }
      ],
      answer: 1,
      explain: { en: "noeviction refuses writes at the limit; volatile-* policies can only evict keys with a TTL, so with no candidates they behave like noeviction. A cache wants allkeys-lru or allkeys-lfu.", he: "noeviction מסרב לכתיבות בגבול; policies של volatile-* יכולים לזרוק רק keys עם TTL, אז כשאין מועמדים הם מתנהגים כמו noeviction. cache צריך allkeys-lru או allkeys-lfu." }
    },
    {
      q: { en: "Why is Redis's LRU called 'approximated'?", he: "למה ה-LRU של Redis נקרא 'מקורב'?" },
      options: [
        { en: "It evicts random keys", he: "הוא זורק keys אקראיים" },
        { en: "It samples a few keys (maxmemory-samples, default 5) and evicts the oldest among them instead of keeping a global list", he: "הוא דוגם כמה keys (maxmemory-samples, ברירת מחדל 5) וזורק את הישן מביניהם במקום להחזיק רשימה גלובלית" },
        { en: "Clocks across replicas drift", he: "השעונים בין replicas זזים" },
        { en: "It only tracks keys with a TTL", he: "הוא עוקב רק אחרי keys עם TTL" }
      ],
      answer: 1,
      explain: { en: "A global doubly-linked list costs memory and pointer updates on every access. Sampling with a small eviction pool gets very close to true LRU; raising samples to 10 gets closer at some CPU cost.", he: "רשימה מקושרת דו-כיוונית גלובלית עולה זיכרון ועדכוני pointers בכל גישה. דגימה עם pool קטן מתקרבת מאוד ל-LRU אמיתי; העלאה ל-10 מתקרבת עוד, במחיר CPU." }
    },
    {
      q: { en: "You need consumers to process every event even if one crashes mid-way. Which Redis feature fits?", he: "צריך שה-consumers יעבדו כל event גם אם אחד קורס באמצע. איזה פיצ'ר של Redis מתאים?" },
      options: [
        { en: "Pub/Sub", he: "Pub/Sub" },
        { en: "A HyperLogLog", he: "HyperLogLog" },
        { en: "Streams with consumer groups, XACK and XAUTOCLAIM", he: "Streams עם consumer groups, XACK ו-XAUTOCLAIM" },
        { en: "Keyspace notifications", he: "Keyspace notifications" }
      ],
      answer: 2,
      explain: { en: "Streams persist entries and track unacknowledged ones per consumer group; a crashed consumer's pending messages can be claimed by another. Pub/Sub and keyspace notifications are fire-and-forget.", he: "Streams שומרים entries ועוקבים אחרי אלה שלא קיבלו ack לכל consumer group; הודעות pending של consumer שקרס אפשר להעביר לאחר. Pub/Sub ו-keyspace notifications הם fire-and-forget." }
    }
  ],
  related: ["arch-caching", "caching-deep", "infra-data-structures", "db-replication", "db-sharding"]
});

// ---------------------------------------------------------------------------
// Lesson: Caching in depth
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "caching-deep",
  track: "architecture",
  order: 20,
  icon: "🧊",
  level: 3,
  minutes: 18,
  title: { en: "Caching in Depth: Algorithms, Invalidation & Consistency", he: "Caching לעומק: אלגוריתמים, invalidation ועקביות" },
  tldr: {
    en: "A senior cache design answers four questions — who loads it, what gets evicted, how it's invalidated, and what happens when a hot key expires — and proves the answer with hit-ratio math.",
    he: "תכנון cache ברמת senior עונה על ארבע שאלות — מי טוען, מה נזרק, איך עושים invalidation, ומה קורה כש-hot key פג — ומוכיח את התשובה עם המתמטיקה של hit ratio."
  },
  intro: {
    en: `<p>A price changed an hour ago, and support says that some customers still see the old one. You look at the code and it seems right: the service updates the database, then deletes the key from Redis. You delete the key by hand, the new price appears, and a few minutes later another product has the same problem.</p>
<p>Putting a cache in front of a database takes an afternoon. The difficult part is what comes after: data that stays wrong, a hit ratio that collapses every night, and a key that expires while thousands of users are asking for it.</p>
<p>This lesson goes through four questions that a cache design has to answer: who loads the data, what is thrown out when space runs out, how a change reaches the cache, and what happens when a popular key disappears. At the end we'll come back to that price and find the bug.</p>`,
    he: `<p>מחיר השתנה לפני שעה, ובתמיכה אומרים שחלק מהלקוחות עדיין רואים את הישן. אתה מסתכל בקוד והוא נראה נכון: השירות מעדכן את ה-DB ואז מוחק את ה-key מ-Redis. אתה מוחק את ה-key ידנית, המחיר החדש מופיע, וכמה דקות אחר כך אותה בעיה צצה במוצר אחר.</p>
<p>לשים cache לפני DB זה עניין של אחר צהריים. החלק הקשה בא אחר כך: דאטה שנשאר שגוי, hit ratio שקורס כל לילה, ו-key שפג בדיוק כשאלפי משתמשים מבקשים אותו.</p>
<p>השיעור עובר על ארבע שאלות שכל תכנון של cache צריך לענות עליהן: מי טוען את הדאטה, מה נזרק כשנגמר המקום, איך שינוי מגיע ל-cache, ומה קורה כש-key פופולרי נעלם. בסוף נחזור למחיר ההוא ונמצא את ה-bug.</p>`
  },
  analogy: {
    en: "Think of a restaurant kitchen's prep station. Cache-aside is the chef fetching from the walk-in fridge only when an order needs it; write-through is restocking the station every time the fridge is restocked; refresh-ahead is the sous-chef topping up the tomatoes before they run out. The eviction algorithm is how the chef decides what leaves the tiny counter, and a stampede is twenty waiters all running to the fridge for the same sauce at once.",
    he: "תחשוב על עמדת ההכנה במטבח של מסעדה. Cache-aside זה השף שהולך למקרר הגדול רק כשהזמנה צריכה משהו; write-through זה למלא את העמדה בכל פעם שממלאים את המקרר; refresh-ahead זה הסו-שף שממלא עגבניות לפני שנגמרות. אלגוריתם ה-eviction זה איך השף מחליט מה יורד מהדלפק הקטן, ו-stampede זה עשרים מלצרים שרצים למקרר לאותו רוטב באותו רגע."
  },
  sections: [
    {
      h: { en: "Five loading patterns and when each wins", he: "חמש תבניות טעינה ומתי כל אחת מנצחת" },
      body: {
        en: `<p>The first question is who puts the data in the cache, and when. If you've read <a href="#/lesson/arch-caching">Caching: Patterns, Eviction &amp; Stampedes</a>, you already know three answers: cache-aside, write-through and write-back (called write-behind here). There are two more, and all five differ in who does the work: the application, the cache library, or a background task.</p>
<p>Read the table from the right. The last column, where each pattern hurts, is usually what decides:</p>
<table>
<tr><th>Pattern</th><th>Read path</th><th>Write path</th><th>Wins when</th><th>Bites when</th></tr>
<tr><td>Cache-aside</td><td>App checks cache, on miss loads DB &amp; fills</td><td>App writes DB, deletes key</td><td>General purpose; cache outage is survivable</td><td>Every miss pays full latency; race conditions (below)</td></tr>
<tr><td>Read-through</td><td>Cache library loads on miss (loader function)</td><td>Same as cache-aside</td><td>You want one place for loading + coalescing (Caffeine <code>LoadingCache</code>)</td><td>Loader becomes a hidden dependency</td></tr>
<tr><td>Write-through</td><td>Always warm</td><td>Write cache + DB synchronously</td><td>Read-after-write must be fresh, read-heavy</td><td>Slower writes; caches cold data nobody reads</td></tr>
<tr><td>Write-behind</td><td>Always warm</td><td>Write cache, flush DB async in batches</td><td>Counters, view counts, metrics — coalesce 1000 increments into 1 write</td><td>Cache node loss = data loss; ordering issues</td></tr>
<tr><td>Refresh-ahead</td><td>Serve cached, refresh in background before expiry</td><td>—</td><td>Hot keys with expensive loads (config, pricing tables)</td><td>Refreshes things nobody will ask for again</td></tr>
</table>
<p>If you have no special reason, start with cache-aside. When Redis is down, the application goes to the database and stays alive, slower. Write-behind is at the other end: it's excellent for a view counter, where 1000 increments become one write, and dangerous for an order, because a cache node that dies takes the unwritten data with it.</p>
<p>Refresh-ahead is worth a look in practice, because in Caffeine, the common Java cache library, it's two settings: <code>refreshAfterWrite(1m)</code> together with <code>expireAfterWrite(10m)</code>. After one minute, the next read gets the old value immediately <em>and</em> starts one reload in the background. After 10 minutes with no reload, the entry is gone. Users don't wait for a refresh, and a key that nobody wants doesn't stay forever.</p>
<p>Whatever the pattern, the cache is smaller than the database. Sooner or later it's full, and something has to go.</p>`,
        he: `<p>השאלה הראשונה היא מי מכניס את הדאטה ל-cache, ומתי. אם קראת את <a href="#/lesson/arch-caching">Caching: תבניות, Eviction ו-Stampedes</a>, אתה כבר מכיר שלוש תשובות: cache-aside, write-through וגם write-back (שנקרא כאן write-behind). יש עוד שתיים, וכל החמש נבדלות בשאלה מי עושה את העבודה: האפליקציה, ספריית ה-cache או משימת רקע.</p>
<p>קרא את הטבלה מהסוף. העמודה האחרונה, איפה כל תבנית כואבת, היא בדרך כלל זאת שמכריעה:</p>
<table>
<tr><th>תבנית</th><th>מסלול קריאה</th><th>מסלול כתיבה</th><th>מנצחת כש...</th><th>נושכת כש...</th></tr>
<tr><td>Cache-aside</td><td>האפליקציה בודקת cache, ב-miss טוענת מה-DB וממלאת</td><td>האפליקציה כותבת ל-DB ומוחקת את ה-key</td><td>שימוש כללי; אפשר לשרוד נפילה של ה-cache</td><td>כל miss משלם latency מלא; race conditions (בהמשך)</td></tr>
<tr><td>Read-through</td><td>ספריית ה-cache טוענת ב-miss (loader function)</td><td>כמו cache-aside</td><td>רוצים מקום אחד לטעינה ול-coalescing (Caffeine <code>LoadingCache</code>)</td><td>ה-loader הופך לתלות חבויה</td></tr>
<tr><td>Write-through</td><td>תמיד חם</td><td>כותבים ל-cache ול-DB בסנכרון</td><td>read-after-write חייב להיות טרי, הרבה קריאות</td><td>כתיבות איטיות; שומרים ב-cache דאטה קר שאף אחד לא קורא</td></tr>
<tr><td>Write-behind</td><td>תמיד חם</td><td>כותבים ל-cache, flush ל-DB אסינכרוני באצ'ים</td><td>Counters, צפיות, מטריקות — לאחד 1000 increments לכתיבה אחת</td><td>נפילת node של cache = איבוד דאטה; בעיות סדר</td></tr>
<tr><td>Refresh-ahead</td><td>מגישים מה-cache, מרעננים ברקע לפני expiry</td><td>—</td><td>Hot keys עם טעינה יקרה (config, טבלאות מחירים)</td><td>מרעננים דברים שאף אחד לא יבקש שוב</td></tr>
</table>
<p>אם אין לך סיבה מיוחדת, התחל מ-cache-aside. כש-Redis למטה, האפליקציה הולכת ל-DB ונשארת בחיים, רק לאט יותר. בקצה השני נמצא write-behind: הוא מצוין למונה צפיות, שבו 1000 increments הופכים לכתיבה אחת, ומסוכן להזמנה, כי node של cache שמת לוקח איתו את הדאטה שעוד לא נכתב.</p>
<p>את refresh-ahead כדאי לראות בפועל, כי ב-Caffeine, ספריית ה-cache הנפוצה ב-Java, הוא מסתכם בשתי הגדרות: <code>refreshAfterWrite(1m)</code> יחד עם <code>expireAfterWrite(10m)</code>. אחרי דקה, הקריאה הבאה מקבלת מיד את הערך הישן <em>וגם</em> מתניעה טעינה אחת ברקע. אחרי 10 דקות בלי טעינה מחדש, הרשומה נעלמת. משתמשים לא מחכים לרענון, ו-key שאף אחד לא רוצה לא נשאר לנצח.</p>
<p>לא משנה איזו תבנית בחרת, ה-cache קטן מה-DB. מתישהו הוא מתמלא, ומשהו צריך לצאת.</p>`
      }
    },
    {
      h: { en: "Who leaves when it's full: FIFO, LRU, LFU, ARC, W-TinyLFU", he: "מי יוצא כשנגמר המקום: FIFO, LRU, LFU, ARC, W-TinyLFU" },
      body: {
        en: `<p>A perfect cache would throw out the item that will be needed last. Nobody knows the future, so every eviction algorithm guesses from the past. LRU guesses that what was used recently will be used again. LFU guesses that what was used often will be used again.</p>
<p>Each guess has a workload that breaks it. In the table, compare the "Loses" column of LRU and LFU before the others:</p>
<table>
<tr><th>Algorithm</th><th>Keeps</th><th>Wins</th><th>Loses</th><th>Where</th></tr>
<tr><td>FIFO</td><td>Newest inserted</td><td>Trivial, lock-friendly, no per-hit bookkeeping</td><td>Evicts a hot item just because it's old</td><td>Simple CDN/hardware caches; modern variants (S3-FIFO, SIEVE) close much of the gap</td></tr>
<tr><td>LRU</td><td>Most recently used</td><td>Recency-driven workloads (sessions, "recently viewed")</td><td><strong>Scans</strong>: one batch job reading 1M cold keys flushes the whole hot set</td><td>Redis <code>allkeys-lru</code>, memcached, most libraries</td></tr>
<tr><td>LFU</td><td>Most frequently used</td><td>Stable popularity (Zipf: top products, top configs)</td><td>Slow to adapt — yesterday's viral item stays forever without aging</td><td>Redis <code>allkeys-lfu</code> (with decay)</td></tr>
<tr><td>ARC</td><td>Adaptive split between recency list and frequency list, plus "ghost" lists of recently evicted keys</td><td>Self-tunes between LRU-like and LFU-like; scan-resistant</td><td>More metadata, more complex</td><td>ZFS (the "ARC" in <code>arcstat</code>)</td></tr>
<tr><td>W-TinyLFU</td><td>Small LRU "window" (~1%) + main segmented LRU, with an <strong>admission filter</strong>: a new item only enters if its estimated frequency (Count-Min Sketch, periodically halved) beats the victim's</td><td>Near-optimal hit ratio across mixed workloads; scan-resistant; tiny metadata</td><td>Library-level (in-process) only</td><td>Caffeine (Java), Ristretto (Go), many proxies</td></tr>
</table>
<p>LRU's weakness explains the hit ratio that collapses at night: an export job reads a million cold rows once, each of them is now "recent", and the products that everyone wants are pushed out. LFU isn't impressed by a single read, but without aging it keeps yesterday's star forever. ARC and W-TinyLFU exist because real traffic has both kinds of behaviour.</p>
<p>The table also hides an idea that many people miss. <strong>Eviction</strong> asks "who leaves?". <strong>Admission</strong> asks "should this newcomer get in at all?". Many keys are requested once and never again, and they shouldn't push out an item that has proved itself. That's why TinyLFU beats pure LRU on real traces.</p>
<blockquote>💡 Real world: try the <strong>Eviction playground</strong> on this page. Run the same Zipf workload (a few items get most of the requests) with a periodic scan through LRU, LFU and FIFO. LRU's hit ratio drops sharply during the scan, while LFU barely moves.</blockquote>
<p>So far we assumed that what's in the cache is correct. The price in our story was in the cache, and wrong.</p>`,
        he: `<p>cache מושלם היה זורק את הפריט שיצטרכו הכי מאוחר. אף אחד לא יודע את העתיד, ולכן כל אלגוריתם eviction מנחש לפי העבר. ב-LRU הניחוש הוא שמה שהשתמשו בו לאחרונה יידרש שוב. ב-LFU הניחוש הוא שמה שהשתמשו בו הרבה יידרש שוב.</p>
<p>לכל ניחוש יש workload ששובר אותו. בטבלה, השווה קודם את עמודת "מפסיד" של LRU ושל LFU:</p>
<table>
<tr><th>אלגוריתם</th><th>שומר את</th><th>מנצח</th><th>מפסיד</th><th>איפה</th></tr>
<tr><td>FIFO</td><td>מה שנכנס אחרון</td><td>טריוויאלי, ידידותי ל-locks, אין הנהלת חשבונות בכל hit</td><td>זורק פריט חם רק כי הוא ותיק</td><td>Caches פשוטים ב-CDN/חומרה; וריאנטים מודרניים (S3-FIFO, SIEVE) סוגרים חלק גדול מהפער</td></tr>
<tr><td>LRU</td><td>מה שהשתמשו בו לאחרונה</td><td>Workloads של recency (sessions, "נצפו לאחרונה")</td><td><strong>Scans</strong>: batch job אחד שקורא 1M keys קרים מעיף את כל ה-hot set</td><td>Redis <code>allkeys-lru</code>, memcached, רוב הספריות</td></tr>
<tr><td>LFU</td><td>מה שהשתמשו בו הכי הרבה</td><td>פופולריות יציבה (Zipf: מוצרים מובילים, configs)</td><td>מסתגל לאט — הפריט הויראלי של אתמול נשאר לנצח בלי aging</td><td>Redis <code>allkeys-lfu</code> (עם decay)</td></tr>
<tr><td>ARC</td><td>חלוקה אדפטיבית בין רשימת recency לרשימת frequency, ועוד רשימות "רפאים" של keys שנזרקו לאחרונה</td><td>מכוונן את עצמו בין התנהגות LRU ל-LFU; עמיד ל-scans</td><td>יותר metadata, יותר מורכב</td><td>ZFS (ה-"ARC" ב-<code>arcstat</code>)</td></tr>
<tr><td>W-TinyLFU</td><td>"חלון" LRU קטן (~1%) + segmented LRU ראשי, עם <strong>admission filter</strong>: פריט חדש נכנס רק אם התדירות המשוערת שלו (Count-Min Sketch, שמתחלק בחצי מדי פעם) גבוהה מזו של הקורבן</td><td>Hit ratio כמעט אופטימלי על workloads מעורבים; עמיד ל-scans; metadata זעיר</td><td>רק ברמת ספרייה (in-process)</td><td>Caffeine (Java), Ristretto (Go), הרבה proxies</td></tr>
</table>
<p>החולשה של LRU מסבירה את ה-hit ratio שקורס בלילה: job של ייצוא קורא מיליון שורות קרות פעם אחת, כל אחת מהן עכשיו "אחרונה", והמוצרים שכולם רוצים נדחפים החוצה. LFU לא מתרשם מקריאה בודדת, אבל בלי aging הוא שומר לנצח את הכוכב של אתמול. האלגוריתמים ARC ו-W-TinyLFU קיימים כי בתנועה אמיתית יש את שני סוגי ההתנהגות.</p>
<p>הטבלה גם מסתירה רעיון שהרבה אנשים מפספסים. <strong>Eviction</strong> שואל "מי יוצא?". <strong>Admission</strong> שואל "האם החדש הזה בכלל צריך להיכנס?". הרבה keys מתבקשים פעם אחת ולא חוזרים, והם לא אמורים לדחוק פריט שכבר הוכיח את עצמו. לכן TinyLFU מנצח LRU רגיל על traces אמיתיים.</p>
<blockquote>💡 מהשטח: נסה את ה-<strong>Eviction playground</strong> בעמוד הזה. הרץ את אותו workload של Zipf (מעט פריטים מקבלים את רוב הבקשות) עם scan תקופתי, פעם על LRU, פעם על LFU ופעם על FIFO. ה-hit ratio של LRU צונח בזמן ה-scan, וזה של LFU כמעט לא זז.</blockquote>
<p>עד עכשיו הנחנו שמה שנמצא ב-cache נכון. המחיר בסיפור שלנו היה ב-cache, והיה שגוי.</p>`
      }
    },
    {
      h: { en: "Invalidation and the cache-aside race nobody tests", he: "Invalidation וה-race של cache-aside שאף אחד לא בודק" },
      body: {
        en: `<p>There are three ways to get rid of an old value, and most systems combine them.</p>
<p><strong>TTL</strong> is the upper bound: whatever goes wrong, the value lives no longer than this. Always set one. <strong>Explicit invalidation</strong> deletes the key when the data changes. You can do it in the code that writes, and then every other writer has to remember it too. A stronger way is CDC (change data capture): a tool such as Debezium reads the database's change log (the binlog or WAL), and a consumer deletes the keys. Now <em>every</em> write path invalidates, including a manual SQL fix or another service. The third way is <strong>versioned keys</strong>, like <code>product:v7:42</code>. Bump the version and the old entries simply age out, which is ideal for a deploy that changes the structure of the cached value.</p>
<p>Deleting the key right after the write sounds complete. Now follow two requests that run at the same time, and look at the order of t4 and t5:</p>
<pre>t1  Reader A: cache miss for user:42
t2  Reader A: SELECT ... → gets OLD row (v1)
t3  Writer B: UPDATE users ... (v2), COMMIT
t4  Writer B: DEL user:42
t5  Reader A: SET user:42 v1        ← stale value now cached until TTL</pre>
<p>Reader A read the old row before the update, and wrote it into the cache after the delete. Nobody did anything wrong, and still the old value stays until its TTL. For this to happen A has to be slower than B's write and delete. For a single request that's rare. At 50k req/s it's common, and it's very common when a miss is read from a <strong>lagging read replica</strong>, which can return the old row even after the commit.</p>
<p>You can narrow the window in several ways:</p>
<ul>
<li><strong>Short TTL:</strong> the safety net. The error repairs itself.</li>
<li><strong>Delayed double delete:</strong> delete, write to the DB, and delete again after about the replica lag plus a typical read time, for example 500 ms later in a delayed job.</li>
<li><strong>Versioned set:</strong> keep a version or <code>updated_at</code> with the value, and overwrite only if yours is newer (a comparison in Lua, or a <code>SET</code> that works only when the key is absent, with leases as in Facebook's memcache).</li>
<li><strong>Invalidation from CDC:</strong> it runs after the commit and in commit order, which closes most of the window.</li>
</ul>
<p>There is one more kind of value to think about: the one that doesn't exist. If a bot asks for random IDs, each request is a miss and goes to the DB (this is called cache penetration). <strong>Negative caching</strong> stores the "not found" itself, as a sentinel like <code>__NULL__</code>, with a short TTL of 30-60 s. When the range of possible IDs is huge, put a <strong>Bloom filter</strong> of the existing IDs in front.</p>
<p>A short TTL keeps appearing here as the safe choice. But every TTL ends, and when it ends on a popular key, a different problem starts.</p>`,
        he: `<p>יש שלוש דרכים להיפטר מערך ישן, ורוב המערכות משלבות ביניהן.</p>
<p><strong>TTL</strong> הוא הגבול העליון: לא משנה מה השתבש, הערך לא יחיה יותר מזה. הגדר אותו תמיד. <strong>Invalidation מפורש</strong> מוחק את ה-key כשהדאטה משתנה. אפשר לעשות את זה בקוד שכותב, ואז כל מי שכותב ממקום אחר צריך לזכור לעשות אותו דבר. דרך חזקה יותר היא CDC (קיצור של change data capture): כלי כמו Debezium קורא את ה-log של השינויים ב-DB (ה-binlog או ה-WAL), ו-consumer מוחק את ה-keys. עכשיו <em>כל</em> מסלול כתיבה עושה invalidation, כולל תיקון SQL ידני או שירות אחר. הדרך השלישית היא <strong>keys עם גרסה</strong>, כמו <code>product:v7:42</code>. מעלים את הגרסה והרשומות הישנות פשוט מתיישנות ויוצאות, וזה אידיאלי ל-deploy שמשנה את מבנה הערך ב-cache.</p>
<p>למחוק את ה-key מיד אחרי הכתיבה נשמע מספיק. עכשיו עקוב אחרי שתי בקשות שרצות במקביל, ושים לב לסדר של t4 ושל t5:</p>
<pre>t1  Reader A: cache miss for user:42
t2  Reader A: SELECT ... → gets OLD row (v1)
t3  Writer B: UPDATE users ... (v2), COMMIT
t4  Writer B: DEL user:42
t5  Reader A: SET user:42 v1        ← stale value now cached until TTL</pre>
<p>קורא A קרא את השורה הישנה לפני העדכון, וכתב אותה ל-cache אחרי המחיקה. אף אחד לא עשה משהו לא בסדר, ובכל זאת הערך הישן נשאר עד סוף ה-TTL. כדי שזה יקרה, A צריך להיות איטי יותר מהכתיבה והמחיקה של B. בבקשה בודדת זה נדיר. ב-50k req/s זה נפוץ, וזה נפוץ מאוד כשה-miss נקרא מ-<strong>read replica בפיגור</strong>, שיכולה להחזיר את השורה הישנה גם אחרי ה-commit.</p>
<p>אפשר לצמצם את החלון בכמה דרכים:</p>
<ul>
<li><strong>TTL קצר:</strong> רשת הביטחון. הטעות מתקנת את עצמה.</li>
<li><strong>מחיקה כפולה מושהית:</strong> מוחקים, כותבים ל-DB, ומוחקים שוב אחרי בערך ה-replica lag ועוד זמן קריאה טיפוסי, למשל אחרי 500 ms ב-job מושהה.</li>
<li><strong>כתיבה עם גרסה:</strong> שומרים עם הערך גרסה או <code>updated_at</code>, ודורסים רק אם שלך חדש יותר (השוואה ב-Lua, או <code>SET</code> שעובד רק כשה-key לא קיים, עם leases כמו ב-memcache של Facebook).</li>
<li><strong>Invalidation מתוך CDC:</strong> רץ אחרי ה-commit ולפי סדר ה-commits, וזה סוגר את רוב החלון.</li>
</ul>
<p>יש עוד סוג של ערך שצריך לחשוב עליו: זה שלא קיים. אם bot מבקש IDs אקראיים, כל בקשה היא miss ומגיעה ל-DB (לזה קוראים cache penetration). <strong>Negative caching</strong> שומר את ה-"לא נמצא" עצמו, בתור סימן כמו <code>__NULL__</code>, עם TTL קצר של 30-60 שניות. כשטווח ה-IDs האפשריים עצום, שים לפניו <strong>Bloom filter</strong> של ה-IDs הקיימים.</p>
<p>TTL קצר חוזר כאן שוב ושוב בתור הבחירה הבטוחה. אבל כל TTL נגמר, וכשהוא נגמר על key פופולרי מתחילה בעיה אחרת.</p>`
      }
    },
    {
      h: { en: "Stampedes and hot keys: coalescing, XFetch, L1 + L2", he: "Stampedes ו-hot keys: coalescing, XFetch, L1 + L2" },
      body: {
        en: `<p>Imagine that the key of the home page expires at noon. In the next second thousands of requests miss together, and all of them ask the database for the same thing. That's a <strong>stampede</strong>. The defences are different answers to the question "who is allowed to reload?":</p>
<ul>
<li><strong>Request coalescing (singleflight):</strong> inside one process, all the misses of the same key share one load. With 200 pods that's still up to 200 queries to the DB. Fine for most queries, and not for one that takes 2 seconds.</li>
<li><strong>A distributed lock on the refill:</strong> <code>SET rebuild:key 1 NX EX 10</code>. The winner rebuilds. The others serve the stale value if you kept one, or sleep 50 ms and try again. The whole cluster does one load, for the price of a round trip to Redis.</li>
<li><strong>Probabilistic early expiration (XFetch):</strong> a reader refreshes early if <code>now - delta * beta * ln(rand()) &gt;= expiry</code>, where delta is how long the last computation took. Expensive keys are refreshed earlier, and only a few random readers do it, with no coordination.</li>
<li><strong>TTL jitter:</strong> <code>ttl = base * (0.9 + 0.2*rand())</code>. Keys that were written together, during a warm-up or a deploy, don't expire together.</li>
<li><strong>Serve stale:</strong> keep a "soft TTL" inside the value and a longer, hard TTL on the key. After the soft one passes, return the stale value and refresh in the background. HTTP has the same idea, called <code>stale-while-revalidate</code>.</li>
</ul>
<p>They combine well. Jitter costs one line and belongs almost everywhere, singleflight is the next step, and the lock is for the few loads that are really heavy.</p>
<p>A key can also be a problem without expiring, simply because it's too popular for one Redis shard. The usual solution is <strong>two tiers</strong>: a small L1 inside the process (Caffeine or Ristretto, a TTL of 1-5 s, a few thousand entries) in front of Redis as L2. A key that is read 100k times per second by 50 pods becomes ~50 reads from Redis in each TTL window.</p>
<p>The price is consistency, since two pods may disagree for as long as the L1 TTL. You can tighten that with Redis <strong>client-side caching</strong> (<code>CLIENT TRACKING ON</code>, Redis 6+), where the server tells a client that a key it holds has changed, or with an invalidation message over Pub/Sub.</p>
<p>There are two more caches in the way, and you don't run either of them: the CDN and the browser.</p>`,
        he: `<p>דמיין שה-key של דף הבית פג בצהריים. בשנייה הבאה אלפי בקשות מפספסות ביחד, וכולן מבקשות מה-DB את אותו הדבר. זה <strong>stampede</strong>. ההגנות הן תשובות שונות לשאלה "למי מותר לטעון מחדש?":</p>
<ul>
<li><strong>איחוד בקשות (singleflight):</strong> בתוך תהליך אחד, כל ה-misses של אותו key חולקים טעינה אחת. עם 200 pods זה עדיין עד 200 שאילתות ל-DB. בסדר לרוב השאילתות, ולא לאחת שלוקחת 2 שניות.</li>
<li><strong>Distributed lock על הטעינה:</strong> <code>SET rebuild:key 1 NX EX 10</code>. מי שזכה בונה מחדש. האחרים מגישים את הערך הישן אם שמרת אותו, או ישנים 50 ms ומנסים שוב. כל ה-cluster עושה טעינה אחת, במחיר של round-trip ל-Redis.</li>
<li><strong>תפוגה מוקדמת הסתברותית (XFetch):</strong> קורא מרענן מוקדם אם <code>now - delta * beta * ln(rand()) &gt;= expiry</code>, כש-delta הוא הזמן שלקח החישוב האחרון. keys יקרים מתרעננים מוקדם יותר, ורק כמה קוראים אקראיים עושים את זה, בלי שום תיאום.</li>
<li><strong>TTL jitter:</strong> <code>ttl = base * (0.9 + 0.2*rand())</code>. כך keys שנכתבו ביחד, בזמן warm-up או deploy, לא פגים ביחד.</li>
<li><strong>להגיש ערך ישן:</strong> שומרים "soft TTL" בתוך הערך ו-TTL קשיח וארוך יותר על ה-key. אחרי שה-soft עבר, מחזירים את הערך הישן ומרעננים ברקע. ב-HTTP יש אותו רעיון, בשם <code>stale-while-revalidate</code>.</li>
</ul>
<p>הן משתלבות טוב. jitter עולה שורה אחת ומתאים כמעט לכל מקום, singleflight הוא הצעד הבא, וה-lock מיועד למעט הטעינות שבאמת כבדות.</p>
<p>key יכול להיות בעיה גם בלי לפוג, פשוט כי הוא פופולרי מדי ל-shard אחד של Redis. הפתרון המקובל הוא <strong>שתי שכבות</strong>: L1 קטן בתוך התהליך (Caffeine או Ristretto, עם TTL של 1-5 שניות וכמה אלפי רשומות) לפני Redis בתור L2. key ש-50 pods קוראים 100k פעמים בשנייה הופך ל-~50 קריאות מ-Redis בכל חלון של TTL.</p>
<p>המחיר הוא עקביות, כי שני pods יכולים להציג ערכים שונים לאורך ה-TTL של L1. אפשר להדק את זה עם <strong>client-side caching</strong> של Redis (<code>CLIENT TRACKING ON</code>, מ-Redis 6 והלאה), שבו השרת מודיע ל-client ש-key שהוא מחזיק השתנה, או עם הודעת invalidation ב-Pub/Sub.</p>
<p>בדרך יש עוד שני caches, ואת שניהם לא אתה מריץ: ה-CDN והדפדפן.</p>`
      }
    },
    {
      h: { en: "HTTP and CDN caching: the headers that matter", he: "Caching ב-HTTP וב-CDN: ה-headers שחשובים" },
      body: {
        en: `<p>You can't log in to a customer's browser and delete a key. All you can do is send instructions with the response, in the HTTP headers. Go over the table with one question: which of these lines can a CDN keep, and which can only the browser keep?</p>
<table>
<tr><th>Directive / header</th><th>Meaning</th></tr>
<tr><td><code>max-age=60</code></td><td>Any cache (browser, CDN) may reuse for 60 s</td></tr>
<tr><td><code>s-maxage=600</code></td><td>Overrides max-age for <em>shared</em> caches (CDN, proxies) only — short in browser, long at edge</td></tr>
<tr><td><code>no-cache</code></td><td>May store, but must revalidate before every use (not "don't cache"!)</td></tr>
<tr><td><code>no-store</code></td><td>Never store — for truly sensitive responses</td></tr>
<tr><td><code>private</code></td><td>Browser only, never a CDN — anything personalised</td></tr>
<tr><td><code>stale-while-revalidate=30</code></td><td>Serve stale up to 30 s past expiry while refreshing in background</td></tr>
<tr><td><code>stale-if-error=86400</code></td><td>Serve stale if origin returns 5xx — free resilience</td></tr>
<tr><td><code>immutable</code></td><td>Never revalidate — for fingerprinted assets (<code>app.3f9a1c.js</code>)</td></tr>
<tr><td><code>ETag</code> + <code>If-None-Match</code></td><td>Conditional request; unchanged → <code>304 Not Modified</code>, no body</td></tr>
<tr><td><code>Vary: Accept-Encoding</code></td><td>Part of the cache key; <code>Vary: Cookie</code> or <code>User-Agent</code> destroys hit ratio</td></tr>
</table>
<p>Two rows cause most of the mistakes. <code>no-cache</code> doesn't mean "don't cache"; it means "check with me before each use". And without <code>private</code> on a personal page, a CDN may give one user's page to another.</p>
<p>Directives combine. Here is a header for a public API response that changes rarely:</p>
<pre>Cache-Control: public, max-age=60, s-maxage=600, stale-while-revalidate=30, stale-if-error=86400</pre>
<p>The browser keeps it for a minute, the CDN for ten. For 30 seconds after that, the old copy is served while a fresh one is fetched, and if the origin fails, the old copy is good for a day.</p>
<p>For the rest of the site, a common recipe is this. Static files with a hash in the name get <code>max-age=31536000, immutable</code>, because a new version gets a new name. HTML gets <code>no-cache</code> with an ETag, public GETs of an API get a short <code>s-maxage</code> with stale-while-revalidate, and anything personal gets <code>private</code>. When you have to purge, do it by tag and not by URL (surrogate keys in Fastly, cache tags in Cloudflare), or put a version in the URL.</p>
<p>One question is left: how big should the cache be? Popularity usually looks like a Zipf curve, so a cache that holds a small part of the items gets most of the hits, and each extra gigabyte adds less. Think in <em>misses</em>, because the load on the DB is the request rate times the miss ratio. Going from 98% to 99% hits sounds like nothing, and it halves the DB load.</p>
<p>Memory is roughly the number of keys × (average value + overhead per key, about 50-100 bytes in Redis). To measure your own curve, replay a day of keys through a simulator at several sizes, or watch <code>keyspace_misses</code> and <code>evicted_keys</code> while you raise <code>maxmemory</code>.</p>
<p>Now the old price. The likely bug is the race from the third section: a reader took the old row, perhaps from a lagging replica, and stored it after our delete. Other suspects are a writer that doesn't invalidate, an L1 inside the pods, and a CDN with a long <code>s-maxage</code>. Take invalidation from CDC, read misses of prices from the primary, and give prices a short TTL, so that whatever you missed repairs itself in a minute and not in an hour.</p>
<p>Remember the four questions: who loads, who leaves, how a change arrives, and what happens when everyone misses together. The Redis side of all this, with memory limits, hot keys and locks, is in <a href="#/lesson/redis-deep">Redis in depth</a>.</p>`,
        he: `<p>אי אפשר להתחבר לדפדפן של לקוח ולמחוק key. כל מה שאפשר הוא לשלוח הוראות יחד עם התשובה, ב-headers של HTTP. עבור על הטבלה עם שאלה אחת: אילו מהשורות מותר ל-CDN לשמור, ואילו רק לדפדפן?</p>
<table>
<tr><th>Directive / header</th><th>משמעות</th></tr>
<tr><td><code>max-age=60</code></td><td>כל cache (דפדפן, CDN) יכול להשתמש מחדש 60 שניות</td></tr>
<tr><td><code>s-maxage=600</code></td><td>דורס את max-age רק ל-caches <em>משותפים</em> (CDN, proxies) — קצר בדפדפן, ארוך ב-edge</td></tr>
<tr><td><code>no-cache</code></td><td>מותר לשמור, אבל חובה לעשות revalidate לפני כל שימוש (לא "אל תעשה cache"!)</td></tr>
<tr><td><code>no-store</code></td><td>לעולם לא לשמור — לתשובות רגישות באמת</td></tr>
<tr><td><code>private</code></td><td>רק בדפדפן, אף פעם לא ב-CDN — כל דבר מותאם אישית</td></tr>
<tr><td><code>stale-while-revalidate=30</code></td><td>מגישים stale עד 30 שניות אחרי התפוגה ומרעננים ברקע</td></tr>
<tr><td><code>stale-if-error=86400</code></td><td>מגישים stale אם ה-origin מחזיר 5xx — חוסן בחינם</td></tr>
<tr><td><code>immutable</code></td><td>אף פעם לא לעשות revalidate — ל-assets עם fingerprint (<code>app.3f9a1c.js</code>)</td></tr>
<tr><td><code>ETag</code> + <code>If-None-Match</code></td><td>בקשה מותנית; לא השתנה ← <code>304 Not Modified</code>, בלי body</td></tr>
<tr><td><code>Vary: Accept-Encoding</code></td><td>חלק מה-cache key; <code>Vary: Cookie</code> או <code>User-Agent</code> הורסים את ה-hit ratio</td></tr>
</table>
<p>שתי שורות גורמות לרוב הטעויות. <code>no-cache</code> לא אומר "אל תשמור", הוא אומר "בדוק איתי לפני כל שימוש". ובלי <code>private</code> על דף אישי, ה-CDN עלול לתת דף של משתמש אחד למשתמש אחר.</p>
<p>אפשר לשלב directives. הנה header לתשובה של API ציבורי שמשתנה לעיתים רחוקות:</p>
<pre>Cache-Control: public, max-age=60, s-maxage=600, stale-while-revalidate=30, stale-if-error=86400</pre>
<p>הדפדפן שומר את התשובה דקה, וה-CDN עשר דקות. במשך 30 השניות שאחרי, מוגש העותק הישן בזמן שמביאים עותק טרי, ואם ה-origin נופל, העותק הישן טוב ליום שלם.</p>
<p>לשאר האתר יש מתכון מקובל. קבצים סטטיים עם hash בשם מקבלים <code>max-age=31536000, immutable</code>, כי גרסה חדשה מקבלת שם חדש. HTML מקבל <code>no-cache</code> עם ETag, קריאות GET ציבוריות של API מקבלות <code>s-maxage</code> קצר עם stale-while-revalidate, וכל דבר אישי מקבל <code>private</code>. כשצריך purge, עשה אותו לפי tag ולא לפי URL (ב-Fastly זה surrogate keys, ב-Cloudflare זה cache tags), או הכנס גרסה ל-URL.</p>
<p>נשארה שאלה אחת: באיזה גודל צריך להיות ה-cache? הפופולריות נראית בדרך כלל כמו עקומת Zipf, ולכן cache שמחזיק חלק קטן מהפריטים מקבל את רוב ה-hits, וכל gigabyte נוסף תורם פחות. חשוב ב-<em>misses</em>, כי העומס על ה-DB הוא קצב הבקשות כפול ה-miss ratio. מעבר מ-98% ל-99% hits נשמע כמו כלום, והוא חותך את העומס על ה-DB בחצי.</p>
<p>הזיכרון הוא בערך מספר ה-keys × (ערך ממוצע + overhead לכל key, בערך 50 עד 100 bytes ב-Redis). כדי למדוד את העקומה שלך, הרץ יום של keys דרך סימולטור בכמה גדלים, או עקוב אחרי <code>keyspace_misses</code> ו-<code>evicted_keys</code> בזמן שאתה מגדיל את <code>maxmemory</code>.</p>
<p>ועכשיו המחיר הישן. ה-bug הסביר הוא ה-race מהחלק השלישי: קורא לקח את השורה הישנה, אולי מ-replica בפיגור, ושמר אותה אחרי המחיקה שלנו. חשודים נוספים הם מישהו שכותב בלי invalidation, L1 בתוך ה-pods, או CDN עם <code>s-maxage</code> ארוך. קח את ה-invalidation מ-CDC, קרא misses של מחירים מה-primary, ותן למחירים TTL קצר, כדי שמה שפספסת יתקן את עצמו תוך דקה ולא תוך שעה.</p>
<p>זכור את ארבע השאלות: מי טוען, מי יוצא, איך שינוי מגיע, ומה קורה כשכולם מפספסים ביחד. הצד של Redis בכל זה, עם מגבלות זיכרון, hot keys וגם locks, נמצא בשיעור <a href="#/lesson/redis-deep">Redis לעומק</a>.</p>`
      }
    }
  ],
  diagram: `          request
             │
   ┌─────────▼─────────┐  hit (~100 ns)
   │ L1 in-process     │──────────────► response      W-TinyLFU, TTL 1-5 s
   │ (Caffeine)        │
   └─────────┬─────────┘ miss
   ┌─────────▼─────────┐  hit (~0.5-1 ms)
   │ L2 Redis/Valkey   │──────────────► fill L1 → response
   └─────────┬─────────┘ miss
     singleflight / SET lock NX ── losers: serve stale or wait
   ┌─────────▼─────────┐  (~5-50 ms)
   │ Database          │──► SET key val EX ttl±jitter → fill L1
   └─────────┬─────────┘
             │ commit
   binlog/WAL ─► CDC (Debezium) ─► invalidator ─► DEL key (L2) + pub/sub "evict" (L1s)`,
  handsOn: [
    { cmd: "curl -sI https://www.cloudflare.com/ | grep -iE 'cache-control|age|etag|cf-cache-status|vary'", what: { en: "Inspect real CDN caching headers: Cache-Control, Age (seconds in cache) and the CDN's HIT/MISS status header.", he: "בודקים headers אמיתיים של CDN: Cache-Control, Age (כמה שניות ב-cache) ו-header ה-HIT/MISS של ה-CDN." } },
    { cmd: "ETAG=$(curl -sI https://developer.mozilla.org/en-US/ | grep -i '^etag' | cut -d' ' -f2 | tr -d '\\r'); curl -sI -H \"If-None-Match: $ETAG\" https://developer.mozilla.org/en-US/ | head -1", what: { en: "Revalidate with the ETag you just got; a 304 Not Modified means no body was sent (if the site doesn't return an ETag, try another URL).", he: "עושים revalidate עם ה-ETag שקיבלת; 304 Not Modified אומר שלא נשלח body (אם האתר לא מחזיר ETag, נסה URL אחר)." } },
    { cmd: "redis-cli INFO stats | grep -E 'keyspace_(hits|misses)|evicted_keys|expired_keys'", what: { en: "Compute your real hit ratio = hits / (hits + misses), and check if evictions are eating the working set.", he: "מחשבים hit ratio אמיתי = hits / (hits + misses), ובודקים אם ה-evictions אוכלים את ה-working set." } },
    { cmd: "redis-cli SET rebuild:home 1 NX EX 10 ; redis-cli SET rebuild:home 1 NX EX 10", what: { en: "The stampede lock: the first call returns OK (you rebuild), the second returns (nil) (you serve stale or wait).", he: "ה-lock נגד stampede: הקריאה הראשונה מחזירה OK (אתה בונה מחדש), השנייה מחזירה (nil) (מגישים stale או מחכים)." } },
    { cmd: "redis-cli -3   # then type: CLIENT TRACKING ON, GET user:42  -- and in a 2nd shell: redis-cli SET user:42 x", what: { en: "RESP3 client-side caching: after tracking is on, modifying a key you read pushes an 'invalidate' message to your connection.", he: "Client-side caching עם RESP3: אחרי שמדליקים tracking, שינוי של key שקראת דוחף הודעת 'invalidate' לחיבור שלך." } }
  ],
  mnemonic: {
    en: "\"Load, Leave, Lie, Line\": who LOADS it (pattern), who LEAVES (eviction + admission), how long can it LIE (TTL/invalidation/race), and what happens when everyone LINES up on one key (stampede/hot key).",
    he: "\"טוען, יוצא, משקר, תור\": מי טוען (תבנית), מי יוצא (eviction + admission), כמה זמן מותר לו לשקר (TTL/invalidation/race), ומה קורה כשכולם עומדים בתור על key אחד (stampede/hot key)."
  },
  pitfalls: [
    { en: "Assuming 'delete the key after the DB write' guarantees freshness — a slow concurrent reader (especially reading a lagging replica) can re-populate the old value. Keep a TTL, consider delayed double delete or CDC.", he: "להניח ש'מוחקים את ה-key אחרי הכתיבה ל-DB' מבטיח טריות — קורא מקביל איטי (במיוחד מ-replica עם lag) יכול למלא מחדש את הערך הישן. תמיד TTL, ולשקול delayed double delete או CDC." },
    { en: "Using plain LRU in front of workloads with periodic scans (nightly exports, crawlers) — the scan evicts the entire hot set every night. Use LFU / W-TinyLFU or bypass the cache for batch reads.", he: "LRU פשוט מול workloads עם scans תקופתיים (exports לילי, crawlers) — ה-scan מעיף את כל ה-hot set כל לילה. LFU / W-TinyLFU או לעקוף את ה-cache בקריאות batch." },
    { en: "Writing Cache-Control: no-cache believing it disables caching (it means 'revalidate'), or forgetting private on personalised responses — a CDN then serves user A's page to user B.", he: "לכתוב Cache-Control: no-cache במחשבה שזה מבטל caching (זה אומר 'revalidate'), או לשכוח private בתשובות אישיות — ואז ה-CDN מגיש את הדף של משתמש A למשתמש B." },
    { en: "Adding an L1 cache with no invalidation story and a long TTL — 50 pods now disagree for minutes, and users see values flip between refreshes.", he: "להוסיף L1 cache בלי סיפור invalidation ועם TTL ארוך — 50 pods לא מסכימים ביניהם במשך דקות, והמשתמשים רואים ערכים מתהפכים בין רענון לרענון." }
  ],
  interview: [
    {
      q: { en: "A product price changes, but some users see the old price for up to an hour even though we delete the cache key on update. Walk me through possible causes and fixes.", he: "מחיר של מוצר משתנה, אבל חלק מהמשתמשים רואים את המחיר הישן עד שעה, למרות שאנחנו מוחקים את ה-key בעדכון. תעביר אותי על סיבות אפשריות ותיקונים." },
      a: { en: "One hour smells like the TTL, so something re-populated stale data after the delete. Candidates: (1) the cache-aside race — a reader loaded the old row before the commit and SET it after our DEL; very likely if misses read from a lagging replica. (2) Another write path (admin tool, batch job, other service) updates the DB without invalidating. (3) Layers beyond Redis: an in-process L1 or a CDN/browser caching the API response with max-age=3600. (4) Key mismatch — the writer deletes product:42 but readers use product:v2:42. Fixes: invalidate from CDC on the price table so every write path is covered; delayed double delete or version-checked SET for the race; read misses from the primary for price data; short TTL on price (60 s) and on L1; CDN purge by surrogate key or private/short s-maxage for prices. And add a metric: sample cached vs DB values to detect staleness.", he: "שעה מריחה כמו ה-TTL, אז משהו מילא מחדש דאטה ישן אחרי המחיקה. מועמדים: (1) ה-race של cache-aside — קורא טען את השורה הישנה לפני ה-commit ועשה SET אחרי ה-DEL שלנו; סביר מאוד אם ה-misses קוראים מ-replica עם lag. (2) מסלול כתיבה אחר (כלי admin, batch job, שירות אחר) מעדכן את ה-DB בלי invalidation. (3) שכבות מעבר ל-Redis: L1 בתוך התהליך, או CDN/דפדפן ששומרים את תשובת ה-API עם max-age=3600. (4) אי-התאמה ב-key — הכותב מוחק product:42 והקוראים משתמשים ב-product:v2:42. תיקונים: invalidation מ-CDC על טבלת המחירים כדי לכסות כל מסלול כתיבה; delayed double delete או SET עם בדיקת גרסה בשביל ה-race; misses של מחיר קוראים מה-primary; TTL קצר למחיר (60 שניות) ול-L1; purge ב-CDN לפי surrogate key או private/s-maxage קצר למחירים. ולהוסיף מטריקה: לדגום ערכים מה-cache מול ה-DB כדי לזהות staleness." }
    },
    {
      q: { en: "Why does Caffeine (W-TinyLFU) usually beat LRU, and when would LRU still be the better choice?", he: "למה Caffeine (W-TinyLFU) בדרך כלל מנצח LRU, ומתי LRU עדיין עדיף?" },
      a: { en: "LRU admits everything and evicts by recency, so one-hit-wonders and scans push out genuinely popular items. W-TinyLFU adds an admission decision: a newcomer only replaces the main-region victim if its estimated frequency (from a compact Count-Min Sketch with periodic halving for aging) is higher. The small LRU window still lets new bursts prove themselves. On real traces — databases, search, web — this gets close to optimal with a few bytes of metadata per entry. LRU is still fine or better when access is purely recency-driven (a user's last N items, session data where the newest is always the hottest), when you need the simplest possible distributed behaviour (Redis allkeys-lru), or when the cache is so large relative to the working set that the algorithm barely matters.", he: "LRU מכניס הכול וזורק לפי recency, אז one-hit-wonders ו-scans דוחקים החוצה פריטים פופולריים באמת. W-TinyLFU מוסיף החלטת admission: פריט חדש מחליף את הקורבן באזור הראשי רק אם התדירות המשוערת שלו (מ-Count-Min Sketch קומפקטי עם חלוקה בחצי מדי פעם בשביל aging) גבוהה יותר. ה-window הקטן של LRU עדיין נותן ל-bursts חדשים להוכיח את עצמם. על traces אמיתיים — DBs, חיפוש, web — זה מתקרב לאופטימום עם כמה bytes של metadata ל-entry. LRU עדיין בסדר או עדיף כשהגישה מונעת רק מ-recency (N הפריטים האחרונים של משתמש, sessions שבהם החדש הוא תמיד החם), כשצריך את ההתנהגות המבוזרת הכי פשוטה (Redis allkeys-lru), או כשה-cache כל כך גדול ביחס ל-working set שהאלגוריתם כמעט לא משנה." }
    }
  ],
  quiz: [
    {
      q: { en: "What does Cache-Control: no-cache actually mean?", he: "מה בעצם אומר Cache-Control: no-cache?" },
      options: [
        { en: "Never store the response anywhere", he: "לעולם לא לשמור את התשובה בשום מקום" },
        { en: "The response may be stored but must be revalidated with the origin before each use", he: "מותר לשמור את התשובה, אבל חובה לעשות revalidate מול ה-origin לפני כל שימוש" },
        { en: "Only CDNs may cache it", he: "רק CDNs יכולים לשמור אותה" },
        { en: "Cache for the default 60 seconds", he: "לשמור לברירת המחדל של 60 שניות" }
      ],
      answer: 1,
      explain: { en: "no-store means don't store. no-cache means store but revalidate (typically a cheap conditional request with ETag → 304).", he: "no-store אומר לא לשמור. no-cache אומר לשמור אבל לעשות revalidate (בדרך כלל בקשה מותנית זולה עם ETag ← 304)." }
    },
    {
      q: { en: "A nightly job scans 5M cold records through the same cache as live traffic, and the hit ratio collapses every morning. Which change helps most?", he: "Job לילי סורק 5M רשומות קרות דרך אותו cache של התעבורה החיה, וה-hit ratio קורס כל בוקר. איזה שינוי יעזור הכי הרבה?" },
      options: [
        { en: "Switch from LFU to LRU", he: "לעבור מ-LFU ל-LRU" },
        { en: "Use an LFU / W-TinyLFU-style policy (or bypass the cache for the batch job)", he: "להשתמש ב-policy בסגנון LFU / W-TinyLFU (או לעקוף את ה-cache ב-batch job)" },
        { en: "Lower all TTLs", he: "להוריד את כל ה-TTLs" },
        { en: "Switch to write-through", he: "לעבור ל-write-through" }
      ],
      answer: 1,
      explain: { en: "This is the classic LRU scan problem. Frequency-aware admission/eviction keeps the proven hot set; skipping the cache for batch reads avoids polluting it at all.", he: "זו בעיית ה-scan הקלאסית של LRU. admission/eviction שמודעים לתדירות שומרים על ה-hot set המוכח; עקיפת ה-cache בקריאות batch מונעת זיהום מלכתחילה." }
    },
    {
      q: { en: "Your hit ratio goes from 98% to 99%. What happens to load on the database?", he: "ה-hit ratio עולה מ-98% ל-99%. מה קורה לעומס על ה-DB?" },
      options: [
        { en: "Drops by about 1%", he: "יורד בערך ב-1%" },
        { en: "Roughly halves, because the miss ratio goes from 2% to 1%", he: "יורד בערך בחצי, כי ה-miss ratio יורד מ-2% ל-1%" },
        { en: "Unchanged; only latency improves", he: "לא משתנה; רק ה-latency משתפר" },
        { en: "Increases due to more evictions", he: "עולה בגלל יותר evictions" }
      ],
      answer: 1,
      explain: { en: "DB load = requests × miss ratio. 2% → 1% misses is a 2x reduction — the reason the last percent of hit ratio is worth fighting for.", he: "עומס DB = בקשות × miss ratio. מעבר מ-2% ל-1% misses זה פי 2 פחות — בגלל זה שווה להילחם על האחוז האחרון של hit ratio." }
    },
    {
      q: { en: "Which stampede defence needs no coordination between servers?", he: "איזו הגנה מפני stampede לא דורשת תיאום בין שרתים?" },
      options: [
        { en: "A Redis SET NX rebuild lock", he: "Lock של SET NX ב-Redis לבנייה מחדש" },
        { en: "Probabilistic early expiration (XFetch)", he: "Probabilistic early expiration (XFetch)" },
        { en: "Memcache leases", he: "Leases של memcache" },
        { en: "A central refresh scheduler", he: "Scheduler מרכזי לרענון" }
      ],
      answer: 1,
      explain: { en: "Each reader independently decides, with probability rising as expiry approaches (weighted by recompute cost), to refresh early. A few readers refresh before expiry; no lock or server is involved.", he: "כל קורא מחליט בעצמו, בהסתברות שעולה ככל שמתקרבים ל-expiry (במשקל של עלות החישוב), אם לרענן מוקדם. כמה קוראים מרעננים לפני ה-expiry; בלי lock ובלי שרת מתאם." }
    }
  ],
  playground: "eviction",
  related: ["arch-caching", "redis-deep"]
});

// ---------------------------------------------------------------------------
// Lesson: Data structures inside real infrastructure
// ---------------------------------------------------------------------------
INFRA.lessons.push({
  id: "infra-data-structures",
  track: "data",
  order: 21,
  icon: "🧬",
  level: 3,
  minutes: 18,
  title: { en: "The Data Structures Inside Real Infrastructure", he: "מבני הנתונים שבתוך התשתית האמיתית" },
  tldr: {
    en: "Every database, cache, broker and router is a few classic data structures with a disk and a network attached — know which one, and you can predict its performance, failure modes and tuning knobs.",
    he: "כל database, cache, broker ו-router הם כמה מבני נתונים קלאסיים עם דיסק ורשת מחוברים — תדע איזה מבנה יש בפנים, ותוכל לחזות ביצועים, תקלות וכפתורי כיוונון."
  },
  intro: {
    en: `<p>In a planning meeting somebody proposes moving the metrics store from Postgres to Cassandra, "because it's faster". Somebody else answers that Postgres is faster. Both of them have a benchmark, and both are telling the truth.</p>
<p>The argument ends when you ask what each system does on disk. One keeps a sorted tree and changes pages in place. The other only adds to the end of files and cleans up later. From that one difference you can guess which is good at writes, which is good at reads, and what each will complain about at night.</p>
<p>Databases, caches, brokers and routers are built from about ten structures like these. In this lesson we'll go over them with one goal: when you meet a new system you'll ask which structure is inside, and know what to expect from it.</p>`,
    he: `<p>בישיבת תכנון מישהו מציע להעביר את ה-store של המטריקות מ-Postgres ל-Cassandra, "כי זה יותר מהיר". מישהו אחר עונה ש-Postgres מהיר יותר. לשניהם יש benchmark, ושניהם אומרים את האמת.</p>
<p>הוויכוח נגמר כששואלים מה כל מערכת עושה על הדיסק. אחת מחזיקה עץ ממוין ומשנה pages במקום. השנייה רק מוסיפה לסוף של קבצים ומנקה אחר כך. מההבדל הזה לבדו אפשר לנחש מי טובה בכתיבות, מי טובה בקריאות, ועל מה כל אחת תתלונן בלילה.</p>
<p>מסדי נתונים, caches, brokers וגם routers בנויים מבערך עשרה מבנים כאלה. בשיעור הזה נעבור עליהם עם מטרה אחת: כשתפגוש מערכת חדשה תשאל איזה מבנה יש בפנים, ותדע למה לצפות ממנה.</p>`
  },
  analogy: {
    en: "A B-tree is a library with a strict shelf order — you walk straight to the book, but every new book means shuffling a shelf. An LSM tree is a mailroom: new letters go into an inbox (fast!), and at night clerks sort and merge the piles into the archive. A Bloom filter is the receptionist who can say 'definitely not here' instantly, but only 'probably here' otherwise.",
    he: "B-tree זה ספרייה עם סדר מדפים קפדני — הולכים ישר לספר, אבל כל ספר חדש אומר להזיז מדף. LSM tree זה חדר דואר: מכתבים חדשים נזרקים לתיבה (מהיר!), ובלילה פקידים ממיינים וממזגים את הערימות לארכיון. Bloom filter זה פקיד הקבלה שיכול להגיד מיד 'בטוח לא פה', אבל אחרת רק 'כנראה פה'."
  },
  sections: [
    {
      h: { en: "B-trees vs LSM trees: the storage engine split", he: "B-trees מול LSM trees: הפיצול הגדול של storage engines" },
      body: {
        en: `<p>Let's settle the meeting first. A database has to keep data sorted on disk, so that it can find a row without reading everything, and it has to accept new rows all the time. There are two main ways to do both.</p>
<p>The <strong>B+tree</strong> keeps everything in place. You'll find it in Postgres indexes, in MySQL InnoDB (tables and indexes), in SQLite and in etcd's bbolt. The data sits in pages of a fixed size, 8 KB in Postgres and 16 KB in InnoDB. Each page points to hundreds of others, so a billion rows need only 3-4 levels. A lookup is 3-4 page reads, and the top levels are usually already in memory. An update changes the page <em>in place</em>, and the cost is random writes, pages that split when they fill up, and a WAL (a log written first) so that a crash doesn't leave a half-written page.</p>
<p>The <strong>LSM tree</strong> never changes a file. You'll find it in RocksDB, LevelDB, Cassandra, ScyllaDB and HBase, and under many time-series systems. A write goes to the WAL and to a sorted structure in memory, the <em>memtable</em>. When the memtable is full it's written out as a sorted file that never changes, an <strong>SSTable</strong>. In the background, <strong>compaction</strong> merges these files, and throws away overwritten values and expired <em>tombstones</em> (the markers that a delete leaves behind).</p>
<p>Here they are side by side. The first two rows are the argument from the meeting:</p>
<table>
<tr><th></th><th>B-tree</th><th>LSM tree</th></tr>
<tr><td>Writes</td><td>Random, in place</td><td>Sequential appends — much higher ingest</td></tr>
<tr><td>Point reads</td><td>Predictable, few page reads</td><td>May check memtable + several SSTables (Bloom filters help)</td></tr>
<tr><td>Range scans</td><td>Excellent</td><td>Good after merge across levels</td></tr>
<tr><td>Hidden cost</td><td>Page splits, bloat, vacuum</td><td>Compaction CPU/IO, tombstones, stalls</td></tr>
</table>
<p>So both people were right: one measured writes, and the other measured reads.</p>
<p>The last row, the hidden cost, has a more precise name: <strong>amplification</strong>. <em>Write amplification</em> is the bytes written to disk divided by the bytes that the application wrote, and leveled compaction can reach 10-30x. <em>Read amplification</em> is the number of disk reads per query. <em>Space amplification</em> is the disk used divided by the live data, and size-tiered compaction can temporarily need ~2x. You can keep at most two of the three low.</p>
<p>In Cassandra you make this choice by name. <code>LeveledCompactionStrategy</code> favours reads and space, <code>SizeTieredCompactionStrategy</code> favours writes, and <code>TimeWindowCompactionStrategy</code> is for time-series data with a TTL.</p>
<blockquote>💡 Where you'll meet it: "why did my Cassandra read latency jump?" is usually too many SSTables per read (check with <code>nodetool tablehistograms</code>) or a scan over tombstones. In an interview, a write-heavy metrics store points to an LSM tree, and OLTP with range queries and secondary indexes points to a B-tree.</blockquote>
<p>An LSM read may have to look in many files. How does it know which of them it can skip, without opening them?</p>`,
        he: `<p>קודם נסיים את הישיבה. database צריך להחזיק את הדאטה ממוין על הדיסק, כדי למצוא שורה בלי לקרוא הכול, וצריך גם לקבל שורות חדשות כל הזמן. יש שתי דרכים עיקריות לעשות את שני הדברים.</p>
<p>ה-<strong>B+tree</strong> משאיר הכול במקום. תמצא אותו באינדקסים של Postgres, ב-MySQL InnoDB (הטבלאות וגם האינדקסים), ב-SQLite וב-bbolt של etcd. הדאטה יושב ב-pages בגודל קבוע, 8 KB ב-Postgres ו-16 KB ב-InnoDB. כל page מצביע על מאות אחרים, ולכן מיליארד שורות צריכות רק 3-4 רמות. חיפוש הוא 3-4 קריאות page, והרמות העליונות בדרך כלל כבר בזיכרון. עדכון משנה את ה-page <em>במקום</em>, והמחיר הוא כתיבות אקראיות, pages שמתפצלים כשהם מתמלאים, ו-WAL (קובץ log שנכתב קודם) כדי שקריסה לא תשאיר page כתוב למחצה.</p>
<p>ה-<strong>LSM tree</strong> לא משנה קובץ אף פעם. תמצא אותו ב-RocksDB, LevelDB, Cassandra, ScyllaDB ו-HBase, ומתחת להרבה מערכות time-series. כתיבה הולכת ל-WAL ולמבנה ממוין בזיכרון, ה-<em>memtable</em>. כשה-memtable מתמלא הוא נכתב לדיסק כקובץ ממוין שלא משתנה, <strong>SSTable</strong>. ברקע, תהליך ה-<strong>compaction</strong> ממזג את הקבצים האלה, וזורק ערכים שנדרסו ו-<em>tombstones</em> שפג תוקפם (הסימונים שמחיקה משאירה אחריה).</p>
<p>הנה השניים זה מול זה. שתי השורות הראשונות הן הוויכוח מהישיבה:</p>
<table>
<tr><th></th><th>B-tree</th><th>LSM tree</th></tr>
<tr><td>כתיבות</td><td>אקראיות, במקום</td><td>Appends רציפים — ingest הרבה יותר גבוה</td></tr>
<tr><td>קריאת נקודה</td><td>צפויה, מעט קריאות page</td><td>אולי צריך לבדוק memtable + כמה SSTables (Bloom filters עוזרים)</td></tr>
<tr><td>Range scans</td><td>מצוין</td><td>טוב, אחרי merge בין הרמות</td></tr>
<tr><td>עלות חבויה</td><td>Page splits, bloat, vacuum</td><td>CPU/IO של compaction, tombstones, stalls</td></tr>
</table>
<p>אז שניהם צדקו: אחד מדד כתיבות, והשני מדד קריאות.</p>
<p>לשורה האחרונה, העלות החבויה, יש שם מדויק יותר: <strong>amplification</strong>. <em>Write amplification</em> הוא מספר ה-bytes שנכתבו לדיסק חלקי מה שהאפליקציה כתבה, וב-leveled compaction הוא יכול להגיע ל-10-30x. <em>Read amplification</em> הוא מספר הקריאות מהדיסק לכל שאילתה. <em>Space amplification</em> הוא הדיסק שבשימוש חלקי הדאטה החי, ו-size-tiered compaction יכול לדרוש זמנית ~2x. אפשר לשמור על שניים מהשלושה נמוכים, לא יותר.</p>
<p>ב-Cassandra עושים את הבחירה הזאת בשם. <code>LeveledCompactionStrategy</code> מעדיף קריאות ומקום, <code>SizeTieredCompactionStrategy</code> מעדיף כתיבות, ו-<code>TimeWindowCompactionStrategy</code> מיועד לנתוני time-series עם TTL.</p>
<blockquote>💡 איפה תפגוש את זה: "למה ה-read latency ב-Cassandra קפץ?" זה בדרך כלל יותר מדי SSTables לכל קריאה (בודקים עם <code>nodetool tablehistograms</code>) או scan על tombstones. בראיון, store של מטריקות עם הרבה כתיבות מוביל ל-LSM tree, ו-OLTP עם שאילתות טווח ואינדקסים משניים מוביל ל-B-tree.</blockquote>
<p>קריאה ב-LSM אולי צריכה לחפש בהרבה קבצים. איך היא יודעת על אילו מהם אפשר לדלג, בלי לפתוח אותם?</p>`
      }
    },
    {
      h: { en: "Structures that guess: Bloom filter, HyperLogLog, Count-Min Sketch", he: "מבנים שמנחשים: Bloom filter, HyperLogLog, Count-Min Sketch" },
      body: {
        en: `<p>It keeps a small summary of each file in memory, and the summary is allowed to be wrong in one direction only. That's the idea behind all the structures in this section: accept a tiny error with a <em>known limit</em>, and save orders of magnitude of memory. Each one answers a single question.</p>
<p><strong>"Is X in the set?" is answered by a Bloom filter.</strong> It's an array of m bits with k hash functions. Adding a key turns on k bits, and a lookup checks them. If even one of them is off, the key was never added, so there are <strong>no false negatives</strong>. If all of them are on, the key is there "probably", since other keys may have turned on the same bits.</p>
<p>The rate of false positives is about <code>(1 - e^(-kn/m))^k</code>. As a rule of thumb, ~10 bits per key with k≈7 give ~1%, and ~14.4 bits give 0.1%. You can't delete from it, and if you must, use a counting Bloom filter or a Cuckoo filter. Every SSTable in Cassandra, HBase and RocksDB has one, so a point read skips the files that surely don't hold the key (in Cassandra you tune it with <code>bloom_filter_fp_chance</code>). It also guards caches against requests for keys that don't exist, served Chrome's old Safe Browsing list, and helps CDNs avoid storing items that are requested only once.</p>
<p><strong>"How many different items?" is answered by HyperLogLog.</strong> It hashes every item and remembers, in each register, the longest run of leading zeros it saw. A long run is rare, so seeing one hints that many different items went by. Redis uses 16384 registers × 6 bits, which is 12 KB, with ~0.81% standard error for any number of items. HLLs can be merged: <code>PFMERGE</code> turns daily ones into a weekly one. You'll meet it in unique visitors, in distinct IPs per minute, and behind <code>approx_count_distinct</code> in BigQuery, Spark and Presto.</p>
<p><strong>"How many times did X appear?" is answered by a Count-Min Sketch.</strong> It's a grid of counters with d rows and w columns. Each item increments one counter in every row, and the estimate is the minimum over the rows. Collisions can only add, so it <strong>only overestimates</strong>. With w = e/ε the error is at most εN, and with d = ln(1/δ) that holds with confidence 1 - δ. Add a min-heap of size K, and you get the <strong>heavy hitters</strong>: the top-K IPs or the hot keys. Caffeine's W-TinyLFU uses it to estimate frequency, and so do network telemetry and abuse detection.</p>
<blockquote>💡 Interview angle: unique users per day over 1B events is HLL. The top 100 IPs in a 10 Gbps stream is a Count-Min Sketch with a heap (see the coding problem <em>Top K frequent IPs</em>). Avoiding disk reads for keys that don't exist is a Bloom filter. Always say what the error bound is, and that the answer is approximate.</blockquote>
<p>These structures tell you about a set. They don't keep it in order, and they don't tell you on which machine an item lives. Two others do.</p>`,
        he: `<p>היא מחזיקה בזיכרון סיכום קטן של כל קובץ, ולסיכום מותר לטעות רק בכיוון אחד. זה הרעיון מאחורי כל המבנים בחלק הזה: מקבלים טעות זעירה עם <em>גבול ידוע</em>, וחוסכים סדרי גודל של זיכרון. כל אחד מהם עונה על שאלה אחת.</p>
<p><strong>"האם X נמצא בקבוצה?" על זה עונה Bloom filter.</strong> זה מערך של m ביטים עם k פונקציות hash. הוספת key מדליקה k ביטים, וחיפוש בודק אותם. אם אפילו אחד כבוי, ה-key מעולם לא נוסף, ולכן <strong>אין false negatives</strong>. אם כולם דלוקים, ה-key נמצא "כנראה", כי ייתכן ש-keys אחרים הדליקו את אותם ביטים.</p>
<p>שיעור ה-false positives הוא בערך <code>(1 - e^(-kn/m))^k</code>. כלל אצבע: ~10 ביטים לכל key עם k≈7 נותנים ~1%, ו-~14.4 ביטים נותנים 0.1%. אי אפשר למחוק ממנו, ואם חייבים משתמשים ב-counting Bloom או ב-Cuckoo filter. לכל SSTable ב-Cassandra, HBase ו-RocksDB יש אחד, ולכן קריאת נקודה מדלגת על קבצים שבטוח לא מחזיקים את ה-key (ב-Cassandra מכווננים אותו עם <code>bloom_filter_fp_chance</code>). הוא גם מגן על caches מבקשות ל-keys שלא קיימים, שימש את רשימת ה-Safe Browsing הישנה של Chrome, ועוזר ל-CDNs לא לשמור פריטים שמתבקשים רק פעם אחת.</p>
<p><strong>"כמה פריטים שונים?" על זה עונה HyperLogLog.</strong> הוא עושה hash לכל פריט, וזוכר בכל register את הרצף הארוך ביותר של אפסים מובילים שראה. רצף ארוך הוא נדיר, ולכן אם ראינו אחד כנראה עברו הרבה פריטים שונים. Redis משתמש ב-16384 registers × 6 ביטים, כלומר 12 KB, עם שגיאת תקן של ~0.81% לכל כמות של פריטים. אפשר למזג HLLs: הפקודה <code>PFMERGE</code> הופכת יומיים לשבועי. תפגוש אותו בספירת מבקרים ייחודיים, בספירת IPs שונים לדקה, ומאחורי <code>approx_count_distinct</code> ב-BigQuery, Spark ו-Presto.</p>
<p><strong>"כמה פעמים X הופיע?" על זה עונה Count-Min Sketch.</strong> זאת טבלה של מונים עם d שורות ו-w עמודות. כל פריט מגדיל מונה אחד בכל שורה, וההערכה היא המינימום בין השורות. התנגשויות יכולות רק להוסיף, ולכן הוא <strong>טועה רק כלפי מעלה</strong>. עם w = e/ε הטעות היא לכל היותר εN, ועם d = ln(1/δ) זה מתקיים בביטחון של 1 - δ. מוסיפים min-heap בגודל K, ומקבלים את ה-<strong>heavy hitters</strong>: ה-IPs המובילים או ה-hot keys. W-TinyLFU ב-Caffeine משתמש בו כדי להעריך תדירות, וגם network telemetry וזיהוי abuse.</p>
<blockquote>💡 זווית לראיון: משתמשים ייחודיים ליום מתוך 1B events זה HLL. ה-100 IPs המובילים בזרם של 10 Gbps זה Count-Min Sketch עם heap (ראה את בעיית הקוד <em>Top K frequent IPs</em>). להימנע מקריאות דיסק ל-keys שלא קיימים זה Bloom filter. תמיד אמור מה גבול הטעות, ושהתשובה מקורבת.</blockquote>
<p>המבנים האלה מספרים לך על קבוצה. הם לא שומרים אותה מסודרת, ולא אומרים על איזו מכונה כל פריט נמצא. שניים אחרים כן.</p>`
      }
    },
    {
      h: { en: "Skip lists and hash rings: keeping order, choosing a place", he: "Skip lists ו-hash rings: לשמור סדר ולבחור מקום" },
      body: {
        en: `<p>Order first. A leaderboard needs to stay sorted while scores change all the time. In a sorted array every insert moves the elements after it, and in a linked list every search walks from the start.</p>
<p>A <strong>skip list</strong> is a sorted linked list with express lanes. Each node is promoted to the lane above with probability p (in Redis 1/4, with up to 32 levels), so a search takes the fast lane as far as it can and then moves down. Search, insert and delete are O(log n) <em>on average</em>.</p>
<p>Redis sorted sets combine a skip list with a hash table, so <code>ZSCORE</code> is O(1) and <code>ZRANGE</code> is O(log n + m), where m is the number of results. The memtables of LevelDB and RocksDB are skip lists too. Why not a balanced tree? The code is simpler to write and to reason about, queries by rank and by range are easy, and there are variants that work well with many threads.</p>
<p>Now place. You have several cache servers, and need to know which one holds a key. The obvious answer is <code>hash(key) mod N</code>, and it works until N changes: add one server and nearly all the keys move.</p>
<p>A <strong>hash ring</strong> (consistent hashing) puts nodes and keys on the same circle, and a key belongs to the first node clockwise from it. Adding or removing a node now moves only ~1/N of the keys, those next to it on the circle. With few nodes the arcs come out uneven, so each physical machine gets many points, called <strong>virtual nodes</strong>. That also lets a bigger machine take a bigger share.</p>
<p>The idea comes with the Dynamo paper, and you'll find it in Cassandra (<code>num_tokens</code>), in Riak, in memcached clients (ketama), and in Envoy's <code>RING_HASH</code> and <code>MAGLEV</code> load balancing, where requests of the same user should keep reaching the same server.</p>
<blockquote>⚠️ Contrast: Redis Cluster does <em>not</em> use a ring. It has 16384 fixed hash slots assigned to nodes, so rebalancing is explicit (you move slots) and the routing table is tiny. In an interview, implement a ring with a sorted array of token hashes and binary search (the coding problem <em>Consistent hashing</em>), and then talk about vnodes, replication to the next R distinct nodes, and why none of this helps with one hot key.</blockquote>
<p>The ring says which replicas hold a key. Over time the replicas can drift apart, and somebody has to find where.</p>`,
        he: `<p>קודם הסדר. leaderboard צריך להישאר ממוין בזמן שהניקוד משתנה כל הזמן. במערך ממוין כל הכנסה מזיזה את האיברים שאחריה, וברשימה מקושרת כל חיפוש הולך מההתחלה.</p>
<p><strong>Skip list</strong> היא רשימה מקושרת ממוינת עם נתיבים מהירים. כל node מקודם לנתיב שמעליו בהסתברות p (ב-Redis זה 1/4, עם עד 32 רמות), ולכן חיפוש נוסע בנתיב המהיר כמה שאפשר ואז יורד. חיפוש, הכנסה ומחיקה הם O(log n) <em>בממוצע</em>.</p>
<p>ה-sorted sets של Redis משלבים skip list עם hash table, ולכן <code>ZSCORE</code> הוא O(1) ו-<code>ZRANGE</code> הוא O(log n + m), כש-m הוא מספר התוצאות. גם ה-memtables של LevelDB ושל RocksDB הם skip lists. למה לא עץ מאוזן? הקוד פשוט יותר לכתיבה ולהבנה, שאילתות לפי דירוג ולפי טווח קלות, ויש וריאנטים שעובדים טוב עם הרבה threads.</p>
<p>ועכשיו המקום. יש לך כמה שרתי cache, וצריך לדעת מי מהם מחזיק key מסוים. התשובה המתבקשת היא <code>hash(key) mod N</code>, והיא עובדת עד ש-N משתנה: מוסיפים שרת אחד וכמעט כל ה-keys זזים.</p>
<p><strong>Hash ring</strong> (או consistent hashing) שם את ה-nodes ואת ה-keys על אותו מעגל, ו-key שייך ל-node הראשון בכיוון השעון ממנו. עכשיו הוספה או הסרה של node מזיזה רק ~1/N מה-keys, אלה שלידו על המעגל. עם מעט nodes הקשתות יוצאות לא אחידות, ולכן כל מכונה פיזית מקבלת הרבה נקודות, שנקראות <strong>virtual nodes</strong>. זה גם מאפשר למכונה גדולה לקחת חלק גדול יותר.</p>
<p>הרעיון מופיע במאמר של Dynamo, ותמצא אותו ב-Cassandra (<code>num_tokens</code>), ב-Riak, ב-clients של memcached (ketama), וגם ב-load balancing של Envoy עם <code>RING_HASH</code> ו-<code>MAGLEV</code>, כשרוצים שבקשות של אותו משתמש ימשיכו להגיע לאותו שרת.</p>
<blockquote>⚠️ לשם השוואה: Redis Cluster <em>לא</em> משתמש ב-ring. יש לו 16384 hash slots קבועים שמוקצים ל-nodes, ולכן rebalancing הוא מפורש (מזיזים slots) וטבלת הניתוב זעירה. בראיון, ממש ring עם מערך ממוין של token hashes וחיפוש בינארי (בעיית הקוד <em>Consistent hashing</em>), ואז דבר על vnodes, על replication ל-R ה-nodes השונים הבאים, ועל למה כל זה לא עוזר מול hot key אחד.</blockquote>
<p>ה-ring אומר אילו replicas מחזיקות key. עם הזמן ה-replicas יכולות להתרחק זו מזו, ומישהו צריך למצוא איפה.</p>`
      }
    },
    {
      h: { en: "Three more trees: Merkle, trie and heap", he: "עוד שלושה עצים: Merkle, trie ו-heap" },
      body: {
        en: `<p>These three trees look alike on a whiteboard and solve completely different problems: comparing, matching, and choosing the next one.</p>
<p>A <strong>Merkle tree</strong> is a tree of hashes. The leaves are hashes of blocks of data, and every parent is the hash of its children. Two replicas compare only their roots. If the roots are equal, all the data is equal. If they aren't, you go down only into the children that differ, and reach the bad range in O(log n) comparisons, without sending the data itself.</p>
<p>That's how <code>nodetool repair</code> works in Cassandra, with a tree per token range, and it's part of the design of Dynamo-style stores. Git is built the same way: commits point to trees, and trees to blobs, which is why one commit hash pins the whole snapshot. You'll also meet it in Certificate Transparency logs, in ZFS checksums and in blockchains.</p>
<p>A <strong>trie</strong> (or radix tree) stores keys by their path, so keys with the same beginning share it. Its most important use in infrastructure is the <strong>longest-prefix match</strong>. Given 10.1.2.3 and the routes 10.0.0.0/8, 10.1.0.0/16 and 10.1.2.0/24, all three match, and the most specific one wins. Linux keeps its IPv4 routes in an LC-trie, and hardware routers use tries or TCAM memory. Radix trees also index the Linux page cache (XArray) and Redis streams (<code>rax</code>). If you're asked to implement an IP allow-list, a binary trie over the address bits gives a lookup of at most 32 steps for IPv4.</p>
<p>A <strong>heap</strong> answers one question, "what's next?": it shows the minimum or maximum in O(1), and adds or removes in O(log n). Timers live in one (Go's runtime keeps a 4-ary heap, and the delaying work queue of Kubernetes client-go orders items by the time they're ready). So do job queues with priorities, Dijkstra's algorithm in OSPF routing, merging K sorted log files, and finding the top K with a min-heap of size K. The Linux scheduler is an exception: it uses a red-black tree, because it also has to remove arbitrary tasks.</p>
<p>Two of the three are on your machine right now. Run these and look for the structure behind the output:</p>
<pre>ip route get 10.1.2.3                   # kernel longest-prefix match in action
git cat-file -p HEAD^{tree} | head -5    # a Merkle tree node: entries with child hashes</pre>
<p>The first command prints the one route that won the longest-prefix match. The second prints a node of a Merkle tree: each line is an entry with the hash of its child, and if one file changes, its hash changes and so does every hash above it.</p>
<p>One structure is left. It's the simplest of all, and it has already appeared here several times.</p>`,
        he: `<p>שלושת העצים האלה נראים דומים על הלוח ופותרים בעיות שונות לגמרי: להשוות, להתאים, ולבחור את הבא בתור.</p>
<p><strong>Merkle tree</strong> הוא עץ של hashes. העלים הם hashes של בלוקים של דאטה, וכל הורה הוא ה-hash של הילדים שלו. שתי replicas משוות רק את השורשים. אם השורשים שווים, כל הדאטה שווה. אם לא, יורדים רק לילדים ששונים, ומגיעים לטווח הבעייתי ב-O(log n) השוואות, בלי לשלוח את הדאטה עצמו.</p>
<p>כך עובד <code>nodetool repair</code> ב-Cassandra, עם עץ לכל טווח של tokens, וזה חלק מהתכנון של stores בסגנון Dynamo. גם git בנוי ככה: commits מצביעים על trees, וה-trees על blobs, ולכן hash של commit אחד מקבע את כל ה-snapshot. תפגוש אותו גם ב-logs של Certificate Transparency, ב-checksums של ZFS וב-blockchains.</p>
<p><strong>Trie</strong> (או radix tree) שומר keys לפי המסלול שלהם, ולכן keys עם אותה התחלה חולקים אותה. השימוש החשוב ביותר שלו בתשתיות הוא <strong>longest-prefix match</strong>. נתונה הכתובת 10.1.2.3, ובטבלה יש את הנתיבים <code>10.0.0.0/8</code>, <code>10.1.0.0/16</code> וגם <code>10.1.2.0/24</code>. שלושתם מתאימים, והספציפי ביותר מנצח. Linux מחזיק את נתיבי ה-IPv4 שלו ב-LC-trie, ו-routers בחומרה משתמשים ב-tries או בזיכרון TCAM. עצי radix גם מאנדקסים את ה-page cache של Linux (XArray) ואת ה-streams של Redis (<code>rax</code>). אם יבקשו ממך לממש IP allow-list, תשובה טובה היא trie בינארי על הביטים של הכתובת, עם חיפוש של 32 צעדים לכל היותר ב-IPv4.</p>
<p><strong>Heap</strong> עונה על שאלה אחת, "מה הבא בתור?": הוא מראה את המינימום או המקסימום ב-O(1), ומוסיף או מוציא ב-O(log n). טיימרים חיים בתוכו (ה-runtime של Go מחזיק 4-ary heap, וה-delaying work queue של Kubernetes client-go מסדר פריטים לפי הזמן שבו הם מוכנים). כך גם תורי jobs עם עדיפויות, אלגוריתם Dijkstra בניתוב של OSPF, מיזוג של K קבצי log ממוינים, ומציאת ה-top K עם min-heap בגודל K. ה-scheduler של Linux הוא יוצא דופן: הוא משתמש ב-red-black tree, כי הוא צריך גם להוציא tasks שרירותיים.</p>
<p>שניים מהשלושה נמצאים על המכונה שלך עכשיו. הרץ את אלה וחפש את המבנה שמאחורי הפלט:</p>
<pre>ip route get 10.1.2.3                   # kernel longest-prefix match in action
git cat-file -p HEAD^{tree} | head -5    # a Merkle tree node: entries with child hashes</pre>
<p>הפקודה הראשונה מדפיסה את הנתיב האחד שניצח ב-longest-prefix match. השנייה מדפיסה node של Merkle tree: כל שורה היא רשומה עם ה-hash של הילד שלה, ואם קובץ אחד משתנה, ה-hash שלו משתנה וכך גם כל ה-hashes שמעליו.</p>
<p>נשאר מבנה אחד. הוא הפשוט מכולם, והוא כבר הופיע כאן כמה פעמים.</p>`
      }
    },
    {
      h: { en: "The append-only log: the structure under everything", he: "ה-log מסוג append-only: המבנה שמתחת להכול" },
      body: {
        en: `<p>The simplest way to write something down is to add it at the end. It's also the fastest thing a disk can do, and even an SSD prefers it. An ordered log has one more advantage: it's the easiest thing to copy to another machine, because the replica only needs to replay it from where it stopped. So almost every system has a log inside.</p>
<p>In the table, look at the last column. It's what each system adds because a log is bad at reading:</p>
<table>
<tr><th>System</th><th>Log</th><th>Structure beside it</th></tr>
<tr><td>Postgres / MySQL</td><td>WAL / redo log — write here first, fsync, then change pages lazily</td><td>B-tree pages; replicas replay the WAL/binlog</td></tr>
<tr><td>Kafka</td><td>The log <em>is</em> the product: per-partition segment files (default 1 GB), retention by time/size or compaction by key</td><td>Sparse offset index + time index per segment → binary search to an offset</td></tr>
<tr><td>etcd</td><td>Raft log in the WAL, replicated to a quorum before commit</td><td>bbolt (a B+tree) holds the applied state; snapshots + <code>etcdctl defrag</code> keep it small</td></tr>
<tr><td>Redis</td><td>AOF</td><td>In-memory structures; AOF rewrite = compaction</td></tr>
<tr><td>LSM stores</td><td>WAL for the memtable</td><td>SSTables + compaction</td></tr>
</table>
<p>The same three parts repeat: <strong>log + materialised view + compaction</strong>. The log gives durability, order and replication. The view, which may be a B-tree, a memtable or state in memory, gives fast reads. Compaction stops the log from growing forever. Event sourcing, CDC and Kafka Streams are the same idea one floor up, in the application.</p>
<blockquote>💡 Interview angle: "design a durable key-value store". Start with an append-only log and a hash index in memory (that's Bitcask). Add segments and compaction. Then make the segments sorted, with a sparse index, and you have an LSM tree. Then add Bloom filters. Walking this path shows that you understand why real engines look the way they do.</blockquote>
<p>Now go back to the meeting. Postgres and Cassandra both start with a log. Postgres then updates a tree in place, and Cassandra keeps sorted files and merges them later. For a store that mostly takes in metrics, the LSM side has the advantage. If the team mostly runs range queries and small updates, stay with the tree.</p>
<p>When you meet a new system, ask three questions: where is its log, what does it read from, and who cleans up? To go deeper into the tree side, read <a href="#/lesson/db-indexes">database indexes</a>. To see skip lists and HyperLogLog from the user's side, read <a href="#/lesson/redis-deep">Redis in depth</a>.</p>`,
        he: `<p>הדרך הפשוטה ביותר לרשום משהו היא להוסיף אותו בסוף. זה גם הדבר המהיר ביותר שדיסק יודע לעשות, ואפילו SSD מעדיף את זה. ל-log מסודר יש עוד יתרון: הכי קל להעתיק אותו למכונה אחרת, כי ה-replica רק צריכה להריץ אותו מהמקום שבו עצרה. לכן כמעט בכל מערכת יש log בפנים.</p>
<p>בטבלה, הסתכל על העמודה האחרונה. זה מה שכל מערכת מוסיפה, כי log לא טוב בקריאה:</p>
<table>
<tr><th>מערכת</th><th>Log</th><th>המבנה שלידו</th></tr>
<tr><td>Postgres / MySQL</td><td>WAL / redo log — כותבים לשם קודם, fsync, ורק אחר כך משנים pages בעצלות</td><td>Pages של B-tree; replicas מריצים מחדש את ה-WAL/binlog</td></tr>
<tr><td>Kafka</td><td>ה-log <em>הוא</em> המוצר: קבצי segment לכל partition (ברירת מחדל 1 GB), retention לפי זמן/גודל או compaction לפי key</td><td>Offset index דליל + time index לכל segment ← חיפוש בינארי ל-offset</td></tr>
<tr><td>etcd</td><td>Raft log ב-WAL, משוכפל ל-quorum לפני commit</td><td>bbolt (B+tree) מחזיק את ה-state שהוחל; snapshots + <code>etcdctl defrag</code> שומרים אותו קטן</td></tr>
<tr><td>Redis</td><td>AOF</td><td>מבנים בזיכרון; AOF rewrite = compaction</td></tr>
<tr><td>LSM stores</td><td>WAL ל-memtable</td><td>SSTables + compaction</td></tr>
</table>
<p>אותם שלושה חלקים חוזרים: <strong>log + materialized view + compaction</strong>. ה-log נותן עמידות, סדר ו-replication. ה-view, שיכול להיות B-tree, memtable או state בזיכרון, נותן קריאות מהירות. ה-compaction לא נותן ל-log לגדול לנצח. גם event sourcing, גם CDC וגם Kafka Streams הם אותו רעיון קומה אחת למעלה, באפליקציה.</p>
<blockquote>💡 זווית לראיון: "תכנן key-value store עמיד". התחל מ-log מסוג append-only ומ-hash index בזיכרון (זה Bitcask). הוסף segments ו-compaction. אחר כך הפוך את ה-segments לממוינים, עם אינדקס דליל, וקיבלת LSM tree. בסוף הוסף Bloom filters. מי שהולך במסלול הזה מראה שהוא מבין למה מנועים אמיתיים נראים כמו שהם נראים.</blockquote>
<p>ועכשיו בחזרה לישיבה. גם Postgres וגם Cassandra מתחילים מ-log. אחר כך Postgres מעדכן עץ במקום, ו-Cassandra שומר קבצים ממוינים וממזג אותם מאוחר יותר. ל-store שבעיקר קולט מטריקות, היתרון הוא בצד של ה-LSM. אם הצוות בעיקר מריץ שאילתות טווח ועדכונים קטנים, הישאר עם העץ.</p>
<p>כשתפגוש מערכת חדשה, שאל שלוש שאלות: איפה ה-log שלה, ממה היא קוראת, ומי מנקה? כדי להעמיק בצד של העץ קרא את השיעור <a href="#/lesson/db-indexes">אינדקסים ב-databases</a>. כדי לראות skip lists וגם HyperLogLog מהצד של המשתמש, קרא את <a href="#/lesson/redis-deep">Redis לעומק</a>.</p>`
      }
    }
  ],
  diagram: ` B+tree (Postgres/InnoDB)                LSM tree (RocksDB/Cassandra)
        [root]                           write ─► WAL (append) + memtable (skip list)
       /  |   \\                                         │ flush when full
   [..] [..] [..]   3-4 levels                  L0: [sst][sst][sst]   each SST has a Bloom filter
   / | \\        for 1B rows                     L1: [sst][sst][sst][sst]      ▲
 leaf pages ↔ leaf pages (range scan)            L2: [sst]...[sst]  ◄── compaction merges down
 update = rewrite page in place                  read = memtable → L0 → L1 … (skip via Bloom)

 Hash ring (Cassandra/Dynamo)      Merkle tree (repair / git)      Trie (route lookup)
     A(vnodes)                        root=H(h12,h34)               10/8 ─► 10.1/16 ─► 10.1.2/24
  D       B   key→next clockwise      /           \\                 longest match wins
     C                             h12=H(1,2)   h34=H(3,4)`,
  handsOn: [
    { cmd: "redis-cli PFADD visitors u1 u2 u3 u2 u1 && redis-cli PFCOUNT visitors && redis-cli MEMORY USAGE visitors", what: { en: "HyperLogLog: count distinct (3) in a structure that never grows past ~12 KB, however many items you add.", he: "HyperLogLog: סופרים ערכים שונים (3) במבנה שלא גדל מעבר ל-~12 KB, לא משנה כמה פריטים מוסיפים." } },
    { cmd: "redis-cli ZADD z 1 a 2 b 3 c && redis-cli OBJECT ENCODING z && redis-cli CONFIG SET zset-max-listpack-entries 0 && redis-cli ZADD z2 1 a && redis-cli OBJECT ENCODING z2", what: { en: "See a small sorted set stored as a compact listpack, then force the skiplist encoding by lowering the threshold.", he: "רואים sorted set קטן שנשמר כ-listpack קומפקטי, ואז מכריחים encoding של skiplist על ידי הורדת הסף." } },
    { cmd: "psql -c \"CREATE EXTENSION IF NOT EXISTS pageinspect\" -c \"SELECT * FROM bt_metap('users_pkey')\"", what: { en: "Inspect a Postgres B-tree index: the 'level' column is the tree height above the leaves (typically 1-3 even for big tables).", he: "בודקים index של B-tree ב-Postgres: עמודת ה-'level' היא גובה העץ מעל העלים (בדרך כלל 1-3 גם בטבלאות גדולות)." } },
    { cmd: "nodetool tablehistograms my_keyspace my_table", what: { en: "Cassandra: the 'SSTables' column shows how many SSTables a read touches — read amplification of the LSM tree, before Bloom filters skip the rest.", he: "Cassandra: עמודת ה-'SSTables' מראה כמה SSTables קריאה נוגעת בהם — ה-read amplification של ה-LSM tree, אחרי שה-Bloom filters מדלגים על השאר." } },
    { cmd: "ip route get 10.1.2.3 ; git cat-file -p HEAD^{tree} | head -5", what: { en: "Two structures you use daily: the kernel's longest-prefix match (trie) and a git tree object (a Merkle tree node).", he: "שני מבנים שאתה משתמש בהם כל יום: longest-prefix match של ה-kernel (trie) ו-tree object של git (צומת ב-Merkle tree)." } }
  ],
  mnemonic: {
    en: "\"Logs write, trees read, sketches guess\": append-only logs make writes durable and fast, trees (B-tree, LSM, trie, skip list) make reads fast, and probabilistic sketches (Bloom, HLL, Count-Min) answer in kilobytes by guessing within a known error.",
    he: "\"Logs כותבים, עצים קוראים, sketches מנחשים\": append-only logs הופכים כתיבות לעמידות ומהירות, עצים (B-tree, LSM, trie, skip list) הופכים קריאות למהירות, ו-sketches הסתברותיים (Bloom, HLL, Count-Min) עונים בקילובייטים בניחוש עם שגיאה ידועה."
  },
  pitfalls: [
    { en: "Picking an LSM store for a read-heavy, update-in-place workload and then fighting compaction stalls and tombstones — or a B-tree for 500k writes/s ingest and fighting page splits and WAL volume.", he: "לבחור LSM store ל-workload של הרבה קריאות ועדכונים במקום ואז להילחם ב-compaction stalls וב-tombstones — או B-tree ל-ingest של 500k כתיבות בשנייה ולהילחם ב-page splits ובנפח ה-WAL." },
    { en: "Treating a Bloom filter 'yes' as definite, or trying to delete from a plain Bloom filter (clearing bits creates false negatives).", he: "להתייחס ל'כן' של Bloom filter כוודאי, או לנסות למחוק מ-Bloom filter רגיל (איפוס ביטים יוצר false negatives)." },
    { en: "Using hash(key) mod N for sharding and then adding one node — almost every key moves, every cache misses at once. Use a ring with vnodes or fixed slots.", he: "להשתמש ב-hash(key) mod N ל-sharding ואז להוסיף node אחד — כמעט כל key זז, וכל ה-cache מחטיא בבת אחת. ring עם vnodes או slots קבועים." },
    { en: "Mass deletes in Cassandra without understanding tombstones: they live until gc_grace_seconds (10 days by default) and reads scanning thousands of them time out.", he: "מחיקות המוניות ב-Cassandra בלי להבין tombstones: הם חיים עד gc_grace_seconds (10 ימים כברירת מחדל) וקריאות שסורקות אלפים מהם נופלות על timeout." }
  ],
  interview: [
    {
      q: { en: "Explain why an LSM-based store can ingest far more writes than a B-tree store, and what you pay for it.", he: "תסביר למה store מבוסס LSM יכול לקלוט הרבה יותר כתיבות מ-store מבוסס B-tree, ומה משלמים על זה." },
      a: { en: "An LSM turns random writes into sequential ones: append to the WAL, insert into an in-memory memtable, flush full memtables as sorted immutable SSTables. No in-place page updates, no page splits, and writes batch naturally. The bill comes later: compaction rewrites data repeatedly (write amplification, 10x+ with leveled compaction) and competes with foreground IO; a point read may have to check the memtable and several SSTables (read amplification), mitigated by per-SSTable Bloom filters and block caches; deletes are tombstones that cost reads until compacted; and size-tiered compaction can temporarily need lots of free disk (space amplification). Choosing the compaction strategy is choosing which amplification you can afford.", he: "LSM הופך כתיבות אקראיות לרציפות: append ל-WAL, הכנסה ל-memtable בזיכרון, ו-flush של memtables מלאים כ-SSTables ממוינים ובלתי ניתנים לשינוי. אין עדכוני page במקום, אין page splits, והכתיבות מתאגדות באופן טבעי. החשבון מגיע אחר כך: compaction כותב את הדאטה שוב ושוב (write amplification, 10x ומעלה ב-leveled compaction) ומתחרה ב-IO של התעבורה; קריאת נקודה עלולה לבדוק את ה-memtable וכמה SSTables (read amplification), מה שמתמתן עם Bloom filters לכל SSTable ו-block caches; מחיקות הן tombstones שעולים בקריאות עד ה-compaction; ו-size-tiered compaction יכול לדרוש זמנית הרבה דיסק פנוי (space amplification). לבחור compaction strategy זה לבחור איזו הגברה אתה יכול להרשות לעצמך." }
    },
    {
      q: { en: "Two replicas of a 2 TB dataset may have drifted. How do you find and fix the differences without copying 2 TB over the network?", he: "שתי replicas של dataset בגודל 2 TB אולי התפצלו. איך מוצאים ומתקנים את ההבדלים בלי להעתיק 2 TB ברשת?" },
      a: { en: "Merkle trees. Each replica partitions the key range (e.g. by token range) and builds a hash tree: leaves are hashes of small key ranges, inner nodes hash their children. Exchange root hashes; if equal you're done. Otherwise recurse only into child hashes that differ, so you exchange O(differences × log n) hashes and then stream only the mismatched ranges. That's exactly Cassandra's anti-entropy repair and Dynamo's design. Trade-offs: building the tree means reading all data (CPU/IO heavy, so it's scheduled and throttled), leaf granularity trades tree size against how much data you re-stream per mismatch, and writes during the build cause some false mismatches — incremental repair narrows this by only checking unrepaired data.", he: "Merkle trees. כל replica מחלקת את טווח ה-keys (למשל לפי token range) ובונה עץ hashes: העלים הם hash של טווחי keys קטנים, צמתים פנימיים הם hash של הילדים. מחליפים root hashes; אם שווים — סיימנו. אחרת יורדים רק לילדים שה-hash שלהם שונה, אז מחליפים O(הבדלים × log n) hashes ואז משדרים רק את הטווחים שלא תואמים. זה בדיוק ה-anti-entropy repair של Cassandra והתכנון של Dynamo. Trade-offs: בניית העץ דורשת לקרוא את כל הדאטה (כבד ב-CPU/IO, אז מתזמנים ומגבילים), הגרנולריות של העלים היא trade-off בין גודל העץ לכמה דאטה משדרים מחדש לכל אי-התאמה, וכתיבות בזמן הבנייה יוצרות אי-התאמות מדומות — incremental repair מצמצם את זה כי הוא בודק רק דאטה שעוד לא תוקן." }
    }
  ],
  quiz: [
    {
      q: { en: "Which property is guaranteed by a Bloom filter?", he: "איזו תכונה מובטחת ב-Bloom filter?" },
      options: [
        { en: "No false positives", he: "אין false positives" },
        { en: "No false negatives — 'not present' is always correct", he: "אין false negatives — 'לא קיים' תמיד נכון" },
        { en: "Exact counts of each element", he: "ספירה מדויקת של כל אלמנט" },
        { en: "Elements can be deleted safely", he: "אפשר למחוק אלמנטים בבטחה" }
      ],
      answer: 1,
      explain: { en: "If any of the k bits is 0, the item was never inserted. All bits set only means 'probably' — other items' bits may overlap. That's why LSM stores can safely skip SSTables whose filter says no.", he: "אם אחד מ-k הביטים הוא 0, הפריט אף פעם לא הוכנס. כל הביטים דלוקים אומר רק 'כנראה' — ביטים של פריטים אחרים יכולים לחפוף. בגלל זה LSM stores יכולים לדלג בבטחה על SSTables שה-filter שלהם אומר לא." }
    },
    {
      q: { en: "Which data structure backs a Redis sorted set (beyond small sizes)?", he: "איזה מבנה נתונים עומד מאחורי sorted set ב-Redis (מעבר לגדלים קטנים)?" },
      options: [
        { en: "A B+tree", he: "B+tree" },
        { en: "A skip list plus a hash table", he: "Skip list ועוד hash table" },
        { en: "A binary heap", he: "Binary heap" },
        { en: "A Merkle tree", he: "Merkle tree" }
      ],
      answer: 1,
      explain: { en: "The skip list keeps members ordered by score for O(log n) inserts and range queries; the hash table maps member → score for O(1) ZSCORE. Small sets use a listpack.", he: "ה-skip list שומר את החברים ממוינים לפי score להכנסות ושאילתות טווח ב-O(log n); ה-hash table ממפה member ← score בשביל ZSCORE ב-O(1). קבוצות קטנות משתמשות ב-listpack." }
    },
    {
      q: { en: "You add a 5th node to a cache cluster sharded with hash(key) mod N. Roughly what fraction of keys move?", he: "מוסיפים node חמישי ל-cache cluster שמחולק עם hash(key) mod N. בערך איזה חלק מה-keys זז?" },
      options: [
        { en: "About 1/5", he: "בערך 1/5" },
        { en: "About 4/5 — almost everything", he: "בערך 4/5 — כמעט הכול" },
        { en: "None", he: "אף אחד" },
        { en: "Exactly 1/4", he: "בדיוק 1/4" }
      ],
      answer: 1,
      explain: { en: "A key stays only if hash mod 4 == hash mod 5, which holds for ~1/5 of keys, so ~80% move. With consistent hashing only ~1/5 move (to the new node).", he: "key נשאר רק אם hash mod 4 == hash mod 5, מה שנכון לבערך 1/5 מה-keys, אז ~80% זזים. עם consistent hashing רק ~1/5 זזים (ל-node החדש)." }
    },
    {
      q: { en: "What is the main job of compaction in an LSM tree?", he: "מה התפקיד העיקרי של compaction ב-LSM tree?" },
      options: [
        { en: "Encrypting SSTables at rest", he: "להצפין SSTables at rest" },
        { en: "Merging SSTables to drop overwritten values and tombstones and bound read amplification", he: "למזג SSTables כדי לזרוק ערכים שנדרסו ו-tombstones ולהגביל את ה-read amplification" },
        { en: "Replicating data to other nodes", he: "לשכפל דאטה ל-nodes אחרים" },
        { en: "Building the WAL", he: "לבנות את ה-WAL" }
      ],
      answer: 1,
      explain: { en: "Without compaction, every flush adds another file to check on reads and dead data accumulates forever. Compaction trades write amplification for bounded read and space amplification.", he: "בלי compaction, כל flush מוסיף עוד קובץ לבדוק בקריאות ודאטה מת מצטבר לנצח. Compaction מחליף write amplification ב-read ו-space amplification חסומים." }
    }
  ],
  related: ["db-indexes", "db-sharding", "arch-caching", "redis-deep", "caching-deep", "db-replication"]
});

// ---------------------------------------------------------------------------
// Glossary
// ---------------------------------------------------------------------------
[
  ["Valkey", "data", "Linux Foundation fork of Redis 7.2.4 (2024), created after Redis moved to a source-available license; protocol-compatible with Redis.", "ה-fork של Redis 7.2.4 תחת ה-Linux Foundation (2024), שנוצר אחרי ש-Redis עבר לרישיון source-available; תואם ל-Redis בפרוטוקול.", "redis-deep"],
  ["Redis hash slot", "data", "One of 16384 buckets in Redis Cluster; slot = CRC16(key) mod 16384, and each primary owns a range of slots.", "אחד מ-16384 דליים ב-Redis Cluster; slot = CRC16(key) mod 16384, וכל primary מחזיק טווח של slots.", "redis-deep"],
  ["Hash tag (Redis)", "data", "The {…} part of a key; only it is hashed, forcing related keys into the same Cluster slot so multi-key commands work.", "החלק שבתוך {…} ב-key; רק הוא עובר hash, וכך keys קשורים נוחתים באותו slot ב-Cluster ופקודות multi-key עובדות.", "redis-deep"],
  ["Eviction policy", "architecture", "The rule a full cache uses to choose what to drop (LRU, LFU, FIFO, TTL-based) — in Redis, maxmemory-policy.", "הכלל שלפיו cache מלא בוחר מה לזרוק (LRU, LFU, FIFO, לפי TTL) — ב-Redis זה maxmemory-policy.", "caching-deep"],
  ["Hot key", "data", "A single key receiving a disproportionate share of traffic, saturating the one shard (and thread) that owns it.", "key בודד שמקבל חלק לא פרופורציונלי מהתעבורה ורווי את ה-shard (וה-thread) היחיד שמחזיק אותו.", "redis-deep"],
  ["Redlock", "data", "Redis's multi-master locking algorithm (majority of N independent nodes); criticised for relying on timing assumptions — use fencing tokens for correctness.", "אלגוריתם ה-locking של Redis על כמה masters (רוב מתוך N nodes בלתי תלויים); ספג ביקורת על הסתמכות על הנחות תזמון — לנכונות משתמשים ב-fencing tokens.", "redis-deep"],
  ["W-TinyLFU", "architecture", "Cache policy (Caffeine, Ristretto) combining a small LRU window, a segmented LRU main area and a frequency-based admission filter.", "Policy של cache (Caffeine, Ristretto) שמשלב window קטן של LRU, אזור ראשי של segmented LRU ו-admission filter מבוסס תדירות.", "caching-deep"],
  ["Stale-while-revalidate", "architecture", "Serve a slightly expired cached value immediately while refreshing it in the background; an HTTP Cache-Control directive and an app-level pattern.", "להגיש מיד ערך שפג תוקפו מעט ולרענן אותו ברקע; directive של Cache-Control ב-HTTP וגם תבנית ברמת האפליקציה.", "caching-deep"],
  ["Negative caching", "architecture", "Caching 'not found' results briefly so repeated lookups for missing keys don't hit the database (prevents cache penetration).", "לשמור ב-cache תוצאות 'לא נמצא' לזמן קצר כדי שחיפושים חוזרים של keys שלא קיימים לא יגיעו ל-DB (מונע cache penetration).", "caching-deep"],
  ["LSM tree", "data", "Log-structured merge tree: writes go to a memtable and immutable sorted SSTables merged by compaction (RocksDB, Cassandra).", "Log-structured merge tree: כתיבות הולכות ל-memtable ול-SSTables ממוינים ובלתי ניתנים לשינוי שממוזגים ב-compaction (RocksDB, Cassandra).", "infra-data-structures"],
  ["Bloom filter", "data", "Bit-array set membership test with no false negatives and a tunable false-positive rate (~1% at 10 bits per key).", "בדיקת שייכות לקבוצה על מערך ביטים, בלי false negatives ועם שיעור false positives שניתן לכוונן (~1% ב-10 ביטים ל-key).", "infra-data-structures"],
  ["HyperLogLog", "data", "Probabilistic count-distinct sketch; Redis's version uses 12 KB for ~0.81% standard error at any cardinality.", "Sketch הסתברותי לספירת ערכים שונים; הגרסה של Redis משתמשת ב-12 KB לשגיאת תקן של ~0.81% בכל cardinality.", "infra-data-structures"],
  ["Count-Min Sketch", "data", "Grid of counters that estimates item frequencies in fixed memory, only ever overestimating; used for heavy hitters and TinyLFU.", "טבלת counters שמעריכה תדירויות של פריטים בזיכרון קבוע, ותמיד רק מעריכה ביתר; משמשת ל-heavy hitters ול-TinyLFU.", "infra-data-structures"],
  ["Merkle tree", "data", "Tree of hashes where each parent hashes its children; lets replicas find differences in O(log n) (Cassandra repair, git).", "עץ של hashes שבו כל הורה הוא hash של הילדים; מאפשר ל-replicas למצוא הבדלים ב-O(log n) (repair ב-Cassandra, git).", "infra-data-structures"],
].forEach(([term, track, en, he, lesson]) => INFRA.glossary.push({ term, track, def: { en, he }, lesson }));
