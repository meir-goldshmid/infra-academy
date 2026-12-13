window.INFRA = window.INFRA || { lessons: [], glossary: [], scenarios: [] };

/* ============================== SORTING IN PRACTICE ============================== */
INFRA.lessons.push({
  id: "math-sorting-in-practice",
  track: "math",
  order: 7,
  icon: "🔀",
  level: 2,
  minutes: 11,
  title: { en: "Sorting in daily work: faster sorts, fewer sorts", he: "מיון בעבודה היומיומית: מיונים מהירים יותר, ופחות מיונים" },
  tldr: {
    en: "Most sorting at work is a pipeline or a query, not an algorithm: count with a hash before you sort, take top-K with a heap, merge files that are already sorted instead of re-sorting them, give GNU sort LC_ALL=C, memory and a big temp dir, and let a database index hand you the order for free.",
    he: "רוב המיון בעבודה הוא pipeline או query, לא אלגוריתם: סופרים עם hash לפני שממיינים, לוקחים top-K עם heap, ממזגים קבצים שכבר ממוינים במקום למיין אותם מחדש, נותנים ל-GNU sort את LC_ALL=C, זיכרון ותיקיית temp גדולה, ונותנים ל-index ב-DB להחזיר את הסדר בחינם."
  },
  analogy: {
    en: "Think of a mail room. If the boss asks \"who sent us the most letters?\", you don't alphabetize 100,000 envelopes; you keep a tally sheet per sender and sort the short tally. If every courier brings a bundle already in date order, you don't unpack everything; you keep taking the oldest envelope from the tops of the bundles. And if the room is too small for all the mail, you sort one table-full at a time into boxes and then merge the boxes.",
    he: "תחשוב על חדר דואר. אם הבוס שואל \"מי שלח לנו הכי הרבה מכתבים?\", אתה לא מסדר 100,000 מעטפות לפי א-ב; אתה מנהל דף ספירה לכל שולח וממיין רק את הדף הקצר. אם כל שליח מביא חבילה שכבר מסודרת לפי תאריך, אתה לא פורק הכל; אתה פשוט לוקח כל פעם את המעטפה הכי ישנה מראש החבילות. ואם החדר קטן מדי לכל הדואר, ממיינים שולחן אחד בכל פעם לתוך ארגזים, ואז ממזגים את הארגזים."
  },
  sections: [
    {
      h: { en: "Count first, sort second", he: "קודם סופרים, אחר כך ממיינים" },
      body: {
        en: `<p>The most-typed pipeline in operations (from <a href="#/lesson/linux-text-processing">text processing</a>):</p>
<pre>awk '{print $1}' access.log | sort | uniq -c | sort -rn | head</pre>
<p>It works, but look at what it sorts. The first <code>sort</code> orders <strong>every line</strong> (n of them) only so that <code>uniq -c</code> sees duplicates next to each other. Replace that sort with a hash map and you sort only the small result (d distinct keys):</p>
<pre>awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' access.log | sort -rn | head</pre>
<p>Worked example: a 20 GB access log, n = 100M lines, d = 2M distinct IPs.</p>
<pre>sort everything:   n × log2(n) = 100M × 26.6  ≈ 2.66 billion comparisons
                   + 20 GB written to temp files and merged back
count, then sort:  100M hash updates (O(n), one pass, no disk)
                   + d × log2(d) = 2M × 20.9  ≈ 42M comparisons
                   RAM: one entry per distinct IP, roughly 100-300 MB in awk</pre>
<p>The sort stage does ~60x fewer comparisons (2.66B ÷ 42M ≈ 63) and nothing spills to disk. The rule: <strong>reduce first (filter, count, group), sort last</strong>. Same for <code>grep</code>: filter before sorting, never after.</p>
<blockquote>💡 Real world: the hash version needs memory proportional to d, not n. If almost every key is unique (request ids, full URLs with query strings), d ≈ n and the hash may not fit in RAM. That is exactly when the sort-based pipeline, which spills to disk, is the safe choice.</blockquote>`,
        he: `<p>ה-pipeline הכי מוקלד ב-ops (מתוך <a href="#/lesson/linux-text-processing">עיבוד טקסט</a>):</p>
<pre>awk '{print $1}' access.log | sort | uniq -c | sort -rn | head</pre>
<p>זה עובד, אבל תסתכל מה הוא ממיין. ה-<code>sort</code> הראשון ממיין <strong>כל שורה</strong> (n שורות) רק כדי ש-<code>uniq -c</code> יראה כפילויות אחת ליד השנייה. אם מחליפים את המיון הזה ב-hash map, ממיינים רק את התוצאה הקטנה (d מפתחות שונים):</p>
<pre>awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' access.log | sort -rn | head</pre>
<p>דוגמה מחושבת: access log של 20 GB, כלומר n = 100M שורות ו-d = 2M כתובות IP שונות.</p>
<pre>sort everything:   n × log2(n) = 100M × 26.6  ≈ 2.66 billion comparisons
                   + 20 GB written to temp files and merged back
count, then sort:  100M hash updates (O(n), one pass, no disk)
                   + d × log2(d) = 2M × 20.9  ≈ 42M comparisons
                   RAM: one entry per distinct IP, roughly 100-300 MB in awk</pre>
<p>שלב המיון עושה בערך פי 60 פחות השוואות (2.66B ÷ 42M ≈ 63), ושום דבר לא נשפך לדיסק. הכלל: <strong>קודם מצמצמים (מסננים, סופרים, מקבצים), ממיינים בסוף</strong>. אותו דבר עם <code>grep</code>: מסננים לפני המיון, אף פעם לא אחריו.</p>
<blockquote>💡 מהשטח: גרסת ה-hash צריכה זיכרון ביחס ל-d, לא ל-n. אם כמעט כל מפתח ייחודי (request id, כתובות URL מלאות עם query string), אז d ≈ n וה-hash עלול לא להיכנס ל-RAM. בדיוק אז ה-pipeline שמבוסס על sort, שיודע לשפוך לדיסק, הוא הבחירה הבטוחה.</blockquote>`
      }
    },
    {
      h: { en: "GNU sort flags that actually matter", he: "הדגלים של GNU sort שבאמת חשובים" },
      body: {
        en: `<table><tr><th>Flag</th><th>What it does</th><th>Trap it prevents</th></tr>
<tr><td><code>-n</code></td><td>Numeric: 9 before 10</td><td>Text order puts "10" before "9". Doesn't understand 2K or 1G.</td></tr>
<tr><td><code>-h</code></td><td>Human sizes: 512K &lt; 3M &lt; 1G</td><td><code>du -sh * | sort -n</code> ranks 900K above 2G</td></tr>
<tr><td><code>-V</code></td><td>Version order: v1.9 before v1.10</td><td>Picking the "latest" image tag or kernel wrongly</td></tr>
<tr><td><code>-t, -k2,2</code></td><td>Sort by field 2 only, comma-separated</td><td><code>-k2</code> alone means "from field 2 to the end of the line"</td></tr>
<tr><td><code>-k3,3nr -k1,1</code></td><td>Per-key options: field 3 numeric descending, then field 1</td><td>One global <code>-n</code> applying to the wrong key</td></tr>
<tr><td><code>-s</code></td><td>Stable: ties keep their input order</td><td>GNU sort otherwise breaks ties by comparing the whole line</td></tr>
<tr><td><code>-u</code></td><td>Keep one line per equal key</td><td>A separate <code>| uniq</code> that misses non-adjacent duplicates</td></tr>
<tr><td><code>-m</code> / <code>-c</code></td><td>Merge already-sorted files / check if sorted</td><td>Re-sorting data that is already in order</td></tr>
<tr><td><code>-o FILE</code></td><td>Write output; safe even when FILE is the input</td><td><code>sort f &gt; f</code> truncates f to empty first</td></tr></table>
<p>And the performance knobs:</p>
<pre>$ printf 'v1.9\nv1.10\nv1.2\n' | sort -V
v1.2
v1.9
v1.10
$ du -sh /var/log/* | sort -h | tail -3          # three biggest
$ sort -t, -k3,3nr -k1,1 users.csv               # col 3 numeric desc, then col 1
$ LC_ALL=C sort -S 4G --parallel=8 -T /data/tmp big.txt -o big.sorted</pre>
<ul><li><strong><code>LC_ALL=C</code></strong>: compare raw bytes instead of the locale's collation rules. Often several times faster (2-10x is commonly seen on large ASCII files) and the order is predictable: uppercase before lowercase, punctuation counts.</li>
<li><strong><code>-S 4G</code></strong>: in-memory buffer. Bigger buffer, fewer temp runs (next section).</li>
<li><strong><code>--parallel=8</code></strong>: threads for the in-memory sort phase.</li>
<li><strong><code>-T /data/tmp</code></strong>: where temp runs go. Default is <code>$TMPDIR</code> or <code>/tmp</code>, which is often small or even RAM (tmpfs).</li></ul>
<blockquote>⚠️ Production tip: <code>join</code> and <code>comm</code> expect input sorted in the <em>same</em> collation they run with. Sort under <code>en_US.UTF-8</code> and join under <code>C</code> (cron jobs often run with a different locale than your shell) and you get "file is not in sorted order" warnings or silently missing matches. Put <code>export LC_ALL=C</code> at the top of the script.</blockquote>`,
        he: `<table><tr><th>דגל</th><th>מה הוא עושה</th><th>מאיזו מלכודת הוא מציל</th></tr>
<tr><td><code>-n</code></td><td>מספרי: 9 לפני 10</td><td>סדר טקסטואלי שם את "10" לפני "9". לא מבין 2K או 1G.</td></tr>
<tr><td><code>-h</code></td><td>גדלים "אנושיים": 512K &lt; 3M &lt; 1G</td><td>הפקודה <code>du -sh * | sort -n</code> מדרגת 900K מעל 2G</td></tr>
<tr><td><code>-V</code></td><td>סדר גרסאות: v1.9 לפני v1.10</td><td>בחירה שגויה של ה-image tag או ה-kernel "האחרון"</td></tr>
<tr><td><code>-t, -k2,2</code></td><td>מיון לפי שדה 2 בלבד, מופרד בפסיקים</td><td><code>-k2</code> לבד אומר "משדה 2 ועד סוף השורה"</td></tr>
<tr><td><code>-k3,3nr -k1,1</code></td><td>אפשרויות לכל מפתח: שדה 3 מספרי יורד, ואחריו שדה 1</td><td><code>-n</code> גלובלי שחל על המפתח הלא נכון</td></tr>
<tr><td><code>-s</code></td><td>יציב (stable): שוויונות שומרים על סדר הקלט</td><td>אחרת GNU sort שובר שוויון לפי השוואה של השורה כולה</td></tr>
<tr><td><code>-u</code></td><td>שורה אחת לכל מפתח שווה</td><td><code>| uniq</code> נפרד שמפספס כפילויות לא צמודות</td></tr>
<tr><td><code>-m</code> / <code>-c</code></td><td>מיזוג קבצים שכבר ממוינים / בדיקה אם ממוין</td><td>מיון מחדש של דאטה שכבר מסודר</td></tr>
<tr><td><code>-o FILE</code></td><td>כותב פלט; בטוח גם כש-FILE הוא הקלט</td><td><code>sort f &gt; f</code> מרוקן את f עוד לפני שהמיון מתחיל</td></tr></table>
<p>ועכשיו הכפתורים של הביצועים:</p>
<pre>$ printf 'v1.9\nv1.10\nv1.2\n' | sort -V
v1.2
v1.9
v1.10
$ du -sh /var/log/* | sort -h | tail -3          # three biggest
$ sort -t, -k3,3nr -k1,1 users.csv               # col 3 numeric desc, then col 1
$ LC_ALL=C sort -S 4G --parallel=8 -T /data/tmp big.txt -o big.sorted</pre>
<ul><li><strong><code>LC_ALL=C</code></strong>: משווה bytes גולמיים במקום חוקי ה-collation של ה-locale. הרבה פעמים מהיר בכמה מונים (פי 2-10 נפוץ בקבצי ASCII גדולים), והסדר צפוי: אותיות גדולות לפני קטנות, וסימני פיסוק נחשבים.</li>
<li><strong><code>-S 4G</code></strong>: buffer בזיכרון. buffer גדול יותר אומר פחות runs זמניים (בסעיף הבא).</li>
<li><strong><code>--parallel=8</code></strong>: מספר ה-threads לשלב המיון בזיכרון.</li>
<li><strong><code>-T /data/tmp</code></strong>: לאן נכתבים ה-runs הזמניים. ברירת המחדל היא <code>$TMPDIR</code> או <code>/tmp</code>, שהרבה פעמים קטן או אפילו יושב ב-RAM (tmpfs).</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: <code>join</code> ו-<code>comm</code> מצפים לקלט שמוין באותו collation שהם רצים בו. אם מיינת תחת <code>en_US.UTF-8</code> ועשית join תחת <code>C</code> (ל-cron יש הרבה פעמים locale שונה מה-shell שלך), תקבל אזהרות "file is not in sorted order" או התאמות שנעלמות בשקט. תשים <code>export LC_ALL=C</code> בראש הסקריפט.</blockquote>`
      }
    },
    {
      h: { en: "Files bigger than RAM: external merge sort", he: "קבצים גדולים מה-RAM: external merge sort" },
      body: {
        en: `<p>GNU sort is an <strong>external merge sort</strong>, which is why it can sort a 50 GB file on a box with 2 GB of free RAM:</p>
<ol><li>Read one buffer-full (<code>-S</code>), sort it in memory, write it to the temp dir as a sorted <em>run</em>. Repeat until the input ends.</li>
<li>Merge the runs with a k-way merge: keep the head line of each run in a heap, output the smallest, refill from that run. It merges up to <code>--batch-size</code> runs at once (default 16); more runs than that means an extra merge pass.</li></ol>
<p>The cost is disk I/O, not comparisons. Worked example:</p>
<pre>input 50 GB, -S 2G        -&gt; ~25 sorted runs of ~2 GB each in -T
25 runs &gt; batch of 16     -&gt; merge 16 runs into one temp file first (extra pass)

I/O = read 50 + write 50 (runs) + read 50 + write 50 (final merge)  = 200 GB
    + extra pass: read 16 × 2 = 32 + write 32                     =  64 GB
    total ≈ 264 GB  -&gt;  at 500 MB/s: 264 / 0.5 = 528 s ≈ 9 min of pure I/O

with -S 8G: 50 / 8 ≈ 7 runs -&gt; one merge pass -&gt; 200 GB ≈ 400 s ≈ 7 min</pre>
<p>Three knobs, in order: more <code>-S</code> (fewer runs), a fast and big <code>-T</code> (local NVMe, not NFS, not tmpfs), and <code>--compress-program=zstd</code> when the temp disk is the bottleneck or too small. The temp dir needs roughly the input size free; the output needs it again.</p>
<pre>$ sort huge.log -o huge.sorted
sort: write failed: /tmp/sortQx3V1a: No space left on device
$ df -h /tmp            # tmpfs, 3.9G  -&gt; that's the problem
$ LC_ALL=C sort -S 8G -T /data/tmp --compress-program=zstd huge.log -o huge.sorted</pre>
<p>This is the same algorithm as Postgres' <code>external merge</code> and the shuffle phase in Spark and MapReduce: sort what fits, spill, merge.</p>`,
        he: `<p>GNU sort הוא <strong>external merge sort</strong>, ובגלל זה הוא יכול למיין קובץ של 50 GB על מכונה עם 2 GB של RAM פנוי:</p>
<ol><li>קורא buffer מלא (<code>-S</code>), ממיין אותו בזיכרון, וכותב אותו לתיקיית ה-temp בתור <em>run</em> ממוין. חוזר על זה עד סוף הקלט.</li>
<li>ממזג את ה-runs ב-k-way merge: מחזיק את השורה הראשונה של כל run ב-heap, מוציא את הקטנה ביותר וממלא מחדש מאותו run. הוא ממזג עד <code>--batch-size</code> runs בבת אחת (ברירת מחדל 16); יותר runs מזה אומר עוד מעבר מיזוג.</li></ol>
<p>המחיר הוא I/O לדיסק, לא השוואות. דוגמה מחושבת:</p>
<pre>input 50 GB, -S 2G        -&gt; ~25 sorted runs of ~2 GB each in -T
25 runs &gt; batch of 16     -&gt; merge 16 runs into one temp file first (extra pass)

I/O = read 50 + write 50 (runs) + read 50 + write 50 (final merge)  = 200 GB
    + extra pass: read 16 × 2 = 32 + write 32                     =  64 GB
    total ≈ 264 GB  -&gt;  at 500 MB/s: 264 / 0.5 = 528 s ≈ 9 min of pure I/O

with -S 8G: 50 / 8 ≈ 7 runs -&gt; one merge pass -&gt; 200 GB ≈ 400 s ≈ 7 min</pre>
<p>שלושה כפתורים, לפי הסדר: יותר <code>-S</code> (פחות runs), תיקיית <code>-T</code> מהירה וגדולה (NVMe מקומי, לא NFS ולא tmpfs), ו-<code>--compress-program=zstd</code> כשדיסק ה-temp הוא צוואר הבקבוק או קטן מדי. תיקיית ה-temp צריכה בערך את גודל הקלט פנוי, והפלט צריך את זה שוב.</p>
<pre>$ sort huge.log -o huge.sorted
sort: write failed: /tmp/sortQx3V1a: No space left on device
$ df -h /tmp            # tmpfs, 3.9G  -&gt; that's the problem
$ LC_ALL=C sort -S 8G -T /data/tmp --compress-program=zstd huge.log -o huge.sorted</pre>
<p>זה בדיוק אותו אלגוריתם כמו <code>external merge</code> של Postgres ושלב ה-shuffle ב-Spark וב-MapReduce: ממיינים מה שנכנס, שופכים לדיסק, ממזגים.</p>`
      }
    },
    {
      h: { en: "Don't sort at all: top-K, merge, nearly sorted", he: "לא למיין בכלל: top-K, מיזוג, ודאטה כמעט ממוין" },
      body: {
        en: `<p><strong>Top-K needs a heap, not a sort.</strong> Keep a min-heap of size k; each new item either loses to the heap's smallest or replaces it. Cost <code>O(n log k)</code>, memory <code>O(k)</code>.</p>
<pre>full sort:  n log2 n = 100M × 26.6 ≈ 2.66B comparisons, O(n) memory
heap k=10:  n log2 k ≤ 100M × 3.3  ≈ 330M (in practice far fewer:
            most items lose to the heap minimum in one comparison), O(10) memory</pre>
<pre>import heapq
from collections import Counter
slowest = heapq.nlargest(10, requests, key=lambda r: r["ms"])   # top 10 slowest
top_ips = Counter(ips).most_common(10)    # hash count + heap of 10</pre>
<p>Postgres does this by itself: <code>ORDER BY ... LIMIT 10</code> without an index shows <code>Sort Method: top-N heapsort</code>. The interview version is <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>.</p>
<p><strong>Already-sorted inputs: merge, don't re-sort.</strong> 24 hourly log files, each already in timestamp order:</p>
<pre>$ LC_ALL=C sort -m -k1,1 app-2026-12-13T*.log &gt; day.log        # O(n log k), k = 24
$ LC_ALL=C sort -m -k1,1 &lt;(zcat a.log.gz) &lt;(zcat b.log.gz) | less
$ sort -c -k1,1 app-2026-12-13T05.log && echo sorted               # verify first</pre>
<p>The merge streams: no temp files, output starts at once, and with k = 24 each line costs ~log2 24 ≈ 4.6 comparisons instead of ~log2 n. It only works when timestamps sort as text (ISO 8601, same time zone, same width). The coding version is <a href="#/interview/code/merge-sorted-logs">Merge K sorted log streams</a>.</p>
<p><strong>Nearly sorted data is cheap.</strong> Python's <code>sorted()</code> and Java's object sort use Timsort, which finds existing ascending runs: on already-ordered data it is ~<code>O(n)</code>, on "appended, slightly out of order" data close to it. So <code>sorted(events, key=ts)</code> on mostly-ordered events is fine; don't hand-roll something "smarter". How it works: <a href="#/cs/unit/sorting-searching">CS: sorting and searching</a>.</p>`,
        he: `<p><strong>ל-top-K צריך heap, לא מיון.</strong> מחזיקים min-heap בגודל k; כל פריט חדש או מפסיד לקטן ביותר ב-heap, או מחליף אותו. עלות <code>O(n log k)</code>, זיכרון <code>O(k)</code>.</p>
<pre>full sort:  n log2 n = 100M × 26.6 ≈ 2.66B comparisons, O(n) memory
heap k=10:  n log2 k ≤ 100M × 3.3  ≈ 330M (in practice far fewer:
            most items lose to the heap minimum in one comparison), O(10) memory</pre>
<pre>import heapq
from collections import Counter
slowest = heapq.nlargest(10, requests, key=lambda r: r["ms"])   # top 10 slowest
top_ips = Counter(ips).most_common(10)    # hash count + heap of 10</pre>
<p>Postgres עושה את זה לבד: <code>ORDER BY ... LIMIT 10</code> בלי index מראה <code>Sort Method: top-N heapsort</code>. הגרסה של הראיון היא <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>.</p>
<p><strong>קלט שכבר ממוין: ממזגים, לא ממיינים מחדש.</strong> 24 קבצי לוג שעתיים, כל אחד כבר מסודר לפי timestamp:</p>
<pre>$ LC_ALL=C sort -m -k1,1 app-2026-12-13T*.log &gt; day.log        # O(n log k), k = 24
$ LC_ALL=C sort -m -k1,1 &lt;(zcat a.log.gz) &lt;(zcat b.log.gz) | less
$ sort -c -k1,1 app-2026-12-13T05.log && echo sorted               # verify first</pre>
<p>המיזוג עובד כ-stream: בלי קבצי temp, הפלט מתחיל מיד, ועם k = 24 כל שורה עולה בערך log2 24 ≈ 4.6 השוואות במקום בערך log2 n. זה עובד רק כשה-timestamps ממוינים נכון גם כטקסט (ISO 8601, אותו אזור זמן, אותו רוחב). גרסת הקוד היא <a href="#/interview/code/merge-sorted-logs">Merge K sorted log streams</a>.</p>
<p><strong>דאטה כמעט ממוין הוא זול.</strong> <code>sorted()</code> של Python ומיון האובייקטים של Java משתמשים ב-Timsort, שמזהה רצפים עולים שכבר קיימים: על דאטה מסודר הוא בערך <code>O(n)</code>, ועל דאטה "שנוסף בסוף וקצת לא בסדר" הוא קרוב לזה. אז <code>sorted(events, key=ts)</code> על אירועים שרובם מסודרים זה בסדר גמור; אל תכתוב לבד משהו "חכם יותר". איך זה עובד: <a href="#/cs/unit/sorting-searching">CS: מיון וחיפוש</a>.</p>`
      }
    },
    {
      h: { en: "Sorting in the database: let the index do it", he: "מיון ב-DB: שה-index יעשה את העבודה" },
      body: {
        en: `<p>A B-tree index is a structure that is <em>already sorted</em>. If it matches the <code>ORDER BY</code>, Postgres reads rows in order and stops after the <code>LIMIT</code>: no Sort node at all.</p>
<pre>-- no usable index: read 5M rows, keep the top 20 in a heap
Limit  (actual time=812.4..812.4 rows=20)
  -&gt;  Sort  (actual time=812.4..812.4 rows=20)
        Sort Key: created_at DESC
        Sort Method: top-N heapsort  Memory: 27kB
        -&gt;  Seq Scan on orders  (actual rows=5000000)

-- CREATE INDEX CONCURRENTLY orders_created_at_idx ON orders (created_at);
Limit  (actual time=0.03..0.05 rows=20)
  -&gt;  Index Scan Backward using orders_created_at_idx on orders</pre>
<p>Rules that fall out of it:</p>
<ul><li><strong>Equality columns first, then the sort column</strong>: <code>WHERE tenant_id = $1 ORDER BY created_at DESC</code> wants an index on <code>(tenant_id, created_at)</code>.</li>
<li><strong>A full sort bigger than <code>work_mem</code> spills</strong> (default 4 MB): EXPLAIN shows <code>Sort Method: external merge  Disk: 812MB</code>, the same external merge sort as GNU sort. Fix with an index that provides the order, or raise memory for <em>that</em> query: <code>SET LOCAL work_mem = '256MB'</code> inside its transaction. Reading plans: <a href="#/lesson/db-query-debugging">query debugging</a>.</li>
<li><strong>Deep pages: keyset, not OFFSET.</strong> <code>LIMIT 20 OFFSET 100000</code> still produces and throws away 100,000 sorted rows; <code>WHERE (created_at, id) &lt; ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20</code> reads 20. Details in <a href="#/lesson/pr-ids-pagination">IDs and pagination</a>.</li>
<li><strong>GROUP BY is the same trade-off</strong> as "count first": the planner picks <code>HashAggregate</code> (hash, <code>O(n)</code>) or <code>Sort</code> + <code>GroupAggregate</code>. A hash spilling to disk or a big sort are both signs of too little <code>work_mem</code> or a missing index.</li></ul>`,
        he: `<p>B-tree index הוא מבנה <em>שכבר ממוין</em>. אם הוא תואם ל-<code>ORDER BY</code>, Postgres קורא את השורות לפי הסדר ועוצר אחרי ה-<code>LIMIT</code>: בלי Sort node בכלל.</p>
<pre>-- no usable index: read 5M rows, keep the top 20 in a heap
Limit  (actual time=812.4..812.4 rows=20)
  -&gt;  Sort  (actual time=812.4..812.4 rows=20)
        Sort Key: created_at DESC
        Sort Method: top-N heapsort  Memory: 27kB
        -&gt;  Seq Scan on orders  (actual rows=5000000)

-- CREATE INDEX CONCURRENTLY orders_created_at_idx ON orders (created_at);
Limit  (actual time=0.03..0.05 rows=20)
  -&gt;  Index Scan Backward using orders_created_at_idx on orders</pre>
<p>הכללים שיוצאים מזה:</p>
<ul><li><strong>קודם עמודות השוויון, אחר כך עמודת המיון</strong>: השאילתה <code>WHERE tenant_id = $1 ORDER BY created_at DESC</code> צריכה index על <code>(tenant_id, created_at)</code>.</li>
<li><strong>מיון מלא שגדול מ-<code>work_mem</code> נשפך לדיסק</strong> (ברירת מחדל 4 MB): ה-EXPLAIN מראה <code>Sort Method: external merge  Disk: 812MB</code>, אותו external merge sort כמו של GNU sort. מתקנים עם index שנותן את הסדר, או מעלים זיכרון רק לשאילתה <em>הזו</em>: <code>SET LOCAL work_mem = '256MB'</code> בתוך ה-transaction שלה. קריאת plans: <a href="#/lesson/db-query-debugging">דיבוג שאילתות</a>.</li>
<li><strong>עמודים עמוקים: keyset, לא OFFSET.</strong> השאילתה <code>LIMIT 20 OFFSET 100000</code> עדיין מייצר וזורק 100,000 שורות ממוינות; לעומתה, <code>WHERE (created_at, id) &lt; ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20</code> קורא 20 שורות. הפרטים ב-<a href="#/lesson/pr-ids-pagination">מזהים ו-pagination</a>.</li>
<li><strong>GROUP BY זה אותו trade-off</strong> כמו "קודם סופרים": ה-planner בוחר <code>HashAggregate</code> (hash, <code>O(n)</code>) או <code>Sort</code> ואחריו <code>GroupAggregate</code>. hash שנשפך לדיסק או מיון ענק הם שניהם סימן ל-<code>work_mem</code> קטן מדי או ל-index חסר.</li></ul>`
      }
    },
    {
      h: { en: "Skip comparisons: counting, radix, and stable multi-key sorts", he: "לדלג על השוואות: counting, radix ומיון יציב לפי כמה מפתחות" },
      body: {
        en: `<p>Comparison sorts can't beat <code>O(n log n)</code>. But when the key has a <strong>small, known range</strong>, you don't compare at all: you count. Counting sort is <code>O(n + k)</code> for k possible values, and in ops it usually looks like a histogram:</p>
<pre>$ awk '{c[$9]++} END {for (s in c) print s, c[s]}' access.log | sort -n   # by HTTP status, ~60 values
$ awk '{print substr($4, 14, 2)}' access.log | sort | uniq -c              # by hour, 24 buckets
</pre>
<p>500M lines into 24 hour buckets is one pass plus sorting 24 lines. Same idea in metrics: Prometheus histograms are fixed buckets, never a sort of raw samples. Radix sort extends it to fixed-width keys (IPv4 as 4 bytes, 64-bit ids) as a few counting passes.</p>
<p><strong>Multi-key sorts.</strong> "By severity, then newest first": either one sort with several keys, or two passes with a <strong>stable</strong> sort (secondary key first, then primary). Stability is what keeps the first pass's order inside each tie.</p>
<pre>$ sort -t, -k2,2 -k4,4r incidents.csv          # one pass, two keys (sev asc, ts desc)
$ sort -t, -k4,4r incidents.csv | sort -s -t, -k2,2   # two passes, second must be -s

rows.sort(key=lambda r: r.ts, reverse=True)     # Python sort is stable,
rows.sort(key=lambda r: r.sev)                  # so ties on sev keep ts order
rows.sort(key=lambda r: (r.sev, -r.ts))         # or one pass with a tuple key</pre>
<blockquote>⚠️ Production tip: always give an <code>ORDER BY</code> a unique tie-breaker (<code>ORDER BY created_at, id</code>). Without it, rows with equal keys may come back in a different order on every run, so pages repeat or skip rows and "diff the two reports" shows changes that aren't there.</blockquote>`,
        he: `<p>מיון מבוסס השוואות לא יכול לרדת מתחת ל-<code>O(n log n)</code>. אבל כשלמפתח יש <strong>טווח קטן וידוע</strong>, לא משווים בכלל: סופרים. Counting sort עולה <code>O(n + k)</code> עבור k ערכים אפשריים, וב-ops הוא בדרך כלל נראה כמו היסטוגרמה:</p>
<pre>$ awk '{c[$9]++} END {for (s in c) print s, c[s]}' access.log | sort -n   # by HTTP status, ~60 values
$ awk '{print substr($4, 14, 2)}' access.log | sort | uniq -c              # by hour, 24 buckets
</pre>
<p>500M שורות ל-24 דליים של שעות זה מעבר אחד ועוד מיון של 24 שורות. אותו רעיון במטריקות: histograms של Prometheus הם דליים קבועים, אף פעם לא מיון של הדגימות הגולמיות. Radix sort מרחיב את זה למפתחות ברוחב קבוע (IPv4 בתור 4 bytes, מזהים של 64 ביט) בכמה מעברי ספירה.</p>
<p><strong>מיון לפי כמה מפתחות.</strong> "לפי חומרה, ובתוך כל חומרה מהחדש לישן": או מיון אחד עם כמה מפתחות, או שני מעברים עם מיון <strong>יציב</strong> (קודם המפתח המשני, אחר כך הראשי). היציבות היא מה ששומר את הסדר של המעבר הראשון בתוך כל שוויון.</p>
<pre>$ sort -t, -k2,2 -k4,4r incidents.csv          # one pass, two keys (sev asc, ts desc)
$ sort -t, -k4,4r incidents.csv | sort -s -t, -k2,2   # two passes, second must be -s

rows.sort(key=lambda r: r.ts, reverse=True)     # Python sort is stable,
rows.sort(key=lambda r: r.sev)                  # so ties on sev keep ts order
rows.sort(key=lambda r: (r.sev, -r.ts))         # or one pass with a tuple key</pre>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תן ל-<code>ORDER BY</code> שובר שוויון ייחודי (<code>ORDER BY created_at, id</code>). בלעדיו, שורות עם מפתח שווה יכולות לחזור בסדר אחר בכל הרצה, ואז עמודים חוזרים על שורות או מדלגים עליהן, ו-diff בין שני דוחות מראה שינויים שלא קיימים.</blockquote>`
      }
    }
  ],
  diagram: `  external merge sort (GNU sort, Postgres "external merge")

  50 GB input --read 2 GB--> sort in RAM --> run01.tmp (2 GB) -+
              --read 2 GB--> sort in RAM --> run02.tmp         |  temp dir (-T)
                    ...                          ...            |
              --read 2 GB--> sort in RAM --> run25.tmp         -+
                                                                |
                 k-way merge: heap holds the head line of each run
                                                                v
                                                  sorted output (50 GB)

  cheaper:  count with a hash -> sort d << n lines
            top-K with a heap -> O(n log k)
            inputs already sorted -> sort -m (no runs at all)`,
  handsOn: [
    { cmd: "awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' access.log | sort -rn | head", what: { en: "Top client IPs the fast way: count with a hash in one pass, sort only the distinct IPs.", he: "ה-IP-ים המובילים בדרך המהירה: סופרים עם hash במעבר אחד, וממיינים רק את ה-IP-ים השונים." } },
    { cmd: "time sort big.txt > /dev/null; time LC_ALL=C sort big.txt > /dev/null", what: { en: "Measure what locale-aware collation costs on your data, compared to plain byte order.", he: "למדוד כמה עולה collation לפי locale על הדאטה שלך, לעומת סדר bytes פשוט." } },
    { cmd: "LC_ALL=C sort -S 4G --parallel=4 -T /data/tmp --compress-program=zstd -k1,1 huge.log -o huge.sorted", what: { en: "Sort a file bigger than RAM: big buffer, threads, temp runs on a large disk, compressed temp files.", he: "למיין קובץ גדול מה-RAM: buffer גדול, threads, runs זמניים על דיסק גדול וקבצי temp דחוסים." } },
    { cmd: "LC_ALL=C sort -m -k1,1 app-*.log | less", what: { en: "Merge logs that are each already sorted by an ISO timestamp, without re-sorting.", he: "למזג לוגים שכל אחד מהם כבר ממוין לפי timestamp בפורמט ISO, בלי למיין מחדש." } },
    { cmd: "psql -c \"EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders ORDER BY created_at DESC LIMIT 20;\"", what: { en: "Look for a Sort node and its Sort Method (top-N heapsort, quicksort, external merge Disk) versus an Index Scan with no sort.", he: "לחפש Sort node ואת ה-Sort Method שלו (top-N heapsort, quicksort, external merge Disk) לעומת Index Scan בלי מיון." } }
  ],
  mnemonic: {
    en: "Reduce, then sort. Hash to count, heap for top-K, merge what's already sorted, and let the index do the ORDER BY. For GNU sort: C, S, T (LC_ALL=C, -S, -T).",
    he: "קודם מצמצמים, אחר כך ממיינים. hash לספירה, heap ל-top-K, מיזוג למה שכבר ממוין, ושה-index יעשה את ה-ORDER BY. ול-GNU sort: C, S, T (כלומר LC_ALL=C, -S, -T)."
  },
  pitfalls: [
    { en: "Using -k2 when you mean -k2,2. The key runs from field 2 to the end of the line, so later fields silently change the order. Same family: -n on human sizes (use -h) and on versions (use -V).", he: "לכתוב -k2 כשהתכוונת ל-k2,2. המפתח נמשך משדה 2 עד סוף השורה, אז שדות מאוחרים יותר משנים את הסדר בשקט. מאותה משפחה: -n על גדלים אנושיים (צריך -h) ועל גרסאות (צריך -V)." },
    { en: "Sorting and joining under different locales (your shell vs cron). join and comm then miss matches or complain the input isn't sorted. Export LC_ALL=C for the whole script.", he: "למיין ולעשות join תחת locale-ים שונים (ה-shell שלך מול cron). אז join ו-comm מפספסים התאמות או מתלוננים שהקלט לא ממוין. תעשה export ל-LC_ALL=C לכל הסקריפט." },
    { en: "Sorting a 100 GB file with the default temp dir: /tmp is small or tmpfs, and sort dies after an hour with 'No space left on device'. Point -T at a big local disk and check free space first.", he: "למיין קובץ של 100 GB עם תיקיית ה-temp של ברירת המחדל: /tmp קטן או tmpfs, ו-sort נופל אחרי שעה עם No space left on device, כי נגמר המקום בתיקייה. תכוון את -T לדיסק מקומי גדול ותבדוק קודם כמה מקום פנוי יש." },
    { en: "Raising work_mem globally to stop disk sorts. It is per sort or hash node, per connection: 500 connections × 64 MB × 2 sort nodes ≈ 64 GB, and the box gets OOM-killed. Raise it per query, or add the index that removes the sort.", he: "להעלות את work_mem גלובלית כדי שמיונים לא ייכתבו לדיסק. הערך הוא לכל sort או hash node, לכל connection: 500 connections × 64 MB × 2 sort nodes ≈ 64 GB, והשרת נהרג ב-OOM. מעלים לשאילתה ספציפית, או מוסיפים index שמבטל את המיון." }
  ],
  interview: [
    {
      q: { en: "You need the 10 most frequent client IPs from 200 GB of logs in 50 files on one box. How?", he: "צריך את 10 ה-IP-ים הכי נפוצים מתוך 200 GB של לוגים ב-50 קבצים על מכונה אחת. איך?" },
      a: { en: "Never sort 200 GB of lines. Stream each file once and count with a hash map (awk or Python Counter), memory proportional to distinct IPs, not lines. Run one counter per file in parallel (xargs -P), then sum the partial counts and take the top 10 with a heap or sort the small result. If the distinct keys don't fit in RAM, partition by <code>hash(IP)</code> into N files first so each partition's counts fit (that's map-reduce), or use an approximate heavy-hitters sketch (Count-Min + heap).", he: "לא ממיינים 200 GB של שורות. עוברים על כל קובץ פעם אחת וסופרים עם hash map (awk או Counter של Python), כשהזיכרון תלוי במספר ה-IP-ים השונים ולא במספר השורות. מריצים מונה לכל קובץ במקביל (xargs -P), מסכמים את הספירות החלקיות ולוקחים top 10 עם heap או ממיינים את התוצאה הקטנה. אם המפתחות השונים לא נכנסים ל-RAM, קודם מחלקים לפי hash של ה-IP ל-N קבצים כך שהספירה של כל חלק נכנסת לזיכרון (זה map-reduce), או משתמשים ב-sketch מקורב (Count-Min ועוד heap)." }
    },
    {
      q: { en: "A nightly job runs sort on a 60 GB file. It takes 50 minutes and sometimes fails with 'No space left on device'. What do you change?", he: "job לילי מריץ sort על קובץ של 60 GB. זה לוקח 50 דקות ולפעמים נופל באמצע עם No space left on device. מה אתה משנה?" },
      a: { en: "First ask if it needs a full sort: if the goal is counts or top-K, hash and heap instead; if the inputs are already sorted pieces, sort -m. If a full sort is needed: LC_ALL=C (byte compare instead of locale collation), a bigger -S so there are fewer runs and one merge pass, -T on a large local disk (the temp dir needs about the input size), --parallel for the in-memory phase, and --compress-program=zstd if temp space or disk bandwidth is short. Then measure: the remaining time is mostly disk I/O, roughly 4 × input size read and written.", he: "קודם שואלים אם בכלל צריך מיון מלא: אם המטרה היא ספירות או top-K, עוברים ל-hash ו-heap; אם הקלט הוא חתיכות שכבר ממוינות, משתמשים ב-sort -m. אם צריך מיון מלא: LC_ALL=C (השוואת bytes במקום collation של locale), -S גדול יותר כדי שיהיו פחות runs ומעבר מיזוג אחד, -T על דיסק מקומי גדול (תיקיית ה-temp צריכה בערך את גודל הקלט), --parallel לשלב שבזיכרון, ודחיסה של קבצי ה-temp (הדגל compress-program) אם חסר מקום או רוחב פס בדיסק ה-temp. ואז מודדים: מה שנשאר הוא בעיקר I/O לדיסק, בערך פי 4 מגודל הקלט בקריאה וכתיבה." }
    },
    {
      q: { en: "The 'recent orders' API endpoint is fast on page 1 and takes seconds on page 5,000. Why, and what's the fix?", he: "ה-endpoint של 'הזמנות אחרונות' מהיר בעמוד 1 ולוקח שניות בעמוד 5,000. למה, ומה התיקון?" },
      a: { en: "OFFSET pagination: page 5,000 at 20 per page means the DB produces 100,000 rows in order and throws them away, and without a matching index it also sorts the whole set each time. Fix: an index matching the filter and order, e.g. (tenant_id, created_at, id), and keyset pagination: WHERE (created_at, id) < (last_seen) ORDER BY created_at DESC, id DESC LIMIT 20, which reads 20 rows at any depth.", he: "הבעיה היא pagination עם OFFSET: עמוד 5,000 עם 20 לעמוד אומר שה-DB מייצר 100,000 שורות לפי הסדר וזורק אותן, ובלי index תואם הוא גם ממיין את כל הקבוצה בכל קריאה. התיקון: index שתואם לסינון ולסדר, למשל (tenant_id, created_at, id), ו-keyset pagination: מסננים לפי (created_at, id) קטן מהערך האחרון שנראה, ממיינים לפי created_at DESC, id DESC עם LIMIT 20, וכך נקראות 20 שורות בכל עומק." }
    }
  ],
  quiz: [
    {
      q: { en: "100M log lines, 2M distinct IPs. Which way of getting the top 10 IPs sorts the least data?", he: "100M שורות לוג, 2M כתובות IP שונות. איזו דרך להוציא את 10 ה-IP-ים המובילים ממיינת הכי מעט דאטה?" },
      options: [
        { en: "awk '{print $1}' | sort | uniq -c | sort -rn | head", he: "awk '{print $1}' | sort | uniq -c | sort -rn | head" },
        { en: "Count with an awk hash map, then sort -rn | head", he: "לספור עם hash map ב-awk, ואז sort -rn | head" },
        { en: "sort -u, then uniq -c", he: "קודם sort -u ואז uniq -c" },
        { en: "sort -rn on the raw file, then head", he: "sort -rn על הקובץ הגולמי ואז head" }
      ],
      answer: 1,
      explain: { en: "Counting first is one <code>O(n)</code> pass; only the 2M counts get sorted (~42M comparisons instead of ~2.66B). sort -u throws the counts away, and sorting the raw file doesn't count anything.", he: "ספירה קודם היא מעבר אחד של <code>O(n)</code>, ורק 2M הספירות ממוינות (בערך 42M השוואות במקום בערך 2.66B). sort -u זורק את הספירות, ומיון של הקובץ הגולמי לא סופר כלום." }
    },
    {
      q: { en: "What does sort -t, -k2 data.csv sort by?", he: "לפי מה ממיין sort -t, -k2 data.csv?" },
      options: [
        { en: "Only field 2", he: "רק לפי שדה 2" },
        { en: "From field 2 to the end of the line", he: "משדה 2 ועד סוף השורה" },
        { en: "The second character of each line", he: "לפי התו השני בכל שורה" },
        { en: "Field 2, numerically", he: "לפי שדה 2, באופן מספרי" }
      ],
      answer: 1,
      explain: { en: "A key without an end field runs to the end of the line. Use -k2,2 for field 2 only, and -k2,2n for numeric.", he: "מפתח בלי שדה סיום נמשך עד סוף השורה. בשביל שדה 2 בלבד כותבים -k2,2, ובשביל מספרי -k2,2n." }
    },
    {
      q: { en: "You have 24 hourly log files, each already sorted by ISO timestamp. Fastest way to get one sorted file?", he: "יש לך 24 קבצי לוג שעתיים, כל אחד כבר ממוין לפי timestamp בפורמט ISO. מה הדרך המהירה ביותר לקבל קובץ אחד ממוין?" },
      options: [
        { en: "cat *.log | sort", he: "cat *.log | sort" },
        { en: "sort -m on the 24 files", he: "sort -m על 24 הקבצים" },
        { en: "sort -u on the 24 files", he: "sort -u על 24 הקבצים" },
        { en: "Load all into Python and call <code>sorted()</code>", he: "לטעון הכל ל-Python ולקרוא ל-sorted()" }
      ],
      answer: 1,
      explain: { en: "A k-way merge streams in <code>O(n log k)</code> with no temp runs. A full sort redoes work that's already done, and <code>sorted()</code> needs all the data in RAM (Timsort would be fast on the runs, but the memory is the problem).", he: "k-way merge עובד כ-stream ב-O(n log k) בלי runs זמניים. מיון מלא עושה מחדש עבודה שכבר נעשתה, ו-sorted() צריך את כל הדאטה ב-RAM (Timsort היה מהיר על ה-runs, אבל הזיכרון הוא הבעיה)." }
    },
    {
      q: { en: "A feed query WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 20 sorts hundreds of thousands of rows on every call. Best fix?", he: "שאילתת feed עם WHERE tenant_id = $1 ORDER BY created_at DESC LIMIT 20 ממיינת מאות אלפי שורות בכל קריאה. מה התיקון הכי טוב?" },
      options: [
        { en: "Raise work_mem globally", he: "להעלות את work_mem גלובלית" },
        { en: "An index on (tenant_id, created_at)", he: "index על (tenant_id, created_at)" },
        { en: "More read replicas", he: "עוד read replicas" },
        { en: "Switch to OFFSET pagination", he: "לעבור ל-pagination עם OFFSET" }
      ],
      answer: 1,
      explain: { en: "The index is already in (tenant_id, created_at) order, so Postgres reads the newest 20 rows for that tenant and stops: no Sort node. work_mem only makes the sort cheaper; replicas spread the same waste.", he: "ה-index כבר מסודר לפי (tenant_id, created_at), אז Postgres קורא את 20 השורות החדשות של ה-tenant ועוצר: בלי Sort node. work_mem רק מוזיל את המיון, ו-replicas מפזרים את אותו בזבוז." }
    }
  ],
  related: ["linux-text-processing", "db-query-debugging", "pr-ids-pagination", "db-indexes", "math-scaling-laws", "math-napkin-estimation"]
});

