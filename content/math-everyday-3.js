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
  intro: {
    en: `<p>During an incident someone asks: "which client IPs are hitting us the most?" You have a 20 GB access log, so you type the pipeline everybody knows, with <code>sort</code> and <code>uniq -c</code>. Minutes later it's still running, and then it dies: "No space left on device".</p>
<p>The command wasn't wrong. It just did far more sorting than the question needed. In daily work that is the usual story: you rarely write a sorting algorithm, but you often choose how much data gets sorted, and where.</p>
<p>By the end you'll be able to answer that question in one pass over the file, sort files bigger than your RAM without filling <code>/tmp</code>, and recognize when a heap, a merge or a database index makes the sort unnecessary.</p>`,
    he: `<p>באמצע תקלה מישהו שואל: "אילו כתובות IP מפציצות אותנו הכי הרבה?" יש לך access log של 20 GB, אז אתה מקליד את ה-pipeline שכולם מכירים, עם <code>sort</code> ו-<code>uniq -c</code>. אחרי כמה דקות הוא עדיין רץ, ואז הוא נופל: נגמר המקום בדיסק.</p>
<p>הפקודה לא הייתה שגויה. היא פשוט מיינה הרבה יותר ממה שהשאלה דרשה. ביומיום זה הסיפור הרגיל: כמעט אף פעם לא כותבים אלגוריתם מיון, אבל לעיתים קרובות בוחרים כמה דאטה ימוין, ואיפה.</p>
<p>בסוף השיעור תדע לענות על השאלה הזאת במעבר אחד על הקובץ, למיין קבצים שגדולים מה-RAM בלי למלא את <code>/tmp</code>, ולזהות מתי heap, מיזוג או index ב-DB מייתרים את המיון.</p>`
  },
  analogy: {
    en: "Think of a mail room. If the boss asks \"who sent us the most letters?\", you don't alphabetize 100,000 envelopes; you keep a tally sheet per sender and sort the short tally. If every courier brings a bundle already in date order, you don't unpack everything; you keep taking the oldest envelope from the tops of the bundles. And if the room is too small for all the mail, you sort one table-full at a time into boxes and then merge the boxes.",
    he: "תחשוב על חדר דואר. אם הבוס שואל \"מי שלח לנו הכי הרבה מכתבים?\", אתה לא מסדר 100,000 מעטפות לפי א-ב; אתה מנהל דף ספירה לכל שולח וממיין רק את הדף הקצר. אם כל שליח מביא חבילה שכבר מסודרת לפי תאריך, אתה לא פורק הכל; אתה פשוט לוקח כל פעם את המעטפה הכי ישנה מראש החבילות. ואם החדר קטן מדי לכל הדואר, ממיינים שולחן אחד בכל פעם לתוך ארגזים, ואז ממזגים את הארגזים."
  },
  sections: [
    {
      h: { en: "Count first, sort second", he: "קודם סופרים, אחר כך ממיינים" },
      body: {
        en: `<p>Here is the pipeline from the incident, probably the most-typed one in operations (it comes from <a href="#/lesson/linux-text-processing">text processing</a>). While you read it, ask yourself what each <code>sort</code> receives:</p>
<pre>awk '{print $1}' access.log | sort | uniq -c | sort -rn | head</pre>
<p>The first <code>sort</code> receives <strong>every line</strong>, n of them, and only so that <code>uniq -c</code> will see duplicates next to each other. We don't need that order for anything else. A hash map can count without it, and then only the small result has to be sorted, one line for each of the d distinct keys:</p>
<pre>awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' access.log | sort -rn | head</pre>
<p>How much does that save? Take our 20 GB log, with n = 100M lines and d = 2M distinct IPs, and compare the two ways:</p>
<pre>sort everything:   n × log2(n) = 100M × 26.6  ≈ 2.66 billion comparisons
                   + 20 GB written to temp files and merged back
count, then sort:  100M hash updates (O(n), one pass, no disk)
                   + d × log2(d) = 2M × 20.9  ≈ 42M comparisons
                   RAM: one entry per distinct IP, roughly 100-300 MB in awk</pre>
<p>The sort stage does about 60x fewer comparisons (2.66B ÷ 42M ≈ 63), and nothing spills to disk. That gives the first rule: <strong>reduce first (filter, count, group), sort last</strong>. It holds for <code>grep</code> too: filter before the sort, never after it.</p>
<blockquote>💡 Real world: the hash version needs memory proportional to d, not n. If almost every key is unique (request ids, full URLs with query strings), d ≈ n and the hash may not fit in RAM. That is exactly when the sort-based pipeline, which spills to disk, is the safe choice.</blockquote>
<p>So sometimes you do need a real sort of a big file. Then it pays to know the tool.</p>`,
        he: `<p>זה ה-pipeline מהתקלה, כנראה הכי מוקלד ב-ops (הוא מגיע מהשיעור על <a href="#/lesson/linux-text-processing">עיבוד טקסט</a>). בזמן שאתה קורא אותו, שאל את עצמך מה כל <code>sort</code> מקבל:</p>
<pre>awk '{print $1}' access.log | sort | uniq -c | sort -rn | head</pre>
<p>ה-<code>sort</code> הראשון מקבל <strong>כל שורה</strong>, כלומר n שורות, ורק כדי ש-<code>uniq -c</code> יראה כפילויות אחת ליד השנייה. לשום דבר אחר אין צורך בסדר הזה. hash map יודע לספור גם בלעדיו, ואז נשאר למיין רק את התוצאה הקטנה, שורה אחת לכל אחד מ-d המפתחות השונים:</p>
<pre>awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' access.log | sort -rn | head</pre>
<p>כמה זה חוסך? ניקח את הלוג שלנו, 20 GB עם n = 100M שורות ו-d = 2M כתובות IP שונות, ונשווה בין שתי הדרכים:</p>
<pre>sort everything:   n × log2(n) = 100M × 26.6  ≈ 2.66 billion comparisons
                   + 20 GB written to temp files and merged back
count, then sort:  100M hash updates (O(n), one pass, no disk)
                   + d × log2(d) = 2M × 20.9  ≈ 42M comparisons
                   RAM: one entry per distinct IP, roughly 100-300 MB in awk</pre>
<p>שלב המיון עושה בערך פי 60 פחות השוואות (2.66B ÷ 42M ≈ 63), ושום דבר לא נשפך לדיסק. מכאן הכלל הראשון: <strong>קודם מצמצמים (מסננים, סופרים, מקבצים), וממיינים בסוף</strong>. הוא נכון גם ל-<code>grep</code>: מסננים לפני המיון, אף פעם לא אחריו.</p>
<blockquote>💡 מהשטח: גרסת ה-hash צריכה זיכרון ביחס ל-d, לא ל-n. אם כמעט כל מפתח ייחודי (request id, כתובות URL מלאות עם query string), אז d ≈ n וה-hash עלול לא להיכנס ל-RAM. בדיוק אז ה-pipeline שמבוסס על sort, שיודע לשפוך לדיסק, הוא הבחירה הבטוחה.</blockquote>
<p>אז לפעמים באמת צריך למיין קובץ גדול, ואז כדאי להכיר את הכלי.</p>`
      }
    },
    {
      h: { en: "GNU sort flags that actually matter", he: "הדגלים של GNU sort שבאמת חשובים" },
      body: {
        en: `<p>GNU sort has dozens of options, and a handful decide whether the answer is right. Each row in this table is a flag and the mistake it saves you from. Pay attention to <code>-k2,2</code>, the one that surprises most people:</p>
<table><tr><th>Flag</th><th>What it does</th><th>Trap it prevents</th></tr>
<tr><td><code>-n</code></td><td>Numeric: 9 before 10</td><td>Text order puts "10" before "9". Doesn't understand 2K or 1G.</td></tr>
<tr><td><code>-h</code></td><td>Human sizes: 512K &lt; 3M &lt; 1G</td><td><code>du -sh * | sort -n</code> ranks 900K above 2G</td></tr>
<tr><td><code>-V</code></td><td>Version order: v1.9 before v1.10</td><td>Picking the "latest" image tag or kernel wrongly</td></tr>
<tr><td><code>-t, -k2,2</code></td><td>Sort by field 2 only, comma-separated</td><td><code>-k2</code> alone means "from field 2 to the end of the line"</td></tr>
<tr><td><code>-k3,3nr -k1,1</code></td><td>Per-key options: field 3 numeric descending, then field 1</td><td>One global <code>-n</code> applying to the wrong key</td></tr>
<tr><td><code>-s</code></td><td>Stable: ties keep their input order</td><td>GNU sort otherwise breaks ties by comparing the whole line</td></tr>
<tr><td><code>-u</code></td><td>Keep one line per equal key</td><td>A separate <code>| uniq</code> that misses non-adjacent duplicates</td></tr>
<tr><td><code>-m</code> / <code>-c</code></td><td>Merge already-sorted files / check if sorted</td><td>Re-sorting data that is already in order</td></tr>
<tr><td><code>-o FILE</code></td><td>Write output; safe even when FILE is the input</td><td><code>sort f &gt; f</code> truncates f to empty first</td></tr></table>
<p>In the examples below, look first at the version sort: with plain text order, v1.10 would come out before v1.2. The last line adds the flags that affect speed and not correctness.</p>
<pre>$ printf 'v1.9\\nv1.10\\nv1.2\\n' | sort -V
v1.2
v1.9
v1.10
$ du -sh /var/log/* | sort -h | tail -3          # three biggest
$ sort -t, -k3,3nr -k1,1 users.csv               # col 3 numeric desc, then col 1
$ LC_ALL=C sort -S 4G --parallel=8 -T /data/tmp big.txt -o big.sorted</pre>
<p>This is what each part of the last command does:</p>
<ul><li><strong><code>LC_ALL=C</code></strong> compares raw bytes instead of following the locale's collation rules, the language-specific order of letters. It's often several times faster (2-10x is commonly seen on large ASCII files), and the order is predictable: uppercase before lowercase, punctuation counts.</li>
<li><strong><code>-S 4G</code></strong> sets the in-memory buffer. A bigger buffer means fewer temporary files.</li>
<li><strong><code>--parallel=8</code></strong> sets the number of threads for the in-memory phase.</li>
<li><strong><code>-T /data/tmp</code></strong> says where the temporary files go. The default is <code>$TMPDIR</code> or <code>/tmp</code>, which is often small or even lives in RAM (tmpfs).</li></ul>
<blockquote>⚠️ Production tip: <code>join</code> and <code>comm</code> expect input sorted in the <em>same</em> collation they run with. Sort under <code>en_US.UTF-8</code> and join under <code>C</code> (cron jobs often run with a different locale than your shell) and you get "file is not in sorted order" warnings or silently missing matches. Put <code>export LC_ALL=C</code> at the top of the script.</blockquote>
<p>Two of these flags talk about a buffer and temporary files. Why does sort need files at all?</p>`,
        he: `<p>ל-GNU sort יש עשרות אפשרויות, וקומץ מהן קובע אם התשובה תהיה נכונה. כל שורה בטבלה היא דגל והטעות שהוא מציל אותך ממנה. שים לב במיוחד ל-<code>-k2,2</code>, שמפתיע את רוב האנשים:</p>
<table><tr><th>דגל</th><th>מה הוא עושה</th><th>מאיזו מלכודת הוא מציל</th></tr>
<tr><td><code>-n</code></td><td>מספרי: 9 לפני 10</td><td>סדר טקסטואלי שם את "10" לפני "9". לא מבין 2K או 1G.</td></tr>
<tr><td><code>-h</code></td><td>גדלים "אנושיים": 512K &lt; 3M &lt; 1G</td><td>הפקודה <code>du -sh * | sort -n</code> מדרגת 900K מעל 2G</td></tr>
<tr><td><code>-V</code></td><td>סדר גרסאות: v1.9 לפני v1.10</td><td>בחירה שגויה של ה-image tag או ה-kernel "האחרון"</td></tr>
<tr><td><code>-t, -k2,2</code></td><td>מיון לפי שדה 2 בלבד, מופרד בפסיקים</td><td><code>-k2</code> לבד אומר "משדה 2 ועד סוף השורה"</td></tr>
<tr><td><code>-k3,3nr -k1,1</code></td><td>אפשרויות לכל מפתח: שדה 3 מספרי יורד, ואחריו שדה 1</td><td><code>-n</code> גלובלי שחל על המפתח הלא נכון</td></tr>
<tr><td><code>-s</code></td><td>יציב (stable): שוויונות שומרים על סדר הקלט</td><td>אחרת GNU sort שובר שוויון לפי השוואה של השורה כולה</td></tr>
<tr><td><code>-u</code></td><td>שורה אחת לכל מפתח שווה</td><td><code>| uniq</code> נפרד שמפספס כפילויות לא צמודות</td></tr>
<tr><td><code>-m</code> / <code>-c</code></td><td>מיזוג קבצים שכבר ממוינים / בדיקה אם ממוין</td><td>מיון מחדש של דאטה שכבר מסודר</td></tr>
<tr><td><code>-o FILE</code></td><td>כותב פלט; בטוח גם כש-FILE הוא הקלט</td><td><code>sort f &gt; f</code> מרוקן את f עוד לפני שהמיון מתחיל</td></tr></table>
<p>בדוגמאות הבאות הסתכל קודם על מיון הגרסאות: בסדר טקסט רגיל v1.10 היה יוצא לפני v1.2. השורה האחרונה מוסיפה את הדגלים שמשפיעים על המהירות ולא על הנכונות.</p>
<pre>$ printf 'v1.9\\nv1.10\\nv1.2\\n' | sort -V
v1.2
v1.9
v1.10
$ du -sh /var/log/* | sort -h | tail -3          # three biggest
$ sort -t, -k3,3nr -k1,1 users.csv               # col 3 numeric desc, then col 1
$ LC_ALL=C sort -S 4G --parallel=8 -T /data/tmp big.txt -o big.sorted</pre>
<p>זה מה שעושה כל חלק בפקודה האחרונה:</p>
<ul><li><strong><code>LC_ALL=C</code></strong> משווה bytes גולמיים במקום ללכת לפי חוקי ה-collation של ה-locale, כלומר סדר האותיות של השפה. הרבה פעמים זה מהיר בכמה מונים (פי 2-10 נפוץ בקבצי ASCII גדולים), והסדר צפוי: אותיות גדולות לפני קטנות, וסימני פיסוק נחשבים.</li>
<li><strong><code>-S 4G</code></strong> קובע את ה-buffer בזיכרון. ככל שהוא גדול יותר, יש פחות קבצים זמניים.</li>
<li><strong><code>--parallel=8</code></strong> קובע את מספר ה-threads לשלב שבזיכרון.</li>
<li><strong><code>-T /data/tmp</code></strong> אומר לאן ילכו הקבצים הזמניים. ברירת המחדל היא <code>$TMPDIR</code> או <code>/tmp</code>, שהרבה פעמים קטן או אפילו יושב ב-RAM (כלומר tmpfs).</li></ul>
<blockquote>⚠️ טיפ לפרודקשן: <code>join</code> ו-<code>comm</code> מצפים לקלט שמוין באותו collation שהם רצים בו. אם מיינת תחת <code>en_US.UTF-8</code> ועשית join תחת <code>C</code> (ל-cron יש הרבה פעמים locale שונה מה-shell שלך), תקבל אזהרות "file is not in sorted order" או התאמות שנעלמות בשקט. שים <code>export LC_ALL=C</code> בראש הסקריפט.</blockquote>
<p>שניים מהדגלים האלה מדברים על buffer ועל קבצים זמניים. למה sort בכלל צריך קבצים?</p>`
      }
    },
    {
      h: { en: "Files bigger than RAM: external merge sort", he: "קבצים גדולים מה-RAM: external merge sort" },
      body: {
        en: `<p>Because the input may not fit in memory. GNU sort is an <strong>external merge sort</strong>, and that's how it can sort a 50 GB file on a box with 2 GB of free RAM. It works in two steps:</p>
<ol><li>It reads one buffer-full (<code>-S</code>), sorts it in memory, and writes it to the temp dir as a sorted <em>run</em>. It repeats this until the input ends.</li>
<li>It merges the runs with a k-way merge: it keeps the head line of each run in a heap, outputs the smallest, and refills from that run. It can merge up to <code>--batch-size</code> runs at once (16 by default). With more runs than that, it needs an extra merge pass.</li></ol>
<p>The price is disk I/O, not comparisons, so that's what we count. Follow the number of runs in this calculation, and see what a bigger buffer does to it:</p>
<pre>input 50 GB, -S 2G        -&gt; ~25 sorted runs of ~2 GB each in -T
25 runs &gt; batch of 16     -&gt; merge 16 runs into one temp file first (extra pass)

I/O = read 50 + write 50 (runs) + read 50 + write 50 (final merge)  = 200 GB
    + extra pass: read 16 × 2 = 32 + write 32                     =  64 GB
    total ≈ 264 GB  -&gt;  at 500 MB/s: 264 / 0.5 = 528 s ≈ 9 min of pure I/O

with -S 8G: 50 / 8 ≈ 7 runs -&gt; one merge pass -&gt; 200 GB ≈ 400 s ≈ 7 min</pre>
<p>With 25 runs, 16 of them travel to the disk and back one more time. With 7 runs that pass disappears, along with 64 GB of I/O.</p>
<p>So there are three knobs, in this order. First, more <code>-S</code>, for fewer runs. Second, a fast and big <code>-T</code>: local NVMe, not NFS and not tmpfs. Third, <code>--compress-program=zstd</code>, when the temp disk is the bottleneck or too small. The temp dir needs roughly the input size free, and the output needs it again.</p>
<p>Now we can explain the crash from the opening:</p>
<pre>$ sort huge.log -o huge.sorted
sort: write failed: /tmp/sortQx3V1a: No space left on device
$ df -h /tmp            # tmpfs, 3.9G  -&gt; that's the problem
$ LC_ALL=C sort -S 8G -T /data/tmp --compress-program=zstd huge.log -o huge.sorted</pre>
<p>The runs went to a 3.9 GB tmpfs. The last command sends them to a real disk, compressed, with a bigger buffer.</p>
<p>The same algorithm hides behind Postgres' <code>external merge</code> and behind the shuffle phase in Spark and MapReduce: sort what fits, spill, merge. It's a good algorithm, but not sorting at all is better.</p>`,
        he: `<p>כי הקלט לא תמיד נכנס לזיכרון. GNU sort הוא <strong>external merge sort</strong>, וככה הוא מצליח למיין קובץ של 50 GB על מכונה עם 2 GB של RAM פנוי. זה עובד בשני שלבים:</p>
<ol><li>הוא קורא buffer מלא (<code>-S</code>), ממיין אותו בזיכרון, וכותב אותו לתיקיית ה-temp בתור <em>run</em> ממוין. הוא חוזר על זה עד סוף הקלט.</li>
<li>הוא ממזג את ה-runs ב-k-way merge: מחזיק את השורה הראשונה של כל run ב-heap, מוציא את הקטנה ביותר וממלא מחדש מאותו run. הוא יודע למזג עד <code>--batch-size</code> runs בבת אחת (ברירת המחדל היא 16). אם יש יותר, צריך עוד מעבר מיזוג.</li></ol>
<p>המחיר הוא I/O לדיסק ולא השוואות, ולכן את זה סופרים. עקוב בחישוב אחרי מספר ה-runs, וראה מה buffer גדול יותר עושה לו:</p>
<pre>input 50 GB, -S 2G        -&gt; ~25 sorted runs of ~2 GB each in -T
25 runs &gt; batch of 16     -&gt; merge 16 runs into one temp file first (extra pass)

I/O = read 50 + write 50 (runs) + read 50 + write 50 (final merge)  = 200 GB
    + extra pass: read 16 × 2 = 32 + write 32                     =  64 GB
    total ≈ 264 GB  -&gt;  at 500 MB/s: 264 / 0.5 = 528 s ≈ 9 min of pure I/O

with -S 8G: 50 / 8 ≈ 7 runs -&gt; one merge pass -&gt; 200 GB ≈ 400 s ≈ 7 min</pre>
<p>כשיש 25 runs, צריך להעביר 16 מהם לדיסק ובחזרה פעם נוספת. כשיש 7, המעבר הזה נעלם, ואיתו 64 GB של I/O.</p>
<p>לכן יש שלושה כפתורים, לפי הסדר הזה. קודם יותר <code>-S</code>, כדי שיהיו פחות runs. אחר כך תיקיית <code>-T</code> מהירה וגדולה: NVMe מקומי, לא NFS ולא tmpfs. ובסוף <code>--compress-program=zstd</code>, כשדיסק ה-temp הוא צוואר הבקבוק או קטן מדי. תיקיית ה-temp צריכה מקום פנוי בערך בגודל הקלט, והפלט צריך את זה שוב.</p>
<p>עכשיו אפשר להסביר את הנפילה מהפתיחה:</p>
<pre>$ sort huge.log -o huge.sorted
sort: write failed: /tmp/sortQx3V1a: No space left on device
$ df -h /tmp            # tmpfs, 3.9G  -&gt; that's the problem
$ LC_ALL=C sort -S 8G -T /data/tmp --compress-program=zstd huge.log -o huge.sorted</pre>
<p>ה-runs נכתבו ל-tmpfs של 3.9 GB. הפקודה האחרונה שולחת אותם לדיסק אמיתי, דחוסים, ועם buffer גדול יותר.</p>
<p>אותו אלגוריתם מסתתר מאחורי ה-<code>external merge</code> של Postgres ומאחורי שלב ה-shuffle ב-Spark וב-MapReduce: ממיינים מה שנכנס, שופכים לדיסק, ממזגים. זה אלגוריתם טוב, אבל עדיף לא למיין בכלל.</p>`
      }
    },
    {
      h: { en: "Don't sort at all: top-K, merge, nearly sorted", he: "לא למיין בכלל: top-K, מיזוג, ודאטה כמעט ממוין" },
      body: {
        en: `<p>There are three common cases where the full sort isn't needed.</p>
<p><strong>You want only the top K.</strong> That takes a heap, not a sort. Keep a min-heap of size k. Each new item either loses to the smallest one in the heap or replaces it. The cost is <code>O(n log k)</code>, with <code>O(k)</code> memory. Compare it with a full sort of the same 100M items:</p>
<pre>full sort:  n log2 n = 100M × 26.6 ≈ 2.66B comparisons, O(n) memory
heap k=10:  n log2 k ≤ 100M × 3.3  ≈ 330M (in practice far fewer:
            most items lose to the heap minimum in one comparison), O(10) memory</pre>
<p>In Python you don't write the heap yourself:</p>
<pre>import heapq
from collections import Counter
slowest = heapq.nlargest(10, requests, key=lambda r: r["ms"])   # top 10 slowest
top_ips = Counter(ips).most_common(10)    # hash count + heap of 10</pre>
<p>Both calls keep only 10 candidates while they go over the data. Postgres does it on its own: <code>ORDER BY ... LIMIT 10</code> without an index shows <code>Sort Method: top-N heapsort</code>. The interview version is <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>.</p>
<p><strong>The inputs are already sorted.</strong> Say you have 24 hourly log files, each in timestamp order. Merge them instead of sorting again. The last line here checks that a file really is in order:</p>
<pre>$ LC_ALL=C sort -m -k1,1 app-2026-12-13T*.log &gt; day.log        # O(n log k), k = 24
$ LC_ALL=C sort -m -k1,1 &lt;(zcat a.log.gz) &lt;(zcat b.log.gz) | less
$ LC_ALL=C sort -s -c -k1,1 app-2026-12-13T05.log &amp;&amp; echo sorted   # verify first</pre>
<p>The merge is a stream: there are no temp files and the output starts at once. With k = 24, each line costs about log2 24 ≈ 4.6 comparisons instead of about log2 n. The check needs <code>-s</code>, because without it two lines with the same timestamp are compared in full and may be reported as disorder. All of this works only when the timestamps sort as text (ISO 8601, same time zone, same width). The coding version is <a href="#/interview/code/merge-sorted-logs">Merge K sorted log streams</a>.</p>
<p><strong>The data is nearly sorted.</strong> Then an ordinary sort is already cheap. Python's <code>sorted()</code> and Java's object sort use Timsort, which finds ascending runs that already exist. On ordered data it is about <code>O(n)</code>, and on data that was "appended, slightly out of order" it's close to that. So <code>sorted(events, key=ts)</code> on mostly ordered events is fine, and there's no need to hand-roll something "smarter". How it works inside: <a href="#/cs/unit/sorting-searching">CS: sorting and searching</a>.</p>
<p>In all three cases we used order that was already there. A database can keep such an order for you permanently.</p>`,
        he: `<p>יש שלושה מקרים נפוצים שבהם לא צריך מיון מלא.</p>
<p><strong>צריך רק את ה-top K.</strong> בשביל זה מספיק heap. מחזיקים min-heap בגודל k, וכל פריט חדש או מפסיד לקטן ביותר ב-heap, או מחליף אותו. העלות היא <code>O(n log k)</code>, והזיכרון <code>O(k)</code>. השווה למיון מלא של אותם 100M פריטים:</p>
<pre>full sort:  n log2 n = 100M × 26.6 ≈ 2.66B comparisons, O(n) memory
heap k=10:  n log2 k ≤ 100M × 3.3  ≈ 330M (in practice far fewer:
            most items lose to the heap minimum in one comparison), O(10) memory</pre>
<p>ב-Python לא כותבים את ה-heap לבד:</p>
<pre>import heapq
from collections import Counter
slowest = heapq.nlargest(10, requests, key=lambda r: r["ms"])   # top 10 slowest
top_ips = Counter(ips).most_common(10)    # hash count + heap of 10</pre>
<p>שתי הקריאות מחזיקות רק 10 מועמדים בזמן המעבר על הדאטה. Postgres עושה את זה מעצמו: <code>ORDER BY ... LIMIT 10</code> בלי index מראה <code>Sort Method: top-N heapsort</code>. גרסת הראיון היא <a href="#/interview/code/top-k-frequent-ips">Top K frequent IPs</a>.</p>
<p><strong>הקלט כבר ממוין.</strong> נניח שיש לך 24 קבצי לוג שעתיים, כל אחד מסודר לפי timestamp. מזג אותם במקום למיין מחדש. השורה האחרונה כאן בודקת שקובץ באמת מסודר:</p>
<pre>$ LC_ALL=C sort -m -k1,1 app-2026-12-13T*.log &gt; day.log        # O(n log k), k = 24
$ LC_ALL=C sort -m -k1,1 &lt;(zcat a.log.gz) &lt;(zcat b.log.gz) | less
$ LC_ALL=C sort -s -c -k1,1 app-2026-12-13T05.log &amp;&amp; echo sorted   # verify first</pre>
<p>המיזוג עובד כ-stream: אין קבצי temp, והפלט מתחיל מיד. כשיש k = 24 קבצים, כל שורה עולה בערך log2 24 ≈ 4.6 השוואות במקום בערך log2 n. הבדיקה צריכה <code>-s</code>, כי בלעדיו שתי שורות עם אותו timestamp מושוות במלואן ועלולות להיחשב כאי-סדר. כל זה עובד רק כשה-timestamps ממוינים נכון גם כטקסט (ISO 8601, אותו אזור זמן, אותו רוחב). גרסת הקוד היא <a href="#/interview/code/merge-sorted-logs">Merge K sorted log streams</a>.</p>
<p><strong>הדאטה כמעט ממוין.</strong> אז גם מיון רגיל כבר זול. <code>sorted()</code> של Python ומיון האובייקטים של Java משתמשים ב-Timsort, שמזהה רצפים עולים שכבר קיימים. על דאטה מסודר הוא בערך <code>O(n)</code>, ועל דאטה "שנוסף בסוף וקצת לא בסדר" הוא קרוב לזה. לכן <code>sorted(events, key=ts)</code> על אירועים שרובם מסודרים זה בסדר גמור, ואין צורך לכתוב לבד משהו "חכם יותר". איך זה עובד מבפנים: <a href="#/cs/unit/sorting-searching">CS: מיון וחיפוש</a>.</p>
<p>בשלושת המקרים ניצלנו סדר שכבר היה שם. DB יכול לשמור לך סדר כזה באופן קבוע.</p>`
      }
    },
    {
      h: { en: "Sorting in the database: let the index do it", he: "מיון ב-DB: שה-index יעשה את העבודה" },
      body: {
        en: `<p>It does that with a B-tree index, a structure that is <em>already sorted</em>. If the index matches the <code>ORDER BY</code>, Postgres reads rows in order and stops after the <code>LIMIT</code>. Here is the same "20 newest orders" query before and after creating an index. Look for the Sort node and at the times:</p>
<pre>-- no usable index: read 5M rows, keep the top 20 in a heap
Limit  (actual time=812.4..812.4 rows=20)
  -&gt;  Sort  (actual time=812.4..812.4 rows=20)
        Sort Key: created_at DESC
        Sort Method: top-N heapsort  Memory: 27kB
        -&gt;  Seq Scan on orders  (actual rows=5000000)

-- CREATE INDEX CONCURRENTLY orders_created_at_idx ON orders (created_at);
Limit  (actual time=0.03..0.05 rows=20)
  -&gt;  Index Scan Backward using orders_created_at_idx on orders</pre>
<p>In the first plan the database read 5M rows to return 20. In the second the Sort node is gone, and the time went from 812 ms to a fraction of a millisecond. A few rules follow from this:</p>
<ul><li><strong>Equality columns first, then the sort column.</strong> <code>WHERE tenant_id = $1 ORDER BY created_at DESC</code> wants an index on <code>(tenant_id, created_at)</code>.</li>
<li><strong>A full sort bigger than <code>work_mem</code> spills to disk</strong> (the default is 4 MB). EXPLAIN shows <code>Sort Method: external merge  Disk: 831488kB</code>, about 812 MB, and it's the same external merge sort as in GNU sort. Fix it with an index that provides the order, or raise the memory for <em>that</em> query: <code>SET LOCAL work_mem = '256MB'</code> inside its transaction. How to read plans: <a href="#/lesson/db-query-debugging">query debugging</a>.</li>
<li><strong>For deep pages use keyset, not OFFSET.</strong> <code>LIMIT 20 OFFSET 100000</code> still produces and throws away 100,000 sorted rows. <code>WHERE (created_at, id) &lt; ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20</code> reads 20. Details in <a href="#/lesson/pr-ids-pagination">IDs and pagination</a>.</li>
<li><strong>GROUP BY has the same trade-off</strong> as "count first". The planner picks <code>HashAggregate</code> (a hash, <code>O(n)</code>) or <code>Sort</code> followed by <code>GroupAggregate</code>. A hash that spills to disk and a huge sort are both signs of too little <code>work_mem</code> or a missing index.</li></ul>
<p>So far every sort compared items with each other. For some keys even that isn't needed.</p>`,
        he: `<p>הוא עושה את זה עם B-tree index, מבנה <em>שכבר ממוין</em>. אם ה-index תואם ל-<code>ORDER BY</code>, Postgres קורא את השורות לפי הסדר ועוצר אחרי ה-<code>LIMIT</code>. הנה אותה שאילתה, "20 ההזמנות החדשות", לפני יצירת index ואחריה. חפש את ה-Sort node והסתכל על הזמנים:</p>
<pre>-- no usable index: read 5M rows, keep the top 20 in a heap
Limit  (actual time=812.4..812.4 rows=20)
  -&gt;  Sort  (actual time=812.4..812.4 rows=20)
        Sort Key: created_at DESC
        Sort Method: top-N heapsort  Memory: 27kB
        -&gt;  Seq Scan on orders  (actual rows=5000000)

-- CREATE INDEX CONCURRENTLY orders_created_at_idx ON orders (created_at);
Limit  (actual time=0.03..0.05 rows=20)
  -&gt;  Index Scan Backward using orders_created_at_idx on orders</pre>
<p>ב-plan הראשון ה-DB קרא 5M שורות כדי להחזיר 20. בשני ה-Sort node נעלם, והזמן ירד מ-812 ms לשבריר של אלפית שנייה. מכאן יוצאים כמה כללים:</p>
<ul><li><strong>קודם עמודות השוויון, אחר כך עמודת המיון.</strong> השאילתה <code>WHERE tenant_id = $1 ORDER BY created_at DESC</code> צריכה index על <code>(tenant_id, created_at)</code>.</li>
<li><strong>מיון מלא שגדול מ-<code>work_mem</code> נשפך לדיסק</strong> (ברירת המחדל היא 4 MB). ה-EXPLAIN מראה <code>Sort Method: external merge  Disk: 831488kB</code>, בערך 812 MB, וזה אותו external merge sort כמו של GNU sort. מתקנים עם index שנותן את הסדר, או מעלים זיכרון רק לשאילתה <em>הזאת</em>: <code>SET LOCAL work_mem = '256MB'</code> בתוך ה-transaction שלה. איך קוראים plans: <a href="#/lesson/db-query-debugging">דיבוג שאילתות</a>.</li>
<li><strong>לעמודים עמוקים משתמשים ב-keyset, לא ב-OFFSET.</strong> השאילתה <code>LIMIT 20 OFFSET 100000</code> עדיין מייצרת וזורקת 100,000 שורות ממוינות. לעומתה, <code>WHERE (created_at, id) &lt; ($1, $2) ORDER BY created_at DESC, id DESC LIMIT 20</code> קוראת 20 שורות. הפרטים בשיעור על <a href="#/lesson/pr-ids-pagination">מזהים ו-pagination</a>.</li>
<li><strong>ב-GROUP BY יש אותו trade-off</strong> כמו ב"קודם סופרים". ה-planner בוחר <code>HashAggregate</code> (כלומר hash, <code>O(n)</code>) או <code>Sort</code> ואחריו <code>GroupAggregate</code>. גם hash שנשפך לדיסק וגם מיון ענק הם סימן ל-<code>work_mem</code> קטן מדי או ל-index חסר.</li></ul>
<p>עד עכשיו כל מיון השווה פריטים זה לזה. יש מפתחות שבשבילם גם זה מיותר.</p>`
      }
    },
    {
      h: { en: "Skip comparisons: counting, radix, and stable multi-key sorts", he: "לדלג על השוואות: counting, radix ומיון יציב לפי כמה מפתחות" },
      body: {
        en: `<p>A sort that works by comparing can't beat <code>O(n log n)</code>. But when the key has a <strong>small, known range</strong>, you don't have to compare: you count. Counting sort costs <code>O(n + k)</code> for k possible values, and in ops it usually looks like a histogram:</p>
<pre>$ awk '{c[$9]++} END {for (s in c) print s, c[s]}' access.log | sort -n   # by HTTP status, ~60 values
$ awk '{h[substr($4, 14, 2)]++} END {for (x in h) print x, h[x]}' access.log | sort   # by hour, 24 buckets</pre>
<p>Putting 500M lines into 24 hour buckets is one pass, plus sorting 24 lines. Metrics use the same idea: a Prometheus histogram is a set of fixed buckets, never a sort of the raw samples. Radix sort extends it to fixed-width keys (IPv4 as 4 bytes, 64-bit ids) with a few counting passes.</p>
<p>One more thing comes up in almost every report: <strong>sorting by several keys</strong>, such as "by severity, and inside each severity newest first". You can do one sort with several keys. You can also do two passes, the secondary key first and then the primary, as long as the second sort is <strong>stable</strong>, meaning that it keeps the existing order inside each tie:</p>
<pre>$ sort -t, -k2,2 -k4,4r incidents.csv          # one pass, two keys (sev asc, ts desc)
$ sort -t, -k4,4r incidents.csv | sort -s -t, -k2,2   # two passes, second must be -s

rows.sort(key=lambda r: r.ts, reverse=True)     # Python sort is stable,
rows.sort(key=lambda r: r.sev)                  # so ties on sev keep ts order
rows.sort(key=lambda r: (r.sev, -r.ts))         # or one pass with a tuple key</pre>
<p>All of these give the same order by severity and time. In GNU sort you have to ask for stability with <code>-s</code>; in Python you always have it.</p>
<blockquote>⚠️ Production tip: always give an <code>ORDER BY</code> a unique tie-breaker (<code>ORDER BY created_at, id</code>). Without it, rows with equal keys may come back in a different order on every run, so pages repeat or skip rows and "diff the two reports" shows changes that aren't there.</blockquote>
<p>Back to the incident. The question was about the top IPs, so the answer is the <code>awk</code> count from the first section: one pass, no temp files, and a sort of 2M lines instead of 100M. Before you sort anything, ask three things: can I reduce it first, is part of it already in order, and do I need all of it or only the top?</p>
<p>To see why <code>n log n</code> against <code>n</code> matters more as data grows, continue to <a href="#/lesson/math-scaling-laws">scaling laws</a>. For the database side, read <a href="#/lesson/db-indexes">indexes</a>.</p>`,
        he: `<p>מיון שעובד בהשוואות לא יכול לרדת מתחת ל-<code>O(n log n)</code>. אבל כשלמפתח יש <strong>טווח קטן וידוע</strong>, לא חייבים להשוות: סופרים. Counting sort עולה <code>O(n + k)</code> עבור k ערכים אפשריים, וב-ops הוא נראה בדרך כלל כמו היסטוגרמה:</p>
<pre>$ awk '{c[$9]++} END {for (s in c) print s, c[s]}' access.log | sort -n   # by HTTP status, ~60 values
$ awk '{h[substr($4, 14, 2)]++} END {for (x in h) print x, h[x]}' access.log | sort   # by hour, 24 buckets</pre>
<p>לחלק 500M שורות ל-24 דליים של שעות זה מעבר אחד, ועוד מיון של 24 שורות. במטריקות משתמשים באותו רעיון: histogram של Prometheus הוא אוסף של דליים קבועים, אף פעם לא מיון של הדגימות הגולמיות. Radix sort מרחיב את זה למפתחות ברוחב קבוע (IPv4 בתור 4 bytes, מזהים של 64 ביט) בכמה מעברי ספירה.</p>
<p>ועוד דבר שעולה כמעט בכל דוח: <strong>מיון לפי כמה מפתחות</strong>, למשל "לפי חומרה, ובתוך כל חומרה מהחדש לישן". אפשר לעשות מיון אחד עם כמה מפתחות. אפשר גם שני מעברים, קודם המפתח המשני ואז הראשי, כל עוד המיון השני <strong>יציב</strong> (stable), כלומר שומר את הסדר הקיים בתוך כל שוויון:</p>
<pre>$ sort -t, -k2,2 -k4,4r incidents.csv          # one pass, two keys (sev asc, ts desc)
$ sort -t, -k4,4r incidents.csv | sort -s -t, -k2,2   # two passes, second must be -s

rows.sort(key=lambda r: r.ts, reverse=True)     # Python sort is stable,
rows.sort(key=lambda r: r.sev)                  # so ties on sev keep ts order
rows.sort(key=lambda r: (r.sev, -r.ts))         # or one pass with a tuple key</pre>
<p>כל הדרכים האלה נותנות אותו סדר לפי חומרה וזמן. ב-GNU sort צריך לבקש יציבות עם <code>-s</code>, וב-Python היא תמיד קיימת.</p>
<blockquote>⚠️ טיפ לפרודקשן: תמיד תן ל-<code>ORDER BY</code> שובר שוויון ייחודי (<code>ORDER BY created_at, id</code>). בלעדיו, שורות עם מפתח שווה יכולות לחזור בסדר אחר בכל הרצה, ואז עמודים חוזרים על שורות או מדלגים עליהן, ו-diff בין שני דוחות מראה שינויים שלא קיימים.</blockquote>
<p>נחזור לתקלה. השאלה הייתה על כתובות ה-IP המובילות, ולכן התשובה היא הספירה עם <code>awk</code> מהסעיף הראשון: מעבר אחד, בלי קבצי temp, ומיון של 2M שורות במקום 100M. לפני שאתה ממיין משהו, שאל שלוש שאלות: אפשר לצמצם קודם? חלק מזה כבר מסודר? וצריך את הכל, או רק את הראשונים?</p>
<p>כדי לראות למה ההבדל בין <code>n log n</code> ל-<code>n</code> נעשה חשוב יותר ככל שהדאטה גדל, המשך לשיעור על <a href="#/lesson/math-scaling-laws">חוקי scaling</a>. לצד של ה-DB, קרא על <a href="#/lesson/db-indexes">indexes</a>.</p>`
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
  intro: {
    en: `<p>Your API did 500 req/s on one Pod and 950 on two. A big customer is about to join, and in the planning meeting somebody does the obvious calculation: "so 40 Pods will give us 19,000". Everyone nods, and you have a feeling that something is wrong with that number.</p>
<p>The feeling is right. Systems don't grow in a straight line, but they do bend in predictable ways, and three short formulas describe how. By the end you'll be able to take five load tests, work out how many Pods are worth paying for, and say what has to change in the design to go further.</p>`,
    he: `<p>ה-API שלך עשה 500 req/s על Pod אחד ו-950 על שניים. לקוח גדול עומד להצטרף, ובישיבת התכנון מישהו עושה את החישוב המתבקש: "אז 40 Pod-ים ייתנו לנו 19,000". כולם מהנהנים, ולך יש תחושה שמשהו במספר הזה לא בסדר.</p>
<p>התחושה נכונה. מערכות לא גדלות בקו ישר, אבל הן כן מתעקמות בצורה צפויה, ושלוש נוסחאות קצרות מתארות איך. בסוף השיעור תדע לקחת חמש בדיקות עומס, לחשב על כמה Pod-ים שווה לשלם, ולומר מה צריך להשתנות ב-design כדי להמשיך לגדול.</p>`
  },
  analogy: {
    en: "A restaurant kitchen. Amdahl: there is one oven, and every dish must go through it; hire 50 cooks and they all queue at the oven. Gustafson: it's a wedding, and more cooks means more dishes served in the same evening, so every cook stays busy. USL: the cooks must also agree on every dish (\"did someone salt this?\"). With 10 cooks that's a few shouts; with 40 they spend more time talking than cooking, and the kitchen serves fewer plates than it did with 20.",
    he: "מטבח של מסעדה. Amdahl: יש תנור אחד, וכל מנה חייבת לעבור בו; תגייס 50 טבחים וכולם יעמדו בתור לתנור. Gustafson: זו חתונה, ויותר טבחים אומר יותר מנות באותו ערב, אז כל טבח נשאר עסוק. USL: הטבחים גם צריכים להסכים על כל מנה (\"מישהו כבר שם מלח?\"). עם 10 טבחים זה כמה צעקות; עם 40 הם מבלים יותר זמן בדיבורים מאשר בבישול, והמטבח מוציא פחות צלחות מאשר עם 20."
  },
  sections: [
    {
      h: { en: "Amdahl: the serial part sets the ceiling", he: "Amdahl: החלק הסדרתי קובע את התקרה" },
      body: {
        en: `<p>Start with the simplest case: one fixed job. A fraction p of it can run in parallel, and the rest (1 − p) can't. Amdahl's law says how much faster it gets with n workers:</p>
<pre>speedup(n) = 1 / ((1 − p) + p / n)
max        = 1 / (1 − p)          (n → ∞)</pre>
<p>(<a href="#/lesson/arch-scaling">Scaling</a> writes the same law with s = 1 − p, the serial fraction.) The parallel part shrinks as you add workers, and the serial part doesn't move. Before you look at the table, guess: how much faster can a job get if 95% of it is parallel?</p>
<table><tr><th>parallel p</th><th>n = 8</th><th>n = 16</th><th>n = 64</th><th>n → ∞</th></tr>
<tr><td>90%</td><td>4.7x</td><td>6.4x</td><td>8.8x</td><td>10x</td></tr>
<tr><td>95%</td><td>5.9x</td><td>9.1x</td><td>15.4x</td><td>20x</td></tr>
<tr><td>99%</td><td>7.5x</td><td>13.9x</td><td>39.3x</td><td>100x</td></tr></table>
<p>With 95% parallel, even an infinite number of workers gives 20x. Here is the middle row step by step, with one more point at 32. Look at the last line, where the bill doubles:</p>
<pre>p = 0.95, n = 16:  1 / (0.05 + 0.95/16) = 1 / (0.05 + 0.0594) = 1 / 0.1094 ≈ 9.1x
p = 0.95, n = 32:  1 / (0.05 + 0.0297) ≈ 12.5x
p = 0.95, n = 64:  1 / (0.05 + 0.0148) ≈ 15.4x   -&gt; 2x the cost for +23%</pre>
<p>Two conclusions follow. First, past a certain point, money spent on workers buys almost nothing, while money spent on shrinking the serial part buys a lot. At 16 workers, going from p = 0.95 to 0.99 takes you from 9.1x to 13.9x with no new hardware.</p>
<p>Second, in infra the "serial part" is rarely a piece of code. It's the shared thing that everyone waits for: a single DB primary, a global lock, one Kafka partition, a hot row, a leader, a deploy step that runs one at a time, or the setup phase of every CI shard.</p>
<blockquote>💡 Real world: CI test sharding is Amdahl. 20 minutes of tests plus 2 minutes of fixed setup per shard: 4 shards take 2 + 20/4 = 7 min, 8 shards 4.5 min, 16 shards 3.25 min. Each doubling saves less and burns more runner minutes (4 × 7 = 28 vs 8 × 4.5 = 36).</blockquote>
<p>This sounds discouraging. So how do clusters of thousands of machines make sense?</p>`,
        he: `<p>נתחיל מהמקרה הפשוט: עבודה אחת בגודל קבוע. חלק p ממנה יכול לרוץ במקביל, והשאר, <code>1 − p</code>, לא. חוק Amdahl אומר כמה היא מתקצרת עם n workers:</p>
<pre>speedup(n) = 1 / ((1 − p) + p / n)
max        = 1 / (1 − p)          (n → ∞)</pre>
<p>(בשיעור על <a href="#/lesson/arch-scaling">Scaling</a> אותו חוק כתוב עם <code>s = 1 − p</code>, החלק הסדרתי.) החלק המקבילי מתקצר כשמוסיפים workers, והחלק הסדרתי לא זז. לפני שאתה מסתכל בטבלה, נחש: פי כמה יכולה להתקצר עבודה ש-95% ממנה מקבילית?</p>
<table><tr><th>חלק מקבילי p</th><th>n = 8</th><th>n = 16</th><th>n = 64</th><th><bdi dir="ltr">n → ∞</bdi></th></tr>
<tr><td>90%</td><td>4.7x</td><td>6.4x</td><td>8.8x</td><td>10x</td></tr>
<tr><td>95%</td><td>5.9x</td><td>9.1x</td><td>15.4x</td><td>20x</td></tr>
<tr><td>99%</td><td>7.5x</td><td>13.9x</td><td>39.3x</td><td>100x</td></tr></table>
<p>כש-95% מקבילי, גם מספר אינסופי של workers נותן רק פי 20. הנה השורה האמצעית צעד אחר צעד, עם עוד נקודה ב-32. הסתכל על השורה האחרונה, שבה החשבון מוכפל:</p>
<pre>p = 0.95, n = 16:  1 / (0.05 + 0.95/16) = 1 / (0.05 + 0.0594) = 1 / 0.1094 ≈ 9.1x
p = 0.95, n = 32:  1 / (0.05 + 0.0297) ≈ 12.5x
p = 0.95, n = 64:  1 / (0.05 + 0.0148) ≈ 15.4x   -&gt; 2x the cost for +23%</pre>
<p>מכאן שתי מסקנות. הראשונה: מנקודה מסוימת, כסף על workers כמעט לא קונה כלום, וכסף על הקטנת החלק הסדרתי קונה הרבה. עם 16 workers, מעבר מ-p = 0.95 ל-0.99 מעלה אותך מפי 9.1 לפי 13.9 בלי שום חומרה חדשה.</p>
<p>השנייה: בתשתיות "החלק הסדרתי" הוא לעיתים רחוקות קטע קוד. הוא הדבר המשותף שכולם מחכים לו: DB primary יחיד, lock גלובלי, partition אחד ב-Kafka, שורה חמה, leader, שלב deploy שרץ אחד-אחד, או שלב ההכנה של כל shard ב-CI.</p>
<blockquote>💡 מהשטח: חלוקת טסטים ל-shards ב-CI היא Amdahl. 20 דקות של טסטים ועוד 2 דקות הכנה קבועות לכל shard: עם 4 shards לוקח 2 + 20/4 = 7 דקות, עם 8 לוקח 4.5 דקות, ועם 16 לוקח 3.25 דקות. כל הכפלה חוסכת פחות ושורפת יותר דקות runner (החישוב: 4 × 7 = 28 לעומת 8 × 4.5 = 36).</blockquote>
<p>זה נשמע מייאש. אז איך יש היגיון ב-clusters של אלפי מכונות?</p>`
      }
    },
    {
      h: { en: "Gustafson: when the work grows with the cluster", he: "Gustafson: כשהעבודה גדלה יחד עם ה-cluster" },
      body: {
        en: `<p>Because they usually answer a different question. Amdahl asks: <em>same job, more workers, how much faster?</em> Gustafson asks what most infra actually faces: <em>same time, more workers, how much more work?</em> Notice that in his formula n multiplies the parallel part:</p>
<pre>scaled speedup(n) = (1 − p) + p × n  =  n − s × (n − 1)
s = serial fraction, measured on the n-worker run

s = 0.05, n = 64:  64 − 0.05 × 63 = 64 − 3.15 = 60.85x more work in the same time</pre>
<p>Amdahl gives 15.4x for the same s and n, and Gustafson gives 60.85x. Both are right. In Gustafson's case the serial part stays a fixed amount of <em>time</em>, while the parallel part grows with the data. Some examples from both sides:</p>
<ul><li>A nightly ETL that does 1 TB on 8 workers in 2 h can do about 8 TB on 64 workers in roughly the same 2 h, as long as the fixed steps (planning, the final commit) don't grow.</li>
<li>Work per tenant or per shard, such as each tenant's report or each partition's compaction, scales like Gustafson: more tenants, more workers, same wall clock.</li>
<li>The latency of <em>one</em> request is Amdahl: you can't split a single DB round trip across Pods.</li></ul>
<p>So pick the right law before you promise anything. "Will 4x the nodes make the job 4x faster?" is Amdahl, and the answer is usually no. "Can 4x the nodes handle 4x the customers?" is Gustafson, and the answer is often close to yes, until the nodes have to coordinate. That cost is missing from both laws, and it's the subject of the third.</p>`,
        he: `<p>כי הם עונים בדרך כלל על שאלה אחרת. Amdahl שואל: <em>אותה עבודה, יותר workers, כמה יותר מהר?</em> Gustafson שואל את מה שרוב התשתיות באמת פוגשות: <em>אותו זמן, יותר workers, כמה יותר עבודה?</em> שים לב שבנוסחה שלו n מכפיל את החלק המקבילי:</p>
<pre>scaled speedup(n) = (1 − p) + p × n  =  n − s × (n − 1)
s = serial fraction, measured on the n-worker run

s = 0.05, n = 64:  64 − 0.05 × 63 = 64 − 3.15 = 60.85x more work in the same time</pre>
<p>עם אותם s ו-n, אצל Amdahl מקבלים פי 15.4 ואצל Gustafson פי 60.85. שניהם צודקים. אצל Gustafson החלק הסדרתי נשאר כמות קבועה של <em>זמן</em>, והחלק המקבילי גדל עם הדאטה. כמה דוגמאות משני הצדדים:</p>
<ul><li>ETL לילי שעושה 1 TB על 8 workers בשעתיים יכול לעשות בערך 8 TB על 64 workers באותן שעתיים בערך, כל עוד השלבים הקבועים (תכנון, ה-commit הסופי) לא גדלים.</li>
<li>עבודה לכל tenant או לכל shard, כמו הדוח של כל tenant או ה-compaction של כל partition, גדלה לפי Gustafson: יותר tenants, יותר workers, אותו זמן בשעון.</li>
<li>ה-latency של בקשה <em>אחת</em> הוא Amdahl: אי אפשר לפצל round trip אחד ל-DB בין Pod-ים.</li></ul>
<p>לכן בחר את החוק הנכון לפני שאתה מבטיח משהו. "האם פי 4 nodes יעשו את ה-job מהיר פי 4?" זה Amdahl, והתשובה בדרך כלל לא. "האם פי 4 nodes יטפלו בפי 4 לקוחות?" זה Gustafson, והתשובה לרוב קרובה לכן, עד שה-nodes צריכים לתאם ביניהם. המחיר הזה חסר בשני החוקים, והוא הנושא של השלישי.</p>`
      }
    },
    {
      h: { en: "USL: contention (α) and coherency (β)", he: "USL: תחרות (α) וקוהרנטיות (β)" },
      body: {
        en: `<p>Neil Gunther's <strong>Universal Scalability Law</strong> (USL) adds the cost of nodes talking to each other. It has two parameters, α and β. Look at what each one multiplies:</p>
<pre>C(N) = N / (1 + α(N − 1) + β·N(N − 1))      relative capacity with N nodes
X(N) = λ · C(N)                              λ = throughput of one node

α = contention: waiting in line for something shared
β = coherency:  nodes exchanging data to stay consistent
peak at N* = sqrt((1 − α) / β)</pre>
<p>The parameters give three kinds of systems:</p>
<ul><li>α = 0 and β = 0: linear scaling, the dream.</li>
<li>β = 0: exactly Amdahl, with α as the serial fraction. Throughput flattens toward λ/α but never drops.</li>
<li>β &gt; 0: throughput <strong>rises, peaks at N*, then falls</strong>.</li></ul>
<p>Why would it fall? The β term grows with <code>N(N − 1)</code>, the number of node pairs. 10 nodes have 90 ordered pairs, and 100 nodes have 9,900. Capacity grows like N and coordination like N², so past N* each added node costs the others more than it contributes.</p>
<p>Which one do you have? In this table the α column is always a queue in front of one shared thing, and the β column is always everyone talking to everyone:</p>
<table><tr><th></th><th>α, contention (queueing)</th><th>β, coherency (crosstalk)</th></tr>
<tr><td>Data</td><td>Single DB primary, hot row, one Kafka partition</td><td>Cross-shard transactions, distributed locks with many contenders</td></tr>
<tr><td>Caches</td><td>One shared Redis key everyone increments</td><td>Invalidation broadcast to every node on every write</td></tr>
<tr><td>Cluster</td><td>A leader or coordinator doing all assignments</td><td>All-to-all heartbeats or gossip, large consensus groups</td></tr>
<tr><td>App</td><td>Global mutex, connection pool to one DB</td><td>Sessions replicated to all instances</td></tr></table>
<p>The two also behave differently when you fix them. Take α = 0.04 and β = 0.0001: <code>N* = sqrt(0.96 / 0.0001) = sqrt(9,600) ≈ 98</code> nodes. Halve β and N* grows by √2, to about 139. So shrinking β moves the peak, while shrinking α raises the whole curve.</p>
<p>These α and β look abstract. In fact you can measure them for your own service in an afternoon.</p>`,
        he: `<p>ה-<strong>Universal Scalability Law</strong> של Neil Gunther (בקיצור USL) מוסיף את המחיר של nodes שמדברים ביניהם. יש בו שני פרמטרים, α ו-β. הסתכל מה כל אחד מהם מכפיל:</p>
<pre>C(N) = N / (1 + α(N − 1) + β·N(N − 1))      relative capacity with N nodes
X(N) = λ · C(N)                              λ = throughput of one node

α = contention: waiting in line for something shared
β = coherency:  nodes exchanging data to stay consistent
peak at N* = sqrt((1 − α) / β)</pre>
<p>הפרמטרים נותנים שלושה סוגי מערכות:</p>
<ul><li>α = 0 וגם β = 0: גדילה לינארית, החלום.</li>
<li>β = 0: בדיוק Amdahl, כש-α הוא החלק הסדרתי. ה-throughput משתטח לכיוון <code>λ/α</code> אבל אף פעם לא יורד.</li>
<li>β גדול מ-0: ה-throughput <strong>עולה, מגיע לשיא ב-<code>N*</code>, ואז יורד</strong>.</li></ul>
<p>למה שירד? איבר ה-β גדל עם <code>N(N − 1)</code>, מספר הזוגות של nodes. ל-10 nodes יש 90 זוגות סדורים, ול-100 nodes יש 9,900. הקיבולת גדלה כמו <code>N</code> והתיאום כמו <code>N²</code>, ולכן אחרי <code>N*</code> כל node שמוסיפים עולה לאחרים יותר ממה שהוא תורם.</p>
<p>מה מהם יש לך? בטבלה הזאת עמודת ה-α היא תמיד תור מול דבר משותף אחד, ועמודת ה-β היא תמיד כולם מדברים עם כולם:</p>
<table><tr><th></th><th>α, תחרות (עמידה בתור)</th><th>β, קוהרנטיות (פטפוט בין nodes)</th></tr>
<tr><td>דאטה</td><td>DB primary יחיד, שורה חמה, partition אחד ב-Kafka</td><td>טרנזקציות בין shards, locks מבוזרים עם הרבה מתחרים</td></tr>
<tr><td>Caches</td><td>key אחד ב-Redis שכולם מגדילים</td><td>invalidation שנשלח לכל node בכל כתיבה</td></tr>
<tr><td>Cluster</td><td>leader או coordinator שעושה את כל ההקצאות</td><td>heartbeats או gossip של כולם עם כולם, קבוצות consensus גדולות</td></tr>
<tr><td>אפליקציה</td><td>mutex גלובלי, connection pool ל-DB אחד</td><td>sessions שמשוכפלים לכל ה-instances</td></tr></table>
<p>הם גם מתנהגים אחרת כשמתקנים אותם. ניקח α = 0.04 ו-β = 0.0001 ונקבל <code>N* = sqrt(0.96 / 0.0001) = sqrt(9,600) ≈ 98</code> nodes. אם מקטינים את β בחצי, <code>N*</code> גדל פי √2, לבערך 139. כלומר הקטנה של β מזיזה את השיא, והקטנה של α מרימה את כל העקומה.</p>
<p>α ו-β נראים מופשטים, אבל אפשר למדוד אותם לשירות שלך באחר צהריים אחד.</p>`
      }
    },
    {
      h: { en: "Worked example: fit α and β from five load tests", he: "דוגמה מחושבת: להתאים α ו-β מחמש בדיקות עומס" },
      body: {
        en: `<p>Let's do it for the API from the meeting. You load-test it at 1, 2, 4, 8 and 16 Pods, each run at saturation for 10 minutes (see <a href="#/lesson/load-testing-deep">load testing</a>), and write down the maximum sustained throughput. Read the last row first:</p>
<table><tr><th>Pods</th><th>1</th><th>2</th><th>4</th><th>8</th><th>16</th></tr>
<tr><td>req/s</td><td>500</td><td>950</td><td>1,690</td><td>2,750</td><td>3,580</td></tr>
<tr><td>req/s per Pod</td><td>500</td><td>475</td><td>423</td><td>344</td><td>224</td></tr></table>
<p>By 16 Pods, each Pod does less than half of what a single one did. To know where this is going, fit the USL to the five points. The script gives <code>curve_fit</code> the formula from the previous section and asks for the α, β and λ that match best:</p>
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
<p>The peak is about 21 Pods. You can check it by hand: <code>sqrt((1 − 0.046) / 0.0022) = sqrt(433.6) ≈ 20.8</code>. Now compare what the straight line promised with what the curve predicts:</p>
<pre>Pods     1    2     4     8     16    21    32    64
linear  500  1000  2000  4000  8000 10500 16000 32000
USL     500   950  1690  2750  3580  3670  3450  2490   (measured up to 16, fitted after)</pre>
<p>Going from 16 to 21 Pods (+31% cost) buys +2.4%. 32 Pods serve about 4% <em>less</em> than 16, and 64 serve about 30% less. So the HPA <code>maxReplicas</code> of this service should be around 16-18, until someone reduces α or β.</p>
<p>No scipy? Fix <code>λ = X(1)</code> and the problem becomes a quadratic. With <code>x = N − 1</code> and <code>y = N / C(N) − 1</code> you get <code>y = βx² + (α + β)x</code>, which <code>numpy.polyfit</code> can fit.</p>
<blockquote>⚠️ Production tip: fit on <em>saturated</em> runs only. If the load generator didn't push hard enough, you measured the offered load, not the capacity, and α and β are noise. Don't trust predictions beyond ~2x the largest N you measured, and refit after big code or schema changes: the parameters belong to this version of the system.</blockquote>
<p>We have a number for the meeting. What do we do with it on Monday?</p>`,
        he: `<p>נעשה את זה ל-API מהישיבה. אתה מריץ עליו בדיקות עומס עם 1, 2, 4, 8 ו-16 Pod-ים, כל הרצה ברוויה למשך 10 דקות (ראה <a href="#/lesson/load-testing-deep">בדיקות עומס</a>), ורושם את ה-throughput המקסימלי שהחזיק. קרא קודם את השורה האחרונה:</p>
<table><tr><th>Pods</th><th>1</th><th>2</th><th>4</th><th>8</th><th>16</th></tr>
<tr><td>req/s</td><td>500</td><td>950</td><td>1,690</td><td>2,750</td><td>3,580</td></tr>
<tr><td>req/s לכל Pod</td><td>500</td><td>475</td><td>423</td><td>344</td><td>224</td></tr></table>
<p>כשיש 16 Pod-ים, כל Pod עושה פחות מחצי ממה ש-Pod יחיד עשה. כדי לדעת לאן זה הולך, מתאימים את ה-USL לחמש הנקודות. הסקריפט נותן ל-<code>curve_fit</code> את הנוסחה מהסעיף הקודם, ומבקש את ה-α, ה-β וה-λ שמתאימים הכי טוב:</p>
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
<p>השיא הוא בערך ב-21 Pod-ים. אפשר לבדוק ביד: <code>sqrt((1 − 0.046) / 0.0022) = sqrt(433.6) ≈ 20.8</code>. עכשיו השווה בין מה שהקו הישר הבטיח לבין מה שהעקומה חוזה:</p>
<pre>Pods     1    2     4     8     16    21    32    64
linear  500  1000  2000  4000  8000 10500 16000 32000
USL     500   950  1690  2750  3580  3670  3450  2490   (measured up to 16, fitted after)</pre>
<p>מעבר מ-16 ל-21 Pod-ים (תוספת של 31% בעלות) קונה 2.4% בלבד. 32 Pod-ים משרתים בערך 4% <em>פחות</em> מ-16, ו-64 משרתים בערך 30% פחות. לכן ה-<code>maxReplicas</code> ב-HPA של השירות הזה צריך להיות בסביבות 16 עד 18, עד שמישהו יקטין את α או את β.</p>
<p>אין לך scipy? קבע <code>λ = X(1)</code> והבעיה הופכת לריבועית. עם <code>x = N − 1</code> ו-<code>y = N / C(N) − 1</code> מקבלים <code>y = βx² + (α + β)x</code>, ואת זה <code>numpy.polyfit</code> יודע להתאים.</p>
<blockquote>⚠️ טיפ לפרודקשן: התאם רק על הרצות <em>ברוויה</em>. אם מחולל העומס לא לחץ מספיק, מדדת את העומס שנשלח ולא את הקיבולת, ו-α ו-β הם רעש. אל תסמוך על תחזיות מעבר לפי 2 בערך מה-N הגדול ביותר שמדדת, והתאם מחדש אחרי שינויים גדולים בקוד או ב-schema: הפרמטרים שייכים לגרסה הזאת של המערכת.</blockquote>
<p>יש לנו מספר לישיבה. מה עושים איתו ביום ראשון בבוקר?</p>`
      }
    },
    {
      h: { en: "What it means for HPA, connection pools and sharding", he: "מה זה אומר על HPA, connection pools ו-sharding" },
      body: {
        en: `<p><strong>First, tell the HPA.</strong> It doesn't know about α. It sees high CPU or latency and adds Pods (<a href="#/lesson/k8s-autoscaling">autoscaling</a>). If the bottleneck is shared, every new Pod adds one more contender: latency goes up, the HPA adds more, and you've built a feedback loop. Set <code>maxReplicas</code> from your fitted N*, and alert when the HPA sits at its maximum. That's a capacity problem, not an autoscaling one.</p>
<p><strong>Then look at the connection pool, which is often the serial part.</strong> Little's Law (<a href="#/lesson/perf-throughput-capacity-latency">throughput, capacity, latency</a>) gives its ceiling directly. Notice that the number of Pods doesn't appear in the first calculation at all:</p>
<pre>max throughput = connections / time each request holds one
50 DB connections (PgBouncer pool), 10 ms per query:  50 / 0.010 s = 5,000 req/s

40 Pods × 10 app connections = 400 clients asking for 50 server connections
-&gt; beyond 5,000 req/s, more Pods only make the queue at the pooler longer</pre>
<p>To see it live, watch <code>cl_waiting</code> in PgBouncer's <code>SHOW POOLS</code> and the pool wait time in your app's metrics. If they climb with the replicas, you're on the flat part of the curve.</p>
<p><strong>To reduce α, split the shared thing.</strong> Shard the data so that each shard has its own primary (<a href="#/lesson/db-sharding">sharding</a>). Partition locks and counters: a counter per Pod, summed later, instead of one hot row. Add Kafka partitions, and batch writes. Four independent shards, each peaking at 3,666 req/s, give about 4 × 3,666 ≈ 14,700 req/s, <em>if</em> requests don't cross shards.</p>
<p><strong>To reduce β, stop the crosstalk.</strong> Use local caches with a TTL instead of invalidation broadcasts, small consensus groups (3-5 voters, not one per node), cells instead of one big mesh, and idempotent async replication instead of synchronous calls between nodes. Cross-shard queries and transactions are pure β: they bring the N² term right back.</p>
<p>So the answer in the meeting is: "40 Pods won't give us 19,000. This design peaks at about 3,700 req/s with 21 Pods, and past that it gets slower. To go higher we have to split the database." It's less pleasant to hear, but it can be planned for.</p>
<p>Remember the order: measure at several sizes, find the peak, and then fix what's shared before you add nodes. For why the queue in front of a shared thing grows so sharply, read <a href="#/lesson/staff-queueing-tail-latency">queueing and tail latency</a>. For quick checks of numbers like these, there is <a href="#/lesson/math-napkin-estimation">napkin estimation</a>.</p>`,
        he: `<p><strong>קודם כל, מספרים ל-HPA.</strong> הוא לא יודע מה זה α. הוא רואה CPU או latency גבוהים ומוסיף Pod-ים (<a href="#/lesson/k8s-autoscaling">autoscaling</a>). אם צוואר הבקבוק משותף, כל Pod חדש מוסיף עוד מתחרה: ה-latency עולה, ה-HPA מוסיף עוד, ובנית לולאת משוב. קבע את <code>maxReplicas</code> לפי ה-<code>N*</code> שהתאמת, ושים alert כשה-HPA יושב על המקסימום. זו בעיית קיבולת, לא בעיית autoscaling.</p>
<p><strong>אחר כך מסתכלים על ה-connection pool, שהוא לא פעם החלק הסדרתי.</strong> Little's Law (<a href="#/lesson/perf-throughput-capacity-latency">throughput, קיבולת ו-latency</a>) נותן את התקרה שלו ישירות. שים לב שמספר ה-Pod-ים בכלל לא מופיע בחישוב הראשון:</p>
<pre>max throughput = connections / time each request holds one
50 DB connections (PgBouncer pool), 10 ms per query:  50 / 0.010 s = 5,000 req/s

40 Pods × 10 app connections = 400 clients asking for 50 server connections
-&gt; beyond 5,000 req/s, more Pods only make the queue at the pooler longer</pre>
<p>כדי לראות את זה בזמן אמת, עקוב אחרי <code>cl_waiting</code> ב-<code>SHOW POOLS</code> של PgBouncer ואחרי זמן ההמתנה ל-pool במטריקות של האפליקציה. אם הם עולים יחד עם ה-replicas, אתה בחלק השטוח של העקומה.</p>
<p><strong>כדי להקטין את α, מפצלים את הדבר המשותף.</strong> חלק את הדאטה כך שלכל shard יהיה primary משלו (<a href="#/lesson/db-sharding">sharding</a>). פצל locks ומונים: מונה לכל Pod שמסכמים אחר כך, במקום שורה חמה אחת. הוסף partitions ב-Kafka, וקבץ כתיבות ב-batches. ארבעה shards עצמאיים, שכל אחד מגיע לשיא של 3,666 req/s, נותנים בערך <code>4 × 3,666 ≈ 14,700</code> req/s, <em>אם</em> הבקשות לא חוצות shards.</p>
<p><strong>כדי להקטין את β, עוצרים את הפטפוט.</strong> השתמש ב-caches מקומיים עם TTL במקום לשדר invalidation לכולם, בקבוצות consensus קטנות (3 עד 5 מצביעים, לא אחד לכל node), ב-cells במקום mesh אחד גדול, וברפליקציה אסינכרונית ו-idempotent במקום קריאות סינכרוניות בין nodes. שאילתות וטרנזקציות שחוצות shards הן β טהור: הן מחזירות מיד את האיבר של <code>N²</code>.</p>
<p>אז התשובה בישיבה היא: "40 Pod-ים לא ייתנו לנו 19,000. ה-design הזה מגיע לשיא של בערך 3,700 req/s עם 21 Pod-ים, ומשם הוא רק נעשה איטי יותר. כדי לעלות מעבר לזה צריך לפצל את ה-DB". זה פחות נעים לשמוע, אבל עם זה אפשר לתכנן.</p>
<p>זכור את הסדר: מודדים בכמה גדלים, מוצאים את השיא, ומתקנים את מה שמשותף לפני שמוסיפים nodes. למה התור מול דבר משותף גדל בצורה כל כך חדה? על זה השיעור על <a href="#/lesson/staff-queueing-tail-latency">תורים ו-tail latency</a>. לבדיקה מהירה של מספרים כאלה, יש את השיעור על <a href="#/lesson/math-napkin-estimation">הערכות על מפית</a>.</p>`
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
  intro: {
    en: `<p>You have to copy 2 TB between two VMs tonight. The network is 10 Gbps, so you divide, get 27 minutes, and write "half an hour" in the change ticket. An hour after the copy started, less than a quarter of the data has arrived, and the people waiting for you begin to ask questions.</p>
<p>Your division was right, but you divided by the wrong thing. A copy passes through several hops, and only the slowest one decides when it ends. By the end you'll know how to find that hop, how to size disks for a system like Kafka, and how to check that a backup, and the restore after it, fit the time you have.</p>`,
    he: `<p>הלילה אתה צריך להעתיק 2 TB בין שתי VMs. הרשת היא 10 Gbps, אז אתה מחלק, מקבל 27 דקות, ורושם בטיקט של השינוי "חצי שעה". שעה אחרי תחילת ההעתקה הגיע פחות מרבע מהדאטה, ומי שמחכה לך מתחיל לשאול שאלות.</p>
<p>החילוק היה נכון, אבל חילקת בדבר הלא נכון. העתקה עוברת דרך כמה חוליות, ורק האיטית שבהן קובעת מתי היא תסתיים. בסוף השיעור תדע למצוא את החוליה הזאת, לתכנן דיסקים למערכת כמו Kafka, ולבדוק שגיבוי, וגם השחזור שאחריו, נכנסים בזמן שיש לך.</p>`
  },
  analogy: {
    en: "Moving apartments. The truck is the network bandwidth; the elevator is the disk; the drive between the two buildings is the RTT; and the mover won't load the next batch until you phone to say the last one arrived, which is the TCP window. A bigger truck doesn't help if the elevator takes four boxes per trip, a fast elevator doesn't help if every box needs its own phone call, and 10,000 shoeboxes take far longer than 50 big boxes holding the same stuff.",
    he: "מעבר דירה. המשאית היא רוחב הפס של הרשת; המעלית היא הדיסק; הנסיעה בין שני הבניינים היא ה-RTT; והמוביל לא מעמיס את המשלוח הבא עד שאתה מתקשר להגיד שהקודם הגיע, וזה ה-TCP window. משאית גדולה יותר לא עוזרת אם המעלית לוקחת ארבעה ארגזים בכל נסיעה, מעלית מהירה לא עוזרת אם כל ארגז צריך שיחת טלפון משלו, ו-10,000 קופסאות נעליים לוקחות הרבה יותר זמן מ-50 ארגזים גדולים עם אותו תוכן."
  },
  sections: [
    {
      h: { en: "The slowest hop wins", he: "החוליה הכי איטית מנצחת" },
      body: {
        en: `<p>The basics are in <a href="#/lesson/bits-bytes-units">bits, bytes and units</a>: bits vs bytes, 1 Gbps ≈ 125 MB/s raw and about 110 MB/s real, 1 TB over 1 Gbps ≈ 2.2 h. The step people skip is that the network is only one hop out of several:</p>
<pre>time = bytes / min(network, source read, target write,
                   CPU for compression/encryption, one TCP stream, per-file overhead)</pre>
<p>The important word is <code>min</code>. Let's use it on two copies.</p>
<p><strong>Example 1: the disk is the bottleneck.</strong> This is the copy from tonight: 2 TB between two VMs on a 10 Gbps network. The target volume is AWS gp3 at its baseline of 125 MiB/s. Compare the two lines:</p>
<pre>network: 10 Gbps ≈ 1.25 GB/s     2×10^12 B / 1.25×10^9 B/s = 1,600 s ≈ 27 min
target:  125 MiB/s = 131 MB/s    2×10^12 B / 1.31×10^8 B/s ≈ 15,260 s ≈ 4.2 h
-&gt; the copy takes ~4.2 h; the network is idle ~90% of the time (9.5x faster than the disk)</pre>
<p>The network could finish in 27 minutes, but the disk needs 4.2 hours, so 4.2 hours it is. A faster network wouldn't save one minute.</p>
<p><strong>Example 2: files, not bytes.</strong> Now copy 10M objects of 20 KB, 200 GB in total. At 1 Gbps the bytes alone take <code>200×10^9 / 125×10^6 = 1,600 s</code>, about 27 min. But suppose each object also costs about 20 ms of request overhead (open, PUT, TLS round trips), and you copy one at a time:</p>
<pre>10^7 files × 0.02 s = 200,000 s ≈ 55.6 h     (one at a time)
200,000 s / 64 parallel workers = 3,125 s ≈ 52 min</pre>
<p>Here nothing is slow except the waiting between files. Small files are an IOPS and round-trip problem. Pack them (<code>tar</code>, or bigger objects), or parallelize: <code>aws s3 sync</code> with a higher <code>max_concurrent_requests</code>, <code>rclone --transfers 64</code>, or several <code>rsync</code>s split by directory.</p>
<blockquote>⚠️ Production tip: before quoting a migration time, find the slowest hop by testing each one alone: <code>iperf3</code> for the network, <code>fio</code> for each disk, and a 10 GB sample copy with the real tool. The sample's MB/s times the total is your estimate; the spec sheets are not.</blockquote>
<p>In the first example the disk gave only 125 MiB/s. Where does such a number come from?</p>`,
        he: `<p>הבסיס נמצא בשיעור על <a href="#/lesson/bits-bytes-units">ביטים, bytes ויחידות</a>: ביטים מול bytes, קו של 1 Gbps שהוא בערך 125 MB/s גולמי ובערך 110 MB/s בפועל, ו-1 TB על קו כזה שלוקח בערך 2.2 שעות. השלב שמדלגים עליו הוא שהרשת היא רק חוליה אחת מתוך כמה:</p>
<pre>time = bytes / min(network, source read, target write,
                   CPU for compression/encryption, one TCP stream, per-file overhead)</pre>
<p>המילה החשובה היא <code>min</code>. נשתמש בה על שתי העתקות.</p>
<p><strong>דוגמה 1: הדיסק הוא צוואר הבקבוק.</strong> זו ההעתקה של הלילה: 2 TB בין שתי VMs על רשת של 10 Gbps. ה-volume ביעד הוא gp3 של AWS ב-baseline, כלומר 125 MiB/s. השווה בין שתי השורות:</p>
<pre>network: 10 Gbps ≈ 1.25 GB/s     2×10^12 B / 1.25×10^9 B/s = 1,600 s ≈ 27 min
target:  125 MiB/s = 131 MB/s    2×10^12 B / 1.31×10^8 B/s ≈ 15,260 s ≈ 4.2 h
-&gt; the copy takes ~4.2 h; the network is idle ~90% of the time (9.5x faster than the disk)</pre>
<p>הרשת יכולה לסיים ב-27 דקות, אבל הדיסק צריך 4.2 שעות, ולכן זה ייקח 4.2 שעות. רשת מהירה יותר לא הייתה חוסכת אפילו דקה.</p>
<p><strong>דוגמה 2: קבצים, לא bytes.</strong> עכשיו נעתיק 10M אובייקטים של 20 KB, בסך הכל 200 GB. בקצב של 1 Gbps ה-bytes לבדם לוקחים <code>200×10^9 / 125×10^6 = 1,600 s</code>, בערך 27 דקות. אבל נניח שכל אובייקט עולה גם בערך 20 ms של overhead (פתיחה, PUT, הלוך וחזור של TLS), ואתה מעתיק אחד-אחד:</p>
<pre>10^7 files × 0.02 s = 200,000 s ≈ 55.6 h     (one at a time)
200,000 s / 64 parallel workers = 3,125 s ≈ 52 min</pre>
<p>כאן שום דבר לא איטי, חוץ מההמתנה בין הקבצים. קבצים קטנים הם בעיה של IOPS ושל round trips. ארוז אותם (<code>tar</code>, או אובייקטים גדולים יותר), או העתק במקביל: <code>aws s3 sync</code> עם <code>max_concurrent_requests</code> גבוה יותר, <code>rclone --transfers 64</code>, או כמה <code>rsync</code> שמחולקים לפי תיקיות.</p>
<blockquote>⚠️ טיפ לפרודקשן: לפני שאתה מתחייב לזמן העברה, מצא את החוליה האיטית בבדיקה של כל אחת לבד: <code>iperf3</code> לרשת, <code>fio</code> לכל דיסק, והעתקת דגימה של 10 GB עם הכלי האמיתי. ההערכה שלך היא הנפח הכולל חלקי קצב ה-MB/s של הדגימה, ולא מה שכתוב במפרט.</blockquote>
<p>בדוגמה הראשונה הדיסק נתן רק 125 MiB/s. מאיפה מגיע מספר כזה?</p>`
      }
    },
    {
      h: { en: "Disks: throughput = IOPS × block size, under the volume's caps", he: "דיסקים: throughput = IOPS כפול block size, מתחת לתקרות של ה-volume" },
      body: {
        en: `<p><a href="#/lesson/storage-io">Storage and IO</a> gives the formula: throughput = IOPS × block size. A cloud volume adds a cap on each of the two, on operations per second and on throughput. First the formula, then the caps of gp3:</p>
<pre>16,000 IOPS × 16 KiB = 256,000 KiB/s = 250 MiB/s

AWS gp3 (as of Dec 2026): baseline 3,000 IOPS and 125 MiB/s, included in the price.
Provisionable up to 80,000 IOPS (500 IOPS per GiB) and 2,000 MiB/s
(0.25 MiB/s per provisioned IOPS). The instance has its own EBS bandwidth cap too.</pre>
<p>With two caps, the question is which one you hit first. Divide the throughput cap by the IOPS cap, and you get the I/O size where they meet. Then see on which side of it two common workloads fall:</p>
<pre>125 MiB/s / 3,000 IOPS = 42.7 KiB    -&gt; the crossover I/O size at baseline

Postgres random 8 KiB reads:  3,000 × 8 KiB = 24,000 KiB/s ≈ 23.4 MiB/s
                              -&gt; IOPS cap hit; throughput cap far away
Backup, 256 KiB sequential:   125 MiB/s / 256 KiB = 500 IOPS
                              -&gt; throughput cap hit at only 500 IOPS</pre>
<p>Below about 43 KiB per I/O you're IOPS-bound, and above it throughput-bound. The database reads small random pages, so it runs out of operations at 23 MiB/s. The backup reads big chunks, so it runs out of throughput while using only a sixth of the operations.</p>
<p>One detail about counting: for SSD volumes EBS counts an I/O of up to 256 KiB as one operation, splits bigger ones, and may merge small sequential ones. So "the disk is slow" usually means "the disk is at one of its caps". To check, compare <code>iostat -x</code> (<code>r/s + w/s</code> and <code>rkB/s + wkB/s</code>) with the provisioned numbers.</p>
<blockquote>💡 Real world: a nightly <code>pg_dump</code> that crawls at 125 MiB/s on a 3 TB gp3 volume isn't a Postgres problem. 3×10^12 B / 1.31×10^8 B/s ≈ 22,900 s ≈ 6.4 h. Provisioning 500 MiB/s for that volume cuts it to ~1.6 h (if the instance's EBS bandwidth allows it), for a fraction of the cost of a bigger database.</blockquote>
<p>Suppose the disks are fast now, and the copy goes to another continent. It's slow again. Why?</p>`,
        he: `<p>את הנוסחה נותן השיעור על <a href="#/lesson/storage-io">storage ו-IO</a>: ה-throughput הוא IOPS כפול block size. ל-volume בענן יש גם תקרה על כל אחד מהשניים, על מספר הפעולות בשנייה ועל ה-throughput. קודם הנוסחה, ואחריה התקרות של gp3:</p>
<pre>16,000 IOPS × 16 KiB = 256,000 KiB/s = 250 MiB/s

AWS gp3 (as of Dec 2026): baseline 3,000 IOPS and 125 MiB/s, included in the price.
Provisionable up to 80,000 IOPS (500 IOPS per GiB) and 2,000 MiB/s
(0.25 MiB/s per provisioned IOPS). The instance has its own EBS bandwidth cap too.</pre>
<p>כשיש שתי תקרות, השאלה היא באיזו נתקעים קודם. מחלקים את תקרת ה-throughput בתקרת ה-IOPS, ומקבלים את גודל ה-I/O שבו הן נפגשות. אחר כך בודקים באיזה צד שלו נמצאים שני עומסים נפוצים:</p>
<pre>125 MiB/s / 3,000 IOPS = 42.7 KiB    -&gt; the crossover I/O size at baseline

Postgres random 8 KiB reads:  3,000 × 8 KiB = 24,000 KiB/s ≈ 23.4 MiB/s
                              -&gt; IOPS cap hit; throughput cap far away
Backup, 256 KiB sequential:   125 MiB/s / 256 KiB = 500 IOPS
                              -&gt; throughput cap hit at only 500 IOPS</pre>
<p>מתחת לבערך 43 KiB לכל I/O אתה מוגבל ב-IOPS, ומעל זה ב-throughput. ה-DB קורא דפים קטנים ורנדומליים, ולכן נגמרות לו הפעולות כבר ב-23 MiB/s. הגיבוי קורא חתיכות גדולות, ולכן נגמר לו ה-throughput כשהוא משתמש רק בשישית מהפעולות.</p>
<p>פרט אחד על הספירה: ב-volumes של SSD, השירות EBS סופר I/O של עד 256 KiB כפעולה אחת, מפצל גדולים יותר, ויכול לאחד קטנים שבאים ברצף. לכן "הדיסק איטי" אומר בדרך כלל "הדיסק הגיע לאחת התקרות שלו". כדי לבדוק, השווה את <code>iostat -x</code> (העמודות <code>r/s + w/s</code> וגם <code>rkB/s + wkB/s</code>) למספרים שהוקצו.</p>
<blockquote>💡 מהשטח: <code>pg_dump</code> לילי שזוחל ב-125 MiB/s על volume של gp3 בגודל 3 TB הוא לא בעיה של Postgres. החישוב <code>3×10^12 B / 1.31×10^8 B/s ≈ 22,900 s</code> נותן בערך 6.4 שעות. הקצאה של 500 MiB/s ל-volume הזה מורידה את זה לבערך 1.6 שעות (אם רוחב הפס של ה-instance ל-EBS מאפשר), בשבריר מהעלות של DB גדול יותר.</blockquote>
<p>נניח שהדיסקים כבר מהירים, וההעתקה היא ליבשת אחרת. שוב היא איטית. למה?</p>`
      }
    },
    {
      h: { en: "Long fat pipes: bandwidth-delay product and parallel streams", he: "צינורות ארוכים ורחבים: bandwidth-delay product ו-streams מקבילים" },
      body: {
        en: `<p>Because of the way TCP waits. One stream can have at most one window of unacknowledged data in flight, and then it stops until an acknowledgement comes back, one round trip later. So <strong>one stream ≤ window / RTT</strong>. To fill a pipe, the window must reach the <strong>bandwidth-delay product</strong> (BDP), the amount of data that fits "inside" the line. Compare the three windows here:</p>
<pre>BDP = bandwidth × RTT
1 Gbps × 80 ms (us-east ↔ eu-west) = 10^9 bit/s × 0.08 s = 8×10^7 bits = 10 MB in flight

one stream ≤ window / RTT:
  64 KiB window (no window scaling):  65,536 B / 0.08 s ≈ 0.82 MB/s ≈ 6.6 Mbps
  4 MiB window:                     4,194,304 B / 0.08 s ≈ 52 MB/s  ≈ 420 Mbps
  same 4 MiB, 2 ms RTT in-region:   4,194,304 B / 0.002 s ≈ 2.1 GB/s (link-bound instead)
8 parallel streams × 52 MB/s ≈ 420 MB/s ≈ 3.4 Gbps</pre>
<p>The line holds 10 MB, but a 4 MiB window fills less than half of it. The same window inside a region, at 2 ms, isn't a limit at all. That's why the same <code>scp</code> that does 1 GB/s inside a region does 50 MB/s across an ocean, on the same instances.</p>
<p>What sets the window? The field in the TCP header has 16 bits, which caps it at 64 KiB unless both sides negotiate window scaling (RFC 7323, on by default in modern OSes but still broken by some middleboxes). Linux then tunes the window automatically, up to the maximum in <code>net.ipv4.tcp_rmem</code>. That default was 6 MiB for years; recent kernels go up to 32 MB, depending on RAM. Only part of the buffer becomes window.</p>
<p>There are three fixes, in this order. First, <strong>parallel streams</strong>: <code>iperf3 -P 8</code>, S3 multipart with more concurrency, <code>rclone --transfers</code>, several rsyncs. Second, <strong>bigger buffers</strong> on long-haul hosts: raise the maximum of <code>tcp_rmem</code>/<code>tcp_wmem</code> and <code>net.core.rmem_max</code>. Third, avoid tools that add their own small window on top, as older scp/sftp do.</p>
<blockquote>💡 Real world: loss hurts long pipes far more than short ones. The classic Reno-style estimate is <code>rate ≈ (MSS / RTT) × 1.22 / sqrt(loss)</code>: with MSS 1,460 B, 80 ms RTT and 0.01% loss that's 18,250 B/s × 122 ≈ 2.2 MB/s ≈ 18 Mbps per stream. CUBIC does better and BBR much better under random loss, but parallel streams remain the simple, reliable fix.</blockquote>
<p>So far we asked how fast data moves. The other half of the job is how much room it needs when it arrives.</p>`,
        he: `<p>בגלל הדרך שבה TCP מחכה. ל-stream אחד יכול להיות באוויר לכל היותר window אחד של דאטה שעוד לא אושר, ואז הוא עוצר עד שמגיע אישור, אחרי round trip שלם. לכן הקצב של stream אחד הוא לכל היותר <strong>ה-window חלקי ה-RTT</strong>. כדי למלא את הצינור, ה-window צריך להגיע ל-<strong>bandwidth-delay product</strong> (בקיצור BDP), כמות הדאטה שנכנסת "בתוך" הקו. השווה כאן בין שלושת החלונות:</p>
<pre>BDP = bandwidth × RTT
1 Gbps × 80 ms (us-east ↔ eu-west) = 10^9 bit/s × 0.08 s = 8×10^7 bits = 10 MB in flight

one stream ≤ window / RTT:
  64 KiB window (no window scaling):  65,536 B / 0.08 s ≈ 0.82 MB/s ≈ 6.6 Mbps
  4 MiB window:                     4,194,304 B / 0.08 s ≈ 52 MB/s  ≈ 420 Mbps
  same 4 MiB, 2 ms RTT in-region:   4,194,304 B / 0.002 s ≈ 2.1 GB/s (link-bound instead)
8 parallel streams × 52 MB/s ≈ 420 MB/s ≈ 3.4 Gbps</pre>
<p>הקו מכיל 10 MB, ו-window של 4 MiB ממלא פחות מחצי ממנו. אותו window בתוך region, עם 2 ms, בכלל לא מגביל. לכן אותו <code>scp</code> שעושה 1 GB/s בתוך region עושה 50 MB/s מעבר לאוקיינוס, על אותם instances.</p>
<p>מה קובע את ה-window? לשדה ב-header של TCP יש 16 ביט, וזה חוסם אותו ב-64 KiB, אלא אם שני הצדדים מסכימים על window scaling (לפי RFC 7323; פעיל כברירת מחדל במערכות מודרניות, אבל יש middleboxes שעדיין שוברים אותו). אחר כך Linux מכוון את ה-window אוטומטית, עד המקסימום ב-<code>net.ipv4.tcp_rmem</code>. ברירת המחדל הזאת הייתה 6 MiB במשך שנים, ובגרסאות kernel חדשות היא מגיעה עד 32 MB, לפי כמות ה-RAM. רק חלק מה-buffer הופך ל-window.</p>
<p>יש שלושה תיקונים, לפי הסדר הזה. קודם <strong>streams מקבילים</strong>: <code>iperf3 -P 8</code>, העלאת multipart ל-S3 עם יותר מקביליות, <code>rclone --transfers</code>, או כמה rsync-ים. אחר כך <strong>buffers גדולים יותר</strong> במכונות שמעבירות למרחקים: מעלים את המקסימום של <code>tcp_rmem</code>, של <code>tcp_wmem</code> ושל <code>net.core.rmem_max</code>. ולבסוף נמנעים מכלים שמוסיפים window קטן משלהם, כמו גרסאות ישנות של scp ושל sftp.</p>
<blockquote>💡 מהשטח: אובדן packets פוגע בצינורות ארוכים הרבה יותר מאשר בקצרים. ההערכה הקלאסית בסגנון Reno היא <code>rate ≈ (MSS / RTT) × 1.22 / sqrt(loss)</code>. עם MSS של 1,460 B, עם RTT של 80 ms ועם אובדן של 0.01% מקבלים <code>18,250 B/s × 122 ≈ 2.2 MB/s</code>, בערך 18 Mbps לכל stream. CUBIC טוב יותר ו-BBR טוב בהרבה כשהאובדן אקראי, אבל streams מקבילים נשארים התיקון הפשוט והאמין.</blockquote>
<p>עד עכשיו שאלנו כמה מהר הדאטה זז. החצי השני של העבודה הוא כמה מקום הוא צריך כשהוא מגיע.</p>`
      }
    },
    {
      h: { en: "Sizing storage: ingest, compression, replication, retention, headroom", he: "תכנון storage: ingest, דחיסה, replication, retention ומרווח" },
      body: {
        en: `<p>One formula covers logs, metrics, Kafka, Elasticsearch and backups:</p>
<pre>disk = daily_raw / compression × replication × retention_days / max_fill</pre>
<p>Let's fill it in for a Kafka cluster that holds application logs. Follow the number from line to line: compression makes it smaller, and everything after that makes it grow again.</p>
<pre>ingest:          50,000 lines/s × 500 B       = 25 MB/s raw
per day:         25 MB/s × 86,400 s           = 2,160,000 MB ≈ 2.16 TB/day
compressed 4:1   (zstd on JSON logs)           = 540 GB/day
× replication 3                                = 1.62 TB/day on disk
× retention 7 days                             = 11.34 TB
/ 0.70 max fill  (headroom)                    ≈ 16.2 TB for the cluster
/ 6 brokers                                    ≈ 2.7 TB per broker -&gt; 3-4 TB volumes</pre>
<p>We started with 2.16 TB a day and ended with 16.2 TB of disk for a week. If you forget replication and headroom, you buy less than a quarter of what you need. Here is where each factor comes from:</p>
<ul><li><strong>Compression</strong>: measure it on a real sample (<code>zstd -b3 sample.log</code>). JSON logs often compress 4-10x, and data that is already compressed (images, gzip) about 1x.</li>
<li><strong>Replication</strong>: the Kafka replication factor, Elasticsearch replicas + 1, or the 3 copies of a distributed store. Self-managed RAID or erasure coding multiplies again: RAID 10 needs 2x raw, and an 8+3 erasure code needs 11/8 ≈ 1.375x (<a href="#/lesson/raid-levels-deep">RAID levels</a>). Managed object storage hides this in the price per GB.</li>
<li><strong>Headroom</strong>: a broker that dies hands its partitions to the others, traffic spikes, and many systems misbehave near full disks. Elasticsearch stops allocating shards at its disk watermarks, and a full Kafka log dir takes the broker down. A maximum fill of 60-75% is normal.</li></ul>
<p>The same numbers give you the network. 25 MB/s raw is about 6.25 MB/s compressed into the brokers, plus 2 × 6.25 = 12.5 MB/s of replication traffic between them, plus 6.25 MB/s out for each consumer group. Cross-AZ replication is billed in many clouds (<a href="#/lesson/cloud-data-transfer-costs">data transfer costs</a>).</p>
<p>Now you know how to compute both speed and size. The last step is to put them together against a clock.</p>`,
        he: `<p>נוסחה אחת מכסה לוגים, מטריקות, Kafka, Elasticsearch וגיבויים:</p>
<pre>disk = daily_raw / compression × replication × retention_days / max_fill</pre>
<p>נציב בה מספרים של cluster של Kafka ששומר לוגים של אפליקציות. עקוב אחרי המספר משורה לשורה: הדחיסה מקטינה אותו, וכל מה שבא אחריה מגדיל אותו שוב.</p>
<pre>ingest:          50,000 lines/s × 500 B       = 25 MB/s raw
per day:         25 MB/s × 86,400 s           = 2,160,000 MB ≈ 2.16 TB/day
compressed 4:1   (zstd on JSON logs)           = 540 GB/day
× replication 3                                = 1.62 TB/day on disk
× retention 7 days                             = 11.34 TB
/ 0.70 max fill  (headroom)                    ≈ 16.2 TB for the cluster
/ 6 brokers                                    ≈ 2.7 TB per broker -&gt; 3-4 TB volumes</pre>
<p>התחלנו מ-2.16 TB ביום וסיימנו עם 16.2 TB של דיסק לשבוע. אם שוכחים את ה-replication ואת המרווח, קונים פחות מרבע ממה שצריך. מאיפה מגיע כל גורם:</p>
<ul><li><strong>דחיסה</strong>: מודדים על דגימה אמיתית (<code>zstd -b3 sample.log</code>). לוגים ב-JSON נדחסים לרוב פי 4-10, ודאטה שכבר דחוס (תמונות, gzip) בערך פי 1.</li>
<li><strong>Replication</strong>: ה-replication factor של Kafka, מספר ה-replicas ב-Elasticsearch ועוד 1, או 3 העותקים של storage מבוזר. RAID או erasure coding שאתה מנהל בעצמך מכפילים שוב: RAID 10 צריך פי 2 נפח גולמי, ו-erasure code של 8+3 צריך <code>11/8 ≈ 1.375</code> (<a href="#/lesson/raid-levels-deep">רמות RAID</a>). ב-object storage מנוהל זה מוסתר בתוך המחיר ל-GB.</li>
<li><strong>מרווח</strong>: broker שמת מעביר את ה-partitions שלו לאחרים, התעבורה קופצת, והרבה מערכות מתנהגות רע ליד דיסק מלא. Elasticsearch מפסיק להקצות shards כשעוברים את ה-disk watermarks שלו, ותיקיית לוג מלאה ב-Kafka מפילה את ה-broker. מילוי מקסימלי של 60-75% הוא נורמלי.</li></ul>
<p>אותם מספרים נותנים גם את הרשת. 25 MB/s גולמי הם בערך 6.25 MB/s דחוס לתוך ה-brokers, ועוד <code>2 × 6.25 = 12.5</code> MB/s של replication ביניהם, ועוד 6.25 MB/s החוצה לכל consumer group. בהרבה עננים משלמים על replication בין AZs (<a href="#/lesson/cloud-data-transfer-costs">עלויות העברת דאטה</a>).</p>
<p>עכשיו אתה יודע לחשב גם מהירות וגם גודל. השלב האחרון הוא לשים אותם יחד מול שעון.</p>`
      }
    },
    {
      h: { en: "Backup windows, restore time and the truck question", he: "חלונות גיבוי, זמן שחזור ושאלת המשאית" },
      body: {
        en: `<p>Start with the <strong>backup window</strong>. The throughput you need is the data divided by the window. In this example, first look at what's required, and then at what the source can give:</p>
<pre>6 TB full backup, 4 h window (01:00-05:00):
  6×10^12 B / 14,400 s ≈ 417 MB/s ≈ 3.3 Gbps sustained

source on gp3 baseline 125 MiB/s (131 MB/s):
  6×10^12 / 1.31×10^8 ≈ 45,800 s ≈ 12.7 h   -&gt; doesn't fit

options:
  provision 500 MiB/s (524 MB/s):  6×10^12 / 5.24×10^8 ≈ 11,400 s ≈ 3.2 h  (tight)
  incremental, 3% daily change:    180 GB / 131 MB/s ≈ 1,370 s ≈ 23 min
  block snapshots (incremental at the storage layer), or back up from a replica</pre>
<p>The full backup needs 417 MB/s and the disk gives 131, so it doesn't fit, whatever tool you use. Paying for more throughput gets you in with little to spare. Copying only what changed turns hours into minutes.</p>
<p>Then run the same division for the <strong>restore</strong>. 6 TB at 131 MB/s is about 12.7 h. If your RTO, the time you promised to be back within, is 4 h, then the backup "works" and the plan still fails. Restored cloud snapshots also load blocks lazily, on first read, so the first hours after a restore can be slow unless you pre-warm or pay for fast restore. More on this: <a href="#/lesson/pr-backups-strategy">backup strategy</a>.</p>
<p>Sometimes the division gives weeks. That leads to the <strong>truck question</strong>: when does shipping disks beat the network?</p>
<pre>500 TB over 1 Gbps at 80% usable:  500×10^12 × 8 / (0.8 × 10^9) = 5×10^6 s ≈ 58 days
500 TB over 10 Gbps at 80%:                                          ≈ 5.8 days
offline appliance: order + ship + copy locally + ship back + ingest  ≈ 1-3 weeks</pre>
<p>Over 1 Gbps, two months online compete with a few weeks offline: ship it, then sync the changes over the network. Over 10 Gbps, the network wins. Check what's offered today. AWS closed Snowball Edge to new customers and ends support for the devices on 31 Dec 2026 in its commercial regions. Azure Data Box and Google Transfer Appliance fill the same role, and dedicated links (Direct Connect, ExpressRoute, Interconnect) change the online side of the math.</p>
<p>And tonight's copy? The target volume was the slowest hop, so the honest line in the ticket was "a bit over 4 hours", or a request to raise the throughput of the volume before starting. Remember one habit: list the hops, divide by the slowest, and only then promise a time.</p>
<p>To make such estimates quickly and without a calculator, continue to <a href="#/lesson/math-napkin-estimation">napkin estimation</a>. To see what else happens inside a TCP connection, read <a href="#/lesson/net-tcp-deep">TCP in depth</a>.</p>`,
        he: `<p>נתחיל מ<strong>חלון הגיבוי</strong>. ה-throughput שצריך הוא הנפח חלקי החלון. בדוגמה הזאת הסתכל קודם על מה שנדרש, ואחר כך על מה שהמקור יכול לתת:</p>
<pre>6 TB full backup, 4 h window (01:00-05:00):
  6×10^12 B / 14,400 s ≈ 417 MB/s ≈ 3.3 Gbps sustained

source on gp3 baseline 125 MiB/s (131 MB/s):
  6×10^12 / 1.31×10^8 ≈ 45,800 s ≈ 12.7 h   -&gt; doesn't fit

options:
  provision 500 MiB/s (524 MB/s):  6×10^12 / 5.24×10^8 ≈ 11,400 s ≈ 3.2 h  (tight)
  incremental, 3% daily change:    180 GB / 131 MB/s ≈ 1,370 s ≈ 23 min
  block snapshots (incremental at the storage layer), or back up from a replica</pre>
<p>הגיבוי המלא צריך 417 MB/s והדיסק נותן 131, אז הוא לא נכנס, לא משנה באיזה כלי. תשלום על עוד throughput מכניס אותך כמעט בלי מרווח. העתקה של מה שהשתנה בלבד הופכת שעות לדקות.</p>
<p>אחר כך עושים את אותו חילוק ל<strong>שחזור</strong>. 6 TB בקצב של 131 MB/s זה בערך 12.7 שעות. אם ה-RTO, הזמן שהתחייבת לחזור בו לאוויר, הוא 4 שעות, אז הגיבוי "עובד" והתוכנית עדיין נכשלת. בנוסף, snapshots משוחזרים בענן טוענים בלוקים רק בקריאה הראשונה, אז השעות הראשונות אחרי שחזור יכולות להיות איטיות, אלא אם מחממים מראש או משלמים על שחזור מהיר. עוד על זה: <a href="#/lesson/pr-backups-strategy">אסטרטגיית גיבוי</a>.</p>
<p>לפעמים החילוק נותן שבועות. ואז מגיעים ל<strong>שאלת המשאית</strong>: מתי לשלוח דיסקים מהיר יותר מהרשת?</p>
<pre>500 TB over 1 Gbps at 80% usable:  500×10^12 × 8 / (0.8 × 10^9) = 5×10^6 s ≈ 58 days
500 TB over 10 Gbps at 80%:                                          ≈ 5.8 days
offline appliance: order + ship + copy locally + ship back + ingest  ≈ 1-3 weeks</pre>
<p>בקו של 1 Gbps, חודשיים ברשת מתחרים בכמה שבועות offline: שולחים, ואז מסנכרנים את השינויים דרך הרשת. בקו של 10 Gbps הרשת מנצחת. בדוק מה מציעים היום. AWS סגרה את Snowball Edge ללקוחות חדשים, ומסיימת את התמיכה במכשירים ב-31 בדצמבר 2026 ב-regions המסחריים שלה. Azure Data Box ו-Google Transfer Appliance ממלאים את אותו תפקיד, וקווים ייעודיים (Direct Connect, ExpressRoute, Interconnect) משנים את צד הרשת בחישוב.</p>
<p>ומה עם ההעתקה של הלילה? ה-volume ביעד היה החוליה האיטית, ולכן השורה הכנה בטיקט הייתה "קצת יותר מ-4 שעות", או בקשה להעלות את ה-throughput של ה-volume לפני שמתחילים. זכור הרגל אחד: רשום את החוליות, חלק באיטית שבהן, ורק אז הבטח זמן.</p>
<p>כדי לעשות הערכות כאלה מהר ובלי מחשבון, המשך לשיעור על <a href="#/lesson/math-napkin-estimation">הערכות על מפית</a>. כדי לראות מה עוד קורה בתוך חיבור TCP, קרא את <a href="#/lesson/net-tcp-deep">TCP לעומק</a>.</p>`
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
