// Everyday Infra Math, part 4: caching math, sizing worker pools with Erlang C
window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================== CACHING MATH ============================== */
INFRA.lessons.push({
  id: "math-caching-math",
  track: "math",
  order: 10,
  icon: "🧊",
  level: 2,
  minutes: 14,
  title: {
    en: "Caching math: hit ratio, origin load and working sets",
    he: "המתמטיקה של caching: hit ratio, עומס על ה-origin ו-working set"
  },
  tldr: {
    en: "Origin load is (1 − h) × traffic, so going from 90% to 99% hit ratio is 10x less origin load; skewed popularity lets a small cache catch most hits, a key only hits if it gets more than one request per TTL, RAM is keys × (key + value + overhead), and a flush sends every request to an origin that was sized only for the misses.",
    he: "העומס על ה-origin שווה ל-miss ratio כפול התעבורה, אז מעבר מ-90% ל-99% hit ratio מוריד אותו פי 10. פופולריות מוטה נותנת ל-cache קטן לתפוס את רוב ה-hits, key מקבל hit רק אם מגיעה אליו יותר מבקשה אחת בכל TTL, הזיכרון הוא מספר ה-keys כפול גודל key, value ו-overhead, ו-flush שולח את כל הבקשות ל-origin שתוכנן רק בשביל ה-misses."
  },
  analogy: {
    en: "A bakery with a display counter and a kitchen in the back. The counter (cache) holds the few breads that most customers ask for; the kitchen (origin) only bakes what the counter runs out of. The kitchen was staffed for the few customers the counter can't serve. If someone clears the counter at 8 a.m., every customer walks into the kitchen at once, and the kitchen that handled 1 in 100 customers now gets all 100.",
    he: "מאפייה עם דלפק תצוגה ומטבח מאחור. הדלפק (cache) מחזיק את מעט הלחמים שרוב הלקוחות מבקשים, והמטבח (origin) אופה רק את מה שנגמר בדלפק. את המטבח איישו בשביל המעטים שהדלפק לא משרת. אם מישהו מרוקן את הדלפק בשמונה בבוקר, כל הלקוחות נכנסים למטבח בבת אחת, והמטבח שטיפל בלקוח אחד מכל 100 מקבל עכשיו את כל ה-100."
  },
  sections: [
    {
      h: { en: "The miss ratio is the number that matters", he: "ה-miss ratio הוא המספר שחשוב" },
      body: {
        en: `<p>The two base formulas (the full table is in <a href="#/lesson/arch-caching">arch-caching</a>):</p>
<pre>effective latency = h × t_hit + (1 − h) × t_miss
origin load       = (1 − h) × traffic</pre>
<p>Talk about the <strong>miss ratio</strong> (1 − h), not the hit ratio. "90% → 99%" sounds like a 10% improvement; in misses it's 10% → 1%, so the origin gets <strong>10x</strong> less traffic. 99% → 99.9% is another 10x. At 20,000 req/s:</p>
<table><tr><th>Hit ratio</th><th>Miss ratio</th><th>Origin req/s</th><th>Mean latency (1 ms hit, 51 ms miss)</th></tr>
<tr><td>90%</td><td>10%</td><td>2,000</td><td>6.0 ms</td></tr>
<tr><td>99%</td><td>1%</td><td>200</td><td>1.5 ms</td></tr>
<tr><td>99.9%</td><td>0.1%</td><td>20</td><td>1.05 ms</td></tr></table>
<pre>0.90 × 1 + 0.10 × 51 = 0.9 + 5.1  = 6.0 ms
0.99 × 1 + 0.01 × 51 = 0.99 + 0.51 = 1.5 ms</pre>
<p><strong>The tail sees the misses first.</strong> If the miss ratio is above 1%, more than 1% of requests take the miss path, so p99 <em>is</em> a miss: at 98% hit ratio the mean is 2 ms but p99 is ~51 ms. At 99.5% the p99 drops to the hit latency and the misses move to p99.9. When a dashboard shows a great mean and an ugly p99, compare the miss ratio with the percentile before you look anywhere else (how percentiles behave: <a href="#/lesson/math-statistics-for-metrics">math-statistics-for-metrics</a>).</p>`,
        he: `<p>שתי נוסחאות הבסיס (הטבלה המלאה נמצאת ב-<a href="#/lesson/arch-caching">arch-caching</a>):</p>
<pre>effective latency = h × t_hit + (1 − h) × t_miss
origin load       = (1 − h) × traffic</pre>
<p>תדבר על ה-<strong>miss ratio</strong> (<code>1 − h</code>), לא על ה-hit ratio. "מ-90% ל-99%" נשמע כמו שיפור של 10%, אבל ב-misses זה מ-10% ל-1%, כלומר ה-origin מקבל פי <strong>10</strong> פחות תעבורה. מ-99% ל-99.9% זה עוד פי 10. ב-20,000 req/s:</p>
<table><tr><th>Hit ratio</th><th>Miss ratio</th><th>בקשות לשנייה ב-origin</th><th>Latency ממוצע (hit של 1 ms, miss של 51 ms)</th></tr>
<tr><td>90%</td><td>10%</td><td>2,000</td><td>6.0 ms</td></tr>
<tr><td>99%</td><td>1%</td><td>200</td><td>1.5 ms</td></tr>
<tr><td>99.9%</td><td>0.1%</td><td>20</td><td>1.05 ms</td></tr></table>
<pre>0.90 × 1 + 0.10 × 51 = 0.9 + 5.1  = 6.0 ms
0.99 × 1 + 0.01 × 51 = 0.99 + 0.51 = 1.5 ms</pre>
<p><strong>ה-tail רואה את ה-misses ראשון.</strong> אם ה-miss ratio מעל 1%, יותר מ-1% מהבקשות עוברות בנתיב של miss, אז ה-p99 <em>הוא</em> miss: ב-hit ratio של 98% הממוצע הוא 2 ms אבל ה-p99 בערך 51 ms. ב-99.5% ה-p99 יורד ל-latency של hit וה-misses עוברים ל-p99.9. כשב-dashboard יש ממוצע מצוין ו-p99 מכוער, תשווה קודם את ה-miss ratio לאחוזון (איך אחוזונים מתנהגים: <a href="#/lesson/math-statistics-for-metrics">math-statistics-for-metrics</a>).</p>`
      }
    },
    {
      h: { en: "Skewed popularity: why a small cache catches most hits", he: "פופולריות מוטה: למה cache קטן תופס את רוב ה-hits" },
      body: {
        en: `<p>Real traffic is rarely uniform. Product pages, user profiles, API keys and CDN objects usually follow a <strong>Zipf-like</strong> curve: the k-th most popular key gets traffic proportional to <code>1 / k^s</code>. The exponent s sets how skewed it is. For 1,000,000 keys and a cache that holds exactly the most popular ones:</p>
<table><tr><th>Skew s</th><th>Top 0.1% (1k keys)</th><th>Top 1% (10k keys)</th><th>Top 10% (100k keys)</th></tr>
<tr><td>0.7</td><td>11%</td><td>24%</td><td>49%</td></tr>
<tr><td>0.8</td><td>21%</td><td>36%</td><td>61%</td></tr>
<tr><td>1.0</td><td>52%</td><td>68%</td><td>84%</td></tr>
<tr><td>1.2</td><td>82%</td><td>91%</td><td>97%</td></tr></table>
<p>The share of requests the top keys get, computed with the snippet in hands-on. These are rough, ideal numbers: they depend on s and on the number of keys, and a real LRU/LFU cache only approximates "holds the top keys". Two lessons hold for any skew:</p>
<ul><li><strong>Diminishing returns.</strong> At s = 1.0, 10x the memory (1% → 10% of keys) buys 68% → 84%. The next 10x buys the rest of the long tail, which is mostly keys read once.</li>
<li><strong>Measure your own s.</strong> Sample a few minutes of key accesses (access logs, <code>redis-cli --hotkeys</code> with an LFU policy, CDN logs), sort by count, and read off what share the top 1% and 10% get. That table, not a guess, tells you how big the cache needs to be.</li></ul>
<p>Low skew (s below ~0.8: search queries, unique URLs, per-user feeds) means a cache helps far less than people hope. That's the moment to cache a smaller piece (the shared sub-results) instead of the whole response.</p>`,
        he: `<p>תעבורה אמיתית כמעט אף פעם לא אחידה. דפי מוצר, פרופילים של משתמשים, API keys ואובייקטים ב-CDN בדרך כלל מתנהגים לפי עקומה בסגנון <strong>Zipf</strong>: ה-key שבמקום ה-k בפופולריות מקבל תעבורה ביחס ל-<code>1 / k^s</code>. המעריך s קובע כמה ההתפלגות מוטה. עבור 1,000,000 keys ו-cache שמחזיק בדיוק את הכי פופולריים:</p>
<table><tr><th>Skew s</th><th>Top 0.1% (1k keys)</th><th>Top 1% (10k keys)</th><th>Top 10% (100k keys)</th></tr>
<tr><td>0.7</td><td>11%</td><td>24%</td><td>49%</td></tr>
<tr><td>0.8</td><td>21%</td><td>36%</td><td>61%</td></tr>
<tr><td>1.0</td><td>52%</td><td>68%</td><td>84%</td></tr>
<tr><td>1.2</td><td>82%</td><td>91%</td><td>97%</td></tr></table>
<p>זה החלק מהבקשות שמגיע ל-keys המובילים, מחושב עם הסקריפט שב-hands-on. אלה מספרים גסים ואידיאליים: הם תלויים ב-s ובמספר ה-keys, ו-cache אמיתי עם LRU או LFU רק מתקרב למצב של "מחזיק את המובילים". שני דברים נכונים לכל רמת skew:</p>
<ul><li><strong>תשואה פוחתת.</strong> ב-s = 1.0, פי 10 זיכרון (מ-1% ל-10% מה-keys) קונה מעבר מ-68% ל-84%. ה-10x הבא קונה את שאר הזנב הארוך, שהוא בעיקר keys שנקראים פעם אחת.</li>
<li><strong>תמדוד את ה-s שלך.</strong> תדגום כמה דקות של גישות ל-keys (access logs, <code>redis-cli --hotkeys</code> עם policy של LFU, לוגים של ה-CDN), תמיין לפי ספירה, ותקרא כמה מהבקשות מקבלים ה-1% וה-10% המובילים. הטבלה הזאת, לא ניחוש, אומרת לך כמה גדול ה-cache צריך להיות.</li></ul>
<p>Skew נמוך (s מתחת ל-0.8 בערך: שאילתות חיפוש, URLs ייחודיים, feeds אישיים) אומר ש-cache יעזור הרבה פחות ממה שמקווים. זה הרגע לשים ב-cache חלק קטן יותר (תוצאות ביניים משותפות) במקום את כל התשובה.</p>`
      }
    },
    {
      h: { en: "Working set sizing: how much RAM", he: "גודל ה-working set: כמה RAM צריך" },
      body: {
        en: `<pre>memory ≈ keys × (avg key size + avg value size + per-key overhead) × fragmentation</pre>
<p>In Redis the per-key overhead (hash table entry, object header, string headers, an extra entry when the key has a TTL, allocator rounding) is roughly <strong>50-90 bytes</strong>. It's approximate and depends on the version and encoding, so measure a sample with <code>MEMORY USAGE</code>. Worked example: 10 million session-like keys, 40 B keys, 500 B values:</p>
<pre>10,000,000 × (40 + 500 + 70) B = 6.1 GB of data
× 1.3 (fragmentation + slack)   ≈ 7.9 GB  → maxmemory ~8 GB
keep maxmemory ≤ ~75% of RAM    → 8 / 0.75 ≈ 10.7 GB → a ~13 GB node</pre>
<p>Why 75%: replication buffers, client output buffers and the copy-on-write pages during a fork for persistence all live outside your data. Managed Redis does the same (ElastiCache reserves 25% of memory by default). Check <code>mem_fragmentation_ratio</code> in <code>INFO memory</code>; 1.0-1.5 is normal.</p>
<p><strong>Small values: the overhead is the cache.</strong> With 50 B values the same 10M keys take 10M × 160 B = 1.6 GB, and 44% of that is overhead. Packing many small fields into one hash (which Redis stores compactly while it stays small) is the classic fix in the Redis memory optimization docs.</p>
<p><strong>You don't have to fit everything.</strong> Combine with the skew table: at s = 1.0, a cache that fits 10% of the keys gets ~84% of requests. Size for the hit ratio you need, and let eviction (<a href="#/lesson/redis-deep">redis-deep</a>) handle the tail.</p>`,
        he: `<pre>memory ≈ keys × (avg key size + avg value size + per-key overhead) × fragmentation</pre>
<p>ב-Redis ה-overhead לכל key (רשומה ב-hash table, header של אובייקט, headers של strings, רשומה נוספת כשיש ל-key TTL, ועיגול של ה-allocator) הוא בערך <strong>50-90 bytes</strong>. זו הערכה, והיא תלויה בגרסה וב-encoding, אז תמדוד דגימה עם <code>MEMORY USAGE</code>. דוגמה מחושבת: 10 מיליון keys בסגנון session, keys של 40 B ו-values של 500 B:</p>
<pre>10,000,000 × (40 + 500 + 70) B = 6.1 GB of data
× 1.3 (fragmentation + slack)   ≈ 7.9 GB  → maxmemory ~8 GB
keep maxmemory ≤ ~75% of RAM    → 8 / 0.75 ≈ 10.7 GB → a ~13 GB node</pre>
<p>למה 75%: replication buffers, output buffers של clients והדפים שמועתקים ב-copy-on-write בזמן fork ל-persistence, כולם יושבים מחוץ לדאטה שלך. Redis מנוהל עושה אותו דבר (ElastiCache שומר כברירת מחדל 25% מהזיכרון). תבדוק את <code>mem_fragmentation_ratio</code> ב-<code>INFO memory</code>. ערך בין 1.0 ל-1.5 הוא נורמלי.</p>
<p><strong>Values קטנים: ה-overhead הוא ה-cache.</strong> עם values של 50 B, אותם 10 מיליון keys תופסים <code>10M × 160 B = 1.6 GB</code>, ו-44% מזה הוא overhead. לארוז הרבה שדות קטנים בתוך hash אחד (ש-Redis שומר בצורה קומפקטית כל עוד הוא קטן) זה הפתרון הקלאסי במסמכי ה-memory optimization של Redis.</p>
<p><strong>לא חייבים להכניס הכל.</strong> תשלב עם טבלת ה-skew: ב-s = 1.0, cache שמחזיק 10% מה-keys מקבל בערך 84% מהבקשות. תתכנן את הגודל לפי ה-hit ratio שאתה צריך, ותן ל-eviction (<a href="#/lesson/redis-deep">redis-deep</a>) לטפל בזנב.</p>`
      }
    },
    {
      h: { en: "TTL: a key needs more than one request per TTL", he: "TTL: key צריך יותר מבקשה אחת בכל TTL" },
      body: {
        en: `<p>With expire-after-write, every TTL window starts with one miss, then every request until expiry is a hit. If a key gets r requests per second (random arrivals) and the TTL is T seconds:</p>
<pre>per-key hit ratio ≈ r·T / (1 + r·T)</pre>
<table><tr><th>Key traffic</th><th>TTL</th><th>r·T</th><th>Hit ratio</th></tr>
<tr><td>10 req/s</td><td>60 s</td><td>600</td><td>99.8%</td></tr>
<tr><td>1 req/s</td><td>60 s</td><td>60</td><td>98.4%</td></tr>
<tr><td>1 req/min</td><td>60 s</td><td>1</td><td>50%</td></tr>
<tr><td>1 req/min</td><td>300 s</td><td>5</td><td>83%</td></tr>
<tr><td>1 req/hour</td><td>300 s</td><td>0.08</td><td>8%</td></tr></table>
<p>So the hit ratio isn't set by the cache size alone: <strong>r·T</strong> must be well above 1. Hot keys hit with any TTL; the long tail (a request per hour) is a miss with any reasonable TTL, and a bigger cache won't fix it. Your global hit ratio is the traffic-weighted average of this per key.</p>
<p>The TTL is the trade: the <strong>worst-case staleness</strong> is T (a key cached just after a write keeps the old value for T), the miss rate per key is about <code>1/T</code> for hot keys. Doubling T halves the hot-key misses and doubles the staleness. If staleness matters more than load, invalidate on write and keep a long TTL as a safety net (<a href="#/lesson/caching-deep">caching-deep</a> covers the invalidation races).</p>`,
        he: `<p>עם expire-after-write, כל חלון TTL מתחיל ב-miss אחד, וכל בקשה אחריו עד שהתוקף פג היא hit. אם key מקבל r בקשות לשנייה (הגעות אקראיות) וה-TTL הוא T שניות:</p>
<pre>per-key hit ratio ≈ r·T / (1 + r·T)</pre>
<table><tr><th>תעבורה ל-key</th><th>TTL</th><th>r·T</th><th>Hit ratio</th></tr>
<tr><td>10 req/s</td><td>60 s</td><td>600</td><td>99.8%</td></tr>
<tr><td>1 req/s</td><td>60 s</td><td>60</td><td>98.4%</td></tr>
<tr><td>1 req/min</td><td>60 s</td><td>1</td><td>50%</td></tr>
<tr><td>1 req/min</td><td>300 s</td><td>5</td><td>83%</td></tr>
<tr><td>1 req/hour</td><td>300 s</td><td>0.08</td><td>8%</td></tr></table>
<p>כלומר ה-hit ratio לא נקבע רק לפי גודל ה-cache: <strong>r·T</strong> חייב להיות הרבה מעל 1. Keys חמים מקבלים hits עם כל TTL, והזנב הארוך (בקשה בשעה) הוא miss עם כל TTL סביר, ו-cache גדול יותר לא יתקן את זה. ה-hit ratio הכולל שלך הוא הממוצע המשוקלל לפי תעבורה של הערך הזה לכל key.</p>
<p>ה-TTL הוא הטרייד-אוף: ה-<strong>staleness במקרה הגרוע</strong> הוא T (key שנכנס ל-cache רגע אחרי כתיבה שומר את הערך הישן עוד T), וקצב ה-misses ל-key חם הוא בערך <code>1/T</code>. להכפיל את T מוריד בחצי את ה-misses של keys חמים ומכפיל את ה-staleness. אם staleness חשוב יותר מעומס, תעשה invalidation בכתיבה ותשאיר TTL ארוך כרשת ביטחון (<a href="#/lesson/caching-deep">caching-deep</a> מכסה את ה-races של invalidation).</p>`
      }
    },
    {
      h: { en: "Cold start and flush: the stampede math", he: "Cold start ו-flush: החשבון של stampede" },
      body: {
        en: `<p>The origin was sized for the misses. Take 10,000 req/s at 99% hit ratio, so the database sees 100 q/s and was given room for ~500 q/s. Now flush the cache, fail over to an empty replica, or deploy a new key format:</p>
<pre>before: (1 − 0.99) × 10,000 = 100 q/s
after:  (1 − 0)    × 10,000 = 10,000 q/s   → 100x the usual load, 20x the capacity</pre>
<p>The database slows down, the misses time out, nothing gets written back to the cache, and the hit ratio never recovers on its own. Three multipliers to know:</p>
<ul><li><strong>Hot key expiry.</strong> One key at 2,000 req/s that takes 200 ms to rebuild: every request in those 200 ms misses too, so 2,000 × 0.2 = <strong>400 identical queries</strong>. Request coalescing (single-flight, a lock per key, or serve-stale-while-revalidate) turns that into 1.</li>
<li><strong>Synchronized TTLs.</strong> A nightly job writes 1,000,000 keys with TTL 3600 s: they all expire within the same second. With ±10% jitter they spread over 720 s, so 1,000,000 / 720 ≈ <strong>1,400 extra misses/s</strong> instead of a million at once.</li>
<li><strong>Warming.</strong> Pre-load the top keys before taking traffic. At s = 1.0, the top 1% of keys hold ~68% of the hits, so the cold origin sees 10,000 × 0.32 = 3,200 q/s instead of 10,000. Pair it with a gradual traffic ramp.</li></ul>
<blockquote>⚠️ Production tip: write the "cache gone" number into the capacity plan: <code>origin capacity ≥ traffic × (1 − h_warm)</code>, where h_warm is what your warm-up gets you. If that is beyond the origin, coalescing and a traffic ramp aren't optional. The coalescing patterns are in <a href="#/lesson/caching-deep">caching-deep</a>.</blockquote>`,
        he: `<p>ה-origin תוכנן בשביל ה-misses. ניקח 10,000 req/s ב-hit ratio של 99%, כך שה-database רואה 100 q/s ויש לו מקום לבערך 500 q/s. עכשיו תעשה flush ל-cache, failover ל-replica ריק, או deploy עם פורמט key חדש:</p>
<pre>before: (1 − 0.99) × 10,000 = 100 q/s
after:  (1 − 0)    × 10,000 = 10,000 q/s   → 100x the usual load, 20x the capacity</pre>
<p>ה-database מאט, ה-misses נכנסים ל-timeout, שום דבר לא נכתב חזרה ל-cache, וה-hit ratio לא מתאושש לבד. שלושה מכפילים שצריך להכיר:</p>
<ul><li><strong>Key חם שפג תוקפו.</strong> Key אחד עם 2,000 req/s שלוקח 200 ms לבנות מחדש: כל בקשה ב-200 ms האלה היא גם miss, כלומר <code>2,000 × 0.2</code> = <strong>400 שאילתות זהות</strong>. Request coalescing (single-flight, lock לכל key, או serve-stale-while-revalidate) הופך את זה לאחת.</li>
<li><strong>TTLs מסונכרנים.</strong> Job לילי כותב 1,000,000 keys עם TTL של 3600 s, וכולם פגים באותה שנייה. עם jitter של ±10% הם מתפזרים על 720 s, כלומר <code>1,000,000 / 720</code> ≈ <strong>1,400 misses נוספים לשנייה</strong> במקום מיליון בבת אחת.</li>
<li><strong>חימום.</strong> תטען מראש את ה-keys המובילים לפני שמקבלים תעבורה. ב-s = 1.0 ה-1% המובילים מחזיקים בערך 68% מה-hits, אז ה-origin הקר רואה <code>10,000 × 0.32</code> = 3,200 q/s במקום 10,000. תשלב את זה עם עלייה הדרגתית בתעבורה.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: תכתוב את המספר של "ה-cache נעלם" בתוכנית ה-capacity: <code>origin capacity ≥ traffic × (1 − h_warm)</code>, כש-h_warm הוא מה שהחימום שלך נותן. אם זה מעבר למה שה-origin מחזיק, coalescing ועלייה הדרגתית בתעבורה הם חובה. התבניות של coalescing נמצאות ב-<a href="#/lesson/caching-deep">caching-deep</a>.</blockquote>`
      }
    },
    {
      h: { en: "CDN offload: every PoP misses on its own", he: "CDN offload: כל PoP מפספס בעצמו" },
      body: {
        en: `<p>A CDN is many caches, not one. Each PoP fetches each object from upstream at most once per TTL, so the worst-case origin load is:</p>
<pre>origin req/s ≤ PoPs × hot objects / TTL

no shield:   200 × 20,000 / 300 s ≈ 13,300 req/s
with shield:   1 × 20,000 / 300 s ≈     67 req/s</pre>
<p>A <strong>shield</strong> (origin shield, tiered cache, regional edge cache) collapses all PoPs into one cache in front of the origin. It also fixes the long tail, through the r·T rule: an object requested once an hour worldwide with a 24 h TTL has r·T = 24 at the shield, a 96% hit ratio; split across 200 PoPs, each PoP sees r·T = 0.12, about 11%.</p>
<p>Two offload numbers, and the second one pays the bill:</p>
<pre>request offload = hits / requests
byte offload    = bytes served from cache / bytes served
origin egress   = (1 − byte offload) × bytes served
50 TB/month at 95% byte offload → 2.5 TB from origin; at 90% → 5 TB</pre>
<p>Large objects (video, installers, images) can miss while small ones hit, so a 98% request hit ratio can sit next to a 70% byte offload. The cache key and TTL tuning that move these numbers are in <a href="#/lesson/cdn-production">cdn-production</a>.</p>`,
        he: `<p>CDN הוא הרבה caches, לא אחד. כל PoP מביא כל אובייקט מלמעלה לכל היותר פעם אחת בכל TTL, אז העומס על ה-origin במקרה הגרוע הוא:</p>
<pre>origin req/s ≤ PoPs × hot objects / TTL

no shield:   200 × 20,000 / 300 s ≈ 13,300 req/s
with shield:   1 × 20,000 / 300 s ≈     67 req/s</pre>
<p><strong>Shield</strong> (origin shield, tiered cache, regional edge cache) מכווץ את כל ה-PoPs ל-cache אחד מול ה-origin. הוא מתקן גם את הזנב הארוך, דרך הכלל של r·T: אובייקט שמבקשים פעם בשעה מכל העולם, עם TTL של 24 שעות, מקבל r·T = 24 ב-shield, כלומר hit ratio של 96%. כשהוא מפוצל על 200 PoPs, כל PoP רואה r·T = 0.12, בערך 11%.</p>
<p>יש שני מספרי offload, והשני הוא זה שמשלם את החשבון:</p>
<pre>request offload = hits / requests
byte offload    = bytes served from cache / bytes served
origin egress   = (1 − byte offload) × bytes served
50 TB/month at 95% byte offload → 2.5 TB from origin; at 90% → 5 TB</pre>
<p>אובייקטים גדולים (וידאו, installers, תמונות) יכולים לפספס בזמן שהקטנים מקבלים hit, אז request hit ratio של 98% יכול לחיות לצד byte offload של 70%. הכוונון של ה-cache key וה-TTL שמזיז את המספרים האלה נמצא ב-<a href="#/lesson/cdn-production">cdn-production</a>.</p>`
      }
    }
  ],
  diagram: `traffic λ ──► [ cache  h ] ── hits ──► fast path (t_hit)
                   │
                   └── misses (1 − h) × λ ──► origin   (sized for THIS)

h 90% → 99%  :  origin 10% → 1% of λ   (10x less)
per key      :  h ≈ r·T / (1 + r·T)     (needs r·T ≫ 1)
RAM          :  keys × (key + value + ~50-90 B) × ~1.3
flush        :  origin load jumps from (1 − h)·λ to λ
CDN          :  origin ≤ PoPs × objects / TTL   (shield → PoPs = 1)`,
  handsOn: [
    {
      cmd: `redis-cli INFO stats | awk -F: '/keyspace_hits/{h=$2} /keyspace_misses/{m=$2} END {printf "hit=%.2f%%  miss=%.2f%%\\n", 100*h/(h+m), 100*m/(h+m)}'`,
      what: { en: "Hit and miss ratio since the last restart. Multiply the miss ratio by your request rate: that's what your database sees, and what it will see times 1/(miss ratio) after a flush.", he: "Hit ratio ו-miss ratio מאז ה-restart האחרון. תכפיל את ה-miss ratio בקצב הבקשות שלך: זה מה שה-database רואה, ואחרי flush הוא יראה פי <code>1/(miss ratio)</code> מזה." }
    },
    {
      cmd: `redis-cli --scan --count 1000 | head -1000 | while read k; do redis-cli MEMORY USAGE "$k"; done | awk '{s+=$1; n++} END {print n " keys sampled, avg " s/n " bytes/key"}'`,
      what: { en: "Average real bytes per key on a sample of 1,000 keys, overhead included. Multiply by DBSIZE and compare with used_memory; don't run it in a tight loop against a busy primary.", he: "ממוצע ה-bytes האמיתי לכל key בדגימה של 1,000 keys, כולל overhead. תכפיל ב-DBSIZE ותשווה ל-used_memory. אל תריץ את זה בלולאה צפופה מול primary עמוס." }
    },
    {
      cmd: `python3 -c "N=10**6; s=1.0; w=[i**-s for i in range(1,N+1)]; t=sum(w); import itertools; c=list(itertools.accumulate(w)); [print(f'top {k:>7,} keys: {c[k-1]/t:.0%} of requests') for k in (1000,10000,100000)]"`,
      what: { en: "Reproduce the skew table. Change N to your key count and s to your measured skew (0.7-1.2 is the usual range).", he: "משחזר את טבלת ה-skew. תשנה את N למספר ה-keys שלך ואת s ל-skew שמדדת (הטווח הרגיל הוא 0.7 עד 1.2)." }
    },
    {
      cmd: `for i in 1 2 3; do curl -s -o /dev/null -D - https://cdn.example.com/app.js | grep -i -E '^(x-cache|cf-cache-status|age|cache-control):'; echo ---; done`,
      what: { en: "See a CDN hit or miss and the object's age. A miss on the second request from the same place means the cache key, a Vary header or a no-store is fighting you.", he: "רואים hit או miss ב-CDN ואת הגיל של האובייקט. Miss בבקשה השנייה מאותו מקום אומר שה-cache key, header של Vary או no-store עובדים נגדך." }
    }
  ],
  mnemonic: {
    en: "\"Count the misses, not the hits.\" The origin lives on (1 − h), a key lives on r·T, and a flush is (1 − h) going to 1.",
    he: "\"תספור את ה-misses, לא את ה-hits.\" ה-origin חי על <code>(1 − h)</code>, key חי על r·T, ו-flush זה כשה-miss ratio קופץ ל-1."
  },
  pitfalls: [
    { en: "Sizing the database for today's miss traffic only. A flush, a failover to a cold replica or a changed key format sends 1/(miss ratio) times that load, 100x at 99%.", he: "לתכנן את ה-database רק לפי תעבורת ה-misses של היום. Flush, failover ל-replica קר או פורמט key שהשתנה שולחים פי <code>1/(miss ratio)</code> מהעומס, פי 100 ב-99%." },
    { en: "Buying a bigger cache to fix a low hit ratio caused by the TTL or the long tail. If r·T is below 1 for most keys, more RAM changes nothing; a longer TTL, a shield or caching smaller shared pieces does.", he: "לקנות cache גדול יותר כדי לתקן hit ratio נמוך שנובע מה-TTL או מהזנב הארוך. אם r·T קטן מ-1 לרוב ה-keys, עוד RAM לא ישנה כלום. TTL ארוך יותר, shield או caching של חלקים משותפים קטנים יותר כן ישנו." },
    { en: "Estimating Redis memory as keys × value size. With small values the per-key overhead can be half the memory, and fragmentation plus fork headroom adds another 30-50% on top.", he: "להעריך את הזיכרון של Redis כמספר keys כפול גודל value. עם values קטנים ה-overhead לכל key יכול להיות חצי מהזיכרון, ו-fragmentation ועוד headroom ל-fork מוסיפים עוד 30-50% מעל." },
    { en: "Writing a batch of keys with the same TTL. They all expire in the same second and the origin gets a synchronized stampede; add ±10% jitter.", he: "לכתוב batch של keys עם אותו TTL בדיוק. כולם פגים באותה שנייה וה-origin מקבל stampede מסונכרן. תוסיף jitter של ±10%." }
  ],
  interview: [
    {
      q: { en: "Your cache hit ratio dropped from 99% to 97% after a deploy. The team says \"only 2%\". What do you say?", he: "ה-hit ratio של ה-cache ירד מ-99% ל-97% אחרי deploy. הצוות אומר \"רק 2%\". מה אתה עונה?" },
      a: { en: "The miss ratio tripled, from 1% to 3%, so the database now gets 3x the queries: at 10,000 req/s that's 100 → 300 q/s. p99 also moves from the hit latency to the miss latency, since more than 1% of requests now miss. I'd check whether the deploy changed the cache key format or the TTL, and whether the database has room for 3x before it becomes an incident.", he: "ה-miss ratio שולש, מ-1% ל-3%, אז ה-database מקבל עכשיו פי 3 שאילתות: ב-10,000 req/s זה מעבר מ-100 ל-300 q/s. גם ה-p99 עובר מה-latency של hit ל-latency של miss, כי יותר מ-1% מהבקשות מפספסות. הייתי בודק אם ה-deploy שינה את פורמט ה-cache key או את ה-TTL, והאם יש ל-database מקום לפי 3 לפני שזה הופך לתקלה." }
    },
    {
      q: { en: "How much memory for a cache of 20 million keys, 30 B keys, 200 B values, in Redis?", he: "כמה זיכרון צריך ל-cache של 20 מיליון keys ב-Redis, keys של 30 B ו-values של 200 B?" },
      a: { en: "Per key about 30 + 200 + ~70 B overhead = 300 B, so 20M × 300 B = 6 GB. Times ~1.3 for fragmentation and slack is ~7.8 GB of maxmemory, and with maxmemory at ~75% of RAM for fork and buffers, a ~10.4 GB node, so in practice a 13 GB class node. Then I'd verify the overhead with MEMORY USAGE on a sample, and check the skew: if 10% of keys get most of the traffic, a smaller cache with eviction may be enough.", he: "לכל key בערך 30 ועוד 200 ועוד overhead של כ-70 B, כלומר 300 B, אז <code>20M × 300 B = 6 GB</code>. כפול 1.3 בערך בשביל fragmentation ומרווח זה בערך 7.8 GB של maxmemory, ועם maxmemory על כ-75% מה-RAM בשביל fork ו-buffers צריך node של בערך 10.4 GB, ובפועל node בגודל 13 GB. אחר כך הייתי מאמת את ה-overhead עם MEMORY USAGE על דגימה, ובודק את ה-skew: אם 10% מה-keys מקבלים את רוב התעבורה, אולי cache קטן יותר עם eviction מספיק." }
    },
    {
      q: { en: "Why does adding an origin shield to a CDN raise the hit ratio for rarely requested files?", he: "למה הוספת origin shield ל-CDN מעלה את ה-hit ratio של קבצים שמבקשים לעתים רחוקות?" },
      a: { en: "A cached copy only produces hits if the cache sees more than one request per TTL (r·T well above 1). Spread over hundreds of PoPs, a rare file has r·T far below 1 at each PoP, so each PoP misses. The shield aggregates all PoPs' misses into one cache, so its r·T is the global rate times TTL: once an hour with a 24 h TTL is 24 at the shield (~96%) versus 0.12 per PoP.", he: "עותק ב-cache מייצר hits רק אם ה-cache רואה יותר מבקשה אחת בכל TTL (r·T הרבה מעל 1). כשמפזרים קובץ נדיר על מאות PoPs, ה-r·T בכל PoP הרבה מתחת ל-1, אז כל PoP מפספס. ה-shield מאחד את ה-misses של כל ה-PoPs ל-cache אחד, אז ה-r·T שלו הוא הקצב הגלובלי כפול ה-TTL: פעם בשעה עם TTL של 24 שעות זה 24 ב-shield (בערך 96%), לעומת 0.12 בכל PoP." }
    }
  ],
  quiz: [
    {
      q: { en: "At 50,000 req/s, the hit ratio goes from 95% to 99.5%. What happens to origin load?", he: "ב-50,000 req/s, ה-hit ratio עולה מ-95% ל-99.5%. מה קורה לעומס על ה-origin?" },
      options: [
        { en: "It drops by about 4.5%", he: "הוא יורד בבערך 4.5%" },
        { en: "It halves", he: "הוא יורד בחצי" },
        { en: "It drops 10x, from 2,500 to 250 req/s", he: "הוא יורד פי 10, מ-2,500 ל-250 req/s" },
        { en: "It stays the same; only latency changes", he: "הוא נשאר אותו דבר, רק ה-latency משתנה" }
      ],
      answer: 2,
      explain: { en: "Origin load = (1 − h) × traffic: 5% × 50,000 = 2,500 and 0.5% × 50,000 = 250. The miss ratio went from 5% to 0.5%, a factor of 10.", he: "העומס על ה-origin הוא <code>(1 − h) × traffic</code>: <code>5% × 50,000 = 2,500</code> ו-<code>0.5% × 50,000 = 250</code>. ה-miss ratio ירד מ-5% ל-0.5%, פי 10." }
    },
    {
      q: { en: "A key is requested about once every 2 minutes and cached with a 60 s TTL. Roughly what is its hit ratio?", he: "מבקשים key בערך פעם בשתי דקות, והוא נשמר ב-cache עם TTL של 60 s. מה ה-hit ratio שלו, בערך?" },
      options: [
        { en: "About 33%", he: "בערך 33%" },
        { en: "About 50%", he: "בערך 50%" },
        { en: "About 98%", he: "בערך 98%" },
        { en: "100% once it is in the cache", he: "100% ברגע שהוא נכנס ל-cache" }
      ],
      answer: 0,
      explain: { en: "r = 0.5 req/min = 1/120 per second, T = 60 s, so r·T = 0.5 and r·T / (1 + r·T) = 0.5 / 1.5 ≈ 33%. Most requests arrive after the key expired; a longer TTL helps, a bigger cache doesn't.", he: "<code>r = 1/120</code> לשנייה ו-T = 60 s, אז r·T = 0.5, ו-<code>0.5 / 1.5 ≈ 33%</code>. רוב הבקשות מגיעות אחרי שה-key כבר פג. TTL ארוך יותר עוזר, cache גדול יותר לא." }
    },
    {
      q: { en: "The cache is flushed. Traffic is 8,000 req/s and the hit ratio was 98%. How many times the usual load does the database get?", he: "ה-cache עבר flush. התעבורה היא 8,000 req/s וה-hit ratio היה 98%. פי כמה מהעומס הרגיל מקבל ה-database?" },
      options: [
        { en: "2%", he: "2%" },
        { en: "2x", he: "פי 2" },
        { en: "98x", he: "פי 98" },
        { en: "50x", he: "פי 50" }
      ],
      answer: 3,
      explain: { en: "Usual load: 2% × 8,000 = 160 q/s. After the flush: 8,000 q/s. 8,000 / 160 = 50 = 1 / miss ratio.", he: "עומס רגיל: <code>2% × 8,000 = 160</code> q/s. אחרי ה-flush: 8,000 q/s. <code>8,000 / 160 = 50</code>, כלומר 1 חלקי ה-miss ratio." }
    },
    {
      q: { en: "Your mean latency is 3 ms but p99 is 60 ms. Hits take 1 ms, misses 60 ms. What is the most likely explanation?", he: "ה-latency הממוצע שלך הוא 3 ms אבל ה-p99 הוא 60 ms. Hit לוקח 1 ms ו-miss לוקח 60 ms. מה ההסבר הכי סביר?" },
      options: [
        { en: "The cache server is overloaded", he: "שרת ה-cache עמוס מדי" },
        { en: "The miss ratio is above 1%, so p99 is a miss", he: "ה-miss ratio מעל 1%, אז ה-p99 הוא miss" },
        { en: "The histogram buckets are wrong", he: "ה-buckets של ה-histogram לא נכונים" },
        { en: "The TTL is too long", he: "ה-TTL ארוך מדי" }
      ],
      answer: 1,
      explain: { en: "Mean 3 ms = h × 1 + (1 − h) × 60 gives 1 − h ≈ 3.4%. With more than 1% of requests missing, the 99th percentile falls inside the misses, at the miss latency.", he: "<code>3 = h × 1 + (1 − h) × 60</code> נותן miss ratio של בערך 3.4%. כשיותר מ-1% מהבקשות מפספסות, האחוזון ה-99 נופל בתוך ה-misses, על ה-latency של miss." }
    }
  ],
  playground: "cache",
  related: ["arch-caching", "caching-deep", "redis-deep", "cdn-production", "math-napkin-estimation", "math-statistics-for-metrics"]
});