/* ============================== SCALING LAWS ============================== */
INFRA.lessons.push({
  id: "math-scaling-laws",
  track: "math",
  order: 8,
  icon: "📐",
  level: 3,
  minutes: 12,
  title: { en: "Scaling laws: Amdahl, Gustafson and the Universal Scalability Law", he: "חוקי סקיילינג: Amdahl, Gustafson ו-USL" },
  tldr: {
    en: "Every system has a serial part that caps speedup (Amdahl: 5% serial means 20x max, ever), growing the work with the cluster keeps efficiency high (Gustafson), and once nodes must coordinate, throughput peaks and then falls (USL). Measure at 4-5 sizes, fit α and β, and you know where adding Pods stops paying.",
    he: "בכל מערכת יש חלק סדרתי שחוסם את ה-speedup (לפי Amdahl, אם 5% סדרתי, המקסימום הוא פי 20 לתמיד), כשהעבודה גדלה יחד עם ה-cluster היעילות נשארת גבוהה (Gustafson), וברגע שה-nodes צריכים לתאם ביניהם, ה-throughput מגיע לשיא ואז יורד (USL). מודדים ב-4-5 גדלים, מתאימים α ו-β, ויודעים איפה הוספת Pod-ים מפסיקה להשתלם."
  },
  analogy: {
    en: "A restaurant kitchen. Amdahl: there is one oven, and every dish must go through it; hire 50 cooks and they all queue at the oven. Gustafson: it's a wedding, and more cooks means more dishes served in the same evening, so every cook stays busy. USL: the cooks must also agree on every dish (\"did someone salt this?\"). With 10 cooks that's a few shouts; with 40 they spend more time talking than cooking, and the kitchen serves fewer plates than it did with 20.",
    he: "מטבח של מסעדה. Amdahl: יש תנור אחד, וכל מנה חייבת לעבור בו; תגייס 50 טבחים וכולם יעמדו בתור לתנור. Gustafson: זו חתונה, ויותר טבחים אומר יותר מנות באותו ערב, אז כל טבח נשאר עסוק. USL: הטבחים גם צריכים להסכים על כל מנה (\"מישהו כבר שם מלח?\"). עם 10 טבחים זה כמה צעקות; עם 40 הם מבלים יותר זמן בדיבורים מאשר בבישול, והמטבח מוציא פחות צלחות מאשר עם 20."
  },
  sections: [
    {
      h: { en: "Amdahl: the serial part sets the ceiling", he: "Amdahl: החלק הסדרתי קובע את התקרה" },
      body: {
        en: `<p>Take a job where a fraction p can run in parallel and the rest (1 − p) can't. With n workers:</p>
<pre>speedup(n) = 1 / ((1 − p) + p / n)
max        = 1 / (1 − p)          (n → ∞)</pre>
<p>(<a href="#/lesson/arch-scaling">Scaling</a> writes it with s = 1 − p, the serial fraction; same law.) What it means in numbers:</p>
<table><tr><th>parallel p</th><th>n = 8</th><th>n = 16</th><th>n = 64</th><th>n → ∞</th></tr>
<tr><td>90%</td><td>4.7x</td><td>6.4x</td><td>8.8x</td><td>10x</td></tr>
<tr><td>95%</td><td>5.9x</td><td>9.1x</td><td>15.4x</td><td>20x</td></tr>
<tr><td>99%</td><td>7.5x</td><td>13.9x</td><td>39.3x</td><td>100x</td></tr></table>
<pre>p = 0.95, n = 16:  1 / (0.05 + 0.95/16) = 1 / (0.05 + 0.0594) = 1 / 0.1094 ≈ 9.1x
p = 0.95, n = 32:  1 / (0.05 + 0.0297) ≈ 12.5x
p = 0.95, n = 64:  1 / (0.05 + 0.0148) ≈ 15.4x   -&gt; 2x the cost for +23%</pre>
<p>Two conclusions. First, past a point, money spent on workers buys almost nothing; money spent shrinking the serial part buys a lot: at 16 workers, going from p = 0.95 to 0.99 takes you from 9.1x to 13.9x with zero new hardware. Second, in infra the "serial part" is rarely code. It's the shared thing everyone waits on: a single DB primary, a global lock, one Kafka partition, a hot row, a leader, a one-at-a-time deploy step, the setup phase of every CI shard.</p>
<blockquote>💡 Real world: CI test sharding is Amdahl. 20 minutes of tests plus 2 minutes of fixed setup per shard: 4 shards take 2 + 20/4 = 7 min, 8 shards 4.5 min, 16 shards 3.25 min. Each doubling saves less and burns more runner minutes (4 × 7 = 28 vs 8 × 4.5 = 36).</blockquote>`,
        he: `<p>ניקח job שבו חלק p יכול לרוץ במקביל והשאר (1 − p) לא. עם n workers:</p>
<pre>speedup(n) = 1 / ((1 − p) + p / n)
max        = 1 / (1 − p)          (n → ∞)</pre>
<p>(בשיעור על <a href="#/lesson/arch-scaling">Scaling</a> זה כתוב עם s = 1 − p, החלק הסדרתי; זה אותו חוק.) מה זה אומר במספרים:</p>
<table><tr><th>חלק מקבילי p</th><th>n = 8</th><th>n = 16</th><th>n = 64</th><th>n → ∞</th></tr>
<tr><td>90%</td><td>4.7x</td><td>6.4x</td><td>8.8x</td><td>10x</td></tr>
<tr><td>95%</td><td>5.9x</td><td>9.1x</td><td>15.4x</td><td>20x</td></tr>
<tr><td>99%</td><td>7.5x</td><td>13.9x</td><td>39.3x</td><td>100x</td></tr></table>
<pre>p = 0.95, n = 16:  1 / (0.05 + 0.95/16) = 1 / (0.05 + 0.0594) = 1 / 0.1094 ≈ 9.1x
p = 0.95, n = 32:  1 / (0.05 + 0.0297) ≈ 12.5x
p = 0.95, n = 64:  1 / (0.05 + 0.0148) ≈ 15.4x   -&gt; 2x the cost for +23%</pre>
<p>שתי מסקנות. הראשונה: מעבר לנקודה מסוימת, כסף על עוד workers כמעט לא קונה כלום, וכסף על כיווץ החלק הסדרתי קונה הרבה: ב-16 workers, מעבר מ-p = 0.95 ל-0.99 לוקח אותך מפי 9.1 לפי 13.9 בלי חומרה חדשה. השנייה: בתשתיות, "החלק הסדרתי" הוא כמעט אף פעם לא קוד. זה הדבר המשותף שכולם מחכים לו: DB primary יחיד, lock גלובלי, partition אחד ב-Kafka, שורה חמה, leader, שלב deploy שרץ אחד-אחד, שלב ההכנה של כל shard ב-CI.</p>
<blockquote>💡 מהשטח: חלוקת טסטים ל-shards ב-CI היא Amdahl. 20 דקות טסטים ועוד 2 דקות הכנה קבועה לכל shard: 4 shards לוקחים 2 + 20/4 = 7 דקות, 8 shards לוקחים 4.5 דקות, ו-16 לוקחים 3.25 דקות. כל הכפלה חוסכת פחות ושורפת יותר דקות runner (4 × 7 = 28 מול 8 × 4.5 = 36).</blockquote>`
      }
    },
    {
      h: { en: "Gustafson: when the work grows with the cluster", he: "Gustafson: כשהעבודה גדלה יחד עם ה-cluster" },
      body: {
        en: `<p>Amdahl asks: <em>same job, more workers, how much faster?</em> Gustafson asks the question most infra actually faces: <em>same time, more workers, how much more work?</em></p>
<pre>scaled speedup(n) = (1 − p) + p × n  =  n − s × (n − 1)
s = serial fraction, measured on the n-worker run

s = 0.05, n = 64:  64 − 0.05 × 63 = 64 − 3.15 = 60.85x more work in the same time</pre>
<p>Compare: Amdahl gives 15.4x for the same s and n. The difference is that the serial part stays a fixed amount of <em>time</em> while the parallel part grows with the data. Examples:</p>
<ul><li>A nightly ETL that does 1 TB on 8 workers in 2 h can do ~8 TB on 64 workers in about the same 2 h, as long as the fixed steps (planning, the final commit) don't grow.</li>
<li>Per-tenant or per-shard work (each tenant's report, each partition's compaction) scales like Gustafson: more tenants, more workers, same wall clock.</li>
<li>The latency of <em>one</em> request is Amdahl: you can't split a single DB round trip across Pods.</li></ul>
<p>So pick the right law before you promise anything. "Will 4x the nodes make the job 4x faster?" is Amdahl and the answer is usually no. "Can 4x the nodes handle 4x the customers?" is Gustafson and the answer is often close to yes, until coordination kicks in. That's the next law.</p>`,
        he: `<p>Amdahl שואל: <em>אותה עבודה, יותר workers, כמה יותר מהר?</em> Gustafson שואל את השאלה שרוב התשתיות באמת מתמודדות איתה: <em>אותו זמן, יותר workers, כמה יותר עבודה?</em></p>
<pre>scaled speedup(n) = (1 − p) + p × n  =  n − s × (n − 1)
s = serial fraction, measured on the n-worker run

s = 0.05, n = 64:  64 − 0.05 × 63 = 64 − 3.15 = 60.85x more work in the same time</pre>
<p>תשווה: Amdahl נותן פי 15.4 לאותם s ו-n. ההבדל הוא שהחלק הסדרתי נשאר כמות קבועה של <em>זמן</em>, בזמן שהחלק המקבילי גדל עם הדאטה. דוגמאות:</p>
<ul><li>ETL לילי שמעבד 1 TB על 8 workers בשעתיים יכול לעבד בערך 8 TB על 64 workers בערך באותן שעתיים, כל עוד השלבים הקבועים (תכנון, ה-commit בסוף) לא גדלים.</li>
<li>עבודה לפי tenant או לפי shard (הדוח של כל tenant, ה-compaction של כל partition) מתנהגת לפי Gustafson: יותר tenants, יותר workers, אותו זמן שעון.</li>
<li>ה-latency של בקשה <em>אחת</em> הוא Amdahl: אי אפשר לפצל round trip בודד ל-DB בין Pod-ים.</li></ul>
<p>אז תבחר את החוק הנכון לפני שאתה מבטיח משהו. "פי 4 nodes יעשו את ה-job מהר פי 4?" זו שאלה של Amdahl, והתשובה בדרך כלל לא. "פי 4 nodes יחזיקו פי 4 לקוחות?" זו שאלה של Gustafson, והתשובה הרבה פעמים קרובה לכן, עד שהתיאום בין ה-nodes נכנס לתמונה. זה החוק הבא.</p>`
      }
    },
    {
      h: { en: "USL: contention (α) and coherency (β)", he: "USL: תחרות (α) וקוהרנטיות (β)" },
      body: {
        en: `<p>Neil Gunther's <strong>Universal Scalability Law</strong> adds the cost of nodes talking to each other:</p>
<pre>C(N) = N / (1 + α(N − 1) + β·N(N − 1))      relative capacity with N nodes
X(N) = λ · C(N)                              λ = throughput of one node

α = contention: waiting in line for something shared
β = coherency:  nodes exchanging data to stay consistent
peak at N* = sqrt((1 − α) / β)</pre>
<ul><li>α = 0 and β = 0: linear scaling, the dream.</li>
<li>β = 0: exactly Amdahl, with α as the serial fraction. Throughput flattens toward λ/α but never drops.</li>
<li>β &gt; 0: throughput <strong>rises, peaks at N*, then falls</strong>.</li></ul>
<p>Why it falls: the β term grows with <code>N(N − 1)</code>, the number of node pairs. 10 nodes have 90 ordered pairs; 100 nodes have 9,900. Capacity grows like N, coordination like N², so past N* each added node costs the others more than it contributes.</p>
<table><tr><th></th><th>α, contention (queueing)</th><th>β, coherency (crosstalk)</th></tr>
<tr><td>Data</td><td>Single DB primary, hot row, one Kafka partition</td><td>Cross-shard transactions, distributed locks with many contenders</td></tr>
<tr><td>Caches</td><td>One shared Redis key everyone increments</td><td>Invalidation broadcast to every node on every write</td></tr>
<tr><td>Cluster</td><td>A leader or coordinator doing all assignments</td><td>All-to-all heartbeats or gossip, large consensus groups</td></tr>
<tr><td>App</td><td>Global mutex, connection pool to one DB</td><td>Sessions replicated to all instances</td></tr></table>
<p>Example: α = 0.04, β = 0.0001 gives <code>N* = sqrt(0.96 / 0.0001) = sqrt(9,600) ≈ 98</code> nodes. Halve β and N* grows by √2 to ~139. Shrinking β moves the peak; shrinking α raises the whole curve.</p>`,
        he: `<p>ה-<strong>Universal Scalability Law</strong> של Neil Gunther מוסיף את המחיר של nodes שמדברים אחד עם השני:</p>
<pre>C(N) = N / (1 + α(N − 1) + β·N(N − 1))      relative capacity with N nodes
X(N) = λ · C(N)                              λ = throughput of one node

α = contention: waiting in line for something shared
β = coherency:  nodes exchanging data to stay consistent
peak at N* = sqrt((1 − α) / β)</pre>
<ul><li>כש-α = 0 וגם β = 0: סקיילינג לינארי, החלום.</li>
<li>כש-β = 0: זה בדיוק Amdahl, ו-α הוא החלק הסדרתי. ה-throughput משתטח לכיוון λ/α אבל אף פעם לא יורד.</li>
<li>כש-β &gt; 0: ה-throughput <strong>עולה, מגיע לשיא ב-N*, ואז יורד</strong>.</li></ul>
<p>למה הוא יורד: האיבר של β גדל עם <code>N(N − 1)</code>, מספר הזוגות של nodes. ל-10 nodes יש 90 זוגות מסודרים; ל-100 nodes יש 9,900. הקיבולת גדלה כמו N, והתיאום כמו N², אז אחרי N* כל node נוסף עולה לאחרים יותר ממה שהוא תורם.</p>
<table><tr><th></th><th>α, תחרות (עמידה בתור)</th><th>β, קוהרנטיות (פטפוט בין nodes)</th></tr>
<tr><td>דאטה</td><td>DB primary יחיד, שורה חמה, partition אחד ב-Kafka</td><td>טרנזקציות בין shards, locks מבוזרים עם הרבה מתחרים</td></tr>
<tr><td>Caches</td><td>key אחד ב-Redis שכולם מגדילים</td><td>invalidation שנשלח לכל node בכל כתיבה</td></tr>
<tr><td>Cluster</td><td>leader או coordinator שעושה את כל ההקצאות</td><td>heartbeats או gossip של כולם עם כולם, קבוצות consensus גדולות</td></tr>
<tr><td>אפליקציה</td><td>mutex גלובלי, connection pool ל-DB אחד</td><td>sessions שמשוכפלים לכל ה-instances</td></tr></table>
<p>דוגמה: α = 0.04 ו-β = 0.0001 נותנים <code>N* = sqrt(0.96 / 0.0001) = sqrt(9,600) ≈ 98</code> nodes. אם מחצים את β, ה-N* גדל פי √2 לבערך 139. הקטנת β מזיזה את השיא; הקטנת α מרימה את כל העקומה.</p>`
      }
    },
    {
      h: { en: "Worked example: fit α and β from five load tests", he: "דוגמה מחושבת: להתאים α ו-β מחמש בדיקות עומס" },
      body: {
        en: `<p>You load-test an API at 1, 2, 4, 8 and 16 Pods, each run at saturation for 10 minutes (see <a href="#/lesson/load-testing-deep">load testing</a>), and record the max sustained throughput:</p>
<table><tr><th>Pods</th><th>1</th><th>2</th><th>4</th><th>8</th><th>16</th></tr>
<tr><td>req/s</td><td>500</td><td>950</td><td>1,690</td><td>2,750</td><td>3,580</td></tr>
<tr><td>req/s per Pod</td><td>500</td><td>475</td><td>423</td><td>344</td><td>224</td></tr></table>
<p>Per-Pod throughput already halved by 16 Pods. Fit the USL:</p>
<pre>import numpy as np
from scipy.optimize import curve_fit

N = np.array([1, 2, 4, 8, 16])
X = np.array([500, 950, 1690, 2750, 3580])

def usl(n, a, b, lam):
    return lam * n / (1 + a * (n - 1) + b * n * (n - 1))

(a, b, lam), _ = curve_fit(usl, N, X, p0=[0.01, 0.0001, X[0]], bounds=(0, np.inf))
n_star = np.sqrt((1 - a) / b)
print(f"alpha={a:.3f} beta={b:.4f} lambda={lam:.0f}")
print(f"peak at N*={n_star:.1f} -&gt; {usl(n_star, a, b, lam):.0f} req/s")

# alpha=0.046 beta=0.0022 lambda=495
# peak at N*=20.8 -&gt; 3666 req/s</pre>
<p>Check by hand: <code>sqrt((1 − 0.046) / 0.0022) = sqrt(433.6) ≈ 20.8</code>. Now predict:</p>
<pre>Pods     1    2     4     8     16    21    32    64
linear  500  1000  2000  4000  8000 10500 16000 32000
USL     500   950  1690  2750  3580  3670  3450  2490   (measured up to 16, fitted after)</pre>
<p>Reading it: going from 16 to 21 Pods (+31% cost) buys +2.4%. 32 Pods serve ~4% <em>less</em> than 16, and 64 serve ~30% less. So the HPA <code>maxReplicas</code> for this service is around 16-18 until someone reduces α or β. No scipy? Fix <code>λ = X(1)</code> and it becomes a quadratic: with <code>x = N − 1</code> and <code>y = N / C(N) − 1</code>, <code>y = βx² + (α + β)x</code>, which <code>numpy.polyfit</code> can fit.</p>
<blockquote>⚠️ Production tip: fit on <em>saturated</em> runs only. If the load generator didn't push hard enough, you measured the offered load, not the capacity, and α and β are noise. Don't trust predictions beyond ~2x the largest N you measured, and refit after big code or schema changes: the parameters belong to this version of the system.</blockquote>`,
        he: `<p>אתה מריץ בדיקת עומס על API עם 1, 2, 4, 8 ו-16 Pod-ים, כל הרצה ברוויה במשך 10 דקות (ראה <a href="#/lesson/load-testing-deep">בדיקות עומס</a>), ורושם את ה-throughput המקסימלי שהחזיק:</p>
<table><tr><th>Pods</th><th>1</th><th>2</th><th>4</th><th>8</th><th>16</th></tr>
<tr><td>req/s</td><td>500</td><td>950</td><td>1,690</td><td>2,750</td><td>3,580</td></tr>
<tr><td>req/s לכל Pod</td><td>500</td><td>475</td><td>423</td><td>344</td><td>224</td></tr></table>
<p>ה-throughput לכל Pod כבר ירד בחצי עד 16 Pod-ים. מתאימים USL:</p>
<pre>import numpy as np
from scipy.optimize import curve_fit

N = np.array([1, 2, 4, 8, 16])
X = np.array([500, 950, 1690, 2750, 3580])

def usl(n, a, b, lam):
    return lam * n / (1 + a * (n - 1) + b * n * (n - 1))

(a, b, lam), _ = curve_fit(usl, N, X, p0=[0.01, 0.0001, X[0]], bounds=(0, np.inf))
n_star = np.sqrt((1 - a) / b)
print(f"alpha={a:.3f} beta={b:.4f} lambda={lam:.0f}")
print(f"peak at N*={n_star:.1f} -&gt; {usl(n_star, a, b, lam):.0f} req/s")

# alpha=0.046 beta=0.0022 lambda=495
# peak at N*=20.8 -&gt; 3666 req/s</pre>
<p>בדיקה ביד: <code>sqrt((1 − 0.046) / 0.0022) = sqrt(433.6) ≈ 20.8</code>. עכשיו חוזים:</p>
<pre>Pods     1    2     4     8     16    21    32    64
linear  500  1000  2000  4000  8000 10500 16000 32000
USL     500   950  1690  2750  3580  3670  3450  2490   (measured up to 16, fitted after)</pre>
<p>איך לקרוא את זה: מעבר מ-16 ל-21 Pod-ים (31% יותר עלות) קונה 2.4% יותר. 32 Pod-ים משרתים בערך 4% <em>פחות</em> מ-16, ו-64 משרתים בערך 30% פחות. אז ה-<code>maxReplicas</code> של ה-HPA לשירות הזה הוא בערך 16-18, עד שמישהו יקטין את α או את β. אין scipy? מקבעים <code>λ = X(1)</code> וזה הופך למשוואה ריבועית: עם <code>x = N − 1</code> ו-<code>y = N / C(N) − 1</code> מקבלים <code>y = βx² + (α + β)x</code>, ו-<code>numpy.polyfit</code> יודע להתאים את זה.</p>
<blockquote>⚠️ טיפ לפרודקשן: מתאימים רק על הרצות <em>ברוויה</em>. אם מחולל העומס לא לחץ מספיק, מדדת את העומס שנשלח ולא את הקיבולת, ו-α ו-β הם רעש. אל תסמוך על תחזיות מעבר לבערך פי 2 מה-N הכי גדול שמדדת, ותתאים מחדש אחרי שינויי קוד או schema גדולים: הפרמטרים שייכים לגרסה הזו של המערכת.</blockquote>`
      }
    },
    {
      h: { en: "What it means for HPA, connection pools and sharding", he: "מה זה אומר על HPA, connection pools ו-sharding" },
      body: {
        en: `<p><strong>The HPA doesn't know about α.</strong> It sees high CPU or latency and adds Pods (<a href="#/lesson/k8s-autoscaling">autoscaling</a>). If the bottleneck is shared, every new Pod adds contenders: latency goes up, the HPA adds more, and you've built a feedback loop. Set <code>maxReplicas</code> from your fitted N*, and alert when the HPA sits at max: that's a capacity problem, not an autoscaling one.</p>
<p><strong>The connection pool is often the serial part.</strong> Little's Law (<a href="#/lesson/perf-throughput-capacity-latency">throughput, capacity, latency</a>) gives the ceiling directly:</p>
<pre>max throughput = connections / time each request holds one
50 DB connections (PgBouncer pool), 10 ms per query:  50 / 0.010 s = 5,000 req/s

40 Pods × 10 app connections = 400 clients asking for 50 server connections
-&gt; beyond 5,000 req/s, more Pods only make the queue at the pooler longer</pre>
<p>Watch <code>cl_waiting</code> in PgBouncer's <code>SHOW POOLS</code> and the pool wait time in your app's metrics. If they climb with replicas, you're on the flat part of the curve.</p>
<p><strong>Reduce α: split the shared thing.</strong> Shard the data so each shard has its own primary (<a href="#/lesson/db-sharding">sharding</a>), partition locks and counters (per-Pod counters summed later, not one hot row), add Kafka partitions, batch writes. Four independent shards each peaking at ~3,670 req/s give ~4 × 3,666 ≈ 14,700 req/s, <em>if</em> requests don't cross shards.</p>
<p><strong>Reduce β: stop the crosstalk.</strong> Local caches with a TTL instead of invalidation broadcasts, small consensus groups (3-5 voters, not one per node), cells instead of one big mesh, idempotent async replication instead of synchronous cross-node calls. Cross-shard queries and transactions are pure β: they bring the N² term right back.</p>`,
        he: `<p><strong>ה-HPA לא יודע על α.</strong> הוא רואה CPU או latency גבוהים ומוסיף Pod-ים (<a href="#/lesson/k8s-autoscaling">autoscaling</a>). אם צוואר הבקבוק משותף, כל Pod חדש מוסיף מתחרים: ה-latency עולה, ה-HPA מוסיף עוד, ובנית לולאת משוב. תקבע את <code>maxReplicas</code> לפי ה-N* שהתאמת, ותגדיר התראה כשה-HPA יושב על המקסימום: זו בעיית קיבולת, לא בעיית autoscaling.</p>
<p><strong>ה-connection pool הוא הרבה פעמים החלק הסדרתי.</strong> Little's Law (<a href="#/lesson/perf-throughput-capacity-latency">throughput, קיבולת ו-latency</a>) נותן את התקרה ישירות:</p>
<pre>max throughput = connections / time each request holds one
50 DB connections (PgBouncer pool), 10 ms per query:  50 / 0.010 s = 5,000 req/s

40 Pods × 10 app connections = 400 clients asking for 50 server connections
-&gt; beyond 5,000 req/s, more Pods only make the queue at the pooler longer</pre>
<p>תעקוב אחרי <code>cl_waiting</code> ב-<code>SHOW POOLS</code> של PgBouncer ואחרי זמן ההמתנה ל-pool במטריקות של האפליקציה. אם הם עולים יחד עם מספר ה-replicas, אתה על החלק השטוח של העקומה.</p>
<p><strong>להקטין את α: לפצל את הדבר המשותף.</strong> לעשות sharding לדאטה כך שלכל shard יש primary משלו (<a href="#/lesson/db-sharding">sharding</a>), לחלק locks ומונים (מונה לכל Pod שמסוכם אחר כך, לא שורה חמה אחת), להוסיף partitions ב-Kafka, לאחד כתיבות ל-batch. ארבעה shards עצמאיים שכל אחד מגיע לשיא של בערך 3,670 req/s נותנים בערך 4 × 3,666 ≈ 14,700 req/s, <em>בתנאי</em> שבקשות לא חוצות shards.</p>
<p><strong>להקטין את β: להפסיק את הפטפוט.</strong> caches מקומיים עם TTL במקום שידור של invalidation, קבוצות consensus קטנות (3-5 מצביעים, לא אחד לכל node), תאים (cells) במקום mesh אחד גדול, ו-replication אסינכרוני ו-idempotent במקום קריאות סינכרוניות בין nodes. שאילתות וטרנזקציות בין shards הן β טהור: הן מחזירות את האיבר של N² מיד.</p>`
      }
    }
  ],
  diagram: `  throughput vs nodes (fitted example: alpha=0.046, beta=0.0022, lambda=495)

  req/s
  4000 |
  3500 |                    *   *   *   *  *
  3000 |                *                       *  *
  2500 |            *                                 *  *   (still falling at 64)
  2000 |
  1500 |        *
  1000 |    *
   500 |*
       +----+----+----+----+----+----+----+----+---> N
       1    2    4    8   16   21   32   48   64
                           ^peak N* = sqrt((1-alpha)/beta) ~ 21

  linear: never bends | Amdahl (beta=0): flattens | USL (beta>0): peaks, then falls`,
  handsOn: [
    { cmd: "python3 -c \"p=0.95; print([round(1/((1-p)+p/n),1) for n in (8,16,64,1024)])\"", what: { en: "Amdahl for a 95%-parallel job: [5.9, 9.1, 15.4, 19.6]. Even 1,024 workers stay under 20x.", he: "Amdahl ל-job שהוא 95% מקבילי: [5.9, 9.1, 15.4, 19.6]. גם 1,024 workers נשארים מתחת לפי 20." } },
    { cmd: "for n in 1 2 4 8 16; do kubectl scale deploy/api --replicas=$n && kubectl rollout status deploy/api && k6 run --summary-export=usl-$n.json load.js; done", what: { en: "Collect the USL data points: same saturating load test at 1, 2, 4, 8 and 16 Pods.", he: "לאסוף את נקודות המדידה ל-USL: אותה בדיקת עומס ברוויה עם 1, 2, 4, 8 ו-16 Pod-ים." } },
    { cmd: "python3 -c \"import math; a,b=0.046,0.0022; print(math.sqrt((1-a)/b))\"", what: { en: "Compute the peak <code>N* = sqrt((1 − α)/β)</code> for your fitted parameters (here ≈ 20.8).", he: "לחשב את השיא <code>N* = sqrt((1 − α)/β)</code> לפרמטרים שהתאמת (כאן בערך 20.8)." } },
    { cmd: "psql -h pgbouncer -p 6432 -U admin pgbouncer -c 'SHOW POOLS;'", what: { en: "cl_waiting > 0 under load means clients queue for server connections: the pool is your α.", he: "אם cl_waiting גדול מ-0 תחת עומס, ה-clients עומדים בתור ל-connections לשרת: ה-pool הוא ה-α שלך." } },
    { cmd: "kubectl get hpa api -w", what: { en: "Watch replicas climb during a load test while throughput stays flat: you're past the useful part of the curve.", he: "לראות את מספר ה-replicas עולה בזמן בדיקת עומס בזמן שה-throughput נשאר שטוח: עברת את החלק השימושי של העקומה." } }
  ],
  mnemonic: {
    en: "Amdahl: one oven. Gustafson: a bigger wedding. USL: too many cooks talking. α waits in line, β chats, and <code>N* = sqrt((1 − α)/β)</code> is where you stop hiring.",
    he: "Amdahl: תנור אחד. Gustafson: חתונה יותר גדולה. USL: יותר מדי טבחים שמדברים. α עומד בתור, β מפטפט, ו-<code>N* = sqrt((1 − α)/β)</code> זה המקום שבו מפסיקים לגייס."
  },
  pitfalls: [
    { en: "Extrapolating linearly from 1 to 2 Pods ('2 Pods did 950 req/s, so 40 will do 19,000'). Measure at 4-5 sizes and fit a curve before you size anything.", he: "להסיק לינארית מ-1 ל-2 Pod-ים (\"שני Pod-ים עשו 950 req/s, אז 40 יעשו 19,000\"). מודדים ב-4-5 גדלים ומתאימים עקומה לפני שמתכננים משהו." },
    { en: "Fitting USL on runs that weren't saturated. You measured the load generator, not the system, and the fitted α and β mean nothing.", he: "להתאים USL על הרצות שלא היו ברוויה. מדדת את מחולל העומס, לא את המערכת, וה-α וה-β שיצאו לא אומרים כלום." },
    { en: "An unbounded maxReplicas in front of a shared DB: each new Pod opens more connections, contention grows, latency rises, the HPA adds more Pods. A slowdown becomes an outage.", he: "maxReplicas בלי גבול מול DB משותף: כל Pod חדש פותח עוד connections, התחרות גדלה, ה-latency עולה, וה-HPA מוסיף עוד Pod-ים. האטה הופכת להשבתה." },
    { en: "Treating α and β as constants of nature. A new index, a cache, a schema change or 10x more data changes them. Refit after big changes.", he: "להתייחס ל-α ו-β כאל קבועי טבע. index חדש, cache, שינוי schema או פי 10 דאטה משנים אותם. מתאימים מחדש אחרי שינויים גדולים." }
  ],
  interview: [
    {
      q: { en: "A batch job is 95% parallel and runs on 16 cores. Your manager wants to move it to 64 cores. What do you expect?", he: "job של batch הוא 95% מקבילי ורץ על 16 ליבות. המנהל רוצה להעביר אותו ל-64 ליבות. מה אתה מצפה שיקרה?" },
      a: { en: "Amdahl: <code>1/(0.05 + 0.95/16)</code> ≈ 9.1x today, <code>1/(0.05 + 0.95/64)</code> ≈ 15.4x on 64 cores. 4x the cores for ~70% more speed, and the ceiling is 20x. I'd first look at the serial 5% (single-threaded setup, a final merge, a lock); raising p to 0.99 gives 13.9x on the existing 16 cores. If the real goal is processing more data in the same time, that's Gustafson and 64 cores make more sense.", he: "לפי Amdahl: היום <code>1/(0.05 + 0.95/16)</code> ≈ פי 9.1, ועל 64 ליבות <code>1/(0.05 + 0.95/64)</code> ≈ פי 15.4. פי 4 ליבות בשביל בערך 70% יותר מהירות, והתקרה היא פי 20. קודם הייתי בודק את ה-5% הסדרתיים (הכנה ב-thread אחד, merge בסוף, lock); אם מעלים את p ל-0.99, מקבלים פי 13.9 על אותן 16 ליבות. אם המטרה האמיתית היא לעבד יותר דאטה באותו זמן, זו שאלה של Gustafson, ואז 64 ליבות הגיוניות יותר." }
    },
    {
      q: { en: "Throughput went down when you scaled a cluster from 20 to 40 nodes. How is that possible, and what do you do?", he: "ה-throughput ירד כשהגדלת cluster מ-20 ל-40 nodes. איך זה ייתכן, ומה עושים?" },
      a: { en: "That's the coherency term in USL: work that grows with node pairs (cache invalidation broadcasts, all-to-all heartbeats or gossip, distributed locks, cross-shard transactions, large consensus groups). Past <code>N* = sqrt((1−α)/β)</code> each node costs more than it adds. Confirm by measuring at several sizes and fitting α and β, and by looking at cross-node traffic and lock waits as N grows. Short term, go back to the peak size; long term, reduce β (local caches with TTL, partition the data so nodes don't need to talk, cells, smaller quorums).", he: "זה איבר הקוהרנטיות ב-USL: עבודה שגדלה עם מספר הזוגות של nodes (שידורי invalidation ל-cache, heartbeats או gossip של כולם עם כולם, locks מבוזרים, טרנזקציות בין shards, קבוצות consensus גדולות). אחרי <code>N* = sqrt((1−α)/β)</code> כל node עולה יותר ממה שהוא מוסיף. מאמתים במדידה בכמה גדלים והתאמה של α ו-β, ובבדיקה של תעבורה בין nodes וזמני המתנה ל-locks ככל ש-N גדל. בטווח הקצר חוזרים לגודל של השיא; בטווח הארוך מקטינים את β (caches מקומיים עם TTL, חלוקת הדאטה כך שה-nodes לא צריכים לדבר, cells, quorums קטנים יותר)." }
    },
    {
      q: { en: "Explain the difference between Amdahl's and Gustafson's laws with an infrastructure example.", he: "תסביר את ההבדל בין החוק של Amdahl לחוק של Gustafson עם דוגמה מתשתיות." },
      a: { en: "Amdahl fixes the work and asks how much faster more workers make it: speeding up one CI pipeline by adding shards stalls because setup is serial. Gustafson fixes the time and asks how much more work more workers can do: a per-tenant nightly report job with 4x the workers handles 4x the tenants in the same window, because the serial part stays a fixed slice of time. Same serial fraction, very different answers, so you pick the law that matches the question.", he: "Amdahl מקבע את העבודה ושואל כמה יותר מהר יותר workers יעשו אותה: האצה של pipeline אחד ב-CI באמצעות עוד shards נתקעת כי שלב ההכנה סדרתי. Gustafson מקבע את הזמן ושואל כמה יותר עבודה יותר workers יכולים לעשות: job לילי של דוחות לפי tenant, עם פי 4 workers, מטפל בפי 4 tenants באותו חלון, כי החלק הסדרתי נשאר פרוסת זמן קבועה. אותו חלק סדרתי, תשובות שונות מאוד, אז בוחרים את החוק שמתאים לשאלה." }
    }
  ],
  quiz: [
    {
      q: { en: "A job is 90% parallel. What is the maximum speedup with unlimited workers?", he: "job הוא 90% מקבילי. מה ה-speedup המקסימלי עם מספר workers בלתי מוגבל?" },
      options: [
        { en: "9x", he: "פי 9" },
        { en: "10x", he: "פי 10" },
        { en: "90x", he: "פי 90" },
        { en: "Unlimited", he: "בלתי מוגבל" }
      ],
      answer: 1,
      explain: { en: "Max = <code>1 / (1 − p) = 1 / 0.1</code> = 10x. The serial 10% never gets faster.", he: "המקסימום הוא <code>1 / (1 − p) = 1 / 0.1</code>, כלומר פי 10. ה-10% הסדרתיים אף פעם לא מתקצרים." }
    },
    {
      q: { en: "A USL fit gives α = 0.04 and β = 0.0001. Around how many nodes does throughput peak?", he: "התאמת USL נותנת α = 0.04 ו-β = 0.0001. בערך בכמה nodes ה-throughput מגיע לשיא?" },
      options: [
        { en: "~10", he: "~10" },
        { en: "~31", he: "~31" },
        { en: "~98", he: "~98" },
        { en: "~9,600", he: "~9,600" }
      ],
      answer: 2,
      explain: { en: "<code>N* = sqrt((1 − 0.04) / 0.0001) = sqrt(9,600) ≈ 98</code>. 9,600 is the value before the square root.", he: "החשבון: <code>N* = sqrt((1 − 0.04) / 0.0001) = sqrt(9,600) ≈ 98</code>. המספר 9,600 הוא הערך לפני השורש." }
    },
    {
      q: { en: "Which of these is a coherency (β) cost rather than contention (α)?", he: "איזה מאלה הוא עלות קוהרנטיות (β) ולא תחרות (α)?" },
      options: [
        { en: "All writes go to a single DB primary", he: "כל הכתיבות הולכות ל-DB primary יחיד" },
        { en: "Every write broadcasts a cache invalidation to all nodes", he: "כל כתיבה משדרת invalidation ל-cache לכל ה-nodes" },
        { en: "Threads wait for one global mutex", he: "threads מחכים ל-mutex גלובלי אחד" },
        { en: "Requests queue for a fixed-size connection pool", he: "בקשות עומדות בתור ל-connection pool בגודל קבוע" }
      ],
      answer: 1,
      explain: { en: "Broadcasting to every node grows with the number of node pairs: that's β. The other three are queues in front of one shared resource: α.", he: "שידור לכל node גדל עם מספר הזוגות של nodes, וזה β. שלושת האחרים הם תורים מול משאב משותף אחד, וזה α." }
    },
    {
      q: { en: "A PgBouncer pool has 40 server connections and each query holds one for 8 ms. What's the max throughput, however many Pods you add?", he: "ל-pool של PgBouncer יש 40 connections לשרת, וכל query מחזיק אחד ל-8 ms. מה ה-throughput המקסימלי, לא משנה כמה Pod-ים תוסיף?" },
      options: [
        { en: "320 req/s", he: "320 req/s" },
        { en: "500 req/s", he: "500 req/s" },
        { en: "5,000 req/s", he: "5,000 req/s" },
        { en: "40,000 req/s", he: "40,000 req/s" }
      ],
      answer: 2,
      explain: { en: "Little's Law: throughput = concurrency / time = 40 / 0.008 s = 5,000 req/s. Past that, more Pods just wait longer in the pooler's queue.", he: "לפי Little's Law: throughput = concurrency / time = 40 / 0.008 s = 5,000 req/s. מעבר לזה, עוד Pod-ים רק מחכים יותר זמן בתור של ה-pooler." }
    }
  ],
  playground: "mathcalc",
  related: ["perf-throughput-capacity-latency", "staff-queueing-tail-latency", "arch-scaling", "pr-scaling-kinds", "k8s-autoscaling", "db-sharding", "load-testing-deep", "math-napkin-estimation"]
});

