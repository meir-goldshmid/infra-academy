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
  intro: {
    en: `<p>After a deploy, the cache hit ratio drops from 99% to 97%. In the channel somebody writes "only 2%, we'll look at it tomorrow". Twenty minutes later the database is at 100% CPU, and nobody connects the two events.</p>
<p>They are the same event. With caches, the numbers people quote hide the numbers that hurt, and a few lines of arithmetic bring them out. By the end you'll be able to say how much load a hit ratio really leaves for the database, how much RAM a cache needs, which keys will never get a hit, and what happens in the minute after somebody flushes everything.</p>`,
    he: `<p>אחרי deploy, ה-hit ratio של ה-cache יורד מ-99% ל-97%. בערוץ מישהו כותב "רק 2%, נסתכל על זה מחר". אחרי עשרים דקות ה-database על 100% CPU, ואף אחד לא מחבר בין שני האירועים.</p>
<p>זה אותו אירוע. ב-caches, המספרים שמצטטים מסתירים את המספרים שכואבים, וכמה שורות של חשבון מוציאות אותם לאור. בסוף השיעור תדע לומר כמה עומס hit ratio מסוים באמת משאיר ל-database, כמה RAM צריך cache, אילו keys אף פעם לא יקבלו hit, ומה קורה בדקה שאחרי שמישהו מוחק הכל.</p>`
  },
  analogy: {
    en: "A bakery with a display counter and a kitchen in the back. The counter (cache) holds the few breads that most customers ask for; the kitchen (origin) only bakes what the counter runs out of. The kitchen was staffed for the few customers the counter can't serve. If someone clears the counter at 8 a.m., every customer walks into the kitchen at once, and the kitchen that handled 1 in 100 customers now gets all 100.",
    he: "מאפייה עם דלפק תצוגה ומטבח מאחור. הדלפק (cache) מחזיק את מעט הלחמים שרוב הלקוחות מבקשים, והמטבח (origin) אופה רק את מה שנגמר בדלפק. את המטבח איישו בשביל המעטים שהדלפק לא משרת. אם מישהו מרוקן את הדלפק בשמונה בבוקר, כל הלקוחות נכנסים למטבח בבת אחת, והמטבח שטיפל בלקוח אחד מכל 100 מקבל עכשיו את כל ה-100."
  },
  sections: [
    {
      h: { en: "The miss ratio is the number that matters", he: "ה-miss ratio הוא המספר שחשוב" },
      body: {
        en: `<p>Start with two short formulas. Here h is the hit ratio, and the origin is whatever stands behind the cache, usually a database (the full table is in <a href="#/lesson/arch-caching">Caching</a>):</p>
<pre>effective latency = h × t_hit + (1 − h) × t_miss
origin load       = (1 − h) × traffic</pre>
<p>The load on the origin depends only on (1 − h), the <strong>miss ratio</strong>. So talk about misses, not hits. "90% → 99%" sounds like a 10% improvement. In misses it's 10% → 1%, so the origin gets <strong>10x</strong> less traffic, and 99% → 99.9% is another 10x. Here it is at 20,000 req/s. Compare the third column with the last one:</p>
<table><tr><th>Hit ratio</th><th>Miss ratio</th><th>Origin req/s</th><th>Mean latency (1 ms hit, 51 ms miss)</th></tr>
<tr><td>90%</td><td>10%</td><td>2,000</td><td>6.0 ms</td></tr>
<tr><td>99%</td><td>1%</td><td>200</td><td>1.5 ms</td></tr>
<tr><td>99.9%</td><td>0.1%</td><td>20</td><td>1.05 ms</td></tr></table>
<p>The mean in the last column comes from the first formula:</p>
<pre>0.90 × 1 + 0.10 × 51 = 0.9 + 5.1  = 6.0 ms
0.99 × 1 + 0.01 × 51 = 0.99 + 0.51 = 1.5 ms</pre>
<p>From 99% up, the mean almost stops moving, while the origin load keeps dropping tenfold. That's why a dashboard with only the mean will not warn you.</p>
<p><strong>The tail sees the misses first.</strong> If the miss ratio is above 1%, then more than 1% of the requests take the slow path, so the p99 <em>is</em> a miss. At a 98% hit ratio the mean is 2 ms, but the p99 is about 51 ms. At 99.5% the p99 drops to the hit latency, and the misses move to the p99.9. When you see a great mean and an ugly p99, compare the miss ratio with the percentile before you look anywhere else (how percentiles behave: <a href="#/lesson/math-statistics-for-metrics">statistics for metrics</a>).</p>
<p>A hit ratio of 99% sounds like you need to keep almost everything in memory. Luckily, you don't.</p>`,
        he: `<p>נתחיל משתי נוסחאות קצרות. h הוא ה-hit ratio, וה-origin הוא מה שעומד מאחורי ה-cache, בדרך כלל database (הטבלה המלאה בשיעור על <a href="#/lesson/arch-caching">caching בארכיטקטורה</a>):</p>
<pre>effective latency = h × t_hit + (1 − h) × t_miss
origin load       = (1 − h) × traffic</pre>
<p>העומס על ה-origin תלוי רק ב-<code>(1 − h)</code>, כלומר ב-<strong>miss ratio</strong>. לכן דבר על misses, לא על hits. מעבר מ-90% ל-99% נשמע כמו שיפור של 10%. ב-misses זה ירידה מ-10% ל-1%, כך שה-origin מקבל פי <strong>10</strong> פחות תעבורה, ומעבר מ-99% ל-99.9% הוא עוד פי 10. ככה זה נראה ב-20,000 req/s. השווה את העמודה השלישית לאחרונה:</p>
<table><tr><th>Hit ratio</th><th>Miss ratio</th><th>בקשות לשנייה ב-origin</th><th>Latency ממוצע (hit של 1 ms, miss של 51 ms)</th></tr>
<tr><td>90%</td><td>10%</td><td>2,000</td><td>6.0 ms</td></tr>
<tr><td>99%</td><td>1%</td><td>200</td><td>1.5 ms</td></tr>
<tr><td>99.9%</td><td>0.1%</td><td>20</td><td>1.05 ms</td></tr></table>
<p>הממוצע בעמודה האחרונה מגיע מהנוסחה הראשונה:</p>
<pre>0.90 × 1 + 0.10 × 51 = 0.9 + 5.1  = 6.0 ms
0.99 × 1 + 0.01 × 51 = 0.99 + 0.51 = 1.5 ms</pre>
<p>מ-99% ומעלה הממוצע כמעט מפסיק לזוז, והעומס על ה-origin ממשיך לרדת פי עשרה בכל פעם. לכן dashboard שמציג רק ממוצע לא יזהיר אותך.</p>
<p><strong>הזנב רואה את ה-misses ראשון.</strong> אם ה-miss ratio מעל 1%, אז יותר מ-1% מהבקשות עוברות במסלול האיטי, ולכן ה-p99 <em>הוא</em> miss. כשה-hit ratio הוא 98% הממוצע הוא 2 ms, אבל ה-p99 הוא בערך 51 ms. ב-99.5% ה-p99 יורד ל-latency של hit, וה-misses עוברים ל-p99.9. כשאתה רואה ממוצע מצוין ו-p99 מכוער, השווה את ה-miss ratio לאחוזון לפני שאתה מחפש בכל מקום אחר (איך אחוזונים מתנהגים: <a href="#/lesson/math-statistics-for-metrics">סטטיסטיקה למטריקות</a>).</p>
<p>כשה-hit ratio הוא 99%, זה נשמע כאילו צריך להחזיק כמעט הכל בזיכרון. למזלנו, לא צריך.</p>`
      }
    },
    {
      h: { en: "Skewed popularity: why a small cache catches most hits", he: "פופולריות מוטה: למה cache קטן תופס את רוב ה-hits" },
      body: {
        en: `<p>Real traffic is rarely uniform. Product pages, user profiles, API keys and CDN objects usually follow a <strong>Zipf-like</strong> curve: the k-th most popular key gets traffic proportional to <code>1 / k^s</code>. The exponent s says how skewed the traffic is, and a higher s means more traffic on fewer keys.</p>
<p>How much does a small cache catch then? Take 1,000,000 keys and a cache that holds exactly the most popular ones. Each cell is the share of requests they receive. Look down the column of the top 1%:</p>
<table><tr><th>Skew s</th><th>Top 0.1% (1k keys)</th><th>Top 1% (10k keys)</th><th>Top 10% (100k keys)</th></tr>
<tr><td>0.7</td><td>11%</td><td>24%</td><td>49%</td></tr>
<tr><td>0.8</td><td>21%</td><td>36%</td><td>61%</td></tr>
<tr><td>1.0</td><td>52%</td><td>68%</td><td>84%</td></tr>
<tr><td>1.2</td><td>82%</td><td>91%</td><td>97%</td></tr></table>
<p>With s = 1.0, one percent of the keys brings 68% of the requests. You can compute this table yourself with the snippet in hands-on. Treat the numbers as rough and ideal: they depend on s and on the number of keys, and a real LRU or LFU cache only approximates "holds the top keys". Two lessons hold for any skew:</p>
<ul><li><strong>Diminishing returns.</strong> At s = 1.0, 10x the memory (1% → 10% of keys) buys 68% → 84%. The next 10x buys the rest of the long tail, which is mostly keys that are rarely read.</li>
<li><strong>Measure your own s.</strong> Sample a few minutes of key accesses (access logs, <code>redis-cli --hotkeys</code> with an LFU policy, CDN logs), sort by count, and see what share the top 1% and 10% get. That table, not a guess, tells you how big the cache has to be.</li></ul>
<p>Low skew, with s below about 0.8, is typical of search queries, unique URLs and per-user feeds. A cache helps there far less than people hope. That's the moment to cache a smaller piece, such as the shared sub-results, instead of the whole response.</p>
<p>So you know how many keys to keep. How many gigabytes is that?</p>`,
        he: `<p>תעבורה אמיתית כמעט אף פעם לא אחידה. דפי מוצר, פרופילים של משתמשים, API keys ואובייקטים ב-CDN נראים בדרך כלל כמו עקומת <strong>Zipf</strong>: ה-key שנמצא במקום ה-k בפופולריות מקבל תעבורה ביחס ל-<code>1 / k^s</code>. המעריך s אומר כמה התעבורה מוטה, ו-s גבוה יותר פירושו יותר תעבורה על פחות keys.</p>
<p>אז כמה תופס cache קטן? ניקח 1,000,000 keys ו-cache שמחזיק בדיוק את הפופולריים ביותר. כל תא הוא החלק מהבקשות שהם מקבלים. רד עם העין לאורך העמודה של ה-1% העליון:</p>
<table><tr><th>Skew s</th><th>Top 0.1% (1k keys)</th><th>Top 1% (10k keys)</th><th>Top 10% (100k keys)</th></tr>
<tr><td>0.7</td><td>11%</td><td>24%</td><td>49%</td></tr>
<tr><td>0.8</td><td>21%</td><td>36%</td><td>61%</td></tr>
<tr><td>1.0</td><td>52%</td><td>68%</td><td>84%</td></tr>
<tr><td>1.2</td><td>82%</td><td>91%</td><td>97%</td></tr></table>
<p>עם s = 1.0, אחוז אחד מה-keys מביא 68% מהבקשות. אפשר לחשב את הטבלה לבד עם הקטע שב-hands-on. התייחס למספרים כאל הערכה גסה ואידיאלית: הם תלויים ב-s ובמספר ה-keys, ו-cache אמיתי של LRU או LFU רק מתקרב ל"מחזיק את ה-keys המובילים". שני דברים נכונים בכל הטיה:</p>
<ul><li><strong>תשואה פוחתת.</strong> עם s = 1.0, פי 10 זיכרון (מ-1% ל-10% מה-keys) קונה עלייה מ-68% ל-84%. פי 10 הבא קונה את שאר הזנב הארוך, שהוא ברובו keys שכמעט לא קוראים.</li>
<li><strong>מדוד את ה-s שלך.</strong> דגום כמה דקות של גישות ל-keys (לוגים של גישה, <code>redis-cli --hotkeys</code> עם מדיניות LFU, לוגים של CDN), מיין לפי כמות, ובדוק איזה חלק מקבלים ה-1% וה-10% העליונים. הטבלה הזאת, ולא ניחוש, אומרת לך כמה גדול ה-cache צריך להיות.</li></ul>
<p>הטיה נמוכה, עם s מתחת ל-0.8 בערך, אופיינית לשאילתות חיפוש, ל-URLs ייחודיים ול-feeds אישיים. שם cache עוזר הרבה פחות ממה שמקווים. זה הזמן לשמור חתיכה קטנה יותר, כמו תוצאות ביניים משותפות, במקום את התשובה כולה.</p>
<p>אתה כבר יודע כמה keys להחזיק. כמה ג'יגה זה?</p>`
      }
    },
    {
      h: { en: "Working set sizing: how much RAM", he: "גודל ה-working set: כמה RAM צריך" },
      body: {
        en: `<p>The amount of memory is the number of keys times what each one really costs, plus some waste:</p>
<pre>memory ≈ keys × (avg key size + avg value size + per-key overhead) × fragmentation</pre>
<p>The part people forget is the per-key overhead. In Redis it includes a hash table entry, an object header, string headers, an extra entry when the key has a TTL, and allocator rounding: roughly <strong>50-90 bytes</strong>. It depends on the version and the encoding, so measure a sample with <code>MEMORY USAGE</code>. Now size a cache of 10 million session-like keys, with 40 B keys and 500 B values, and watch it grow at each line:</p>
<pre>10,000,000 × (40 + 500 + 70) B = 6.1 GB of data
× 1.3 (fragmentation + slack)   ≈ 7.9 GB  → maxmemory ~8 GB
keep maxmemory ≤ ~75% of RAM    → 8 / 0.75 ≈ 10.7 GB → a ~13 GB node</pre>
<p>6.1 GB of data ended up as a 13 GB node. The 75% in the last line leaves room for things that live outside your data: replication buffers, client output buffers, and the copy-on-write pages when Redis forks for persistence. Managed Redis does the same (ElastiCache reserves 25% of memory by default). Check <code>mem_fragmentation_ratio</code> in <code>INFO memory</code>; 1.0-1.5 is normal.</p>
<p><strong>With small values, the overhead is the cache.</strong> If the values are 50 B, the same 10M keys take 10M × 160 B = 1.6 GB, and 44% of that is overhead. The classic fix, from the Redis memory optimization docs, is to pack many small fields into one hash, which Redis stores compactly while it stays small.</p>
<p><strong>And you don't have to fit everything.</strong> Go back to the skew table: at s = 1.0, a cache that fits 10% of the keys gets about 84% of the requests. Size for the hit ratio you need, and let eviction (<a href="#/lesson/redis-deep">Redis in Depth</a>) handle the tail.</p>
<p>Suppose you have enough RAM for everything. Is every key a hit now? No, because keys also expire.</p>`,
        he: `<p>כמות הזיכרון היא מספר ה-keys כפול מה שכל אחד באמת עולה, ועוד קצת בזבוז:</p>
<pre>memory ≈ keys × (avg key size + avg value size + per-key overhead) × fragmentation</pre>
<p>החלק ששוכחים הוא ה-overhead של כל key. ב-Redis הוא כולל רשומה ב-hash table, את ה-header של האובייקט, את ה-headers של המחרוזות, עוד רשומה כשיש ל-key TTL, ועיגולים של ה-allocator: בערך <strong>50 עד 90 bytes</strong>. זה תלוי בגרסה ובקידוד, אז מדוד דגימה עם <code>MEMORY USAGE</code>. עכשיו נחשב cache של 10 מיליון keys בסגנון session, עם keys של 40 B ו-values של 500 B. שים לב איך הוא גדל בכל שורה:</p>
<pre>10,000,000 × (40 + 500 + 70) B = 6.1 GB of data
× 1.3 (fragmentation + slack)   ≈ 7.9 GB  → maxmemory ~8 GB
keep maxmemory ≤ ~75% of RAM    → 8 / 0.75 ≈ 10.7 GB → a ~13 GB node</pre>
<p>6.1 GB של דאטה הפכו ל-node של 13 GB. ה-75% בשורה האחרונה משאירים מקום לדברים שיושבים מחוץ לדאטה שלך: ה-buffers של ה-replication, ה-output buffers של ה-clients, ודפי copy-on-write כש-Redis עושה fork בשביל persistence. גם Redis מנוהל עושה את זה (ElastiCache שומר 25% מהזיכרון כברירת מחדל). בדוק את <code>mem_fragmentation_ratio</code> בתוך <code>INFO memory</code>. ערך של 1.0 עד 1.5 הוא נורמלי.</p>
<p><strong>כשה-values קטנים, ה-overhead הוא ה-cache.</strong> אם ה-values הם 50 B, אותם 10M keys תופסים <code>10M × 160 B = 1.6 GB</code>, ו-44% מזה הוא overhead. התיקון הקלאסי, מהתיעוד של Redis על חיסכון בזיכרון, הוא לארוז הרבה שדות קטנים ב-hash אחד, ש-Redis שומר בצורה דחוסה כל עוד הוא קטן.</p>
<p><strong>וגם לא חייבים להכניס הכל.</strong> חזור לטבלת ההטיה: כש-s הוא 1.0, מספיק cache שמכיל 10% מה-keys כדי לקבל בערך 84% מהבקשות. תכנן לפי ה-hit ratio שאתה צריך, ותן ל-eviction (<a href="#/lesson/redis-deep">Redis לעומק</a>) לטפל בזנב.</p>
<p>נניח שיש מספיק RAM להכל. האם עכשיו כל key הוא hit? לא, כי keys גם פגים.</p>`
      }
    },
    {
      h: { en: "TTL: a key needs more than one request per TTL", he: "TTL: key צריך יותר מבקשה אחת בכל TTL" },
      body: {
        en: `<p>With expire-after-write, a key lives T seconds (its TTL) from the moment it was written. Every such window starts with one miss, and then every request until the expiry is a hit. If the key gets r requests per second, arriving at random, then:</p>
<pre>per-key hit ratio ≈ r·T / (1 + r·T)</pre>
<p>r·T is simply the number of requests expected in one TTL. Here are a few cases. Find the row where it becomes worth caching at all:</p>
<table><tr><th>Key traffic</th><th>TTL</th><th>r·T</th><th>Hit ratio</th></tr>
<tr><td>10 req/s</td><td>60 s</td><td>600</td><td>99.8%</td></tr>
<tr><td>1 req/s</td><td>60 s</td><td>60</td><td>98.4%</td></tr>
<tr><td>1 req/min</td><td>60 s</td><td>1</td><td>50%</td></tr>
<tr><td>1 req/min</td><td>300 s</td><td>5</td><td>83%</td></tr>
<tr><td>1 req/hour</td><td>300 s</td><td>0.08</td><td>8%</td></tr></table>
<p>So the cache size alone doesn't set the hit ratio: <strong>r·T</strong> must be well above 1. Hot keys hit with any TTL. The long tail, a request per hour, misses with any reasonable TTL, and a bigger cache won't fix it. Your global hit ratio is the average of this over all keys, weighted by traffic.</p>
<p>Why not just use a huge TTL? Because T is also the <strong>worst-case staleness</strong>: a key cached just before a write keeps the old value for up to T. For hot keys the miss rate per key is about <code>1/T</code>, so doubling T halves the misses and doubles the staleness. If staleness matters more than load, invalidate on write and keep a long TTL as a safety net (<a href="#/lesson/caching-deep">Caching in Depth</a> covers the invalidation races).</p>
<p>All of this describes a cache that is already full and warm. The bad day is when it isn't.</p>`,
        he: `<p>ב-expire-after-write, ל-key יש T שניות לחיות (ה-TTL שלו) מרגע שנכתב. כל חלון כזה מתחיל ב-miss אחד, ואז כל בקשה עד שהוא פג היא hit. אם ה-key מקבל r בקשות בשנייה, בזמנים אקראיים, אז:</p>
<pre>per-key hit ratio ≈ r·T / (1 + r·T)</pre>
<p>r·T הוא פשוט מספר הבקשות הצפוי בתוך TTL אחד. הנה כמה מקרים. מצא את השורה שבה בכלל מתחיל להשתלם לשמור ב-cache:</p>
<table><tr><th>תעבורה ל-key</th><th>TTL</th><th>r·T</th><th>Hit ratio</th></tr>
<tr><td>10 req/s</td><td>60 s</td><td>600</td><td>99.8%</td></tr>
<tr><td>1 req/s</td><td>60 s</td><td>60</td><td>98.4%</td></tr>
<tr><td>1 req/min</td><td>60 s</td><td>1</td><td>50%</td></tr>
<tr><td>1 req/min</td><td>300 s</td><td>5</td><td>83%</td></tr>
<tr><td>1 req/hour</td><td>300 s</td><td>0.08</td><td>8%</td></tr></table>
<p>כלומר גודל ה-cache לבדו לא קובע את ה-hit ratio: <strong>r·T</strong> צריך להיות הרבה מעל 1. keys חמים מקבלים hit עם כל TTL. הזנב הארוך, בקשה אחת בשעה, מפספס עם כל TTL סביר, ו-cache גדול יותר לא יתקן את זה. ה-hit ratio הכללי שלך הוא הממוצע של זה על כל ה-keys, במשקל התעבורה.</p>
<p>אז למה לא לקבוע TTL ענק? כי T הוא גם <strong>גיל הנתון במקרה הגרוע</strong>: key שנשמר ב-cache רגע לפני כתיבה ממשיך להחזיק את הערך הישן עד T שניות. ב-keys חמים קצב ה-misses לכל key הוא בערך <code>1/T</code>, ולכן הכפלה של T חותכת את ה-misses בחצי ומכפילה את הגיל. אם טריות חשובה לך יותר מהעומס, עשה invalidation בכל כתיבה, והשאר TTL ארוך כרשת ביטחון (<a href="#/lesson/caching-deep">caching לעומק</a> מסביר את ה-races של invalidation).</p>
<p>כל זה מתאר cache שכבר מלא וחם. היום הרע הוא כשהוא לא.</p>`
      }
    },
    {
      h: { en: "Cold start and flush: the stampede math", he: "Cold start ו-flush: החשבון של stampede" },
      body: {
        en: `<p>Your database was sized for the misses. Take 10,000 req/s at a 99% hit ratio: the database sees 100 q/s, and somebody generously gave it room for about 500 q/s. Now flush the cache, or fail over to an empty replica, or deploy a new key format. All three have the same effect:</p>
<pre>before: (1 − 0.99) × 10,000 = 100 q/s
after:  (1 − 0)    × 10,000 = 10,000 q/s   → 100x the usual load, 20x the capacity</pre>
<p>The database slows down, the misses time out, nothing gets written back to the cache, and the hit ratio can't recover on its own. This is a cache stampede. Three more calculations tell you how bad it can get, and what helps:</p>
<ul><li><strong>Hot key expiry.</strong> Take one key at 2,000 req/s that needs 200 ms to rebuild. Every request in those 200 ms misses too, so you get 2,000 × 0.2 = <strong>400 identical queries</strong>. Request coalescing (single-flight, a lock per key, or serve-stale-while-revalidate) turns them into 1.</li>
<li><strong>Synchronized TTLs.</strong> A nightly job writes 1,000,000 keys with TTL 3600 s, and they all expire almost together. With ±10% jitter they spread over 720 s, so 1,000,000 / 720 ≈ <strong>1,400 extra misses/s</strong> instead of a million at once.</li>
<li><strong>Warming.</strong> Load the top keys before you take traffic. At s = 1.0 the top 1% of keys hold about 68% of the hits, so the origin sees 10,000 × 0.32 = 3,200 q/s instead of 10,000. That's still too much for 500 q/s, so pair it with a gradual traffic ramp.</li></ul>
<blockquote>⚠️ Production tip: write the "cache gone" number into the capacity plan: <code>origin capacity ≥ traffic × (1 − h_warm)</code>, where h_warm is what your warm-up gets you. If that is beyond the origin, coalescing and a traffic ramp aren't optional. The coalescing patterns are in <a href="#/lesson/caching-deep">Caching in Depth</a>.</blockquote>
<p>So far there was one cache. A CDN has hundreds, and the arithmetic changes a little.</p>`,
        he: `<p>ה-database שלך תוכנן בשביל ה-misses. ניקח 10,000 req/s עם hit ratio של 99%: ה-database רואה 100 q/s, ומישהו נדיב נתן לו מקום לבערך 500 q/s. עכשיו עושים flush ל-cache, או failover ל-replica ריק, או deploy עם פורמט key חדש. לשלושתם אותה תוצאה:</p>
<pre>before: (1 − 0.99) × 10,000 = 100 q/s
after:  (1 − 0)    × 10,000 = 10,000 q/s   → 100x the usual load, 20x the capacity</pre>
<p>ה-database נעשה איטי, ה-misses נגמרים ב-timeout, שום דבר לא נכתב חזרה ל-cache, וה-hit ratio לא מצליח להתאושש לבד. זה cache stampede. עוד שלושה חישובים אומרים כמה זה יכול להיות רע, ומה עוזר:</p>
<ul><li><strong>key חם שפג.</strong> ניקח key אחד עם 2,000 req/s שלוקח 200 ms לבנות מחדש. כל בקשה בתוך ה-200 ms האלה היא גם miss, ומקבלים <code>2,000 × 0.2</code>, כלומר <strong>400 שאילתות זהות</strong>. Request coalescing (single-flight, או lock לכל key, או serve-stale-while-revalidate) הופך אותן לאחת.</li>
<li><strong>TTL מסונכרן.</strong> job לילי כותב 1,000,000 keys עם TTL של 3600 s, וכולם פגים כמעט יחד. עם jitter של ±10% הם מתפזרים על 720 s, אז <code>1,000,000 / 720</code> נותן בערך <strong>1,400 misses נוספים בשנייה</strong> במקום מיליון בבת אחת.</li>
<li><strong>חימום.</strong> טוענים את ה-keys המובילים לפני שמקבלים תעבורה. עם s = 1.0, ה-1% העליון של ה-keys מחזיק בערך 68% מה-hits, ולכן ה-origin רואה <code>10,000 × 0.32 = 3,200</code> q/s במקום 10,000. זה עדיין יותר מדי בשביל 500 q/s, אז משלבים עם העלאה הדרגתית של התעבורה.</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: כתוב בתוכנית הקיבולת את המספר של "ה-cache נעלם": <code>origin capacity ≥ traffic × (1 − h_warm)</code>, כש-h_warm הוא ה-hit ratio שהחימום נותן לך. אם זה מעבר ליכולת של ה-origin, אז coalescing והעלאה הדרגתית הם לא אופציה אלא חובה. הדפוסים של coalescing נמצאים ב-<a href="#/lesson/caching-deep">caching לעומק</a>.</blockquote>
<p>עד עכשיו היה cache אחד. ב-CDN יש מאות, והחשבון משתנה קצת.</p>`
      }
    },
    {
      h: { en: "CDN offload: every PoP misses on its own", he: "CDN offload: כל PoP מפספס בעצמו" },
      body: {
        en: `<p>A CDN is many caches, not one. Each PoP, a location of the CDN near the users, fetches each object from upstream at most about once per TTL, and it doesn't know what the others already have. So the worst-case load on the origin is multiplied by the number of PoPs. Compare the two lines:</p>
<pre>origin req/s ≤ PoPs × hot objects / TTL

no shield:   200 × 20,000 / 300 s ≈ 13,300 req/s
with shield:   1 × 20,000 / 300 s ≈     67 req/s</pre>
<p>The second line has a <strong>shield</strong> (origin shield, tiered cache, regional edge cache): one cache in front of the origin that all the PoPs go through. For the origin, 200 caches became one.</p>
<p>A shield also fixes the long tail, through the r·T rule. Take an object requested once an hour worldwide, with a 24 h TTL. At the shield r·T = 24, a 96% hit ratio. Split across 200 PoPs, each PoP sees r·T = 0.12, about 11%.</p>
<p>One last trap: there are two offload numbers, and the second one pays the bill:</p>
<pre>request offload = hits / requests
byte offload    = bytes served from cache / bytes served
origin egress   = (1 − byte offload) × bytes served
50 TB/month at 95% byte offload → 2.5 TB from origin; at 90% → 5 TB</pre>
<p>Large objects (video, installers, images) can miss while small ones hit, so a 98% request hit ratio can sit next to a 70% byte offload. The cache key and TTL tuning that move these numbers are in <a href="#/lesson/cdn-production">CDN in Production</a>.</p>
<p>Now go back to "only 2%". From 99% to 97%, the miss ratio went from 1% to 3%, so the database got three times its usual queries, and the p99 jumped to the miss latency. If the deploy changed the key format or the TTL, the sections above tell you what to check first.</p>
<p>The habit to keep: whenever someone says a hit ratio, subtract it from 100 before you answer. To turn these numbers into code and safe invalidation, continue with <a href="#/lesson/caching-deep">caching in depth</a>.</p>`,
        he: `<p>CDN הוא הרבה caches, לא אחד. כל PoP, נקודה של ה-CDN שקרובה למשתמשים, מביא כל אובייקט מה-origin לכל היותר פעם אחת בערך בכל TTL, והוא לא יודע מה כבר יש לאחרים. לכן העומס על ה-origin במקרה הגרוע מוכפל במספר ה-PoPs. השווה בין שתי השורות:</p>
<pre>origin req/s ≤ PoPs × hot objects / TTL

no shield:   200 × 20,000 / 300 s ≈ 13,300 req/s
with shield:   1 × 20,000 / 300 s ≈     67 req/s</pre>
<p>בשורה השנייה יש <strong>shield</strong> (נקרא גם origin shield, tiered cache או regional edge cache): cache אחד לפני ה-origin, שכל ה-PoPs עוברים דרכו. מבחינת ה-origin, כל 200 ה-caches הפכו לאחד.</p>
<p>ה-shield מתקן גם את הזנב הארוך, לפי הכלל של r·T. ניקח אובייקט שמבקשים פעם בשעה בכל העולם, עם TTL של 24 שעות. ב-shield מקבלים r·T = 24, שזה hit ratio של 96%. כשמפצלים את זה בין 200 PoPs, כל PoP רואה r·T = 0.12, ובערך 11%.</p>
<p>ומלכודת אחרונה: יש שני מספרי offload, והשני הוא שקובע את החשבון:</p>
<pre>request offload = hits / requests
byte offload    = bytes served from cache / bytes served
origin egress   = (1 − byte offload) × bytes served
50 TB/month at 95% byte offload → 2.5 TB from origin; at 90% → 5 TB</pre>
<p>אובייקטים גדולים (וידאו, קבצי התקנה, תמונות) יכולים להיות miss בזמן שהקטנים הם hit, ולכן request hit ratio של 98% יכול לשבת ליד byte offload של 70%. הכוונון של ה-cache key וה-TTL שמזיז את המספרים האלה נמצא בשיעור על <a href="#/lesson/cdn-production">CDN בפרודקשן</a>.</p>
<p>עכשיו נחזור ל"רק 2%". בירידה מ-99% ל-97%, ה-miss ratio עלה מ-1% ל-3%, ולכן ה-database קיבל פי שלושה מהשאילתות הרגילות, וה-p99 קפץ ל-latency של miss. אם ה-deploy שינה את פורמט ה-key או את ה-TTL, הסעיפים שלמעלה אומרים לך מה לבדוק קודם.</p>
<p>ההרגל לקחת מכאן: כשמישהו אומר hit ratio, חסר אותו מ-100 לפני שאתה עונה. כדי להפוך את המספרים האלה לקוד ול-invalidation בטוח, המשך ל-<a href="#/lesson/caching-deep">caching לעומק</a>.</p>`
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
  intro: {
    en: `<p>Your service gets 200 requests per second, and each one holds a worker for 50 ms. A colleague multiplies: "that's 10 workers busy, so let's configure 11 and have one spare". The change goes out, utilization looks healthy, and the response time climbs from 50 ms to 84 ms.</p>
<p>Nothing is broken. One spare worker is simply not enough, because requests don't arrive in an orderly line. The same question comes back with every pool you'll ever configure: threads, DB connections, replicas, background workers, even people on call.</p>
<p>By the end you'll be able to size such a pool from two numbers you can measure, say how many requests will wait and for how long, and know when the formula is too optimistic.</p>`,
    he: `<p>השירות שלך מקבל 200 בקשות בשנייה, וכל אחת תופסת worker למשך 50 ms. קולגה מכפיל: "זה 10 workers עסוקים, אז נגדיר 11 ויהיה אחד רזרבי". השינוי עולה, ה-utilization נראה בריא, וזמן התגובה מטפס מ-50 ms ל-84 ms.</p>
<p>שום דבר לא התקלקל. worker רזרבי אחד פשוט לא מספיק, כי בקשות לא מגיעות בטור מסודר. אותה שאלה חוזרת בכל pool שתגדיר אי פעם: threads, connections ל-DB, replicas, workers ברקע, ואפילו אנשים ב-on-call.</p>
<p>בסוף השיעור תדע לקבוע גודל של pool כזה משני מספרים שאפשר למדוד, לומר כמה בקשות יחכו וכמה זמן, ולזהות מתי הנוסחה אופטימית מדי.</p>`
  },
  analogy: {
    en: "A bank branch with tellers. Little's Law tells you that if 200 customers arrive per hour and each takes 3 minutes, 10 tellers are busy on average. But hire exactly 10 and the line never empties; hire 11 and most customers still wait. Erlang C is the formula call centers have used for a century to answer the real question: how many tellers so that only 1 customer in 5 waits, and for how long?",
    he: "סניף בנק עם פקידים. חוק Little אומר שאם מגיעים 200 לקוחות בשעה וכל אחד לוקח 3 דקות, 10 פקידים עסוקים בממוצע. אבל תעסיק בדיוק 10 והתור אף פעם לא מתרוקן, תעסיק 11 ורוב הלקוחות עדיין מחכים. Erlang C היא הנוסחה שמוקדים טלפוניים משתמשים בה כבר מאה שנה כדי לענות על השאלה האמיתית: כמה פקידים צריך כדי שרק לקוח אחד מכל חמישה יחכה, וכמה זמן?"
  },
  sections: [
    {
      h: { en: "Offered load: Little's Law gives you the floor", he: "עומס מוצע: חוק Little נותן את הרצפה" },
      body: {
        en: `<p>Your colleague's multiplication is a good start. It's Little's Law (<code>L = λ × W</code>, taught in <a href="#/lesson/perf-throughput-capacity-latency">throughput, capacity, latency</a>) applied to the workers alone. The result is called the <strong>offered load</strong>, a, and it's measured in Erlangs:</p>
<pre>a = λ × S = λ / μ          S = mean service time, μ = 1/S per worker
ρ = a / c                  c workers, utilization per worker

200 req/s × 0.050 s = 10 Erlangs  → on average 10 workers are busy</pre>
<p>One Erlang is one worker that is busy all the time. The offered load is the floor, not the answer. With c = a the utilization ρ is 100% and the queue grows without bound. With c slightly above a the queue is stable but long. You need <code>c &gt; a</code>, and how much more depends on how long you allow requests to wait.</p>
<p>You don't have to know S to find a. Prometheus can give it to you directly: the rate of the duration sum is "busy seconds per second", which is the average number of requests in service.</p>
<pre>sum(rate(http_server_request_duration_seconds_sum[5m]))   # = a (Erlangs)</pre>
<blockquote>💡 Real world: measure S as the time a worker is <em>held</em>, not the client-side latency. For a DB connection pool that's checkout to release, including the app code between queries inside a transaction, which is often 2-3x the query time.</blockquote>
<p>So we need more than 10 workers. How many more?</p>`,
        he: `<p>המכפלה של הקולגה היא התחלה טובה. זה חוק Little (<code>L = λ × W</code>, מהשיעור על <a href="#/lesson/perf-throughput-capacity-latency">throughput, קיבולת ו-latency</a>) על ה-workers בלבד. לתוצאה קוראים <strong>העומס המוצע</strong>, מסמנים אותה ב-a, ומודדים אותה ב-Erlangs:</p>
<pre>a = λ × S = λ / μ          S = mean service time, μ = 1/S per worker
ρ = a / c                  c workers, utilization per worker

200 req/s × 0.050 s = 10 Erlangs  → on average 10 workers are busy</pre>
<p>Erlang אחד הוא worker אחד שעסוק כל הזמן. העומס המוצע הוא הרצפה, לא התשובה. עם <code>c = a</code> ה-utilization, שמסומן ב-ρ, הוא 100%, והתור גדל בלי סוף. עם c קצת מעל a התור יציב אבל ארוך. צריך <code>c &gt; a</code>, וכמה יותר תלוי בכמה זמן אתה מרשה לבקשות לחכות.</p>
<p>לא חייבים לדעת את S כדי למצוא את a. Prometheus נותן אותו ישירות: ה-rate של סכום ה-durations הוא "שניות עסוקות בכל שנייה", כלומר מספר הבקשות הממוצע שבטיפול.</p>
<pre>sum(rate(http_server_request_duration_seconds_sum[5m]))   # = a (Erlangs)</pre>
<blockquote>💡 מהשטח: מדוד את S כזמן שבו ה-worker <em>תפוס</em>, לא כ-latency בצד ה-client. ב-connection pool ל-DB זה הזמן מ-checkout ועד release, כולל קוד האפליקציה שרץ בין השאילתות בתוך transaction, והרבה פעמים זה פי 2-3 מזמן השאילתה עצמו.</blockquote>
<p>אז צריך יותר מ-10 workers. כמה יותר?</p>`
      }
    },
    {
      h: { en: "Erlang C: who waits, and for how long", he: "Erlang C: מי מחכה, וכמה זמן" },
      body: {
        en: `<p>This question was answered for telephone exchanges about a century ago. The model is called M/M/c: c workers share one queue, arrivals are random (Poisson), and service times are exponential. The probability that a request has to wait is then the <strong>Erlang C</strong> formula. You don't need to memorize it. Look at the three lines below it, which turn that probability into waiting times:</p>
<pre>            a^c / c! × c / (c − a)
P_wait = ─────────────────────────────────────────
         Σ(k=0..c−1) a^k / k!  +  a^c / c! × c / (c − a)

W_q          = P_wait / (cμ − λ)        mean wait, over all requests
W_q | waited = 1 / (cμ − λ)             mean wait of those who waited
P(wait &gt; t)  = P_wait × e^(−(cμ − λ)·t)</pre>
<p>Notice (cμ − λ), the spare capacity. It appears in all three, so the wait explodes when it gets close to zero. Nobody computes this by hand, and ten lines of Python are enough:</p>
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
<p>Run it for our service, with 11, 12, 14 and 16 workers:</p>
<pre>c=11  rho=91%  P_wait=0.682  W_q= 34.1 ms  W=84.1 ms
c=12  rho=83%  P_wait=0.449  W_q= 11.2 ms  W=61.2 ms
c=14  rho=71%  P_wait=0.174  W_q=  2.2 ms  W=52.2 ms
c=16  rho=62%  P_wait=0.057  W_q=  0.5 ms  W=50.5 ms</pre>
<p>Read it as a staffing table. 11 workers are "enough" by Little's Law, yet 68% of the requests queue, and the mean response is 84 ms instead of 50. A quarter of the requests wait longer than a whole service time (<code>0.682 × e^(−20 × 0.05)</code> ≈ 25%). Three more workers cut the queued share to 17% and the added wait to 2.2 ms. Past 16 you're paying for idle workers.</p>
<p>You can check the table with Little's Law. At c = 12, <code>L = 200 × 0.0612 = 12.2</code> requests are in the system, 10 in service and 2.2 waiting.</p>
<p>So the good answer for 10 Erlangs is about 14. In a meeting you won't have Python open. Is there a shortcut?</p>`,
        he: `<p>על השאלה הזאת ענו כבר לפני כמאה שנה, בשביל מרכזיות טלפון. המודל נקרא M/M/c: יש c workers שחולקים תור אחד, ההגעות אקראיות (Poisson), וזמני השירות אקספוננציאליים. ההסתברות שבקשה תצטרך לחכות היא נוסחת <strong>Erlang C</strong>. אין צורך לזכור אותה. הסתכל על שלוש השורות שמתחתיה, שהופכות את ההסתברות לזמני המתנה:</p>
<pre>            a^c / c! × c / (c − a)
P_wait = ─────────────────────────────────────────
         Σ(k=0..c−1) a^k / k!  +  a^c / c! × c / (c − a)

W_q          = P_wait / (cμ − λ)        mean wait, over all requests
W_q | waited = 1 / (cμ − λ)             mean wait of those who waited
P(wait &gt; t)  = P_wait × e^(−(cμ − λ)·t)</pre>
<p>שים לב לביטוי <code>(cμ − λ)</code>, הקיבולת הפנויה. הוא מופיע בשלושתן, ולכן ההמתנה מתפוצצת כשהוא מתקרב לאפס. אף אחד לא מחשב את זה ביד, ועשר שורות של Python מספיקות:</p>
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
<p>נריץ את זה על השירות שלנו, עם 11, 12, 14 ו-16 workers:</p>
<pre>c=11  rho=91%  P_wait=0.682  W_q= 34.1 ms  W=84.1 ms
c=12  rho=83%  P_wait=0.449  W_q= 11.2 ms  W=61.2 ms
c=14  rho=71%  P_wait=0.174  W_q=  2.2 ms  W=52.2 ms
c=16  rho=62%  P_wait=0.057  W_q=  0.5 ms  W=50.5 ms</pre>
<p>קרא את זה כמו טבלת איוש. לפי חוק Little מספיקים 11 workers, ובכל זאת 68% מהבקשות נכנסות לתור, והתגובה הממוצעת היא 84 ms במקום 50. רבע מהבקשות מחכות יותר מזמן שירות שלם (<code>0.682 × e^(−20 × 0.05)</code>, בערך 25%). שלושה workers נוספים מורידים את החלק שמחכה ל-17% ואת ההמתנה הנוספת ל-2.2 ms. מעבר ל-16 אתה משלם על workers בטלים.</p>
<p>אפשר לבדוק את הטבלה עם חוק Little. עם c = 12 יש <code>L = 200 × 0.0612 = 12.2</code> בקשות במערכת, 10 מהן בטיפול ו-2.2 בהמתנה.</p>
<p>אז התשובה הטובה ל-10 Erlangs היא בערך 14. בישיבה לא יהיה לך Python פתוח. יש קיצור דרך?</p>`
      }
    },
    {
      h: { en: "Square-root staffing: c ≈ a + β√a", he: "איוש לפי שורש ריבועי: c ≈ a + β√a" },
      body: {
        en: `<p>There is one, and it comes from call-center theory. The spare capacity you need grows with the <em>square root</em> of the load, not with the load itself:</p>
<pre>c ≈ a + β × √a</pre>
<p>You choose β according to the quality you want. In this table each cell shows the number of workers, the utilization and the share that waits. Go down a column, and see which of the three changes with size:</p>
<table><tr><th>a (Erlangs)</th><th>β = 1: c / ρ / P_wait</th><th>β = 2: c / ρ / P_wait</th></tr>
<tr><td>10</td><td>14 / 71% / 17%</td><td>17 / 59% / 3%</td></tr>
<tr><td>100</td><td>110 / 91% / 24%</td><td>120 / 83% / 3%</td></tr>
<tr><td>1,000</td><td>1,032 / 97% / 22%</td><td>1,064 / 94% / 3%</td></tr></table>
<p>The waiting share stays about the same at any scale. β ≈ 1 means that about 1 in 5 requests waits, briefly, and β ≈ 2 means about 3%. The utilization is what changes. 10 Erlangs at β = 2 run at 59%, and 1,000 Erlangs at the same quality run at 94%.</p>
<p>So small pools must be mostly idle to be responsive, and large pools can run hot. "Keep utilization under 70%" is a rule for small and medium pools, not a law (the utilization cliff itself is in <a href="#/lesson/staff-queueing-tail-latency">queueing and tail latency</a>).</p>
<p>But when is a pool really large? 40 workers in ten Pods are not the same thing as 40 workers.</p>`,
        he: `<p>יש, והוא מגיע מהתיאוריה של מוקדים טלפוניים. הקיבולת הפנויה שצריך גדלה עם ה<em>שורש הריבועי</em> של העומס, לא עם העומס עצמו:</p>
<pre>c ≈ a + β × √a</pre>
<p>את β בוחרים לפי האיכות שרוצים. בטבלה הזאת כל תא מראה את מספר ה-workers, את ה-utilization ואת החלק שמחכה. רד לאורך עמודה, וראה מה מהשלושה משתנה עם הגודל:</p>
<table><tr><th>a (Erlangs)</th><th>β = 1: c / ρ / P_wait</th><th>β = 2: c / ρ / P_wait</th></tr>
<tr><td>10</td><td>14 / 71% / 17%</td><td>17 / 59% / 3%</td></tr>
<tr><td>100</td><td>110 / 91% / 24%</td><td>120 / 83% / 3%</td></tr>
<tr><td>1,000</td><td>1,032 / 97% / 22%</td><td>1,064 / 94% / 3%</td></tr></table>
<p>החלק שמחכה נשאר בערך זהה בכל גודל. β ≈ 1 אומר שבערך בקשה אחת מחמש מחכה, לזמן קצר, ו-β ≈ 2 אומר בערך 3%. מה שמשתנה הוא ה-utilization. עומס של 10 Erlangs עם β = 2 רץ ב-59%, ועומס של 1,000 Erlangs באותה איכות רץ ב-94%.</p>
<p>כלומר pools קטנים חייבים להיות בטלים בחלק גדול מהזמן כדי להגיב מהר, ו-pools גדולים יכולים לרוץ חם. "תשאיר את ה-utilization מתחת ל-70%" זה כלל ל-pools קטנים ובינוניים, לא חוק טבע (צוק ה-utilization עצמו מוסבר בשיעור על <a href="#/lesson/staff-queueing-tail-latency">תורים ו-tail latency</a>).</p>
<p>אבל מתי pool הוא באמת גדול? 40 workers בעשרה Pod-ים זה לא אותו דבר כמו 40 workers.</p>`
      }
    },
    {
      h: { en: "The pooling effect: one queue beats two", he: "אפקט ה-pooling: תור אחד מנצח שניים" },
      body: {
        en: `<p>The difference is the number of queues. Keep the workers and the traffic the same, and change only that. 320 req/s at 50 ms is a = 16 Erlangs, on 20 workers (80%):</p>
<table><tr><th>Setup</th><th>P_wait</th><th>W_q</th></tr>
<tr><td>One pool of 20, one queue</td><td>26%</td><td>3.2 ms</td></tr>
<tr><td>Two pools of 10, half the traffic each</td><td>41%</td><td>10.2 ms</td></tr></table>
<p>The mean wait tripled. In the split setup, a request can wait in one queue while a worker in the other pool is idle. With many small pools it gets worse. Here are 10 Pods with 4 threads each, 640 req/s at 50 ms (a = 32, again 80%), and requests spread at random:</p>
<pre>one shared pool of 40 : P_wait = 12%   W_q =  0.8 ms
10 separate pools of 4: P_wait = 60%   W_q = 37.3 ms</pre>
<p>Utilization is 80% in both lines, and the wait differs by almost 50x. In practice this gives three pieces of advice:</p>
<ul><li><strong>Fewer, bigger pools</strong> when you can: one shared DB pool per process instead of one per module, and larger Pods with more threads instead of many tiny ones, when the per-Pod queue is the bottleneck.</li>
<li><strong>Smarter routing</strong> when you can't: with least-outstanding-requests or least-connections load balancing, many small queues behave closer to one shared queue than with random or round-robin.</li>
<li><strong>Split on purpose.</strong> Separate pools (bulkheads) cost efficiency, but they stop one slow tenant or endpoint from eating everyone's workers. That's a fine trade, as long as you size each pool with its own a and don't just divide the total.</li></ul>
<p>We've been saying "worker" all along. Let's see what else fits that word.</p>`,
        he: `<p>ההבדל הוא במספר התורים. נשאיר את ה-workers ואת התעבורה, ונשנה רק אותו. 320 req/s של 50 ms הם עומס של 16 Erlangs, על 20 workers (כלומר 80%):</p>
<table><tr><th>מבנה</th><th>P_wait</th><th>W_q</th></tr>
<tr><td>Pool אחד של 20, תור אחד</td><td>26%</td><td>3.2 ms</td></tr>
<tr><td>שני pools של 10, חצי מהתעבורה לכל אחד</td><td>41%</td><td>10.2 ms</td></tr></table>
<p>ההמתנה הממוצעת גדלה פי שלושה. במבנה המפוצל, בקשה יכולה לחכות בתור אחד בזמן ש-worker ב-pool השני בטל. עם הרבה pools קטנים זה נעשה גרוע יותר. הנה 10 Pod-ים עם 4 threads בכל אחד, 640 req/s של 50 ms (כלומר a = 32, שוב 80%), כשהבקשות מתפזרות באקראי:</p>
<pre>one shared pool of 40 : P_wait = 12%   W_q =  0.8 ms
10 separate pools of 4: P_wait = 60%   W_q = 37.3 ms</pre>
<p>ה-utilization הוא 80% בשתי השורות, וההמתנה שונה פי 50 כמעט. בפועל יוצאות מזה שלוש המלצות:</p>
<ul><li><strong>פחות pools, וגדולים יותר</strong>, כשאפשר: pool אחד ל-DB לכל process במקום אחד לכל מודול, ו-Pod-ים גדולים עם יותר threads במקום הרבה קטנטנים, כשהתור בתוך ה-Pod הוא צוואר הבקבוק.</li>
<li><strong>ניתוב חכם יותר</strong>, כשאי אפשר: עם load balancing של least-outstanding-requests או least-connections, הרבה תורים קטנים מתנהגים קרוב יותר לתור משותף אחד מאשר עם ניתוב אקראי או round-robin.</li>
<li><strong>פיצול בכוונה.</strong> pools נפרדים (bulkheads) עולים ביעילות, אבל הם מונעים מ-tenant או endpoint איטי אחד לאכול את ה-workers של כולם. זו עסקה טובה, כל עוד מחשבים לכל pool את ה-a שלו ולא פשוט מחלקים את הסכום.</li></ul>
<p>כל הזמן אמרנו "worker". בוא נראה מה עוד מתאים למילה הזאת.</p>`
      }
    },
    {
      h: { en: "Where it applies: threads, connections, replicas, workers, people", he: "איפה זה עובד: threads, connections, replicas, workers ואנשים" },
      body: {
        en: `<p>Anything that is taken, held for a while and then released. For each kind of pool you only have to decide what counts as an arrival (λ) and how long one is held (S):</p>
<table><tr><th>Pool</th><th>λ</th><th>S</th><th>c</th></tr>
<tr><td>Thread pool (Tomcat, gunicorn, Puma)</td><td>requests/s per instance</td><td>time a thread is held</td><td>threads or workers per instance</td></tr>
<tr><td>DB connection pool (HikariCP, pgbouncer)</td><td>checkouts/s</td><td>checkout to release</td><td>pool size</td></tr>
<tr><td>Kubernetes replicas</td><td>requests/s for the service</td><td>CPU-bound time per request</td><td>replicas × concurrency per Pod</td></tr>
<tr><td>Celery / Sidekiq workers</td><td>jobs/s enqueued</td><td>job run time</td><td>workers × concurrency</td></tr>
<tr><td>On-call / support</td><td>interrupts/hour</td><td>time to handle one</td><td>people available</td></tr></table>
<p>Three of these rows have a catch.</p>
<p><strong>DB connections have a second limit.</strong> Erlang C may say 14 connections per instance. With 30 instances that is 30 × 14 = 420 connections, which may exceed the database's <code>max_connections</code> or its CPU sweet spot. Then the fix is a shared pooler, or fewer and bigger instances (the pooling effect again), not a smaller pool that queues.</p>
<p><strong>Replicas are controlled by the HPA</strong>, and the HPA works with a target utilization (<a href="#/lesson/k8s-autoscaling">autoscaling</a>). Now you can choose that target. A service with a = 10 per replica group should aim at about 60-70%, and one with a = 200 can aim at 85-90% with the same share of waiting. More replicas only help while the backend scales too (<a href="#/lesson/math-scaling-laws">scaling laws</a>).</p>
<p><strong>People are a very small pool.</strong> 3 interrupts per hour that take 30 min each are a = 1.5. With 2 people, 64% of the interrupts wait, and the mean wait is 39 min. With 3 people it's 24% and 4.7 min. That's the math behind a dedicated interrupt rotation.</p>
<p>The numbers look very exact. How much can you trust them?</p>`,
        he: `<p>כל דבר שלוקחים, מחזיקים קצת ומשחררים. לכל סוג של pool צריך רק להחליט מה נחשב הגעה (λ) וכמה זמן מחזיקים (S):</p>
<table><tr><th>Pool</th><th>λ</th><th>S</th><th>c</th></tr>
<tr><td>Thread pool (Tomcat, gunicorn, Puma)</td><td>בקשות לשנייה לכל instance</td><td>הזמן ש-thread תפוס</td><td>threads או workers לכל instance</td></tr>
<tr><td>DB connection pool (HikariCP, pgbouncer)</td><td>checkouts לשנייה</td><td>מ-checkout ועד release</td><td>גודל ה-pool</td></tr>
<tr><td>Kubernetes replicas</td><td>בקשות לשנייה לשירות</td><td>זמן CPU לבקשה</td><td>replicas כפול concurrency לכל Pod</td></tr>
<tr><td>Celery / Sidekiq workers</td><td>jobs לשנייה שנכנסים לתור</td><td>זמן ריצה של job</td><td>workers כפול concurrency</td></tr>
<tr><td>On-call / support</td><td>הפרעות לשעה</td><td>זמן טיפול באחת</td><td>אנשים זמינים</td></tr></table>
<p>בשלוש מהשורות האלה יש מלכודת.</p>
<p><strong>ל-connections ל-DB יש מגבלה שנייה.</strong> אולי לפי Erlang C צריך 14 connections לכל instance. עם 30 instances זה <code>30 × 14 = 420</code> connections, וזה עלול לעבור את ה-<code>max_connections</code> של ה-database או את הנקודה הנוחה ל-CPU שלו. אז התיקון הוא pooler משותף, או פחות instances וגדולים יותר (שוב אפקט ה-pooling), ולא pool קטן יותר שיוצר תור.</p>
<p><strong>על ה-replicas שולט ה-HPA</strong>, והוא עובד עם יעד utilization (<a href="#/lesson/k8s-autoscaling">autoscaling</a>). עכשיו אתה יכול לבחור את היעד הזה. שירות עם a = 10 לכל קבוצת replicas צריך לכוון לבערך 60-70%, ושירות עם a = 200 יכול לכוון ל-85-90% עם אותו חלק שמחכה. עוד replicas עוזרים רק כל עוד גם ה-backend גדל (<a href="#/lesson/math-scaling-laws">חוקי scaling</a>).</p>
<p><strong>אנשים הם pool קטן מאוד.</strong> 3 הפרעות בשעה, שכל אחת לוקחת 30 דקות, הן a = 1.5. עם 2 אנשים, 64% מההפרעות מחכות, וההמתנה הממוצעת היא 39 דקות. עם 3 אנשים זה 24% ו-4.7 דקות. זה החשבון שמאחורי rotation ייעודי להפרעות.</p>
<p>המספרים נראים מאוד מדויקים. כמה אפשר לסמוך עליהם?</p>`
      }
    },
    {
      h: { en: "Assumptions, and when they break", he: "ההנחות, ומתי הן נשברות" },
      body: {
        en: `<p>As much as you can trust the assumptions: Poisson arrivals, exponential service times, one shared queue, no timeouts and no retries. Production breaks all of them, and almost always in the direction of "worse than Erlang C". Three things cause most of the difference:</p>
<ul><li><strong>Bursts and heavy tails.</strong> Arrivals come in bursts (batch jobs, cron at :00, retries after an outage), and service times have a heavy tail (most requests take 20 ms, a few take 2 s). A standard correction, Allen-Cunneen, scales the wait by the variability of both:
<pre>W_q(real) ≈ W_q(M/M/c) × (Ca² + Cs²) / 2
Ca², Cs² = squared coefficient of variation (variance / mean²); exponential = 1

c = 12, heavy-tail service Cs² = 4, Poisson arrivals Ca² = 1:
11.2 ms × (1 + 4) / 2 = 28 ms</pre></li>
<li><strong>Timeouts and retries.</strong> They turn waiting into more arrivals. Requests that wait too long are sent again, and λ rises exactly when you're short of workers. Size so that P(wait &gt; timeout) is tiny, and cap the retries.</li>
<li><strong>Peaks.</strong> Use λ at the busiest 5-15 minutes, not the daily average (the peak factor from <a href="#/lesson/math-napkin-estimation">napkin estimation</a>).</li></ul>
<p>In the example, the heavy tail alone turned a wait of 11.2 ms into 28 ms. So use Erlang C as the floor and the first guess, and then <strong>measure</strong> the queue wait itself, not just utilization: HikariCP's pending threads, pgbouncer's <code>cl_waiting</code>, Celery queue latency. Validate with a load test at peak λ (<a href="#/lesson/rel-capacity-planning">capacity planning</a>).</p>
<p>What should your colleague have written instead of 11? 10 Erlangs plus a square root is 14, so that most requests don't wait, or 16-17 if waiting must be rare or the traffic comes in bursts. And if those workers are spread over several Pods, each Pod needs this calculation with its own share of the traffic.</p>
<p>In one line: multiply to get the floor, add a root or two, and then measure the wait. To see what happens after the queue gets out of control, continue to <a href="#/lesson/staff-queueing-tail-latency">queueing and tail latency</a>.</p>`,
        he: `<p>בדיוק כמו שאפשר לסמוך על ההנחות: הגעות Poisson, זמני שירות אקספוננציאליים, תור משותף אחד, בלי timeouts ובלי retries. הפרודקשן שובר את כולן, וכמעט תמיד לכיוון של "גרוע יותר מ-Erlang C". שלושה דברים אחראים לרוב ההבדל:</p>
<ul><li><strong>bursts וזנבות כבדים.</strong> ההגעות באות ב-bursts (jobs של batch, משימות cron בשעה עגולה, retries אחרי תקלה), ולזמני השירות יש זנב כבד (רוב הבקשות לוקחות 20 ms, מעטות לוקחות 2 שניות). תיקון מקובל, Allen-Cunneen, מגדיל את ההמתנה לפי השונות של שניהם:
<pre>W_q(real) ≈ W_q(M/M/c) × (Ca² + Cs²) / 2
Ca², Cs² = squared coefficient of variation (variance / mean²); exponential = 1

c = 12, heavy-tail service Cs² = 4, Poisson arrivals Ca² = 1:
11.2 ms × (1 + 4) / 2 = 28 ms</pre></li>
<li><strong>timeouts ו-retries.</strong> הם הופכים המתנה לעוד הגעות. בקשות שחיכו יותר מדי נשלחות שוב, ו-λ עולה בדיוק כשחסרים לך workers. תכנן כך שההסתברות לחכות יותר מה-timeout תהיה זעירה, והגבל את ה-retries.</li>
<li><strong>שיאים.</strong> השתמש ב-λ של 5 עד 15 הדקות העמוסות ביותר, לא בממוצע היומי (מקדם השיא מהשיעור על <a href="#/lesson/math-napkin-estimation">הערכות על מפית</a>).</li></ul>
<p>בדוגמה, הזנב הכבד לבדו הפך המתנה של 11.2 ms ל-28 ms. לכן השתמש ב-Erlang C כרצפה וכניחוש ראשון, ואז <strong>מדוד</strong> את ההמתנה בתור עצמה ולא רק את ה-utilization: ה-pending threads של HikariCP, ה-<code>cl_waiting</code> של pgbouncer, וה-latency של התור ב-Celery. אמת עם load test ב-λ של השיא (<a href="#/lesson/rel-capacity-planning">תכנון קיבולת</a>).</p>
<p>אז מה הקולגה היה צריך לכתוב במקום 11? 10 Erlangs ועוד שורש זה 14, כדי שרוב הבקשות לא יחכו, או 16 עד 17 אם המתנה צריכה להיות נדירה או שהתעבורה באה ב-bursts. ואם ה-workers האלה מפוזרים על כמה Pod-ים, צריך לעשות את החישוב לכל Pod עם החלק שלו בתעבורה.</p>
<p>בשורה אחת: כופלים כדי לקבל את הרצפה, מוסיפים שורש או שניים, ואז מודדים את ההמתנה. כדי לראות מה קורה אחרי שהתור יוצא משליטה, המשך לשיעור על <a href="#/lesson/staff-queueing-tail-latency">תורים ו-tail latency</a>.</p>`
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