/* ============================== WORKER POOL SIZING ============================== */
INFRA.lessons.push({
  id: "math-worker-pool-sizing",
  track: "math",
  order: 11,
  icon: "👷",
  level: 3,
  minutes: 15,
  title: {
    en: "Sizing worker pools: from Little's Law to Erlang C",
    he: "לתכנן גודל של worker pool: מחוק Little ל-Erlang C"
  },
  tldr: {
    en: "Offered load a = λ × S tells you how many workers are busy on average; Erlang C tells you how many you need so that few requests wait: at 200 req/s and 50 ms, 11 workers make 68% of requests queue, 14 make 17%, and the square-root rule c ≈ a + β√a says big pools can run hotter than small ones for the same wait.",
    he: "העומס המוצע a = λ × S אומר כמה workers עסוקים בממוצע, ו-Erlang C אומר כמה צריך כדי שמעט בקשות יחכו: ב-200 req/s ו-50 ms, עם 11 workers 68% מהבקשות נכנסות לתור ועם 14 רק 17%, וכלל השורש הריבועי מראה ש-pool גדול יכול לרוץ חם יותר מ-pool קטן עם אותה המתנה."
  },
  analogy: {
    en: "A bank branch with tellers. Little's Law tells you that if 200 customers arrive per hour and each takes 3 minutes, 10 tellers are busy on average. But hire exactly 10 and the line never empties; hire 11 and most customers still wait. Erlang C is the formula call centers have used for a century to answer the real question: how many tellers so that only 1 customer in 5 waits, and for how long?",
    he: "סניף בנק עם פקידים. חוק Little אומר שאם מגיעים 200 לקוחות בשעה וכל אחד לוקח 3 דקות, 10 פקידים עסוקים בממוצע. אבל תעסיק בדיוק 10 והתור אף פעם לא מתרוקן, תעסיק 11 ורוב הלקוחות עדיין מחכים. Erlang C היא הנוסחה שמוקדים טלפוניים משתמשים בה כבר מאה שנה כדי לענות על השאלה האמיתית: כמה פקידים צריך כדי שרק לקוח אחד מכל חמישה יחכה, וכמה זמן?"
  },
  sections: [
    {
      h: { en: "Offered load: Little's Law gives you the floor", he: "עומס מוצע: חוק Little נותן את הרצפה" },
      body: {
        en: `<p>Little's Law (<code>L = λ × W</code>, taught in <a href="#/lesson/perf-throughput-capacity-latency">perf-throughput-capacity-latency</a>) applied to the workers alone gives the <strong>offered load</strong>, measured in Erlangs:</p>
<pre>a = λ × S = λ / μ          S = mean service time, μ = 1/S per worker
ρ = a / c                  c workers, utilization per worker

200 req/s × 0.050 s = 10 Erlangs  → on average 10 workers are busy</pre>
<p>a is the floor, not the answer: with c = a the queue grows without bound (ρ = 100%), and with c slightly above a it is stable but long. You need <code>c &gt; a</code>, and how much more depends on how long you allow requests to wait.</p>
<p>You can read a straight from Prometheus. The rate of the duration sum is "busy seconds per second", which is the average number of requests in service:</p>
<pre>sum(rate(http_server_request_duration_seconds_sum[5m]))   # = a (Erlangs)</pre>
<blockquote>💡 Real world: measure S as the time a worker is <em>held</em>, not the client-side latency. For a DB connection pool that's checkout to release, including the app code between queries inside a transaction, which is often 2-3x the query time.</blockquote>`,
        he: `<p>חוק Little (<code>L = λ × W</code>, נלמד ב-<a href="#/lesson/perf-throughput-capacity-latency">perf-throughput-capacity-latency</a>), כשמפעילים אותו רק על ה-workers, נותן את ה-<strong>עומס המוצע</strong> (offered load), שנמדד ב-Erlangs:</p>
<pre>a = λ × S = λ / μ          S = mean service time, μ = 1/S per worker
ρ = a / c                  c workers, utilization per worker

200 req/s × 0.050 s = 10 Erlangs  → on average 10 workers are busy</pre>
<p>a הוא הרצפה, לא התשובה: עם c = a התור גדל בלי סוף (ρ = 100%), ועם c קצת מעל a הוא יציב אבל ארוך. צריך <code>c &gt; a</code>, וכמה יותר תלוי בכמה זמן אתה מרשה לבקשות לחכות.</p>
<p>אפשר לקרוא את a ישר מ-Prometheus. ה-rate של סכום ה-durations הוא "שניות עסוקות לכל שנייה", וזה בדיוק מספר הבקשות הממוצע שנמצאות בטיפול:</p>
<pre>sum(rate(http_server_request_duration_seconds_sum[5m]))   # = a (Erlangs)</pre>
<blockquote>💡 מהשטח: תמדוד את S כזמן שה-worker <em>תפוס</em>, לא כ-latency בצד הלקוח. ב-connection pool של database זה מה-checkout ועד ה-release, כולל קוד האפליקציה שרץ בין שאילתות בתוך transaction, ולרוב זה פי 2-3 מזמן השאילתה.</blockquote>`
      }
    },
    {
      h: { en: "Erlang C: who waits, and for how long", he: "Erlang C: מי מחכה, וכמה זמן" },
      body: {
        en: `<p>For c workers sharing one queue, random (Poisson) arrivals and exponential service times (the M/M/c model), the probability that a request has to wait is Erlang C:</p>
<pre>            a^c / c! × c / (c − a)
P_wait = ─────────────────────────────────────────
         Σ(k=0..c−1) a^k / k!  +  a^c / c! × c / (c − a)

W_q          = P_wait / (cμ − λ)        mean wait, over all requests
W_q | waited = 1 / (cμ − λ)             mean wait of those who waited
P(wait &gt; t)  = P_wait × e^(−(cμ − λ)·t)</pre>
<p>Nobody does this by hand. Ten lines of Python:</p>
<pre>import math
def erlang_c(a, c):
    top = a**c / math.factorial(c) * c / (c - a)
    return top / (sum(a**k / math.factorial(k) for k in range(c)) + top)

lam, S = 200, 0.050        # 200 req/s, 50 ms service time
mu, a = 1 / S, lam * S     # mu = 20/s per worker, a = 10 Erlangs
for c in (11, 12, 14, 16):
    p = erlang_c(a, c)
    wq = p / (c * mu - lam)
    print(f"c={c}  rho={a/c:.0%}  P_wait={p:.3f}  W_q={wq*1000:5.1f} ms  W={(wq+S)*1000:.1f} ms")</pre>
<pre>c=11  rho=91%  P_wait=0.682  W_q= 34.1 ms  W=84.1 ms
c=12  rho=83%  P_wait=0.449  W_q= 11.2 ms  W=61.2 ms
c=14  rho=71%  P_wait=0.174  W_q=  2.2 ms  W=52.2 ms
c=16  rho=62%  P_wait=0.057  W_q=  0.5 ms  W=50.5 ms</pre>
<p>Read it as a staffing table. 11 workers are "enough" by Little's Law, yet 68% of requests queue and the mean response is 84 ms instead of 50; 25% wait longer than a whole service time (<code>0.682 × e^(−20 × 0.05)</code>). Three more workers (14) cut the queued share to 17% and the added wait to 2.2 ms. Past 16 you're paying for idle workers. Check with Little: at c = 12, <code>L = 200 × 0.0612 = 12.2</code> requests in the system, 10 in service and 2.2 waiting.</p>`,
        he: `<p>עבור c workers שחולקים תור אחד, עם הגעות אקראיות (Poisson) וזמני שירות אקספוננציאליים (מודל M/M/c), ההסתברות שבקשה תצטרך לחכות היא Erlang C:</p>
<pre>            a^c / c! × c / (c − a)
P_wait = ─────────────────────────────────────────
         Σ(k=0..c−1) a^k / k!  +  a^c / c! × c / (c − a)

W_q          = P_wait / (cμ − λ)        mean wait, over all requests
W_q | waited = 1 / (cμ − λ)             mean wait of those who waited
P(wait &gt; t)  = P_wait × e^(−(cμ − λ)·t)</pre>
<p>אף אחד לא עושה את זה ביד. עשר שורות Python:</p>
<pre>import math
def erlang_c(a, c):
    top = a**c / math.factorial(c) * c / (c - a)
    return top / (sum(a**k / math.factorial(k) for k in range(c)) + top)

lam, S = 200, 0.050        # 200 req/s, 50 ms service time
mu, a = 1 / S, lam * S     # mu = 20/s per worker, a = 10 Erlangs
for c in (11, 12, 14, 16):
    p = erlang_c(a, c)
    wq = p / (c * mu - lam)
    print(f"c={c}  rho={a/c:.0%}  P_wait={p:.3f}  W_q={wq*1000:5.1f} ms  W={(wq+S)*1000:.1f} ms")</pre>
<pre>c=11  rho=91%  P_wait=0.682  W_q= 34.1 ms  W=84.1 ms
c=12  rho=83%  P_wait=0.449  W_q= 11.2 ms  W=61.2 ms
c=14  rho=71%  P_wait=0.174  W_q=  2.2 ms  W=52.2 ms
c=16  rho=62%  P_wait=0.057  W_q=  0.5 ms  W=50.5 ms</pre>
<p>תקרא את זה כטבלת איוש. 11 workers הם "מספיק" לפי חוק Little, ובכל זאת 68% מהבקשות נכנסות לתור וזמן התגובה הממוצע הוא 84 ms במקום 50. רבע מהבקשות מחכות יותר מזמן שירות שלם (<code>0.682 × e^(−20 × 0.05)</code>). עוד שלושה workers (14) מורידים את החלק שמחכה ל-17% ואת תוספת ההמתנה ל-2.2 ms. מעבר ל-16 אתה משלם על workers בטלים. בדיקה עם Little: ב-c = 12 יש <code>L = 200 × 0.0612 = 12.2</code> בקשות במערכת, 10 בטיפול ו-2.2 בהמתנה.</p>`
      }
    },
    {
      h: { en: "Square-root staffing: c ≈ a + β√a", he: "איוש לפי שורש ריבועי: c ≈ a + β√a" },
      body: {
        en: `<p>A rule of thumb from call-center theory that matches Erlang C well: the spare capacity you need grows with the <em>square root</em> of the load, not with the load.</p>
<pre>c ≈ a + β × √a</pre>
<table><tr><th>a (Erlangs)</th><th>β = 1: c / ρ / P_wait</th><th>β = 2: c / ρ / P_wait</th></tr>
<tr><td>10</td><td>14 / 71% / 17%</td><td>17 / 59% / 3%</td></tr>
<tr><td>100</td><td>110 / 91% / 24%</td><td>120 / 83% / 3%</td></tr>
<tr><td>1,000</td><td>1,032 / 97% / 22%</td><td>1,064 / 94% / 3%</td></tr></table>
<p>β picks the quality: β ≈ 1 means about 1 in 5 requests waits (briefly), β ≈ 2 means about 3% wait, and that holds at any scale. What changes with scale is the utilization: 10 Erlangs at β = 2 runs at 59%, 1,000 Erlangs at the same quality runs at 94%. Small pools must be mostly idle to be responsive; large pools can run hot. That's why "keep utilization under 70%" is a rule for small and medium pools, not a law (the utilization cliff itself is in <a href="#/lesson/staff-queueing-tail-latency">staff-queueing-tail-latency</a>).</p>`,
        he: `<p>כלל אצבע מתורת המוקדים הטלפוניים שמתאים יפה ל-Erlang C: הקיבולת העודפת שצריך גדלה לפי <em>השורש הריבועי</em> של העומס, לא לפי העומס עצמו.</p>
<pre>c ≈ a + β × √a</pre>
<table><tr><th>a (Erlangs)</th><th>β = 1: c / ρ / P_wait</th><th>β = 2: c / ρ / P_wait</th></tr>
<tr><td>10</td><td>14 / 71% / 17%</td><td>17 / 59% / 3%</td></tr>
<tr><td>100</td><td>110 / 91% / 24%</td><td>120 / 83% / 3%</td></tr>
<tr><td>1,000</td><td>1,032 / 97% / 22%</td><td>1,064 / 94% / 3%</td></tr></table>
<p>β בוחר את האיכות: β ≈ 1 אומר שבערך בקשה אחת מכל חמש מחכה (קצת), β ≈ 2 אומר שבערך 3% מחכות, וזה נכון בכל סדר גודל. מה שמשתנה עם הגודל הוא ה-utilization: ב-10 Erlangs עם β = 2 רצים על 59%, וב-1,000 Erlangs באותה איכות רצים על 94%. Pool קטן חייב להיות בעיקר בטל כדי להגיב מהר, ו-pool גדול יכול לרוץ חם. לכן "תשמור utilization מתחת ל-70%" הוא כלל ל-pools קטנים ובינוניים, לא חוק טבע (צוק ה-utilization עצמו נמצא ב-<a href="#/lesson/staff-queueing-tail-latency">staff-queueing-tail-latency</a>).</p>`
      }
    },
    {
      h: { en: "The pooling effect: one queue beats two", he: "אפקט ה-pooling: תור אחד מנצח שניים" },
      body: {
        en: `<p>Same workers, same traffic, different queues. 320 req/s at 50 ms is a = 16 Erlangs on 20 workers (80%):</p>
<table><tr><th>Setup</th><th>P_wait</th><th>W_q</th></tr>
<tr><td>One pool of 20, one queue</td><td>26%</td><td>3.2 ms</td></tr>
<tr><td>Two pools of 10, half the traffic each</td><td>41%</td><td>10.2 ms</td></tr></table>
<p>In the split setup, a request can wait in one queue while a worker in the other pool is idle. It gets worse with many small pools. 10 Pods × 4 threads each, 640 req/s at 50 ms (a = 32, 80%), with requests spread at random:</p>
<pre>one shared pool of 40 : P_wait = 12%   W_q =  0.8 ms
10 separate pools of 4: P_wait = 60%   W_q = 37.3 ms</pre>
<p>What it means in practice:</p>
<ul><li><strong>Fewer, bigger pools</strong> when you can: one shared DB pool per process instead of one per module, larger Pods with more threads instead of many tiny ones when the per-Pod queue is the bottleneck.</li>
<li><strong>Smarter routing</strong> when you can't: least-outstanding-requests or least-connections load balancing makes many small queues behave closer to one shared queue than random or round-robin does.</li>
<li><strong>Split on purpose.</strong> Separate pools (bulkheads) cost efficiency but stop one slow tenant or endpoint from eating everyone's workers. That's a fine trade, as long as you size each pool with its own a and don't just divide the total.</li></ul>`,
        he: `<p>אותם workers, אותה תעבורה, תורים שונים. 320 req/s ב-50 ms זה a = 16 Erlangs על 20 workers (80%):</p>
<table><tr><th>מבנה</th><th>P_wait</th><th>W_q</th></tr>
<tr><td>Pool אחד של 20, תור אחד</td><td>26%</td><td>3.2 ms</td></tr>
<tr><td>שני pools של 10, חצי מהתעבורה לכל אחד</td><td>41%</td><td>10.2 ms</td></tr></table>
<p>במבנה המפוצל, בקשה יכולה לחכות בתור אחד בזמן ש-worker ב-pool השני בטל. זה מחמיר עם הרבה pools קטנים. 10 Pods עם 4 threads כל אחד, 640 req/s ב-50 ms (a = 32, 80%), כשהבקשות מתפזרות אקראית:</p>
<pre>one shared pool of 40 : P_wait = 12%   W_q =  0.8 ms
10 separate pools of 4: P_wait = 60%   W_q = 37.3 ms</pre>
<p>מה זה אומר בפועל:</p>
<ul><li><strong>פחות pools, גדולים יותר</strong> כשאפשר: pool אחד משותף ל-DB בכל process במקום pool לכל מודול, ו-Pods גדולים עם יותר threads במקום הרבה Pods קטנטנים, כשהתור בתוך ה-Pod הוא צוואר הבקבוק.</li>
<li><strong>ניתוב חכם יותר</strong> כשאי אפשר: load balancing לפי least-outstanding-requests או least-connections גורם להרבה תורים קטנים להתנהג קרוב יותר לתור משותף אחד מאשר ניתוב אקראי או round-robin.</li>
<li><strong>לפצל בכוונה.</strong> Pools נפרדים (bulkheads) עולים ביעילות, אבל עוצרים tenant או endpoint איטי אחד מלאכול את ה-workers של כולם. זה טרייד-אוף טוב, כל עוד אתה מתכנן כל pool לפי ה-a שלו ולא סתם מחלק את הסך הכל.</li></ul>`
      }
    },
    {
      h: { en: "Where it applies: threads, connections, replicas, workers, people", he: "איפה זה עובד: threads, connections, replicas, workers ואנשים" },
      body: {
        en: `<table><tr><th>Pool</th><th>λ</th><th>S</th><th>c</th></tr>
<tr><td>Thread pool (Tomcat, gunicorn, Puma)</td><td>requests/s per instance</td><td>time a thread is held</td><td>threads or workers per instance</td></tr>
<tr><td>DB connection pool (HikariCP, pgbouncer)</td><td>checkouts/s</td><td>checkout to release</td><td>pool size</td></tr>
<tr><td>Kubernetes replicas</td><td>requests/s for the service</td><td>CPU-bound time per request</td><td>replicas × concurrency per Pod</td></tr>
<tr><td>Celery / Sidekiq workers</td><td>jobs/s enqueued</td><td>job run time</td><td>workers × concurrency</td></tr>
<tr><td>On-call / support</td><td>interrupts/hour</td><td>time to handle one</td><td>people available</td></tr></table>
<p><strong>DB connections have a second limit.</strong> Erlang C may say a pool of 14 per instance; 30 instances × 14 = 420 connections, which may exceed the database's <code>max_connections</code> or its CPU sweet spot. Then the fix is a shared pooler or fewer, bigger instances (the pooling effect again), not a smaller pool that queues.</p>
<p><strong>Replicas and the HPA.</strong> The HPA targets a utilization (<a href="#/lesson/k8s-autoscaling">k8s-autoscaling</a>); this lesson tells you which target is right: a service with a = 10 per replica group should target ~60-70%, one with a = 200 can target 85-90% at the same wait. Scaling the pool up only helps while the backend scales too (<a href="#/lesson/math-scaling-laws">math-scaling-laws</a>).</p>
<p><strong>People.</strong> 3 interrupts per hour that take 30 min each is a = 1.5. With 2 people, 64% of interrupts wait and the mean wait is 39 min; with 3 people it's 24% and 4.7 min. That's the math behind a dedicated interrupt rotation.</p>`,
        he: `<table><tr><th>Pool</th><th>λ</th><th>S</th><th>c</th></tr>
<tr><td>Thread pool (Tomcat, gunicorn, Puma)</td><td>בקשות לשנייה לכל instance</td><td>הזמן ש-thread תפוס</td><td>threads או workers לכל instance</td></tr>
<tr><td>DB connection pool (HikariCP, pgbouncer)</td><td>checkouts לשנייה</td><td>מ-checkout ועד release</td><td>גודל ה-pool</td></tr>
<tr><td>Kubernetes replicas</td><td>בקשות לשנייה לשירות</td><td>זמן CPU לבקשה</td><td>replicas כפול concurrency לכל Pod</td></tr>
<tr><td>Celery / Sidekiq workers</td><td>jobs לשנייה שנכנסים לתור</td><td>זמן ריצה של job</td><td>workers כפול concurrency</td></tr>
<tr><td>On-call / support</td><td>הפרעות לשעה</td><td>זמן טיפול באחת</td><td>אנשים זמינים</td></tr></table>
<p><strong>ל-DB connections יש מגבלה שנייה.</strong> Erlang C יכול להגיד pool של 14 לכל instance, אבל 30 instances כפול 14 זה 420 connections, וזה יכול לעבור את ה-<code>max_connections</code> של ה-database או את נקודת ה-CPU האופטימלית שלו. אז הפתרון הוא pooler משותף או פחות instances וגדולים יותר (שוב אפקט ה-pooling), לא pool קטן יותר שנכנס לתור.</p>
<p><strong>Replicas וה-HPA.</strong> ה-HPA מכוון ל-utilization (<a href="#/lesson/k8s-autoscaling">k8s-autoscaling</a>), והשיעור הזה אומר לך איזה יעד נכון: שירות עם a = 10 צריך יעד של בערך 60-70%, ושירות עם a = 200 יכול לכוון ל-85-90% עם אותה המתנה. הגדלת ה-pool עוזרת רק כל עוד גם ה-backend גדל (<a href="#/lesson/math-scaling-laws">math-scaling-laws</a>).</p>
<p><strong>אנשים.</strong> 3 הפרעות בשעה שלוקחות 30 דקות כל אחת זה a = 1.5. עם 2 אנשים, 64% מההפרעות מחכות וההמתנה הממוצעת היא 39 דקות. עם 3 אנשים זה 24% ו-4.7 דקות. זה החשבון שמאחורי רוטציה ייעודית להפרעות.</p>`
      }
    },
    {
      h: { en: "Assumptions, and when they break", he: "ההנחות, ומתי הן נשברות" },
      body: {
        en: `<p>Erlang C assumes Poisson arrivals, exponential service times, one shared queue, no timeouts and no retries. Production breaks all of them; the direction is almost always "worse than Erlang C":</p>
<ul><li><strong>Bursty arrivals</strong> (batch jobs, cron at :00, retries after an outage) and <strong>heavy-tail service</strong> (most requests take 20 ms, a few take 2 s). A standard correction (Allen-Cunneen) scales the wait by the variability of both:
<pre>W_q(real) ≈ W_q(M/M/c) × (Ca² + Cs²) / 2
Ca², Cs² = squared coefficient of variation (variance / mean²); exponential = 1

c = 12, heavy-tail service Cs² = 4, Poisson arrivals Ca² = 1:
11.2 ms × (1 + 4) / 2 = 28 ms</pre></li>
<li><strong>Timeouts and retries</strong> turn waiting into more arrivals: requests that wait too long get retried and λ rises exactly when you're short. Size so that P(wait &gt; timeout) is tiny, and cap retries.</li>
<li><strong>Per-hour peaks.</strong> Use λ at the busiest 5-15 minutes, not the daily average (the peak factor from <a href="#/lesson/math-napkin-estimation">math-napkin-estimation</a>).</li></ul>
<p>Use Erlang C as the floor and the first guess, then <strong>measure</strong>: queue wait time (HikariCP's pending threads, pgbouncer's <code>cl_waiting</code>, Celery queue latency), not just utilization, and validate with a load test at peak λ (<a href="#/lesson/rel-capacity-planning">rel-capacity-planning</a>).</p>`,
        he: `<p>Erlang C מניח הגעות Poisson, זמני שירות אקספוננציאליים, תור משותף אחד, בלי timeouts ובלי retries. פרודקשן שובר את כולן, והכיוון כמעט תמיד הוא "גרוע יותר מ-Erlang C":</p>
<ul><li><strong>הגעות ב-bursts</strong> (batch jobs, cron בדקה 00, retries אחרי תקלה) ו<strong>זמני שירות עם זנב כבד</strong> (רוב הבקשות לוקחות 20 ms, מעטות לוקחות 2 s). תיקון סטנדרטי (Allen-Cunneen) מכפיל את ההמתנה לפי השונות של שניהם:
<pre>W_q(real) ≈ W_q(M/M/c) × (Ca² + Cs²) / 2
Ca², Cs² = squared coefficient of variation (variance / mean²); exponential = 1

c = 12, heavy-tail service Cs² = 4, Poisson arrivals Ca² = 1:
11.2 ms × (1 + 4) / 2 = 28 ms</pre></li>
<li><strong>Timeouts ו-retries</strong> הופכים המתנה לעוד הגעות: בקשות שמחכות יותר מדי נשלחות שוב, ו-λ עולה בדיוק כשחסרים לך workers. תתכנן כך ש-<code>P(wait &gt; timeout)</code> יהיה זעיר, ותגביל retries.</li>
<li><strong>שיאים בתוך השעה.</strong> תשתמש ב-λ של 5-15 הדקות העמוסות ביותר, לא בממוצע היומי (ה-peak factor מ-<a href="#/lesson/math-napkin-estimation">math-napkin-estimation</a>).</li></ul>
<p>תשתמש ב-Erlang C כרצפה וכניחוש ראשון, ואז <strong>תמדוד</strong>: זמן המתנה בתור (pending threads ב-HikariCP, <code>cl_waiting</code> ב-pgbouncer, queue latency ב-Celery), לא רק utilization, ותאמת עם load test ב-λ של שיא (<a href="#/lesson/rel-capacity-planning">rel-capacity-planning</a>).</p>`
      }
    }
  ],
  diagram: `λ = 200 req/s ──► [ one shared queue ] ──► c workers, each S = 50 ms (μ = 20/s)

a = λ × S = 10 Erlangs        ρ = a / c
Erlang C:   c = 11 → 68% wait   W = 84 ms
            c = 12 → 45% wait   W = 61 ms
            c = 14 → 17% wait   W = 52 ms
            c = 16 →  6% wait   W = 50.5 ms
rule of thumb:  c ≈ a + β√a    (β=1 → ~20% wait, β=2 → ~3% wait, any scale)
one pool of 20  beats  two pools of 10   (3.2 ms vs 10.2 ms at 80%)`,
  handsOn: [
    {
      cmd: `python3 -c "import math; a, mu, lam = 10, 20, 200; ec = lambda a, c: (t := a**c/math.factorial(c)*c/(c-a)) / (sum(a**k/math.factorial(k) for k in range(c)) + t); [print(c, f'{a/c:.0%}', f'{ec(a,c):.3f}', f'{ec(a,c)/(c*mu-lam)*1000:.1f} ms') for c in range(11, 19)]"`,
      what: { en: "The Erlang C table as a one-liner (Python 3.8+). Set a = λ × S, mu = 1/S and lam = λ for your own pool.", he: "טבלת Erlang C בשורה אחת (Python 3.8 ומעלה). תציב a = λ × S, mu = 1/S ו-lam = λ בשביל ה-pool שלך." }
    },
    {
      cmd: `sum(rate(http_server_request_duration_seconds_sum[5m])) / count(up{job="api"} == 1)`,
      what: { en: "PromQL: offered load in Erlangs per instance (average requests in service). Compare it with the thread or worker count per instance to get ρ.", he: "PromQL: העומס המוצע ב-Erlangs לכל instance (מספר הבקשות הממוצע שבטיפול). תשווה למספר ה-threads או ה-workers לכל instance ותקבל את ρ." }
    },
    {
      cmd: `psql -h pgbouncer -p 6432 -U admin pgbouncer -c 'SHOW POOLS;'`,
      what: { en: "In pgbouncer, cl_active vs cl_waiting and maxwait show the real P_wait and wait for a connection pool. maxwait above zero at normal load means the pool is too small or S is longer than you think.", he: "ב-pgbouncer, היחס בין cl_active ל-cl_waiting ו-maxwait מראים את ה-P_wait וההמתנה האמיתיים של ה-connection pool. maxwait מעל אפס בעומס רגיל אומר שה-pool קטן מדי או ש-S ארוך ממה שאתה חושב." }
    },
    {
      cmd: `celery -A proj inspect active | grep -c "'id'"; celery -A proj inspect stats | grep -E 'max-concurrency|"total"'`,
      what: { en: "Busy Celery workers right now versus configured concurrency. Sample it at peak: busy / concurrency is ρ, and a backlog that grows at ρ near 100% means c ≤ a.", he: "כמה workers של Celery עסוקים עכשיו לעומת ה-concurrency שהוגדר. תדגום את זה בשיא: עסוקים חלקי concurrency זה ρ, ו-backlog שגדל כש-ρ קרוב ל-100% אומר ש-<code>c ≤ a</code>." }
    }
  ],
  mnemonic: {
    en: "\"Little gives the floor, Erlang gives the wait, the square root gives the spare.\" a = λS, then c ≈ a + 2√a for ~3% waiting.",
    he: "\"Little נותן את הרצפה, Erlang נותן את ההמתנה, השורש נותן את הרזרבה.\" a = λS, ואז <code>c ≈ a + 2√a</code> בשביל בערך 3% שמחכים."
  },
  pitfalls: [
    { en: "Setting the pool size to λ × S. That is 100% utilization: the queue grows until timeouts. You always need c above a, and the smaller a is, the bigger the relative margin.", he: "לקבוע את גודל ה-pool ל-λ × S. זה 100% utilization: התור גדל עד שמגיעים ל-timeouts. תמיד צריך c מעל a, וככל ש-a קטן יותר, המרווח היחסי צריך להיות גדול יותר." },
    { en: "Applying one utilization target to every service. A small pool at 85% has most requests waiting; a 1,000-worker pool at 85% is wasting capacity. Size by wait, not by a fixed percentage.", he: "להחיל יעד utilization אחד על כל השירותים. Pool קטן על 85% גורם לרוב הבקשות לחכות, ו-pool של 1,000 workers על 85% מבזבז קיבולת. תתכנן לפי המתנה, לא לפי אחוז קבוע." },
    { en: "Splitting one pool into many small ones (per module, per Pod, per tenant) without resizing. Each piece needs its own spare capacity, so the total has to grow or the waits jump.", he: "לפצל pool אחד להרבה קטנים (לכל מודול, לכל Pod, לכל tenant) בלי לחשב מחדש. כל חלק צריך רזרבה משלו, אז הסך הכל חייב לגדול, אחרת ההמתנות קופצות." },
    { en: "Trusting Erlang C with bursty traffic or heavy-tail service times. The real wait is higher, often 2-3x; correct for variability, keep headroom, and measure the queue wait directly.", he: "לסמוך על Erlang C עם תעבורה ב-bursts או זמני שירות עם זנב כבד. ההמתנה האמיתית גבוהה יותר, הרבה פעמים פי 2-3. תתקן לפי השונות, תשאיר headroom, ותמדוד את ההמתנה בתור ישירות." }
  ],
  interview: [
    {
      q: { en: "A service gets 400 req/s and each request holds a DB connection for 25 ms. How big should the connection pool be?", he: "שירות מקבל 400 req/s וכל בקשה מחזיקה connection ל-DB למשך 25 ms. כמה גדול צריך להיות ה-connection pool?" },
      a: { en: "Offered load a = 400 × 0.025 = 10 Erlangs, so 10 connections are busy on average and 10 is a guaranteed queue. Square-root staffing with β = 2 gives 10 + 2 × √10 ≈ 16, where only ~3-6% of checkouts wait, versus ~45% at 12. I'd check that 16 × instances fits under the database's max_connections, then watch pending/waiting metrics at peak and adjust.", he: "העומס המוצע הוא <code>a = 400 × 0.025 = 10</code> Erlangs, אז 10 connections עסוקים בממוצע, ו-10 זה תור מובטח. איוש לפי שורש עם β = 2 נותן <code>10 + 2 × √10 ≈ 16</code>, ושם רק בערך 3-6% מה-checkouts מחכים, לעומת בערך 45% עם 12. הייתי בודק ש-16 כפול מספר ה-instances נכנס מתחת ל-max_connections של ה-database, ואז עוקב אחרי ה-metrics של pending ו-waiting בשיא ומכוונן." }
    },
    {
      q: { en: "Why can a large service run at 90% utilization with low latency while a small one can't?", he: "למה שירות גדול יכול לרוץ על 90% utilization עם latency נמוך ושירות קטן לא?" },
      a: { en: "The spare capacity needed for a given wait grows like √a, not a. For ~20% of requests waiting, 10 Erlangs needs 14 workers (71%) but 1,000 Erlangs needs 1,032 (97%). With many servers sharing one queue, random bursts average out and an idle server is almost always available. Small pools don't get that pooling effect, so they need proportionally more headroom.", he: "הרזרבה שצריך בשביל המתנה נתונה גדלה כמו <code>√a</code>, לא כמו a. בשביל בערך 20% שמחכים, 10 Erlangs צריכים 14 workers (71%), אבל 1,000 Erlangs צריכים 1,032 (97%). כשהרבה שרתים חולקים תור אחד, ה-bursts האקראיים מתמצעים ותמיד כמעט יש שרת פנוי. Pools קטנים לא נהנים מאפקט ה-pooling, אז הם צריכים יחסית יותר headroom." }
    },
    {
      q: { en: "When would you not trust an Erlang C result?", he: "מתי לא היית סומך על תוצאה של Erlang C?" },
      a: { en: "When arrivals are bursty (cron, batch, retry storms), when service times are heavy-tailed or bimodal, when the queue isn't shared (per-Pod queues with random routing), or when timeouts and retries feed waiting requests back in as new arrivals. All of these make real waits longer. I'd apply a variability correction like (Ca² + Cs²) / 2, add headroom, and confirm with a load test and the pool's own wait metrics.", he: "כשההגעות ב-bursts (cron, batch, סופות retry), כשזמני השירות עם זנב כבד או דו-שיאיים, כשהתור לא משותף (תורים לכל Pod עם ניתוב אקראי), או כש-timeouts ו-retries מחזירים בקשות שחיכו כהגעות חדשות. כל אלה מאריכים את ההמתנה האמיתית. הייתי מוסיף תיקון שונות כמו <code>(Ca² + Cs²) / 2</code>, משאיר headroom, ומאמת עם load test ועם ה-metrics של ההמתנה ב-pool עצמו." }
    }
  ],
  quiz: [
    {
      q: { en: "300 jobs/s arrive, each takes 40 ms of a worker. What is the offered load?", he: "מגיעים 300 jobs לשנייה, וכל אחד תופס worker למשך 40 ms. מה העומס המוצע?" },
      options: [
        { en: "7.5 Erlangs", he: "7.5 Erlangs" },
        { en: "300 Erlangs", he: "300 Erlangs" },
        { en: "40 Erlangs", he: "40 Erlangs" },
        { en: "12 Erlangs", he: "12 Erlangs" }
      ],
      answer: 3,
      explain: { en: "a = λ × S = 300 × 0.040 = 12. On average 12 workers are busy, so you need more than 12 for the queue to stay stable.", he: "<code>a = λ × S = 300 × 0.040 = 12</code>. בממוצע 12 workers עסוקים, אז צריך יותר מ-12 כדי שהתור יישאר יציב." }
    },
    {
      q: { en: "a = 10 Erlangs. With 11 workers, about what share of requests has to wait?", he: "a = 10 Erlangs. עם 11 workers, בערך איזה חלק מהבקשות צריך לחכות?" },
      options: [
        { en: "About 9%, since utilization is 91%", he: "בערך 9%, כי ה-utilization הוא 91%" },
        { en: "About 68%", he: "בערך 68%" },
        { en: "Almost none, there is a spare worker", he: "כמעט אף אחת, יש worker פנוי" },
        { en: "100%, the queue is unstable", he: "100%, התור לא יציב" }
      ],
      answer: 1,
      explain: { en: "Erlang C with a = 10, c = 11 gives P_wait ≈ 0.682. One spare worker keeps the queue stable, but most requests still find all workers busy; the mean wait is 34 ms on a 50 ms service time.", he: "Erlang C עם a = 10 ו-c = 11 נותן <code>P_wait ≈ 0.682</code>. Worker אחד עודף שומר על תור יציב, אבל רוב הבקשות עדיין מוצאות את כל ה-workers עסוקים, וההמתנה הממוצעת היא 34 ms על זמן שירות של 50 ms." }
    },
    {
      q: { en: "Using c ≈ a + β√a with β = 2, how many workers for a = 100?", he: "לפי <code>c ≈ a + β√a</code> עם β = 2, כמה workers צריך ל-a = 100?" },
      options: [
        { en: "120", he: "120" },
        { en: "200", he: "200" },
        { en: "102", he: "102" },
        { en: "143", he: "143" }
      ],
      answer: 0,
      explain: { en: "100 + 2 × √100 = 100 + 20 = 120, about 83% utilization with ~3% of requests waiting. 143 would be the \"keep it at 70%\" rule, which over-provisions a pool this size.", he: "<code>100 + 2 × √100 = 100 + 20 = 120</code>, בערך 83% utilization עם בערך 3% מהבקשות שמחכות. 143 זה הכלל של \"תשאיר על 70%\", שנותן יותר מדי ל-pool בגודל הזה." }
    },
    {
      q: { en: "20 workers at 80% load. Which setup gives the lowest mean wait?", he: "20 workers בעומס של 80%. איזה מבנה נותן את ההמתנה הממוצעת הנמוכה ביותר?" },
      options: [
        { en: "Two pools of 10, traffic split evenly", he: "שני pools של 10, התעבורה מחולקת שווה" },
        { en: "Four pools of 5, traffic split evenly", he: "ארבעה pools של 5, התעבורה מחולקת שווה" },
        { en: "One pool of 20 with one shared queue", he: "Pool אחד של 20 עם תור משותף אחד" },
        { en: "They are all the same, the utilization is the same", he: "כולם אותו דבר, ה-utilization זהה" }
      ],
      answer: 2,
      explain: { en: "The pooling effect: one shared queue never leaves a request waiting while a worker elsewhere is idle. At a = 16: one pool of 20 waits 3.2 ms on average, two pools of 10 wait 10.2 ms, and smaller pools are worse still.", he: "אפקט ה-pooling: תור משותף אחד אף פעם לא משאיר בקשה מחכה בזמן ש-worker במקום אחר בטל. ב-a = 16: pool אחד של 20 מחכה בממוצע 3.2 ms, שני pools של 10 מחכים 10.2 ms, ו-pools קטנים יותר גרועים עוד יותר." }
    }
  ],
  related: ["perf-throughput-capacity-latency", "staff-queueing-tail-latency", "rel-capacity-planning", "math-scaling-laws", "k8s-autoscaling", "math-napkin-estimation"]
});
