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
  intro: {
    en: `<p>Three requests arrive in one week. A service needs to know if it has already seen an id, out of 100 million. Product wants weekly unique users on the dashboard. The security team asks which IPs send the most traffic, out of a billion requests an hour. Your first answer to all three is "a set in Redis", and then you calculate the memory.</p>
<p>All three can be answered with a small part of that memory, if you accept a small error. The structures that do it are called sketches: Bloom filter, HyperLogLog and Count-Min Sketch. The danger is that a badly sized sketch doesn't fail, it just quietly lies.</p>
<p>By the end you'll be able to size each of them, say in advance how big the error is and in which direction, and recognize the cases where you should use exact counting after all.</p>`,
    he: `<p>שלוש בקשות מגיעות באותו שבוע. שירות צריך לדעת אם הוא כבר ראה מזהה מסוים, מתוך 100 מיליון. המוצר רוצה ב-dashboard משתמשים ייחודיים לשבוע. צוות האבטחה שואל אילו כתובות IP שולחות הכי הרבה תעבורה, מתוך מיליארד בקשות בשעה. התשובה הראשונה שלך לשלושתן היא "set ב-Redis", ואז אתה מחשב את הזיכרון.</p>
<p>על שלושתן אפשר לענות עם חלק קטן מהזיכרון הזה, אם מסכימים לשגיאה קטנה. המבנים שעושים את זה נקראים sketches: Bloom filter, HyperLogLog ו-Count-Min Sketch. הסכנה היא ש-sketch בגודל לא נכון לא נופל, הוא פשוט משקר בשקט.</p>
<p>בסוף השיעור תדע לקבוע גודל לכל אחד מהם, לומר מראש כמה גדולה השגיאה ולאיזה כיוון, ולזהות את המקרים שבהם בכל זאת צריך לספור במדויק.</p>`
  },
  analogy: {
    en: "A bouncer with a guest list, a clicker and a tally sheet. The Bloom filter is the bouncer who remembers faces vaguely: he never turns away a real guest, but now and then waves in a lookalike, and the more people he tries to remember, the more lookalikes get in. The HyperLogLog is the clicker that estimates how many different people came in without remembering any of them. The Count-Min Sketch is the tally sheet that can tell you who came most often, but ask it about someone who came once and it will happily say three times.",
    he: "סלקטור בכניסה למועדון, עם רשימה, קליקר ודף ספירה. ה-Bloom filter הוא סלקטור שזוכר פרצופים בערך: הוא אף פעם לא דוחה אורח אמיתי, אבל מדי פעם מכניס מישהו שדומה, וככל שהוא מנסה לזכור יותר אנשים, נכנסים יותר דומים. ה-HyperLogLog הוא קליקר שמעריך כמה אנשים שונים נכנסו בלי לזכור אף אחד מהם. ה-Count-Min Sketch הוא דף ספירה שיודע להגיד מי הגיע הכי הרבה פעמים, אבל תשאל אותו על מישהו שבא פעם אחת והוא יגיד לך בשמחה שלוש."
  },
  sections: [
    {
      h: { en: "Bloom filter: bits per item, and what a false positive costs you", he: "Bloom filter: ביטים לפריט, וכמה עולה לך false positive" },
      body: {
        en: `<p>Take the first request: "have we seen this id before?". A Bloom filter answers either "definitely not" or "probably yes". (How it works inside is explained in <a href="#/lesson/infra-data-structures">data structures in infrastructure</a> and <a href="#/lesson/algo-similarity-dedup">similarity and dedup</a>; here we only size it.) You choose two numbers: n, how many items it will hold, and p, the share of false positives you accept. The best filter then has:</p>
<pre>m = −n · ln p / (ln 2)²          bits
k = (m / n) · ln 2               hash functions

p = 1%     →  9.585 bits/item, k = 7
p = 0.1%   → 14.378 bits/item, k = 10
p = 0.01%  → 19.170 bits/item, k = 14

every 10x fewer false positives costs ln 10 / (ln 2)² ≈ 4.8 more bits per item</pre>
<p>So 1% costs about 10 bits per item, and every further 10x costs about 5 more. For our 100M user ids, compare the filter with the ways to store the ids themselves:</p>
<pre>Bloom, 1%    100,000,000 × 9.585 bits = 958.5 Mbit ≈ 120 MB
Bloom, 0.1%  100,000,000 × 14.378 bits           ≈ 180 MB
raw 8-byte keys only:  100M × 8 B                 = 800 MB  (before any hash table overhead)
Redis SET:   docs estimate capacity × (192 bits + value) = 100M × (24 + 8) B ≈ 3.2 GB</pre>
<p>120 MB instead of 3.2 GB. And bits per item do <em>not</em> depend on the key size: a Bloom filter of 2 KB URLs costs the same 120 MB. That is where it wins biggest.</p>
<p><strong>Pick p from the cost of a false positive</strong>, not from habit. A false positive usually means "do the expensive check anyway". Say that 50,000 lookups per second are for keys that are <em>not</em> in the set, which is the case the filter exists for. Then 1% lets 500 of them per second fall through to the database, and 0.1% lets 50 through, for 60 MB more RAM. If the database shrugs at 500 extra point reads per second, 1% is fine. If each one is a cross-region call, buy the 60 MB.</p>
<p>There is one more assumption hiding in the formula: that n is really the number of items. What happens when it grows?</p>`,
        he: `<p>ניקח את הבקשה הראשונה: "כבר ראינו את המזהה הזה?". Bloom filter עונה או "בטוח שלא" או "כנראה כן". (איך הוא עובד מבפנים מוסבר בשיעורים על <a href="#/lesson/infra-data-structures">מבני נתונים בתשתיות</a> ועל <a href="#/lesson/algo-similarity-dedup">דמיון ו-dedup</a>. כאן רק נקבע לו גודל.) בוחרים שני מספרים: n, כמה פריטים הוא יחזיק, ו-p, שיעור ה-false positives שמקובל עליך. ה-filter הטוב ביותר הוא אז:</p>
<pre>m = −n · ln p / (ln 2)²          bits
k = (m / n) · ln 2               hash functions

p = 1%     →  9.585 bits/item, k = 7
p = 0.1%   → 14.378 bits/item, k = 10
p = 0.01%  → 19.170 bits/item, k = 14

every 10x fewer false positives costs ln 10 / (ln 2)² ≈ 4.8 more bits per item</pre>
<p>כלומר 1% עולה בערך 10 ביטים לפריט, וכל שיפור נוסף פי 10 עולה בערך עוד 5. בשביל 100M המזהים שלנו, השווה בין ה-filter לבין הדרכים לשמור את המזהים עצמם:</p>
<pre>Bloom, 1%    100,000,000 × 9.585 bits = 958.5 Mbit ≈ 120 MB
Bloom, 0.1%  100,000,000 × 14.378 bits           ≈ 180 MB
raw 8-byte keys only:  100M × 8 B                 = 800 MB  (before any hash table overhead)
Redis SET:   docs estimate capacity × (192 bits + value) = 100M × (24 + 8) B ≈ 3.2 GB</pre>
<p>120 MB במקום 3.2 GB. ומספר הביטים לפריט <em>לא</em> תלוי בגודל המפתח: Bloom filter של כתובות URL באורך 2 KB עולה אותם 120 MB. שם הרווח הכי גדול.</p>
<p><strong>בחר את p לפי המחיר של false positive</strong>, לא לפי הרגל. false positive אומר בדרך כלל "עשה בכל זאת את הבדיקה היקרה". נניח ש-50,000 בדיקות בשנייה הן על מפתחות ש<em>לא</em> נמצאים בקבוצה, המקרה שבשבילו ה-filter קיים. אז 1% מעביר 500 מהן בכל שנייה ל-database, ו-0.1% מעביר 50, במחיר של עוד 60 MB זיכרון. אם ה-database לא מרגיש עוד 500 קריאות נקודתיות בשנייה, 1% זה בסדר. אם כל אחת היא קריאה ל-region אחר, קנה את ה-60 MB.</p>
<p>בנוסחה מסתתרת עוד הנחה: ש-n הוא באמת מספר הפריטים. מה קורה כשהוא גדל?</p>`
      }
    },
    {
      h: { en: "Overfilling: size for the final count, not today's", he: "מילוי יתר: מגדירים לפי הכמות הסופית, לא לפי היום" },
      body: {
        en: `<p>A plain Bloom filter never refuses an insert, it just gets worse. Take the 1% filter sized for 100M (k = 7) and keep adding, using <code>p ≈ (1 − e^(−k·n/m))^k</code>. Before you look, guess what happens at double the size:</p>
<table><tr><th>Items inserted</th><th>False-positive rate</th></tr>
<tr><td>100M (as designed)</td><td>1.0%</td></tr>
<tr><td>150M</td><td>5.8%</td></tr>
<tr><td>200M</td><td>15.7%</td></tr>
<tr><td>300M</td><td>43.6%</td></tr></table>
<p>Doubling the data makes it almost 16x worse, and nothing alerts you. The filter still answers in microseconds, while the load on the database creeps up. There are three ways to plan for growth:</p>
<ul><li><strong>Size for the end of life</strong>: the expected count in 12 months × 1.5. Over-sizing by 50% costs 50% more memory. Going 50% over the design size costs almost 6x the false positives.</li>
<li><strong>Rotate by time</strong>, when "seen recently" is the real question. Keep one filter per day, query the last 7, and drop the oldest, so that each filter stays at its design size. With 7 filters at 1%, the chance of a false positive from at least one is about <code>1 − 0.99^7 ≈ 6.8%</code>, so size each one at 0.15% to keep about 1% overall.</li>
<li><strong>Use a scalable filter.</strong> Redis's Bloom filter (built into Redis Open Source since Redis 8; before that the RedisBloom module, shipped in Redis Stack) stacks a new sub-filter when the capacity is reached.</li></ul>
<p>In Redis you create it with <code>BF.RESERVE key error_rate capacity [EXPANSION n] [NONSCALING]</code>. Each new sub-filter is <code>EXPANSION</code> times larger (2 by default), and uses more hash functions to hold the error rate. Adds stay fast, but a lookup checks every sub-filter, so reads get slower. With <code>NONSCALING</code> the filter needs slightly less memory, and returns an error when it's full, which at least isn't silent. Watch the state with <code>BF.INFO</code>.</p>
<p>A Bloom filter says whether an item was seen. The second request is different: how many different ones were there?</p>`,
        he: `<p>Bloom filter רגיל אף פעם לא מסרב להכנסה, הוא רק נעשה גרוע יותר. ניקח את ה-filter של 1% שתוכנן ל-100M (עם k = 7) ונמשיך להוסיף, לפי <code>p ≈ (1 − e^(−k·n/m))^k</code>. לפני שאתה מסתכל, נחש מה קורה בגודל כפול:</p>
<table><tr><th>פריטים שהוכנסו</th><th>שיעור false positives</th></tr>
<tr><td>100M (כמו שתוכנן)</td><td>1.0%</td></tr>
<tr><td>150M</td><td>5.8%</td></tr>
<tr><td>200M</td><td>15.7%</td></tr>
<tr><td>300M</td><td>43.6%</td></tr></table>
<p>כמות כפולה הופכת אותו לגרוע כמעט פי 16, ושום דבר לא מתריע. ה-filter עדיין עונה תוך מיקרו-שניות, והעומס על ה-database זוחל למעלה. יש שלוש דרכים להתכונן לגדילה:</p>
<ul><li><strong>לתכנן לסוף החיים</strong>: הכמות הצפויה בעוד 12 חודשים, כפול 1.5. גודל עודף של 50% עולה 50% יותר זיכרון. חריגה של 50% מעל התכנון עולה כמעט פי 6 false positives.</li>
<li><strong>להחליף לפי זמן</strong>, כשהשאלה האמיתית היא "ראינו לאחרונה". מחזיקים filter אחד לכל יום, בודקים את ה-7 האחרונים וזורקים את הישן ביותר, וכך כל אחד נשאר בגודל שתוכנן. עם 7 filters של 1%, הסיכוי ל-false positive מלפחות אחד הוא בערך <code>1 − 0.99^7 ≈ 6.8%</code>, ולכן קובעים לכל אחד 0.15% כדי להישאר בערך ב-1% בסך הכל.</li>
<li><strong>להשתמש ב-filter שגדל.</strong> ה-Bloom filter של Redis (מובנה ב-Redis Open Source מאז Redis 8, ולפני כן ה-module שנקרא RedisBloom, שהגיע עם Redis Stack) מוסיף sub-filter חדש כשמגיעים ל-capacity.</li></ul>
<p>ב-Redis יוצרים אותו עם <code>BF.RESERVE key error_rate capacity [EXPANSION n] [NONSCALING]</code>. כל sub-filter חדש גדול פי <code>EXPANSION</code> (ברירת המחדל היא 2), ומשתמש ביותר פונקציות hash כדי לשמור על שיעור השגיאה. ההכנסות נשארות מהירות, אבל כל בדיקה עוברת על כל ה-sub-filters, ולכן הקריאות נעשות איטיות יותר. עם <code>NONSCALING</code> ה-filter צריך קצת פחות זיכרון, ומחזיר שגיאה כשהוא מלא, וזה לפחות לא בשקט. את המצב רואים עם <code>BF.INFO</code>.</p>
<p>Bloom filter אומר אם פריט כבר נראה. הבקשה השנייה אחרת: כמה פריטים שונים היו?</p>`
      }
    },
    {
      h: { en: "HyperLogLog: fixed memory, fixed relative error", he: "HyperLogLog: זיכרון קבוע, שגיאה יחסית קבועה" },
      body: {
        en: `<p>A HyperLogLog (HLL) estimates the number of distinct items without storing any of them. It keeps m small counters, called registers, and its standard error is about <code>1.04 / √m</code>. Redis uses m = 2<sup>14</sup> = 16,384 registers of 6 bits, and everything else follows from that:</p>
<pre>memory   = 16,384 × 6 bits = 98,304 bits = 12,288 B = 12 KB
std err  = 1.04 / √16,384 = 1.04 / 128 = 0.81%

10M true uniques:  ±81,000 at 1σ (68%),  ±162,000 at 2σ (95%)
1,000 true uniques: ±8 at 1σ</pre>
<p>The error is <strong>relative</strong> and the memory is <strong>fixed</strong>. The same 12 KB counts 1,000 or 1 billion distinct items (Redis supports up to 2<sup>64</sup>), while an exact set of 10M 16-byte ids would be hundreds of MB. For small counts Redis is even cheaper: it uses a sparse encoding, and switches to the dense 12 KB form only when it grows past <code>hll-sparse-max-bytes</code> (3000 bytes by default).</p>
<p>So <strong>capacity planning</strong> depends on the number of keys. One HLL per page per day for 1M pages is up to 12 GB per day if every page goes dense, but most long-tail pages stay sparse, at a few hundred bytes. Check real numbers with <code>MEMORY USAGE</code> on a sample of keys, and set a TTL on daily keys.</p>
<p>What if 0.81% isn't good enough? Redis has no knob for more registers. Libraries and warehouses do let you trade memory for accuracy, for example with the precision argument of BigQuery's <code>HLL_COUNT.INIT</code>, or in HLL++ libraries. Each 4x more registers halves the error.</p>
<p>We have one number per day. Product asked for a week.</p>`,
        he: `<p>HyperLogLog (בקיצור HLL) מעריך את מספר הפריטים השונים בלי לשמור אף אחד מהם. הוא מחזיק m מונים קטנים, שנקראים registers, וה-standard error שלו הוא בערך <code>1.04 / √m</code>. Redis משתמש ב-<bdi dir="ltr">m = 2<sup>14</sup> = 16,384</bdi> registers של 6 ביטים, וכל השאר נובע מזה:</p>
<pre>memory   = 16,384 × 6 bits = 98,304 bits = 12,288 B = 12 KB
std err  = 1.04 / √16,384 = 1.04 / 128 = 0.81%

10M true uniques:  ±81,000 at 1σ (68%),  ±162,000 at 2σ (95%)
1,000 true uniques: ±8 at 1σ</pre>
<p>השגיאה היא <strong>יחסית</strong> והזיכרון <strong>קבוע</strong>. אותם 12 KB סופרים 1,000 או מיליארד פריטים שונים (Redis תומך עד <bdi dir="ltr">2<sup>64</sup></bdi>), ו-set מדויק של 10M מזהים של 16 בייט היה תופס מאות MB. בכמויות קטנות Redis חסכוני עוד יותר: הוא משתמש בקידוד sparse, ועובר לצורה המלאה (dense) של 12 KB רק כשהוא גדל מעבר ל-<code>hll-sparse-max-bytes</code> (ברירת המחדל היא 3000 בייט).</p>
<p>לכן <strong>תכנון הקיבולת</strong> תלוי במספר ה-keys. HLL אחד לכל דף לכל יום, עבור מיליון דפים, הוא עד 12 GB ליום אם כל דף מגיע ל-dense, אבל רוב הדפים בזנב הארוך נשארים sparse, כמה מאות בייטים. בדוק מספרים אמיתיים עם <code>MEMORY USAGE</code> על דגימה של keys, ושים TTL על ה-keys היומיים.</p>
<p>ומה אם 0.81% לא מספיק טוב? ב-Redis אין כפתור ליותר registers. ספריות ו-warehouses כן מאפשרים להמיר זיכרון בדיוק, למשל עם ארגומנט ה-precision של <code>HLL_COUNT.INIT</code> ב-BigQuery, או בספריות של HLL++. כל פי 4 registers מקטין את השגיאה בחצי.</p>
<p>יש לנו מספר אחד לכל יום. המוצר ביקש שבוע.</p>`
      }
    },
    {
      h: { en: "Merge, don't sum: weekly uniques and the intersection trap", he: "ממזגים, לא סוכמים: ייחודיים שבועיים והמלכודת של חיתוך" },
      body: {
        en: `<p>The dashboard shows about 1M unique users every day of the week. Someone builds "weekly uniques" by adding up the seven daily numbers and gets 7M. But most users come back on several days, and each of them was counted again every time. The true weekly number is, say, 2.5M. Daily uniques are <strong>not additive</strong>.</p>
<p>HLLs, on the other hand, are <strong>mergeable</strong> without losing accuracy. The union of HLLs takes the maximum of each register, and it has the same 0.81% error as a single one. In Redis there are two ways to do it, on the fly or stored:</p>
<pre>PFADD   uv:2026-12-07 user:17 user:42 ...        # one key per day, TTL 40 days
PFCOUNT uv:2026-12-07 uv:2026-12-08 ... uv:2026-12-13   # union on the fly
PFMERGE uv:week:50 uv:2026-12-07 ... uv:2026-12-13      # or store it</pre>
<p>A user who visited on five days sets the same registers five times, so the union counts them once. The same rule works in other places: a 30-day "MAU" from 30 daily HLLs, unique IPs across 40 pods (each pod keeps its own HLL, and you merge centrally), and <code>approx_count_distinct</code> rollups in a warehouse. They all work only if you store the sketch, not the number.</p>
<p><strong>The intersection trap.</strong> HLL has a union but no real intersection. The tempting formula <code>|A ∩ B| = |A| + |B| − |A ∪ B|</code> subtracts big noisy numbers to get a small one. Take two audiences of 10M that share 100k users. The union is 19.9M ± 162k (1σ), so the computed overlap is 100k ± more than 160k, which is useless. For overlaps, keep exact sets for the small side, use a sketch built for it (MinHash, theta sketches), or query the raw events.</p>
<p>That covers "whether" and "how many". The security team asked "who sends the most".</p>`,
        he: `<p>ה-dashboard מראה בערך מיליון משתמשים ייחודיים בכל יום בשבוע. מישהו בונה "ייחודיים שבועיים" בחיבור של שבעת המספרים היומיים, ומקבל 7M. אבל רוב המשתמשים חוזרים בכמה ימים, וכל אחד מהם נספר שוב בכל פעם. המספר השבועי האמיתי הוא, נניח, 2.5M. ייחודיים יומיים <strong>לא מתחברים</strong>.</p>
<p>לעומתם, HLL-ים <strong>מתמזגים</strong> בלי לאבד דיוק. האיחוד שלהם לוקח את המקסימום בכל register, ויש לו אותה שגיאה של 0.81% כמו לאחד בודד. ב-Redis יש שתי דרכים לעשות את זה, לחשב במקום או לשמור:</p>
<pre>PFADD   uv:2026-12-07 user:17 user:42 ...        # one key per day, TTL 40 days
PFCOUNT uv:2026-12-07 uv:2026-12-08 ... uv:2026-12-13   # union on the fly
PFMERGE uv:week:50 uv:2026-12-07 ... uv:2026-12-13      # or store it</pre>
<p>משתמש שביקר בחמישה ימים מדליק את אותם registers חמש פעמים, ולכן האיחוד סופר אותו פעם אחת. אותו כלל עובד גם במקומות אחרים: MAU של 30 יום מ-30 HLL-ים יומיים, כתובות IP ייחודיות על פני 40 pods (כל pod מחזיק HLL משלו, והמיזוג נעשה במרכז), וסיכומים של <code>approx_count_distinct</code> ב-warehouse. כולם עובדים רק אם שומרים את ה-sketch ולא את המספר.</p>
<p><strong>מלכודת החיתוך.</strong> ל-HLL יש איחוד, אבל אין חיתוך אמיתי. הנוסחה המפתה <code>|A ∩ B| = |A| + |B| − |A ∪ B|</code> מחסירה מספרים גדולים ורועשים כדי לקבל מספר קטן. ניקח שני קהלים של 10M שחולקים 100k משתמשים. האיחוד הוא <code>19.9M ± 162k</code> (ב-1σ), ולכן החפיפה שיוצאת היא 100k עם שגיאה של יותר מ-160k לכל כיוון, וזה חסר ערך. לחפיפות, שמור sets מדויקים לצד הקטן, השתמש ב-sketch שנבנה לזה (MinHash או theta sketches), או תשאל את ה-events הגולמיים.</p>
<p>זה מכסה את "האם" ואת "כמה". צוות האבטחה שאל "מי שולח הכי הרבה".</p>`
      }
    },
    {
      h: { en: "Count-Min Sketch: sizing for heavy hitters", he: "Count-Min Sketch: הגדרת גודל בשביל heavy hitters" },
      body: {
        en: `<p>For that there is the Count-Min Sketch (CMS), a small table of counters with d rows and w columns. Each item adds to one counter in every row, and its estimate is the smallest of them. The original paper (Cormode and Muthukrishnan) says how big the table should be. Here ε is the error you accept, and δ the chance to exceed it:</p>
<pre>w = ⌈e / ε⌉          estimate ≤ true + ε·N   (N = total of all counts)
d = ⌈ln(1/δ)⌉        ... with probability at least 1 − δ
estimates never go below the true count (overestimate only)</pre>
<p>Put in the numbers of the request: 1B requests per hour, find every IP above 0.1% of the traffic (1M requests), and ±10,000 is good enough:</p>
<pre>ε = 10,000 / 1,000,000,000 = 1e-5   → w = ⌈2.71828 / 1e-5⌉ = 271,829
δ = 0.1%                            → d = ⌈ln 1000⌉ = ⌈6.9⌉ = 7
memory = 271,829 × 7 × 4-byte counters ≈ 7.6 MB, for any number of distinct IPs</pre>
<p>7.6 MB, however many IPs there are. But look at what the error is a fraction of: <strong>N, the whole stream</strong>, not the item. An IP that sent 50 requests may read as 9,000. So a CMS answers "who are the elephants?" well, and "how much did this small client send?" badly. Ignore estimates below <code>ε·N</code>.</p>
<p>A sketch also can't list its members. To get the top-K list itself, keep a small heap of candidates next to it (see the coding problem <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>), or use Redis <code>TOPK.RESERVE</code>.</p>
<p><strong>Redis sizes it differently.</strong> <code>CMS.INITBYPROB key error probability</code> uses <code>w = ⌈2/error⌉</code> and <code>d = ⌈log2(1/probability)⌉</code>. So the docs' example <code>CMS.INITBYPROB k 0.001 0.002</code> shows width 2000 and depth 9 in <code>CMS.INFO</code>. It's the same idea with different constants, so read <code>CMS.INFO</code> instead of assuming. <code>CMS.INITBYDIM key width depth</code> sets the dimensions directly. Sketches with the same dimensions merge (<code>CMS.MERGE</code>), so sketches from many nodes roll up like HLLs.</p>
<p>By now it's tempting to put a sketch everywhere. Where shouldn't you?</p>`,
        he: `<p>בשביל זה יש Count-Min Sketch (בקיצור CMS), טבלה קטנה של מונים עם d שורות ו-w עמודות. כל פריט מוסיף למונה אחד בכל שורה, וההערכה שלו היא הקטן מביניהם. המאמר המקורי (Cormode ו-Muthukrishnan) אומר כמה גדולה הטבלה צריכה להיות. ε היא השגיאה שמקובלת עליך, ו-δ הוא הסיכוי לחרוג ממנה:</p>
<pre>w = ⌈e / ε⌉          estimate ≤ true + ε·N   (N = total of all counts)
d = ⌈ln(1/δ)⌉        ... with probability at least 1 − δ
estimates never go below the true count (overestimate only)</pre>
<p>נציב את המספרים של הבקשה: מיליארד בקשות בשעה, למצוא כל IP שמעל 0.1% מהתעבורה (מיליון בקשות), ושגיאה של 10,000 מספיק טובה:</p>
<pre>ε = 10,000 / 1,000,000,000 = 1e-5   → w = ⌈2.71828 / 1e-5⌉ = 271,829
δ = 0.1%                            → d = ⌈ln 1000⌉ = ⌈6.9⌉ = 7
memory = 271,829 × 7 × 4-byte counters ≈ 7.6 MB, for any number of distinct IPs</pre>
<p>7.6 MB, לא משנה כמה כתובות IP יש. אבל שים לב ממה השגיאה היא חלק: מ-<strong>N, ה-stream כולו</strong>, ולא מהפריט. IP ששלח 50 בקשות עלול להיקרא כ-9,000. לכן CMS עונה טוב על "מי הפילים?", ורע על "כמה שלח הלקוח הקטן הזה?". התעלם מהערכות מתחת ל-<code>ε·N</code>.</p>
<p>sketch גם לא יודע לפרט את האיברים שלו. כדי לקבל את רשימת ה-top-K עצמה, החזק לידו heap קטן של מועמדים (ראה את תרגיל הקוד <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>), או השתמש ב-<code>TOPK.RESERVE</code> של Redis.</p>
<p><strong>ב-Redis הגודל נקבע אחרת.</strong> הפקודה <code>CMS.INITBYPROB key error probability</code> משתמשת ב-<code>w = ⌈2/error⌉</code> וב-<code>d = ⌈log2(1/probability)⌉</code>. לכן הדוגמה מהתיעוד, <code>CMS.INITBYPROB k 0.001 0.002</code>, מראה ב-<code>CMS.INFO</code> רוחב של 2000 ועומק של 9. זה אותו רעיון עם קבועים אחרים, אז קרא את <code>CMS.INFO</code> במקום להניח. <code>CMS.INITBYDIM key width depth</code> קובע את הממדים ישירות. sketches עם אותם ממדים מתמזגים (<code>CMS.MERGE</code>), ולכן אפשר לאחד sketches מהרבה nodes, כמו HLL-ים.</p>
<p>עכשיו מפתה לשים sketch בכל מקום. איפה לא כדאי?</p>`
      }
    },
    {
      h: { en: "When not to use a sketch", he: "מתי לא להשתמש ב-sketch" },
      body: {
        en: `<p>Wherever the error costs more than the memory you save. Read this table by its middle column, the reason, because the same reasons will come back in cases that aren't listed here:</p>
<table><tr><th>Situation</th><th>Why a sketch is wrong</th><th>Use instead</th></tr>
<tr><td>Billing, quotas, rate limits that cost money</td><td>A customer will dispute "approximately 1.2M calls"</td><td>Exact counters (Redis <code>INCR</code>, DB rows)</td></tr>
<tr><td>Items must be removed</td><td>A plain Bloom filter can't delete; clearing bits breaks other keys</td><td>Cuckoo filter (<code>CF.ADD</code>/<code>CF.DEL</code>), counting Bloom (~4x memory), or time-rotated filters</td></tr>
<tr><td>Small sets (under ~1M keys)</td><td>A real set is a few tens of MB and exact</td><td>A set or hash table</td></tr>
<tr><td>You need the members back</td><td>Sketches store no items: no "which users?"</td><td>Sets, sampled logs, the raw events</td></tr>
<tr><td>Overlaps and small differences</td><td>Inclusion-exclusion amplifies the error</td><td>Exact sets, MinHash / theta sketches</td></tr>
<tr><td>Adversarial input</td><td>If an attacker knows the hash, they can craft false positives or inflate CMS counters</td><td>Keyed (seeded) hashes, exact checks behind the filter</td></tr></table>
<p>In the cases that remain, there is a safe pattern: <strong>sketch in front, truth behind</strong>. The Bloom filter only skips work ("definitely not there"), and every "maybe" goes to the exact store. Then a false positive costs latency, never correctness.</p>
<p>Now the three requests from the opening have answers. The "seen this id" check gets a Bloom filter of 120-180 MB, or more if next year's count is higher, with the database behind it. Weekly uniques get one HLL per day and a merge. The security team gets a Count-Min Sketch of 7.6 MB with a small heap, and a warning not to read the small numbers.</p>
<p>What to remember: before you use a sketch, say out loud how big the error is, what it's relative to, and what happens when the data doubles. When the data is small or somebody pays by the result, count exactly. For the commands and memory of these types, continue to <a href="#/lesson/redis-deep">Redis in depth</a>. For the exact way to find top-K, see <a href="#/lesson/math-sorting-in-practice">sorting in daily work</a>.</p>`,
        he: `<p>בכל מקום שבו השגיאה עולה יותר מהזיכרון שחוסכים. קרא את הטבלה לפי העמודה האמצעית, הסיבה, כי אותן סיבות יחזרו גם במקרים שלא רשומים כאן:</p>
<table><tr><th>מצב</th><th>למה sketch הוא בחירה לא נכונה</th><th>מה כן</th></tr>
<tr><td>חיוב, מכסות, rate limits שעולים כסף</td><td>לקוח יערער על "בערך 1.2M קריאות"</td><td>מונים מדויקים (<code>INCR</code> של Redis, שורות ב-DB)</td></tr>
<tr><td>צריך למחוק פריטים</td><td>Bloom filter רגיל לא יודע למחוק, וכיבוי ביטים שובר מפתחות אחרים</td><td>Cuckoo filter (<code>CF.ADD</code> ו-<code>CF.DEL</code>), counting Bloom (בערך פי 4 זיכרון), או filters שמתחלפים לפי זמן</td></tr>
<tr><td>קבוצות קטנות (פחות מבערך מיליון מפתחות)</td><td>Set אמיתי תופס כמה עשרות MB והוא מדויק</td><td>Set או hash table</td></tr>
<tr><td>צריך לקבל בחזרה את האיברים</td><td>Sketches לא שומרים פריטים, אין תשובה ל"אילו משתמשים?"</td><td>Sets, לוגים מדוגמים, ה-events הגולמיים</td></tr>
<tr><td>חפיפות והפרשים קטנים</td><td>הכלה והדחה מגדילה את השגיאה</td><td>Sets מדויקים, MinHash או theta sketches</td></tr>
<tr><td>קלט עוין</td><td>תוקף שמכיר את ה-hash יכול לייצר false positives או לנפח מונים ב-CMS</td><td>Hash עם מפתח (seed), ובדיקה מדויקת מאחורי ה-filter</td></tr></table>
<p>במקרים שנשארים יש דפוס בטוח: <strong>sketch מלפנים, האמת מאחור</strong>. ה-Bloom filter רק חוסך עבודה ("בטוח שלא שם"), וכל "אולי" הולך ל-store המדויק. אז false positive עולה ב-latency, אף פעם לא בנכונות.</p>
<p>עכשיו לשלוש הבקשות מהפתיחה יש תשובות. הבדיקה של "ראינו את המזהה" מקבלת Bloom filter של 120 עד 180 MB, או יותר אם הכמות בשנה הבאה גבוהה יותר, עם ה-database מאחוריו. הייחודיים השבועיים מקבלים HLL אחד לכל יום ומיזוג. צוות האבטחה מקבל Count-Min Sketch של 7.6 MB עם heap קטן, ואזהרה לא לקרוא את המספרים הקטנים.</p>
<p>מה לזכור: לפני שאתה משתמש ב-sketch, אמור בקול כמה גדולה השגיאה, יחסית למה היא נמדדת, ומה קורה כשהדאטה מוכפל. כשהדאטה קטן, או כשמישהו משלם לפי התוצאה, ספור במדויק. לפקודות ולזיכרון של הטיפוסים האלה, המשך לשיעור <a href="#/lesson/redis-deep">Redis לעומק</a>. לדרך המדויקת למצוא top-K, ראה את השיעור על <a href="#/lesson/math-sorting-in-practice">מיון בעבודה היומיומית</a>.</p>`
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
      a: { en: "14.4 bits per key × 500M ≈ 7.2 Gbit ≈ 900 MB, k = 10. At 1B keys in a plain filter that doesn't scale the false-positive rate climbs to about 5.7% ((1 − e^(−10·2/14.4))^10), almost 6x the target, so I'd size for the 12-month count with headroom, rotate by time if the question is 'seen recently', or use a scalable filter and accept slower lookups across sub-filters. If 900 MB is too much on one node, shard the filter by key hash.", he: "14.4 ביטים למפתח כפול 500M, בערך 7.2 Gbit שהם בערך 900 MB, ו-k = 10. ב-1B מפתחות ב-filter שלא גדל, שיעור ה-false positives מטפס לבערך 5.7%, לפי <code>(1 − e^(−10·2/14.4))^10</code>, כמעט פי 6 מהיעד. לכן הייתי מגדיר לפי הכמות בעוד 12 חודשים עם מרווח, מחליף לפי זמן אם השאלה היא 'ראינו לאחרונה', או משתמש ב-filter שגדל ומקבל בדיקות איטיות יותר על פני sub-filters. אם 900 MB זה יותר מדי ל-node אחד, מפצלים את ה-filter לפי hash של המפתח." }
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
      q: { en: "A plain 1% Bloom filter (a fixed bit array, no scaling) was sized for 100M and now holds 200M items. Roughly what is its false-positive rate?", he: "Bloom filter רגיל של 1% (מערך ביטים קבוע שלא גדל) הוגדר ל-100M, ומחזיק עכשיו 200M פריטים. מה בערך שיעור ה-false positives שלו?" },
      options: [
        { en: "2%, double the items, double the rate", he: "2%, פי שניים פריטים, פי שניים שיעור" },
        { en: "About 16%", he: "בערך 16%" },
        { en: "Still 1%; Bloom filters keep their rate", he: "עדיין 1%, Bloom filters שומרים על השיעור" },
        { en: "It rejects new inserts once full", he: "הוא דוחה הכנסות חדשות כשהוא מלא" }
      ],
      answer: 1,
      explain: { en: "With k = 7 and m/n halved to 4.8 bits per item, (1 − e^(−7·2/9.585))^7 ≈ 15.7%. The decay is far worse than linear, and inserts into a plain filter never fail, so nothing warns you. (Redis with NONSCALING is the exception: it returns an error when full.)", he: "עם k = 7 וחצי מהביטים לפריט (4.8), החישוב <code>(1 − e^(−7·2/9.585))^7</code> נותן בערך 15.7%. ההידרדרות הרבה יותר גרועה מלינארית, והכנסות ל-filter רגיל אף פעם לא נכשלות, אז שום דבר לא מזהיר אותך. (היוצא מן הכלל הוא NONSCALING ב-Redis, שמחזיר שגיאה כשה-filter מלא.)" }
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
  intro: {
    en: `<p>A new version is on canary. The dashboard shows 0.75% errors on the canary and 0.5% on stable. One engineer says "it's 50% worse, roll back". Another says "it's fifteen errors, that's noise, promote". Both look at the same screen, and both sound convincing.</p>
<p>The percentages alone can't settle this. What's missing is how many requests stand behind them. By the end you'll be able to calculate whether such a difference means something, how long a canary has to run before it can tell you anything, and why checking it every minute makes it worse. You'll also have two rollback rules that you can put in your pipeline.</p>`,
    he: `<p>גרסה חדשה נמצאת ב-canary. ה-dashboard מראה 0.75% שגיאות ב-canary ו-0.5% ב-stable. מהנדס אחד אומר "זה גרוע ב-50%, תעשו rollback". אחר אומר "זה חמש-עשרה שגיאות, זה רעש, תעשו promote". שניהם מסתכלים על אותו מסך, ושניהם נשמעים משכנעים.</p>
<p>האחוזים לבדם לא יכולים להכריע. מה שחסר הוא כמה בקשות עומדות מאחוריהם. בסוף השיעור תדע לחשב אם הפרש כזה אומר משהו, כמה זמן canary צריך לרוץ לפני שהוא יכול לומר לך משהו, ולמה לבדוק אותו כל דקה רק מזיק. יהיו לך גם שני כללי rollback שאפשר להכניס ל-pipeline.</p>`
  },
  analogy: {
    en: "A new player misses 15 free throws out of 2,000; the veteran misses 0.5%. Is the rookie worse? Maybe, but a few lucky or unlucky shots move his number a lot, while the veteran's 38,000 shots barely move. Judge him after every throw and bench him the first time he looks bad, and you will bench good players too. Decide how many throws you need, let him take them, then judge, while still pulling him at once if he starts throwing the ball into the stands.",
    he: "שחקן חדש מחטיא 15 זריקות עונשין מתוך 2,000, והוותיק מחטיא 0.5%. החדש גרוע יותר? אולי, אבל כמה זריקות של מזל או חוסר מזל מזיזות את המספר שלו הרבה, בעוד ש-38,000 הזריקות של הוותיק כמעט לא זזות. אם שופטים אותו אחרי כל זריקה ומושיבים אותו על הספסל בפעם הראשונה שהוא נראה רע, תושיב גם שחקנים טובים. מחליטים כמה זריקות צריך, נותנים לו לזרוק אותן, ורק אז שופטים. ועדיין מוציאים אותו מיד אם הוא מתחיל לזרוק את הכדור ליציע."
  },
  sections: [
    {
      h: { en: "An error rate is a proportion, and proportions are noisy", he: "Error rate הוא שיעור, ושיעורים רועשים" },
      body: {
        en: `<p>Think of each request as a coin flip that comes up "error" with probability p. If you flip only a few thousand times, the rate you see will wander around the true one. The <strong>standard error</strong> (SE) says how far. Here it is for the canary from the opening, which had 15 errors in 2,000 requests:</p>
<pre>SE = √( p(1 − p) / n )

canary: 15 errors / 2,000 requests = 0.75%
SE     = √(0.0075 × 0.9925 / 2,000) = 0.193%
95% CI ≈ 0.75% ± 1.96 × 0.193% = 0.37% ... 1.13%</pre>
<p>The last line is the important one. The canary's true error rate could be anywhere from 0.37%, better than the 0.5% baseline, to 1.13%, more than double. So both engineers could be right. (With small counts, under about 10 errors, the normal approximation is rough, and a Wilson interval or an exact test is better. The order of magnitude is the point here.)</p>
<p>What about a canary with no errors at all? The <strong>rule of three</strong> from <a href="#/lesson/math-probability-for-ops">probability for on-call</a> answers that: 0 errors in n requests means that the true rate is below about 3/n, at 95%. So 0 errors in 2,000 requests have proven only "under 0.15%". To prove that a canary is under the 0.5% baseline you need about <code>3 / 0.005 = 600</code> clean requests. To show that it's not <em>slightly</em> worse, you need far more.</p>
<p>That was the canary alone. The real question compares it with stable.</p>`,
        he: `<p>חשוב על כל בקשה כמו הטלת מטבע שיוצאת "שגיאה" בהסתברות p. אם מטילים רק כמה אלפי פעמים, השיעור שרואים ינדוד סביב השיעור האמיתי. ה-<strong>standard error</strong> (בקיצור SE) אומר כמה רחוק. הנה הוא ל-canary מהפתיחה, שהיו לו 15 שגיאות ב-2,000 בקשות:</p>
<pre>SE = √( p(1 − p) / n )

canary: 15 errors / 2,000 requests = 0.75%
SE     = √(0.0075 × 0.9925 / 2,000) = 0.193%
95% CI ≈ 0.75% ± 1.96 × 0.193% = 0.37% ... 1.13%</pre>
<p>השורה האחרונה היא החשובה. ה-error rate האמיתי של ה-canary יכול להיות כל דבר בין 0.37%, טוב יותר מה-baseline של 0.5%, לבין 1.13%, יותר מפי שניים. כלומר שני המהנדסים יכולים להיות צודקים. (בספירות קטנות, מתחת ל-10 שגיאות בערך, הקירוב הנורמלי גס, ועדיף Wilson interval או מבחן מדויק. מה שחשוב כאן הוא סדר הגודל.)</p>
<p>ומה עם canary בלי שום שגיאה? על זה עונה <strong>כלל השלוש</strong> מהשיעור על <a href="#/lesson/math-probability-for-ops">הסתברות ל-on-call</a>: אפס שגיאות ב-n בקשות אומר שהשיעור האמיתי נמוך מ-<code>3/n</code> בערך, ברמת ביטחון של 95%. לכן אפס שגיאות ב-2,000 בקשות הוכיחו רק "מתחת ל-0.15%". כדי להוכיח ש-canary נמצא מתחת ל-baseline של 0.5% צריך בערך <code>3 / 0.005 = 600</code> בקשות נקיות. כדי להראות שהוא לא גרוע יותר <em>במעט</em>, צריך הרבה יותר.</p>
<p>זה היה ה-canary לבדו. השאלה האמיתית משווה אותו ל-stable.</p>`
      }
    },
    {
      h: { en: "Worked example: is 15 in 2,000 worse than 0.5%?", he: "דוגמה מחושבת: האם 15 מתוך 2,000 גרוע יותר מ-0.5%?" },
      body: {
        en: `<p>In the same 40-minute window, with 5% of the traffic on the canary, stable served 38,000 requests with 190 errors (0.5%), and the canary served 2,000 with 15 errors (0.75%). The two-proportion z-test (NIST e-Handbook, section 7.3.3) asks one thing: how many standard errors apart are the two rates? That number is z:</p>
<pre>pooled p = (15 + 190) / (2,000 + 38,000) = 205 / 40,000 = 0.5125%
SE       = √( p(1 − p) × (1/2,000 + 1/38,000) )
         = √( 0.005125 × 0.994875 × 0.000526 ) = 0.1638%
z        = (0.75% − 0.50%) / 0.1638% = 1.53

one-sided p-value (canary worse) = 0.063     → not significant at 5%
Fisher's exact test, one-sided     = 0.091     (more honest at 15 errors)</pre>
<p>The p-value says how often a canary that is really identical to stable would look at least this bad by luck. Here it's 6.3%, or 9.1% with the more exact test. The usual line is 5%, so this isn't enough.</p>
<p>The verdict is: <strong>not enough evidence of a regression, and not enough evidence of safety either</strong>. "Not significant" does not mean "same". Ask how big a regression 2,000 canary requests can reliably catch. With 80% power (an 80% chance to notice it) and 5% one-sided, the answer is about <strong>0.5% to 0.96%</strong>, almost a doubling. A 50% increase in errors would usually slip through.</p>
<p>The example also teaches two habits. Compare against <strong>stable in the same window</strong>, because the time of day, the traffic mix and downstream incidents hit both. And test <strong>one-sided</strong> when the decision is "roll back if worse", since you don't roll back a canary for being better.</p>
<p>So neither engineer won. We need more requests. How many?</p>`,
        he: `<p>באותו חלון של 40 דקות, עם 5% מהתעבורה על ה-canary, ה-stable שירת 38,000 בקשות עם 190 שגיאות (0.5%), וה-canary שירת 2,000 עם 15 שגיאות (0.75%). מבחן ה-z לשני שיעורים (NIST e-Handbook, סעיף 7.3.3) שואל דבר אחד: כמה standard errors מפרידים בין שני השיעורים? המספר הזה הוא z:</p>
<pre>pooled p = (15 + 190) / (2,000 + 38,000) = 205 / 40,000 = 0.5125%
SE       = √( p(1 − p) × (1/2,000 + 1/38,000) )
         = √( 0.005125 × 0.994875 × 0.000526 ) = 0.1638%
z        = (0.75% − 0.50%) / 0.1638% = 1.53

one-sided p-value (canary worse) = 0.063     → not significant at 5%
Fisher's exact test, one-sided     = 0.091     (more honest at 15 errors)</pre>
<p>ה-p-value אומר באיזו תדירות canary שבאמת זהה ל-stable ייראה רע לפחות ככה במקרה. כאן זה 6.3%, או 9.1% במבחן המדויק יותר. הקו המקובל הוא 5%, אז זה לא מספיק.</p>
<p>פסק הדין: <strong>אין מספיק ראיות לרגרסיה, וגם אין מספיק ראיות לבטיחות</strong>. "לא מובהק" זה לא "אותו דבר". שאל כמה גדולה רגרסיה ש-2,000 בקשות canary יכולות לתפוס באמינות. עם power של 80% (כלומר סיכוי של 80% להבחין בה) ומבחן חד-צדדי של 5%, התשובה היא בערך <strong>מ-0.5% ל-0.96%</strong>, כמעט הכפלה. עלייה של 50% בשגיאות תחמוק ברוב המקרים.</p>
<p>הדוגמה מלמדת גם שני הרגלים. השווה מול <strong>stable באותו חלון זמן</strong>, כי השעה ביום, תמהיל התעבורה ותקלות ב-downstream פוגעים בשניהם. ובדוק <strong>חד-צדדית</strong> כשההחלטה היא "rollback אם גרוע יותר", כי לא עושים rollback ל-canary על זה שהוא טוב יותר.</p>
<p>אז אף מהנדס לא ניצח. צריך עוד בקשות. כמה?</p>`
      }
    },
    {
      h: { en: "Sample size: traffic share × time", he: "Sample size: אחוז תעבורה כפול זמן" },
      body: {
        en: `<p>There is a formula for the number of requests that lets you detect a change from p<sub>0</sub> to p<sub>1</sub>, with confidence 1 − α (how rarely you raise a false alarm) and power 1 − β (how often you catch a real regression). You'll let a script compute it, so look only at the denominator and at the results:</p>
<pre>n per group = ( z_α·√(2·p̄(1 − p̄)) + z_β·√(p0(1 − p0) + p1(1 − p1)) )² / (p1 − p0)²
              p̄ = (p0 + p1)/2,  z_α = 1.96 (95% two-sided) or 1.645 (one-sided),  z_β = 0.84 (80% power)

0.5% → 0.75%, 95% two-sided, 80% power:  ≈ 15,600 requests per group
same, stable 19x larger (5% canary):     ≈ 7,570 canary requests   (two-sided)
                                         ≈ 6,050 canary requests   (one-sided)</pre>
<p>The denominator is the difference, squared, so n scales with <strong>1 / (difference)²</strong>. Half the regression needs four times the traffic. The last line is our case: stable has plenty of requests, the canary is the bottleneck, and it needs about 6,050.</p>
<p>Requests become time when you divide by the traffic that the canary really gets. Compare the four services:</p>
<table><tr><th>Service traffic</th><th>Canary share</th><th>Canary requests needed (one-sided)</th><th>Time</th></tr>
<tr><td>500 req/s</td><td>5%</td><td>~6,050</td><td>~4 min</td></tr>
<tr><td>50 req/s</td><td>5%</td><td>~6,050</td><td>~40 min</td></tr>
<tr><td>5 req/s</td><td>5%</td><td>~6,050</td><td>~6.7 h</td></tr>
<tr><td>5 req/s</td><td>25%</td><td>~7,900 (the stable side is smaller now)</td><td>~1.8 h</td></tr></table>
<p>The same test takes 4 minutes on a busy service and most of a working day on a quiet one. So a fixed "10-minute canary" is a decent test on the first, and theatre on the last.</p>
<p>What can you do with a low-traffic service? Raise the canary share and accept more exposure, run longer, add synthetic traffic for coverage, or aggregate across regions. Or say plainly that the canary only catches large regressions (say 5x), and rely on SLO burn-rate alerts after the full rollout.</p>
<p>Forty minutes is a long time to watch a graph. Why not look every minute, and stop as soon as the answer is clear?</p>`,
        he: `<p>יש נוסחה למספר הבקשות שמאפשר לזהות שינוי מ-<bdi dir="ltr">p<sub>0</sub></bdi> ל-<bdi dir="ltr">p<sub>1</sub></bdi>, ברמת ביטחון של <code>1 − α</code> (כמה נדיר שתרים אזעקת שווא) וב-power של <code>1 − β</code> (באיזה חלק מהמקרים תתפוס רגרסיה אמיתית). סקריפט יחשב אותה בשבילך, אז הסתכל רק על המכנה ועל התוצאות:</p>
<pre>n per group = ( z_α·√(2·p̄(1 − p̄)) + z_β·√(p0(1 − p0) + p1(1 − p1)) )² / (p1 − p0)²
              p̄ = (p0 + p1)/2,  z_α = 1.96 (95% two-sided) or 1.645 (one-sided),  z_β = 0.84 (80% power)

0.5% → 0.75%, 95% two-sided, 80% power:  ≈ 15,600 requests per group
same, stable 19x larger (5% canary):     ≈ 7,570 canary requests   (two-sided)
                                         ≈ 6,050 canary requests   (one-sided)</pre>
<p>במכנה נמצא ההפרש בריבוע, ולכן n גדל לפי <strong>אחד חלקי ריבוע ההפרש</strong>. רגרסיה קטנה בחצי דורשת פי ארבע תעבורה. השורה האחרונה היא המקרה שלנו: ל-stable יש המון בקשות, ה-canary הוא צוואר הבקבוק, והוא צריך בערך 6,050.</p>
<p>בקשות הופכות לזמן כשמחלקים בתעבורה שה-canary באמת מקבל. השווה בין ארבעת השירותים:</p>
<table><tr><th>תעבורת השירות</th><th>החלק של ה-canary</th><th>בקשות canary נדרשות (חד-צדדי)</th><th>זמן</th></tr>
<tr><td>500 req/s</td><td>5%</td><td>~6,050</td><td>~4 דקות</td></tr>
<tr><td>50 req/s</td><td>5%</td><td>~6,050</td><td>~40 דקות</td></tr>
<tr><td>5 req/s</td><td>5%</td><td>~6,050</td><td>~6.7 שעות</td></tr>
<tr><td>5 req/s</td><td>25%</td><td>~7,900 (צד ה-stable קטן יותר עכשיו)</td><td>~1.8 שעות</td></tr></table>
<p>אותו מבחן לוקח 4 דקות בשירות עמוס ורוב יום עבודה בשירות שקט. לכן "canary של 10 דקות" קבוע הוא מבחן סביר בראשון, והצגה באחרון.</p>
<p>מה אפשר לעשות בשירות עם תעבורה נמוכה? להגדיל את החלק של ה-canary ולקבל יותר חשיפה, להריץ יותר זמן, להוסיף תעבורה סינתטית בשביל כיסוי, או לאחד בין regions. ואפשר לומר ביושר שה-canary תופס רק רגרסיות גדולות (נניח פי 5), ולסמוך על התראות של SLO burn rate אחרי ה-rollout המלא.</p>
<p>ארבעים דקות זה הרבה זמן להסתכל על גרף. למה לא להציץ כל דקה, ולעצור ברגע שהתשובה ברורה?</p>`
      }
    },
    {
      h: { en: "Peeking: why checking every minute lies, and what the tools do", he: "Peeking: למה בדיקה כל דקה משקרת, ומה הכלים עושים" },
      body: {
        en: `<p>Because each look is another chance for noise to win. Run the z-test once, at a planned horizon, and a healthy canary fails it 5% of the time, by design. Run it <em>every minute for an hour</em>, stop at the first z &gt; 1.645, and the false alarms add up. Here is a simulation of a canary that is identical to stable (0.5% errors, 5% of 50 req/s):</p>
<pre>one test at 60 min:          5.3% false rollbacks
test every minute, stop at
first "significant" result:  30.7% false rollbacks</pre>
<p>Almost a third of the good versions were rolled back. The trap works in reverse too: if you stop at the first minute that looks fine, you promote bad canaries. There are three ways out, from the simplest to the fanciest:</p>
<ul><li><strong>Fixed horizon</strong>: compute n in advance, let the canary reach it, and test once.</li>
<li><strong>Require repeated failures</strong>: if each check has a 5% chance to fail falsely, and the checks were independent, failing 3 of 10 happens about 1.2% of the time, versus 40% for "any 1 of 10". Overlapping query windows make the checks correlated, so the real number is higher.</li>
<li><strong>Sequential tests</strong> built for continuous monitoring (SPRT, alpha-spending boundaries). They are stricter early, looser later, and valid at every look.</li></ul>
<p>You may think that your canary tool already takes care of this. It's worth knowing <strong>what the tools actually do</strong> (check the docs for your version):</p>
<ul><li><strong>Argo Rollouts</strong> (<a href="#/lesson/k8s-argo-rollouts">its own lesson</a>) compares each measurement to a <code>successCondition</code> or a <code>failureCondition</code> that you write. <code>failureLimit</code> (default 0) is how many failed measurements are tolerated, and <code>count</code> and <code>interval</code> set the horizon. No statistics are built in: the test is whatever your query computes. It also has a Kayenta provider.</li>
<li><strong>Flagger</strong> checks metrics every <code>interval</code> (default 60s) against thresholds, and rolls back after <code>threshold</code> failed checks. Its docs give the timing: the minimum time to promote is <code>interval × (maxWeight / stepWeight)</code>, and a rollback takes <code>interval × threshold</code>.</li>
<li><strong>Kayenta</strong> (Spinnaker's automated canary analysis) compares canary and baseline per metric with a <strong>Mann-Whitney U test</strong> at 98% confidence, plus an effect-size tolerance. It scores the canary as the share of metrics that pass, and applies your <code>marginalThreshold</code> and <code>passThreshold</code>.</li></ul>
<p>So with the first two, the statistics are your job. So far we did them for errors only.</p>`,
        he: `<p>כי כל הצצה היא עוד הזדמנות לרעש לנצח. אם מריצים את מבחן ה-z פעם אחת, באופק שנקבע מראש, canary בריא נכשל בו ב-5% מהמקרים, וככה זה תוכנן. אם מריצים אותו <em>כל דקה במשך שעה</em> ועוצרים ב-z הראשון שעובר 1.645, אזעקות השווא מצטברות. הנה סימולציה של canary שזהה ל-stable (עם 0.5% שגיאות, ו-5% מתוך 50 בקשות בשנייה):</p>
<pre>one test at 60 min:          5.3% false rollbacks
test every minute, stop at
first "significant" result:  30.7% false rollbacks</pre>
<p>כמעט שליש מהגרסאות הטובות קיבלו rollback. המלכודת עובדת גם הפוך: אם עוצרים בדקה הראשונה שנראית תקינה, עושים promote ל-canaries רעים. יש שלוש דרכים לצאת ממנה, מהפשוטה למתוחכמת:</p>
<ul><li><strong>אופק קבוע</strong>: מחשבים את n מראש, נותנים ל-canary להגיע אליו, ובודקים פעם אחת.</li>
<li><strong>לדרוש כמה כשלים</strong>: אם לכל בדיקה יש סיכוי של 5% להיכשל לשווא, והבדיקות היו בלתי תלויות, 3 כשלים מתוך 10 קורים בערך ב-1.2% מהמקרים, לעומת 40% עבור "אחד כלשהו מתוך 10". חלונות שאילתה חופפים יוצרים תלות בין הבדיקות, ולכן המספר האמיתי גבוה יותר.</li>
<li><strong>מבחנים סדרתיים</strong> שנבנו לניטור רציף (SPRT, או גבולות של alpha spending). הם קפדניים בהתחלה, רכים יותר בהמשך, ותקפים בכל הצצה.</li></ul>
<p>אולי נראה לך שכלי ה-canary שלך כבר מטפל בזה. כדאי לדעת <strong>מה הכלים באמת עושים</strong> (בדוק את התיעוד של הגרסה שלך):</p>
<ul><li><strong>Argo Rollouts</strong> (יש עליו <a href="#/lesson/k8s-argo-rollouts">שיעור נפרד</a>) משווה כל measurement ל-<code>successCondition</code> או ל-<code>failureCondition</code> שאתה כותב. <code>failureLimit</code> (ברירת המחדל היא 0) קובע כמה measurements שנכשלו מותרים, ו-<code>count</code> יחד עם <code>interval</code> קובעים את האופק. אין בו סטטיסטיקה מובנית: המבחן הוא מה שהשאילתה שלך מחשבת. יש לו גם provider של Kayenta.</li>
<li><strong>Flagger</strong> בודק metrics כל <code>interval</code> (ברירת המחדל היא 60s) מול ספים, ועושה rollback אחרי <code>threshold</code> בדיקות שנכשלו. התיעוד שלו נותן את הזמנים: הזמן המינימלי ל-promote הוא <code>interval × (maxWeight / stepWeight)</code>, ו-rollback לוקח <code>interval × threshold</code>.</li>
<li><strong>Kayenta</strong> (ניתוח ה-canary האוטומטי של Spinnaker) משווה בין canary ל-baseline בכל metric עם <strong>מבחן Mann-Whitney U</strong> ברמת ביטחון של 98%, ועם סף לגודל האפקט. הציון של ה-canary הוא החלק של ה-metrics שעברו, ועליו מופעלים <code>marginalThreshold</code> ו-<code>passThreshold</code> שלך.</li></ul>
<p>כלומר בשני הראשונים הסטטיסטיקה היא העבודה שלך. עד עכשיו עשינו אותה רק לשגיאות.</p>`
      }
    },
    {
      h: { en: "Latency, A/B metrics and sample ratio mismatch", he: "Latency, מדדי A/B ו-sample ratio mismatch" },
      body: {
        en: `<p>A version can also be slower, and <strong>latency is not a proportion</strong>. Its mean lies, too (see <a href="#/lesson/math-statistics-for-metrics">statistics for metrics</a>). There are two practical options:</p>
<ul><li>Turn it into a proportion: "the fraction of requests slower than 300 ms", from the histogram bucket at the SLO threshold. Then everything in this lesson applies unchanged. 0.8% slow on stable vs 1.2% on the canary is the same z-test.</li>
<li>Compare the whole distributions with a rank test (Mann-Whitney U, as Kayenta does), and not two averaged p99 numbers.</li></ul>
<p><strong>A/B tests use the same math</strong> on business metrics. Conversion of 3.0% vs 3.3% is a two-proportion test with p around 3%, and it needs about <code>(1.96 + 0.84)² × 2 × 0.0315 × 0.9685 / 0.003² ≈ 53,000</code> users per arm. Notice the word "users". Randomize by <strong>user</strong>, not by request, or one user's 40 page views count as 40 independent samples and every test looks significant.</p>
<p>In both kinds of test, <strong>check the split before the result</strong>. If you configured 5% and the canary got 3.2% of the requests, something is broken: sticky sessions, retries that land on stable, a health check that excludes pods, or a client that bypasses the router. This is called a <em>sample ratio mismatch</em>. A chi-square test on the counts catches it, and when it fires, don't trust any metric from that run.</p>
<p>All the parts are ready. Now we need rules that a pipeline can follow at 3 a.m. without us.</p>`,
        he: `<p>גרסה יכולה גם להיות איטית יותר, ו-<strong>latency הוא לא שיעור</strong>. גם הממוצע שלו משקר (ראה <a href="#/lesson/math-statistics-for-metrics">סטטיסטיקה למטריקות</a>). יש שתי אפשרויות מעשיות:</p>
<ul><li>להפוך אותו לשיעור: "החלק של הבקשות שאיטיות מ-300 ms", מה-bucket של ה-histogram שנמצא בסף ה-SLO. אז כל מה שבשיעור הזה תקף בלי שינוי. 0.8% איטיות ב-stable מול 1.2% ב-canary זה אותו מבחן z.</li>
<li>להשוות את ההתפלגויות השלמות עם מבחן דירוג (Mann-Whitney U, כמו ב-Kayenta), ולא שני מספרי p99 שעברו מיצוע.</li></ul>
<p><strong>מבחני A/B משתמשים באותה מתמטיקה</strong> על מדדים עסקיים. המרה של 3.0% מול 3.3% היא מבחן של שני שיעורים עם p של בערך 3%, והיא צריכה בערך <code>(1.96 + 0.84)² × 2 × 0.0315 × 0.9685 / 0.003² ≈ 53,000</code> משתמשים בכל זרוע. שים לב למילה "משתמשים". חלק באקראי לפי <strong>משתמש</strong> ולא לפי בקשה, אחרת 40 הצפיות של משתמש אחד נספרות כ-40 דגימות בלתי תלויות, וכל מבחן נראה מובהק.</p>
<p>בשני סוגי המבחנים, <strong>בדוק את החלוקה לפני התוצאה</strong>. אם הגדרת 5% וה-canary קיבל 3.2% מהבקשות, משהו שבור: sticky sessions, בקשות retry שנוחתות על stable, health check שמוציא pods, או client שעוקף את ה-router. לזה קוראים <em>sample ratio mismatch</em>. מבחן chi-square על הספירות תופס את זה, וכשהוא מתריע, אל תסמוך על שום metric מההרצה הזאת.</p>
<p>כל החלקים מוכנים. עכשיו צריך כללים ש-pipeline יכול לקיים בשלוש בלילה בלעדינו.</p>`
      }
    },
    {
      h: { en: "Practical rollback rules", he: "כללי rollback מעשיים" },
      body: {
        en: `<p>Use two rules, because they answer two different questions:</p>
<ol><li><strong>A guardrail, always on, loose</strong>: "is the canary on fire?" Abort at once if the canary error rate is at least 10x the baseline (here 5%) over at least 200 requests. When the true rate is 0.5%, 10 or more errors in 200 are so unlikely (about 1 in 10 million) that checking every minute is safe.</li>
<li><strong>A verdict, once, strict</strong>: "is it slightly worse?" At the planned sample size (here about 6,000 canary requests), run a one-sided test against stable in the same window. Below that size the answer is "keep waiting", never "pass".</li></ol>
<p>This is how they look as metrics of an Argo Rollouts AnalysisTemplate. The first one repeats every minute and compares with a simple threshold. The second runs once, and its query is the z formula from the second section, written in PromQL:</p>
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
          ( (sum(increase(http_requests_total{app="checkout",track="canary",code=~"5.."}[45m])) or vector(0))
              / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
            - (sum(increase(http_requests_total{app="checkout",track="stable",code=~"5.."}[45m])) or vector(0))
              / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) )
          / sqrt(
              ( (sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m])) or vector(0))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 - (sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m])) or vector(0))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
              + 1 / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) ) )</pre>
<p>Two details in the queries are easy to miss. If there are fewer than 200 requests, the guardrail returns 0, meaning "no verdict yet". And <code>or vector(0)</code> covers a canary that has never returned a 5xx: without it Prometheus returns an empty result, and the measurement ends in an error instead of a pass.</p>
<p>The templates don't check everything. Add a separate check next to <code>canary-z</code> that the canary really has its ~6,000 requests, because no data is a failure, not a pass. Check the traffic split. Test the failure path in staging, with a deliberately broken image. And write down which regression size the canary can detect, so nobody believes it catches more.</p>
<p>Back to the two engineers. The answer to 0.75% against 0.5% is "we don't know yet": the guardrail is quiet, so there's no reason to abort, and there are 2,000 requests out of the 6,000 we need, so there's no reason to promote. At 50 req/s and a 5% share, a full test takes about 40 minutes. That's an answer both of them can accept.</p>
<p>Remember the order: choose the regression you care about, compute the number of requests, wait, and test once. For the rollout mechanics around this decision, continue to <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>, and for the strategies themselves to <a href="#/lesson/rel-deployments">deployment strategies</a>.</p>`,
        he: `<p>השתמש בשני כללים, כי הם עונים על שתי שאלות שונות:</p>
<ol><li><strong>guardrail רופף שרץ תמיד</strong>: "ה-canary בוער?" עושים abort מיד אם ה-error rate של ה-canary הוא לפחות פי 10 מה-baseline (כאן 5%), על לפחות 200 בקשות. כשהשיעור האמיתי הוא 0.5%, הסיכוי ל-10 שגיאות או יותר מתוך 200 כל כך קטן (בערך 1 ל-10 מיליון), שבטוח לבדוק את זה כל דקה.</li>
<li><strong>פסק דין קפדני, פעם אחת</strong>: "הוא קצת יותר גרוע?" ב-sample size שתוכנן (כאן בערך 6,000 בקשות ב-canary) מריצים מבחן חד-צדדי מול stable באותו חלון. מתחת לגודל הזה התשובה היא "ממשיכים לחכות", אף פעם לא "עבר".</li></ol>
<p>ככה הם נראים כ-metrics של AnalysisTemplate ב-Argo Rollouts. הראשון חוזר כל דקה ומשווה לסף פשוט. השני רץ פעם אחת, והשאילתה שלו היא נוסחת ה-z מהסעיף השני, כתובה ב-PromQL:</p>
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
          ( (sum(increase(http_requests_total{app="checkout",track="canary",code=~"5.."}[45m])) or vector(0))
              / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
            - (sum(increase(http_requests_total{app="checkout",track="stable",code=~"5.."}[45m])) or vector(0))
              / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) )
          / sqrt(
              ( (sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m])) or vector(0))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 - (sum(increase(http_requests_total{app="checkout",code=~"5.."}[45m])) or vector(0))
                / sum(increase(http_requests_total{app="checkout"}[45m])) )
            * ( 1 / sum(increase(http_requests_total{app="checkout",track="canary"}[45m]))
              + 1 / sum(increase(http_requests_total{app="checkout",track="stable"}[45m])) ) )</pre>
<p>שני פרטים בשאילתות קל לפספס. אם יש פחות מ-200 בקשות, ה-guardrail מחזיר 0, כלומר "עדיין אין פסק דין". וה-<code>or vector(0)</code> מכסה canary שאף פעם לא החזיר 5xx: בלעדיו Prometheus מחזיר תוצאה ריקה, וה-measurement נגמר בשגיאה במקום ב"עבר".</p>
<p>ה-templates לא בודקים הכל. הוסף ליד <code>canary-z</code> בדיקה נפרדת שה-canary באמת קיבל את 6,000 הבקשות שלו בערך, כי היעדר דאטה הוא כישלון ולא הצלחה. בדוק את חלוקת התעבורה. בחן את מסלול הכישלון ב-staging, עם image שבור בכוונה. וכתוב איזה גודל של רגרסיה ה-canary יכול לזהות, כדי שאף אחד לא יאמין שהוא תופס יותר.</p>
<p>נחזור לשני המהנדסים. התשובה ל-0.75% מול 0.5% היא "עוד לא יודעים": ה-guardrail שקט, אז אין סיבה ל-abort, ויש 2,000 בקשות מתוך 6,000 שצריך, אז אין סיבה ל-promote. ב-50 בקשות בשנייה וחלק של 5%, מבחן מלא לוקח בערך 40 דקות. זו תשובה ששניהם יכולים לקבל.</p>
<p>זכור את הסדר: בוחרים את הרגרסיה שחשובה לך, מחשבים את מספר הבקשות, מחכים, ובודקים פעם אחת. למכניקה של ה-rollout סביב ההחלטה הזאת, המשך לשיעור על <a href="#/lesson/k8s-argo-rollouts">Argo Rollouts</a>, ולאסטרטגיות עצמן לשיעור על <a href="#/lesson/rel-deployments">אסטרטגיות deployment</a>.</p>`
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
