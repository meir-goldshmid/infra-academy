window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

INFRA.lessons.push({
  id: "math-sketches-sizing",
  track: "math",
  order: 14,
  icon: "🧪",
  level: 3,
  minutes: 15,
  title: {
    en: "Sizing probabilistic data structures: Bloom filters, HyperLogLog, Count-Min",
    he: "איך מגדירים גודל למבנים הסתברותיים: Bloom filter, HyperLogLog ו-Count-Min"
  },
  tldr: {
    en: "A Bloom filter costs about 9.6 bits per item at 1% false positives and 4.8 more bits for every 10x fewer, so 100M keys fit in 120 MB instead of gigabytes, as long as you size it for the final count; a Redis HyperLogLog is always 12 KB and 0.81% standard error, so merge daily HLLs instead of summing daily uniques; a Count-Min Sketch's error is a fraction of the whole stream, so it finds heavy hitters and lies about everything small.",
    he: "Bloom filter עולה בערך 9.6 ביטים לפריט ב-1% false positives, ועוד 4.8 ביטים על כל הקטנה פי 10, אז 100M מפתחות נכנסים ב-120 MB במקום ג'יגה-בייטים, בתנאי שמגדירים אותו לכמות הסופית. HyperLogLog של Redis הוא תמיד 12 KB עם standard error של 0.81%, אז ממזגים HLL-ים יומיים ולא סוכמים מספרי ייחודיים יומיים. השגיאה של Count-Min Sketch היא חלק מכל ה-stream, ולכן הוא מוצא heavy hitters ומשקר על כל מה שקטן."
  },
  analogy: {
    en: "A bouncer with a guest list, a clicker and a tally sheet. The Bloom filter is the bouncer who remembers faces vaguely: he never turns away a real guest, but now and then waves in a lookalike, and the more people he tries to remember, the more lookalikes get in. The HyperLogLog is the clicker that estimates how many different people came in without remembering any of them. The Count-Min Sketch is the tally sheet that can tell you who came most often, but ask it about someone who came once and it will happily say three times.",
    he: "סלקטור בכניסה למועדון, עם רשימה, קליקר ודף ספירה. ה-Bloom filter הוא סלקטור שזוכר פרצופים בערך: הוא אף פעם לא דוחה אורח אמיתי, אבל מדי פעם מכניס מישהו שדומה, וככל שהוא מנסה לזכור יותר אנשים, נכנסים יותר דומים. ה-HyperLogLog הוא קליקר שמעריך כמה אנשים שונים נכנסו בלי לזכור אף אחד מהם. ה-Count-Min Sketch הוא דף ספירה שיודע להגיד מי הגיע הכי הרבה פעמים, אבל תשאל אותו על מישהו שבא פעם אחת והוא יגיד לך בשמחה שלוש."
  },
  sections: [
    {
      h: { en: "Bloom filter: bits per item, and what a false positive costs you", he: "Bloom filter: ביטים לפריט, וכמה עולה לך false positive" },
      body: {
        en: `<p>Lessons <code>infra-data-structures</code> and <code>algo-similarity-dedup</code> explain how a Bloom filter works. Here is the sizing arithmetic. For n items and a target false-positive rate p, the optimal filter has:</p>
<pre>m = −n · ln p / (ln 2)²          bits
k = (m / n) · ln 2               hash functions

p = 1%     →  9.585 bits/item, k = 7
p = 0.1%   → 14.378 bits/item, k = 10
p = 0.01%  → 19.170 bits/item, k = 14

every 10x fewer false positives costs ln 10 / (ln 2)² ≈ 4.8 more bits per item</pre>
<p><strong>Worked example:</strong> 100M user ids, "have we seen this id before?".</p>
<pre>Bloom, 1%    100,000,000 × 9.585 bits = 958.5 Mbit ≈ 120 MB
Bloom, 0.1%  100,000,000 × 14.378 bits           ≈ 180 MB
raw 8-byte keys only:  100M × 8 B                 = 800 MB  (before any hash table overhead)
Redis SET:   docs estimate capacity × (192 bits + value) = 100M × (24 + 8) B ≈ 3.2 GB</pre>
<p>Note that bits per item do <em>not</em> depend on key size: a Bloom filter of 2 KB URLs costs the same 120 MB. That is where it wins biggest.</p>
<p><strong>Pick p from the cost of a false positive</strong>, not from habit. A false positive usually means "do the expensive check anyway". If 50,000 lookups per second are for keys that are <em>not</em> in the set (the case the filter exists for), then 1% lets 500 of them per second fall through to the database, and 0.1% lets 50 through, for 60 MB more RAM. If the database shrugs at 500 extra point reads per second, 1% is fine; if each miss is a cross-region call, buy the 60 MB.</p>`,
        he: `<p>השיעורים <code>infra-data-structures</code> ו-<code>algo-similarity-dedup</code> מסבירים איך Bloom filter עובד. כאן נעשה את חשבון הגודל. עבור n פריטים ושיעור false positives רצוי p, ל-filter האופטימלי יש:</p>
<pre>m = −n · ln p / (ln 2)²          bits
k = (m / n) · ln 2               hash functions

p = 1%     →  9.585 bits/item, k = 7
p = 0.1%   → 14.378 bits/item, k = 10
p = 0.01%  → 19.170 bits/item, k = 14

every 10x fewer false positives costs ln 10 / (ln 2)² ≈ 4.8 more bits per item</pre>
<p><strong>דוגמה מחושבת:</strong> 100M מזהי משתמשים, והשאלה היא "ראינו את המזהה הזה כבר?".</p>
<pre>Bloom, 1%    100,000,000 × 9.585 bits = 958.5 Mbit ≈ 120 MB
Bloom, 0.1%  100,000,000 × 14.378 bits           ≈ 180 MB
raw 8-byte keys only:  100M × 8 B                 = 800 MB  (before any hash table overhead)
Redis SET:   docs estimate capacity × (192 bits + value) = 100M × (24 + 8) B ≈ 3.2 GB</pre>
<p>שים לב שמספר הביטים לפריט <em>לא</em> תלוי בגודל המפתח: Bloom filter על URLs של 2 KB עולה אותם 120 MB. שם הוא מנצח הכי בגדול.</p>
<p><strong>את p בוחרים לפי המחיר של false positive</strong>, לא מתוך הרגל. בדרך כלל false positive אומר "תעשה בכל זאת את הבדיקה היקרה". אם 50,000 בדיקות בשנייה הן על מפתחות שלא נמצאים בקבוצה (המקרה שבשבילו ה-filter קיים), אז ב-1% עוברות ל-DB 500 בשנייה, וב-0.1% עוברות 50, תמורת עוד 60 MB של RAM. אם ה-DB לא מרגיש 500 קריאות נקודתיות נוספות בשנייה, 1% מספיק. אם כל פספוס הוא קריאה ל-region אחר, תקנה את ה-60 MB.</p>`
      }
    },
    {
      h: { en: "Overfilling: size for the final count, not today's", he: "מילוי יתר: מגדירים לפי הכמות הסופית, לא לפי היום" },
      body: {
        en: `<p>A plain Bloom filter never refuses an insert; it just gets worse. Take the 1% filter sized for 100M (k = 7) and keep adding, using <code>p ≈ (1 − e^(−k·n/m))^k</code>:</p>
<table><tr><th>Items inserted</th><th>False-positive rate</th></tr>
<tr><td>100M (as designed)</td><td>1.0%</td></tr>
<tr><td>150M</td><td>5.8%</td></tr>
<tr><td>200M</td><td>15.7%</td></tr>
<tr><td>300M</td><td>43.6%</td></tr></table>
<p>Doubling the data makes it 15x worse, and nothing alerts you: the filter still answers in microseconds, while database load creeps up. Three ways to plan for growth:</p>
<ul><li><strong>Size for the end of life</strong>: expected count in 12 months × 1.5. Over-sizing by 50% costs 50% more memory; under-sizing by 50% costs 6x the false positives.</li>
<li><strong>Rotate by time</strong> when "seen recently" is the real question: one filter per day, query the last 7, drop the oldest. Each filter stays at its design size. With 7 filters at 1%, the chance of a false positive from at least one is about <code>1 − 0.99^7 ≈ 6.8%</code>, so size each one at 0.15% to keep about 1% overall.</li>
<li><strong>Scalable filters</strong>: Redis's Bloom filter (built into Redis Open Source since Redis 8; before that the RedisBloom module, shipped in Redis Stack) stacks a new sub-filter when capacity is reached. <code>BF.RESERVE key error_rate capacity [EXPANSION n] [NONSCALING]</code>: each new sub-filter is <code>EXPANSION</code> times larger (default 2) and uses more hash functions to hold the error rate. Adds stay fast, but a lookup checks every sub-filter, so reads get slower. <code>NONSCALING</code> saves a hash function and lets the error grow instead. Watch it with <code>BF.INFO</code>.</li></ul>`,
        he: `<p>Bloom filter רגיל אף פעם לא מסרב להכנסה, הוא פשוט נהיה גרוע יותר. ניקח את ה-filter של 1% שהוגדר ל-100M (k = 7) ונמשיך להוסיף, לפי <code>p ≈ (1 − e^(−k·n/m))^k</code>:</p>
<table><tr><th>פריטים שהוכנסו</th><th>שיעור false positives</th></tr>
<tr><td>100M (כמו שתוכנן)</td><td>1.0%</td></tr>
<tr><td>150M</td><td>5.8%</td></tr>
<tr><td>200M</td><td>15.7%</td></tr>
<tr><td>300M</td><td>43.6%</td></tr></table>
<p>הכפלת הדאטה מחמירה את המצב פי 15, ושום דבר לא מתריע: ה-filter עדיין עונה במיקרו-שניות, וה-load על ה-DB זוחל למעלה. שלוש דרכים לתכנן גדילה:</p>
<ul><li><strong>מגדירים לסוף החיים</strong>: הכמות הצפויה בעוד 12 חודשים כפול 1.5. הגדלה מיותרת ב-50% עולה 50% יותר זיכרון, והקטנה ב-50% עולה פי 6 ב-false positives.</li>
<li><strong>מחליפים לפי זמן</strong> כשהשאלה האמיתית היא "ראינו לאחרונה": filter אחד לכל יום, שואלים את 7 האחרונים, ומוחקים את הישן. כל filter נשאר בגודל שתוכנן. עם 7 filters של 1%, הסיכוי ל-false positive מלפחות אחד מהם הוא בערך <code>1 − 0.99^7 ≈ 6.8%</code>, אז מגדירים כל אחד ל-0.15% כדי לשמור על בערך 1% בסך הכל.</li>
<li><strong>Filters שגדלים</strong>: ה-Bloom filter של Redis (מובנה ב-Redis Open Source מאז Redis 8, ולפני כן מודול RedisBloom שהגיע עם Redis Stack) מוסיף sub-filter חדש כשמגיעים ל-capacity. בפקודה <code>BF.RESERVE key error_rate capacity [EXPANSION n] [NONSCALING]</code> כל sub-filter חדש גדול פי <code>EXPANSION</code> (ברירת מחדל 2) ומשתמש ביותר פונקציות hash כדי להחזיק את שיעור השגיאה. הוספות נשארות מהירות, אבל כל בדיקה עוברת על כל ה-sub-filters, אז הקריאות מאטות. <code>NONSCALING</code> חוסך פונקציית hash אחת ונותן לשגיאה לגדול במקום זה. עוקבים אחרי זה עם <code>BF.INFO</code>.</li></ul>`
      }
    },
    {
      h: { en: "HyperLogLog: fixed memory, fixed relative error", he: "HyperLogLog: זיכרון קבוע, שגיאה יחסית קבועה" },
      body: {
        en: `<p>A HyperLogLog with m registers has a standard error of about <code>1.04 / √m</code>. Redis uses m = 2<sup>14</sup> = 16,384 registers of 6 bits:</p>
<pre>memory   = 16,384 × 6 bits = 98,304 bits = 12,288 B = 12 KB
std err  = 1.04 / √16,384 = 1.04 / 128 = 0.81%

10M true uniques:  ±81,000 at 1σ (68%),  ±162,000 at 2σ (95%)
1,000 true uniques: ±8 at 1σ</pre>
<p>The error is <strong>relative</strong> and the memory is <strong>fixed</strong>: the same 12 KB counts 1,000 or 1 billion distinct items (Redis supports up to 2<sup>64</sup>). An exact set of 10M 16-byte ids would be hundreds of MB. For small counts Redis uses a sparse encoding that is much smaller than 12 KB and switches to the dense 12 KB form when it grows past <code>hll-sparse-max-bytes</code> (3000 bytes by default).</p>
<p><strong>Capacity planning</strong> is per key: one HLL per page per day for 1M pages is up to 12 GB per day if every page goes dense, but most long-tail pages stay sparse at a few hundred bytes. Check real numbers with <code>MEMORY USAGE</code> on a sample of keys, and set a TTL on daily keys. If 0.81% is not enough, Redis has no knob for more registers; libraries and warehouses let you trade memory for accuracy (for example the precision argument of BigQuery's <code>HLL_COUNT.INIT</code>, or HLL++ libraries): each 4x more registers halves the error.</p>`,
        he: `<p>ל-HyperLogLog עם m registers יש standard error של בערך <code>1.04 / √m</code>. Redis משתמש ב-<bdi dir="ltr">m = 2<sup>14</sup> = 16,384</bdi> registers של 6 ביטים:</p>
<pre>memory   = 16,384 × 6 bits = 98,304 bits = 12,288 B = 12 KB
std err  = 1.04 / √16,384 = 1.04 / 128 = 0.81%

10M true uniques:  ±81,000 at 1σ (68%),  ±162,000 at 2σ (95%)
1,000 true uniques: ±8 at 1σ</pre>
<p>השגיאה היא <strong>יחסית</strong> והזיכרון <strong>קבוע</strong>: אותם 12 KB סופרים 1,000 או מיליארד פריטים שונים (Redis תומך עד <bdi dir="ltr">2<sup>64</sup></bdi>). Set מדויק של 10M מזהים של 16 בייט היה תופס מאות MB. בכמויות קטנות Redis משתמש בקידוד sparse שקטן בהרבה מ-12 KB, ועובר לצורה ה-dense של 12 KB כשהוא עובר את <code>hll-sparse-max-bytes</code> (ברירת מחדל 3000 בייט).</p>
<p><strong>תכנון capacity</strong> הוא לכל key: HLL אחד לכל דף לכל יום על מיליון דפים זה עד 12 GB ביום אם כל הדפים עוברים ל-dense, אבל רוב הדפים בזנב הארוך נשארים sparse בכמה מאות בייטים. תבדוק מספרים אמיתיים עם <code>MEMORY USAGE</code> על מדגם של keys, ותשים TTL על keys יומיים. אם 0.81% לא מספיק לך, ב-Redis אין כפתור ליותר registers. ספריות ו-data warehouses מאפשרים לשלם בזיכרון תמורת דיוק (למשל ארגומנט ה-precision של <code>HLL_COUNT.INIT</code> ב-BigQuery, או ספריות HLL++): כל פי 4 registers מחלק את השגיאה בחצי.</p>`
      }
    },
    {
      h: { en: "Merge, don't sum: weekly uniques and the intersection trap", he: "ממזגים, לא סוכמים: ייחודיים שבועיים והמלכודת של חיתוך" },
      body: {
        en: `<p>A product dashboard shows ~1M daily unique users every day of the week. Someone builds "weekly uniques" by adding up the seven daily numbers: 7M. But most users come back on several days; the true weekly number is, say, 2.5M. Daily uniques are <strong>not additive</strong>. HLLs are <strong>mergeable</strong> without losing accuracy: the union of HLLs is the register-wise max, and it has the same 0.81% error as a single HLL.</p>
<pre>PFADD   uv:2026-12-07 user:17 user:42 ...        # one key per day, TTL 40 days
PFCOUNT uv:2026-12-07 uv:2026-12-08 ... uv:2026-12-13   # union on the fly
PFMERGE uv:week:50 uv:2026-12-07 ... uv:2026-12-13      # or store it</pre>
<p>The same rule covers other layers: a 30-day "MAU" from 30 daily HLLs, unique IPs across 40 pods (each pod keeps its own HLL, merge centrally), and <code>approx_count_distinct</code> rollups in a warehouse, which work only if you store the sketch, not the number.</p>
<p><strong>The intersection trap:</strong> HLL has union but no real intersection. The tempting <code>|A ∩ B| = |A| + |B| − |A ∪ B|</code> subtracts big noisy numbers to get a small one. Two 10M audiences that share 100k users: the union is 19.9M ± 162k (1σ), so the computed overlap is 100k ± more than 160k, which is useless. For overlaps, keep exact sets for the small side, use a sketch built for it (MinHash, theta sketches), or query the raw events.</p>`,
        he: `<p>Dashboard של מוצר מראה בערך מיליון משתמשים ייחודיים ביום, כל יום בשבוע. מישהו בונה "ייחודיים שבועיים" מסכום שבעת המספרים היומיים: 7M. אבל רוב המשתמשים חוזרים בכמה ימים, והמספר השבועי האמיתי הוא, נגיד, 2.5M. ייחודיים יומיים <strong>לא מצטברים בחיבור</strong>. את ה-HLL-ים <strong>אפשר למזג</strong> בלי לאבד דיוק: איחוד של HLL-ים הוא max על כל register, ויש לו אותה שגיאה של 0.81% כמו ל-HLL בודד.</p>
<pre>PFADD   uv:2026-12-07 user:17 user:42 ...        # one key per day, TTL 40 days
PFCOUNT uv:2026-12-07 uv:2026-12-08 ... uv:2026-12-13   # union on the fly
PFMERGE uv:week:50 uv:2026-12-07 ... uv:2026-12-13      # or store it</pre>
<p>אותו כלל עובד גם בשכבות אחרות: MAU של 30 יום מ-30 HLL-ים יומיים, IPs ייחודיים על פני 40 Pods (כל Pod מחזיק HLL משלו וממזגים במרכז), ו-rollups של <code>approx_count_distinct</code> ב-data warehouse, שעובדים רק אם שומרים את ה-sketch ולא את המספר.</p>
<p><strong>המלכודת של חיתוך:</strong> ל-HLL יש איחוד אבל אין חיתוך אמיתי. הנוסחה המפתה <code>|A ∩ B| = |A| + |B| − |A ∪ B|</code> מחסרת מספרים גדולים ורועשים כדי לקבל מספר קטן. שני קהלים של 10M שחולקים 100k משתמשים: האיחוד הוא 19.9M ± 162k (ב-1σ), אז החפיפה שמתקבלת היא 100k ועוד יותר מ-160k לכל כיוון, כלומר חסרת ערך. בשביל חפיפות, תשמור sets מדויקים לצד הקטן, תשתמש ב-sketch שנבנה לזה (MinHash, theta sketches), או תריץ query על ה-events הגולמיים.</p>`
      }
    },
    {
      h: { en: "Count-Min Sketch: sizing for heavy hitters", he: "Count-Min Sketch: הגדרת גודל בשביל heavy hitters" },
      body: {
        en: `<p>A Count-Min Sketch is d rows of w counters. From the original paper (Cormode and Muthukrishnan):</p>
<pre>w = ⌈e / ε⌉          estimate ≤ true + ε·N   (N = total of all counts)
d = ⌈ln(1/δ)⌉        ... with probability at least 1 − δ
estimates never go below the true count (overestimate only)</pre>
<p><strong>Worked example:</strong> per-IP request counts at an edge, 1B requests per hour. You want to find every IP above 0.1% of traffic (1M requests) and you can live with ±10,000:</p>
<pre>ε = 10,000 / 1,000,000,000 = 1e-5   → w = ⌈2.71828 / 1e-5⌉ = 271,829
δ = 0.1%                            → d = ⌈ln 1000⌉ = ⌈6.9⌉ = 7
memory = 271,829 × 7 × 4-byte counters ≈ 7.6 MB, for any number of distinct IPs</pre>
<p>The key fact: the error is a fraction of <strong>N, the whole stream</strong>, not of the item. An IP that sent 50 requests may read as 9,000. So a CMS answers "who are the elephants?" well and "how much did this small client send?" badly; ignore estimates below <code>ε·N</code>. To get the top-K list itself, keep a small heap of candidates next to the sketch (see the coding problem <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>) or use Redis <code>TOPK.RESERVE</code>.</p>
<p><strong>Redis sizes it differently.</strong> <code>CMS.INITBYPROB key error probability</code> uses <code>w = ⌈2/error⌉</code> and <code>d = ⌈log2(1/probability)⌉</code>, so the docs' example <code>CMS.INITBYPROB k 0.001 0.002</code> shows width 2000 and depth 9 in <code>CMS.INFO</code>. Same idea, different constants; read <code>CMS.INFO</code> instead of assuming. <code>CMS.INITBYDIM key width depth</code> sets the dimensions directly. Sketches with the same dimensions merge (<code>CMS.MERGE</code>), so per-node sketches roll up like HLLs.</p>`,
        he: `<p>Count-Min Sketch הוא d שורות של w מונים. מהמאמר המקורי (Cormode ו-Muthukrishnan):</p>
<pre>w = ⌈e / ε⌉          estimate ≤ true + ε·N   (N = total of all counts)
d = ⌈ln(1/δ)⌉        ... with probability at least 1 − δ
estimates never go below the true count (overestimate only)</pre>
<p><strong>דוגמה מחושבת:</strong> ספירת בקשות לפי IP ב-edge, מיליארד בקשות בשעה. אתה רוצה למצוא כל IP מעל 0.1% מהתעבורה (מיליון בקשות), ושגיאה של 10,000 לכל כיוון מקובלת עליך:</p>
<pre>ε = 10,000 / 1,000,000,000 = 1e-5   → w = ⌈2.71828 / 1e-5⌉ = 271,829
δ = 0.1%                            → d = ⌈ln 1000⌉ = ⌈6.9⌉ = 7
memory = 271,829 × 7 × 4-byte counters ≈ 7.6 MB, for any number of distinct IPs</pre>
<p>העובדה החשובה: השגיאה היא חלק מ-<strong>N, כל ה-stream</strong>, ולא מהפריט עצמו. IP ששלח 50 בקשות יכול להיראות כמו 9,000. לכן CMS עונה טוב על "מי הפילים?" ורע על "כמה שלח ה-client הקטן הזה?". מתעלמים מהערכות שמתחת ל-<code>ε·N</code>. בשביל רשימת ה-top-K עצמה, מחזיקים heap קטן של מועמדים ליד ה-sketch (ראה את תרגיל הקוד <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>), או משתמשים ב-<code>TOPK.RESERVE</code> של Redis.</p>
<p><strong>Redis מחשב את הגודל אחרת.</strong> הפקודה <code>CMS.INITBYPROB key error probability</code> משתמשת ב-<code>w = ⌈2/error⌉</code> וב-<code>d = ⌈log2(1/probability)⌉</code>, אז בדוגמה מהתיעוד, <code>CMS.INITBYPROB k 0.001 0.002</code>, הפקודה <code>CMS.INFO</code> מראה width של 2000 ו-depth של 9. אותו רעיון, קבועים אחרים, אז תקרא את <code>CMS.INFO</code> במקום להניח. <code>CMS.INITBYDIM key width depth</code> קובע את המימדים ישירות. Sketches עם אותם מימדים אפשר למזג (<code>CMS.MERGE</code>), כך ש-sketches של כל node מתאחדים כמו HLL-ים.</p>`
      }
    },
    {
      h: { en: "When not to use a sketch", he: "מתי לא להשתמש ב-sketch" },
      body: {
        en: `<table><tr><th>Situation</th><th>Why a sketch is wrong</th><th>Use instead</th></tr>
<tr><td>Billing, quotas, rate limits that cost money</td><td>A customer will dispute "approximately 1.2M calls"</td><td>Exact counters (Redis <code>INCR</code>, DB rows)</td></tr>
<tr><td>Items must be removed</td><td>A plain Bloom filter can't delete; clearing bits breaks other keys</td><td>Cuckoo filter (<code>CF.ADD</code>/<code>CF.DEL</code>), counting Bloom (~4x memory), or time-rotated filters</td></tr>
<tr><td>Small sets (under ~1M keys)</td><td>A real set is a few tens of MB and exact</td><td>A set or hash table</td></tr>
<tr><td>You need the members back</td><td>Sketches store no items: no "which users?"</td><td>Sets, sampled logs, the raw events</td></tr>
<tr><td>Overlaps and small differences</td><td>Inclusion-exclusion amplifies the error</td><td>Exact sets, MinHash / theta sketches</td></tr>
<tr><td>Adversarial input</td><td>If an attacker knows the hash, they can craft false positives or inflate CMS counters</td><td>Keyed (seeded) hashes, exact checks behind the filter</td></tr></table>
<p>A safe pattern is <strong>sketch in front, truth behind</strong>: the Bloom filter only skips work ("definitely not there"), and every "maybe" goes to the exact store. Then a false positive costs latency, never correctness.</p>`,
        he: `<table><tr><th>מצב</th><th>למה sketch הוא בחירה לא נכונה</th><th>מה כן</th></tr>
<tr><td>חיוב, מכסות, rate limits שעולים כסף</td><td>לקוח יערער על "בערך 1.2M קריאות"</td><td>מונים מדויקים (<code>INCR</code> של Redis, שורות ב-DB)</td></tr>
<tr><td>צריך למחוק פריטים</td><td>Bloom filter רגיל לא יודע למחוק, וכיבוי ביטים שובר מפתחות אחרים</td><td>Cuckoo filter (<code>CF.ADD</code> ו-<code>CF.DEL</code>), counting Bloom (בערך פי 4 זיכרון), או filters שמתחלפים לפי זמן</td></tr>
<tr><td>קבוצות קטנות (פחות מבערך מיליון מפתחות)</td><td>Set אמיתי תופס כמה עשרות MB והוא מדויק</td><td>Set או hash table</td></tr>
<tr><td>צריך לקבל בחזרה את האיברים</td><td>Sketches לא שומרים פריטים, אין תשובה ל"אילו משתמשים?"</td><td>Sets, לוגים מדוגמים, ה-events הגולמיים</td></tr>
<tr><td>חפיפות והפרשים קטנים</td><td>הכלה והדחה מגדילה את השגיאה</td><td>Sets מדויקים, MinHash או theta sketches</td></tr>
<tr><td>קלט עוין</td><td>תוקף שמכיר את ה-hash יכול לייצר false positives או לנפח מונים ב-CMS</td><td>Hash עם מפתח (seed), ובדיקה מדויקת מאחורי ה-filter</td></tr></table>
<p>דפוס בטוח הוא <strong>sketch מקדימה, אמת מאחורה</strong>: ה-Bloom filter רק חוסך עבודה ("בטוח לא שם"), וכל "אולי" הולך למאגר המדויק. ככה false positive עולה לך ב-latency, אף פעם לא בנכונות.</p>`
      }
    }
  ],
  diagram: `Bloom (1%, k=7):   bits/item 9.6 | 0.1%: 14.4 | 0.01%: 19.2      (+4.8 bits per 10x)
                   100M items -> 120 MB      fill to 2x -> FP 1% -> 15.7%

HLL (Redis):       16,384 registers x 6 bits = 12 KB   err = 1.04/sqrt(16384) = 0.81%
                   day1 + day2 + ... (counts)  = WRONG
                   PFMERGE(day1, day2, ...)    = right, same 0.81%

CMS:               w = ceil(e/eps)  d = ceil(ln(1/delta))   est <= true + eps*N
                   1B events, eps=1e-5, delta=0.1% -> 271,829 x 7 x 4 B = 7.6 MB`,
  handsOn: [
    {
      cmd: `python3 -c "import math; n=100e6; [print(p, round(-math.log(p)/math.log(2)**2,2), 'bits/item', math.ceil(-math.log(p)/math.log(2)), 'hashes', round(n*-math.log(p)/math.log(2)**2/8/1e6), 'MB') for p in (0.01, 0.001, 0.0001)]"`,
      what: { en: "Bloom filter sizing for 100M items at three false-positive rates. Change n to your own count (times growth).", he: "חישוב גודל Bloom filter ל-100M פריטים בשלושה שיעורי false positives. תשנה את n לכמות שלך (כפול הגדילה)." }
    },
    {
      cmd: `redis-cli BF.RESERVE seen:ids 0.01 1000000 && redis-cli BF.ADD seen:ids user:42 && redis-cli BF.EXISTS seen:ids user:43 && redis-cli BF.INFO seen:ids`,
      what: { en: "Needs Redis 8+ (or Redis Stack). BF.INFO shows capacity, size in bytes, number of sub-filters and items inserted. Compare the size with 1M × 9.6 bits ≈ 1.2 MB.", he: "דורש Redis 8 ומעלה (או Redis Stack). <code>BF.INFO</code> מראה capacity, גודל בבייטים, מספר sub-filters וכמה פריטים הוכנסו. תשווה את הגודל ל-1M כפול 9.6 ביטים, בערך 1.2 MB." }
    },
    {
      cmd: `seq 1 200000 | awk '{print "PFADD uv:test u"$1}' | redis-cli > /dev/null && redis-cli PFCOUNT uv:test && redis-cli MEMORY USAGE uv:test`,
      what: { en: "Insert 200,000 distinct ids into a HyperLogLog, then read the estimate (expect within about ±1,600 of 200,000 at 1σ) and the memory (about 12 KB once dense).", he: "מכניסים 200,000 מזהים שונים ל-HyperLogLog, ואז קוראים את ההערכה (צפוי בטווח של בערך 1,600 מ-200,000 ב-1σ) ואת הזיכרון (בערך 12 KB אחרי המעבר ל-dense)." }
    },
    {
      cmd: `redis-cli CMS.INITBYPROB ips 0.001 0.002 && redis-cli CMS.INCRBY ips 10.0.0.7 500 10.0.0.9 3 && redis-cli CMS.QUERY ips 10.0.0.7 10.0.0.9 && redis-cli CMS.INFO ips`,
      what: { en: "Create a Count-Min Sketch and read its real width and depth from CMS.INFO (Redis uses 2/error and log2(1/probability), not e/ε and ln(1/δ)).", he: "יוצרים Count-Min Sketch וקוראים את ה-width וה-depth האמיתיים מ-<code>CMS.INFO</code> (Redis משתמש ב-<code>2/error</code> וב-<code>log2(1/probability)</code>, לא ב-<code>e/ε</code> וב-<code>ln(1/δ)</code>)." }
    }
  ],
  mnemonic: {
    en: "\"Ten bits, one percent; five more bits, ten times better.\" HLL: twelve KB, point-eight percent, merge never add. CMS: elephants only, error is a slice of the whole stream.",
    he: "\"עשרה ביטים, אחוז אחד; עוד חמישה ביטים, פי עשר יותר טוב.\" HLL: שנים-עשר KB, שמונה עשיריות האחוז, ממזגים ולא מחברים. CMS: רק פילים, השגיאה היא פרוסה מכל ה-stream."
  },
  pitfalls: [
    { en: "Sizing a Bloom filter for today's item count. At 2x the design capacity a 1% filter is at 15.7%, and the only symptom is the database slowly getting busier.", he: "להגדיר Bloom filter לפי כמות הפריטים של היום. ב-2x מה-capacity המתוכנן, filter של 1% נמצא ב-15.7%, והסימפטום היחיד הוא DB שנהיה עמוס יותר לאט לאט." },
    { en: "Summing daily unique users to get weekly or monthly uniques. Store one HLL per day and PFMERGE or PFCOUNT across keys; the union keeps the 0.81% error.", he: "לסכום משתמשים ייחודיים יומיים כדי לקבל ייחודיים שבועיים או חודשיים. שומרים HLL אחד לכל יום ומריצים PFMERGE או PFCOUNT על כמה keys, והאיחוד שומר על שגיאה של 0.81%." },
    { en: "Reading small values out of a Count-Min Sketch. The error is ε times the whole stream, so a client with 50 requests can show as thousands; only trust estimates well above ε·N.", he: "לקרוא ערכים קטנים מ-Count-Min Sketch. השגיאה היא ε כפול כל ה-stream, אז client עם 50 בקשות יכול להיראות כמו אלפים. סומכים רק על הערכות שגבוהות בהרבה מ-ε·N." },
    { en: "Using a sketch where an exact answer is owed (billing, quotas, compliance) or where you need deletes with a plain Bloom filter.", he: "להשתמש ב-sketch איפה שחייבים תשובה מדויקת (חיוב, מכסות, compliance), או איפה שצריך למחוק עם Bloom filter רגיל." }
  ],
  interview: [
    {
      q: { en: "Size a Bloom filter for 500M keys at 0.1% false positives. How much memory, how many hashes, and what happens at 1B keys?", he: "תגדיר Bloom filter ל-500M מפתחות ב-0.1% false positives. כמה זיכרון, כמה פונקציות hash, ומה קורה ב-1B מפתחות?" },
      a: { en: "14.4 bits per key × 500M ≈ 7.2 Gbit ≈ 900 MB, k = 10. At 1B keys in a non-scaling filter the false-positive rate climbs to about 5.7% ((1 − e^(−10·2/14.4))^10), almost 6x the target, so I'd size for the 12-month count with headroom, rotate by time if the question is 'seen recently', or use a scalable filter and accept slower lookups across sub-filters. If 900 MB is too much on one node, shard the filter by key hash.", he: "14.4 ביטים למפתח כפול 500M, בערך 7.2 Gbit שהם בערך 900 MB, ו-k = 10. ב-1B מפתחות ב-filter שלא גדל, שיעור ה-false positives מטפס לבערך 5.7%, לפי <code>(1 − e^(−10·2/14.4))^10</code>, כמעט פי 6 מהיעד. לכן הייתי מגדיר לפי הכמות בעוד 12 חודשים עם מרווח, מחליף לפי זמן אם השאלה היא 'ראינו לאחרונה', או משתמש ב-filter שגדל ומקבל בדיקות איטיות יותר על פני sub-filters. אם 900 MB זה יותר מדי ל-node אחד, מפצלים את ה-filter לפי hash של המפתח." }
    },
    {
      q: { en: "Product wants unique users per day, per week and per 30 days for 5,000 pages, with Redis. Design it and state the error.", he: "המוצר רוצה משתמשים ייחודיים ליום, לשבוע ול-30 יום עבור 5,000 דפים, עם Redis. תתכנן ותגיד מה השגיאה." },
      a: { en: "One HLL per page per day (PFADD on each visit), TTL around 35 days. Weekly and 30-day numbers come from PFCOUNT across the daily keys or a nightly PFMERGE into rollup keys, never from summing daily counts. Memory: at most 5,000 × 35 × 12 KB ≈ 2.1 GB if all were dense, much less in practice because small pages stay sparse. Error: about 0.81% standard error at every level, ±1.6% at 95%. If they need overlaps between pages or exact numbers for billing, that is a different system.", he: "HLL אחד לכל דף לכל יום (PFADD בכל ביקור), עם TTL של בערך 35 יום. המספרים השבועיים ושל 30 יום מגיעים מ-PFCOUNT על ה-keys היומיים או מ-PFMERGE לילי ל-keys מסכמים, אף פעם לא מסכום של ספירות יומיות. זיכרון: לכל היותר <code>5,000 × 35 × 12 KB</code>, בערך 2.1 GB אם כולם dense, ובפועל הרבה פחות כי דפים קטנים נשארים sparse. שגיאה: standard error של בערך 0.81% בכל רמה, ו-1.6% לכל כיוון ב-95%. אם צריך חפיפות בין דפים או מספרים מדויקים לחיוב, זו מערכת אחרת." }
    },
    {
      q: { en: "Why does a Count-Min Sketch only overestimate, and how do you choose its width?", he: "למה Count-Min Sketch רק מעריך יתר, ואיך בוחרים את הרוחב שלו?" },
      a: { en: "Every item increments its counter in each row and other items can only add to those counters through collisions, never subtract; taking the minimum across rows picks the least-polluted one. Width sets the error: w = e/ε gives at most ε·N extra with probability 1 − δ, where d = ln(1/δ). So I pick ε from the smallest count I care about divided by the total stream size, then check memory: w × d × 4 bytes.", he: "כל פריט מגדיל את המונה שלו בכל שורה, ופריטים אחרים יכולים רק להוסיף למונים האלה דרך התנגשויות, אף פעם לא להחסיר. לקיחת המינימום בין השורות בוחרת את המונה הכי פחות מזוהם. הרוחב קובע את השגיאה: <code>w = e/ε</code> נותן לכל היותר ε·N עודף, בהסתברות <code>1 − δ</code>, כש-<code>d = ln(1/δ)</code>. אז אני בוחר את ε לפי הספירה הקטנה ביותר שחשובה לי חלקי גודל ה-stream כולו, ובודק זיכרון: <code>w × d × 4</code> בייטים." }
    }
  ],
  quiz: [
    {
      q: { en: "How much memory does a Bloom filter need for 100M items at 1% false positives?", he: "כמה זיכרון צריך Bloom filter בשביל 100M פריטים ב-1% false positives?" },
      options: [
        { en: "About 12 MB", he: "בערך 12 MB" },
        { en: "About 800 MB, one 8-byte slot per item", he: "בערך 800 MB, משבצת של 8 בייט לכל פריט" },
        { en: "About 120 MB (9.6 bits per item)", he: "בערך 120 MB (9.6 ביטים לפריט)" },
        { en: "It depends on the key size", he: "זה תלוי בגודל המפתח" }
      ],
      answer: 2,
      explain: { en: "−ln(0.01) / (ln 2)² ≈ 9.585 bits per item; 100M × 9.585 bits ≈ 958 Mbit ≈ 120 MB, regardless of how long the keys are.", he: "<code>−ln(0.01) / (ln 2)²</code> הוא בערך 9.585 ביטים לפריט, ו-100M כפול 9.585 ביטים זה בערך 958 Mbit, כלומר 120 MB, בלי קשר לאורך המפתחות." }
    },
    {
      q: { en: "Each day has about 1M unique users. What is the right way to get weekly uniques from Redis HLLs?", he: "בכל יום יש בערך מיליון משתמשים ייחודיים. מה הדרך הנכונה לקבל ייחודיים שבועיים מ-HLL-ים ב-Redis?" },
      options: [
        { en: "PFCOUNT across the seven daily keys (or PFMERGE them)", he: "PFCOUNT על שבעת ה-keys היומיים (או PFMERGE שלהם)" },
        { en: "Sum the seven daily PFCOUNT results", he: "לסכום את שבע תוצאות ה-PFCOUNT היומיות" },
        { en: "Average the daily counts and multiply by 7", he: "ממוצע של הספירות היומיות כפול 7" },
        { en: "It can't be done; HLLs don't combine", he: "אי אפשר, HLL-ים לא מתחברים" }
      ],
      answer: 0,
      explain: { en: "HLLs merge exactly (register-wise max), so the union keeps the 0.81% error. Summing counts the same returning user once per day.", he: "HLL-ים מתמזגים בצורה מדויקת (max על כל register), אז האיחוד שומר על שגיאה של 0.81%. סכום סופר את אותו משתמש חוזר פעם אחת בכל יום." }
    },
    {
      q: { en: "A Count-Min Sketch with ε = 1e-5 has seen 1B events. It reports 6,000 for one IP. What can you conclude?", he: "Count-Min Sketch עם ε = 1e-5 ראה מיליארד events. הוא מדווח 6,000 עבור IP אחד. מה אפשר להסיק?" },
      options: [
        { en: "The IP sent exactly 6,000 requests", he: "ה-IP שלח בדיוק 6,000 בקשות" },
        { en: "The IP sent at least 6,000 requests", he: "ה-IP שלח לפחות 6,000 בקשות" },
        { en: "The IP sent between 5,990 and 6,010 requests", he: "ה-IP שלח בין 5,990 ל-6,010 בקשות" },
        { en: "Very little: the true count is at most 6,000 and could be near zero, since ε·N = 10,000", he: "מעט מאוד: הספירה האמיתית היא לכל היותר 6,000 ויכולה להיות קרובה לאפס, כי ε·N = 10,000" }
      ],
      answer: 3,
      explain: { en: "CMS never underestimates, so 6,000 is an upper bound. The overestimate can be up to ε·N = 10,000, larger than the value itself, so this estimate is noise.", he: "CMS אף פעם לא מעריך בחסר, אז 6,000 הוא חסם עליון. ההערכת היתר יכולה להגיע ל-ε·N, כלומר 10,000, יותר מהערך עצמו, אז ההערכה הזו היא רעש." }
    },
    {
      q: { en: "A non-scaling 1% Bloom filter sized for 100M now holds 200M items. Roughly what is its false-positive rate?", he: "Bloom filter של 1% שלא גדל, שהוגדר ל-100M, מחזיק עכשיו 200M פריטים. מה בערך שיעור ה-false positives שלו?" },
      options: [
        { en: "2%, double the items, double the rate", he: "2%, פי שניים פריטים, פי שניים שיעור" },
        { en: "About 16%", he: "בערך 16%" },
        { en: "Still 1%; Bloom filters keep their rate", he: "עדיין 1%, Bloom filters שומרים על השיעור" },
        { en: "It rejects new inserts once full", he: "הוא דוחה הכנסות חדשות כשהוא מלא" }
      ],
      answer: 1,
      explain: { en: "With k = 7 and m/n halved to 4.8 bits per item, (1 − e^(−7·2/9.585))^7 ≈ 15.7%. The decay is far worse than linear, and inserts never fail, so nothing warns you.", he: "עם k = 7 וחצי מהביטים לפריט (4.8), החישוב <code>(1 − e^(−7·2/9.585))^7</code> נותן בערך 15.7%. ההידרדרות הרבה יותר גרועה מלינארית, והכנסות אף פעם לא נכשלות, אז שום דבר לא מזהיר אותך." }
    }
  ],
  related: ["infra-data-structures", "algo-similarity-dedup", "redis-deep", "caching-deep", "db-storage-engines", "math-probability-for-ops", "math-napkin-estimation", "math-sorting-in-practice"]
});