/* ============================== STORAGE & BANDWIDTH MATH ============================== */
INFRA.lessons.push({
  id: "math-storage-bandwidth",
  track: "math",
  order: 9,
  icon: "🚚",
  level: 2,
  minutes: 11,
  title: { en: "Storage and bandwidth math: how long will this copy take?", he: "חשבון של storage ורוחב פס: כמה זמן תיקח ההעתקה הזו?" },
  tldr: {
    en: "A copy runs at the speed of its slowest hop: the network (bits ÷ 8), the disk (IOPS × block size, capped by the cloud volume), one TCP stream (window ÷ RTT), or per-file overhead. Do the division before you promise a window, size storage as ingest ÷ compression × replication × retention ÷ fill target, and when the answer is weeks, ship disks.",
    he: "העתקה רצה במהירות של החוליה הכי איטית: הרשת (ביטים חלקי 8), הדיסק (IOPS כפול block size, עם התקרה של ה-volume בענן), stream יחיד של TCP (ה-window חלקי ה-RTT), או ה-overhead של כל קובץ. עושים את החילוק לפני שמבטיחים חלון זמן, מתכננים storage לפי ingest חלקי דחיסה כפול replication כפול retention חלקי יעד מילוי, וכשהתשובה יוצאת בשבועות, שולחים דיסקים."
  },
  analogy: {
    en: "Moving apartments. The truck is the network bandwidth; the elevator is the disk; the drive between the two buildings is the RTT; and the mover won't load the next batch until you phone to say the last one arrived, which is the TCP window. A bigger truck doesn't help if the elevator takes four boxes per trip, a fast elevator doesn't help if every box needs its own phone call, and 10,000 shoeboxes take far longer than 50 big boxes holding the same stuff.",
    he: "מעבר דירה. המשאית היא רוחב הפס של הרשת; המעלית היא הדיסק; הנסיעה בין שני הבניינים היא ה-RTT; והמוביל לא מעמיס את המשלוח הבא עד שאתה מתקשר להגיד שהקודם הגיע, וזה ה-TCP window. משאית גדולה יותר לא עוזרת אם המעלית לוקחת ארבעה ארגזים בכל נסיעה, מעלית מהירה לא עוזרת אם כל ארגז צריך שיחת טלפון משלו, ו-10,000 קופסאות נעליים לוקחות הרבה יותר זמן מ-50 ארגזים גדולים עם אותו תוכן."
  },
  sections: [
    {
      h: { en: "The slowest hop wins", he: "החוליה הכי איטית מנצחת" },
      body: {
        en: `<p>The basics (bits vs bytes, 1 Gbps ≈ 125 MB/s raw and ~110 MB/s real, 1 TB over 1 Gbps ≈ 2.2 h) are in <a href="#/lesson/bits-bytes-units">bits, bytes and units</a>. The step people skip is that the network is only one hop:</p>
<pre>time = bytes / min(network, source read, target write,
                   CPU for compression/encryption, one TCP stream, per-file overhead)</pre>
<p><strong>Example 1: the disk is the bottleneck.</strong> Copy 2 TB between two VMs on a 10 Gbps network. The target volume is AWS gp3 at its baseline 125 MiB/s.</p>
<pre>network: 10 Gbps ≈ 1.25 GB/s     2×10^12 B / 1.25×10^9 B/s = 1,600 s ≈ 27 min
target:  125 MiB/s = 131 MB/s    2×10^12 B / 1.31×10^8 B/s ≈ 15,260 s ≈ 4.2 h
-&gt; the copy takes ~4.2 h; the network is idle ~90% of the time (9.5x faster than the disk)</pre>
<p><strong>Example 2: files, not bytes.</strong> 10M objects of 20 KB = 200 GB. At 1 Gbps the bytes alone take 200×10^9 / 125×10^6 = 1,600 s ≈ 27 min. But if each object costs ~20 ms of request overhead (open, PUT, TLS round trips) and you copy one at a time:</p>
<pre>10^7 files × 0.02 s = 200,000 s ≈ 55.6 h     (one at a time)
200,000 s / 64 parallel workers = 3,125 s ≈ 52 min</pre>
<p>Small files are an IOPS and round-trip problem. Pack them (<code>tar</code>, bigger objects), or parallelize: <code>aws s3 sync</code> with higher <code>max_concurrent_requests</code>, <code>rclone --transfers 64</code>, several <code>rsync</code>s split by directory.</p>
<blockquote>⚠️ Production tip: before quoting a migration time, find the slowest hop by testing each one alone: <code>iperf3</code> for the network, <code>fio</code> for each disk, and a 10 GB sample copy with the real tool. The sample's MB/s times the total is your estimate; the spec sheets are not.</blockquote>`,
        he: `<p>הבסיס (ביטים מול bytes, 1 Gbps ≈ 125 MB/s תיאורטי ובערך 110 MB/s בפועל, 1 TB על 1 Gbps ≈ 2.2 h) נמצא בשיעור <a href="#/lesson/bits-bytes-units">ביטים, bytes ויחידות</a>. הצעד שאנשים מדלגים עליו הוא שהרשת היא רק חוליה אחת:</p>
<pre>time = bytes / min(network, source read, target write,
                   CPU for compression/encryption, one TCP stream, per-file overhead)</pre>
<p><strong>דוגמה 1: הדיסק הוא צוואר הבקבוק.</strong> מעתיקים 2 TB בין שתי VMs על רשת של 10 Gbps. ה-volume ביעד הוא gp3 של AWS עם ה-baseline של 125 MiB/s.</p>
<pre>network: 10 Gbps ≈ 1.25 GB/s     2×10^12 B / 1.25×10^9 B/s = 1,600 s ≈ 27 min
target:  125 MiB/s = 131 MB/s    2×10^12 B / 1.31×10^8 B/s ≈ 15,260 s ≈ 4.2 h
-&gt; the copy takes ~4.2 h; the network is idle ~90% of the time (9.5x faster than the disk)</pre>
<p><strong>דוגמה 2: קבצים, לא bytes.</strong> 10M אובייקטים של 20 KB הם 200 GB. ב-1 Gbps ה-bytes לבדם לוקחים 200×10^9 / 125×10^6 = 1,600 s, כלומר בערך 27 דקות. אבל אם כל אובייקט עולה בערך 20 ms של overhead (פתיחה, PUT, round trips של TLS) ומעתיקים אחד-אחד:</p>
<pre>10^7 files × 0.02 s = 200,000 s ≈ 55.6 h     (one at a time)
200,000 s / 64 parallel workers = 3,125 s ≈ 52 min</pre>
<p>קבצים קטנים הם בעיה של IOPS ושל round trips. אורזים אותם (<code>tar</code>, אובייקטים גדולים יותר), או מריצים במקביל: <code>aws s3 sync</code> עם <code>max_concurrent_requests</code> גבוה יותר, <code>rclone --transfers 64</code>, או כמה פקודות <code>rsync</code> מחולקות לפי תיקיות.</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני שאתה נותן זמן להעברה, תמצא את החוליה האיטית בבדיקה של כל אחת לבד: <code>iperf3</code> לרשת, <code>fio</code> לכל דיסק, והעתקה של דגימה של 10 GB עם הכלי האמיתי. ה-MB/s של הדגימה כפול הגודל הכולל זו ההערכה שלך; דפי המפרט הם לא.</blockquote>`
      }
    },
    {
      h: { en: "Disks: throughput = IOPS × block size, under the volume's caps", he: "דיסקים: throughput = IOPS כפול block size, מתחת לתקרות של ה-volume" },
      body: {
        en: `<p><a href="#/lesson/storage-io">Storage and IO</a> gives the formula. Here's how to use it against a cloud volume's limits:</p>
<pre>16,000 IOPS × 16 KiB = 256,000 KiB/s = 250 MiB/s

AWS gp3 (as of Dec 2026): baseline 3,000 IOPS and 125 MiB/s, included in the price.
Provisionable up to 80,000 IOPS (500 IOPS per GiB) and 2,000 MiB/s
(0.25 MiB/s per provisioned IOPS). The instance has its own EBS bandwidth cap too.</pre>
<p>Which cap do you hit first? Divide the throughput cap by the IOPS cap:</p>
<pre>125 MiB/s / 3,000 IOPS = 42.7 KiB    -&gt; the crossover I/O size at baseline

Postgres random 8 KiB reads:  3,000 × 8 KiB = 24,000 KiB/s ≈ 23.4 MiB/s
                              -&gt; IOPS cap hit; throughput cap far away
Backup, 256 KiB sequential:   125 MiB/s / 256 KiB = 500 IOPS
                              -&gt; throughput cap hit at only 500 IOPS</pre>
<p>Below ~43 KiB per I/O you're IOPS-bound, above it throughput-bound. For SSD volumes EBS counts an I/O of up to 256 KiB as one operation, splits bigger ones, and may merge small sequential ones. So "the disk is slow" usually means "the disk is at one of its caps": compare <code>iostat -x</code> (<code>r/s + w/s</code>, <code>rkB/s + wkB/s</code>) with the provisioned numbers.</p>
<blockquote>💡 Real world: a nightly <code>pg_dump</code> that crawls at 125 MiB/s on a 3 TB gp3 volume isn't a Postgres problem. 3×10^12 B / 1.31×10^8 B/s ≈ 22,900 s ≈ 6.4 h. Provisioning 500 MiB/s for that volume cuts it to ~1.6 h (if the instance's EBS bandwidth allows it), for a fraction of the cost of a bigger database.</blockquote>`,
        he: `<p>השיעור <a href="#/lesson/storage-io">Storage ו-IO</a> נותן את הנוסחה. הנה איך משתמשים בה מול התקרות של volume בענן:</p>
<pre>16,000 IOPS × 16 KiB = 256,000 KiB/s = 250 MiB/s

AWS gp3 (as of Dec 2026): baseline 3,000 IOPS and 125 MiB/s, included in the price.
Provisionable up to 80,000 IOPS (500 IOPS per GiB) and 2,000 MiB/s
(0.25 MiB/s per provisioned IOPS). The instance has its own EBS bandwidth cap too.</pre>
<p>באיזו תקרה נתקלים קודם? מחלקים את תקרת ה-throughput בתקרת ה-IOPS:</p>
<pre>125 MiB/s / 3,000 IOPS = 42.7 KiB    -&gt; the crossover I/O size at baseline

Postgres random 8 KiB reads:  3,000 × 8 KiB = 24,000 KiB/s ≈ 23.4 MiB/s
                              -&gt; IOPS cap hit; throughput cap far away
Backup, 256 KiB sequential:   125 MiB/s / 256 KiB = 500 IOPS
                              -&gt; throughput cap hit at only 500 IOPS</pre>
<p>מתחת לבערך 43 KiB לכל I/O אתה מוגבל ב-IOPS, ומעל זה ב-throughput. ב-volumes של SSD, ה-EBS סופר I/O של עד 256 KiB כפעולה אחת, מפצל I/O גדול יותר, ויכול לאחד פעולות קטנות רציפות. אז "הדיסק איטי" בדרך כלל אומר "הדיסק נמצא על אחת התקרות שלו": תשווה את <code>iostat -x</code> (<code>r/s + w/s</code>, <code>rkB/s + wkB/s</code>) למספרים שהוקצו.</p>
<blockquote>💡 מהשטח: <code>pg_dump</code> לילי שזוחל ב-125 MiB/s על volume של gp3 בגודל 3 TB הוא לא בעיה של Postgres. החשבון: 3×10^12 B / 1.31×10^8 B/s ≈ 22,900 s, כלומר בערך 6.4 שעות. הקצאה של 500 MiB/s ל-volume הזה מורידה את זה לבערך 1.6 שעות (אם רוחב הפס ל-EBS של ה-instance מאפשר), בשבריר מהמחיר של DB גדול יותר.</blockquote>`
      }
    },
    {
      h: { en: "Long fat pipes: bandwidth-delay product and parallel streams", he: "צינורות ארוכים ורחבים: bandwidth-delay product ו-streams מקבילים" },
      body: {
        en: `<p>One TCP stream can have at most one window of unacknowledged data in flight, so <strong>one stream ≤ window / RTT</strong>. To fill a pipe, the window must reach the bandwidth-delay product:</p>
<pre>BDP = bandwidth × RTT
1 Gbps × 80 ms (us-east ↔ eu-west) = 10^9 bit/s × 0.08 s = 8×10^7 bits = 10 MB in flight

one stream ≤ window / RTT:
  64 KiB window (no window scaling):  65,536 B / 0.08 s ≈ 0.82 MB/s ≈ 6.6 Mbps
  4 MiB window:                     4,194,304 B / 0.08 s ≈ 52 MB/s  ≈ 420 Mbps
  same 4 MiB, 2 ms RTT in-region:   4,194,304 B / 0.002 s ≈ 2.1 GB/s (link-bound instead)
8 parallel streams × 52 MB/s ≈ 420 MB/s ≈ 3.4 Gbps</pre>
<p>That's why the same <code>scp</code> that does 1 GB/s inside a region does 50 MB/s across an ocean on the same instances. The 16-bit window field caps TCP at 64 KiB unless both sides negotiate window scaling (RFC 7323, on by default in modern OSes but still broken by some middleboxes). Linux then autotunes the window up to the max in <code>net.ipv4.tcp_rmem</code> (default 6 MiB, and only part of the buffer becomes window).</p>
<p>Fixes, in order: <strong>parallel streams</strong> (<code>iperf3 -P 8</code>, S3 multipart with more concurrency, <code>rclone --transfers</code>, several rsyncs), <strong>bigger buffers</strong> on long-haul hosts (raise the max of <code>tcp_rmem</code>/<code>tcp_wmem</code> and <code>net.core.rmem_max</code>), and avoid tools that add their own small window on top (older scp/sftp have one).</p>
<blockquote>💡 Real world: loss hurts long pipes far more than short ones. The classic Reno-style estimate is <code>rate ≈ (MSS / RTT) × 1.22 / sqrt(loss)</code>: with MSS 1,460 B, 80 ms RTT and 0.01% loss that's 18,250 B/s × 122 ≈ 2.2 MB/s ≈ 18 Mbps per stream. CUBIC does better and BBR much better under random loss, but parallel streams remain the simple, reliable fix.</blockquote>`,
        he: `<p>ל-stream אחד של TCP יכול להיות לכל היותר window אחד של דאטה שעוד לא אושר, ולכן <strong>stream אחד ≤ window / RTT</strong>. כדי למלא את הצינור, ה-window צריך להגיע ל-bandwidth-delay product:</p>
<pre>BDP = bandwidth × RTT
1 Gbps × 80 ms (us-east ↔ eu-west) = 10^9 bit/s × 0.08 s = 8×10^7 bits = 10 MB in flight

one stream ≤ window / RTT:
  64 KiB window (no window scaling):  65,536 B / 0.08 s ≈ 0.82 MB/s ≈ 6.6 Mbps
  4 MiB window:                     4,194,304 B / 0.08 s ≈ 52 MB/s  ≈ 420 Mbps
  same 4 MiB, 2 ms RTT in-region:   4,194,304 B / 0.002 s ≈ 2.1 GB/s (link-bound instead)
8 parallel streams × 52 MB/s ≈ 420 MB/s ≈ 3.4 Gbps</pre>
<p>בגלל זה אותו <code>scp</code> שעושה 1 GB/s בתוך region עושה 50 MB/s מעבר לאוקיינוס, על אותם instances. שדה ה-window של 16 ביט מגביל את TCP ל-64 KiB, אלא אם שני הצדדים מסכמים על window scaling (לפי RFC 7323; מופעל כברירת מחדל במערכות הפעלה מודרניות, אבל עדיין נשבר ב-middleboxes מסוימים). אחר כך Linux מכוונן את ה-window אוטומטית עד המקסימום שב-<code>net.ipv4.tcp_rmem</code> (ברירת מחדל 6 MiB, ורק חלק מה-buffer הופך ל-window).</p>
<p>התיקונים, לפי הסדר: <strong>streams מקבילים</strong> (<code>iperf3 -P 8</code>, multipart של S3 עם יותר concurrency, <code>rclone --transfers</code>, כמה rsync-ים), <strong>buffers גדולים יותר</strong> בשרתים שמדברים למרחקים (להעלות את המקסימום של <code>tcp_rmem</code>/<code>tcp_wmem</code> ושל <code>net.core.rmem_max</code>), ולהימנע מכלים שמוסיפים window קטן משלהם מעל TCP (ב-scp וב-sftp ישנים יש כזה).</p>
<blockquote>💡 מהשטח: איבוד פקטות פוגע בצינורות ארוכים הרבה יותר מאשר בקצרים. ההערכה הקלאסית בסגנון Reno היא <code>rate ≈ (MSS / RTT) × 1.22 / sqrt(loss)</code>: עם MSS של 1,460 B, RTT של 80 ms ו-0.01% איבוד יוצא 18,250 B/s × 122 ≈ 2.2 MB/s, כלומר בערך 18 Mbps לכל stream. CUBIC עושה יותר טוב, ו-BBR הרבה יותר טוב תחת איבוד אקראי, אבל streams מקבילים נשארים התיקון הפשוט והאמין.</blockquote>`
      }
    },
    {
      h: { en: "Sizing storage: ingest, compression, replication, retention, headroom", he: "תכנון storage: ingest, דחיסה, replication, retention ומרווח" },
      body: {
        en: `<p>One formula covers logs, metrics, Kafka, Elasticsearch and backups:</p>
<pre>disk = daily_raw / compression × replication × retention_days / max_fill</pre>
<p>Worked example: a Kafka cluster for application logs.</p>
<pre>ingest:          50,000 lines/s × 500 B       = 25 MB/s raw
per day:         25 MB/s × 86,400 s           = 2,160,000 MB ≈ 2.16 TB/day
compressed 4:1   (zstd on JSON logs)           = 540 GB/day
× replication 3                                = 1.62 TB/day on disk
× retention 7 days                             = 11.34 TB
/ 0.70 max fill  (headroom)                    ≈ 16.2 TB for the cluster
/ 6 brokers                                    ≈ 2.7 TB per broker -&gt; 3-4 TB volumes</pre>
<p>Where each factor comes from:</p>
<ul><li><strong>Compression</strong>: measure it on a real sample (<code>zstd -b3 sample.log</code>); JSON logs often compress 4-10x, already-compressed data (images, gzip) ~1x.</li>
<li><strong>Replication</strong>: Kafka RF, Elasticsearch replicas + 1, the 3 copies of a distributed store. Self-managed RAID or erasure coding multiplies again: RAID 10 needs 2x raw, an 8+3 erasure code needs 11/8 ≈ 1.375x (<a href="#/lesson/raid-levels-deep">RAID levels</a>). Managed object storage hides this in the price per GB.</li>
<li><strong>Headroom</strong>: a broker that dies hands its partitions to the others, traffic spikes, and many systems misbehave near full disks (Elasticsearch stops allocating shards at its disk watermarks, a full Kafka log dir takes the broker down). 60-75% max fill is normal.</li></ul>
<p>Do the network side with the same numbers: 25 MB/s raw is ~6.25 MB/s compressed into the brokers, plus 2 × 6.25 = 12.5 MB/s of replication traffic between them, plus 6.25 MB/s out for each consumer group. Cross-AZ replication is billed in many clouds (<a href="#/lesson/cloud-data-transfer-costs">data transfer costs</a>).</p>`,
        he: `<p>נוסחה אחת מכסה לוגים, מטריקות, Kafka, Elasticsearch וגיבויים:</p>
<pre>disk = daily_raw / compression × replication × retention_days / max_fill</pre>
<p>דוגמה מחושבת: cluster של Kafka ללוגים של אפליקציות.</p>
<pre>ingest:          50,000 lines/s × 500 B       = 25 MB/s raw
per day:         25 MB/s × 86,400 s           = 2,160,000 MB ≈ 2.16 TB/day
compressed 4:1   (zstd on JSON logs)           = 540 GB/day
× replication 3                                = 1.62 TB/day on disk
× retention 7 days                             = 11.34 TB
/ 0.70 max fill  (headroom)                    ≈ 16.2 TB for the cluster
/ 6 brokers                                    ≈ 2.7 TB per broker -&gt; 3-4 TB volumes</pre>
<p>מאיפה מגיע כל מקדם:</p>
<ul><li><strong>דחיסה</strong>: מודדים על דגימה אמיתית (<code>zstd -b3 sample.log</code>); לוגים ב-JSON נדחסים הרבה פעמים פי 4-10, ודאטה שכבר דחוס (תמונות, gzip) בערך פי 1.</li>
<li><strong>Replication</strong>: ה-RF של Kafka, ה-replicas של Elasticsearch ועוד 1, שלושת העותקים של store מבוזר. RAID או erasure coding שאתה מנהל בעצמך מכפילים שוב: RAID 10 צריך פי 2 נפח גולמי, ו-erasure code של 8+3 צריך 11/8 ≈ 1.375 (ראה <a href="#/lesson/raid-levels-deep">רמות RAID</a>). ב-object storage מנוהל זה מוחבא במחיר ל-GB.</li>
<li><strong>מרווח</strong>: broker שמת מעביר את ה-partitions שלו לאחרים, יש קפיצות בתעבורה, והרבה מערכות מתנהגות רע ליד דיסק מלא (Elasticsearch מפסיק להקצות shards ב-disk watermarks שלו, ו-log dir מלא של Kafka מפיל את ה-broker). מילוי מקסימלי של 60-75% זה נורמלי.</li></ul>
<p>את צד הרשת עושים עם אותם מספרים: 25 MB/s גולמי הם בערך 6.25 MB/s דחוסים שנכנסים ל-brokers, ועוד 2 × 6.25 = 12.5 MB/s של תעבורת replication ביניהם, ועוד 6.25 MB/s החוצה לכל consumer group. replication בין AZs עולה כסף בהרבה עננים (<a href="#/lesson/cloud-data-transfer-costs">עלויות העברת דאטה</a>).</p>`
      }
    },
    {
      h: { en: "Backup windows, restore time and the truck question", he: "חלונות גיבוי, זמן שחזור ושאלת המשאית" },
      body: {
        en: `<p><strong>Backup window</strong>: required throughput = data / window.</p>
<pre>6 TB full backup, 4 h window (01:00-05:00):
  6×10^12 B / 14,400 s ≈ 417 MB/s ≈ 3.3 Gbps sustained

source on gp3 baseline 125 MiB/s (131 MB/s):
  6×10^12 / 1.31×10^8 ≈ 45,800 s ≈ 12.7 h   -&gt; doesn't fit

options:
  provision 500 MiB/s (524 MB/s):  6×10^12 / 5.24×10^8 ≈ 11,400 s ≈ 3.2 h  (tight)
  incremental, 3% daily change:    180 GB / 131 MB/s ≈ 1,370 s ≈ 23 min
  block snapshots (incremental at the storage layer), or back up from a replica</pre>
<p>Then run the same division for the <strong>restore</strong>: 6 TB at 131 MB/s is ~12.7 h. If your RTO is 4 h, the backup "works" and the plan still fails. Restored cloud snapshots also load blocks lazily on first read, so the first hours after a restore can be slow unless you pre-warm or pay for fast restore. Strategy: <a href="#/lesson/pr-backups-strategy">backup strategy</a>.</p>
<p><strong>The truck question</strong>: when does shipping disks beat the network?</p>
<pre>500 TB over 1 Gbps at 80% usable:  500×10^12 × 8 / (0.8 × 10^9) = 5×10^6 s ≈ 58 days
500 TB over 10 Gbps at 80%:                                          ≈ 5.8 days
offline appliance: order + ship + copy locally + ship back + ingest  ≈ 1-3 weeks</pre>
<p>Weeks online vs a couple of weeks offline: ship it, then sync the deltas over the network. Check what's offered today: AWS ends support for Snowball devices on 31 Dec 2026 in its commercial regions; Azure Data Box and Google Transfer Appliance fill the same role, and dedicated links (Direct Connect, ExpressRoute, Interconnect) change the online side of the math.</p>`,
        he: `<p><strong>חלון גיבוי</strong>: ה-throughput הנדרש = כמות הדאטה חלקי החלון.</p>
<pre>6 TB full backup, 4 h window (01:00-05:00):
  6×10^12 B / 14,400 s ≈ 417 MB/s ≈ 3.3 Gbps sustained

source on gp3 baseline 125 MiB/s (131 MB/s):
  6×10^12 / 1.31×10^8 ≈ 45,800 s ≈ 12.7 h   -&gt; doesn't fit

options:
  provision 500 MiB/s (524 MB/s):  6×10^12 / 5.24×10^8 ≈ 11,400 s ≈ 3.2 h  (tight)
  incremental, 3% daily change:    180 GB / 131 MB/s ≈ 1,370 s ≈ 23 min
  block snapshots (incremental at the storage layer), or back up from a replica</pre>
<p>אחר כך מריצים את אותו חילוק בשביל ה-<strong>שחזור</strong>: 6 TB ב-131 MB/s זה בערך 12.7 שעות. אם ה-RTO שלך הוא 4 שעות, הגיבוי "עובד" והתוכנית עדיין נכשלת. snapshots משוחזרים בענן גם טוענים בלוקים בעצלות בקריאה הראשונה, אז השעות הראשונות אחרי שחזור יכולות להיות איטיות, אלא אם מחממים מראש או משלמים על fast restore. האסטרטגיה: <a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבוי</a>.</p>
<p><strong>שאלת המשאית</strong>: מתי משלוח דיסקים מנצח את הרשת?</p>
<pre>500 TB over 1 Gbps at 80% usable:  500×10^12 × 8 / (0.8 × 10^9) = 5×10^6 s ≈ 58 days
500 TB over 10 Gbps at 80%:                                          ≈ 5.8 days
offline appliance: order + ship + copy locally + ship back + ingest  ≈ 1-3 weeks</pre>
<p>שבועות ברשת מול שבוע-שבועיים במשלוח: שולחים, ואחר כך מסנכרנים את השינויים ברשת. תבדוק מה מוצע היום: AWS מפסיקה את התמיכה במכשירי Snowball ב-31 בדצמבר 2026 ב-regions המסחריים; Azure Data Box ו-Google Transfer Appliance ממלאים את אותו תפקיד, וקווים ייעודיים (Direct Connect, ExpressRoute, Interconnect) משנים את הצד של הרשת בחישוב.</p>`
      }
    }
  ],
  diagram: `  effective rate = min(every hop)

  [source disk] -> [CPU: zstd / TLS] -> [NIC] -> [WAN: RTT, loss] -> [NIC] -> [target disk]
   IOPS x block     MB/s per core       Gbps/8   window / RTT                volume cap
   (gp3: 3,000 /                                  per stream                 (gp3: 125 MiB/s
    125 MiB/s)                                                                baseline)

  + per-file overhead x number of files
  storage = raw/day / compression x replicas x days / max_fill`,
  handsOn: [
    { cmd: "iperf3 -c 10.0.2.15 -t 30 && iperf3 -c 10.0.2.15 -t 30 -P 8", what: { en: "Compare one TCP stream with 8 parallel ones. A big gap on a long RTT path means you're window-bound, not link-bound.", he: "להשוות stream אחד של TCP לשמונה מקבילים. פער גדול במסלול עם RTT ארוך אומר שאתה מוגבל ב-window, לא בקו." } },
    { cmd: "ss -ti dst 10.0.2.15", what: { en: "See a live connection's rtt, cwnd and send rate; multiply bandwidth by rtt to get the window you'd need.", he: "לראות rtt, cwnd וקצב שליחה של חיבור חי; כופלים רוחב פס ב-rtt כדי לקבל את ה-window שהיה צריך." } },
    { cmd: "fio --name=rand8k --filename=/data/fio.test --size=4G --rw=randread --bs=8k --iodepth=32 --direct=1 --ioengine=libaio --runtime=60 --time_based --group_reporting", what: { en: "Measure random 8 KiB read IOPS; on a baseline gp3 volume expect it to flatten near 3,000.", he: "למדוד IOPS של קריאות רנדומליות של 8 KiB; על volume של gp3 ב-baseline צפוי שזה יתייצב בסביבות 3,000." } },
    { cmd: "sysctl net.ipv4.tcp_rmem net.ipv4.tcp_wmem net.core.rmem_max net.core.wmem_max", what: { en: "Check the TCP buffer limits that cap the window, before blaming the link for a slow cross-region copy.", he: "לבדוק את מגבלות ה-buffers של TCP שחוסמות את ה-window, לפני שמאשימים את הקו בהעתקה איטית בין regions." } },
    { cmd: "zstd -b3 sample.log", what: { en: "Benchmark the compression ratio and speed on a real sample before plugging a ratio into a sizing formula.", he: "למדוד יחס דחיסה ומהירות על דגימה אמיתית לפני שמכניסים יחס לנוסחת תכנון." } }
  ],
  mnemonic: {
    en: "Slowest hop wins. Bits ÷ 8, IOPS × size, window ÷ RTT, files × overhead. Size = raw ÷ ratio × copies × days ÷ 0.7. Weeks online? Ship it.",
    he: "החוליה האיטית מנצחת. ביטים חלקי 8, IOPS כפול גודל, window חלקי RTT, קבצים כפול overhead. נפח = גולמי חלקי יחס דחיסה כפול עותקים כפול ימים חלקי 0.7. שבועות ברשת? שולחים במשאית."
  },
  pitfalls: [
    { en: "Promising a migration time from the network speed alone. A 10 Gbps link into a baseline gp3 volume runs at 125 MiB/s, and 10M small files are limited by per-file round trips, not bytes.", he: "להבטיח זמן העברה לפי מהירות הרשת בלבד. קו של 10 Gbps לתוך volume של gp3 ב-baseline רץ ב-125 MiB/s, ו-10M קבצים קטנים מוגבלים ב-round trips לכל קובץ, לא ב-bytes." },
    { en: "Running a single scp or rsync across regions and blaming the provider. One stream is capped at window ÷ RTT; use parallel streams or bigger buffers.", he: "להריץ scp או rsync יחיד בין regions ולהאשים את ספק הענן. stream אחד מוגבל ל-window חלקי RTT; משתמשים ב-streams מקבילים או ב-buffers גדולים יותר." },
    { en: "Sizing Kafka or Elasticsearch without replication or headroom. 11 TB of data needs ~16 TB of disk at 70% fill, and running near full disks takes brokers down or blocks shard allocation.", he: "לתכנן Kafka או Elasticsearch בלי replication או מרווח. 11 TB של דאטה צריכים בערך 16 TB של דיסק במילוי של 70%, ועבודה ליד דיסק מלא מפילה brokers או חוסמת הקצאת shards." },
    { en: "Checking that the backup fits its window but never timing the restore. Restore throughput, plus lazy loading of restored snapshots, decides whether you meet the RTO.", he: "לבדוק שהגיבוי נכנס בחלון ואף פעם לא למדוד את זמן השחזור. ה-throughput של השחזור, ועוד הטעינה העצלה של snapshots משוחזרים, קובעים אם אתה עומד ב-RTO." }
  ],
  interview: [
    {
      q: { en: "You need to move 40 TB from on-prem to the cloud over a 1 Gbps line. How long, and what are your options?", he: "צריך להעביר 40 TB מ-on-prem לענן על קו של 1 Gbps. כמה זמן זה ייקח, ומה האפשרויות?" },
      a: { en: "40×10^12 × 8 / 10^9 = 320,000 s ≈ 3.7 days at line rate, ~4.6 days at 80% utilization, and that's if nothing else uses the line and the disks keep up. Options: rate-limit and run it over a week while syncing deltas; seed with an offline appliance and then sync changes; a temporary or permanent dedicated link; compress if the data compresses; parallel streams so a single TCP window isn't the cap. I'd measure a 100 GB sample first and multiply.", he: "החשבון: 40×10^12 × 8 / 10^9 = 320,000 s, כלומר בערך 3.7 ימים בקצב הקו המלא, ובערך 4.6 ימים בניצולת של 80%, וזה בתנאי ששום דבר אחר לא משתמש בקו והדיסקים עומדים בקצב. האפשרויות: להגביל קצב ולהריץ במשך שבוע עם סנכרון של שינויים; לזרוע עם מכשיר offline ואחר כך לסנכרן שינויים; קו ייעודי זמני או קבוע; לדחוס אם הדאטה נדחס; streams מקבילים כדי ש-TCP window יחיד לא יהיה התקרה. קודם הייתי מודד דגימה של 100 GB ומכפיל." }
    },
    {
      q: { en: "scp between us-east-1 and eu-west-1 gets ~50 MB/s even though both instances have 10 Gbps. Why?", he: "scp בין us-east-1 ל-eu-west-1 מגיע לבערך 50 MB/s, למרות שלשני ה-instances יש 10 Gbps. למה?" },
      a: { en: "Bandwidth-delay product. RTT is ~80 ms, so filling 10 Gbps needs ~100 MB in flight (10^10 × 0.08 / 8), but one stream is limited to window / RTT: a ~4 MiB effective window gives ~52 MB/s. Fixes: parallel streams (multipart uploads, rclone --transfers, several rsyncs), bigger TCP buffers on both ends (tcp_rmem/tcp_wmem max), and a tool without its own small application window. Also check per-flow limits the provider applies to traffic leaving a region.", he: "זה ה-bandwidth-delay product. ה-RTT הוא בערך 80 ms, אז כדי למלא 10 Gbps צריך בערך 100 MB באוויר (10^10 × 0.08 / 8), אבל stream אחד מוגבל ל-window חלקי RTT: window אפקטיבי של בערך 4 MiB נותן בערך 52 MB/s. התיקונים: streams מקבילים (multipart uploads, rclone --transfers, כמה rsync-ים), buffers גדולים יותר ל-TCP בשני הצדדים (המקסימום של tcp_rmem/tcp_wmem), וכלי בלי window קטן משלו ברמת האפליקציה. כדאי לבדוק גם מגבלות per-flow שהספק מפעיל על תעבורה שיוצאת מה-region." }
    },
    {
      q: { en: "Size the disk for a log pipeline: 1 TB/day raw, 5:1 compression, replication 3, 14 days retention.", he: "תתכנן את הדיסק ל-pipeline של לוגים: 1 TB ליום גולמי, דחיסה של 5:1, replication 3, retention של 14 ימים." },
      a: { en: "1 TB / 5 = 200 GB/day compressed; × 3 replicas = 600 GB/day; × 14 days = 8.4 TB of data; ÷ 0.7 max fill ≈ 12 TB of provisioned disk, spread across nodes so that losing one still leaves room to re-replicate. Then I'd validate the 5:1 on a real sample, add growth (e.g. +50% per year), and check the network side: 1 TB/day raw is ~11.6 MB/s average, with peaks several times that.", he: "נפח גולמי של 1 TB חלקי 5 זה 200 GB ליום דחוס; כפול 3 replicas זה 600 GB ליום; כפול 14 ימים זה 8.4 TB של דאטה; חלקי 0.7 של מילוי מקסימלי זה בערך 12 TB של דיסק, מפוזר על nodes כך שגם אחרי איבוד אחד יש מקום לשכפל מחדש. אחר כך הייתי מאמת את ה-5:1 על דגימה אמיתית, מוסיף גדילה (למשל 50% בשנה), ובודק את צד הרשת: 1 TB ליום גולמי זה בערך 11.6 MB/s בממוצע, עם שיאים של כמה מונים מזה." }
    }
  ],
  quiz: [
    {
      q: { en: "You copy 2 TB over a 10 Gbps network onto a gp3 volume at its 125 MiB/s baseline. About how long does it take?", he: "מעתיקים 2 TB על רשת של 10 Gbps ל-volume של gp3 ב-baseline של 125 MiB/s. בערך כמה זמן זה לוקח?" },
      options: [
        { en: "~27 minutes", he: "~27 דקות" },
        { en: "~1.6 hours", he: "~1.6 שעות" },
        { en: "~4.2 hours", he: "~4.2 שעות" },
        { en: "~22 hours", he: "~22 שעות" }
      ],
      answer: 2,
      explain: { en: "The disk is the slowest hop: 2×10^12 B / 131×10^6 B/s ≈ 15,260 s ≈ 4.2 h. 27 minutes is the network alone.", he: "הדיסק הוא החוליה האיטית: 2×10^12 B / 131×10^6 B/s ≈ 15,260 s, כלומר בערך 4.2 שעות. 27 דקות זה הרשת לבדה." }
    },
    {
      q: { en: "What's the bandwidth-delay product of a 1 Gbps path with a 40 ms RTT?", he: "מה ה-bandwidth-delay product של מסלול של 1 Gbps עם RTT של 40 ms?" },
      options: [
        { en: "0.5 MB", he: "0.5 MB" },
        { en: "5 MB", he: "5 MB" },
        { en: "40 MB", he: "40 MB" },
        { en: "125 MB", he: "125 MB" }
      ],
      answer: 1,
      explain: { en: "10^9 bit/s × 0.04 s = 4×10^7 bits ÷ 8 = 5×10^6 B = 5 MB. A smaller window than that can't fill the link with one stream.", he: "החשבון: 10^9 bit/s × 0.04 s = 4×10^7 bits, ואחרי חלוקה ב-8 זה 5×10^6 B, כלומר 5 MB. עם window קטן מזה stream אחד לא יכול למלא את הקו." }
    },
    {
      q: { en: "A database does random 8 KiB reads on a volume capped at 3,000 IOPS and 125 MiB/s. What's its max read throughput?", he: "DB עושה קריאות רנדומליות של 8 KiB על volume עם תקרה של 3,000 IOPS ו-125 MiB/s. מה ה-throughput המקסימלי לקריאה?" },
      options: [
        { en: "~3 MiB/s", he: "~3 MiB/s" },
        { en: "~23 MiB/s", he: "~23 MiB/s" },
        { en: "125 MiB/s", he: "125 MiB/s" },
        { en: "~375 MiB/s", he: "~375 MiB/s" }
      ],
      answer: 1,
      explain: { en: "3,000 × 8 KiB = 24,000 KiB/s ≈ 23.4 MiB/s. The IOPS cap binds long before the 125 MiB/s throughput cap, which only matters above ~43 KiB per I/O.", he: "החשבון: 3,000 × 8 KiB = 24,000 KiB/s ≈ 23.4 MiB/s. תקרת ה-IOPS נתפסת הרבה לפני תקרת ה-throughput של 125 MiB/s, שמשנה רק מעל בערך 43 KiB לכל I/O." }
    },
    {
      q: { en: "Logs: 1 TB/day raw, 5:1 compression, replication 3, 14 days retention, 70% max fill. How much disk?", he: "לוגים: 1 TB ליום גולמי, דחיסה 5:1, replication 3, retention של 14 ימים, מילוי מקסימלי 70%. כמה דיסק צריך?" },
      options: [
        { en: "~8.4 TB", he: "~8.4 TB" },
        { en: "~12 TB", he: "~12 TB" },
        { en: "~42 TB", he: "~42 TB" },
        { en: "~60 TB", he: "~60 TB" }
      ],
      answer: 1,
      explain: { en: "1 / 5 = 0.2 TB/day × 3 = 0.6 × 14 = 8.4 TB of data ÷ 0.7 = 12 TB. 8.4 TB forgets headroom; 42 and 60 forget compression.", he: "החשבון: 1 / 5 = 0.2 TB ליום, כפול 3 זה 0.6, כפול 14 זה 8.4 TB של דאטה, וחלקי 0.7 זה 12 TB. התשובה 8.4 TB שוכחת את המרווח, ו-42 או 60 שוכחות את הדחיסה." }
    }
  ],
  playground: "mathcalc",
  related: ["bits-bytes-units", "storage-io", "raid-levels-deep", "latency-numbers", "net-tcp-deep", "cloud-data-transfer-costs", "pr-backups-strategy", "math-napkin-estimation"]
});