INFRA.lessons.push({
  id: "math-canary-ab-decisions",
  track: "math",
  order: 15,
  icon: "🐤",
  level: 3,
  minutes: 16,
  title: {
    en: "Canary and A/B decisions: when is a difference real?",
    he: "החלטות canary ו-A/B: מתי הבדל הוא אמיתי?"
  },
  tldr: {
    en: "An error rate is a proportion with standard error √(p(1−p)/n), so 15 errors in 2,000 canary requests (0.75%) is not proof of a regression against a 0.5% baseline (z ≈ 1.5); detecting 0.5% to 0.75% takes about 6,000 canary requests, which is traffic share × time; decide the sample size before you look, never stop at the first 'significant' minute, and pair a loose always-on guardrail with a strict fixed-horizon test.",
    he: "Error rate הוא שיעור, ולשיעור שנמדד על מעט בקשות יש standard error גדול. לכן 15 שגיאות ב-2,000 בקשות של canary (0.75%) הן לא הוכחה לרגרסיה מול baseline של 0.5% (z בערך 1.5). כדי לזהות מעבר מ-0.5% ל-0.75% צריך בערך 6,000 בקשות ב-canary, וזה אחוז התעבורה כפול הזמן. מחליטים על ה-sample size לפני שמסתכלים, אף פעם לא עוצרים בדקה הראשונה שנראית מובהקת, ומצמידים guardrail רופף שרץ כל הזמן למבחן קפדני עם אופק קבוע."
  },
  analogy: {
    en: "A new player misses 15 free throws out of 2,000; the veteran misses 0.5%. Is the rookie worse? Maybe, but a few lucky or unlucky shots move his number a lot, while the veteran's 38,000 shots barely move. Judge him after every throw and bench him the first time he looks bad, and you will bench good players too. Decide how many throws you need, let him take them, then judge, while still pulling him at once if he starts throwing the ball into the stands.",
    he: "שחקן חדש מחטיא 15 זריקות עונשין מתוך 2,000, והוותיק מחטיא 0.5%. החדש גרוע יותר? אולי, אבל כמה זריקות של מזל או חוסר מזל מזיזות את המספר שלו הרבה, בעוד ש-38,000 הזריקות של הוותיק כמעט לא זזות. אם שופטים אותו אחרי כל זריקה ומושיבים אותו על הספסל בפעם הראשונה שהוא נראה רע, תושיב גם שחקנים טובים. מחליטים כמה זריקות צריך, נותנים לו לזרוק אותן, ורק אז שופטים. ועדיין מוציאים אותו מיד אם הוא מתחיל לזרוק את הכדור ליציע."
  },
  sections: [
    {
      h: { en: "An error rate is a proportion, and proportions are noisy", he: "Error rate הוא שיעור, ושיעורים רועשים" },
      body: {
        en: `<p>Each request is a coin flip that comes up "error" with probability p. Over n requests the observed rate has a standard error of:</p>
<pre>SE = √( p(1 − p) / n )

canary: 15 errors / 2,000 requests = 0.75%
SE     = √(0.0075 × 0.9925 / 2,000) = 0.193%
95% CI ≈ 0.75% ± 1.96 × 0.193% = 0.37% ... 1.13%</pre>
<p>The canary's true error rate could be anywhere from 0.37% (better than the 0.5% baseline) to 1.13% (more than double). With small counts (under ~10 errors) the normal approximation is rough; use a Wilson interval or an exact test, but the order of magnitude is the point.</p>
<p>The flip side is the <strong>rule of three</strong> from <code>math-probability-for-ops</code>: 0 errors in n requests means the true rate is below about 3/n at 95%. A canary with 0 errors in 2,000 requests has proven only "under 0.15%". To prove it is under the 0.5% baseline you need about <code>3 / 0.005 = 600</code> clean requests, and to show it's not <em>slightly</em> worse you need far more, as the next sections show.</p>`,
        he: `<p>כל בקשה היא הטלת מטבע שיוצאת "שגיאה" בהסתברות p. על פני n בקשות, לשיעור שנמדד יש standard error של:</p>
<pre>SE = √( p(1 − p) / n )

canary: 15 errors / 2,000 requests = 0.75%
SE     = √(0.0075 × 0.9925 / 2,000) = 0.193%
95% CI ≈ 0.75% ± 1.96 × 0.193% = 0.37% ... 1.13%</pre>
<p>ה-error rate האמיתי של ה-canary יכול להיות כל דבר מ-0.37% (טוב יותר מה-baseline של 0.5%) ועד 1.13% (יותר מכפול). בספירות קטנות (פחות מבערך 10 שגיאות) הקירוב הנורמלי גס, ועדיף Wilson interval או מבחן מדויק, אבל סדר הגודל הוא העיקר.</p>
<p>הצד השני של המטבע הוא <strong>כלל השלוש</strong> מהשיעור <code>math-probability-for-ops</code>: אפס שגיאות ב-n בקשות אומר שהשיעור האמיתי נמוך מבערך 3/n, ברמת ביטחון של 95%. Canary עם אפס שגיאות ב-2,000 בקשות הוכיח רק "מתחת ל-0.15%". כדי להוכיח שהוא מתחת ל-baseline של 0.5% צריך בערך <code>3 / 0.005 = 600</code> בקשות נקיות, וכדי להראות שהוא לא גרוע <em>קצת</em> צריך הרבה יותר, כמו שהסעיפים הבאים מראים.</p>`
      }
    },
    {
      h: { en: "Worked example: is 15 in 2,000 worse than 0.5%?", he: "דוגמה מחושבת: האם 15 מתוך 2,000 גרוע יותר מ-0.5%?" },
      body: {
        en: `<p>Same 40-minute window, 5% of traffic on the canary. Stable served 38,000 requests with 190 errors (0.5%); the canary served 2,000 with 15 errors (0.75%). The two-proportion z-test (NIST e-Handbook, section 7.3.3) asks how many standard errors apart the two rates are:</p>
<pre>pooled p = (15 + 190) / (2,000 + 38,000) = 205 / 40,000 = 0.5125%
SE       = √( p(1 − p) × (1/2,000 + 1/38,000) )
         = √( 0.005125 × 0.994875 × 0.000526 ) = 0.1638%
z        = (0.75% − 0.50%) / 0.1638% = 1.53

one-sided p-value (canary worse) = 0.063     → not significant at 5%
Fisher's exact test, one-sided     = 0.091     (more honest at 15 errors)</pre>
<p>Verdict: <strong>not enough evidence of a regression, and not enough evidence of safety either</strong>. "Not significant" does not mean "same". How big a regression can 2,000 canary requests reliably catch? With 80% power at 5% one-sided, about <strong>0.5% to 0.96%</strong>, almost a doubling. A 50% increase in errors would usually slip through.</p>
<p>Two habits this example teaches: compare against <strong>stable in the same window</strong> (time of day, traffic mix and downstream incidents hit both), and test <strong>one-sided</strong> when the decision is "roll back if worse": you don't roll back a canary for being better.</p>`,
        he: `<p>אותו חלון של 40 דקות, 5% מהתעבורה על ה-canary. ה-stable שירת 38,000 בקשות עם 190 שגיאות (0.5%), וה-canary שירת 2,000 עם 15 שגיאות (0.75%). ה-two-proportion z-test (ה-e-Handbook של NIST, סעיף 7.3.3) שואל כמה standard errors מפרידים בין שני השיעורים:</p>
<pre>pooled p = (15 + 190) / (2,000 + 38,000) = 205 / 40,000 = 0.5125%
SE       = √( p(1 − p) × (1/2,000 + 1/38,000) )
         = √( 0.005125 × 0.994875 × 0.000526 ) = 0.1638%
z        = (0.75% − 0.50%) / 0.1638% = 1.53

one-sided p-value (canary worse) = 0.063     → not significant at 5%
Fisher's exact test, one-sided     = 0.091     (more honest at 15 errors)</pre>
<p>פסק הדין: <strong>אין מספיק ראיות לרגרסיה, וגם אין מספיק ראיות שזה בטוח</strong>. "לא מובהק" זה לא "אותו דבר". איזו רגרסיה 2,000 בקשות ב-canary יכולות לתפוס באמינות? ב-power של 80% וב-5% חד-צדדי, בערך <strong>מ-0.5% ל-0.96%</strong>, כמעט הכפלה. עלייה של 50% בשגיאות תחמוק ברוב הפעמים.</p>
<p>שני הרגלים שהדוגמה מלמדת: משווים מול <strong>ה-stable באותו חלון זמן</strong> (שעה ביום, תמהיל תעבורה ותקלות downstream פוגעים בשניהם), ובודקים <strong>חד-צדדית</strong> כשההחלטה היא "rollback אם גרוע יותר", כי לא עושים rollback ל-canary בגלל שהוא טוב יותר.</p>`
      }
    },
    {
      h: { en: "Sample size: traffic share × time", he: "Sample size: אחוז תעבורה כפול זמן" },
      body: {
        en: `<p>To detect a change from p<sub>0</sub> to p<sub>1</sub> with confidence 1 − α and power 1 − β (equal groups):</p>
<pre>n per group = ( z_α·√(2·p̄(1 − p̄)) + z_β·√(p0(1 − p0) + p1(1 − p1)) )² / (p1 − p0)²
              p̄ = (p0 + p1)/2,  z_α = 1.96 (95% two-sided) or 1.645 (one-sided),  z_β = 0.84 (80% power)

0.5% → 0.75%, 95% two-sided, 80% power:  ≈ 15,600 requests per group
same, stable 19x larger (5% canary):     ≈ 7,570 canary requests   (two-sided)
                                         ≈ 6,050 canary requests   (one-sided)</pre>
<p>The rule hiding in the formula: n scales with <strong>1 / (difference)²</strong>. Half the regression, four times the traffic. And with a big stable side, the canary is the bottleneck. Now turn requests into wall-clock time:</p>
<table><tr><th>Service traffic</th><th>Canary share</th><th>Canary requests needed (one-sided)</th><th>Time</th></tr>
<tr><td>500 req/s</td><td>5%</td><td>~6,050</td><td>~4 min</td></tr>
<tr><td>50 req/s</td><td>5%</td><td>~6,050</td><td>~40 min</td></tr>
<tr><td>5 req/s</td><td>5%</td><td>~6,050</td><td>~6.7 h</td></tr>
<tr><td>5 req/s</td><td>25%</td><td>~7,900 (the stable side is smaller now)</td><td>~1.8 h</td></tr></table>
<p>So a fixed "10-minute canary" is a decent test on a busy service and theatre on a quiet one. For low-traffic services: raise the canary share (accepting more exposure), run longer, add synthetic traffic for coverage, aggregate across regions, or state plainly that the canary only catches large regressions (say 5x) and rely on SLO burn-rate alerts after full rollout.</p>`,
        he: `<p>כדי לזהות שינוי מ-<bdi dir="ltr">p<sub>0</sub></bdi> ל-<bdi dir="ltr">p<sub>1</sub></bdi> ברמת ביטחון של 1 − α וב-power של 1 − β (קבוצות שוות):</p>
<pre>n per group = ( z_α·√(2·p̄(1 − p̄)) + z_β·√(p0(1 − p0) + p1(1 − p1)) )² / (p1 − p0)²
              p̄ = (p0 + p1)/2,  z_α = 1.96 (95% two-sided) or 1.645 (one-sided),  z_β = 0.84 (80% power)

0.5% → 0.75%, 95% two-sided, 80% power:  ≈ 15,600 requests per group
same, stable 19x larger (5% canary):     ≈ 7,570 canary requests   (two-sided)
                                         ≈ 6,050 canary requests   (one-sided)</pre>
<p>הכלל שמתחבא בנוסחה: n גדל לפי <strong>אחד חלקי ההפרש בריבוע</strong>. חצי מהרגרסיה, פי ארבע תעבורה. וכשצד ה-stable גדול, ה-canary הוא צוואר הבקבוק. עכשיו נהפוך בקשות לזמן:</p>
<table><tr><th>תעבורת השירות</th><th>החלק של ה-canary</th><th>בקשות canary נדרשות (חד-צדדי)</th><th>זמן</th></tr>
<tr><td>500 req/s</td><td>5%</td><td>~6,050</td><td>~4 דקות</td></tr>
<tr><td>50 req/s</td><td>5%</td><td>~6,050</td><td>~40 דקות</td></tr>
<tr><td>5 req/s</td><td>5%</td><td>~6,050</td><td>~6.7 שעות</td></tr>
<tr><td>5 req/s</td><td>25%</td><td>~7,900 (צד ה-stable קטן יותר עכשיו)</td><td>~1.8 שעות</td></tr></table>
<p>כלומר "canary של 10 דקות" קבוע הוא מבחן סביר בשירות עמוס, והצגה בשירות שקט. בשירותים עם תעבורה נמוכה: מגדילים את החלק של ה-canary (ומקבלים יותר חשיפה), מריצים יותר זמן, מוסיפים תעבורה סינתטית בשביל כיסוי, מאחדים בין regions, או אומרים בגלוי שה-canary תופס רק רגרסיות גדולות (נגיד פי 5) וסומכים על התראות SLO burn rate אחרי ה-rollout המלא.</p>`
      }
    },
    {
      h: { en: "Peeking: why checking every minute lies, and what the tools do", he: "Peeking: למה בדיקה כל דקה משקרת, ומה הכלים עושים" },
      body: {
        en: `<p>Run the z-test once at a planned horizon and a healthy canary fails it 5% of the time, by design. Run it <em>every minute for an hour</em> and stop at the first z &gt; 1.645, and the false alarms add up. A simulation of a canary identical to stable (0.5% errors, 5% of 50 req/s):</p>
<pre>one test at 60 min:          5.3% false rollbacks
test every minute, stop at
first "significant" result:  30.7% false rollbacks</pre>
<p>The same trap in reverse: stopping at the first minute that looks fine promotes bad canaries. Fixes, from simplest to fanciest:</p>
<ul><li><strong>Fixed horizon</strong>: compute n in advance, let the canary reach it, test once.</li>
<li><strong>Require repeated failures</strong>: if each check has a 5% false-fail chance and checks were independent, failing 3 of 10 happens about 1.2% of the time, versus 40% for "any 1 of 10". Overlapping query windows make checks correlated, so the real number is higher.</li>
<li><strong>Sequential tests</strong> built for continuous monitoring (SPRT, alpha-spending boundaries): stricter early, looser later, valid at every look.</li></ul>
<p><strong>What the tools actually do</strong> (check the docs for your version):</p>
<ul><li><strong>Argo Rollouts</strong> (<code>k8s-argo-rollouts</code>): each measurement is compared to a <code>successCondition</code> or <code>failureCondition</code> you write; <code>failureLimit</code> (default 0) is how many failed measurements are tolerated, and <code>count</code> and <code>interval</code> set the horizon. No statistics are built in: the test is whatever your query computes. It also has a Kayenta provider.</li>
<li><strong>Flagger</strong>: checks metrics every <code>interval</code> (default 60s) against thresholds and rolls back after <code>threshold</code> failed checks. Its docs give the timing: the minimum time to promote is <code>interval × (maxWeight / stepWeight)</code>, and a rollback takes <code>interval × threshold</code>.</li>
<li><strong>Kayenta</strong> (Spinnaker's automated canary analysis): compares canary and baseline per metric with a <strong>Mann-Whitney U test</strong> at 98% confidence plus an effect-size tolerance, scores the canary as the share of metrics that pass, and applies your <code>marginalThreshold</code> and <code>passThreshold</code>.</li></ul>`,
        he: `<p>מריצים את ה-z-test פעם אחת באופק שתוכנן מראש, ו-canary בריא נכשל בו 5% מהזמן, וזה בכוונה. מריצים אותו <em>כל דקה במשך שעה</em> ועוצרים ב-z &gt; 1.645 הראשון, וההתראות השגויות מצטברות. סימולציה של canary זהה ל-stable (0.5% שגיאות, 5% מ-50 בקשות לשנייה):</p>
<pre>one test at 60 min:          5.3% false rollbacks
test every minute, stop at
first "significant" result:  30.7% false rollbacks</pre>
<p>אותה מלכודת בכיוון ההפוך: עצירה בדקה הראשונה שנראית בסדר מקדמת canaries רעים. הפתרונות, מהפשוט למתוחכם:</p>
<ul><li><strong>אופק קבוע</strong>: מחשבים n מראש, נותנים ל-canary להגיע אליו, ובודקים פעם אחת.</li>
<li><strong>לדרוש כישלונות חוזרים</strong>: אם לכל בדיקה יש 5% סיכוי לכישלון שגוי והבדיקות בלתי תלויות, כישלון ב-3 מתוך 10 קורה בערך ב-1.2% מהמקרים, לעומת 40% לכישלון אחד כלשהו מתוך 10. חלונות query חופפים הופכים את הבדיקות לתלויות, אז המספר האמיתי גבוה יותר.</li>
<li><strong>מבחנים סדרתיים</strong> שנבנו לניטור רציף (SPRT, גבולות alpha-spending): קפדניים בהתחלה, רופפים יותר בהמשך, ותקפים בכל הסתכלות.</li></ul>
<p><strong>מה הכלים עושים בפועל</strong> (תבדוק בתיעוד של הגרסה שלך):</p>
<ul><li><strong>Argo Rollouts</strong> (השיעור <code>k8s-argo-rollouts</code>): כל measurement מושווה ל-<code>successCondition</code> או ל-<code>failureCondition</code> שאתה כותב. <code>failureLimit</code> (ברירת מחדל 0) הוא כמה measurements כושלים נסבלים, ו-<code>count</code> ו-<code>interval</code> קובעים את האופק. אין סטטיסטיקה מובנית: המבחן הוא מה שה-query שלך מחשב. יש לו גם provider של Kayenta.</li>
<li><strong>Flagger</strong>: בודק metrics כל <code>interval</code> (ברירת מחדל 60 שניות) מול ספים, ועושה rollback אחרי <code>threshold</code> בדיקות שנכשלו. התיעוד שלו נותן את הזמנים: הזמן המינימלי ל-promote הוא <code>interval × (maxWeight / stepWeight)</code>, ו-rollback לוקח <code>interval × threshold</code>.</li>
<li><strong>Kayenta</strong> (ה-automated canary analysis של Spinnaker): משווה בין ה-canary ל-baseline בכל metric עם <strong>Mann-Whitney U test</strong> ברמת ביטחון של 98% ועוד סף של effect size, נותן ל-canary ציון לפי החלק של ה-metrics שעברו, ומפעיל את ה-<code>marginalThreshold</code> וה-<code>passThreshold</code> שלך.</li></ul>`
      }
    },
    {
      h: { en: "Latency, A/B metrics and sample ratio mismatch", he: "Latency, מדדי A/B ו-sample ratio mismatch" },
      body: {
        en: `<p><strong>Latency is not a proportion</strong>, and its mean lies (see <code>math-statistics-for-metrics</code>). Two practical options:</p>
<ul><li>Turn it into a proportion: "fraction of requests slower than 300 ms", from the histogram bucket at the SLO threshold. Then everything in this lesson applies unchanged: 0.8% slow on stable vs 1.2% on the canary is the same z-test.</li>
<li>Compare whole distributions with a rank test (Mann-Whitney U, as Kayenta does), not two averaged p99 numbers.</li></ul>
<p><strong>A/B tests use the same math</strong> on business metrics: conversion 3.0% vs 3.3% is a two-proportion test with p around 3%, which needs about <code>(1.96 + 0.84)² × 2 × 0.0315 × 0.9685 / 0.003² ≈ 53,000</code> users per arm. Randomize by <strong>user</strong>, not by request, or one user's 40 page views count as 40 independent samples and every test looks significant.</p>
<p><strong>Check the split before the result.</strong> If you configured 5% and the canary got 3.2% of requests, something is broken: sticky sessions, retries landing on stable, a health check excluding pods, or a client that bypasses the router. That is a <em>sample ratio mismatch</em>; a chi-square test on the counts catches it, and when it fires, don't trust any metric from that run.</p>`,
        he: `<p><strong>Latency הוא לא שיעור</strong>, והממוצע שלו משקר (ראה <code>math-statistics-for-metrics</code>). שתי אפשרויות מעשיות:</p>
<ul><li>להפוך אותו לשיעור: "החלק של הבקשות שאיטיות מ-300 ms", מה-bucket של ה-histogram על סף ה-SLO. אז כל מה שבשיעור הזה עובד בלי שינוי: 0.8% בקשות איטיות ב-stable מול 1.2% ב-canary זה אותו z-test.</li>
<li>להשוות התפלגויות שלמות עם מבחן דירוג (Mann-Whitney U, כמו ש-Kayenta עושה), ולא שני מספרי p99 ממוצעים.</li></ul>
<p><strong>מבחני A/B משתמשים באותה מתמטיקה</strong> על מדדים עסקיים: conversion של 3.0% מול 3.3% זה מבחן של שני שיעורים עם p של בערך 3%, וצריך בערך <code>(1.96 + 0.84)² × 2 × 0.0315 × 0.9685 / 0.003² ≈ 53,000</code> משתמשים בכל זרוע. עושים רנדומיזציה לפי <strong>משתמש</strong> ולא לפי בקשה, אחרת 40 צפיות בדף של משתמש אחד נספרות כ-40 דגימות בלתי תלויות, וכל מבחן נראה מובהק.</p>
<p><strong>בודקים את החלוקה לפני התוצאה.</strong> אם הגדרת 5% וה-canary קיבל 3.2% מהבקשות, משהו שבור: sticky sessions, retries שנוחתים על ה-stable, health check שמוציא Pods, או client שעוקף את ה-router. לזה קוראים <em>sample ratio mismatch</em>. מבחן chi-square על הספירות תופס את זה, וכשהוא מתריע, לא סומכים על אף metric מאותה הרצה.</p>`
      }
    },
    {
      h: { en: "Practical rollback rules", he: "כללי rollback מעשיים" },
      body: {
        en: `<p>Two layers, because they answer different questions:</p>
<ol><li><strong>Guardrail, always on, loose</strong>: "is the canary on fire?" Abort at once if the canary error rate is at least 10x baseline (here 5%) over at least 200 requests. At a true 0.5%, 10 or more errors in 200 is so unlikely (about 1 in 10 million) that checking it every minute is safe.</li>
<li><strong>Verdict, once, strict</strong>: "is it slightly worse?" At the planned sample size (here ~6,000 canary requests), run a one-sided test against stable in the same window. Below that size the answer is "keep waiting", never "pass".</li></ol>
<p>Plus: no data is a failure, not a pass; check the traffic split; and write down which regression size the canary can detect, so nobody believes it catches more.</p>
<pre>metrics:
  - name: guardrail                      # background, every minute
    interval: 1m
    failureLimit: 0
    successCondition: result[0] &lt; 0.05
    provider:
      prometheus:
        address: http://prometheus.monitoring:9090
        query: |
          ( sum(increase(http_requests_total{app="checkout",track="canary",code=~"5.."}[10m]))
            / sum(increase(http_requests_total{app="checkout",track="canary"}[10m])) )
          and on() sum(increase(http_requests_total{app="checkout",track="canary"}[10m])) &gt;= 200
          or on() vector(0)              # below 200 requests: no verdict yet
  - name: canary-z                       # inline step at the planned horizon, once
    count: 1
    successCondition: isNaN(result[0]) || result[0] &lt; 1.645
    provider:
      prometheus:
        address: http://prometheus.monitoring:9090
        query: |   # z = (p_canary - p_stable) / sqrt(p(1-p)(1/n_canary + 1/n_stable))
          ( sum(increase(http_requests_total{app="checkout",track="canary",code=~"5.."}[45m]))
              / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
            - sum(increase(http_requests_total{app="checkout",track="stable",code=~"5.."}[45m]))
              / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) )
          / sqrt(
              ( sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m]))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 - sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m]))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
              + 1 / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) ) )</pre>
<p>Pair the <code>canary-z</code> step with a separate check that the canary really has its ~6,000 requests, and test the failure path in staging with a deliberately broken image.</p>`,
        he: `<p>שתי שכבות, כי הן עונות על שאלות שונות:</p>
<ol><li><strong>Guardrail, רץ תמיד, רופף</strong>: "ה-canary בוער?" עושים abort מיד אם ה-error rate של ה-canary הוא לפחות פי 10 מה-baseline (כאן 5%) על פני לפחות 200 בקשות. כשהשיעור האמיתי הוא 0.5%, עשר שגיאות ומעלה ב-200 בקשות זה כל כך לא סביר (בערך 1 ל-10 מיליון), שבטוח לבדוק את זה כל דקה.</li>
<li><strong>פסק דין, פעם אחת, קפדני</strong>: "הוא קצת יותר גרוע?" כשמגיעים ל-sample size המתוכנן (כאן בערך 6,000 בקשות ב-canary), מריצים מבחן חד-צדדי מול ה-stable באותו חלון. מתחת לגודל הזה התשובה היא "ממשיכים לחכות", אף פעם לא "עבר".</li></ol>
<p>ובנוסף: היעדר דאטה הוא כישלון ולא הצלחה, בודקים את חלוקת התעבורה, וכותבים איזה גודל רגרסיה ה-canary מסוגל לזהות, כדי שאף אחד לא יאמין שהוא תופס יותר.</p>
<pre>metrics:
  - name: guardrail                      # background, every minute
    interval: 1m
    failureLimit: 0
    successCondition: result[0] &lt; 0.05
    provider:
      prometheus:
        address: http://prometheus.monitoring:9090
        query: |
          ( sum(increase(http_requests_total{app="checkout",track="canary",code=~"5.."}[10m]))
            / sum(increase(http_requests_total{app="checkout",track="canary"}[10m])) )
          and on() sum(increase(http_requests_total{app="checkout",track="canary"}[10m])) &gt;= 200
          or on() vector(0)              # below 200 requests: no verdict yet
  - name: canary-z                       # inline step at the planned horizon, once
    count: 1
    successCondition: isNaN(result[0]) || result[0] &lt; 1.645
    provider:
      prometheus:
        address: http://prometheus.monitoring:9090
        query: |   # z = (p_canary - p_stable) / sqrt(p(1-p)(1/n_canary + 1/n_stable))
          ( sum(increase(http_requests_total{app="checkout",track="canary",code=~"5.."}[45m]))
              / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
            - sum(increase(http_requests_total{app="checkout",track="stable",code=~"5.."}[45m]))
              / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) )
          / sqrt(
              ( sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m]))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 - sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m]))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
              + 1 / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) ) )</pre>
<p>מצמידים לשלב ה-<code>canary-z</code> בדיקה נפרדת שב-canary באמת יש את בערך 6,000 הבקשות שלו, ובודקים את מסלול הכישלון ב-staging עם image שבור בכוונה.</p>`
      }
    }
  ],
  diagram: `noise:     15 / 2,000 = 0.75%   SE 0.19%   95% CI 0.37% .. 1.13%
test:      stable 190 / 38,000 = 0.50%   z = 0.25 / 0.164 = 1.53   p = 0.063  -> not proven
size:      0.5% -> 0.75%, 80% power, one-sided, 5% canary  ->  ~6,050 canary requests
time:      requests / (traffic x share):  50 rps x 5% -> 40 min    5 rps x 5% -> 6.7 h
peeking:   1 test at horizon -> 5% false alarms;  every minute, stop at first hit -> ~31%
rules:     guardrail (10x baseline, >= 200 req, every minute)  +  one strict test at planned n`,
  handsOn: [
    {
      cmd: `python3 -c "from math import sqrt; from statistics import NormalDist as N; x1,n1,x2,n2=15,2000,190,38000; p=(x1+x2)/(n1+n2); z=(x1/n1-x2/n2)/sqrt(p*(1-p)*(1/n1+1/n2)); print('z=%.2f one-sided p=%.3f' % (z, 1-N().cdf(z)))"`,
      what: { en: "Two-proportion z-test for the worked example (z=1.53, p=0.063). Replace the four numbers with your canary and stable error and request counts from the same window.", he: "Two-proportion z-test לדוגמה מהשיעור (z=1.53, p=0.063). תחליף את ארבעת המספרים בספירות השגיאות והבקשות של ה-canary וה-stable שלך מאותו חלון זמן." }
    },
    {
      cmd: `python3 -c "from math import sqrt; p0,p1,za,zb=0.005,0.0075,1.645,0.8416; pb=(p0+p1)/2; n=(za*sqrt(2*pb*(1-pb))+zb*sqrt(p0*(1-p0)+p1*(1-p1)))**2/(p1-p0)**2; print(round(n),'requests per group')"`,
      what: { en: "Sample size per group for equal groups, one-sided 95%, 80% power (about 12,300 here). Halve the difference and watch n grow 4x; divide n by canary requests per second to get the canary duration.", he: "Sample size לכל קבוצה בקבוצות שוות, חד-צדדי ב-95% וב-power של 80% (כאן בערך 12,300). תחצה את ההפרש ותראה את n גדל פי 4. תחלק את n בבקשות לשנייה שמגיעות ל-canary כדי לקבל את משך ה-canary." }
    },
    {
      cmd: `sum by (track) (increase(http_requests_total{app="checkout"}[30m]))`,
      what: { en: "PromQL: how many requests each side really got. Check the canary share against what you configured (sample ratio mismatch) and against the sample size you need.", he: "PromQL: כמה בקשות כל צד קיבל באמת. תשווה את החלק של ה-canary למה שהגדרת (sample ratio mismatch) ול-sample size שאתה צריך." }
    },
    {
      cmd: `kubectl argo rollouts get rollout checkout --watch`,
      what: { en: "Watch a Rollout's steps and AnalysisRuns live; then <code>kubectl get analysisrun -o yaml</code> shows each measurement's value, so you can see how close to the threshold the canary was.", he: "עוקבים בזמן אמת אחרי השלבים וה-AnalysisRuns של Rollout. אחר כך <code>kubectl get analysisrun -o yaml</code> מראה את הערך של כל measurement, ורואים כמה קרוב לסף ה-canary היה." }
    }
  ],
  mnemonic: {
    en: "\"Share times time is sample size.\" Half the effect, four times the traffic; zero errors only proves 3/n; decide n first, test once, and keep a loose guardrail for fires.",
    he: "\"אחוז כפול זמן שווה sample size.\" חצי מהאפקט, פי ארבע תעבורה. אפס שגיאות מוכיח רק 3/n. מחליטים על n קודם, בודקים פעם אחת, ומשאירים guardrail רופף לשריפות."
  },
  pitfalls: [
    { en: "Treating 'not significant' as 'safe'. 2,000 canary requests can't reliably see anything smaller than a near-doubling of a 0.5% error rate; a pass only means 'no big regression'.", he: "להתייחס ל'לא מובהק' כאילו זה 'בטוח'. 2,000 בקשות ב-canary לא יכולות לראות באמינות שום דבר קטן מכמעט הכפלה של error rate של 0.5%, ו'עבר' אומר רק 'אין רגרסיה גדולה'." },
    { en: "Checking a significance test every minute and acting on the first hit. A canary identical to stable gets rolled back about 31% of the time over an hour instead of 5%.", he: "לבדוק מבחן מובהקות כל דקה ולפעול לפי התוצאה הראשונה שנראית מובהקת. Canary זהה ל-stable יקבל rollback בערך ב-31% מהמקרים לאורך שעה, במקום 5%." },
    { en: "The same fixed canary duration for every service. Ten minutes at 500 req/s is plenty; ten minutes at 5 req/s is 150 canary requests and tells you almost nothing.", he: "אותו משך canary קבוע לכל שירות. עשר דקות ב-500 בקשות לשנייה זה יותר ממספיק. עשר דקות ב-5 בקשות לשנייה זה 150 בקשות ב-canary, וזה כמעט לא אומר כלום." },
    { en: "Comparing the canary to yesterday or to a fixed number instead of to stable in the same window, so a downstream incident or a traffic-mix change decides the rollout.", he: "להשוות את ה-canary לאתמול או למספר קבוע, במקום ל-stable באותו חלון זמן, ואז תקלה ב-downstream או שינוי בתמהיל התעבורה מחליטים על ה-rollout." }
  ],
  interview: [
    {
      q: { en: "Your canary shows 0.75% errors vs 0.5% on stable. Roll back or promote?", he: "ה-canary שלך מראה 0.75% שגיאות מול 0.5% ב-stable. rollback או promote?" },
      a: { en: "Depends on the counts. With 15 errors in 2,000 canary requests vs 190 in 38,000, z ≈ 1.5 and the one-sided p ≈ 0.06: not proven worse, not proven safe. I'd neither roll back nor promote yet; I'd keep the canary running to the sample size that detects the regression I care about (about 6,000 canary requests for 0.5% to 0.75%), while an always-on guardrail aborts at once on a large error spike. If the same 0.75% held over 20,000 canary requests, that is z ≈ 4.8: roll back.", he: "תלוי בספירות. עם 15 שגיאות ב-2,000 בקשות של canary מול 190 ב-38,000, יוצא z של בערך 1.5 ו-p חד-צדדי של בערך 0.06: לא הוכח שהוא גרוע יותר, וגם לא שהוא בטוח. עדיין לא הייתי עושה לא rollback ולא promote. הייתי ממשיך להריץ את ה-canary עד ל-sample size שמזהה את הרגרסיה שחשובה לי (בערך 6,000 בקשות ב-canary למעבר מ-0.5% ל-0.75%), כש-guardrail שרץ תמיד עושה abort מיד על קפיצת שגיאות גדולה. אם אותו 0.75% היה מחזיק על 20,000 בקשות ב-canary, זה z של בערך 4.8, ואז rollback." }
    },
    {
      q: { en: "A low-traffic internal service gets 2 req/s. How do you design its canary?", he: "שירות פנימי עם תעבורה נמוכה מקבל 2 בקשות לשנייה. איך תתכנן את ה-canary שלו?" },
      a: { en: "First the arithmetic: at a 10% share the canary sees 0.2 req/s, about 720 requests an hour, so in an hour it can only catch a large regression (several times the baseline), and zero errors proves only 'under ~0.4%'. Options: a higher share (25-50%) if the blast radius is acceptable, a longer bake (hours), synthetic traffic that exercises the main paths, aggregation across regions, and a strong guardrail on hard failures (crash loops, 5xx spikes, saturation). Then say explicitly that subtle regressions will be caught by SLO burn-rate alerts after rollout, with a fast rollback path.", he: "קודם החשבון: ב-10% ה-canary רואה 0.2 בקשות לשנייה, בערך 720 בקשות בשעה, אז בשעה הוא יכול לתפוס רק רגרסיה גדולה (כמה מונים מה-baseline), ואפס שגיאות מוכיח רק 'מתחת לבערך 0.4%'. אפשרויות: חלק גדול יותר (25% עד 50%) אם ה-blast radius מקובל, bake ארוך יותר (שעות), תעבורה סינתטית שמפעילה את המסלולים העיקריים, איחוד בין regions, ו-guardrail חזק על כשלים קשים (crash loops, קפיצות 5xx, saturation). ואז לומר במפורש שרגרסיות עדינות ייתפסו בהתראות SLO burn rate אחרי ה-rollout, עם מסלול rollback מהיר." }
    },
    {
      q: { en: "Why do automated canary tools compare latency with a rank test instead of comparing average p99s?", he: "למה כלים של canary אוטומטי משווים latency עם מבחן דירוג ולא עם השוואה של p99 ממוצעים?" },
      a: { en: "Latency is heavy-tailed, so means are dominated by a few outliers, and percentiles from different groups or windows can't be averaged. A rank test like Mann-Whitney U compares the whole distributions without assuming a shape; Kayenta does this per metric at 98% confidence with an effect-size tolerance. Alternatively, turn latency into a proportion (share of requests over the SLO threshold, from the histogram bucket) and use the same two-proportion test as for errors.", he: "ל-latency יש זנב כבד, אז ממוצעים נשלטים על ידי כמה חריגים, ואי אפשר למצע percentiles מקבוצות או מחלונות שונים. מבחן דירוג כמו Mann-Whitney U משווה את ההתפלגויות השלמות בלי להניח צורה, ו-Kayenta עושה את זה לכל metric ברמת ביטחון של 98% עם סף של effect size. אפשרות אחרת היא להפוך את ה-latency לשיעור (החלק של הבקשות מעל סף ה-SLO, מה-bucket של ה-histogram) ולהשתמש באותו מבחן של שני שיעורים כמו בשגיאות." }
    }
  ],
  quiz: [
    {
      q: { en: "A canary served 2,000 requests with 0 errors. What is the 95% upper bound on its error rate?", he: "Canary שירת 2,000 בקשות עם אפס שגיאות. מהו החסם העליון ב-95% על ה-error rate שלו?" },
      options: [
        { en: "0%: no errors means no bug", he: "0%: אין שגיאות אומר שאין באג" },
        { en: "About 0.15% (3 / 2,000)", he: "בערך 0.15% (3 חלקי 2,000)" },
        { en: "About 0.05% (1 / 2,000)", he: "בערך 0.05% (1 חלקי 2,000)" },
        { en: "About 5%", he: "בערך 5%" }
      ],
      answer: 1,
      explain: { en: "The rule of three: zero events in n trials bounds the rate below about 3/n at 95%. 3 / 2,000 = 0.15%; the exact value is 0.1497%.", he: "כלל השלוש: אפס אירועים ב-n ניסיונות חוסם את השיעור מתחת לבערך 3/n ברמת ביטחון של 95%. 3 חלקי 2,000 זה 0.15%, והערך המדויק הוא 0.1497%." }
    },
    {
      q: { en: "To detect half the regression (0.5% to 0.625% instead of 0.5% to 0.75%), the required sample size roughly...", he: "כדי לזהות חצי מהרגרסיה (מ-0.5% ל-0.625% במקום מ-0.5% ל-0.75%), ה-sample size הנדרש בערך..." },
      options: [
        { en: "Halves", he: "יורד בחצי" },
        { en: "Stays the same", he: "נשאר אותו דבר" },
        { en: "Doubles", he: "מוכפל" },
        { en: "Quadruples", he: "גדל פי 4" }
      ],
      answer: 3,
      explain: { en: "n scales with 1 / (difference)². Half the difference means about 4x the requests, so 4x the canary time at the same traffic share.", he: "n גדל לפי אחד חלקי ההפרש בריבוע. חצי מההפרש אומר בערך פי 4 בקשות, כלומר פי 4 זמן canary באותו אחוז תעבורה." }
    },
    {
      q: { en: "A canary identical to stable is tested every minute for an hour, rolling back at the first one-sided p < 0.05. Roughly how often does it get rolled back?", he: "Canary זהה ל-stable נבדק כל דקה במשך שעה, עם rollback ב-p חד-צדדי הראשון שקטן מ-0.05. בערך באיזה אחוז מהמקרים הוא יקבל rollback?" },
      options: [
        { en: "About 30%", he: "בערך 30%" },
        { en: "5%, the significance level", he: "5%, רמת המובהקות" },
        { en: "Never, since it is identical", he: "אף פעם, כי הוא זהה" },
        { en: "100%", he: "100%" }
      ],
      answer: 0,
      explain: { en: "Repeated looks give noise many chances to cross the line. The simulation in the lesson gives ~31% versus 5.3% for one test at the planned horizon. Use a fixed horizon or a sequential test.", he: "הסתכלויות חוזרות נותנות לרעש הרבה הזדמנויות לחצות את הקו. הסימולציה בשיעור נותנת בערך 31%, לעומת 5.3% למבחן אחד באופק המתוכנן. משתמשים באופק קבוע או במבחן סדרתי." }
    },
    {
      q: { en: "A service gets 5 req/s and the canary takes 5%. About how long until the canary has the ~6,000 requests needed to detect 0.5% to 0.75%?", he: "שירות מקבל 5 בקשות לשנייה וה-canary מקבל 5%. בערך כמה זמן עד שב-canary יהיו בערך 6,000 הבקשות שצריך כדי לזהות מעבר מ-0.5% ל-0.75%?" },
      options: [
        { en: "About 4 minutes", he: "בערך 4 דקות" },
        { en: "About 40 minutes", he: "בערך 40 דקות" },
        { en: "About 6.7 hours", he: "בערך 6.7 שעות" },
        { en: "About 20 minutes, like any canary", he: "בערך 20 דקות, כמו כל canary" }
      ],
      answer: 2,
      explain: { en: "5 × 0.05 = 0.25 canary requests per second; 6,050 / 0.25 = 24,200 s ≈ 6.7 hours. Raise the share, run longer, or accept that only large regressions will be caught.", he: "<code>5 × 0.05 = 0.25</code> בקשות canary לשנייה, ו-<code>6,050 / 0.25 = 24,200</code> שניות, בערך 6.7 שעות. מגדילים את החלק, מריצים יותר זמן, או מקבלים שרק רגרסיות גדולות ייתפסו." }
    }
  ],
  related: ["math-statistics-for-metrics", "math-probability-for-ops", "k8s-argo-rollouts", "rel-deployments", "arch-feature-flags", "feature-flags-operations", "mlops-serving-monitoring", "math-napkin-estimation"]
});
